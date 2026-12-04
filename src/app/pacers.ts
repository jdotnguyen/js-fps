import * as THREE from 'three';
import type { AudioEngine } from '../audio/engine.ts';
import type { SampleName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import type { RoomData } from '../data/types/level.ts';
import type { PacerBody } from '../render/fx/pacerBodies.ts';
import { ManualCaster, shadowCasters } from '../render/shadowCasters.ts';
import { DEFAULT_SPEED, holdsStill, lapPath, pacerDrawn, PacingRoute, RoarClock } from '../world/pacers.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** Hide or show one scenery creature (spec scenery-creatures). A level reset undoes it. */
    'pacer:show': { id: string; show: boolean };
  }
}

/** What the pacers need of the level. */
export interface PacerLevel {
  readonly source: { readonly rooms: readonly RoomData[] };
  anchor(id: string): { pos: THREE.Vector3; yaw: number } | null;
  roomVisible(id: string): boolean;
  /** A `lampsOnly` room's box: its creature, like its walls, is lit only by lamps inside it. */
  lampBox?(id: string): THREE.Box3 | null;
}

export interface PacerDeps {
  level: PacerLevel;
  events: EventBus;
  audio: AudioEngine;
  /** The game's flags, read for each pacer's `hiddenWhen`. */
  flags: () => Record<string, unknown>;
  /** A line of dialogue is playing. */
  speaking: () => boolean;
}

type Spec = NonNullable<RoomData['pacers']>[number];

interface Pacer {
  spec: Spec;
  room: string;
  body: PacerBody;
  path: THREE.Vector3[];
  yaw: number;
  route: PacingRoute;
  clock: RoarClock | null;
  /** `pacer:show`'s word, until a level reset. */
  shown: boolean | null;
  /** Its body as a moving shadow caster: cached shadow maps in its reach redraw while it is drawn (shadow-rich-rooms D4). */
  caster: ManualCaster;
}

/** A roar comes from about head height of where the creature stands. */
const ROAR_HEIGHT = 2.5;
/** The view test's sphere round a pacer's feet, by creature (m): centre height and radius, generous. */
const VIEW_BOUNDS: Record<string, { y: number; r: number }> = { juggernaut: { y: 2.6, r: 3.6 }, stalker: { y: 0.9, r: 1.8 } };

/** A pacer's body as a shadow caster: the view sphere round its feet while it is drawn. */
function pacerCaster(creature: string, root: THREE.Object3D): ManualCaster {
  const b = VIEW_BOUNDS[creature] ?? { y: 1.5, r: 3 };
  return new ManualCaster((out) => {
    if (!root.visible || !root.parent) return false;
    out.center.copy(root.position);
    out.center.y += b.y;
    out.radius = b.r;
    return true;
  });
}

/** Every pacer listed in the level's rooms, with its room. */
export function levelPacers(level: PacerLevel): Array<{ room: string; spec: Spec }> {
  return level.source.rooms.flatMap((r) => (r.pacers ?? []).map((spec) => ({ room: r.id, spec })));
}

/**
 * The level's scenery creatures (spec scenery-creatures, openspec ep02-vault-checkpoint D5, D6): loaded with the
 * session, one body per pacer; each walks its lap while its room is drawn, hides by event or flag, and roars, muffled,
 * when its clock says so.
 */
export class Pacers {
  private readonly list: Pacer[];
  private readonly d: PacerDeps;
  private readonly unsubs: Array<() => void> = [];
  private readonly at = new THREE.Vector3();
  private readonly frustum = new THREE.Frustum();
  private readonly viewProj = new THREE.Matrix4();
  private readonly sphere = new THREE.Sphere();

  private constructor(list: Pacer[], d: PacerDeps) {
    this.list = list;
    this.d = d;
    this.unsubs.push(
      d.events.on('pacer:show', ({ id, show }) => {
        const p = this.list.find((x) => x.spec.id === id);
        if (p) p.shown = show;
        else console.warn(`[pacers] pacer:show: no pacer "${id}"`);
      }),
      d.events.on('level:reset' as never, (() => this.reset()) as never),
    );
    for (const p of list) {
      this.place(p);
      this.unsubs.push(shadowCasters.add(p.caster));
    }
    const sounds = [...new Set(list.flatMap((p) => p.spec.roar?.sounds ?? []))] as SampleName[];
    if (sounds.length) void d.audio.loadSamples({ names: sounds, concurrency: 2 });
  }

