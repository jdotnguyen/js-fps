import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SLICE_PROPS } from './slice.ts';
import { Rng } from '../../core/rng.ts';

// supply_sub docking-state invariants. Headless, no level, no document stub.
const PARAMS = { passengerPortX: -3.55, dockTime: 10, hullScale: 3 } as const;
const DONE = PARAMS.dockTime * 1.5; // long enough for any transition to finish
const SKIP = { id: 'intro_shift_change', skipped: true, cancelled: false };

const mats = new Proxy({} as Record<string | symbol, THREE.Material>, {
  get: (t, k) => (t[k] ??= new THREE.MeshStandardMaterial()),
});

function sub(params: Record<string, unknown> = {}) {
  const def = SLICE_PROPS.find((d) => d.id === 'supply_sub');
  assert.ok(def, 'supply_sub is registered');
  const out = def.generate({ ...PARAMS, ...params } as never, new Rng(7), mats as never);
  const { object: root, tick } = out;
  assert.ok(tick);
  tick(0, 0);
  const get = (name: string): THREE.Object3D => {
    const n = root.getObjectByName(name);
    assert.ok(n, `${name} exists`);
    return n;
  };
  let now = 0;
  return {
    hull: get('halcyon-plating'),
    arms: root.getObjectsByProperty('name', 'supply_sub:arm'),
    port: get('passenger-port'),
    collar: get('passenger-collar'),
    emit(event: string, payload?: unknown): void {
      for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
    },
    run(seconds: number, step = 0.25): void {
      for (const end = now + seconds; now < end - 1e-9; ) {
        now += step;
        tick!(now, step);
      }
    },
    bounds(n: THREE.Object3D): THREE.Box3 {
      root.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(n);
    },
    shown(n: THREE.Object3D): boolean {
      let v = n.visible;
      n.traverseAncestors((a) => (v &&= a.visible));
      return v;
    },
    pose() {
      root.updateMatrixWorld(true);
      return [get('supply_sub'), this.port, this.collar].map((node) => ({
        visible: this.shown(node),
        transform: node.matrixWorld.elements.map((e) => Math.round(e * 1e4) || 0),
      }));
    },
  };
}
type Sub = ReturnType<typeof sub>;

const sameBox = (a: THREE.Box3, b: THREE.Box3): boolean => a.min.distanceTo(b.min) < 1e-3 && a.max.distanceTo(b.max) < 1e-3;
const portX = (s: Sub): number => s.bounds(s.port).getCenter(new THREE.Vector3()).x;

function assertMeets(s: Sub): void {
  const p = s.bounds(s.port);
  const c = s.bounds(s.collar);
  assert.ok(s.shown(s.port), 'docked hull is visible');
  assert.ok(Math.abs(p.max.z - c.min.z) < 0.02, `port +z face (${p.max.z}) meets collar -z face (${c.min.z})`);
  const m = p.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(m.x - PARAMS.passengerPortX) < 1e-5, 'the port stays on the station axis');
  assert.ok(c.min.x <= m.x && m.x <= c.max.x && c.min.y <= m.y && m.y <= c.max.y, 'collar sits over the port');
}

test('supply_sub: the pads on both sides close against the plated hull', () => {
  const s = sub({ state: 'docked' });
  assert.equal(s.arms.length, 4);
  for (const arm of s.arms) {
    const box = s.bounds(arm);
    const side = Number(arm.parent!.userData.side);
    const origin = box.getCenter(new THREE.Vector3());
    origin.y = box.max.y - 0.22;
    origin.z += side * 2;
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, 0, -side));
    const hit = ray.intersectObject(s.hull, true)[0];
    assert.ok(hit, 'clamp faces the hull');
    const pad = side > 0 ? box.min.z : box.max.z;
    const overlap = (hit.point.z - pad) * side;
    assert.ok(overlap >= 0 && overlap < 0.08, `pad overlap ${overlap} m`);
  }
});

/** Runs a transition; whenever the hull moves along X the collar must be at its retracted bounds. */
function assertRetractedWhileMoving(s: Sub, retracted: THREE.Box3): void {
  let last = portX(s);
  let moved = 0;
  for (let i = 0; i < DONE * 4; i++) {
    s.run(0.25);
    const x = portX(s);
    if (Math.abs(x - last) > 1e-6) {
      moved++;
      assert.ok(sameBox(s.bounds(s.collar), retracted), `collar retracted while the hull moves (x=${x})`);
    }
    last = x;
  }
  assert.ok(moved > 0, 'the hull actually moved');
}

test('supply_sub: watched docking keeps the collar retracted while moving, then port and collar meet', () => {
  const s = sub();
  const retracted = s.bounds(s.collar);
  assert.ok(!s.shown(s.port), 'starts away and hidden');
  s.emit('intro:sub_dock');
  assertRetractedWhileMoving(s, retracted);
  assertMeets(s);
  assert.ok(retracted.min.z > s.bounds(s.port).max.z, 'retracted collar is clear of the docked port');
});

test('supply_sub: watched, skipped early, skipped before approach, snapped and restored end in the same pose', () => {
  const snapped = sub({ state: 'docked' });
  assertMeets(snapped);
  const ref = snapped.pose();

  const watched = sub();
  watched.emit('intro:sub_dock');
  watched.run(DONE);

  const early = sub();
  early.emit('intro:sub_dock');
  early.run(PARAMS.dockTime / 3);
  early.emit('sequence:ended', SKIP);

  const beforeApproach = sub();
  beforeApproach.emit('sequence:ended', SKIP);

  const restored = sub();
  restored.emit('intro:sub_docked');

  for (const [label, s] of [['watched', watched], ['early skip', early], ['skip before approach', beforeApproach], ['restored', restored]] as const) {
    assertMeets(s);
    s.emit('intro:sub_dock'); // a late dock cue is ignored
    s.run(1);
    assert.deepEqual(s.pose(), ref, `${label} matches the snapped docked pose`);
  }
});

test('supply_sub: an unrelated sequence end leaves an away sub away', () => {
  const s = sub();
  const away = s.pose();
  s.emit('sequence:ended', { id: 'something_else' });
  s.emit('sequence:ended', { ...SKIP, cancelled: true });
  s.run(DONE);
  assert.deepEqual(s.pose(), away);
});

test('supply_sub: reversing the approach retraces the same path without snapping to an endpoint', () => {
  const s = sub();
  s.emit('intro:sub_dock');
  s.run(3);
  const approach = s.pose();
  s.run(1);
  s.emit('sub:leave');
  s.run(1);
  assert.deepEqual(s.pose(), approach);
  s.run(1);
  s.emit('intro:sub_dock');
  s.run(1);
  assert.deepEqual(s.pose(), approach);
});

test('supply_sub: departure retracts the collar before the hull moves and ends hidden away', () => {
  const away = sub();
  const retracted = away.bounds(away.collar);
  const s = sub({ state: 'docked' });
  s.emit('sub:leave');
  s.emit('sequence:ended', SKIP);
  assertRetractedWhileMoving(s, retracted);
  assert.ok(sameBox(s.bounds(s.collar), retracted), 'collar ends retracted');
  assert.ok(!s.shown(s.port), 'hull ends hidden');
  assert.deepEqual(s.pose(), away.pose(), 'departed pose equals the initial away pose');
});
