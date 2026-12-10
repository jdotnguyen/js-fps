# Design: Episode 3 Main Stairwell Overhaul

## Context

See [proposal.md](./proposal.md) for full playtest findings and motivation, and [specs/stairwell-chase/spec.md](./specs/stairwell-chase/spec.md) for behavioral requirements.

Three constraints shape how this overhaul integrates into Thalassa:
1. **Shared 8-deck geometry (`y = 0 -> 32 m`):** `src/world/stairwellTower.ts` serves both Episode 3's opening cinematic (`MainStairwellStage`, `main-stairwell-scene` spec) and the playable `stairwell_tower` kit piece (`src/world/kit/stairwell.ts`). All downstream Episode 3 rooms (`S02_vestibule`, `C01_conservatory`, `B01_entry`, `B01_skybridge`, `H01_relay_gallery`, `H02_hale_booth`) sit at `deck: 8` (`y = 32.0 m`).
2. **Modular grid & PBR surface rules (`docs/modular-grid-standard.md`, `docs/surface-dressing-standard.md`):** Kit pieces receive `m: Materials` (`m.grating`, `m.cleanSlate`, `m.boltPanel`, `m.steelBrushed`, `m.steelDark`, `m.concretePainted`, `m.hazardClean`) and must keep `>= 4 mm` separation between overlapping planes and suppress `HullBuilder` where custom perimeter walls own the shell.
3. **Rapier physics & shader pre-warm (`docs/physics.md`, `stop-midgame-shader-stalls` spec):** `PhysicsProps.release` applies impulses in **Newton-seconds (`N·s`)** (`impulse = mass * targetVelocity`), `loose: true` rigid bodies collide with `PhysicsWorld`'s mirrored static colliders (following `SolidRef.setEnabled(false)` automatically) without entering `CollisionWorld` or snagging player/NPC feet, and every creature/material drawn mid-game must exist in the scene graph during loading warm-up while preserving scene light counts.

## Goals / Non-Goals

**Goals:**
- Achieve 100% visual/material continuity between `main_stairwell` (cutscene), `S01` (playable stairwell), and Episode 1/2 rooms, with zero flashlight z-fighting or shader stalls.
- Deliver a continuous ~33 s, 8-deck horror climb where Giles leads ahead with unlimited stamina, upstream riser knockouts plunge the player's own flights into pure flashlight-only pitch black (plus tiny red fault LEDs), and Rapier physics drives visceral riser shatters, loose prop scatters, and the 4-tier domino stair collapse (`8B -> 7B -> 6B -> 5B`).
- Keep `S01` changes isolated from sibling Conservatory dome work (`ep03-conservatory-overhaul`).

**Non-Goals:**
- Rebuilding `C01_conservatory`, `B01_skybridge`, or `H01_relay_gallery` (owned by `ep03-conservatory-overhaul` and downstream specs).
- Ragdoll physics for the falling Stalker (`docs/physics.md` explicitly excludes ragdolls; the Stalker uses its `CreatureRig` / `SequencePlayer` flail poses while falling into darkness).

## Decisions

