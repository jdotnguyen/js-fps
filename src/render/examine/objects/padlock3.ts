/**
 * The three-dial combination padlock (change `examine-objects` D13): a brass block with a hardened steel shackle, and
 * under it three black digit wheels on an axle between two brass cheeks, turning about +x, open to the front, the bottom
 * and the back, so every digit shows somewhere as the lock is turned over. The reading line is the front, marked by a
 * white arrowhead on each cheek.
 *
 * Wear (D6): on each wheel the black paint is rubbed through to bright steel round the one digit of the combination (read
 * from the shackle's `requires`), that digit left as a dark engraving with a little of its white fill, and the ridges
 * either side of it polished by the thumb that sets it. From the start states the worn faces are under or behind the
 * wheels, so turning the lock over shows them.
 */
import * as THREE from 'three';
import type { ExamineObjectDef } from '../../../data/types/examine.ts';
import {
  alongFractions, blot, grain, lathe, merge, PathCurve, partOf, requiredState, rm, roundedBox, scratches, tube, withAlpha,
  type Atlas, type ExamineKit, type ObjectRig, type ProfilePoint, type Region,
} from '../kit.ts';

// Sizes, metres.
const W = 0.058;
const D = 0.026;
const BODY_TOP = 0.026;
const BODY_BOTTOM = -0.008;
const BODY_H = BODY_TOP - BODY_BOTTOM;
const BODY_Y = (BODY_TOP + BODY_BOTTOM) / 2;
const R = 0.0045;
const WHEEL_R = 0.0105;
const WHEEL_W = 0.0135;
const WHEEL_X = [-0.015, 0, 0.015] as const;
const WHEEL_Y = BODY_BOTTOM - 0.0012 - WHEEL_R;
const AXLE_R = 0.0045;
const CHEEK_W = 0.0055;
const CHEEK_X = W / 2 - CHEEK_W / 2;
const CHEEK_BOTTOM = WHEEL_Y - WHEEL_R - 0.0015;
const CHEEK_H = BODY_BOTTOM + 0.002 - CHEEK_BOTTOM;
const CHEEK_Y = CHEEK_BOTTOM + CHEEK_H / 2;
const ROD = 0.0035;
const LEG_X = 0.013;
const LEG_TOP = BODY_TOP + 0.016;
const LONG_LEG_BOTTOM = BODY_TOP - 0.028;
const SHORT_LEG_BOTTOM = BODY_TOP - 0.012;
const SHACKLE_LEN = LEG_TOP - LONG_LEG_BOTTOM + Math.PI * LEG_X + LEG_TOP - SHORT_LEG_BOTTOM;
const DIALS = ['dial_a', 'dial_b', 'dial_c'] as const;

const BRASS = '#d4ad5c';
const WHEEL_PAINT = '#141516';
const BARE_STEEL = '#d8d6cf';

