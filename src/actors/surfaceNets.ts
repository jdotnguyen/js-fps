import * as THREE from 'three';

/**
 * A closed surface round everywhere `field` is negative, as one smooth mesh (naive surface nets): a vertex in each cell the
 * surface passes through, at the mean of where it crosses the cell's edges. `field` is roughly metres from the surface; it is
 * only worked out finely near it. Used to grow flesh between two bodies (headSwap.ts). Pure, no DOM.
 */
export function surfaceNets(field: (x: number, y: number, z: number) => number, box: THREE.Box3, cell: number): THREE.BufferGeometry {
  /** Fine cells along each side of a coarse one: a coarse cell far from the surface is skipped whole. */
  const COARSE = 4;
  const size = box.getSize(new THREE.Vector3());
  const [nx, ny, nz] = [size.x, size.y, size.z].map((s) => Math.ceil(s / cell / COARSE) * COARSE + 1) as [number, number, number];
  const values = new Float32Array(nx * ny * nz).fill(NaN);
  const at = (i: number, j: number, k: number): number => {
    const n = (k * ny + j) * nx + i;
    let v = values[n]!;
    if (Number.isNaN(v)) v = values[n] = field(box.min.x + i * cell, box.min.y + j * cell, box.min.z + k * cell);
    return v;
  };
  const vertex = new Map<number, number>();
  const pos: number[] = [];
  const cells: Array<readonly [number, number, number]> = [];
  const corner = new Float32Array(8);
  const far = COARSE * cell * 1.75;
  for (let K = 0; K + 1 < nz; K += COARSE) {
    for (let J = 0; J + 1 < ny; J += COARSE) {
      for (let I = 0; I + 1 < nx; I += COARSE) {
        let near = Infinity;
        let sides = 0;
        for (let c = 0; c < 8; c++) {
          const v = at(I + (c & 1) * COARSE, J + ((c >> 1) & 1) * COARSE, K + (c >> 2) * COARSE);
          near = Math.min(near, Math.abs(v));
          if (v < 0) sides++;
        }
        if (near > far && (sides === 0 || sides === 8)) continue;
        for (let k = K; k < K + COARSE; k++) {
          for (let j = J; j < J + COARSE; j++) {
            for (let i = I; i < I + COARSE; i++) {
              let inside = 0;
              for (let c = 0; c < 8; c++) {
                corner[c] = at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2));
                if (corner[c]! < 0) inside++;
              }
              if (inside === 0 || inside === 8) continue;
              let [x, y, z, n] = [0, 0, 0, 0];
              for (let a = 0; a < 8; a++) {
                for (const bit of [1, 2, 4]) {
                  const b = a | bit;
                  if (b === a || corner[a]! < 0 === corner[b]! < 0) continue;
                  const t = corner[a]! / (corner[a]! - corner[b]!);
                  x += (a & 1) + (bit === 1 ? t : 0);
                  y += ((a >> 1) & 1) + (bit === 2 ? t : 0);
                  z += (a >> 2) + (bit === 4 ? t : 0);
                  n++;
                }
              }
              vertex.set((k * ny + j) * nx + i, pos.length / 3);
              cells.push([i, j, k]);
              pos.push(box.min.x + (i + x / n) * cell, box.min.y + (j + y / n) * cell, box.min.z + (k + z / n) * cell);
            }
          }
        }
      }
    }
  }
  // A quad across every grid edge the surface crosses, joining the four cells round that edge.
  const index: number[] = [];
  const step = [1, nx, nx * ny] as const;
  for (const [i, j, k] of cells) {
    const n = (k * ny + j) * nx + i;
    const here = at(i, j, k) < 0;
    const cellAt = [i, j, k] as const;
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      if (cellAt[u]! === 0 || cellAt[v]! === 0) continue;
      const there = at(i + (axis === 0 ? 1 : 0), j + (axis === 1 ? 1 : 0), k + (axis === 2 ? 1 : 0)) < 0;
      if (here === there) continue;
      const quad = [vertex.get(n), vertex.get(n - step[u]!), vertex.get(n - step[u]! - step[v]!), vertex.get(n - step[v]!)];
      if (quad.some((q) => q === undefined)) continue;
      const [a, b, c, d] = quad as [number, number, number, number];
      if (here) index.push(a, b, c, a, c, d);
      else index.push(a, c, b, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
