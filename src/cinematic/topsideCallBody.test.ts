// Topside's body against the room it sits in (openspec fix-topside-body D2-D5): the real loft, his real body, and each of
// the scene's shots as the scene sets it (pose, look, camera, set movements). No part of a hand may sink into the couch,
// the table, the phone or the tablet; his finger lands on the phone's buttons; and his head is level and turned to the room.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import sceneJson from '../data/episodes/ep01/cinematic/topside_call.json' with { type: 'json' };
import core from '../data/mocapCore.ts';
import type { TopsideCallScene } from '../data/types/cinematic.ts';
import { loadSceneAssets, type SceneAssets, type SceneVideo } from './topsideCallAssets.ts';
import { PHONE, PHONE_BUTTONS } from './topsideCallProps.ts';
import { TopsideCallStage } from './topsideCallStage.ts';
import { sampleTimeline } from './topsideCallTimeline.ts';

const PUBLIC = new URL('../../public/', import.meta.url);
const scene = sceneJson as unknown as TopsideCallScene;
const STEP = 1 / 30;

/** A video that is never played: the tablet's screen only needs something to hold. */
const stillVideo = (): SceneVideo =>
  ({ currentTime: 0, paused: true, duration: 28, play: () => Promise.resolve(), pause: () => undefined, load: () => undefined, removeAttribute: () => undefined }) as unknown as SceneVideo;

let assets: SceneAssets;
let stage: TopsideCallStage;

before(async () => {
  const loader: BodyModelLoader = { loadAsync: async (url) => ({ scene: await loadWithoutTextures(new URL(url, PUBLIC)) }) };
  assets = await loadSceneAssets(
    {
      baseUrl: '',
      gltf: async () => loader,
      mocap: async () => new MocapLibrary(core as unknown as RawMocapFile),
      audio: async () => ({ duration: 1 }) as unknown as AudioBuffer,
      video: async () => stillVideo(),
    },
    { music: 'm', crowd: 'c', bassHit: 'b', buzz: 'z', speaker: 's', hangUp: 'h', lines: new Map(), feed: ['f'] },
    new AbortController().signal,
  );
  stage = new TopsideCallStage(assets, scene.staging, scene.shots[0]!.cast.topside!.pose);
});

after(() => {
  stage?.dispose();
  assets?.dispose();
});

const sampling = { reducedMotion: false, lineSeconds: () => 2 };

/** The stage at scene time `t`: the shot's pose and look settled, its camera, and its set movements as they are then. */
function showAt(t: number): ReturnType<typeof sampleTimeline>['view'] & object {
  const view = sampleTimeline(scene, t, sampling).view!;
  stage.setCamera(view.camera, 16 / 9);
  stage.headTilt = view.headTilt;
  stage.move = view.move;
  stage.cut(view.cast.topside!);
  // The hand solver eases its fingers into their shape over a few frames.
  for (let i = 0; i < 20; i++) stage.update(STEP);
  stage.scene.updateMatrixWorld(true);
  return view;
}

/** Each hand's skin, in the room, as the body is drawn now. */
function handSkin(): Record<'L' | 'R', THREE.Vector3[]> {
  const sideOf = new Map<string, 'L' | 'R'>([['hand_L', 'L'], ['hand_R', 'R']]);
  for (const def of assets.bodies.get('topside')!.handBones) if (def.kind === 'finger') sideOf.set(def.name, def.side);
  const out: Record<'L' | 'R', THREE.Vector3[]> = { L: [], R: [] };
  stage.topside.group.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.visible) return;
    const si = mesh.geometry.getAttribute('skinIndex');
    const sw = mesh.geometry.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i++) {
      let best = 0;
      let bone = '';
      for (let k = 0; k < 4; k++) {
        if (sw.getComponent(i, k) <= best) continue;
        best = sw.getComponent(i, k);
        bone = mesh.skeleton.bones[si.getComponent(i, k)]?.name ?? '';
      }
      const side = sideOf.get(bone);
      if (side) out[side].push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
    }
  });
  return out;
}

/** What a hand may rest on: the room and the props, not himself. */
function surfaces(): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  stage.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !stage.topside.group.getObjectById(o.id)) out.push(o);
  });
  return out;
}

/**
 * The least height of any of `points` over what is straight under it (under 0: inside it), with what that is. The phone
 * and tablet count as hard; the room's cushions give a little under a resting hand.
 */
function clearance(points: readonly THREE.Vector3[]): { gap: number; on: string; at: THREE.Vector3 } {
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const all = surfaces();
  let best = { gap: Infinity, on: '', at: new THREE.Vector3() };
  for (const p of points) {
    ray.set(new THREE.Vector3(p.x, p.y + 0.3, p.z), down);
    const hit = ray.intersectObjects(all, false)[0];
    if (!hit) continue;
    const gap = p.y - hit.point.y;
    if (gap < best.gap) best = { gap, on: propOf(hit.object), at: p };
  }
  return best;
}

/** Which prop an object belongs to, or the room. */
function propOf(o: THREE.Object3D): string {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (p === stage.phone.group) return 'phone';
    if (p === stage.tablet.group) return 'tablet';
  }
  return 'room';
}

