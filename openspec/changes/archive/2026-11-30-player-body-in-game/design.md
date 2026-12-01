# Design

## Context

The sandbox (`src/sandbox/bodyAwarenessSandbox.ts`, archived `first-person-body` D1-D5) drives a `Humanoid` under the
game's own `Player` and `Viewmodel`. Its rules live inline in the sandbox: `driveBody` (steer toward the movement, turn in
place, drag at the view limit, place by the feet, `update`, then shift by the neck bone, then collapse the head, neck and
arms) and `placeCamera` (the eye nod added to `camera.position` after `Player.applyCamera`).

In the game, `session.ts` builds the `Player`, `Viewmodel`, `CameraFeeds` and `WaterSystem`, and runs the render step
(`game.render` → `player.look` + `player.applyCamera`, then `viewmodel.update`, `flashlight.update`). `Player.eyePosition()`
is the feet plus the eye height without bob; the interaction ray, framing, assist and `placeAtEye` (spawns, saves,
checkpoints) all use it. `Humanoid.update` sets `castShadow` on its meshes by camera distance and re-applies its own bone
scales, so anything that overrides either has to run after it. The water mirror already hides objects through
`WaterSystem.hideFromReflection` (the viewmodel). Camera feeds render the shared scene through `createFeedGl`'s `draw.scene`.
Jay's model is streamed (`isResidentModel` is false), and no Episode 1 NPC uses it, so nothing would load it today.

## Goals / Non-Goals

**Goals:**
- One implementation of the body rules, used by the game and the sandbox.
- No change to anything that reads `eyePosition()` except where the nodded eye is wanted (the interaction ray).

**Non-Goals:**
- New clips or a jump pose. In the air the body plays its idle; judge it in playtest.
- The player seen from outside (reflections, feeds, a third-person mode). That needs the head restored for those renders
  and is a later change.
- A settings option for the body.

## Decisions

**D1. `PlayerBody` in `src/actors/playerBody.ts`.** A class that owns one `Humanoid` and has `update(dt, view)`, where `view`
is what it reads each frame: the feet, velocity, grounded, yaw and pitch, and three flags (`firstPerson`, `armsHidden`,
`shown`). It holds the tuning (`neckBack` 0.02, `maxTwist` 70°, `backpedal` 110°, `idleTwist` 55°, `idleTurnRate` 4 rad/s,
`maxLag` 85°) as a public object, so the sandbox's sliders write it. The facing and turn-in-place choices are pure
functions exported for tests. The sandbox keeps its experimental knobs that the game does not use (`back`, `backDown`,
`anchor`, the head-bone camera) in the sandbox. *Alternative:* copy the code into `session.ts`; rejected, the two would drift.

**D2. Hiding after the update.** `PlayerBody.update` calls `Humanoid.update(dt)` without a camera position, then shifts by
the neck, then collapses bones (D2 of `first-person-body`), then sets `castShadow = false` on the meshes. Passing no camera
keeps the humanoid's distance-based shadow switch from turning shadows back on. The group's `visible` follows `shown`.

**D3. The eye nod belongs to `Player`.** `Player` gets `eyeNod` (metres, 0 by default), set to 0.16 when the session has a
body. `applyCamera` adds `eyeNod * sin(p)` forward and `eyeNod * (1 - cos p)` down for a downward pitch `p`, with the bob,
lunge and dip as now. A new `viewEye(out)` returns that nodded eye without bob, and the interaction ray starts there.
`eyePosition()` stays un-nodded, so `placeAtEye(eyePosition())` round-trips exactly and saves, spawns, framing and the AI's
idea of the player's head do not change. *Alternative:* add the nod to `camera.position` in the session after
`applyCamera`, as the sandbox does; rejected because the interaction ray would start 8 cm off the crosshair line at 60°
down.

**D4. The episode names a cast look.** `EpisodeManifest.playerBody?: string` names a look in `CAST`
(`src/actors/castLooks.ts`). Jay gets a `CAST.jay` entry (model `jay`, 1.85 m, security outfit, masculine), which the
sandbox uses too. Validation checks the name against `CAST`. Only playable episodes may set it. *Alternative:* a full body
spec inline in the manifest; rejected, it would duplicate the cast table.

