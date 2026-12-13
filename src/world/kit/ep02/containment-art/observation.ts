import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { lathe } from '../../shapes.ts';
import { boolParam, numParam } from '../../types.ts';
import { bronze, finish } from './structure.ts';
import { chips, finishes } from './shell.ts';

const buff = finish(0xd7c698, 0, 0.75);
const leather = finish(0x593d31, 0, 0.65);
const black = finish(0x18201f);
const glow = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffcc85, emissiveIntensity: 0.85 });
glow.userData.glow = true;

// Flank the working TAG console. The fixed .775 writing datum carries the
// independent readable props. The shade stands behind their interaction rays.
const desk = piece('containment_desk', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const { green, nickel, plate } = finishes(m).office;
  const width = numParam(p, 'width', 2);
  const records = boolParam(p, 'records', false);
  const side = records ? -1 : 1;
  const end = side * (width / 2 - 0.165);
  pb.add(rounded(width, 0.053, 0.84, 0.013, 1), nickel, at(0, 0.7485, 0));
  chips(pb, rng, m.steelScratched, -width / 2, 0.755, -0.425, width, false, 0.012);
  box(black, width - 0.015, 0.038, 0.818, 0, 0.703, 0);
  box(green, width - 0.052, 0.536, 0.054, 0, 0.406, 0.36);
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.256);
    box(plate, 0.452, 0.685, 0.746, x, 0.343, 0);
    for (const y of [0.171, 0.377, 0.583]) {
      box(green, 0.435, 0.196, 0.033, x, y, -0.385);
      box(nickel, 0.169, 0.06, 0.016, x, y + 0.021, -0.406);
      box(black, 0.149, 0.044, 0.016, x, y + 0.021, -0.41);
      box(nickel, 0.162, 0.015, 0.028, x, y + 0.039, -0.42);
      for (const dx of [-0.173, 0.173]) rod(x + dx, y + 0.052, -0.405, x + dx, y + 0.052, -0.417, 0.012, nickel);
    }
  }
  pb.solidC(0, 0.3875, 0, width, 0.775, 0.84, 'metal');
  const head = end - side * 0.368;
  pb.add(lathe([[0, 0], [0.117, 0], [0.112, 0.031], [0.049, 0.042], [0.023, 0.098], [0, 0.098]]), black, at(end, 0.775, 0.245));
  for (const dz of [0.222, 0.268]) {
    rod(end, 0.85, dz, end + side * 0.065, 1.301, dz, 0.01, bronze);
    rod(end + side * 0.065, 1.301, dz, head, 1.47, dz - 0.15, 0.009, bronze);
  }
  for (const [x, y, z] of [[end, 0.871, 0.245], [end + side * 0.065, 1.301, 0.245], [head, 1.47, 0.095]] as const) {
    rod(x, y, z - 0.04, x, y, z + 0.04, 0.026, black);
    rod(x, y, z - 0.044, x, y, z + 0.044, 0.012, m.steelBrushed);
  }
  pb.add(lathe([[0, 0], [0.145, 0], [0.143, 0.025], [0.127, 0.071], [0.09, 0.107], [0.041, 0.125], [0.036, 0.18], [0, 0.18]]), black, at(head, 1.289, 0.095));
  pb.add(new THREE.CylinderGeometry(0.139, 0.136, 0.012, 24), glow, at(head, 1.283, 0.095));
  const bulb = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc481, emissiveIntensity: 4 });
  pb.add(new THREE.SphereGeometry(0.039, 12, 8), bulb, at(head, 1.27, 0.095));
  pb.light([head, 1.217, 0.095], 'pendant', 0, undefined, {
    embedded: true, emissive: bulb, aim: [0, -1, -0.45], cone: 70, fill: true,
  });

  if (records) {
    const cup = -0.13;
    pb.add(lathe([[0, 0], [0.055, 0], [0.055, 0.134], [0.048, 0.134], [0.048, 0.02], [0, 0.02]]), m.steel, at(cup, 0.775, 0.264));
    for (let i = -2; i <= 2; i++) rod(cup, 0.8, 0.264, cup + i * 0.029, 0.981 + (i % 2) * 0.024, 0.28 - i * 0.021, 0.006, i % 2 ? black : bronze);
  } else {
    for (let i = 0; i < 7; i++) {
      const x = 0.074 + i * 0.083;
      const h = 0.298 + (i % 3) * 0.017;
      box([green, leather, black][i % 3]!, 0.078, h, 0.247, x, 0.775 + h / 2, 0.24);
      box(buff, 0.057, 0.119, 0.003, x, 0.775 + h - 0.089, 0.115);
      rod(x, 0.837, 0.108, x, 0.837, 0.12, 0.013, m.steelBrushed);
    }
    box(green, 0.32, 0.127, 0.244, -0.34, 0.841, 0.07);
    box(m.steel, 0.307, 0.116, 0.009, -0.34, 0.841, -0.053);
    for (let i = 0; i < 5; i++) {
      const x = -0.447 + i * 0.053;
      rod(x, 0.827, -0.058, x, 0.827, -0.08, 0.018, black);
      box(i ? buff : glow, 0.018, 0.012, 0.006, x, 0.878, -0.06);
    }
    pb.add(lathe([[0, 0], [0.047, 0], [0.05, 0.109], [0.044, 0.109], [0.041, 0.015], [0, 0.015]]), buff, at(0.143, 0.775, -0.16));
    pb.add(new THREE.TorusGeometry(0.031, 0.006, 5, 16), buff, at(0.194, 0.841, -0.16));
  }
});

