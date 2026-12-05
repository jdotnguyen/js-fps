# Tasks

Before starting, look at the uncommitted edits other agents have left in `freight_hall.json` and
`openspec/specs/freight-storage/spec.md` (`git diff`), and build on them rather than over them.

## 1. Routes fit the body (design D2)

- [x] 1.1 In `freightHunter.ts`, plan `approach()`, `knockPath()` and the search `canReach` with `STALKER_BODY_CFG.radius`. Add a `freightHunter.test.ts` case asserting that every planned segment stays at least 0.72 m from colliders, and confirm the existing rack-approach, chute and grille path tests still pass (`npm test -- src/world/setpieces/freight/freightHunter.test.ts`)

## 2. Freight hall layout (design D1, D8)

- [x] 2.1 Narrow the Mezzanine's north stair to 1.2 m in `freightMezzanine` (`STAIR_X1` 2.35 → 1.75, rails, stringers, posts and colliders following). Verify with a `freightStorage.test.ts` case that the gap from the stair's wall-side rail collider to the wall is at least 1.85 m and that the player can still walk up and down the stair
- [x] 2.2 Move `freight_cart`, `freight_throw_can_c` and the `freight_patrol` anchor in `freight_hall.json` off the centre aisle and out of `rack_b`'s south fall footprint. Update the tests that pin them, and add a test that the patrol point lies at least 1 m from every collider
- [x] 2.3 Browser check (`npm run playtest:serve`, `?slot=scratch&debug`): from the cabin window, the cart sits clear of the aisle, the canister can be picked up and thrown, and the Stalker prowls home ↔ patrol without stalling. Screenshot before and after

## 3. Heavy movement (design D3, D4)

- [x] 3.1 Add the `headroom` probe and crouch blend to `HybridGait` (speed capped at prowl, upright minimum only where headroom allows, scripted moves exempt), with gait tests: charging under a 1.94 m deck keeps every bone below it and slows, and open floor is unchanged (`npm test -- src/actors/creature/hybridGait.test.ts`)
- [x] 3.2 Supply `headroom` from the `ColliderQuery` in `FreightHunter`, cached while the root moves less than 0.25 m, with a `freightHunter.test.ts` case that the Stalker crouches under the Mezzanine deck and rises past it
- [x] 3.3 Lower the turn rates (prowl 2.2, charge 3.5, bound 4.5 rad/s) and widen corner look-ahead with speed ÷ turn rate. Add a test that a 180° turn while prowling takes at least 1.2 s while the head snap still lands within 0.2 s, and that a charge along the freight aisles reports no false impacts on corners
- [x] 3.4 Retime `frantic_sweep`, `freeze_coil` and `shoulder_charge` in `src/data/creatures/stalker/poses.json` (about ×1.6, tremble halved) and grow the hunter's `orient` timers to match. Add a test that the sweep takes at least 1.2 s and each arc at least 0.25 s, then run `stalker.test.ts` and `stalkerAttacker.test.ts`
- [x] 3.5 Review hunt and kill motion side by side in the cast motion sandbox (`docs/cast-motion-sandbox.md`), and note in design.md any kill that now looks out of step (for a follow-up, not this change)

## 4. Flail and Knockdown #2 (design D5, D6)

- [x] 4.1 Add the `rage_flail` sequence and `HybridGait.flail(point)` (planted feet, a blow on the first claw to reach the point, an `armSwing` cue with claw position per swing), with gait tests for planted feet within 2 cm, arcs of at least 0.25 s, and exactly one blow
- [x] 4.2 Add the `fall: 'north' | 'south'` param to `freight_rack` (pivot, rotation sign, fallen collider and spill impulses mirrored; south lies flat with about 4.8 m reach). Set `rack_b` to `south` and keep `rack_a` north. Add a kit test that the south fallen collider lies south of the rack and the rack's cargo leaves southward
- [x] 4.3 Add `style: 'flail'` to `FreightHunter.knock()`. Make `RACK_B_KNOCK` a flail from the north lane, move `STAIR_CRASH_AT` clear of the stair rail and adjust `STAIR_LUNGE_FROM`. Update `freightStorage.test.ts`: the rack falls on the flail's blow, stays up if the flail is late, and restores south from a checkpoint
- [x] 4.4 Browser check of the descent: lamp falls clear of the stair, the lunge lands on it without clipping the rail, the flail knocks `rack_b` south, and Josh's line plays. Record a short clip

## 5. Pushing loose objects (design D7)

- [x] 5.1 Generalise `PlayerPusher` into `BodyPusher` (radius, height; `PlayerPusher` kept), with `interaction.test.ts` cases for a creature-sized pusher shoving a prop without being slowed
- [x] 5.2 Give the freight Stalker a pusher while physical interaction is on (following its root and crouch height, removed on dispose and reset), and per flail swing call `PhysicsProps.knock` at the claw along the swing. Test: a charge through spilled cargo leaves no cargo inside its body and does not change its path, and with `?physics=off` the flail and knockdown play the same with nothing thrown
- [x] 5.3 Browser check with `?physics` and `?physics=off`: spilled `rack_a` cargo scatters when the Stalker runs through it, and the flail throws `rack_b`'s cargo along its swings

## 6. Sound (design D9)

- [x] 6.1 Rewrite the `stalker-step-prowl-concrete` and `stalker-step-bound-concrete` prompts (heavy fleshy, claw tick, no hoof) and the `stalker-arm-swing` prompts (dragon wing beat, high cut), add `stalker-alert-shriek-1..3`, and generate them with `npm run creatures:generate -- --id <id> --force` per `docs/audio-assets.md`. Listen to every take, regenerate any that miss the brief, and record them in `CREDITS.md` if the doc requires it
- [x] 6.2 Register `stalkerAlertShriek` in `src/audio/sounds/creatures.ts`, `stalkerAudio.ts` and the session preload list, and have the generate script write a loudness manifest (average and peak per file). Verify with `stalkerAudio.test.ts`
- [x] 6.3 Play every Stalker sound with `refDistance` 4.5 m, and play the alert shriek on a successful `hear()`, gated at 3 s in the hunter (throws: the shriek, then the roar 0.35 s later). Tests: the gate holds across a burst of footstep noises, and a throw plays both in order
- [x] 6.4 Add the loudness test: steps, shriek and swings no more than 9 dB below `stalkerDistractRoar` by the manifest (`npm test -- src/audio/stalkerAudio.test.ts`)
- [x] 6.5 Browser listen in the freight hunt at about 10 m: steps, shriek and swings are clearly heard over the hall's music and ambience

## 7. Integration

- [x] 7.1 Play the freight encounter from arrival to exit in `research_wing` (`docs/PLAYTEST.md`), checking both knockdowns, the lures, the chute, every checkpoint restore and the catch, then run `npm run typecheck` and `npm test`

## Workflow follow-up

- Sync the delta specs and archive the change once the playtest passes.
