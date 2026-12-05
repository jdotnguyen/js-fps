import { test } from 'node:test';
import assert from 'node:assert/strict';
import sceneJson from '../data/episodes/ep02/cinematic/security_room.json' with { type: 'json' };
import { validate } from '../core/validate.ts';
import { paletteFor } from '../world/kit/palettes.ts';
import { PHOTO_SLOT_KEYS } from '../render/tex/manifest.ts';
import { buildShell } from '../world/shell.ts';
import { KitRegistry } from '../world/registry.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { SCENE_BODIES } from './securityRoomAssets.ts';
import { loadSecurityRoom, midRollSeconds, MID_ROLL_SECONDS, preludeSeconds, PRELUDE_SECONDS, roomAt, validateSecurityRoom } from './securityRoomData.ts';

// ep02-ending-and-credits D1, D8: the Security Room's staging file and the checks its loader makes.

const clone = (): Record<string, unknown> => structuredClone(sceneJson) as unknown as Record<string, unknown>;
const rejects = (edit: (d: any) => void, message: RegExp): void => {
  const d = clone();
  edit(d);
  assert.throws(() => validate(validateSecurityRoom, d, 'security_room.json'), message);
};

test('the authored staging loads, with the shot timings the spec asks for', () => {
  const d = loadSecurityRoom();
  const prelude = preludeSeconds(d.prelude);
  assert.ok(prelude >= PRELUDE_SECONDS.min && prelude <= PRELUDE_SECONDS.max, `prelude ${prelude} s`);
  const mid = midRollSeconds(d.midRoll);
  assert.ok(mid >= MID_ROLL_SECONDS.min && mid <= MID_ROLL_SECONDS.max, `mid-roll ${mid} s, about 4-9 s`);
  assert.equal(d.midRoll.at, 0.35);
  assert.ok(Math.abs(d.midRoll.hold - 5) <= 0.25, 'the shot holds about 5 s after she faces the lens');
});

test('the office and the hallway are built from registered kit pieces, in a palette whose finishes it loads', () => {
  const d = loadSecurityRoom();
  const { structure, prop } = new KitRegistry({ glb: {} }).ids();
  for (const room of d.rooms) {
    for (const piece of buildShell(room.layout, new Set())) assert.ok(structure.has(piece.kit) || prop.has(piece.kit), `${room.id}: kit "${piece.kit}"`);
    const pal = paletteFor(room.palette);
    for (const key of [pal.wallMain, pal.wallAlt, pal.ceiling, pal.floor, pal.trim, pal.doorSurround, pal.doorPanel]) {
      if (key && (PHOTO_SLOT_KEYS as readonly string[]).includes(key)) assert.ok((d.photoSlots as readonly string[]).includes(key), `${room.id}: finish "${key}" loads its photo textures`);
    }
  }
  for (const piece of d.dressing) assert.ok(prop.has(piece.kit) || structure.has(piece.kit), `dressing kit "${piece.kit}"`);
});

test('the dressing has the spec\'s desk, monitors, small radio, blood across the desk and dim emergency light', () => {
  const d = loadSecurityRoom();
  const kits = d.dressing.map((p) => p.kit);
  for (const kit of ['security_monitor', 'cctv_wall', 'chair', 'radio', 'blood_decal']) assert.ok(kits.includes(kit), kit);
  const desk = d.dressing.find((p) => p.kit === 'security_monitor')!;
  const onDesk = d.dressing.filter((p) => p.kit === 'blood_decal' && p.pos[1] > 0.7 && Math.hypot(p.pos[0] - desk.pos[0], p.pos[2] - desk.pos[2]) < 1);
  assert.ok(onDesk.length > 0, 'blood on the desk top');
  assert.ok(d.lights.emergency.candela < 5 && d.lights.ambient < 0.1, 'the room is dark');
  const office = roomAt(d, d.camera.from)!;
  assert.ok(['radio', 'security_monitor'].every((k) => roomAt(d, d.dressing.find((p) => p.kit === k)!.pos) === office), 'radio and desk are in the shot\'s room');
});

test('the guard dead at the desk is a body the scene loads, slumped in a pose that exists', () => {
  const d = loadSecurityRoom();
  assert.ok(d.corpse, 'a corpse at the desk');
  assert.ok((SCENE_BODIES as readonly string[]).includes(d.corpse.model));
  assert.ok(new PoseLibrary(loadPoseFile(posesJson)).has(d.corpse.pose), d.corpse.pose);
  assert.equal(roomAt(d, d.corpse.at), roomAt(d, d.camera.from), 'in the office');
});

test('the loader rejects staging the shots could not play', () => {
  rejects((d) => (d.prelude.priya.to = [4, 0, 0]), /prelude walk must stay in the hallway/);
  rejects((d) => (d.midRoll.priya.from = [40, 0, 2]), /mid-roll walk must stay in the office/);
  rejects((d) => (d.midRoll.lookAt = 1), /before she stops/);
  rejects((d) => (d.midRoll.turnAt = d.midRoll.lookAt - 0.1), /shoulders turn after her head/);
  rejects((d) => (d.midRoll.hold = 6), /keep it 4-9 s/);
  rejects((d) => (d.feed.monitor = 'nowhere'), /one security_monitor with id "nowhere"/);
  rejects((d) => (d.photoSlots = ['marble']), /not a photo slot/);
  rejects((d) => (d.rooms[0].palette = 'disco'), /not an area palette/);
  rejects((d) => (d.prelude.shots.at(-1).screen.seconds = 6), /keep it 7-30 s/);
  rejects((d) => (d.prelude.shots = []), /needs a shot/);
  rejects((d) => (d.prelude.shots.at(-1).keys = d.prelude.shots[0].keys), /exactly one of "keys" or "screen"/);
  rejects((d) => (d.prelude.shots[0].keys[1].at = 0), /key times must rise/);
  rejects((d) => (d.prelude.shots[0].keys[0].from = [40, 1, 2]), /lens must be in the office/);
});
