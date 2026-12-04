import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import { createMaterials } from '../render/materials.ts';

// level-kit spec "Props shown by a flag" (openspec ep02-wing-breach D5).

const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { KitRegistry } = await import('./registry.ts');
const { Level } = await import('./level.ts');

function level(): LevelData {
  return {
    id: 'flag_props',
    name: 'Flag Props',
    seed: 'test',
    playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
    checkpoints: [],
    rooms: [
      {
        id: 'A',
        name: 'A',
        pieces: [{ kit: 'corridor_straight', cell: [0, 0, 0], rot: 0 }],
        props: [
          { kit: 'blood_decal', pos: [0, 0, -1.5], params: { variant: 'drag', width: 1 }, shownWhen: 'trails', swapUnseen: true },
          { kit: 'fire', pos: [0, 0, -0.5], shownWhen: 'fire', hiddenWhen: 'out' },
          { kit: 'blood_decal', pos: [0.5, 0, 0], params: { variant: 'pool' } },
        ],
      },
    ],
    doors: [],
  };
}

function build() {
  const lvl = new Level(level(), { materials: createMaterials(8, 4), registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene(), inventory: null });
  const flags: Record<string, boolean> = {};
  lvl.setFlagSource(() => flags);
  return { lvl, flags };
}

/** A camera at the room's eye height looking along -Z (toward the props) or +Z (away). */
function camera(toward: boolean): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(80, 16 / 9, 0.05, 100);
  cam.position.set(0, 1.6, 1.9);
  cam.lookAt(0, 1.2, toward ? -5 : 30);
  cam.updateMatrixWorld(true);
  return cam;
}

test('a prop shown by a flag is hidden until the flag is set, and hidden again by its hiddenWhen', () => {
  const { lvl, flags } = build();
  const eye = new THREE.Vector3(0, 1.6, 1.9);
  const step = (cam?: THREE.Camera): void => lvl.update(0, 1 / 60, eye, false, cam);
  step();
  assert.equal(lvl.gatedPropShown('A', 0), false, 'no trail before the flag');
  assert.equal(lvl.gatedPropShown('A', 1), false, 'no fire before the flag');
  assert.equal(lvl.gatedPropShown('A', 2), null, 'an ungated prop is not gated');
  flags['fire'] = true;
  step(camera(true));
  assert.equal(lvl.gatedPropShown('A', 1), true, 'the fire shows at once, in view');
  flags['out'] = true;
  step(camera(true));
  assert.equal(lvl.gatedPropShown('A', 1), false, 'hiddenWhen wins');
});

test('swapUnseen waits until the prop is out of view', () => {
  const { lvl, flags } = build();
  const eye = new THREE.Vector3(0, 1.6, 1.9);
  flags['trails'] = true;
  lvl.update(0, 1 / 60, eye, false, camera(true));
  assert.equal(lvl.gatedPropShown('A', 0), false, 'not while looked at');
  lvl.update(0.1, 1 / 60, eye, false, camera(true));
  assert.equal(lvl.gatedPropShown('A', 0), false);
  lvl.update(0.2, 1 / 60, eye, false, camera(false));
  assert.equal(lvl.gatedPropShown('A', 0), true, 'there once he looked away');
});

test('a gated prop\'s sound loop plays only while it is shown', () => {
  const { lvl, flags } = build();
  const loop = lvl.soundLoops().find((l) => l.sound === 'wingFireRoar')!;
  assert.ok(loop?.active);
  lvl.update(0, 1 / 60, new THREE.Vector3(0, 1.6, 1.9), false);
  assert.equal(loop.active!(), false);
  flags['fire'] = true;
  lvl.update(0, 1 / 60, new THREE.Vector3(0, 1.6, 1.9), false);
  assert.equal(loop.active!(), true);
});

