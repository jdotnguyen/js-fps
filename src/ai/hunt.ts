import * as THREE from 'three';
import type { Rng } from '../core/rng.ts';
import type { EnemyHunt } from './enemyData.ts';

/**
 * The R06 hunter's hunt (openspec blade-creature-aggression design D3, D4, D7): the sub-states it runs inside `chase`, and the
 * timers that drive them. `Enemy` owns the decisions (it has the route, the target and the attack rules); this holds the
 * state between steps so an enemy without a `hunt` block carries nothing new.
 *
 *   stalk (weave in at walking pace) -> [freeze 0.3-0.6 s] -> burst (3.5-4.5 m/s) -> stalk
 *   stalk or burst, in reach -> hard stop into the windup;  in the lunge band -> coil -> leap -> overhead strike -> recover
 */

export type HuntPhase = 'stalk' | 'freeze' | 'burst' | 'coil' | 'leap';

/** A hunt cue for sound (`enemy:hunt`): a burst starting, or a lunge coiling. */
export type HuntCue = 'burst' | 'lunge';

export class HuntState {
  phase: HuntPhase = 'stalk';
  /** Seconds in the phase, and how long a timed phase (freeze, burst) lasts. */
  phaseT = 0;
  phaseDur = 0;
  /** Ground speed of the current burst (m/s). */
  burstSpeed = 0;
  /** Seconds to the next burst, and until a lunge may start again. */
  burstT: number;
  lungeCd = 0;
  /** Seconds to the next roll for a lunge while in the band. */
  lungeRollT = 0;
  /** The next burst comes at once, without a freeze (out of the vent landing). */
  burstNow = false;
  /** Weave: which side, and seconds to the swap. */
  weaveSide = 1;
  weaveT = 0;
  /** A hitch's stall left, and a light hit's flinch left (s). */
  hitchT = 0;
  flinchT = 0;
  /** Damage of hits landing within the flinch window of each other, when the last one landed, and the stagger cooldown. */
  hitAcc = 0;
  lastHit = -Infinity;
  staggerCd = 0;
  /** The hunt's own clock (s). */
  clock = 0;
  /** A lunge, fixed when it coils: its heading (flat, unit), how far and how fast it flies. */
  readonly leapDir = new THREE.Vector3();
  leapDist = 0;
  leapSpeed = 0;
  /** The pose the body stood in before the coil, to go back to after the strike. */
  restPose: string | null = null;

  readonly cfg: EnemyHunt;
  readonly rng: Rng;

  constructor(cfg: EnemyHunt, rng: Rng) {
    this.cfg = cfg;
    this.rng = rng;
    // The first burst comes soon after it notices its target: from across the room it is running within a second.
    this.burstT = rng.range(0.3, 0.8);
    this.weaveT = rng.range(cfg.weave.period[0], cfg.weave.period[1]);
    this.weaveSide = rng.chance(0.5) ? 1 : -1;
  }

  /** Count the hunt's timers down. */
  tick(dt: number): void {
    this.clock += dt;
    this.phaseT += dt;
    this.lungeCd = Math.max(0, this.lungeCd - dt);
    this.hitchT = Math.max(0, this.hitchT - dt);
    this.flinchT = Math.max(0, this.flinchT - dt);
    this.staggerCd = Math.max(0, this.staggerCd - dt);
  }

  setPhase(p: HuntPhase, dur = 0): void {
    this.phase = p;
    this.phaseT = 0;
    this.phaseDur = dur;
  }

  /** Seconds to the next burst, scaled by the difficulty's lurch interval (design D2). */
  nextBurst(scale: number): number {
    const i = this.cfg.burst.interval;
    return this.rng.range(i[0], i[1]) * scale;
  }

  /**
   * A hit landed (design D7). Hits within the flinch window of each other add up; reaching `heavyDamage` while the stagger
   * cooldown is over means a stagger, otherwise a flinch. Returns true for a stagger.
   */
  hit(amount: number): boolean {
    const f = this.cfg.flinch;
    if (this.clock - this.lastHit > f.window) this.hitAcc = 0;
    this.lastHit = this.clock;
    this.hitAcc += amount;
    if (this.hitAcc >= f.heavyDamage && this.staggerCd <= 0) return true;
    this.flinchT = Math.max(this.flinchT, f.seconds);
    return false;
  }

  /** A stagger happened: no further stagger from hits for the cooldown. */
  staggered(): void {
    this.staggerCd = this.cfg.flinch.staggerCooldown;
    this.hitAcc = 0;
  }

  /** Speed multiplier from a hitch or a flinch now. */
  get speedMul(): number {
    let k = 1;
    if (this.hitchT > 0) k *= this.cfg.hitch.speedMul;
    if (this.flinchT > 0) k *= this.cfg.flinch.speedMul;
    return k;
  }
}
