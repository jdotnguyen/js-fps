import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { Morning, jumpState, visitors } from '../../../game/minaMorning.ts';
import type { SessionServices } from '../../episodeSession.ts';
import { createCast } from './morningCast.ts';

test('a separated colleague catches up out of sight and still walks through the lift door', () => {
  const flags = jumpState('ride');
  const camera = new PerspectiveCamera(70,1,.05,150);
  camera.position.set(80,5.7,51.7);
  camera.updateMatrixWorld();
  const position = new Vector3(80,4,23);
  const moves: number[][] = [];
  const actor = {
    position,
    place(p: Vector3) { position.copy(p); },
    turnTo() {}, lookAt() {}, stopMove() {}, followTarget() {},
  };
  const services = {
    camera, player: { body: new Vector3(80,4,51.7) },
    npcs: {
      actor: () => actor,
      command: (action: string, args: { to: number[] }) => { if (action === 'npcMoveTo') moves.push(args.to); },
    },
  } as unknown as SessionServices;
  const cast = createCast(services,new Morning(() => flags));
  cast.catchUp('MCAR');
  assert.equal(position.z,23,'watching the rail must not move the actor');
  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld();
  cast.catchUp('MCAR');
  assert.ok(position.z > 42 && position.z < 50,'the catch-up mark is outside the car');
  assert.ok(cast.walking('elias'));
  cast.update(.016);
  assert.equal(moves.length,1);
  cast.clear();
  cast.update(.016);
  assert.equal(moves.length,1,'cancel the route on teardown');
});

test('missing group members keep acknowledgement locked', () => {
  const flags = jumpState('bridge');
  const here = new Set(['hale','elias','guard','holm','ferreira','oyelaran','duval','brandt']);
  const services = {
    npcs: { actor: (id: string) => here.has(id) ? { position: { z:-92 } } : null },
  } as unknown as SessionServices;
  const cast = createCast(services,new Morning(() => flags));
  assert.equal(cast.gathered(),false);
  here.add('abara');
  assert.equal(cast.gathered(),true);
  here.delete('guard');
  assert.equal(cast.gathered(),false);
});

test('a bridge restore routes every traveller, and a wait restore never restarts the crossing', () => {
  let flags = jumpState('bridge');
  const party = ['hale', 'guard', 'elias', ...visitors];
  const actors = new Map<string, { position: Vector3; place: (p: Vector3) => void; stopMove: () => void; followTarget: () => void }>();
  const services = {
    npcs: {
      actor: (id: string) => actors.get(id),
      command: (action: string, { npc }: { npc: string }) => {
        if (action === 'despawn') actors.delete(npc);
        if (action === 'spawn') {
          const position = new Vector3();
          actors.set(npc, { position, place: p => position.copy(p), stopMove() {}, followTarget() {} });
        }
      },
    },
  } as unknown as SessionServices;
  const cast = createCast(services, new Morning(() => flags));
  cast.rebuild();
  for (const id of party) assert.ok(cast.walking(id), id);
  assert.equal(cast.walking('operator'), false);
  assert.equal(cast.gathered(), false);
  flags = jumpState('wait');
  cast.rebuild();
  for (const id of party) assert.equal(cast.walking(id), false, id);
  assert.ok(cast.gathered());
  cast.clear();
});
