import * as THREE from 'three';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';

export const stage = 'speech';

export function wire(s: Pick<SessionServices, 'audio' | 'level' | 'camera' | 'voicePlayer'>): SessionHooks {
  const { audio, level, camera } = s;
  const voicePlayer = s.voicePlayer!;
  // Room intercoms (overhaul-priya-r08-death D25): each grille relays its source rooms while live.
  audio.clearIntercoms();
  const intercomGrilles = level.intercoms();
  for (const g of intercomGrilles) {
    const sources = new Set(g.sources);
    audio.addIntercom(g.id, g.position, (p) => sources.has(level.roomAt(p)?.data.id ?? ''), g.level);
  }
  const tapAt = new THREE.Vector3();
  voicePlayer.setIntercomTap((p) => audio.intercomInputs(tapAt.set(p.x, p.y, p.z)));
  /** Whether the player hears a live grille relaying `from`: in the grille's room or a room opening onto it. */
  const relayedToPlayer = (from: THREE.Vector3): boolean => {
    if (intercomGrilles.length === 0) return false;
    const here = level.roomAt(camera.position)?.data.id;
    if (!here) return false;
    for (const g of intercomGrilles) {
      if (!audio.intercom(g.id)?.relays(from)) continue;
      if (here === g.room || level.neighbours(g.room).includes(here)) return true;
    }
    return false;
  };
  return {
    relayedToPlayer,
    dispose() {
      voicePlayer.setIntercomTap(null);
      audio.clearIntercoms();
    },
  };
}
