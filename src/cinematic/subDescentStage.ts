import * as THREE from 'three';
import type { GoreSystem } from '../actors/gore.ts';
import { Humanoid, type HumanoidContext } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import type { SubDescentScene } from '../data/types/cinematic.ts';
import type { Emote } from '../data/types/dialogue.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { posesJson } from '../data/poseFiles.ts';
import { ActorRig } from './actorRig.ts';
import type { CinematicStage, CutView } from './player.ts';
import type { SubDescentAssets } from './subDescentAssets.ts';
import { CabinSet, CONSOLE_SLOPE } from './subDescentCabin.ts';
import { descentCues, DescentOcean } from './subDescentOcean.ts';
import { CallPhone, Earbud, PersonalPhone, SealedCase, SCREEN_LIGHT } from './subDescentProps.ts';
import type { SubDescentSample } from './subDescentTimeline.ts';
import type { CameraSample } from './timeline.ts';

/**
 * The Sub Descent's stage (openspec ep02-sub-descent-cinematic D5-D8): one set, drawn whole every frame. The cabin, with
 * Josh in the front seat facing the viewport, his hands resting where his pose holds them and the earbud in his right
 * ear, the case on the seat beside him, the phone face-up on the console and the papers on the rear bench; and outside the
 * viewport the ocean, scrolling past (subDescentOcean.ts). Every light stays in the scene from the first frame to the
 * last, dimmed when it is not wanted (a light that came and went would change every program), and everything is drawn
 * for the warm-up (`reveal`), so no program is first built while the scene plays.
 */

/** Josh: the scene's one actor (the caller is a murmur in his earbud, D10). */
export const JOSH = 'josh';
/** His height, for the body model's fit. */
const JOSH_HEIGHT = 1.8;
/**
 * The earbud at his right ear, in his head bone's frame (`head`: -z his facing, +y up, +x his right), measured against
 * his skin in the sandbox (`subDescent.probe()`): the bud in the ear's bowl, its stem down along his jaw. The bowl is the
 * hollow at y 0.045-0.05, z 0-0.008, its rim out at x 0.077; the bud sat 27 mm higher, on top of the ear, until the
 * user's note (2026-12-03). The stem tips forward and out, clear of the lobe.
 */
export const EARBUD_AT = { position: [0.069, 0.049, 0.007] as const, rotation: [0.5, 0, 0.15] as const };

/** Nobody is hurt here: no gore. */
const NO_GORE = {} as GoreSystem;

type Staging = Pick<SubDescentScene, 'staging' | 'cues' | 'cut' | 'personal'>;

