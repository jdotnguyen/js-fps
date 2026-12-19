import * as THREE from 'three';
import { at, MergeBuilder, pipe, rounded } from './geom.ts';
import { resolvePalette } from './palettes.ts';
import { PieceBuilder, boolParam, numParam, type PieceDef, type Vec3 } from './types.ts';
import { addCageLamp, canvasTexture, glow, mul, std } from './upperIndustryShared.ts';
import { bindSteam, STEAM_RADIUS, steam } from './upperSteam.ts';

// Upper Deck service works, G1–G3. Frames and instruments face local +Z.
const quarter = Math.PI / 2;
function enamel(color: number, metal = 0.15) {
  const mat = std(color, 0.36, metal);
  mat.userData.flat = true;
  return mat;
}
const cream = enamel(0xe3d5ba);
const petrol = enamel(0x375d59);
const bronze = enamel(0xbd8a52, 0.62);
const gasket = enamel(0x191e20);
const amber = glow(0xff9436, 1.85);
const opal = glow(0xa6d6dc, 0.48);
amber.userData.glow = opal.userData.glow = true;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Keep the worn patches as well as the station's paint relief. The teal
// sheet is already tinted, so use the neutral paint for both enamel colours.
const finishes = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
function painted(base: THREE.MeshStandardMaterial, tone: THREE.MeshStandardMaterial, colour = base) {
  let mat = finishes.get(base);
  if (!mat) {
    mat = tone.clone();
    delete mat.userData.flat;
    mat.map = colour.map;
    mat.color.multiplyScalar(1.18);
    mat.normalMap = base.normalMap;
    mat.normalScale.setScalar(0.39);
    mat.roughnessMap = base.roughnessMap;
    mat.roughness = 0.59;
    finishes.set(base, mat);
  }
  return mat;
}

function box(b: PieceBuilder, mat: THREE.Material, size: Vec3, centre: Vec3, bevel = 0) {
  b.add(bevel ? rounded(...size, bevel, 1) : new THREE.BoxGeometry(...size), mat, at(...centre));
}

function plaque(b: PieceBuilder, frame: THREE.Matrix4, text: string) {
  const map = canvasTexture(256, 128, (c) => {
    c.fillStyle = '#593f28';
    c.fillRect(0, 0, 256, 128);
    c.textAlign = 'center';
    c.font = 'bold 105px Georgia, serif';
    c.shadowColor = '#1c1610';
    c.shadowBlur = 4;
    c.shadowOffsetY = 5;
    c.fillStyle = '#ffd18b';
    c.fillText(text, 128, 100, 230);
  });
  b.add(rounded(0.46, 0.228, 0.036, 0.014), bronze, mul(frame, at(0, 0, 0.016)));
  b.add(new THREE.PlaneGeometry(0.413, 0.201), std(0xffffff, 0.43, 0.32, { map }), mul(frame, at(0, 0, 0.039)));
  for (const x of [-0.213, 0.213]) for (const y of [-0.082, 0.082]) {
    b.add(new THREE.CylinderGeometry(0.009, 0.01, 0.009, 6), gasket, mul(frame, at(x, y, 0.035, quarter)));
  }
}

function gauge(b: PieceBuilder, frame: THREE.Matrix4, r: number, angle: number) {
  const map = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#ecdec0';
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.textAlign = 'center';
    c.font = 'bold 19px serif';
    c.fillStyle = '#302c21';
    c.fillText('bar', 0, 47);
    for (let i = 0; i <= 40; i++) {
      c.save();
      c.rotate((i - 20) * Math.PI / 26);
      c.fillStyle = i > 33 ? '#b12e1d' : '#242528';
      c.fillRect(-1.5, -122, 3, i % 5 ? 12 : 22);
      if (!(i % 5)) c.fillText(String(i / 2.5), 0, -77);
      c.restore();
    }
    c.rotate(angle);
    c.fillRect(-3, -101, 6, 124);
    c.fillRect(-8, -8, 16, 16);
  });
  b.add(new THREE.CylinderGeometry(r, r, 0.072, 32), gasket, mul(frame, at(0, 0, 0.034, quarter)));
  b.add(new THREE.TorusGeometry(r * 0.94, r * 0.09, 6, 32), bronze, mul(frame, at(0, 0, 0.07)));
  const dial = std(0xffffff, 0.3, 0, { map, emissiveMap: map, emissive: 0xffeac7, emissiveIntensity: 0.29 });
  b.add(new THREE.CircleGeometry(r * 0.89, 32), dial, mul(frame, at(0, 0, 0.074)));
  b.add(new THREE.CylinderGeometry(0.021, 0.021, 0.07, 8), bronze, mul(frame, at(0, -r - 0.03, 0.025)));
}

