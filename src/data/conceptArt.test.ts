import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { episodeDir, episodeIds } from './contentFolders.ts';
import { artThumbnail } from './conceptArt.ts';

test('each gallery entry names a unique episode image and provides accessible copy', () => {
  for (const id of episodeIds()) {
    const file = new URL('conceptArt.json', episodeDir(id));
    if (!existsSync(file)) continue;
    const works = JSON.parse(readFileSync(file, 'utf8'));
    assert.ok(Array.isArray(works) && works.length > 0, id);
    const cover = new URL(`../../public/assets/episodes/${id}/concept-art/cover.webp`, import.meta.url);
    assert.ok(statSync(cover).isFile(), id);
    const images = new Set<string>();
    const thumbnails = new Set<string>();
    for (const { image, title, alt, caption } of works) {
      for (const field of [image, title, alt, caption]) assert.ok(typeof field === 'string' && field.trim(), id);
      assert.ok(image.startsWith(`assets/episodes/${id}/concept-art/`) && !image.includes('..'), image);
      const original = statSync(new URL(`../../public/${image}`, import.meta.url));
      assert.ok(original.isFile(), image);
      assert.ok(!images.has(image), image);
      images.add(image);
      const thumbnail = artThumbnail(image);
      assert.ok(!thumbnails.has(thumbnail), thumbnail);
      thumbnails.add(thumbnail);
      const preview = statSync(new URL(`../../public/${thumbnail}`, import.meta.url));
      assert.ok(preview.isFile() && preview.size > 0 && preview.size < original.size, thumbnail);
    }
  }
});
