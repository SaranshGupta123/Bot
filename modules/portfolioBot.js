// ============================================================================
// PORTFOLIO & GITHUB STATS BOT MODULE (#26) — Display Projects & GitHub Stats!
// Zero API keys required — uses GitHub REST API (`api.github.com`) for live
// user profiles, stars, top languages & repo stats + SQLite custom showcase
// projects per Discord member (`%portfolio`, `%github`, `%repo`).
// Works inside antinuke.js suite AND standalone (`node modules/portfolioBot.js`).
// ============================================================================

const path = require("path");
const { EmbedBuilder, Events } = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const channelRouter = require("./channelRouter");
const { safeEdit } = require("./suiteGuards");

async function ghFetch(endpoint) {
  const headers = {
    "User-Agent": "RainfallPortfolioBot/2.0",
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 9000);
  try {
    const res = await fetch(`https://api.github.com${endpoint}`, { headers, signal: c.signal });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err.message };
  } finally {
    clearTimeout(t);
  }
}

async function fetchGitHubProfile(username) {
  const clean = String(username || "").replace(/^@/, "").replace(/[^a-zA-Z0-9-]/g, "");
  if (!clean) return { error: "Provide a valid GitHub username." };

  const [userRes, reposRes] = await Promise.all([
    ghFetch(`/users/${encodeURIComponent(clean)}`),
    ghFetch(`/users/${encodeURIComponent(clean)}/repos?sort=updated&per_page=30`),
  ]);

  if (!userRes.ok || !userRes.data?.login) {
    return { error: `GitHub user \`${clean}\` not found (HTTP ${userRes.status}).` };
  }

  const u = userRes.data;
  const repos = Array.isArray(reposRes.data) ? reposRes.data : [];
  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const totalForks = repos.reduce((sum, r) => sum + (r.forks_count || 0), 0);

  const langCounts = {};
  for (const r of repos) {
    if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
  }
  const topLangs = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([l]) => `\`${l}\``)
    .join(" · ");

  const topRepos = [...repos]
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
    .slice(0, 4)
    .map((r) => `• **[${r.name}](${r.html_url})** ⭐ ${r.stargazers_count || 0}${r.language ? ` · \`${r.language}\`` : ""}`)
    .join("\n");

  const embed = new EmbedBuilder()
    .setColor(0x1f2937)
    .setAuthor({ name: `GitHub — ${u.name || u.login} (@${u.login})`, iconURL: u.avatar_url, url: u.html_url })
    .setThumbnail(u.avatar_url)
    .setDescription(u.bio || "*Developer on GitHub*")
    .addFields(
      { name: "📦 Public Repos", value: `**${u.public_repos ?? 0}**`, inline: true },
      { name: "⭐ Total Stars", value: `**${totalStars.toLocaleString()}**`, inline: true },
      { name: "🍴 Total Forks", value: `**${totalForks.toLocaleString()}**`, inline: true },
      { name: "👥 Followers / Following", value: `**${u.followers ?? 0}** / **${u.following ?? 0}**`, inline: true },
      { name: "💻 Top Languages", value: topLangs || "*N/A*", inline: true },
      { name: "🔥 Top Repositories", value: topRepos || "*No public repos*", inline: false },
    )
    .setFooter({ text: `Joined GitHub ${new Date(u.created_at).toLocaleDateString()}` })
    .setTimestamp();

  return { embed, user: u, totalStars };
}

async function fetchGitHubRepo(ownerRepo) {
  const clean = String(ownerRepo || "").replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
  if (!/^[^/\s]+\/[^/\s]+$/.test(clean)) {
    return { error: "Use format `owner/repo` (e.g. `discordjs/discord.js`)." };
  }
  const res = await ghFetch(`/repos/${clean}`);
  if (!res.ok || !res.data?.full_name) {
    return { error: `Repository \`${clean}\` not found (HTTP ${res.status}).` };
  }
  const r = res.data;
  const embed = new EmbedBuilder()
    .setColor(0x0ea5e9)
    .setTitle(`📦 ${r.full_name}`)
    .setURL(r.html_url)
    .setThumbnail(r.owner?.avatar_url || null)
    .setDescription(r.description || "*No description provided.*")
    .addFields(
      { name: "⭐ Stars", value: `**${(r.stargazers_count || 0).toLocaleString()}**`, inline: true },
      { name: "🍴 Forks", value: `**${(r.forks_count || 0).toLocaleString()}**`, inline: true },
      { name: "🐛 Open Issues", value: `**${(r.open_issues_count || 0).toLocaleString()}**`, inline: true },
      { name: "💻 Language", value: r.language || "Mixed", inline: true },
      { name: "📜 License", value: r.license?.spdx_id || "None", inline: true },
      { name: "🕒 Last Push", value: r.pushed_at ? `<t:${Math.floor(new Date(r.pushed_at).getTime() / 1000)}:R>` : "-", inline: true },
    )
    .setTimestamp();
  return { embed, repo: r };
}

function initPortfolioModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%" }) {
  const dbPath = path.join(dataDir, "portfolio.sqlite");
  const pdb = openSafeDatabase(dbPath, { label: "PortfolioBot" });

  pdb.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_profiles (
      user_id TEXT PRIMARY KEY,
      github_username TEXT NOT NULL DEFAULT '',
      website_url TEXT NOT NULL DEFAULT '',
      headline TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS portfolio_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '',
      stack TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  function upsertProfile(userId, patch) {
    const cur = pdb.prepare("SELECT * FROM portfolio_profiles WHERE user_id = ?").get(String(userId)) || {
      github_username: "",
      website_url: "",
      headline: "",
    };
    const next = { ...cur, ...patch };
    pdb
      .prepare(
        `INSERT INTO portfolio_profiles (user_id, github_username, website_url, headline, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           github_username = excluded.github_username,
           website_url = excluded.website_url,
           headline = excluded.headline,
           updated_at = excluded.updated_at`,
      )
      .run(String(userId), next.github_username, next.website_url, next.headline, new Date().toISOString());
    return pdb.prepare("SELECT * FROM portfolio_profiles WHERE user_id = ?").get(String(userId));
  }

  function addProject(userId, title, url, stack, description) {
    const info = pdb
      .prepare("INSERT INTO portfolio_projects (user_id, title, url, stack, description, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(
        String(userId),
        String(title).trim().slice(0, 80),
        String(url || "").trim().slice(0, 200),
        String(stack || "").trim().slice(0, 100),
        String(description || "").trim().slice(0, 300),
        new Date().toISOString(),
      );
    return Number(info.lastInsertRowid);
  }

  function getProjects(userId) {
    return pdb.prepare("SELECT * FROM portfolio_projects WHERE user_id = ? ORDER BY id DESC LIMIT 8").all(String(userId));
  }

  function deleteProject(userId, id) {
    return pdb.prepare("DELETE FROM portfolio_projects WHERE user_id = ? AND id = ?").run(String(userId), Number(id)).changes;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    if (!["portfolio", "github", "gh", "repo"].includes(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    message = await channelRouter.prepareFeatureMessage(message, "portfolio");
    if (!message) return;

    // 1) %github <username>
    if (cmd === "github" || cmd === "gh") {
      const targetUser = message.mentions.users.first();
      let ghName = args[1] && !args[1].startsWith("<@") ? args[1] : null;
      if (!ghName) {
        const uid = targetUser?.id || message.author.id;
        const prof = pdb.prepare("SELECT github_username FROM portfolio_profiles WHERE user_id = ?").get(uid);
        ghName = prof?.github_username || null;
      }
      if (!ghName) {
        return message.reply(`💻 Usage: \`${prefix}github <username>\` or link yours via \`${prefix}portfolio setgithub <username>\`!`);
      }
      const loading = await message.reply(`🔍 Fetching GitHub stats for \`${ghName}\`...`);
      const res = await fetchGitHubProfile(ghName);
      if (res.error) return safeEdit(loading, `❌ ${res.error}`);
      return safeEdit(loading, { content: "", embeds: [res.embed] });
    }

    // 2) %repo <owner/repo>
    if (cmd === "repo") {
      if (!args[1]) return message.reply(`📦 Usage: \`${prefix}repo owner/repo\` (e.g. \`${prefix}repo discordjs/discord.js\`)`);
      const loading = await message.reply(`🔍 Fetching GitHub repo \`${args[1]}\`...`);
      const res = await fetchGitHubRepo(args[1]);
      if (res.error) return safeEdit(loading, `❌ ${res.error}`);
      return safeEdit(loading, { content: "", embeds: [res.embed] });
    }

    // 3) %portfolio subcommands
    const sub = (args[1] || "").toLowerCase();

    if (sub === "setgithub") {
      const gh = (args[2] || "").replace(/^@/, "").trim();
      if (!gh) return message.reply(`Usage: \`${prefix}portfolio setgithub <github_username>\``);
      upsertProfile(message.author.id, { github_username: gh });
      return message.reply(`✅ Linked GitHub **@${gh}** to your portfolio! View anytime with \`${prefix}portfolio\`.`);
    }

    if (sub === "setsite" || sub === "setwebsite") {
      const url = args[2] || "";
      if (!/^https?:\/\//i.test(url)) return message.reply(`Usage: \`${prefix}portfolio setsite https://yoursite.com\``);
      upsertProfile(message.author.id, { website_url: url });
      return message.reply(`✅ Saved portfolio website: ${url}`);
    }

    if (sub === "setbio" || sub === "setheadline") {
      const bio = args.slice(2).join(" ").trim().slice(0, 180);
      if (!bio) return message.reply(`Usage: \`${prefix}portfolio setbio Full-Stack Developer & Bot Builder\``);
      upsertProfile(message.author.id, { headline: bio });
      return message.reply(`✅ Updated your developer headline!`);
    }

    if (sub === "add") {
      const rest = raw.split(/\s+/).slice(2).join(" ");
      const [title, url, stack, desc] = rest.split("|").map((s) => s.trim());
      if (!title) {
        return message.reply(`💼 **Usage:** \`${prefix}portfolio add Project Name | https://link | Node.js, React | Short description\``);
      }
      const id = addProject(message.author.id, title, url, stack, desc);
      return message.reply(`✅ Added project **#${id} — ${title}** to your portfolio!`);
    }

    if (sub === "del" || sub === "remove") {
      const id = parseInt(args[2], 10);
      if (!id) return message.reply(`Usage: \`${prefix}portfolio del <project_id>\``);
      const cnt = deleteProject(message.author.id, id);
      return message.reply(cnt ? `🗑️ Removed project **#${id}**.` : "❌ Project ID not found in your portfolio.");
    }

    // View Portfolio Card (%portfolio [@user])
    const target = message.mentions.users.first() || message.author;
    const prof = pdb.prepare("SELECT * FROM portfolio_profiles WHERE user_id = ?").get(target.id);
    const projects = getProjects(target.id);

    if (!prof && !projects.length) {
      return message.reply(
        target.id === message.author.id
          ? `💼 Your portfolio is empty! Build it now:\n• \`${prefix}portfolio setgithub <username>\`\n• \`${prefix}portfolio setsite https://yoursite.com\`\n• \`${prefix}portfolio add My Bot | https://github.com/... | Node.js | All-in-one Discord bot\``
          : `ℹ️ ${target} hasn't set up their developer portfolio yet.`,
      );
    }

    const embed = new EmbedBuilder()
      .setColor(0x6366f1)
      .setAuthor({ name: `💼 ${target.username}'s Developer Portfolio`, iconURL: target.displayAvatarURL({ dynamic: true }) })
      .setDescription(prof?.headline || "*Developer & Creator*")
      .setTimestamp();

    const links = [];
    if (prof?.github_username) links.push(`[GitHub @${prof.github_username}](https://github.com/${prof.github_username})`);
    if (prof?.website_url) links.push(`[Website](${prof.website_url})`);
    if (links.length) embed.addFields({ name: "🔗 Links", value: links.join(" · "), inline: false });

    if (projects.length) {
      const projText = projects
        .map((p) => {
          const titlePart = p.url && /^https?:\/\//i.test(p.url) ? `[**${p.title}**](${p.url})` : `**${p.title}**`;
          return `**#${p.id}** ${titlePart}${p.stack ? ` · \`${p.stack}\`` : ""}${p.description ? `\n> ${p.description}` : ""}`;
        })
        .join("\n\n")
        .slice(0, 1020);
      embed.addFields({ name: `🚀 Projects (${projects.length})`, value: projText, inline: false });
    }

    if (prof?.github_username) {
      embed.setFooter({ text: `Live GitHub stats: ${prefix}github ${prof.github_username}` });
    }
    return message.reply({ embeds: [embed] });
  });

  function shutdown() {
    try { pdb.close(); } catch { }
  }

  return { db: pdb, upsertProfile, addProject, getProjects, deleteProject, fetchGitHubProfile, fetchGitHubRepo, shutdown };
}

module.exports = {
  initPortfolioModule,
  fetchGitHubProfile,
  fetchGitHubRepo,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.PORTFOLIO_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initPortfolioModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`💼 Portfolio Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
