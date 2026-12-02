import * as THREE from 'three';
import { createGltfLoader } from '../../render/gltf.ts';
import type { ChemMaterialKit } from './materials.ts';

/**
 * Layered Thalassa Port Intake Bio-Prep 02 lab bay environment (threejs-aaa-graphics-builder).
 *
 * Bench surface sits at `y = BENCH_TOP_Y` (0.90 m), centered at `x = 0, z = BENCH_Z` (-1.55 m).
 * Combines authored procedural Thalassa lab architecture (tiled walls, bulkhead pilasters, insulated
 * coolant lines, stainless biosafety shelf, Josh Burrill's Batch 47 clipboard, lathe-profiled reagent
 * bottles, sample rack) with Episode 1's actual imported GLB lab props (`lab_cabinet.glb`, `gas_cylinder.glb`).
 */

export const BENCH_TOP_Y = 0.9;
export const BENCH_Z = -1.55;

/** Build a lathe-profiled laboratory reagent bottle (rounded shoulder, narrow neck, threaded cap). */
function buildReagentBottle(
  mats: ChemMaterialKit,
  liquidHex: number,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.038, 0.0),
    new THREE.Vector2(0.04, 0.01),
    new THREE.Vector2(0.04, 0.095),
    new THREE.Vector2(0.024, 0.125),
    new THREE.Vector2(0.017, 0.135),
    new THREE.Vector2(0.017, 0.155),
    new THREE.Vector2(0.02, 0.158),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), mats.borosilicateGlass);
  body.castShadow = true;

  const liqMat = new THREE.MeshStandardMaterial({
    color: liquidHex,
    emissive: liquidHex,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.072, 16), liqMat);
  liq.position.y = 0.04;

  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.041, 0.041, 0.045, 18, 1, true),
    mats.enamelOffWhite,
  );
  label.position.y = 0.056;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.022, 14), mats.darkRubber);
  cap.position.y = 0.166;

  const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.0015;

  g.add(body, liq, label, cap, sh);
  g.scale.setScalar(scale);
  return g;
}

/** Build a stainless test-tube sample rack holding 6 amber/teal reference vials. */
function buildSampleRack(mats: ChemMaterialKit): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.075), mats.brushedSteel);
  base.position.y = 0.006;
  const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.075), mats.brushedSteel);
  topPlate.position.y = 0.072;
  g.add(base, topPlate);

  for (const sx of [-0.1, 0.1]) {
    for (const sz of [-0.03, 0.03]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.072, 8), mats.chromeTrim);
      post.position.set(sx, 0.038, sz);
      g.add(post);
    }
  }

  const colors = [0xd9852c, 0xd9852c, 0xe8a83e, 0x2fb8a4, 0x2fb8a4, 0x38e8d6];
  for (let i = 0; i < 6; i++) {
    const tx = -0.078 + i * 0.031;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.125, 12), mats.borosilicateGlass);
    tube.position.set(tx, 0.072, 0);
    const fillH = 0.04 + ((i * 19) % 5) * 0.012;
    const liq = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, fillH, 10),
      new THREE.MeshStandardMaterial({
        color: colors[i]!,
        emissive: colors[i]!,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      }),
    );
    liq.position.set(tx, 0.015 + fillH / 2, 0);
    const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.008, 0.014, 10), mats.darkRubber);
    stopper.position.set(tx, 0.138, 0);
    g.add(tube, liq, stopper);
  }

  const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.12), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.0015;
  g.add(sh);
  return g;
}

/** Build Josh Burrill's personal Batch 47 clipboard resting on the left side of the bench. */
function buildClipboard(mats: ChemMaterialKit): THREE.Group {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.008, 0.31), mats.anodizedSlate);
  board.position.y = 0.004;
  board.castShadow = true;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.215, 0.275), mats.clipboard);
  paper.rotation.x = -Math.PI / 2;
  paper.position.set(0, 0.009, 0.006);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.028), mats.chromeTrim);
  clip.position.set(0, 0.012, -0.132);
  // Pen resting diagonally across the clipboard corner
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 8), mats.pipeBlueBand);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.42;
  pen.position.set(0.06, 0.013, 0.08);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.36), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.001;
  g.add(board, paper, clip, pen, sh);
  return g;
}

