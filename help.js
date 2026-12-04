require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  SlashCommandBuilder,
  REST,
  Routes,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField,
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// ============================================================
// COMMAND DATA
// ============================================================

const commandCategories = {
  "📚 Study & Focus Bot (Members • Admin • Whitelist)": [
    {
      name: "`%pomo [work] [break] [subject]` / `%focus [mins] [subject]`",
      value: "Interactive Pomodoro / Focus timer with **Pause**, **+10m**, and **Finish & Log** buttons.\n**Example:** `%pomo 25 5 Math` · `%focus 45 Coding`",
    },
    {
      name: "`%dnd [mins] [subject]` · `%undnd` / `%unfocus` (Role-Lock DND Mode)",
      value: "Temporarily removes your server roles (safely backed up in SQLite), sets `[DND]` nickname, enables auto-reply **DND Ping Shield**, and restores all roles when done OR anytime you click **🔓 Exit Focus & Restore My Roles** (works in server & DM) or run `%undnd` / `%unfocus` / `%study unlock`!",
    },
    {
      name: "`%studylb [daily|weekly|monthly|all|streak]` & `%study stats [@user]`",
      value: "Multi-timeframe Study Leaderboards, profile stats, `%forest`, `%goal <mins>`, `%checkin <goal>`, `%study group <mins> <topic>`.",
    },
    {
      name: "`%todo` · `%exam` · `%flash`",
      value: "Personal Checklist (`%todo add|list|done`), Exam Countdowns (`%exam add YYYY-MM-DD Name`), Interactive Flashcards (`%flash add Q | A` + `%flash study`).",
    },
    {
      name: "`%study` Staff Controls",
      value: "**Mod:** `%study grant @user <mins>`, `%study restore @user` · **Admin:** `%study setupdnd`, `hidechannel #ch`, `showchannel #ch`, `setvc #vc`, `setlog #ch`, `setfocusrole @Role`, `addrank <hrs> @Role`, `config` · **Whitelist:** `%study reset`",
    },
  ],

  "⚡ Leveling & Economy (Members • Admin • Whitelist)": [
    {
      name: "`%rank [@user]` · `%xp [@user]` · `%lb [xp|voice|coins]`",
      value: "View PNG rank cards, XP progress, and server leaderboards (**Everyone**).",
    },
    {
      name: "`%daily` · `%bal` · `%pay @user <amt>` · `%shop` · `%buy <id>`",
      value: "Daily coins & streaks, wallet transfers, and coin shop (**Everyone**; `%shop add` = **Admin**).",
    },
    {
      name: "`%levelchannel` · `%leveling` · `%levelrole` (Admin)",
      value: "`%levelchannel set #ch | current | off` · `%leveling on|off|status|multiplier <x>` · `%levelrole enable|disable|add <lvl> @Role|remove|list` · `%xp set|reset` (**Whitelist**).",
    },
  ],

  "🎵 Music & 24/7 Multi-Song Radio": [
    {
      name: "`%play <song/URL>` · `%search` · `%queue` · `%np` · `%skip` · `%pause`",
      value: "Stream YouTube, Spotify, Apple Music, Deezer & SoundCloud (**Everyone**). Audio FX: `%8d [on|off|slow|fast]`, `%filter <name>`, `%loop`, `%volume`.",
    },
    {
      name: "`%247 on|off` · `%247add <song/playlist>` · `%247list`",
      value: "**24/7 Multi-Song Continuous Radio** (auto-loops multiple songs forever & auto-resumes after restarts!): `%247remove <#>`, `%247shuffle`, `%247clear`.",
    },
    {
      name: "`%lofi` · `%stop` · `%grant @user` · `%revoke @user`",
      value: "24/7 Lofi stream (`musicBot.js` — **Mod/Whitelist**; `%grant`/`%revoke` = **Whitelist**).",
    },
  ],

  "🔐 4-Tier Permissions & Whitelist (`%perms`)": [
    {
      name: "`%perms status` · `%perms matrix` · `%perms check [@user]`",
      value: "View server role tiers, command access matrix, or check your own permission tier (**Everyone**).",
    },
    {
      name: "`%perms addrole|removerole <whitelist|admin|mod> @Role`",
      value: "Assign roles to **Whitelist** (Owner only — sensitive commands), **Admin**, or **Mod** across ALL bots! Also supports `adduser` / `removeuser`.",
    },
  ],

  "📋 All-in-One Logging & Channel Router": [
    {
      name: "`%logs setall #all-logs` · `%logs set <category> #ch` (Admin)",
      value: "Log **everything** (`messages`, `members`, `voice`, `channels`, `roles`, `bans`, `server`, `invites`, `commands`)! Toggle with `%logs toggle <cat|all> <on|off>`, `%logs ignore #ch`, `%logs status`, `%logs clear` (**Whitelist**).",
    },
    {
      name: "`%setchannel <feature> #channel` · `%setchannel list` (Admin)",
      value: "Push embeds for any feature (`levelup`, `levelcmds`, `study`, `autorole`, `giveaway`, `poll`, `vanity`, `welcome`, `leave`, `alllogs`, `botembeds`) to a specific channel! Clear with `%setchannel clear <feature|all>`.",
    },
  ],

  "🎭 Auto-Role, Welcome & Leaves (Admin)": [
    {
      name: "`%autorole add|remove @Role` · `%autorole on|off`",
      value: "Auto-assign role(s) on join for humans & bots (`%autorole bot add @Role`, `%autorole delay <sec>`, `%autorole status`, `%autorole clear`).",
    },
    {
      name: "`%welcome #ch` · `%setwelcome #ch` · `%setleaves #ch`",
      value: "Welcome embeds (`%disablewelcome`, `%welcomestatus`), temporary join pings (`%disableping`, `%pingstatus`), and Leave logs (`/setup-leaves`, `%disableleaves`, `%testleave`).",
    },
  ],

  "🎫 Tickets, Temp VC, Verification & Auto-Responders": [
    {
      name: "`%ticket setup|panel|add|remove|close|stats`",
      value: "Interactive Ticket panels (**Admin** setup; **Mod/Staff** manage; **Members** open/close own tickets).",
    },
    {
      name: "`%vc setup|set|enable|disable|panel|status` (Admin)",
      value: "Join-to-Create Temp Voice Channels with owner control buttons for **Members**.",
    },
    {
      name: "`%verify setup|altage|raidmode` & `%ar add|del|list`",
      value: "Alt/Raid Verification Gate (`raidmode` = **Whitelist**!), Auto-Responders (`%ar` = **Admin**), and Role Quiz Panels (`/panel` = **Whitelist**).",
    },
  ],

  "🛡️ Anti-Nuke & Server Backups (Whitelist — Sensitive)": [
    {
      name: "`%antinuke setup|on|off|status|punish|toggle|lockdown|whitelist|perms`",
      value: "Full Anti-Nuke shield, lockdown & rapid actions (`dc`, `t`, `b`, `k`). Edits require **Whitelisted Role / Owner**.",
    },
    {
      name: "`%backup create|list|info|restore|delete|auto` & `%botlock`",
      value: "Full server snapshots & instant nuke recovery (**Whitelist**). Lock manager: `%botlock status` (**Admin**) / `%botlock clear` (**Whitelist**).",
    },
  ],

  "🧹 Moderation, Giveaways & Sticky": [
    {
      name: "`%warn` · `%cases` · `%clearwarn` · `%modlog`",
      value: "Warning cases & auto-escalation (**Mod**; own `%cases` = **Everyone**; `%modlog` = **Admin**).",
    },
    {
      name: "`%purge <1-100>` · `%ban` / `%unban`",
      value: "Bulk delete messages (`%purge` = **Mod**). Ban / Unban by ID or mention (`%ban`, `%unban` = **Whitelist**).",
    },
    {
      name: "`%giveaway <time> <prize>` · `%stickstart` / `%stickstop` (Mod)",
      value: "Host reaction giveaways (supports `%setchannel giveaway #ch`) and channel sticky messages.",
    },
  ],

  "🛠️ Polls, Vanity, AI, Invites & Utilities": [
    {
      name: "`/poll` · `%poll Q | Opt1 | Opt2` · `%vanity`",
      value: "Create 2–6 option polls (`%poll mode public|mod|admin`, `%poll channel #ch`) & server vanity link (`%vanity channel #ch`).",
    },
    {
      name: "`/invites user|all|reset` · `@AI-Bot` · `%imagine` / `%video`",
      value: "Invite tracker (`user|all` = **Everyone**; `reset` = **Whitelist**), AI chat (`@Bot` = **Everyone**; `%teach` = **Admin**), AI Image/Video (`%aigen`).",
    },
    {
      name: "`%find <name>` · `/mcstatus` · `%setup` (Server Tag) · `%commands`",
      value: "Channel search (**Admin**), Minecraft status (**Admin**), Server Tag roles (**Admin**), full command index (`%commands` = **Everyone**).",
    },
  ],
};

