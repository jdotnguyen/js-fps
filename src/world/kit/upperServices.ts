import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, MergeBuilder, pipe, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { PieceBuilder, strParam, type PieceDef } from './types.ts';
import { breakerHandle, canvasTexture, glow, lcg } from './upperIndustryShared.ts';
import { residentialFinish } from './upperResidentialParts.ts';

const halfTurn = Math.PI / 2;
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const prop = (id: string, generate: PieceDef['generate']): PieceDef => ({ id, family: 'prop', footprint: [0, 0], generate });

/** Printed enamel with a brass keyline. All three stations share the same switchboard lettering. */
function notice(b: PieceBuilder, title: string, note: string, w: number, y: number, z: number) {
  const map = canvasTexture(768, 240, c => {
    c.fillStyle = '#14272b';
    c.fillRect(0, 0, 768, 240);
    c.fillStyle = '#e3a342';
    c.fillRect(0, 0, 17, 240);
    c.fillRect(46, 140, 677, 3);
    c.font = 'bold 82px sans-serif';
    c.fillStyle = '#e9ead6';
    c.fillText(title, 42, 111, 680);
    c.fillStyle = '#ffc579';
    c.font = 'bold 44px monospace';
    c.fillText(note, 44, 205, 677);
  });
  b.add(new THREE.PlaneGeometry(w, w * 240 / 768), new THREE.MeshBasicMaterial({ map, color: 0xdce0dc }), at(0, y, z));
}

const plate = prop('ud_services_notice', (p, _rng, m) => {
  const b = new PieceBuilder();
  if (p.menu) {
    const f = residentialFinish(m);
    const chalk = canvasTexture(896, 560, c => {
      c.fillStyle = '#203631';
      c.fillRect(0, 0, 896, 560);
      c.strokeStyle = '#cdd7c7';
      c.lineWidth = 3;
      c.strokeRect(18, 18, 860, 524);
      c.fillStyle = '#ffdb8b';
      c.font = 'bold 76px Georgia, serif';
      c.fillText('NIGHT SHIFT', 66, 123);
      c.beginPath();
      c.moveTo(819, 59);
      c.bezierCurveTo(740, 136, 691, 129, 637, 83);
      c.bezierCurveTo(695, 44, 738, 38, 819, 118);
      c.closePath();
      c.stroke();
      c.fillRect(669, 78, 9, 9);
      c.fillRect(58, 154, 777, 4);
      c.font = 'italic 61px Georgia, serif';
      c.fillStyle = '#e0e9d8';
      c.fillText('Tomato soup', 88, 244);
      c.fillText('Hake & garden peas', 96, 342);
      c.fillText('Fresh bread', 75, 446);
      c.strokeStyle = '#f2996b';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(78, 349);
      c.lineTo(637, 309);
      c.stroke();
      c.fillStyle = '#f2996b';
      c.font = 'italic 50px Georgia, serif';
      c.fillText('out', 669, 325);
    });
    b.add(rounded(1.81, 1.17, 0.072, 0.021, 1), f.wood);
    b.add(new THREE.PlaneGeometry(1.72, 1.075), new THREE.MeshStandardMaterial({
      map: chalk, emissiveMap: chalk, emissive: 0x655943, roughness: 0.94,
    }), at(0, 0, 0.038));
    b.add(box(1.83, 0.041, 0.136), f.wood, at(0, -0.574, 0.046));
    for (const x of [0.49, 0.64]) b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.095, 8), f.chalk, at(x, -0.541, 0.073, 0, x, halfTurn));
    return b.build();
  }
  b.add(rounded(1.46, 0.475, 0.065, 0.016, 1), m.steelBrushed);
  notice(b, strParam(p, 'label', ''), strParam(p, 'note', ''), 1.4, 0, 0.036);
  return b.build();
});

/** The recovery kits sit on the deck, often below the sill of a partition. */
const aid = prop('ud_works_first_aid', (_p, _rng, m) => {
  const b = new PieceBuilder();
  const map = canvasTexture(512, 176, c => {
    c.fillStyle = '#12624d';
    c.fillRect(0, 0, 512, 176);
    c.strokeStyle = c.fillStyle = '#edfff3';
    c.lineWidth = 4;
    c.strokeRect(6, 6, 500, 164);
    c.fillRect(33, 68, 120, 40);
    c.fillRect(73, 28, 40, 120);
    c.font = 'bold 77px sans-serif';
    c.fillText('FIRST AID', 177, 116, 306);
  });
  b.add(rounded(1.38, 0.51, 0.072, 0.023, 1), m.steelBrushed);
  b.add(new THREE.PlaneGeometry(1.32, 0.454), new THREE.MeshBasicMaterial({ map, color: 0xc6d3cd }), at(0, 0, 0.039));
  return b.build();
});

const selector = prop('ud_services_panel', (p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  const override = !!p.override;
  if (override) {
    // Trace the reserve feeder back from the end of the test bay, just above the reel.
    for (let i = 0; i < 3; i++) {
      const y = 1.49 + i * 0.182;
      b.add(new THREE.CylinderGeometry(0.037, 0.037, 5.25, 12), i === 1 ? f.brass : m.steelBrushed, at(-3.15, y, 0.11, 0, 0, halfTurn));
      for (const x of [-0.603, -1.76, -3.29, -4.78]) {
        b.add(new THREE.CylinderGeometry(0.053, 0.053, 0.145, 12), f.ceramic, at(x, y, 0.11, 0, 0, halfTurn));
        b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.042, 12), [f.redCross, f.brass, f.petrol][i]!, at(x, y, 0.11, 0, 0, halfTurn));
      }
    }
    for (const x of [-1.76, -3.29, -4.78]) {
      b.add(rounded(0.213, 0.682, 0.123, 0.018, 1), m.steelDark, at(x, 1.672, 0));
      for (const y of [1.393, 1.962]) b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.044, 6), f.brass, at(x, y, 0.069, halfTurn));
    }
  }
  b.add(rounded(1.09, 1.36, 0.22, 0.051), m.paintTeal, at(0, 1.42, 0.1));
  b.add(rounded(1, 1.26, 0.054, 0.023), m.steelBrushed, at(0, 1.42, 0.217));
  b.add(rounded(0.896, 0.68, 0.024, 0.015), m.steelDark, at(0, 1.27, 0.25));
  notice(b, override ? 'OVERRIDE' : 'EXTRACTOR', override ? 'DRIVE GUIDE  /  +1 UNIT' : 'CUT FOR WORKSHOP', 0.9, 1.826, 0.25);
  for (const side of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.037, 0.037, 0.78, 10), m.steel, at(side * 0.33, 0.39, 0.079));
    b.add(new THREE.CylinderGeometry(0.054, 0.054, 0.09, 10), f.brass, at(side * 0.33, 0.73, 0.079));
    b.add(rounded(0.092, 0.365, 0.081, 0.02, 1), m.steel, at(side * 0.2, 1.26, 0.28));
    for (let i = 0; i < 7; i++)
      b.add(box(i % 3 ? 0.048 : 0.093, 0.013, 0.014), f.creamWorn, at(side * 0.336, 1.078 + i * 0.062, 0.267));
  }
  const lever = new MergeBuilder();
  for (const x of [-0.2, 0.2]) lever.add(box(0.037, 0.05, 0.24), m.steelBrushed, at(x, 0, 0.12));
  lever.add(new THREE.CylinderGeometry(0.05, 0.05, 0.53, 14), f.pin, at(0, 0, 0.246, 0, 0, halfTurn));
  const handle = lever.build('ud_services_lever');
  b.dynamic(new THREE.Group()).add(handle);
  handle.position.set(0, 1.26, 0.319);
  const move = breakerHandle(b, handle, 0.77);
  const lens = glow(0xffaa33, 0.72);
  const pilot = b.dynamic(new THREE.Mesh(rounded(0.37, 0.058, 0.018, 0.009), lens));
  pilot.position.set(0, 1.55, 0.27);
  function set(active: boolean) {
    move(active);
    lens.emissive.setHex(active ? 0x44ffaa : 0xffaa33);
    lens.color.copy(lens.emissive);
  }
  set(false);
  b.on('upper:services', state => set((state as { off: boolean; override: boolean })[override ? 'override' : 'off']));
  b.on('level:reset', () => set(false));
  b.solidC(0, 1.42, 0.18, 1.07, 1.36, 0.36, 'metal');
  b.add(rounded(1.08, 0.102, 0.46, 0.024), m.steelDark, at(0, 2.245, 0.22));
  b.add(box(0.92, 0.032, 0.084), glow(0xffc777, 0.59, 0xc39c66), at(0, 2.181, 0.395));
  b.light([0, 2.14, 0.47], 'wall', 0, undefined, {
    embedded: true, aim: [0, -1, -0.12], cone: 75, fill: { ahead: 0.48, share: 0.48 },
    optics: { decay: 1.35, penumbra: 0.75 },
  });
  return b.build();
});

