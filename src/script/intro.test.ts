/**
 * The new-game opening (openspec/specs/intro-sequence) (data/episodes/ep01/sequences/intro_shift_change.json). These tests keep it
 * honest: valid schema, every line and sound it names exists, and it plays through
 * headless and skips to the same end state.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { COOK_BREW_TUNING } from '../ai/cookBrew.ts';
import { SAMPLE_URLS, SOUND_SPECS } from '../audio/sounds.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { isParallel } from './actions.ts';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags, SequenceDef, Step } from './types.ts';
import { readLevel } from '../data/levels/readLevel.ts';

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('slice01') as { rooms: Array<{ id: string; anchors?: Array<{ id: string; pos: number[] }> }> };
const draft = json('../data/episodes/ep01/sequences/intro_shift_change.json');
const [intro] = validateSequences({ 'intro_shift_change.json': draft }) as [SequenceDef];

const library = new DialogueLibrary(json('../data/dialogue/speakers.json'), { slice01: json('../data/episodes/ep01/dialogue/slice01.json') });

function walk(steps: Step[], visit: (s: Record<string, unknown>) => void): void {
  for (const step of steps) {
    if (isParallel(step)) walk(step.parallel, visit);
    else {
      visit(step);
      const inner = step['steps'];
      if (Array.isArray(inner)) walk(inner as Step[], visit);
    }
  }
}

test('the intro is skippable, runs once, and uses only lines and sounds that exist', () => {
  assert.equal(intro.skippable, true);
  assert.equal(intro.once, true);
  const lines: string[] = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'say') lines.push(s['line'] as string);
    if (s['do'] === 'sfx') assert.ok((s['id'] as string) in SOUND_SPECS || (s['id'] as string) in SAMPLE_URLS, `unknown sound ${String(s['id'])}`);
  });
  assert.ok(lines.length >= 20);
  for (const id of lines) assert.ok(library.hasLine(id), `missing dialogue line "${id}"`);
  assert.equal(new Set(lines).size, lines.length, 'no line plays twice');
});

test('every intro line is story priority, so the speech queue never drops it', () => {
  walk(intro.steps, (s) => {
    if (s['do'] === 'say') assert.equal(library.line(s['line'] as string).priority, 'story', String(s['line']));
  });
});

test('only Jay, the squad, Priya, crew and the PA speak', () => {
  walk(intro.steps, (s) => {
    if (s['do'] !== 'say') return;
    const speaker = library.line(s['line'] as string).speaker;
    assert.ok(['player', 'engineer', 'medic', 'nurse', 'pa'].includes(speaker) || speaker.startsWith('crew_'), `${String(s['line'])}: ${speaker}`);
  });
});

test('the intro takes control of both squadmates in the airlock before Jay sees the dock', () => {
  const staged = new Map<unknown, unknown>();
  for (const step of intro.steps) {
    if (isParallel(step)) continue;
    if (step['do'] === 'fade' && step['to'] === 0) break;
    if (step['do'] === 'spawn') staged.set(step['npc'], step['at']);
  }
  for (const id of ['okafor', 'giles']) assert.equal(staged.get(id), `anchor:${id}_start`);
});

test('Ruiz and Sung come in at once: Sung queues, each badges in at the counter, then goes through the arch', () => {
  const moves: string[] = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'npcMoveTo' && (s['npc'] === 'ruiz' || s['npc'] === 'sung')) moves.push(`${String(s['npc'])}>${String(s['to'])}`);
  });
  assert.deepEqual(moves, [
    'ruiz>anchor:walkby_stop',
    'sung>anchor:walkby_queue',
    'ruiz>anchor:arch_scan',
    'ruiz>anchor:arch_exit',
    'ruiz>anchor:crew_ruiz_commons',
    'ruiz>anchor:dive_crew_lean',
    'sung>anchor:walkby_stop',
    'sung>anchor:arch_scan',
    'sung>anchor:arch_exit',
    'sung>anchor:crew_sung_commons',
    'sung>anchor:dive_crew_sit',
  ]);
});

test('Okafor and Giles come through one at a time: counter, arch, then the station side', () => {
  const moves: string[] = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'npcMoveTo' && (s['npc'] === 'okafor' || s['npc'] === 'giles') && !String(s['to']).includes('counter_')) moves.push(`${String(s['npc'])}>${String(s['to'])}`);
  });
  assert.deepEqual(moves, [
    'okafor>anchor:walkby_stop',
    'giles>anchor:walkby_queue',
    'okafor>anchor:arch_scan',
    'giles>anchor:walkby_stop',
    'okafor>anchor:post_okafor',
    'giles>anchor:arch_scan',
    'giles>anchor:post_giles',
  ]);
});

test('only Giles sets off the arch; everyone else passes, and Ruiz alone gets the wand', () => {
  const scans: string[] = [];
  const wanded: string[] = [];
  let last = '';
  walk(intro.steps, (s) => {
    if (s['do'] === 'npcMoveTo' && s['to'] === 'anchor:arch_scan') last = String(s['npc']);
    if (s['do'] === 'emit' && s['event'] === 'detector:scan') {
      const p = s['payload'] as { id: string; result: string };
      assert.equal(p.id, 'dock_arch');
      scans.push(`${last}:${p.result}`);
    }
    if (s['do'] === 'npcAnim' && s['anim'] === 'arms_out') wanded.push(String(s['npc']));
  });
  assert.deepEqual(scans, ['ruiz:pass', 'sung:pass', 'okafor:pass', 'giles:alarm']);
  assert.deepEqual(wanded, ['ruiz']);
});

test('the guard stays at his post through Giles clearing the arch, tracks each approach, sweeps Ruiz once, then returns to the desk alongside Jay exit', () => {
  const all: Array<Record<string, unknown>> = [];
  walk(intro.steps, (s) => all.push(s));
  const guard = all.filter((s) => s['npc'] === 'dock_guard');
  assert.ok(guard.length > 0);

  // Through Giles reaching post_giles, the guard only cues gaze and wand animations — no desk move or task yet.
  const gilesClearedIdx = all.findIndex((s) => s['do'] === 'npcMoveTo' && s['npc'] === 'giles' && s['to'] === 'anchor:post_giles');
  const returnIdx = all.findIndex((s) => s['do'] === 'npcTask' && s['npc'] === 'dock_guard' && s['task'] === 'return_to_desk');
  assert.ok(gilesClearedIdx >= 0, 'Giles clears the arch to post_giles');
  assert.ok(returnIdx > gilesClearedIdx, 'guard desk return triggers only after Giles clears the arch');
  const beforeClear = all.slice(0, gilesClearedIdx).filter((s) => s['npc'] === 'dock_guard');
  assert.ok(beforeClear.every((s) => s['do'] === 'npcAnim' || s['do'] === 'npcLookAt'), 'guard stays at his post through the final clearance');

  // The desk return runs inside the same parallel block as Jay's exit to the kitchen.
  const exitParallel = intro.steps.find((s) => isParallel(s) && JSON.stringify(s).includes('"anchor:kitchen_stand"'));
  assert.ok(exitParallel && isParallel(exitParallel));
  assert.ok(
    exitParallel.parallel.some((b) => !isParallel(b) && b['do'] === 'npcTask' && b['npc'] === 'dock_guard' && b['task'] === 'return_to_desk' && b['wait'] === true),
    'guard desk return runs alongside Jay exit',
  );

  const anims = guard.filter((s) => s['do'] === 'npcAnim').map((s) => String(s['anim']));
  assert.equal(anims.at(-1), 'idle_wand');
  // Each arrival cues gaze toward the approaching person before the weight shift (`wand_attend`).
  const looks = guard.filter((s) => s['do'] === 'npcLookAt' && s['target'] !== 'none').map((s) => String(s['target']));
  assert.deepEqual(looks, ['npc:ruiz', 'npc:sung', 'npc:okafor', 'npc:giles']);
  for (const who of ['npc:ruiz', 'npc:sung', 'npc:okafor', 'npc:giles']) {
    const lookIdx = guard.findIndex((s) => s['do'] === 'npcLookAt' && s['target'] === who);
    assert.ok(lookIdx >= 0 && guard[lookIdx + 1]?.['do'] === 'npcAnim' && guard[lookIdx + 1]?.['anim'] === 'wand_attend', `${who}: look precedes weight shift`);
  }
  // Ruiz's scan: one continuous reach (`wand_up`), sweep (`wand_down`) and recovery (`idle_wand`) — no repeated second `wand_up`.
  const ruizScan = anims.slice(anims.indexOf('wand_up'), anims.indexOf('wand_up') + 3);
  assert.deepEqual(ruizScan, ['wand_up', 'wand_down', 'idle_wand']);
  assert.equal(anims.filter((a) => a === 'wand_up').length, 1, 'single reach before the sweep');
  // The wand beep runs in parallel with the downward sweep pass.
  const sweepParallel = (() => {
    let found = false;
    const find = (steps: Step[]): void => {
      for (const st of steps) {
        if (isParallel(st)) {
          const text = JSON.stringify(st.parallel);
          if (text.includes('"wand_down"') && text.includes('"wandBeep"')) found = true;
          find(st.parallel);
        } else if (Array.isArray(st['steps'])) find(st['steps'] as Step[]);
      }
    };
    find(intro.steps);
    return found;
  })();
  assert.ok(sweepParallel, 'wandBeep lands during the downward sweep pass');
  // Everyone the guard scans lowers their arms again.
  const arms = new Map<string, string>();
  walk(intro.steps, (s) => {
    if (s['do'] === 'npcAnim' && s['npc'] !== 'dock_guard' && (s['anim'] === 'arms_out' || s['anim'] === 'idle')) arms.set(String(s['npc']), String(s['anim']));
  });
  for (const [who, a] of arms) assert.equal(a, 'idle', `${who} lowers their arms`);
});

test('R01 Ruiz scan: wand stays in the guard hand through every frame of the sweep and the beep lands mid-pass', async () => {
  const { Humanoid } = await import('../actors/humanoid.ts');
  const { castSpec } = await import('../actors/castLooks.ts');
  const { NpcActor } = await import('../ai/npcActor.ts');
  const { ctx } = await import('../ai/enemyTestKit.ts');
  const THREE = await import('three');

  const guardBody = new Humanoid({ ...castSpec('security', 'dock_guard'), role: 'npc', pose: 'idle_wand' }, ctx());
  const guard = new NpcActor('dock_guard', guardBody);
  const env = { nav: null, colliders: null, playerHead: new THREE.Vector3(6.95, 1.62, 4.3), playerFeet: new THREE.Vector3(6.95, 0, 4.3), camera: null };
  const ruizHead = new THREE.Vector3(8.6, 1.6, 1.25);

  const stepFrames = (frames: number): void => {
    for (let i = 0; i < frames; i++) {
      guard.update(1 / 60, env);
      assert.equal(guardBody.holding, 'wand', `wand stays in hand during ${guardBody.poseName}`);
    }
  };
  guard.update(1 / 60, env);
  assert.equal(guardBody.poseName, 'dock_guard_idle_wand');
  assert.equal(guardBody.holding, 'wand');

  // Approach: gaze leads, then weight shifts to attend.
  guard.lookAt(() => ruizHead);
  stepFrames(18);
  void guard.playAnim('wand_attend');
  stepFrames(24);
  assert.equal(guardBody.poseName, 'wand_attend');

  // Continuous reach, sweep with mid-pass beep, and recovery.
  const upDone = guard.playAnim('wand_up');
  let upSettled = false;
  void upDone.then(() => {
    upSettled = true;
  });
  stepFrames(40);
  await Promise.resolve();
  assert.ok(upSettled, 'wand_up completes cleanly');

  let downSettled = false;
  let beepDuringSweep = false;
  const downDone = guard.playAnim('wand_down');
  void downDone.then(() => {
    downSettled = true;
  });
  for (let i = 0; i < 55; i++) {
    guard.update(1 / 60, env);
    assert.equal(guardBody.holding, 'wand', 'wand stays in hand during downward sweep');
    if (i === 21) {
      // 0.35 s into the sweep (same timing as intro_shift_change.json)
      beepDuringSweep = !downSettled && guardBody.poseName === 'dock_guard_wand_down';
    }
  }
  await Promise.resolve();
  assert.ok(beepDuringSweep, 'wandBeep lands during the downward sweep pass');
  assert.ok(downSettled, 'wand_down completes cleanly');

  void guard.playAnim('idle_wand');
  stepFrames(35);
  assert.equal(guardBody.poseName, 'dock_guard_idle_wand');
  assert.equal(guardBody.holding, 'wand');
});

test('the walk to the kitchen is one banter walk, no window stop', () => {
  const walks: Record<string, unknown>[] = [];
  walk(intro.steps, (s) => {
    assert.ok(!String(s['to'] ?? '').includes('window'), 'no window anchors');
    assert.ok(!String(s['target'] ?? '').includes('window') || s['target'] === 'anchor:dock_window', 'no abyss window shot');
    if (s['do'] === 'playerWalkTo') walks.push(s);
  });
  assert.equal(walks.filter((w) => w['to'] === 'anchor:kitchen_stand').length, 1);
  assert.equal(typeof walks.find((w) => w['to'] === 'anchor:kitchen_stand')!['timeout'], 'number', 'a blocked walk times out instead of hanging the intro');
});

test('Ruiz and Sung walk off toward their own Commons spots, never the kitchen_door aim point, then slip to the dive pool unseen: Sung sits at the pilot console, Ruiz leans on it', () => {
  const dests: Record<string, string> = {};
  const commons: Record<string, string> = {};
  const settled: Record<string, { to: string; whenUnseen: unknown; settle: unknown }> = {};
  walk(intro.steps, (s) => {
    if (s['do'] !== 'npcMoveTo') return;
    assert.notEqual(s['to'], 'anchor:kitchen_door', `${String(s['npc'])} must not park in the doorway`);
    if (s['npc'] !== 'ruiz' && s['npc'] !== 'sung') return;
    dests[s['npc']] = String(s['to']);
    if (String(s['to']).endsWith('_commons')) commons[s['npc']] = String(s['to']);
    if (s['settle'] !== undefined) settled[s['npc']] = { to: String(s['to']), whenUnseen: s['whenUnseen'], settle: s['settle'] };
  });
  assert.deepEqual(commons, { ruiz: 'anchor:crew_ruiz_commons', sung: 'anchor:crew_sung_commons' }, 'they walk out past the Commons first');
  assert.deepEqual(dests, { ruiz: 'anchor:dive_crew_lean', sung: 'anchor:dive_crew_sit' }, 'the last move of each decides where they end up');
  assert.deepEqual(settled, {
    ruiz: { to: 'anchor:dive_crew_lean', whenUnseen: true, settle: 'lean_counter' },
    sung: { to: 'anchor:dive_crew_sit', whenUnseen: true, settle: 'sit_chair' },
  });
  const r13b = level.rooms.find((r) => r.id === 'R13b')!;
  for (const id of ['dive_crew_sit', 'dive_crew_lean']) {
    const a = r13b.anchors!.find((x) => x.id === id);
    assert.ok(a, `anchor ${id} exists in R13b`);
    assert.equal(a.pos[1], 0, 'on the floor');
  }
  const r02 = level.rooms.find((r) => r.id === 'R02')!;
  for (const id of ['crew_ruiz_commons', 'crew_sung_commons']) {
    const a = r02.anchors!.find((x) => x.id === id);
    assert.ok(a, `anchor ${id} exists in R02`);
    assert.equal(a.pos[1], 0, 'on the floor');
    assert.ok(Math.hypot(a.pos[0]! - 24, a.pos[2]! - 10) >= 2.5, 'clear of the doorway');
  }
});

test('Jay walks to the kitchen in one continuous walk at the NPCs speed, no walk_mid stop', () => {
  const walks: Record<string, unknown>[] = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'playerWalkTo') walks.push(s);
  });
  assert.ok(!walks.some((w) => w['to'] === 'anchor:walk_mid'));
  assert.equal(walks.length, 1);
  assert.equal(walks[0]!['speed'], 1.45);
  assert.equal(walks[0]!['wait'], true);
});

test('speaker shots at the post, the heading shot on the walk, speaker shots again once Jay walks into the Commons', () => {
  const shots: string[] = [];
  let shotAtWalk = '';
  walk(intro.steps, (s) => {
    if (s['do'] === 'playerFrame') shots.push(String(s['target']));
    if (s['do'] === 'playerWalkTo' && s['to'] === 'anchor:kitchen_stand') shotAtWalk = shots.at(-1) ?? '';
  });
  assert.equal(shotAtWalk, 'heading', 'Jay walks out facing along the rails');
  const h = shots.indexOf('heading');
  assert.ok(shots.slice(0, h).includes('speaker'), 'speaker shots at the post');
  assert.equal(shots.filter((t) => t === 'heading').length, 1, 'one heading shot: the walk');
  assert.deepEqual(shots.slice(h + 1, h + 5), ['anchor:intro_pan_left', 'anchor:intro_pan_left', 'npc:cook', 'speaker'], 'in the kitchen: across the room, round to Bram, then the speaker shot');
});

test('the squad walks in to a tracking shot on Okafor, greeting Jay on the way; speaker shots resume at the counter', () => {
  // The parallel that walks Okafor in from the airlock (intro-sequence spec "Greeting on the walk in").
  let walkIn: Step[] | null = null;
  const findWalkIn = (steps: Step[]): void => {
    for (const step of steps) {
      if (isParallel(step)) {
        if (step.parallel.some((b) => !isParallel(b) && b['npc'] === 'okafor' && b['via'] === 'intro_okafor_arrive')) walkIn = step.parallel;
        findWalkIn(step.parallel);
      } else if (Array.isArray(step['steps'])) findWalkIn(step['steps'] as Step[]);
    }
  };
  findWalkIn(intro.steps);
  assert.ok(walkIn, 'Okafor walks in on intro_okafor_arrive');
  const walkLines: string[] = [];
  walk(walkIn!, (s) => {
    if (s['do'] === 'say') walkLines.push(s['line'] as string);
  });
  assert.deepEqual(walkLines, ['intro_okafor_01', 'intro_jay_03', 'intro_giles_01'], 'greeting and Giles jab play during the walk in');

  // Shots in script order: the door, then a tracking shot on Okafor (no speaker shot a line could steal), then speaker shots again.
  const order: string[] = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'playerFrame') order.push(`frame:${String(s['target'])}`);
    if (s['do'] === 'npcMoveTo' && s['npc'] === 'okafor' && s['via'] === 'intro_okafor_arrive') order.push('walk');
    if (s['do'] === 'say' && s['line'] === 'intro_guard_04') order.push('guard_04');
  });
  const w = order.indexOf('walk');
  const door = order.lastIndexOf('frame:anchor:dock_door', w);
  assert.ok(door >= 0 && door < w, 'the view is on the dock door before the squad walks in');
  assert.deepEqual(order.slice(door + 1, w + 1), ['frame:npc:okafor', 'walk'], 'the walk-in is a tracking shot on Okafor, not a speaker shot');
  const next = order.slice(w + 1);
  assert.equal(next[0], 'frame:speaker', 'speaker shots resume once the squad is at the counter');
  assert.ok(next.indexOf('guard_04') > 0, "the guard's \"Morning, Doctor.\" plays under the resumed speaker shot");
});

test('every Jay line in the intro names who he is talking to, so the speaker shot turns to them', () => {
  walk(intro.steps, (s) => {
    if (s['do'] !== 'say') return;
    const line = library.line(s['line'] as string);
    if (line.speaker === 'player') assert.ok(line.to && line.to !== 'player', `${String(s['line'])} has an addressee`);
  });
});

test('Sung talks with Jay under a tracking shot on Sung; the guard scanning Ruiz cannot steal it', () => {
  // Sung's counter branch, in order: the shot on Sung, his step-up, the exchange, then speaker shots again.
  let branch: Step[] | null = null;
  walk(intro.steps, (s) => {
    const inner = s['steps'];
    if (Array.isArray(inner) && inner.some((x) => (x as Record<string, unknown>)['line'] === 'intro_sung_01')) branch = inner as Step[];
  });
  assert.ok(branch, "Sung's counter branch");
  const seq = (branch as Step[]).map((x) => {
    const r = x as Record<string, unknown>;
    if (r['do'] === 'playerFrame') return `frame:${String(r['target'])}`;
    if (r['do'] === 'say') return String(r['line']);
    if (r['do'] === 'npcMoveTo') return `move:${String(r['to'])}`;
    return null;
  }).filter((x) => x !== null);
  assert.deepEqual(seq, ['frame:npc:sung', 'move:anchor:walkby_stop', 'intro_sung_01', 'intro_jay_02', 'intro_sung_02', 'frame:speaker']);
});

test('the kitchen follows whoever talks, Priya included; only the mug offer is a tight framed shot', () => {
  const frames: Array<Record<string, unknown>> = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'playerFrame') frames.push(s);
  });
  const kitchen = frames.slice(frames.findIndex((f) => f['target'] === 'heading') + 1);
  assert.ok(kitchen.length > 0);
  assert.ok(kitchen.every((f) => f['give'] === undefined || f['give'] === 6), 'no wide leeway shots in the kitchen');
  const fixed = kitchen.filter((f) => f['target'] !== 'speaker');
  assert.deepEqual(fixed.map((f) => f['target']), ['anchor:intro_pan_left', 'anchor:intro_pan_left', 'npc:cook', 'npc:priya'], 'fixed shots: the pan across the room onto Bram, and the mug offer');
  assert.ok(kitchen.some((f) => f['target'] === 'speaker' && f['initial'] === 'npc:priya'), 'Priya walks in to a speaker shot that starts on her');
});

function makeHost() {
  const log: string[] = [];
  const control = new ControlStack();
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const channels = new Map<string, string | undefined>();
  const host: SequenceHost = {
    events: {
      on(name, fn) {
        const set = handlers.get(name) ?? new Set();
        handlers.set(name, set);
        set.add(fn);
        return () => set.delete(fn);
      },
      emit(name, payload) {
        log.push(`event ${name}`);
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
    },
    flags: {} as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => log.push(`warn ${m}`),
    pushControl: (over, owner) => control.push(over, owner),
    lookAt: () => undefined,
    clampLook: () => undefined,
    frame: (at) => log.push(at ? 'frame' : 'unframe'),
    frameHeading: () => log.push('frame heading'),
    walkTo: () => Promise.resolve(),
    music: () => undefined,
    radio: () => undefined,
    fade: (level, s) => log.push(`fade ${level} ${s}`),
    placePlayer: () => log.push('place'),
    sfx: () => undefined,
    say: (line, opts) => {
      log.push(`say ${line}`);
      channels.set(line, opts?.channel);
      return { done: Promise.resolve() };
    },
    markLinePlayed: (line) => log.push(`played ${line}`),
    credit: (card) => log.push(`credit ${card}`),
    clearCredits: () => log.push('clear credits'),
    episodeCard: () => log.push('episode card'),
    stopSpeech: () => log.push('stopSpeech'),
    checkpoint: (id) => log.push(`checkpoint ${id}`),
    setDoor: (id, state) => (log.push(`door ${id} ${state}`), true),
    npc: (action) => {
      log.push(`npc ${action}`);
    },
  };
  return { host, log, control, channels };
}

test('the guard scans Ruiz and Sung on a side channel, so the Sung exchange never waits on his lines', async () => {
  const { host, channels } = makeHost();
  const m = new SequenceManager(host, [intro]);
  m.start('intro_shift_change');
  for (let i = 0; i < 60 * 400 && m.running().length > 0; i++) {
    m.update(1 / 60);
    if (i % 4 === 0) await Promise.resolve();
  }
  const main = 'seq:intro_shift_change';
  for (const line of ['intro_guard_01', 'intro_guard_02', 'intro_guard_03']) assert.equal(channels.get(line), `${main}:checkpoint`, line);
  for (const line of ['intro_sung_01', 'intro_jay_02', 'intro_sung_02', 'intro_ruiz_01', 'intro_guard_04', 'intro_guard_05']) {
    assert.equal(channels.get(line), main, `${line} stays on the main conversation`);
  }
});

test('watched to the end, the intro sets its flags, hands back control and takes cp_intro', async () => {
  const { host, log, control } = makeHost();
  const m = new SequenceManager(host, [intro]);
  m.start('intro_shift_change');
  assert.equal(control.state.move, 'locked');
  for (let i = 0; i < 60 * 400 && m.running().length > 0; i++) {
    m.update(1 / 60);
    if (i % 4 === 0) await Promise.resolve(); // let resolved lines and walks settle
  }
  assert.deepEqual(m.running(), [], 'finished within 400 s of simulated time');
  assert.equal(host.flags['introSeen'], true);
  assert.equal(host.flags['pa_quarantine_played'], true);
  assert.equal(host.flags['giles_forearm_seen'], undefined);
  assert.equal(host.flags['mara_mentioned'], undefined);
  assert.equal(host.flags['priya_met'], true);
  assert.equal(control.state.move, 'free');
  assert.equal(log.filter((e) => e === 'checkpoint cp_intro').length, 1);
  assert.equal(log.filter((e) => e === 'episode card').length, 1, 'the episode title card is due once, after the last opening credit');
  assert.ok(log.indexOf('episode card') > log.indexOf('credit 4'));
  assert.ok(!log.some((e) => e.startsWith('warn')), log.filter((e) => e.startsWith('warn')).join('\n'));
});

test('skipping the intro from the first second lands in the same end state', () => {
  const { host, log, control } = makeHost();
  const m = new SequenceManager(host, [intro]);
  m.start('intro_shift_change');
  for (let i = 0; i < 60; i++) m.update(1 / 60);
  assert.equal(m.skippable, true);
  assert.equal(m.skip(), true);
  assert.deepEqual(m.running(), []);
  assert.equal(host.flags['introSeen'], true);
  assert.equal(host.flags['pa_quarantine_played'], true);
  assert.equal(host.flags['giles_forearm_seen'], undefined);
  assert.equal(host.flags['mara_mentioned'], undefined);
  assert.equal(host.flags['priya_met'], true);
  assert.equal(control.state.move, 'free');
  assert.equal(log.filter((e) => e === 'checkpoint cp_intro').length, 1);
  assert.ok(log.includes('played intro_giles_14'), 'late lines are marked played');
  assert.ok(log.includes('event intro:coffee_done'), 'the coffee prompt is closed');
  assert.ok(log.includes('stopSpeech'));
  assert.equal(log.filter((e) => e.startsWith('frame') || e === 'unframe').at(-1), 'unframe', 'the view is released after a skip');
  // The scene fades back in and ends clear, not black.
  assert.equal(log.filter((e) => e.startsWith('fade')).at(-1), 'fade 0 0');
  // Opening credits: the skipped cues clear the overlay and none shows after the skip.
  const skippedAt = log.lastIndexOf('stopSpeech');
  assert.ok(log.includes('clear credits'), 'a skip clears the credits');
  assert.ok(!log.slice(skippedAt).some((e) => e.startsWith('credit ')), 'no card shows after the skip');
});

// ---- intro-sequence spec, "Skip ends in the watched end state": the same NPC spots and poses, flags, checkpoint and
// played lines whether the intro is watched or skipped at the start, mid-scan or mid-walk.

interface EndState {
  flags: Record<string, unknown>;
  spot: Record<string, string>;
  pose: Record<string, string>;
  lines: string[];
  checkpoints: string[];
}

async function runIntro(skipWhen: ((log: string[]) => boolean) | null, opts: { walkHangs?: boolean } = {}): Promise<EndState> {
  const { host, log } = makeHost();
  const spot: Record<string, string> = {};
  const pose: Record<string, string> = {};
  host.npc = (action, step) => {
    log.push(`npc ${action}`);
    const who = String(step['npc']);
    if (action === 'npcMoveTo' || action === 'spawn') spot[who] = String(step['to'] ?? step['at']);
    if (action === 'npcAnim') {
      const a = String(step['anim']);
      // Timed gestures end back on the base pose; held ones become it (npcActor.playAnim).
      if (!['wand_up', 'wand_down', 'rub_forearm', 'drink', 'glance', 'cough', 'gesture', 'flex_hand'].includes(a)) pose[who] = a;
      log.push(`anim ${who} ${a}`);
    }
    if (action === 'npcTask' && who === 'dock_guard' && step['task'] === 'return_to_desk') {
      spot[who] = 'anchor:guard_seat';
      pose[who] = 'sit_typing';
      log.push(`task ${who} ${String(step['task'])}${step['instant'] ? ' instant' : ''}`);
    }
  };
  let walking = false;
  host.walkTo = () => {
    walking = true;
    log.push('walk');
    return opts.walkHangs ? new Promise<void>(() => undefined) : Promise.resolve();
  };
  const m = new SequenceManager(host, [intro]);
  m.start('intro_shift_change');
  let skipped = false;
  for (let i = 0; i < 60 * 400 && m.running().length > 0; i++) {
    if (skipWhen && !skipped && skipWhen(log)) {
      assert.equal(m.skip(), true);
      skipped = true;
      break;
    }
    m.update(1 / 60);
    if (i % 4 === 0) await Promise.resolve();
  }
  assert.deepEqual(m.running(), [], 'the intro ended');
  if (skipWhen) assert.ok(skipped, 'the skip point was reached');
  void walking;
  const lines = [...new Set(log.filter((e) => e.startsWith('say ') || e.startsWith('played ')).map((e) => e.slice(e.indexOf(' ') + 1)))].sort();
  return { flags: { ...host.flags }, spot, pose, lines, checkpoints: log.filter((e) => e.startsWith('checkpoint')) };
}

test('Priya walks out by the gallery door and is taken off-stage only once she is unseen (intro-sequence spec "She walks out")', () => {
  const moves = intro.steps.filter((s) => !isParallel(s) && s['do'] === 'npcMoveTo' && s['npc'] === 'priya');
  const last = moves.slice(-2);
  assert.deepEqual(last.map((s) => (s as Record<string, unknown>)['to']), ['anchor:priya_walkout', 'anchor:priya_offstage']);
  assert.equal((last[0] as Record<string, unknown>)['instant'], undefined, 'she walks out, she is not placed');
  assert.equal((last[1] as Record<string, unknown>)['whenUnseen'], true, 'the move off-stage waits until Jay cannot see her');
  assert.ok(!JSON.stringify(intro).includes('priya_exit'), 'no one is sent to the old doorway spot');
  // The walk-out spot is in the gallery, through D_R02_R03, and clear of its doors.
  const level = readLevel('slice01') as { rooms: Array<{ id: string; anchors?: Array<{ id: string; pos: number[] }> }> };
  const walkout = level.rooms.find((r) => r.id === 'R03')?.anchors?.find((a) => a.id === 'priya_walkout');
  assert.ok(walkout, 'priya_walkout is an R03 anchor');
  for (const door of [[14, 16], [2, 16]]) assert.ok(Math.hypot(walkout.pos[0]! - door[0]!, walkout.pos[2]! - door[1]!) > 2, `walk-out spot clear of the door at ${door.join(',')}`);
});

test('skipping mid-scan or mid-walk ends exactly like watching the intro through', async () => {
  const watched = await runIntro(null);
  assert.equal(watched.spot['dock_guard'], 'anchor:guard_seat');
  assert.equal(watched.pose['dock_guard'], 'sit_typing');
  assert.equal(watched.pose['ruiz'], 'idle');
  const points: Array<[string, ((log: string[]) => boolean), { walkHangs?: boolean }]> = [
    ['at the first second', (log) => log.includes('fade 0 2.5'), {}],
    ['mid-scan (Ruiz arms out)', (log) => log.includes('anim ruiz arms_out'), {}],
    ['mid-alarm (Giles at the arch)', (log) => log.filter((e) => e === 'event detector:scan').length === 4, {}],
    ['mid-walk to the kitchen', (log) => log.includes('walk'), { walkHangs: true }],
    ['during the hand-off (Priya holding out the mug)', (log) => log.includes('event intro:coffee_ready'), {}],
  ];
  // "Skip during the hand-off" / "She walks out": Priya ends off-stage at the medical bay, not in a Commons doorway.
  assert.equal(watched.spot['priya'], 'anchor:priya_offstage');
  for (const [label, when, opts] of points) {
    const skipped = await runIntro(when, opts);
    assert.deepEqual(skipped.flags, watched.flags, `${label}: flags`);
    assert.deepEqual(skipped.spot, watched.spot, `${label}: everyone ends on the same spot`);
    assert.deepEqual(skipped.pose, watched.pose, `${label}: everyone ends in the same pose (guard seated at desk)`);
    assert.deepEqual(skipped.lines, watched.lines, `${label}: every line counts as played`);
    assert.deepEqual(skipped.checkpoints, watched.checkpoints, `${label}: cp_intro once`);
  }
});

test('R01 intro watch, skips during scan/walk/pull/sit and post-intro restore all converge on one seated desk arrangement', async () => {
  const THREE = await import('three');
  const { loadSlice01 } = await import('../world/headlessSlice.ts');
  const { NpcDirector } = await import('../ai/npcs.ts');
  const { ctx } = await import('../ai/enemyTestKit.ts');
  const restoreDefs = validateSequences({ 'quiet_restore.json': json('../data/episodes/ep01/sequences/quiet_restore.json') });

  interface DeskState {
    pos: [number, number, number];
    yaw: number;
    pose: string;
    handWand: boolean;
    deskWand: boolean;
    chairPos: [number, number, number];
    chairYaw: number;
  }

  const runRealIntro = async (skipAt: 'none' | 'scan' | 'walk_desk' | 'pull_chair' | 'sit_down'): Promise<DeskState> => {
    const { level, events } = loadSlice01();
    const nav = level.navGraph();
    const playerFeet = new THREE.Vector3(6.95, 0, 4.3);
    const playerHead = new THREE.Vector3(6.95, 1.62, 4.3);
    const npcs = new NpcDirector({
      ctx: { ...ctx(), colliders: level.collision },
      nav,
      colliders: level.collision,
      player: () => ({ feet: playerFeet, head: playerHead }),
      emit: (name, payload) => events.emit(name as never, payload as never),
      walk: (id) => level.walk(id) ?? null,
      setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
      setPropVisible: (id, visible) => level.setPropVisible(id, visible),
      propState: (id) => level.propState(id),
    });
    npcs.setResolver((ref) => {
      if (typeof ref === 'string' && ref.startsWith('anchor:')) {
        const a = level.anchor(ref.slice(7));
        return a ? { pos: { x: a.pos.x, y: a.pos.y, z: a.pos.z }, yaw: a.yaw } : null;
      }
      return null;
    });
    npcs.spawnFromLevel(level.npcSpawns().filter((n) => n.id === 'dock_guard'));
    const guard = npcs.actor('dock_guard')!;

    const { host } = makeHost();
    host.npc = (action, step) => {
      if (step['npc'] !== 'dock_guard') return;
      return npcs.command(action, step);
    };
    host.walkTo = () => {
      // Simulate Jay stepping clear of the booth toward the Commons.
      playerFeet.set(11.5, 0, 2.0);
      playerHead.set(11.5, 1.62, 2.0);
      return Promise.resolve();
    };
    const m = new SequenceManager(host, [intro, ...restoreDefs]);
    m.start('intro_shift_change');
    const cam = new THREE.Vector3(6.95, 1.62, 4.3);
    let skipped = false;
    for (let i = 0; i < 60 * 120 && m.running().length > 0; i++) {
      m.update(1 / 60);
      npcs.update(1 / 60, cam);
      if (!skipped && skipAt !== 'none') {
        const hit = skipAt === 'scan' ? guard.body.poseName === 'dock_guard_wand_up' : npcs.dockGuard.phase === skipAt;
        if (hit) {
          assert.equal(m.skip(), true);
          skipped = true;
          break;
        }
      }
      if (i % 4 === 0) await Promise.resolve();
    }
    assert.deepEqual(m.running(), [], `intro ended (${skipAt})`);
    if (skipAt !== 'none') assert.ok(skipped, `reached skip point ${skipAt}`);
    for (let i = 0; i < 60; i++) npcs.update(1 / 60, cam);

    const chair = level.propState('dock_chair')!;
    const wand = level.propState('dock_wand')!;
    const r = (n: number): number => Math.round(n * 1000) / 1000;
    return {
      pos: [r(guard.position.x), r(guard.position.y), r(guard.position.z)],
      yaw: r(Math.atan2(Math.sin(guard.body.heading), Math.cos(guard.body.heading))),
      pose: guard.body.poseName,
      handWand: guard.body.holding === 'wand',
      deskWand: wand.visible,
      chairPos: [r(chair.pos.x), r(chair.pos.y), r(chair.pos.z)],
      chairYaw: r(Math.atan2(Math.sin(chair.yaw), Math.cos(chair.yaw))),
    };
  };

  const watched = await runRealIntro('none');
  assert.equal(watched.pose, 'sit_typing_cctv');
  assert.equal(watched.handWand, false);
  assert.equal(watched.deskWand, true);

  for (const phase of ['scan', 'walk_desk', 'pull_chair', 'sit_down'] as const) {
    assert.deepEqual(await runRealIntro(phase), watched, `skip during ${phase} matches full watch`);
  }

  // Load an existing post-intro checkpoint via quiet_restore with introSeen=true.
  const { level, events } = loadSlice01();
  const npcs = new NpcDirector({
    ctx: { ...ctx(), colliders: level.collision },
    nav: level.navGraph(),
    colliders: level.collision,
    player: () => ({ feet: new THREE.Vector3(16, 0, 4), head: new THREE.Vector3(16, 1.62, 4) }),
    emit: (name, payload) => events.emit(name as never, payload as never),
    walk: (id) => level.walk(id) ?? null,
    setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
    setPropVisible: (id, visible) => level.setPropVisible(id, visible),
    propState: (id) => level.propState(id),
  });
  npcs.setResolver((ref) => {
    if (typeof ref === 'string' && ref.startsWith('anchor:')) {
      const a = level.anchor(ref.slice(7));
      return a ? { pos: { x: a.pos.x, y: a.pos.y, z: a.pos.z }, yaw: a.yaw } : null;
    }
    return null;
  });
  npcs.spawnFromLevel(level.npcSpawns().filter((n) => n.id === 'dock_guard'));
  const { host } = makeHost();
  host.flags['introSeen'] = true;
  host.npc = (action, step) => {
    if (step['npc'] !== 'dock_guard') return;
    return npcs.command(action, step);
  };
  const rm = new SequenceManager(host, restoreDefs);
  host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  rm.update(1 / 60);
  const cam = new THREE.Vector3(6.95, 1.62, 4.3);
  for (let i = 0; i < 60; i++) npcs.update(1 / 60, cam);
  const guard = npcs.actor('dock_guard')!;
  const chair = level.propState('dock_chair')!;
  const wand = level.propState('dock_wand')!;
  const r = (n: number): number => Math.round(n * 1000) / 1000;
  assert.deepEqual(
    {
      pos: [r(guard.position.x), r(guard.position.y), r(guard.position.z)],
      yaw: r(Math.atan2(Math.sin(guard.body.heading), Math.cos(guard.body.heading))),
      pose: guard.body.poseName,
      handWand: guard.body.holding === 'wand',
      deskWand: wand.visible,
      chairPos: [r(chair.pos.x), r(chair.pos.y), r(chair.pos.z)],
      chairYaw: r(Math.atan2(Math.sin(chair.yaw), Math.cos(chair.yaw))),
    },
    watched,
    'post-intro checkpoint load via quiet_restore matches watched endpoint',
  );
});

test('walking into the Commons: the view turns to whoever speaks first, and Bram starts as Jay walks in', () => {
  const walkStep = intro.steps.find((s) => isParallel(s) && JSON.stringify(s).includes('"anchor:kitchen_stand"'));
  assert.ok(walkStep && isParallel(walkStep));
  const branches = walkStep.parallel.map((b) => JSON.stringify(b));
  const jay = branches.findIndex((b) => b.includes('"playerWalkTo"'));
  const greet = branches.findIndex((b) => b.includes('"intro_cook_01"'));
  const cam = branches.findIndex((b) => b.includes('"playerFrame"'));
  assert.ok(jay >= 0 && greet >= 0 && cam >= 0 && new Set([jay, greet, cam]).size === 3);
  // The camera waits for Jay to come through the Commons door, pans onto Bram, then follows speakers (no initial aim).
  const c = branches[cam]!;
  assert.ok(c.indexOf('"trigger:commons_enter"') < c.indexOf('"playerFrame"'));
  assert.ok(c.includes('"speaker"') && !c.includes('"initial"'));
  // Bram holds his greeting until Jay walks in (the squad are out of sight behind the door meanwhile); a flag covers Jay arriving first.
  const g = branches[greet]!;
  assert.ok(g.indexOf('"trigger:commons_enter"') < g.indexOf('"intro_cook_01"'));
  assert.ok(g.includes('"intro_jay_in_kitchen"') && c.includes('"intro_jay_in_kitchen"'));
  // The pan: left to right, onto Bram, and he holds his greeting until the view has landed on him.
  const order = ['"anchor:intro_pan_left"', '"sweep":"anchor:intro_pan_right"', '"npc:cook"', '"intro:kitchen_panned"', '"speaker"'].map((s) => c.indexOf(s));
  assert.ok(order.every((at, k) => at >= 0 && (k === 0 || at > order[k - 1]!)), `pan order ${order.join(' ')}`);
  assert.ok(g.indexOf('"intro:kitchen_panned"') > g.indexOf('"trigger:commons_enter"') && g.indexOf('"intro:kitchen_panned"') < g.indexOf('"intro_cook_01"'));
  // "Left to right" as Jay sees the room from its south door (looking +z, his left is +x).
  const commons = level.rooms.find((r) => r.id === 'R02')!;
  const x = (id: string): number => commons.anchors!.find((a) => a.id === id)!.pos[0]!;
  assert.ok(x('intro_pan_left') > x('kitchen_stand') && x('intro_pan_right') < x('kitchen_stand'));
  assert.ok(!g.includes('"playerFrame"'), "the greeting itself does not move the view");
  assert.ok(branches[jay]!.includes('"radio"'), 'the radio starts when Jay reaches the kitchen');
});

test('opening credits: five headline cards in order at their beats, the last inside the Commons pan', () => {
  const order: string[] = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'credit') order.push(`credit:${String(s['card'])}`);
    else if (s['do'] === 'emit' && s['event'] === 'cutscene:caption') order.push('caption');
    else if (s['do'] === 'doorState' && s['id'] === 'D_dock' && s['state'] === 'open') order.push('airlock');
    else if (s['do'] === 'playerFrame' && s['target'] === 'heading') order.push('walk');
  });
  const at = (k: string): number => order.indexOf(k);
  assert.deepEqual(
    order.filter((k) => k.startsWith('credit:')),
    ['credit:0', 'credit:1', 'credit:2', 'credit:3', 'credit:4'],
    'each card once, in order',
  );
  assert.ok(at('caption') < at('credit:0'), 'the logo follows the station caption');
  assert.ok(at('credit:0') < at('airlock') && at('airlock') < at('credit:1'), 'the director card as the airlock opens for Ruiz');
  assert.ok(at('credit:3') < at('walk'), 'the engine card as Jay sets off on the walk');
  // The music card sits in the pan's own step list, after Jay comes through the door and before the pan starts.
  let pan: Step[] | null = null;
  walk(intro.steps, (s) => {
    const inner = s['steps'] as Step[] | undefined;
    if (s['do'] === 'loop' && inner && JSON.stringify(inner).includes('"sweep":"anchor:intro_pan_right"') && !inner.some(isParallel)) pan = inner;
  });
  assert.ok(pan, 'the pan loop');
  const steps = (pan as Step[]).map((s) => s as Record<string, unknown>);
  const enter = steps.findIndex((s) => s['event'] === 'trigger:commons_enter');
  const card = steps.findIndex((s) => s['do'] === 'credit');
  const sweep = steps.findIndex((s) => s['sweep'] === 'anchor:intro_pan_right');
  assert.ok(enter >= 0 && enter < card && card < sweep, `enter ${enter}, card ${card}, sweep ${sweep}`);
  assert.equal(steps[card]!['card'], 4);
});

test('No full turn to Bram: after the pan the view turns back left to him, never on round to the right', () => {
  const frames: Array<Record<string, unknown>> = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'playerFrame') frames.push(s);
  });
  const sweep = frames.findIndex((f) => f['sweep'] === 'anchor:intro_pan_right');
  const bram = frames[sweep + 1];
  assert.ok(sweep >= 0 && bram, 'a framing follows the pan');
  assert.equal(bram['target'], 'npc:cook');
  // From kitchen_stand Bram is ~163 deg right and ~197 deg left of the pan's right end, so the shorter way would carry on right.
  assert.equal(bram['turn'], 'left');
});

test('Bram serves Okafor then walks to Giles far side in parallel with kitchen banter, and multi-person intro lines declare addressees', () => {
  const cookMoves: string[] = [];
  walk(intro.steps, (s) => {
    if (s['do'] === 'npcMoveTo' && s['npc'] === 'cook') cookMoves.push(String(s['to']));
  });
  const toOkafor = cookMoves.indexOf('anchor:cook_turn_okafor');
  const toGiles = cookMoves.indexOf('anchor:cook_serve_giles');
  const toStand = cookMoves.indexOf('anchor:cook_stand');
  assert.ok(toOkafor >= 0 && toGiles > toOkafor && toStand > toGiles, `serve order: ${cookMoves.join(' -> ')}`);

  // Bram walks to Giles in parallel with Okafor thanking him so dialogue does not stall in silence.
  const serveParallel = intro.steps.find(
    (s) => isParallel(s) && JSON.stringify(s).includes('"intro_okafor_10"') && JSON.stringify(s).includes('"anchor:cook_serve_giles"'),
  );
  assert.ok(serveParallel, 'cook_to_giles runs in parallel with intro_okafor_10');

  // Key multi-person intro lines declare explicit addressees so speakers look at who they address.
  const expectedTo: Record<string, string> = {
    intro_sung_01: 'player',
    intro_okafor_01: 'player',
    intro_guard_04: 'okafor',
    intro_giles_01: 'okafor',
    intro_okafor_03: 'player',
    intro_giles_04: 'player',
    intro_cook_01: 'player',
    intro_giles_09: 'cook',
    intro_okafor_06: 'cook',
    intro_cook_03: 'okafor',
    intro_okafor_10: 'cook',
    intro_giles_15: 'cook',
    intro_giles_10: 'okafor',
    intro_priya_04: 'giles',
    intro_giles_11: 'priya',
    intro_priya_05: 'player',
    intro_okafor_09: 'player',
    intro_giles_14: 'player',
  };
  for (const [id, who] of Object.entries(expectedTo)) {
    assert.equal(library.line(id).to, who, `${id} addresses ${who}`);
  }
});

test('intro voice mix lowers the guard scanning Ruiz during Sung talk and boosts Okafor and Priya walking in', () => {
  for (const id of ['intro_guard_01', 'intro_guard_02'] as const) {
    const g = library.line(id).gain ?? 1;
    assert.ok(g <= 0.5, `${id} gain (${g}) should sit quietly under Jay and Sung`);
  }
  const okaforFirst = library.line('intro_okafor_01').gain ?? 1;
  const priyaFirst = library.line('intro_priya_01').gain ?? 1;
  assert.ok(okaforFirst >= 3, `intro_okafor_01 gain (${okaforFirst}) should boost Okafor calling out from the airlock`);
  assert.ok(priyaFirst >= 2.5, `intro_priya_01 gain (${priyaFirst}) should boost Priya calling out across the Commons`);
});

// ---- in-world-audio "The coffee machine sounds in the intro" (commons-room-sounds)

/** The step that follows each time the intro puts Bram to work at the machine, in whichever step list holds it. */
function afterCoffeeBeats(steps: Step[]): Array<Record<string, unknown> | undefined> {
  return steps.flatMap((step, i) => {
    if (isParallel(step)) return afterCoffeeBeats(step.parallel);
    const here = step['do'] === 'npcAnim' && step['npc'] === 'cook' && step['anim'] === 'typing' ? [steps[i + 1] as Record<string, unknown> | undefined] : [];
    const inner = step['steps'];
    return Array.isArray(inner) ? [...here, ...afterCoffeeBeats(inner as Step[])] : here;
  });
}

