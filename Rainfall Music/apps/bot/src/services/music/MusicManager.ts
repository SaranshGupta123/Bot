import {
  LavalinkManager,
  LavalinkNode,
  Player,
  SearchPlatform,
  SearchResult,
  Track,
} from 'lavalink-client';
import { config } from '@rainfall/config';
import { createScopedLogger } from '@rainfall/shared';
import { LoopMode, AudioFilter } from '@rainfall/types';
import { AutoplayService } from './AutoplayService';
import type { RainfallClient } from '../../client/RainfallClient';

const log = createScopedLogger('MusicManager');

interface CachedSearchEntry {
  result: SearchResult;
  expiresAt: number;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export class MusicManager {
  public lavalink: LavalinkManager;
  public autoplayService: AutoplayService;
  private guildMutexes = new Map<string, Promise<any>>();
  private nodeCooldownUntil = new Map<string, number>();
  private nodeFailureCounts = new Map<string, number>();
  private searchCache = new Map<string, CachedSearchEntry>();
  private recoveringGuilds = new Set<string>();
  private intentionallyDestroyed = new Set<string>();
  private emptyChannelTimers = new Map<string, NodeJS.Timeout>();

  constructor(public client: RainfallClient) {
    this.autoplayService = new AutoplayService(this);

    const nodes = [
      {
        id: config.LAVALINK_NODE_1_ID,
        host: config.LAVALINK_NODE_1_HOST,
        port: config.LAVALINK_NODE_1_PORT,
        authorization: config.LAVALINK_NODE_1_PASSWORD,
        secure: config.LAVALINK_NODE_1_SECURE,
        retryAmount: 15,
        retryDelay: 12000,
        requestSignalTimeoutMS: 10000,
        heartBeatInterval: 30000,
      },
    ];

    if (config.LAVALINK_NODE_2_HOST) {
      nodes.push({
        id: config.LAVALINK_NODE_2_ID || 'Backup-Node-2',
        host: config.LAVALINK_NODE_2_HOST,
        port: config.LAVALINK_NODE_2_PORT || 443,
        authorization: config.LAVALINK_NODE_2_PASSWORD || 'https://discord.gg/mjS5J2K3ep',
        secure: config.LAVALINK_NODE_2_SECURE,
        retryAmount: 15,
        retryDelay: 15000,
        requestSignalTimeoutMS: 10000,
        heartBeatInterval: 30000,
      });
    }

    if (config.LAVALINK_NODE_3_HOST) {
      nodes.push({
        id: config.LAVALINK_NODE_3_ID || 'Backup-Node-3',
        host: config.LAVALINK_NODE_3_HOST,
        port: config.LAVALINK_NODE_3_PORT || 443,
        authorization: config.LAVALINK_NODE_3_PASSWORD || 'https://seretia.link/discord',
        secure: config.LAVALINK_NODE_3_SECURE,
        retryAmount: 15,
        retryDelay: 15000,
        requestSignalTimeoutMS: 10000,
        heartBeatInterval: 30000,
      });
    }

    this.lavalink = new LavalinkManager({
      nodes,
      sendToShard: (guildId: string, payload: any) => {
        const guild = this.client.guilds.cache.get(guildId);
        if (guild) guild.shard.send(payload);
      },
      client: {
        id: config.DISCORD_CLIENT_ID,
        username: 'Rainfall',
      },
      autoSkip: true,
      autoSkipOnResolveError: true,
      playerOptions: {
        defaultSearchPlatform: 'ytmsearch',
        onDisconnect: {
          autoReconnect: true,
          destroyPlayer: false,
        },
        onEmptyQueue: {
          destroyAfterMs: undefined,
          autoPlayFunction: async (player) => {
            const isAutoplay = player.get<boolean>('autoplay');
            if (!isAutoplay) return;
            try {
              const nextTrack = await this.autoplayService.resolveNextAutoplayTrack(player);
              if (nextTrack) {
                log.info(`Autoplay queued next track: ${nextTrack.info.title} in guild ${player.guildId}`);
                await player.queue.add(nextTrack);
              }
            } catch (err: unknown) {
              log.warn(`Autoplay failed in guild [${player.guildId}]: ${(err as Error).message}`);
            }
          },
        },
      },
    });

    this.setupEventListeners();
  }

  public markIntentionalDestroy(guildId: string): void {
    this.intentionallyDestroyed.add(guildId);
    this.clearEmptyChannelTimer(guildId);
    setTimeout(() => this.intentionallyDestroyed.delete(guildId), 10000).unref();
  }

  public isIntentionallyDestroyed(guildId: string): boolean {
    return this.intentionallyDestroyed.has(guildId);
  }

  public clearEmptyChannelTimer(guildId: string): void {
    const existing = this.emptyChannelTimers.get(guildId);
    if (existing) {
      clearTimeout(existing);
      this.emptyChannelTimers.delete(guildId);
    }
  }

  public scheduleEmptyChannelDestroy(guildId: string, delayMs: number = 180_000): void {
    if (this.emptyChannelTimers.has(guildId)) return;
    const timer = setTimeout(async () => {
      this.emptyChannelTimers.delete(guildId);
      const player = this.getPlayer(guildId);
      if (!player || !player.voiceChannelId) return;
      const guild = this.client.guilds.cache.get(guildId);
      const vc = guild?.channels.cache.get(player.voiceChannelId);
      if (vc && vc.isVoiceBased()) {
        const humans = vc.members.filter((m) => !m.user.bot).size;
        if (humans > 0) return; // Someone rejoined during grace period
      }
      const guildCfg = await this.client.databaseService.getGuildConfig(guildId).catch(() => null);
      if (guildCfg?.twentyFourSeven) return;
      log.info(`Voice channel empty for ${Math.round(delayMs / 1000)}s in guild [${guildId}], disconnecting cleanly.`);
      this.markIntentionalDestroy(guildId);
      await player.destroy().catch(() => {});
    }, delayMs);
    timer.unref();
    this.emptyChannelTimers.set(guildId, timer);
  }

  private markNodeFailure(nodeId: string, cooldownMs: number = 60_000): void {
    const fails = (this.nodeFailureCounts.get(nodeId) || 0) + 1;
    this.nodeFailureCounts.set(nodeId, fails);
    const backoff = Math.min(300_000, cooldownMs * Math.min(fails, 5));
    this.nodeCooldownUntil.set(nodeId, Date.now() + backoff);
  }

  private markNodeHealthy(nodeId: string): void {
    this.nodeFailureCounts.delete(nodeId);
    this.nodeCooldownUntil.delete(nodeId);
  }

  public getHealthyNodes(): LavalinkNode[] {
    const now = Date.now();
    const allConnected = Array.from(this.lavalink.nodeManager.nodes.values()).filter(
      (n) => n.connected
    );
    if (allConnected.length === 0) return [];

    // Prefer leastUsedNodes ordering, with non-cooled-down nodes strictly first
    const orderedIds = this.lavalink.nodeManager
      .leastUsedNodes()
      .filter((n) => n.connected)
      .map((n) => n.id);

    const sorted = [...allConnected].sort((a, b) => {
      const aCool = (this.nodeCooldownUntil.get(a.id) || 0) > now ? 1 : 0;
      const bCool = (this.nodeCooldownUntil.get(b.id) || 0) > now ? 1 : 0;
      if (aCool !== bCool) return aCool - bCool;
      const ai = orderedIds.indexOf(a.id);
      const bi = orderedIds.indexOf(b.id);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });

    return sorted;
  }

  private async migratePlayersFromDeadNode(deadNodeId: string): Promise<void> {
    const healthyNodes = this.getHealthyNodes().filter((n) => n.id !== deadNodeId);
    if (healthyNodes.length === 0) {
      log.warn(`Node [${deadNodeId}] disconnected and no healthy backup nodes are currently available.`);
      return;
    }

    const targetNode = healthyNodes[0];
    const affectedPlayers = Array.from(this.lavalink.players.values()).filter(
      (p) => p.node?.id === deadNodeId
    );

    if (affectedPlayers.length === 0) return;
    log.info(`Migrating ${affectedPlayers.length} active player(s) from dead node [${deadNodeId}] -> [${targetNode.id}]...`);

    for (const oldPlayer of affectedPlayers) {
      const guildId = oldPlayer.guildId;
      if (this.recoveringGuilds.has(guildId)) continue;
      this.recoveringGuilds.add(guildId);

      try {
        const voiceChannelId = oldPlayer.voiceChannelId;
        const textChannelId = oldPlayer.textChannelId;
        if (!voiceChannelId || !textChannelId) continue;

        const currentTrack = oldPlayer.queue.current || oldPlayer.get<Track>('lastPlayedTrack') || null;
        const remainingTracks = [...(oldPlayer.queue.tracks || [])];
        const position = Math.max(0, Number(oldPlayer.position || 0));
        const volume = oldPlayer.volume || 100;
        const repeatMode = oldPlayer.repeatMode;
        const autoplay = Boolean(oldPlayer.get<boolean>('autoplay'));
        const activeFilters = oldPlayer.get<AudioFilter[]>('activeFilters') || [];

        this.markIntentionalDestroy(guildId);
        await oldPlayer.destroy().catch(() => {});

        const newPlayer = this.lavalink.createPlayer({
          guildId,
          voiceChannelId,
          textChannelId,
          node: targetNode.id,
          selfDeaf: true,
          selfMute: false,
          volume,
        });

        newPlayer.set('autoplay', autoplay);
        newPlayer.set('activeFilters', activeFilters);
        if (repeatMode) await newPlayer.setRepeatMode(repeatMode).catch(() => {});
        await newPlayer.connect();

        // Re-resolve current track on the healthy node so playback resumes smoothly
        if (currentTrack) {
          const requester = (currentTrack.userData as any)?.requester || { id: 'system', username: 'Rainfall' };
          const reResolved = await this.resolveTrackFallback(currentTrack, requester, targetNode);
          if (reResolved) {
            reResolved.userData = currentTrack.userData || { requester };
            await newPlayer.queue.add(reResolved);
          }
        }

        if (remainingTracks.length > 0) {
          await newPlayer.queue.add(remainingTracks);
        }

        if (newPlayer.queue.tracks.length > 0) {
          await newPlayer.play({
            clientTrack: undefined,
            noReplace: false,
          });
          if (position > 3000 && currentTrack && !currentTrack.info.isStream) {
            setTimeout(() => {
              newPlayer.seek(position).catch(() => {});
            }, 1200).unref();
          }
          log.info(`Successfully migrated player for guild [${guildId}] to [${targetNode.id}] at ${Math.round(position / 1000)}s!`);
        }
      } catch (err: unknown) {
        log.warn(`Failed migrating player for guild [${guildId}]: ${(err as Error).message}`);
      } finally {
        this.recoveringGuilds.delete(guildId);
      }
    }
  }

  private async resolveTrackFallback(
    failedTrack: Track,
    requester: { id: string; username: string; avatar?: string | null },
    preferredNode?: LavalinkNode
  ): Promise<Track | null> {
    const cleanTitle = (failedTrack.info.title || '').replace(/[\[\]()]/g, ' ').trim();
    const author = (failedTrack.info.author || '').trim();
    const query = author && !cleanTitle.toLowerCase().includes(author.toLowerCase())
      ? `${cleanTitle} ${author}`
      : cleanTitle;

    if (!query) return null;

    // Try SoundCloud & YouTube Music fallback (bypasses YouTube cipher/403 blocks!)
    const sources: SearchPlatform[] = ['scsearch', 'ytmsearch', 'ytsearch'];
    const nodes = preferredNode
      ? [preferredNode, ...this.getHealthyNodes().filter((n) => n.id !== preferredNode.id)]
      : this.getHealthyNodes();

    for (const node of nodes) {
      for (const source of sources) {
        try {
          const res = await withTimeout(
            node.search({ query, source }, requester),
            7000,
            `fallback(${node.id}:${source})`
          );
          const candidate = res?.tracks?.find((t) => t.info.identifier !== failedTrack.info.identifier) || res?.tracks?.[0];
          if (candidate) {
            return candidate;
          }
        } catch {
          // Try next source/node
        }
      }
    }
    return null;
  }

  private async recoverBrokenTrack(player: Player, failedTrack: Track | null, reason: string): Promise<void> {
    const guildId = player.guildId;
    if (this.recoveringGuilds.has(guildId)) return;
    this.recoveringGuilds.add(guildId);

    try {
      const errCount = (player.get<number>('consecutiveErrors') || 0) + 1;
      player.set('consecutiveErrors', errCount);

      if (errCount > 4) {
        log.warn(`Too many consecutive playback errors (${errCount}) in guild [${guildId}]; pausing recovery to prevent loop.`);
        player.set('consecutiveErrors', 0);
        return;
      }

      // 1. Try re-resolving the same song via fallback source (e.g. SoundCloud/YTM) once per track
      const retryKey = failedTrack ? `retried:${failedTrack.info.identifier}` : '';
      if (failedTrack && !player.get<boolean>(retryKey)) {
        player.set(retryKey, true);
        log.warn(`Track error/stuck (${reason}) for "${failedTrack.info.title}" in [${guildId}] — attempting fallback stream...`);
        const requester = (failedTrack.userData as any)?.requester || { id: 'system', username: 'Rainfall' };
        const fallbackTrack = await this.resolveTrackFallback(failedTrack, requester);
        if (fallbackTrack && this.getPlayer(guildId)) {
          fallbackTrack.userData = failedTrack.userData || { requester };
          await player.play({ clientTrack: fallbackTrack, noReplace: false });
          log.info(`Recovered "${failedTrack.info.title}" via fallback source [${fallbackTrack.info.sourceName}] in [${guildId}]!`);
          return;
        }
      }

      // 2. Otherwise cleanly skip to next track in queue or autoplay
      if (player.queue.tracks.length > 0) {
        log.info(`Skipping unplayable track and starting next queued track in [${guildId}]...`);
        await player.skip().catch(async () => {
          await player.play().catch(() => {});
        });
      } else if (player.get<boolean>('autoplay')) {
        const nextTrack = await this.autoplayService.resolveNextAutoplayTrack(player);
        if (nextTrack) {
          await player.queue.add(nextTrack);
          await player.play().catch(() => {});
        }
      }
    } catch (err: unknown) {
      log.warn(`Recovery handler error in [${guildId}]: ${(err as Error).message}`);
    } finally {
      this.recoveringGuilds.delete(guildId);
    }
  }

  private setupEventListeners(): void {
    this.lavalink.nodeManager.on('connect', (node) => {
      this.markNodeHealthy(node.id);
      log.info(`Lavalink node [${node.id}] successfully connected!`);
    });

    this.lavalink.nodeManager.on('disconnect', (node, reason) => {
      const code = reason && typeof reason === 'object' ? (reason as any).code : undefined;
      this.markNodeFailure(node.id, code === 4000 ? 180_000 : 60_000);
      if (code === 4000) {
        log.warn(`Lavalink node [${node.id}] rate-limited by remote host (code 4000). Cooling down.`);
      } else {
        log.warn(`Lavalink node [${node.id}] disconnected: ${JSON.stringify(reason)}`);
      }
      // Seamlessly move active players off this dropped node!
      this.migratePlayersFromDeadNode(node.id).catch(() => {});
    });

    this.lavalink.nodeManager.on('error', (node, error) => {
      const fails = this.nodeFailureCounts.get(node.id) || 0;
      this.markNodeFailure(node.id, 60_000);
      // Throttle repetitive 530/connection-refused log spam from dead public nodes
      if (fails < 3 || fails % 10 === 0) {
        log.warn(`Lavalink node [${node.id}] error (#${fails + 1}): ${error.message}`);
      }
    });

    this.lavalink.on('trackStart', async (player, track) => {
      player.set('consecutiveErrors', 0);
      if (track) player.set('lastPlayedTrack', track);
      log.info(`Track started: "${track?.info.title}" [${track?.info.sourceName || 'unknown'}] on [${player.node?.id}] in guild [${player.guildId}]`);
      if (this.client.panelManager) {
        this.client.panelManager.updatePanel(player.guildId, true, true).catch((e) => {
          log.warn(`Panel update warning on trackStart [${player.guildId}]: ${(e as Error).message}`);
        });
      }
    });

    this.lavalink.on('trackEnd', async (player, track, payload) => {
      const reason = (payload as any)?.reason || 'finished';
      log.info(`Track ended (${reason}): "${track?.info.title}" in guild [${player.guildId}]`);
      if (reason === 'loadFailed' && track) {
        await this.recoverBrokenTrack(player, track, 'loadFailed');
        return;
      }
      if (this.client.panelManager) {
        this.client.panelManager.updatePanel(player.guildId, false).catch(() => {});
      }
    });

    this.lavalink.on('trackError', async (player, track, payload) => {
      const msg = (payload as any)?.exception?.message || (payload as any)?.error || 'Track playback error';
      log.warn(`TrackError in [${player.guildId}] ("${track?.info.title}"): ${msg}`);
      if (player.node?.id) this.markNodeFailure(player.node.id, 30_000);
      await this.recoverBrokenTrack(player, track as Track | null, msg);
    });

    this.lavalink.on('trackStuck', async (player, track, payload) => {
      const threshold = (payload as any)?.thresholdMs || 10000;
      log.warn(`TrackStuck (${threshold}ms) in [${player.guildId}] ("${track?.info.title}") — recovering...`);
      await this.recoverBrokenTrack(player, track as Track | null, `stuck>${threshold}ms`);
    });

    (this.lavalink as any).on('playerSocketClosed', async (player: Player, payload: any) => {
      const code = (payload as any)?.code;
      const byRemote = (payload as any)?.byRemote;
      log.warn(`Voice socket closed in [${player.guildId}] (code=${code}, byRemote=${byRemote})`);
      if (this.isIntentionallyDestroyed(player.guildId)) return;

      // Auto-reconnect transient voice websocket drops (4006/4009/4015/1006) without losing queue!
      if (code !== 4014 || byRemote === false) {
        setTimeout(async () => {
          const livePlayer = this.getPlayer(player.guildId);
          if (!livePlayer || !livePlayer.voiceChannelId || this.isIntentionallyDestroyed(player.guildId)) return;
          try {
            await livePlayer.connect();
            if (!livePlayer.playing && !livePlayer.paused && (livePlayer.queue.current || livePlayer.queue.tracks.length > 0)) {
              await livePlayer.play().catch(() => {});
            }
            log.info(`Reconnected voice socket cleanly for guild [${player.guildId}].`);
          } catch (err: unknown) {
            log.warn(`Voice socket reconnect failed for [${player.guildId}]: ${(err as Error).message}`);
          }
        }, 2000).unref();
      }
    });

    this.lavalink.on('playerDestroy', async (player) => {
      this.clearEmptyChannelTimer(player.guildId);
      log.info(`Player destroyed for guild [${player.guildId}]`);
      if (this.client.panelManager) {
        await this.client.panelManager.onPlayerDestroyed(player.guildId).catch(() => {});
      }
    });
  }

  public async init(): Promise<void> {
    try {
      await this.lavalink.init({
        id: this.client.user?.id || config.DISCORD_CLIENT_ID,
        username: this.client.user?.username || 'Rainfall',
      });
      log.info('Lavalink Manager initialized successfully');
    } catch (err: unknown) {
      log.warn(`Lavalink initialization warning (Lavalink node might be offline or starting up): ${(err as Error).message}`);
    }
  }

  /**
   * Acquire a per-guild mutex to serialize modifications to player and queue state
   */
  public async withGuildLock<T>(guildId: string, action: () => Promise<T>): Promise<T> {
    const currentLock = this.guildMutexes.get(guildId) || Promise.resolve();
    let releaseLock: () => void;
    const nextLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    const chain = currentLock.then(() => nextLock);
    this.guildMutexes.set(guildId, chain);

    try {
      await currentLock;
      return await action();
    } finally {
      releaseLock!();
      if (this.guildMutexes.get(guildId) === chain) {
        this.guildMutexes.delete(guildId);
      }
    }
  }

  public getPlayer(guildId: string): Player | undefined {
    return this.lavalink.getPlayer(guildId);
  }

  public async createOrGetPlayer(
    guildId: string,
    voiceChannelId: string,
    textChannelId: string
  ): Promise<Player> {
    this.clearEmptyChannelTimer(guildId);
    let player = this.getPlayer(guildId);

    // If existing player is stranded on a disconnected node, replace it cleanly!
    if (player && !player.node?.connected) {
      log.warn(`Existing player for [${guildId}] was bound to offline node [${player.node?.id}]; recreating on healthy node.`);
      this.markIntentionalDestroy(guildId);
      await player.destroy().catch(() => {});
      player = undefined;
    }

    if (!player) {
      const healthyNodes = this.getHealthyNodes();

      if (healthyNodes.length === 0) {
        log.warn('Attempted to create player but no Lavalink nodes are connected. Triggering auto-reconnect...');
        for (const n of this.lavalink.nodeManager.nodes.values()) {
          try { n.connect(); } catch {}
        }
        throw new Error('Audio streaming cluster is reconnecting. Please retry in 5 seconds.');
      }

      const guildCfg = await this.client.databaseService.getGuildConfig(guildId).catch(() => null);
      const defaultVol = Math.max(10, Math.min(150, guildCfg?.defaultVolume || 100));

      player = this.lavalink.createPlayer({
        guildId,
        voiceChannelId,
        textChannelId,
        node: healthyNodes[0].id,
        selfDeaf: true,
        selfMute: false,
        volume: defaultVol,
      });

      player.set('autoplay', false);
      player.set('activeFilters', []);
      player.set('consecutiveErrors', 0);
      await player.connect();
    } else {
      if (player.voiceChannelId !== voiceChannelId) {
        player.voiceChannelId = voiceChannelId;
        await player.connect();
      } else if (!player.connected) {
        await player.connect();
      }
      player.textChannelId = textChannelId;
    }

    return player;
  }

  /**
   * Resilient multi-node, multi-source search with timeout & short cache.
   * Cascades across healthy nodes and search sources (ytmsearch -> ytsearch -> scsearch)
   * so songs still load even if one Lavalink node or YouTube endpoint is rate-limited.
   */
  public async search(
    query: string,
    requester: { id: string; username: string; avatar?: string | null },
    options: { timeoutMs?: number; skipCache?: boolean } = {}
  ): Promise<SearchResult> {
    const cleanQuery = query.trim();
    if (!cleanQuery) {
      throw new Error('Search query cannot be empty.');
    }

    const timeoutMs = options.timeoutMs ?? 8000;
    const isUrl = /^https?:\/\//i.test(cleanQuery);
    const cacheKey = cleanQuery.toLowerCase();

    if (!options.skipCache) {
      const cached = this.searchCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now() && cached.result?.tracks?.length > 0) {
        return cached.result;
      }
    }

    const healthyNodes = this.getHealthyNodes();
    if (healthyNodes.length === 0) {
      for (const n of this.lavalink.nodeManager.nodes.values()) {
        try { n.connect(); } catch {}
      }
      throw new Error('No Lavalink nodes are currently connected. Reconnecting now — please retry in 5 seconds.');
    }

    const sourcesToTry: Array<SearchPlatform | undefined> = isUrl
      ? [undefined]
      : ['ytmsearch', 'ytsearch', 'scsearch'];

    let lastError: Error | null = null;
    let emptyResult: SearchResult | null = null;

    for (const node of healthyNodes) {
      for (const source of sourcesToTry) {
        try {
          const res = await withTimeout(
            node.search(
              {
                query: cleanQuery,
                source,
              },
              requester
            ),
            timeoutMs,
            `search(${node.id}:${source || 'url'})`
          );

          if (res && res.loadType !== 'error' && res.tracks && res.tracks.length > 0) {
            this.markNodeHealthy(node.id);
            if (this.searchCache.size > 150) {
              const firstKey = this.searchCache.keys().next().value;
              if (firstKey) this.searchCache.delete(firstKey);
            }
            this.searchCache.set(cacheKey, {
              result: res,
              expiresAt: Date.now() + 45_000,
            });
            return res;
          }

          if (res && res.loadType === 'error') {
            lastError = new Error((res as any).exception?.message || 'Lavalink load error');
            log.warn(`Search loadType=error on [${node.id}] (${source || 'url'}): ${lastError.message}`);
            continue;
          }

          if (res) emptyResult = res;
        } catch (err: unknown) {
          lastError = err as Error;
          log.warn(`Search failed on [${node.id}] (${source || 'url'}): ${lastError.message}`);
          this.markNodeFailure(node.id, 30_000);
          // On network/timeout error for this node, move straight to the next healthy node
          if (lastError.message.includes('timed out') || lastError.message.includes('fetch') || lastError.message.includes('ECONN')) {
            break;
          }
        }
      }
    }

    if (emptyResult) return emptyResult;
    throw lastError || new Error(`Could not fetch audio data for "${cleanQuery}" from any Lavalink node.`);
  }

