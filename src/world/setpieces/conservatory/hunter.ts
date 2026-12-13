import type { P3 } from '../../../ai/nav.ts';
import type { LoopStop } from './loops.ts';
import { routeLength } from './stalkerPath.ts';

/**
 * What the Conservatory's blind Stalker does from the nursery down through the Rootworks (ep03-conservatory-blackout D5-D8,
 * ep03-rootworks-to-relay D3-D4): it walks short crossings and listens, warns at the first noise, charges at the second,
 * searches, follows the pumps' noise down its own route, stoops to listen at the filter gap and goes for the open
 * vessel. It picks behaviours and leaves the moving to `StalkerMover`, so the rules are tested without a model or a level.
 *
 * It learns only from what it hears: the places it heard the player are remembered for a while, a place it heard him
 * before draws it nearer, it goes back once for a second look, and a fresh mistake while an old warning still holds gets
 * no second warning. It never knows where a silent player is. Places a deck apart are never the same place, and it only
 * touches a player it could reach without passing through something solid (`HunterDeps.contact`).
 */

export const HUNT = {
  /** Walking its crossings, and coming up to a quiet noise (m/s). */
  patrolSpeed: 1.1,
  searchSpeed: 1.4,
  chargeSpeed: 5,
  /** The first noise: how long it stands and growls before anything else (s). */
  warnSeconds: 2.5,
  /** Noises this soon after the first are the same mistake, not a second one: time to let go of the key (s). */
  warnGrace: 1,
  /** It comes no nearer than this to where a lone noise was (m), so a player who froze there is passed over. */
  searchShort: 2.8,
  searchRadius: 2.2,
  searchSeconds: 6,
  /** After a charge it noses about right where the noise was. */
  chargeSearchSeconds: 6,
  /** Seconds between new ways to a noise that keeps moving, and how far it must have moved (m). */
  replan: 0.5,
  retarget: 0.75,
  /** Touching the player kills (m across), when nothing solid is between them. */
  catchRadius: 1.45,
  /** On its way to listen at the filter it only kills a player it walks into (m). */
  bumpRadius: 0.8,
  /** A player this far above or below its feet is on another floor (m): never caught. */
  floorGap: 1.9,
  /** Height counts this many times over when it judges whether two places are near (a deck apart is far). */
  heightWeight: 2.5,
  /** Seconds it waits where it is when it has no way to go, before it tries the next. */
  blocked: 2,
  /** A restart puts it at least this far from the player (m). */
  startGap: 12,

  /** Places it heard the player: how long it keeps one (s), how many, and how near counts as the same place (m). */
  memorySeconds: 60,
  memorySize: 4,
  samePlace: 2,
  /** A noise within this of a remembered place is somewhere it has heard him before (m): it comes `closeShort` near. */
  learnRadius: 6,
  /** Still more than `catchRadius`: a player frozen on the spot is a near miss, never a kill. */
  closeShort: 1.8,
  /** Its search legs never pass nearer a heard spot than this (m), more than its reach. */
  searchAvoid: 1.75,
  /** A second look: no sooner than this after the noise (s), from no farther than this (m), standing this long (s). Once per place. */
  revisitAfter: 18,
  revisitRange: 22,
  revisitListen: 3,
  /** Out of warnings: it snaps to the noise this long (s), then charges. Less than `warnGrace`, so one stumble is one noise. */
  snapSeconds: 0.8,
  /** A charge follows fresh noises for this long (s); after that it runs out to the last one and searches. */
  chargeLimit: 6,
  /**
   * The grow console (the blackout): it turns and growls at least `machineHold` s, comes within `machineShort` m of it no
   * sooner than `machineSeconds` s, and searches there clear of the machine by `machineAvoid` m (a player at it is passed over).
   */
  machineHold: 1.5,
  machineSpeed: 3.4,
  machineSeconds: 6,
  machineShort: 5,
  machineAvoid: 3.2,
  /** The pumps call it down its own route at this pace (m/s), and it listens this long at the end (s). */
  routeSpeed: 4.65,
  routeListen: 3,
  /** A noise under the filters: it turns to it this long (s), then stoops at the gap and listens this long (s). */
  filterTurn: 1.2,
  filterListen: 5,
  /** The open vessel: it turns to the hiss this long (s), then goes at this pace (m/s), hearing all the way. */
  lureTurn: 1.5,
  lureSpeed: 2.6,
  /** A brief sweep after losing a distraction. The continuing hiss calls it back. */
  vesselSearchSeconds: 2.3,
  /** Tearing at the vessel it still hears this share; a noise lifts its head this long (s). */
  tankHearing: 0.6,
  tankAlertSeconds: 3,
} as const;

