import { VoiceState } from 'discord.js';
import { createScopedLogger } from '@rainfall/shared';
import type { RainfallClient } from '../client/RainfallClient';

const log = createScopedLogger('VoiceStateUpdate');

export async function onVoiceStateUpdate(
  oldState: VoiceState,
  newState: VoiceState,
  client: RainfallClient
): Promise<void> {
  const guildId = newState.guild.id;

  // NOTE: Do NOT call lavalink.sendRawData here — apps/bot/src/index.ts already forwards
  // every raw Discord VOICE_STATE_UPDATE & VOICE_SERVER_UPDATE packet to Lavalink.
  // Sending it twice caused voice session desyncs and random playback stops!

  const player = client.musicManager.getPlayer(guildId);
  if (!player) return;

  // Handle bot's own voice state change (moved or disconnected)
  if (newState.id === client.user?.id) {
    if (!newState.channelId) {
      // Bot was disconnected from voice
      if (client.musicManager.isIntentionallyDestroyed(guildId)) return;

      const guildCfg = await client.databaseService.getGuildConfig(guildId).catch(() => null);
      if (guildCfg?.twentyFourSeven && oldState.channelId) {
        log.warn(`Bot was disconnected while 24/7 is active in guild [${guildId}] — rejoining in 3s...`);
        const rejoinChId = oldState.channelId;
        setTimeout(async () => {
          const livePlayer = client.musicManager.getPlayer(guildId);
          if (!livePlayer || client.musicManager.isIntentionallyDestroyed(guildId)) return;
          try {
            livePlayer.voiceChannelId = rejoinChId;
            await livePlayer.connect();
            if (!livePlayer.playing && !livePlayer.paused && (livePlayer.queue.current || livePlayer.queue.tracks.length > 0)) {
              await livePlayer.play().catch(() => {});
            }
            log.info(`Rejoined 24/7 voice channel [${rejoinChId}] in guild [${guildId}].`);
          } catch (err: unknown) {
            log.warn(`24/7 rejoin failed in guild [${guildId}]: ${(err as Error).message}`);
          }
        }, 3000).unref();
        return;
      }

      log.info(`Bot was disconnected from voice channel in guild [${guildId}], cleaning up player.`);
      client.musicManager.markIntentionalDestroy(guildId);
      await player.destroy().catch(() => {});
      return;
    }

    // Bot was moved to a different voice channel — sync channel ID without stopping playback
    if (newState.channelId !== player.voiceChannelId) {
      player.voiceChannelId = newState.channelId;
      log.info(`Bot moved to voice channel [${newState.channelId}] in guild [${guildId}].`);
    }
  }

  // Check if bot is left alone in voice channel (use 3-minute grace period instead of instant destroy!)
  if (player.voiceChannelId) {
    const voiceChannel = newState.guild.channels.cache.get(player.voiceChannelId);
    if (voiceChannel && voiceChannel.isVoiceBased()) {
      const nonBotMembers = voiceChannel.members.filter((m) => !m.user.bot);
      if (nonBotMembers.size > 0) {
        client.musicManager.clearEmptyChannelTimer(guildId);
      } else {
        const guildCfg = await client.databaseService.getGuildConfig(guildId).catch(() => null);
        if (!guildCfg?.twentyFourSeven) {
          log.info(`Voice channel empty in guild [${guildId}] — starting 3-minute grace timer before disconnect.`);
          client.musicManager.scheduleEmptyChannelDestroy(guildId, 180_000);
        }
      }
    }
  }
}
