// ============================================================================
// DUAL-BOT ROLE-BASED ATS RESUME, JOB PACK & IMAGE-TO-RESUME DISCORD MODULE
// Works on BOTH Rainfall#6277 & HinataCore#8076 (Servers + DMs)
// Commands:
//   %resume  <Role | Company/URL | JD>  (or attach a Job Post Screenshot!)
//   %jobpack <Role | Company/URL | JD>  (Resume PDF + Tailored Email + LinkedIn DM)
// ============================================================================

"use strict";

const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  AttachmentBuilder,
} = require("discord.js");
const { buildJobPack } = require("./resumeEngine");

const PREFIX = process.env.PREFIX || "%";

function sanitizeFilePart(str = "Role") {
  return (
    String(str)
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "Tailored"
  );
}

function attachResumeHandlers(client, workers, workerIdx) {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    const trimmed = message.content.trim();
    if (!trimmed.toLowerCase().startsWith(PREFIX)) return;

    const restRaw = trimmed.slice(PREFIX.length).trim();
    const firstSpace = restRaw.search(/\s/);
    const cmd = (firstSpace === -1 ? restRaw : restRaw.slice(0, firstSpace)).toLowerCase();
    const argStr = firstSpace === -1 ? "" : restRaw.slice(firstSpace + 1).trim();

    if (!["resume", "atsresume", "cv", "jobpack", "applymail"].includes(cmd)) return;

    const isDM = !message.guild;
    const primaryInGuild =
      !isDM && workerIdx > 0 && workers[0]?.ready && workers[0].client.guilds.cache.has(message.guild.id);
    if (primaryInGuild) return;

    const imgAtt = message.attachments.find((a) => (a.contentType || "").startsWith("image/"));

    if ((!argStr && !imgAtt) || argStr.toLowerCase() === "help") {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle("📄 ATS Resume, Job Mail & Image-to-Resume Builder")
        .setDescription(
          "Generates a **1-page ATS-friendly PDF**, **Tailored Job Email**, and **LinkedIn DM Pitch** from text, a company URL, OR an **attached Job Screenshot**!\n\n" +
            "**Examples:**\n" +
            `• \`${PREFIX}resume Frontend Engineer | Vercel | React, Next.js, TypeScript\`\n` +
            `• \`${PREFIX}jobpack AI Engineer | https://company.com\`\n` +
            `• Attach any job screenshot + type \`${PREFIX}jobpack\` (or \`${PREFIX}resume\`)`,
        )
        .setFooter({ text: "Works in Servers & DMs · Humanized & ATS-Safe" });
      return message.reply({ embeds: [helpEmbed] }).catch(() => {});
    }

    const parts = argStr ? argStr.split(/\s*\|\s*/) : [];
    const role = (parts[0] || "").trim();
    const companyOrUrl = (parts[1] || "").trim();
    const jdText = parts.slice(2).join(" ").trim();

    await message.channel.sendTyping().catch(() => {});
    try {
      const pack = await buildJobPack({
        role,
        companyOrUrl,
        jdText,
        imageUrl: imgAtt?.url || "",
      });

      const { tailored, pdfBuffer, toEmail, emailDraft, linkedinDm, extractedFromImage } = pack;
      const fileName = `Saransh-Gupta-${sanitizeFilePart(tailored.roleTitle)}-ATS.pdf`;
      const attachment = new AttachmentBuilder(pdfBuffer, { name: fileName });

      const matchedStr = tailored.ats.matched.slice(0, 12).join(", ") || "Core Full-Stack";
      const missingStr = tailored.ats.missing.length ? tailored.ats.missing.slice(0, 8).join(", ") : "None";

      const fields = [
        { name: "📊 ATS Score", value: `**${tailored.ats.score}%**`, inline: true },
        { name: "🎯 Track", value: `\`${tailored.track.toUpperCase()}\``, inline: true },
        ...(toEmail ? [{ name: "📧 Detected Email", value: `\`${toEmail}\``, inline: true }] : []),
        { name: "✅ Matched Keywords", value: matchedStr.slice(0, 1000) },
        { name: "ℹ️ Missing Keywords", value: missingStr.slice(0, 500) },
        { name: "💬 Humanized LinkedIn / HR DM", value: linkedinDm.slice(0, 1000) },
      ];

      if (cmd === "jobpack" || cmd === "applymail" || imgAtt) {
        fields.push({
          name: `✉️ Tailored Job Email (${emailDraft.subject.slice(0, 70)})`,
          value: `\`\`\`\n${emailDraft.text.slice(0, 950)}\n\`\`\``,
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle(
          `📄 ${tailored.roleTitle}${tailored.companyName ? ` @ ${tailored.companyName}` : ""}`,
        )
        .setDescription(
          (extractedFromImage ? "🖼️ *Extracted role & requirements from your attached image!*\n\n" : "") +
            `**Tailored Summary:**\n${tailored.summary}`,
        )
        .addFields(fields)
        .setFooter({ text: `${fileName} attached · Humanized & HR-Safe` })
        .setTimestamp();

      await message.reply({ embeds: [embed], files: [attachment] });
    } catch (err) {
      await message.reply(`❌ Could not build job pack: \`${err.message}\``).catch(() => {});
    }
  });
}

function startStandalone() {
  const tokens = Array.from(
    new Set(
      [process.env.DISCORD_TOKEN, process.env.DISCORD_TOKEN1]
        .map((t) => String(t || "").trim())
        .filter(Boolean),
    ),
  );
  if (!tokens.length) return;

  const workers = tokens.map((token, idx) => ({
    idx,
    token,
    ready: false,
    client: new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.MessageContent,
      ],
      partials: [Partials.Channel, Partials.Message],
      allowedMentions: { parse: [] },
    }),
  }));

  for (const w of workers) {
    w.client.once(Events.ClientReady, (c) => {
      w.ready = true;
      console.log(`📄 [Resume Bot #${w.idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | DMs ENABLED)`);
    });
    attachResumeHandlers(w.client, workers, w.idx);
    w.client.login(w.token).catch((err) => {
      console.error(`❌ [Resume Bot #${w.idx + 1}] Login failed:`, err.message);
    });
  }
}

module.exports = { startStandalone, attachResumeHandlers };
