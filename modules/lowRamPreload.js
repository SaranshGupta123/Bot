// ============================================================================
// SHARED LOW-RAM PRELOAD FOR ALL DISCORD BOTS
// Loaded via Node `--require /root/Bot/modules/lowRamPreload.js`
// - Automatically applies lean discord.js v14 cache limits & sweepers
// - Automatically applies low-RAM SQLite pragmas (1.5 MB page cache, no mmap)
// - Preserves Guilds, Channels, Roles, VoiceStates, Presences (if intent set),
//   and Reactions (if intent set) so zero features break.
// ============================================================================
"use strict";

const Module = require("module");

const patchedExports = new WeakMap();

function hasIntent(intents, bit) {
  if (!intents || !bit) return false;
  if (typeof intents === "number") return (intents & bit) === bit;
  if (Array.isArray(intents)) {
    return intents.some((i) => i === bit || Number(i) === bit);
  }
  return false;
}

function buildLowRamOptions(djs, userOptions = {}) {
  const { Options, GatewayIntentBits } = djs;
  if (!Options || typeof Options.cacheWithLimits !== "function") return userOptions;

  const keepPresences = hasIntent(userOptions.intents, GatewayIntentBits?.GuildPresences);
  const keepReactions = hasIntent(userOptions.intents, GatewayIntentBits?.GuildMessageReactions);

  const limits = {
    ...Options.DefaultMakeCacheSettings,
    MessageManager: 15,
    GuildMessageManager: 15,
    DMMessageManager: 10,
    ReactionManager: keepReactions ? 25 : 0,
    ReactionUserManager: keepReactions ? 25 : 0,
    PresenceManager: keepPresences ? 200 : 0,
    StageInstanceManager: 0,
    GuildStickerManager: 0,
    GuildScheduledEventManager: 0,
    ThreadMemberManager: 0,
    AutoModerationRuleManager: 0,
    ApplicationCommandManager: 0,
    BaseGuildEmojiManager: 0,
    GuildEmojiManager: 0,
    GuildInviteManager: 0,
    GuildBanManager: 0,
  };

  const defaultSweepers = {
    ...Options.DefaultSweeperSettings,
    messages: {
      interval: 120, // sweep every 2 min
      lifetime: 180, // drop cached messages > 3 min old
    },
    users: {
      interval: 600,
      filter: () => (user) => user.bot || user.id !== user.client?.user?.id,
    },
    threads: {
      interval: 300,
      lifetime: 300,
    },
    ...(keepReactions
      ? {}
      : {
          reactions: {
            interval: 180,
            filter: () => () => true,
          },
        }),
  };

  return {
    ...userOptions,
    makeCache: userOptions.makeCache || Options.cacheWithLimits(limits),
    sweepers: userOptions.sweepers
      ? { ...defaultSweepers, ...userOptions.sweepers }
      : defaultSweepers,
  };
}

const origLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  const exported = origLoad.apply(this, arguments);

  const isDjs =
    request === "discord.js" ||
    (typeof request === "string" && request.endsWith("/discord.js"));
  if (isDjs && exported && typeof exported.Client === "function") {
    if (!patchedExports.has(exported)) {
      const OrigClient = exported.Client;
      const ProxiedClient = new Proxy(OrigClient, {
        construct(target, args, newTarget) {
          const nextArgs = [...args];
          nextArgs[0] = buildLowRamOptions(exported, nextArgs[0] || {});
          return Reflect.construct(target, nextArgs, newTarget);
        },
      });
      try {
        Object.defineProperty(exported, "Client", {
          value: ProxiedClient,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      } catch {
        // Fallback if frozen
      }
      patchedExports.set(exported, exported);
    }
    return exported;
  }

  const isSqlite =
    request === "better-sqlite3" ||
    (typeof request === "string" && request.endsWith("/better-sqlite3"));
  if (isSqlite && typeof exported === "function") {
    if (!patchedExports.has(exported)) {
      const wrapDb = (db) => {
        try {
          db.pragma("cache_size = -1500"); // cap SQLite page cache to ~1.5 MB
          db.pragma("temp_store = FILE");
          db.pragma("mmap_size = 0");
        } catch {
          // Ignore read-only DBs
        }
        return db;
      };
      const ProxiedDb = new Proxy(exported, {
        construct(target, args, newTarget) {
          return wrapDb(Reflect.construct(target, args, newTarget));
        },
        apply(target, thisArg, args) {
          return wrapDb(Reflect.apply(target, thisArg, args));
        },
      });
      patchedExports.set(exported, ProxiedDb);
    }
    return patchedExports.get(exported);
  }

  return exported;
};
