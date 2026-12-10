import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { validate } from '../core/validate.ts';
import { episodeDir, episodeIds } from '../data/contentFolders.ts';
import kitManifestJson from '../data/kit-manifest.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import { mergeDocuments } from '../data/types/documents.ts';
import { levelValidator, roomContains } from '../data/types/level.ts';
import { RELAY_STAGING } from './setpieces/relayClimax.ts';
import { KitRegistry, validateKitManifest } from './registry.ts';

const kitManifest = validate(validateKitManifest, kitManifestJson, 'data/kit-manifest.json');
const kitIds = new KitRegistry(kitManifest, undefined).ids();
const level = validate(levelValidator(kitIds), readLevel('stairwell'), 'episodes/ep03/levels/stairwell');

test('stairwell level validates and connects Conservatory -> Skybridge -> Relay Gallery & Hale Booth on Deck 9', () => {
  const roomIds = new Set(level.rooms.map((r) => r.id));
  for (const required of ['S01', 'S02_vestibule', 'C01_conservatory', 'B01_entry', 'B01_skybridge', 'H01_relay_gallery', 'H02_hale_booth']) {
    assert.ok(roomIds.has(required), `missing room ${required}`);
  }
  const byId = new Map(level.rooms.map((r) => [r.id, r]));
  for (const d of level.doors) {
    assert.ok(byId.has(d.between[0]), `door ${d.id} missing room ${d.between[0]}`);
    assert.ok(byId.has(d.between[1]), `door ${d.id} missing room ${d.between[1]}`);
  }
  assert.ok(level.doors.some((d) => d.id === 'D_B01_H01' && d.between[0] === 'B01_skybridge' && d.between[1] === 'H01_relay_gallery'));
  assert.ok(byId.get('H02_hale_booth')?.water, 'H02_hale_booth defines standing water for the breach flood');
  assert.equal(byId.get('H01_relay_gallery')?.water, undefined, 'H01_relay_gallery stays dry');
});

test('every document prop in stairwell resolves to a unique document id across all episodes', () => {
  const sources: Record<string, unknown> = {};
  const shared = new URL('../data/documents.json', import.meta.url);
  if (existsSync(shared)) sources['data/documents.json'] = JSON.parse(readFileSync(shared, 'utf8'));
  for (const ep of episodeIds()) {
    const file = new URL('documents.json', episodeDir(ep));
    if (existsSync(file)) sources[`episodes/${ep}/documents.json`] = JSON.parse(readFileSync(file, 'utf8'));
  }
  const docs = mergeDocuments(sources);
  let docPropCount = 0;
  for (const room of level.rooms) {
    for (const prop of room.props ?? []) {
      if (prop.kit !== 'document') continue;
      docPropCount++;
      const id = String(prop.params?.['doc'] ?? '');
      assert.ok(docs[id], `${room.id} document prop references missing doc "${id}"`);
    }
  }
  assert.ok(docPropCount >= 3, 'Episode 3 places its Skybridge & Relay documents');
});

// ep03-conservatory-overhaul D1 (spec skybridge-relay "The rooms north of the dome stay connected"): with the 60 m dome,
// the rooms north of it moved 32 m north; they still meet cell to cell, and the relay climax stages inside them.
test('the rooms around the dome adjoin without gaps or overlaps, and the relay staging lies inside its rooms', () => {
  const cellsOf = new Map<string, Set<string>>();
  const owner = new Map<string, string>();
  for (const r of level.rooms) {
    const set = new Set<string>();
    for (const p of r.pieces) for (const c of p.cells ?? (p.cell ? [p.cell] : [])) set.add(`${c[0]},${c[1]},${c[2]}`);
    cellsOf.set(r.id, set);
    for (const k of set) {
      assert.ok(!owner.has(k) || owner.get(k) === r.id, `cell ${k} is in both ${owner.get(k)} and ${r.id}`);
      owner.set(k, r.id);
    }
  }
  const has = (room: string, x: number, z: number): boolean => cellsOf.get(room)!.has(`${x},8,${z}`);
  // Doors: the door's cell is in one room and the cell across its side in the other.
  const STEP: Record<number, [number, number]> = { 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] };
  for (const id of ['D_S02_C01', 'D_C01_B01', 'D_B01_H01']) {
    const d = level.doors.find((x) => x.id === id)!;
    const [x, , z] = d.cell;
    const [sx, sz] = STEP[d.rot]!;
    const sides = [owner.get(`${x},8,${z}`), owner.get(`${x + sx},8,${z + sz}`)];
    assert.deepEqual(new Set(sides), new Set(d.between), `${id} joins ${sides.join(' and ')}`);
  }
  // Open seams: the airlock into the bridge, the gallery into the booth, the lift lobby into the dome.
  assert.ok(has('B01_entry', 1, -18) && has('B01_skybridge', 1, -19), 'the airlock meets the Skybridge');
  assert.ok(has('H01_relay_gallery', 2, -26) && has('H02_hale_booth', 3, -26), 'the gallery meets the booth');
  assert.ok(has('C00_lift_lobby', -1, -2) && has('C01_conservatory', -1, -3), 'the lift lobby meets the dome');
  // The dome is 15 x 15 cells centred on cell (1, -10), world (4, 32, -40).
  assert.equal(cellsOf.get('C01_conservatory')!.size, 225);
  for (const [x, z] of [[-6, -3], [8, -17], [1, -10]] as const) assert.ok(has('C01_conservatory', x, z), `dome cell ${x},${z}`);
  // Staging points of the relay climax.
  const byId = new Map(level.rooms.map((r) => [r.id, r]));
  for (const s of RELAY_STAGING) {
    if (!s.room) continue;
    assert.ok(roomContains(byId.get(s.room)!, [s.pos.x, s.pos.y, s.pos.z]), `relay staging ${s.id} outside ${s.room}`);
  }
  const buoy = RELAY_STAGING.find((s) => s.id === 'buoy')!;
  assert.ok(!level.rooms.some((r) => roomContains(r, [buoy.pos.x, buoy.pos.y, buoy.pos.z])), 'the buoy rises outside the station');
});

