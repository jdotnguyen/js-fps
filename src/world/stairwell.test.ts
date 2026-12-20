import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { validate } from '../core/validate.ts';
import { episodeDir, episodeIds } from '../data/contentFolders.ts';
import kitManifestJson from '../data/kit-manifest.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import { mergeDocuments } from '../data/types/documents.ts';
import { levelValidator, roomContains } from '../data/types/level.ts';
import type { P3 } from '../ai/nav.ts';
import { Interactions } from '../actors/interaction.ts';
import { BUOY_POS, GILES_CONSOLE_WALK, HALE_GLASS_WALK, HALE_PATH, HALE_STAND, OCEAN_WINDOW_POS, RELAY_STAGING } from './setpieces/relayClimax.ts';
import { WINDOW_HEAD, WINDOW_SILL } from './kit/types.ts';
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
      // No `doc`: unreadable paper dressing (the Signals wing's call log and magazines), as in documents.test.ts.
      if (prop.params?.['doc'] === undefined) continue;
      docPropCount++;
      const id = String(prop.params['doc']);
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
  for (const id of ['D_S02_C01', 'D_C01_B01', 'D_B01E_B01', 'D_B01E_E01', 'D_E01_E02', 'D_E02_E03', 'D_E02_E04', 'D_B01_H01']) {
    const d = level.doors.find((x) => x.id === id)!;
    const [x, , z] = d.cell;
    const [sx, sz] = STEP[d.rot]!;
    const sides = [owner.get(`${x},8,${z}`), owner.get(`${x + sx},8,${z + sz}`)];
    assert.deepEqual(new Set(sides), new Set(d.between), `${id} joins ${sides.join(' and ')}`);
  }
  // The Signals front office meets the bridge at a door (ep03-rootworks-to-relay: the bridge is reached through Signals,
  // not from the airlock). Open seams: the gallery into the booth, the lift lobby into the dome.
  assert.ok(has('E03_front_office', 1, -19) && has('B01_skybridge', 1, -20), 'the front office meets the Skybridge');
  assert.ok(has('H01_relay_gallery', 1, -26) && has('H02_hale_booth', 2, -26), 'the gallery meets the booth');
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

