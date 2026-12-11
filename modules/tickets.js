const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionsBitField,
  AttachmentBuilder,
  Events,
} = require("discord.js");
const botLock = require("./botLock");
const perms = require("./permissions");

const TICKET_CATEGORIES = [
  {
    id: "support",
    label: "General Support",
    emoji: "🛠️",
    style: ButtonStyle.Primary,
    color: 0x00e5ff,
    desc: "Questions, server help, or technical issues",
  },
  {
    id: "staff",
    label: "Staff Apply",
    emoji: "🛡️",
    style: ButtonStyle.Success,
    color: 0x22c55e,
    desc: "Apply to join the moderation or helper team",
  },
  {
    id: "appeal",
    label: "Ban Appeal",
    emoji: "⚖️",
    style: ButtonStyle.Danger,
    color: 0xff1e4b,
    desc: "Appeal a warning, mute, or ban case",
  },
  {
    id: "partner",
    label: "Partner / Collab",
    emoji: "🤝",
    style: ButtonStyle.Secondary,
    color: 0xa855f7,
    desc: "Server partnerships, sponsorships & events",
  },
];

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function fetchAllChannelMessages(channel, maxMessages = 500) {
  const all = [];
  let lastId;
  while (all.length < maxMessages) {
    const batch = await channel.messages
      .fetch({ limit: 100, ...(lastId ? { before: lastId } : {}) })
      .catch(() => null);
    if (!batch || batch.size === 0) break;
    all.push(...batch.values());
    lastId = batch.last().id;
    if (batch.size < 100) break;
  }
  return all.reverse();
}

