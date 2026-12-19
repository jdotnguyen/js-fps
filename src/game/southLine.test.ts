import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validate } from '../core/validate.ts';
import { contentFile } from '../data/contentFolders.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator, roomContains, type DoorData } from '../data/types/level.ts';
import { KitRegistry } from '../world/registry.ts';
import { available, beforeRoom, complete, nextAction, optionalRooms, stationDoor, stationFlag, stations, type SouthFlags } from './southLine.ts';

const level = validate(levelValidator(new KitRegistry({ glb: {} }).ids()), readLevel('south_line'), 'south_line');
const order = Object.keys(stations);
const required = order.filter(id => !optionalRooms.has(id));
const optional = order.filter(id => optionalRooms.has(id));

type DoorState = (door: DoorData) => DoorData['state'];
/** A restore or jump (wireSouthLine `restore`): a script door stays locked while the room it leaves has an action left. */
const restored = (flags: SouthFlags): DoorState => door => stationDoor(flags, door);

/** The rooms the player can walk to from `from` through doors in `state`, in station order. */
function reachable(state: DoorState, from: string): string[] {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) {
    const here = queue.shift()!;
    for (const door of level.doors) {
      const s = state(door);
      if (!door.between.includes(here) || door.access || (s !== 'open' && s !== 'closed')) continue;
      const there = door.between[0] === here ? door.between[1] : door.between[0];
      if (!seen.has(there)) {
        seen.add(there);
        queue.push(there);
      }
    }
  }
  return order.filter(id => seen.has(id));
}

/** The index of the first required station with an action left: nothing past it may be used. */
const gateIndex = (flags: SouthFlags) => order.findIndex(id => !optionalRooms.has(id) && nextAction(flags, id));

/**
 * Plays the route in order: entering each room, using the optional rooms in `use`, and opening a finished station's
 * door as play does. At every room a restore from that point must leave the same rooms open as play did.
 */
function walk(use: ReadonlySet<string>, lost: boolean) {
  const label = ([...use].join('+') || 'no optional') + (lost ? ', Shepherd lost' : ', Shepherd alive');
  const flags: SouthFlags = {};
  const opened = new Set<string>();
  const played: DoorState = door => (opened.has(door.id) ? 'open' : door.state);
  for (const room of order) {
    assert.ok(reachable(played, level.playerStart.room).includes(room), `${label}: ${room} can be entered`);
    assert.deepEqual(reachable(restored(flags), room), reachable(played, room), `${label}: a restore in ${room} matches play`);
    assert.ok(available(flags, room), `${label}: ${room}`);
    if (optionalRooms.has(room) && !use.has(room)) continue;
    for (const action of stations[room]!) {
      if (action.key === 'shepherd') flags.sl_shepherd_lost = lost;
      assert.ok(complete(flags, room, action.key), `${label}: ${room} ${action.key}`);
    }
    const gate = level.doors.find(d => d.between[0] === room);
    if (gate && !optionalRooms.has(room)) opened.add(gate.id);
  }
  assert.deepEqual(reachable(played, level.playerStart.room), order, label);
  assert.deepEqual(reachable(restored(flags), level.playerStart.room), order, label);
  return flags;
}

test('every station has a usable room, a view and a door to the next station', () => {
  assert.deepEqual(level.rooms.map(r => r.id), Object.keys(stations));
  for (const [i, room] of level.rooms.entries()) {
    const next = level.rooms[i + 1];
    if (next) {
      const door = level.doors.find(d => d.between[0] === room.id && d.between[1] === next.id);
      assert.ok(door, room.id);
      assert.equal(door.state === 'locked', !optionalRooms.has(room.id), room.id);
    }
    for (const kind of ['view', 'control']) {
      const anchor = room.anchors?.find(a => a.id === 'sl_' + kind + '_' + room.id);
      assert.ok(anchor, room.id);
      assert.ok(roomContains(room, anchor.pos), anchor.id);
    }
  }
});

test('a direct start has the same state as walking the required route', () => {
  const flags: SouthFlags = {};
  for (const [room, list] of Object.entries(stations)) {
    assert.deepEqual(beforeRoom(room), flags);
    assert.ok(available(flags, room));
    if (optionalRooms.has(room)) continue;
    for (const action of list) {
      assert.equal(nextAction(flags, room), action);
      assert.ok(complete(flags, room, action.key));
      assert.ok(!complete(flags, room, action.key));
    }
  }
  assert.ok(flags.sl_jay && flags.sl_mina && flags.sl_done_docking);
});

test('the two encounters converge and the transfer and docking controls cannot be reversed', () => {
  for (const lost of [false, true]) {
    const flags = beforeRoom('K12B');
    flags.sl_shepherd_lost = lost;
    assert.ok(complete(flags, 'K12B', 'shepherd'));
    assert.equal(flags.sl_survived, !lost);
    assert.ok(complete(flags, 'K13', 'transferlog'));
    assert.ok(!complete(flags, 'K14', 'sea'));
    for (const key of ['breach', 'booth', 'condition', 'batch', 'sea']) {
      assert.ok(!complete(flags, 'K15', 'docking'));
      assert.ok(complete(flags, 'K14', key));
    }
    assert.ok(complete(flags, 'K15', 'docking'));
  }
});

