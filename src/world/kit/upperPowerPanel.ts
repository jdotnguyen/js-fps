import * as THREE from 'three';
import { powerState, type PowerState } from '../../game/upperPower.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { boolParam, PieceBuilder, type PieceDef } from './types.ts';
import { breakerHandle, canvasTexture, glow, std } from './upperIndustryShared.ts';

// The blue and amber bands follow the two circuits all the way from the
// stair landings to the desk. The office lamps stay on the emergency feed.
const northInk = '#8edcff';
const southInk = '#ffd18b';
const mint = '#8bffce';
const red = '#ff8669';
const dark = '#091b21';
const white = '#fff2d8';
type Route = 'reserve' | 'sump' | 'lift' | 'lights';

export function followPower(b: PieceBuilder, update: (state: PowerState) => void) {
  const reset = () => update(powerState({}));
  b.on('upper:power', payload => update(payload as PowerState));
  b.on('level:reset', reset);
  reset();
}

function instruction(s: PowerState): [string, string] {
  if (s.committed) return ['LIFT 01   /   ONLINE', mint];
  if (!s.reserve) return ['NORTH   /   CONNECT RESERVE', northInk];
  if (s.demand > s.capacity) return ['OVERLOAD   /   CUT LIGHTS OR SUMP', red];
  if (!s.lift) return ['SOUTH   /   CONNECT LIFT 01', southInk];
  return s.ready ? ['DUTY DESK   /   SWIPE CARD', mint] : ['CHECK DRIVE AND CARD', southInk];
}

function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y, width);
}

// One uploaded canvas per screen. Keep the meshes out of the static room
// atlas and redraw on circuit events, with no per-frame texture traffic.
function display(b: PieceBuilder, pose: THREE.Matrix4, width: number, height: number, banner = false) {
  let context: CanvasRenderingContext2D | undefined;
  const h = banner ? 128 : 420;
  const map = canvasTexture(1024, h, c => { context = c; });
  const mesh = b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map })));
  mesh.applyMatrix4(pose);
  mesh.userData.noShadow = true;
  followPower(b, s => {
    const ctx = context;
    if (!ctx) return;
    const [command, ink] = instruction(s);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 1024, h);
    if (banner) {
      line(ctx, command, 512, 66, 978, 77, ink);
    } else {
      const warning = s.reserve && s.demand > s.capacity;
      line(ctx, 'LIFT 01    /    TRANSFER', 233, s.override || warning ? 34 : 53, 410, 44, white);
      if (s.override) line(ctx, 'WORKSHOP LINKED', 233, 80, 410, 30, mint);
      else if (warning) line(ctx, 'WORKSHOP   /   +1 AVAILABLE', 233, 80, 410, 30, southInk);
      line(ctx, 'LOAD / SUPPLY', 662, 53, 260, 31, '#c3cfcd');
      line(ctx, `${s.demand} / ${s.capacity}`, 906, 53, 174, 69, warning ? red : white);
      for (const [x, label, color] of [[254, 'NORTH OFFICE', northInk], [770, 'SOUTH OFFICE', southInk]] as const) {
        ctx.fillStyle = color;
        ctx.fillRect(x - 235, 103, 470, 47);
        line(ctx, label, x, 129, 440, 35, dark);
      }
      const row = (x: number, y: number, caption: string, on: boolean) => {
        line(ctx, caption, x + 154, y, 302, 40, '#d8e8e3');
        line(ctx, on ? 'ON' : 'OFF', x + 393, y, 114, 42, on ? mint : '#abb6ba');
      };
      row(20, 197, s.override ? 'RESERVE +3 +1' : 'RESERVE +3', s.reserve);
      row(20, 272, 'SUMP    −1', s.sump);
      row(536, 197, 'LIFT 01    −2', s.lift);
      row(536, 272, 'LIGHTS    −1', s.lights);
      ctx.fillStyle = ink;
      ctx.fillRect(18, 324, 988, 79);
      line(ctx, command, 512, 367, 950, 53, dark);
    }
    map.needsUpdate = true;
  });
}

/** Repeater on the habitat section, above the central shaft and between the clocks and title. */
export function transferRepeater(b: PieceBuilder, x: number, y: number, width: number, trim: THREE.Material) {
  b.add(rounded(width + 0.092, width / 8 + 0.092, 0.082, 0.03), trim, at(x, y, 0.104));
  display(b, at(x, y, 0.149), width, width / 8, true);
}

export function galleryNameplate(north: boolean, alongGallery = false) {
  const map = canvasTexture(1024, 184, ctx => {
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 1024, 184);
    ctx.fillStyle = north ? northInk : southInk;
    ctx.fillRect(0, 0, 294, 184);
    line(ctx, north ? 'NORTH' : 'SOUTH', 147, 96, 240, 71, dark);
    const title = north ? 'RESERVE  /  SUMP' : alongGallery ? '←  LIFT 01  /  LIGHTS' : 'LIFT 01  /  LIGHTS';
    line(ctx, title, 660, 96, 666, 79, white);
  });
  return new THREE.MeshBasicMaterial({ map });
}

