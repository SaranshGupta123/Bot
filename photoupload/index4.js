require("dotenv").config();

const fs = require("fs");
const path = require("path");
const readline = require("readline");
const crypto = require("crypto");
const { Readable } = require("stream");

const { Client, GatewayIntentBits, ChannelType } = require("discord.js");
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
  PORT: Number(process.env.PORT) || 3005,
  CACHE_DURATION_MS: 30 * 1000,
  DISPATCH_INTERVAL_MS: 1000,
  DEDUPE_INTERVAL_MS: 60 * 60 * 1000,
  SYNC_INTERVAL_MS: 30 * 60 * 1000,
  FOLDER_LOCK_TTL_MS: 15 * 1000,
  DOWNLOAD_TIMEOUT_MS: 60 * 1000,
  DISCORD_UPLOAD_LIMIT_BYTES:
    (Number(process.env.DISCORD_UPLOAD_LIMIT_MB) || 24) * 1024 * 1024,
  MAX_ATTACHMENTS_PER_BATCH: 5,
  BATCH_DELAY_MS: 3500,
  LARGE_FILE_DELAY_MS: 2000,
  MAX_CHANNELS_PER_CATEGORY: 48,
  CATEGORY_PREFIX: "Google Drive Sync",
  UPLOAD_CHANNEL_NAME: "uploads",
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
// TASK QUEUES & CONCURRENCY TRACKERS
// ============================================================
const commanderQueue = [];
const cleanerQueue = [];
const workerQueue = [];

const queuedTaskKeys = new Set(); // Prevents duplicate queued tasks
const activeSyncs = new Set(); // Key: `${guildId}:${safeChannelName}`
const pendingUploadDownloads = new Map(); // Key: messageId -> remaining attachments
const folderCreationLocks = new Map(); // Key: `${parentFolderId}_${folderName}`
const categoryCreationLocks = new Map(); // Key: guildId

function enqueueUnique(queue, task, dedupeKey) {
  if (dedupeKey) {
    if (queuedTaskKeys.has(dedupeKey)) return false;
    queuedTaskKeys.add(dedupeKey);
    task._dedupeKey = dedupeKey;
  }
  queue.push(task);
  return true;
}

function releaseTaskKey(task) {
  if (task._dedupeKey) {
    queuedTaskKeys.delete(task._dedupeKey);
  }
}

// ============================================================
// GOOGLE OAUTH
// ============================================================
const SCOPES = ["https://www.googleapis.com/auth/drive"];
const CREDENTIALS_PATH = path.resolve(process.env.GOOGLE_CREDENTIALS_FILE);
const TOKEN_PATH = path.resolve(process.env.GOOGLE_TOKEN_FILE || "token.json");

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

async function authorize() {
  const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"));
  const { client_secret, client_id, redirect_uris } =
    credentials.installed || credentials.web || {};

  if (!client_id || !client_secret) {
    throw new Error(
      "❌ credentials.json is not a valid Google OAuth client file.",
    );
  }

  const oAuth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris ? redirect_uris[0] : "urn:ietf:wg:oauth:2.0:oob",
  );

  // Persist refreshed tokens automatically
  oAuth2Client.on("tokens", (newTokens) => {
    saveOAuthTokens(newTokens);
  });

  if (fs.existsSync(TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
    oAuth2Client.setCredentials(token);
    return oAuth2Client;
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

// ============================================================
// GENERAL HELPERS
// ============================================================
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
    // Message may have been deleted or channel unavailable
  }
}

