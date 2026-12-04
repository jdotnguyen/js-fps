// The post-credits scene's data and its validator (openspec post-credits-two-weeks-before D5, D6; post-credits-topside-call
// tasks 2.1 and 2.3, design D5 and D7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mp3Seconds } from '../../audio/mp3TestKit.ts';
import { samples } from '../../audio/sounds/cinematic.ts';
import { validate } from '../../core/validate.ts';
import { posesJson } from '../poseFiles.ts';
import { HAND_MARK, shotIndexAt, shotLength, validateTopsideCall, type CinematicNames, type TopsideCallScene } from './cinematic.ts';
import { audioUrls, validateChapter } from './dialogue.ts';

const FILE = 'data/episodes/ep01/cinematic/topside_call.json';
const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));
const chapter = validate(validateChapter, json('episodes/ep01/dialogue/topside_call.json'), 'data/episodes/ep01/dialogue/topside_call.json');
const lines = new Map(chapter.lines.map((l) => [l.id, l]));
const clipSeconds = (id: string): number => mp3Seconds(new URL(`../../../public/${audioUrls(lines.get(id)!.audio)[0]!}`, import.meta.url));
const names: CinematicNames = {
  lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])),
  poses: new Set(Object.keys(posesJson.poses)),
  sounds: new Set(Object.keys(samples)),
};
const check = validateTopsideCall(names);
const checkTimed = validateTopsideCall({ ...names, lineSeconds: clipSeconds });
const raw = (): TopsideCallScene => json('episodes/ep01/cinematic/topside_call.json') as TopsideCallScene;
const scene = validate(checkTimed, raw(), FILE);

type Shot = TopsideCallScene['shots'][number];
type Move = NonNullable<Shot['moves']>[number];
const shot = (s: TopsideCallScene, id: string): Shot => s.shots.find((x) => x.id === id)!;
const index = (id: string): number => scene.shots.findIndex((x) => x.id === id);

/** The scene file with one change, which must be rejected. */
function rejects(change: (s: TopsideCallScene) => void, message: RegExp, validator = check): void {
  const s = raw();
  change(s);
  assert.throws(() => validate(validator, s, FILE), message);
}
/** The scene file with one change, which must still pass. */
function passes(change: (s: TopsideCallScene) => void, validator = check): void {
  const s = raw();
  change(s);
  assert.doesNotThrow(() => validate(validator, s, FILE));
}

/** The shipped cues in scene time, each with its speaker and recording's length. */
const cues = scene.shots.flatMap((s) =>
  s.lines.map((cue) => ({ id: cue.id, shot: s.id, at: s.start + cue.at, speaker: lines.get(cue.id)!.speaker, seconds: clipSeconds(cue.id) })),
);
/** Where a lineless tap is furthest down, scene time. */
const tapPeak = (id: string): number => {
  const s = shot(scene, id);
  const tap = s.moves!.find((m) => m.tap !== undefined)!;
  return s.start + tap.at + tap.duration / 2;
};

// ---------------------------------------------------------------- the validator

test('topside call: an unknown line id is rejected', () => {
  rejects((s) => (shot(s, 'push').lines[1]!.id = 'topside_call_topside_99'), /shots\[6\] > lines\[1\] > id: unknown line id "topside_call_topside_99"/);
  rejects((s) => (shot(s, 'push').lines[1]!.id = shot(s, 'phoneLow').lines[0]!.id), /is cued twice/);
});

test('topside call: keys, lines and shots out of order are rejected', () => {
  rejects((s) => shot(s, 'ring').camera.keys.reverse(), /camera > keys\[1\] > t: out of order/);
  rejects((s) => shot(s, 'phoneLow').focus.keys.reverse(), /focus > keys\[1\] > t: out of order/);
  rejects((s) => shot(s, 'push').lines.reverse(), /lines\[1\] > at: out of order/);
  rejects((s) => (shot(s, 'single').start = shot(s, 'phoneSide').start + 1), /shot "single" must start before the next shot/);
  rejects((s) => (s.bassHit.at = shot(s, 'close').start), /shot "close" must start before the bass hit/);
});

