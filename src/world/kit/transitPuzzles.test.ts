import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { PHOTO_SLOT_KEYS } from '../../render/tex/manifest.ts';
import { KitRegistry } from '../registry.ts';

// level-kit "Wall terminal switchboard mode" (openspec ep02-keeper-and-track-escape D2).

const MATERIAL_KEYS = [...PHOTO_SLOT_KEYS, 'steel', 'hazardClean', 'glass', 'black', 'cable', 'glowCyan'];
function stubMaterials(): Materials {
  const out: Record<string, THREE.Material> = {};
  for (const k of MATERIAL_KEYS) {
    out[k] = k === 'glass' ? new THREE.MeshPhysicalMaterial({ transparent: true }) : new THREE.MeshStandardMaterial();
    out[k]!.name = k;
  }
  return out as unknown as Materials;
}

test('wall_terminal with a switchboardId opens the switchboard, mirrors switchboard:state and turns online on completion', () => {
  const reg = new KitRegistry({ glb: {} });
  const term = reg.create('wall_terminal', { area: 'transit', id: 'w12_terminal', switchboardId: 'r16_track_override', label: 'SUB-STATION R16-S' }, new Rng('sb'), stubMaterials());
  const screen = term.object.getObjectByName('wall_terminal_screen')!;
  const interact = term.interactions![0]!;
  const listener = (ev: string, payload: unknown): void => {
    for (const l of term.listeners ?? []) if (l.event === ev) l.fn(payload);
  };
  assert.equal(screen.userData['terminalState'], 'offline');
  assert.equal(interact.enabled?.(), false);
  assert.equal(interact.prompt, 'Use override terminal');

  listener('switchboard:state', { id: 'other_terminal', state: 'ready' });
  assert.equal(screen.userData['terminalState'], 'offline', 'another terminal\'s state is ignored');
  listener('switchboard:state', { id: 'w12_terminal', state: 'ready' });
  assert.equal(interact.enabled?.(), true);

  const emitted: Array<{ event: string; payload: unknown }> = [];
  interact.use((event, payload) => emitted.push({ event, payload }));
  assert.deepEqual(emitted, [{ event: 'switchboard:open', payload: { id: 'w12_terminal', switchboardId: 'r16_track_override' } }], 'no circuit puzzle');

  listener('switchboard:completed', { id: 'w12_terminal', switchboardId: 'r16_track_override' });
  assert.equal(screen.userData['terminalState'], 'solved');
  assert.equal(interact.enabled?.(), false, 'a completed board does not reopen');

  listener('level:reset', {});
  assert.equal(screen.userData['terminalState'], 'offline');
  listener('switchboard:state', { id: 'w12_terminal', state: 'solved' });
  assert.equal(screen.userData['terminalState'], 'solved', 'a restore can set it online directly');
});
