# Proposal

## Why

The player has no body: the first-person view is the weapon viewmodel's floating arms over an empty floor. Episode 2 may be
played partly as Heins (unarmed) and Jay should get a body under his camera too, so we need to know whether a character's
own body can sit under the camera and read well when the player looks down, and Jay needs a body model to do it with.
This change records the sandbox that answered the first question and the body built for Jay. It does not put a body
under the camera in the game itself.

## What Changes

- A **first-person body sandbox** (`sandbox/body-awareness.html`): the game's own player movement, look and weapon viewmodel
  in a test room, with a chosen character's body under the camera. Head and neck are hidden, the body's arms are hidden while
  a gun is out, the body is placed by its neck bone a set distance behind the eye, the eye swings forward over the chest as
  the view pitches down, and the legs follow the movement direction. Every placement and turning value is a slider, with a
  third-person view to see the result from outside. Each body has its own gun default: Jay armed, Heins unarmed.
- **Jay's body**: the Sketchfab "Black Squad Soldier Character" (goaldam.ron, Sketchfab Standard licence), an unrigged T-pose
  soldier with four materials. A new prep script packs its textures into one atlas and skins it on the shared scan
  pipeline. It is registered as the `jay` body model and credited, and shows in the sandbox only: no episode uses it yet.
- Jay's body has **no finger bones** for now: its gloves are modelled half-curled, which skews the finger rig's curl axes so
  that a fist tears the gloves. He joins Ruiz and Sung, whose hands the finger rig also cannot take.

## Capabilities

### New Capabilities
- `first-person-body`: a character's own body under the first-person camera, as tried out in its sandbox: what is hidden,
  how the body is placed against the eye, how the eye moves as the view pitches, and how the legs and body turn with
  movement and look.

### Modified Capabilities
- `imported-body-models`: Jay's body is built from a multi-material source packed into one texture atlas, keeps its source
  texel density, and keeps torso weight off the head; Jay joins the named characters allowed to keep the thinner hand rig.

## Impact

- New: `sandbox/body-awareness.html`, `src/sandbox/bodyAwarenessSandbox.ts`, `scripts/fix-jay-glb.mjs`,
  `public/assets/models/squad/jay.glb` (1.1 MB), `src/data/cast/jay/body.json`.
- Changed: `src/data/bodyModelFiles.ts` (lists Jay's body), `CREDITS.md` (one row), `src/actors/bodyModel.test.ts` (Jay
  in the neck, jaw and arm checks, with a wider neck column for his gaiter), `src/data/creditsAttribution.test.ts` (Jay's
  body is not on an episode's credit roll yet).
- No game code changes: the player, viewmodel and humanoid are used as they are. Jay's body is a streamed model (not
  resident), so a session never loads it until a room uses it.
- Licence: unlike most cast bodies (CC BY 4.0), the soldier is under the Sketchfab Standard licence, as the Loft 16 room
  already is.
