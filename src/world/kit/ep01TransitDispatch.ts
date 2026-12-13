import * as THREE from 'three';
import { paintedDecal } from '../../render/decals.ts';
import { fixtureMaterial } from '../../render/materials.ts';
import { at, MergeBuilder, pipe, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { bronze, ink, ivory, ochre, teal } from './ep01TransitRail.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

// Engraved faceplate with a double track, two sidings and a turning loop.
// The inset lights are physical lenses just in front of the passing loops.
function diagram() {
  if (typeof document === 'undefined') return ink;
  const print = paintedDecal((ctx, w, h) => {
    ctx.fillStyle = '#101c20';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#efdfb6';
    ctx.textAlign = 'center';
    ctx.font = 'bold 57px "Arial Narrow", sans-serif';
    ctx.fillText('D I S P A T C H', w / 2, 78);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#dfcfaa';
    for (const y of [158, 242]) {
      ctx.beginPath();
      ctx.moveTo(70, y);
      ctx.lineTo(1370, y);
      ctx.stroke();
    }
    for (const [x, y, dx] of [[186, 158, 84], [304, 242, 84], [1180, 242, -84]] as const) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y === 158 ? 242 : 158);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(650, 242);
    ctx.lineTo(716, 308);
    ctx.lineTo(850, 308);
    ctx.lineTo(916, 242);
    ctx.stroke();
    for (const r of [42, 63, 84]) {
      ctx.beginPath();
      ctx.arc(1370, 200, r, 0, 2 * Math.PI);
      ctx.lineWidth = r === 42 ? 6 : 2;
      ctx.stroke();
    }
    ctx.font = 'bold 21px monospace';
    for (let i = 0; i < 11; i++) {
      const x = 106 + i * 110;
      ctx.fillText('T' + String(i + 1).padStart(2, '0'), x, 131);
      for (const y of [158, 242]) ctx.fillRect(x - 4, y - 11, 8, 22);
    }
    ctx.font = 'bold 19px monospace';
    ctx.fillText('LINE 01    /    CAR A', 201, 298);
    ctx.fillText('TRACK RETURN', 779, 351);
    ctx.fillText('ARRIVALS', 1370, 334);
  }, 1536, 384, 'ep01-line-01');
  print.name = 'dispatch-mimic';
  return print;
}

