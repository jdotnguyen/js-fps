# Design

## Context

Every decision below comes from the user's Episode 1 playthrough and is confirmed. This design records where each one lands in the code and data, the current values, and how it holds up under skip, save/restore and parallel implementation. Step numbers are 0-based indices into a sequence's top-level `steps` array, as of foundation `2dcac8d`.

Files and current values:

- **Intro**: `src/data/episodes/ep01/sequences/intro_shift_change.json`, 98 top-level steps.
  - Steps 0–58: the dock.
  - Step 59: one big `parallel` with four branches:
    - Jay's on-rails `playerWalkTo` to `anchor:kitchen_stand` via `intro_jay_kitchen` (timeout 45), then the radio.
    - The squad's banter and walk to the counter, then waits on `trigger:commons_enter` and `intro:kitchen_panned`, then Bram's lines.
    - The Commons pan, on `trigger:commons_enter`: credit 4, `episodeCard`, pan, `intro:kitchen_panned`.
    - The dock guard's `return_to_desk`.
  - Steps 62–67: Bram serves the mugs. Steps 68–97: Priya, the coffee `npcOffer`, and the end.
- **Briefing**: `briefing_gallery.json`, 37 steps.
  - Steps 7–12: `brief_heins_door`, a duplicate catch-up, `doorState D_R02_R03 locked ifAllIn R03` and `sfx click`.
  - Steps 14–17: the pump gag.
  - Step 34: `doorState D_R02_R03 closed`.
- **Lab B intercom**: `rooms/R03.json`, a `pa_speaker` prop with `params: { intercom: "labb", sources: "R04", level: 2.2 }`. `src/world/level.ts:1170` already reads `params.level` per intercom, and `src/audio/intercom.ts:167` multiplies it into the output gain (`INTERCOM_FX.level` 1.15 × level). Medbay (`R07.json`) has no `level`, so 1.
- **Blade voice**:
  - `src/audio/bladeVoice.ts`: every shown, live blade body (`BLADE_BODIES`, `src/actors/humanoid.ts:234`) shrieks every 2.6–4.2 s, at gain 4.5, carry 6 m, range 32 m.
  - `src/ai/huntShrieks.ts`: burst shriek (2.5 s gap) and lunge shriek.
  - Both are wired in `src/ai/enemyGame.ts:128–198`.
  - `flood_elite` (the R10 door-pry elite, `r09_flood_shambler`) is a blade body.
- **R10 ambush**: `action_tunnel.json` sequence `r10_ambush`.
  - Step 6 spawns the elite at `anchor:r09_pry`.
  - Step 41 is `npcSever`.
  - Step 47 walks it back to `anchor:r09_flood_shambler` (R09, 24.4/−1.2/48.2).
  - Step 49 is `flood_okafor_03`, `wait:false`.
  - Only `valve_turn` step 7 and `r10_ambush` step 6 spawn the elite. `NpcDirector.reset()` (`src/ai/npcs.ts:864`) removes every scripted spawn on load and restart, and `flood_restore` spawns nothing.
- **R11**: `action_climax.json` `r11_power_bay`.
  - Steps 35–39: turn, `say r11_giles_phase2_battery wait:false`, `wait 0.35`, `npcAnim giles point hold 4.2`, `waitFor dock:powered`.
  - Step 44: `r11_giles_05`.
  - The `hush` step (`actions.ts:1025`) only ducks buses through `gameHost.hush`. It cannot end a line.
  - `SpeechManager.stop(id)` (`src/dialogue/speech.ts:337`) can end one, but no sequence step reaches it.
- **R16**: `r16_arrival_finale` step 23 is `playerFrame target anchor:r16_concourse_look duration 3.8 wait:true`, and the flicker starts at step 24.
- **Objectives**:
  - `opt_map_*` (`objectives.json`) have only `area`. Map stations come from `level.json` `mapStations`: `hydro_map` R12a, `dive_map` R13a, `admin_map` R14a, `commons_map` R02. They are built in `src/game/guidance.ts` `buildStations` as groups named `mapStation:<id>`.
  - `obj_r11_phase2` targets and highlights the dock.
  - The spare cell is the `power_cell` prop with `params.id: "r11_spare_cell"` (`rooms/R11.json` ~203). Picking it up emits `cell:held {held:true}` (`src/world/kit/transitPuzzles.ts:673`). It is not an inventory item, so `holds()` (`inventory.satisfies`) never sees it.
