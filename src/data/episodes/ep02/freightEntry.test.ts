import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EventBus } from '../../../core/events.ts';
import { SequenceManager } from '../../../script/runtime.ts';
import { validateSequences } from '../../../script/schema.ts';
import { contentFile } from '../../contentFolders.ts';

test('freight entry checkpoints once when the camera crosses the threshold before the feet', () => {
  const file = contentFile('sequences', 'freight_storage.json');
  const defs = validateSequences({ [file.pathname]: JSON.parse(readFileSync(file, 'utf8')) });
  const events = new EventBus();
  const saves: string[] = [];
  const objectives: string[] = [];
  events.on('objective:set', ({ id }) => objectives.push(id));
  // Level.update reports the camera room. The presence check in gameHost still sees the body in W2.
  let feet = 'W2';
  const manager = new SequenceManager({
    events,
    flags: {},
    inRoom: (_, id) => id === feet,
    resolve: () => null,
    warn: (message) => assert.fail(message),
    checkpoint: (id) => saves.push(id),
  }, defs);
  try {
    const enter = () => {
      events.emit('room:entered', { id: 'freight_entry_hall', name: 'Freight Storage' });
      manager.update(1 / 60);
    };
    enter();
    assert.deepEqual(objectives, ['obj_freight_gate']);
    assert.deepEqual(saves, ['cp_freight_entry']);
    feet = 'freight_entry_hall';
    enter();
    assert.deepEqual(objectives, ['obj_freight_gate']);
    assert.deepEqual(saves, ['cp_freight_entry']);
  } finally {
    manager.dispose();
  }
});
