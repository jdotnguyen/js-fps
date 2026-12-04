import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PHOTO_SLOT_KEYS } from '../../render/tex/manifest.ts';
import type { Materials } from '../../render/materials.ts';
import { Rng } from '../../core/rng.ts';
import { OPEN_HALF, OPEN_TOP, TUNNEL_INSET, TUNNEL_PIECES, tunnelRows } from './tunnel.ts';

// The research wing's padded tunnel (ep02-research-wing D11): the tube faces into the hall, reaches the crown, and
// leaves its openings clear for the doors and windows on the cell edge.

function stubMaterials(): Materials {
  const out: Record<string, THREE.MeshStandardMaterial> = {};
  for (const k of [...PHOTO_SLOT_KEYS, 'steel', 'hazardClean', 'sterileWhite', 'black', 'cable', 'glowCyan']) {
    out[k] = new THREE.MeshStandardMaterial();
    out[k]!.name = k;
  }
  return out as unknown as Materials;
}
const piece = TUNNEL_PIECES[0]!;
const H = 5.15;

/** The tube's vertices and normals, in cell space. */
function shell(params: Record<string, string | number | boolean>): { pos: THREE.Vector3[]; nor: THREE.Vector3[] } {
  const out = piece.generate({ height: H, area: 'research', fixture: false, ...params }, new Rng(1), stubMaterials());
  const pos: THREE.Vector3[] = [];
  const nor: THREE.Vector3[] = [];
  out.object.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || (o.material as THREE.Material).name !== 'sterileWhite') return;
    if (o.geometry.getAttribute('position').count < 100) return;
    o.updateMatrixWorld(true);
    const p = o.geometry.getAttribute('position');
    const n = o.geometry.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      pos.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      nor.push(new THREE.Vector3().fromBufferAttribute(n, i).transformDirection(o.matrixWorld));
    }
  });
  return { pos, nor };
}

test('the profile springs from the straight pads and reaches the crown at the room height', () => {
  const { rows, spring, radius } = tunnelRows(H);
  assert.ok(Math.abs(spring + radius - H) < 1e-9);
  const top = rows.at(-1)!.at(1);
  assert.ok(Math.abs(top.y - H) < 1e-9 && Math.abs(top.d - 4) < 1e-9, 'the last row ends on the crown line');
  assert.ok(Math.abs(rows[tunnelRows(H).openRows - 1]!.at(1).y - OPEN_TOP) < 1e-9, "a row edge falls at the openings' top");
});

test('a west tube runs from its wall to the crown on the east edge, every face turned into the hall', () => {
  const { pos, nor } = shell({ side: 'w' });
  assert.ok(pos.length > 0);
  const xs = pos.map((p) => p.x);
  assert.ok(Math.min(...xs) > -2 + TUNNEL_INSET - 1e-6 && Math.min(...xs) < -2 + TUNNEL_INSET + 0.01, 'stands in from the wall');
  assert.ok(Math.abs(Math.max(...xs) - 2) < 1e-6, 'ends on the crown line');
  const { spring } = tunnelRows(H);
  let wrong = 0;
  pos.forEach((p, i) => {
    // Into the hall: +x where the pads stand straight, toward the arc's centre (x = +2, the spring height) above it.
    const inward = p.y <= spring + 1e-6 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(2, spring, p.z).sub(p);
    if (inward.dot(nor[i]!) <= 0) wrong++;
  });
  assert.equal(wrong, 0, `${wrong} normals face away from the hall`);
});

test('a door opening leaves the cell edge clear across the door and up to the openings\' top', () => {
  const { pos } = shell({ side: 'e', opening: 'door' });
  // East side: the wall at x = +2; along the wall is z. Nothing of the tube stands in front of the door.
  const blocking = pos.filter((p) => Math.abs(p.z) < OPEN_HALF - 1e-6 && p.y < OPEN_TOP - 1e-6);
  assert.deepEqual(blocking, []);
  const window = shell({ side: 'e', opening: 'glass' }).pos.filter((p) => Math.abs(p.z) < OPEN_HALF - 1e-6 && p.y < OPEN_TOP - 1e-6);
  assert.ok(window.length > 0 && window.every((p) => p.y <= 0.75 + 1e-6), 'a window keeps only its sill pads');
});