- **Flashlight**:
  - `src/render/flashlight.ts`: `SpotLight(0xfff1dc, 70, 24, 26°, 0.55, 2)`.
  - ACES and bloom (threshold 0.85, intensity 4) in `src/render/post.ts`.
  - The fog shader (`src/render/volumetricFog.ts:503–506`) gives the flashlight `nearClear = smoothstep(0.6, 1.8, t)` and HG `g = 0.38` (room lights 0.22).
  - `Level.collectFogLights` passes `flashlight.intensity` as the fog light's strength.
- **Flashlight click**:
  - `session.ts:2364` → `demoRoomAudio.flashlightClick()` → `engine.play('click', { bus: 'ui', gain: 0.5 })`.
  - `click` is the procedural double click in `src/audio/sounds/player.ts`.
  - Door audio (`doorAudio.ts`) and 7 sequence `sfx` steps also use `click`, so it must stay.

## Goals / Non-Goals

**Goals:**

- Make the ten fixes the user decided on, with skip, save and restore behaving as they do today.
- Split the work into four sections whose file sets do not overlap.

**Non-Goals:**

- Reopening any of the user's decisions: the cut lines, the shriek policy, keeping the flashlight colour.
- Re-recording VO or trimming any mp3.
- Editing `scripts/vo-takes.json`, which is a generation record.
- Moving or sharing any Episode 1 level file.
- Changing the medbay intercom, the colour of the squad's flashlights, or tone mapping.

## Decisions

### D1. Dock trim

- **Step 36, Okafor's walk-in loop:** drop `say intro_giles_01`. The loop keeps `intro_okafor_01` and `intro_jay_03`.
- **Steps 43–48:** the arch result becomes `"pass"`, and `archAlarm` becomes `archPass` at `anchor:arch`. Remove the four `say` steps (`intro_guard_05`, `intro_giles_alarm_01`, `intro_okafor_alarm_01`, `intro_guard_06`). Steps 42 and 49–51 stay: Giles walks into the arch, the guard attends, and Giles moves on to `post_giles`.
- **Before step 52 (`intro_okafor_03`):** insert `{ "do": "npcLookAt", "npc": "okafor", "target": "npc:giles", "turn": true }`. Okafor walks off right after, which ends the look. Add `npcLookAt okafor none` only if a playtest shows him still twisted toward Giles on the walk.

The dock now reads: "Still on that door since four?" / "Since three." / the guard passes everyone / "Kitchen. Before he gets worse."

### D2. Free walk from the booth to the Commons, re-locked at the Commons door

- **Hand-back:** after `intro_okafor_03`, Bram's staging (steps 53–55) and credit 3 (step 57), the intro hands control back.
  - Replace step 58 (`playerFrame heading`) with `playerFrame` (clear).
  - Then `playerControl { move: "free", look: "free", weapons: false, interact: false, flashlight: false }`.
- **Why the door:** Jay can only leave the R01/R01w checkpoint area through `D_R01_R02` into the Commons, because `D_dock` stays locked. So the free stretch is bounded.
- **Re-lock:** when Jay enters the Commons (`trigger:commons_enter`), the sequence locks him again. The pan, Bram, Priya and the `npcOffer` keep working as they do now. Only the corridor walk changes.
- **Rejected alternative:** leaving him free through the kitchen beat would break the pan, the speaker shots and the framed `npcOffer`.

Step 59 is restructured as one `parallel`:

- **Squad branch:**
  - The four walk lines `intro_giles_04`, `intro_jay_05`, `intro_giles_05`, `intro_giles_06`. The PA step and its flag are removed (D5).
  - Okafor and Giles walk to the counter via `intro_okafor_counter` / `intro_giles_counter` at 1.45 m/s, then `lean_back`.
  - If Jay is out of earshot, Jay's reply drops and the conversation goes on (`dialogue-channels`, "Jay answers the conversation he can hear").
- **Player branch:**
  1. `waitFor trigger:commons_enter timeout 45 flag intro_jay_in_kitchen`.
  2. `playerControl { move: "locked", look: "clamped", weapons: false, interact: false, flashlight: false }`.
  3. A `parallel` of:
     - (a) `playerWalkTo anchor:kitchen_stand speed 1.45 timeout 20 wait` with no `via`. The player walk follows the nav graph from wherever he is.
     - (b) The pan, which first waits for Jay to come in: `if intro_jay_in_kitchen is false → waitFor trigger:commons_enter timeout 20 flag intro_jay_in_kitchen`. Then credit 4, `episodeCard`, the left/sweep/Bram `playerFrame` steps (unchanged), `setFlag intro_kitchen_panned`, `emit intro:kitchen_panned`, `playerFrame speaker`.
  4. `radio tag_fm_01 at anchor:radio`, then `setFlag radio_place commons`.
