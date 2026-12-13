import * as THREE from 'three';
import { castSpec } from '../actors/castLooks.ts';
import type { GoreSystem } from '../actors/gore.ts';
import { Humanoid, type HumanoidContext } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { firstPose } from '../data/types/cinematic.ts';
import type { Emote } from '../data/types/dialogue.ts';
import { buildStairwellTower, type StairwellTower } from '../world/stairwellTower.ts';
import { ActorRig } from './actorRig.ts';
import type { MainStairwellAssets } from './mainStairwellAssets.ts';
import type { MainStairwellScene } from './mainStairwellData.ts';
import type { MainStairwellSample } from './mainStairwellTimeline.ts';
import type { CinematicStage, CutView } from './player.ts';
import type { CameraSample } from './timeline.ts';

const NO_GORE = {} as GoreSystem;
const deg = THREE.MathUtils.degToRad;

export class MainStairwellStage implements CinematicStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.05, 120);
  readonly tower: StairwellTower;
  readonly giles: ActorRig;
  readonly okafor: ActorRig;
  readonly radioProp: THREE.Group;
  private readonly deskLight = new THREE.PointLight(0x85f8ff, 0, 2);
  private readonly fingers = new THREE.Vector3();
  private readonly palm = new THREE.Vector3();
  private powered: boolean | null = null;
  private disposed = false;
  private readonly data: MainStairwellScene;

  constructor(assets: MainStairwellAssets, data: MainStairwellScene) {
    this.data = data;
    this.scene.background = new THREE.Color(0x04070a);
    this.scene.fog = new THREE.FogExp2(0x355363, 0.039);

    const poses = new PoseLibrary(loadPoseFile(posesJson));
    const hctx: HumanoidContext = { poses, gore: NO_GORE, bodyModels: assets.bodies, mocap: assets.mocap };

    this.tower = buildStairwellTower({
      shadowDecks: [1, 2, 3],
      includeLobbyHeroLight: true,
      includeDeck1Bulkhead: true,
      ...(assets.materials ? { materials: assets.materials } : {}),
    });
    this.scene.add(this.tower.root);

    this.tower.deck1Bulkhead!.beaconDomeMaterial.emissiveIntensity = 0;
    const warm = new THREE.PointLight(0xffa143, 5.1, 4.8);
    warm.position.set(-0.69, 1.87, -5.26);
    const fill = new THREE.PointLight(0xc2eaff, 3.4, 5.4);
    fill.position.set(0.06, 2.18, -1.36);
    this.deskLight.position.set(-4.34, 1.57, -5.18);
    const rim = new THREE.PointLight(0x89c6e6, 12, 7);
    rim.position.set(1.82, 3.03, -4.42);
    this.scene.add(warm, fill, rim, this.deskLight, new THREE.HemisphereLight(0xc3d9e3, 0x766854, 1.18));

    const makeActor = (id: 'giles' | 'okafor'): ActorRig => {
      const mark = data.staging.cast[id]!;
      const pose = firstPose(data, id);
      const body = new Humanoid({ ...castSpec(id, id), role: 'npc', pose }, hctx);
      body.group.position.fromArray(mark.position);
      body.setHeading(deg(mark.yaw));
      body.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.scene.add(body.group);
      return new ActorRig(body, poses, pose, mark.body ?? null, assets.bodies.get(castSpec(id, id).model!)?.handBones ?? []);
    };
    this.giles = makeActor('giles');
    this.okafor = makeActor('okafor');

    // Attach handheld radio prop to Okafor's right hand so it sits naturally with his body instead of floating.
    this.radioProp = this.buildRadioProp();
    const rightHand = this.okafor.body.bones.hand_R;
    if (rightHand) {
      this.radioProp.position.set(0, -0.1, 0);
      rightHand.add(this.radioProp);
    } else {
      this.radioProp.position.fromArray(data.staging.marks['radio']!);
      this.scene.add(this.radioProp);
    }
  }

  setCamera(sample: CameraSample, aspect: number): void {
    this.camera.fov = sample.fov;
    this.camera.aspect = aspect;
    this.camera.position.fromArray(sample.position);
    this.camera.lookAt(...sample.target);
    this.camera.updateProjectionMatrix();
  }

  speak(speaker: string, text: string, emote: Emote | null, seconds: number, id: string): void {
    if (speaker === 'engineer') this.giles.body.speak(text, emote, seconds, id);
    else if (speaker === 'medic') this.okafor.body.speak(text, emote, seconds, id);
  }

  cut(view: CutView): void {
    if (view.cast['giles']) this.giles.cut(view.cast['giles'], this.camera.position);
    const doc = view.cast['okafor'];
    if (doc) this.okafor.cut(doc, this.camera.position, doc.pose === 'okafor_step_rise' ? 0.94 : 0);
  }

  frame(sample: MainStairwellSample, t: number): void {
    const { view, stow, powered, rise, turn } = sample;
    if (!view) return;
    if (view.cast['giles']) this.giles.look(view.cast['giles']);
    if (view.cast['okafor']) this.okafor.look(view.cast['okafor']);
    if (powered !== this.powered) {
      this.powered = powered;
      this.tower.deck1Bulkhead!.setDeskPower(powered);
      this.deskLight.intensity = powered ? 1.25 : 0;
    }

    const smooth = THREE.MathUtils.smoothstep;
    const reach = smooth(t, this.data.panelAt + 0.5, 3.4);
    const touch = smooth(t, 10, 11) - smooth(t, 15.2, 16.2) + smooth(t, this.data.powerAt - 0.7, this.data.powerAt);
    // Pull out from the raised cover before passing the cable loops, then
    // work the switches below the strip. Fingertips extend beyond the wrist.
    const clear = Math.sin(reach * Math.PI);
    this.giles.moveHand('R', 0.09 - 0.35 * reach, 1.48 - 0.405 * reach + 0.02 * touch,
      -5.54 + 0.108 * reach + 0.115 * clear - 0.037 * touch);
    const glance = smooth(t, this.data.powerAt + 0.8, this.data.powerAt + 1.7)
      - smooth(t, this.data.standAt + 0.35, this.data.standAt + 1.65);
    this.giles.body.turnHeading(deg(this.data.staging.cast.giles!.yaw - 127 * glance));

    this.giles.headTilt = -12 * glance;

    const doc = this.okafor.body;
    const seat = this.data.staging.cast.okafor!;
    const end = this.data.handoff;
    doc.group.position.fromArray(seat.position);
    // Rise over the feet, then take two strides clear of the stair post before facing the desk.
    const walk = THREE.MathUtils.clamp((t - this.data.standAt - 0.79) / 1.58, 0, 1);
    const step = 0.27 * rise + 0.73 * smooth(walk, 0, 1);
    doc.speed = 1.68 * Math.sin(walk * Math.PI);
    doc.group.position.x += step * (end.position[0] - seat.position[0]);
    doc.group.position.z += smooth(walk, 0.17, 1) * (end.position[2] - seat.position[2]);
    const heading = THREE.MathUtils.lerp(seat.yaw, 35, smooth(walk, 0, 0.65));
    doc.turnHeading(deg(THREE.MathUtils.lerp(heading, end.yaw, smooth(turn, 0.55, 1))));
    const listen = smooth(t, 8.9, 10.1) * (1 - stow);
    // Take the radio down outside the coat, then lay the empty hand on the
    // right thigh. The wrist must turn with the forearm as it comes down.
    const rest = smooth(t, this.data.radio.offAt + 0.8, this.data.radio.offAt + 1.55);
    this.okafor.moveHand('R', 0.84 + 0.09 * stow - 0.12 * Math.sin(stow * Math.PI) - 0.076 * rest,
      1.03 - 0.49 * stow + 0.078 * rest, -2.73 - 0.055 * listen - 0.255 * stow + 0.315 * rest);
    this.okafor.orientHand('R', this.fingers.set(-0.03 - 0.115 * rest, 0.11 - 0.165 * rest, 0.15 - 0.14 * rest),
      this.palm.set(1 - rest, -rest, 0));
    this.radioProp.visible = stow < 1;
    doc.group.visible = view.id !== 'your_view';
  }

  update(dt: number): void {
    this.giles.step(dt, this.camera.position);
    this.okafor.step(dt, this.camera.position);
    if (this.radioProp.visible && this.radioProp.parent) {
      // Keep the aerial upright in the palm as the forearm turns.
      this.radioProp.parent.getWorldQuaternion(this.radioProp.quaternion).invert();
      // The hand's authored palm faces +X. Seat the grip inside the fingers, clear of the cuff.
      this.radioProp.position.set(0.032, 0.064, 0.075).applyQuaternion(this.radioProp.quaternion);
    }
  }

  settle(): void {
    this.giles.settle(this.camera.position);
    this.okafor.settle(this.camera.position);
  }

  reveal(): () => void {
    const wasRadio = this.radioProp.visible;
    this.radioProp.visible = true;
    const wasDoc = this.okafor.body.group.visible;
    this.okafor.body.group.visible = true;
    return () => {
      this.radioProp.visible = wasRadio;
      this.okafor.body.group.visible = wasDoc;
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.radioProp.removeFromParent();
    this.radioProp.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.giles.body.dispose();
    this.okafor.body.dispose();
    this.tower.root.removeFromParent();
    this.tower.dispose();
    this.scene.traverse((o) => { if (o instanceof THREE.Light) o.dispose(); });
    this.scene.clear();
  }

  private buildRadioProp(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.132, 0.054),
      new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.72, metalness: 0.35 }),
    );
    const ant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.006, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.6, metalness: 0.5 }),
    );
    ant.position.set(0, 0.127, -0.016);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.008, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x35e070, emissive: 0x22cc55, emissiveIntensity: 2.2 }),
    );
    led.position.set(-0.016, 0.053, 0.025);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.018, 12),
      new THREE.MeshStandardMaterial({ color: 0xb97c2d, roughness: 0.55 }));
    knob.position.set(0, 0.071, 0.012);
    g.add(knob);
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.003, 0.039),
        new THREE.MeshStandardMaterial({ color: 0x455055 }));
      rib.position.set(-0.019, 0.045 - i * 0.006, 0);
      g.add(rib);
    }
    g.add(body, ant, led);
    return g;
  }
}
