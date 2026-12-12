// ============================================================================
// SERVER & BOT DATA EXPORT / REPORT GENERATOR MODULE (modules/dataExporter.js)
// • Generates downloadable CSV (Excel-safe UTF-8 BOM + formula-injection guard)
//   and JSON reports directly in Discord (or privately to Admin DMs!)
// • Datasets: members, roles, channels, bans, invites, stats, logs, quotes, fun, all
// • Strictly scoped to the requesting server + Admin/Whitelisted only
// ============================================================================

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");
const {
  Events,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelType,
  PermissionsBitField,
} = require("discord.js");

const botLock = require("./botLock");
const perms = require("./permissions");

const THEME = {
  CRIMSON: 0xdc143c,
  SAPPHIRE: 0xa855f7,
  ICE: 0x38bdf8,
  DIVIDER: "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️",
};

const CHANNEL_TYPE_LABELS = {
  [ChannelType.GuildText]: "Text",
  [ChannelType.GuildVoice]: "Voice",
  [ChannelType.GuildCategory]: "Category",
  [ChannelType.GuildAnnouncement]: "Announcement",
  [ChannelType.GuildStageVoice]: "Stage",
  [ChannelType.GuildForum]: "Forum",
  [ChannelType.PublicThread]: "Public Thread",
  [ChannelType.PrivateThread]: "Private Thread",
};

// ============================================================================
// SAFE CSV SERIALIZER (UTF-8 BOM + EXCEL FORMULA INJECTION PROTECTION)
// ============================================================================
function escapeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);
  // Prevent CSV/Excel formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  str = str.replace(/\r?\n/g, " ");
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function rowsToCsv(rows, columns = null) {
  if (!Array.isArray(rows) || rows.length === 0) {
    const cols = columns || ["status"];
    return `\uFEFF${cols.join(",")}\n"No records found"\n`;
  }
  const cols = columns || Array.from(new Set(rows.flatMap((r) => Object.keys(r || {}))));
  const header = cols.map(escapeCsvCell).join(",");
  const body = rows.map((row) => cols.map((c) => escapeCsvCell(row?.[c])).join(",")).join("\n");
  return `\uFEFF${header}\n${body}\n`;
}

// ============================================================================
// SAFE READ-ONLY SQLITE QUERY HELPER
// ============================================================================
function querySqliteSafe(dbPath, sql, params = []) {
  if (!fs.existsSync(dbPath)) return [];
  let conn = null;
  try {
    conn = new Database(dbPath, { readonly: true, fileMustExist: true });
    conn.pragma("busy_timeout = 3000");
    return conn.prepare(sql).all(...params);
  } catch {
    return [];
  } finally {
    try {
      conn?.close();
    } catch { }
  }
}

function fmtIso(ms) {
  if (!ms) return "";
  try {
    return new Date(Number(ms)).toISOString();
  } catch {
    return String(ms);
  }
}

// ============================================================================
// DATASET BUILDERS (ALL STRICTLY SCOPED TO ONE GUILD)
// ============================================================================
const DATASETS = {
  members: {
    label: "Server Members",
    emoji: "👥",
    desc: "All members, IDs, account age, join dates, roles & boost status",
  },
  roles: {
    label: "Roles & Permissions",
    emoji: "🎭",
    desc: "All server roles, colors, member counts & admin flags",
  },
  channels: {
    label: "Channels & Categories",
    emoji: "📺",
    desc: "All text, voice, forum & stage channels with category mapping",
  },
  bans: {
    label: "Ban List",
    emoji: "🔨",
    desc: "All banned user IDs, usernames & ban reasons",
  },
  invites: {
    label: "Active Invites",
    emoji: "🔗",
    desc: "Active invite codes, inviters, use counts & expiry",
  },
  stats: {
    label: "Activity, VC & XP Stats",
    emoji: "📈",
    desc: "Message counts, VC minutes, Level XP, Study & Learn XP",
  },
  logs: {
    label: "Moderation & Security Logs",
    emoji: "🛡️",
    desc: "Mod cases, Anti-Nuke logs, AI Mod incidents & Anti-Scam logs",
  },
  quotes: {
    label: "Saved Quotes Archive",
    emoji: "💬",
    desc: "All server Make-it-a-Quote records with authors & themes",
  },
  fun: {
    label: "Fun & Game Leaderboards",
    emoji: "🎮",
    desc: "Memes, Truth/Dare, Nezuko Roasts & Arcade/RPG game stats",
  },
  all: {
    label: "Full Server Data Bundle (JSON)",
    emoji: "📦",
    desc: "Complete combined JSON snapshot of every dataset above",
  },
};