export function buildPadlock3(kit: ExamineKit, root: THREE.Group, def: ExamineObjectDef): ObjectRig {
  const atlas = kit.atlas(512);
  const reg = {
    front: atlas.region(0, 0, 256, 150),
    back: atlas.region(256, 0, 256, 150),
    top: atlas.region(0, 150, 256, 115),
    bottom: atlas.region(256, 150, 224, 115),
    wheelSide: atlas.region(480, 150, 32, 115),
    wheels: [0, 1, 2].map((k) => atlas.region(0, 265 + k * 64, 512, 64)),
    shackle: atlas.region(0, 457, 256, 55),
    cheekFrontL: atlas.region(256, 457, 24, 55),
    cheekFrontR: atlas.region(280, 457, 24, 55),
    cheek: atlas.region(304, 457, 104, 55),
    px: atlas.region(408, 457, 52, 55),
    nx: atlas.region(460, 457, 52, 55),
  };

  const combo = DIALS.map((id) => {
    const s = requiredState(def, 'shackle', id);
    if (s === null) throw new Error(`padlock3: the shackle does not require "${id}"`);
    return s;
  });
  const notches = (partOf(def, 'dial_a').notches ?? 10) as number;

  const band = wheelBand();
  const bandT = alongFractions(band.profile);
  paintBody(kit, atlas, reg);
  reg.wheels.forEach((r, k) => paintWheel(kit, atlas, r, bandT[band.from] as number, bandT[band.to] as number, notches, combo[k] as number));
  paintPlain(atlas, reg.wheelSide, WHEEL_PAINT, rm(0.6, 0));
  paintShackle(kit, atlas, reg.shackle);

  const brass = kit.material({ atlas, normal: 'steelBrushed', normalScale: 0.3 });

  // Brass block and the two cheeks the axle runs between.
  const body = roundedBox(W, BODY_H, D, R, 3, { pz: reg.front, nz: reg.back, py: reg.top, ny: reg.bottom, px: reg.px, nx: reg.nx }, reg.back);
  body.translate(0, BODY_Y, 0);
  const cheeks = [-1, 1].map((side) => {
    const g = roundedBox(CHEEK_W, CHEEK_H, D, 0.0018, 2, { pz: side < 0 ? reg.cheekFrontL : reg.cheekFrontR }, reg.cheek);
    g.translate(side * CHEEK_X, CHEEK_Y, 0);
    return g;
  });
  root.add(kit.mesh(merge([body, ...cheeks]), brass, 'padlock_body'));
  const axle = lathe([[AXLE_R, CHEEK_X], [AXLE_R, -CHEEK_X]], { segments: 20, region: reg.shackle });
  axle.rotateZ(-Math.PI / 2);
  axle.translate(0, WHEEL_Y, 0);
  root.add(kit.mesh(axle, kit.material({ atlas, normal: 'steelScratched', normalScale: 0.6 }), 'padlock_axle'));

  // Wheels: a lathe about +y turned onto +x; a twist turns the node about +x through the axle.
  const parts: ObjectRig['parts'] = {};
  DIALS.forEach((id, k) => {
    const rim = lathe(band.profile, { segments: 120, region: reg.wheels[k] as Region, radial: (phi, i) => 1 + ridge(phi, notches) * (band.ridgeWeight[i] ?? 0) * 0.045 });
    const h = WHEEL_W / 2;
    const sides = [
      lathe([[AXLE_R, h], [WHEEL_R - 0.001, h]], { segments: 60, region: reg.wheelSide, mode: 'top', planarRadius: WHEEL_R }),
      lathe([[WHEEL_R - 0.001, -h], [AXLE_R, -h]], { segments: 60, region: reg.wheelSide, mode: 'bottom', planarRadius: WHEEL_R }),
    ];
    const g = merge([rim, ...sides]);
    g.rotateZ(-Math.PI / 2);
    const node = new THREE.Group();
    node.position.set(WHEEL_X[k] as number, WHEEL_Y, 0);
    node.add(kit.mesh(g, kit.material({ atlas, normal: 'paintDark', normalScale: 0.15 }), `${id}_wheel`));
    root.add(node);
    parts[id] = { node };
  });

  // Shackle: the long leg (left) stays in the block when it pops; the short leg (right) has a rounded end.
  const path = new PathCurve()
    .line(new THREE.Vector3(-LEG_X, LONG_LEG_BOTTOM, 0), new THREE.Vector3(-LEG_X, LEG_TOP, 0))
    .arc(new THREE.Vector3(0, LEG_TOP, 0), LEG_X, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), Math.PI, 0)
    .line(new THREE.Vector3(LEG_X, LEG_TOP, 0), new THREE.Vector3(LEG_X, SHORT_LEG_BOTTOM, 0));
  const shackleMat = kit.material({ atlas, normal: 'steelScratched', normalScale: 0.6 });
  const shackle = new THREE.Group();
  shackle.add(kit.mesh(tube(path, 96, ROD, 18, reg.shackle), shackleMat, 'padlock_shackle'));
  const end = lathe([[ROD, 0], [ROD * 0.93, -0.0012], [ROD * 0.62, -0.0026], [0, -0.0031]], { segments: 18, region: reg.shackle, mode: 'bottom' });
  end.translate(LEG_X, SHORT_LEG_BOTTOM, 0);
  shackle.add(kit.mesh(end, shackleMat, 'padlock_shackle_end'));
  root.add(shackle);
  parts.shackle = { node: shackle, stay: true };

  // The worn faces are at the wheels' back from the start states (definition face -z).
  return { parts, notices: { digits_wear: new THREE.Vector3(0, WHEEL_Y, -WHEEL_R - 0.002) } };
}