export const dispatch: PieceDef = {
  id: 'ep01_dispatch', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const pb = new PieceBuilder();
    const glow = fixtureMaterial(0xffb056, 1.69);
    glow.name = 'dispatch-indicators';
    const lamps = new MergeBuilder();
    pb.add(rounded(8.4, 0.9, 0.95, 0.04, 1), m.steelDark, at(0, 0.45, -0.52));
    pb.add(rounded(8.49, 0.094, 1.13, 0.036, 1), m.steelBrushed, at(0, 0.91, -0.565));
    pb.solid(-4.24, 0, -1.13, 4.24, 0.96, 0, 'metal');
    pb.solid(-4.16, 0.96, -0.55, 4.16, 1.51, 0);
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) * 0.69;
      pb.add(slab(0.665, 0.74, 0.05), teal, at(x, 0.453, -1.012));
      pb.add(slab(0.155, 0.027, 0.046), bronze, at(x + 0.174, 0.737, -1.058));
      for (let j = 0; j < 5; j++) pb.add(slab(0.193, 0.018, 0.024), ink, at(x, 0.19 + j * 0.043, -1.03));
    }
    pb.add(rounded(5.18, 1.44, 0.166, 0.055, 1), bronze, at(0, 2.28, -0.084));
    pb.add(slab(5.083, 1.339, 0.122), ink, at(0, 2.28, -0.128));
    pb.add(new THREE.PlaneGeometry(5.04, 1.26), diagram(), at(0, 2.28, -0.195, 0, Math.PI));
    for (const y of [158, 242]) {
      for (const i of [1, 2, 4, 7, 8, 10]) {
        const x = (768 - 106 - i * 110) * 5.04 / 1536;
        lamps.add(new THREE.CylinderGeometry(0.026, 0.026, 0.021, 10), glow,
          at(x, 2.28 + (192 - y) * 1.26 / 384, -0.205, Math.PI / 2));
      }
    }
    const slope = at(0, 1.21, -0.27, 0.46);
    const mount = (x: number, y: number, z: number, rx = 0, rz = 0) =>
      slope.clone().multiply(at(x, y, z, rx, 0, rz));
    pb.add(rounded(5.13, 0.64, 0.255, 0.028, 1), m.cleanTeal, slope);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = side * (1.24 + 0.414 * i);
        pb.add(slab(0.387, 0.288, 0.036), ink, mount(x, 0.096, -0.142));
        pb.add(new THREE.CylinderGeometry(0.126, 0.126, 0.026, 20), ivory, mount(x, 0.098, -0.159, Math.PI / 2));
        const a = 0.57 - i * 0.47 * side;
        pb.add(slab(0.012, 0.142, 0.014), ink, mount(x - Math.sin(a) * 0.058, 0.089, -0.179, 0, a));
        for (const dx of [-0.085, 0.085]) {
          pb.add(new THREE.CylinderGeometry(0.052, 0.052, 0.102, 10), ink, mount(x + dx, -0.145, -0.17, Math.PI / 2));
          lamps.add(slab(0.024, 0.017, 0.01), glow, mount(x + dx, -0.118, -0.226));
        }
      }
      // Stacked vertical tape machines and their take-up reels.
      const rack = 3.37 * side;
      pb.add(rounded(1.32, 1.984, 0.369, 0.036, 1), m.steelDark, at(rack, 1.948, -0.187));
      for (const y of [1.5, 2.404]) {
        pb.add(slab(1.217, 0.877, 0.063), teal, at(rack, y, -0.395));
        for (const dx of [-0.287, 0.287]) {
          const x = rack + dx;
          for (const [r, z, mat] of [[0.247, -0.465, m.steelBrushed], [0.232, -0.492, ink], [0.071, -0.523, bronze]] as const) {
            pb.add(new THREE.CylinderGeometry(r, r, 0.05, 24), mat, at(x, y + 0.065, z, Math.PI / 2));
          }
          for (let j = 0; j < 3; j++) {
            const a = j * Math.PI * 2 / 3 + x;
            pb.add(slab(0.076, 0.207, 0.019), m.steelBrushed,
              at(x - 0.135 * Math.sin(a), y + 0.065 + 0.135 * Math.cos(a), -0.527, 0, 0, a));
          }
          pb.add(slab(0.37, 0.095, 0.067), ivory, at(x, y - 0.312, -0.449));
        }
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.22;
      const angle = i === 2 || i === 6 ? 0.54 : -0.58;
      pb.add(slab(0.13, 0.036, 0.322), ink, at(x, 0.973, -0.81));
      pb.add(new THREE.CylinderGeometry(0.017, 0.017, 0.292, 8), bronze, at(x, 1.098, -0.81 + 0.137 * Math.sin(angle), angle));
      pb.add(rounded(0.112, 0.065, 0.078, 0.021, 1), i === 2 ? ochre : ink, at(x, 1.217, -0.81 + 0.281 * Math.sin(angle)));
      lamps.add(slab(0.052, 0.052, 0.04), glow, mount(x, 0.036, -0.138));
    }
    for (let i = 0; i < 4; i++) {
      const y = 3.021 + i * 0.077;
      const x = 4.26 + 0.077 * i;
      pb.add(pipe([new THREE.Vector3(-x - 0.16, 0.21, -0.143), new THREE.Vector3(-x - 0.16, y - 0.15, -0.143),
        new THREE.Vector3(-x, y, -0.143), new THREE.Vector3(-x + 0.36, y, -0.143),
        new THREE.Vector3(x - 0.36, y, -0.143), new THREE.Vector3(x, y, -0.143),
        new THREE.Vector3(x + 0.16, y - 0.15, -0.143), new THREE.Vector3(x + 0.16, 0.21, -0.143)], 0.034, 1, 6), m.cable);
    }
    // Warm task lamp, cold coffee and a hand-sorted stack of duty slips.
    pb.add(pipe([new THREE.Vector3(2.87, 0.968, -0.737), new THREE.Vector3(2.87, 1.543, -0.737),
      new THREE.Vector3(2.781, 1.64, -0.737), new THREE.Vector3(2.584, 1.64, -0.737)], 0.019), bronze);
    pb.add(lathe([[0.193, 0], [0.182, 0.07], [0.125, 0.129], [0.048, 0.151], [0.039, 0.213]], 20), teal, at(2.584, 1.483, -0.737));
    lamps.add(new THREE.CylinderGeometry(0.164, 0.164, 0.018, 18), glow, at(2.584, 1.48, -0.737));
    for (let i = 0; i < 8; i++) {
      pb.add(slab(0.423, 0.018, 0.29), i % 3 ? ivory : ochre, at(2.53, 0.966 + i * 0.019, -0.801, 0, Math.sin(i) * 0.21));
    }
    pb.add(new THREE.CylinderGeometry(0.052, 0.045, 0.119, 16), ivory, at(2.141, 1.015, -0.892));
    pb.add(new THREE.CylinderGeometry(0.045, 0.045, 0.007, 16), ink, at(2.141, 1.074, -0.892));
    pb.add(new THREE.TorusGeometry(0.038, 0.009, 5, 12), ivory, at(2.199, 1.016, -0.892));
    pb.dynamic(lamps.build('dispatch-lenses'));
    pb.light([2.584, 1.467, -0.737], 'ceiling', 0, undefined, { embedded: true, emissive: glow });
    return pb.build();
  },
};
