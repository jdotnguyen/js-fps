import * as THREE from 'three';
import type { Interactions } from '../actors/interaction.ts';
import type { Navigator } from '../ai/nav.ts';
import type { EventBus, EventName } from '../core/events.ts';
import type { Input } from '../core/input.ts';
import type { GamepadFrame } from '../core/gamepad.ts';
import type { DifficultyPreset, DifficultyTable } from '../data/types/difficulty.ts';
import type { ObjectiveDef, ObjectiveTable } from '../data/types/objectives.ts';
import { BarkSystem, type BarkLine } from '../dialogue/barks.ts';
import { HintDirector } from '../dialogue/hints.ts';
import { fixtureMaterial, type Materials } from '../render/materials.ts';
import { Toasts } from '../ui/toast.ts';
import { CompassHud } from '../ui/hud/compassHud.ts';
import { ObjectiveHud } from '../ui/hud/objectiveHud.ts';
import { WorldMarkerHud } from '../ui/hud/worldMarkerHud.ts';
import { MAP_DECK_H, type MapModel, type MapState, type MapStation } from '../ui/mapModel.ts';
import { MapScreen } from '../ui/mapScreen.ts';
import { NavPulse } from '../ui/navPulse.ts';
import { ObjectiveTracker, type Flags, type LooseBus } from '../ui/objectives.ts';
import { buildRoomAdjacency, guidesShown, resolveWorldMarker, type CompassObjectiveInput, type RoomAdjacency, type WorldMarkerResult } from '../ui/wayfinding.ts';
import type { Level } from '../world/level.ts';
import { Supplies } from './supplies.ts';
import { HighlightOverlay, highlightCentre, type HighlightEntry, type HighlightSource } from '../render/highlightOverlay.ts';
import { activeHighlights, highlightRefsOf } from './highlightSet.ts';
import type { AmmoWeapon } from './pickups.ts';
import { isKeyPickup } from '../data/types/level.ts';

declare module '../core/events.ts' {
  interface EventMap {
    'objective:set': { id: string };
    'objective:done': { id: string };
    /** A map station filled in an area (ADR-0024). `rooms`: newly known room ids. */
    'map:revealed': { area: string; station: string; rooms: string[] };
    /** First time this session the player walks into an area that has an unused map station. */
    'map:areaEntered': { area: string };
    /** Barks: low on ammo (loaded + reserve under one magazine). */
    'player:lowAmmo': { weapon: string; total: number };
    /** Barks: health under 30. */
    'player:lowHealth': { hp: number };
    /** A jump scare or explosion: Jay's "Ah!" (sequences fire it with `emit`). */
    'player:startled': Record<string, never>;
    'bark:idle': Record<string, never>;
  }
}

/** What the speech manager offers (dialogue/speech.ts); null before it exists. */
export interface GuidanceSpeech {
  speaking(): { priority: string; speaker?: string } | null;
  say(id: string, opts?: { at?: () => { x: number; y: number; z: number }; channel?: string; overlap?: boolean }): unknown;
  stop(id: string): void;
}

