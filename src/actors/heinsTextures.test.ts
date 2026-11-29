import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/** Width and height of an embedded PNG or JPEG, read from its header. */
function imageSize(b: Buffer): [number, number] {
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  assert.equal(b.readUInt16BE(0), 0xffd8, 'neither PNG nor JPEG');
  for (let at = 2; at + 9 < b.length; at += 2 + b.readUInt16BE(at + 2)) {
    const marker = b[at + 1]!;
    // Start of frame (0xC0-0xCF, apart from the Huffman, extension and arithmetic table markers).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)];
  }
  assert.fail('JPEG without a frame header');
}

// Spec imported-body-models, "Heins' textures match the cast's resolution": 4096 px maps cost about 1.45 GB of GPU memory.
test('heins.glb has no texture over 1024 px', () => {
  const glb = readFileSync(new URL('../../public/assets/models/squad/heins.glb', import.meta.url));
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8')) as {
    images: { bufferView: number }[];
    bufferViews: { byteOffset?: number; byteLength: number }[];
  };
  const bin = glb.subarray(28 + jsonLength);
  assert.ok(json.images.length > 0);
  for (const [i, image] of json.images.entries()) {
    const view = json.bufferViews[image.bufferView]!;
    const start = view.byteOffset ?? 0;
    const [width, height] = imageSize(bin.subarray(start, start + view.byteLength));
    assert.ok(width <= 1024 && height <= 1024, `image ${i} is ${width}x${height}`);
  }
});
