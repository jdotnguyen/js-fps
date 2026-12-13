# Tasks

The work is split into four sections, A to D, that run in parallel. Each section owns the files listed at its top, and no file belongs to two sections (design D20). Edit only your own section's files. If you need a change in another section's file, raise it with that section's owner rather than making it yourself. You may run any test file, including other sections'. Use `docs/PLAYTEST.md` for browser checks, through your own `npm run playtest:serve` (AGENTS.md "Shared Machine"), and stop the server and close the browser when you are done. Step numbers refer to foundation `2dcac8d`, as in design.md.

## 1. Section A: Story data (items 1, 2, 3, 5, 6, 7, 10; Sonnet, medium effort)

Files A owns:

- Sequences and dialogue:
  - `src/data/episodes/ep01/sequences/intro_shift_change.json`
  - `src/data/episodes/ep01/sequences/briefing_gallery.json`
  - `src/data/episodes/ep01/sequences/action_climax.json`
  - `src/data/episodes/ep01/dialogue/slice01.json`
- Objectives and room data:
  - `src/data/episodes/ep01/objectives.json`
  - `src/data/episodes/ep01/levels/slice01/rooms/R03.json`
- Code:
  - `src/script/actions.ts`, `src/script/host.ts`, `src/script/gameHost.ts`
  - `src/data/highlights.ts`, `src/data/types/objectives.ts`
  - `src/game/guidance.ts`
- Tests:
  - `src/script/intro.test.ts`, `src/script/briefing.test.ts`, `src/script/action.test.ts`
  - `src/data/highlights.test.ts`
  - new `src/script/stopLine.test.ts`
  - `src/data/types/objectives.test.ts`, if it exists

- [x] 1.1 **Dock** (D1), in `intro_shift_change.json`:
  - Remove `say intro_giles_01` from Okafor's walk-in loop.
  - Change the Giles arch scan to `result: "pass"` with `sfx archPass`, and remove the four alarm lines (`intro_guard_05`, `intro_giles_alarm_01`, `intro_okafor_alarm_01`, `intro_guard_06`).
  - Add `npcLookAt okafor npc:giles turn:true` right before `say intro_okafor_03`.

  Verify: running `npm test -- src/script/intro.test.ts` logs one `detector:scan` per arrival, all `pass`, and no `archAlarm`.
- [x] 1.2 **Free walk** (D2, D3):
  - Replace the `playerFrame heading` step and the on-rails walk with the hand-back (`playerFrame` clear, then `playerControl move free / look free / weapons, interact, flashlight false`).
  - Restructure the walk `parallel` into the squad branch, the player branch (wait for `trigger:commons_enter` with a 45 s timeout, lock, then walk to `kitchen_stand` and pan in parallel, then the radio) and the guard branch, as D2 lays out.
  - Remove the `say pa_quarantine_01` step and `setFlag pa_quarantine_played` (D5). Keep `intro_giles_06`.

  Verify: `intro.test.ts` passes with the updates in 1.6.
- [x] 1.3 **Kitchen** (D4):
  - Remove the `say` steps for `intro_cook_01`, `intro_giles_09`, `intro_okafor_06`, `intro_cook_03`, `intro_okafor_10` and `intro_giles_15`, and the coffee-brew re-pour loop.
  - Move Bram's silent service into the pan branch. It runs once the squad is at the counter and Jay is in the Commons, and ends with `setFlag bram_coffee_served`.
  - Start Priya's entrance only after the pan has landed and `bram_coffee_served` is set.
  - Remove the `say` steps for `intro_giles_10`, `intro_priya_04`, `intro_giles_11` and `intro_giles_14`.

  Verify: running `intro.test.ts` logs no `say` of a cut line, and `bram_coffee_served` is set both when the intro is watched and when it is skipped.
- [x] 1.4 **Briefing** (D6), in `briefing_gallery.json`:
  - Remove steps 7–12: `brief_heins_door`, the duplicate catch-up, the `locked ifAllIn` door step and the click.
  - Remove `brief_heins_04` and `brief_giles_02`.
  - Keep `brief_heins_03`, `brief_giles_01` and the final `doorState closed`.

  Verify: `npm test -- src/script/briefing.test.ts` passes after 1.6.
