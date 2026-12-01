# Proposal

## Why

The first-person body sandbox (archived change `first-person-body`) showed that a character's own body under the camera
reads well when the player looks down, and Jay now has a body model. The game itself still has no body under the camera:
looking down shows an empty floor under the floating viewmodel arms. This change puts the body in the game, starting with
Jay in Episode 1, so that Episode 2 can give Heins hers the same way.

## What Changes

- **The player has a body in play.** An episode's manifest names whose body the player has (Episode 1: Jay). That body
  stands under the camera with the placement and turning rules the sandbox settled on: head and neck hidden, the neck
  anchored just behind the eye, legs turning toward the movement, turning in place, and the view never more than 85° past
  the body. The sandbox switches to the same shared code, so the two cannot drift apart.
- **The eye nods.** With a body, the eye swings forward and down about a 16 cm pivot as the view pitches down. The
  interaction ray starts from the same eye, so the crosshair and what it picks still agree. Saves and spawns still store the
  eye without the nod.
- **The body's arms give way to the viewmodel's.** They are hidden while the viewmodel shows a gun or a held prop, and drawn
  and swinging otherwise (for example in Episode 1 before the pistol is drawn).
- **The body steps aside where it would look wrong.** It is hidden while downed or dead, outside play (title, menus, cold
  open), in water reflections and in security-camera feeds. It casts no shadow, so the chest flashlight's beam is never
  blocked and no headless shadow falls on the walls. In the debug fly camera, the body is drawn whole, head included.
- **The body's model stays loaded.** The episode's player body is loaded before the loading screen fades and is never
  released while the session runs, although it is a streamed model elsewhere.
- **A debug switch.** `?body=off` turns the body and the eye nod off, to compare against the old view.
- Out of scope: walk, strafe and backpedal clips made for the player's speeds, a jump or landing pose, a settings option
  for the body, and showing the player in reflections and camera feeds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `first-person-body`: the body moves from the sandbox into the game. New requirements cover the episode naming the body,
  the eye nod in play and its interaction ray, the arms against the viewmodel, the states that hide the body, shadows,
  reflections and camera feeds, and the debug switch.
- `body-model-streaming`: the running episode's player body joins the models that are loaded before the fade and stay
  loaded for the session.

## Impact

- New: `src/actors/playerBody.ts` (the placement, turning and hiding rules, moved out of the sandbox) with
  `playerBody.test.ts`.
- Changed: `src/actors/player.ts` (eye nod, interaction ray from the nodded eye), `src/app/session.ts` (builds and drives the
  body, loads and pins its model, hides it from reflections and feeds), `src/render/viewmodel/viewmodel.ts` (reports whether
  its arms are shown), `src/data/types/episode.ts` and `src/data/episodes/ep01/episode.json` (`playerBody`),
  `src/actors/castLooks.ts` (Jay's look), `src/sandbox/bodyAwarenessSandbox.ts` (uses the shared module).
- Cost: one more humanoid in play and Jay's 1.1 MB model held for the session.
- Licence: Jay's body is under the Sketchfab Standard licence, and the game serves the GLB publicly. Confirm the terms allow
  that before a public build includes it (carried over from `first-person-body`).
