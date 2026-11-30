// The post-credits scene's data (openspec post-credits-two-weeks-before, tasks 4.1 and 4.3; design D5, D6, D11).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mp3Seconds } from '../../audio/mp3TestKit.ts';
import { samples } from '../../audio/sounds/cinematic.ts';
import { validate } from '../../core/validate.ts';
import { posesJson } from '../poseFiles.ts';
import { shotLength, validateCinematic, type CinematicScene } from './cinematic.ts';
import { audioUrls, validateChapter } from './dialogue.ts';

const FILE = 'data/cinematic/two_weeks_before.json';
const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));
const chapter = validate(validateChapter, json('dialogue/two_weeks_before.json'), 'data/dialogue/two_weeks_before.json');
const check = validateCinematic({
  lines: new Set(chapter.lines.map((l) => l.id)),
  poses: new Set(Object.keys(posesJson.poses)),
  sounds: new Set(Object.keys(samples)),
});
const raw = (): CinematicScene => json('cinematic/two_weeks_before.json') as CinematicScene;
const scene = validate(check, raw(), FILE);

/** The scene file with one change, which must be rejected. */
function rejects(change: (s: CinematicScene) => void, message: RegExp): void {
  const s = raw();
  change(s);
  assert.throws(() => validate(check, s, FILE), message);
}

const shot = (s: CinematicScene, id: string): CinematicScene['shots'][number] => s.shots.find((x) => x.id === id)!;

test('two weeks before: an unknown line id is rejected', () => {
  rejects((s) => (shot(s, 'B2').lines[1]!.id = 'two_weeks_topside_99'), /shots\[5\] > lines\[1\] > id: unknown line id "two_weeks_topside_99"/);
  rejects((s) => (shot(s, 'B2').lines[1]!.id = shot(s, 'A').lines[0]!.id), /is cued twice/);
});

test('two weeks before: keys, lines and shots out of order are rejected', () => {
  rejects((s) => shot(s, 'A').camera.keys.reverse(), /camera > keys\[1\] > t: out of order/);
  rejects((s) => shot(s, 'B1').focus.keys.reverse(), /focus > keys\[1\] > t: out of order/);
  rejects((s) => shot(s, 'C').camera.keys.forEach((k) => (k.t = 1)), /camera > keys\[1\] > t: out of order/);
  rejects((s) => shot(s, 'A').lines.reverse(), /lines\[1\] > at: out of order/);
  rejects((s) => (shot(s, 'B1').start = shot(s, 'T+1').start + 1), /shot "B1" must start before the next shot/);
  rejects((s) => (s.bassHit.at = shot(s, 'C').start), /shot "C" must start before the bass hit/);
});

test('two weeks before: two shots in a row with the same camera are rejected', () => {
  rejects((s) => (shot(s, 'B1').camera = shot(s, 'M1').camera), /shots\[3\] > camera: shot "B1" cuts to the same camera as shot "M1"/);
  // A move that ends on the framing it is cut against, or starts on it, is the same camera too.
  rejects((s) => (shot(s, 'T1').camera = shot(s, 'M1').camera), /shot "T1" cuts to the same camera as shot "A"/);
  rejects((s) => (shot(s, 'M1').camera = shot(s, 'T2').camera), /shot "M1" cuts to the same camera as shot "T1"/);
  // The same place on another lens is another framing (T and T+).
  const tighter = raw();
  shot(tighter, 'B1').camera = { ...shot(tighter, 'M1').camera, lens: 65 };
  assert.doesNotThrow(() => validate(check, tighter, FILE));
});

test('two weeks before: times outside their shot, and unknown names, are rejected', () => {
  rejects((s) => (s.bassHit.at = shot(s, 'C').start + 4.5), /camera > keys\[1\] > t: 4\.8 s is past the end/);
  rejects((s) => (shot(s, 'C').headTilt!.duration = 60), /headTilt: .* past the end/);
  rejects((s) => (s.card.hold = 10), /card must be over/);
  rejects((s) => (shot(s, 'A').focus.keys[1]!.on = 'door'), /unknown mark "door"/);
  rejects((s) => (shot(s, 'A').focus.keys[0]!.on = 'haleHead'), /exactly one of "on" and "distance"/);
  rejects((s) => (shot(s, 'A').topside.look = 'door'), /unknown mark "door"/);
  rejects((s) => (shot(s, 'C').topside.pose = 'sitLoose'), /unknown pose "sitLoose"/);
  rejects((s) => (s.sounds.bassHit = 'boom'), /unknown sound "boom"/);
});

test('two weeks before: a set movement past its shot, off its shot\'s lines, or not moving one thing is rejected', () => {
  const move = (s: CinematicScene): NonNullable<CinematicScene['shots'][number]['moves']>[number] => shot(s, 'T2').moves![0]!;
  // Timed from its line: "…Quietly." starts 0.3 s into the 5.3 s shot, so 3.5 + 1.6 s runs past it.
  rejects((s) => (move(s).duration = 1.6), /shots\[7\] > moves\[0\]: 5\.4 s is past the end of the 5\.3 s shot/);
  rejects((s) => (move(s).at = 4), /moves\[0\]: .* past the end/);
  rejects((s) => (move(s).line = 'two_weeks_topside_09'), /moves\[0\] > line: shot "T2" has no line "two_weeks_topside_09"/);
  rejects((s) => (move(s).nod = 3), /needs exactly one of "turn", "tilt", "nod", "lift"/);
  rejects((s) => delete move(s).lift, /needs exactly one of/);
  rejects((s) => (move(s).lift = 0.5), /moves\[0\] > lift/);
});

