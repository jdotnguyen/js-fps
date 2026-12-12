/**
 * The Operations Lock emergency release capsule (change `examine-objects` D13): a stout steel cylinder in safety yellow,
 * a knurled cap with an arrow that twists about +y, a polished catch button on the front, a red T-handle that slides out
 * of the bottom end, and on its shaft the release key that comes off toward the eye.
 *
 * Wear (D6) sits on the solution, read from the definition: the mark on the body is where the cap's arrow points at the
 * notch the catch requires, with the paint rubbed bare round it by the fingertip that lines them up; the knurl is worn to
 * steel, most on the arrow's side; the catch is polished; the handle's paint is rubbed where it is pulled.
 */
import * as THREE from 'three';
import type { ExamineObjectDef } from '../../../data/types/examine.ts';
import {
  alongFractions, blot, extrude, grain, lathe, merge, partOf, requiredState, rm, roundedBox, scratches, withAlpha,
  type Atlas, type ExamineKit, type ObjectRig, type ProfilePoint, type Region,
} from '../kit.ts';

// Sizes, metres (y up the capsule's axis).
const RB = 0.021;
const RC = 0.0225;
const BODY_TOP = 0.036;
const BODY_BOTTOM = -0.057;
const COLLAR_BOTTOM = -0.065;
const CAP_TOP = 0.064;
const CATCH_Y = 0.012;
const BOSS_FACE = RB + 0.0035;
const BAR_HALF = 0.019;
const BAR_R = 0.0048;
const SHAFT_R = 0.004;
const HANDLE_Y = COLLAR_BOTTOM - BAR_R - 0.0001;
const KNURLS = 60;
/** Radius of the well in the boss the catch button sinks into. */
const WELL_R = 0.0057;

const YELLOW = '#e0b21c';
const STEEL = '#c4c6c4';
const RED = '#b3261e';

/** Atlas s of a world angle (0 at +z, rising toward +x) on a lathe turned half round, so its seam is at the back. */
const sAt = (phi: number): number => (((phi / (Math.PI * 2) + 0.5) % 1) + 1) % 1;

/** A lathe turned half round about +y (seam to the back). */
function latheBack(profile: readonly ProfilePoint[], o: Parameters<typeof lathe>[1]): THREE.BufferGeometry {
  const g = lathe(profile, o.radial !== undefined ? { ...o, radial: (phi, i) => (o.radial as (p: number, i: number) => number)(phi + Math.PI, i) } : o);
  g.rotateY(Math.PI);
  return g;
}

/** Atlas t of height y on a profile that runs down in y. */
function tAtY(profile: readonly ProfilePoint[], y: number): number {
  const t = alongFractions(profile);
  for (let i = 1; i < profile.length; i++) {
    const a = (profile[i - 1] as ProfilePoint)[1];
    const b = (profile[i] as ProfilePoint)[1];
    if ((y <= a && y >= b) && a !== b) return (t[i - 1] as number) + ((t[i] as number) - (t[i - 1] as number)) * ((a - y) / (a - b));
  }
  return y > (profile[0] as ProfilePoint)[1] ? 0 : 1;
}

