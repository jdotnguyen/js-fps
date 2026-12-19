import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { validate } from '../core/validate.ts';
import { EventBus } from '../core/events.ts';
import { validateItemTable } from '../data/types/items.ts';
import { levelValidator, type LevelData } from '../data/types/level.ts';
import { validateUiText } from '../data/types/uiText.ts';
import { Inventory } from '../game/inventory.ts';
import type { Materials } from '../render/materials.ts';
import { withVertexColors } from './kit/merge.ts';
import { Rng } from '../core/rng.ts';
import type { Interactable, Interactions } from '../actors/interaction.ts';
import { DEFAULT_MOTOR, moveBody, type MotorState } from '../actors/motor.ts';
import type { P3 } from '../ai/nav.ts';
import { GIVE_WAY } from '../ai/giveWay.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { contentFile, contentFiles } from '../data/contentFolders.ts';

// slice01 (ADR-0014/0023, intro-sequence spec): the level validates, builds headlessly (no WebGL, a stub 2D
// canvas), provides every anchor the draft sequences use, reports each room's draw calls,
// and a body can walk the critical path through the real colliders and doors.

// ---- headless stubs: canvas 2D contexts that draw nothing
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { KitRegistry } = await import('./registry.ts');
const { Level } = await import('./level.ts');

const json = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const items = validate(validateItemTable, json('../data/items.json'), 'data/items.json');
const ui = validate(validateUiText, json('../data/dialogue/ui.json'), 'data/dialogue/ui.json');
const registry = new KitRegistry({ glb: {} });
const data: LevelData = validate(levelValidator(registry.ids(), { items: new Set(Object.keys(items)), uiText: new Set(Object.keys(ui)) }), readLevel('slice01'), 'slice01');

function fakeMaterials(): Materials {
  const s = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });
  return {
    paintTeal: s(0x2f6f70), paintDark: s(0x222222), paintBone: s(0xccccbb), steel: s(0x888888), diamond: s(0x777777),
    grating: s(0x666666), rubber: s(0x111111), hazard: s(0xccaa00),
    labTile: s(0x889096), labPanel: s(0xb2b8bc), concrete: s(0x55585a),
    diamondHazard: s(0x886622), diamondRusty: s(0x775544), hazardClean: s(0xccaa00), rustHeavy: s(0x664433),
    rustDrip: s(0x775533), rustBlotch: s(0x887766), concreteFloor: s(0x55585a), concretePainted: s(0x333537),
    tileBroken: s(0x889096), tileWall: s(0xaaaaaa), tileWashroom: s(0x667777), signDanger: s(0xaa4422),
    servicePaint: s(0x777879), hullPlate: s(0x667076), boltPanel: s(0x778088), steelBrushed: s(0x88929a), deckCorrugated: s(0x444a50),
    acousticCeiling: s(0x9a9e9a), vinylPanel: s(0xb8b0a0), officeCeiling: s(0xccccca), woodPanel: s(0x6a4a30), carpet: s(0x2e3440),
    steelDark: s(0x465058), cleanWall: s(0xb8b6ac), cleanSlate: s(0x62707a), cleanTeal: s(0x3b787c), sterileWhite: s(0xffffff), deconFloor: s(0xc3ccd2), bloom: s(0xc8c8c8), steelScratched: s(0x88929a), aluminiumScratched: s(0xa4a8aa),
    glass: new THREE.MeshPhysicalMaterial({ transparent: true }),
    antiGlareGlass: new THREE.MeshPhysicalMaterial({ transparent: true }),
    black: s(0x000000), cable: s(0x111111), glowCyan: s(0x00ffff),
  };
}

function build(inventory: Inventory | null = null): { level: InstanceType<typeof Level>; events: EventBus } {
  const events = new EventBus();
  const level = new Level(data, { materials: fakeMaterials(), registry, events, scene: new THREE.Scene(), inventory, uiText: ui });
  return { level, events };
}

/** One build for the tests that only read the level; a test that sets doors, power or events, or updates the level, builds its own (lean-test-suite D4). */
let shared: ReturnType<typeof build> | undefined;
const sharedBuild = (): ReturnType<typeof build> => (shared ??= build());

const ROOMS = ['R01', 'R01w', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12a', 'R12b', 'R12c', 'R12d', 'R12e', 'R13a', 'R13b', 'R13c', 'R13d', 'R13e', 'R14a', 'R14b', 'R14c', 'R14d', 'R14e', 'R15a', 'R16a', 'R16b', 'R16c'];

test('slice01 validates: every ADR-0014/0023 room, areas, map stations, checkpoints', () => {
  const ids = new Set(data.rooms.map((r) => r.id));
  for (const id of ROOMS) assert.ok(ids.has(id), `room ${id}`);
  const areas = new Set(data.rooms.map((r) => r.area));
  for (const a of ['dock', 'commons', 'gallery', 'hydroponics', 'dive_bay', 'admin', 'labs', 'security', 'medbay', 'tunnel', 'transit']) assert.ok(areas.has(a), `area ${a}`);
  // Nothing hostile in the quiet half: every spawn waits for its group.
  const spawns = data.rooms.flatMap((r) => r.spawns ?? []);
  for (const s of spawns) assert.equal(s.active, false, s.id);
  // r11-terminal-puzzle-and-battery-swap: R06 cover and R09 tunnel only; R11 Power Bay and R13d have zero combat spawns.
});

test('slice01 builds headlessly; every anchor the draft sequences use exists; NPCs are placed', () => {
  const { level } = sharedBuild();
  for (const file of ['intro_shift_change', 'briefing_gallery', 'commons', 'rounds', 'drop']) {
    const text = readFileSync(contentFile('sequences', `${file}.json`), 'utf8');
    for (const match of text.matchAll(/"fixture":\s*"([^"]+)"/g)) {
      assert.ok(level.paSpeakerAt(level.spawn.position, match[1]), `${file}: fixture ${match[1]}`);
    }
    const names = [...new Set([...text.matchAll(/"anchor:([A-Za-z0-9_-]+)"/g)].map((m) => m[1]!))];
    assert.ok(names.length >= (file === 'drop' ? 1 : 3), file);
    for (const n of names) assert.ok(level.anchor(n), `${file}: anchor:${n}`);
  }
  for (const n of ['dock_door', 'dock_window', 'post_front', 'abyss_window_walk', 'window_jay', 'window_giles', 'window_okafor', 'kitchen_door', 'kitchen_stand', 'counter', 'counter_giles', 'counter_okafor', 'priya_enter', 'priya_offer', 'priya_walkout', 'priya_offstage']) assert.ok(level.anchor(n), `intro-sequence anchor ${n}`);
  for (const n of ['walkby_stop', 'walkby_queue', 'arch', 'arch_scan', 'arch_exit', 'guard_post', 'post_okafor']) assert.ok(level.anchor(n), `dock-checkpoint anchor ${n}`);
  const npcs = new Map(level.npcSpawns().map((n) => [n.id, n]));
  for (const id of ['giles', 'okafor', 'priya', 'cook', 'ruiz', 'sung', 'heins', 'hale']) assert.ok(npcs.has(id), `npc ${id}`);
  // The dock and walk mount on different walls. Compare the sound origin to the actual grille mesh.
  for (const id of ['pa_dock', 'pa_walk']) {
    const sound = level.paSpeakerAt(level.spawn.position, id)!;
    const fixture = level.debug.wallProps.find(p => p.source.startsWith(`pa_speaker:${id}@`))!;
    assert.ok(fixture.boxes.some(box => box.getCenter(new THREE.Vector3()).distanceTo(sound) < 0.001), id);
  }
  assert.equal(level.paSpeakerAt(level.spawn.position, 'missing'), null);
  for (const room of data.rooms.filter(r => ['hydroponics', 'dive_bay', 'admin', 'commons'].includes(r.area ?? ''))) {
    const floor = room.pieces.find(p => p.kit.startsWith('floor'))!;
    const [x, , z] = (floor.cell ?? floor.cells![0])!;
    assert.ok(level.paSpeakerAt(new THREE.Vector3(4 * x, 1.62, 4 * z)), `PA coverage in ${room.id}`);
  }
});

test('the closed airlock hides its waiting crew through the dock windows', () => {
  const { level } = build();
  level.setDoor('D_dock', 'locked');
  const shell = level.group.getObjectByName('room:R01a')!;
  const door = level.group.getObjectByName('door:D_dock')!;
  level.group.updateMatrixWorld(true);
  for (const view of ['post_front', 'walk_window']) {
    const eye = level.anchor(view)!.pos.clone();
    eye.y += 1.62;
    level.renderFromEye(eye, () => {
      assert.ok(shell.visible, `airlock must draw from ${view} with D_dock shut`);
      for (const id of ['giles', 'okafor', 'ruiz', 'sung']) {
        const head = level.anchor(`${id}_start`)!.pos.clone();
        head.y += 1.65;
        const ray = new THREE.Raycaster(eye, head.clone().sub(eye).normalize(), 0, eye.distanceTo(head));
        const hits = ray.intersectObjects([shell, door]);
        assert.ok(hits.some(({ object }) => object instanceof THREE.Mesh && !object.material.transparent), `${id} exposed from ${view}`);
      }
    });
  }
});

test('the dock walk sees the Commons hull across the water even with the kitchen culled', () => {
  const { level } = sharedBuild();
  const hull = level.group.getObjectByName('station-hull')!;
  const commons = level.group.getObjectByName('room:R02')!;
  const cook = level.anchor('cook_stand')!.pos.clone();
  cook.y += 1.65;
  level.group.updateMatrixWorld(true);
  for (const z of [3.0, 4.2, 5.1]) {
    const eye = new THREE.Vector3(25.7, 1.65, z);
    level.renderFromEye(eye, () => {
      assert.equal(commons.visible, false);
      const ray = new THREE.Raycaster(eye, cook.clone().sub(eye).normalize(), 0, eye.distanceTo(cook));
      const hit = ray.intersectObject(hull)[0];
      assert.ok(hit, 'solid kitchen plating must precede the cook');
      assert.ok(hit.point.z > 9.8 && hit.point.z < 10.01, 'ray clears the dock window and hits the north kitchen wall');
    });
  }
  const toSea = new THREE.Raycaster(new THREE.Vector3(8, 1.65, -1), new THREE.Vector3(0, 0, -1));
  assert.equal(toSea.intersectObject(hull).length, 0, 'the main dock window still opens onto the sub berth');
  const fromBelow = new THREE.Raycaster(new THREE.Vector3(24, -4, 36), new THREE.Vector3(0, 1, 0), 0, 4);
  assert.ok(fromBelow.intersectObject(hull).length > 0, 'the launch trunk is closed by its skirt and outer hatch (dive-bay spec)');
});

test('slice01 Part A: the drop, the glimpse and the rounds have what they need in the level', () => {
  const { level } = sharedBuild();
  const emits = new Set(data.rooms.flatMap((r) => (r.triggers ?? []).map((t) => t.emit)));
  for (const e of ['trigger:commons_to_gallery', 'trigger:gallery_brief_spot', 'trigger:gallery_enter', 'round:hydro_log', 'round:dive_case', 'trigger:hale_office', 'trigger:security_booth', 'trigger:hydro_store_enter', 'trigger:dive_lockers_enter', 'commons:radio']) assert.ok(emits.has(e), `trigger ${e}`);
  assert.ok(JSON.stringify(data).includes('"sample_case"'), 'the dive sample case is placed');
  const r03 = data.rooms.find((r) => r.id === 'R03')!;
  for (const a of ['cam04_pos', 'cam04_look', 'cam04_figure', 'dawdle_call', 'gallery_door', 'brief_giles', 'brief_okafor']) assert.ok(level.anchor(a), `anchor ${a}`);
  // render-lighting spec (fidelity-first-rendering): every R03 fixture takes a real light, and every one asks for
  // shadows.
  assert.ok((r03.lights?.filter((l) => l.pool !== false).length ?? 0) <= 12, 'R03 stays within the pooled light budget');
});