function buildHtmlTranscript(guild, channel, ticketRow, messages, closedByTag, closeReason) {
  const rowsHtml = messages
    .map((m) => {
      const avatar = m.author?.displayAvatarURL({ extension: "png", size: 64 }) || "";
      const author = escapeHtml(m.author?.tag || m.author?.username || "Unknown");
      const isBot = m.author?.bot ? `<span class="bot-badge">BOT</span>` : "";
      const ts = new Date(m.createdTimestamp).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      });
      const body = escapeHtml(m.content || "").replace(/\n/g, "<br>");
      const embedsHtml = (m.embeds || [])
        .map(
          (e) =>
            `<div class="embed">${
              e.title ? `<div class="embed-title">${escapeHtml(e.title)}</div>` : ""
            }${
              e.description
                ? `<div class="embed-desc">${escapeHtml(e.description).replace(/\n/g, "<br>")}</div>`
                : ""
            }</div>`,
        )
        .join("");
      const attachHtml = [...(m.attachments?.values() || [])]
        .map((a) => {
          const safeUrl = escapeHtml(a.url);
          const safeName = escapeHtml(a.name || "attachment");
          const isImg = /\.(png|jpe?g|gif|webp)$/i.test(a.name || "");
          return isImg
            ? `<div class="att"><a href="${safeUrl}" target="_blank" rel="noopener"><img src="${safeUrl}" alt="${safeName}" /></a></div>`
            : `<div class="att"><a href="${safeUrl}" target="_blank" rel="noopener">📎 ${safeName}</a></div>`;
        })
        .join("");

      return `
        <div class="msg">
          <img class="avatar" src="${escapeHtml(avatar)}" alt="" />
          <div class="msg-body">
            <div class="msg-head">
              <span class="author">${author}</span>${isBot}
              <span class="time">${escapeHtml(ts)}</span>
            </div>
            ${body ? `<div class="text">${body}</div>` : ""}
            ${embedsHtml}
            ${attachHtml}
          </div>
        </div>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Ticket #${ticketRow.ticket_number} Transcript — ${escapeHtml(guild.name)}</title>
<style>
  body { margin:0; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; background:#0b0e17; color:#e5e7eb; }
  .wrap { max-width: 960px; margin: 28px auto; padding: 0 18px 40px; }
  .header { background: linear-gradient(135deg, #141a2e, #1d102b); border:1px solid #2b3554; border-radius:14px; padding:22px 24px; margin-bottom:20px; }
  .header h1 { margin:0 0 8px; font-size:22px; color:#00e5ff; }
  .meta { display:flex; flex-wrap:wrap; gap:14px; font-size:13px; color:#9ca3af; }
  .meta b { color:#f3f4f6; }
  .messages { background:#111625; border:1px solid #232b42; border-radius:14px; padding:12px 18px; }
  .msg { display:flex; gap:14px; padding:12px 6px; border-bottom:1px solid rgba(255,255,255,0.06); }
  .msg:last-child { border-bottom:0; }
  .avatar { width:40px; height:40px; border-radius:50%; object-fit:cover; flex-shrink:0; background:#1f2937; }
  .msg-body { min-width:0; flex:1; }
  .msg-head { display:flex; align-items:center; gap:8px; margin-bottom:4px; }
  .author { font-weight:700; color:#f9fafb; font-size:14.5px; }
  .bot-badge { font-size:10px; font-weight:700; padding:2px 6px; border-radius:4px; background:#5865f2; color:#fff; }
  .time { font-size:12px; color:#6b7280; }
  .text { font-size:14.5px; line-height:1.5; color:#d1d5db; word-break:break-word; }
  .embed { margin-top:8px; padding:10px 12px; border-left:3px solid #00e5ff; background:#171e31; border-radius:6px; }
  .embed-title { font-weight:700; color:#fff; margin-bottom:4px; font-size:13.5px; }
  .embed-desc { font-size:13px; color:#cbd5e1; }
  .att { margin-top:8px; }
  .att img { max-width:340px; max-height:240px; border-radius:8px; border:1px solid #2d3748; }
  .att a { color:#38bdf8; text-decoration:none; font-size:13px; }
  .footer { text-align:center; margin-top:20px; font-size:12px; color:#6b7280; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <h1>🎫 Ticket #${ticketRow.ticket_number} — ${escapeHtml(channel.name)}</h1>
      <div class="meta">
        <span>Server: <b>${escapeHtml(guild.name)}</b></span>
        <span>Category: <b>${escapeHtml(ticketRow.category.toUpperCase())}</b></span>
        <span>Opened By: <b>${escapeHtml(ticketRow.opener_tag || ticketRow.opener_id)}</b></span>
        <span>Claimed By: <b>${escapeHtml(ticketRow.claimed_by || "Unclaimed")}</b></span>
        <span>Closed By: <b>${escapeHtml(closedByTag)}</b></span>
        <span>Messages: <b>${messages.length}</b></span>
      </div>
      ${closeReason ? `<div class="meta" style="margin-top:8px"><span>Close Reason: <b>${escapeHtml(closeReason)}</b></span></div>` : ""}
    </div>
    <div class="messages">${rowsHtml || '<p style="color:#9ca3af">No messages recorded.</p>'}</div>
    <div class="footer">Generated automatically by BattamizDill Ticket Engine • ${escapeHtml(new Date().toISOString())}</div>
  </div>
</body>
</html>`;
}