### D1: Anti-Z-Fighting Shell & Photoscanned PBR Tower Rebuild
- **Decision:**
  - Set `"hull": false` in `S01.json` so `HullBuilder` never generates exterior `hullPlate` / `boltPanel` slabs coplanar with `S01`'s perimeter walls at `±6.000`.
  - Remove the duplicate `PlaneGeometry` floor (`y = 0.000`) and ceiling (`y = 36.000`) when `buildStairwellTower` runs inside a playable `RoomLayout` (or let `stairwell_tower` own all 4 walls while `S01.json` omits conflicting floor/ceiling overlaps), cut a clean `4.0 m x 3.2 m` doorway opening for `D_S01_S02` on Deck 9 North so the `pressure_slide` frame never intersects tower wall geometry, and offset landing grates `+0.006 m` proud of perimeter steel support beams and step nosings `+0.005 m` proud of treads.
  - Pass `m?: Materials` into `buildStairwellTower` (`stairwell.ts` forwards `generate(_params, _rng, m)`): use `m.grating` (real PBR normal + ORM + alphaTest) on all treads and landings, `m.cleanSlate` / `m.boltPanel` / `m.steelBrushed` 3-band walls with world-scale metre UVs, `m.steelDark` I-beams/columns, `m.hazardClean` safety trim, and `#0b141a` + `THALASSA_CYAN` (`#2fd3ff`) station signage (`docs/surface-dressing-standard.md`). When `m` is omitted in standalone unit tests, fall back to lightweight standard materials.
  - Mount Deck 1's **Armored Concourse Bulkhead Door** (`x = -5.88, z = -1.6`), **sweeping red beacon**, and **CCTV surveillance terminal (`INTEGRITY 80% -> BREACH`)** directly in the shared tower/room so the cutscene-to-play transition is 1-to-1, and dress 3 vertical zones (`Decks 1–3` sub-hull + hung `LIFT 01` hoist cables; `Decks 4–6` coolant/power risers + loose props; `Decks 7–9` upper-dome feeder pipes + corroded `8B` gussets).
- **Alternatives considered:** Keeping procedural `<canvas>` textures and tweaking hex colors. Rejected because flat normals and constant roughness look alien under the player's normal-mapped flashlight beam.

### D2: Single-Okafor Cast Discipline & Scripted Lead-Runner Giles
- **Decision:**
  - In `src/app/session.ts`, hide `squad.mate('medic').body.group` (keeping his weapon light dark in the scene graph per `render-lighting` spec so light counts never change!) whenever the active act's `body === 'okafor'` (`level.source.id === 'stairwell'`).
  - Align `playerStart` on Deck 1 (`pos: [-0.85, 0, -0.45], yaw: 52`) facing the West bulkhead / Giles / `LIFT 01` and set HUD objective `"Main Stairwell: Climb to the Conservatory"` immediately on start.
  - Drive `squad.mate('engineer')` (Giles) along `stairwellTowerWaypoints()` via a dedicated scripted sprint path during `S01` (`speed = 5.4 m/s`, unlimited stamina, chest/weapon flashlight enabled and sweeping ahead, grate footsteps audible above Okafor), softly rubber-banded to stay `[+3.5 m .. +6.5 m]` vertically ahead of Okafor (`~1–1.5` decks) and waiting inside the open `D_S01_S02` doorway at Deck 9 (`y = 32 m`) cheering Okafor across.
- **Alternatives considered:** Relying on default `Squad` follow AI. Rejected because `Squad` trails behind the player's breadcrumb history, putting Giles underneath Okafor right in the Stalker's jaws.

