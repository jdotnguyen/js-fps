import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { flashingState } from '../../../../render/flashing.ts';
import type { PieceBuilder } from '../../types.ts';
import type { Finish } from './finish.ts';

// Project the narrow opening of the ruby reflector across the switchgear's enamel.
// All seven bays use continuous Z/Y coordinates. The shared pooled spots still cast
// moving shadows and catch the actual edges, levers, dials, deck and pipes.
export function reflector(pb: PieceBuilder, cabinets: THREE.Group, f: Finish) {
  const w = 768, h = 256;
  const pixels = new Uint8Array(4 * w * h);
  const grain = new Rng('W6 mirror polish');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const line = Math.abs(v - (0.333 + u * 0.93));
      const edge = 1 - THREE.MathUtils.smoothstep(line, 0.049, 0.135);
      const rail = Math.abs(((u + v * 0.11) * 24) % 1 - 0.5);
      const shade = u < 0.53 && rail < 0.076 ? 0.27 : 1;
      const taper = THREE.MathUtils.smoothstep(u, 0, 0.23) * (1 - THREE.MathUtils.smoothstep(u, 0.73, 0.93));
      const beam = edge * shade * taper * grain.range(0.74, 1);
      const d = 4 * (y * w + x);
      // Only the projected light moves. The chipped paint and its grit use
      // the stationary colour/bump texture, including on the two end returns.
      const base = 5;
      pixels[d] = base + 142 * beam;
      pixels[d + 1] = base + 4 * beam;
      pixels[d + 2] = base + 2 * beam;
      pixels[d + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, w, h);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.offset.x = 1;
  map.needsUpdate = true;
  const faces = new Map<string, THREE.MeshStandardMaterial>();
  cabinets.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const old = child.material as THREE.MeshStandardMaterial;
    if (!['switchgearOlive', 'switchgearSlate', 'switchgearPutty'].includes(old.name)) return;
    let paint = faces.get(old.name);
    if (!paint) {
      paint = f.enamel.clone();
      paint.name = old.name;
      paint.color.copy(old.color);
      paint.metalness = 0.31;
      paint.roughness = 0.38;
      paint.emissive.set(0xffffff);
      paint.emissiveIntensity = 0.92;
      paint.emissiveMap = map;
      faces.set(old.name, paint);
    }
    const g = child.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position'), normal = g.getAttribute('normal'), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      // Fold 45 cm of the atlas around each end. Projecting the front onto
      // perpendicular faces stretches individual texels into long stripes.
      const depth = pos.getX(i) - 73.34;
      const u = (pos.getZ(i) - 53.77 + normal.getZ(i) * depth) / 7.62;
      const v = (pos.getY(i) - normal.getY(i) * depth) / 2.2;
      uv.setXY(i, u, v);
    }
    child.material = paint;
  });
  let lit = false;
  function alarm(on: boolean) {
    lit = on;
    if (!lit) map.offset.x = 1;
    if (f.deck.emissiveMap) f.deck.emissiveMap.offset.x = lit ? 0.5 : 0;
  }
  pb.on('wing:sirens', e => alarm((e as { on?: boolean } | undefined)?.on === true));
  pb.on('level:reset', () => alarm(false));
  pb.tick(t => {
    // The same speed and accessibility setting as transit_rotating_beacon.
    const phase = t * (flashingState.reduced ? 2.1 : 4.2) + 2;
    map.offset.x = lit ? 0.158 + 0.155 * Math.sin(phase) : 1;
  });
}
