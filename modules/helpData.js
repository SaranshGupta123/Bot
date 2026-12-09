// ============================================================================
// SHARED HELP CATALOG WITH PROPER EXAMPLES FOR EVERY COMMAND
// Used by help.js (Bot 1) and help2.js (Bot 2)
// Every command includes clear access tier + copy-pasteable real examples.
// ============================================================================

const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} = require("discord.js");

const HELP_CATEGORIES = [
  {
    id: "study",
    emoji: "📚",
    shortLabel: "Study & Focus Bot",
    title: "📚 Study, Focus & Role-Lock DND Bot",
    summary: "Pomodoro timers, Role-Lock DND Mode, leaderboards, focus forest, checklists, exams, flashcards & VC tracking.",
    commands: [
      {
        name: "⏱️ Timers — `%pomo` · `%focus` · `%study start|stop|status|log` (Everyone)",
        value:
          "Interactive timers with **Pause**, **+10m**, and **Finish & Log** buttons.\n" +
          "**Examples:**\n" +
          "`%pomo 25 5 Calculus` *(25m study + 5m break)*\n" +
          "`%focus 45 Coding` · `%study status` · `%study stop`\n" +
          "`%study log 60 Physics` *(log offline study)*",
      },
      {
        name: "🔕 Role-Lock DND Mode — `%dnd` · `%undnd` / `%unfocus` (Everyone)",
        value:
          "Safely backs up your roles to SQLite, strips them while studying, sets `[DND]` nick, enables DND Ping Shield, and restores roles when done OR anytime you click the DM/server unlock button!\n" +
          "**Examples:**\n" +
          "`%dnd 45 Organic Chemistry` · `%study lock 60 Math`\n" +
          "`%undnd` · `%unfocus` · `%study unlock` *(exit & restore roles anytime)*",
      },
      {
        name: "🏆 Leaderboards, Forest & Group Focus (Everyone)",
        value:
          "Track daily/weekly/monthly ranks, daily goals, trees (1 tree per 15m+), check-ins & group rooms.\n" +
          "**Examples:**\n" +
          "`%studylb weekly` · `%studylb daily` · `%studylb streak`\n" +
          "`%study stats @User` · `%forest` · `%goal 120`\n" +
          "`%checkin Finish Chapter 4` · `%study group 45 Exam Prep`",
      },
      {
        name: "📝 To-Do, Exams & Flashcards (Everyone)",
        value:
          "Personal checklists, exam countdowns, and interactive quiz flashcards.\n" +
          "**Examples:**\n" +
          "`%todo add Solve 20 math problems` · `%todo list` · `%todo done 1`\n" +
          "`%exam add 2026-12-20 Final Calculus` · `%exam list`\n" +
          "`%flash add Binary Search complexity? | O(log n)` · `%flash study`",
      },
      {
        name: "⚙️ Study Staff & Admin Controls (Mod / Admin / Whitelist)",
        value:
          "Setup DND channels, Study VCs, hour-milestone rank roles, and emergency role restore.\n" +
          "**Examples:**\n" +
          "**Mod:** `%study grant @User 60 Event` · `%study restore @User`\n" +
          "**Admin:** `%study setupdnd` · `%study hidechannel #gaming #memes`\n" +
          "**Admin:** `%study showchannel #gaming` · `%study setvc #Study-VC`\n" +
          "**Admin:** `%study setlog #study-logs` · `%study addrank 10 @Scholar`\n" +
          "**Whitelist:** `%study reset @User` · `%study reset all`",
      },
    ],
  },

  {
    id: "leveling",
    emoji: "⚡",
    shortLabel: "Leveling & Economy",
    title: "⚡ Leveling, Rank Cards & Coin Economy",
    summary: "Text & Voice XP, PNG rank cards, daily coins, server shop, custom level-up channel, and toggleable level roles.",
    commands: [
      {
        name: "📊 Rank, XP & Leaderboards (Everyone)",
        value:
          "Check your level card, XP progress, and server rankings.\n" +
          "**Examples:**\n" +
          "`%rank` · `%rank @User` · `%xp @User`\n" +
          "`%lb` · `%lb xp` · `%lb voice` · `%lb coins`",
      },
      {
        name: "🪙 Daily Coins, Wallet & Shop (Everyone / Admin)",
        value:
          "Claim daily streak rewards, pay friends, and buy shop roles.\n" +
          "**Examples:**\n" +
          "`%daily` · `%bal` · `%pay @Friend 250`\n" +
          "`%shop` · `%buy 1`\n" +
          "**Admin:** `%shop add 1000 @VIP Custom VIP Role` · `%shop remove 1`",
      },
      {
        name: "📢 Level-Up Channel & System Toggle (Admin)",
        value:
          "Choose which channel gets level-up embeds, turn leveling ON/OFF, or boost XP multiplier.\n" +
          "**Examples:**\n" +
          "`%levelchannel set #level-ups` *(push embeds to one channel)*\n" +
          "`%levelchannel current` · `%levelchannel off` · `%levelchannel status`\n" +
          "`%leveling on` · `%leveling off` · `%leveling multiplier 2` · `%leveling status`",
      },
      {
        name: "🏅 Level Reward Roles & Sensitive XP Reset (Admin / Whitelist)",
        value:
          "Auto-give roles at levels—or disable role rewards anytime without deleting your list!\n" +
          "**Examples:**\n" +
          "**Admin:** `%levelrole add 5 @Active` · `%levelrole remove 5` · `%levelrole list`\n" +
          "**Admin:** `%levelrole disable` · `%levelrole enable`\n" +
          "**Whitelist:** `%xp set @User 5000` · `%xp reset @User`",
      },
    ],
  },

  {
    id: "music",
    emoji: "🎵",
    shortLabel: "Music & 24/7 Radio",
    title: "🎵 Music Player & 24/7 Multi-Song Continuous Radio",
    summary: "Play YouTube, Spotify, Apple Music, Deezer & SoundCloud, add 8D/audio filters, or run an unstoppable 24/7 multi-song radio.",
    commands: [
      {
        name: "▶️ Playback & Queue Controls (Everyone)",
        value:
          "Join a voice channel and play songs or playlists from any platform.\n" +
          "**Examples:**\n" +
          "`%play Kesariya` · `%play https://open.spotify.com/track/...`\n" +
          "`%search Blinding Lights` · `%queue` · `%np`\n" +
          "`%pause` · `%resume` · `%skip` · `%stop` · `%shuffle`",
      },
      {
        name: "🎚️ Audio Effects, Loop & Volume (Everyone)",
        value:
          "Customize playback with 8D spatial audio, bassboost, nightcore, looping & volume.\n" +
          "**Examples:**\n" +
          "`%8d on` · `%8d slow` · `%8d fast` · `%8d off`\n" +
          "`%filter bassboost` · `%filter nightcore` · `%filter off`\n" +
          "`%loop track` · `%loop queue` · `%loop off` · `%volume 80`",
      },
      {
        name: "📻 24/7 Multi-Song Continuous Radio (Mod / Admin)",
        value:
          "Plays multiple songs non-stop forever and auto-rejoins & resumes after bot restarts!\n" +
          "**Examples:**\n" +
          "`%247 on` *(turn on 24/7 mode in your current VC)*\n" +
          "`%247add https://youtube.com/playlist?list=...` · `%247add Lofi Study Beats`\n" +
          "`%247list` · `%247shuffle` · `%247remove 2` · `%247clear` · `%247 off`",
      },
      {
        name: "🌙 24/7 Lofi Bot (`musicBot.js`) (Mod / Whitelist)",
        value:
          "Dedicated Lofi radio stream with whitelist access controls.\n" +
          "**Examples:**\n" +
          "**Mod/Whitelist:** `%lofi` · `%stop`\n" +
          "**Whitelist:** `%grant @User` · `%revoke @User`",
      },
    ],
  },

  {
    id: "perms",
    emoji: "🔐",
    shortLabel: "Permissions (%perms)",
    title: "🔐 4-Tier Permissions & Whitelist System (`%perms`)",
    summary: "Control who can use Member, Mod, Admin, and Sensitive Whitelist commands across ALL bots from one unified system.",
    commands: [
      {
        name: "👀 Check Tiers & Command Access Matrix (Everyone)",
        value:
          "See your current access tier, server role assignments, or which tier unlocks each command.\n" +
          "**Examples:**\n" +
          "`%perms status` *(shows all Whitelist, Admin & Mod roles/users)*\n" +
          "`%perms matrix` *(full permission guide across all bots)*\n" +
          "`%perms check` · `%perms check @User`",
      },
      {
        name: "👑 Give Full / Whitelist Access (Server Owner Only)",
        value:
          "Whitelist unlocks ALL sensitive commands (`%antinuke`, `%backup`, `%ban`, `%study reset`, `%xp reset`, `/panel`, `%logs clear`).\n" +
          "**Examples:**\n" +
          "`%perms addrole whitelist @HeadStaff` · `%perms adduser whitelist @TrustedUser`\n" +
          "`%perms removerole whitelist @HeadStaff` · `%perms removeuser whitelist @User`",
      },
      {
        name: "⚙️ Assign Admin & Mod Roles/Users (Owner / Whitelist)",
        value:
          "Grant Admin (setup/config commands) or Mod (warns, purge, giveaways, 24/7 music) access without giving Discord Administrator.\n" +
          "**Examples:**\n" +
          "`%perms addrole admin @ServerAdmin` · `%perms adduser admin @User`\n" +
          "`%perms addrole mod @Moderator` · `%perms adduser mod @User`\n" +
          "`%perms removerole mod @Moderator`",
      },
    ],
  },

  {
    id: "logs",
    emoji: "📋",
    shortLabel: "Logs & Channel Router",
    title: "📋 All-in-One Server Logger & Embed Channel Router",
    summary: "Log EVERY event in your server and route any feature's embeds into the exact channel you choose.",
    commands: [
      {
        name: "📜 All-in-One Server Logger (`%logs`) (Admin / Whitelist)",
        value:
          "Logs `messages`, `members`, `voice`, `channels`, `roles`, `bans`, `server`, `invites`, and `commands`.\n" +
          "**Examples:**\n" +
          "`%logs setall #all-server-logs` *(log EVERYTHING in 1 command!)*\n" +
          "`%logs set messages #msg-logs` · `%logs set voice #vc-logs`\n" +
          "`%logs toggle voice off` · `%logs toggle all on`\n" +
          "`%logs ignore #staff-chat` · `%logs status`\n" +
          "**Whitelist:** `%logs clear`",
      },
      {
        name: "📍 Global Embed Channel Router (`%setchannel`) (Admin)",
        value:
          "Force any bot feature to send its embeds to a specific channel (`levelup`, `levelcmds`, `study`, `autorole`, `giveaway`, `poll`, `vanity`, `welcome`, `leave`, `alllogs`, `botembeds`).\n" +
          "**Examples:**\n" +
          "`%setchannel levelup #level-ups` · `%setchannel study #study-feed`\n" +
          "`%setchannel giveaway #giveaways` · `%setchannel poll #polls`\n" +
          "`%setchannel list` · `%setchannel clear study` · `%setchannel clear all`",
      },
    ],
  },

  {
    id: "autorole",
    emoji: "🎭",
    shortLabel: "Roles, Policy & Welcome",
    title: "🎭 Strict Whitelist-Only Roles (Bot 1 & Bot 2), Policy & Welcome",
    summary: "No bot ever gives roles automatically unless unlocked! Only Whitelisted users, Server Owner & Global Owner (644230438746980355) can give roles.",
    commands: [
      {
        name: "👑 Give & Remove Roles — Bot 1 Rainfall (`%role` · `%giverole` · `%takerole`) (Whitelist)",
        value:
          "Strictly **Whitelisted / Server Owner / Global Owner (`644230438746980355`) ONLY**! Ordinary admins/members cannot give roles.\n" +
          "**Examples:**\n" +
          "`%role give @User @VIP` · `%giverole @User @VIP @Verified`\n" +
          "`%role remove @User @VIP` · `%takerole @User @VIP` · `%role toggle @User @VIP`\n" +
          "`%role all @Member humans` · `%role removeall @Event all`\n" +
          "`%role list @User` · `%role info @VIP` · `%role allow @User` · `%role access`",
      },
      {
        name: "🌸 Give & Remove Roles — Bot 2 HinataCore (`/role` · `%hrole` · `%role2`) (Whitelist)",
        value:
          "Same strict **Whitelist-Only** role control on **Bot 2** (auto-handles `%role` if Bot 1 isn't in the server!).\n" +
          "**Examples:**\n" +
          "`/role give user:@User role:@VIP` · `/role remove user:@User role:@VIP`\n" +
          "`/role toggle user:@User role:@VIP` · `/role all role:@Member filter:Humans`\n" +
          "`%hrole give @User @VIP` · `%hrole remove @User @VIP` · `%giverole2 @User @VIP`",
      },
      {
        name: "🔒 Global Auto-Role Lockdown Policy (`%rolepolicy`) (Whitelist / Owner)",
        value:
          "ALL automatic role grants (`autorole`, `leveling`, `shop`, `study`, `verification`, `selfroles`, `tagroles`, `quizpanels`) are **LOCKED by default** so nothing gives roles unless a Whitelisted user explicitly unlocks it.\n" +
          "**Examples:**\n" +
          "`%rolepolicy status` *(view all 8 feature locks)*\n" +
          "`%rolepolicy unlock autorole` · `%rolepolicy lock autorole` · `%rolepolicy lock all`",
      },
      {
        name: "🎭 Auto-Role on Join (`%autorole`) (Admin / Whitelist — requires `%rolepolicy unlock autorole`)",
        value:
          "Auto-assign roles on join (stays locked until `%rolepolicy unlock autorole`).\n" +
          "**Examples:**\n" +
          "`%autorole add @Member` · `%autorole remove @Member` · `%autorole bot add @Bots`\n" +
          "`%autorole on` · `%autorole off` · `%autorole delay 5` · `%autorole status` · `%autorole clear`",
      },
      {
        name: "👋 Welcome Embeds & Temporary Join Pings (Admin)",
        value:
          "Send welcome cards (`welcome.js`) and auto-deleting 20s join pings (`ping.js`).\n" +
          "**Examples:**\n" +
          "`%welcome #welcome` · `%welcomestatus` · `%disablewelcome`\n" +
          "`%setwelcome #general` · `%pingstatus` · `%disableping`",
      },
      {
        name: "🚪 Member Leave Logs (`leave.js`) (Admin)",
        value:
          "Track every member who leaves with join date, roles, and user ID.\n" +
          "**Examples:**\n" +
          "`%setleaves #leave-logs` · `/setup-leaves channel:#leave-logs`\n" +
          "`%testleave` · `%disableleaves`",
      },
    ],
  },

  {
    id: "community",
    emoji: "🎫",
    shortLabel: "Tickets, VC & Verify",
    title: "🎫 Tickets, Temp Voice Channels, Verification & Auto-Replies",
    summary: "Interactive support tickets, join-to-create voice rooms, anti-raid verification gate, auto-responders & role quiz panels.",
    commands: [
      {
        name: "🎫 Support Tickets (`%ticket`) (Admin Setup / Mod / Members)",
        value:
          "Create clickable support ticket panels with transcripts and staff claims.\n" +
          "**Examples:**\n" +
          "**Admin:** `%ticket setup #tickets @SupportStaff #ticket-logs`\n" +
          "**Admin:** `%ticket panel #support` · `%ticket stats`\n" +
          "**Mod/Ticket Owner:** `%ticket add @User` · `%ticket remove @User` · `%ticket close`",
      },
      {
        name: "🔊 Join-to-Create Temp VC (`%vc`) (Admin Setup / Members)",
        value:
          "Members join a hub VC to auto-create their own temporary voice channel with Lock/Rename/Limit buttons.\n" +
          "**Examples:**\n" +
          "`%vc setup` *(auto-creates category & Join-to-Create VC)*\n" +
          "`%vc set #Join-To-Create` · `%vc panel #vc-controls`\n" +
          "`%vc enable` · `%vc disable` · `%vc status`",
      },
      {
        name: "🛡️ Verification Gate & Role Quiz Panels (Admin / Whitelist)",
        value:
          "Stop alt accounts & raids with button/age verification and rules quiz role panels.\n" +
          "**Examples:**\n" +
          "**Admin:** `%verify setup #verify @Verified` · `%verify altage 7` *(7-day min age)*\n" +
          "**Whitelist:** `%verify raidmode on` · `%verify raidmode off`\n" +
          "**Whitelist:** `/panel create` · `/panel rule-add` · `/panel question-add` · `/panel post`",
      },
      {
        name: "💬 Custom Auto-Responders (`%ar`) (Admin)",
        value:
          "Make the bot auto-reply whenever someone says a trigger word or phrase.\n" +
          "**Examples:**\n" +
          "`%ar add ip | Join our server at play.example.com!`\n" +
          "`%ar list` · `%ar del ip`",
      },
    ],
  },

  {
    id: "antinuke",
    emoji: "🛡️",
    shortLabel: "Anti-Nuke & Backups",
    title: "🛡️ Anti-Nuke Shield, Backups & Bot Lock (Whitelist — Sensitive)",
    summary: "11-shield Anti-Nuke defense, instant server lockdown, Website Panel whitelist, and full server snapshot backups.",
    commands: [
      {
        name: "🛡️ Anti-Nuke Core Setup & Shield Controls (Whitelist / Owner)",
        value:
          "Protect channels, roles, webhooks, bans, kicks, bots, links, spam & guild settings.\n" +
          "**Examples:**\n" +
          "`%antinuke setup #security-logs` · `%antinuke status`\n" +
          "`%antinuke on` · `%antinuke off` · `%antinuke punish ban` *(or `kick` / `strip`)*\n" +
          "`%antinuke toggle links off` · `%antinuke lockdown on` · `%antinuke lockdown off`",
      },
      {
        name: "☑️ Interactive Module & Important Panel Whitelist (`%whitelist`) (Owner / `644230438746980355`)",
        value:
          "Grant Web/Security Panel access OR open the tick-box panel to choose exact modules (Ban, Kick, Timeout, Change Nickname, Prune, Bot Add, Channel/Role/Server/Webhook/Emoji/Ping/Member) and press **Done**!\n" +
          "**Examples:**\n" +
          "`%whitelist panel @Admin` · `%whitelist panel remove @Admin` · `%whitelist panel list`\n" +
          "`%whitelist add @Mod` *(opens tick-box menu + Whitelist All / Unwhitelist All / ✅ Done)*\n" +
          "`%whitelist show @Mod` · `%whitelist list` · `%whitelist remove @Mod`\n" +
          "`%timeout @User 10m Reason` · `%nick @User NewNick` *(for users ticked with Timeout/Nickname)*",
      },
      {
        name: "💾 Server Snapshots & Recovery (`%backup`) (Whitelist)",
        value:
          "Save roles, channels, categories & permissions and restore your server if nuked.\n" +
          "**Examples:**\n" +
          "`%backup create pre-event` · `%backup list` · `%backup info <id>`\n" +
          "`%backup restore <id>` · `%backup auto on` · `%backup delete <id>`",
      },
      {
        name: "🔒 Bot Lock Manager (`%botlock`) (Admin / Whitelist)",
        value:
          "Prevent duplicate bot responses or inspect active bot process locks.\n" +
          "**Examples:**\n" +
          "**Admin:** `%botlock status` · **Whitelist:** `%botlock clear`",
      },
    ],
  },

  {
    id: "moderation",
    emoji: "🧹",
    shortLabel: "Moderation & Events",
    title: "🧹 Moderation, Warnings, Giveaways & Sticky Messages",
    summary: "Warn cases with auto-escalation, bulk purge, ID ban/unban, reaction giveaways & channel sticky messages.",
    commands: [
      {
        name: "⚠️ Warning System (`%warn` · `%cases` · `%modlog`) (Mod / Admin)",
        value:
          "Issue tracked warnings with case IDs (members can check their own `%cases`).\n" +
          "**Examples:**\n" +
          "`%warn @User Spamming links` · `%cases @User` · `%cases`\n" +
          "`%clearwarn @User 1` · **Admin:** `%modlog #mod-logs`",
      },
      {
        name: "🔨 Purge, Ban & Unban (Mod / Whitelist)",
        value:
          "Bulk-delete up to 100 messages or ban/unban any user even by User ID.\n" +
          "**Examples:**\n" +
          "**Mod:** `%purge 25` · `%purge 50 bots` · `%purge 20 @User`\n" +
          "**Whitelist:** `%ban @User Raiding` · `%ban 123456789012345678 Raid`\n" +
          "**Whitelist:** `%unban 123456789012345678` · `%banstop` · `%banstart`",
      },
      {
        name: "🎉 Giveaways & Sticky Messages (Mod)",
        value:
          "Host timed giveaways (routable via `%setchannel giveaway #ch`) and auto-pinned sticky messages.\n" +
          "**Examples:**\n" +
          "`%giveaway 10m Discord Nitro` · `%giveaway 2h Steam Gift Card`\n" +
          "`%stickstart Please read #rules before chatting!`\n" +
          "`%stickstop`",
      },
    ],
  },

  {
    id: "utilities",
    emoji: "🛠️",
    shortLabel: "Polls, AI & Utilities",
    title: "🛠️ Polls, Vanity, AI Assistant, Invites & Utilities",
    summary: "2–6 option polls, server vanity command, Gemini AI chat/image/video, invite leaderboard, Minecraft status & Server Tag roles.",
    commands: [
      {
        name: "📊 Polls & Vanity (`%poll` · `/poll` · `%vanity`) (Everyone / Admin)",
        value:
          "Create quick 2–6 option polls and display your server vanity invite.\n" +
          "**Examples:**\n" +
          "`%poll Best game tonight? | Valorant | Minecraft | GTA V`\n" +
          "`/poll question:Movie night? option1:Anime option2:Action`\n" +
          "**Admin:** `%poll mode public` · `%poll channel #polls`\n" +
          "`%vanity` · **Admin:** `%vanity channel #vanity-chat`",
      },
      {
        name: "🤖 AI Chat, Memory & Image/Video Gen (Everyone / Admin)",
        value:
          "Chat with memory-powered AI or generate images & videos.\n" +
          "**Examples:**\n" +
          "`@AI-Bot Explain binary search simply` *(mention bot to chat)*\n" +
          "**Admin:** `%teach Our Discord link is discord.gg/rainfall` · `%learnweb Next.js 16`\n" +
          "`%imagine cyberpunk samurai in rain` · `%video ocean waves at sunset`",
      },
      {
        name: "📨 Invites, Channel Finder & Minecraft Status",
        value:
          "Track server invites, find Unicode channels, and monitor live Minecraft servers.\n" +
          "**Examples:**\n" +
          "**Everyone:** `/invites user` · `/invites user member:@User` · `/invites all`\n" +
          "**Whitelist:** `/invites reset member:@User`\n" +
          "**Admin:** `%find announcements` · `/mcstatus setup edition:Java address:play.example.net`",
      },
      {
        name: "🏷️ Server Tag Roles (`gifpic2.js`) & Command Index",
        value:
          "Auto-reward members who equip your Discord Server Tag, plus full command index.\n" +
          "**Examples:**\n" +
          "**Admin:** `%setup 123456789012345678 #tag-logs` · `%autoremove on` · `%sync`\n" +
          "**Everyone:** `%help` · `%help games` · `%help stats` · `%commands`",
      },
    ],
  },

  {
    id: "games",
    emoji: "🎮",
    shortLabel: "Arcade Games & RPG",
    title: "🎮 Arcade Games, Coin Casino, Puzzles & Mini-RPG",
    summary: "Interactive button PvP games, coin casino, Wordle, Hangman, Trivia, 24/7 Counting/Word Chain, Coin Drops & Mini-RPG.",
    commands: [
      {
        name: "⚔️ Multiplayer PvP Button Games (Everyone)",
        value:
          "Play solo vs Bot or challenge friends with optional coin wagers!\n" +
          "**Examples:**\n" +
          "`%ttt @Friend 500` *(or `%ttt` vs Bot)* · `%c4 @Friend 250`\n" +
          "`%rps @Friend 100` *(secret button picks)* · `%quickdraw @Friend 300`",
      },
      {
        name: "🎰 Coin Casino & Risk Games (Everyone — uses `%bal`)",
        value:
          "High-energy button casino games hooked directly into your server wallet.\n" +
          "**Examples:**\n" +
          "`%bj 500` *(Blackjack: Hit/Stand/Double)* · `%mines 200 4` *(4 bombs)*\n" +
          "`%crash 300` *(Cash Out before crash!)* · `%cf 100 heads` · `%slots 150`\n" +
          "`%roulette 200 red` *(or `black`/`green`/`0-36`)* · `%heist 250` *(group vault!)*",
      },
      {
        name: "🧠 Daily Brain, Word & Party Games (Everyone)",
        value:
          "Earn free coins daily with puzzles, trivia, typing races & party prompts.\n" +
          "**Examples:**\n" +
          "`%wordle` · `%hangman` · `%trivia coding` *(general/gaming/anime/science)*\n" +
          "`%scramble` · `%typerace` · `%tod` *(Truth or Dare)* · `%wyr` *(Would You Rather)*",
      },
      {
        name: "🎣 Mini-RPG, Inventory & Leaderboards (Everyone)",
        value:
          "Collect Common→Mythic loot, sell for coins, upgrade gear & climb arcade ranks.\n" +
          "**Examples:**\n" +
          "`%fish` · `%hunt` · `%mine` · `%inv` · `%sell all` · `%upgrade`\n" +
          "`%gamestats @User` · `%gamelb wins` · `%gamelb coins` · `%gamelb wordle`",
      },
      {
        name: "⚙️ 24/7 Channel Games & Staff Controls (Admin / Whitelist)",
        value:
          "Setup self-running community game channels, max bets & sensitive resets.\n" +
          "**Examples:**\n" +
          "**Admin:** `%counting set #counting` · `%wordchain set #word-chain` · `%drops on #general`\n" +
          "**Admin:** `%games status` · `%games maxbet 25000` · `%games channel #games` · `%games on|off`\n" +
          "**Whitelist:** `%games reset @User` · `%games reset all`",
      },
    ],
  },

  {
    id: "analytics",
    emoji: "📊",
    shortLabel: "Server & VC Analytics",
    title: "📊 Server Messages, Channel Stats & VC Time Analytics",
    summary: "Track total server messages till date, per-channel counts, per-member messages & live Voice Channel time across Today, 7 Days, 30 Days & All-Time.",
    commands: [
      {
        name: "👤 Personal & Member Activity (`%stats` · `%activity` · `%me`) (Everyone)",
        value:
          "View Today / 7d / 30d / All-Time messages, live VC time, top channels, active streak & 7-day trend with live switch buttons.\n" +
          "**Examples:**\n" +
          "`%stats` · `%stats @User` · `%stats @User weekly`\n" +
          "`%activity monthly` · `%me daily` · `%messages @User` · `%vctime @User`",
      },
      {
        name: "🌐 Total Server Messages & Channel Stats (`%serverstats` · `%channelstats`) (Everyone)",
        value:
          "See total messages sent till date across the whole server + exact messages sent in EVERY channel.\n" +
          "**Examples:**\n" +
          "`%serverstats` · `%serverstats weekly` · `%serverstats monthly` · `%totalmessages`\n" +
          "`%channelstats` *(all channels ranked)* · `%channelstats #general weekly`",
      },
      {
        name: "🏆 Message, VC & Channel Leaderboards (Everyone)",
        value:
          "Compare rankings across Today, 7 Days, 30 Days & All-Time with clickable timeframe buttons.\n" +
          "**Examples:**\n" +
          "`%msglb` · `%msglb daily` · `%msglb weekly` · `%msglb monthly`\n" +
          "`%vclb` · `%vclb weekly` · `%vclb monthly` · `%channellb all`",
      },
      {
        name: "⚙️ Analytics Backfill, Channel Ignore & Reset (Admin / Whitelist)",
        value:
          "Backfill historical messages across text channels, exclude channels, or wipe data.\n" +
          "**Examples:**\n" +
          "**Admin:** `%stats sync 500` *(backfill up to 500 recent msgs/channel)*\n" +
          "**Admin:** `%stats ignore #bot-spam` · `%stats unignore #bot-spam` · `%stats config`\n" +
          "**Whitelist:** `%stats reset @User` · `%stats reset all`",
      },
    ],
  },
];

