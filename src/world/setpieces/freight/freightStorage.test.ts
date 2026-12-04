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
import { createFreightStorage, freightImpactCues, type FreightCameraDirective, type FreightSoundCue } from '../freightStorage.ts';
import { FreightThrows } from './freightThrows.ts';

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
    steelDark: s(0x465058), cleanWall: s(0xb8b6ac), cleanSlate: s(0x62707a), cleanTeal: s(0x3b787c), sterileWhite: s(0xffffff), deconFloor: s(0xc3ccd2), bloom: s(0xc8c8c8),
    glass: new THREE.MeshPhysicalMaterial({ transparent: true }),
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
  /** NPC commands the sequences gave (spawn, kill, despawn), and the live kills held until the test plays them. */
  const npcCalls: Array<{ action: string; step: Record<string, unknown> }> = [];
  const kills: Array<{ step: Record<string, unknown>; resolve: () => void }> = [];
  let interlockDenials = 0;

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
    checkpoint: (id) => checkpoints.push(id),
    warn: () => undefined,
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
    step,
    dispose() {
      throws.dispose();
      tracker.dispose();
      sequences.dispose();
      level.dispose();
    },
  };
}

test('full 4-act flow: PA denial -> ankle-drag kill up the chute -> essential power and the cabin reveal -> grille release -> the stair lamp falls (no Stalker, no knockdowns) -> calm exit', async () => {
  const h = await setupEncounter();
  try {
    assert.equal(h.tracker.state('obj_freight_exit_try'), 'active');
    const exitTryEye = SV(2.2, 1.62, 12.0);
    const boothEye = SV(26.8, 3.82, 11.2);
    const colliders = h.level.playerWorld.colliders as CollisionWorld;
    const grilleBlocked = (): boolean => colliders.raycast(68 - 2.2, 1.0, 76 - 12.0, 2.0, 0, 0, 2.0) !== null;

    // Act 1 (design 11): the locked grille, the PA denial, then Neil Ashby's ankle drag, a Stalker kill, then blackout.
    h.sounds.length = 0;
    h.events.emit('trigger:freight_try_exit' as never, {} as never);
    h.step(0.2, exitTryEye);
    assert.ok(h.spokenLines.includes('pa_freight_denied'), 'Station PA denial line fired');
    // A crash in the hall comes first, a couple of seconds into the denial; only then the bars and the turn to Neil.
    assert.ok(!h.npcCalls.some((c) => c.action === 'spawn' && c.step['npc'] === 'freight_sci_a'), 'no scene yet: Josh still has control');
    assert.notEqual(h.cameraEvents.at(-1), true, 'the camera has not been taken yet');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightCageSmash'), 'the crash has not happened yet');
    h.step(2.6, exitTryEye);
    assert.ok(h.sounds.some((s) => s.sound === 'freightCageSmash'), 'a loud crash gets his attention');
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
    assert.ok(h.sounds.some((s) => s.sound === 'stalkerDistractRoar'), 'it roars at the grab');
    assert.ok(h.hopperLamp.some((l) => l.lamp === 'north' && (l.kick ?? 0) > 0), 'the slam knocks the north lamp swinging north, toward the hopper');
    assert.ok(h.sounds.some((s) => s.sound === 'powerDown'), 'the whole hall shuts down with the station power-down');
    assert.ok(h.npcCalls.some((c) => c.action === 'despawn' && c.step['npc'] === 'freight_sci_a'), 'he is gone as the lights go');
    assert.equal(h.cameraEvents.at(-1), false, 'Josh has his controls back at once');
    assert.equal(h.powerEvents.at(-1), false, 'lights killed to backup power at the grab');

    // The drag to the hopper and up the chute is only heard, in the dark, under the PA's report (its own chime, then the line);
    // the backup lamps flicker on only after it, and then hold.
    h.step(3, exitTryEye);
    assert.ok(h.spokenLines.includes('pa_freight_power_down'), 'the Station PA reports the power failure');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightBackupOn'), 'the backup relay waits for the PA to finish');
    assert.ok(!h.backupLamp.includes('flicker'), 'the lamps are still dark while the PA talks');
    h.step(5, exitTryEye);
    assert.ok(!h.backupLamp.includes('flicker'), 'still dark while the PA talks');
    h.step(2.6, exitTryEye);
    assert.ok(h.backupLamp.includes('flicker'), 'the backup lamps flicker on after the PA');
    assert.notEqual(h.backupLamp.at(-1), 'steady', 'they are still flickering a moment after');
    h.step(2, exitTryEye);
    assert.equal(h.backupLamp.at(-1), 'steady', 'and then hold');
    assert.ok(h.sounds.some((s) => s.sound === 'freightBackupOn'), 'the backup relay clunks the hanging lamps on');
    assert.ok(h.spokenLines.includes('pa_freight_power_down'), 'the Station PA reports the power failure');
    assert.ok(h.sounds.filter((s) => s.sound === 'freightBodyDrag').length >= 3, 'the drag scrapes away in the dark');
    assert.ok(h.sounds.some((s) => s.sound === 'freightHopperScrape'), 'Hopper chute scrape SFX played');
    assert.ok(h.sounds.filter((s) => s.sound === 'stalkerBodyCrunch').length >= 3, 'bone crunches at the yank, the hopper and the chute');
    assert.equal(h.laneCageEvents.at(-1), true, 'Lane 2 rolling cage smashed open');
    assert.equal(h.bloodEvents.at(-1), true, '288 photographic blood decals revealed');
    assert.equal(h.powerEvents.at(-1), false, 'lights killed to backup power');
    assert.equal(h.ambienceEvents.at(-1), 'freight_dark', 'dark tension horror music engaged');
    assert.ok(h.checkpoints.includes('cp_freight_dark'), 'dark checkpoint saved');

    // Act 3: Early release stays locked; 01 RESTORE POWER plays the cabin reveal (design 16), then the hoist runs.
    h.events.emit('trigger:freight_release' as never, {} as never);
    h.step(0.1, boothEye);
    assert.equal(h.interlockDenials(), 1);
    assert.equal(grilleBlocked(), true);
    assert.equal(h.shutterEvents.at(-1)?.open, false, 'the cabin shutters are down through the dark');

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
    const roar = h.sounds.findIndex((s) => s.sound === 'stalkerDistractRoar');
    assert.ok(roar > clunk, 'a distant roar answers the breaker noise');
    assert.deepEqual(h.powerPayloads.at(-1), { on: false }, 'station stays on backup; the fan does not turn on');
    assert.deepEqual(h.fanLight.at(-1), { pattern: 'steady', power: 0 }, 'fan light stays off');
    assert.equal(h.catwalkSpots.filter((s) => s.pattern === 'flicker' && s.power === 1).length, 3, 'all 3 catwalk edge spots flicker on');
    assert.ok(h.sounds.findIndex((s) => s.sound === 'freightShutterRoll') > roar, 'then the shutters roll up');
    assert.deepEqual(h.shutterEvents.at(-1), { open: true });
    h.step(1.2, boothEye);
    assert.ok(h.sounds.some((s) => s.sound === 'freightRevealHit'), 'one hit as its face clears the shutters');
    assert.equal(h.catwalkSpots.slice(-3).every((s) => s.pattern === 'steady' && s.power === 1), true, 'all 3 catwalk edge spots steady');
    const afterHit = flow();
    h.step(2.4, boothEye);
    assert.equal(h.hoistPoses.length, 0, 'the stare: the hoist has not started');
    assert.ok(
      h.sounds.slice(afterHit).every((s) => s.sound !== 'freightRevealHit' && s.sound !== 'freightJumpScareStinger'),
      'no more hits under the stare',
    );
    h.step(0.6, boothEye);
    assert.deepEqual(h.hoistPoses, ['reveal_sweep'], 'then the hoist motor starts across the hall');
    assert.ok(h.sounds.some((s) => s.sound === 'winchClunk'));
    assert.equal(h.cameraEvents.at(-1), true, 'still held as its head snaps to the hoist');
    h.step(1.2, boothEye);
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
    const pa = h.spokenLines.indexOf('pa_freight_partial');
    const josh = h.spokenLines.indexOf('freight_josh_unseen_01');
    assert.ok(pa >= 0 && josh > pa, 'the PA reports partial capacity, then Josh: "...It didn\'t see me."');
    assert.equal(h.flags['freight_hoist_parked'], true);
    assert.notEqual(h.controls.at(-1)?.hoist, 'parked', 'the hoist is still sweeping');
    h.step(4.0, boothEye);
    assert.equal(h.hoistPoses.at(-1), 'parked', 'the hoist parks when its sweep is done');
    assert.equal(h.controls.at(-1)?.hoist, 'parked', 'and the grille interlock clears');
    assert.ok(!h.npcCalls.some((c) => c.step['npc'] === 'freight_sci_b'), 'nobody else dies');

    // 02 RELEASE GRILLE -> opens the grille. Racks fall only when the Stalker hits them (design 14); this harness has no
    // Stalker model, so nothing falls (the real-Stalker test below covers the knockdowns).
    h.sounds.length = 0;
    h.rackKnocks.length = 0;
    h.events.emit('trigger:freight_release' as never, {} as never);
    h.step(2.0, boothEye);
    assert.ok(h.sounds.some((s) => s.sound === 'freightGrilleRaise'));
    assert.ok(!h.rackKnocks.some((r) => r.knocked), 'no rack falls while the Stalker is away from it');
    assert.ok(!h.sounds.some((s) => s.sound === 'freightRackCollapse'), 'no collapse without the Stalker');
    assert.equal(grilleBlocked(), false, 'open grille collider is passable');
    assert.ok(h.checkpoints.includes('cp_freight_open'));
    assert.equal(h.powerEvents.at(-1), false, 'the hall stays dark through Act 4');

    // Down the north stair (design 16): the stair lamp's chain snaps and it crashes to the floor; with no Stalker to
    // charge, rack_b stays up, and Josh still says his line.
    h.sounds.length = 0;
    h.rackKnocks.length = 0;
    const stairEye = SV(27.4, 3.4, 6.8);
    h.events.emit('trigger:freight_north_ambush' as never, {} as never);
    h.events.emit('trigger:freight_north_ambush' as never, {} as never); // duplicate ignored
    h.step(0.2, stairEye);
    assert.deepEqual(h.hopperLamp.filter((l) => l.fall), [{ lamp: 'stair_n', fall: true }], 'the stair lamp falls, once');
    assert.ok(h.sounds.some((s) => s.sound === 'freightLampChainSnap'), 'its chain snaps');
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
    assert.ok(h.spokenLines.includes('freight_josh_noise_01'), 'Josh: "It went for the noise."');

    // Act 4: Exiting past the gate completes the objective once and rolls the gate shut behind Josh.
    h.sounds.length = 0;
    h.events.emit('trigger:freight_exit' as never, {} as never);
    h.step(0.1, SV(-1.5, 1.62, 12.0));
    assert.deepEqual(h.grilles.at(-1), { open: false }, 'gate starts rolling shut behind Josh');
    assert.equal(h.controls.at(-1)?.grille, 'locked');
    assert.ok(h.sounds.some((s) => s.sound === 'freightGrilleRaise'), 'motor sound plays as the gate lowers');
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
    assert.deepEqual(h.shutterEvents.at(-1), { open: false, instant: true }, 'the cabin shutters are down');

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
    assert.deepEqual(h.fanLight.at(-1), { pattern: 'steady', power: 0 }, 'fan light stays off on restore');
    assert.equal(h.catwalkSpots.slice(-3).every((s) => s.pattern === 'steady' && s.power === 1), true, 'catwalk spots restored steady');
    assert.equal(grilleBlocked(), false);
    assert.deepEqual(h.shutterEvents.at(-1), { open: true, instant: true }, 'the cabin shutters are up');
    assert.equal(h.kills.length, 0, 'no kill replays on a restore');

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

test('a hard charging hit plays a loud metal impact and throws sparks at the contact point (design 15)', () => {
  const rack = freightImpactCues({ point: { x: 9.8, y: 0, z: 13.9 }, normal: { x: 0, y: 0, z: -1 }, speed: 4.5, surface: 'metal' });
  assert.equal(rack.sound.sound, 'stalkerHitMetalRack');
  assert.ok((rack.sound.gain ?? 0) >= 3.0, 'loud');
  assert.equal(rack.sound.echo, true, 'echoes off the hall');
  assert.ok(rack.sparks && rack.sparks.strong, 'sparks fly');
  assert.equal(rack.sparks!.x, 9.8);
  assert.equal(rack.sparks!.z, 13.9);
  assert.ok(rack.sparks!.y >= 0.6 && rack.sparks!.y <= 2.2, 'sparks at body height, not in the floor');
  const wall = freightImpactCues({ point: { x: 0.5, y: 1.1, z: 6 }, normal: { x: 1, y: 0, z: 0 }, speed: 3, surface: 'default' });
  assert.ok(wall.sparks, 'walls spark too');
  assert.equal(wall.sparks!.y, 1.1);
  const rubber = freightImpactCues({ point: { x: 4, y: 0.5, z: 4 }, normal: { x: 1, y: 0, z: 0 }, speed: 3, surface: 'rubber' });
  assert.equal(rubber.sparks, null, 'rubber does not spark');
});

test('rack knockdowns are the Stalker charging into each rack: it falls on the impact, the stinger with it (design 14)', async () => {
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
  });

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
    assert.equal(stingers.length, 0, 'no stinger for Knockdown #1');
    tick(4, mezz);

    // Knockdown #2 (design 16): going down the north stair, the stair lamp crashes to the floor; the Stalker lunges out
    // of the dark onto the crash (the stinger), finds nothing, and bolts into rack_b, which falls.
    const stairFeet = S(27.4, 1.8, 6.6);
    const triggered = clock;
    realEvents.emit('trigger:freight_north_ambush' as never, {} as never);
    realEvents.emit('trigger:freight_north_ambush' as never, {} as never); // fires once per run
    assert.equal(stingers.length, 0, 'entering the trigger alone plays no stinger');
    let lungeAt: { x: number; z: number } | null = null;
    tick(2.0, stairFeet, () => {
      if (stingers.length === 0) return false;
      lungeAt = H(stalkerAt());
      return true;
    });
    assert.ok(realSounds.some((s) => s.sound === 'freightLampCrash'), 'the lamp crashed first');
    assert.equal(stingers.length, 1, 'the stinger plays on the lunge');
    tick(0.6, stairFeet);
    const reached = H(stalkerAt());
    assert.ok(Math.hypot(reached.x - 26.13, reached.z - 5.0) < 2.0, `it lands on the crash, below him (at ${reached.x.toFixed(2)}, ${reached.z.toFixed(2)})`);
    assert.ok(lungeAt !== null && Math.hypot((lungeAt as { x: number }).x - 26.13, (lungeAt as { z: number }).z - 5.0) > 1.5, 'out of the dark, from beyond the lamp\'s pool');
    tick(10, stairFeet, () => knocks.length > 1);
    assert.equal(knocks.length, 2, 'rack_b went over');
    const b = { ...knocks[1]!, at: H(knocks[1]!.at) };
    assert.equal(b.id, 'rack_b');
    assert.ok(b.t - triggered > 2, 'it bolts into the rack after the lunge');
    assert.ok(Math.abs(b.at.x - 21.2) < 3.6 && b.at.z > 8.0 && b.at.z < 10.6, `the Stalker is at rack_b's face when it falls (at ${b.at.x.toFixed(2)}, ${b.at.z.toFixed(2)})`);
    assert.equal(stingers.length, 1, 'one stinger, on the lunge, none on the impact');

    // A restore stands both racks back up, and the stair trigger works again on the next run.
    realEvents.emit('freight:restore', { state: 'grille_open' });
    tick(0.2, mezz);
    assert.equal(knocks.length, 2);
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
    tick(3.0);
    assert.equal(camera.at(-1), false, 'controls back');
    assert.ok(root().position.y < 0.1, `down on the hall floor (y ${root().position.y.toFixed(2)})`);
    assert.ok(H(root().position).x < 24.3, `west of the catwalk rail (x ${H(root().position).x.toFixed(2)})`);
  } finally {
    piece.dispose();
    level.dispose();
  }
});
