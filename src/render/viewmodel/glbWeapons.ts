import * as THREE from 'three';
import { BLOOD_GLSL } from '../../actors/bloodPalette.ts';
import type { WeaponId } from './rig.ts';

/**
 * First-person weapon viewmodels loaded from the animated GLBs in public/assets/models/weapons/
 * (skinned arms + gun, one clip per action): "AnimatedPistol" and "Animated Shotgun" by JUST, rebuilt by `node scripts/fix-just-weapons-glb.mjs`,
 * and "SCAR" by JUST, rebuilt by `node scripts/build-scar-viewmodel.mjs` (ep04-scar-rifle), all CC BY 4.0. In all three
 * Sketchfab downloads the gun meshes are out of step with their skin; the scripts take the gun from the author's FBX. All three
 * use the same sleeve and glove on a rig of the same scale. The models face +Z with Y up and are authored about 0.024 m per
 * unit (a hand is 8 units long); `GlbWeapon.model` is scaled to metres and turned half a circle so the gun points down -Z
 * like the rest of the game, and `root` is the node the Viewmodel poses (sway, aim, sprint) in camera space.
 */

export interface WeaponModelSpec {
  url: string;
  /** Metres per model unit. One value for all weapons, so the gloves are the same size in each. */
  scale: number;
  /** Point of the model (model space, rest pose, model units) that pose positions refer to; also the pivot for pose rotations. The grip. */
  ref: [number, number, number];
  /** The bone the gun's recoil and the muzzle follow. */
  bone: string;
  /** The muzzle (model space, rest pose, model units), carried by `bone` so it follows the recoil animation. */
  muzzle: [number, number, number];
  /**
   * The rear sight the eye looks through (model space, `Rest` frame, model units): the shotgun's ghost ring aperture centre,
   * the pistol's rear notch centre at the height of its ears. Aim poses are held to this line (shotgun-ads-alignment-and-focus D1).
   */
  rearSight: [number, number, number];
  /** The front sight's tip, same space: the shotgun's front post, the pistol's front blade. */
  frontSight: [number, number, number];
}

/** Metres per model unit: a gloved hand is 8 units (0.19 m), the shotgun 42 (1.0 m), the Colt 11 (0.26 m). */
export const MODEL_SCALE = 0.024;

// Sight points were measured in ?vmlab on the skinned `Rest` frame: the shotgun's ring by flood-filling its aperture, the post
// at the top of its blade; the pistol's notch midway between the ears' inner edges, the blade at the middle of its top edge
// (the slide is rolled about 15 degrees in `Rest`, so both tops slope).
export const WEAPON_MODELS: Record<WeaponId, WeaponModelSpec> = {
  pistol: {
    url: 'assets/models/weapons/pistol.glb', scale: MODEL_SCALE, ref: [-0.487, 29.433, 10.256], bone: 'Base', muzzle: [-0.66, 31.1, 18.3],
    rearSight: [-0.357, 31.99, 9.345], frontSight: [-0.402, 31.823, 17.394],
  },
  shotgun: {
    url: 'assets/models/weapons/shotgun.glb', scale: MODEL_SCALE, ref: [-0.776, 31.123, 6.167], bone: 'Base', muzzle: [-2.26, 31.4, 33.0],
    rearSight: [-2.36, 33.055, 8.445], frontSight: [-2.552, 32.624, 32.42],
  },
  // Measured on the skinned `Rest` frame (ep04-scar-rifle D9): the rear peep's aperture on the drum, the front post's tip in its
  // ring (level with the aperture), the bore's end. The reference point is on the bore's line above the trigger.
  rifle: {
    url: 'assets/models/weapons/rifle.glb', scale: MODEL_SCALE, ref: [-1.694, 31.757, 15.479], bone: 'Base', muzzle: [-2.044, 30.857, 28.279],
    rearSight: [-1.694, 33.757, 6.479], frontSight: [-1.744, 33.757, 20.579],
  },
};

/** Clip names, with the "Armature|" prefix the export adds stripped. `Rest` is made here (see GlbWeapon). */
export type ClipName = 'Take' | 'Hide' | 'Shoot' | 'Reload' | 'ReloadStart' | 'ReloadEnd' | 'Watch' | 'Rest';

export interface PlayOptions {
  /** Cross-fade seconds from whatever is playing (0 = hard cut). */
  fade?: number;
  /** Playback speed multiplier. */
  speed?: number;
  /** Start offset in seconds. */
  from?: number;
  loop?: boolean;
}

/**
 * A clip that holds one frame of `clip` (a two-key loop of identical poses, so nothing moves). Every clip of these models
 * starts and ends on the same pose, which is `Take`'s last frame; `Take` keys every bone, the others only some.
 */
function holdFrame(clip: THREE.AnimationClip, name: string, which: 'first' | 'last'): THREE.AnimationClip {
  const tracks = clip.tracks.map((tr) => {
    const n = tr.getValueSize();
    const at = which === 'first' ? 0 : tr.values.length - n;
    const held = Array.from(tr.values.slice(at, at + n));
    const Ctor = tr.constructor as new (name: string, times: number[], values: number[]) => THREE.KeyframeTrack;
    return new Ctor(tr.name, [0, 0.1], [...held, ...held]);
  });
  return new THREE.AnimationClip(name, 0.1, tracks);
}

