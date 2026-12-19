import * as THREE from 'three';
import { INTERACT_RANGE } from '../../actors/interaction.ts';
import type { Rng } from '../../core/rng.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { brass, detail, lens, orange, paint, slate, teal } from './ep01RoundsParts.ts';

const steel = paint(0x919588, 0.54);
const cream = paint(0xb6a481, 0.32);
const wire = paint(0x716e5d, 0.19);
wire.roughness = 0.66;
const taskBulb = lens(0xffdfaa, 0.49);
const wet = paint(0xaac8ca, 0.32);
wet.roughness = 0.11;
const glint = new THREE.MeshBasicMaterial({ color: 0xfff8d9 });
const oil = paint(0x150f1c);
const ease = THREE.MathUtils.smoothstep;

function sieve(rng: Rng) {
  const b = new MergeBuilder();
  // The screen drains through the weave. Leave real openings between the wires.
  for (let i = -32; i <= 32; i++) b.add(new THREE.BoxGeometry(0.0037, 0.314, 0.001), wire, at(i * 0.007, 0, 0));
  for (let i = -22; i <= 22; i++) b.add(new THREE.BoxGeometry(0.454, 0.0037, 0.001), wire, at(0, i * 0.007, 0.001));
  for (const s of [-1, 1]) {
    b.add(rounded(0.494, 0.021, 0.027, 0.004), steel, at(0, s * 0.166, 0));
    b.add(rounded(0.021, 0.323, 0.027, 0.004), steel, at(s * 0.236, 0, 0));
    b.add(new THREE.CylinderGeometry(0.021, 0.021, 0.044, 16), brass, at(s * 0.261, 0, 0, 0, 0, Math.PI / 2));
    b.add(new THREE.BoxGeometry(0.451, 0.005, 0.012), slate, at(0, s * 0.154, 0));
    for (const y of [-0.165, 0.165]) b.add(new THREE.SphereGeometry(0.006, 8, 5), brass, at(s * 0.235, y, 0.013));
  }
  for (let i = 0; i < 86; i++) {
    const r = rng.range(0.0014, 0.004);
    const x = rng.range(-0.222, 0.222), y = i < 12 ? -0.176 : rng.range(-0.15, 0.154);
    b.add(new THREE.SphereGeometry(r, 6, 4).scale(1, rng.range(1.1, 2.1), 1), wet, at(x, y, 0.004));
    b.add(new THREE.SphereGeometry(r * 0.45, 5, 3), glint, at(x, y + r * 0.6, r + 0.004));
  }
  return b.build('catch-mesh');
}

// Root each bundle at the shaded left seam. The long tips nearest the bulb recoil first.
function strands(rng: Rng, bank: number) {
  const bundle = new MergeBuilder();
  for (let i = 0; i < 9; i++) {
    const reach = rng.range(0.18, 0.32) - bank * 0.045;
    const rise = rng.range(0.02, 0.12);
    const phase = rng.range(0, Math.PI * 2);
    const points = Array.from({ length: 15 }, (_, j) => {
      const t = j / 14;
      const curl = 0.009 * Math.sin(phase + t * 14) + rng.range(-0.009, 0.009);
      return new THREE.Vector3(reach * t, curl + rise * t + 0.022 * Math.sin(t * 6), rng.range(0, 0.004));
    });
    bundle.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 23, rng.range(0.0009, 0.0026), 4), oil);
  }
  const group = bundle.build('wet-strands');
  group.position.set(-0.225, -0.112 + bank * 0.027, 0.007);
  return group;
}

