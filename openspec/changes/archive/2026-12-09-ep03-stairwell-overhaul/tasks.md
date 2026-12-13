# Tasks: Episode 3 Main Stairwell Overhaul

## 1. Anti-Z-Fighting PBR Tower & Cutscene Prop Parity

- [x] 1.1 Update `src/world/stairwellTower.ts` and `src/world/kit/stairwell.ts` to accept Thalassa's `Materials` (`m.grating`, `m.cleanSlate`, `m.boltPanel`, `m.steelBrushed`, `m.steelDark`, `m.concretePainted`, `m.hazardClean`, `#2fd3ff` signage), baffle wall sconces, enforce `>= 4 mm` surface separation across grates/beams/nosings/doorway `D_S01_S02`, and verify in `/?level=stairwell&debug&slot=scratch&nosplash` and `sandbox/main-stairwell.html` with the flashlight sweeping walls and Deck 1 floor with zero z-fighting or flicker
- [x] 1.2 Add Deck 1's Armored Concourse Bulkhead Door, overhead red warning beacon, and CCTV integrity terminal plus 3-zone vertical shaft dressing (`Decks 1–3` sub-hull and hung `LIFT 01` cables, `Decks 4–6` risers, `Decks 7–9` upper-dome feeder pipes and corroded `Flight 8B` gussets) and update `S01.json` (`"hull": false`, no duplicate floor/ceiling, `door_sign` at `D_S01_S02`), verifying visual continuity from `main_stairwell` into `/?level=stairwell&debug&slot=scratch&nosplash`
- [x] 1.3 Update `src/world/stairwellTower.test.ts` to guard collision step-height (`<= 0.35 m`), headroom (`>= 2.0 m`), non-overlapping Deck 9 doorway clearance, and disposal (`npm test -- src/world/stairwellTower.test.ts`)

## 2. Single-Okafor Cast, Spawn Alignment & Scripted Lead-Runner Giles

- [x] 2.1 Suppress the duplicate `medic` AI squadmate body in `src/app/session.ts` when playing as Okafor (`stairwell`) while preserving scene light count, align Deck 1 `playerStart` yaw and initial HUD objective in `level.json` / `stairwellWiring.ts`, and verify in `/?level=stairwell&debug&slot=scratch&nosplash` that zero AI Okafor clone appears and zero `[shaders]` warnings log
- [x] 2.2 Implement Giles's scripted unlimited-stamina lead climb (`~1–1.5` decks ahead of Okafor with active flashlight sweeping upper grates and holding `D_S01_S02` at Deck 9), verifying in `/?level=stairwell&debug&slot=scratch&nosplash` that Giles stays ahead of Okafor and is never overtaken by the Stalker

## 3. Rapier Inner-Column Risers, Loose Props & Upstream Pitch-Black Blackouts

- [x] 3.1 Relocate separable trunk riser boxes (`D1, D3, D5, D7`) onto the inner shaft column (`x = +1.05`) in `stairwellTower.ts` / `kit/stairwell.ts` with mass-scaled Rapier `LatchedPhysicsHandle.release` impulses (`N·s` into the `7 m x 9 m` shaft, `loose: true`, `sound: "metal"`), tiny non-illuminating red fault LEDs on dead boxes, and deterministic `?physics=off` trajectories, plus loose landing maintenance props in `S01.json`, verifying in `/?level=stairwell&debug&slot=scratch&nosplash` and `/?level=stairwell&debug&slot=scratch&nosplash&physics=off`
- [x] 3.2 Re-tune `S01.json` sconce intensities/falloff and wire upstream circuit knockouts in `src/world/setpieces/stairwellChase.ts` (`D1` breach -> `Decks 1–3` off; `D3` -> `Decks 4–5` off; `D5` -> `Decks 6–7` off; `D7` -> `Deck 8` off; smooth `<= 3 Hz` ramp under `reducedFlashing`), verifying in `/?level=stairwell&debug&slot=scratch&nosplash` that upstream blackouts plunge Okafor's active flights into pure flashlight-only pitch black and unit-testing circuit mapping and `reducedFlashing` rate bounds in `src/world/setpieces/stairwellChase.test.ts`

## 4. Pre-Warmed `HybridGait` Stalker, Voice-Bark Surge & Lethal Catch

- [x] 4.1 Pre-warm `rusher.glb` during level/session loading so breaching logs zero `[shaders] compiled during play` warnings, and drive the Stalker along true stair-slope waypoints (`z = -3.2 <-> +1.6`) via `HybridGait` limb IK and `shoulderCharge`/`flail` strikes at each inner-column riser, verifying motion and zero shader warnings in `/?level=stairwell&debug&slot=scratch&nosplash`
- [x] 4.2 Wire blind-hunter hearing surges (`stalkerAlertShriek` + temporary speed boost on `stairwell:bark`) and a lethal first-person Stalker catch + Episode 3 death/checkpoint-restart screen when Okafor stalls (removing early `Flight 8B` auto-collapse), verifying catch/restart in `/?level=stairwell&debug&slot=scratch&nosplash` and testing no-early-collapse / catch state transitions in `src/world/setpieces/stairwellChase.test.ts`

## 5. Framed 4-Tier Rapier Domino Collapse (`8B -> 7B -> 6B -> 5B`) & Final Verification

