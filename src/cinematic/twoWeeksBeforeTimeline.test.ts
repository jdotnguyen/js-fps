// The post-credits scene's timeline against its shipped data and voice clips (openspec post-credits-two-weeks-before,
// task 4.2; spec post-credits-scene).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mp3Seconds } from '../audio/mp3TestKit.ts';
import { samples } from '../audio/sounds/cinematic.ts';
import { validate } from '../core/validate.ts';
import { validateCinematic, type CinematicScene } from '../data/types/cinematic.ts';
import { audioUrls, validateChapter } from '../data/types/dialogue.ts';
import { posesJson } from '../data/poseFiles.ts';
import { lensFov, sampleTimeline, timelineSchedule, type ShotView, type Vec3 } from './twoWeeksBeforeTimeline.ts';

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(`../data/${rel}`, import.meta.url), 'utf8'));
const chapter = validate(validateChapter, json('dialogue/two_weeks_before.json'), 'data/dialogue/two_weeks_before.json');
const scene: CinematicScene = validate(
  validateCinematic({
    lines: new Set(chapter.lines.map((l) => l.id)),
    poses: new Set(Object.keys(posesJson.poses)),
    sounds: new Set(Object.keys(samples)),
  }),
  json('cinematic/two_weeks_before.json'),
  'data/cinematic/two_weeks_before.json',
);
const clips = new Map(chapter.lines.map((l) => [l.id, mp3Seconds(new URL(`../../public/${audioUrls(l.audio)[0]!}`, import.meta.url))]));
const lineSeconds = (id: string): number => clips.get(id)!;

const plan = timelineSchedule(scene);
const at = (t: number, reducedMotion = false) => sampleTimeline(scene, t, { reducedMotion, lineSeconds });
const shot = (id: string) => scene.shots.find((s) => s.id === id)!;
const view = (id: string, time: number, reducedMotion = false): ShotView => {
  const v = at(shot(id).start + time, reducedMotion).view!;
  assert.equal(v.id, id);
  return v;
};
const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const near = (a: number, b: number, message?: string): void => assert.ok(Math.abs(a - b) < 1e-6, message ?? `${a} is not ${b}`);
const mark = (name: string): Vec3 => scene.staging.marks[name]!;
/** `postprocessing`'s circle of confusion for a point, scaled as the bokeh scales it: 0 is sharp. */
const blurOf = (v: ShotView, point: Vec3): number => {
  const x = Math.min(1, Math.abs(distance(v.camera.position, point) - v.focus.distance) / v.focus.range);
  return x * x * (3 - 2 * x) * v.focus.bokeh;
};
/** Times 20 times a second through a span. */
const steps = (from: number, to: number): number[] => Array.from({ length: Math.floor((to - from) * 20) + 1 }, (_, i) => from + i / 20);

test('the card fades in and out on black before any picture, then the loft fades in', () => {
  const first = plan.pictureAt;
  assert.deepEqual([at(0).phase, at(0).black, at(0).card, at(0).view, at(0).room], ['card', 1, 0, null, 0]);
  assert.equal(at(scene.card.fadeIn + scene.card.hold / 2).card, 1);
  assert.equal(at(first - 0.01).card, 0);
  for (const t of steps(0, first - 0.05)) assert.equal(at(t).black, 1);
  assert.equal(at(first).black, 1);
  assert.ok(at(first + plan.fadeIn / 2).black > 0 && at(first + plan.fadeIn / 2).black < 1);
  assert.equal(at(first + plan.fadeIn).black, 0);
  near(at(first + plan.fadeIn / 2).room, 0.5);
  assert.equal(at(first + plan.fadeIn).room, 1);
});

test('shot A: the blur clears as the arc ends', () => {
  const settle = shot('A').camera.keys.at(-1)!.t;
  const blur = steps(0, settle).map((t) => blurOf(view('A', t), mark('maskSeated')));
  assert.ok(blur[0]! > 5, `starts blurred (${blur[0]})`);
  blur.forEach((b, i) => assert.ok(i === 0 || b <= blur[i - 1]! + 1e-9, `blur grows ${i / 20} s in`));
  near(blur.at(-1)!, 0);
  // Not sharp long before the camera stops, and the bokeh rests when it does.
  assert.ok(blurOf(view('A', 1), mark('maskSeated')) > 1);
  assert.ok(view('A', settle - 1).focus.bokeh > view('A', settle).focus.bokeh);
  near(view('A', settle + 1).focus.bokeh, view('A', settle).focus.bokeh);
});

