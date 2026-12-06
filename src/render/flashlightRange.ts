import * as THREE from 'three';

/**
 * Close-range flashlight dimming (player-flashlight "The beam dims on close surfaces"; ep01-playthrough-audit D17).
 * The beam's centre is probed a few times a second; while the surface it lands on is nearer than `NEAR_REF`, the
 * light is scaled so that surface gets no more light than it would at `NEAR_REF`. The scale is smoothed (faster down
 * than up), so sweeping past a doorframe eases rather than pops. Colour, angle, decay and shadow are left alone.
 */

/**
 * Distance (m) inside which the beam dims: the light on the beam's centre is capped at its value here. Tuned in the browser
 * (ep01-playthrough-audit 3.5): at 1.6 m the beam's hot spot still blew Okafor's white lab coat out under bloom at 0.7-1.5 m.
 */
export const NEAR_REF = 2.6;
/** Below this the dimming stops falling (the cap holds from here out). */
export const NEAR_MIN = 0.5;
/** Inside this distance (m) the beam gets only `NEAR_GAIN` of what the cap leaves; it eases back to full by `NEAR_REF` (ep01-playthrough-audit D22). */
export const NEAR_HALF = 1.3;
/** The extra close-range factor on the beam, half strength. */
export const NEAR_GAIN = 0.5;
/** Scene seconds between probes (~10 Hz). */
export const PROBE_INTERVAL = 0.1;
/** Smoothing time constants (s): dimming is quicker than brightening, so a near wall never flashes white. */
export const DIM_TAU = 0.08;
export const BRIGHTEN_TAU = 0.2;
/** Longest frame step the smoothing takes, so a hitch eases instead of snapping. */
export const MAX_STEP = 1 / 30;

/**
 * Scale on the beam's intensity for a surface `d` metres away at its centre. With inverse-square decay the light on that
 * surface is `I·s/d²`; for `d < NEAR_REF` this makes it `I/NEAR_REF²` (and less below `NEAR_MIN`), and it never rises
 * as the surface comes closer. Up close it is a further `NEAR_GAIN` weaker (full below `NEAR_HALF`, eased to 1 at `NEAR_REF`).
 */
export function nearScale(d: number): number {
  if (!(d < NEAR_REF)) return 1;
  const k = Math.max(d, NEAR_MIN) / NEAR_REF;
  const t = Math.min(1, Math.max(0, (d - NEAR_HALF) / (NEAR_REF - NEAR_HALF)));
  return k * k * (NEAR_GAIN + (1 - NEAR_GAIN) * t * t * (3 - 2 * t));
}

/** Distance (m) to the surface at the beam's centre, or null when nothing is in range. */
export type RangeProbe = () => number | null;

/** Throttled probe plus asymmetric smoothing of the dimming scale. */
export class FlashlightRange {
  /** The smoothed scale applied to the beam (1 = full strength). */
  scale = 1;
  private goal = 1;
  private sinceProbe = Infinity;
  private snap = true;
  private readonly probe: RangeProbe;
  private readonly interval: number;

  constructor(probe: RangeProbe, interval = PROBE_INTERVAL) {
    this.probe = probe;
    this.interval = interval;
  }

  /** Advance by `dt` scene seconds; probes at most once per interval. Returns the smoothed scale. */
  update(dt: number): number {
    this.sinceProbe += dt;
    if (this.sinceProbe >= this.interval) {
      this.sinceProbe = 0;
      const d = this.probe();
      this.goal = d === null ? 1 : nearScale(d);
    }
    if (this.snap) {
      // First frame after the beam was dark: nothing is lit yet, so jump straight to the right level.
      this.snap = false;
      this.scale = this.goal;
      return this.scale;
    }
    const step = Math.min(Math.max(dt, 0), MAX_STEP);
    const tau = this.goal < this.scale ? DIM_TAU : BRIGHTEN_TAU;
    this.scale += (this.goal - this.scale) * (1 - Math.exp(-step / tau));
    return this.scale;
  }

  /** The beam is dark: stop probing, and probe and settle at once when it comes back on. */
  idle(): void {
    this.sinceProbe = Infinity;
    this.snap = true;
  }
}

/** Collider hit as `CollisionWorld.raycast` returns it (only what the probe reads). */
interface ProbeHit {
  distance: number;
  collider: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number; acoustic?: unknown };
}

