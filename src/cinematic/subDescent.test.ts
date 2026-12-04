// Episode 2's opening cinematic, the Sub Descent (openspec ep02-sub-descent-cinematic, tasks 4.4, 6.3-6.5, 7.2-7.3, 9.2,
// 11.1, 13.1-13.9, 14.1-14.5, 15.1-15.7, 16.1-16.2; specs opening-cinematic and sub-descent-scene). Its data and rules
// (his face hidden until the docking, the pictures never repeating his words, no focus pulls, him sharp while he
// speaks), its clock, the phone's screen, the papers, the scrolling ocean and the station's approach, the set's budgets
// and marks, the last shot's light, and the whole scene played headless: the real loaders, stage, Josh's body, timeline
// and sound graph, with stand-ins for the WebGL picture, the window and the DOM.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { mp3Seconds } from '../audio/mp3TestKit.ts';
import { FakeAudioContext, FakeSource, installFakeWebAudio, reaches, type FakeNode } from '../audio/testing/fakeWebAudio.ts';
import { SAMPLE_URLS } from '../audio/sounds.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep02/cinematic/sub_descent.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep02/dialogue/sub_descent.json' with { type: 'json' };
import core from '../data/mocapCore.ts';
import { posesJson } from '../data/poseFiles.ts';
import { ABYSS_CYCLE } from '../render/fx/abyss.ts';
import { exteriorUniforms } from '../render/fx/exteriorLight.ts';
import { CUT_CLEAR, FACE_ASPECT, faceInFrame, markFacing, shotShowsFace, SUB_DESCENT_LENGTH, SUB_ONE_SHOTS, TAIL_MAX, validateSubDescent, type SubDescentScene } from '../data/types/cinematic.ts';
import type { createPicture } from './picture.ts';
import type { SceneWindow } from './player.ts';
import { loadSubDescentData, SubDescent } from './subDescent.ts';
import { loadSubDescentAssets, type SubDescentAssets } from './subDescentAssets.ts';
import { BENCH, CabinSet, CONSOLE, DOSSIER, dossierHeight, FACE_DARK, FAN, TABLE, FRONT_SEAT, HULL, PORTHOLES, RIB_STATIONS, VIEWPORT } from './subDescentCabin.ts';
import { BOW_LAMPS, descentCues, DescentOcean, scrollSpeed, segmentPlace, SEGMENTS, VISIBLE_DISTANCE } from './subDescentOcean.ts';
import { renderSwell, SWELL } from './subDescentAudio.ts';
import { MOAN as MOAN_AT } from './subDescentTimeline.ts';
import { BADGE, CARD, DETAILS, detailRegion, drawBadge, drawPaper, lineText, MANIFEST, type Paper, PAPERS, paperWords, SHEET, type PaperContext } from './subDescentPapers.ts';
import { CallPhone, drawCallScreen, drawPersonalScreen, Earbud, type PersonalContext, type PersonalScreen, SealedCase, type ScreenContext } from './subDescentProps.ts';
import { TEXTURE_MAX } from './subDescentTextures.ts';
import { callAt, DOCKING_POWER, PERSONAL_BUZZ, personalAt, powerAt, ROCK, rockAt, sampleSubDescent, subDescentSchedule } from './subDescentTimeline.ts';
import { blurAt, SHARP, type FocusSample } from './timeline.ts';

after(installFakeWebAudio());

const PUBLIC = new URL('../../public/', import.meta.url);
const raw = sceneJson as unknown as SubDescentScene;
const names = {
  lines: new Map(chapterJson.lines.map((l) => [l.id, l.speaker])),
  poses: new Set(Object.keys(posesJson.poses)),
  sounds: new Set(Object.keys(SAMPLE_URLS)),
};
const check = (scene: unknown): SubDescentScene => validate(validateSubDescent(names), scene, 'sub_descent.json');
const edit = (change: (s: SubDescentScene) => void): SubDescentScene => {
  const copy = structuredClone(raw);
  change(copy);
  return copy;
};
const shotAt = (scene: SubDescentScene, t: number) => [...scene.shots].reverse().find((s) => s.start <= t)!;
const options = { reducedMotion: false, reducedFlashing: false, lineSeconds: () => 2 };
type V3 = [number, number, number];

// ---------------------------------------------------------------- data and rules

test('the scene runs its length inside the sub, fades in, and ends on the clamps with his face', () => {
  const scene = check(raw);
  const length = scene.cut - scene.shots[0]!.start;
  assert.ok(length >= SUB_DESCENT_LENGTH.min && length <= SUB_DESCENT_LENGTH.max, `${length} s`);
  assert.ok(scene.blackSeconds <= TAIL_MAX);
  assert.ok(scene.shots[0]!.fadeIn! > 0);
  assert.ok(scene.shots.every((s) => s.set === undefined), 'no shot names a set');
  assert.equal(shotAt(scene, scene.cues.docking.at), scene.shots.at(-1), 'the docking is in the last shot');
  // Every line is said before the call drops, Josh's last one cut off by it.
  const plan = subDescentSchedule(scene);
  const last = plan.lines.at(-1)!;
  assert.match(last.id, /_josh_/);
  const lastSeconds = mp3Seconds(new URL(chapterJson.lines.find((l) => l.id === last.id)!.audio!, PUBLIC));
  assert.ok(last.at < scene.call.dropout && last.at + lastSeconds >= scene.call.dropout - 0.3, 'the dropout takes his last word');
});

test('after "Batch 47 first" the sub sounds only its pings', () => {
  // The user's note (2026-12-03): the creaks, groans and ballast hiss there "sound so stupid"; the pings stay.
  const batch47 = raw.shots.flatMap((shot) => shot.lines.map((l) => ({ id: l.id, at: shot.start + l.at }))).find((l) => l.id === 'sub_descent_josh_03')!;
  const after = raw.oneShots.filter((o) => o.at >= batch47.at && o.sound !== 'ping');
  assert.deepEqual(after, [], 'no creak, groan or hiss after it');
  assert.ok(raw.oneShots.some((o) => o.at >= batch47.at && o.sound === 'ping'), 'the pings go on');
});

test('the caller is a murmur: no name, no words, heard from his earbud', () => {
  for (const line of chapterJson.lines.filter((l) => l.speaker === raw.call.caller)) {
    assert.equal(line.text, '[Indistinct voice on the line]', line.id);
  }
});

test('Josh never talks over himself, and the caller never talks over him for long', () => {
  const plan = subDescentSchedule(raw);
  const seconds = (id: string): number => {
    const audio = chapterJson.lines.find((l) => l.id === id)!.audio;
    return audio ? mp3Seconds(new URL(audio, PUBLIC)) : 1.5;
  };
  for (let i = 1; i < plan.lines.length; i++) {
    const before = plan.lines[i - 1]!;
    const now = plan.lines[i]!;
    const overlap = before.at + seconds(before.id) - now.at;
    assert.ok(overlap < 0.45, `${now.id} starts ${overlap.toFixed(2)} s before ${before.id} ends`);
  }
});

