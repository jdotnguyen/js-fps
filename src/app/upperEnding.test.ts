import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ControlStack } from '../actors/control.ts';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import { Rng } from '../core/rng.ts';
import speakers from '../data/dialogue/speakers.json' with { type: 'json' };
import ending from '../data/episodes/ep04/dialogue/ending.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { SpeechManager } from '../dialogue/speech.ts';
import { seedVisit, type Flags } from '../game/upperDeck.ts';
import type { Materials } from '../render/materials.ts';
import { UPPER_ENDING_PIECES } from '../world/kit/upperEnding.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { wireUpperEnding } from './upperEnding.ts';

const level = readLevel('upper_deck') as LevelData;
const paint = new THREE.MeshStandardMaterial();
const materials = new Proxy({} as Materials, { get: () => paint });

function fixture(id: string) {
  const kit = UPPER_ENDING_PIECES.find(p => p.id === id)!;
  const model = level.rooms.flatMap(room => room.props ?? []).find(p => p.kit === id)!;
  const group = kit.generate(model.params ?? {}, new Rng(1), materials).object;
  group.position.fromArray(model.pos);
  return group;
}

// Generate the two local pieces once. Each run owns its own indicators and room membership.
const railFixture = fixture('ud_rail_tunnel');
const hallFixture = fixture('ud_lift_face');

function landing(visit: 'ud_rail' | 'ud_lift' = 'ud_lift', snapshot?: Flags) {
  const flags: Flags = { ...snapshot };
  if (!snapshot) seedVisit(visit, flags);
  const events = new EventBus();
  const control = new ControlStack();
  const interactions = new Interactions();
  const checkpoints: string[] = [];
  const signals: string[] = [];
  const lines: string[] = [];
  const doors = new Map<string, string>();
  const body = new THREE.Vector3(80, 4, visit === 'ud_lift' ? 43.5 : 5);
  let completions = 0;
  let actors = 0;
  const companion = {
    position: new THREE.Vector3(),
    place(pos: THREE.Vector3) { this.position.copy(pos); },
    moveTo(pos: THREE.Vector3) { this.position.copy(pos); },
  };
  let cuts = 0;
  let fade = 0;
  let framed = false;
  const speech = new SpeechManager(events, new DialogueLibrary(speakers, { ending }), {
    play({ line }) {
      lines.push(line.id);
      const duration = line.id === 'ud_tag_answer' ? 45 : line.id === 'ud_lift_clear' ? 15 : 1;
      return { duration, stop() {} };
    },
  });
  const room = level.rooms.find(r => r.id === 'U18')!;
  const anchor = (id: string) => {
    const a = room.anchors!.find(a => a.id === id)!;
    return { pos: new THREE.Vector3().fromArray(a.pos), yaw: THREE.MathUtils.degToRad(a.yaw ?? 0) };
  };
  const lobby = hallFixture.clone();
  const bridge = railFixture.clone();
  const panel = lobby.getObjectByName('ud_lift_call')!.getWorldPosition(new THREE.Vector3());
  const endingRun = wireUpperEnding({
    game: { flags }, events, interactions, speech,
    level: {
      currentRoomId: () => body.x < 78 ? 'U16' : body.z >= 42 ? 'U18' : 'U17',
      anchor,
      roomGroup: (id: string) => id === 'U18' ? lobby : bridge,
      paSpeakerAt: () => null,
      setLight() {},
      setDoor(id: string, state: string) { doors.set(id, state); },
    },
    player: {
      alive: true, control, body, walkTo() {}, cancelWalk() {},
      placeAtEye(pos: THREE.Vector3) { cuts++; body.copy(pos); },
      frameView(point: THREE.Vector3 | null) { framed = !!point; },
    },
    npcs: {
      command(action: string, step: { npc: string }) {
        assert.equal(step.npc, 'heins');
        actors += action === 'spawn' ? 1 : -1;
      },
      actor: () => actors ? companion : null,
    },
    score() {},
    signal(id: string) { signals.push(id); },
    checkpoint(id: string) { checkpoints.push(id); },
    fade(value: number) { fade = value; },
    sound() {},
  } as unknown as UpperSession, () => { completions++; });
  const call = () => {
    const eye = panel.clone().add(new THREE.Vector3(0, 0.3, -1));
    const dir = panel.clone().sub(eye).normalize();
    return interactions.update(0.1, eye, dir, true, true, true);
  };
  const tick = async () => {
    speech.update(1);
    await Promise.resolve();
    endingRun.update(1);
  };
  async function until(done: () => boolean) {
    for (let i = 0; i < 160 && !done(); i++) await tick();
    assert.ok(done(), 'timed out after ' + lines.join(', '));
  }
  return {
    call, tick, until, speech, control, body, flags, doors, checkpoints, signals, lines, companion,
    dispose: endingRun.dispose, actors: () => actors, completions: () => completions, cuts: () => cuts,
    fade: () => fade, framed: () => framed,
  };
}