/** How many free warnings it gives and how long one is held against the player (s), by the difficulty's hearing scale. */
export interface Leniency {
  readonly warnings: number;
  readonly strikeSeconds: number;
}

/** Story (scale < 0.8) gives two warnings that are soon forgotten; Survival (> 1.05) holds one for longer. */
export function leniency(hearingScale: number): Leniency {
  if (hearingScale < 0.8) return { warnings: 2, strikeSeconds: 30 };
  if (hearingScale > 1.05) return { warnings: 1, strikeSeconds: 75 };
  return { warnings: 1, strikeSeconds: 50 };
}

export type HuntMode =
  | 'patrol'
  | 'listen'
  | 'warn'
  | 'charge'
  | 'approach'
  | 'search'
  | 'revisit'
  | 'investigate'
  | 'route'
  | 'filter'
  | 'lured'
  | 'attack'
  | 'alert';

/** What the hunter drives: `StalkerMover`, or a stand-in in a test. */
export interface HunterBody {
  readonly pos: Readonly<P3>;
  readonly yaw: number;
  readonly done: boolean;
  limp: number;
  place(at: Readonly<P3>, yaw: number): void;
  walk(points: readonly Readonly<P3>[], speed: number): void;
  charge(points: readonly Readonly<P3>[], speed: number): void;
  stand(): void;
  warn(at: Readonly<P3>): void;
  coil(at: Readonly<P3>): void;
  /** Turn to `at` and drop low with its head at `at`'s own height, listening, until the next order. */
  stoop(at: Readonly<P3>): void;
  search(center: Readonly<P3>, radius: number, seconds: number, speed: number, canReach?: (a: Readonly<P3>, b: Readonly<P3>) => boolean): void;
  attack(at: Readonly<P3>): void;
}

/** A loop stop with its place in the room. */
export interface LoopPoint extends LoopStop {
  readonly pos: Readonly<P3>;
}

/** Its voice, for the encounter to play: the growl of a warning, the roar into a charge, the vessel's pull. */
export type HuntVoice = 'growl' | 'charge' | 'lured' | 'sniff' | 'catch';

export interface HunterDeps {
  readonly body: HunterBody;
  /** The way round the trees and machines, or null when there is none (it waits, or looks from where it is). */
  plan(from: Readonly<P3>, to: Readonly<P3>): readonly P3[] | null;
  /** A straight leg its body can walk. */
  direct?(from: Readonly<P3>, to: Readonly<P3>): boolean;
  /** Nothing solid between its feet at `from` and the player's at `to` at body height: it can touch him. */
  contact?(from: Readonly<P3>, to: Readonly<P3>): boolean;
  voice(kind: HuntVoice): void;
}

/** A place it heard something, when, and whether it has been back for a second look. */
interface Heard {
  at: P3;
  t: number;
  revisited: boolean;
}

const flat = (a: Readonly<P3>, b: Readonly<P3>): number => Math.hypot(a.x - b.x, a.z - b.z);
/** How far apart two places are to it: a floor between them counts for a lot. */
const apart = (a: Readonly<P3>, b: Readonly<P3>): number => Math.hypot(a.x - b.x, (a.y - b.y) * HUNT.heightWeight, a.z - b.z);
const copy = (p: Readonly<P3>): P3 => ({ x: p.x, y: p.y, z: p.z });

