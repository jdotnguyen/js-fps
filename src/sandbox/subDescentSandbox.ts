import * as THREE from 'three';
import '../ui/styles/base.css';
import { DEFAULT_SETTINGS } from '../core/settings.ts';
import { SubDescent } from '../cinematic/subDescent.ts';
import type { SubDescentStage } from '../cinematic/subDescentStage.ts';
import sceneJson from '../data/episodes/ep02/cinematic/sub_descent.json' with { type: 'json' };
import { createRenderer } from '../render/renderer.ts';
import { FACE_DARK, FRONT_SEAT, HULL } from '../cinematic/subDescentCabin.ts';

/**
 * The Sub Descent drawn at any moment, without starting a New Game (openspec ep02-sub-descent-cinematic task 11.2). Open
 * /sandbox/sub-descent.html on a dev server of your own (AGENTS.md, Shared Machine): it loads the real scene on a renderer
 * of its own, as the session would lend it, but never starts its clock or its sound. The panel picks a shot, a point in
 * it, and reduced flashing; "play from here" runs the picture on from that moment. From the console:
 *
 * - `subDescent.seek(t)` draws scene time `t`, stepping Josh forward from where he is, with every cut and line on the way.
 *   Times must rise: reload the page to go back (the panel does).
 * - `subDescent.probe()` measures Josh as he is drawn: his head against the lens and the case and whether his face is in
 *   frame, his seat against the front seat, his hands, the earbud against his skin, and any of his skin inside the seat,
 *   the console or the case; the docking light; and the light at his eyes (against `FACE_DARK`), the docking light on his
 *   brow, eyes and chin, and on the aft hull over his head (`light`).
 * - `subDescent.shots` lists the shots with their start and end; `subDescent.ready` is true once loaded.
 *
 * `?shot=<id>` (or `?t=<seconds>`) draws that moment on load; `?at=` is the time into the shot (default its middle);
 * `?flashing=reduced` holds the flicker; `?quality=low|medium|high`.
 */

interface SceneInternals {
  stage: SubDescentStage | null;
  overlay: unknown;
  draw(t: number): unknown;
}