// ---------------------------------------------------------------- the critical path, walked

interface DoorPeek {
  data: { id: string };
  collider: { enabled: boolean };
}

test('slice01 critical path: nav-reachable and walkable through the real doors', () => {
  const inventory = new Inventory(items);
  const { level, events } = build(inventory);
  const uses = new Map<string, Interactable>();
  level.registerInteractions({ add: (i: Interactable) => (uses.set(i.id, i), () => undefined) } as unknown as Interactions);
  const entered: string[] = [];
  const fired: string[] = [];
  events.on('room:entered', ({ id }) => void entered.push(id));
  events.on('trigger:fired', ({ event }) => void fired.push(event));
  const doors = (level as unknown as { doors: DoorPeek[] }).doors;
  const nav = level.navGraph();
  const EYE = 1.7;
  // Start at Jay's authored post. The old hard-coded point is inside the watch desk.
  const { x, y, z } = level.spawn.position;
  const body: MotorState = { x, y, z, vy: 0, grounded: true };
  const eye = new THREE.Vector3();
  let t = 0;
  const tick = (dt: number): void => {
    t += dt;
    level.update(t, dt, eye.set(body.x, body.y + EYE, body.z), false);
  };
  /** Route ignoring door state (doors open as the walker reaches them, like the player). */
  const route = (to: P3): P3[] => {
    const saved = doors.map((d) => d.collider.enabled);
    for (const d of doors) d.collider.enabled = false;
    const path = nav.findPath({ x: body.x, y: body.y, z: body.z }, to, { radius: 0.3 });
    doors.forEach((d, i) => (d.collider.enabled = saved[i]!));
    assert.ok(path, `no nav route from ${body.x.toFixed(1)},${body.z.toFixed(1)} to ${to.x},${to.z}`);
    return path!;
  };
  const walkTo = (name: string, to: P3 = level.anchor(name)!.pos): void => {
    for (const wp of route(to)) {
      let stuck = 0;
      let best = Infinity;
      for (let step = 0; step < 30 * 40; step++) {
        const dx = wp.x - body.x;
        const dz = wp.z - body.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) break;
        const v = Math.min(d, 4 / 30);
        moveBody(body, (dx / d) * v, (dz / d) * v, 1 / 30, DEFAULT_MOTOR, level.collision);
        tick(1 / 30);
        if (d < best - 0.05) {
          best = d;
          stuck = 0;
        } else if (++stuck > 30 * 4) assert.fail(`walk to ${name}: stuck at ${body.x.toFixed(2)},${body.z.toFixed(2)} (waypoint ${wp.x.toFixed(1)},${wp.z.toFixed(1)}, room ${level.currentRoomId()})`);
      }
    }
    assert.ok(Math.hypot(to.x - body.x, to.z - body.z) < 0.6, `reached ${name}`);
    // On the floor the anchor stands on: the deck, or a sunken floor (level-kit spec: the R09 sump).
    assert.ok(Math.abs(body.y - to.y) < 0.05, `${name}: feet on its floor (y ${body.y.toFixed(2)}, anchor ${to.y.toFixed(2)})`);
  };
  const use = (id: string): void => {
    const it = uses.get(id);
    assert.ok(it, `interactable ${id}`);
    it!.use();
  };
  const at = (x: number, z: number): P3 => ({ x, y: 0, z });

  tick(1 / 30);
  // Quiet half: intro walk, briefing, the three rounds (any order), the card backtrack.
  walkTo('walk_window');
  walkTo('kitchen_stand');
  // The lunch booth is a detour from any doorway, even before Jay knows the order of his rounds.
  const booth = data.rooms.find((r) => r.id === 'R02')!.props!.find((p) => p.kit === 'commons_booth')!;
  for (const door of data.doors.filter((d) => d.between.includes('R02'))) {
    const yaw = door.rot * Math.PI / 180;
    // One metre inside the room. Each door is authored from the Commons cell.
    walkTo(door.id, at(door.cell[0] * 4 - Math.sin(yaw), door.cell[2] * 4 - Math.cos(yaw)));
    walkTo('window booth from ' + door.id, at(booth.pos[0], booth.pos[2] - 1.3));
  }
  walkTo('brief_jay');
  walkTo('cp_round_admin');
  use('pickup:P_card_l2');
  assert.ok(inventory.has('card_l2'));
  walkTo('admin_cam_view');
  walkTo('cp_round_hydro');
  walkTo('hydro_store_moment');
  walkTo('hydro_alarm', at(48.6, 28.4));
  walkTo('cp_round_dive');
  walkTo('dive_case_locker', at(15.8, 40));
  // dive-bay spec (finale-transit-rooms-geometry): no doorway connects Launch Hall to R13d.
  assert.equal(level.doorStates()['D_R13b_R13d'], undefined);
  walkTo('drop_jay');
  // The drop: lockdown behind, the way to R05 opens (sequences do this with setDoor/unlock).
  level.setDoor('D_R02_R03', 'sealed');
  assert.ok(level.unlock('D_R03_R05', 'script'));
  walkTo('r05_entry');
  walkTo('r06_hold');
  assert.ok(level.unlock('D_R06_R07', 'engineer'));
  level.setDoor('D_R06_R07', 'open');
  walkTo('cp_security', at(0, 40.2));
  assert.ok(level.unlock('D_R07_R07a', 'engineer'));
  walkTo('r07_panel');
  assert.ok(level.unlock('D_R07_R09', 'medic'));
  walkTo('r09_mid');
  walkTo('valve', at(36.9, 52.8));
  use('trigger:trig_r10_valve');
  assert.equal(level.doorStates()['D_R10_R11'], 'closed', 'valve unlocks the control-room bulkhead');
  level.setDoor('D_R10_R11', 'open');
  walkTo('r11_hold');

  const required = ['R01', 'R01w', 'R02', 'R03', 'R14a', 'R14b', 'R14c', 'R14e', 'R12a', 'R12b', 'R12e', 'R12d', 'R13a', 'R13b', 'R13e', 'R05', 'R06', 'R07', 'R07a', 'R09', 'R10', 'R11'];
  assert.equal(entered.includes('R13d'), false, 'the sealed maintenance corridor is never on the way (dive-bay spec)');
  for (const r of required) assert.ok(entered.includes(r), `entered ${r}`);
  for (const e of ['trigger:commons_enter', 'trigger:gallery_enter', 'trigger:gallery_brief_spot', 'trigger:admin_enter', 'trigger:hale_office', 'trigger:security_booth', 'trigger:hydro_enter', 'trigger:hydro_store_enter', 'trigger:dive_enter', 'trigger:r05_enter', 'trigger:r06_enter', 'trigger:r07_enter', 'trigger:r09_enter', 'trigger:r10_enter', 'trigger:r11_enter', 'valve:r10_main']) {
    assert.ok(fired.includes(e), `fired ${e}`);
  }
  console.info(`[slice01] walked ${entered.length} room entries in ${t.toFixed(0)} s of game time`);
});

test('slice01 props react to their events (sub, briefing screen, Lab B blinds)', () => {
  const { level, events } = build();
  const find = (name: string): THREE.Object3D => {
    const o = level.group.getObjectByName(name);
    assert.ok(o, name);
    return o!;
  };
  const eye = new THREE.Vector3(6, 1.7, 2.6);
  const run = (s: number): void => {
    for (let i = 0; i < s * 10; i++) level.update(i / 10, 0.1, eye, false);
  };
  const sub = find('supply_sub');
  run(0.2);
  assert.equal(sub.visible, false, 'sub away before the intro');
  (events.emit as (n: string, p: unknown) => void)('intro:sub_dock', {});
  run(16);
  assert.ok(sub.visible && Math.abs(sub.position.x) < 1e-3 && Math.abs(sub.position.y) < 1e-3, 'sub docked');
  eye.set(8, 1.7, 17.4);
  run(0.2);
  const screen = find('screen:brief_screen') as THREE.Mesh;
  const mat = screen.material as THREE.MeshStandardMaterial;
  assert.ok(mat.emissiveIntensity < 0.5);
  (events.emit as (n: string, p: unknown) => void)('briefing:screen', { state: 'on', who: 'hale' });
  assert.ok(mat.emissiveIntensity > 1);
  // Hale's lines drive the feed's mouth (no image in node, so this only checks the wiring runs).
  (events.emit as (n: string, p: unknown) => void)('speech:started', { id: 'brief_hale_01', speaker: 'director', text: 'Good morning, Thalassa.', emote: 'neutral', duration: 3 });
  run(0.3);
  (events.emit as (n: string, p: unknown) => void)('speech:ended', { id: 'brief_hale_01', speaker: 'director', reason: 'finished' });
  (events.emit as (n: string, p: unknown) => void)('blinds:set', { id: 'labb', state: 'up', instant: true });
  (events.emit as (n: string, p: unknown) => void)('briefing:screen', { state: 'off' });
  assert.ok(mat.emissiveIntensity < 0.5);
});

test('slice01 Part B: the action sequences find their anchors, doors, groups and set-piece props', () => {
  const { level, events } = build();
  const doorIds = new Set(data.doors.map((d) => d.id));
  for (const file of ['action_contact', 'action_security', 'action_tunnel', 'action_climax']) {
    const text = readFileSync(contentFile('sequences', `${file}.json`), 'utf8');
    const names = [...new Set([...text.matchAll(/"anchor:([A-Za-z0-9_-]+)"/g)].map((m) => m[1]!))];
    assert.ok(names.length >= 1, file);
    for (const n of names) assert.ok(level.anchor(n), `${file}: anchor:${n}`);
    for (const m of text.matchAll(/"(?:door:|id": ")(D_[A-Za-z0-9_]+)"/g)) assert.ok(doorIds.has(m[1]!), `${file}: door ${m[1]}`);
  }
  // The glass wall into the medical bay takes cracks and blood; the control room hides the bloom's trail.
  // medbay-attack: marks land where Priya touches the centre pane, so no whole-pane blood overlay; each pane its own id.
  const r11 = data.rooms.find((r) => r.id === 'R11')!;
  assert.ok(r11.props?.some((p) => p.kit === 'fluid_trail'));
  const meshes = (prefix: string): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    level.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if ((o as THREE.Mesh).isMesh && m?.name?.startsWith(prefix)) out.push(o as THREE.Mesh);
    });
    return out;
  };
  const trail = meshes('fluid-trail');
  assert.equal(trail.length, 1);
  assert.equal(trail[0]!.visible, false, 'hidden until the lights come back');
  (events.emit as (n: string, p: unknown) => void)('reveal:trail', {});
  assert.equal(trail[0]!.visible, true);
  const blood = level.group.children.length ? meshesByName(level, 'glass-blood') : [];
  assert.equal(blood.length, 0, 'blood is set by level event; no hidden pane shows before it');
});

function meshesByName(level: InstanceType<typeof Level>, prefix: string): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  level.group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).visible && m?.name?.startsWith(prefix)) out.push(o as THREE.Mesh);
  });
  return out;
}

// ---------------------------------------------------------------- photo textures: palettes, Lab B, signs

function buildWith(materials: Materials): { level: InstanceType<typeof Level>; events: EventBus } {
  const events = new EventBus();
  const level = new Level(data, { materials, registry, events, scene: new THREE.Scene(), inventory: null, uiText: ui });
  return { level, events };
}

function roomMaterials(level: InstanceType<typeof Level>, room: string): Set<THREE.Material> {
  const out = new Set<THREE.Material>();
  level.group.getObjectByName(`room:${room}`)!.traverse((o) => {
    if (o instanceof THREE.Mesh) out.add(o.material as THREE.Material);
  });
  return out;
}

