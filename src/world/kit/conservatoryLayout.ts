export type P3 = readonly [number, number, number];
export const DOME_ORIGIN: P3 = [4, 32, -40];
export const toWorld = (p: P3): [number, number, number] => [p[0] + DOME_ORIGIN[0], p[1] + DOME_ORIGIN[1], p[2] + DOME_ORIGIN[2]];
export const FOREST_Y = -1.2;
export const COLLAR = { x: 6.5, z: -3.4, r: 1.8, height: 0.55 } as const;

export function ringPoint(deg: number, r: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r, Math.cos(a) * r];
}
