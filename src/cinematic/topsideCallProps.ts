import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SceneVideo } from './topsideCallAssets.ts';
import type { FeedSample, PhoneSample } from './topsideCallTimeline.ts';

/**
 * The phone and the tablet on the coffee table (openspec post-credits-topside-call D3): a few rounded slabs each, with
 * screens of their own. The phone's screen is a canvas redrawn when the call changes; the tablet's plays the CAM 04 clip
 * through a grain and scanline shader, and lights the mask while it plays. The timeline drives both (`phone`, `feed`).
 */

type Placement = { position: readonly [number, number, number]; yaw: number };

/** The phone lies flat: 72 x 150 x 8 mm, its top end at local -z. */
export const PHONE = { width: 0.072, length: 0.15, thickness: 0.008, bezel: 0.003 } as const;
/** The tablet stands on its stand, screen to local +z, leaning back `lean` radians: 250 x 175 x 7 mm. */
export const TABLET = { width: 0.25, height: 0.175, thickness: 0.007, bezel: 0.007, lean: 0.35, lift: 0.022 } as const;
/** The clip's picture (640 x 360). */
const VIDEO_ASPECT = 16 / 9;
/** How far the phone jitters while it buzzes: metres sideways, radians of yaw. */
const SHAKE = { move: 0.0012, turn: 0.012 } as const;
/** The video is re-seeked when it is this far from the time the timeline expects (design D4). */
export const FEED_DRIFT = 0.1;
/** The tablet's screen and its light, at full: the clip's level in the scene, and the light's nits. */
const SCREEN = { gain: 2.4, light: 2.2, colour: 0xc4ecdc } as const;
const PHONE_GLOW = { nits: 0.6, colour: 0xdbe6ff } as const;

/** The 2D drawing calls the phone's screen makes (a canvas's context, or nothing where there is no canvas). */
export type ScreenCanvas = Pick<HTMLCanvasElement, 'width' | 'height' | 'getContext'>;

/**
 * Where the phone's round buttons are on its screen: across, as a share of the screen's width from its left; down, as a
 * share of its length from its top; and their radius, as a share of its width. His index finger lands on the answer and
 * end buttons on each tap (fix-topside-body D2: data/episodes/ep01/cinematic/topside_call.json places his hand so, and a test checks it).
 */
export const PHONE_BUTTONS = { decline: 0.27, answer: 0.62, end: 0.5, row: 0.84, radius: 44 / 360 } as const;

/** What the phone's screen says in each state: its lines, top to bottom, and its buttons. */
export function phoneScreen(sample: PhoneSample): { key: string; lines: string[]; buttons: Array<'answer' | 'decline' | 'end'> } {
  const clock = (s: number): string => {
    const whole = Math.floor(s);
    return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
  };
  switch (sample.state) {
    case 'dark':
      return { key: 'dark', lines: [], buttons: [] };
    case 'ringing':
      return { key: 'ringing', lines: ['INCOMING CALL', 'THALASSA DEEP', 'DIR. HALE'], buttons: ['decline', 'answer'] };
    case 'answered':
      return { key: `answered ${clock(sample.seconds)}`, lines: ['THALASSA DEEP', 'DIR. HALE', clock(sample.seconds), 'SPEAKER'], buttons: ['end'] };
    case 'ended':
      return { key: 'ended', lines: ['CALL ENDED', 'DIR. HALE', clock(sample.seconds)], buttons: [] };
  }
}

/** A canvas in the browser; none headless, where the screen keeps its texture blank. */
function makeCanvas(width: number, height: number): ScreenCanvas | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Draw the phone's screen: dark glass, the TAG mark, the call's text and its round buttons. */
function drawPhone(g: CanvasRenderingContext2D, w: number, h: number, screen: ReturnType<typeof phoneScreen>): void {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#101820');
  sky.addColorStop(1, '#05080b');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const font = (px: number, weight = 400): string => `${weight} ${px}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  const spaced = (text: string, y: number, px: number, colour: string, weight = 400, spacing = 0.12): void => {
    g.font = font(px, weight);
    g.fillStyle = colour;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px * spacing}px`;
    g.fillText(text, w / 2, y);
  };
  // The TAG mark: a ring and the letters.
  g.strokeStyle = '#b23a2e';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(w / 2, h * 0.17, 46, 0, Math.PI * 2);
  g.stroke();
  spaced('TAG', h * 0.17, 34, '#e9ecef', 700, 0.08);
  const [first, second, third, fourth] = screen.lines;
  if (screen.key === 'ringing') {
    spaced(first!, h * 0.32, 22, '#8a98a6');
    spaced(second!, h * 0.4, 38, '#ffffff', 700, 0.06);
    spaced(third!, h * 0.47, 28, '#c9d3dc');
  } else if (screen.key.startsWith('answered')) {
    spaced(first!, h * 0.32, 32, '#ffffff', 700, 0.06);
    spaced(second!, h * 0.39, 26, '#c9d3dc');
    spaced(third!, h * 0.5, 54, '#ffffff', 300, 0.04);
    // The speaker chip, lit.
    g.fillStyle = '#e9ecef';
    g.beginPath();
    g.roundRect(w / 2 - 90, h * 0.6 - 26, 180, 52, 26);
    g.fill();
    spaced(fourth!, h * 0.6, 22, '#0b1016', 700);
  } else if (screen.key === 'ended') {
    spaced(first!, h * 0.36, 34, '#ff6a5a', 700, 0.06);
    spaced(second!, h * 0.44, 26, '#8a98a6');
    spaced(third!, h * 0.5, 30, '#8a98a6', 300);
  }
  const button = (x: number, colour: string, hangUp: boolean): void => {
    const y = h * PHONE_BUTTONS.row;
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, PHONE_BUTTONS.radius * w, 0, Math.PI * 2);
    g.fill();
    // A handset: a thick arc, tipped down to hang up.
    g.save();
    g.translate(x, y);
    if (hangUp) g.rotate(Math.PI * 0.75);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 4, 18, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
    g.restore();
  };
  if (screen.buttons.includes('decline')) button(w * PHONE_BUTTONS.decline, '#d23b2f', true);
  if (screen.buttons.includes('answer')) button(w * PHONE_BUTTONS.answer, '#2fb35a', false);
  if (screen.buttons.includes('end')) button(w * PHONE_BUTTONS.end, '#d23b2f', true);
}

