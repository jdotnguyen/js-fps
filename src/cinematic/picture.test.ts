// The cutscene picture on a renderer it does not own (openspec ep02-sub-descent-cinematic D2, task 1.4; risk "Sharing a
// renderer can leak state into play"). The postprocessing chain runs for real; the WebGL renderer is a stand-in that keeps
// the state a picture may touch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPicture, focusRangeFor, keepRendererState, NO_FOCUS_RANGE } from './picture.ts';

/** The renderer state the session sets up (render/renderer.ts) and play depends on. */
interface State {
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  outputColorSpace: string;
  autoClear: boolean;
  shadowMap: { enabled: boolean; type: THREE.ShadowMapType; autoUpdate: boolean };
  size: [number, number];
  pixelRatio: number;
  clear: [string, number];
  target: THREE.WebGLRenderTarget | null;
}

/** A WebGL renderer with no context: the calls the picture and its chain make, and the state they leave. */
class StandInRenderer {
  toneMapping: THREE.ToneMapping = THREE.ACESFilmicToneMapping;
  toneMappingExposure = 0.95;
  outputColorSpace: string = THREE.SRGBColorSpace;
  autoClear = true;
  readonly shadowMap = { enabled: true, type: THREE.PCFShadowMap as THREE.ShadowMapType, autoUpdate: true, needsUpdate: false };
  readonly domElement = { width: 1920, height: 1080, style: {} } as unknown as HTMLCanvasElement;
  readonly info = { autoReset: true, reset: () => undefined };
  private readonly size = new THREE.Vector2(1280, 720);
  private pixelRatio = 1.5;
  private readonly clearColor = new THREE.Color(0x0a1420);
  private clearAlpha = 1;
  private target: THREE.WebGLRenderTarget | null = null;
  disposed = false;
  lost = false;
  readonly calls: string[] = [];
  readonly capabilities = { isWebGL2: true, maxSamples: 4, logarithmicDepthBuffer: false };
  getContext(): unknown {
    return { getContextAttributes: () => ({ alpha: false, depth: true, stencil: false }), DEPTH_COMPONENT: 0x1902, UNSIGNED_INT: 0x1405 };
  }
  getSize(v: THREE.Vector2): THREE.Vector2 {
    return v.copy(this.size);
  }
  setSize(w: number, h: number): void {
    this.calls.push(`setSize ${w}x${h}`);
    this.size.set(w, h);
  }
  getDrawingBufferSize(v: THREE.Vector2): THREE.Vector2 {
    return v.copy(this.size).multiplyScalar(this.pixelRatio).floor();
  }
  getPixelRatio(): number {
    return this.pixelRatio;
  }
  setPixelRatio(r: number): void {
    this.pixelRatio = r;
  }
  getClearColor(c: THREE.Color): THREE.Color {
    return c.copy(this.clearColor);
  }
  setClearColor(c: THREE.ColorRepresentation, alpha = 1): void {
    this.clearColor.set(c);
    this.clearAlpha = alpha;
  }
  getClearAlpha(): number {
    return this.clearAlpha;
  }
  setClearAlpha(a: number): void {
    this.clearAlpha = a;
  }
  getRenderTarget(): THREE.WebGLRenderTarget | null {
    return this.target;
  }
  setRenderTarget(t: THREE.WebGLRenderTarget | null): void {
    this.target = t;
  }
  render(): void {}
  clear(): void {}
  initTexture(): void {}
  dispose(): void {
    this.disposed = true;
  }
  forceContextLoss(): void {
    this.lost = true;
  }
  state(): State {
    return {
      toneMapping: this.toneMapping,
      toneMappingExposure: this.toneMappingExposure,
      outputColorSpace: this.outputColorSpace,
      autoClear: this.autoClear,
      shadowMap: { enabled: this.shadowMap.enabled, type: this.shadowMap.type, autoUpdate: this.shadowMap.autoUpdate },
      size: [this.size.x, this.size.y],
      pixelRatio: this.pixelRatio,
      clear: [`#${this.clearColor.getHexString()}`, this.clearAlpha],
      target: this.target,
    };
  }
}

/** Change everything a picture, and a stage drawing through it, might. */
function disturb(r: StandInRenderer): void {
  r.toneMapping = THREE.NoToneMapping;
  r.toneMappingExposure = 1;
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.autoClear = false;
  r.shadowMap.enabled = false;
  r.shadowMap.type = THREE.VSMShadowMap;
  r.shadowMap.autoUpdate = false;
  r.setSize(640, 360);
  r.setPixelRatio(0.75);
  r.setClearColor(0xff0000, 0.25);
  r.setRenderTarget(new THREE.WebGLRenderTarget(4, 4));
}

test('keepRendererState gives back tone mapping, colour space, size, clear colour and the shadow map as they were', () => {
  const r = new StandInRenderer();
  const before = r.state();
  const restore = keepRendererState(r as unknown as THREE.WebGLRenderer);
  disturb(r);
  assert.notDeepEqual(r.state(), before);
  restore();
  assert.deepEqual(r.state(), before);
  assert.equal(r.shadowMap.needsUpdate, true, 'the shadow maps are drawn again for play');
});

test('a picture on a borrowed renderer leaves it as it found it, and never frees it or its canvas', () => {
  const r = new StandInRenderer();
  const before = r.state();
  const picture = createPicture({ renderer: r as unknown as THREE.WebGLRenderer }, 'high', new THREE.Scene(), new THREE.PerspectiveCamera());
  // The picture itself draws untoned (its chain tone-maps) and without auto-clear (its composer clears).
  assert.equal(r.toneMapping, THREE.NoToneMapping);
  assert.equal(r.autoClear, false);
  picture.setSize(800, 450, 2);
  disturb(r);
  picture.dispose();
  assert.deepEqual(r.state(), before);
  assert.equal(r.disposed, false, 'the session\'s renderer is not disposed');
  assert.equal(r.lost, false, 'nor its context lost');
  picture.dispose();
  assert.deepEqual(r.state(), before, 'a second dispose changes nothing');
});

test('a shot with no bokeh has no depth of field: the focus range opens so wide that nothing is blurred', () => {
  assert.equal(focusRangeFor(0.45, 3), 0.45);
  assert.equal(focusRangeFor(0.05, 0), NO_FOCUS_RANGE);
  // The circle of confusion the effect draws, smoothstep(0, range, |d - focus|), across the cabin and the water.
  const coc = (off: number, range: number): number => { const x = Math.min(1, off / range); return x * x * (3 - 2 * x); };
  assert.ok(coc(30, NO_FOCUS_RANGE) < 1e-6);
});
