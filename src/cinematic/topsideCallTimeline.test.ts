// The post-credits scene's timeline against its shipped data and voice clips (openspec post-credits-two-weeks-before,
// task 4.2; post-credits-topside-call tasks 2.2 and 2.3; spec post-credits-scene).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mp3Seconds } from '../audio/mp3TestKit.ts';
import { samples } from '../audio/sounds/cinematic.ts';
import { validate } from '../core/validate.ts';
import { validateTopsideCall, type TopsideCallScene } from '../data/types/cinematic.ts';
import { audioUrls, validateChapter } from '../data/types/dialogue.ts';
import { posesJson } from '../data/poseFiles.ts';
import { lensFov, type ShotView, type Vec3 } from './timeline.ts';
import { BUZZ, phoneAt, sampleTimeline, timelineSchedule } from './topsideCallTimeline.ts';

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(`../data/${rel}`, import.meta.url), 'utf8'));
const chapter = validate(validateChapter, json('episodes/ep01/dialogue/topside_call.json'), 'data/episodes/ep01/dialogue/topside_call.json');
const clips = new Map(chapter.lines.map((l) => [l.id, mp3Seconds(new URL(`../../public/${audioUrls(l.audio)[0]!}`, import.meta.url))]));
const lineSeconds = (id: string): number => clips.get(id)!;
const scene: TopsideCallScene = validate(
  validateTopsideCall({
    lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])),
    poses: new Set(Object.keys(posesJson.poses)),
    sounds: new Set(Object.keys(samples)),
    lineSeconds,
  }),
  json('episodes/ep01/cinematic/topside_call.json'),
  'data/episodes/ep01/cinematic/topside_call.json',
);

const plan = timelineSchedule(scene);
const at = (t: number, reducedMotion = false) => sampleTimeline(scene, t, { reducedMotion, lineSeconds });
const shot = (id: string) => scene.shots.find((s) => s.id === id)!;
const shotEnd = (id: string): number => {
  const i = scene.shots.findIndex((s) => s.id === id);
  return (scene.shots[i + 1]?.start ?? plan.bassHitAt) - scene.shots[i]!.start;
};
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
const still = { turn: 0, tilt: 0, nod: 0, lift: 0, tap: 0 };

test('the card fades in and out on black with the phone buzzing under it, then the room fades in', () => {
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
  // Dark before it rings; ringing, and buzzing, on black before the first picture.
  assert.equal(at(scene.phone.ring - 0.01).phone.state, 'dark');
  const ringing = at(scene.phone.ring + 0.1);
  assert.deepEqual([ringing.phase, ringing.black, ringing.phone.state, ringing.phone.buzzing], ['card', 1, 'ringing', true]);
  assert.ok(plan.phone.buzzes[0]!.at < first, 'the first buzz is heard on black');
});

test('the phone: ringing in bursts until the finger answers, the running time, then ended', () => {
  const { ring, answer, end } = scene.phone;
  // Bursts of BUZZ.on every BUZZ.period from the ring, the last cut short by the answer.
  const bursts = plan.phone.buzzes;
  assert.equal(bursts[0]!.at, ring);
  bursts.forEach((b, i) => {
    near(b.at, ring + i * BUZZ.period);
    assert.ok(b.until <= answer && b.until - b.at <= BUZZ.on + 1e-9);
  });
  assert.ok(bursts.at(-1)!.at < answer && bursts.at(-1)!.at + BUZZ.period >= answer);
  // Off the burst edges by a little, so a time is never on one.
  for (const t of steps(ring, answer - 0.05).map((x) => x + 0.013)) {
    const p = phoneAt(scene.phone, t);
    assert.equal(p.state, 'ringing');
    assert.equal(p.buzzing, bursts.some((b) => t >= b.at && t < b.until), `buzzing at ${t.toFixed(2)} s`);
    assert.equal(p.seconds, 0);
  }
  // Answered: the buzz stops, and the clock runs from the tap.
  assert.deepEqual(at(answer).phone, { state: 'answered', buzzing: false, seconds: 0 });
  near(at(answer + 12.5).phone.seconds, 12.5);
  assert.equal(at(answer + 12.5).phone.state, 'answered');
  // Hung up: the call's length holds, through the black and after it.
  for (const t of [end, end + 2, plan.bassHitAt + 1, plan.endAt + 1]) {
    assert.equal(at(t).phone.state, 'ended');
    near(at(t).phone.seconds, end - answer);
  }
  // The schedule the sound is cued from is the same phone.
  assert.deepEqual([plan.phone.caller, plan.phone.answer, plan.phone.end], ['director', answer, end]);
});