export interface GuidanceDeps {
  events: EventBus;
  input: Input;
  ui: HTMLElement;
  scene: THREE.Scene;
  camera?: THREE.Camera | null;
  materials: Materials;
  interactions: Interactions;
  toasts: Toasts;
  level: Level | null;
  model: MapModel | null;
  mapState: MapState | null;
  objectives: ObjectiveTable;
  /** A live target can move with a drop, or be available only to a player-requested pulse. */
  objectivePosition?: (id: string, flags: Flags, manualPulse: boolean) => { x: number; y: number; z: number } | null;
  barkLines: readonly BarkLine[];
  speech: GuidanceSpeech | null;
  /** Says a hint that has a way of its own to be said (Giles's, from his hiding place in the Conservatory); false: as any other. */
  sayHint?: (id: string) => boolean;
  /** Head position of a speaker for positional voices (squadmates), or null. */
  speakerAt?: (speaker: string) => { x: number; y: number; z: number } | null;
  nav: () => Navigator | null;
  difficulties: DifficultyTable;
  preset: () => DifficultyPreset;
  flags: () => Flags;
  mode: () => string;
  /** On rails, cutscene, or a tutorial pop-up open: no map, hints or barks. */
  busy: () => boolean;
  /**
   * The part of `busy` that stops even an urgent callout (Giles's "Reloading!", squad-gun-discipline D6): a tutorial pop-up
   * or flying. Pause and menus are `mode`. Absent: all of `busy`.
   */
  paused?: () => boolean;
  /** True when a scripted scene belonging to `room` is currently running. */
  sceneRunning?: (room: string) => boolean;
  /** A squadmate is held by a scripted scene: no hurt grunt or call for help from him (squad-hit-reactions D10). */
  mateScripted?: (id: string) => boolean;
  /** The `objectiveMarkers` setting; absent: on. */
  objectiveMarkers?: () => boolean;
  /** On rails (letterbox bars): hide the compass, objective list, and world markers. */
  onRails?: () => boolean;
  openMap: () => void;
  resume: () => void;
  player: {
    feet(): { x: number; y: number; z: number };
    yaw(): number;
    hp(): number;
    alive(): boolean;
    grabbed(): boolean;
    heal(n: number): boolean;
  };
  ammo: () => Partial<Record<AmmoWeapon, { loaded: number; reserve: number; mag: number }>>;
  addAmmo: (w: AmmoWeapon, n: number) => void;
  /** False: what dies drops no rounds (default: it may). */
  dropsAmmo?: () => boolean;
  /** Weapon pickups (ADR-0005 shotgun): false if already carried. */
  giveWeapon?: (w: AmmoWeapon) => boolean;
  /** A copy of a loaded kit prop's model (the gun a weapon pickup shows), or null. */
  propModel?: (id: string) => THREE.Object3D | null;
  itemName: (id: string) => string;
  holds: (id: string) => boolean;
  /** KeyboardEvent codes bound to an action. */
  keys: (action: 'map') => readonly string[];
}

/**
 * Props the player carries that are not inventory items, by the id an objective's `targetWhenHeld.item` may name. The
 * spare power cell (`cell:held`) counts as held, so the R11 objective swaps from the cell to the dock (ep01-playthrough-audit D13).
 */
export const CARRIED_PROPS: readonly string[] = ['power_cell'];

/**
 * Wires the ADR-0024 map and objectives and the barks and hints into the running
 * game, plus supply pickups (ADR-0005/0008): one object so `main.ts` only creates it,
 * steps it and renders it.
 */
export class Guidance {
  readonly tracker: ObjectiveTracker;
  readonly hud: ObjectiveHud;
  readonly compass: CompassHud;
  readonly worldMarkers: WorldMarkerHud;
  /** The glow on the object an active objective points at (ep01-wayfinding-signs D2). */
  readonly highlight: HighlightOverlay;
  readonly map: MapScreen | null;
  readonly pulse: NavPulse;
  readonly hints: HintDirector;
  readonly barks: BarkSystem;
  readonly supplies: Supplies;
  private readonly d: GuidanceDeps;
  private readonly adjacency: RoomAdjacency;
  private readonly tmpPos = new THREE.Vector3();
  private spotlight = false;
  private readonly areasEntered = new Set<string>();
  private lowAmmoSaid = false;
  private lowHealthSaid = false;
  private lastMode = 'title';
  /** Carried props (`CARRIED_PROPS`) Jay holds now. */
  private readonly carried = new Set<string>();
  /** Wall map panel groups by station id, for `map:` highlights and targets. */
  private readonly stationGroups = new Map<string, THREE.Group>();
  /** Held: an inventory item or a carried prop. */
  private readonly holds = (id: string): boolean => this.d.holds(id) || this.carried.has(id);