function initDataExporterModule({
  client,
  dataDir = path.join(__dirname, "..", "data"),
  prefix = "%",
  isAdmin = null,
}) {
  const rootDir = path.resolve(dataDir, "..");

  async function canExport(member, userId) {
    if (typeof isAdmin === "function" && isAdmin(member, userId)) return true;
    if (perms.isAdmin(member, userId)) return true;
    if (member?.permissions?.has(PermissionsBitField.Flags.Administrator)) return true;
    return false;
  }

  async function collectDataset(guild, type) {
    const gid = guild.id;

    if (type === "members") {
      try {
        await guild.members.fetch({ time: 15000 });
      } catch {
        // Fallback to cached members if fetch times out
      }
      const now = Date.now();
      return guild.members.cache
        .map((m) => {
          const roles = m.roles.cache
            .filter((r) => r.id !== guild.id)
            .sort((a, b) => b.position - a.position)
            .map((r) => r.name);
          const createdMs = m.user.createdTimestamp || 0;
          const ageDays = createdMs ? Math.floor((now - createdMs) / 86400000) : 0;
          return {
            user_id: m.id,
            username: m.user.username,
            display_name: m.displayName,
            is_bot: m.user.bot ? "YES" : "NO",
            account_created: fmtIso(createdMs),
            account_age_days: ageDays,
            joined_server: fmtIso(m.joinedTimestamp),
            top_role: roles[0] || "@everyone",
            role_count: roles.length,
            roles: roles.join(" | "),
            boosting_since: fmtIso(m.premiumSinceTimestamp),
            timed_out_until: fmtIso(m.communicationDisabledUntilTimestamp),
          };
        })
        .sort((a, b) => (a.joined_server || "").localeCompare(b.joined_server || ""));
    }

    if (type === "roles") {
      return guild.roles.cache
        .sort((a, b) => b.position - a.position)
        .map((r) => ({
          role_id: r.id,
          name: r.name,
          position: r.position,
          color_hex: r.hexColor,
          member_count: r.members.size,
          is_admin: r.permissions.has(PermissionsBitField.Flags.Administrator) ? "YES" : "NO",
          hoisted: r.hoist ? "YES" : "NO",
          mentionable: r.mentionable ? "YES" : "NO",
          managed_by_bot: r.managed ? "YES" : "NO",
          created_at: fmtIso(r.createdTimestamp),
        }));
    }

    if (type === "channels") {
      return guild.channels.cache
        .sort((a, b) => (a.rawPosition || 0) - (b.rawPosition || 0))
        .map((c) => ({
          channel_id: c.id,
          name: c.name,
          type: CHANNEL_TYPE_LABELS[c.type] || String(c.type),
          category: c.parent?.name || "",
          position: c.rawPosition ?? 0,
          nsfw: c.nsfw ? "YES" : "NO",
          created_at: fmtIso(c.createdTimestamp),
        }));
    }

    if (type === "bans") {
      try {
        const bans = await guild.bans.fetch({ limit: 1000 });
        return bans.map((b) => ({
          user_id: b.user.id,
          username: b.user.username,
          global_name: b.user.globalName || "",
          reason: b.reason || "No reason recorded",
        }));
      } catch (err) {
        return [{ error: `Missing Ban Members permission or fetch failed: ${err.message}` }];
      }
    }

    if (type === "invites") {
      try {
        const invites = await guild.invites.fetch();
        return invites.map((inv) => ({
          code: inv.code,
          url: inv.url,
          inviter_id: inv.inviter?.id || "",
          inviter_username: inv.inviter?.username || "Unknown",
          channel: inv.channel?.name || "",
          uses: inv.uses ?? 0,
          max_uses: inv.maxUses ?? 0,
          temporary: inv.temporary ? "YES" : "NO",
          created_at: fmtIso(inv.createdTimestamp),
          expires_at: fmtIso(inv.expiresTimestamp),
        }));
      } catch (err) {
        return [{ error: `Missing Manage Server permission or invite fetch failed: ${err.message}` }];
      }
    }

    if (type === "stats") {
      const merged = new Map();
      const ensure = (uid) => {
        const id = String(uid);
        if (!merged.has(id)) {
          const cached = guild.members.cache.get(id);
          merged.set(id, {
            user_id: id,
            username: cached?.user?.username || "",
            display_name: cached?.displayName || "",
            total_messages: 0,
            total_vc_mins: 0,
            server_xp: 0,
            server_level: 0,
            study_mins: 0,
            learn_xp: 0,
            learn_streak: 0,
          });
        }
        return merged.get(id);
      };

      for (const r of querySqliteSafe(
        path.join(rootDir, "analytics.sqlite"),
        "SELECT user_id, SUM(count) AS total FROM msg_daily WHERE guild_id = ? GROUP BY user_id",
        [gid],
      )) {
        ensure(r.user_id).total_messages = Number(r.total || 0);
      }

      for (const r of querySqliteSafe(
        path.join(rootDir, "analytics.sqlite"),
        "SELECT user_id, SUM(seconds) AS secs FROM vc_daily WHERE guild_id = ? GROUP BY user_id",
        [gid],
      )) {
        ensure(r.user_id).total_vc_mins = Math.round(Number(r.secs || 0) / 60);
      }

      for (const r of querySqliteSafe(
        path.join(rootDir, "antinuke.sqlite"),
        "SELECT user_id, xp, level FROM user_xp WHERE guild_id = ?",
        [gid],
      )) {
        const u = ensure(r.user_id);
        u.server_xp = Number(r.xp || 0);
        u.server_level = Number(r.level || 0);
      }

      for (const r of querySqliteSafe(
        path.join(dataDir, "study.sqlite"),
        "SELECT user_id, total_minutes FROM study_users WHERE guild_id = ?",
        [gid],
      )) {
        ensure(r.user_id).study_mins = Number(r.total_minutes || 0);
      }

      for (const r of querySqliteSafe(
        path.join(dataDir, "learnbot.sqlite"),
        "SELECT user_id, xp, streak FROM learn_users WHERE guild_id = ?",
        [gid],
      )) {
        const u = ensure(r.user_id);
        u.learn_xp = Number(r.xp || 0);
        u.learn_streak = Number(r.streak || 0);
      }

      return Array.from(merged.values()).sort(
        (a, b) => b.total_messages + b.server_xp - (a.total_messages + a.server_xp),
      );
    }

    if (type === "logs") {
      const out = [];
      for (const r of querySqliteSafe(
        path.join(rootDir, "antinuke.sqlite"),
        "SELECT * FROM mod_cases WHERE guild_id = ? ORDER BY id DESC LIMIT 500",
        [gid],
      )) {
        out.push({
          source: "mod_cases",
          id: r.id,
          action: r.action || r.type || "",
          target_id: r.target_id || r.user_id || "",
          moderator_id: r.moderator_id || r.mod_id || "",
          reason: r.reason || "",
          timestamp: r.created_at || r.timestamp || "",
        });
      }
      for (const r of querySqliteSafe(
        path.join(rootDir, "antinuke.sqlite"),
        "SELECT * FROM security_logs WHERE guild_id = ? ORDER BY id DESC LIMIT 500",
        [gid],
      )) {
        out.push({
          source: "antinuke_security",
          id: r.id,
          action: r.event_type || r.action || "",
          target_id: r.executor_id || r.user_id || "",
          moderator_id: "AntiNuke",
          reason: r.details || r.reason || "",
          timestamp: r.created_at || r.timestamp || "",
        });
      }
      for (const r of querySqliteSafe(
        path.join(dataDir, "aimod.sqlite"),
        "SELECT * FROM aimod_incidents WHERE guild_id = ? ORDER BY id DESC LIMIT 300",
        [gid],
      )) {
        out.push({
          source: "ai_moderation",
          id: r.id,
          action: r.action || r.category || "flagged",
          target_id: r.user_id || "",
          moderator_id: "AIMod",
          reason: r.reason || r.excerpt || "",
          timestamp: r.created_at || "",
        });
      }
      for (const r of querySqliteSafe(
        path.join(dataDir, "antiscam.sqlite"),
        "SELECT * FROM scam_logs WHERE guild_id = ? ORDER BY id DESC LIMIT 300",
        [gid],
      )) {
        out.push({
          source: "anti_scam",
          id: r.id,
          action: r.action || "blocked_scam",
          target_id: r.user_id || "",
          moderator_id: "AntiScam",
          reason: r.domain || r.reason || "",
          timestamp: r.created_at || "",
        });
      }
      return out;
    }

    if (type === "quotes") {
      return querySqliteSafe(
        path.join(dataDir, "quotes.sqlite"),
        "SELECT id, author_id, author_name, author_tag, quote_text, quoted_by_name, theme, created_at FROM quote_archive WHERE guild_id = ? ORDER BY id DESC LIMIT 1000",
        [gid],
      ).map((r) => ({
        ...r,
        created_at: fmtIso(r.created_at),
      }));
    }

    if (type === "fun") {
      const merged = new Map();
      const ensure = (uid) => {
        const id = String(uid);
        if (!merged.has(id)) {
          const cached = guild.members.cache.get(id);
          merged.set(id, {
            user_id: id,
            username: cached?.user?.username || "",
            memes_posted: 0,
            memes_created: 0,
            tod_points: 0,
            tod_truths: 0,
            tod_dares: 0,
            nezuko_roasts_dealt: 0,
            nezuko_roasts_taken: 0,
            nezuko_bda_burns: 0,
          });
        }
        return merged.get(id);
      };

      for (const r of querySqliteSafe(
        path.join(dataDir, "memes.sqlite"),
        "SELECT user_id, memes_posted, memes_created FROM meme_scores WHERE guild_id = ?",
        [gid],
      )) {
        const u = ensure(r.user_id);
        u.memes_posted = Number(r.memes_posted || 0);
        u.memes_created = Number(r.memes_created || 0);
      }

      for (const r of querySqliteSafe(
        path.join(dataDir, "truthordare.sqlite"),
        "SELECT user_id, points, truths_done, dares_done FROM tod_stats WHERE guild_id = ?",
        [gid],
      )) {
        const u = ensure(r.user_id);
        u.tod_points = Number(r.points || 0);
        u.tod_truths = Number(r.truths_done || 0);
        u.tod_dares = Number(r.dares_done || 0);
      }

      for (const r of querySqliteSafe(
        path.join(dataDir, "nezuko.sqlite"),
        "SELECT user_id, roasts_dealt, roasts_taken, bda_burns FROM nezuko_roast_stats WHERE guild_id = ?",
        [gid],
      )) {
        const u = ensure(r.user_id);
        u.nezuko_roasts_dealt = Number(r.roasts_dealt || 0);
        u.nezuko_roasts_taken = Number(r.roasts_taken || 0);
        u.nezuko_bda_burns = Number(r.bda_burns || 0);
      }

      return Array.from(merged.values());
    }

    if (type === "all") {
      const [members, roles, channels, bans, invites, stats, logs, quotes, fun] = await Promise.all([
        collectDataset(guild, "members"),
        collectDataset(guild, "roles"),
        collectDataset(guild, "channels"),
        collectDataset(guild, "bans"),
        collectDataset(guild, "invites"),
        collectDataset(guild, "stats"),
        collectDataset(guild, "logs"),
        collectDataset(guild, "quotes"),
        collectDataset(guild, "fun"),
      ]);
      return {
        exported_at: new Date().toISOString(),
        server: {
          id: guild.id,
          name: guild.name,
          owner_id: guild.ownerId,
          member_count: guild.memberCount,
          created_at: fmtIso(guild.createdTimestamp),
        },
        counts: {
          members: members.length,
          roles: roles.length,
          channels: channels.length,
          bans: bans.length,
          invites: invites.length,
          stats: stats.length,
          logs: logs.length,
          quotes: quotes.length,
          fun: fun.length,
        },
        members,
        roles,
        channels,
        bans,
        invites,
        stats,
        logs,
        quotes,
        fun,
      };
    }

    return null;
  }

  async function buildExportPayload(guild, requester, type, format = "csv") {
    const safeType = DATASETS[type] ? type : "members";
    const safeFmt = safeType === "all" ? "json" : format === "json" ? "json" : "csv";
    const meta = DATASETS[safeType];
    const data = await collectDataset(guild, safeType);

    const slug = guild.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 28) || guild.id;
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `${slug}_${safeType}_${stamp}.${safeFmt}`;
    const content = safeFmt === "json" ? JSON.stringify(data, null, 2) : rowsToCsv(data);
    const buf = Buffer.from(content, "utf8");

    if (buf.byteLength > 24 * 1024 * 1024) {
      throw new Error("Export exceeds Discord's 24 MB attachment limit — export individual categories instead.");
    }

    const rowCount = Array.isArray(data)
      ? data.length
      : Object.values(data.counts || {}).reduce((acc, n) => acc + Number(n || 0), 0);

    const file = new AttachmentBuilder(buf, { name: filename });
    const embed = new EmbedBuilder()
      .setColor(safeFmt === "json" ? THEME.SAPPHIRE : THEME.CRIMSON)
      .setAuthor({
        name: `📊 Midnight Data Exporter • ${guild.name}`,
        iconURL: guild.iconURL?.() || client.user?.displayAvatarURL?.(),
      })
      .setTitle(`${meta.emoji} ${meta.label} (${safeFmt.toUpperCase()})`)
      .setDescription(
        `${THEME.DIVIDER}\n` +
          `📁 **File:** \`${filename}\`\n` +
          `📦 **Records:** **${rowCount.toLocaleString()}** · **Size:** **${(buf.byteLength / 1024).toFixed(1)} KB**\n` +
          `🛡️ **Security:** Scoped to this server only${safeFmt === "csv" ? " · Excel Formula-Injection Safe (UTF-8)" : ""}`,
      )
      .setFooter({ text: `Generated by ${requester.username} • Ready to open in Excel / Sheets / JSON` })
      .setTimestamp();

    const switchFmt = safeFmt === "csv" ? "json" : "csv";
    const row = new ActionRowBuilder().addComponents(
      ...(safeType !== "all"
        ? [
            new ButtonBuilder()
              .setCustomId(`exp_run_${safeType}_${switchFmt}`)
              .setLabel(`Download as ${switchFmt.toUpperCase()}`)
              .setEmoji(switchFmt === "json" ? "📦" : "📊")
              .setStyle(ButtonStyle.Primary),
          ]
        : []),
      new ButtonBuilder()
        .setCustomId(`exp_dm_${safeType}_${safeFmt}`)
        .setLabel("Send Copy to My DMs")
        .setEmoji("📩")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("exp_hub")
        .setLabel("All Reports")
        .setEmoji("📋")
        .setStyle(ButtonStyle.Secondary),
    );

    return { embeds: [embed], files: [file], components: [row] };
  }

  function buildHubPayload(guild) {
    const listText = Object.entries(DATASETS)
      .map(([k, v]) => `${v.emoji} **\`${prefix}export ${k}\`** — ${v.desc}`)
      .join("\n");

    const embed = new EmbedBuilder()
      .setColor(THEME.CRIMSON)
      .setAuthor({ name: "📊 Midnight Data Generator & Exporter", iconURL: client.user?.displayAvatarURL?.() })
      .setTitle(`🔴🔵 Export Server & Bot Data (${guild.name})`)
      .setDescription(
        `${THEME.DIVIDER}\n` +
          "Generate instant downloadable **CSV (Excel/Sheets)** or **JSON** reports for your server!\n\n" +
          `${listText}\n\n` +
          `💡 **Tips:** Add \`json\` for raw JSON (e.g. \`${prefix}export members json\`), or add \`dm\` to receive the file privately in your DMs (e.g. \`${prefix}export bans csv dm\`).`,
      )
      .setFooter({ text: "🛡️ Admin / Whitelisted Only • Scoped to this server" })
      .setTimestamp();

    const select = new StringSelectMenuBuilder()
      .setCustomId("exp_select_csv")
      .setPlaceholder("📊 Pick a report to generate immediately (CSV / JSON)...")
      .addOptions(
        Object.entries(DATASETS).map(([k, v]) => ({
          label: v.label,
          description: v.desc.slice(0, 95),
          value: k,
          emoji: v.emoji,
        })),
      );

    const btnRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("exp_run_members_csv").setLabel("Members CSV").setEmoji("👥").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("exp_run_bans_csv").setLabel("Bans CSV").setEmoji("🔨").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("exp_run_stats_csv").setLabel("Stats CSV").setEmoji("📈").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("exp_run_logs_csv").setLabel("Logs CSV").setEmoji("🛡️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("exp_run_all_json").setLabel("Full Backup JSON").setEmoji("📦").setStyle(ButtonStyle.Secondary),
    );

    return {
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(select), btnRow],
    };
  }

  // ── Message Commands ─────────────────────────────────────────────────────
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    if (!["export", "exportdata", "gendata", "datareport", "serverdata"].includes(cmd)) return;
    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

    if (!(await canExport(message.member, message.author.id))) {
      return message.reply("🔒 Only **Admins**, **Whitelisted staff**, or the **Server Owner** can export server data.");
    }

    const typeArg = (args[1] || "").toLowerCase();
    if (!typeArg || typeArg === "help" || typeArg === "menu") {
      return message.reply(buildHubPayload(message.guild));
    }

    if (!DATASETS[typeArg]) {
      return message.reply(
        `❌ Unknown dataset \`${typeArg}\`. Available: ${Object.keys(DATASETS).map((k) => `\`${k}\``).join(", ")}`,
      );
    }

    const wantsJson = args.some((a) => a.toLowerCase() === "json");
    const wantsDm = args.some((a) => a.toLowerCase() === "dm");
    const format = typeArg === "all" || wantsJson ? "json" : "csv";

    const loading = await message.reply(`📊 Generating **${DATASETS[typeArg].label}** (${format.toUpperCase()})...`);
    try {
      const payload = await buildExportPayload(message.guild, message.author, typeArg, format);
      if (wantsDm) {
        await message.author.send(payload);
        return loading.edit(`📩 Sent your **${DATASETS[typeArg].label}** (${format.toUpperCase()}) report privately to your DMs!`);
      }
      return loading.edit({ content: null, ...payload });
    } catch (err) {
      return loading.edit(`❌ Export failed: \`${err.message}\``).catch(() => {});
    }
  });

  // ── Interactive Dropdown & Quick Export Buttons ──────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.guild) return;
    const isExp =
      (interaction.isStringSelectMenu() && interaction.customId === "exp_select_csv") ||
      (interaction.isButton() && interaction.customId.startsWith("exp_"));
    if (!isExp) return;

    try {
      if (!(await canExport(interaction.member, interaction.user.id))) {
        return interaction.reply({ content: "🔒 Only Admins or Whitelisted staff can export server data.", flags: 64 });
      }

      if (interaction.isStringSelectMenu() && interaction.customId === "exp_select_csv") {
        const type = interaction.values[0];
        const fmt = type === "all" ? "json" : "csv";
        await interaction.deferReply();
        const payload = await buildExportPayload(interaction.guild, interaction.user, type, fmt);
        return interaction.editReply(payload);
      }

      const id = interaction.customId;
      if (id === "exp_hub") {
        return interaction.reply(buildHubPayload(interaction.guild));
      }

      if (id.startsWith("exp_run_")) {
        const [, , type, fmt] = id.split("_");
        await interaction.deferReply();
        const payload = await buildExportPayload(interaction.guild, interaction.user, type, fmt || "csv");
        return interaction.editReply(payload);
      }

      if (id.startsWith("exp_dm_")) {
        const [, , type, fmt] = id.split("_");
        await interaction.deferReply({ flags: 64 });
        const payload = await buildExportPayload(interaction.guild, interaction.user, type, fmt || "csv");
        await interaction.user.send(payload);
        return interaction.editReply(`📩 Sent **${DATASETS[type]?.label || type}** (${(fmt || "csv").toUpperCase()}) to your DMs!`);
      }
    } catch (err) {
      if (err?.code === 10062 || err?.code === 40060) return;
      console.error("[DataExporter] Interaction error:", err.message);
      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply(`❌ Export error: ${err.message}`);
        }
      } catch { }
    }
  });

  return {
    DATASETS,
    collectDataset,
    rowsToCsv,
  };
}

module.exports = {
  initDataExporterModule,
  DATASETS,
  rowsToCsv,
};
