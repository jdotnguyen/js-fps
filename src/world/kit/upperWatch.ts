import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, pipe, rounded } from './geom.ts';
import type { PieceBuilder } from './types.ts';
import { canvasTexture, lcg, mul, std } from './upperIndustryShared.ts';

/** Repeating finishes use the kit's world UVs. The handwritten pages, lettering
 * and lamp washes keep their own coordinates across each work surface. */
function finish(draw: (ctx: CanvasRenderingContext2D, random: () => number) => void) {
  const texture = canvasTexture(512, 512, (ctx) => draw(ctx, lcg(409)));
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function aisleRunner() {
  const map = canvasTexture(384, 1024, (ctx) => {
    const rnd = lcg(441);
    const nap = ctx.createLinearGradient(0, 0, 384, 0);
    for (const [stop, color] of [[0, '#252c33'], [0.1, '#465158'], [0.38, '#647078'], [0.52, '#5c686e'], [0.7, '#62707a'], [1, '#313b41']] as const)
      nap.addColorStop(stop, color);
    ctx.fillStyle = nap;
    ctx.fillRect(0, 0, 384, 1024);
    // A woven compass at the foot of the stairs. Correct for the 2 × 6.11 m
    // runner before drawing the rings, then put the carpet nap over the weave.
    ctx.save();
    ctx.translate(192, 512);
    ctx.scale(1, 0.873);
    ctx.strokeStyle = '#b69c70';
    for (const r of [79, 87, 111]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.lineWidth = r === 87 ? 4 : 2;
      ctx.stroke();
    }
    for (let i = 0; i < 64; i++) {
      ctx.fillStyle = '#d2b77d';
      ctx.fillRect(-1, 94, 2, i % 4 ? 6 : 13);
      if (!(i % 8)) {
        const radius = i % 16 ? 70 : 135;
        for (const s of [-1, 1]) {
          ctx.fillStyle = s > 0 ? '#bea372' : '#293743';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(s * 17, 31);
          ctx.lineTo(0, radius);
          ctx.fill();
        }
      }
      ctx.rotate(Math.PI / 32);
    }
    ctx.restore();
    for (let i = 0; i < 41000; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(15,22,28,0.26)' : 'rgba(250,241,214,0.17)';
      ctx.fillRect(rnd() * 384, rnd() * 1024, 0.7 + rnd() * 2.1, 1);
    }
    for (const x of [8, 374]) {
      ctx.fillStyle = '#927a53';
      ctx.fillRect(x, 0, 2, 1024);
      ctx.fillRect(x < 10 ? x + 19 : x - 19, 0, 3, 1024);
      for (let y = 8; y < 1024; y += 23) ctx.fillRect(x < 10 ? x + 9 : x - 12, y, 5, 9);
      for (let y = 0; y < 1024; y += 4) ctx.fillRect(x < 10 ? x + 4 : x - 4, y, 1, 2);
    }
  });
  return std(0xced5d9, 0.93, 0, { map, emissive: 0x9db2c3, emissiveMap: map, emissiveIntensity: 0.24 });
}

function shiftPage() {
  const map = canvasTexture(320, 448, (ctx) => {
    ctx.fillStyle = '#e3d7b8';
    ctx.fillRect(0, 0, 320, 448);
    ctx.fillStyle = '#374a4b';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('THALASSA   /   WATCH LOG', 15, 33);
    ctx.fillRect(16, 44, 287, 3);
    ctx.font = '13px monospace';
    ctx.fillText('TIME      DUTY OFFICER      INITIALS', 16, 68);
    ctx.strokeStyle = '#9e997f';
    for (let y = 77; y < 300; y += 24) ctx.strokeRect(16, y, 288, 24);
    for (const x of [72, 218]) ctx.fillRect(x, 77, 1, 240);
    ctx.save();
    ctx.translate(21, 98);
    ctx.rotate(-0.024);
    ctx.fillStyle = '#25416f';
    ctx.font = 'italic 18px cursive';
    ['06.00       Transfer complete      JB', '06.30       Lights checked           JB', '07.00       Pumps steady              TK'].forEach((s, i) => ctx.fillText(s, 0, i * 24));
    ctx.font = 'italic 23px cursive';
    ctx.fillText('Swap Friday with me?', 7, 266);
    ctx.fillText('I owe you one.', 42, 296);
    ctx.restore();
    ctx.strokeStyle = 'rgba(123,69,27,0.31)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(260, 278, 47, 0.35, 5.7);
    ctx.stroke();
  });
  return std(0xeee8d4, 0.87, 0, { map, emissive: 0xffdfb3, emissiveMap: map, emissiveIntensity: 0.12 });
}

function stencil(text: string) {
  const map = canvasTexture(512, 64, (ctx) => {
    ctx.fillStyle = '#222728';
    ctx.fillRect(0, 0, 512, 64);
    ctx.strokeStyle = '#b79962';
    ctx.strokeRect(4, 4, 504, 56);
    ctx.fillStyle = '#ffdfa2';
    ctx.font = 'bold 32px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, 44);
  });
  return std(0xffffff, 0.54, 0.15, { map, emissive: 0xffdda3, emissiveMap: map, emissiveIntensity: 0.32 });
}

/** A shaded strip lamp throws a short ellipse over its own engraved panel. */
function makeFinishes() {
  const veneer = finish((ctx, rnd) => {
    ctx.fillStyle = '#573f31';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 970; i++) {
      const y = rnd() * 512;
      const amp = rnd() * 2 + 0.5;
      ctx.strokeStyle = rnd() > 0.44 ? 'rgba(32,19,15,0.24)' : 'rgba(214,167,109,0.14)';
      ctx.lineWidth = rnd() * 1.6;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 8) {
        const u = x * Math.PI / 256;
        const curl = 12 * Math.sin(u + y * 0.031) * Math.cos(u * 2 - y * 0.009);
        ctx.lineTo(x, y + curl + amp * Math.sin(u * 2 + y / 30) + Math.sin(u * 4 + y * 0.1));
      }
      ctx.stroke();
    }
    for (let i = 0; i < 380; i++) {
      ctx.fillStyle = 'rgba(251,199,139,0.28)';
      ctx.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() ** 4 * 20, 0.8);
    }
  });
  const patina = finish((ctx, rnd) => {
    ctx.fillStyle = '#c8b797';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1350; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(78,51,38,0.42)' : 'rgba(244,231,207,0.53)';
      ctx.fillRect(x, y, rnd() ** 4 * 8 + 0.9, 1.3);
    }
  });
  const smears = finish((ctx, rnd) => {
    ctx.fillStyle = '#999';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 42; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      ctx.strokeStyle = 'rgba(245,245,245,0.4)';
      for (let j = 0; j < 6; j++) {
        ctx.beginPath();
        ctx.arc(x, y, 2 + j * 1.4, i, i + 3.9);
        ctx.stroke();
      }
    }
  });
  smears.colorSpace = THREE.NoColorSpace;
  const pool = canvasTexture(256, 128, (ctx) => {
    const g = ctx.createRadialGradient(128, 12, 0, 128, 12, 116);
    g.addColorStop(0, '#ffcd7c');
    g.addColorStop(0.5, '#a85f26');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  });
  const contact = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(6,4,3,0.76)');
    g.addColorStop(0.52, 'rgba(7,5,4,0.48)');
    g.addColorStop(1, 'rgba(7,5,4,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  return {
    walnut: std(0xfff0dd, 0.52, 0.04, { map: veneer, roughnessMap: smears, emissive: 0xffcf9b, emissiveMap: veneer, emissiveIntensity: 0.22 }),
    enamel: std(0xe8e6d8, 0.72, 0.09, { map: patina, roughnessMap: smears, emissive: 0x231f1a }),
    brass: std(0xf9cf89, 0.62, 0.56, { map: patina, roughnessMap: smears, emissive: 0x49351d }),
    wash: new THREE.MeshBasicMaterial({ map: pool, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.54 }),
    contact: new THREE.MeshBasicMaterial({ map: contact, depthWrite: false, transparent: true }),
    duty: stencil('STATION OPERATIONS'),
    circuits: stencil('LINE   /   STANDBY'),
    log: shiftPage(),
    coffee: std(0x251107, 0.17),
  };
}