  constructor(d: GuidanceDeps) {
    this.d = d;
    const bus = loose(d.events);
    this.tracker = new ObjectiveTracker(d.objectives, d.flags, bus);
    this.hud = new ObjectiveHud(d.ui, this.tracker);
    this.compass = new CompassHud(d.ui);
    this.worldMarkers = new WorldMarkerHud(d.ui);
    this.highlight = new HighlightOverlay(d.scene);
    this.adjacency = buildRoomAdjacency(d.model?.doors ?? [], d.model?.passages ?? []);
    this.pulse = new NavPulse(d.nav);
    d.scene.add(this.pulse.group);

    const speech = d.speech;
    const speaking = (): { priority: string; speaker?: string } | null => speech?.speaking() ?? null;
    const SQUAD_SPEAKERS = new Set(['engineer', 'medic']);
    const say = (id: string, speaker?: string, overlap = false): void => {
      if (!speech) return;
      // Squadmates (Giles, Okafor) play non-positionally so their combat yells and callouts never drop out
      // when they stand behind Jay or face away during a firefight.
      const at =
        speaker && speaker !== 'player' && !SQUAD_SPEAKERS.has(speaker) && d.speakerAt
          ? (): { x: number; y: number; z: number } => d.speakerAt!(speaker) ?? d.player.feet()
          : undefined;
      // Barks and hints share one channel of their own, so they never wait on a scene the player cannot hear
      // (dialogue-channels). Jay's cry at a hit waits for nothing at all.
      speech.say(id, { ...(at ? { at } : {}), ...(overlap ? { overlap } : { channel: 'ambient' }) });
    };
    this.barks = new BarkSystem({
      lines: d.barkLines,
      bus,
      speech: { speaking, say: (id, sp, opts) => say(id, sp, opts?.overlap), stop: (id) => speech?.stop(id) },
      blocked: () => d.mode() !== 'playing' || d.busy(),
      paused: () => d.mode() !== 'playing' || (d.paused ? d.paused() : d.busy()),
      grabbed: () => d.player.grabbed(),
      idleAfter: 75,
      phase: () => (d.flags()['drop_started'] ? 'post_drop' : 'morning'),
      playerRoom: () => {
        if (!d.level) return null;
        const f = d.player.feet();
        this.tmpPos.set(f.x, f.y + 1, f.z);
        return d.level.roomAt(this.tmpPos)?.data.id ?? null;
      },
      ...(d.sceneRunning ? { sceneRunning: d.sceneRunning } : {}),
      ...(d.mateScripted ? { mateScripted: d.mateScripted } : {}),
      flag: (name) => !!d.flags()[name],
      setFlag: (name) => void (d.flags()[name] = true),
    });
    const lineSpeaker = new Map(d.barkLines.map((l) => [l.id, l.speaker]));
    this.hints = new HintDirector({
      active: () => this.tracker.active(),
      delays: () => d.preset().hintDelay,
      speech: { speaking, say: (id) => void (d.sayHint?.(id) || say(id, lineSpeaker.get(id))) },
      blocked: () => d.mode() !== 'playing' || d.busy() || this.barks.inCombat || !d.player.alive(),
      distance: (o) => this.distanceTo(o),
      onPulse: (o) => this.firePulse(o),
    });
    this.supplies = new Supplies({
      scene: d.scene,
      materials: d.materials,
      events: d.events,
      placed: (d.level?.source.pickups ?? []).filter((p) => !isKeyPickup(p)),
      difficulties: d.difficulties,
      preset: d.preset,
      flags: d.flags,
      feet: d.player.feet,
      hp: d.player.hp,
      heal: d.player.heal,
      ammo: d.ammo,
      addAmmo: d.addAmmo,
      ...(d.dropsAmmo ? { dropsAmmo: d.dropsAmmo } : {}),
      ...(d.giveWeapon ? { giveWeapon: d.giveWeapon } : {}),
      ...(d.propModel ? { propModel: d.propModel } : {}),
    });
    d.events.on('pickup:taken', (p) => {
      const what = p.kind === 'weapon_shotgun' ? 'Breacher shotgun · press 2'
        : p.kind === 'weapon_rifle' ? 'SCAR rifle · press 3'
        : p.kind === 'medkit' ? `Medkit · +${p.amount} health`
        : `+${p.amount} ${p.kind === 'ammo_pistol' ? 'pistol rounds' : p.kind === 'ammo_rifle' ? 'rifle rounds' : 'shells'}`;
      d.toasts.show('Picked up', what);
    });

    this.map =
      d.model && d.mapState
        ? new MapScreen({
            parent: d.ui,
            events: d.events,
            model: d.model,
            state: d.mapState,
            objectives: this.tracker,
            player: () => ({ ...d.player.feet(), yaw: d.player.yaw() }),
            currentRoom: () => d.level?.currentRoomId() ?? null,
            itemName: d.itemName,
            holds: this.holds,
            mapKeys: () => d.keys('map'),
            close: d.resume,
            title: `Station map · ${d.level?.name ?? ''}`,
          })
        : null;
    if (d.model && d.mapState) this.buildStations(d.model, d.mapState);

    d.events.on('cell:held' as never, ((p: { held?: boolean }) => {
      if (p?.held === true) this.carried.add('power_cell');
      else this.carried.delete('power_cell');
    }) as never);
    d.events.on('level:reset' as never, (() => this.carried.clear()) as never);
    d.events.on('room:entered', ({ id }) => this.onRoom(id));
    d.events.on('objective:set', () => this.hints.progress());
    d.events.on('objective:done', () => this.hints.progress());
    d.events.on('game:restarted', () => this.fresh(true));
    d.events.on('game:mode', ({ mode }) => {
      if (mode === 'playing' && this.lastMode === 'title') this.fresh(true);
      else if (mode === 'playing') this.supplies.reset();
      this.lastMode = mode;
    });
    d.events.on('player:damaged', ({ hp }) => {
      if (hp < 30 && hp > 0 && !this.lowHealthSaid) {
        this.lowHealthSaid = true;
        d.events.emit('player:lowHealth', { hp });
      } else if (hp >= 45) this.lowHealthSaid = false;
    });
    d.events.on('weapon:fired', ({ weapon }) => {
      const a = d.ammo()[weapon as AmmoWeapon];
      if (!a) return;
      const total = a.loaded + a.reserve;
      if (total <= a.mag && !this.lowAmmoSaid) {
        this.lowAmmoSaid = true;
        d.events.emit('player:lowAmmo', { weapon, total });
      } else if (total > a.mag * 2) this.lowAmmoSaid = false;
    });
    d.events.on('pickup:taken', () => {
      this.lowAmmoSaid = false;
    });
  }

