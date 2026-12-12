// ============================================================================
// SERVER PARTNERSHIPS, MEMBER COLLABORATIONS & SECURE PAYMENT SYSTEM
// (modules/partnerPayments.js)
// • Server-to-Server Partnerships: Panel + Modal Application + Staff Approve
//   (auto-posts partner ad to #partners) + Partner Directory & Manager LB
// • Member Collaborations: Post & apply for collabs (dev, gaming, content, paid)
// • Secure Multi-Method Transactions (100% PCI-Safe — NEVER collects raw card
//   numbers or CVVs in Discord!):
//   - UPI ID + Auto-Generated Scannable UPI QR Code PNG (GPay/PhonePe/Paytm)
//   - Custom QR Image support
//   - PayPal.me 1-Click Payment Links (with exact amount)
//   - Debit / Credit Card via Hosted HTTPS Checkout Links (Stripe / Razorpay)
//   - Invoice IDs (TXN-XXXX) + UTR/Proof Submission Modal + Staff Approve/Reject
// • Persistent SQLite (/root/Bot/data/partnerships.sqlite) — survives PM2 restarts!
// ============================================================================

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const QRCode = require("qrcode");
const {
  Events,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
} = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");

const THEME = {
  CRIMSON: 0xdc143c,
  SAPPHIRE: 0xa855f7,
  SUCCESS: 0x16a34a,
  GOLD: 0x38bdf8,
  DIVIDER: "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️",
};

const DEFAULT_OWNER_PAY = {
  upi_id: process.env.OWNER_UPI_ID || "battamizdill22.bd@oksbi",
  upi_name: process.env.OWNER_UPI_NAME || "Saransh Gupta",
  currency: "INR",
  qr_path: path.join(__dirname, "..", "assets", "owner-upi-qr.jpg"),
};
const OWNER_QR_BUFFER = fs.existsSync(DEFAULT_OWNER_PAY.qr_path)
  ? fs.readFileSync(DEFAULT_OWNER_PAY.qr_path)
  : null;

