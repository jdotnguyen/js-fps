import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { P3 } from '../../ai/nav.ts';
import { EventBus } from '../../core/events.ts';
import { ArmFight, CIRCLE, DOOR_TO_BLADE, DRIVE_OFFS, LINE_DIST, LINE_GAP, LINES, PLANT_DOORS, POOL, WASHROOM, inCorridors, inPlantRoom, priyaArmFight } from './priyaArmFight.ts';
import type { SetPieceEnemy, SetPieceLevel } from './types.ts';

// ep04-priya-arm-fight D4, D5. Priya is a stand-in that walks straight to her errands and, hunting, runs at the player
// and strikes after the 0.58 s wind-up; the rules under test are the fight's, not her navigation.

const DT = 1 / 30;
const WINDUP = 0.58;

test('room visits suppress the prototype even across a restart and release it for a normal session', () => {
  const r = rig();
  r.events.emit('upper:visit', { active: true });
  r.run(4);
  r.events.emit('game:restarted', { checkpoint: null });
  r.run(6);
  assert.equal(r.fight.enemy, null);
  assert.deepEqual(r.said, []);
  r.events.emit('upper:visit', { active: false });
  r.run(3);
  assert.ok(r.fight.enemy);
  assert.equal(r.said.length, 1);
});

class FakePriya implements SetPieceEnemy {
  readonly id = 'armfight_priya';
  alive = true;
  pos: P3;
  goal: P3 | null = null;
  speed = 0;
  hunting = false;
  windup = -1;
  removed = false;
  private readonly t: Rig;
  constructor(at: P3, t: Rig) {
    this.pos = { ...at };
    this.t = t;
  }
  feet(): P3 {
    return { ...this.pos };
  }
  head(): P3 {
    return { x: this.pos.x, y: this.pos.y + 1.6, z: this.pos.z };
  }
  attacking(): boolean {
    return this.windup >= 0;
  }
  errand(goal: P3 | null, speed = 1.4): void {
    this.goal = goal ? { ...goal } : null;
    this.speed = speed;
    if (goal) {
      this.hunting = false;
      this.windup = -1;
    }
  }
  hunt(): void {
    this.hunting = true;
  }
  remove(): void {
    this.removed = true;
    this.alive = false;
  }
  step(dt: number): void {
    const to = this.hunting ? this.t.player : this.goal;
    if (!to) return;
    const dx = to.x - this.pos.x;
    const dz = to.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (this.hunting && d <= 1.9) {
      if (this.windup < 0) this.windup = 0;
      this.windup += dt;
      if (this.windup >= WINDUP) {
        this.windup = -1;
        this.t.blows.push(this.t.time);
        this.t.events.emit('enemy:attack', { id: this.id, target: 'player', kind: 'swipe', amount: 35 });
      }
      return;
    }
    const v = this.hunting ? 4 : this.speed;
    const step = Math.min(d, v * dt);
    if (d > 1e-6) {
      this.pos.x += (dx / d) * step;
      this.pos.z += (dz / d) * step;
    }
  }
}

interface Rig {
  fight: ArmFight;
  events: EventBus;
  player: P3;
  time: number;
  blows: number[];
  doors: Array<[string, string]>;
  said: Array<[number, string, number]>;
  seen: (p: P3) => boolean;
  priya(): FakePriya;
  run(seconds: number, until?: () => boolean): void;
  hit(amount: number): void;
}

function rig(): Rig {
  const events = new EventBus();
  let priya: FakePriya | null = null;
  const r: Rig = {
    fight: null as unknown as ArmFight,
    events,
    player: { x: 32.6, y: 4, z: -20 },
    time: 0,
    blows: [],
    doors: [],
    said: [],
    seen: () => false,
    priya: () => priya!,
    run(seconds, until) {
      for (let t = 0; t < seconds; t += DT) {
        r.time += DT;
        r.fight.update(DT, r.player);
        priya?.step(DT);
        if (until?.()) return;
      }
    },
    hit(amount) {
      events.emit('enemy:hit', { id: 'armfight_priya', region: 'torso', amount, severed: null, killed: false, weakSpot: false, by: 'player' });
    },
  };
  const level = {
    id: 'upper_deck',
    events,
    roomGroup: () => ({}),
    seen: (p: P3) => r.seen(p),
    setDoor: (id: string, state: string) => {
      r.doors.push([id, state]);
      return true;
    },
  } as unknown as SetPieceLevel;
  events.on('armfight:say', ({ id }) => {
    const p = priya!.feet();
    r.said.push([r.time, id, Math.hypot(p.x - r.player.x, p.z - r.player.z)]);
  });
  r.fight = new ArmFight(level, { random: () => 0.5 });
  r.fight.setEnemies({
    spawn: (_variant, at) => {
      priya = new FakePriya(at, r);
      return priya;
    },
  });
  return r;
}

