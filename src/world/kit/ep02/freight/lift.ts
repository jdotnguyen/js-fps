import * as THREE from 'three';
import type { Materials } from '../../../../render/materials.ts';
import { at, MergeBuilder } from '../../geom.ts';
import type { PieceOutput } from '../../types.ts';
import { Q, brass, finish, forge, gold, graphic, iron, rim, stamp, zinc } from './foundry.ts';

const enamel = finish(0xe88a24, 0.53, 0.21);
const edge = finish(0xb96319, 0.51, 0.29);
const oxide = finish(0x85401e, 0.69, 0.34);

// Two rolling end trucks, tapered gussets and a cable tray on the live
// light bridge. The sweep, shadow caster and motor loop use the same nodes.
export function bridge(out: PieceOutput, m: Materials) {
  const frame = out.object.getObjectByName('freight-hoist-bridge')!;
  const trolley = out.object.getObjectByName('freight-hoist-trolley')!;
  frame.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.material === m.hazardClean) o.material = edge;
    if (o.material instanceof THREE.ShaderMaterial && o.material.uniforms.uOpacity) {
      o.material.uniforms.uOpacity.value = 0.046;
    }
  });
  const beams = new MergeBuilder();
  const { bar, slab } = forge(beams);
  for (const s of [-1, 1]) {
    for (const y of [6.13, 6.51]) slab(iron, 0.31, 0.049, 17.4, s * 0.36, y, 0);
    for (let i = -8; i <= 8; i++) {
      slab(iron, 0.289, 0.359, 0.032, s * 0.36, 6.327, i);
      bar(brass, 0.024, s * 0.48, 6.279, i + 0.11, s * 0.51, 6.279, i + 0.11, 6);
    }
    bar(rim, 0.024, s * 0.42, 6.641, -8.55, s * 0.42, 6.641, 8.55);
    for (let i = -8; i <= 8; i += 2) slab(iron, 0.037, 0.14, 0.038, s * 0.42, 6.591, i);
    for (const x of [-0.412, 0.412]) {
      bar(iron, 0.207, x, 6.319, s * 8.322, x, 6.319, s * 8.838, 14);
      bar(zinc, 0.087, x, 6.319, s * 8.286, x, 6.319, s * 8.872);
    }
  }
  frame.add(beams.build('bridge flanges'));
  const drive = new MergeBuilder();
  const d = forge(drive);
  for (const side of [-1, 1]) {
    d.slab(edge, 1.251, 0.178, 0.109, 0, 5.936, 0.694 * side);
    d.bar(iron, 0.139, 0.641 * side, 5.99, -0.428, 0.641 * side, 5.99, 0.429, 12);
    for (let i = -6; i <= 6; i++) {
      d.bar(zinc, 0.149, 0.641 * side, 5.99, i * 0.051, 0.641 * side, 5.99, i * 0.051 + 0.018, 12);
    }
    d.bar(iron, 0.043, side * 0.42, 5.388, 0, side * 0.543, 5.859, 0);
  }
  trolley.add(drive.build('trolley motor'));
}

function markings() {
  return graphic(960, 384, g => {
    g.fillStyle = g.strokeStyle = '#302923';
    g.lineWidth = 8;
    g.beginPath();
    g.ellipse(198, 150, 171, 97, -0.15, 0, 2 * Math.PI);
    g.stroke();
    g.font = 'italic 900 144px Arial';
    g.fillText('TAG', 44, 199);
    g.font = 'bold 104px monospace';
    g.fillText('THS-7742', 407, 119);
    g.font = 'bold 47px monospace';
    g.fillText('RAD EQUIP', 420, 192);
    g.fillText('SENSORS', 420, 241);
    g.fillText('FRAGILE   ↑ ↑', 420, 290);
    g.fillRect(0, 340, 960, 6);
    for (let i = 0; i < 930; i++) {
      g.clearRect(480 + 480 * Math.sin(i * 83), 192 + 192 * Math.sin(i * 2.31), 2 + i % 8, 2);
    }
  });
}