// ============================================================
// PAGINATION
// ============================================================

// Convert object into array
const categories = Object.entries(commandCategories);

// 2 categories per page
const CATEGORIES_PER_PAGE = 2;

const totalPages = Math.ceil(categories.length / CATEGORIES_PER_PAGE);

// ============================================================
// CREATE EMBED FOR PAGE
// ============================================================

function generateHelpEmbed(user, botAvatarURL, page) {
  const startIndex = page * CATEGORIES_PER_PAGE;
  const pageCategories = categories.slice(
    startIndex,
    startIndex + CATEGORIES_PER_PAGE,
  );

  const embed = new EmbedBuilder()
    .setColor("#2b2d31")
    .setTitle("✨ Bot Command Dashboard")
    .setDescription(
      `Welcome to the help center!\n\n` +
        `Browse through the pages below to see all available commands and examples.\n\n` +
        `📄 **Page ${page + 1} of ${totalPages}**`,
    )
    .setThumbnail(botAvatarURL)
    .setFooter({
      text: `Requested by ${user.tag}`,
      iconURL: user.displayAvatarURL({ dynamic: true }),
    })
    .setTimestamp();

  for (const [category, commands] of pageCategories) {
    const categoryContent = commands
      .map((cmd) => `${cmd.name}\n${cmd.value}`)
      .join("\n\n");

    embed.addFields({
      name: category,
      value: categoryContent,
      inline: false,
    });
  }

  return embed;
}