test('Lab B floor swaps labTile -> tileBroken on the glass:set labb cracked event and back on level:reset', () => {
  const mats = fakeMaterials();
  const { level, events } = buildWith(mats);
  const floor = (): { clean: boolean; broken: boolean } => {
    const set = roomMaterials(level, 'R04');
    return { clean: set.has(withVertexColors(mats.labTile)) || set.has(mats.labTile), broken: set.has(withVertexColors(mats.tileBroken)) || set.has(mats.tileBroken) };
  };
  assert.deepEqual(floor(), { clean: true, broken: false });
  events.emit('glass:set' as never, { id: 'gallery_other', state: 'cracked' } as never);
  assert.deepEqual(floor(), { clean: true, broken: false }, 'other glass does not trigger it');
  events.emit('glass:set' as never, { id: 'labb', state: 'cracked' } as never);
  assert.deepEqual(floor(), { clean: false, broken: true });
  events.emit('level:reset', {});
  assert.deepEqual(floor(), { clean: true, broken: false });
  events.emit('glass:set' as never, { id: 'labb', state: 'shattered' } as never);
  assert.deepEqual(floor(), { clean: false, broken: true }, 'shattered glass breaks it too');
});

test('admin hub (R14a-R14e) props stay inside room bounds, do not overlap, and seat desk NPCs cleanly', () => {
  const mats = fakeMaterials();
  const deg = THREE.MathUtils.degToRad;
  const adminIds = ['R14a', 'R14b', 'R14c', 'R14d', 'R14e'];
  for (const id of adminIds) {
    const r = data.rooms.find((x) => x.id === id)!;
    const cells = r.pieces.flatMap((p) => p.cells ?? (p.cell ? [p.cell] : []));
    const minX = Math.min(...cells.map((c) => c[0] * 4 - 1.75));
    const maxX = Math.max(...cells.map((c) => c[0] * 4 + 1.75));
    const minZ = Math.min(...cells.map((c) => c[2] * 4 - 1.75));
    const maxZ = Math.max(...cells.map((c) => c[2] * 4 + 1.75));
    const propBoxes: Array<{ label: string; min: [number, number, number]; max: [number, number, number] }> = [];
    for (const p of r.props ?? []) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...p.pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, deg(p.rot ?? 0), 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      const out = registry.create(p.kit, { ceiling: r.height ?? 3.2, area: r.area ?? 'admin', ...(p.params ?? {}) }, new Rng(`${id}:${p.kit}:${p.pos.join(',')}`), mats);
      for (const c of out.colliders) {
        const b = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(m);
        // Every solid prop stays inside the room's inner wall envelope (allow 0.08 m for flush wall mounts).
        assert.ok(b.min.x >= minX - 0.08 && b.max.x <= maxX + 0.08, `${id} ${p.kit} X [${b.min.x.toFixed(2)}, ${b.max.x.toFixed(2)}] inside [${minX}, ${maxX}]`);
        assert.ok(b.min.z >= minZ - 0.08 && b.max.z <= maxZ + 0.08, `${id} ${p.kit} Z [${b.min.z.toFixed(2)}, ${b.max.z.toFixed(2)}] inside [${minZ}, ${maxZ}]`);
        propBoxes.push({ label: `${p.kit}@${p.pos.join(',')}`, min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] });
      }
    }
    // No two distinct props overlap each other's collider boxes.
    for (let i = 0; i < propBoxes.length; i++) {
      for (let j = i + 1; j < propBoxes.length; j++) {
        const a = propBoxes[i]!;
        const b = propBoxes[j]!;
        if (a.label === b.label) continue;
        const overlap =
          a.min[0] < b.max[0] - 0.01 && a.max[0] > b.min[0] + 0.01 &&
          a.min[1] < b.max[1] - 0.01 && a.max[1] > b.min[1] + 0.01 &&
          a.min[2] < b.max[2] - 0.01 && a.max[2] > b.min[2] + 0.01;
        assert.ok(!overlap, `${id}: ${a.label} overlaps ${b.label}`);
      }
    }
    // Standing NPCs stay clear of furniture colliders; seated NPCs align with a chair or claim an activity spot.
    for (const n of r.npcs ?? []) {
      const pos = typeof n.at === 'string' ? r.anchors!.find((a) => a.id === n.at)!.pos : n.at;
      const seated = (n.pose ?? '').startsWith('sit_') || (n.spot ?? '').startsWith('sit_');
      if (seated && !n.spot) {
        assert.ok(r.props!.some((p) => p.kit === 'chair' && Math.hypot(p.pos[0] - pos[0], p.pos[2] - pos[2]) < 0.05), `${id} seated ${n.id} has a chair`);
      } else if (!seated) {
        for (const b of propBoxes) {
          const cx = Math.max(b.min[0], Math.min(pos[0], b.max[0]));
          const cz = Math.max(b.min[2], Math.min(pos[2], b.max[2]));
          assert.ok(Math.hypot(pos[0] - cx, pos[2] - cz) >= 0.28, `${id} standing ${n.id} clips ${b.label}`);
        }
      }
    }
  }
  const { level } = build();
  const npcs = new Map(level.npcSpawns().map((n) => [n.id, n]));
  assert.equal(npcs.get('assistant')?.pose, 'sit_typing');
  assert.equal(npcs.get('exec_2')?.pose, 'sit_typing');
  assert.equal(npcs.get('exec_4')?.pose, 'sit_typing');
  for (const id of ['board_1', 'board_2', 'board_3']) assert.ok(npcs.get(id)?.spot, `${id} claims a boardroom seat`);
  // Boardroom (R14d, 3x2): a player capsule can walk a full loop around the conference table and chairs.
  const loop: Array<[number, number]> = [[44.0, 0.8], [48.1, 0.8], [48.1, -4.6], [39.9, -4.6], [39.9, 0.8], [44.0, 0.8]];
  const body: MotorState = { x: loop[0]![0], y: 0, z: loop[0]![1], vy: 0, grounded: true };
  for (const [tx, tz] of loop.slice(1)) {
    for (let step = 0; step < 30 * 10; step++) {
      const dx = tx - body.x;
      const dz = tz - body.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.2) break;
      const v = Math.min(d, 4 / 30);
      moveBody(body, (dx / d) * v, (dz / d) * v, 1 / 30, DEFAULT_MOTOR, level.collision);
    }
    assert.ok(Math.hypot(tx - body.x, tz - body.z) < 0.3, `boardroom walkway blocked before (${tx}, ${tz}), stopped at (${body.x.toFixed(2)}, ${body.z.toFixed(2)})`);
  }
  // Chair collider covers the backrest height (F1).
  const chair = registry.create('chair', { fixed: true }, new Rng('chair'), mats);
  assert.ok(chair.colliders[0]!.max[1] >= 1.0, 'chair collider covers backrest');
  // One station-wide exterior (overhaul-exterior-ocean): no per-window backdrop, seabed or truss.
  const exteriors: THREE.Object3D[] = [];
  let screens = 0;
  const screenRooms = new Set<string>();
  level.group.traverse((o) => {
    assert.notEqual(o.name, 'abyss-backdrop', 'no per-window abyss backdrop');
    if (o.name === 'exterior') exteriors.push(o);
    if (o.name.startsWith('seabed')) {
      let p: THREE.Object3D | null = o;
      while (p && p.name !== 'exterior') p = p.parent;
      assert.ok(p, `${o.name} belongs to the shared exterior, not a window tile`);
    }
    if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === 'sanity-screen') screens++;
  });
  assert.equal(exteriors.length, 1, 'one exterior for the whole station');
  for (const r of data.rooms) if (r.pieces.some((p) => p.kit === 'wall_sanity_screen')) screenRooms.add(r.id);
  assert.deepEqual([...screenRooms].sort(), ['R02', 'R12c', 'R14c', 'R14d']);
  const realRooms = new Set(data.rooms.filter((r) => r.pieces.some((p) => p.kit.startsWith('wall_window'))).map((r) => r.id));
  assert.deepEqual([...realRooms].sort(), ['R01', 'R01w', 'R12b', 'R15a', 'R16a']);
  assert.ok(screens >= 4 && screens <= 8, `screens merge into about one mesh per screened room (found ${screens})`);
  const lamps = level.floodlights();
  const perRoom = (id: string): number => lamps.filter((l) => l.room === id).length;
  assert.deepEqual([perRoom('R01'), perRoom('R01w'), perRoom('R12b'), perRoom('R15a'), perRoom('R16a'), lamps.length], [2, 2, 1, 2, 2, 9], 'floodlights: R01 2, R01w 2, R12b 1, R15a 2, R16a 2');
  assert.equal(lamps.filter((l) => l.flicker).length, 1, 'one Docking Ring lamp flickers');
  assert.ok(lamps.find((l) => l.flicker)!.room === 'R01');
  let subLamps = 0;
  // Station inspection lighting stays fixed while both headlamps travel with the hull.
  level.group.getObjectByName('supply_sub')!.traverse((o) => void (o.name === 'exterior-lamp' && subLamps++));
  assert.equal(subLamps, 2, "the sub's two headlamps light the exterior");
  // The exterior draws only while a room with real windows is visible.
  const centre = (id: string): THREE.Vector3 => {
    const cells = data.rooms.find((x) => x.id === id)!.pieces.flatMap((p) => p.cells ?? (p.cell ? [p.cell] : []));
    const c = cells[Math.floor(cells.length / 2)]!;
    return new THREE.Vector3(c[0] * 4, 1.7, c[2] * 4);
  };
  const ext = exteriors[0]!;
  level.update(1, 1 / 60, centre('R07'), false);
  level.update(1.1, 1 / 60, centre('R07'), false);
  assert.equal(ext.visible, false, 'hidden from the Security Office');
  level.update(1.2, 1 / 60, centre('R12b'), false);
  level.update(1.3, 1 / 60, centre('R12b'), false);
  assert.equal(ext.visible, true, 'drawn from the Grow Hall');
  // The two ends of the ride share grid space. The arrival hall must
  // neither suppress the departure view nor inherit its underwater effects.
  const departure = level.roomGroup('R15a')!;
  level.update(1.4, 1 / 60, centre('R15a'), false);
  assert.ok(departure.visible && !level.roomVisible('R16b'));
  const fish = departure.getObjectByName('ocean-fish');
  assert.ok(fish instanceof THREE.InstancedMesh && fish.count > 0);
  assert.ok(departure.getObjectByName('exterior-floodlight-beams'));
  level.update(1.5, 1 / 60, centre('R16b'), false);
  assert.ok(!departure.visible && level.roomVisible('R16b'));
});