test('the rules turn away a scene that breaks them', () => {
  const reveal = raw.shots.at(-1)!;
  const cases: Array<[string, (s: SubDescentScene) => void, RegExp]> = [
    ['a shot outside', (s) => void ((s.shots[0] as { set?: string }).set = 'exterior'), /never leaves the cabin/],
    ['no fade in', (s) => void delete (s.shots[0] as { fadeIn?: number }).fadeIn, /fading in/],
    ['too short', (s) => void (s.cut = s.shots.at(-1)!.start + 0.5 - 10), /./],
    ['the shape outlasts the call', (s) => void (s.cues.shape.duration = 20), /shape's pass/],
    ['a line after the dropout', (s) => void (s.call.dropout = 40), /after the call drops|flicker/],
    ['the flicker far from the dropout', (s) => void (s.cues.flicker.at = s.call.dropout - 3), /flicker/],
    ['the scroll slowing after the docking', (s) => void (s.cues.scroll.slowFrom = s.cues.docking.at + 0.5), /scroll/],
    ['Thalassa armed after the slow', (s) => void (s.cues.station.at = s.cues.scroll.slowFrom + 0.2), /armed/],
    ['the docking before the last shot', (s) => void (s.cues.docking.at = s.shots.at(-2)!.start + 1), /docking/],
    ['his face before the docking', (s) => void (s.shots[3]!.camera = { ...structuredClone(reveal.camera), keys: [structuredClone(reveal.camera.keys[0]!)] }), /shows his face before the last shot/],
    ['no face at the end', (s) => void (s.shots.at(-1)!.camera = { ...structuredClone(s.shots[3]!.camera), keys: [{ ...s.shots[3]!.camera.keys[0]!, t: 0 }] }), /must show his face/],
    ['a one-shot after the cut', (s) => void s.oneShots.push({ at: s.cut + 0.5, sound: 'creak' }), /after the cut to black/],
    ['an unknown sound', (s) => void (s.sounds.ambience = 'noSuchSound'), /sound/],
    ['a long black', (s) => void (s.blackSeconds = TAIL_MAX + 1), /./],
    ['a focus pull', (s) => void s.shots[1]!.focus.keys.push({ t: 1, on: 'eyes', range: 0.1, bokeh: 4 }), /pulls focus/],
    ['a cut just before his line', (s) => void (s.shots.find((x) => x.lines.some((l) => l.id === 'sub_descent_josh_02'))!.lines.find((l) => l.id === 'sub_descent_josh_02')!.at = 0.3), /before "sub_descent_josh_02"/],
    ['a turn to an unknown mark', (s) => void (s.shots.find((x) => x.id === 'glance')!.cast['josh']!.lookTo!.mark = 'nowhere'), /unknown mark/],
    ['a turn past the shot', (s) => void (s.shots.find((x) => x.id === 'glance')!.cast['josh']!.lookTo!.duration = 9), /past the end/],
  ];
  for (const [what, change, message] of cases) assert.throws(() => check(edit(change)), message, what);
});

test('his face: in frame only when the lens faces it, and in no shot before the docking', () => {
  const eyes: V3 = [0, 1.6, 0];
  const facing: V3 = [-1, 0, 0];
  assert.ok(faceInFrame({ position: [-2, 1.6, 0], target: eyes }, 50, eyes, facing), 'from in front');
  assert.ok(!faceInFrame({ position: [2, 1.6, 0], target: eyes }, 50, eyes, facing), 'from behind');
  assert.ok(!faceInFrame({ position: [-2, 1.6, 0], target: [-2, 1.6, 3] }, 50, eyes, facing), 'looking away');
  const marks = raw.staging.marks as Record<string, V3>;
  const josh = raw.staging.cast['josh']!;
  raw.shots.forEach((shot, i) => {
    const last = i === raw.shots.length - 1;
    assert.equal(shotShowsFace(shot, marks['eyes']!, josh.yaw, marks, 'josh'), last, shot.id);
  });
  // He faces the viewport, the bow (-x).
  assert.deepEqual(markFacing(josh.yaw).map((v) => Math.round(v)), [-1, 0, -0]);
});

// ---------------------------------------------------------------- clock

test('the call timer runs to the dropout and stands; the bars fail before it and are gone after', () => {
  const { call } = raw;
  const start = raw.shots[0]!.start;
  assert.equal(callAt(raw, start).seconds, call.seconds);
  assert.equal(callAt(raw, start + 10).seconds, call.seconds + 10);
  assert.equal(callAt(raw, call.dropout + 3).seconds, callAt(raw, call.dropout).seconds);
  assert.equal(callAt(raw, start + 1).bars, 4);
  assert.equal(callAt(raw, call.dropout - 0.5).bars, 1);
  assert.equal(callAt(raw, call.dropout + 0.1).bars, 0);
  const wavering = new Set<number>();
  for (let t = call.dropout - 4; t < call.dropout - 1.5; t += 0.05) wavering.add(callAt(raw, t).bars);
  assert.ok(wavering.size > 1, 'the bars waver as the signal fails');
});

test('the lights dip in the flicker and settle low for the docking; with reduced flashing they only settle', () => {
  const cue = raw.cues.flicker;
  const dips: number[] = [];
  for (let t = cue.at - 0.2; t < cue.at + cue.duration + 0.2; t += 0.01) dips.push(powerAt(cue, t, false));
  assert.equal(dips[0], 1);
  assert.ok(Math.min(...dips) < 0.2, 'the power drops');
  assert.ok(cue.duration <= 0.5, 'a flicker, not a strobe');
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
  assert.ok(near(powerAt(cue, cue.at + cue.duration + 0.01, false), DOCKING_POWER));
  assert.ok(near(powerAt(cue, raw.cut, false), DOCKING_POWER));
  let before = 1;
  for (let t = cue.at - 0.1; t < cue.at + 2; t += 0.01) {
    const now = powerAt(cue, t, true);
    assert.ok(now <= before + 1e-9 && now >= DOCKING_POWER - 1e-9, `no dip at ${t.toFixed(2)}`);
    before = now;
  }
  assert.ok(near(sampleSubDescent(raw, cue.at + 5, { ...options, reducedFlashing: true }).power, DOCKING_POWER));
});

test('the shape passes once, Thalassa is armed on its cue, and the docking light comes up and runs down his face', () => {
  const at = (t: number) => sampleSubDescent(raw, t, options);
  const { shape, station, docking } = raw.cues;
  assert.equal(at(shape.at - 0.1).shape, 0);
  assert.equal(at(shape.at + shape.duration / 2).shape, 0.5);
  assert.equal(at(shape.at + shape.duration + 0.1).shape, 1);
  assert.equal(at(station.at - 0.01).station, false);
  assert.equal(at(station.at + 0.01).station, true);
  assert.deepEqual(at(docking.at - 0.01).docking, { level: 0, sweep: 0 });
  assert.ok(at(raw.cut - 0.05).docking.level > 0.99);
  assert.ok(at(raw.cut - 0.05).docking.sweep > 0.99, 'past his chin by the cut');
  let sweep = 0;
  for (let t = docking.at; t < raw.cut; t += 0.05) {
    const now = at(t).docking.sweep;
    assert.ok(now >= sweep, 'brow to chin, never back');
    sweep = now;
  }
});

// ---------------------------------------------------------------- the ocean

test('the scroll gathers to its cruise, holds it and slows to a stop at the docking', () => {
  const c = descentCues(raw);
  const { speed, rampUp, slowFrom } = raw.cues.scroll;
  assert.ok(scrollSpeed(c, 0) > 0 && scrollSpeed(c, 0) < speed);
  for (let t = rampUp; t < slowFrom; t += 0.5) assert.equal(scrollSpeed(c, t), speed);
  assert.equal(scrollSpeed(c, raw.cues.docking.at), 0);
  let v = speed;
  for (let t = slowFrom; t <= raw.cues.docking.at; t += 0.1) {
    assert.ok(scrollSpeed(c, t) <= v + 1e-9, 'slowing');
    v = scrollSpeed(c, t);
  }
  assert.ok(scrollSpeed(c, raw.cues.docking.at - 0.01) < 0.01, 'all but stopped just before');
});

/** The nearest vertex of a segment's rock to `eye`, in the ocean's frame. */
function nearestRock(segment: DescentOcean['segments'][number], eye: THREE.Vector3): number {
  segment.group.updateMatrixWorld(true);
  const rock = segment.content.getObjectByName('trench-rock') as THREE.Mesh;
  const p = rock.geometry.getAttribute('position');
  const v = new THREE.Vector3();
  let best = Infinity;
  for (let i = 0; i < p.count; i += 1) best = Math.min(best, v.fromBufferAttribute(p, i).applyMatrix4(rock.matrixWorld).distanceTo(eye));
  return best;
}

test('no stretch of water is re-laid within the water\'s visible distance of any camera', () => {
  const ocean = new DescentOcean(descentCues(raw));
  try {
    // Every camera is in the cabin; the bow's viewport is the nearest to anything outside ahead, the stern to behind.
    const eyes = [new THREE.Vector3(-1.8, 1.3, 0), new THREE.Vector3(1.8, 1.3, 0)];
    const state = { shape: 0, station: false };
    const offset = new THREE.Vector3();
    let wraps = 0;
    const last = ocean.segments.map((s) => s.lap);
    for (let t = 0; t <= raw.cut; t += 1 / 30) {
      ocean.path.offset(t, offset);
      const changing = ocean.segments.filter((s) => segmentPlace(s.index, offset).lap !== s.lap);
      // As it was the frame before, and as it will be.
      for (const s of changing) for (const eye of eyes) assert.ok(nearestRock(s, eye) > VISIBLE_DISTANCE, `segment ${s.index} leaves at ${t.toFixed(2)} s, ${nearestRock(s, eye).toFixed(1)} m away`);
      ocean.update(t, eyes[0]!, state);
      for (const s of changing) {
        wraps++;
        for (const eye of eyes) assert.ok(nearestRock(s, eye) > VISIBLE_DISTANCE, `segment ${s.index} arrives at ${t.toFixed(2)} s, ${nearestRock(s, eye).toFixed(1)} m away`);
      }
      ocean.segments.forEach((s, i) => (last[i] = s.lap));
    }
    assert.ok(wraps >= 5, `the loop turns over (${wraps} re-lays)`);
    // The loop is longer than twice the visible distance, so nothing re-laid is ever seen twice at once.
    assert.ok(SEGMENTS.count * SEGMENTS.length > 2 * VISIBLE_DISTANCE);
  } finally {
    ocean.dispose();
  }
});

test('Thalassa is armed beyond the fog, rides in on the scroll and stops with the moon pool over the sub at the docking', () => {
  const ocean = new DescentOcean(descentCues(raw));
  try {
    const eye = new THREE.Vector3(-1.8, 1.3, 0);
    const { station, docking } = raw.cues;
    ocean.update(station.at, eye, { shape: 1, station: true });
    ocean.group.updateMatrixWorld(true);
    let nearest = Infinity;
    const v = new THREE.Vector3();
    ocean.station.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const p = mesh.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) nearest = Math.min(nearest, v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).distanceTo(eye));
    });
    assert.ok(nearest > VISIBLE_DISTANCE, `armed ${nearest.toFixed(1)} m away`);
    assert.ok(ocean.stationAt(docking.at).length() < 1e-6, 'the pool is over the sub at the docking');
    assert.ok(ocean.stationAt(docking.at + 0.01).distanceTo(ocean.stationAt(raw.cut - 0.01)) > 0, 'the sub rises into it');
    assert.ok(Math.abs(ocean.stationAt(raw.cut).y + docking.rise) < 1e-3, `risen ${docking.rise} m by the cut`);
    // It closes from ahead, never sliding back.
    let x = -Infinity;
    for (let t = station.at; t <= docking.at; t += 0.25) {
      const now = ocean.stationAt(t).x;
      assert.ok(now <= 1e-9 || now >= x - 1e-9, 'closing');
      x = now;
    }
  } finally {
    ocean.dispose();
  }
});

