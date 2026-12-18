"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { crawlCompanyEmails } = require("./crawler");
const {
  CANDIDATE_PROFILE,
  DEFAULT_RESUME_PATH,
  generateTailoredJobEmail,
  sendJobApplicationEmail,
  loadSentLog,
  wasAlreadySent,
} = require("./mailer");

const HOST = "127.0.0.1";
const PORT = Number(process.env.JOB_OUTREACH_PORT || 4045);

function jsonRes(res, code, data) {
  const buf = Buffer.from(JSON.stringify(data));
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": buf.length,
    "Cache-Control": "no-store",
  });
  res.end(buf);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > 2_000_000) return reject(new Error("Payload too large"));
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const pathname = (req.url || "/").split("?")[0];

  if (pathname === "/" && req.method === "GET") {
    const html = fs.readFileSync(path.join(__dirname, "public", "index.html"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": html.length });
    return res.end(html);
  }

  if (pathname === "/api/profile" && req.method === "GET") {
    return jsonRes(res, 200, {
      ok: true,
      profile: CANDIDATE_PROFILE,
      resumeExists: fs.existsSync(DEFAULT_RESUME_PATH),
      resumePath: DEFAULT_RESUME_PATH,
      sentCount: loadSentLog().length,
    });
  }

  if (pathname === "/api/sent-log" && req.method === "GET") {
    return jsonRes(res, 200, { ok: true, logs: loadSentLog() });
  }

  if (pathname === "/api/scan-and-draft" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const urls = Array.isArray(body.urls) ? body.urls.slice(0, 30) : [];
      const roleHint = String(body.roleHint || "Full-Stack / Frontend Engineer").trim();
      if (!urls.length) return jsonRes(res, 400, { ok: false, error: "Provide at least 1 company website URL." });

      const results = [];
      for (const rawUrl of urls) {
        try {
          const info = await crawlCompanyEmails(rawUrl);
          const draft = info.emails.length ? await generateTailoredJobEmail(info, roleHint) : null;
          results.push({
            ok: true,
            ...info,
            recommendedEmail: info.emails[0]?.email || "",
            alreadySent: info.emails[0]?.email ? wasAlreadySent(info.emails[0].email) : false,
            draft,
          });
        } catch (err) {
          results.push({ ok: false, website: rawUrl, error: err.message, emails: [] });
        }
      }
      return jsonRes(res, 200, { ok: true, results });
    } catch (err) {
      return jsonRes(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === "/api/send" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
      if (!items.length) return jsonRes(res, 400, { ok: false, error: "Select at least 1 email to send." });

      const results = [];
      for (const item of items) {
        try {
          const r = await sendJobApplicationEmail({
            toEmail: item.toEmail,
            subject: item.subject,
            text: item.text,
            companyInfo: item.companyInfo,
            force: Boolean(item.force),
          });
          results.push({ toEmail: item.toEmail, ...r });
          if (r.ok && items.length > 1) await new Promise((done) => setTimeout(done, 3500));
        } catch (err) {
          results.push({ toEmail: item.toEmail, ok: false, error: err.message });
        }
      }
      return jsonRes(res, 200, { ok: true, results });
    } catch (err) {
      return jsonRes(res, 400, { ok: false, error: err.message });
    }
  }

  return jsonRes(res, 404, { ok: false, error: "Not found" });
});

server.listen(PORT, HOST, () => {
  console.log(`✉️ Job Email Outreach Dashboard running at http://${HOST}:${PORT}/`);
});
