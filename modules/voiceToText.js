// ============================================================================
// VOICE-TO-TEXT BOT MODULE (#19) — Transcribe Discord Voice Messages & Audio
// Attachments (.ogg, .mp3, .wav, .m4a, .webm, .flac) into text via Gemini AI
// Supports `%transcribe` / `%vtt` (reply or attach audio) + Auto-Transcribe mode
// in a dedicated channel (`%vtt auto on #voice-to-text`).
// Works inside antinuke.js suite AND standalone (`node modules/voiceToText.js`).
// ============================================================================

const path = require("path");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
} = require("discord.js");
const { GoogleGenAI } = require("@google/genai");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { BoundedMap, safeEdit } = require("./suiteGuards");

const AUDIO_EXT_RE = /\.(ogg|mp3|wav|m4a|webm|flac|aac|opus)(\?.*)?$/i;
const MAX_AUDIO_BYTES = 18 * 1024 * 1024; // 18 MB safe inline limit

function findAudioAttachment(msg) {
  if (!msg?.attachments?.size) return null;
  for (const att of msg.attachments.values()) {
    const ct = String(att.contentType || "").toLowerCase();
    if (ct.startsWith("audio/") || AUDIO_EXT_RE.test(att.name || att.url || "")) {
      return att;
    }
  }
  return null;
}

function guessMimeType(att) {
  const ct = String(att?.contentType || "").split(";")[0].trim().toLowerCase();
  if (ct.startsWith("audio/")) return ct;
  const name = String(att?.name || att?.url || "").toLowerCase();
  if (name.includes(".mp3")) return "audio/mp3";
  if (name.includes(".wav")) return "audio/wav";
  if (name.includes(".m4a")) return "audio/mp4";
  if (name.includes(".flac")) return "audio/flac";
  if (name.includes(".webm")) return "audio/webm";
  return "audio/ogg";
}

async function transcribeAudioUrl(url, mimeType = "audio/ogg", { summarize = false } = {}) {
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) {
    return {
      ok: false,
      error: "GEMINI_API_KEY is not configured in `.env`. Add a free Google AI Studio key to enable Voice-to-Text transcription.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let audioBuf;
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return { ok: false, error: `Failed to download audio (HTTP ${res.status}).` };
    const arr = await res.arrayBuffer();
    if (arr.byteLength > MAX_AUDIO_BYTES) {
      return { ok: false, error: "Audio file is larger than 18 MB. Please send a shorter clip." };
    }
    audioBuf = Buffer.from(arr);
  } catch (err) {
    return { ok: false, error: `Download error: ${err.message}` };
  } finally {
    clearTimeout(timer);
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = [process.env.VTT_GEMINI_MODEL || "gemini-2.5-flash", "gemini-2.0-flash"];
  const prompt = summarize
    ? "Transcribe this audio accurately in its original language, then provide a concise 1-2 sentence English summary below under 'Summary:'."
    : "Transcribe this spoken audio accurately and cleanly. Preserve the spoken language. If there is no speech, reply with '[No speech detected]'. Return ONLY the transcript text.";

  let lastErr = "Transcription failed";
  for (const model of models) {
    try {
      const resp = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              { inlineData: { mimeType, data: audioBuf.toString("base64") } },
            ],
          },
        ],
      });
      const text = (resp.text || "").trim();
      if (text) return { ok: true, transcript: text, model };
    } catch (err) {
      lastErr = err.message || String(err);
    }
  }
  return { ok: false, error: lastErr };
}

function initVoiceToTextModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "voicetotext.sqlite");
  const vdb = openSafeDatabase(dbPath, { label: "VoiceToText" });

  vdb.exec(`
    CREATE TABLE IF NOT EXISTS vtt_config (
      guild_id TEXT PRIMARY KEY,
      auto_enabled INTEGER NOT NULL DEFAULT 0,
      auto_channel_id TEXT NOT NULL DEFAULT '',
      summarize_default INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS vtt_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      transcript TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const transcriptCache = new BoundedMap(150, 2 * 60 * 60 * 1000); // msgId -> { url, mimeType, transcript }

  function getConfig(guildId) {
    return (
      vdb.prepare("SELECT * FROM vtt_config WHERE guild_id = ?").get(String(guildId)) || {
        guild_id: String(guildId),
        auto_enabled: 0,
        auto_channel_id: "",
        summarize_default: 0,
      }
    );
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = { ...cur, ...patch };
    vdb
      .prepare(
        `INSERT INTO vtt_config (guild_id, auto_enabled, auto_channel_id, summarize_default)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET
           auto_enabled = excluded.auto_enabled,
           auto_channel_id = excluded.auto_channel_id,
           summarize_default = excluded.summarize_default`,
      )
      .run(String(guildId), next.auto_enabled ? 1 : 0, String(next.auto_channel_id || ""), next.summarize_default ? 1 : 0);
    return getConfig(guildId);
  }

  async function canAdminVtt(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can change Voice-to-Text settings.");
    return false;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;

    const raw = message.content.trim();
    const isCmd = raw.startsWith(prefix);

    // A) Auto-Transcribe Discord Voice Messages / Audio Attachments in configured channel
    if (!isCmd) {
      const att = findAudioAttachment(message);
      if (!att) return;
      const cfg = getConfig(message.guild.id);
      const routedCh = channelRouter.getRouteChannelId(message.guild.id, "voicetotext");
      const targetAutoId = cfg.auto_channel_id || routedCh || "";
      if (!cfg.auto_enabled) return;
      if (targetAutoId && message.channelId !== targetAutoId) return;
      if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

      const mime = guessMimeType(att);
      const res = await transcribeAudioUrl(att.url, mime, { summarize: Boolean(cfg.summarize_default) });
      if (!res.ok) return;

      vdb
        .prepare("INSERT INTO vtt_logs (guild_id, user_id, transcript, created_at) VALUES (?, ?, ?, ?)")
        .run(message.guild.id, message.author.id, res.transcript.slice(0, 2000), new Date().toISOString());

      const embed = new EmbedBuilder()
        .setColor(0x06b6d4)
        .setAuthor({ name: `🎙️ Voice Transcript — ${message.author.username}`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
        .setDescription(res.transcript.slice(0, 3900))
        .setFooter({ text: `Auto Voice-to-Text • ${res.model}` })
        .setTimestamp();
      await message.reply({ embeds: [embed] }).catch(() => {});
      return;
    }

    const args = raw.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    if (!["vtt", "transcribe", "voicetotext"].includes(cmd)) return;
    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

    const sub = (args[1] || "").toLowerCase();

    // Admin Config Subcommands
    if (sub === "auto") {
      if (!(await canAdminVtt(message))) return;
      const toggle = (args[2] || "").toLowerCase();
      if (!["on", "off"].includes(toggle)) {
        return message.reply(`Usage: \`${prefix}vtt auto on [#channel]\` or \`${prefix}vtt auto off\``);
      }
      const ch = message.mentions.channels.first();
      const next = saveConfig(message.guild.id, {
        auto_enabled: toggle === "on" ? 1 : 0,
        ...(ch ? { auto_channel_id: ch.id } : {}),
      });
      if (ch) channelRouter.setRoute(message.guild.id, "voicetotext", ch.id);
      return message.reply(
        toggle === "on"
          ? `✅ **Auto Voice-to-Text ON**${next.auto_channel_id ? ` in <#${next.auto_channel_id}>` : " (all channels)"}!`
          : "🛑 **Auto Voice-to-Text OFF** (members can still run `%transcribe` manually).",
      );
    }

    if (sub === "status" || sub === "config") {
      const cfg = getConfig(message.guild.id);
      const count = vdb.prepare("SELECT COUNT(*) AS n FROM vtt_logs WHERE guild_id = ?").get(message.guild.id).n;
      const embed = new EmbedBuilder()
        .setColor(0x06b6d4)
        .setTitle("🎙️ Voice-to-Text Bot Status")
        .addFields(
          { name: "Auto-Transcribe", value: cfg.auto_enabled ? "🟢 ON" : "🔴 OFF", inline: true },
          { name: "Channel", value: cfg.auto_channel_id ? `<#${cfg.auto_channel_id}>` : "*Any / Routed*", inline: true },
          { name: "Total Transcribed", value: `**${count}**`, inline: true },
          { name: "Gemini API Key", value: process.env.GEMINI_API_KEY ? "✅ Ready" : "⚠️ Missing in `.env`", inline: true },
        )
        .setFooter({ text: `Tip: Reply to any voice message with ${prefix}transcribe` });
      return message.reply({ embeds: [embed] });
    }

    // Channel routing for manual transcription output
    const origMessage = message;
    message = await channelRouter.prepareFeatureMessage(message, "voicetotext");
    if (!message) return;

    // Look for audio attachment on current message OR replied-to message
    let att = findAudioAttachment(origMessage);
    if (!att && origMessage.reference?.messageId) {
      const refMsg = await origMessage.channel.messages.fetch(origMessage.reference.messageId).catch(() => null);
      att = findAudioAttachment(refMsg);
    }

    if (!att) {
      return message.reply(
        `🎙️ **Voice-to-Text Bot:** Attach an audio file (\`.ogg\`, \`.mp3\`, \`.wav\`, \`.m4a\`, \`.webm\`) OR **reply to a Discord Voice Message** and type \`${prefix}transcribe\`!\n` +
          `• Add \`summary\` for a transcript + summary: \`${prefix}transcribe summary\`\n` +
          `• Admin auto-mode: \`${prefix}vtt auto on #voice-to-text\``,
      );
    }

    const wantSummary = args.some((a) => ["summary", "sum", "summarize"].includes(a.toLowerCase()));
    const loading = await message.reply("🎙️ Transcribing audio with AI...");
    const mime = guessMimeType(att);
    const res = await transcribeAudioUrl(att.url, mime, { summarize: wantSummary });
    if (!res.ok) return safeEdit(loading, `❌ ${res.error}`);

    vdb
      .prepare("INSERT INTO vtt_logs (guild_id, user_id, transcript, created_at) VALUES (?, ?, ?, ?)")
      .run(origMessage.guild.id, origMessage.author.id, res.transcript.slice(0, 2000), new Date().toISOString());

    const embed = new EmbedBuilder()
      .setColor(0x06b6d4)
      .setTitle("🎙️ Voice-to-Text Transcript")
      .setDescription(res.transcript.slice(0, 3900))
      .setFooter({ text: `Requested by ${origMessage.author.username} • ${res.model}` })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("vtt_summarize").setLabel("Summarize").setEmoji("✨").setStyle(ButtonStyle.Primary),
    );
    const edited = await safeEdit(loading, { content: "", embeds: [embed], components: wantSummary ? [] : [row] });
    if (edited) {
      transcriptCache.set(edited.id, { url: att.url, mimeType: mime, transcript: res.transcript });
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton() || interaction.customId !== "vtt_summarize") return;
    const item = transcriptCache.get(interaction.message.id);
    if (!item) return interaction.reply({ content: "ℹ️ Transcript session expired.", ephemeral: true });
    await interaction.deferReply({ ephemeral: true });
    const res = await transcribeAudioUrl(item.url, item.mimeType, { summarize: true });
    if (!res.ok) return interaction.editReply(`❌ ${res.error}`);
    return interaction.editReply(`✨ **Transcript + Summary:**\n${res.transcript.slice(0, 1900)}`);
  });

  function shutdown() {
    try { vdb.close(); } catch { }
  }

  return { db: vdb, getConfig, saveConfig, findAudioAttachment, guessMimeType, transcribeAudioUrl, shutdown };
}

module.exports = {
  initVoiceToTextModule,
  findAudioAttachment,
  guessMimeType,
  transcribeAudioUrl,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.VTT_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initVoiceToTextModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`🎙️ Voice-to-Text Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