test('restoring the landing keeps the call live and waits for the actual transmission before a single handoff', async () => {
  const run = landing();
  assert.equal(run.actors(), 1);
  assert.ok(run.call());
  assert.equal(run.call(), null);
  let heard = false;
  for (let i = 0; i < 140; i++) {
    await run.tick();
    if (run.speech.speaking()?.id === 'ud_tag_answer') {
      heard = true;
      assert.equal(run.completions(), 0);
    }
  }
  assert.ok(heard);
  assert.ok(run.lines.indexOf('ud_lift_distress') < run.lines.indexOf('ud_lift_request'));
  assert.equal(run.lines.at(-1), 'ud_lift_bay');
  assert.ok(!run.lines.includes('ud_lift_fault'));
  assert.ok(!run.lines.includes('ud_rail_jay'));
  assert.equal(run.completions(), 1);
  run.dispose();
  assert.equal(run.actors(), 0);
});

test('discarding an in-flight call clears the speaker and the panel without completing', async () => {
  const run = landing();
  assert.ok(run.call());
  assert.equal(run.control.state.interact, true);
  run.dispose();
  await run.tick();
  assert.equal(run.control.state.interact, true);
  assert.equal(run.call(), null);
  assert.equal(run.actors(), 0);
  assert.equal(run.speech.speaking(), null);
  assert.equal(run.completions(), 0);
});


test('both rooms independently own a view of the same track at the same world transform', () => {
  const rail = railFixture.getObjectByName('ud_rail_bore');
  const landingView = hallFixture.getObjectByName('ud_rail_bore');
  assert.ok(rail instanceof THREE.Mesh && landingView instanceof THREE.Mesh);
  assert.notEqual(rail, landingView);
  assert.equal(rail.geometry, landingView.geometry);
  rail.updateWorldMatrix(true, false);
  landingView.updateWorldMatrix(true, false);
  assert.ok(rail.matrixWorld.elements.every((v, i) => Math.abs(v - landingView.matrixWorld.elements[i]!) < 1e-6));
});

test('the tunnel roof clears the lift indicator and the space over the landing', () => {
  const bore = hallFixture.getObjectByName('ud_rail_bore');
  assert.ok(bore instanceof THREE.Mesh);
  // Test faces, not just vertices. The long rib used to cut right through
  // the landing with both ends out of sight beyond the room.
  const overhead = new THREE.Box3(new THREE.Vector3(0, 2.65, 21), new THREE.Vector3(4, 3.99, 27.5));
  const positions = bore.geometry.getAttribute('position');
  const index = bore.geometry.index;
  const tri = new THREE.Triangle();
  const vertex = (i: number) => index ? index.getX(i) : i;
  for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
    tri.a.fromBufferAttribute(positions, vertex(i));
    tri.b.fromBufferAttribute(positions, vertex(i + 1));
    tri.c.fromBufferAttribute(positions, vertex(i + 2));
    assert.ok(!overhead.intersectsTriangle(tri), 'rail bore intrudes into U18');
  }
});

test('a pause in Operations or at the rail windows cannot send Katie out of earshot', async () => {
  const run = landing('ud_rail', { ud_lift_power: true });
  run.body.set(72, 4, -4);
  await run.until(() => !!run.flags.ud_rejoined);
  const entry = new THREE.Vector3(80, 4, 5);
  assert.ok(run.companion.position.distanceTo(entry) < 5);
  run.body.set(80, 4, 11);
  await run.until(() => !!run.flags.ud_window_talk);
  assert.ok(run.companion.position.distanceTo(run.body) < 5);
  run.body.z = 30;
  await run.tick();
  await run.tick();
  assert.ok(Math.abs(run.companion.position.z - run.body.z) < 5);
  run.dispose();
});

test('running to the rail during the desk response cannot shut Katie inside Muster', async () => {
  const run = landing('ud_rail', { ud_lift_power: true });
  run.companion.position.set(68, 4, 6.4);
  run.body.z = 18;
  await run.tick();
  assert.equal(run.doors.get('D_U16_U03'), 'open');
  assert.equal(run.checkpoints.length, 0);
  await run.until(() => !!run.flags.ud_rail);
  assert.equal(run.doors.get('D_U16_U03'), 'locked');
  assert.deepEqual(run.checkpoints, ['cp_ud_rail']);
  assert.equal(run.lines.length, 0);
  const restored = landing('ud_rail', run.flags);
  run.dispose();
  restored.body.z = 12;
  await restored.until(() => !!restored.flags.ud_rejoined);
  assert.equal(restored.lines.at(-1), 'ud_return_no');
  assert.ok(!restored.flags.ud_reunion_pending);
  restored.dispose();
});

test('outrunning the companion leaves Jay free and defers the memory until she can hear him', async () => {
  const run = landing('ud_rail');
  run.body.z = 33;
  await run.tick();
  assert.equal(run.lines.length, 0);
  assert.equal(run.control.state.move, 'free');
  await run.until(() => !!run.flags.ud_window_talk);
  assert.equal(run.lines.filter(id => id === 'ud_rail_jay').length, 1);
  run.dispose();
});