const extractor = prop('ud_galley_extractor', (_p, _rng, m) => {
  const b = new PieceBuilder();
  const y = 1.61;
  const light = glow(0xff9543, 1.1, 0x371e0f);
  b.add(rounded(2.67, 2.67, 0.185, 0.057), m.steelDark, at(0, y, 0.073));
  for (const side of [-1, 1]) {
    b.add(box(0.064, 2.65, 0.085), m.paintTeal, at(side * 1.285, y, 0.176));
    b.add(box(2.49, 0.064, 0.085), m.paintTeal, at(0, y + side * 1.282, 0.176));
    for (const end of [-1, 1]) {
      b.add(rounded(0.238, 0.238, 0.112, 0.029, 1), m.steel, at(side * 1.116, y + end * 1.116, 0.209));
      b.add(new THREE.CylinderGeometry(0.058, 0.058, 0.058, 6), m.steelBrushed, at(side * 1.116, y + end * 1.116, 0.287, halfTurn));
    }
  }
  const grille = b.dynamic(new THREE.Mesh(new THREE.CircleGeometry(1.16, 48), light));
  grille.position.set(0, y, 0.17);
  grille.userData.noShadow = true;
  const rotor = new MergeBuilder();
  for (let i = 0; i < 7; i++) {
    const axis = at(0, 0, 0, 0, 0, i * Math.PI * 2 / 7);
    rotor.add(rounded(0.98, 0.29, 0.031, 0.014, 1), m.steelDark, axis.multiply(at(0.61, 0, 0, 0.13, 0, 0.18)));
  }
  const blades = rotor.build('ud_galley_blades');
  b.dynamic(new THREE.Group()).add(blades);
  blades.position.set(0, y, 0.24);
  for (let n = 1; n <= 8; n++)
    b.add(new THREE.TorusGeometry(n * 0.145, n === 8 ? 0.056 : 0.009, 5, 44), m.steelBrushed, at(0, y, 0.32));
  for (let n = 0; n < 4; n++)
    b.add(box(2.34, 0.017, 0.018), m.steel, at(0, y, 0.33, 0, 0, n * Math.PI / 4));
  b.add(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 20), m.paintTeal, at(0, y, 0.3, halfTurn));
  b.add(new THREE.CylinderGeometry(0.104, 0.116, 0.04, 8), m.steelBrushed, at(0, y, 0.405, halfTurn));
  b.solidC(0, y, 0.17, 2.67, 2.67, 0.34, 'metal');
  let on = true;
  let speed = 1;
  b.soundLoop({ sound: 'freightFanLoop', pos: [0, y, 0.45], gain: 0.78, rate: 1.08, reverb: 0.15, maxDist: 16, active: () => on });
  b.tick((_t, dt) => {
    speed = THREE.MathUtils.damp(speed, on ? 1 : 0, 2.5, dt);
    blades.rotation.z -= dt * speed * 3.75;
  });
  b.on('upper:services', state => { on = !(state as { off: boolean }).off; });
  b.on('level:reset', () => { on = true; speed = 1; });
  b.light([0, y, 0.49], 'wall', 0, undefined, { embedded: true, aim: [0, -0.18, 1], cone: 64, emissive: light });
  return b.build();
});

const aprons = prop('ud_galley_aprons', (_p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  b.add(rounded(2.81, 0.222, 0.085, 0.022, 1), f.woodDark, at(0, 2.013, 0.039));
  b.add(new THREE.CylinderGeometry(0.025, 0.025, 2.77, 10), m.steelBrushed, at(0, 2.022, 0.147, 0, 0, halfTurn));
  for (const s of [-1, 1]) b.add(box(0.052, 0.054, 0.121), f.brass, at(1.322 * s, 2.022, 0.137));
  for (const [i, x] of [-1.03, -0.343, 0.343, 1.03].entries()) {
    b.add(new THREE.TorusGeometry(0.058, 0.008, 5, 12, 1.53 * Math.PI), f.chrome, at(x, 1.998, 0.152, 0, halfTurn, -0.26));
    if (i === 1) continue;
    const cloth = i === 2 ? f.duvet : f.sheet;
    const position = (u: number, v: number) => {
      const width = 0.33 + 0.251 * THREE.MathUtils.smoothstep(v, 0, 0.45) + 0.054 * v;
      const fold = 0.031 * Math.sin(u * 20 + v + i) + 0.015 * Math.cos(u * 36 - v * 3);
      return new THREE.Vector3(x + (u - 0.5) * width + 0.049 * v * Math.cos(i), 1.718 - v * (1.171 + 0.07 * i) + 0.52 * fold,
        0.129 + fold * (1 + 0.96 * v));
    };
    const apron = new THREE.PlaneGeometry(1, 1, 22, 14);
    const points = apron.getAttribute('position');
    const uv = apron.getAttribute('uv');
    for (let n = 0; n < points.count; n++) {
      const pt = position(uv.getX(n), 1 - uv.getY(n));
      points.setXYZ(n, pt.x, pt.y, pt.z);
    }
    apron.computeVertexNormals();
    b.add(apron, cloth);
    b.add(pipe([position(0.1, 0), new THREE.Vector3(x, 1.957, 0.149), position(0.9, 0)], 0.013, 1, 5), cloth);
    for (const edge of [0, 1]) {
      const tie = position(edge, 0.42);
      const s = edge ? 1 : -1;
      b.add(pipe([tie, tie.clone().add(new THREE.Vector3(s * 0.045, -0.092, 0.039)),
        tie.clone().add(new THREE.Vector3(s * 0.014, -0.467, 0.011))], 0.011, 1, 5), cloth);
    }
  }
  return b.build();
});