export function buildReleaseCapsule(kit: ExamineKit, root: THREE.Group, def: ExamineObjectDef): ObjectRig {
  const atlas = kit.atlas(512);
  const reg = {
    body: atlas.region(0, 0, 512, 256),
    capSide: atlas.region(0, 256, 512, 72),
    capTop: atlas.region(0, 328, 184, 184),
    collarSide: atlas.region(184, 328, 328, 28),
    collarBottom: atlas.region(184, 356, 64, 64),
    bossFace: atlas.region(248, 356, 64, 64),
    bossSide: atlas.region(312, 356, 200, 24),
    button: atlas.region(312, 380, 200, 40),
    bar: atlas.region(184, 420, 328, 40),
    shaft: atlas.region(184, 460, 164, 52),
    keyFront: atlas.region(348, 460, 100, 52),
    keyPlain: atlas.region(448, 460, 64, 52),
  };

  const cap = partOf(def, 'cap');
  const notches = cap.notches as number;
  const mark = requiredState(def, 'catch', 'cap');
  if (mark === null) throw new Error('release_capsule: the catch does not require a cap notch');
  // The mark is on the front (angle 0). A twist of n notches turns the cap by n steps about +y (angle rises), so the
  // arrow's rest angle is the mark less `mark` steps.
  const step = (Math.PI * 2) / notches;
  const arrowPhi = -mark * step;

  // Profiles, top first.
  const bodyProfile: ProfilePoint[] = [
    [0.0175, BODY_TOP], [RB - 0.0007, BODY_TOP], [RB - 0.0007, BODY_TOP], [RB, BODY_TOP - 0.0007], [RB, BODY_TOP - 0.0007],
    [RB, -0.042], [RB, -0.042], [RB + 0.0011, -0.0428], [RB + 0.0011, -0.0428], [RB + 0.0011, -0.0472], [RB + 0.0011, -0.0472],
    [RB, -0.048], [RB, -0.048], [RB, BODY_BOTTOM + 0.0005], [RB, BODY_BOTTOM + 0.0005], [RB - 0.0007, BODY_BOTTOM],
  ];
  const capProfile: ProfilePoint[] = [
    [RC - 0.0012, CAP_TOP], [RC - 0.0012, CAP_TOP], [RC - 0.0003, CAP_TOP - 0.0004], [RC, CAP_TOP - 0.0012], [RC, CAP_TOP - 0.0012],
    [RC, 0.0432], [RC, 0.0432], [RC - 0.0009, 0.0424], [RC - 0.0009, 0.0424], [0.0222, 0.0424], [0.0222, 0.0424],
    [0.0222, BODY_TOP + 0.0006], [0.0216, BODY_TOP + 0.0001],
  ];

  paintBody(kit, atlas, reg.body, bodyProfile);
  paintCap(kit, atlas, reg.capSide, reg.capTop, capProfile, arrowPhi);
  paintSteel(kit, atlas, reg.collarSide, 0.135, 0.009, 0.3);
  paintCollarBottom(kit, atlas, reg.collarBottom);
  paintBoss(kit, atlas, reg.bossFace, reg.bossSide);
  paintButton(kit, atlas, reg.button);
  paintBar(kit, atlas, reg.bar);
  paintSteel(kit, atlas, reg.shaft, 0.03, 0.08, 0.22);
  paintKey(kit, atlas, reg.keyFront, reg.keyPlain);

  const paint = kit.material({ atlas, normal: 'paintDark', normalScale: 0.2 });
  const steel = kit.material({ atlas, normal: 'steelScratched', normalScale: 0.9 });

  // Body, collar and the catch's boss.
  root.add(kit.mesh(latheBack(bodyProfile, { segments: 72, region: reg.body }), paint, 'capsule_body'));
  const collar = merge([
    latheBack([[RB - 0.0007, BODY_BOTTOM], [0.0215, BODY_BOTTOM - 0.0005], [0.0215, BODY_BOTTOM - 0.0005], [0.0215, COLLAR_BOTTOM + 0.0008], [0.0215, COLLAR_BOTTOM + 0.0008], [0.0207, COLLAR_BOTTOM]], { segments: 72, region: reg.collarSide }),
    lathe([[0.0207, COLLAR_BOTTOM], [0, COLLAR_BOTTOM]], { segments: 72, region: reg.collarBottom, mode: 'bottom' }),
  ]);
  root.add(kit.mesh(collar, steel, 'capsule_collar'));
  const boss = merge([
    // The well the button sinks into (inward-facing: its profile runs up), then the face round it.
    lathe([[WELL_R, BOSS_FACE - 0.009], [WELL_R, BOSS_FACE - 0.0003], [WELL_R + 0.0003, BOSS_FACE]], { segments: 40, region: reg.bossFace, mode: 'top', planarRadius: 0.0086 }),
    lathe([[WELL_R + 0.0003, BOSS_FACE], [0.0078, BOSS_FACE], [0.0078, BOSS_FACE], [0.0086, BOSS_FACE - 0.0008]], { segments: 40, region: reg.bossFace, mode: 'top', planarRadius: 0.0086 }),
    lathe([[0.0086, BOSS_FACE - 0.0008], [0.0086, BOSS_FACE - 0.0008], [0.0086, 0.012]], { segments: 40, region: reg.bossSide }),
  ]);
  boss.rotateX(Math.PI / 2);
  boss.translate(0, CATCH_Y, 0);
  root.add(kit.mesh(boss, kit.material({ atlas, normal: 'paintDark', normalScale: 0.2 }), 'capsule_boss'));

  const parts: ObjectRig['parts'] = {};

  // Cap: knurled, twists about +y through the axis.
  const capNode = new THREE.Group();
  const knurlBand = new Set([2, 3, 4, 5]);
  const capGeo = merge([
    latheBack(capProfile, {
      segments: KNURLS * 4,
      region: reg.capSide,
      radial: (phi, i) => (knurlBand.has(i) ? 1 - 0.034 * knurl(phi) * (i === 2 || i === 5 ? 0.5 : 1) : 1),
    }),
    lathe([[0, CAP_TOP], [RC - 0.0012, CAP_TOP]], { segments: KNURLS * 4, region: reg.capTop, mode: 'top', planarRadius: RC }),
  ]);
  capNode.add(kit.mesh(capGeo, kit.material({ atlas, normal: 'paintDark', normalScale: 0.2 }), 'cap_shell'));
  root.add(capNode);
  parts.cap = { node: capNode };

  // Catch: a domed steel button standing out of the boss, pressed in along -z.
  const catchNode = new THREE.Group();
  catchNode.position.set(0, CATCH_Y, BOSS_FACE);
  const button = lathe(
    [[0, 0.005], [0.003, 0.0048], [0.0046, 0.0042], [0.0052, 0.0033], [0.0052, 0.0033], [0.0052, -0.003]],
    { segments: 36, region: reg.button },
  );
  button.rotateX(Math.PI / 2);
  catchNode.add(kit.mesh(button, kit.material({ atlas, normal: 'steelBrushed', normalScale: 0.15 }), 'catch_button'));
  root.add(catchNode);
  parts.catch = { node: catchNode };

  // Handle: a red crossbar under the collar on a steel shaft that runs up into the body.
  const handleNode = new THREE.Group();
  handleNode.position.set(0, HANDLE_Y, 0);
  const bar = lathe(
    [[0, BAR_HALF], [BAR_R * 0.7, BAR_HALF], [BAR_R * 0.95, BAR_HALF - 0.0009], [BAR_R, BAR_HALF - 0.002], [BAR_R, -BAR_HALF + 0.002], [BAR_R * 0.95, -BAR_HALF + 0.0009], [BAR_R * 0.7, -BAR_HALF], [0, -BAR_HALF]],
    { segments: 28, region: reg.bar },
  );
  bar.rotateZ(-Math.PI / 2);
  const shaft = lathe([[SHAFT_R * 0.8, 0.075], [SHAFT_R, 0.0745], [SHAFT_R, 0.0745], [SHAFT_R, 0]], { segments: 28, region: reg.shaft });
  const handleMat = kit.material({ atlas, normal: 'paintDark', normalScale: 0.2 });
  handleNode.add(kit.mesh(bar, handleMat, 'handle_bar'));
  handleNode.add(kit.mesh(shaft, handleMat, 'handle_shaft'));
  root.add(handleNode);
  // It slides out of the bottom end (the definition's axis is -y).
  parts.handle = { node: handleNode };

  // Release key: a red grip and a triangular steel drive, clipped to the shaft's front; comes off toward the eye.
  const keyNode = new THREE.Group();
  keyNode.position.set(0, 0.03, SHAFT_R + 0.0027);
  const grip = roundedBox(0.012, 0.018, 0.0055, 0.0018, 2, { pz: reg.keyFront }, reg.keyPlain);
  grip.translate(0, -0.0075, 0);
  const tri = new THREE.Shape();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * 0.0026;
    const y = Math.sin(a) * 0.0026;
    if (k === 0) tri.moveTo(x, y);
    else tri.lineTo(x, y);
  }
  tri.closePath();
  const drive = extrude(tri, 0.014, 0.0002, reg.shaft, [-0.003, -0.003, 0.003, 0.003], 1);
  drive.rotateX(-Math.PI / 2);
  drive.translate(0, 0.0015, 0);
  keyNode.add(kit.mesh(grip, kit.material({ atlas, normal: 'rubber', normalScale: 0.3 }), 'release_grip'));
  keyNode.add(kit.mesh(drive, kit.material({ atlas, normal: 'steelScratched', normalScale: 0.6 }), 'release_drive'));
  handleNode.add(keyNode);
  parts.release = { node: keyNode };

  return { parts, notices: { cap_wear: new THREE.Vector3(0, CAP_TOP, 0) } };
}

