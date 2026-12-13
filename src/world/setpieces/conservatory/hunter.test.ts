import assert from 'node:assert/strict';
import test from 'node:test';
import type { P3 } from '../../../ai/nav.ts';
import { HUNT, Hunter, cutShort, leniency, startPoint, type HunterDeps, type HuntVoice, type LoopPoint } from './hunter.ts';
import { StalkerMover } from './stalkerMover.ts';

// ep03-conservatory-blackout D5-D8 and ep03-rootworks-to-relay D3-D4: the Stalker's rules, on the mover's stand-in (no
// model) over open floor.

const P = (x: number, z: number): P3 => ({ x, y: 0, z });
const LOOP: LoopPoint[] = [
  { anchor: 'a', listen: 4, pos: P(0, 0) },
  { anchor: 'b', listen: 0, pos: P(10, 0) },
  { anchor: 'c', listen: 3, pos: P(10, 10) },
  { anchor: 'd', listen: 0, pos: P(0, 10) },
];
const DT = 1 / 30;

function rig(player: P3 | null = null, deps: Partial<Pick<HunterDeps, 'plan' | 'direct' | 'contact'>> = {}, loop: readonly LoopPoint[] = LOOP) {
  const body = new StalkerMover(() => null);
  const voices: HuntVoice[] = [];
  const hunter = new Hunter({ body, plan: (_from, to) => [{ ...to }], direct: () => true, ...deps, voice: (v) => voices.push(v) });
  hunter.begin(loop, player);
  let t = 0;
  /** Run until `until`, or for `seconds`; true when the player was caught. */
  const run = (seconds: number, at: P3 | null = player, opts: { until?: () => boolean } = {}): boolean => {
    const end = t + seconds;
    while (t < end - 1e-9) {
      t += DT;
      body.update(DT);
      if (hunter.update(DT, at)) return true;
      if (opts.until?.()) return false;
    }
    return false;
  };
  return { body, hunter, voices, run, now: () => t };
}

test('it walks its loop in order and stands at each listening stop for its time', () => {
  const { hunter, body, run } = rig();
  assert.equal(hunter.mode, 'listen');
  run(3.8);
  assert.ok(Math.hypot(body.pos.x, body.pos.z) < 0.01, 'still listening');
  run(1);
  assert.equal(hunter.mode, 'patrol');
  run(60, null, { until: () => hunter.mode === 'listen' });
  assert.ok(Math.hypot(body.pos.x - 10, body.pos.z - 10) < 0.2, 'through b without stopping, to c');
});

test('one noise never makes it charge: it warns, looks, and goes back to the nearest point of its loop', () => {
  const { hunter, body, voices, run } = rig();
  run(1);
  hunter.hear(P(0, 8));
  assert.equal(hunter.mode, 'warn');
  hunter.hear(P(0, 8.3)); // the same stumble
  assert.equal(hunter.mode, 'warn', 'noises within the grace are one mistake');
  const seen = new Set<string>();
  run(60, null, { until: () => (seen.add(hunter.mode), hunter.mode === 'patrol') });
  assert.deepEqual([...seen], ['warn', 'approach', 'search', 'patrol']);
  assert.ok(!voices.includes('charge'));
  const reached = (): boolean => Math.hypot(body.pos.x, body.pos.z - 10) < 0.2;
  run(8, null, { until: reached });
  assert.ok(reached(), 'the nearest loop point, d');
});

test('a player who freezes after one noise is never touched, however near it was', () => {
  for (const spot of [P(0, 1), P(0, 2), P(0, 5), P(3, 7)]) {
    const { hunter, run } = rig();
    run(1);
    hunter.hear(spot);
    assert.equal(run(HUNT.warnSeconds - 0.1, spot), false, 'it does not catch while it warns');
    if (Math.hypot(spot.x, spot.z) < HUNT.catchRadius) continue;
    const caught = run(30, spot, { until: () => hunter.mode === 'patrol' });
    assert.equal(caught, false, `caught a still player at ${spot.x},${spot.z}`);
  }
});

test('a second noise makes it charge to it, and touching the player then kills', () => {
  const { hunter, run, voices } = rig();
  run(1);
  hunter.hear(P(0, 12));
  run(HUNT.warnGrace + 0.2, P(0, 12));
  hunter.hear(P(2, 12));
  assert.equal(hunter.mode, 'charge');
  assert.equal(run(6, P(2, 12)), true);
  assert.deepEqual(voices.slice(-2), ['charge', 'catch']);

  // Just after the warning counts too, while it looks for the first.
  const b = rig();
  b.run(1);
  b.hunter.hear(P(0, 12));
  b.run(HUNT.warnSeconds + 0.5);
  assert.equal(b.hunter.mode, 'approach');
  b.hunter.hear(P(0, 12));
  assert.equal(b.hunter.mode, 'charge');
});