/** The place on `loop` to restart from: the opening crossing if safe, otherwise the farthest safe listening stop. */
export function startPoint(loop: readonly LoopPoint[], player: Readonly<P3> | null): number {
  if (!player) return 0;
  const far = (i: number): number => flat(loop[i]!.pos, player);
  const crossing = loop.findIndex((l, i) => l.crossing && l.listen > 0 && far(i) >= HUNT.startGap);
  if (crossing !== -1) return crossing;
  let best = 0;
  let clear = false;
  loop.forEach((l, i) => {
    const ok = l.listen > 0 && far(i) >= HUNT.startGap;
    if ((ok && !clear) || (ok === clear && far(i) > far(best))) {
      best = i;
      clear ||= ok;
    }
  });
  return best;
}

type Stage = 'turn' | 'hold' | 'walk' | 'search' | 'listen';

export class Hunter {
  mode: HuntMode = 'patrol';
  private readonly d: HunterDeps;
  private loop: readonly LoopPoint[] = [];
  /** The loop point it walks to, or stands at. */
  private next = 0;
  /** Seconds in this mode, and in all. */
  private clock = 0;
  private time = 0;
  private noise: P3 = { x: 0, y: 0, z: 0 };
  private planned: P3 | null = null;
  /** The charge had a way to its noise: it searches there, else round where it stopped. */
  private reached = true;
  private replan = 0;
  private holdBack = 0;
  /** The open vessel, once the valve has drawn it: whatever it breaks off for, it goes back there. */
  private tank: { at: P3; face: P3 } | null = null;
  /** The pumps' route it walks, and one that came while it was busy, taken instead of its next rejoin. */
  private pendingRoute: P3[] | null = null;
  /** The filter gap it listens at: where it stands, what it faces, when it last heard there, and whether it ran there. */
  private filter: { at: P3; face: P3; heard: number; fast: boolean } | null = null;
  /** Where it stooped at the gap: until it is clear of there it only catches what it walks into. */
  private leaving: P3 | null = null;
  private lenient: Leniency = leniency(1);
  private heard: Heard[] = [];
  /** When each warning it gave was. */
  private warnings: number[] = [];
  /** This warning has no look after it: it charges. */
  private lunge = false;
  /** How short of the noise this approach or second look stops (m). */
  private short: number = HUNT.searchShort;
  /** The console it goes to see; where it is with the console, the route, the filter or the vessel; a second look's arrival. */
  private machine: P3 | null = null;
  private stage: Stage = 'turn';
  private arrived = false;

  constructor(deps: HunterDeps) {
    this.d = deps;
  }

  /** The difficulty, by its hearing scale (`conservatory:hearing`): how forgiving its warnings are. */
  setLeniency(hearingScale: number): void {
    this.lenient = leniency(hearingScale);
  }

  /** Fresh on `loop`: standing at its stop farthest from the player (a checkpoint or a jump). */
  begin(loop: readonly LoopPoint[], player: Readonly<P3> | null): void {
    this.clear();
    this.loop = loop;
    const i = startPoint(loop, player);
    const at = loop[i];
    if (!at) return;
    const on = loop[(i + 1) % loop.length]!.pos;
    this.d.body.place(at.pos, Math.atan2(on.x - at.pos.x, on.z - at.pos.z));
    this.next = i;
    this.listen();
  }

  /** On `loop` from where it stands now: from its nearest reachable point (the walk-past's end, a new step). */
  join(loop: readonly LoopPoint[]): void {
    this.loop = loop;
    if (this.mode === 'patrol' || this.mode === 'listen') this.rejoin();
  }

  /** Continue physically from the walk-past into the first crossing. No jump to a restart pose. */
  leaveBench(loop: readonly LoopPoint[]): void {
    this.clear();
    this.loop = loop;
    this.next = loop.findIndex((stop) => stop.crossing);
    if (this.next < 0) this.rejoin();
    else this.walkToNext();
  }

  /** Everything it learned goes too: a restart is a fresh creature. */
  clear(): void {
    this.mode = 'patrol';
    this.clock = 0;
    this.planned = null;
    this.reached = true;
    this.tank = null;
    this.pendingRoute = null;
    this.filter = null;
    this.leaving = null;
    this.holdBack = 0;
    this.d.body.limp = 0;
    this.heard = [];
    this.warnings = [];
    this.lunge = false;
    this.machine = null;
  }