/** The wheel's rim section, top (+x once turned) first: a ribbed band between two rounded shoulders. */
function wheelBand(): { profile: ProfilePoint[]; from: number; to: number; ridgeWeight: number[] } {
  const r = WHEEL_R;
  const h = WHEEL_W / 2;
  const profile: ProfilePoint[] = [[r - 0.001, h], [r - 0.0003, h - 0.0003], [r, h - 0.001], [r, -h + 0.001], [r - 0.0003, -h + 0.0003], [r - 0.001, -h]];
  return { profile, from: 2, to: 3, ridgeWeight: [0, 0.5, 1, 1, 0.5, 0] };
}

/** 1 on the ridges between digits, 0 on the digits. Digit k sits at lathe angle -k steps. */
function ridge(phi: number, notches: number): number {
  return Math.pow(Math.max(0, -Math.cos(notches * phi)), 3);
}

/** Atlas s (0..1 around) of digit k: the lathe's angle 0 is the front (+z), and digit k is at -k steps. */
function digitS(k: number, notches: number): number {
  return (((-k / notches) % 1) + 1) % 1;
}

function paintPlain(atlas: Atlas, f: Region, color: string, rmColor: string): void {
  atlas.c.fillStyle = color;
  atlas.c.fillRect(f.x, f.y, f.w, f.h);
  atlas.r.fillStyle = rmColor;
  atlas.r.fillRect(f.x, f.y, f.w, f.h);
}

type BodyRegions = { front: Region; back: Region; top: Region; bottom: Region; px: Region; nx: Region; cheekFrontL: Region; cheekFrontR: Region; cheek: Region };

