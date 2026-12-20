import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { canvasTex } from './conservatory.ts';

// The Island Tree scans share this sheet. Rectangles in 2048 px source space,
// with the last coordinate marking where the petiole meets the stem.
const blades = [
  [30, 34, 268, 795, 195], [330, 33, 369, 774, 563],
  [736, 55, 258, 690, 844], [1050, 95, 284, 652, 1216],
  [1407, 35, 277, 818, 1539], [26, 1282, 354, 730, 180],
  [438, 1172, 298, 876, 651], [852, 1220, 306, 828, 1011],
] as const;

// Four sprays in the upper half for distant leaf cards, eight individual
// blades below for folded leaves on the lower branches and trunk.
export function canopySprig(source: THREE.Texture | null): THREE.Texture {
  const tex = canvasTex(1536, 768, c => {
    const image = source?.image as HTMLImageElement | ImageBitmap | undefined;
    if (!image) return;
    const sheet = document.createElement('canvas');
    sheet.width = 1536;
    sheet.height = 384;
    const ctx = sheet.getContext('2d')!;
    blades.forEach(([x, y, w, h], i) => {
      const s = image.width / 2048;
      ctx.drawImage(image, x * s, y * s, w * s, h * s, i * 192 + 5, 5, 182, 374);
    });
    // The source has a black matte. Restore transparency once when building
    // the sheet, keeping the notches, mottling and fine veins of each scan.
    const pixels = ctx.getImageData(0, 0, sheet.width, sheet.height);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const green = d[i + 1]!;
      d[i + 3] = THREE.MathUtils.smoothstep(green, 9, 40) * 255;
      // Leaves shade each other most at the base. Keep the warm flecks
      // from the scans, with the lightest greens out towards the tips.
      const t = Math.floor(i / (sheet.width * 4)) / sheet.height;
      const light = 1.17 - .56 * t * t;
      d[i] = d[i]! * 1.04 * light;
      d[i + 1] = green * 1.17 * light;
      d[i + 2] = d[i + 2]! * 1.22 * light;
    }
    ctx.putImageData(pixels, 0, 0);
    c.drawImage(sheet, 0, 384);
    const rng = new Rng('conservatory:sprays');
    c.imageSmoothingQuality = 'high';
    for (let i = 0; i < 4; i++) {
      const mid = 384 * i + 192;
      c.strokeStyle = '#695326';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(mid, 381);
      c.lineTo(mid, 97);
      c.stroke();
      function leaf(y: number, side: number, span: number): void {
        const j = rng.int(0, blades.length - 1);
        const [x, , w, , stem] = blades[j]!;
        const width = span * rng.range(.4, .56);
        c.save();
        c.translate(mid, y);
        c.rotate(side * rng.range(.78, 1.3));
        c.drawImage(sheet, j * 192, 0, 192, 384, -width * (stem - x) / w, -span, width, span * 1.02);
        c.restore();
      }
      leaf(111, 0, 96);
      for (let row = 0; row < 5; row++) {
        for (const side of [-1, 1]) {
          leaf(152 + 51 * row + side * rng.range(3, 13), side, (55 + 26 * row) * rng.range(.87, 1.04));
        }
      }
    }
  });
  tex.name = 'dome_sprig';
  tex.anisotropy = 4;
  return tex;
}

/** Base and tip along the midrib in one blade's atlas cell. */
export function bladeAxis(i: number): number {
  const [x, , w, , stem] = blades[i]!;
  return (stem - x) / w;
}
