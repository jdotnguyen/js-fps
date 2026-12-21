import * as THREE from 'three';
import { at } from '../geom.ts';
import { canvas, type Decor } from './roadFinish.ts';

const PI = Math.PI;

/** Cased openings between the rooms in the flat. Only the front door has a leaf. */
function passage(d: Decor, x: number, z: number, east = false) {
  for (const side of [-1, 1]) {
    if (east) {
      d.solid(d.plaster, x, 1.6, z + 1.5 * side, 0.18, 3.22, 1);
      d.box(d.wood, x, 1.21, z + 1.04 * side, 0.25, 2.42, 0.095);
      d.box(d.ivory, x, 0.09, z + 1.53 * side, 0.22, 0.18, 0.88);
    } else {
      d.solid(d.plaster, x + 1.5 * side, 1.6, z, 1, 3.22, 0.18);
      d.box(d.wood, x + 1.04 * side, 1.21, z, 0.095, 2.42, 0.25);
      d.box(d.ivory, x + 1.53 * side, 0.09, z, 0.88, 0.18, 0.22);
    }
  }
  d.solid(d.plaster, x, 2.8, z, east ? 0.18 : 2, 0.8, east ? 2 : 0.18);
  d.box(d.wood, x, 2.43, z, east ? 0.26 : 2.19, 0.1, east ? 2.19 : 0.26);
}

function plant(d: Decor, x: number, y: number, z: number, s: number) {
  d.can(d.rust, x, y + 0.16 * s, z, 0.13 * s, 0.32 * s, 0.19 * s);
  d.can(d.dark, x, y + 0.324 * s, z, 0.17 * s, 0.015 * s);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      h = 0.38 + (i % 4) * 0.09;
    const end: [number, number, number] = [x + Math.sin(a) * s * 0.17, y + h * s, z + Math.cos(a) * s * 0.17];
    d.tube(d.teal, [x, y + 0.3 * s, z], end, 0.009 * s);
    const leaf = d.b.add(new THREE.SphereGeometry(1, 8, 5), d.mat(i % 2 ? 0x557738 : 0x839952), at(...end, 0, a, -0.85));
    leaf.scale.set(0.067 * s, 0.25 * s, 0.038 * s);
  }
}

function pendant(d: Decor, x: number, z: number, y: number, material: THREE.Material) {
  d.can(d.dark, x, (y + 3.2) / 2, z, 0.013, 3.2 - y);
  d.can(d.brass, x, y + 0.2, z, 0.068, 0.16);
  d.can(material, x, y + 0.078, z, 0.29, 0.2, 0.1);
  d.can(d.glow(0xffe29d), x, y - 0.025, z, 0.265, 0.024);
  d.b.light([x, y - 0.09, z], 'pendant', 0, undefined, { embedded: true });
}

function books(d: Decor, x: number, y: number, z: number, n: number) {
  const tones = [d.teal, d.rust, d.ivory, d.dark, d.mat(0x674044)];
  for (let j = 0; j < n; j++) {
    const h = 0.18 + ((j * 7) % 11) * 0.009;
    const cx = x + j * 0.052;
    d.box(tones[(j * 7 + 3) % 5]!, cx, y + h / 2, z, 0.048, h, 0.159);
    d.box(d.brass, cx, y + 0.07, z + 0.08, 0.042, 0.009, 0.005);
  }
}

function rug(d: Decor, x: number, z: number, w: number, l: number) {
  d.box(d.rust, x, 0.009, z, w, 0.018, l);
  for (const sign of [-1, 1]) {
    d.box(d.ivory, x, 0.021, z + (l / 2 - 0.11) * sign, w - 0.14, 0.007, 0.035);
    d.box(d.ivory, x + (w / 2 - 0.09) * sign, 0.021, z, 0.035, 0.007, l - 0.16);
  }
  d.box(d.mat(0x773635), x, 0.02, z, w - 0.32, 0.007, l - 0.32);
  for (let i = 0; i < 4; i++)
    d.box(i % 2 ? d.rust : d.ivory, x, 0.025 + i * 0.004, z, 1.1 - i * 0.28, 0.005, 1.1 - i * 0.28).rotation.y = PI / 4;
}