- [x] 1.5 **Dialogue JSON** (D7): delete exactly the 16 lines listed in D7 from `slice01.json`. Keep `intro_giles_09`, `intro_okafor_06` and `pa_quarantine_01`. Do not touch `scripts/vo-takes.json`, the mp3s or the docs. Verify: `git grep -w` on each deleted id finds only `scripts/vo-takes.json`, docs history and archived changes, and `npm test -- src/dialogue/library.test.ts src/script/script.test.ts` passes.
- [x] 1.6 **Intro and briefing tests**:
  - `intro.test.ts`:
    - Drop the `pa_quarantine_played` assertion and assert that the flag is not set.
    - Change `played intro_giles_14` to `played intro_okafor_09`.
    - Remove the "mid-alarm" skip point, or retarget it to Giles's scan.
    - Add a "during the free walk" skip point, after the `playerControl` hand-back.
    - Have the watched run emit `trigger:commons_enter` once control is free, so it does not wait out the 45 s.
    - Keep the "mid-walk" point on the new `walk` log.
  - `briefing.test.ts`: replace the lock-out test with "the briefing never locks `D_R02_R03`".

  Verify: `npm test -- src/script/intro.test.ts src/script/briefing.test.ts` passes.
- [x] 1.7 **Map station highlights** (D8):
  - Code:
    - `objectives.ts`: let `HIGHLIGHT_REF` and the target regexes accept `map:`.
    - `highlights.ts`: add the `'map'` kind to `highlightHits` and `targetRoom`.
    - `guidance.ts`: in `buildStations`, keep each station group by id, return it as a live `HighlightSource` for `map:` refs, and resolve `map:` in `targetOf`.
  - Data: give `opt_map_hydro`, `opt_map_dive` and `opt_map_admin` the `target` and `highlight` `map:hydro_map`, `map:dive_map` and `map:admin_map`.
  - Tests: the existing highlight contract test in `highlights.test.ts` must pass with these refs. Add a validator test that rejects `map:` with a bad id format.

  Verify: `npm test -- src/data/highlights.test.ts` passes.
- [x] 1.8 **Lab B intercom** (D9): in `rooms/R03.json`, change the `labb` intercom's `params.level` from 2.2 to 1.76. Leave `R07.json` as it is. Verify in the browser (task 1.13).
- [x] 1.9 **R11 battery highlight** (D13):
  - In `guidance.ts`, track carried props: `power_cell` follows `cell:held`, and `level:reset` clears it. Fold it into the `holds` check guidance uses.
  - Export `CARRIED_PROPS`.
  - Set `obj_r11_phase2` to `target anchor:r11_spare_battery`, `highlight prop:r11_spare_cell`, `targetWhenHeld { item: power_cell, target: anchor:r11_battery_dock, highlight: prop:r11_battery_dock }`.
  - Add a contract test in `highlights.test.ts`: every `targetWhenHeld.item` is an `items.json` id or in `CARRIED_PROPS`.

  Verify: `npm test -- src/data/highlights.test.ts` passes.
- [x] 1.10 **`stopLine` step** (D15):
  - Add the `stopLine { line }` action, `SequenceHost.stopLine?`, and the `gameHost` mapping to `speech.stop`.
  - Write `src/script/stopLine.test.ts`: it stops a playing line, drops a queued one, and does nothing for an unknown or finished line.

  Verify: `npm test -- src/script/stopLine.test.ts` passes.
- [x] 1.11 **R11 Giles** (D14, D15), in `r11_power_bay`:
  - Remove `wait 0.35` and `npcAnim giles point hold 4.2`.
  - Add `npcAnim giles idle` after his turn toward `anchor:r11_spare_battery`.
  - Add `stopLine r11_giles_phase2_battery` right after `waitFor dock:powered`.

  In `action.test.ts`:
  - Add a `stopLine` stub to the host.
  - Change the playthrough's `npc npcAnim giles point` wait to `event cell:enable`.
  - Add a test: `dock:powered` while the battery line plays logs a stop of that line before `say r11_giles_05`.

  Verify: `npm test -- src/script/action.test.ts` passes.