test('hydroponics wing (R12a-R12e) props stay inside room bounds, do not overlap, and include all story/functional gear', () => {
  const mats = fakeMaterials();
  const deg = THREE.MathUtils.degToRad;
  const hydroIds = ['R12a', 'R12b', 'R12c', 'R12d', 'R12e'];
  for (const id of hydroIds) {
    const r = data.rooms.find((x) => x.id === id)!;
    const cells = r.pieces.flatMap((p) => p.cells ?? (p.cell ? [p.cell] : []));
    const minX = Math.min(...cells.map((c) => c[0] * 4 - 1.75));
    const maxX = Math.max(...cells.map((c) => c[0] * 4 + 1.75));
    const minZ = Math.min(...cells.map((c) => c[2] * 4 - 1.75));
    const maxZ = Math.max(...cells.map((c) => c[2] * 4 + 1.75));
    const propBoxes: Array<{ label: string; min: [number, number, number]; max: [number, number, number] }> = [];
    for (const p of r.props ?? []) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...p.pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, deg(p.rot ?? 0), 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      const out = registry.create(p.kit, { ceiling: r.height ?? 3.2, area: r.area ?? 'hydroponics', ...(p.params ?? {}) }, new Rng(`${id}:${p.kit}:${p.pos.join(',')}`), mats);
      for (const c of out.colliders) {
        const b = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(m);
        assert.ok(b.min.x >= minX - 0.1 && b.max.x <= maxX + 0.1, `${id} ${p.kit} X [${b.min.x.toFixed(2)}, ${b.max.x.toFixed(2)}] inside [${minX}, ${maxX}]`);
        assert.ok(b.min.z >= minZ - 0.1 && b.max.z <= maxZ + 0.1, `${id} ${p.kit} Z [${b.min.z.toFixed(2)}, ${b.max.z.toFixed(2)}] inside [${minZ}, ${maxZ}]`);
        propBoxes.push({ label: `${p.kit}@${p.pos.join(',')}`, min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] });
      }
    }
    for (let i = 0; i < propBoxes.length; i++) {
      for (let j = i + 1; j < propBoxes.length; j++) {
        const a = propBoxes[i]!;
        const b = propBoxes[j]!;
        if (a.label === b.label) continue;
        const overlap =
          a.min[0] < b.max[0] - 0.01 && a.max[0] > b.min[0] + 0.01 &&
          a.min[1] < b.max[1] - 0.01 && a.max[1] > b.min[1] + 0.01 &&
          a.min[2] < b.max[2] - 0.01 && a.max[2] > b.min[2] + 0.01;
        assert.ok(!overlap, `${id}: ${a.label} overlaps ${b.label}`);
      }
    }
    for (const n of r.npcs ?? []) {
      const pos = typeof n.at === 'string' ? r.anchors!.find((a) => a.id === n.at)!.pos : n.at;
      for (const b of propBoxes) {
        const cx = Math.max(b.min[0], Math.min(pos[0], b.max[0]));
        const cz = Math.max(b.min[2], Math.min(pos[2], b.max[2]));
        assert.ok(Math.hypot(pos[0] - cx, pos[2] - cz) >= 0.25, `${id} NPC ${n.id} clips ${b.label}`);
      }
    }
  }
});

test('hydroponics work spots stay clear of colliders, navmesh-reachable across R12b/R12c/R12d, and botanists have roam zones', async () => {
  const { initNavmesh } = await import('../ai/navmesh.ts');
  await initNavmesh();
  const { level } = sharedBuild();
  const nav = level.navGraph();
  const workIn = (roomId: string) => level.spots(roomId).filter((s) => s.kind.startsWith('work_'));
  const r12b = workIn('R12b');
  const r12c = workIn('R12c');
  const r12d = workIn('R12d');
  assert.ok(r12b.length >= 6, `R12b has work spots (${r12b.length})`);
  assert.ok(r12c.length >= 3, `R12c has work spots (${r12c.length})`);
  assert.ok(r12d.length >= 2, `R12d has work spots (${r12d.length})`);

  const fromR12b = level.anchor('cp_round_hydro')!.pos;
  for (const s of [...r12b, ...r12d]) {
    const path = nav.findPath({ x: fromR12b.x, y: 0, z: fromR12b.z }, { x: s.pos.x, y: 0, z: s.pos.z });
    assert.ok(path && path.length >= 1, `R12b -> ${s.room} spot ${s.id} (${s.kind}) reachable on navmesh`);
  }
  const fromR12c = r12c[0]!.pos;
  for (const s of r12c) {
    const path = nav.findPath({ x: fromR12c.x, y: 0, z: fromR12c.z }, { x: s.pos.x, y: 0, z: s.pos.z });
    assert.ok(path && path.length >= 1, `R12c spot ${s.id} (${s.kind}) reachable on navmesh`);
  }

  const spawns = new Map(level.npcSpawns().map((n) => [n.id, n]));
  assert.deepEqual(spawns.get('botanist_1')?.roam, ['R12b', 'R12d']);
  assert.deepEqual(spawns.get('botanist_2')?.roam, ['R12b']);
  assert.deepEqual(spawns.get('botanist_3')?.roam, ['R12c']);
});

test('security and medical bay (R07, R07a, R08, R08b) props stay inside their rooms, do not overlap, and keep the doors clear (medbay-attack spec)', () => {
  const mats = fakeMaterials();
  const deg = THREE.MathUtils.degToRad;
  const ids = ['R07', 'R07a', 'R08', 'R08b'];
  type Box = { label: string; min: [number, number, number]; max: [number, number, number] };
  const all: Box[] = [];
  const bad: string[] = [];
  const check = (ok: boolean, msg: string): void => void (ok || bad.push(msg));
  for (const id of ids) {
    const r = data.rooms.find((x) => x.id === id)!;
    const cells = r.pieces.flatMap((p) => p.cells ?? (p.cell ? [p.cell] : []));
    const minX = Math.min(...cells.map((c) => c[0] * 4 - 1.75));
    const maxX = Math.max(...cells.map((c) => c[0] * 4 + 1.75));
    const minZ = Math.min(...cells.map((c) => c[2] * 4 - 1.75));
    const maxZ = Math.max(...cells.map((c) => c[2] * 4 + 1.75));
    const boxes: Box[] = [];
    for (const p of r.props ?? []) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...p.pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, deg(p.rot ?? 0), 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      const out = registry.create(p.kit, { ceiling: r.height ?? 3.2, area: r.area ?? 'security', ...(p.params ?? {}) }, new Rng(`${id}:${p.kit}:${p.pos.join(',')}`), mats);
      for (const c of out.colliders) {
        const b = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(m);
        // "Nothing in the walls": every collider inside the room's inner wall faces (0.08 m for flush wall mounts).
        check(b.min.x >= minX - 0.08 && b.max.x <= maxX + 0.08, `${id} ${p.kit}@${p.pos.join(',')} X [${b.min.x.toFixed(2)}, ${b.max.x.toFixed(2)}] inside [${minX}, ${maxX}]`);
        check(b.min.z >= minZ - 0.08 && b.max.z <= maxZ + 0.08, `${id} ${p.kit}@${p.pos.join(',')} Z [${b.min.z.toFixed(2)}, ${b.max.z.toFixed(2)}] inside [${minZ}, ${maxZ}]`);
        boxes.push({ label: `${id} ${p.kit}@${p.pos.join(',')}`, min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] });
      }
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        if (a.label === b.label) continue;
        const overlap =
          a.min[0] < b.max[0] - 0.01 && a.max[0] > b.min[0] + 0.01 &&
          a.min[1] < b.max[1] - 0.01 && a.max[1] > b.min[1] + 0.01 &&
          a.min[2] < b.max[2] - 0.01 && a.max[2] > b.min[2] + 0.01;
        check(!overlap, `${a.label} overlaps ${b.label}`);
      }
    }
    all.push(...boxes);
  }
  // "Doors are clear": no floor-standing collider in a door's 2 m opening or 1.2 m in front of it, on either side.
  const SIDE: Record<number, [number, number]> = { 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] };
  const doors = data.doors.filter((d) => d.between.some((b) => ids.includes(b)));
  for (const want of ['D_R06_R07', 'D_R07_R07a', 'D_R07_R09', 'D_R07_R08', 'D_R08_R08b']) assert.ok(doors.some((d) => d.id === want), want);
  for (const d of doors) {
    const [sx, sz] = SIDE[d.rot]!;
    const ex = d.cell[0] * 4 + sx * 2;
    const ez = d.cell[2] * 4 + sz * 2;
    const half = [sx !== 0 ? 1.2 : 1.0, sz !== 0 ? 1.2 : 1.0];
    for (const b of all) {
      if (b.min[1] > 2.0) continue; // wall-mounted above head height
      const hit = b.min[0] < ex + half[0]! && b.max[0] > ex - half[0]! && b.min[2] < ez + half[1]! && b.max[2] > ez - half[1]!;
      check(!hit, `${b.label} stands in front of ${d.id}`);
    }
  }
  assert.deepEqual(bad, [], `R07/R07a/R08/R08b placement:\n${bad.join('\n')}`);
});

test('no one waits in a Commons doorway: R02 NPC spots stay out of door give-way reach (intro-sequence spec)', () => {
  const room = data.rooms.find((r) => r.id === 'R02')!;
  const anchors = new Map((room.anchors ?? []).map((a) => [a.id, a.pos as [number, number, number]]));
  // Every spot an NPC is sent to in the Commons by any sequence, plus where the level puts its NPCs.
  const spots: Array<{ label: string; x: number; z: number }> = [];
  const visit = (node: unknown, file: string): void => {
    if (Array.isArray(node)) return node.forEach((n) => visit(n, file));
    if (!node || typeof node !== 'object') return;
    const o = node as Record<string, unknown>;
    const target = o['do'] === 'npcMoveTo' ? o['to'] : o['do'] === 'spawn' ? o['at'] : undefined;
    const id = typeof target === 'string' && target.startsWith('anchor:') ? target.slice(7) : undefined;
    const pos = id ? anchors.get(id) : undefined;
    if (pos) spots.push({ label: `${file}: ${String(o['npc'])} -> ${id}`, x: pos[0], z: pos[2] });
    for (const v of Object.values(o)) visit(v, file);
  };
  for (const { name: file, url } of contentFiles('sequences')) {
    visit(JSON.parse(readFileSync(url, 'utf8')), file);
  }
  for (const n of room.npcs ?? []) {
    const pos = typeof n.at === 'string' ? anchors.get(n.at) : (n.at as [number, number, number]);
    if (pos) spots.push({ label: `level npc ${n.id}`, x: pos[0], z: pos[2] });
  }
  assert.ok(spots.length >= 10, `found ${spots.length} Commons NPC spots`);
  // A door's front box on either side: 1.0 m each way along it, GIVE_WAY.doorReach (1.2 m) out from it.
  const SIDE: Record<number, [number, number]> = { 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] };
  const bad: string[] = [];
  for (const d of data.doors.filter((x) => x.between.includes('R02'))) {
    const [sx, sz] = SIDE[d.rot]!;
    const ex = d.cell[0] * 4 + sx * 2;
    const ez = d.cell[2] * 4 + sz * 2;
    const hx = sx !== 0 ? GIVE_WAY.doorReach : 1.0;
    const hz = sz !== 0 ? GIVE_WAY.doorReach : 1.0;
    for (const s of spots) if (Math.abs(s.x - ex) < hx && Math.abs(s.z - ez) < hz) bad.push(`${s.label} (${s.x}, ${s.z}) waits in front of ${d.id}`);
  }
  assert.deepEqual(bad, [], bad.join('\n'));
});

