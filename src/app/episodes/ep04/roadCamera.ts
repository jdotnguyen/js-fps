import { sisal } from './roadGames/board.ts';
import { backdrop, dressPrint } from './roadAlbum.ts';
import * as THREE from 'three';
import { BodyModelLibrary, validateBodyModelTable } from '../../../actors/bodyModelLibrary.ts';
import { castSpec } from '../../../actors/castLooks.ts';
import type { GoreSystem } from '../../../actors/gore.ts';
import { Humanoid } from '../../../actors/humanoid.ts';
import { PoseLibrary } from '../../../actors/poses.ts';
import { validate } from '../../../core/validate.ts';
import { bodyModelsJson } from '../../../data/bodyModelFiles.ts';
import { posesJson } from '../../../data/poseFiles.ts';
import { loadPoseFile } from '../../../data/types/poses.ts';
import { badgeTexture } from '../../../cinematic/subDescentPapers.ts';
import { makeTagCaseObject } from '../../../world/kit/tagCase.ts';
import { maxStill } from '../../../game/eveningResult.ts';

/** Portrait-only camera. The gameplay body is headless and never enters this scene. */
export async function roadCamera(day = false) {
  const bodies = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'cast'));
  bodies.baseUrl = import.meta.env.BASE_URL;
  const nickId = day ? 'nick' : 'nick_home';
  await bodies.loadSet(['josh', nickId]);
  const ctx = { poses: new PoseLibrary(loadPoseFile(posesJson)), gore: {} as GoreSystem, bodyModels: bodies };
  const actor = (id: string) => new Humanoid({ ...castSpec(id, id), pose: 'idle', role: 'npc' }, ctx);
  const josh = actor('josh'),
    nick = actor(nickId);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(29, 1.6, 0.025, 35);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(day ? 960 : 512, day ? 540 : 320, false);
  const canvas = renderer.domElement;
  const wall = new THREE.Color(0x755342);
  scene.background = wall;
  const key = new THREE.DirectionalLight(0xffebc6, 2.4);
  key.position.set(-2, 3, -2);
  const rim = new THREE.DirectionalLight(0x9ed9ff, 2.3);
  rim.position.set(2, 3, 1);
  const fills = new THREE.Group();
  fills.add(key, rim, new THREE.HemisphereLight(0xffeedd, 0xd1b2a1, 1.65));
  scene.add(fills, josh.group, nick.group);
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.135, 0.085),
    new THREE.MeshBasicMaterial({ map: badgeTexture(), side: THREE.DoubleSide })
  );
  const back = new THREE.Group();
  badge.rotation.y = Math.PI;
  scene.add(badge, back);
  // Shelves just behind the sitters, with an uneven row of Josh's manuals.
  const cube = new THREE.BoxGeometry();
  const colours = [0x5c3c28, 0xb39571, 0x445d58, 0x995c42, 0x303b45].map(
    (color) => new THREE.MeshStandardMaterial({ color })
  );
  for (let row = 0; row < 4; row++) {
    const shelf = new THREE.Mesh(cube, colours[0]);
    shelf.position.set(0, 0.9 + row * 0.41, 0.74);
    shelf.scale.set(4, 0.04, 0.26);
    back.add(shelf);
    for (let i = 0; i < 43; i++) {
      const book = new THREE.Mesh(cube, colours[(i * 7 + row) % 5]);
      book.scale.set(0.076, 0.2 + 0.135 * Math.abs(Math.cos(i + row)), 0.18);
      book.position.set(i * 0.082 - 1.75, shelf.position.y + 0.025 + book.scale.y / 2, 0.75);
      back.add(book);
    }
  }
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.186, 48), new THREE.MeshBasicMaterial({ map: sisal() }));
  face.rotation.y = Math.PI;
  face.position.set(-0.52, 1.77, 0.55);
  back.add(face);
  const graduation = document.createElement('canvas');
  graduation.width = 512;
  graduation.height = 320;
  const photo = new THREE.CanvasTexture(graduation);
  photo.colorSpace = THREE.SRGBColorSpace;
  const print = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.175), new THREE.MeshBasicMaterial({ map: photo }));
  print.rotation.y = Math.PI;
  print.position.set(0.5, 1.81, 0.56);
  back.add(print);
  // Give the shirt a continuous outer silhouette where the hidden shoulder joints collapse.
  const shirt = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.MeshStandardMaterial({ color: 0xb6a79e })
  );
  shirt.scale.set(0.235, 0.19, 0.108);
  scene.add(shirt);
  const luggage = makeTagCaseObject();
  const frame = document.createElement('canvas');
  frame.width = 512;
  frame.height = 320;
  const g = frame.getContext('2d')!;
  function portrait(pair: boolean, offset = 0, yaw = 0, present = true, worn = true, year = 0) {
    const x = pair ? -0.22 + offset * 0.18 : 0;
    josh.group.position.set(x, 0, 0);
    nick.group.position.set(0.235, 0, 0.055);
    josh.setHeading(yaw);
    nick.setHeading(0.12);
    shirt.visible = josh.group.visible = present;
    shirt.position.set(x + 0.012, 1.265, 0.009);
    shirt.rotation.y = yaw;
    nick.group.visible = pair;
    josh.update(0.016);
    nick.update(0.016);
    for (const name of ['upperArm_L', 'upperArm_R'] as const) josh.bones[name].scale.setScalar(0.00001);
    badge.position.set(x - 0.066, 1.423, -0.186);
    badge.visible = worn && present;
    fills.visible = true;
    back.visible = !year;
    scene.background = year ? null : wall;
    luggage.removeFromParent();
    camera.position.set(0, 1.64, -1.26);
    camera.lookAt(0, 1.58, 0);
    renderer.render(scene, camera);
    g.save();
    if (year) {
      backdrop(g, year);
      g.filter = 'sepia(25%) contrast(.9)';
    }
    g.drawImage(canvas, 0, 0, 512, 320);
    if (year) dressPrint(g, year, Math.round(256 - x * 490), 145);
    g.restore();
    return frame;
  }
  function snapshot() {
    try {
      for (const quality of [0.88, 0.68, 0.45]) {
        const data = frame.toDataURL('image/jpeg', quality);
        if (data.length <= maxStill) return data;
      }
    } catch {
      /* The saved composition can still reconstruct the portrait. */
    }
    return undefined;
  }
  function inspect(angle: number) {
    shirt.visible = josh.group.visible = nick.group.visible = badge.visible = back.visible = false;
    scene.background = wall;
    scene.add(luggage);
    luggage.rotation.y = angle;
    camera.position.set(0, 0.44, -0.93);
    camera.lookAt(0, 0.12, 0);
    renderer.render(scene, camera);
    g.drawImage(canvas, 0, 0, 512, 320);
    return frame;
  }
  graduation.getContext('2d')!.drawImage(portrait(true, 0, -0.24, true, false, 1), 0, 0);
  photo.needsUpdate = true;
  let album: string[] | undefined;
  function photos() {
    if (!album)
      album = ['Graduation', 'Birthday', 'Low tide', 'First flat'].map((label, i) => {
        portrait(true, 0.18 * Math.sin(i), -0.24 + i * 0.12, true, false, i + 1);
        g.fillStyle = '#fbf1db';
        g.fillRect(0, 280, 512, 40);
        g.fillStyle = '#382c25';
        g.font = 'italic 20px Georgia';
        g.fillText(label, 18, 307);
        return frame.toDataURL('image/jpeg', 0.79);
      });
    return album;
  }
  function dispose() {
    photo.dispose();
    face.material.map?.dispose();
    for (const mesh of [face, print, shirt]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    badge.material.map?.dispose();
    badge.geometry.dispose();
    badge.material.dispose();
    cube.dispose();
    colours.forEach((m) => m.dispose());
    luggage.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    josh.dispose();
    nick.dispose();
    bodies.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    frame.remove();
  }
  return {
    portrait,
    snapshot,
    photos,
    inspect,
    dispose,
    scene,
    camera,
    renderer,
    nick,
    josh,
    shirt,
    back,
    badge,
    fills,
  };
}