test('topside call: two shots in a row with the same camera are rejected', () => {
  rejects((s) => (shot(s, 'phoneLow').camera = shot(s, 'answer').camera), /shots\[3\] > camera: shot "phoneLow" cuts to the same camera as shot "answer"/);
  // The same place on another lens is another framing.
  passes((s) => (shot(s, 'phoneLow').camera = { ...shot(s, 'answer').camera, lens: 120 }));
});

test('topside call: times outside their shot, and unknown names, are rejected', () => {
  rejects((s) => (shot(s, 'close').headTilt!.duration = 60), /headTilt: .* past the end/);
  rejects((s) => (s.card.hold = 10), /card must be over/);
  rejects((s) => (shot(s, 'ring').focus.keys[0]!.on = 'door'), /unknown mark "door"/);
  rejects((s) => (shot(s, 'ring').focus.keys[0]!.distance = 0.4), /exactly one of "on" and "distance"/);
  rejects((s) => (shot(s, 'ring').cast.topside!.look = 'door'), /unknown mark "door"/);
  rejects((s) => (shot(s, 'close').cast.topside!.pose = 'sitLoose'), /unknown pose "sitLoose"/);
  rejects((s) => (s.sounds.bassHit = 'boom'), /unknown sound "boom"/);
});

// ep02-sub-descent-cinematic D2: the cast is a map of actors, and a shot may name one of the scene's sets.
test('cinematic: a shot names only actors in the staging and sets the stage builds, and every actor is posed', () => {
  rejects((s) => (shot(s, 'ring').cast.hale = { pose: 'sitArmsOut', look: null }), /shots\[0\] > cast > hale: unknown actor "hale"/);
  rejects((s) => (shot(s, 'ring').cast.topside!.pose = 'sitLoose'), /shots\[0\] > cast > topside > pose: unknown pose "sitLoose"/);
  rejects((s) => (shot(s, 'ring').cast.topside!.look = 'door'), /shots\[0\] > cast > topside > look: unknown mark "door"/);
  // The post-credits scene is one set: it names none, and a shot that names one is rejected.
  rejects((s) => (shot(s, 'wide').set = 'cabin'), /shots\[1\] > set: unknown set "cabin"/);
  passes((s) => (shot(s, 'wide').set = 'cabin'), validateTopsideCall({ ...names, sets: new Set(['cabin', 'exterior']) }));
  // A shot may leave an actor out (it keeps the last shot's body), but some shot must pose each one.
  passes((s) => delete shot(s, 'wide').cast.topside);
  rejects((s) => {
    for (const x of s.shots) delete x.cast.topside;
  }, /staging > cast > topside: no shot poses "topside"/);
});

test('topside call: the card takes an optional second line', () => {
  assert.deepEqual([scene.card.text, scene.card.subtext], ['TAG HEADQUARTERS', 'TOKYO']);
  passes((s) => delete s.card.subtext);
  rejects((s) => ((s.card as { subtext: unknown }).subtext = 3), /card > subtext/);
});

test('topside call: the props and their marks are required', () => {
  rejects((s) => delete (s.staging as Partial<TopsideCallScene['staging']>).props, /staging > props/);
  rejects((s) => delete (s.staging.props as Partial<TopsideCallScene['staging']['props']>).tablet, /props > tablet/);
  for (const mark of ['phone', 'tablet', HAND_MARK]) rejects((s) => delete s.staging.marks[mark], new RegExp(`needs a "${mark}" mark`));
});