export const catchScreen = detail('hydro_catch_screen', ({ pb, box, bar, disc, m }, _p, rng) => {
  // The +Z side faces the aisle, with Wen at the back. Open basin with rolled edges.
  pb.solid(-0.66, 0, -0.36, 0.66, 0.94, 0.36, 'metal');
  box(teal, 1.24, 0.58, 0.66, 0, 0.35, 0);
  box(slate, 1.28, 0.07, 0.68, 0, 0.1, 0);
  box(m.steelBrushed, 1.3, 0.04, 0.69, 0, 0.66, 0);
  for (const side of [-1, 1]) {
    box(steel, 1.3, 0.252, 0.028, 0, 0.8, side * 0.334);
    box(steel, 0.14, 0.251, 0.66, side * 0.58, 0.8, 0);
    pb.add(rounded(1.32, 0.037, 0.046, 0.014), m.steelBrushed, at(0, 0.926, side * 0.337));
    pb.add(rounded(0.158, 0.037, 0.675, 0.014), m.steelBrushed, at(side * 0.581, 0.926, 0));
  }
  pb.add(new THREE.CylinderGeometry(0.084, 0.084, 0.004, 22), slate, at(0, 0.681, 0));
  for (let i = -3; i <= 3; i++) box(steel, 0.009, 0.004, 0.15, i * 0.019, 0.685, 0);
  bar(steel, 0.024, [-0.57, 0.94, -0.18], [-0.57, 1.23, -0.18]);
  bar(steel, 0.024, [-0.58, 1.22, -0.18], [-0.384, 1.22, -0.18]);
  bar(brass, 0.029, [-0.404, 1.17, -0.18], [-0.404, 1.24, -0.18]);
  bar(orange, 0.013, [-0.57, 1.09, -0.18], [-0.57, 1.09, 0.031]);

  // Parallel links keep the lamp clear of the raised screen.
  bar(steel, 0.036, [0.58, 0.94, -0.23], [0.58, 1.42, -0.23]);
  for (const d of [-0.024, 0.024]) {
    bar(cream, 0.013, [0.58 + d, 1.42, -0.23], [0.39 + d, 1.88, -0.09]);
    bar(cream, 0.013, [0.39, 1.88 + d, -0.09], [0.26, 1.83 + d, 0.19]);
  }
  disc(brass, 0.054, 0.082, 0.58, 1.42, -0.23);
  disc(cream, 0.047, 0.088, 0.39, 1.88, -0.09);
  disc(slate, 0.023, 0.095, 0.39, 1.88, -0.09);
  pb.add(new THREE.CylinderGeometry(0.042, 0.052, 0.091, 18), brass, at(0.26, 1.803, 0.19));
  pb.add(new THREE.CylinderGeometry(0.075, 0.139, 0.113, 32), cream, at(0.235, 1.718, 0.202, -0.21, 0, -0.33));
  pb.add(new THREE.CylinderGeometry(0.143, 0.143, 0.017, 32), brass, at(0.216, 1.662, 0.215, -0.21, 0, -0.33));
  pb.add(new THREE.SphereGeometry(0.125, 24, 12).scale(1, 0.29, 1), taskBulb, at(0.216, 1.658, 0.216, -0.21, 0, -0.33));
  pb.light([0.207, 1.625, 0.245], 'wall', 0, undefined, {
    embedded: true, aim: [-0.29, -0.94, -0.23], cone: 32, fill: true,
  });

  const assembly = pb.dynamic(new THREE.Group());
  const frame = sieve(rng);
  const threads = [0, 1, 2].map(i => strands(rng, i));
  frame.add(...threads);
  assembly.add(frame);
  // The lift swivels at the basin floor and telescopes to the two frame pivots.
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3();
  const sleeve = new THREE.CylinderGeometry(0.018, 0.018, 0.31, 12).translate(0, 0.155, 0);
  const piston = new THREE.CylinderGeometry(0.011, 0.011, 1, 12).translate(0, 0.5, 0);
  const lifts = [-0.261, 0.261].map(x => {
    const base = new THREE.Mesh(sleeve, slate);
    base.position.set(x + 0.049, 0.7, -0.08);
    pb.add(new THREE.SphereGeometry(0.032, 12, 8), brass, at(...base.position.toArray()));
    const rod = new THREE.Mesh(piston, steel);
    base.add(rod);
    assembly.add(base);
    return { x, base, rod };
  });
  const drop = new THREE.SphereGeometry(0.004, 7, 5).scale(1, 2.5, 1);
  const drips = Array.from({ length: 6 }, () => new THREE.Mesh(drop, glint));
  assembly.add(...drips);
  const focus = new THREE.Vector3();
  let elapsed = 0;
  function pose(t: number) {
    const lift = ease(t, 0.18, 1.12) * (1 - ease(t, 2.32, 3.26));
    frame.position.set(0.049 + lift * 0.038, 1.035 + lift * 0.314, 0.035 + lift * 0.128);
    frame.rotation.set(-1.085 + lift * 0.79, -0.102 * lift, lift * 0.159);
    threads.forEach((web, i) => {
      const retreat = ease(t, 0.76 + i * 0.15, 1.42 + i * 0.17) * (1 - ease(t, 2.52, 3.35));
      web.scale.set(1 - 0.82 * retreat, 1 - 0.59 * retreat, 1);
    });
    frame.updateMatrix();
    for (const { x, base, rod } of lifts) {
      axis.set(x, 0, 0).applyMatrix4(frame.matrix).sub(base.position);
      rod.scale.y = axis.length();
      base.quaternion.setFromUnitVectors(up, axis.normalize());
    }
    drips.forEach((bead, i) => {
      const fall = (t + i * 0.153) % 0.44;
      bead.position.set(-0.219 + i * 0.079, -0.176, 0).applyMatrix4(frame.matrix);
      bead.position.y -= 4.905 * fall * fall;
      bead.visible = lift > 0.08 && bead.position.y > 0.69;
    });
  }
  function reset() {
    elapsed = 0;
    pose(0);
  }
  reset();
  pb.on('level:reset', reset);
  pb.interact({
    id: 'hydro_catch_screen', prompt: 'Tilt catch screen',
    box: { min: [-0.31, 0.93, -0.22], max: [0.39, 1.35, 0.29] },
    enabled: () => !elapsed,
    use(emit) {
      if (elapsed) return;
      elapsed = 0.001;
      emit('hydro:inspect', { focus: () => elapsed ? frame.getWorldPosition(focus) : null });
    },
  });
  pb.tick((_t, dt, eye) => {
    if (!elapsed) return;
    elapsed += dt;
    if (elapsed >= 3.5 || (eye && frame.getWorldPosition(focus).distanceTo(eye) > INTERACT_RANGE + 0.32)) reset();
    else pose(elapsed);
  });
});