test('the open vessel draws it after a short turn, and it stays there until the breaker', () => {
  const { hunter, run, body } = rig();
  body.place(P(0, 0), 0);
  hunter.lureToTank(P(0, 20), P(0, 21));
  assert.equal(hunter.mode, 'lured');
  run(HUNT.lureTurn - 0.1);
  assert.ok(Math.hypot(body.pos.x, body.pos.z) < 0.01, 'it turns to the hiss before it goes');
  run(40, null, { until: () => hunter.atTank });
  assert.ok(hunter.atTank);
  run(120);
  assert.ok(hunter.atTank, 'until the breaker is thrown');
});

test('on its way to the vessel it still hears: a noise turns it off, and afterwards it goes back to the vessel', () => {
  const { hunter, run } = rig();
  hunter.lureToTank(P(0, 20), P(0, 21));
  assert.equal(hunter.hearing, 1, 'no deafness on the way');
  run(HUNT.lureTurn + 1);
  hunter.hear(P(6, 6));
  assert.equal(hunter.mode, 'warn');
  assert.equal(hunter.luredToTank, false, 'away from the vessel: the breaker would not finish it');
  run(60, null, { until: () => hunter.atTank });
  assert.ok(hunter.atTank, 'without opening the valve again');
});

test('after losing a distraction the open valve draws it back before a normal search would end', () => {
  for (const chase of [false, true]) {
    const { hunter, run } = rig();
    hunter.lureToTank(P(0, 20), P(0, 21));
    run(HUNT.lureTurn + 1);
    hunter.hear(P(6, 6));
    if (chase) {
      run(HUNT.warnGrace + DT);
      hunter.hear(P(7, 6));
      assert.equal(hunter.mode, 'charge');
    }
    run(15, null, { until: () => hunter.mode === 'search' });
    assert.equal(hunter.mode, 'search');
    assert.ok(!hunter.luredToTank);
    run((chase ? HUNT.chargeSearchSeconds : HUNT.searchSeconds) - DT);
    assert.ok(hunter.luredToTank);
  }
});

test('near the vessel or on the way, touching the player kills anywhere, but never through something solid', () => {
  const beside = (b: StalkerMover): P3 => ({ x: b.pos.x + 1, y: b.pos.y, z: b.pos.z });
  const open = rig();
  open.hunter.lureToTank(P(0, 20), P(0, 21));
  open.run(HUNT.lureTurn + 1);
  assert.equal(open.run(DT, beside(open.body)), true, 'off any pad, on its way');

  const steel = rig(null, { contact: () => false });
  steel.hunter.lureToTank(P(0, 20), P(0, 21));
  steel.run(40, null, { until: () => steel.hunter.atTank });
  assert.equal(steel.run(3, beside(steel.body)), false, 'a panel between them');
  assert.equal(steel.hunter.hearing, HUNT.tankHearing, 'tearing at the vessel it hears less well');
});

test('opening the valve again changes nothing, and a restart forgets the vessel', () => {
  const { hunter, run, body } = rig();
  body.place(P(0, 0), 0);
  hunter.lureToTank(P(0, 20), P(0, 21));
  run(HUNT.lureTurn + 1);
  const at = { ...body.pos };
  hunter.lureToTank(P(0, 20), P(0, 21));
  run(0.5);
  assert.ok(body.pos.z > at.z, 'still on its way, no second turn');
  hunter.begin(LOOP, null);
  assert.equal(hunter.luredToTank, false);
  run(5);
  assert.equal(hunter.luredToTank, false, 'a fresh creature has no vessel to go back to');
});

test('at the tank one noise is a warning; a second breaks it off to charge, and then it goes back to the tank', () => {
  const { hunter, run, voices } = rig();
  hunter.lureToTank(P(0, 20), P(0, 21));
  run(40, null, { until: () => hunter.atTank });
  hunter.hear(P(8, 20));
  run(HUNT.tankAlertSeconds + 0.2);
  assert.equal(hunter.mode, 'attack', 'nothing more: back to tearing at it');
  hunter.hear(P(8, 20));
  run(HUNT.warnGrace + 0.1);
  hunter.hear(P(8, 21));
  assert.equal(hunter.mode, 'charge');
  assert.equal(voices.at(-1), 'charge');
  assert.equal(hunter.atTank, false, 'off the tank: the breaker would trip now');
  run(60, null, { until: () => hunter.atTank });
  assert.ok(hunter.atTank, 'the hiss calls it back: the breaker can still be thrown');
});