function initTicketsModule(ctx) {
  const { client, db, prefix, isAdmin, recordSecurityLog } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS ticket_config (
      guild_id TEXT PRIMARY KEY,
      panel_channel_id TEXT,
      log_channel_id TEXT,
      category_id TEXT,
      staff_role_id TEXT,
      ticket_counter INTEGER NOT NULL DEFAULT 0,
      max_open_per_user INTEGER NOT NULL DEFAULT 2
    );

    CREATE TABLE IF NOT EXISTS tickets (
      channel_id TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      ticket_number INTEGER NOT NULL,
      category TEXT NOT NULL,
      opener_id TEXT NOT NULL,
      opener_tag TEXT,
      claimed_by TEXT,
      locked INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      closed_at TEXT
    );
  `);

  function getConfig(guildId) {
    let row = db.prepare("SELECT * FROM ticket_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      db.prepare("INSERT INTO ticket_config (guild_id) VALUES (?)").run(guildId);
      row = db.prepare("SELECT * FROM ticket_config WHERE guild_id = ?").get(guildId);
    }
    return row;
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      panel_channel_id: patch.panelChannelId !== undefined ? patch.panelChannelId || null : cur.panel_channel_id,
      log_channel_id: patch.logChannelId !== undefined ? patch.logChannelId || null : cur.log_channel_id,
      category_id: patch.categoryId !== undefined ? patch.categoryId || null : cur.category_id,
      staff_role_id: patch.staffRoleId !== undefined ? patch.staffRoleId || null : cur.staff_role_id,
      max_open_per_user:
        patch.maxOpenPerUser !== undefined
          ? Math.max(1, Math.min(5, Number(patch.maxOpenPerUser) || 2))
          : cur.max_open_per_user,
    };
    db.prepare(
      `UPDATE ticket_config
       SET panel_channel_id = ?, log_channel_id = ?, category_id = ?, staff_role_id = ?, max_open_per_user = ?
       WHERE guild_id = ?`,
    ).run(
      next.panel_channel_id,
      next.log_channel_id,
      next.category_id,
      next.staff_role_id,
      next.max_open_per_user,
      guildId,
    );
    return getConfig(guildId);
  }

  function isTicketStaff(member, cfg) {
    if (!member) return false;
    if (perms.isMod(member, member.id)) return true;
    if (cfg.staff_role_id && member.roles.cache.has(cfg.staff_role_id)) return true;
    return false;
  }

  async function sendTicketPanel(guild, channelId) {
    const ch = guild.channels.cache.get(channelId);
    if (!ch || !ch.isTextBased()) throw new Error("Panel channel not found or not a text channel.");

    const embed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setTitle("🎫 Server Support & Ticket Center")
      .setDescription(
        "Need help, want to apply for staff, appeal a punishment, or partner with us?\n" +
          "Select a category from the dropdown or click a button below to open a **private ticket channel**.\n\n" +
          TICKET_CATEGORIES.map((c) => `${c.emoji} **${c.label}** — ${c.desc}`).join("\n"),
      )
      .setFooter({ text: `${guild.name} • Automatic HTML Transcripts Enabled` })
      .setTimestamp();

    const selectRow = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("tkt_open_select")
        .setPlaceholder("Choose a ticket category...")
        .addOptions(
          TICKET_CATEGORIES.map((c) => ({
            label: c.label,
            value: c.id,
            description: c.desc,
            emoji: c.emoji,
          })),
        ),
    );

    const buttonRow = new ActionRowBuilder().addComponents(
      TICKET_CATEGORIES.map((c) =>
        new ButtonBuilder()
          .setCustomId(`tkt_open_btn:${c.id}`)
          .setLabel(c.label)
          .setEmoji(c.emoji)
          .setStyle(c.style),
      ),
    );

    return ch.send({ embeds: [embed], components: [selectRow, buttonRow] });
  }

  function buildTicketControlRow(ticketRow) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("tkt_claim")
        .setLabel(ticketRow.claimed_by ? "Claimed" : "Claim")
        .setEmoji("🙋")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(Boolean(ticketRow.claimed_by)),
      new ButtonBuilder()
        .setCustomId("tkt_toggle_lock")
        .setLabel(ticketRow.locked ? "Unlock" : "Lock")
        .setEmoji(ticketRow.locked ? "🔓" : "🔒")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("tkt_add_user")
        .setLabel("Add User")
        .setEmoji("➕")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId("tkt_close_ask")
        .setLabel("Close & Save HTML")
        .setEmoji("📁")
        .setStyle(ButtonStyle.Danger),
    );
  }

  async function openTicket(interaction, categoryId) {
    const guild = interaction.guild;
    const cfg = getConfig(guild.id);
    const catMeta = TICKET_CATEGORIES.find((c) => c.id === categoryId) || TICKET_CATEGORIES[0];

    const openCount = db
      .prepare("SELECT COUNT(*) AS n FROM tickets WHERE guild_id = ? AND opener_id = ? AND status = 'open'")
      .get(guild.id, interaction.user.id).n;

    if (openCount >= (cfg.max_open_per_user || 2)) {
      return interaction.reply({
        content: `⚠️ You already have **${openCount}** open ticket(s). Please close an existing ticket first.`,
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const nextNum = (cfg.ticket_counter || 0) + 1;
    db.prepare("UPDATE ticket_config SET ticket_counter = ? WHERE guild_id = ?").run(nextNum, guild.id);

    const cleanUser = interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) || "user";
    const channelName = `${catMeta.id}-${String(nextNum).padStart(3, "0")}-${cleanUser}`;

    const overwrites = [
      { id: guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
      {
        id: interaction.user.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.AttachFiles,
          PermissionsBitField.Flags.EmbedLinks,
        ],
      },
      {
        id: client.user.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ManageChannels,
          PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.AttachFiles,
        ],
      },
    ];

    if (cfg.staff_role_id && guild.roles.cache.has(cfg.staff_role_id)) {
      overwrites.push({
        id: cfg.staff_role_id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.AttachFiles,
          PermissionsBitField.Flags.ManageMessages,
        ],
      });
    }

    const parentId =
      cfg.category_id && guild.channels.cache.get(cfg.category_id)?.type === ChannelType.GuildCategory
        ? cfg.category_id
        : null;

    const ticketChannel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: parentId,
      topic: `Ticket #${nextNum} | Category: ${catMeta.label} | Opener: ${interaction.user.tag} (${interaction.user.id})`,
      permissionOverwrites: overwrites,
      reason: `Ticket #${nextNum} opened by ${interaction.user.tag}`,
    });

    const createdAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO tickets (channel_id, guild_id, ticket_number, category, opener_id, opener_tag, claimed_by, locked, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, 0, 'open', ?)`,
    ).run(ticketChannel.id, guild.id, nextNum, catMeta.id, interaction.user.id, interaction.user.tag, createdAt);

    const row = db.prepare("SELECT * FROM tickets WHERE channel_id = ?").get(ticketChannel.id);

    const welcomeEmbed = new EmbedBuilder()
      .setColor(catMeta.color)
      .setTitle(`${catMeta.emoji} Ticket #${nextNum} — ${catMeta.label}`)
      .setDescription(
        `Welcome ${interaction.user}! Please describe your request clearly so our team can assist you faster.\n\n` +
          `• **Category:** ${catMeta.label}\n` +
          `• **Status:** 🟢 Open (Awaiting Staff Claim)\n` +
          `• **Transcript:** Saved automatically as \`.html\` on close`,
      )
      .setTimestamp();

    const pingContent = cfg.staff_role_id
      ? `${interaction.user} <@&${cfg.staff_role_id}>`
      : `${interaction.user}`;

    await ticketChannel.send({
      content: pingContent,
      embeds: [welcomeEmbed],
      components: [buildTicketControlRow(row)],
    });

    return interaction.editReply({
      content: `✅ Your ticket has been created: ${ticketChannel}`,
    });
  }

  async function closeTicketChannel(channel, closedByUser, reason = "Resolved") {
    const row = db.prepare("SELECT * FROM tickets WHERE channel_id = ? AND status = 'open'").get(channel.id);
    if (!row) return false;

    const tLock = botLock.acquireServerLock({
      guildId: channel.guild.id,
      scope: "tickets",
      botName: "antinuke-tickets",
      taskName: `Closing ticket #${row.ticket_number}`,
      ttlMs: 30_000,
    });
    if (!tLock.ok) {
      await channel.send(tLock.message).catch(() => { });
      return false;
    }
    setTimeout(() => tLock.release(), 8000);

    const cfg = getConfig(channel.guild.id);
    const messages = await fetchAllChannelMessages(channel, 500);
    const html = buildHtmlTranscript(
      channel.guild,
      channel,
      row,
      messages,
      closedByUser.tag || closedByUser.username,
      reason,
    );
    const fileName = `transcript-ticket-${row.ticket_number}-${channel.id.slice(-4)}.html`;
    const attachment = new AttachmentBuilder(Buffer.from(html, "utf8"), { name: fileName });

    db.prepare("UPDATE tickets SET status = 'closed', closed_at = ? WHERE channel_id = ?").run(
      new Date().toISOString(),
      channel.id,
    );

    const summaryEmbed = new EmbedBuilder()
      .setColor(0xff1e4b)
      .setTitle(`📁 Ticket #${row.ticket_number} Closed — Transcript Saved`)
      .addFields(
        { name: "Category", value: row.category.toUpperCase(), inline: true },
        { name: "Opened By", value: `<@${row.opener_id}>`, inline: true },
        { name: "Closed By", value: `${closedByUser}`, inline: true },
        { name: "Messages Captured", value: String(messages.length), inline: true },
        { name: "Reason", value: reason.slice(0, 200), inline: true },
      )
      .setTimestamp();

    if (cfg.log_channel_id) {
      const logCh = channel.guild.channels.cache.get(cfg.log_channel_id);
      if (logCh?.isTextBased()) {
        await logCh.send({ embeds: [summaryEmbed], files: [attachment] }).catch(() => { });
      }
    }

    // Also DM opener a copy of their HTML transcript
    const openerUser = await client.users.fetch(row.opener_id).catch(() => null);
    if (openerUser) {
      const dmAtt = new AttachmentBuilder(Buffer.from(html, "utf8"), { name: fileName });
      await openerUser
        .send({
          content: `📁 Your ticket **#${row.ticket_number}** in **${channel.guild.name}** was closed. Here is your HTML transcript:`,
          files: [dmAtt],
        })
        .catch(() => { });
    }

    recordSecurityLog(
      channel.guild.id,
      "Ticket Closed",
      closedByUser,
      `Closed Ticket #${row.ticket_number} (${row.category}) with ${messages.length} messages archived.`,
      "📁 Archived",
    );

    await channel.send("📁 Transcript archived! Deleting channel in **5 seconds**...").catch(() => { });
    setTimeout(() => {
      channel.delete(`Ticket #${row.ticket_number} closed by ${closedByUser.tag}`).catch(() => { });
    }, 5000);
    return true;
  }

  // ============================================================================
  // INTERACTIONS (Buttons, Select Menu, Add-User Modal)
  // ============================================================================
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isStringSelectMenu() && interaction.customId === "tkt_open_select") {
        return openTicket(interaction, interaction.values[0]);
      }

      if (interaction.isButton()) {
        if (interaction.customId.startsWith("tkt_open_btn:")) {
          const catId = interaction.customId.split(":")[1];
          return openTicket(interaction, catId);
        }

        if (interaction.customId === "tkt_claim") {
          const cfg = getConfig(interaction.guild.id);
          if (!isTicketStaff(interaction.member, cfg)) {
            return interaction.reply({ content: "❌ Only staff can claim tickets.", ephemeral: true });
          }
          const row = db.prepare("SELECT * FROM tickets WHERE channel_id = ?").get(interaction.channel.id);
          if (!row) return interaction.reply({ content: "❌ Not a valid ticket.", ephemeral: true });
          db.prepare("UPDATE tickets SET claimed_by = ? WHERE channel_id = ?").run(
            interaction.user.tag,
            interaction.channel.id,
          );
          const updated = db.prepare("SELECT * FROM tickets WHERE channel_id = ?").get(interaction.channel.id);
          await interaction.message.edit({ components: [buildTicketControlRow(updated)] }).catch(() => { });
          return interaction.reply({ content: `🙋 Ticket claimed by **${interaction.user}**.` });
        }

        if (interaction.customId === "tkt_toggle_lock") {
          const cfg = getConfig(interaction.guild.id);
          if (!isTicketStaff(interaction.member, cfg)) {
            return interaction.reply({ content: "❌ Only staff can lock/unlock tickets.", ephemeral: true });
          }
          const row = db.prepare("SELECT * FROM tickets WHERE channel_id = ?").get(interaction.channel.id);
          if (!row) return interaction.reply({ content: "❌ Not a valid ticket.", ephemeral: true });
          const nextLocked = row.locked ? 0 : 1;
          await interaction.channel.permissionOverwrites
            .edit(row.opener_id, { SendMessages: !nextLocked })
            .catch(() => { });
          db.prepare("UPDATE tickets SET locked = ? WHERE channel_id = ?").run(nextLocked, interaction.channel.id);
          const updated = db.prepare("SELECT * FROM tickets WHERE channel_id = ?").get(interaction.channel.id);
          await interaction.message.edit({ components: [buildTicketControlRow(updated)] }).catch(() => { });
          return interaction.reply({
            content: nextLocked
              ? `🔒 Ticket **locked** by ${interaction.user}. Opener can no longer send messages.`
              : `🔓 Ticket **unlocked** by ${interaction.user}.`,
          });
        }

        if (interaction.customId === "tkt_add_user") {
          const cfg = getConfig(interaction.guild.id);
          if (!isTicketStaff(interaction.member, cfg)) {
            return interaction.reply({ content: "❌ Only staff can add users to tickets.", ephemeral: true });
          }
          const modal = new ModalBuilder()
            .setCustomId("tkt_add_user_modal")
            .setTitle("Add User to Ticket");
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("target_user_id")
                .setLabel("Discord User ID (17–20 digits)")
                .setPlaceholder("e.g. 644230438746980355")
                .setStyle(TextInputStyle.Short)
                .setRequired(true),
            ),
          );
          return interaction.showModal(modal);
        }

        if (interaction.customId === "tkt_close_ask") {
          const row = db.prepare("SELECT * FROM tickets WHERE channel_id = ? AND status = 'open'").get(interaction.channel.id);
          if (!row) return interaction.reply({ content: "❌ This ticket is already closed.", ephemeral: true });
          const confirmRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId("tkt_close_confirm")
              .setLabel("Confirm Close & Save Transcript")
              .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
              .setCustomId("tkt_close_cancel")
              .setLabel("Cancel")
              .setStyle(ButtonStyle.Secondary),
          );
          return interaction.reply({
            content: "⚠️ Are you sure you want to close this ticket and archive its `.html` transcript?",
            components: [confirmRow],
            ephemeral: true,
          });
        }

        if (interaction.customId === "tkt_close_cancel") {
          return interaction.update({ content: "❎ Close cancelled.", components: [] });
        }

        if (interaction.customId === "tkt_close_confirm") {
          await interaction.update({ content: "⏳ Generating HTML transcript and closing ticket...", components: [] });
          await closeTicketChannel(interaction.channel, interaction.user, "Closed via ticket button");
        }
      }

      if (interaction.isModalSubmit() && interaction.customId === "tkt_add_user_modal") {
        const userId = interaction.fields.getTextInputValue("target_user_id").replace(/\D/g, "");
        if (!/^\d{17,20}$/.test(userId)) {
          return interaction.reply({ content: "❌ Invalid Discord User ID.", ephemeral: true });
        }
        await interaction.channel.permissionOverwrites.edit(userId, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          AttachFiles: true,
        });
        return interaction.reply({ content: `➕ Added <@${userId}> to this ticket.` });
      }
    } catch (err) {
      console.error("❌ Ticket interaction error:", err.message);
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        interaction.reply({ content: `❌ Error: ${err.message}`, ephemeral: true }).catch(() => { });
      }
    }
  });

  // ============================================================================
  // DISCORD COMMANDS (%ticket ...)
  // ============================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const content = message.content.trim();
    if (!content.toLowerCase().startsWith(`${prefix}ticket`)) return;
    const args = content.slice(prefix.length).trim().split(/\s+/);
    if (args[0].toLowerCase() !== "ticket") return;

    const sub = (args[1] || "help").toLowerCase();
    const cfg = getConfig(message.guild.id);

    if (sub === "setup") {
      if (!(await perms.requireTierMessage(message, "admin", "configure the ticket system"))) return;
      const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
      if (cfg?.panel_channel_id && message.guild.channels.cache.has(cfg.panel_channel_id) && !isForce) {
        return message.reply(
          `✅ **Ticket System is already set up!** (Persists automatically across restarts)\n` +
            `• Panel Channel: <#${cfg.panel_channel_id}>\n` +
            `• Transcript Logs: ${cfg.log_channel_id ? `<#${cfg.log_channel_id}>` : "Not set"}\n` +
            `• Staff Role: ${cfg.staff_role_id ? `<@&${cfg.staff_role_id}>` : "Administrators"}\n` +
            `*(Add \`force\` to update or redeploy: \`${prefix}ticket setup #channel force\`.)*`,
        );
      }
      const mentionedChannels = [...message.mentions.channels.values()];
      const panelCh = mentionedChannels[0] || message.channel;
      const logCh = mentionedChannels[1] || null;
      const staffRole = message.mentions.roles.first() || null;
      const explicitCatId = args.find((a) => /^\d{17,20}$/.test(a) && message.guild.channels.cache.get(a)?.type === ChannelType.GuildCategory);

      const updated = saveConfig(message.guild.id, {
        panelChannelId: panelCh.id,
        ...(logCh ? { logChannelId: logCh.id } : {}),
        ...(staffRole ? { staffRoleId: staffRole.id } : {}),
        ...(explicitCatId ? { categoryId: explicitCatId } : {}),
      });

      await sendTicketPanel(message.guild, panelCh.id);
      return message.reply(
        `✅ **Ticket System Configured & Panel Deployed!**\n` +
          `• Panel Channel: <#${updated.panel_channel_id}>\n` +
          `• Transcript Logs: ${updated.log_channel_id ? `<#${updated.log_channel_id}>` : "Not set (mention 2nd channel or set in Dashboard)"}\n` +
          `• Staff Role: ${updated.staff_role_id ? `<@&${updated.staff_role_id}>` : "Administrators"}`,
      );
    }

    if (sub === "panel") {
      if (!(await perms.requireTierMessage(message, "admin", "deploy a ticket panel"))) return;
      const target = message.mentions.channels.first() || message.channel;
      await sendTicketPanel(message.guild, target.id);
      return message.reply(`✅ Ticket panel posted in ${target}.`);
    }

    if (sub === "add" || sub === "remove") {
      if (!isTicketStaff(message.member, cfg)) {
        return message.reply("❌ Only ticket staff can manage ticket members.");
      }
      const row = db.prepare("SELECT * FROM tickets WHERE channel_id = ? AND status = 'open'").get(message.channel.id);
      if (!row) return message.reply("❌ Use this command inside an open ticket channel.");
      const targetId = (message.mentions.users.first()?.id || args[2] || "").replace(/\D/g, "");
      if (!/^\d{17,20}$/.test(targetId)) return message.reply("Usage: `%ticket add @user` or `%ticket remove @user`");

      if (sub === "add") {
        await message.channel.permissionOverwrites.edit(targetId, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          AttachFiles: true,
        });
        return message.reply(`➕ Added <@${targetId}> to Ticket #${row.ticket_number}.`);
      } else {
        await message.channel.permissionOverwrites.delete(targetId).catch(() => { });
        return message.reply(`➖ Removed <@${targetId}> from Ticket #${row.ticket_number}.`);
      }
    }

    if (sub === "close") {
      const row = db.prepare("SELECT * FROM tickets WHERE channel_id = ? AND status = 'open'").get(message.channel.id);
      if (!row) return message.reply("❌ Use this command inside an open ticket channel.");
      if (row.opener_id !== message.author.id && !isTicketStaff(message.member, cfg)) {
        return message.reply("❌ Only the ticket opener or staff can close this ticket.");
      }
      const reason = args.slice(2).join(" ") || "Closed via %ticket close";
      await closeTicketChannel(message.channel, message.author, reason);
      return;
    }

    if (sub === "stats") {
      const open = db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE guild_id = ? AND status = 'open'").get(message.guild.id).n;
      const closed = db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE guild_id = ? AND status = 'closed'").get(message.guild.id).n;
      return message.reply(
        `🎫 **Ticket Stats for ${message.guild.name}**\n• Open: **${open}** · Closed/Archived: **${closed}** · Total Created: **${cfg.ticket_counter}**`,
      );
    }

    const embed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setTitle("🎫 Ticket System Commands")
      .setDescription(
        [
          "`%ticket setup #panel [#logs] [@StaffRole] [categoryId]` — Configure & deploy ticket panel",
          "`%ticket panel [#channel]` — Post interactive Support / Staff / Appeal / Partner panel",
          "`%ticket add @user` / `%ticket remove @user` — Manage users inside a ticket",
          "`%ticket close [reason]` — Close ticket & generate HTML transcript",
          "`%ticket stats` — Show server ticket counts",
        ].join("\n"),
      );
    return message.reply({ embeds: [embed] });
  });

  function getOverview(guildId) {
    const config = getConfig(guildId);
    const openTickets = db
      .prepare("SELECT * FROM tickets WHERE guild_id = ? AND status = 'open' ORDER BY created_at DESC LIMIT 20")
      .all(guildId);
    const totalClosed = db
      .prepare("SELECT COUNT(*) AS n FROM tickets WHERE guild_id = ? AND status = 'closed'")
      .get(guildId).n;
    return { config, openTickets, totalClosed };
  }

  return { getConfig, saveConfig, sendTicketPanel, getOverview };
}

module.exports = { initTicketsModule, TICKET_CATEGORIES };
