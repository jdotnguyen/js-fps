import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAmbience } from '../../../audio/ambience.ts';
import type { VoiceOptions } from '../../../audio/engine.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import type { SessionServices } from '../../episodeSession.ts';
import { roadAudio } from './roadAudio.ts';

test('the evening owns room ambience without also starting the station soundscape', () => {
  const level = readLevel('josh_evening') as LevelData;
  for (const room of level.rooms) {
    assert.equal(resolveAmbience(room.atmosphere?.ambience), 'silent', room.id);
  }
});

test('late weather samples start once, share the ambience bus and release on departure', () => {
  const active = new Set<string>();
  const flags = { road_balcony: false };
  let ready = false;
  let room = 'JE_FLAT';
  const audio = roadAudio({
    game: { mode: 'playing', flags },
    level: { currentRoomId: () => room },
    player: { body: { z: 1 } },
    audio: {
      hasSample: () => ready,
      loop(name: string, opts: VoiceOptions) {
        assert.equal(opts.bus, 'ambience');
        assert.ok(!active.has(name), name);
        active.add(name);
        return { setGain() {}, stop() { active.delete(name); } };
      },
    },
  } as unknown as SessionServices);
  audio.update(0.1, false);
  assert.equal(active.size, 0);
  ready = true;
  audio.update(0.1, false);
  assert.ok(active.has('roadWindowRain'));
  flags.road_balcony = true;
  audio.update(0.1, true);
  assert.ok(active.has('roadDrizzle'));
  room = 'JE_STREET';
  audio.update(0.1, false);
  assert.ok(!active.has('roadWindowRain'));
  assert.ok(active.has('roadQuay'));
  audio.dispose();
  audio.update(0.1, false);
  assert.equal(active.size, 0);
});