const glass = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.32, metalness: 0.5 });

export class PhoneProp {
  readonly group = new THREE.Group();
  private readonly body: THREE.Mesh;
  private readonly screen: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly texture: THREE.Texture;
  private readonly canvas: ScreenCanvas | null;
  /** The screen's own light on the table and a hand over it. */
  readonly glow: THREE.RectAreaLight;
  private readonly home: THREE.Vector3;
  private readonly yaw: number;
  private drawn = '';

  constructor(placement: Placement, canvas: (w: number, h: number) => ScreenCanvas | null = makeCanvas) {
    const { width, length, thickness, bezel } = PHONE;
    this.body = new THREE.Mesh(new RoundedBoxGeometry(width, thickness, length, 3, 0.006), glass());
    this.body.position.y = thickness / 2;
    this.canvas = canvas(360, 750);
    this.texture = this.canvas ? new THREE.CanvasTexture(this.canvas as HTMLCanvasElement) : new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.12, metalness: 0, emissive: 0xffffff, emissiveMap: this.texture, emissiveIntensity: 0 });
    // Lying flat, face up; the canvas's top toward the phone's top (local -z).
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(width - 2 * bezel, length - 2 * bezel), material);
    this.screen.rotation.x = -Math.PI / 2;
    this.screen.position.y = thickness + 0.0004;
    this.glow = new THREE.RectAreaLight(PHONE_GLOW.colour, 0, width - 2 * bezel, length - 2 * bezel);
    this.glow.position.y = thickness + 0.001;
    this.glow.rotation.x = Math.PI / 2; // a RectAreaLight shines along its local -z: turned to shine up
    for (const mesh of [this.body, this.screen]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    this.group.add(this.body, this.screen, this.glow);
    this.group.name = 'phone';
    this.home = new THREE.Vector3().fromArray(placement.position);
    this.yaw = THREE.MathUtils.degToRad(placement.yaw);
    this.group.position.copy(this.home);
    this.group.rotation.y = this.yaw;
  }

  /** The call as the timeline has it at scene time `t`: the screen, and the shake while it buzzes. */
  update(sample: PhoneSample, t: number): void {
    const screen = phoneScreen(sample);
    if (screen.key !== this.drawn) {
      this.drawn = screen.key;
      const lit = screen.key !== 'dark';
      this.screen.material.emissiveIntensity = screen.key === 'ended' ? 0.55 : lit ? 1 : 0;
      this.glow.intensity = lit ? PHONE_GLOW.nits * this.screen.material.emissiveIntensity : 0;
      const g = this.canvas?.getContext('2d') as CanvasRenderingContext2D | null | undefined;
      if (g && this.canvas) {
        drawPhone(g, this.canvas.width, this.canvas.height, screen);
        this.texture.needsUpdate = true;
      }
    }
    // A buzzing phone skitters on the wood: fast, small and uneven.
    const shake = sample.buzzing ? 1 : 0;
    const wobble = (f: number, phase: number): number => Math.sin(t * f + phase) * 0.6 + Math.sin(t * f * 1.73 + phase * 2.1) * 0.4;
    this.group.position.set(this.home.x + shake * SHAKE.move * wobble(151, 0.3), this.home.y, this.home.z + shake * SHAKE.move * wobble(137, 1.9));
    this.group.rotation.y = this.yaw + shake * SHAKE.turn * wobble(163, 4.2);
  }

  dispose(): void {
    this.body.geometry.dispose();
    (this.body.material as THREE.Material).dispose();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.texture.dispose();
    this.glow.dispose();
  }
}

