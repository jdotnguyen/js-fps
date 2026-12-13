import * as THREE from 'three';
import { RADIO } from '../../world/kit/stationRadio.ts';

/**
 * The volume readout Okafor turns down on his handheld (ep03-rootworks-to-relay D2): five rising green bars on a dark
 * display, laid just over the radio's own screen. It belongs to the viewmodel's radio alone, with its own materials, so
 * the radio in a hand or on a table (world kit, Episode 2) keeps its lit screen. Nothing shows until a volume is set.
 */

export const RADIO_BARS = 5;

export interface RadioDisplay {
  readonly root: THREE.Group;
  /** Show `bars` of the five (0: the display is off, a blank screen), or null for the radio's own screen again. */
  set(bars: number | null): void;
}

export function makeRadioDisplay(): RadioDisplay {
  // The radio's screen: 38 x 18 mm, 38 mm up its front face (-Z), 1 mm proud of the body (stationRadio.ts).
  const front = -RADIO.d / 2 - 0.001;
  const root = new THREE.Group();
  root.name = 'radio_volume';
  root.position.set(0, 0.038, front);
  root.visible = false;
  const add = (name: string, w: number, h: number, x: number, y: number, z: number, mat: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), mat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  add('radio_volume_glass', 0.0384, 0.0184, 0, 0, -0.0004, new THREE.MeshStandardMaterial({ color: 0x030504, roughness: 0.45 }));
  const lit = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x32da06, emissiveIntensity: 0.68, roughness: 1 });
  // Moulded speaker ribs and recessed bezel, local to this close-up.
  const trim = new THREE.MeshStandardMaterial({ color: 0x191d1d, metalness: 0.38, roughness: 0.43 });
  const detail = (w: number, h: number, x: number, y: number): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.0014), trim);
    mesh.position.set(x, y, -0.0008);
    mesh.frustumCulled = false;
    root.add(mesh);
  };
  for (const side of [-1, 1]) {
    detail(0.044, 0.0022, 0, side * 0.0105);
    detail(0.0022, 0.019, side * 0.0207, 0);
  }
  for (let i = 0; i < 10; i++) detail(0.046, 0.0023, 0, -0.039 - i * 0.0053);
  const bars = Array.from({ length: RADIO_BARS }, (_, i) => {
    const h = 0.0046 + i * 0.0021;
    // Seen from the front, the viewer's left is the radio's +X: the shortest bar goes there. All stand on one line.
    return add(`radio_volume_bar_${i + 1}`, 0.0042, h, (2 - i) * 0.0064, -0.0068 + h / 2, -0.0008, lit);
  });
  return {
    root,
    set(n) {
      root.visible = n !== null;
      const shown = n === null ? 0 : Math.max(0, Math.min(RADIO_BARS, Math.round(n)));
      bars.forEach((bar, i) => (bar.visible = i < shown));
    },
  };
}