test('two weeks before: the set movements of the design are on their lines', () => {
  const moves = scene.shots.flatMap((s) => (s.moves ?? []).map((m) => ({ shot: s.id, ...m })));
  assert.deepEqual(
    moves.map((m) => [m.shot, m.line, m.turn !== undefined ? 'turn' : m.tilt !== undefined ? 'tilt' : m.nod !== undefined ? 'nod' : 'lift']),
    [
      ['T1', 'two_weeks_topside_03', 'tilt'],
      ['B2', 'two_weeks_topside_06', 'turn'],
      ['T2', 'two_weeks_topside_07', 'lift'],
      ['B3', 'two_weeks_topside_09', 'nod'],
      ['T+2', 'two_weeks_topside_11', 'nod'],
    ],
  );
  const [slow, toHale, , chin, lean] = moves;
  assert.ok(slow!.tilt === 4 && toHale!.turn === 8, 'about 4 degrees of tilt, 8 toward Hale');
  assert.ok(chin!.nod! < 0, 'the chin lifts');
  assert.ok(lean!.nod! > 0 && lean!.nod! < shot(scene, 'C').headTilt!.degrees, 'a lean short of the close-up\'s tilt');
  // The monologue's tilt runs most of the line.
  assert.ok(slow!.duration > 5);
});

test('two weeks before: every line of the chapter is cued once, in script order', () => {
  assert.deepEqual(scene.shots.flatMap((s) => s.lines.map((l) => l.id)), chapter.lines.map((l) => l.id));
});

test('two weeks before: each recording ends before the next line starts and before its cut', () => {
  const lines = new Map(chapter.lines.map((l) => [l.id, l]));
  scene.shots.forEach((s, i) => {
    s.lines.forEach((cue, k) => {
      const end = cue.at + mp3Seconds(new URL(`../../../public/${audioUrls(lines.get(cue.id)!.audio)[0]!}`, import.meta.url));
      const next = s.lines[k + 1]?.at ?? shotLength(scene, i);
      assert.ok(end <= next, `${cue.id} ends ${end.toFixed(2)} s into shot ${s.id}, past ${next.toFixed(2)} s`);
    });
  });
});

test('two weeks before: the shots, the last pose change and the head tilt follow the design', () => {
  const ids = ['A', 'T1', 'M1', 'B1', 'T+1', 'B2', 'M2', 'T2', 'M3', 'B3', 'M4', 'T+2', 'B4', 'C'];
  assert.deepEqual(scene.shots.map((s) => [s.id, s.topside.pose]), ids.map((id) => [id, id === 'C' ? 'sitUpright' : 'sitArmsOut']));
  // Each framing (M, T+, B) is one camera wherever it is used, on its own lens.
  const framing = (id: string): [number, ...unknown[]] => {
    const { lens, keys } = shot(scene, id).camera;
    return [lens, keys[0]!.position, keys[0]!.target];
  };
  for (const same of [['M1', 'M2', 'M3', 'M4'], ['T1', 'T2'], ['T+1', 'T+2'], ['B1', 'B2', 'B3', 'B4']]) {
    for (const id of same) assert.deepEqual(framing(id), framing(same[0]!), id);
  }
  assert.deepEqual(['M1', 'T1', 'T+1', 'B1'].map((id) => framing(id)[0]), [45, 50, 65, 60]);
  // T+ is T on a longer lens.
  assert.deepEqual(framing('T+1').slice(1), framing('T1').slice(1));
  // The arc settles on the master.
  const arc = shot(scene, 'A').camera;
  const settle = arc.keys.at(-1)!;
  assert.ok(settle.t >= 8 && settle.t <= 10, `the arc takes ${settle.t} s`);
  assert.deepEqual([arc.lens, settle.position, settle.target], framing('M1'));
  const c = shot(scene, 'C');
  assert.ok(c.headTilt!.at >= c.lines[0]!.at && c.headTilt!.at < shotLength(scene, ids.indexOf('C')));
  assert.ok(Math.abs(scene.bassHit.at - 76.5) < 0.5, `the bass hit is at ${scene.bassHit.at} s`);
});

test('two weeks before: lines follow about 0.5 s apart, but for the held pauses and the cuts into B1 and C', () => {
  const lines = new Map(chapter.lines.map((l) => [l.id, l]));
  const length = (id: string): number => mp3Seconds(new URL(`../../../public/${audioUrls(lines.get(id)!.audio)[0]!}`, import.meta.url));
  const cues = scene.shots.flatMap((s) => s.lines.map((cue) => ({ id: cue.id, at: s.start + cue.at })));
  /** The gaps that are not the usual one, seconds: the three deliberate pauses, and around the cuts into B1 and C. */
  const other: Record<string, [number, number]> = {
    two_weeks_topside_05: [1.1, 1.3],
    two_weeks_hale_07: [1.4, 1.6],
    two_weeks_hale_08: [1.4, 1.6],
    two_weeks_hale_02: [0.6, 1],
    // D6's shot table: his "...Yes." is short, and the close-up holds on the mask for 1 s before he speaks.
    two_weeks_topside_12: [1.6, 1.9],
  };
  cues.slice(1).forEach((cue, i) => {
    const before = cues[i]!;
    const gap = cue.at - before.at - length(before.id);
    const [from, to] = other[cue.id] ?? [0.4, 0.7];
    assert.ok(gap >= from && gap <= to, `${cue.id} follows ${gap.toFixed(2)} s after ${before.id}`);
  });
});