function study(d: Decor) {
  // A full-width built-in oak bench, painted pedestals and the trial monitor.
  d.box(d.wood, 0, 0.749, -1.35, 3.32, 0.068, 0.83, 0.019);
  d.b.solid(-1.66, 0, -1.76, 1.66, 0.78, -0.935);
  for (const x of [-1.32, 1.32]) {
    d.box(d.dark, x, 0.355, -1.36, 0.54, 0.71, 0.74);
    for (const y of [0.145, 0.37, 0.595]) {
      d.box(d.teal, x, y, -0.976, 0.51, 0.21, 0.057, 0.009);
      d.box(d.brass, x, y + 0.04, -0.935, 0.14, 0.022, 0.027);
    }
  }
  for (const x of [0, -0.69]) {
    d.box(d.dark, x, 0.797, -1.49, 0.28, 0.02, 0.2);
    d.box(d.dark, x, 0.917, -1.54, 0.073, 0.25, 0.06);
    d.box(d.dark, x, 1.157, -1.48, 0.665, 0.416, 0.07, 0.015);
    d.box(d.glow(0xa0ffca), x + 0.276, 0.964, -1.442, 0.033, 0.005, 0.003);
    const map = canvas(512, 300, (c) => {
      c.fillStyle = '#10222a';
      c.fillRect(0, 0, 512, 300);
      c.fillStyle = '#ceecd9';
      c.font = 'bold 22px monospace';
      c.fillText(x ? 'BURRILL / RESEARCH' : '047   THERMAL RESPONSE', 24, 40);
      c.fillStyle = '#325055';
      for (let y = 60; y <= 255; y += 24) c.fillRect(24, y, 464, 1);
      if (x) {
        for (let i = 0; i < 8; i++) {
          c.fillStyle = '#a0d8bd';
          c.fillRect(26, 70 + i * 24, 46, 4);
          c.fillRect(96, 70 + i * 24, 86 + (i % 4) * 23, 4);
          c.fillStyle = '#fb9f6a';
          c.fillRect(396, 70 + i * 24, 77, 4);
        }
      } else {
        c.strokeStyle = '#65ffd3';
        c.lineWidth = 4;
        c.beginPath();
        for (let i = 0; i < 460; i++) c.lineTo(26 + i, 152 - 90 * Math.sin(i * 0.055) * Math.exp(-i * 0.009));
        c.stroke();
      }
    });
    d.b.add(new THREE.PlaneGeometry(0.626, 0.354), map ? new THREE.MeshBasicMaterial({ map }) : d.teal, at(x, 1.163, -1.44));
  }
  d.box(d.teal, 0, 0.842, -1.14, 0.66, 0.12, 0.28, 0.018);
  for (const x of [-0.22, 0, 0.22]) {
    d.can(d.brass, x, 0.924, -1.14, 0.055, 0.05);
    d.box(d.dark, x, 0.953, -1.115, 0.008, 0.005, 0.04);
  }
  d.box(d.dark, 0.98, 0.882, -1.38, 0.56, 0.19, 0.5, 0.025);
  d.box(d.ivory, 0.98, 0.99, -1.38, 0.54, 0.04, 0.47, 0.012);
  d.box(d.dark, 0.98, 0.939, -1.125, 0.43, 0.04, 0.024);
  d.toggle(d.box(d.ivory, 0.98, 0.925, -1.016, 0.24, 0.005, 0.21), (f) => !!f.road_filed);
  d.toggle(d.box(d.mat(0xd4a557), -0.8, 0.808, -1.122, 0.43, 0.048, 0.305), (f) => !f.road_folder);
  d.toggle(d.box(d.ivory, 1.415, 0.82, -1.16, 0.145, 0.07, 0.103, 0.03), (f) => !f.road_buds);
  d.can(d.brass, 0.516, 0.816, -1.48, 0.111, 0.056);
  d.tube(d.brass, [0.516, 0.83, -1.48], [0.68, 1.5, -1.51], 0.019);
  d.tube(d.dark, [0.68, 1.5, -1.51], [0.401, 1.49, -1.39], 0.018);
  d.can(d.rust, 0.401, 1.43, -1.39, 0.14, 0.133, 0.065);
  d.can(d.glow(0xffdc94), 0.401, 1.36, -1.39, 0.12, 0.016);
  d.b.light([0.401, 1.298, -1.39], 'pendant', 0, undefined, { embedded: true });
  pendant(d, 0.05, 0.48, 2.68, d.teal);
  books(d, -1.575, 0.787, -1.53, 9);
  // Josh's grant letters, badly dog-eared, beside the yellow marker from the sub.
  for (let i = 0; i < 5; i++) {
    const page = d.box(d.ivory, -1.303, 0.79 + i * 0.006, -1.166, 0.216, 0.004, 0.284);
    page.rotation.y = 0.081 * i;
  }
  for (let i = 0; i < 7; i++) d.box(d.dark, -1.31, 0.818, -1.237 + i * 0.023, 0.111 + 0.038 * Math.sin(i), 0.002, 0.004);
  d.box(d.mat(0xf6cb35), -1.52, 0.804, -1.197, 0.025, 0.02, 0.148, 0.007).rotation.y = 0.41;
  d.can(d.rust, 0.49, 0.873, -1.117, 0.069, 0.174);
  d.can(d.dark, 0.961, 0.827, -1.112, 0.02, 0.016);
  d.can(d.dark, 0.49, 0.962, -1.117, 0.061, 0.006);
  d.b.add(new THREE.TorusGeometry(0.044, 0.012, 7, 14), d.rust, at(0.555, 0.887, -1.117));
  // Pinboard in reach of the desk chair.
  d.box(d.wood, -1.847, 1.684, 1.421, 0.047, 1.115, 0.784);
  for (const x of [-1, 1])
    for (const y of [1.414, 1.851]) {
      const paper = d.box(d.ivory, -1.811, y, 1.432 + x * 0.168, 0.008, 0.364, 0.274);
      paper.rotation.x = 0.085 * x;
      d.tube(d.rust, [-1.811, y + 0.14, 1.429 + x * 0.168], [-1.788, y + 0.14, 1.429 + x * 0.168], 0.017);
      for (let j = 0; j < 6; j++)
        d.box(d.dark, -1.803, y + 0.068 - j * 0.03, 1.432 + x * 0.168, 0.004, 0.005, 0.176 + 0.023 * Math.sin(j));
    }
  d.box(d.brass, 1.818, 1.62, 0.09, 0.047, 1.05, 1.66);
  const notes = canvas(768, 480, (c) => {
    c.fillStyle = '#eee9d6';
    c.fillRect(0, 0, 768, 480);
    c.strokeStyle = '#195060';
    c.lineWidth = 4;
    for (const y of [100, 240, 380]) {
      c.beginPath();
      for (let i = 0; i < 591; i++) c.lineTo(33 + i, y + 59 * Math.sin(i * 0.03) * Math.exp(-i * 0.00002 * y));
      c.stroke();
      c.fillStyle = '#b23b2f';
      c.font = '24px monospace';
      c.fillText('0' + ((42 + y / 70) | 0), 651, y);
    }
    c.fillStyle = '#ffcf59';
    c.fillRect(427, 360, 319, 87);
    c.fillStyle = '#171f31';
    c.font = 'bold 21px monospace';
    c.fillText('REMEMBER TO EAT', 446, 394);
    c.fillText('SOMETHING   - N  :)', 446, 422);
  });
  d.b.add(
    new THREE.PlaneGeometry(1.604, 0.992),
    notes ? new THREE.MeshBasicMaterial({ map: notes }) : d.ivory,
    at(1.789, 1.62, 0.09, 0, -PI / 2),
  );
  d.solid(d.wood, 1.596, 0.398, 1.34, 0.551, 0.796, 0.924);
  d.toggle(d.box(d.dark, 1.596, 0.985, 1.34, 0.41, 0.37, 0.733, 0.04), (f) => !f.road_case);
  d.toggle(d.label('TAG', 1.384, 1.04, 1.34, 0.24, 0.076, '#171925', '#e6dabf', -PI / 2), (f) => !f.road_case);
  rug(d, -0.02, 0.39, 2.29, 2.19);
}

