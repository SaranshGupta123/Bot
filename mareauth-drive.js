// ============================================================================
// 1-STEP GOOGLE DRIVE OAUTH2 RE-AUTH HELPER (`node reauth-drive.js`)
// Refreshes token.json if OAuth2 ever returns `invalid_grant`.
// TIP: In Google Cloud Console -> APIs & Services -> OAuth consent screen,
// click "PUBLISH APP" (In Production) so refresh tokens NEVER expire in 7 days!
// ============================================================================

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { google } = require("googleapis");

const CREDENTIALS_PATH = path.resolve(__dirname, process.env.GOOGLE_CREDENTIALS_FILE || "credentials.json");
const TOKEN_PATH = path.resolve(__dirname, process.env.GOOGLE_TOKEN_FILE || "token.json");
const SCOPES = ["https://www.googleapis.com/auth/drive"];

(async () => {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    console.error(`❌ Missing ${CREDENTIALS_PATH}`);
    process.exit(1);
  }
  const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"));
  const { client_id, client_secret, redirect_uris } = credentials.installed || credentials.web || {};
  if (!client_id || !client_secret) {
    console.error("❌ credentials.json is not a valid OAuth client file.");
    process.exit(1);
  }

  const oAuth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris ? redirect_uris[0] : "http://localhost",
  );

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent",
  });

  console.log("\n=============================================================");
  console.log("🔐 GOOGLE DRIVE OAUTH2 RE-AUTHORIZATION");
  console.log("=============================================================");
  console.log("1) Open this URL in your browser:\n");
  console.log(authUrl);
  console.log("\n2) Sign in & approve. If redirected to localhost/?code=...,");
  console.log("   copy the 'code' value (or paste the full redirected URL).\n");

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const raw = await new Promise((resolve) => rl.question("Paste code or full redirect URL: ", resolve));
  rl.close();

  let code = raw.trim();
  if (code.includes("code=")) {
    try {
      const u = new URL(code);
      code = u.searchParams.get("code") || code;
    } catch {
      const m = code.match(/[?&]code=([^&]+)/);
      if (m) code = decodeURIComponent(m[1]);
    }
  }

  const { tokens } = await oAuth2Client.getToken(code);
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
  console.log(`\n✅ Saved fresh Google Drive token to ${TOKEN_PATH}!`);
  console.log("👉 Upload token.json to /root/Bot/photoupload/token.json and run: pm2 restart photoupload");
})().catch((err) => {
  console.error("❌ Re-auth failed:", err.message);
  process.exit(1);
});

