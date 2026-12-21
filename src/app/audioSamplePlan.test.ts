import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CINEMATIC_SAMPLES, COLD_OPEN_SAMPLES, type SampleName } from '../audio/sounds.ts';
import { contentFiles } from '../data/contentFolders.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { validateKillTable } from '../data/types/kills.ts';
import type { LevelData } from '../data/types/level.ts';
import { validateRoomFoley } from '../data/types/roomFoley.ts';
import type { SequenceDef } from '../script/types.ts';
import {
  AudioSamplePlan,
  CHEM_ENCOUNTER_SAMPLES,
  KILL_CODE_SAMPLES,
  STAIRWELL_ENCOUNTER_SAMPLES,
  isGameplaySample,
  FREIGHT_ENCOUNTER_SAMPLES,
  TERMINAL_MENU_SAMPLES,
} from './audioSamplePlan.ts';
import { AudioSampleStreamer } from './audioSampleStreamer.ts';
import { STAIRWELL_CHASE_SOUNDS } from '../world/setpieces/stairwellChase.ts';

const killsJson: unknown = JSON.parse(readFileSync(new URL('../data/kills.json', import.meta.url), 'utf8'));
const roomFoleyJson: unknown = JSON.parse(readFileSync(new URL('../data/roomFoley.json', import.meta.url), 'utf8'));

function readAllSequences(): SequenceDef[] {
  return contentFiles('sequences').flatMap((f) => {
    const raw = JSON.parse(readFileSync(f.url, 'utf8')) as SequenceDef | SequenceDef[] | { sequences: SequenceDef[] };
    if (Array.isArray(raw)) return raw;
    if ('sequences' in raw && Array.isArray(raw.sequences)) return raw.sequences;
    return [raw as SequenceDef];
  });
}

const sequences = readAllSequences();
const kills = validateKillTable(killsJson, 'data/kills.json');
const roomFoley = validateRoomFoley(roomFoleyJson, 'data/roomFoley.json');
const forbidden = new Set<string>([...CINEMATIC_SAMPLES, ...COLD_OPEN_SAMPLES]);

test('Research Wing dock entry prepares radio, lock, spray and room cues while excluding unrelated encounter banks', () => {
  const rw = readLevel('research_wing') as LevelData;
  const plan = new AudioSamplePlan({ level: rw, sequences, kills, roomFoley, hasSquad: false });
  const res = plan.resolve({ room: 'W8', flags: {} });

  for (const cue of ['wingRadioBlip', 'wingDeconLock', 'wingDeconSpray', 'footConcrete', 'doorPressureOpen', 'doorPressureClose', 'doorDenied', 'doorUnlocked', 'ambHullHum'] as const) {
    assert.ok(res.immediate.includes(cue), `W8 immediate includes ${cue}`);
  }
  const all = new Set<string>([...res.immediate, ...res.upcoming]);
  for (const s of all) {
    assert.equal(forbidden.has(s), false, `${s} must not be a cinematic or cold-open sample`);
    assert.equal(s.startsWith('freight'), false, `freight sample ${s} absent on dock`);
    assert.equal(s.startsWith('stalker'), false, `stalker sample ${s} absent on dock`);
    assert.equal(s.startsWith('chem'), false, `chem sample ${s} absent on dock`);
  }
  assert.equal(all.has('pistolShot'), false, 'unarmed Josh act omits weapons on dock');
  assert.equal(all.has('flashlightOn'), false, 'no-flashlight Josh act omits flashlight clicks on dock');
  assert.deepEqual(res.menuSamples, [], 'no terminal samples on dock');
});

test('direct checkpoint entry into Dock Decontamination (W9) readies spray/lock immediately and approaches chem lab', () => {
  const rw = readLevel('research_wing') as LevelData;
  const plan = new AudioSamplePlan({ level: rw, sequences, kills, roomFoley, hasSquad: false });
  const res = plan.resolve({ room: 'W9', flags: { wing_decon_armed: true } });

  for (const cue of ['wingDeconLock', 'wingDeconSpray', 'doorUnlocked', 'footConcrete'] as const) {
    assert.ok(res.immediate.includes(cue), `W9 direct entry has ${cue} immediately`);
  }
  for (const chem of CHEM_ENCOUNTER_SAMPLES) {
    assert.ok(res.upcoming.includes(chem), `W9 preloads ${chem} for W3 approach`);
  }
  assert.equal(res.immediate.some((s) => s.startsWith('freight')), false);
  assert.equal(res.upcoming.some((s) => s.startsWith('freight')), false, 'freight remains absent behind locked D_W2_freight');
});

