import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { AudioEngine } from '../audio/engine.ts';
import { EventBus } from '../core/events.ts';
import type { RoomData } from '../data/types/level.ts';
import { contactBodies, type ContactSample } from '../render/contactShadows.ts';
import type { PacerBody } from '../render/fx/pacerBodies.ts';
import { Pacers } from './pacers.ts';

// research-wing "The shadow at the door" (openspec ep02-breach-hide-polish D3): a scene walks the W5a pacer, hidden by
// then, past the lab door as a shadow alone.

/** A body that walks one metre per `update` second at its speed, and records where it was put. */
function fakeBody(): PacerBody & { walks: THREE.Vector3[][]; mesh: THREE.Mesh } {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat);
  root.add(mesh);
  let path: THREE.Vector3[] = [];
  let speed = 0;
  const walks: THREE.Vector3[][] = [];
  return {
    root,
    mesh,
    walks,
    place: (at, yaw) => {
      path = [];
      root.position.copy(at);
      root.rotation.y = yaw;
    },
    walk: (p, s) => {
      walks.push(p.map((v) => v.clone()));
      path = p.slice(1).map((v) => v.clone());
      speed = s;
    },
    get standing() {
      return path.length === 0;
    },
    roar: () => undefined,
    update: (dt) => {
      let step = speed * dt;
      while (path.length && step > 0) {
        const to = path[0]!;
        const d = root.position.distanceTo(to);
        if (d <= step) {
          root.position.copy(to);
          path.shift();
          step -= d;
        } else {
          root.position.lerp(to, step / d);
          step = 0;
        }
      }
    },
    dispose: () => undefined,
  };
}

const ROOMS = [{ id: 'W5a', pacers: [{ id: 'vault_a_stalker', creature: 'stalker', route: ['p1', 'p2'], hiddenWhen: 'wing_hid' }] }] as unknown as RoomData[];
const ANCHORS: Record<string, THREE.Vector3> = { p1: new THREE.Vector3(80, 0, 60), p2: new THREE.Vector3(76, 0, 60) };

async function setup() {
  const events = new EventBus();
  const flags: Record<string, unknown> = { wing_hid: true };
  const body = fakeBody();
  const pacers = (await Pacers.load(
    {
      level: { source: { rooms: ROOMS }, anchor: (id) => (ANCHORS[id] ? { pos: ANCHORS[id]!.clone(), yaw: 0 } : null), roomVisible: (id) => id !== 'W5a' },
      events,
      audio: { loadSamples: async () => undefined, hasSound: () => false } as unknown as AudioEngine,
      flags: () => flags,
      speaking: () => false,
    },
    '/',
    async () => body,
  ))!;
  return { events, flags, body, pacers };
}

const v = (x: number, z: number) => ({ x, y: 0, z });
/** The contact discs drawn this frame, by where they lie. */
const discs = (): ContactSample[] => {
  const out: ContactSample[] = [];
  for (const b of contactBodies) {
    const s: ContactSample = { at: new THREE.Vector3(), radius: 0, real: false };
    if (b.contactShadow(s)) out.push(s);
  }
  return out;
};
const run = (p: Pacers, s: number) => {
  for (let i = 0; i < s * 60; i++) p.update(1 / 60, new THREE.Vector3(94, 1.6, 76));
};

test('a scene walks a hidden pacer as a shadow alone: in, stopped at the door, on, and gone', async () => {
  const { events, body, pacers } = await setup();
  run(pacers, 0.5);
  assert.equal(body.root.visible, false, 'hidden by its flag, its room unseen');
  events.emit('pacer:walk', { id: 'vault_a_stalker', path: [v(87, 71.5), v(87, 75.6)], speed: 2, shadowOnly: true, castFrom: { x: 84, y: 4.2, z: 76 } });
  run(pacers, 0.1);
  assert.equal(body.root.visible, true, 'shown for the scene, whatever its flag and room say');
  assert.equal((body.mesh.material as THREE.Material).colorWrite, false, 'seen only by its shadow');
  // Grounded by a contact disc too, the whole shadow on a tier with no shadow lights (Low).
  const scene = new THREE.Scene();
  scene.add(body.root);
  assert.equal(discs().length, 1);
  assert.ok(discs()[0]!.at.distanceTo(body.root.position) < 1e-9 && discs()[0]!.radius > 0.5);
  assert.deepEqual(discs()[0]!.cast?.from.toArray(), [84, 4.2, 76], 'cast from the lamp it walks under');
  assert.ok(discs()[0]!.cast!.height > 1);
  run(pacers, 3);
  assert.ok(body.root.position.distanceTo(new THREE.Vector3(87, 0, 75.6)) < 1e-6, 'it stops at the door');
  assert.equal(body.root.visible, true, 'and stays there, a shadow, until the scene walks it on');
  events.emit('pacer:walk', { id: 'vault_a_stalker', path: [v(87, 75.6), v(86.5, 82)], speed: 1.5, shadowOnly: true, hide: true });
  assert.deepEqual(body.walks.at(-1)!.map((p) => p.z), [75.6, 82], 'on from where it stands, no jump');
  run(pacers, 2);
  assert.equal(body.root.visible, true, 'still walking');
  run(pacers, 4);
  assert.equal(body.root.visible, false, 'gone at the end');
  assert.equal(discs().length, 0, 'and its disc with it');
  assert.equal(body.mesh.material, body.mesh.material as THREE.MeshStandardMaterial);
  assert.equal((body.mesh.material as THREE.Material).colorWrite, true, 'its own materials back');
  assert.ok(body.root.position.distanceTo(ANCHORS['p1']!) < 1e-6, 'back at its own lap, where its flag keeps it hidden');
  run(pacers, 1);
  assert.equal(body.root.visible, false);
});

test('a skipped walk ends at once; a level reset undoes a walk', async () => {
  const { events, body, pacers } = await setup();
  events.emit('pacer:walk', { id: 'vault_a_stalker', path: [v(87, 71.5), v(87, 75.6)], speed: 2, shadowOnly: true });
  run(pacers, 0.2);
  events.emit('pacer:walk', { id: 'vault_a_stalker', path: [v(87, 75.6), v(86.5, 82)], shadowOnly: true, hide: true, instant: true });
  run(pacers, 0.1);
  assert.equal(body.root.visible, false);
  assert.equal((body.mesh.material as THREE.Material).colorWrite, true);
  events.emit('pacer:walk', { id: 'vault_a_stalker', path: [v(87, 71.5), v(87, 75.6)], speed: 2, shadowOnly: true });
  run(pacers, 0.2);
  events.emit('level:reset', {} as never);
  run(pacers, 0.1);
  assert.equal(body.root.visible, false, 'hidden by its flag again');
  assert.equal((body.mesh.material as THREE.Material).colorWrite, true);
  pacers.dispose();
});
