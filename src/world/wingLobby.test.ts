import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { EventBus } from '../core/events.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../render/materials.ts';
import { MAX_FOG_LIGHTS, selectFogLights } from '../render/volumetricFog.ts';
import { disposeMergeCaches } from './kit/merge.ts';
import { at } from './kit/geom.ts';
import { transformBox } from './kit/types.ts';
import { Level } from './level.ts';
import { KitRegistry } from './registry.ts';

// research-wing "The security lobby is a screening point", "The lobby fire behind the fire door", "The burnt lobby in
// Jay's act"; volumetric-fog "Fires light smoke from below" (openspec ep02-lobby-fire-redo D4, D8, D10).

// A headless canvas for the screens the lobby's props draw.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 256, height: 128, getContext: () => ctx, style: {} }) };

const level = readLevel('research_wing') as LevelData;
const W1 = level.rooms.find((r) => r.id === 'W1')!;
const props = W1.props ?? [];
const shownIn = (p: (typeof props)[number], flags: Record<string, boolean>): boolean =>
  (p.shownWhen === undefined || flags[p.shownWhen] === true) && (p.hiddenWhen === undefined || flags[p.hiddenWhen] !== true);

/** The lobby's solid boxes (world space, on the floor plan) under these flags. */
function solids(flags: Record<string, boolean>): Array<{ kit: string; min: THREE.Vector2; max: THREE.Vector2 }> {
  const mats = createMaterials(8, 4);
  const reg = new KitRegistry({ glb: {} });
  const out: Array<{ kit: string; min: THREE.Vector2; max: THREE.Vector2 }> = [];
  for (const p of props) {
    if (!shownIn(p, flags)) continue;
    const built = reg.create(p.kit, { ceiling: 3.6 - p.pos[1], area: 'dock', ...(p.params ?? {}) }, new Rng(1), mats);
    const m = at(p.pos[0], p.pos[1], p.pos[2], 0, ((p.rot ?? 0) * Math.PI) / 180, 0);
    for (const c of built.colliders) {
      if (c.enabled === false) continue;
      const b = transformBox(c, m);
      if (b.max[1] < 0.2 || b.min[1] > 2.0) continue; // walked over, or overhead
      out.push({ kit: p.kit, min: new THREE.Vector2(b.min[0], b.min[2]), max: new THREE.Vector2(b.max[0], b.max[2]) });
    }
  }
  reg.dispose();
  disposeMaterials(mats);
  return out;
}

/** The walk from the decontamination door, through the detector's arch, to the fire door. */
const ROUTE: Array<[number, number]> = [[74.4, 48.0], [77.0, 48.25], [78.6, 48.25], [81.6, 52.0]];

function distToSegment(px: number, pz: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}
/** Distance from the route to a box on the floor plan (0 when they overlap). */
function routeToBox(min: THREE.Vector2, max: THREE.Vector2): number {
  let best = Infinity;
  for (let i = 0; i + 1 < ROUTE.length; i++) {
    const a = ROUTE[i]!;
    const b = ROUTE[i + 1]!;
    // Sample the box's outline and the segment against it.
    for (let k = 0; k <= 20; k++) {
      const s = k / 20;
      for (const [x, z] of [[min.x + (max.x - min.x) * s, min.y], [min.x + (max.x - min.x) * s, max.y], [min.x, min.y + (max.y - min.y) * s], [max.x, min.y + (max.y - min.y) * s]] as const) {
        best = Math.min(best, distToSegment(x, z, a, b));
      }
      const px = a[0] + (b[0] - a[0]) * s;
      const pz = a[1] + (b[1] - a[1]) * s;
      if (px >= min.x && px <= max.x && pz >= min.y && pz <= max.y) return 0;
    }
  }
  return best;
}

