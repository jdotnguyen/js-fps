import * as THREE from 'three';
import {
  ChemPuzzleState,
  type ChemPuzzleDef,
  type VialIndex,
} from '../../game/chemPuzzle.ts';
import {
  createGraduatedGlassTexture,
  LcdCanvas,
  type ChemMaterialKit,
} from './materials.ts';
import {
  createLiquidMaterial,
  createPipeFlowMaterial,
  type LiquidMaterialHandle,
  type PipeFlowMaterialHandle,
} from './shaders.ts';

/**
 * Authored 3D hero TAG Bio-Synthesizer BS-03 (threejs-aaa-graphics-builder).
 *
 * Local coordinates: origin at center of base resting on the lab benchtop (`y = 0`), front faces `+Z`.
 * Everything the player operates is physical 3D hardware:
 * - Three proportionally scaled borosilicate cylinders with etched graduation scales, sloshing liquid shader,
 *   stainless flange collars with instanced hex bolts, and rising micro-bubbles
 * - Two overhead glass transfer bridges with rotating brass butterfly valves & directional fluid pulse shaders
 * - Horizontal 3D cyan calibration laser sightline aligned to the exact `target` liquid height
 * - Four raycastable, spring-animated illuminated 3D pour buttons + Reset & Step-Back hardware switches
 * - Live canvas-backed 3D header LCD + per-chamber volume LCDs + analog pressure gauge
 * - Lower recessed borosilicate synthesis reactor fed by three converging glass drain pipes, magnetic stir bar,
 *   color-shifting vortex shader (amber -> marine cyan), and relief-valve steam puffs
 */

export type SynthButtonAction =
  | { kind: 'pour'; from: VialIndex; to: VialIndex }
  | { kind: 'reset' }
  | { kind: 'exit' };

export type SynthSoundCue = 'hover' | 'pour' | 'equalized' | 'synthesize' | 'complete' | 'reset';

interface PushButton3D {
  action: SynthButtonAction;
  hitMesh: THREE.Mesh;
  capGroup: THREE.Group;
  capMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  restY: number;
  pressAmt: number;
  hovered: boolean;
  disabled: boolean;
  label: string;
}

interface VialColumn3D {
  index: VialIndex;
  x: number;
  maxHeight: number;
  liquidMesh: THREE.Mesh;
  liquid: LiquidMaterialHandle;
  collarLedMat: THREE.MeshStandardMaterial;
  lcd: LcdCanvas;
  /** Animated display level in ticks (smoothly interpolates toward state level). */
  displayTicks: number;
  startTicks: number;
  targetTicks: number;
  slosh: number;
  sloshDir: number;
}

interface BubbleParticle {
  vial: number; // 0..2 or 3 for reactor
  angle: number;
  radius: number;
  yNorm: number;
  speed: number;
  scale: number;
}

interface SteamPuff {
  originX: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  age: number;
  life: number;
  active: boolean;
}

const VIAL_XS: readonly [number, number, number] = [-0.3, 0, 0.3];
const VIAL_Z = -0.02;
const DECK_Y = 0.27;
const MAX_VIAL_H = 0.36;
const VIAL_INNER_R = 0.056;
const VIAL_OUTER_R = 0.066;

const AMBER_BOT = new THREE.Color(0x9c4d10);
const AMBER_TOP = new THREE.Color(0xf7b952);
const AMBER_EMI = new THREE.Color(0xe8902e);
const CYAN_BOT = new THREE.Color(0x0c6b70);
const CYAN_TOP = new THREE.Color(0x64fff0);
const CYAN_EMI = new THREE.Color(0x28e8d4);

