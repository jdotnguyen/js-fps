import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { loadWithoutTextures } from '../../../actors/castModelTestKit.ts';
import { Interactions } from '../../../actors/interaction.ts';
import { EventBus } from '../../../core/events.ts';
import { validate } from '../../../core/validate.ts';
import { freightLevel } from './freightTestLevel.ts';
import { validateItemTable } from '../../../data/types/items.ts';
import { levelValidator, type LevelData } from '../../../data/types/level.ts';
import { objectivesValidator } from '../../../data/types/objectives.ts';
import { validateUiText } from '../../../data/types/uiText.ts';
import { Stalker } from '../../../render/fx/stalker.ts';
import type { Materials } from '../../../render/materials.ts';
import { SequenceManager } from '../../../script/runtime.ts';
import { validateSequences } from '../../../script/schema.ts';
import type { SequenceHost } from '../../../script/host.ts';
import { ObjectiveTracker } from '../../../ui/objectives.ts';
import { CollisionWorld } from '../../collision.ts';
import type { FreightChuteLampPayload, FreightControlsPayload, FreightGrillePayload, FreightRackKnockPayload } from '../../kit/freight.ts';
import { createFreightStorage, type FreightCameraDirective, type FreightSoundCue } from '../freightStorage.ts';
import { FreightThrows } from './freightThrows.ts';
import { freightCuePlays, outsideHall, STALKER_HEARD_FAR } from './freightCue.ts';
import { BodyPusher, PhysicsProps } from '../../../physics/interaction.ts';
import { createRapierEngine } from '../../../physics/rapierAdapter.ts';
import { PhysicsWorld } from '../../../physics/world.ts';
import type { SetPiecePhysics } from '../types.ts';

// Headless canvas stubs for kit pieces.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { KitRegistry } = await import('../../registry.ts');
const { Level } = await import('../../level.ts');

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const items = validate(validateItemTable, json('../../../data/items.json'), 'data/items.json');
const ui = validate(validateUiText, json('../../../data/dialogue/ui.json'), 'data/dialogue/ui.json');
const registry = new KitRegistry({ glb: {} });
const levelData: LevelData = validate(
  levelValidator(registry.ids(), { items: new Set(Object.keys(items)), uiText: new Set(Object.keys(ui)) }),
  freightLevel('station'),
  'freight rooms',
);
// The numbers in these tests are the hall's own, as it was authored; the set piece works where the hall stands in the
// station, turned 180° (ep02-research-wing D4). S and SV put a hall point in the station, H reads a station point back.
const S = (x: number, y: number, z: number): { x: number; y: number; z: number } => ({ x: 68 - x, y, z: 76 - z });
const SV = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(68 - x, y, 76 - z);
const H = <T extends { x: number; z: number }>(p: T): T => ({ ...p, x: 68 - p.x, z: 76 - p.z });
const ep02Objectives = validate(objectivesValidator(), json('../../../data/episodes/ep02/objectives.json'), 'ep02/objectives.json');
const seqDefs = validateSequences({ 'ep02/sequences/freight_storage.json': json('../../../data/episodes/ep02/sequences/freight_storage.json') });
const loadStalkerLocal = async () => new Stalker(await loadWithoutTextures(new URL('../../../../public/assets/models/infected/rusher.glb', import.meta.url)));

function fakeMaterials(): Materials {
  const s = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });
  return {
    paintTeal: s(0x2f6f70), paintDark: s(0x222222), paintBone: s(0xccccbb), steel: s(0x888888), diamond: s(0x777777),
    grating: s(0x666666), rubber: s(0x111111), hazard: s(0xccaa00),
    labTile: s(0x889096), labPanel: s(0xb2b8bc), concrete: s(0x55585a),
    diamondHazard: s(0x886622), diamondRusty: s(0x775544), hazardClean: s(0xccaa00), rustHeavy: s(0x664433),
    rustDrip: s(0x775533), rustBlotch: s(0x887766), concreteFloor: s(0x55585a), concretePainted: s(0x333537),
    tileBroken: s(0x889096), tileWall: s(0xaaaaaa), tileWashroom: s(0x667777), signDanger: s(0xaa4422),
    servicePaint: s(0x777879), hullPlate: s(0x667076), boltPanel: s(0x778088), steelBrushed: s(0x88929a), deckCorrugated: s(0x444a50),
    acousticCeiling: s(0x9a9e9a), vinylPanel: s(0xb8b0a0), officeCeiling: s(0xccccca), woodPanel: s(0x6a4a30), carpet: s(0x2e3440),
    steelDark: s(0x465058), cleanWall: s(0xb8b6ac), cleanSlate: s(0x62707a), cleanTeal: s(0x3b787c), sterileWhite: s(0xffffff), deconFloor: s(0xc3ccd2), bloom: s(0xc8c8c8), steelScratched: s(0x88929a), aluminiumScratched: s(0xa4a8aa),
    glass: new THREE.MeshPhysicalMaterial({ transparent: true }),
    antiGlareGlass: new THREE.MeshPhysicalMaterial({ transparent: true }),
    black: s(0x000000), cable: s(0x111111), glowCyan: s(0x00ffff),
  };
}

async function setupEncounter() {
  const events = new EventBus();
  const flags: Record<string, string | number | boolean> = {};
  const checkpoints: string[] = [];
  const spokenLines: string[] = [];
  const sounds: FreightSoundCue[] = [];
  const controls: FreightControlsPayload[] = [];
  const grilles: FreightGrillePayload[] = [];
  const chuteLamps: FreightChuteLampPayload[] = [];
  const powerEvents: boolean[] = [];
  const powerPayloads: Array<{ on: boolean; essential?: boolean }> = [];
  const fanLight: Array<{ pattern: string; power: number | undefined }> = [];
  const catwalkSpots: Array<{ id: string; pattern: string; power: number | undefined }> = [];
  const backupLamp: string[] = [];
  const ambienceEvents: Array<string | null> = [];
  const bloodEvents: boolean[] = [];
  const laneCageEvents: boolean[] = [];
  const rackKnocks: FreightRackKnockPayload[] = [];
  const objectiveEvents: Array<{ kind: 'set' | 'done'; id: string }> = [];
  const shutterEvents: Array<{ open: boolean; instant?: boolean }> = [];
  const hopperLamp: Array<{ lamp?: string; kick?: number; sway?: number; still?: boolean; fall?: boolean }> = [];
  const cameraEvents: boolean[] = [];
  const cameraDirs: FreightCameraDirective[] = [];
  const hoistPoses: string[] = [];
  let startles = 0;
  /** NPC commands the sequences gave (spawn, kill, despawn), and the live kills held until the test plays them. */
  const npcCalls: Array<{ action: string; step: Record<string, unknown> }> = [];
  const kills: Array<{ step: Record<string, unknown>; resolve: () => void }> = [];
  let interlockDenials = 0;
  /** The door states and pries the sequences asked for, and the last of each by door. */
  const doorStates: Record<string, string> = {};
  const doorPries: Record<string, number> = {};

  events.on('freight:sound', (s) => sounds.push(s));
  events.on('freight:controls', (c) => controls.push(c));
  events.on('freight:grille', (g) => grilles.push(g));
  events.on('freight:chute_lamp', (l) => chuteLamps.push(l));
  events.on('freight:power', (p) => { powerEvents.push(p.on); powerPayloads.push(p); });
  events.on('freight:ambience', ({ preset }) => ambienceEvents.push(preset));
  events.on('freight:blood', ({ visible }) => bloodEvents.push(visible));
  events.on('freight:lane_cage', ({ smashed }) => laneCageEvents.push(smashed));
  events.on('freight:rack_knock', (rk) => rackKnocks.push(rk));
  events.on('freight:interlock_denied', () => { interlockDenials++; });
  events.on('freight:shutters', (e) => shutterEvents.push(e));
  events.on('freight:hopper_lamp', (l) => hopperLamp.push(l));
  events.on('freight:camera', (c) => { cameraEvents.push(c.active); cameraDirs.push(c); });
  events.on('freight:hoist', (e) => hoistPoses.push(e.pose));
  events.on('freight:startle', () => { startles++; });
  events.on('objective:set', ({ id }) => objectiveEvents.push({ kind: 'set', id }));
  events.on('objective:done', ({ id }) => objectiveEvents.push({ kind: 'done', id }));

  const level = new Level(levelData, { materials: fakeMaterials(), registry, events, scene: new THREE.Scene(), inventory: null, uiText: ui });
  // The set piece reaches the level's per-light control through its handle, which calls this method by name.
  const setLight = level.setLight.bind(level);
  level.setLight = (id, pattern, tint, power) => {
    if (id === 'freight_fan_light') fanLight.push({ pattern, power });
    if (id.startsWith('freight_catwalk_spot_')) catwalkSpots.push({ id, pattern, power });
    if (id === 'freight_hopper_lamp') backupLamp.push(pattern);
    return setLight(id, pattern, tint, power);
  };
  const tracker = new ObjectiveTracker(ep02Objectives, () => flags, events as never);
  const host: SequenceHost = {
    events,
    flags,
    resolve: () => null,
    say: (id) => { spokenLines.push(id); return { done: Promise.resolve() }; },
    checkpoint: (id) => {
      if (flags[`cp:${id}`]) return;
      flags[`cp:${id}`] = true;
      checkpoints.push(id);
    },
    warn: () => undefined,
    setDoor: (id, state) => { doorStates[id] = state; return true; },
    pryDoor: (id, open) => { doorPries[id] = open; return true; },
    npc: (action, step) => {
      npcCalls.push({ action, step });
      if (action === 'kill' && !step['instant']) return new Promise<void>((resolve) => kills.push({ step, resolve }));
      return undefined;
    },
  };
  const sequences = new SequenceManager(host, seqDefs);
  const interactions = new Interactions();
  const camera = new THREE.PerspectiveCamera();
  const throws = new FreightThrows(level, level.playerWorld.colliders as CollisionWorld, null, events, interactions, camera);

  let t = 0;
  const eye = SV(-4.0, 1.62, 4.0);
  const step = (seconds: number, atEye = eye) => {
    const dt = 1 / 30;
    const n = Math.max(1, Math.ceil(seconds / dt));
    for (let i = 0; i < n; i++) {
      t += dt;
      level.update(t, dt, atEye, false);
      sequences.update(dt);
      throws.update(dt, false, false);
    }
  };
  step(0.05);
  /** Stand in for the kill engine: the oldest live kill's beats, one every `each` s, then it ends. */
  const playKill = async (beats: readonly string[], each: number, atEye = eye): Promise<void> => {
    const k = kills.shift();
    assert.ok(k, 'a kill is running');
    for (const [index, beat] of beats.entries()) {
      events.emit(`kill:${beat}` as never, { npc: k.step['npc'], beat, index } as never);
      step(each, atEye);
    }
    k.resolve();
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
      step(0.05, atEye);
    }
  };
  return {
    level, events, flags, tracker, sequences, interactions, camera, throws,
    checkpoints, spokenLines, sounds, controls, grilles, chuteLamps,
    powerEvents, powerPayloads, fanLight, catwalkSpots, backupLamp, ambienceEvents, bloodEvents, laneCageEvents, rackKnocks, objectiveEvents,
    shutterEvents, hopperLamp, cameraEvents, cameraDirs, hoistPoses, npcCalls, kills, playKill,
    interlockDenials: () => interlockDenials,
    startles: () => startles,
    doorStates, doorPries,
    step,
    dispose() {
      throws.dispose();
      tracker.dispose();
      sequences.dispose();
      level.dispose();
    },
  };
}