test('the station\'s 52 s abyss clock is the ocean\'s own business: unchanged, and not imported', () => {
  assert.equal(ABYSS_CYCLE, 52);
  const source = readFileSync(new URL('./subDescentOcean.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /from '..\/render\/fx\/abyss\.ts'/);
});

// ---------------------------------------------------------------- the phone and the papers

/** A 2D context that keeps what was drawn as text. */
type Recorder = ScreenContext & PaperContext & { texts: string[]; rects: Array<[number, number, number, number]>; arcs: number };
function recorder(): Recorder {
  const texts: string[] = [];
  const gradient = { addColorStop: (): void => undefined };
  const noop = (): unknown => gradient;
  const rects: Array<[number, number, number, number]> = [];
  let arcs = 0;
  const target = {
    texts,
    rects,
    get arcs(): number {
      return arcs;
    },
    fillText: (t: string) => void texts.push(t),
    fillRect: (x: number, y: number, w: number, h: number) => void rects.push([x, y, w, h]),
    arc: () => void arcs++,
    ellipse: () => void arcs++,
    measureText: (t: string) => ({ width: t.length * 10 }) as TextMetrics,
  };
  return new Proxy(target, {
    get: (o, key) => (key in o ? o[key as keyof typeof o] : noop),
    set: () => true,
  }) as unknown as Recorder;
}

test('the phone\'s screen shows the call\'s timer and nothing that names the caller', () => {
  for (const call of [{ seconds: 734, bars: 4 }, { seconds: 779, bars: 1 }, { seconds: 779, bars: 0 }]) {
    const g = recorder();
    drawCallScreen(g, 256, 512, call);
    assert.deepEqual(g.texts, [`${String(Math.floor(call.seconds / 60)).padStart(2, '0')}:${String(call.seconds % 60).padStart(2, '0')}`]);
  }
});

/** Every word a sheet shows. */
const words = (p: Paper): string => paperWords(p).join(' ');
/** The lines of a sheet, as they are marked. */
const marked = (p: Paper, kind: 'highlight' | 'circle'): string[] =>
  p.lines.flatMap((l) => (typeof l === 'object' && 'text' in l && l[kind] ? [l[kind]!] : []));

test('the papers: two rejections, his offer, a lab report that explains nothing, a station circular, Voss\'s email and the divers\' notice', () => {
  assert.deepEqual(PAPERS.map((p) => p.id), ['rejectHalvard', 'rejectNorthern', 'letter', 'report', 'circular', 'email', 'notice']);
  for (const paper of [...PAPERS, MANIFEST]) {
    const g = recorder();
    drawPaper(g, 724, 1024, paper);
    const own = new Set([...paperWords(paper), 'TAG']);
    assert.ok(g.texts.includes(paper.heading), `${paper.id}: its heading is drawn`);
    for (const text of g.texts) assert.ok(own.has(text), `${paper.id}: "${text}" is its own`);
  }
  const letter = PAPERS.find((p) => p.id === 'letter')!;
  assert.ok(letter.lines.includes('Dr. Josh Burrill') && letter.lines.some((l) => lineText(l).includes('Thalassa')));
  const notice = PAPERS.find((p) => p.id === 'notice')!;
  assert.ok(notice.lines.some((l) => /NOT RECOVERED/.test(lineText(l))));
  // Text only: past the page itself, nothing is drawn as a box (no photographs, no empty photo boxes).
  const g = recorder();
  drawPaper(g, 724, 1024, notice);
  for (const [, , w, h] of g.rects.slice(1)) assert.ok(Math.min(w, h) <= 1024 * 0.05, `the notice draws a ${w} x ${h} box`);
  // Writing rule 5: nobody explains the bloom. No TAG sheet names an organism, a sample, a source or an origin.
  for (const paper of PAPERS.filter((p) => p.kind === 'tag')) {
    assert.doesNotMatch(
      words(paper),
      /organism|species|bacteri|virus|viral|fung|spore|cell|culture|specimen|sample|source|origin|core|trench|diver|seabed|sea floor|bloom|pathogen|strain|genom|dna|tissue|host|infect|parasite|bio|wound|cut|abrasion/i,
      paper.id,
    );
  }
  const report = PAPERS.find((p) => p.id === 'report')!;
  assert.ok(report.lines.filter((l) => typeof l === 'object' && ('redacted' in l || 'keep' in l)).length >= 5, 'its findings are blacked out');
  // Writing rule 4: TAG never uses the active voice. The circular says what is to be done, never who does it.
  const circular = PAPERS.find((p) => p.id === 'circular')!;
  assert.match(words(circular), /are to be logged, not reported/);
  assert.doesNotMatch(words(circular), /\b(we|you|they|staff will|must)\b/i);
  // His highlighter: what mattered to him. The red pen: someone else's, on the notice's status alone.
  assert.deepEqual(marked(letter, 'highlight'), ['Research Scientist', 'Batch 47']);
  assert.ok(marked(PAPERS.find((p) => p.id === 'email')!, 'highlight').includes('Lab B runs cold,'));
  assert.deepEqual(PAPERS.flatMap((p) => marked(p, 'circle')), ['NOT RECOVERED']);
  // Two rejections, from institutions that do not exist; no sheet names a real one.
  assert.equal(PAPERS.filter((p) => p.kind === 'institution').length, 2);
  for (const paper of [...PAPERS, MANIFEST]) {
    assert.doesNotMatch(
      words(paper),
      /woods hole|scripps|mbari|monterey|oxford|cambridge|harvard|stanford|\bmit\b|caltech|berkeley|princeton|yale|columbia|imperial college|\bucl\b|edinburgh|plymouth|southampton|noaa|\bnerc\b|natural environment research|national science foundation|\bnsf\b|wellcome|royal society|leverhulme|max planck|geomar|ifremer|jamstec|csiro|dalhousie|bergen|kiel/i,
      paper.id,
    );
  }
  const email = PAPERS.find((p) => p.id === 'email')!;
  assert.match(email.banner, /Lena Voss/);
});

test('his badge has no photo, and the manifest declares no cargo while the case sits beside him', () => {
  const g = recorder();
  drawBadge(g, 512, 322);
  assert.equal(g.arcs, 0, 'nothing on the badge is drawn as a face');
  const own = new Set([BADGE.station, BADGE.name, BADGE.post, BADGE.status, 'PHOTO', 'PENDING']);
  for (const text of g.texts) assert.ok(own.has(text), `the badge: "${text}"`);
  assert.ok(g.texts.includes('PHOTO') && g.texts.includes('PENDING'));
  assert.ok(MANIFEST.lines.includes('PAX 1: BURRILL, J. (Dr.)'));
  assert.ok(MANIFEST.lines.includes('Baggage: 1 holdall'));
  assert.ok(MANIFEST.lines.includes('Cargo: NIL'));
  assert.doesNotMatch(words(MANIFEST), /case|seal|TAG/, 'nothing on it points at the case');
  // No shot rests on the cargo line: nothing focuses on the manifest, and beside the phone it stays soft.
  assert.ok(raw.shots.every((shot) => shot.focus.keys.every((k) => k.on !== 'manifest')));
  const console_ = raw.shots.find((s) => s.id === 'console')!;
  for (const t of frames(console_)) assert.ok(!sharpAt(t, 'manifest'), `the manifest is sharp at ${t.toFixed(2)}`);
});

/** Each shot's end. */
const shotEnd = (shot: SubDescentScene['shots'][number]): number => raw.shots[raw.shots.indexOf(shot) + 1]?.start ?? raw.cut;
/** Scene times through a shot at 30 fps. */
function frames(shot: SubDescentScene['shots'][number]): number[] {
  const out: number[] = [];
  for (let t = shot.start + 0.001; t < shotEnd(shot) - 0.001; t += 1 / 30) out.push(t);
  return out;
}
/** Whether a mark is in the picture at `t` (on the widest screen the face rule allows for). */
function inPicture(t: number, mark: string): boolean {
  const view = sampleSubDescent(raw, t, options).view!;
  const p = new THREE.Vector3(...raw.staging.marks[mark]!);
  const camera = new THREE.PerspectiveCamera(view.camera.fov, FACE_ASPECT, 0.02, 100);
  camera.position.fromArray(view.camera.position);
  camera.lookAt(...view.camera.target);
  camera.updateMatrixWorld();
  const ndc = p.project(camera);
  return ndc.z < 1 && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1;
}
/** Whether a mark is in the picture and inside the sharp zone at `t`. */
function sharpAt(t: number, mark: string): boolean {
  const view = sampleSubDescent(raw, t, options).view!;
  return blurAt(view.focus, reach(view.camera.position, raw.staging.marks[mark]!)) <= SHARP && inPicture(t, mark);
}

/**
 * What each of his lines names that the cabin holds, by staging mark (sub-descent-scene "The pictures do not repeat the
 * words"): the signal (the phone), his grant rejections and the offer that said yes, Batch 47 (REF. B-47 on the lab
 * report), Dr. Voss (her email), what it's for (the case), and the case and its seal.
 */
const NAMED: Readonly<Record<string, readonly string[]>> = {
  sub_descent_josh_01: ['phone'],
  sub_descent_josh_02: ['rejections', 'letter'],
  sub_descent_josh_03: ['report'],
  sub_descent_josh_04: ['email'],
  sub_descent_josh_05: ['case'],
  sub_descent_josh_06: [],
  sub_descent_josh_07: ['case', 'seal'],
  sub_descent_josh_08: [],
};
/**
 * How fast the camera moves at `t`, metres a second. A pan faster than `PASSING` passes over what is in it: the drift
 * along the papers crosses his rejections and his offer while he names them, and never holds on them (the user's
 * watch, 2026-12-03: more papers, fanned, seen as the camera pans).
 */
const PASSING = 0.05;
function cameraSpeed(t: number): number {
  const a = sampleSubDescent(raw, t - 1 / 120, options).view!.camera.position;
  const b = sampleSubDescent(raw, t + 1 / 120, options).view!.camera.position;
  return reach(a, b) * 60;
}
/** His lines' recordings, in seconds. */
const spoken = (id: string): number => mp3Seconds(new URL(chapterJson.lines.find((l) => l.id === id)!.audio!, PUBLIC));
/** His marks: a shot with one of these in its picture is on him. */
const HIM = ['eyes', 'earbud', 'head', 'shoulder'];

test('the pictures never show what his words name, and a shot away from him starts under the murmur or a silence', () => {
  const plan = subDescentSchedule(raw);
  const his = plan.lines.filter((l) => chapterJson.lines.find((c) => c.id === l.id)!.speaker === 'josh');
  assert.deepEqual(his.map((l) => l.id).sort(), Object.keys(NAMED).sort(), 'every line of his is in the table');
  for (const line of his) {
    for (let t = line.at; t < line.at + spoken(line.id); t += 1 / 30) {
      if (cameraSpeed(t) > PASSING) continue;
      for (const mark of NAMED[line.id]!) assert.ok(!sharpAt(t, mark), `${line.id} names the ${mark}, held sharp in the picture at ${t.toFixed(2)} s`);
    }
  }
  // No cut lands in the 0.6 s before one of his lines (a cut there read as cutting to what he names).
  for (const shot of raw.shots.slice(1)) {
    for (const line of his) assert.ok(!(shot.start < line.at && line.at - shot.start < CUT_CLEAR), `${shot.id} cuts in ${(line.at - shot.start).toFixed(2)} s before ${line.id}`);
  }
  // A shot that does not have him in it starts while he is silent; the run of the papers starts so, and its cuts then
  // follow one another under his line (the user's note, 2026-12-03: the document cuts all at the same time), his phone's
  // first shot after them and its last after its call.
  const inserts = new Set<string>([...Object.keys(CLOSE_UPS), ...PHONE_SHOTS]);
  for (const [i, shot] of raw.shots.entries()) {
    if (HIM.some((m) => inPicture(shot.start + 0.01, m))) continue;
    if (inserts.has(shot.id) && (raw.shots[i - 1]!.id === 'tableWide' || inserts.has(raw.shots[i - 1]!.id))) continue;
    const speaking = his.find((l) => l.at <= shot.start && shot.start < l.at + spoken(l.id));
    assert.equal(speaking, undefined, `${shot.id}, away from him, cuts in over ${speaking?.id}`);
  }
});

/** How far his head reaches in front of and behind a focus mark on it: all of it is held sharp. */
const HEAD_DEPTH = 0.08;

test('while he speaks and is in the picture, the focus is on him, and his whole head is sharp', () => {
  // The third watch (2026-12-03): with the focus on the beams, or a band thinner than his head, he was a blur throughout.
  const plan = subDescentSchedule(raw);
  const his = plan.lines.filter((l) => chapterJson.lines.find((c) => c.id === l.id)!.speaker === 'josh');
  for (const line of his) {
    for (let t = line.at; t < line.at + spoken(line.id); t += 1 / 30) {
      if (!inPicture(t, 'head') && !inPicture(t, 'earbud')) continue;
      const shot = shotAt(raw, t);
      const on = shot.focus.keys[0]!.on;
      assert.ok(on !== undefined && HIM.includes(on), `${shot.id} at ${t.toFixed(2)} s focuses on ${on} while he says ${line.id}`);
    }
  }
  // Any focus on him holds a head's depth sharp, in front of the mark and behind it.
  for (const shot of raw.shots) {
    for (const key of shot.focus.keys) {
      if (key.on === undefined || !HIM.includes(key.on)) continue;
      const focus = { distance: 1, range: key.range, bokeh: key.bokeh };
      for (const d of [-HEAD_DEPTH, HEAD_DEPTH]) assert.ok(blurAt(focus, 1 + d) <= SHARP, `${shot.id}: ${key.on} with a ${key.range} m range blurs his head ${d} m off it`);
    }
  }
});

test('blurAt follows the depth of field shader: sharp at the focus, half blurred at half the range, full past it', () => {
  const focus = { distance: 2, range: 0.4, bokeh: 3 };
  assert.equal(blurAt(focus, 2), 0);
  assert.ok(Math.abs(blurAt(focus, 2.2) - 0.5) < 1e-9);
  assert.ok(Math.abs(blurAt(focus, 1.8) - 0.5) < 1e-9);
  assert.equal(blurAt(focus, 2.4), 1);
  assert.equal(blurAt(focus, 9), 1);
});

/** The close-ups on the papers, and the phrase each finds. */
const CLOSE_UPS = { insertReport: 'report', insertEmail: 'email', insertCircular: 'circular', insertNotice: 'notice' } as const;
/** His own phone's shots (the user's notes, 2026-12-03). */
const PHONE_SHOTS = ['phoneTexts', 'phoneCall', 'phoneBattery'] as const;

test('the papers are seen in one wide shot of the table and four close-ups on what they let slip, all sharp, none on what he names', () => {
  // The user's note (2026-12-03): "fanned out in a half circle on a table ... then random cuts focusing on specific
  // highlighted and redacted words"; the run starts under the murmur.
  const ids = raw.shots.map((s) => s.id);
  const wide = raw.shots.find((s) => s.id === 'tableWide')!;
  assert.equal(wide.camera.keys.length, 1, 'the wide is still');
  // One run: the wide, then the four close-ups back to back (the user's note, 2026-12-03: "I want the document cuts all
  // to happen at the same time, not between shots of Josh").
  const at = ids.indexOf('tableWide');
  assert.deepEqual(ids.slice(at + 1, at + 5).sort(), Object.keys(CLOSE_UPS).sort(), 'the close-ups follow the wide, back to back');
  for (const t of frames(wide)) for (const mark of ['letter', 'report', 'circular', 'email', 'notice']) assert.ok(inPicture(t, mark), `the wide shows the ${mark} at ${t.toFixed(2)} s`);
  for (const [id, sheet] of Object.entries(CLOSE_UPS)) {
    const shot = raw.shots.find((s) => s.id === id)!;
    assert.ok(shot, id);
    assert.ok(shot.focus.keys.every((k) => k.bokeh === 0), `${id}: no depth of field`);
    // Still, on the words (the user's note, 2026-12-03: "just static shots of the documents ... no panning").
    assert.equal(shot.camera.keys.length, 1, `${id} is still`);
    const length = shotEnd(shot) - shot.start;
    assert.ok(length >= 1.3 && length <= 2, `${id} is ${length.toFixed(2)} s`);
    // The phrase fills the picture, upright: its region's corners in the picture, and its top edge above its foot.
    const paper = PAPERS.find((p) => p.id === sheet)!;
    const lines = DETAILS[sheet];
    const region = detailRegion(paper, lines.from, lines.to, lines.right);
    const place = DOSSIER[sheet];
    const on = (u: number, v: number): THREE.Vector3 => {
      const [lx, lz] = [(u - 0.5) * SHEET.width, (v - 0.5) * SHEET.height];
      return new THREE.Vector3(place.x + lx * Math.cos(place.yaw) + lz * Math.sin(place.yaw), dossierHeight(place), place.z - lx * Math.sin(place.yaw) + lz * Math.cos(place.yaw));
    };
    for (const t of [shot.start + 0.01, shotEnd(shot) - 0.01]) {
      const view = sampleSubDescent(raw, t, options).view!;
      const camera = new THREE.PerspectiveCamera(view.camera.fov, 16 / 9, 0.02, 100);
      camera.position.fromArray(view.camera.position);
      camera.lookAt(...view.camera.target);
      camera.updateMatrixWorld();
      const mid = (region.u0 + region.u1) / 2;
      const top = on(mid, region.v0).project(camera);
      const foot = on(mid, region.v1).project(camera);
      assert.ok(top.y > foot.y, `${id}: the words are upright at ${t.toFixed(2)} s`);
      const left = on(0.1, (region.v0 + region.v1) / 2).project(camera);
      const right = on(0.9, (region.v0 + region.v1) / 2).project(camera);
      const centre = on((region.u0 + region.u1) / 2, (region.v0 + region.v1) / 2).project(camera);
      assert.ok(Math.abs(centre.x) < 0.3 && Math.abs(centre.y) < 0.3 && right.x - left.x > 1.4, `${id}: the phrase fills the picture at ${t.toFixed(2)} s`);
    }
  }
});

test('the papers lie in a half circle on the table, every heading and every phrase a close-up finds clear of the sheets over it', () => {
  // On the table: every corner of every sheet on its leaf.
  const corners = (p: { x: number; z: number; yaw: number }, w: number, d: number): Array<[number, number]> =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const [lx, lz] = [(a! * w) / 2, (b! * d) / 2];
      return [p.x + lx * Math.cos(p.yaw) + lz * Math.sin(p.yaw), p.z - lx * Math.sin(p.yaw) + lz * Math.cos(p.yaw)];
    });
  const sheets = PAPERS.map((p) => ({ id: p.id, ...DOSSIER[p.id as keyof typeof FAN.angles], w: SHEET.width, d: SHEET.height }));
  const pieces = [...sheets, { id: 'badge', ...DOSSIER.badge, w: CARD.width, d: CARD.height }];
  for (const piece of pieces) {
    assert.equal(piece.on, 'table', piece.id);
    for (const [x, z] of corners(piece, piece.w, piece.d)) {
      assert.ok(z < TABLE.wallZ && Math.hypot(x - TABLE.x, z - TABLE.wallZ) < TABLE.radius - 0.01, `${piece.id} lies on the table`);
    }
  }
  // A half circle: round from aft to the bow, each sheet over the one before.
  const angles = Object.values(FAN.angles);
  assert.ok(angles.at(-1)! - angles[0]! >= 150, 'the fan spans a half circle');
  for (let i = 1; i < sheets.length; i++) assert.ok(angles[i]! > angles[i - 1]! && sheets[i]!.layer > sheets[i - 1]!.layer, `${sheets[i]!.id} follows ${sheets[i - 1]!.id}`);
  // The folder he took them from, open and empty on the bench.
  const folder = DOSSIER.folder;
  assert.ok(folder.on === 'bench' && folder.x > BENCH.from && folder.x < BENCH.to && folder.z < BENCH.front && folder.z > BENCH.back);
  // A point in a piece's own frame (x across its width from its middle, z down from its top edge), in the cabin.
  type Piece = (typeof pieces)[number];
  const toCabin = (p: Piece, x: number, z: number): [number, number] => {
    const lz = -p.d / 2 + z;
    return [p.x + x * Math.cos(p.yaw) + lz * Math.sin(p.yaw), p.z - x * Math.sin(p.yaw) + lz * Math.cos(p.yaw)];
  };
  const inside = (p: Piece, [cx, cz]: [number, number]): boolean => {
    const dx = cx - p.x;
    const dz = cz - p.z;
    const x = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);
    const z = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw);
    return Math.abs(x) < p.w / 2 && Math.abs(z) < p.d / 2;
  };
  const clear = (sheet: Piece, x0: number, x1: number, z0: number, z1: number, what: string): void => {
    for (let x = x0; x <= x1 + 1e-9; x += (x1 - x0) / 8) {
      for (let z = z0; z <= z1 + 1e-9; z += (z1 - z0) / 6) {
        const over = pieces.find((q) => q.layer > sheet.layer && inside(q, toCabin(sheet, x, z)));
        assert.equal(over, undefined, `${over?.id} covers ${sheet.id}'s ${what}`);
      }
    }
  };
  // The letterhead and heading: the sheet's top 8 cm, from its left margin to 9 cm in (drawPaper).
  for (const sheet of sheets) clear(sheet, -0.084, -0.015, 0.01, 0.08, 'heading');
  // What each close-up finds, margin to margin.
  for (const [id, lines] of Object.entries(DETAILS)) {
    const paper = PAPERS.find((p) => p.id === id)!;
    const r = detailRegion(paper, lines.from, lines.to, lines.right);
    const sheet = sheets.find((q) => q.id === id)!;
    clear(sheet, (r.u0 - 0.5) * SHEET.width, (r.u1 - 0.5) * SHEET.width, r.v0 * SHEET.height, r.v1 * SHEET.height, 'close-up');
  }
});

