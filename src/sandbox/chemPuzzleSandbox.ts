import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { getChemPuzzle } from '../game/chemPuzzle.ts';
import { SAMPLE_URLS } from '../audio/sounds.ts';
import { requestNativePointerLock } from '../core/pointerLock.ts';
import { createChemMaterialKit } from './chem/materials.ts';
import { BENCH_TOP_Y, BENCH_Z, buildLabRoom } from './chem/labRoom.ts';
import { BioSynthesizer3D, type SynthSoundCue } from './chem/synthesizerModel.ts';

/**
 * Full-3D playable test sandbox for Josh Burrill's TAG Bio-Synthesizer BS-03:
 *   /sandbox/chem-puzzle.html (dev server only)
 *
 * Upgraded under `threejs-aaa-graphics-builder`:
 * - Authored multi-part 3D hero synthesizer + layered Thalassa Port Intake Bio-Prep 02 lab bay
 * - Smooth 3D camera zoom on `[E]` right into the apparatus (no flat 2D modal blocking the world)
 * - Direct raycast hover & click on physical 3D spring-actuated valve switches (+ keyboard 1-4 / R / Esc)
 * - Disciplined EffectComposer post chain (UnrealBloomPass at threshold 0.92 + subtle vignette + OutputPass)
 */

type ChemSampleKey =
  | 'chemHover'
  | 'chemPour'
  | 'chemReset'
  | 'chemEqualized'
  | 'chemSynthesize'
  | 'chemComplete'
  | 'chemAmbience';

type ChemAudioGroup = 'ui' | 'sfx' | 'ambience';

const CUE_TO_SAMPLE: Record<SynthSoundCue, { name: ChemSampleKey; group: ChemAudioGroup; gain: number; pitchJitter: number }> = {
  hover: { name: 'chemHover', group: 'ui', gain: 0.55, pitchJitter: 0.04 },
  pour: { name: 'chemPour', group: 'sfx', gain: 0.95, pitchJitter: 0.035 },
  reset: { name: 'chemReset', group: 'sfx', gain: 0.85, pitchJitter: 0.02 },
  equalized: { name: 'chemEqualized', group: 'sfx', gain: 0.85, pitchJitter: 0 },
  synthesize: { name: 'chemSynthesize', group: 'sfx', gain: 0.95, pitchJitter: 0 },
  complete: { name: 'chemComplete', group: 'sfx', gain: 0.9, pitchJitter: 0 },
};

/**
 * Web Audio player backed by ElevenLabs samples registered in `src/audio/sounds/chemSynth.ts`.
 * Maintains separate `ui`, `sfx`, and `ambience` gain groups (`threejs-audio-generator` workflow),
 * unlocks on first user gesture, fades in the seamless `chemAmbience` bed, and pauses/resumes on tab visibility.
 */
class SynthAudio {
  private ctx: AudioContext | null = null;
  private groups: Record<ChemAudioGroup, GainNode> | null = null;
  private buffers = new Map<ChemSampleKey, AudioBuffer[]>();
  private loadingPromise: Promise<void> | null = null;
  private ambienceStarted = false;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private lastVariant = new Map<ChemSampleKey, number>();

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      const master = this.ctx.createGain();
      master.gain.value = 0.95;
      master.connect(this.ctx.destination);

      const ui = this.ctx.createGain();
      ui.gain.value = 0.5;
      ui.connect(master);

      const sfx = this.ctx.createGain();
      sfx.gain.value = 0.95;
      sfx.connect(master);

      const ambience = this.ctx.createGain();
      ambience.gain.value = 0.0001;
      ambience.connect(master);

