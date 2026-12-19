import * as THREE from 'three';
import { buildDiver } from '../../kit/kessler/buildDiver.ts';
import { buildPlant } from '../../kit/kessler/plant.ts';
import { buildColony } from '../../kit/kessler/biology.ts';
import { buildSeabed } from '../../kit/kessler/buildSeabed.ts';
import { trainDisplay } from '../../kit/kessler/stations.ts';
import { fittings, kesslerSurfaces } from '../../kit/kessler/fittings.ts';
import { ShepherdRig } from '../../kit/kessler/shepherd.ts';
import { CanvasScreen, Puffs, softDot } from '../../kit/kessler/southFx.ts';
import { boothParts, ceilingHatch, feedMonitor, floodBeam, freightIndicator, galleryWall, lockLamps, passageFrames, signalLamps } from '../../kit/kessler/southScenery.ts';
import { paintBerth, paintFeed, paintPlant, type PlantPage } from '../../kit/kessler/southScreens.ts';
import { AoMergeBuilder } from '../../kit/merge.ts';
import type { EventMap } from '../../../core/events.ts';
import { Rng } from '../../../core/rng.ts';
import { stationFlag, type SouthFlags } from '../../../game/southLine.ts';
import type { SetPiece, SetPieceActors } from '../types.ts';
import type { SoundName } from '../../../audio/sounds.ts';

declare module '../../../core/events.ts' {
  interface EventMap {
    'south:aim': { camera: THREE.Camera };
    'south:sound': { id: SoundName; gain: number };
    'south:state': { flags: SouthFlags; room: string; action?: string };
  }
}

/** K12 (room data): the gallery's half-width about the window centre, and its ceiling. */
const GALLERY = { half: 6, height: 4.4 };
/** Each flood's lamp head, offset across the window from its stage, and its beam's spread (colony frame). */
const FLOODS = [{ dx: -1.1, r: 0.9 }, { dx: 1.2, r: 1.1 }, { dx: -0.5, r: 1.7 }, { dx: 0.9, r: 1.2 }, { dx: 0, r: 2.7 }] as const;
/** How hard each stage's living part recoils as its light strikes. The fibres contract. */
const FLINCH = [0.04, 0.04, 0.13, 0.05, 0.06] as const;
/** What the floods keep after the lights go out: shapes, barely. */
const OUT_GLOW = 0.06;
/** Beats after the fifth light, and after the release, when no speech marks them (s). */
const LIGHTS_AFTER = { contract: 6.5, still: 15.5, out: 21 };
const DOCKING_AFTER = { release: 10.8, arrive: 15.6 };
const WARM = new THREE.Color(1, 0.7, 0.42);
const COOL = new THREE.Color(0.9, 0.97, 1.04);
/** K14: the overhead opening, and B-47's brow when its head cannot be found. */
const HATCH = new THREE.Vector3(-6.6, 7, -197);
const BROW = new THREE.Vector3(-5.6, 3.5, -197.6);
/** Furthest the Shepherd lowers from the hatch while its rear legs keep the rim (m). */
const REACH = 2.75;
/** The front of the hood, where its filaments hang (animal frame). */
const MUZZLE = new THREE.Vector3(0, 0.95, 1.3);
/** The `kd_docks` consoles (room data). */
const PLANT_DESK = { x: -1.95, z: -196, turn: Math.PI / 2 };
const DOCK_DESK = { x: -2.8, z: -213.08, turn: 0 };
/** Docking Control's rear wall face, and the feed monitor's height on it. */
const DOCK_WALL = { z: -213.66, y: 2.67 };
/** Transfer lock beats after the release (s): inner door shut, flooding, outer door open. */
const LOCK = { shut: 4.3, flood: 5.6, open: 13 };

const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1);
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
/** A flood striking up: a stutter, then the slow warm-up of a discharge lamp. */
function strike(x: number) {
  if (x < 0) return 0;
  if (x < 0.07) return 0.85;
  if (x < 0.18) return 0.08;
  if (x < 0.27) return 0.6;
  if (x < 0.42) return 0.2;
  return 0.35 + 0.65 * smooth((x - 0.42) / 1.6);
}
/** A flood failing: a last flare, a stutter, out. */
function failing(x: number) {
  if (x < 0) return 1;
  if (x < 0.08) return 1.3;
  if (x < 0.16) return 0.12;
  if (x < 0.24) return 0.7;
  return OUT_GLOW;
}
/** The whole colony draws in, lets go, then breathes as one until it is spoken to. */
function contraction(x: number, toStill: number) {
  if (!(x >= 0)) return 0;
  const c = x < 0.3 ? smooth(x / 0.3) : x < 0.8 ? 1 : x < 3.3 ? 1 - 0.7 * smooth((x - 0.8) / 2.5) : 0.3 + 0.22 * Math.sin((x - 3.3) * 1.9);
  return toStill >= 0 ? c * (1 - smooth(toStill / 0.35)) : c;
}
/** A recoil as a light lands on living tissue. */
function flinch(x: number) {
  return x >= 0.35 && x < 3 ? smooth((x - 0.35) / 0.25) * (1 - smooth((x - 0.8) / 2.2)) : 0;
}
/** Freight leaves bursting in: overshoot, then settle where they come to rest. */
function burst(x: number) {
  return x < 0 ? 0 : 1 - Math.exp(-x * 9) * Math.cos(x * 14);
}

