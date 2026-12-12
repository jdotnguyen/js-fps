/**
 * Danny Novak's lanyard ID holder (change `examine-objects` D13): a hard smoke-grey plastic case with his station card
 * behind a clear window on the front (+z); on the back a plate held shut by a press-stud, hinged on the edge that is the
 * player's right once the holder is turned over (object -x), and behind it, in a shallow pocket, a small locker key.
 *
 * Wear (D6): the plastic round the stud is rubbed glossy and pale by a thumb, the stud's dark finish is worn to bright
 * steel in the middle, and the plate's free edge is nicked by fingernails, so the back says "press here, open here".
 */
import * as THREE from 'three';
import type { ExamineObjectDef } from '../../../data/types/examine.ts';
import {
  blot, extrude, grain, lathe, merge, partOf, rm, roundedRect, scratches, withAlpha,
  type Atlas, type ExamineKit, type ObjectRig, type ProfilePoint, type Region,
} from '../kit.ts';

// Sizes, metres. The card face is toward +z.
const W = 0.092;
const H = 0.062;
const T = 0.0082;
const CORNER = 0.006;
const WALL = 0.002;
const BEZEL_FRONT = T / 2 + 0.0002;
const WINDOW_Z = T / 2 - 0.0008;
const CARD_Z = T / 2 - 0.0016;
const TRAY_FRONT = 0.0018;
const TRAY_BACK = 0.001;
const PLATE_IN = -0.0022;
const PLATE_OUT = -0.0036;
const PLATE_W = W - 2 * WALL - 0.0006;
const PLATE_H = H - 2 * WALL - 0.0006;
const HINGE_X = -PLATE_W / 2 + 0.0012;
const STUD_FROM_EDGE = 0.009;
const STUD_R = 0.0045;
const KEY_T = 0.0018;

const SHELL = '#3a3e43';
const SHELL_WORN = '#8d939a';

