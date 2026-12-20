import * as THREE from 'three';
import { NOTEBOOK } from '../../ai/carriedProps.ts';
import { canvasTexture } from './relayPrint.ts';

// A single cursive "Elias", in millimetres on the right leaf. Trace the same curve
// for the graphite and the pencil point so the two cannot drift apart.
const name = [
  [9, 4], [7, 2], [1, 4], [0, 7], [6, 7], [1, 9], [1, 13], [7, 13],
  [12, 6], [12, 1], [10, 4], [9, 12], [11, 13], [16, 8], [15, 13],
  [18, 12], [22, 8], [25, 9], [21, 8], [18, 12], [20, 13], [25, 8],
  [24, 13], [27, 12], [32, 7], [33, 8], [29, 9], [33, 12], [28, 13], [36, 12],
];
const paper = NOTEBOOK.t / 2;
const restingTip = new THREE.Vector3(0.112, 0.005, -0.075);
const restingAngle = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.32, 0, 'YXZ'));
const path = new THREE.CatmullRomCurve3(name.map(([x, y]) =>
  new THREE.Vector3(0.016 + x! * 0.0013, paper + 0.0003, -0.042 + y! * 0.0013))).getSpacedPoints(200);

/** Desk space, +X to Mina's right and +Z toward her. The room owns all the meshes. */
export class WatchNotebook extends THREE.Group {
  readonly book = new THREE.Group();
  readonly pencil = new THREE.Group();
  private readonly leaf = new THREE.Group();
  private readonly ink = new THREE.BufferGeometry().setFromPoints(path);

  constructor() {
    super();
    this.name = 'relay:notebook';
    this.add(this.book, this.pencil);
    const { w, l } = NOTEBOOK;
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x23272d });
    const map = canvasTexture(768, 560, ctx => {
      ctx.fillStyle = '#f6eed9';
      ctx.fillRect(0, 0, 768, 560);
      ctx.fillStyle = '#acbfbe';
      for (let i = 0; i < 11; i++) ctx.fillRect(0, 57 + i * 46, 768, 2);
      ctx.fillStyle = '#c99884';
      for (const x of [38, 422]) ctx.fillRect(x, 0, 2, 560);
      const crease = ctx.createLinearGradient(342, 0, 426, 0);
      crease.addColorStop(0, '#55453200');
      crease.addColorStop(0.5, '#554532ab');
      crease.addColorStop(1, '#55453200');
      ctx.fillStyle = crease;
      ctx.fillRect(342, 0, 84, 560);
    });
    const paperMat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0x38332b });
    this.leaf.position.y = paper;
    this.book.add(this.leaf, new THREE.Line(this.ink, new THREE.LineBasicMaterial({ color: 0x1c2029 })));
    for (const side of [-1, 1]) {
      const half = side < 0 ? this.leaf : this.book;
      const cover = new THREE.Mesh(new THREE.BoxGeometry(w, 0.002, l), coverMat);
      cover.position.set(side * w / 2, 0.001 - half.position.y, 0);
      const sheet = new THREE.BoxGeometry(w - 0.0025, paper - 0.002, l - 0.005);
      const uv = sheet.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + (side > 0 ? 1 : 0)) / 2);
      const pages = new THREE.Mesh(sheet, paperMat);
      pages.position.set(side * (w - 0.0025) / 2, 0.001 + paper / 2 - half.position.y, 0);
      half.add(cover, pages);
    }

    // Axis +Y from the point, including the exposed wood and the ferrule.
    const section = (start: number, end: number, r1: number, r2: number, color: number) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, end - start, 6), new THREE.MeshStandardMaterial({ color }));
      mesh.position.y = (start + end) / 2;
      this.pencil.add(mesh);
    };
    section(0, 0.004, 0, 0.0013, 0x292426);
    section(0.004, 0.018, 0.0013, 0.005, 0xeac28b);
    section(0.018, 0.151, 0.005, 0.005, 0xf4a529);
    section(0.151, 0.164, 0.0053, 0.0053, 0xb1b6b1);
    section(0.164, 0.174, 0.0048, 0.0048, 0xce6959);
    this.reset();
  }

  reset(): void {
    this.book.visible = false;
    this.ink.setDrawRange(0, 0);
    this.pencil.position.copy(restingTip);
    this.pencil.quaternion.copy(restingAngle);
  }

  write(progress: number, opening: number, pickup: number): void {
    this.book.visible = opening > 0;
    this.leaf.rotation.z = -Math.PI * (1 - opening);
    const i = THREE.MathUtils.clamp(progress, 0, 1) * (path.length - 1);
    this.ink.setDrawRange(0, Math.floor(i) + 1);
    this.pencil.position.copy(path[Math.floor(i)]!).lerp(path[Math.ceil(i)]!, i % 1);
    this.pencil.rotation.set(0.38, 0, -0.55 + 0.025 * Math.sin(i * 0.18), 'YXZ');
    this.pencil.quaternion.slerp(restingAngle, 1 - pickup);
    this.pencil.position.lerp(restingTip, 1 - pickup);
    this.pencil.position.y += 0.028 * Math.sin(pickup * Math.PI);
  }
}