- **Guard branch:** `npcTask dock_guard return_to_desk`, unchanged.

The `R01.json` walk `intro_jay_kitchen` stays in the data. `src/world/dockCheckpoint.test.ts:173` still checks its clearance, and it does no harm.

### D3. Dawdling, skipping and saving during the free walk

- **Dawdling:** after 45 s without entering the Commons, the player branch takes control and walks Jay to `kitchen_stand` (D2 step 3). The pan fires as he crosses `trig_commons_enter`. If that never happens, the pan's own 20 s wait runs out and the scene continues. The existing blocked-walk snap (`playerWalkTo` timeout → `placePlayer`) still guarantees he ends at `kitchen_stand`.
- **Skipping:** the intro stays `skippable: true` while Jay is free, the same pattern `briefing_gallery` uses for its free-roam skip. Space is both jump and `skipCutscene`. A tap does not fill a 1.5 s hold. With skip assist on, a second press cancels, as in the briefing. Skip fast-forwards the waits, so the end state is unchanged. `intro.test.ts` adds a "during the free walk" skip point.
- **Saving:** `interact: false` blocks the save station, the radio, the notice board and the coffee machine while Jay is free. No manual save can be made mid-intro. Checkpoints are only `cp_intro` at the end.
- **Bars:** no letterbox bars show while Jay is free. `barsOn` needs `onRails`, so this is automatic.

### D4. A silent kitchen beat, with Bram serving during the pan

- **Cut lines:** `intro_cook_01`, `intro_giles_09`, `intro_okafor_06`, `intro_cook_03`, `intro_okafor_10`, `intro_giles_15`. Their `say` steps go, along with the old coffee-brew re-pour loop that was only there to cover `giles_09`/`okafor_06`.
- **Bram's service** starts once the squad is at the counter and Jay has entered the Commons. It runs in parallel with the pan:
  - `npcAnim cook idle`
  - `npcMoveTo cook anchor:cook_turn_okafor wait`
  - `offer_mug` → `okafor lean_back_mug`
  - `npcMoveTo cook anchor:cook_serve_giles via cook_to_giles speed 1.55 wait`
  - `offer_mug` → `giles lean_back_mug` → `setFlag bram_coffee_served`
  - `okafor/giles drink`
  - `npcMoveTo cook anchor:cook_stand`
- **Why during the pan:** the pan ends on Bram (`playerFrame npc:cook`), so it lands on him mid-service. With no lines left, a silent serve after the pan would add about 4 s of dead air.
- **Priya** enters (current steps 68–71) once the pan has landed and `bram_coffee_served` is set.
- **Priya's exchange:**
  - Kept: `intro_priya_01`, `okafor_07`, `priya_02`, `okafor_08`, `priya_03`, `priya_05` with the `npcOffer`, `jay_08`, `priya_06`, `okafor_09`.
  - Cut: `intro_giles_10`, `intro_priya_04`, `intro_giles_11`, `intro_giles_14`.
- **Unchanged:** `bram_coffee_served` is still set, on a watch and on a skip, because `data/cast/bram/motion.json` reads it. Bram's `offer_mug`/`lean_back_mug`/`drink` animations stay.

### D5. The quarantine PA leaves the intro, but the line stays

- Remove the `say pa_quarantine_01 fixture pa_walk` step and `setFlag pa_quarantine_played` from the walk.
- `pa_quarantine_01` is still used by `rounds_pa_repeat` (`rounds.json:697`), `src/dialogue/debug/voicesPage.ts`, `scripts/vo-generate.ts`'s audition batch and `src/script/quiet.test.ts:244`. So the dialogue line stays.
- Nothing reads `pa_quarantine_played` except `intro.test.ts:79` (update it) and the spec.
- The rounds PA becomes the only play. `quiet.test.ts` still asserts one play, and needs no change.

### D6. Briefing

- **Remove steps 7–12:**
  - `say brief_heins_door`
  - the duplicate `squadCatchUpIn`/`npcMoveTo` pair, which steps 4–6 already cover right after `brief_heins_01`
  - `doorState D_R02_R03 locked ifAllIn R03`
  - `sfx click at door:D_R02_R03`
- **Remove** `brief_heins_04` and `brief_giles_02`.
- **Keep** `brief_heins_03` ("…Giles...") and `brief_giles_01` ("Let me guess. Ring three pump."). The line flows straight into `brief_heins_05`, so no VO trim is needed. On the walk, `intro_giles_06` (the ring-three pump noise) also stays and sets up that exchange.
- **Keep step 34** (`doorState D_R02_R03 closed`) as a harmless guard. It no longer unlocks anything, but it pins the end state the spec and `briefing.test.ts` expect.