/** A dropped tray and the same produce on the cutting bench. */
function tomato(b: PieceBuilder, fruit: THREE.Material, stem: THREE.Material, x: number, y: number, z: number) {
  b.add(new THREE.SphereGeometry(0.052, 10, 7).scale(1, 0.84, 1), fruit, at(x, y + 0.043, z));
  for (let n = 0; n < 3; n++)
    b.add(new THREE.SphereGeometry(0.021, 5, 3).scale(1, 0.158, 0.35), stem, at(x, y + 0.086, z, 0, n * Math.PI / 3));
}

const spill = prop('ud_galley_spill', (_p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  b.add(rounded(0.641, 0.023, 0.434, 0.011, 1), m.steelBrushed, at(0, 0.015, 0));
  b.add(rounded(0.59, 0.013, 0.383, 0.006, 1), m.steel, at(0, 0.027, 0));
  b.add(new THREE.CylinderGeometry(0.113, 0.158, 0.072, 20), f.ceramic, at(0.072, 0.073, -0.028, 0, 0, 0.12));
  b.add(new THREE.CylinderGeometry(0.05, 0.045, 0.118, 12), m.steelBrushed, at(0.618, 0.051, -0.056, halfTurn, 0.82));
  for (const [x, z] of [[-0.29, 0.33], [-0.61, 0.21], [-0.36, 0.57], [-0.88, 0.36], [0.382, 0.16]] as const)
    tomato(b, f.pin, f.lockerOlive, x, 0, z);
  for (const [x, z] of [[0.164, 0.324], [0.23, 0.442], [0.409, 0.705]] as const)
    b.add(new THREE.SphereGeometry(0.074, 9, 5).scale(1.33, 0.28, 0.55), f.lockerOlive, at(x, 0.019, z, 0, 5 * z));
  return b.build();
});

/** The three heat lamps share the existing prep circuit, including its blackout. */
function hotPass(b: PieceBuilder, m: Materials) {
  const f = residentialFinish(m);
  const bulbs = new MergeBuilder();
  const glass = glow(0xffa150, 1.45, 0x48321d);
  b.add(rounded(3.286, 0.095, 0.154, 0.018, 1), m.steelDark, at(0, 3.152, 0.074));
  for (const x of [-1.16, 0, 1.16]) {
    b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.6, 10), f.rubber, at(x, 2.816, 0.074));
    b.add(lathe([[0.271, 0], [0.268, 0.032], [0.149, 0.189], [0.073, 0.232], [0.059, 0.314], [0, 0.314]], 24),
      m.paintTeal, at(x, 2.238, 0.074));
    b.add(new THREE.TorusGeometry(0.269, 0.014, 6, 24), f.brass, at(x, 2.236, 0.074, halfTurn));
    b.add(new THREE.CylinderGeometry(0.069, 0.069, 0.037, 16), f.brass, at(x, 2.535, 0.074));
    bulbs.add(new THREE.SphereGeometry(0.253, 20, 8).scale(1, 0.278, 1), glass, at(x, 2.239, 0.074));
  }
  const lenses = b.dynamic(bulbs.build('ud_hot_pass'));
  lenses.children[0]!.userData.noShadow = true;
  b.light([0, 2.139, 0.074], 'ceiling', 0, undefined, {
    embedded: true, aim: [0, -1, 0.26], cone: 79, fill: { share: 0.53, ahead: 0.33 }, emissive: glass,
    optics: { decay: 1.35, penumbra: 0.8 },
  });
  // One gap on the rail, in line with the serving tray on the floor.
  for (const [i, x] of [-1.27, -1.07, -0.87, -0.23, -0.03, 0.16, 0.4, 0.95, 1.16].entries()) {
    const ticket = at(x, 1.562, -0.023, -0.16, 0, 0.08 * Math.sin(i * 6.9));
    b.add(box(0.141, 0.226, 0.004), i % 3 ? f.paper : f.noteYellow, ticket);
    b.add(box(0.053, 0.039, 0.02), f.brass, at(x, 1.668, -0.021));
    for (let j = 0; j < 5; j++) {
      const w = j ? 0.084 + Math.cos(i + j) * 0.026 : 0.113;
      b.add(box(w, j ? 0.004 : 0.017, 0.002), j ? f.ink : f.redCross, ticket.clone().multiply(at(w / 2 - 0.055, 0.06 - j * 0.03, 0.006)));
    }
  }
}