  /** It is at the vessel, tearing at it or listening there: the breaker blows it now. */
  get atTank(): boolean {
    return this.mode === 'attack' || this.mode === 'alert';
  }

  /** On its way to the open vessel, or there. */
  get luredToTank(): boolean {
    return this.mode === 'lured' || this.atTank;
  }

  /** It is on to something. */
  get roused(): boolean {
    return this.mode === 'warn' || this.mode === 'charge' || this.atTank;
  }

  /** It is after a noise, the console, the filter or the vessel rather than on its crossings or the pumps' route. */
  get hunting(): boolean {
    return this.mode !== 'patrol' && this.mode !== 'listen' && this.mode !== 'route';
  }

  /** Warnings it still has to give before a noise gets a charge. */
  get warningsLeft(): number {
    return this.lenient.warnings - this.warnings.filter((t) => this.time - t < this.lenient.strikeSeconds).length;
  }

  /** What is left of its hearing: less while it tears at the vessel, all of it otherwise. */
  get hearing(): number {
    return this.atTank ? HUNT.tankHearing : 1;
  }

  /** A sound of the player's it heard (the caller has judged the distance, the floor and `hearing`). */
  hear(at: Readonly<P3>): void {
    if (this.hearing <= 0) return;
    switch (this.mode) {
      case 'patrol':
      case 'listen':
      case 'revisit':
      case 'investigate':
      case 'route':
      case 'lured':
        return this.alarm(copy(at));
      case 'filter':
        // The same stumble that drew it to the gap.
        if (this.time - this.filter!.heard < HUNT.warnGrace) return;
        return this.alarm(copy(at));
      case 'warn':
        if (this.clock < HUNT.warnGrace) return;
        return this.charge(copy(at));
      case 'approach':
      case 'search':
        // Still on edge from the last one.
        return this.charge(copy(at));
      case 'charge':
        // It runs out its charge at the last noise it heard in time; later ones are only remembered.
        if (this.clock < HUNT.chargeLimit) this.noise = copy(at);
        this.remember(at);
        return;
      case 'attack':
        // Its head comes up from the vessel: one noise is a warning here too.
        this.noise = copy(at);
        this.remember(at);
        this.enter('alert');
        this.d.body.warn(this.noise);
        this.d.voice('growl');
        return;
      case 'alert':
        if (this.clock < HUNT.warnGrace) return;
        return this.charge(copy(at));
    }
  }

  /** A loud machine (the grow lights cut): it turns to it, comes to see, and searches near it, never on top of it. */
  hearMachine(at: Readonly<P3>): void {
    if (this.mode !== 'patrol' && this.mode !== 'listen' && this.mode !== 'revisit' && this.mode !== 'search' && this.mode !== 'investigate' && this.mode !== 'route') return;
    this.machine = copy(at);
    this.noise = copy(at);
    this.enter('investigate');
    this.stage = 'turn';
    this.d.body.warn(this.machine);
    this.d.voice('growl');
  }

  /**
   * The pumps call it (D3): it walks `waypoints` in order, listens at the end and joins its loop from there. A noise of the
   * player's breaks it off under the usual rules. While it is after the player or the vessel the route waits, and is
   * taken in place of its next return to the loop.
   */
  followRoute(waypoints: readonly Readonly<P3>[]): void {
    if (waypoints.length === 0) return;
    const route = waypoints.map(copy);
    const calm = this.mode === 'patrol' || this.mode === 'listen' || this.mode === 'revisit' || this.mode === 'investigate' || this.mode === 'route';
    if (!calm || this.tank) {
      this.pendingRoute = route;
      return;
    }
    this.startRoute(route);
  }