test('the grille cancels the entry call and waits for the denial, with a bounded fallback and clean reset', async () => {
  const h = await setupEncounter();
  const eye = SV(2.2, 1.62, 12);
  const press = () => h.events.emit('trigger:freight_try_exit' as never, {} as never);
  const interrupt = () => h.events.emit('speech:ended', { id: 'pa_freight_denied', speaker: 'pa', reason: 'interrupted' });
  try {
    press();
    press();
    h.step(3, eye);
    assert.deepEqual(h.spokenLines.filter((id) => id === 'freight_josh_call' || id === 'pa_freight_denied'), ['pa_freight_denied']);
    h.events.emit('freight:restore', { state: 'arrival' });
    interrupt();
    h.step(10, eye);
    assert.equal(h.kills.length, 0);
    assert.equal(h.spokenLines.filter((id) => id === 'freight_josh_call').length, 1);
    press();
    h.step(0.1, eye);
    interrupt();
    interrupt();
    h.step(2, eye);
    assert.equal(h.kills.length, 1);
  } finally {
    h.dispose();
  }
  const silent = await setupEncounter();
  try {
    silent.events.emit('trigger:freight_try_exit' as never, {} as never);
    silent.step(11, eye);
    assert.equal(silent.kills.length, 1);
  } finally {
    silent.dispose();
  }
});

test('a load during the sweep settles parked without a second reveal or a late tick', async () => {
  const h = await setupEncounter();
  const booth = SV(26.8, 3.82, 11.2);
  try {
    h.flags['freight_blackout'] = true;
    h.events.emit('freight:sync', {});
    h.step(0.1, booth);
    h.events.emit('trigger:freight_park' as never, {} as never);
    for (let i = 0; i < 125 && !h.hoistPoses.includes('reveal_sweep'); i++) h.step(0.1, booth);
    assert.equal(h.hoistPoses.at(-1), 'reveal_sweep');
    assert.equal(h.flags['freight_sweep'], true);
    assert.ok(!h.flags['freight_hoist_parked']);
    h.events.emit('freight:sync', {});
    h.step(0.1, booth);
    assert.equal(h.controls.at(-1)?.grille, 'ready');
    assert.equal(h.flags['freight_hoist_parked'], true);
    assert.equal(h.tracker.state('obj_freight_release'), 'active');
    h.sounds.length = 0;
    h.step(6, booth);
    assert.equal(h.startles(), 1);
    assert.equal(h.sounds.length, 0);
  } finally {
    h.dispose();
  }
});

test('full 4-act flow: PA denial -> ankle-drag kill up the chute -> essential power and the cabin reveal -> grille release -> the stair lamp falls (no Stalker, no knockdowns) -> calm exit', async () => {
  const h = await setupEncounter();
  try {
    assert.equal(h.tracker.state('obj_freight_gate'), 'active');
    assert.deepEqual(h.level.checkpoints, [], 'the Freight checkpoints are reached by sequences');
    assert.deepEqual(h.checkpoints, ['cp_freight_entry']);
    // Older saves could mark both later checkpoints while entering the hall.
    h.flags['cp:cp_freight_dark'] = true;
    h.flags['cp:cp_freight_open'] = true;
    const exitTryEye = SV(2.2, 1.62, 12.0);
    const boothEye = SV(26.8, 3.82, 11.2);
    const colliders = h.level.playerWorld.colliders as CollisionWorld;
    const grilleBlocked = (): boolean => colliders.raycast(68 - 2.2, 1.0, 76 - 12.0, 2.0, 0, 0, 2.0) !== null;

    // Act 1 (design 11): the locked grille, the PA denial, then Neil Ashby's ankle drag, a Stalker kill, then blackout.
    h.sounds.length = 0;
    h.events.emit('trigger:freight_try_exit' as never, {} as never);
    h.step(0.85, exitTryEye);
    assert.ok(h.spokenLines.includes('pa_freight_denied'), 'Station PA denial line fired');
    // The denial owns the room until it ends.
    assert.ok(!h.npcCalls.some((c) => c.action === 'spawn' && c.step['npc'] === 'freight_sci_a'), 'no scene yet: Josh still has control');
    assert.notEqual(h.cameraEvents.at(-1), true, 'the camera has not been taken yet');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightCageSmash'), 'the crash has not happened yet');
    h.step(3, exitTryEye);
    assert.equal(h.kills.length, 0);
    h.events.emit('speech:ended', { id: 'pa_freight_denied', speaker: 'pa', reason: 'finished' });
    h.step(1.65, exitTryEye);
    assert.equal(h.cameraEvents.at(-1), true, 'then the control is taken (black bars) and the camera turns');
    assert.equal(h.laneCageEvents.at(-1), true, 'the lane cage is thrown aside by the crash');
    h.step(0.2, exitTryEye);
    const spawnA = h.npcCalls.findIndex((c) => c.action === 'spawn' && c.step['npc'] === 'freight_sci_a');
    const killA = h.npcCalls.findIndex((c) => c.action === 'kill' && c.step['npc'] === 'freight_sci_a');
    assert.ok(spawnA >= 0 && killA > spawnA, 'Neil Ashby is spawned, then killed');
    assert.equal(h.npcCalls[killA]!.step['kind'], 'freightAnkleDrag');
    assert.equal(h.npcCalls[killA]!.step['attacker'], 'stalker');
    assert.equal(h.powerEvents.at(-1), true, 'the lights stay up through the drag');
    assert.equal(h.cameraEvents.at(-1), true, 'the shot holds Josh while Neil crawls');
    assert.ok(h.hopperLamp.every((l) => !l.kick), 'the hopper lamp hangs still until the slam');
    // The kill is the crawl, the grab and the yank: the moment it has him, it is over.
    await h.playKill(['c1_crawl', 'c1_grab', 'c1_yank'], 0.4, exitTryEye);
    assert.ok(h.npcCalls.some((c) => c.action === 'despawn' && c.step['npc'] === 'freight_sci_a'), 'he is gone as the lights go');
    assert.equal(h.cameraEvents.at(-1), false, 'Josh has his controls back at once');
    assert.equal(h.powerEvents.at(-1), false, 'lights killed to backup power at the grab');

    // The drag to the hopper and up the chute is only heard, in the dark, under the PA's report (its own chime, then the line);
    // the backup lamps flicker on only after it, and then hold.
    h.step(5, exitTryEye);
    assert.ok(h.spokenLines.includes('pa_freight_power_down'), 'the Station PA reports the power failure');
    assert.ok(!h.backupLamp.includes('flicker'), 'the lamps are still dark while the PA talks');
    h.step(5, exitTryEye);
    assert.ok(!h.backupLamp.includes('flicker'), 'still dark while the PA talks');
    h.events.emit('speech:ended', { id: 'pa_freight_power_down', speaker: 'pa', reason: 'finished' });
    h.step(1, exitTryEye);
    assert.ok(h.backupLamp.includes('flicker'), 'the backup lamps flicker on after the PA');
    assert.notEqual(h.backupLamp.at(-1), 'steady', 'they are still flickering a moment after');
    h.step(2, exitTryEye);
    assert.equal(h.backupLamp.at(-1), 'steady', 'and then hold');
    assert.ok(h.spokenLines.includes('pa_freight_power_down'), 'the Station PA reports the power failure');
    assert.equal(h.laneCageEvents.at(-1), true, 'Lane 2 rolling cage smashed open');
    assert.equal(h.powerEvents.at(-1), false, 'lights killed to backup power');
    assert.ok(h.checkpoints.includes('cp_freight_dark'), 'dark checkpoint saved');

    // Act 3: Early release stays locked; 01 RESTORE POWER plays the cabin reveal (design 16), then the hoist runs.
    h.events.emit('trigger:freight_release' as never, {} as never);
    h.step(0.1, boothEye);
    assert.equal(h.interlockDenials(), 1);
    assert.equal(grilleBlocked(), true);

    h.sounds.length = 0;
    h.fanLight.length = 0;
    h.catwalkSpots.length = 0;
    h.hoistPoses.length = 0;
    const flow = (): number => h.sounds.length;
    h.events.emit('trigger:freight_park' as never, {} as never);
    h.step(0.1, boothEye);
    const clunk = h.sounds.findIndex((s) => s.sound === 'breakerClunk');
    assert.ok(clunk >= 0, 'breaker clunk');
    assert.equal(h.cameraDirs.at(-1)?.active, true, 'Josh is held');
    assert.equal(h.cameraDirs.at(-1)?.freeLook, true, 'look only: his own view, no camera move');
    assert.equal(h.cameraDirs.at(-1)?.lookAt, undefined);
    assert.equal(h.hoistPoses.length, 0, 'the hoist waits for the reveal');
    h.step(1.2, boothEye);
    // The roar, then essential power only: the station stays on backup, the fan and its light stay off, and the 3 catwalk spots flicker on.
    assert.deepEqual(h.powerPayloads.at(-1), { on: false }, 'station stays on backup; the fan does not turn on');
    assert.deepEqual(h.shutterEvents.at(-1), { open: true });
    h.step(1.2, boothEye);
    const afterHit = flow();
    assert.equal(h.startles(), 0, 'Josh has not startled while the shutters are still rolling');
    h.step(0.4, boothEye);
    assert.equal(h.startles(), 1, 'Josh startles once, as the shutters finish rolling up');
    assert.ok(!h.sounds.some((s) => s.sound === 'winchClunk'), 'before the hoist motor');
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
      h.step(0.05, boothEye);
    }
    assert.ok(h.spokenLines.includes('freight_josh_startle_01'), 'his stifled line is spoken then');
    h.step(1.8, boothEye);
    assert.equal(h.hoistPoses.length, 0, 'the stare: the hoist has not started');
    assert.ok(
      h.sounds.slice(afterHit).every((s) => s.sound !== 'freightRevealHit' && s.sound !== 'freightJumpScareStinger'),
      'no more hits under the stare',
    );
    for (let i = 0; i < 60 && !h.hoistPoses.length; i++) h.step(0.05, boothEye);
    assert.deepEqual(h.hoistPoses, ['reveal_sweep'], 'then the hoist motor starts across the hall');
    assert.equal(h.cameraEvents.at(-1), true, 'still held as its head snaps to the hoist');
    h.step(1.55, boothEye);
    assert.equal(h.cameraEvents.at(-1), false, 'Josh moves again as it drops out of sight');
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
      h.step(0.05, boothEye);
    }
    h.step(0.5, boothEye);
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
      h.step(0.05, boothEye);
    }
    const josh = h.spokenLines.indexOf('freight_josh_unseen_01');
    assert.ok(!h.spokenLines.includes('pa_freight_partial'), 'no PA line after the reveal');
    assert.ok(h.spokenLines.indexOf('freight_josh_startle_01') >= 0 && josh > h.spokenLines.indexOf('freight_josh_startle_01'), 'after the startle, Josh says he was unseen');
    assert.ok(!h.flags['freight_hoist_parked']);
    assert.equal(h.controls.at(-1)?.grille, 'locked');
    h.events.emit('trigger:freight_release' as never, {} as never);
    assert.equal(h.interlockDenials(), 2);
    assert.notEqual(h.controls.at(-1)?.hoist, 'parked', 'the hoist is still sweeping');
    h.step(4.0, boothEye);
    assert.equal(h.flags['freight_hoist_parked'], true);
    assert.equal(h.hoistPoses.at(-1), 'parked', 'the hoist parks when its sweep is done');
    assert.equal(h.controls.at(-1)?.hoist, 'parked', 'and the grille interlock clears');
    assert.ok(!h.npcCalls.some((c) => c.step['npc'] === 'freight_sci_b'), 'nobody else dies');

    // 02 RELEASE GRILLE -> opens the grille. Racks fall only when the Stalker hits them (design 14); this harness has no
    // Stalker model, so nothing falls (the real-Stalker test below covers the knockdowns).
    h.sounds.length = 0;
    h.rackKnocks.length = 0;
    h.events.emit('trigger:freight_release' as never, {} as never);
    h.step(2.0, boothEye);
    assert.ok(h.sounds.some((s) => s.sound === 'freightLift'));
    assert.ok(!h.rackKnocks.some((r) => r.knocked), 'no rack falls while the Stalker is away from it');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightRackCollapse'), 'no collapse without the Stalker');
    assert.equal(grilleBlocked(), false, 'open grille collider is passable');
    assert.ok(h.checkpoints.includes('cp_freight_open'));
    assert.equal(h.powerEvents.at(-1), false, 'the hall stays dark through Act 4');

    // Down the north stair (ep02-freight-sound-and-escape D3): the stair lamp's chain snaps and it crashes to the floor.
    // This harness has no Stalker model, so nothing answers the crash: rack_b stays up, no stinger plays, and Josh does
    // not say it went for the noise.
    h.sounds.length = 0;
    h.rackKnocks.length = 0;
    const stairEye = SV(27.4, 3.4, 6.8);
    h.events.emit('trigger:freight_north_ambush' as never, {} as never);
    h.events.emit('trigger:freight_north_ambush' as never, {} as never); // duplicate ignored
    h.step(0.5, stairEye);
    assert.deepEqual(h.hopperLamp.filter((l) => l.fall), [{ lamp: 'stair_n', fall: true }], 'the stair lamp falls, once');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightLampCrash'), 'it is still falling');
    h.step(1.0, stairEye);
    assert.ok(h.sounds.some((s) => s.sound === 'freightLampCrash'), 'it crashes onto the floor');
    h.step(3.0, stairEye);
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
      h.step(0.05, stairEye);
    }
    h.step(0.6, stairEye);
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
      h.step(0.05, stairEye);
    }
    assert.equal(h.rackKnocks.filter((r) => r.knocked).length, 0, 'rack_b stays standing');
    assert.ok(!h.spokenLines.includes('freight_josh_noise_01'), 'no hunter investigated the lamp');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightJumpScareStinger'), 'no stinger over the crash');

    // Act 4: Exiting past the gate completes the objective once and rolls the gate shut behind Josh.
    h.sounds.length = 0;
    h.events.emit('trigger:freight_exit' as never, {} as never);
    h.step(0.1, SV(-1.5, 1.62, 12.0));
    assert.deepEqual(h.grilles.at(-1), { open: false }, 'gate starts rolling shut behind Josh');
    assert.equal(h.controls.at(-1)?.grille, 'locked');
    assert.equal(grilleBlocked(), true, 'collider blocks backtracking under the closing gate');
    h.events.emit('trigger:freight_exit' as never, {} as never);
    h.step(2.0, SV(-1.5, 1.62, 12.0));
    assert.equal(h.objectiveEvents.filter((e) => e.kind === 'done' && e.id === 'obj_freight_escape').length, 1);
  } finally {
    h.dispose();
  }
});