test('the feed: dark until it starts, then the clip time the scene expects, and gone on the bass hit', () => {
  const { start } = scene.feed;
  assert.equal(plan.feedAt, start);
  assert.equal(at(start - 0.01).feed, null);
  for (const dt of [0, 1, 10.25, plan.bassHitAt - start - 0.01]) near(at(start + dt).feed!.time, dt);
  assert.equal(at(plan.bassHitAt).feed, null);
  // On the cut past his shoulder onto the tablet, and on until the last frame.
  assert.equal(at(start).view!.id, 'tablet');
});

test('the first shot: the phone is sharp against a heavily blurred room, as the camera slides', () => {
  for (const t of steps(0, shotEnd('ring') - 0.05)) {
    const v = view('ring', t);
    near(blurOf(v, mark('phone')), 0, `the phone is soft ${t} s in`);
    assert.ok(blurOf(v, mark('maskSeated')) > 0.9 * v.focus.bokeh, `the room is not a blur ${t} s in`);
    assert.ok(v.focus.bokeh >= 5);
  }
  const [from, to] = [view('ring', 0).camera, view('ring', shotEnd('ring') - 0.001).camera];
  assert.ok(distance(from.position, to.position) > 0.1, 'it slides');
  assert.ok(Math.abs(from.position[1] - to.position[1]) < 0.02, 'sideways');
  near(view('ring', 0).camera.fov, lensFov(scene.shots[0]!.camera.lens));
  assert.ok(Math.abs(lensFov(32) - 41.1) < 0.1);
});

test('no two neighbouring shots share a framing', () => {
  /** Where a shot looks from, along which way, on what lens: its first framing. */
  const framing = (s: TopsideCallScene['shots'][number]) => {
    const k = s.camera.keys[0]!;
    const d = distance(k.position, k.target);
    const dir = [0, 1, 2].map((a) => (k.target[a]! - k.position[a]!) / d);
    return { at: k.position, dir, lens: s.camera.lens };
  };
  scene.shots.slice(1).forEach((s, i) => {
    const [a, b] = [framing(scene.shots[i]!), framing(s)];
    const turn = (Math.acos(Math.min(1, a.dir.reduce((sum, x, k) => sum + x * b.dir[k]!, 0))) * 180) / Math.PI;
    const moved = distance(a.at, b.at);
    assert.ok(moved > 0.3 || turn > 25 || Math.abs(a.lens - b.lens) > 20, `${scene.shots[i]!.id} to ${s.id}: ${moved.toFixed(2)} m, ${turn.toFixed(0)} degrees`);
  });
});

test('focus: the hand close-ups are on the hand with the room a blur, and the low phone shot pulls to the mask over H1', () => {
  for (const id of ['answer', 'hangUp']) {
    for (const t of steps(0, shotEnd(id) - 0.05)) {
      const v = view(id, t);
      near(blurOf(v, mark('hand')), 0, `${id}: the hand is soft ${t} s in`);
      assert.ok(blurOf(v, mark('maskLean')) > 0.9 * v.focus.bokeh, `${id}: the room is not a blur`);
    }
  }
  const low = shot('phoneLow');
  const h1 = low.lines[0]!;
  near(blurOf(view('phoneLow', h1.at), mark('phone')), 0, 'on the phone as Hale starts');
  const ends = h1.at + lineSeconds(h1.id);
  near(blurOf(view('phoneLow', ends), mark('maskReach')), 0, 'on the mask as he finishes');
  assert.ok(blurOf(view('phoneLow', ends), mark('phone')) > 1);
});

test('the last shot: he sits up from the cut, looks nowhere, the camera pushes in and he tilts his head', () => {
  const c = shot('close');
  const before = at(c.start - 0.001).view!;
  assert.deepEqual([before.id, before.cast.topside!.pose], ['hangUp', 'sitLeanReach']);
  assert.deepEqual(view('close', 0).cast.topside, { pose: 'sitUpright', look: null });
  const reach = (t: number): number => distance(view('close', t).camera.position, view('close', t).camera.target);
  assert.ok(reach(shotEnd('close') - 0.01) < reach(0) - 0.02, 'it pushes in');
  near(blurOf(view('close', 0), mark('maskUpright')), 0);
  near(view('close', c.headTilt!.at).headTilt, 0);
  const tilts = steps(0, shotEnd('close') - 0.05).map((t) => view('close', t).headTilt);
  tilts.forEach((d, i) => assert.ok(i === 0 || d >= tilts[i - 1]!));
  near(tilts.at(-1)!, c.headTilt!.degrees);
  assert.equal(at(c.start + 1).line, null, 'no words');
});

