import * as THREE from 'three';
import type { CasingEjection } from '../audio/casings.ts';
import type { VoiceOptions } from '../audio/engine.ts';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import type { SquadEvents, SquadId, Vec3 } from '../ai/squad.ts';

/**
 * What a squad shot sounds and looks like (squad-sidearms D4, in-world-audio "Squad gunshots" and "Squad brass"): the squad gunshot
 * from the mate's muzzle (positional, so walls and closed doors muffle it), the pistol's slide kick, and a brass casing from its
 * ejection port through the shared casing audio, and the muzzle flash's light (D7; the body shows the flash sprite with the kick). Squad shots are never a noise the infected hear: only the player's own
 * `weapon:fired` reaches the enemy director (enemyGame.ts), and nothing here talks to it.
 */

/**
 * Giles's reload (squad-gun-discipline D5): Jay's own magazine-out, magazine-in and slide sounds, at the moments the squad
 * sends them (the PISTOL_RELOAD cue times, on game time), from Giles's hand through the world sound path (walls and doors
 * muffle them). Same levels as Jay's reload.
 */
export const RELOAD_SOUNDS: Readonly<Record<SquadEvents['squad:reloadCue']['cue'], { name: SoundName; gain: number }>> = {
  magOut: { name: 'pistolReloadOut', gain: 0.7 },
  magIn: { name: 'pistolReloadIn', gain: 0.8 },
  slide: { name: 'pistolReloadSlide', gain: 0.8 },
};

/** Level and room of the squad gunshot; its rate varies ±RATE_JITTER per shot. */
export const SQUAD_SHOT = { gain: 0.9, reverb: 0.35 } as const;
export const RATE_JITTER = 0.04;

export interface SquadShotDeps {
  events: Pick<EventBus, 'on'>;
  audio: { play(name: SoundName, opts?: VoiceOptions): unknown };
  /** The casing audio, when the level has one (casing-drop-audio's single entry point). */
  casings: () => { eject(ej: CasingEjection): unknown } | null;
  /** The shared squad muzzle light (SquadMuzzleLight), when there is one. */
  light?: { fire(muzzle: Vec3, dir?: Vec3, boost?: number): void } | null;
  /** The firing mate's body, for the slide kick and the flash sprite. */
  body: (id: SquadId) => { kickSlide(): void } | null;
  /** Only while playing (not the title, not flying). */
  active?: () => boolean;
  random?: () => number;
  /** Where a missed shot strikes (squad-gun-discipline D5): a spark burst there... */
  sparks?: () => { burst(x: number, y: number, z: number, strong: boolean): void } | null;
  /** ...unless it crosses water first, which takes the hit as a bullet splash. */
  water?: () => { shot(origin: Vec3, dir: Vec3, maxDist: number): Vec3 | null } | null;
}

/** Wire `squad:fired` to its sound, slide, brass and a miss's strike, and `squad:reloadCue` to the reload sounds. Returns the unsubscribe. */
export function wireSquadShots(d: SquadShotDeps): () => void {
  const random = d.random ?? Math.random;
  const offReload = d.events.on('squad:reloadCue', (c: SquadEvents['squad:reloadCue']) => {
    if (d.active && !d.active()) return;
    const snd = RELOAD_SOUNDS[c.cue];
    d.audio.play(snd.name, { bus: 'sfx', gain: snd.gain, reverb: 0.2, position: new THREE.Vector3(c.at.x, c.at.y, c.at.z) });
  });
  const offFired = d.events.on('squad:fired', (shot: SquadEvents['squad:fired']) => {
    if (d.active && !d.active()) return;
    const { muzzle, ejectPort, right } = shot;
    // Play squad pistol shots non-positionally so Giles and Okafor's covering fire stays punchy and clearly audible
    // regardless of which way they face or how far back in the room they stand.
    d.audio.play('squadPistolShot', {
      bus: 'sfx',
      // A scripted volley can be quieter than a normal shot (the R16 finale fires under the long roar).
      gain: SQUAD_SHOT.gain * (shot.gain ?? 1),
      reverb: SQUAD_SHOT.reverb,
      rate: 1 + (random() * 2 - 1) * RATE_JITTER,
    });
    d.body(shot.id)?.kickSlide();
    d.light?.fire(muzzle, shot.forward, shot.boost);
    // The gun's horizontal right and forward (right = forward x up, so forward = (right.z, -right.x)).
    const len = Math.hypot(right.x, right.z) || 1;
    const rx = right.x / len;
    const rz = right.z / len;
    d.casings()?.eject({ kind: 'brass', x: ejectPort.x, y: ejectPort.y, z: ejectPort.z, rightX: rx, rightZ: rz, forwardX: rz, forwardZ: -rx });
    if (shot.impact) strike(shot.muzzle, shot.impact);
  });
  /** A missed shot strikes the level: water on the way takes it as a splash, else sparks fly where it hit. */
  const strike = (from: Vec3, at: Vec3): void => {
    const dx = at.x - from.x;
    const dy = at.y - from.y;
    const dz = at.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-4 && d.water?.()?.shot(from, { x: dx / len, y: dy / len, z: dz / len }, len)) return;
    d.sparks?.()?.burst(at.x, at.y, at.z, false);
  };
  return () => {
    offFired();
    offReload();
  };
}