  /**
   * A noise under the filter bank (D3), where it cannot go: it turns to the gap, comes to `at` on the reachable side,
   * stoops with its head toward `face` and listens, then leaves. It neither reaches in nor learns more than that it heard
   * something there. Out in the open a player it walks into is still caught.
   */
  investigateFilter(at: Readonly<P3>, face: Readonly<P3>): void {
    this.remember(face);
    this.noise = copy(face);
    if (this.mode === 'filter') {
      // Again while it listens: it listens longer, no more than that.
      this.filter!.heard = this.time;
      if (this.stage === 'listen') {
        this.clock = 0;
        this.d.voice('sniff');
      }
      return;
    }
    const fast = this.mode === 'charge';
    const calm = this.mode === 'patrol' || this.mode === 'listen' || this.mode === 'revisit' || this.mode === 'investigate' || this.mode === 'route' || this.mode === 'lured';
    if (calm && this.warningsLeft > 0) this.warnings.push(this.time);
    this.machine = null;
    this.filter = { at: copy(at), face: copy(face), heard: this.time, fast };
    this.enter('filter');
    if (fast) return this.toFilter();
    this.stage = 'turn';
    this.d.body.warn(face);
    this.d.voice('growl');
  }

  /** The vessel's valve is open (D4): it turns to the hiss, then goes to `at` and tears at `face`, hearing the whole way. */
  lureToTank(at: Readonly<P3>, face: Readonly<P3>): void {
    const already = this.tank !== null && this.luredToTank;
    this.tank = { at: copy(at), face: copy(face) };
    if (already) return;
    this.machine = null;
    this.filter = null;
    this.enter('lured');
    this.stage = 'turn';
    this.d.body.coil(face);
    this.d.voice('lured');
  }

  /** Move on by `dt` s. True once it has caught the player. */
  update(dt: number, player: Readonly<P3> | null): boolean {
    this.clock += dt;
    this.time += dt;
    this.step(dt);
    if (this.leaving && flat(this.d.body.pos, this.leaving) >= HUNT.catchRadius + HUNT.bumpRadius) this.leaving = null;
    if (!player || !this.catches(player)) return false;
    this.d.voice('catch');
    return true;
  }

  private catches(player: Readonly<P3>): boolean {
    const b = this.d.body.pos;
    if (Math.abs(player.y - b.y) > HUNT.floorGap) return false;
    const d = flat(player, b);
    let reach: number = HUNT.catchRadius;
    if (this.mode === 'warn') return false;
    if (this.mode === 'filter') {
      if (this.stage !== 'walk') return false;
      reach = HUNT.bumpRadius;
    } else if (this.leaving) {
      // Walking away from the gap past the player still under it.
      reach = HUNT.bumpRadius;
    }
    return d <= reach && (this.d.contact?.(b, player) ?? true);
  }