### D3: Continuous 8-Deck Climb & Upstream Riser-Box Pitch-Black Cascade
- **Decision:**
  - Remove `mid_climb_skip` (`T_stair_deck2_reached` teleport). Instead, 3.5 s into play (or as Okafor steps onto Flight 1B / Deck 2), Deck 1's armored concourse door buckles open with `concourseMetalTear` and the Stalker bursts into Deck 1 under a rising chase score cue.
  - Lower per-deck sconce intensities in `S01.json` from `135–195` (`440/deck`) to grounded, baffled down-and-across pools (`intensity: 28–42`, `range: 8.2 m`, `ambient: "dark"` / near-zero hemisphere fill) so unlit decks are **100% pitch black** requiring the player's flashlight.
  - Relocate separable **Riser Trunk Boxes** onto the **inner shaft column (`x = +1.05`)** at `Deck 1`, `Deck 3`, `Deck 5`, and `Deck 7`, directly overhanging the `7 m x 9 m` open abyss, and wire each riser to feed the **upstream decks above it**:
    - Breach & `Deck 1` Trunk Smash -> kills **Decks 1, 2, and 3** immediately (lights snap out right over Okafor on Deck 2!).
    - `Deck 3` Riser Smash -> kills **Decks 4 and 5** (plunging Okafor's active climb into pitch black!).
    - `Deck 5` Riser Smash -> kills **Decks 6 and 7**.
    - `Deck 7` Riser Smash -> kills **Deck 8**.
  - Once a riser is smashed, its overhead sconces drop to `0` (`0.45 s` arc stutter, or monotonic smooth ramp `<= 3 Hz` under `reducedFlashing`) and only a **tiny non-illuminating red fault LED** (`emissive: 0xff1e14`, zero `PointLight`/`SpotLight`) stays visible on the scorched backing box down in the dark shaft.
- **Alternatives considered:** Keeping single-deck (`killDeck(d)`) knockouts. Rejected because upper decks remain lit overhead, spoiling flashlight tension for the entire climb.

### D4: Rapier Physics for Riser Boxes, Loose Landing Props & 4-Tier Domino Collapse
- **Decision:** Use Thalassa's Rapier layer (`PhysicsProps`, `LatchedPhysicsHandle`, `BodyPusher`, `ImpactAudio`) across four physical elements, keeping total loose dynamic bodies inside the ~12–16 active-body budget (`docs/physics.md` `< 1.5 ms` step time):
  1. **Inner-Column Riser Parts (`b.latchedProp`, `sound: "metal"`, `loose: true`):** Each of the 4 trunk risers (`D1, D3, D5, D7`) has 3 separable parts (`door` `8 kg`, `housing` `10 kg`, `coil` `3.5 kg`). On smash, `handle.release(impulse, spin)` applies **mass-scaled `N·s` impulses** (`mass * [-5.2, +1.8, ±1.3]`, i.e., `-42 to -52 N·s` into `-X` toward the `7 m x 9 m` shaft) plus spin (`4–7 rad/s`), hurling steel parts cleanly over the inner column into free-fall where they ricochet off mirrored shaft beams and crash onto Deck 1 with `ImpactAudio`.
  2. **Loose Landing Maintenance Props (`S01.json` `"dynamic": { "mass": 2..8, "loose": true }`, `sound: "metal"`):** Place 8 loose industrial props (toolboxes, cable spools, work cages, canisters) beside hairpin turns on Decks 1, 3, 5, and 6. The Stalker's kinematic `BodyPusher` (`0.42 m` radius, `1.85 m` height) and claw-swing `physics.knock(..., 'swing')` punt them over the inner edge during the chase.
  3. **4-Tier Domino Stair Collapse (`Flights 8B -> 7B -> 6B -> 5B`):** Build `Flight 8B` (`y = 30..32`), `Flight 7B` (`y = 26..28`), `Flight 6B` (`y = 22..24`), and `Flight 5B` (`y = 18..20`) as dedicated hinged/latched steel assemblies (`mass: 55 kg`, `sound: "metal"`, `loose: true`) with toggleable `SolidRef` step colliders (`flightBDeck: 8 | 7 | 6 | 5`). When `8B` shears on Deck 9:
     - Disable `8B`'s `SolidRef`s (`PhysicsWorld` drops their static mirror next step), fire a bright spark shower at `(4.8, 31.6, -2.8)`, and release `8B` into Rapier with nose-down pitch spin + downward impulse.
     - As falling `8B` reaches `y = 28.2 m` (`~0.45 s`), trigger `7B` shear (disable `7B` solids + spark burst + Rapier release + metallic crash); at `y = 24.2 m` (`~0.85 s`), shear `6B` (spark flash + Rapier release); at `y = 20.2 m` (`~1.20 s`), shear `5B` (dimming ember spark + Rapier release). All 4 spans tumble into the pitch-black lower shaft (`y < 15 m`) and boom onto Deck 1 (`~2.3 s`).
  4. **`?physics=off` & Checkpoint Restore Parity:** When `handle.release(...)` returns `false`, deterministic ballistic/hinge tracks drive both riser parts and `8B..5B` along matching trajectories and spark timings; `instant: true` places parts at rest on Deck 1 and hides/parks collapsed `8B..5B` with their `SolidRef`s disabled.
- **Alternatives considered:** Purely scripted `Group.position.y` drop on `8B` alone. Rejected because `8B` visibly ghosts through `7B`–`5B` below it and lacks physical wall/beam ricochets.

### D5: Pre-Warmed `HybridGait` Stalker, Voice-Bark Surge & Lethal Catch
- **Decision:**
  - Load and attach `Stalker` (`rusher.glb`) during level build/session warm-up (parked hidden off-view until breach, or revealed in `SetPieceInstance` pre-warm hook matching `freightStorage.ts`) so `compileForPlay` compiles both its `MeshStandardMaterial` and shadow `MeshDepthMaterial` during the loading screen (`0` mid-play `[shaders]` warnings).
  - Build stair-accurate waypoints matching the true tread run (`Z = -3.2 <-> +1.6` for sloped flights, flat `Y` across `Z = +1.6..+3.1` and `Z = -3.2..-4.6` landings) and drive `stalker.gait` (`HybridGait` in `charge` / `bound` mode + `stalker.update(dt)`) with smooth yaw slerp around hairpin turns and `acts.play('shoulder_charge')` / claw flail when striking each inner-column riser box.
  - **Voice-bark hearing surge:** Subscribing to `stairwell:bark` (when Giles or Okafor yells) triggers an immediate `stalkerAlertShriek` + `1.8 s` `+28%` chase speed boost, teaching the player before the Conservatory that sound draws the blind hunter.
  - **Lethal catch (zero softlock):** Remove `|| stalkerWpIdx >= waypoints.length - 1` from collapse conditions (`Flight 8B` NEVER collapses unless `deck9Reached` is true!). If the Stalker closes within `1.85 m` 3D distance (and `|dy| < 1.6 m`) of Okafor during `state === 'chase'`, enter `state === 'caught'`: lock player controls, whip camera toward the lunging Stalker (`stalkerCatchRoar` + hit flinch), and present the Episode 3 `BIOMONITOR FLATLINE / SIGNAL LOST` death overlay (`Restart from Checkpoint` cleanly restores Deck 1 breach start).

### D6: Framed Deck 9 Collapse & Checkpoint Continuity
- **Decision:**
  - When Okafor enters `T_stair_deck9_reached` (`y = 32 m`), open `D_S01_S02` (held by Giles at `[4.0, 32.0, -6.4]`), snap the Stalker up to `Flight 7B/8A` (`y = 28.5 m`) if further back so there is zero awkward wait, and push a `3.0 s` camera framing (`move: 'locked'`, `look` gently aimed toward `[4.6, 28.5, -0.8]` with Okafor's flashlight forced on + Giles's beam angled down the outer stack) so the player clearly sees the Stalker lunge onto `8B` and cascade through `8B -> 7B -> 6B -> 5B` in sparks before disappearing into pitch darkness.
  - Release player control, complete the stairwell objective, save `cp_stairwell_top`, and wire `game:restarted` / checkpoint restore to emit `stairwell:restore` from saved checkpoint id (`cp_stairwell_start` -> fresh start; `cp_stairwell_top` or later -> `collapsed` with Decks 1–8 off and `8B..5B` collapsed).

### D7: Second playtest: the bulkhead countdown, the sound of the climb, a visible Stalker, and a chase cue
The first playtest of the built climb (2026-12-09) found silent footsteps, invisible Flights 5B-8B, a breach with no weight
and a Stalker lost in the dark. Decided with the user the same day:
- **Bugs.** The stairwell's sample plan read `S01`'s concrete floor and never loaded the recorded plate steps of the
  tower's metal landings (only the treads' synthesized grate steps could sound), and left the Stalker's own steps out of
  the stairwell bank, so they were dropped as "not loaded". The plan counts the `stairwell_tower` kit as grate and metal
  floor, and every sound the chase plays is in the bank. The kit
  marks every tower object dynamic before it lifts the collapsible flights and riser parts out for physics, and
  `PieceBuilder.latchedProp` re-adds only unmarked objects, so they were never put back: `latchedProp` adds any object
  without a parent.