test('checkpoint restores (arrival, dark_search, grille_open) are silent, reset barricades & racks, and leave no duplicate listeners', async () => {
  const h = await setupEncounter();
  try {
    const boothEye = SV(26.8, 3.82, 11.2);
    const colliders = h.level.playerWorld.colliders as CollisionWorld;
    const grilleBlocked = (): boolean => colliders.raycast(68 - 2.2, 1.0, 76 - 12.0, 2.0, 0, 0, 2.0) !== null;

    // Restore to dark_search -> Lane 2 cage smashed, blood visible, backup power, silent.
    h.sounds.length = 0;
    h.flags['freight_blackout'] = true;
    delete h.flags['freight_hoist_parked'];
    delete h.flags['freight_grille_open'];
    delete h.flags['freight_escaped'];
    h.events.emit('freight:sync', {});
    h.step(0.1, boothEye);
    assert.equal(h.sounds.length, 0, 'dark_search restore is silent');
    assert.equal(h.laneCageEvents.at(-1), true, 'dark_search keeps Lane 2 smashed open');
    assert.equal(h.powerEvents.at(-1), false);

    // Restore to grille_open -> both racks reset upright, grille passable, catwalk spots steady, fan light off, silent.
    h.sounds.length = 0;
    h.rackKnocks.length = 0;
    h.catwalkSpots.length = 0;
    h.flags['freight_hoist_parked'] = true;
    h.flags['freight_grille_open'] = true;
    h.events.emit('freight:sync', {});
    h.step(0.1, boothEye);
    assert.equal(h.sounds.length, 0, 'grille_open restore is silent');
    assert.deepEqual(h.powerPayloads.at(-1), { on: false, instant: true }, 'grille_open keeps station on backup, fan off');
    assert.equal(h.catwalkSpots.slice(-3).every((s) => s.pattern === 'steady' && s.power === 1), true, 'catwalk spots restored steady');
    assert.equal(grilleBlocked(), false);
    assert.deepEqual(h.shutterEvents.at(-1), { open: true, instant: true }, 'the cabin shutters are up');
    assert.equal(h.kills.length, 0, 'no kill replays on a restore');
    assert.equal(h.startles(), 0, 'a restore never replays the startle');

    // Restore to escaped -> grille is shut and locked behind Josh.
    h.flags['freight_escaped'] = true;
    h.events.emit('freight:sync', {});
    h.step(0.1, SV(-2.5, 1.62, 12.0));
    assert.deepEqual(h.grilles.at(-1), { open: false, instant: true }, 'escaped restore keeps the gate closed');
    assert.equal(grilleBlocked(), true);
    delete h.flags['freight_escaped'];

    // Back to dark_search from essential power: the catwalk spots go dark with the station.
    h.flags['freight_blackout'] = true;
    delete h.flags['freight_hoist_parked'];
    delete h.flags['freight_grille_open'];
    h.events.emit('freight:sync', {});
    h.step(0.1, boothEye);
    assert.deepEqual(h.powerPayloads.at(-1), { on: false, instant: true });
    assert.deepEqual(h.fanLight.at(-1), { pattern: 'steady', power: 0 }, 'fan light dark in the blackout');
    assert.equal(h.catwalkSpots.slice(-3).every((s) => s.pattern === 'off' && s.power === 0), true, 'catwalk spots dark in the blackout');
    h.flags['freight_hoist_parked'] = true;
    h.flags['freight_grille_open'] = true;
    h.events.emit('freight:sync', {});
    h.step(0.1, boothEye);
    assert.ok(h.rackKnocks.some((r) => r.id === 'rack_a' && !r.knocked));
    assert.ok(h.rackKnocks.some((r) => r.id === 'rack_b' && !r.knocked));

    // Arrival restart twice -> re-closes Lane 2 cage, re-locks grille, silent, no duplicate chute listeners.
    for (let cycle = 0; cycle < 2; cycle++) {
      h.sounds.length = 0;
      delete h.flags['freight_blackout'];
      delete h.flags['freight_hoist_parked'];
      delete h.flags['freight_grille_open'];
      delete h.flags['freight_escaped'];
      h.level.resetToData();
      h.events.emit('freight:sync', {});
      h.sequences.update(0);
      assert.equal(h.sounds.length, 0, `arrival restart #${cycle + 1} is silent`);
      assert.equal(h.laneCageEvents.at(-1), false, 'arrival restart restores Lane 2 barricade');
      assert.equal(grilleBlocked(), true);
    }

    h.sounds.length = 0;
    h.events.emit('trigger:freight_chute' as never, {} as never);
    h.step(2.2, SV(6, 1.62, 15.6));
    assert.equal(h.sounds.filter((s) => s.sound === 'freightBinCrash').length, 1);
  } finally {
    h.dispose();
  }
});