/** Straight knurl: 1 in a groove, 0 on a ridge (a V wave, four lathe segments per ridge). */
function knurl(phi: number): number {
  const f = (((phi * KNURLS) / (Math.PI * 2)) % 1 + 1) % 1;
  return 1 - Math.abs(f - 0.5) * 2;
}

function paintBody(kit: ExamineKit, atlas: Atlas, f: Region, profile: readonly ProfilePoint[]): void {
  const { c, r } = atlas;
  const rng = kit.rng;
  const circ = Math.PI * 2 * RB;
  const len = BODY_TOP - BODY_BOTTOM;
  const yPx = (y: number): number => f.y + tAtY(profile, y) * f.h;
  const sPx = (phi: number): number => f.x + sAt(phi) * f.w;
  const mmS = f.w / (circ * 1000);

  // Bare steel under everything, then paint in a scratch canvas, then holes rubbed through the paint.
  kit.coat(c, f, 'steelScratched', circ, len, STEEL, 0.7);
  kit.drawPhoto(r, 'steelScratched', 'orm', f, circ, len, rm(0.3, 1));
  const paint = kit.scratch(f.w, f.h);
  const p = paint.ctx;
  const local = { x: 0, y: 0, w: f.w, h: f.h };
  kit.coat(p, local, 'paintDark', circ, len, YELLOW, 0.2);
  // Grime low on the body and in the ribs.
  for (let k = 0; k < 18; k++) blot(p, rng.next() * f.w, f.h * rng.range(0.55, 1), f.w * rng.range(0.03, 0.1), f.h * rng.range(0.04, 0.12), '#3a2c08', 0.14, 0);
  // Hazard stripes between the rib and the collar.
  const y0 = tAtY(profile, -0.0482) * f.h;
  const y1 = tAtY(profile, BODY_BOTTOM + 0.0008) * f.h;
  p.save();
  p.beginPath();
  p.rect(0, y0, f.w, y1 - y0);
  p.clip();
  p.fillStyle = '#16140f';
  const pitch = 7 * mmS;
  for (let x = -f.w * 0.1; x < f.w * 1.1; x += pitch * 2) {
    p.beginPath();
    p.moveTo(x, y1);
    p.lineTo(x + pitch, y1);
    p.lineTo(x + pitch + (y1 - y0), y0);
    p.lineTo(x + (y1 - y0), y0);
    p.closePath();
    p.fill();
  }
  p.restore();
  // Stencilled legend on the back.
  p.save();
  p.fillStyle = 'rgba(22,20,15,0.9)';
  p.textAlign = 'center';
  p.textBaseline = 'middle';
  // The back is on the seam (s 0 and 1): draw it at both ends.
  for (const back of [0, f.w]) {
    p.font = `bold ${Math.round(5.2 * mmS)}px Arial, Helvetica, sans-serif`;
    p.fillText('OPS LOCK', back, yPx(0.006) - f.y);
    p.font = `bold ${Math.round(3.2 * mmS)}px Arial, Helvetica, sans-serif`;
    p.fillText('EMERGENCY RELEASE', back, yPx(-0.004) - f.y);
    p.font = `${Math.round(2.4 * mmS)}px Arial, Helvetica, sans-serif`;
    p.fillText('AUTHORISED CREW ONLY', back, yPx(-0.012) - f.y);
  }
  p.restore();

  // Rubbed through: the fingertip patch round the mark under the cap, the thumb round the catch, the edges of the rib.
  p.globalCompositeOperation = 'destination-out';
  const front = sPx(0) - f.x;
  const markY = yPx(BODY_TOP - 0.0045) - f.y;
  for (let k = 0; k < 16; k++) blot(p, front + rng.range(-3, 3) * mmS, markY + rng.range(-2, 2.5) * mmS, rng.range(2.5, 4.5) * mmS, rng.range(2, 3.5) * mmS, '#000000', 0.55, 0.3);
  const catchY = yPx(CATCH_Y) - f.y;
  for (let k = 0; k < 14; k++) {
    const a = rng.range(0, Math.PI * 2);
    blot(p, front + Math.cos(a) * 10 * mmS, catchY + Math.sin(a) * 9 * mmS, rng.range(2, 4) * mmS, rng.range(1.5, 3) * mmS, '#000000', 0.35, 0.2);
  }
  for (const y of [-0.0428, -0.0472]) {
    const ry = yPx(y) - f.y;
    for (let x = 0; x < f.w; x += rng.range(3, 9)) blot(p, x, ry, rng.range(1.5, 4), rng.range(0.6, 1.5), '#000000', rng.range(0.2, 0.7), 0.3);
  }
  // Chips here and there.
  for (let k = 0; k < 40; k++) blot(p, rng.next() * f.w, rng.next() * f.h, rng.range(0.6, 2), rng.range(0.5, 1.6), '#000000', rng.range(0.5, 0.9), 0.6);
  p.globalCompositeOperation = 'source-over';
  c.drawImage(paint.canvas, f.x, f.y);

  // Roughness: paint where the paint is (its alpha), polished steel where rubbed.
  const pr = kit.scratch(f.w, f.h);
  pr.ctx.drawImage(paint.canvas, 0, 0);
  pr.ctx.globalCompositeOperation = 'source-in';
  pr.ctx.fillStyle = rm(0.58, 0);
  pr.ctx.fillRect(0, 0, f.w, f.h);
  r.fillStyle = rm(0.3, 0.55);
  r.fillRect(f.x, f.y, f.w, f.h);
  r.drawImage(pr.canvas, f.x, f.y);
  pr.free();
  paint.free();

  // The mark: an engraved line and a small arrowhead, black, on the bare patch.
  c.fillStyle = '#121212';
  const mx = sPx(0);
  const mTop = yPx(BODY_TOP - 0.001);
  const mBottom = yPx(BODY_TOP - 0.0075);
  c.fillRect(mx - 0.6 * mmS, mTop, 1.2 * mmS, mBottom - mTop);
  c.beginPath();
  c.moveTo(mx, mTop - 0.2 * mmS);
  c.lineTo(mx - 1.8 * mmS, mTop + 2.6 * mmS);
  c.lineTo(mx + 1.8 * mmS, mTop + 2.6 * mmS);
  c.closePath();
  c.fill();
  r.fillStyle = rm(0.7, 0);
  r.fillRect(mx - 0.6 * mmS, mTop, 1.2 * mmS, mBottom - mTop);
  scratches(c, f, rng, 40, 'rgba(230,232,230,0.7)', 6 * mmS);
}