// ============================================================
// GOOGLE DRIVE HELPERS
// ============================================================
async function listDriveFiles(drive, params) {
  const items = [];
  let pageToken = null;
  do {
    const res = await drive.files.list({
      pageSize: 1000,
      ...params,
      pageToken,
    });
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
  fields = "id, name, size, webViewLink",
) {
  const seenIds = new Set();
  const combined = [];

  for (const folderId of folderIds) {
    const files = await listDriveFiles(drive, {
      q: `'${escapeDriveQuery(folderId)}' in parents and ${MEDIA_MIME_QUERY} and trashed=false`,
      fields: `nextPageToken, files(${fields})`,
    });
    for (const file of files) {
      if (!seenIds.has(file.id)) {
        seenIds.add(file.id);
        combined.push(file);
      }
    }
  }

  return combined;
}

/**
 * Groups subfolders across Images, Videos, and PDFs by their Discord channel name
 * so folders sharing a name across media types sync cleanly into one channel
 * instead of wiping each other.
 */
async function getGroupedSubfolders(drive) {
  const folderLists = await Promise.all(
    BASE_FOLDERS.map((base) => getAllSubfolders(drive, base.id)),
  );

  const groupMap = new Map();
  for (const folder of folderLists.flat()) {
    const channelName = channelNameConverter(folder.name);
    if (!groupMap.has(channelName)) {
      groupMap.set(channelName, {
        channelName,
        name: folder.name,
        folderIds: [],
      });
    }
    const group = groupMap.get(channelName);
    if (!group.folderIds.includes(folder.id)) {
      group.folderIds.push(folder.id);
    }
  }

  return Array.from(groupMap.values());
}

async function resolveFolderGroupByName(drive, folderName, fallbackFolderId) {
  const targetChannelName = channelNameConverter(folderName);
  const groups = await getGroupedSubfolders(drive);
  const existing = groups.find((g) => g.channelName === targetChannelName);
  if (existing) {
    if (fallbackFolderId && !existing.folderIds.includes(fallbackFolderId)) {
      existing.folderIds.push(fallbackFolderId);
    }
    return existing;
  }
  return {
    channelName: targetChannelName,
    name: folderName,
    folderIds: fallbackFolderId ? [fallbackFolderId] : [],
  };
}

// Memory-locked folder creation to prevent duplicate folders on concurrent uploads
async function getOrCreateFolder(drive, folderName, parentFolderId) {
  const lockKey = `${parentFolderId}_${folderName.toLowerCase()}`;

  if (folderCreationLocks.has(lockKey)) {
    return folderCreationLocks.get(lockKey);
  }

  const creationPromise = (async () => {
    const safeFolderName = escapeDriveQuery(folderName);
    const res = await drive.files.list({
      q: `mimeType='application/vnd.google-apps.folder' and name='${safeFolderName}' and '${escapeDriveQuery(parentFolderId)}' in parents and trashed=false`,
      fields: "files(id, name)",
      spaces: "drive",
      pageSize: 10,
    });

    if (res.data.files && res.data.files.length > 0) {
      return res.data.files[0].id;
    }

    const folder = await drive.files.create({
      resource: {
        name: folderName,
        mimeType: "application/vnd.google-apps.folder",
        parents: [parentFolderId],
      },
      fields: "id",
    });
    return folder.data.id;
  })();

  folderCreationLocks.set(lockKey, creationPromise);

  try {
    const folderId = await creationPromise;
    setTimeout(
      () => folderCreationLocks.delete(lockKey),
      CONFIG.FOLDER_LOCK_TTL_MS,
    );
    return folderId;
  } catch (err) {
    folderCreationLocks.delete(lockKey);
    throw err;
  }
}

// Merges duplicate folders with the same name within each base folder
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
          for (const file of files) {
            try {
              await drive.files.update({
                fileId: file.id,
                addParents: targetFolder.id,
                removeParents: oldFolder.id,
                fields: "id, parents",
              });
            } catch (moveErr) {
              failedMoves++;
              console.error(
                `⚠️ [CLEANER] Failed moving file ${file.id} out of duplicate folder "${name}":`,
                moveErr.message,
              );
            }
          }

          // Only delete the duplicate folder if every file was safely moved
          if (failedMoves === 0) {
            try {
              await drive.files.delete({ fileId: oldFolder.id });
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
      fields: "nextPageToken, files(id, name, md5Checksum, createdTime)",
      spaces: "drive",
    });

    const fileMap = new Map();
    for (const file of allFiles) {
      if (!file.md5Checksum) continue;
      if (!fileMap.has(file.md5Checksum)) fileMap.set(file.md5Checksum, []);
      fileMap.get(file.md5Checksum).push(file);
    }

    let deletedCount = 0;
    for (const files of fileMap.values()) {
      if (files.length <= 1) continue;

      files.sort((a, b) => new Date(a.createdTime) - new Date(b.createdTime));
      for (const file of files.slice(1)) {
        try {
          await drive.files.delete({ fileId: file.id });
          deletedCount++;
        } catch (err) {
          console.error(
            `⚠️ [CLEANER] Failed deleting duplicate file ${file.name} (${file.id}):`,
            err.message,
          );
        }
      }
    }

    console.log(
      `✅ [CLEANER] File deduplication complete. Removed ${deletedCount} duplicate file(s) from Drive.\n`,
    );
  } catch (error) {
    console.error(
      "❌ [CLEANER] Error during Drive deduplication:",
      error.message,
    );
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

// ============================================================
// STRICT SYNC SCANNER
// ============================================================
async function checkChannelForInconsistencies(
  channel,
  expectedNameCounts,
  driveFileIds,
  totalDriveFilesCount,
) {
  try {
    let lastId;
    const foundNameCounts = new Map();
    const foundDriveLinks = new Set();
    let needsWipe = false;
    let totalDiscordFiles = 0;

    while (!needsWipe) {
      const options = { limit: 100 };
      if (lastId) options.before = lastId;

      const messages = await channel.messages.fetch(options);
      if (messages.size === 0) break;

      lastId = messages.lastKey();

      for (const [, msg] of messages) {
        if (!msg.author.bot) continue;

        for (const [, attachment] of msg.attachments) {
          const safeName = normalizeFileName(attachment.name);
          const expectedCount = expectedNameCounts.get(safeName);

          if (!expectedCount) {
            needsWipe = true;
            break;
          }

          const currentCount = (foundNameCounts.get(safeName) || 0) + 1;
          if (currentCount > expectedCount) {
            needsWipe = true;
            break;
          }

          foundNameCounts.set(safeName, currentCount);
          totalDiscordFiles++;
        }

        if (needsWipe) break;

        const driveLinkMatch = msg.content.match(
          /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
        );
        if (driveLinkMatch) {
          const driveId = driveLinkMatch[1];
          if (!driveFileIds.has(driveId) || foundDriveLinks.has(driveId)) {
            needsWipe = true;
            break;
          }
          foundDriveLinks.add(driveId);
          totalDiscordFiles++;
        }
      }
    }

    if (!needsWipe && totalDiscordFiles !== totalDriveFilesCount) {
      needsWipe = true;
    }

    return { needsWipe, errored: false };
  } catch (error) {
    // Do NOT wipe a channel on transient Discord/network errors
    console.error(
      `⚠️ Failed scanning #${channel.name} for inconsistencies (skipping wipe):`,
      error.message,
    );
    return { needsWipe: false, errored: true };
  }
}

// ============================================================
// TASK HANDLERS
// ============================================================
async function handleRebuildRequired(worker, task, drive) {
  const { guildId, folderGroup, allFiles } = task;
  if (guildId !== CONFIG.ALLOWED_GUILD_ID) return;
  console.log(
    `👑 Bot ${worker.botIndex} [COMMANDER] received cleanup report. Ordering Workers to rebuild #${folderGroup.channelName}...`,
  );

  const filesToSync =
    allFiles ?? (await getMediaFilesInFolders(drive, folderGroup.folderIds));

  enqueueUnique(
    workerQueue,
    {
      type: "SYNC_FOLDER",
      data: { guildId, folderGroup, allFiles: filesToSync },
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
      `💥 Bot ${worker.botIndex} found duplicate category name: ${name}. Merging extras.`,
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
    if (duplicateChans.length <= 1 || name === CONFIG.UPLOAD_CHANNEL_NAME) {
      continue;
    }

    console.log(
      `💥 Bot ${worker.botIndex} found duplicate channels for #${name}. Wiping all to force clean rebuild.`,
    );
    for (const ch of duplicateChans) {
      await ch.delete().catch(() => {});
    }

    if (task.folderGroups) {
      const matchingGroup = task.folderGroups.find(
        (g) => g.channelName === name,
      );
      if (matchingGroup) {
        enqueueUnique(
          commanderQueue,
          {
            type: "REBUILD_REQUIRED",
            guildId: task.guildId,
            folderGroup: matchingGroup,
          },
          `REBUILD:${task.guildId}:${matchingGroup.channelName}`,
        );
      }
    }
  }
}

async function handleVerifyChannel(worker, task, drive) {
  const { guildId } = task.data;
  if (guildId !== CONFIG.ALLOWED_GUILD_ID) return;
  let { folderGroup } = task.data;

  // If triggered from UPLOAD with a single folder, resolve any sibling folders across Images/Videos/PDFs
  if (!folderGroup && task.data.folder) {
    folderGroup = await resolveFolderGroupByName(
      drive,
      task.data.folder.name,
      task.data.folder.id,
    );
  }

  if (!folderGroup || folderGroup.folderIds.length === 0) return;

  const syncKey = `${guildId}:${folderGroup.channelName}`;
  if (activeSyncs.has(syncKey)) return;

  const guild = worker.guilds.cache.get(guildId);
  if (!guild) return;

  const allFiles = await getMediaFilesInFolders(drive, folderGroup.folderIds);
  const channel = findSyncChannel(guild, folderGroup.channelName);

  let needsRebuild = false;

  if (channel) {
    const expectedNameCounts = new Map();
    const driveFileIds = new Set();

    for (const f of allFiles) {
      const safeFileName = normalizeFileName(f.name);
      expectedNameCounts.set(
        safeFileName,
        (expectedNameCounts.get(safeFileName) || 0) + 1,
      );
      driveFileIds.add(f.id);
    }

    const scanResult = await checkChannelForInconsistencies(
      channel,
      expectedNameCounts,
      driveFileIds,
      allFiles.length,
    );

    if (scanResult.errored) return;

    if (scanResult.needsWipe) {
      console.log(
        `💥 Bot ${worker.botIndex} detected missing/duplicate files in #${channel.name}. Wiping channel for fresh rebuild.`,
      );
      await channel.delete().catch(() => {});
      needsRebuild = true;
    }
  } else {
    needsRebuild = true;
  }

  if (needsRebuild) {
    enqueueUnique(
      commanderQueue,
      {
        type: "REBUILD_REQUIRED",
        guildId,
        folderGroup,
        allFiles,
      },
      `REBUILD:${guildId}:${folderGroup.channelName}`,
    );
  }
}

async function handleSyncFolder(worker, task, drive) {
  const { guildId, folderGroup, allFiles } = task.data;
  if (guildId !== CONFIG.ALLOWED_GUILD_ID) return;
  const guild = worker.guilds.cache.get(guildId);
  if (!guild) return;

  const safeName = folderGroup.channelName;
  const syncKey = `${guildId}:${safeName}`;

  if (activeSyncs.has(syncKey)) {
    console.log(
      `⚠️ Bot ${worker.botIndex} skipping #${safeName} (already being synced).`,
    );
    return;
  }

  activeSyncs.add(syncKey);

  try {
    if (findSyncChannel(guild, safeName)) return;

    console.log(
      `🏗️ Bot ${worker.botIndex} [WORKER] creating and syncing #${safeName}...`,
    );

    const category = await getAvailableCategory(guild);
    const channel = await guild.channels.create({
      name: safeName,
      type: ChannelType.GuildText,
      parent: category.id,
      topic: `Syncing files from Google Drive folder: ${folderGroup.name}`,
    });

    if (allFiles.length === 0) return;

    await channel
      .send(
        `🔄 Bot ${worker.botIndex} is performing a clean sync of **${allFiles.length}** file(s) for **${folderGroup.name}**...`,
      )
      .catch(() => {});

    let currentAttachments = [];
    let currentBatchSize = 0;

    const cleanupStreams = (attachments) => {
      for (const item of attachments) {
        if (item.attachment && typeof item.attachment.destroy === "function") {
          item.attachment.destroy();
        }
      }
    };

    const sendBatch = async () => {
      if (currentAttachments.length === 0) return;
      const batch = currentAttachments;
      currentAttachments = [];
      currentBatchSize = 0;

      try {
        await channel.send({ files: batch });
      } catch (err) {
        console.error(
          `⚠️ Bot ${worker.botIndex} failed sending batch to #${safeName}:`,
          err.message,
        );
        cleanupStreams(batch);
      }

      await delay(CONFIG.BATCH_DELAY_MS);
    };

    for (const file of allFiles) {
      const fileSize = parseInt(file.size || "0", 10);

      if (fileSize > CONFIG.DISCORD_UPLOAD_LIMIT_BYTES) {
        await channel
          .send(
            `⚠️ **${normalizeFileName(file.name)}** is too large (>25MB). Link: ${file.webViewLink}`,
          )
          .catch(() => {});
        await delay(CONFIG.LARGE_FILE_DELAY_MS);
        continue;
      }

      if (
        currentBatchSize + fileSize > CONFIG.DISCORD_UPLOAD_LIMIT_BYTES ||
        currentAttachments.length >= CONFIG.MAX_ATTACHMENTS_PER_BATCH
      ) {
        await sendBatch();
      }

      try {
        const res = await drive.files.get(
          { fileId: file.id, alt: "media" },
          { responseType: "stream" },
        );
        // Prevent uncaught stream error from crashing the process
        res.data.on("error", (streamErr) => {
          console.error(
            `⚠️ Drive stream error for ${file.name}:`,
            streamErr.message,
          );
        });
        currentAttachments.push({
          attachment: res.data,
          name: normalizeFileName(file.name),
        });
        currentBatchSize += fileSize;
      } catch (err) {
        console.error(
          `⚠️ Bot ${worker.botIndex} failed fetching ${file.name} from Drive:`,
          err.message,
        );
      }
    }

    await sendBatch();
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
    // Original message may already be deleted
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
      `👷 **Bot ${worker.botIndex}** [WORKER] accepted upload task for \`${attachmentName}\`...`,
    );

    const baseFolderId = getBaseFolderIdForAttachment(
      contentType,
      attachmentName,
    );
    const targetFolderId = requestedFolderName
      ? await getOrCreateFolder(drive, requestedFolderName, baseFolderId)
      : baseFolderId;

    await safeEdit(
      statusMsg,
      `⏳ **Bot ${worker.botIndex}** downloading \`${attachmentName}\` to check for duplicates...`,
    );

    let fileBuffer;
    try {
      const response = await fetch(attachmentUrl, {
        signal: AbortSignal.timeout(CONFIG.DOWNLOAD_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`Download failed with HTTP ${response.status}`);
      }
      fileBuffer = Buffer.from(await response.arrayBuffer());
    } finally {
      downloaded = true;
      await decrementPendingUpload(channel, messageId);
    }

    const incomingFileHash = crypto
      .createHash("md5")
      .update(fileBuffer)
      .digest("hex");

    const safeAttachmentName = escapeDriveQuery(attachmentName);
    const sameNameFiles = await listDriveFiles(drive, {
      q: `name='${safeAttachmentName}' and trashed=false`,
      fields: "nextPageToken, files(id, name, md5Checksum, parents)",
      pageSize: 100,
    });

    let duplicateFile = sameNameFiles.find(
      (f) => f.md5Checksum === incomingFileHash,
    );

    if (!duplicateFile) {
      const targetFolderFiles = await listDriveFiles(drive, {
        q: `'${escapeDriveQuery(targetFolderId)}' in parents and trashed=false`,
        fields: "nextPageToken, files(id, name, md5Checksum, parents)",
      });
      duplicateFile = targetFolderFiles.find(
        (f) => f.md5Checksum === incomingFileHash,
      );
    }

    if (duplicateFile) {
      const currentParentId =
        duplicateFile.parents && duplicateFile.parents.length > 0
          ? duplicateFile.parents[0]
          : null;

      if (currentParentId === targetFolderId) {
        await safeEdit(
          statusMsg,
          `⚠️ **Skipped!** Bot ${worker.botIndex} found a duplicate already in \`${requestedFolderName}\`: \`${duplicateFile.name}\`.`,
        );
        return;
      }

      if (currentParentId) {
        await safeEdit(
          statusMsg,
          `🔄 **Bot ${worker.botIndex}** found this file in another folder. Moving it to \`${requestedFolderName}\`...`,
        );

        await drive.files.update({
          fileId: duplicateFile.id,
          addParents: targetFolderId,
          removeParents: duplicateFile.parents.join(","),
          fields: "id, parents",
        });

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
        } catch {
          // Old parent may be inaccessible
        }

        enqueueUnique(
          cleanerQueue,
          {
            type: "VERIFY_CHANNEL",
            data: {
              guildId: channel.guild.id,
              folder: { id: targetFolderId, name: requestedFolderName },
            },
          },
          `VERIFY:${channel.guild.id}:${channelNameConverter(requestedFolderName)}`,
        );

        await safeEdit(
          statusMsg,
          `✅ **Bot ${worker.botIndex}** moved \`${attachmentName}\` from \`${oldFolderName}\` to \`${requestedFolderName}\`! Channels will sync shortly.`,
        );
        return;
      }
    }

    await safeEdit(
      statusMsg,
      `☁️ **Bot ${worker.botIndex}** uploading \`${attachmentName}\` to Google Drive...`,
    );

    const file = await drive.files.create({
      resource: { name: attachmentName, parents: [targetFolderId] },
      media: {
        mimeType: contentType || "application/octet-stream",
        body: Readable.from(fileBuffer),
      },
      fields: "id, name, webViewLink",
    });

    enqueueUnique(
      cleanerQueue,
      {
        type: "VERIFY_CHANNEL",
        data: {
          guildId: channel.guild.id,
          folder: { id: targetFolderId, name: requestedFolderName },
        },
      },
      `VERIFY:${channel.guild.id}:${channelNameConverter(requestedFolderName)}`,
    );

    await safeEdit(
      statusMsg,
      `✅ **Bot ${worker.botIndex}** successfully uploaded to Drive!\n🔗 <${file.data.webViewLink}>`,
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
// TASK DISPATCHER (NO DOUBLE-BOOKING)
// ============================================================
function pickIdleClient(preferredRole) {
  const readyIdle = clients.filter((c) => !c.isBusy && c.isReady());

  if (preferredRole === "COMMANDER") {
    return readyIdle.find((c) => c.botIndex === 0) || null;
  }

  // Prefer matching role, then fall back to any other non-commander idle bot,
  // and finally Commander if running in single-bot mode.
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
    });
  }
}

function startTaskDispatcher(drive) {
  return setInterval(() => {
    dispatchFromQueue(commanderQueue, "COMMANDER", drive);
    dispatchFromQueue(cleanerQueue, "CLEANER", drive);
    dispatchFromQueue(workerQueue, "WORKER", drive);
  }, CONFIG.DISPATCH_INTERVAL_MS);
}

// ============================================================
// SYNC CYCLE ORCHESTRATOR (USED BY CRON & !sync)
// ============================================================
async function queueSyncForGuilds(drive, guildIds) {
  const allowedGuildIds = guildIds.filter((id) => id === CONFIG.ALLOWED_GUILD_ID);
  if (allowedGuildIds.length === 0) return 0;

  // Always merge duplicate folders first so files group cleanly
  await mergeDuplicateFolders(drive);
  const folderGroups = await getGroupedSubfolders(drive);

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
// EXPRESS API SERVER LOGIC
// ============================================================
let cachedFoldersData = {};
let lastCacheTime = 0;
let inFlightApiFetch = null;

async function fetchFoldersForApi(drive) {
  const folderMap = {};

  for (const base of BASE_FOLDERS) {
    const subFolders = await getAllSubfolders(drive, base.id);
    const baseFolderMeta = await drive.files
      .get({ fileId: base.id, fields: "name" })
      .catch(() => ({ data: { name: base.type } }));

    subFolders.unshift({
      id: base.id,
      name: baseFolderMeta.data.name || base.type,
    });

    for (const folder of subFolders) {
      const folderFiles = await listDriveFiles(drive, {
        q: `'${escapeDriveQuery(folder.id)}' in parents and ${MEDIA_MIME_QUERY} and trashed=false`,
        fields:
          "nextPageToken, files(id, name, mimeType, webContentLink, webViewLink, createdTime)",
        pageSize: 100,
      });

      if (folderFiles.length > 0) {
        if (!folderMap[folder.name]) {
          folderMap[folder.name] = [];
        }
        folderMap[folder.name].push(...folderFiles);
      }
    }
  }

  // Sort merged folder entries newest first
  for (const files of Object.values(folderMap)) {
    files.sort((a, b) => new Date(b.createdTime) - new Date(a.createdTime));
  }

  cachedFoldersData = folderMap;
  lastCacheTime = Date.now();
  return cachedFoldersData;
}

function startApiServer(drive) {
  app.get("/api/files", async (req, res) => {
    try {
      const now = Date.now();
      if (
        Object.keys(cachedFoldersData).length > 0 &&
        now - lastCacheTime < CONFIG.CACHE_DURATION_MS
      ) {
        return res.json(cachedFoldersData);
      }

      if (!inFlightApiFetch) {
        inFlightApiFetch = fetchFoldersForApi(drive).finally(() => {
          inFlightApiFetch = null;
        });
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
    `🚀 Starting ${clients.length} Discord bot(s) in Role-Based Task Queue Mode...\n`,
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
            console.log("⏱️ Commander initiating automated Sync Cycle...");
            try {
              if (client.guilds.cache.has(CONFIG.ALLOWED_GUILD_ID)) {
                await queueSyncForGuilds(drive, [CONFIG.ALLOWED_GUILD_ID]);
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

      // !sync command
      if (trimmed === "!sync") {
        const statusMsg = await message.reply(
          "🔄 Commander Bot is merging duplicate folders & assessing validation tasks...",
        );
        try {
          const count = await queueSyncForGuilds(drive, [message.guild.id]);
          await safeEdit(
            statusMsg,
            `✅ **${count} Strict Sync Task(s)** deployed! Cleaner Bots will purge bad data, then report to Commander to organize Worker rebuilds.`,
          );
        } catch (err) {
          console.error("❌ !sync failed:", err.message);
          await safeEdit(
            statusMsg,
            "❌ Commander Bot failed to fetch folders for sync.",
          );
        }
        return;
      }

      if (message.attachments.size === 0) return;

      if (message.channel.name !== CONFIG.UPLOAD_CHANNEL_NAME) {
        await message.reply(
          `⚠️ Please upload files in the \`#${CONFIG.UPLOAD_CHANNEL_NAME}\` channel only.`,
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
