# Tasks

## 1. Shared body rules

- [x] 1.1 Add `src/actors/playerBody.ts` (D1, D2): `PlayerBody` owning a `Humanoid`, the tuning object, and the facing and turn-in-place rules as pure exported functions; the update steers, updates without a camera position, shifts by the neck, collapses head, neck and (when `armsHidden`) upper arms, turns shadows off, and sets visibility from `shown`. Verify with `src/actors/playerBody.test.ts`: the facing clamps at 70°, backpedalling past 110° reverses, standing turns in place past 55° and stops within 3°, the view is never more than 85° past the body, and after an update with a forward-leaning pose the neck bone is `neckBack` behind the eye
- [x] 1.2 Add `CAST.jay` to `src/actors/castLooks.ts` (model `jay`, 1.85 m, security outfit, masculine) (D4); verify `npm test -- src/actors/castLooks.test.ts src/actors/crewBodies.test.ts` passes
- [x] 1.3 Switch `src/sandbox/bodyAwarenessSandbox.ts` to `PlayerBody` and `CAST.jay`, keeping its own knobs (`back`, `backDown`, `anchor`, head-bone camera) and pointing its sliders at the shared tuning; verify `npm run typecheck` passes and, on a private dev server, the sandbox still shows the chest jogging at 70° down and the 70° hip twist when strafing

## 2. Player eye nod

- [x] 2.1 Add `eyeNod` (default 0) and `viewEye(out)` to `Player`, apply the nod in `applyCamera`, and start the interaction ray at `viewEye` (D3); verify in `src/actors/player.frame.test.ts` (or a new `player.eyeNod.test.ts`) that with `eyeNod` 0.16 the camera is unchanged looking level, sits 0.16·sin p forward and 0.16·(1 − cos p) lower at pitch −p, `eyePosition()` ignores the nod, `placeAtEye(eyePosition())` round-trips at 80° down, and the interaction ray's origin is the nodded eye
- [x] 2.2 Make the sandbox use `Player.eyeNod` in place of its own camera nod; verify the sandbox's "neck pivot" slider still moves the eye

## 3. Episode manifest and model loading

- [x] 3.1 Add optional `playerBody` (a `CAST` look id) to `src/data/types/episode.ts`, rejected on Coming soon episodes and when the look is unknown (D4); set `"playerBody": "jay"` in `src/data/episodes/ep01/episode.json`; verify the episode validator tests (`src/data/types/episode.test.ts` or where the manifest tests live) cover a known look, an unknown look and a Coming soon episode with one
- [x] 3.2 Load the episode's body model with the resident set before the fade, and pin it in `BodyStreaming` (D8); verify with a test in `src/app/bodyStreaming.test.ts` or `bodyModelStreamer.test.ts` that a pinned model out of range for over 30 s is not released, and that `npm test -- src/app/bodyModelRange.test.ts src/app/bodyModelStreamer.test.ts src/app/bodyStreaming.test.ts` passes

## 4. Session wiring

- [x] 4.1 Add `get armsShown()` to `Viewmodel` (D5); verify in `src/render/viewmodel/viewmodel.test.ts` that it is false unarmed with no held prop, true with the gun out, true with a held prop, and false while the viewmodel is hidden
- [x] 4.2 In `session.ts`, build the `PlayerBody` from the episode's `playerBody` unless `?body=off` (D10), set `player.eyeNod = 0.16`, update it in the render step after `game.render` and before `viewmodel.update` (D9) with `shown` and `firstPerson` per D6, and dispose it with the session; verify `npm run typecheck` passes and, in a `playtest:serve` build of Episode 1 with `?slot=scratch`, the body is under the camera at 70° down and absent with `?body=off`
- [x] 4.3 Leave the body out of water reflections and camera feeds (D7); verify by screenshot in the playtest build that the body is not in a flooded room's reflection or in a live feed of the player's room
- [x] 4.4 Check the contact-shadow disc: confirm it shows under the standing body and not while the body is hidden (downed, title); gate it on visibility if not, and verify by screenshot

## 5. Playtest in the game

- [x] 5.1 In the playtest build, check by screenshot each scenario of the `first-person-body` delta: Jay's chest at 60° down standing, the front of the chest jogging at 70° down, the hip twist strafing, arms drawn before the pistol comes up and hidden with it out, the body hidden while downed and back on revive, no body shadow in the flashlight pool on a wall, the whole body in the fly camera, a pickup at the feet showing its prompt at 60° down, and the feet unchanged after saving and loading at 80° down
- [ ] 5.2 Play through Episode 1's scripted states with the body (the opening walk, framed shots, the duct drop, the train ride, wading, a grab, a stomp, a jump onto a crate) and record what reads badly in `design.md` Risks; hide the body in any state that cannot be fixed cheaply, with a test for that state. Ask the user for a mouse playthrough of the walk, sprint, strafe, backpedal and turning, since feel needs a person at the keyboard
- [x] 5.3 Run `npm test` and `npm run build`, and `openspec validate player-body-in-game --strict`

## Workflow follow-up

- On archive, update the `first-person-body` main spec's Purpose: the body is now in the game, not only in the sandbox.
- Confirm the Sketchfab Standard licence allows serving Jay's GLB before a public build.
- Later change: walk, strafe and backpedal clips at the player's speeds, a jump pose, and the player shown in reflections and feeds.