test('medbay staging: clear spine, viewing strip, stage and lane; the shotgun faces the door; Jay sees the cart (medbay-attack spec)', () => {
  const mats = fakeMaterials();
  const deg = THREE.MathUtils.degToRad;
  const room = (id: string) => data.rooms.find((r) => r.id === id)!;
  const anchor = (id: string): [number, number, number] => data.rooms.flatMap((r) => r.anchors ?? []).find((a) => a.id === id)!.pos as [number, number, number];
  const boxesOf = (id: string): Array<{ kit: string; box: THREE.Box3; id?: string }> => {
    const r = room(id);
    const out: Array<{ kit: string; box: THREE.Box3; id?: string }> = [];
    for (const p of r.props ?? []) {
      // Loose props (the cart's instruments, livelier-cart-slam D12) have no collision for movement: never in the way.
      if (p.dynamic?.loose) continue;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, deg(p.rot ?? 0), 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
      const made = registry.create(p.kit, { ceiling: r.height ?? 3.2, area: r.area ?? 'security', ...(p.params ?? {}) }, new Rng(`${id}:${p.kit}:${p.pos.join(',')}`), mats);
      const pid = typeof p.params?.['id'] === 'string' ? (p.params['id'] as string) : undefined;
      for (const c of made.colliders) out.push({ kit: p.kit, box: new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(m), ...(pid ? { id: pid } : {}) });
    }
    return out;
  };
  const floor = (b: THREE.Box3): boolean => b.min.y < 2.0;
  const hitsRect = (b: THREE.Box3, x0: number, x1: number, z0: number, z1: number): boolean => b.min.x < x1 && b.max.x > x0 && b.min.z < z1 && b.max.z > z0;
  const dist2d = (b: THREE.Box3, x: number, z: number): number => Math.hypot(x - Math.max(b.min.x, Math.min(x, b.max.x)), z - Math.max(b.min.z, Math.min(z, b.max.z)));

  // R07: the spine from the entry to the glass and the viewing strip along it stay clear.
  const r07 = boxesOf('R07').filter((b) => floor(b.box));
  for (const { kit, box } of r07) {
    assert.ok(!hitsRect(box, -1.5, 1.5, 38.25, 45.75), `R07 ${kit} in the spine`);
    assert.ok(!hitsRect(box, -5.75, 5.75, 44.6, 45.75), `R07 ${kit} in the viewing strip`);
  }


  // R08 "Only the cart in front of the pane": nothing else within 2.5 m of the centre pane (x -2..2 on the partition, z 46.0),
  // the second cart included (priya-cart-throw-death D4).
  const r08 = boxesOf('R08');
  assert.ok(r08.some((b) => b.id === 'r08_cart2'), 'the second cart is in R08');
  for (const { kit, box, id } of r08) {
    if (id === 'r08_cart') continue;
    const d = Math.hypot(Math.max(0, box.min.x - 2, -2 - box.max.x), Math.max(0, box.min.z - 46.0));
    assert.ok(d >= 2.5, `R08 ${id ?? kit} is ${d.toFixed(2)} m from the centre pane`);
  }
  // "Clear lane": the creature's route surgery door -> along the glass -> the impale spot keeps 0.6 m from every R08 collider.
  // (Along the glass, between the pane and the cart, then in to the corner.)
  const route: Array<[number, number, number]> = ['r08_lurk', 'r08_surgery_out', 'r08_surgery_in', 'r08_back', 'r08_lane2', 'r08_impale'].map(anchor);
  for (let i = 0; i + 1 < route.length; i++) {
    const [a, b] = [route[i]!, route[i + 1]!];
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      for (const { kit, box } of r08) assert.ok(dist2d(box, x, z) >= 0.6, `lane point (${x.toFixed(2)}, ${z.toFixed(2)}) is ${dist2d(box, x, z).toFixed(2)} m from ${kit}`);
    }
  }
  // "Round the fallen cart" (priya-cart-throw-death D9): its walk out after the throw, from where it stabbed her past the
  // first cart lying on its side and on to the surgery door, keeps 0.4 m from the cart in its after pose.
  {
    const cartProp = room('R08').props!.find((p) => p.params?.['id'] === 'r08_cart')! as unknown as { kit: string; params: Record<string, unknown>; after: { pos: number[]; quat: number[] } };
    const made = registry.create(cartProp.kit, { ceiling: 3.2, area: 'security', ...cartProp.params }, new Rng('r08_cart:after'), mats);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(cartProp.after.pos as [number, number, number])), new THREE.Quaternion(...(cartProp.after.quat as [number, number, number, number])).normalize(), new THREE.Vector3(1, 1, 1));
    const fallen = made.colliders.map((c) => new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(m));
    const out: Array<[number, number, number]> = ['r08_stab_from', 'r08_exit_past', 'r08_surgery_in'].map(anchor);
    for (let i = 0; i + 1 < out.length; i++) {
      const [a, b] = [out[i]!, out[i + 1]!];
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[2] + (b[2] - a[2]) * t;
        for (const box of fallen) assert.ok(dist2d(box, x, z) >= 0.4, `walk out (${x.toFixed(2)}, ${z.toFixed(2)}) is ${dist2d(box, x, z).toFixed(2)} m from the fallen cart`);
      }
    }
  }
  // Priya's walks (beds -> door -> wall) are navmesh routes round the cart; 'medbay rescue staging' checks they reach.

  // R08: the stinger's CAM 04 sees her resting spot (no collider on the line of sight).
  const cam = new THREE.Vector3(...anchor('cam04_pos'));
  for (const target of ['cam04_stinger_look', 'priya_rest']) {
    const to = new THREE.Vector3(...anchor(target)).setY(Math.max(0.3, anchor(target)[1]));
    const ray = new THREE.Ray(cam, to.clone().sub(cam).normalize());
    const len = cam.distanceTo(to);
    for (const { kit, box } of r08) {
      if (kit === 'med_bed') continue;
      const hit = ray.intersectBox(box, new THREE.Vector3());
      assert.ok(!hit || hit.distanceTo(cam) > len, `stinger view to ${target} blocked by ${kit}`);
    }
  }

  // Everyone who stands on a spot in these rooms stands clear of the furniture (capsule 0.3 m).
  const spots = ['r07_glass_jay', 'r07_glass_giles', 'r07_glass_okafor', 'r07_medbay_door', 'r07_armory_panel', 'okafor_biometric', 'r07_regroup', 'r07_panel', 'priya_wait', 'priya_door', 'priya_sit', 'priya_cower', 'r08_impale', 'r08_along', 'priya_rest', 'r07_console', 'cam04_figure', 'r08_lurk', 'r08_toss_from', 'r08_stalk', 'r08_stab_from'];
  const furniture = [...boxesOf('R07'), ...boxesOf('R07a'), ...r08, ...boxesOf('R08b')].filter((b) => floor(b.box));
  for (const id of spots) {
    const a = anchor(id);
    for (const { kit, box } of furniture) assert.ok(dist2d(box, a[0], a[2]) >= 0.3, `${id} stands ${dist2d(box, a[0], a[2]).toFixed(2)} m from ${kit}`);
  }

  // 1.7 "Close enough to see" and "Nothing in the way": Jay's eye to the cart top.
  const jay = anchor('r07_glass_jay');
  const eye = new THREE.Vector3(jay[0], 1.62, jay[2]);
  const top = new THREE.Vector3(...anchor('r08_cart_top'));
  assert.ok(eye.distanceTo(top) < 2.5, `cart top ${eye.distanceTo(top).toFixed(2)} m from Jay's eye`);
  const ray = new THREE.Ray(eye, top.clone().sub(eye).normalize());
  const len = eye.distanceTo(top);
  for (const { kit, box } of [...boxesOf('R07'), ...r08]) {
    if (kit === 'instrument_cart') continue;
    const hit = ray.intersectBox(box, new THREE.Vector3());
    assert.ok(!hit || hit.distanceTo(eye) > len, `Jay's view of the cart blocked by ${kit}`);
  }
  // It crosses the partition through the glass (sill 0.35 m, head 2.54 m), not the frame.
  const tCross = (45.875 - eye.z) / (top.z - eye.z);
  const yCross = eye.y + (top.y - eye.y) * tCross;
  assert.ok(yCross > 0.45 && yCross < 2.4, `crosses the partition at y ${yCross.toFixed(2)}`);
  // Okafor and Giles stand off that line (0.5 m in plan).
  for (const id of ['r07_glass_okafor', 'r07_glass_giles', 'r07_medbay_door']) {
    const a = anchor(id);
    const dx = top.x - eye.x, dz = top.z - eye.z;
    const t = Math.max(0, Math.min(1, ((a[0] - eye.x) * dx + (a[2] - eye.z) * dz) / (dx * dx + dz * dz)));
    const off = Math.hypot(a[0] - (eye.x + dx * t), a[2] - (eye.z + dz * t));
    assert.ok(off >= 0.5, `${id} is ${off.toFixed(2)} m from Jay's line to the cart`);
  }
});

test('dive bay lanes fit two capsules side by side between the R13b doors (dive-bay spec, budgets and clearance)', () => {
  const { level } = sharedBuild();
  const found: Array<{ tag: string; minY: number; maxY: number; enabled: boolean }> = [];
  // Door to door through the launch hall: from R13a to R13e and R13c (R13b east wall to R13d is solid).
  const routes: Array<Array<[number, number]>> = [
    [[24, 30.5], [21.2, 33.6], [21.0, 38.6], [18.6, 40]],
    [[24, 30.5], [21.0, 32.1], [18.6, 32]],
  ];
  for (const route of routes) {
    for (let i = 1; i < route.length; i++) {
      const [ax, az] = route[i - 1]!;
      const [bx, bz] = route[i]!;
      const len = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      for (let s = 0; s <= len; s += 0.1) {
        for (const side of [-0.4, 0.4]) {
          const x = ax + ((bx - ax) * s) / len + nx * side;
          const z = az + ((bz - az) * s) / len + nz * side;
          found.length = 0;
          level.collision.find(x - 0.35, z - 0.35, x + 0.35, z + 0.35, found as never);
          const blocking = found.filter((c) => c.enabled && !c.tag.startsWith('door:') && c.maxY > 0.36 && c.minY < 1.7);
          assert.equal(blocking.length, 0, `capsule at ${x.toFixed(2)},${z.toFixed(2)} hits ${blocking.map((c) => c.tag).join(', ')}`);
        }
      }
    }
  }
});

test('dive bay (R13a-R13e) props stay inside room bounds, do not overlap, and NPCs stand clear of them', () => {
  const mats = fakeMaterials();
  const deg = THREE.MathUtils.degToRad;
  for (const id of ['R13a', 'R13b', 'R13c', 'R13d', 'R13e']) {
    const r = data.rooms.find((x) => x.id === id)!;
    const cells = r.pieces.flatMap((p) => p.cells ?? (p.cell ? [p.cell] : []));
    const minX = Math.min(...cells.map((c) => c[0] * 4 - 1.75));
    const maxX = Math.max(...cells.map((c) => c[0] * 4 + 1.75));
    const minZ = Math.min(...cells.map((c) => c[2] * 4 - 1.75));
    const maxZ = Math.max(...cells.map((c) => c[2] * 4 + 1.75));
    const boxes: Array<{ label: string; box: THREE.Box3 }> = [];
    for (const p of r.props ?? []) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, deg(p.rot ?? 0), 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
      const out = registry.create(p.kit, { ceiling: (r.height ?? 3.2) - p.pos[1], area: r.area ?? 'dive_bay', ...(p.params ?? {}) }, new Rng(`${id}:${p.kit}:${p.pos.join(',')}`), mats);
      for (const c of out.colliders) {
        const b = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(m);
        assert.ok(b.min.x >= minX - 0.1 && b.max.x <= maxX + 0.1 && b.min.z >= minZ - 0.1 && b.max.z <= maxZ + 0.1, `${id} ${p.kit} inside the room`);
        boxes.push({ label: `${p.kit}@${p.pos.join(',')}`, box: b });
      }
      if (id === 'R13d') {
        out.object.applyMatrix4(m);
        out.object.updateMatrixWorld(true);
        const vb = new THREE.Box3().setFromObject(out.object);
        assert.ok(vb.min.x >= minX - 0.1 && vb.max.x <= maxX + 0.1 && vb.min.z >= minZ - 0.1 && vb.max.z <= maxZ + 0.1, `${id} ${p.kit} visual mesh stays inside room bounds`);
      }
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        if (boxes[i]!.label === boxes[j]!.label) continue;
        const a = boxes[i]!.box.clone().expandByScalar(-0.01);
        assert.ok(!a.intersectsBox(boxes[j]!.box), `${id}: ${boxes[i]!.label} overlaps ${boxes[j]!.label}`);
      }
    }
    for (const n of r.npcs ?? []) {
      const pos = typeof n.at === 'string' ? r.anchors!.find((a) => a.id === n.at)!.pos : n.at;
      for (const { label, box } of boxes) {
        if (box.min.y > 1.8) continue;
        const cx = Math.max(box.min.x, Math.min(pos[0], box.max.x));
        const cz = Math.max(box.min.z, Math.min(pos[2], box.max.z));
        assert.ok(Math.hypot(pos[0] - cx, pos[2] - cz) >= 0.25, `${id} NPC ${n.id} clips ${label}`);
      }
    }
  }
});

