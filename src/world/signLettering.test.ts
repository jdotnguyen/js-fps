import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveDoorSign } from '../data/doorSigns.ts';
import { levelFileIds, readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { DOOR_SIGN, DOOR_TITLE_CAP, doorSignLayout, freightSignLayout, signTextWidth } from './kit/signage.ts';

test('every sign in every level can be lettered, and no line is wider than its panel', () => {
  for (const id of levelFileIds()) {
    const level = readLevel(id) as LevelData;
    for (const room of level.rooms) {
      for (const p of room.props ?? []) {
        if (p.kit !== 'door_sign' && p.kit !== 'freight_sign') continue;
        const door = p.kit === 'door_sign';
        const text = door ? resolveDoorSign(level, room.id, p.params?.['door']) : { title: String(p.params?.['title'] ?? 'FREIGHT'), sub: String(p.params?.['sub'] ?? '') };
        const width = Number(p.params?.['width'] ?? (door ? DOOR_SIGN.width : 2.4));
        const height = Number(p.params?.['height'] ?? (door ? DOOR_SIGN.height : 0.68));
        // Building the layout throws on a character with no glyph.
        const layout = (door ? doorSignLayout : freightSignLayout)(text.title, text.sub, width, height);
        for (const line of layout.lines) {
          assert.ok(signTextWidth(line.text, line.cap, line.gap) < layout.width, `${id} ${room.id}: "${line.text}" overruns`);
          assert.ok(line.y - line.cap / 2 > 0 && line.y + line.cap / 2 < height, `${id} ${room.id}: "${line.text}" leaves the panel`);
        }
      }
    }
  }
});

test('a long door title widens the panel or breaks in two; its capitals stay 0.2 m', () => {
  const one = doorSignLayout('Research Wing', 'Research Spine', DOOR_SIGN.width, DOOR_SIGN.height);
  assert.ok(one.width > DOOR_SIGN.width);
  const two = doorSignLayout('Observation Gallery', '', DOOR_SIGN.width, DOOR_SIGN.height);
  assert.deepEqual(two.lines.map((l) => l.text), ['Observation', 'Gallery']);
  assert.ok([...one.lines, ...two.lines].filter((l) => !l.sub).every((l) => l.cap === DOOR_TITLE_CAP && DOOR_TITLE_CAP >= 0.2));
});
