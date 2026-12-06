import * as THREE from 'three';
import { pauseShadow } from './shadowMapKeep.ts';
import { cookieTexture } from './cookies.ts';
import { FlashlightRange, type RangeProbe } from './flashlightRange.ts';

/** Flashlight shadow biases and soft-PCF radius in texels (`PCFShadowMap` since r183). */
export const FLASHLIGHT_SHADOW = { bias: -0.0004, normalBias: 0.02, radius: 2 } as const;

/**
 * Player flashlight (ADR-0004): a shadow-casting spot carried at the left of the chest, always
 * pointing exactly where the camera looks (player-flashlight spec: no model, no delay). Toggling changes intensity
 * only (hiding a light would recompile materials).
 */
export class Flashlight {
  readonly light: THREE.SpotLight;
  intensity = 70;
  /** Off at the start: the first dark area teaches the key (ADR-0025). */
  on = false;
  private readonly camera: THREE.Camera;
  private readonly dir = new THREE.Vector3(0, 0, -1);
  private readonly right = new THREE.Vector3();
  private level = 0;
  /** Close-range dimming (ep01-playthrough-audit D17); without a probe the beam is always at full strength. */
  private range: FlashlightRange | null = null;

  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    this.camera = camera;
    this.light = new THREE.SpotLight(0xfff1dc, this.intensity, 24, THREE.MathUtils.degToRad(26), 0.55, 2);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.bias = FLASHLIGHT_SHADOW.bias;
    this.light.shadow.normalBias = FLASHLIGHT_SHADOW.normalBias;
    this.light.shadow.radius = FLASHLIGHT_SHADOW.radius;
    this.light.shadow.camera.near = 0.1;
    // A faint lens pattern on every tier: hot spot, ring, smudges (player-flashlight "The beam has a lens pattern").
    this.light.map = cookieTexture('lens');
    scene.add(this.light, this.light.target);
    camera.getWorldDirection(this.dir);
  }

  toggle(): void {
    this.on = !this.on;
  }

  /**
   * Measure the distance to the surface at the beam's centre (null: nothing in range). The beam then dims while that
   * surface is close (player-flashlight "The beam dims on close surfaces"). Pass null to remove it.
   */
  setRangeProbe(probe: RangeProbe | null): void {
    this.range = probe ? new FlashlightRange(probe) : null;
  }

  /** Current close-range scale on the beam (1 = full strength). */
  get rangeScale(): number {
    return this.range?.scale ?? 1;
  }

  update(dt: number): void {
    const step = Math.min(dt, 1 / 30);
    // The beam points exactly where the camera looks, on every frame: no spring, nothing that trails a turn.
    this.camera.getWorldDirection(this.dir);

    // Carried at the left of the chest: low and to the left, so it never glares on a right-hand weapon.
    this.right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.light.position.copy(this.camera.position).addScaledVector(this.right, -0.22);
    this.light.position.y -= 0.32;
    this.light.target.position.copy(this.light.position).addScaledVector(this.dir, 6);

    // Short fade instead of a hard snap when toggling.
    const goal = this.on ? 1 : 0;
    this.level += (goal - this.level) * Math.min(1, step * 18);
    let scale = 1;
    if (this.range) {
      // Probe only while the beam is lit; it settles at once when it comes back on.
      if (this.on || this.level > 0.001) scale = this.range.update(step);
      else this.range.idle();
    }
    this.light.intensity = this.intensity * this.level * scale;
    // Skip shadow-map rendering while off without toggling castShadow (which recompiles materials).
    if (this.level > 0.001) this.light.shadow.autoUpdate = true;
    else pauseShadow(this.light.shadow);
  }
}
