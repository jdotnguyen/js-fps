import * as THREE from 'three';
import { canvasTexture } from './subDescentTextures.ts';

/** Steel sheets milled for the two Episode 2 film sets. Keep the grime at the joints and
 * around breaks in the paint. Map a whole assembly at once so its panels never share a scratch. */
export function rolledSteel(name: string, paint: string, textureSize = 1024): THREE.MeshStandardMaterial {
  const map = canvasTexture(textureSize, textureSize, (g, w, h, rng) => {
    g.fillStyle = paint;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      const x = rng.range(0, w);
      const y = rng.range(0, h);
      const r = rng.range(0.009, 0.122) * w;
      const mottling = g.createRadialGradient(x, y, 0, x, y, r);
      mottling.addColorStop(0, rng.pick(['#0d0b0895', '#eab88337', '#391f1368', '#15252860']));
      mottling.addColorStop(1, '#00000000');
      g.fillStyle = mottling;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < w * 48; i++) {
      g.fillStyle = i % 3 === 0 ? '#fff4da45' : '#12111054';
      g.fillRect(rng.range(0, w), rng.range(0, h), rng.range(0.5, 2), rng.range(0.5, 2));
    }
    for (let i = 0; i < w; i++) {
      const x = rng.range(0, w);
      const y = rng.range(0, h);
      if (i % 7 === 0) {
        const drip = g.createLinearGradient(0, y, 0, y + 80);
        drip.addColorStop(0, '#2d170ea0');
        drip.addColorStop(1, '#683a2200');
        g.fillStyle = drip;
        g.fillRect(x, y, rng.range(1, 6), 80);
      }
      for (let j = 0; j < 7; j++) {
        const u = x + rng.range(-7, 7);
        const v = y + rng.range(-3, 3);
        g.fillStyle = '#170f0ba8';
        g.fillRect(u, v, 2, 1.5);
        g.fillStyle = rng.pick(['#ca8e4e7a', '#eadaba48', '#83431f80']);
        g.fillRect(u, v + 1, rng.range(1, 2.6), rng.range(0.5, 1.3));
      }
    }
  }, name);
  return new THREE.MeshStandardMaterial({
    map, roughness: 0.56, metalness: 0.24, bumpMap: map, bumpScale: 0.00065,
    emissiveMap: map, emissive: 0xffd6b4, emissiveIntensity: 0.045,
  });
}

/** Project sheet space onto a piece's three dominant planes. All parts must already
 * have their local transforms baked into their vertices. */
export function sheetUV(g: THREE.BufferGeometry, span: number, centre: THREE.Vector3): void {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const x = (p.getX(i) - centre.x) / span;
    const y = (p.getY(i) - centre.y) / span;
    const z = (p.getZ(i) - centre.z) / span;
    const axial = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
    const top = Math.abs(n.getY(i)) > 0.7;
    uv.setXY(i, 0.5 + (axial && !top ? z : x), 0.5 + (top ? z : y));
  }
}
