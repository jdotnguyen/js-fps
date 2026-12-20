import * as THREE from 'three';
import { at, MergeBuilder, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const PI = Math.PI;
type Parts = Pick<MergeBuilder, 'add'>;
const local = (f: THREE.Matrix4, ...args: Parameters<typeof at>) => f.clone().multiply(at(...args));

/** Frame in the local XY plane, face towards +Z. Width and height are the outside dimensions. */
export function ventRim(b: Parts, f: THREE.Matrix4, w: number, h: number, rail: number,
  depth: number, steel: THREE.Material, dark: THREE.Material) {
  const x = (w - rail) / 2, y = (h - rail) / 2;
  const front = depth / 2;
  for (const s of [-1, 1]) {
    b.add(rounded(w, rail, depth, 0.005, 1), steel, local(f, 0, s * y, 0));
    b.add(rounded(rail, h - 2 * rail, depth, 0.004, 1), steel, local(f, s * x, 0, 0));
    // Rolled inner edge and the recessed gasket behind it.
    b.add(slab(w - rail * 2, 0.005, 0.003), dark, local(f, 0, s * (y - rail * 0.32), front));
    b.add(slab(0.005, h - rail * 2, 0.003), dark, local(f, s * (x - rail * 0.32), 0, front));
    for (const t of [-1, 1]) {
      const p = local(f, x * t, y * s, front);
      const r = Math.min(0.012, rail * 0.26);
      b.add(new THREE.CircleGeometry(r, 12), dark, local(p, 0, 0, 0.0006));
      b.add(new THREE.CylinderGeometry(r * 0.64, r * 0.81, 0.003, 6), steel, local(p, 0, 0, 0.002, PI / 2));
      b.add(slab(r * 0.84, 0.002, 0.001), dark, local(p, 0, 0, 0.0036, 0, 0, t * 0.61));
    }
  }
}

/** One batch per finish, even when the complete grille moves. The parent retains the hinge and all
 * physics. Flat grates stay within 10 mm of the centre plane so they can settle on the floor. */
export function ventLeaf(w: number, h: number, steel: THREE.Material, dark: THREE.Material,
  profile: 'flat' | 'slotted' | 'deep' | 'bent') {
  const b = new MergeBuilder();
  const deep = profile === 'deep' || profile === 'bent';
  const rail = Math.min(0.045, w * 0.12, h * 0.12);
  const span = w - 2 * rail;
  const count = Math.max(4, Math.round((h - rail * 2) / (profile === 'slotted' ? 0.051 : 0.076)));
  const pitch = (h - 2 * rail) / count;
  ventRim(b, new THREE.Matrix4(), w, h, rail, deep ? 0.025 : 0.011, steel, dark);
  const bent = profile === 'bent';
  // Roll a short return on each blade. Form the crease in blade space on both faces of the damaged leaf.
  const blade = (height: number, thickness: number, y: number, z: number, tilt: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(span + 0.003, height, thickness, bent ? 16 : 1);
    g.rotateX(tilt).translate(0, y, z);
    if (bent) {
      const pos = g.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const bend = Math.max(0, 0.051 - Math.abs(pos.getX(i) - 0.054) * 0.37);
        pos.setZ(i, pos.getZ(i) + bend);
      }
      g.computeVertexNormals();
    }
    b.add(g, mat);
  };
  const tilt = deep ? 0.47 : 0.18;
  const chord = pitch * (profile === 'slotted' ? 0.46 : 0.82);
  for (let i = 0; i < count; i++) {
    const y = (i - (count - 1) / 2) * pitch;
    blade(chord, deep ? 0.009 : 0.005, y, 0, tilt, steel);
    blade(0.005, 0.004, y + chord * Math.cos(tilt) / 2, chord * Math.sin(tilt) / 2, 0, dark);
  }
  if (w > 0.67) {
    b.add(slab(0.019, h - rail * 2, 0.005), steel, at(0, 0, deep ? -0.017 : -0.007));
    for (const s of [-1, 1]) {
      b.add(slab(0.017, rail * 1.14, 0.003), dark, at(s * (w / 2 - rail / 2), 0, deep ? 0.013 : 0.006));
    }
  }
  return b.build('vent-louvres');
}

/** Journal knuckles alternate with the visible portions of the hinge pin. Axis along X. */
export function ventHinge(b: Parts, f: THREE.Matrix4, length: number, metal: THREE.Material, dark: THREE.Material) {
  b.add(new THREE.CylinderGeometry(0.009, 0.009, length, 10), dark, local(f, 0, 0, 0, 0, 0, PI / 2));
  for (const i of [-1, 0, 1]) {
    b.add(new THREE.CylinderGeometry(0.014, 0.014, length * 0.286, 12), metal,
      local(f, i * length * 0.324, 0, 0, 0, 0, PI / 2));
  }
}

/** A folded trunk with removable side covers above independently hinged intake grilles.
 * Local -Z faces the viewer. The frame origin is the centre of the trunk. */
export function intakeDuct(b: PieceBuilder, f: THREE.Matrix4, count: number, body: THREE.Material,
  metal: THREE.Material, dark: THREE.Material) {
  const length = 0.62 * count;
  b.add(rounded(length + 0.02, 0.48, 0.58, 0.012, 1), body, f);
  b.add(slab(length - 0.012, 0.021, 0.552), dark, local(f, 0, -0.246, 0));
  for (const s of [-1, 1]) {
    b.add(slab(length, 0.022, 0.033), metal, local(f, 0, s * 0.222, -0.302));
    b.add(slab(length, 0.012, 0.015), dark, local(f, 0, s * 0.203, -0.294));
  }
  for (let i = 0; i < count; i++) {
    const x = 0.62 * ((count - 1) / 2 - i);
    b.add(rounded(0.572, 0.36, 0.012, 0.005, 1), dark, local(f, x, 0, -0.291));
    b.add(rounded(0.554, 0.342, 0.016, 0.007, 1), body, local(f, x, 0, -0.299));
    for (const s of [-1, 1]) {
      b.add(slab(0.403, 0.012, 0.008), metal, local(f, x, s * 0.093, -0.308));
      for (const y of [-0.14, 0.14]) b.add(new THREE.CylinderGeometry(0.01, 0.012, 0.007, 6), metal,
        local(f, x + s * 0.245, y, -0.31, PI / 2));
    }
    b.add(slab(0.037, 0.49, 0.03), metal, local(f, x + 0.301, 0, -0.312));
    for (const y of [-0.118, 0.118]) {
      b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.007, 6), dark, local(f, x + 0.301, y, -0.329, PI / 2));
    }
    for (const z of [-0.18, 0.18]) ventHinge(b, local(f, x - 0.298, -0.267, z, 0, PI / 2), 0.093, metal, dark);
  }
  b.add(slab(0.037, 0.49, 0.03), metal, local(f, -length / 2 + 0.009, 0, -0.312));
}
