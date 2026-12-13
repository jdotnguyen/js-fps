import { test } from 'node:test';
import assert from 'node:assert/strict';
import sceneJson from '../data/episodes/ep02/cinematic/security_room.json' with { type: 'json' };
import { validate } from '../core/validate.ts';
import { paletteFor } from '../world/kit/palettes.ts';
import { SECURITY_OFFICE_PROPS } from '../world/kit/securityOffice.ts';
import { PHOTO_SLOT_KEYS } from '../render/tex/manifest.ts';
import { buildShell } from '../world/shell.ts';
import { KitRegistry } from '../world/registry.ts';
import { loadSecurityRoom, validateSecurityRoom } from './securityRoomData.ts';

// ep02-ending-and-credits D1, D8: the Security Room's staging file and the checks its loader makes.

const clone = (): Record<string, unknown> => structuredClone(sceneJson) as unknown as Record<string, unknown>;
const rejects = (edit: (d: any) => void, message: RegExp): void => {
  const d = clone();
  edit(d);
  assert.throws(() => validate(validateSecurityRoom, d, 'security_room.json'), message);
};

test('the office and the hallway are built from registered kit pieces, in a palette whose finishes it loads', () => {
  const d = loadSecurityRoom();
  const { structure, prop } = new KitRegistry({ glb: {} }).ids();
  const known = (id: string) => structure.has(id) || prop.has(id) || SECURITY_OFFICE_PROPS.some((k) => k.id === id);
  for (const room of d.rooms) {
    for (const piece of buildShell(room.layout, new Set())) assert.ok(known(piece.kit), `${room.id}: kit "${piece.kit}"`);
    const pal = paletteFor(room.palette);
    for (const key of [pal.wallMain, pal.wallAlt, pal.ceiling, pal.floor, pal.trim, pal.doorSurround, pal.doorPanel]) {
      if (key && (PHOTO_SLOT_KEYS as readonly string[]).includes(key)) assert.ok((d.photoSlots as readonly string[]).includes(key), `${room.id}: finish "${key}" loads its photo textures`);
    }
  }
  for (const piece of d.dressing) assert.ok(known(piece.kit), `dressing kit "${piece.kit}"`);
});

test('the loader rejects staging the shots could not play', () => {
  rejects((d) => (d.prelude.priya.to = [4, 0, 0]), /prelude walk must stay in the hallway/);
  rejects((d) => (d.midRoll.priya.from = [3, 0, 0]), /mid-roll walk must cross the pressure door/);
  rejects((d) => (d.midRoll.priya.from = [6.5, 0, 1.6]), /mid-roll walk must cross the pressure door/);
  rejects((d) => (d.midRoll.priya.to = [8, 0, 0]), /mid-roll walk must cross the pressure door/);
  rejects((d) => (d.midRoll.lookAt = 1), /before she stops/);
  rejects((d) => (d.midRoll.turnAt = d.midRoll.lookAt - 0.1), /shoulders turn after her head/);
  rejects((d) => (d.midRoll.hold = 9), /keep it 4-12 s/);
  rejects((d) => (d.feed.monitor = 'nowhere'), /one security_monitor with id "nowhere"/);
  rejects((d) => (d.photoSlots = ['marble']), /not a photo slot/);
  rejects((d) => (d.rooms[0].palette = 'disco'), /not an area palette/);
  rejects((d) => (d.prelude.shots.at(-1).screen.seconds = 6), /keep it 7-30 s/);
  rejects((d) => (d.prelude.shots = []), /needs a shot/);
  rejects((d) => (d.prelude.shots.at(-1).keys = d.prelude.shots[0].keys), /exactly one of "keys" or "screen"/);
  rejects((d) => (d.prelude.shots[0].keys[1].at = 0), /key times must rise/);
  rejects((d) => (d.prelude.shots[0].keys[0].from = [8, 1, 2]), /lens must be in the office/);
});

// ep02-security-room-hails D2: Heins's calls over the desk radio.

test('the loader rejects calls the scene could not play', () => {
  rejects((d) => (d.prelude.lines = [{ id: 'wing_heins_train_03', at: 2 }]), /is not a line of/);
  rejects((d) => (d.midRoll.lines = [{ id: 'nowhere', at: 1 }]), /is not a line of/);
  rejects((d) => (d.prelude.lines = [{ id: 'secroom_heins_04', at: 2 }, { id: 'secroom_heins_02', at: 1 }]), /cue times must rise/);
  rejects((d) => (d.prelude.lines = [{ id: 'secroom_heins_02', at: 40 }]), /after the shot ends/);
  rejects((d) => (d.midRoll.lines = [{ id: 'secroom_heins_04', at: 11 }]), /after the shot ends/);
  // A cue is a line or a key-up, never both and never neither.
  rejects((d) => (d.midRoll.lines = [{ id: 'secroom_heins_04', keyUp: 0.5, at: 1 }]), /exactly one of "id" or "keyUp"/);
  rejects((d) => (d.midRoll.lines = [{ at: 1 }]), /exactly one of "id" or "keyUp"/);
  rejects((d) => (d.midRoll.lines = [{ keyUp: 0, at: 1 }]), /keyUp/);
  rejects((d) => (d.midRoll.lines = [{ keyUp: 0.5, at: 1, gain: -1 }]), /gain/);
  rejects((d) => (d.midRoll.lines = [{ keyUp: 0.5, at: 1 }, { keyUp: 0.5, at: 1 }]), /cue times must rise/);
  // The roll's cues are timed from the cut to black, within its first twenty seconds, and name real lines.
  rejects((d) => (d.roll.lines = [{ id: 'secroom_heins_04', at: 21 }]), /after the shot ends|at/);
  rejects((d) => (d.roll.lines = [{ id: 'nowhere', at: 3 }]), /is not a line of/);
  rejects((d) => (d.roll.lines = [{ id: 'secroom_heins_04', at: -1 }]), /at/);
  rejects((d) => delete d.roll, /roll/);
});
