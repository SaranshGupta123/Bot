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
        name: "📍 Dedicated Per-Bot Channel Router (`%setchannel`) (Admin)",
        value:
          "Throw ANY bot's messages ONLY into its own dedicated channel (`gamestats`, `memes`, `truthordare`, `shipping`, `confessions`, `drawing`, `games`, `analytics`, `levelup`, `study`, `giveaway`, `poll`, `welcome`, `alllogs`, etc.)!\n" +
          "**Examples:**\n" +
          "`%setchannel create all` *(auto-creates & binds dedicated channels for every bot!)*\n" +
          "`%setchannel memes #memes` · `%setchannel shipping #shipping` · `%setchannel drawing #art`\n" +
          "`%setchannel lock memes on` · `%setchannel lock all on` *(strictly block commands outside assigned channel)*\n" +
          "`%setchannel list` · `%setchannel clear memes` · `%setchannel clear all`",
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

  {
    id: "gamestats",
    emoji: "🎯",
    shortLabel: "Gaming Stats & Links",
    title: "🎯 Live Gaming Stats & Account Connect (Val, Genshin, MC, COD+)",
    summary: "Connect your Valorant, Genshin Impact, Minecraft, Call of Duty, Roblox, Steam, Clash Royale or any custom game once and pull live stats anytime.",
    commands: [
      {
        name: "🔗 Connect & Manage Games (`%gconnect` · `%link` · `%unlink`) (Everyone)",
        value:
          "Pick games from an interactive dropdown + modal OR link directly in 1 line!\n" +
          "**Examples:**\n" +
          "`%gconnect` *(interactive game selector + popup modal)*\n" +
          "`%link val TenZ#0505 na` · `%link genshin 800000001` · `%link mc Notch`\n" +
          "`%link cod Ghost#1234567 atvi` · `%link roblox Builderman` · `%link custom FreeFire 998877`\n" +
          "`%gset cod Crimson II | 2.4 K/D | Warzone` · `%unlink val`",
      },
      {
        name: "📊 Live Game Stat Lookups (Everyone)",
        value:
          "Pull live stats for yourself, any `@User` who connected, or any direct tag/UID!\n" +
          "**Examples:**\n" +
          "`%genshin` · `%genshin 800000001` *(Live AR, World Lv, Spiral Abyss & Achievements)*\n" +
          "`%mc` · `%mc Notch` *(Live UUID, 3D Skin Render + optional Hypixel stats)*\n" +
          "`%roblox Builderman` *(Live Avatar, Friends, Followers & Created date)*\n" +
          "`%val` · `%val TenZ#0505 na` · `%cod` · `%steam` · `%clash #2PP`",
      },
      {
        name: "🪪 Universal Gamer Card, Server Squads & Staff (`%gamer` · `%gamers`) (Everyone / Admin)",
        value:
          "View all linked games on one card with 1-click Live Fetch buttons, or find squadmates!\n" +
          "**Examples:**\n" +
          "`%gamer` · `%gamer @User` · `%gamers` · `%gamers val` · `%gamers genshin`\n" +
          "**Admin:** `%gadmin status` · **Whitelist:** `%gadmin unlink @User all`",
      },
    ],
  },

  {
    id: "memes",
    emoji: "😂",
    shortLabel: "Meme Bot & Generator",
    title: "😂 JS Meme Bot, Custom Meme Maker & Auto-Memes",
    summary: "Live SFW memes by category/subreddit, interactive meme maker (24+ templates), avatar captioner, Meme Battles, Vault & Auto-Meme scheduler.",
    commands: [
      {
        name: "😂 Live Memes & Categories (`%meme` · `%memecats`) (Everyone)",
        value:
          "Fetch fresh SFW memes with **🔄 Next**, **❤️ Upvote**, **⭐ Save**, and **🎲 Surprise** buttons!\n" +
          "**Examples:**\n" +
          "`%meme` · `%meme gaming` · `%meme anime` · `%meme coding` · `%meme desi`\n" +
          "`%meme wholesome` · `%meme animals` · `%meme ProgrammerHumor` · `%memecats`",
      },
      {
        name: "🎨 Custom Meme Maker & Avatar Captioner (`%mememaker` · `%makememe` · `%caption`) (Everyone)",
        value:
          "Generate custom PNG memes from 24+ templates or caption ANY user's avatar / uploaded image!\n" +
          "**Examples:**\n" +
          "`%mememaker` *(interactive template dropdown + text modal)* · `%memetemplates`\n" +
          "`%makememe drake Studying | Playing Ranked` · `%caption @Friend When Wi-Fi drops | During Clutch`",
      },
      {
        name: "⚔️ Meme Battles, Vault, Jokes & Auto-Memes (Everyone / Admin)",
        value:
          "Host 45s Meme Battles, save favorites, climb the Meme Lord leaderboard, or auto-post memes!\n" +
          "**Examples:**\n" +
          "`%memebattle` · `%memebattle gaming` · `%memefavs` · `%memelb`\n" +
          "`%dadjoke` · `%roast @User` · `%compliment @User`\n" +
          "**Admin:** `%automeme set #memes 60 random` · `%automeme now` · `%automeme status` · `%automeme off`",
      },
    ],
  },

  {
    id: "truthordare",
    emoji: "🎭",
    shortLabel: "Truth or Dare Bot",
    title: "🎭 Truth or Dare, Party Lobby, WYR, NHIE & Paranoia",
    summary: "Interactive Truth or Dare with completion streaks, Spin-the-Bottle party lobby, Would You Rather, Never Have I Ever, Paranoia & custom server prompts.",
    commands: [
      {
        name: "🟢🔴 Truth, Dare & Random (`%truth` · `%dare` · `%tod` · `%randomtod`) (Everyone)",
        value:
          "Play solo or challenge `@User` with **🟢 Truth**, **🔴 Dare**, **🎲 Random**, **✅ Done!**, and **🐔 Chicken Out** buttons!\n" +
          "**Examples:**\n" +
          "`%truth` · `%dare` · `%truth @Friend` · `%dare @Friend` · `%randomtod` · `%tod`",
      },
      {
        name: "🍾 Party Modes: Spin the Bottle, WYR, NHIE & Paranoia (Everyone)",
        value:
          "Host multiplayer Spin-the-Bottle lobbies, live-voted Would You Rather / Never Have I Ever, or 50/50 Coin-Flip Paranoia!\n" +
          "**Examples:**\n" +
          "`%tod party` *(multiplayer Spin the Bottle)* · `%wyr` · `%nhie` · `%paranoia @Friend`",
      },
      {
        name: "✨ Custom Prompts, Leaderboard & Admin Controls (Everyone / Admin / Whitelist)",
        value:
          "Add inside-joke server prompts, track streaks & points, or configure server rating (`pg` / `pg13`).\n" +
          "**Examples:**\n" +
          "`%tod add truth Who has the worst sleep schedule?` · `%tod custom` · `%tod lb` · `%tod stats @User`\n" +
          "**Admin:** `%tod rating pg13` · `%tod config` · `%tod del <id>` · **Whitelist:** `%tod reset @User|all`",
      },
    ],
  },

  {
    id: "shipping",
    emoji: "💘",
    shortLabel: "Shipping & Marriage",
    title: "💘 Shipping Bot, Soulmate Finder, Marriages & Cute Actions",
    summary: "Ship compatibility meters, custom ship names, daily +2% boosts, Soulmate scanner, Discord Marriages, Love Points, Leaderboards & Reaction GIFs.",
    commands: [
      {
        name: "💘 Shipping, Boosts & Soulmate Finder (`%ship` · `%soulmate` · `%randomship`) (Everyone)",
        value:
          "Calculate compatibility %, ship names, Chemistry/Loyalty/Chaos stats, and boost ships daily (+2%)!\n" +
          "**Examples:**\n" +
          "`%ship @User1 @User2` · `%ship @User` · `%ship Naruto | Hinata`\n" +
          "`%soulmate` · `%soulmate @User` · `%randomship` · `%shiplb`",
      },
      {
        name: "💍 Marriages, Couple Cards & Leaderboards (`%marry` · `%couple` · `%divorce`) (Everyone)",
        value:
          "Propose with Accept/Decline buttons, earn Daily Love Check-In points, upgrade Ring Tiers & set couple bios!\n" +
          "**Examples:**\n" +
          "`%marry @User` · `%couple` · `%couple @User` · `%couple bio Best duo ever!`\n" +
          "`%couplelb` · `%divorce` · **Whitelist:** `%shipadmin status|force-divorce|reset all`",
      },
      {
        name: "🤗 Cute Anime Reaction GIFs (`%hug` · `%kiss` · `%pat` · `%cuddle` · `%slap` · `%bonk`) (Everyone)",
        value:
          "Send live anime GIF reactions with persistent action counters per pair!\n" +
          "**Examples:**\n" +
          "`%hug @Friend` · `%kiss @Partner` · `%pat @Friend` · `%cuddle @Partner` · `%bonk @Friend`",
      },
    ],
  },

  {
    id: "confessions",
    emoji: "🤫",
    shortLabel: "Anonymous Confessions",
    title: "🤫 Anonymous Confession Bot, Private Replies & Approval Queue",
    summary: "100% anonymous confessions via private modal, anonymous thread replies, Relate counter, optional staff approval queue, word filters & ban-by-ID.",
    commands: [
      {
        name: "🤫 Submit & Reply Anonymously (`%confess`) (Everyone)",
        value:
          "Click the **🤫 Submit Anonymous Confession** panel button for a private modal (zero public trace!), click **💬 Reply Anonymously** on any confession thread, or type `%confess <text>` (auto-deletes your message!).\n" +
          "**Examples:**\n" +
          "`%confess` *(opens panel button)* · `%confess I secretly love pineapple on pizza`",
      },
      {
        name: "⚙️ Setup, Approval Queue, Filters & Cooldown (Admin)",
        value:
          "Configure the confessions channel, optional staff review queue, word filters & anti-spam cooldown.\n" +
          "**Examples:**\n" +
          "`%confess setup #confessions #mod-log` · `%confess panel #confessions`\n" +
          "`%confess approval on #mod-log` · `%confess cooldown 30` · `%confess status`\n" +
          "`%confess filter add badword` · `%confess filter list` · `%confess del 12`",
      },
      {
        name: "🛡️ Anonymous Moderation & Safety Audit (Admin / Whitelist)",
        value:
          "Ban troublemakers even by `#ID` without exposing them publicly, or run a private DM safety audit.\n" +
          "**Examples:**\n" +
          "**Admin:** `%confess ban #12` · `%confess ban @User` · `%confess unban @User`\n" +
          "**Whitelist:** `%confess audit 12` *(sends private ToS audit to your DMs)*",
      },
    ],
  },

  {
    id: "drawing",
    emoji: "🎨",
    shortLabel: "Drawing & Pixel Art",
    title: "🎨 Interactive Pixel Studio, r/place Canvas, Vector Art & Gallery",
    summary: "Draw crisp PNG pixel art live with D-pad/Fill/Undo/16 colors, paint together on a 32x32 server r/place canvas, render vector scripts & save to gallery.",
    commands: [
      {
        name: "🎨 Interactive Pixel-Art Studio (`%draw` · `%doodle` · `%pixel`) (Everyone)",
        value:
          "Opens a live PNG canvas (`8`, `12`, `16`, `20`, or `24`) with **⬅️⬆️⬇️➡️ D-Pad**, **🖌️ Paint**, **🪣 Fill**, **🧹 Erase**, **↩️ Undo**, **16-Color Palette**, and **💾 Save Art**!\n" +
          "**Examples:**\n" +
          "`%draw` *(16×16 studio)* · `%draw 24` · `%artprompt` *(random drawing challenge)*",
      },
      {
        name: "🗺️ Server r/place Collaborative 32×32 Canvas (`%place`) (Everyone / Admin)",
        value:
          "Draw pixel-by-pixel with your whole server on a persistent SQLite 32×32 PNG canvas!\n" +
          "**Examples:**\n" +
          "`%place` *(opens live canvas + Paint Pixel button)* · `%place set 15 12 pink`\n" +
          "`%place rect 10 10 14 14 gold` · `%place stats` · **Admin:** `%place clear`",
      },
      {
        name: "🖼️ Vector Shape Canvas & Community Gallery (`%canvas` · `%gallery` · `%artlb`) (Everyone)",
        value:
          "Render 256×256 PNG vector shapes in 1 line, browse saved artworks, and vote with ❤️ Likes!\n" +
          "**Examples:**\n" +
          "`%canvas bg #0f172a; circle 128 128 60 #ec4899; rect 80 180 96 18 gold`\n" +
          "`%gallery` · `%gallery @User` · `%gallery #1` · `%artlb`",
      },
    ],
  },

  {
    id: "aitools",
    emoji: "🧠",
    shortLabel: "AI Tools & Anti-Scam",
    title: "🧠 AI Voice-to-Text, AI Moderation, Anti-Scam & AI Routing",
    summary: "Voice-to-Text audio transcription, AI toxic/harassment detection, Anti-Scam phishing link shield, plus dedicated AI Assistant & AI Image channels.",
    commands: [
      {
        name: "🎙️ Voice-to-Text Bot (`%transcribe` · `%vtt`) (Everyone / Admin)",
        value:
          "Reply to any Discord voice message or attach audio (`.ogg/.mp3/.wav/.m4a`) to transcribe with Gemini AI!\n" +
          "**Examples:**\n" +
          "`%transcribe` · `%transcribe summary` *(transcript + English summary)*\n" +
          "**Admin:** `%vtt auto on #voice-to-text` · `%vtt status` · `%setchannel voicetotext #ch`",
      },
      {
        name: "🤖 AI Moderation Bot (`%aimod`) (Admin)",
        value:
          "Real-time toxicity, hate speech & harassment shield with configurable action (`log|delete|warn|timeout`).\n" +
          "**Examples:**\n" +
          "`%aimod on` · `%aimod action delete` · `%aimod threshold 75`\n" +
          "`%aimod log #ai-mod-logs` · `%aimod check <text>` · `%aimod status`",
      },
      {
        name: "🛡️ Anti-Scam Phishing Shield (`%scam`) & AI Channels (Everyone / Admin)",
        value:
          "Blocks fake Nitro, Steam phishing, lookalike/homoglyph domains & crypto drainers automatically!\n" +
          "**Examples:**\n" +
          "`%scam check <url>` · **Admin:** `%scam on|off` · `%scam action timeout` · `%scam block|allow <domain>`\n" +
          "**Dedicated Channels:** `%setchannel create ai` *(creates AI Assistant, Image Gen, VTT, AI Mod & Anti-Scam channels!)*",
      },
    ],
  },

  {
    id: "creators",
    emoji: "🚀",
    shortLabel: "OBS, YouTube, MC & GitHub",
    title: "🚀 OBS Controller, YouTube Live, Minecraft Bridge & Portfolio",
    summary: "Control OBS Studio, announce YouTube streams/uploads, bridge Minecraft ↔ Discord chat via RCON & showcase GitHub developer portfolios.",
    commands: [
      {
        name: "🎬 OBS Studio Controller (`%obs`) (Whitelist / Owner)",
        value:
          "Control OBS Studio live over OBS-WebSocket v5 (Start/Stop Stream & Recording, Scenes, Mute, Control Deck)!\n" +
          "**Examples:**\n" +
          "`%obs connect ws://127.0.0.1:4455 <pass>` · `%obs panel` · `%obs stream start|stop`\n" +
          "`%obs record start|stop|pause` · `%obs scenes` · `%obs scene Gameplay` · `%obs mute Mic/Aux`",
      },
      {
        name: "📺 YouTube Live Bot (`%yt`) & ⛏️ Minecraft Bridge (`%mcbridge`) (Everyone / Admin)",
        value:
          "Auto-announce YouTube live streams/uploads (zero API key!) & connect Minecraft server chat ↔ Discord!\n" +
          "**Examples:**\n" +
          "`%yt add @Handle #youtube-live @PingRole` · `%yt list` · `%yt latest @Handle` · `%yt check`\n" +
          "`%mcbridge setup #mc-bridge <host> <port> <rcon_pass>` · `%mcbridge players` · `%mcbridge say Hi!`",
      },
      {
        name: "💼 Developer Portfolio & Live GitHub Stats (`%portfolio` · `%github` · `%repo`) (Everyone)",
        value:
          "Showcase your projects and pull live GitHub stars, repos & languages!\n" +
          "**Examples:**\n" +
          "`%github SaranshGupta123` · `%repo discordjs/discord.js` · `%portfolio @User`\n" +
          "`%portfolio setgithub <user>` · `%portfolio add My Bot | https://... | Node.js | Description`",
      },
    ],
  },

  {
    id: "community",
    emoji: "🎂",
    shortLabel: "Birthdays & Movie Night",
    title: "🎂 Birthday Bot, Movie Night Watch Parties & VC/Giveaways",
    summary: "Automatic daily birthday wishes, Movie Night polls & RSVP watch parties with auto-reminders, plus dedicated channels for every bot.",
    commands: [
      {
        name: "🎂 Birthday Bot (`%bday` · `%birthday`) (Everyone / Admin)",
        value:
          "Register your birthday, view upcoming server birthdays, and receive automatic daily wishes in `#birthdays`!\n" +
          "**Examples:**\n" +
          "`%bday set 14-08` · `%bday set 14-08-2003` · `%bday upcoming` · `%bday check @User`\n" +
          "**Admin:** `%bday channel #birthdays` · `%bday message 🎂 Happy Birthday {user}!`",
      },
      {
        name: "🍿 Movie Night Bot (`%movie` · `%watchparty`) (Everyone)",
        value:
          "Suggest movies, run live button polls, schedule Watch Parties with Going/Maybe RSVPs & auto 15m pings!\n" +
          "**Examples:**\n" +
          "`%movie suggest Interstellar` · `%movie poll` · `%movie poll Movie A | Movie B | Movie C`\n" +
          "`%movie schedule 2026-12-15 21:00 Interstellar` · `%movie upcoming` · `%movie history`",
      },
      {
        name: "📡 1-Click Dedicated Channels for ALL Bots (`%setchannel`) (Admin)",
        value:
          "Create & bind dedicated channels so every bot throws messages ONLY in its own channel!\n" +
          "**Examples:**\n" +
          "`%setchannel create ai` · `%setchannel create creators` · `%setchannel create fun` · `%setchannel create all`\n" +
          "`%setchannel lock all on` *(strictly block commands outside assigned channels)* · `%setchannel list`",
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