/** Counter-height serving trolley. A last row of hot plates, or a cut loaf and prep board. */
const island = prop('ud_galley_island', (p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  b.add(rounded(3.72, 0.074, 1.22, 0.024), m.steelBrushed, at(0, 1, 0));
  b.add(box(3.64, 0.052, 1.12), m.steel, at(0, 0.24, 0));
  b.solidC(0, 0.52, 0, 3.7, 1.04, 1.21, 'metal');
  for (const x of [-1.73, 0, 1.73]) for (const z of [-0.5, 0.5]) {
    b.add(new THREE.CylinderGeometry(0.038, 0.038, 0.86, 8), m.steelBrushed, at(x, 0.56, z));
    b.add(new THREE.CylinderGeometry(0.083, 0.083, 0.064, 12), f.rubber, at(x, 0.083, z, halfTurn));
  }
  for (const x of [-1.19, -0.48, 0.45, 1.21]) {
    b.add(rounded(0.62, 0.32, 0.79, 0.03, 1), f.petrol, at(x, 0.43, 0.035));
    b.add(box(0.65, 0.049, 0.82), f.creamWorn, at(x, 0.588, 0.035));
    b.add(box(0.16, 0.048, 0.01), f.rubber, at(x, 0.5, 0.435));
  }
  if (p.prep) {
    for (const [x, z] of [[-1.24, 0.28], [-1.05, 0.17], [-0.95, 0.291], [-1.14, 0.42], [-0.537, 0.182]] as const)
      tomato(b, f.pin, f.lockerOlive, x, 1.037, z);
    b.add(rounded(1.3, 0.044, 0.71, 0.019), f.wood, at(0.56, 1.059, 0.056, 0, -0.11));
    for (let n = 0; n < 6; n++) {
      const slice = n === 0 ? 0.34 : 0.038;
      b.add(rounded(slice, 0.131, 0.18, 0.06), n === 0 ? f.woodDark : f.creamWorn,
        at(n === 0 ? 0.26 : 0.46 + n * 0.052, 1.149, 0.094 + n * 0.008, 0, -0.11, n ? -0.24 : 0));
    }
    b.add(box(0.315, 0.006, 0.057), f.chrome, at(0.59, 1.086, -0.121, 0, -0.11));
    b.add(rounded(0.14, 0.025, 0.03, 0.009), f.plastic, at(0.812, 1.094, -0.095, 0, -0.11));
    for (const x of [-1.43, -1.09, -0.74]) {
      b.add(new THREE.CylinderGeometry(0.113, 0.117, 0.29, 16), x === -1.09 ? f.ration : f.petrol, at(x, 1.184, -0.24));
      b.add(new THREE.CylinderGeometry(0.118, 0.118, 0.019, 16), m.steelBrushed, at(x, 1.339, -0.24));
    }
  } else {
    hotPass(b, m);
    for (const x of [-1.21, -0.37, 0.42, 1.29]) {
      b.add(rounded(0.57, 0.027, 0.42, 0.012, 1), f.creamWorn, at(x, 1.051, 0.165, 0, x * 0.067));
      b.add(new THREE.CylinderGeometry(0.147, 0.102, 0.072, 20), f.ceramic, at(x, 1.101, 0.185));
      b.add(new THREE.CircleGeometry(0.133, 20), f.walnut, at(x, 1.138, 0.185, -halfTurn));
      b.add(new THREE.CylinderGeometry(0.05, 0.043, 0.121, 12), m.steelBrushed, at(x + 0.196, 1.127, 0.072));
    }
    for (const x of [-1.61, 1.61])
      b.add(new THREE.CylinderGeometry(0.028, 0.028, 0.61, 8), m.steelBrushed, at(x, 1.34, -0.29));
    b.add(rounded(3.46, 0.056, 0.49, 0.016), m.steelBrushed, at(0, 1.669, -0.28));
    b.add(box(3.23, 0.032, 0.042), f.brass, at(0, 1.655, -0.032));
    b.solidC(0, 1.67, -0.28, 3.46, 0.056, 0.49, 'metal');
  }
  return b.build();
});

const range = prop('ud_galley_range', (_p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  b.add(rounded(4.21, 0.93, 0.92, 0.034), m.steel, at(0, 0.47, 0.48));
  b.add(box(4.26, 0.07, 0.99), m.steelBrushed, at(0, 0.965, 0.49));
  b.solidC(0, 0.5, 0.5, 4.26, 1, 0.99, 'metal');
  for (const x of [-1.365, 0, 1.365]) {
    b.add(rounded(1.306, 0.67, 0.054, 0.026), m.steelBrushed, at(x, 0.425, 0.97));
    b.add(rounded(1.082, 0.396, 0.014, 0.01, 1), f.plastic, at(x, 0.377, 1.002));
    b.add(new THREE.CylinderGeometry(0.021, 0.021, 0.98, 8), m.steel, at(x, 0.683, 1.048, 0, 0, halfTurn));
    for (const dx of [-0.45, 0.45]) b.add(box(0.025, 0.03, 0.048), m.steel, at(x + dx, 0.683, 1.021));
    for (let i = -2; i <= 2; i++)
      b.add(new THREE.CylinderGeometry(0.038, 0.039, 0.072, 12), f.plastic, at(x + i * 0.215, 0.845, 0.97, halfTurn));
    for (const dx of [-0.31, 0.31])
      b.add(new THREE.CylinderGeometry(0.235, 0.235, 0.026, 18), f.rubber, at(x + dx, 1.013, 0.555));
    if (x === 0) continue;
    const pot = x + 0.31;
    b.add(new THREE.CylinderGeometry(0.211, 0.205, 0.303, 20), m.steelBrushed, at(pot, 1.178, 0.555));
    b.add(new THREE.CylinderGeometry(0.186, 0.224, 0.044, 20), m.steel, at(pot, 1.35, 0.555));
    b.add(new THREE.CylinderGeometry(0.042, 0.034, 0.05, 10), f.rubber, at(pot, 1.397, 0.555));
    for (const s of [-1, 1]) b.add(box(0.109, 0.036, 0.09), f.plastic, at(pot + s * 0.25, 1.261, 0.555));
  }
  b.add(box(4.3, 0.69, 0.53), m.steel, at(0, 2.811, 0.31));
  // Three baffled grease traps sit above the copper pans.
  for (const x of [-1.365, 0, 1.365]) {
    b.add(rounded(1.284, 0.428, 0.065, 0.027, 1), f.plastic, at(x, 2.834, 0.571));
    for (let n = -6; n <= 6; n++) {
      b.add(box(0.056, 0.382, 0.04), m.steelBrushed, at(x + 0.093 * n, 2.834, 0.612, 0, 0.42));
    }
    b.add(box(1.319, 0.032, 0.099), f.brass, at(x, 2.613, 0.601));
  }
  // Copper pans, hung by the handle above the burners.
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 3.96, 10), m.steelBrushed, at(0, 2.19, 0.197, 0, 0, halfTurn));
  for (const x of [-1.93, 1.93]) b.add(box(0.036, 0.16, 0.035), m.steel, at(x, 2.265, 0.197));
  for (const [i, x] of [-1.62, -1.16, -0.7, 0.32, 0.71, 1.14, 1.61].entries()) {
    const r = i % 2 ? 0.148 : 0.19;
    b.add(new THREE.TorusGeometry(0.041, 0.009, 6, 12), f.brass, at(x, 2.166, 0.197, 0, halfTurn));
    b.add(box(0.041, 0.219, 0.04), f.plastic, at(x, 2.025, 0.215));
    b.add(new THREE.CylinderGeometry(r, r - 0.032, 0.089, 22), i === 3 ? m.steel : f.brass, at(x, 1.939 - r, 0.188, -halfTurn));
    b.add(new THREE.TorusGeometry(r - 0.049, 0.008, 5, 20), m.steelBrushed, at(x, 1.939 - r, 0.233));
  }
  b.add(rounded(4.35, 0.21, 1.26, 0.037), m.steelBrushed, at(0, 2.446, 0.626));
  b.add(box(4.04, 0.03, 0.097), f.amberGlow, at(0, 2.334, 1.107));
  for (let i = 0; i < 13; i++) b.add(box(4.05, 0.026, 0.032), m.steelDark, at(0, 2.332, 0.11 + i * 0.072));
  b.light([0, 2.268, 1.08], 'wall', 0, undefined, { embedded: true, aim: [0, -1, -0.1], cone: 77, fill: true });
  return b.build();
});

const crateLabels = new WeakMap<THREE.Material, THREE.MeshStandardMaterial[]>();