test('shot A: the camera rises along its keys from low to head height and stays there', () => {
  const keys = shot('A').camera.keys;
  for (const key of [keys[0]!, keys.at(-1)!]) {
    const camera = view('A', key.t).camera;
    camera.position.forEach((x, i) => near(x, key.position[i]!));
    camera.target.forEach((x, i) => near(x, key.target[i]!));
  }
  const heights = steps(0, keys.at(-1)!.t).map((t) => view('A', t).camera.position[1]);
  heights.forEach((y, i) => assert.ok(i === 0 || y >= heights[i - 1]! - 1e-9, `dips ${i / 20} s in`));
  assert.deepEqual(view('A', keys.at(-1)!.t + 1).camera, view('A', keys.at(-1)!.t).camera);
  near(view('A', 0).camera.fov, lensFov(45));
  assert.ok(Math.abs(lensFov(32) - 41.1) < 0.1);
});

test('the first cut to B: Hale is soft at the cut and in focus before his line, the shoulder soft after', () => {
  const hale = mark('haleHead');
  const first = shot('B1').lines[0]!;
  assert.equal(first.id, 'two_weeks_hale_02');
  const cut = view('B1', 0);
  assert.ok(blurOf(cut, hale) > 3);
  near(view('B1', first.at).focus.distance, distance(view('B1', first.at).camera.position, hale));
  near(blurOf(view('B1', first.at), hale), 0);
  const settle = shot('B1').focus.keys.at(-1)!.t;
  assert.ok(settle <= first.at);
  assert.ok(Math.abs(settle - shot('B1').focus.keys[0]!.t - 0.6) < 1e-6, 'a 0.6 s pull');
  // The foreground, at the focus distance on the cut, goes soft.
  assert.ok(view('B1', settle).focus.distance - cut.focus.distance > cut.focus.range * 2);
});

test('later cuts to B open with Hale already sharp, and do not pull', () => {
  for (const id of ['B2', 'B3', 'B4']) {
    near(blurOf(view(id, 0), mark('haleHead')), 0);
    assert.deepEqual(view(id, 1.5).focus, view(id, 0).focus, id);
  }
});

test('focus on Hale follows his face where it is now, and the rest of the picture keeps the data\'s marks', () => {
  // His face 12 cm nearer the lens than his mark, and 3 cm higher, as his idle and his lines move it.
  const face: Vec3 = [mark('haleHead')[0], mark('haleHead')[1] + 0.03, mark('haleHead')[2] - 0.12];
  const live = (t: number) => sampleTimeline(scene, t, { reducedMotion: false, lineSeconds, liveMark: (name) => (name === 'haleHead' ? face : null) }).view!;
  for (const id of ['B1', 'B2', 'B3', 'B4']) {
    const v = live(shot(id).start + shot(id).lines[0]!.at);
    near(blurOf(v, face), 0, `${id}: the face is sharp`);
    assert.ok(blurOf(v, mark('haleHead')) > 0, `${id}: the data's mark is not what is in focus`);
    assert.deepEqual(v.camera, view(id, shot(id).lines[0]!.at).camera, `${id}: the camera is the data's`);
  }
  // A resolver that knows nothing of a mark leaves it as the data has it.
  const t1 = shot('T1').start + 1;
  assert.deepEqual(sampleTimeline(scene, t1, { reducedMotion: false, lineSeconds, liveMark: () => null }).view!.focus, at(t1).view!.focus);
});

test('shot C: Topside sits up from the cut, looks nowhere, pushes in 5% over the line and tilts his head', () => {
  const c = shot('C');
  const before = at(c.start - 0.001).view!;
  assert.deepEqual([before.id, before.topside.pose], ['B4', 'sitArmsOut']);
  assert.deepEqual(before.topside.look, mark('haleHead'));
  assert.deepEqual(view('C', 0).topside, { pose: 'sitUpright', look: null });
  const line = c.lines[0]!;
  const reach = (t: number): number => distance(view('C', t).camera.position, view('C', t).camera.target);
  near(reach(0), reach(line.at));
  assert.ok(Math.abs(reach(line.at + lineSeconds(line.id)) / reach(line.at) - 0.95) < 0.005);
  near(view('C', c.headTilt!.at).headTilt, 0);
  const tilts = steps(0, plan.bassHitAt - c.start - 0.05).map((t) => view('C', t).headTilt);
  tilts.forEach((d, i) => assert.ok(i === 0 || d >= tilts[i - 1]!));
  near(tilts.at(-1)!, c.headTilt!.degrees);
});