// fix-topside-body D2, D3: his look's limit and his hands' places.
test('topside call: the body block names known poses, and limits the look within the look layer\'s own range', () => {
  const body = scene.staging.cast.topside!.body!;
  assert.ok(body.lookDown > 0 && body.lookDown <= 15, `his look tips his head down at most ${body.lookDown} degrees`);
  // Every pose he takes off the couch back has its hands placed; sitting up for the last shot, his hands are out of frame.
  const posed = new Set(scene.shots.map((s) => s.cast.topside!.pose));
  for (const pose of posed) if (pose !== 'sitUpright') assert.ok(body.hands[pose]?.L && body.hands[pose]?.R, `both hands placed in ${pose}`);
  passes((s) => delete s.staging.cast.topside!.body);
  rejects((s) => (s.staging.cast.topside!.body!.hands.sitLoose = {}), /staging > cast > topside > body > hands: unknown pose "sitLoose"/);
  rejects((s) => (s.staging.cast.topside!.body!.lookDown = 40), /lookDown/);
  rejects((s) => ((s.staging.cast.topside!.body!.hands.sitArmsOut!.L as { pole: unknown }).pole = [1, 2]), /pole/);
});

test('topside call: a set movement without a line counts from its shot, and a tap curls the finger', () => {
  const answer = (s: TopsideCallScene): Move => shot(s, 'answer').moves![0]!;
  assert.equal(answer(scene).line, undefined);
  assert.ok(answer(scene).tap! > 0);
  // From the cut: the 2.5 s shot cannot hold a tap that starts 2 s in and lasts 0.7 s.
  rejects((s) => (answer(s).at = 2), /shots\[2\] > moves\[0\]: 2\.7 s is past the end of the 2\.5 s shot/);
  rejects((s) => (answer(s).tap = 120), /moves\[0\] > tap/);
  rejects((s) => (answer(s).nod = 3), /needs exactly one of "turn", "tilt", "nod", "lift", "tap"/);
  rejects((s) => (answer(s).line = 'topside_call_topside_01'), /moves\[0\] > line: shot "answer" has no line "topside_call_topside_01"/);
  // Timed from a line, as before: the hang-up's tap may name T7.
  passes((s) => {
    const m = shot(s, 'hangUp').moves![0]!;
    m.at -= shot(s, 'hangUp').lines[0]!.at;
    m.line = shot(s, 'hangUp').lines[0]!.id;
  });
});

test('topside call: the phone rings before the first shot, in order, and ends before the bass hit', () => {
  rejects((s) => (s.phone.ring = s.shots[0]!.start), /phone > ring: the phone must ring before the first shot/);
  rejects((s) => (s.phone.answer = s.phone.ring), /phone: needs ring < answer < end/);
  rejects((s) => ([s.phone.answer, s.phone.end] = [s.phone.end, s.phone.answer]), /phone: needs ring < answer < end/);
  rejects((s) => (s.phone.end = s.bassHit.at + 1), /phone > end: the call must end before the bass hit/);
});

test('topside call: the phone is answered and hung up only in a hand close-up', () => {
  rejects((s) => (s.phone.answer = shot(s, 'wide').start + 1), /phone > answer: .* falls in shot "wide", which is not a hand close-up/);
  rejects((s) => (s.phone.end = shot(s, 'slide').start + 1), /phone > end: .* falls in shot "slide", which is not a hand close-up/);
  // A hand close-up is one whose focus is all on the hand.
  rejects((s) => shot(s, 'answer').focus.keys.push({ t: 2, on: 'phone', range: 0.1, bokeh: 4 }), /falls in shot "answer", which is not a hand close-up/);
  assert.equal(shotIndexAt(scene, scene.phone.answer), index('answer'));
  assert.equal(shotIndexAt(scene, scene.phone.end), index('hangUp'));
});

test('topside call: no voice on the phone before it is answered or after it is hung up', () => {
  rejects((s) => {
    shot(s, 'phoneLow').lines = [];
    shot(s, 'answer').lines = [{ id: 'topside_call_hale_01', at: 0.1 }];
  }, /phone > answer: "topside_call_hale_01" starts at [\d.]+ s, before the call is answered/);
  rejects((s) => {
    shot(s, 'slide').lines.pop();
    shot(s, 'hangUp').lines.push({ id: 'topside_call_hale_06', at: 4.4 });
  }, /phone > end: "topside_call_hale_06" starts at .* after the call has ended/);
  // His own lines are not on the phone.
  passes((s) => {
    shot(s, 'single').lines = [];
    shot(s, 'answer').lines = [{ id: 'topside_call_topside_01', at: 0.1 }];
  });
});

