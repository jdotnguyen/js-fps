/** A hurt squadmate heard from his body (squad-hit-reactions D11, task 2.3 and 7.1). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import type { VoiceOptions } from '../audio/engine.ts';
import { SAMPLE_URLS, type SoundName } from '../audio/sounds.ts';
import { EventBus } from '../core/events.ts';
import { ESCAPE_SOUNDS, MATE_IMPACTS, wireSquadHurtAudio } from './squadHurtAudio.ts';

function rig(active = () => true) {
  const played: Array<{ name: SoundName; opts: VoiceOptions }> = [];
  const events = new EventBus();
  const off = wireSquadHurtAudio({ events, audio: { play: (name, opts = {}) => played.push({ name, opts }) }, active, random: () => 0.5 });
  return { events, played, off };
}

const at = { x: 3, y: 1.3, z: -4 };

test('a swipe on Giles plays a claw impact at the mate, as a world sound walls can muffle', () => {
  const { events, played } = rig();
  events.emit('squad:hurt', { id: 'engineer', kind: 'swipe', amount: 15, severity: 0.5, at });
  assert.equal(played.length, 1);
  const p = played[0]!;
  assert.equal(p.name, 'hitClaw');
  assert.equal(p.opts.bus, 'sfx');
  assert.deepEqual(p.opts.position && { x: p.opts.position.x, y: p.opts.position.y, z: p.opts.position.z }, at);
  assert.notEqual(p.opts.occlude, false, 'not opted out of wall occlusion');
});

test('a bite or a latch lands a bite, a grab a claw; a heavier hit is louder', () => {
  const { events, played } = rig();
  for (const kind of ['bite', 'latch', 'grab'] as const) events.emit('squad:hurt', { id: 'medic', kind, amount: 10, severity: 0.2, at });
  assert.deepEqual(played.map((p) => p.name), ['hitBite', 'hitBite', 'hitClaw']);
  events.emit('squad:hurt', { id: 'medic', kind: 'bite', amount: 30, severity: 1, at });
  assert.ok(played[3]!.opts.gain! > played[0]!.opts.gain!);
});

test('the stomp, the shove and the latch scrabble play at the point the squad names', () => {
  const { events, played } = rig();
  events.emit('squad:stomped', { id: 'medic', enemy: 'e1', at });
  events.emit('squad:shoveHit', { id: 'engineer', enemy: 'e2', at });
  events.emit('squad:latched', { id: 'engineer', enemy: 'e3', at });
  assert.deepEqual(played.map((p) => p.name), ['squadStomp', 'squadShove', 'squadLatch']);
  for (const p of played) {
    assert.equal(p.opts.bus, 'sfx');
    assert.equal(p.opts.position!.z, at.z);
  }
});

test('nothing plays off the game (title, flying), or once unwired', () => {
  let on = false;
  const { events, played, off } = rig(() => on);
  events.emit('squad:hurt', { id: 'engineer', kind: 'swipe', amount: 15, severity: 0.5, at });
  on = true;
  off();
  events.emit('squad:stomped', { id: 'medic', enemy: 'e1', at });
  assert.deepEqual(played, []);
});

test('every squad hit and escape sound has its recordings', () => {
  for (const name of new Set([...Object.values(MATE_IMPACTS), ...Object.values(ESCAPE_SOUNDS)].map((s) => s.name))) {
    const urls = [SAMPLE_URLS[name as keyof typeof SAMPLE_URLS]].flat();
    assert.ok(urls.length > 0 && urls[0] !== undefined, name);
    for (const url of urls) assert.ok(existsSync(new URL(`../../public/${url}`, import.meta.url)), url);
  }
  assert.equal(SAMPLE_URLS.squadStomp.length, 3);
  assert.equal(SAMPLE_URLS.squadShove.length, 2);
  assert.equal(SAMPLE_URLS.squadLatch.length, 2);
});