export interface BeamProbeDeps {
  /** Static boxes and closed doors (`CollisionWorld.raycast`). */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): ProbeHit | null;
  /** Standing humanoids as vertical cylinders (`NpcManager.solidBodies`). Read at once; may be reused. */
  bodies(): Iterable<{ x: number; z: number; r: number }>;
  /** World y of the floor the bodies stand on (the player's feet). */
  floorY(): number;
}

/** Height of a body's cylinder above its floor. */
export const BODY_HEIGHT = 2;
/** Glass panes the ray passes through before giving up (the beam lights what is behind glass, not the pane). */
const MAX_PANES = 3;

/** The beam: a light at `position` aimed at `target.position` (a `THREE.SpotLight` in world space). */
export interface BeamSource {
  readonly position: THREE.Vector3;
  readonly target: { readonly position: THREE.Vector3 };
}

/**
 * Probe for the beam's centre: one ray along the beam's axis against the collision boxes (looking through glass) and
 * the standing bodies, nearest hit wins. The beam is parallel to the view, a little below and left of the eye, so this
 * is the surface its hot spot lands on, measured from the light as its decay is. `max` is the light's range. No
 * allocation per call beyond what the deps make.
 */
export function beamProbe(beam: BeamSource, deps: BeamProbeDeps, max: number): RangeProbe {
  const o = new THREE.Vector3();
  const d = new THREE.Vector3();
  return () => {
    o.copy(beam.position);
    d.copy(beam.target.position).sub(o);
    if (d.lengthSq() < 1e-12) return null;
    d.normalize();
    let best = rayBodies(o.x, o.y, o.z, d.x, d.y, d.z, deps.bodies(), deps.floorY(), max);
    let start = 0;
    for (let i = 0; i <= MAX_PANES; i++) {
      const limit = Math.min(best ?? max, max) - start;
      if (limit <= 0) break;
      const hit = deps.raycast(o.x + d.x * start, o.y + d.y * start, o.z + d.z * start, d.x, d.y, d.z, limit);
      if (!hit) break;
      const at = start + hit.distance;
      if (!hit.collider.acoustic) {
        if (best === null || at < best) best = at;
        break;
      }
      // A glass pane: carry on from just past its far side.
      const exit = boxExit(o.x, o.y, o.z, d.x, d.y, d.z, hit.collider);
      if (exit === null || exit + 0.01 <= at) break;
      start = exit + 0.01;
    }
    return best;
  };
}

/**
 * Nearest entry of a unit ray into upright cylinders of radius `r` spanning `floorY`..`floorY + BODY_HEIGHT`, or null.
 * A cylinder the origin is inside is skipped.
 */
export function rayBodies(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  bodies: Iterable<{ x: number; z: number; r: number }>,
  floorY: number,
  max: number,
): number | null {
  const a = dx * dx + dz * dz;
  if (a < 1e-9) return null;
  let best: number | null = null;
  for (const b of bodies) {
    const fx = ox - b.x;
    const fz = oz - b.z;
    const c = fx * fx + fz * fz - b.r * b.r;
    if (c <= 0) continue;
    const half = fx * dx + fz * dz;
    const disc = half * half - a * c;
    if (disc < 0) continue;
    const t = (-half - Math.sqrt(disc)) / a;
    if (t < 0 || t > max || (best !== null && t >= best)) continue;
    const y = oy + dy * t - floorY;
    if (y < 0 || y > BODY_HEIGHT) continue;
    best = t;
  }
  return best;
}

/** Distance along a unit ray at which it leaves an axis-aligned box, or null if it misses. */
function boxExit(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  c: ProbeHit['collider'],
): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const o = axis === 0 ? ox : axis === 1 ? oy : oz;
    const dd = axis === 0 ? dx : axis === 1 ? dy : dz;
    const lo = axis === 0 ? c.minX : axis === 1 ? c.minY : c.minZ;
    const hi = axis === 0 ? c.maxX : axis === 1 ? c.maxY : c.maxZ;
    if (Math.abs(dd) < 1e-12) {
      if (o < lo || o > hi) return null;
      continue;
    }
    const t1 = (lo - o) / dd;
    const t2 = (hi - o) / dd;
    tmin = Math.max(tmin, Math.min(t1, t2));
    tmax = Math.min(tmax, Math.max(t1, t2));
    if (tmin > tmax) return null;
  }
  return tmax;
}