// ============================================================
// CREATE BUTTONS
// ============================================================

function generateButtons(page) {
  const previousButton = new ButtonBuilder()
    .setCustomId(`help_previous_${page}`)
    .setLabel("Previous")
    .setEmoji("◀️")
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(page === 0);

  const pageButton = new ButtonBuilder()
    .setCustomId("help_page")
    .setLabel(`${page + 1} / ${totalPages}`)
    .setStyle(ButtonStyle.Primary)
    .setDisabled(true);

  const nextButton = new ButtonBuilder()
    .setCustomId(`help_next_${page}`)
    .setLabel("Next")
    .setEmoji("▶️")
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(page === totalPages - 1);

  return new ActionRowBuilder().addComponents(
    previousButton,
    pageButton,
    nextButton,
  );
}

// ============================================================
// SHOW HELP MENU
// ============================================================

async function sendHelp(interactionOrMessage, user) {
  const embed = generateHelpEmbed(user, client.user.displayAvatarURL(), 0);

  const buttons = generateButtons(0);

  if (interactionOrMessage.isChatInputCommand?.()) {
    await interactionOrMessage.reply({
      embeds: [embed],
      components: [buttons],
    });
  } else {
    await interactionOrMessage.reply({
      embeds: [embed],
      components: [buttons],
    });
  }
}

// ============================================================
// REGISTER SLASH COMMAND
// ============================================================

const helpCommand = new SlashCommandBuilder()
  .setName("help")
  .setDescription("Displays the paginated help dashboard with all commands")
  .setDMPermission(false);

const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

// ============================================================
// READY
// ============================================================

client.once("clientReady", async () => {
  console.log(`🤖 Logged in as ${client.user.tag}!`);

  try {
    console.log("🔄 Refreshing application commands...");

    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID1), {
      body: [helpCommand.toJSON()],
    });

    console.log("✅ Successfully registered /help");
    console.log(`📚 Help menu has ${totalPages} pages.`);
  } catch (error) {
    console.error("❌ Failed to register commands:", error);
  }
});

// ============================================================
// PREFIX COMMAND
// ============================================================

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;

  const content = message.content.toLowerCase().trim();

  if (content === "%help") {
    await sendHelp(message, message.author);
  }
});

// ============================================================
// SLASH COMMAND
// ============================================================

client.on("interactionCreate", async (interaction) => {
  // ----------------------------
  // /help
  // ----------------------------

  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === "help") {
      if (!interaction.guild) return;
      await sendHelp(interaction, interaction.user);
    }

    return;
  }

  // ----------------------------
  // HELP BUTTONS
  // ----------------------------

  if (!interaction.isButton()) return;

  const customId = interaction.customId;

  if (
    !customId.startsWith("help_previous_") &&
    !customId.startsWith("help_next_") &&
    customId !== "help_page"
  ) {
    return;
  }

  if (!interaction.guild) return;

  // Make sure only the original requester can use buttons
  const originalUserId = interaction.message.interaction?.user?.id;

  if (originalUserId && interaction.user.id !== originalUserId) {
    return interaction.reply({
      content: "❌ You cannot control someone else's help menu.",
      ephemeral: true,
    });
  }

  let currentPage = 0;

  if (customId.startsWith("help_previous_")) {
    currentPage = parseInt(customId.replace("help_previous_", "")) - 1;
  }

  if (customId.startsWith("help_next_")) {
    currentPage = parseInt(customId.replace("help_next_", "")) + 1;
  }

  if (currentPage < 0) currentPage = 0;

  if (currentPage >= totalPages) {
    currentPage = totalPages - 1;
  }

  const embed = generateHelpEmbed(
    interaction.user,
    client.user.displayAvatarURL(),
    currentPage,
  );

  const buttons = generateButtons(currentPage);

  await interaction.update({
    embeds: [embed],
    components: [buttons],
  });
});

// ============================================================
// LOGIN
// ============================================================

require("./modules/botLock").attachClientLockGuard(client, "help.js", { scope: "utility" });
client.login(process.env.DISCORD_TOKEN);