/** Scenery attached to the level's own room groups so the portal renderer can cull it. */
export const southLine: SetPiece = {
  id: 'south_line',
  attach(level) {
    if (level.id !== 'south_line' || typeof document === 'undefined') return null;
    const s = kesslerSurfaces(level.materials);
    const room = (id: string) => level.roomGroup(id)!;
    const train = room('SL07');
    const setStop = trainDisplay(train);
    const gallery = room('K12');
    const passage = room('K12B');
    const plant = room('K14');
    const docking = room('K15');
    const trash: { dispose(): void }[] = [];
    const signals = signalLamps();
    const dot = softDot();
    trash.push(signals, dot);
    /** Static dressing, built in room coordinates, merges per material like the rooms do. */
    const settle = (still: THREE.Group, name: string, host: THREE.Group) => {
      const merge = new AoMergeBuilder();
      still.updateMatrixWorld(true);
      still.traverse(child => {
        if (child instanceof THREE.Mesh) merge.addMesh(child);
      });
      host.add(merge.build(name, null));
    };
    const frame = (parent: THREE.Object3D, x: number, y: number, z: number, turn: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = turn;
      parent.add(g);
      return g;
    };

    const glass = new THREE.Group();
    const { box } = fittings(glass);
    box(s.dark, 0, 0.32, 0, 7.3, 0.64, 0.22);
    box(s.dark, 0, 3.03, 0, 7.3, 0.36, 0.22);
    for (const x of [-3.54, -1.18, 1.18, 3.54]) box(s.steel, x, 1.68, 0, 0.09, 2.58, 0.16);
    const sea = buildSeabed();
    sea.position.set(0, 0.63, -0.03);
    sea.scale.set(0.95, 0.75, 0.86);
    glass.add(sea);
    const shadow = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: 0x041118 }));
    shadow.scale.set(2.6, 0.3, 0.18);
    shadow.visible = false;
    glass.add(shadow);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-1.46, 0, -52);
    train.add(glass);

    // ---------------------------------------------------------------- K12: the colony and its floods
    const colony = buildColony(s);
    colony.rotation.y = Math.PI / 2;
    colony.position.copy(level.anchor!('sl_colony')!.pos);
    colony.position.y -= 1.7;
    colony.scale.z = 0.4;
    gallery.add(colony);
    const wall = new THREE.Group();
    galleryWall(frame(wall, colony.position.x, 0, colony.position.z, Math.PI / 2), s, colony.position.y, GALLERY.height, GALLERY.half);
    settle(wall, 'south-gallery-wall', gallery);
    const ribs = new THREE.Group();
    passageFrames(frame(ribs, 0, 0, -172, 0), s);
    settle(ribs, 'south-passage', passage);
    /** Each stage and its floodlight own copies of the colony's baked material, so each can be lit alone. */
    const own = (root: THREE.Object3D) => {
      const copies = new Map<THREE.Material, { mat: THREE.MeshBasicMaterial; base: THREE.Color }>();
      root.traverse(child => {
        if (!(child instanceof THREE.Mesh) || !(child.material instanceof THREE.MeshBasicMaterial)) return;
        let copy = copies.get(child.material);
        if (!copy) {
          copy = { mat: child.material.clone(), base: child.material.color.clone() };
          copies.set(child.material, copy);
          trash.push(copy.mat);
        }
        child.material = copy.mat;
      });
      return [...copies.values()];
    };
    const stages = ['rock', 'drill', 'fibres', 'badge', 'lights'].map((key, index) => {
      const group = colony.getObjectByName('stage' + (index + 1))!;
      const organic = group.getObjectByName(`stage${index + 1}-organic`) ?? null;
      const looks = own(group);
      const heart = group.position.clone().add(organic?.position ?? new THREE.Vector3());
      const aim = FLOODS[index]!;
      const head = new THREE.Vector3(THREE.MathUtils.clamp(heart.x * 0.7 + aim.dx, -3.4, 3.4), 3.22, -0.35);
      const flood = floodBeam(colony, head, heart, aim.r, dot);
      trash.push(flood);
      return {
        key, group, organic, looks, flood,
        lever: gallery.getObjectByName('flood-switch-' + (index + 1)),
        lamp: gallery.getObjectByName('flood-lamp-' + (index + 1)),
      };
    });
    const shallows = colony.getObjectByName('water');
    const water = shallows ? own(shallows) : [];
    const snow = colony.getObjectByName('marineSnow');
    const snowLook = snow instanceof THREE.Points && snow.material instanceof THREE.PointsMaterial ? snow.material.clone() : null;
    if (snow instanceof THREE.Points && snowLook) {
      snow.material = snowLook;
      trash.push(snowLook);
    }

    // ---------------------------------------------------------------- the Shepherd
    // A single articulated animal crosses the three scenes.
    const animal = buildDiver();
    animal.rotation.order = 'YXZ';
    animal.visible = false;
    // The loading pass compiles hidden meshes in the scene. Waiting for the
    // first room event makes the water reflection compile the skin mid-scene.
    gallery.add(animal);
    const rig = new ShepherdRig(animal);
    const wet = level.anchor!('sl_animal')!.pos;
    const cradle = level.anchor!('sl_cradle')!.pos;
    /** Where it stops in the passage, short of the route. */
    const PASSAGE_STOP = 2.38;

    // ---------------------------------------------------------------- K14: plant, freight shaft, booth, lock
    const hall = buildPlant(s);
    const slide = ['freightLeft', 'freightRight', 'lockA', 'lockB'].map(name => {
      const part = hall.getObjectByName(name)!;
      const pivot = new THREE.Group();
      part.parent!.add(pivot);
      pivot.add(part);
      return { part, pivot };
    });
    const fixed = new THREE.Group();
    fixed.position.copy(cradle);
    fixed.position.x = 0;
    hall.updateMatrixWorld(true);
    for (const { part, pivot } of slide) {
      const move = new THREE.Group();
      move.applyMatrix4(pivot.matrixWorld);
      move.add(part);
      fixed.add(move);
    }
    const merge = new AoMergeBuilder();
    hall.traverse(child => {
      if (child instanceof THREE.Mesh) merge.addMesh(child);
    });
    fixed.add(merge.build('south-plant', null));
    plant.add(fixed);
    const doors = slide.map(({ part }) => ({ part, start: part.position.clone(), turn: part.rotation.clone() }));

    const plantStill = new THREE.Group();
    const stillHall = frame(plantStill, fixed.position.x, 0, fixed.position.z, 0);
    const liveHall = frame(plant, fixed.position.x, 0, fixed.position.z, 0);
    const northLive = frame(liveHall, 0, 0, -9.75, 0);
    const westLive = frame(liveHall, -9.75, 0, 0, Math.PI / 2);
    const indicator = freightIndicator(frame(stillHall, 0, 0, -9.75, 0), northLive, s, signals.off);
    const hatchLive = frame(plant, HATCH.x, HATCH.y, HATCH.z, 0);
    const hatch = ceilingHatch(frame(plantStill, HATCH.x, HATCH.y, HATCH.z, 0), hatchLive, s);
    const booth = boothParts(westLive, signals.off);
    const lock = lockLamps(westLive, signals.off);
    const plantScreen = new CanvasScreen(512, 512);
    const disc = new THREE.CircleGeometry(0.47, 72);
    const plantFace = new THREE.Mesh(disc, plantScreen.material);
    plantFace.position.set(0, 1.65, -0.389);
    frame(plant, PLANT_DESK.x, 0, PLANT_DESK.z, PLANT_DESK.turn).add(plantFace);
    settle(plantStill, 'south-plant-dressing', plant);
    trash.push(indicator, hatch, booth, lock, plantScreen, { dispose: () => disc.dispose() });

    // Wreckage thrown in by the breach, on fixed arcs so a restored plant shows it where it fell.
    const scatter = new Rng('k14-breach');
    const debris = Array.from({ length: 12 }, (_, i) => {
      const size = new THREE.Vector3(scatter.range(0.12, 0.55), scatter.range(0.05, 0.16), scatter.range(0.1, 0.42));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), [s.dark, s.paint, s.trim, s.steel][i % 4]!);
      mesh.visible = false;
      plant.add(mesh);
      trash.push(mesh.geometry);
      const from = new THREE.Vector3(-5.5 + scatter.range(-1.2, 1.2), scatter.range(0.6, 3), -205.45);
      const v = new THREE.Vector3(scatter.range(-1.5, 1.5), scatter.range(0.5, 3), scatter.range(2.2, 5.4));
      const spin = new THREE.Vector3(scatter.range(-9, 9), scatter.range(-6, 6), scatter.range(-9, 9));
      const land = (v.y + Math.sqrt(v.y * v.y + 19.6 * (from.y - size.y / 2))) / 9.8;
      return { mesh, from, v, spin, land, half: size.y / 2 };
    });
    function throwDebris(x: number) {
      for (const c of debris) {
        c.mesh.visible = x >= 0;
        if (x < 0) continue;
        const { mesh, from, v, spin, land } = c;
        if (x < land) {
          mesh.position.copy(from).addScaledVector(v, x);
          mesh.position.y -= 4.9 * x * x;
          mesh.rotation.set(spin.x * x, spin.y * x, spin.z * x);
          continue;
        }
        const u = Math.min(x - land, 5);
        const run = land + ((1 - Math.exp(-6 * u)) / 6) * 0.6;
        const hop = Math.max(0, -0.22 * (v.y - 9.8 * land) * u - 4.9 * u * u);
        mesh.position.set(from.x + v.x * run, c.half + hop, from.z + v.z * run);
        const k = smooth(u / 0.35);
        mesh.rotation.set(spin.x * land * (1 - k), spin.y * land, spin.z * land * (1 - k));
      }
    }

    // ---------------------------------------------------------------- K15: Docking Control screens
    const berthScreen = new CanvasScreen(512, 512);
    const feedScreen = new CanvasScreen(640, 400);
    const berthFace = new THREE.Mesh(disc, berthScreen.material);
    berthFace.position.set(0, 1.65, -0.389);
    frame(docking, DOCK_DESK.x, 0, DOCK_DESK.z, DOCK_DESK.turn).add(berthFace);
    const dockStill = new THREE.Group();
    const monitor = feedMonitor(frame(dockStill, DOCK_DESK.x, DOCK_WALL.y, DOCK_WALL.z, 0), frame(docking, DOCK_DESK.x, DOCK_WALL.y, DOCK_WALL.z, 0), s, feedScreen.material);
    settle(dockStill, 'south-dock-monitor', docking);
    trash.push(berthScreen, feedScreen, monitor);

    // ---------------------------------------------------------------- shared: drips, dust, vapour, one light
    const puffs = new Puffs(180);
    trash.push(puffs);
    puffs.onLand = (x, z, size) => {
      if (area === 'K12B') level.disturbWater?.('K12B', x, z, 0.05 + size * 2, -0.004);
    };
    const glow = new THREE.PointLight(0xffffff, 0, 6, 2);
    glow.name = 'south-line-glow';
    glow.castShadow = false;
    const glowHost = level.stageGroup?.() ?? gallery;
    glowHost.add(glow);
    const light = { at: new THREE.Vector3(), hex: 0xffffff, power: 0, reach: 6 };
    /** Offer the light to a scene; the brightest claim this frame has it. */
    const shine = (x: number, y: number, z: number, hex: number, power: number, reach: number) => {
      if (power <= light.power) return;
      light.at.set(x, y, z);
      Object.assign(light, { hex, power, reach });
    };

    const hand = room('K09').getObjectByName('hand');
    const vial = room('SL06').getObjectByName('vial');
    const wheels = ['left', 'right'].map(side => ({
      wheel: room('K06').getObjectByName('wheel-' + side),
      needle: room('K06').getObjectByName('gauge-' + side + '-needle'),
    }));
    let flags: SouthFlags = {};
    let area = '';
    let restoredPassage = false;
    let breachedHere = false;
    let actors: SetPieceActors | null = null;
    let t = 0;
    let entered = 0;
    let outlet = 0;
    let fog: 'none' | 'dust' | 'cold' = 'none';
    let alarm = 0;
    let sparkIn = 4;
    let flash = -Infinity;
    let rattle = -Infinity;
    let head: THREE.Object3D | null | undefined;
    let body: THREE.Object3D | null = null;
    let looked = -Infinity;
    let lostAt = -Infinity;
    let lostYaw = 1.97;
    const lostPos = new THREE.Vector3();
    const across = new THREE.Vector3();
    const stroll = { from: -1, dist: 0, yaw: 1.97 };
    const swim = { on: false, z: 0, y: 0, yaw: 0 };
    const beats = new Map<string, number>();
    const mark = { contract: Infinity, still: Infinity, out: Infinity, release: Infinity, arrive: Infinity };
    const once = new Set<string>();
    const eye = new THREE.Vector3(0, 1.6, 0);
    const tmp = new THREE.Vector3();
    const brow = new THREE.Vector3();
    const tint = new THREE.Color();
    const basis = new THREE.Matrix4();
    const done = (key: string) => !!flags[stationFlag(key)];
    /** Seconds since an action this session, or Infinity: restored, it has long since played out. */
    const since = (key: string) => {
      const at = beats.get(key);
      return at === undefined ? Infinity : t - at;
    };
    const fire = (key: string, when: boolean, act: () => void) => {
      if (when && !once.has(key)) {
        once.add(key);
        act();
      }
    };
    const shake = (amount: number, seconds: number) => level.events.emit('camera:shake', { amount, seconds });
    const sound = (id: SoundName, gain: number) => level.events.emit('south:sound', { id, gain });
    // Unlike room foley, a reaction stays heard across visits and saves, even if skipped.
    function react(line: EventMap['south:shepherd']['line']) {
      const key = 'heard_' + line;
      if (!animal.visible || flags[key] || flags.sl_shepherd_lost || done('shepherd')) return;
      // A quick return to the glass can still be inside the swim-by window.
      if (line === 'sl_shepherd_01' && flags.heard_sl_shepherd_02) return;
      flags[key] = true;
      level.events.emit('south:shepherd', { line });
    }
    const okafor = (out: THREE.Vector3) => {
      const p = actors?.feet('okafor');
      return p ? out.set(p.x, p.y, p.z) : out.set(eye.x, eye.y - 1.6, eye.z);
    };
    const resetLost = () => {
      lostAt = -Infinity;
      lostYaw = 1.97;
      lostPos.copy(wet);
      lostPos.x += PASSAGE_STOP;
    };
    resetLost();

    function breachBurst() {
      for (let i = 0; i < 54; i++) {
        puffs.emit({
          x: -5.5 + (Math.random() - 0.5) * 2.4, y: 0.3 + Math.random() * 3, z: -205.3,
          vx: (Math.random() - 0.5) * 2.4, vy: 0.2 + Math.random() * 0.8, vz: 1.5 + Math.random() * 2.6,
          drag: 1.6, lift: 0.12, size: 0.5, grow: 0.55, life: 3 + Math.random() * 3, r: 0.16, g: 0.15, b: 0.13,
        });
      }
      sparks(26);
      flash = t;
    }
    function sparks(n: number) {
      for (let i = 0; i < n; i++) {
        puffs.emit({
          x: -5.5 + (Math.random() - 0.5) * 2, y: 3 + Math.random() * 0.5, z: -205.5,
          vx: (Math.random() - 0.5) * 3, vy: Math.random() * 1.5, vz: 0.5 + Math.random() * 2,
          lift: -9.8, drag: 0.4, size: 0.035, life: 0.8 + Math.random() * 0.7, r: 1.6, g: 1.1, b: 0.55, splash: true,
        });
      }
    }

    function cueLine(id: string, start: boolean, cut: boolean) {
      const soon = (key: keyof typeof mark, at: number) => {
        if (Number.isFinite(mark[key])) mark[key] = Math.min(mark[key], at);
      };
      if (cut && /^sl_(lights|evan)_/.test(id)) {
        soon('contract', t);
        soon('still', t);
        soon('out', t + 0.2);
        return;
      }
      if (id === 'sl_lights_02' && !start) soon('contract', t + 0.1);
      if (id === 'sl_evan_01' && start) soon('contract', t);
      if (id === 'sl_evan_04' && !start) soon('still', t + 0.2);
      if (id === 'sl_evan_05' && !start) soon('out', t + 0.25);
      if (id === 'sl_docking_04' && !start) soon('release', t + 0.3);
      if ((id === 'sl_docking_05' && !start) || (id === 'sl_welcome_01' && start)) soon('arrive', t);
    }

    const off = level.events.on('south:state', e => {
      if (area !== e.room) {
        if (e.room !== 'K12B') restoredPassage = false;
        breachedHere = false;
        entered = t;
        once.clear();
        puffs.clear();
        head = undefined;
      }
      flags = e.flags;
      area = e.room;
      if (e.action) {
        beats.set(e.action, t);
        if (e.action === 'south') sound('subHullCreak', 0.42);
        if (stages.some(stage => stage.key === e.action)) sound('breakerClunk', 0.45);
        if (e.action === 'inlet' || e.action === 'pressure' || e.action === 'condition') sound('conservatoryValveHiss', 0.48);
        if (e.action === 'booth') sound('relayClick', 0.7);
        if (e.action === 'breach') sound('floodSlamHit', 0.86);
        if (e.action === 'lights') Object.assign(mark, { contract: t + LIGHTS_AFTER.contract, still: t + LIGHTS_AFTER.still, out: t + LIGHTS_AFTER.out });
        if (e.action === 'docking') Object.assign(mark, { release: t + DOCKING_AFTER.release, arrive: t + DOCKING_AFTER.arrive });
      }
      for (const { key, group, lever, lamp } of stages) {
        group.visible = done(key);
        if (lever) lever.rotation.x = group.visible ? -0.55 : 0.55;
        if (lamp instanceof THREE.Mesh) {
          lamp.userData.off ??= lamp.material;
          lamp.material = group.visible ? s.amber : lamp.userData.off;
        }
      }
      if (vial) vial.visible = !done('dispatch');
      for (const [i, { wheel, needle }] of wheels.entries()) {
        const active = done(i ? 'pressure' : 'inlet');
        if (wheel) wheel.rotation.z = active ? 2.1 : 0;
        if (needle) needle.rotation.z = active ? 0.72 : -0.91;
      }
      const host = area === 'K12' ? gallery : area === 'K14' ? plant : passage;
      if (host !== animal.parent) host.add(animal);
      const air = area === 'K14' ? plant : passage;
      if (air !== puffs.mesh.parent) air.add(puffs.mesh);
      if (e.action === 'breach' && area === 'K14') {
        breachedHere = true;
        breachBurst();
        shake(0.32, 0.9);
      }
    });
    const heard = level.events.on('speech:started', ({ id }) => cueLine(id, true, false));
    const said = level.events.on('speech:ended', ({ id, reason }) => cueLine(id, false, reason !== 'finished'));
    const ray = new THREE.Raycaster();
    const shot = level.events.on('weapon:fired', () => {
      if (area !== 'K12B' || !animal.visible || flags.sl_shepherd_lost || done('shepherd')) return;
      if (ray.intersectObject(animal, true).length) {
        flags.sl_shepherd_lost = true;
        // It goes down where it stood, and stays there.
        lostAt = t;
        lostYaw = animal.rotation.y;
        lostPos.copy(animal.position);
      }
    });
    const aim = level.events.on('south:aim', ({ camera }) => ray.setFromCamera(new THREE.Vector2(), camera));

    // ---------------------------------------------------------------- per room, per frame

    function updateGallery() {
      const lit = done('lights');
      let total = 0;
      const toStill = t - mark.still;
      const still = lit && (!Number.isFinite(mark.still) || toStill >= 0);
      const squeeze = contraction(t - mark.contract, toStill);
      const unison = Number.isFinite(mark.contract) && t >= mark.contract;
      stages.forEach((st, i) => {
        const x = since(st.key);
        let power = 0;
        if (done(st.key)) {
          power = strike(x);
          if (lit) power *= Number.isFinite(mark.out) ? failing(t - mark.out - (4 - i) * 0.22) : OUT_GLOW;
        }
        total += power;
        tint.copy(WARM).lerp(COOL, smooth(x / 2.2));
        for (const { mat, base } of st.looks) mat.color.copy(base).multiply(tint).multiplyScalar(Math.max(power, 0.001) * 1.08);
        const beam = power > 0.1 ? power : 0;
        st.flood.beam.visible = st.flood.glare.visible = beam > 0;
        st.flood.beam.color.copy(tint).multiplyScalar(beam * 0.14);
        st.flood.glare.color.copy(tint).multiplyScalar(beam * 0.8);
        if (!st.organic) return;
        const self = still || unison ? 0 : 0.022 * Math.sin(t * 1.25 + i * 1.7);
        const k = self - 0.085 * squeeze - FLINCH[i]! * flinch(x);
        st.organic.scale.set(1 + k * 0.7, 1 + k, 1 + k * 0.7);
      });
      for (const { mat, base } of water) mat.color.copy(base).multiplyScalar(0.82 + 0.07 * total);
      if (snowLook) snowLook.opacity = 0.4 + 0.1 * total;
      if (area === 'K12' && total > 0.01) shine(colony.position.x + 0.45, 2.3, colony.position.z, 0xd6e8ff, 5.2 * total, 8);
    }

    /** Lights out: it rises from behind the bulkhead, keeps pace with Okafor along the glass, then swims up out of sight. */
    function swimBy(dt: number): boolean {
      const T = t - mark.out - 1.6;
      if (area !== 'K12' || !(T >= 0 && T < 17)) {
        swim.on = false;
        return false;
      }
      const glassX = colony.position.x;
      if (!swim.on) Object.assign(swim, { on: true, z: colony.position.z - 4.9, y: 2.75, yaw: 0 });
      const follow = THREE.MathUtils.clamp(okafor(tmp).z, colony.position.z - 3.3, colony.position.z + 1.1);
      const lastZ = swim.z;
      swim.z = THREE.MathUtils.damp(swim.z, follow, T < 3 ? 0.9 : 0.7, dt);
      const leave = smooth((T - 12) / 4);
      swim.y = 1.78 + 0.12 * Math.sin(T * 0.9) + 2.5 * leave * leave;
      const vz = (swim.z - lastZ) / Math.max(dt, 1e-3);
      const heading = vz < -0.05 ? Math.PI : vz > 0.05 ? 0 : swim.yaw > Math.PI / 2 ? Math.PI : 0;
      const toGlass = Math.abs(vz) < 0.15 && leave === 0 ? 0.28 : 0;
      swim.yaw = THREE.MathUtils.damp(swim.yaw, heading + (heading ? -toGlass : toGlass), 1.6, dt);
      animal.position.set(glassX - 0.7 - 0.35 * leave, swim.y, swim.z);
      animal.rotation.set(-0.12 + 0.06 * Math.sin(T * 0.8) - 0.6 * leave, swim.yaw, 0.08 * Math.sin(T * 0.6));
      animal.scale.setScalar(0.94);
      rig.swim(T, T < 3 || leave > 0 ? 1 : 0.5);
      rig.attendTo(okafor(tmp).setY(tmp.y + 1.55), 0.9 * (1 - leave));
      rig.pulse(T, 1.6);
      rig.wet(0);
      // It has caught up along the glass. Leave time for the line before it swims up.
      if (T >= 4.5 && T < 9) react('sl_shepherd_01');
      shine(glassX + 0.3, swim.y, swim.z, 0x6fc3dc, 2.2 * (1 - leave), 3);
      return swim.y < 4.05;
    }

    /** The flooded passage: it notices, steps closer twice, then studies Okafor's sleeve. */
    function passageWalk(dt: number) {
      const T = t - entered;
      if (stroll.from !== entered) Object.assign(stroll, { from: entered, dist: 0, yaw: 1.97 });
      const go = T < 1.5 ? 0 : T < 2.1 ? smooth((T - 1.5) / 0.6) : T < 5 ? 1 : T < 5.6 ? 1 - smooth((T - 5) / 0.6) : T < 7.5 ? 0 : smooth((T - 7.5) / 0.6);
      const left = PASSAGE_STOP - stroll.dist;
      const step = Math.min(left, 0.26 * go * Math.min(1, left / 0.18) * dt);
      stroll.dist += step;
      const moving = step > 1e-5;
      let down: number[] = [];
      if (moving) down = rig.walk(step, 0.06);
      else rig.stand(T, 0.06);
      if (down.length) sound('waterSplashStep', 0.23);
      for (const i of down) {
        rig.toe(i, tmp);
        level.disturbWater?.('K12B', tmp.x, tmp.z, 0.16, -0.014);
      }
      const sleeve = okafor(brow).setY(brow.y + 1.05);
      const settled = stroll.dist >= PASSAGE_STOP - 0.01;
      const towards = Math.atan2(sleeve.x - animal.position.x, sleeve.z - animal.position.z);
      const turn = THREE.MathUtils.clamp(THREE.MathUtils.euclideanModulo(towards - 1.97 + Math.PI, Math.PI * 2) - Math.PI, -0.5, 0.5);
      stroll.yaw = THREE.MathUtils.damp(stroll.yaw, 1.97 + (settled ? turn : 0), 1.2, dt);
      animal.position.copy(wet);
      animal.position.x += stroll.dist;
      animal.position.y = -0.07 + (moving ? 0.02 * Math.sin(stroll.dist * 24) : 0.008 * Math.sin(T * 1.3));
      animal.rotation.set(0, stroll.yaw, 0);
      animal.scale.setScalar(1);
      if (T < 1.5) rig.attend(0, -0.3);
      else rig.attendTo(sleeve, moving ? 0.5 : 1, T > 5.6 && T < 7.5 ? 0.25 * Math.sin((T - 5.6) * 1.2) : 0);
      if (!restoredPassage && T >= 5.8 && T < 7.5) react('sl_shepherd_02');
      rig.pulse(T, 1);
      rig.wet(1);
      drip(dt, 5);
    }

    /** Shot in the passage: it folds where it stood, into the water. */
    function passageFall() {
      const k = smooth((t - lostAt) / 1.3);
      animal.position.copy(lostPos);
      animal.position.y = -0.07 - 0.66 * k;
      animal.rotation.set(0, lostYaw, 0.3 * k);
      animal.scale.setScalar(1);
      rig.collapse(k);
      rig.attend(0, 0.5 * k);
      rig.pulse(t, 1 - 0.85 * k);
      rig.wet(1);
      fire('fall', k > 0.75 && Number.isFinite(lostAt), () => {
        sound('waterSplashBody', 0.65);
        level.disturbWater?.('K12B', lostPos.x, lostPos.z, 0.7, -0.09);
        for (let i = 0; i < 14; i++) {
          puffs.emit({
            x: lostPos.x + (Math.random() - 0.5) * 0.8, y: 0.2, z: lostPos.z + (Math.random() - 0.5) * 0.8,
            vx: (Math.random() - 0.5) * 1.2, vy: 1 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.2,
            lift: -9.8, size: 0.02, life: 1.4, r: 0.5, g: 0.62, b: 0.66, floor: 0.16, splash: true,
          });
        }
      });
    }

    /** Water running off its plates and joints. */
    function drip(dt: number, rate: number) {
      if (Math.random() > rate * dt) return;
      const side = Math.random() < 0.5 ? -1 : 1;
      const spots = [[0, 0.95, 1.15], [side * 0.45, 0.85, 0.2], [side * 0.4, 0.8, -0.6], [side * 0.75, 1.2, 0.3], [0, 0.78, -1.3]] as const;
      const [x, y, z] = spots[Math.floor(Math.random() * spots.length)]!;
      animal.localToWorld(tmp.set(x, y, z));
      puffs.emit({ x: tmp.x, y: tmp.y, z: tmp.z, vy: -0.2, lift: -9.8, size: 0.016, life: 1.6, r: 0.5, g: 0.62, b: 0.66, floor: 0.16, splash: true });
    }

    /** B-47's brow: its head marker when the creature is out, else where it stands after the breach. */
    function findBrow(out: THREE.Vector3) {
      if (head === undefined || (head === null && t - looked > 2)) {
        looked = t;
        let top: THREE.Object3D = plant;
        while (top.parent) top = top.parent;
        body = top.getObjectByName('r16_juggernaut') ?? null;
        head = body?.getObjectByName('head_ik_094') ?? null;
      }
      return head && body?.visible ? head.getWorldPosition(out) : out.copy(BROW);
    }

    /**
     * After the breach the Shepherd, if it lived, comes head first out of the ceiling hatch, lowers
     * itself to B-47's damaged brow, touches it, clicks three times, and withdraws. If it died, the
     * hatch stays empty and the plant shudders with an answer to nothing.
     */
    function greeting(dt: number): boolean {
      // Only the visit that broke the shaft gets the greeting, never a restored plant.
      if (!breachedHere || !done('breach') || done('condition')) return false;
      // Let the exchange finish within the freight and booth dialogue.
      const T = (since('breach') - 1.8) * 1.45;
      const answer = () => { shake(0.12, 1.4); sound('subPressureGroan', 0.55); rattle = t; };
      const alive = !!flags.sl_survived;
      if (!alive) {
        if (T > 1.5 && T < 7) hatchDust(dt, 2);
        fire('answer', T >= 5.5, answer);
        return false;
      }
      if (T > 0.2 && T < 2.5) hatchDust(dt, 4);
      fire('click1', T >= 7.2, () => { rig.click(); sound('signalsKnock', 0.46); });
      fire('click2', T >= 7.5, () => { rig.click(0.8); sound('signalsKnock', 0.36); });
      fire('click3', T >= 7.8, () => { rig.click(1.1); sound('signalsKnock', 0.52); });
      fire('answer', T >= 8.8, answer);
      if (!(T >= 0 && T < 13.6)) return false;
      const target = findBrow(brow).add(tmp.set(0, 0.45, 0.4));
      const reach = target.sub(HATCH);
      const length = Math.min(reach.length(), REACH);
      const dir = reach.normalize();
      const tip = T < 1.2 ? -0.1 + 0.45 * smooth(T / 1.2)
        : T < 2.6 ? 0.35 + 0.05 * Math.sin((T - 1.2) * 4)
          : T < 6.6 ? 0.35 + (length - 0.35) * smooth((T - 2.6) / 4)
            : T < 10.6 ? length + 0.04 * Math.sin((T - 6.6) * 2.2)
              : length - (length + 0.3) * smooth((T - 10.6) / 3);
      const dorsal = tmp.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
      across.crossVectors(dorsal, dir);
      basis.makeBasis(across, dorsal, dir);
      animal.quaternion.setFromRotationMatrix(basis);
      animal.position.copy(HATCH).addScaledVector(dir, tip).sub(tmp.copy(MUZZLE).applyQuaternion(animal.quaternion));
      animal.scale.setScalar(1);
      rig.hang(T, smooth((T - 2.6) / 4) * (1 - smooth((T - 10.6) / 2)));
      rig.attendTo(findBrow(brow), 0.8);
      rig.pulse(T, 1.25);
      rig.wet(0.6);
      if (T > 3 && T < 10.5) drip(dt, 2);
      return true;
    }

    function hatchDust(dt: number, rate: number) {
      if (Math.random() > rate * dt) return;
      puffs.emit({
        x: HATCH.x + (Math.random() - 0.5) * 0.9, y: HATCH.y - 0.2, z: HATCH.z + (Math.random() - 0.5) * 0.9,
        vy: -0.3, lift: -0.2, drag: 0.5, size: 0.14, grow: 0.12, life: 4, r: 0.12, g: 0.11, b: 0.1,
      });
    }

    function updatePlant(dt: number) {
      const sb = since('breach');
      const broken = done('breach');
      const here = area === 'K14';
      const blink = t % 1 < 0.6;
      // The car comes down unbidden while the player learns the floor; then the doors take blows.
      const arrival = entered + 1.5 + 5 * 1.7;
      const stop = broken || !here ? 0 : Math.min(5, Math.max(0, Math.floor((t - entered - 1.5) / 1.7)));
      indicator.lamps.forEach((lamp, i) => {
        lamp.material = broken ? (i === 5 && Math.sin(t * 13) + Math.sin(t * 7.3) > 0.6 ? signals.red : signals.off)
          : i === stop && (stop < 5 || blink) ? signals.amber : signals.off;
      });
      const beat = !broken && here && t > arrival ? (t - arrival) % 5.5 : Infinity;
      const blow = beat < 0.6 ? Math.exp(-beat * 7) * Math.sin(beat * 38) : 0;
      if (beat < 0.05) fire('blow' + Math.floor((t - arrival) / 5.5), true, () => {
        sound('floodDoorSlam', 0.51);
        for (let i = 0; i < 6; i++) {
          puffs.emit({ x: -5.5 + (Math.random() - 0.5) * 0.3, y: 0.4 + Math.random() * 3, z: -205.45, vz: 0.6, drag: 1.5, lift: 0.05, size: 0.2, grow: 0.3, life: 2.5, r: 0.1, g: 0.095, b: 0.085 });
        }
      });
      const b = broken ? (Number.isFinite(sb) ? burst(sb) : 1) : 0;
      const [left, right, lockA, lockB] = doors;
      if (left && right) {
        left.part.position.copy(left.start).add(tmp.set(-0.42 * b, 0, 0.75 * b + 0.035 * blow));
        left.part.rotation.set(left.turn.x + 0.12 * b + 0.025 * blow, left.turn.y - 0.55 * b, left.turn.z + 0.1 * b);
        right.part.position.copy(right.start).add(tmp.set(0.3 * b, 0, 1.25 * b + 0.035 * blow));
        right.part.rotation.set(right.turn.x + 0.42 * b + 0.025 * blow, right.turn.y + 0.35 * b, right.turn.z - 0.06 * b);
      }
      throwDebris(broken ? (Number.isFinite(sb) ? sb : 20) : -1);
      if (broken && here) {
        sparkIn -= dt;
        if (sparkIn <= 0) {
          sparkIn = 3.5 + Math.random() * 3.5;
          sparks(8);
          flash = t;
        }
      }
      const lit = t - flash;
      if (here && lit < 0.18) shine(-5.5, 3.2, -205, 0xcfe6ff, 45 * (1 - lit / 0.18), 7);
      // The booth's glass crazes under a blow shortly after the breach.
      booth.pane.opacity = broken ? 0.8 * smooth((sb - 2.2) / 0.25) : 0;
      fire('craze', here && sb >= 2.2 && sb < 3, () => shake(0.1, 0.4));
      const online = done('booth') ? strike(since('booth')) : 0;
      booth.glow.color.setRGB(1, 0.78, 0.5).multiplyScalar(0.5 * online);
      for (const lamp of booth.lamps) lamp.material = online > 0.5 ? signals.green : signals.off;
      // Conditioning: cold vapour pours from the cradle and pools.
      const ss = since('sea');
      const cold = done('condition') && (!done('sea') || ss < LOCK.flood);
      if (cold && here) {
        vapour(dt, since('condition') < 6 ? 16 : 6);
        shine(cradle.x, 1.3, cradle.z, 0x8fd4ff, 7, 6);
      }
      fire('inject', here && since('batch') >= 1 && since('batch') < 2, () => {
        for (let i = 0; i < 30; i++) {
          puffs.emit({
            x: cradle.x + (Math.random() - 0.5) * 1.4, y: 1.1, z: cradle.z + (Math.random() - 0.5) * 3,
            vx: (Math.random() - 0.5) * 1.6, vy: 0.6 + Math.random(), vz: (Math.random() - 0.5) * 1.6,
            drag: 1.4, lift: -0.25, size: 0.4, grow: 0.5, life: 4, r: 0.2, g: 0.25, b: 0.28, floor: 0.12,
          });
        }
      });
      // Batch 47: the alarms climb to a peak, then fall quiet.
      const sbat = since('batch');
      if (here && sbat < 7) {
        alarm += dt * (0.8 + 1.4 * smooth(sbat / 4.5));
        const swell = sbat < 4.5 ? 0.4 + 0.6 * smooth(sbat / 4.5) : 1 - smooth((sbat - 4.5) / 2.5);
        shine(cradle.x, 4.6, cradle.z, 0xff3a22, 50 * swell * (0.5 + 0.5 * Math.sin(alarm * Math.PI * 2)), 12);
      }
      // The transfer lock: inner door shut behind it, the chamber floods, the outer door opens.
      const gap = done('sea') && ss < LOCK.shut ? 0.55 : 0;
      outlet = THREE.MathUtils.damp(outlet, gap, gap > outlet ? 1.4 : 4.5, dt);
      if (lockA) lockA.part.position.x = lockA.start.x - outlet;
      if (lockB) lockB.part.position.x = lockB.start.x + outlet;
      const filled = Math.floor((ss - LOCK.flood) / ((LOCK.open - LOCK.flood) / 16));
      lock.lamps.forEach((lamp, k) => {
        lamp.material = !done('sea') ? signals.off
          : ss >= LOCK.open ? signals.green
            : k < filled ? signals.blue
              : k === Math.max(0, filled) && blink ? signals.amber : signals.off;
      });
      if (here && done('sea') && Number.isFinite(ss)) {
        fire('shut', ss >= LOCK.shut + 0.6, () => { sound('floodDoorSlam', 0.6); shake(0.15, 0.5); });
        fire('flood', ss >= LOCK.flood, () => sound('airlockHiss', 0.65));
        fire('open', ss >= LOCK.open, () => { sound('floodSlamHit', 0.7); shake(0.22, 1.2); });
        if (ss >= LOCK.flood && ss < LOCK.open) {
          shine(-9, 1.8, -196, 0x4fb8ff, 10 + 6 * Math.sin(t * 5), 7);
          spray(dt);
        }
        if (ss >= LOCK.open && ss < LOCK.open + 1.5) shine(-9, 1.8, -196, 0x63ff9a, 18 * (1 - (ss - LOCK.open) / 1.5), 8);
      }
      // The hatch grille sways in the draught and jumps when the floor answers.
      const r = t - rattle;
      hatch.grille.rotation.z = 1.35 + 0.035 * Math.sin(t * 0.8) + (r < 1 ? 0.12 * Math.exp(-6 * r) * Math.sin(40 * r) : 0);
      const fogNow = broken && sb < 6 ? 'dust' : cold || (done('sea') && ss < LOCK.open) ? 'cold' : 'none';
      if (fogNow !== fog) {
        if (fogNow === 'dust') level.setRoomFog?.('K14', 0.042, 0.5);
        else if (fogNow === 'cold') level.setRoomFog?.('K14', 0.021, fog === 'dust' ? 6 : 4, '#183039');
        else level.setRoomFog?.('K14', null, fog === 'dust' ? 8 : 6, null);
        fog = fogNow;
      }
      if (here) plantScreen.paint(JSON.stringify(plantPage(stop, blink)), (c, w) => paintPlant(c, w, plantPage(stop, blink)));
    }

    function vapour(dt: number, rate: number) {
      let n = rate * dt;
      while (n > 0) {
        if (n < 1 && Math.random() > n) break;
        n -= 1;
        const side = Math.random() < 0.5 ? -1 : 1;
        const along = Math.random() < 0.75;
        const x = cradle.x + (along ? side * 1.7 : (Math.random() - 0.5) * 3.2);
        const z = cradle.z + (along ? (Math.random() - 0.5) * 5.6 : side * 2.9);
        puffs.emit({
          x, y: 0.7, z, vx: (x - cradle.x) * 0.2, vy: -0.15, vz: (z - cradle.z) * 0.08,
          drag: 0.6, size: 0.5, grow: 0.35, life: 4.5, r: 0.11, g: 0.14, b: 0.16, floor: 0.12,
        });
      }
    }

    function spray(dt: number) {
      let n = 22 * dt;
      while (n > 0) {
        if (n < 1 && Math.random() > n) break;
        n -= 1;
        puffs.emit({
          x: -9.55, y: 0.6 + Math.random() * 2.3, z: -196 + (Math.random() - 0.5) * 0.12,
          vx: 2.5 + Math.random() * 1.5, vy: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.6,
          drag: 2.5, size: 0.12, grow: 0.5, life: 0.9, r: 0.25, g: 0.32, b: 0.36,
        });
      }
    }

    function plantPage(stop: number, blink: boolean): PlantPage {
      if (done('sea')) {
        const ss = since('sea');
        return {
          kind: 'lock', flood: clamp01((ss - LOCK.flood) / (LOCK.open - LOCK.flood)), open: ss >= LOCK.open,
          depth: ss >= LOCK.open + 1 && ss < 90 ? Math.round(10 + (ss - LOCK.open - 1) * 3.2) : 0, settled: !(ss < 90),
        };
      }
      if (done('batch')) {
        const progress = clamp01(since('batch') / 6.5);
        return { kind: 'batch', progress: Math.round(progress * 100) / 100, breath: progress < 1 ? 1.6 : 0.7 };
      }
      if (done('condition')) return { kind: 'cradle', temp: Math.round((31.4 - 19.6 * smooth(since('condition') / 9)) * 10) / 10, cooling: true };
      if (done('booth')) return { kind: 'cradle', temp: Math.round((31.4 + 0.3 * Math.sin(t * 0.7)) * 10) / 10, cooling: false };
      if (done('breach')) return { kind: 'breached', blink };
      return { kind: 'freight', stop, blink };
    }

    function updateDocking() {
      // Start the instrument sequence on the lever pull. Only the cut to
      // credits commits the save flag, so an interrupted scene is replayable.
      const docked = beats.has('docking') || done('docking');
      const release = docked ? (Number.isFinite(mark.release) ? clamp01((t - mark.release) / 2.8) : 1) : 0;
      const arrive = docked ? (Number.isFinite(mark.arrive) ? clamp01((t - mark.arrive) / 6) : 1) : 0;
      const blink = t % 0.8 < 0.5;
      const page = { release: Math.round(release * 48) / 48, armed: docked, arrive: Math.round(arrive * 60) / 60, blink };
      berthScreen.paint(JSON.stringify(page), (c, w) => paintBerth(c, w, page));
      const tick = Math.floor(t * 12);
      const tear = arrive > 0 && Number.isFinite(mark.arrive) ? 1 - clamp01((t - mark.arrive) / 0.5) : 0;
      feedScreen.paint(String(tick), (c, w, h) => paintFeed(c, w, h, {
        cam: arrive > 0 ? 'recovery' : 'ring', release, arrive, frame: tick, glitch: tear, blink,
      }));
      const [hex, power] = arrive > 0 ? [0xffe2b0, blink ? 5 : 3] : release >= 1 ? [0x63ff9a, 4]
        : docked ? [0xffa53a, blink ? 3.5 : 2] : [0x77d9c7, 2.5];
      shine(DOCK_DESK.x, 1.8, DOCK_DESK.z + 0.4, hex, power, 3.5);
    }

    function reset() {
      restoredPassage = false;
      breachedHere = false;
      flags = {};
      area = '';
      entered = t;
      outlet = 0;
      alarm = 0;
      if (fog !== 'none') level.setRoomFog?.('K14', null, 0, null);
      fog = 'none';
      flash = rattle = -Infinity;
      head = undefined;
      beats.clear();
      once.clear();
      Object.assign(mark, { contract: Infinity, still: Infinity, out: Infinity, release: Infinity, arrive: Infinity });
      resetLost();
      stroll.from = -1;
      swim.on = false;
      animal.visible = false;
      rig.rest();
      for (const { part, start, turn } of doors) {
        part.position.copy(start);
        part.rotation.copy(turn);
      }
      throwDebris(-1);
      for (const st of stages) st.organic?.scale.set(1, 1, 1);
      puffs.clear();
      plantScreen.stale();
      berthScreen.stale();
      feedScreen.stale();
      glow.intensity = 0;
    }

    // A death restart keeps the level instance. Discard its in-flight clocks just
    // as on a title load, including a docking release that never reached the cut.
    const restarted = level.events.on('game:restarted', () => {
      reset();
      // Loading in the passage restores the pose without a fresh entrance cue.
      restoredPassage = true;
    });

    return {
      reset,
      setActors(next) {
        actors = next;
      },
      update(rawDt, playerFeet) {
        const dt = Math.min(Math.max(rawDt, 0), 0.1);
        t += dt;
        if (playerFeet) eye.set(playerFeet.x, playerFeet.y + 1.6, playerFeet.z);
        light.power = 0;
        if (area === 'SL07') {
          const elapsed = done('south') ? (beats.has('arrived') ? Infinity : since('south')) : -1;
          const progress = smooth(elapsed / 7);
          setStop(elapsed < 0 ? -1 : Math.ceil((1 - progress) * 6));
          sea.position.x = 0.6 - 1.2 * progress;
          sea.position.y = 0.63 + 0.45 * (progress - 0.5);
          shadow.visible = elapsed > 1.5 && elapsed < 4;
          if (shadow.visible) shadow.position.set((elapsed - 2.75) * 5, 0.71, -0.27);
        }
        if (hand) hand.rotation.x = done('ward2') ? -0.64 + Math.sin(t) * 0.11 : 0;
        updateGallery();
        updatePlant(dt);
        if (area === 'K15') updateDocking();

        let shown = false;
        if (area === 'K12') shown = swimBy(dt);
        else if (area === 'K12B') {
          const lost = !!flags.sl_shepherd_lost;
          if (lost) passageFall();
          else if (!done('shepherd')) passageWalk(dt);
          shown = lost || !done('shepherd');
        } else if (area === 'K14') shown = greeting(dt);
        if (shown && !animal.visible) rig.apply(0, Infinity);
        animal.visible = shown;
        if (shown) rig.apply(dt);

        puffs.update(dt, eye);
        glowHost.worldToLocal(glow.position.copy(light.at));
        glow.color.setHex(light.hex);
        glow.intensity = light.power;
        glow.distance = light.reach;
      },
      dispose() {
        restarted();
        off();
        heard();
        said();
        shot();
        aim();
        glow.removeFromParent();
        glow.dispose();
        for (const item of trash) item.dispose();
      },
    };
  },
};
