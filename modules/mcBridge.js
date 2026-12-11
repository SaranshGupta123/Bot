// ============================================================================
// MINECRAFT CHAT BRIDGE MODULE (#25) — Two-Way Minecraft ↔ Discord Bridge!
// 1) Pure-JS TCP Minecraft RCON client (ZERO extra npm packages!) so Discord
//    messages in `#minecraft-bridge` relay straight into Minecraft via `tellraw`.
// 2) Built-in HTTP Webhook handler (`handleIncomingMcChat`) exposed on your
//    Dashboard API (`/api/mcbridge/chat`) so Paper/Spigot/Skript/Mineflayer
//    relays Minecraft chat & join/leave events straight into Discord!
// Works inside antinuke.js suite AND standalone (`node modules/mcBridge.js`).
// ============================================================================

const path = require("path");
const net = require("net");
const crypto = require("crypto");
const { EmbedBuilder, Events } = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");

/**
 * Pure-JS Minecraft Source RCON single-command executor (RFC packet framing).
 */
function sendRconCommand(host, port, password, command, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port: Number(port) || 25575 });
    let finished = false;
    let authed = false;
    let rxBuf = Buffer.alloc(0);

    const done = (err, val) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try { socket.destroy(); } catch { }
      if (err) reject(err);
      else resolve(val);
    };

    const timer = setTimeout(() => done(new Error(`RCON timed out (${host}:${port})`)), timeoutMs);

    function encodePacket(id, type, body) {
      const bodyBuf = Buffer.from(String(body || ""), "utf8");
      const length = 4 + 4 + bodyBuf.length + 2;
      const buf = Buffer.alloc(4 + length);
      buf.writeInt32LE(length, 0);
      buf.writeInt32LE(id, 4);
      buf.writeInt32LE(type, 8);
      bodyBuf.copy(buf, 12);
      buf[12 + bodyBuf.length] = 0;
      buf[13 + bodyBuf.length] = 0;
      return buf;
    }

    socket.on("connect", () => {
      // Type 3 = SERVERDATA_AUTH
      socket.write(encodePacket(101, 3, password));
    });

    socket.on("data", (chunk) => {
      rxBuf = Buffer.concat([rxBuf, chunk]);
      while (rxBuf.length >= 4) {
        const pktLen = rxBuf.readInt32LE(0);
        if (pktLen < 10 || pktLen > 65535) return done(new Error("Invalid RCON packet length"));
        if (rxBuf.length < 4 + pktLen) break;
        const pkt = rxBuf.subarray(4, 4 + pktLen);
        rxBuf = rxBuf.subarray(4 + pktLen);

        const reqId = pkt.readInt32LE(0);
        const type = pkt.readInt32LE(4);
        const body = pkt.subarray(8, pkt.length - 2).toString("utf8");

        if (!authed && type === 2) {
          if (reqId === -1) return done(new Error("RCON authentication failed (wrong password)."));
          authed = true;
          // Type 2 = SERVERDATA_EXECCOMMAND
          socket.write(encodePacket(102, 2, command));
        } else if (authed && reqId === 102) {
          return done(null, body.trim());
        }
      }
    });

    socket.on("error", (err) => done(new Error(`RCON connection error: ${err.message}`)));
  });
}

function escapeTellraw(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, " ")
    .slice(0, 220);
}

function initMcBridgeModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "mcbridge.sqlite");
  const mdb = openSafeDatabase(dbPath, { label: "MinecraftBridge" });

  mdb.exec(`
    CREATE TABLE IF NOT EXISTS mcbridge_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL DEFAULT '',
      rcon_host TEXT NOT NULL DEFAULT '',
      rcon_port INTEGER NOT NULL DEFAULT 25575,
      rcon_password TEXT NOT NULL DEFAULT '',
      webhook_secret TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 0
    );
  `);

  function getConfig(guildId) {
    const row = mdb.prepare("SELECT * FROM mcbridge_config WHERE guild_id = ?").get(String(guildId));
    const routedCh = channelRouter.getRouteChannelId(guildId, "mcbridge") || "";
    if (row) return { ...row, channel_id: row.channel_id || routedCh };
    return {
      guild_id: String(guildId),
      channel_id: routedCh,
      rcon_host: "",
      rcon_port: 25575,
      rcon_password: "",
      webhook_secret: "",
      enabled: 0,
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      ...cur,
      ...patch,
      webhook_secret: patch.webhook_secret || cur.webhook_secret || crypto.randomBytes(12).toString("hex"),
    };
    mdb
      .prepare(
        `INSERT INTO mcbridge_config (guild_id, channel_id, rcon_host, rcon_port, rcon_password, webhook_secret, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET
           channel_id = excluded.channel_id,
           rcon_host = excluded.rcon_host,
           rcon_port = excluded.rcon_port,
           rcon_password = excluded.rcon_password,
           webhook_secret = excluded.webhook_secret,
           enabled = excluded.enabled`,
      )
      .run(
        String(guildId),
        String(next.channel_id || ""),
        String(next.rcon_host || ""),
        Number(next.rcon_port) || 25575,
        String(next.rcon_password || ""),
        next.webhook_secret,
        next.enabled ? 1 : 0,
      );
    return getConfig(guildId);
  }

  /**
   * Called by antinuke.js Dashboard API `POST /api/mcbridge/chat`
   * Body: { guildId, secret, player, message, event? ('chat'|'join'|'leave'|'death') }
   */
  async function handleIncomingMcChat(payload) {
    const { guildId, secret, player, message, event = "chat" } = payload || {};
    if (!guildId || !secret) return { status: 400, body: { error: "guildId and secret are required" } };
    const cfg = getConfig(guildId);
    if (!cfg.enabled || !cfg.channel_id) return { status: 404, body: { error: "Bridge not enabled for this guild" } };
    const expectedBuf = Buffer.from(String(cfg.webhook_secret || ""), "utf8");
    const providedBuf = Buffer.from(String(secret || ""), "utf8");
    if (
      !expectedBuf.length ||
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return { status: 403, body: { error: "Invalid bridge secret" } };
    }

    const ch = await client.channels.fetch(cfg.channel_id).catch(() => null);
    if (!ch?.isTextBased?.()) return { status: 404, body: { error: "Bridge channel unreachable" } };

    const safePlayer = String(player || "Player").replace(/[@`*_~]/g, "").slice(0, 32);
    const safeMsg = String(message || "")
      .replace(/@everyone/gi, "@\u200beveryone")
      .replace(/@here/gi, "@\u200bhere")
      .slice(0, 1000);

    if (event === "join" || event === "leave" || event === "death") {
      const icon = event === "join" ? "🟢" : event === "leave" ? "🔴" : "💀";
      const embed = new EmbedBuilder()
        .setColor(event === "join" ? 0x22c55e : event === "leave" ? 0xef4444 : 0xf59e0b)
        .setDescription(`${icon} **${safePlayer}** ${safeMsg || (event === "join" ? "joined the Minecraft server!" : "left the Minecraft server.")}`);
      await ch.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => {});
    } else {
      await ch.send({ content: `⛏️ **[MC] ${safePlayer}:** ${safeMsg}`, allowedMentions: { parse: [] } }).catch(() => {});
    }
    return { status: 200, body: { ok: true } };
  }

  async function canAdminMc(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can configure the Minecraft Bridge.");
    return false;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;

    const raw = message.content.trim();

    // A) Two-Way Chat Relay: Any normal message inside the bridge channel -> Minecraft tellraw
    if (!raw.startsWith(prefix)) {
      const cfg = getConfig(message.guild.id);
      if (!cfg.enabled || !cfg.channel_id || message.channelId !== cfg.channel_id || !cfg.rcon_host) return;
      if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
      if (!raw) return;

      const user = escapeTellraw(message.member?.displayName || message.author.username);
      const text = escapeTellraw(raw);
      const tellraw = `tellraw @a [{"text":"[Discord] ","color":"aqua"},{"text":"${user}: ","color":"gold"},{"text":"${text}","color":"white"}]`;
      sendRconCommand(cfg.rcon_host, cfg.rcon_port, cfg.rcon_password, tellraw).catch(() => {});
      return;
    }

    const args = raw.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    if (cmd !== "mcbridge") return;
    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

    const sub = (args[1] || "status").toLowerCase();

    if (sub === "setup") {
      if (!(await canAdminMc(message))) return;
      // Delete message immediately so RCON password is never left visible in Discord!
      await message.delete().catch(() => {});
      const ch = message.mentions.channels.first() || message.channel;
      const nonChArgs = args.slice(2).filter((a) => !a.startsWith("<#"));
      const host = nonChArgs[0] || "";
      const port = parseInt(nonChArgs[1], 10) || 25575;
      const pass = nonChArgs[2] || "";
      if (!host || !pass) {
        return message.channel.send(
          `⛏️ **Usage:** \`${prefix}mcbridge setup #minecraft-bridge <rcon_host> <rcon_port> <rcon_password>\`\n*(Your command is auto-deleted immediately to protect your RCON password!)*`,
        );
      }
      const saved = saveConfig(message.guild.id, {
        channel_id: ch.id,
        rcon_host: host,
        rcon_port: port,
        rcon_password: pass,
        enabled: 1,
      });
      channelRouter.setRoute(message.guild.id, "mcbridge", ch.id);
      try {
        await message.author.send(
          `✅ **Minecraft Bridge Configured for ${message.guild.name}!**\n` +
            `• Bridge Channel: <#${ch.id}>\n` +
            `• RCON: \`${host}:${port}\`\n` +
            `• Incoming Webhook Endpoint (MC → Discord): \`POST http://<your-vps>:3001/api/mcbridge/chat\`\n` +
            `• Webhook Secret: \`${saved.webhook_secret}\``,
        );
      } catch { }
      return message.channel.send(`✅ **Minecraft Bridge ON** in ${ch}! (Webhook secret sent to your DMs.)`);
    }

    if (sub === "on" || sub === "off") {
      if (!(await canAdminMc(message))) return;
      saveConfig(message.guild.id, { enabled: sub === "on" ? 1 : 0 });
      return message.reply(`⛏️ Minecraft Bridge is now **${sub === "on" ? "🟢 ON" : "🔴 OFF"}**.`);
    }

    if (sub === "cmd") {
      if (!(await perms.requireTierMessage(message, "whitelist", "run Minecraft RCON console commands"))) return;
      const cfg = getConfig(message.guild.id);
      const mcCmd = args.slice(2).join(" ").trim();
      if (!cfg.rcon_host || !mcCmd) return message.reply(`Usage: \`${prefix}mcbridge cmd <minecraft command>\``);
      try {
        const out = await sendRconCommand(cfg.rcon_host, cfg.rcon_port, cfg.rcon_password, mcCmd);
        return message.reply(`⛏️ **RCON Output:**\n\`\`\`${(out || "(No output)").slice(0, 1800)}\`\`\``);
      } catch (err) {
        return message.reply(`❌ **RCON Error:** ${err.message}`);
      }
    }

    // Channel-routed public commands: players, say, status
    message = await channelRouter.prepareFeatureMessage(message, "mcbridge");
    if (!message) return;

    const cfg = getConfig(message.guild.id);
    if (sub === "players" || sub === "list") {
      if (!cfg.rcon_host) return message.reply(`ℹ️ Bridge not configured yet. Run \`${prefix}mcbridge setup #ch <host> <port> <pass>\`.`);
      try {
        const out = await sendRconCommand(cfg.rcon_host, cfg.rcon_port, cfg.rcon_password, "list");
        return message.reply(`⛏️ **Online Minecraft Players:**\n\`\`\`${out || "0 players"}\`\`\``);
      } catch (err) {
        return message.reply(`❌ **RCON Error:** ${err.message}`);
      }
    }

    if (sub === "say") {
      const txt = args.slice(2).join(" ").trim();
      if (!cfg.rcon_host || !txt) return message.reply(`Usage: \`${prefix}mcbridge say <message>\``);
      try {
        const user = escapeTellraw(message.author.username);
        await sendRconCommand(
          cfg.rcon_host,
          cfg.rcon_port,
          cfg.rcon_password,
          `tellraw @a [{"text":"[Discord] ","color":"aqua"},{"text":"${user}: ","color":"gold"},{"text":"${escapeTellraw(txt)}","color":"white"}]`,
        );
        return message.reply(`✅ Sent to Minecraft chat: \`${txt}\``);
      } catch (err) {
        return message.reply(`❌ **RCON Error:** ${err.message}`);
      }
    }

    const embed = new EmbedBuilder()
      .setColor(cfg.enabled ? 0x22c55e : 0x64748b)
      .setTitle("⛏️ Minecraft ↔ Discord Chat Bridge")
      .addFields(
        { name: "Status", value: cfg.enabled ? "🟢 Connected" : "🔴 OFF", inline: true },
        { name: "Bridge Channel", value: cfg.channel_id ? `<#${cfg.channel_id}>` : "*Not set*", inline: true },
        { name: "RCON Server", value: cfg.rcon_host ? `\`${cfg.rcon_host}:${cfg.rcon_port}\`` : "*Not configured*", inline: true },
      )
      .setFooter({ text: `Setup: ${prefix}mcbridge setup #ch <host> <port> <pass> • ${prefix}mcbridge players` });
    return message.reply({ embeds: [embed] });
  });

  function shutdown() {
    try { mdb.close(); } catch { }
  }

  return { db: mdb, getConfig, saveConfig, sendRconCommand, handleIncomingMcChat, shutdown };
}

module.exports = {
  initMcBridgeModule,
  sendRconCommand,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.MCBRIDGE_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initMcBridgeModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`⛏️ Minecraft Bridge Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