Does anything later depend on `D_R02_R03` having been locked by the briefing? No:

- The drop seals it itself with `ifAllIn R03` (`drop.json:138, 152, 326`).
- `action_restore` reseals it on `drop_started`.
- `rounds`, `commons` and `quiet_restore` never set it.
- No checkpoint falls inside the briefing (`cp_briefing` is its last step), so no save holds it locked.
- The tests that name it test either the sealing logic with their own steps (`gather.test.ts`, `action.test.ts:243–276`) or geometry (`glassVisibility`, `bodyModelRange`, `doorSign`, `slice01.test.ts:253`).
- `briefing.test.ts` changes: the "does not lock him out" test becomes "the briefing never locks the gallery door", and the end check stays `closed`.

### D7. Which cut lines are deleted from `slice01.json`

The rule: delete a line when no file references it except `scripts/vo-takes.json` and its own mp3. `vo-takes.json` is the append-only generation record (voice-playback, "Shipped clips can be traced to their model"), so it is history, not a use. Leave it and the mp3s as they are. `public/assets/vo/` is outside the audio audit, and the voices debug page lists an orphaned clip under "unreferenced".

- **Delete:** `intro_giles_01`, `intro_guard_05`, `intro_guard_06`, `intro_giles_alarm_01`, `intro_okafor_alarm_01`, `intro_cook_01`, `intro_cook_03`, `intro_okafor_10`, `intro_giles_15`, `intro_giles_10`, `intro_priya_04`, `intro_giles_11`, `intro_giles_14`, `brief_heins_door`, `brief_heins_04`, `brief_giles_02`.
- **Keep, though unplayed:** `intro_giles_09` and `intro_okafor_06`. `scripts/vo-generate.ts:359–360` uses them in the `audition_giles_okafor` batch, whose `pick` throws on a missing id.
- **Keep:** `pa_quarantine_01` (D5).
- **Docs:** `docs/voice-casting-standard.md` mentions `brief_heins_door` as accent-pinning history. Leave it.
- **Specs:** the stale examples in the voice-playback spec (`intro_cook_01`) and the intro-sequence spec are updated by this change's deltas.

### D8. `map:<stationId>` highlights and targets

- **References:** a new reference kind, `map:<stationId>`, works both as a `highlight` and as an objective `target`. A target is needed as well as a highlight because `highlights.test.ts` requires each highlight to be in its target's room, and a bare `area` target aims at the area's nearest room. That may not be the room that holds the station.
- **Rejected alternative:** new anchors in R12a/R13a/R14a. They would duplicate positions `level.json` already holds.
- **Code changes:**
  - `src/data/types/objectives.ts`: `HIGHLIGHT_REF` and the target regexes accept `map`.
  - `src/data/highlights.ts`: `HighlightHit.kind` gains `'map'`. `highlightHits` matches `level.mapStations[].id` and uses the station's `room`. `targetRoom` resolves `map:`. `highlightPropRefs` is unchanged, since it only handles `prop:`.
  - `src/game/guidance.ts`:
    - `buildStations` keeps each station group in a `Map<id, Group>`.
    - `highlightSourceOf('map:<id>')` returns `{ room: station.room, parts: [], live: [group] }`.
    - `targetOf` resolves `map:` to the group's world position. `targetRoomsOf` already falls back to `roomAt`.
- **Data:** `opt_map_hydro` → `target`/`highlight` `map:hydro_map`; `opt_map_dive` → `map:dive_map`; `opt_map_admin` → `map:admin_map`. Each keeps its `area`, `startOn` and `completeOn`.
- **Contract test:** the existing "every Episode 1 highlight resolves to exactly one piece, in its target room" test covers the new kind. Add a validator case for a bad `map:` reference.

### D9. Lab B intercom

Change only the data: `rooms/R03.json` intercom prop `params.level` goes from 2.2 to 1.76 (0.8×, about −1.9 dB). This uses the per-intercom gain that already exists, so `INTERCOM_FX.level` and the medbay intercom are untouched. No test is added: it is a tuned value. Check it in the browser.

### D10. Turning the blade voice on per scene with a flag

