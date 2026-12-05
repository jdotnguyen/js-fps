# Design

## Context

- **How an episode ends today.** The `endEpisode` step calls `gameHost.endEpisode`. That records the finish, writes the autosave, and calls `showCredits({ fromSlice: true, episode })`. `createCreditsRun` (`src/app/creditsRun.ts`) opens the overlay. For a `fromSlice` showing it always builds a post-credits scene through `deps.createScene`, which `src/app/shell.ts` hard-codes to `TopsideCall`. `EpisodeCredits.postCredits` (`src/data/types/credits.ts`) is validated but never read. So Episode 2's credits would play Episode 1's Topside call.
- **What the credits overlay can do.** `EndCredits` (`src/ui/credits.ts`) supports one `CreditsInterlude`, which plays between the last headline card and the scroll after a fade to black. It has no prelude and no way to cut away mid-roll.
- **How music carries today.** The carried audio is a `ScorePlayer` that `creditsRun` fades on the last card. The office radio is a different thing: the in-world `src/audio/radio.ts` chain, which loops and has an HRTF panner at the radio. It sits on the session's ambience bus, so it dies with the session. `tag-fm-01.mp3` is 64 s long.
- **Where the scene has to live.** The Topside call renders to `#game` only after the session is gone (`sessionGone`), on the shell's `menuAudio` context. Episode 2's cut has to show a picture while the session still exists, so the same approach would leave a black gap of unknown length.
- **How Episode 2 ends now.** Its reunion (`wing_jay_heins` in `src/data/episodes/ep02/sequences/wing_jay_pass.json`) ends after `wing_heins_train_03` with `completeObjective`, then `checkpoint cp_wing_jay_train`. Episode 2's restore sequences use the `game:mode` `{ mode: playing, from: title }` trigger. Story jumps live in `src/app/session.ts`; `jay_r16a` is the nearest one.
- **What the other change owns.** `ep02-missing-vo-and-train-lines` owns all dialogue text and VO. Its research-wing delta keeps `cp_wing_jay_train` ("Reloading at the train: the radio call does not play again"), and this change keeps it too.

## Goals / Non-Goals

**Goals:**
- One radio voice, started before the cut, that outlives the session and runs until the credits close.
- A scene interface general enough for later episodes, each with its own credits scene: a prelude, the existing after-cards interlude, and a mid-roll interlude.
- Episode 1's credits unchanged, frame for frame and sound for sound.
- Credits that are never the same twice: each episode's ending credits are its own, in scene, structure and music, and its credits data is derived from what it actually loads.

**Non-Goals:**
- A playable Security Room. Episode 4 builds its own copy in its own level (content-layout: levels are never shared).
- Episode 3's radio-filtered reuse of `wing_heins_train_03`.
- Changing any dialogue line, VO file or `scripts/vo-*` data.

## Decisions

### D1. The Security Room is a shell cinematic, not a room in `research_wing`
The room is built as `src/cinematic/securityRoom*.ts` (stage, timeline, audio, feed), with its staging data in `src/data/episodes/ep02/cinematic/security_room.json`. This follows `topsideCall*`.
- **Why:** it has to keep playing after the session is torn down, and through the credits.
- **Alternative rejected: a hidden room in `research_wing` reached by a camera cut.** It cannot outlive the session. It would also put an Episode 4 room into Episode 2's level and grid, against the content-layout rule.
- **How it is built:** from the level kit's pieces and the station's surface finishes (`docs/modular-grid-standard.md` and `docs/surface-dressing-standard.md` for its look). The JSON records its cell layout so that Episode 4 can copy it into a real room later.

### D2. The scene draws on its own canvas inside the credits overlay
The scene renders to its own `<canvas class="credits-scene">` in `#credits`, with its own `WebGLRenderer`. It does not wait for `#game`.
- At the cut, the overlay shows instantly (`instant`), the scene canvas is already drawing, and the session is torn down underneath, as `endEpisode` does today.
- **Alternative rejected: wait for `sessionGone` and draw to `#game`**, as the Topside call does. That leaves an unbounded black gap where the design calls for a hard cut.
- **Cost:** two WebGL contexts and the session's memory overlap for a second or two (see Risks).
- **Not ready at the cut:** the canvas stays black and the radio plays on, as the spec requires.

### D3. Each episode's credits name their scene in `postCredits`, and the shell keeps a registry
`shell.ts` replaces the hard-coded `createScene` with a registry keyed by `postCredits`: `topside_call` → `TopsideCall`, `security_room` → `SecurityRoom`. Each entry is a lazy `import()`. `creditsRun` reads the episode's credits first, then builds the scene that `postCredits` names, or none. Episode 1's `credits.json` already says `"topside_call"`. Episode 2's gains `"security_room"`.

