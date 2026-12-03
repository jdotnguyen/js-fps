import * as THREE from 'three';
import type { VoiceOptions } from '../audio/engine.ts';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import type { SquadEvents, Vec3 } from '../ai/squad.ts';

/**
 * What a hurt squadmate sounds like from his body (squad-hit-reactions D11, "A hit on a squadmate is heard"): the blow that
 * lands on him (Jay's own claw and bite impacts), the shove that breaks a grab, the stomp that kicks a latched crawler off,
 * and the scrabble of a hand clamping onto his ankle. Each is a positional world sound on the `sfx` bus at the point the
 * squad names, so walls and closed doors muffle it like any other. His voice is `dialogue/barks.ts`.
 */

type HurtKind = SquadEvents['squad:hurt']['kind'];

/** The blow each kind of hit lands on a mate: a claw for a swipe or a grab, a bite for a bite or a latch. */
export const MATE_IMPACTS: Readonly<Record<HurtKind, { name: SoundName; gain: number }>> = {
  swipe: { name: 'hitClaw', gain: 0.9 },
  grab: { name: 'hitClaw', gain: 0.75 },
  bite: { name: 'hitBite', gain: 0.9 },
  latch: { name: 'hitBite', gain: 0.75 },
  slam: { name: 'hitSlam', gain: 0.9 },
};

/** The mate breaking free, and the latch that he breaks free of. */
export const ESCAPE_SOUNDS = {
  'squad:stomped': { name: 'squadStomp', gain: 0.9 },
  'squad:shoveHit': { name: 'squadShove', gain: 0.85 },
  'squad:latched': { name: 'squadLatch', gain: 0.8 },
} as const satisfies Record<string, { name: SoundName; gain: number }>;

/** Rate varies ±this per play, so repeats never sound identical. */
export const HURT_RATE_JITTER = 0.06;
const REVERB = 0.25;

export interface SquadHurtAudioDeps {
  events: Pick<EventBus, 'on'>;
  audio: { play(name: SoundName, opts?: VoiceOptions): unknown };
  /** Only while playing (not the title, not flying). */
  active?: () => boolean;
  random?: () => number;
}

/** Wire the squad's hurt, grab, latch, shove and stomp events to their sounds. Returns the unsubscribe. */
export function wireSquadHurtAudio(d: SquadHurtAudioDeps): () => void {
  const random = d.random ?? Math.random;
  const play = (name: SoundName, gain: number, at: Vec3): void => {
    if (d.active && !d.active()) return;
    d.audio.play(name, {
      bus: 'sfx',
      gain: gain * (0.92 + 0.16 * random()),
      rate: 1 + (random() * 2 - 1) * HURT_RATE_JITTER,
      reverb: REVERB,
      position: new THREE.Vector3(at.x, at.y, at.z),
    });
  };
  const offs = [
    d.events.on('squad:hurt', (h: SquadEvents['squad:hurt']) => {
      const impact = MATE_IMPACTS[h.kind];
      if (impact) play(impact.name, impact.gain * (0.75 + 0.25 * Math.min(1, Math.max(0, h.severity))), h.at);
    }),
    ...(Object.keys(ESCAPE_SOUNDS) as Array<keyof typeof ESCAPE_SOUNDS>).map((name) =>
      d.events.on(name, (e: { at: Vec3 }) => play(ESCAPE_SOUNDS[name].name, ESCAPE_SOUNDS[name].gain, e.at)),
    ),
  ];
  return () => {
    for (const off of offs) off();
  };
}
