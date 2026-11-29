/**
 * Converts the post-credits scene's downloaded room and mask into game assets (openspec post-credits-two-weeks-before,
 * design D4). They are not kit props: nothing registers them with a level, so the level budgets and stand-ins of
 * docs/imported-props.md do not apply, but they go through the same readers and texture step (scripts/props/).
 *
 *   node --experimental-strip-types --no-warnings scripts/import-cinematic.ts [--raw <folder>] [loft16] [oni_mask]
 *
 * The sources stay outside the repository, in the raw folder (default ../props-src, as for `npm run props`):
 *   - loft_16_interior.glb  "Loft 16 interior", dasy444, Sketchfab Standard
 *     (https://sketchfab.com/3d-models/loft-16-interior-6fcba30b42d94581b068b448b6da85a2)
 *   - oni_mask.glb          "Oni Mask", MadeByYeshe, CC BY 4.0 (https://sketchfab.com/3d-models/oni-mask-73385f62e966493ab23d17bdf2180f33)
 *
 * Each writes public/assets/cinematic/<id>.glb: cameras, lights, skins and animations dropped, node transforms baked, one
 * primitive per material, POSITION/NORMAL/TEXCOORD_0 only, textures as WebP (colour, ORM, OpenGL normal).
 *   - loft16: scaled 0.39 into metres about the source's origin, so the design's staging coordinates (D5) hold. Textures at
 *     1024 px for materials spanning 2 m or more (walls, floor, ceiling) and 512 px for the small pieces, never above the
 *     source's size. Its lanterns and shoji glow through emissive maps that repeat the colour map; those are kept.
 *   - oni_mask: metres, front -Z, the pivot at the centre of the mask's back (the plane against the face), 512 px textures.
 * Needs ImageMagick with WebP support, as `npm run props` does.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ImageUtils, type Document, type Material, type Texture } from '@gltf-transform/core';
import * as THREE from 'three';
import { pruneUnused, readGeom, weld, writeGeom, type Geom } from './props/convention.ts';
import { gltfIO, readGltf } from './props/readers.ts';
import { findMagick, processTextures } from './props/textures.ts';

interface Entry {
  id: string;
  source: string;
  /** Applied after the source's own node transforms (Sketchfab's Z-up wrapper included). */
  pre: THREE.Matrix4;
  /** Move the baked geometry once it is in its final frame (the mask's pivot). */
  place?: (byMaterial: Map<Material | null, Geom>) => THREE.Matrix4;
  texSize: (material: Material, extent: number, sourcePx: number) => number;
}

const pow2Floor = (n: number): number => 2 ** Math.floor(Math.log2(Math.max(1, n)));

const ENTRIES: Entry[] = [
  {
    id: 'loft16',
    source: 'loft_16_interior.glb',
    pre: new THREE.Matrix4().makeScale(0.39, 0.39, 0.39),
    texSize: (_m, extent, sourcePx) => Math.min(extent >= 2 ? 1024 : 512, pow2Floor(sourcePx)),
  },
  {
    id: 'oni_mask',
    source: 'oni_mask.glb',
    // The mask is modelled facing +Z: turn it to face -Z.
    pre: new THREE.Matrix4().makeRotationY(Math.PI),
    place: (byMaterial) => {
      const shell = [...byMaterial.entries()].find(([m]) => m?.getName() === 'Oni_Mask')?.[1];
      if (!shell) throw new Error('oni_mask: no Oni_Mask material');
      const box = boundsOf([shell]);
      // Its back (the side against the face) is now its +Z side.
      return new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -box.max.z);
    },
    texSize: (_m, _extent, sourcePx) => Math.min(512, pow2Floor(sourcePx)),
  },
];

function boundsOf(gs: Geom[]): THREE.Box3 {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const g of gs) for (let i = 0; i < g.pos.length; i += 3) box.expandByPoint(v.fromArray(g.pos, i));
  return box;
}