test('the shape is heard and felt, not seen: after his phone dies, the rock moving only the shots on him', () => {
  // The user's note (2026-12-03): the shot of it swinging by "didn't evoke any emotion"; its shot gave way to his phone.
  const { shape } = raw.cues;
  assert.ok(!raw.shots.some((s) => s.id === 'shapeViewport' || s.id === 'shapePorthole'), 'no shot of it');
  // It passes after his phone has died: its swell rises over the dead screen, its moan and the rock fall once the picture
  // is back on him, and the rock moves those shots but never an all-sharp insert.
  const battery = raw.shots.find((s) => s.id === 'phoneBattery')!;
  const back = raw.shots[raw.shots.indexOf(battery) + 1]!.start;
  assert.ok(shape.at - SWELL.lead >= raw.personal.off && back <= shape.at + MOAN_AT * shape.duration, 'its swell rises once his phone is dead, its moan once the picture is back on him');
  const rockFrom = shape.at + ROCK.from * shape.duration;
  let moved = false;
  for (let t = raw.shots[0]!.start; t < raw.cut; t += 0.05) {
    const sample = sampleSubDescent(raw, t, options);
    const still = sample.view!.focus.bokeh === 0;
    const rocked = sample.rock.roll !== 0 || sample.rock.lift !== 0;
    assert.ok(!(still && rocked), `an insert rocked at ${t.toFixed(2)} s`);
    if (rocked) moved = true;
  }
  assert.ok(moved && rockFrom >= back, 'the sub rocks under the shots on him');
});

