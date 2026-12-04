# Proposal

## Why

Episode 2 opens on Josh Burrill, a newcomer the player has never met. Before he steps onto the station, the player
needs to like him and to suspect him a little. A short cutscene in the personnel sub that brings him down does both.
He takes a call from TAG, grateful for the job and quietly agreeing to things he shouldn't. The player hears only his
side. The post-credits Topside call already gives us the look we want for it (depth of field, practical lighting,
film-style cuts).

The episode should also open the way Episode 1 does: a radio call on black while the game loads, so the player never
starts on a loading screen. Each episode's radio steps further back in time than the last, toward the first station
TAG lost, and the card after it shows the real gap.

## What Changes

- **Episode 2 gets its own radio cold open**, on black with no 3D renderer, while the session loads underneath:
  - the helmet comms of TAG's dive team on the trench wall, on the expedition's last day (day -17);
  - core four comes up warm, something shows on the wall, the call is cut off mid-word;
  - an aftermath line, then "SEVENTEEN DAYS LATER".
- **The cold open becomes per-episode content.** Its lead lines, call, subtitles, aftermath line and card text come
  from each episode's data, not from code. Episode 1's plays as it does today.
- **The cold open ladder.** Each episode's cold open goes further back than the one before. Episode 1 is the Halcyon
  call (day -3, "THREE DAYS LATER") and Episode 2 the trench dive team (day -17, "SEVENTEEN DAYS LATER"). Then come
  Meridian ("FOUR MONTHS LATER"), Anvil ("ONE YEAR LATER") and Kessler Deep ("SIX YEARS LATER"). Only Episode 2's
  is built here.
- **A new opening cinematic, Sub Descent** (about 45-55 s), plays after the cold open:
  - It is drawn on the session's own renderer while the loaded session waits paused, so no loading screen follows it.
  - It cuts to black as the sub docks in the moon pool, then fades straight into first-person play.
- **It stays inside the sub** (revised 2026-12-03, after the first play-through). Josh sits alone in the front seat,
  filmed mostly over his shoulder, looking out through the forward viewport at the black water. The sub's lamps light the
  water as the station's windows do, with fish, plankton and snow streaming past and the trench wall's rock going by. As
  in the transit ride, the sub stays still and the ocean scrolls past it. Midway through the call, something vast slides
  along the edge of the light ahead and is gone. Josh, in the foreground, keeps talking.
- **The call**: Josh talks to TAG through an earbud, his phone face-up on the console. Only Josh is heard clearly; the
  caller is an unintelligible murmur bleeding from the earbud, never subtitled with words and never named. Josh is
  complicit and grateful: Batch 47 first, the readings go to TAG and not through Dr. Voss, he won't ask what it's for. A
  sealed TAG case sits beside him under a dim light and is never explained. Inserts show what he carries while he talks: a folder spilled on the bench behind
  him (his TAG offer letter on a pile of grant rejections, a missing-persons notice for the cold open's dive team, a
  blacked-out lab report, a welcome email from Dr. Voss), his provisional badge, and the sub's manifest, which declares
  no cargo. Near the end the signal breaks up and Thalassa's lights come into view ahead.
- **His face is first seen at the docking.** As the sub rises into the moon pool, its light sweeps down through the
  viewport and across his silent face. Until then his face stays out of frame.
- **New sound**: ElevenLabs beds and one-shots for the sub (a deep-sea ambience heard through the hull, motor hum, water
  over the hull, hull creak and pressure groans, sonar, ballast, the flicker, the shape's moan, surfacing, docking
  clamps).
- **New VO**:
  - Josh's lines on his pinned Gemini voice;
  - the dive team's call, radio-processed, with new diver voices cast;
  - a hidden caller script rendered as masked, filtered earpiece bleed.
- **New assets**:
  - Josh's body, Renderpeople "Nathan Animated 003" (CC BY 4.0), posed seated, holding nothing;
  - the sub cabin with its forward viewport, the case, the phone, the earbud and the papers;
  - the ocean outside the viewport, scrolling, from the station's exterior modules.
- **One cinematic player for both scenes.** The post-credits scene's cinematic code is split into a shared player and
  per-scene stages. The player can draw on a renderer it does not own. The post-credits scene does not change.
- A sandbox page plays the cinematic on its own while Episode 2 is Coming soon.

## Capabilities

### New Capabilities
- `opening-cinematic`: an episode can name a 3D cutscene that plays after its cold open on New Game. It covers when the
  cutscene plays, how it is prepared during loading, skipping, reduced motion, freeing its assets, and the fade into
  play.
- `sub-descent-scene`: Episode 2's opening cutscene, seen from inside the sub. It covers the ocean through the viewport
  and the shape in the lamps, the cabin and its light, Josh's staging, the papers, the shots and focus, the one-sided
  call and the caller's murmur, the case, the sound and the ending on his face.

### Modified Capabilities
- `cold-open`: a cold open's text, call and card come from its episode. Episode 2 gets the trench dive team's call, and
  the cold opens step further back in time with each episode. The cold open hands off to an opening cinematic when its
  episode has one.
- `session-loading`: a session with an opening cinematic prepares it during loading, and the handoff after the cold open
  goes into the cinematic and then into play, without a loading screen.

## Impact

- **Code**:
  - `src/cinematic/`: the shared player split out of `topsideCall*`, and new `subDescent*` stage, props and the
    scrolling ocean, after `transitSeaTunnelRig` (`src/world/kit/transit.ts`).
  - `src/data/types/cinematic.ts`: the scene cast generalized beyond Topside; `topside_call.json` migrated.
  - `src/ui/coldOpen*.ts`, `src/app/coldOpenClips.ts`: the cold open's text and clips from episode data.
  - `src/data/types/episode.ts`: manifest fields.
  - The session's loading stages and handoff, and `src/app/shell.ts`.
  - A sandbox page and module.
- **Data**:
  - `src/data/episodes/ep01/coldOpen.json`: Episode 1's text, moved out of code.
  - `src/data/episodes/ep02/`: `coldOpen.json`, `coldOpenCall.json`, `cinematic/sub_descent.json`,
    `dialogue/sub_descent.json`, `episode.json`.
  - `src/data/dialogue/speakers.json`: the divers.
  - `src/data/cast/josh/`, `src/data/bodyModelFiles.ts`.
- **Assets**:
  - the cabin, the case and the papers (built in code, D6);
  - Josh's body model;
  - sounds under `public/assets/audio/`, VO under `public/assets/vo/`.
  - Every third-party asset goes in `CREDITS.md` and `src/data/episodes/ep02/credits.json`.
- **Scripts**:
  - `scripts/ambience-generate.ts`, plus a sound area;
  - `scripts/cold-open-bake.ts` (per episode);
  - `scripts/vo-generate.ts` and `scripts/lib/voCast.ts` (divers);
  - an earpiece-bleed bake beside `scripts/topside-voice-bake.ts`.
- **Docs**: `docs/characters.md` gets the cold open ladder, the dive's day, the sub call, the case and the murmur.
- **Skills used during implementation**, each placed in `tasks.md` at the step that needs it:
  - `threejs-aaa-graphics-builder`: cabin, the ocean through the viewport, materials, light rig, budget;
  - `threejs-audio-generator`: sub ambience and one-shots;
  - `threejs-debug-profiler`: frame time, peak memory, freeing.
- **Out of scope**:
  - what Josh does after the fade (the moon pool, the deck, the dispatcher);
  - making Episode 2 playable from the episode list;
  - the cold opens of Episodes 3-5, which this change only plans.