// openspec ep03-left-outside D2: the Signals wing stands west of the airlock without moving what was there, and leaves the
// water beside the bridge open.
test('the Signals wing moves no room and builds nothing beside the bridge', () => {
  const cells = (id: string): Array<readonly number[]> => level.rooms.find((r) => r.id === id)!.pieces.flatMap((p) => p.cells ?? (p.cell ? [p.cell] : []));
  const span = (id: string): string => {
    const xs = cells(id).map((c) => c[0]!);
    const zs = cells(id).map((c) => c[2]!);
    return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)].join(' ');
  };
  assert.equal(span('B01_entry'), '1 1 -18 -18');
  assert.equal(span('B01_skybridge'), '1 1 -24 -20');
  assert.equal(span('H01_relay_gallery'), '1 1 -27 -25');
  for (const r of level.rooms) {
    for (const [x, , z] of cells(r.id)) assert.ok(!(x === 0 && z! <= -20 && z! >= -24), `${r.id} stands in the water beside the bridge`);
  }
  for (const id of ['D_B01E_B01', 'D_B01_H01', 'D_E02_E04']) assert.equal(level.doors.find((d) => d.id === id)!.state, 'locked', id);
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
  const events = new EventBus();
  const built = await loadLevel(level, { materials: createMaterials(8, 4), registry, events, scene: new THREE.Scene() });
  try {
    const doors = (built as unknown as { doors: Array<{ collider: { enabled: boolean } }> }).doors;
    for (const d of doors) d.collider.enabled = false;
    const nav = built.navGraph();
    const p = (id: string): { x: number; y: number; z: number } => {
      const a = built.anchor(id);
      assert.ok(a, `anchor ${id}`);
      return { x: a.pos.x, y: a.pos.y, z: a.pos.z };
    };
    const entry = p('relay_entry');
    const aisle = built.walk(GILES_CONSOLE_WALK);
    assert.ok(aisle, 'Giles has a route around the Signal Lock operator');
    const watch = p('relay_giles_console');
    const seat = p('relay_giles_cctv');
    assert.ok(Math.hypot(watch.x - seat.x, watch.z - seat.z) < 0.9, 'Giles can settle from the standing mark beside his chair');
    const operator = p('relay_console_spot');
    for (const [i, b] of aisle.points.entries()) {
      const a = aisle.points[i - 1] ?? b;
      for (let j = 0; j <= 10; j++) {
        const t = j / 10;
        assert.ok(Math.hypot(a.x + (b.x - a.x) * t - operator.x, a.z + (b.z - a.z) * t - operator.z) > 0.7, 'Giles clears the operator');
      }
    }
    assert.ok(!nav.direct(entry, p('hale_booth_glass'), 0.35), 'observation glass seals the booth');
    const gallery = level.rooms.find(room => room.id === 'H01_relay_gallery')!;
    const monitor = gallery.props?.find(o => o.kit === 'security_monitor');
    const overlay = gallery.props?.find(o => o.kit === 'relay_watch');
    assert.ok(monitor && overlay && monitor.params?.id);
    assert.deepEqual(overlay.pos, monitor.pos, 'watch hardware follows the monitor');
    assert.equal(overlay.rot, monitor.rot);
    assert.equal(overlay.params?.id, monitor.params.id, 'tally listens to the same feed');
    // The loader reparents animated kit roots. A local-space tick must never
    // move the desk contents to the world origin or across the pressure seal.
    const booth = built.roomGroup('H02_hale_booth')!;
    const checkContents = () => {
      const loose = booth.getObjectsByProperty('name', 'relay:sheet');
      const badge = booth.getObjectByName('relay:badge');
      assert.ok(loose.length && badge);
      for (const item of [...loose, badge]) {
        const at = item.getWorldPosition(new THREE.Vector3());
        assert.equal(built.roomAt(at)?.data.id, 'H02_hale_booth', item.name + ' stays in the booth');
      }
    };
    events.emit('relay:state', { state: 'relay_ready', silent: true });
    checkContents();
    events.emit('relay:clear', {});
    checkContents();
    const goals = ['relay_console_spot', 'relay_mina_glass', 'relay_giles_console', 'relay_giles_approach', 'relay_mina_approach'].map(p);
    for (const prop of gallery.props ?? []) {
      if (prop.kit === 'document') goals.push({ x: prop.pos[0], y: 32, z: prop.pos[2] });
    }
    for (const goal of goals) {
      const end = nav.findPath(entry, goal, { radius: 0.35 })?.at(-1);
      assert.ok(end && Math.hypot(end.x - goal.x, end.z - goal.z) < 1.15, 'dry route to ' + JSON.stringify(goal));
    }
    for (const id of ['cp_relay_gallery', 'cp_relay_post_flood']) {
      const cp = level.checkpoints!.find(c => c.id === id)!;
      const [x, y, z] = cp.pos;
      const end = nav.findPath(entry, { x, y, z }, { radius: 0.35 })?.at(-1);
      assert.ok(end && Math.hypot(end.x - x, end.z - z) < 0.18, id + ' has standing clearance');
    }
    const shaft = p('lift_lobby_mid');
    assert.equal(built.roomAt(new THREE.Vector3(shaft.x, shaft.y + 0.5, shaft.z))?.data.id, 'C00_lift_lobby');
    const from = p('lift_lobby_exit');
    assert.ok(!nav.direct(from, shaft, 0.3), 'the lift doors are shut');
    for (const to of ['cons_entry', 'cons_clearing', 'cons_bench', 'cons_exit']) {
      const path = nav.findPath(from, p(to), { radius: 0.3 });
      assert.ok(path && path.length >= 1, `lift doors -> ${to} reachable on the navmesh`);
    }
    // openspec ep03-left-outside, ep03-rootworks-to-relay: a 0.4 m wide walker gets from the airlock to everything there
    // is to do in the wing (the board, Mina, the one local transfer), through the front office to the bridge, and back.
    const airlock = p('skybridge_airlock_start');
    const tasks: Array<[string, { x: number; y: number; z: number }]> = [
      ['the board', p('signals_board_spot')],
      ['Mina', p('signals_treat_spot')],
      ['the local transfer', p('signals_breaker_hall')],
      ['the front office exit', p('signals_giles_bridge_door')],
      ['the Skybridge', p('skybridge_start')],
    ];
    for (const [what, at] of tasks) {
      for (const [a, b] of [[airlock, at], [at, airlock]] as const) {
        const path = nav.findPath(a, b, { radius: 0.2 });
        const end = path?.at(-1);
        assert.ok(end && Math.hypot(end.x - b.x, end.z - b.z) < 0.5, `airlock <-> ${what}`);
      }
    }
    // The exterior hull leaves the ways through open: the lift's doorway into the shaft head, and the front office's north
    // door onto the Skybridge (both join rooms that are outside the hull).
    built.group.updateMatrixWorld(true);
    // The schematic used to respond only at the base of its pedestal.
    const screen = built.group.getObjectByName('skybridge:schematic');
    assert.ok(screen);
    const interactions = new Interactions();
    const unregister = built.registerInteractions(interactions);
    const eye = new THREE.Vector3().copy(p('skybridge_mid'));
    eye.y += 1.7;
    const toScreen = screen.getWorldPosition(new THREE.Vector3()).sub(eye).normalize();
    assert.equal(interactions.pick(eye, toScreen)?.item.id, 'document:ep03_skybridge_map');
    unregister();
    for (const id of ['bridge_mina', 'bridge_giles_panel', 'skybridge_north']) {
      const goal = p(id);
      const end = nav.findPath(p('skybridge_start'), goal, { radius: 0.35 })?.at(-1);
      assert.ok(end && Math.hypot(end.x - goal.x, end.z - goal.z) < 0.35, id + ' reachable past the schematic');
    }
    const hull = built.group.getObjectByName('station-hull')!;
    const plates = (a: [number, number, number], b: [number, number, number]): number => {
      const from = new THREE.Vector3(...a);
      const dir = new THREE.Vector3(...b).sub(from);
      return new THREE.Raycaster(from, dir.clone().normalize(), 0, dir.length()).intersectObject(hull, true).length;
    };
    assert.equal(plates([-4, 33.6, -14], [-4, 33.4, -7]), 0, 'no hull plate between the dome and the shaft head');
    assert.equal(plates([4, 33.6, -76], [4, 33.6, -81]), 0, 'no hull plate between the front office and the Skybridge');
    // The walkway is at deck level and the forest floor 1.2 m below it.
    assert.equal(built.roomAt(new THREE.Vector3(4, 30.8 + 0.5, -40))?.data.id, 'C01_conservatory', 'the sunken forest floor is in the dome');
  } finally {
    built.dispose();
    g.document = prevDoc;
    g.Path2D = prevPath;
  }
});

