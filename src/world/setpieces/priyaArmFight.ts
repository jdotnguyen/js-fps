import type { P3 } from '../../ai/nav.ts';
import type { SetPiece, SetPieceEnemies, SetPieceEnemy, SetPieceInstance, SetPieceLevel } from './types.ts';

/**
 * Episode 4's first Priya fight, her bladed arm in the Plant Room (`U14`) and the service corridors round it (`U13`)
 * (openspec ep04-priya-arm-fight D4, D5). She waits in the Washroom stub until Jay steps into the Plant Room, comes in
 * through a door he is not looking at, fights, breaks off after `POOL` damage or after landing a blow, goes out through
 * another door and round the ring on her own feet, and comes back. The third drive-off sends her out by the Washroom,
 * whose door locks behind her. Her four last lines play only from a distance and out of sight.
 *
 * She never teleports: every move is an errand along the navmesh (`Enemy.setErrand`). The Plant Room doors open for her
 * as for any body; only the Washroom door is hers, unlocked while she passes.
 */

declare module '../../core/events.ts' {
  interface EventMap {
    'upper:visit': { active: boolean };
    /** Play one of Priya's lines from her (the session's speech answers; `at` is her head, read every frame). */
    'armfight:say': { id: string; at: () => P3 | null };
    /** She has gone through the Washroom door for good. */
    'armfight:done': Record<string, never>;
  }
}

/** Deck 2's floor (map `docs/ep04-map.md`). */
const Y = 4;
/** Damage that drives her off, counted from when she last came in (design D4). */
export const POOL = 200;
/** Drive-offs before she leaves by the Washroom. */
export const DRIVE_OFFS = 3;
/** From her door starting to open to her blade landing, at least this long (spec: an attack from behind can be answered). */
export const DOOR_TO_BLADE = 2.5;
/** Her rush in (m/s) and the slash wind-up it ends in (data/enemies.json `priyaArm`). */
const RUSH = 4;
const WINDUP = 0.58;
/** She is out and back in through another door after this long (s). */
export const CIRCLE: readonly [number, number] = [8, 15];
/** Her speeds on errands (m/s): walking the ring, and running away. */
const WALK = 1.6;
const RUN = 3.5;
/** In the corridors, Jay this close and in sight makes her fight him there. */
const CORNERED = 3;

/**
 * A Plant Room door: its id, a point inside the room, one in the corridor 3 m out (past the 1.8 m at which a door opens
 * for her, so it stays shut while she waits there), and its middle at head height.
 */
interface FightDoor {
  id: string;
  inside: P3;
  outside: P3;
  centre: P3;
}

export const PLANT_DOORS: readonly FightDoor[] = [
  { id: 'D_U13_U14_W', inside: { x: 39.6, y: Y, z: -20 }, outside: { x: 35, y: Y, z: -20 }, centre: { x: 38, y: Y + 1.2, z: -20 } },
  { id: 'D_U13_U14_E', inside: { x: 48.4, y: Y, z: -20 }, outside: { x: 53, y: Y, z: -20 }, centre: { x: 50, y: Y + 1.2, z: -20 } },
  { id: 'D_U13_U14_N', inside: { x: 44, y: Y, z: -24.4 }, outside: { x: 44, y: Y, z: -29 }, centre: { x: 44, y: Y + 1.2, z: -26 } },
];
/** The Washroom door: hers alone. */
export const WASHROOM: FightDoor = { id: 'D_U09_U13', inside: { x: 40, y: Y, z: -6 }, outside: { x: 40, y: Y, z: -12 }, centre: { x: 40, y: Y + 1.2, z: -10 } };
/** Where she waits, facing her door. */
const WAIT = { x: 40, y: Y, z: -5.2 };

/** The Plant Room's floor, x 38..50 and z -26..-14 (cells 10..12, -6..-4). */
export function inPlantRoom(p: P3): boolean {
  return p.x > 38 && p.x < 50 && p.z > -26 && p.z < -14 && p.y > Y - 1 && p.y < Y + 4;
}