test('his own phone: Nick\'s older messages, the warning buzzing in, his call, the red flash and the 1%, then dead', () => {
  const own = raw.personal;
  // The words (the user's notes, 2026-12-03).
  assert.equal(own.contact, 'Nick Cousineau');
  assert.deepEqual(own.older.map((o) => o.text ?? `${o.missed} missed calls`), ['I looked into that TAG company you mentioned.', "Something's not right with them, Josh.", '10 missed calls', 'Call me back.']);
  assert.equal(own.message.text, 'I just got some information on the sample you said you were bringing down there. DO NOT GO.');
  // The shots: the messages straight after the papers' run, the call and the 1% back to back before the glance; each
  // still and all sharp, square over its mark.
  const ids = raw.shots.map((s) => s.id);
  assert.equal(ids[ids.indexOf('insertNotice') + 1], 'phoneTexts');
  assert.deepEqual(ids.slice(ids.indexOf('phoneTexts'), ids.indexOf('phoneTexts') + 3), ['phoneTexts', 'phoneCall', 'phoneBattery']);
  assert.ok(!ids.includes('earbud'), 'the earbud shot gave way to it');
  const shot = (id: string) => raw.shots.find((s) => s.id === id)!;
  const marks = raw.staging.marks;
  for (const [id, mark] of [['phoneTexts', 'phoneMessages'], ['phoneCall', 'personalPhone'], ['phoneBattery', 'phoneBattery']] as const) {
    const s = shot(id);
    assert.equal(s.camera.keys.length, 1, `${id} is still`);
    assert.deepEqual(s.camera.keys[0]!.target, marks[mark], `${id} is over ${mark}`);
    assert.ok(s.focus.keys.every((k) => k.bokeh === 0), `${id}: all sharp`);
  }
  // What the screen shows, shot by shot.
  const texts = shot('phoneTexts');
  const after = (id: string) => raw.shots[raw.shots.indexOf(shot(id)) + 1]!.start;
  assert.equal(personalAt(own, raw.shots[1]!.start).mode, 'dark', 'dark on the table in the wide');
  assert.deepEqual(personalAt(own, texts.start + 0.05), { mode: 'texts', fresh: 0, blink: false }, 'the older messages, first');
  // Long enough to read (the user's note, 2026-12-03: "I want to be able to read them"), and straight on to the call.
  assert.ok(own.message.at - texts.start >= 4.5, 'read for 4.5 s before the new one');
  assert.ok(after('phoneTexts') - own.message.at >= 4.5, 'and the new one read for 4.5 s');
  assert.equal(ids[ids.indexOf('phoneTexts') + 1], 'phoneCall', 'straight on to the call');
  assert.equal(personalAt(own, own.message.at + 1).fresh, 1);
  assert.equal(personalAt(own, after('phoneTexts') - 0.05).mode, 'texts', 'still lit on the cut away');
  assert.equal(personalAt(own, shot('phoneCall').start + 0.05).mode, 'texts', 'still lit on the messages as the call comes in');
  assert.ok(own.call > shot('phoneCall').start && own.low - own.call >= 2, 'it rings in the shot, for 2 s before the flash');
  assert.ok(shot('phoneBattery').start - own.low >= 1, 'the red flash seen for a second before the cut to the 1%');
  assert.ok(own.off - shot('phoneBattery').start >= 1 && after('phoneBattery') - own.off >= 0.8, 'the 1% blinks, then it is dark before the glance');
  const blinks = new Set<boolean>();
  for (let t = own.low; t < own.off; t += 0.05) blinks.add(personalAt(own, t).blink);
  assert.deepEqual([...blinks].sort(), [false, true], 'the 1% flashes');
  // The buzz: two short bursts for the message, then the call's, none after it dies.
  const plan = subDescentSchedule(raw);
  const [a, b, ...ring] = plan.buzzes;
  assert.ok(a!.at === own.message.at && b!.at > a!.until && b!.until - b!.at <= 0.3);
  assert.ok(ring.length >= 3 && ring[0]!.at === own.call && ring.every((r) => r.until <= own.off && r.until - r.at <= PERSONAL_BUZZ.on + 1e-9));
  // The screens drawn: the lock screen with every message (the new one only once it arrives), the call with his name,
  // the 1% on its beat, and black when dead.
  const draw = (screen: PersonalScreen): string => {
    const g = recorder();
    drawPersonalScreen(g as unknown as PersonalContext, 512, 1024, screen, own);
    return g.texts.join(' ');
  };
  const lock = draw({ mode: 'texts', fresh: 0, blink: false });
  for (const o of own.older) assert.ok(lock.includes(o.text ?? `${o.missed} missed calls`), o.text ?? 'missed calls');
  assert.ok(!lock.includes('DO NOT GO.') && draw({ mode: 'texts', fresh: 1, blink: false }).includes('DO NOT GO.'));
  assert.ok(draw({ mode: 'call', fresh: 1, blink: false }).includes('Nick Cousineau'));
  assert.ok(draw({ mode: 'low', fresh: 1, blink: true }).split(' ').filter((w) => w === '1%').length >= 2, 'the 1% in the middle, and in the status bar');
  assert.equal(draw({ mode: 'off', fresh: 1, blink: false }), '', 'dead');
});

test('in the glance his look turns from the beams down to the case on "It\'s sealed", over about 0.8 s', () => {
  const shot = raw.shots.find((s) => s.id === 'glance')!;
  const josh = shot.cast['josh']!;
  assert.equal(josh.look, 'beams');
  assert.equal(josh.lookTo?.mark, 'case');
  const sealed = subDescentSchedule(raw).lines.find((l) => l.id === 'sub_descent_josh_07')!;
  const turn = shot.start + josh.lookTo!.at;
  assert.ok(turn >= sealed.at && turn < sealed.at + 0.8, 'on "It\'s sealed"');
  assert.ok(Math.abs(josh.lookTo!.duration - 0.8) <= 0.2);
  // From behind his left shoulder: the turn to the case on his right takes his face away from the lens.
  const marks = raw.staging.marks as Record<string, V3>;
  assert.equal(shotShowsFace(shot, marks['eyes']!, raw.staging.cast['josh']!.yaw, marks, 'josh'), false);
});

test('the last shot: his face dark until the docking light finds it, slowly, and dark again before the clamps, with no light on the hull over him first', () => {
  const cabin = new CabinSet();
  try {
    const reveal = raw.shots.at(-1)!;
    const at = (name: string): THREE.Vector3 => new THREE.Vector3(...raw.staging.marks[name]!);
    const lens = new THREE.Vector3(...reveal.camera.keys[0]!.position);
    const eyes = at('eyes');
    const toLens = lens.clone().sub(eyes).normalize();
    // The hull seen over and beside his head in the reveal's picture: rays from the lens past his head's plane.
    const hull: Array<{ p: THREE.Vector3; n: THREE.Vector3 }> = [{ p: at('aftHull'), n: new THREE.Vector3(0, HULL.axisY - raw.staging.marks['aftHull']![1], -raw.staging.marks['aftHull']![2]).normalize() }];
    for (let y = eyes.y; y <= 1.75; y += 0.03) {
      for (let z = -0.45; z <= 0.85; z += 0.05) {
        if (Math.abs(z - eyes.z) < 0.11 && y < 1.53) continue; // his head
        const dir = new THREE.Vector3(eyes.x, y, z).sub(lens).normalize();
        const a = dir.y ** 2 + dir.z ** 2;
        const b = 2 * ((lens.y - HULL.axisY) * dir.y + lens.z * dir.z);
        const c = (lens.y - HULL.axisY) ** 2 + lens.z ** 2 - HULL.radius ** 2;
        const round = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
        const aft = (HULL.to - lens.x) / dir.x;
        const p = lens.clone().addScaledVector(dir, Math.min(round, aft));
        hull.push({ p, n: aft < round ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, HULL.axisY - p.y, -p.z).normalize() });
      }
    }
    let browLit = Infinity;
    let hullLit = Infinity;
    const lit = { eyes: Infinity, chin: Infinity };
    // Near full on his eyes, and dark again after it: the light keeps going down him (the user's watch, 2026-12-03).
    let full = Infinity;
    let darkAgain = Infinity;
    for (let t = reveal.start - 0.1; t < raw.cut; t += 1 / 60) {
      const s = sampleSubDescent(raw, t, options);
      cabin.setPower(s.power, s.front);
      cabin.setDocking(s.docking.level, s.docking.sweep);
      if (t < reveal.start) {
        assert.ok(cabin.lightAt(eyes, toLens) > 4 * FACE_DARK, 'lit before the cut');
        continue;
      }
      if (browLit === Infinity && cabin.dockingAt(at('brow'), toLens) > 1e-3) browLit = t;
      if (browLit === Infinity) assert.ok(cabin.lightAt(eyes, toLens) < FACE_DARK, `his face takes ${cabin.lightAt(eyes, toLens).toFixed(3)} at ${t.toFixed(2)} s`);
      if (hullLit === Infinity && hull.some((h) => cabin.dockingAt(h.p, h.n) > 1e-3)) hullLit = t;
      if (lit.eyes === Infinity && cabin.dockingAt(eyes, toLens) > 1e-3) lit.eyes = t;
      if (lit.chin === Infinity && cabin.dockingAt(at('chin'), toLens) > 1e-3) lit.chin = t;
      const onEyes = cabin.dockingAt(eyes, toLens);
      if (full === Infinity && onEyes > 1.2) full = t;
      const face = Math.max(cabin.lightAt(eyes, toLens), cabin.lightAt(at('brow'), toLens), cabin.lightAt(at('chin'), toLens));
      if (full < t && face < FACE_DARK) darkAgain = Math.min(darkAgain, t);
      else darkAgain = Infinity;
    }
    assert.ok(browLit < raw.cut - 1, `the light reaches his brow (${browLit.toFixed(2)} s)`);
    assert.ok(hullLit >= browLit, `the hull over him is lit at ${hullLit.toFixed(2)} s, before his brow (${browLit.toFixed(2)} s)`);
    assert.ok(browLit <= lit.eyes && lit.eyes <= lit.chin && lit.chin < raw.cut - 1, `brow ${browLit.toFixed(2)}, eyes ${lit.eyes.toFixed(2)}, chin ${lit.chin.toFixed(2)}: down his face`);
    assert.ok(full - browLit >= 2, `dark to lit in ${(full - browLit).toFixed(2)} s: slowly`);
    assert.ok(darkAgain < raw.cut - 0.5, `his face dark again from ${darkAgain.toFixed(2)} s, held to the cut (${raw.cut} s)`);
    assert.ok(darkAgain - full >= 1.5, `lit for ${(darkAgain - full).toFixed(2)} s`);
    // The rim stays: the overhead and the reading light are on.
    assert.ok(cabin.lights.overhead.intensity > 0 && cabin.lights.reading.intensity > 0);
  } finally {
    cabin.dispose();
  }
});

