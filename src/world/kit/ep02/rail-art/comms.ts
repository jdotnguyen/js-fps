import * as THREE from 'three';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { lathe } from '../../shapes.ts';
import { label, paint } from './castings.ts';
import { amber, bronze, enamel, half, ivory, print } from './fittings.ts';

const route = piece('rail_dispatch', (pb, m) => {
  const { rod, bolt } = fittings(pb, m);
  // Independent route mimic over the offline concourse camera desk.
  const face = print(1.89, 0.82, (g, w, h) => {
    g.fillStyle = '#19211f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = g.strokeStyle = '#ffe6b2';
    g.font = 'bold 68px Arial';
    g.fillText('TAG    /    R16', 55, 96);
    g.font = 'bold 36px Arial';
    g.fillText('LOWER TRANSIT    •    SECTOR B', 780, 90);
    g.lineWidth = 6;
    g.beginPath();
    for (const y of [300, 354]) {
      g.moveTo(70, y);
      g.lineTo(w - 70, y);
    }
    g.moveTo(190, 300);
    g.lineTo(313, 423);
    g.lineTo(660, 423);
    g.lineTo(783, 300);
    g.moveTo(906, 354);
    g.lineTo(1029, 231);
    g.lineTo(1202, 231);
    g.stroke();
    g.font = 'bold 29px Arial';
    g.textAlign = 'center';
    for (const [i, label] of ['DOCK', 'R14', 'R15', 'R16', 'SIDING', 'SOUTH'].entries()) {
      const x = 148 + i * 220;
      g.fillRect(x - 4, 263, 8, 129);
      g.fillText(label, x, 521);
    }
  });
  pb.add(rounded(2.02, 0.946, 0.179, 0.036, 1), m.steelScratched, at(0, 2.45, 0.24));
  pb.add(new THREE.PlaneGeometry(1.89, 0.82), face, at(0, 2.45, 0.145, 0, Math.PI));
  for (let i = 0; i < 11; i++) {
    const x = 0.745 - i * 0.149;
    rod(x, 2.637, 0.149, x, 2.637, 0.103, 0.034, bronze);
    pb.add(new THREE.SphereGeometry(0.023, 10, 6), i === 6 || i === 7 ? m.black : amber, at(x, 2.637, 0.101));
  }
  for (const x of [-0.967, 0.967]) for (const y of [2.04, 2.86]) bolt(x, y, 0.147);
});