export class GlbWeapon {
  readonly blood = {
    uVmBlood: { value: 0 }, uVmWet: { value: 0 }, uVmSeed: { value: 0 }, uVmDark: { value: 0 },
  };
  private bloodAge = 14;
  private coverage = 0;

  splash(strength: number, dark: boolean): void {
    if (this.blood.uVmBlood.value === 0) this.blood.uVmSeed.value = Math.random() * 14;
    this.coverage = Math.min(1, this.blood.uVmBlood.value + strength);
    this.bloodAge = 0;
    this.blood.uVmDark.value = Number(dark);
    this.ageBlood(0);
  }

  ageBlood(dt: number): void {
    this.bloodAge = Math.min(14, this.bloodAge + dt);
    this.blood.uVmWet.value = Math.max(0, 1 - this.bloodAge / 6);
    this.blood.uVmBlood.value = this.coverage * (1 - THREE.MathUtils.smoothstep(this.bloodAge, 4, 14));
  }

  readonly id: WeaponId;
  /** Posed by the Viewmodel each frame (position + rotation about the reference point). */
  readonly root = new THREE.Group();
  /** The loaded scene, scaled to metres, turned to face -Z and shifted so the reference point is the root's origin. */
  readonly model: THREE.Object3D;
  /** Follows the gun's muzzle through the animation. */
  readonly muzzle = new THREE.Object3D();
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly durations = new Map<string, number>();
  private current: THREE.AnimationAction | null = null;
  private currentName: ClipName | null = null;
  private readonly bone: THREE.Object3D;

  constructor(id: WeaponId, gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] }, spec: WeaponModelSpec) {
    this.id = id;
    this.model = gltf.scene;
    // Scale to metres, half turn about Y (model +Z -> game -Z), then move the reference point to the origin:
    // v' = s * (-x + rx, y - ry, -z + rz).
    this.model.scale.setScalar(spec.scale);
    this.model.rotation.y = Math.PI;
    this.model.position.set(spec.ref[0] * spec.scale, -spec.ref[1] * spec.scale, spec.ref[2] * spec.scale);
    this.root.add(this.model);
    this.root.rotation.order = 'YXZ';
    this.model.traverse((o) => {
      o.frustumCulled = false;
      o.renderOrder = 10;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
          mat.customProgramCacheKey = () => 'viewmodel-blood-v1';
          mat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.blood);
            shader.vertexShader = 'varying vec3 vVmLocalPos;\n' + shader.vertexShader.replace(
              '#include <begin_vertex>', '#include <begin_vertex>\nvVmLocalPos = position;',
            );
            shader.fragmentShader = 'varying vec3 vVmLocalPos; uniform float uVmBlood, uVmWet, uVmSeed, uVmDark;\n' + shader.fragmentShader
              .replace('#include <color_fragment>', `#include <color_fragment>
                float vmCoat = 0.0;
                if (uVmBlood > 0.0) {
                  vec3 grid = vVmLocalPos * 3.0 + uVmSeed;
                  vec3 cell = floor(grid);
                  float seed = fract(sin(dot(cell, vec3(12.9898,78.233,37.719))) * 43758.5453);
                  vec3 bead = fract(grid) - (0.3 + 0.4 * fract(seed * vec3(1.0,9.1,27.0)));
                  float radius = 0.12 + 0.37 * seed * seed;
                  float exposure = 0.65 + 0.35 * max(normalize(vNormal).y, 0.0);
                  vmCoat = (1.0 - smoothstep(radius * 0.65, radius, length(bead))) * uVmBlood * exposure;
                  diffuseColor.rgb = mix(diffuseColor.rgb, mix(${BLOOD_GLSL.FRESH}, vec3(0.028), uVmDark), vmCoat);
                }`)
              .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.55,0.12,uVmWet), vmCoat);')
              .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - vmCoat;');
          };
        }
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        // Screen-space AO is tuned for the level (1 m radius); a gun 0.13-0.3 m from the lens sits inside it and came out
        // streaked. Flagged meshes are drawn after the AO pass and neither shaded by it nor read by it (post.ts skipsAo).
        mesh.userData['skipGtao'] = true;
      }
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of gltf.animations) {
      const name = clip.name.replace(/^.*\|/, '');
      this.actions.set(name, this.mixer.clipAction(clip));
      this.durations.set(name, clip.duration);
    }
    // Rest pose: `Take`'s last frame (the hands on the gun), held.
    const take = gltf.animations.find((c) => c.name.replace(/^.*\|/, '') === 'Take');
    if (take) {
      const rest = holdFrame(take, 'Rest', 'last');
      this.actions.set('Rest', this.mixer.clipAction(rest));
      this.durations.set('Rest', rest.duration);
    }
    this.bone = this.model.getObjectByName(spec.bone) ?? this.model;
    this.playRest(0);
    this.mixer.update(0);
    this.model.updateMatrixWorld(true);
    // The muzzle is given in rest-pose model space; carry it in the bone's own space (the bone is scaled and turned).
    const muzzleWorld = this.model.localToWorld(new THREE.Vector3(...spec.muzzle));
    this.muzzle.position.copy(this.bone.worldToLocal(muzzleWorld));
    this.bone.add(this.muzzle);
  }

  /** The clip last started (null before the first). */
  get clip(): ClipName | null {
    return this.currentName;
  }

  has(name: ClipName): boolean {
    return this.actions.has(name);
  }

  /** Clip length in seconds (0 if the model lacks the clip). */
  duration(name: ClipName): number {
    return this.durations.get(name) ?? 0;
  }

  play(name: ClipName, opts: PlayOptions = {}): void {
    const next = this.actions.get(name);
    if (!next) return;
    const { fade = 0.05, speed = 1, from = 0, loop = false } = opts;
    const prev = this.current;
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = true;
    next.timeScale = speed;
    next.time = from;
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      if (fade > 0) prev.crossFadeTo(next, fade, false);
      else prev.stop();
    }
    this.current = next;
    this.currentName = name;
  }

  playRest(fade = 0.1): void {
    this.play('Rest', { fade, loop: true });
  }

  update(dt: number): void {
    this.mixer.update(dt);
  }
}

