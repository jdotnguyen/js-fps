import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Juggernaut, JUGGERNAUT_URL, loadJuggernaut } from './juggernaut.ts';
import { JUGGERNAUT_DEF } from '../../actors/creature/juggernaut.ts';
import { loadWithoutTextures } from '../../actors/castModelTestKit.ts';

// session-loading "Late-appearing models load with the session" (openspec stop-midgame-shader-stalls D4); the finale's
// creature driven by its rig with its face parts showing (openspec rig-juggernaut D9); its entrance a walk with roars
// (openspec juggernaut-walk-and-roar D6, transit-wing CAM 10 scenarios).

const MODEL = new URL('../../../public/assets/models/infected/monster_juggernaut.glb', import.meta.url);
const model = () => loadWithoutTextures(MODEL);
const anchor = (x: number, yaw = 0) => ({ pos: { x, y: 0, z: 0 }, yaw });
const DT = 1 / 60;

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) out.push(o);
  });
  return out;
}

/** Run until it stands (or `seconds` pass). */
function run(j: Juggernaut, seconds = 12): number {
  let t = 0;
  for (; t < seconds && (t < DT || !j.gait.standing); t += DT) j.update(DT);
  return t;
}

test('its URL is the creature data\'s model', () => {
  assert.equal(JUGGERNAUT_URL, JUGGERNAUT_DEF.model);
});

test('the reveal and the acts create no object, material or geometry', async () => {
  const j = new Juggernaut(await model());
  const scene = new THREE.Scene();
  scene.add(j.root);
  const parts = (): unknown[] => {
    const out: unknown[] = [];
    scene.traverse((o) => out.push(o, (o as THREE.Mesh).material, (o as THREE.Mesh).geometry));
    return out;
  };
  const before = parts();
  j.reveal(anchor(2), anchor(6));
  j.act('roar_walk');
  run(j);
  j.act('roar_full');
  run(j, 7);
  assert.deepEqual(parts(), before);
  j.hide();
  assert.equal(j.root.visible, false);
  j.reveal(null, null);
  assert.ok(Math.abs(j.root.position.x - 2) < 1e-6, 'without anchors it starts where it was told before');
});

test('a model that cannot be loaded warns by name and gives null', async (t) => {
  const warned: string[] = [];
  t.mock.method(console, 'warn', (msg: string) => void warned.push(msg));
  const j = await loadJuggernaut('/', async () => {
    throw new Error('404');
  });
  assert.equal(j, null);
  assert.equal(warned.length, 1);
  assert.match(warned[0]!, /monster_juggernaut\.glb/);
});

test('dispose releases geometry, materials and skeletons and leaves the scene', async () => {
  const j = new Juggernaut(await model());
  const scene = new THREE.Scene();
  scene.add(j.root);
  const disposed = new Set<unknown>();
  const all = meshes(j.root);
  for (const m of all) {
    m.geometry.addEventListener('dispose', () => disposed.add(m.geometry));
    (m.material as THREE.Material).addEventListener('dispose', () => disposed.add(m.material));
  }
  j.dispose();
  for (const m of all) {
    assert.ok(disposed.has(m.geometry), `${m.name} geometry`);
    assert.ok(disposed.has(m.material), `${m.name} material`);
  }
  assert.equal(j.root.parent, null);
});