/** A continuous pressure skin. The pipe shelf and recessed plates share the standard 25 cm wall footprint. */
const skin: PieceDef = {
  id: 'wall_ud_works', family: 'structure', footprint: [1, 1],
  generate(p, rng, m) {
    const b = new PieceBuilder();
    const h = numParam(p, 'height', 3.2);
    box(b, m.steelDark, [4, h + 0.1, 0.204], [0, h / 2, -1.896]);
    box(b, m.steelBrushed, [4, 0.24, 0.064], [0, 0.12, -1.77]);
    for (const x of [-1, 1]) {
      box(b, painted(m.paintTeal, petrol, m.paintBone), [1.994, 0.715, 0.05], [x, 0.6, -1.77], 0.008);
      // Replacement panels break up the two-metre corrosion repeat.
      const finish = rng.chance(0.4) ? m.cleanWall : m.paintBone;
      box(b, painted(finish, cream), [1.994, 1.435, 0.05], [x, 1.68, -1.77], 0.008);
      box(b, h > 4 ? m.steelDark : m.paintBone, [1.994, h - 2.4, 0.05], [x, (h + 2.4) / 2, -1.77]);
      for (const dx of [-0.95, 0.95]) for (const y of [0.31, 0.89, 1.03, 2.33]) {
        b.add(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 6), m.steelBrushed, at(x + dx, y, -1.742, quarter));
      }
    }
    box(b, m.steel, [4, 0.09, 0.11], [0, 2.44, -1.739]);
    // A rolled rub strip, with a dark gap under the folded edge of the panel.
    box(b, m.steelDark, [4, 0.072, 0.063], [0, 0.959, -1.738]);
    box(b, m.steelBrushed, [4, 0.022, 0.072], [0, 0.981, -1.733]);
    if (h <= 4) {
      // Shallow air returns above head height, clear of the service pipes.
      for (const x of [-1, 1]) {
        box(b, gasket, [1.74, 0.299, 0.026], [x, 2.757, -1.74]);
        for (let i = -2; i <= 2; i++) {
          b.add(new THREE.BoxGeometry(1.72, 0.018, 0.055), m.steelBrushed, at(x, 2.76 + i * 0.057, -1.708, 0.46));
        }
        for (const dx of [-0.83, 0, 0.83]) box(b, m.steel, [0.028, 0.352, 0.075], [x + dx, 2.764, -1.708]);
      }
    }
    // Above the service ledge, set the return-air slots back between folded
    // steel cheeks. Leave the lower wall free for the valves and steam mains.
    if (h > 4) {
      const y = h - 1.02;
      box(b, m.steel, [3.78, 1.12, 0.088], [0, y, -1.718]);
      box(b, gasket, [3.6, 0.95, 0.021], [0, y, -1.666]);
      for (const x of [-1.76, -0.86, 0, 0.86, 1.76]) {
        box(b, m.steelBrushed, [0.036, 1.06, 0.126], [x, y, -1.616]);
      }
      for (let i = -3; i <= 3; i++) {
        b.add(new THREE.BoxGeometry(3.55, 0.025, 0.127), m.steel, at(0, y + i * 0.127, -1.605, 0.49));
      }
      box(b, opal, [2.86, 0.034, 0.038], [0, y - 0.433, -1.636]);
    }
    box(b, cream, [0.09, h, 0.1], [-1.95, h / 2, -1.741], 0.014);
    b.keepout({ min: [-1.995, 0, -1.75], max: [-1.905, h, -1.691] });
    b.keepout({ min: [-2, 2.395, -1.75], max: [2, 2.485, -1.684] });
    b.solid(-2, 0, -2, 2, h, -1.75);
    b.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    return b.build();
  },
};

// Paint sweeps away from the fork. The wet tread is confined to the warm lane.
function lanes(b: PieceBuilder, length: number, prints: boolean) {
  const map = canvasTexture(512, 1024, (c) => {
    c.strokeStyle = '#e0d7bd';
    c.lineWidth = 10;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(256, 1024);
      c.bezierCurveTo(256, 959, 256 + 62 * s, 949, 256 + 62 * s, 846);
      c.lineTo(256 + 62 * s, 116);
      c.quadraticCurveTo(256 + 62 * s, 50, 256, 0);
      c.stroke();
      c.fillStyle = '#e0d7bd';
      c.fillRect(256 + s * 222 - 5, 0, 10, 1024);
    }
    if (!prints) return;
    c.fillStyle = 'rgba(168,143,103,0.55)';
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      c.save();
      c.translate(399 + side * 13 - Math.max(0, i - 8) ** 2 * 7, 997 - i * 81);
      c.rotate(side * 0.1 - Math.max(0, i - 8) * 0.15);
      for (let j = 0; j < 7; j++) {
        if (j === 4) continue;
        const w = j === 0 || j > 3 ? 5 : 7;
        for (const x of [-w, 1]) c.fillRect(x, j * 6, w - 1, 4);
      }
      c.restore();
    }
  });
  b.add(new THREE.PlaneGeometry(3.44, length + 2.3), std(0xffffff, 0.49, 0, {
    map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }), at(0, 0.006, 0, -quarter));
}

