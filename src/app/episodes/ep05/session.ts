import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { wireSouthLine } from './southLine.ts';

export const stage = 'scenes';

type Services = Pick<SessionServices, 'level' | 'game' | 'events' | 'interactions' | 'player' | 'camera' | 'ui' |
  'speech' | 'squad' | 'npcs' | 'creature' | 'dialogue' | 'voicePlayer' | 'debugJump' | 'audio' | 'ending'>;

export function wire(s: Services): SessionHooks {
  const { level, game, events, interactions, player, camera, ui, creature, dialogue, audio } = s;
  const south = wireSouthLine({
    level, game, events, interactions, player, camera, ui, speech: s.speech!, squad: s.squad!, npcs: s.npcs!,
    creature, hasLine: id => dialogue.hasLine(id),
    excerpt: (id, offset, duration) => s.voicePlayer!.radioExcerpt(dialogue.line(id), offset, duration),
    jump: s.debugJump,
    sound: (id, gain) => { audio.play(id, { bus: 'sfx', gain, reverb: 0.38 }); },
    ending: s.ending,
  });
  return {
    gates: {
      squadReady: () => south.squadReady(),
      squadVisible: () => !!game.flags.sl_done_south,
    },
    update: dt => south.update(dt),
    dispose: () => south.dispose(),
  };
}
