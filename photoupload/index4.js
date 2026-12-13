require("dotenv").config();

const fs = require("fs");
const path = require("path");
const readline = require("readline");
const crypto = require("crypto");
const { Readable } = require("stream");
const { spawn } = require("child_process");

const {
  Client,
  GatewayIntentBits,
  ChannelType,
  EmbedBuilder,
  AttachmentBuilder,
} = require("discord.js");
const { google } = require("googleapis");
const express = require("express");
const cors = require("cors");

// ============================================================
// CONFIGURATION & ENVIRONMENT VALIDATION
// ============================================================
const REQUIRED_ENV_VARS = [
  "DISCORD_TOKEN",
  "GOOGLE_CREDENTIALS_FILE",
  "IMAGE_FOLDER_ID",
  "VIDEO_FOLDER_ID",
  "PDF_FOLDER_ID",
];

for (const key of REQUIRED_ENV_VARS) {
  if (!process.env[key]) {
    throw new Error(`❌ ${key} is missing from .env`);
  }
}

const CONFIG = {
  ALLOWED_GUILD_ID: "1018536363647303712",
  PREFIX: "%",
  PORT: Number(process.env.PORT) || 3005,
  API_CACHE_TTL_MS: 60 * 1000,
  FOLDER_CACHE_TTL_MS: 90 * 1000,
  DISPATCH_INTERVAL_MS: 1500,
  DEDUPE_INTERVAL_MS: 60 * 60 * 1000,
  SYNC_INTERVAL_MS: 30 * 60 * 1000,
  FOLDER_LOCK_TTL_MS: 15 * 1000,
  DOWNLOAD_TIMEOUT_MS: 45 * 1000,
  DRIVE_CONCURRENCY: 6,
  DISCORD_UPLOAD_LIMIT_BYTES:
    (Number(process.env.DISCORD_UPLOAD_LIMIT_MB) || 24) * 1024 * 1024,
  MAX_ATTACHMENTS_PER_BATCH: 10, // Discord allows up to 10 attachments per message
  BATCH_DELAY_MS: 1100, // Discord.js manages rate limits automatically
  LARGE_FILE_DELAY_MS: 800,
  MAX_CHANNELS_PER_CATEGORY: 48,
  CATEGORY_PREFIX: "Google Drive Sync",
  UPLOAD_CHANNEL_NAME: "uploads",
  SEARCH_CHANNEL_NAME: "search",
  EXACT_VISUAL_THRESHOLD: 0.97,
  EXACT_DHASH_THRESHOLD: 0.95,
  DEFAULT_UPLOAD_FOLDER: "random",
  MAX_BOT_TOKENS: 30,
};

const BASE_FOLDERS = [
  { id: process.env.IMAGE_FOLDER_ID, type: "Images" },
  { id: process.env.VIDEO_FOLDER_ID, type: "Videos" },
  { id: process.env.PDF_FOLDER_ID, type: "PDFs" },
].filter((f) => Boolean(f.id));

const MEDIA_MIME_QUERY =
  "(mimeType contains 'image/' or mimeType contains 'video/' or mimeType='application/pdf')";

// ============================================================
// EXPRESS APP SETUP
// ============================================================
const app = express();
app.use(cors());

// ============================================================
// BOT TOKENS, ROLES & CLIENTS SETUP
// ============================================================
function loadBotTokens() {
  const tokens = [process.env.DISCORD_TOKEN];
  for (let i = 1; i <= CONFIG.MAX_BOT_TOKENS; i++) {
    const token = process.env[`DISCORD_TOKEN_${i}`];
    if (token) tokens.push(token);
  }
  return tokens.filter(Boolean);
}

const ALL_TOKENS = loadBotTokens();

const clients = ALL_TOKENS.map((token, index) => {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });

  client.botToken = token;
  client.botIndex = index;
  client.isBusy = false;
  client.role =
    index === 0 ? "COMMANDER" : index <= 3 ? "CLEANER" : "WORKER";

  client.on("error", (err) => {
    console.error(`❌ Bot ${index} [${client.role}] client error:`, err.message);
  });

  return client;
});

// ============================================================
// TASK QUEUES, CACHES & CONCURRENCY TRACKERS
// ============================================================
const commanderQueue = [];
const cleanerQueue = [];
const workerQueue = [];

const queuedTaskKeys = new Set();
const activeSyncs = new Set(); // `${guildId}:${safeChannelName}`
const pendingUploadDownloads = new Map(); // messageId -> remaining attachments
const folderCreationLocks = new Map(); // `${parentFolderId}_${folderName}` -> Promise<string>
const categoryCreationLocks = new Map(); // guildId -> Promise<CategoryChannel>
const channelCreationLocks = new Map(); // `${guildId}:${safeName}` -> Promise<TextChannel>
const pendingRebuildTimers = new Map(); // `${guildId}:${safeName}` -> Timeout

// Persistent per-channel manifest of unique (non-duplicate MD5) files already synced
const SYNC_STATE_FILE = path.join(__dirname, "channel-sync-state.json");
let channelSyncState = {};
try {
  if (fs.existsSync(SYNC_STATE_FILE)) {
    channelSyncState = JSON.parse(fs.readFileSync(SYNC_STATE_FILE, "utf8")) || {};
  }
} catch {
  channelSyncState = {};
}

function saveChannelSyncState() {
  try {
    const tmp = `${SYNC_STATE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(channelSyncState, null, 2));
    fs.renameSync(tmp, SYNC_STATE_FILE);
  } catch (err) {
    console.error("⚠️ Failed saving channel-sync-state.json:", err.message);
  }
}

function getFileUniqueKey(file) {
  return file.md5Checksum ? `md5:${file.md5Checksum}` : `id:${file.id}`;
}

function dedupeDriveFilesByContent(files) {
  const seenKeys = new Set();
  const unique = [];
  for (const f of files) {
    const key = getFileUniqueKey(f);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    unique.push(f);
  }
  return unique;
}

function scheduleFolderRebuild(guildId, folderName, folderId) {
  const safeName = channelNameConverter(folderName);
  const timerKey = `${guildId}:${safeName}`;
  if (pendingRebuildTimers.has(timerKey)) {
    clearTimeout(pendingRebuildTimers.get(timerKey));
  }
  // Debounce 3.5s so multi-file uploads in #uploads trigger ONLY ONE clean rebuild
  const timer = setTimeout(() => {
    pendingRebuildTimers.delete(timerKey);
    enqueueUnique(
      cleanerQueue,
      {
        type: "VERIFY_CHANNEL",
        data: {
          guildId,
          folder: { id: folderId, name: folderName },
          forceRebuild: true,
        },
      },
      `VERIFY_NEW:${guildId}:${safeName}`,
    );
  }, 3500);
  pendingRebuildTimers.set(timerKey, timer);
}

// Fast in-memory caches to eliminate repetitive Drive API scans
const folderIdCache = new Map(); // `${parentId}:${nameLower}` -> { id, exp }
const md5Cache = new Map(); // md5Hex -> { id, name, parents, exp }
let groupedSubfoldersCache = { data: null, exp: 0 };
let activeDriveInstance = null;

function invalidateFolderCaches() {
  groupedSubfoldersCache = { data: null, exp: 0 };
}

function enqueueUnique(queue, task, dedupeKey) {
  if (dedupeKey) {
    if (queuedTaskKeys.has(dedupeKey)) return false;
    queuedTaskKeys.add(dedupeKey);
    task._dedupeKey = dedupeKey;
  }
  queue.push(task);
  triggerDispatchSoon();
  return true;
}

function releaseTaskKey(task) {
  if (task._dedupeKey) {
    queuedTaskKeys.delete(task._dedupeKey);
  }
}

let dispatchScheduled = false;
function triggerDispatchSoon() {
  if (dispatchScheduled || !activeDriveInstance) return;
  dispatchScheduled = true;
  setImmediate(() => {
    dispatchScheduled = false;
    if (!activeDriveInstance) return;
    dispatchFromQueue(commanderQueue, "COMMANDER", activeDriveInstance);
    dispatchFromQueue(cleanerQueue, "CLEANER", activeDriveInstance);
    dispatchFromQueue(workerQueue, "WORKER", activeDriveInstance);
  });
}

// ============================================================
// RELIABILITY HELPERS (EXPONENTIAL BACKOFF + CONCURRENCY POOL)
// ============================================================
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableError(err) {
  const code = err?.code || err?.response?.status || err?.status;
  if ([408, 429, 500, 502, 503, 504].includes(Number(code))) return true;
  const msg = String(err?.message || "").toLowerCase();
  return (
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("econnreset") ||
    msg.includes("etimedout") ||
    msg.includes("socket hang up") ||
    msg.includes("timeout") ||
    msg.includes("fetch failed")
  );
}

async function withRetry(fn, label = "operation", maxAttempts = 4) {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === maxAttempts || !isRetryableError(err)) {
        throw err;
      }
      const backoffMs = Math.min(8000, 500 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 250);
      console.warn(
        `🔁 Retry ${attempt}/${maxAttempts - 1} for ${label} in ${backoffMs}ms (${err.message})`,
      );
      await delay(backoffMs);
    }
  }
  throw lastErr;
}

async function mapWithConcurrency(items, concurrency, workerFn) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runner() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await workerFn(items[idx], idx);
    }
  }

  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => runner(),
  );
  await Promise.all(runners);
  return results;
}

// ============================================================
// GOOGLE DRIVE AUTH (OAuth2 + Automatic Service-Account Fallback)
// ============================================================
const SCOPES = ["https://www.googleapis.com/auth/drive"];
const CREDENTIALS_PATH = path.resolve(__dirname, process.env.GOOGLE_CREDENTIALS_FILE || "credentials.json");
const TOKEN_PATH = path.resolve(__dirname, process.env.GOOGLE_TOKEN_FILE || "token.json");
const SERVICE_ACCOUNT_PATH = path.resolve(
  __dirname,
  process.env.GOOGLE_SERVICE_ACCOUNT_FILE || "service-account.json",
);

function saveOAuthTokens(tokens) {
  try {
    let existing = {};
    if (fs.existsSync(TOKEN_PATH)) {
      existing = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
    }
    const merged = { ...existing, ...tokens };
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(merged, null, 2));
  } catch (err) {
    console.error("⚠️ Failed to persist refreshed OAuth tokens:", err.message);
  }
}

async function createServiceAccountAuth(keyFilePath) {
  const sa = JSON.parse(fs.readFileSync(keyFilePath, "utf8"));
  if (sa.type !== "service_account") {
    throw new Error(`${path.basename(keyFilePath)} is not a Google Service Account JSON.`);
  }
  const auth = new google.auth.GoogleAuth({
    keyFile: keyFilePath,
    scopes: SCOPES,
  });
  // Verify the service account can mint an access token right away
  await auth.getClient();
  console.log(`✅ Google Drive authenticated via Service Account (${sa.client_email}) — never expires!`);
  return auth;
}

async function authorize() {
  // 1) Explicit Service Account mode (via env flag OR credentials file being a service account)
  if (
    String(process.env.GOOGLE_USE_SERVICE_ACCOUNT || "").toLowerCase() === "true" &&
    fs.existsSync(SERVICE_ACCOUNT_PATH)
  ) {
    return createServiceAccountAuth(SERVICE_ACCOUNT_PATH);
  }

  let credentials = null;
  if (fs.existsSync(CREDENTIALS_PATH)) {
    credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"));
    if (credentials.type === "service_account") {
      return createServiceAccountAuth(CREDENTIALS_PATH);
    }
  }

  const { client_secret, client_id, redirect_uris } =
    (credentials && (credentials.installed || credentials.web)) || {};

  // 2) Try OAuth2 token.json first and ACTUALLY verify it isn't expired (invalid_grant)
  if (client_id && client_secret) {
    const oAuth2Client = new google.auth.OAuth2(
      client_id,
      client_secret,
      redirect_uris ? redirect_uris[0] : "urn:ietf:wg:oauth:2.0:oob",
    );

    oAuth2Client.on("tokens", (newTokens) => {
      saveOAuthTokens(newTokens);
    });

    if (fs.existsSync(TOKEN_PATH)) {
      try {
        const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
        oAuth2Client.setCredentials(token);
        await oAuth2Client.getAccessToken();
        console.log("✅ Google Drive authenticated via OAuth2 (token.json).");
        return oAuth2Client;
      } catch (err) {
        console.warn(
          `⚠️ OAuth2 token.json expired/revoked (${err.message}). ` +
            `Run 'node reauth-drive.js' to refresh OAuth2 (and set Google Cloud OAuth Consent to 'In Production' to stop 7-day expiry).`,
        );
        if (fs.existsSync(SERVICE_ACCOUNT_PATH)) {
          console.log("🔄 Auto-falling back to service-account.json so Drive sync keeps running...");
          return createServiceAccountAuth(SERVICE_ACCOUNT_PATH);
        }
      }
    }

    // Headless (PM2) cannot type into readline -> prefer Service Account over hanging forever
    if (!process.stdin.isTTY && fs.existsSync(SERVICE_ACCOUNT_PATH)) {
      return createServiceAccountAuth(SERVICE_ACCOUNT_PATH);
    }

    const authUrl = oAuth2Client.generateAuthUrl({
      access_type: "offline",
      scope: SCOPES,
      prompt: "consent",
    });

    console.log("\n==============================================");
    console.log("🔐 GOOGLE AUTHORIZATION REQUIRED");
    console.log("==============================================\n");
    console.log("Open this URL in your browser:\n");
    console.log(authUrl);
    console.log("\n==============================================\n");

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const code = await new Promise((resolve) => {
      rl.question("Paste the authorization code here: ", resolve);
    });
    rl.close();

    const { tokens } = await oAuth2Client.getToken(code.trim());
    oAuth2Client.setCredentials(tokens);
    saveOAuthTokens(tokens);

    console.log("\n✅ Google authorization successful!");
    return oAuth2Client;
  }

  // 3) Final fallback to service-account.json
  if (fs.existsSync(SERVICE_ACCOUNT_PATH)) {
    return createServiceAccountAuth(SERVICE_ACCOUNT_PATH);
  }

  throw new Error("❌ No valid Google OAuth credentials.json or service-account.json found.");
}

// ============================================================
// GENERAL HELPERS
// ============================================================
function escapeDriveQuery(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function normalizeFileName(name) {
  if (!name) return "";
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, "_")
    .replace(/_+/g, "_");
}

function channelNameConverter(name) {
  if (!name) return "";
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .substring(0, 100) || "unnamed"
  );
}

function sanitizeFolderName(name) {
  return name.replace(/[\r\n]+/g, " ").trim() || CONFIG.DEFAULT_UPLOAD_FOLDER;
}

function isSupportedAttachment(attachment) {
  const contentType = (attachment.contentType || "").toLowerCase();
  const fileName = (attachment.name || "").toLowerCase();
  return (
    contentType.startsWith("image/") ||
    contentType.startsWith("video/") ||
    contentType.includes("pdf") ||
    fileName.endsWith(".pdf")
  );
}

function getBaseFolderIdForAttachment(contentType, fileName) {
  const ct = (contentType || "").toLowerCase();
  const fn = (fileName || "").toLowerCase();
  if (ct.startsWith("image/")) return process.env.IMAGE_FOLDER_ID;
  if (ct.startsWith("video/")) return process.env.VIDEO_FOLDER_ID;
  if (ct.includes("pdf") || fn.endsWith(".pdf")) return process.env.PDF_FOLDER_ID;
  return process.env.PDF_FOLDER_ID;
}

async function safeEdit(message, content) {
  if (!message) return;
  try {
    await message.edit(content);
  } catch {
    // Message may have been deleted
  }
}

// ============================================================
// GOOGLE DRIVE HELPERS (WITH RETRIES & CACHING)
// ============================================================
async function listDriveFiles(drive, params) {
  const items = [];
  let pageToken = null;
  do {
    const res = await withRetry(
      () =>
        drive.files.list({
          pageSize: 1000,
          ...params,
          pageToken,
        }),
      "drive.files.list",
    );
    if (Array.isArray(res.data.files)) {
      items.push(...res.data.files);
    }
    pageToken = res.data.nextPageToken || null;
  } while (pageToken);
  return items;
}

async function getAllSubfolders(drive, parentId, extraFields = "modifiedTime") {
  return listDriveFiles(drive, {
    q: `'${escapeDriveQuery(parentId)}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: `nextPageToken, files(id, name, ${extraFields})`,
  });
}