      this.groups = { ui, sfx, ambience };
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** Unlock Web Audio on first user interaction, decode all registered ElevenLabs MP3s, and start lab ambience. */
  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.loadingPromise) {
      this.loadingPromise = this.loadAll(ctx);
    }
    void this.loadingPromise.then(() => this.startAmbience());
  }

  private async loadAll(ctx: AudioContext): Promise<void> {
    const names: ChemSampleKey[] = [
      'chemHover',
      'chemPour',
      'chemReset',
      'chemEqualized',
      'chemSynthesize',
      'chemComplete',
      'chemAmbience',
    ];
    await Promise.all(
      names.map(async (name) => {
        const entry = SAMPLE_URLS[name];
        const urls = typeof entry === 'string' ? [entry] : [...entry];
        const decoded: AudioBuffer[] = [];
        for (const rel of urls) {
          try {
            const res = await fetch(`/${rel}`);
            if (!res.ok) continue;
            const raw = await res.arrayBuffer();
            decoded.push(await ctx.decodeAudioData(raw));
          } catch {
            // Non-fatal: skip unreadable sample
          }
        }
        if (decoded.length > 0) this.buffers.set(name, decoded);
      }),
    );
  }

  private startAmbience(): void {
    if (this.ambienceStarted || !this.ctx || !this.groups) return;
    const list = this.buffers.get('chemAmbience');
    const buf = list?.[0];
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.groups.ambience);
    src.start();
    const now = this.ctx.currentTime;
    this.groups.ambience.gain.cancelScheduledValues(now);
    this.groups.ambience.gain.setValueAtTime(0.0001, now);
    this.groups.ambience.gain.exponentialRampToValueAtTime(0.28, now + 1.4);
    this.ambienceSource = src;
    this.ambienceStarted = true;
  }

  play(cue: SynthSoundCue): void {
    this.unlock();
    const ctx = this.ctx;
    const groups = this.groups;
    if (!ctx || !groups) return;

    const cfg = CUE_TO_SAMPLE[cue];
    const list = this.buffers.get(cfg.name);
    if (!list || list.length === 0) return;

    let pick = 0;
    if (list.length > 1) {
      const prev = this.lastVariant.get(cfg.name) ?? -1;
      pick = (prev + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
      this.lastVariant.set(cfg.name, pick);
    }

    const src = ctx.createBufferSource();
    src.buffer = list[pick]!;
    if (cfg.pitchJitter > 0) {
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * cfg.pitchJitter;
    }
    const g = ctx.createGain();
    g.gain.value = cfg.gain;
    src.connect(g).connect(groups[cfg.group]);
    src.start();
  }

  get loadedCount(): number {
    let n = 0;
    for (const list of this.buffers.values()) n += list.length;
    return n;
  }

  get isAmbiencePlaying(): boolean {
    return this.ambienceSource !== null && this.ambienceStarted;
  }
}

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.36 },
    uSize: { value: 0.84 },
  },
  vertexShader: `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uStrength, uSize; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(0.5));
      c.rgb *= mix(1.0, smoothstep(uSize, uSize - 0.42, d), uStrength);
      gl_FragColor = c;
    }`,
};

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const crosshairEl = document.querySelector<HTMLElement>('#crosshair')!;
  const promptEl = document.querySelector<HTMLElement>('#prompt')!;
  const promptKeyEl = document.querySelector<HTMLElement>('#prompt-key')!;
  const promptTextEl = document.querySelector<HTMLElement>('#prompt-text')!;
  const diagEl = document.querySelector<HTMLElement>('#diag')!;
  const variantButtons = [...document.querySelectorAll<HTMLButtonElement>('#topbar .tb-btn')];

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x091016);
  scene.fog = new THREE.FogExp2(0x091016, 0.068);

  // Neutral studio PMREM environment calibrated for rich industrial steel/glass contrast without haze
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  // Disciplined 3-point + practical lighting rig (1 shadow caster <= 1024px)
  const hemi = new THREE.HemisphereLight(0x9fc2d4, 0x10161c, 0.32);
  scene.add(hemi);

  const keySpot = new THREE.SpotLight(0xfff1dc, 4.4, 8.5, Math.PI / 3.2, 0.52, 1.5);
  keySpot.position.set(0.26, 2.75, -0.32);
  keySpot.target.position.set(0, BENCH_TOP_Y + 0.3, BENCH_Z);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(1024, 1024);
  keySpot.shadow.bias = -0.0005;
  keySpot.shadow.normalBias = 0.015;
  keySpot.shadow.camera.near = 0.4;
  keySpot.shadow.camera.far = 7.5;
  scene.add(keySpot, keySpot.target);

  // Cool marine-lab rim light separating stainless & glass silhouettes from the tiled back wall
  const rimLight = new THREE.DirectionalLight(0x7acae0, 0.52);
  rimLight.position.set(-2.4, 2.2, -2.1);
  scene.add(rimLight);

  // Build shared PBR material kit, layered lab room, and 3D hero Bio-Synthesizer BS-03
  const mats = createChemMaterialKit();
  buildLabRoom(scene, mats);

  const audio = new SynthAudio();
  window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
  window.addEventListener('keydown', () => audio.unlock(), { passive: true });
  let selectedVariant = 0;
  let mode: 'walk' | 'operate' = 'walk';
  let camBlend = 0; // 0 = first-person walk, 1 = close-up macro operation
  let autoExitTimer = -1;

  const synth = new BioSynthesizer3D({
    materials: mats,
    initialDef: getChemPuzzle('ep02_josh_synth', selectedVariant),
    onSound: (cue) => audio.play(cue),
    onSolved: ({ variantId, moves }) => {
      autoExitTimer = 1.65;
      diagEl.textContent = `SYNTHESIZED ${variantId.toUpperCase()} IN ${moves} TRANSFERS`;
    },
    onExitRequested: () => {
      exitOperate();
    },
  });
  synth.root.position.set(0, BENCH_TOP_Y, BENCH_Z + 0.04);
  scene.add(synth.root);

  const interactTarget = new THREE.Vector3(0, BENCH_TOP_Y + 0.38, BENCH_Z + 0.04);

  // Camera & post-processing chain (UnrealBloomPass threshold 0.92 + subtle vignette + OutputPass)
  const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.04, 40);
  const walkPos = new THREE.Vector3(0, 1.54, 0.25);
  let walkYaw = 0;
  let walkPitch = -0.14;

  // Hero macro camera framing the entire 3D synthesizer cleanly (gantry LCD, 3 vials, 3D deck buttons, lower reactor)
  const opBasePos = new THREE.Vector3(0, BENCH_TOP_Y + 0.56, BENCH_Z + 1.24);
  const opBaseLook = new THREE.Vector3(0, BENCH_TOP_Y + 0.4, BENCH_Z + 0.04);
  const tmpWalkLook = new THREE.Vector3();
  const tmpCamPos = new THREE.Vector3();
  const tmpCamLook = new THREE.Vector3();

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.2, 0.22, 1.25);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(VignetteShader));
  composer.addPass(new OutputPass());

  // Interaction state
  const keys = new Set<string>();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(0, 0);
  let hoveredLabel: string | null = null;

  const enterOperate = (): void => {
    if (mode === 'operate') return;
    if (document.pointerLockElement) document.exitPointerLock();
    if (synth.isSolved()) synth.resetBatch();
    mode = 'operate';
    autoExitTimer = -1;
    crosshairEl.classList.add('hidden');
  };

  const exitOperate = (): void => {
    if (mode === 'walk') return;
    mode = 'walk';
    autoExitTimer = -1;
    hoveredLabel = null;
    synth.setHoveredMesh(null);
    canvas.classList.remove('hovering-btn');
    crosshairEl.classList.remove('hidden');
  };

  const canInteractWalk = (): boolean => {
    if (mode !== 'walk') return false;
    if (walkPos.distanceTo(interactTarget) > 3.2) return false;
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(walkPitch, walkYaw, 0, 'YXZ'));
    const toMachine = interactTarget.clone().sub(walkPos).normalize();
    return fwd.dot(toMachine) > 0.68;
  };

  // Batch variant switcher
  const loadVariant = (val: string): void => {
    selectedVariant = val === 'random' ? Math.floor(Math.random() * 3) : Number(val);
    const def = getChemPuzzle('ep02_josh_synth', selectedVariant);
    synth.loadVariant(def, false);
    autoExitTimer = -1;
    for (const b of variantButtons) {
      b.classList.toggle('active', b.dataset['variant'] === val);
    }
  };
  for (const b of variantButtons) {
    b.addEventListener('click', () => loadVariant(b.dataset['variant'] ?? '0'));
  }

  // Pointer & raycast controls
  canvas.addEventListener('pointermove', (e) => {
    pointerNdc.x = (e.clientX / innerWidth) * 2 - 1;
    pointerNdc.y = -(e.clientY / innerHeight) * 2 + 1;

    if (mode === 'walk' && document.pointerLockElement === canvas) {
      walkYaw -= e.movementX * 0.0022;
      walkPitch = Math.max(-1.05, Math.min(1.05, walkPitch - e.movementY * 0.0022));
    }
  });

  canvas.addEventListener('click', () => {
    if (mode === 'operate') {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(synth.hitMeshes, false);
      if (hits.length > 0) {
        synth.clickMesh(hits[0]!.object);
      }
      return;
    }
    if (document.pointerLockElement !== canvas) {
      requestNativePointerLock(canvas);
    }
  });

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.repeat) return;

    if (mode === 'walk') {
      if (e.code === 'KeyE' && canInteractWalk()) {
        e.preventDefault();
        enterOperate();
      }
      return;
    }

    // Operating keyboard shortcuts mirror the 3D switches on the control deck
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!synth.isBusy()) exitOperate();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      synth.triggerAction({ kind: 'reset' });
    } else if (e.code === 'Digit1') {
      synth.triggerAction({ kind: 'pour', from: 0, to: 1 });
    } else if (e.code === 'Digit2') {
      synth.triggerAction({ kind: 'pour', from: 1, to: 0 });
    } else if (e.code === 'Digit3') {
      synth.triggerAction({ kind: 'pour', from: 1, to: 2 });
    } else if (e.code === 'Digit4') {
      synth.triggerAction({ kind: 'pour', from: 2, to: 1 });
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  window.addEventListener('resize', () => {
    const curDpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(curDpr);
    renderer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(curDpr);
    composer.setSize(innerWidth, innerHeight);
  });

  // Expose live diagnostics & state hook for QA verification scripts
  (window as unknown as Record<string, unknown>)['__chemSandbox'] = {
    get mode() {
      return mode;
    },
    get levels() {
      return synth.getState().getLevels();
    },
    get solved() {
      return synth.isSolved();
    },
    get metrics() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        dpr,
      };
    },
    get audio() {
      return {
        loadedCount: audio.loadedCount,
        ambiencePlaying: audio.isAmbiencePlaying,
      };
    },
    enterOperate,
    exitOperate,
    pour(from: 0 | 1 | 2, to: 0 | 1 | 2) {
      synth.triggerAction({ kind: 'pour', from, to });
    },
  };

  const clock = new THREE.Clock();
  const moveDir = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  let diagAccum = 0;

  const tick = (): void => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;

    // 1. Walk movement when in free-roam mode
    if (mode === 'walk') {
      moveDir.set(0, 0, 0);
      const fwd = new THREE.Vector3(-Math.sin(walkYaw), 0, -Math.cos(walkYaw));
      rightVec.set(Math.cos(walkYaw), 0, -Math.sin(walkYaw));
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveDir.add(fwd);
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveDir.sub(fwd);
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveDir.add(rightVec);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDir.sub(rightVec);
      if (moveDir.lengthSq() > 0) {
        moveDir.normalize().multiplyScalar(2.4 * dt);
        walkPos.add(moveDir);
        walkPos.x = Math.max(-2.9, Math.min(2.9, walkPos.x));
        walkPos.z = Math.max(-0.55, Math.min(2.6, walkPos.z));
      }
    }

    // 2. Smooth eased camera glide between first-person walk and close-up 3D synthesizer view
    const targetBlend = mode === 'operate' ? 1 : 0;
    camBlend += (targetBlend - camBlend) * Math.min(1, dt * 6.5);
    const smooth = camBlend * camBlend * (3 - 2 * camBlend);

    const walkForward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(walkPitch, walkYaw, 0, 'YXZ'));
    tmpWalkLook.copy(walkPos).add(walkForward);

    // Subtle mouse parallax while operating so specular reflections slide across glass & steel
    const px = mode === 'operate' ? pointerNdc.x * 0.045 : 0;
    const py = mode === 'operate' ? pointerNdc.y * 0.025 : 0;
    tmpCamPos.copy(walkPos).lerp(new THREE.Vector3(opBasePos.x + px, opBasePos.y + py, opBasePos.z), smooth);
    tmpCamLook.copy(tmpWalkLook).lerp(opBaseLook, smooth);

    camera.position.copy(tmpCamPos);
    camera.lookAt(tmpCamLook);

    // 3. Raycast 3D switches when operating
    if (mode === 'operate' && camBlend > 0.7) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(synth.hitMeshes, false);
      hoveredLabel = synth.setHoveredMesh(hits.length > 0 ? hits[0]!.object : null);
      canvas.classList.toggle('hovering-btn', hoveredLabel !== null);
    }

    // Auto-glide back out after watching synthesis finish
    if (autoExitTimer > 0) {
      autoExitTimer -= dt;
      if (autoExitTimer <= 0) {
        autoExitTimer = -1;
        exitOperate();
      }
    }

    // 4. Contextual bottom prompt
    if (mode === 'walk') {
      const ready = canInteractWalk();
      promptEl.classList.toggle('show', ready);
      promptEl.classList.remove('operate');
      promptKeyEl.textContent = 'E';
      promptTextEl.textContent = synth.isSolved()
        ? 'RECALIBRATE BIO-SYNTHESIZER'
        : 'OPERATE BIO-SYNTHESIZER';
    } else {
      promptEl.classList.add('show', 'operate');
      if (hoveredLabel) {
        promptKeyEl.textContent = 'CLICK';
        promptTextEl.textContent = hoveredLabel;
      } else {
        promptKeyEl.textContent = '1-4';
        promptTextEl.textContent = 'CLICK 3D VALVES TO POUR  ·  [R] RESET  ·  [ESC] STEP BACK';
      }
    }

    // 5. Update 3D synthesizer simulation & render through post pipeline (reset info manually for true frame counts)
    synth.update(dt, elapsed);
    renderer.info.reset();
    composer.render();

    // Update renderer budget diagnostics pill twice per second
    diagAccum += dt;
    if (diagAccum >= 0.5) {
      diagAccum = 0;
      const { calls, triangles } = renderer.info.render;
      const { geometries, textures } = renderer.info.memory;
      diagEl.textContent = `CALLS ${calls} · TRIS ${(triangles / 1000).toFixed(1)}K · GEO ${geometries} · TEX ${textures}`;
    }
  };
  tick();
}

boot();