test('security and medbay share a 12-light pooled budget (security-medbay spec)', () => {
  const room = (id: string) => data.rooms.find((r) => r.id === id)!;
  // A standby emergency beacon (`off` until backup power) takes no pooled light on main power.
  const pooled = (id: string) => (room(id).lights ?? []).filter((l) => l.pool !== false && !(l.slot === 'emergency' && l.pattern === 'off')).length;
  const totalPooled = pooled('R07') + pooled('R07a') + pooled('R08');
  assert.ok(totalPooled <= 12, `R07 (${pooled('R07')}) + R07a (${pooled('R07a')}) + R08 (${pooled('R08')}) = ${totalPooled} <= 12`);
});

// station-power spec "Every room keeps some light": under backup power each room has a backup light.
test('under backup power every room keeps at least one light, and the post-lab path uses its beacons', () => {
  const { level } = build();
  level.setPower('backup');
  const fallback: string[] = [];
  for (const r of data.rooms) {
    const lights = level.roomLights(r.id);
    if (lights.length === 0) continue;
    const lit = lights.filter((l) => l.light.power > 0);
    assert.ok(lit.length >= 1, `${r.id} keeps a light`);
    if (!lit.some((l) => l.kind === 'emergency') && !(r.lights ?? []).some((l) => l.backup)) fallback.push(r.id);
  }
  for (const id of ['R02', 'R05', 'R06', 'R07', 'R08', 'R09', 'R11']) assert.ok(!fallback.includes(id), `${id} is lit by its beacons`);
  console.log(`[station-power] rooms still on the first-light fallback: ${fallback.join(', ')}`);
});

// flooded-tunnel spec (overhaul-flooded-tunnel group 7): the R09 sump and the R10 pump room.
test('R09 is a sump: the water stays below both doors and the landings are out of jump reach', () => {
  const { level } = build(new Inventory(items));
  const water = level.water.room('R09');
  assert.ok(water, 'R09 has standing water');
  const sump = level.floorAt(10.8, 43);
  assert.ok(Math.abs(sump - -1.2) < 0.01, `sump floor ${sump}`);
  assert.ok(Math.abs(water.level - sump - 0.75) < 0.01, 'about 0.75 m deep');
  for (const [name, x, z] of [['R07 landing', 6.7, 44], ['R10 landing', 29.3, 48]] as const) {
    const top = level.floorAt(x, z);
    assert.ok(Math.abs(top) < 0.01, `${name} at deck level (${top})`);
    assert.ok(water.level < top - 0.3, `${name}: the waterline stays below the threshold`);
    assert.ok(top - sump > 0.9, `${name}: more than a water jump's reach above the sump floor`);
  }
});

test('the squad and enemies can path from R07 through the sump to the pump room', () => {
  const { level } = build(new Inventory(items));
  const doors = (level as unknown as { doors: Array<{ collider: { enabled: boolean } }> }).doors;
  for (const d of doors) d.collider.enabled = false;
  const nav = level.navGraph();
  const path = nav.findPath({ x: 6.8, y: 0, z: 39.1 }, { x: 34, y: 0, z: 50 }, { radius: 0.3 });
  assert.ok(path, 'a route');
  assert.ok(path.some((p) => p.y < -1), 'through the sump');
});

// dive-bay + transit-wing specs (finale-transit-rooms-geometry): solid wall between R13b and R13d,
// walkable transit wing (R11 -> R13d -> R15a -> Train A; Train B -> R16a -> stairs -> R16b -> R16c),
// and isolated Arrival Terminal culled from the departure wing.
test('transit wing: solid Dive Bay wall, walkable departure bay and grand arrival terminal, and arrival culled from departure', () => {
  const { level } = build();
  assert.equal(data.doors.some((d) => d.id === 'D_R13b_R13d'), false, 'no D_R13b_R13d door in slice01');
  const r11 = data.rooms.find((r) => r.id === 'R11')!;
  assert.equal(r11.name, 'Power Bay');
  assert.equal(r11.height, 5);
  assert.equal(data.rooms.find((r) => r.id === 'R16b')!.height, 8, 'R16b has 8.0 m grand concourse ceiling');

  // Solid wall separates Launch Hall (x=29.2, z=32) from R13d (x=30.8, z=32).
  const wallHits = level.collision.query(29.7, 31.5, 30.3, 32.5, []).filter((b) => b.max[1] > 2.5);
  assert.ok(wallHits.length > 0, 'solid wall collider separates R13b and R13d');

  // Arrival terminal is culled when standing in R11, R13d, or R15a.
  for (const anchorId of ['r11_hold', 'dark_corridor', 'r15a_platform']) {
    const a = level.anchor(anchorId)!.pos;
    level.update(0, 0.016, new THREE.Vector3(a.x, a.y + 1.62, a.z), false);
    for (const arr of ['R16a', 'R16b', 'R16c']) {
      assert.equal(level.group.getObjectByName(`room:${arr}`)!.visible, false, `${arr} culled from ${anchorId}`);
    }
  }

  // Headless walk: R11 -> R13d -> R15a -> inside Train Car A, and Train Car B -> west platform -> south stairs -> R16b -> R16c.
  level.setDoor('D_R13d_R11', 'open');
  level.setDoor('D_R13d_R15a', 'open');
  level.setDoor('D_R16b_R16c', 'open');
  const openEye = new THREE.Vector3(36, 1.62, 34);
  for (let i = 0; i < 120; i++) level.update(i / 30, 1 / 30, openEye, false);
  const nav = level.navGraph();
  const walkChain = (startAnchor: string, targets: string[]): void => {
    const start = level.anchor(startAnchor)!.pos;
    const body: MotorState = { x: start.x, y: start.y, z: start.z, vy: 0, grounded: true };
    const eye = new THREE.Vector3();
    for (const target of targets) {
      const to = level.anchor(target)!.pos;
      const path = nav.findPath({ x: body.x, y: body.y, z: body.z }, to, { radius: 0.3 });
      assert.ok(path, `nav route from ${startAnchor} to ${target}`);
      for (const wp of path!) {
        for (let step = 0; step < 30 * 20; step++) {
          const dx = wp.x - body.x;
          const dz = wp.z - body.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.25) break;
          const v = Math.min(d, 4 / 30);
          moveBody(body, (dx / d) * v, (dz / d) * v, 1 / 30, DEFAULT_MOTOR, level.collision);
          level.update(step / 30, 1 / 30, eye.set(body.x, body.y + 1.62, body.z), false);
        }
      }
      assert.ok(Math.hypot(to.x - body.x, to.z - body.z) < 0.6, `walked to ${target}`);
      assert.ok(Math.abs(body.y - to.y) < 0.12, `${target}: y ${body.y.toFixed(2)} near ${to.y.toFixed(2)}`);
    }
  };
  walkChain('r11_hold', ['dark_corridor', 'r15a_platform', 'r15a_train_inside']);
  walkChain('r16_train_inside', ['r16_train_exit', 'r16_concourse', 'r16_dispatch']);

  // detail-r11-power-bay: R11 has twin power_generators, switchgear_bank, power_terminal, and clear squad walkability.
  const r11Props = r11.props ?? [];
  assert.equal(r11Props.filter((p) => p.kit === 'power_generator').length, 2, 'R11 has twin parallel turbine-generators');
  assert.ok(r11Props.some((p) => p.kit === 'switchgear_bank'), 'R11 has switchgear_bank');
  assert.ok(r11Props.some((p) => p.kit === 'power_terminal'), 'R11 has power_terminal');
  walkChain('r11_giles_task', ['r11_hold', 'dark_corridor']);

  // Under station backup power, R11's 6 overhead bank lights are dark while beacons & desk lamp keep it readable.
  level.setPower('backup');
  const r11Lights = level.roomLights('R11');
  const overheadDark = r11Lights.filter((l) => l.kind === 'ceiling' && l.light.power === 0);
  assert.equal(overheadDark.length, 6, 'all 6 overhead cascade bank lights are dark under backup power');
  assert.ok(r11Lights.some((l) => l.kind === 'emergency' && l.light.power > 0), 'standby emergency beacons stay lit');
});

test('`jump=r10_flood` stands Jay at the valve, within reach of its use box', () => {
  const { level } = build(new Inventory(items));
  const a = level.anchor('r10_valve_stand');
  assert.ok(a, 'the jump anchor exists');
  assert.ok(Math.abs(a.pos.y - level.floorAt(a.pos.x, a.pos.z)) < 0.05, 'on the floor');
  const valve = data.rooms.find((r) => r.id === 'R10')!.triggers!.find((t) => t.id === 'trig_r10_valve')!;
  const [min, max] = valve.box;
  assert.ok(a.pos.x >= min[0] && a.pos.x <= max[0] && a.pos.z >= min[2] && a.pos.z <= max[2], 'inside the valve use box');
});

// overhaul-valve-cutscene: Jay's scripted run ends outside the ambush box, and the elite's charge start is seen through the open door.
test('the valve cutscene run stops outside the ambush trigger and sees the charge start down the R09 hall', () => {
  const { level } = build();
  const box = data.rooms.find((r) => r.id === 'R10')!.triggers!.find((t) => t.id === 'trig_r10_ambush')!.box;
  const [min, max] = box;
  // R10 is the 8 x 8 m room x 30..38, z 46..54.
  assert.ok(min[0] >= 30 && max[0] <= 38 && min[2] >= 46 - 0.3 && max[2] <= 54, 'the box lies in R10 (beside the doors)');
  const stop = level.anchor('r10_run_stop')!.pos;
  assert.ok(stop.x < min[0] || stop.x > max[0] || stop.z < min[2] || stop.z > max[2], 'the run stop is outside the ambush box');
  assert.ok(Math.min(Math.abs(stop.x - max[0]), Math.abs(stop.z - max[2])) >= 1.2, 'with room to spare for the player body');
  assert.ok(Math.abs(stop.y - level.floorAt(stop.x, stop.z)) < 0.05, 'on the floor');
  // The sightline: with the R09 door open, the charge start is in clear view from the run stop at eye height.
  level.setDoor('D_R09_R10', 'open');
  const from = new THREE.Vector3(stop.x, 1.62, stop.z);
  for (let i = 0; i < 3 * 60; i++) level.update(i / 60, 1 / 60, from, false);
  assert.equal(level.doorOpenness('D_R09_R10'), 1, 'the door has opened');
  const start = level.anchor('r09_charge_start')!.pos;
  const eye = { x: stop.x, y: 1.62, z: stop.z };
  for (const y of [start.y + 0.6, start.y + 1.2, start.y + 1.8]) {
    const dx = start.x - eye.x;
    const dy = y - eye.y;
    const dz = start.z - eye.z;
    const d = Math.hypot(dx, dy, dz);
    const hit = level.collision.raycast(eye.x, eye.y, eye.z, dx / d, dy / d, dz / d, d);
    assert.equal(hit, null, `the charge start is hidden at y ${y.toFixed(1)} (hit ${hit ? `${hit.collider.minX.toFixed(1)},${hit.collider.minZ.toFixed(1)}` : ''})`);
  }
});