  private step(dt: number): void {
    const body = this.d.body;
    switch (this.mode) {
      case 'patrol':
        if (!body.done) return;
        // At its point, or nowhere to go for a while.
        if (this.planned === null) {
          if (this.clock >= HUNT.blocked) this.walkOn();
          return;
        }
        if ((this.loop[this.next]?.listen ?? 0) > 0) this.listen();
        else this.walkOn();
        return;
      case 'listen':
        if (this.clock < (this.loop[this.next]?.listen ?? 0)) return;
        if (!this.revisit()) this.walkOn();
        return;
      case 'warn':
        if (this.clock < (this.lunge ? HUNT.snapSeconds : HUNT.warnSeconds)) return;
        if (this.lunge) this.charge(this.noise);
        else this.approach();
        return;
      case 'approach':
        if (!body.done) return;
        this.enter('search');
        body.search(body.pos, HUNT.searchRadius, this.tank ? HUNT.vesselSearchSeconds : HUNT.searchSeconds, HUNT.patrolSpeed, (a, b) => this.clearOf(a, b, this.noise, this.avoid()));
        this.d.voice('sniff');
        return;
      case 'search':
        if (body.done) this.rejoin();
        return;
      case 'revisit':
        if (!this.arrived) {
          if (!body.done) return;
          this.arrived = true;
          this.clock = 0;
          body.stand();
          this.d.voice('sniff');
          return;
        }
        if (this.clock >= HUNT.revisitListen) this.rejoin();
        return;
      case 'investigate':
        return this.investigate();
      case 'route':
        if (this.stage === 'walk') {
          if (!body.done) return;
          this.pendingRoute = null;
          this.stage = 'listen';
          this.clock = 0;
          body.stand();
          this.d.voice('sniff');
          return;
        }
        if (this.clock >= HUNT.routeListen) {
          this.rejoin();
        }
        return;
      case 'filter':
        return this.atFilter();
      case 'charge':
        this.replan -= dt;
        if (this.replan <= 0 && this.planned && flat(this.planned, this.noise) > HUNT.retarget) this.run();
        if (!body.done) return;
        this.enter('search');
        // No way to the noise: it noses about where it had to stop, never toward the place it cannot reach.
        body.search(this.reached ? this.noise : body.pos, HUNT.searchRadius, this.tank ? HUNT.vesselSearchSeconds : HUNT.chargeSearchSeconds, HUNT.patrolSpeed, (a, b) => this.d.direct?.(a, b) ?? true);
        this.d.voice('sniff');
        return;
      case 'lured':
        if (this.stage === 'turn') {
          if (this.clock < HUNT.lureTurn) return;
          this.stage = 'walk';
          this.walkToVessel();
          return;
        }
        if (body.done) {
          if (apart(body.pos, this.tank!.at) < 1.6) this.attack();
          else this.walkToVessel();
        }
        return;
      case 'alert':
        // Nothing more: back to tearing at the vessel.
        if (this.clock >= HUNT.tankAlertSeconds) this.attack();
        return;
      case 'attack':
        return;
    }
  }

  /** At the vessel, tearing at it. */
  private attack(): void {
    this.enter('attack');
    this.d.body.attack(this.tank!.face);
  }

  /** The blackout's console: hold and growl, walk up short of it, search clear of it, back to the loop. */
  private investigate(): void {
    const body = this.d.body;
    const machine = this.machine!;
    if (this.stage === 'turn') {
      if (this.clock < HUNT.machineHold) return;
      // The warning includes a step toward the sound. Time the remaining
      // route from the settled feet, even if that turn crossed a nav edge.
      const walk = Math.max(0, routeLength(body.pos, this.way(machine)) - HUNT.machineShort);
      this.holdBack = HUNT.machineSeconds - walk / HUNT.machineSpeed;
      this.stage = 'hold';
    }
    switch (this.stage) {
      case 'hold': {
        if (this.clock < this.holdBack) return;
        this.stage = 'walk';
        const from = body.pos;
        const way = this.d.plan(from, machine);
        if (way && flat(from, machine) > HUNT.machineShort + 0.3) body.walk(cutShort(from, way, HUNT.machineShort), HUNT.machineSpeed);
        else body.stand();
        return;
      }
      case 'walk':
        if (!body.done) return;
        this.stage = 'search';
        body.search(body.pos, HUNT.searchRadius, HUNT.searchSeconds, HUNT.patrolSpeed, (a, b) => this.clearOf(a, b, machine, HUNT.machineAvoid));
        this.d.voice('sniff');
        return;
      case 'search':
        if (body.done) this.rejoin();
        return;
    }
  }

  /** The filter gap: turn, go to the reachable side, stoop and listen, leave. */
  private atFilter(): void {
    const body = this.d.body;
    const f = this.filter!;
    switch (this.stage) {
      case 'turn':
        if (this.clock >= HUNT.filterTurn) this.toFilter();
        return;
      case 'walk':
        if (!body.done) return;
        this.stage = 'listen';
        this.clock = 0;
        body.stoop(f.face);
        this.d.voice('sniff');
        return;
      default:
        if (this.clock < HUNT.filterListen) return;
        this.filter = null;
        this.leaving = copy(body.pos);
        this.rejoin();
    }
  }

  private toFilter(): void {
    const f = this.filter!;
    this.stage = 'walk';
    const from = this.d.body.pos;
    // No way to the opening: it listens from where it is.
    const way = flat(from, f.at) < 0.2 ? null : this.d.plan(from, f.at);
    if (!way) return this.d.body.stand();
    if (f.fast) this.d.body.charge(way, HUNT.chargeSpeed);
    else this.d.body.walk(way, HUNT.searchSpeed);
  }