// ep03-conservatory-overhaul D8, D15: the walkway outside the lift reaches the rest of the dome and the forest floor,
// while the lift's shut doors keep the shaft behind them out of reach.
test('the walkway outside the lift is nav-reachable to the dome and down a ramp to the clearing', async () => {
  const g = globalThis as { document?: unknown; Path2D?: unknown };
  const prevDoc = g.document;
  const prevPath = g.Path2D;
  const noop = (): undefined => undefined;
  const grad = (): { addColorStop: () => undefined } => ({ addColorStop: noop });
  const ctx = new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: grad, createRadialGradient: grad }, { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop) });
  g.document ??= { createElement: () => ({ width: 64, height: 64, getContext: () => ctx, style: {} }) };
  g.Path2D ??= function Path2D(): unknown {
    return new Proxy({}, { get: () => noop });
  };
  const THREE = await import('three');
  const { EventBus } = await import('../core/events.ts');
  const { createMaterials } = await import('../render/materials.ts');
  const { loadLevel } = await import('./level.ts');
  const { initNavmesh } = await import('../ai/navmesh.ts');
  await initNavmesh();
  const registry = new KitRegistry({ glb: {} });
  const built = await loadLevel(level, { materials: createMaterials(8, 4), registry, events: new EventBus(), scene: new THREE.Scene() });
  try {
    const doors = (built as unknown as { doors: Array<{ collider: { enabled: boolean } }> }).doors;
    for (const d of doors) d.collider.enabled = false;
    const nav = built.navGraph();
    const p = (id: string): { x: number; y: number; z: number } => {
      const a = built.anchor(id);
      assert.ok(a, `anchor ${id}`);
      return { x: a.pos.x, y: a.pos.y, z: a.pos.z };
    };
    const shaft = p('lift_lobby_mid');
    assert.equal(built.roomAt(new THREE.Vector3(shaft.x, shaft.y + 0.5, shaft.z))?.data.id, 'C00_lift_lobby');
    const from = p('lift_lobby_exit');
    assert.ok(!nav.direct(from, shaft, 0.3), 'the lift doors are shut');
    for (const to of ['cons_entry', 'cons_exit', 'cons_clearing', 'cons_bench']) {
      const path = nav.findPath(from, p(to), { radius: 0.3 });
      assert.ok(path && path.length >= 1, `lift doors -> ${to} reachable on the navmesh`);
    }
    // The exterior hull leaves the ways through open: the lift's doorway into the shaft head, and the airlock's north end
    // onto the Skybridge (both join rooms that are outside the hull).
    built.group.updateMatrixWorld(true);
    const hull = built.group.getObjectByName('station-hull')!;
    const plates = (a: [number, number, number], b: [number, number, number]): number => {
      const from = new THREE.Vector3(...a);
      const dir = new THREE.Vector3(...b).sub(from);
      return new THREE.Raycaster(from, dir.clone().normalize(), 0, dir.length()).intersectObject(hull, true).length;
    };
    assert.equal(plates([-4, 33.6, -14], [-4, 33.4, -7]), 0, 'no hull plate between the dome and the shaft head');
    assert.equal(plates([4, 33.6, -71], [4, 33.6, -78]), 0, 'no hull plate between the airlock and the Skybridge');
    // The walkway is at deck level and the forest floor 1.2 m below it.
    assert.equal(built.roomAt(new THREE.Vector3(4, 30.8 + 0.5, -40))?.data.id, 'C01_conservatory', 'the sunken forest floor is in the dome');
  } finally {
    built.dispose();
    g.document = prevDoc;
    g.Path2D = prevPath;
  }
});
