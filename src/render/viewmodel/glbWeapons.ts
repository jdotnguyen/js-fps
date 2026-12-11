import * as THREE from 'three';
import { BLOOD_GLSL } from '../../actors/bloodPalette.ts';
import type { WeaponId } from './rig.ts';

/**
 * First-person weapon viewmodels loaded from the animated GLBs in public/assets/models/weapons/
 * (skinned arms + gun, one clip per action): "AnimatedPistol" by JUST, rebuilt by `node scripts/fix-just-weapons-glb.mjs`,
 * "FPS Benelli M4 Animations" by Cransh, rebuilt by `node scripts/build-benelli-viewmodel.mjs`, and "SCAR" by JUST, rebuilt by
 * `node scripts/build-scar-viewmodel.mjs` (ep04-scar-rifle), all CC BY 4.0. In all three
 * Sketchfab downloads the gun meshes are out of step with their skin; the scripts take the gun from the author's FBX. Both
 * use the same sleeve and glove on a rig of the same scale. The models face +Z with Y up and are authored about 0.024 m per
 * unit (a hand is 8 units long); `GlbWeapon.model` is scaled to metres and turned half a circle so the gun points down -Z
 * like the rest of the game, and `root` is the node the Viewmodel poses (sway, aim, sprint) in camera space.
 */

export interface WeaponModelSpec {
  url: string;
  /** Metres per model unit. One value for both weapons, so the gloves are the same size in each. */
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
  /**
   * A bone turned about its own axis (degrees) in proportion to the aim (`GlbWeapon.aim`), on top of whatever clip plays:
   * the shotgun's support thumb, which in the authored hold rises into the line through the ghost ring and hides the post.
   */
  aimTuck?: { bone: string; axis: [number, number, number]; deg: number };
  /**
   * Materials hidden once the weapon is this far into aim (0 to 1): the rifle's arms, authored for a low hold with the eye
   * far to the left of the gun, fill half the view at the sights (ep04-scar-rifle D9).
   */
  aimHides?: { materials: string[]; from: number };
}

/** Metres per model unit: a gloved hand is 8 units (0.19 m), the Benelli 47 (1.12 m), the Colt 11 (0.26 m). */
export const MODEL_SCALE = 0.024;

// Sight points were measured in ?vmlab on the skinned `Rest` frame: the shotgun's ghost ring at the centre of its aperture (seen
// down the line to the post), the post at the top of its blade; the pistol's notch midway between the ears' inner edges, the
// blade at the middle of its top edge (the slide is rolled about 15 degrees in `Rest`, so both tops slope). The shotgun's
// reference point is inside the receiver above the trigger, its muzzle the end of the bore.
export const WEAPON_MODELS: Record<WeaponId, WeaponModelSpec> = {
  pistol: {
    url: 'assets/models/weapons/pistol.glb', scale: MODEL_SCALE, ref: [-0.487, 29.433, 10.256], bone: 'Base', muzzle: [-0.66, 31.1, 18.3],
    rearSight: [-0.357, 31.99, 9.345], frontSight: [-0.402, 31.823, 17.394],
  },
  shotgun: {
    url: 'assets/models/weapons/shotgun.glb', scale: MODEL_SCALE, ref: [-1.0, 30.6, 7.0], bone: 'Base', muzzle: [-0.9, 31.8, 39.3],
    rearSight: [-0.95, 32.95, 9.0], frontSight: [-0.96, 33.37, 36.47],
    // Bent 20 degrees the thumb's two outer joints clear the sight line by 2 degrees (none of the glove within 1.5 before).
    aimTuck: { bone: 'thumb_1_L_06', axis: [1, 0, 0], deg: -20 },
  },
  // Measured on the skinned `Rest` frame (ep04-scar-rifle D9): the rear peep's aperture on the drum, the front post's tip in its
  // ring (level with the aperture), the bore's end. The reference point is on the bore's line above the trigger.
  rifle: {
    url: 'assets/models/weapons/rifle.glb', scale: MODEL_SCALE, ref: [-15.9, 27.3, 11.6], bone: 'Base', muzzle: [-16.25, 26.4, 24.4],
    rearSight: [-15.9, 29.3, 2.6], frontSight: [-15.95, 29.3, 16.7],
    aimHides: { materials: ['glove_hardknuckle', 'sleeve_st6_generalist'], from: 0.7 },
  },
};

/**
 * Clip names, with the "Armature|" prefix the export adds stripped. The pistol has Take, Hide, Shoot and Reload; the shotgun
 * Idle, Shoot, ShootLast (the last shell: the bolt locks back), ReloadOne and ReloadOne2 (one shell, the gun rolled in and
 * back out), ReloadOneLoop and ReloadOne2Loop (the next shell each, the gun held rolled: cut from those two by
 * scripts/build-benelli-viewmodel.mjs) and ReloadFull (from empty, bolt back). `Rest` and `ReloadFullEnd` are made here
 * (see GlbWeapon).
 */
export type ClipName =
  | 'Take'
  | 'Hide'
  | 'Shoot'
  | 'Reload'
  | 'Rest'
  | 'Idle'
  | 'ShootLast'
  | 'ReloadOne'
  | 'ReloadOne2'
  | 'ReloadOneLoop'
  | 'ReloadOne2Loop'
  | 'ReloadFull'
  | 'ReloadFullEnd';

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
 * A clip that holds one frame of `clip` (a two-key loop of identical poses, so nothing moves). Every clip of the pistol starts
 * and ends on the same pose, which is `Take`'s last frame; `Take` keys every bone, the others only some. The shotgun's start
 * and end on `Idle`'s first frame.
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