  private startRoute(route: P3[]): void {
    this.machine = null;
    this.enter('route');
    this.stage = 'walk';
    const from = this.d.body.pos;
    let way: P3[] = route;
    if (this.d.direct && !this.d.direct(from, route[0]!)) {
      const lead = this.d.plan(from, route[0]!);
      if (!lead) return this.rejoin();
      way = [...lead.map(copy), ...route.slice(1)];
    }
    // Keep the destination if a warning interrupts this descent. On rejoin
    // plan from the new feet, never march back up to the head of the ramp.
    this.pendingRoute = [copy(route[route.length - 1]!)];
    this.d.body.charge(way, HUNT.routeSpeed);
  }

  private enter(mode: HuntMode): void {
    this.mode = mode;
    this.clock = 0;
  }

  private listen(): void {
    this.enter('listen');
    this.d.body.stand();
  }

  /** To the next point of its loop. */
  private walkOn(): void {
    this.next = (this.next + 1) % Math.max(1, this.loop.length);
    this.walkToNext();
  }

  private walkToNext(way?: readonly P3[] | null): void {
    this.enter('patrol');
    const to = this.loop[this.next];
    const route = way !== undefined ? way : to ? this.d.plan(this.d.body.pos, to.pos) : null;
    this.planned = route && to ? { ...to.pos } : null;
    if (route) this.d.body.walk(route, HUNT.patrolSpeed);
  }

  /** Back to the open vessel if it has one, else down a route the pumps gave it, else to the nearest point of its loop it can reach. */
  private rejoin(): void {
    this.machine = null;
    this.filter = null;
    if (this.tank) return this.backToTank();
    if (this.pendingRoute) {
      const route = this.pendingRoute;
      this.pendingRoute = null;
      return this.startRoute(route);
    }
    const from = this.d.body.pos;
    const order = this.loop.map((_, i) => i).sort((a, b) => apart(this.loop[a]!.pos, from) - apart(this.loop[b]!.pos, from));
    for (const i of order) {
      const way = this.d.plan(from, this.loop[i]!.pos);
      if (!way) continue;
      this.next = i;
      return this.walkToNext(way);
    }
    // Nowhere it can reach yet: it waits, then tries along the loop.
    this.next = order[0] ?? 0;
    this.walkToNext(null);
  }

  /** The hiss still calls it: back it goes, listening all the way. */
  private backToTank(): void {
    this.enter('lured');
    this.stage = 'walk';
    this.walkToVessel();
  }

  private walkToVessel(): void {
    const path = this.d.plan(this.d.body.pos, this.tank!.at);
    if (path && routeLength(this.d.body.pos, path) > 13) this.d.body.charge(path, HUNT.chargeSpeed);
    else if (path) this.d.body.walk(path, HUNT.lureSpeed);
    else {
      // A moving gate can temporarily seal a leg. Retry after a turn instead
      // of walking through steel or treating a failed plan as arrival.
      this.stage = 'turn';
      this.clock = 0;
      this.d.body.stand();
    }
  }

  /** Something heard while it was calm: a warning while it has one to give, else a snap and a charge. */
  private alarm(at: P3): void {
    this.short = this.knows(at) ? HUNT.closeShort : HUNT.searchShort;
    this.noise = at;
    this.remember(at);
    this.leaving = null;
    this.lunge = this.warningsLeft <= 0;
    if (!this.lunge) this.warnings.push(this.time);
    this.enter('warn');
    this.d.body.warn(at);
    this.d.voice('growl');
  }

  /** It has heard the player near here before. */
  private knows(at: Readonly<P3>): boolean {
    return this.recent().some((h) => apart(h.at, at) <= HUNT.learnRadius);
  }

  private recent(): Heard[] {
    this.heard = this.heard.filter((h) => this.time - h.t < HUNT.memorySeconds);
    return this.heard;
  }