function paintBody(kit: ExamineKit, atlas: Atlas, reg: BodyRegions): void {
  const { c, r } = atlas;
  const rng = kit.rng;
  const faces: [Region, number, number][] = [
    [reg.front, W, BODY_H], [reg.back, W, BODY_H], [reg.top, W, D], [reg.bottom, W, D], [reg.px, D, BODY_H], [reg.nx, D, BODY_H],
    [reg.cheekFrontL, CHEEK_W, CHEEK_H], [reg.cheekFrontR, CHEEK_W, CHEEK_H], [reg.cheek, D, CHEEK_H],
  ];
  faces.forEach(([f, mw, mh], i) => {
    kit.coat(c, f, 'steelBrushed', mw, mh, BRASS, 0.7, [i * 0.03, i * 0.05]);
    kit.drawPhoto(r, 'steelBrushed', 'orm', f, mw, mh, rm(0.4, 1), [i * 0.03, i * 0.05]);
    r.fillStyle = rm(0.4, 1, 0.55);
    r.fillRect(f.x, f.y, f.w, f.h);
    // Tarnish in blotches, brighter rubbed edges, fine scratches.
    for (let k = 0; k < 6; k++) blot(c, f.x + rng.next() * f.w, f.y + rng.next() * f.h, f.w * rng.range(0.12, 0.3), f.h * rng.range(0.1, 0.25), '#4a3a18', 0.14, 0);
    edgeGlow(c, f, '#fff0c0', 0.25);
    edgeGlow(r, f, rm(0.22, 1), 0.5);
    scratches(c, f, rng, Math.round(4 + (f.w * f.h) / 1500), 'rgba(255,240,200,0.9)', Math.max(4, f.w * 0.1));
    grain(c, f, rng, 6);
  });
  // The bottom of the block over the wheels is in shadow and grimy.
  c.fillStyle = 'rgba(40,30,10,0.45)';
  c.fillRect(reg.bottom.x, reg.bottom.y, reg.bottom.w, reg.bottom.h);

  // Front: stamped legend.
  const f = reg.front;
  const pxPerM = f.w / W;
  c.save();
  c.fillStyle = 'rgba(70,48,12,0.78)';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `bold ${Math.round(0.0062 * pxPerM)}px Arial, Helvetica, sans-serif`;
  c.fillText('MARINE', f.x + f.w / 2, f.y + f.h * 0.42);
  c.font = `${Math.round(0.0034 * pxPerM)}px Arial, Helvetica, sans-serif`;
  c.fillText('3 - D I A L', f.x + f.w / 2, f.y + f.h * 0.64);
  c.restore();

  // Back: stamped lines.
  const b = reg.back;
  c.save();
  c.fillStyle = 'rgba(70,48,12,0.7)';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `bold ${Math.round(0.0045 * pxPerM)}px Arial, Helvetica, sans-serif`;
  c.fillText('TS-30', b.x + b.w / 2, b.y + b.h * 0.34);
  c.font = `${Math.round(0.003 * pxPerM)}px Arial, Helvetica, sans-serif`;
  c.fillText('HARDENED SHACKLE  Ø7', b.x + b.w / 2, b.y + b.h * 0.54);
  c.fillText('KEEP DRY', b.x + b.w / 2, b.y + b.h * 0.7);
  c.restore();

  // Top: the shackle holes, dark, with polished rims.
  const t = reg.top;
  const tpx = t.w / W;
  for (const x of [-LEG_X, LEG_X]) {
    const [hx, hy] = t.px(x / W + 0.5, 0.5);
    c.fillStyle = '#ecd492';
    c.beginPath();
    c.arc(hx, hy, (ROD + 0.0011) * tpx, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#0a0907';
    c.beginPath();
    c.arc(hx, hy, (ROD + 0.0003) * tpx, 0, Math.PI * 2);
    c.fill();
    r.fillStyle = rm(0.18, 1);
    r.beginPath();
    r.arc(hx, hy, (ROD + 0.0011) * tpx, 0, Math.PI * 2);
    r.fill();
  }

  // Cheeks: white arrowheads at the reading line (the wheels' front), pointing in at the wheels.
  for (const [cf, dir] of [[reg.cheekFrontL, 1], [reg.cheekFrontR, -1]] as const) {
    const y = cf.y + ((CHEEK_Y + CHEEK_H / 2 - WHEEL_Y) / CHEEK_H) * cf.h;
    const cx = cf.x + cf.w / 2;
    const hw = cf.w * 0.32;
    c.fillStyle = '#f1ead6';
    c.beginPath();
    c.moveTo(cx + dir * hw, y);
    c.lineTo(cx - dir * hw, y - hw * 1.3);
    c.lineTo(cx - dir * hw, y + hw * 1.3);
    c.closePath();
    c.fill();
    r.fillStyle = rm(0.5, 0);
    r.fillRect(cx - hw, y - hw * 1.3, hw * 2, hw * 2.6);
  }
}

/** A soft brighter band along a face's edges (rounded corners catch wear first). */
function edgeGlow(ctx: CanvasRenderingContext2D, f: Region, color: string, alpha: number): void {
  const e = Math.max(1.5, Math.min(f.w, f.h) * 0.06);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(f.x, f.y, f.w, e);
  ctx.fillRect(f.x, f.y + f.h - e, f.w, e);
  ctx.fillRect(f.x, f.y, e, f.h);
  ctx.fillRect(f.x + f.w - e, f.y, e, f.h);
  ctx.restore();
}

function paintWheel(kit: ExamineKit, atlas: Atlas, f: Region, t0: number, t1: number, notches: number, worn: number): void {
  const { c, r } = atlas;
  const rng = kit.rng;
  paintPlain(atlas, f, WHEEL_PAINT, rm(0.55, 0));
  grain(c, f, rng, 5);
  const midT = (t0 + t1) / 2;
  const bandH = (t1 - t0) * f.h;
  const step = f.w / notches;
  const copies = (s: number): number[] => [s - 1, s, s + 1];

  // The worn face: paint rubbed through to bright steel, ragged at the edges. Half metal, so it reads bright in a dark
  // room as well as catching the light.
  const ws = digitS(worn, notches);
  for (const s of copies(ws)) {
    const [x, y] = f.px(s, midT);
    c.fillStyle = withAlpha(BARE_STEEL, 0.95);
    r.fillStyle = rm(0.3, 0.55);
    for (const ctx of [c, r]) {
      ctx.beginPath();
      ctx.ellipse(x, y, step * 0.4, bandH * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let k = 0; k < 12; k++) {
      const a = rng.range(0, Math.PI * 2);
      const bx = x + Math.cos(a) * step * 0.42;
      const by = y + Math.sin(a) * bandH * 0.42;
      blot(c, bx, by, step * rng.range(0.08, 0.16), bandH * rng.range(0.06, 0.12), BARE_STEEL, 0.75, 0.4);
      blot(r, bx, by, step * rng.range(0.08, 0.16), bandH * rng.range(0.06, 0.12), rm(0.3, 0.55), 0.8, 0.4);
    }
  }

  // Ridges a little worn everywhere; the two either side of the worn digit polished bright.
  for (let k = 0; k < notches; k++) {
    for (const side of [-0.5, 0.5]) {
      const near = k === worn;
      for (const s of copies(digitS(k, notches) + side / notches)) {
        const [x, y] = f.px(s, midT);
        c.fillStyle = withAlpha(BARE_STEEL, near ? 0.85 : 0.14);
        c.fillRect(x - 1.5, y - bandH / 2, 3, bandH);
        r.fillStyle = rm(near ? 0.16 : 0.4, near ? 1 : 0.4);
        r.fillRect(x - 1.5, y - bandH / 2, 3, bandH);
      }
    }
  }

  // Digits: upright when at the front; the text's up runs toward -s (toward the wheel's top).
  c.save();
  c.beginPath();
  c.rect(f.x, f.y, f.w, f.h);
  c.clip();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const size = Math.min(step * 0.72, bandH * 1.2);
  c.font = `bold ${Math.round(size)}px Arial, Helvetica, sans-serif`;
  for (let k = 0; k < notches; k++) {
    for (const s of copies(digitS(k, notches))) {
      const [x, y] = f.px(s, midT);
      c.save();
      c.translate(x, y);
      c.rotate(-Math.PI / 2);
      if (k === worn) {
        // An engraving: dark and matt where the white fill has gone, with a little of the fill left along one edge.
        c.fillStyle = '#26241f';
        c.fillText(String(k % 10), 0, 1);
        c.fillStyle = 'rgba(236,232,220,0.5)';
        c.fillText(String(k % 10), -1.5, 0);
        c.fillStyle = '#26241f';
        c.fillText(String(k % 10), 0.5, 1.5);
        r.save();
        r.setTransform(c.getTransform());
        r.textAlign = 'center';
        r.textBaseline = 'middle';
        r.font = c.font;
        r.fillStyle = rm(0.75, 0);
        r.fillText(String(k % 10), 0, 1);
        r.restore();
      } else {
        c.fillStyle = '#e8e4d8';
        c.fillText(String(k % 10), 0, 1);
      }
      c.restore();
    }
  }
  c.restore();
}

function paintShackle(kit: ExamineKit, atlas: Atlas, f: Region): void {
  const { c, r } = atlas;
  kit.coat(c, f, 'steelScratched', SHACKLE_LEN, 0.022, '#b4babe', 0.85);
  kit.drawPhoto(r, 'steelScratched', 'orm', f, SHACKLE_LEN, 0.022, rm(0.24, 1));
  scratches(c, f, kit.rng, 30, 'rgba(240,244,248,0.8)', f.h * 0.5, 0);
  // The bow's top, worn bright where it hangs in a hasp.
  const bow = (LEG_TOP - LONG_LEG_BOTTOM + (Math.PI * LEG_X) / 2) / SHACKLE_LEN;
  blot(c, f.x + f.w * bow, f.y + f.h * 0.5, f.w * 0.08, f.h * 0.7, '#eef2f4', 0.4, 0.2);
  blot(r, f.x + f.w * bow, f.y + f.h * 0.5, f.w * 0.08, f.h * 0.7, rm(0.12, 1), 0.6, 0.2);
  // The locking notch on the short leg, near its end (a dark band).
  const notchS = 1 - 0.0045 / SHACKLE_LEN;
  c.fillStyle = 'rgba(30,32,34,0.85)';
  c.fillRect(f.x + f.w * notchS - 2, f.y, 3, f.h);
}
