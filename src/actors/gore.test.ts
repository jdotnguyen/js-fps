import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Glass marks (infection-kills spec "Glass marks follow contact"): the crack and the pulled streak, headless (a stub
// 2D canvas: textures draw nothing, geometry and placement are real).
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { GoreSystem, MAX_DROP_MARKS, DROP_SIZE, MAX_MIST, MIST_MAX_LIFE } = await import('./gore.ts');
const { CollisionWorld } = await import('../world/collision.ts');
const { WALL_DECAL_STANDOFF } = await import('./bloodDecals.ts');
const { Rng } = await import('../core/rng.ts');
const { Humanoid, MAX_LIMB_LAUNCH_SPEED } = await import('./humanoid.ts');
const { SeverAudioPlayer } = await import('../audio/severAudio.ts');
const { fireShot, WEAPON_HITS } = await import('./shots.ts');
const { ctx: baseEnemyCtx } = await import('../ai/enemyTestKit.ts');

test('blood is one instanced droplet mesh (one draw call) over the same buffer, with no square points', () => {
  const gore = new GoreSystem(new Rng('drops'));
  assert.equal(gore.group.children.filter((c) => (c as THREE.Points).isPoints).length, 0, 'no THREE.Points');
  const { mesh, capacity } = gore.droplets;
  assert.equal(capacity, 1400, 'the old particle budget');
  const geo = mesh.geometry as THREE.InstancedBufferGeometry;
  assert.ok(geo.isInstancedBufferGeometry, 'instanced');
  assert.equal(geo.instanceCount, 1400);
  assert.equal(gore.group.children.filter((c) => c.name === 'gore-droplets').length, 1, 'one mesh');
  gore.burst(new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(0, 0.5, 1), 80);
  const sizes = Array.from((geo.getAttribute('iSize') as THREE.InstancedBufferAttribute).array).filter((s) => s > 0);
  assert.equal(sizes.length, 80);
  assert.ok(sizes.every((s) => s >= DROP_SIZE.min - 1e-9 && s <= DROP_SIZE.max + 1e-9), 'sizes 4-18 mm');
  assert.ok(Math.max(...sizes) - Math.min(...sizes) > 0.005, 'a range of sizes');
  const mat = mesh.material as THREE.ShaderMaterial;
  assert.ok(mat.premultipliedAlpha && mat.transparent && !mat.depthWrite);
  assert.match(mat.fragmentShader, /discard/, 'a soft round drop, not a square');
});

test('reduced gore keeps the shape: dark drops, half as many', () => {
  const gore = new GoreSystem(new Rng('reduced'));
  gore.mode = 'reduced';
  gore.burst(new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(0, 0.5, 1), 80);
  const geo = gore.droplets.mesh.geometry as THREE.InstancedBufferGeometry;
  const live = Array.from((geo.getAttribute('iSize') as THREE.InstancedBufferAttribute).array).filter((s) => s > 0).length;
  assert.equal(live, 40);
  const col = (geo.getAttribute('iColor') as THREE.InstancedBufferAttribute).array;
  for (let i = 0; i < 40; i++) assert.ok(col[i * 3]! < 0.1, 'dark, not red');
});

test('Drops leave marks: on the floor where they land, and on the glass plane where they strike it, within a fixed budget', () => {
  const gore = new GoreSystem(new Rng('land'));
  gore.burst(new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0, -1, 0), 90);
  gore.update(1.5);
  const onFloor = gore.dropMarkTotal;
  assert.ok(onFloor > 10, `${onFloor} marks on the floor`);
  const marks = gore.group.getObjectByName('gore-drop-marks') as THREE.InstancedMesh;
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  for (let i = 0; i < onFloor; i++) {
    marks.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    assert.ok(Math.abs(p.y - 0.008) < 1e-3, `floor mark at y ${p.y.toFixed(4)}`);
  }
  const live = Array.from((gore.droplets.mesh.geometry.getAttribute('iSize') as THREE.InstancedBufferAttribute).array).filter((s) => s > 0).length;
  assert.equal(live, 0, 'every drop that landed is gone');
  // Into a pane at z = 1 (blood kept on the z < 1 side).
  const glass = new GoreSystem(new Rng('pane'));
  glass.burst(new THREE.Vector3(0, 1.4, 0.4), new THREE.Vector3(0, 0.3, 3), 90, false, { axis: 'z', at: 1, keep: 'below' });
  glass.update(0.6);
  const gm = glass.group.getObjectByName('gore-drop-marks') as THREE.InstancedMesh;
  let onPane = 0;
  for (let i = 0; i < glass.dropMarkTotal; i++) {
    gm.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    if (Math.abs(p.z - (1 - 0.003)) < 1e-4) onPane++;
  }
  assert.ok(onPane > 5, `${onPane} marks on the pane's face`);
  // Bounded: a long spray never grows past the budget.
  for (let i = 0; i < 30; i++) {
    gore.burst(new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0, -1, 0), 90);
    gore.update(1.5);
  }
  assert.equal(gore.dropMarkTotal, MAX_DROP_MARKS);
});

