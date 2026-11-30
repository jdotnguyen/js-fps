# Proposal

## Why

Every session loads and prepares all 20 imported body models before the loading screen fades out, even though most
named characters and crew appear in one area only (Heins in R03, Voss in R04, Hale in R14c, the office crew in R02 and
R14/R16). A debug `?jump` or a checkpoint restore late in the level pays for the whole cast, and every model's geometry
and textures stay in memory for the whole session. As the level and cast grow, that cost grows with them.

Heins' 4096 px textures are capped to the 1024 px the other cast models use as a separate, direct fix before this
change. That fix removes most of the GPU memory (about 1.45 GB down to about 95 MB). This change addresses the
structure: load time and memory scale with what is near the player, not with the whole cast.

## What Changes

- Body models are split into **resident** models (the squad, Priya, and every infected and creature body) that load
  with the session as today, and **streamed** models (named cast and crew who appear only in some rooms). The finale's
  creature has its own loader and is unchanged.
- A streamed model is loaded, prepared, uploaded and its shaders compiled in the background while any room within two
  doors of the player's room, or the running scene, uses it. It is released some time after it has left that range.
- A session's loading screen (new game, continue, checkpoint restore, debug jump) loads only the resident models and
  the streamed models near its start room.
- A door that leads into a room whose streamed models are not ready yet holds shut, for the player, the squad and
  scripted scenes, and its jamb screens show an amber **AUTHENTICATING…** until they are. It then opens as usual. The
  door's saved state does not change.
- **BREAKING (spec):** session-loading's "Late-appearing models load with the session" becomes "Models are ready before
  they can be seen". Every model is still prepared before it can appear, but no longer necessarily before the loading
  screen fades out.

## Capabilities

### New Capabilities
- `body-model-streaming`: which body models stay resident and which stream, the range that keeps a streamed model
  loaded, how it is loaded and released during play, and the door hold that covers a model that is not ready.

### Modified Capabilities
- `session-loading`: "Late-appearing models load with the session" is replaced by a requirement that every model is
  ready before it can be seen. "No shader program is first compiled during play" allows a streamed model's programs to be
  compiled in the background before any body using it is visible.
- `runtime-memory`: "No memory growth over a session" compares GPU resource counts with the player in the same room,
  since streamed models change the count as the player moves.

## Impact

- `src/actors/bodyModelLibrary.ts`: per-model load and release, a resident/streamed split, load state per model.
- `src/data/body-models.json` and `src/actors/bodyModelLibrary.ts` validation: a flag for resident models.
- `src/app/session.ts`, `src/app/titlePrepare.ts`: the loading screen and title preload load only the start set; a
  streaming driver runs during play; `WarmBodies` warms models as they arrive.
- `src/world/level.ts`: door hold (proximity opening, `opensForActors`, navigation) without naming rooms;
  `src/world/kit/doors.ts`: the AUTHENTICATING screen.
- `src/script/`: a scene that opens a held door, or uses a streamed model, waits for it.
- Tests next to each of these; a memory probe run recorded in `design.md`.