test('the machine sounds beside each coffee beat, from where it stands and under the free-play level', () => {
  const next = afterCoffeeBeats(intro.steps);
  assert.equal(next.length, 2, 'Bram works the machine twice');
  for (const s of next) {
    assert.deepEqual([s?.['do'], s?.['id'], s?.['at']], ['sfx', 'coffeeBrew', 'anchor:coffee_machine']);
    assert.ok((s!['gain'] as number) < COOK_BREW_TUNING.sound.gain, 'quiet enough for the lines over it');
  }
  assert.ok(level.rooms.some((r) => r.anchors?.some((a) => a.id === 'coffee_machine')), 'the anchor exists');
});

test('a watched intro plays both brews; skipping before Bram reaches the machine plays none', async () => {
  for (const skip of [false, true]) {
    const { host } = makeHost();
    const heard: string[] = [];
    host.sfx = (id) => void heard.push(id);
    const m = new SequenceManager(host, [intro]);
    m.start('intro_shift_change');
    if (skip) {
      for (let i = 0; i < 60; i++) m.update(1 / 60);
      assert.equal(m.skip(), true);
    }
    for (let i = 0; i < 60 * 400 && m.running().length > 0; i++) {
      m.update(1 / 60);
      if (i % 4 === 0) await Promise.resolve();
    }
    assert.deepEqual(m.running(), []);
    assert.equal(heard.filter((id) => id === 'coffeeBrew').length, skip ? 0 : 2);
  }
});
