# Beneath the garden

These captures show the retired prototype. For the current north exit and the legacy jump destinations, see the [later playtest](../2026-12-19-ep03-retire-rootworks/playtest-notes.md).

## Baseline

Private Episode 3 scratch build, Chromium, 1120 × 630, High, tutorial prompts off. The `rootworks` jump starts facing the lit root basin. Walking forward reaches the rim at z ≈ −39.46. The open lanes on either side and the distant creature on the left give away the encounter. The pump lane on the right aligns with the existing service gate.

![Original approach](playtest/before.jpg)

## First bay review

[First-person clip](playtest/first-bay.mp4) · [Pipe joint](playtest/spray.jpg) · [Open panel](playtest/hole.jpg) · [Reverse flashlight check](playtest/reverse.jpg)

Both takes used the normal crouch and forward movement from `rootworks`. The first was muted. From the D1 painting I kept the low view along a wet floor and a rim of light under dark steel. The first light washed out the central bars, so I moved it off axis and thinned the spray. The second take shows the loaded edge buckle before it tears free, leaving the bright opening in the forward view. The player walks under the hole and turns back using debug yaw for the reverse inspection. The hand belongs to the next bay. The recordings capture pictures only. Proceed with this framing, softening the rectangular pool of light on the floor.

`npm test -- ep03 src/world/kit/rootworks.test.ts src/world/setpieces/conservatoryEncounter.test.ts` passed 28 checks after retiring the old masking and repeatable contact tests.

## Garden to Signals

Private Episode 3 builds on ports 4180 and 4181, one headless Chromium tab at a time, scratch saves and pointer lock disabled. Movement, crouch and use were keyboard inputs. The harness set the viewing direction through the debug player and observed checkpoint, sound and state events. Most captures hide the HUD. The clips are silent. I checked sound dispatch and caption events in code and tests. I did not evaluate the final mix by ear.

[Equalise](playtest/lock.jpg) · [Overhead glass](playtest/sea.jpg) · [Giles at the bench](playtest/bench-talk.jpg) · [Shutter and radio](playtest/signal.jpg) · [Descent](playtest/stair.jpg)

Walked from `stairwell_top` through EQUALISE and down the lift ramp on High and Low. Follow the centre of the paving around the trees. On the first pass the tall planters looked like solid brown walls and Giles was lost against the dark gallery. The final pass uses planted trellises and a light panel behind Giles. His signal and the falling bars read together. The route back goes west to the clearing, south past the benches and east to the lit stair.

The continuous Low run had master volume at zero, subtitles and markers off, reduced motion and flashing on. From the return of control at the shutter to the breaker blast was roughly **58 seconds** of simulation on a known path including deliberate inspection stops. This is shorter than the two-minute first-pass estimate. I kept the direct route. No forced listening wait, jump, sprint or switch at the nursery. The valve was ready by the end of the return walk. Three knocks on the stairs preceded the reunion. The run reached `cp_skybridge_airlock` and then `cp_signals_entry` through the west door without a jump or reload.

## Crossing

[Careful crossing](playtest/crossing.mp4) · [Continuous crouch](playtest/fast.mp4) · [Rail and water](playtest/roots.jpg) · [Hand](playtest/fingers.jpg) · [Dented gate](playtest/dent.jpg)

From `conservatory_dark` the lower landing was reachable on foot. The first approach starts the pump rundown and falling grit. Crouching from `rootworks` through the pipe bay gives the two blows and the single clink in order. Pausing for the clink reveals only three fingertips. Continuing immediately can miss the hand. The camera stays free. The careful clip turns back to show the first escaping panel. That clip predates the final gate deformation and brightness pass.

From `rootworks_filter` on Story, Standard and Survival, waited on the pad, crouched across the trigger, gave the gate time to open and continued at normal crouch speed. All three reached `cp_conservatory_tank` before the last impact. On Story I also waited inside through the last blow, got one catch, clicked Restart from Checkpoint, and confirmed a standing restart at the recess with the gate shut. An early test showed too much bloom around the bright frame on High. The final version reduces that light.


## Oxygen

[Valve](playtest/valve.jpg) · [Frosted screen](playtest/screen-off.jpg) · [Ready lamp](playtest/lever-on.jpg) · [Blast](playtest/blast-on.jpg) · [Escape stairs](playtest/escape.jpg)

Repeated `conservatory_tank` with `&physics=off` and `&physics=on`. Used E at the valve and the breaker. The impact came once. From behind the shield the amber lamp and one blurred mass were visible together. The flash left the screen empty, the fire lit and the stairs open. Each run reached the clear checkpoint once.

## Automated verification

```sh
npm run typecheck
npm test -- ep03 src/world/kit/rootworks.test.ts src/world/conservatoryForest.test.ts src/world/stairwell.test.ts src/world/setpieces/conservatoryEncounter.test.ts src/world/setpieces/conservatory/steps.test.ts src/world/setpieces/conservatory/stalkerMover.test.ts src/actors/creature/stalkerRagdoll.test.ts src/app/conservatoryObjectives.test.ts src/app/conservatoryWiring.test.ts src/app/stairwellCheckpoints.test.ts src/world/setpieces/conservatory/liftClimb.test.ts src/world/setpieces/conservatory/domeLights.test.ts src/world/kit/conservatoryDressing.test.ts src/app/audioSamplePlan.test.ts
openspec validate ep03-under-the-grates --strict
```

TypeScript and strict change validation passed. All 86 tests passed, with none skipped. The timing test confirms both hails still fit before Deck 9. The Episode 4 lines `ud_giles_01` and `ud_giles_02` in `src/data/episodes/ep04/dialogue/quarters.json` still refer to `cons_giles_hail_01.mp3` and `cons_giles_hail_02.mp3`. No dialogue or recordings changed.


## Restart and reunion

[Title Continue](playtest/continue.jpg) · [Airlock](playtest/airlock.jpg) · [Signals](playtest/signals.jpg)

I returned to the title while the escape was active and selected Continue on the scratch save. The player came back upright at the recess, facing the shut gate. After another 8.2 seconds the position and task were unchanged, with no catch. The HUD capture includes the debug and pointer-lock prompts from the isolated test session.

A separate `conservatory_clear` run started with the fire settled and followed the three knocks to Giles. The airlock and Signals checkpoints arrived in that order. Tests cover stale objective flags and invalid saved positions, terminal blast state, cancellation, skip, pause and a tie on the crossing deadline.


## Lift and exit comparisons

[High with subtitles](playtest/hail.jpg) · [Low without subtitles](playtest/silent-hail.jpg) · [Radio on Low](playtest/radio.jpg)

The `conservatory_lift` jump showed the first shared hail under the counter with subtitles enabled and the same count without text with subtitles disabled. Both reach the shutter and automatic blackout. The fast clip is from the last High build. The exit frame is legible with bloom on and no longer fills the opening with glare.