test('the synthesis hide prepares Josh and the Stalker independently of the Freight encounter', () => {
  const rw = readLevel('research_wing') as LevelData;
  // Isolate the hide. The restore chain through wing_jay_state also prepares
  // Freight and would mask a missing sample in the lab's own dependencies.
  const hide = sequences.filter(s => s.id === 'wing_breach_hide');
  const plan = new AudioSamplePlan({ level: rw, sequences: hide, kills, roomFoley, hasSquad: false });
  const res = plan.resolve({ room: 'W3', flags: { wing_breach: true, wing_hid: true }, runningScenes: ['wing_breach_hide'] });
  for (const sample of ['freightJoshRun', 'freightJoshSteady', 'freightJoshRelief', 'stalkerScrapeMetal', 'stalkerSniff'] as const) {
    assert.ok(res.immediate.includes(sample), sample);
  }
  assert.ok(!res.immediate.includes('freightHallBed'));
});

test('freight encounter stays out of W2 until D_W2_freight unlocks, and loads immediately on direct freight checkpoints', () => {
  const rw = readLevel('research_wing') as LevelData;
  const plan = new AudioSamplePlan({ level: rw, sequences, kills, roomFoley, hasSquad: false });

  const beforeFire = plan.resolve({ room: 'W2', flags: { wing_decon_done: true } });
  const beforeAll = new Set<string>([...beforeFire.immediate, ...beforeFire.upcoming]);
  assert.equal(beforeAll.has('freightHallBed'), false, 'locked D_W2_freight keeps freight bank out of W2');
  assert.equal(beforeAll.has('stalkerIdlePurr'), false);

  const armed = plan.resolve({ room: 'W2', flags: { wing_trails: true } });
  assert.ok(armed.immediate.includes('batteryLeverPull'), 'the first pull is audible before the release sequence has run');

  const unlocked = plan.resolve({
    room: 'W2',
    flags: { wing_decon_done: true, wing_fire: true },
    doorStates: new Map([['D_W2_freight', 'closed']]),
  });
  for (const s of FREIGHT_ENCOUNTER_SAMPLES) {
    assert.ok(unlocked.upcoming.includes(s) || unlocked.immediate.includes(s), `unlocked approach prepares ${s}`);
  }

  for (const room of ['freight_entry_hall', 'freight_hall'] as const) {
    const direct = plan.resolve({ room, flags: { wing_fire: true } });
    for (const s of FREIGHT_ENCOUNTER_SAMPLES) {
      assert.ok(direct.immediate.includes(s), `direct checkpoint in ${room} prepares ${s} immediately`);
    }
  }
});

test('Episode 1 (slice01) resolves docking intro, security glass kill cues, combat, and R11 terminal menu sounds', () => {
  const s1 = readLevel('slice01') as LevelData;
  const plan = new AudioSamplePlan({ level: s1, sequences, kills, roomFoley, hasSquad: true });

  const start = plan.resolve({ room: 'R01', flags: {} });
  assert.ok(start.immediate.includes('subPass'), 'Ep1 dock start includes subPass');
  assert.ok(start.immediate.includes('subClamp'), 'Ep1 dock start includes subClamp');
  assert.equal(start.immediate.some((s) => forbidden.has(s)), false);
  assert.equal(start.upcoming.some((s) => forbidden.has(s)), false);
  assert.deepEqual(start.menuSamples, []);

  // R07 (Security Office) prepares Priya's glass kill cues and squad/combat audio.
  const r07 = plan.resolve({ room: 'R07', flags: { drop_started: true, drop_done: true, contact_done: true, cover_done: true, 'weapon:shotgun': true } });
  const r07All = new Set<string>([...r07.immediate, ...r07.upcoming]);
  assert.ok(r07All.has('palm_glass_hit'), 'sec_glass kill cues prepared in R07');
  assert.ok(r07All.has('impale_backstab'), 'impale kill cue prepared in R07');
  assert.ok(r07All.has('zombieVoice'), 'combat zombieVoice prepared');
  assert.ok(r07All.has('shotgunShot'), 'owned shotgun sounds prepared');

  // R11 (Power Bay) has wall_terminal, requesting terminal menu SFX on menuAudio.
  const r11 = plan.resolve({ room: 'R11', flags: { drop_started: true, valve_done: true, station_power: 'backup' } });
  for (const m of TERMINAL_MENU_SAMPLES) {
    assert.ok(r11.menuSamples.includes(m), `R11 requests menu sample ${m}`);
  }
});

