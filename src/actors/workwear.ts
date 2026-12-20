import * as THREE from 'three';
import { paint, type BodyGeometry, type Look } from './bodyGeometry.ts';
import { fbm3 } from './noise3.ts';
import { styleHair } from './workwearHair.ts';
import { foldCloth, sculptFace } from './workwearSculpt.ts';

/** Tint only the instance's cloned vertices. The same bodies appear clean elsewhere in the station. */
export function dressWorkwear(body: BodyGeometry, style: NonNullable<Look['workwear']>): void {
  const trench = style === 'trench';
  const coat = trench ? 'PackedMaterial001' : 'model_body';
  const face = trench ? 'PackedMaterial001' : 'Base_M_D';
  if (!body.surfaces?.[coat]) return;
  const tint = new THREE.Color();
  for (const { bone, surface, geometry } of body.parts) {
    if (!surface) continue;
    if (surface === (trench ? 'PackedMaterial0mat_001' : 'eyeball_l')) {
      // Seat the irises under the upper lid. Leave Elias's eye material intact
      // so that the infection can still cloud it over.
      const pos = geometry.getAttribute('position'), colors = geometry.getAttribute('color');
      for (let i = 0; i < pos.count; i++) {
        if (trench) pos.setY(i, pos.getY(i) - 0.0022);
        const shade = trench ? 0.9 : 0.62 - 0.28 * THREE.MathUtils.smoothstep(pos.getY(i), 0.06, 0.068);
        colors.setXYZ(i, shade, shade, shade);
      }
      continue;
    }
    const cloth = surface === coat && /^(chest|spine|pelvis|upperArm_|foreArm_|thigh_)/.test(bone);
    const head = bone === 'head' && surface === face;
    const hair = trench && surface === 'PackedMaterial002';
    if (!cloth && !head && !hair) continue;
    if (cloth) foldCloth(geometry, bone, trench);
    if (head) sculptFace(geometry, trench);
    const pos = geometry.getAttribute('position'), color = geometry.getAttribute('color');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      tint.fromBufferAttribute(color, i);
      if (head) {
        // Keep the eyes and lips clear. Shade the hollows below the eyes and the hairline.
        const dx = (Math.abs(x) - 0.033) / 0.025, dy = (y - (trench ? 0.051 : 0.044)) / 0.013;
        const tired = z < -0.085 ? Math.exp(-dx * dx - dy * dy) : 0;
        const brow = THREE.MathUtils.smoothstep(y, 0.094, 0.135);
        tint.multiplyScalar(0.95 - brow * 0.28 - tired * 0.32);
        tint.g *= 1 - tired * 0.22;
      } else if (hair) {
        tint.multiplyScalar(0.39);
      } else {
        const grain = fbm3(x * 22, y * 16, z * 25, 47);
        const cuff = bone.startsWith('foreArm_') && y < -0.16;
        const knee = bone.startsWith('thigh_') && y < -0.3;
        const rub = (cuff || knee ? 0.3 : 0.09) * (1 + grain);
        tint.multiplyScalar(0.94 - rub + grain * 0.24);
        tint.b *= 1 - rub * 0.44;
        if (trench && bone === 'upperArm_R') {
          // Dark, damp wool around the injury. The gauze is fitted separately after treatment.
          const soaked = 1 - THREE.MathUtils.smoothstep(Math.abs(y + 0.16) + grain * 0.04, 0.03, 0.098);
          tint.multiplyScalar(1 - soaked * 0.71);
          tint.g *= 1 - soaked * 0.46;
        }
      }
      color.setXYZ(i, tint.r, tint.g, tint.b);
    }
  }

  if (trench) styleHair(body);
  // The enamel pin rides the lapel in chest space and merges into the regular body draw.
  const angle = trench ? new THREE.Euler(0.54, 0.52, -0.04) : new THREE.Euler(0.2, 0.06, 0.08);
  const pin = (w: number, h: number, d: number, x: number, y: number, z: number, ink: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.deleteAttribute('uv');
    g.translate(x, y, z).applyQuaternion(new THREE.Quaternion().setFromEuler(angle));
    if (trench) g.translate(-0.096, 0.143, -0.158);
    else g.translate(-0.092, 0.136, -0.211);
    body.parts.push({ bone: 'chest', layer: 'body', geometry: paint(g, (_, c) => {
      c.setHex(ink);
      return 0;
    }) });
  };
  pin(0.078, 0.032, 0.012, 0, 0, 0, 0xc3a36b);
  pin(0.072, 0.026, 0.003, 0, 0, -0.007, 0x173435);
  pin(0.012, 0.018, 0.002, 0.025, 0, -0.009, 0xe5c17d);
  pin(0.039, 0.004, 0.002, -0.009, 0.004, -0.009, 0xdad4b9);
  pin(0.027, 0.002, 0.002, -0.003, -0.004, -0.009, 0xb5aa87);
}
