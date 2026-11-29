const readline = require("readline");
const { loadProfile, loadDiscoveredJobs } = require("./src/store");
const { discoverJobs } = require("./src/discovery");
const { launchPersistentBrowser } = require("./src/browser");
const { applyToJob } = require("./src/formFiller");

function askTerminal(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = (args[0] || "help").toLowerCase();
  const profile = loadProfile();

  if (cmd === "discover") {
    const res = await discoverJobs(profile, console.log);
    console.log(`\nTop 10 Matches:`);
    for (const j of res.matched.slice(0, 10)) {
      console.log(`  [${j.matchScore}%] ${j.title} @ ${j.company} (${j.location || "Remote"}) -> ${j.applyUrl}`);
    }
    return;
  }

  if (cmd === "login") {
    const url = args[1] || "https://www.linkedin.com/login";
    console.log(`🔐 Opening persistent Chrome at ${url}. Log in, then close the browser window.`);
    const context = await launchPersistentBrowser({ headless: false });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
    await new Promise((resolve) => context.on("close", resolve));
    console.log("✅ Session saved in data/browser-profile.");
    return;
  }

  if (cmd === "apply") {
    const submitFlag = args.includes("--submit");
    const urlIdx = args.indexOf("--url");
    const directUrl = urlIdx >= 0 ? args[urlIdx + 1] : null;
    const mode = submitFlag ? "auto-submit" : profile?.automation?.mode || "dry-run";
    const maxApps = Number(profile?.automation?.maxApplicationsPerRun || 15);

    let targets = [];
    if (directUrl) {
      targets = [{ id: `cli_${Date.now()}`, title: "Direct Job", company: new URL(directUrl).hostname, url: directUrl, applyUrl: directUrl, matchScore: 100 }];
    } else {
      let jobs = loadDiscoveredJobs();
      if (!jobs.length) {
        const res = await discoverJobs(profile, console.log);
        jobs = res.matched;
      }
      targets = jobs.filter((j) => !j.alreadyApplied).slice(0, maxApps);
    }

    if (!targets.length) {
      console.log("⚠️ No eligible jobs found. Edit profile.json and run `node cli.js discover`.");
      return;
    }

    console.log(`🤖 Starting CLI Auto-Apply (${mode.toUpperCase()}) for ${targets.length} job(s)...`);
    const context = await launchPersistentBrowser({ headless: false });
    try {
      for (const job of targets) {
        await applyToJob(context, job, profile, {
          mode,
          log: console.log,
          waitForHuman: async (reason) => {
            const ans = await askTerminal(`\n🛑 ${reason}\nPress [Enter] after completing in Chrome to continue, or type "skip": `);
            return ans.toLowerCase() !== "skip";
          },
        });
      }
    } finally {
      await context.close().catch(() => {});
    }
    return;
  }

  console.log(`
⚡ AutoApply Pro CLI
  npm start                           Launch full Web Dashboard at http://localhost:4040
  node cli.js discover                Discover & score jobs matching profile.json
  node cli.js login [url]             Open Chrome to sign in (saves session cookies)
  node cli.js apply                   Fill top matched jobs (uses mode in profile.json)
  node cli.js apply --submit          Auto-fill AND auto-submit top matched jobs
  node cli.js apply --url <job-url> --submit   Auto-fill & submit a specific job URL
`);
}

main().catch((err) => {
  console.error("❌ CLI Error:", err.message);
  process.exit(1);
});