test('real Stalker: anti-clipping capsule push-out, LMB throw enrages into loud distract roar, safe dark search, and guttural catch roar', async () => {
  const levelEvents = new EventBus();
  const level = new Level(levelData, { materials: fakeMaterials(), registry, events: levelEvents, scene: new THREE.Scene(), inventory: null, uiText: ui });
  // Open Lane 2 & Lane 3 so the navgraph sees the Act 4 open warehouse aisles.
  levelEvents.emit('freight:lane_cage' as never, { smashed: true, instant: true } as never);
  levelEvents.emit('freight:hoist' as never, { pose: 'parked', instant: true } as never);

  const realEvents = new EventBus();
  const realSounds: FreightSoundCue[] = [];
  let caught = 0;
  let catchFinished = 0;
  realEvents.on('freight:sound', (s) => realSounds.push(s));
  realEvents.on('freight:caught', () => { caught++; });
  realEvents.on('freight:catch_finish', () => { catchFinished++; });

  const stageGroup = new THREE.Group();
  let hunterLoaded!: () => void;
  const loadedPromise = new Promise<void>((r) => { hunterLoaded = r; });
  const piece = createFreightStorage(async () => {
    const m = await loadStalkerLocal();
    queueMicrotask(hunterLoaded);
    return m;
  }).attach({
    id: 'research_wing',
    materials: fakeMaterials(),
    events: realEvents,
    roomGroup: (id) => (id === 'freight_hall' ? stageGroup : null),
    anchor: (id) => level.anchor(id),
    navGraph: () => level.navGraph(),
    colliders: level.playerWorld.colliders,
    setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
  })!;
  assert.ok(piece);
  await loadedPromise;

  const tick = (seconds: number, feet: { x: number; y: number; z: number }) => {
    const dt = 1 / 30;
    for (let i = 0; i < Math.ceil(seconds / dt); i++) piece.update!(dt, feet);
  };

  try {
    // 1. Safe Act 2 dark search -> zero Stalker sounds or catches.
    realEvents.emit('freight:restore', { state: 'dark_search' });
    realSounds.length = 0;
    realEvents.emit('player:footstep' as never, { ...S(21.5, 0, 11.2), sprint: true } as never);
    tick(1.5, S(21.5, 0, 11.2));
    assert.equal(realSounds.filter((s) => s.sound.startsWith('stalker')).length, 0);
    assert.equal(caught, 0);

    // 1b. With essential power it prowls out to its patrol point on open floor and turns back, never stalling against a
    // prop on the way (stalker-weight-and-clearance D8).
    realEvents.emit('freight:restore', { state: 'power_restored' });
    {
      const body = () => H((stageGroup.getObjectByName('stalker') ?? stageGroup.children[0])!.position);
      const patrol = H(level.anchor('freight_patrol')!.pos);
      let reached = -1;
      let backAway = false;
      let still = 0;
      let last = body();
      for (let t = 0; t < 45 && !backAway; t += 0.25) {
        tick(0.25, S(2.5, 0, 3.0));
        const at = body();
        const d = Math.hypot(at.x - patrol.x, at.z - patrol.z);
        if (reached < 0 && d < 0.8) reached = t;
        if (reached >= 0 && d > 2.5) backAway = true;
        still = Math.hypot(at.x - last.x, at.z - last.z) < 0.05 ? still + 0.25 : 0;
        if (reached < 0) assert.ok(still < 1.5, `stalled on its way to the patrol point at (${at.x.toFixed(2)}, ${at.z.toFixed(2)})`);
        last = at;
      }
      assert.ok(reached >= 0, 'it reaches its patrol point');
      assert.ok(backAway, 'and turns back from it');
      assert.equal(caught, 0);
    }

    // 2. Act 4: LMB thrown canister enrages Stalker into loud echoing stalkerDistractRoar and draws it to impact without clipping into racks!
    realEvents.emit('freight:restore', { state: 'grille_open' });
    realSounds.length = 0;
    realEvents.emit('freight:throwImpact', { id: 'freight_throw_can_a', material: 'metal', ...S(16.5, 0.2, 11.2), speed: 10 });
    tick(5.5, S(6.0, 0, 15.6));
    assert.ok(realSounds.some((s) => s.sound === 'stalkerDistractRoar' && s.echo === true), 'LMB throw enrages Stalker into loud echoing distract roar');
    const stalkerObj = stageGroup.getObjectByName('stalker') ?? stageGroup.children[0];
    assert.ok(stalkerObj, 'Stalker model mounted');
    // Verify Stalker root stayed strictly outside all rack AABBs (x: 6.3..13.3 / 17.7..24.7, z: 1.8..3.4 / 6.4..8.0 / 14.2..15.8 / 18.4..20.0).
    const pos = H(stalkerObj.position);
    const rackXs = [[6.3, 13.3], [17.7, 24.7]] as const;
    const rackZs = [[1.8, 3.4], [6.4, 8.0], [14.2, 15.8], [18.4, 20.0]] as const;
    for (const [x0, x1] of rackXs) {
      for (const [z0, z1] of rackZs) {
        assert.ok(
          !(pos.x > x0 && pos.x < x1 && pos.z > z0 && pos.z < z1),
          `Stalker stayed outside rack [${x0}..${x1}, ${z0}..${z1}] (at ${pos.x.toFixed(2)}, ${pos.z.toFixed(2)})`,
        );
      }
    }

    // 2b. A charge from the grille round the rack ends into the east aisle behind the window (z 15.8-18.4) takes its
    // corners without one false impact on a rack (stalker-weight-and-clearance task 3.3, D4).
    realEvents.emit('freight:restore', { state: 'grille_open' });
    realSounds.length = 0;
    const far = S(21.0, 0.2, 17.1);
    realEvents.emit('freight:throwImpact', { id: 'freight_throw_can_a', material: 'metal', ...far, speed: 10 });
    let closest = Infinity;
    for (let t = 0; t < 9; t += 0.25) {
      tick(0.25, S(2.5, 0, 3.0));
      const at = (stageGroup.getObjectByName('stalker') ?? stageGroup.children[0])!.position;
      closest = Math.min(closest, Math.hypot(at.x - far.x, at.z - far.z));
    }
    assert.ok(closest < 1.5, `it reached the far aisle (${closest.toFixed(2)} m short)`);
    const hits = realSounds.filter((s) => s.sound.startsWith('stalkerHit'));
    assert.equal(hits.length, 0, `no false impacts on the corners (${hits.map((s) => s.sound).join(', ')})`);
    assert.equal(caught, 0);

    // 3. Catch triggers guttural catch roar -> freight:catch_finish once.
    realEvents.emit('freight:restore', { state: 'grille_open' });
    realSounds.length = 0;
    caught = 0;
    catchFinished = 0;
    realEvents.emit('player:footstep' as never, { ...S(3.1, 0, 12.0), sprint: true } as never);
    tick(3.2, S(3.1, 0, 12.0));
    assert.equal(caught, 1);
    assert.ok(realSounds.some((s) => s.sound === 'stalkerCatchRoar'));
    assert.equal(catchFinished, 1);
  } finally {
    piece.dispose();
    level.dispose();
  }
});

test('one rack collapse on the blow, then the stair lamp: the Stalker comes for the crash from where it is, searches, listens and walks off, rack_b stays up, and a restore re-arms the lamp (ep02-freight-sound-and-escape D3)', async () => {
  const levelEvents = new EventBus();
  const level = new Level(levelData, { materials: fakeMaterials(), registry, events: levelEvents, scene: new THREE.Scene(), inventory: null, uiText: ui });
  levelEvents.emit('freight:lane_cage' as never, { smashed: true, instant: true } as never);
  levelEvents.emit('freight:hoist' as never, { pose: 'parked', instant: true } as never);

  const realEvents = new EventBus();
  const realSounds: FreightSoundCue[] = [];
  const knocks: Array<{ id: string; at: { x: number; z: number }; t: number }> = [];
  const stingers: number[] = [];
  const stageGroup = new THREE.Group();
  let clock = 0;
  const stalkerAt = (): { x: number; z: number } => {
    const o = stageGroup.children[0]!;
    return { x: o.position.x, z: o.position.z };
  };
  realEvents.on('freight:sound', (s) => {
    realSounds.push(s);
    if (s.sound === 'freightJumpScareStinger') stingers.push(clock);
  });
  realEvents.on('freight:rack_knock', (k) => {
    if (k.knocked) knocks.push({ id: k.id, at: stalkerAt(), t: clock });
    // The level's racks follow the scene, so where rack_b lies can be read from the level's colliders.
    levelEvents.emit('freight:rack_knock' as never, k as never);
  });
  let levelT = 0;
  /** Run the level's own clock a second, so a rack the scene knocked finishes falling. */
  const settleLevel = (): void => {
    for (let i = 0; i < 30; i++) level.update((levelT += 1 / 30), 1 / 30, SV(26.8, 3.82, 11.2), false);
  };
  const lyingAt = (x: number, z: number): boolean => {
    const p = S(x, 0, z);
    return level.playerWorld.colliders.query(p.x - 0.01, p.z - 0.01, p.x + 0.01, p.z + 0.01, []).some((b) => b.max[1] > 0.3 && b.min[1] < 1.5);
  };

  let hunterLoaded!: () => void;
  const loadedPromise = new Promise<void>((r) => { hunterLoaded = r; });
  const piece = createFreightStorage(async () => {
    const m = await loadStalkerLocal();
    queueMicrotask(hunterLoaded);
    return m;
  }).attach({
    id: 'research_wing',
    materials: fakeMaterials(),
    events: realEvents,
    roomGroup: (id) => (id === 'freight_hall' ? stageGroup : null),
    anchor: (id) => level.anchor(id),
    navGraph: () => level.navGraph(),
    colliders: level.playerWorld.colliders,
    setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
  })!;
  await loadedPromise;

  const mezz = S(26.8, 2.2, 11.2);
  const tick = (seconds: number, feet: { x: number; y: number; z: number }, until?: () => boolean) => {
    const dt = 1 / 30;
    for (let i = 0; i < Math.ceil(seconds / dt); i++) {
      clock += dt;
      piece.update!(dt, feet);
      if (until?.()) return;
    }
  };

  try {
    realEvents.emit('freight:restore', { state: 'power_restored' });
    tick(1.0, mezz);
    assert.equal(knocks.length, 0, 'no rack falls before the release');

    // Knockdown #1: the release sends it charging; rack_a falls only when it reaches and hits the rack's south face.
    const released = clock;
    realEvents.emit('trigger:freight_release' as never, {} as never);
    tick(10, mezz, () => knocks.length > 0);
    assert.equal(knocks.length, 1, 'rack_a went over');
    const a = { ...knocks[0]!, at: H(knocks[0]!.at) };
    assert.equal(a.id, 'rack_a');
    assert.ok(a.t - released > 0.8, 'not on a timer: it takes the run to get there');
    assert.ok(Math.abs(a.at.x - 9.8) < 3.6 && a.at.z > 15.8 && a.at.z < 18.2, `the Stalker is at rack_a's face when it falls (at ${a.at.x.toFixed(2)}, ${a.at.z.toFixed(2)})`);
    assert.ok(realSounds.some((s) => s.sound === 'freightRackCollapse'), 'collapse crash');
    assert.equal(stingers.length, 0, 'no stinger for the knockdown');
    tick(4, mezz);

    // The north stair (D3): the lamp crashes to the floor and the Stalker comes for it from wherever it is, never moved
    // in a frame. It searches, listens and walks off, and only then does Josh say it went for the noise.
    const stairFeet = S(27.4, 1.8, 6.6);
    const lineAt: number[] = [];
    let falls = 0;
    realEvents.on('freight:stair_lunge_done', () => lineAt.push(clock));
    realEvents.on('freight:hopper_lamp', (l) => { if (l.fall) falls++; });
    realEvents.emit('trigger:freight_north_ambush' as never, {} as never);
    realEvents.emit('trigger:freight_north_ambush' as never, {} as never); // once per attempt
    let crashAt = -1;
    let jump = 0;
    let closest = Infinity;
    let nearRail = -Infinity;
    let prev = H(stalkerAt());
    tick(40, stairFeet, () => {
      if (crashAt < 0 && realSounds.some((s) => s.sound === 'freightLampCrash')) crashAt = clock;
      const p = H(stalkerAt());
      jump = Math.max(jump, Math.hypot(p.x - prev.x, p.z - prev.z));
      prev = p;
      const d = Math.hypot(p.x - 25.4, p.z - 5.0);
      closest = Math.min(closest, d);
      if (d < 4) nearRail = Math.max(nearRail, p.x);
      return lineAt.length > 0;
    });
    assert.equal(falls, 1, 'the lamp falls once');
    assert.ok(crashAt >= 0, 'the lamp crashed');
    assert.equal(stingers.length, 0, 'no stinger buries the listening pause');
    assert.ok(jump < 0.6, `it ran there: never moved ${jump.toFixed(2)} m in a frame`);
    assert.ok(closest < 2.6, `it came to the crash (${closest.toFixed(2)} m off)`);
    // The crash lies a metre clear of the stair's hall-side rail (x 26.43-26.54): its body stays short of the rail.
    assert.ok(nearRail < 26.43 - 0.72 + 0.05, `its body stays clear of the stair's rail (x ${nearRail.toFixed(2)})`);
    assert.equal(lineAt.length, 1, "Josh's line, once it has searched the crash and moved off");
    assert.ok(lineAt[0]! - crashAt > 3, 'not over the crash, nor over its listening pause');
    assert.equal(knocks.length, 1, 'rack_b never falls');
    settleLevel();
    assert.ok(!lyingAt(21.2, 10.5) && lyingAt(21.2, 7.2), 'rack_b stands');
    assert.ok(!realSounds.some((s) => s.sound === 'freightRackCollapse' && H(s.at!).x > 15), 'and makes no collapse');

    // A restore stands rack_a back up and re-arms the lamp: it falls once more on the new attempt.
    realEvents.emit('freight:restore', { state: 'grille_open' });
    tick(0.2, mezz);
    settleLevel();
    assert.equal(knocks.length, 1);
    assert.ok(!lyingAt(21.2, 10.5) && lyingAt(21.2, 7.2), 'rack_b still stands');
    realEvents.emit('trigger:freight_north_ambush' as never, {} as never);
    realEvents.emit('trigger:freight_north_ambush' as never, {} as never);
    tick(3, stairFeet);
    assert.equal(falls, 2, 'once per attempt');
    assert.equal(knocks.length, 1);
  } finally {
    piece.dispose();
    level.dispose();
  }
});

