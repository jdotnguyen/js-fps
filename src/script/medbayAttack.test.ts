/**
 * The R08 medical bay attack as the player sees it (medbay-attack spec, change overhaul-priya-r08-death): the lines it
 * speaks, and (as the scene lands) its staging, Jay's helplessness, the aftermath and skip/restore.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DialogueLibrary } from '../dialogue/library.ts';
import { validateSequences } from './schema.ts';
import { readLevel } from '../data/levels/readLevel.ts';

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const library = new DialogueLibrary(json('../data/dialogue/speakers.json'), {
  slice01: json('../data/episodes/ep01/dialogue/slice01.json'),
  slice01_action: json('../data/episodes/ep01/dialogue/slice01_action.json'),
  slice01_rounds: json('../data/episodes/ep01/dialogue/slice01_rounds.json'),
});
const secGlass = validateSequences({ 'action_security.json': json('../data/episodes/ep01/sequences/action_security.json') }).find((d) => d.id === 'sec_glass')!;

/** Every line id a step tree says (`say` steps and a kill step's lines). */
function linesIn(x: unknown, out: string[] = []): string[] {
  if (Array.isArray(x)) for (const v of x) linesIn(v, out);
  else if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (o['do'] === 'say' && typeof o['line'] === 'string') out.push(o['line']);
    for (const v of Object.values(o)) linesIn(v, out);
  }
  return out;
}

test('her name once: Okafor says "Priya" exactly once in the scene', () => {
  const okafor = linesIn(secGlass).filter((id) => library.line(id).speaker === 'medic');
  const named = okafor.filter((id) => /\bPriya\b/.test(library.line(id).text));
  assert.deepEqual(named, ['sec_okafor_03'], `Okafor's lines naming her: ${named.join(', ')}`);
});

// priya-door-rescue (medbay-attack "Priya runs into the medical bay", "A rescue attempt comes before the creature",
// "Okafor checks her over and talks her down").
test('priya-door-rescue: she runs to the door and turns, he goes to the door, and the talk-down is the breathing one', () => {
  const seq = (json('../data/episodes/ep01/sequences/action_security.json') as Array<{ id: string; steps: unknown[] }>).find((q) => q.id === 'sec_glass')!;
  const moves: Array<{ npc: string; to: string }> = [];
  const walk = (steps: unknown[]): void => {
    for (const st of steps as Array<Record<string, unknown>>) {
      if (st['do'] === 'npcMoveTo' && !st['instant']) moves.push({ npc: String(st['npc']), to: String(st['to']) });
      for (const k of ['steps', 'parallel', 'then', 'else']) if (Array.isArray(st[k])) walk(st[k] as unknown[]);
    }
  };
  walk(seq.steps);
  const hers = moves.filter((m) => m.npc === 'priya').map((m) => m.to);
  assert.equal(hers[0], 'anchor:priya_door_in', 'the run ends just inside the door');
  assert.ok(!hers.includes('anchor:priya_window') && !hers.includes('anchor:priya_wait'), `no walk to the window or the beds before she sits (${hers.join(', ')})`);
  assert.equal(moves.find((m) => m.npc === 'okafor')?.to, 'anchor:r07_medbay_door', 'Okafor goes straight to the door');
  assert.equal(library.line('cover_priya_run_02').text, "Don't shoot! Don't shoot!");
  assert.equal(library.line('sec_okafor_17').text, 'Sit down by the beds. Breathe with me. In... and out.');
  assert.match(library.line('sec_priya_18').text, /Okay\. Okay\.$/);
  for (const id of ['sec_okafor_10', 'sec_okafor_17', 'sec_priya_18']) assert.doesNotMatch(library.line(id).text, /medical advice|my line/i, id);
});

// priya-backstab-at-glass D11 (scene-jumps "The R08 attack has a jump"): the jump starts sec_glass at this tag.
test('the tag r08_creature_in sits once in sec_glass, on the parallel with the walk-in wait, the latch and the spawn', () => {
  const tagged: Array<Record<string, unknown>> = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) for (const v of x) walk(v);
    else if (x && typeof x === 'object') {
      const o = x as Record<string, unknown>;
      if (o['tag'] === 'r08_creature_in') tagged.push(o);
      for (const v of Object.values(o)) walk(v);
    }
  };
  walk(secGlass.steps);
  assert.equal(tagged.length, 1);
  const inside = JSON.stringify(tagged[0]);
  assert.ok(Array.isArray(tagged[0]!['parallel']), 'the tag is on a parallel');
  for (const must of ['"waitPlayerIn"', '"surgery_latch"', '"do":"spawn"']) assert.ok(inside.includes(must), `the tagged parallel holds ${must}`);
});