**D5. Arms: the viewmodel reports what it shows.** `Viewmodel` gets `get armsShown(): boolean`, true while its group is
visible and either the gun rig or a held prop is shown. The session passes `armsHidden: viewmodel.armsShown` to the body.

**D6. When the body is shown.** `shown = body on && game.mode === 'playing' && player.alive && !player.downed`.
`firstPerson = !game.flying`, so the fly camera shows the whole body (head and arms restored), and the body keeps updating
at the player's feet. The camera nod also stays off while flying (the fly camera owns the camera).

**D7. Reflections and feeds.** The body's group is added to `hideFromReflection` next to the viewmodel. For feeds, the
session wraps the feed draw: it hides the body's group, renders, and restores it. Both are one line each and avoid
restoring the head for a second pass (Non-Goals).

**D8. Loading and pinning the model.** At session start the episode's body model joins `residentModelIds` in the set loaded
before the fade, and `BodyStreaming`'s `pinned` returns true for it. The model's entry in `body.json` stays streamed, so a
session of an episode that does not use it never loads it.

**D9. Update order.** In the render step, after `game.render` (look and camera) and before `viewmodel.update`, the session
calls `playerBody.update(sceneDt, ...)`. It reads the velocity of the last fixed step, as the sandbox does. A frozen scene
(`sceneDt = 0`) leaves the body as it is.

**D10. `?body=off`.** Read in `session.ts` from `location.search`, as `?bodyStream=off` is. No `PlayerBody` is built and `eyeNod` stays 0.

## Risks / Trade-offs

- [The jog clip lowers the head 15-25 cm, so less of the body is in view while moving] → Accepted for this change, as in
  the sandbox. Clips at the player's speeds are the follow-up.
- [Jumping plays the idle in the air, legs straight] → Judge in playtest. A jump pose is a small follow-up if it reads badly.
- [Scripted views (the train ride, framed shots, the duct drop, wading, grabs, stomps) were never tried with a body] →
  Task group 5 plays each one and records what reads badly. Any state that cannot be fixed cheaply hides the body there.
- [The contact-shadow disc of the body sits under the camera] → Expected to help the body read as standing on the floor.
  If it shows while the body is hidden, gate it on the group's visibility.
- [Sketchfab Standard licence for a publicly served GLB] → Confirm the terms before a public build ships the body.

Playtest of Episode 1's scripted states (task 5.2, 2026-11-30, headless playtest build):

- [The train ride starts with the scene frozen (a tutorial card), so the body was never placed and stood at the world
  origin] → Fixed: `PlayerBody.update` places a body that has never been placed, or whose feet jumped more than 1.5 m,
  even at `dt` 0 (`playerBody.test.ts`). Once placed it rides with the car.
- [Strafing while looking 70° down turns the whole body 70°, so the left shoulder and sleeve sweep across the lower left of
  the view] → The rule the sandbox settled; there is no separate hip twist. Left for the mouse playthrough to judge.
- [A stomp only dips the camera: the body's leg does not kick, and at 60° down the chest covers where a boot would be] →
  Accepted; a stomp pose is a small follow-up with the jump pose.
- [The viewmodel's gloves are tan and Jay's own are dark, so the hands change colour when the pistol comes up] → Accepted
  for now; matching the viewmodel's arms to the episode's body is a later change.
- [Jumping plays the idle in the air] → At 70° down the chest hides the straight legs; reads fine.
- The opening walk, the framed shots and the grab keep the view within about 17° of level, so the body is out of view;
  the duct drop's pistol draw hides the body's arms as the viewmodel's come up. No state needed the body hidden.
- Wading in R09: the water is murky, so a mirror image would not show either way; the body is in the reflection pass's
  hide list.

## Migration Plan

No data migration. Saves keep the un-nodded eye (D3), so old saves load unchanged. Rolling back is removing `playerBody`
from Episode 1's manifest, which leaves no body and no nod.
