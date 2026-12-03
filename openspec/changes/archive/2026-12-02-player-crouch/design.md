# Design

## Context

Enemies hear the player's footsteps (`player:footstep`): the infected director at its own ranges, the Freight Storage Stalker at 7.5 m for a walk and 18 m for a run. There was no way to move more quietly than a walk. A crouch hint existed in `src/ui/tutorials.ts` but no action was bound to it. The motor (`src/actors/motor.ts`) takes the body's height from its config on every move, and the player is not a Rapier body, so a crouch can shorten the collision body per step.

## Decisions

**D1. Crouch is a toggle on C, and the stomp goes.** Ctrl is avoided because Ctrl+W closes the browser tab. C was the stomp, which the player never used and found poor, so the stomp is removed rather than moved. The debug fly camera's down key is also C; the player is not updated while flying, so they don't clash.

**D2. Crouched numbers.** Eye 1.05 m (standing 1.7 m), collision body 1.2 m (standing 1.75 m), speed 1.5 m/s (walk 3.2 m/s), bob 0.015 (walk 0.03), stride 0.55 m (walk 0.75 m), footstep gain 0.2 (walk 0.48). The eye moves into and out of a crouch at 9/s, so standing takes about half a second; getting up off the floor after being downed keeps its slower rise.

**D3. Standing needs headroom.** C again, sprint while moving forward, or jump asks to stand. `Player.roomToStand` checks for any underside between the crouched head and a standing head over the footprint (`ceilingHeight`). Under something low the request waits and he stands once clear; C again cancels it. A crouched jump does not leave the ground. A scripted walk, going down or dying stands him up regardless.

**D4. Crouched steps are not heard.** Footsteps carry `crouch: true`; listeners skip them. Landings, throws and gunshots are unchanged. The Stalker's gate lives in `src/world/setpieces/freightStorage.ts` and ships with `ep02-freight-storage`.

**D5. The body under the camera.** The player body has no crouch pose, and a lowered eye sits inside a standing body's chest. `Player.atFullHeight` is false from the moment he crouches until the eye is back at 1.7 m, and the session hides the body while it is false.

**D6. Saves are standing.** `placeAtEye` places a standing body, so a save made while crouched would put him 0.65 m under the floor. Saves store `Player.standingEye`, and `placeAtEye` clears the crouch.

## Risks / Trade-offs

- The physics pusher (`PlayerPusher`) stays 1.7 m tall, so crouched it can still nudge a loose prop above his head.
- `Humanoid.stompHit` and `BodyDamage.applyToCorpse` remain but nothing calls them; `humanoid.ts` was being edited by another session.
- The navmesh is built for a 1.75 m body, so scripted walks never route through crouch-only gaps (they stand him up anyway).