function labels(base: THREE.Material) {
  const cached = crateLabels.get(base);
  if (cached) return cached;
  const labels = ['HAKE', 'STOCK', 'PEAS', 'SALT', '04-B', '12-C', 'FUSES', 'RELAYS', 'LUGS'].map((label, i) => {
    const map = canvasTexture(160, 82, c => {
      c.fillStyle = '#dfd6bd';
      c.fillRect(0, 0, 160, 82);
      c.fillStyle = i < 3 ? '#167e8b' : i < 6 ? '#b66333' : '#c3881d';
      c.fillRect(0, 0, 160, 12);
      c.fillStyle = '#172826';
      c.font = 'bold 34px monospace';
      c.fillText(label, 10, 48);
      for (let x = 9; x < 152; x += 5) c.fillRect(x, 55, 1 + (x * 7 + i) % 4, 19);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.83 });
  });
  crateLabels.set(base, labels);
  return labels;
}

const ice = new THREE.MeshStandardMaterial({ color: 0xbce7f4, side: THREE.DoubleSide, roughness: 0.29 });
ice.userData.flat = true;

// Frozen run-off gathers on the outboard lip. Build one jagged edge per
// cluster, so the hanging ice catches highlights even from along an aisle.
function rime(b: PieceBuilder, rng: Rng, x: number, y: number, z: number, w: number, depth: number, yaw = 0) {
  const n = Math.ceil(w / 0.029);
  const fringe = new THREE.PlaneGeometry(w, 1, n, 2);
  const p = fringe.getAttribute('position');
  for (let i = 0; i <= n; i++) {
    const edge = Math.sin(i / n * Math.PI);
    const scale = edge * (0.2 + 0.8 * rng.range(0, 1) ** 3);
    p.setY(i, 0.015 * edge);
    p.setY(i + n + 1, -0.013 * edge);
    p.setZ(i + n + 1, 0.022 * edge);
    p.setY(i + 2 * (n + 1), -depth * scale);
    p.setZ(i + 2 * (n + 1), 0.01 * edge);
  }
  fringe.computeVertexNormals();
  b.add(fringe, ice, at(x, y, z, 0, yaw));
}

// The evaporators thaw and drip onto the rack tops. Freeze a broken line along each
// exposed shelf lip and leave the inventory labels and sight gaps below it readable.
function coldRack(b: PieceBuilder, m: Materials, bay: string) {
  const f = residentialFinish(m);
  const chip = lcg(4027 + Number(bay));
  const card = canvasTexture(480, 144, c => {
    c.fillStyle = '#173b4a';
    c.fillRect(0, 0, 480, 144);
    c.fillStyle = '#f1cf83';
    c.fillRect(0, 0, 149, 144);
    c.fillStyle = '#1e3035';
    c.font = 'bold 96px monospace';
    c.fillText(bay, 16, 106);
    c.fillStyle = '#eff8f8';
    c.font = 'bold 49px monospace';
    c.fillText('COLD STORE', 166, 58);
    c.font = '38px monospace';
    c.fillText('−18°C  /  TAG', 166, 117);
  });
  const label = new THREE.MeshStandardMaterial({ map: card, emissiveMap: card, emissive: 0x868d92, roughness: 0.59 });
  for (const s of [-1, 1]) {
    // Diagonal braces occupy the rack's closed end faces, outside the lids.
    b.add(box(0.026, 1.948, 0.047), m.steelBrushed, at(s * 1.557, 1.038, 0, s * 0.51));
    b.add(box(0.066, 0.304, 0.943), f.petrol, at(s * 1.557, 1.74, 0));
    b.add(new THREE.PlaneGeometry(0.9, 0.27), label, at(s * 1.595, 1.74, 0, 0, s * halfTurn));
    for (let row = 1; row < 4; row++) {
      const y = 0.177 + row * 0.583;
      const width = 2.16 - 0.293 * row;
      const x = 0.47 * Math.cos(row * 4 + (Number(bay) || 0)) * s;
      // A shallow broken edge with occasional narrow drips, varied by bay.
      const length = 48;
      const crust = new THREE.PlaneGeometry(width, 0.065, length, 2);
      const pos = crust.getAttribute('position');
      for (let k = 0; k <= length; k++) {
        const rise = Math.sin(Math.PI * k / length);
        const lip = k + length + 1;
        const drip = lip + length + 1;
        pos.setY(k, rise * (0.012 + 0.02 * chip()));
        pos.setY(drip, -rise * (0.027 + 0.012 * chip() + 0.093 * chip() ** 7));
        pos.setZ(lip, rise * (0.009 + 0.017 * chip()));
        pos.setZ(drip, rise * 0.004);
      }
      crust.computeVertexNormals();
      b.add(crust, ice, at(x, y, s * 0.509, 0, s * halfTurn - halfTurn));
    }
  }
}

const rack = prop('ud_store_rack', (p, rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  const repair = !!p.repair;
  const dry = !!p.dry || repair;
  const stock = labels(m.steel);
  if (!dry) coldRack(b, m, strParam(p, 'bay', '01'));
  for (const x of [-1.56, 1.56]) for (const z of [-0.48, 0.48]) {
    b.add(box(0.068, 2.34, 0.068), m.paintTeal, at(x, 1.17, z));
    b.add(box(0.09, 0.3, 0.09), f.brass, at(x, 0.15, z));
    for (let i = 0; i < 4; i++) {
      const y = 0.177 + i * 0.583;
      b.add(box(0.104, 0.156, 0.106), m.steelBrushed, at(x, y, z));
      b.add(new THREE.CylinderGeometry(0.023, 0.023, 0.128, 6), f.brass, at(x, y, z, halfTurn));
    }
  }
  for (let row = 0; row < 4; row++) {
    const y = 0.211 + row * 0.583;
    b.add(box(3.14, 0.069, 1.016), m.steelBrushed, at(0, y - 0.035, 0));
    for (let column = 0; column < 4; column++) {
      if (rng.range(0, 1) < 0.19) continue;
      const x = -1.105 + column * 0.732;
      const z = rng.range(-0.047, 0.074);
      const h = dry ? rng.range(0.29, 0.459) : 0.395;
      const mat = dry ? (column % 2 ? f.woodDark : f.ration) : (row % 2 ? f.lockerGrey : f.petrol);
      if (dry && !repair && (row === 2 || row === 1 && column === 1)) {
        // The open shelf holds the sauce tins for tonight's soup.
        for (const side of [-1, 1]) for (const dz of [-0.156, 0.156]) {
          const u = x + side * 0.154;
          const tint = (column + side) % 2 ? f.redCross : f.petrol;
          b.add(new THREE.CylinderGeometry(0.137, 0.137, 0.36, 14), m.steelBrushed, at(u, y + 0.18, z + dz));
          b.add(new THREE.CylinderGeometry(0.139, 0.139, 0.288, 14), tint, at(u, y + 0.18, z + dz));
          b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.086, 14), f.counter, at(u, y + 0.21, z + dz));
        }
        continue;
      }
      if (repair && (row === 2 || (row === 1 && column % 2))) {
        // Rewind stock. Alternate used and full bobbins on the rack between the two benches.
        for (const side of [-1, 1]) {
          const u = x + side * 0.172;
          const copper = column % 2 === 0 ? f.brass : side < 0 ? f.pin : f.petrol;
          const radius = (column + side + row) % 3 === 0 ? 0.096 : 0.134;
          b.add(new THREE.CylinderGeometry(radius, radius, 0.336, 16), copper, at(u, y + 0.19, z));
          for (const dy of [0.012, 0.369]) {
            b.add(new THREE.CylinderGeometry(0.156, 0.156, 0.024, 16), f.creamWorn, at(u, y + dy, z));
          }
          for (let n = 1; n <= 5; n++) {
            b.add(new THREE.TorusGeometry(radius, 0.006, 4, 16), copper, at(u, y + n * 0.064, z, halfTurn));
          }
          b.add(new THREE.CircleGeometry(0.051, 16), f.rubber, at(u, y + 0.382, z, -halfTurn));
        }
        continue;
      }
      const label = stock[(repair ? 6 : dry ? 3 : 0) + (column + row * 2) % 3]!;
      b.add(box(0.673, h, 0.811), mat, at(x, y + h / 2, z));
      b.add(box(0.696, 0.04, 0.842), dry ? f.wood : f.counter, at(x, y + h, z));
      if (!dry) {
        b.add(box(0.672, 0.034, 0.817), f.ticking, at(x, y + h - 0.032, z));
        if ((row + column) % 3 !== 1) {
          const edge = column % 2 ? 0.092 : -0.092;
          rime(b, rng, x + edge, y + h, z + 0.42, 0.47, 0.086);
          rime(b, rng, x - edge, y + h, z - 0.42, 0.49, 0.104, Math.PI);
        }
      }
      for (const s of [-1, 1]) {
        b.add(new THREE.PlaneGeometry(0.218, 0.112), label, at(x + s * 0.142, y + 0.127, z + s * 0.411, 0, s < 0 ? Math.PI : 0));
        b.add(box(0.167, 0.044, 0.009), f.rubber, at(x, y + h - 0.087, z + s * 0.409));
        if (!dry) for (const dx of [-0.268, -0.219, 0.263])
          b.add(box(0.022, h - 0.043, 0.027), mat, at(x + dx, y + h / 2, z + s * 0.406));
      }
      if (dry) b.add(box(0.044, h + 0.044, 0.85), f.tape, at(x - 0.253, y + h / 2 + 0.021, z));
    }
  }
  b.solidC(0, 1.17, 0, 3.18, 2.34, 1.03, 'metal');
  return b.build();
});