async function getMediaFilesInFolders(
  drive,
  folderIds,
  fields = "id, name, size, md5Checksum, webViewLink",
) {
  const lists = await mapWithConcurrency(
    folderIds,
    CONFIG.DRIVE_CONCURRENCY,
    (folderId) =>
      listDriveFiles(drive, {
        q: `'${escapeDriveQuery(folderId)}' in parents and ${MEDIA_MIME_QUERY} and trashed=false`,
        fields: `nextPageToken, files(${fields})`,
      }),
  );

  const seenIds = new Set();
  const combined = [];
  for (const files of lists) {
    for (const file of files) {
      if (!seenIds.has(file.id)) {
        seenIds.add(file.id);
        combined.push(file);
      }
    }
  }
  return combined;
}

async function getGroupedSubfolders(drive, forceRefresh = false) {
  if (
    !forceRefresh &&
    groupedSubfoldersCache.data &&
    groupedSubfoldersCache.exp > Date.now()
  ) {
    return groupedSubfoldersCache.data;
  }

  const folderLists = await Promise.all(
    BASE_FOLDERS.map(async (base) => ({
      type: base.type,
      folders: await getAllSubfolders(drive, base.id),
    })),
  );

  const groupMap = new Map();
  for (const { type, folders } of folderLists) {
    for (const folder of folders) {
      const channelName = channelNameConverter(folder.name);
      if (!groupMap.has(channelName)) {
        groupMap.set(channelName, {
          channelName,
          name: folder.name,
          folderIds: [],
          baseTypes: [],
        });
      }
      const group = groupMap.get(channelName);
      if (!group.folderIds.includes(folder.id)) {
        group.folderIds.push(folder.id);
      }
      if (!group.baseTypes.includes(type)) {
        group.baseTypes.push(type);
      }
    }
  }

  const groups = Array.from(groupMap.values());
  groupedSubfoldersCache = {
    data: groups,
    exp: Date.now() + CONFIG.FOLDER_CACHE_TTL_MS,
  };
  return groups;
}

async function resolveFolderGroupByName(drive, folderName, fallbackFolderId) {
  const targetChannelName = channelNameConverter(folderName);
  const groups = await getGroupedSubfolders(drive);
  const existing = groups.find((g) => g.channelName === targetChannelName);
  if (existing) {
    const folderIds = [...existing.folderIds];
    if (fallbackFolderId && !folderIds.includes(fallbackFolderId)) {
      folderIds.push(fallbackFolderId);
    }
    return { ...existing, folderIds };
  }
  return {
    channelName: targetChannelName,
    name: folderName,
    folderIds: fallbackFolderId ? [fallbackFolderId] : [],
  };
}