test('Clear view band: drops striking a pane leave no mark in its band, and none below the floor', () => {
  const band = { min: 1.1, max: 1.8 };
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  let onPane = 0;
  for (let k = 0; k < 6; k++) {
    const gore = new GoreSystem(new Rng(`band${k}`));
    // A spray across the whole pane face, from the floor to above head height.
    for (const y of [0.2, 0.9, 1.3, 1.6, 2.0]) gore.burst(new THREE.Vector3(0, y, 0.6), new THREE.Vector3(0, 0.2, 3), 60, false, { axis: 'z', at: 1, keep: 'below', band });
    gore.update(0.8);
    const gm = gore.group.getObjectByName('gore-drop-marks') as THREE.InstancedMesh;
    for (let i = 0; i < gore.dropMarkTotal; i++) {
      gm.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      if (Math.abs(p.z - (1 - 0.003)) > 1e-4) continue;
      onPane++;
      assert.ok(p.y >= 0, `a mark below the floor at y ${p.y.toFixed(3)}`);
      assert.ok(p.y <= band.min || p.y >= band.max, `a mark in the clear band at y ${p.y.toFixed(3)}`);
    }
  }
  assert.ok(onPane > 10, `${onPane} marks on the pane outside the band`);
});

test('the warm samples hold every material a mark or pool is drawn with, before any blood has flown', () => {
  const gore = new GoreSystem(new Rng('warm'));
  const warm = new Set((gore.warmSamples().children as THREE.Mesh[]).map((m) => m.material as THREE.MeshStandardMaterial));
  assert.equal(gore.group.children.some((c) => c.name === 'warm-gore-sample'), false, 'samples are not part of play');

  const n = new THREE.Vector3(0, 0, 1);
  let x = 0;
  for (const kind of ['print', 'splat', 'streak', 'crack', 'crack'] as const) gore.glassMark(new THREE.Vector3(x++, 1, 0), n, kind, 0.4);
  for (const kind of ['splat', 'streak'] as const) gore.glassMark(new THREE.Vector3(x++, 1, 0), n, kind, 0.4, { dark: true });
  gore.pool(new THREE.Vector3(0, 0, 2), 0.5, false);
  gore.pool(new THREE.Vector3(1, 0, 2), 0.5, true);
  gore.waterLevelAt = () => 0.5;
  gore.pool(new THREE.Vector3(2, 0, 2), 0.5, false);

  // A program is chosen by what a material has, not which object it is: compare those features (clones included).
  const features = (m: THREE.MeshStandardMaterial): string => [!!m.map, !!m.alphaMap, !!m.normalMap, m.transparent, m.side].join();
  const warmed = new Set([...warm].map(features));
  const drawn = gore.group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && !(c as THREE.InstancedMesh).isInstancedMesh && (c as THREE.Mesh).material instanceof THREE.MeshStandardMaterial);
  assert.ok(drawn.length >= 10, `marks and pools were made (${drawn.length})`);
  for (const mesh of drawn) assert.ok(warmed.has(features(mesh.material as THREE.MeshStandardMaterial)), `${mesh.name} ${features(mesh.material as THREE.MeshStandardMaterial)}`);
});