export function buildIdHolder(kit: ExamineKit, root: THREE.Group, def: ExamineObjectDef): ObjectRig {
  const atlas = kit.atlas(512);
  const reg = {
    bezel: atlas.region(0, 0, 256, 172),
    plateBack: atlas.region(0, 172, 512, 340),
    plateInner: atlas.region(256, 0, 128, 86),
    tray: atlas.region(384, 0, 128, 86),
    wallsTB: atlas.region(256, 86, 64, 86),
    wallsLR: atlas.region(320, 86, 64, 86),
    key: atlas.region(384, 86, 128, 64),
    stud: atlas.region(384, 150, 128, 22),
  };
  const studTravel = partOf(def, 'stud').travel ?? 0.002;

  paintPlastic(kit, atlas, [reg.bezel, reg.plateInner, reg.tray, reg.wallsTB, reg.wallsLR]);
  paintBezel(kit, atlas, reg.bezel);
  paintTray(atlas, reg.tray);
  const studLocal = new THREE.Vector2(PLATE_W / 2 - STUD_FROM_EDGE, 0);
  paintPlateBack(kit, atlas, reg.plateBack, studLocal);
  paintKey(kit, atlas, reg.key);
  paintStud(kit, atlas, reg.stud);

  const plastic = kit.material({ atlas });

  // Shell: the side walls, and the front bezel standing a little proud round the window.
  const wallShape = new THREE.Shape();
  roundedRect(wallShape, W, H, CORNER);
  const wallHole = new THREE.Path();
  roundedRect(wallHole, W - 2 * WALL, H - 2 * WALL, CORNER - WALL);
  wallShape.holes.push(wallHole);
  const walls = new THREE.ExtrudeGeometry(wallShape, { depth: T - 0.001, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 2, curveSegments: 10 });
  walls.translate(0, 0, -T / 2 + 0.0005);
  shellUvs(walls, reg);
  const bezelShape = new THREE.Shape();
  roundedRect(bezelShape, W, H, CORNER);
  const windowHole = new THREE.Path();
  roundedRect(windowHole, 0.084, 0.054, 0.003, 0, -0.0005);
  bezelShape.holes.push(windowHole);
  const bezel = extrude(bezelShape, 0.0012, 0.0004, reg.bezel, [-W / 2, -H / 2, W / 2, H / 2], 10);
  bezel.translate(0, 0, BEZEL_FRONT - 0.0012);
  root.add(kit.mesh(merge([walls, bezel]), plastic, 'holder_shell'));

  // The card and the clear window over it.
  const card = new THREE.PlaneGeometry(0.0856, 0.054);
  card.translate(0, -0.0005, CARD_Z);
  const cardTex = kit.canvasTexture(drawCard(kit), true);
  root.add(kit.mesh(card, kit.track(new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.55, metalness: 0 })), 'holder_card'));
  const glass = new THREE.PlaneGeometry(0.0848, 0.0548);
  glass.translate(0, -0.0005, WINDOW_Z);
  const glassMat = kit.track(new THREE.MeshStandardMaterial({ color: 0xd8e2e8, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false }));
  const glassMesh = kit.mesh(glass, glassMat, 'holder_window');
  glassMesh.renderOrder = 1;
  root.add(glassMesh);

  // The tray behind the card: the pocket's floor, seen when the back is open.
  const trayShape = new THREE.Shape();
  roundedRect(trayShape, W - 2 * WALL, H - 2 * WALL, CORNER - WALL);
  const tray = extrude(trayShape, TRAY_FRONT - TRAY_BACK, 0, reg.tray, [-(W - 2 * WALL) / 2, -(H - 2 * WALL) / 2, (W - 2 * WALL) / 2, (H - 2 * WALL) / 2], 8);
  tray.translate(0, 0, TRAY_BACK);
  root.add(kit.mesh(tray, plastic, 'holder_tray'));

  // Hinge knuckles on the shell (top and bottom); the plate carries the middle one.
  const knuckle = (y0: number, y1: number): THREE.BufferGeometry => {
    const g = lathe([[0.0013, y1], [0.0013, y1], [0.0013, y0]], { segments: 14, region: reg.wallsLR });
    return g;
  };
  const shellKnuckles = merge([knuckle(PLATE_H / 2 - 0.012, PLATE_H / 2 - 0.001), knuckle(-PLATE_H / 2 + 0.001, -PLATE_H / 2 + 0.012)]);
  shellKnuckles.translate(HINGE_X, 0, (PLATE_IN + PLATE_OUT) / 2);
  root.add(kit.mesh(shellKnuckles, plastic, 'holder_knuckles'));

  const parts: ObjectRig['parts'] = {};

  // Back plate: the node sits on the hinge line; the plate runs toward +x from it.
  const back = new THREE.Group();
  back.position.set(HINGE_X, 0, (PLATE_IN + PLATE_OUT) / 2);
  const plateShape = new THREE.Shape();
  roundedRect(plateShape, PLATE_W, PLATE_H, CORNER - WALL - 0.0003);
  const plate = extrude(plateShape, PLATE_IN - PLATE_OUT, 0.0003, reg.plateBack, [-PLATE_W / 2, -PLATE_H / 2, PLATE_W / 2, PLATE_H / 2], 10);
  // Seen from the back the planar map would show mirrored: flip x on the back-facing half (the map is drawn as seen from
  // behind), and send the inside face to its own region.
  plateFaces(plate, reg.plateBack, reg.plateInner, PLATE_IN - PLATE_OUT);
  plate.translate(-HINGE_X, 0, PLATE_OUT - (PLATE_IN + PLATE_OUT) / 2);
  const plateMat = kit.material({ atlas });
  back.add(kit.mesh(plate, plateMat, 'back_plate'));
  const midKnuckle = knuckle(-0.0105, 0.0105);
  back.add(kit.mesh(midKnuckle, plateMat, 'back_knuckle'));
  root.add(back);
  parts.back = { node: back };

  // Stud: a domed snap cap on the plate's back near its free edge, pressed in along +z; a steel washer round it.
  const stud = new THREE.Group();
  stud.position.set(studLocal.x - HINGE_X, studLocal.y, PLATE_OUT - (PLATE_IN + PLATE_OUT) / 2);
  const capProfile: ProfilePoint[] = [[0, studTravel + 0.0003], [STUD_R * 0.55, studTravel + 0.0001], [STUD_R * 0.85, studTravel * 0.7], [STUD_R, studTravel * 0.25], [STUD_R, studTravel * 0.25], [STUD_R, -0.0008]];
  const cap = lathe(capProfile, { segments: 32, region: reg.stud });
  cap.rotateX(-Math.PI / 2);
  stud.add(kit.mesh(cap, kit.material({ atlas, normal: 'aluminiumScratched', normalScale: 0.15 }), 'stud_cap'));
  back.add(stud);
  parts.stud = { node: stud };
  const washer = lathe([[STUD_R + 0.0002, 0.0003], [STUD_R + 0.0016, 0.0002], [STUD_R + 0.0019, 0]], { segments: 32, region: reg.stud });
  washer.rotateX(-Math.PI / 2);
  washer.translate(stud.position.x, stud.position.y, stud.position.z);
  back.add(kit.mesh(washer, kit.material({ atlas, normal: 'aluminiumScratched', normalScale: 0.15 }), 'stud_washer'));

  // Key: lies in the pocket on the tray; comes out of the open back toward the eye.
  const key = new THREE.Group();
  key.position.set(0.004, -0.006, TRAY_BACK - KEY_T);
  key.rotation.z = 0.12;
  key.add(kit.mesh(extrude(keyShape(), KEY_T, 0.0003, reg.key, KEY_BOUNDS, 12), kit.material({ atlas, normal: 'steelBrushed', normalScale: 0.2 }), 'key_body'));
  root.add(key);
  parts.key = { node: key };

  return { parts };
}

