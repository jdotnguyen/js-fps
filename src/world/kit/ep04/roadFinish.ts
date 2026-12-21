import * as THREE from 'three';
import { at, cylinderBetween, rounded } from '../geom.ts';
import { PieceBuilder, type PieceDef, type Vec3 } from '../types.ts';

export type Flags = Record<string, string | number | boolean>;
declare module '../../../core/events.ts' {
  interface EventMap {
    'road:state': { flags: Flags; time: number };
  }
}
type Paint = (ctx: CanvasRenderingContext2D) => void;
export function canvas(w: number, h: number, paint: Paint): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  paint(ctx);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Fine grain and staggered ends are baked once per finish. World UVs tie neighbouring tiles together. */
function finish(color: number, kind: 'oak' | 'plaster' | 'slate'): THREE.Material {
  const map = canvas(512, 512, (c) => {
    let seed = 4702;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#eee8df';
    c.fillRect(0, 0, 512, 512);
    if (kind === 'oak') {
      for (let y = 0; y < 512; y += 64) {
        c.fillStyle = 'rgba(56, 12, 0, ' + random() * 0.22 + ')';
        c.fillRect(0, y, 512, 64);
        c.fillStyle = '#351806';
        c.fillRect(0, y, 512, 2);
        c.fillRect(Math.floor(random() * 512), y, 2, 64);
        for (let j = 0; j < 280; j++) {
          const z = y + random() * 64;
          c.strokeStyle = 'rgba(80, 30, 0, ' + random() * 0.17 + ')';
          const x = random() * 608 - 96;
          c.beginPath();
          c.moveTo(x, z);
          c.quadraticCurveTo(x + 60, z - 3 + random() * 6, x + 120, z);
          c.stroke();
        }
      }
    }
    if (kind === 'slate') {
      c.strokeStyle = '#77716c';
      for (let i = 0; i < 4; i++) c.strokeRect((i % 2) * 256, Math.floor(i / 2) * 256, 256, 256);
    }
    for (let j = 0; j < 36000; j++) {
      c.fillStyle = j % 2 ? '#0000001f' : '#ffffff66';
      c.fillRect(random() * 512, random() * 512, 1.8, 1.8);
    }
  });
  if (map) {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(0.6, 0.6);
  }
  return new THREE.MeshStandardMaterial({ color, map, roughness: kind === 'slate' ? 0.29 : 0.77 });
}

/** Shared, room-local palette. Merged by the level, with only animated leaves left dynamic. */
export class Decor {
  readonly b = new PieceBuilder();
  private readonly palette = new Map<number, THREE.Material>();
  private readonly changes: ((f: Flags, t: number) => void)[] = [];
  constructor() {
    this.b.on('road:state', (payload) => {
      const { flags, time } = payload as { flags: Flags; time: number };
      this.state(flags, time);
    });
  }
  state(flags: Flags, t: number) {
    for (const change of this.changes) change(flags, t);
  }
  on(change: (f: Flags, t: number) => void) {
    this.changes.push(change);
  }
  mat(color: number) {
    if (!this.palette.has(color)) {
      const material = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
      material.userData.flat = true;
      this.palette.set(color, material);
    }
    return this.palette.get(color)!;
  }
  glow(color: number) {
    const key = color + 0x1000000;
    if (!this.palette.has(key)) this.palette.set(key, new THREE.MeshBasicMaterial({ color }));
    return this.palette.get(key)!;
  }
  readonly dark = this.mat(0x222029);
  readonly brass = new THREE.MeshStandardMaterial({ color: 0xb18146, metalness: 0.46, roughness: 0.34 });
  readonly ivory = this.mat(0xe9dfc5);
  readonly rust = this.mat(0xbe552f);
  readonly teal = this.mat(0x346165);
  readonly glass = new THREE.MeshStandardMaterial({
    color: 0xa7ecff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.14,
    depthWrite: false,
  });
  private oak?: THREE.Material;
  private paint?: THREE.Material;
  get wood() {
    return (this.oak ??= finish(0x996344, 'oak'));
  }
  get plaster() {
    return (this.paint ??= finish(0xe7d6b6, 'plaster'));
  }

