// ============================================================================
// ANTI-SCAM BOT MODULE (#29) — Real-Time Phishing, Fake Nitro, Crypto Drainer,
// Lookalike Domain (dlscord/stean/homoglyph) & Suspicious Link Shield
// Dedicated alert channel (`%setchannel antiscam #anti-scam`), custom SQLite
// blocklist/allowlist, URL scanner (`%scam check <url>`) & auto-action.
// Works inside antinuke.js suite AND standalone (`node modules/antiScam.js`).
// ============================================================================

const path = require("path");
const { EmbedBuilder, Events } = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");

const KNOWN_SCAM_DOMAINS = new Set([
  "dlscord.gift",
  "dlscord.com",
  "discorcl.com",
  "discorcl.gift",
  "discord-nitro.com",
  "discord-nitro.gift",
  "discordgift.site",
  "free-nitro.com",
  "nitro-drop.com",
  "steancommunity.com",
  "steamcommunlty.com",
  "steamcomunnity.com",
  "steamcommunity-gift.com",
  "roblox-free-robux.com",
  "claim-airdrop-now.com",
]);

const LEGIT_DOMAINS = new Set([
  "discord.com",
  "discord.gg",
  "discord.gift",
  "discordapp.com",
  "steamcommunity.com",
  "steampowered.com",
  "store.steampowered.com",
  "roblox.com",
  "github.com",
  "youtube.com",
  "youtu.be",
  "google.com",
  "drive.google.com",
  "twitch.tv",
]);