const KEY_BOUNDS = [-0.024, -0.010, 0.028, 0.010] as const;

/** A small locker key in its own xy plane: round bow with a ring hole on the left, cut blade to the right. */
function keyShape(): THREE.Shape {
  const s = new THREE.Shape();
  const bowC = new THREE.Vector2(-0.0145, 0);
  const bowR = 0.0095;
  const a = Math.asin(0.0035 / bowR);
  s.moveTo(bowC.x + Math.cos(a) * bowR, 0.0035);
  s.lineTo(0.024, 0.0035);
  s.lineTo(0.027, 0.0006);
  s.lineTo(0.027, -0.0016);
  const cuts: [number, number][] = [[0.0252, -0.004], [0.0226, -0.0056], [0.0199, -0.0041], [0.0173, -0.0061], [0.0148, -0.0042], [0.0122, -0.0053], [0.0097, -0.0041], [0.0071, -0.0059], [0.0046, -0.0041], [0.002, -0.0035]];
  for (const [x, y] of cuts) s.lineTo(x, y);
  s.lineTo(bowC.x + Math.cos(a) * bowR, -0.0035);
  s.absarc(bowC.x, bowC.y, bowR, -a, -Math.PI * 2 + a, true);
  const hole = new THREE.Path();
  hole.absarc(bowC.x - 0.004, 0, 0.0024, 0, Math.PI * 2, false);
  s.holes.push(hole);
  return s;
}

/**
 * UVs for the shell's side walls: faces looking along z (the thin front and back rims) map onto the bezel region by x, y;
 * walls facing up or down map onto one region and walls facing left or right onto another, by their length and depth.
 */
function shellUvs(g: THREE.BufferGeometry, reg: { bezel: Region; wallsTB: Region; wallsLR: Region }): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv0 = new Float32Array(pos.count * 2);
  const uv1 = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    const nz = Math.abs(nrm.getZ(i));
    let uv: [number, number];
    if (nz >= nx && nz >= ny) {
      uv0[i * 2] = x;
      uv0[i * 2 + 1] = y;
      uv = reg.bezel.uv(x / W + 0.5, 0.5 - y / H);
    } else if (ny >= nx) {
      uv0[i * 2] = x;
      uv0[i * 2 + 1] = z;
      uv = reg.wallsTB.uv(x / W + 0.5, z / T + 0.5);
    } else {
      uv0[i * 2] = y;
      uv0[i * 2 + 1] = z;
      uv = reg.wallsLR.uv(y / H + 0.5, z / T + 0.5);
    }
    uv1[i * 2] = uv[0];
    uv1[i * 2 + 1] = uv[1];
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv0, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
}