- [x] 1.12 **R16 flicker** (D16): in `r16_arrival_finale`, set the 3.8 s `playerFrame` to `wait:false` and follow it with `wait 2.8`. Verify: `action.test.ts` still passes. Check the timing in the browser (1.13).
- [ ] 1.13 **Section A verification**:
  - Run `npm test -- src/script/intro.test.ts src/script/briefing.test.ts src/script/action.test.ts src/script/stopLine.test.ts src/data/highlights.test.ts src/script/quiet.test.ts src/dialogue/library.test.ts`.
  - Run `npm run typecheck`.
  - Browser checks (`docs/PLAYTEST.md`, `?slot=scratch`):
    1. New game, intro:
       - The dock reads as in D1. Giles passes clean. Okafor turns to Giles for "Kitchen…".
       - Jay walks freely with no bars. The eggs and pump banter plays as the squad walks ahead.
       - The pan and lock happen at the Commons door, Bram serves in silence during the pan, and Priya's beat ends the intro.
       - Repeat once with a 45 s dawdle, once with a sprint ahead, and once with a skip during the free walk.
    2. The briefing: no lock line or click, the door stays usable, and the pump exchange is one line each.
    3. `jump=hydro`, then the dive bay and admin: each wall map glows orange until it is downloaded.
    4. `jump=drop`: the Lab B intercom is quieter but still clearly over the direct sound through the glass.
    5. `jump=r11`: the spare cell glows, then the dock glows once the cell is carried. Giles's arms are at his sides. Insert the cell mid-line and the line cuts to "Phase two…".
    6. `jump=r16_finale`: the flicker starts about 1 s before the pan ends.

## 2. Section B: Blade audio (item 4; Sonnet, high effort)

Files B owns:

- Code:
  - `src/audio/bladeVoice.ts`, `src/audio/bladeVoice.test.ts`
  - `src/ai/huntShrieks.ts`, `src/ai/hunt.test.ts`
  - `src/ai/enemyGame.ts`
  - `src/audio/engine.ts`
- Data:
  - `src/data/episodes/ep01/sequences/action_tunnel.json`
  - `src/data/episodes/ep01/levels/slice01/rooms/R09.json`
- Sound registry and generator:
  - `src/audio/sounds/creatures.ts`
  - `scripts/creatures-generate.ts`
  - `src/audio/creatureLoudness.json`
- Assets: `public/assets/audio/creatures/vent-crawl-*.mp3` (new) and `public/assets/audio/creatures/blade-shriek-lunge-*.mp3` (removed)
- Tests: new `src/script/r10Escape.test.ts`

- [x] 2.1 **Voice gate** (D10):
  - Give `BladeVoice` an enabled gate. Disabled: no shrieks, and its timers clear.
  - In `enemyGame.ts`, update it only while `game.flags['blade_voice'] === true`.
  - Update the `bladeVoice.ts` header.
  - Extend `bladeVoice.test.ts`:
    - disabled → no shriek over 10 s
    - enabled → the existing cadence
    - re-enabled → the first shriek within `BLADE_FIRST_SHRIEK`

  Verify: `npm test -- src/audio/bladeVoice.test.ts` passes.
- [x] 2.2 **One hunter shriek** (D11):
  - `HuntShrieks.cue` returns a sound only for an enemy's first `burst` since `reset()`, and never for `lunge`.
  - Remove `SHRIEK_SOUNDS.lunge`.
  - Rewrite the coil test in `hunt.test.ts` so it asserts that a hunter dropping, rising, bursting twice and lunging produces exactly one shriek, and one again after `reset()`.

  Verify: `npm test -- src/ai/hunt.test.ts` passes.
- [x] 2.3 **Retire the lunge shriek clips** (D11):
  - Remove `bladeShriekLunge` from `sounds/creatures.ts`, `engine.ts`'s priority list and the `creatures-generate.ts` manifest.
  - Delete `blade-shriek-lunge-1.mp3` and `blade-shriek-lunge-2.mp3`.
  - Run `npm run creatures:generate -- --loudness`.

  Verify: `npm test -- src/audio/audit.test.ts src/audio/stalkerAudio.test.ts src/audio/soundAreas.test.ts` passes.