function lounge(d: Decor) {
  d.solid(d.wood, -4.59, 0.352, -1.55, 4.13, 0.704, 0.56);
  for (let i = 0; i < 6; i++) {
    const x = -6.273 + i * 0.672;
    d.box(d.teal, x, 0.366, -1.258, 0.64, 0.55, 0.026);
    d.can(d.brass, x, 0.727, -1.364, 0.035, 0.042);
  }
  d.box(d.dark, -4.65, 1.34, -1.64, 1.79, 1.038, 0.082, 0.036);
  d.box(d.dark, -4.65, 0.784, -1.64, 0.23, 0.15, 0.085);
  const screens = [0x192029, 0x9b6040, 0x3f894b, 0x256ca8].map((color) => d.glow(color));
  const tv = d.b.dynamic(d.box(screens[0]!, -4.65, 1.34, -1.592, 1.736, 0.972, 0.016));
  d.on((f) => {
    tv.material = screens[Number(f.road_tv)] ?? screens[0]!;
  });
  for (const [i, text] of ['HARBOUR NEWS', 'SPORT     0 - 1', 'OCEAN LIFE'].entries()) {
    d.toggle(d.label(text, -4.65, 1.03, -1.57, 1.38, 0.14), (f) => f.road_tv === i + 1);
  }
  d.box(d.dark, -5.995, 0.935, -1.502, 0.825, 0.445, 0.416, 0.02);
  for (const x of [-6.255, -5.735]) {
    d.tube(d.mat(0x695753), [x, 0.95, -1.3], [x, 0.95, -1.265], 0.13);
    d.tube(d.dark, [x, 0.95, -1.27], [x, 0.95, -1.248], 0.054);
  }
  d.toggle(d.box(d.glow(0x65f7b3), -5.992, 0.927, -1.277, 0.13, 0.035, 0.011), (f) => !!f.road_stereo);
  const water = new THREE.MeshBasicMaterial({ color: 0x428e94, transparent: true, opacity: 0.28, depthWrite: false });
  d.box(water, -3.169, 1.105, -1.52, 0.957, 0.67, 0.4);
  d.box(d.glow(0x175764), -3.169, 1.105, -1.74, 0.957, 0.67, 0.034);
  for (const y of [0.744, 1.455]) d.box(d.dark, -3.169, y, -1.52, 0.99, 0.076, 0.452);
  d.box(d.glow(0xb2fff0), -3.169, 1.407, -1.51, 0.936, 0.018, 0.354);
  d.box(d.mat(0xb19d70), -3.169, 0.8, -1.52, 0.89, 0.052, 0.362);
  for (const x of [-3.48, -3.27]) {
    d.can(d.wood, x, 0.93, -1.56, 0.056, 0.212);
    d.can(d.rust, x, 1.082, -1.56, 0.074, 0.11, 0.003);
  }
  d.box(d.wood, -3.375, 0.9, -1.56, 0.218, 0.14, 0.069);
  for (let i = 0; i < 5; i++) {
    const fish = d.b.dynamic(d.b.add(new THREE.SphereGeometry(1, 9, 6), i % 2 ? d.glow(0xfab555) : d.glow(0xff875a)));
    fish.scale.set(0.054, 0.026, 0.017);
    d.on((f, t) => {
      const feeding = !!f.road_feed;
      fish.position.set(
        -3.168 + Math.sin(t * 0.85 + i) * (feeding ? 0.14 : 0.358),
        (feeding ? 1.309 : 1.097) + Math.sin(t * 0.96 + i * 4) * 0.086,
        -1.46 - 0.05 * Math.cos(i + t),
      );
      fish.rotation.y = Math.cos(t * 0.85 + i) < 0 ? PI : 0;
    });
  }

  // Sofa against the south side of the sitting area, clear of the casting lane.
  d.solid(d.teal, -3.806, 0.292, 0.53, 1.758, 0.476, 0.768, 0.075);
  d.box(d.teal, -3.806, 0.647, 0.903, 1.79, 0.655, 0.222, 0.095);
  for (const x of [-4.201, -3.421]) {
    d.box(d.mat(0x638381), x, 0.497, 0.46, 0.749, 0.145, 0.6, 0.052);
    d.box(d.mat(0x587676), x, 0.755, 0.757, 0.759, 0.489, 0.181, 0.063).rotation.x = 0.13;
  }
  d.box(d.rust, -4.42, 0.725, 0.566, 0.35, 0.354, 0.171, 0.062).rotation.z = 0.28;
  d.toggle(d.box(d.dark, -3.7, 0.601, 0.37, 0.108, 0.031, 0.19, 0.012), (f) => !f.road_phone);
  // A thin gallery wall above the east door return.
  for (const [x, y, z, m] of [
    [-2.13, 1.78, 1.57, d.teal],
    [-2.13, 1.47, 1.225, d.rust],
  ] as const) {
    d.box(d.wood, x, y, z, 0.058, 0.366, 0.331);
    d.box(d.ivory, x - 0.034, y, z, 0.012, 0.321, 0.292);
    d.box(m, x - 0.042, y, z, 0.008, 0.268, 0.244);
    for (const a of [-0.052, 0.052]) {
      d.tube(d.mat(0xdba773), [x - 0.048, y + 0.038, z + a], [x - 0.056, y + 0.038, z + a], 0.04);
      d.box(d.dark, x - 0.053, y - 0.045, z + a, 0.012, 0.089, 0.085, 0.006);
    }
  }
  plant(d, -2.42, 0, -1.48, 1.78);
  pendant(d, -5.6, 0.29, 2.62, d.rust);
}