test('Cutscene 2, the cabin reveal (design 16): the Stalker stands on the catwalk at the glass, never touches it, then vaults down into the hall', async () => {
  const levelEvents = new EventBus();
  const level = new Level(levelData, { materials: fakeMaterials(), registry, events: levelEvents, scene: new THREE.Scene(), inventory: null, uiText: ui });
  const realEvents = new EventBus();
  const stageGroup = new THREE.Group();
  const camera: boolean[] = [];
  realEvents.on('freight:camera', (c) => camera.push(c.active));
  let hunterLoaded!: () => void;
  const loadedPromise = new Promise<void>((r) => { hunterLoaded = r; });
  const piece = createFreightStorage(async () => {
    const m = await loadStalkerLocal();
    queueMicrotask(hunterLoaded);
    return m;
  }).attach({
    id: 'research_wing',
    materials: fakeMaterials(),
    events: realEvents,
    roomGroup: (id) => (id === 'freight_hall' ? stageGroup : null),
    anchor: (id) => level.anchor(id),
    navGraph: () => level.navGraph(),
    colliders: level.playerWorld.colliders,
    setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
  })!;
  await loadedPromise;
  const console_ = S(26.4, 2.2, 11.2);
  const tick = (seconds: number, each?: () => void) => {
    const dt = 1 / 30;
    for (let i = 0; i < Math.ceil(seconds / dt); i++) {
      piece.update!(dt, console_);
      stageGroup.updateMatrixWorld(true);
      each?.();
    }
  };
  /** The Stalker's root, and the furthest east any of its bones reaches (the glass is at x 25.57, the shutters' slats at 25.46). */
  const root = (): THREE.Object3D => stageGroup.children[0]!;
  const reach = (): { east: number; top: number } => {
    let east = -Infinity;
    let top = -Infinity;
    const v = new THREE.Vector3();
    root().traverse((o) => {
      if (!(o as THREE.Bone).isBone) return;
      o.getWorldPosition(v);
      east = Math.max(east, H(v).x);
      top = Math.max(top, v.y);
    });
    return { east, top };
  };
  try {
    realEvents.emit('freight:restore', { state: 'dark_search' });
    tick(0.5);
    realEvents.emit('trigger:freight_park' as never, {} as never);
    tick(1.2);
    // The stare: from the shutters rolling until the hoist starts, it stands at the glass.
    let east = -Infinity;
    let west = Infinity;
    let top = -Infinity;
    let drift = 0;
    const at = root().position.clone();
    const atHall = H(at);
    tick(3.7, () => {
      const r = reach();
      east = Math.max(east, r.east);
      west = Math.min(west, r.east);
      top = Math.max(top, r.top);
      drift = Math.max(drift, root().position.distanceTo(at));
    });
    assert.ok(Math.abs(atHall.y - 2.2) < 0.05 && atHall.x > 24.3 && atHall.x < 25.5, `on the catwalk (${atHall.x.toFixed(2)}, ${atHall.y.toFixed(2)}, ${atHall.z.toFixed(2)})`);
    // Its snout reaches about 0.4 m past the furthest bone (measured 2026-12-03: bone 25.50, snout 25.88 with the root at 24.97).
    assert.ok(east + 0.4 < 25.46, `its snout never reaches the shutters or the glass (head bone at x ${east.toFixed(2)})`);
    assert.ok(west > 25.57 - 1.1, `right at the glass, about a metre from Josh (reaches x ${west.toFixed(2)})`);
    assert.ok(top > 3.6 && top < 4.95, `its head is in the window (top ${top.toFixed(2)} m)`);
    assert.ok(drift < 0.1, `it stands still (moved ${drift.toFixed(2)} m)`);
    assert.equal(camera.at(-1), true, 'Josh is still held');
    // The hoist, the snap, the vault: down over the rail into the hall, and Josh moves again.
    tick(5);
    assert.equal(camera.at(-1), false, 'controls back');
    assert.ok(root().position.y < 0.1, `down on the hall floor (y ${root().position.y.toFixed(2)})`);
    assert.ok(H(root().position).x < 24.3, `west of the catwalk rail (x ${H(root().position).x.toFixed(2)})`);
  } finally {
    piece.dispose();
    level.dispose();
  }
});

/**
 * Both knockdowns, played with physical interaction on (`physics`) or off. Returns the Stalker's path, each knock and
 * its time, and what the props did.
 */
async function playKnockdowns(physicsOn: boolean) {
  const levelEvents = new EventBus();
  const level = new Level(levelData, { materials: fakeMaterials(), registry, events: levelEvents, scene: new THREE.Scene(), inventory: null, uiText: ui });
  levelEvents.emit('freight:lane_cage' as never, { smashed: true, instant: true } as never);
  levelEvents.emit('freight:hoist' as never, { pose: 'parked', instant: true } as never);
  const world = physicsOn ? await PhysicsWorld.create(createRapierEngine, level.collision) : null;
  const props = world ? new PhysicsProps(world, level) : null;
  const realEvents = new EventBus();
  const stageGroup = new THREE.Group();
  const knocks: Array<{ id: string; t: number }> = [];
  const swings: Array<{ claw: { x: number; y: number; z: number }; t: number; hits: number }> = [];
  let pushers = 0;
  let livePushers = 0;
  let pieceGone = false;
  let clock = 0;
  realEvents.on('freight:rack_knock', (k) => {
    if (k.knocked) knocks.push({ id: k.id, t: clock });
    levelEvents.emit('freight:rack_knock' as never, k as never);
  });
  let loaded!: () => void;
  const ready = new Promise<void>((r) => { loaded = r; });
  const piece = createFreightStorage(async () => {
    const m = await loadStalkerLocal();
    queueMicrotask(loaded);
    return m;
  }).attach({
    id: 'research_wing',
    materials: fakeMaterials(),
    events: realEvents,
    roomGroup: (id) => (id === 'freight_hall' ? stageGroup : null),
    anchor: (id) => level.anchor(id),
    navGraph: () => level.navGraph(),
    colliders: level.playerWorld.colliders,
    setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
  })!;
  await ready;
  if (world && props) {
    const physics: SetPiecePhysics = {
      bodyPusher: (radius, height) => {
        pushers++;
        livePushers++;
        const pusher = new BodyPusher(world, radius, height);
        return { update: (feet, h) => pusher.update(feet, h), destroy: () => { livePushers--; pusher.destroy(); } };
      },
      knock: (from, travel, reach, strength, done, style) => {
        swings.push({ claw: { ...from }, t: clock, hits: props.knock(from, travel, reach, strength, done, style) });
      },
    };
    piece.setPhysics!(physics);
  }
  const cargo = (rack: string): string[] => level.physicsProps().filter((p) => p.id.startsWith(`${rack}_cargo_`)).map((p) => p.id);
  const pos = (id: string): THREE.Vector3 => level.propState(id)!.pos.clone();
  const start = new Map([...cargo('rack_a'), ...cargo('rack_b')].map((id) => [id, pos(id)]));
  const path: Array<{ x: number; z: number }> = [];
  /** The nearest any cargo it charges through came to the Stalker's centre (m, over the floor, below its back). */
  let nearestCargo = Infinity;
  let watched: string[] = [];
  const stalker = (): THREE.Vector3 => stageGroup.children[0]!.position;
  const mezz = S(26.8, 2.2, 11.2);
  const eye = SV(26.8, 3.82, 11.2);
  let levelT = 0;
  const tick = (seconds: number, feet: { x: number; y: number; z: number }, until?: () => boolean): void => {
    const dt = 1 / 30;
    for (let i = 0; i < Math.ceil(seconds / dt); i++) {
      clock += dt;
      piece.update!(dt, feet);
      level.update((levelT += dt), dt, eye, false);
      if (world && props) {
        world.step(dt);
        props.sync(dt);
      }
      const at = stalker();
      path.push({ x: at.x, z: at.z });
      {
        for (const id of watched) {
          const c = pos(id);
          if (c.y < 1.6) nearestCargo = Math.min(nearestCargo, Math.hypot(c.x - at.x, c.z - at.z));
        }
      }
      if (until?.()) return;
    }
  };
  try {
    realEvents.emit('freight:restore', { state: 'power_restored' });
    tick(1.0, mezz);
    realEvents.emit('trigger:freight_release' as never, {} as never);
    tick(10, mezz, () => knocks.length > 0);
    // rack_a's cargo mostly comes to rest on the fallen rack: four pieces of it are laid on the open floor across the
    // Stalker's next run, and a thrown thing lands beyond them, 6 m east, so it charges straight through them.
    tick(1.5, mezz);
    const from = stalker().clone();
    const noise = { x: from.x + 6, y: 0, z: from.z };
    const spilled = cargo('rack_a').slice(0, 4);
    if (props) {
      for (const [i, id] of spilled.entries()) {
        props.place(id, { x: from.x + 1.6 + i * 0.9, y: 0.45, z: from.z + (i % 2 ? 0.25 : -0.25) }, { x: 0, y: 0, z: 0, w: 1 });
      }
      tick(0.3, mezz);
    } else tick(0.3, mezz);
    const before = new Map(spilled.map((id) => [id, pos(id)]));
    watched = spilled;
    realEvents.emit('freight:throwImpact' as never, { id: 'test_throw', material: 'metal', speed: 6, ...noise } as never);
    tick(3.5, mezz);
    watched = [];
    const reachedNoise = Math.hypot(stalker().x - noise.x, stalker().z - noise.z);
    const shoved = spilled.filter((id) => pos(id).distanceTo(before.get(id)!) > 0.3).length;
    // Down the stair: the lamp falls while it searches the throw, which holds it (D3); nothing else falls.
    realEvents.emit('trigger:freight_north_ambush' as never, {} as never);
    tick(16, S(27.4, 1.8, 6.6));
    // Thrown: off its place along the rack (riding the rack over, without physics, keeps it).
    const moved = (rack: string): number => cargo(rack).filter((id) => Math.abs(pos(id).x - start.get(id)!.x) > 0.05).length;
    const movedA = moved('rack_a');
    const movedB = moved('rack_b');
    const liveBeforeRestore = livePushers;
    realEvents.emit('freight:restore', { state: 'grille_open' });
    const liveAfterRestore = livePushers;
    tick(0.5, mezz);
    piece.dispose();
    pieceGone = true;
    const liveAfterDispose = livePushers;
    return { knocks, path, swings, pushers, nearestCargo, shoved, reachedNoise, liveBeforeRestore, liveAfterRestore, liveAfterDispose, movedA, movedB };
  } finally {
    if (!pieceGone) piece.dispose();
    world?.destroy();
    level.dispose();
  }
}