/** Local -Z runs down the two lanes. Both ends remain open past the collision spine. */
const junction: PieceDef = {
  id: 'ud_glazed_fork', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const gate = boolParam(p, 'gate', false);
    const length = numParam(p, 'length', 4);
    const end = length / 2;
    const bays = Math.round(length / 2);
    box(b, painted(m.paintTeal, petrol, m.paintBone), [0.21, 0.88, length], [0, 0.44, 0], 0.034);
    box(b, m.steelBrushed, [0.234, 0.17, length], [0, 0.085, 0]);
    box(b, painted(m.paintBone, cream), [0.22, 0.81, length], [0, 2.795, 0], 0.032);
    for (const s of [-1, 1]) {
      box(b, bronze, [0.034, 0.023, length], [s * 0.113, 2.51, 0]);
      for (let i = 0; i < bays; i++) {
        const z = (i + 0.5) * length / bays - end;
        const span = length / bays - 0.52;
        box(b, m.steelDark, [0.048, 0.294, span], [s * 0.119, 2.837, z], 0.019);
        for (const y of [2.74, 2.8, 2.86, 2.92]) {
          box(b, m.steelBrushed, [0.028, 0.019, span - 0.07], [s * 0.145, y, z]);
        }
        box(b, opal, [0.018, 0.029, span - 0.09], [s * 0.146, 2.71, z]);
        // Short safety marks on the glass stay below the eye line.
        for (let j = -4; j <= 4; j++) {
          box(b, cream, [0.002, 0.018, 0.084], [s * 0.004, 1.15, z + j * 0.163]);
        }
      }
    }
    for (const y of [0.89, 2.39]) {
      box(b, cream, [0.245, 0.086, length], [0, y, 0], 0.02);
      box(b, gasket, [0.147, 0.142, length], [0, y, 0], 0.013);
    }
    for (let i = 0; i <= bays; i++) {
      const z = -end + i * length / bays;
      box(b, gasket, [0.132, 1.47, 0.128], [0, 1.64, z], 0.014);
      box(b, cream, [0.202, 1.5, 0.076], [0, 1.64, z], 0.012);
      for (const s of [-1, 1]) for (const y of [0.31, 0.79, 2.54]) {
        b.add(new THREE.CylinderGeometry(0.015, 0.016, 0.018, 6), bronze, at(s * 0.107, y, z, 0, 0, quarter));
      }
    }
    const glass = b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(length, 1.46), m.glass));
    glass.rotation.y = quarter;
    glass.position.y = 1.64;
    glass.renderOrder = 3;
    b.solid(-0.112, 0, -end, 0.112, 0.91, end);
    b.solid(-0.09, 0.91, -end, 0.09, 2.4, end, undefined, 'glass');
    b.solid(-0.112, 2.4, -end, 0.112, 3.2, end);
    for (const s of [-1, 1]) {
      const w = s === 1 && gate ? 0.52 : 0.32;
      box(b, cream, [w, 2.29, 0.44], [0, 2.055, s * end], 0.055);
      box(b, petrol, [w, 0.94, 0.44], [0, 0.47, s * end], 0.12);
      box(b, m.steelDark, [w + 0.016, 0.15, 0.457], [0, 0.075, s * end], 0.11);
      b.solidC(0, 1.6, s * end, w, 3.2, 0.44);
      if (boolParam(p, 'sump', false)) {
        // The pump is visible through the partition. Point around its two solid ends.
        const face = at(-w / 2, 1.57, s * end, 0, -quarter);
        b.add(rounded(0.36, 0.55, 0.031, 0.018), gasket, mul(face, at(0, 0, 0.012)));
        plaque(b, mul(face, at(0, 0.108, 0.022)).scale(V(0.74, 0.74, 1)), 'SUMP');
        for (const x of [-0.052, 0.052]) for (const k of [-1, 1]) {
          b.add(rounded(0.122, 0.036, 0.012, 0.005), amber,
            mul(face, at(x, -0.112 + k * 0.04, 0.034, 0, 0, -k * s * 0.88)));
        }
        for (const y of [0.95, 2.17]) box(b, bronze, [w + 0.018, 0.036, 0.45], [0, y, s * end], 0.01);
      }
    }
    if (gate) {
      for (const z of [-1.3, 0.65, 2.6]) {
        box(b, m.steelBrushed, [0.41, 0.013, 0.265], [-0.95, 0.006, z], 0.006);
        for (let i = -4; i <= 4; i++) {
          box(b, gasket, [0.022, 0.007, 0.204], [-0.95 + i * 0.04, 0.015, z]);
        }
      }
      plaque(b, at(0, 1.42, end + 0.22), 'U13');
      gauge(b, at(0, 1.87, end + 0.22), 0.106, 0.53);
      box(b, cream, [0.22, 2.6, 0.34], [1.65, 1.3, end], 0.04);
      box(b, cream, [1.71, 0.36, 0.36], [0.9, 2.61, end], 0.055);
      box(b, gasket, [0.052, 2.44, 0.16], [1.536, 1.22, end]);
      b.solidC(1.64, 1.3, end, 0.26, 2.6, 0.34);
      const lamp = addCageLamp(b, at(0, 2.31, end + 0.219), 0xffac55, 2.3);
      b.light([0.35, 2.33, end + 0.72], 'wall', 0, undefined, {
        embedded: true, emissive: lamp.bulb, aim: [0.52, -0.85, -0.08], cone: 61, fill: true,
      });
    }
    lanes(b, length, gate);
    return b.build();
  },
};

/** Paired insulated returns, with compression bands and saddles. Local +Z faces the lane. */
const mains: PieceDef = {
  id: 'ud_service_mains', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const length = numParam(p, 'length', 4);
    const count = Math.ceil(length / 2);
    for (const y of [1.22, 1.79]) {
      b.add(new THREE.CylinderGeometry(0.125, 0.125, length, 18), m.paintBone, at(0, y, 0.152, 0, 0, quarter));
      for (let i = 0; i <= count; i++) {
        const x = (i / count - 0.5) * (length - 0.12);
        b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.092, 18), m.steelBrushed, at(x, y, 0.152, 0, 0, quarter));
        box(b, m.steelDark, [0.146, 0.35, 0.072], [x, y, 0.028], 0.014);
        if (i !== count) {
          const pitch = (length - 0.12) / count;
          // Paired circuit bands at the couplings distinguish feed from return.
          for (const dx of [0.14, 0.22]) {
            b.add(new THREE.CylinderGeometry(0.129, 0.129, dx === 0.14 ? 0.09 : 0.029, 18, 1, true),
              y > 1.5 ? bronze : petrol, at(x + dx, y, 0.152, 0, 0, quarter));
          }
          // Follow the shell's 18 facets. A thin open band avoids both the
          // hidden back half of a torus and gaps along the pipe silhouette.
          for (let j = 1; j < 5; j++) {
            b.add(new THREE.CylinderGeometry(0.129, 0.129, 0.01, 18, 1, true), m.steel,
              at(x + j * pitch / 5, y, 0.152, 0, 0, quarter));
          }
        }
      }
    }
    b.solid(-length / 2, 1.08, 0, length / 2, 1.93, 0.286);
    return b.build();
  },
};

const satin = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
const deck: PieceDef = {
  id: 'floor_ud_works', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const { floor, floorSurface } = resolvePalette(p, m);
    let coat = satin.get(floor);
    if (!coat) {
      coat = floor.clone();
      coat.roughness *= 0.4;
      coat.normalScale.multiplyScalar(0.55);
      satin.set(floor, coat);
    }
    box(b, m.steelDark, [4, 0.1, 4], [0, -0.17, 0]);
    for (const x of [-1, 1]) box(b, coat, [1.994, 0.1, 3.994], [x, -0.05, 0], 0.006);
    b.solid(-2, -0.2, -2, 2, 0, 2, floorSurface);
    b.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    b.nav(0, 0, 0);
    return b.build();
  },
};

const line: PieceDef = {
  id: 'ud_lane', family: 'prop', footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    b.add(new THREE.PlaneGeometry(0.071, numParam(p, 'length', 4)), cream, at(0, 0.005, 0, -quarter));
    return b.build();
  },
};