function paintCap(kit: ExamineKit, atlas: Atlas, side: Region, top: Region, profile: readonly ProfilePoint[], arrowPhi: number): void {
  const { c, r } = atlas;
  const rng = kit.rng;
  const circ = Math.PI * 2 * RC;
  const t = alongFractions(profile);
  const knurlTop = side.y + (t[2] as number) * side.h;
  const knurlBottom = side.y + (t[5] as number) * side.h;
  const mm = side.w / (circ * 1000);

  // Side: yellow paint; on the knurl every ridge rubbed to steel, more toward the arrow's side.
  kit.coat(c, side, 'paintDark', circ, 0.03, YELLOW, 0.2);
  r.fillStyle = rm(0.6, 0);
  r.fillRect(side.x, side.y, side.w, side.h);
  for (let k = 0; k < KNURLS; k++) {
    // Ridges sit at whole knurl steps of world angle, so (the atlas s being the angle plus a half turn) at s = k / KNURLS.
    const s = k / KNURLS;
    const phi = (s - 0.5) * Math.PI * 2;
    const near = Math.cos(phi - arrowPhi);
    const wear = 0.55 + 0.45 * Math.max(0, near) ** 2;
    const x = side.x + s * side.w;
    c.fillStyle = withAlpha(STEEL, wear);
    const half = 1.6 + 1.6 * Math.max(0, near) ** 2;
    c.fillRect(x - half, knurlTop, half * 2, knurlBottom - knurlTop);
    r.fillStyle = rm(0.3, 0.6, wear);
    r.fillRect(x - half, knurlTop, half * 2, knurlBottom - knurlTop);
  }
  // The skirt's line under the arrow.
  const ax = side.x + sAt(arrowPhi) * side.w;
  c.fillStyle = '#121212';
  c.fillRect(ax - 0.6 * mm, knurlBottom + 1, 1.2 * mm, side.y + side.h - knurlBottom - 2);
  grain(c, side, rng, 5);

  // Top: paint, a black arrow toward arrowPhi, paint rubbed off round its tip and along its side.
  kit.coat(c, top, 'paintDark', RC * 2, RC * 2, YELLOW, 0.2, [0.1, 0.1]);
  r.fillStyle = rm(0.6, 0);
  r.fillRect(top.x, top.y, top.w, top.h);
  const cx = top.x + top.w / 2;
  const cy = top.y + top.h / 2;
  const pxR = top.w / 2;
  // In the top projection +x is right and +z is down the region.
  const dir = (a: number, d: number): [number, number] => [cx + Math.sin(a) * d * pxR, cy + Math.cos(a) * d * pxR];
  const [tx, ty] = dir(arrowPhi, 0.78);
  for (let k = 0; k < 12; k++) {
    const [bx, by] = dir(arrowPhi + rng.range(-0.25, 0.25), rng.range(0.55, 0.95));
    blot(c, bx, by, pxR * rng.range(0.08, 0.16), pxR * rng.range(0.08, 0.14), STEEL, 0.55, 0.3);
    blot(r, bx, by, pxR * rng.range(0.08, 0.16), pxR * rng.range(0.08, 0.14), rm(0.28, 0.55), 0.7, 0.3);
  }
  // Rim of the top: rubbed all round.
  c.save();
  c.strokeStyle = withAlpha(STEEL, 0.55);
  c.lineWidth = pxR * 0.06;
  c.beginPath();
  c.arc(cx, cy, pxR * 0.95, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  // The arrow.
  const [bx, by] = dir(arrowPhi, 0.05);
  const perp = arrowPhi + Math.PI / 2;
  const w = pxR * 0.08;
  const head = pxR * 0.2;
  const [hx, hy] = dir(arrowPhi, 0.78 - 0.2);
  c.fillStyle = '#111111';
  c.beginPath();
  c.moveTo(bx + Math.sin(perp) * w, by + Math.cos(perp) * w);
  c.lineTo(hx + Math.sin(perp) * w, hy + Math.cos(perp) * w);
  c.lineTo(hx + Math.sin(perp) * head, hy + Math.cos(perp) * head);
  c.lineTo(tx, ty);
  c.lineTo(hx - Math.sin(perp) * head, hy - Math.cos(perp) * head);
  c.lineTo(hx - Math.sin(perp) * w, hy - Math.cos(perp) * w);
  c.lineTo(bx - Math.sin(perp) * w, by - Math.cos(perp) * w);
  c.closePath();
  c.fill();
  // A centre rivet.
  c.fillStyle = '#9a9c9a';
  c.beginPath();
  c.arc(cx, cy, pxR * 0.09, 0, Math.PI * 2);
  c.fill();
  r.fillStyle = rm(0.3, 1);
  r.beginPath();
  r.arc(cx, cy, pxR * 0.09, 0, Math.PI * 2);
  r.fill();
  scratches(c, top, rng, 14, 'rgba(230,232,230,0.6)', pxR * 0.25);
  grain(c, top, rng, 5);
}

function paintSteel(kit: ExamineKit, atlas: Atlas, f: Region, mw: number, mh: number, rough: number): void {
  kit.coat(atlas.c, f, 'steelScratched', mw, mh, STEEL, 0.7);
  kit.drawPhoto(atlas.r, 'steelScratched', 'orm', f, mw, mh, rm(rough, 1));
  atlas.r.fillStyle = rm(rough, 1, 0.5);
  atlas.r.fillRect(f.x, f.y, f.w, f.h);
  scratches(atlas.c, f, kit.rng, 12, 'rgba(235,238,240,0.6)', f.w * 0.1);
}

function paintCollarBottom(kit: ExamineKit, atlas: Atlas, f: Region): void {
  paintSteel(kit, atlas, f, 0.043, 0.043, 0.35);
  const cx = f.x + f.w / 2;
  const cy = f.y + f.h / 2;
  const px = f.w / 0.0414;
  atlas.c.fillStyle = '#0a0a0a';
  atlas.c.beginPath();
  atlas.c.arc(cx, cy, (SHAFT_R + 0.0006) * px, 0, Math.PI * 2);
  atlas.c.fill();
  atlas.c.strokeStyle = 'rgba(20,20,20,0.6)';
  atlas.c.lineWidth = 1;
  atlas.c.beginPath();
  atlas.c.moveTo(f.x + 2, cy);
  atlas.c.lineTo(f.x + f.w - 2, cy);
  atlas.c.stroke();
}

function paintBoss(kit: ExamineKit, atlas: Atlas, face: Region, side: Region): void {
  const { c, r } = atlas;
  for (const f of [face, side]) {
    kit.coat(c, f, 'paintDark', 0.02, 0.02, YELLOW, 0.2, [0.2, 0.1]);
    r.fillStyle = rm(0.6, 0);
    r.fillRect(f.x, f.y, f.w, f.h);
  }
  // Face: the button's dark well, and paint rubbed bare in a ring round it by the thumb.
  const cx = face.x + face.w / 2;
  const cy = face.y + face.h / 2;
  const px = face.w / 0.0172;
  c.fillStyle = withAlpha(STEEL, 0.8);
  r.fillStyle = rm(0.3, 0.55, 0.8);
  for (const ctx of [c, r]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 0.0076 * px, 0, Math.PI * 2);
    ctx.fill();
  }
  c.fillStyle = '#0b0b0b';
  c.beginPath();
  c.arc(cx, cy, 0.0059 * px, 0, Math.PI * 2);
  c.fill();
  // Side: edge worn.
  c.fillStyle = withAlpha(STEEL, 0.5);
  c.fillRect(side.x, side.y, side.w, side.h * 0.3);
}

