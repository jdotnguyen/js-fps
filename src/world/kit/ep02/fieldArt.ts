import * as THREE from 'three';
import { trackAsset } from '../../../core/pendingAssets.ts';
import { Rng } from '../../../core/rng.ts';
import { trackAnisotropy } from '../../../render/anisotropy.ts';
import { at, rounded } from '../geom.ts';
import { PieceBuilder, numParam, strParam, type PieceDef } from '../types.ts';

// Research-wing wall art (ep02-research-wing-polish D2). Local -Z is the finished face.

function canvasMaterial(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.56 });
  // Node tests build levels without a DOM: the plate keeps its plain paper.
  if (typeof document === 'undefined') return material;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (g) draw(g);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(map);
  material.map = map;
  return material;
}

type Study = (g: CanvasRenderingContext2D, rng: Rng) => void;

function line(g: CanvasRenderingContext2D, color: string, width: number, points: readonly number[]) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(points[0]!, points[1]!);
  if (points.length === 8) g.bezierCurveTo(points[2]!, points[3]!, points[4]!, points[5]!, points[6]!, points[7]!);
  else g.quadraticCurveTo(points[2]!, points[3]!, points[4]!, points[5]!);
  g.stroke();
}

function oval(g: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number, angle = 0) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  g.fill();
}

// A clump of giant tube worms rooted on a vent chimney.
const vents: Study = (g, rng) => {
  for (let i = 0; i < 170; i++) {
    const y = rng.range(455, 568);
    oval(g, rng.pick(['#3b3029', '#57443431', '#6c523b', '#2a2624']), 256 + rng.range(-1, 1) * (y - 420) * 1.4, y, rng.range(9, 34), rng.range(6, 19), rng.range(-0.5, 0.5));
  }
  for (let i = 0; i < 19; i++) {
    const x = 150 + i * 11.6 + rng.range(-9, 9);
    const tipX = x + (x - 256) * 0.55 + rng.range(-28, 28);
    const tipY = rng.range(175, 370);
    const bend = [x, 510, x + rng.range(-35, 35), 420, tipX + rng.range(-25, 25), tipY + 90, tipX, tipY];
    line(g, '#8d8978', 17, bend);
    line(g, '#e9e0c6', 11, bend);
    for (let j = 0; j < 17; j++) {
      const a = rng.range(-1.05, 1.05);
      const l = rng.range(25, 54);
      line(g, rng.pick(['#c73d2f', '#e4583b', '#9f2b2b']), 4, [tipX, tipY, tipX + Math.sin(a) * l * 0.4, tipY - l * 0.8, tipX + Math.sin(a) * l, tipY - Math.cos(a) * l]);
    }
  }
  for (let i = 0; i < 70; i++) oval(g, '#e9e0c655', rng.range(45, 465), rng.range(120, 420), 1.8, 1.8);
};

// A deep-water crown jelly with its one long trailing tentacle.
const medusa: Study = (g, rng) => {
  for (let i = 0; i < 260; i++) oval(g, '#9bd4d03a', rng.range(30, 480), rng.range(112, 562), rng.range(0.7, 2.2), rng.range(0.7, 2.2));
  for (let i = 0; i < 20; i++) {
    const x = 148 + i * 11.4;
    const end = x + rng.range(-65, 65);
    line(g, '#d9786f99', rng.range(1.5, 3.5), [x, 300, x - 50, 370, end + 55, 430, end, rng.range(440, 540)]);
  }
  line(g, '#f0b7a0', 5, [280, 290, 470, 390, 160, 500, 420, 552]);
  const dome = g.createRadialGradient(256, 245, 8, 256, 270, 150);
  dome.addColorStop(0, '#f3a58c');
  dome.addColorStop(0.45, '#b7444a');
  dome.addColorStop(1, '#73293e');
  g.fillStyle = dome;
  g.beginPath();
  g.moveTo(126, 302);
  g.bezierCurveTo(138, 115, 374, 115, 386, 302);
  for (let i = 9; i >= 0; i--) g.quadraticCurveTo(139 + i * 26, 339, 126 + i * 26, 302);
  g.fill();
  for (let i = 0; i <= 9; i++) line(g, '#f7c3ad77', 2, [256, 170, 226 + i * 7, 215, 139 + i * 26, 303]);
  oval(g, '#ffd6b9aa', 256, 238, 43, 25);
};