/** Two resident faces so switching or restoring needs no texture upload. */
function steamDisplay(b: PieceBuilder, y: number, z: number, w: number, h: number, wayfinding: boolean) {
  for (const isolated of [false, true]) {
    const status = isolated ? '#85f5cb' : '#ffb054';
    const map = canvasTexture(wayfinding ? 1536 : 768, 256, c => {
      c.fillStyle = '#10262c';
      c.fillRect(0, 0, c.canvas.width, 256);
      c.textAlign = 'center';
      if (wayfinding) {
        // Approaching from Laundry, north is on Jay's left.
        for (const [i, top, sub, tint] of [
          [0, 'SHUTOFF', 'STEAM  /  CARD', '#94e4ff'],
          [1, 'PLANT', isolated ? 'STEAM OFF' : 'LIVE STEAM', status],
          [2, 'CREW', 'LOCKER', '#ffe6b7'],
        ] as const) {
          const x = 256 + i * 512;
          c.fillStyle = tint;
          c.fillRect(x - 247, 6, 494, 10);
          c.save();
          c.translate(x, 62);
          c.rotate((i - 1) * quarter);
          c.lineWidth = 15;
          c.strokeStyle = tint;
          c.beginPath();
          c.moveTo(-33, 6);
          c.lineTo(0, -25);
          c.lineTo(33, 6);
          c.moveTo(0, -25);
          c.lineTo(0, 33);
          c.stroke();
          c.restore();
          c.font = 'bold 85px Arial';
          c.fillText(top, x, 176, 465);
          c.font = 'bold 57px Arial';
          c.fillText(sub, x, 238, 470);
        }
      } else {
        c.fillStyle = '#f6ecd0';
        c.font = 'bold 78px Arial';
        c.fillText('STEAM SHUTOFF', 384, 89, 730);
        c.fillStyle = status;
        c.fillRect(0, 120, 768, 136);
        c.fillStyle = '#182329';
        c.font = 'bold 88px Arial';
        c.fillText(isolated ? 'ISOLATED' : 'SWIPE CARD', 384, 219, 705);
      }
    });
    const display = b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map })));
    display.position.set(0, y, z);
    display.userData.noShadow = true;
    bindSteam(b, off => { display.visible = off === isolated; });
  }
}

const wayfinding: PieceDef = {
  id: 'ud_plant_routes', family: 'prop', footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    box(b, bronze, [3.42, 0.61, 0.07], [0, 2.78, 0.035], 0.024);
    for (const s of [-1, 1]) {
      box(b, gasket, [0.158, 2.455, 0.113], [s * 1.605, 1.235, 0.018]);
      for (const y of [0.32, 1.98]) {
        box(b, bronze, [0.136, 0.508, 0.108], [s * 1.605, y, 0.052]);
        box(b, s > 0 ? amber : opal, [0.061, 0.424, 0.118], [s * 1.605, y, 0.061]);
      }
    }
    steamDisplay(b, 2.78, 0.076, 3.34, 0.556, true);
    return b.build();
  },
};

/** The north service mains terminate in a bank of two solenoid valves. */
const isolationPanel: PieceDef = {
  id: 'ud_steam_panel', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    box(b, gasket, [1.24, 1.16, 0.13], [0, 1.48, 0.045], 0.036);
    box(b, cream, [1.19, 1.1, 0.07], [0, 1.48, 0.135], 0.024);
    box(b, bronze, [1.08, 0.398, 0.04], [0, 1.75, 0.184], 0.019);
    steamDisplay(b, 1.75, 0.21, 1.032, 0.344, false);
    box(b, gasket, [0.78, 0.244, 0.075], [0, 1.34, 0.197], 0.023);
    box(b, m.steelBrushed, [0.71, 0.119, 0.046], [0, 1.325, 0.245], 0.012);
    box(b, gasket, [0.62, 0.035, 0.021], [0, 1.327, 0.262]);
    for (const x of [-0.535, 0.535]) {
      for (const y of [1.01, 1.44, 1.91]) {
        b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 6), bronze, at(x, y, 0.176, quarter));
      }
    }
    for (const y of [1.22, 1.79]) {
      b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.48, 16), m.steel, at(0.8, y, 0.112, 0, 0, quarter));
      for (const x of [0.67, 0.93, 1]) {
        b.add(new THREE.CylinderGeometry(0.146, 0.146, 0.041, 16), bronze, at(x, y, 0.112, 0, 0, quarter));
      }
    }
    const led = glow(0xff913a, 1.35);
    const bar = b.dynamic(new THREE.Mesh(rounded(0.7, 0.049, 0.02, 0.009, 1), led));
    bar.position.set(0, 1.426, 0.235);
    bar.userData.noShadow = true;
    bindSteam(b, off => {
      led.emissive.setHex(off ? 0x55da9e : 0xff913a);
      led.color.copy(led.emissive);
    });
    return b.build();
  },
};

/** A blown steam trap in the trench. The outer ends of the interrupted
 * warning ring mark the burn radius even when approached from the side. */
const steamTrap: PieceDef = {
  id: 'ud_steam_trap', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const warning = enamel(0xffb33f);
    const indicator = new MergeBuilder();
    const status = glow(0xff9436, 1.85);
    for (let i = 0; i < 24; i++) {
      const arc = new THREE.RingGeometry(STEAM_RADIUS - 0.08, STEAM_RADIUS, 5, 1, i * Math.PI / 12, 0.17);
      if (i % 3) b.add(arc, warning, at(0, 0.023, 0, -quarter));
      else indicator.add(arc, status, at(0, 0.023, 0, -quarter));
    }
    for (const s of [-1, 1]) {
      box(b, m.steelDark, [0.04, 0.043, 0.68], [0.25 * s, 0.023, 0]);
      indicator.add(new THREE.BoxGeometry(0.025, 0.01, 0.41), status, at(0.25 * s, 0.047, 0));
      for (const z of [-0.28, 0.28]) {
        b.add(new THREE.CylinderGeometry(0.017, 0.017, 0.02, 6), bronze, at(s * 0.25, 0.049, z));
      }
    }
    for (let i = -4; i <= 4; i++) box(b, m.steelBrushed, [0.45, 0.025, 0.032], [0, 0.031, i * 0.072]);
    b.dynamic(indicator.build('steam-trap-lights')).userData.noShadow = true;
    const plume = steam(b, [0, 0.035, 0], true);
    bindSteam(b, off => {
      plume.visible = !off;
      status.emissive.setHex(off ? 0x55da9e : 0xff9436);
      status.color.copy(status.emissive);
    });
    b.soundLoop({ sound: 'ductHiss', pos: [0, 0.38, 0], gain: 0.7, rate: 1.36, maxDist: 8, reverb: 0.31, active: () => plume.visible });
    return b.build();
  },
};

