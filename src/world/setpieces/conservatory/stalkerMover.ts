import * as THREE from 'three';
import type { P3 } from '../../../ai/nav.ts';
import type { Stalker } from '../../../render/fx/stalker.ts';

/**
 * Moves the Conservatory's Stalker (ep03-conservatory-blackout D4). It picks a gait and reads the body's position back;
 * `HybridGait` moves the legs, so nothing here sets a pose or slides the root. Until the model has loaded, and for a test's
 * bare stand-in without a gait, it carries a point along the same paths at the same speeds, and hands the rest of the
 * order to the model when that arrives.
 */

/** Paths are cut this fine (m) and each piece set on the floor, so the body follows ramps and steps. */
const PATH_STEP = 0.4;
/** A turn on the spot is a step this long toward what it faces (m): the gait pivots on its feet before it goes. */
const PIVOT = 0.35;
/** Near enough to the end of a path (m). */
const ARRIVED = 0.12;
/** Feet land on the floor under them while it walks or charges. */
type Floor = (x: number, z: number, near: number) => number | null;

type Order =
  | { kind: 'stand' }
  | { kind: 'path'; points: THREE.Vector3[]; speed: number; run: boolean; snapFacing: boolean; then?: THREE.Vector3 }
  | { kind: 'coil'; at: THREE.Vector3 }
  | { kind: 'search'; center: THREE.Vector3; radius: number; left: number; speed: number; canReach?: (a: THREE.Vector3, b: THREE.Vector3) => boolean }
  | { kind: 'attack'; at: THREE.Vector3; blows: number };

const flat = (a: Readonly<P3>, b: Readonly<P3>): number => Math.hypot(a.x - b.x, a.z - b.z);

export class StalkerMover {
  readonly pos = new THREE.Vector3();
  yaw = 0;
  /** Metres walked since the last `place`. */
  walked = 0;
  private stalker: Stalker | null = null;
  private order: Order = { kind: 'stand' };
  /** The stand-in's way along a path. */
  private cursor = 1;
  private finished = true;
  private lame = 0;
  private readonly floor: Floor;
  private readonly prev = new THREE.Vector3();

  constructor(floor: Floor) {
    this.floor = floor;
  }

  /** The model has loaded (or gone): it stands where the stand-in stands and takes up its order. */
  bind(stalker: Stalker | null): void {
    this.stalker = stalker;
    if (!stalker) return;
    const gait = this.gait;
    if (!gait) {
      stalker.root.position.copy(this.pos);
      stalker.root.rotation.y = this.yaw;
      stalker.rig.setPose('standing_prowl');
      stalker.rig.resetSprings();
      return;
    }
    gait.limp = this.lame;
    gait.placeAt(this.pos, this.yaw);
    const o = this.order;
    if (o.kind === 'path' && !this.finished) this.start({ ...o, points: [this.pos.clone(), ...o.points.slice(this.cursor)] });
    else if (o.kind !== 'path') this.start(o);
  }

  /** It has reached the end of its path, or its search is over. */
  get done(): boolean {
    return this.finished;
  }

  /** 0 sound, 1 a full limp. */
  set limp(value: number) {
    this.lame = value;
    if (this.gait) this.gait.limp = value;
  }

  private get gait(): Stalker['gait'] | null {
    return this.stalker?.gait ?? null;
  }

  /** Put it down at `at` facing `yaw`, standing. */
  place(at: Readonly<P3>, yaw: number): void {
    this.pos.set(at.x, at.y, at.z);
    this.prev.copy(this.pos);
    this.yaw = yaw;
    this.walked = 0;
    this.order = { kind: 'stand' };
    this.finished = true;
    if (!this.stalker) return;
    if (this.gait) {
      this.gait.placeAt(this.pos, yaw);
      this.stalker.rig.setLookTarget(null);
    } else {
      this.stalker.root.position.copy(this.pos);
      this.stalker.root.rotation.y = yaw;
    }
  }

