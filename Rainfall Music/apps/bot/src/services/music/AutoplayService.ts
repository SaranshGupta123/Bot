import { Player, Track } from 'lavalink-client';
import { createScopedLogger } from '@rainfall/shared';
import type { MusicManager } from './MusicManager';

const log = createScopedLogger('AutoplayService');

function normalizeTitle(title: string): string {
  return (title || '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export class AutoplayService {
  constructor(private musicManager: MusicManager) {}

  public async getSuggestions(player: Player, count: number = 5): Promise<Track[]> {
    // CRITICAL FIX: On emptyQueue, lavalink-client often moves current -> previous[0], leaving current == null!
    const seedTrack =
      player.queue.current ||
      player.queue.previous?.[0] ||
      player.get<Track>('lastPlayedTrack');
    if (!seedTrack) return [];

    try {
      const requester = (seedTrack.userData as any)?.requester || {
        id: 'autoplay',
        username: 'Autoplay Engine',
      };

      const author = (seedTrack.info.author || '').replace(/\s*-\s*Topic$/i, '').trim();
      const title = (seedTrack.info.title || '').trim();

      const queries = [
        author ? `${author} songs` : `${title} mix`,
        author ? `${author} top tracks` : 'popular music',
      ];

      const seenIds = new Set<string>([
        seedTrack.info.identifier,
        ...(player.queue.previous || []).map((t) => t.info.identifier),
        ...(player.queue.tracks || []).map((t) => t.info.identifier),
      ]);
      const seenTitles = new Set<string>([
        normalizeTitle(seedTrack.info.title),
        ...(player.queue.previous || []).map((t) => normalizeTitle(t.info.title)),
        ...(player.queue.tracks || []).map((t) => normalizeTitle(t.info.title)),
      ]);

      const collected: Track[] = [];
      for (const q of queries) {
        if (collected.length >= count) break;
        const res = await this.musicManager
          .search(q, requester, { timeoutMs: 5000 })
          .catch(() => null);
        if (!res?.tracks?.length) continue;

        for (const t of res.tracks) {
          if (collected.length >= count) break;
          const norm = normalizeTitle(t.info.title);
          if (seenIds.has(t.info.identifier) || (norm && seenTitles.has(norm))) continue;
          if (t.info.isStream) continue;
          seenIds.add(t.info.identifier);
          if (norm) seenTitles.add(norm);
          collected.push(t);
        }
      }

      return collected;
    } catch (err: unknown) {
      log.warn(`Failed to resolve track suggestions for ${seedTrack.info.title}: ${(err as Error).message}`);
      return [];
    }
  }

  public async resolveNextAutoplayTrack(player: Player): Promise<Track | null> {
    const suggestions = await this.getSuggestions(player, 5);
    return suggestions.length > 0 ? suggestions[0] : null;
  }
}