/** Share of the Idle loop's motion taken out at full aim: the shotgun's sights wander about 0.35 degrees, 0.14 aimed. */
const IDLE_AIM_CALM = 0.6;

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
  /** How far the weapon is aimed (0 to 1), set by the Viewmodel each frame; drives `aimTuck`. */
  aim = 0;
  private still = false;
  private readonly tuck: { bone: THREE.Object3D; axis: THREE.Vector3; rad: number } | null = null;
  private readonly hides: { meshes: THREE.Object3D[]; from: number } | null = null;
  /** The aim tuck applied at the last update, taken off again before the mixer runs. */
  private readonly tuckApplied = new THREE.Quaternion();
  private readonly tuckUndo = new THREE.Quaternion();
  /** The held rest frame is mixed under the Idle loop while aiming (`IDLE_AIM_CALM`), so the sights wander less. */
  private calming = false;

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
    // Rest pose: `Take`'s last frame (the hands on the gun), or `Idle`'s first, held. With an Idle clip the rest pose moves.
    const take = gltf.animations.find((c) => c.name.replace(/^.*\|/, '') === 'Take');
    const idle = gltf.animations.find((c) => c.name.replace(/^.*\|/, '') === 'Idle');
    const rest = take ? holdFrame(take, 'Rest', 'last') : idle ? holdFrame(idle, 'Rest', 'first') : null;
    if (rest) {
      this.actions.set('Rest', this.mixer.clipAction(rest));
      this.durations.set('Rest', rest.duration);
    }
    // ReloadFull's last part (the bolt dropped) as a separate action, so a reload that is full early can cross-fade into it.
    const full = gltf.animations.find((c) => c.name.replace(/^.*\|/, '') === 'ReloadFull');
    if (full) {
      const end = full.clone();
      end.name = 'ReloadFullEnd';
      this.actions.set('ReloadFullEnd', this.mixer.clipAction(end));
      this.durations.set('ReloadFullEnd', end.duration);
    }
    if (spec.aimTuck) {
      const bone = this.model.getObjectByName(spec.aimTuck.bone);
      if (bone) this.tuck = { bone, axis: new THREE.Vector3(...spec.aimTuck.axis).normalize(), rad: THREE.MathUtils.degToRad(spec.aimTuck.deg) };
    }
    if (spec.aimHides) {
      const names = spec.aimHides.materials;
      const meshes: THREE.Object3D[] = [];
      this.model.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if ((o as THREE.Mesh).isMesh && m && names.includes(m.name)) meshes.push(o);
      });
      this.hides = { meshes, from: spec.aimHides.from };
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
    const rest = this.actions.get('Rest');
    if (this.calming && rest && next !== rest) {
      if (fade > 0) rest.fadeOut(fade);
      else rest.stop();
    }
    this.calming = false;
    this.current = next;
    this.currentName = name;
  }

  /** Back to rest: the Idle loop where the model has one (not with reduced motion, see `setStill`), else the held rest frame. */
  playRest(fade = 0.1): void {
    if (!this.still && this.actions.has('Idle')) this.play('Idle', { fade, loop: true });
    else this.play('Rest', { fade, loop: true });
  }

  /** While the Idle loop plays, mix the held rest frame under it in proportion to the aim. */
  private calmIdle(): void {
    const idle = this.actions.get('Idle');
    const rest = this.actions.get('Rest');
    if (this.currentName !== 'Idle' || !idle || !rest) return;
    const k = IDLE_AIM_CALM * THREE.MathUtils.clamp(this.aim, 0, 1);
    if (k > 0 && !this.calming) {
      rest.reset();
      rest.setLoop(THREE.LoopRepeat, Infinity);
      rest.play();
      this.calming = true;
    }
    if (!this.calming) return;
    // `weight`, not setEffectiveWeight, which would cancel a cross-fade into Idle still under way (the fade scales the weight).
    idle.weight = 1 - k;
    rest.weight = k;
  }

  /** Reduced motion: rest on the held frame instead of the Idle loop. Switches over at once if the weapon is resting. */
  setStill(still: boolean): void {
    if (still === this.still) return;
    this.still = still;
    if (this.currentName === 'Idle' || this.currentName === 'Rest') this.playRest(0.2);
  }

  update(dt: number): void {
    const tuck = this.tuck;
    // The tuck goes on top of the clip: take last frame's off first, as a clip that does not key the bone leaves it in place.
    if (tuck) tuck.bone.quaternion.multiply(this.tuckUndo.copy(this.tuckApplied).invert());
    this.calmIdle();
    this.mixer.update(dt);
    if (tuck) {
      this.tuckApplied.setFromAxisAngle(tuck.axis, tuck.rad * THREE.MathUtils.clamp(this.aim, 0, 1));
      tuck.bone.quaternion.multiply(this.tuckApplied);
    }
    if (this.hides) for (const m of this.hides.meshes) m.visible = this.aim < this.hides.from;
  }
}

/** The loaded viewmodels: the pistol and shotgun always, the rifle only where it can be held (ep04-scar-rifle D2). */
export type WeaponModels = Record<'pistol' | 'shotgun', GlbWeapon> & { rifle?: GlbWeapon };

/** The models carry the same pair of gloves (and JUST's two the same sleeves), so the others use the pistol's textures. */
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
