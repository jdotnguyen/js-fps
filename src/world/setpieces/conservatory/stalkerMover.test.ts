import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadWithoutTextures } from '../../../actors/castModelTestKit.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import { Stalker } from '../../../render/fx/stalker.ts';
import { HUNT } from './hunter.ts';
import { STALKER_LOOPS } from './loops.ts';
import { StalkerMover } from './stalkerMover.ts';

// openspec ep03-conservatory-blackout D4: the gait moves the Stalker, so its planted feet hold the floor. The old encounter slid
// the root under a pose, and the planted foot skidded for 98% of the way.

const MODEL = new URL('../../../../public/assets/models/infected/rusher.glb', import.meta.url);
const ROOM = (readLevel('stairwell') as LevelData).rooms.find((r) => r.id === 'C01_conservatory')!;
const DT = 1 / 60;

// `breaker` walks the tank's loop.
for (const step of ['lights', 'tank'] as const) {
  test(`walking its ${step} loop, the Stalker's planted feet slide under 10% of the distance`, async () => {
    const points = STALKER_LOOPS[step].map((p) => {
      const a = ROOM.anchors!.find((x) => x.id === p.anchor)!;
      return new THREE.Vector3(a.pos[0], 0, a.pos[2]);
    });
    const s = new Stalker(await loadWithoutTextures(MODEL));
    const mover = new StalkerMover(() => 0);
    mover.bind(s);
    mover.place(points[0]!, Math.atan2(points[1]!.x - points[0]!.x, points[1]!.z - points[0]!.z));
    const feet = (['leg.L', 'leg.R'] as const).map((side) => ({ side, last: null as THREE.Vector3 | null }));
    let slid = 0;
    let steps = 0;
    for (let i = 1; i <= points.length; i++) {
      mover.walk([points[i % points.length]!], HUNT.patrolSpeed);
      for (let n = 0; n < 60 * 60 && !mover.done; n++) {
        mover.update(DT);
        s.root.updateMatrixWorld(true);
        for (const f of feet) {
          const at = s.rig.limb(f.side).contactPoint(new THREE.Vector3());
          const down = s.gait.isPlanted(f.side);
          if (down && f.last) slid += Math.hypot(at.x - f.last.x, at.z - f.last.z);
          else if (down) steps++;
          f.last = down ? at : null;
        }
      }
      assert.ok(mover.done, `it reached point ${i % points.length}`);
    }
    assert.ok(steps > mover.walked, `it steps (${steps} steps over ${mover.walked.toFixed(0)} m)`);
    assert.ok(slid < 0.1 * mover.walked, `planted feet slid ${slid.toFixed(2)} m over ${mover.walked.toFixed(1)} m`);
  });
}