// East extension of the live console. A paper timetable with a loose
// handset, a vacuum flask and the panel of call selectors behind it.
const desk = piece('rail_call_desk', (pb, m) => {
  const { box, bolt, rod } = fittings(pb, m);
  box(m.steelDark, 1.88, 0.84, 0.72, 0, 0.42, 0);
  const edge = paint(m.steelBrushed, 0xf4e2c3);
  pb.add(rounded(1.94, 0.055, 1.067, 0.017, 1), edge, at(0, 0.8725, -0.124));
  box(bronze, 1.92, 0.013, 0.012, 0, 0.862, -0.658);
  const skin = paint(m.servicePaint, 0xa4b097);
  box(skin, 1.88, 0.54, 0.28, 0, 1.121, 0.22);
  // A short switchboard leaves the side of the first CRT and the clock visible.
  // Pilot lights and push buttons sit on an inclined sill below the meters.
  for (const x of [-0.71, -0.24, 0.24, 0.71]) {
    pb.add(rounded(0.459, 0.251, 0.071, 0.018, 1), skin, at(x, 0.994, -0.013, 0.649));
    for (let i = -2; i <= 2; i++) {
      const u = x + i * 0.069;
      box(i === 1 || i === -2 && x > 0 ? amber : m.black, 0.037, 0.021, 0.018, u, 1.065, -0.013);
      rod(u, 0.995, -0.048, u, 1.031, -0.096, 0.026, m.rubber);
      bolt(u, 1.031, -0.1);
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.187 + i * 0.182;
      box(skin, 0.456, 0.172, 0.038, x, y, -0.373);
      box(m.rubber, 0.205, 0.05, 0.02, x, y + 0.023, -0.397);
      box(m.steelBrushed, 0.181, 0.024, 0.05, x, y + 0.038, -0.408);
    }
    box(m.black, 0.33, 0.208, 0.054, x, 1.24, 0.06);
    box(ivory, 0.285, 0.161, 0.02, x, 1.246, 0.025);
    for (let i = -5; i <= 5; i++) box(m.black, 0.006, 0.029, 0.006, x + 0.022 * i, 1.298 - i * i * 0.001, 0.011, -i * 0.08);
    box(m.black, 0.007, 0.121, 0.008, x, 1.235, 0.005, 0.45 * x);
    box(edge, 0.44, 0.019, 0.319, x, 1.39, 0.22);
  }
  label(pb, 'CALL    INCOMING', 0.33, 0.064, -0.711, 1.114, -0.003, '#c98742', '#291b12');
  for (const x of [-0.862, 0.861]) {
    for (let j = 0; j < 6; j++) box(m.steelDark, 0.012, 0.1, 0.04, x + (j - 3) * 0.015, 1.067, 0.074);
  }
  const time = print(0.4, 0.31, (g, w, h) => {
    g.fillStyle = '#ebd6ab';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#342819';
    g.font = 'bold 20px Georgia';
    g.fillText('Rail Timetable    /    R16', 12, 27);
    g.font = '14px monospace';
    for (let i = 0; i < 9; i++) {
      g.fillRect(10, 38 + i * 20, w - 20, 1);
      g.fillText('0' + (i + 1) + ':15    CAR ' + (i % 2 ? 'A' : 'B') + '      NORTH PIER', 15, 54 + i * 20);
    }
  });
  box(m.rubber, 0.53, 0.017, 0.398, -0.472, 0.908, -0.371);
  pb.add(new THREE.PlaneGeometry(0.495, 0.37), time, at(-0.472, 0.922, -0.371, -half, Math.PI));
  for (const x of [-0.642, -0.302]) {
    rod(x, 0.925, -0.34, x, 1.011, -0.34, 0.06, m.rubber);
    for (const y of [0.931, 0.946]) rod(x, y, -0.34, x, y + 0.009, -0.34, 0.066, m.black);
  }
  pb.add(rounded(0.414, 0.058, 0.071, 0.024), m.rubber, at(-0.472, 1.003, -0.34));
  rod(-0.641, 0.967, -0.34, -0.302, 0.967, -0.34, 0.014, m.steelDark);
  rod(-0.122, 0.914, -0.247, -0.054, 0.914, -0.52, 0.009, bronze);
  const cord = Array.from({ length: 221 }, (_, i) => {
    const t = i / 220, a = t * Math.PI * 64;
    return new THREE.Vector3(-0.642 - 0.217 * t + 0.014 * Math.cos(a),
      0.929 + 0.014 * Math.sin(a) + 0.042 * (1 - t) ** 12, -0.34 - 0.429 * Math.sin(Math.PI * t) + 0.36 * t);
  });
  pb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cord), 220, 0.005, 5), m.cable);
  rod(0.09, 0.901, -0.241, 0.09, 1.23, -0.241, 0.071, enamel(0x33569c));
  for (const y of [0.9, 1.207]) rod(0.09, y, -0.241, 0.09, y + 0.033, -0.241, 0.074, edge);
  rod(0.09, 1.24, -0.241, 0.09, 1.291, -0.241, 0.056);
  pb.solid(-0.94, 0, -0.646, 0.94, 0.9, 0.36, 'metal');
  pb.solid(-0.94, 0.9, 0, 0.94, 1.4, 0.36, 'metal');
});

