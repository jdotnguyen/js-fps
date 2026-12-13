import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import { Stalker } from '../render/fx/stalker.ts';
import { DeckNineFall, GRASP, IMPACT, SLIP, gripAt } from './deckNineFall.ts';

test('the Stalker keeps the moving rail within one hand width until it lets go, then falls under gravity', async () => {
  const stalker = new Stalker(await loadWithoutTextures(new URL('../../public/assets/models/infected/rusher.glb', import.meta.url)));
  const fall = new DeckNineFall();
  try {
    const at = new THREE.Vector3(4.8, 30.2, 1.1);
    stalker.gait.placeAt(at, Math.PI);
    fall.begin(at, stalker);
    const wrist = new THREE.Vector3();
    const contact = new THREE.Vector3();
    let previous = Infinity;
    for (let frame = 1; frame <= Math.ceil(IMPACT * 60); frame++) {
      const t = frame / 60;
      fall.sample(t, 1 / 60, stalker, at);
      if (t >= GRASP && t < SLIP) {
        stalker.rig.limb('arm.R').contactPoint(wrist);
        assert.ok(wrist.distanceTo(gripAt(t, contact)) < 0.13, 'hand separated from rail at ' + t);
      }
      if (t > SLIP) {
        assert.ok(at.y < previous);
        previous = at.y;
      }
    }
    assert.ok(at.y <= 0.5, 'the bottom impact follows the entire fall');
    fall.release(stalker);
    assert.equal(stalker.rig.limb('arm.R').weight, 0, 'a reset cannot drag the arm back to the rail');
  } finally {
    stalker.dispose();
  }
});
