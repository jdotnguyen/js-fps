import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import dialogue from '../data/episodes/ep03/dialogue/signals_wing.json' with { type: 'json' };
import sequences from '../data/episodes/ep03/sequences/signals_wing.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { EventBus } from '../core/events.ts';
import { STITCH_CUES } from '../game/woundStitch.ts';
import type { SequenceHost } from '../script/host.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import { signalsWing } from '../world/setpieces/signalsWing.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import { wireSignalsWing } from './episodes/ep03/signalsWiring.ts';

// openspec ep03-left-outside D5, D12: skipping the stitching leaves the wing as finishing it does.

/** The wing at Mina's chair, with `signals_stitching` started on it and ended by `end`. */
function play(end: 'finish' | 'skip') {
  const events = new EventBus();
  const doors = new Map<string, string>();
  const steps: string[] = [];
  const checkpoints: string[] = [];
  const wound: boolean[] = [];
  const level = {
    id: 'stairwell',
    events,
    roomGroup: () => new THREE.Group(),
    stageGroup: () => new THREE.Group(),
    anchor: () => null,
    setLight: () => true,
    setPropTransform: () => true,
    onScreen: () => false,
    seen: () => false,
  } as unknown as SetPieceLevel;
  events.on('signals:door', ({ id, state }) => void doors.set(id, state));
  events.on('signals:step', ({ step }) => void steps.push(step));
  events.on('signals:wound', ({ open }) => void wound.push(open));
  events.on('checkpoint:reached', ({ id }) => void checkpoints.push(id));
  const inst = signalsWing.attach(level)!;
  events.emit('signals:restore', { step: 'patient', hale: 'shut' });
  events.emit('signals:use', { what: 'mina' });

  const host = {
    events,
    flags: {},
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m: string) => assert.fail(m),
    pushControl: () => () => {},
  } as unknown as SequenceHost;
  const m = new SequenceManager(host, validateSequences({ 'signals_wing.json': sequences }));
  m.start('signals_stitching');
  const tick = (s: number): void => {
    for (let t = 0; t < s; t += 1 / 60) m.update(1 / 60);
  };
  tick(2);
  assert.equal(steps.at(-1), 'stitching', 'it waits for the knot');
  if (end === 'finish') events.emit('signals:wound_done', {});
  else m.skip();
  tick(2);
  inst.dispose();
  return { doors: [...doors], step: steps.at(-1), checkpoints, screenOpen: wound.at(-1), running: m.isRunning('signals_stitching') };
}

test('skipping the stitching leaves the same step, checkpoint, doors and closed screen as finishing it', () => {
  const finished = play('finish');
  assert.equal(finished.step, 'friend');
  assert.equal(finished.screenOpen, false);
  assert.equal(finished.running, false);
  assert.ok(finished.checkpoints.includes('cp_signals_friend'));
  assert.deepEqual(play('skip'), finished);
});

test('Mina wears the dressing from the end of the stitching on, and not before, restores included', () => {
  const events = new EventBus();
  const told: [string, boolean][] = [];
  const wiring = wireSignalsWing({
    events,
    npc: { bandage: (id: string, on: boolean) => void told.push([id, on]), has: () => false, command: () => Promise.resolve() },
    giles: { post: () => {}, light: () => {}, position: () => ({ x: 0, y: 0, z: 0 }) },
    player: { health: () => 1, feet: () => ({ x: 0, y: 0, z: 0 }) },
    enemies: { list: () => [] },
    anchor: () => null,
    flags: () => ({}),
    rounds: () => 0,
    stopLine: () => {},
    setDoor: () => {},
    startSequence: () => {},
    say: () => null,
  } as unknown as Parameters<typeof wireSignalsWing>[0]);
  const at = (step: 'patient' | 'stitching' | 'friend' | 'powered'): [string, boolean] | undefined => {
    events.emit('signals:step', { step, silent: true });
    wiring.update(1 / 60);
    return told.at(-1);
  };
  assert.deepEqual(at('patient'), ['mina', false]);
  assert.deepEqual(at('stitching'), ['mina', false]);
  assert.deepEqual(at('friend'), ['mina', true]);
  assert.deepEqual(at('powered'), ['mina', true]);
  assert.deepEqual(at('patient'), ['mina', false], 'a restore to before the stitching takes it off');
  wiring.dispose();
});