- [x] 2.4 **Vent-crawl recording** (D12): add `vent-crawl-{1..3}` (sound `ventCrawl`) to the `creatures-generate.ts` manifest, following `docs/audio-assets.md`, and generate the clips with `npm run creatures:generate -- --id vent-crawl-1` and the others. `ELEVENLABS_API_KEY` must be in `.env`. Register `ventCrawl` in `sounds/creatures.ts` with the vent-escape clips, and refresh `creatureLoudness.json`. Verify: `npm test -- src/audio/audit.test.ts` passes once the sequence in 2.6 uses the sound.
- [x] 2.5 **Duct anchors** (D12): add these anchors to `rooms/R09.json`:
  - `r09_escape`: on the sump floor, out of the porthole's view
  - `r09_vent_exit`: off-stage
  - `r09_duct_a`, `r09_duct_b`, `r09_duct_c`: ceiling height, east to west from the R09–R10 door

  Verify: `npm test -- src/world/slice01.test.ts` passes (anchors in their room).
- [x] 2.6 **R10 ambush and escape** (D10, D12), in `action_tunnel.json` `r10_ambush`:
  - `setFlag blade_voice true` after the elite spawns.
  - Retarget step 47 to `anchor:r09_escape`.
  - After `flood_okafor_03`'s wait:
    - `npcMoveTo … anchor:r09_vent_exit whenUnseen:true`. First check in `src/ai/npcs.ts` that it holds the step until the NPC is placed, and add a wait if it does not.
    - Then `despawn r09_flood_shambler`, `setFlag blade_voice false` and `emit r10:elite_vented`.
  - Add the sequence `r10_vent_escape` (`trigger: { event: "r10:elite_vented" }`, `once: true`): `ductBang`/`ventCrawl` steps along `r09_duct_a` → `b` → `c`, about 6 s or less, with falling gain.

  Verify: `npm test -- src/script/action.test.ts` passes. B runs it but does not edit it.
- [x] 2.7 **R10 escape tests** (D10, D12): write `src/script/r10Escape.test.ts` with a minimal host. It covers:
  - the ambush despawns `r09_flood_shambler` and emits `r10:elite_vented`
  - `r10_vent_escape` plays its sounds
  - `blade_voice` is true during the pry and false when `r10_ambush` ends, including after a skip or a stop mid-sequence
  - across every Episode 1 sequence, only `r10_ambush` sets `blade_voice` true
  - no sequence triggered by `game:mode` spawns `r09_flood_shambler`

  Verify: `npm test -- src/script/r10Escape.test.ts` passes.
- [ ] 2.8 **Section B verification**:
  - Run `npm test -- src/audio/bladeVoice.test.ts src/ai/hunt.test.ts src/script/r10Escape.test.ts src/script/action.test.ts src/audio/audit.test.ts src/audio/stalkerAudio.test.ts src/audio/soundAreas.test.ts src/world/slice01.test.ts`.
  - Run `npm run typecheck`.
  - Browser checks:
    1. `jump=drop`: the creature makes no constant shrieks, only its scripted sounds.
    2. `jump=r06`: the hunter shrieks once as it rises, and not on bursts or lunges.
    3. `jump=r08_attack`: the creature is silent apart from its scripted sounds.
    4. `jump=r10_flood`, through the valve and the ambush: the elite is silent in the valve cutscene, then shrieks during the pry. After the sever and Okafor's line it moves off and is never seen vanishing. Duct bangs and scrabbling move away through R09.
    5. Die after the ambush and restart, or load `cp_r11_powered`: the elite never reappears.

## 3. Section C: Flashlight rendering (item 8; Opus, high effort)

Files C owns:

- `src/render/flashlight.ts`, `src/render/flashlight.test.ts`
- new `src/render/flashlightRange.ts` and `src/render/flashlightRange.test.ts`
- `src/render/volumetricFog.ts`, `src/render/volumetricFog.test.ts`
- `src/app/session.ts`, including D19's flashlight-click line for Section D

