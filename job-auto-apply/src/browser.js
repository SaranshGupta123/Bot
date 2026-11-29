const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");
const { BROWSER_PROFILE_DIR, ensureDirs } = require("./store");

function findSystemChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          path.join(
            process.env.LOCALAPPDATA || "",
            "Google\\Chrome\\Application\\chrome.exe",
          ),
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
          ]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/snap/bin/chromium",
          ];

  for (const exe of candidates) {
    if (exe && fs.existsSync(exe)) return exe;
  }
  return null;
}

/**
 * Launches a persistent browser context so logins (LinkedIn, Naukri, Indeed,
 * Workday, etc.) stay saved across runs in data/browser-profile.
 */
async function launchPersistentBrowser({ headless = false } = {}) {
  ensureDirs();
  const executablePath = findSystemChromeExecutable();
  if (!executablePath) {
    throw new Error(
      "Could not find Chrome/Chromium/Edge on this machine. Install Google Chrome or set CHROME_PATH in environment.",
    );
  }

  const context = await chromium.launchPersistentContext(BROWSER_PROFILE_DIR, {
    executablePath,
    headless,
    viewport: { width: 1366, height: 860 },
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--start-maximized",
    ],
    ignoreDefaultArgs: ["--enable-automation"],
  });

  return context;
}

module.exports = {
  findSystemChromeExecutable,
  launchPersistentBrowser,
};