- **The flag:** the constant voice runs only while the game flag `blade_voice` is `true`.
  - `r10_ambush` sets it right after spawning the elite (after step 6), and clears it before the elite is despawned (D12).
  - In `src/ai/enemyGame.ts`, `bladeVoice.update` runs only when `d.game.flags['blade_voice'] === true`. Otherwise it calls `bladeVoice.reset()`, so the first shriek after turning on comes within `BLADE_FIRST_SHRIEK`.
  - `BladeVoice` gains an `enabled` argument or flag, so its test can cover the gate.
- **Why a flag and not a new sequence step:** a flag is pure data, `setFlag` already exists, and checkpoint flag restore covers loads.
- **Load safety:** `r10_ambush` takes no checkpoint and its save stations are unreachable, so no save can hold `true`. A death during the ambush restores `cp_valve`'s flags. A contract test checks that `r10_ambush` is the only sequence that sets `blade_voice` true, and that it sets it false later in the same sequence.
- **Default silence:** every other blade appearance (the drop, R06, R08 Priya, `valve_turn`) is silent by default and keeps its scripted one-shots: `creatureScreamFar`, `creatureSeverShriek`, `creatureCharge*`.
- **Docs:** update the `bladeVoice.ts` header comment.

### D11. The hunter shrieks once, as it rises

- **The change:** `HuntShrieks.cue` returns a sound only for the first `burst` cue per enemy id since `reset()`, and never for `lunge`. The hunter's first burst is the one it breaks into straight out of its landing (`enemy.ts:486–492`, `burstNow`), so this is the "drop and get up" shriek. `reset()` already runs on restart (`enemyGame.ts:102`).
- **Supersedes** blade-creature-aggression D8.
- **The lunge sample is retired, because the audio audit fails on an unused sample:**
  - `bladeShriekLunge`, its registration in `src/audio/sounds/creatures.ts`, its priority line in `src/audio/engine.ts:121`, its two manifest entries in `scripts/creatures-generate.ts:396–398`, and the files `public/assets/audio/creatures/blade-shriek-lunge-{1,2}.mp3`.
  - Run `npm run creatures:generate -- --loudness` so `creatureLoudness.json` drops them.
  - `SHRIEK_SOUNDS` loses its `lunge` entry.
  - The coil test in `src/ai/hunt.test.ts` is rewritten to assert that no lunge shriek plays.

### D12. The elite escapes into the vents

In `r10_ambush`:

- **Step 47:** retarget it to a new R09 anchor west of the porthole's view, `r09_escape` (around `x 20`, on the sump floor). Keep speed 2.5.
- **After step 49 (`flood_okafor_03`) and its 0.8 s wait:**
  1. `npcMoveTo r09_flood_shambler to anchor:r09_vent_exit whenUnseen:true`, an off-stage spot in R09. It is placed the moment Jay cannot see it, or at once on a skip.
  2. `despawn r09_flood_shambler`.
  3. `setFlag blade_voice false`.
  4. `emit r10:elite_vented`.

  If `npcMoveTo … whenUnseen` does not hold the step until the NPC is placed, use a `wait`/`waitFor` on that placement, or on a short timeout, so the despawn never pops it in view. Check this in `src/ai/npcs.ts` before writing the steps. The session's cosmetic-hit hooks (`session.ts:1785, 1795`) already return early when `npcs.actor('r09_flood_shambler', false)` is missing.
- **The vent trail** is a new sequence, `r10_vent_escape`, in `action_tunnel.json`:
  - Trigger: `event r10:elite_vented`, `once: true`. It is separate so `r10_ambush` ends as soon as it does now. `action.test.ts`'s playthrough waits at most 12 s for it to end.
  - Steps: alternating `sfx ductBang` and `sfx ventCrawl` at three new ceiling anchors in `rooms/R09.json`, `r09_duct_a` → `r09_duct_b` → `r09_duct_c`. They run from near the R09–R10 door (x ≈ 28) west toward x ≈ 12, at ceiling height (y ≈ 1.6–2.0 above the R09 floor, with `floorY` −1.2).
  - The whole trail lasts at most about 6 s, with gain falling from about 1.6 to 0.6. Sequence `sfx` is never occlusion-muffled (`docs/audio-assets.md`), so distance alone carries it away.
