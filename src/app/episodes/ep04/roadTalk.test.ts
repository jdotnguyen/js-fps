import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Vector3 } from 'three';
import type { SessionServices } from '../../episodeSession.ts';
import type { Flags } from '../../../script/types.ts';
import chapter from '../../../data/episodes/ep04/dialogue/one_for_the_road.json' with { type: 'json' };
import { roadTalk } from './roadTalk.ts';

test('every exchange has consecutive unique line ids and a recording for each line', () => {
  const counts = new Map<string, number>();
  for (const { id, text, audio } of chapter.lines) {
    const key = id.slice(0, -3);
    const n = (counts.get(key) ?? 0) + 1;
    assert.equal(id, key + '_' + String(n).padStart(2, '0'));
    counts.set(key, n);
    assert.ok(text.trim());
    assert.equal(audio, 'assets/vo/' + id + '.mp3', id);
    assert.ok(existsSync('public/' + audio), id);
  }
});

function rig(flags: Flags) {
  const position = new Vector3();
  const played: string[] = [];
  let finish!: () => void;
  const talk = roadTalk({
    game: { flags },
    camera: { position: new Vector3() },
    npcs: { actor: () => ({ position }) },
    dialogue: { line: (id: string) => chapter.lines.find((l) => l.id === id)! },
    speech: {
      say(id: string) {
        played.push(id);
        return {
          done: new Promise<void>((resolve) => {
            finish = resolve;
          }),
        };
      },
      stop() {
        finish();
      },
    },
  } as unknown as SessionServices);
  return {
    talk,
    position,
    played,
    finish: async () => {
      finish();
      await Promise.resolve();
    },
  };
}

test('essential speech preempts a passing comment, waits for Josh and resumes on the next unheard line', async () => {
  const flags: Flags = {};
  const r = rig(flags);
  r.talk.say('music1');
  r.talk.update(0.05);
  r.talk.say('letter', true);
  r.talk.say('letter', true);
  r.talk.update(0.05);
  await r.finish();
  assert.deepEqual(r.played, ['road_music1_01', 'road_letter_01']);
  r.position.x = 10;
  r.talk.update(20);
  assert.equal(r.played.length, 2);
  const saved = structuredClone(flags);
  r.talk.reset();
  const restored = rig(saved);
  restored.talk.update(0.05);
  assert.deepEqual(restored.played, ['road_letter_02']);
  assert.equal(saved.road_talk, 'letter');
});

test('a cancelled message can be played again, a completed optional exchange only fires once', async () => {
  const r = rig({});
  r.talk.say('old', false, true);
  r.talk.update(0.05);
  r.talk.interrupt();
  await Promise.resolve();
  r.talk.say('old', false, true);
  r.talk.update(0.05);
  await r.finish();
  r.talk.update(0.05);
  r.talk.say('old');
  r.talk.update(0.05);
  assert.deepEqual(r.played, ['road_old_01', 'road_old_01']);
});