  public async applyFilter(player: Player, filter: AudioFilter): Promise<void> {
    const activeFilters: AudioFilter[] = player.get<AudioFilter[]>('activeFilters') || [];

    switch (filter) {
      case AudioFilter.CLEAR:
        await player.filterManager.resetFilters();
        player.set('activeFilters', []);
        break;

      case AudioFilter.BASSBOOST:
        await player.filterManager.setEQ([
          { band: 0, gain: 0.25 },
          { band: 1, gain: 0.20 },
          { band: 2, gain: 0.15 },
          { band: 3, gain: 0.10 },
          { band: 4, gain: 0.05 },
        ]);
        if (!activeFilters.includes(AudioFilter.BASSBOOST)) activeFilters.push(AudioFilter.BASSBOOST);
        player.set('activeFilters', activeFilters);
        break;

      case AudioFilter.NIGHTCORE:
        await player.filterManager.toggleNightcore();
        if (activeFilters.includes(AudioFilter.NIGHTCORE)) {
          player.set('activeFilters', activeFilters.filter((f) => f !== AudioFilter.NIGHTCORE));
        } else {
          activeFilters.push(AudioFilter.NIGHTCORE);
          player.set('activeFilters', activeFilters);
        }
        break;

      case AudioFilter.VAPORWAVE:
        await player.filterManager.toggleVaporwave();
        if (activeFilters.includes(AudioFilter.VAPORWAVE)) {
          player.set('activeFilters', activeFilters.filter((f) => f !== AudioFilter.VAPORWAVE));
        } else {
          activeFilters.push(AudioFilter.VAPORWAVE);
          player.set('activeFilters', activeFilters);
        }
        break;

      case AudioFilter.KARAOKE:
        await player.filterManager.toggleKaraoke();
        if (activeFilters.includes(AudioFilter.KARAOKE)) {
          player.set('activeFilters', activeFilters.filter((f) => f !== AudioFilter.KARAOKE));
        } else {
          activeFilters.push(AudioFilter.KARAOKE);
          player.set('activeFilters', activeFilters);
        }
        break;

      case AudioFilter.EIGHT_D:
        await player.filterManager.toggleRotation();
        if (activeFilters.includes(AudioFilter.EIGHT_D)) {
          player.set('activeFilters', activeFilters.filter((f) => f !== AudioFilter.EIGHT_D));
        } else {
          activeFilters.push(AudioFilter.EIGHT_D);
          player.set('activeFilters', activeFilters);
        }
        break;

      case AudioFilter.TREMOLO:
        await player.filterManager.toggleTremolo();
        if (activeFilters.includes(AudioFilter.TREMOLO)) {
          player.set('activeFilters', activeFilters.filter((f) => f !== AudioFilter.TREMOLO));
        } else {
          activeFilters.push(AudioFilter.TREMOLO);
          player.set('activeFilters', activeFilters);
        }
        break;

      case AudioFilter.VIBRATO:
        await player.filterManager.toggleVibrato();
        if (activeFilters.includes(AudioFilter.VIBRATO)) {
          player.set('activeFilters', activeFilters.filter((f) => f !== AudioFilter.VIBRATO));
        } else {
          activeFilters.push(AudioFilter.VIBRATO);
          player.set('activeFilters', activeFilters);
        }
        break;

      case AudioFilter.LOW_PASS:
        await player.filterManager.toggleLowPass();
        if (activeFilters.includes(AudioFilter.LOW_PASS)) {
          player.set('activeFilters', activeFilters.filter((f) => f !== AudioFilter.LOW_PASS));
        } else {
          activeFilters.push(AudioFilter.LOW_PASS);
          player.set('activeFilters', activeFilters);
        }
        break;

      default:
        break;
    }
  }
}
