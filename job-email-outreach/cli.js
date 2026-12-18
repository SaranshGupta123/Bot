#!/usr/bin/env node
"use strict";

const { crawlCompanyEmails } = require("./crawler");
const {
  generateTailoredJobEmail,
  sendJobApplicationEmail,
  wasAlreadySent,
  DEFAULT_RESUME_PATH,
} = require("./mailer");

async function main() {
  const args = process.argv.slice(2);
  const mode = (args[0] || "").toLowerCase();
  if (!["scan", "send"].includes(mode) || args.length < 2) {
    console.log("Usage:");
    console.log('  node cli.js scan https://company1.com https://company2.com [--role "Full-Stack Engineer"]');
    console.log('  node cli.js send https://company1.com https://company2.com [--role "Full-Stack Engineer"] [--force]');
    process.exit(1);
  }

  let roleHint = "Full-Stack / Frontend Engineer";
  let force = false;
  const urls = [];

  for (let i = 1; i < args.length; i++) {
    if (args[i] === "--role" && args[i + 1]) {
      roleHint = args[++i];
    } else if (args[i] === "--force") {
      force = true;
    } else if (!args[i].startsWith("--")) {
      urls.push(args[i]);
    }
  }

  console.log(`📄 Resume PDF: ${DEFAULT_RESUME_PATH}`);
  for (const rawUrl of urls) {
    try {
      console.log(`\n🔍 Scanning ${rawUrl}...`);
      const info = await crawlCompanyEmails(rawUrl);
      console.log(`🏢 Company: ${info.companyName} | Pages: ${info.pagesChecked} | Topics: ${info.detectedTopics.join(", ") || "General"}`);

      if (!info.emails.length) {
        console.log("⚠️ No company email found on that website.");
        continue;
      }

      console.log("📧 Found emails:", info.emails.map((e) => `${e.email} (${e.tag})`).join(", "));
      const topEmail = info.emails[0].email;
      const draft = await generateTailoredJobEmail(info, roleHint);

      console.log(`✉️ Target: ${topEmail} | Generator: ${draft.generator}`);
      console.log(`📌 Subject: ${draft.subject}`);

      if (mode === "scan") {
        console.log("--- DRAFT BODY ---");
        console.log(draft.text);
        console.log("------------------");
      } else {
        if (!force && wasAlreadySent(topEmail)) {
          console.log(`⏭️ Skipped ${topEmail} (already emailed previously; pass --force to resend).`);
          continue;
        }
        const res = await sendJobApplicationEmail({
          toEmail: topEmail,
          subject: draft.subject,
          text: draft.text,
          companyInfo: info,
          force,
        });
        console.log(res.ok ? `✅ Sent to ${topEmail} (MessageId: ${res.messageId})` : `⚠️ ${res.reason}`);
        await new Promise((r) => setTimeout(r, 3500));
      }
    } catch (err) {
      console.error(`❌ Error for ${rawUrl}:`, err.message);
    }
  }
}

main();
