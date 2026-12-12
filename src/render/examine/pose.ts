/**
 * Where an examined object sits in the held slot (change `examine-objects` D1): the viewmodel's pose and the sandbox's
 * stand-in for it share this, so the object is the same size and place in both.
 *
 * The object's reach at rest fills `fill` of half the view's height (about 40% of the screen tall), unless its widest reach
 * in any state would pass `edge` of it, which sets the distance instead, so turning it or opening its parts never leaves the
 * frame. The distance follows the live FOV, so the session's focus zoom changes the perspective, not the size. Its centre sits
 * `drop` of the half-height below the crosshair (none: the centre ray, which targets parts, passes through the point it turns
 * about, so any part can be turned under the dot); it rises over `raise` seconds from below the screen, pitched `pitch`
 * toward the eye.
 */
import * as THREE from 'three';

export const EXAMINE_POSE = { fill: 0.46, edge: 0.92, drop: 0, near: 0.14, far: 0.6, pitch: 0.6, raise: 0.3 } as const;

const ease = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The slot's position and rotation (radians about x and y) for the object at `blend` (0 below the screen .. 1 up), in camera space. */
export function examineSlotPose(
  hold: { radius: number; reach: number },
  fovDegrees: number,
  blend: number,
  breath: number,
  motion: number,
): { x: number; y: number; z: number; pitch: number; yaw: number } {
  const P = EXAMINE_POSE;
  const half = Math.tan(THREE.MathUtils.degToRad(fovDegrees) / 2);
  const dist = THREE.MathUtils.clamp(Math.max(hold.radius / P.fill, hold.reach / P.edge) / half, P.near, P.far);
  const t = ease(blend);
  const up = -P.drop * dist * half;
  const down = -(dist * half + hold.reach * 1.2);
  return {
    x: Math.sin(breath * 0.7) * 0.0006 * motion,
    y: lerp(down, up, t) + Math.sin(breath) * 0.0015 * motion,
    z: -dist,
    pitch: lerp(P.pitch, 0, t) + Math.sin(breath + 0.8) * 0.004 * motion,
    yaw: Math.sin(breath * 0.6) * 0.002 * motion,
  };
}
