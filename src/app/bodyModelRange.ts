import { castSpec } from '../actors/castLooks.ts';

/**
 * Which streamed body models a room or a scene needs, and which rooms are near the player (body-model-streaming,
 * openspec stream-cast-body-models D2). Pure: built once at level load from the level data and the sequences.
 */

/** The parts of the level data the tables read. */
export interface RangeLevel {
  rooms: ReadonlyArray<{
    id: string;
    visibleFrom?: readonly string[] | undefined;
    npcs?: ReadonlyArray<{ id: string; look: string; model?: string | undefined; visualKey?: string | undefined }> | undefined;
    /** Enemy spawn points, active or not: the body each uses is the room's (body-model-streaming). */
    spawns?: ReadonlyArray<{ id: string; model?: string | undefined; look?: string | undefined }> | undefined;
  }>;
  doors: ReadonlyArray<{ id: string; between: readonly [string, string] | readonly string[] }>;
}

/** The parts of a sequence the tables read. */
export interface RangeSequence {
  id: string;
  /** The room (or rooms) the scene plays in (scene-presence): what it spawns streams in near them. */
  room?: string | readonly string[];
  steps: readonly unknown[];
}

/** A level NPC's body model, resolved the way `NpcDirector.create` resolves it (null: a procedural body). */
export function npcModel(look: string, npcId: string, model?: string): string | null {
  return model ?? castSpec(look, npcId).model ?? null;
}

/** Each level NPC's id, authored room and body model. */
export function levelNpcModels(level: RangeLevel): Array<{ id: string; room: string; model: string | null }> {
  return level.rooms.flatMap((r) => (r.npcs ?? []).map((n) => ({
    id: n.id, room: r.id, model: npcModel(n.look, n.visualKey ?? n.id, n.model),
  })));
}

/**
 * A spawn point's body model, resolved the way `EnemyDirector.spawn` resolves it: its own `model`, else its `look`'s
 * (null: a procedural or randomly picked body, nothing to stream).
 */
export function spawnPointModel(spawn: { id: string; model?: string | undefined; look?: string | undefined }): string | null {
  if (spawn.model !== undefined) return spawn.model;
  return spawn.look !== undefined ? castSpec(spawn.look, spawn.id).model ?? null : null;
}

/** Room id -> the streamed models its NPCs and its enemy spawn points use. Rooms with none are left out. */
export function roomModels(level: RangeLevel, streamed: (model: string) => boolean): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const add = (room: string, model: string | null): void => {
    if (!model || !streamed(model)) return;
    let set = out.get(room);
    if (!set) out.set(room, (set = new Set()));
    set.add(model);
  };
  for (const n of levelNpcModels(level)) add(n.room, n.model);
  for (const r of level.rooms) for (const sp of r.spawns ?? []) add(r.id, spawnPointModel(sp));
  return out;
}

/** Fields of a step that name an NPC by id. Other string fields name one as `npc:<id>`. */
const NPC_FIELDS = new Set(['npc', 'attacker', 'victim']);

/** The NPC ids a list of steps names, at any depth. */
function stepNpcs(steps: unknown, out: Set<string>): void {
  if (Array.isArray(steps)) {
    for (const s of steps) stepNpcs(s, out);
    return;
  }
  if (!steps || typeof steps !== 'object') return;
  for (const [key, value] of Object.entries(steps)) {
    if (typeof value === 'string') {
      if (NPC_FIELDS.has(key)) out.add(value);
      else if (value.startsWith('npc:')) out.add(value.slice(4));
    } else if (value && typeof value === 'object') {
      stepNpcs(value, out);
    }
  }
}

/**
 * The body models of the NPCs a list of steps spawns (`spawn` with a `kind`, at any depth), resolved the way the
 * spawn resolves them: a scene-only actor, such as the Freight Storage scientists, is in no room's NPC list.
 */
function spawnModels(steps: unknown, out: Set<string>): void {
  if (Array.isArray(steps)) {
    for (const s of steps) spawnModels(s, out);
    return;
  }
  if (!steps || typeof steps !== 'object') return;
  const o = steps as Record<string, unknown>;
  if (o['do'] === 'spawn' && typeof o['npc'] === 'string') {
    const m = npcModel(typeof o['kind'] === 'string' ? o['kind'] : o['npc'], o['npc']);
    if (m) out.add(m);
  }
  for (const value of Object.values(o)) if (value && typeof value === 'object') spawnModels(value, out);
}

/** Sequence id -> the streamed models of the level NPCs it names and the NPCs it spawns. Sequences with none are left out. */
export function sceneModels(sequences: readonly RangeSequence[], level: RangeLevel, streamed: (model: string) => boolean): Map<string, Set<string>> {
  const byNpc = new Map(levelNpcModels(level).map((n) => [n.id, n.model]));
  const out = new Map<string, Set<string>>();
  for (const seq of sequences) {
    const ids = new Set<string>();
    stepNpcs(seq.steps, ids);
    const set = new Set<string>();
    for (const id of ids) {
      const m = byNpc.get(id);
      if (m && streamed(m)) set.add(m);
    }
    const spawned = new Set<string>();
    spawnModels(seq.steps, spawned);
    for (const m of spawned) if (streamed(m)) set.add(m);
    if (set.size) out.set(seq.id, set);
  }
  return out;
}

/**
 * Room id -> the streamed models the scenes playing there spawn, so they load with the room's lead time, before the scene
 * starts (a scene's own set only streams once it runs).
 */