  /** It stops driving the body: feet, hands and stride let go, so a pose alone holds it. The next `place` takes it up again. */
  letGo(): void {
    this.order = { kind: 'stand' };
    this.finished = true;
    this.gait?.stop();
  }

  /** Walk `points` in order; `snapFacing` faces the first at once (the walk-past, whose timing is fixed). */
  walk(points: readonly Readonly<P3>[], speed: number, snapFacing = false): void {
    this.start({ kind: 'path', points: this.path(points), speed, run: false, snapFacing });
  }

  /** Charge along `points` (3.5-5 m/s). */
  charge(points: readonly Readonly<P3>[], speed: number): void {
    this.start({ kind: 'path', points: this.path(points), speed, run: true, snapFacing: false });
  }

  /** Change a charge's way without breaking its stride more than it must. */
  stand(): void {
    if (this.order.kind === 'stand') return;
    this.start({ kind: 'stand' });
  }

  /** Its head snaps to `at`; it turns to face it on its feet, then coils low and stays there until the next order. */
  warn(at: Readonly<P3>): void {
    const to = new THREE.Vector3(at.x, at.y + 1, at.z);
    this.gait?.snap(to);
    this.turnLow(at, to);
  }

  /**
   * Turn to `at` on its feet and drop into the low coil with its head toward `at` itself, not above it: the listening
   * stoop at the filter gap (ep03-rootworks-to-relay D3). It holds there until the next order.
   */
  stoop(at: Readonly<P3>): void {
    this.turnLow(at, new THREE.Vector3(at.x, at.y, at.z));
  }

  /** A short step toward `at` (the gait pivots on its feet), then the coil, looking at `look`. */
  private turnLow(at: Readonly<P3>, look: THREE.Vector3): void {
    const d = flat(this.pos, at) || 1;
    const aim = { x: this.pos.x + ((at.x - this.pos.x) / d) * PIVOT, y: this.pos.y, z: this.pos.z + ((at.z - this.pos.z) / d) * PIVOT };
    this.start({ kind: 'path', points: this.path([aim]), speed: 0.7, run: false, snapFacing: false, then: look });
  }

  /** Drop low toward `at` at once, from any motion, and hold. */
  coil(at: Readonly<P3>): void {
    this.start({ kind: 'coil', at: new THREE.Vector3(at.x, at.y + 1, at.z) });
  }

  /** Nose about within `radius` of `center` for `seconds`. */
  search(center: Readonly<P3>, radius: number, seconds: number, speed: number, canReach?: (a: Readonly<P3>, b: Readonly<P3>) => boolean): void {
    this.start({ kind: 'search', center: new THREE.Vector3(center.x, this.pos.y, center.z), radius, left: seconds, speed, ...(canReach ? { canReach } : {}) });
  }

  /** Tear at `at` with both claws, blow after blow, until the next order. */
  attack(at: Readonly<P3>): void {
    this.start({ kind: 'attack', at: new THREE.Vector3(at.x, at.y, at.z), blows: 0 });
  }