- [x] 3.1 **Range module** (D17): write `flashlightRange.ts` with `nearScale(d)` (`NEAR_REF` about 1.6 m, `NEAR_MIN` 0.5 m) and a `FlashlightRange` that probes about every 0.1 s and smooths asymmetrically. Write `flashlightRange.test.ts`:
  - For d in [0.5, 24], `nearScale(d)/d² ≤ 1/NEAR_REF²`, and the scale never rises as d falls.
  - The scale is 1 at d ≥ `NEAR_REF`.
  - With no hit, the scale is 1.
  - It probes at most once per interval.
  - No frame changes the scale by more than the smoothing allows.

  Verify: `npm test -- src/render/flashlightRange.test.ts` passes.
- [x] 3.2 **Wire the dimming** (D17):
  - `Flashlight.setRangeProbe()`, with `update()` applying the smoothed scale. Colour, angle, decay and shadow stay unchanged.
  - In `session.ts`, build the probe: a camera-centre ray against `CollisionWorld.raycast` plus `npcs.solidBodies()` cylinders, 0–2 m high.

  Verify: `npm test -- src/render/flashlight.test.ts` passes unchanged with no probe set.
- [x] 3.3 **Fog scatter** (D18): export `FLASHLIGHT_FOG` (g about 0.12, clear zone about 1.0–3.0 m, scatter about 0.6) and `ROOM_FOG_G` (0.22) from `volumetricFog.ts`, injected into the shader source. Add a bound test to `volumetricFog.test.ts`: `g ≤ ROOM_FOG_G`, scatter ≤ 1, clear-zone start ≥ 0.6. Verify: `npm test -- src/render/volumetricFog.test.ts` passes.
- [x] 3.4 **Click call site for D** (D19): in `session.ts`, change the `player:flashlight` handler to `(e) => roomAudio?.flashlightClick(e.on)`. Verify: `npm run typecheck` passes, together with D's `flashlightClick(on = true)` signature if D has landed. If not, leave a comment and do it after D lands.
- [x] 3.5 **Section C verification**:
  - Run `npm test -- src/render/flashlightRange.test.ts src/render/flashlight.test.ts src/render/volumetricFog.test.ts`.
  - Run `npm run typecheck`.
  - Browser checks, at High and Low quality:
    1. `jump=r11` or `jump=r08_attack`: aim at Okafor from 0.7 m and at a wall from 0.4 m. No white clipping, and the beam keeps its warm colour. Sweep the beam past a doorframe: no pop. Tune `NEAR_REF` here and record the value.
    2. `jump=r07`, looking through the medbay glass into the mist (and Episode 2 smoke if handy): the cone reads in the mist, and the haze in front of the camera no longer washes the view out.
  - Check frame time with `?memprobe&slot=scratch` or the debug stats: no measurable cost from the probe.

## 4. Section D: Flashlight clicks (item 9; Sonnet, medium effort)

Files D owns:

- `src/audio/sounds/player.ts`
- `src/world/demoRoomAudio.ts`
- `scripts/pickups-generate.ts`
- `public/assets/audio/player/flashlight-*.mp3` (new)
- `docs/audio-assets.md`

D must not edit `src/app/session.ts`. C makes the one-line call-site change in task 3.4.

- [x] 4.1 **Generate the clicks** (D19): following `docs/audio-assets.md`, extend `scripts/pickups-generate.ts` with an output directory per spec, and add `flashlight-on-{1,2}` and `flashlight-off-{1,2}` prompts (a tactile rubberised push-button, a single click; the on click crisp, the off click softer and lower). Generate them into `public/assets/audio/player/` with `npm run pickups:generate -- --id …`. Verify: the four files exist, are mono and trimmed, and the script's `--list` shows them.
- [x] 4.2 **Register and play** (D19):
  - Register `flashlightOn` and `flashlightOff` in `sounds/player.ts` `samples`, and keep the `click` spec.
  - Change `demoRoomAudio.flashlightClick(on = true)` to play `flashlightOn` or `flashlightOff` when `hasSound` reports it, and otherwise `click` on the `ui` bus.

  Verify: `npm test -- src/audio/audit.test.ts src/audio/soundAreas.test.ts src/audio/sounds.test.ts` passes.