/** Into the Plant Room's middle, and wait for her to come and strike or be ready to. */
function enterPlantRoom(r: Rig): void {
  r.run(1);
  r.player = { x: 44, y: 4, z: -18 };
  r.run(0.1);
}

test('the fight attaches only where the corridors, the Plant Room and the Washroom are built', () => {
  const level = (rooms: string[]) => ({ events: new EventBus(), roomGroup: (id: string) => (rooms.includes(id) ? {} : null) }) as unknown as SetPieceLevel;
  assert.equal(priyaArmFight.attach(level(['R01'])), null);
  assert.ok(priyaArmFight.attach(level(['U09', 'U13', 'U14'])));
});

test('she waits in the Washroom until Jay steps into the Plant Room, then unlocks her door, locks it behind her and comes round', () => {
  const r = rig();
  r.run(10);
  assert.equal(r.fight.phase, 'wait');
  assert.ok(r.priya().feet().z > -10, 'still behind her door');
  enterPlantRoom(r);
  assert.equal(r.fight.phase, 'approach');
  assert.deepEqual(r.doors, [...PLANT_DOORS.map((d) => [d.id, 'closed']), [WASHROOM.id, 'closed']], 'the Plant Room shut behind him, her door unlocked');
  r.run(20, () => r.fight.phase === 'doorway');
  assert.ok(r.doors.some(([id, s]) => id === WASHROOM.id && s === 'locked'), 'locked behind her');
});

test('she comes in through a door he is not looking at', () => {
  for (const watched of PLANT_DOORS) {
    const r = rig();
    r.seen = (p) => Math.hypot(p.x - watched.centre.x, p.z - watched.centre.z) < 0.5;
    enterPlantRoom(r);
    r.run(30, () => r.fight.phase === 'doorway');
    const her = r.priya().feet();
    const at = PLANT_DOORS.find((d) => Math.hypot(her.x - d.outside.x, her.z - d.outside.z) < 1)!;
    assert.notEqual(at.id, watched.id, `watching ${watched.id}`);
  }
});

test('from her door starting to open to the first blow is at least 2.5 s, whichever door and wherever he stands', () => {
  for (const spot of [{ x: 44, y: 4, z: -18 }, { x: 40.5, y: 4, z: -20 }, { x: 47.6, y: 4, z: -20 }, { x: 44, y: 4, z: -23.5 }]) {
    const r = rig();
    r.run(1);
    r.player = spot;
    r.run(40, () => r.fight.phase === 'doorway');
    let opened = -1;
    r.run(20, () => {
      if (opened < 0 && PLANT_DOORS.some((d) => Math.hypot(r.priya().feet().x - d.centre.x, r.priya().feet().z - d.centre.z) < 2)) opened = r.time;
      return r.blows.length > 0;
    });
    assert.ok(r.blows.length > 0, 'she struck');
    assert.ok(r.blows[0]! - opened >= DOOR_TO_BLADE - 1e-6, `door to blade ${(r.blows[0]! - opened).toFixed(2)} s with Jay at ${spot.x}, ${spot.z}`);
  }
});

test(`${POOL} damage drives her off through a door, and she is back through another one ${CIRCLE[0]} to ${CIRCLE[1]} s later`, () => {
  const r = rig();
  enterPlantRoom(r);
  r.run(40, () => r.fight.phase === 'hunt');
  r.hit(POOL - 1);
  r.run(0.1);
  assert.equal(r.fight.phase, 'hunt', 'not quite');
  r.hit(1);
  r.run(0.1);
  assert.equal(r.fight.phase, 'leave');
  assert.equal(r.fight.driveOffs, 1);
  r.run(10, () => r.fight.phase === 'circle');
  const out = r.priya().feet();
  const exit = PLANT_DOORS.find((d) => Math.hypot(out.x - d.outside.x, out.z - d.outside.z) < 1)!;
  assert.ok(exit, 'out through a Plant Room door');
  assert.deepEqual(r.doors.at(-1), [exit.id, 'closed'], 'and shut behind her');
  assert.ok(!inPlantRoom(out));
  const start = r.time;
  r.run(30, () => r.fight.phase === 'doorway');
  const back = r.time - start;
  assert.ok(back >= CIRCLE[0] - 0.1 && back <= CIRCLE[1] + 0.1, `back after ${back.toFixed(1)} s`);
  const her = r.priya().feet();
  const entry = PLANT_DOORS.find((d) => Math.hypot(her.x - d.outside.x, her.z - d.outside.z) < 1)!;
  assert.notEqual(entry.id, exit.id, 'another door');
});

test('a blow that lands sends her off the same way, without counting as a drive-off', () => {
  const r = rig();
  enterPlantRoom(r);
  r.run(40, () => r.blows.length > 0);
  r.run(0.1);
  assert.equal(r.fight.phase, 'leave');
  assert.equal(r.fight.driveOffs, 0);
});

