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