  /** The map screen is up. */
  get mapOpen(): boolean {
    return this.map?.isOpen ?? false;
  }

  controller(frame: GamepadFrame): void {
    this.map?.controller(frame);
  }

  /** Fixed step while playing (and no tutorial pop-up is blocking). */
  update(dt: number): void {
    const { input } = this.d;
    if (this.d.mode() !== 'playing') return;
    const free = !this.d.busy();
    if (free && this.map && input.wasPressed('map')) {
      this.d.openMap();
      return;
    }
    if (input.wasPressed('objective')) this.hud.recall();
    if (free && input.wasPressed('navPulse')) {
      const focus = this.hints.focus() ?? this.tracker.active()[0] ?? null;
      if (focus) this.firePulse(focus, true);
    }
    this.hints.update(dt);
    this.barks.update(dt);
    this.supplies.update(dt);
    this.pulse.update(dt);
  }

  /** Elevate compass and objective list above the wayfinding spotlight backdrop. */
  setSpotlight(on: boolean): void {
    this.spotlight = on;
    this.hud.setSpotlight(on);
    this.compass.setSpotlight(on);
  }

  /** Room ids that count as "the objective's room" for adjacency-gated world markers. */
  private targetRoomsOf(o: ObjectiveDef, pos: { x: number; y: number; z: number }): string[] {
    const ref = this.targetRefOf(o);
    if (ref?.startsWith('room:')) return [ref.slice(5)];
    if (ref?.startsWith('door:')) {
      const id = ref.slice(5);
      const door = this.d.model?.doors.find((d) => d.id === id);
      if (door) return [...new Set(door.rooms)];
    }
    const r = this.d.level?.roomAt(this.tmpPos.set(pos.x, pos.y + 0.5, pos.z))?.data.id;
    return r ? [r] : [];
  }

  /** Per rendered frame (real time). */
  render(frameDt: number): void {
    const rails = this.d.onRails?.() ?? false;
    const playing = this.d.mode() === 'playing' && !this.mapOpen && !rails;
    this.hud.update(frameDt, playing);
    const active = playing ? this.tracker.active() : [];
    const shown = guidesShown(playing, this.spotlight, this.d.objectiveMarkers?.() ?? true);
    const feet = this.d.player.feet();
    const yaw = this.d.player.yaw();
    const compassItems: CompassObjectiveInput[] = [];
    const markerItems: WorldMarkerResult[] = [];
    const playerRoom = this.d.level?.currentRoomId() ?? null;
    for (const o of active) {
      const pos = this.targetOf(o);
      if (!pos) continue;
      compassItems.push({ id: o.id, pos, required: o.required });
      if (shown.markers) {
        const m = resolveWorldMarker(o.id, o.required, playerRoom, feet, this.targetRoomsOf(o, pos), pos, this.adjacency);
        if (m) {
          // The tether ends on the glowing object itself (the first still glowing), not on the anchor point above the floor.
          const refs = m.kind === 'target' ? highlightRefsOf(o, this.holds) : [];
          const source = refs.map((ref) => this.glowingSourceOf(ref)).find((s) => s?.room === playerRoom) ?? null;
          const centre = source ? highlightCentre(source, this.tmpPos) : null;
          if (centre) m.point = { x: centre.x, y: centre.y, z: centre.z };
          markerItems.push(m);
        }
      }
    }
    this.updateHighlights(shown.glow, active, playerRoom);
    this.compass.update(shown.compass, feet, yaw, compassItems);
    this.worldMarkers.update(shown.markers, this.d.camera ?? null, markerItems);
  }