const readout = document.querySelector<HTMLDivElement>('#readout')!;
const params = new URLSearchParams(location.search);
const shots = sceneJson.shots.map((s, i) => ({ id: s.id, lens: s.camera.lens, start: s.start, end: sceneJson.shots[i + 1]?.start ?? sceneJson.cut }));
const round = (v: THREE.Vector3): number[] => v.toArray().map((n) => +n.toFixed(3));

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const quality = (params.get('quality') as 'low' | 'medium' | 'high' | null) ?? 'high';
  const renderer = createRenderer(canvas, { ...DEFAULT_SETTINGS, quality });
  renderer.setSize(innerWidth, innerHeight, false);
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(ctx.destination);
  const reduced = params.get('flashing') === 'reduced';
  const scene = new SubDescent({
    renderer,
    audio: { ctx, out, volumes: { voice: 0, music: 0, sfx: 0 } },
    quality,
    reducedMotion: () => false,
    reducedFlashing: () => reduced,
    subtitles: () => false,
  });
  await scene.prepare();
  const inner = scene as unknown as SceneInternals;
  // The overlay (black, subtitles) belongs to play(); a frame here is the picture alone.
  inner.overlay = { root: document.createElement('div'), show: () => undefined, say: () => undefined };
  const stage = inner.stage!;
  const josh = stage.josh;

  function probe(): Record<string, unknown> {
    stage.scene.updateMatrixWorld(true);
    const head = josh.bones.head;
    const q = head.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const headAt = head.getWorldPosition(new THREE.Vector3());
    const camera = stage.camera;
    const toLens = camera.position.clone().sub(headAt).normalize();
    // The face in the picture: the head inside the frustum and turned toward the lens within 100 degrees.
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const faceInFrame = frustum.containsPoint(headAt) && fwd.angleTo(toLens) < THREE.MathUtils.degToRad(100);
    const pelvis = josh.bones.pelvis.getWorldPosition(new THREE.Vector3());
    const hands = (['hand_L', 'hand_R'] as const).map((n) => round((josh.bones as Record<string, THREE.Bone>)[n]!.getWorldPosition(new THREE.Vector3())));
    // Josh's skin: inside the seat, the console or the case, and its nearest point to the earbud.
    const solids: Record<string, THREE.Box3> = { case: new THREE.Box3().setFromObject(stage.case.group).expandByScalar(-0.01) };
    for (const name of ['front-seat', 'front-seat-back', 'console', 'console-pedestal']) solids[name] = new THREE.Box3().setFromObject(stage.scene.getObjectByName(name)!).expandByScalar(-0.015);
    const inside: Record<string, number> = Object.fromEntries(Object.keys(solids).map((k) => [k, 0]));
    const bud = stage.earbud.group.getWorldPosition(new THREE.Vector3());
    let budToSkin = Infinity;
    let lowest = Infinity;
    const v = new THREE.Vector3();
    josh.group.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh || !mesh.visible) return;
      const count = mesh.geometry.getAttribute('position').count;
      for (let i = 0; i < count; i += 2) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        for (const [k, box] of Object.entries(solids)) if (box.containsPoint(v)) inside[k]!++;
        budToSkin = Math.min(budToSkin, v.distanceTo(bud));
        if (v.x > FRONT_SEAT.front && v.x < FRONT_SEAT.back && v.y > 0.3) lowest = Math.min(lowest, v.y);
      }
    });
    const docking = stage.cabin.lights.docking;
    // The light on him and over him, as the frame's lights stand (tasks 15.5, 15.6): everything at his eyes, the docking
    // light down his face, and the docking light on the aft hull over his head, each surface turned to the lens.
    const mark = (name: string): THREE.Vector3 => new THREE.Vector3().fromArray((sceneJson.staging.marks as Record<string, number[]>)[name]!);
    const facingLens = (p: THREE.Vector3): THREE.Vector3 => camera.position.clone().sub(p).normalize();
    const lit = (n: number): number => +n.toFixed(3);
    const aftHull = mark('aftHull');
    const light = {
      eyes: lit(stage.cabin.lightAt(mark('eyes'), facingLens(mark('eyes')), [stage.phone.light])),
      floor: FACE_DARK,
      docking: Object.fromEntries((['brow', 'eyes', 'chin'] as const).map((m) => [m, lit(stage.cabin.dockingAt(mark(m), facingLens(mark(m))))])),
      aftHull: lit(stage.cabin.dockingAt(aftHull, new THREE.Vector3(0, HULL.axisY - aftHull.y, -aftHull.z).normalize())),
    };
    return {
      head: {
        at: round(headAt),
        pitchDown: +THREE.MathUtils.radToDeg(Math.asin(-fwd.y)).toFixed(1),
        roll: +THREE.MathUtils.radToDeg(Math.atan2(up.clone().cross(fwd).y, up.y)).toFixed(1),
        offLens: +THREE.MathUtils.radToDeg(fwd.angleTo(toLens)).toFixed(1),
        offCase: +THREE.MathUtils.radToDeg(fwd.angleTo(mark('case').sub(headAt))).toFixed(1),
        faceInFrame,
      },
      light,
      pelvis: { at: round(pelvis), overSeat: +(pelvis.y - FRONT_SEAT.seat).toFixed(3), skinOverSeat: +(lowest - FRONT_SEAT.seat).toFixed(3) },
      hands,
      earbud: { at: round(bud), toSkin: +budToSkin.toFixed(4), local: round(stage.earbud.group.position) },
      inside,
      docking: { intensity: +docking.intensity.toFixed(2), at: round(docking.position), aim: round(docking.target.position) },
      camera: round(camera.position),
    };
  }

  let shown = -1;
  let playing = 0;
  const api = {
    ready: true,
    shots,
    seek(t: number): void {
      if (t < shown) throw new Error(`sub descent sandbox: times must rise (${t} after ${shown}); reload to go back`);
      shown = t;
      inner.draw(t);
      const shot = [...shots].reverse().find((s) => s.start <= t);
      readout.textContent = `t ${t.toFixed(2)}  shot ${shot?.id ?? '-'} (${shot?.lens ?? '-'} mm)${reduced ? '  reduced flashing' : ''}`;
    },
    /** Run the picture on from the moment shown, in real time, to the cut. */
    play(): void {
      cancelAnimationFrame(playing);
      let last = performance.now();
      const tick = (now: number): void => {
        const t = Math.min(sceneJson.cut, shown + (now - last) / 1000);
        last = now;
        api.seek(t);
        if (t < sceneJson.cut) playing = requestAnimationFrame(tick);
      };
      playing = requestAnimationFrame(tick);
    },
    probe,
    stage,
  };
  (window as unknown as { subDescent: typeof api }).subDescent = api;
  addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight, false));

  // The panel: a shot and a point in it reload the page there (times only rise); the box reloads with the flicker held.
  const picker = document.querySelector<HTMLSelectElement>('#shot')!;
  const into = document.querySelector<HTMLInputElement>('#at')!;
  const flashing = document.querySelector<HTMLInputElement>('#flashing')!;
  for (const s of shots) picker.append(new Option(`${s.id} (${s.start.toFixed(1)} s, ${s.lens} mm)`, s.id));
  const shotId = params.get('shot');
  const shot = shotId ? shots.find((s) => s.id === shotId) : null;
  const t = shot ? shot.start + Number(params.get('at') ?? (shot.end - shot.start) / 2) : Number(params.get('t') ?? shots[0]!.start + 2);
  const current = [...shots].reverse().find((s) => s.start <= t) ?? shots[0]!;
  picker.value = current.id;
  into.value = String((t - current.start) / (current.end - current.start));
  flashing.checked = reduced;
  const go = (): void => {
    const next = new URLSearchParams(params);
    const pick = shots.find((s) => s.id === picker.value)!;
    next.set('shot', pick.id);
    next.set('at', ((pick.end - pick.start) * Number(into.value)).toFixed(2));
    next.delete('t');
    if (flashing.checked) next.set('flashing', 'reduced');
    else next.delete('flashing');
    location.search = next.toString();
  };
  picker.addEventListener('change', go);
  into.addEventListener('change', go);
  flashing.addEventListener('change', go);
  document.querySelector<HTMLButtonElement>('#play')!.addEventListener('click', () => api.play());
  api.seek(t);
}

boot().catch((err: unknown) => {
  readout.textContent = `failed: ${String(err)}`;
  console.error(err);
});