test('everything Elias does during the stitching comes from his chair, behind and to the left of Okafor, with a caption', () => {
  // D6: a player stitching with his back to the room hears his friend die behind him, and one who cannot hear gets captions.
  const level = readLevel('stairwell') as LevelData;
  const anchors = new Map(level.rooms.flatMap((r) => r.anchors ?? []).map((a) => [a.id, a]));
  const lines = new Map(dialogue.lines.map((l) => [l.id, l]));
  const anchor = (id: string) => {
    const a = anchors.get(id);
    return a ? { pos: { x: a.pos[0], y: a.pos[1], z: a.pos[2] }, yaw: ((a.yaw ?? 0) * Math.PI) / 180 } : null;
  };
  const seat = anchor('signals_elias_seat')!.pos;
  const head = { x: seat.x, y: seat.y + 1.2, z: seat.z };
  const events = new EventBus();
  const played: Array<{ name: string; at: THREE.Vector3 | undefined }> = [];
  const said: Array<{ id: string; channel: string | undefined; at: { x: number; y: number; z: number } | null }> = [];
  let placed: string | null = null;
  const none = () => null;
  const wiring = wireSignalsWing({
    events,
    audio: { hasSound: () => true, play: (name, o) => void played.push({ name, at: o?.position }), loop: () => ({ stop() {} }) },
    isPlaying: () => true,
    flags: () => ({}),
    say: (id, o) => {
      said.push({ id, channel: o?.channel, at: o?.at?.() ?? null });
      return { done: new Promise(() => {}) };
    },
    stopLine: () => {},
    setDoor: () => {},
    anchor,
    npc: { command: () => Promise.resolve(), has: () => true, head: (id) => (id === 'elias' ? head : null), body: none },
    enemies: { spawnGroup: () => false, despawnGroup: () => false, hold: () => {}, list: () => [], finish: () => {} },
    giles: { post: () => {}, position: () => ({ x: 0, y: 0, z: 0 }), fireAt: () => {}, light: () => {}, beam: none },
    player: { feet: () => ({ x: 0, y: 0, z: 0 }), health: () => 1, place: (id) => void (placed = id), lookAt: () => {}, beam: none },
    rounds: () => 0,
    onScreen: () => false,
    blocked: () => false,
    room: none,
    startSequence: () => {},
    toast: () => {},
  });
  events.emit('signals:wound', { open: true });
  assert.ok(placed, 'the stitching puts Okafor at his spot');
  const spot = anchor(placed)!;
  // The view's -Z forward turned by yaw (player.ts, ADR-0001), and its right hand.
  const forward = { x: -Math.sin(spot.yaw), z: -Math.cos(spot.yaw) };
  const right = { x: Math.cos(spot.yaw), z: -Math.sin(spot.yaw) };
  const behindLeft = (p: { x: number; z: number }, what: string): void => {
    const d = { x: p.x - spot.pos.x, z: p.z - spot.pos.z };
    assert.ok(d.x * forward.x + d.z * forward.z < -1, `${what} is behind him`);
    assert.ok(d.x * right.x + d.z * right.z < -1, `${what} is to his left`);
  };
  behindLeft(seat, 'his chair');

  const speech = new Set<string | undefined>();
  const captions = new Set<string | undefined>();
  for (const cue of STITCH_CUES) {
    played.length = said.length = 0;
    events.emit('signals:wound_event', { kind: 'cue', cue });
    for (const s of said) {
      const line = lines.get(s.id);
      assert.ok(line, s.id);
      (line.audio ? speech : captions).add(s.channel);
    }
    const fromElias = said.filter((s) => lines.get(s.id)?.speaker === 'elias');
    assert.ok(played.length + fromElias.length > 0, `${cue}: something from behind him`);
    for (const s of fromElias) {
      assert.ok(s.at, `${cue}: ${s.id} is placed`);
      behindLeft(s.at, `${cue}: ${s.id}`);
    }
    for (const p of played) {
      assert.ok(p.at, `${cue}: ${p.name} is positional`);
      assert.deepEqual({ x: p.at.x, z: p.at.z }, { x: head.x, z: head.z }, `${cue}: ${p.name} comes from his chair`);
      const caption = fromElias.find((s) => /^\[.+\]$/.test(lines.get(s.id)?.text ?? '') && lines.get(s.id)?.audio === null);
      assert.ok(caption, `${cue}: ${p.name} has a caption`);
    }
  }
  assert.equal(speech.size, 1, 'spoken lines queue together so the room never talks over itself');
  for (const channel of captions) assert.ok(!speech.has(channel), 'sound captions never wait behind speech');
  wiring.dispose();
});