test('blood mist stays within MAX_MIST, recycles oldest first, dissipates within 2 s, clears, disposes, and is red-free in reduced gore', () => {
  assert.equal(MAX_MIST, 16);
  assert.ok(MIST_MAX_LIFE <= 2);
  const gore = new GoreSystem(new Rng('mist'));
  for (let i = 0; i < MAX_MIST + 5; i++) {
    gore.mist(new THREE.Vector3(i, 1.3, 0), 0.6, new THREE.Vector3(0, 0, -1));
  }
  assert.equal(gore.activeMistCount, MAX_MIST);
  const ids = gore.mistInfo().map((m) => m.id);
  assert.equal(Math.min(...ids), 6, 'the first 5 mist clouds were recycled');
  assert.equal(Math.max(...ids), MAX_MIST + 5);

  // Dissipates completely within 2 s.
  for (let i = 0; i < 40; i++) gore.update(0.05);
  assert.equal(gore.activeMistCount, 0);

  // Reduced gore mist has strictly equal neutral RGB channels (no red) and clears cleanly.
  gore.mode = 'reduced';
  gore.mist(new THREE.Vector3(0, 1.4, 0), 0.5);
  assert.equal(gore.activeMistCount, 1);
  const [m] = gore.mistInfo();
  assert.ok(m!.dark);
  assert.ok(Math.abs(m!.color.r - m!.color.g) < 1e-6 && Math.abs(m!.color.g - m!.color.b) < 1e-6, 'neutral dark with no red');
  gore.clear();
  assert.equal(gore.activeMistCount, 0);

  const mistMesh = gore.group.getObjectByName('gore-blood-mist') as THREE.InstancedMesh;
  let geoFreed = false;
  let matFreed = false;
  mistMesh.geometry.addEventListener('dispose', () => void (geoFreed = true));
  (mistMesh.material as THREE.Material).addEventListener('dispose', () => void (matFreed = true));
  gore.dispose();
  assert.ok(geoFreed && matFreed, 'mist geometry and material disposed');
});

test('airborne arterial droplets stop on solid level walls, stamp wall marks, and never pass through to the far side', () => {
  const world = new CollisionWorld();
  // Solid wall face at z = 0.5 looking toward -Z (thickness 0.25 m -> z in [0.5, 0.75]).
  world.add({ min: [-3, 0, 0.5], max: [3, 3, 0.75] }, 'room:R1');
  const gore = new GoreSystem(new Rng('wall-drops'), () => 0);
  gore.setColliderWorld(world);

  const anchor = new THREE.Object3D();
  anchor.position.set(0, 1.4, 0);
  gore.group.add(anchor);
  // Horizontal stump fountain spraying straight toward the wall 0.5 m away.
  gore.spurt(anchor, new THREE.Vector3(), new THREE.Vector3(0, 0, 1), 0.6);

  const posArr = (gore.droplets.mesh.geometry.getAttribute('iPos') as THREE.InstancedBufferAttribute).array;
  const sizeArr = (gore.droplets.mesh.geometry.getAttribute('iSize') as THREE.InstancedBufferAttribute).array;
  for (let step = 0; step < 36; step++) {
    gore.update(1 / 60);
    for (let i = 0; i < sizeArr.length; i++) {
      if ((sizeArr[i] ?? 0) <= 0) continue;
      const z = posArr[i * 3 + 2]!;
      assert.ok(z <= 0.5 + 1e-4, `no live droplet passed through the wall at z = 0.5 (got z = ${z.toFixed(4)})`);
    }
  }

  // Some wall-stopped droplets stamped oriented wall drop marks stood off in front of z = 0.5.
  const marks = gore.group.getObjectByName('gore-drop-marks') as THREE.InstancedMesh;
  const mat = new THREE.Matrix4();
  const pt = new THREE.Vector3();
  let onWall = 0;
  for (let i = 0; i < gore.dropMarkTotal; i++) {
    marks.getMatrixAt(i, mat);
    pt.setFromMatrixPosition(mat);
    if (pt.y > 0.2 && Math.abs(pt.z - (0.5 - WALL_DECAL_STANDOFF)) < 1e-3) onWall++;
  }
  assert.ok(onWall > 5, `wall droplets left ${onWall} wall drop marks`);
});

