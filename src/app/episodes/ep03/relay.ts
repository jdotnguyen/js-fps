import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { wireRelayClimax } from './relayClimaxWiring.ts';
import { setHandedItem } from '../../../ai/carriedProps.ts';
import { subtitleDuration } from '../../../dialogue/library.ts';

export function wire(s: Pick<SessionServices, 'events' | 'audio' | 'game' | 'speech' | 'npcs' | 'player' | 'dialogue' | 'toasts' | 'gameHost'>): SessionHooks {
  const { events, audio, game, player } = s;
  const offRelay = wireRelayClimax({
    events,
    audio,
    isPlaying: () => game.mode === 'playing',
    sayLine: (lineId) => s.speech?.say(lineId)?.done,
    // A line nobody can say holds the scene as long as its subtitle (ep03-relay-finale-polish D2).
    lineSeconds: (lineId) => (s.dialogue.hasLine(lineId) ? subtitleDuration(s.dialogue.line(lineId).text, s.dialogue.line(lineId).minDuration) : 0),
    npc: (action, step) => s.npcs?.command(action, step),
    hasNpc: (id) => s.npcs?.has(id) ?? false,
    actor: id => {
      const actor = s.npcs?.actor(id, false);
      return actor ? { x: actor.position.x, z: actor.position.z, pose: actor.body.poseName, moving: actor.moving } : null;
    },
    player: () => player.body,
    // Okafor's notebook in Mina's hand (ep03-left-outside D10).
    carry: (id, item, held) => {
      const body = s.npcs?.actor(id, false)?.body;
      if (body) setHandedItem(body, item, held);
    },
    onShake: (intensity, duration) => {
      events.emit('camera:shake', { amount: intensity, seconds: duration });
    },
    onToast: (title, detail) => s.toasts?.show(title, detail),
    prepareCredits: () => s.gameHost.prepareCredits?.(),
    onEpisodeComplete: () => {
      // The game host saves before the roll and releases the session once the credits cover it.
      s.gameHost.leadOut?.(1.2);
      s.gameHost.endEpisode?.({ instant: true });
    },
  });
  return { dispose: offRelay };
}
