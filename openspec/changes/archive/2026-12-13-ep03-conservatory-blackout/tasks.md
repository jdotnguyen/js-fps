# Tasks

Follow the design decisions by number. The dome's browser checks use `?level=stairwell&debug&slot=scratch&jump=<name>` on a
private copy (`npm run playtest:serve`, stopped when done).

## 1. Steps, objectives and checkpoints (Sonnet, high)

- [x] 1.1 Add `conservatory/steps.ts` (D1) with the order `lights`, `tank`, `breaker`, what each allows, and the too-early breaker. Verify: unit tests cover the order, each out-of-order action, and the early throw
- [x] 1.2 Drive the encounter's `stealth` from it: send `conservatory:step` on entry and on restore, and remove the mist and pressurization events, states and controls. Verify: `npm run typecheck`, and `conservatoryEncounter` tests updated and passing
- [x] 1.3 Add the three checkpoints, the two jumps and the `step` in the restore payload (D14). Verify: `stairwellCheckpoints` tests cover every checkpoint's step, the valve being shut at `cp_conservatory_tank`, and the Stalker at least 12 m away
- [x] 1.4 Find why `conservatory_stealth` leaves Giles in `idle_pistol`, and fix the cause (D9). Verify: after each stealth jump and after a death, he is crouched in shadow mode (browser, all four jumps), with a regression test if the cause is an ordering rule
- [x] 1.5 Add the four required and two optional objectives with targets, highlights and hints (D10). Verify: a data test that every target, highlight, event and hint line exists, and in the browser each marker sits on its machine

## 2. The dome in the dark (Opus, high)

- [x] 2.1 Add `setAmbient` to the set-piece level and the `conservatory_dark` preset (D2). Verify: a unit test that clearing it or resetting the level restores the room's own preset
- [x] 2.2 Add `cons_spot_north` and `cons_spot_south`, and the lights-out and lights-on sequences, with `reducedFlashing`. Verify: the real light count stays constant (unit test), and the blackout looks right in `conservatory_stealth` on High, Medium and Low
- [x] 2.3 Give the Stalker its dim light. Verify: in `conservatory_dark` it can be followed at 25 m with the flashlight off on High and Low, with shots saved for the report
- [x] 2.4 Turn the console into one button, add the tank's valve, red lamp and HIGH PRESSURE sign, and build the breaker on its pad behind cover (D3). Verify: a test that the breaker is 10-16 m from the tank and reachable, and the tank is in view from it in `conservatory_tank`
- [x] 2.5 Keep the forest off the new pad and re-run the planting checks. Verify: the dome's tree clearance and nav tests pass
- [x] 2.6 Give the dome a palette with clean door surrounds, panels and metal, split on both doors (D13). Verify: both doors from both sides in `conservatory_clear`

## 3. The Stalker (Opus, high)

- [x] 3.1 Move the patrol, the alert and the walk-past onto `HybridGait` (D4). Verify: in `conservatory_lift` and `conservatory_stealth` it steps, stops and turns, and its planted-foot skid is under 10% of the distance walked (98% before)
- [ ] 3.2 Route its footfalls, breathing, growls and roars through `stalkerAudio.ts`. Verify: with eyes shut, its position can be followed in `conservatory_dark`
- [x] 3.3 Author one loop per step with listening stops, and drop the old patrol anchors (D5, with a 7 m gap and a pressure stop since 10.1). Verify: level tests for the 10 m gap, the crossing of the centre path and a walkable route between every two points
- [x] 3.4 Add the warning, charge and search, and `stalkerHearing` in the difficulty table (D6, with warnings by difficulty since 10.2). Verify: unit tests that one noise never charges, a second does, it never catches while warning, and hearing orders Story < Standard < Survival
- [x] 3.5 Add the lure and the attack on the tank, with the 8 s head start and the tank pad as the only danger (D6 and D8, with hearing at the tank since 10.5). Verify: unit tests for the head start from the nearest loop point and for ignoring noise, and the attack in `conservatory_tank`
- [x] 3.6 Add the electrical box and the irrigation valve (D7). Verify: unit tests for the slowdown, the 20 s cover and the reset on restart, and both used once in `conservatory_dark`

## 4. Giles (Opus, high)

- [x] 4.1 Bake a crouched walk from `77_29`, following `docs/mocap-sources.md`, and use it while he moves in shadow mode (D9). Verify: in the cast motion sandbox and in `conservatory_stealth`, his planted-foot skid is under 15% (48% before) and his knees stay off the floor
- [x] 4.2 Replace the distance planner with one hiding place and one fallback per step. Verify: unit tests that he moves only on a step change or with the Stalker within 6 m, and a full step watched in the browser

## 5. The kill (Sonnet, high)

- [x] 5.1 Stage the throw: clunk, arcs along the pipe, blast, the Stalker burning, door unlocked (D8; the lights stay off since 9.3). Verify: `conservatory_tank` played through on High and Low, and with `reducedFlashing` on
- [x] 5.2 Check the aftermath and everything after it: `conservatory_clear`, the airlock checkpoint, and the optional objectives closing. Verify: the browser, and the checkpoint tests

## 6. Voice, sound and music (Sonnet, high)

