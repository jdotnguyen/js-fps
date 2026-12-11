import type { P3 } from '../../../ai/nav.ts';
import type { LoopStop } from './loops.ts';
import { routeLength } from './stalkerPath.ts';

/**
 * What the Conservatory's blind Stalker does during the stealth (ep03-conservatory-blackout D5-D8): it walks its loop and
 * listens, warns at the first noise, charges at the second, searches, goes for the open tank valve and for the two optional
 * machines. It picks behaviours and leaves the moving to `StalkerMover`, so the rules are tested without a model or a level.
 */

export const HUNT = {
  /** Walking its loop, and coming up to a quiet noise (m/s). */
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
  /** Touching the player kills (m across). */
  catchRadius: 1.45,
  /** It takes at least this long to reach the open valve (s), and the hiss takes this long to build. */
  lureSeconds: 8,
  hissSeconds: 3,
  /** The box and the irrigation valve: it reaches them no sooner than this (s), so whoever set one off can get clear. */
  drawSeconds: 6,
  /** On the tank's own pad its claws reach the player from this far (m). */
  attackRadius: 2.6,
  /** Seconds it waits where it is when it has no way to go, before it tries the next. */
  blocked: 2,
  /** D7: how long the box sparks before its charge is ready, how long the shock holds it, and its pace after it. */
  boxArm: 3,
  shockSeconds: 3.2,
  shockedPace: 0.7,
  /** It stands this near the box when the shock takes it (m). */
  boxReach: 1.2,
  /** D7: how long the burst valve holds it and covers the player, and what that noise leaves of its hearing. */
  valveSeconds: 20,
  valveHearing: 0.5,
  /** A restart puts it at least this far from the player (m). */
  startGap: 12,
} as const;

export type HuntMode = 'patrol' | 'listen' | 'warn' | 'charge' | 'approach' | 'search' | 'box' | 'shocked' | 'valve' | 'lured' | 'attack';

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
  search(center: Readonly<P3>, radius: number, seconds: number, speed: number, canReach?: (a: Readonly<P3>, b: Readonly<P3>) => boolean): void;
  attack(at: Readonly<P3>): void;
}

/** A loop stop with its place in the room. */
export interface LoopPoint extends LoopStop {
  readonly pos: Readonly<P3>;
}

/** Its voice, for the encounter to play: the growl of a warning, the roar into a charge, what the valve and the shock get. */
export type HuntVoice = 'growl' | 'charge' | 'lured' | 'shocked' | 'sniff' | 'catch';

export interface HunterDeps {
  readonly body: HunterBody;
  /** The way round the trees, or null when there is none (it waits; the valve's pull takes it straight there instead). */
  plan(from: Readonly<P3>, to: Readonly<P3>): readonly P3[] | null;
  direct?(from: Readonly<P3>, to: Readonly<P3>): boolean;
  voice(kind: HuntVoice): void;
}

