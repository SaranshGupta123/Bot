// ============================================================================
// GLOBAL ROLE-GRANT LOCKDOWN POLICY (Shared Across ALL Bots & Modules)
// Default policy: STRICT MANUAL WHITELIST-ONLY!
//   - ZERO automatic, event-driven, or self-service code may call `roles.add()`
//     anywhere in the codebase unless a Whitelisted user / Server Owner /
//     Global Owner (644230438746980355) explicitly unlocks that feature via
//     `%rolepolicy unlock <feature|all>`.
//   - Direct role commands (`%role give`, `/role give`, `%hrole give`) require
//     Global Owner (644230438746980355), Server Owner, or a Whitelisted person.
// ============================================================================

const fs = require("fs");
const path = require("path");
const { EmbedBuilder } = require("discord.js");
const perms = require("./permissions");

const POLICY_FILE = path.join(__dirname, "..", "data", "role_grant_policy.json");

const AUTO_ROLE_FEATURES = [
  "autorole",     // modules/autorole.js (join auto-roles)
  "leveling",     // modules/leveling.js (level milestone roles)
  "shop",         // modules/leveling.js (%buy coin shop roles)
  "study",        // modules/study.js (study rank & focus DND role)
  "verification", // modules/verification.js (verified & quarantine roles)
  "selfroles",    // modules/automation.js (self-role menu buttons)
  "tagroles",     // gifpic2.js (server tag reward roles)
  "quizpanels",   // Rolesgiving.js (/panel quiz reward roles)
];

function loadPolicyStore() {
  try {
    if (!fs.existsSync(POLICY_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(POLICY_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function savePolicyStore(store) {
  try {
    fs.mkdirSync(path.dirname(POLICY_FILE), { recursive: true });
    const tmp = `${POLICY_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmp, POLICY_FILE);
  } catch (err) {
    console.error("❌ [RolePolicy] Failed saving role_grant_policy.json:", err.message);
  }
}

function getGuildRolePolicy(guildId) {
  const store = loadPolicyStore();
  const raw = store[String(guildId)] || {};
  const unlocked = {};
  for (const feat of AUTO_ROLE_FEATURES) {
    // STRICT DEFAULT: false (LOCKED — no automatic role giving!)
    unlocked[feat] = Boolean(raw[feat] === true);
  }
  return unlocked;
}

/**
 * Returns true ONLY if a Whitelisted person / Server Owner / Global Owner
 * explicitly unlocked this automatic role-grant feature in this server.
 * Default is ALWAYS false!
 */
function isAutoRoleAllowed(guildId, feature) {
  if (!guildId || !feature) return false;
  const feat = String(feature).toLowerCase();
  const policy = getGuildRolePolicy(guildId);
  return policy[feat] === true;
}

function setAutoRoleFeature(guildId, feature, allowed) {
  const store = loadPolicyStore();
  const gid = String(guildId);
  const cur = getGuildRolePolicy(gid);
  const feat = String(feature).toLowerCase();

  if (feat === "all") {
    for (const f of AUTO_ROLE_FEATURES) cur[f] = Boolean(allowed);
  } else if (AUTO_ROLE_FEATURES.includes(feat)) {
    cur[feat] = Boolean(allowed);
  } else {
    return { ok: false, error: `Unknown feature \`${feat}\`. Valid: \`${AUTO_ROLE_FEATURES.join("`, `")}\`, or \`all\`.` };
  }

  store[gid] = { ...cur, updatedAt: new Date().toISOString() };
  savePolicyStore(store);
  return { ok: true, policy: cur };
}

function buildRolePolicyEmbed(guild) {
  const p = getGuildRolePolicy(guild.id);
  const lines = AUTO_ROLE_FEATURES.map(
    (f) => `${p[f] ? "🟢 UNLOCKED" : "🔒 LOCKED"} — \`${f}\``,
  );

  return new EmbedBuilder()
    .setColor(Object.values(p).some(Boolean) ? 0xf59e0b : 0xef4444)
    .setTitle(`🛡️ Global Role-Grant Lockdown — ${guild.name}`)
    .setDescription(
      "**Strict Whitelist-Only Mode:** No bot or module can automatically give roles unless a **Whitelisted person / Owner (`644230438746980355`)** explicitly unlocks it below.\n" +
      "Manual role giving (`%role give`, `/role give`, `%hrole give`) is **Whitelisted / Owner ONLY**.",
    )
    .addFields(
      { name: "Automatic / Self-Service Role Features", value: lines.join("\n") },
      {
        name: "Commands (Whitelist / Owner Only)",
        value:
          "`%rolepolicy status`\n" +
          "`%rolepolicy unlock <feature|all>`\n" +
          "`%rolepolicy lock <feature|all>`",
      },
    )
    .setTimestamp();
}

async function handleRolePolicyCommand(message, prefix = "%") {
  if (!message.guild || message.author.bot) return false;
  const raw = message.content.trim();
  const lower = raw.toLowerCase();
  if (lower !== `${prefix}rolepolicy` && !lower.startsWith(`${prefix}rolepolicy `)) {
    return false;
  }

  const args = raw.slice(prefix.length).trim().split(/\s+/);
  const sub = (args[1] || "status").toLowerCase();

  if (sub === "status" || sub === "list") {
    await message.reply({ embeds: [buildRolePolicyEmbed(message.guild)] });
    return true;
  }

  if (sub === "unlock" || sub === "allow" || sub === "enable" || sub === "lock" || sub === "block" || sub === "disable") {
    if (!(await perms.requireTierMessage(message, "whitelist", "change the server's Global Role-Grant Policy"))) {
      return true;
    }
    const target = (args[2] || "").toLowerCase();
    if (!target) {
      await message.reply(
        `⚠️ Usage: \`${prefix}rolepolicy ${sub} <${AUTO_ROLE_FEATURES.join("|")}|all>\``,
      );
      return true;
    }
    const enable = sub === "unlock" || sub === "allow" || sub === "enable";
    const res = setAutoRoleFeature(message.guild.id, target, enable);
    if (!res.ok) {
      await message.reply(`❌ ${res.error}`);
      return true;
    }
    await message.reply(
      enable
        ? `🟢 **Unlocked** automatic role grants for **\`${target}\`** in **${message.guild.name}**.`
        : `🔒 **Locked** automatic role grants for **\`${target}\`** — ONLY explicit Whitelisted commands can give roles now!`,
    );
    return true;
  }

  await message.reply(`⚠️ Usage: \`${prefix}rolepolicy <status|unlock|lock> [feature|all]\``);
  return true;
}

module.exports = {
  AUTO_ROLE_FEATURES,
  getGuildRolePolicy,
  isAutoRoleAllowed,
  setAutoRoleFeature,
  buildRolePolicyEmbed,
  handleRolePolicyCommand,
};