test('the lobby is a screening point: desk, screens and sign north, gates and detector on the route, the waiting area south-west', () => {
  const intact = props.filter((p) => p.hiddenWhen === 'act_jay' && p.kit !== 'fire');
  const kits = new Set(intact.map((p) => p.kit));
  for (const k of ['console_bank', 'freight_sign', 'cctv_wall', 'staff_gate', 'metal_detector', 'sofa', 'concourse_bench', 'potted_plant', 'coffee_table', 'bin_station', 'notice_board', 'vending_machine']) {
    assert.ok(kits.has(k), `the lobby has a ${k}`);
  }
  for (const k of ['console_bank', 'freight_sign', 'cctv_wall']) {
    const p = intact.find((x) => x.kit === k)!;
    assert.ok(p.pos[2] < 47.5, `${k} on the north wall`);
  }
  for (const k of ['sofa', 'concourse_bench', 'potted_plant', 'coffee_table']) {
    const p = intact.find((x) => x.kit === k)!;
    assert.ok(p.pos[0] < 78 && p.pos[2] > 50, `${k} in the south-west waiting area`);
  }
  assert.equal(intact.filter((p) => p.kit === 'staff_gate').length, 2, 'two staff gates');
  // Every intact prop has a charred copy in the same place for Jay's act.
  for (const p of intact) {
    const burnt = props.find((x) => x.charred === true && x.kit === p.kit && x.pos.join() === p.pos.join() && (x.rot ?? 0) === (p.rot ?? 0));
    assert.ok(burnt, `${p.kit} at ${p.pos.join()} has a charred copy`);
    assert.equal(burnt.shownWhen, 'act_jay');
  }
  assert.ok(props.filter((p) => p.charred).every((p) => p.shownWhen === 'act_jay'), 'charred only in Jay\'s act');
});

test('the route from the decontamination door through the detector to the fire door is clear 1.4 m wide, before the fire and in Jay\'s act', () => {
  for (const flags of [{}, { wing_trails: true, wing_fire: true }, { wing_trails: true, wing_fire: true, act_jay: true }]) {
    for (const s of solids(flags)) {
      const d = routeToBox(s.min, s.max);
      assert.ok(d >= 0.7, `${s.kit} ${d.toFixed(2)} m from the route's middle (${JSON.stringify(flags)})`);
    }
  }
});

const FUEL = new Set(['console_bank', 'sofa', 'concourse_bench', 'bin_station', 'coffee_table']);

test('every burning fire stands on a fuel prop, and the fire starts at the desk', () => {
  const burning = props.filter((p) => p.kit === 'fire' && p.params?.['flames'] !== false);
  assert.equal(burning.length, 4);
  for (const f of burning) {
    const fuel = props.find((p) => FUEL.has(p.kit) && p.hiddenWhen === 'act_jay' && Math.abs(p.pos[0] - f.pos[0]) < 0.4 && Math.abs(p.pos[2] - f.pos[2]) < 0.4);
    assert.ok(fuel, `fire ${String(f.params?.['id'])} on furniture`);
    assert.ok(f.pos[1] >= 0.4, `fire ${String(f.params?.['id'])} burns on top of it, not on the floor`);
    assert.equal(typeof f.params?.['id'], 'string', 'named for fire:ignite');
  }
  const desk = burning.find((f) => f.params?.['id'] === 'lobby_fire_desk')!;
  assert.equal(props.find((p) => p.kit === 'console_bank' && Math.abs(p.pos[0] - desk.pos[0]) < 0.4)!.kit, 'console_bank');
  const core = W1.anchors!.find((a) => a.id === 'wing_fire_core')!;
  assert.ok(Math.hypot(core.pos[0] - desk.pos[0], core.pos[2] - desk.pos[2]) < 1, 'the ignition sound comes from the desk');
  // Smoke builds from nothing at the fire (startScale 0), banked from the ceiling.
  assert.equal(W1.fogVolume?.profile, 'smoke');
  assert.equal(W1.fogVolume?.startScale, 0);
});