function kitchen(d: Decor) {
  d.solid(d.teal, -8.313, 0.446, 5.427, 2.485, 0.892, 0.626);
  d.box(d.ivory, -8.313, 0.917, 5.425, 2.54, 0.056, 0.735, 0.012);
  for (let i = 0; i < 4; i++) {
    const x = -9.22 + 0.607 * i;
    d.box(d.mat(0x437575), x, 0.445, 5.096, 0.572, 0.801, 0.047, 0.013);
    d.box(d.brass, x, 0.713, 5.055, 0.223, 0.025, 0.041);
    d.box(d.wood, x, 1.94, 5.555, 0.592, 0.956, 0.337, 0.016);
    d.box(d.brass, x - 0.198, 1.779, 5.347, 0.023, 0.139, 0.055);
  }
  d.box(d.glow(0xffdfae), -8.374, 1.453, 5.447, 2.24, 0.021, 0.111);
  d.box(d.dark, -8.99, 0.951, 5.407, 0.544, 0.022, 0.398, 0.01);
  d.tube(d.brass, [-8.99, 0.966, 5.659], [-8.99, 1.224, 5.659], 0.017);
  d.tube(d.brass, [-8.99, 1.224, 5.659], [-8.99, 1.224, 5.443], 0.017);
  d.toggle(d.box(d.ivory, -7.448, 0.958, 5.404, 0.111, 0.019, 0.165), (f) => !f.road_pass);
  for (const [i, cover] of [d.rust, d.teal, d.wood, d.ivory].entries()) {
    d.box(cover, -7.451, 0.972 + i * 0.054, 5.221, 0.361, 0.053, 0.227, 0.005).rotation.y = i * 0.025;
  }
  const camera = d.b.dynamic(new THREE.Group());
  camera.position.set(-7.43, 1.222, 5.16);
  camera.rotation.y = 2.24;
  camera.add(
    d.box(d.dark, 0, 0, 0, 0.196, 0.116, 0.018, 0.006),
    d.box(d.glow(0xa3ccbc), 0, 0, 0.01, 0.185, 0.098, 0.003),
    d.box(d.dark, -0.084, 0, 0.013, 0.01, 0.01, 0.003),
  );
  d.toggle(camera, (f) => !!f.road_worn && f.road_stage === 'photo');
  d.solid(d.ivory, -9.403, 1, 3.857, 0.646, 2, 1.058, 0.048);
  d.box(d.dark, -9.074, 1.076, 3.857, 0.012, 1.61, 0.91);
  for (const y of [0.547, 0.879, 1.213, 1.516]) d.box(d.ivory, -9.037, y, 3.857, 0.101, 0.026, 0.881);
  const lid = d.b.dynamic(new THREE.Group());
  lid.position.set(-8.961, 1, 4.354);
  lid.name = 'roadFridgeDoor';
  lid.add(d.box(d.teal, 0, 0, -0.493, 0.105, 1.957, 1, 0.021), d.box(d.brass, 0.083, 0, -0.864, 0.049, 0.612, 0.042));
  d.on((f) => {
    lid.rotation.y = f.road_fridge ? -1.47 : 0;
  });
  const bottle = d.b.dynamic(new THREE.Group());
  bottle.add(
    d.can(d.teal, 0, 0.145, 0, 0.074, 0.29),
    d.can(d.teal, 0, 0.319, 0, 0.07, 0.07, 0.029),
    d.can(d.brass, 0, 0.397, 0, 0.029, 0.105),
    d.can(d.ivory, 0, 0.128, 0, 0.075, 0.102),
  );
  bottle.position.set(-8.996, 0.89, 3.688);
  d.on((f) => {
    if (f.road_champagne) bottle.position.set(-8.66, 0.946, 5.527);
    else bottle.position.set(-8.996, 0.89, 3.688);
  });
  d.solid(d.wood, -9.422, 0.497, 2.338, 0.559, 0.994, 1.1);
  d.box(d.dark, -9.214, 1.049, 2.338, 0.347, 0.123, 0.438, 0.028);
  for (let i = 0; i < 3; i++) d.box(i === 0 ? d.rust : d.ivory, -9.111, 1.117, 2.237 + i * 0.102, 0.084, 0.018, 0.071);
  plant(d, -9.43, 1, 2.681, 0.91);
  const x = -6.15,
    z = 4.22;
  d.can(d.wood, x, 0.757, z, 0.722, 0.072);
  d.can(d.dark, x, 0.367, z, 0.098, 0.722);
  d.can(d.brass, x, 0.035, z, 0.393, 0.07);
  d.b.solidC(x, 0.395, z, 1.26, 0.79, 1.26);
  for (const sign of [-1, 1]) {
    const cz = z + sign;
    d.box(d.wood, x, 0.443, cz, 0.492, 0.071, 0.432, 0.027);
    d.box(d.teal, x, 0.789, cz + sign * 0.219, 0.496, 0.38, 0.065, 0.028);
    for (const side of [-1, 1]) {
      d.box(d.wood, x + side * 0.193, 0.229, cz - sign * 0.181, 0.049, 0.452, 0.05);
      d.box(d.wood, x + side * 0.193, 0.488, cz + sign * 0.183, 0.049, 0.968, 0.05);
    }
    d.toggle(d.can(d.ivory, x, 0.805, z + 0.461 * sign, 0.161, 0.021), (f) => !!f.road_plates || !!f.road_eaten);
    d.toggle(d.can(d.rust, x, 0.835, z + 0.461 * sign, 0.114, 0.041), (f) => !!f.road_food && !f.road_eaten);
    d.toggle(d.can(d.teal, x + 0.31 * sign, 0.879, z + 0.427 * sign, 0.049, 0.158), (f) => !!f.road_drink && (sign < 0 || !f.road_raised));
    const glass = d.b.dynamic(new THREE.Group());
    glass.position.set(x - .29 * sign, .8, z + .42 * sign);
    glass.add(d.can(d.brass,0,.009,0,.047,.012), d.can(d.brass,0,.052,0,.006,.085),
      d.can(d.ivory,0,.133,0,.046,.089,.02),d.can(d.brass,0,.179,0,.045,.006));
    d.toggle(glass, f => !!f.road_champagne);
    const carton = d.b.dynamic(d.box(d.ivory, 0, 0, 0, 0.243, 0.21, 0.235, 0.014));
    d.on((f) => {
      carton.visible = !!f.road_food || !!f.road_eaten || !!f.road_indoor || !!f.road_wallet || f.road_stage === 'street';
      if (f.road_food && !f.road_eaten) carton.position.set(x + 0.167 * sign, 0.899, z);
      else carton.position.set(-8.227 + 0.166 * sign, 1.051, 5.402);
    });
    carton.position.set(-8.227 + 0.166 * sign, 1.051, 5.402);
  }
  pendant(d, x, z, 2.33, d.teal);
}