function paintButton(kit: ExamineKit, atlas: Atlas, f: Region): void {
  const { c, r } = atlas;
  kit.coat(c, f, 'steelBrushed', 0.033, 0.012, STEEL, 0.6);
  c.fillStyle = 'rgba(235,238,240,0.35)';
  c.fillRect(f.x, f.y, f.w, f.h);
  // Polished almost to a mirror on the dome; the sides duller.
  r.fillStyle = rm(0.08, 1);
  r.fillRect(f.x, f.y, f.w, f.h * 0.55);
  r.fillStyle = rm(0.3, 1);
  r.fillRect(f.x, f.y + f.h * 0.55, f.w, f.h * 0.45);
}

function paintBar(kit: ExamineKit, atlas: Atlas, f: Region): void {
  const { c, r } = atlas;
  const rng = kit.rng;
  kit.coat(c, f, 'steelBrushed', 0.026, 0.04, '#8e9194', 0.7);
  kit.drawPhoto(r, 'steelBrushed', 'orm', f, 0.026, 0.04, rm(0.3, 1));
  const p = kit.scratch(f.w, f.h);
  p.ctx.fillStyle = RED;
  p.ctx.fillRect(0, 0, f.w, f.h);
  grain(p.ctx, { x: 0, y: 0, w: f.w, h: f.h }, rng, 8);
  // Rubbed where two fingers hook the bar: under it (the side toward -y), either side of the middle.
  p.ctx.globalCompositeOperation = 'destination-out';
  // The bar's lathe s=0 faces +z; after turning onto +x, the underside (-y) is at s = 0.25.
  for (const t of [0.32, 0.68]) for (let k = 0; k < 8; k++) blot(p.ctx, f.w * (0.25 + rng.range(-0.1, 0.1)), f.h * (t + rng.range(-0.06, 0.06)), f.w * 0.05, f.h * 0.07, '#000', 0.35, 0.2);
  for (let k = 0; k < 14; k++) blot(p.ctx, rng.next() * f.w, rng.next() * f.h, 1.5, 1.2, '#000', 0.6, 0.6);
  p.ctx.globalCompositeOperation = 'source-over';
  c.drawImage(p.canvas, f.x, f.y);
  const q = kit.scratch(f.w, f.h);
  q.ctx.drawImage(p.canvas, 0, 0);
  q.ctx.globalCompositeOperation = 'source-in';
  q.ctx.fillStyle = rm(0.5, 0);
  q.ctx.fillRect(0, 0, f.w, f.h);
  r.drawImage(q.canvas, f.x, f.y);
  q.free();
  p.free();
}

function paintKey(kit: ExamineKit, atlas: Atlas, front: Region, plain: Region): void {
  const { c, r } = atlas;
  for (const f of [front, plain]) {
    c.fillStyle = '#a3221b';
    c.fillRect(f.x, f.y, f.w, f.h);
    grain(c, f, kit.rng, 6);
    r.fillStyle = rm(0.62, 0);
    r.fillRect(f.x, f.y, f.w, f.h);
  }
  c.save();
  c.fillStyle = '#f2ede4';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.translate(front.x + front.w / 2, front.y + front.h * 0.62);
  c.font = `bold ${Math.round(front.h * 0.36)}px Arial, Helvetica, sans-serif`;
  c.fillText('OPS', 0, 0);
  c.restore();
}