// A giant isopod seen from above.
const isopod: Study = (g) => {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const y = 265 + i * 30;
      line(g, '#c9a98a', 9, [256 + s * 70, y, 256 + s * 170, y - 26 + i * 7, 256 + s * (188 - i * 5), y + 20 + i * 8]);
    }
    line(g, '#d9bd9c', 5, [256 + s * 30, 190, 256 + s * 75, 105, 256 + s * 185, 190]);
    line(g, '#d9bd9c', 4, [256 + s * 16, 188, 256 + s * 28, 130, 256 + s * 65, 116]);
  }
  for (let i = 8; i >= 0; i--) {
    const y = 218 + i * 34;
    const w = 72 + Math.sin((i + 1) / 10 * Math.PI) * 39;
    oval(g, '#6b5148', 256, y + 6, w + 3, 34);
    oval(g, i % 2 ? '#b99c86' : '#c8ad95', 256, y, w, 31);
    line(g, '#ead8bd99', 3, [256 - w * 0.75, y - 10, 256, y - 29, 256 + w * 0.75, y - 10]);
  }
  oval(g, '#cdb29a', 256, 205, 68, 39);
  for (const s of [-1, 1]) oval(g, '#20282a', 256 + s * 34, 199, 18, 10, s * 0.4);
  for (const a of [-0.55, -0.27, 0, 0.27, 0.55]) oval(g, '#b99c86', 256 + a * 90, 525, 14, 39, -a);
};

const SUBJECTS = {
  vents: { number: '12', title: 'HYDROTHERMAL VENTS', sub: 'SIBOGLINIDAE', ground: '#122c35', draw: vents },
  medusa: { number: '19', title: 'MIDWATER MEDUSAE', sub: 'CORONATAE', ground: '#0d1b30', draw: medusa },
  isopod: { number: '23', title: 'ABYSSAL SCAVENGERS', sub: 'ISOPODA', ground: '#213a38', draw: isopod },
};

const plates = new Map<string, THREE.MeshStandardMaterial>();
function fieldPlate(name: string) {
  const key = name in SUBJECTS ? name as keyof typeof SUBJECTS : 'vents';
  let material = plates.get(key);
  if (!material) {
    const s = SUBJECTS[key];
    material = canvasMaterial(512, 704, (g) => {
      g.fillStyle = '#f1e0bd';
      g.fillRect(0, 0, 512, 704);
      g.fillStyle = s.ground;
      g.fillRect(18, 99, 476, 478);
      g.save();
      g.beginPath();
      g.rect(18, 99, 476, 478);
      g.clip();
      g.lineCap = 'round';
      s.draw(g, new Rng(key));
      g.restore();
      g.fillStyle = '#173d3e';
      g.font = 'bold 25px monospace';
      g.fillText('TAG  /  MARINE SURVEY', 23, 54);
      g.fillText(`${s.number}   ${s.title}`, 23, 632, 466);
      g.font = '16px monospace';
      g.fillText(`${s.sub}    •    FIELD PLATE`, 23, 664);
    });
    plates.set(key, material);
  }
  return material;
}

const fieldPlatePiece: PieceDef = {
  id: 'ep02_field_plate', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const y = numParam(p, 'y', 1.72);
    pb.add(rounded(1.09, 1.46, 0.065, 0.022, 1), m.steelDark, at(0, y, -0.035));
    pb.add(new THREE.PlaneGeometry(1, 1.375), fieldPlate(strParam(p, 'subject', 'vents')), at(0, y, -0.074, 0, Math.PI));
    for (const s of [-1, 1]) pb.add(new THREE.BoxGeometry(1.06, 0.016, 0.032), m.steel, at(0, y + s * 0.7, -0.07));
    return pb.build();
  },
};