test('with physical interaction the Stalker shoves the spilled cargo out of its body, on the same path and timing as without, and only rack_a ever falls (stalker-weight-and-clearance D7, ep02-freight-sound-and-escape D3)', async () => {
  const on = await playKnockdowns(true);
  const off = await playKnockdowns(false);
  // Off: nothing physical exists, and rack_a still goes over on the blow; rack_b never does.
  assert.deepEqual(off.knocks.map((k) => k.id), ['rack_a']);
  assert.equal(off.movedA + off.movedB, 0, 'with physics off nothing is thrown');
  // On: the same knock at the same moment, on the same path to the step.
  assert.deepEqual(on.knocks, off.knocks, 'the knockdown plays the same');
  assert.equal(on.path.length, off.path.length);
  const drift = Math.max(...on.path.map((p, i) => Math.hypot(p.x - off.path[i]!.x, p.z - off.path[i]!.z)));
  assert.ok(drift < 1e-6, `what it shoves never moves it (drift ${drift})`);
  assert.ok(on.pushers >= 1, 'its body pushes');
  assert.ok(on.reachedNoise < 1.5, `it ran through to the noise (${on.reachedNoise.toFixed(2)} m short)`);
  assert.ok(on.shoved >= 3, `it shoves the spilled cargo in its way (${on.shoved} of 4)`);
  assert.ok(on.nearestCargo > 0.72, `no cargo is left inside its 0.72 m body (nearest centre ${on.nearestCargo.toFixed(2)} m)`);
  assert.equal(on.liveBeforeRestore, 1, 'one pusher while it hunts');
  assert.equal(on.liveAfterRestore, 0, 'a checkpoint restore removes it');
  assert.equal(on.liveAfterDispose, 0, 'and so does disposing the scene');
  assert.equal(off.pushers, 0);
});

test('objectives name each step, and the spine door locks and the inner door jams open at the blackout (ep02-freight-followups D1, D3)', async () => {
  const h = await setupEncounter();
  try {
    const active = (): string[] => ['obj_freight_gate', 'obj_freight_power', 'obj_freight_release', 'obj_freight_escape'].filter((id) => h.tracker.state(id) === 'active');
    assert.deepEqual(active(), ['obj_freight_gate']);
    assert.equal(h.doorStates['D_W2_freight'], undefined, 'the doors are untouched before the blackout');

    const restoreAt = (flags: string[]): void => {
      for (const f of ['freight_blackout', 'freight_hoist_parked', 'freight_grille_open', 'freight_escaped']) delete h.flags[f];
      for (const f of flags) h.flags[f] = true;
      h.events.emit('freight:sync', {});
      h.step(0.1, SV(26.8, 3.82, 11.2));
    };
    restoreAt(['freight_blackout']);
    assert.deepEqual(active(), ['obj_freight_power']);
    assert.equal(h.doorStates['D_W2_freight'], 'locked');
    assert.equal(h.doorStates['D_freight_entry'], 'jammed');
    assert.equal(h.doorPries['D_freight_entry'], 0.8);

    h.doorStates['D_W2_freight'] = 'closed';
    h.doorStates['D_freight_entry'] = 'closed';
    restoreAt(['freight_blackout', 'freight_hoist_parked']);
    assert.deepEqual(active(), ['obj_freight_release']);
    assert.equal(h.doorStates['D_W2_freight'], 'locked');

    h.doorStates['D_W2_freight'] = 'closed';
    h.doorStates['D_freight_entry'] = 'closed';
    restoreAt(['freight_blackout', 'freight_hoist_parked', 'freight_grille_open']);
    assert.deepEqual(active(), ['obj_freight_escape'], 'a restore at cp_freight_open stands at the escape step');
    assert.equal(h.doorStates['D_W2_freight'], 'locked');
    assert.equal(h.doorStates['D_freight_entry'], 'jammed');

  } finally {
    h.dispose();
  }
  const live = await setupEncounter();
  try {
    const active = (): string[] => ['obj_freight_gate', 'obj_freight_power', 'obj_freight_release', 'obj_freight_escape'].filter((id) => live.tracker.state(id) === 'active');
    live.events.emit('freight:state', { state: 'dark_search', silent: false });
    live.step(0.1);
    assert.equal(live.doorStates['D_W2_freight'], 'locked');
    assert.equal(live.doorStates['D_freight_entry'], 'jammed');
    assert.deepEqual(active(), []);
    live.events.emit('freight:backup', {});
    live.step(0.1);
    assert.deepEqual(active(), ['obj_freight_power']);
    live.events.emit('freight:state', { state: 'power_restored', silent: false });
    live.step(0.1);
    assert.deepEqual(active(), ['obj_freight_release']);
    live.events.emit('freight:state', { state: 'grille_open', silent: false });
    live.step(0.1);
    assert.deepEqual(active(), ['obj_freight_escape']);
  } finally {
    live.dispose();
  }
});

test("every echo copy of a freight cue plays from the hall's own walls, inside the hall (ep02-freight-followups D6)", async () => {
  const h = await setupEncounter();
  try {
    h.events.emit('trigger:freight_try_exit' as never, {} as never);
    h.step(0.2);
    const cue = h.sounds.find((s) => s.sound === 'freightGrilleDenied');
    assert.ok(cue?.hall, 'the piece hands the cue the hall it stands in');
    const room = levelData.rooms.find((r) => r.id === 'freight_hall')!;
    const cells = room.layout!.cells;
    const x0 = Math.min(...cells.map(([x]) => x)) * 4 - 2;
    const x1 = Math.max(...cells.map(([x]) => x)) * 4 + 2;
    const z0 = Math.min(...cells.map(([, z]) => z)) * 4 - 2;
    const z1 = Math.max(...cells.map(([, z]) => z)) * 4 + 2;
    const slack = 0.4; // the room group's boxes include wall thickness
    assert.ok(Math.abs(cue.hall.x0 - x0) < slack && Math.abs(cue.hall.x1 - x1) < slack && Math.abs(cue.hall.z0 - z0) < slack && Math.abs(cue.hall.z1 - z1) < slack, `the hall's bounds (${JSON.stringify(cue.hall)}) are the cells' (${x0}-${x1}, ${z0}-${z1})`);
    let copies = 0;
    for (let x = x0 + 1; x < x1; x += 3) {
      for (let z = z0 + 1; z < z1; z += 3) {
        for (const p of freightCuePlays({ sound: 'stalkerRoar', at: { x, y: 1.2, z }, echo: true, hall: cue.hall })) {
          if (!p.delay) continue;
          copies++;
          assert.ok(p.at!.x > x0 && p.at!.x < x1 && p.at!.z > z0 && p.at!.z < z1, `an echo copy of a cue at (${x}, ${z}) lies in the hall: (${p.at!.x}, ${p.at!.z})`);
        }
      }
    }
    assert.ok(copies > 50);
    assert.equal(freightCuePlays({ sound: 'powerDown', echo: true, hall: cue.hall }).length, 1, 'a station-wide sound has no echo copies');
  } finally {
    h.dispose();
  }
});