function bedroom(d: Decor) {
  d.solid(d.wood, 4.988, 0.259, 3.838, 1.437, 0.514, 2.15, 0.038);
  d.box(d.ivory, 4.988, 0.59, 3.838, 1.439, 0.181, 2.15, 0.079);
  d.box(d.teal, 4.988, 0.67, 4.068, 1.485, 0.16, 1.742, 0.063);
  d.box(d.ivory, 4.988, 0.738, 3.086, 1.074, 0.195, 0.421, 0.092);
  d.box(d.dark, 4.966, 0.795, 4.34, 0.852, 0.092, 0.538, 0.045);
  for (const s of [-1, 1]) {
    d.box(d.wood, 4.966 + s * 0.409, 0.89, 4.34, 0.049, 0.185, 0.517, 0.018);
    d.box(d.wood, 4.966, 0.89, 4.34 + s * 0.245, 0.843, 0.185, 0.044, 0.018);
  }
  d.toggle(d.box(d.ivory, 4.847, 0.868, 4.34, 0.41, 0.037, 0.313), (f) => !!f.road_folder);
  d.toggle(d.box(d.teal, 5.14, 0.893, 4.34, 0.334, 0.125, 0.314, 0.044), (f) => f.road_jumper === 'navy');
  d.toggle(d.box(d.mat(0x949499), 5.14, 0.893, 4.34, 0.334, 0.125, 0.314, 0.044), (f) => f.road_jumper === 'grey');
  d.toggle(d.box(d.dark, 4.883, 0.906, 4.32, 0.094, 0.026, 0.169, 0.009), (f) => !!f.road_phone);
  d.toggle(d.box(d.ivory, 4.712, 0.914, 4.334, 0.132, 0.031, 0.09), (f) => !!f.road_pass && !f.road_worn);
  d.toggle(d.box(d.ivory, 4.966, 0.916, 4.461, 0.072, 0.053, 0.059, 0.02), (f) => !!f.road_buds);
  d.toggle(d.box(d.dark, 4.979, 0.94, 3.739, 0.737, 0.362, 0.41, 0.041), (f) => !!f.road_case);
  d.box(d.ivory, 4.438, 0.759, 4.326, 0.159, 0.011, 0.238);
  d.solid(d.wood, 3.161, 1.16, 5.556, 1.945, 2.32, 0.576);
  d.box(d.dark, 3.161, 1.23, 5.263, 1.759, 1.999, 0.026);
  for (const y of [0.412, 0.92, 1.402, 2.24]) d.box(d.wood, 3.161, y, 5.248, 1.792, 0.06, 0.282);
  for (const [i, color] of ['grey', 'navy'].entries()) {
    d.toggle(
      d.box(d.mat(i === 0 ? 0x999999 : 0x293144), 2.928, 1.006 + i * 0.156, 5.168, 0.692, 0.148, 0.282, 0.044),
      (f) => f.road_jumper !== color,
    );
  }
  d.box(d.rust, 3.653, 0.619, 5.187, 0.531, 0.341, 0.321, 0.011);
  d.label('KEEP', 3.654, 0.626, 5.02, 0.263, 0.084, '#ffdfb7', '#50322a', PI);
  d.solid(d.wood, 3.983, 0.403, -1.397, 1.758, 0.806, 0.615);
  d.box(d.ivory, 3.983, 0.844, -1.392, 1.792, 0.101, 0.643, 0.022);
  d.can(d.ivory, 3.981, 0.949, -1.337, 0.198, 0.118, 0.281);
  d.box(d.brass, 4, 1.63, -1.699, 1.324, 1.18, 0.061);
  d.box(d.mat(0x94b2b2), 4, 1.63, -1.662, 1.258, 1.106, 0.018);
  d.solid(d.ivory, 5.364, 0.486, 0.396, 0.726, 0.972, 0.873, 0.028);
  d.tube(d.brass, [4.97, 0.43, 0.396], [5.013, 0.43, 0.396], 0.293);
  d.tube(d.dark, [4.954, 0.43, 0.396], [4.98, 0.43, 0.396], 0.247);
  d.box(d.teal, 4.98, 0.84, 0.41, 0.061, 0.111, 0.351);
  d.tube(d.brass, [2.33, 2.25, -1.5], [2.33, 2.25, 1.46], 0.023);
  for (let i = 0; i < 17; i++) d.can(d.teal, 2.334 + Math.sin((i * PI) / 2) * 0.054, 1.258, -1.46 + i * 0.12, 0.096, 1.974);
}

