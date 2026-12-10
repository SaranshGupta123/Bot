// ============================================================================
// SUITE GUARDS & RUNTIME UTILITIES — Error Isolation, Memory-Safe BoundedMap,
// Safe Message Editing & Uptime Formatting for 24/7 Production Stability
// ============================================================================

/**
 * Memory-safe Map that automatically evicts the oldest entries once `maxSize`
 * is exceeded and optionally expires entries older than `ttlMs`.
 */
class BoundedMap extends Map {
  constructor(maxSize = 300, ttlMs = 0) {
    super();
    this.maxSize = Math.max(10, Number(maxSize) || 300);
    this.ttlMs = Math.max(0, Number(ttlMs) || 0);
    this._timestamps = new Map();
  }

  set(key, value) {
    if (this.has(key)) {
      super.delete(key);
    }
    super.set(key, value);
    if (this.ttlMs > 0) this._timestamps.set(key, Date.now());
    while (this.size > this.maxSize) {
      const oldest = this.keys().next().value;
      super.delete(oldest);
      this._timestamps.delete(oldest);
    }
    return this;
  }

  get(key) {
    if (!super.has(key)) return undefined;
    if (this.ttlMs > 0) {
      const ts = this._timestamps.get(key) || 0;
      if (Date.now() - ts > this.ttlMs) {
        super.delete(key);
        this._timestamps.delete(key);
        return undefined;
      }
    }
    return super.get(key);
  }

  delete(key) {
    this._timestamps.delete(key);
    return super.delete(key);
  }

  clear() {
    this._timestamps.clear();
    return super.clear();
  }
}

/**
 * Safely edits a Discord message (ignores deleted/null messages without throwing).
 */
async function safeEdit(msg, payload) {
  if (!msg || typeof msg.edit !== "function") return null;
  try {
    return await msg.edit(payload);
  } catch {
    return null;
  }
}

/**
 * Wraps `client.on(event, listener)` so EVERY async listener attached by any
 * module automatically catches unhandled rejections, logs cleanly with the event
 * name, and prevents a single Discord API error from crashing or stalling the bot.
 */
function installSafeListenerGuard(client) {
  if (!client || client.__safeListenerGuardInstalled) return client;
  const origOn = client.on.bind(client);

  client.on = function guardedOn(eventName, listener) {
    if (typeof listener !== "function") return origOn(eventName, listener);
    const wrapped = function safeEventHandler(...args) {
      try {
        const res = listener.apply(this, args);
        if (res && typeof res.then === "function") {
          res.catch((err) => {
            const code = err?.code ? ` (code ${err.code})` : "";
            console.error(`⚠️ [SuiteGuard:${String(eventName)}]${code} ${err?.message || err}`);
            // If an interaction failed before acknowledging, politely reply ephemerally
            const first = args[0];
            if (
              first &&
              typeof first.isRepliable === "function" &&
              first.isRepliable() &&
              !first.replied &&
              !first.deferred
            ) {
              first.reply({ content: "⚠️ Something went wrong while running that action. Please try again.", ephemeral: true }).catch(() => {});
            }
          });
        }
        return res;
      } catch (err) {
        console.error(`⚠️ [SuiteGuard:${String(eventName)}] ${err?.message || err}`);
      }
    };
    return origOn(eventName, wrapped);
  };

  client.__safeListenerGuardInstalled = true;
  return client;
}

function formatUptime(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(" ");
}

module.exports = {
  BoundedMap,
  safeEdit,
  installSafeListenerGuard,
  formatUptime,
};
