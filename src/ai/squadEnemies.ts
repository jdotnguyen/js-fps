import * as THREE from 'three';
import type { EventBus } from '../core/events.ts';
import type { JointName } from '../actors/skeleton.ts';
import type { AttackKind } from './enemy.ts';
import type { EnemyDirector } from './enemyDirector.ts';
import type { P3 } from './nav.ts';
import type { Squad, SquadEnemy, SquadEnemySource } from './squad.ts';
import type { SquadAim } from './squadBrain.ts';

/**
 * Connects the squad (ADR-0011) to the enemy AI (ADR-0007):
 * - the squad sees `director.list` (less any a set piece holds still) as `SquadEnemy`s and shoots through `director.applyHit`
 *   (gore, severing and `enemy:hit` with `by` = the squad id, like the player's shots);
 * - enemy hits on a squadmate go to `squad.damageMate`, a downed mate is not a target, and the
 *   ADR-0011 weights replace the default 0.6 (medic 0.7, 1.0 while reviving; working Giles 0.9);
 * - the player's kills feed the kill-share guard (`enemy:died` with `by: 'player'`);
 * - a hit carries its kind, origin and striking arm to the mate (squad-hit-reactions D1); mates can be grabbed and, by
 *   crawlers and draggers, held by the leg (D4, D6); they shove and stomp their way free through `shove` and `stomp`.
 */

/** Joints to aim at per role preference, tried in order (a severed limb is skipped by the raycast). */
const AIM_JOINTS: Record<SquadAim, JointName[]> = {
  legs: ['shin_L', 'shin_R', 'thigh_L', 'thigh_R'],
  arms: ['foreArm_R', 'foreArm_L', 'upperArm_R', 'upperArm_L'],
  torso: ['chest', 'spine'],
};

const origin = new THREE.Vector3();
const to = new THREE.Vector3();
const dir = new THREE.Vector3();

/** The director's enemies as squad enemies; `shooter()` names who fires (for `enemy:hit` `by`). */
export function squadEnemySource(director: EnemyDirector, shooter: () => string = () => 'engineer'): SquadEnemySource {
  const views = new Map<object, SquadEnemy>();
  const view = (e: EnemyDirector['list'][number]): SquadEnemy => {
    let v = views.get(e);
    if (!v) {
      v = {
        get id() {
          return e.id;
        },
        get position() {
          return e.position;
        },
        get alive() {
          return e.alive;
        },
        get grabbing() {
          return e.holding;
        },
        get crawling() {
          return e.body.locomotion.mode !== 'walk';
        },
        get hero() {
          return e.hero;
        },
      };
      views.set(e, v);
    }
    return v;
  };
  let cache: SquadEnemy[] = [];
  return {
    list() {
      cache.length = 0;
      // One a set piece holds still (the risen standing in the dark Signals Exchange, ep03-left-outside D8) hunts nobody:
      // nobody's target until it is let go.
      for (const e of director.list) if (e.alive && !e.still) cache.push(view(e));
      if (views.size > director.list.length * 2 + 16) {
        views.clear();
        cache = [];
      }
      return cache;
    },
    shoot(id: string, aim: SquadAim, damage: number, from: P3): boolean {
      const e = director.list.find((x) => x.id === id);
      if (!e || !e.alive) return false;
      origin.set(from.x, from.y, from.z);
      const tries = [...AIM_JOINTS[aim], ...AIM_JOINTS.torso];
      for (const joint of tries) {
        e.body.jointWorld(joint, to);
        dir.subVectors(to, origin);
        const len = dir.length();
        if (len < 1e-3) continue;
        dir.divideScalar(len);
        const hit = e.body.raycast(origin, dir, len + 0.5);
        if (!hit) continue;
        const result = director.applyHit(hit, damage, dir, shooter());
        return result?.killed === true;
      }
      return false;
    },
    shove(id: string, from: P3): void {
      const e = director.list.find((x) => x.id === id);
      if (!e || !e.alive) return;
      e.letGo(director);
      const dx = e.position.x - from.x;
      const dz = e.position.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      director.staggerEnemy(e, 1.0, dx / d, dz / d, 0.8);
    },
    stomp(id: string, from: P3, by: string, damage: number): void {
      const e = director.list.find((x) => x.id === id);
      if (!e || !e.alive) return;
      e.letGo(director);
      // The heel comes down on its head, or its back when the head is gone.
      origin.set(from.x, from.y + 0.45, from.z);
      for (const joint of ['head', 'chest', 'spine'] as const) {
        e.body.jointWorld(joint, to);
        dir.subVectors(to, origin);
        const len = dir.length();
        if (len < 1e-3) continue;
        dir.divideScalar(len);
        const hit = e.body.raycast(origin, dir, len + 0.5);
        if (!hit) continue;
        director.applyHit(hit, damage, dir, by);
        break;
      }
      if (!e.alive) return;
      const dx = e.position.x - from.x;
      const dz = e.position.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      director.staggerEnemy(e, 0.8, dx / d, dz / d, 0.6);
    },
  };
}

export function wireSquadToEnemies(squad: Squad, director: EnemyDirector, events: EventBus): void {
  let shooterId = 'engineer';
  const source = squadEnemySource(director, () => shooterId);
  squad.setEnemies({
    list: () => source.list(),
    shove: (id, from) => source.shove!(id, from),
    stomp: (id, from, by, damage) => source.stomp!(id, from, by, damage),
    shoot: (id, aim, damage, from) => {
      // Which mate is firing: the one standing at `from`.
      let best = Infinity;
      for (const m of squad.mates) {
        const d = Math.hypot(m.position.x - from.x, m.position.z - from.z);
        if (d < best) {
          best = d;
          shooterId = m.id;
        }
      }
      return source.shoot(id, aim, damage, from);
    },
  });
  for (const m of squad.mates) {
    const t = director.targets.find((x) => x.id === m.id);
    if (!t) continue;
    const w = (): number => squad.weights().find((x) => x.id === m.id)?.weight ?? 0.6;
    Object.assign(t, {
      alive: () => !m.downed,
      weight: w,
      hurt: (amount: number, from: THREE.Vector3, kind: AttackKind, side?: 'L' | 'R') => squad.damageMate(m.id, amount, { from: from.clone(), kind, side }),
      grab: (from: THREE.Vector3, by?: string) => squad.grabMate(m.id, by ?? '', from),
      isGrabbed: () => m.heldBy !== null,
      releaseGrab: () => m.releaseGrab(),
      latch: (by: string, from: THREE.Vector3, mode: 'crawl' | 'drag') => squad.latchMate(m.id, by, from, mode),
      isLatched: () => m.latchedBy !== null,
      releaseLatch: () => m.releaseLatch(),
      latchPoint: (out: THREE.Vector3) => m.latchPoint(out),
      latchAim: (from: THREE.Vector3, out: THREE.Vector3) => m.nearAnkle(from, out),
      pullDown: () => m.pullDown(),
    });
  }
  events.on('enemy:died', ({ by }) => {
    if (by === 'player') squad.recordKill('player');
  });
}