test('reduced motion never moves the camera within a shot, and the focus and the tilt still play', () => {
  scene.shots.forEach((s, i) => {
    const end = (scene.shots[i + 1]?.start ?? plan.bassHitAt) - s.start;
    const held = view(s.id, 0, true).camera;
    for (const t of steps(0, end - 0.05)) assert.deepEqual(view(s.id, t, true).camera, held, `${s.id} moves ${t} s in`);
    const last = s.camera.keys.at(-1)!;
    held.position.forEach((x, k) => near(x, last.position[k]!));
    held.target.forEach((x, k) => near(x, last.target[k]!));
  });
  const mask = mark('maskSeated');
  assert.ok(blurOf(view('A', 0, true), mask) > 5);
  near(blurOf(view('A', 9, true), mask), 0);
  assert.ok(view('B1', 0, true).focus.distance < view('B1', 1, true).focus.distance);
  const tilt = shot('C').headTilt!;
  near(view('C', tilt.at + tilt.duration, true).headTilt, tilt.degrees);
});

test('each set movement eases in to its full reach and back out, and the rest of the scene is still', () => {
  const still = { turn: 0, tilt: 0, nod: 0, lift: 0 };
  const moves = scene.shots.flatMap((s) => (s.moves ?? []).map((move) => ({ s, move, from: s.lines.find((l) => l.id === move.line)!.at + move.at })));
  assert.ok(moves.length >= 5);
  for (const { s, move, from } of moves) {
    const kind = (['turn', 'tilt', 'nod', 'lift'] as const).find((k) => move[k] !== undefined)!;
    const full = move[kind]!;
    const share = (u: number): number => view(s.id, from + u * move.duration).move[kind] / full;
    near(share(0), 0, `${s.id} starts away from rest`);
    near(share(0.5), 1, `${s.id} reaches its full ${kind} half way`);
    near(share(0.25), 0.5);
    near(share(1), 0, `${s.id} ends away from rest`);
    // Eased at both ends and at the top: a hundredth of the way in barely moves.
    for (const u of [0.01, 0.99]) assert.ok(share(u) < 0.005, `${s.id} jerks at ${u}`);
    for (const u of [0.49, 0.51]) assert.ok(share(u) > 0.995);
    const shares = Array.from({ length: 41 }, (_, i) => share(i / 40));
    shares.forEach((x, i) => assert.ok(i === 0 || (i <= 20 ? x >= shares[i - 1]! : x <= shares[i - 1]! + 1e-9), `${s.id} is not one swell`));
    assert.deepEqual(view(s.id, 0).move, still, `${s.id} cuts in at rest`);
  }
  // A shot with none never moves him.
  for (const t of steps(0, 6)) assert.deepEqual(view('C', t).move, still);
});

test('reduced motion keeps the set movements', () => {
  scene.shots.forEach((s, i) => {
    const end = (scene.shots[i + 1]?.start ?? plan.bassHitAt) - s.start;
    for (const t of steps(0, end - 0.05)) assert.deepEqual(view(s.id, t, true).move, view(s.id, t).move, `${s.id} at ${t} s`);
  });
  assert.ok(view('T2', 0.3 + 3.5 + 0.7, true).move.lift > 0.07);
});

test('each line is active from its cue for as long as its recording', () => {
  assert.deepEqual(plan.lines.map((l) => l.id), chapter.lines.map((l) => l.id));
  plan.lines.forEach((cue, i) => {
    const length = lineSeconds(cue.id);
    assert.equal(at(cue.at + 0.001).line?.id, cue.id);
    near(at(cue.at + length / 2).line!.elapsed, length / 2);
    assert.equal(at(cue.at + length + 0.001).line, null, `${cue.id} still on after its clip`);
    if (i === 0) assert.equal(at(cue.at - 0.001).line, null);
  });
});

test('the bass hit and black fall on the same time, cutting the room\'s sound, and the scene ends 2 s later', () => {
  assert.equal(plan.bassHitAt, scene.bassHit.at);
  const before = at(plan.bassHitAt - 0.001);
  assert.deepEqual([before.phase, before.black, before.room, before.view?.id], ['shot', 0, 1, 'C']);
  const hit = at(plan.bassHitAt);
  assert.deepEqual(hit, { phase: 'black', black: 1, card: 0, room: 0, view: null, line: null });
  near(plan.endAt - plan.bassHitAt, 2);
  assert.equal(at(plan.endAt - 0.001).phase, 'black');
  assert.deepEqual([at(plan.endAt).phase, at(plan.endAt).black, at(plan.endAt).room], ['done', 1, 0]);
});