function isSafeHttpsUrl(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

function buildUpiUri(upiId, payeeName, amount, note) {
  const params = new URLSearchParams({
    pa: String(upiId || "").trim(),
    pn: String(payeeName || "Server Payment").trim().slice(0, 40),
    cu: "INR",
  });
  const num = Number(amount);
  if (Number.isFinite(num) && num > 0) params.set("am", num.toFixed(2));
  if (note) params.set("tn", String(note).trim().slice(0, 60));
  return `upi://pay?${params.toString()}`;
}

function buildPaypalUrl(paypalCfg, amount, currency = "USD") {
  const clean = String(paypalCfg || "").trim();
  if (!clean) return null;
  let base = clean;
  if (!/^https?:\/\//i.test(base)) {
    base = `https://www.paypal.me/${encodeURIComponent(base.replace(/^@/, ""))}`;
  }
  if (!isSafeHttpsUrl(base)) return null;
  const num = Number(amount);
  if (Number.isFinite(num) && num > 0 && /paypal\.me\//i.test(base)) {
    const cur = ["USD", "EUR", "GBP", "INR", "CAD", "AUD"].includes(String(currency).toUpperCase())
      ? String(currency).toUpperCase()
      : "USD";
    return `${base.replace(/\/+$/, "")}/${num}${cur}`;
  }
  return base;
}

function makeTxnCode() {
  return `TXN-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function initPartnerPaymentsModule({
  client,
  dataDir = path.join(__dirname, "..", "data"),
  prefix = "%",
  isAdmin = null,
  shouldSkipGuild = null,
  skipSuiteLock = false,
}) {
  const dbPath = path.join(dataDir, "partnerships.sqlite");
  const pdb = openSafeDatabase(dbPath, { label: "PartnerPayments" });

  pdb.exec(`
    CREATE TABLE IF NOT EXISTS partner_config (
      guild_id TEXT PRIMARY KEY,
      partners_channel_id TEXT NOT NULL DEFAULT '',
      review_channel_id TEXT NOT NULL DEFAULT '',
      collab_channel_id TEXT NOT NULL DEFAULT '',
      manager_role_id TEXT NOT NULL DEFAULT '',
      server_ad TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS partner_apps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      applicant_id TEXT NOT NULL,
      applicant_tag TEXT NOT NULL DEFAULT '',
      server_name TEXT NOT NULL,
      invite_url TEXT NOT NULL,
      member_count TEXT NOT NULL DEFAULT '',
      tier TEXT NOT NULL DEFAULT 'Free Exchange',
      ad_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | declined
      reviewed_by TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collabs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      creator_id TEXT NOT NULL,
      creator_tag TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      budget TEXT NOT NULL DEFAULT 'Free / Revenue Share',
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open', -- open | closed
      applicants_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payment_config (
      guild_id TEXT PRIMARY KEY,
      upi_id TEXT NOT NULL DEFAULT '',
      upi_name TEXT NOT NULL DEFAULT '',
      paypal_handle TEXT NOT NULL DEFAULT '',
      card_checkout_url TEXT NOT NULL DEFAULT '',
      custom_qr_url TEXT NOT NULL DEFAULT '',
      log_channel_id TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS transactions (
      txn_code TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      payer_id TEXT NOT NULL,
      payer_tag TEXT NOT NULL DEFAULT '',
      created_by_id TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      item_note TEXT NOT NULL DEFAULT '',
      method TEXT NOT NULL DEFAULT 'pending',
      proof_ref TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending', -- pending | submitted | paid | rejected
      reviewed_by TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_txn_guild ON transactions(guild_id, created_at DESC);
  `);

  function getPartnerCfg(guildId) {
    return (
      pdb.prepare("SELECT * FROM partner_config WHERE guild_id = ?").get(String(guildId)) || {
        guild_id: String(guildId),
        partners_channel_id: "",
        review_channel_id: "",
        collab_channel_id: "",
        manager_role_id: "",
        server_ad: "",
      }
    );
  }

  function getPayCfg(guildId) {
    const row =
      guildId && guildId !== "dm"
        ? pdb.prepare("SELECT * FROM payment_config WHERE guild_id = ?").get(String(guildId))
        : null;
    const isUsingDefaultOwnerUpi = !row?.upi_id;
    return {
      guild_id: String(guildId || "dm"),
      upi_id: row?.upi_id || DEFAULT_OWNER_PAY.upi_id,
      upi_name: row?.upi_name || DEFAULT_OWNER_PAY.upi_name,
      paypal_handle: row?.paypal_handle || "",
      card_checkout_url: row?.card_checkout_url || "",
      custom_qr_url: row?.custom_qr_url || "",
      log_channel_id: row?.log_channel_id || "",
      isDefaultOwner: isUsingDefaultOwnerUpi,
    };
  }

  function savePayCfgField(guildId, patch) {
    const cur = getPayCfg(guildId);
    const next = { ...cur, ...patch, updated_at: Date.now() };
    pdb
      .prepare(
        `INSERT INTO payment_config
         (guild_id, upi_id, upi_name, paypal_handle, card_checkout_url, custom_qr_url, log_channel_id, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET
           upi_id = excluded.upi_id,
           upi_name = excluded.upi_name,
           paypal_handle = excluded.paypal_handle,
           card_checkout_url = excluded.card_checkout_url,
           custom_qr_url = excluded.custom_qr_url,
           log_channel_id = excluded.log_channel_id,
           updated_at = excluded.updated_at`,
      )
      .run(
        String(guildId),
        next.upi_id,
        next.upi_name,
        next.paypal_handle,
        next.card_checkout_url,
        next.custom_qr_url,
        next.log_channel_id,
        next.updated_at,
      );
    return getPayCfg(guildId);
  }

  function savePartnerCfgField(guildId, patch) {
    const cur = getPartnerCfg(guildId);
    const next = { ...cur, ...patch, updated_at: Date.now() };
    pdb
      .prepare(
        `INSERT INTO partner_config
         (guild_id, partners_channel_id, review_channel_id, collab_channel_id, manager_role_id, server_ad, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET
           partners_channel_id = excluded.partners_channel_id,
           review_channel_id = excluded.review_channel_id,
           collab_channel_id = excluded.collab_channel_id,
           manager_role_id = excluded.manager_role_id,
           server_ad = excluded.server_ad,
           updated_at = excluded.updated_at`,
      )
      .run(
        String(guildId),
        next.partners_channel_id,
        next.review_channel_id,
        next.collab_channel_id,
        next.manager_role_id,
        next.server_ad,
        next.updated_at,
      );
    return getPartnerCfg(guildId);
  }

  function canManage(member, userId, guildId) {
    if (typeof isAdmin === "function" && isAdmin(member, userId)) return true;
    if (perms.isAdmin(member, userId)) return true;
    if (member?.permissions?.has(PermissionsBitField.Flags.ManageGuild)) return true;
    const cfg = getPartnerCfg(guildId);
    if (cfg.manager_role_id && member?.roles?.cache?.has(cfg.manager_role_id)) return true;
    return false;
  }

  async function buildPaymentCard({ guild, scopeGuildId, txnCode, amount, currency = "INR", itemNote, payerUser, preferStaticOwnerQr = false }) {
    const gid = guild?.id || scopeGuildId || "dm";
    const cfg = getPayCfg(gid);
    const spaceName = guild?.name || "Bot Owner UPI";
    const amtLabel =
      amount > 0
        ? `${currency === "INR" ? "₹" : currency === "USD" ? "$" : `${currency} `}${amount}`
        : "Any Amount (₹ INR)";

    const lines = [];
    if (cfg.upi_id) {
      lines.push(
        `📱 **UPI ID (₹ INR):** \`${cfg.upi_id}\`${cfg.upi_name ? ` *(${cfg.upi_name})*` : ""} — *Scan the QR below in GPay / PhonePe / Paytm / BHIM!*`,
      );
    }
    const paypalUrl = buildPaypalUrl(cfg.paypal_handle, amount, currency);
    if (paypalUrl) {
      lines.push(`🅿️ **PayPal:** [Pay via PayPal](${paypalUrl})`);
    }
    if (cfg.card_checkout_url && isSafeHttpsUrl(cfg.card_checkout_url)) {
      lines.push(`💳 **Debit / Credit Card:** [Secure Hosted Card Checkout](${cfg.card_checkout_url}) *(Visa / Mastercard / RuPay — 3D Secure)*`);
    }

    const files = [];
    let qrImageAttachmentUrl = "";
    // Use owner's exact uploaded GPay scanner card when no fixed amount is specified (or explicitly requested),
    // and generate an exact-amount UPI QR PNG whenever an ₹ INR amount is provided!
    if ((preferStaticOwnerQr || !(amount > 0)) && cfg.isDefaultOwner && OWNER_QR_BUFFER) {
      const fileName = `owner_upi_scanner_${txnCode}.jpg`;
      files.push(new AttachmentBuilder(OWNER_QR_BUFFER, { name: fileName }));
      qrImageAttachmentUrl = `attachment://${fileName}`;
    } else if (cfg.upi_id) {
      const upiUri = buildUpiUri(cfg.upi_id, cfg.upi_name || spaceName, currency === "INR" ? amount : 0, `${txnCode} ${itemNote}`.trim());
      const qrBuf = await QRCode.toBuffer(upiUri, {
        width: 440,
        margin: 2,
        color: { dark: "#0a0e1f", light: "#ffffff" },
      });
      const fileName = `upi_qr_${txnCode}.png`;
      files.push(new AttachmentBuilder(qrBuf, { name: fileName }));
      qrImageAttachmentUrl = `attachment://${fileName}`;
    } else if (cfg.custom_qr_url && isSafeHttpsUrl(cfg.custom_qr_url)) {
      qrImageAttachmentUrl = cfg.custom_qr_url;
    }

    const embed = new EmbedBuilder()
      .setColor(THEME.CRIMSON)
      .setAuthor({
        name: `💳 ${spaceName} • Secure ₹ INR & UPI Payment`,
        iconURL: guild?.iconURL?.() || client.user?.displayAvatarURL?.(),
      })
      .setTitle(`🧾 Invoice \`${txnCode}\` — ${amtLabel}`)
      .setDescription(
        `${THEME.DIVIDER}\n` +
          `👤 **Payer:** ${payerUser}\n` +
          `📝 **For:** ${itemNote || "Bot Owner / Sponsorship / Service"}\n\n` +
          `**Accepted Payment Methods:**\n${lines.join("\n")}\n\n` +
          `🔒 *Security Notice: Never type raw debit/credit card numbers or CVVs in Discord chat. Scan the UPI QR or use official checkout links above, then click **📸 Submit Payment Proof**!*`,
      )
      .setFooter({ text: `Order ${txnCode} • Payee: ${cfg.upi_name} (${cfg.upi_id})` })
      .setTimestamp();

    if (qrImageAttachmentUrl) embed.setImage(qrImageAttachmentUrl);

    const row1 = new ActionRowBuilder();
    if (paypalUrl) {
      row1.addComponents(new ButtonBuilder().setLabel("Pay with PayPal").setEmoji("🅿️").setStyle(ButtonStyle.Link).setURL(paypalUrl));
    }
    if (cfg.card_checkout_url && isSafeHttpsUrl(cfg.card_checkout_url)) {
      row1.addComponents(new ButtonBuilder().setLabel("Debit / Credit Card").setEmoji("💳").setStyle(ButtonStyle.Link).setURL(cfg.card_checkout_url));
    }

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`pay_proof_${txnCode}`)
        .setLabel("Submit Payment Proof (UTR)")
        .setEmoji("📸")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`pay_copyupi_${gid}`)
        .setLabel("Copy UPI ID")
        .setEmoji("📱")
        .setStyle(ButtonStyle.Secondary),
      ...(OWNER_QR_BUFFER && amount > 0 && cfg.isDefaultOwner
        ? [
            new ButtonBuilder()
              .setCustomId(`pay_ownerqr_${gid}`)
              .setLabel("Owner GPay Scanner")
              .setEmoji("📷")
              .setStyle(ButtonStyle.Primary),
          ]
        : []),
    );

    const components = row1.components.length ? [row1, row2] : [row2];
    return { embeds: [embed], files, components };
  }

  // ── Message Commands ─────────────────────────────────────────────────────
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    if (message.guild && typeof shouldSkipGuild === "function" && shouldSkipGuild(message.guild.id)) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    const handled = new Set(["partner", "partnership", "partners", "collab", "collaborate", "paysetup", "pay", "invoice", "upi", "scanner", "qr", "txns", "txn"]);
    if (!handled.has(cmd)) return;

    const isDM = !message.guild;
    const scopeGuildId = message.guild?.id || "dm";

    if (!isDM && !skipSuiteLock && botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

    if (isDM && ["partner", "partnership", "partners", "collab", "collaborate", "paysetup"].includes(cmd)) {
      return message.reply(`ℹ️ \`${prefix}${cmd}\` runs inside a server! In DMs you can use \`${prefix}upi\`, \`${prefix}scanner\`, \`${prefix}pay <₹ amount> [note]\`, and \`${prefix}txns\`.`);
    }

    // ── 1) %partner / %partnership ────────────────────────────────────────
    if (cmd === "partner" || cmd === "partnership" || cmd === "partners") {
      const sub = (args[1] || "help").toLowerCase();

      if (sub === "setup") {
        if (!canManage(message.member, message.author.id, message.guild.id)) {
          return message.reply("🔒 Only **Admins** or **Manage Server** staff can configure Partnerships.");
        }
        const isForce = args.some((a) => /^(force|--force|reset)$/i.test(a));
        const existing = getPartnerCfg(message.guild.id);
        if (existing.partners_channel_id && message.guild.channels.cache.has(existing.partners_channel_id) && !isForce) {
          return message.reply(
            `✅ **Partnerships are already set up!** *(Persists across restarts)*\n` +
              `🤝 Partners Channel: <#${existing.partners_channel_id}>\n` +
              `📋 Review Channel: ${existing.review_channel_id ? `<#${existing.review_channel_id}>` : "Not set"}\n` +
              `*(Add \`force\` to overwrite: \`${prefix}partner setup #partners #review [@Role] force\`)*`,
          );
        }
        const mentionedChs = Array.from(message.mentions.channels.values());
        const partnersCh = mentionedChs[0] || message.channel;
        const reviewCh = mentionedChs[1] || mentionedChs[0] || message.channel;
        const role = message.mentions.roles.first();
        savePartnerCfgField(message.guild.id, {
          partners_channel_id: partnersCh.id,
          review_channel_id: reviewCh.id,
          manager_role_id: role?.id || existing.manager_role_id || "",
        });
        return message.reply(
          `✅ **Server Partnership System Configured!** *(Saved permanently)*\n` +
            `🤝 Approved Partner Ads Channel: ${partnersCh}\n` +
            `📋 Staff Review Channel: ${reviewCh}\n` +
            `${role ? `🛡️ Partner Manager Role: ${role}\n` : ""}` +
            `Next: run \`${prefix}partner panel\` to post an interactive **Apply for Partnership** button!`,
        );
      }

      if (sub === "ad") {
        const text = raw.split(/\s+/).slice(2).join(" ").trim();
        if (!text) {
          const cur = getPartnerCfg(message.guild.id).server_ad;
          return message.reply(
            cur
              ? `📢 **Saved Server Partnership Ad:**\n\`\`\`\n${cur}\n\`\`\``
              : `Usage: \`${prefix}partner ad <your server ad text + invite link>\``,
          );
        }
        if (!canManage(message.member, message.author.id, message.guild.id)) {
          return message.reply("🔒 Only Admins or Partner Managers can update the server ad.");
        }
        savePartnerCfgField(message.guild.id, { server_ad: text.slice(0, 1500) });
        return message.reply("✅ Saved your server's Partnership Ad! View/copy it anytime with `%partner ad`.");
      }

      if (sub === "panel") {
        if (!canManage(message.member, message.author.id, message.guild.id)) {
          return message.reply("🔒 Only Admins or Partner Managers can post the Partnership Panel.");
        }
        const embed = new EmbedBuilder()
          .setColor(THEME.CRIMSON)
          .setAuthor({ name: `🤝 ${message.guild.name} • Partnerships & Collaborations`, iconURL: message.guild.iconURL?.() })
          .setTitle("🔴🔵 Partner With Us or Post a Collaboration!")
          .setDescription(
            `${THEME.DIVIDER}\n` +
              "Want to **partner your Discord server** with ours, sponsor a promotion, or **collaborate with members** (dev, gaming, YouTube, art, esports)?\n\n" +
              "• Click **🤝 Apply for Server Partnership** to submit your server ad for fast review\n" +
              "• Click **🚀 Post Member Collab** to pitch a project or find teammates\n" +
              "• Click **💳 Payment Methods / Sponsor** to view UPI QR, PayPal & Card checkout",
          )
          .setFooter({ text: "🌙 Hinata Midnight Partnership Hub" })
          .setTimestamp();
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("prt_open_apply").setLabel("Apply for Server Partnership").setEmoji("🤝").setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId("clb_open_post").setLabel("Post Member Collab").setEmoji("🚀").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId("pay_open_methods").setLabel("Sponsor / Pay").setEmoji("💳").setStyle(ButtonStyle.Secondary),
        );
        return message.channel.send({ embeds: [embed], components: [row] });
      }

      if (sub === "list") {
        const rows = pdb
          .prepare("SELECT * FROM partner_apps WHERE guild_id = ? AND status = 'approved' ORDER BY id DESC LIMIT 15")
          .all(message.guild.id);
        if (!rows.length) {
          return message.reply(`🤝 No approved partner servers yet! Post a panel with \`${prefix}partner panel\` or apply with \`${prefix}partner apply\`.`);
        }
        const desc = rows
          .map((r) => `**#${r.id} ${r.server_name}** *(${r.tier}${r.member_count ? ` · ${r.member_count} members` : ""})* — ${r.invite_url}`)
          .join("\n");
        const embed = new EmbedBuilder()
          .setColor(THEME.SAPPHIRE)
          .setTitle(`🤝 ${message.guild.name} — Partner Server Directory (${rows.length})`)
          .setDescription(`${THEME.DIVIDER}\n${desc.slice(0, 3800)}`)
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      if (sub === "lb") {
        const rows = pdb
          .prepare(
            `SELECT reviewed_by, COUNT(*) AS cnt FROM partner_apps
             WHERE guild_id = ? AND status = 'approved' AND reviewed_by != ''
             GROUP BY reviewed_by ORDER BY cnt DESC LIMIT 10`,
          )
          .all(message.guild.id);
        if (!rows.length) return message.reply("🏆 No partner manager approvals recorded yet!");
        const desc = rows.map((r, i) => `**#${i + 1}** <@${r.reviewed_by}> — **${r.cnt}** partnership(s) approved`).join("\n");
        return message.reply({
          embeds: [new EmbedBuilder().setColor(THEME.GOLD).setTitle("🏆 Partner Manager Leaderboard").setDescription(desc)],
        });
      }

      if (sub === "apply") {
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("prt_open_apply").setLabel("Open Partnership Form").setEmoji("🤝").setStyle(ButtonStyle.Primary),
        );
        return message.reply({ content: "🤝 Click below to submit your **Server Partnership Application**:", components: [row] });
      }

      const cfg = getPartnerCfg(message.guild.id);
      return message.reply(
        `🤝 **Partnership Commands:**\n` +
          `• \`${prefix}partner setup #partners #review [@ManagerRole]\` — Configure channels (persists across restarts)\n` +
          `• \`${prefix}partner panel\` — Post interactive Partnership + Collab + Sponsor panel\n` +
          `• \`${prefix}partner apply\` — Submit a server partnership application\n` +
          `• \`${prefix}partner ad [text]\` — Set or view your server's partnership ad\n` +
          `• \`${prefix}partner list\` · \`${prefix}partner lb\`\n` +
          `📺 Status: Partners=${cfg.partners_channel_id ? `<#${cfg.partners_channel_id}>` : "Not set"} · Review=${cfg.review_channel_id ? `<#${cfg.review_channel_id}>` : "Not set"}`,
      );
    }

    // ── 2) %collab / %collaborate ─────────────────────────────────────────
    if (cmd === "collab" || cmd === "collaborate") {
      const sub = (args[1] || "").toLowerCase();

      if (sub === "setup") {
        if (!canManage(message.member, message.author.id, message.guild.id)) {
          return message.reply("🔒 Only Admins or Partner Managers can configure the Collaboration channel.");
        }
        const ch = message.mentions.channels.first() || message.channel;
        savePartnerCfgField(message.guild.id, { collab_channel_id: ch.id });
        return message.reply(`✅ **Member Collaborations channel set to ${ch}!** *(Saved across restarts)*`);
      }

      if (sub === "list") {
        const rows = pdb
          .prepare("SELECT * FROM collabs WHERE guild_id = ? AND status = 'open' ORDER BY id DESC LIMIT 12")
          .all(message.guild.id);
        if (!rows.length) return message.reply(`🚀 No open collaborations yet! Post one with \`${prefix}collab post\`.`);
        const desc = rows
          .map((r) => `**#${r.id} ${r.title}** *(${r.category} · ${r.budget})* — by <@${r.creator_id}> · 👥 ${r.applicants_count} interested`)
          .join("\n");
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(THEME.SAPPHIRE)
              .setTitle(`🚀 Open Member Collaborations (${rows.length})`)
              .setDescription(`${THEME.DIVIDER}\n${desc}`),
          ],
        });
      }

      if (sub === "close") {
        const id = parseInt(args[2], 10);
        const row = pdb.prepare("SELECT * FROM collabs WHERE id = ? AND guild_id = ?").get(id, message.guild.id);
        if (!row) return message.reply("❌ Collaboration ID not found.");
        if (row.creator_id !== message.author.id && !canManage(message.member, message.author.id, message.guild.id)) {
          return message.reply("🔒 Only the collab creator or an Admin can close this listing.");
        }
        pdb.prepare("UPDATE collabs SET status = 'closed' WHERE id = ?").run(id);
        return message.reply(`✅ Closed Collaboration **#${id}** (*${row.title}*).`);
      }

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("clb_open_post").setLabel("Create Collaboration Post").setEmoji("🚀").setStyle(ButtonStyle.Success),
      );
      return message.reply({
        content: `🚀 Click below to post a **Member Collaboration** *(Dev, Gaming, YouTube, Art, Paid Freelance)* — or run \`${prefix}collab list\` / \`${prefix}collab setup #channel\`.`,
        components: [row],
      });
    }

    // ── 3) %paysetup — Configure UPI / PayPal / Debit-Credit Card Link / QR / Logs ──
    if (cmd === "paysetup") {
      if (!canManage(message.member, message.author.id, message.guild.id)) {
        return message.reply("🔒 Only **Admins** or **Server Owners** can configure payment methods.");
      }
      const sub = (args[1] || "status").toLowerCase();

      if (sub === "upi") {
        const upiId = (args[2] || "").trim();
        const upiName = args.slice(3).join(" ").trim() || message.guild.name;
        if (!/^[\w.-]{2,}@[a-zA-Z0-9]{2,}$/.test(upiId)) {
          return message.reply(`Usage: \`${prefix}paysetup upi yourname@okaxis Display Name\` *(auto-generates scannable UPI QR PNGs!)*`);
        }
        savePayCfgField(message.guild.id, { upi_id: upiId, upi_name: upiName.slice(0, 40) });
        return message.reply(`✅ **UPI Configured!** (\`${upiId}\` · *${upiName}*) — Scannable QR codes will now be generated automatically on every \`${prefix}pay\` / \`${prefix}invoice\`!`);
      }

      if (sub === "paypal") {
        const handle = (args[2] || "").trim();
        if (!handle) return message.reply(`Usage: \`${prefix}paysetup paypal yourhandle\` *(or \`https://www.paypal.me/yourhandle\`)*`);
        savePayCfgField(message.guild.id, { paypal_handle: handle.slice(0, 120) });
        return message.reply(`✅ **PayPal Configured!** (\`${handle}\`) — Instant 1-click PayPal buttons are now active.`);
      }

      if (sub === "card" || sub === "stripe" || sub === "razorpay") {
        const url = (args[2] || "").trim();
        if (!isSafeHttpsUrl(url)) {
          return message.reply(
            `🔒 **Secure Debit / Credit Card Setup:**\n` +
              `Pass your official HTTPS hosted checkout link (e.g. **Razorpay.me**, **Stripe Payment Link**, **Cashfree**, or **BuyMeACoffee**):\n` +
              `\`${prefix}paysetup card https://razorpay.me/@yourhandle\`\n` +
              `*(For PCI-DSS security, raw card numbers & CVVs are NEVER collected in Discord chat.)*`,
          );
        }
        savePayCfgField(message.guild.id, { card_checkout_url: url });
        return message.reply(`✅ **Debit / Credit Card Checkout Configured!** Members can now pay safely via 3D-Secure hosted checkout.`);
      }

      if (sub === "qr") {
        const att = message.attachments.find((a) => (a.contentType || "").startsWith("image/"));
        const url = att?.url || (args[2] || "").trim();
        if (!isSafeHttpsUrl(url)) {
          return message.reply(`Usage: Attach a QR image with \`${prefix}paysetup qr\` or pass an HTTPS image URL.`);
        }
        savePayCfgField(message.guild.id, { custom_qr_url: url });
        return message.reply("✅ **Custom Payment QR Image saved!**");
      }

      if (sub === "log" || sub === "logs") {
        const ch = message.mentions.channels.first() || message.channel;
        savePayCfgField(message.guild.id, { log_channel_id: ch.id });
        return message.reply(`✅ **Payment Proof Verification Logs set to ${ch}!** Staff will get Approve / Reject buttons here whenever someone submits a UTR / Transaction ID.`);
      }

      const cfg = getPayCfg(message.guild.id);
      return message.reply(
        `💳 **Payment Configuration (${message.guild.name})** *(Saved across restarts)*\n` +
          `• 📱 **UPI (+ Auto QR):** ${cfg.upi_id ? `\`${cfg.upi_id}\` *(${cfg.upi_name})*` : "Not set"}\n` +
          `• 🅿️ **PayPal:** ${cfg.paypal_handle ? `\`${cfg.paypal_handle}\`` : "Not set"}\n` +
          `• 💳 **Debit/Credit Card Link:** ${cfg.card_checkout_url ? "Configured ✅" : "Not set"}\n` +
          `• 🖼️ **Custom QR:** ${cfg.custom_qr_url ? "Configured ✅" : "Auto-generated from UPI"}\n` +
          `• 📋 **Proof Verification Logs:** ${cfg.log_channel_id ? `<#${cfg.log_channel_id}>` : "Not set"}\n\n` +
          `**Setup Commands:** \`${prefix}paysetup upi <id> <name>\` · \`${prefix}paysetup paypal <handle>\` · \`${prefix}paysetup card <https-link>\` · \`${prefix}paysetup log #channel\``,
      );
    }

    // ── 4) %pay / %upi / %scanner / %qr / %invoice — Scannable ₹ INR UPI QR & Multi-Method Invoice ──
    if (cmd === "pay" || cmd === "upi" || cmd === "scanner" || cmd === "qr" || cmd === "invoice") {
      const mentionedUser = message.mentions.users.first();
      const payer = cmd === "invoice" && mentionedUser ? mentionedUser : message.author;
      const cleanTokens = args.slice(1).filter((t) => !/^<@!?\d+>$/.test(t));

      let amount = 0;
      let currency = "INR";
      let noteStartIdx = 0;

      if (cleanTokens[0] && /^₹?\d+(\.\d{1,2})?$/.test(cleanTokens[0])) {
        amount = parseFloat(cleanTokens[0].replace(/^₹/, ""));
        noteStartIdx = 1;
        if (cleanTokens[1] && /^(INR|USD|EUR|GBP|CAD|AUD|RS|RUPEE|RUPEES)$/i.test(cleanTokens[1])) {
          const c = cleanTokens[1].toUpperCase();
          currency = ["RS", "RUPEE", "RUPEES"].includes(c) ? "INR" : c;
          noteStartIdx = 2;
        }
      }
      const itemNote = cleanTokens.slice(noteStartIdx).join(" ").trim() || "Bot Owner / Server Transaction";
      const txnCode = makeTxnCode();
      const now = Date.now();

      const card = await buildPaymentCard({
        guild: message.guild,
        scopeGuildId,
        txnCode,
        amount,
        currency,
        itemNote,
        payerUser: payer,
        preferStaticOwnerQr: cmd === "scanner" || cmd === "qr" || amount === 0,
      });
      if (card.error) return message.reply(card.error);

      pdb
        .prepare(
          `INSERT INTO transactions (txn_code, guild_id, payer_id, payer_tag, created_by_id, amount, currency, item_note, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        )
        .run(txnCode, scopeGuildId, payer.id, payer.username, message.author.id, amount, currency, itemNote.slice(0, 200), now, now);

      return message.reply({
        content: payer.id !== message.author.id ? `${payer}, a ₹ INR payment invoice has been created for you:` : undefined,
        ...card,
        allowedMentions: { users: [payer.id], parse: [] },
      });
    }

    // ── 5) %txns / %txn <CODE> — Transaction Receipts & History ───────────
    if (cmd === "txns" || cmd === "txn") {
      const codeArg = (args[1] || "").trim().toUpperCase();
      if (codeArg) {
        const t = pdb.prepare("SELECT * FROM transactions WHERE txn_code = ? AND guild_id = ?").get(codeArg, scopeGuildId);
        if (!t) return message.reply(`❌ Transaction \`${codeArg}\` not found.`);
        const statusBadge = t.status === "paid" ? "✅ PAID" : t.status === "rejected" ? "❌ REJECTED" : t.status === "submitted" ? "⏳ AWAITING STAFF CHECK" : "🕒 PENDING";
        const embed = new EmbedBuilder()
          .setColor(t.status === "paid" ? THEME.SUCCESS : t.status === "rejected" ? THEME.CRIMSON : THEME.GOLD)
          .setTitle(`🧾 Receipt \`${t.txn_code}\` — ${statusBadge}`)
          .setDescription(
            `${THEME.DIVIDER}\n` +
              `👤 **Payer:** <@${t.payer_id}>\n` +
              `💰 **Amount:** **${t.amount > 0 ? `${t.currency === "INR" ? "₹" : `${t.currency} `}${t.amount}` : "Custom"}**\n` +
              `📝 **For:** ${t.item_note}\n` +
              `💳 **Method:** ${t.method || "pending"}\n` +
              `🔢 **Proof / UTR:** \`${t.proof_ref || "Not submitted yet"}\``,
          )
          .setTimestamp(t.updated_at);
        return message.reply({ embeds: [embed] });
      }

      const isStaff = !isDM && canManage(message.member, message.author.id, message.guild.id);
      const rows = isStaff
        ? pdb.prepare("SELECT * FROM transactions WHERE guild_id = ? ORDER BY created_at DESC LIMIT 12").all(scopeGuildId)
        : pdb.prepare("SELECT * FROM transactions WHERE guild_id = ? AND payer_id = ? ORDER BY created_at DESC LIMIT 12").all(scopeGuildId, message.author.id);

      if (!rows.length) return message.reply(`🧾 No transactions recorded yet! Start one with \`${prefix}pay <₹ amount> <note>\` or \`${prefix}scanner\`.`);
      const desc = rows
        .map((r) => {
          const ico = r.status === "paid" ? "✅" : r.status === "rejected" ? "❌" : r.status === "submitted" ? "⏳" : "🕒";
          return `${ico} **\`${r.txn_code}\`** · <@${r.payer_id}> · **${r.currency === "INR" ? "₹" : `${r.currency} `}${r.amount}** — *${r.item_note.slice(0, 40)}*`;
        })
        .join("\n");
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(THEME.SAPPHIRE)
            .setTitle(`🧾 ${isStaff ? "Recent Server Transactions" : "Your Transactions"} (${rows.length})`)
            .setDescription(`${THEME.DIVIDER}\n${desc}`)
            .setFooter({ text: `Inspect details: ${prefix}txn <TXN-CODE>` }),
        ],
      });
    }
  });

  // ── Interactive Modals & Buttons ─────────────────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.guildId && typeof shouldSkipGuild === "function" && shouldSkipGuild(interaction.guildId)) return;
    const scopeGuildId = interaction.guildId || "dm";

    try {
      // 1) MODAL SUBMIT: Server Partnership Application
      if (interaction.isModalSubmit() && interaction.customId === "prt_apply_modal") {
        const serverName = interaction.fields.getTextInputValue("prt_name").trim();
        const inviteUrl = interaction.fields.getTextInputValue("prt_invite").trim();
        const memberCount = interaction.fields.getTextInputValue("prt_members").trim();
        const tier = interaction.fields.getTextInputValue("prt_tier").trim() || "Free Exchange";
        const adText = interaction.fields.getTextInputValue("prt_ad").trim();

        const info = pdb
          .prepare(
            `INSERT INTO partner_apps (guild_id, applicant_id, applicant_tag, server_name, invite_url, member_count, tier, ad_text, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
          )
          .run(interaction.guild.id, interaction.user.id, interaction.user.username, serverName, inviteUrl, memberCount, tier, adText, Date.now());
        const appId = Number(info.lastInsertRowid);

        const cfg = getPartnerCfg(interaction.guild.id);
        const reviewCh = cfg.review_channel_id
          ? await client.channels.fetch(cfg.review_channel_id).catch(() => interaction.channel)
          : interaction.channel;

        const reviewEmbed = new EmbedBuilder()
          .setColor(THEME.GOLD)
          .setTitle(`🤝 New Partnership Application #${appId}`)
          .setDescription(
            `${THEME.DIVIDER}\n` +
              `🏠 **Server:** ${serverName}\n` +
              `👤 **Applicant:** ${interaction.user} (\`${interaction.user.id}\`)\n` +
              `👥 **Members:** ${memberCount || "N/A"} · 🏷️ **Tier:** ${tier}\n` +
              `🔗 **Invite:** ${inviteUrl}\n\n` +
              `**Server Ad Preview:**\n${adText.slice(0, 1500)}`,
          )
          .setTimestamp();
        const reviewRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`prt_approve_${appId}`).setLabel("Approve & Post Ad").setEmoji("✅").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`prt_decline_${appId}`).setLabel("Decline").setEmoji("❌").setStyle(ButtonStyle.Danger),
        );

        await reviewCh.send({
          content: cfg.manager_role_id ? `<@&${cfg.manager_role_id}> New partnership request!` : undefined,
          embeds: [reviewEmbed],
          components: [reviewRow],
        });

        return interaction.reply({
          content: `✅ Your **Server Partnership Application (#${appId})** was submitted for staff review!`,
          flags: 64,
        });
      }

      // 2) MODAL SUBMIT: Member Collaboration Listing
      if (interaction.isModalSubmit() && interaction.customId === "clb_post_modal") {
        const title = interaction.fields.getTextInputValue("clb_title").trim();
        const category = interaction.fields.getTextInputValue("clb_cat").trim() || "General";
        const budget = interaction.fields.getTextInputValue("clb_budget").trim() || "Free / Collab";
        const details = interaction.fields.getTextInputValue("clb_details").trim();

        const info = pdb
          .prepare(
            `INSERT INTO collabs (guild_id, creator_id, creator_tag, title, category, budget, details, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
          )
          .run(interaction.guild.id, interaction.user.id, interaction.user.username, title, category, budget, details, Date.now());
        const collabId = Number(info.lastInsertRowid);

        const cfg = getPartnerCfg(interaction.guild.id);
        const targetCh = cfg.collab_channel_id
          ? await client.channels.fetch(cfg.collab_channel_id).catch(() => interaction.channel)
          : interaction.channel;

        const embed = new EmbedBuilder()
          .setColor(THEME.SAPPHIRE)
          .setAuthor({ name: `🚀 Collaboration #${collabId} • ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL?.() })
          .setTitle(title)
          .setDescription(
            `${THEME.DIVIDER}\n` +
              `🏷️ **Category:** ${category} · 💰 **Budget / Split:** ${budget}\n` +
              `👤 **Posted by:** ${interaction.user}\n\n` +
              `${details.slice(0, 1800)}`,
          )
          .setFooter({ text: `Collab #${collabId} • Click Interested below to connect!` })
          .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`clb_join_${collabId}`).setLabel("Interested / Collaborate").setEmoji("🤝").setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId(`clb_close_${collabId}`).setLabel("Close Listing").setEmoji("🔒").setStyle(ButtonStyle.Secondary),
        );

        const sent = await targetCh.send({ embeds: [embed], components: [row] });
        return interaction.reply({
          content: `🚀 Posted **Collaboration #${collabId}** in ${targetCh}! ([Jump](${sent.url}))`,
          flags: 64,
        });
      }

      // 3) MODAL SUBMIT: Payment Proof (UTR / Transaction ID)
      if (interaction.isModalSubmit() && interaction.customId.startsWith("pay_proof_modal_")) {
        const txnCode = interaction.customId.replace("pay_proof_modal_", "");
        const method = interaction.fields.getTextInputValue("pay_method").trim();
        const proofRef = interaction.fields.getTextInputValue("pay_ref").trim();
        const notes = interaction.fields.getTextInputValue("pay_notes").trim();

        const t = pdb.prepare("SELECT * FROM transactions WHERE txn_code = ?").get(txnCode);
        if (!t) return interaction.reply({ content: "❌ Invoice not found.", flags: 64 });

        pdb
          .prepare("UPDATE transactions SET method = ?, proof_ref = ?, status = 'submitted', updated_at = ? WHERE txn_code = ?")
          .run(method.slice(0, 40), proofRef.slice(0, 120), Date.now(), txnCode);

        const cfg = getPayCfg(scopeGuildId);
        const logCh =
          interaction.guild && cfg.log_channel_id
            ? await client.channels.fetch(cfg.log_channel_id).catch(() => interaction.channel)
            : interaction.channel;

        const verifyEmbed = new EmbedBuilder()
          .setColor(THEME.GOLD)
          .setTitle(`📸 Payment Proof Submitted — \`${txnCode}\``)
          .setDescription(
            `${THEME.DIVIDER}\n` +
              `👤 **Payer:** ${interaction.user} (\`${interaction.user.id}\`)\n` +
              `💰 **Amount:** **${t.currency === "INR" ? "₹" : `${t.currency} `}${t.amount}** · 📝 **Item:** ${t.item_note}\n` +
              `💳 **Method Used:** ${method}\n` +
              `🔢 **UTR / Transaction Ref:** \`${proofRef}\`\n` +
              (notes ? `💬 **Notes:** ${notes}` : ""),
          )
          .setTimestamp();

        const verifyRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`pay_approve_${txnCode}`).setLabel("Approve & Mark Paid").setEmoji("✅").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`pay_reject_${txnCode}`).setLabel("Reject").setEmoji("❌").setStyle(ButtonStyle.Danger),
        );

        if (logCh) await logCh.send({ embeds: [verifyEmbed], components: interaction.guild ? [verifyRow] : [] }).catch(() => {});
        return interaction.reply({
          content: `✅ Proof submitted for **\`${txnCode}\`**! UTR/Ref \`${proofRef}\` recorded for verification.`,
          flags: 64,
        });
      }

      if (!interaction.isButton()) return;
      const id = interaction.customId;

      // Open Partnership Application Modal
      if (id === "prt_open_apply") {
        const modal = new ModalBuilder().setCustomId("prt_apply_modal").setTitle("🤝 Server Partnership Application");
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("prt_name").setLabel("Your Server Name").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(80)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("prt_invite").setLabel("Permanent Discord Invite Link").setPlaceholder("https://discord.gg/...").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(120)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("prt_members").setLabel("Member Count").setPlaceholder("e.g. 500+").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(20)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("prt_tier").setLabel("Type (Free Exchange / Paid Sponsor)").setValue("Free Exchange").setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(40)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("prt_ad").setLabel("Server Ad Description").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1200)),
        );
        return interaction.showModal(modal);
      }

      // Open Member Collab Modal
      if (id === "clb_open_post") {
        const modal = new ModalBuilder().setCustomId("clb_post_modal").setTitle("🚀 Post a Member Collaboration");
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("clb_title").setLabel("Collaboration Title").setPlaceholder("e.g. Looking for Video Editor / Bot Dev / Squad").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(90)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("clb_cat").setLabel("Category (Dev / Content / Gaming / Art)").setPlaceholder("Dev / Gaming / YouTube").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(40)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("clb_budget").setLabel("Budget or Split (e.g. Free, ₹500, $20, 50/50)").setValue("Free / Collab").setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(40)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("clb_details").setLabel("Details & How to Connect").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1200)),
        );
        return interaction.showModal(modal);
      }

      // Staff Approve / Decline Server Partnership
      if (id.startsWith("prt_approve_") || id.startsWith("prt_decline_")) {
        if (!canManage(interaction.member, interaction.user.id, interaction.guild.id)) {
          return interaction.reply({ content: "🔒 Only Admins or Partner Managers can review applications.", flags: 64 });
        }
        const appId = parseInt(id.split("_")[2], 10);
        const app = pdb.prepare("SELECT * FROM partner_apps WHERE id = ? AND guild_id = ?").get(appId, interaction.guild.id);
        if (!app || app.status !== "pending") {
          return interaction.reply({ content: "ℹ️ This application was already reviewed.", flags: 64 });
        }

        const approved = id.startsWith("prt_approve_");
        pdb.prepare("UPDATE partner_apps SET status = ?, reviewed_by = ? WHERE id = ?").run(
          approved ? "approved" : "declined",
          interaction.user.id,
          appId,
        );

        if (approved) {
          const cfg = getPartnerCfg(interaction.guild.id);
          const pCh = cfg.partners_channel_id
            ? await client.channels.fetch(cfg.partners_channel_id).catch(() => null)
            : null;
          if (pCh && pCh.isTextBased()) {
            const adEmbed = new EmbedBuilder()
              .setColor(THEME.CRIMSON)
              .setTitle(`🤝 Partner Server: ${app.server_name}`)
              .setDescription(`${THEME.DIVIDER}\n${app.ad_text}\n\n🔗 **Join Here:** ${app.invite_url}`)
              .setFooter({ text: `Partner #${appId} • Rep: ${app.applicant_tag} • Approved by ${interaction.user.username}` })
              .setTimestamp();
            await pCh.send({ content: app.invite_url, embeds: [adEmbed] }).catch(() => {});
          }
        }

        const doneRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`prt_done_${appId}`)
            .setLabel(approved ? `Approved by ${interaction.user.username}` : `Declined by ${interaction.user.username}`)
            .setEmoji(approved ? "✅" : "❌")
            .setStyle(approved ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setDisabled(true),
        );
        await interaction.update({ components: [doneRow] });
        client.users.fetch(app.applicant_id).then((u) =>
          u.send(
            approved
              ? `✅ Your partnership for **${app.server_name}** in **${interaction.guild.name}** was **APPROVED** and posted!`
              : `❌ Your partnership application for **${app.server_name}** in **${interaction.guild.name}** was declined.`,
          ).catch(() => {}),
        ).catch(() => {});
        return;
      }

      // Collab Interested / Close Buttons
      if (id.startsWith("clb_join_")) {
        const collabId = parseInt(id.replace("clb_join_", ""), 10);
        const row = pdb.prepare("SELECT * FROM collabs WHERE id = ?").get(collabId);
        if (!row || row.status !== "open") return interaction.reply({ content: "ℹ️ This collaboration is closed.", flags: 64 });
        if (row.creator_id === interaction.user.id) return interaction.reply({ content: "ℹ️ This is your own collaboration listing!", flags: 64 });

        pdb.prepare("UPDATE collabs SET applicants_count = applicants_count + 1 WHERE id = ?").run(collabId);
        client.users
          .fetch(row.creator_id)
          .then((creator) =>
            creator.send(
              `🤝 **New Collaboration Interest!**\n**${interaction.user.username}** (<@${interaction.user.id}>) wants to collaborate on **#${collabId}: ${row.title}** in **${interaction.guild.name}**!`,
            ).catch(() => {}),
          )
          .catch(() => {});
        return interaction.reply({
          content: `✅ Notified <@${row.creator_id}> that you're interested in **#${collabId}: ${row.title}**! You can also DM them directly.`,
          flags: 64,
        });
      }

      if (id.startsWith("clb_close_")) {
        const collabId = parseInt(id.replace("clb_close_", ""), 10);
        const row = pdb.prepare("SELECT * FROM collabs WHERE id = ?").get(collabId);
        if (!row) return interaction.reply({ content: "❌ Collab not found.", flags: 64 });
        if (row.creator_id !== interaction.user.id && !canManage(interaction.member, interaction.user.id, interaction.guild.id)) {
          return interaction.reply({ content: "🔒 Only the collab creator or an Admin can close this.", flags: 64 });
        }
        pdb.prepare("UPDATE collabs SET status = 'closed' WHERE id = ?").run(collabId);
        const disabled = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`clb_closed_${collabId}`).setLabel("Collaboration Closed").setEmoji("🔒").setStyle(ButtonStyle.Secondary).setDisabled(true),
        );
        return interaction.update({ components: [disabled] });
      }

      // Open Payment Methods from Panel
      if (id === "pay_open_methods") {
        await interaction.deferReply({ flags: 64 });
        const txnCode = makeTxnCode();
        const card = await buildPaymentCard({
          guild: interaction.guild,
          txnCode,
          amount: 0,
          currency: "INR",
          itemNote: "Sponsored Partnership / Support",
          payerUser: interaction.user,
        });
        if (card.error) return interaction.editReply(card.error);
        const now = Date.now();
        pdb
          .prepare(
            `INSERT INTO transactions (txn_code, guild_id, payer_id, payer_tag, created_by_id, amount, currency, item_note, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 0, 'INR', 'Sponsored Partnership / Support', 'pending', ?, ?)`,
          )
          .run(txnCode, interaction.guild.id, interaction.user.id, interaction.user.username, interaction.user.id, now, now);
        return interaction.editReply(card);
      }

      // Copyable UPI ID
      if (id.startsWith("pay_copyupi_")) {
        const cfg = getPayCfg(scopeGuildId);
        return interaction.reply({
          content: `📱 **UPI ID — ${cfg.upi_name} (tap to copy):**\n\`\`\`\n${cfg.upi_id}\n\`\`\``,
          flags: 64,
        });
      }

      // Show Owner's exact GPay Static Scanner Card
      if (id.startsWith("pay_ownerqr_")) {
        if (!OWNER_QR_BUFFER) {
          return interaction.reply({ content: `📱 UPI ID: \`${DEFAULT_OWNER_PAY.upi_id}\``, flags: 64 });
        }
        return interaction.reply({
          content: `📷 **${DEFAULT_OWNER_PAY.upi_name} — Official UPI Scanner** (\`${DEFAULT_OWNER_PAY.upi_id}\`)`,
          files: [new AttachmentBuilder(OWNER_QR_BUFFER, { name: "owner-upi-scanner.jpg" })],
          flags: 64,
        });
      }

      // Submit Payment Proof Modal
      if (id.startsWith("pay_proof_")) {
        const txnCode = id.replace("pay_proof_", "");
        const modal = new ModalBuilder().setCustomId(`pay_proof_modal_${txnCode}`).setTitle(`📸 Proof for ${txnCode}`);
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("pay_method").setLabel("Payment Method (UPI / PayPal / Card)").setPlaceholder("UPI / PayPal / Debit Card / Credit Card").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(40)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("pay_ref").setLabel("UTR / Transaction Reference ID").setPlaceholder("e.g. 431298471209 or PayPal Txn ID").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("pay_notes").setLabel("Optional Notes / Screenshot Link").setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(200)),
        );
        return interaction.showModal(modal);
      }

      // Staff Approve / Reject Payment Proof
      if (id.startsWith("pay_approve_") || id.startsWith("pay_reject_")) {
        if (!canManage(interaction.member, interaction.user.id, interaction.guild.id)) {
          return interaction.reply({ content: "🔒 Only Admins or Staff can approve/reject payments.", flags: 64 });
        }
        const approved = id.startsWith("pay_approve_");
        const txnCode = id.replace(/^pay_(approve|reject)_/, "");
        const t = pdb.prepare("SELECT * FROM transactions WHERE txn_code = ? AND guild_id = ?").get(txnCode, interaction.guild.id);
        if (!t) return interaction.reply({ content: "❌ Transaction not found.", flags: 64 });

        pdb
          .prepare("UPDATE transactions SET status = ?, reviewed_by = ?, updated_at = ? WHERE txn_code = ?")
          .run(approved ? "paid" : "rejected", interaction.user.id, Date.now(), txnCode);

        const doneRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`pay_done_${txnCode}`)
            .setLabel(approved ? `PAID • Verified by ${interaction.user.username}` : `Rejected by ${interaction.user.username}`)
            .setEmoji(approved ? "✅" : "❌")
            .setStyle(approved ? ButtonStyle.Success : ButtonStyle.Secondary)
            .setDisabled(true),
        );
        await interaction.update({ components: [doneRow] });
        client.users
          .fetch(t.payer_id)
          .then((u) =>
            u.send(
              approved
                ? `✅ **Payment Verified!** Your invoice **\`${txnCode}\`** (${t.currency} ${t.amount} — *${t.item_note}*) in **${interaction.guild.name}** has been marked **PAID**!`
                : `❌ Your payment proof for **\`${txnCode}\`** in **${interaction.guild.name}** was rejected. Please contact server staff.`,
            ).catch(() => {}),
          )
          .catch(() => {});
      }
    } catch (err) {
      if (err?.code === 10062 || err?.code === 40060) return;
      console.error("[PartnerPayments] Interaction error:", err.message);
    }
  });

  function shutdown() {
    try {
      pdb.close();
    } catch { }
  }

  return {
    db: pdb,
    getPartnerCfg,
    getPayCfg,
    shutdown,
  };
}

module.exports = {
  initPartnerPaymentsModule,
};
