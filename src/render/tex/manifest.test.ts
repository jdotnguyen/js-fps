import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TEXTURE_SPECS } from './generators.ts';
import { PHOTO_SLOTS, PHOTO_SLOT_KEYS } from './manifest.ts';

test('every photo slot has a valid fallback, positive scale and sane tint', () => {
  for (const key of PHOTO_SLOT_KEYS) {
    const s = PHOTO_SLOTS[key];
    assert.ok(s.fallback in TEXTURE_SPECS, `${key} fallback ${s.fallback}`);
    assert.ok(s.metersPerTile > 0, `${key} metersPerTile`);
    assert.ok(s.roughnessScale > 0, `${key} roughnessScale`);
    assert.ok(Number.isInteger(s.tint) && s.tint >= 0 && s.tint <= 0xffffff, `${key} tint`);
    assert.ok(s.dir in PHOTO_SLOTS, `${key} dir ${s.dir}`);
    assert.ok(existsSync(new URL(`../../../public/assets/textures/${s.dir}/color.webp`, import.meta.url)), `${key} textures/${s.dir}/color.webp`);
  }
});

test('procedural-only slots stay out of the photo manifest', () => {
  for (const k of ['steel', 'hazardClean']) assert.ok(!(k in PHOTO_SLOTS));
  assert.equal(PHOTO_SLOTS.signDanger.tiling, false);
});