test('close multi-pellet shotgun hits emit strictly more droplets, faster drops, more chunks, stronger wound spurts, and blood mist than distant grazing hits', () => {
  const { poses } = baseEnemyCtx();
  const emptyWorld = { query: () => [] };
  const measureHit = (mode: 'graze' | 'closeShotgun') => {
    const gore = new GoreSystem(new Rng(`wound-${mode}`));
    const body = new Humanoid({ role: 'enemy', outfit: 'crew', infection: 2, seed: '42' }, { poses, gore });
    body.update(0.05);
    const dir = new THREE.Vector3(0, 0, -1);
    if (mode === 'graze') {
      // Single distant shotgun pellet at 12 m (max falloff: 4.5 dmg, 10 core).
      body.applyHit({ humanoid: body, joint: 'spine', region: 'torso', distance: 12, point: new THREE.Vector3(0, 1.2, 0) }, 4.5, dir, 10);
    } else {
      body.group.position.set(0, 0, -1.2);
      body.update(0.01);
      fireShot(
        WEAPON_HITS.shotgun,
        new THREE.Vector3(0, 1.25, 0),
        dir,
        1,
        emptyWorld,
        {
          raycast: (o, d, max) => body.raycast(o, d, max),
          applyHit: (hit, amount, d, _by, core, intensity) => body.applyHit(hit, amount, d, core, intensity),
        },
        () => 0.5,
        'player',
        0,
      );
    }
    const geo = gore.droplets.mesh.geometry as THREE.InstancedBufferGeometry;
    const sizes = Array.from((geo.getAttribute('iSize') as THREE.InstancedBufferAttribute).array);
    const vel = (geo.getAttribute('iVel') as THREE.InstancedBufferAttribute).array;
    let liveDrops = 0;
    let maxSpeed = 0;
    for (let i = 0; i < sizes.length; i++) {
      if ((sizes[i] ?? 0) <= 0) continue;
      liveDrops++;
      const s = Math.hypot(vel[i * 3]!, vel[i * 3 + 1]!, vel[i * 3 + 2]!);
      if (s > maxSpeed) maxSpeed = s;
    }
    const topEmitterRate = Math.max(0, ...gore.activeEmitters.map((e) => e.rate));
    const chunks = gore.liveChunkCount;
    const mist = gore.activeMistCount;
    body.dispose();
    gore.dispose();
    return { liveDrops, maxSpeed, topEmitterRate, chunks, mist };
  };

  const graze = measureHit('graze');
  const blast = measureHit('closeShotgun');
  assert.ok(blast.liveDrops > graze.liveDrops * 3, `droplets: ${blast.liveDrops} > 3 * ${graze.liveDrops}`);
  assert.ok(blast.maxSpeed > graze.maxSpeed * 1.25, `max speed: ${blast.maxSpeed.toFixed(2)} > ${graze.maxSpeed.toFixed(2)}`);
  assert.ok(blast.chunks > graze.chunks, `chunks: ${blast.chunks} > ${graze.chunks}`);
  assert.ok(blast.topEmitterRate > graze.topEmitterRate, `wound spurt rate: ${blast.topEmitterRate} > ${graze.topEmitterRate}`);
  assert.equal(graze.mist, 0, 'no mist on a light distant graze');
  assert.equal(blast.mist, 1, 'one cohesive lit blood mist cloud on a close shotgun blast');
});

