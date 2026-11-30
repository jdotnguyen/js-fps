import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../core/validate.ts';
import { Rng } from '../core/rng.ts';
import { validateScoreTable, type ScoreTable } from '../data/types/scores.ts';
import scoresJson from '../data/scores.json' with { type: 'json' };
import { ScorePlayer, type RenderedScore, type ScoreAudio, type StereoPair } from './scorePlayer.ts';
import { MEDBAY_BEAT, MEDBAY_LOOP, renderMedbay } from './scores/medbay.ts';
import { existsSync, readFileSync } from 'node:fs';

// adaptive-music: "The medbay score follows the scene", "The medbay score keeps the monitor's time", "Distance to the
// glass drives the glass layer", "Her motif returns in the aftermath" (overhaul-priya-r08-death D31).

const TABLE: ScoreTable = validate(validateScoreTable, scoresJson, 'data/scores.json');
const DEF = TABLE['medbay']!;
const pairOf = (): StereoPair => ({ left: new Float32Array(4), right: new Float32Array(4) });

class Recorder implements ScoreAudio {
  t = 10;
  readonly gains = new Map<string, number>();
  readonly shots: number[] = [];
  private next = 0;
  now(): number {
    return this.t;
  }
  bus() {
    return { setGain: () => {}, release: () => {} };
  }
  layer() {
    const name = DEF.layers[this.next++]!;
    return { setGain: (v: number) => void this.gains.set(name, v), stop: () => void this.gains.delete(name) };
  }
  oneShot(_bus: unknown, _data: StereoPair, _sr: number, _when: number, gain: number): void {
    this.shots.push(gain);
  }
}

async function playing(): Promise<{ audio: Recorder; player: ScorePlayer }> {
  const audio = new Recorder();
  let land: (r: RenderedScore) => void = () => {};
  const player = new ScorePlayer(audio, TABLE, () => new Promise<RenderedScore>((r) => (land = r)), () => {});
  player.cue('medbay', 'enter');
  land({ sampleRate: 8000, layers: Object.fromEntries(DEF.layers.map((l) => [l, pairOf()])), stingers: { stab: [pairOf()] } });
  await Promise.resolve();
  await Promise.resolve();
  return { audio, player };
}

const loud = (audio: Recorder): string[] => [...audio.gains].filter(([, v]) => v > 0.001).map(([k]) => k).sort();

test('Her motif: the priya layer plays through the rescue and not during the kill', async () => {
  const { audio, player } = await playing();
  for (const cue of ['triage', 'sit', 'armory']) {
    player.cue('medbay', cue);
    assert.ok((audio.gains.get('priya') ?? 0) > 0.5, cue);
  }
  for (const cue of ['emerge', 'walk', 'kill:impale', 'kill:slam', 'kill:throw', 'kill:still']) {
    player.cue('medbay', cue);
    assert.equal(audio.gains.get('priya') ?? 0, 0, cue);
  }
});

test('Silence at the fall / Silence at the stare: every layer out, the distance tie off, then the music comes back', async () => {
  const { audio, player } = await playing();
  for (const cue of ['hush', 'kill:noticed']) {
    player.cue('medbay', cue);
    assert.deepEqual(loud(audio), [], cue);
    assert.equal(player.inspect('medbay').distance, false, `${cue}: the glass layer is not held up by the tie`);
    for (let i = 0; i < 20; i++) player.update(0.1, { x: 0, y: 0, z: 45 }, () => ({ x: 0, y: 0, z: 45.7 }));
    assert.deepEqual(loud(audio), [], `${cue}: still silent while the player stands at the glass`);
  }
  player.cue('medbay', 'dread');
  assert.ok(loud(audio).includes('drone'));
  player.cue('medbay', 'walk');
  assert.ok(loud(audio).includes('pulse') && loud(audio).includes('rise'));
});

test('the kill beats cue the score by their own events, and the slams duck it', async () => {
  for (const ev of ['kill:noticed', 'kill:impale', 'kill:slam', 'kill:throw', 'kill:still']) assert.ok(ev in DEF.cues, ev);
  assert.equal(DEF.duck?.event, 'kill:impact');
  assert.ok((DEF.cues['kill:impale']!.layers!['brutal'] ?? 0) > 0.5);
});

test('Her motif is faded out before Okafor speaks in the aftermath', async () => {
  const { audio, player } = await playing();
  player.cue('medbay', 'aftermath');
  assert.ok((audio.gains.get('hold') ?? 0) > 0.5);
  player.cue('medbay', 'aftermath_out');
  player.update(1.2, null, () => null);
  assert.ok((audio.gains.get('hold') ?? 0) < 0.02, 'the motif has stopped before line 20');
});

test('Ends with the intercom: the end cue silences every layer and frees the score', async () => {
  const { audio, player } = await playing();
  player.cue('medbay', 'aftermath');
  assert.ok((audio.gains.get('hold') ?? 0) > 0.5, 'her motif, slowed, in the aftermath');
  player.cue('medbay', 'end');
  assert.deepEqual(loud(audio), []);
  player.update(1.2, null, () => null);
  assert.equal(player.inspect('medbay').state, 'idle');
});

test('Walking up to the glass: the glass layer is louder at the viewing strip than at the back of the room', async () => {
  const { audio, player } = await playing();
  player.cue('medbay', 'triage');
  const glassAt = (z: number): number => {
    for (let i = 0; i < 60; i++) player.update(0.1, { x: 0, y: 0, z }, () => ({ x: 1, y: 1.5, z: 45.72 }));
    return audio.gains.get('glass') ?? 0;
  };
  const back = glassAt(39);
  const strip = glassAt(45.1);
  assert.ok(strip > back + 0.3, `${back} -> ${strip}`);
});

