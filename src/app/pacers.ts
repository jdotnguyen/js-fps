import * as THREE from 'three';
import type { AudioEngine } from '../audio/engine.ts';
import type { SampleName } from '../audio/sounds.ts';
import type { EventBus, EventMap } from '../core/events.ts';
import type { RoomData } from '../data/types/level.ts';
import type { PacerBody } from '../render/fx/pacerBodies.ts';
import { contactBodies, type ContactBody, type ContactSample } from '../render/contactShadows.ts';
import { ShadowOnlySwap } from '../render/fx/shadowOnly.ts';
import { ManualCaster, shadowCasters } from '../render/shadowCasters.ts';
import { DEFAULT_SPEED, holdsStill, lapPath, pacerDrawn, PacingRoute, RoarClock } from '../world/pacers.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** Hide or show one scenery creature (spec scenery-creatures). A level reset undoes it. */
    'pacer:show': { id: string; show: boolean };
    /**
     * A scene walks one scenery creature (`pacerWalk`, openspec ep02-breach-hide-polish D3): it stands at the path's first
     * point and walks the rest, shown whatever its flag and room say, until its walk ends. `shadowOnly` draws it into
     * shadow maps alone, and `castFrom` (the lamp it walks under) casts its contact disc as its shadow where no shadow
     * light draws one; `hide` takes it away at the end; `instant` (a skip) ends the walk at once. A level reset undoes it.
     */
    'pacer:walk': { id: string; path: Array<{ x: number; y: number; z: number }>; speed?: number; shadowOnly?: boolean; castFrom?: { x: number; y: number; z: number }; hide?: boolean; instant?: boolean };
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
  /** Its body drawn only into shadow maps, made on a scene's first `shadowOnly` walk. */
  shadow: ShadowOnlySwap | null;
  /** A scene's walk (`pacer:walk`), in place of its own lap while it lasts. */
  scene: { hide: boolean; castFrom: THREE.Vector3 | null } | null;
  /** Its contact disc while a scene walks it as a shadow alone (held here: the registry holds it weakly). */
  contact?: ContactBody;
}

/** A creature walked as a shadow alone: the half-width of its floor shadow and its height (m), for its cast contact disc. */
const SHADOW_WALK_BODY: Record<string, { radius: number; height: number }> = { juggernaut: { radius: 1.6, height: 2.6 }, stalker: { radius: 0.7, height: 1.7 } };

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
      d.events.on('pacer:walk', (e) => {
        const p = this.list.find((x) => x.spec.id === e.id);
        if (p) this.sceneWalk(p, e);
        else console.warn(`[pacers] pacer:walk: no pacer "${e.id}"`);
      }),
      d.events.on('level:reset' as never, (() => this.reset()) as never),
    );
    for (const p of list) {
      this.place(p);
      this.unsubs.push(shadowCasters.add(p.caster));
      // Walked as a shadow alone, it is grounded by a contact disc too. Given the lamp it walks under, the disc is cast
      // from it: on Low, with no shadow lights, that is the shadow (ep02-breach-hide-polish D3).
      p.contact = {
        contactShadow: (out: ContactSample) => {
          if (!p.scene || !p.shadow?.on || !p.body.root.visible || !p.body.root.parent) return false;
          const size = SHADOW_WALK_BODY[p.spec.creature] ?? { radius: 0.8, height: 1.8 };
          out.at.copy(p.body.root.position);
          out.radius = size.radius;
          out.real = true;
          out.cast = p.scene.castFrom ? { from: p.scene.castFrom, height: size.height } : null;
          return true;
        },
      };
      this.unsubs.push(contactBodies.add(p.contact));
    }
    const sounds = [...new Set(list.flatMap((p) => p.spec.roar?.sounds ?? []))] as SampleName[];
    if (sounds.length) void d.audio.loadSamples({ names: sounds, concurrency: 2 });
  }

  /** Load the level's pacers' bodies (none, and nothing imported, for a level without pacers). `loadBody` is for tests. */
  static async load(deps: PacerDeps, baseUrl: string, loadBody?: (creature: Spec['creature'], baseUrl: string, box?: THREE.Box3) => Promise<PacerBody | null>): Promise<Pacers | null> {
    const found = levelPacers(deps.level);
    if (!found.length) return null;
    const loadPacerBody = loadBody ?? (await import('../render/fx/pacerBodies.ts')).loadPacerBody;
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
          shadow: null,
          scene: null,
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
      if (p.scene) {
        this.updateScene(p, dt);
        continue;
      }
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
    for (const p of this.list) {
      p.shadow?.dispose();
      p.body.dispose();
    }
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

  /**
   * Start (or, `instant`, finish) a scene's walk. The body stands at the path's first point unless it already stands
   * there, and walks the rest; with no further point it stands where it is put.
   */
  private sceneWalk(p: Pacer, e: EventMap['pacer:walk']): void {
    const path = e.path.map((v) => new THREE.Vector3(v.x, v.y, v.z));
    const castFrom = e.castFrom ? new THREE.Vector3(e.castFrom.x, e.castFrom.y, e.castFrom.z) : null;
    if (e.instant || path.length === 0) {
      if (e.hide) this.endScene(p);
      else if (path.length) {
        this.setShadowOnly(p, e.shadowOnly === true);
        p.scene = { hide: false, castFrom };
        p.body.place(path[path.length - 1]!, p.body.root.rotation.y);
      }
      return;
    }
    this.setShadowOnly(p, e.shadowOnly === true);
    const start = path[0]!;
    const next = path[1];
    if (!p.scene || p.body.root.position.distanceTo(start) > 0.3) {
      p.body.place(start, next ? Math.atan2(next.x - start.x, next.z - start.z) : p.body.root.rotation.y);
    }
    p.scene = { hide: e.hide === true, castFrom };
    p.body.root.visible = true;
    if (path.length > 1) p.body.walk(path, e.speed ?? DEFAULT_SPEED);
  }

  /** One step of a scene's walk; at its end a `hide` walk takes the creature away and back to its own lap. */
  private updateScene(p: Pacer, dt: number): void {
    p.body.root.visible = true;
    p.body.update(dt);
    p.caster.bump();
    if (p.scene!.hide && p.body.standing) this.endScene(p);
  }

  private endScene(p: Pacer): void {
    p.scene = null;
    this.setShadowOnly(p, false);
    p.body.root.visible = false;
    p.route.reset();
    this.place(p);
  }

  private setShadowOnly(p: Pacer, on: boolean): void {
    if (on && !p.shadow) p.shadow = new ShadowOnlySwap(p.body.root);
    p.shadow?.set(on);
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
      if (p.scene) this.endScene(p);
      const hiddenByFlag = p.spec.hiddenWhen !== undefined && Boolean(this.d.flags()[p.spec.hiddenWhen]);
      if (p.shown === false || hiddenByFlag) p.body.root.visible = false;
    }
  }

  private reset(): void {
    for (const p of this.list) {
      p.shown = null;
      p.scene = null;
      this.setShadowOnly(p, false);
      p.route.reset();
      p.clock?.reset();
      this.place(p);
    }
  }
}