const records = piece('rail_records', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  for (let i = 0; i < 3; i++) {
    const y = 0.798 + i * 0.074;
    box(m.steel, 0.36, 0.012, 0.29, 0.74, y, 0.15);
    box(ivory, 0.31, 0.039, 0.253, 0.74, y + 0.026, 0.15);
    for (const s of [-1, 1]) box(m.steelBrushed, 0.012, 0.074, 0.29, 0.74 + s * 0.174, y + 0.01, 0.15);
  }
  rod(-0.77, 0.775, 0.17, -0.77, 0.81, 0.17, 0.128, bronze);
  for (const x of [-0.78, -0.756]) {
    rod(x, 0.8, 0.17, x, 1.26, 0.24, 0.009);
    rod(x, 1.26, 0.24, x + 0.19, 1.45, -0.146, 0.009);
  }
  pb.add(lathe([[0, 0], [0.139, 0], [0.139, 0.024], [0.069, 0.121], [0.038, 0.133], [0.028, 0.177], [0, 0.177]]), bronze, at(-0.58, 1.3, -0.146));
  rod(-0.58, 1.287, -0.146, -0.58, 1.3, -0.146, 0.122, amber);
  pb.light([-0.58, 1.247, -0.146], 'wall', 0, undefined, { embedded: true, aim: [0, -1, -0.15] });
  pb.add(pipe([new THREE.Vector3(-0.8, 0.8, 0.17), new THREE.Vector3(-0.93, 0.79, 0.37), new THREE.Vector3(-0.95, 0.27, 0.429)], 0.009), m.cable);
});

// The tubes keep the cctv_wall feeds and their six independent states. The
// deep chamfered hoods frame the glass with the knobs on their lower lip.
const bank = piece('rail_crt_cases', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const skin = paint(m.servicePaint, 0xa6ae8d);
  const w = (2.2 - 0.24) / 3;
  const h = w * (0.44 / 0.62);
  box(m.steelDark, 2.235, 1.27, 0.32, 0, 2.35, 0.168);
  for (let i = 0; i < 6; i++) {
    const x = (i % 3 - 1) * (w + 0.06);
    const y = 1.87 + h / 2 + (i < 3 ? h + 0.06 : 0);
    for (const s of [-1, 1]) {
      const u = x + s * (w / 2 + 0.001);
      box(skin, 0.05, h + 0.049, 0.098, u, y, -0.13);
      box(m.steelDark, w - 0.05, 0.039, 0.058, x, y + s * h / 2, -0.145);
      for (const t of [-1, 1]) {
        box(m.steelDark, 0.043, 0.097, 0.054, u - s * 0.033, y + t * (h / 2 - 0.024), -0.152, -s * t * 0.78);
        bolt(u, y + t * (h / 2 - 0.019), -0.184);
      }
    }
    const v = y - h / 2;
    box(skin, w - 0.048, 0.066, 0.089, x, v + 0.005, -0.166);
    for (let j = 0; j < 13; j++) box(m.black, 0.007, 0.033, 0.012, x + 0.047 + j * 0.017, v, -0.211);
    for (const u of [x - 0.241, x - 0.172]) {
      rod(u, v, -0.21, u, v, -0.249, 0.024, m.rubber);
      bolt(u, v, -0.25);
    }
  }
  for (const s of [-1, 1]) {
    // Full-depth folded flanks and recessed carry handles on the end bays.
    const end = s * 1.098;
    box(skin, 0.04, 1.905, 0.465, end, 1.973, 0.059);
    for (let i = 0; i < 8; i++) {
      box(m.black, 0.045, 0.016, 0.258, end, 2.405 + i * 0.047, 0.037);
      box(skin, 0.055, 0.009, 0.265, end, 2.416 + i * 0.047, 0.037);
    }
    rod(s * 1.172, 1.57, -0.101, s * 1.172, 1.904, -0.101, 0.018, bronze);
    for (const y of [1.57, 1.904]) rod(end, y, -0.101, s * 1.172, y, -0.101, 0.018, bronze);
    box(skin, 0.101, 0.77, 0.307, s * 1.048, 1.363, -0.088);
    box(m.steelBrushed, 0.061, 0.036, 0.362, s * 1.051, 1.67, -0.095);
    for (let j = 0; j < 16; j++) box(m.black, 0.076, 0.012, 0.017, s * 1.048, 1.195 + j * 0.023, -0.243);
  }
  // Hinged angled key panel and Bakelite sockets below the live screen.
  for (let i = 0; i < 5; i++) {
    const u = i * 0.412 - 0.824;
    pb.add(new THREE.BoxGeometry(0.397, 0.225, 0.039), skin, at(u, 1.011, -0.304, 0.62));
    for (let j = -3; j <= 3; j++) {
      const x = u + j * 0.049;
      rod(x, 1.018, -0.314, x, 1.045, -0.369, 0.017, m.rubber);
      box(j === i - 2 ? amber : ivory, 0.031, 0.024, 0.004, x, 0.975, -0.365);
    }
  }
});