/** Cable Return is the first place the two routes meet again. Use the
 * electrician's one-line diagram to show what the workshop and pump changed. */
export const cableJunction: PieceDef = {
  id: 'ud_cable_junction', family: 'prop', footprint: [0, 0],
  generate(_params, _rng, m) {
    const b = new PieceBuilder();
    const rim = std(0xbb945a, 0.41, 0.62);
    b.add(rounded(2.68, 1.49, 0.22, 0.056, 2), m.paintTeal, at(0, 1.57, 0.11));
    b.add(rounded(2.5, 1.304, 0.048, 0.02), rim, at(0, 1.57, 0.22));
    b.solidC(0, 1.57, 0.12, 2.68, 1.49, 0.24);
    for (const side of [-1, 1]) {
      for (const y of [0.92, 1.57, 2.22]) {
        b.add(new THREE.CylinderGeometry(0.021, 0.021, 0.017, 6), m.steelBrushed, at(side * 1.286, y, 0.224, Math.PI / 2));
      }
      for (const x of [0.75, 0.9, 1.05]) {
        b.add(new THREE.CylinderGeometry(0.037, 0.037, 3.17, 12), m.cable, at(side * x, 1.585, 0.11));
        for (const y of [0.36, 0.76, 2.38, 2.84]) {
          b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.074, 6), rim, at(side * x, y, 0.11));
        }
      }
    }
    let face: CanvasRenderingContext2D | undefined;
    const map = canvasTexture(1024, 512, ctx => { face = ctx; });
    const diagram = b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(2.438, 1.225), new THREE.MeshBasicMaterial({ map })));
    diagram.position.set(0, 1.57, 0.246);
    diagram.userData.noShadow = true;
    followPower(b, s => {
      const ctx = face;
      if (!ctx) return;
      const idle = '#86979a';
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, 1024, 512);
      line(ctx, 'LIFT 01    /    DISTRIBUTION', 512, 56, 926, 53, white);
      ctx.fillStyle = s.reserve ? mint : idle;
      ctx.fillRect(504, 143, 8, 195);
      const branch = (y: number, incoming: boolean, label: string, linked: boolean, ink: string) => {
        const color = linked ? ink : idle;
        const sign = incoming ? -1 : 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(508, y);
        ctx.lineTo(508 + sign * 54, y);
        ctx.lineTo(508 + sign * 118, linked ? y : y - 33);
        ctx.moveTo(508 + sign * 118, y);
        ctx.lineTo(508 + sign * 150, y);
        ctx.stroke();
        ctx.fillStyle = color;
        for (const x of [54, 118]) {
          ctx.beginPath();
          ctx.arc(508 + sign * x, y, 9, 0, 2 * Math.PI);
          ctx.fill();
        }
        line(ctx, label, incoming ? 184 : 831, y, 306, 42, color);
      };
      branch(191, true, 'RESERVE  +3', s.reserve, northInk);
      branch(289, true, 'WORKSHOP  +1', s.override, mint);
      branch(145, false, 'SUMP  −1', s.sump, northInk);
      branch(240, false, 'LIGHTS  −1', s.lights, southInk);
      branch(335, false, 'LIFT 01  −2', s.lift, southInk);
      ctx.fillStyle = s.ready ? mint : southInk;
      ctx.fillRect(16, 399, 992, 97);
      line(ctx, 'OPERATIONS LOCK   →', 512, 451, 915, 59, dark);
      map.needsUpdate = true;
    });
    return b.build();
  },
};

export const loadBoard: PieceDef = {
  id: 'ops_load_board',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const trim = std(0xb99762, 0.37, 0.62, { emissive: 0x4a331c });
    const shell = std(0x293737, 0.43, 0.31, { emissive: 0x131618 });
    for (const x of [-0.87, 0.87]) {
      b.add(rounded(0.23, 0.038, 0.21, 0.013), shell, at(x, 0.019, -0.23));
      b.add(new THREE.CylinderGeometry(0.032, 0.042, 0.74, 12), trim, at(x, 0.4, -0.23));
      b.add(new THREE.BoxGeometry(0.1, 0.123, 0.16), shell, at(x, 0.72, -0.166));
    }
    b.add(rounded(2.356, 1.034, 0.22, 0.054), shell, at(0, 1.04, 0));
    b.solidC(0, 1.04, 0, 2.356, 1.034, 0.22, 'metal');
    b.add(rounded(2.28, 0.958, 0.025, 0.01), trim, at(0, 1.04, 0.109));
    display(b, at(0, 1.04, 0.123), 2.22, 0.91);
    return b.build();
  },
};