// transit-wing "Okafor waits with Giles at the departure console" (fix-r13d-r16-finale).
test('Okafor’s console spot is beside Giles, facing him, standable and clear of the boarding gap', () => {
  const { level } = sharedBuild();
  const giles = level.anchor('r15a_giles_console')!;
  const okafor = level.anchor('r15a_okafor_console');
  assert.ok(okafor, 'the anchor exists');
  const dx = giles.pos.x - okafor.pos.x;
  const dz = giles.pos.z - okafor.pos.z;
  const apart = Math.hypot(dx, dz);
  assert.ok(apart <= 2 && apart >= 1, `beside him, not on him (${apart.toFixed(2)} m)`);
  const facing = (-Math.sin(okafor.yaw) * dx - Math.cos(okafor.yaw) * dz) / apart;
  assert.ok(facing > Math.cos(Math.PI / 6), 'turned toward Giles and the console');
  const { x, y, z } = okafor.pos;
  assert.ok(Math.abs(y - level.floorAt(x, z)) < 0.05, 'on the floor');
  const r = DEFAULT_MOTOR.radius;
  const inside = level.collision
    .find(x - r, z - r, x + r, z + r)
    .filter((c) => c.maxY > y + 0.15 && c.minY < y + 1.7 && c.minX < x + r && c.maxX > x - r && c.minZ < z + r && c.maxZ > z - r);
  assert.deepEqual(inside.map((c) => [c.minX, c.minZ, c.maxX, c.maxZ]), [], 'nothing solid where Okafor stands');
  // The boarding gap is the space between the two platform railings.
  const rails = data.rooms
    .find((room) => room.id === 'R15a')!
    .props!.filter((p) => p.kit === 'platform_railing')
    .map((p) => ({ z: p.pos[2], half: (p.params!['length'] as number) / 2 }))
    .sort((a, b) => a.z - b.z);
  assert.equal(rails.length, 2);
  const [gapFrom, gapTo] = [rails[0]!.z + rails[0]!.half, rails[1]!.z - rails[1]!.half];
  assert.ok(z + r < gapFrom || z - r > gapTo, `outside the boarding gap ${gapFrom.toFixed(1)}..${gapTo.toFixed(1)}`);
  const nav = level.navGraph();
  for (const [from, to] of [['r15a_platform', 'r15a_okafor_console'], ['r15a_okafor_console', 'r15a_train_okafor']] as const) {
    assert.ok(nav.findPath(level.anchor(from)!.pos, level.anchor(to)!.pos, { radius: 0.3 }), `a route from ${from} to ${to}`);
  }
});

// station-power spec "A squad reaction and the PA notice": the notice is heard where the blackout finds the player.
test('the power-failure notice has a PA speaker in the Lab Junction and in Lab B', () => {
  const { level } = sharedBuild();
  for (const [room, at] of [['R05', [-2, 1.6, 20]], ['R04', [8, 1.6, 26]]] as const) {
    const spot = new THREE.Vector3(...at);
    assert.ok(level.paSpeakerAt(spot), `${room} has a PA speaker`);
  }
});

// overhaul-flooded-tunnel (playtest): a door a sequence opened stays open until the sequence closes it (no auto-close),
// so the R09 door stands open through the valve cutscene and the ambush.
test('an auto door opened by a script holds open with nobody near it', () => {
  const { level } = build();
  level.setDoor('D_R09_R10', 'open');
  const far = new THREE.Vector3(36.3, 1.62, 52.6);
  for (let i = 0; i < 10 * 60; i++) level.update(i / 60, 1 / 60, far, false);
  assert.equal(level.doorStates()['D_R09_R10'], 'open');
  level.setDoor('D_R09_R10', 'sealed');
  assert.equal(level.doorStates()['D_R09_R10'], 'sealed');
});

// overhaul-priya-r08-death D23-D30 (medbay-attack "On the screen", "Her cardigan"): the rescue's marks are reachable,
// the console shows administration's lockdown order, the intercom grille carries R08 and the surgery, and her
// cardigan is in the medical bay.
test('medbay rescue staging: Priya\'s marks are reachable, the lockdown order is on screen, the intercom and cardigan are placed', async () => {
  const { initNavmesh } = await import('../ai/navmesh.ts');
  await initNavmesh();
  const { level } = sharedBuild();
  const nav = level.navGraph();
  const from = level.anchor('priya_wait')!.pos;
  for (const id of ['priya_door', 'priya_sit', 'priya_cower']) {
    const a = level.anchor(id);
    if (!a) continue; // priya_cower lands with task 11.1
    const path = nav.findPath({ x: from.x, y: 0, z: from.z }, { x: a.pos.x, y: 0, z: a.pos.z });
    assert.ok(path && path.length >= 1, `priya_wait -> ${id} reachable on navmesh`);
  }
  // priya-door-rescue D1: her run ends just inside D_R07_R08 (x 4.0 on the partition at z 46.0), in R08, and she walks
  // to the beds from there when told to sit.
  const atDoor = level.anchor('priya_door_in')!;
  assert.equal(level.roomAt(atDoor.pos)?.data.id, 'R08');
  const sit = level.anchor('priya_sit')!.pos;
  const toSit = nav.findPath({ x: atDoor.pos.x, y: 0, z: atDoor.pos.z }, { x: sit.x, y: 0, z: sit.z });
  assert.ok(toSit && toSit.length >= 1, 'priya_door_in -> priya_sit reachable on navmesh');
  const room = (id: string) => data.rooms.find((r) => r.id === id)!;
  const grille = room('R07').props!.find((p) => p.kit === 'pa_speaker' && p.params?.['intercom'] === 'medbay');
  assert.ok(grille, 'the intercom grille is in the security office');
  assert.ok(level.anchor('r07_intercom'));
});

// priya-backstab-at-glass D1 (task 4.1): her back-off, her stand at the west pane, the spot behind her it stabs from,
// and the cart's edge her hand slides off are in the medical bay; the floor ones on the navmesh from where she sits.
test('the R08 backstab marks: in R08, on the navmesh, and priya_pound within 0.7 m of the west pane', async () => {
  const { initNavmesh } = await import('../ai/navmesh.ts');
  await initNavmesh();
  const { level } = sharedBuild();
  const nav = level.navGraph();
  const sit = level.anchor('priya_sit')!.pos;
  // priya-cart-throw-death: where she lands, crawls and is stabbed, and where it stands to swat the second cart.
  for (const id of ['priya_recoil', 'priya_pound', 'r08_behind', 'r08_toss_land', 'r08_crawl_mid', 'r08_crawl_end', 'r08_stab_from', 'r08_stalk', 'r08_cart2_top']) {
    const a = level.anchor(id);
    assert.ok(a, `${id} exists`);
    assert.equal(level.roomAt(new THREE.Vector3(a.pos.x, Math.max(a.pos.y, 0.1), a.pos.z))?.data.id, 'R08', `${id} is in R08`);
    if (a.pos.y > 0.05) continue; // the cart's edge is in the air
    const path = nav.findPath({ x: sit.x, y: 0, z: sit.z }, { x: a.pos.x, y: 0, z: a.pos.z });
    assert.ok(path && path.length >= 1, `priya_sit -> ${id} reachable on navmesh`);
    const last = path[path.length - 1]!;
    assert.ok(Math.hypot(last.x - a.pos.x, last.z - a.pos.z) < 0.15, `${id} is on the navmesh (path ends ${Math.hypot(last.x - a.pos.x, last.z - a.pos.z).toFixed(2)} m from it)`);
  }
  // The panes run along z = 45.72 from x = -6 to 2; the west one is x -6..-2.
  const pound = level.anchor('priya_pound')!.pos;
  assert.ok(pound.x > -6 && pound.x < -2, 'at the west pane');
  assert.ok(Math.abs(pound.z - 45.72) <= 0.7, `${Math.abs(pound.z - 45.72).toFixed(2)} m off the glass`);
  const behind = level.anchor('r08_behind')!.pos;
  // A walk stops about 0.25 m short of its mark, so the mark is 0.45 m behind her and the creature ends about 0.7 m back.
  assert.ok(Math.abs(behind.z - pound.z - 0.45) < 0.05 && Math.abs(behind.x - pound.x) < 0.05, 'r08_behind is 0.45 m behind her stand, away from the glass');
  // The run in ends straight at her back (playtest 2026-11-30): it arrives facing her and stabs, no turn on the spot.
  const behindIn = level.anchor('r08_behind_in')!.pos;
  const lean = Math.abs(Math.atan2(behind.x - behindIn.x, behindIn.z - behind.z));
  assert.ok(lean < Math.PI / 12 && behindIn.z > behind.z + 0.6, 'the last stretch runs within 15 degrees of straight at her back');
});

test('no room light shaft hangs through a train car: standing in a cabin never puts the camera inside one', () => {
  const { level } = sharedBuild();
  level.group.updateMatrixWorld(true);
  const cars: Array<[string, number, number, number, number]> = [
    ['R15a car and its pull-out path', 48, 32.8, 56, 0],
    ['R16a car and its glide-in path', 88, 15, 40, -0.6],
    ['R15b car', 128, 34.8, 45.2, 0],
  ];
  for (const [name, x, z0, z1, y0] of cars) {
    const body = new THREE.Box3(new THREE.Vector3(x - 1.5, y0 + 0.4, z0), new THREE.Vector3(x + 1.5, y0 + 3.3, z1));
    level.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.ShaderMaterial) || !o.material.uniforms['uTime']) return;
      // Marine snow and water also use shader materials; light shafts are the ones with a "uTime" uniform and no snow name.
      if (o.parent?.name === 'abyss_backdrop' || o.name.startsWith('abyss')) return;
      const b = new THREE.Box3().setFromObject(o);
      if (b.getSize(new THREE.Vector3()).length() > 8) return; // exterior water and other big shader surfaces are not shafts
      assert.equal(b.intersectsBox(body), false, `a light shaft box ${b.min.toArray().map((n) => n.toFixed(1))}..${b.max.toArray().map((n) => n.toFixed(1))} crosses the ${name}`);
    });
  }
});

// r16a-perpendicular-train-arrival: the train still runs north to south in R16a's east column, and the whole concourse is
// turned 90 degrees clockwise so it lies WEST of the dock: you stand between the pillars looking east at the train's right
// side. R16c hangs off R16b's south side, and the track runs on south out of R16a into a dark bore.
test('R16 rooms: no cell is a floor of two rooms', () => {
  const room = (id: string) => data.rooms.find((r) => r.id === id)!;
  const cellsOf = (id: string, kit: string): number[][] => (room(id).pieces ?? []).filter((p) => p.kit === kit).flatMap((p) => ((p as { cells?: number[][] }).cells ?? [(p as { cell?: number[] }).cell!]));
  // No cell is a floor of two rooms.
  const seen = new Map<string, string>();
  for (const r of data.rooms) {
    for (const cell of cellsOf(r.id, 'floor')) {
      const key = cell.join(',');
      assert.equal(seen.has(key), false, `cell ${key} is a floor of both ${seen.get(key)} and ${r.id}`);
      seen.set(key, r.id);
    }
  }
});

test('R16a opens west across a platform onto the concourse stairs, with nothing tall near the car\'s right side, and walled elsewhere', () => {
  const { level } = build();
  const tall = (b: { readonly min: readonly number[]; readonly max: readonly number[] }): boolean => b.min[1]! < 2.5 && b.max[1]! > 2.5; // not the ceiling slab
  assert.equal(level.collision.query(82.5, 30.5, 86.15, 41.5, []).filter(tall).length, 0, 'nothing tall within 4 m of the car\'s right side');
  // The seam is open for the dock\'s whole 12 m and walled beyond it (R16b\'s corners).
  assert.equal(level.collision.query(77.8, 30.4, 78.2, 41.6, []).filter(tall).length, 0, 'the west seam is open');
  assert.ok(level.collision.query(77.8, 26.5, 78.2, 29.5, []).filter(tall).length > 0, 'R16b\'s north corner is walled');
  assert.ok(level.collision.query(77.8, 42.5, 78.2, 45.5, []).filter(tall).length > 0, 'R16b\'s south corner is walled');
  // South wall over the platform columns; the track column is the open portal.
  for (const x of [80, 84]) assert.ok(level.collision.query(x - 0.3, 41.8, x + 0.3, 42.1, []).filter(tall).length > 0, `the south wall closes the platform at x ${x}`);
  assert.equal(level.collision.query(87.6, 41.8, 88.4, 42.1, []).filter(tall).length, 0, 'the track column is open to the bore');
  // Walking west from the platform climbs the stairs onto the concourse floor.
  level.update(0, 0.016, new THREE.Vector3(82, 1.0, 36), false);
  const climb: MotorState = { x: 83.5, y: -0.6, z: 36, vy: 0, grounded: true };
  for (let i = 0; i < 90; i++) moveBody(climb, -3 / 30, 0, 1 / 30, DEFAULT_MOTOR, level.collision);
  assert.ok(climb.x < 76 && Math.abs(climb.y) < 0.12, `up the stairs and onto R16b (x ${climb.x.toFixed(2)}, y ${climb.y.toFixed(2)})`);
});