async function resolveSyncTargets(drive, guild, rawInput, currentChannel = null) {
  const input = (rawInput || "").trim();
  const allGroups = await getGroupedSubfolders(drive, true);
  if (!input) {
    return { mode: "all", label: "all folders", groups: allGroups };
  }

  const lower = input.toLowerCase();

  // 1. Shortcut: "here" → sync current Discord channel
  if (lower === "here" && currentChannel) {
    const targetSafe = currentChannel.name.toLowerCase();
    const match = allGroups.find((g) => g.channelName === targetSafe);
    return {
      mode: "channel",
      label: `#${currentChannel.name}`,
      groups: match ? [match] : [],
    };
  }

  // 2. Discord channel mention <#123456>
  const mentionMatch = input.match(/^<#(\d+)>$/);
  if (mentionMatch) {
    const ch = guild.channels.cache.get(mentionMatch[1]);
    if (ch) {
      const match = allGroups.find((g) => g.channelName === ch.name.toLowerCase());
      return {
        mode: "channel",
        label: `#${ch.name}`,
        groups: match ? [match] : [],
      };
    }
  }

  // 3. Explicit prefix: category:/cat: or channel: or folder:
  const explicitCat = input.match(/^(?:category|cat)\s*:\s*(.+)$/i);
  const explicitCh = input.match(/^(?:channel|ch)\s*:\s*(.+)$/i);
  const explicitFolder = input.match(/^(?:folder|dir)\s*:\s*(.+)$/i);
  const cleanTerm = (
    explicitCat?.[1] ||
    explicitCh?.[1] ||
    explicitFolder?.[1] ||
    input
  ).trim();
  const cleanLower = cleanTerm.toLowerCase();
  const cleanSafe = channelNameConverter(cleanTerm.replace(/^#/, ""));

  // 4. Discord Category match (by ID, exact name, or partial name if category: prefix used)
  if (!explicitCh && !explicitFolder) {
    const categories = Array.from(
      guild.channels.cache
        .filter((c) => c.type === ChannelType.GuildCategory)
        .values(),
    );
    const matchedCat =
      categories.find((c) => c.id === cleanTerm || c.name.toLowerCase() === cleanLower) ||
      (explicitCat
        ? categories.find((c) => c.name.toLowerCase().includes(cleanLower))
        : null);

    if (matchedCat) {
      const catChannelNames = new Set(
        guild.channels.cache
          .filter(
            (c) =>
              c.parentId === matchedCat.id && c.type === ChannelType.GuildText,
          )
          .map((c) => c.name.toLowerCase()),
      );
      const groups = allGroups.filter((g) => catChannelNames.has(g.channelName));
      return {
        mode: "category",
        label: `category **${matchedCat.name}**`,
        groups,
      };
    }
  }

  // 5. Discord Channel ID match
  if (/^\d{17,20}$/.test(cleanTerm)) {
    const ch = guild.channels.cache.get(cleanTerm);
    if (ch && ch.type === ChannelType.GuildText) {
      const match = allGroups.find((g) => g.channelName === ch.name.toLowerCase());
      return {
        mode: "channel",
        label: `#${ch.name}`,
        groups: match ? [match] : [],
      };
    }
  }

  // 6. Exact Folder Name or Discord Channel Name match
  const exactMatch = allGroups.find(
    (g) =>
      g.name.toLowerCase() === cleanLower || g.channelName === cleanSafe,
  );
  if (exactMatch) {
    return {
      mode: explicitCh ? "channel" : "folder",
      label: `**${exactMatch.name}** (#${exactMatch.channelName})`,
      groups: [exactMatch],
    };
  }

  // 7. Google Drive base category type (images / photos / videos / pdfs)
  if (!explicitCh && !explicitFolder) {
    const driveTypeMap = {
      image: "Images",
      images: "Images",
      photo: "Images",
      photos: "Images",
      video: "Videos",
      videos: "Videos",
      pdf: "PDFs",
      pdfs: "PDFs",
    };
    const baseType = driveTypeMap[cleanLower];
    if (baseType) {
      const groups = allGroups.filter(
        (g) => Array.isArray(g.baseTypes) && g.baseTypes.includes(baseType),
      );
      return {
        mode: "drive-category",
        label: `Drive category **${baseType}**`,
        groups,
      };
    }
  }

  // 8. Partial match on folder name or channel name
  const partialMatches = allGroups.filter(
    (g) =>
      g.name.toLowerCase().includes(cleanLower) ||
      g.channelName.includes(cleanSafe),
  );
  if (partialMatches.length > 0) {
    return {
      mode: "folder",
      label:
        partialMatches.length === 1
          ? `**${partialMatches[0].name}** (#${partialMatches[0].channelName})`
          : `${partialMatches.length} matching folder(s) for \`${cleanTerm}\``,
      groups: partialMatches,
    };
  }

  return { mode: "none", label: cleanTerm, groups: [] };
}

// Fast cached + memory-locked folder creation
async function getOrCreateFolder(drive, folderName, parentFolderId) {
  const cacheKey = `${parentFolderId}:${folderName.toLowerCase()}`;
  const cached = folderIdCache.get(cacheKey);
  if (cached && cached.exp > Date.now()) {
    return cached.id;
  }

  if (folderCreationLocks.has(cacheKey)) {
    return folderCreationLocks.get(cacheKey);
  }

  const creationPromise = (async () => {
    const safeFolderName = escapeDriveQuery(folderName);
    const res = await withRetry(
      () =>
        drive.files.list({
          q: `mimeType='application/vnd.google-apps.folder' and name='${safeFolderName}' and '${escapeDriveQuery(parentFolderId)}' in parents and trashed=false`,
          fields: "files(id, name)",
          spaces: "drive",
          pageSize: 10,
        }),
      `lookup folder ${folderName}`,
    );

    if (res.data.files && res.data.files.length > 0) {
      return res.data.files[0].id;
    }

    const folder = await withRetry(
      () =>
        drive.files.create({
          resource: {
            name: folderName,
            mimeType: "application/vnd.google-apps.folder",
            parents: [parentFolderId],
          },
          fields: "id",
        }),
      `create folder ${folderName}`,
    );
    invalidateFolderCaches();
    return folder.data.id;
  })();

  folderCreationLocks.set(cacheKey, creationPromise);

  try {
    const folderId = await creationPromise;
    folderIdCache.set(cacheKey, {
      id: folderId,
      exp: Date.now() + CONFIG.FOLDER_CACHE_TTL_MS,
    });
    setTimeout(() => folderCreationLocks.delete(cacheKey), CONFIG.FOLDER_LOCK_TTL_MS);
    return folderId;
  } catch (err) {
    folderCreationLocks.delete(cacheKey);
    throw err;
  }
}

async function downloadDriveFileBuffer(drive, file) {
  return withRetry(async () => {
    const res = await drive.files.get(
      { fileId: file.id, alt: "media" },
      { responseType: "arraybuffer", timeout: CONFIG.DOWNLOAD_TIMEOUT_MS },
    );
    return Buffer.from(res.data);
  }, `download ${file.name}`);
}

async function mergeDuplicateFolders(drive) {
  console.log("📁 [CLEANER] Scanning for duplicate folders to merge...");
  try {
    let mergedCount = 0;

    for (const base of BASE_FOLDERS) {
      const allFolders = await getAllSubfolders(drive, base.id, "createdTime");

      const folderMap = new Map();
      for (const folder of allFolders) {
        if (!folderMap.has(folder.name)) folderMap.set(folder.name, []);
        folderMap.get(folder.name).push(folder);
      }

      for (const [name, duplicates] of folderMap.entries()) {
        if (duplicates.length <= 1) continue;

        console.log(
          `🔄 [CLEANER] Merging ${duplicates.length} duplicate folders named "${name}"...`,
        );
        duplicates.sort(
          (a, b) => new Date(a.createdTime) - new Date(b.createdTime),
        );

        const targetFolder = duplicates[0];
        const foldersToRemove = duplicates.slice(1);

        for (const oldFolder of foldersToRemove) {
          const files = await listDriveFiles(drive, {
            q: `'${escapeDriveQuery(oldFolder.id)}' in parents and trashed=false`,
            fields: "nextPageToken, files(id)",
          });

          let failedMoves = 0;
          await mapWithConcurrency(files, CONFIG.DRIVE_CONCURRENCY, async (file) => {
            try {
              await withRetry(
                () =>
                  drive.files.update({
                    fileId: file.id,
                    addParents: targetFolder.id,
                    removeParents: oldFolder.id,
                    fields: "id, parents",
                  }),
                `move ${file.id}`,
              );
            } catch (moveErr) {
              failedMoves++;
              console.error(
                `⚠️ [CLEANER] Failed moving file ${file.id} out of duplicate folder "${name}":`,
                moveErr.message,
              );
            }
          });

          if (failedMoves === 0) {
            try {
              await withRetry(
                () => drive.files.delete({ fileId: oldFolder.id }),
                `delete duplicate folder ${name}`,
              );
              mergedCount++;
            } catch (delErr) {
              console.error(
                `⚠️ [CLEANER] Could not delete empty duplicate folder "${name}":`,
                delErr.message,
              );
            }
          }
        }
      }
    }

    if (mergedCount > 0) invalidateFolderCaches();
    console.log(
      `✅ [CLEANER] Folder merge complete. Removed ${mergedCount} duplicate folder(s).`,
    );
  } catch (error) {
    console.error("❌ [CLEANER] Error merging folders:", error.message);
  }
}

async function removeDuplicatesAcrossDrive(drive) {
  console.log("🔍 [CLEANER] Starting full Drive file duplicate scan...");
  try {
    const allFiles = await listDriveFiles(drive, {
      q: "trashed=false and mimeType != 'application/vnd.google-apps.folder' and 'me' in owners",
      fields: "nextPageToken, files(id, name, md5Checksum, createdTime, parents)",
      spaces: "drive",
    });

    const fileMap = new Map();
    for (const file of allFiles) {
      if (!file.md5Checksum) continue;
      if (!fileMap.has(file.md5Checksum)) fileMap.set(file.md5Checksum, []);
      fileMap.get(file.md5Checksum).push(file);
    }

    const toDelete = [];
    for (const [hash, files] of fileMap.entries()) {
      files.sort((a, b) => new Date(a.createdTime) - new Date(b.createdTime));
      // Warm MD5 cache with surviving canonical file
      md5Cache.set(hash, {
        id: files[0].id,
        name: files[0].name,
        parents: files[0].parents || [],
        exp: Date.now() + 10 * 60 * 1000,
      });
      if (files.length > 1) {
        toDelete.push(...files.slice(1));
      }
    }

    let deletedCount = 0;
    await mapWithConcurrency(toDelete, CONFIG.DRIVE_CONCURRENCY, async (file) => {
      try {
        await withRetry(
          () => drive.files.delete({ fileId: file.id }),
          `delete dup ${file.name}`,
        );
        deletedCount++;
      } catch (err) {
        console.error(
          `⚠️ [CLEANER] Failed deleting duplicate file ${file.name} (${file.id}):`,
          err.message,
        );
      }
    });

    console.log(
      `✅ [CLEANER] File deduplication complete. Removed ${deletedCount} duplicate file(s) from Drive.\n`,
    );
  } catch (error) {
    console.error("❌ [CLEANER] Error during Drive deduplication:", error.message);
  }
}

// ============================================================
// DISCORD CATEGORY & CHANNEL HELPERS
// ============================================================
function getSyncCategories(guild) {
  return Array.from(
    guild.channels.cache
      .filter(
        (c) =>
          c.name.startsWith(CONFIG.CATEGORY_PREFIX) &&
          c.type === ChannelType.GuildCategory,
      )
      .values(),
  ).sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

async function getAvailableCategory(guild) {
  const existingLock = categoryCreationLocks.get(guild.id);
  if (existingLock) {
    await existingLock;
  }

  const findOpenCategory = () => {
    const categories = getSyncCategories(guild);
    for (const cat of categories) {
      const channelCount = guild.channels.cache.filter(
        (c) => c.parentId === cat.id,
      ).size;
      if (channelCount < CONFIG.MAX_CHANNELS_PER_CATEGORY) return cat;
    }
    return null;
  };

  const openCategory = findOpenCategory();
  if (openCategory) return openCategory;

  const createPromise = (async () => {
    const recheck = findOpenCategory();
    if (recheck) return recheck;

    const categories = getSyncCategories(guild);
    const newCategoryName =
      categories.length === 0
        ? CONFIG.CATEGORY_PREFIX
        : `${CONFIG.CATEGORY_PREFIX} ${categories.length + 1}`;

    return guild.channels.create({
      name: newCategoryName,
      type: ChannelType.GuildCategory,
    });
  })();

  categoryCreationLocks.set(guild.id, createPromise);
  try {
    return await createPromise;
  } finally {
    categoryCreationLocks.delete(guild.id);
  }
}

function findSyncChannel(guild, safeName) {
  return guild.channels.cache.find(
    (c) =>
      c.name === safeName &&
      c.type === ChannelType.GuildText &&
      c.parent?.name.startsWith(CONFIG.CATEGORY_PREFIX),
  );
}

async function getOrCreateSyncChannel(guild, safeName, displayFolderName) {
  const existing = findSyncChannel(guild, safeName);
  if (existing) return existing;

  const lockKey = `${guild.id}:${safeName}`;
  if (channelCreationLocks.has(lockKey)) {
    return channelCreationLocks.get(lockKey);
  }

  const promise = (async () => {
    const recheck = findSyncChannel(guild, safeName);
    if (recheck) return recheck;

    const category = await getAvailableCategory(guild);
    return guild.channels.create({
      name: safeName,
      type: ChannelType.GuildText,
      parent: category.id,
      topic: `Syncing files from Google Drive folder: ${displayFolderName}`,
    });
  })();

  channelCreationLocks.set(lockKey, promise);
  try {
    return await promise;
  } finally {
    channelCreationLocks.delete(lockKey);
  }
}

// ============================================================
// ACCURATE CHANNEL MEDIA COUNTER (FOR FIRST-RUN BOOTSTRAP)
// ============================================================
async function countSyncedMediaInChannel(channel) {
  try {
    let total = 0;
    let lastId;
    while (true) {
      const options = { limit: 100 };
      if (lastId) options.before = lastId;
      const messages = await withRetry(
        () => channel.messages.fetch(options),
        `count messages #${channel.name}`,
      );
      if (messages.size === 0) break;
      lastId = messages.lastKey();
      for (const [, msg] of messages) {
        if (!msg.author.bot) continue;
        total += msg.attachments.size;
        if (/drive\.google\.com\/file\/d\/[a-zA-Z0-9_-]+/.test(msg.content)) {
          total += 1;
        }
      }
    }
    return { total, errored: false };
  } catch (err) {
    console.error(`⚠️ Failed counting media in #${channel.name}:`, err.message);
    return { total: 0, errored: true };
  }
}

// ============================================================
// FAST PARALLEL BATCH UPLOADER TO DISCORD
// ============================================================
async function uploadDriveFilesToChannel(worker, channel, filesToUpload, drive) {
  if (!filesToUpload || filesToUpload.length === 0) return;

  const oversized = [];
  const normalFiles = [];

  for (const file of filesToUpload) {
    const fileSize = parseInt(file.size || "0", 10);
    if (fileSize > CONFIG.DISCORD_UPLOAD_LIMIT_BYTES) {
      oversized.push(file);
    } else {
      normalFiles.push(file);
    }
  }

  // Group normal files into optimal Discord batches (up to 10 files & <= 24MB each)
  const batches = [];
  let currentBatch = [];
  let currentBytes = 0;

  for (const file of normalFiles) {
    const size = parseInt(file.size || "0", 10);
    if (
      currentBatch.length > 0 &&
      (currentBytes + size > CONFIG.DISCORD_UPLOAD_LIMIT_BYTES ||
        currentBatch.length >= CONFIG.MAX_ATTACHMENTS_PER_BATCH)
    ) {
      batches.push(currentBatch);
      currentBatch = [];
      currentBytes = 0;
    }
    currentBatch.push(file);
    currentBytes += size;
  }
  if (currentBatch.length > 0) batches.push(currentBatch);

  // Download each batch in parallel (up to DRIVE_CONCURRENCY at once), then send reliably
  for (const batch of batches) {
    const downloaded = await mapWithConcurrency(
      batch,
      CONFIG.DRIVE_CONCURRENCY,
      async (file) => {
        try {
          const buf = await downloadDriveFileBuffer(drive, file);
          if (buf.length > CONFIG.DISCORD_UPLOAD_LIMIT_BYTES) {
            oversized.push(file);
            return null;
          }
          return {
            attachment: buf,
            name: normalizeFileName(file.name),
          };
        } catch (err) {
          console.error(
            `⚠️ Bot ${worker.botIndex} failed downloading ${file.name}:`,
            err.message,
          );
          return null;
        }
      },
    );

    const ready = downloaded.filter(Boolean);
    if (ready.length === 0) continue;

    try {
      await withRetry(
        () => channel.send({ files: ready }),
        `send batch to #${channel.name}`,
      );
    } catch (err) {
      console.error(
        `⚠️ Batch send failed in #${channel.name} (${err.message}) — falling back to single-file sends...`,
      );
      for (const single of ready) {
        await withRetry(
          () => channel.send({ files: [single] }),
          `send ${single.name} to #${channel.name}`,
          2,
        ).catch((singleErr) =>
          console.error(`❌ Failed single file ${single.name}:`, singleErr.message),
        );
      }
    }

    if (batches.length > 1) {
      await delay(CONFIG.BATCH_DELAY_MS);
    }
  }

  for (const file of oversized) {
    await withRetry(
      () =>
        channel.send(
          `⚠️ **${normalizeFileName(file.name)}** is too large (>24MB). Link: ${file.webViewLink}`,
        ),
      `send large file link #${channel.name}`,
      2,
    ).catch(() => {});
    await delay(CONFIG.LARGE_FILE_DELAY_MS);
  }
}

// ============================================================
// VISUAL PHOTO SEARCH & PERSON RECOGNITION ENGINE (#search)
// ============================================================
const PHOTO_INDEX_FILE = path.join(__dirname, "photo-search-index.json");
let photoSearchIndex = { files: {}, lastIndexedAt: 0 };
let indexingInFlight = null;

try {
  if (fs.existsSync(PHOTO_INDEX_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(PHOTO_INDEX_FILE, "utf8"));
    if (parsed && typeof parsed.files === "object") {
      photoSearchIndex = parsed;
    }
  }
} catch {
  photoSearchIndex = { files: {}, lastIndexedAt: 0 };
}

function savePhotoSearchIndex() {
  try {
    const tmp = `${PHOTO_INDEX_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(photoSearchIndex));
    fs.renameSync(tmp, PHOTO_INDEX_FILE);
  } catch (err) {
    console.error("⚠️ Failed saving photo-search-index.json:", err.message);
  }
}

function decodeImageToRgbGrid(imageBuffer, width = 9, height = 8) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      "pipe:0",
      "-frames:v",
      "1",
      "-vf",
      `scale=${width}:${height}:flags=area`,
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "pipe:1",
    ]);

    const chunks = [];
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill("SIGKILL");
        reject(new Error("ffmpeg fingerprint decode timeout"));
      }
    }, 10000);

    proc.stdout.on("data", (c) => chunks.push(c));
    proc.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });
    proc.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const raw = Buffer.concat(chunks);
      const expected = width * height * 3;
      if (code !== 0 || raw.length < expected) {
        return reject(new Error(`ffmpeg decode failed (code ${code}, bytes ${raw.length})`));
      }
      resolve(raw.subarray(0, expected));
    });

    proc.stdin.on("error", () => {});
    proc.stdin.end(imageBuffer);
  });
}

async function extractVisualFingerprint(imageBuffer) {
  const W = 9;
  const H = 8;
  const rgb = await decodeImageToRgbGrid(imageBuffer, W, H);

  // 1. Grayscale luminances for 64-bit dHash (9x8) & 64-bit aHash (8x8)
  const gray = new Float32Array(W * H);
  const hist = new Array(24).fill(0); // 8 bins each for R, G, B
  const rgbVec = [];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 3;
      const r = rgb[idx];
      const g = rgb[idx + 1];
      const b = rgb[idx + 2];
      gray[y * W + x] = 0.299 * r + 0.587 * g + 0.114 * b;

      if (x < 8) {
        hist[Math.min(7, r >> 5)] += 1;
        hist[8 + Math.min(7, g >> 5)] += 1;
        hist[16 + Math.min(7, b >> 5)] += 1;
        // Compact quantized RGB vector (0..255) for spatial cosine similarity
        rgbVec.push(r, g, b);
      }
    }
  }

  // 64-bit dHash hex (16 hex chars)
  let dBits = "";
  let sumGray = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < 8; x++) {
      const left = gray[y * W + x];
      const right = gray[y * W + x + 1];
      dBits += left > right ? "1" : "0";
      sumGray += left;
    }
  }
  const meanGray = sumGray / 64;
  let aBits = "";
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < 8; x++) {
      aBits += gray[y * W + x] >= meanGray ? "1" : "0";
    }
  }

  const bitsToHex = (bits) => {
    let hex = "";
    for (let i = 0; i < bits.length; i += 4) {
      hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
    }
    return hex;
  };

  // Normalize histogram to sum = 3 (1 per channel)
  const normHist = hist.map((v) => Math.round((v / 64) * 1000) / 1000);

  return {
    dhash: bitsToHex(dBits),
    ahash: bitsToHex(aBits),
    rgbVec,
    hist: normHist,
  };
}

function hammingSimilarityHex(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return 0;
  let diff = 0;
  const totalBits = hexA.length * 4;
  for (let i = 0; i < hexA.length; i++) {
    let xor = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    while (xor) {
      diff += xor & 1;
      xor >>= 1;
    }
  }
  return 1 - diff / totalBits;
}

function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function histogramSimilarity(hA, hB) {
  if (!hA || !hB || hA.length !== hB.length) return 0;
  let inter = 0;
  for (let i = 0; i < hA.length; i++) {
    inter += Math.min(hA[i], hB[i]);
  }
  return Math.min(1, inter / 3);
}

function computeVisualSimilarity(fpA, fpB) {
  const dSim = hammingSimilarityHex(fpA.dhash, fpB.dhash);
  const aSim = hammingSimilarityHex(fpA.ahash, fpB.ahash);
  const rgbSim = cosineSimilarity(fpA.rgbVec, fpB.rgbVec);
  const hSim = histogramSimilarity(fpA.hist, fpB.hist);
  return 0.45 * dSim + 0.15 * aSim + 0.25 * rgbSim + 0.15 * hSim;
}

function isExactVisualMatch(fpA, fpB, score) {
  if (!fpA || !fpB || score < CONFIG.EXACT_VISUAL_THRESHOLD) return false;
  return hammingSimilarityHex(fpA.dhash, fpB.dhash) >= CONFIG.EXACT_DHASH_THRESHOLD;
}

async function fetchDriveImageThumbBuffer(drive, file, abortSignal = null) {
  if (abortSignal?.aborted) {
    throw new Error("aborted");
  }
  if (file.thumbnailLink) {
    try {
      // Request clean 256px thumbnail for super fast indexing
      const thumbUrl = file.thumbnailLink.replace(/=s\d+$/, "=s256");
      const timeoutSig = AbortSignal.timeout(15000);
      const signal = abortSignal
        ? AbortSignal.any([timeoutSig, abortSignal])
        : timeoutSig;
      const res = await fetch(thumbUrl, { signal });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 200) return buf;
      }
    } catch {
      if (abortSignal?.aborted) throw new Error("aborted");
      // Fall back to Drive media download
    }
  }
  if (abortSignal?.aborted) throw new Error("aborted");
  return downloadDriveFileBuffer(drive, file);
}

async function ensurePhotoSearchIndex(
  drive,
  { forceRefresh = false, onProgress = null, earlyMatch = null } = {},
) {
  if (indexingInFlight) {
    await indexingInFlight;
    if (!earlyMatch) {
      return { index: photoSearchIndex, earlyHit: null, stoppedEarly: false, checkedCount: 0, totalQueued: 0 };
    }
  }

  const indexAgeMs = Date.now() - (photoSearchIndex.lastIndexedAt || 0);
  if (
    !forceRefresh &&
    Object.keys(photoSearchIndex.files).length > 0 &&
    indexAgeMs < 10 * 60 * 1000
  ) {
    return { index: photoSearchIndex, earlyHit: null, stoppedEarly: false, checkedCount: 0, totalQueued: 0 };
  }

  let earlyHit = null;
  let checkedCount = 0;
  let totalQueued = 0;

  indexingInFlight = (async () => {
    let folders = await getAllSubfolders(drive, process.env.IMAGE_FOLDER_ID);
    const filterText = earlyMatch?.filterText || "";
    if (filterText) {
      const narrowedFolders = folders.filter(
        (f) =>
          f.name.toLowerCase().includes(filterText) ||
          channelNameConverter(f.name).includes(channelNameConverter(filterText)),
      );
      if (narrowedFolders.length > 0) folders = narrowedFolders;
    }

    const activeIds = new Set();
    const toIndex = [];

    // Phase 1: List folders & immediately stop on exact MD5 match (zero thumbnail downloads needed!)
    await mapWithConcurrency(folders, CONFIG.DRIVE_CONCURRENCY, async (folder) => {
      if (earlyHit) return;

      const files = await listDriveFiles(drive, {
        q: `'${escapeDriveQuery(folder.id)}' in parents and mimeType contains 'image/' and trashed=false`,
        fields: "nextPageToken, files(id, name, md5Checksum, thumbnailLink, webViewLink)",
      });

      if (earlyHit) return;

      for (const file of files) {
        if (earlyHit) break;
        activeIds.add(file.id);

        // Instant exact MD5 hit directly from Google Drive metadata → STOP IMMEDIATELY!
        if (earlyMatch?.md5 && file.md5Checksum && file.md5Checksum === earlyMatch.md5) {
          checkedCount++;
          const hitEntry = {
            id: file.id,
            name: file.name,
            folderId: folder.id,
            personName: folder.name,
            channelName: channelNameConverter(folder.name),
            md5: file.md5Checksum,
            webViewLink: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
            thumbnailLink: file.thumbnailLink || null,
            fp: photoSearchIndex.files[file.id]?.fp || earlyMatch.fp || null,
          };
          photoSearchIndex.files[file.id] = hitEntry;
          earlyHit = { ...hitEntry, isExact: true, isExactVisual: false, score: 1.0 };
          return;
        }

        const existing = photoSearchIndex.files[file.id];
        if (
          !existing ||
          existing.folderId !== folder.id ||
          existing.personName !== folder.name ||
          !existing.fp?.dhash
        ) {
          toIndex.push({ file, folder });
        } else {
          // Keep links fresh
          existing.webViewLink = file.webViewLink || existing.webViewLink;
          existing.thumbnailLink = file.thumbnailLink || existing.thumbnailLink;
        }
      }
    });

    // If exact MD5 hit was already found during folder listing, stop immediately!
    if (earlyHit) {
      savePhotoSearchIndex();
      return {
        index: photoSearchIndex,
        earlyHit,
        stoppedEarly: true,
        checkedCount,
        totalQueued: toIndex.length,
      };
    }

    // Only prune deleted files if we scanned all folders (not filtered)
    if (!filterText) {
      for (const id of Object.keys(photoSearchIndex.files)) {
        if (!activeIds.has(id)) {
          delete photoSearchIndex.files[id];
        }
      }
    }

    totalQueued = toIndex.length;

    // Phase 2: Index uncached photos & STOP IMMEDIATELY mid-scan if exact match is found!
    if (toIndex.length > 0) {
      if (onProgress) {
        await onProgress(
          `🔍 Scanning **${toIndex.length}** new photo(s) across **${folders.length}** person folder(s) (stops immediately on exact match)...`,
        );
      }

      let done = 0;
      const earlyAbort = new AbortController();
      await mapWithConcurrency(toIndex, CONFIG.DRIVE_CONCURRENCY, async ({ file, folder }) => {
        if (earlyHit) return;
        try {
          const buf = await fetchDriveImageThumbBuffer(drive, file, earlyAbort.signal);
          if (earlyHit) return;
          const fp = await extractVisualFingerprint(buf);
          if (earlyHit) return;

          const entry = {
            id: file.id,
            name: file.name,
            folderId: folder.id,
            personName: folder.name,
            channelName: channelNameConverter(folder.name),
            md5: file.md5Checksum || null,
            webViewLink: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
            thumbnailLink: file.thumbnailLink || null,
            fp,
          };
          photoSearchIndex.files[file.id] = entry;
          checkedCount++;

          if (earlyMatch) {
            const md5Match = Boolean(earlyMatch.md5 && entry.md5 && entry.md5 === earlyMatch.md5);
            const score = md5Match ? 1.0 : computeVisualSimilarity(earlyMatch.fp, fp);
            if (md5Match || isExactVisualMatch(earlyMatch.fp, fp, score)) {
              earlyHit = {
                ...entry,
                isExact: md5Match,
                isExactVisual: !md5Match,
                score,
              };
              earlyAbort.abort();
              return;
            }
          }
        } catch (err) {
          if (!earlyHit && !earlyAbort.signal.aborted) {
            console.warn(`⚠️ Could not fingerprint ${file.name}:`, err.message);
          }
        } finally {
          done++;
          if (!earlyHit && onProgress && done % 30 === 0) {
            await onProgress(
              `🔍 Scanning photos: **${done}/${toIndex.length}** checked (will stop immediately on exact match)...`,
            );
          }
        }
      });
    }

    // Only mark full index fresh when scan completed without stopping early or filtering
    if (!earlyHit && !filterText) {
      photoSearchIndex.lastIndexedAt = Date.now();
    }
    savePhotoSearchIndex();

    return {
      index: photoSearchIndex,
      earlyHit,
      stoppedEarly: Boolean(earlyHit),
      checkedCount,
      totalQueued,
    };
  })().finally(() => {
    indexingInFlight = null;
  });

  return indexingInFlight;
}

async function ensureSearchChannel(guild) {
  if (!guild || guild.id !== CONFIG.ALLOWED_GUILD_ID) return null;
  const existing = guild.channels.cache.find(
    (c) =>
      c.type === ChannelType.GuildText &&
      c.name.toLowerCase() === CONFIG.SEARCH_CHANNEL_NAME,
  );
  if (existing) return existing;

  try {
    const ch = await guild.channels.create({
      name: CONFIG.SEARCH_CHANNEL_NAME,
      type: ChannelType.GuildText,
      topic:
        "🔍 Upload any photo here to search similar photos across your Google Drive folders and identify the person!",
    });
    await ch
      .send(
        `🔍 **Photo & Person Search Channel Ready!**\n` +
          `• **Upload any photo** here to search across all your Google Drive folders and find **who the person is** + similar photos.\n` +
          `• Stops **immediately** the moment an exact match is found!\n` +
          `• Optional: type a specific folder name with your photo to search only inside that folder.\n` +
          `• Run \`${CONFIG.PREFIX}reindex\` anytime to refresh the visual search index.`,
      )
      .catch(() => {});
    console.log(`✅ Created #${CONFIG.SEARCH_CHANNEL_NAME} channel in ${guild.name}`);
    return ch;
  } catch (err) {
    console.error("❌ Could not create #search channel:", err.message);
    return null;
  }
}

async function replyWithExactMatch(statusMsg, message, drive, hit, stopNote) {
  const matchedChannel = findSyncChannel(message.guild, hit.channelName);
  const pct = Math.round((hit.score || 1) * 100);

  const filesToAttach = [];
  let thumbAttachmentName = null;
  try {
    const matchThumbBuf = await fetchDriveImageThumbBuffer(drive, hit);
    thumbAttachmentName = "exact_match.jpg";
    filesToAttach.push(
      new AttachmentBuilder(matchThumbBuf, { name: thumbAttachmentName }),
    );
  } catch {}

  const embed = new EmbedBuilder()
    .setColor(0x00ff88)
    .setTitle(`👤 Person Found: ${hit.personName}`)
    .setDescription(
      `${hit.isExact ? "🟢 **100% Exact Photo Match**" : `🟢 **${pct}% Exact Visual Match**`} *(Stopped Early ⚡)*\n` +
        `📁 **Folder / Person:** **${hit.personName}**` +
        (matchedChannel ? ` • ${matchedChannel}` : "") +
        `\n⚡ ${stopNote}`,
    )
    .addFields({
      name: "🖼️ Exact Matched Photo in Google Drive",
      value: `**[${hit.personName}]** [\`${hit.name}\`](${hit.webViewLink}) — **${pct}%**`,
      inline: false,
    })
    .setFooter({
      text: `Requested by ${message.author.tag} • Stopped immediately on exact match`,
    })
    .setTimestamp();

  if (thumbAttachmentName) {
    embed.setThumbnail(`attachment://${thumbAttachmentName}`);
  }

  await statusMsg.edit({
    content: null,
    embeds: [embed],
    files: filesToAttach,
  });
}

async function handlePhotoSearchMessage(message, drive) {
  const imageAttachment = message.attachments.find((a) => {
    const ct = (a.contentType || "").toLowerCase();
    const fn = (a.name || "").toLowerCase();
    return ct.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif|tiff?)$/i.test(fn);
  });
  if (!imageAttachment) {
    return message.reply(
      "⚠️ Please upload an **image/photo** in `#search` to identify the person and find similar photos.",
    );
  }

  const filterText = message.content.trim().toLowerCase();
  const statusMsg = await message.reply(
    "🔍 Analyzing uploaded photo and searching (will stop immediately if exact match is found)...",
  );

  try {
    // 1. Download uploaded photo & extract fingerprint FIRST
    const queryBuf = await withRetry(async () => {
      const res = await fetch(imageAttachment.url, {
        signal: AbortSignal.timeout(CONFIG.DOWNLOAD_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    }, "download search query photo");

    const queryMd5 = crypto.createHash("md5").update(queryBuf).digest("hex");
    const queryFp = await extractVisualFingerprint(queryBuf);

    const filterCandidates = (entries) => {
      if (!filterText) return entries;
      const narrowed = entries.filter(
        (c) =>
          c.personName.toLowerCase().includes(filterText) ||
          c.channelName.includes(channelNameConverter(filterText)),
      );
      return narrowed.length > 0 ? narrowed : entries;
    };

    // 2. FAST EARLY-EXIT CHECK against already-indexed photos in RAM (zero Drive calls!)
    const cachedCandidates = filterCandidates(Object.values(photoSearchIndex.files));
    if (cachedCandidates.length > 0) {
      // 2a. Instant exact MD5 match
      for (let i = 0; i < cachedCandidates.length; i++) {
        const entry = cachedCandidates[i];
        if (entry.md5 && entry.md5 === queryMd5) {
          return replyWithExactMatch(
            statusMsg,
            message,
            drive,
            { ...entry, isExact: true, isExactVisual: false, score: 1.0 },
            `Found exact file match on photo **#${i + 1}/${cachedCandidates.length}** in cache — skipped remaining photos.`,
          );
        }
      }

      // 2b. Early-exit exact visual match (catches Discord/WhatsApp re-compressed copies!)
      for (let i = 0; i < cachedCandidates.length; i++) {
        const entry = cachedCandidates[i];
        if (!entry.fp?.dhash) continue;
        const score = computeVisualSimilarity(queryFp, entry.fp);
        if (isExactVisualMatch(queryFp, entry.fp, score)) {
          return replyWithExactMatch(
            statusMsg,
            message,
            drive,
            { ...entry, isExact: false, isExactVisual: true, score },
            `Found exact visual match on photo **#${i + 1}/${cachedCandidates.length}** in cache — stopped immediately.`,
          );
        }
      }
    }

    // 3. Index/scan remaining Google Drive photos with MID-SCAN EARLY STOP!
    const indexRes = await ensurePhotoSearchIndex(drive, {
      earlyMatch: { md5: queryMd5, fp: queryFp, filterText },
      onProgress: (txt) => safeEdit(statusMsg, txt),
    });

    if (indexRes?.earlyHit) {
      const note =
        indexRes.totalQueued > 0
          ? `Stopped early after checking **${indexRes.checkedCount}/${indexRes.totalQueued}** new Drive photo(s).`
          : `Found exact MD5 match directly in Google Drive metadata without downloading remaining photos.`;
      return replyWithExactMatch(statusMsg, message, drive, indexRes.earlyHit, note);
    }

    const candidates = filterCandidates(Object.values(photoSearchIndex.files));
    if (candidates.length === 0) {
      return safeEdit(
        statusMsg,
        "⚠️ No indexed photos found in your Google Drive `IMAGE_FOLDER_ID` yet. Upload photos to Drive or run `%reindex`.",
      );
    }

    // 4. Score candidates (still stopping immediately if an exact match appears!)
    const scored = [];
    for (let i = 0; i < candidates.length; i++) {
      const entry = candidates[i];
      const isExact = Boolean(entry.md5 && entry.md5 === queryMd5);
      const score = isExact ? 1.0 : computeVisualSimilarity(queryFp, entry.fp);
      if (isExact || isExactVisualMatch(queryFp, entry.fp, score)) {
        return replyWithExactMatch(
          statusMsg,
          message,
          drive,
          { ...entry, isExact, isExactVisual: !isExact, score },
          `Stopped early on photo **#${i + 1}/${candidates.length}**.`,
        );
      }
      scored.push({ ...entry, isExact: false, score });
    }

    scored.sort((a, b) => b.score - a.score);

    // 5. Group scores by Person (Folder Name)
    const personMap = new Map();
    for (const item of scored) {
      if (!personMap.has(item.personName)) {
        personMap.set(item.personName, {
          personName: item.personName,
          channelName: item.channelName,
          bestScore: item.score,
          hasExact: item.isExact,
          matches: [],
        });
      }
      const p = personMap.get(item.personName);
      p.matches.push(item);
      if (item.score > p.bestScore) p.bestScore = item.score;
      if (item.isExact) p.hasExact = true;
    }

    const rankedPersons = Array.from(personMap.values())
      .map((p) => {
        const top3 = p.matches.slice(0, 3);
        const avgTop3 =
          top3.reduce((acc, m) => acc + m.score, 0) / top3.length;
        // Blend best single photo match (75%) + folder consistency top-3 avg (25%)
        const combined = p.hasExact ? 1.0 : 0.75 * p.bestScore + 0.25 * avgTop3;
        return { ...p, combined };
      })
      .sort((a, b) => b.combined - a.combined);

    const bestPerson = rankedPersons[0];
    const topMatch = scored[0];
    const bestPct = Math.round(bestPerson.bestScore * 100);

    const confidenceLabel = bestPerson.hasExact
      ? "🟢 100% Exact Photo Match"
      : bestPct >= 86
        ? "🟢 High Visual Match"
        : bestPct >= 74
          ? "🟡 Likely Similar Match"
          : "🟠 Closest Possible Match";

    const matchedChannel = findSyncChannel(message.guild, bestPerson.channelName);

    const topPersonsText = rankedPersons
      .slice(0, 3)
      .map((p, i) => {
        const ch = findSyncChannel(message.guild, p.channelName);
        const chTag = ch ? ` (${ch})` : "";
        return `**${i + 1}. ${p.personName}**${chTag} — **${Math.round(p.bestScore * 100)}%** (${p.matches.length} photo(s) scanned)`;
      })
      .join("\n");

    const topPhotosText = scored
      .slice(0, 5)
      .map(
        (m, i) =>
          `${i + 1}. **[${m.personName}]** [\`${m.name}\`](${m.webViewLink}) — **${Math.round(m.score * 100)}%**${m.isExact ? " *(Exact)*" : ""}`,
      )
      .join("\n");

    // Fetch thumbnail of #1 matched photo to display side-by-side inside the embed
    const filesToAttach = [];
    let thumbAttachmentName = null;
    try {
      const matchThumbBuf = await fetchDriveImageThumbBuffer(drive, topMatch);
      thumbAttachmentName = "closest_match.jpg";
      filesToAttach.push(
        new AttachmentBuilder(matchThumbBuf, { name: thumbAttachmentName }),
      );
    } catch {}

    const embed = new EmbedBuilder()
      .setColor(bestPct >= 80 ? 0x00e5ff : 0xff1e4b)
      .setTitle(`👤 Person Found: ${bestPerson.personName}`)
      .setDescription(
        `${confidenceLabel}\n` +
          `📁 **Folder / Person:** **${bestPerson.personName}**` +
          (matchedChannel ? ` • ${matchedChannel}` : "") +
          `\n🔎 Scanned **${candidates.length}** photos across **${personMap.size}** folder(s).`,
      )
      .addFields(
        {
          name: "🏆 Top Matching Persons",
          value: topPersonsText.slice(0, 1024),
          inline: false,
        },
        {
          name: "🖼️ Top Similar Photos in Google Drive",
          value: topPhotosText.slice(0, 1024),
          inline: false,
        },
      )
      .setFooter({
        text: `Requested by ${message.author.tag} • Use %reindex to refresh index`,
      })
      .setTimestamp();

    if (thumbAttachmentName) {
      embed.setThumbnail(`attachment://${thumbAttachmentName}`);
    }

    await statusMsg.edit({
      content: null,
      embeds: [embed],
      files: filesToAttach,
    });
  } catch (err) {
    console.error("❌ Photo search error:", err);
    await safeEdit(
      statusMsg,
      `❌ Photo search failed: \`${err.message || "Unknown error"}\``,
    );
  }
}

// ============================================================
// TASK HANDLERS
// ============================================================
async function handleRebuildRequired(worker, task, drive) {
  const { guildId, folderGroup, allFiles, deltaFiles } = task;
  if (guildId !== CONFIG.ALLOWED_GUILD_ID) return;

  const filesToSync =
    deltaFiles ??
    allFiles ??
    (await getMediaFilesInFolders(drive, folderGroup.folderIds));

  enqueueUnique(
    workerQueue,
    {
      type: "SYNC_FOLDER",
      data: {
        guildId,
        folderGroup,
        allFiles: filesToSync,
        isDelta: Boolean(deltaFiles),
      },
    },
    `SYNC_FOLDER:${guildId}:${folderGroup.channelName}`,
  );
}

async function handleCleanupStructure(worker, task) {
  if (task.guildId !== CONFIG.ALLOWED_GUILD_ID) return;
  const guild = worker.guilds.cache.get(task.guildId);
  if (!guild) return;

  console.log(
    `🧹 Bot ${worker.botIndex} [CLEANER] checking for duplicate channels & categories...`,
  );

  // 1. Merge duplicate categories sharing the same name
  const categories = getSyncCategories(guild);
  const categoryNameMap = new Map();
  for (const cat of categories) {
    if (!categoryNameMap.has(cat.name)) categoryNameMap.set(cat.name, []);
    categoryNameMap.get(cat.name).push(cat);
  }

  for (const [name, duplicateCats] of categoryNameMap.entries()) {
    if (duplicateCats.length <= 1) continue;

    console.log(
      `💥 Bot ${worker.botIndex} merging duplicate category: ${name}`,
    );
    const primaryCat = duplicateCats[0];

    for (let i = 1; i < duplicateCats.length; i++) {
      const catToDelete = duplicateCats[i];
      const nestedChannels = guild.channels.cache.filter(
        (c) => c.parentId === catToDelete.id,
      );

      let remaining = 0;
      for (const [, ch] of nestedChannels) {
        const primaryCount = guild.channels.cache.filter(
          (c) => c.parentId === primaryCat.id,
        ).size;
        if (primaryCount < 50) {
          await ch.setParent(primaryCat.id).catch(() => {
            remaining++;
          });
        } else {
          remaining++;
        }
      }

      if (remaining === 0) {
        await catToDelete.delete().catch(() => {});
      }
    }
  }

  // 2. Wipe duplicate channels sharing the same name and queue a clean rebuild
  const allSyncChannels = guild.channels.cache.filter(
    (c) =>
      c.type === ChannelType.GuildText &&
      c.parent?.name.startsWith(CONFIG.CATEGORY_PREFIX),
  );

  const channelNameMap = new Map();
  for (const [, ch] of allSyncChannels) {
    if (!channelNameMap.has(ch.name)) channelNameMap.set(ch.name, []);
    channelNameMap.get(ch.name).push(ch);
  }

  for (const [name, duplicateChans] of channelNameMap.entries()) {
    if (
      duplicateChans.length <= 1 ||
      name === CONFIG.UPLOAD_CHANNEL_NAME ||
      name === CONFIG.SEARCH_CHANNEL_NAME
    ) {
      continue;
    }

    console.log(
      `💥 Bot ${worker.botIndex} found duplicate channels for #${name}. Cleaning extras.`,
    );
    for (const ch of duplicateChans.slice(1)) {
      await ch.delete().catch(() => {});
    }

    if (task.folderGroups) {
      const matchingGroup = task.folderGroups.find((g) => g.channelName === name);
      if (matchingGroup) {
        enqueueUnique(
          cleanerQueue,
          {
            type: "VERIFY_CHANNEL",
            data: { guildId: task.guildId, folderGroup: matchingGroup },
          },
          `VERIFY:${task.guildId}:${matchingGroup.channelName}`,
        );
      }
    }
  }
}

async function handleVerifyChannel(worker, task, drive) {
  const { guildId, forceRebuild = false } = task.data;
  if (guildId !== CONFIG.ALLOWED_GUILD_ID) return;

  let { folderGroup } = task.data;
  if (!folderGroup && task.data.folder) {
    folderGroup = await resolveFolderGroupByName(
      drive,
      task.data.folder.name,
      task.data.folder.id,
    );
  }

  if (!folderGroup || folderGroup.folderIds.length === 0) return;

  const safeName = folderGroup.channelName;
  const syncKey = `${guildId}:${safeName}`;
  if (activeSyncs.has(syncKey)) return;

  const guild = worker.guilds.cache.get(guildId);
  if (!guild) return;

  const rawFiles = await getMediaFilesInFolders(drive, folderGroup.folderIds);
  // Deduplicate by MD5 so duplicates in Drive NEVER trigger a rebuild or duplicate uploads!
  const uniqueFiles = dedupeDriveFilesByContent(rawFiles);
  const currentUniqueKeys = uniqueFiles.map(getFileUniqueKey);

  const channel = findSyncChannel(guild, safeName);

  // Case 1: Channel doesn't exist yet → create & upload all unique files
  if (!channel) {
    if (uniqueFiles.length === 0) return;
    enqueueUnique(
      commanderQueue,
      {
        type: "REBUILD_REQUIRED",
        guildId,
        folderGroup,
        allFiles: uniqueFiles,
      },
      `REBUILD:${guildId}:${safeName}`,
    );
    return;
  }

  // Case 2: Explicit rebuild requested (%resync OR genuinely new file uploaded via #uploads)
  if (forceRebuild) {
    console.log(
      `🔄 Bot ${worker.botIndex} deleting & rebuilding #${channel.name} with ${uniqueFiles.length} unique file(s)...`,
    );
    await channel.delete().catch(() => {});
    delete channelSyncState[safeName];
    saveChannelSyncState();

    enqueueUnique(
      commanderQueue,
      {
        type: "REBUILD_REQUIRED",
        guildId,
        folderGroup,
        allFiles: uniqueFiles,
      },
      `REBUILD:${guildId}:${safeName}`,
    );
    return;
  }

  // Case 3: Compare against persistent MD5 manifest — ONLY delete & rebuild if genuinely NEW (non-duplicate) files exist!
  const saved = channelSyncState[safeName];

  if (saved && saved.channelId === channel.id && Array.isArray(saved.uniqueKeys)) {
    const savedSet = new Set(saved.uniqueKeys);
    const newFilesCount = currentUniqueKeys.filter((k) => !savedSet.has(k)).length;

    if (newFilesCount === 0) {
      // All unique Drive files are ALREADY present in this channel — DO NOT delete or recreate!
      return;
    }

    console.log(
      `✨ Bot ${worker.botIndex} detected ${newFilesCount} NEW non-duplicate file(s) in #${channel.name}. Deleting & cleanly uploading all ${uniqueFiles.length} unique file(s)...`,
    );
    await channel.delete().catch(() => {});
    delete channelSyncState[safeName];
    saveChannelSyncState();

    enqueueUnique(
      commanderQueue,
      {
        type: "REBUILD_REQUIRED",
        guildId,
        folderGroup,
        allFiles: uniqueFiles,
      },
      `REBUILD:${guildId}:${safeName}`,
    );
    return;
  }

  // Case 4: First-run bootstrap (channel existed before channel-sync-state.json was created)
  const countRes = await countSyncedMediaInChannel(channel);
  if (countRes.errored) return;

  if (countRes.total >= uniqueFiles.length) {
    // Channel already has all files — adopt it into manifest WITHOUT deleting!
    channelSyncState[safeName] = {
      channelId: channel.id,
      uniqueKeys: currentUniqueKeys,
      updatedAt: new Date().toISOString(),
    };
    saveChannelSyncState();
    console.log(
      `✅ Adopted existing synced channel #${channel.name} (${uniqueFiles.length} unique files already present — no wipe).`,
    );
    return;
  }

  // New files are present in Drive that are not in this channel yet → delete & rebuild cleanly!
  console.log(
    `✨ Bot ${worker.botIndex} found ${uniqueFiles.length - countRes.total} new file(s) for #${channel.name}. Deleting & uploading cleanly...`,
  );
  await channel.delete().catch(() => {});
  enqueueUnique(
    commanderQueue,
    {
      type: "REBUILD_REQUIRED",
      guildId,
      folderGroup,
      allFiles: uniqueFiles,
    },
    `REBUILD:${guildId}:${safeName}`,
  );
}

async function handleSyncFolder(worker, task, drive) {
  const { guildId, folderGroup, allFiles } = task.data;
  if (guildId !== CONFIG.ALLOWED_GUILD_ID) return;

  const guild = worker.guilds.cache.get(guildId);
  if (!guild) return;

  const safeName = folderGroup.channelName;
  const syncKey = `${guildId}:${safeName}`;

  if (activeSyncs.has(syncKey)) return;
  activeSyncs.add(syncKey);

  try {
    const uniqueFiles = dedupeDriveFilesByContent(allFiles || []);
    const channel = await getOrCreateSyncChannel(guild, safeName, folderGroup.name);
    if (uniqueFiles.length === 0) return;

    console.log(
      `⚡ Bot ${worker.botIndex} [WORKER] uploading ${uniqueFiles.length} unique file(s) → #${safeName}`,
    );

    await channel
      .send(
        `🔄 Bot ${worker.botIndex} syncing **${uniqueFiles.length}** unique file(s) for **${folderGroup.name}**...`,
      )
      .catch(() => {});

    await uploadDriveFilesToChannel(worker, channel, uniqueFiles, drive);

    // Record exact unique MD5 keys so future %sync / cron runs NEVER wipe this channel unless new files arrive!
    channelSyncState[safeName] = {
      channelId: channel.id,
      uniqueKeys: uniqueFiles.map(getFileUniqueKey),
      updatedAt: new Date().toISOString(),
    };
    saveChannelSyncState();
  } finally {
    activeSyncs.delete(syncKey);
  }
}

async function decrementPendingUpload(channel, messageId) {
  if (!pendingUploadDownloads.has(messageId)) return;

  const remaining = pendingUploadDownloads.get(messageId) - 1;
  if (remaining > 0) {
    pendingUploadDownloads.set(messageId, remaining);
    return;
  }

  pendingUploadDownloads.delete(messageId);
  if (!channel) return;

  try {
    const originalMessage = await channel.messages.fetch(messageId);
    if (originalMessage && originalMessage.deletable) {
      await originalMessage.delete();
    }
  } catch {
    // Original message already deleted
  }
}

async function handleUpload(worker, task, drive) {
  const {
    channelId,
    messageId,
    requestedFolderName,
    attachmentUrl,
    attachmentName,
    contentType,
  } = task.data;

  const channel =
    worker.channels.cache.get(channelId) ||
    (await worker.channels.fetch(channelId).catch(() => null));

  if (!channel || channel.guild?.id !== CONFIG.ALLOWED_GUILD_ID) {
    await decrementPendingUpload(null, messageId);
    return;
  }

  let statusMsg = null;
  let downloaded = false;

  try {
    statusMsg = await channel.send(
      `⚡ **Bot ${worker.botIndex}** processing \`${attachmentName}\`...`,
    );

    // Run folder lookup & Discord attachment download IN PARALLEL!
    const baseFolderId = getBaseFolderIdForAttachment(contentType, attachmentName);
    const targetFolderPromise = requestedFolderName
      ? getOrCreateFolder(drive, requestedFolderName, baseFolderId)
      : Promise.resolve(baseFolderId);

    let fileBuffer;
    let targetFolderId;
    try {
      const [resolvedFolderId, downloadedBuf] = await Promise.all([
        targetFolderPromise,
        withRetry(async () => {
          const response = await fetch(attachmentUrl, {
            signal: AbortSignal.timeout(CONFIG.DOWNLOAD_TIMEOUT_MS),
          });
          if (!response.ok) {
            throw new Error(`Download failed with HTTP ${response.status}`);
          }
          return Buffer.from(await response.arrayBuffer());
        }, `fetch attachment ${attachmentName}`),
      ]);
      targetFolderId = resolvedFolderId;
      fileBuffer = downloadedBuf;
    } finally {
      downloaded = true;
      await decrementPendingUpload(channel, messageId);
    }

    const incomingFileHash = crypto
      .createHash("md5")
      .update(fileBuffer)
      .digest("hex");

    // 1. Check ultra-fast in-memory MD5 cache first!
    let duplicateFile = null;
    const cachedMd5 = md5Cache.get(incomingFileHash);
    if (cachedMd5 && cachedMd5.exp > Date.now()) {
      duplicateFile = cachedMd5;
    }

    // 2. Fallback: Check target folder + same-name files in parallel
    if (!duplicateFile) {
      const safeAttachmentName = escapeDriveQuery(attachmentName);
      const [sameNameFiles, targetFolderFiles] = await Promise.all([
        listDriveFiles(drive, {
          q: `name='${safeAttachmentName}' and trashed=false`,
          fields: "nextPageToken, files(id, name, md5Checksum, parents)",
          pageSize: 100,
        }),
        listDriveFiles(drive, {
          q: `'${escapeDriveQuery(targetFolderId)}' in parents and trashed=false`,
          fields: "nextPageToken, files(id, name, md5Checksum, parents)",
        }),
      ]);

      duplicateFile =
        sameNameFiles.find((f) => f.md5Checksum === incomingFileHash) ||
        targetFolderFiles.find((f) => f.md5Checksum === incomingFileHash) ||
        null;
    }

    if (duplicateFile) {
      const currentParentId =
        duplicateFile.parents && duplicateFile.parents.length > 0
          ? duplicateFile.parents[0]
          : null;

      if (currentParentId === targetFolderId) {
        await safeEdit(
          statusMsg,
          `⚠️ **Skipped!** Duplicate already in \`${requestedFolderName}\`: \`${duplicateFile.name}\`.`,
        );
        return;
      }

      if (currentParentId) {
        await withRetry(
          () =>
            drive.files.update({
              fileId: duplicateFile.id,
              addParents: targetFolderId,
              removeParents: duplicateFile.parents.join(","),
              fields: "id, parents",
            }),
          `move duplicate ${attachmentName}`,
        );

        md5Cache.set(incomingFileHash, {
          id: duplicateFile.id,
          name: duplicateFile.name,
          parents: [targetFolderId],
          exp: Date.now() + 10 * 60 * 1000,
        });

        // Keep #search visual index in sync when an image moves to a new person folder
        if (photoSearchIndex.files[duplicateFile.id]) {
          photoSearchIndex.files[duplicateFile.id].folderId = targetFolderId;
          photoSearchIndex.files[duplicateFile.id].personName = requestedFolderName;
          photoSearchIndex.files[duplicateFile.id].channelName =
            channelNameConverter(requestedFolderName);
          savePhotoSearchIndex();
        }

        let oldFolderName = "unknown";
        try {
          const oldFolderMeta = await drive.files.get({
            fileId: currentParentId,
            fields: "id, name",
          });
          oldFolderName = oldFolderMeta.data.name;

          enqueueUnique(
            cleanerQueue,
            {
              type: "VERIFY_CHANNEL",
              data: { guildId: channel.guild.id, folder: oldFolderMeta.data },
            },
            `VERIFY:${channel.guild.id}:${channelNameConverter(oldFolderName)}`,
          );
        } catch {}

        // Moved file is genuinely new to the destination folder → debounced delete + clean re-upload
        scheduleFolderRebuild(
          channel.guild.id,
          requestedFolderName,
          targetFolderId,
        );

        await safeEdit(
          statusMsg,
          `✅ **Moved** \`${attachmentName}\` from \`${oldFolderName}\` → \`${requestedFolderName}\`! Rebuilding channel cleanly with new file.`,
        );
        return;
      }
    }

    // Genuinely NEW (non-duplicate) file → upload to Google Drive & schedule debounced clean channel rebuild!
    const file = await withRetry(
      () =>
        drive.files.create({
          resource: { name: attachmentName, parents: [targetFolderId] },
          media: {
            mimeType: contentType || "application/octet-stream",
            body: Readable.from(fileBuffer),
          },
          fields: "id, name, webViewLink",
        }),
      `upload ${attachmentName} to Drive`,
    );

    md5Cache.set(incomingFileHash, {
      id: file.data.id,
      name: file.data.name,
      parents: [targetFolderId],
      exp: Date.now() + 10 * 60 * 1000,
    });

    // Auto-index new image directly from RAM for instant #search matching!
    if ((contentType || "").toLowerCase().startsWith("image/")) {
      extractVisualFingerprint(fileBuffer)
        .then((fp) => {
          photoSearchIndex.files[file.data.id] = {
            id: file.data.id,
            name: file.data.name,
            folderId: targetFolderId,
            personName: requestedFolderName,
            channelName: channelNameConverter(requestedFolderName),
            md5: incomingFileHash,
            webViewLink: file.data.webViewLink,
            thumbnailLink: null,
            fp,
          };
          savePhotoSearchIndex();
        })
        .catch(() => {});
    }

    scheduleFolderRebuild(channel.guild.id, requestedFolderName, targetFolderId);

    await safeEdit(
      statusMsg,
      `✅ **Bot ${worker.botIndex}** uploaded new file \`${attachmentName}\` to \`${requestedFolderName}\`! Refreshing channel cleanly...\n🔗 <${file.data.webViewLink}>`,
    );
  } catch (uploadError) {
    if (!downloaded) {
      await decrementPendingUpload(channel, messageId);
    }
    await safeEdit(
      statusMsg,
      `❌ **Upload Failed for \`${attachmentName}\`:** ${uploadError.message}`,
    );
    throw uploadError;
  }
}

async function executeTask(worker, task, drive) {
  try {
    switch (task.type) {
      case "REBUILD_REQUIRED":
        if (worker.botIndex === 0) {
          await handleRebuildRequired(worker, task, drive);
        }
        break;
      case "DEDUPE_DRIVE":
        await removeDuplicatesAcrossDrive(drive);
        break;
      case "CLEANUP_STRUCTURE":
        await handleCleanupStructure(worker, task);
        break;
      case "VERIFY_CHANNEL":
        await handleVerifyChannel(worker, task, drive);
        break;
      case "SYNC_FOLDER":
        await handleSyncFolder(worker, task, drive);
        break;
      case "UPLOAD":
        await handleUpload(worker, task, drive);
        break;
      default:
        console.warn(`⚠️ Unknown task type: ${task.type}`);
    }
  } catch (err) {
    console.error(
      `❌ Bot ${worker.botIndex} failed task ${task.type}:`,
      err.message,
    );
  } finally {
    releaseTaskKey(task);
  }
}

// ============================================================
// FAST TASK DISPATCHER (IMMEDIATE WAKE + NO DOUBLE-BOOKING)
// ============================================================
function pickIdleClient(preferredRole) {
  const readyIdle = clients.filter((c) => !c.isBusy && c.isReady());

  if (preferredRole === "COMMANDER") {
    return readyIdle.find((c) => c.botIndex === 0) || null;
  }

  return (
    readyIdle.find((c) => c.role === preferredRole) ||
    readyIdle.find((c) => c.botIndex !== 0) ||
    (clients.length === 1 ? readyIdle[0] : null) ||
    null
  );
}

function dispatchFromQueue(queue, preferredRole, drive) {
  while (queue.length > 0) {
    const bot = pickIdleClient(preferredRole);
    if (!bot) break;

    const task = queue.shift();
    bot.isBusy = true;
    executeTask(bot, task, drive).finally(() => {
      bot.isBusy = false;
      triggerDispatchSoon();
    });
  }
}

function startTaskDispatcher(drive) {
  activeDriveInstance = drive;
  return setInterval(() => {
    dispatchFromQueue(commanderQueue, "COMMANDER", drive);
    dispatchFromQueue(cleanerQueue, "CLEANER", drive);
    dispatchFromQueue(workerQueue, "WORKER", drive);
  }, CONFIG.DISPATCH_INTERVAL_MS);
}

// ============================================================
// SYNC CYCLE ORCHESTRATOR (FAST DELTA BY DEFAULT)
// ============================================================
async function queueSyncForGuilds(drive, guildIds, { mergeFolders = false } = {}) {
  const allowedGuildIds = guildIds.filter((id) => id === CONFIG.ALLOWED_GUILD_ID);
  if (allowedGuildIds.length === 0) return 0;

  if (mergeFolders) {
    await mergeDuplicateFolders(drive);
  }
  const folderGroups = await getGroupedSubfolders(drive, true);

  for (const guildId of allowedGuildIds) {
    enqueueUnique(
      cleanerQueue,
      {
        type: "CLEANUP_STRUCTURE",
        guildId,
        folderGroups,
      },
      `CLEANUP:${guildId}`,
    );

    for (const folderGroup of folderGroups) {
      enqueueUnique(
        cleanerQueue,
        {
          type: "VERIFY_CHANNEL",
          data: { guildId, folderGroup },
        },
        `VERIFY:${guildId}:${folderGroup.channelName}`,
      );
    }
  }

  return folderGroups.length;
}

// ============================================================
// FAST PARALLEL EXPRESS API SERVER
// ============================================================
let cachedFoldersData = {};
let lastCacheTime = 0;
let inFlightApiFetch = null;

async function fetchFoldersForApi(drive) {
  const folderMap = {};

  const baseEntries = await Promise.all(
    BASE_FOLDERS.map(async (base) => {
      const [subFolders, baseFolderMeta] = await Promise.all([
        getAllSubfolders(drive, base.id),
        drive.files
          .get({ fileId: base.id, fields: "name" })
          .catch(() => ({ data: { name: base.type } })),
      ]);

      return [
        { id: base.id, name: baseFolderMeta.data.name || base.type },
        ...subFolders,
      ];
    }),
  );

  const allFolders = baseEntries.flat();

  await mapWithConcurrency(allFolders, CONFIG.DRIVE_CONCURRENCY, async (folder) => {
    const folderFiles = await listDriveFiles(drive, {
      q: `'${escapeDriveQuery(folder.id)}' in parents and ${MEDIA_MIME_QUERY} and trashed=false`,
      fields:
        "nextPageToken, files(id, name, mimeType, webContentLink, webViewLink, createdTime)",
      pageSize: 200,
    });

    if (folderFiles.length > 0) {
      if (!folderMap[folder.name]) folderMap[folder.name] = [];
      folderMap[folder.name].push(...folderFiles);
    }
  });

  for (const files of Object.values(folderMap)) {
    files.sort((a, b) => new Date(b.createdTime) - new Date(a.createdTime));
  }

  cachedFoldersData = folderMap;
  lastCacheTime = Date.now();
  return cachedFoldersData;
}

function startApiServer(drive) {
  app.get("/api/health", (_req, res) => {
    const readyBots = clients.filter((c) => c.isReady()).length;
    res.json({
      ok: true,
      allowedGuildId: CONFIG.ALLOWED_GUILD_ID,
      readyBots,
      totalBots: clients.length,
      queues: {
        commander: commanderQueue.length,
        cleaner: cleanerQueue.length,
        worker: workerQueue.length,
      },
      activeSyncs: activeSyncs.size,
      md5CacheSize: md5Cache.size,
    });
  });

  app.get("/api/files", async (_req, res) => {
    try {
      const now = Date.now();
      const hasCache = Object.keys(cachedFoldersData).length > 0;
      const isFresh = now - lastCacheTime < CONFIG.API_CACHE_TTL_MS;

      if (hasCache && isFresh) {
        return res.json(cachedFoldersData);
      }

      // Stale-while-revalidate: serve cached data instantly while refreshing in background
      if (!inFlightApiFetch) {
        inFlightApiFetch = fetchFoldersForApi(drive).finally(() => {
          inFlightApiFetch = null;
        });
      }

      if (hasCache) {
        return res.json(cachedFoldersData);
      }

      const data = await inFlightApiFetch;
      res.json(data);
    } catch (error) {
      console.error("❌ API Error:", error.message);
      res.status(500).json({ error: "Failed to fetch folders from Drive" });
    }
  });

  const server = app.listen(CONFIG.PORT, () =>
    console.log(
      `🌐 Express API Server running on http://localhost:${CONFIG.PORT}`,
    ),
  );
  return server;
}

// ============================================================
// MAIN BOOTSTRAP
// ============================================================
async function start() {
  console.log(
    `🚀 Starting ${clients.length} Discord bot(s) in High-Speed Delta Queue Mode (Server: ${CONFIG.ALLOWED_GUILD_ID})...\n`,
  );

  const auth = await authorize();
  const drive = google.drive({ version: "v3", auth });

  const apiServer = startApiServer(drive);
  const intervals = [startTaskDispatcher(drive)];

  for (const client of clients) {
    client.once("clientReady", () => {
      console.log(
        `🤖 Bot [${client.botIndex}] logged in as ${client.user.tag} (Role: ${client.role})`,
      );

      if (client.botIndex === 0) {
        // Automatically ensure the #search channel exists in your personal server
        const personalGuild = client.guilds.cache.get(CONFIG.ALLOWED_GUILD_ID);
        if (personalGuild) {
          ensureSearchChannel(personalGuild).catch(() => {});
        }

        intervals.push(
          setInterval(() => {
            console.log(
              "⏱️ Commander pushing Drive Dedupe Task to Cleaner Queue...",
            );
            enqueueUnique(cleanerQueue, { type: "DEDUPE_DRIVE" }, "DEDUPE_DRIVE");
          }, CONFIG.DEDUPE_INTERVAL_MS),
        );

        intervals.push(
          setInterval(async () => {
            console.log("⏱️ Commander initiating automated Delta Sync Cycle...");
            try {
              if (client.guilds.cache.has(CONFIG.ALLOWED_GUILD_ID)) {
                await queueSyncForGuilds(drive, [CONFIG.ALLOWED_GUILD_ID], {
                  mergeFolders: true,
                });
              }
            } catch (err) {
              console.error("❌ Cron sync setup error:", err.message);
            }
          }, CONFIG.SYNC_INTERVAL_MS),
        );
      }
    });

    client.on("messageCreate", async (message) => {
      if (message.author.bot || !message.guild) return;
      if (message.guild.id !== CONFIG.ALLOWED_GUILD_ID) return;
      if (client.botIndex !== 0) return;

      const trimmed = message.content.trim();

      // %status command — inspect live worker pool, queues & search index
      if (trimmed === `${CONFIG.PREFIX}status`) {
        const ready = clients.filter((c) => c.isReady()).length;
        const busy = clients.filter((c) => c.isBusy).length;
        const indexedCount = Object.keys(photoSearchIndex.files).length;
        return message.reply(
          `⚡ **PhotoUpload Speed Status**\n` +
            `• Bots Online: **${ready}/${clients.length}** (${busy} busy)\n` +
            `• Queues: Commander **${commanderQueue.length}** · Cleaner **${cleanerQueue.length}** · Worker **${workerQueue.length}**\n` +
            `• Active Folder Syncs: **${activeSyncs.size}** · MD5 Cache: **${md5Cache.size}**\n` +
            `• \`#${CONFIG.SEARCH_CHANNEL_NAME}\` Visual Index: **${indexedCount}** photo(s)`,
        );
      }

      // %reindex command — force refresh of #search photo recognition index
      if (trimmed === `${CONFIG.PREFIX}reindex`) {
        const statusMsg = await message.reply(
          "🔍 Refreshing `#search` visual photo index across all Google Drive folders...",
        );
        try {
          await ensurePhotoSearchIndex(drive, {
            forceRefresh: true,
            onProgress: (txt) => safeEdit(statusMsg, txt),
          });
          const total = Object.keys(photoSearchIndex.files).length;
          await safeEdit(
            statusMsg,
            `✅ Visual photo search index updated! **${total}** photo(s) ready for instant matching in \`#${CONFIG.SEARCH_CHANNEL_NAME}\`.`,
          );
        } catch (err) {
          await safeEdit(statusMsg, `❌ Reindex failed: \`${err.message}\``);
        }
        return;
      }

      // %sync [folder | #channel | category | images/videos/pdfs | here] — smart sync
      if (trimmed === `${CONFIG.PREFIX}sync` || trimmed.startsWith(`${CONFIG.PREFIX}sync `)) {
        ensureSearchChannel(message.guild).catch(() => {});
        const targetArg = trimmed.slice(`${CONFIG.PREFIX}sync`.length).trim();

        if (!targetArg) {
          const statusMsg = await message.reply(
            "⚡ Starting smart sync for **all folders** (only folders with new non-duplicate files will rebuild)...",
          );
          try {
            const count = await queueSyncForGuilds(drive, [message.guild.id], {
              mergeFolders: true,
            });
            await safeEdit(
              statusMsg,
              `✅ **${count} Smart Sync Task(s)** queued! Channels with all files already present will NOT be wiped.`,
            );
          } catch (err) {
            console.error("❌ %sync failed:", err.message);
            await safeEdit(
              statusMsg,
              "❌ Commander Bot failed to fetch folders for sync.",
            );
          }
          return;
        }

        const statusMsg = await message.reply(
          `⚡ Looking up sync target \`${targetArg}\`...`,
        );
        try {
          const resolved = await resolveSyncTargets(
            drive,
            message.guild,
            targetArg,
            message.channel,
          );
          if (resolved.groups.length === 0) {
            return safeEdit(
              statusMsg,
              `❌ No folder, channel, or category found matching \`${targetArg}\`.\n` +
                `💡 Examples: \`${CONFIG.PREFIX}sync Rahul\`, \`${CONFIG.PREFIX}sync #rahul\`, \`${CONFIG.PREFIX}sync Google Drive Sync\`, \`${CONFIG.PREFIX}sync images\`, \`${CONFIG.PREFIX}sync here\``,
            );
          }
          for (const group of resolved.groups) {
            enqueueUnique(
              cleanerQueue,
              {
                type: "VERIFY_CHANNEL",
                data: { guildId: message.guild.id, folderGroup: group },
              },
              `VERIFY:${message.guild.id}:${group.channelName}`,
            );
          }
          const preview = resolved.groups
            .slice(0, 8)
            .map((g) => `\`#${g.channelName}\``)
            .join(", ");
          const extra =
            resolved.groups.length > 8
              ? ` +${resolved.groups.length - 8} more`
              : "";
          await safeEdit(
            statusMsg,
            `✅ Queued smart sync for ${resolved.label} (**${resolved.groups.length}** channel(s): ${preview}${extra}).\n` +
              `ℹ️ Only channels with genuinely new non-duplicate files will delete & re-upload.`,
          );
        } catch (err) {
          console.error("❌ Targeted %sync failed:", err.message);
          await safeEdit(statusMsg, `❌ Targeted sync failed: \`${err.message}\``);
        }
        return;
      }

      // %resync <folder | #channel | category | images/videos/pdfs | here> — force wipe & clean rebuild
      if (trimmed === `${CONFIG.PREFIX}resync` || trimmed.startsWith(`${CONFIG.PREFIX}resync `)) {
        const targetArg = trimmed.slice(`${CONFIG.PREFIX}resync`.length).trim();
        if (!targetArg) {
          return message.reply(
            `Usage: \`${CONFIG.PREFIX}resync <folder-name | #channel | category-name | here>\``,
          );
        }
        const statusMsg = await message.reply(
          `🔄 Looking up rebuild target \`${targetArg}\`...`,
        );
        try {
          const resolved = await resolveSyncTargets(
            drive,
            message.guild,
            targetArg,
            message.channel,
          );
          if (resolved.groups.length === 0) {
            return safeEdit(
              statusMsg,
              `❌ No Google Drive folder, channel, or category found matching \`${targetArg}\`.`,
            );
          }
          for (const group of resolved.groups) {
            enqueueUnique(
              cleanerQueue,
              {
                type: "VERIFY_CHANNEL",
                data: {
                  guildId: message.guild.id,
                  folderGroup: group,
                  forceRebuild: true,
                },
              },
              `FORCE_VERIFY:${message.guild.id}:${group.channelName}`,
            );
          }
          const preview = resolved.groups
            .slice(0, 8)
            .map((g) => `\`#${g.channelName}\``)
            .join(", ");
          const extra =
            resolved.groups.length > 8
              ? ` +${resolved.groups.length - 8} more`
              : "";
          await safeEdit(
            statusMsg,
            `✅ Queued full clean rebuild for ${resolved.label} (**${resolved.groups.length}** channel(s): ${preview}${extra}).`,
          );
        } catch (err) {
          await safeEdit(statusMsg, `❌ Resync failed: \`${err.message}\``);
        }
        return;
      }

      if (message.attachments.size === 0) return;

      // #search channel → identify person & similar photos across Google Drive folders!
      if (message.channel.name.toLowerCase() === CONFIG.SEARCH_CHANNEL_NAME) {
        await handlePhotoSearchMessage(message, drive);
        return;
      }

      if (message.channel.name !== CONFIG.UPLOAD_CHANNEL_NAME) {
        await message.reply(
          `⚠️ Upload files in \`#${CONFIG.UPLOAD_CHANNEL_NAME}\` or search photos in \`#${CONFIG.SEARCH_CHANNEL_NAME}\`.`,
        );
        return;
      }

      const requestedFolderName = sanitizeFolderName(trimmed);
      const tasksToPush = [];

      for (const [, attachment] of message.attachments) {
        if (!isSupportedAttachment(attachment)) continue;

        tasksToPush.push({
          type: "UPLOAD",
          data: {
            channelId: message.channel.id,
            messageId: message.id,
            requestedFolderName,
            attachmentUrl: attachment.url,
            attachmentName: attachment.name,
            contentType: attachment.contentType || "",
          },
        });
      }

      if (tasksToPush.length > 0) {
        pendingUploadDownloads.set(message.id, tasksToPush.length);
        workerQueue.push(...tasksToPush);
        triggerDispatchSoon();
      } else if (message.deletable) {
        await message.delete().catch(() => {});
      }
    });
  }

  // Graceful shutdown
  const shutdown = (signal) => {
    console.log(`\n🛑 Received ${signal}. Shutting down cleanly...`);
    for (const timer of intervals) clearInterval(timer);
    apiServer.close(() => {});
    for (const client of clients) client.destroy();
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (err) => {
    console.error("❌ Unhandled promise rejection:", err);
  });

  const loginResults = await Promise.all(
    clients.map(async (client) => {
      const token = client.botToken;

      const envName =
        token === process.env.DISCORD_TOKEN
          ? "DISCORD_TOKEN"
          : Object.keys(process.env).find(
              (key) =>
                process.env[key] === token && /^DISCORD_TOKEN_\d+$/.test(key),
            ) || "UNKNOWN_TOKEN";

      try {
        await client.login(token);
        console.log(
          `✅ Bot ${client.botIndex} logged in successfully (${envName})`,
        );
        return true;
      } catch (error) {
        console.error(
          `❌ INVALID TOKEN: Bot ${client.botIndex} (${envName})`,
          error.message,
        );
        return false;
      }
    }),
  );

  const failed = loginResults.filter((result) => !result).length;

  console.log(
    `\n📊 Login Summary: ${clients.length - failed}/${clients.length} bots connected.`,
  );
}

start().catch((error) => {
  console.error("\n❌ Startup error:");
  console.error(error.message || error);
  process.exit(1);
});
