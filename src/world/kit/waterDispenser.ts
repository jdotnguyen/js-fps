import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { patina } from './wornFinish.ts';

const PI = Math.PI;
function paint(color: number, roughness: number, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

const porcelain = paint(0xe9e1c9, 0.69);
const recess = paint(0x507779, 0.52);
const rubber = paint(0x182526, 0.74);
const alloy = paint(0xc8d3cc, 0.29, 0.66);
const badge = paint(0x185659, 0.41);
const hot = paint(0xdb492c, 0.29);
const cold = paint(0x2784a4, 0.29);
const bottle = new THREE.MeshStandardMaterial({
  color: 0x74bece, roughness: 0.2, transparent: true, opacity: 0.45, depthWrite: false,
});
const water = new THREE.MeshStandardMaterial({
  color: 0x3697b1, roughness: 0.14, transparent: true, opacity: 0.58, depthWrite: false,
});
const meniscus = paint(0x93d3d9, 0.22);

let nameplate: THREE.MeshStandardMaterial | undefined;
function dispenserBadge() {
  if (nameplate) return nameplate;
  if (typeof document === 'undefined') return badge;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return badge;
  ctx.fillStyle = '#174c4f';
  ctx.fillRect(0, 0, 512, 116);
  ctx.fillStyle = '#f2e8c9';
  ctx.font = 'bold 56px Arial';
  ctx.fillText('THALASSA', 121, 62);
  ctx.font = 'bold 19px monospace';
  ctx.fillText('S T A T I O N   /   W A T E R', 124, 93);
  ctx.strokeStyle = '#e6c582';
  ctx.lineWidth = 8;
  for (const y of [40, 59, 78]) {
    ctx.beginPath();
    ctx.moveTo(23, y);
    ctx.bezierCurveTo(48, y - 29, 72, y + 29, 98, y);
    ctx.stroke();
  }
  // The maintenance strip and manufacturer's badge use the same atlas.
  ctx.fillStyle = '#d5c7a1';
  ctx.fillRect(0, 116, 512, 140);
  ctx.fillStyle = '#314448';
  ctx.font = 'bold 29px monospace';
  ctx.fillText('FILTER   /   SERVICE', 16, 158);
  ctx.fillRect(15, 170, 475, 4);
  ctx.font = '22px monospace';
  ctx.fillText('CARTRIDGE  04    SERIES  17', 16, 204);
  for (let x = 16; x < 350; x += 7) ctx.fillRect(x, 214, 2 + x % 4, 27);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#9b432d';
  ctx.beginPath();
  ctx.arc(436, 188, 43, 0, 2 * PI);
  ctx.stroke();
  ctx.font = 'bold 31px monospace';
  ctx.fillStyle = '#9b432d';
  ctx.fillText('OK', 418, 199);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  nameplate = new THREE.MeshStandardMaterial({ map, roughness: 0.43 });
  return nameplate;
}

function label(service: boolean) {
  const g = new THREE.PlaneGeometry(service ? 0.094 : 0.189, service ? 0.026 : 0.043);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, service ? (1 + 138 * uv.getY(i)) / 256 : (141 + 114 * uv.getY(i)) / 256);
  }
  return g;
}

/** Inverted carboy. The air space above the water stays clear, even against a dark wall. */
function carboy(pb: PieceBuilder, socket: THREE.Matrix4) {
  const profile: Array<[number, number]> = [
    [0.034, 0], [0.036, 0.04], [0.044, 0.054], [0.087, 0.073],
    [0.115, 0.093], [0.126, 0.116], [0.127, 0.132],
  ];
  for (const y of [0.138, 0.226, 0.314]) {
    profile.push([0.127, y], [0.133, y + 0.006], [0.134, y + 0.018],
      [0.132, y + 0.024], [0.127, y + 0.03]);
  }
  profile.push([0.127, 0.358], [0.122, 0.371], [0.111, 0.378], [0.094, 0.38],
    [0.086, 0.376], [0.083, 0.368], [0.03, 0.361], [0, 0.362]);
  pb.add(lathe(profile, 36), bottle, socket);
  // Match the shoulders and ribs inside the shell. The liquid has a closed, cupped surface.
  const fill: Array<[number, number]> = profile.filter(([, y]) => y < 0.28).map(([r, y]) => [r - 0.005, y]);
  fill.push([0.122, 0.279], [0.119, 0.282], [0.112, 0.278], [0, 0.278]);
  pb.add(lathe(fill, 36), water, socket);
  pb.add(lathe([[0.122, 0.278], [0.123, 0.282], [0.119, 0.284], [0.113, 0.278]], 36), meniscus, socket);
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4;
    const y = 0.275 - 0.07 * Math.sin(i * 7.1) ** 6;
    const r = y > 0.232 && y < 0.25 ? 0.128 : 0.122;
    pb.add(new THREE.SphereGeometry(0.0014 + (i % 4) * 0.00058, 6, 4), meniscus,
      socket.clone().multiply(at(Math.sin(a) * r, y, Math.cos(a) * r)));
  }
  pb.add(lathe([[0.096, -0.005], [0.094, 0.008], [0.082, 0.017], [0.052, 0.022], [0.047, 0.036], [0.033, 0.036]], 28), rubber, socket);
  pb.add(lathe([[0.049, 0.025], [0.05, 0.029], [0.05, 0.039], [0.035, 0.041]], 28), alloy, socket);
}