// level-kit "A prop shown by a flag is used only while shown" (openspec ep02-jay-pass D10): the badge on Josh's body
// is there to read only in Jay's act.
test("a gated prop's prompt is offered only while it is drawn", () => {
  const data = level();
  data.rooms[0]!.props = [{ kit: 'document', pos: [0, 0, -1], params: { doc: 'wing_josh_badge', look: 'badge', prompt: 'Search the body' }, shownWhen: 'dead' }];
  const lvl = new Level(data, { materials: createMaterials(8, 4), registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene(), inventory: null });
  const flags: Record<string, boolean> = {};
  lvl.setFlagSource(() => flags);
  const items: Array<{ id: string; enabled?: () => boolean }> = [];
  lvl.registerInteractions({ add: (it: { id: string; enabled?: () => boolean }) => (items.push(it), () => undefined) } as never);
  const badge = items.find((i) => i.id === 'document:wing_josh_badge');
  assert.ok(badge?.enabled, 'the badge has a gate');
  lvl.update(0, 1 / 60, new THREE.Vector3(0, 1.6, 1.9), false);
  assert.equal(badge.enabled!(), false, 'no prompt before the flag');
  flags['dead'] = true;
  lvl.update(0, 1 / 60, new THREE.Vector3(0, 1.6, 1.9), false);
  assert.equal(badge.enabled!(), true, 'the prompt once it is drawn');
});

// level-kit "A glass door can carry blood": the smears show with the door's flag and, with swapUnseen, only unseen.
test('a glass door shows its blood once its flag is set, and while unseen when asked', () => {
  const data = level();
  data.rooms.push({ id: 'B', name: 'B', pieces: [{ kit: 'corridor_straight', cell: [0, 0, 1], rot: 0 }] });
  data.doors = [{ id: 'D', kit: 'glass_slide', between: ['A', 'B'], cell: [0, 0, 1], rot: 0, state: 'closed', params: { blood: 'dead', bloodSeed: 3, swapUnseen: true } }];
  const lvl = new Level(data, { materials: createMaterials(8, 4), registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene(), inventory: null });
  const flags: Record<string, boolean> = {};
  lvl.setFlagSource(() => flags);
  const smears: THREE.Object3D[] = [];
  lvl.group.traverse((o) => void (o.name === 'door-blood' && smears.push(o)));
  assert.equal(smears.length, 2);
  const eye = new THREE.Vector3(0, 1.6, 1.9);
  const shown = (): boolean[] => smears.map((s) => s.visible);
  // The door is on the +Z side, about z 2: from z -3 look at it (+Z) or away from it (-Z).
  const view = (toward: boolean): THREE.PerspectiveCamera => {
    const cam = new THREE.PerspectiveCamera(80, 16 / 9, 0.05, 100);
    cam.position.set(0, 1.6, -3);
    cam.lookAt(0, 1.2, toward ? 30 : -30);
    cam.updateMatrixWorld(true);
    return cam;
  };
  lvl.update(0, 1 / 60, eye, false, view(true));
  assert.deepEqual(shown(), [false, false], 'clean before the flag');
  flags['dead'] = true;
  lvl.update(0.1, 1 / 60, eye, false, view(true));
  assert.deepEqual(shown(), [false, false], 'not while looked at');
  lvl.update(0.2, 1 / 60, eye, false, view(false));
  assert.deepEqual(shown(), [true, true], 'bloodied once he looked away');
  flags['dead'] = false;
  lvl.update(0.3, 1 / 60, eye, false, view(false));
  assert.deepEqual(shown(), [false, false], 'and clean again if the flag is cleared');
});

// hud-wayfinding "Several objects can glow for one objective" (openspec ep02-w4-story-archives): a highlighted prop shown by
// a flag glows through its own group, so only while drawn; a highlighted readable page carries its `read:` flag.
test('a highlighted document shown by a flag glows through its gated group and is done once read', () => {
  const data = level();
  data.rooms[0]!.props!.push({ id: 'file_a', kit: 'document', pos: [0.4, 0.005, -1], params: { doc: 'some_page', look: 'folder' }, shownWhen: 'files' });
  const lvl = new Level(data, { materials: createMaterials(8, 4), registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene(), inventory: null, highlights: new Set(['prop:file_a']) });
  const flags: Record<string, boolean> = {};
  lvl.setFlagSource(() => flags);
  const source = lvl.highlightSource('prop:file_a')!;
  assert.ok(source, 'kept for the glow');
  assert.equal(source.room, 'A');
  assert.equal(source.doneWhen, 'read:some_page');
  assert.equal(source.parts.length, 0, 'nothing merged into the room for it');
  assert.equal(source.live.length, 1);
  const meshes: THREE.Mesh[] = [];
  source.live[0]!.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  assert.ok(meshes.length > 3, 'the folder\'s own meshes');
  assert.equal(source.live[0]!.visible, false, 'hidden with its flag unset, so the glow hides too');
  flags['files'] = true;
  lvl.setFlagSource(() => flags); // applies the flags now, as a frame would
  assert.equal(source.live[0]!.visible, true);
});
