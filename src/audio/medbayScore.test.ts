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

// priya-cart-throw-death D11: the toss into the cart and the down-stab take the slams' cues.
test('the kill beats cue the score by their own events, and the impacts duck it', async () => {
  for (const ev of ['kill:noticed', 'kill:impale', 'kill:toss', 'kill:stab', 'kill:throw', 'kill:still']) assert.ok(ev in DEF.cues, ev);
  assert.ok(!('kill:slam' in DEF.cues), 'no cue waits on a beat the kill no longer plays');
  assert.equal(DEF.duck?.event, 'kill:impact');
  assert.ok((DEF.cues['kill:impale']!.layers!['brutal'] ?? 0) > 0.5);
});

test('Ends with the intercom: the end cue silences every layer and frees the score', async () => {
  const { audio, player } = await playing();
  player.cue('medbay', 'aftermath');
  assert.equal(audio.gains.get('priya') ?? 0, 0, 'her motif never returns after the attack');
  player.cue('medbay', 'end');
  assert.deepEqual(loud(audio), []);
  player.update(1.2, null, () => null);
  assert.equal(player.inspect('medbay').state, 'idle');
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

test('Her motif never returns after the attack starts (ep01-playthrough-audit): no cue from the impale on plays it', () => {
  const after = ['kill:impale', 'kill:toss', 'kill:stab', 'kill:throw', 'kill:still', 'aftermath', 'aftermath_out'];
  for (const cue of after) assert.equal(DEF.cues[cue]!.layers?.['priya'] ?? 0, 0, cue);
  assert.ok(!DEF.layers.includes('hold'), 'the slowed aftermath motif is gone');
});