test('topside call: the call ends after the last line starts, and in its last 0.3 s once lengths are known', () => {
  const last = cues.at(-1)!;
  rejects((s) => (s.phone.end = last.at - 0.1), /phone > end: .*falls in shot "slide"|the call must end after the last line/);
  rejects((s) => (s.phone.end = last.at), /the call must end after the last line \("topside_call_topside_07"\) starts/);
  const ends = last.at + last.seconds;
  // Without lengths the validator cannot tell; with them, 0.4 s early or after the line is out.
  passes((s) => (s.phone.end = ends - 0.4));
  rejects((s) => (s.phone.end = ends - 0.4), /not in the last 0\.3 s of "topside_call_topside_07"/, checkTimed);
  rejects((s) => (s.phone.end = ends + 0.05), /not in the last 0\.3 s/, checkTimed);
  passes((s) => (s.phone.end = ends - 0.25), checkTimed);
});

test('topside call: the face turn falls in the last shot before the tilt, and the cut to static on the bass hit', () => {
  const last = shot(scene, 'close');
  rejects((s) => (s.feed.faceAt = s.feed.staticAt), /feed: the face turn must come before the cut to static/);
  rejects((s) => (s.feed.faceAt = last.start - s.feed.start - 0.1), /feed > faceAt: the face turn .* must fall in the last shot, before its head tilt/);
  rejects((s) => (s.feed.faceAt = last.start + last.headTilt!.at - s.feed.start), /feed > faceAt: the face turn/);
  rejects((s) => delete shot(s, 'close').headTilt, /shots\[13\]: the last shot needs the head tilt the feed is timed against/);
  // The shipped cut to static is 0.1 s before the bass hit.
  rejects((s) => (s.feed.staticAt -= 0.15), /feed > staticAt: the cut to static .* must be within 0\.2 s of the bass hit/);
  passes((s) => (s.feed.staticAt += 0.25));
});

// ---------------------------------------------------------------- the shipped scene (design D5)

test('topside call: every line of the chapter is cued once, in script order', () => {
  assert.deepEqual(cues.map((c) => c.id), chapter.lines.map((l) => l.id));
  assert.equal(chapter.lines.length, 13);
  assert.deepEqual(
    chapter.lines.map((l) => l.id),
    [
      ...['hale_01', 'topside_01', 'hale_02', 'topside_02', 'hale_03', 'topside_03', 'hale_04'],
      ...['topside_04', 'topside_05', 'hale_05', 'topside_06', 'hale_06', 'topside_07'],
    ].map((id) => `topside_call_${id}`),
  );
});

test('topside call: the 14 shots, their poses and where he looks', () => {
  const lean = 'sitLeanTable';
  // Reaching to the phone in the shots that show his hand on it (fix-topside-body D4).
  const reach = 'sitLeanReach';
  assert.deepEqual(
    scene.shots.map((s) => [s.id, s.cast.topside!.pose, s.cast.topside!.look]),
    [
      ['ring', 'sitArmsOut', 'phone'],
      ['wide', 'sitArmsOut', 'phone'],
      ['answer', reach, 'phone'],
      ['phoneLow', reach, 'phone'],
      ['single', 'sitArmsOut', 'phone'],
      ['phoneSide', 'sitArmsOut', 'phone'],
      ['push', 'sitArmsOut', 'phone'],
      ['armrest', 'sitArmsOut', 'phone'],
      ['tablet', lean, 'tablet'],
      ['lit', lean, 'tablet'],
      ['phoneHigh', lean, 'phone'],
      ['slide', lean, 'tablet'],
      ['hangUp', reach, 'tablet'],
      ['close', 'sitUpright', null],
    ],
  );
  // The hand close-ups answer and end the call, each with a tap of the finger at the cue.
  for (const id of ['answer', 'hangUp']) assert.ok(shot(scene, id).focus.keys.every((k) => k.on === HAND_MARK), id);
  assert.ok(Math.abs(tapPeak('answer') - scene.phone.answer) < 1e-6, 'the finger answers');
  assert.ok(Math.abs(tapPeak('hangUp') - scene.phone.end) < 1e-6, 'the finger hangs up');
  // His left hand on the armrest in the pause, its fingers lifting.
  assert.ok(shot(scene, 'armrest').moves!.some((m) => m.lift !== undefined && m.line === undefined));
  // The feed starts on the cut past his shoulder onto the tablet.
  assert.equal(scene.feed.start, shot(scene, 'tablet').start);
});

