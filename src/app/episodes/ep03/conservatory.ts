import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { wireConservatory } from './conservatoryWiring.ts';
import { CONSERVATORY_ENCOUNTER_SAMPLES } from '../../audioSamplePlan.ts';

export function wire(s: Pick<SessionServices, 'events' | 'level' | 'npcs' | 'audio' | 'game' | 'audioStreamer'>): SessionHooks {
  const { events, level, audio, game } = s;
  const cleanups: Array<() => void> = [];
  cleanups.push(events.on('conservatory:entered', () => s.audioStreamer?.promote(CONSERVATORY_ENCOUNTER_SAMPLES)));
  // On a checkpoint load or jump the squad can still be at the foot of the stairs
  // when the sanctuary walk takes control. Keep a live arrival through the lock.
  cleanups.push(events.on('conservatory:sanctuary', ({ beat }) => {
    if (beat === 'leave_bench') {
      const clearing = level.anchor('cons_clearing');
      const actor = s.npcs?.actor('giles', false);
      actor?.benchRadio('stow');
      if (clearing) actor?.leaveBench(clearing.pos);
      return;
    }
    if (beat === 'radio_up' || beat === 'radio_down') {
      s.npcs?.actor('giles', false)?.benchRadio(beat === 'radio_up' ? 'draw' : 'stow');
      return;
    }
    if (beat !== 'walk') return;
    const giles = s.npcs?.actor('giles');
    const entry = level.anchor('cons_giles_entry');
    if (giles && entry && giles.position.y < entry.pos.y - 2) giles.place(entry.pos, entry.yaw);
  }));
  cleanups.push(events.on('conservatory:restore', ({ state }) => {
    if (state !== 'cleared') return;
    const airlock = level.anchor('signals_air_giles');
    if (airlock) s.npcs?.actor('giles')?.place(airlock.pos, airlock.yaw);
  }));
  const cancelBenchRadio = () => s.npcs?.actor('giles', false)?.benchRadio('cancel');
  cleanups.push(events.on('conservatory:restore', cancelBenchRadio));
  const offConservatory = wireConservatory({
    events,
    audio,
    isPlaying: () => game.mode === 'playing',
  });
  cleanups.push(offConservatory);
  return { dispose() { for (const off of cleanups) off(); } };
}
