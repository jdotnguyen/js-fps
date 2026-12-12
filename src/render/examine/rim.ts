/**
 * The rim on the targeted part and the glint on the hinted one (change `examine-objects` D5). The overlay's technique
 * (`render/highlightOverlay.ts`): each mesh of the part drawn a second time with an additive fresnel material, no real
 * light. `HighlightOverlay` itself does not fit: its 15 mm push along the normals swallows a 6 mm catch, its colours are
 * the wayfinding cyan and amber, and it always pulses. Here the copies are children of the part's meshes, so they turn,
 * slide and hide with them; the target's rim is steady and warm, the glint pulses and is whiter.
 */
import * as THREE from 'three';

/** Steady warm rim on the part the dot is on: edges only, so a face turned to the eye (the worn cap) stays readable. */
export const RIM_TARGET = { color: 0xffe3b8, strength: 0.6, fill: 0, hz: 0 } as const;
/** Pulsed, whiter glint on the next part (D5), with a faint sheen across its faces. */
export const RIM_GLINT = { color: 0xf4fbff, strength: 1.0, fill: 0.05, hz: 0.9 } as const;
/** Push along the normals, metres: enough to clear the surface's depth without swelling a small part. */
const PUSH = 0.00035;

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
uniform float uStrength;
uniform float uFill;
uniform vec3 uColor;
varying vec3 vN;
varying vec3 vV;
void main() {
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float rim = pow(f, 2.6);
  float pulse = uHz > 0.0 ? 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 6.2831853 * uHz)) : 1.0;
  float a = (uFill + rim * uStrength) * pulse;
  gl_FragColor = vec4(uColor * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

type RimStyle = { color: number; strength: number; fill: number; hz: number };

function rimMaterial(style: RimStyle, time: { value: number }): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTime: time,
      uHz: { value: style.hz },
      uStrength: { value: style.strength },
      uFill: { value: style.fill },
      uPush: { value: PUSH },
      uColor: { value: new THREE.Color(style.color) },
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
  m.name = 'examine_rim';
  return m;
}

/** Marks a rim copy, so picking and fitting skip it. */
export const RIM_TAG = 'examineRim';

class RimSet {
  private part: string | null = null;
  private readonly copies: THREE.Mesh[] = [];
  readonly material: THREE.ShaderMaterial;

  constructor(style: RimStyle, time: { value: number }) {
    this.material = rimMaterial(style, time);
  }

  set(part: string | null, meshesOf: ((part: string) => readonly THREE.Mesh[]) | null): void {
    if (part === this.part) return;
    this.clear();
    this.part = part;
    if (part === null || meshesOf === null) return;
    for (const mesh of meshesOf(part)) {
      const copy = new THREE.Mesh(mesh.geometry, this.material);
      copy.name = `${mesh.name}_rim`;
      copy.userData[RIM_TAG] = true;
      copy.userData['skipGtao'] = true;
      copy.frustumCulled = false;
      copy.renderOrder = mesh.renderOrder + 1;
      mesh.add(copy);
      this.copies.push(copy);
    }
  }

  clear(): void {
    for (const c of this.copies) c.removeFromParent();
    this.copies.length = 0;
    this.part = null;
  }
}

/** The rim and the glint on one held model's parts. */
export class ExamineRim {
  private readonly time = { value: 0 };
  private readonly target = new RimSet(RIM_TARGET, this.time);
  private readonly glint = new RimSet(RIM_GLINT, this.time);

  /** Put the rim on `target` and the glint on `glint` (null: none); `meshesOf` is the held model's. */
  set(meshesOf: ((part: string) => readonly THREE.Mesh[]) | null, target: string | null, glint: string | null): void {
    this.target.set(target, meshesOf);
    this.glint.set(glint, meshesOf);
  }

  /** Advance the glint's pulse. */
  update(seconds: number): void {
    this.time.value = seconds;
  }

  /** Take every copy off the model (before the model is disposed). */
  clear(): void {
    this.target.clear();
    this.glint.clear();
  }

  dispose(): void {
    this.clear();
    this.target.material.dispose();
    this.glint.material.dispose();
  }
}