- **The countdown replaces D3's 3.5 s hold.** The bulkhead starts at 80% and each hit takes 20%: 60, 40, 20, then the
  breach at 0, one every 3 s, room for each PA reading (the breach 12 s after the player reaches Deck 1; reaching Deck 2 still breaks it at
  once). A hit is a deep bass boom at the door, dust and chunks crumbling down the wall around it (`fx:debris`, no
  embers, cosmetic), a small camera rumble (none with reduced motion), and the terminal's new reading. The breach is the
  biggest boom, the metal tear and the roar, a harder rumble and a burst of debris.
- **The alarm.** From the start of the hold two red lights on Deck 1 run the `alarm` pattern (a slow swell under reduced
  flashing), an alarm loop sounds from Deck 1, and the station PA reads each hit (`chase_pa_60`, `_40`, `_20`) and
  the breach (`chase_pa_breach`), short lines in the PA's cast voice (`docs/voice-casting-standard.md`). The opening
  scene's own 80% line stands for the first reading. The alarm and its lights die with Deck 1's circuit when the Stalker
  smashes the Deck 1 riser.
- **New sounds** are generated (`docs/audio-assets.md`): the bulkhead hit (three variants), the breach boom, the debris
  crumble (two variants) and the alarm loop, registered in their own area file, `src/audio/sounds/stairwell.ts`.