// ---- priya-backstab-at-glass (task 4.3): the scene around her begging at the west pane.

/** The step lists that run once a given kill beat has begun (`waitFor kill:<beat>` then the `if r08_over` else). */
function onBeat(beat: string): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) for (const v of x) walk(v);
    else if (x && typeof x === 'object') {
      const o = x as Record<string, unknown>;
      const steps = o['steps'];
      if (o['do'] === 'loop' && Array.isArray(steps)) {
        const first = steps[0] as Record<string, unknown> | undefined;
        if (first?.['do'] === 'waitFor' && ([] as unknown[]).concat(first['event']).includes(`kill:${beat}`)) out.push(...(steps.slice(1) as Array<Record<string, unknown>>));
      }
      for (const v of Object.values(o)) walk(v);
    }
  };
  walk(secGlass.steps);
  return out;
}
const flat = (steps: Array<Record<string, unknown>>): Array<Record<string, unknown>> =>
  steps.flatMap((s) => (s['do'] === 'if' ? flat([...((s['then'] as Array<Record<string, unknown>>) ?? []), ...((s['else'] as Array<Record<string, unknown>>) ?? [])]) : [s]));
const anchorsByid = new Map(
  (readLevel('slice01') as { rooms: Array<{ anchors?: Array<{ id: string; pos: number[] }> }> }).rooms.flatMap((r) => (r.anchors ?? []).map((a) => [a.id, a.pos] as const)),
);

test('medbay-attack "Face to face through the glass": as she goes to the west pane Okafor runs to the pane across from her, faces her, and leaves it when she is carried off', () => {
  const steps = flat(onBeat('beg'));
  const move = steps.find((s) => s['do'] === 'npcMoveTo' && s['npc'] === 'okafor');
  assert.ok(move, 'Okafor moves on kill:beg');
  const at = anchorsByid.get(String(move['to']).replace('anchor:', ''))!;
  const her = anchorsByid.get('priya_pound')!;
  assert.ok(Math.abs(at[2]! - 45.72) <= 1.2, `within 1.2 m of the glass (${Math.abs(at[2]! - 45.72).toFixed(2)})`);
  assert.ok(Math.abs(at[0]! - her[0]!) <= 1.2, `across from her stand (${Math.abs(at[0]! - her[0]!).toFixed(2)} m along the glass)`);
  const look = steps.find((s) => s['do'] === 'npcLookAt' && s['npc'] === 'okafor');
  assert.ok(look && look['turn'] === true && look['target'] === 'anchor:priya_pound', 'he turns to her');
  // Turned to her stand, he faces the glass (+z) within 30 degrees.
  const off = Math.atan2(Math.abs(her[0]! - at[0]!), her[2]! - at[2]!);
  assert.ok(off < (30 * Math.PI) / 180, `${((off * 180) / Math.PI).toFixed(0)} deg off square to the glass`);
  const i = steps.indexOf(look);
  const leave = steps.slice(i).find((s) => s['do'] === 'npcMoveTo' && s['npc'] === 'okafor');
  const waitCarry = steps.slice(i).find((s) => s['do'] === 'waitFor');
  assert.ok(waitCarry && ([] as unknown[]).concat(waitCarry['event']).includes('kill:carry') && leave && steps.indexOf(waitCarry) < steps.indexOf(leave), 'he stays until the carry, then goes to the strip');
});

test('medbay-attack "Prompt goes with the impale": the bang prompt goes when the wind-up begins; "Priya!" still comes with the stab', () => {
  const prompt = (beat: string): boolean => flat(onBeat(beat)).some((s) => s['do'] === 'playerControl' && s['interact'] === false);
  assert.equal(prompt('windup'), true, 'on kill:windup');
  assert.equal(prompt('impale'), false, 'not left for the impale');
  assert.ok(flat(onBeat('impale')).some((s) => s['do'] === 'say' && s['line'] === 'sec_okafor_03'));
});

test('her lines at the glass are hers now: sec_glass says neither, the kill\'s beg beat says both', () => {
  const said = linesIn(secGlass);
  for (const id of ['sec_priya_05', 'sec_priya_04']) assert.ok(!said.includes(id), `sec_glass no longer says ${id}`);
  const beg = (json('../data/kills.json') as { mauled: { beats: Array<{ id: string; events?: Array<{ do: string; id?: string[] }> }> } }).mauled.beats.find((b) => b.id === 'beg')!;
  const says = (beg.events ?? []).filter((e) => e.do === 'say').map((e) => e.id![0]);
  assert.deepEqual(says, ['sec_priya_05', 'sec_priya_04']);
});