test('an early call waits unlocked through clearance and commits once when Jay returns', async () => {
  const run = landing('ud_rail');
  run.body.z = 31;
  await run.tick();
  assert.equal(run.doors.get('D_U17_U18'), 'open');
  assert.equal(run.cuts(), 0);
  run.body.z = 47;
  await run.tick();
  assert.ok(run.call());
  assert.equal(run.call(), null);
  assert.equal(run.control.state.interact, true);
  await run.until(() => run.speech.speaking()?.id === 'ud_lift_clear');
  assert.ok(run.flags.ud_window_talk);
  assert.equal(run.framed(), false);
  assert.equal(run.checkpoints.length, 0);
  run.body.z = 37;
  await run.until(() => !!run.flags.ud_contact_clear);
  assert.equal(run.control.state.interact, true);
  assert.equal(run.checkpoints.length, 0);
  run.body.z = 44;
  await run.tick();
  assert.equal(run.control.state.interact, true);
  assert.equal(run.framed(), false);
  assert.deepEqual(run.checkpoints, ['cp_ud_lift']);
  assert.deepEqual(run.signals, ['rail', 'lift', 'arrival']);
  await run.until(() => run.completions() > 0);
  assert.equal(run.lines.filter(id => id === 'ud_lift_fault').length, 1);
  assert.equal(run.completions(), 1);
  run.dispose();
  assert.equal(run.framed(), false);
});

test('loading after doubling back from the desk keeps a completed reunion and still plays the rail exchange', async () => {
  const first = landing('ud_rail', { ud_lift_power: true });
  first.body.set(68, 4, -4);
  await first.until(() => !!first.flags.ud_rejoined);
  assert.ok(first.lines.includes('ud_return_rail'));
  assert.ok(!first.flags.ud_rail);
  const saved = { ...first.flags };
  first.dispose();
  const second = landing('ud_rail', saved);
  second.body.z = 10;
  await second.until(() => !!second.flags.ud_window_talk);
  assert.ok(!second.lines.some(line => line.startsWith('ud_return_')));
  assert.ok(second.lines.includes('ud_rail_window'));
  second.dispose();
});

test('restoring a pending call resumes only the unfinished exchange and returns the button', async () => {
  const first = landing('ud_rail');
  first.body.z = 30;
  await first.tick();
  assert.equal(first.cuts(), 0);
  first.body.z = 47;
  await first.until(() => first.speech.speaking()?.id === 'ud_lift_clear');
  assert.ok(first.call());
  const saved = { ...first.flags };
  first.dispose();
  await first.tick();
  assert.deepEqual(first.flags, saved);
  assert.equal(first.completions(), 0);
  assert.equal(first.actors(), 0);
  const run = landing('ud_lift', saved);
  assert.equal(run.actors(), 1);
  assert.equal(run.doors.get('D_U16_U17'), 'open');
  await run.until(() => run.checkpoints.includes('cp_ud_lift'));
  assert.equal(run.cuts(), 0);
  assert.ok(!run.lines.includes('ud_rail_jay'));
  assert.equal(run.lines.filter(id => id === 'ud_lift_clear').length, 1);
  assert.ok(run.call());
  assert.equal(run.control.state.interact, true);
  run.dispose();
  const ready = landing('ud_lift', run.flags);
  assert.ok(ready.call());
  await ready.until(() => ready.speech.speaking()?.id === 'ud_lift_two');
  assert.ok(!ready.lines.includes('ud_lift_fault'));
  ready.dispose();
});

test('a legacy save on either side of the bridge keeps control and continuous access', async () => {
  const first = landing('ud_rail');
  first.body.z = 31;
  await first.tick();
  assert.equal(first.control.state.interact, true);
  first.dispose();
  first.dispose();
  await first.tick();
  assert.equal(first.fade(), 0);
  assert.equal(first.cuts(), 0);
  assert.equal(first.actors(), 0);
  assert.equal(first.control.state.interact, true);
  const run = landing('ud_rail', first.flags);
  assert.equal(run.doors.get('D_U16_U17'), 'open');
  assert.equal(run.doors.get('D_U17_U18'), 'open');
  run.body.z = 31;
  await run.until(() => run.doors.get('D_U17_U18') === 'open' && run.control.state.interact);
  assert.equal(run.cuts(), 0);
  assert.equal(run.actors(), 1);
  run.dispose();
});

test('a restart during the final fade cannot hand off to credits from the discarded run', async () => {
  const first = landing();
  assert.ok(first.call());
  await first.until(() => first.fade() > 0);
  assert.equal(first.completions(), 0);
  first.dispose();
  const restored = landing('ud_lift', first.flags);
  assert.equal(first.fade(), 0);
  assert.equal(first.framed(), false);
  assert.equal(first.control.state.interact, true);
  assert.ok(restored.call());
  await restored.until(() => restored.completions() > 0);
  await first.tick();
  await first.tick();
  assert.equal(first.completions(), 0);
  assert.equal(restored.completions(), 1);
  restored.dispose();
});