/** Distance from a camera position to a mark. */
const reach = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

test('every shot keeps its subject sharp, and each pull is quick and made with the camera still', () => {
  const ends = raw.shots.map((_, i) => raw.shots[i + 1]?.start ?? raw.cut);
  raw.shots.forEach((shot, i) => {
    const keys = shot.focus.keys;
    // A pull: two keys on different subjects, a second or less apart.
    for (let k = 1; k < keys.length; k++) {
      if (keys[k]!.on === keys[k - 1]!.on) continue;
      assert.ok(keys[k]!.t - keys[k - 1]!.t <= 1 + 1e-9, `${shot.id}: its pull from ${keys[k - 1]!.on} to ${keys[k]!.on} takes ${keys[k]!.t - keys[k - 1]!.t} s`);
    }
    for (let t = shot.start + 0.001; t < ends[i]! - 0.001; t += 1 / 30) {
      const view = sampleSubDescent(raw, t, options).view!;
      const local = t - shot.start;
      let k = 0;
      while (k + 1 < keys.length && keys[k + 1]!.t <= local) k++;
      const next = keys[k + 1];
      const pulling = next !== undefined && next.on !== keys[k]!.on && local > keys[k]!.t;
      if (pulling) {
        // The camera holds still through the pull.
        const from = sampleSubDescent(raw, shot.start + keys[k]!.t, options).view!.camera.position;
        assert.ok(reach(view.camera.position, from) < 0.01, `${shot.id} moves during its pull at ${t.toFixed(2)}`);
        continue;
      }
      const subject = keys[local < keys[0]!.t ? 0 : k]!;
      if (subject.on === undefined) continue;
      const want = reach(view.camera.position, raw.staging.marks[subject.on]!);
      assert.ok(blurAt(view.focus, want) <= SHARP, `${shot.id} at ${t.toFixed(2)}: focus ${view.focus.distance.toFixed(3)} m, ${subject.on} at ${want.toFixed(3)} m`);
    }
  });
});

// ---------------------------------------------------------------- the set

function count(root: THREE.Object3D): { triangles: number; textures: Set<THREE.Texture> } {
  let triangles = 0;
  const textures = new Set<THREE.Texture>();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh | THREE.InstancedMesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    const tris = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    triangles += tris * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
    for (const m of [mesh.material].flat()) for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
  });
  return { triangles, textures };
}

test('the cabin, its props and the ocean stay inside their budgets, with two shadow casters', () => {
  const cabin = new CabinSet();
  const phone = new CallPhone(() => null);
  const box = new SealedCase();
  const bud = new Earbud();
  const ocean = new DescentOcean(descentCues(raw));
  try {
    const inside = new THREE.Group().add(cabin.group, phone.group, box.group, bud.group);
    const casters: string[] = [];
    cabin.rig.traverse((o) => void ((o as THREE.Light).isLight && o.castShadow && casters.push(o.type)));
    assert.deepEqual(casters, ['SpotLight', 'SpotLight'], 'the panel key and the docking light cast shadows, nothing else');
    assert.ok(cabin.lights.key.castShadow && cabin.lights.docking.castShadow);
    const a = count(inside);
    const b = count(ocean.group);
    // Josh's body is about 40k more (measured in the whole-scene test below).
    assert.ok(a.triangles <= 110_000, `cabin and props: ${a.triangles} triangles`);
    assert.ok(b.triangles <= 100_000, `ocean, shape and station: ${b.triangles} triangles`);
    for (const t of [...a.textures, ...b.textures]) {
      const [w, h] = (t.userData['size'] as [number, number] | undefined) ?? [(t.image as { width?: number } | null)?.width ?? 1, (t.image as { height?: number } | null)?.height ?? 1];
      assert.ok(w <= TEXTURE_MAX && h <= TEXTURE_MAX, `${t.name}: ${w} x ${h}`);
    }
    // Nothing outside is drawn in the cabin's own lights' program set: the ocean adds no three.js light.
    let oceanLights = 0;
    ocean.group.traverse((o) => void ((o as THREE.Light).isLight && oceanLights++));
    assert.equal(oceanLights, 0);
  } finally {
    cabin.dispose();
    phone.dispose();
    box.dispose();
    bud.dispose();
    ocean.dispose();
  }
});

test('every camera is inside the hull, behind the viewport', () => {
  const inHull = (p: readonly number[]): boolean => Math.hypot(p[1]! - HULL.axisY, p[2]!) < HULL.radius - 0.05 && p[0]! > HULL.from + VIEWPORT.depth && p[0]! < HULL.to;
  for (const shot of raw.shots) for (const k of shot.camera.keys) assert.ok(inHull(k.position), `${shot.id} camera at ${k.position.join(', ')}`);
});

test('Josh in the front seat, the case on it beside him, the phone on the console and the papers on the table', () => {
  const { cast, props, marks } = raw.staging;
  const josh = cast['josh']!;
  assert.ok(josh.position[0] > FRONT_SEAT.front && josh.position[0] < FRONT_SEAT.back + 0.3, 'in the seat, facing the viewport');
  assert.ok(josh.position[2] > FRONT_SEAT.from && josh.position[2] < FRONT_SEAT.to);
  const box = props.case.position;
  assert.ok(box[0] > FRONT_SEAT.front && box[0] < FRONT_SEAT.back && box[2] > FRONT_SEAT.from && box[2] < FRONT_SEAT.to, 'the case is on the seat');
  assert.ok(Math.abs(box[2] - josh.position[2]) > 0.4, 'beside him, not under him');
  const phone = props.phone.position;
  assert.ok(phone[0] > HULL.from && phone[0] < CONSOLE.front && Math.abs(phone[2]) < CONSOLE.half, 'the phone is on the console');
  for (const id of ['letter', 'rejections', 'notice', 'report', 'email', 'badge', 'manifest']) assert.ok(marks[id], `the ${id} has a mark`);
  // Each paper's mark is on its sheet, on the table.
  for (const [mark, piece] of [['letter', 'letter'], ['report', 'report'], ['circular', 'circular'], ['email', 'email'], ['notice', 'notice'], ['rejections', 'rejectNorthern'], ['badge', 'badge']] as const) {
    const p = DOSSIER[piece];
    assert.ok(Math.hypot(marks[mark]![0] - p.x, marks[mark]![2] - p.z) < 0.01 && Math.abs(marks[mark]![1] - dossierHeight(p)) < 0.01, `the ${mark} mark is on it`);
  }
  // Every mark a shot names, for focus or a look, is one of the staging's.
  for (const shot of raw.shots) {
    for (const k of shot.focus.keys) if (k.on) assert.ok(marks[k.on], `${shot.id} focuses on "${k.on}"`);
    const look = shot.cast['josh']?.look;
    if (look) assert.ok(marks[look], `${shot.id} looks at "${look}"`);
  }
});

test('no frame of the hull crosses a porthole', () => {
  for (const x of RIB_STATIONS) for (const p of PORTHOLES) assert.ok(Math.abs(x - p.x) > 0.29 + 0.05, `the frame at ${x} crosses the porthole at ${p.x}`);
});

// ---------------------------------------------------------------- the shape's pass and its sound

test('the shape comes from the dark and goes into it, never touches the sub, dims the beams it fills and rocks the sub', () => {
  const ocean = new DescentOcean(descentCues(raw));
  try {
    const body = ocean.shape.getObjectByName('shape-body') as THREE.Mesh;
    const beams: THREE.ShaderMaterial[] = [];
    ocean.group.traverse((o) => void (o.name === 'beam' && beams.push((o as THREE.Mesh).material as THREE.ShaderMaterial)));
    const lamps = BOW_LAMPS.map((l) => ({ at: new THREE.Vector3(...l.at), dir: new THREE.Vector3(...l.aim).sub(new THREE.Vector3(...l.at)).normalize(), range: l.range ?? 16 }));
    const p = new THREE.Vector3();
    const lit = (q: THREE.Vector3): boolean =>
      lamps.some((l) => {
        const v = q.clone().sub(l.at);
        const along = v.dot(l.dir);
        return along > 0 && along < l.range && v.addScaledVector(l.dir, -along).length() < Math.tan(THREE.MathUtils.degToRad(24)) * along + 0.5;
      });
    let dimmest = 1;
    for (let u = 0; u <= 1.0001; u += 0.02) {
      ocean.setShape(u);
      const pos = body.geometry.getAttribute('position');
      for (let v = 0; v < pos.count; v += 7) {
        p.fromBufferAttribute(pos, v);
        // Clear of the hull, its lamps and its fittings, with room to spare.
        const inSub = p.x > -2.4 && p.x < HULL.to + 0.3 && Math.hypot(p.y - HULL.axisY, p.z) < HULL.radius + 0.35;
        assert.ok(!inSub, `at ${u.toFixed(2)} the shape is inside the sub at ${p.toArray().map((x) => x.toFixed(2))}`);
        // Waiting and gone, nothing of it is in a lamp's light: it never appears or vanishes in view.
        if (u === 0 || u > 1) assert.ok(!lit(p), `at ${u.toFixed(2)} a lamp lights it at ${p.toArray().map((x) => x.toFixed(2))}`);
      }
      const level = Math.min(...beams.map((b) => b.uniforms['uLevel']!.value as number));
      if (u === 0 || u > 1) assert.equal(level, 1, 'the beams are whole when it is not there');
      dimmest = Math.min(dimmest, level);
    }
    assert.ok(dimmest < 0.8, `its bulk dims a beam (to ${dimmest.toFixed(2)})`);
  } finally {
    ocean.dispose();
  }
  // The rock: one slow roll during the pass, about a degree, and none with reduced motion.
  const { shape } = raw.cues;
  assert.deepEqual(rockAt(shape, shape.at, false), { roll: 0, lift: 0 });
  assert.deepEqual(rockAt(shape, shape.at + shape.duration, false), { roll: 0, lift: 0 });
  let most = 0;
  for (let t = shape.at; t < shape.at + shape.duration; t += 0.05) {
    most = Math.max(most, Math.abs(rockAt(shape, t, false).roll));
    assert.deepEqual(rockAt(shape, t, true), { roll: 0, lift: 0 });
  }
  assert.ok(most > 0.5 * ROCK.roll && most <= ROCK.roll + 1e-9);
});