test('a scene with a scripted squad volley prepares the squad gunshot where no enemy spawns (Continue at the R16 arrival)', () => {
  const s1 = readLevel('slice01') as LevelData;
  const plan = new AudioSamplePlan({ level: s1, sequences, kills, roomFoley, hasSquad: true });
  const flags = { drop_started: true, drop_done: true, contact_done: true, valve_done: true, station_power: 'backup', transit_ride_done: true };
  // The restore scene starts the finale by its `transit:arrived_r16`.
  assert.ok(plan.resolve({ room: 'R16a', flags }).immediate.includes('squadPistolShot'));

  const firing = sequences.filter((s) => JSON.stringify(s.steps).includes('"squad:scripted_fire"'));
  assert.ok(firing.length > 0);
  for (const s of firing) {
    const res = plan.resolve({ room: 'R16a', flags: { ...flags, r16_finale_done: true }, runningScenes: [s.id] });
    assert.ok(res.immediate.includes('squadPistolShot'), s.id);
  }
});

test('remote chained scene dependencies are included when an active scene emits their trigger event', () => {
  const rw = readLevel('research_wing') as LevelData;
  const syntheticSequences: SequenceDef[] = [
    ...sequences,
    {
      id: 'test_local_trigger',
      trigger: { event: 'room:entered', match: { id: 'W8' } },
      steps: [
        { do: 'sfx', id: 'wingRadioBlip' },
        { do: 'emit', event: 'test:remote_station_cue' },
      ],
    },
    {
      id: 'test_remote_listener',
      trigger: { event: 'test:remote_station_cue' },
      steps: [{ do: 'sfx', id: 'powerDown' }],
    },
  ];
  const plan = new AudioSamplePlan({ level: rw, sequences: syntheticSequences, kills, roomFoley, hasSquad: false });
  const res = plan.resolve({ room: 'W8', flags: {}, runningScenes: ['test_local_trigger'] });
  assert.ok(res.immediate.includes('powerDown'), 'chained remote scene SFX is promoted into immediate set');
});

test('AudioSampleStreamer awaits immediate samples, queues upcoming in background, and promotes urgent work ahead of background', async () => {
  const loaded = new Set<SampleName>();
  const order: SampleName[] = [];
  const gates = new Map<SampleName, () => void>();
  const audio = {
    hasSample: (n: SampleName) => loaded.has(n),
    loadSamples: async (opts: { names?: Iterable<SampleName> }) => {
      for (const n of opts.names ?? []) {
        order.push(n);
        await new Promise<void>((resolve) => gates.set(n, resolve));
        loaded.add(n);
      }
    },
  };
  let phase: 'start' | 'next' = 'start';
  const streamer = new AudioSampleStreamer({
    audio,
    plan: {
      resolve: () =>
        phase === 'start'
          ? { immediate: ['wingRadioBlip'], upcoming: ['doorGlassOpen', 'doorBulkheadOpen', 'propMetal'], menuSamples: [] }
          : { immediate: ['propMetal'], upcoming: ['doorGlassOpen', 'doorBulkheadOpen'], menuSamples: [] },
    },
    state: () => ({ room: 'W8', flags: {} }),
    urgentConcurrency: 2,
    backgroundConcurrency: 1,
  });

  const prep = streamer.prepareImmediate();
  await Promise.resolve();
  assert.deepEqual(order, ['wingRadioBlip'], 'only immediate sample starts before prep completes');
  gates.get('wingRadioBlip')!();
  await prep;
  await Promise.resolve();

  // First background sample started; remaining two sit in backgroundQueue.
  assert.deepEqual(order, ['wingRadioBlip', 'doorGlassOpen']);

  // Transition promotes `propMetal` from backgroundQueue to urgent immediately!
  phase = 'next';
  streamer.refresh();
  await Promise.resolve();
  assert.equal(order[2], 'propMetal', 'promoted sample runs ahead of queued doorBulkheadOpen');

  gates.get('propMetal')!();
  gates.get('doorGlassOpen')!();
  await new Promise((r) => setTimeout(r, 15));
  gates.get('doorBulkheadOpen')?.();
  streamer.dispose();
});