function transform(g: Geom, m: THREE.Matrix4): void {
  const n = new THREE.Matrix3().getNormalMatrix(m);
  const v = new THREE.Vector3();
  for (let i = 0; i < g.pos.length; i += 3) {
    v.fromArray(g.pos, i).applyMatrix4(m);
    g.pos.set([v.x, v.y, v.z], i);
    v.fromArray(g.nor, i).applyMatrix3(n).normalize();
    g.nor.set([v.x, v.y, v.z], i);
  }
  if (m.determinant() < 0) for (let i = 0; i < g.idx.length; i += 3) [g.idx[i + 1], g.idx[i + 2]] = [g.idx[i + 2]!, g.idx[i + 1]!];
}

function concat(gs: Geom[]): Geom {
  const verts = gs.reduce((n, g) => n + g.pos.length / 3, 0);
  const pos = new Float32Array(verts * 3);
  const nor = new Float32Array(verts * 3);
  const uv = gs.every((g) => g.uv) ? new Float32Array(verts * 2) : null;
  const idx = new Uint32Array(gs.reduce((n, g) => n + g.idx.length, 0));
  let v = 0;
  let k = 0;
  for (const g of gs) {
    pos.set(g.pos, v * 3);
    nor.set(g.nor, v * 3);
    if (uv) uv.set(g.uv!, v * 2);
    for (let i = 0; i < g.idx.length; i++) idx[k + i] = g.idx[i]! + v;
    v += g.pos.length / 3;
    k += g.idx.length;
  }
  return { pos, nor, uv, idx, material: gs[0]!.material };
}

/** Largest pixel side of a texture's image. */
function sourcePx(t: Texture | null): number {
  const img = t?.getImage();
  const size = img ? ImageUtils.getSize(img, t!.getMimeType()) : null;
  return size ? Math.max(size[0], size[1]) : 0;
}

/** True when an image has an alpha channel that is not fully opaque. */
function hasAlpha(t: Texture | null, magick: string): boolean {
  if (!t || t.getMimeType() === 'image/jpeg') return false;
  const out = execMagick(magick, t);
  return out.trim() !== 'True';
}