export function buildLabRoom(scene: THREE.Scene, mats: ChemMaterialKit): THREE.Group {
  const room = new THREE.Group();
  room.name = 'PortIntake_BioPrep02';

  // --- 1. Room shell (tiled floor, tiled walls, cove kickbase, dark ceiling bulkhead) ---
  const W = 7.4;
  const D = 6.2;
  const H = 3.2;
  const backZ = -2.25;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mats.labTileFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, backZ + D / 2);
  floor.receiveShadow = true;

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mats.anodizedSlate);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, backZ + D / 2);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mats.labTileWall);
  backWall.position.set(0, H / 2, backZ);
  backWall.receiveShadow = true;

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), mats.labTileWall);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-W / 2, H / 2, backZ + D / 2);
  leftWall.receiveShadow = true;

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), mats.labTileWall);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(W / 2, H / 2, backZ + D / 2);
  rightWall.receiveShadow = true;

  room.add(floor, ceiling, backWall, leftWall, rightWall);

  // Dark steel wall pilasters & dado trim rail framing the lab bay (breaks flat wall silhouette!)
  for (const px of [-2.4, -1.32, 1.32, 2.4]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, H, 0.12), mats.anodizedSlate);
    pilaster.position.set(px, H / 2, backZ + 0.06);
    pilaster.castShadow = true;
    pilaster.receiveShadow = true;
    room.add(pilaster);
  }
  const dadoRail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, 0.04), mats.brushedSteel);
  dadoRail.position.set(0, 1.48, backZ + 0.02);
  room.add(dadoRail);

  // Overhead insulated Thalassa coolant pipes + blue TAG bands (directly inspired by labWing.ts!)
  for (const py of [2.56, 2.74]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, W, 14), mats.pipeLagging);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, backZ + 0.14);
    room.add(pipe);
    for (const bx of [-1.8, -0.6, 0.6, 1.8]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.08, 14), mats.pipeBlueBand);
      band.rotation.z = Math.PI / 2;
      band.position.set(bx, py, backZ + 0.14);
      room.add(band);
    }
  }

  // Wall bay sign above the workbench
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.44, 0.03), mats.anodizedSlate);
  signFrame.position.set(0, 2.18, backZ + 0.025);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.39), mats.wallSign);
  signFace.position.set(0, 2.18, backZ + 0.042);
  room.add(signFrame, signFace);

  // Overhead stainless instrument canopy + glowing cool-white lab light bar
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 0.52), mats.brushedSteel);
  canopy.position.set(0, 1.9, backZ + 0.28);
  canopy.castShadow = true;
  const diffuserMat = new THREE.MeshStandardMaterial({
    color: 0xe6f4fa,
    emissive: 0xcbe8f6,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.018, 0.12), diffuserMat);
  lightBar.position.set(0, 1.854, backZ + 0.38);
  room.add(canopy, lightBar);

  // --- 2. Authored Laboratory Workbench (off-white TAG cabinetry + stainless top + silicone mat) ---
  const benchW = 2.42;
  const benchD = 0.96;

  // Recessed dark kickbase
  const kick = new THREE.Mesh(new THREE.BoxGeometry(benchW - 0.08, 0.1, benchD - 0.1), mats.darkRubber);
  kick.position.set(0, 0.05, BENCH_Z - 0.02);

  // Off-white enamel cabinet body (3 drawer bays with stainless handles)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(benchW - 0.04, 0.76, benchD - 0.04), mats.enamelOffWhite);
  cab.position.set(0, 0.48, BENCH_Z);
  cab.castShadow = true;
  cab.receiveShadow = true;

  for (const dx of [-0.74, 0, 0.74]) {
    for (const dy of [0.32, 0.64]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.022), mats.enamelOffWhite);
      panel.position.set(dx, dy, BENCH_Z + benchD / 2 - 0.015);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.024), mats.chromeTrim);
      handle.position.set(dx, dy + 0.075, BENCH_Z + benchD / 2 + 0.006);
      room.add(panel, handle);
    }
  }

  // Brushed stainless steel worktop & splash guard
  const worktop = new THREE.Mesh(new THREE.BoxGeometry(benchW, 0.044, benchD), mats.brushedSteel);
  worktop.position.set(0, BENCH_TOP_Y - 0.022, BENCH_Z);
  worktop.receiveShadow = true;
  worktop.castShadow = true;

  const splash = new THREE.Mesh(new THREE.BoxGeometry(benchW, 0.24, 0.04), mats.brushedSteel);
  splash.position.set(0, BENCH_TOP_Y + 0.12, BENCH_Z - benchD / 2 + 0.02);
  splash.receiveShadow = true;

  // Dark ribbed anti-slip silicone bench mat beneath the synthesizer
  const benchMat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.006, 0.66), mats.rubberMat);
  benchMat.position.set(0, BENCH_TOP_Y + 0.003, BENCH_Z + 0.04);
  benchMat.receiveShadow = true;

  room.add(kick, cab, worktop, splash, benchMat);

  // --- 3. Foreground Story Props on the Benchtop ---
  // Left: Josh Burrill's Batch 47 clipboard + 6-vial reference sample rack
  const clipboard = buildClipboard(mats);
  clipboard.position.set(-0.92, BENCH_TOP_Y, BENCH_Z + 0.12);
  clipboard.rotation.y = 0.26;
  room.add(clipboard);

  const sampleRack = buildSampleRack(mats);
  sampleRack.position.set(-0.88, BENCH_TOP_Y, BENCH_Z - 0.22);
  sampleRack.rotation.y = 0.18;
  room.add(sampleRack);

  // Right: Lathe-profiled hydrothermal amber & marine teal reagent bottles + stainless instrument tray
  const bottleA = buildReagentBottle(mats, 0xd9852c, 1.15);
  bottleA.position.set(0.86, BENCH_TOP_Y, BENCH_Z - 0.16);
  const bottleB = buildReagentBottle(mats, 0x2fb8a4, 0.92);
  bottleB.position.set(0.99, BENCH_TOP_Y, BENCH_Z - 0.05);
  const bottleC = buildReagentBottle(mats, 0xb86d20, 0.84);
  bottleC.position.set(0.82, BENCH_TOP_Y, BENCH_Z + 0.02);
  room.add(bottleA, bottleB, bottleC);

  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.016, 0.18), mats.brushedSteel);
  tray.position.set(0.9, BENCH_TOP_Y + 0.008, BENCH_Z + 0.22);
  tray.rotation.y = -0.14;
  tray.receiveShadow = true;
  room.add(tray);

  // --- 4. Load Episode 1's real imported lab GLB props to frame left & right midground ---
  void (async () => {
    try {
      const loader = await createGltfLoader();
      const [cabGltf, cylGltf] = await Promise.all([
        loader.loadAsync('/assets/models/props/lab_cabinet.glb'),
        loader.loadAsync('/assets/models/props/gas_cylinder.glb'),
      ]);

      const leftCabinet = cabGltf.scene;
      leftCabinet.position.set(-2.05, 0, backZ + 0.34);
      leftCabinet.rotation.y = Math.PI;
      leftCabinet.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      room.add(leftCabinet);

      const gasA = cylGltf.scene;
      gasA.position.set(1.72, 0, backZ + 0.36);
      gasA.scale.setScalar(1.35);
      gasA.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      const gasB = gasA.clone(true);
      gasB.position.set(2.14, 0, backZ + 0.38);
      gasB.rotation.y = 1.1;
      room.add(gasA, gasB);
    } catch {
      // Non-fatal in case sandbox is opened without GLB assets
    }
  })();

  scene.add(room);
  return room;
}