/** The corridor ring (and its west stub), outside the Plant Room. */
export function inCorridors(p: P3): boolean {
  return p.x > 30 && p.x < 54 && p.z > -30 && p.z < -10 && !inPlantRoom(p) && p.y > Y - 1 && p.y < Y + 3;
}

/** Her lines in order (design D5). */
export const LINES = ['armfight_priya_01', 'armfight_priya_02', 'armfight_priya_03', 'armfight_priya_04'] as const;
/** A line waits for her to be this far from Jay (m), out of his sight, and this long after the last (s). */
export const LINE_DIST = 8;
export const LINE_GAP = 12;

export type FightPhase = 'wait' | 'approach' | 'doorway' | 'hunt' | 'leave' | 'circle' | 'exit' | 'gone';

const dist2 = (a: P3, b: P3): number => Math.hypot(a.x - b.x, a.z - b.z);

export interface ArmFightOptions {
  /** 0..1, for the circle's length and ties (default Math.random). */
  random?: () => number;
}

/** The fight itself, apart from how it is attached (tests drive it with a fake level and enemy). */
export class ArmFight implements SetPieceInstance {
  private visiting = false;
  phase: FightPhase = 'wait';
  driveOffs = 0;
  /** Damage since she last came in. */
  taken = 0;
  /** Lines played, in order of playing. */
  readonly said: string[] = [];
  private enemies: SetPieceEnemies | null = null;
  private priya: SetPieceEnemy | null = null;
  private t = 0;
  private door: FightDoor | null = null;
  private exitDoor: FightDoor | null = null;
  /** When her current door started to open (she came within 2 m of it). */
  private doorOpenAt = -1;
  /** When she should be back in, on the circle. */
  private backBy = 0;
  private lastLine = -Infinity;
  private readonly due = new Set<string>();
  private player: P3 | null = null;
  private readonly offs: Array<() => void> = [];
  private readonly random: () => number;
  private readonly level: SetPieceLevel;

  constructor(level: SetPieceLevel, opts: ArmFightOptions = {}) {
    this.level = level;
    this.random = opts.random ?? Math.random;
    this.offs.push(
      level.events.on('upper:visit', ({ active }) => {
        if (active && !this.visiting) this.reset();
        this.visiting = active;
      }),
      level.events.on('enemy:hit', (h) => {
        if (this.priya && h.id === this.priya.id && (this.phase === 'hunt' || this.phase === 'doorway')) this.taken += h.amount;
      }),
      level.events.on('enemy:attack', (a) => {
        if (this.priya && a.id === this.priya.id && a.target === 'player' && this.phase === 'hunt') this.breakOff(false);
      }),
      // A restart from a checkpoint, with or without a level reset: she starts again in the Washroom.
      level.events.on('game:restarted', () => this.reset()),
    );
  }

  setEnemies(enemies: SetPieceEnemies | null): void {
    this.enemies = enemies;
    if (!enemies) this.priya = null;
  }

  /** Is she there and moving (for tests and the debug panel). */
  get enemy(): SetPieceEnemy | null {
    return this.priya;
  }