function makeButtonCapTexture(text: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#182128';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = accentHex;
  g.lineWidth = 8;
  g.strokeRect(8, 8, 240, 112);
  g.fillStyle = '#f5f0e2';
  g.font = 'bold 42px Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Build a chamfered chassis profile via ExtrudeGeometry (angled front panel facing +Z). */
function buildChassisGeometry(): THREE.BufferGeometry {
  // 2D shape in (z, y), extruded along X, then centered
  const s = new THREE.Shape();
  s.moveTo(-0.24, 0.015);
  s.lineTo(0.24, 0.015);
  s.lineTo(0.26, 0.04);
  s.lineTo(0.26, 0.14);
  s.lineTo(0.14, DECK_Y); // angled control deck slope
  s.lineTo(-0.22, DECK_Y);
  s.lineTo(-0.24, 0.24);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.04,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  // Rotate so shape X (depth Z) maps to +Z, extrusion depth maps to X centered at 0
  geo.translate(0, 0, -0.52);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export class BioSynthesizer3D {
  readonly root = new THREE.Group();
  readonly hitMeshes: THREE.Mesh[] = [];

  private readonly mats: ChemMaterialKit;
  private readonly onSound: (cue: SynthSoundCue) => void;
  private readonly onSolved: (info: { variantId: string; moves: number }) => void;
  private readonly onExitRequested: () => void;

  private readonly dynamicGroup = new THREE.Group();
  private readonly headerLcd = new LcdCanvas(1024, 192, 0.72);
  private readonly buttons: PushButton3D[] = [];
  private readonly chamberLcds: [LcdCanvas, LcdCanvas, LcdCanvas];

  private vials: VialColumn3D[] = [];
  private bridges: [PipeFlowMaterialHandle, PipeFlowMaterialHandle] | null = null;
  private valveHandles: [THREE.Group, THREE.Group] | null = null;
  private drainPipes: PipeFlowMaterialHandle[] = [];

  private laserBar!: THREE.Group;
  private laserBeamMat!: THREE.MeshStandardMaterial;

  // Lower recessed synthesis reactor chamber
  private reactorLiquid!: LiquidMaterialHandle;
  private reactorLiquidMesh!: THREE.Mesh;
  private stirBar!: THREE.Mesh;
  private reactorLight!: THREE.PointLight;
  private topGlowLight!: THREE.PointLight;

  // Instanced micro-bubbles & synthesis steam puffs
  private bubbleMesh!: THREE.InstancedMesh;
  private bubbles: BubbleParticle[] = [];
  private steamMesh!: THREE.InstancedMesh;
  private steamPuffs: SteamPuff[] = [];
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  private state!: ChemPuzzleState;
  private phase: 'idle' | 'pouring' | 'equalized' | 'draining' | 'solved' = 'idle';
  private phaseT = 0;
  private activeBridge: 0 | 1 | -1 = -1;
  private activeBridgeDir = 1;
  private reactorFill = 0;
  private colorBlend = 0;

  constructor(opts: {
    materials: ChemMaterialKit;
    initialDef: ChemPuzzleDef;
    onSound: (cue: SynthSoundCue) => void;
    onSolved: (info: { variantId: string; moves: number }) => void;
    onExitRequested: () => void;
  }) {
    this.mats = opts.materials;
    this.onSound = opts.onSound;
    this.onSolved = opts.onSolved;
    this.onExitRequested = opts.onExitRequested;
    this.root.name = 'TAG_BioSynthesizer_BS03';

    this.chamberLcds = [
      new LcdCanvas(256, 96, 0.72),
      new LcdCanvas(256, 96, 0.72),
      new LcdCanvas(256, 96, 0.72),
    ];

    this.buildStaticChassis();
    this.buildLaserSight();
    this.buildReactorBay();
    this.buildControlDeck();
    this.buildParticles();

    this.root.add(this.dynamicGroup);
    this.loadVariant(opts.initialDef);
  }

  getState(): ChemPuzzleState {
    return this.state;
  }

  isBusy(): boolean {
    return this.phase !== 'idle' && this.phase !== 'solved';
  }

  isSolved(): boolean {
    return this.phase === 'solved';
  }

  /** Load or switch puzzle variant (A / B / C), rebuilding the 3 glass cylinders to scale. */
  loadVariant(def: ChemPuzzleDef, solved = false): void {
    this.state = new ChemPuzzleState(def);
    this.phase = solved ? 'solved' : 'idle';
    this.phaseT = 0;
    this.activeBridge = -1;
    this.reactorFill = solved ? 1 : 0;
    this.colorBlend = solved ? 1 : 0;

    this.rebuildDynamicColumns(def, solved);
    this.syncReactorVisuals();
    this.syncAllReadouts();
  }

  /** Reset current variant back to its starting levels. */
  resetBatch(): void {
    if (this.phase === 'pouring' || this.phase === 'equalized' || this.phase === 'draining') return;
    this.state.reset();
    this.phase = 'idle';
    this.phaseT = 0;
    this.activeBridge = -1;
    this.reactorFill = 0;
    this.colorBlend = 0;

    const lvls = this.state.getLevels();
    for (let i = 0; i < 3; i++) {
      const v = this.vials[i]!;
      v.displayTicks = lvls[i]!;
      v.startTicks = lvls[i]!;
      v.targetTicks = lvls[i]!;
      v.slosh = 0.65;
    }
    this.onSound('reset');
    this.syncReactorVisuals();
    this.syncAllReadouts();
  }

  /** Trigger a button action (from 3D raycast click or keyboard shortcut). */
  triggerAction(action: SynthButtonAction): void {
    const btn = this.buttons.find((b) => this.sameAction(b.action, action));
    if (btn) btn.pressAmt = 1;

    if (action.kind === 'exit') {
      if (!this.isBusy()) this.onExitRequested();
      return;
    }
    if (action.kind === 'reset') {
      if (!this.isBusy()) this.resetBatch();
      return;
    }
    if (this.phase !== 'idle') return;
    if (!this.state.canPour(action.from, action.to)) return;

    const res = this.state.pour(action.from, action.to);
    if (res.moved <= 0) return;

    this.phase = 'pouring';
    this.phaseT = 0;
    this.activeBridge = action.from === 0 || action.to === 0 ? 0 : 1;
    this.activeBridgeDir = action.to > action.from ? 1 : -1;

    for (let i = 0; i < 3; i++) {
      const v = this.vials[i]!;
      v.startTicks = v.displayTicks;
      v.targetTicks = res.levels[i]!;
    }
    this.vials[action.from]!.slosh = 0.85;
    this.vials[action.from]!.sloshDir = -this.activeBridgeDir;
    this.vials[action.to]!.slosh = 1.25;
    this.vials[action.to]!.sloshDir = this.activeBridgeDir;

    this.onSound('pour');
    this.syncAllReadouts();
  }

  /** Update hovered 3D button from raycaster hit mesh (null if nothing hovered). */
  setHoveredMesh(mesh: THREE.Object3D | null): string | null {
    let hoverLabel: string | null = null;
    for (const b of this.buttons) {
      const isNow = mesh === b.hitMesh && !b.disabled && !this.isBusy();
      if (isNow && !b.hovered) this.onSound('hover');
      b.hovered = isNow;
      if (isNow) hoverLabel = b.label;
    }
    return hoverLabel;
  }

  /** Click whichever button owns `mesh`. */
  clickMesh(mesh: THREE.Object3D | null): boolean {
    const btn = this.buttons.find((b) => b.hitMesh === mesh);
    if (!btn || btn.disabled) return false;
    this.triggerAction(btn.action);
    return true;
  }

  meshForAction(action: SynthButtonAction): THREE.Object3D | null {
    return this.buttons.find((button) => this.sameAction(button.action, action))?.hitMesh ?? null;
  }

  private sameAction(a: SynthButtonAction, b: SynthButtonAction): boolean {
    if (a.kind !== b.kind) return false;
    if (a.kind === 'pour' && b.kind === 'pour') return a.from === b.from && a.to === b.to;
    return true;
  }

  private buildStaticChassis(): void {
    // Contact shadow grounding the synthesizer on the lab benchtop
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.66), this.mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.002, 0.01);
    this.root.add(shadow);

    // 4 rubber leveling feet
    const footGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.018, 12);
    for (const [fx, fz] of [
      [-0.46, -0.2],
      [0.46, -0.2],
      [-0.46, 0.2],
      [0.46, 0.2],
    ] as const) {
      const foot = new THREE.Mesh(footGeo, this.mats.darkRubber);
      foot.position.set(fx, 0.009, fz);
      this.root.add(foot);
    }

    // Main extruded chamfered console body
    const body = new THREE.Mesh(buildChassisGeometry(), this.mats.anodizedSlate);
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);

    // Stainless top deck plate under the 3 vials
    const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.014, 0.34), this.mats.brushedSteel);
    deckPlate.position.set(0, DECK_Y + 0.006, -0.04);
    deckPlate.receiveShadow = true;
    this.root.add(deckPlate);

    // Side chrome grab rails / protective bumpers
    for (const sx of [-0.535, 0.535]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 10), this.mats.chromeTrim);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sx, 0.16, -0.02);
      this.root.add(rail);
      for (const sz of [-0.16, 0.12]) {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 8), this.mats.brushedSteel);
        stand.rotation.z = Math.PI / 2;
        stand.position.set(sx - Math.sign(sx) * 0.015, 0.16, sz);
        this.root.add(stand);
      }
    }

    // Overhead stainless instrument gantry (two vertical posts + upper header hood)
    const gantryTopY = DECK_Y + MAX_VIAL_H + 0.17;
    for (const sx of [-0.47, 0.47]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, gantryTopY - DECK_Y, 14), this.mats.brushedSteel);
      post.position.set(sx, DECK_Y + (gantryTopY - DECK_Y) / 2, -0.11);
      post.castShadow = true;
      this.root.add(post);

      // Base collar on post
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.024, 14), this.mats.anodizedSlate);
      collar.position.set(sx, DECK_Y + 0.02, -0.11);
      this.root.add(collar);

      // Relief steam vent nozzle on top of each post
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.04, 10), this.mats.brassValve);
      nozzle.position.set(sx, gantryTopY + 0.025, -0.11);
      this.root.add(nozzle);
    }

    // Upper gantry crossbar housing the main backlit digital instrument LCD
    const headerHousing = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.11), this.mats.anodizedSlate);
    headerHousing.position.set(0, gantryTopY, -0.11);
    headerHousing.castShadow = true;
    this.root.add(headerHousing);

    const headerTrim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.014, 0.12), this.mats.brushedSteel);
    headerTrim.position.set(0, gantryTopY + 0.064, -0.11);
    this.root.add(headerTrim);

    // Main backlit instrument LCD face on the upper gantry
    const lcdPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.092), this.headerLcd.material);
    lcdPlane.position.set(-0.07, gantryTopY, -0.053);
    this.root.add(lcdPlane);

    // Analog pressure gauge mounted on the upper-right shoulder of the gantry
    const gaugeGroup = new THREE.Group();
    gaugeGroup.position.set(0.37, gantryTopY, -0.052);
    const gaugeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.024, 24), this.mats.chromeTrim);
    gaugeRim.rotation.x = Math.PI / 2;
    const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.046, 24), this.mats.pressureGauge);
    gaugeFace.position.z = 0.013;
    const gaugeGlass = new THREE.Mesh(new THREE.CircleGeometry(0.047, 24), this.mats.borosilicateGlass);
    gaugeGlass.position.z = 0.016;
    gaugeGroup.add(gaugeRim, gaugeFace, gaugeGlass);
    this.root.add(gaugeGroup);

    // TAG Industries serial nameplate on the left side of the front bezel
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.06), this.mats.tagPlaque);
    plaque.position.set(-0.34, 0.082, 0.262);
    this.root.add(plaque);

    // Braided rear pressure hoses curving behind the gantry into the deck
    for (const sx of [-0.26, 0.26]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, DECK_Y + 0.01, -0.17),
        new THREE.Vector3(sx * 1.15, DECK_Y + 0.14, -0.24),
        new THREE.Vector3(sx * 1.25, gantryTopY - 0.1, -0.22),
        new THREE.Vector3(sx * 1.1, gantryTopY - 0.02, -0.14),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.011, 8, false), this.mats.darkRubber);
      this.root.add(hose);
    }

    // Practical lights owned by the hero machine (subtle amber reagent glow + lower reactor glow)
    this.topGlowLight = new THREE.PointLight(0xe8902e, 0.55, 1.5);
    this.topGlowLight.position.set(0, DECK_Y + 0.24, 0.14);
    this.root.add(this.topGlowLight);

    this.reactorLight = new THREE.PointLight(0x28e8d4, 0.0, 1.2);
    this.reactorLight.position.set(0, 0.088, 0.36);
    this.root.add(this.reactorLight);
  }

  /** Horizontal 3D cyan laser calibration sightline positioned at exact target volume height. */
  private buildLaserSight(): void {
    this.laserBar = new THREE.Group();

    this.laserBeamMat = new THREE.MeshStandardMaterial({
      color: 0x36f5d4,
      emissive: 0x36f5d4,
      emissiveIntensity: 1.85,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
    });

    // Thin horizontal laser line spanning slightly in front of the 3 cylinders
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.88, 8), this.laserBeamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 0, VIAL_Z + VIAL_OUTER_R + 0.008);
    this.laserBar.add(beam);

    // Two machined laser emitter pods sliding on the gantry posts
    for (const sx of [-0.45, 0.45]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.026, 0.16), this.mats.anodizedSlate);
      pod.position.set(sx, 0, -0.02);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 10), this.laserBeamMat);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(sx - Math.sign(sx) * 0.024, 0, VIAL_Z + VIAL_OUTER_R + 0.008);
      this.laserBar.add(pod, lens);
    }

    this.root.add(this.laserBar);
  }

  /** Lower proud-mounted synthesis reactor bay with unobstructed glass vessel, 3 converging drain tubes, and stir bar. */
  private buildReactorBay(): void {
    const bayGroup = new THREE.Group();
    bayGroup.position.set(0, 0.08, 0.278);

    // Machined dark cradle housing mounted flush against the front console face (z = 0.26)
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.115, 0.024), this.mats.darkRubber);
    backPlate.position.set(0, 0, -0.01);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.095), this.mats.brushedSteel);
    frameTop.position.set(0, 0.056, 0.022);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.014, 0.095), this.mats.brushedSteel);
    frameBot.position.set(0, -0.056, 0.022);
    bayGroup.add(backPlate, frameTop, frameBot);

    // Horizontal cylindrical borosilicate synthesis vessel (proud & unobstructed!)
    const vesselGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.34, 24, 1, true),
      this.mats.borosilicateGlass,
    );
    vesselGlass.rotation.z = Math.PI / 2;
    vesselGlass.position.set(0, 0, 0.036);
    bayGroup.add(vesselGlass);

    // Machined chrome end caps & brass clamps on the synthesis vessel
    for (const sx of [-0.175, 0.175]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.022, 20), this.mats.chromeTrim);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(sx, 0, 0.036);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 6), this.mats.brassValve);
      nut.rotation.z = Math.PI / 2;
      nut.position.set(sx + Math.sign(sx) * 0.016, 0, 0.036);
      bayGroup.add(cap, nut);
    }

    // Reactor interior fluid cylinder (scales smoothly on Y as synthesis drains into it)
    this.reactorLiquid = createLiquidMaterial({
      bottomHex: 0x8f430b,
      topHex: 0xf0a63b,
      emissiveHex: 0xd98026,
      emissiveStrength: 0.48,
    });
    const liqGeo = new THREE.BoxGeometry(0.33, 0.068, 0.062);
    this.reactorLiquidMesh = new THREE.Mesh(liqGeo, this.reactorLiquid.material);
    this.reactorLiquidMesh.position.set(0, -0.032, 0.034);
    this.reactorLiquidMesh.scale.set(1, 0.001, 1);
    this.reactorLiquidMesh.visible = false;
    bayGroup.add(this.reactorLiquidMesh);

    // Magnetic PTFE stir bar spinning inside the synthesis reactor
    this.stirBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.006, 0.038, 4, 8),
      this.mats.enamelOffWhite,
    );
    this.stirBar.rotation.z = Math.PI / 2;
    this.stirBar.position.set(0, -0.024, 0.046);
    bayGroup.add(this.stirBar);

    this.root.add(bayGroup);

    // Three curved translucent glass drain tubes routing from the console lip into the top of the synthesis vessel
    this.drainPipes = [];
    for (let i = 0; i < 3; i++) {
      const vx = VIAL_XS[i]!;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(vx, 0.145, 0.258),
        new THREE.Vector3(vx * 0.72, 0.132, 0.305),
        new THREE.Vector3(vx * 0.38, 0.122, 0.314),
      ]);
      const pipeMat = createPipeFlowMaterial(0xf4ae44);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.0075, 8, false), pipeMat.material);
      this.root.add(tube);
      this.drainPipes.push(pipeMat);
    }
  }

  /** Build the angled 3D control deck: per-chamber volume LCDs, 4 illuminated pour buttons, Reset & Step Back. */
  private buildControlDeck(): void {
    // Sit cleanly proud of the ExtrudeGeometry slope from (z=0.14, y=0.27) to (z=0.26, y=0.14)
    const slopeAngle = Math.atan2(0.13, 0.12);
    const deckGroup = new THREE.Group();
    deckGroup.position.set(0, 0.214, 0.214);
    deckGroup.rotation.x = Math.PI / 2 - slopeAngle;
    this.root.add(deckGroup);

    // Per-chamber live LCD volume readouts along the upper edge of the angled deck
    for (let i = 0; i < 3; i++) {
      const x = VIAL_XS[i]!;
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.012, 0.056), this.mats.darkRubber);
      bezel.position.set(x, 0.004, -0.048);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.172, 0.046), this.chamberLcds[i]!.material);
      screen.rotation.x = -Math.PI / 2;
      screen.position.set(x, 0.011, -0.048);
      deckGroup.add(bezel, screen);
    }

    // Helper to create a physical 3D spring-actuated illuminated push button
    const addButton = (cfg: {
      x: number;
      z: number;
      w: number;
      d: number;
      text: string;
      accent: string;
      ledHex: number;
      action: SynthButtonAction;
      label: string;
    }): void => {
      const socket = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.014, 0.014, cfg.d + 0.014), this.mats.darkRubber);
      socket.position.set(cfg.x, 0.004, cfg.z);
      deckGroup.add(socket);

      const capGroup = new THREE.Group();
      const restY = 0.015;
      capGroup.position.set(cfg.x, restY, cfg.z);

      const capTex = makeButtonCapTexture(cfg.text, cfg.accent);
      const capMat = new THREE.MeshStandardMaterial({
        map: capTex,
        emissive: 0xffffff,
        emissiveMap: capTex,
        emissiveIntensity: 0.45,
        roughness: 0.32,
        metalness: 0.18,
      });
      const sideMat = this.mats.anodizedSlate;
      const capGeo = new THREE.BoxGeometry(cfg.w, 0.018, cfg.d);
      const hitMesh = new THREE.Mesh(capGeo, [sideMat, sideMat, capMat, sideMat, sideMat, sideMat]);
      hitMesh.name = `btn_${cfg.label}`;
      capGroup.add(hitMesh);

      const ledMat = new THREE.MeshStandardMaterial({
        color: cfg.ledHex,
        emissive: cfg.ledHex,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      });
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.72, 0.004, 0.006), ledMat);
      ledStrip.position.set(0, 0.01, -cfg.d * 0.36);
      capGroup.add(ledStrip);

      deckGroup.add(capGroup);
      this.hitMeshes.push(hitMesh);
      this.buttons.push({
        action: cfg.action,
        hitMesh,
        capGroup,
        capMat,
        ledMat,
        restY,
        pressAmt: 0,
        hovered: false,
        disabled: false,
        label: cfg.label,
      });
    };

    // 4 adjacent transfer buttons right below each cylinder (1->2, 2->1, 2->3, 3->2)
    addButton({
      x: VIAL_XS[0],
      z: 0.024,
      w: 0.135,
      d: 0.056,
      text: 'POUR →',
      accent: '#f0b14b',
      ledHex: 0xf0b14b,
      action: { kind: 'pour', from: 0, to: 1 },
      label: 'Pour Chamber 01 → 02 [1]',
    });
    addButton({
      x: VIAL_XS[1] - 0.068,
      z: 0.024,
      w: 0.122,
      d: 0.056,
      text: '← POUR',
      accent: '#f0b14b',
      ledHex: 0xf0b14b,
      action: { kind: 'pour', from: 1, to: 0 },
      label: 'Pour Chamber 02 → 01 [2]',
    });
    addButton({
      x: VIAL_XS[1] + 0.068,
      z: 0.024,
      w: 0.122,
      d: 0.056,
      text: 'POUR →',
      accent: '#f0b14b',
      ledHex: 0xf0b14b,
      action: { kind: 'pour', from: 1, to: 2 },
      label: 'Pour Chamber 02 → 03 [3]',
    });
    addButton({
      x: VIAL_XS[2],
      z: 0.024,
      w: 0.135,
      d: 0.056,
      text: '← POUR',
      accent: '#f0b14b',
      ledHex: 0xf0b14b,
      action: { kind: 'pour', from: 2, to: 1 },
      label: 'Pour Chamber 03 → 02 [4]',
    });

    // Physical Reset & Step-Back hardware switches on the right shoulder of the console deck
    addButton({
      x: 0.445,
      z: -0.044,
      w: 0.088,
      d: 0.046,
      text: 'RESET',
      accent: '#e87846',
      ledHex: 0xe87846,
      action: { kind: 'reset' },
      label: 'Reset Vials [R]',
    });
    addButton({
      x: 0.445,
      z: 0.024,
      w: 0.088,
      d: 0.046,
      text: 'BACK',
      accent: '#78b4c8',
      ledHex: 0x78b4c8,
      action: { kind: 'exit' },
      label: 'Step Back [ESC]',
    });
  }

  /** Pooled InstancedMesh micro-bubbles (inside liquids) and synthesis steam puffs. */
  private buildParticles(): void {
    const bubbleGeo = new THREE.SphereGeometry(0.0038, 6, 6);
    const bubbleMat = new THREE.MeshBasicMaterial({
      color: 0xfff2cc,
      transparent: true,
      opacity: 0.72,
    });
    const count = 48;
    this.bubbleMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, count);
    this.bubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < count; i++) {
      this.bubbles.push({
        vial: i < 36 ? i % 3 : 3,
        angle: (i * 2.3999) % (Math.PI * 2),
        radius: 0.012 + ((i * 17) % 10) * 0.0036,
        yNorm: (i * 0.137) % 1,
        speed: 0.22 + ((i * 13) % 7) * 0.055,
        scale: 0.65 + ((i * 7) % 5) * 0.2,
      });
    }
    this.root.add(this.bubbleMesh);

    const steamGeo = new THREE.IcosahedronGeometry(0.024, 1);
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xbaf6f0,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const steamCount = 24;
    this.steamMesh = new THREE.InstancedMesh(steamGeo, steamMat, steamCount);
    this.steamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < steamCount; i++) {
      this.steamPuffs.push({
        originX: i % 2 === 0 ? -0.47 : 0.47,
        x: 0,
        y: -10,
        z: -0.11,
        vy: 0.22,
        age: 0,
        life: 1.2,
        active: false,
      });
    }
    this.root.add(this.steamMesh);
  }

  /** Rebuild the 3 proportionally scaled glass columns, etched ticks, instanced flange bolts, and bridge pipes. */
  private rebuildDynamicColumns(def: ChemPuzzleDef, solved: boolean): void {
    while (this.dynamicGroup.children.length > 0) {
      const obj = this.dynamicGroup.children.pop()!;
      this.dynamicGroup.remove(obj);
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const m = obj.material;
        if (m instanceof THREE.MeshBasicMaterial && m.map) {
          m.map.dispose();
          m.dispose();
        }
      }
    }
    this.vials = [];

    const maxCap = Math.max(...def.capacities);
    const meterPerTick = MAX_VIAL_H / maxCap;
    const baseY = DECK_Y + 0.032;

    // Position the 3D laser calibration bar at exact target liquid height!
    const targetH = this.state.target * meterPerTick;
    this.laserBar.position.y = baseY + targetH;

    // Instanced hex flange bolts across all 3 pedestals (6 bolts x 3 pedestals x 2 rings = 36 bolts, 1 draw call!)
    const boltGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 6);
    const boltMesh = new THREE.InstancedMesh(boltGeo, this.mats.chromeTrim, 36);
    let boltIdx = 0;

    const heights: number[] = [];
    for (let i = 0; i < 3; i++) {
      const idx = i as VialIndex;
      const cap = def.capacities[idx];
      const colH = cap * meterPerTick;
      heights.push(colH);
      const x = VIAL_XS[idx];

      // Machined stainless base flange & collar LED ring
      const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.09, 0.024, 24), this.mats.brushedSteel);
      baseFlange.position.set(x, DECK_Y + 0.022, VIAL_Z);
      baseFlange.castShadow = true;
      baseFlange.receiveShadow = true;
      this.dynamicGroup.add(baseFlange);

      const collarLedMat = new THREE.MeshStandardMaterial({
        color: 0xf0a642,
        emissive: 0xf0a642,
        emissiveIntensity: 1.2,
        roughness: 0.25,
      });
      const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.0042, 8, 28), collarLedMat);
      ledRing.rotation.x = Math.PI / 2;
      ledRing.position.set(x, DECK_Y + 0.034, VIAL_Z);
      this.dynamicGroup.add(ledRing);

      // Top stainless cap flange
      const topFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.082, 0.024, 24), this.mats.brushedSteel);
      topFlange.position.set(x, baseY + colH + 0.012, VIAL_Z);
      topFlange.castShadow = true;
      this.dynamicGroup.add(topFlange);

      // Top brass vent fitting
      const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.028, 12), this.mats.brassValve);
      fitting.position.set(x, baseY + colH + 0.034, VIAL_Z);
      this.dynamicGroup.add(fitting);

      // Populate instanced bolts around base and top rings
      for (const ringY of [DECK_Y + 0.035, baseY + colH + 0.025]) {
        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2 + 0.25;
          this.tmpMatrix.makeTranslation(
            x + Math.cos(ang) * 0.072,
            ringY,
            VIAL_Z + Math.sin(ang) * 0.072,
          );
          boltMesh.setMatrixAt(boltIdx++, this.tmpMatrix);
        }
      }

      // Outer borosilicate glass cylinder
      const glassCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(VIAL_OUTER_R, VIAL_OUTER_R, colH, 28, 1, true),
        this.mats.borosilicateGlass,
      );
      glassCyl.position.set(x, baseY + colH / 2, VIAL_Z);
      this.dynamicGroup.add(glassCyl);

      // Etched white graduation scale overlay cylinder (rotated so u=0.5 faces +Z camera!)
      const scaleTex = createGraduatedGlassTexture(cap, this.state.target, def.stepUnit);
      const scaleMat = new THREE.MeshBasicMaterial({
        map: scaleTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.92,
      });
      const scaleCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(VIAL_OUTER_R + 0.0012, VIAL_OUTER_R + 0.0012, colH, 28, 1, true),
        scaleMat,
      );
      scaleCyl.position.set(x, baseY + colH / 2, VIAL_Z);
      scaleCyl.rotation.y = Math.PI;
      this.dynamicGroup.add(scaleCyl);

      // Dynamic volumetric liquid column (rich hydrothermal amber, crisp non-washed glow)
      const liquid = createLiquidMaterial({
        bottomHex: 0x7c3608,
        topHex: 0xf2a538,
        emissiveHex: 0xd97b1e,
        emissiveStrength: 0.36,
      });
      const liqGeo = new THREE.CylinderGeometry(VIAL_INNER_R, VIAL_INNER_R, 1, 24, 6);
      const liquidMesh = new THREE.Mesh(liqGeo, liquid.material);
      const initLvl = solved ? 0 : def.initial[idx];
      liquidMesh.position.set(x, baseY, VIAL_Z);
      this.dynamicGroup.add(liquidMesh);

      this.vials.push({
        index: idx,
        x,
        maxHeight: colH,
        liquidMesh,
        liquid,
        collarLedMat,
        lcd: this.chamberLcds[idx],
        displayTicks: initLvl,
        startTicks: initLvl,
        targetTicks: initLvl,
        slosh: 0,
        sloshDir: 1,
      });
    }
    boltMesh.instanceMatrix.needsUpdate = true;
    this.dynamicGroup.add(boltMesh);

    // Build two curved glass transfer bridge tubes connecting Vial 0<->1 and Vial 1<->2 + brass butterfly valves
    const bridgeMats: PipeFlowMaterialHandle[] = [];
    const valveGroups: THREE.Group[] = [];
    for (let b = 0; b < 2; b++) {
      const x0 = VIAL_XS[b]!;
      const x1 = VIAL_XS[b + 1]!;
      const y0 = baseY + heights[b]! + 0.036;
      const y1 = baseY + heights[b + 1]! + 0.036;
      const peakY = Math.max(y0, y1) + 0.055;
      const midX = (x0 + x1) / 2;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, y0, VIAL_Z),
        new THREE.Vector3(x0 + 0.04, peakY, VIAL_Z),
        new THREE.Vector3(midX, peakY + 0.008, VIAL_Z),
        new THREE.Vector3(x1 - 0.04, peakY, VIAL_Z),
        new THREE.Vector3(x1, y1, VIAL_Z),
      ]);
      const pipeMat = createPipeFlowMaterial(0xf7b952);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.012, 10, false), pipeMat.material);
      this.dynamicGroup.add(pipe);
      bridgeMats.push(pipeMat);

      // Machined brass butterfly valve body + rotating lever at bridge apex
      const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.036, 14), this.mats.brassValve);
      valveBody.rotation.z = Math.PI / 2;
      valveBody.position.set(midX, peakY + 0.008, VIAL_Z);
      this.dynamicGroup.add(valveBody);

      const handlePivot = new THREE.Group();
      handlePivot.position.set(midX, peakY + 0.008, VIAL_Z + 0.02);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.01, 0.008), this.mats.brassValve);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 10), this.mats.anodizedSlate);
      knob.position.set(0.022, 0, 0);
      handlePivot.add(lever, knob);
      this.dynamicGroup.add(handlePivot);
      valveGroups.push(handlePivot);
    }
    this.bridges = [bridgeMats[0]!, bridgeMats[1]!];
    this.valveHandles = [valveGroups[0]!, valveGroups[1]!];

    this.syncColumnLiquids();
  }

  private syncColumnLiquids(): void {
    const baseY = DECK_Y + 0.032;
    for (const v of this.vials) {
      const cap = this.state.def.capacities[v.index];
      const frac = Math.max(0, Math.min(1, v.displayTicks / cap));
      const h = frac * (v.maxHeight - 0.008);
      if (h < 0.002) {
        v.liquidMesh.visible = false;
      } else {
        v.liquidMesh.visible = true;
        v.liquidMesh.scale.set(1, h, 1);
        v.liquidMesh.position.y = baseY + h / 2 + 0.003;
      }
    }
  }

  private syncReactorVisuals(): void {
    const fill = Math.max(0, Math.min(1, this.reactorFill));
    if (fill < 0.005) {
      this.reactorLiquidMesh.visible = false;
      this.reactorLight.intensity = 0;
    } else {
      this.reactorLiquidMesh.visible = true;
      this.reactorLiquidMesh.scale.set(1, fill, 1);
      this.reactorLiquidMesh.position.y = -0.034 + (fill * 0.068) / 2;

      const c = this.colorBlend;
      this.reactorLiquid.uniforms.uColorBottom.value.copy(AMBER_BOT).lerp(CYAN_BOT, c);
      this.reactorLiquid.uniforms.uColorTop.value.copy(AMBER_TOP).lerp(CYAN_TOP, c);
      this.reactorLiquid.uniforms.uEmissiveColor.value.copy(AMBER_EMI).lerp(CYAN_EMI, c);
      this.reactorLiquid.uniforms.uEmissiveStrength.value = 0.45 + c * 0.55;
      this.reactorLight.color.copy(AMBER_EMI).lerp(CYAN_EMI, c);
      this.reactorLight.intensity = fill * (0.55 + c * 0.65);
    }
  }

  private syncAllReadouts(): void {
    const def = this.state.def;
    const lvls = this.state.getLevels();
    const targetMl = this.state.target * def.stepUnit;
    const matched = lvls.filter((v) => v === this.state.target).length;

    // Header LCD on the upper gantry
    this.headerLcd.redraw((g, w, h) => {
      g.fillStyle = '#071217';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = this.phase === 'solved' ? '#4cffb8' : '#d9852c';
      g.lineWidth = 6;
      g.strokeRect(4, 4, w - 8, h - 8);

      g.fillStyle = '#8cb4c2';
      g.font = 'bold 26px Consolas, monospace';
      g.fillText(`${def.variantLabel}  ·  J. BURRILL LAB B CALIBRATION`, 28, 44);

      g.fillStyle = '#f2f7f9';
      g.font = 'bold 42px Consolas, monospace';
      g.fillText(def.compoundName, 28, 98);

      let statusText = `EQUALIZE ALL 3 CHAMBERS TO ${targetMl} ${def.unit}  (${matched}/3 AT TARGET)`;
      let statusCol = '#ffc970';
      if (this.phase === 'pouring') {
        statusText = `TRANSFERRING REAGENT...  (TRANSFERS: ${this.state.getMoves()})`;
        statusCol = '#ffdc8f';
      } else if (this.phase === 'equalized') {
        statusText = '1:1:1 RATIO LOCKED — OPENING DRAIN MANIFOLD...';
        statusCol = '#66ffca';
      } else if (this.phase === 'draining') {
        statusText = 'SYNTHESIZING HYDROTHERMAL ENZYME CATALYST...';
        statusCol = '#58fff0';
      } else if (this.phase === 'solved') {
        statusText = `SYNTHESIS COMPLETE IN ${this.state.getMoves()} TRANSFERS — BATCH READY`;
        statusCol = '#52ffb0';
      }
      g.fillStyle = statusCol;
      g.font = 'bold 28px Consolas, monospace';
      g.fillText(statusText, 28, 154);
    });

    // Individual chamber LCDs and stainless collar LEDs
    for (let i = 0; i < 3; i++) {
      const idx = i as VialIndex;
      const v = this.vials[idx];
      if (!v) continue;
      const shownTicks = this.phase === 'draining' || this.phase === 'solved' ? 0 : lvls[idx];
      const atTarget = this.phase === 'solved' || lvls[idx] === this.state.target;
      const capMl = def.capacities[idx] * def.stepUnit;
      const curMl = shownTicks * def.stepUnit;

      v.collarLedMat.color.setHex(atTarget ? 0x4cffb2 : 0xf0a642);
      v.collarLedMat.emissive.setHex(atTarget ? 0x4cffb2 : 0xf0a642);

      v.lcd.redraw((g, w, h) => {
        g.fillStyle = atTarget ? '#072219' : '#10181d';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = atTarget ? '#4cffb2' : '#556c78';
        g.lineWidth = 4;
        g.strokeRect(3, 3, w - 6, h - 6);
        g.fillStyle = '#8ea6b2';
        g.font = 'bold 20px Consolas, monospace';
        g.textAlign = 'center';
        g.fillText(def.vialLabels[idx], w / 2, 28);
        g.fillStyle = atTarget ? '#6effc4' : '#ffd285';
        g.font = 'bold 34px Consolas, monospace';
        g.fillText(`${curMl} / ${capMl} ${def.unit}`, w / 2, 72);
      });
    }

    // Update 3D hardware button disabled states & LED colors
    const busy = this.isBusy();
    for (const b of this.buttons) {
      if (b.action.kind === 'pour') {
        b.disabled = busy || this.phase === 'solved' || !this.state.canPour(b.action.from, b.action.to);
      } else if (b.action.kind === 'reset') {
        b.disabled = busy || (this.phase !== 'solved' && this.state.getMoves() === 0);
      } else {
        b.disabled = busy;
      }
      b.capMat.emissiveIntensity = b.disabled ? 0.08 : 0.45;
      b.ledMat.emissiveIntensity = b.disabled ? 0.12 : 1.5;
    }
  }

  private spawnSteamBurst(): void {
    const gantryTopY = DECK_Y + MAX_VIAL_H + 0.22;
    for (const p of this.steamPuffs) {
      p.active = true;
      p.age = Math.random() * 0.25;
      p.life = 0.8 + Math.random() * 0.7;
      p.x = p.originX + (Math.random() - 0.5) * 0.03;
      p.y = gantryTopY;
      p.z = -0.11 + (Math.random() - 0.5) * 0.03;
      p.vy = 0.24 + Math.random() * 0.2;
    }
  }

  /** Advance all 3D fluid animations, valve rotations, micro-bubbles, stir bar, and synthesis transitions. */
  update(dt: number, elapsed: number): void {
    // 1. State machine animations
    if (this.phase === 'pouring') {
      this.phaseT += dt / 0.42;
      const t = Math.min(1, this.phaseT);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      for (const v of this.vials) {
        v.displayTicks = v.startTicks + (v.targetTicks - v.startTicks) * ease;
      }
      this.syncColumnLiquids();

      if (t >= 1) {
        this.activeBridge = -1;
        if (this.state.isSolved()) {
          this.phase = 'equalized';
          this.phaseT = 0;
          this.onSound('equalized');
          this.syncAllReadouts();
        } else {
          this.phase = 'idle';
          this.syncAllReadouts();
        }
      }
    } else if (this.phase === 'equalized') {
      this.phaseT += dt;
      if (this.phaseT >= 0.48) {
        this.phase = 'draining';
        this.phaseT = 0;
        for (const v of this.vials) {
          v.startTicks = v.displayTicks;
          v.targetTicks = 0;
          v.slosh = 0.7;
        }
        this.onSound('synthesize');
        this.syncAllReadouts();
      }
    } else if (this.phase === 'draining') {
      this.phaseT += dt / 1.35;
      const t = Math.min(1, this.phaseT);
      const ease = t * t * (3 - 2 * t);
      for (const v of this.vials) {
        v.displayTicks = v.startTicks * (1 - ease);
      }
      this.reactorFill = ease;
      this.colorBlend = Math.max(0, (t - 0.35) / 0.65);
      this.syncColumnLiquids();
      this.syncReactorVisuals();

      if (t >= 1) {
        this.phase = 'solved';
        this.phaseT = 0;
        this.reactorFill = 1;
        this.colorBlend = 1;
        this.syncReactorVisuals();
        this.syncAllReadouts();
        this.spawnSteamBurst();
        this.onSound('complete');
        this.onSolved({
          variantId: this.state.def.id,
          moves: this.state.getMoves(),
        });
      }
    }

    // 2. Shader uniforms (sloshing liquids, bridge pulses, drain pipes)
    for (const v of this.vials) {
      v.slosh = Math.max(0, v.slosh - dt * 1.45);
      v.liquid.uniforms.uTime.value = elapsed;
      v.liquid.uniforms.uSlosh.value = v.slosh;
      v.liquid.uniforms.uSloshDir.value = v.sloshDir;
    }

    this.reactorLiquid.uniforms.uTime.value = elapsed;
    this.reactorLiquid.uniforms.uSwirl.value =
      this.phase === 'draining' ? 1.0 : this.phase === 'solved' ? 0.55 : 0;

    if (this.bridges && this.valveHandles) {
      for (let b = 0; b < 2; b++) {
        const active = this.phase === 'pouring' && this.activeBridge === b;
        const handle = this.bridges[b]!;
        handle.uniforms.uTime.value = elapsed;
        handle.uniforms.uFlowActive.value += ((active ? 1 : 0) - handle.uniforms.uFlowActive.value) * Math.min(1, dt * 14);
        handle.uniforms.uFlowDir.value = this.activeBridgeDir;

        const targetRot = active ? Math.PI / 2 : 0;
        const lever = this.valveHandles[b]!;
        lever.rotation.z += (targetRot - lever.rotation.z) * Math.min(1, dt * 12);
      }
    }

    for (const dp of this.drainPipes) {
      dp.uniforms.uTime.value = elapsed;
      const targetFlow = this.phase === 'draining' ? 1 : 0;
      dp.uniforms.uFlowActive.value += (targetFlow - dp.uniforms.uFlowActive.value) * Math.min(1, dt * 10);
      dp.uniforms.uFlowDir.value = 1;
    }

    // Laser calibration bar subtly dims after synthesis completes
    const laserTargetOpacity = this.phase === 'draining' || this.phase === 'solved' ? 0.14 : 0.78;
    this.laserBeamMat.opacity += (laserTargetOpacity - this.laserBeamMat.opacity) * Math.min(1, dt * 6);

    // Magnetic stir bar spins fast during synthesis and gently idles when batch is ready
    const stirSpeed = this.phase === 'draining' ? 16 : this.phase === 'solved' ? 5.5 : 0;
    this.stirBar.rotation.y += stirSpeed * dt;

    // 3. Spring-animate 3D push buttons & hover glow
    for (const b of this.buttons) {
      b.pressAmt = Math.max(0, b.pressAmt - dt * 5.5);
      const hoverDip = b.hovered && !b.disabled ? 0.0022 : 0;
      b.capGroup.position.y = b.restY - hoverDip - b.pressAmt * 0.0065;
      if (!b.disabled) {
        const targetEmi = b.hovered ? 0.92 : 0.45;
        b.capMat.emissiveIntensity += (targetEmi - b.capMat.emissiveIntensity) * Math.min(1, dt * 14);
        b.ledMat.emissiveIntensity = b.hovered ? 2.6 : 1.4;
      }
    }

    // 4. Update instanced micro-bubbles inside vials & synthesis reactor
    const baseY = DECK_Y + 0.036;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i]!;
      const speedBoost = this.phase === 'draining' ? 2.6 : this.phase === 'pouring' ? 1.7 : 1.0;
      b.yNorm = (b.yNorm + b.speed * speedBoost * dt) % 1;

      if (b.vial < 3) {
        const col = this.vials[b.vial];
        const cap = this.state.def.capacities[b.vial as VialIndex];
        const liqH = col ? (col.displayTicks / cap) * (col.maxHeight - 0.014) : 0;
        if (!col || liqH < 0.02) {
          this.tmpScale.setScalar(0.0001);
          this.tmpPos.set(0, -10, 0);
        } else {
          const ang = b.angle + elapsed * 0.6;
          this.tmpPos.set(
            col.x + Math.cos(ang) * b.radius,
            baseY + b.yNorm * liqH,
            VIAL_Z + Math.sin(ang) * b.radius,
          );
          this.tmpScale.setScalar(b.scale * (0.6 + 0.4 * Math.sin(b.yNorm * Math.PI)));
        }
      } else {
        if (this.reactorFill < 0.15) {
          this.tmpScale.setScalar(0.0001);
          this.tmpPos.set(0, -10, 0);
        } else {
          const swirlX = Math.sin(b.angle + elapsed * 3.5) * 0.13;
          const swirlZ = Math.cos(b.angle + elapsed * 3.5) * 0.018;
          this.tmpPos.set(swirlX, 0.056 + b.yNorm * 0.05 * this.reactorFill, 0.312 + swirlZ);
          this.tmpScale.setScalar(b.scale * 1.15);
        }
      }
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.bubbleMesh.setMatrixAt(i, this.tmpMatrix);
    }
    this.bubbleMesh.instanceMatrix.needsUpdate = true;

    // 5. Update synthesis relief-valve steam puffs
    for (let i = 0; i < this.steamPuffs.length; i++) {
      const p = this.steamPuffs[i]!;
      if (!p.active) {
        this.tmpScale.setScalar(0.0001);
        this.tmpPos.set(0, -10, 0);
      } else {
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          this.tmpScale.setScalar(0.0001);
          this.tmpPos.set(0, -10, 0);
        } else {
          const t = p.age / p.life;
          p.y += p.vy * dt;
          p.x += Math.sin(elapsed * 4 + i) * 0.04 * dt;
          this.tmpPos.set(p.x, p.y, p.z);
          this.tmpScale.setScalar((0.5 + t * 1.8) * (1 - t * 0.65));
        }
      }
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.steamMesh.setMatrixAt(i, this.tmpMatrix);
    }
    this.steamMesh.instanceMatrix.needsUpdate = true;

    // Subtle reagent glow breathing
    const amberRemain = this.vials.reduce((acc, v) => acc + v.displayTicks, 0) / (this.state.target * 3);
    this.topGlowLight.intensity = Math.max(0.12, amberRemain * (0.48 + 0.08 * Math.sin(elapsed * 2.4)));
  }
}