// Refit only the live lift's payload. Keep the event/reset listeners, actual
// animated transform and blocker together on the campaign's original root.
export function lift(out: PieceOutput) {
  const load = out.object.getObjectByName('freight-hoist-container')!.children[0]!;
  load.clear();
  const body = new THREE.Group();
  body.rotation.x = 0.031;
  body.position.z = -1.4 * Math.sin(body.rotation.x);
  const casing = new MergeBuilder();
  const { slab, panel, bar } = forge(casing);
  const stencil = markings();
  slab(edge, 1.37, 2.31, 5.8, 0, 1.44, 0);
  for (const y of [0.258, 2.584]) {
    slab(enamel, 1.5, 0.148, 5.94, 0, y, 0);
    slab(oxide, 1.53, 0.027, 5.88, 0, y - 0.071, 0);
  }
  for (const s of [-1, 1]) {
    const f = forge(casing, at(s * 0.68, 0, 0, 0, s * Q));
    for (let i = -8; i <= 8; i++) {
      f.panel(enamel, 0.235, 2.19, 0.098, i * 0.325, 1.436, 0, 0.028);
    }
    f.slab(enamel, 2.77, 1.07, 0.035, -0.12, 1.697, 0.063);
    f.plate(stencil, 2.59, 1.03, -0.12, 1.69, 0.083);
    f.plate(stamp('W.L.L. 14 T', 5, '', '#33281a'), 0.81, 0.17, 1.62, 0.62, 0.054);
    for (const x of [-2.36, -1.94, 1.94, 2.36]) {
      f.bar(zinc, 0.023, x, 0.32, 0.089, x, 2.52, 0.089);
      for (const y of [0.42, 1.1, 2.38]) f.panel(iron, 0.131, 0.092, 0.061, x, y, 0.089);
      f.slab(rim, 0.19, 0.078, 0.05, x + 0.04, 0.79, 0.092);
      f.bar(brass, 0.02, x, 0.83, 0.112, x + 0.194, 0.72, 0.112);
    }
    for (const z of [-2.93, 2.93]) {
      slab(enamel, 0.145, 2.41, 0.137, s * 0.699, 1.428, z);
      for (const y of [0.253, 2.587]) {
        panel(iron, 0.19, 0.179, 0.187, s * 0.698, y, z);
        bar(rim, 0.052, s * 0.79, y, z, s * 0.796, y, z);
      }
      for (const y of [0.63, 2.18]) {
        slab(oxide, 0.077, 0.172, 0.246, s * 0.732, y, z * 0.952);
        bar(zinc, 0.026, s * 0.769, y - 0.09, z * 0.975, s * 0.769, y + 0.09, z * 0.975);
      }
    }
    const end = forge(casing, at(0, 0, s * 2.912, 0, s > 0 ? 0 : Math.PI));
    end.slab(enamel, 1.28, 2.18, 0.041, 0, 1.425, 0);
    for (let i = -2; i <= 2; i++) end.panel(edge, 0.085, 2.15, 0.043, i * 0.241, 1.425, 0.031);
    end.plate(stamp('7742', 2, '#302923', '#f0bc53'), 0.64, 0.32, 0, 1.77, 0.055);
  }
  body.add(casing.build('latches'));
  load.add(body);

  // Four reeved steel slings terminate at the sprung lower block. Shorten
  // their falls during parking so no cable follows the load through the roof.
  const rig = new MergeBuilder();
  const r = forge(rig);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const bottom = -t * 0.09;
      r.bar(rim, 0.033, s * 0.68, bottom, t * 2.89, s * 0.07, 2.76, 0);
      for (let i = 0; i < 24; i++) {
        const f = i / 24, x = s * (0.68 - 0.61 * f), y = bottom + (2.76 - bottom) * f, z = t * 2.89 * (1 - f);
        r.bar(iron, 0.044, x, y, z, x - 0.009 * s, y + 0.041, z - 0.045 * t, 6);
      }
    }
    r.bar(iron, 0.043, 0, 3.1, s * 0.236, 0, 4.22, s * 0.236);
    r.bar(gold, 0.264, s * 0.148, 3.12, 0, s * 0.188, 3.12, 0, 16);
  }
  r.bar(rim, 0.252, -0.138, 3.12, 0, 0.138, 3.12, 0, 16);
  r.bar(iron, 0.081, -0.221, 3.12, 0, 0.221, 3.12, 0);
  r.panel(gold, 0.32, 0.246, 0.38, 0, 2.85, 0);
  rig.add(new THREE.TorusGeometry(0.125, 0.048, 6, 12), iron, at(0, 2.651, 0, 0, Q));
  const falls = rig.build('reeving');
  falls.position.y = 2.625;
  load.add(falls);
  const tick = out.tick;
  out.tick = (t, dt, eye) => {
    tick?.(t, dt, eye);
    falls.scale.y = 1 - load.position.y / 4.22;
  };
}
