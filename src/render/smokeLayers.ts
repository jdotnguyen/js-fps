import * as THREE from 'three';
import type { FogVolumeState } from './volumetricFog.ts';

/**
 * The Low-quality stand-in for a smoke volume (volumetric-fog "Smoke on Low quality", openspec ep02-lobby-fire-redo D5):
 * a few large horizontal layers stacked under the room's ceiling, dark, drifting with scrolled noise, their opacity
 * following the volume's density scale and their tint the room's light. They draw only while the volumetric pass is
 * off; a quality switch shows or hides them with no rebuild.
 */

const LAYER_VERT = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const LAYER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uLayer;
  uniform vec3 uTint;
  uniform vec3 uBase;
  uniform vec2 uMinXZ;
  uniform vec2 uMaxXZ;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  float hash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec2 p = vWorld.xz * 0.45 + vec2(uLayer * 3.7, uLayer * 1.9);
    vec2 drift = vec2(uTime * 0.05, -uTime * 0.03) * (1.0 + uLayer * 0.3);
    float n = noise2(p + drift) * 0.6 + noise2(p * 2.3 - drift * 1.4) * 0.4;
    // Feather against the walls, so no hard edge shows where a layer meets them.
    vec2 edge = min(vWorld.xz - uMinXZ, uMaxXZ - vWorld.xz);
    float fade = smoothstep(0.0, 0.6, min(edge.x, edge.y));
    float a = uAlpha * fade * (0.55 + 0.6 * n);
    gl_FragColor = vec4(uBase + uTint * (0.6 + 0.5 * n), clamp(a, 0.0, 1.0));
    // Fogged like the room (a whiteout hides layers more than a few metres up; a thin room fog barely touches them).
    #include <fog_fragment>
  }
`;

/** Opacity of the top layer at density scale 1; the lower layers a little less. */
export const SMOKE_LAYER_ALPHA = 0.8;
/** How much of the room's light the layers take on: kept low, so they stay dark smoke even beside the flames. */
export const SMOKE_LAYER_TINT = 0.0022;
/** The smoke's own colour before the room's light tints it (linear). */
const SMOKE_BASE = new THREE.Color(0.012, 0.011, 0.01);

export class SmokeLayers {
  readonly group = new THREE.Group();
  readonly layers: THREE.Mesh[] = [];
  private readonly uniforms: Array<Record<string, THREE.IUniform>> = [];
  private readonly volume: FogVolumeState;
  private readonly tint = new THREE.Color();

  constructor(volume: FogVolumeState, count = 4) {
    this.volume = volume;
    this.group.name = `smoke-layers:${volume.room}`;
    const w = volume.max.x - volume.min.x;
    const d = volume.max.z - volume.min.z;
    const cx = (volume.min.x + volume.max.x) / 2;
    const cz = (volume.min.z + volume.max.z) / 2;
    // From just under the ceiling down to a little above the bank, so they are looked up at from standing height.
    const top = volume.max.y - 0.12;
    const bottom = Math.min(top - 0.3, Math.max(volume.max.y - volume.bank + 0.7, volume.min.y + 1.8));
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const k = count === 1 ? 0 : i / (count - 1);
      const uniforms: Record<string, THREE.IUniform> = {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uTime: { value: 0 },
        uAlpha: { value: 0 },
        uLayer: { value: i },
        uTint: { value: new THREE.Color() },
        uBase: { value: SMOKE_BASE.clone() },
        uMinXZ: { value: new THREE.Vector2(volume.min.x, volume.min.z) },
        uMaxXZ: { value: new THREE.Vector2(volume.max.x, volume.max.z) },
      };
      const mesh = new THREE.Mesh(
        geo,
        new THREE.ShaderMaterial({ uniforms, vertexShader: LAYER_VERT, fragmentShader: LAYER_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }),
      );
      mesh.name = 'smoke-layer';
      mesh.position.set(cx, top - (top - bottom) * k, cz);
      mesh.renderOrder = 5;
      mesh.userData['skipGtao'] = true;
      mesh.userData['noShadow'] = true;
      mesh.userData.dynamic = true;
      this.group.add(mesh);
      this.layers.push(mesh);
      this.uniforms.push(uniforms);
    }
    this.group.visible = false;
  }

  /** Opacity of layer `i` (0 the top) at the volume's current density scale. */
  alphaOf(i: number): number {
    const k = this.layers.length <= 1 ? 0 : i / (this.layers.length - 1);
    return SMOKE_LAYER_ALPHA * (1 - 0.35 * k) * Math.min(1, this.volume.densityScale);
  }

  /**
   * Per frame: show the layers only as the stand-in (`standIn`, the volumetric pass off) and while the smoke has density,
   * follow the density scale, and tint by the room's light (`light`, linear colour x intensity summed over its lamps).
   */
  update(t: number, standIn: boolean, light: THREE.Color): void {
    const shown = standIn && this.volume.densityScale > 1e-3;
    this.group.visible = shown;
    if (!shown) return;
    this.tint.copy(light).multiplyScalar(SMOKE_LAYER_TINT);
    for (let i = 0; i < this.layers.length; i++) {
      const u = this.uniforms[i]!;
      u['uTime']!.value = t;
      u['uAlpha']!.value = this.alphaOf(i);
      (u['uTint']!.value as THREE.Color).copy(this.tint);
    }
  }

  dispose(): void {
    this.layers[0]?.geometry.dispose();
    for (const m of this.layers) (m.material as THREE.Material).dispose();
  }
}