test('the swell: silent at both ends, loudest in its middle, and low', () => {
  const rate = 8000;
  const x = renderSwell(rate);
  assert.equal(x.length, Math.round(SWELL.seconds * rate));
  const peak = (from: number, to: number): number => x.subarray(Math.round(from * rate), Math.round(to * rate)).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(peak(0, 0.05) < 0.02 && peak(SWELL.seconds - 0.05, SWELL.seconds) < 0.02, 'it fades in and out');
  assert.ok(Math.abs(peak(0, SWELL.seconds) - 0.9) < 1e-6);
  assert.ok(peak(SWELL.seconds * 0.35, SWELL.seconds * 0.65) > 0.8, 'its peak is in the middle');
  // Low: it crosses zero no faster than about 120 times a second (its upper layer near 76 Hz, the rest below).
  let crossings = 0;
  for (let i = 1; i < x.length; i++) if ((x[i - 1]! < 0) !== (x[i]! < 0)) crossings++;
  assert.ok(crossings / SWELL.seconds < 2 * 120, `${(crossings / SWELL.seconds / 2).toFixed(0)} Hz`);
});

// ---------------------------------------------------------------- the whole scene, headless

class El {
  className = '';
  textContent = '';
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  children: El[] = [];
  parent: El | null = null;
  readonly ownerDocument = { createElement: () => new El() };
  readonly classList = {
    add: (c: string) => void (this.className = `${this.className} ${c}`.trim()),
    remove: (c: string) => void (this.className = this.className.split(' ').filter((x) => x !== c).join(' ')),
  };
  setAttribute(k: string, v: string): void {
    this.attrs[k] = v;
  }
  append(...nodes: El[]): void {
    for (const n of nodes) {
      n.parent = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes: El[]): void {
    this.children = [];
    this.append(...nodes);
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  find(className: string): El | undefined {
    if (this.className === className) return this;
    for (const c of this.children) {
      const hit = c.find(className);
      if (hit) return hit;
    }
    return undefined;
  }
  get text(): string {
    return this.textContent + this.children.map((c) => c.text).join('');
  }
}

class FakeWindow implements SceneWindow {
  innerWidth = 1280;
  innerHeight = 720;
  devicePixelRatio = 1;
  readonly frames = new Map<number, (t: number) => void>();
  readonly timers = new Map<number, { fn: () => void; ms: number }>();
  readonly listeners = new Set<() => void>();
  private id = 0;
  requestAnimationFrame(fn: (t: number) => void): number {
    this.frames.set(++this.id, fn);
    return this.id;
  }
  cancelAnimationFrame(id: number): void {
    this.frames.delete(id);
  }
  setTimeout(fn: () => void, ms: number): number {
    this.timers.set(++this.id, { fn, ms });
    return this.id;
  }
  clearTimeout(id: number): void {
    this.timers.delete(id);
  }
  addEventListener(_type: 'resize', fn: () => void): void {
    this.listeners.add(fn);
  }
  removeEventListener(_type: 'resize', fn: () => void): void {
    this.listeners.delete(fn);
  }
  runFrames(): void {
    const due = [...this.frames.values()];
    this.frames.clear();
    for (const fn of due) fn(0);
  }
  runTimers(maxMs: number): void {
    for (const [id, t] of [...this.timers]) {
      if (t.ms > maxMs) continue;
      this.timers.delete(id);
      t.fn();
    }
  }
}

async function settle(done?: () => boolean): Promise<void> {
  for (let i = 0; i < (done ? 2000 : 5); i++) {
    if (done?.()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  if (done) assert.ok(done(), 'timed out');
}

function rig(opts: { reducedFlashing?: boolean; failClip?: string } = {}) {
  const ctx = new FakeAudioContext();
  const out = new GainNode(ctx as unknown as AudioContext) as unknown as FakeNode;
  const win = new FakeWindow();
  const parent = new El();
  const canvas = new El();
  const seen = {
    assets: null as SubDescentAssets | null,
    scene: null as THREE.Scene | null,
    frames: [] as FocusSample[],
    picturesMade: 0,
    picturesDisposed: 0,
    /** What was visible at each frame drawn: the cabin, the ocean and Thalassa. */
    shown: [] as Array<{ cabin: boolean; ocean: boolean; station: boolean }>,
    revealed: [] as Array<{ cabin: boolean; ocean: boolean; shape: boolean; station: boolean }>,
    /** The lights the renderer would count at each compile and frame (three.js builds a program per light set). */
    lights: [] as string[],
    /** Meshes the warm-up's unseen frame would leave out for being off camera (their buffers then upload on a later cut). */
    culledAtWarm: [] as number[],
  };
  const lightSet = (): string => {
    const lights: string[] = [];
    seen.scene?.traverseVisible((o) => {
      if ((o as THREE.Light).isLight) lights.push(`${o.type}${(o as THREE.Light).castShadow ? '+shadow' : ''}`);
    });
    return lights.sort().join(',');
  };
  const loader: BodyModelLoader = { loadAsync: async (url) => ({ scene: await loadWithoutTextures(new URL(url, PUBLIC)) }) };
  const visible = (name: string): boolean => {
    const o = seen.scene?.getObjectByName(name);
    return o ? o.visible : false;
  };
  const fakePicture: typeof createPicture = (_surface, _quality, scene) => {
    seen.picturesMade++;
    seen.scene = scene;
    return {
      renderer: { setRenderTarget: () => undefined, render: () => undefined },
      compile: async () => {
        seen.revealed.push({ cabin: visible('sub-cabin'), ocean: visible('descent-ocean'), shape: visible('the-shape'), station: visible('thalassa') });
        seen.lights.push(lightSet());
        let culled = 0;
        scene.traverseVisible((o) => void (o.frustumCulled && ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) && culled++));
        seen.culledAtWarm.push(culled);
      },
      render: (focus) => {
        seen.frames.push(focus);
        seen.shown.push({ cabin: visible('sub-cabin'), ocean: visible('descent-ocean'), station: visible('thalassa') });
        seen.lights.push(lightSet());
      },
      setSize: () => undefined,
      dispose: () => void seen.picturesDisposed++,
    };
  };
  const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;
  const scene = new SubDescent({
    renderer,
    audio: { ctx: ctx as unknown as AudioContext, out: out as unknown as AudioNode, volumes: { voice: 0.9, music: 0.5, sfx: 0.7 } },
    quality: 'medium',
    reducedMotion: () => false,
    reducedFlashing: () => opts.reducedFlashing ?? false,
    subtitles: () => true,
    parent: parent as unknown as HTMLElement,
    deps: {
      win,
      createPicture: fakePicture,
      loadAssets: async (files, signal) =>
        (seen.assets = await loadSubDescentAssets(
          {
            baseUrl: '',
            gltf: async () => loader,
            mocap: async () => new MocapLibrary(core as unknown as RawMocapFile),
            audio: async (url) => {
              if (opts.failClip && url.includes(opts.failClip)) throw new Error(`HTTP 404 for ${url}`);
              return { url, duration: url.includes('/vo/') ? mp3Seconds(new URL(url, PUBLIC)) : 3 } as unknown as AudioBuffer;
            },
          },
          files,
          signal,
        )),
    },
  });
  const sources = (part: string): FakeSource[] => ctx.nodes.filter((n): n is FakeSource => n instanceof FakeSource && ((n.buffer as { url?: string }).url ?? '').includes(part));
  const runTo = async (time: number, step = 0.25): Promise<void> => {
    const t0 = 0.1;
    while (ctx.currentTime < t0 + time - 1e-9) {
      ctx.advance(Math.min(step, t0 + time - ctx.currentTime));
      win.runFrames();
    }
    await settle();
  };
  return { scene, ctx, out, win, parent, canvas, seen, sources, runTo };
}

function assertFreed(r: ReturnType<typeof rig>): void {
  r.win.runTimers(1000);
  assert.equal(r.parent.children.length, 0, 'the overlay is gone');
  assert.equal(r.canvas.className, '', 'the borrowed canvas is put back under the black');
  assert.equal(r.win.frames.size, 0, 'no frame is pending');
  assert.equal(r.win.timers.size, 0, 'no timer is pending');
  assert.equal(r.win.listeners.size, 0, 'no listener is left');
  assert.equal(r.seen.picturesDisposed, r.seen.picturesMade, 'every picture is disposed');
  if (r.seen.assets) {
    assert.equal(r.seen.assets.bodies.get('josh'), undefined, 'Josh\'s model is freed');
    assert.equal(r.seen.assets.clips.lines.size, 0, 'the voice clips are dropped');
  }
  for (const node of r.ctx.nodes) {
    if (node === r.ctx.destination || node === r.out) continue;
    assert.equal(reaches(node, r.out), false, `a ${node.kind} node still reaches the output`);
    if (node instanceof FakeSource) assert.notEqual(node.stopAt, null, 'every source was stopped');
  }
}

/** Every disposable in the scene now, with whether it has been disposed since. */
function watch(r: ReturnType<typeof rig>): () => string[] {
  const live = new Map<object, string>();
  const track = (thing: THREE.BufferGeometry | THREE.Material | THREE.Texture, label: string): void => {
    if (live.has(thing)) return;
    live.set(thing, label);
    (thing as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', () => live.delete(thing));
  };
  r.seen.scene!.traverse((o) => {
    if (o instanceof THREE.Light) {
      const dispose = o.dispose.bind(o);
      live.set(o, `light ${o.type}`);
      o.dispose = () => {
        live.delete(o);
        dispose();
      };
      return;
    }
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
    track(mesh.geometry, `geometry of ${o.name || o.parent?.name}`);
    for (const m of [mesh.material].flat()) {
      track(m, `material ${m.name} of ${o.name || o.parent?.name}`);
      for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) track(v as THREE.Texture, `texture of ${m.name}`);
      const uniforms = (m as THREE.ShaderMaterial).uniforms ?? {};
      for (const u of Object.values(uniforms)) if ((u.value as THREE.Texture | null)?.isTexture) track(u.value as THREE.Texture, `uniform texture of ${m.name}`);
    }
  });
  return () => [...live.values()];
}

/** Josh's skin as it is drawn now: every few vertices of his skinned meshes, in the world. */
function skinPoints(josh: THREE.Object3D): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  josh.updateMatrixWorld(true);
  josh.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.visible) return;
    mesh.skeleton.update();
    const n = mesh.geometry.getAttribute('position').count;
    for (let i = 0; i < n; i += 3) points.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
  });
  return points;
}