// D4: the lobby's lamps, its fires and the flashlight all fit in the fog pass's light list, so no lamp drops silently.
test('the burning lobby sends no more than MAX_FOG_LIGHTS fog lights, the flashlight included', () => {
  // The lobby alone: its door sign needs the far room, so it stays out.
  const data: LevelData = { ...level, id: 'wing_lobby_test', rooms: [{ ...W1, props: props.filter((p) => p.kit !== 'door_sign') }], doors: [], playerStart: { room: 'W1', pos: [78, 0, 50], yaw: 0 }, checkpoints: [], pickups: [], vents: [], mapStations: [], glass: [] } as LevelData;
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  const lvl = new Level(data, { materials, registry, events: new EventBus(), scene: new THREE.Scene() });
  lvl.setFlagSource(() => ({ wing_trails: true, wing_fire: true }));
  lvl.update(2, 0.016, new THREE.Vector3(78, 1.7, 50), false);
  const flash = new THREE.SpotLight(0xfff1dc, 50, 20, 0.4, 0.5);
  flash.position.set(78, 1.4, 50);
  flash.target.position.set(76, 1.4, 52);
  const vol = lvl.fogVolumes().find((v) => v.room === 'W1')!;
  const all = lvl.collectFogLights(flash);
  const overlapping = selectFogLights(all, vol, Infinity);
  const fires = props.filter((p) => p.kit === 'fire' && p.params?.['flames'] !== false).length;
  assert.equal(overlapping.length, (W1.lights ?? []).length + fires + 1, 'lamps, fires and the flashlight all reach the smoke');
  assert.ok(overlapping.length <= MAX_FOG_LIGHTS, `${overlapping.length} fog lights`);
  // In Jay's act the smouldering heaps light it faintly instead.
  lvl.setFlagSource(() => ({ wing_trails: true, wing_fire: true, act_jay: true }));
  lvl.update(2.1, 0.016, new THREE.Vector3(78, 1.7, 50), false);
  assert.ok(selectFogLights(lvl.collectFogLights(flash), vol, Infinity).length <= MAX_FOG_LIGHTS);
  lvl.dispose();
  registry.dispose();
  disposeMaterials(materials);
  disposeMergeCaches();
});

// research-wing "Sector Comms Post off the service corridor": screens over Heins's desk (ep02-lobby-fire-redo D11).
test('a CCTV wall hangs over the W7 rail-comms console, clear of the clock and the beacon, its R16 tiles on static', () => {
  const w7 = (level.rooms.find((r) => r.id === 'W7')!.props ?? []);
  const cctv = w7.find((p) => p.kit === 'cctv_wall')!;
  const desk = w7.find((p) => p.kit === 'console_bank')!;
  const clock = w7.find((p) => p.kit === 'wall_clock')!;
  const beacon = w7.find((p) => p.kit === 'emergency_beacon')!;
  const width = Number(cctv.params?.['width']);
  const half = width / 2;
  const bottom = Number(cctv.params?.['y']);
  const height = ((width - 0.24) / 3) * (0.44 / 0.62) * 2 + 0.18;
  assert.ok(Math.abs(cctv.pos[0] - desk.pos[0]) < 0.3, 'centred over the desk');
  assert.equal(cctv.rot, desk.rot, 'facing the room, like the desk');
  assert.ok(bottom > 1.8, 'above the console\'s screens');
  assert.ok(bottom + height < 3.5, 'under the ceiling');
  // The clock (0.4 m across) and the beacon (on the desk, under 1.1 m) stay clear of it.
  assert.ok(Math.abs(clock.pos[0] - cctv.pos[0]) > half + 0.25, 'clear of the clock');
  assert.ok(beacon.pos[1] + 0.2 < bottom, 'clear above the beacon');
  const labels = String(cctv.params?.['labels']).split('|');
  const statics = String(cctv.params?.['static']).split('|').map(Number);
  const r16 = labels.flatMap((l, i) => (l.includes('R16') ? [i] : []));
  assert.ok(r16.length >= 1);
  assert.deepEqual(statics.sort(), r16.sort(), 'the R16 cameras, and only they, show static');
  assert.ok(labels.filter((l) => !l.includes('R16')).length >= 3, 'the wing\'s own cameras, labelled by place');
});
