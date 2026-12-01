import { BodyModelStreamer, type StreamerLibrary } from './bodyModelStreamer.ts';
import { modelsInRange, type BodyModelRange } from './bodyModelRange.ts';

/**
 * Streamed body models in play (body-model-streaming, openspec stream-cast-body-models): the range from the player's
 * room, the streamer that loads and releases, the NPC bodies built and dropped with their models, and the door hold
 * that covers a model that is not ready (D6). The session wires it; this module names no room.
 */

type Pos = { x: number; y: number; z: number };

/** The NPC director calls streaming makes (`NpcDirector`). */
export interface StreamingNpcs {
  bodyPlaces(): Iterable<{ model: string; pos: Pos }>;
  modelPinned(model: string): boolean;
  dropBodies(model: string): void;
  buildWaiting(model: string): boolean;
}

export interface BodyStreamingDeps {
  library: StreamerLibrary;
  range: BodyModelRange;
  /** The streamed model ids. */
  streamed: readonly string[];
  doors: ReadonlyArray<{ id: string; between: readonly string[] }>;
  /** The room the player is in (null between rooms). */
  playerRoom(): string | null;
  roomOf(pos: Pos): string | null;
  /** Ids of the sequences running now. */
  runningScenes(): Iterable<string>;
  npcs: StreamingNpcs | null;
  /**
   * The model's warm steps (upload, sample compile; `warmSteps`), without its bodies, which this module builds after
   * them one per step.
   */
  warm(id: string): Iterator<unknown>;
  /** Scenes holding a streamed model in range until they end (D7). */
  extra?: () => Iterable<string>;
  /**
   * Models held for the whole session wherever the player is: the episode's player body (player-body-in-game D8). They
   * are in the start set, so they load before the fade, and are never released.
   */
  pinned?: readonly string[];
  onReady?(id: string): void;
}

export class BodyStreaming {
  readonly streamer: BodyModelStreamer;
  private readonly deps: BodyStreamingDeps;
  private readonly doors: Map<string, { id: string; between: readonly string[] }>;
  private readonly pinned: ReadonlySet<string>;

  constructor(deps: BodyStreamingDeps) {
    this.deps = deps;
    this.doors = new Map(deps.doors.map((d) => [d.id, d]));
    const streamedIds = new Set(deps.streamed);
    this.pinned = new Set((deps.pinned ?? []).filter((m) => streamedIds.has(m)));
    const pinned = this.pinned;
    const npcs = deps.npcs;
    this.streamer = new BodyModelStreamer({
      library: deps.library,
      streamed: deps.streamed,
      inRange: (out) => {
        modelsInRange(deps.range, deps.playerRoom(), deps.runningScenes(), npcs?.bodyPlaces() ?? [], deps.roomOf, out);
        for (const m of deps.extra?.() ?? []) out.add(m);
        return out;
      },
      pinned: (id) => pinned.has(id) || (npcs?.modelPinned(id) ?? false),
      warm: function* (id) {
        const it = deps.warm(id);
        try {
          while (!it.next().done) yield;
        } finally {
          it.return?.();
        }
        // Then its waiting bodies, one per frame.
        while (npcs?.buildWaiting(id)) yield;
      },
      drop: (id) => npcs?.dropBodies(id),
      ...(deps.onReady ? { onReady: deps.onReady } : {}),
    });
  }

  /** The streamed models in range of a start room, and the pinned ones (the loading screen's set, D8). */
  startSet(room: string | null): Set<string> {
    const set = modelsInRange(this.deps.range, room, this.deps.runningScenes(), this.deps.npcs?.bodyPlaces() ?? [], this.deps.roomOf);
    for (const m of this.pinned) set.add(m);
    return set;
  }

  /** May a body using `model` be built now (the NPC director's `bodyReady`). */
  bodyReady = (model: string): boolean => this.streamer.isReady(model);

  /**
   * The level's door hold (D6): does a room behind door `id`, seen from the player's room, use a streamed model that
   * is not ready? A failed model counts as ready, so it never holds.
   */
  holds = (id: string): boolean => {
    const door = this.doors.get(id);
    if (!door) return false;
    const from = this.deps.playerRoom();
    const [a, b] = door.between as readonly [string, string];
    // The player's side is the door's room in view from where they stand; from anywhere else, both sides count.
    const reach = from ? this.deps.range.reach(from) : null;
    const side = reach?.get(a) === 0 ? a : reach?.get(b) === 0 ? b : null;
    const rooms = side ? this.deps.range.farSide(door, side) : [a, b];
    for (const r of rooms) for (const m of this.deps.range.rooms.get(r) ?? []) if (!this.streamer.isReady(m)) return true;
    // An NPC that walked into a room behind the door brings its model with it.
    if (this.deps.npcs) {
      for (const p of this.deps.npcs.bodyPlaces()) {
        if (this.streamer.isReady(p.model)) continue;
        const r = this.deps.roomOf(p.pos);
        if (r && rooms.includes(r)) return true;
      }
    }
    return false;
  };

  tick(dt: number): void {
    this.streamer.tick(dt);
  }

  roomChanged(): void {
    this.streamer.roomChanged();
  }

  dispose(): void {
    this.streamer.dispose();
  }
}