// Park the travelling block and open hook directly above the incoming reel.
// The carrier runs above the stock rack, between the tray and the teal main.
function reelHoist(b: PieceBuilder, m: Materials) {
  const f = residentialFinish(m);
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe9a634, roughness: 0.47, metalness: 0.3 });
  yellow.userData.flat = true;
  const span = 19.4;
  const mid = 6.46;
  for (const y of [2.776, 3.036]) b.add(box(span, 0.036, 0.245), yellow, at(mid, y, 0));
  b.add(box(span, 0.224, 0.065), m.steelDark, at(mid, 2.906, 0));
  for (let i = -1; i <= 5; i++) {
    const x = mid + (i - 2) * 3;
    b.add(box(0.228, 0.165, 0.23), m.steelBrushed, at(x, 3.12, 0));
    b.add(box(0.092, 0.224, 0.177), yellow, at(x, 2.906, 0));
  }
  for (const s of [-1, 1]) {
    b.add(rounded(0.758, 0.268, 0.076, 0.035, 1), yellow, at(0, 2.793, s * 0.166));
    for (const dx of [-0.251, 0.251]) {
      b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.156, 16), f.rubber, at(dx, 2.87, s * 0.126, halfTurn));
      b.add(new THREE.CylinderGeometry(0.031, 0.031, 0.044, 6), m.steelBrushed, at(dx, 2.87, s * 0.205, halfTurn));
    }
    b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.442, 8), m.steel, at(s * 0.094, 2.25, 0));
    b.add(new THREE.CylinderGeometry(0.132, 0.132, 0.044, 12), yellow, at(0, 2.024, s * 0.061, halfTurn));
    b.add(new THREE.CylinderGeometry(0.064, 0.064, 0.06, 12), m.steelDark, at(0, 2.024, s * 0.075, halfTurn));
  }
  b.add(rounded(0.646, 0.276, 0.378, 0.054, 1), yellow, at(0, 2.547, 0));
  for (let j = -2; j <= 2; j++) b.add(box(0.058, 0.247, 0.381), f.plastic, at(j * 0.109, 2.547, 0, 0, 0, 0.36));
  b.add(new THREE.CylinderGeometry(0.043, 0.051, 0.19, 12), m.steelBrushed, at(0, 1.865, 0));
  b.add(new THREE.TorusGeometry(0.116, 0.027, 7, 24, 1.55 * Math.PI), m.steelBrushed, at(0, 1.679, 0, 0, halfTurn, 1.51));
}

const reel = prop('ud_cable_drum', (p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  if (p.hoist) reelHoist(b, m);
  for (const side of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.683, 0.683, 0.078, 28), f.wood, at(0, 0.685, side * 0.521, halfTurn));
    b.add(new THREE.CylinderGeometry(0.18, 0.18, 0.031, 20), m.steelDark, at(0, 0.685, side * 0.568, halfTurn));
    b.add(new THREE.TorusGeometry(0.578, 0.025, 5, 24), m.steel, at(0, 0.685, side * 0.56));
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      b.add(new THREE.CylinderGeometry(0.024, 0.024, 0.041, 6), m.steel, at(0.228 * Math.cos(a), 0.685 + 0.228 * Math.sin(a), side * 0.567, halfTurn));
    }
    b.add(box(0.189, 0.143, 1.06), f.woodDark, at(side * 0.452, 0.072, 0));
    for (const end of [-1, 1]) {
      // Painted chock corners, visible down the aisle before the roller itself.
      b.add(box(0.33, 0.004, 0.062), f.counter, at(0.605 * side, 0.003, end * 0.678));
      b.add(box(0.062, 0.004, 0.282), f.counter, at(0.739 * side, 0.003, end * 0.506));
    }
  }
  b.add(new THREE.CylinderGeometry(0.476, 0.476, 0.97, 24), f.rubber, at(0, 0.685, 0, halfTurn));
  for (let i = 0; i < 15; i++)
    b.add(new THREE.TorusGeometry(0.483, 0.033, 5, 24), i === 3 ? f.brass : f.plastic, at(0, 0.685, 0.448 - i * 0.064));
  b.solidC(0, 0.68, 0, 1.33, 1.36, 1.13, 'metal');
  return b.build();
});

