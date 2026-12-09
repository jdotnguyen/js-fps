import * as THREE from 'three';

/**
 * The one dark crimson blood palette (openspec visceral-gore-overhaul D9). Every runtime blood colour (droplets, chunks,
 * mist, floor pools, decals, body wounds, torn meat, drenching, the weapon coat, the visor flecks) comes from here, so
 * body, wound, floor and wall blood read as the same blood.
 *
 * Hex values are sRGB, as an artist picks them. `THREE.Color` converts a hex to linear when it is made, and a GLSL
 * `vec3` in a shader is linear: `blood.glsl.FRESH` is the same colour as `blood.FRESH`, so no file types a linear blood
 * value by hand (the first playtest read bright red because hand-typed shader values drew about twice as bright as the
 * hexes did).
 *
 * Wet colours keep blue at or above green and at most half of red (crimson, not orange once ACES saturates it).
 */
export const BLOOD_HEX = {
  /** Wet blood: droplets (bright end), drench, viewmodel coat, visor flecks, fresh decals. */
  FRESH: '#4e0814',
  /** Droplets (dark end), pools, drop marks, chunks. */
  DEEP: '#2e0510',
  /** Dried decals and marks, dried drench: a brown, blue no longer above green. */
  DRIED: '#240a08',
  /** Torn tissue and wound interiors. */
  MEAT: '#5a1420',
  /** Blood mist and the underwater blood cloud. */
  MIST: '#3c0610',
} as const;

export type BloodName = keyof typeof BLOOD_HEX;

const NAMES = Object.keys(BLOOD_HEX) as BloodName[];

function linear(hex: string): THREE.Color {
  return new THREE.Color(hex);
}

/** Linear `THREE.Color`s, shared: copy one before changing it. */
export const BLOOD: Readonly<Record<BloodName, THREE.Color>> = Object.freeze(
  Object.fromEntries(NAMES.map((n) => [n, linear(BLOOD_HEX[n])])) as Record<BloodName, THREE.Color>,
);

function glsl(c: THREE.Color): string {
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
}

/** The same colours as GLSL `vec3` literals (linear), for shader source built in template strings. */
export const BLOOD_GLSL: Readonly<Record<BloodName, string>> = Object.freeze(
  Object.fromEntries(NAMES.map((n) => [n, glsl(BLOOD[n])])) as Record<BloodName, string>,
);

/** What reduced gore draws instead: neutral dark greys, the same in red, green and blue (no red anywhere). */
export const REDUCED_HEX = {
  MIST: '#161616',
  CLOUD: '#1a1a1a',
  POOL: '#070707',
} as const;

export const REDUCED: Readonly<Record<keyof typeof REDUCED_HEX, THREE.Color>> = Object.freeze({
  MIST: linear(REDUCED_HEX.MIST),
  CLOUD: linear(REDUCED_HEX.CLOUD),
  POOL: linear(REDUCED_HEX.POOL),
});

/** Relative luminance of a linear colour (Rec. 709). */
export function luminance(c: THREE.Color): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}