/** A watertight vessel with a rolled shell, bolted manway, gauge glass and saddles. */
const separator: PieceDef = {
  id: 'ud_separator', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const cylinder = (r: number, h: number, y: number, mat: THREE.Material) =>
      b.add(new THREE.CylinderGeometry(r, r, h, 40), mat, at(0, y, 0));
    const r = 1.08;
    cylinder(r, 2.19, 1.88, painted(m.paintTeal, petrol, m.paintBone));
    cylinder(r, 0.82, 3.382, painted(m.paintBone, cream));
    for (const s of [-1, 1]) {
      const dome = new THREE.SphereGeometry(r, 40, 10, 0, Math.PI * 2, s === 1 ? 0 : quarter, quarter);
      dome.scale(1, 0.54, 1);
      b.add(dome, s === 1 ? m.steelBrushed : m.steelDark, at(0, s === 1 ? 3.79 : 0.79, 0));
    }
    cylinder(0.25, 0.6, 4.53, m.steelDark);
    for (const y of [4.39, 4.5, 4.77]) cylinder(0.35, 0.07, y, m.steelBrushed);
    for (const y of [0.83, 2.94, 3.79]) {
      cylinder(1.111, 0.106, y, m.steel);
      for (let i = 0; i < 32; i++) {
        const a = i * Math.PI / 16;
        b.add(new THREE.CylinderGeometry(0.023, 0.024, 0.025, 6), m.steelBrushed,
          at(Math.sin(a) * 1.116, y, Math.cos(a) * 1.116, quarter, a));
      }
    }
    const legend = canvasTexture(512, 224, (c) => {
      c.fillStyle = '#263033';
      c.font = 'bold 89px sans-serif';
      c.textAlign = 'center';
      c.fillText('WATER', 256, 87);
      c.fillText('SEPARATOR', 256, 181, 486);
      c.fillRect(204, 202, 104, 8);
    });
    // A short cylindrical decal follows the drum without projecting onto a flat billboard.
    const label = new THREE.CylinderGeometry(1.088, 1.088, 0.62, 24, 1, true, -0.66, 1.32);
    b.add(label, std(0xffffff, 0.58, 0, { map: legend, alphaTest: 0.5 }), at(0, 3.39, 0));

    for (const x of [-0.68, 0.68]) for (const z of [-0.68, 0.68]) {
      box(b, m.steelDark, [0.47, 0.09, 0.47], [x, 0.045, z], 0.02);
      box(b, cream, [0.29, 0.93, 0.29], [x, 0.51, z], 0.022);
      for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) {
        b.add(new THREE.CylinderGeometry(0.029, 0.029, 0.035, 6), m.steelBrushed, at(x + dx, 0.105, z + dz));
      }
    }
    for (const [rad, depth, z, mat] of [
      [0.5, 0.265, 1, m.steelDark], [0.491, 0.063, 1.156, m.steelBrushed],
      [0.372, 0.033, 1.195, petrol],
    ] as const) {
      b.add(new THREE.CylinderGeometry(rad, rad, depth, 32), mat, at(0, 1.66, z, quarter));
    }
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7;
      b.add(new THREE.CylinderGeometry(0.033, 0.034, 0.045, 6), m.steelDark,
        at(0.433 * Math.sin(a), 1.66 + 0.433 * Math.cos(a), 1.2, quarter));
    }
    for (const x of [-0.23, 0.23]) {
      b.add(pipe([V(x, 1.54, 1.21), V(x, 1.56, 1.31), V(x, 1.77, 1.31), V(x, 1.79, 1.21)], 0.024), bronze);
    }
    const sight = at(0, 0, 0, 0, -0.76);
    b.add(rounded(0.244, 1.34, 0.123, 0.056), bronze, mul(sight, at(0, 1.94, 1.12)));
    b.add(rounded(0.158, 1.23, 0.04, 0.019), gasket, mul(sight, at(0, 1.94, 1.18)));
    b.add(rounded(0.069, 0.75, 0.032, 0.012), amber, mul(sight, at(0, 1.735, 1.198)));
    for (let i = 0; i < 20; i++) {
      b.add(new THREE.BoxGeometry(i % 5 ? 0.021 : 0.05, 0.009, 0.009), cream, mul(sight, at(0.06, 1.41 + i * 0.055, 1.205)));
    }
    gauge(b, at(0, 2.54, 1.08), 0.138, -0.62);
    // An insulated riser turns up from a flanged nozzle on the side.
    const side = boolParam(p, 'left', false) ? -1 : 1;
    if (side < 0) b.soundLoop({ sound: 'fertigationPump', pos: [-1.4, 1.35, 0], gain: 0.22, maxDist: 9 });
    b.add(pipe([V(0.82 * side, 1.35, 0), V(1.25 * side, 1.35, 0), V(1.46 * side, 1.52, 0),
      V(1.5 * side, 1.84, 0), V(1.5 * side, 3.82, 0), V(1.5 * side, 5, 0)], 0.155, 1, 16), m.paintBone);
    for (const x of [1.09, 1.18]) {
      b.add(new THREE.CylinderGeometry(0.223, 0.223, 0.063, 20), m.steelBrushed, at(x * side, 1.35, 0, 0, 0, quarter));
    }
    for (const y of [1.88, 2.63, 3.38, 4.13, 4.75]) {
      b.add(new THREE.CylinderGeometry(0.174, 0.174, 0.081, 20), m.steel, at(1.5 * side, y, 0));
    }
    // Stepped corners keep the drum round enough to circle without a protruding square hitbox.
    b.solidC(0, 2.25, 0, 1.82, 4.5, 1.82);
    b.solidC(0, 2.25, 0, 2.22, 4.5, 1.01);
    b.solidC(0, 2.25, 0.075, 1.02, 4.5, 2.38);
    b.solidC(1.33 * side, 3.075, 0, 0.66, 3.85, 0.34);
    const lamp = addCageLamp(b, at(0, 0.65, 0.97), 0xff872a, 1.4);
    box(b, m.steelDark, [0.31, 0.037, 0.289], [0, 0.747, 1.204], 0.014);
    b.light([0, 0.64, 1.37], 'wall', 0, undefined, {
      embedded: true, emissive: lamp.bulb, aim: [0, -0.67, 0.74], cone: 72, fill: true,
    });
    return b.build();
  },
};

