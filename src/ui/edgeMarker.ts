/**
 * Screen-space maths for in-world markers (hud-wayfinding spec, ep01-wayfinding-signs D3): whether a projected point
 * is on screen, where its edge arrow sits when it is not, and how arrows that point nearly the same way stack.
 * Pure: no DOM or three.js. Inputs are normalised device coordinates (x right, y up, both in [-1, 1] on screen).
 */

/** Visible area of the marker layer, as fractions of the screen to keep clear at each side. */
export interface EdgeInsets {
  left: number;
  right: number;
  /** Clears the compass strip. */
  top: number;
  /** Clears the subtitles and the ammo panel. */
  bottom: number;
}

export const EDGE_INSETS: EdgeInsets = { left: 0.06, right: 0.06, top: 0.14, bottom: 0.2 };

/** Marker glyphs hide beyond these NDC limits (same as the old rule). */
export const ON_SCREEN_X = 0.96;
export const ON_SCREEN_Y = 0.92;

export interface ProjectedPoint {
  /** NDC x and y as `Vector3.project` returns them (already mirrored when the point is behind the camera). */
  x: number;
  y: number;
  /** NDC z: outside [-1, 1] when the point is behind the camera or beyond the far plane. */
  z: number;
}

/** True when the projected point is in front of the camera and inside the marker limits. */
export function pointOnScreen(p: ProjectedPoint): boolean {
  return p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= ON_SCREEN_X && Math.abs(p.y) <= ON_SCREEN_Y;
}

/** The tether is drawn only while both ends are on screen. */
export function tetherVisible(glyphOn: boolean, pointOn: boolean): boolean {
  return glyphOn && pointOn;
}

export interface EdgePlacement {
  /** Position as a fraction of the screen, origin top-left. */
  left: number;
  top: number;
  /** Rotation in radians for a chevron that points right at 0, clockwise-positive on screen. */
  angle: number;
  /** Which edge it sits on. */
  edge: 'left' | 'right' | 'top' | 'bottom';
}

/**
 * Where the edge arrow for an off-screen point goes. A point behind the camera projects mirrored, so its x and y are
 * negated first; one straight behind is pushed to the bottom edge on the side of the smaller turn (`side` is the sign
 * of its camera-space x: positive = to the right).
 */
export function edgeArrow(p: ProjectedPoint, behind: boolean, side = 1, insets: EdgeInsets = EDGE_INSETS): EdgePlacement {
  let fx = p.x;
  let fy = p.y;
  if (behind) {
    fx = -p.x;
    fy = -p.y;
    if (Math.abs(fx) < 0.12) fx = (side < 0 ? -1 : 1) * 0.12;
    // Straight behind reads as "turn round": drop it to the bottom edge.
    fy = -Math.abs(fy) - 0.6;
  }
  const xMax = 1 - 2 * insets.right;
  const xMin = -1 + 2 * insets.left;
  const yMax = 1 - 2 * insets.top;
  const yMin = -1 + 2 * insets.bottom;
  const sx = fx === 0 ? Infinity : fx > 0 ? xMax / fx : xMin / fx;
  const sy = fy === 0 ? Infinity : fy > 0 ? yMax / fy : yMin / fy;
  const s = Math.min(sx, sy);
  const x = fx * s;
  const y = fy * s;
  const edge = sx <= sy ? (fx > 0 ? 'right' : 'left') : fy > 0 ? 'top' : 'bottom';
  return { left: x * 0.5 + 0.5, top: -y * 0.5 + 0.5, angle: Math.atan2(-fy, fx), edge };
}

export interface StackInput {
  edge: EdgePlacement['edge'];
  angle: number;
}

const STACK_ANGLE = (12 * Math.PI) / 180;

/** Stack index per arrow: arrows on the same edge within 12 degrees of an earlier one step down from it (0, 1, 2...). */
export function stackIndices(arrows: readonly StackInput[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < arrows.length; i++) {
    let n = 0;
    for (let j = 0; j < i; j++) {
      if (arrows[j]!.edge !== arrows[i]!.edge) continue;
      let d = Math.abs(arrows[j]!.angle - arrows[i]!.angle);
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (d < STACK_ANGLE) n = Math.max(n, out[j]! + 1);
    }
    out.push(n);
  }
  return out;
}