  /** Load the level's pacers' bodies (none, and nothing imported, for a level without pacers). */
  static async load(deps: PacerDeps, baseUrl: string): Promise<Pacers | null> {
    const found = levelPacers(deps.level);
    if (!found.length) return null;
    const { loadPacerBody } = await import('../render/fx/pacerBodies.ts');
    const list: Pacer[] = [];
    await Promise.all(
      found.map(async ({ room, spec }) => {
        const body = await loadPacerBody(spec.creature, baseUrl, deps.level.lampBox?.(room) ?? undefined);
        if (!body) return; // the loader warned; the room stays empty
        const path = lapPath(spec.route).map((pt) => {
          if (typeof pt !== 'string') return new THREE.Vector3(pt[0], pt[1], pt[2]);
          const a = deps.level.anchor(pt);
          return a ? a.pos.clone() : new THREE.Vector3();
        });
        // A one-point route holds still there, facing its anchor's yaw; a lap starts facing its first leg.
        const first = spec.route[0];
        const yaw = holdsStill(spec.route)
          ? typeof first === 'string'
            ? (deps.level.anchor(first)?.yaw ?? 0)
            : 0
          : Math.atan2(path[1]!.x - path[0]!.x, path[1]!.z - path[0]!.z);
        list.push({
          spec,
          room,
          body,
          path,
          yaw,
          route: new PacingRoute(spec.pause),
          clock: spec.roar ? new RoarClock(spec.roar.every, spec.roar.near) : null,
          shown: null,
          caster: pacerCaster(spec.creature, body.root),
        });
      }),
    );
    return new Pacers(list, deps);
  }

  /** Their roots, to add to the scene and to warm with the other late models. */
  get roots(): THREE.Object3D[] {
    return this.list.map((p) => p.body.root);
  }

  /**
   * One step: walk the shown pacers whose rooms are drawn; roar when due. With `camera`, a pacer told to hide while the
   * player can see it stays until he cannot (openspec ep02-wing-breach D6); without one it goes at once.
   */
  update(dt: number, listener: THREE.Vector3, camera?: THREE.Camera): void {
    const speaking = this.d.speaking();
    let frustum: THREE.Frustum | null = null;
    for (const p of this.list) {
      const hiddenByFlag = p.spec.hiddenWhen !== undefined && Boolean(this.d.flags()[p.spec.hiddenWhen]);
      const shown = (p.shown ?? true) && !hiddenByFlag;
      const roomDrawn = this.d.level.roomVisible(p.room);
      const wasDrawn = p.body.root.visible;
      let inView = false;
      if (!shown && wasDrawn && roomDrawn && camera) {
        if (!frustum) {
          camera.updateMatrixWorld();
          this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          frustum = this.frustum.setFromProjectionMatrix(this.viewProj);
        }
        const b = VIEW_BOUNDS[p.spec.creature] ?? { y: 1.5, r: 3 };
        this.sphere.center.copy(p.body.root.position).setY(p.body.root.position.y + b.y);
        this.sphere.radius = b.r;
        inView = frustum.intersectsSphere(this.sphere);
      }
      const drawn = pacerDrawn({ shown, roomDrawn, wasDrawn, inView });
      p.body.root.visible = drawn;
      if (drawn) {
        if (!holdsStill(p.spec.route) && p.route.update(dt, p.body.standing)) p.body.walk(p.path, p.spec.speed ?? DEFAULT_SPEED);
        p.body.update(dt);
        // It breathes and shifts even standing, so its shadow redraws every drawn frame.
        p.caster.bump();
      }
      if (!p.clock || !p.spec.roar) continue;
      this.at.copy(p.body.root.position);
      const distance = Math.hypot(this.at.x - listener.x, this.at.z - listener.z);
      if (p.clock.update(dt, { shown, distance, speaking })) this.roar(p);
    }
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    for (const p of this.list) p.body.dispose();
    this.list.length = 0;
  }

  private roar(p: Pacer): void {
    const r = p.spec.roar!;
    const name = r.sounds[Math.floor(Math.random() * r.sounds.length)] as SampleName;
    if (!this.d.audio.hasSound(name)) return;
    const [lo, hi] = r.rate ?? [0.85, 0.85];
    const position = this.at.copy(p.body.root.position).setY(p.body.root.position.y + ROAR_HEIGHT).clone();
    this.d.audio.play(name, {
      bus: 'sfx',
      position,
      gain: r.gain ?? 1,
      rate: lo! + (hi! - lo!) * Math.random(),
      ...(r.cutoff !== undefined ? { cutoff: r.cutoff } : { muffled: true }),
      occlude: false,
      refDistance: 4,
    });
    if (p.body.root.visible) p.body.roar();
  }

  private place(p: Pacer): void {
    if (p.spec.sits && p.body.sit) p.body.sit(p.path[0]!, p.yaw);
    else p.body.place(p.path[0]!, p.yaw);
  }

  /**
   * Apply the flags at once, as a load does: a pacer hidden by its flag or by `pacer:show` goes now, even in view. A
   * story jump calls this after setting its flags, since it lands the player before they are set.
   */
  snap(): void {
    for (const p of this.list) {
      const hiddenByFlag = p.spec.hiddenWhen !== undefined && Boolean(this.d.flags()[p.spec.hiddenWhen]);
      if (p.shown === false || hiddenByFlag) p.body.root.visible = false;
    }
  }

  private reset(): void {
    for (const p of this.list) {
      p.shown = null;
      p.route.reset();
      p.clock?.reset();
      this.place(p);
    }
  }
}