const SCAM_TEXT_PATTERNS = [
  { re: /(free\s+discord\s+nitro|claim\s+your\s+free\s+nitro|nitro\s+for\s+3\s+months).{0,80}https?:\/\//i, reason: "Fake Free Nitro Phishing Lure", severity: 95 },
  { re: /(steam\s+gift|50\$\s+steam|csgo\s+skin\s+giveaway|accidentally\s+reported\s+your\s+steam).{0,80}https?:\/\//i, reason: "Fake Steam Gift / Account Phishing", severity: 95 },
  { re: /(connect\s+wallet|claim\s+airdrop|free\s+eth|free\s+sol|mint\s+now).{0,80}https?:\/\//i, reason: "Crypto Drainer / Fake Airdrop Lure", severity: 90 },
  { re: /(test\s+my\s+game|try\s+my\s+beta\s+game).{0,100}(\.exe|\.zip|\.rar|mega\.nz|mediafire)/i, reason: "Malware 'Try My Game' Trojan Lure", severity: 92 },
];

function extractUrls(text) {
  const matches = String(text || "").match(/https?:\/\/[^\s<>()]+/gi) || [];
  return matches.map((u) => u.replace(/[),.;!?]+$/, ""));
}

function getHostname(urlStr) {
  try {
    return new URL(urlStr).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function isLookalikeBrand(host) {
  if (!host || LEGIT_DOMAINS.has(host)) return null;
  // Punycode / IDN homograph attack
  if (host.startsWith("xn--") || host.includes(".xn--")) {
    return "Punycode / Homoglyph Lookalike Domain";
  }
  // Discord typosquatting
  if (/(d[i1l]sc[o0]r[dcl]|dls[c]ord|disc0rd|discord-?nitro|discord-?gift|nitro-?gift)/i.test(host) && !host.endsWith(".discord.com") && !host.endsWith(".discordapp.com")) {
    return "Lookalike Discord / Fake Nitro Domain";
  }
  // Steam typosquatting
  if (/(stea?mcomm?un|steancomm|stearncomm|steam-?gift|steam-?nitro)/i.test(host) && !host.endsWith(".steampowered.com") && !host.endsWith(".steamcommunity.com")) {
    return "Lookalike Steam Phishing Domain";
  }
  // Raw IP address URL
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return "Suspicious Raw IP URL";
  }
  return null;
}

function scanMessageForScams(text, { customBlocked = new Set(), customAllowed = new Set() } = {}) {
  const urls = extractUrls(text);
  const findings = [];

  for (const url of urls) {
    const host = getHostname(url);
    if (!host || customAllowed.has(host)) continue;

    if (KNOWN_SCAM_DOMAINS.has(host) || customBlocked.has(host)) {
      findings.push({ url, host, reason: "Known Phishing / Scam Domain", severity: 100 });
      continue;
    }
    const lookalike = isLookalikeBrand(host);
    if (lookalike) {
      findings.push({ url, host, reason: lookalike, severity: 95 });
      continue;
    }
    if (/\.(ru|tk|ml|ga|cf|gq|xyz|top|click)$/i.test(host) && /(nitro|steam|gift|claim|airdrop|discord|verify|login)/i.test(url)) {
      findings.push({ url, host, reason: "High-Risk TLD + Phishing Keyword Path", severity: 88 });
    }
  }

  for (const p of SCAM_TEXT_PATTERNS) {
    if (p.re.test(text)) {
      const anyAllowed = urls.length > 0 && urls.every((u) => customAllowed.has(getHostname(u)) || LEGIT_DOMAINS.has(getHostname(u)));
      if (!anyAllowed) {
        findings.push({ url: urls[0] || "", host: getHostname(urls[0] || ""), reason: p.reason, severity: p.severity });
      }
    }
  }

  findings.sort((a, b) => b.severity - a.severity);
  return {
    isScam: findings.length > 0,
    top: findings[0] || null,
    findings,
  };
}

function initAntiScamModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "antiscam.sqlite");
  const scdb = openSafeDatabase(dbPath, { label: "AntiScam" });

  scdb.exec(`
    CREATE TABLE IF NOT EXISTS scam_config (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      action TEXT NOT NULL DEFAULT 'delete',
      log_channel_id TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS scam_domains (
      guild_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'block',
      PRIMARY KEY (guild_id, domain)
    );
    CREATE TABLE IF NOT EXISTS scam_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      reason TEXT NOT NULL,
      action_taken TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  function getConfig(guildId) {
    const row = scdb.prepare("SELECT * FROM scam_config WHERE guild_id = ?").get(String(guildId));
    const routed = channelRouter.getRouteChannelId(guildId, "antiscam") || "";
    if (row) return { ...row, log_channel_id: row.log_channel_id || routed };
    return { guild_id: String(guildId), enabled: 1, action: "delete", log_channel_id: routed };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = { ...cur, ...patch };
    const safeAct = ["log", "delete", "warn", "timeout", "ban"].includes(next.action) ? next.action : "delete";
    scdb
      .prepare(
        `INSERT INTO scam_config (guild_id, enabled, action, log_channel_id) VALUES (?, ?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET enabled = excluded.enabled, action = excluded.action, log_channel_id = excluded.log_channel_id`,
      )
      .run(String(guildId), next.enabled ? 1 : 0, safeAct, String(next.log_channel_id || ""));
    return getConfig(guildId);
  }

  function getDomainSets(guildId) {
    const rows = scdb.prepare("SELECT domain, mode FROM scam_domains WHERE guild_id = ?").all(String(guildId));
    const customBlocked = new Set();
    const customAllowed = new Set();
    for (const r of rows) {
      if (r.mode === "allow") customAllowed.add(r.domain);
      else customBlocked.add(r.domain);
    }
    return { customBlocked, customAllowed };
  }

  function setDomain(guildId, domain, mode = "block") {
    const clean = String(domain || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].trim();
    if (!clean) return false;
    scdb
      .prepare("INSERT OR REPLACE INTO scam_domains (guild_id, domain, mode) VALUES (?, ?, ?)")
      .run(String(guildId), clean, mode === "allow" ? "allow" : "block");
    return clean;
  }

  async function canAdminScam(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can configure Anti-Scam.");
    return false;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;

    const raw = message.content.trim();
    if (raw.startsWith(prefix)) {
      const args = raw.slice(prefix.length).trim().split(/\s+/);
      const cmd = (args[0] || "").toLowerCase();
      if (cmd === "scam" || cmd === "antiscam") {
        if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
        const sub = (args[1] || "status").toLowerCase();

        if (sub === "check" || sub === "scan") {
          const targetText = raw.split(/\s+/).slice(2).join(" ");
          if (!targetText) return message.reply(`Usage: \`${prefix}scam check <url or message>\``);
          const routedMsg = await channelRouter.prepareFeatureMessage(message, "antiscam");
          if (!routedMsg) return;
          const sets = getDomainSets(message.guild.id);
          const scan = scanMessageForScams(targetText, sets);
          const embed = new EmbedBuilder()
            .setColor(scan.isScam ? 0xef4444 : 0x22c55e)
            .setTitle(scan.isScam ? "🚨 SCAM / PHISHING DETECTED!" : "✅ Link / Text Looks Safe")
            .setDescription(
              scan.isScam
                ? `**Threat:** ${scan.top.reason}\n**Domain:** \`${scan.top.host || "n/a"}\`\n**Severity:** **${scan.top.severity}/100**`
                : "No known phishing domains, homoglyphs, or scam patterns matched.",
            )
            .setTimestamp();
          return routedMsg.reply({ embeds: [embed] });
        }

        if (sub === "on" || sub === "enable" || sub === "off" || sub === "disable") {
          if (!(await canAdminScam(message))) return;
          const en = sub === "on" || sub === "enable" ? 1 : 0;
          saveConfig(message.guild.id, { enabled: en });
          return message.reply(`🛡️ **Anti-Scam Shield** is now **${en ? "🟢 ON" : "🔴 OFF"}**.`);
        }

        if (sub === "action") {
          if (!(await canAdminScam(message))) return;
          const act = (args[2] || "").toLowerCase();
          if (!["log", "delete", "warn", "timeout", "ban"].includes(act)) {
            return message.reply(`Usage: \`${prefix}scam action <log|delete|warn|timeout|ban>\``);
          }
          saveConfig(message.guild.id, { action: act });
          return message.reply(`✅ Anti-Scam action set to **\`${act}\`**.`);
        }

        if (sub === "block" || sub === "add") {
          if (!(await canAdminScam(message))) return;
          const d = setDomain(message.guild.id, args[2], "block");
          return message.reply(d ? `🚫 Added \`${d}\` to the server Anti-Scam blocklist.` : `Usage: \`${prefix}scam block <domain>\``);
        }

        if (sub === "allow" || sub === "whitelist") {
          if (!(await canAdminScam(message))) return;
          const d = setDomain(message.guild.id, args[2], "allow");
          return message.reply(d ? `✅ Added \`${d}\` to the server Anti-Scam allowlist.` : `Usage: \`${prefix}scam allow <domain>\``);
        }

        if (sub === "log" || sub === "channel") {
          if (!(await canAdminScam(message))) return;
          const ch = message.mentions.channels.first() || message.channel;
          saveConfig(message.guild.id, { log_channel_id: ch.id });
          channelRouter.setRoute(message.guild.id, "antiscam", ch.id);
          return message.reply(`✅ Anti-Scam alerts will be posted in ${ch}!`);
        }

        const cfg = getConfig(message.guild.id);
        const caught = scdb.prepare("SELECT COUNT(*) AS n FROM scam_logs WHERE guild_id = ?").get(message.guild.id).n;
        const sets = getDomainSets(message.guild.id);
        const embed = new EmbedBuilder()
          .setColor(cfg.enabled ? 0x22c55e : 0x64748b)
          .setTitle("🛡️ Anti-Scam & Phishing Shield — Status")
          .addFields(
            { name: "Status", value: cfg.enabled ? "🟢 ACTIVE" : "🔴 OFF", inline: true },
            { name: "Action", value: `\`${cfg.action}\``, inline: true },
            { name: "Alert Channel", value: cfg.log_channel_id ? `<#${cfg.log_channel_id}>` : "*Not set*", inline: true },
            { name: "Scams Blocked", value: `**${caught}**`, inline: true },
            { name: "Custom Rules", value: `🚫 ${sets.customBlocked.size} blocked · ✅ ${sets.customAllowed.size} allowed`, inline: true },
          )
          .setFooter({ text: `Commands: ${prefix}scam check <url> · on|off · action · block|allow · log #ch` });
        return message.reply({ embeds: [embed] });
      }
      return;
    }

    // Real-time passive anti-scam scanning (skip Admins/Whitelisted/Owner)
    const cfg = getConfig(message.guild.id);
    if (!cfg.enabled) return;
    if (perms.isAdmin(message.member, message.author.id)) return;
    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

    const sets = getDomainSets(message.guild.id);
    const scan = scanMessageForScams(raw, sets);
    if (!scan.isScam) return;

    if (cfg.action !== "log") {
      await message.delete().catch(() => {});
    }
    if (cfg.action === "warn" || cfg.action === "delete") {
      const notice = await message.channel
        .send(`🚨 Blocked a suspicious scam/phishing link from ${message.author} (*${scan.top.reason}*).`)
        .catch(() => null);
      if (notice) setTimeout(() => notice.delete().catch(() => {}), 8000).unref();
    } else if (cfg.action === "timeout" && message.member?.moderatable) {
      await message.member.timeout(15 * 60 * 1000, `Anti-Scam Shield: ${scan.top.reason}`).catch(() => {});
    } else if (cfg.action === "ban" && message.member?.bannable) {
      await message.member.ban({ reason: `Anti-Scam Shield: ${scan.top.reason}` }).catch(() => {});
    }

    scdb
      .prepare("INSERT INTO scam_logs (guild_id, user_id, domain, reason, action_taken, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(message.guild.id, message.author.id, scan.top.host || "pattern", scan.top.reason, cfg.action, new Date().toISOString());

    const logCh = channelRouter.resolveRouteChannel(message.guild, "antiscam", null) ||
      (cfg.log_channel_id ? message.guild.channels.cache.get(cfg.log_channel_id) : null);
    if (logCh?.isTextBased?.()) {
      const alert = new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle("🚨 Anti-Scam Shield Triggered")
        .addFields(
          { name: "User", value: `${message.author} (\`${message.author.id}\`)`, inline: true },
          { name: "Channel", value: `<#${message.channelId}>`, inline: true },
          { name: "Action", value: `\`${cfg.action}\``, inline: true },
          { name: "Domain / Threat", value: `\`${scan.top.host || "pattern"}\` — ${scan.top.reason}`, inline: false },
        )
        .setTimestamp();
      await logCh.send({ embeds: [alert] }).catch(() => {});
    }
  });

  function shutdown() {
    try { scdb.close(); } catch { }
  }

  return { db: scdb, getConfig, saveConfig, setDomain, getDomainSets, scanMessageForScams, shutdown };
}

module.exports = {
  initAntiScamModule,
  scanMessageForScams,
  isLookalikeBrand,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.SCAM_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initAntiScamModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`🛡️ Anti-Scam Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