export class SubDescentStage implements CinematicStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.02, 140);
  readonly cabin: CabinSet;
  readonly ocean: DescentOcean;
  readonly josh: Humanoid;
  readonly phone: CallPhone;
  /** His own phone on the table behind him (the user's notes, 2026-12-03). */
  readonly personal: PersonalPhone;
  readonly earbud: Earbud;
  readonly case: SealedCase;
  private readonly rig: ActorRig;
  private readonly poses = new PoseLibrary(loadPoseFile(posesJson));
  private readonly eye = new THREE.Vector3();
  /** The sub's rock this frame (the shape going by), put on the camera. */
  private readonly rock = { roll: 0, lift: 0 };
  private disposed = false;

  constructor(assets: Pick<SubDescentAssets, 'bodies' | 'mocap'>, scene: Staging, firstPose: string) {
    const { staging } = scene;
    this.scene.background = new THREE.Color(0x000000);
    this.cabin = new CabinSet();
    this.ocean = new DescentOcean(descentCues(scene));
    this.scene.add(this.cabin.group, this.cabin.rig, this.ocean.group);

    this.case = new SealedCase();
    this.case.group.position.fromArray(staging.props.case.position);
    this.case.group.rotation.y = THREE.MathUtils.degToRad(staging.props.case.yaw);
    this.cabin.group.add(this.case.group);

    // The phone face-up on the console's slanted top: lying flat (its screen up, its top to -z), turned by its yaw, then
    // tipped with the console toward the seat.
    this.phone = new CallPhone();
    const { phone } = staging.props;
    this.phone.group.position.fromArray(phone.position);
    this.phone.group.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 0, 1), -CONSOLE_SLOPE)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(phone.yaw)))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    this.cabin.group.add(this.phone.group);
    this.phone.light.intensity = SCREEN_LIGHT.candela;

    // His own phone face-up on the table: lying flat (its screen up, its top to -z), turned by its yaw.
    this.personal = new PersonalPhone(scene.personal);
    const own = staging.props.personal;
    this.personal.group.position.fromArray(own.position);
    this.personal.group.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(own.yaw))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    this.cabin.group.add(this.personal.group);

    const mark = staging.cast[JOSH];
    if (!mark) throw new Error('sub descent: the staging has no "josh"');
    const ctx: HumanoidContext = { poses: this.poses, gore: NO_GORE, bodyModels: assets.bodies, mocap: assets.mocap };
    this.josh = new Humanoid({ seed: JOSH, outfit: 'crew', model: JOSH, profile: JOSH, height: JOSH_HEIGHT, role: 'npc', pose: firstPose }, ctx);
    this.josh.group.position.fromArray(mark.position);
    this.josh.setHeading(THREE.MathUtils.degToRad(mark.yaw));
    this.josh.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.scene.add(this.josh.group);
    // No hand is placed on anything: the pose holds them (D8).
    this.rig = new ActorRig(this.josh, this.poses, firstPose, mark.body ?? null, assets.bodies.get(JOSH)?.handBones ?? []);

    this.earbud = new Earbud();
    this.earbud.group.position.fromArray(EARBUD_AT.position);
    this.earbud.group.rotation.fromArray([...EARBUD_AT.rotation, 'XYZ']);
    this.josh.bones.head.add(this.earbud.group);
  }

  /** Everything drawn at once, for the warm-up: Thalassa armed, and nothing left out for being off camera. */
  reveal(): () => void {
    const armed = this.ocean.station.visible;
    this.ocean.station.visible = true;
    // Drawn whole, whatever the first camera sees: the unseen frame then uploads every buffer and Josh's skin too, not
    // the first cut that shows them (an 83 ms frame on the first build, found profiling, task 12.1).
    const culled: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.frustumCulled || !((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints)) return;
      o.frustumCulled = false;
      culled.push(o);
    });
    return () => {
      for (const o of culled) o.frustumCulled = true;
      this.ocean.station.visible = armed;
    };
  }

  cut(view: CutView): void {
    const josh = view.cast[JOSH];
    if (josh) this.rig.cut(josh, this.camera.position);
  }

  /**
   * The scene's own state this frame: his look's turn, the cabin's power (the lights in front of him out for the last
   * shot), the ocean, the docking light and the phone's screen and glow.
   */
  frame(sample: SubDescentSample, t: number): void {
    const view = sample.view;
    if (view) {
      this.rig.move = view.move;
      this.rig.headTilt = view.headTilt;
      const josh = view.cast[JOSH];
      if (josh) this.rig.look(josh);
      // By the shot drawn now (its cut and camera are applied just after this).
      this.eye.fromArray(view.camera.position);
    }
    this.cabin.setPower(sample.power, sample.front);
    this.ocean.update(t, this.eye, { shape: sample.shape, station: sample.station });
    this.cabin.setDocking(sample.docking.level, sample.docking.sweep);
    this.phone.light.intensity = SCREEN_LIGHT.candela * sample.front;
    this.phone.update(sample.call);
    this.personal.update(sample.personal, sample.power);
    this.rock.roll = sample.rock.roll;
    this.rock.lift = sample.rock.lift;
  }

  settle(): void {
    this.rig.settle(this.camera.position);
  }

  update(dt: number): void {
    this.rig.step(dt, this.camera.position);
  }

  speak(speaker: string, text: string, emote: Emote | null, seconds: number, id: string): void {
    if (speaker === JOSH) this.josh.speak(text, emote, seconds, id);
  }

  setCamera(sample: CameraSample, aspect: number): void {
    const camera = this.camera;
    camera.position.fromArray(sample.position);
    camera.lookAt(...sample.target);
    // The sub rocks as the shape goes by: the camera, fixed to the sub, rolls and lifts with it.
    camera.position.y += this.rock.lift;
    camera.rotateZ(this.rock.roll);
    camera.fov = sample.fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  /** Free Josh's body, the props, the cabin and the ocean. His body model belongs to the assets. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.earbud.dispose();
    this.phone.dispose();
    this.personal.dispose();
    this.josh.dispose();
    this.case.dispose();
    this.cabin.dispose();
    this.ocean.dispose();
    this.scene.clear();
  }
}
