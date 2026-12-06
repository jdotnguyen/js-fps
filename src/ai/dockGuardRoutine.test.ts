import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadSlice01 } from '../world/headlessSlice.ts';
import { ctx } from './enemyTestKit.ts';
import { type GuardRoutinePhase } from './dockGuardRoutine.ts';
import { NpcDirector } from './npcs.ts';

/** Build a headless R01 harness with the real slice01 level, real NpcDirector and real dock_guard. */
function makeHarness() {
  const { level, events } = loadSlice01();
  const nav = level.navGraph();
  const playerFeet = new THREE.Vector3(6.95, 0, 4.3);
  const playerHead = new THREE.Vector3(6.95, 1.62, 4.3);
  const npcs = new NpcDirector({
    ctx: { ...ctx(), colliders: level.collision },
    nav,
    colliders: level.collision,
    player: () => ({ feet: playerFeet, head: playerHead }),
    emit: (name, payload) => events.emit(name as never, payload as never),
    walk: (id) => level.walk(id) ?? null,
    setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
    setPropVisible: (id, visible) => level.setPropVisible(id, visible),
    propState: (id) => level.propState(id),
  });
  npcs.setResolver((ref) => {
    if (typeof ref === 'string' && ref.startsWith('anchor:')) {
      const a = level.anchor(ref.slice(7));
      return a ? { pos: { x: a.pos.x, y: a.pos.y, z: a.pos.z }, yaw: a.yaw } : null;
    }
    return null;
  });
  npcs.spawnFromLevel(level.npcSpawns().filter((n) => n.id === 'dock_guard'));
  const guard = npcs.actor('dock_guard')!;
  const cam = new THREE.Vector3(6.95, 1.62, 4.3);
  const step = (frames: number, dt = 1 / 60): void => {
    for (let i = 0; i < frames; i++) npcs.update(dt, cam);
  };
  return { level, events, npcs, guard, playerFeet, playerHead, step };
}

interface Snapshot {
  guardPos: [number, number, number];
  guardYaw: number;
  pose: string;
  handWand: boolean;
  deskWand: boolean;
  chairPos: [number, number, number];
  chairYaw: number;
  colliderCenter: [number, number];
}

function snap(h: ReturnType<typeof makeHarness>): Snapshot {
  const g = h.guard;
  const chair = h.level.propState('dock_chair')!;
  const wand = h.level.propState('dock_wand')!;
  const col = chair.colliders[0]!;
  const r = (n: number): number => Math.round(n * 1000) / 1000;
  return {
    guardPos: [r(g.position.x), r(g.position.y), r(g.position.z)],
    guardYaw: r(Math.atan2(Math.sin(g.body.heading), Math.cos(g.body.heading))),
    pose: g.body.poseName,
    handWand: g.body.holding === 'wand',
    deskWand: wand.visible,
    chairPos: [r(chair.pos.x), r(chair.pos.y), r(chair.pos.z)],
    chairYaw: r(Math.atan2(Math.sin(chair.yaw), Math.cos(chair.yaw))),
    colliderCenter: [r((col.minX + col.maxX) / 2), r((col.minZ + col.maxZ) / 2)],
  };
}

test('one seated endpoint: full watch, skips during scan/walk/pull/sit and post-intro restore match identically', async () => {
  // 1. Full watched completion.
  const watchedH = makeHarness();
  watchedH.playerFeet.set(11.5, 0, 2.0);
  let done = false;
  void watchedH.npcs.command('npcTask', { npc: 'dock_guard', task: 'return_to_desk' }).then(() => {
    done = true;
  });
  for (let i = 0; i < 60 * 25 && !done; i++) {
    watchedH.step(1);
    if (i % 10 === 0) await Promise.resolve();
  }
  watchedH.step(60);
  const watched = snap(watchedH);
  assert.equal(watched.pose, 'sit_typing_cctv');
  assert.equal(watched.handWand, false);
  assert.equal(watched.deskWand, true);

  // 2. Skip during scan (before routine starts), walk, pull, sit.
  const skipPhases: Array<GuardRoutinePhase | 'scan'> = ['scan', 'walk_desk', 'pull_chair', 'sit_down'];
  for (const targetPhase of skipPhases) {
    const h = makeHarness();
    h.playerFeet.set(11.5, 0, 2.0);
    if (targetPhase === 'scan') {
      void h.npcs.command('npcAnim', { npc: 'dock_guard', anim: 'wand_up' });
      h.step(12);
    } else {
      void h.npcs.command('npcTask', { npc: 'dock_guard', task: 'return_to_desk' });
      let hit = false;
      for (let i = 0; i < 60 * 20; i++) {
        h.step(1);
        if (h.npcs.dockGuard.phase === targetPhase) {
          h.step(10);
          hit = true;
          break;
        }
        if (i % 10 === 0) await Promise.resolve();
      }
      assert.ok(hit, `reached phase ${targetPhase}`);
    }
    // Apply skip instant endpoint, then advance 120 more frames to verify no delayed callback moves him or toggles a second wand.
    void h.npcs.command('npcTask', { npc: 'dock_guard', task: 'return_to_desk', instant: true });
    h.step(120);
    assert.deepEqual(snap(h), watched, `skip during ${targetPhase} matches watched endpoint`);
  }

  // 3. Post-intro checkpoint restore after reset.
  const restoreH = makeHarness();
  restoreH.npcs.reset();
  restoreH.events.emit('level:reset', {});
  void restoreH.npcs.command('npcTask', { npc: 'dock_guard', task: 'return_to_desk', instant: true });
  restoreH.step(60);
  assert.deepEqual(snap(restoreH), watched, 'post-intro restore matches watched endpoint');
});
