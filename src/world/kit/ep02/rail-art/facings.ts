import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { AoMergeBuilder } from '../../merge.ts';
import { piece } from '../../researchBay.ts';
import { strParam } from '../../types.ts';
import { paint } from './castings.ts';
import { bronze, half, print } from './fittings.ts';

// External skin of the two pressure-slide leaves. Local Z=0 is the shared
// door plane. The stock door continues to own its sensors, motion and solid.
export const facings = piece('rail_door_panels', (pb, m, p) => {
  const id = strParam(p, 'id', '');
  const title = strParam(p, 'label', '');
  const skin = paint(m.servicePaint, 0xb5b8a6);
  // Level.integrate reparents the dynamic root into the room. Animate its
  // children so a reset cannot overwrite the world translation of the jamb.
  const runner = pb.dynamic(new THREE.Group());
  const leaves = [-1, 1].map(sign => {
    const mb = new AoMergeBuilder();
    function block(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
      mb.add(new THREE.BoxGeometry(w, h, d), mat, at(x, y, z));
    }
    mb.add(rounded(0.991, 2.366, 0.042, 0.018, 1), skin, at(0, 1.203, -0.124));
    block(m.steelScratched, 0.984, 0.09, 0.017, 0, 0.085, -0.149);
    block(m.steelDark, 0.029, 2.336, 0.024, -0.476 * sign, 1.2, -0.151);
    block(m.steelDark, 0.538, 0.238, 0.019, 0.064 * sign, 0.395, -0.154);
    for (let i = 0; i < 6; i++) {
      block(skin, 0.546, 0.023, 0.026, 0.064 * sign, 0.302 + i * 0.038, -0.164);
    }
    for (const y of [0.686, 1.93]) {
      mb.add(rounded(0.146, 0.238, 0.034, 0.016, 1), m.steelScratched, at(0.41 * sign, y, -0.165));
      mb.add(new THREE.CylinderGeometry(0.019, 0.019, 0.194, 10), bronze, at(sign * 0.449, y, -0.19));
      for (const dy of [-0.075, 0.075]) mb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.021, 6), m.steelBrushed, at(sign * 0.38, y + dy, -0.192, half));
    }
    if (sign > 0) {
      mb.add(rounded(0.726, 0.226, 0.035, 0.014, 1), m.steelScratched, at(-0.041, 1.729, -0.167));
      const name = print(0.694, 0.196, (g, w, h) => {
        g.fillStyle = '#262f24';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#ffe1b7';
        g.font = 'bold 96px Arial';
        g.textAlign = 'center';
        g.fillText(title, w / 2, h * 0.75, 0.9 * w);
      });
      mb.add(new THREE.PlaneGeometry(0.694, 0.196), name, at(-0.041, 1.729, -0.19, 0, Math.PI));
    }
    const x = -0.314 * sign;
    block(m.steelDark, 0.094, 0.316, 0.021, x, 1.082, -0.164);
    for (const y of [0.97, 1.194]) {
      mb.add(new THREE.CylinderGeometry(0.027, 0.027, 0.087, 12), bronze, at(x, y, -0.21, half));
    }
    mb.add(new THREE.CylinderGeometry(0.019, 0.019, 0.265, 12), m.steelBrushed, at(x, 1.082, -0.252));
    const leaf = mb.build('rail-leaf-' + id, null);
    runner.add(leaf);
    return { sign, leaf };
  });
  let fraction = 0;
  let goal = 0;
  function sync() {
    for (const { sign, leaf } of leaves) {
      leaf.position.x = sign * (0.5 + 0.98 * THREE.MathUtils.smoothstep(fraction, 0, 1));
      leaf.visible = fraction < 1;
    }
  }
  sync();
  pb.on('door:state', data => {
    const event = data as { id: string; state: string };
    if (event.id !== id) return;
    fraction = goal = event.state === 'open' ? 1 : 0;
    sync();
  });
  pb.on('door:move', data => {
    const event = data as { id: string; progress: number; dir: string };
    if (event.id !== id) return;
    fraction = event.progress;
    goal = event.dir === 'open' ? 1 : 0;
  });
  pb.on('level:reset', () => {
    fraction = goal = 0;
    sync();
  });
  pb.tick((_time, dt) => {
    if (fraction === goal) return;
    const amount = dt / 0.9;
    fraction = THREE.MathUtils.clamp(goal, fraction - amount, fraction + amount);
    sync();
  });
});