test('station keys are unique, so each action has its own flag', () => {
  const keys = Object.values(stations).flat().map(a => a.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('each required station leaves by one script-locked gate, and an optional room never holds one', () => {
  for (const room of order) {
    const out = level.doors.filter(d => d.between[0] === room);
    assert.ok(out.length <= 1, `${room}: a finished station opens the first door it leaves by`);
    for (const door of out) {
      if (optionalRooms.has(room)) assert.notEqual(door.state, 'locked', door.id);
      else assert.equal(door.unlockBy, 'script', door.id);
    }
  }
});

test('a jump to any station opens the route back to the start and on to the next gate, and no further', () => {
  for (const room of order) {
    const flags = beforeRoom(room);
    const open = reachable(restored(flags), room);
    assert.deepEqual(open, order.filter(id => available(flags, id)), room);
    assert.ok(open.includes(level.playerStart.room), room);
  }
  const start = level.rooms.find(r => r.id === level.playerStart.room);
  assert.ok(start && roomContains(start, level.playerStart.pos));
  assert.deepEqual(reachable(restored({}), level.playerStart.room), order.filter(id => available({}, id)));
});

test('skipping or using each optional room gives a complete route with the same required progress, in both outcomes', () => {
  const optionalKeys = new Set(optional.flatMap(id => stations[id]!.map(a => stationFlag(a.key))));
  const progress = (flags: SouthFlags) =>
    Object.fromEntries(Object.entries(flags).filter(([k]) => !optionalKeys.has(k) && k !== 'sl_survived' && k !== 'sl_shepherd_lost'));
  const base = progress(walk(new Set(), false));
  for (let mask = 0; mask < 1 << optional.length; mask++) {
    const use = new Set(optional.filter((_, i) => (mask >> i) & 1));
    for (const lost of [false, true]) {
      const flags = walk(use, lost);
      assert.deepEqual(progress(flags), base);
      assert.equal(flags.sl_survived, !lost);
      for (const id of optional) {
        for (const action of stations[id]!) assert.equal(!!flags[stationFlag(action.key)], use.has(id), action.key);
      }
    }
  }
});

test('an action out of order is refused and changes nothing', () => {
  const refuse = (flags: SouthFlags, room: string, key: string, why: string) => {
    const before = { ...flags };
    assert.ok(!complete(flags, room, key), why);
    assert.deepEqual(flags, before, why);
  };
  for (const at of order) {
    const flags = beforeRoom(at);
    const gate = gateIndex(flags);
    for (const [i, room] of order.entries()) {
      const next = nextAction(flags, room);
      for (const action of stations[room]!) {
        if (i > gate) refuse(flags, room, action.key, `${room} ${action.key} before the gate in ${order[gate]} (jump ${at})`);
        else if (action !== next) refuse(flags, room, action.key, `${room} ${action.key} out of turn (jump ${at})`);
      }
    }
    refuse(flags, at, 'no_such_action', at);
    refuse(flags, 'no_such_room', stations[at]![0]!.key, at);
  }
});

test('checkpoints are unique, one to a room, and inside the station room they name', () => {
  const ids = level.checkpoints.map(c => c.id);
  assert.equal(new Set(ids).size, ids.length);
  const rooms = level.checkpoints.map(c => c.room);
  assert.equal(new Set(rooms).size, rooms.length, 'entering a room takes only its first checkpoint');
  for (const cp of level.checkpoints) {
    assert.ok(Object.hasOwn(stations, cp.room), cp.id);
    const room = level.rooms.find(r => r.id === cp.room);
    assert.ok(room && roomContains(room, cp.pos), cp.id);
  }
});

test('every act flag is set by the required route, in the order the acts run', () => {
  const actFlags = (level.acts ?? []).flatMap(a => (a.flag ? [a.flag] : []));
  const flags: SouthFlags = {};
  const seen: string[] = [];
  for (const room of required) {
    for (const action of stations[room]!) {
      assert.ok(complete(flags, room, action.key), action.key);
      for (const flag of actFlags) if (flags[flag] && !seen.includes(flag)) seen.push(flag);
    }
  }
  assert.deepEqual(seen, actFlags);
});

test('every scene a station plays has its opening line', () => {
  const chapter = JSON.parse(readFileSync(contentFile('dialogue', 'south_line.json'), 'utf8')) as { lines: { id: string }[] };
  const lines = new Set(chapter.lines.map(l => l.id));
  for (const [room, list] of Object.entries(stations)) {
    for (const action of list) {
      for (const group of action.groups) assert.ok(lines.has(`sl_${group}_01`), `${room} ${action.key}: sl_${group}_01`);
    }
  }
});

test('the archive, intercom and Tokyo replay the original takes, including the unaltered distress call', () => {
  const chapter = JSON.parse(readFileSync(contentFile('dialogue', 'south_line.json'), 'utf8')) as {
    lines: { id: string; speaker: string; text: string; audio: string | null }[];
  };
  const lines = new Map(chapter.lines.map(l => [l.id, l]));
  assert.equal(lines.get('sl_call12_02')?.audio, 'assets/vo/cold_halcyon_04.mp3');
  for (const [original, replay] of [
    ['sl_opening_05', 'sl_speaker_03'], ['sl_opening_05', 'sl_tokyo_05'],
    ['sl_opening_07', 'sl_tokyo_07'], ['sl_call19_07', 'sl_breath_05'],
  ] as const) {
    const take = lines.get(original)!;
    const copy = lines.get(replay)!;
    assert.ok(take.audio, original);
    assert.equal(copy.audio, take.audio, replay);
    assert.equal(copy.text, take.text, replay);
    assert.equal(copy.speaker, take.speaker, replay);
  }
});