test('topside call: each recording ends before the next line starts and before its cut', () => {
  scene.shots.forEach((s, i) => {
    s.lines.forEach((cue, k) => {
      const end = cue.at + clipSeconds(cue.id);
      const next = s.lines[k + 1]?.at ?? shotLength(scene.shots, scene.bassHit.at, i);
      assert.ok(end <= next, `${cue.id} ends ${end.toFixed(2)} s into shot ${s.id}, past ${next.toFixed(2)} s`);
    });
  });
});

test('topside call: lines follow about 0.5 s apart, but for the pause after "And how many got up again?"', () => {
  cues.slice(1).forEach((cue, i) => {
    const before = cues[i]!;
    const gap = cue.at - before.at - before.seconds;
    // "Please—" is cut off by the sign-off, which follows without waiting.
    const [from, to] = cue.id === 'topside_call_hale_04' ? [1.5, 2.6] : cue.id === 'topside_call_topside_07' ? [0.1, 0.45] : [0.35, 0.7];
    assert.ok(gap >= from && gap <= to, `${cue.id} follows ${gap.toFixed(2)} s after ${before.id}`);
  });
  // The other two pauses: before he answers (the ringing), and before the last beat.
  const first = cues[0]!;
  assert.ok(first.at - scene.phone.answer >= 0.8, 'a beat between the click and Hale');
  assert.ok(scene.phone.answer - scene.phone.ring > 10, 'he lets it ring');
  const last = cues.at(-1)!;
  assert.ok(scene.bassHit.at - (last.at + last.seconds) > 4, 'the last beat has no words');
});

test('topside call: Hale is heard only after the answer and before the hang-up, and the sign-off is last', () => {
  for (const cue of cues.filter((c) => c.speaker === 'director')) {
    assert.ok(cue.at > scene.phone.answer && cue.at + cue.seconds < scene.phone.end, cue.id);
  }
  const last = cues.at(-1)!;
  assert.deepEqual([last.id, last.speaker], ['topside_call_topside_07', 'topside']);
  // "Please—" is cut off: the sign-off follows without waiting.
  const please = cues.at(-2)!;
  assert.equal(please.id, 'topside_call_hale_06');
  assert.ok(last.at - (please.at + please.seconds) < 0.6);
});

test('topside call: the ending: the face turn, then his tilt, and the bass hit on the static within 2 s of it', () => {
  const close = shot(scene, 'close');
  const face = scene.feed.start + scene.feed.faceAt;
  const tilt = close.start + close.headTilt!.at;
  assert.ok(face >= close.start && face < tilt, 'Priya turns first, in the last shot');
  assert.ok(scene.bassHit.at - tilt <= 2 && scene.bassHit.at > tilt, `the bass hit ${(scene.bassHit.at - tilt).toFixed(2)} s after the tilt starts`);
  assert.ok(Math.abs(scene.feed.start + scene.feed.staticAt - scene.bassHit.at) <= 0.2);
  // Design D5 planned about 64.5 s; the recorded lines set the final length.
  assert.ok(scene.bassHit.at > 60 && scene.bassHit.at < 70, `the bass hit is at ${scene.bassHit.at} s`);
});
