import * as THREE from 'three';
import { seatSlats } from '../../kit/conservatoryDressing.ts';
import { at, MergeBuilder } from '../../kit/geom.ts';

/** Soft contact under Giles, in the cons_bench walk target's frame (-Z forward).
 * His skin casts the directional shadow. Only show the small contacts while
 * seated, so the empty bench stays clean on arrival and after the split. */
export function benchContacts(room: THREE.Group, anchor: { pos: THREE.Vector3; yaw: number }) {
  const pixels = new Uint8Array(64 * 64 * 2);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const r = Math.hypot(x - 31.5, y - 31.5) / 32;
      pixels[(y * 64 + x) * 2 + 1] = Math.round(255 * (1 - THREE.MathUtils.smoothstep(r, 0.25, 1)));
    }
  }
  const map = new THREE.DataTexture(pixels, 64, 64, THREE.RGFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const shade = new THREE.MeshBasicMaterial({
    name: 'giles_contact', alphaMap: map, color: 0x130e09, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const batch = new MergeBuilder();
  // The right boot sits slightly farther out than the left.
  for (const [x, z, yaw] of [[-0.19, 0.25, 0.15], [0.2, 0.18, -0.16]] as const) {
    const sole = at(x, 0.002, z, 0, yaw).multiply(at(0, 0, 0, -Math.PI / 2));
    batch.add(new THREE.PlaneGeometry(0.25, 0.44), shade, sole);
    batch.add(new THREE.PlaneGeometry(0.47, 0.68), shade, sole);
  }
  // Follow each curved seat board separately, leaving air between slats.
  for (const { y, z, tilt } of seatSlats) {
    const strip = new THREE.PlaneGeometry(0.85, 0.068);
    const uv = strip.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + (z - 0.13 - strip.getAttribute('position').getY(i)) / 0.85);
    batch.add(strip, shade, at(0, y, 0.84 - z, 0, Math.PI).multiply(at(0, 0, 0, tilt)).multiply(at(0, 0, 0.019)));
  }
  const group = batch.build('conservatory_bench');
  group.position.copy(anchor.pos);
  group.rotation.y = anchor.yaw;
  group.visible = false;
  for (const child of group.children) child.castShadow = child.receiveShadow = false;
  room.add(group);
  let elapsed = 0;
  return {
    update(dt: number, sitting: boolean, bracing = false) {
      elapsed = sitting ? Math.min(1, elapsed + dt) : bracing ? Math.max(0, elapsed - dt) : 0;
      shade.opacity = 0.75 * THREE.MathUtils.smoothstep(elapsed, 0.53, 0.94);
      group.visible = shade.opacity > 0;
    },
    dispose() {
      group.removeFromParent();
      for (const child of group.children) if (child instanceof THREE.Mesh) child.geometry.dispose();
      shade.dispose();
      map.dispose();
    },
  };
}