test('a fresh mistake while its warning still holds gets no second warning: a short snap, then a lethal charge', () => {
  const { hunter, run, voices } = rig();
  run(1);
  hunter.hear(P(0, 12));
  run(60, null, { until: () => hunter.mode === 'patrol' });
  assert.equal(hunter.warningsLeft, 0);
  const at = P(4, 12);
  hunter.hear(at);
  assert.equal(hunter.mode, 'warn');
  assert.equal(run(HUNT.snapSeconds - 0.05, at), false, 'never catches while it snaps round');
  run(0.1, null);
  assert.equal(hunter.mode, 'charge');
  assert.ok(voices.includes('charge'));
  assert.equal(run(10, at), true, 'a player still there is caught');
});

test('Story gives two warnings, and a warning is forgotten after its time', () => {
  const story = rig();
  story.hunter.setLeniency(0.6);
  story.run(1);
  story.hunter.hear(P(0, 12));
  story.run(60, null, { until: () => story.hunter.mode === 'patrol' });
  story.hunter.hear(P(4, 12));
  story.run(HUNT.snapSeconds + 0.2, null);
  assert.equal(story.hunter.mode, 'warn', 'Story: a second warning, not a charge');

  const standard = rig();
  standard.run(1);
  standard.hunter.hear(P(0, 12));
  standard.run(60, null, { until: () => standard.hunter.mode === 'patrol' });
  standard.run(leniency(1).strikeSeconds);
  assert.equal(standard.hunter.warningsLeft, 1, 'forgiven with time');
});

test('it goes back once for a second look at a place it heard the player, and a frozen player there is a near miss', () => {
  const { hunter, body, run } = rig();
  run(1);
  const spot = P(5, 4);
  hunter.hear(spot);
  run(60, null, { until: () => hunter.mode === 'patrol' });
  let nearest = Infinity;
  const caught = run(120, spot, { until: () => (nearest = Math.min(nearest, Math.hypot(body.pos.x - spot.x, body.pos.z - spot.z)), hunter.mode === 'revisit') });
  assert.equal(caught, false);
  assert.equal(hunter.mode, 'revisit');
  const again = run(30, spot, { until: () => ((nearest = Math.min(nearest, Math.hypot(body.pos.x - spot.x, body.pos.z - spot.z))), hunter.mode === 'patrol') });
  assert.equal(again, false, 'never caught standing still');
  assert.ok(nearest > HUNT.catchRadius && nearest < HUNT.searchShort, `it came ${nearest.toFixed(2)} m near`);
  const modes = new Set<string>();
  run(120, null, { until: () => (modes.add(hunter.mode), false) });
  assert.ok(!modes.has('revisit'), 'once only');
});

test('a noise where it heard the player before draws it nearer than a first one, still out of reach', () => {
  const { hunter, body, run } = rig();
  run(1);
  hunter.hear(P(0, 12));
  run(60, null, { until: () => hunter.mode === 'patrol' });
  hunter.setLeniency(0.6); // a warning to spare, so it looks rather than charges
  body.place(P(0, 0), 0);
  const spot = P(1, 12);
  hunter.hear(spot);
  run(30, spot, { until: () => hunter.mode === 'search' });
  const d = Math.hypot(body.pos.x - spot.x, body.pos.z - spot.z);
  assert.ok(d < HUNT.searchShort - 0.5 && d > HUNT.catchRadius, `stopped ${d.toFixed(2)} m short`);
});

test('the blackout draws it to the console no sooner than its time, and it never steps over a player standing there', () => {
  const { hunter, body, run, now, voices } = rig();
  const consoleAt = P(-6, 0);
  const player = P(-5, 0.5);
  hunter.hearMachine(consoleAt);
  assert.equal(hunter.mode, 'investigate');
  assert.equal(voices.at(-1), 'growl');
  const from = now();
  let near = Infinity;
  let arrived = Infinity;
  const caught = run(40, player, {
    until: () => {
      const d = Math.hypot(body.pos.x - consoleAt.x, body.pos.z - consoleAt.z);
      if (d <= HUNT.machineShort + 0.2 && arrived === Infinity) arrived = now() - from;
      near = Math.min(near, Math.hypot(body.pos.x - player.x, body.pos.z - player.z));
      return hunter.mode === 'patrol';
    },
  });
  assert.equal(caught, false);
  assert.ok(arrived >= HUNT.machineSeconds - 0.2, `there after ${arrived.toFixed(2)} s`);
  assert.ok(near > HUNT.catchRadius, `${near.toFixed(2)} m from him`);
  assert.equal(hunter.mode, 'patrol', 'back to its loop');
});