/** Navy work cloth folded over a rail. The two hems hang to different depths. */
function drape(b: PieceBuilder) {
  const cloth = enamel(0x293958, 0);
  cloth.roughness = 0.85;
  const geo = new THREE.BoxGeometry(1, 1, 0.006, 24, 32, 1);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    const turn = Math.max(-1, Math.min(1, v * 8)) * quarter;
    const drop = Math.max(0, Math.abs(v) - 0.125) * (v > 0 ? 1.43 : 1.16);
    const fold = Math.sin(29 * u + 0.6 * v) + 0.34 * Math.sin(61 * u + v);
    const r = 0.059 - pos.getZ(i) + (0.015 + 0.026 * drop) * fold;
    pos.setXYZ(i, u * (0.53 + drop * 0.19) + 0.046 * v,
      1.05 + r * Math.cos(turn) - drop * (1 + 0.16 * u + 0.062 * fold),
      -1.04 + (r + 0.058 * drop) * Math.sin(turn));
  }
  geo.computeVertexNormals();
  b.add(geo, cloth, at(0.46, 0, 0));
}

/** Cross the live pump trench at deck level. The rails stop short of the door and centre aisles. */
const crossover: PieceDef = {
  id: 'floor_ud_crossover', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    if (boolParam(p, 'cloth', false)) drape(b);
    box(b, m.steelDark, [4, 0.1, 4], [0, -0.57, 0]);
    for (const s of [-1, 1]) {
      box(b, m.steelDark, [0.086, 0.55, 4], [1.957 * s, -0.28, 0]);
      box(b, m.steelDark, [4, 0.55, 0.086], [0, -0.28, 1.957 * s]);
      box(b, amber, [3.6, 0.04, 0.033], [0, -0.22, s * 1.53]);
      b.add(new THREE.CylinderGeometry(0.126, 0.126, 3.92, 14), m.paintTeal, at(0, -0.28, s * 0.61, 0, 0, quarter));
      const z = s * 1.04;
      box(b, m.steel, [2.31, 0.093, 0.093], [0, 0.047, z]);
      for (const x of [-1.1, 0, 1.1]) {
        b.add(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 10), m.steelBrushed, at(x, 0.525, z));
        box(b, m.steelDark, [0.094, 0.18, 0.096], [x, 0.093, z]);
      }
      for (const y of [0.56, 1.05]) {
        b.add(new THREE.CylinderGeometry(0.028, 0.028, 2.26, 12), y < 1 ? m.steel : bronze, at(0, y, z, 0, 0, quarter));
      }
      b.solidC(0, 0.54, z, 2.27, 1.08, 0.079, 'metal');
    }
    for (const x of [-1.91, -1, 0, 1, 1.91]) box(b, m.steel, [0.06, 0.09, 4], [x, -0.085, 0]);
    box(b, m.grating, [3.87, 0.025, 3.87], [0, -0.0125, 0]);
    b.solid(-2, -0.2, -2, 2, 0, 2, 'grate');
    b.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    b.nav(0, 0, 0);
    return b.build();
  },
};

const post: PieceDef = {
  id: 'ud_hoist_post', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    box(b, painted(m.paintBone, cream), [0.602, 4.8, 0.29], [0, 2.4, 0], 0.04);
    for (const y of [0.1, 4.74]) box(b, m.steel, [0.68, 0.2, 0.39], [0, y, 0], 0.015);
    for (const x of [-0.22, 0.22]) for (const y of [0.4, 1.27, 1.85, 2.94, 4.47]) {
      b.add(new THREE.CylinderGeometry(0.023, 0.025, 0.026, 6), m.steel, at(x, y, 0.149, quarter));
    }
    plaque(b, at(0, 1.55, 0.145), 'U14');
    b.solidC(0, 2.4, 0, 0.61, 4.8, 0.3);
    return b.build();
  },
};

/** Bridge crane. Its trolley runs on a flanged girder across the view through the west door. */
const crane: PieceDef = {
  id: 'ud_travelling_hoist', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const ochre = enamel(0xc58438);
    for (const s of [-1, 1]) {
      box(b, m.steelDark, [11.48, 0.238, 0.3], [0, 4.64, s * 5.38]);
      box(b, m.steel, [0.88, 0.2, 0.47], [0, 4.46, s * 5.38], 0.023);
      for (const x of [-4, -2, 0, 2, 4]) box(b, m.steel, [0.13, 0.31, 0.18], [x, 4.85, s * 5.38]);
    }
    box(b, ochre, [0.145, 0.35, 11.1], [0, 4.25, 0]);
    for (const y of [4.07, 4.43]) box(b, ochre, [0.4, 0.063, 11.1], [0, y, 0]);
    for (let z = -5; z <= 5; z++) box(b, m.steelDark, [0.2, 0.347, 0.033], [0, 4.25, z]);
    for (const s of [-1, 1]) {
      for (const z of [-3.5, -1.5, 1.5, 3.5]) {
        box(b, m.steel, [0.044, 0.31, 0.62], [s * 0.087, 4.25, z]);
        for (const y of [4.16, 4.34]) for (const dz of [-0.216, 0, 0.216]) {
          b.add(new THREE.CylinderGeometry(0.025, 0.026, 0.041, 6), bronze, at(s * 0.111, y, z + dz, 0, 0, quarter));
        }
      }
    }
    const drop = 0.32;
    for (const s of [-1, 1]) {
      box(b, ochre, [0.106, 0.48, 0.88], [s * 0.263, 4.04, drop], 0.026);
      b.add(new THREE.CylinderGeometry(0.142, 0.142, 0.74, 20), m.steelDark, at(0, 4.086, drop + s * 0.24, 0, 0, quarter));
      for (const x of [-0.064, 0.064]) {
        b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.81, 7), m.cable, at(x, 3.44, drop + s * 0.089));
      }
      box(b, ochre, [0.045, 0.34, 0.284], [s * 0.098, 3.07, drop], 0.014);
    }
    box(b, m.steelDark, [0.46, 0.15, 0.59], [0, 3.83, drop], 0.03);
    b.add(new THREE.CylinderGeometry(0.093, 0.093, 0.28, 12), m.steel, at(0, 3.08, drop, 0, 0, quarter));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      V(0, 3, drop), V(0, 2.84, drop), V(0, 2.68, drop + 0.13), V(0, 2.52, drop),
      V(0, 2.58, drop - 0.14), V(0, 2.69, drop - 0.17),
    ]), 24, 0.043, 10), m.steelDark);
    return b.build();
  },
};

