/** Bounds for the two static studies. The only crossing of the track edge is Car B's open door. */
export function canWalk(isMess: boolean, x: number, z: number): boolean {
  if (isMess) {
    if (Math.abs(x) > 3.36 || z < -4.99 || z > 5.27) return false;
    if (Math.abs(x) < 0.48 || z < -4.51) return true;
    if (x < 0) return z > 3.25;
    if (z < 1.33) return false;
    return Math.abs(x - 2.43) > 0.95 || z > 2.27;
  }
  if (x < -1.85) return Math.abs(z - 3.5) < 0.7 && x > -4.45;
  if (x > 3.28 || Math.abs(z) > 9.25) return false;
  if (x > 2.02 && Math.abs(z - 4) < 2.08) return false;
  if (x > 1.32 && Math.abs(z + 4) < 2.08) return false;
  return true;
}