/** The plate's outer face (z near 0 of its extrusion) maps onto `outer` as seen from behind; the rest onto `inner`. */
function plateFaces(g: THREE.BufferGeometry, outer: Region, inner: Region, depth: number): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv1 = g.getAttribute('uv1') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const s = -x / PLATE_W + 0.5;
    const t = 0.5 - y / PLATE_H;
    const outward = nrm.getZ(i) < -0.5 || (pos.getZ(i) < depth * 0.5 && Math.abs(nrm.getZ(i)) < 0.5);
    const [u, v] = (outward ? outer : inner).uv(s, t);
    uv1.setXY(i, u, v);
  }
  uv1.needsUpdate = true;
}

function paintPlastic(kit: ExamineKit, atlas: Atlas, regions: Region[]): void {
  for (const f of regions) {
    kit.coat(atlas.c, f, 'rubber', 0.1, 0.1 * (f.h / f.w), SHELL, 0.12);
    grain(atlas.c, f, kit.rng, 4);
    atlas.r.fillStyle = rm(0.5, 0);
    atlas.r.fillRect(f.x, f.y, f.w, f.h);
  }
}

function paintBezel(kit: ExamineKit, atlas: Atlas, f: Region): void {
  const rng = kit.rng;
  // Corners scuffed pale and matt; a few scratches.
  const corners: [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1]];
  for (const [s, t] of corners) {
    const [x, y] = f.px(s, t);
    blot(atlas.c, x, y, f.w * 0.07, f.h * 0.1, SHELL_WORN, 0.4, 0.1);
    blot(atlas.r, x, y, f.w * 0.07, f.h * 0.1, rm(0.75, 0), 0.6, 0.1);
  }
  scratches(atlas.c, f, rng, 18, 'rgba(160,166,172,0.8)', f.w * 0.06);
  // A moulded "SEC" tab at the bottom right of the frame.
  atlas.c.save();
  atlas.c.fillStyle = 'rgba(20,22,24,0.6)';
  atlas.c.font = `bold ${Math.round(f.h * 0.035)}px Arial, Helvetica, sans-serif`;
  atlas.c.textAlign = 'right';
  atlas.c.fillText('SEC', f.x + f.w * 0.955, f.y + f.h * 0.985);
  atlas.c.restore();
}

function paintTray(atlas: Atlas, f: Region): void {
  // The pocket floor: darker, with the key's dust shadow.
  atlas.c.fillStyle = 'rgba(12,13,15,0.55)';
  atlas.c.fillRect(f.x, f.y, f.w, f.h);
  blot(atlas.c, f.x + f.w * 0.54, f.y + f.h * 0.6, f.w * 0.3, f.h * 0.14, '#000000', 0.35, 0.3);
}

function paintPlateBack(kit: ExamineKit, atlas: Atlas, f: Region, stud: THREE.Vector2): void {
  const { c, r } = atlas;
  const rng = kit.rng;
  kit.coat(c, f, 'rubber', PLATE_W, PLATE_H, SHELL, 0.12, [0.05, 0.02]);
  grain(c, f, rng, 4);
  r.fillStyle = rm(0.55, 0);
  r.fillRect(f.x, f.y, f.w, f.h);
  const mmX = f.w / (PLATE_W * 1000);
  // As seen from behind: object +x is on the left of the region.
  const at = (x: number, y: number): [number, number] => f.px(-x / PLATE_W + 0.5, 0.5 - y / PLATE_H);

  // Moulded text.
  c.save();
  c.fillStyle = 'rgba(14,15,17,0.9)';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const [tx, ty] = at(-0.006, 0.019);
  c.font = `bold ${Math.round(3 * mmX)}px Arial, Helvetica, sans-serif`;
  c.fillText('PROPERTY OF THALASSA STATION', tx, ty);
  c.font = `${Math.round(2.3 * mmX)}px Arial, Helvetica, sans-serif`;
  c.fillText('IF FOUND RETURN TO SECURITY  ·  DECK 2', tx, ty + 4.2 * mmX);
  const [nx, ny] = at(-0.006, -0.019);
  c.fillText('NOT TRANSFERABLE', nx, ny);
  c.restore();
  // Highlight edge for the moulded text (light from above).
  c.save();
  c.fillStyle = 'rgba(130,136,144,0.4)';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `bold ${Math.round(3 * mmX)}px Arial, Helvetica, sans-serif`;
  c.fillText('PROPERTY OF THALASSA STATION', tx, ty + 0.35 * mmX);
  c.restore();

  // Thumb wear round the stud: paler, glossy plastic in a soft oval, heaviest on the side toward the free edge.
  const [sx, sy] = at(stud.x, stud.y);
  for (let k = 0; k < 10; k++) {
    const dx = rng.range(-6, 2) * mmX;
    const dy = rng.range(-5, 5) * mmX;
    blot(c, sx + dx, sy + dy, rng.range(9, 14) * mmX, rng.range(10, 15) * mmX, SHELL_WORN, 0.22, 0.25);
    blot(r, sx + dx, sy + dy, rng.range(9, 14) * mmX, rng.range(10, 15) * mmX, rm(0.12, 0), 0.45, 0.25);
  }
  // A worn ring where the stud's washer has rubbed.
  c.strokeStyle = withAlpha('#b0b6bc', 0.35);
  c.lineWidth = 1.2 * mmX;
  c.beginPath();
  c.arc(sx, sy, (STUD_R + 0.0026) * 1000 * mmX, 0, Math.PI * 2);
  c.stroke();
  // Fingernail nicks along the free edge, near the stud (short pale scratches across the edge).
  const [ex] = at(PLATE_W / 2, 0);
  for (let k = 0; k < 22; k++) {
    const y = sy + rng.range(-12, 12) * mmX;
    const len = rng.range(1.5, 4) * mmX;
    c.strokeStyle = withAlpha('#c3c8cc', rng.range(0.35, 0.75));
    c.lineWidth = rng.range(0.6, 1.3);
    c.beginPath();
    c.moveTo(ex, y);
    c.lineTo(ex + len, y + rng.range(-0.8, 0.8) * mmX);
    c.stroke();
  }
  scratches(c, f, rng, 30, 'rgba(150,156,162,0.6)', 8 * mmX);
}