function findCategoryIndex(query) {
  if (!query) return 0;
  const q = String(query).toLowerCase().trim();
  if (!q) return 0;

  // Direct numeric page jump: %help 3
  const asNum = parseInt(q, 10);
  if (!Number.isNaN(asNum) && asNum >= 1 && asNum <= HELP_CATEGORIES.length) {
    return asNum - 1;
  }

  // Match by id, label, title, or command keywords
  const exactIdx = HELP_CATEGORIES.findIndex(
    (c) => c.id === q || c.shortLabel.toLowerCase().includes(q) || c.title.toLowerCase().includes(q),
  );
  if (exactIdx !== -1) return exactIdx;

  // 2. Match command header/name first so `%help ban` jumps to Moderation instead of Perms description
  const nameIdx = HELP_CATEGORIES.findIndex((c) =>
    c.commands.some((cmd) => cmd.name.toLowerCase().includes(q)),
  );
  if (nameIdx !== -1) return nameIdx;

  // 3. Fallback: match anywhere inside command description/examples
  const cmdIdx = HELP_CATEGORIES.findIndex((c) =>
    c.commands.some((cmd) => cmd.value.toLowerCase().includes(q)),
  );
  return cmdIdx !== -1 ? cmdIdx : 0;
}

function buildHelpEmbed(user, botAvatarURL, pageIndex) {
  const totalPages = HELP_CATEGORIES.length;
  const safePage = Math.max(0, Math.min(totalPages - 1, Number(pageIndex) || 0));
  const cat = HELP_CATEGORIES[safePage];

  const embed = new EmbedBuilder()
    .setColor("#5865F2")
    .setTitle(`✨ Bot Command Guide — ${cat.title}`)
    .setDescription(
      `${cat.summary}\n` +
        `💡 **Tip:** Use the **dropdown below**, **◀️ / ▶️ buttons**, or type \`%help <topic>\` *(e.g. \`%help study\`, \`%help music\`, \`%help perms\`, \`%help logs\`)*.\n` +
        `📄 **Page ${safePage + 1} of ${totalPages}** · **Tiers:** Everyone · Mod · Admin · Whitelist`,
    )
    .setThumbnail(botAvatarURL)
    .setFooter({
      text: `Requested by ${user.tag} • Page ${safePage + 1}/${totalPages} • Use %perms check to see your tier`,
      iconURL: user.displayAvatarURL({ dynamic: true }),
    })
    .setTimestamp();

  for (const cmd of cat.commands) {
    embed.addFields({
      name: cmd.name.slice(0, 256),
      value: cmd.value.slice(0, 1024),
      inline: false,
    });
  }

  return embed;
}

