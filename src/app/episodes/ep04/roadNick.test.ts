import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { NpcDirector } from '../../../ai/npcs.ts';
import { PoseLibrary } from '../../../actors/poses.ts';
import type { GoreSystem } from '../../../actors/gore.ts';
import { posesJson } from '../../../data/poseFiles.ts';
import { loadPoseFile } from '../../../data/types/poses.ts';
import { loadLevel } from '../../../world/headlessSlice.ts';
import { ROAD } from '../../../world/kit/ep04/road.ts';
import type { SessionServices } from '../../episodeSession.ts';
import type { Flags } from '../../../script/types.ts';
import { roadNick } from './roadNick.ts';

test('Nick can reach each required stop and recover an interrupted walk through the apartment and stairs', () => {
  const { level, events } = loadLevel('josh_evening');
  const flags: Flags = { road_stage: 'bell' };
  const body = new Vector3(...ROAD.seat);
  const position = body.clone();
  const npcs = new NpcDirector({
    ctx: { poses: new PoseLibrary(loadPoseFile(posesJson)), gore: {} as GoreSystem },
    nav: null,
    colliders: level.collision,
    player: () => ({ feet: body, head: position }),
  });
  npcs.setResolver((ref) => (Array.isArray(ref) ? { pos: new Vector3(...ref) } : null));
  const nick = roadNick({ level, npcs, player: { body }, game: { flags }, camera: { position } } as unknown as SessionServices);
  function advance(until: () => boolean, turn: 'nick' | 'josh' | null = null, group = '') {
    for (let i = 0; i < 900; i++) {
      position.copy(body).y += 1.6;
      nick.update(1 / 30, group, turn);
      events.emit('road:state', { flags, time: i / 30 });
      npcs.update(1 / 30, position);
      if (until()) return;
    }
    assert.fail('Unreachable stop ' + JSON.stringify({ flags, turn, group, pos: nick.position() }));
  }
  try {
    nick.update(1 / 30, 'bell', null);
    const visitor = npcs.actor('nick', false);
    assert.ok(visitor && visitor.position.z > ROAD.door[2], 'Nick speaks from outside the closed door');
    flags.road_stage = 'dinner';
    flags.road_door = true;
    nick.update(1 / 30, 'welcome', null);
    assert.equal(npcs.actor('nick', false), visitor, 'opening the door keeps the speaker');
    advance(() => !flags.road_door);
    // Closing the entrance doesn't mean the bags have reached the counter.
    nick.reset();
    advance(() => !!flags.road_indoor);
    advance(() => nick.position().distanceTo(new Vector3(...ROAD.bench)) < 2.4, null, 'show');
    flags.road_stage = 'home';
    advance(() => nick.position().distanceTo(new Vector3(...ROAD.nickSeat)) < 0.2);
    flags.road_stage = 'darts';
    body.set(...ROAD.tape).x += 0.27;
    let blocked = 0;
    advance(() => ++blocked > 160, 'nick');
    assert.equal(nick.ready(), false);
    body.set(...ROAD.seat);
    advance(nick.ready, 'nick');
    flags.road_stage = 'pack';
    flags.road_balcony = true;
    advance(() => nick.position().z < -2.6, null, 'balcony');
    flags.road_balcony = false;
    advance(() => !flags.road_balcony && nick.position().z > -1.7);
    advance(() => nick.position().x > 2, null, 'grey');
    body.set(...ROAD.pose);
    flags.road_stage = 'photo';
    advance(nick.inPhoto);
    advance(nick.ready, 'nick');
    advance(nick.inPhoto);
    flags.road_stage = 'ready';
    advance(() => nick.position().z > 4.5 && nick.position().x > 0);
    flags.road_stage = 'stairs';
    body.set(-1, -4, 15);
    advance(() => nick.position().z > 14);
    assert.ok(flags.road_wallet && !flags.road_indoor);
    nick.reset();
    // A player running down first can wait directly on the objective.
    body.set(...ROAD.carStep);
    level.update(0, 0.3, position.copy(body), false);
    advance(nick.nearCar);
    assert.ok(nick.position().distanceTo(body) > 0.6);
    flags.road_stage = 'street';
    flags.road_car = 1;
    nick.reset();
    advance(() => nick.position().z > ROAD.carStep[2] + 0.6);
    flags.road_stage = 'return';
    advance(() => !npcs.actor('nick', false));
  } finally {
    nick.dispose();
    npcs.dispose();
    level.dispose();
  }
});