const flat = (a: Readonly<P3>, b: Readonly<P3>): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The place on `loop` to restart from: the listening stop farthest from the player, or any point if no stop is clear of him. */
export function startPoint(loop: readonly LoopPoint[], player: Readonly<P3> | null): number {
  if (!player) return 0;
  const far = (i: number): number => flat(loop[i]!.pos, player);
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

export class Hunter {
  mode: HuntMode = 'patrol';
  private readonly d: HunterDeps;
  private loop: readonly LoopPoint[] = [];
  /** The loop point it walks to, or stands at. */
  private next = 0;
  private clock = 0;
  private noise: P3 = { x: 0, y: 0, z: 0 };
  private planned: P3 | null = null;
  private replan = 0;
  private lameness = 1;
  /** The place a lure pulls it to, the thing it faces there, and how long it still holds back before it sets off. */
  private pull: { at: P3; face: P3 } | null = null;
  private holdBack = 0;
  private leftCover = 0;

  constructor(deps: HunterDeps) {
    this.d = deps;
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

  /** On `loop` from where it stands now: from its nearest point (the walk-past's end, a new step). */
  join(loop: readonly LoopPoint[]): void {
    this.loop = loop;
    if (this.mode === 'patrol' || this.mode === 'listen') this.rejoin();
  }

  clear(): void {
    this.mode = 'patrol';
    this.clock = 0;
    this.planned = null;
    this.pull = null;
    this.holdBack = 0;
    this.leftCover = 0;
    this.lameness = 1;
    this.d.body.limp = 0;
  }

  /** It is at the tank, tearing at it: the breaker blows it now. */
  get atTank(): boolean {
    return this.mode === 'attack';
  }

  get luredToTank(): boolean {
    return this.mode === 'lured' || this.mode === 'attack';
  }

  /** It is on to something: the hunting music plays (D12). */
  get roused(): boolean {
    return this.mode === 'warn' || this.mode === 'charge' || this.mode === 'attack';
  }

  /** It is after a noise or a machine rather than on its loop. */
  get hunting(): boolean {
    return this.mode !== 'patrol' && this.mode !== 'listen';
  }

  get shocked(): boolean {
    return this.lameness < 1;
  }

  /** What is left of its hearing: halved while the burst valve roars beside it, none while something else has it. */
  get hearing(): number {
    if (this.luredToTank || this.mode === 'shocked' || this.mode === 'box') return 0;
    return this.leftCover > 0 ? HUNT.valveHearing : 1;
  }

  /** Seconds the burst valve still covers the player. */
  get cover(): number {
    return this.leftCover;
  }

  /** A sound of the player's it heard (the caller has judged the distance, with `hearing`). */
  hear(at: Readonly<P3>): void {
    if (this.hearing <= 0) return;
    switch (this.mode) {
      case 'patrol':
      case 'listen':
      case 'valve':
        this.noise = { x: at.x, y: at.y, z: at.z };
        this.enter('warn');
        this.d.body.warn(this.noise);
        this.d.voice('growl');
        return;
      case 'warn':
        if (this.clock < HUNT.warnGrace) return;
        this.noise = { x: at.x, y: at.y, z: at.z };
        this.charge();
        return;
      case 'approach':
      case 'search':
        // Still on edge from the last one.
        this.noise = { x: at.x, y: at.y, z: at.z };
        this.charge();
        return;
      case 'charge':
        this.noise = { x: at.x, y: at.y, z: at.z };
        return;
    }
  }

  /** The tank's valve is open (D6): it comes to `at` and tears at `face`, no sooner than `HUNT.lureSeconds` from now. */
  lureToTank(at: Readonly<P3>, face: Readonly<P3>): void {
    this.enter('lured');
    this.pull = { at: { ...at }, face: { ...face } };
    this.holdBack = Math.max(HUNT.hissSeconds * 0.5, this.spare(at, HUNT.lureSeconds));
    // It has the time: it roars and drops toward the hiss first.
    this.d.body.coil(face);
    this.d.voice('lured');
  }

  /** How long it has to wait to reach `at` no sooner than `seconds` from now (s). */
  private spare(at: Readonly<P3>, seconds: number): number {
    return seconds - routeLength(this.d.body.pos, this.way(at)) / (HUNT.chargeSpeed * this.lameness);
  }

  /** Off to its pull, once it has waited out any time to spare: it turns on the sound and growls first. */
  private drawn(): void {
    this.holdBack = this.spare(this.pull!.at, HUNT.drawSeconds);
    if (this.holdBack <= 0) return this.rush();
    this.d.body.coil(this.pull!.face);
    this.d.voice('growl');
  }

  private rush(): void {
    this.d.body.charge(this.way(this.pull!.at), HUNT.chargeSpeed * this.lameness);
    this.d.voice('charge');
  }

  /** At the tank already, tearing at it (a restore has no use for it; a test and the lure's end do). */
  private attack(): void {
    this.enter('attack');
    this.d.body.attack(this.pull!.face);
  }

  /** The electrical box sparks (D7): it comes to `at`, and the shock takes it there. */
  drawToBox(at: Readonly<P3>, face: Readonly<P3>): void {
    if (this.luredToTank) return;
    this.enter('box');
    this.pull = { at: { ...at }, face: { ...face } };
    this.drawn();
  }

  /** The irrigation valve bursts (D7): it comes to `at` and searches there, half deaf. */
  drawToValve(at: Readonly<P3>): void {
    if (this.luredToTank || this.mode === 'shocked') return;
    this.enter('valve');
    this.pull = { at: { ...at }, face: { ...at } };
    this.leftCover = HUNT.valveSeconds;
    this.drawn();
  }

  /**
   * Move on by `dt` s. `onPad`: the player is on the tank's own pad, the one dangerous place while the tank has it. True
   * once it has caught the player.
   */
  update(dt: number, player: Readonly<P3> | null, onPad = false): boolean {
    this.clock += dt;
    this.leftCover = Math.max(0, this.leftCover - dt);
    this.step(dt);
    if (!player || !this.catches(player, onPad)) return false;
    this.d.voice('catch');
    return true;
  }

  private catches(player: Readonly<P3>, onPad: boolean): boolean {
    const b = this.d.body.pos;
    if (Math.abs(player.y - b.y) > 1.9) return false;
    const d = flat(player, b);
    switch (this.mode) {
      case 'warn':
      case 'shocked':
        return false;
      case 'lured':
        return onPad && d <= HUNT.catchRadius;
      case 'attack':
        return onPad && d <= HUNT.attackRadius;
      default:
        return d <= HUNT.catchRadius;
    }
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
        if (this.clock >= (this.loop[this.next]?.listen ?? 0)) this.walkOn();
        return;
      case 'warn':
        if (this.clock >= HUNT.warnSeconds) this.approach();
        return;
      case 'approach':
        if (!body.done) return;
        this.enter('search');
        body.search(body.pos, HUNT.searchRadius, HUNT.searchSeconds, HUNT.patrolSpeed * this.lameness, (a, b) => this.clearOfNoise(a, b));
        this.d.voice('sniff');
        return;
      case 'search':
        if (body.done) this.rejoin();
        return;
      case 'charge':
        this.replan -= dt;
        if (this.replan <= 0 && this.planned && flat(this.planned, this.noise) > HUNT.retarget) this.run();
        if (!body.done) return;
        this.enter('search');
        body.search(this.noise, HUNT.searchRadius, HUNT.chargeSearchSeconds, HUNT.patrolSpeed * this.lameness, (a, b) => this.d.direct?.(a, b) ?? true);
        this.d.voice('sniff');
        return;
      case 'box':
        if (this.waits(dt)) return;
        if (flat(body.pos, this.pull!.at) > HUNT.boxReach && !body.done) return;
        // There before the box is ready: it claws at it until it goes off.
        if (body.done && this.clock < HUNT.boxArm) return;
        if (this.clock < HUNT.boxArm) return;
        this.enter('shocked');
        this.lameness = HUNT.shockedPace;
        body.limp = 1;
        body.coil(this.pull!.face);
        this.d.voice('shocked');
        return;
      case 'shocked':
        if (this.clock >= HUNT.shockSeconds) this.rejoin();
        return;
      case 'valve':
        if (this.leftCover <= 0) return this.rejoin();
        if (this.waits(dt)) return;
        if (body.done) body.search(this.pull!.at, HUNT.searchRadius, this.leftCover, HUNT.patrolSpeed * this.lameness, (a, b) => this.d.direct?.(a, b) ?? true);
        return;
      case 'lured':
        if (this.waits(dt)) return;
        if (body.done) this.attack();
        return;
      case 'attack':
        return;
    }
  }

  /** Still holding back from its pull; it sets off as the wait runs out. */
  private waits(dt: number): boolean {
    if (this.holdBack <= 0) return false;
    this.holdBack -= dt;
    if (this.holdBack <= 0) this.rush();
    return true;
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

  private walkToNext(): void {
    this.enter('patrol');
    const to = this.loop[this.next];
    const way = to ? this.d.plan(this.d.body.pos, to.pos) : null;
    this.planned = way && to ? { ...to.pos } : null;
    if (way) this.d.body.walk(way, HUNT.patrolSpeed * this.lameness);
  }

  /** Back to the nearest point of its loop (D5), and on from there. */
  private rejoin(): void {
    this.pull = null;
    let best = 0;
    this.loop.forEach((l, i) => {
      if (flat(l.pos, this.d.body.pos) < flat(this.loop[best]!.pos, this.d.body.pos)) best = i;
    });
    this.next = best;
    this.walkToNext();
  }

  /** A quiet look at where the noise was, stopping short of it. */
  private approach(): void {
    const from = this.d.body.pos;
    const d = flat(from, this.noise);
    this.enter('approach');
    if (d <= HUNT.searchShort + 0.3) return this.d.body.stand();
    const way = this.d.plan(from, this.noise);
    if (!way) return this.d.body.stand();
    this.d.body.walk(cutShort(from, way, HUNT.searchShort), HUNT.searchSpeed * this.lameness);
  }

  /** A search leg it may take: walkable, and not over the spot a player may have frozen on. */
  private clearOfNoise(a: Readonly<P3>, b: Readonly<P3>): boolean {
    if (this.d.direct && !this.d.direct(a, b)) return false;
    for (let t = 0; t <= 1; t += 0.2) {
      if (Math.hypot(a.x + (b.x - a.x) * t - this.noise.x, a.z + (b.z - a.z) * t - this.noise.z) < HUNT.searchShort - 0.6) return false;
    }
    return true;
  }

  private charge(): void {
    this.enter('charge');
    this.d.voice('charge');
    this.run();
  }

  private run(): void {
    this.replan = HUNT.replan;
    this.planned = { ...this.noise };
    const way = this.d.plan(this.d.body.pos, this.noise);
    // No way there (a noise up in a corner of the mesh): it holds where it is and noses about.
    if (way) this.d.body.charge(way, HUNT.chargeSpeed * this.lameness);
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
