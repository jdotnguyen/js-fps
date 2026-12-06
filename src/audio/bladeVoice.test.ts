import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLADE_FIRST_SHRIEK, BLADE_SHRIEK_GAP, BLADE_SHRIEK_RANGE, BladeVoice, bladeShown, type BladeShriek, type BladeVoiceBody } from './bladeVoice.ts';

type Group = { visible: boolean; parent: Group | null; type?: string; matrixWorld: { elements: number[] } };

function at(x: number, z: number, y = 0): Group {
  const elements = new Array<number>(16).fill(0);
  elements[12] = x;
  elements[13] = y;
  elements[14] = z;
  return { visible: true, parent: { visible: true, parent: null, type: 'Scene', matrixWorld: { elements: [] } }, matrixWorld: { elements } };
}

function body(group = at(0, 5)): BladeVoiceBody & { alive: boolean; performancePlaying: boolean; group: Group } {
  return { alive: true, performancePlaying: false, group };
}

/** A voice that has been turned on, as `blade_voice` does for the R10 ambush. */
function on(voice: BladeVoice): BladeVoice {
  voice.setEnabled(true);
  return voice;
}

const ear = { x: 0, y: 0, z: 0 };

function run(voice: BladeVoice, bodies: BladeVoiceBody[], seconds: number, dt = 1 / 60): void {
  for (let t = 0; t < seconds; t += dt) voice.update(dt, bodies, ear);
}

test('a living creature shrieks soon after it is shown, then every few seconds', () => {
  const heard: BladeShriek[] = [];
  const voice = on(new BladeVoice({ play: (s) => heard.push(s), rng: () => 0.5 }));
  const b = body();
  run(voice, [b], BLADE_FIRST_SHRIEK[1] + 0.05);
  assert.equal(heard.length, 1);
  assert.equal(heard[0]!.z, 5);
  assert.ok(heard[0]!.y > 1, 'from its head height');
  run(voice, [b], 30);
  const gap = (BLADE_SHRIEK_GAP[0] + BLADE_SHRIEK_GAP[1]) / 2;
  assert.ok(Math.abs(heard.length - 1 - 30 / gap) <= 1, `about one every ${gap} s, got ${heard.length}`);
});

test('a dead creature is silent', () => {
  const heard: BladeShriek[] = [];
  const voice = on(new BladeVoice({ play: (s) => heard.push(s) }));
  const b = body();
  b.alive = false;
  run(voice, [b], 20);
  assert.equal(heard.length, 0);
});

test('a hidden body, or one not in a scene, is silent', () => {
  const heard: BladeShriek[] = [];
  const voice = on(new BladeVoice({ play: (s) => heard.push(s) }));
  const hidden = body();
  hidden.group.parent!.visible = false;
  const loose = body();
  loose.group.parent = null;
  run(voice, [hidden, loose], 20);
  assert.equal(heard.length, 0);
  assert.equal(bladeShown(at(0, 0)), true);
});

test('a creature far from the listener is silent', () => {
  const heard: BladeShriek[] = [];
  const voice = on(new BladeVoice({ play: (s) => heard.push(s) }));
  run(voice, [body(at(0, BLADE_SHRIEK_RANGE + 5))], 20);
  assert.equal(heard.length, 0);
});

test('no shriek during a scripted scream, nor right after a hunt shriek', () => {
  const heard: BladeShriek[] = [];
  const voice = on(new BladeVoice({ play: (s) => heard.push(s), rng: () => 0 }));
  const b = body();
  b.performancePlaying = true;
  run(voice, [b], 10);
  assert.equal(heard.length, 0);
  b.performancePlaying = false;
  run(voice, [b], BLADE_SHRIEK_GAP[0] - 0.1);
  assert.equal(heard.length, 0, 'waits a gap after the scream');
  run(voice, [b], 0.2);
  assert.equal(heard.length, 1);
  voice.heard(b);
  run(voice, [b], BLADE_SHRIEK_GAP[0] - 0.1);
  assert.equal(heard.length, 1, 'a hunt shriek counts as its last');
});

test('a voice that is off makes no shriek, and turning it on starts with a quick first one', () => {
  const heard: BladeShriek[] = [];
  const voice = new BladeVoice({ play: (s) => heard.push(s), rng: () => 0.5 });
  const b = body();
  run(voice, [b], 10);
  assert.equal(heard.length, 0, 'off by default');
  voice.heard(b);
  voice.setEnabled(true);
  run(voice, [b], BLADE_FIRST_SHRIEK[1] + 0.05);
  assert.equal(heard.length, 1, 'a hunt shriek while off leaves no timer behind');
  run(voice, [b], 10);
  const before = heard.length;
  assert.ok(before >= 3, 'the existing cadence');
  voice.setEnabled(false);
  run(voice, [b], 10);
  assert.equal(heard.length, before, 'silent again once turned off');
  voice.setEnabled(true);
  run(voice, [b], BLADE_FIRST_SHRIEK[1] + 0.05);
  assert.equal(heard.length, before + 1, 'the first shriek after re-enabling comes within BLADE_FIRST_SHRIEK');
});
