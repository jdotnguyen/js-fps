import * as THREE from 'three';
import { roadDaylight } from '../world/kit/ep04/road.ts';
import { roadCamera } from '../app/episodes/ep04/roadCamera.ts';
import { dartBoard } from '../app/episodes/ep04/roadGames/board.ts';
import type { EveningResult } from '../game/eveningResult.ts';

type Point = [number, number, number];
export async function prepareDaylight(evening: EveningResult | undefined, signal: AbortSignal) {
  signal.throwIfAborted();
  const studio = await roadCamera(true);
  const { scene, renderer, camera, nick } = studio;
  let room: THREE.Group | undefined, board: ReturnType<typeof dartBoard> | undefined;
  try {
    signal.throwIfAborted();
    const portrait = studio.portrait(evening?.portrait !== 'solo', evening?.offset ?? 0);
    if (evening?.still) {
      const img = new Image();
      img.src = evening.still;
      try {
        await img.decode();
        if (img.width === 512 && img.height === 320) portrait.getContext('2d')!.drawImage(img, 0, 0);
      } catch {
        /* Retain the reconstructed composition. */
      }
    }
    signal.throwIfAborted();
    studio.shirt.visible =
      studio.josh.group.visible =
      studio.back.visible =
      studio.badge.visible =
      studio.fills.visible =
        false;
    room = roadDaylight(!!evening?.opened);
    scene.add(room);
    board = dartBoard(room);
    board.score([evening?.josh ?? 38, evening?.nick ?? 38], null);
    const brass = new THREE.MeshStandardMaterial({ color: 0xe7b069, roughness: 0.34 });
    const key = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 24), brass);
    key.rotation.x = -Math.PI / 2;
    key.position.set(-8.36, 0.957, 5.18);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.083, 0.009, 0.008), brass);
    shaft.position.x = 0.058;
    key.add(shaft);
    room.add(key);
    nick.group.visible = true;
    nick.group.position.set(0, 0, -0.54);
    nick.setHeading(0);
    nick.setPose('nickPockets', 0.01);
    for (let i = 0; i < 12; i++) nick.update(0.04);
    camera.aspect = 16 / 9;
    function take(eye: Point, focus: Point, fov: number, width = 960) {
      signal.throwIfAborted();
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.position.set(...eye);
      camera.lookAt(...focus);
      renderer.render(scene, camera);
      const still = document.createElement('canvas');
      still.width = width;
      still.height = width * 9 / 16;
      still.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
      return still;
    }
    // Bake just the moving half-seconds while the names roll. Release the
    // cast and WebGL context before playback, including on a skipped roll.
    const door = room.getObjectByName('roadFridgeDoor');
    const kitchen: HTMLCanvasElement[] = [];
    const desk: HTMLCanvasElement[] = [];
    const steps = 12;
    const yieldFrame = () => new Promise<void>(resolve => setTimeout(resolve, 0));
    for (let i = 0; i <= steps; i++) {
      if (door && !evening?.opened) door.rotation.y = -1.47 * (1 - THREE.MathUtils.smootherstep(i, 0, steps));
      kitchen.push(take([-6.73, 1.62, 3.31], [-8.66, 1.08, 4.48], 47, i && i < steps ? 640 : 960));
      if (evening?.opened || !door) break;
      await yieldFrame();
    }
    const score = take([-8.18, 1.66, -0.11], [-9.7, 1.7, -0.28], 31);
    nick.setPose('nickDinner', 0.6);
    for (let i = 0; i <= steps; i++) {
      nick.update(0.05);
      desk.push(take([1.06, 1.47, -1.36], [0.04, 1.26, -0.61], 36, i < steps ? 640 : 960));
      await yieldFrame();
    }
    function view(seconds: number, reduced: boolean) {
      if (seconds < 2.4) {
        const frame = reduced ? 0 : Math.round(THREE.MathUtils.clamp((seconds - 1.55) * 20, 0, kitchen.length - 1));
        return kitchen[frame]!;
      }
      if (seconds < 4.4) return score;
      const frame = reduced ? steps : Math.round(THREE.MathUtils.clamp((seconds - 4.4) * 20, 0, steps));
      return desk[frame]!;
    }
    return { view, portrait };
  } finally {
    board?.dispose();
    room?.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) if (m instanceof THREE.Material) m.dispose();
      }
      if (o instanceof THREE.Light) o.dispose();
    });
    studio.dispose();
  }
}