function paintStud(kit: ExamineKit, atlas: Atlas, f: Region): void {
  const { c, r } = atlas;
  // Dark oxide finish, worn to bright steel over the dome's crown (the first rows of the profile).
  c.fillStyle = '#2a2b2d';
  c.fillRect(f.x, f.y, f.w, f.h);
  r.fillStyle = rm(0.45, 0.8);
  r.fillRect(f.x, f.y, f.w, f.h);
  const g = c.createLinearGradient(0, f.y, 0, f.y + f.h * 0.6);
  g.addColorStop(0, '#d9dcdd');
  g.addColorStop(0.55, 'rgba(200,203,205,0.7)');
  g.addColorStop(1, 'rgba(200,203,205,0)');
  c.fillStyle = g;
  c.fillRect(f.x, f.y, f.w, f.h * 0.6);
  r.fillStyle = rm(0.12, 1);
  r.fillRect(f.x, f.y, f.w, f.h * 0.4);
  grain(c, f, kit.rng, 6);
}

function paintKey(kit: ExamineKit, atlas: Atlas, f: Region): void {
  const { c, r } = atlas;
  const [x0, y0, x1, y1] = KEY_BOUNDS;
  const at = (x: number, y: number): [number, number] => f.px((x - x0) / (x1 - x0), (y1 - y) / (y1 - y0));
  const mm = f.w / ((x1 - x0) * 1000);
  // Nickel-silver.
  kit.coat(c, f, 'steelBrushed', x1 - x0, y1 - y0, '#d8d3c2', 0.5);
  r.fillStyle = rm(0.32, 0.75);
  r.fillRect(f.x, f.y, f.w, f.h);
  // The milled groove along the blade.
  const [gx0, gy] = at(-0.003, 0.0006);
  const [gx1] = at(0.025, 0.0006);
  c.fillStyle = 'rgba(60,58,50,0.55)';
  c.fillRect(gx0, gy - 0.5 * mm, gx1 - gx0, 1.0 * mm);
  // Orange plastic head over the bow, with the locker number.
  const [bx, by] = at(-0.0145, 0);
  c.fillStyle = '#d0641c';
  c.beginPath();
  c.arc(bx, by, 9.8 * mm, 0, Math.PI * 2);
  c.fill();
  r.fillStyle = rm(0.55, 0);
  r.beginPath();
  r.arc(bx, by, 9.8 * mm, 0, Math.PI * 2);
  r.fill();
  c.save();
  c.fillStyle = '#f4ece0';
  c.font = `bold ${Math.round(4.4 * mm)}px Arial, Helvetica, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // Drawn mirrored: the key is seen from the holder's back, where the planar map reads right to left.
  c.translate(bx + 2.6 * mm, by);
  c.scale(-1, 1);
  c.fillText('114', 0, 0);
  c.restore();
}

/** The station card: 85.6 x 54 mm, drawn at about 6 px/mm. */
function drawCard(kit: ExamineKit): HTMLCanvasElement {
  const w = 512;
  const h = 323;
  const canvas = kit.canvas(w, h);
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  const rng = kit.rng;
  // Ground with a fine security pattern.
  c.fillStyle = '#ebe9e2';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(80,120,150,0.12)';
  c.lineWidth = 1;
  for (let k = 0; k < 40; k++) {
    c.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = h * 0.25 + k * 6 + Math.sin(x * 0.03 + k * 0.6) * 8;
      if (x === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  // Header band.
  c.fillStyle = '#1c2836';
  c.fillRect(0, 0, w, 66);
  c.fillStyle = '#2fd3ff';
  c.fillRect(0, 66, w, 4);
  c.fillStyle = '#f2f5f7';
  c.font = 'bold 30px Arial, Helvetica, sans-serif';
  c.textBaseline = 'middle';
  c.fillText('THALASSA STATION', 22, 34);
  c.font = '15px Arial, Helvetica, sans-serif';
  c.textAlign = 'right';
  c.fillStyle = '#a9bccb';
  c.fillText('CREW IDENTIFICATION', w - 20, 34);
  c.textAlign = 'left';

  // Photo box: a plain head-and-shoulders silhouette on blue-grey.
  const px = 22;
  const py = 90;
  const pw = 140;
  const ph = 176;
  const bg = c.createLinearGradient(0, py, 0, py + ph);
  bg.addColorStop(0, '#8fa3b4');
  bg.addColorStop(1, '#5f7385');
  c.fillStyle = bg;
  c.fillRect(px, py, pw, ph);
  c.fillStyle = '#2a3038';
  c.beginPath();
  c.ellipse(px + pw / 2, py + ph * 0.4, pw * 0.2, ph * 0.18, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(px + pw / 2, py + ph * 1.02, pw * 0.42, ph * 0.38, 0, Math.PI, 0);
  c.fill();
  c.strokeStyle = '#3a4048';
  c.lineWidth = 2;
  c.strokeRect(px, py, pw, ph);

  // Name and role.
  const tx = 184;
  c.fillStyle = '#7a828a';
  c.font = '13px Arial, Helvetica, sans-serif';
  c.fillText('SURNAME', tx, 100);
  c.fillStyle = '#14181c';
  c.font = 'bold 40px Arial, Helvetica, sans-serif';
  c.fillText('NOVAK', tx, 128);
  c.fillStyle = '#7a828a';
  c.font = '13px Arial, Helvetica, sans-serif';
  c.fillText('GIVEN NAME', tx, 160);
  c.fillStyle = '#14181c';
  c.font = 'bold 24px Arial, Helvetica, sans-serif';
  c.fillText('DANIEL', tx, 182);
  c.fillStyle = '#7a828a';
  c.font = '13px Arial, Helvetica, sans-serif';
  c.fillText('ID', tx, 212);
  c.fillText('ACCESS', tx + 140, 212);
  c.fillStyle = '#14181c';
  c.font = 'bold 18px Consolas, "Courier New", monospace';
  c.fillText('4471-S', tx, 232);
  c.fillText('LVL 3', tx + 140, 232);

  // Role stripe along the bottom.
  c.fillStyle = '#b3261e';
  c.fillRect(0, h - 44, w, 44);
  c.fillStyle = '#ffffff';
  c.font = 'bold 26px Arial, Helvetica, sans-serif';
  c.fillText('SECURITY', 22, h - 22);
  // Barcode.
  c.fillStyle = '#14181c';
  let x = w - 150;
  const top = 250;
  while (x < w - 20) {
    const bw = rng.int(1, 3);
    c.fillRect(x, top, bw, 18);
    x += bw + rng.int(1, 3);
  }
  // A faint fingerprint smudge and wear at one corner (it lives in a case, so not much).
  blot(c, w * 0.78, h * 0.42, 40, 30, '#c9c4b8', 0.25, 0.1);
  return canvas;
}
