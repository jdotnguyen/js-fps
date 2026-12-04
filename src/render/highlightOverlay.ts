import * as THREE from 'three';

/**
 * Object glow for wayfinding (ep01-wayfinding-signs D2). The object's own geometry is drawn a second time with one
 * shared additive fresnel-pulse material: no real light, no extra full-screen pass, and no change to the merged room
 * batches. The rim peaks above the bloom threshold, so Medium and High also bloom it softly; Low still shows the rim.
 */

/** One piece of geometry to glow, with the world matrix it was placed with. */
export interface HighlightPart {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
}

/**
 * What an overlay can glow: static parts kept from before the room merge, and live objects (pickups, moving
 * props) whose meshes are followed every frame.
 */
export interface HighlightSource {
  /** Room the object stands in. */
  room: string;
  parts: HighlightPart[];
  live: THREE.Object3D[];
  /** A flag that ends the glow once set: `read:<doc>` for a readable document. */
  doneWhen?: string;
}

const staticCentres = new WeakMap<HighlightSource, THREE.Vector3>();
const box = new THREE.Box3();
const partBox = new THREE.Box3();

/** Centre of a highlighted object's bounds, in world space (where a marker's tether ends); null when it has no geometry. */
export function highlightCentre(source: HighlightSource, out = new THREE.Vector3()): THREE.Vector3 | null {
  if (source.live.length === 0) {
    const kept = staticCentres.get(source);
    if (kept) return out.copy(kept);
  }
  box.makeEmpty();
  for (const part of source.parts) {
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox) box.union(partBox.copy(part.geometry.boundingBox).applyMatrix4(part.matrix));
  }
  for (const root of source.live) {
    root.updateWorldMatrix(true, true);
    box.expandByObject(root);
  }
  if (box.isEmpty()) return null;
  box.getCenter(out);
  if (source.live.length === 0) staticCentres.set(source, out.clone());
  return out;
}

export interface HighlightEntry {
  key: string;
  source: HighlightSource;
  required: boolean;
}

/** Marker colours (the glow and the marker read as one). */
export const HIGHLIGHT_REQUIRED = 0x39ffd0;
export const HIGHLIGHT_OPTIONAL = 0xffc95c;
/** Pulse rate in Hz and the push along the normals, in metres. */
export const HIGHLIGHT_HZ = 0.8;
export const HIGHLIGHT_PUSH = 0.015;

const VERT = /* glsl */ `
uniform float uPush;
varying vec3 vN;
varying vec3 vV;
void main() {
  vec3 p = position + normalize(normal) * uPush;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform float uHz;
uniform vec3 uColor;
varying vec3 vN;
varying vec3 vV;
void main() {
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float rim = pow(f, 2.2);
  float pulse = 0.7 + 0.3 * sin(uTime * 6.2831853 * uHz);
  float a = (0.16 + rim * 1.15) * pulse;
  gl_FragColor = vec4(uColor * a * 1.7, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function makeMaterial(color: number, time: { value: number }): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTime: time,
      uHz: { value: HIGHLIGHT_HZ },
      uPush: { value: HIGHLIGHT_PUSH },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  m.name = 'highlight';
  return m;
}

interface Drawn {
  mesh: THREE.Mesh;
  follow: THREE.Object3D | null;
}

export class HighlightOverlay {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly required: THREE.ShaderMaterial;
  private readonly optional: THREE.ShaderMaterial;
  private readonly drawn: Drawn[] = [];
  private signature = '';

  constructor(parent: THREE.Object3D | null) {
    this.group.name = 'highlight-overlay';
    this.required = makeMaterial(HIGHLIGHT_REQUIRED, this.time);
    this.optional = makeMaterial(HIGHLIGHT_OPTIONAL, this.time);
    parent?.add(this.group);
  }

  /** How many meshes are drawn. */
  get count(): number {
    return this.drawn.length;
  }

  /** Make the glowing set exactly `entries`; a no-op when it is already that set. Clears in the same frame. */
  set(entries: readonly HighlightEntry[]): void {
    const signature = entries.map((e) => `${e.key}${e.required ? '+' : '-'}${e.source.live.map((o) => o.uuid).join(',')}`).join('|');
    if (signature === this.signature) return;
    this.signature = signature;
    for (const d of this.drawn) this.group.remove(d.mesh);
    this.drawn.length = 0;
    for (const e of entries) {
      const material = e.required ? this.required : this.optional;
      for (const part of e.source.parts) {
        const mesh = new THREE.Mesh(part.geometry, material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(part.matrix);
        mesh.matrixWorld.copy(part.matrix);
        mesh.renderOrder = 2;
        mesh.frustumCulled = true;
        this.group.add(mesh);
        this.drawn.push({ mesh, follow: null });
      }
      for (const root of e.source.live) {
        root.traverse((o) => {
          if (!(o instanceof THREE.Mesh) || o.userData['highlightSkip'] === true) return;
          const mesh = new THREE.Mesh(o.geometry, material);
          mesh.matrixAutoUpdate = false;
          mesh.renderOrder = 2;
          this.group.add(mesh);
          this.drawn.push({ mesh, follow: o });
        });
      }
    }
  }

  /** Per frame: advance the pulse and keep followed meshes on their live objects. */
  update(seconds: number): void {
    this.time.value = seconds;
    for (const d of this.drawn) {
      if (!d.follow) continue;
      let visible = true;
      for (let o: THREE.Object3D | null = d.follow; o; o = o.parent) {
        if (!o.visible) {
          visible = false;
          break;
        }
      }
      d.mesh.visible = visible;
      if (visible) {
        d.follow.updateWorldMatrix(true, false);
        d.mesh.matrix.copy(d.follow.matrixWorld);
        d.mesh.matrixWorld.copy(d.follow.matrixWorld);
      }
    }
  }

  /** Remove the glow and free the two materials. Geometry belongs to the level or the pickup, not to the overlay. */
  dispose(): void {
    this.set([]);
    this.group.removeFromParent();
    this.required.dispose();
    this.optional.dispose();
  }
}