/** The continuity log's failed feeder is still connected to a moving-coil meter. */
function testSet(b: PieceBuilder, m: Materials) {
  const f = residentialFinish(m);
  const x = -0.575;
  b.add(rounded(0.616, 0.376, 0.288, 0.032, 1), f.rubber, at(x, 1.216, 0.54));
  b.add(rounded(0.574, 0.33, 0.026, 0.012, 1), f.lockerOlive, at(x, 1.216, 0.69));
  b.add(rounded(0.34, 0.214, 0.03, 0.014, 1), f.counter, at(x - 0.082, 1.245, 0.705));
  for (let j = -10; j <= 10; j++) {
    const a = j * 0.093;
    const major = j % 5 === 0;
    b.add(box(major ? 0.009 : 0.004, major ? 0.033 : 0.017, 0.005), j > 7 ? f.redCross : f.plastic,
      at(x - 0.082 + Math.sin(a) * 0.167, 1.159 + Math.cos(a) * 0.167, 0.724, 0, 0, -a));
  }
  b.add(box(0.005, 0.159, 0.005), f.redCross, at(x - 0.141, 1.214, 0.731, 0, 0, 0.82));
  b.add(new THREE.CylinderGeometry(0.058, 0.065, 0.078, 18), f.plastic, at(x + 0.177, 1.274, 0.73, halfTurn));
  b.add(box(0.009, 0.051, 0.008), f.paper, at(x + 0.193, 1.292, 0.77, 0, 0, -0.72));
  for (const side of [-1, 1]) {
    const color = side < 0 ? f.rubber : f.pin;
    const socket = x + 0.177 + side * 0.057;
    b.add(new THREE.CylinderGeometry(0.034, 0.032, 0.083, 12), color, at(socket, 1.122, 0.744, halfTurn));
    const terminal = 0.686 + side * 0.153;
    b.add(pipe([
      new THREE.Vector3(socket, 1.122, 0.78), new THREE.Vector3(socket + 0.04, 1.044, 0.923),
      new THREE.Vector3(0.06, 1.046, 0.951 + 0.034 * side), new THREE.Vector3(terminal, 1.135, 0.931),
      new THREE.Vector3(terminal, 1.342, 0.818),
    ], 0.011, 1, 6), color);
    b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.098, 10), color, at(terminal, 1.332, 0.837, 1.12));
  }
}

const bench = prop('ud_rewind_bench', (p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  b.add(rounded(3.64, 0.091, 0.982, 0.02), f.wood, at(0, 0.982, 0.52));
  b.add(rounded(3.55, 1.34, 0.108, 0.018), m.paintTeal, at(0, 1.702, 0.064));
  b.solidC(0, 0.51, 0.52, 3.64, 1.02, 0.978, 'metal');
  for (const side of [-1, 1]) {
    b.add(box(1, 0.935, 0.856), m.steelDark, at(side * 1.21, 0.468, 0.5));
    for (let i = 0; i < 4; i++) {
      const y = 0.19 + i * 0.21;
      b.add(rounded(0.959, 0.197, 0.056, 0.009, 1), m.paintTeal, at(side * 1.21, y, 0.941));
      b.add(box(0.51, 0.044, 0.047), m.steelBrushed, at(side * 1.21, y + 0.029, 0.991));
    }
  }
  b.add(box(3.21, 0.074, 0.046), m.steelDark, at(0, 1.896, 0.14));
  for (let i = 0; i < 9; i++) {
    const x = -1.422 + i * 0.169;
    const r = 0.062 - i * 0.003;
    const length = r * 7;
    b.add(new THREE.TorusGeometry(r, 0.014, 6, 12), m.steelBrushed, at(x, 1.865, 0.181));
    b.add(box(0.038, length, 0.018), m.steelBrushed, at(x, 1.865 - length / 2 - r, 0.181));
    b.add(new THREE.TorusGeometry(r * 1.1, 0.017, 6, 12, Math.PI * 1.45), m.steelBrushed, at(x, 1.865 - length - r * 2, 0.181, 0, 0, -0.61));
  }
  for (let i = 0; i < 4; i++) {
    const x = 0.385 + i * 0.252;
    b.add(new THREE.TorusGeometry(0.103, 0.021, 6, 16), i % 2 ? f.pin : f.rubber, at(x, 1.775, 0.184));
    b.add(box(0.073, 0.186, 0.026), f.paper, at(x + 0.05, 1.587, 0.216, 0, 0, 0.11));
  }
  // The motor is stripped to its winding, held between the jaws of a vice.
  if (p.test) testSet(b, m);
  b.add(rounded(0.83, 0.157, 0.424), m.steelDark, at(0.69, 1.107, 0.686));
  for (const x of [0.389, 0.991])
    b.add(rounded(0.115, 0.27, 0.304), m.steel, at(x, 1.259, 0.686));
  for (let i = 0; i < 13; i++)
    b.add(new THREE.CylinderGeometry(0.116, 0.116, 0.035, 16), i === 2 || i === 10 ? f.brass : m.steelBrushed,
      at(0.459 + i * 0.038, 1.34, 0.686, 0, 0, halfTurn));
  b.add(rounded(3.58, 0.103, 0.42), m.steelDark, at(0, 2.366, 0.23));
  const tube = glow(p.test ? 0xffe2ac : 0xa4dded, 0.7, 0x646765);
  const lamp = b.dynamic(new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 3.16, 10), tube));
  lamp.position.set(0, 2.274, 0.364);
  lamp.rotation.z = halfTurn;
  lamp.userData.noShadow = true;
  for (const side of [-1, 1]) b.add(box(0.107, 0.092, 0.093), f.plastic, at(side * 1.578, 2.284, 0.364));
  b.light([0, 2.234, 0.55], 'wall', 0, undefined, {
    embedded: true, aim: [0, -1, -0.09], cone: 77, emissive: tube,
    fill: { ahead: 0.54, share: 0.48 }, optics: { decay: 1.32, penumbra: 0.82 },
  });
  return b.build();
});