- **The new sound:** `ventCrawl` is about 3 ElevenLabs takes of 1.5–2.5 s each. Prompt: a creature scrabbling and crawling inside a sheet-metal air duct, claws scraping and thumping, muffled, moving away. Add the entries to `scripts/creatures-generate.ts` (output `public/assets/audio/creatures/vent-crawl-{n}.mp3`) and register them in `src/audio/sounds/creatures.ts` next to the vent-escape clips. The background load is fine, and no fallback is needed. The trail plays well over 20 s after R10 is reached, long after background decoding. A take that is somehow still not decoded plays nothing, and the duct bangs still carry the trail.
- **Save and restore:** after `r10_ambush` the elite exists nowhere. A load or restart runs `NpcDirector.reset()`, which removes scripted spawns. Only `valve_turn` and `r10_ambush` spawn it, and both are past `valve_done`/`ambush_done` or replay from `cp_valve` in full, despawn included. `flood_restore` spawns nothing.
- **Test:** a new `src/script/r10Escape.test.ts`, with its own minimal host like `intro.test.ts`, covers four things:
  - the ambush ends with a despawn of the elite
  - `r10_vent_escape` fires
  - a skip mid-ambush still despawns the elite and clears `blade_voice`
  - no sequence that runs on a `game:mode` restore spawns `r09_flood_shambler`

### D13. A carried power cell counts as held for objectives

- **The gap:** the spare cell is a prop, not an inventory item.
- **The fix:** `src/game/guidance.ts` tracks a set of carried props. It is `power_cell` while the last `cell:held` payload said `held: true`, and it is cleared on `level:reset`. Guidance checks objectives with `holds(id) = d.holds(id) || carried.has(id)`.
- **Rejected alternative:** a `power_cell` entry in `items.json` would show in the inventory UI and need giving and taking.
- **Data:** `obj_r11_phase2` becomes `target anchor:r11_spare_battery`, `highlight prop:r11_spare_cell`, `targetWhenHeld { item: "power_cell", target: "anchor:r11_battery_dock", highlight: "prop:r11_battery_dock" }`.
- **Contract test** in `highlights.test.ts`: every `targetWhenHeld.item` is an `items.json` id or a carried-prop id that guidance knows (exported `CARRIED_PROPS`).
- **To check:** `level.highlightSource('prop:r11_spare_cell')` must return a source for a `pb.dynamic` prop. If it does not, return its live root. Once the cell is collected its root is hidden, and the objective has already swapped to the dock by then.

### D14. Giles's arms during the battery line

- Remove step 37 (`wait 0.35`) and step 38 (`npcAnim giles point hold 4.2`).
- Right after the turn (step 35), add `npcAnim giles idle`. He has been in `typing` since step 6, and `idle` puts his arms at his sides while he talks.
- The later `npcAnim giles typing` (step 42) stays.

### D15. A new `stopLine` sequence step

- **Why:** `hush` only ducks buses and needs an explicit `off`. `stopSequence … speech:true` calls `stopAll()` and would also cut any squad bark or hint.
- **The step:** `{ "do": "stopLine", "line": "<id>" }`.
  - `src/script/actions.ts` adds the action.
  - `src/script/host.ts` adds `stopLine?(line: string): void`.
  - `src/script/gameHost.ts` maps it to `d.speech.stop(line)`.
  - A line that is playing ends with its subtitle, and a queued one is dropped. If the line is neither, nothing happens. On a skip, nothing happens either, because speech is already stopped.
- **In `r11_power_bay`:** `say r11_giles_phase2_battery wait:false` → `waitFor dock:powered` → `stopLine r11_giles_phase2_battery` → `completeObjective` and the rest. `r11_giles_05` then starts as soon as its own step runs, after the existing 0.85 s wait.
- **Tests:** a new `src/script/stopLine.test.ts` covers stopping a playing line, dropping a queued one, and doing nothing for an unknown or finished line. The `action.test.ts` host gets a `stopLine` stub, and its playthrough wait on `'npc npcAnim giles point'` becomes a wait on `event cell:enable`.

### D16. The R16 flicker starts 1 s earlier

`r16_arrival_finale` step 23 becomes `wait:false`, followed by `{ "do": "wait", "s": 2.8 }`, then the existing step 24. The pan keeps its 3.8 s and finishes during the first flicker. Jay's backing walk (step 27) starts 1 s earlier with it. Nothing else depends on the pan having finished.

### D17. Close-range flashlight dimming

- **New module, `src/render/flashlightRange.ts`:**
  - `nearScale(d)`: 1 for `d ≥ NEAR_REF`. Below that, `(max(d, NEAR_MIN) / NEAR_REF)²`.
    - `NEAR_REF` starts at about 1.6 m and is tuned in the browser.
    - `NEAR_MIN` is 0.5 m.
    - With decay 2, the light on the centre surface (`I·s/d²`) is capped at its value at `NEAR_REF` for `d ≥ NEAR_MIN`, and the dimming never rises as `d` falls.
  - `FlashlightRange`: it probes about 10 times a second (`PROBE_INTERVAL` 0.1 s, in scene time). It smooths exponentially, faster when dimming (τ ≈ 0.08 s) than when brightening (τ ≈ 0.2 s), so there is no single-frame pop.
