import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ctx } from '../ai/enemyTestKit.ts';
import { CAST } from './castLooks.ts';
import { Humanoid } from './humanoid.ts';
import { HandPhysicsSolver } from './handPhysics.ts';
import { sharedMotionProfiles } from './motionProfiles.ts';
import { OKAFOR } from './squadLooks.ts';

const NAMED = ['giles', 'okafor', 'priya', 'voss', 'bram', 'ruiz', 'heins', 'hale', 'sung'];

test('hands: every named character has hands of their own, and no two share them', () => {
  const file = sharedMotionProfiles();
  const seen = new Map<string, string>();
  for (const id of NAMED) {
    const h = file.profiles[id]?.hands;
    assert.ok(h, `${id} has hands`);
    const key = JSON.stringify([h.tension, h.stiffness, h.fidget, h.restCurl]);
    assert.ok(!seen.has(key), `${id} shares hands with ${seen.get(key)}`);
    seen.set(key, id);
  }
  // The four that existed before move over unchanged.
  assert.deepEqual(file.profiles['okafor']!.hands, { tension: 0.24, stiffness: 0.92, fidget: 0.18, restCurl: 0.42 });
  assert.equal(file.profiles['hale']!.hands!.fidget, 0.68);
});

test('hands: bodies use their profile hands; Hale fidgets more and rests tighter than Okafor', () => {
  const solver = (h: Humanoid): HandPhysicsSolver => h['handPhysics'];
  const hale = new Humanoid({ ...CAST['hale']!, role: 'npc' }, ctx());
  const okafor = new Humanoid({ ...OKAFOR, role: 'npc' }, ctx());
  assert.ok(solver(hale).personality.fidget > solver(okafor).personality.fidget);
  assert.ok(solver(hale).personality.restCurl > solver(okafor).personality.restCurl);
});