/** The survey panorama, loaded once. Headless builds keep the dark water tone. */
let survey: THREE.MeshStandardMaterial | undefined;
function trenchArt() {
  if (survey) return survey;
  // A little self-light keeps the picture legible when only the breach lamps are up.
  const material = new THREE.MeshStandardMaterial({ color: '#17333d', roughness: 0.52, emissive: '#000000' });
  survey = material;
  if (typeof document === 'undefined' || typeof Image === 'undefined') return material;
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const load = new THREE.TextureLoader().loadAsync(`${base}assets/episodes/ep02/trench-survey.webp`).then((map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    trackAnisotropy(map);
    material.map = material.emissiveMap = map;
    material.color.set('#ffffff');
    material.emissive.set('#ffffff');
    material.emissiveIntensity = 0.07;
    material.needsUpdate = true;
  });
  // The loading screen waits for it; a failed load leaves the dark water tone.
  trackAsset(load);
  load.catch((error: unknown) => console.warn('trench survey artwork failed to load', error));
  return material;
}

let plaque: THREE.MeshStandardMaterial | undefined;
function caption() {
  plaque ??= canvasMaterial(768, 144, (g) => {
    g.fillStyle = '#d8c8a2';
    g.fillRect(0, 0, 768, 144);
    g.strokeStyle = '#4b412f';
    g.lineWidth = 4;
    g.strokeRect(10, 10, 748, 124);
    g.fillStyle = '#1d3033';
    g.textAlign = 'center';
    g.font = 'bold 44px monospace';
    g.fillText('TAG DEEP EXPEDITION', 384, 68);
    g.font = '28px monospace';
    g.fillText('TRENCH SURVEY  •  FIELD PANORAMA', 384, 112);
  });
  return plaque;
}

const brass = new THREE.MeshStandardMaterial({ color: '#9c8250', roughness: 0.36, metalness: 0.62 });
brass.userData.flat = true;

// A 2.7 x 1.08 m picture (2.5:1) in a stepped frame with a brass liner and its caption plaque underneath.
const trenchSurvey: PieceDef = {
  id: 'ep02_trench_survey', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const y = numParam(p, 'y', 1.68);
    const w = 2.7;
    const h = 1.08;
    pb.add(new THREE.BoxGeometry(w + 0.07, h + 0.07, 0.035), m.steelDark, at(0, y, -0.0175));
    pb.add(new THREE.PlaneGeometry(w, h), trenchArt(), at(0, y, -0.037, 0, Math.PI));
    for (const s of [-1, 1]) {
      pb.add(rounded(w + 0.18, 0.09, 0.08, 0.018, 1), m.steelDark, at(0, y + s * (h / 2 + 0.045), -0.04));
      pb.add(rounded(0.09, h, 0.08, 0.018, 1), m.steelDark, at(s * (w / 2 + 0.045), y, -0.04));
      pb.add(new THREE.BoxGeometry(w + 0.028, 0.014, 0.022), brass, at(0, y + s * (h / 2 + 0.007), -0.067));
      pb.add(new THREE.BoxGeometry(0.014, h, 0.022), brass, at(s * (w / 2 + 0.007), y, -0.067));
    }
    const below = y - h / 2 - 0.19;
    pb.add(rounded(0.66, 0.14, 0.03, 0.008, 1), brass, at(0, below, -0.015));
    pb.add(new THREE.PlaneGeometry(0.62, 0.116), caption(), at(0, below, -0.031, 0, Math.PI));
    return pb.build();
  },
};

export const FIELD_ART_PIECES: PieceDef[] = [fieldPlatePiece, trenchSurvey];
