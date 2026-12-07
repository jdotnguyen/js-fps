import * as THREE from 'three';
import {
  DECK_COUNT,
  DECK_HEIGHT,
  FLIGHT_B_CENTER_X,
  FLIGHT_Z_NORTH,
  buildStairwellTower,
  stairwellTowerCollision,
  stairwellTowerLightSlots,
  stairwellTowerWaypoints,
} from '../stairwellTower.ts';
import { PieceBuilder, type BoxSpec, type LatchedPhysicsHandle, type PieceDef, type SolidRef, type Vec3 } from './types.ts';

/**
 * Playable Episode 3 Main Stairwell kit piece (`stairwell_tower`, openspec ep03-stairwell-chase).
 *
 * Wraps the canonical 8-deck, 12m x 12m open-grate switchback tower (`src/world/stairwellTower.ts`) so
 * the playable level shares 1-to-1 geometry, closed LIFT 01 doors, angled down-and-across ShadowAtlas
 * light slots, Rapier latched power appliances (with deterministic ?physics=off tumble fallback), and
 * the collapsible Flight 8B grate span with Episode 3's opening cinematic.
 */

export interface StairwellSmashPayload {
  deck: number;
  instant?: boolean;
}

export interface StairwellCollapsePayload {
  instant?: boolean;
}

interface LatchedPartRecord {
  readonly deck: number;
  readonly object: THREE.Object3D;
  readonly restPos: THREE.Vector3;
  readonly restQuat: THREE.Quaternion;
  readonly shaftLandPos: THREE.Vector3;
  readonly shaftLandQuat: THREE.Quaternion;
  readonly impulse: Vec3;
  readonly spin: Vec3;
  handle: LatchedPhysicsHandle | null;
  fallback: { active: boolean; vel: THREE.Vector3; spin: THREE.Vector3 } | null;
}

const GRAVITY = 9.81;