- [x] 4.3 **Docs** (D19): in `docs/audio-assets.md`, update the `player.ts` row and the generator table so the pickups generator also covers the flashlight clicks in `public/assets/audio/player/`. `CREDITS.md` does not change, because the clips are generated. Verify: the doc names the new folder and sounds.
- [ ] 4.4 **Section D verification**:
  - Run `npm test -- src/audio/audit.test.ts src/audio/soundAreas.test.ts src/audio/sounds.test.ts`.
  - Run `npm run typecheck`.
  - Browser check, once C's task 3.4 has landed: `jump=r09`, press F on and off several times. You hear two distinct single clicks, with no double click. Then throttle the network or press F at once on load: the synth click still plays before the clips decode.

## 5. Integration

- [ ] 5.1 Once all four sections have landed, run `npm test` and `npm run typecheck`. Then play one full new game of Episode 1 through to the stinger with `?slot=scratch`, checking the browser items from 1.13, 2.8, 3.5 and 4.4 along the way.

## 6. Playtest follow-ups

- [x] 6.1 **Lab B intercom** (D21): `R03.json` `labb` `params.level` 1.76 to 1.1.
- [x] 6.2 **Drop blackout** (D23): in `drop.json`, `fade` to 1 with the lights off, and back to 0 with the emergency lights. A skipped drop ends clear.
- [x] 6.3 **Map terminal glow** (D23): `params.id` on the `map_station` props, and the map objectives highlight `prop:<id>`. `highlights.test.ts` covers it.
- [x] 6.4 **Flashlight up close** (D22): `nearScale` gets the 0.5 near factor. `flashlightRange.test.ts` covers it.
- [x] 6.5 **Flashlight clicks in levels** (D24): `playFlashlightClick` called from `session.ts` when there is no `roomAudio`.
- [x] 6.6 **R10 bulkhead** (D24): `openSfxFixed` in `doorAudio.ts` and `level.ts`, set on `D_R10_R11` with gain 1.5.
- [ ] 6.7 Browser check: Voss's scene loudness; the drop blackout and the lights returning; the three map terminals glowing as a whole; the flashlight on a close wall; the F clicks in R09; the R10 bulkhead heard from both sides.

### Status (2026-12-06)

- All implementation tasks landed: e1c689c (proposal), cc46b13 (B), bb46465 (A), b62cd4c (C), 3102200 (D), c7ab7ce (the blade voice now goes off at the arm sever rather than at the despawn).
- C tuned `NEAR_REF` to 2.6 m (not 1.6): at 1.6 and 2.2 m Okafor's coat still bloomed at 0.7–1.5 m. C also lets the probe pass through glass colliders.
- Full `npm test`: 2929/2933 pass with 2 failures, both outside this change (`voCatalog`: the unreferenced Episode 2 clip `wing_josh_split.mp3`; `episodeScreens.dom.test.ts`: the title credits list gains a `Back` entry). `npm run typecheck` fails only in other agents' uncommitted Episode 3 files (`session.ts` `reducedFlashing` / `checkpoint:reached`, `stairwellWiring.test.ts`, `stairwellChase.test.ts`).
- Still open, for the user's playtest: 1.13 (intro free walk, dawdle and skip; briefing; intercom loudness; R11 cell and dock glow, Giles's arms, the early-insert cut; R16 flicker), 2.8 (the R06 hunter's single shriek; R08 silence; a load after the ambush), 4.4 (listen to the four flashlight clicks; the on takes run 0.48 s), 5.1 (one full playthrough). Also audition `vent-crawl-1..3` (take 2 is quiet).
- [x] 6.8 Priya's death sounds and music (design D25): generate `body_glass_hit` and play it loud from the pane without the synthesized ring; `impale_backstab` on the down-stab; cut the roar's scream to 2.4 s; no `priya` layer after the attack starts, and remove the medbay `hold` layer; verify `npm test -- src/audio/medbayScore.test.ts src/ai/npcKills.test.ts`
- [x] 6.9 Blade creature footsteps (design D25): `src/audio/bladeSteps.ts` with `bladeSteps.test.ts`, wired in `src/ai/enemyGame.ts` with the floor's boot step and a low layer; verify `npm test -- src/audio/bladeSteps.test.ts`