// ep03-relay-finale-polish 1.2: the relay is staged on the moved rooms. Hale and Giles walk only inside the
// rooms they belong to, the strike and the spray start at the booth's ocean pane, and the buoy rises from its cradle out
// in the sea beyond the gallery's tall launch window.
test('the relay actors stay in their rooms, the breach starts at the ocean pane and the buoy beyond the launch window', () => {
  const byId = new Map(level.rooms.map((r) => [r.id, r]));
  const booth = byId.get('H02_hale_booth')!;
  const gallery = byId.get('H01_relay_gallery')!;
  const anchor = (room: typeof booth, id: string): P3 => {
    const a = room.anchors?.find((x) => x.id === id);
    assert.ok(a, `anchor ${id} in ${room.id}`);
    return { x: a.pos[0], y: a.pos[1], z: a.pos[2] };
  };
  const walk = (room: typeof booth, path: readonly P3[], what: string): void => {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!;
      const b = path[i]!;
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
      for (let k = 0; k <= n; k++) {
        const p: [number, number, number] = [a.x + ((b.x - a.x) * k) / n, a.y + 0.9, a.z + ((b.z - a.z) * k) / n];
        assert.ok(roomContains(room, p), `${what} leaves ${room.id} at ${p.map((v) => v.toFixed(2)).join(', ')}`);
      }
    }
  };
  // Hale's marks are the booth anchors the session moves him between, and the set piece's path names the same points.
  const haleMarks = ['hale_booth_stand', 'hale_booth_glass', 'hale_booth_swept'].map((id) => anchor(booth, id));
  HALE_PATH.forEach((p, i) => assert.ok(Math.hypot(p.x - haleMarks[i]!.x, p.z - haleMarks[i]!.z) < 0.01, `Hale mark ${i} matches its anchor`));
  assert.ok(booth.npcs?.some((n) => n.id === 'hale' && n.look === 'hale' && n.at === 'hale_booth_stand'), 'Hale sits at his intercom on his cast body');
  // His run to the glass goes round the desk's east end, by the booth's walk.
  const run = booth.walks?.find((w) => w.id === HALE_GLASS_WALK);
  assert.ok(run, `the booth has Hale's walk ${HALE_GLASS_WALK}`);
  const runPts = run.points.map((p) => (typeof p === 'string' ? anchor(booth, p) : { x: p[0], y: p[1], z: p[2] }));
  assert.ok(Math.hypot(runPts[0]!.x - HALE_STAND.x, runPts[0]!.z - HALE_STAND.z) < 0.01 && Math.hypot(runPts.at(-1)!.x - HALE_PATH[1]!.x, runPts.at(-1)!.z - HALE_PATH[1]!.z) < 0.01, 'from his intercom to the glass');
  walk(booth, [...runPts, HALE_PATH[2]!], 'Hale');
  walk(gallery, ['relay_entry', 'relay_giles_spot', 'relay_giles_console', 'relay_giles_cctv'].map((id) => anchor(gallery, id)), 'Giles');

  // The strike and the spray start at the window behind Hale: the north pane of booth cell (2, -26), on its glass.
  const piece = (room: typeof booth, kit: string, x: number, z: number, rot: number): boolean =>
    room.pieces.some((p) => p.kit === kit && (p.rot ?? 0) === rot && (p.cells ?? (p.cell ? [p.cell] : [])).some((c) => c[0] === x && c[2] === z));
  assert.ok(piece(booth, 'wall_window', 2, -26, 0), 'the booth has its ocean pane north of cell 2,-26');
  assert.ok(OCEAN_WINDOW_POS.x > 6 && OCEAN_WINDOW_POS.x < 10 && Math.abs(OCEAN_WINDOW_POS.z + 106) < 0.6, 'strike and spray start at that pane');
  assert.ok(OCEAN_WINDOW_POS.y - 32 > WINDOW_SILL && OCEAN_WINDOW_POS.y - 32 < WINDOW_HEAD, 'at the height of its glass');
  const cracks = booth.props?.find((p) => p.params?.['id'] === 'h02_ocean_window');
  assert.ok(cracks && Math.abs(cracks.pos[0] - OCEAN_WINDOW_POS.x) < 1 && Math.abs(cracks.pos[2] - OCEAN_WINDOW_POS.z) < 0.5, 'its cracks are on that pane');
  // From the gallery door the pane is behind Hale.
  const door = anchor(gallery, 'relay_entry');
  const toHale = Math.atan2(HALE_STAND.x - door.x, -(HALE_STAND.z - door.z));
  const toPane = Math.atan2(OCEAN_WINDOW_POS.x - door.x, -(OCEAN_WINDOW_POS.z - door.z));
  assert.ok(Math.abs(toHale - toPane) < 0.12, 'the failing pane lies behind Hale seen from the door');
  assert.ok(toHale < (45 * Math.PI) / 180, 'Hale is within the arrival view');
  const pane = booth.props?.find(p => p.kit === 'relay_ocean_pane');
  assert.ok(pane && Math.abs(pane.pos[2] - OCEAN_WINDOW_POS.z) < 0.03, 'spray starts on the struck pane');

  // The buoy's cradle: out in the sea north of the gallery, framed by its tall launch window.
  assert.ok(piece(gallery, 'wall_window_tall', 1, -27, 0), 'the gallery has its tall launch window north of cell 1,-27');
  const rig = gallery.props?.find((p) => p.kit === 'relay_buoy_rig');
  assert.ok(rig, 'the buoy rig is in the gallery data');
  assert.ok(Math.hypot(rig.pos[0] - BUOY_POS.x, rig.pos[2] - BUOY_POS.z) < 0.01, 'the buoy rises from its cradle');
  assert.ok(BUOY_POS.z < -110.5 && BUOY_POS.x > 2 && BUOY_POS.x < 6, 'beyond the launch window, on the ocean side');
});