- **The Stalker carries a dim light.** A short-range, shadowless point light rides with it, as if it caught spill from
  the shaft, so it reads as a shape below the player while the decks it climbs are dark. It is in the scene from load,
  dark while the Stalker is parked, so the light count never changes. The dead decks stay dark (D3).
- **Music.** No music in the hold: the alarm, the PA and the hits carry it. A driving chase cue starts at its head on the
  breach, rides louder as the Stalker closes, and cuts dead when Flight 8B shears; a low drone holds Deck 9 for the
  aftermath and fades. Both are new Episode 3 tracks. A loop started with an `offset` starts there, not at a random
  point.

### D8: Third playtest: weight under its steps, a cue that is heard, yelled barks, and the other session's findings
The second round's play (2026-12-09) and the Conservatory session's final check. Decided with the user the same day:
- **Its steps thump.** Each of the Stalker's footfalls is the grate's rattle over Freight Storage's bound concrete thump,
  a little lower, so its weight carries up the shaft. Steps are heard clean, with no shaft echo copies (as in Freight
  Storage, where copies smeared each thud).
- **The cue was 20 dB too quiet.** The music bus sits at 0.3 and the adaptive scores play at level 4.5-5 over it; the
  chase cue was set at 0.32-0.62 and was lost under the booms, roars and alarm. It rides 2.6-3.8, the drone 2.2.
- **The chase barks are yelled.** The five Giles and Okafor barks were one batch read as scared and light. Each is
  retaken one line a request on their cast model (`gemini-2.5-flash-preview-tts`, never changed for a character),
  directed as full-voice yelling up and down the shaft, three takes each, the loudest clean take shipped and the rest
  kept for the user to choose from.
- **Every deck lamp may fill.** The deck lamps are coned wall lamps, and a coned slot that holds no shadow spot takes no
  fill light unless it is marked `fill`: on Low (no shadow spots) the decks, and the fall's spark-tinted Deck 8 lamps,
  lit nothing. They are marked `fill`, like the dome's sun.
- **A jump never strands Giles.** A debug jump to a later place runs the level a moment with the player at the foot,
  which began the hold: Giles's lead run and the alarm. A hold whose player is two decks up without a breach (only a
  jump does that) ends: Giles is let go, the alarm stops and the door is whole again. A breach always sends him.
