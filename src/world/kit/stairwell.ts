import * as THREE from 'three';
import { SHEAR_AT, FALL_END } from '../deckNineFall.ts';
import {
  COLLAPSIBLE_FLIGHT_B_DECKS,
  DECK_HEIGHT,
  DOOR_FLIGHT_S,
  DOOR_IMPACT,
  DOOR_SETTLE_S,
  FLIGHT_B_CENTER_X,
  FLIGHT_Z_NORTH,
  FLIGHT_Z_SOUTH,
  buildStairwellTower,
  stairwellTowerCollision,
  stairwellAlarmLightSlots,
  stairwellTowerLightSlots,
  stairwellTowerWaypoints,
  type CollapsibleFlightDeck,
} from '../stairwellTower.ts';
import { PieceBuilder, type BoxSpec, type LatchedPhysicsHandle, type PieceDef, type SolidRef, type Vec3 } from './types.ts';

/**
 * Playable Episode 3 Main Stairwell kit piece (`stairwell_tower`, openspec ep03-stairwell-overhaul).
 *
 * Mounts the canonical 8-deck, 12m x 12m open-grate switchback tower using Thalassa's photoscanned
 * PBR `Materials` (zero coplanar floor/ceiling/wall z-fighting), Deck 1's Armored Concourse Bulkhead
 * Door + warning beacon + CCTV terminal, inner-column separable Rapier riser boxes (mass-scaled `N·s`
 * impulses into the 7m x 9m shaft + tiny red fault LEDs), and the 4-tier Rapier domino collapse
 * (`Flights 8B -> 7B -> 6B -> 5B`) with deterministic `?physics=off` parity.
 */

export interface StairwellSmashPayload {
  deck: number;
  instant?: boolean;
}

export interface StairwellCollapsePayload {
  instant?: boolean;
}

export interface StairwellBreachPayload {
  instant?: boolean;
}

interface LatchedPartRecord {
  readonly deck: number;
  readonly object: THREE.Object3D;
  readonly restPos: THREE.Vector3;
  readonly restQuat: THREE.Quaternion;
  readonly shaftLandPos: THREE.Vector3;
  readonly shaftLandQuat: THREE.Quaternion;
  readonly worldVel: Vec3;
  readonly localImpulse: Vec3;
  readonly localSpin: Vec3;
  handle: LatchedPhysicsHandle | null;
  fallback: { active: boolean; vel: THREE.Vector3; spin: THREE.Vector3 } | null;
}

interface CollapsibleFlightRecord {
  readonly deck: CollapsibleFlightDeck;
  readonly group: THREE.Group;
  readonly solids: readonly SolidRef[];
  readonly sparkMat: THREE.MeshBasicMaterial;
  readonly restPos: THREE.Vector3;
  readonly restQuat: THREE.Quaternion;
  readonly triggerAt: number;
  readonly localImpulse: Vec3;
  readonly localSpin: Vec3;
  handle: LatchedPhysicsHandle | null;
  sheared: boolean;
  /** Seconds since it sheared (-1 before); it is put away at `FLIGHT_PARK_AFTER`. */
  sinceShear: number;
  /** Fallen into the dark, crashed and put away. */
  parked: boolean;
  sparkElapsed: number;
  fallbackElapsed: number | null;
}

const GRAVITY = 9.81;

/** Mass (kg) of each riser part, by mesh name (ep03-stairwell-overhaul D4). */
const RISER_PART_MASS: Readonly<Record<string, number>> = {
  appliance_housing: 10,
  appliance_door: 8,
  appliance_coil: 3.5,
};

/**
 * The open shaft a physics-off riser part falls down (world x/z, m): west of the inner column, south of the lift
 * bridges, inside the walls. A part that reaches an edge bounces off it.
 */
const SHAFT_BOUNDS = { minX: -5.6, maxX: 0.7, minZ: -3.2, maxZ: 5.6 } as const;

/** How long after it shears a falling flight is put away for good (s): it has crashed into the dark shaft by then. */
const FLIGHT_PARK_AFTER = 2.4;
/** Below this height (m) a falling flight has gone into the pitch-black lower shaft and is put away. */
const FLIGHT_SWALLOW_Y = 15;