test('a charge only follows noises for a while, so a player who keeps moving can break away', () => {
  const { hunter, body, run } = rig();
  run(1);
  hunter.hear(P(0, 45));
  run(HUNT.warnGrace + 0.1);
  hunter.hear(P(0, 45));
  assert.equal(hunter.mode, 'charge');
  run(HUNT.chargeLimit + 0.1);
  assert.equal(hunter.mode, 'charge', 'still running');
  hunter.hear(P(20, 45));
  run(30, null, { until: () => hunter.mode === 'search' });
  assert.equal(hunter.mode, 'search');
  // It ran out to the last noise heard in time, not the late one.
  assert.ok(Math.hypot(body.pos.x, body.pos.z - 45) < 1, `${body.pos.x.toFixed(1)}, ${body.pos.z.toFixed(1)}`);
});

test('a restart forgets what it learned', () => {
  const { hunter, run } = rig();
  run(1);
  hunter.hear(P(0, 12));
  run(60, null, { until: () => hunter.mode === 'patrol' });
  hunter.begin(LOOP, null);
  assert.equal(hunter.warningsLeft, 1);
  hunter.hear(P(0, 12));
  run(HUNT.warnSeconds - 0.1);
  assert.equal(hunter.mode, 'warn', 'a full warning again');
});

test('the pumps send it down their route, a noise breaks it off, and a route that came mid-chase waits its turn', () => {
  const down: P3[] = [{ x: 0, y: 0, z: -6 }, { x: 0, y: -3, z: -10 }, { x: 6, y: -3, z: -10 }];
  const { hunter, run, body } = rig();
  hunter.followRoute(down);
  assert.equal(hunter.mode, 'route');
  assert.equal(hunter.hunting, false);
  run(60, null, { until: () => hunter.mode !== 'route' });
  assert.ok(Math.hypot(body.pos.x - 6, body.pos.z + 10) < 0.2 && Math.abs(body.pos.y + 3) < 0.01, 'down at the end of the route');

  const broken = rig();
  broken.hunter.followRoute(down);
  broken.run(2);
  broken.hunter.hear(P(0, -2));
  assert.equal(broken.hunter.mode, 'warn', 'a real noise interrupts it');

  broken.run(45, null, { until: () => broken.hunter.mode === 'route' });
  assert.equal(broken.hunter.mode, 'route', 'the interruption cannot strand it above the pumps');
  broken.run(20, null, { until: () => broken.hunter.mode !== 'route' });
  assert.ok(Math.abs(broken.body.pos.y + 3) < 0.01, 'it rejoins downstairs');

  const busy = rig();
  busy.run(1);
  busy.hunter.hear(P(0, 12));
  busy.run(HUNT.warnGrace + 0.2);
  busy.hunter.hear(P(0, 12));
  busy.hunter.followRoute(down);
  assert.equal(busy.hunter.mode, 'charge', 'the player comes first');
  busy.run(60, null, { until: () => busy.hunter.mode === 'route' });
  assert.equal(busy.hunter.mode, 'route', 'then the pumps');
});

test('a noise under the filters: it stoops at the reachable side and listens, never touches the still player, then leaves', () => {
  const at = P(5, 3);
  const face = { x: 5, y: 0.5, z: 4.2 };
  const crouched = P(5.3, 4.3); // in the gap, within its reach of `at`, with the opening clear
  const { hunter, run, body, voices } = rig();
  run(1);
  hunter.investigateFilter(at, face);
  assert.equal(hunter.mode, 'filter');
  assert.equal(voices.at(-1), 'growl');
  let nearest = Infinity;
  let stooped = false;
  const caught = run(40, crouched, {
    until: () => {
      nearest = Math.min(nearest, Math.hypot(body.pos.x - at.x, body.pos.z - at.z));
      stooped ||= hunter.mode === 'filter' && voices.at(-1) === 'sniff';
      return hunter.mode === 'patrol';
    },
  });
  assert.equal(caught, false);
  assert.ok(stooped, 'it listened at the gap');
  assert.ok(nearest < 0.5, `it came to the opening (${nearest.toFixed(2)} m)`);
  assert.equal(hunter.mode, 'patrol', 'and walked away');
  assert.equal(run(20, crouched), false, 'past him, out of the gap');
  assert.equal(hunter.warningsLeft, 0, 'that was its warning');
});

