import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSlice01 } from './headlessSlice.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { GIVE_WAY } from '../ai/giveWay.ts';
import { SPOT_REACH, type WorldSpot } from './level.ts';

/**
 * ADR-0029 activity spots: kit props emit one per seat, facing the right way; level NPCs claim them.
 * Counts and directions come from the level data (each prop's params and rotation), so a restaged room keeps
 * the rules without the test naming its furniture.
 */
const { level } = loadSlice01();
const data = readLevel('slice01') as LevelData;
const room = (id: string) => data.rooms.find((r) => r.id === id)!;
const commons = room('R02');
const spots = level.spots('R02');

/** The level prop a spot belongs to: its group is `<room>:<prop index>`, the index into the room's props. */
const propOf = (s: Readonly<WorldSpot>) => room(s.room).props![Number(s.group.split(':')[1])]!;
const num = (p: { params?: Record<string, unknown> }, key: string): number | undefined => {
  const v = p.params?.[key];
  return typeof v === 'number' ? v : undefined;
};
/** Facing (yaw 0 faces -Z) in the prop's own frame, and the spot's feet relative to the prop's origin there. */
const local = (s: Readonly<WorldSpot>) => {
  const p = propOf(s);
  const ry = ((p.rot ?? 0) * Math.PI) / 180;
  const fx = -Math.sin(s.yaw);
  const fz = -Math.cos(s.yaw);
  const dx = s.pos.x - p.pos[0];
  const dz = s.pos.z - p.pos[2];
  // Undo the prop's turn about Y (three.js: x' = x cos + z sin, z' = -x sin + z cos).
  const un = (x: number, z: number): [number, number] => [x * Math.cos(ry) - z * Math.sin(ry), x * Math.sin(ry) + z * Math.cos(ry)];
  const [lfx, lfz] = un(fx, fz);
  const [lx, lz] = un(dx, dz);
  return { fx: lfx, fz: lfz, x: lx, z: lz };
};
const groups = (list: readonly Readonly<WorldSpot>[]) => {
  const out = new Map<string, Readonly<WorldSpot>[]>();
  for (const s of list) out.set(s.group, [...(out.get(s.group) ?? []), s]);
  return out;
};

test('the Commons emits one seat per chair, stool and cushion its props ask for, with unique ids', () => {
  const byGroup = groups(spots);
  const props = commons.props ?? [];
  props.forEach((p, i) => {
    const own = byGroup.get(`R02:${i}`) ?? [];
    const kinds = new Set(own.map((s) => s.kind));
    if (p.kit === 'dining_table' && num(p, 'seats') !== undefined) {
      assert.equal(own.filter((s) => s.kind === 'sit_chair').length, num(p, 'seats'), `dining_table #${i} seats`);
    }
    if (p.kit === 'bar_counter' && num(p, 'stools') !== undefined) {
      assert.equal(own.filter((s) => s.kind === 'sit_stool').length, num(p, 'stools'), `bar_counter #${i} stools`);
    }
    if (p.kit === 'sofa') assert.ok(own.length >= 1 && [...kinds].every((k) => k === 'sit_sofa'), `sofa #${i} has cushions`);
  });
  assert.ok(spots.some((s) => s.kind === 'lean_counter'), 'the serving side has a lean spot for the counter');
  assert.ok(level.spots('R14d').some((s) => s.kind === 'lean_counter'), 'boardroom credenza emits a coffee spot');
  const all = level.spots();
  assert.equal(new Set(all.map((s) => s.id)).size, all.length, 'ids are unique across the level');
});

test('the reserved booth takes no spot, so no crew member books it', () => {
  for (const r of data.rooms) {
    (r.props ?? []).forEach((p, i) => {
      if (p.kit !== 'commons_booth') return;
      assert.equal(level.spots(r.id).filter((s) => s.group === `${r.id}:${i}`).length, 0, `${r.id} booth #${i}`);
    });
  }
});

test('a chair faces its table, a stool faces its counter, a sofa row faces one way, all at seat height', () => {
  for (const [group, seats] of groups(spots)) {
    for (const s of seats) {
      const l = local(s);
      if (s.kind === 'sit_chair') {
        // The table's centre is the prop's origin: ahead (a long table's end chairs see it a little to one side).
        const d = Math.hypot(l.x, l.z);
        assert.ok((-l.x * l.fx + -l.z * l.fz) / d > 0.5, `${s.id} (${group}) faces its table`);
        assert.ok(s.seat !== undefined && s.seat > 0.4 && s.seat < 0.6, `${s.id} has a chair-height seat (${s.seat})`);
      } else if (s.kind === 'sit_stool') {
        // The counter runs along the prop's X: a stool faces across it, toward its line.
        assert.ok(Math.abs(l.fx) < 0.05, `${s.id} faces square to its counter`);
        assert.ok(l.z * l.fz < 0, `${s.id} faces its counter, not away from it`);
        assert.ok(s.seat !== undefined && s.seat > 0.7 && s.seat < 0.85, `${s.id} has a stool-height seat (${s.seat})`);
      } else if (s.kind === 'sit_sofa') {
        const first = seats[0]!;
        assert.ok(Math.cos(s.yaw - first.yaw) > 0.99, `${s.id} faces the same way as its sofa`);
        assert.ok(s.seat !== undefined && s.seat > 0.4 && s.seat < 0.6, `${s.id} has a sofa-height seat (${s.seat})`);
      }
    }
  }
});