test('a scripted kill prepares every recording the kill code plays itself, so the Lab B pounding is never the synthesized glassThud', () => {
  // The kill code names its own sounds in `sfx` calls and the head crunch list; a recording added there must be listed.
  const source = readFileSync(new URL('../ai/npcKills.ts', import.meta.url), 'utf8');
  const named = new Set<string>();
  for (const line of source.split('\n')) {
    if (!/\bsfx\b|^const CRUNCHES\b/.test(line) || line.trim().startsWith('//') || line.trim().startsWith('*')) continue;
    for (const m of line.matchAll(/'([A-Za-z0-9_]+)'/g)) named.add(m[1]!);
  }
  const recorded = [...named].filter(isGameplaySample);
  assert.ok(recorded.includes('creature_glass_hit'), 'the scan finds the pounding sound');
  const listed = new Set(KILL_CODE_SAMPLES);
  assert.deepEqual(recorded.filter((name) => !listed.has(name)), [], 'add these to KILL_CODE_SAMPLES');

  const s1 = readLevel('slice01') as LevelData;
  const plan = new AudioSamplePlan({ level: s1, sequences, kills, roomFoley, hasSquad: true });
  // The Lab B scene (`drop`) starts from the Gallery once the rounds are done.
  const labB = plan.resolve({ room: 'R03', flags: { rounds_done: true } });
  const all = new Set<string>([...labB.immediate, ...labB.upcoming]);
  for (const name of ['creature_glass_hit', 'blood_splat_glass', 'body_glass_hit']) assert.ok(all.has(name), `Lab B prepares ${name}`);
});

test('morning activity is ready on direct entry and scoped to the staffed visit', () => {
  const plan = (id: string) => new AudioSamplePlan({ level: readLevel(id) as LevelData, sequences, kills, roomFoley });
  const morning = plan('mina_morning');
  for (const [room, samples] of [
    ['U06', ['crewLocker', 'coatShift']],
    ['MCAR', ['liftTravel']],
    ['C00_lift_lobby', ['liftTravel']],
    ['E04_waiting_room', ['coatShift', 'officeChair']],
    ['E02_signals_exchange', ['officeType', 'relayClick']],
  ] as const) {
    const entry = morning.resolve({ room, flags: {} });
    for (const name of samples) assert.ok(entry.immediate.includes(name), room + ' missing ' + name);
  }
  const later = plan('stairwell').resolve({ room: 'E02_signals_exchange', flags: { station_power: 'backup' } });
  assert.ok(later.immediate.includes('relayClick'));
  for (const name of ['officeType', 'coatShift', 'crewLocker', 'liftTravel'] as const) {
    assert.ok(!later.immediate.includes(name), name + ' should be absent on the return');
  }
});