test('a filter noise with no way to the opening is listened for from where it stands', () => {
  const { hunter, run, body } = rig(null, { plan: (_from, to) => (to.z > 7 ? null : [{ ...to }]) });
  run(1);
  const from = { ...body.pos };
  hunter.investigateFilter(P(0, 8), P(0, 9.2));
  run(HUNT.filterTurn + 1);
  // Two turns on its feet (to the noise, then into the stoop), no walk.
  assert.ok(Math.hypot(body.pos.x - from.x, body.pos.z - from.z) < 1, 'it does not walk off the mesh');
});

test('a charge at a noise it cannot reach stops and searches where it is, not at the noise', () => {
  const blocked = P(0, 30);
  const { hunter, run, body } = rig(null, { plan: (_from, to) => (to.z === blocked.z ? null : [{ ...to }]) });
  run(1);
  hunter.hear(P(0, 12));
  run(HUNT.warnGrace + 0.2);
  hunter.hear(blocked);
  assert.equal(hunter.mode, 'charge');
  run(HUNT.chargeSearchSeconds);
  assert.ok(Math.hypot(body.pos.x - blocked.x, body.pos.z - blocked.z) > 10);
});

test('a deck apart is another place: no catch through the slab, and no memory shared across it', () => {
  const { hunter, run, body } = rig();
  run(1);
  hunter.hear(P(0, 12));
  run(HUNT.warnGrace + 0.2);
  hunter.hear(P(0, 12));
  for (let i = 0; i < 30; i++) assert.equal(run(DT, { x: body.pos.x, y: -3.2, z: body.pos.z }), false, 'directly under it');

  // A noise under a place it learned is a first noise there: it stops the usual distance short.
  const story = rig();
  story.hunter.setLeniency(0.6);
  story.run(1);
  story.hunter.hear(P(0, 12));
  story.run(60, null, { until: () => story.hunter.mode === 'patrol' });
  story.body.place(P(0, 0), 0);
  const under = { x: 1, y: -3.2, z: 12 };
  story.hunter.hear(under);
  story.run(30, null, { until: () => story.hunter.mode === 'search' });
  const d = Math.hypot(story.body.pos.x - under.x, story.body.pos.z - under.z);
  assert.ok(d > HUNT.searchShort - 0.5, `stopped ${d.toFixed(2)} m short`);
});

test('after a diversion it rejoins by the nearest loop point it can walk to', () => {
  const walled = P(0, 10); // d: the nearest, but cut off
  const { hunter, run, body } = rig(null, { plan: (_from, to) => (to.x === walled.x && to.z === walled.z ? null : [{ ...to }]) });
  body.place(P(1, 12), 0);
  hunter.join(LOOP);
  assert.equal(hunter.mode, 'patrol');
  run(30, null, { until: () => hunter.mode === 'listen' });
  assert.ok(Math.hypot(body.pos.x - 10, body.pos.z - 10) < 0.2, 'c, the nearest it can reach');
});

test('it never finds a silent player: walking its loop and its route, a still player off its path is never touched', () => {
  const { hunter, run } = rig();
  const still = P(5, 5);
  hunter.followRoute([P(-3, 0), P(-3, 10)]);
  assert.equal(run(200, still), false);
  assert.equal(hunter.mode === 'patrol' || hunter.mode === 'listen', true, 'back on its loop, never after him');
});

test('a restart puts it at a listening stop at least 12 m from the player', () => {
  const far: LoopPoint[] = [...LOOP, { anchor: 'e', listen: 3, pos: P(30, 0) }, { anchor: 'f', listen: 0, pos: P(40, 0) }];
  assert.equal(far[startPoint(far, P(0, 0))]!.anchor, 'e', 'a place to listen over a farther one it only passes');
  assert.equal(LOOP[startPoint(LOOP, null)]!.anchor, 'a');
  const crossing = [...far, { anchor: 'path', listen: 1, crossing: true, pos: P(HUNT.startGap + 1, 0) }];
  assert.equal(crossing[startPoint(crossing, P(0, 0))]!.anchor, 'path');
  assert.equal(crossing[startPoint(crossing, P(2, 0))]!.anchor, 'e', 'a contested route cannot override restart clearance');
});

test('cutShort ends a way the given distance before its end', () => {
  const out = cutShort(P(0, 0), [P(10, 0), P(10, 5)], 7);
  assert.deepEqual(out, [P(8, 0)]);
  assert.deepEqual(cutShort(P(0, 0), [P(2, 0)], 5), [P(0, 0)]);
});
