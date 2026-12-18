"use strict";

const dns = require("dns").promises;
const net = require("net");

const CAREER_PATHS = [
  "/careers",
  "/jobs",
  "/contact",
  "/contact-us",
  "/about",
  "/hiring",
  "/join-us",
  "/team",
];

const JUNK_EMAIL_RE =
  /(example\.com|example\.org|sentry\.io|wixpress\.com|wordpress\.org|w3\.org|schema\.org|noreply@|no-reply@|donotreply@|support@cloudflare|privacy@|abuse@|\.(png|jpe?g|gif|svg|webp|css|js|woff2?)$)/i;

const PRIORITY_PREFIXES = [
  { re: /^(careers|jobs|hiring|recruit|recruiting|talent|hr|people)/i, score: 100, tag: "Hiring / HR" },
  { re: /^(founder|ceo|cto|engineering|tech|dev)/i, score: 80, tag: "Leadership / Tech" },
  { re: /^(hello|hi|contact|info|team|office)/i, score: 60, tag: "General Contact" },
];

const TECH_CUES = [
  "React", "Next.js", "TypeScript", "Node.js", "Python", "FastAPI", "AI", "LLM", "RAG",
  "Full-Stack", "Frontend", "Backend", "Three.js", "Cloudflare", "PostgreSQL", "Security", "SaaS",
];

function isPrivateIp(ip) {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/, "");
  if (clean === "::1" || clean === "0:0:0:0:0:0:0:1" || clean === "127.0.0.1") return true;
  if (net.isIPv4(clean)) {
    const [a, b] = clean.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (net.isIPv6(clean)) {
    const low = clean.toLowerCase();
    if (low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80")) return true;
  }
  return false;
}

async function assertSafeCompanyUrl(rawUrl, { allowPrivate = false } = {}) {
  let u;
  const normalized = /^https?:\/\//i.test(String(rawUrl || "").trim())
    ? String(rawUrl).trim()
    : `https://${String(rawUrl || "").trim()}`;
  try {
    u = new URL(normalized);
  } catch {
    throw new Error(`Invalid website URL: ${rawUrl}`);
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }
  if (!allowPrivate) {
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
      throw new Error("Local/internal hostnames are not allowed.");
    }
    if (net.isIP(host) && isPrivateIp(host)) {
      throw new Error("Private IP addresses are not allowed.");
    }
    const addrs = await dns.lookup(host, { all: true }).catch(() => []);
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
      throw new Error(`Host ${host} is unreachable or resolves to a private IP.`);
    }
  }
  return u;
}

function decodeHtml(str = "") {
  return String(str)
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function extractEmailsFromHtml(html) {
  const found = new Set();
  const decoded = decodeHtml(html)
    .replace(/\s*(?:\[at\]|\(at\)|\s+at\s+)\s*/gi, "@")
    .replace(/\s*(?:\[dot\]|\(dot\))\s*/gi, ".");

  // mailto: links
  for (const m of decoded.matchAll(/mailto:([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,20})/gi)) {
    found.add(m[1].toLowerCase());
  }
  // visible / inline email text
  for (const m of decoded.matchAll(/\b([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,20})\b/g)) {
    found.add(m[1].toLowerCase());
  }

  return Array.from(found).filter((email) => !JUNK_EMAIL_RE.test(email) && email.length <= 90);
}

function scoreEmail(email, domain) {
  let score = 30;
  let tag = "Website Email";
  for (const rule of PRIORITY_PREFIXES) {
    if (rule.re.test(email)) {
      score = rule.score;
      tag = rule.tag;
      break;
    }
  }
  const cleanDom = domain.replace(/^www\./i, "").toLowerCase();
  if (email.endsWith(`@${cleanDom}`) || email.includes(cleanDom.split(".")[0])) {
    score += 20;
  }
  return { email, score, tag };
}

function extractInternalCandidateLinks(html, baseUrl) {
  const out = new Set();
  for (const m of html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)) {
    try {
      const target = new URL(m[1], baseUrl);
      if (target.hostname !== baseUrl.hostname) continue;
      if (/(career|job|hiring|join|contact|about|team)/i.test(target.pathname)) {
        out.add(target.toString());
      }
    } catch { }
  }
  return Array.from(out).slice(0, 5);
}

async function fetchPageText(urlStr) {
  const res = await fetch(urlStr, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(6500),
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; SaranshJobOutreach/1.0; +https://battamizdill.com)",
      Accept: "text/html,application/xhtml+xml;q=0.9",
    },
  });
  if (!res.ok) return "";
  const ctype = (res.headers.get("content-type") || "").toLowerCase();
  if (ctype && !ctype.includes("html") && !ctype.includes("text")) return "";
  const txt = await res.text();
  return txt.slice(0, 400_000);
}

async function crawlCompanyEmails(rawUrl, options = {}) {
  const baseUrl = await assertSafeCompanyUrl(rawUrl, options);
  const origin = baseUrl.origin;
  const domain = baseUrl.hostname.replace(/^www\./i, "");

  const visited = new Set();
  const queue = [baseUrl.toString()];
  for (const p of CAREER_PATHS) queue.push(`${origin}${p}`);

  const emailSet = new Set();
  let companyName = domain.split(".")[0].replace(/[-_]+/g, " ");
  companyName = companyName.replace(/\b\w/g, (c) => c.toUpperCase());
  let siteDescription = "";
  const combinedTextParts = [];
  let pagesChecked = 0;

  while (queue.length && visited.size < 8) {
    const nextUrl = queue.shift();
    if (!nextUrl || visited.has(nextUrl)) continue;
    visited.add(nextUrl);

    try {
      const html = await fetchPageText(nextUrl);
      if (!html) continue;
      pagesChecked++;

      if (pagesChecked === 1) {
        const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleM?.[1]) {
          const cleanTitle = decodeHtml(titleM[1]).split(/[|\-–—]/)[0].trim();
          if (cleanTitle && cleanTitle.length <= 60) companyName = cleanTitle;
        }
        const descM =
          html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
        if (descM?.[1]) siteDescription = decodeHtml(descM[1]).slice(0, 260);

        for (const discovered of extractInternalCandidateLinks(html, baseUrl)) {
          if (!visited.has(discovered)) queue.unshift(discovered);
        }
      }

      for (const em of extractEmailsFromHtml(html)) {
        emailSet.add(em);
      }

      const plain = decodeHtml(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "));
      combinedTextParts.push(plain.slice(0, 3500));
    } catch {
      // skip unreachable subpage
    }
  }

  const fullText = combinedTextParts.join(" ");
  const detectedTopics = TECH_CUES.filter((kw) => new RegExp(`\\b${kw.replace(".", "\\.")}\\b`, "i").test(fullText));
  const emails = Array.from(emailSet)
    .map((em) => scoreEmail(em, domain))
    .sort((a, b) => b.score - a.score);

  return {
    website: baseUrl.toString(),
    domain,
    companyName,
    description: siteDescription,
    detectedTopics,
    pagesChecked,
    emails,
  };
}

module.exports = {
  crawlCompanyEmails,
  extractEmailsFromHtml,
  assertSafeCompanyUrl,
};