  update(dt: number, playerFeet?: Readonly<P3>): void {
    if (this.visiting || this.phase === 'gone') return;
    this.t += dt;
    if (playerFeet) this.player = { x: playerFeet.x, y: playerFeet.y, z: playerFeet.z };
    // Gone from under the fight (the enemies cleared for a restart): start again.
    if (this.priya && !this.priya.alive) this.reset();
    if (!this.priya) {
      if (this.phase !== 'wait' || !this.enemies) return;
      this.priya = this.enemies.spawn('priyaArm', WAIT, Math.PI, { look: 'priya', model: 'priya_arm', id: 'armfight_priya' });
      if (!this.priya) return;
      this.priya.errand(WAIT, WALK, WASHROOM.centre);
    }
    const her = this.priya.feet();
    const jay = this.player;
    this.voice(her, jay);
    switch (this.phase) {
      case 'wait':
        if (jay && inPlantRoom(jay)) {
          // The doors behind him shut; she unlocks hers and comes round to one he is not facing.
          for (const d of PLANT_DOORS) this.level.setDoor?.(d.id, 'closed');
          this.level.setDoor?.(WASHROOM.id, 'closed');
          this.door = this.pickDoor(null);
          this.backBy = this.t;
          this.phase = 'approach';
          this.priya.errand(this.door.outside, WALK);
        }
        break;
      case 'approach': {
        const door = this.door!;
        // Out of the Washroom: lock it behind her.
        if (her.z < WASHROOM.outside.z + 1.5 && her.z > -30) this.level.setDoor?.(WASHROOM.id, 'locked');
        if (dist2(her, door.outside) < 0.7 && this.t >= this.backBy) {
          this.phase = 'doorway';
          this.doorOpenAt = -1;
          this.priya.errand(door.inside, WALK, jay ?? undefined);
        } else if (dist2(her, door.outside) < 0.7) {
          this.priya.errand(door.outside, WALK, door.centre);
        }
        break;
      }
      case 'doorway': {
        const door = this.door!;
        if (this.doorOpenAt < 0 && dist2(her, door.centre) < 2) this.doorOpenAt = this.t;
        if (this.doorOpenAt < 0) break;
        this.priya.errand(door.inside, WALK, jay ?? undefined);
        // Stand in the doorway long enough that the blade cannot land within DOOR_TO_BLADE of the door opening.
        const reach = jay ? Math.max(0, dist2(her, jay) - 1.9) : 0;
        if (this.t - this.doorOpenAt + reach / RUSH + WINDUP >= DOOR_TO_BLADE + 0.1) {
          this.taken = 0;
          this.phase = 'hunt';
          this.priya.errand(null);
          this.priya.hunt(RUSH);
        }
        break;
      }
      case 'hunt':
        if (this.taken >= POOL) this.breakOff(true);
        break;
      case 'leave': {
        const door = this.exitDoor!;
        if (dist2(her, door.outside) < 0.8) {
          this.level.setDoor?.(door.id, 'closed');
          this.phase = 'circle';
          this.backBy = this.t + CIRCLE[0] + this.random() * (CIRCLE[1] - CIRCLE[0]);
          this.door = this.pickDoor(door);
          this.goRound(her);
        }
        break;
      }
      case 'circle':
        if (jay && inCorridors(jay) && dist2(her, jay) < CORNERED && this.level.seen?.(this.priya.head(), 0.5)) {
          // Followed and caught up with: she fights him where she is.
          this.taken = 0;
          this.phase = 'hunt';
          this.priya.errand(null);
          this.priya.hunt(RUSH);
          break;
        }
        if (dist2(her, this.door!.outside) < 0.7) {
          if (this.t >= this.backBy) {
            this.phase = 'doorway';
            this.doorOpenAt = -1;
            this.priya.errand(this.door!.inside, WALK, jay ?? undefined);
          } else this.priya.errand(this.door!.outside, WALK, this.door!.centre);
        }
        break;
      case 'exit':
        if (dist2(her, WASHROOM.inside) < 0.8) {
          this.level.setDoor?.(WASHROOM.id, 'locked');
          this.priya.remove();
          this.priya = null;
          this.phase = 'gone';
          this.level.events.emit('armfight:done', {});
        }
        break;
    }
  }