- The climb's objective spells the dome's map name, "The Conservatory".

## Risks / Trade-offs

- **[Risk] 4 collapsing Rapier flight bodies (`8B..5B`) + 12 riser parts + 8 loose props could spike Rapier step time if all stay awake simultaneously.** -> Mitigation: Earlier riser parts (`D1, D3, D5`) fall to Deck 1 and sleep seconds before Deck 9 is reached; `8B..5B` use single simplified box colliders (`2.1 m x 0.16 m x 4.8 m`, `loose: true`), keeping simultaneous active bodies under 10 and well inside the `1.5 ms` step budget.
- **[Risk] Forced camera framing at Deck 9 could violate `reducedMotion`.** -> Mitigation: Under `reducedMotion`, snap or hold a single steady framing without camera shake or sweep while keeping the spark-lit collapse visible.
- **[Risk] Sibling `ep03-conservatory-overhaul` also mentions Deck 9 collapse framing and `LIFT 01` top doors.** -> Mitigation: Keep all `S01` collapse logic cleanly encapsulated in `stairwellChase.ts` + `stairwellTower.ts` behind stable event names (`stairwell:collapse_8b`, `cp_stairwell_top`) and leave `C01_conservatory` untouched.

### D9: Fourth playtest: the boxes it hunts are seen and heard

The Stalker turned aside to boxes the player could barely see, so nothing said why. Each riser box is now built 1.25x larger (`RISER_BOX_SCALE`, its breakaway parts keeping that size when lifted out) with a caged amber lens on a bracket above it, and has its own short amber light slot (`stair_breaker_d1`..`_d7` in `S01.json`, 5 m, no shadow, off on backup) driving the lens. One box faults at a time: the Deck 1 box from the breach; smashed, its power reroutes and the next box up faults, the one the Stalker goes for next (`stairwell:breaker`). The faulting box runs the `alarm` pattern and a positional fault loop (`stairwellBreakerFault`, a generated buzzer over arcing; nothing credited); the Stalker shrieks as it lunges. A reset, a restore past the boxes, the hold being abandoned and Flight 8B shearing all put the fault out. Amber was picked so the boxes read apart from Deck 1's red alarm.

### D10: Fifth playtest: a door that is heard going, and the top of the climb tidied

The breach fires as the player reaches Deck 2, several metres above the bulkhead, and only the Stalker's sounds carried that far: the boom and tear (engine default reference distance, 1.2 m) were all but gone. The breach's sounds now carry (`BREACH_REF_DISTANCE`, 6 m) with the shaft echo, and the leaf no longer just buckles: it is torn off (`stairwellDoorRip`), thrown across Deck 1 in a low arc for 0.42 s, strikes Flight 1A's side with sparks and `stairwellDoorSlam` there, and topples back flat by 1.1 s (`DOOR_FLIGHT_S`, `DOOR_SETTLE_S`, `DOOR_IMPACT`). It is animated, not simulated, so physics off plays the same; a restore lays it at rest, a reset stands it back in its frame. Both sounds are generated; nothing is credited.

At the top: Deck 9's south edge over where a Flight 9A would start was open to the shaft, so it is railed from the bridge to the centre rail by Flight 8B's head (`TOP_RAIL_TO_X`, collider `stairwell:d9_main_rail_s`). The root cluster left on Deck 9 by the first build is gone. The vestibule's console stood on a wall rib that ran through its monitor; it moves 1 m south, clear of it. The pressure lock dressing (shared with the Skybridge airlock) read as large lit discs hanging in front of the door and a flare at its foot: its condensation is now a dull, rough film of sub-centimetre beads at half strength (`condensation` param, default 0.5), and its warm light follows a bare marker at waist height 0.8 m out (no glowing fixture plate, no hot spot off the floor), the vestibule's at half its old intensity. The warm hint of the dome stays.
