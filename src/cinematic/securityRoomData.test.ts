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
import { mp3Seconds } from '../audio/mp3TestKit.ts';
import { loadSecurityRoom, loadSecurityRoomHails, midRollSeconds, MID_ROLL_SECONDS, preludeSeconds, PRELUDE_SECONDS, roomAt, validateSecurityRoom } from './securityRoomData.ts';
import { OFFICE_RADIO_BARS } from './securityRoomAudio.ts';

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
  assert.ok(mid >= MID_ROLL_SECONDS.min && mid <= MID_ROLL_SECONDS.max, `mid-roll ${mid} s, about 4-12 s`);
  assert.equal(d.midRoll.at, 0, "the scene cuts in as the last card goes, before the roll moves");
  assert.ok(Math.abs(d.midRoll.hold - 7) <= 0.25, 'the shot holds about 7 s after she faces the lens, long enough for the last call and a silence after it');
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
  rejects((d) => (d.midRoll.hold = 9), /keep it 4-12 s/);
  rejects((d) => (d.feed.monitor = 'nowhere'), /one security_monitor with id "nowhere"/);
  rejects((d) => (d.photoSlots = ['marble']), /not a photo slot/);
  rejects((d) => (d.rooms[0].palette = 'disco'), /not an area palette/);
  rejects((d) => (d.prelude.shots.at(-1).screen.seconds = 6), /keep it 7-30 s/);
  rejects((d) => (d.prelude.shots = []), /needs a shot/);
  rejects((d) => (d.prelude.shots.at(-1).keys = d.prelude.shots[0].keys), /exactly one of "keys" or "screen"/);
  rejects((d) => (d.prelude.shots[0].keys[1].at = 0), /key times must rise/);
  rejects((d) => (d.prelude.shots[0].keys[0].from = [40, 1, 2]), /lens must be in the office/);
});

// ep02-security-room-hails D2: Heins's calls over the desk radio.

const PUBLIC = new URL('../../public/', import.meta.url);
/** A call's length as the game's voice reports it: its recording and the radio's closing squelch. */
const spoken = (id: string): number => mp3Seconds(new URL(loadSecurityRoomHails().get(id)!.audio as string, PUBLIC)) + 0.16;

const used0 = (d: ReturnType<typeof loadSecurityRoom>): Set<string | undefined> => new Set([...d.prelude.lines, ...d.roll.lines, ...d.midRoll.lines].map((c) => (c as { id?: string }).id));

test('the authored calls: none over the shots or the snap-cut, the radio call over the roll', () => {
  const d = loadSecurityRoom();
  const lines = loadSecurityRoomHails();
  assert.deepEqual(d.prelude.lines, []);
  assert.deepEqual(d.roll.lines, [{ id: 'secroom_heins_02', at: 7, gain: 0.6 }]);
  assert.deepEqual(d.midRoll.lines, [], 'the snap-cut has no call: its squelch comes with the static out');
  for (const c of [...d.prelude.lines, ...d.roll.lines]) {
    assert.equal(lines.get(c.id!)!.speaker, 'chief', c.id);
    assert.equal(lines.get(c.id!)!.channel, 'radio', c.id);
  }
  // The retired lines stay in the chapter, unused (their recordings are kept).
  assert.ok(lines.has('secroom_heins_04') && !used0(d).has('secroom_heins_04'), 'line 04, "...Danny?", is cut');
  assert.ok(lines.has('secroom_heins_03') && !used0(d).has('secroom_heins_03'), 'line 03 is retired');
});

test("the radio call comes over the credits well after the first card, with the black before it, and ends within the roll's opening", () => {
  const d = loadSecurityRoom();
  const [call] = d.roll.lines;
  // The first headline card shows one bar of black after the cut to black; the call comes a good while after (the cut "...Danny?" had 3 s).
  const black = d.prelude.black;
  assert.equal(black, OFFICE_RADIO_BARS.bar, 'one bar of black');
  assert.ok(call!.at - black >= 4, `${call!.at - black} s after the card shows`);
  assert.ok(call!.at + spoken(call!.id!) < 20, "ends well within the roll's opening");
  assert.ok(call!.gain! < 1, 'quieter than her call from the cab');
});

test('the card names the Security Room and its deck, over two bars of the song, after two seconds (a bar) of black', () => {
  const d = loadSecurityRoom();
  assert.equal(d.prelude.card!.title, 'SECURITY ROOM');
  assert.equal(d.prelude.card!.sub, 'UPPER DECK');
  assert.equal(d.prelude.card!.seconds, 2 * OFFICE_RADIO_BARS.bar);
  assert.equal(d.prelude.card!.before, OFFICE_RADIO_BARS.bar, 'one bar of black after the cut, before the card');
  assert.equal(d.prelude.fadeIn, undefined, 'no fade from the platform: the picture cuts');
});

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

test('the station radio lies on the desk beside the hand, in the office and in the hold shot\'s frame', () => {
  const d = loadSecurityRoom();
  const radio = d.dressing.find((p) => p.kit === 'station_radio')!;
  assert.ok(radio, 'a station radio');
  assert.equal(roomAt(d, radio.pos), roomAt(d, d.camera.from), 'in the office');
  assert.ok(Math.abs(radio.pos[1] - 0.825) < 0.05, 'on the desk top');
  const hold = d.prelude.shots[1]!.keys![0]!;
  const toHand = [hold.lookAt[0] - hold.from[0], hold.lookAt[2] - hold.from[2]] as const;
  const toRadio = [radio.pos[0] - hold.from[0], radio.pos[2] - hold.from[2]] as const;
  const angle = Math.acos((toHand[0] * toRadio[0] + toHand[1] * toRadio[1]) / (Math.hypot(...toHand) * Math.hypot(...toRadio)));
  assert.ok(angle < ((hold.fov / 2) * Math.PI) / 180, `inside the hold shot's field of view (${((angle * 180) / Math.PI).toFixed(1)} deg off its axis)`);
});