/** A damp, cold plate below the evaporator. The service tube stays on when the galley circuit goes dark. */
const chiller = prop('ud_store_chiller', (_p, rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  const map = canvasTexture(512, 512, c => {
    c.fillStyle = '#507680';
    c.fillRect(0, 0, 512, 512);
    for (let n = 0; n < 310; n++) {
      const x = rng.range(0, 512);
      const y = rng.range(0, 512);
      const r = rng.range(0.56, 3.4);
      if (n % 7 === 0) {
        c.fillStyle = 'rgba(227,250,255,0.13)';
        c.fillRect(x, y - 42, 1.4, 42);
      }
      c.fillStyle = '#335566';
      c.beginPath();
      c.ellipse(x, y, r, 1.21 * r, 0, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = '#e5faff';
      c.fillRect(x - 0.65 * r, y - 0.7 * r, r, 0.7 * r);
    }
    const frost = c.createLinearGradient(0, 0, 0, 512);
    frost.addColorStop(0, '#d6f5ff');
    frost.addColorStop(0.26, 'rgba(203,236,250,0.24)');
    frost.addColorStop(1, 'rgba(163,232,250,0.04)');
    c.fillStyle = frost;
    c.fillRect(0, 0, 512, 512);
  });
  const wet = new THREE.MeshStandardMaterial({ map, roughness: 0.19, metalness: 0.38, bumpMap: map, bumpScale: 0.002 });
  b.add(rounded(2.82, 1.873, 0.07, 0.024, 1), m.steelBrushed, at(0, 1.19, 0.046));
  b.add(new THREE.PlaneGeometry(2.72, 1.798), wet, at(0, 1.19, 0.084));
  // Analogue freezer gauge. The probe disappears into the ice below the evaporator.
  const face = canvasTexture(256, 256, c => {
    c.fillStyle = '#edf2de';
    c.fillRect(0, 0, 256, 256);
    c.textAlign = 'center';
    c.font = 'bold 22px monospace';
    for (let i = 0; i <= 20; i++) {
      const a = (i - 10) * 0.222;
      c.fillStyle = i > 6 ? '#b94c2a' : '#1c455b';
      c.save();
      c.translate(128, 128);
      c.rotate(a);
      c.fillRect(-2, -113, 4, i % 5 ? 14 : 24);
      c.restore();
      if (i % 5 === 0) c.fillText(String(2 * i - 30), 128 + 73 * Math.sin(a), 136 - 73 * Math.cos(a));
    }
    c.fillStyle = '#153445';
    c.font = 'bold 27px sans-serif';
    c.fillText('°C', 128, 207);
  });
  b.add(new THREE.CylinderGeometry(0.185, 0.185, 0.083, 28), m.steelDark, at(-0.736, 1.453, 0.125, halfTurn));
  b.add(new THREE.CircleGeometry(0.166, 28), new THREE.MeshStandardMaterial({ map: face, roughness: 0.42 }), at(-0.736, 1.453, 0.17));
  b.add(box(0.008, 0.151, 0.009), f.pin, at(-0.791, 1.481, 0.18, 0, 0, 1.11));
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.027, 10), m.steelDark, at(-0.736, 1.453, 0.183, halfTurn));
  b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.544, 8), m.steelBrushed, at(-0.736, 1.886, 0.122));
  b.add(rounded(2.96, 0.764, 0.497, 0.042), f.lockerGrey, at(0, 2.521, 0.243));
  b.add(box(2.735, 0.529, 0.056), m.steelDark, at(0, 2.521, 0.493));
  for (let n = 0; n < 7; n++)
    b.add(box(2.68, 0.027, 0.056), m.steelBrushed, at(0, 2.309 + 0.071 * n, 0.542, 0.48));
  for (const side of [-1, 1]) {
    b.add(box(0.043, 0.524, 0.058), f.lockerGrey, at(side * 0.474, 2.519, 0.567));
    rime(b, rng, side * 0.962, 2.306, 0.564, 0.758, 0.247);
    rime(b, rng, side * 0.871, 2.191, 0.489, 0.924, 0.324);
    rime(b, rng, side * 0.773, 0.233, 0.239, 0.847, 0.168);
    b.add(new THREE.CylinderGeometry(0.037, 0.037, 2.156, 8), f.chrome, at(side * 1.224, 1.079, 0.168));
    for (const y of [0.48, 1.87]) b.add(box(0.1, 0.046, 0.143), f.brass, at(side * 1.224, y, 0.161));
  }
  b.add(rounded(2.719, 0.083, 0.204, 0.019, 1), m.steelBrushed, at(0, 0.218, 0.139));
  const tube = glow(0x9cdafa, 0.88);
  const bulb = b.dynamic(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 2.47, 10), tube));
  bulb.position.set(0, 2.112, 0.398);
  bulb.rotation.z = halfTurn;
  bulb.userData.noShadow = true;
  b.light([0, 2.066, 0.46], 'wall', 0, undefined, { embedded: true, aim: [0, -0.45, 1], cone: 69, emissive: tube, fill: true });
  b.solidC(0, 1.212, 0.093, 2.81, 2.419, 0.183, 'metal');
  return b.build();
});

/** Inspected feeder leads hanging above their reels, with the last shift's unfinished test sheet. */
const leads = prop('ud_workshop_leads', (_p, _rng, m) => {
  const b = new PieceBuilder();
  const f = residentialFinish(m);
  b.add(rounded(2.97, 0.179, 0.074, 0.013, 1), m.paintTeal, at(0, 1.989, 0.037));
  b.add(box(2.97, 0.12, 0.04), m.steelDark, at(0, 0.584, 0.021));
  for (const [i, x] of [-1.144, -0.51, 0.115].entries()) {
    b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.218, 8), m.steelBrushed, at(x, 1.989, 0.132, halfTurn));
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 8), f.brass, at(x, 1.989, 0.244, halfTurn));
    const wire = i === 1 ? f.redCross : f.plastic;
    const r = i === 0 ? 0.33 : 0.436;
    for (let n = 0; n < 4; n++) {
      const cable = new THREE.TorusGeometry(0.253, 0.019, 6, 22).scale(1, r / 0.253, 1);
      b.add(cable, wire, at(x, 2.035 - r - n * 0.014, 0.091 + n * 0.037, 0, 0, n * 0.04));
    }
    const tip = new THREE.Vector3(x + 0.168, 0.866 + i * 0.082, 0.139);
    b.add(pipe([new THREE.Vector3(x + 0.235, 2 - r, 0.195), new THREE.Vector3(x + 0.265, 1.237, 0.211), tip], 0.018, 1, 6), wire);
    b.add(new THREE.CylinderGeometry(0.036, 0.05, 0.136, 10), f.brass, at(tip.x, tip.y, tip.z));
    b.add(box(0.14, 0.084, 0.022), f.creamWorn, at(x, 2.028 - 2 * r, 0.247, 0, 0, 0.11));
  }
  const chart = canvasTexture(384, 532, c => {
    c.fillStyle = '#ebdebd';
    c.fillRect(0, 0, 384, 532);
    c.fillStyle = '#16323e';
    c.font = 'bold 30px monospace';
    c.fillText('CONTINUITY LOG', 28, 91);
    c.font = 'bold 24px monospace';
    for (let i = 0; i < 6; i++) {
      const y = 126 + i * 56;
      c.fillStyle = '#465154';
      c.fillRect(25, y, 333, 2);
      c.fillText('FDR    0' + (i + 1), 30, y + 36);
      c.fillStyle = i === 3 ? '#9a251a' : '#375284';
      if (i < 4) c.fillText(i === 3 ? 'RETEST' : 'PASS', 240, y + 36);
    }
  });
  b.add(rounded(0.746, 0.98, 0.048, 0.018, 1), f.walnut, at(0.966, 1.536, 0.099, 0, 0, 0.041));
  b.add(new THREE.PlaneGeometry(0.638, 0.88), new THREE.MeshStandardMaterial({ map: chart }), at(0.966, 1.536, 0.127, 0, 0, 0.041));
  b.add(box(0.202, 0.079, 0.039), m.steelBrushed, at(0.948, 1.962, 0.146));
  return b.build();
});

export const UPPER_SERVICES_PIECES: PieceDef[] = [
  plate, aid, selector, extractor, island, range, rack, reel, bench, chiller, aprons, spill, leads,
];