const FEED_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The clip fitted to the screen (letterboxed), with grain, a rolling scanline and a faint flicker, so a held frame reads as live. */
const FEED_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform float on;
uniform float time;
uniform float gain;
uniform float fit;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vec2(vUv.x, (vUv.y - 0.5) * fit + 0.5);
  float inside = step(0.0, uv.y) * step(uv.y, 1.0);
  vec3 picture = texture2D(map, clamp(uv, 0.0, 1.0)).rgb * inside;
  float frame = floor(time * 24.0);
  float grain = hash(floor(vUv * vec2(480.0, 330.0)) + frame) - 0.5;
  float roll = 0.92 + 0.08 * smoothstep(0.0, 0.08, abs(fract(vUv.y * 1.3 - time * 0.11) - 0.5));
  float lines = 0.9 + 0.1 * sin(vUv.y * 330.0 * 3.14159);
  float flicker = 1.0 - 0.04 * hash(vec2(frame, 7.0));
  vec3 colour = (picture * roll * lines * flicker + grain * 0.05 * inside) * gain * on;
  gl_FragColor = vec4(max(colour, 0.0), 1.0);
  #include <colorspace_fragment>
}`;

export class TabletProp {
  readonly group = new THREE.Group();
  private readonly meshes: THREE.Mesh[] = [];
  private readonly texture: THREE.VideoTexture;
  private readonly material: THREE.ShaderMaterial;
  /** The screen's light on the mask, while the feed plays. */
  readonly light: THREE.RectAreaLight;
  private readonly video: SceneVideo;
  private playing = false;

  constructor(placement: Placement, video: SceneVideo) {
    this.video = video;
    const { width, height, thickness, bezel, lean, lift } = TABLET;
    const dark = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.45, metalness: 0.7 });
    const add = (mesh: THREE.Mesh, parent: THREE.Object3D = this.group): THREE.Mesh => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.meshes.push(mesh);
      parent.add(mesh);
      return mesh;
    };
    // The stand: a foot on the table, a lip the tablet's lower edge sits on, and a strut behind it.
    add(new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.006, 0.09, 2, 0.002), dark)).position.set(0, 0.003, 0.0);
    add(new THREE.Mesh(new RoundedBoxGeometry(0.11, lift, 0.012, 2, 0.002), dark)).position.set(0, lift / 2, 0.03);
    const strut = add(new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.13, 0.006, 2, 0.002), dark));
    strut.position.set(0, 0.06, -0.035);
    strut.rotation.x = 0.55;
    // The tablet leans back from its lower edge.
    const slab = new THREE.Group();
    slab.position.set(0, lift, 0.03);
    slab.rotation.x = -lean;
    this.group.add(slab);
    add(new THREE.Mesh(new RoundedBoxGeometry(width, height, thickness, 3, 0.008), glass()), slab).position.set(0, height / 2, 0);
    this.texture = new THREE.VideoTexture(video as HTMLVideoElement);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const screenAspect = (width - 2 * bezel) / (height - 2 * bezel);
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.texture }, on: { value: 0 }, time: { value: 0 }, gain: { value: SCREEN.gain }, fit: { value: VIDEO_ASPECT / screenAspect } },
      vertexShader: FEED_VERTEX,
      fragmentShader: FEED_FRAGMENT,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(width - 2 * bezel, height - 2 * bezel), this.material);
    screen.position.set(0, height / 2, thickness / 2 + 0.0004);
    screen.receiveShadow = false;
    this.meshes.push(screen);
    slab.add(screen);
    // A RectAreaLight shines along its local -z: turned to face out of the screen.
    this.light = new THREE.RectAreaLight(SCREEN.colour, 0, width - 2 * bezel, height - 2 * bezel);
    this.light.position.set(0, height / 2, thickness / 2 + 0.002);
    this.light.rotation.y = Math.PI;
    slab.add(this.light);
    this.group.name = 'tablet';
    this.group.position.fromArray(placement.position);
    this.group.rotation.y = THREE.MathUtils.degToRad(placement.yaw);
  }

  /**
   * The feed as the timeline has it: dark with none, else the clip playing at the time the timeline expects, re-seeked
   * when it drifts (design D4), and the screen's light on with its grain.
   */
  update(feed: FeedSample | null, t: number): void {
    const on = feed ? 1 : 0;
    this.material.uniforms['on']!.value = on;
    this.material.uniforms['time']!.value = t;
    const jitter = 1 - 0.06 * Math.abs(Math.sin(t * 47.3) * Math.sin(t * 13.1));
    this.light.intensity = on * SCREEN.light * jitter;
    if (!feed) {
      if (this.playing) this.video.pause();
      this.playing = false;
      return;
    }
    const want = Math.min(feed.time, Number.isFinite(this.video.duration) ? this.video.duration : feed.time);
    if (Math.abs(this.video.currentTime - want) > FEED_DRIFT) this.video.currentTime = want;
    if (!this.playing || this.video.paused) {
      this.playing = true;
      void this.video.play().catch(() => undefined);
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    }
    this.texture.dispose();
    this.light.dispose();
  }
}