// A continuous inverted U section, including the curved shoulders above the door socket.
function surround(b: PieceBuilder, mat: THREE.Material, half: number, top: number, radius: number, width: number, z: number, depth: number) {
  const path = new THREE.Shape();
  const x = half - radius;
  const y = top - radius;
  path.moveTo(-half, 0);
  path.lineTo(-half, y);
  path.absarc(-x, y, radius, Math.PI, quarter, true);
  path.lineTo(x, top);
  path.absarc(x, y, radius, quarter, 0, true);
  path.lineTo(half, 0);
  path.lineTo(half + width, 0);
  path.lineTo(half + width, y);
  path.absarc(x, y, radius + width, 0, quarter, false);
  path.lineTo(-x, top + width);
  path.absarc(-x, y, radius + width, quarter, Math.PI, false);
  path.lineTo(-half - width, 0);
  path.closePath();
  const shape = new THREE.ExtrudeGeometry(path, {
    depth, curveSegments: 8, bevelSegments: 2, bevelSize: 0.005, bevelThickness: 0.005,
  });
  b.add(shape, mat, at(0, 0, z));
}

/** Wall phone on a pressed backplate. Both earpieces sit on the forks with a slack coiled cord. */
function handset(b: PieceBuilder, frame: THREE.Matrix4) {
  const local = (x: number, y: number, z: number) => mul(frame, at(x, y, z));
  b.add(rounded(0.443, 0.597, 0.103, 0.035), gasket, local(0, 0, 0.05));
  b.add(rounded(0.415, 0.57, 0.033, 0.015), enamel(0x342d23, 0.48), local(0, 0, 0.105));
  for (const s of [-1, 1]) {
    b.add(rounded(0.159, 0.033, 0.123, 0.011), bronze, local(-0.101, s * 0.176, 0.18));
    b.add(new THREE.CylinderGeometry(0.08, 0.077, 0.116, 18), gasket, mul(frame, at(-0.1, s * 0.248, 0.194, quarter)));
    b.add(new THREE.SphereGeometry(0.078, 18, 10), gasket, local(-0.1, s * 0.248, 0.242));
    for (const x of [-0.18, 0.18]) {
      b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.009, 6), bronze, mul(frame, at(x, s * 0.25, 0.124, quarter)));
    }
  }
  b.add(pipe([V(-0.1, -0.257, 0.248), V(-0.1, -0.15, 0.297), V(-0.1, 0.15, 0.297), V(-0.1, 0.257, 0.248)], 0.045), gasket, frame);
  b.add(new THREE.TorusGeometry(0.082, 0.008, 6, 24), bronze, local(0.089, 0.065, 0.127));
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (i * i + j * j <= 10) b.add(new THREE.CircleGeometry(0.007, 8), gasket, local(0.089 + 0.02 * i, 0.065 + 0.02 * j, 0.127));
  }
  b.add(new THREE.TorusGeometry(0.028, 0.007, 6, 16), bronze, local(0.09, -0.165, 0.132));
  b.add(new THREE.SphereGeometry(0.026, 12, 6), amber, local(0.09, -0.165, 0.13));
  const cable: THREE.Vector3[] = [];
  for (let i = 0; i <= 210; i++) {
    const t = i / 210;
    const a = Math.PI * t;
    const coil = 60 * a;
    cable.push(V(-0.018 - 0.084 * Math.cos(a) + 0.013 * Math.cos(coil), -0.29 - 0.353 * Math.sin(a),
      0.249 - 0.168 * t + 0.013 * Math.sin(coil)));
  }
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cable), 210, 0.0065, 5), gasket, frame);
}

/** G3. Local -Z looks through the existing Operations door. Keep the centre completely open. */
const lock: PieceDef = {
  id: 'ud_transfer_lock', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    for (const s of [-1, 1]) {
      const x = 1.394 * s;
      box(b, petrol, [0.675, 0.955, 0.29], [x, 0.477, -1.51], 0.045);
      box(b, cream, [0.675, 1.708, 0.29], [x, 1.806, -1.51], 0.046);
      box(b, m.steelDark, [0.675, 0.133, 0.303], [x, 0.066, -1.51], 0.017);
      b.solidC(x, 1.33, -1.51, 0.715, 2.66, 0.325);
      // The north wall now opens onto the drive return. Leave that socket clear.
      if (s < 0) continue;
      // Satin rail folds back to its two bronze wall shoes.
      for (const z of [-1.12, 1.12]) {
        b.add(new THREE.CylinderGeometry(0.095, 0.095, 0.044, 22), bronze, at(1.72 * s, 0.82, z, 0, 0, quarter));
      }
      b.add(pipe([V(1.71 * s, 0.82, -1.12), V(1.59 * s, 0.82, -1.12), V(1.54 * s, 0.82, -1.02),
        V(1.54 * s, 0.82, 1.02), V(1.59 * s, 0.82, 1.12), V(1.71 * s, 0.82, 1.12)], 0.039), bronze);
      for (const y of [0.22, 0.75, 1.1, 1.93, 2.23]) {
        b.add(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 6), bronze, at(1.68 * s, y, -1.36, quarter));
      }
    }
    box(b, cream, [3.48, 0.46, 0.3], [0, 2.735, -1.511], 0.034);
    box(b, cream, [3.48, 0.28, 3.21], [0, 2.976, 0], 0.015);
    surround(b, gasket, 1.018, 2.456, 0.207, 0.063, -1.68, 0.383);
    surround(b, bronze, 1.081, 2.519, 0.207, 0.023, -1.383, 0.087);
    surround(b, cream, 1.105, 2.543, 0.207, 0.053, -1.389, 0.106);
    for (const z of [-1.33, -0.43, 0.44, 1.36]) {
      // The Cable Return opens in the side of this bay. Keep only the overhead web.
      box(b, cream, [3.36, 0.077, 0.117], [0, 2.799, z], 0.016);
    }
    handset(b, at(-1.414, 1.737, -1.36));
    b.solid(-1.64, 1.43, -1.37, -1.18, 2.06, -1.04);
    for (const s of [-1, 1]) gauge(b, at(1.415 + 0.123 * s, 2.032, -1.363), 0.112, 0.46 + s * 0.07);
    plaque(b, at(1.415, 1.66, -1.363), 'U15');
    box(b, gasket, [0.285, 0.101, 0.046], [1.416, 1.412, -1.34], 0.012);
    box(b, m.black, [0.184, 0.022, 0.009], [1.391, 1.411, -1.313]);
    const led = glow(0x8dff74, 1.7);
    led.userData.glow = true;
    b.add(new THREE.CircleGeometry(0.009, 12), led, at(1.514, 1.412, -1.312));

    // Ribbed opal dome. The light originates below its lip to avoid self-shadow.
    const dome = glow(0xffc77e, 2.5);
    b.add(new THREE.CylinderGeometry(0.221, 0.201, 0.09, 32), bronze, at(0, 2.79, -1.04));
    const bulb = b.dynamic(new THREE.Mesh(new THREE.SphereGeometry(0.173, 32, 10, 0, 2 * Math.PI, quarter, quarter), dome));
    bulb.position.set(0, 2.755, -1.04);
    bulb.scale.y = 0.72;
    bulb.userData.noShadow = true;
    for (let i = 0; i < 12; i++) {
      const rib = new THREE.TorusGeometry(0.173, 0.003, 4, 14, Math.PI);
      rib.scale(1, 0.72, 1);
      b.add(rib, bronze, at(0, 2.755, -1.04, Math.PI, i * Math.PI / 12));
    }
    b.light([0, 2.54, -0.92], 'ceiling', 0, undefined, {
      embedded: true, emissive: dome, aim: [0, -0.963, -0.27], cone: 79, fill: true,
    });
    box(b, m.rubber, [2.02, 0.018, 3.1], [0, 0.009, 0]);
    for (let i = -29; i <= 29; i++) box(b, gasket, [1.94, 0.011, 0.023], [0, 0.022, i * 0.052]);
    for (const s of [-1, 1]) box(b, m.steelBrushed, [2.03, 0.035, 0.068], [0, 0.018, 1.542 * s], 0.01);
    return b.build();
  },
};

