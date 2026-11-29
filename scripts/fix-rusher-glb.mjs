#!/usr/bin/env node
/**
 * Slims the "Zombie Monster Walk" GLB (LostBoyz2078, https://sketchfab.com/3d-models/zombie-monster-walk-a271cc8970384f5b807a73fb7d1fe09e,
 * CC-BY-NC-4.0, credited in CREDITS.md) into the rusher enemy's body (openspec add-rusher-monster D1). The mesh, the skin and the
 * 59-bone rig are kept exactly as supplied; prepareBodyModel() maps and straightens the rig when the game loads it.
 *
 *   node scripts/fix-rusher-glb.mjs [source.glb] [out.glb]
 *
 * Defaults: source C:\Users\justi\Downloads\zombie_monster_walk.glb (the Sketchfab download, read and never written),
 * out public/assets/models/infected/rusher.glb. Needs ImageMagick (`magick`) for the textures.
 *
 * What it does:
 *   - Drops the walk clip (the game drives the skeleton itself).
 *   - Drops the attributes the game does not read: TANGENT and the second UV set.
 *   - Re-encodes both textures as WebP (EXT_texture_webp), at most 1024 px. The base colour keeps its alpha: about 1% of it is real
 *     cut-out holes in the skin's UV islands, so the material goes from BLEND to MASK (bodyModel.ts treats either as a cut-out).
 * It refuses to write unless the result is one skinned mesh, under 30,000 triangles and at most 2 MB.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';

const [src = 'C:\\Users\\justi\\Downloads\\zombie_monster_walk.glb', out = 'public/assets/models/infected/rusher.glb'] = process.argv.slice(2);
const MAX_SIZE = 1024;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_TRIANGLES = 30000;
const ALPHA_CUTOFF = 0.4; // bodyModel.ts raises any cut-out to at least this

function findMagick() {
  const candidates = ['magick'];
  if (process.platform === 'win32') {
    for (const base of ['C:\\Program Files', 'C:\\Program Files (x86)']) {
      if (!existsSync(base)) continue;
      for (const entry of readdirSync(base)) if (/^ImageMagick/i.test(entry)) candidates.push(resolve(base, entry, 'magick.exe'));
    }
  }
  for (const bin of candidates) {
    const r = spawnSync(bin, ['-version'], { encoding: 'utf8' });
    if (!r.error && r.status === 0 && /ImageMagick/i.test(r.stdout)) return bin;
  }
  throw new Error('ImageMagick not found: install it and make sure `magick` is on PATH.');
}

if (!existsSync(src)) {
  console.error(`missing source ${src}: download "Zombie Monster Walk" by LostBoyz2078 from Sketchfab (glTF) and pass its path`);
  process.exit(1);
}

const magick = findMagick();
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();

for (const a of root.listAnimations()) a.dispose();

for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    for (const semantic of ['TANGENT', 'TEXCOORD_1']) {
      const acc = prim.getAttribute(semantic);
      if (!acc) continue;
      prim.setAttribute(semantic, null);
      if (acc.listParents().every((p) => p === root)) acc.dispose();
    }
  }
}

const normalTextures = new Set(root.listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
const tmp = mkdtempSync(join(tmpdir(), 'rusher-glb-'));
try {
  root.listTextures().forEach((tex, i) => {
    const ext = tex.getMimeType() === 'image/png' ? 'png' : 'jpg';
    const from = join(tmp, `in${i}.${ext}`);
    const to = join(tmp, `out${i}.webp`);
    writeFileSync(from, tex.getImage());
    const isNormal = normalTextures.has(tex);
    // Normal maps carry no colour profile worth keeping and must not be colour-managed.
    execFileSync(magick, [from, '-resize', `${MAX_SIZE}x${MAX_SIZE}>`, ...(isNormal ? ['-alpha', 'off'] : []), '-strip', '-quality', isNormal ? '90' : '85', '-define', 'webp:method=6', to]);
    const before = tex.getImage().byteLength;
    tex.setImage(readFileSync(to)).setMimeType('image/webp').setURI(`rusher_${i}.webp`);
    console.log(`texture ${i}${isNormal ? ' (normal)' : ''}: ${(before / 1e6).toFixed(2)} MB ${ext} -> ${(tex.getImage().byteLength / 1e6).toFixed(2)} MB webp`);
  });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
doc.createExtension(EXTTextureWebP).setRequired(true);

for (const m of root.listMaterials()) if (m.getAlphaMode() === 'BLEND') m.setAlphaMode('MASK').setAlphaCutoff(ALPHA_CUTOFF);

const skinned = root.listNodes().filter((n) => n.getMesh() && n.getSkin());
const triangles = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? 0) / 3, 0);
const glb = Buffer.from(await io.writeBinary(doc));
const problems = [];
if (skinned.length !== 1 || root.listMeshes().length !== 1) problems.push(`expected one skinned mesh, found ${root.listMeshes().length} meshes / ${skinned.length} skinned`);
if (triangles >= MAX_TRIANGLES) problems.push(`${triangles} triangles, budget ${MAX_TRIANGLES}`);
if (glb.length > MAX_BYTES) problems.push(`${(glb.length / 1e6).toFixed(2)} MB, budget ${(MAX_BYTES / 1e6).toFixed(2)} MB`);
if (problems.length) {
  console.error(`nothing written: ${problems.join('; ')}`);
  process.exit(1);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, glb);
console.log(`wrote ${out} (${(glb.length / 1e6).toFixed(2)} MB, ${triangles} triangles, ${root.listSkins()[0].listJoints().length} joints)`);