  box(m: THREE.Material, x: number, y: number, z: number, w: number, h: number, depth: number, bevel = 0) {
    return this.b.add(bevel ? rounded(w, h, depth, bevel, 1) : new THREE.BoxGeometry(w, h, depth), m, at(x, y, z));
  }
  solid(m: THREE.Material, x: number, y: number, z: number, w: number, h: number, depth: number, bevel = 0) {
    this.b.solidC(x, y, z, w, h, depth);
    return this.box(m, x, y, z, w, h, depth, bevel);
  }
  tube(m: THREE.Material, a: Vec3, b: Vec3, r: number) {
    return this.b.add(cylinderBetween(new THREE.Vector3(...a), new THREE.Vector3(...b), r), m);
  }
  can(m: THREE.Material, x: number, y: number, z: number, r: number, h: number, top = r) {
    return this.b.add(new THREE.CylinderGeometry(top, r, h, 18), m, at(x, y, z));
  }
  label(text: string, x: number, y: number, z: number, w: number, h: number, bg = '#192532', ink = '#fff1d0', yaw = 0) {
    const map = canvas(512, 192, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 512, 192);
      c.fillStyle = ink;
      c.font = 'bold 66px monospace';
      c.textAlign = 'center';
      c.fillText(text, 256, 121, 470);
    });
    return this.b.add(
      new THREE.PlaneGeometry(w, h),
      map ? new THREE.MeshBasicMaterial({ map }) : this.dark,
      at(x, y, z, 0, yaw),
    );
  }
  toggle(part: THREE.Object3D, show: (f: Flags) => boolean) {
    this.b.dynamic(part);
    part.visible = show({});
    this.on((f) => {
      part.visible = show(f);
    });
  }
}

export const floor: PieceDef = {
  id: 'floor_road',
  family: 'structure',
  footprint: [1, 1],
  generate(p) {
    const b = new PieceBuilder();
    b.add(
      new THREE.BoxGeometry(4, 0.14, 4),
      finish(p.paving ? 0x5c6475 : 0xbe9164, p.paving ? 'slate' : 'oak'),
      at(0, -0.07, 0),
    );
    b.solid(-2, -0.14, -2, 2, 0, 2, p.paving ? 'concrete' : 'rubber');
    return b.build();
  },
};
export const ceiling: PieceDef = {
  id: 'ceiling_road',
  family: 'structure',
  footprint: [1, 1],
  generate(p) {
    const d = new Decor();
    if (!p.outside) d.solid(d.ivory, 0, 3.26, 0, 4, 0.12, 4);
    return d.b.build();
  },
};
export const wall: PieceDef = {
  id: 'wall_road',
  family: 'structure',
  footprint: [1, 1],
  generate(p) {
    const d = new Decor();
    const paint = p.tile ? d.teal : d.plaster;
    if (p.window) {
      d.solid(paint, 0, 0.42, -1.88, 4, 0.84, 0.24);
      d.solid(paint, 0, 3, -1.88, 4, 0.4, 0.24);
      for (const x of [-1.88, 1.88]) d.solid(paint, x, 1.82, -1.88, 0.24, 2, 0.24);
      d.box(d.glass, 0, 1.82, -1.88, 3.6, 2, 0.025);
      d.b.solid(-1.8, 0.84, -1.91, 1.8, 2.8, -1.85, undefined, 'glass');
      d.box(d.wood, 0, 0.86, -1.81, 3.64, 0.06, 0.34);
      for (const x of [-1.74, -0.66, 0.66, 1.74]) d.box(d.ivory, x, 1.82, -1.82, 0.08, 2, 0.12);
      for (const y of [0.91, 2.35, 2.76]) d.box(d.ivory, 0, y, -1.82, 3.5, 0.07, 0.12);
    } else {
      d.solid(paint, 0, 1.6, -1.88, 4, 3.3, 0.24);
      d.box(d.ivory, 0, 0.14, -1.73, 4, 0.28, 0.06);
      d.box(d.wood, 0, 0.29, -1.72, 4, 0.025, 0.07);
    }
    d.box(d.ivory, 0, 3.11, -1.72, 4, 0.18, 0.08);
    return d.b.build();
  },
};