const seat = piece('rail_operator_chair', (pb, m) => {
  const { rod } = fittings(pb, m);
  const vinyl = paint(m.steelScratched, 0x6a4d38);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    const x = 0.303 * Math.cos(a), z = 0.303 * Math.sin(a);
    rod(0, 0.165, 0, x, 0.085, z, 0.021, m.steelBrushed);
    rod(x - 0.026, 0.049, z, x + 0.026, 0.049, z, 0.049, m.rubber);
  }
  rod(0, 0.092, 0, 0, 0.424, 0, 0.053, m.steelBrushed);
  pb.add(rounded(0.526, 0.127, 0.538, 0.062), vinyl, at(0, 0.467, 0));
  pb.add(rounded(0.524, 0.507, 0.099, 0.046), vinyl, at(0, 0.826, -0.245, -0.138));
  for (const s of [-1, 1]) {
    const x = 0.253 * s;
    rod(x, 0.427, -0.167, x, 0.946, -0.278, 0.016, m.steelBrushed);
    rod(x, 0.42, 0.182, x, 0.678, 0.182, 0.013, m.steelBrushed);
    pb.add(rounded(0.078, 0.06, 0.441, 0.027), m.rubber, at(x, 0.685, 0));
  }
  pb.solidC(0, 0.53, 0, 0.54, 1.06, 0.55, 'metal');
});

const counter = piece('rail_writing_table', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const finish = paint(m.concretePainted, 0xe0ceb8);
  pb.add(rounded(2.19, 0.059, 0.79, 0.019, 1), paint(m.steelBrushed, 0xe9d9bc), at(0, 0.745, 0));
  for (const s of [-1, 1]) {
    const x = s * 0.791;
    box(m.steelDark, 0.568, 0.699, 0.706, x, 0.35, 0);
    for (let i = 0; i < 4; i++) {
      const y = 0.145 + i * 0.163;
      box(finish, 0.559, 0.154, 0.052, x, y, -0.35);
      rod(x - 0.099, y, -0.401, x + 0.099, y, -0.401, 0.012);
      for (const dx of [-0.099, 0.099]) rod(x + dx, y, -0.401, x + dx, y, -0.359, 0.012);
    }
  }
  box(m.woodPanel, 1.814, 1.128, 0.063, 0.03, 1.817, 0.355);
  for (const s of [-1, 1]) box(m.steelBrushed, 1.82, 0.021, 0.068, 0.03, 1.817 + s * 0.558, 0.352);
  for (let i = 0; i < 5; i++) {
    const x = 0.7 - i * 0.33;
    const y = 1.92 + Math.sin(i * 4.6) * 0.106;
    const paper = print(0.297, 0.412, (g, w, h) => {
      g.fillStyle = i % 3 ? '#d3bea2' : '#adc2be';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#463429';
      g.font = 'bold 19px Georgia';
      g.fillText(['CALLS', 'DAY SHIFT', 'PLATFORM B', 'ROSTER', 'LOCKDOWN'][i]!, 13, 35);
      for (let j = 0; j < 16; j++) g.fillRect(13, 54 + 14 * j, 114 + 69 * Math.cos(j * (i + 1)), 3);
    });
    pb.add(new THREE.PlaneGeometry(0.297, 0.412), paper, at(x, y, 0.319, 0, Math.PI, 0.061 * Math.cos(i)));
    rod(x, y + 0.186, 0.326, x, y + 0.186, 0.298, 0.011, bronze);
  }
  pb.solidC(0, 0.388, 0, 2.19, 0.775, 0.79, 'metal');
});

