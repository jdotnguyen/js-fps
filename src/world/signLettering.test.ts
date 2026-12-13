import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveDoorSign } from '../data/doorSigns.ts';
import { levelFileIds, readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { DOOR_SIGN, DOOR_TITLE_CAP, doorSignLayout, freightSignLayout, signTextWidth } from './kit/signage.ts';
import { DOOR_HEADER } from './kit/structure.ts';
import { CELL, DECK_H } from './kit/types.ts';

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

// station-signage spec, "No sign is hidden": a door sign that comes down past the top of its door's header must hang in
// front of the header, or the header covers its lower line (the Signals hall's sign read "SIGNALS" over a row of stubs).
test('every door sign is clear of its door header: above it, or in front of it', () => {
  const hidden: string[] = [];
  for (const id of levelFileIds()) {
    const level = readLevel(id) as LevelData;
    for (const room of level.rooms) {
      for (const p of room.props ?? []) {
        if (p.kit !== 'door_sign') continue;
        const door = level.doors.find((d) => d.id === p.params?.['door']);
        if (!door) continue;
        const text = resolveDoorSign(level, room.id, door.id);
        const height = Number(p.params?.['height'] ?? DOOR_SIGN.height);
        const width = doorSignLayout(text.title, text.sub, Number(p.params?.['width'] ?? DOOR_SIGN.width), height).width;
        // The sign's place in the door frame's space (see `doorFrame`: the frame stands on the cell's -Z edge).
        const a = ((door.rot ?? 0) * Math.PI) / 180;
        const dx = p.pos[0] - door.cell[0] * CELL;
        const dz = p.pos[2] - door.cell[2] * CELL;
        const x = dx * Math.cos(a) - dz * Math.sin(a);
        const z = dx * Math.sin(a) + dz * Math.cos(a);
        const bottom = p.pos[1] - door.cell[1] * DECK_H + Number(p.params?.['y'] ?? DOOR_SIGN.y) - height / 2;
        const overDoor = Math.abs(x) < DOOR_HEADER.halfWidth + width / 2;
        // The panel's back (its 4 cm steel backing) against the header's face, from the wall's centre line.
        const back = Math.abs(z + 2) - 0.04;
        if (overDoor && bottom < DOOR_HEADER.top && back < DOOR_HEADER.depth) {
          hidden.push(`${id} ${room.id}: the sign over ${door.id} comes down to ${bottom.toFixed(2)} m behind its header (top ${DOOR_HEADER.top} m)`);
        }
      }
    }
  }
  assert.deepEqual(hidden, []);
});

test('a long door title widens the panel or breaks in two; its capitals stay 0.2 m', () => {
  const one = doorSignLayout('Research Wing', 'Research Spine', DOOR_SIGN.width, DOOR_SIGN.height);
  assert.ok(one.width > DOOR_SIGN.width);
  const two = doorSignLayout('Observation Gallery', '', DOOR_SIGN.width, DOOR_SIGN.height);
  assert.deepEqual(two.lines.map((l) => l.text), ['Observation', 'Gallery']);
  assert.ok([...one.lines, ...two.lines].filter((l) => !l.sub).every((l) => l.cap === DOOR_TITLE_CAP && DOOR_TITLE_CAP >= 0.2));
});