test('reduced motion never moves the camera within a shot, and keeps the focus, the tilt, the moves, the phone and the feed', () => {
  scene.shots.forEach((s) => {
    const held = view(s.id, 0, true).camera;
    for (const t of steps(0, shotEnd(s.id) - 0.05)) {
      assert.deepEqual(view(s.id, t, true).camera, held, `${s.id} moves ${t} s in`);
      assert.deepEqual(view(s.id, t, true).move, view(s.id, t).move, `${s.id}: the moves at ${t} s`);
      assert.deepEqual(view(s.id, t, true).focus.bokeh, view(s.id, t).focus.bokeh);
    }
    const last = s.camera.keys.at(-1)!;
    held.position.forEach((x, k) => near(x, last.position[k]!));
    held.target.forEach((x, k) => near(x, last.target[k]!));
  });
  for (const t of steps(0, plan.bassHitAt + 1)) {
    assert.deepEqual(at(t, true).phone, at(t).phone);
    assert.deepEqual(at(t, true).feed, at(t).feed);
  }
  const low = shot('phoneLow');
  assert.ok(view('phoneLow', low.focus.keys[0]!.t, true).focus.distance < view('phoneLow', low.focus.keys.at(-1)!.t, true).focus.distance, 'the pull still plays');
  const tilt = shot('close').headTilt!;
  near(view('close', tilt.at + tilt.duration, true).headTilt, tilt.degrees);
});

test('each set movement, with a line or without, eases in to its full reach and back out', () => {
  const moves = scene.shots.flatMap((s) =>
    (s.moves ?? []).map((move) => ({ s, move, from: (move.line ? s.lines.find((l) => l.id === move.line)!.at : 0) + move.at })),
  );
  assert.ok(moves.some((m) => m.move.line === undefined && m.move.tap !== undefined), 'a lineless tap');
  for (const { s, move, from } of moves) {
    const kind = (['turn', 'tilt', 'nod', 'lift', 'tap'] as const).find((k) => move[k] !== undefined)!;
    const full = move[kind]!;
    const share = (u: number): number => view(s.id, from + u * move.duration).move[kind] / full;
    near(share(0), 0, `${s.id} starts away from rest`);
    near(share(0.5), 1, `${s.id} reaches its full ${kind} half way`);
    near(share(0.25), 0.5);
    near(share(1), 0, `${s.id} ends away from rest`);
    for (const u of [0.01, 0.99]) assert.ok(share(u) < 0.005, `${s.id} jerks at ${u}`);
    for (const u of [0.49, 0.51]) assert.ok(share(u) > 0.995);
    const shares = Array.from({ length: 41 }, (_, i) => share(i / 40));
    shares.forEach((x, i) => assert.ok(i === 0 || (i <= 20 ? x >= shares[i - 1]! : x <= shares[i - 1]! + 1e-9), `${s.id} is not one swell`));
    assert.deepEqual(view(s.id, 0).move, still, `${s.id} cuts in at rest`);
  }
  // A shot with none never moves him.
  for (const t of steps(0, shotEnd('close') - 0.05)) assert.deepEqual(view('close', t).move, still);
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

test('the lounge track fades slowly to silence on the cut to the last shot', () => {
  const { from, to } = plan.musicFade;
  assert.equal(to, scene.shots.at(-1)!.start);
  assert.ok(to - from >= 5, `the fade lasts ${to - from} s`);
  assert.ok(from > plan.pictureAt + plan.fadeIn);
});

test('the bass hit and black fall on the same time, cutting the room\'s sound, and the scene ends 2 s later', () => {
  assert.equal(plan.bassHitAt, scene.bassHit.at);
  const before = at(plan.bassHitAt - 0.001);
  assert.deepEqual([before.phase, before.black, before.room, before.view?.id], ['shot', 0, 1, 'close']);
  const hit = at(plan.bassHitAt);
  assert.deepEqual(hit, { phase: 'black', black: 1, card: 0, room: 0, view: null, line: null, phone: hit.phone, feed: null });
  near(plan.endAt - plan.bassHitAt, 2);
  assert.equal(at(plan.endAt - 0.001).phase, 'black');
  assert.deepEqual([at(plan.endAt).phase, at(plan.endAt).black, at(plan.endAt).room], ['done', 1, 0]);
});