- [x] 5.1 Build collapsible Rapier `latchedProp` assemblies and toggleable `SolidRef` colliders for `Flights 8B, 7B, 6B, and 5B` in `stairwellTower.ts` / `kit/stairwell.ts` (`?physics=off` kinematic fallback included), and frame the Deck 9 cascade in `stairwellChase.ts` (`reducedMotion`-safe camera turn, sequential shear spark bursts, pitch-black swallow below `y = 15 m`, Deck 1 boom, `cp_stairwell_top` save/restore), verifying in `/?level=stairwell&debug&slot=scratch&nosplash` and testing collider disable/checkpoint restore parity in `src/world/setpieces/stairwellChase.test.ts`
- [x] 5.2 Run full integration verification (`npm run typecheck`, touched unit tests, High/Medium/Low + `?physics=off` + `reducedFlashing` browser pass in `/?level=stairwell&debug&slot=scratch&nosplash`, update `docs/PLAYTEST.md` stairwell section, and recapture `public/assets/episodes/ep03/card.webp` via `node scripts/capture-episode-art.mjs --only ep03`)

## 6. Second Playtest: Bulkhead Countdown, Audible Climb, Visible Stalker & Chase Cue (D7)

- [x] 6.1 Put the collapsible Flights 5B-8B and the riser boxes' breakaway parts back in the scene (`PieceBuilder.latchedProp` adds an object with no parent) and test that every latched object the stairwell kit makes is in its output
- [x] 6.2 Load the stairwell tower's footsteps (its grate treads are procedural, its plate landings recorded) and every sound the chase plays (`audioSamplePlan.ts`), with a test that the `S01` plan holds `footPlate` and each chase sound; verify the player's, Giles's and the Stalker's steps are heard on the stairs
- [x] 6.3 Generate the bulkhead hit, breach boom, debris crumble and alarm loop (`scripts/ambience-generate.ts`, `src/audio/sounds/stairwell.ts`), and the PA's `chase_pa_60`, `_40`, `_20` and `_breach` lines, per `docs/audio-assets.md` and `docs/voice-casting-standard.md`
- [x] 6.4 Rework the Deck 1 hold: 80% falling 20% a hit every 3 s to the breach, each hit a boom, crumbling debris and a rumble (none with reduced motion), the breach the biggest; red alarm lights, the alarm loop and the PA on Deck 1 until the Deck 1 riser goes; tests for the countdown, the early breach and reset
- [x] 6.5 Give the Stalker its dim shadowless light from load, dark while parked; verify it reads below the player on High, Medium and Low with no shader compiled in play
- [x] 6.6 Make and wire the chase cue (from its head on the breach, louder as the Stalker closes, cut when Flight 8B shears) and the Deck 9 drone; credit nothing generated, pass `npm run audio:audit`
- [x] 6.7 Browser pass of the whole climb, `stairwell_climb` and `stairwell_top`, with `?physics=off` and reduced flashing and motion; update `docs/PLAYTEST.md`

## 7. Third Playtest: Step Weight, Cue Level, Yelled Barks & Cross-Session Findings (D8)

- [x] 7.1 Layer Freight Storage's bound concrete thump under each of the Stalker's footfalls in the chase, steps without shaft echo
- [x] 7.2 Raise the chase cue to 2.6-3.8 and the drone to 2.2, and measure the music bus against the effects bus in the browser
- [x] 7.3 Retake the five chase barks as full-voice yelling, one line a request, three takes each (two, and three of `chase_giles_01`: the quota ran out); ship the strongest, keep the rest in `previews/vo-batches/ep03-stairwell-overhaul/barks/`, record them in `docs/voice-casting-standard.md`
- [x] 7.4 Mark the deck lamp slots `fill` so they light on Low, with a test that every coned stairwell lamp may fill
- [x] 7.5 End a hold the player has left two decks up without a breach (Giles let go, alarm off, door whole), a breach always sending Giles, with a test
- [x] 7.6 Spell the climb's objective "Main Stairwell: Climb to The Conservatory" (`placeNames.test.ts`)

## 8. Fourth Playtest: Visible Faulting Boxes (D9)

- [x] 8.1 Build the riser boxes 1.25x larger with a caged amber lens, each with its own amber light slot in `S01.json` driving the lens, and a test that the slots exist in the built level
- [x] 8.2 Fault one box at a time from the breach, the next one up on each smash (alarm pattern, a positional fault loop, a shriek on the lunge), none after a reset, a collapse or an abandoned hold; tests for the order and the loop's wiring

## 9. Fifth Playtest: The Door Heard Going and the Top Tidied (D10)

- [x] 9.1 Give the breach's sounds a 6 m reference distance, and tear the bulkhead's leaf off: generated rip and slam, the leaf thrown across Deck 1 to strike Flight 1A and topple flat (animated, so physics off matches), at rest on a restore, back in its frame on a reset; tests for the range and the leaf's resting place
- [x] 9.2 Rail Deck 9's open south edge to Flight 8B's head with a collider, remove the Deck 9 root cluster, and move the vestibule console off the wall rib; a test for the rail
- [x] 9.3 Make the pressure lock's condensation a fine dull film (`condensation` param) and its warm light a bare follow light at waist height, in the vestibule and the Skybridge airlock, keeping the warm glow under the dome door
- [x] 9.4 Count the countdown's four PA lines in `src/dialogue/library.test.ts`