export function flat(d: Decor) {
  passage(d, 0, 2);
  passage(d, 4, 2);
  passage(d, 0, 6);
  for (const z of [0, 4]) passage(d, -2, z, true);
  passage(d, 2, 4, true);
  d.solid(d.plaster, 2, 1.6, 0, 0.18, 3.22, 4);
  const leaf = d.b.dynamic(new THREE.Group());
  leaf.position.set(-1, 0, 6);
  leaf.add(d.box(d.teal, 1, 1.203, 0, 2, 2.406, 0.095, 0.022));
  for (const x of [0.522, 1.478])
    for (const y of [0.63, 1.77]) leaf.add(d.box(d.mat(0x295254), x, y, -0.051, 0.772, 0.862, 0.019, 0.008));
  leaf.add(d.box(d.brass, 1.794, 1.12, -0.093, 0.236, 0.039, 0.059));
  const entry = d.b.solid(-1, 0, 5.94, 1, 2.4, 6.06);
  d.on((f) => {
    entry.setEnabled(!f.road_door);
    leaf.rotation.y = f.road_door ? 1.51 : 0;
  });
  // Guidebooks beside the door and an old doormat inside the threshold.
  books(d, -1.712, 0.1, 5.732, 10);
  d.box(d.wood, -1.478, 0.049, 5.756, 0.652, 0.098, 0.233);
  d.box(d.mat(0x634a3c), 0, 0.008, 5.423, 1.276, 0.016, 0.656);
  for (let i = 0; i < 18; i++) d.box(d.mat(0x8c6d52), -0.581 + i * 0.068, 0.019, 5.423, 0.025, 0.006, 0.562);
  // Shelves in the background of the photograph.
  d.solid(d.wood, -3.984, 0.398, 5.562, 2.563, 0.796, 0.346);
  for (const x of [-5.235, -2.731]) d.box(d.wood, x, 1.581, 5.574, 0.067, 1.678, 0.309);
  for (let row = 0; row < 4; row++) {
    const y = 0.798 + row * 0.406;
    d.box(d.wood, -3.984, y, 5.563, 2.521, 0.041, 0.348);
    books(d, -5.117, y + 0.024, 5.488, 13 + row * 3);
    books(d, -3.46, y + 0.024, 5.483, 11);
  }
  plant(d, -3.813, 2.044, 5.528, 0.877);

  // Sliding balcony door, transom and textile curtains.
  for (const x of [-9.84, -8.6, -6.6, -6, -2.18]) d.box(d.wood, x, 1.6, -2, 0.096, 3.2, 0.152);

  d.solid(d.teal, -4.303, 1.6, -2, 4.594, 3.2, 0.147);
  d.solid(d.teal, -9.267, 1.6, -2, 1.334, 3.2, 0.147);
  d.solid(d.teal, -7.6, 2.863, -2, 2, 0.674, 0.147);
  const slide = d.b.dynamic(d.box(d.glass, -7.6, 1.263, -2, 1.987, 2.512, 0.036));
  const handle = d.b.dynamic(d.box(d.brass, -6.81, 1.195, -1.931, 0.042, 0.377, 0.045));
  const balcony = d.b.solid(-8.6, 0, -2.032, -6.6, 2.515, -1.968, undefined, 'glass');
  d.on((f) => {
    balcony.setEnabled(!f.road_balcony);
    slide.position.x = f.road_balcony ? -5.6 : -7.6;
    handle.visible = !f.road_balcony;
  });
  for (const x of [-8.792, -6.403])
    for (let i = 0; i < 7; i++) {
      d.can(d.mat(i % 2 ? 0xe5b36e : 0xe6a567), x + (i - 3) * 0.052, 1.377, -1.821, 0.071, 2.65);
    }
  study(d);
  kitchen(d);
  lounge(d);
  bedroom(d);
  pendant(d, 0, 4, 2.785, d.brass);
  pendant(d, 3.7, 3.64, 2.672, d.ivory);
  pendant(d, 4, 0, 2.66, d.teal);
  d.b.light([-6.407, 2.661, -2.46], 'wall', 0, undefined, { embedded: true });
  d.b.light([-8.374, 1.404, 5.319], 'wall', 0, undefined, { embedded: true });
}