// Below the coastal route chart are the shallow steel drawers used to
// store full-size signalling plans. The chart is a local engraved prop.
const plans = piece('rail_chart_case', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const skin = paint(m.servicePaint, 0xafb59e);
  const rail = paint(m.steelBrushed, 0xe9debf);
  box(m.steelDark, 1.56, 0.881, 0.536, 0, 0.445, 0);
  pb.add(rounded(1.598, 0.057, 0.61, 0.017, 1), rail, at(0, 0.906, -0.018));
  for (let i = 0; i < 7; i++) {
    const y = 0.143 + i * 0.111;
    const z = i === 4 ? -0.347 : -0.275;
    box(skin, 1.529, 0.103, 0.154, 0, y, z + 0.065);
    box(bronze, 0.206, 0.065, 0.017, 0, y, z - 0.021);
    box(ivory, 0.181, 0.046, 0.016, 0, y, z - 0.025);
    for (const s of [-1, 1]) {
      rod(s * 0.4, y, z - 0.062, s * 0.59, y, z - 0.062, 0.013, rail);
      for (const x of [0.4, 0.59]) rod(s * x, y, z - 0.062, s * x, y, z, 0.012, rail);
    }
  }
  box(m.woodPanel, 1.423, 0.974, 0.054, 0, 1.857, 0.218);
  const chart = print(1.356, 0.911, (g, w, h) => {
    g.fillStyle = '#bfaf91';
    g.fillRect(0, 0, w, h);
    // Nested depth contours with a survey grid and the station approach.
    for (let j = 0; j < 13; j++) {
      g.beginPath();
      g.moveTo(0, 0);
      for (let x = 0; x <= w; x += 3) {
        g.lineTo(x, h * 0.98 - 0.39 * x + 54 * Math.cos(x / 71 + j / 8) + 22 * Math.sin(x / 18) - j * 33);
      }
      g.lineTo(w, 0);
      g.fillStyle = j % 2 ? '#719399' : '#86a5a3';
      g.fill();
    }
    g.fillStyle = '#29353360';
    for (let x = 23; x < w; x += 74) g.fillRect(x, 0, 2, h);
    for (let y = 18; y < h; y += 74) g.fillRect(0, y, w, 2);
    g.fillStyle = '#423426';
    g.font = 'bold 35px Georgia';
    g.fillText('R16  /  SOUNDINGS', w - 381, h - 65);
    g.strokeStyle = '#832f1d';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(104, 491);
    g.lineTo(363, 285);
    g.lineTo(753, 285);
    g.stroke();
    for (const x of [363, 558, 753]) g.strokeRect(x - 10, 275, 20, 20);
  });
  pb.add(new THREE.PlaneGeometry(1.356, 0.911), chart, at(0, 1.857, 0.187, 0, Math.PI));
  for (const x of [-0.689, 0.689]) for (const y of [1.403, 2.306]) bolt(x, y, 0.188);
  for (let i = 0; i < 4; i++) {
    const u = -0.44 + 0.106 * i;
    box(i === 1 ? m.woodPanel : skin, 0.098, 0.324, 0.251, u, 1.097, -0.019);
    box(ivory, 0.071, 0.151, 0.008, u, 1.145, -0.148);
    rod(u, 0.997, -0.145, u, 0.997, -0.157, 0.018, m.black);
  }
  pb.solidC(0, 0.468, -0.023, 1.59, 0.936, 0.614, 'metal');
});

export const comms = [route, desk, records, bank, seat, counter, plans];