function buildHelpComponents(userId, pageIndex) {
  const totalPages = HELP_CATEGORIES.length;
  const safePage = Math.max(0, Math.min(totalPages - 1, Number(pageIndex) || 0));

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`help_select_${userId}`)
    .setPlaceholder("📂 Jump directly to a command category...")
    .addOptions(
      HELP_CATEGORIES.map((cat, idx) => ({
        label: `${idx + 1}. ${cat.shortLabel}`,
        description: cat.summary.slice(0, 95),
        value: String(idx),
        emoji: cat.emoji,
        default: idx === safePage,
      })),
    );

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`help_prev_${userId}_${safePage}`)
      .setLabel("Previous")
      .setEmoji("◀️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage === 0),
    new ButtonBuilder()
      .setCustomId(`help_page_${userId}`)
      .setLabel(`Page ${safePage + 1} / ${totalPages}`)
      .setStyle(ButtonStyle.Primary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(`help_next_${userId}_${safePage}`)
      .setLabel("Next")
      .setEmoji("▶️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage === totalPages - 1),
  );

  return [new ActionRowBuilder().addComponents(selectMenu), buttons];
}

module.exports = {
  HELP_CATEGORIES,
  findCategoryIndex,
  buildHelpEmbed,
  buildHelpComponents,
};
