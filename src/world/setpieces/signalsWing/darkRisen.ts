/**
 * The risen in the dark Exchange (openspec ep03-left-outside D8 revised): on their feet and still once the hall breaker has
 * put the lamps out, until a light finds one, the player comes near, or he has kept them waiting; then each comes at him
 * with a shriek. Pure, with no Three.js in it: `src/app/signalsWiring.ts` runs it with the session's lights and enemies.
 *
 * Giles's weapon light is wide and strong, and from the hall door it lights much of the room, so only the middle of a beam
 * counts, near enough to show a face, and only once it has rested on one for a moment: the player's beam a quarter of a
 * second, Giles's (who sweeps it as he walks) a second and a half. Time in a beam adds up and drains away out of it, so a
 * beam passing back and forth over one still wakes it.
 */

export interface DarkP3 {
  x: number;
  y: number;
  z: number;
}

/** A beam: from `origin` along `dir` (unit length). */
export interface DarkBeam {
  origin: DarkP3;
  dir: DarkP3;
}

export interface DarkBeamRule {
  /** Half-angle of the part of the beam that counts (radians). */
  halfAngle: number;
  /** Furthest a lit one counts from the beam's origin (m). */
  range: number;
  /** Seconds in this beam before one starts. */
  dwell: number;
}

const deg = (d: number): number => (d * Math.PI) / 180;

export const DARK_BEAMS: Readonly<Record<'player' | 'giles', DarkBeamRule>> = {
  /** Okafor's flashlight: its drawn cone is 26° each side; the bright middle the enemies' own beam test uses (17°). */
  player: { halfAngle: deg(17), range: 14, dwell: 0.25 },
  /** Giles's weapon light: drawn at 29° each side and 24 m long; only its middle 10° and 8 m count, held for 1.5 s. */
  giles: { halfAngle: deg(10), range: 8, dwell: 1.5 },
};

/** A beam counts on a body whose chest is this far off the beam's axis (m), as well as on its axis. */
export const DARK_BODY_R = 0.3;
/** The chest's height over the feet, where a beam is tested (m). */
export const DARK_CHEST_Y = 1.3;
/** Out of every beam, a body loses this much of what starts it (1) each second. */
export const DARK_FADE = 1;
/** Within this of the player (m, flat, on his floor), one starts at once. */
export const DARK_NEAR_M = 3;
/** Floors further apart than this are not the player's floor (m). */
const SAME_FLOOR_M = 1.5;
/** The first of those still standing starts this long after the player came in, the nearest first (s). */
export const DARK_WAIT_FIRST_S = 5;
/** And one more each time this long has passed without anybody starting (s). */
export const DARK_WAIT_EVERY_S = 3;

/**
 * One that starts comes at the player at this speed (m/s) until its first blow or a stagger: faster than the dead who rise
 * at the breakers (a lurch is 1.5), slower than his walk (3.2), so one who keeps moving is never caught.
 */
export const DARK_CHARGE = 2.2;

export type DarkStart = 'lit' | 'near' | 'waited' | 'hit';

/** What the rule sees on a frame. */
export interface DarkView {
  /** The player's feet. */
  player: DarkP3;
  /** He has come into the dark Exchange (or past it); the waiting counts from the first frame this is true. */
  entered: boolean;
  /** Lights on now, null when off: the player's flashlight and Giles's weapon light. */
  beams: { player: DarkBeam | null; giles: DarkBeam | null };
  /** A wall or a shut door between two points. */
  blocked(a: DarkP3, b: DarkP3): boolean;
}

/** One still standing, where it is now. */
export interface DarkRisenAt {
  id: string;
  feet: DarkP3;
}

/** Is `chest` inside the counting part of `beam`, with nothing in the way? */
export function inDarkBeam(beam: DarkBeam, rule: DarkBeamRule, chest: DarkP3, blocked: (a: DarkP3, b: DarkP3) => boolean): boolean {
  const dx = chest.x - beam.origin.x;
  const dy = chest.y - beam.origin.y;
  const dz = chest.z - beam.origin.z;
  const d = Math.hypot(dx, dy, dz);
  if (d > rule.range) return false;
  if (d > 1e-6) {
    const cos = Math.min(1, Math.max(-1, (dx * beam.dir.x + dy * beam.dir.y + dz * beam.dir.z) / d));
    if (Math.acos(cos) > rule.halfAngle + Math.atan(DARK_BODY_R / d)) return false;
  }
  return !blocked(beam.origin, chest);
}