/** Points of `points` inside a prop's own box (its meshes' geometry boxes in their frames). */
function inside(points: readonly THREE.Vector3[], prop: THREE.Object3D): number {
  let count = 0;
  const local = new THREE.Vector3();
  prop.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!.clone().expandByScalar(-0.001);
    const inv = mesh.matrixWorld.clone().invert();
    for (const p of points) if (box.containsPoint(local.copy(p).applyMatrix4(inv))) count++;
  });
  return count;
}

const shots = scene.shots.map((s, i) => ({ ...s, end: scene.shots[i + 1]?.start ?? scene.bassHit.at }));
const middle = (s: (typeof shots)[number]): number => s.start + (s.end - s.start) / 2;

test('his hands rest on what is under them, in every shot, and never sink into it', () => {
  for (const s of shots) {
    showAt(middle(s));
    const skin = handSkin();
    for (const side of ['L', 'R'] as const) {
      const c = clearance(skin[side]);
      // A cushion gives a centimetre under a resting hand; the phone, the tablet and the table's wood give nothing.
      const give = c.on === 'room' && c.at.y > 0.6 ? 0.012 : 0.002;
      assert.ok(c.gap > -give, `shot ${s.id}: hand ${side} is ${(-c.gap * 100).toFixed(1)} cm into the ${c.on} at ${c.at.toArray().map((n) => n.toFixed(2))}`);
      assert.equal(inside(skin[side], stage.phone.group), 0, `shot ${s.id}: hand ${side} inside the phone`);
      assert.equal(inside(skin[side], stage.tablet.group), 0, `shot ${s.id}: hand ${side} inside the tablet`);
    }
  }
});

test('on the couch, his hands lie on the couch back and the armrest, not in the air', () => {
  const wide = shots.find((s) => s.id === 'wide')!;
  showAt(middle(wide));
  const skin = handSkin();
  for (const side of ['L', 'R'] as const) {
    const c = clearance(skin[side]);
    assert.ok(c.gap < 0.02, `hand ${side} hangs ${(c.gap * 100).toFixed(1)} cm over the couch`);
  }
});

/** The right index fingertip: its last joint, carried on along that phalanx by most of its length again. */
function indexTip(): THREE.Vector3 {
  const p2 = stage.topside.group.getObjectByName('finger_R_index_2')!.getWorldPosition(new THREE.Vector3());
  const p3 = stage.topside.group.getObjectByName('finger_R_index_3')!.getWorldPosition(new THREE.Vector3());
  return p3.clone().addScaledVector(p3.clone().sub(p2), 0.9);
}

/** Where a button's centre is on the phone's screen, in the room. */
function button(which: 'answer' | 'end'): THREE.Vector3 {
  const screenWidth = PHONE.width - 2 * PHONE.bezel;
  const screenLength = PHONE.length - 2 * PHONE.bezel;
  // The canvas's top is toward the phone's own -z, its left toward -x (topsideCallProps.ts).
  const local = new THREE.Vector3((PHONE_BUTTONS[which] - 0.5) * screenWidth, PHONE.thickness, (PHONE_BUTTONS.row - 0.5) * screenLength);
  return stage.phone.group.localToWorld(local);
}

test('his finger lands on the answer and the end buttons at the tap, and is off the phone before and after', () => {
  const radius = PHONE_BUTTONS.radius * (PHONE.width - 2 * PHONE.bezel);
  for (const [id, which, cue] of [['answer', 'answer', scene.phone.answer], ['hangUp', 'end', scene.phone.end]] as const) {
    const s = shots.find((x) => x.id === id)!;
    const tap = s.moves!.find((m) => m.tap !== undefined)!;
    showAt(s.start + tap.at - 0.05);
    const up = indexTip();
    showAt(cue);
    const tip = indexTip();
    const at = button(which);
    const across = Math.hypot(tip.x - at.x, tip.z - at.z);
    assert.ok(across < radius, `shot ${id}: the finger lands ${(across * 1000).toFixed(1)} mm from the ${which} button's centre (${tip.toArray().map((n) => n.toFixed(4))} against ${at.toArray().map((n) => n.toFixed(4))})`);
    assert.ok(Math.abs(tip.y - at.y) < 0.008, `shot ${id}: the fingertip's joint is ${((tip.y - at.y) * 1000).toFixed(1)} mm over the screen`);
    assert.ok(up.y - at.y > 0.015, `shot ${id}: before the tap the finger is ${((up.y - at.y) * 1000).toFixed(1)} mm over the screen`);
  }
});

test('his head is level in every shot, and in his singles tips down at most 20 degrees', () => {
  for (const s of shots) {
    showAt(middle(s));
    const q = stage.topside.bones.head.getWorldQuaternion(new THREE.Quaternion());
    const facing = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const level = new THREE.Vector3(0, 1, 0).addScaledVector(facing, -facing.y).normalize();
    const roll = THREE.MathUtils.radToDeg(Math.atan2(up.clone().cross(level).dot(facing), up.dot(level)));
    const tilt = s.headTilt ? 0 : 1; // the last shot cocks it on purpose, later on
    assert.ok(Math.abs(roll) * tilt < 2, `shot ${s.id}: the head rolls ${roll.toFixed(1)} degrees`);
    const down = -THREE.MathUtils.radToDeg(Math.asin(facing.y));
    const single = s.focus.keys.some((k) => k.on?.startsWith('mask'));
    if (single) assert.ok(down < 20, `shot ${s.id}: the mask tips ${down.toFixed(1)} degrees down`);
  }
});