test('full-gore head sever bursts the skull into physical fragments, chunks, mist and a carotid geyser without spawning debris:head, while survivors stay blindFlail and reduced gore detaches nothing', () => {
  const { poses } = baseEnemyCtx();
  const world = new CollisionWorld();
  world.add({ min: [-3, -0.2, -3], max: [3, 0, 3] }, 'room:R1');
  world.add({ min: [-3, 2.7, -3], max: [3, 3, 3] }, 'room:R1');
  world.add({ min: [-3, 0, -2.0], max: [3, 3, -1.7] }, 'room:R1');

  const gore = new GoreSystem(new Rng('head-burst'), () => 0);
  gore.setColliderWorld(world);
  const body = new Humanoid({ role: 'enemy', outfit: 'crew', infection: 2, seed: '7' }, { poses, gore });
  body.update(0.05);

  const dir = new THREE.Vector3(0, 0, -1);
  const headHit = { humanoid: body, joint: 'head' as const, region: 'head' as const, distance: 2.5, point: new THREE.Vector3(0, 1.65, 0) };
  // Two pistol headshots sever the head (25 HP) while leaving torso HP (200 - 36 = 164), so the shambler survives blind!
  assert.equal(body.applyHit(headHit, 18, dir, 18).severed, null);
  const second = body.applyHit(headHit, 18, dir, 18);
  assert.equal(second.severed, 'head');
  assert.equal(second.killed, false, 'survives torso pool on two pistol rounds');
  assert.equal(body.alive, true);
  assert.equal(body.locomotion.blind, true, 'headless survivor enters blind locomotion');

  const pieces = gore.debrisInfo();
  assert.equal(pieces.some((p) => p.name === 'debris:head'), false, 'never spawns intact debris:head');
  assert.ok(pieces.length >= 2 && pieces.every((p) => p.name.startsWith('debris:skull_')), `spawned ${pieces.length} physical skull fragments`);
  assert.ok(gore.liveChunkCount >= 16, `burst threw ${gore.liveChunkCount} bone/meat chunks`);
  assert.ok(gore.activeMistCount >= 1, 'emitted blood mist cloud');
  assert.ok(gore.bloodDecals.count > 0, 'sprayed room surfaces around the bursting skull');
  assert.ok(gore.activeEmitters.some((e) => e.rate >= 400), 'high-pressure carotid neck geyser active');

  // Reduced gore head sever detaches zero physical pieces.
  const redGore = new GoreSystem(new Rng('head-reduced'), () => 0);
  redGore.mode = 'reduced';
  const redBody = new Humanoid({ role: 'enemy', outfit: 'crew', infection: 2, seed: '8' }, { poses, gore: redGore });
  redBody.update(0.05);
  redBody.applyHit({ ...headHit, humanoid: redBody }, 40, dir, 40);
  assert.equal(redGore.activeDebris, 0, 'zero detached debris in reduced gore');

  body.dispose();
  redBody.dispose();
  gore.dispose();
  redGore.dispose();
});

test('shotgun limb sever launches faster than pistol limb sever and stays within MAX_LIMB_LAUNCH_SPEED', () => {
  const { poses } = baseEnemyCtx();
  const dir = new THREE.Vector3(1, 0, 0);
  const measureArmSever = (shotIntensity: number) => {
    const gore = new GoreSystem(new Rng(`arm-${shotIntensity}`));
    const body = new Humanoid({ role: 'enemy', outfit: 'crew', infection: 2, seed: '12' }, { poses, gore });
    body.update(0.05);
    const armHit = { humanoid: body, joint: 'upperArm_L' as const, region: 'upperArm_L' as const, distance: 1.5, point: new THREE.Vector3(0, 1.35, 0) };
    const res = body.applyHit(armHit, 45, dir, 45, shotIntensity);
    assert.equal(res.severed, 'upperArm_L');
    const [piece] = gore.debrisInfo();
    const speed = piece!.velocity.length();
    body.dispose();
    gore.dispose();
    return speed;
  };
  const pistolSpeed = measureArmSever(0.45);
  const shotgunSpeed = measureArmSever(1.45);
  assert.ok(shotgunSpeed > pistolSpeed + 1.0, `shotgun (${shotgunSpeed.toFixed(2)}) > pistol (${pistolSpeed.toFixed(2)})`);
  assert.ok(shotgunSpeed <= MAX_LIMB_LAUNCH_SPEED + 1e-6, `${shotgunSpeed} <= ${MAX_LIMB_LAUNCH_SPEED}`);
});

test('sever audio varies consecutive crunches, layers the joint-specific sample and ducks reduced gore', () => {
  const player = new SeverAudioPlayer();
  const point = new THREE.Vector3(3, 1, 4);
  const takes: number[] = [];
  const gains: number[] = [];
  const audio = {
    hasSound: () => true,
    variantCount: () => 4,
    play(name: string, opts?: { variant?: number; position?: THREE.Vector3; gain?: number }) {
      assert.deepEqual(opts?.position, point);
      if (name === 'kill_crunch') {
        takes.push(opts!.variant!);
        gains.push(opts!.gain!);
      }
    },
  };
  const head = { region: 'head' as const, point, intensity: 1 };
  for (let i = 0; i < 12; i++) assert.deepEqual(player.play(audio, head, 'full'), ['kill_crunch', 'kill_burst']);
  assert.deepEqual(player.play(audio, head, 'reduced'), ['kill_crunch']);
  assert.equal(gains.at(-1), gains[0]! * 0.6);
  assert.deepEqual(player.play(audio, { ...head, region: 'upperArm_L' }, 'full'), ['kill_crunch', 'kill_tear']);
  assert.ok(takes.slice(1).every((take, i) => take !== takes[i]));
});