  /** What a `prop:` or `pickup:` highlight draws, with the room it is in; null when nothing is there to glow. */
  private highlightSourceOf(ref: string): HighlightSource | null {
    const level = this.d.level;
    if (!level) return null;
    const [kind, id] = ref.split(':') as [string, string];
    if (kind === 'prop') return level.highlightSource(ref);
    if (kind === 'map') {
      const group = this.stationGroups.get(id);
      const room = level.source.mapStations?.find((s) => s.id === id)?.room;
      return group && room ? { room, parts: [], live: [group] } : null;
    }
    const key = level.pickupHighlight(id);
    if (key) return { room: key.room, parts: [], live: [key.mesh] };
    const mesh = this.supplies.meshOf(id);
    const room = level.source.pickups?.find((p) => p.id === id)?.room;
    return mesh && room ? { room, parts: [], live: [mesh] } : null;
  }

  /** A highlight's source while it still glows: null once its `doneWhen` flag is set (a document already read). */
  private glowingSourceOf(ref: string): HighlightSource | null {
    const source = this.highlightSourceOf(ref);
    return source?.doneWhen !== undefined && this.d.flags()[source.doneWhen] ? null : source;
  }

  /** Per frame: glow the objects of the active objectives in Jay's room; clear in the frame one completes or swaps. */
  private updateHighlights(show: boolean, active: readonly ObjectiveDef[], playerRoom: string | null): void {
    const entries: HighlightEntry[] = [];
    if (show) {
      const sources = new Map<string, HighlightSource | null>();
      const sourceOf = (ref: string): HighlightSource | null => {
        if (!sources.has(ref)) sources.set(ref, this.glowingSourceOf(ref));
        return sources.get(ref) ?? null;
      };
      for (const h of activeHighlights(active, this.holds, playerRoom, (ref) => sourceOf(ref)?.room ?? null)) {
        entries.push({ key: h.ref, source: sourceOf(h.ref)!, required: h.required });
      }
    }
    this.highlight.set(entries);
    this.highlight.update(performance.now() / 1000);
  }

  /** Explicit target ref for `o`, swapping to `targetWhenHeld` once its item is carried. */
  targetRefOf(o: ObjectiveDef): string | undefined {
    if (o.targetWhenHeld && this.holds(o.targetWhenHeld.item)) return o.targetWhenHeld.target;
    return o.target;
  }

  /** Where an objective points: its explicit target, else the nearest room of its area. */
  targetOf(o: ObjectiveDef, manualPulse = false): { x: number; y: number; z: number } | null {
    const live = this.d.objectivePosition?.(o.id, this.d.flags(), manualPulse);
    if (live) return live;
    const level = this.d.level;
    const ref = this.targetRefOf(o);
    if (ref && level) {
      const [kind, id] = ref.split(':') as [string, string];
      const p = kind === 'anchor' ? level.anchor(id)?.pos : kind === 'map' ? this.stationGroups.get(id)?.position : level.anchorPosition(kind as 'door' | 'room', id);
      if (p) return { x: p.x, y: kind === 'anchor' ? p.y : Math.floor(p.y / MAP_DECK_H) * MAP_DECK_H, z: p.z };
    }
    const model = this.d.model;
    if (!o.area || !model) return null;
    const me = this.d.player.feet();
    let best: { x: number; y: number; z: number } | null = null;
    let bestD = Infinity;
    for (const r of model.rooms) {
      if (r.area !== o.area || r.hidden) continue;
      const dd = Math.hypot(r.center[0] - me.x, r.center[1] - me.z);
      if (dd < bestD) {
        bestD = dd;
        best = { x: r.center[0], y: r.deck * MAP_DECK_H, z: r.center[1] };
      }
    }
    return best;
  }