- **The probe:** one ray from the camera along the view, as the beam's centre.
  - It hits `CollisionWorld.raycast` (static boxes and closed doors, up to the light's 24 m) and the vertical cylinders of `npcs.solidBodies()` (the squad and NPCs, the same circles the player collides with). The hit height is limited to 0–2 m above the body's floor.
  - It takes the nearest hit. With no hit, the scale is 1.
  - Rejected: depth read-back, which stalls the GPU, and a full mesh raycast, which is too costly.
- **Wiring:**
  - `Flashlight` gains `setRangeProbe(fn)`. `update()` sets `light.intensity = intensity × level × range.scale`.
  - `src/app/session.ts` (~line 1107) wires the probe to the world collision and `npcs`.
  - The debug GUI slider still sets the base `intensity`.
- **Unchanged:** colour (`0xfff1dc`), angle, penumbra, decay and the shadow settings.
- **Fog:** `collectFogLights` keeps reading `flashlight.intensity`, so the beam's fog glow also dims against a near wall. That is acceptable, because a beam stopped by a wall 1 m away lights little mist.
- **Tests:** `flashlightRange.test.ts` asserts the bound, monotonicity, full strength beyond `NEAR_REF`, the probe throttle, and that smoothing never jumps more than a set fraction in one frame. The existing `flashlight.test.ts` keeps passing with no probe set, scale 1.

### D18. Less forward scatter from the player flashlight in fog

- **Constants:** move the flashlight's fog parameters out of the GLSL into an exported `FLASHLIGHT_FOG` in `volumetricFog.ts`, injected into the shader source as today's `MAX_FOG_LIGHTS` is.
  - `g` goes from 0.38 to about 0.12.
  - The clear zone goes from `smoothstep(0.6, 1.8, t)` to about `smoothstep(1.0, 3.0, t)`.
  - A flashlight scatter scale of about 0.6 multiplies `lit` for the flashlight term only.
  - Room lights keep `g` 0.22, as `ROOM_FOG_G`.
- **Bound test** in `volumetricFog.test.ts`: `FLASHLIGHT_FOG.g ≤ ROOM_FOG_G`, scatter ≤ 1, clear-zone start ≥ 0.6 m.
- **Browser check:** the look itself is checked in the browser.

### D19. Separate on and off clicks

- **New samples:** `flashlightOn` and `flashlightOff`, about 2 ElevenLabs takes each. Prompt: a tactile rubberised push-button on a heavy flashlight, a single firm click in the hand. The "on" press is crisper, and the "off" press is softer and lower. No double click.
- **Generator:** add them to `scripts/pickups-generate.ts`, the generator for `player.ts`'s short one-shots. It already trims leading silence and levels to one loudness. Give its specs an output directory, so these write to `public/assets/audio/player/flashlight-{on,off}-{n}.mp3`.
- **Registration:** register the samples in `src/audio/sounds/player.ts` `samples`.
- **Playback:** `demoRoomAudio.flashlightClick(on = true)` plays `flashlightOn`/`flashlightOff` when `hasSound`, and otherwise the procedural `click`. `click` stays for doors and sequences.
- **The one call-site change:** `session.ts:2364` becomes `(e) => roomAudio?.flashlightClick(e.on)`. Section C owns that line, because Section C owns `session.ts`. Until it lands, the default `on = true` keeps every press audible.
- **Docs:** update the `player.ts` and generator rows in `docs/audio-assets.md`. `CREDITS.md` does not change, because these are generated clips and the doc requires credits only for clips from elsewhere.

### D21. Lab B intercom quieter

The `labb` intercom in R03 drops from `level` 1.76 to 1.1, so Voss's scene is not drowned. The global `INTERCOM_FX` overdrive stays as it is.

### D22. Closer flashlight dimming

`nearScale` gains a second factor: 0.5 at or inside `NEAR_HALF` (1.3 m), eased by smoothstep to 1 at `NEAR_REF`. It stays continuous and never rises as the surface nears, and the cap of D17 still holds. Colour is untouched.

### D23. Map terminals glow as a whole, and the drop blackout is black

- **Map glow:** an objective's `map:<stationId>` highlight draws guidance's small 0.9x0.7 panel, which is only a sliver of the terminal the player sees. The three map objectives now highlight `prop:<id>` on the room's `map_station` prop (`hydro_map_station`, `dive_map_station`, `admin_map_station`, set as `params.id`). Their `target` stays `map:`. The highlight table already keeps geometry for `prop:` refs the objective tables name.
- **Drop blackout:** at the Lab B lights-off moment the screen fades to black (`fade` to 1 over 0.03 s); when the emergency lights return, `fade` goes to 0 over 0.05 s. The black screen hides the mist, so the R04 fog volume is left alone (the `lab-wing` "Lab B floor mist" requirement says no sequence changes it, and `fogVolume` is not available to sequences). Audio and subtitles are unaffected. A skip runs both ends of the pair, so it ends clear.

### D24. Flashlight clicks in levels, and the R10 bulkhead heard from both sides

- **Clicks:** `roomAudio` only exists in the demo room, so levels played nothing. `session.ts` now calls `playFlashlightClick(audio, on)` (`src/audio/flashlightClick.ts`) when there is no `roomAudio`, with the demo room keeping its own call so there is no double click. The samples decode in the ordinary gameplay load.
- **Bulkhead:** a door param `openSfxFixed: true` plays the `openSfx` clip with no position, so occlusion cannot mute it from one side. `D_R10_R11` sets it, with `openSfxGain` 1.5 (was 5.5 positional).

### D20. File ownership across the four sections

Each file belongs to one section, as listed at the top of each section in `tasks.md`. The overlaps are resolved like this:

- `src/app/session.ts` belongs to C, including D19's one line.
- `src/script/action.test.ts` belongs to A. B writes its R10 assertions in the new `r10Escape.test.ts`. B may run `action.test.ts` but does not edit it.
- `src/audio/engine.ts` belongs to B (D11).
- `docs/audio-assets.md` belongs to D. B's new clip falls under the existing "Creature movement" generator row, so B needs no doc edit.

### D25. Priya's death sounds, her music, and the blade creature's footsteps (playtest 2026-12-06)

- **Pane impact.** The thud and crack when she hits the window is `body_glass_hit`. Its recording was never generated,
  so a stand-in played. It is generated now, asking for a low thud and a sharp crack with no ring, and raised to full
  level. It plays at gain 8 from the point on the pane. The synthesized `glassThud` layered under it rang like a bell,
  so it is gone.
- **Down-stab.** It plays the `impale_backstab` hit, as the first stab does.
- **Roar.** The far scream is cut to 2.4 s (a new `s` on a kill `sfx` event), so it no longer runs over the hit.
- **Music.** Her motif never returns after the attack starts. No cue from `kill:impale` on raises the `priya` layer,
  and the slowed `hold` layer and the aftermath's high glass tones are removed. The aftermath is the drone alone.
- **Footsteps.** The blade creature steps whenever it moves (`src/audio/bladeSteps.ts`): once per 0.8 m covered, and
  never when it is placed. Each step is the player's boot step for the floor under it, pitched down. A low-passed copy
  an octave lower sits under it for weight. The level is set by ear: gain 0.42 walking and 0.55 running, with the low
  layer at 1.8 times that. The Stalker's claw steps were tried first and rejected by ear.

## Risks / Trade-offs

- **A free walk can let Jay outrun the squad.** The pan and lock then happen before they reach the counter. Bram's service waits for them, and Priya waits for the service, so the order holds. Mitigation: playtest a sprint and a dawdle.
- **`trig_commons_enter` might be missed.** The box is 3.4 m by 3.4 m inside the door, so a hug of the wall should not miss it. If it does, the 20 s pan wait and the `kitchen_stand` snap still finish the intro.
- **`whenUnseen` might not block until the NPC is placed.** Verify (D12). Otherwise the despawn could pop in view.
- **The flashlight probe misses thin geometry** such as railings and props without colliders, and enemy bodies. That is accepted: the clipping the user reported was walls and squadmates. Enemies can be added later through `director.list` if it shows up.
- **A dimmed beam also dims its fog contribution near walls.** Accepted (D17).
- **Removing the lunge shriek clips** touches the generator manifest and the loudness manifest. `stalkerAudio.test.ts` reads that manifest only for Stalker files.
- **Two unplayed dialogue lines stay** (`intro_giles_09`, `intro_okafor_06`) so the audition script keeps working.

## Migration Plan

Nothing to migrate.

- A save made before this change holds no `pa_quarantine_played` that anything reads.
- A save made before or during a briefing cannot hold `D_R02_R03` locked, because there is no mid-briefing checkpoint.
- `blade_voice` is absent, and so off, in every existing save.

## Open Questions

None. Implementers record designer choices in their sections:

- `NEAR_REF`
- the fog constants
- the vent anchor positions and gains
- whether Okafor needs an explicit look reset
