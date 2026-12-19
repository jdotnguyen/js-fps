import type { PieceBuilder, Vec3 } from '../types.ts';

// Local metres, relative to the centre bay. The episode claims the same fixtures
// as the studies through its light pool, with intensities tuned in the room.
export const platformTubes = [-8, -4, 0, 4, 8];
export const platformCages = [-6, -2, 2, 6];
export const messTubes = [-3, 0.45, 4.3];
export const platformSign: Vec3 = [2.99, 3.69, 4];
export const MESS_EXIT = { x0: -6, x1: -4, z0: -5, z1: -3, height: 2.4 } as const;
export const messNorthRow = -2.85;

function lamp(pb: PieceBuilder, pos: Vec3) {
  pb.light(pos, 'wall', 0, undefined, { embedded: true });
}

/** Gameplay solids stay available to the navigation bake without constructing the art. */
export function platformInterior(pb: PieceBuilder) {
  // Fill the space behind the waiting wall. Keep the gaps between the luggage,
  // booth and door walkable. Car B supplies its own floor, seats and side walls.
  pb.solid(3.75, 0, -10, 6, 4.8, 10);
  pb.solid(2.42, 0, 2.22, 3.85, 1, 5.78, 'metal');
  pb.solid(1.98, 0, -5.68, 3.88, 2.7, -2.32, 'metal');
  pb.solid(1.69, 0, -5.73, 1.81, 1, -3.17, 'metal');
  // Prevent stepping onto the track everywhere outside the 2.1 m train doorway.
  pb.solid(-6, 0, -10, -2, 3.2, -2.5);
  pb.solid(-2.25, 0, -2.5, -2, 2.4, 2.45);
  pb.solid(-2.25, 0, 4.55, -2, 2.4, 10);

  for (const z of platformTubes) lamp(pb, [0, 3.84, z]);
  for (const z of platformCages) lamp(pb, [3.23, 2.3, z]);
  for (const x of [-1.67, 1.67]) lamp(pb, [x, 1.98, -9.3]);
  lamp(pb, [0, 3.1, -9.28]);
  lamp(pb, [2.72, 2.22, -4]);
  lamp(pb, [-3.65, 2.25, 3.5]);
  pb.light(platformSign, 'wall', 0, undefined, {
    embedded: true, aim: [0.6, -2.17, 0], cone: 70, fill: true, optics: { penumbra: 0.68 },
  });
}

export function messInterior(pb: PieceBuilder) {
  // The pressure socket is on the west edge of the outer grid, two metres
  // beyond the dining room. Continue the aisle to it beside the serving hatch.
  pb.solid(3.9, 0, -6, 6, 3.6, 6);
  const { x0, x1, z0, z1, height } = MESS_EXIT;
  pb.solid(x0, 0, z1, x1 + 0.1, 3.6, 6);
  pb.solid(x0, 0, -6, x1 + 0.1, 3.6, z0);
  pb.solid(x1 - 0.3, height, z0, x1 + 0.26, 3.6, z1);
  pb.solid(-2.5, 0, -6, 2.5, 3.2, -5.32, 'metal');
  for (const x of [-1.85, 1.85]) {
    for (const z of [messNorthRow, -0.35]) pb.solidC(x, 0.45, z, 1.86, 0.9, 1.93, 'metal');
  }
  pb.solid(-2.78, 0, 1.45, -0.92, 0.9, 2.86, 'metal');
  pb.solid(1.13, 0, 0.26, 1.95, 0.5, 1.03, 'metal');
  pb.solid(1.89, 0, 0.9, 2.97, 1.84, 1.9, 'metal');
  for (const side of [-1, 1]) {
    for (const z of messTubes) lamp(pb, [side * 1.8, 2.85, z]);
    lamp(pb, [side * 3.28, 2.1, 2]);
    lamp(pb, [side * 1.15, 1.84, -6.08]);
  }
  lamp(pb, [2.28, 1.24, 1.87]);
  lamp(pb, [-4.65, 2.5, -4]);
}