  private distanceTo(o: ObjectiveDef): number | null {
    const t = this.targetOf(o);
    if (!t) return null;
    const me = this.d.player.feet();
    return Math.hypot(t.x - me.x, t.z - me.z) + Math.abs(t.y - me.y);
  }

  private firePulse(o: ObjectiveDef, manual = false): void {
    const t = this.targetOf(o, manual);
    if (t) this.pulse.fire(this.d.player.feet(), t);
  }

  private fresh(dropsToo: boolean): void {
    this.hints.reset();
    this.barks.reset();
    this.areasEntered.clear();
    this.lowAmmoSaid = this.lowHealthSaid = false;
    if (dropsToo) this.supplies.reset();
    // Rooms walked are drawn even if the save came from before map tracking.
    const cur = this.d.level?.currentRoomId();
    if (cur) this.d.mapState?.enter(cur);
  }

  private onRoom(id: string): void {
    const state = this.d.mapState;
    const model = this.d.model;
    if (!state || !model) return;
    if (state.enter(id)) this.hints.progress();
    const room = model.rooms.find((r) => r.id === id);
    if (!room || this.areasEntered.has(room.area)) return;
    this.areasEntered.add(room.area);
    if (model.stations.some((s) => s.reveals === room.area) && !state.isRevealed(room.area)) this.d.events.emit('map:areaEntered', { area: room.area });
  }

  /** Wall map panels: a dark frame with a glowing screen; "Download map" fills in the area. */
  private buildStations(model: MapModel, state: MapState): void {
    const screen = fixtureMaterial('#5fd6ff', 1.6);
    const done = fixtureMaterial('#39ff9e', 1.4);
    const frameGeo = new THREE.BoxGeometry(0.9, 0.7, 0.06);
    const screenGeo = new THREE.PlaneGeometry(0.78, 0.56);
    const source = this.d.level?.source.mapStations ?? [];
    for (const st of model.stations) {
      const data = source.find((s) => s.id === st.id);
      const yaw = ((data?.rot ?? 0) * Math.PI) / 180;
      const y = data?.pos[1] ?? 1.2;
      const g = new THREE.Group();
      g.name = `mapStation:${st.id}`;
      const frame = new THREE.Mesh(frameGeo, this.d.materials.paintDark);
      const face = new THREE.Mesh(screenGeo, screen);
      face.position.z = 0.031;
      g.add(frame, face);
      g.position.set(st.pos[0], y + 1.35, st.pos[1]);
      g.rotation.y = yaw;
      this.d.scene.add(g);
      this.stationGroups.set(st.id, g);
      const r = 0.55;
      const station: MapStation = st;
      this.d.interactions.add({
        id: `mapStation:${st.id}`,
        get prompt() {
          return state.isRevealed(station.reveals) ? 'Map downloaded' : 'Download map';
        },
        box: { min: [st.pos[0] - r, y + 0.9, st.pos[1] - r], max: [st.pos[0] + r, y + 1.8, st.pos[1] + r] },
        enabled: () => !state.isRevealed(station.reveals),
        use: () => {
          const rooms = state.reveal(station.reveals);
          face.material = done;
          const label = station.reveals.replace(/_/g, ' ');
          this.d.toasts.show('Map downloaded', `${label.charAt(0).toUpperCase()}${label.slice(1)} · ${rooms.length} new ${rooms.length === 1 ? 'room' : 'rooms'}`);
          this.d.events.emit('map:revealed', { area: station.reveals, station: station.id, rooms });
          this.hints.progress();
        },
      });
      // A loaded save may already hold the area.
      this.d.events.on('game:mode', () => {
        face.material = state.isRevealed(station.reveals) ? done : screen;
      });
    }
  }

  /** Detach window listeners owned by the map screen (session teardown). */
  dispose(): void {
    this.map?.dispose();
    this.highlight.dispose();
  }
}

function loose(bus: EventBus): LooseBus {
  return {
    on: (name, fn) => bus.on(name as EventName, fn as never),
    emit: (name, payload) => bus.emit(name as EventName, (payload ?? {}) as never),
  };
}
