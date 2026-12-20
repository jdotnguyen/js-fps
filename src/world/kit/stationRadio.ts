import * as THREE from 'three';
import { rounded } from './geom.ts';

/**
 * The handheld station radio Hale gives Josh on the dock (research-wing spec, ep02 arrival): a dark plastic body, a rubber
 * stub antenna, a lit channel display and a speaker grille. One model for the radio in Hale's hand (ai/carriedProps.ts)
 * and the one Josh brings up into view (render/viewmodel).
 */

/** Body size, metres: width, height (the long axis), depth. */
export const RADIO = { w: 0.062, h: 0.135, d: 0.036, radius: 0.008 };

let mats: { body: THREE.Material; rubber: THREE.Material; screen: THREE.Material; grille: THREE.Material } | null = null;
function materials(): NonNullable<typeof mats> {
  mats ??= {
    body: new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.6, metalness: 0.05 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9, metalness: 0 }),
    screen: new THREE.MeshStandardMaterial({ color: 0x0b1510, emissive: 0x5cff9a, emissiveIntensity: 0.9, roughness: 0.3 }),
    grille: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.8, metalness: 0.2 }),
  };
  return mats;
}

/**
 * A station radio in its own frame: centred on its body, long axis +Y, the display and grille on its front (-Z). Its
 * materials are shared between radios: a holder that disposes materials gives it clones first.
 */
export function makeStationRadio(): THREE.Group {
  const m = materials();
  const g = new THREE.Group();
  g.name = 'station_radio';
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
  };
  add(rounded(RADIO.w, RADIO.h, RADIO.d, RADIO.radius), m.body, 0, 0, 0);
  add(new THREE.CylinderGeometry(0.007, 0.009, 0.075, 8), m.rubber, RADIO.w * 0.28, RADIO.h / 2 + 0.037, 0.004);
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10), m.rubber, -RADIO.w * 0.25, RADIO.h / 2 + 0.006, 0);
  add(new THREE.PlaneGeometry(0.038, 0.018).rotateY(Math.PI), m.screen, 0, 0.038, -RADIO.d / 2 - 0.001);
  add(new THREE.PlaneGeometry(0.044, 0.05).rotateY(Math.PI), m.grille, 0, -0.025, -RADIO.d / 2 - 0.001);
  return g;
}