test("the Stalker is heard in and near its hall, and not across the wing (ep02-ending-and-credits)", () => {
  const box = (id: string) => {
    const cells = levelData.rooms.find((r) => r.id === id)!.layout!.cells;
    return { x0: Math.min(...cells.map(([x]) => x)) * 4 - 2, x1: Math.max(...cells.map(([x]) => x)) * 4 + 2, z0: Math.min(...cells.map(([, z]) => z)) * 4 - 2, z1: Math.max(...cells.map(([, z]) => z)) * 4 + 2 };
  };
  const hall = box('freight_hall');
  const vestibule = box('freight_exit_vestibule');
  const at = { x: (hall.x0 + hall.x1) / 2, y: 0, z: (hall.z0 + hall.z1) / 2 };
  const step = (listener: { x: number; y: number; z: number }) => freightCuePlays({ sound: 'stalkerStepProwlConcrete', at, gain: 3, echo: true, hall, listener });
  const loudness = (listener: { x: number; y: number; z: number }) => step(listener).reduce((sum, p) => sum + p.gain, 0);
  const full = loudness(at);
  const direct = step(at)[0]!.gain;
  // A step in the hall is one clean play: no echo copies, unoccluded, with no cutoff (ep02-stalker-sharp-steps D3).
  assert.equal(freightCuePlays({ sound: 'stalkerStepBoundConcrete', at, gain: 3, echo: true, hall, listener: at }).length, 1, 'a run step too');
  assert.equal(freightCuePlays({ sound: 'stalkerDistractRoar', at, gain: 3, echo: true, hall, listener: at }).length, 3, 'a roar in the hall still has its echoes');
  // Josh in the exit vestibule, looking back through the grille, hears it at full strength, but as any sound beyond the
  // hall: through its walls and with no echo off them (ep02-breach-hide-polish D6). The grille is no wall.
  const fromVestibule = step({ x: (vestibule.x0 + vestibule.x1) / 2, y: 1.6, z: (vestibule.z0 + vestibule.z1) / 2 });
  assert.equal(fromVestibule.length, 1, 'from the exit vestibule: no echo copies');
  assert.equal(fromVestibule[0]!.gain, 3);
  assert.equal(fromVestibule[0]!.occlude, true, 'occluded by the walls between');
  assert.equal(step(at)[0]!.occlude, undefined, 'in the hall it fills the hall, unoccluded as the cue asks');
  // Josh in W6 or W7 while Heins talks: through the walls with no echo, or not at all.
  for (const id of ['W6', 'W7']) {
    const cells = (json(`../../../data/episodes/ep02/levels/research_wing/rooms/${id}.json`) as { layout: { cells: Array<[number, number]> } }).layout.cells;
    const r = { x0: Math.min(...cells.map(([x]) => x)) * 4 - 2, x1: Math.max(...cells.map(([x]) => x)) * 4 + 2, z0: Math.min(...cells.map(([, z]) => z)) * 4 - 2, z1: Math.max(...cells.map(([, z]) => z)) * 4 + 2 };
    const plays = step({ x: (r.x0 + r.x1) / 2, y: 1.6, z: (r.z0 + r.z1) / 2 });
    assert.ok(plays.length <= 1 && plays.every((p) => p.occlude === true), `from ${id}: ${JSON.stringify(plays)}`);
  }
  // Jay on the R16a platform at the end of the episode, about 20 m off: nothing.
  // It fades on the way, never jumps.
  let last = full;
  for (let d = 0; d <= STALKER_HEARD_FAR + 2; d += 0.5) {
    const now = loudness({ x: hall.x1 + d, y: 1.6, z: at.z });
    // Stepping out of the hall drops its echoes; beyond that it fades, never jumps.
    assert.ok(now <= last + 1e-9 && (d === 0.5 || last - now < full * 0.12), `${d} m out: ${now.toFixed(3)}`);
    if (d > 0) assert.ok(now <= direct + 1e-9, 'outside, only the sound itself');
    last = now;
  }
  assert.equal(outsideHall({ x: hall.x1 + 3, y: 0, z: hall.z1 + 4 }, hall), 5);
  // Not the Stalker, or no listener given: unchanged.
  assert.equal(freightCuePlays({ sound: 'freightGrilleRaise', at, echo: true, hall, listener: { x: 81.7, y: 1.1, z: 37.7 } }).length, 3);
  assert.equal(freightCuePlays({ sound: 'stalkerStepProwlConcrete', at, gain: 3, echo: true, hall }).length, 1);
  assert.equal(freightCuePlays({ sound: 'stalkerDistractRoar', at, gain: 3, echo: true, hall }).length, 3);
});

/** The real Stalker in the freight rooms, with the level's grille and doors following the scene (ep02-freight-followups). */
async function realHunt(seen?: (centre: { x: number; y: number; z: number }, radius: number) => boolean) {
  const levelEvents = new EventBus();
  const level = new Level(levelData, { materials: fakeMaterials(), registry, events: levelEvents, scene: new THREE.Scene(), inventory: null, uiText: ui });
  levelEvents.emit('freight:lane_cage' as never, { smashed: true, instant: true } as never);
  levelEvents.emit('freight:hoist' as never, { pose: 'parked', instant: true } as never);
  const events = new EventBus();
  const sounds: FreightSoundCue[] = [];
  const slams: number[] = [];
  const poses: boolean[] = [];
  let caught = 0;
  let clock = 0;
  events.on('freight:sound', (s) => sounds.push(s));
  events.on('freight:caught', () => { caught++; });
  events.on('freight:stalker_pose', (p) => poses.push(p.active));
  events.on('freight:grille_slam' as never, (() => slams.push(clock)) as never);
  for (const e of ['freight:grille', 'freight:grille_slam', 'freight:rack_knock'] as const) events.on(e as never, ((p: unknown) => levelEvents.emit(e as never, p as never)) as never);
  const stageGroup = new THREE.Group();
  let loaded!: () => void;
  const ready = new Promise<void>((r) => { loaded = r; });
  const piece = createFreightStorage(async () => {
    const m = await loadStalkerLocal();
    queueMicrotask(loaded);
    return m;
  }).attach({
    id: 'research_wing',
    materials: fakeMaterials(),
    events,
    roomGroup: (id) => (id === 'freight_hall' ? stageGroup : null),
    anchor: (id) => level.anchor(id),
    navGraph: () => level.navGraph(),
    colliders: level.playerWorld.colliders,
    setPropTransform: (id, pos, yaw) => level.setPropTransform(id, pos, yaw),
    ...(seen ? { seen } : {}),
  })!;
  await ready;
  const body = () => stageGroup.children[0]!;
  let levelT = 0;
  const tick = (seconds: number, feet: { x: number; y: number; z: number } | undefined, each?: () => boolean | void) => {
    const dt = 1 / 30;
    for (let i = 0; i < Math.ceil(seconds / dt); i++) {
      clock += dt;
      level.update((levelT += dt), dt, new THREE.Vector3(feet?.x ?? 74, 1.62, feet?.z ?? 64), false);
      piece.update!(dt, feet);
      if (each?.()) return;
    }
  };
  /** The least distance (m, over the floor) from a point to a level collider at body height. */
  const clearance = (p: { x: number; z: number }): number => {
    let least = Infinity;
    for (const c of level.playerWorld.colliders.query(p.x - 2, p.z - 2, p.x + 2, p.z + 2, [])) {
      if (c.min[1] > 1.85 || c.max[1] < 0.15) continue;
      least = Math.min(least, Math.hypot(Math.max(c.min[0] - p.x, 0, p.x - c.max[0]), Math.max(c.min[2] - p.z, 0, p.z - c.max[2])));
    }
    return least;
  };
  return {
    level, events, sounds, slams, poses, body, tick, clearance, caught: () => caught, now: () => clock,
    piece, bodies: () => stageGroup.children.length,
    dispose() {
      piece.dispose();
      level.dispose();
    },
  };
}

test('the escape: the Stalker charges the closing grille, slams its bars once, turns back, and rests once out of sight (ep02-freight-followups D8, ep02-breach-hide-polish D6)', async () => {
  let watching = true;
  const h = await realHunt(() => watching);
  try {
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.tick(3, S(14, 0, 4));
    h.events.emit('trigger:freight_exit' as never, {} as never);
    const vestibule = { x: 71.5, y: 0, z: 64 };
    let hiddenOnce = false;
    h.tick(16, vestibule, () => {
      if (!h.body().visible) hiddenOnce = true;
      return h.slams.length > 0;
    });
    assert.equal(hiddenOnce, false, 'never hidden or put to sleep');
    assert.equal(h.slams.length, 1, 'it slams the bars');
    const at = h.body().position;
    assert.ok(at.x > 63.5 && at.x < 66.9 && Math.abs(at.z - 64) < 1.6, `at the grille's hall face (at ${at.x.toFixed(2)}, ${at.z.toFixed(2)})`);
    assert.ok(h.sounds.some((s) => s.sound === 'freightBars'), 'a heavy metal impact');
    h.tick(0.5, vestibule);
    assert.ok(h.sounds.some((s) => s.sound === 'stalkerAlertShriek'), 'and its shriek');
    h.poses.length = 0;
    h.tick(8, vestibule);
    assert.equal(h.slams.length, 1, 'once');
    assert.ok(h.body().visible && h.poses.length > 0 && h.poses.every(Boolean), 'watched, still out in the hall, breathing');
    assert.ok(h.body().position.x < 67, 'on its side of the bars');
    assert.equal(h.caught(), 0, 'it cannot reach him past the grille');
    // Josh turns away: it is put to rest, silent, for the rest of his act.
    watching = false;
    h.tick(0.2, vestibule);
    assert.equal(h.body().visible, false, 'at rest once out of sight');
    assert.equal(h.poses.at(-1), false, 'its breath and purr stop');
    const heard = h.sounds.length;
    watching = true;
    h.tick(10, { x: 74, y: 0, z: 64 });
    assert.equal(h.sounds.length, heard, 'nothing more of it is heard');
    assert.equal(h.body().visible, false, 'and it is not seen again');
    // A load at the service corridor's checkpoint or later finds it at rest too.
    h.events.emit('freight:restore', { state: 'escaped' });
    h.tick(3, vestibule);
    assert.equal(h.body().visible, false);
    assert.equal(h.poses.at(-1), false);
    assert.equal(h.sounds.length, heard);
  } finally {
    h.dispose();
  }
});

test('the Stalker hunts into the freight corridor through the jammed inner door, its body clear of the frame, and catches him there (ep02-freight-followups D10)', async () => {
  const h = await realHunt();
  try {
    h.level.setDoor('D_freight_entry', 'jammed');
    h.level.pryDoor('D_freight_entry', 0.8, 0);
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.tick(2, S(14, 0, 4));
    const hiding = { x: 75.2, y: 0, z: 72 };
    h.events.emit('player:footstep' as never, { ...hiding, sprint: true } as never);
    let inCorridor = false;
    let tightest = Infinity;
    h.tick(14, hiding, () => {
      const p = h.body().position;
      tightest = Math.min(tightest, h.clearance(p));
      if (p.x > 71) inCorridor = true;
      return h.caught() > 0;
    });
    assert.ok(inCorridor, 'it comes through the inner door into the corridor');
    assert.ok(tightest >= 0.72 - 0.05, `its 0.72 m body keeps clear of the frame (${tightest.toFixed(2)} m)`);
    assert.equal(h.caught(), 1, 'and catches him in the corridor');
  } finally {
    h.dispose();
  }
});

test('walking back into the freight corridor during the hunt restores nothing, so the Stalker is never moved home (ep02-freight-followups D10)', async () => {
  const h = await setupEncounter();
  try {
    const restores: string[] = [];
    h.events.on('freight:restore', ({ state }) => restores.push(state));
    h.flags['freight_blackout'] = true;
    h.flags['freight_hoist_parked'] = true;
    h.events.emit('freight:sync', {});
    h.step(0.1, SV(26.8, 3.82, 11.2));
    assert.deepEqual(restores, ['power_restored'], 'a load restores the hunt');
    h.step(0.2, SV(10, 1.62, 12));
    h.step(0.2, SV(-4.0, 1.62, 4.0));
    h.events.emit('room:entered', { id: 'freight_entry_hall', name: 'Freight Corridor' } as never);
    h.step(0.2, SV(-4.0, 1.62, 4.0));
    assert.deepEqual(restores, ['power_restored'], 'walking into the corridor does not');
  } finally {
    h.dispose();
  }
});