export type WatchFinishes = ReturnType<typeof makeFinishes>;
const finishes = new WeakMap<Materials, WatchFinishes>();

export function watchFinishes(mats: Materials): WatchFinishes {
  const existing = finishes.get(mats);
  if (existing) return existing;
  const made = makeFinishes();
  finishes.set(mats, made);
  return made;
}

export function logSheet(b: PieceBuilder, c: WatchFinishes, desk: THREE.Matrix4, x: number, y: number, z: number, yaw: number) {
  const m = mul(desk, at(x, y, z, 0, yaw, 0));
  b.add(new THREE.PlaneGeometry(0.2, 0.28).rotateX(-Math.PI / 2), c.log, m);
  b.add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 6), c.coffee, mul(m, at(0.06, 0.005, 0.02, Math.PI / 2, 0, 0.27)));
  b.add(new THREE.CylinderGeometry(0.005, 0.005, 0.025, 6), c.brass, mul(m, at(0.06, 0.005, -0.03, Math.PI / 2, 0, 0.27)));
}

// A shared telephone for the duty officer and the window counter. +Z faces the operator.
export function watchPhone(b: PieceBuilder, c: WatchFinishes, m: THREE.Matrix4, black: THREE.Material) {
  const place = (x: number, y: number, z: number, rx = 0) => mul(m, at(x, y, z, rx));
  b.add(rounded(0.244, 0.078, 0.22, 0.022, 1), black, place(0, 0.04, 0));
  b.add(rounded(0.19, 0.061, 0.174, 0.02, 1), black, place(0, 0.075, -0.004, 0.26));
  const dial = place(0, 0.101, 0.036, 0.26);
  b.add(new THREE.CylinderGeometry(0.064, 0.064, 0.009, 24), c.brass, dial);
  b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 18), c.enamel, dial);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.54;
    b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.003, 8), black, mul(dial, at(0.047 * Math.cos(a), 0.005, 0.047 * Math.sin(a))));
  }
  b.add(rounded(0.273, 0.044, 0.056, 0.02, 1), black, place(0, 0.161, -0.062));
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.033, 0.048, 0.072, 14), black, place(s * 0.105, 0.141, -0.062));
    b.add(new THREE.CylinderGeometry(0.046, 0.048, 0.006, 14), c.brass, place(s * 0.105, 0.117, -0.062));
  }
  b.add(pipe([
    new THREE.Vector3(-0.127, 0.15, -0.062), new THREE.Vector3(-0.176, 0.08, -0.08),
    new THREE.Vector3(-0.149, 0.006, 0.053), new THREE.Vector3(-0.119, 0.03, 0.03),
  ], 0.005, 1, 5), black, m);
}

