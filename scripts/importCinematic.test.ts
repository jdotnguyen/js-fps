// The post-credits scene's converted room and mask (scripts/import-cinematic.ts, openspec post-credits-two-weeks-before D4/D5).
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { NodeIO, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const file = (id: string): string => decodeURIComponent(new URL(`../public/assets/cinematic/${id}.glb`, import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const read = async (id: string) => new NodeIO().registerExtensions(ALL_EXTENSIONS).read(file(id));
const byMaterial = (prims: Primitive[], name: string): Primitive => {
  const p = prims.find((x) => x.getMaterial()?.getName() === name);
  assert.ok(p, `a primitive in ${name}`);
  return p;
};

/** Area of the level (within 2 cm) faces of a primitive, by height in 1 cm steps. */
function levelArea(p: Primitive): Map<number, number> {
  const pos = p.getAttribute('POSITION')!.getArray()!;
  const idx = p.getIndices()!.getArray()!;
  const out = new Map<number, number>();
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t]! * 3, idx[t + 1]! * 3, idx[t + 2]! * 3];
    const ys = [pos[a + 1]!, pos[b + 1]!, pos[c + 1]!];
    if (Math.max(...ys) - Math.min(...ys) > 0.02) continue;
    const ux = pos[b]! - pos[a]!, uz = pos[b + 2]! - pos[a + 2]!, vx = pos[c]! - pos[a]!, vz = pos[c + 2]! - pos[a + 2]!;
    const y = Math.round(((ys[0]! + ys[1]! + ys[2]!) / 3) * 100) / 100;
    out.set(y, (out.get(y) ?? 0) + Math.abs(ux * vz - uz * vx) / 2);
  }
  return out;
}
const widest = (m: Map<number, number>, lo = -Infinity, hi = Infinity): number =>
  [...m.entries()].filter(([y]) => y >= lo && y <= hi).sort((a, b) => b[1] - a[1])[0]![0];

test('loft16: in metres, under 2 MB, a 3.3 m room whose couch seat stands 0.35-0.45 m over the floor of the pit', async () => {
  assert.ok(statSync(file('loft16')).size < 2 * 1024 * 1024, `${statSync(file('loft16')).size} bytes`);
  const doc = await read('loft16');
  assert.equal(doc.getRoot().listCameras().length, 0, 'no cameras');
  assert.equal(doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'KHR_lights_punctual'), false, 'no lights');
  const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
  // The floor people stand on: the rug in the sunken middle of the room (the floor slab's rim along the walls is higher).
  const floor = widest(levelArea(byMaterial(prims, 'Material.002')));
  assert.ok(floor > 0.05 && floor < 0.15, `floor at ${floor}`);
  const ceiling = widest(levelArea(byMaterial(prims, 'Material.004')));
  assert.ok(ceiling - floor > 3.15 && ceiling - floor < 3.45, `ceiling ${(ceiling - floor).toFixed(2)} m over the floor`);
  const seat = widest(levelArea(byMaterial(prims, 'Material.008')), floor + 0.2, floor + 0.6);
  assert.ok(seat - floor >= 0.3 && seat - floor <= 0.45, `seat ${(seat - floor).toFixed(2)} m over the floor`);
  // The painting the masked man sits under (design D5): on the wall at z = -2.92, 1.34..2.90 m up.
  const painting = byMaterial(prims, 'Material.011').getAttribute('POSITION')!;
  assert.ok(Math.abs(painting.getMin([])[2]! + 2.9) < 0.1, `painting at z ${painting.getMin([])[2]}`);
  assert.ok(Math.abs(painting.getMin([])[1]! - 1.34) < 0.05 && Math.abs(painting.getMax([])[1]! - 2.9) < 0.05, 'painting height');
  // The lanterns and shoji keep their glow.
  assert.ok(byMaterial(prims, 'Material.005').getMaterial()!.getEmissiveTexture(), 'emissive map kept');
  for (const t of doc.getRoot().listTextures()) {
    assert.equal(t.getMimeType(), 'image/webp');
    const size = t.getSize()!;
    assert.ok(Math.max(...size) <= 1024, `${t.getName()} is ${size.join('x')}`);
  }
});

test('oni_mask: under 1 MB, metres, front -Z, pivot at the centre of its back, textures 512 px', async () => {
  assert.ok(statSync(file('oni_mask')).size < 1024 * 1024, `${statSync(file('oni_mask')).size} bytes`);
  const prims = (await read('oni_mask')).getRoot().listMeshes().flatMap((m) => m.listPrimitives());
  const shell = byMaterial(prims, 'Oni_Mask').getAttribute('POSITION')!;
  const [min, max] = [shell.getMin([]), shell.getMax([])];
  // A face-sized mask: about 25 cm across and 28 cm tall with its horns.
  assert.ok(max[0]! - min[0]! > 0.2 && max[0]! - min[0]! < 0.3, `width ${max[0]! - min[0]!}`);
  assert.ok(max[1]! - min[1]! > 0.22 && max[1]! - min[1]! < 0.32, `height ${max[1]! - min[1]!}`);
  // Pivot: centred across and up, on the back plane; the face reaches forward to -Z, and the strap runs back over the head.
  assert.ok(Math.abs(min[0]! + max[0]!) < 0.002 && Math.abs(min[1]! + max[1]!) < 0.002, 'centred');
  assert.ok(Math.abs(max[2]!) < 0.001, `back at z ${max[2]}`);
  assert.ok(min[2]! < -0.15, `front at z ${min[2]}`);
  assert.ok(byMaterial(prims, 'Strap').getAttribute('POSITION')!.getMax([])[2]! > 0.03, 'the strap runs behind the back plane');
  for (const p of prims) {
    for (const t of [p.getMaterial()!.getBaseColorTexture(), p.getMaterial()!.getNormalTexture()]) if (t) assert.ok(Math.max(...t.getSize()!) <= 512, `${t.getName()} ${t.getSize()}`);
  }
});