Every episode with `status: "playable"` SHALL name a `postCredits` scene, and no two episodes SHALL name the same one. A test in `src/data/creditsAttribution.test.ts` (or a sibling `creditsEpisodes.test.ts`) checks this across `episodeIds()`. The music treatment is a property of the scene, not of the credits data: a scene with `carry` brings its own music, and one without lets the last score carry into the menu theme. So a unique scene also gives a unique treatment. The check names the treatment of each episode in its failure message, so a reviewer can see both.

`CreditsScene` (in `creditsRun.ts`) widens to optional parts:
- `prelude?(signal)`, which plays before the first card;
- `afterCards?(signal)`, the existing interlude, used by the Topside call;
- `midRoll?: { at: number; play(signal) }`, where `at` is the share of the roll's travel, from 0 to 1;
- `carry?: { fadeOut(seconds) }`, audio the scene keeps playing under the whole showing.

### D4. The overlay gets a prelude and a mid-roll interlude that pauses the roll, both with hard cuts
`EndCredits.show` gains `prelude` and `midRoll` options next to `interlude`.
- **The prelude** runs before `runSequence`'s cards, with the root in `interlude` mode and no `fading` class.
- **A fade to black before it** (`fadeIn`, a scene's `fadeIn`; the Security Room's `prelude.fadeIn`, 1.5 s): the root covers the game as plain black (`covering`: the `snap` look with an opacity transition of that length), `show` settles once it is covered (so the session goes to the title only under black), and only then does the prelude run.
- **The mid-roll interlude** works inside `startScroll`'s frame loop. When the offset first crosses `at × travel`, the loop stops advancing (the roll pauses, as the user chose) and adds a `snap` class that hides the roll with `transition: none`. Then it awaits `play`, removes `snap` and resumes from the same offset.
- **Fast-forward:** a frame that jumps past the point clamps to it, so the interlude still plays.
- **While it plays:** a rejected `play` resumes the roll at once, and the roll's `ended` cannot fire.
- **Escape** goes through the existing close path, which aborts the signal.
- **Episode 1:** sets neither option, so its path is untouched.
- **Data:** `security_room.json` sets `midRoll.at` to 0.35, and the scene's shot lasts about 8–9 s.

