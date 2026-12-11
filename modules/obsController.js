// ============================================================================
// OBS CONTROLLER BOT MODULE (#21) — Control OBS Studio from Discord!
// Implements native OBS-WebSocket v5 protocol over Node 22 built-in WebSocket
// with SHA-256 challenge/salt authentication (ZERO external packages needed!).
// Start/Stop Streaming, Start/Stop/Pause Recording, Switch Scenes, Mute Audio
// & Interactive Live Control Deck (`%obs panel`) — Whitelist / Owner ONLY!
// Works inside antinuke.js suite AND standalone (`node modules/obsController.js`).
// ============================================================================

const path = require("path");
const crypto = require("crypto");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
} = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");

class ObsV5Client {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.pending = new Map();
    this.url = "";
  }

  async connect(url = "ws://127.0.0.1:4455", password = "", timeoutMs = 6000) {
    this.disconnect();
    if (typeof WebSocket !== "function") {
      throw new Error("Node.js 22+ built-in WebSocket is required for OBS Controller.");
    }
    this.url = url;
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.disconnect();
          reject(new Error(`Timed out connecting to OBS at ${url}`));
        }
      }, timeoutMs);

      let ws;
      try {
        ws = new WebSocket(url);
      } catch (err) {
        clearTimeout(timer);
        return reject(err);
      }
      this.ws = ws;

      ws.addEventListener("message", (ev) => {
        let msg;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        // Op 0: Hello -> send Op 1 Identify (with optional SHA-256 auth)
        if (msg.op === 0) {
          const identify = { rpcVersion: 1 };
          if (msg.d?.authentication && password) {
            const { challenge, salt } = msg.d.authentication;
            const secret = crypto.createHash("sha256").update(password + salt).digest("base64");
            identify.authentication = crypto.createHash("sha256").update(secret + challenge).digest("base64");
          }
          ws.send(JSON.stringify({ op: 1, d: identify }));
        } else if (msg.op === 2) {
          // Op 2: Identified!
          this.connected = true;
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(true);
          }
        } else if (msg.op === 7 && msg.d?.requestId) {
          const p = this.pending.get(msg.d.requestId);
          if (p) {
            this.pending.delete(msg.d.requestId);
            clearTimeout(p.timer);
            if (msg.d.requestStatus?.result) {
              p.resolve(msg.d.responseData || {});
            } else {
              p.reject(new Error(msg.d.requestStatus?.comment || `OBS error code ${msg.d.requestStatus?.code}`));
            }
          }
        }
      });

      ws.addEventListener("error", () => {
        clearTimeout(timer);
        this.connected = false;
        if (!settled) {
          settled = true;
          reject(new Error(`Could not connect to OBS WebSocket at ${url} (check OBS Tools → WebSocket Server Settings)`));
        }
      });

      ws.addEventListener("close", () => {
        this.connected = false;
        for (const [, p] of this.pending) {
          clearTimeout(p.timer);
          p.reject(new Error("OBS WebSocket disconnected"));
        }
        this.pending.clear();
      });
    });
  }

  request(requestType, requestData = {}, timeoutMs = 5000) {
    if (!this.connected || !this.ws) {
      return Promise.reject(new Error("Not connected to OBS! Run `%obs connect` first."));
    }
    const requestId = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`OBS request ${requestType} timed out`));
      }, timeoutMs);
      this.pending.set(requestId, { resolve, reject, timer });
      this.ws.send(
        JSON.stringify({
          op: 6,
          d: { requestType, requestId, requestData },
        }),
      );
    });
  }

  disconnect() {
    this.connected = false;
    if (this.ws) {
      try { this.ws.close(); } catch { }
      this.ws = null;
    }
  }
}

function initObsControllerModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%" }) {
  const dbPath = path.join(dataDir, "obs.sqlite");
  const odb = openSafeDatabase(dbPath, { label: "OBSController" });

  odb.exec(`
    CREATE TABLE IF NOT EXISTS obs_config (
      guild_id TEXT PRIMARY KEY,
      ws_url TEXT NOT NULL DEFAULT 'ws://127.0.0.1:4455',
      ws_password TEXT NOT NULL DEFAULT ''
    );
  `);

  const connections = new Map(); // guildId -> ObsV5Client

  function getConfig(guildId) {
    const row = odb.prepare("SELECT * FROM obs_config WHERE guild_id = ?").get(String(guildId));
    return (
      row || {
        guild_id: String(guildId),
        ws_url: process.env.OBS_WS_URL || "ws://127.0.0.1:4455",
        ws_password: process.env.OBS_WS_PASSWORD || "",
      }
    );
  }

  function saveConfig(guildId, wsUrl, wsPassword = "") {
    odb
      .prepare(
        `INSERT INTO obs_config (guild_id, ws_url, ws_password) VALUES (?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET ws_url = excluded.ws_url, ws_password = excluded.ws_password`,
      )
      .run(String(guildId), String(wsUrl).trim(), String(wsPassword || ""));
  }

  async function ensureConnected(guildId) {
    let conn = connections.get(guildId);
    if (conn && conn.connected) return conn;
    const cfg = getConfig(guildId);
    conn = new ObsV5Client();
    await conn.connect(cfg.ws_url, cfg.ws_password);
    connections.set(guildId, conn);
    return conn;
  }

  async function buildStatusEmbed(guildId) {
    const conn = connections.get(guildId);
    const cfg = getConfig(guildId);
    if (!conn || !conn.connected) {
      return new EmbedBuilder()
        .setColor(0x64748b)
        .setTitle("🎬 OBS Studio Controller — Disconnected")
        .setDescription(
          `Endpoint: \`${cfg.ws_url}\`\n` +
            `Enable **OBS → Tools → WebSocket Server Settings** (port \`4455\`), then run:\n` +
            `• \`${prefix}obs connect [ws://ip:4455] [password]\`\n` +
            `• \`${prefix}obs panel\` *(live interactive Stream/Record control deck)*`,
        );
    }
    const [stream, record, scene] = await Promise.all([
      conn.request("GetStreamStatus").catch(() => ({})),
      conn.request("GetRecordStatus").catch(() => ({})),
      conn.request("GetCurrentProgramScene").catch(() => ({})),
    ]);
    return new EmbedBuilder()
      .setColor(stream.outputActive ? 0xef4444 : record.outputActive ? 0xf59e0b : 0x22c55e)
      .setTitle("🎬 OBS Studio — Live Control Deck")
      .addFields(
        { name: "📡 Stream", value: stream.outputActive ? `🔴 **LIVE** (${stream.outputTimecode || "00:00"})` : "⚫ Offline", inline: true },
        { name: "⏺️ Recording", value: record.outputActive ? (record.outputPaused ? "⏸️ Paused" : `🔴 Recording (${record.outputTimecode || "00:00"})`) : "⚫ Stopped", inline: true },
        { name: "🎞️ Active Scene", value: `**${scene.currentProgramSceneName || "Unknown"}**`, inline: true },
      )
      .setFooter({ text: `Connected to ${cfg.ws_url} • Whitelist/Owner Only` })
      .setTimestamp();
  }

  function buildDeckButtons() {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("obs_stream_toggle").setLabel("Start/Stop Stream").setEmoji("📡").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("obs_record_toggle").setLabel("Start/Stop Record").setEmoji("⏺️").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("obs_record_pause").setLabel("Pause/Resume Rec").setEmoji("⏸️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("obs_refresh").setLabel("Refresh").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
    );
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    if (cmd !== "obs") return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    if (!(await perms.requireTierMessage(message, "whitelist", "control OBS Studio"))) return;

    const sub = (args[1] || "panel").toLowerCase();

    // Auto-delete password message if user passed password in chat!
    if (sub === "connect" && args[3]) {
      await message.delete().catch(() => {});
    }

    message = await channelRouter.prepareFeatureMessage(message, "obs");
    if (!message) return;

    try {
      if (sub === "connect") {
        const cfg = getConfig(message.guild.id);
        const wsUrl = args[2] || cfg.ws_url;
        const wsPass = args[3] !== undefined ? args[3] : cfg.ws_password;
        saveConfig(message.guild.id, wsUrl, wsPass);
        const conn = new ObsV5Client();
        await conn.connect(wsUrl, wsPass);
        connections.set(message.guild.id, conn);
        return message.reply({
          content: "✅ Connected to OBS Studio WebSocket!",
          embeds: [await buildStatusEmbed(message.guild.id)],
          components: [buildDeckButtons()],
        });
      }

      if (sub === "disconnect") {
        const conn = connections.get(message.guild.id);
        if (conn) conn.disconnect();
        connections.delete(message.guild.id);
        return message.reply("🔌 Disconnected from OBS Studio.");
      }

      if (sub === "panel" || sub === "status") {
        return message.reply({
          embeds: [await buildStatusEmbed(message.guild.id)],
          components: [buildDeckButtons()],
        });
      }

      const conn = await ensureConnected(message.guild.id);

      if (sub === "record" || sub === "rec") {
        const act = (args[2] || "toggle").toLowerCase();
        if (act === "start") await conn.request("StartRecord");
        else if (act === "stop") await conn.request("StopRecord");
        else if (act === "pause") await conn.request("ToggleRecordPause");
        else await conn.request("ToggleRecord");
        return message.reply({ embeds: [await buildStatusEmbed(message.guild.id)], components: [buildDeckButtons()] });
      }

      if (sub === "stream") {
        const act = (args[2] || "toggle").toLowerCase();
        if (act === "start") await conn.request("StartStream");
        else if (act === "stop") await conn.request("StopStream");
        else await conn.request("ToggleStream");
        return message.reply({ embeds: [await buildStatusEmbed(message.guild.id)], components: [buildDeckButtons()] });
      }

      if (sub === "scenes") {
        const data = await conn.request("GetSceneList");
        const list = (data.scenes || []).map((s) => `• **${s.sceneName}**${s.sceneName === data.currentProgramSceneName ? " *(Active)*" : ""}`).join("\n");
        return message.reply(`🎞️ **OBS Scenes:**\n${list || "*None*"}\nSwitch: \`${prefix}obs scene <Scene Name>\``);
      }

      if (sub === "scene") {
        const sceneName = args.slice(2).join(" ").trim();
        if (!sceneName) return message.reply(`Usage: \`${prefix}obs scene <Scene Name>\``);
        await conn.request("SetCurrentProgramScene", { sceneName });
        return message.reply(`🎞️ Switched OBS scene to **${sceneName}**!`);
      }

      if (sub === "mute") {
        const inputName = args.slice(2).join(" ").trim();
        if (!inputName) return message.reply(`Usage: \`${prefix}obs mute <Audio Source Name>\` (e.g. \`Mic/Aux\`)`);
        const res = await conn.request("ToggleInputMute", { inputName });
        return message.reply(`🔊 **${inputName}** is now **${res.inputMuted ? "🔇 Muted" : "🔊 Unmuted"}**.`);
      }

      return message.reply(
        `🎬 **OBS Controller Commands:** \`${prefix}obs connect [ws://ip:4455] [pass]\` · \`panel\` · \`stream start|stop\` · \`record start|stop|pause\` · \`scenes\` · \`scene <name>\` · \`mute <source>\``,
      );
    } catch (err) {
      return message.reply(`❌ **OBS Error:** ${err.message}`);
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith("obs_")) return;
    if (!perms.isWhitelisted(interaction.member, interaction.user.id)) {
      return interaction.reply({ content: "🔒 Only Whitelisted / Owner members can control OBS.", ephemeral: true });
    }
    try {
      await interaction.deferUpdate();
      const conn = await ensureConnected(interaction.guildId);
      if (interaction.customId === "obs_stream_toggle") await conn.request("ToggleStream");
      else if (interaction.customId === "obs_record_toggle") await conn.request("ToggleRecord");
      else if (interaction.customId === "obs_record_pause") await conn.request("ToggleRecordPause");
      await interaction.editReply({
        embeds: [await buildStatusEmbed(interaction.guildId)],
        components: [buildDeckButtons()],
      });
    } catch (err) {
      await interaction.followUp({ content: `❌ **OBS Error:** ${err.message}`, ephemeral: true }).catch(() => {});
    }
  });

  function shutdown() {
    for (const conn of connections.values()) conn.disconnect();
    connections.clear();
    try { odb.close(); } catch { }
  }

  return { db: odb, ObsV5Client, getConfig, saveConfig, shutdown };
}

module.exports = {
  initObsControllerModule,
  ObsV5Client,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.OBS_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initObsControllerModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`🎬 OBS Controller Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