/** The loaded viewmodels: the pistol and shotgun always, the rifle only where it can be held (ep04-scar-rifle D2). */
export type WeaponModels = Record<'pistol' | 'shotgun', GlbWeapon> & { rifle?: GlbWeapon };

/** The models carry the same pair of gloves and sleeves, so the others use the pistol's textures. */
function shareTextures(from: GlbWeapon, to: GlbWeapon, material = 'glove_hardknuckle'): void {
  const gloveOf = (w: GlbWeapon): THREE.MeshStandardMaterial | null => {
    let found: THREE.MeshStandardMaterial | null = null;
    w.model.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.name === material) found = m;
    });
    return found;
  };
  const a = gloveOf(from);
  const b = gloveOf(to);
  if (!a || !b) return;
  for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap'] as const) {
    if (!a[slot] || !b[slot] || a[slot] === b[slot]) continue;
    const spare = b[slot];
    b[slot] = a[slot];
    // roughnessMap and metalnessMap are one texture in glTF: dispose it once, after both slots are swapped.
    if (slot !== 'roughnessMap' || b.metalnessMap !== spare) spare?.dispose();
  }
  b.needsUpdate = true;
}

/** The models to load: the pistol and shotgun, and the rifle when asked. */
export function weaponModelIds(opts: { rifle?: boolean } = {}): WeaponId[] {
  return opts.rifle ? ['pistol', 'shotgun', 'rifle'] : ['pistol', 'shotgun'];
}

/** Load the weapon models (the GLTF loader is split out of the main bundle): the rifle only when asked (ep04-scar-rifle D2). */
export async function loadWeaponModels(opts: { rifle?: boolean } = {}): Promise<WeaponModels> {
  const { createGltfLoader } = await import('../gltf.ts');
  const loader = await createGltfLoader();
  const ids = weaponModelIds(opts);
  const gltfs = await Promise.all(ids.map((id) => loader.loadAsync(WEAPON_MODELS[id].url)));
  const out = {} as Record<WeaponId, GlbWeapon>;
  ids.forEach((id, i) => {
    out[id] = new GlbWeapon(id, gltfs[i]!, WEAPON_MODELS[id]);
  });
  shareTextures(out.pistol, out.shotgun);
  if (out.rifle) shareArms(out.pistol, out.rifle);
  return out;
}

/** JUST's rifle wears the pistol's gloves and sleeves: use its textures. */
function shareArms(pistol: GlbWeapon, rifle: GlbWeapon): void {
  shareTextures(pistol, rifle);
  shareTextures(pistol, rifle, 'sleeve_st6_generalist');
}

/**
 * The rifle can be in Jay's hands in this session (ep04-scar-rifle D2): the level has its pickup or its rounds, the weapons
 * carried in (a save, an episode's start) include it, or a debug launch asks for it. Only then is its model loaded (here, out of the startup bundle).
 */
export function rifleInReach(pickups: readonly { kind?: string | undefined }[], carried: readonly string[], debug = false): boolean {
  return debug || carried.includes('rifle') || pickups.some((p) => p.kind === 'weapon_rifle' || p.kind === 'ammo_rifle');
}

/** Load the rifle alone, beside the models already loaded (a session that finds it can hold one, ep04-scar-rifle D2). */
export async function loadRifleModel(pistol: GlbWeapon): Promise<GlbWeapon> {
  const { createGltfLoader } = await import('../gltf.ts');
  const gltf = await (await createGltfLoader()).loadAsync(WEAPON_MODELS.rifle.url);
  const rifle = new GlbWeapon('rifle', gltf, WEAPON_MODELS.rifle);
  shareArms(pistol, rifle);
  return rifle;
}