const strip = piece('containment_strip', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const { nickel, green, plate } = finishes(m);
  const y = numParam(p, 'y', 2.941);
  const tubes = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffe3bb, emissiveIntensity: 1 });
  pb.add(rounded(2.16, 0.236, 0.141, 0.035, 1), green, at(0, y, 0));
  box(nickel, 2.082, 0.223, 0.038, 0, y, -0.071);
  for (const s of [-1, 1]) {
    const x = s * 0.981;
    pb.add(rounded(0.092, 0.211, 0.233, 0.033, 1), plate, at(x, y, -0.153));
    for (const dy of [-0.042, 0.042]) {
      rod(0, y + dy, -0.154, x, y + dy, -0.154, 0.036, tubes);
      rod(x * 0.91, y + dy, -0.154, x, y + dy, -0.154, 0.043, nickel);
    }
    rod(-0.97, y + s * 0.089, -0.23, 0.97, y + s * 0.089, -0.23, 0.008, nickel);
    rod(-0.97, y + s * 0.101, -0.143, 0.97, y + s * 0.101, -0.143, 0.009, nickel);
  }
  for (const x of [-0.89, -0.48, 0, 0.48, 0.89]) {
    rod(x, y - 0.087, -0.23, x, y + 0.087, -0.23, 0.006, nickel);
    for (const s of [-1, 1]) rod(x, y + s * 0.087, -0.23, x, y + s * 0.1, -0.143, 0.006, nickel);
  }
  const gate = boolParam(p, 'gate', false);
  pb.light([0, y - 0.146, -0.257], 'wall', 0, undefined, {
    embedded: true, emissive: tubes, aim: gate ? [0, -1, 0.72] : [0, -1, -0.91],
    cone: gate ? 76 : 49, fill: { ahead: 0.31, share: 0.45 },
    optics: { penumbra: 0.73, decay: 1.62 },
  });
});

// Indirect light from the open top of a suspended reflector picks out the
// service tray and upper reveal. The glazing stays outside its shadow cone.
const cove = piece('vault_cove', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const { green, nickel } = finishes(m);
  const light = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffdeac });
  box(green, 3.48, 0.069, 0.18, 0, 2.913, 0);
  rod(-1.678, 2.978, 0, 1.678, 2.978, 0, 0.031, light);
  for (const x of [-1.69, 1.69]) {
    rod(x, 2.911, 0, x, 3.97, 0, 0.012, nickel);
    box(nickel, 0.039, 0.133, 0.18, x, 2.951, 0);
  }
  pb.light([0, 3.048, 0.174], 'ceiling', 0, undefined, {
    embedded: true, emissive: light, aim: [0, 0.57, 1], cone: 45, fill: { ahead: 0.2, share: 0.25 },
  });
  // The underside is a louvred return. Cut off its pool just above the
  // writing surface to keep the sightline into the sealed vault clear.
  box(black, 3.34, 0.033, 0.131, 0, 2.874, 0);
  box(light, 3.24, 0.008, 0.079, 0, 2.855, 0);
  for (let i = -24; i <= 24; i++) {
    pb.add(new THREE.BoxGeometry(0.008, 0.048, 0.112), nickel, at(i * 0.066, 2.837, 0.002, -0.245));
  }
  pb.light([0, 2.791, 0.053], 'ceiling', 0, undefined, {
    embedded: true, aim: [0, -1, 0.22], cone: 37, fill: { ahead: 0.72, share: 0.28 },
    optics: { decay: 1.28, penumbra: 0.42 },
  });
});

export const observation = [desk, strip, cove];