const stairwellTowerPiece: PieceDef = {
  id: 'stairwell_tower',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const tower = buildStairwellTower({ createLights: false, exitOpeningDeck9: true });
    tower.root.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(tower.root);

    // 1. Walkable collision across all 16 open-grate flights, landings, closed lift & walls (Flight 8B toggleable!)
    const flight8BSolids: SolidRef[] = [];
    for (const box of stairwellTowerCollision({ exitOpeningDeck9: true })) {
      const ref = b.solid(box.min[0], box.min[1], box.min[2], box.max[0], box.max[1], box.max[2], box.surface);
      if (box.flight8B) flight8BSolids.push(ref);
    }

    // 2. Navigation spine nodes for Giles and the Stalker across all 8 decks
    for (const wp of stairwellTowerWaypoints()) {
      b.nav(wp.pos[0], wp.pos[1], wp.pos[2]);
    }

    // 3. Per-deck angled down-and-across ShadowAtlas wall light slots
    for (const slot of stairwellTowerLightSlots()) {
      const deckSpec = tower.decks.find((d) => d.deck === slot.deck);
      const emissive = deckSpec?.emissiveMaterials[0];
      b.light(slot.pos, 'wall', 0, undefined, {
        aim: slot.aim,
        cone: slot.cone,
        ...(emissive ? { emissive } : {}),
      });
    }

    // 4. Latched Rapier power-appliance sub-parts on every deck (sound: 'metal', loose: true, ?physics=off fallback)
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
        part.removeFromParent();
        part.position.copy(restPos);
        part.quaternion.copy(restQuat);

        const localBox = new THREE.Box3().setFromObject(part);
        const size = new THREE.Vector3();
        localBox.getSize(size);
        const hx = Math.max(0.06, size.x * 0.5);
        const hy = Math.max(0.06, size.y * 0.5);
        const hz = Math.max(0.06, size.z * 0.5);
        const localColliders: BoxSpec[] = [{ min: [-hx, -hy, -hz], max: [hx, hy, hz] }];

        // Aim smashed debris inward (-X) toward the 7m x 9m open vertical shaft so it tumbles past the rail into the dark
        const spreadZ = (idx - 1) * 0.7;
        const impulse: Vec3 = [-5.5 - idx * 0.9, 1.4 + idx * 0.4, spreadZ];
        const spin: Vec3 = [2.5 + idx, -3.2, 4.1 - idx * 0.7];
        const shaftLandPos = new THREE.Vector3(-1.4 - ((app.deck * 1.1 + idx * 0.65) % 3.2), 0.18 + idx * 0.06, -1.6 + ((app.deck * 1.7 + idx * 0.9) % 4.6));
        const shaftLandQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.46, app.deck * 0.8 + idx, 0.25));

        const rec: LatchedPartRecord = {
          deck: app.deck,
          object: part,
          restPos,
          restQuat,
          shaftLandPos,
          shaftLandQuat,
          impulse,
          spin,
          handle: null,
          fallback: null,
        };
        b.latchedProp({
          id: `stair_d${app.deck}_part_${partSeq++}`,
          object: part,
          mass: idx === 0 ? 12 : 4.5,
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

    const smashDeck = (deck: number, instant = false): void => {
      if (smashedDecks.has(deck)) return;
      smashedDecks.add(deck);
      const app = tower.appliances.find((a) => a.deck === deck);
      const deckSpec = tower.decks.find((d) => d.deck === deck);
      const ledMat = deckSpec?.emissiveMaterials[1];
      if (ledMat) ledMat.emissiveIntensity = 0;

      if (!instant && app) {
        b.sparkAt([app.position[0] - 0.3, app.position[1], app.position[2]], true);
        b.soundAt('stalkerHandSlamMetal', [app.position[0], app.position[1], app.position[2]], { gain: 0.9, maxDist: 32 });
        b.soundAt('powerDown', [app.position[0], app.position[1], app.position[2]], { gain: 0.75, maxDist: 32 });
      }

      for (const rec of partsByDeck.get(deck) ?? []) {
        if (instant) {
          rec.fallback = null;
          rec.object.position.copy(rec.shaftLandPos);
          rec.object.quaternion.copy(rec.shaftLandQuat);
          rec.handle?.placeAtObject();
          continue;
        }
        const usedRapier = rec.handle?.release(rec.impulse, rec.spin) ?? false;
        if (!usedRapier) {
          // Deterministic ?physics=off ballistic tumble down into the open shaft
          rec.fallback = {
            active: true,
            vel: new THREE.Vector3(rec.impulse[0] * 0.75, rec.impulse[1] * 0.8, rec.impulse[2] * 0.6),
            spin: new THREE.Vector3(rec.spin[0], rec.spin[1], rec.spin[2]),
          };
        }
      }
    };

    // 5. Collapsible Flight 8B state (hinges downward & shears into the dark shaft)
    let collapsed8B = false;
    let collapseTime = 0;
    const collapse8B = (instant = false): void => {
      if (collapsed8B) return;
      collapsed8B = true;
      for (const ref of flight8BSolids) ref.setEnabled(false);
      if (instant) {
        collapseTime = 3.0;
        tower.flight8BGroup.rotation.x = Math.PI * 0.48;
        tower.flight8BGroup.position.set(FLIGHT_B_CENTER_X, DECK_COUNT * DECK_HEIGHT - 12.0, FLIGHT_Z_NORTH);
        tower.flight8BGroup.visible = false;
      } else {
        collapseTime = 0;
        b.sparkAt([FLIGHT_B_CENTER_X, DECK_COUNT * DECK_HEIGHT - 0.4, FLIGHT_Z_NORTH + 0.5], true);
        b.soundAt('concourseMetalTear', [FLIGHT_B_CENTER_X, DECK_COUNT * DECK_HEIGHT - 1.0, FLIGHT_Z_NORTH + 2.0], {
          gain: 1.0,
          maxDist: 36,
        });
      }
    };

    const resetAll = (): void => {
      smashedDecks.clear();
      for (const rec of allParts) {
        rec.fallback = null;
        rec.object.position.copy(rec.restPos);
        rec.object.quaternion.copy(rec.restQuat);
        rec.handle?.latchAtObject();
      }
      for (const d of tower.decks) {
        const led = d.emissiveMaterials[1];
        if (led) led.emissiveIntensity = d.baseEmissives[1] ?? 1.8;
      }
      collapsed8B = false;
      collapseTime = 0;
      tower.flight8BGroup.visible = true;
      tower.flight8BGroup.rotation.set(0, 0, 0);
      tower.flight8BGroup.position.set(FLIGHT_B_CENTER_X, DECK_COUNT * DECK_HEIGHT, FLIGHT_Z_NORTH);
      for (const ref of flight8BSolids) ref.setEnabled(true);
    };

    b.on('stairwell:appliance_smash', (payload) => {
      const p = payload as StairwellSmashPayload | undefined;
      if (p && typeof p.deck === 'number') smashDeck(p.deck, Boolean(p.instant));
    });
    b.on('stairwell:collapse_8b', (payload) => {
      const p = payload as StairwellCollapsePayload | undefined;
      collapse8B(Boolean(p?.instant));
    });
    b.on('level:reset', () => resetAll());

    const spinDelta = new THREE.Quaternion();
    const spinEuler = new THREE.Euler();
    b.tick((_t, dt) => {
      const step = Math.min(dt, 0.05);
      // Advance ?physics=off ballistic fallbacks cleanly down to the shaft floor
      for (const rec of allParts) {
        const fb = rec.fallback;
        if (!fb?.active) continue;
        fb.vel.y -= GRAVITY * step;
        rec.object.position.addScaledVector(fb.vel, step);
        spinEuler.set(fb.spin.x * step, fb.spin.y * step, fb.spin.z * step);
        spinDelta.setFromEuler(spinEuler);
        rec.object.quaternion.multiply(spinDelta);
        if (rec.object.position.y <= rec.shaftLandPos.y) {
          rec.object.position.y = rec.shaftLandPos.y;
          fb.active = false;
        }
      }

      // Advance hinged Flight 8B collapse into the 32m abyss
      if (collapsed8B && tower.flight8BGroup.visible) {
        collapseTime += step;
        const hingePhase = Math.min(1, collapseTime / 0.55);
        tower.flight8BGroup.rotation.x = hingePhase * hingePhase * (Math.PI * 0.44);
        if (collapseTime > 0.55) {
          const dropT = collapseTime - 0.55;
          tower.flight8BGroup.position.y = DECK_COUNT * DECK_HEIGHT - 0.5 * GRAVITY * dropT * dropT;
          if (tower.flight8BGroup.position.y < 1.5) tower.flight8BGroup.visible = false;
        }
      }
    });

    return b.build();
  },
};

export const STAIRWELL_PROPS: readonly PieceDef[] = [stairwellTowerPiece];