/** The risen standing in the dark, and when each starts. */
export class DarkRisen {
  /** Seconds of beam each still one has had, in units of its dwell (1 starts it). */
  private readonly still = new Map<string, number>();
  private readonly hits = new Set<string>();
  private t = 0;
  private enteredAt = -1;
  private lastStart = -Infinity;

  /** These are on their feet now, and still. */
  stand(ids: readonly string[]): void {
    for (const id of ids) if (!this.still.has(id)) this.still.set(id, 0);
  }

  isStill(id: string): boolean {
    return this.still.has(id);
  }

  get standing(): readonly string[] {
    return [...this.still.keys()];
  }

  /** It was shot or struck: it starts on the next frame. */
  hit(id: string): void {
    if (this.still.has(id)) this.hits.add(id);
  }

  /** It is gone (dead, or taken away): it never starts. */
  forget(id: string): void {
    this.still.delete(id);
    this.hits.delete(id);
  }

  /** Every one still standing starts now (the lamps are back on all of them). Returns their ids. */
  startAll(): string[] {
    const ids = [...this.still.keys()];
    this.still.clear();
    this.hits.clear();
    return ids;
  }

  /** Nobody standing, the clock back to nothing (a restore). */
  reset(): void {
    this.still.clear();
    this.hits.clear();
    this.t = 0;
    this.enteredAt = -1;
    this.lastStart = -Infinity;
  }

  /**
   * One frame. `risen`: those still standing, where they are (one missing from it this frame is skipped, not forgotten).
   * Returns who starts now and why, at most once each.
   */
  update(dt: number, risen: readonly DarkRisenAt[], view: DarkView): Array<{ id: string; why: DarkStart }> {
    this.t += Math.max(0, dt);
    if (view.entered && this.enteredAt < 0) this.enteredAt = this.t;
    const out: Array<{ id: string; why: DarkStart }> = [];
    const start = (id: string, why: DarkStart): void => {
      this.forget(id);
      this.lastStart = this.t;
      out.push({ id, why });
    };
    const p = view.player;
    for (const r of risen) {
      if (!this.still.has(r.id)) continue;
      if (this.hits.has(r.id)) {
        start(r.id, 'hit');
        continue;
      }
      if (Math.hypot(r.feet.x - p.x, r.feet.z - p.z) <= DARK_NEAR_M && Math.abs(r.feet.y - p.y) <= SAME_FLOOR_M) {
        start(r.id, 'near');
        continue;
      }
      const chest = { x: r.feet.x, y: r.feet.y + DARK_CHEST_Y, z: r.feet.z };
      // The quickest of the beams on it now fills it; none on it, it drains.
      let rate = 0;
      for (const kind of ['player', 'giles'] as const) {
        const beam = view.beams[kind];
        const rule = DARK_BEAMS[kind];
        if (beam && inDarkBeam(beam, rule, chest, view.blocked)) rate = Math.max(rate, 1 / rule.dwell);
      }
      const lit = rate > 0 ? this.still.get(r.id)! + dt * rate : Math.max(0, this.still.get(r.id)! - dt * DARK_FADE);
      this.still.set(r.id, lit);
      if (lit >= 1) start(r.id, 'lit');
    }
    // Kept waiting: the nearest of those left, one at a time.
    if (this.enteredAt >= 0 && this.t - this.enteredAt >= DARK_WAIT_FIRST_S && this.t - this.lastStart >= DARK_WAIT_EVERY_S) {
      const left = risen.filter((r) => this.still.has(r.id));
      left.sort((a, b) => Math.hypot(a.feet.x - p.x, a.feet.z - p.z) - Math.hypot(b.feet.x - p.x, b.feet.z - p.z) || (a.id < b.id ? -1 : 1));
      if (left[0]) start(left[0].id, 'waited');
    }
    return out;
  }
}
