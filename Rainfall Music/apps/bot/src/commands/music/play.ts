import { SlashCommandBuilder } from 'discord.js';
import { CommandCategory } from '@rainfall/types';
import { BaseCommand } from '../BaseCommand';
import { CommandContext } from '../CommandContext';
import { formatDuration, truncateText, createScopedLogger } from '@rainfall/shared';
import type { RainfallClient } from '../../client/RainfallClient';

const log = createScopedLogger('PlayCommand');

export class PlayCommand extends BaseCommand {
  constructor() {
    super({
      name: 'play',
      description: 'Search and play audio from YouTube, SoundCloud, or Spotify',
      category: CommandCategory.MUSIC,
      aliases: ['p'],
      requireVoice: true,
      cooldown: 2,
      slashBuilder: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Play a song or playlist in your voice channel')
        .addStringOption((opt) =>
          opt
            .setName('query')
            .setDescription('Song title, artist, or URL (YouTube, SoundCloud, Spotify)')
            .setRequired(true)
            .setAutocomplete(true)
        ),
    });
  }

  public async execute(ctx: CommandContext, client: RainfallClient): Promise<any> {
    const query = ctx.getString('query');
    if (!query) {
      return ctx.sendError('Query Required', 'Please provide a song title or URL to play!');
    }

    await ctx.defer();

    const voiceChannel = ctx.member.voice.channel;
    if (!voiceChannel) {
      return ctx.sendError('Voice Channel Required', 'You must be in a voice channel to play music.');
    }

    const requester = {
      id: ctx.author.id,
      username: ctx.author.username,
      avatar: ctx.author.avatarURL(),
    };

    try {
      // Perform search BEFORE locking the guild player so slow queries never block skip/pause!
      const result = await client.musicManager.search(query, requester);

      if (!result || !result.tracks || result.tracks.length === 0) {
        return ctx.sendError(
          'No Results Found',
          `Could not find any playable audio for: \`${truncateText(query, 100)}\` across YouTube Music, YouTube & SoundCloud.`
        );
      }

      await client.musicManager.withGuildLock(ctx.guild.id, async () => {
        const player = await client.musicManager.createOrGetPlayer(
          ctx.guild.id,
          voiceChannel.id,
          ctx.channel.id
        );

        const wasAlreadyPlaying = Boolean(player.playing || player.queue.current);

        if (result.loadType === 'playlist') {
          for (const track of result.tracks) {
            track.userData = { requester };
            await player.queue.add(track);
          }

          const playlistTitle = result.playlist?.title || 'Playlist';
          await ctx.sendSuccess(
            'Playlist Enqueued 📜',
            `Added **${result.tracks.length}** tracks from **${playlistTitle}** to the queue.`
          );
        } else {
          const track = result.tracks[0];
          track.userData = { requester };
          await player.queue.add(track);

          if (wasAlreadyPlaying) {
            await ctx.sendSuccess(
              'Track Added to Queue 🎵',
              `Enqueued **[${truncateText(track.info.title, 50)}](${track.info.uri})** [${formatDuration(track.info.duration)}] (Position #${player.queue.tracks.length})`
            );
          } else {
            await ctx.sendSuccess(
              'Starting Playback 🎵',
              `Now playing **[${truncateText(track.info.title, 50)}](${track.info.uri})**`
            );
          }
        }

        if (!player.playing) {
          if (player.paused && player.queue.current) {
            await player.resume();
          } else {
            await player.play();
          }
        }
      });

      // Launch or update interactive voice channel control panel (non-blocking safe)
      await client.panelManager.updatePanel(ctx.guild.id, true).catch(() => {});
    } catch (err: unknown) {
      log.error('Error in play command', err);
      return ctx.sendError('Playback Error', `An error occurred while loading audio: ${(err as Error).message}`);
    }
  }

  public async autocomplete(interaction: any, client: RainfallClient): Promise<any> {
    const focusedValue = interaction.options.getFocused();
    if (!focusedValue || focusedValue.trim().length < 2) {
      return interaction.respond([]);
    }

    try {
      // Strict 2.2s timeout so Discord's 3-second autocomplete window never fails!
      const results = await client.musicManager.search(
        focusedValue,
        {
          id: interaction.user.id,
          username: interaction.user.username,
        },
        { timeoutMs: 2200 }
      );

      if (!results || !results.tracks) {
        return interaction.respond([]);
      }

      const choices = results.tracks.slice(0, 5).map((track) => ({
        name: truncateText(`${track.info.title} - ${track.info.author}`, 100),
        value: truncateText(track.info.uri || track.info.title, 100),
      }));

      return interaction.respond(choices);
    } catch {
      return interaction.respond([]);
    }
  }
}