### D5. One radio voice on the shell's audio context, started by `endEpisode`'s `leadIn`
The scene's audio module builds the `radio.ts` chain without its HRTF panner or reach gain, on `menuAudio.ctx` → `menuAudio.master` at the music volume.
- **Shared code:** `radio.ts` exports the filter, shaper, hiss and crackle chain as a function that both the in-world radio and the scene call. This keeps "the same tinny character" true by construction.
- **Level:** one fixed level, faint (about -18 dB under the menu theme's level, tuned by ear). The source loops (64 s track).
- **The step:** `endEpisode` gains `leadIn?: number`, in seconds, at most 1.
  - The host first asks the shell to start the episode's carry. The radio fades in over `leadIn`.
  - The step also hushes the session's ambience and music over the same `leadIn`, so the platform's sound gives way under the radio.
  - Then it waits `leadIn` and shows the credits with `instant: true` and the prelude. The Security Room asks for a fade to black first (D4), so the platform fades out under the radio rather than cutting.
- **The score:** `creditsRun` sees a scene with `carry`, so it does not carry a score. It holds the menu theme from `show` until close. On close it calls `carry.fadeOut(CREDITS_SCORE_FADE)` and releases the theme, matching Episode 1's handover to the title.
- **Alternative rejected: play the radio as a session `radio` step.** It would die with the session at the cut.

### D6. The scene loads during the reunion
A new `prepareEnding` host call (a sequence step `{ "do": "prepareCredits" }`) asks the shell to build the episode's scene and run its `prepare()` early. Two places call it:
- the reunion, as its first step, which gives about a minute of dialogue time;
- the ending restore sequence (D7).

`creditsRun.show` adopts a scene that has already been prepared, or prepares one if none has been. The registry keeps at most one prepared scene. A session that ends without reaching the credits (quit to title, or loading another save) disposes it.

### D7. The ending is its own sequence, reached from the reunion, from a load and from a debug jump
The steps after `wing_heins_train_03` move into a new sequence `wing_ep02_ending`, triggered by the event `wing:ending`. Its steps:
1. `playerControl` off;
2. `npcLookAt`/`npcMoveTo` to Heins at a new `R16a` anchor at Car B's doors (`heins_r16a_board`, with `wait: false`), at a walking speed that covers about two steps;
3. `wait` 0.9 s;
4. `endEpisode` with `leadIn: 0.5`.

That puts the cut about 1.4 s after the line ends.

Three things reach it:
- **The reunion** keeps its `completeObjective` and `checkpoint cp_wing_jay_train`, then emits `wing:ending`.
- **A new restore sequence, `wing_ep02_ending_restore`,** triggers on `game:mode` `{ playing, from: title }` with `requires: "cp:cp_wing_jay_train"`. It places Heins at `heins_r16a_train` facing Jay (the existing restore already does this), calls `prepareCredits`, waits about 2 s for the screen to settle and the scene to load, then emits `wing:ending`.
- **A debug jump, `jay_ending`, in `session.ts`,** sets flags `upTo('wing_jay_heins')` plus `cp:cp_wing_jay_train`, and `then: 'wing_ep02_ending_restore'`.

The reunion's own lines and the radio call stay where they are, so the other change's edits to `wing_jay_pass.json`'s `say` steps don't conflict.

### D8. Priya and the monitors
- **Priya** is the `priya` cast body with the look and walk the CAM 04 stinger uses (`stinger_priya` in `src/data/episodes/ep01/sequences/action_climax.json`). The cast data is reused, not copied.
- **The monitors** show a second camera in the same Three.js scene, aimed at a short hallway set built off-frame. It renders to a render target with the camera-feeds CCTV look (shader reused) at 10 fps at 320×180, as dock monitors do.
- **The prelude** is a list of shots in `security_room.json`, each a hard cut from the last unless it starts on the framing the last ended on (then the two play as one move, which is how a hold is written: a shot whose keys do not move), then `black` s of black before the first card (about 28 s in all; 7–30 s allowed). Priya walks the hallway toward the feed's camera throughout. As authored:
  0. **The card:** on the black the credits faded to, SECURITY ROOM over THALASSA DEEP (`prelude.card`) fades in and out over 3.5 s, so the cut to the room says where we are. The scene draws it over its own canvas, timed by the same frame clock as its shots; it is skipped for a room that failed to load.
  1. **Along the desk:** a camera move through keyed points (`keys`: time, position, aim, field of view, focus distance), eased over the shot. Everything is sharp: the depth of field read as a smear, so every shot has `bokeh` 0. The move is a straight sideways track low over the desk at one fixed angle and field of view (12 s): it opens on the blood spattered at the back of the desk, the dead guard's hand slides in from the left, and it comes to rest close on his forearm, wrist and hand lying palm-down in the blood, side-on, his body out of frame. It holds there still (3 s), then rises slowly to the desk monitor (5 s). Each of those is its own shot, the camera's framing carried from one to the next.
  2. **The screen:** the lens square to the desk monitor and filling the frame with it (`screen`: its distance from the screen, closing in). The monitor's camera zooms in and keeps her chest in the middle of its frame (`feed`: field of view at the shot's start and end, `track`).
  3. **Black, on the beat:** the canvas hides and the overlay's black shows; nothing is drawn. TAG FM 1 is 120 BPM in 4/4 from its first sample (a bar line every 2 s, `OFFICE_RADIO_BARS`), and the radio knows how far into the track it is. When the prelude starts with the radio sounding, `fitPrelude` stretches or squeezes the last shot by up to half a bar so the cut to black falls on the nearest downbeat, and the black holds whole bars (one), so the first card lands on a downbeat too. The shots then run on the audio clock, not the frame clock, so a hitch cannot push the cut off the beat. Without the radio (its track failed to load) the authored timing plays.
- **The dead guard** is the `guard1` body model as a corpse, in his chair, slumped across the desk in `corpseDeskSlump` (`data/poses/corpse.json`), his right hand lying palm-down on the desk by the keyboard. The scene loads his body with Priya's.
- **The mid-roll shot:** the locked-off wide shot from the office's high corner, everything sharp. The hallway feed is empty, and Priya enters through the office door, stops, and turns her head and then her shoulders to the lens. The shot holds about 5 s after she faces the lens, then hard-cuts back to the roll.
- **Reduced motion:** each prelude shot holds its last framing and the feed its last zoom; the cuts and Priya's walk are unchanged.
- **Framing it:** `/sandbox/security-room.html` on a dev server draws any moment of the prelude (`securityRoom.seek(t)`) or the mid-roll (`seekMid(t)`) without playing the episode.