test('the whole scene: one set drawn whole, the warm-up sees everything, the beds from first picture to cut, and all of it freed', async () => {
  // The station's exterior uniforms, which the ocean writes while it plays, as the session left them.
  const station = { water: exteriorUniforms.uWaterColor.value.getHex(), density: exteriorUniforms.uWaterDensity.value, lamps: exteriorUniforms.uLampCount.value };
  const r = rig();
  const abort = new AbortController();
  const done = r.scene.play(abort.signal);
  await settle(() => r.win.frames.size > 0);
  const left = watch(r);
  assert.ok(left().length > 60, `watching ${left().length} resources`);
  assert.deepEqual(r.seen.revealed, [{ cabin: true, ocean: true, shape: true, station: true }], 'the warm-up compiles the cabin, the ocean, the shape and Thalassa');
  assert.deepEqual(r.seen.culledAtWarm, [0], 'the warm-up draws everything, on camera or not');
  assert.equal(r.canvas.className, 'cinematic-picture', 'the borrowed canvas is raised over the black');

  // Josh rests in the seat: no part of him inside the seat, the console or the case; the earbud on his head.
  const scene = r.seen.scene!;
  const josh = scene.children.find((o) => o.getObjectByProperty('isSkinnedMesh', true))!;
  assert.ok(josh, 'Josh is on stage');
  const earbud = scene.getObjectByName('earbud')!;
  assert.ok((earbud.parent as THREE.Bone).isBone, 'the earbud rides his head bone');
  const solid = ['front-seat', 'front-seat-back', 'console', 'console-pedestal'].map((name) => ({ name, box: new THREE.Box3().setFromObject(scene.getObjectByName(name)!).expandByScalar(-0.015) }));
  solid.push({ name: 'case', box: new THREE.Box3().setFromObject(scene.getObjectByName('sealed-case')!).expandByScalar(-0.01) });
  let triangles = 0;
  josh.traverse((o) => {
    const g = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry : null;
    if (g) triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  });
  assert.ok(triangles <= 40_000, `Josh: ${triangles} triangles`);
  const skin = skinPoints(josh);
  assert.ok(skin.length > 500);
  for (const { name, box } of solid) {
    const inside = skin.filter((p) => box.containsPoint(p));
    assert.equal(inside.length, 0, `${inside.length} of his skin's points inside the ${name}, e.g. ${inside[0]?.toArray().map((v) => v.toFixed(3)).join(', ')}`);
  }
  // The dossier, the badge and the manifest are all on the set, clear of him, the case and the phone.
  const prop = (name: string): THREE.Box3 => new THREE.Box3().setFromObject(scene.getObjectByName(name)!);
  const clear = [{ name: 'case', box: prop('sealed-case') }, { name: 'phone', box: prop('call-phone') }];
  for (const name of ['manifest', 'paper-report', 'paper-letter', 'paper-notice', 'paper-email', 'paper-rejectNorthern', 'lanyard']) {
    assert.ok(scene.getObjectByName(name), `the ${name} is on the set`);
    const box = prop(name).expandByScalar(-0.002);
    for (const other of clear) assert.ok(!box.intersectsBox(other.box), `the ${name} overlaps the ${other.name}`);
    assert.equal(skin.filter((p) => box.containsPoint(p)).length, 0, `Josh reaches into the ${name}`);
  }

  const plan = subDescentSchedule(raw);
  // The glance: his head, facing the beams at the cut, has turned down toward the case on his right a second later.
  const glance = raw.shots.find((s) => s.id === 'glance')!;
  const toCase = (): number => {
    const head = (josh.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).skeleton.bones.find((b) => /head$/i.test(b.name)) ?? josh;
    head.updateWorldMatrix(true, false);
    const at = head.getWorldPosition(new THREE.Vector3());
    const facing = new THREE.Vector3(...markFacing(raw.staging.cast['josh']!.yaw));
    // The head's own facing, from its turn relative to the body's rest.
    const q = head.getWorldQuaternion(new THREE.Quaternion());
    const rest = headRest ??= q.clone();
    const now = facing.applyQuaternion(q.clone().multiply(rest.clone().invert()));
    return THREE.MathUtils.radToDeg(now.angleTo(new THREE.Vector3(...raw.staging.marks['case']!).sub(at)));
  };
  let headRest: THREE.Quaternion | undefined;
  await r.runTo(glance.start + 0.02);
  const before = toCase();
  await r.runTo(glance.start + 1.4);
  const after = toCase();
  assert.ok(after < before - 25, `his head turns toward the case: ${before.toFixed(0)} to ${after.toFixed(0)} degrees off it`);
  await r.runTo(raw.cut - 0.1);
  assert.ok(r.seen.shown.length > 100);
  // Every frame draws the one set, the cabin and the ocean together; Thalassa only once armed (and in the warm-up).
  assert.ok(r.seen.shown.every((s) => s.cabin && s.ocean), 'the cabin and the ocean in every frame');
  // Every frame counts the lights the warm-up compiled with, so no shot builds a program of its own.
  assert.deepEqual([...new Set(r.seen.lights)], [r.seen.lights[0]], 'one light set from the first frame to the last');

  // Every line is played; every sound the scene names is played, but a one-shot no cue uses (the ballast hiss, cut
  // after the user's note, 2026-12-03).
  for (const { id } of plan.lines) assert.equal(r.sources(`/vo/${id}.mp3`).length, 1, id);
  const cued = new Set<string>(raw.oneShots.map((o) => o.sound));
  for (const [role, name] of Object.entries(raw.sounds)) {
    if ((SUB_ONE_SHOTS as readonly string[]).includes(role) && !cued.has(role)) continue;
    const urls = [SAMPLE_URLS[name as keyof typeof SAMPLE_URLS]].flat();
    assert.ok(urls.some((url) => r.sources(url).length > 0), `${name} is heard`);
  }
  // The beds run from the first picture and stop dead on the cut; the clamps start on it.
  const t0 = 0.1;
  for (const bed of ['sub-deep-sea', 'sub-motor-hum', 'sub-hull-water']) {
    const [s, more] = r.sources(bed);
    assert.ok(s && !more, `${bed} plays once`);
    assert.ok(Math.abs(s.started![0]! - (t0 + plan.pictureAt)) < 1e-6, `${bed} starts with the first picture`);
    assert.ok(s.loop, `${bed} loops`);
    assert.ok(s.stopAt! <= t0 + raw.cut + 0.05 && s.stopAt! >= t0 + raw.cut, `${bed} stops on the cut`);
  }
  const [clamps] = r.sources('docking-clamps');
  assert.ok(Math.abs(clamps!.started![0]! - (t0 + raw.cut)) < 1e-6);
  // The swell, made in the scene, leads the shape's pass and is stopped by the cut.
  const made = r.ctx.nodes.filter((n): n is FakeSource => n instanceof FakeSource && (n.buffer as { url?: string } | null)?.url === undefined && n.buffer !== null);
  assert.equal(made.length, 1, 'one swell');
  assert.ok(Math.abs(made[0]!.started![0]! - (t0 + raw.cues.shape.at - SWELL.lead)) < 1e-6, 'it starts a second before the pass');
  assert.ok(made[0]!.stopAt! <= t0 + raw.cut + 0.05);

  await r.runTo(raw.cut + raw.blackSeconds + 0.05, 0.05);
  await done;
  assert.deepEqual(left(), [], 'everything the scene made is freed');
  assert.deepEqual(
    { water: exteriorUniforms.uWaterColor.value.getHex(), density: exteriorUniforms.uWaterDensity.value, lamps: exteriorUniforms.uLampCount.value },
    station,
    "the station's shared exterior uniforms are given back",
  );
  // The clamps ring out over whatever follows; once they have, the graph lets go.
  r.ctx.advance(4);
  for (const s of r.ctx.nodes) if (s instanceof FakeSource && s.stopAt === null) s.stop(r.ctx.currentTime);
  r.ctx.advance(0.01);
  assertFreed(r);
});

test('skipping mid-scene frees everything at once', async () => {
  const r = rig();
  const abort = new AbortController();
  const done = r.scene.play(abort.signal);
  await settle(() => r.win.frames.size > 0);
  const left = watch(r);
  await r.runTo(raw.cues.shape.at + 1);
  abort.abort();
  await done;
  assert.deepEqual(left(), []);
  assert.ok(r.sources('').every((s) => s.stopAt! <= r.ctx.currentTime + 0.05), 'the sound stops at once');
  assertFreed(r);
});

test('a clip that fails rejects the scene and frees the rest', async () => {
  const r = rig({ failClip: 'sub_descent_josh_04' });
  await assert.rejects(r.scene.play(new AbortController().signal), /HTTP 404/);
  assert.equal(r.seen.picturesMade, 0);
  assertFreed(r);
});

test('the scene module is what the opening registry loads', async () => {
  assert.equal(loadSubDescentData().scene.shots.length, raw.shots.length);
  const { OPENING_SCENES } = await import('../app/openingCinematic.ts');
  assert.ok('sub_descent' in OPENING_SCENES);
});