  /** Driven off (counts) or away after a blow (does not). */
  private breakOff(driven: boolean): void {
    if (!this.priya) return;
    if (driven) this.driveOffs++;
    if (driven && this.driveOffs < DRIVE_OFFS) this.due.add(LINES[this.driveOffs + 1]!);
    const her = this.priya.feet();
    if (this.driveOffs >= DRIVE_OFFS) {
      this.phase = 'exit';
      this.level.setDoor?.(WASHROOM.id, 'closed');
      this.priya.errand(WASHROOM.inside, RUN);
      return;
    }
    if (!inPlantRoom(her) && !PLANT_DOORS.some((d) => dist2(her, d.centre) < 2.5)) {
      // Fighting in the corridors: straight round to a door.
      this.phase = 'circle';
      this.backBy = this.t + CIRCLE[0] + this.random() * (CIRCLE[1] - CIRCLE[0]);
      this.door = this.pickDoor(null);
      this.goRound(her);
      return;
    }
    this.phase = 'leave';
    this.exitDoor = this.pickDoor(null, her);
    this.priya.errand(this.exitDoor.outside, RUN);
  }

  /** Round the ring to `door`, timed to be there by `backBy` (never slower than a walk, never faster than a run). */
  private goRound(her: P3): void {
    const door = this.door!;
    // The ring is a rectangle: its corridor distance is close to the sum of the two legs.
    const far = Math.abs(her.x - door.outside.x) + Math.abs(her.z - door.outside.z);
    const left = Math.max(1, this.backBy - this.t - 1);
    this.priya!.errand(door.outside, Math.min(RUN, Math.max(WALK * 0.75, far / left)));
  }

  /**
   * A Plant Room door other than `not`: one Jay is not looking at when there is one, then the farthest from him; from
   * `near`, the nearest such door instead (her way out).
   */
  private pickDoor(not: FightDoor | null, near?: P3): FightDoor {
    const jay = this.player;
    const options = PLANT_DOORS.filter((d) => d !== not);
    const unseen = options.filter((d) => !this.level.seen?.(d.centre, 1));
    const pool = unseen.length > 0 ? unseen : options;
    const score = (d: FightDoor): number => (near ? -dist2(near, d.inside) : jay ? dist2(jay, d.inside) : 0) + this.random() * 0.01;
    return pool.reduce((a, b) => (score(b) > score(a) ? b : a));
  }

  /** Her lines (design D5): each once, LINE_GAP apart, only from LINE_DIST or more and out of sight, never mid-blow. */
  private voice(her: P3, jay: P3 | null): void {
    if (!this.said.includes(LINES[0]) && this.t >= 2) this.due.add(LINES[0]);
    if (jay && inCorridors(jay) && this.said.includes(LINES[0]) && this.driveOffs === 0) this.due.add(LINES[1]);
    if (this.due.size === 0 || !jay || !this.priya) return;
    if (this.t - this.lastLine < LINE_GAP || dist2(her, jay) < LINE_DIST || this.priya.attacking()) return;
    const head = this.priya.head();
    if (this.level.seen?.(head, 0.4)) return;
    const id = LINES.find((l) => this.due.has(l) && !this.said.includes(l));
    if (!id) return;
    this.due.delete(id);
    // The corridor lure only means something before she first comes in.
    if (id === LINES[1] && this.phase !== 'wait' && this.phase !== 'approach') return;
    this.said.push(id);
    this.lastLine = this.t;
    const p = this.priya;
    this.level.events.emit('armfight:say', { id, at: () => (p.alive ? p.head() : null) });
  }

  reset(): void {
    this.priya?.remove();
    this.priya = null;
    this.phase = 'wait';
    this.driveOffs = 0;
    this.taken = 0;
    this.said.length = 0;
    this.due.clear();
    this.t = 0;
    this.lastLine = -Infinity;
    this.door = this.exitDoor = null;
    this.level.setDoor?.(WASHROOM.id, 'locked');
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.offs.length = 0;
    this.priya = null;
    this.enemies = null;
  }
}

export const priyaArmFight: SetPiece = {
  id: 'priyaArmFight',
  attach(level) {
    if (!level.roomGroup('U13') || !level.roomGroup('U14') || !level.roomGroup('U09')) return null;
    return new ArmFight(level);
  },
};