// Sealed instrument housings flank the bypass. The two sight glasses use
// different floats. Their scales and Bourdon dials are read-only.
const telltales: PieceDef = {
  id: 'ud_pressure_telltales', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    box(b, m.steelDark, [1.48, 1.12, 0.066], [0, 1.64, 0.024], 0.025);
    box(b, petrol, [1.431, 1.068, 0.031], [0, 1.64, 0.066], 0.022);
    box(b, bronze, [1.5, 0.052, 0.165], [0, 2.21, 0.069]);
    box(b, opal, [1.28, 0.056, 0.075], [0, 2.15, 0.143]);
    for (const s of [-1, 1]) {
      gauge(b, at(0.236 * s, 1.792, 0.083), 0.181, 0.31 + 0.56 * s);
      const x = s * 0.56;
      box(b, gasket, [0.142, 0.818, 0.035], [x, 1.62, 0.096]);
      box(b, opal, [0.048, 0.735, 0.01], [x, 1.62, 0.119]);
      const h = s < 0 ? 0.261 : 0.506;
      box(b, bronze, [0.05, h, 0.011], [x, 1.25 + h / 2, 0.127]);
      for (let j = 0; j < 17; j++) {
        box(b, cream, [j % 4 ? 0.012 : 0.032, 0.009, 0.01], [x + s * 0.046, 1.28 + j * 0.042, 0.116]);
      }
      for (const y of [1.213, 2.041]) box(b, m.steelBrushed, [0.176, 0.052, 0.048], [x, y, 0.117]);
      for (const dx of [0.16, 0.309]) {
        b.add(new THREE.CylinderGeometry(0.021, 0.021, 1.08, 8), bronze, at(dx * s, 0.553, 0.044));
        for (const y of [0.09, 0.963, 1.04]) b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.061, 6), m.steelBrushed, at(s * dx, y, 0.044));
      }
      for (const x of [0.09, 0.2, 0.31, 0.42]) {
        box(b, m.steelDark, [0.051, 0.192, 0.044], [x * s, 1.323, 0.1]);
        box(b, cream, [0.036, 0.022, 0.015], [x * s, 1.365, 0.13]);
      }
    }
    return b.build();
  },
};

// The branch cables swing down onto porcelain carriers before rising
// over the airlock. Keep every run above the junction's sight line.
const bus: PieceDef = {
  id: 'ud_return_feeders', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    for (let k = 0; k < 3; k++) {
      const z = -0.53 - k * 0.14;
      const points = [];
      for (let i = 0; i <= 10; i++) points.push(V(-5.74 + i * 1.148, i % 2 ? 2.52 - k * 0.028 : 2.705, z));
      b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 50, 0.047, 8), k === 1 ? bronze : m.cable);
    }
    for (const i of [-3, -1, 1, 3]) {
      const x = i * 1.148;
      box(b, m.steel, [0.126, 0.079, 3.46], [x, 3.112, 0]);
      for (const s of [-1, 1]) {
        box(b, m.steelBrushed, [0.098, 0.4, 0.078], [x, 2.891, -0.67 + s * 0.315]);
        // Leave the Operations Lock header clear on the last south-facing bracket.
        if (i === -3 && s > 0) continue;
        box(b, gasket, [0.16, 0.233, 0.717], [x, 2.86, s * 1.34]);
        box(b, s < 0 ? opal : amber, [0.173, 0.049, 0.544], [x, 2.823, s * 1.34]);
      }
      box(b, m.steelDark, [0.122, 0.053, 0.74], [x, 2.615, -0.67]);
      for (const z of [-0.53, -0.67, -0.81]) {
        for (const y of [2.668, 2.742]) b.add(new THREE.CylinderGeometry(0.065, 0.06, 0.043, 10), cream, at(x, y, z));
      }
    }
    return b.build();
  },
};

export const UPPER_WORKS_PIECES: PieceDef[] = [
  telltales, bus,
  skin, junction, mains, deck, line, wayfinding, isolationPanel, steamTrap, separator, crossover, post, crane, lock,
];
