import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { veneer } from './coffeeTable.ts';
import { canvasTexture } from './relayPrint.ts';
import { at, rounded } from './geom.ts';
import { boolParam, numParam, PieceBuilder, type PieceDef } from './types.ts';
import { venetianBlind } from './venetianBlind.ts';
import { brass, gasket } from './wallDisplay.ts';
import { frameBolt, glazingBead } from './windowFrames.ts';

let privacyMap: THREE.Texture | undefined;

/** A diffuse view behind reeded glass. The bright pools also drive the reflected light on polished floors. */
export function privacyPane() {
  privacyMap ??= canvasTexture(1024, 448, c => {
    const rng = new Rng('reeded-glass');
    const falloff = c.createLinearGradient(0, 0, 0, 448);
    falloff.addColorStop(0, '#192b32'); falloff.addColorStop(0.46, '#55727d'); falloff.addColorStop(1, '#60452f');
    c.fillStyle = falloff; c.fillRect(0, 0, 1024, 448);
    c.save();
    c.filter = 'blur(9px)';
    for (const x of [24, 324, 507, 721, 978]) {
      c.fillStyle = '#101c22bf'; c.fillRect(x, -20, 31, 510);
    }
    for (const y of [32, 89, 354]) {
      c.fillStyle = '#0b181e97'; c.fillRect(-20, y, 1080, 22);
    }
    c.fillStyle = '#d4f3f1d0';
    for (const x of [317, 447, 547]) c.fillRect(x, 68 + 0.24 * x, 63, 11);
    c.restore();
    for (const [x, y, r] of [[136, 237, 196], [857, 148, 191], [808, 382, 138]] as const) {
      const glow = c.createRadialGradient(x, y, 4, x, y, r);
      glow.addColorStop(0, '#fff6c5'); glow.addColorStop(0.16, '#ffd786');
      glow.addColorStop(0.42, '#ffac54de'); glow.addColorStop(1, '#f38c3000');
      c.fillStyle = glow; c.fillRect(0, 0, 1024, 448);
    }
    // Diffuse silhouettes of the corridor jambs and reflected ceiling strips behind the flutes.
    c.save();
    c.filter = 'blur(7px)';
    c.fillStyle = '#131e27a1';
    for (const x of [79, 244, 767, 940]) c.fillRect(x, -25, 13, 500);
    c.fillRect(0, 334, 1024, 11);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#d6fffaaf';
      c.fillRect(343 + 41 * i, 94 + 22 * i, 109 - 20 * i, 7);
    }
    c.restore();
    // Small changes of density and fine stipple break up the vertical flutes.
    for (let x = 0; x < 1024; x += 6) {
      c.fillStyle = '#fffbe71b'; c.fillRect(x, 0, 1.5, 448);
      c.fillStyle = '#1019161f'; c.fillRect(x + 4, 0, 1.5, 448);
    }
    for (let i = 0; i < 15000; i++) {
      c.fillStyle = i % 2 ? '#fffde211' : '#0f233017';
      c.fillRect(rng.next() * 1024, rng.next() * 448, 1, rng.range(1, 3));
    }
  });
  return new THREE.MeshStandardMaterial({
    color: 0x5b5b5b, map: privacyMap, roughness: 0.92, emissiveMap: privacyMap,
    emissive: 0xffffff, emissiveIntensity: 0.39,
  });
}

/** The supplied pane can be powered by a scene. The trim and blind always join the static room batch. */
export function privacyWindow(b: PieceBuilder, centre: THREE.Vector3, size: THREE.Vector2,
  pane: THREE.MeshStandardMaterial, blind = true) {
  const w = size.x, h = size.y;
  const f = at(centre.x, centre.y, centre.z, 0, Math.PI);
  const place = (x: number, y: number, z: number) => f.clone().multiply(at(x, y, z));
  const walnut = veneer('walnut');
  b.add(rounded(w + 0.152, h + 0.156, 0.143, 0.024, 1), gasket, place(0, 0, -0.075));
  b.dynamic(b.add(new THREE.PlaneGeometry(w, h), pane, f));
  glazingBead(b, place(0, 0, 0.032), w, h, 0.09, 0.031, walnut, brass);
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + 0.036);
    b.add(rounded(0.078, h + 0.04, 0.177, 0.01, 1), walnut, place(x, 0, -0.016));
    b.add(rounded(0.016, h, 0.011, 0.004, 1), brass, place(x, 0, 0.073));
    for (const y of [-0.41, 0, 0.41]) frameBolt(b, place(x, y * h, 0.08), brass);
    const cy = side * (h / 2 + 0.037);
    const lip = side < 0 ? 0.118 : 0.103;
    b.add(rounded(w + 0.19, 0.086, 0.245, 0.013, 1), walnut, place(0, cy, lip - 0.123));
    b.add(rounded(w + 0.147, 0.024, 0.014, 0.005, 1), gasket, place(0, cy, lip));
    b.add(new THREE.BoxGeometry(w + 0.135, 0.007, 0.006), brass, place(0, cy, lip + 0.008));
    for (const s of [-1, 1]) frameBolt(b, place(s * (w / 2 + 0.031), cy, lip + 0.012), brass);
  }
  if (blind) venetianBlind(b, place(0, 0, 0.052), w - 0.076, h - 0.018, true);
}

export const privacyWindowProp: PieceDef = {
  id: 'privacy_window', family: 'prop', footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const pane = privacyPane();
    privacyWindow(b, new THREE.Vector3(0, numParam(p, 'y', 1.98), -0.15),
      new THREE.Vector2(numParam(p, 'width', 3.69), numParam(p, 'height', 1.52)), pane, boolParam(p, 'blind', true));
    return b.build();
  },
};