test('Commons seats have room for a body: inside the room, apart from each other and clear of other tables', () => {
  // Layout cells are [x, z] (or [x, deck, z]); each is 4 m square about its centre.
  const cells = commons.layout!.cells.map((c) => [c[0]! * 4, (c as readonly number[])[c.length - 1]! * 4] as const);
  const inRoom = (x: number, z: number) => cells.some(([cx, cz]) => Math.abs(x - cx) <= 2 && Math.abs(z - cz) <= 2);
  const sits = spots.filter((s) => s.kind.startsWith('sit_'));
  const BODY = 0.25;
  const bad: string[] = [];
  for (const s of sits) {
    for (const [ox, oz] of [[BODY, 0], [-BODY, 0], [0, BODY], [0, -BODY]] as const) {
      if (!inRoom(s.pos.x + ox, s.pos.z + oz)) bad.push(`${s.id} (${s.pos.x.toFixed(2)}, ${s.pos.z.toFixed(2)}) reaches out of the room`);
    }
    for (const o of sits) {
      if (o.id <= s.id) continue;
      const d = Math.hypot(o.pos.x - s.pos.x, o.pos.z - s.pos.z);
      if (d < 2 * BODY) bad.push(`${s.id} and ${o.id} are ${d.toFixed(2)} m apart`);
    }
    (commons.props ?? []).forEach((p, i) => {
      if (p.kit !== 'dining_table' || `R02:${i}` === s.group || p.params?.['round'] !== true) return;
      const r = (num(p, 'width') ?? 1) / 2;
      const d = Math.hypot(p.pos[0] - s.pos.x, p.pos[2] - s.pos.z);
      if (d < r + BODY) bad.push(`${s.id} sits in dining_table #${i} (${d.toFixed(2)} m from its centre)`);
    });
  }
  assert.deepEqual(bad, [], bad.join('\n'));
});

test('no bookable Commons spot lies in a door\'s give-way reach (crew on ambient trips never park in a doorway)', () => {
  // A door's front box on either side: 1.0 m each way along it, GIVE_WAY.doorReach out from it (as slice01.test.ts).
  const SIDE: Record<number, [number, number]> = { 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] };
  const doors = data.doors.filter((d) => d.between.includes('R02'));
  assert.equal(doors.length, 5, 'the Commons keeps its five doors');
  const bad: string[] = [];
  for (const d of doors) {
    const [sx, sz] = SIDE[d.rot ?? 0]!;
    const ex = d.cell[0] * 4 + sx * 2;
    const ez = d.cell[2] * 4 + sz * 2;
    const hx = sx !== 0 ? GIVE_WAY.doorReach : 1.0;
    const hz = sz !== 0 ? GIVE_WAY.doorReach : 1.0;
    for (const s of spots) if (Math.abs(s.pos.x - ex) < hx && Math.abs(s.pos.z - ez) < hz) bad.push(`${s.id} (${s.kind}) in front of ${d.id}`);
  }
  assert.deepEqual(bad, [], bad.join('\n'));
});

test('every level NPC that asks for a seat gets its own, within reach of where it was placed', () => {
  const placed = new Map(data.rooms.flatMap((r) => (r.npcs ?? []).map((n) => [n.id, { room: r.id, n }] as const)));
  const seated = level.npcSpawns().filter((n) => placed.get(n.id)?.n.spot?.startsWith('sit_'));
  for (const n of seated) assert.ok(n.spot, `${n.id} got a spot`);
  const taken = seated.map((n) => n.spot);
  assert.equal(new Set(taken).size, taken.length, 'no two NPCs share a seat');
  const all = level.spots();
  for (const n of seated) {
    const { room: r, n: raw } = placed.get(n.id)!;
    const s = all.find((x) => x.id === n.spot)!;
    assert.equal(s.room, r, `${n.id} sits in its own room`);
    assert.equal(s.kind, raw.spot, `${n.id} got the kind it asked for`);
    assert.equal(s.taken, n.id);
    assert.ok(Math.hypot(s.pos.x - n.pos.x, s.pos.z - n.pos.z) < 1e-6, `${n.id} sits on it`);
    if (Array.isArray(raw.at)) {
      const [x, , z] = raw.at as [number, number, number];
      assert.ok(Math.hypot(s.pos.x - x, s.pos.z - z) <= SPOT_REACH, `${n.id} is within reach of its "at"`);
    }
  }
  // Only claimed seats are taken; no seat is held by someone not seated there.
  const owners = new Set(seated.map((n) => n.id));
  for (const s of all) if (s.taken) assert.ok(owners.has(s.taken), `${s.id} held by ${s.taken}`);
});

test('conversations in the Commons have at least two people', () => {
  const groups = new Map<string, string[]>();
  for (const n of level.npcSpawns()) if (n.chat) groups.set(n.chat, [...(groups.get(n.chat) ?? []), n.id]);
  assert.ok(groups.size >= 3);
  for (const [id, members] of groups) assert.ok(members.length >= 2, `${id}: ${members.join(', ')}`);
});
