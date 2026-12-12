/**
 * Examinable objects standing in a level (openspec examine-objects D10, task 5.4): each room `examinables` entry is the
 * object's model built at its place in its saved part states, an "Examine" use that raises it in the hands
 * (`examine:open`), hidden while it is held and shown in its new state after, and offered no more once it has nothing
 * left to give. `Level` owns one of these when any room places an object and names no room or object itself.
 *
 * The models come from `render/examine/build.ts`, which loads on demand (`attach`): the placements, their uses and
 * their state are plain data until then. The photo textures stay the caller's (the held object shares them), so
 * `dispose` frees only the models this made.
 */
import * as THREE from 'three';
import type { Aabb } from '../actors/motor.ts';
import type { Interactable } from '../actors/interaction.ts';
import type { EventBus } from '../core/events.ts';
import { EXAMINE_OBJECTS } from '../data/examine/index.ts';
import type { ExamineObjectDef } from '../data/types/examine.ts';
import type { ExaminableData } from '../data/types/level.ts';
import { ExamineLogic, examineFlagKey, type ExamineFlags } from '../game/examine/logic.ts';
import type { ExamineModel, ExamineTextures } from '../render/examine/build.ts';

/** The builder this needs from `render/examine/build.ts`. */
export interface ExamineModelLib {
  buildExamineObject(id: string, textures?: ExamineTextures): ExamineModel;
}

/** Half the side of the cube an examinable is used through: the objects are small, and 2 m away is a few pixels. */
const USE_HALF = 0.1;

interface Entry {
  data: ExaminableData;
  room: string;
  /** Holds the world copy at its place, orientation and (once built) model. */
  holder: THREE.Group;
  model: ExamineModel | null;
  /** The flags the copy was last drawn from. */
  signature: string;
  held: boolean;
  box: Aabb;
}

export interface ExaminableWorldDeps {
  events: Pick<EventBus, 'on' | 'emit'>;
  /** The live save flags (replaced on a load: read through this each time). */
  flags: () => Readonly<ExamineFlags> | undefined;
  /** The group a room's pieces are in (hidden with the room), or null for no such room. */
  roomGroup: (room: string) => THREE.Object3D | null | undefined;
  objects?: Readonly<Record<string, ExamineObjectDef>>;
}

/** The orientation of a placement: yaw about the vertical, then pitch, then roll (degrees). */
export function examinableQuaternion(d: Pick<ExaminableData, 'yaw' | 'pitch' | 'roll'>): THREE.Quaternion {
  const deg = THREE.MathUtils.degToRad;
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(d.pitch ?? 0), deg(d.yaw ?? 0), deg(d.roll ?? 0), 'YXZ'));
}

export class ExaminableWorld {
  private readonly d: ExaminableWorldDeps;
  private readonly objects: NonNullable<ExaminableWorldDeps['objects']>;
  private readonly entries: Entry[] = [];
  private readonly offs: Array<() => void> = [];
  private disposed = false;

  constructor(placements: ReadonlyArray<{ room: string; data: ExaminableData }>, deps: ExaminableWorldDeps) {
    this.d = deps;
    this.objects = deps.objects ?? EXAMINE_OBJECTS;
    for (const { room, data } of placements) {
      const holder = new THREE.Group();
      holder.name = `examinable:${data.id}`;
      holder.position.set(...data.pos);
      holder.quaternion.copy(examinableQuaternion(data));
      holder.visible = false;
      const [x, y, z] = data.pos;
      this.entries.push({
        data,
        room,
        holder,
        model: null,
        signature: '',
        held: false,
        box: { min: [x - USE_HALF, y - USE_HALF, z - USE_HALF], max: [x + USE_HALF, y + USE_HALF, z + USE_HALF] },
      });
    }
    // Held in the hands, the world copy is hidden; put away, it shows the states it was left in (D10).
    this.offs.push(
      deps.events.on('examine:opened', ({ id }) => this.hold(id, true)),
      deps.events.on('examine:closed', ({ id }) => this.hold(id, false)),
    );
  }

  get count(): number {
    return this.entries.length;
  }

  /** The object ids placed (the sample plan and the session read whether any are). */
  ids(): string[] {
    return this.entries.map((e) => e.data.id);
  }

  /** The world copy of an examinable (tests, debug), or null before it is built. */
  modelOf(id: string): ExamineModel | null {
    return this.find(id)?.model ?? null;
  }

  /** Whether the world copy is drawn now (not held, not hidden by its flag, built). */
  shown(id: string): boolean {
    return this.find(id)?.holder.visible ?? false;
  }

  /** Build the models into their rooms. Safe to call again with the same lib (builds nothing twice). */
  attach(lib: ExamineModelLib, textures: ExamineTextures = {}): void {
    if (this.disposed) return;
    for (const e of this.entries) {
      if (e.model !== null) continue;
      const model = lib.buildExamineObject(e.data.object, textures);
      e.model = model;
      e.holder.add(model.object);
      const parent = this.d.roomGroup(e.room);
      if (parent) parent.add(e.holder);
      e.signature = '';
    }
    this.sync();
  }

  /** The "Examine" use of each placement. */
  interactables(): Interactable[] {
    return this.entries.map((e) => {
      const name = this.objects[e.data.object]?.name ?? e.data.object;
      return {
        id: `examine:${e.data.id}`,
        prompt: `Examine ${name}`,
        box: e.box,
        enabled: () => !e.held && !this.hidden(e) && !this.finished(e),
        use: () => this.d.events.emit('examine:open', { object: e.data.object, id: e.data.id }),
      };
    });
  }

  /** Redraw any world copy whose saved states changed (a restore, a load, a new game) and show or hide by flag. Per frame. */
  sync(): void {
    const flags = this.d.flags() ?? {};
    for (const e of this.entries) {
      const show = e.model !== null && !e.held && !this.hidden(e, flags);
      if (e.holder.visible !== show) e.holder.visible = show;
      if (!show || e.model === null) continue;
      const sig = this.signatureOf(e, flags);
      if (sig === e.signature) continue;
      e.signature = sig;
      const def = this.objects[e.data.object];
      if (def !== undefined) e.model.snap(ExamineLogic.fromFlags(def, flags));
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const off of this.offs) off();
    this.offs.length = 0;
    for (const e of this.entries) {
      e.holder.removeFromParent();
      e.model?.dispose();
      e.model = null;
    }
    this.entries.length = 0;
  }

  private find(id: string): Entry | undefined {
    return this.entries.find((e) => e.data.id === id);
  }

  private hold(id: string | null, held: boolean): void {
    const e = id !== null ? this.find(id) : undefined;
    if (e === undefined) return;
    e.held = held;
    // Its new state is drawn when it comes back.
    if (!held) e.signature = '';
    this.sync();
  }

  private hidden(e: Entry, flags: Readonly<ExamineFlags> | undefined = this.d.flags()): boolean {
    return e.data.hideFlag !== undefined && Boolean(flags?.[e.data.hideFlag]);
  }

  /** Nothing left to take: no longer offered (the model stays, in its solved state). */
  private finished(e: Entry): boolean {
    const def = this.objects[e.data.object];
    return def !== undefined && ExamineLogic.fromFlags(def, this.d.flags() ?? {}).solved();
  }

  private signatureOf(e: Entry, flags: Readonly<ExamineFlags>): string {
    const def = this.objects[e.data.object];
    if (def === undefined) return '';
    return def.parts.map((p) => String(flags[examineFlagKey(def.id, p.id)] ?? '')).join(',');
  }
}
