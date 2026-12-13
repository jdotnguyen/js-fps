import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';

// One unwrapped run per substrate. A stock tile repeats too visibly along a 12 m sightline.
// The same roller tracks, crushed paint and heel marks drive colour, bumps and gloss.
function coating(deck: boolean) {
  const w = 1536, h = 512;
  const rng = new Rng(deck ? 'W6 rubbed deck' : 'W6 pressure paint');
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b5b5b5';
  ctx.fillRect(0, 0, w, h);
  for (const pitch of [128, 49, 17, 6, 2]) {
    const field = document.createElement('canvas');
    field.width = Math.ceil(w / pitch);
    field.height = Math.ceil(h / pitch);
    const g = field.getContext('2d')!;
    const pixels = g.createImageData(field.width, field.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const grey = rng.next() * 255;
      pixels.data.set([grey, grey, grey, 255], i);
    }
    g.putImageData(pixels, 0, 0);
    ctx.globalAlpha = pitch < 10 ? 0.18 : 0.27;
    ctx.drawImage(field, 0, 0, w, h);
  }
  for (let i = 0; i < 1900; i++) {
    ctx.beginPath();
    let x = rng.next() * w, y = rng.next() * h;
    ctx.moveTo(x, y);
    const angle = deck || rng.chance(0.42) ? rng.next() * 6.28 : Math.PI / 2;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let j = 0; j < 8; j++) {
      const stride = rng.range(0.3, 3);
      ctx.lineTo(x += dx * stride + rng.range(-0.5, 0.5), y += dy * stride + rng.range(-0.4, 0.4));
    }
    ctx.strokeStyle = rng.chance(0.28) ? '#f8edce' : '#291912';
    ctx.lineWidth = 0.4 + rng.next() ** 4 * (deck ? 1.8 : 3);
    ctx.globalAlpha = 0.1 + rng.next() ** 4 * 0.74;
    ctx.stroke();
  }
  // Broken arcs of primer flecked off by tools and cases striking the paint.
  for (let i = 0; i < 240; i++) {
    const x = rng.next() * w, y = rng.next() * h;
    const length = rng.range(4, 55);
    const angle = rng.range(0, Math.PI);
    for (let j = 0; j < length; j += rng.range(0.4, 4)) {
      const dx = x + j * Math.cos(angle), dy = y + j * Math.sin(angle) + rng.range(-1, 1);
      ctx.globalAlpha = rng.range(0.4, 0.9);
      ctx.fillStyle = '#261d14';
      ctx.fillRect(dx, dy, 2.2, 1.7);
      ctx.fillStyle = '#ffd89e';
      ctx.fillRect(dx, dy + 1.3, 1.8, 1.1);
    }
  }
  ctx.globalAlpha = 1;
  const field = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < field.data.length; i += 4) {
    const grit = rng.range(-12, 12);
    for (let c = i; c < i + 3; c++) field.data[c] = field.data[c]! + grit;
  }
  ctx.putImageData(field, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

// Baked diffuse bounce on the worn resin. Each half covers all three floor cells.
// The clean half is also used when the beacon is off. The same pits and heel marks
// that catch the overhead lights break up the long, grazing reflections.
function resinLight(resin: THREE.CanvasTexture) {
  const c = resin.image as HTMLCanvasElement;
  const { width: w, height: h } = c;
  const field = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out = new Uint8ClampedArray(8 * w * h);
  for (let j = 0; j < h; j++) {
    const x = 74 - 4 * j / h;
    for (let i = 0; i < w; i++) {
      const z = 50 + 12 * i / w;
      const wear = field[4 * ((h - 1 - j) * w + i)]! / 144;
      const sheen = Math.min(5, wear ** 5);
      const u = x + 0.095 * (wear - 1);
      const warm = sheen * Math.exp(-(((u - 72) / 0.19) ** 2 + ((z - 51.92) / 2.05) ** 2));
      const band = (z - 54.54) / 2.76;
      const slats = Math.abs((u * 3.43 - z * 0.56) % 1 - 0.5);
      const shadow = 0.47 + 0.53 * THREE.MathUtils.smoothstep(slats, 0.021, 0.17);
      const red = sheen * shadow * (Math.exp(-(((u - 72.74) / 0.127) ** 2 + band ** 2)) * 38
        + Math.exp(-(((u - 72.82) / 0.49) ** 2 + band ** 2)) * 11
        + Math.exp(-(((u - 73.12) / 0.09) ** 2 + ((z - 55.5) / 1.33) ** 2)) * 7);
      const p = 4 * (j * w * 2 + i);
      const glow = 3.4 * wear;
      out[p] = glow + 14 * warm;
      out[p + 1] = glow + 5 * warm;
      out[p + 2] = glow + 1.5 * warm;
      out[p + 3] = 255;
      out[p + 4 * w] = out[p]! + red;
      out[p + 4 * w + 1] = out[p + 1]!;
      out[p + 4 * w + 2] = out[p + 2]!;
      out[p + 4 * w + 3] = 255;
    }
  }
  const light = new THREE.DataTexture(new Uint8Array(out.buffer), w * 2, h);
  light.repeat.x = 0.5;
  light.minFilter = THREE.LinearMipmapLinearFilter;
  light.magFilter = THREE.LinearFilter;
  light.generateMipmaps = true;
  light.anisotropy = 4;
  light.needsUpdate = true;
  return light;
}

function foundry() {
  // The headless level builder provides a lightweight document and a draw-only
  // canvas stub. It has no pixel buffers and needs only the material parameters.
  const raster = typeof document !== 'undefined' && typeof ImageData !== 'undefined';
  const paint = raster ? coating(false) : null;
  const resin = raster ? coating(true) : null;
  function cast(name: string, color: number, metalness: number, roughness: number, bounce: number, bare = false) {
    const map = bare ? null : name === 'deck' ? resin : paint;
    const mat = new THREE.MeshStandardMaterial({
      color, metalness, roughness, map, bumpMap: map, bumpScale: name === 'deck' ? 0.05 : 0.023,
      emissive: color, emissiveMap: map, emissiveIntensity: bounce,
    });
    mat.name = 'W6-' + name;
    if (map) mat.userData.keepUvs = true;
    return mat;
  }
  const deck = cast('deck', 0x77777b, 0.25, 0.275, 0.115);
  if (resin) {
    deck.emissiveMap = resinLight(resin);
    deck.emissive.set(0xffffff);
    deck.emissiveIntensity = 0.82;
  }
  return {
    deck,
    enamel: cast('olive', 0x9c9b84, 0.29, 0.48, 0.175),
    rail: cast('rail', 0x51655f, 0.28, 0.51, 0.164),
    hatch: cast('hatch', 0x766f6b, 0.41, 0.45, 0.157),
    iron: cast('iron', 0x625d57, 0.55, 0.54, 0.105, true),
    edge: cast('nickel', 0xaca494, 0.68, 0.36, 0.077, true),
    copper: cast('supply', 0xc27a4e, 0.64, 0.32, 0.091, true),
    rubber: cast('gasket', 0x212627, 0.1, 0.78, 0.02, true),
    brass: cast('brass', 0xc39855, 0.69, 0.32, 0.083, true),
  };
}

export type Finish = ReturnType<typeof foundry>;
const caches = new WeakMap<Materials, Finish>();

export function finishes(m: Materials): Finish {
  let result = caches.get(m);
  if (!result) {
    result = foundry();
    caches.set(m, result);
  }
  return result;
}

// u follows the run, v the height (or cross-deck position). The atlas has no repeat wrap.
export function unwrap(g: THREE.BufferGeometry, u: number, v: number, horizontal = false) {
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (u + pos.getX(i)) / 12, (v + (horizontal ? pos.getZ(i) : pos.getY(i))) / 4);
  }
  return g;
}
