/** The New Game cold open (cold-open spec, openspec intro-cold-open). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import callJson from '../data/episodes/ep01/coldOpenCall.json' with { type: 'json' };
import coldDialogue from '../data/episodes/ep01/dialogue/cold_open.json' with { type: 'json' };
import { readColdOpen } from '../data/readColdOpen.ts';
import { SILENCE, buildTimeline } from './coldOpenTimeline.ts';

const spec = readColdOpen('ep01')!;
const { call: CALL, aftermath: AFTERMATH, later: LATER } = spec;
const LEAD_LINES = spec.lead;
const t = buildTimeline(spec);
const text = (id: string) => t.texts.find((x) => x.id === id)!;

test('the order: two lines, the call, at least 1.5 s of silence, the aftermath, "THREE DAYS LATER"', () => {
  assert.deepEqual(
    t.texts.map((x) => x.text),
    [...LEAD_LINES, AFTERMATH, LATER],
  );
  assert.ok(text('lead1').at < text('lead2').at, 'where we are, then the contact');
  assert.ok(text('lead2').at < t.callAt, 'the call follows the second line');
  assert.ok(Math.abs(t.cutAt - (t.callAt + CALL.duration)) < 1e-6, 'the call runs whole and is cut off at its end');
  assert.equal(t.staticTo, t.cutAt, 'the static stops with the cut-off');
  const silence = text('aftermath').at - t.cutAt;
  assert.ok(silence >= 1.5, `silence on black ${silence} s`);
  assert.ok(Math.abs(silence - SILENCE) < 1e-6);
  // Nothing on screen in the silence: the lead lines have gone before the cut-off.
  assert.ok(text('lead2').out + text('lead2').fade < t.cutAt);
  assert.ok(text('aftermath').out + text('aftermath').fade <= text('later').at, 'one card at a time');
  assert.ok(text('later').out + text('later').fade <= t.total, 'the handoff comes once "THREE DAYS LATER" has faded');
});

test('about 25-28 s in all, with a call of about 10-14 s', () => {
  assert.ok(t.total >= 25 && t.total <= 28, `total ${t.total} s`);
  assert.ok(CALL.duration >= 10 && CALL.duration <= 14, `call ${CALL.duration} s`);
});

test('subtitles: each fragment and dropout at its offset in the call, from the same start', () => {
  assert.equal(t.subtitles.length, callJson.cues.length);
  callJson.cues.forEach((c, i) => {
    const s = t.subtitles[i]!;
    assert.ok(Math.abs(s.at - (t.callAt + c.at)) < 1e-6 && Math.abs(s.end - (t.callAt + c.end)) < 1e-6, `cue ${i}`);
    assert.equal(s.gap, !!(c as { gap?: boolean }).gap);
  });
  // Back to back, inside the call, alternating speech and breaks.
  for (let i = 1; i < t.subtitles.length; i++) assert.ok(Math.abs(t.subtitles[i]!.at - t.subtitles[i - 1]!.end) < 1e-6);
  assert.ok(Math.abs(t.subtitles.at(-1)!.end - t.cutAt) < 1e-6);
  assert.ok(t.subtitles.some((s) => s.gap), 'the dropouts are marked');
  // The words are the recorded lines', in order (the bake splits one take at its long pause).
  const said = t.subtitles.filter((s) => !s.gap).map((s) => s.text.replace(/[—’'.,]/g, ' ')).join(' ').replace(/\s+/g, ' ').trim();
  const lines = coldDialogue.lines.map((l) => l.text.replace(/[—’'.,]/g, ' ')).join(' ').replace(/\s+/g, ' ').trim();
  assert.equal(said, lines);
  assert.deepEqual(buildTimeline(spec, { subtitles: false }).subtitles, [], 'none with subtitles off');
});

test('the call says what the crew saw and heard, never what the threat is or where it came from', () => {
  const words = coldDialogue.lines.map((l) => l.text.toLowerCase()).join(' ');
  for (const w of ['bloom', 'infect', 'virus', 'spore', 'parasite', 'creature', 'monster', 'trench', 'came from'])
    assert.ok(!words.includes(w), w);
});

// Episode 2: TAG's dive team on the trench wall (cold-open spec, "Episode 2's call is the trench dive team").
const spec2 = readColdOpen('ep02')!;
const t2 = buildTimeline(spec2);
const dive = JSON.parse(readFileSync(new URL('../data/episodes/ep02/dialogue/cold_open.json', import.meta.url), 'utf8')) as { lines: Array<{ id: string; speaker: string; text: string; audio: string }> };

test("Episode 2's order: two lines, the dive team's call, the cut-off, the silence, the aftermath, \"SEVENTEEN DAYS LATER\"", () => {
  const x = (id: string) => t2.texts.find((c) => c.id === id)!;
  assert.deepEqual(t2.texts.map((c) => c.text), [...spec2.lead, spec2.aftermath, 'SEVENTEEN DAYS LATER']);
  assert.ok(x('lead2').at < t2.callAt && x('lead2').out + x('lead2').fade < t2.cutAt);
  assert.ok(Math.abs(t2.cutAt - (t2.callAt + spec2.call.duration)) < 1e-6);
  assert.ok(x('aftermath').at - t2.cutAt >= 1.5, 'at least 1.5 s of silence on black');
  assert.ok(x('later').out + x('later').fade <= t2.total + 1e-3);
  assert.ok(t2.total >= 25 && t2.total <= 30, `total ${t2.total} s`);
  assert.match(spec2.aftermath, /CORES RECOVERED/);
  assert.match(spec2.aftermath, /DIVE TEAM: NOT RECOVERED/);
});

test("Episode 2's call is 12-16 s of fragments and dropouts, back to back, ending on the cut-off", () => {
  assert.ok(spec2.call.duration >= 12 && spec2.call.duration <= 16, `call ${spec2.call.duration} s`);
  const s = buildTimeline(spec2).subtitles;
  for (let i = 1; i < s.length; i++) assert.ok(Math.abs(s[i]!.at - s[i - 1]!.end) < 1e-6);
  assert.ok(Math.abs(s.at(-1)!.end - t2.cutAt) < 1e-6);
  assert.ok(s.some((c) => c.gap), 'the dropouts are marked');
  assert.match(s.filter((c) => !c.gap).at(-1)!.text, /—$/, 'the last words are cut off mid-word');
});

test("Episode 2's subtitles are the recorded lines, in order, from the divers and their control", () => {
  const norm = (x: string) => x.replace(/[—’'.,?]/g, ' ').replace(/\s+/g, ' ').trim();
  const said = t2.subtitles.filter((c) => !c.gap).map((c) => norm(c.text)).join(' ');
  assert.equal(said, dive.lines.map((l) => norm(l.text)).join(' '));
  assert.deepEqual([...new Set(dive.lines.map((l) => l.speaker))], ['dive_control', 'diver_a', 'diver_b']);
  for (const l of dive.lines) assert.ok(existsSync(new URL(`../../public/${l.audio}`, import.meta.url)), l.id);
  assert.ok(existsSync(new URL(`../../public/${SAMPLE_URLS.coldOpenCallEp02}`, import.meta.url)), 'the baked call');
});

test("Episode 2's call says what the divers felt and saw, never what the threat is or where it came from", () => {
  const words = dive.lines.map((l) => l.text.toLowerCase()).join(' ');
  for (const w of ['bloom', 'infect', 'virus', 'spore', 'parasite', 'creature', 'monster', 'came from', 'alive', 'tag']) assert.ok(!words.includes(w), w);
});