export function windowDesk(b: PieceBuilder, c: WatchFinishes, m: THREE.Matrix4, shade: THREE.Material, blue: THREE.Material, south: boolean) {
  const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => mul(m, at(x, y, z, rx, ry, rz));
  const x = -0.72;
  b.add(new THREE.PlaneGeometry(1.02, 0.59).rotateX(-Math.PI / 2), c.wash, place(-0.49, 0.001, 0));
  b.add(new THREE.CylinderGeometry(0.08, 0.112, 0.034, 24), c.brass, place(x, 0.017, -0.045));
  b.add(new THREE.CylinderGeometry(0.014, 0.025, 0.42, 12), c.brass, place(x, 0.235, -0.045));
  // The lamp's folds are real flutes, silhouetted even across the theatre.
  const fabric = new THREE.CylinderGeometry(0.125, 0.211, 0.236, 56, 1, true);
  const points = fabric.getAttribute('position');
  for (let j = 0; j < points.count; j++) {
    if (j % 57 % 2) points.setXYZ(j, points.getX(j) * 0.94, points.getY(j), points.getZ(j) * 0.94);
  }
  fabric.computeVertexNormals();
  b.add(fabric, shade, place(x, 0.46, -0.045));
  for (const [h, r] of [[0.342, 0.207], [0.578, 0.122]] as const)
    b.add(new THREE.TorusGeometry(r, 0.006, 5, 32), c.brass, place(x, h, -0.045, Math.PI / 2));
  b.add(new THREE.CircleGeometry(0.195, 28), shade, place(x, 0.346, -0.045, Math.PI / 2));
  watchPhone(b, c, place(-0.346, 0, -0.07, 0, 0.22), c.coffee);

  b.add(rounded(0.462, 0.028, 0.32, 0.01, 1), c.walnut, place(0.076, 0.014, 0.117, 0, -0.09));
  for (const s of [-1, 1]) {
    const page = place(0.076 + s * 0.108, 0.03, 0.117 + s * 0.01, 0, -0.09);
    b.add(new THREE.BoxGeometry(0.213, 0.018, 0.302), c.enamel, page);
    if (s > 0) logSheet(b, c, page, 0, 0.01, 0, 0);
    else b.add(new THREE.PlaneGeometry(0.2, 0.28).rotateX(-Math.PI / 2), c.log, mul(page, at(0, 0.01, 0)));
  }
  b.add(new THREE.CylinderGeometry(0.051, 0.047, 0.118, 22), c.enamel, place(0.504, 0.059, -0.065));
  for (const h of [0.088, 0.114]) b.add(new THREE.CylinderGeometry(0.052, 0.052, 0.008, 22), blue, place(0.504, h, -0.065));
  b.add(new THREE.CircleGeometry(0.046, 24), c.coffee, place(0.504, 0.119, -0.065, -Math.PI / 2));
  b.add(new THREE.TorusGeometry(0.033, 0.007, 6, 14), c.enamel, place(0.558, 0.06, -0.065));

  if (!south) return;
  // Glasses, folded arms and a little sailboat made from a watch sheet.
  for (const s of [-1, 1]) {
    b.add(new THREE.TorusGeometry(0.034, 0.003, 5, 18).scale(1, 0.76, 1), c.coffee, place(0.5 + s * 0.044, 0.019, 0.15, 1.01));
    b.add(new THREE.BoxGeometry(0.004, 0.004, 0.138), c.brass, place(0.5 + s * 0.021, 0.029, 0.126, 0, s * 1.19));
  }
  b.add(new THREE.BoxGeometry(0.026, 0.004, 0.004), c.brass, place(0.5, 0.02, 0.15));
  const paper = new THREE.Shape();
  paper.moveTo(-0.116, 0.062);
  paper.lineTo(-0.058, 0);
  paper.lineTo(0.058, 0);
  paper.lineTo(0.116, 0.062);
  paper.lineTo(0, 0.033);
  paper.closePath();
  for (const s of [-1, 1]) {
    b.add(new THREE.ExtrudeGeometry(paper, { depth: 0.003, bevelEnabled: false }), c.enamel, place(0.17, 0.062, -0.397 + 0.014 * s, s * 0.42));
  }
  b.add(new THREE.ConeGeometry(0.063, 0.136, 4), c.enamel, place(0.17, 0.143, -0.397));
}