/** Schedule (seconds after `stairwell:collapse_8b`) at which each stacked outer Flight B shears loose. */
export const DOMINO_SHEAR_SCHEDULE = SHEAR_AT;

const stairwellTowerPiece: PieceDef = {
  id: 'stairwell_tower',
  family: 'prop',
  footprint: [0, 0],
  generate(_params, rng, m) {
    const b = new PieceBuilder();
    const tower = buildStairwellTower({
      materials: m,
      createLights: false,
      exitOpeningDeck9: true,
      includeFloor: false, // S01.json RoomLayout owns y=0 concretePainted floor (zero coplanar z-fight!)
      includeCeiling: false, // S01.json RoomLayout owns y=36 ceiling (zero coplanar z-fight!)
      includeDeck1Bulkhead: true,
    });
    tower.root.traverse((o) => {
      o.userData.dynamic = true;
    });
    // The camera desk's screen (ep03-main-stairwell-refinement D4): the session's desk finds it by this tag.
    if (tower.deck1Bulkhead) tower.deck1Bulkhead.monitor.userData.stairDeskMonitor = true;
    b.dynamic(tower.root);

    // Keep the maintenance rail and its collision together. The chase and all later jumps pass freely.
    const gate = tower.deck1Bulkhead!.gate;
    const barrier = b.solid(1.15, 0.6, -2.11, 3.25, 1.63, -2.01, 'metal');
    const closeGate = (closed: boolean): void => {
      gate.visible = closed;
      barrier.setEnabled(closed);
    };
    const { doorLeaf, handles } = tower.deck1Bulkhead!;
    const flags = handles.map((h) => tower.root.getObjectByName(h.name + '_flag')!);
    const turn = (index: number, fraction: number): void => {
      handles[index]!.rotation.x = (index === 0 ? 1 : -1) * Math.PI * 0.5 * fraction;
      flags[index]!.visible = fraction >= 1;
    };
    let recoil = 0;
    let throwDistance = 0;
    let warning = false;
    const quietLobby = (): void => {
      recoil = 0;
      turn(0, 0);
      turn(1, 0);
      doorLeaf.position.x = 0.09;
      closeGate(true);
      warning = false;
      tower.deck1Bulkhead!.beaconDomeMaterial.emissiveIntensity = 0;
      tower.deck1Bulkhead!.setDeskPower(true);
    };
    quietLobby();

    // 1. Walkable collision across all 16 open-grate flights, landings, closed lift & walls (Flights 8B..5B toggleable!)
    const flightBSolids = new Map<CollapsibleFlightDeck, SolidRef[]>();
    for (const cd of COLLAPSIBLE_FLIGHT_B_DECKS) flightBSolids.set(cd, []);
    for (const box of stairwellTowerCollision({ exitOpeningDeck9: true })) {
      const ref = b.solid(box.min[0], box.min[1], box.min[2], box.max[0], box.max[1], box.max[2], box.surface);
      if (box.flightBDeck) flightBSolids.get(box.flightBDeck)!.push(ref);
    }

    // 2. Stair-accurate navigation spine nodes for Giles and the Stalker across all 8 decks
    for (const z of [1.75, 4.5, 7.5]) b.nav(-1.6, 0, z);
    b.nav(-4.52, 0, -4.5);
    b.nav(-4.45, 0, 2.3);
    b.nav(-4.95, 0, -0.52);
    b.nav(-4.95, 0, -2.68);
    b.nav(-0.3, 0, -5.15);
    for (const wp of stairwellTowerWaypoints()) {
      b.nav(wp.pos[0], wp.pos[1], wp.pos[2]);
    }

    // 3. Per-deck baffled down-and-across ShadowAtlas wall light slots
    for (const slot of stairwellTowerLightSlots()) {
      const deckSpec = tower.decks.find((d) => d.deck === slot.deck);
      const emissive = deckSpec?.emissiveMaterials[0];
      // `fill`: a lamp with no shadow spot (every one on Low, the far ones above it) still lights as a fill.
      b.light(slot.pos, 'wall', 0, undefined, {
        embedded: true, // Lobby cowls and caged lamps already have glass. A second glowing plate obscures the guards.
        aim: slot.aim,
        cone: slot.cone,
        fill: true,
        ...(emissive ? { emissive } : {}),
      });
    }

    // Deck 1's alarm lights, after the deck slots (S01.json's two alarm lights claim them; ep03-stairwell-overhaul D7).
    // Plain fills, no cone: a coned slot without a shadow spot never takes a fill light.
    for (const slot of stairwellAlarmLightSlots()) b.light(slot.pos, 'wall', 0);
    // Each riser box's amber warning light, Decks 1, 3, 5 and 7 in order (S01.json's `stair_breaker_d*` claim them; D9):
    // inside the box, so its fixture plate is hidden, with the box's lens pulsing with it.
    for (const app of tower.appliances) {
      b.light([...app.lightPosition] as Vec3, 'wall', 0, undefined, { emissive: app.beaconMaterial });
    }

    // 4. Latched Rapier trunk-riser sub-parts on the inner shaft column (mass-scaled N·s impulses into the 7m x 9m void!)
    tower.root.updateMatrixWorld(true);
    const partsByDeck = new Map<number, LatchedPartRecord[]>();
    const allParts: LatchedPartRecord[] = [];
    const smashedDecks = new Set<number>();
    let partSeq = 0;

    for (const app of tower.appliances) {
      const list: LatchedPartRecord[] = [];
      app.separableParts.forEach((part, idx) => {
        const restPos = new THREE.Vector3();
        const restQuat = new THREE.Quaternion();
        part.getWorldPosition(restPos);
        part.getWorldQuaternion(restQuat);
        // The box is built larger than its parts (RISER_BOX_SCALE): a part lifted out keeps that size.
        const restScale = part.getWorldScale(new THREE.Vector3());
        part.removeFromParent();
        part.position.copy(restPos);
        part.quaternion.copy(restQuat);
        part.scale.copy(restScale);

        const localBox = new THREE.Box3().setFromObject(part);
        const size = new THREE.Vector3();
        localBox.getSize(size);
        const hx = Math.max(0.06, size.x * 0.5);
        const hy = Math.max(0.06, size.y * 0.5);
        const hz = Math.max(0.06, size.z * 0.5);
        const localColliders: BoxSpec[] = [{ min: [-hx, -hy, -hz], max: [hx, hy, hz] }];

        // D4: housing 10 kg, door 8 kg, coil 3.5 kg.
        const mass = RISER_PART_MASS[part.name] ?? 4;
        // Launch velocity (m/s, world): out over the shaft (-X), a little up, and south (+Z), away from the lift
        // bridges north of the column, so every part falls clear down the open shaft. The impulse is mass * velocity
        // (N·s), in the part's own frame as `release` takes it.
        const worldVel: Vec3 = [-5.2 - idx * 0.3, 1.8 + idx * 0.2, 0.5 + idx * 0.4];
        const invRest = restQuat.clone().invert();
        const impVec = new THREE.Vector3(worldVel[0] * mass, worldVel[1] * mass, worldVel[2] * mass).applyQuaternion(invRest);
        const spinVec = new THREE.Vector3(3.4 + idx * 1.1, -4.0, 4.6 - idx * 0.9).applyQuaternion(invRest);
        const localImpulse: Vec3 = [impVec.x, impVec.y, impVec.z];
        const localSpin: Vec3 = [spinVec.x, spinVec.y, spinVec.z];

        // Where a physics-off part comes to rest on the Deck 1 floor, inside the shaft.
        const shaftLandPos = new THREE.Vector3(
          -1.2 - ((app.deck * 1.15 + idx * 0.7) % 3.6),
          0.16 + idx * 0.05,
          -2.6 + ((app.deck * 1.65 + idx * 0.95) % 5.6),
        );
        const shaftLandQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.48, app.deck * 0.85 + idx, 0.22));

        const rec: LatchedPartRecord = {
          deck: app.deck,
          object: part,
          restPos,
          restQuat,
          shaftLandPos,
          shaftLandQuat,
          worldVel,
          localImpulse,
          localSpin,
          handle: null,
          fallback: null,
        };
        b.latchedProp({
          id: `stair_d${app.deck}_part_${partSeq++}`,
          object: part,
          mass,
          localColliders,
          sound: 'metal',
          bind: (handle) => {
            rec.handle = handle;
          },
        });
        list.push(rec);
        allParts.push(rec);
      });
      partsByDeck.set(app.deck, list);
    }

    // 5. Latched Rapier 4-Tier Collapsible Flight B Assemblies (`8B -> 7B -> 6B -> 5B`)
    const flightRecords: CollapsibleFlightRecord[] = [];
    for (const cd of COLLAPSIBLE_FLIGHT_B_DECKS) {
      const grp = tower.flightBGroups.get(cd)!;
      grp.removeFromParent();
      const restPos = new THREE.Vector3(FLIGHT_B_CENTER_X, cd * DECK_HEIGHT, FLIGHT_Z_NORTH);
      const restQuat = new THREE.Quaternion();
      grp.position.copy(restPos);
      grp.quaternion.copy(restQuat);

      // D4: a 55 kg span. Released shoved in toward the shaft (-X, about 1.2 m/s) and down (3.4 m/s and up), pitching
      // nose-down (+X spin), so each falls in and down rather than settling on the flight below it.
      const mass = 55;
      const localImpulse: Vec3 = [-66, -187 - (8 - cd) * 15, cd % 2 === 0 ? 30 : -24];
      const localSpin: Vec3 = [2.35 + (8 - cd) * 0.18, cd % 2 === 0 ? 0.38 : -0.34, -0.26];
      const rec: CollapsibleFlightRecord = {
        deck: cd,
        group: grp,
        solids: flightBSolids.get(cd) ?? [],
        sparkMat: tower.flightSparkMaterials.get(cd)!,
        restPos,
        restQuat,
        triggerAt: DOMINO_SHEAR_SCHEDULE[cd],
        localImpulse,
        localSpin,
        handle: null,
        sheared: false,
        sinceShear: -1,
        parked: false,
        sparkElapsed: 0,
        fallbackElapsed: null,
      };
      b.latchedProp({
        id: cd === 8 ? 'stair_flight_8b' : `stair_flight_${cd}b`,
        object: grp,
        mass,
        localColliders: [{ min: [-1.0, -1.95, 0.25], max: [1.0, -0.08, 4.55] }],
        sound: 'metal',
        bind: (handle) => {
          rec.handle = handle;
        },
      });
      flightRecords.push(rec);
    }

    const smashDeck = (deck: number, instant = false): void => {
      if (smashedDecks.has(deck)) return;
      if (deck === 1) tower.setDeckPower(1, 0);
      smashedDecks.add(deck);
      const app = tower.appliances.find((a) => a.deck === deck);
      if (app) {
        app.liveLedMaterial.emissiveIntensity = 0;
        app.faultLedMaterial.emissiveIntensity = 1.35; // Tiny non-illuminating red fault LED remains in pitch darkness!
      }

      if (!instant && app) {
        b.sparkAt([app.position[0] - 0.32, app.position[1], app.position[2]], true);
        b.soundAt('stalkerHandSlamMetal', [app.position[0], app.position[1], app.position[2]], { gain: 0.92, maxDist: 34 });
        b.soundAt('powerDown', [app.position[0], app.position[1], app.position[2]], { gain: 0.78, maxDist: 34 });
      }

      for (const rec of partsByDeck.get(deck) ?? []) {
        if (instant) {
          rec.fallback = null;
          rec.object.position.copy(rec.shaftLandPos);
          rec.object.quaternion.copy(rec.shaftLandQuat);
          rec.handle?.placeAtObject();
          continue;
        }
        const usedRapier = rec.handle?.release(rec.localImpulse, rec.localSpin) ?? false;
        if (!usedRapier) {
          rec.fallback = {
            active: true,
            vel: new THREE.Vector3(rec.worldVel[0], rec.worldVel[1], rec.worldVel[2]),
            spin: new THREE.Vector3(rec.localSpin[0], rec.localSpin[1], rec.localSpin[2]),
          };
        }
      }
    };

    let dominoActive = false;
    // Seconds since the bulkhead's leaf was torn off while it flies and settles (D10); -1 when it is not moving.
    let doorFlight = -1;
    let dominoElapsed = 0;
    let reducedFlashing = false;

    /**
     * A fallen flight has crashed into the pitch-black lower shaft: hide it and lay its body to rest on the Deck 1 floor,
     * out of the way, so nothing of it is left to simulate or to see from above.
     */
    const parkFlight = (rec: CollapsibleFlightRecord, boom: boolean): void => {
      if (rec.parked) return;
      rec.parked = true;
      rec.fallbackElapsed = null;
      rec.sparkMat.opacity = 0;
      rec.sparkElapsed = 0;
      rec.group.position.set(-3.2 + (rec.deck - 5) * 0.55, 0.35 + (rec.deck - 5) * 0.14, 1.4 + (rec.deck - 5) * 0.4);
      rec.group.quaternion.setFromEuler(new THREE.Euler(Math.PI * 0.48, (rec.deck - 5) * 0.25, 0.12));
      rec.group.visible = false;
      rec.handle?.placeAtObject();
      // The crash on Deck 1, far below: loudest for the first span down, the rest piling on.
      if (boom) b.soundAt('floodDoorSlam', [-2.4, 0.6, 1.6], { gain: rec.deck === 8 ? 1.0 : 0.7, maxDist: 44, rate: 0.78 });
    };

    const shearFlight = (rec: CollapsibleFlightRecord, instant: boolean): void => {
      if (rec.sheared) return;
      rec.sheared = true;
      rec.sinceShear = 0;
      for (const ref of rec.solids) ref.setEnabled(false);

      if (instant) {
        parkFlight(rec, false);
        return;
      }

      const topY = rec.deck * DECK_HEIGHT;
      // Dual shear spark showers at top north hinge & bottom south stringer
      b.sparkAt([FLIGHT_B_CENTER_X, topY - 0.22, FLIGHT_Z_NORTH + 0.35], true);
      b.sparkAt([FLIGHT_B_CENTER_X - 0.55, topY - 1.85, FLIGHT_Z_SOUTH - 0.3], true);
      rec.sparkElapsed = 0.001;
      rec.sparkMat.opacity = reducedFlashing ? 0.55 : 1.0;

      if (rec.deck !== 8) {
        b.soundAt('stalkerHandSlamMetal', [FLIGHT_B_CENTER_X, topY - 1.0, 0.0], {
          gain: Math.max(0.55, 0.95 - (8 - rec.deck) * 0.1),
          maxDist: 38,
        });
      }

      const usedRapier = rec.handle?.release(rec.localImpulse, rec.localSpin) ?? false;
      if (!usedRapier) {
        rec.fallbackElapsed = 0;
      }
    };

    const collapseCascade = (instant = false): void => {
      if (dominoActive && !instant) return;
      dominoActive = true;
      dominoElapsed = instant ? FALL_END : 0;
      tower.deckNine.setElapsed(dominoElapsed);
      if (instant) {
        for (const rec of flightRecords) {
          if (rec.sheared) parkFlight(rec, false);
          else shearFlight(rec, true);
        }
      }
    };

    const resetAll = (): void => {
      tower.setDeckPower(1, 1);
      smashedDecks.clear();
      for (const rec of allParts) {
        rec.fallback = null;
        rec.object.position.copy(rec.restPos);
        rec.object.quaternion.copy(rec.restQuat);
        rec.handle?.latchAtObject();
      }
      for (const app of tower.appliances) {
        app.liveLedMaterial.emissiveIntensity = 1.6;
        app.faultLedMaterial.emissiveIntensity = 0;
      }
      tower.deck1Bulkhead?.setBreached(false);
      quietLobby();
      doorFlight = -1;
      dominoActive = false;
      dominoElapsed = 0;
      tower.deckNine.setElapsed(0);
      for (const rec of flightRecords) {
        rec.sheared = false;
        rec.sinceShear = -1;
        rec.parked = false;
        rec.sparkElapsed = 0;
        rec.fallbackElapsed = null;
        rec.sparkMat.opacity = 0;
        rec.group.visible = true;
        rec.group.position.copy(rec.restPos);
        rec.group.quaternion.copy(rec.restQuat);
        rec.handle?.latchAtObject();
        for (const ref of rec.solids) ref.setEnabled(true);
      }
    };

    b.on('stairwell:appliance_smash', (payload) => {
      const p = payload as StairwellSmashPayload | undefined;
      if (p && typeof p.deck === 'number') smashDeck(p.deck, Boolean(p.instant));
    });
    b.on('stairwell:collapse_8b', (payload) => {
      const p = payload as StairwellCollapsePayload | undefined;
      collapseCascade(Boolean(p?.instant));
    });
    b.on('stairwell:breach', (payload) => {
      recoil = 0;
      const p = payload as StairwellBreachPayload | undefined;
      const instant = Boolean(p?.instant);
      // Torn off: thrown across Deck 1 in play (D10), already lying there on a restore.
      doorFlight = instant ? -1 : 0;
      tower.deck1Bulkhead?.setBreached(true, instant ? undefined : 0);
      tower.deck1Bulkhead?.setDeskPower(false);
      if (!instant) {
        b.sparkAt([-5.62, 1.35, -1.6], true);
      }
    });
    b.on('stairwell:wheel', (payload) => {
      const { side, fraction } = payload as { side: string; fraction: number };
      turn(side === 'left' ? 0 : 1, fraction);
    });
    b.on('stairwell:lock_failed', (payload) => {
      turn((payload as { side: string }).side === 'left' ? 0 : 1, 0);
    });
    b.on('stairwell:blow', (payload) => {
      recoil = 0.45;
      throwDistance = (payload as { resisted: boolean }).resisted ? 0.018 : 0.085;
    });
    // Water in the riser above the quiet lower flights. Stop before the alarms or the fall.
    const drips = rng.fork('shaft-drips');
    let quiet = true;
    let dripIn = drips.range(3, 7);
    b.on('stairwell:state', (payload) => {
      const { state, silent } = payload as { state: string; silent?: boolean };
      if (silent || state === 'secured') {
        turn(0, state === 'secured' ? 1 : 0);
        turn(1, state === 'secured' ? 1 : 0);
      }
      if (state === 'inspect') quietLobby();
      else closeGate(!['secured', 'chase', 'caught', 'collapsed'].includes(state));
      warning = state === 'assist';
      quiet = state === 'inspect' || state === 'secured';
    });
    b.on('stairwell:reduced_flashing', (payload) => {
      const p = payload as { enabled?: boolean } | undefined;
      reducedFlashing = Boolean(p?.enabled);
    });
    b.on('level:reset', () => {
      resetAll();
      quiet = true;
      dripIn = drips.range(3, 7);
    });

    const spinDelta = new THREE.Quaternion();
    const spinEuler = new THREE.Euler();
    b.tick((t, dt) => {
      tower.updateShaft();
      if (quiet && (dripIn -= dt) <= 0) {
        b.soundAt('drip', [-2.9, drips.range(3, 10), -2.1], {
          gain: 0.9, rate: drips.range(0.86, 1.03), reverb: 0.72, maxDist: 14, bus: 'ambience',
        });
        dripIn = drips.range(5, 14);
      }
      const step = Math.min(dt, 0.05);
      if (recoil > 0) {
        recoil = Math.max(0, recoil - step);
        const t = 0.45 - recoil;
        doorLeaf.position.x = 0.09 + throwDistance * Math.sin(t * 38) * (recoil / 0.45) ** 3;
      }

      // The bulkhead's leaf in the air, then toppling to rest (D10); sparks where it strikes Flight 1A.
      if (doorFlight >= 0) {
        const was = doorFlight;
        doorFlight += step;
        if (was < DOOR_FLIGHT_S && doorFlight >= DOOR_FLIGHT_S) b.sparkAt([DOOR_IMPACT.x, DOOR_IMPACT.y, DOOR_IMPACT.z], true);
        if (doorFlight >= DOOR_SETTLE_S) {
          tower.deck1Bulkhead?.setBreached(true);
          doorFlight = -1;
        } else {
          tower.deck1Bulkhead?.setBreached(true, doorFlight);
        }
      }

      // Pulse Deck 1 red warning beacon dome (steady under reducedFlashing)
      if (tower.deck1Bulkhead) {
        tower.deck1Bulkhead.beaconDomeMaterial.emissiveIntensity = !warning ? 0 : reducedFlashing
          ? 1.8
          : 0.7 + 2.1 * (0.5 + 0.5 * Math.sin(t * 5.2));
      }

      // Advance ?physics=off ballistic fallbacks for smashed riser parts
      for (const rec of allParts) {
        const fb = rec.fallback;
        if (!fb?.active) continue;
        fb.vel.y -= GRAVITY * step;
        const p = rec.object.position;
        p.addScaledVector(fb.vel, step);
        // Off the shaft's walls, losing most of the speed, so a part never leaves the tower.
        if (p.x < SHAFT_BOUNDS.minX || p.x > SHAFT_BOUNDS.maxX) {
          p.x = THREE.MathUtils.clamp(p.x, SHAFT_BOUNDS.minX, SHAFT_BOUNDS.maxX);
          fb.vel.x *= -0.3;
        }
        if (p.z < SHAFT_BOUNDS.minZ || p.z > SHAFT_BOUNDS.maxZ) {
          p.z = THREE.MathUtils.clamp(p.z, SHAFT_BOUNDS.minZ, SHAFT_BOUNDS.maxZ);
          fb.vel.z *= -0.3;
        }
        spinEuler.set(fb.spin.x * step, fb.spin.y * step, fb.spin.z * step);
        spinDelta.setFromEuler(spinEuler);
        rec.object.quaternion.multiply(spinDelta);
        if (p.y <= rec.shaftLandPos.y) {
          // Lands where it fell, lying flat.
          p.y = rec.shaftLandPos.y;
          rec.object.quaternion.copy(rec.shaftLandQuat);
          fb.active = false;
        }
      }

      // Advance 4-tier domino stair collapse (`8B -> 7B -> 6B -> 5B`), spark flashes, and pitch-black vanish
      if (dominoActive && dominoElapsed < FALL_END) {
        // Match the set piece's simulation clock even on frames longer than the debris integration step.
        dominoElapsed += Math.min(Math.max(dt, 0), 0.1);
        tower.deckNine.setElapsed(dominoElapsed);
        for (const rec of flightRecords) {
          if (!rec.sheared && dominoElapsed >= rec.triggerAt) {
            shearFlight(rec, false);
          }
          if (rec.sparkElapsed > 0) {
            rec.sparkElapsed += step;
            const fade = Math.max(0, 1 - rec.sparkElapsed / 0.38);
            rec.sparkMat.opacity = (reducedFlashing ? 0.55 : 1.0) * fade * fade;
            if (fade <= 0) rec.sparkElapsed = 0;
          }
          if (rec.fallbackElapsed !== null && !rec.parked) {
            // Physics off: swing nose-down about the top hinge, then drop, drifting in toward the shaft.
            rec.fallbackElapsed += step;
            const hingeU = Math.min(1, rec.fallbackElapsed / 0.36);
            rec.group.rotation.x = hingeU * hingeU * (Math.PI * 0.44);
            rec.group.rotation.z = -hingeU * 0.14;
            if (rec.fallbackElapsed > 0.22) {
              const dropT = rec.fallbackElapsed - 0.22;
              rec.group.position.y = rec.restPos.y - 3.2 * dropT - 0.5 * GRAVITY * dropT * dropT;
              rec.group.position.x = rec.restPos.x - 1.2 * dropT;
            }
          }
          // Gone into the pitch-black lower shaft, or long enough down to have crashed: put it away.
          if (rec.sheared && !rec.parked) {
            rec.sinceShear += step;
            if (rec.group.position.y < FLIGHT_SWALLOW_Y || rec.sinceShear >= FLIGHT_PARK_AFTER) parkFlight(rec, true);
          }
        }
      }
    });

    return b.build();
  },
};

export const STAIRWELL_PROPS: readonly PieceDef[] = [stairwellTowerPiece];