- [x] 6.1 Write all new and changed lines (D10) and check them against `docs/voice-casting-standard.md`. Verify: no line in Episode 3 mentions the mist, the sprinklers or pressurizing the bulkhead
- [x] 6.2 Record them and wire them in. Verify: the VO catalogue test passes for these lines, and each is heard in its place, whispers from where Giles is
- [ ] 6.3 Make the two music loops and wire them (D12). Verify: `conservatoryWiring` tests that death, reset and clearing leave no loop running and a restart plays one of each, then by ear in `conservatory_stealth`
- [x] 6.4 Add the sounds of the lights dying, the valve, the electrical box, the pipe burst and the breaker by `docs/audio-assets.md`, and remove the mister sounds nothing else uses. Verify: the audio asset tests, and `CREDITS.md` with the episode's credits

## 7. The marker setting (Sonnet, medium)

- [x] 7.1 Add `objectiveMarkers` to the settings, the menu and `guidance.ts` (D11). Verify: unit tests for the default with old saved settings and for hiding markers and arrows only, and by toggling it mid-game in Episode 1

## 8. The whole section (Opus, medium)

- [x] 8.1 Play from `conservatory` to the airlock following only the marker, then again on Story and on Survival, and once using both optional machines. Verify: no deaths on Story when walking normally, no point where the next task is unclear, and notes in `playtest-notes.md`
- [x] 8.2 Check memory and frame rate in the dark dome and at the blast against the dome before this change. Verify: numbers in `playtest-notes.md`, no drop beyond noise
- [x] 8.3 Update `docs/episode-roadmap.md` (the fully lit decision, the mist and the machinery) and `docs/PLAYTEST.md` (the jumps), staging only this change's hunks. Verify: no text says the dome stays lit or has mist
- [x] 8.4 Run `npm run typecheck`, `npm test` and `npm run build`. Verify: nothing fails that did not fail before the change

## 9. After the first playtest (Opus, high)

- [x] 9.1 Give the dome real shadows and depth on every tier (D15). Verify: screenshots on High, Medium and Low, lit and dark; 60 fps held; a test that a bench-high caster shadows the floor
- [x] 9.2 Leave the burned Stalker's body until the player has left the dome (D16). Verify: the fall and the body in play; a test for staying, leaving and restarting
- [x] 9.3 Keep the dome dark after the blast, lit by the burning tank (D17). Verify: the blast and the way out on High, Medium and Low, and with `reducedFlashing` on; no frame dropped in the blast; the dome still dark from `conservatory_clear` and `skybridge`, and lit from `conservatory_stealth`
- [x] 9.4 Lay the burned Stalker face down with both arms stretched ahead (D16, `dead_prone`). Verify: the pose in the creature sandbox; the fall and the body in play from `conservatory_tank` and `conservatory_clear`, resting on the floor the same way in both; every Stalker pose inside its joint limits (test)
- [x] 9.5 Let the burned Stalker fall as a Rapier ragdoll, face down with its arms ahead, and lie in a recorded fall's rest without one (D18; `ragdoll` on by default, revision 1 saves migrated). Verify: the fall from `conservatory_tank` on High and Low, flat on the floor; `?physics=off` and `conservatory_clear` lying the recorded way; tests that it comes to rest on a floor, frees every body, survives a world reset, and that a restore lays down the recorded pose

## 10. The adaptive hunt (Opus, high)

- [x] 10.1 Bring each loop to 7 m from its machine, with one pass within 10 m along the way to it in the `lights` and `tank` steps and a listen of 2 s at most there (D5). Verify: level tests for the 7 m gap along the walked route, the pass, the short listen, two listening stops and the centre crossing
- [x] 10.2 Hold warnings against the player by difficulty, give a short turn and a charge when none is left, and limit how long a charge follows fresh noises (D6). Verify: unit tests for Story's second warning, a warning forgiven after its time, no catch during the turn, and a player breaking away from a charge
- [x] 10.3 Remember where it heard the player, come nearer at a place heard before, and go back once per place for a second look (D6). Verify: unit tests that a player frozen on the spot is never caught on a look or a second look, that a place is looked at once, and that a restart forgets everything
- [x] 10.4 Draw it to the console when the grow lights are cut (D6). Verify: a unit test that it comes near the console no sooner than 6 s, never touches a player standing there, and goes back to its loop
- [x] 10.5 Let it hear at the tank at a shorter radius, lift its head at one noise, charge at a second and walk back deaf (D6, D8). Verify: unit tests for the alert, the pad rule while alert, the charge, the breaker tripping while it is away, and its return to the tank
- [x] 10.6 Make a crouched step on soil heard close by on every difficulty (D6). Verify: hearing tests that no gait on soil is silent and a crouch there carries no more than 2 m on Standard
- [ ] 10.7 Play the stealth from `conservatory_stealth`, `conservatory_dark` and `conservatory_tank` on Story, Standard and Survival. Verify: notes in `playtest-notes.md` on the pressure stops, the second looks, the warnings and the slips at the tank

## Workflow follow-up

- Archive `ep03-conservatory-overhaul` first: this change edits and removes requirements that it adds.
- Then archive this change and check that the main `conservatory` spec no longer mentions mist.