  /** `points` from where it stands, cut fine and set on the floor. */
  private path(points: readonly Readonly<P3>[]): THREE.Vector3[] {
    const out = [this.pos.clone()];
    for (const p of points) {
      const a = out.at(-1)!;
      const n = Math.max(1, Math.ceil(flat(a, p) / PATH_STEP));
      if (flat(a, p) < 1e-3) continue;
      const from = a.clone();
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const q = new THREE.Vector3(from.x + (p.x - from.x) * t, from.y + (p.y - from.y) * t, from.z + (p.z - from.z) * t);
        // A ramp or a step shows in the floor; without one (no colliders) the height runs straight between the points.
        q.y = this.floor(q.x, q.z, Math.max(out.at(-1)!.y, q.y)) ?? q.y;
        out.push(q);
      }
    }
    return out;
  }

  private start(order: Order): void {
    this.order = order;
    this.cursor = 1;
    this.finished = order.kind === 'stand' || order.kind === 'coil';
    if (order.kind === 'path' && order.points.length < 2) this.finished = true;
    const gait = this.gait;
    if (!gait) return;
    if (!(order.kind === 'path' && order.then) && order.kind !== 'coil') this.stalker!.rig.setLookTarget(null);
    switch (order.kind) {
      case 'stand':
        // It settles out of a walk on its own feet: a last short step, never a snap into the stand.
        if (gait.active) gait.prowl([this.pos.clone(), this.ahead(0.2)], 0.5, { followFloor: this.floor });
        return;
      case 'path': {
        if (order.points.length < 2) return;
        const opts = { snapFacing: order.snapFacing, followFloor: this.floor };
        if (order.run) gait.charge(order.points, order.speed, opts);
        else gait.prowl(order.points, order.speed, opts);
        return;
      }
      case 'coil':
        gait.coil(order.at);
        return;
      case 'search':
        gait.search(order.center, order.radius, order.left, { speed: order.speed, ...(order.canReach ? { canReach: order.canReach } : {}) });
        return;
      case 'attack':
        gait.flail(order.at);
        return;
    }
  }

  private ahead(d: number): THREE.Vector3 {
    return new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * d, this.pos.y, this.pos.z + Math.cos(this.yaw) * d);
  }

  /** Move on by `dt` seconds. */
  update(dt: number): void {
    this.prev.copy(this.pos);
    if (this.stalker && this.gait) this.updateBody(dt);
    else this.updateStandIn(dt);
    this.walked += flat(this.prev, this.pos);
  }

  private updateBody(dt: number): void {
    const s = this.stalker!;
    const gait = s.gait;
    s.update(dt);
    const o = this.order;
    this.pos.x = s.root.position.x;
    this.pos.z = s.root.position.z;
    // The root bobs with the stride; the body's floor is the path's.
    const under = this.floor(this.pos.x, this.pos.z, this.pos.y);
    if (under !== null) this.pos.y = under;
    else if (o.kind === 'path' && o.points.length > 1) this.pos.y = this.heightOn(o.points);
    this.yaw = s.root.rotation.y;
    if (o.kind === 'path' && !this.finished) {
      if (gait.mode !== 'prowl' && gait.mode !== 'charge') {
        this.finished = true;
        if (o.then) gait.coil(o.then);
      } else if (!o.then && flat(this.pos, o.points.at(-1)!) < ARRIVED) this.finished = true;
    } else if (o.kind === 'search' && !gait.active) this.finished = true;
    else if (o.kind === 'attack' && !gait.active) {
      // A flail onto the metal, then a frantic sweep over it, and again.
      o.blows++;
      if (o.blows % 3 === 2) gait.sweep(s.acts);
      else gait.flail(o.at);
    }
  }

  /** The path's height beside where it is (no colliders to ask). */
  private heightOn(points: readonly THREE.Vector3[]): number {
    let best = points[0]!;
    for (const p of points) if (flat(p, this.pos) < flat(best, this.pos)) best = p;
    return best.y;
  }

  private updateStandIn(dt: number): void {
    const o = this.order;
    if (o.kind === 'search' && !this.finished) {
      o.left -= dt;
      if (o.left <= 0) this.finished = true;
    } else if (o.kind === 'path' && !this.finished) {
      let left = o.speed * dt;
      while (left > 0 && this.cursor < o.points.length) {
        const next = o.points[this.cursor]!;
        const d = flat(this.pos, next);
        if (d > 1e-4) this.yaw = Math.atan2(next.x - this.pos.x, next.z - this.pos.z);
        if (d <= left) {
          this.pos.copy(next);
          this.cursor++;
          left -= d;
        } else {
          this.pos.lerp(next, left / d);
          left = 0;
        }
      }
      if (this.cursor >= o.points.length) this.finished = true;
    }
    if (this.stalker) {
      this.stalker.root.position.copy(this.pos);
      this.stalker.root.rotation.y = this.yaw;
      this.stalker.rig.update(dt);
    }
  }
}