test('followed into the corridors and caught within 3 m in sight, she fights him there', () => {
  const r = rig();
  enterPlantRoom(r);
  r.run(40, () => r.fight.phase === 'hunt');
  r.hit(POOL);
  r.run(10, () => r.fight.phase === 'circle');
  r.run(1);
  const her = r.priya().feet();
  const near = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dz]) => ({ x: her.x + dx!, y: 4, z: her.z + dz! }));
  r.player = near.find(inCorridors)!;
  assert.ok(r.player, 'a corridor spot beside her');
  r.seen = () => true;
  r.run(0.2);
  assert.equal(r.fight.phase, 'hunt');
});

test(`the ${DRIVE_OFFS}rd drive-off sends her out by the Washroom: it locks behind her, she is gone and the fight says so`, () => {
  const r = rig();
  let done = 0;
  r.events.on('armfight:done', () => done++);
  enterPlantRoom(r);
  for (let i = 0; i < DRIVE_OFFS; i++) {
    r.run(60, () => r.fight.phase === 'hunt');
    assert.equal(r.fight.phase, 'hunt', `drive-off ${i + 1}: she came back`);
    r.hit(POOL);
    r.run(0.1);
  }
  assert.equal(r.fight.phase, 'exit');
  assert.deepEqual(r.doors.at(-1), [WASHROOM.id, 'closed'], 'her door unlocked for her');
  r.run(30, () => r.fight.phase === 'gone');
  assert.equal(r.fight.phase, 'gone');
  assert.ok(r.priya().removed);
  assert.deepEqual(r.doors.at(-1), [WASHROOM.id, 'locked']);
  assert.equal(done, 1);
});

test(`her lines: each once, ${LINE_GAP} s apart, only from ${LINE_DIST} m or more and out of sight, never mid-blow`, () => {
  const r = rig();
  let attackingAtLine = false;
  r.events.on('armfight:say', () => {
    if (r.priya().attacking()) attackingAtLine = true;
  });
  // In sight at the start: the first line waits.
  r.seen = () => true;
  r.run(6);
  assert.equal(r.said.length, 0);
  r.seen = () => false;
  r.run(1);
  assert.deepEqual(r.said.map(([, id]) => id), [LINES[0]]);
  // In the corridors: the lure, at least 12 s later.
  r.run(20);
  assert.deepEqual(r.said.map(([, id]) => id), [LINES[0], LINES[1]]);
  assert.ok(r.said[1]![0] - r.said[0]![0] >= LINE_GAP - 1e-6);
  // Two drive-offs: the coffee, then the cold.
  enterPlantRoom(r);
  for (let i = 0; i < 2; i++) {
    r.run(60, () => r.fight.phase === 'hunt');
    r.hit(POOL);
    r.run(0.1);
  }
  r.run(60, () => r.said.length >= 4);
  assert.deepEqual(r.said.map(([, id]) => id), [...LINES]);
  for (const [, id, d] of r.said) assert.ok(d >= LINE_DIST, `${id} from ${d.toFixed(1)} m`);
  for (let i = 1; i < r.said.length; i++) assert.ok(r.said[i]![0] - r.said[i - 1]![0] >= LINE_GAP - 1e-6, `${r.said[i]![1]} after ${(r.said[i]![0] - r.said[i - 1]![0]).toFixed(1)} s`);
  assert.equal(attackingAtLine, false);
  r.run(120);
  assert.equal(r.said.length, 4, 'each once');
});

test('a restart puts her back in the Washroom behind a locked door, with every line to say again', () => {
  const r = rig();
  enterPlantRoom(r);
  r.run(40, () => r.fight.phase === 'hunt');
  r.hit(POOL);
  const first = r.priya();
  r.fight.reset();
  assert.ok(first.removed);
  assert.equal(r.fight.phase, 'wait');
  assert.equal(r.fight.driveOffs, 0);
  assert.equal(r.fight.said.length, 0);
  assert.deepEqual(r.doors.at(-1), [WASHROOM.id, 'locked']);
  r.player = { x: 32.6, y: 4, z: -20 };
  r.run(0.1);
  assert.notEqual(r.priya(), first);
  assert.ok(r.priya().feet().z > -10);
});

test('if her enemy is cleared from under the fight, or the game restarts, the fight starts again from the Washroom', () => {
  for (const how of ['cleared', 'restarted'] as const) {
    const r = rig();
    enterPlantRoom(r);
    r.run(40, () => r.fight.phase === 'hunt');
    const first = r.priya();
    if (how === 'cleared') first.alive = false;
    else r.events.emit('game:restarted', { checkpoint: null } as never);
    r.player = { x: 32.6, y: 4, z: -20 };
    r.run(0.2);
    assert.equal(r.fight.phase, 'wait', how);
    assert.notEqual(r.priya(), first, how);
    assert.ok(r.priya().feet().z > -10, `${how}: back behind her door`);
  }
});