export const transferPanel: PieceDef = {
  id: 'ops_transfer_panel',
  family: 'prop',
  footprint: [0, 0],
  generate(p, _rng, mats) {
    const north = boolParam(p, 'north', false);
    const b = new PieceBuilder();
    const iron = std(0x1e282b, 0.38, 0.42, { emissive: 0x14191c });
    const paint = std(0x44605d, 0.46, 0.2, { map: mats.paintBone.map, emissive: 0x222e2b });
    const bronze = std(0xc79b5d, 0.45, 0.61, { emissive: 0x49371d });
    const grip = std(0xf9d69f, 0.59, 0.15, { emissive: 0x634627 });
    const lens = glow(north ? 0xb4eaff : 0xffdf9d, 0.75);
    // Folded steel cabinet, conduit drops, brass glands and hooded work light.
    for (const x of [-0.63, -0.52, 0.52, 0.63]) {
      b.add(new THREE.CylinderGeometry(0.028, 0.028, 0.74, 9), iron, at(x, 0.37, 0.058));
      for (const h of [0.11, 0.59, 0.693]) b.add(new THREE.CylinderGeometry(0.042, 0.042, 0.058, 6), bronze, at(x, h, 0.058));
    }
    b.add(rounded(1.72, 1.64, 0.24, 0.032), iron, at(0, 1.53, 0));
    // Leave the handles and their use targets in front of the collision face.
    b.solid(-0.86, 0, -0.12, 0.86, 2.38, 0.213, 'metal');
    b.add(rounded(1.686, 1.608, 0.058, 0.021), paint, at(0, 1.53, 0.126));
    b.add(rounded(1.544, 0.663, 0.04, 0.016), iron, at(0, 1.967, 0.167));
    display(b, at(0, 1.967, 0.19), 1.466, 0.601);
    b.add(rounded(1.692, 0.088, 0.395, 0.023), iron, at(0, 2.367, 0.125));
    b.add(new THREE.BoxGeometry(1.54, 0.032, 0.104), lens, at(0, 2.318, 0.259));
    b.light([0, 2.259, 0.332], 'wall', 0, undefined, {
      embedded: true, aim: [0, -0.97, 0.24], cone: 64, fill: { share: 0.34, ahead: 0.2 },
    });
    // Hear the feeder pick up at the north panel. The south contactor
    // stays silent until the connected lift can actually draw power.
    let live = false;
    followPower(b, s => { live = north ? s.reserve : s.ready || s.committed; });
    b.soundLoop({
      sound: 'powerBayHum', pos: [0, 1.16, 0.17], gain: 0.48, rate: north ? 0.84 : 1,
      maxDist: 8, reverb: 0.21, active: () => live,
    });
    for (const x of [-0.799, 0.799]) for (const y of [0.803, 1.58, 2.25]) {
      b.add(new THREE.CylinderGeometry(0.017, 0.018, 0.015, 6), bronze, at(x, y, 0.16, Math.PI / 2));
    }
    function breaker(x: number, key: Route, name: string) {
      const map = canvasTexture(512, 100, ctx => {
        ctx.fillStyle = north ? northInk : southInk;
        ctx.fillRect(0, 0, 512, 100);
        line(ctx, name, 256, 53, 478, 64, dark);
      });
      b.add(rounded(0.732, 0.786, 0.048, 0.019), iron, at(x, 1.202, 0.174));
      b.add(new THREE.PlaneGeometry(0.67, 0.131), new THREE.MeshBasicMaterial({ map }), at(x, 0.92, 0.211));
      b.add(rounded(0.58, 0.52, 0.033, 0.012), bronze, at(x, 1.32, 0.205));
      b.add(rounded(0.535, 0.475, 0.035, 0.014), iron, at(x, 1.32, 0.22));
      for (const dx of [-0.194, 0.194]) {
        b.add(new THREE.CylinderGeometry(0.051, 0.051, 0.047, 12), bronze, at(x + dx, 1.32, 0.269, 0, 0, Math.PI / 2));
      }
      const lever = new MergeBuilder();
      for (const dx of [-0.133, 0.133]) lever.add(rounded(0.05, 0.049, 0.179, 0.014), bronze, at(dx, 0, 0.069));
      lever.add(rounded(0.403, 0.087, 0.078, 0.031), grip, at(0, 0, 0.165));
      for (const dx of [-0.158, 0.158]) lever.add(rounded(0.023, 0.09, 0.081, 0.01), iron, at(dx, 0, 0.165));
      const handle = lever.build(key);
      b.dynamic(new THREE.Group()).add(handle);
      handle.position.set(x, 1.32, 0.268);
      const move = breakerHandle(b, handle, -0.96);
      const indicator = glow(0xffaa58, 1.24);
      const strip = b.dynamic(new THREE.Mesh(rounded(0.3, 0.031, 0.019, 0.007), indicator));
      strip.position.set(x, 1.32, 0.244);
      strip.userData.noShadow = true;
      followPower(b, s => {
        move(s[key]);
        indicator.emissive.setHex(s[key] ? 0x51efb9 : 0xff9e45);
        indicator.color.copy(indicator.emissive);
      });
    }
    if (north) {
      breaker(-0.4, 'reserve', 'RESERVE');
      breaker(0.4, 'sump', 'ANNEX SUMP');
    } else {
      breaker(-0.4, 'lift', 'LIFT 01');
      breaker(0.4, 'lights', 'OPS + RAIL LIGHTS');
    }
    return b.build();
  },
};
