"use strict";

const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

// Load SMTP credentials from /var/www/allinone/.env and AI keys from /root/Bot/.env
dotenv.config({ path: "/var/www/allinone/.env" });
dotenv.config({ path: "/root/Bot/.env", override: false });

const nodemailer = require("/var/www/allinone/node_modules/nodemailer");

const DEFAULT_RESUME_PATH = fs.existsSync("/var/www/allinone/src/assets/Resume_Saransh-Gupta.pdf")
  ? "/var/www/allinone/src/assets/Resume_Saransh-Gupta.pdf"
  : "/root/Bot/job-auto-apply/data/resume.pdf";

const DATA_DIR = path.join(__dirname, "data");
const SENT_LOG_PATH = path.join(DATA_DIR, "sent-log.json");

const CANDIDATE_PROFILE = {
  name: "Saransh Gupta",
  email: "saranshgupta14.sg@gmail.com",
  phone: "+91-9145871563",
  location: "Kota / Noida, India",
  github: "https://github.com/SaranshGupta123",
  linkedin: "https://www.linkedin.com/in/saranshg123/",
  portfolio: "https://battamizdill.com/",
  title: "Full-Stack & Frontend Engineer (4+ Years) | Prompt & AI Engineer",
};

function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadSentLog() {
  ensureDataDir();
  try {
    if (fs.existsSync(SENT_LOG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SENT_LOG_PATH, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { }
  return [];
}

function appendSentLog(entry) {
  const list = loadSentLog();
  list.unshift({ ...entry, sentAt: new Date().toISOString() });
  const tmp = `${SENT_LOG_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(list.slice(0, 500), null, 2));
  fs.renameSync(tmp, SENT_LOG_PATH);
}

function wasAlreadySent(toEmail) {
  const target = String(toEmail || "").trim().toLowerCase();
  return loadSentLog().some((x) => String(x.toEmail || "").toLowerCase() === target);
}

function buildDeterministicDraft(companyInfo, roleHint = "Full-Stack / Frontend Engineer") {
  const company = companyInfo.companyName || companyInfo.domain || "your team";
  const topics = Array.isArray(companyInfo.detectedTopics) && companyInfo.detectedTopics.length
    ? companyInfo.detectedTopics.slice(0, 5).join(", ")
    : "React.js, Next.js, TypeScript, Node.js, and AI workflows";

  const subject = `Application for ${roleHint} — ${CANDIDATE_PROFILE.name} (4+ Yrs | React, Next.js, Node.js, AI)`;

  const text = [
    `Hi ${company} Hiring Team,`,
    ``,
    `I came across ${company} (${companyInfo.website}) and noticed your focus around ${topics}. I am writing to express my interest in ${roleHint} opportunities with your engineering team.`,
    ``,
    `I am a Full-Stack & Frontend Engineer with 4+ years of experience building production web apps, AI/LLM pipelines, and security-hardened systems:`,
    `• Web Developer & Prompt Engineer at TestaING (Nov 2024 – Present): Shipped 12+ enterprise AI compliance apps (EU-AI Act, DPDP, TRAI, Agentic AI) in React.js, Next.js, TypeScript, and ShadCN UI, plus RAG/FastAPI/Node.js chatbot integrations.`,
    `• Frontend Developer (3D & RBAC Systems) at Small Arms Factory (Aug 2024 – Oct 2024): Built an interactive 3D Inventory Management app (React.js, Three.js, Node.js) with multi-facet search and 3-tier Role-Based Access Control.`,
    `• Core Stack: React.js, Next.js, TypeScript, Tailwind CSS, Node.js, Express, Python, FastAPI, PostgreSQL/SQLite, LLMs/RAG/Prompt Engineering, Cloudflare, Nginx & Linux VPS.`,
    ``,
    `I have attached my resume (Resume_Saransh-Gupta.pdf) for your review. You can also explore my work here:`,
    `• GitHub: ${CANDIDATE_PROFILE.github}`,
    `• LinkedIn: ${CANDIDATE_PROFILE.linkedin}`,
    `• Portfolio: ${CANDIDATE_PROFILE.portfolio}`,
    ``,
    `Thank you for your time and consideration — I would welcome the chance to discuss how I can contribute to ${company}.`,
    ``,
    `Best regards,`,
    `${CANDIDATE_PROFILE.name}`,
    `${CANDIDATE_PROFILE.email} | ${CANDIDATE_PROFILE.phone}`,
  ].join("\n");

  return { subject, text, generator: "template" };
}

async function generateTailoredJobEmail(companyInfo, roleHint = "Full-Stack / Frontend Engineer") {
  const fallback = buildDeterministicDraft(companyInfo, roleHint);
  const openaiKey = String(process.env.OPENAI_API_KEY || "").trim();
  if (!openaiKey) return fallback;

  const prompt = `Write a concise, genuine, high-converting cold job application email from Saransh Gupta to ${companyInfo.companyName} (${companyInfo.website}).
Company description: ${companyInfo.description || "N/A"}
Detected technologies/topics on their website: ${(companyInfo.detectedTopics || []).join(", ") || "Software / Web"}
Target Role: ${roleHint}

Candidate Facts (ONLY use these facts):
- Name: Saransh Gupta
- Experience: 4+ years Full-Stack & Frontend Engineer
- Current Role: Web Developer & Prompt Engineer at TestaING (Nov 2024–Present) — shipped 12+ enterprise AI compliance web apps in React.js, Next.js, TypeScript, ShadCN UI, plus RAG & FastAPI/Node.js integrations.
- Previous Role: Frontend Developer (3D & RBAC Systems) at Small Arms Factory (Aug–Oct 2024) — React.js, Three.js, Node.js, 3-tier RBAC.
- Must include these exact links:
  GitHub: https://github.com/SaranshGupta123
  LinkedIn: https://www.linkedin.com/in/saranshg123/
  Portfolio: https://battamizdill.com/
- Mention that Resume_Saransh-Gupta.pdf is attached.
- Sign off with saranshgupta14.sg@gmail.com and +91-9145871563.

Return STRICT JSON only: {"subject":"...","text":"..."}`;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.5,
        max_tokens: 700,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || "";
    const parsed = JSON.parse(raw);
    if (parsed?.subject && parsed?.text) {
      let body = String(parsed.text).trim();
      for (const link of [CANDIDATE_PROFILE.github, CANDIDATE_PROFILE.linkedin, CANDIDATE_PROFILE.portfolio]) {
        if (!body.includes(link)) body += `\n${link}`;
      }
      return { subject: String(parsed.subject).trim().slice(0, 160), text: body, generator: "gpt-4o-mini" };
    }
  } catch {
    // fallback cleanly
  }
  return fallback;
}

function getSmtpTransporter() {
  const host = String(process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const user = String(process.env.SMTP_USER || "").trim();
  const pass = String(process.env.SMTP_PASS || "").trim();
  if (!host || !user || !pass) {
    throw new Error("SMTP credentials missing in /var/www/allinone/.env (SMTP_HOST, SMTP_USER, SMTP_PASS).");
  }
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function buildMailPayload({
  toEmail,
  subject,
  text,
  resumePath = DEFAULT_RESUME_PATH,
  customResumeBuffer = null,
  customResumeFilename = "Resume_Saransh-Gupta.pdf",
}) {
  if (!customResumeBuffer && !fs.existsSync(resumePath)) {
    throw new Error(`Resume PDF not found at ${resumePath}`);
  }
  const fromAddr = `"${CANDIDATE_PROFILE.name}" <${CANDIDATE_PROFILE.email}>`;
  return {
    from: fromAddr,
    sender: CANDIDATE_PROFILE.email,
    replyTo: CANDIDATE_PROFILE.email,
    to: toEmail,
    subject,
    text,
    attachments: [
      customResumeBuffer
        ? {
            filename: customResumeFilename,
            content: customResumeBuffer,
            contentType: "application/pdf",
          }
        : {
            filename: "Resume_Saransh-Gupta.pdf",
            path: resumePath,
            contentType: "application/pdf",
          },
    ],
  };
}

async function sendJobApplicationEmail({
  toEmail,
  subject,
  text,
  companyInfo,
  resumePath = DEFAULT_RESUME_PATH,
  customResumeBuffer = null,
  customResumeFilename = "Resume_Saransh-Gupta.pdf",
  force = false,
}) {
  if (!force && wasAlreadySent(toEmail)) {
    return { ok: false, skipped: true, reason: `Already sent to ${toEmail} previously.` };
  }
  const transporter = getSmtpTransporter();
  const mail = buildMailPayload({
    toEmail,
    subject,
    text,
    resumePath,
    customResumeBuffer,
    customResumeFilename,
  });
  const info = await transporter.sendMail(mail);
  appendSentLog({
    toEmail,
    company: companyInfo?.companyName || "",
    website: companyInfo?.website || "",
    subject,
    messageId: info.messageId || "",
  });
  return { ok: true, messageId: info.messageId || "" };
}

module.exports = {
  CANDIDATE_PROFILE,
  DEFAULT_RESUME_PATH,
  generateTailoredJobEmail,
  buildDeterministicDraft,
  buildMailPayload,
  sendJobApplicationEmail,
  loadSentLog,
  wasAlreadySent,
};