test('One clock: the score beat is the monitor interval, and the rendered loop is whole beats of it', () => {
  assert.equal(DEF.beat, MEDBAY_BEAT);
  assert.ok(Math.abs(MEDBAY_LOOP - DEF.beat * DEF.beatsPerBar * DEF.bars) < 0.01);
  const r = renderMedbay(4000, new Rng('medbay-test'));
  for (const name of DEF.layers) {
    const l = r.layers[name];
    assert.ok(l, name);
    assert.equal(l.left.length, Math.round(4000 * MEDBAY_LOOP), name);
    let energy = 0;
    for (const v of l.left) energy += v * v;
    assert.ok(energy > 0, `${name} is not silent`);
  }
  assert.ok(r.stingers['stab']?.length === 1);
});

// priya-backstab-at-glass D8 (adaptive-music "The medbay score hits the stab"): a recorded orchestral hit on the stab.
const kills = JSON.parse(readFileSync(new URL('../data/kills.json', import.meta.url), 'utf8')) as {
  mauled: { beats: Array<{ id: string; events?: Array<{ t: number; do: string; id?: string[] }> }> };
};

test('On the stab: the medbay score names a recorded hit, fired by the impale beat with the stab\'s impact sound, played at once', async () => {
  const hit = DEF.stingers['impale'];
  assert.ok(hit && typeof hit === 'object', 'a recorded stinger');
  assert.ok(existsSync(new URL(`../../public/${hit.file}`, import.meta.url)), `${hit.file} is shipped`);
  const impale = kills.mauled.beats.find((b) => b.id === 'impale')!.events!;
  const stinger = impale.find((e) => e.do === 'stinger' && e.id?.[0] === 'impale');
  const stab = impale.find((e) => e.do === 'sfx' && e.id?.includes('impale_backstab'));
  assert.ok(stinger && stab && Math.abs(stinger.t - stab.t) <= 0.05, 'the hit is fired within 0.05 s of the stab sound');
  // The score plays it the moment it is asked, over its layers.
  const audio = new Recorder();
  const clip = { sampleRate: 48000, data: pairOf() };
  (audio as Recorder & { decode: ScoreAudio['decode'] }).decode = () => Promise.resolve(clip);
  let land: (r: RenderedScore) => void = () => {};
  const player = new ScorePlayer(audio, TABLE, () => new Promise<RenderedScore>((r) => (land = r)), () => {});
  player.cue('medbay', 'walk');
  land({ sampleRate: 8000, layers: Object.fromEntries(DEF.layers.map((l) => [l, pairOf()])), stingers: { stab: [pairOf()] } });
  for (let i = 0; i < 4; i++) await Promise.resolve();
  player.stinger('impale');
  assert.deepEqual(audio.shots, [hit.gain], 'one hit, at its level');
});

test('Skipped scene: no cue plays the hit, so a skip or a restore past the stab (which only cue the score) never does', async () => {
  for (const [name, cue] of Object.entries(DEF.cues)) assert.notEqual(cue.stinger, 'impale', `cue ${name}`);
  const { audio, player } = await playing();
  for (const cue of Object.keys(DEF.cues)) player.cue('medbay', cue);
  assert.ok(audio.shots.every((g) => g !== (DEF.stingers['impale'] as { gain: number }).gain || g === DEF.stingers['stab']), 'only the emerge stab');
});

test('The medbay score breathes only through her panic: breath under dread, faded out by the sit within about 1.5 s, absent at the armory', async () => {
  const { audio, player } = await playing();
  player.cue('medbay', 'dread');
  player.update(1.5, null, () => null);
  assert.ok((audio.gains.get('breath') ?? 0) > 0.3, 'audible under the drone');
  player.cue('medbay', 'sit');
  player.update(1.5, null, () => null);
  assert.ok((audio.gains.get('breath') ?? 0) < 0.02, `gone at the beds (${audio.gains.get('breath')})`);
  for (const cue of ['sit', 'armory']) assert.equal(DEF.cues[cue]!.layers?.['breath'] ?? 0, 0, `${cue} has no breath layer`);
});

test('Lights-on horror swell: medbay score registers recorded lightsReveal stinger and skips never replay it via cues', async () => {
  const swell = DEF.stingers['lightsReveal'];
  assert.ok(swell && typeof swell === 'object', 'a recorded stinger');
  assert.ok(existsSync(new URL(`../../public/${swell.file}`, import.meta.url)), `${swell.file} is shipped`);
  for (const [name, cue] of Object.entries(DEF.cues)) assert.notEqual(cue.stinger, 'lightsReveal', `cue ${name}`);
  const audio = new Recorder();
  const clip = { sampleRate: 44100, data: pairOf() };
  (audio as Recorder & { decode: ScoreAudio['decode'] }).decode = () => Promise.resolve(clip);
  let land: (r: RenderedScore) => void = () => {};
  const player = new ScorePlayer(audio, TABLE, () => new Promise<RenderedScore>((r) => (land = r)), () => {});
  player.cue('medbay', 'enter');
  land({ sampleRate: 8000, layers: Object.fromEntries(DEF.layers.map((l) => [l, pairOf()])), stingers: { stab: [pairOf()] } });
  for (let i = 0; i < 4; i++) await Promise.resolve();
  player.stinger('lightsReveal');
  assert.deepEqual(audio.shots, [swell.gain], 'lightsReveal swell played at its gain');
});