function execMagick(magick: string, t: Texture): string {
  const dir = mkdtempSync(join(tmpdir(), 'cinematic-'));
  try {
    const f = join(dir, 'in.png');
    writeFileSync(f, t.getImage()!);
    return execFileSync(magick, ['identify', '-format', '%[opaque]', f], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function convert(entry: Entry, rawDir: string, outDir: string, magick: string): Promise<void> {
  const { doc, maps } = await readGltf(resolve(rawDir, entry.source));
  const root = doc.getRoot();
  for (const a of root.listAnimations()) a.dispose();
  for (const s of root.listSkins()) s.dispose();
  for (const c of root.listCameras()) c.dispose();
  for (const ext of root.listExtensionsUsed()) if (ext.extensionName === 'KHR_lights_punctual') ext.dispose();

  // Bake every mesh node into the entry's frame, grouped by material.
  const groups = new Map<Material | null, Geom[]>();
  for (const n of root.listNodes()) {
    const mesh = n.getMesh();
    if (!mesh) continue;
    const world = entry.pre.clone().multiply(new THREE.Matrix4().fromArray(n.getWorldMatrix()));
    for (const p of mesh.listPrimitives()) {
      const g = readGeom(p, world);
      if (!g) continue;
      const list = groups.get(g.material) ?? [];
      list.push(g);
      groups.set(g.material, list);
    }
  }
  const byMaterial = new Map([...groups.entries()].map(([m, gs]) => [m, weld(concat(gs))]));
  if (entry.place) {
    const t = entry.place(byMaterial);
    for (const g of byMaterial.values()) transform(g, t);
  }

  // Materials: keep emissive maps that repeat the colour map, and drop BLEND where the colour has no alpha at all.
  const emissiveFromColor = new Set<Material>();
  for (const m of byMaterial.keys()) {
    if (!m) continue;
    if (m.getEmissiveTexture() && m.getEmissiveTexture() === m.getBaseColorTexture()) emissiveFromColor.add(m);
    if (m.getAlphaMode() === 'BLEND' && !hasAlpha(m.getBaseColorTexture(), magick)) {
      console.log(`  ${m.getName()}: BLEND without alpha in its colour map, made OPAQUE`);
      m.setAlphaMode('OPAQUE');
    }
  }
  const extent = new Map([...byMaterial.entries()].map(([m, g]) => [m, boundsOf([g]).getSize(new THREE.Vector3())]));
  const sizes = new Map<Material, number>();
  for (const m of byMaterial.keys()) {
    if (!m) continue;
    const set = maps.get(m);
    const px = Math.max(sourcePx(set?.color ?? null), sourcePx(set?.normal ?? null), sourcePx(set?.roughness?.texture ?? null));
    const e = extent.get(m)!;
    sizes.set(m, entry.texSize(m, Math.max(e.x, e.y, e.z), px));
  }

  // Rebuild the scene: one node, one primitive per material.
  for (const scene of root.listScenes()) scene.dispose();
  for (const n of root.listNodes()) n.dispose();
  const scene = doc.createScene(entry.id);
  root.setDefaultScene(scene);
  const mesh = doc.createMesh(entry.id);
  for (const g of byMaterial.values()) mesh.addPrimitive(writeGeom(doc, g));
  scene.addChild(doc.createNode(entry.id).setMesh(mesh));
  pruneUnused(doc);

  for (const [m] of maps) if (!byMaterial.has(m)) maps.delete(m);
  const tex = processTextures(doc, maps, 1, 512, magick, (m) => sizes.get(m) ?? 512);
  for (const m of emissiveFromColor) m.setEmissiveTexture(m.getBaseColorTexture());
  pruneUnused(doc);
  dropOrphanTextures(doc);

  const bytes = await gltfIO().writeBinary(doc);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, `${entry.id}.glb`), bytes);

  const box = boundsOf([...byMaterial.values()]);
  const tris = [...byMaterial.values()].reduce((n, g) => n + g.idx.length / 3, 0);
  console.log(`${entry.id}: ${tris} tris, ${byMaterial.size} materials, ${tex.textures} textures, ${(bytes.byteLength / 1024).toFixed(0)} KB`);
  console.log(`  bounds min ${box.min.toArray().map((x) => x.toFixed(3)).join(', ')}  max ${box.max.toArray().map((x) => x.toFixed(3)).join(', ')}`);
  for (const [m, g] of byMaterial) {
    const e = extent.get(m)!;
    const b = boundsOf([g]);
    console.log(
      `  ${(m?.getName() ?? '(none)').padEnd(14)} ${String(g.idx.length / 3).padStart(5)} tris  ${m ? sizes.get(m) : '-'} px  extent ${e.toArray().map((x) => x.toFixed(2)).join(' x ')}  y ${b.min.y.toFixed(3)}..${b.max.y.toFixed(3)}${m && emissiveFromColor.has(m) ? '  emissive' : ''}`,
    );
  }
}

function dropOrphanTextures(doc: Document): void {
  for (const t of doc.getRoot().listTextures()) if (t.listParents().every((p) => p.propertyType === 'Root')) t.dispose();
}

const repo = decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const args = process.argv.slice(2);
const rawAt = args.indexOf('--raw');
const rawDir = resolve(repo, rawAt >= 0 ? (args[rawAt + 1] ?? '') : '../props-src');
const ids = args.filter((a, i) => !a.startsWith('--') && !(rawAt >= 0 && i === rawAt + 1));
const unknown = ids.filter((id) => !ENTRIES.some((e) => e.id === id));
if (unknown.length) throw new Error(`unknown id(s) ${unknown.join(', ')}; known: ${ENTRIES.map((e) => e.id).join(', ')}`);
const magick = findMagick();
if (!('bin' in magick)) throw new Error(magick.error);
for (const entry of ENTRIES.filter((e) => !ids.length || ids.includes(e.id))) await convert(entry, rawDir, resolve(repo, 'public/assets/cinematic'), magick.bin);