### D9. Episode 2's `credits.json`
- **Headline cards:** Episode 2's own, in this order:
  1. THALASSA;
  2. the JUSTIN NGUYEN cards;
  3. a music card naming only Episode 2's tracks.

  At the end of an episode the overlay skips the first card (`headline.slice(1)` for `fromSlice`/`instant`), so the director card is the first card seen after the blackout. There is no episode card: the prelude's blackout leads straight into the credits (a playtest call; an `EPISODE 2 // RESEARCH WING` card there broke the cut).
- **Sections:**
  - **Original Music:** the tracks Episode 2 plays, found by auditing the `music`, `score` and `radio` steps in its sequences and its cold open.
  - **Likeness:** Katie Heins and August Giles if their bodies appear in Episode 2, and `{ "role": "Research Scientist Dr. Josh Burrill", "name": "Josh Burrill" }`.
  - **3D Models, Animations:** exactly what the D10 check derives for Episode 2. This includes the Juggernaut and, if Episode 2 loads them, the Security Guard (dead at the Security Room desk) and crew bodies; each one credited leaves `NOT_IN_ROLL` in `creditsAttribution.test.ts`.
  - **Textures, Audio:** the summary rows that apply to Episode 2. These are not matched row by row, as today.
- **Tests:** `credits.test.ts` keeps Episode 1's assertions unchanged and gains Episode 2's: the cards, Josh's likeness, and its music names.

### D10. A per-episode usage check
A test (`src/data/creditsUsage.test.ts`) resolves, for each episode, the model and animation files it loads:
- its levels, read through `readLevel`: room props and extra pieces, mapped to files through the imported-props catalogue and the kit;
- its NPC kinds and spawns: the cast `body.json`, `body-models.json` and `castLooks.ts` files;
- its creatures (`src/data/creatures/<id>/creature.json`);
- its mocap packs;
- its `cinematic/*.json` scenes.

It maps each file to a `CREDITS.md` row by the `public/assets/...` path in the row's last column, then compares that set of rows with the episode's credited models and animations in both directions. Failures name the episode and the asset.

**Loads not visible in data.** A model loaded only from code, such as a first-person body or a shared weapon, goes in an explicit per-episode `LOADED_IN_CODE` list, each entry with a reason. That list is itself checked against `CREDITS.md`, as `NOT_IN_ROLL` is.

**Episode 1.** Its roll is meant to stay as it is. The first run reports any mismatch for Episode 1, and the user decides on each one, either fixing the roll or adding an entry with a reason. Episode 1's roll is not edited silently.

**Alternative rejected: a hand-kept list of each episode's assets.** It drifts the moment a prop is added to a room, which is the failure this check exists to catch.

## Risks / Trade-offs

- **[Two WebGL contexts and the session's memory overlap at the cut]** → The scene is one small room, one body and one 320×180 feed. Measure with `?slot=scratch&memprobe` across the cut (runtime-memory spec). If it is too much, pause the session's render loop at `leadIn` and free its renderer before the scene's first frame.
- **[A load at `cp_wing_jay_train` ends the episode almost at once, which could feel abrupt]** → The 2 s settle and Heins's visible turn give context. The alternative (no checkpoint) would conflict with the other change's spec.
- **[The radio's level depends on the music volume while the in-world radio uses the sfx/ambience volume]** → Treat it as music, because it is the credits' music. Note this in `docs/audio-assets.md`.
- **[Pausing the roll fights the fast-forward key's timing]** → The frame clamp plus a headless DOM test of a jump across the point.
- **[The other change lands later, so `wing_heins_train_03` still plays its old text, or no audio]** → The ending keys on the `say` step ending, not on its words, so either order of merging works.
- **[The usage resolver misses a load path, such as a prop chosen in code or a sound-only creature, so the check passes wrongly or fails wrongly]** → Cover each source with a fixture test, and keep `LOADED_IN_CODE` explicit with a reason per entry. Any asset that turns up in the browser's network log but not in the check is a resolver bug to fix, not an entry to add.
- **[Priya's look drifts from Episode 1's stinger]** → Reuse the cast data, and compare a screenshot against CAM 04 during the browser check.

## Migration Plan

This is data and code only, and saves need no migration. Saves taken at `cp_wing_jay_train` before this change gain the ending on their next load, which is intended. Rollback is reverting the change. The `postCredits` registry falls back to no scene for an id it doesn't know.

## Open Questions

- The exact radio level, and the prelude's shots within 7–30 s, tuned by ear and eye in the browser.
- Whether Giles's body appears anywhere in Episode 2. This decides only whether his row goes into Episode 2's Likeness section.