/** The countertop unit shares the same working head with the floor model. Front faces -Z. */
export function dispenser(pb: PieceBuilder, base: THREE.Matrix4, counter = false) {
  const top = counter ? 0.34 : 0.92;
  const sill = top - 0.324;
  const place = (x: number, y: number, z: number, rx = 0, ry = 0) => base.clone().multiply(at(x, y, z, rx, ry));
  const chrome = patina(alloy, 'trim');
  // Share the metal's fine surface texture, but keep the enamel colour intact.
  const casing = porcelain;
  if (!casing.normalMap) {
    casing.roughnessMap = chrome.roughnessMap;
    casing.normalMap = chrome.normalMap;
    casing.normalScale.setScalar(0.14);
  }
  const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0.006) =>
    pb.add(rounded(w, h, d, bevel, 1), mat, place(x, y, z));
  carboy(pb, place(0, top, 0.007));
  box(casing, 0, top - 0.166, 0.054, 0.29, 0.322, 0.19, 0.016);
  box(recess, 0, top - 0.198, -0.044, 0.247, 0.247, 0.018);
  box(casing, 0, top - 0.042, 0, 0.296, 0.084, 0.298, 0.019);
  box(badge, 0, top - 0.052, -0.145, 0.282, 0.051, 0.018);
  pb.add(label(false), dispenserBadge(), place(0, top - 0.052, -0.155, 0, PI));
  box(chrome, 0, top - 0.022, -0.144, 0.279, 0.006, 0.014, 0.002);
  for (const s of [-1, 1]) {
    const x = 0.06 * s, tap = top - 0.145;
    const color = s > 0 ? hot : cold;
    box(casing, s * 0.133, top - 0.191, -0.089, 0.023, 0.255, 0.114, 0.01);
    pb.add(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 18), chrome, place(x, tap, -0.058, PI / 2));
    pb.add(new THREE.CylinderGeometry(0.013, 0.016, 0.058, 16), porcelain, place(x, tap, -0.091, PI / 2));
    pb.add(lathe([[0.008, -0.032], [0.011, -0.031], [0.012, -0.014], [0.017, -0.009],
      [0.017, 0.014], [0.014, 0.018], [0, 0.018]], 16), chrome, place(x, tap, -0.117));
    pb.add(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 12), rubber, place(x, tap - 0.032, -0.117));
    pb.add(rounded(0.032, 0.012, 0.059, 0.005, 1), color, place(x, tap + 0.023, -0.131, 0.21));
    pb.add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), color, place(s * 0.116, top - 0.052, -0.155, PI / 2));
  }
  box(chrome, 0, sill + 0.009, -0.091, 0.264, 0.023, 0.141, 0.009);
  box(rubber, 0, sill + 0.021, -0.1, 0.234, 0.004, 0.098, 0.002);
  for (let i = -8; i <= 8; i++) {
    pb.add(slab(0.006, 0.004, 0.091), alloy, place(i * 0.013, sill + 0.023, -0.1));
  }
  box(rubber, 0, 0.019, 0.006, 0.277, 0.038, 0.267, 0.011);
  if (counter) return;

  // Access door, ventilation slots on both sides and a recessed kick plate.
  box(casing, 0, 0.319, 0.008, 0.292, 0.574, 0.282, 0.016);
  box(rubber, 0, 0.322, -0.131, 0.264, 0.534, 0.012);
  box(casing, 0, 0.326, -0.136, 0.256, 0.52, 0.019, 0.009);
  box(chrome, 0, 0.547, -0.146, 0.112, 0.019, 0.008);
  box(rubber, 0, 0.544, -0.15, 0.09, 0.008, 0.004, 0.002);
  pb.add(label(true), dispenserBadge(), place(-0.042, 0.464, -0.148, 0, PI));
  for (let i = 0; i < 6; i++) {
    pb.add(slab(0.198, 0.006, 0.004), recess, place(0, 0.112 + 0.014 * i, -0.146));
    for (const s of [-1, 1]) {
      pb.add(slab(0.004, 0.009, 0.164), recess, place(s * 0.146, 0.383 + 0.02 * i, 0.022));
      pb.add(rounded(0.01, 0.008, 0.169, 0.003, 1), casing, place(s * 0.146, 0.39 + 0.02 * i, 0.022));
    }
  }
  for (const x of [-0.104, 0.104]) {
    for (const y of [0.087, 0.562]) {
      pb.add(new THREE.CylinderGeometry(0.005, 0.005, 0.005, 10), alloy, place(x, y, -0.146, PI / 2));
    }
  }
}

export const waterDispenser: PieceDef = {
  id: 'station_water_cooler', family: 'prop', footprint: [0, 0],
  generate(params) {
    const pb = new PieceBuilder();
    dispenser(pb, new THREE.Matrix4());
    if (params.solid !== false) pb.solid(-0.15, 0, -0.15, 0.15, 1.3, 0.15, 'metal');
    return pb.build();
  },
};