  /** Keep `at` as a place it heard the player; the same place again is fresh again, and worth another look. */
  private remember(at: Readonly<P3>): void {
    const same = this.recent().find((h) => apart(h.at, at) <= HUNT.samePlace);
    if (same) {
      same.at = copy(at);
      same.t = this.time;
      same.revisited = false;
      return;
    }
    this.heard.push({ at: copy(at), t: this.time, revisited: false });
    if (this.heard.length > HUNT.memorySize) this.heard.shift();
  }

  /** At the end of a listening stop: back for a second look at the latest place it heard him, if one is due and in range. */
  private revisit(): boolean {
    const from = this.d.body.pos;
    let pick: Heard | null = null;
    for (const h of this.recent()) {
      if (h.revisited || this.time - h.t < HUNT.revisitAfter || apart(h.at, from) > HUNT.revisitRange) continue;
      if (!pick || h.t > pick.t) pick = h;
    }
    if (!pick) return false;
    for (const h of this.heard) if (apart(h.at, pick.at) <= HUNT.learnRadius) h.revisited = true;
    this.noise = copy(pick.at);
    this.short = HUNT.closeShort;
    this.enter('revisit');
    this.arrived = false;
    const way = this.d.plan(from, this.noise);
    if (way && flat(from, this.noise) > this.short + 0.3) this.d.body.walk(cutShort(from, way, this.short), HUNT.searchSpeed);
    else this.d.body.stand();
    return true;
  }

  /** A quiet look at where the noise was, stopping short of it: nearer where it has heard him before. */
  private approach(): void {
    const from = this.d.body.pos;
    const d = flat(from, this.noise);
    this.enter('approach');
    if (d <= this.short + 0.3) return this.d.body.stand();
    const way = this.d.plan(from, this.noise);
    if (!way) return this.d.body.stand();
    this.d.body.walk(cutShort(from, way, this.short), HUNT.searchSpeed);
  }

  /** How near its search legs may pass the noise (m): never within reach of a player frozen on it. */
  private avoid(): number {
    return Math.max(this.short - 0.6, HUNT.searchAvoid);
  }

  /** A search leg it may take: walkable, and not within `r` of `spot`. */
  private clearOf(a: Readonly<P3>, b: Readonly<P3>, spot: Readonly<P3>, r: number): boolean {
    if (this.d.direct && !this.d.direct(a, b)) return false;
    for (let t = 0; t <= 1.0001; t += 0.2) {
      if (Math.hypot(a.x + (b.x - a.x) * t - spot.x, a.z + (b.z - a.z) * t - spot.z) < r) return false;
    }
    return true;
  }

  private charge(at: Readonly<P3>): void {
    this.leaving = null;
    this.noise = copy(at);
    this.remember(at);
    this.enter('charge');
    this.d.voice('charge');
    this.run();
  }

  private run(): void {
    this.replan = HUNT.replan;
    this.planned = { ...this.noise };
    const way = this.d.plan(this.d.body.pos, this.noise);
    this.reached = way !== null;
    // No way there (under a machine, up in a corner of the mesh): it holds where it is and noses about.
    if (way) this.d.body.charge(way, HUNT.chargeSpeed);
    else this.d.body.stand();
  }

  private way(to: Readonly<P3>): readonly P3[] {
    return this.d.plan(this.d.body.pos, to) ?? [{ ...to }];
  }
}

/** `way` from `from`, ending `short` m before its end. */
export function cutShort(from: Readonly<P3>, way: readonly Readonly<P3>[], short: number): P3[] {
  const keep = routeLength({ ...from }, way.map((p) => ({ ...p }))) - short;
  const out: P3[] = [];
  let s = 0;
  let prev: Readonly<P3> = from;
  for (const p of way) {
    const len = flat(prev, p);
    if (s + len >= keep) {
      const t = len > 1e-6 ? Math.max(0, keep - s) / len : 0;
      out.push({ x: prev.x + (p.x - prev.x) * t, y: prev.y + (p.y - prev.y) * t, z: prev.z + (p.z - prev.z) * t });
      return out;
    }
    out.push({ ...p });
    s += len;
    prev = p;
  }
  return out;
}