test("the seen test: a lit Stalker behind the closed grille is seen from the vestibule; the level's view holds no camera before the first frame (ep02-freight-followups D9)", async () => {
  const h = await setupEncounter();
  try {
    assert.equal(h.level.playerView(), null, 'no camera yet: a load places freely');
    h.events.emit('freight:grille', { open: false, instant: true });
    const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 200);
    camera.position.set(72, 1.62, 64);
    camera.lookAt(60, 1.4, 64);
    camera.updateMatrixWorld();
    h.level.update(1, 1 / 30, camera.position, false, camera);
    const at = { x: 65.4, y: 1.1, z: 64 };
    assert.equal(h.level.seenByPlayer(at, 1.25), true, 'close behind the bars, in view');
    camera.lookAt(80, 1.4, 64);
    camera.updateMatrixWorld();
    assert.equal(h.level.seenByPlayer(at, 1.25), false, 'not with his back to it');
    camera.lookAt(60, 1.4, 64);
    camera.updateMatrixWorld();
    assert.equal(h.level.seenByPlayer({ x: 63.6, y: 1.1, z: 71.1 }, 1.25), false, 'nor round the corner on the flank');
  } finally {
    h.dispose();
  }
});

// openspec ep02-freight-sound-and-escape tasks 5.1-5.3 and 6.3 (D3): the hunt by sound in the real hall.
const MEZZ_FEET = S(26.8, 2.2, 11.2);
const STAIR_FEET = S(27.4, 1.8, 6.6);
const THROW_AT = S(16.5, 0.2, 11.2);

test('a lure the Stalker is searching survives the stair lamp: it stays on the throw, and Josh says nothing about the crash', async () => {
  const h = await realHunt();
  const lines: number[] = [];
  h.events.on('freight:stair_lunge_done', () => lines.push(h.now()));
  try {
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.tick(1, MEZZ_FEET);
    h.events.emit('freight:throwImpact', { id: 'freight_throw_can_a', material: 'metal', ...THROW_AT, speed: 10 });
    // It runs to the can (about 14 m) and searches it for 10 s.
    h.tick(6, MEZZ_FEET);
    h.events.emit('trigger:freight_north_ambush' as never, {} as never);
    let farthest = 0;
    h.tick(6, STAIR_FEET, () => {
      const p = h.body().position;
      farthest = Math.max(farthest, Math.hypot(p.x - THROW_AT.x, p.z - THROW_AT.z));
    });
    assert.ok(h.sounds.some((s) => s.sound === 'freightLampCrash'), 'the lamp crashed');
    assert.ok(farthest < 3.4, `it kept searching the throw (${farthest.toFixed(2)} m from it at most)`);
    h.tick(20, MEZZ_FEET);
    assert.deepEqual(lines, [], 'no "It went for the noise" for a crash it never went for');
    assert.equal(h.caught(), 0);
  } finally {
    h.dispose();
  }
});

test('nothing shelters Josh on the floor: a crouched step by dispatch goes unheard, a walking one is heard, and a sprint for the gate is chased', async () => {
  const h = await realHunt();
  const shrieks = (): number => h.sounds.filter((s) => s.sound === 'stalkerAlertShriek').length;
  try {
    // 5.9 m from the grille target, inside a walk's 7.5 m.
    const near = S(8.5, 0, 12);
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.sounds.length = 0;
    h.events.emit('player:footstep' as never, { ...near, sprint: false, crouch: true } as never);
    h.tick(1, MEZZ_FEET);
    assert.equal(shrieks(), 0, 'a crouched step is not heard');
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.sounds.length = 0;
    h.events.emit('player:footstep' as never, { ...near, sprint: false } as never);
    h.tick(1, MEZZ_FEET);
    assert.equal(shrieks(), 1, 'the same step walking is');

    // The old campaign route: off the stair and flat out down the centre aisle for the gate (5 m/s, a step each 0.3 s).
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.tick(0.5, MEZZ_FEET);
    h.sounds.length = 0;
    const from = 23;
    const to = 1.5;
    const run = (from - to) / 5;
    let nearest = Infinity;
    for (let t = 0; t < run && h.caught() === 0; t += 0.3) {
      const f = S(from + ((to - from) * t) / run, 0, 11.2);
      h.events.emit('player:footstep' as never, { ...f, sprint: true } as never);
      h.tick(0.3, f, () => {
        const p = h.body().position;
        nearest = Math.min(nearest, Math.hypot(p.x - f.x, p.z - f.z));
        return h.caught() > 0;
      });
    }
    assert.ok(shrieks() >= 1, 'his running steps are heard');
    assert.ok(h.caught() > 0 || nearest < 2.5, `it comes for him (nearest ${nearest.toFixed(2)} m, ${h.caught()} catches)`);
  } finally {
    h.dispose();
  }
});

test('a retry restores a fair hunt: repeated catches, a load during a lure, the stair lamp once per attempt, and an escaped save at rest', async () => {
  const h = await realHunt();
  const falls: number[] = [];
  const lines: number[] = [];
  h.events.on('freight:hopper_lamp', (l) => { if (l.fall) falls.push(h.now()); });
  h.events.on('freight:stair_lunge_done', () => lines.push(h.now()));
  const grille = h.level.anchor('freight_grille_target')?.pos ?? { x: 65.4, y: 0, z: 64 };
  try {
    // Caught, retried from the open checkpoint, caught again: one Stalker, one catch each time.
    for (let attempt = 1; attempt <= 2; attempt++) {
      h.events.emit('freight:restore', { state: 'grille_open' });
      h.tick(0.5, MEZZ_FEET);
      assert.equal(h.bodies(), 1, 'one Stalker');
      const before = h.caught();
      const near = S(3.1, 0, 12.0);
      h.events.emit('player:footstep' as never, { ...near, sprint: true } as never);
      h.tick(4, near, () => h.caught() > before);
      assert.equal(h.caught(), before + 1, `caught on attempt ${attempt}`);
      h.tick(2, near);
      assert.equal(h.caught(), before + 1, 'once');
    }

    // A load while a throw is drawing it, before even its roar: the old lure is gone, and it searches dispatch.
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.tick(0.5, MEZZ_FEET);
    h.events.emit('freight:throwImpact', { id: 'freight_throw_can_a', material: 'metal', ...THROW_AT, speed: 10 });
    h.tick(0.1, MEZZ_FEET);
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.sounds.length = 0;
    let farthest = 0;
    h.tick(4, MEZZ_FEET, () => {
      const p = h.body().position;
      farthest = Math.max(farthest, Math.hypot(p.x - grille.x, p.z - grille.z));
    });
    assert.ok(!h.sounds.some((s) => s.sound === 'stalkerDistractRoar'), "the old throw's roar never comes");
    assert.ok(!h.sounds.some((s) => s.sound === 'stalkerAlertShriek' || s.sound === 'stalkerCatchRoar'), 'no stale reaction');
    assert.ok(farthest < 3.4, `it searches round dispatch, not the old throw (${farthest.toFixed(2)} m out)`);
    assert.equal(h.bodies(), 1);

    // The stair lamp falls once per attempt; a load after its crash forgets it, and Josh never comments on it.
    h.events.emit('trigger:freight_north_ambush' as never, {} as never);
    h.events.emit('trigger:freight_north_ambush' as never, {} as never);
    h.tick(1.5, MEZZ_FEET);
    assert.equal(falls.length, 1, 'once on this attempt');
    assert.ok(h.sounds.some((s) => s.sound === 'freightLampCrash'));
    h.events.emit('freight:restore', { state: 'grille_open' });
    h.tick(25, MEZZ_FEET);
    assert.deepEqual(lines, [], 'no line from an attempt the load ended');
    h.events.emit('trigger:freight_north_ambush' as never, {} as never);
    h.tick(1.5, MEZZ_FEET);
    assert.equal(falls.length, 2, 'and the new attempt has its own fall');

    // An escaped save: at rest, deaf to throws and steps, silent and unseen.
    h.events.emit('freight:restore', { state: 'escaped' });
    h.tick(0.5, { x: 74, y: 0, z: 64 });
    h.sounds.length = 0;
    h.events.emit('freight:throwImpact', { id: 'freight_throw_can_a', material: 'metal', ...THROW_AT, speed: 10 });
    h.events.emit('player:footstep' as never, { x: 66, y: 0, z: 64, sprint: true } as never);
    h.tick(3, { x: 74, y: 0, z: 64 });
    assert.ok(!h.sounds.some((s) => s.sound.startsWith('stalker')), 'nothing of it is heard');
    assert.equal(h.body().visible, false);
    assert.equal(h.bodies(), 1);
  } finally {
    h.dispose();
  }
});

test('a rack charge that cannot land leaves rack_a standing and the aisle before it open, and the hunt goes on', async () => {
  const h = await realHunt();
  const knocks: string[] = [];
  h.events.on('freight:rack_knock', (k) => { if (k.knocked) knocks.push(k.id); });
  const solidAt = (x: number, z: number): boolean => {
    const p = S(x, 0, z);
    return h.level.playerWorld.colliders.query(p.x - 0.01, p.z - 0.01, p.x + 0.01, p.z + 0.01, []).some((b) => b.max[1] > 0.3 && b.min[1] < 1.5);
  };
  try {
    h.events.emit('freight:restore', { state: 'power_restored' });
    h.tick(1, MEZZ_FEET);
    // Held where it is (a kill owns the body) as the grille opens: the charge cannot start, so it is a miss.
    const attacker = h.piece.killAttackers!()[0]!.get()!;
    attacker.body.beginKill();
    h.events.emit('trigger:freight_release' as never, {} as never);
    h.tick(3, MEZZ_FEET);
    attacker.body.endKill();
    const from = { ...h.body().position };
    let moved = 0;
    h.tick(6, MEZZ_FEET, () => {
      const p = h.body().position;
      moved = Math.max(moved, Math.hypot(p.x - from.x, p.z - from.z));
    });
    assert.deepEqual(knocks, [], 'no blow, no fall');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightRackCollapse'), 'no collapse');
    assert.ok(solidAt(9.8, 15.0), 'rack_a stands');
    // It hinges north (hall -z): fallen, it would lie across here.
    assert.ok(!solidAt(9.8, 13.2), 'the aisle it would fall across is open');
    assert.ok(moved > 0.5, `and the hunt goes on (moved ${moved.toFixed(2)} m)`);
    assert.equal(h.caught(), 0);
  } finally {
    h.dispose();
  }
});