export function roomSpawnModels(sequences: readonly RangeSequence[], streamed: (model: string) => boolean): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const seq of sequences) {
    if (seq.room === undefined) continue;
    const spawned = new Set<string>();
    spawnModels(seq.steps, spawned);
    for (const room of typeof seq.room === 'string' ? [seq.room] : seq.room) {
      for (const m of spawned) {
        if (!streamed(m)) continue;
        let set = out.get(room);
        if (!set) out.set(room, (set = new Set()));
        set.add(m);
      }
    }
  }
  return out;
}

/** The level's rooms as a graph: a door is one step, a room seen from another (an open passage, glass) is none. */
export interface RoomGraph {
  /** Room -> rooms one door away, with the door. */
  doors: Map<string, Array<{ room: string; door: string }>>;
  /** Room -> rooms zero steps away (`visibleFrom`, either way round). */
  open: Map<string, Set<string>>;
}

export function roomGraph(level: RangeLevel): RoomGraph {
  const doors = new Map<string, Array<{ room: string; door: string }>>();
  const open = new Map<string, Set<string>>();
  const link = (a: string, b: string): void => {
    if (a === b) return;
    let s = open.get(a);
    if (!s) open.set(a, (s = new Set()));
    s.add(b);
  };
  for (const r of level.rooms) {
    for (const other of r.visibleFrom ?? []) {
      link(r.id, other);
      link(other, r.id);
    }
  }
  for (const d of level.doors) {
    const [a, b] = d.between as readonly [string, string];
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      let list = doors.get(from);
      if (!list) doors.set(from, (list = []));
      list.push({ room: to, door: d.id });
    }
  }
  return { doors, open };
}

/** Rooms within `steps` doors of `room`, each with its distance in steps (`room` itself is 0). */
export function roomsWithin(graph: RoomGraph, room: string, steps: number): Map<string, number> {
  const dist = new Map<string, number>();
  // 0-1 breadth-first: open links cost nothing, doors one step.
  const deque: string[] = [room];
  dist.set(room, 0);
  while (deque.length) {
    const cur = deque.shift()!;
    const d = dist.get(cur)!;
    for (const next of graph.open.get(cur) ?? []) {
      if ((dist.get(next) ?? Infinity) <= d) continue;
      dist.set(next, d);
      deque.unshift(next);
    }
    if (d >= steps) continue;
    for (const { room: next } of graph.doors.get(cur) ?? []) {
      if ((dist.get(next) ?? Infinity) <= d + 1) continue;
      dist.set(next, d + 1);
      deque.push(next);
    }
  }
  return dist;
}

/**
 * The streamed models in range now (D2): those the rooms within reach of the player's room place, those of every
 * running scene, and those of NPCs standing in a room within reach, wherever they were placed.
 */
export function modelsInRange(
  range: BodyModelRange,
  playerRoom: string | null,
  scenes: Iterable<string>,
  places: Iterable<{ model: string; pos: { x: number; y: number; z: number } }>,
  roomOf: (pos: { x: number; y: number; z: number }) => string | null,
  out = new Set<string>(),
): Set<string> {
  for (const s of scenes) for (const m of range.scenes.get(s) ?? []) out.add(m);
  if (!playerRoom) return out;
  range.modelsNear(playerRoom, out);
  const reach = range.reach(playerRoom);
  for (const p of places) {
    if (out.has(p.model)) continue;
    const room = roomOf(p.pos);
    if (room && reach.has(room)) out.add(p.model);
  }
  return out;
}

/** How many doors of lead time a streamed model gets (D2). */
export const STREAM_STEPS = 2;

/**
 * The range tables for one level: what each room and scene needs, and the reach from each room. Built at level load.
 */
export class BodyModelRange {
  readonly graph: RoomGraph;
  readonly rooms: Map<string, Set<string>>;
  readonly scenes: Map<string, Set<string>>;
  private readonly reachCache = new Map<string, Map<string, number>>();
  private readonly farCache = new Map<string, string[]>();

  constructor(level: RangeLevel, sequences: readonly RangeSequence[], streamed: (model: string) => boolean) {
    this.graph = roomGraph(level);
    this.rooms = roomModels(level, streamed);
    for (const [room, models] of roomSpawnModels(sequences, streamed)) {
      let set = this.rooms.get(room);
      if (!set) this.rooms.set(room, (set = new Set()));
      for (const m of models) set.add(m);
    }
    this.scenes = sceneModels(sequences, level, streamed);
  }

  /** Rooms within STREAM_STEPS of `room`, with their distance. */
  reach(room: string): Map<string, number> {
    let r = this.reachCache.get(room);
    if (!r) this.reachCache.set(room, (r = roomsWithin(this.graph, room, STREAM_STEPS)));
    return r;
  }

  /** The streamed models the rooms within reach of `room` place. */
  modelsNear(room: string, out = new Set<string>()): Set<string> {
    for (const r of this.reach(room).keys()) for (const m of this.rooms.get(r) ?? []) out.add(m);
    return out;
  }

  /**
   * The rooms behind `door` seen from room `from`: the door's other room and every room open to it, less those open to
   * `from` (already in view).
   */
  farSide(door: { between: readonly string[] }, from: string): string[] {
    const [a, b] = door.between as readonly [string, string];
    const key = `${a}|${b}|${from}`;
    let out = this.farCache.get(key);
    if (!out) {
      const other = from === a ? b : a;
      const near = roomsWithin(this.graph, from, 0);
      out = [...roomsWithin(this.graph, other, 0).keys()].filter((r) => !near.has(r));
      this.farCache.set(key, out);
    }
    return out;
  }
}