// transit-wing spec "A sealed upper-deck door and a catwalk behind the departure car".
test('R15a: a catwalk behind the departure car leads from the platform to the sealed upper-deck door', () => {
  const { level } = build();
  level.update(0, 0.016, new THREE.Vector3(48, 1.0, 31), false);
  const door = data.doors.find((d) => d.id === 'D_R15a_R15c')!;
  assert.deepEqual(door.access, { requires: 'card_l3' });
  assert.equal(data.pickups?.some((p) => p.item === 'card_l3'), false, 'Episode 1 holds no card for it');
  assert.deepEqual(data.doors.filter((d) => d.between.includes('R15c')).map((d) => d.id), ['D_R15a_R15c'], 'the passage behind it is a dead end');
  const walk = (x: number, z: number, dx: number, dz: number, frames: number): MotorState => {
    const body: MotorState = { x, y: 0, z, vy: 0, grounded: true };
    for (let i = 0; i < frames; i++) moveBody(body, dx, dz, 1 / 30, DEFAULT_MOTOR, level.collision);
    return body;
  };
  const mid = walk(44, 31.1, 4 / 30, 0, 30);
  assert.ok(mid.x > 47 && mid.x < 49.5 && Math.abs(mid.y - 0.2) < 0.05, `up onto the deck over the track (x ${mid.x.toFixed(2)}, y ${mid.y.toFixed(2)})`);
  const across = walk(44, 31.1, 4 / 30, 0, 90);
  assert.ok(across.x > 51 && Math.abs(across.y) < 0.05, `across to the window side (x ${across.x.toFixed(2)}, y ${across.y.toFixed(2)})`);
  const tail = walk(48, 31.1, 0, 4 / 30, 30);
  assert.ok(tail.z < 32, `the deck's rail keeps you off the track behind the car (z ${tail.z.toFixed(2)})`);
  const shut = walk(52, 33, 0, -4 / 30, 60);
  assert.ok(shut.z > 29.6, `the shut door stops you at the north wall (z ${shut.z.toFixed(2)})`);
  for (const z of [33, 35]) assert.ok(walk(44, z, 4 / 30, 0, 60).x < 45.8, `the platform railing still guards the edge at z ${z}`);
});

test('R16a guard rail keeps the player off the track, with a boarding gap of at least 2.2 m at the car door', () => {
  const { level } = build();
  const a = data.rooms.find((r) => r.id === 'R16a')!;
  const rails = (a.props ?? []).filter((p) => p.kit === 'platform_railing').map((p) => ({ z: p.pos![2]!, len: (p.params as { length: number }).length })).sort((p, q) => p.z - q.z);
  assert.equal(rails.length, 2, 'two rail runs with a gap between');
  const gap0 = rails[0]!.z + rails[0]!.len / 2;
  const gap1 = rails[1]!.z - rails[1]!.len / 2;
  assert.ok(gap1 - gap0 >= 2.2, `the boarding gap is ${(gap1 - gap0).toFixed(2)} m`);
  assert.ok(gap0 < 35 && gap1 > 35, 'the gap is in front of the car door (car centre z 35)');
  assert.ok(rails[1]!.z + rails[1]!.len / 2 >= 41.7, 'the south run reaches the south wall, so there is no way round the car\'s nose');
  assert.ok(rails[0]!.z - rails[0]!.len / 2 <= 30.3, 'the north run reaches the north wall, so there is no way round the car\'s tail');
  level.update(0, 0.016, new THREE.Vector3(82, 1.0, 36), false);
  for (const z of [30.8, 32, 33, 37, 38.5, 40, 41.2]) {
    const body: MotorState = { x: 82, y: -0.6, z, vy: 0, grounded: true };
    for (let i = 0; i < 90; i++) moveBody(body, 4 / 30, 0, 1 / 30, DEFAULT_MOTOR, level.collision);
    assert.ok(body.x < 86.0, `walking east at z ${z} stops at the rail, not on the track (x ${body.x.toFixed(2)})`);
  }
});

test('each train car claims its two cabin lights, they ride with the car, and the whole cabin is in their range', () => {
  const { level } = build();
  const slots = (level as unknown as { debug: { slots: Array<{ pos: THREE.Vector3; kind: string; claimed: boolean }> } }).debug.slots;
  // [car centre x, z, floor y, car length] for Train Car A, Train Car B and the Stage 2 car.
  const cars: Array<[string, number, number, number, number]> = [
    ['R15a car', 48, 38, 0, 10.4],
    ['R16a car', 88, 35, -0.6, 9],
    ['R15b car', 128, 40, 0, 10.4],
  ];
  for (const [name, x, z, y0, len] of cars) {
    const lightY = y0 + 0.4 + 2.9 - 0.18 - 0.16;
    const mine = slots.filter((s) => s.claimed && Math.abs(s.pos.x - x) < 0.05 && Math.abs(s.pos.y - lightY) < 0.05 && Math.abs(s.pos.z - z) < len / 2);
    assert.equal(mine.length, 2, `${name} has both cabin light slots claimed`);
    // 8 m range from each slot (see rooms/R16a.json and R16b.json) covers the far bulkhead from either side of the car.
    for (const end of [z - len / 2, z + len / 2]) {
      const nearest = Math.min(...mine.map((s) => Math.abs(s.pos.z - end)));
      assert.ok(nearest <= 8, `${name}: the bulkhead at z ${end} is within 8 m of a cabin light (${nearest.toFixed(1)} m)`);
    }
  }
  // The claimed fixtures are real meshes that move with the car and leave nothing behind.
  const fixturesNear = (x: number, y: number, z: number): number => {
    let n = 0;
    level.group.updateMatrixWorld(true);
    level.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const p = o.getWorldPosition(new THREE.Vector3());
      if (Math.abs(p.x - x) < 0.05 && Math.abs(p.y - y) < 0.06 && Math.abs(p.z - z) < 2.3) n++;
    });
    return n;
  };
  const y = 0.4 + 2.9 - 0.18 - 0.16;
  const parked = fixturesNear(128, y, 40);
  assert.equal(parked, 2, 'the Stage 2 car has its two glow fixtures where it stands');
  level.setPropTransform('r15b_train', { x: 128, y: 0, z: 60 }, Math.PI);
  assert.equal(fixturesNear(128, y, 40), 0, 'no cabin fixture is left floating where the car was');
  assert.equal(fixturesNear(128, y, 60), 2, 'the fixtures are now in the car');
  level.setPropTransform('r15b_train', { x: 128, y: 0, z: 40 }, Math.PI);
  assert.equal(fixturesNear(128, y, 40), 2, 'back where it started, back with the car');
});

test('R16b Arrival Concourse central aisle is walkable end to end', () => {
  const { level } = build();
  // Central aisle (z = 36) from east stairs (x = 76) to west focal wall (x = 57) is completely walkable.
  level.update(0, 0.016, new THREE.Vector3(76, 1.0, 36), false);
  const aisle: MotorState = { x: 76, y: 0, z: 36, vy: 0, grounded: true };
  for (let i = 0; i < 180; i++) moveBody(aisle, -4 / 30, 0, 1 / 30, DEFAULT_MOTOR, level.collision);
  assert.ok(aisle.x < 57.5, `R16b central aisle is unobstructed down to west wall (reached x ${aisle.x.toFixed(2)})`);
});

test('all three transit ride train cars share identical 9 m shell dimensions for seamless handoffs', () => {
  const { level } = sharedBuild();
  const findTrain = (roomId: string, id: string) =>
    (level.source.rooms.find((r) => r.id === roomId)?.props ?? []).find((p) => p.params?.['id'] === id);
  const cars = [
    findTrain('R15a', 'r15a_train'),
    findTrain('R15b', 'r15b_train'),
    findTrain('R16a', 'r16a_train'),
  ];
  for (const car of cars) {
    assert.ok(car, 'train prop exists');
    assert.equal(car!.params?.['length'], 9, `${String(car!.params?.['id'])} length is 9 m`);
    assert.equal(car!.params?.['width'], 3, `${String(car!.params?.['id'])} width is 3 m`);
    assert.equal(car!.params?.['height'], 2.9, `${String(car!.params?.['id'])} height is 2.9 m`);
  }
});

test('R11 Power Bay places wall_terminal, battery_dock, and power_cell with >= 1.2 m clear aisle from D_R10_R11 to D_R13d_R11', () => {
  const { level } = build();
  const r11 = level.source.rooms.find((r) => r.id === 'R11')!;
  const props = r11.props ?? [];
  assert.ok(props.some((p) => p.kit === 'wall_terminal' && p.params?.['id'] === 'r11_phase1_terminal'), 'Phase 1 wall terminal placed');
  assert.ok(props.some((p) => p.kit === 'battery_dock' && p.params?.['id'] === 'r11_battery_dock'), 'Phase 2 battery dock placed');
  assert.ok(props.some((p) => p.kit === 'power_cell' && p.params?.['id'] === 'r11_spare_cell'), 'Phase 2 spare power cell placed');
  assert.equal(r11.spawns?.length ?? 0, 0, 'zero combat spawns in R11');

  // Open both doors and walk two parallel lanes 1.2 m apart (x = 32.5 and x = 33.7) straight across R11 (z = 45.2 -> 34.8).
  level.setDoor('D_R10_R11', 'open');
  level.setDoor('D_R13d_R11', 'open');
  level.update(0, 0.016, new THREE.Vector3(33.1, 1.0, 40), false);
  for (const laneX of [32.5, 33.7]) {
    const body: MotorState = { x: laneX, y: 0, z: 45.2, vy: 0, grounded: true };
    for (let i = 0; i < 150; i++) moveBody(body, 0, -4 / 30, 1 / 30, DEFAULT_MOTOR, level.collision);
    assert.ok(body.z < 35.0, `R11 aisle lane x=${laneX} clears north to D_R13d_R11 (reached z=${body.z.toFixed(2)})`);
  }
});

test('R11 to R15a transit walks route immediately when D_R13d_R15a begins opening and center through D_R13d_R11', () => {
  const { level } = build();
  const nav = level.navGraph();
  // D_R13d_R11 is already open; D_R13d_R15a is JUST commanded open (open === 0, leaf collider still active).
  level.setDoor('D_R13d_R11', 'open');
  for (let i = 0; i < 150; i++) level.update(i / 30, 1 / 30, new THREE.Vector3(36, 1.62, 34), false);
  level.setDoor('D_R13d_R15a', 'open');
  assert.equal(level.doorOpenness('D_R13d_R15a'), 0, 'D_R13d_R15a has just begun opening');

  // Both squadmates must get a nav route immediately instead of falling back to walking straight into the R11 wall.
  for (const [from, to] of [
    ['r11_giles_task', 'r15a_giles_console'],
    ['r11_okafor_end', 'r15a_okafor_console'],
  ] as const) {
    const route = nav.findPath(level.anchor(from)!.pos, level.anchor(to)!.pos, { radius: 0.3 });
    assert.ok(route && route.length > 0, `immediate route from ${from} to ${to} while D_R13d_R15a opens`);
  }

  // Authored walks keep both Giles and Okafor centered through D_R13d_R11 (x in [35.4, 36.6]) away from the right jamb wall (x = 37).
  for (const id of ['r11_to_r15a_giles', 'r11_to_r15a_okafor']) {
    const w = level.walk(id);
    assert.ok(w && w.points.length >= 5, `walk ${id} exists`);
    const doorPt = w!.points.find((p) => Math.abs(p.z - 34) < 0.2);
    assert.ok(doorPt, `${id} passes through D_R13d_R11 (z=34)`);
    assert.ok(doorPt!.x >= 35.4 && doorPt!.x <= 36.6, `${id} stays centered in D_R13d_R11 (x=${doorPt!.x.toFixed(2)})`);
  }
});