test('returning directly to the relay prepares the console before the first interaction', () => {
  const level = readLevel('stairwell') as LevelData;
  const plan = new AudioSamplePlan({ level, sequences, kills, roomFoley, hasSquad: true });
  const gallery = plan.resolve({ room: 'H01_relay_gallery', flags: {} });
  for (const sound of TERMINAL_MENU_SAMPLES) assert.ok(gallery.menuSamples.includes(sound), sound);
  const source = readFileSync(new URL('../world/setpieces/relayClimax.ts', import.meta.url), 'utf8');
  const cues = [...source.matchAll(/emitSound\('([^']+)'/g)].map(m => m[1]!).filter(isGameplaySample);
  assert.ok(cues.length);
  for (const sound of cues) assert.ok(gallery.immediate.includes(sound), sound + ' ready in the dry gallery');
  for (const sound of ['relayHaleCry', 'waterSplashTakeoff', 'waterSplashKick', 'cultureBubble'] as const) {
    assert.ok(gallery.immediate.includes(sound), sound + ' ready for the flooded booth');
  }
});

test('the Main Stairwell loads its footsteps and every sound its chase plays', () => {
  for (const sound of STAIRWELL_CHASE_SOUNDS) assert.ok(STAIRWELL_ENCOUNTER_SAMPLES.includes(sound), `${sound} is in the stairwell bank`);
  const level = readLevel('stairwell') as LevelData;
  const plan = new AudioSamplePlan({ level, sequences, kills, roomFoley, hasSquad: true });
  const s01 = plan.resolve({ room: 'S01', flags: {} });
  assert.ok(s01.immediate.includes('squadPistolShot'), 'Giles can fire before a combat room is loaded');
  const all = new Set<string>([...s01.immediate, ...s01.upcoming]);
  // Grate steps are procedural, always there; the landings' recorded plate steps must load.
  assert.ok(all.has('footPlate'), 'the landings ring as plate');
  for (const sound of ['stairwellBulkheadHit', 'stairwellAlarm', 'stalkerStepGrate']) assert.ok(all.has(sound), `${sound} is ready in S01`);
});

test('the Signals wing loads every recording its wiring plays, so Elias is heard behind the stitching', () => {
  // signalsWiring.ts names its sounds as quoted strings (`sound(...)`, STITCH_CUES); a recording named there must load in
  // the wing's rooms, or `hasSound` is false and it is silently skipped (openspec ep03-left-outside D6).
  const source = readFileSync(new URL('./episodes/ep03/signalsWiring.ts', import.meta.url), 'utf8');
  const named = new Set<string>();
  for (const line of source.split('\n')) {
    if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue;
    for (const m of line.matchAll(/'([A-Za-z0-9_]+)'/g)) named.add(m[1]!);
  }
  const recorded = [...named].filter(isGameplaySample);
  assert.ok(recorded.includes('signalsEliasExhale'), 'the scan finds the stitching sounds');
  const level = readLevel('stairwell') as LevelData;
  const plan = new AudioSamplePlan({ level, sequences, kills, roomFoley, hasSquad: true });
  for (const room of ['B01_entry', 'E01_signals_hall', 'E02_signals_exchange', 'E04_waiting_room']) {
    const at = plan.resolve({ room, flags: {} });
    const all = new Set<string>([...at.immediate, ...at.upcoming]);
    assert.deepEqual(recorded.filter((name) => !all.has(name)), [], `ready in ${room}: add these to SIGNALS_WING_SAMPLES`);
  }
});

test('the Conservatory loads every recording its encounter and wiring name', () => {
  const named = new Set<string>();
  // Giles's unanswered calls now belong to the room-bound garden conversation.
  for (const step of sequences.find(s => s.id === 'conservatory_sanctuary')!.steps) {
    if ('do' in step && step.do === 'sfx' && typeof step['id'] === 'string') named.add(step['id']);
  }
  for (const file of ['./episodes/ep03/conservatoryWiring.ts', '../world/setpieces/conservatoryEncounter.ts']) {
    for (const line of readFileSync(new URL(file, import.meta.url), 'utf8').split('\n')) {
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue;
      for (const m of line.matchAll(/'([A-Za-z0-9_]+)'/g)) named.add(m[1]!);
    }
  }
  const recorded = [...named].filter(isGameplaySample);
  assert.ok(recorded.includes('conservatoryCalmMusic') && recorded.includes('conservatoryRadioStatic'), 'the scan finds the music and the radio');
  const level = readLevel('stairwell') as LevelData;
  const plan = new AudioSamplePlan({ level, sequences, kills, roomFoley, hasSquad: false });
  const at = plan.resolve({ room: 'C01_conservatory', flags: {} });
  const all = new Set<string>([...at.immediate, ...at.upcoming]);
  assert.deepEqual(recorded.filter((name) => !all.has(name)), [], 'add these to CONSERVATORY_ENCOUNTER_SAMPLES');
});

test('cold Upper Deck approaches include scripted encounters and remote controls', () => {
  const level = readLevel('upper_deck') as LevelData;
  const plan = new AudioSamplePlan({ level, sequences, kills, roomFoley, hasSquad: false });
  for (const [room, cues] of Object.entries({
    UR15a: ['zombieVoice', 'conservatoryBreakerTrip', 'ribCrush'], U04: ['stalkerSnarl'],
    U11: ['doorPound', 'skullRoar'], U21: ['conservatoryBreakerThrow', 'winchClunk'],
    U15: ['juggernautStep', 'r16MonsterRoarBlackout'], U18: ['wingRadioBlip', 'conservatoryShaftBang'],
  })) {
    const res = plan.resolve({ room, flags: {} });
    for (const cue of cues) assert.ok(new Set<string>(res.immediate).has(cue), room + ' lacks ' + cue);
    assert.ok(!res.immediate.includes('wingDeconLock'));
  }
});
