# Design

## Context

See proposal.md for why. What the engine does today (as of 560823f):

- The spine `W2` is two cells wide (x 82-90; cells are centred on `cell * 4`) and runs from z 50 to z 86. Its vault
  stretch is z 54-62: `D_W2_W5a` (bulkhead, locked) on the west wall at z 54-58 beside `W5a`'s glass at z 58-62, and
  `W5b`'s glass on the east wall at z 54-58 beside `D_W2_W5b` (bulkhead, locked) at z 58-62. The way north is `D_W1_W2`
  on the west wall at z 50-54 into
  the security lobby `W1`; it is a plain auto door (`closed`). The padded tube stands 0.35 m in from each wall up to
  1.5 m, then curves to the crown at 5.15 m. The cell south of `W5b`'s door on the east side, (22, 16) (x 86-90,
  z 62-66), has no door or window. The offices door `D_W2_W4` is at z 66-70 on the east wall, the lab's at z 74-78.
- `W5a` (Stalker Vault, x 74-82, z 54-62, 4 m) and `W5b` (Specimen Vault, x 90-102, z 54-66, 8 m) are empty, lit by
  one steady light each (intensity 3 and 8).
- Batch 47 (`ep02-synth-lab`) leaves Josh holding `batch47`, flag `wing_batch47_done`, objective `obj_wing_to_lab_b`
  pointing at `wing_vault_spine` (86, 0, 58), between the vault doors.
- The only flat overlays that take over play are the map and the terminal puzzle: `Game.openTerminal` pauses, frees the
  mouse and emits `game:terminal`; the session forwards it to the shell, whose menu hides; the screen closes with
  `game.resume()`. No readable document exists anywhere.
- The juggernaut (`render/fx/juggernaut.ts`) loads with a session only for a level with `r16_monster_reveal`, walks on
  its `CreatureGait` (`walk(path, speed)`, `standing`) and acts roars (`roar_walk`). The stalker (`render/fx/stalker.ts`)
  walks on its `HybridGait` (`prowl(points, speed)`, `active`); freight storage loads its own. Neither has a scenery
  mode.
- Room NPCs take a seat with `spot: sit_chair` only where a kit piece emits a `sit_chair` spot; the plain `chair` emits
  none. `office_desk` has wood or panel tops.
- `audio.play` takes `cutoff` (a low-pass) and `rate`; `SpeechManager.speaking()` says whether a line is playing.

## Goals / Non-Goals

**Goals:**
- The guard post, the two guards and the stop, ending in a state the breach change can start from (flag, event).
- A small, reusable readable-document mechanism, and the two papers on the desk.
- Both creatures seen pacing in dim vaults, and the juggernaut heard roaring, muffled, now and then.
- A jump to the walk up to the desk.

**Non-Goals:**
- The radio calls, Pruitt's death, sirens, blood, fire, the breach itself (`ep02-wing-breach`); the death; Jay's pass.
- A vault observation room (the guards only mention it), a model of Kerrigan's radio, a Batch 47 vial model.
- Creature AI, collision or reaction to the player behind the glass.

## Decisions

### D1. The guard post: east side, south of the juggernaut's door

The desk stands in cell (22, 16), the first stretch of east wall south of `D_W2_W5b` with no door or window, so it is
"beside the vault doors" and the guards look up the vault stretch, and the tunnel keeps 4.9 m of clear floor on the west
side (x 84.35 to the desk's front at 89.3). Josh, coming north from the lab, reaches the desk before the vaults: the
check is "nobody goes north of the vaults".

- `office_desk` at (87.95, 0, 64), against the plain wall cell (22, 16), rot 270 (its user side faces east, so the guards sit facing the spine and its modesty
  panel faces the tunnel), 1.8 m wide, with its monitor, no random papers, and a new `top: "white"` that paints the top
  and panel in the research palette's `sterileWhite` (D9 of the research-wing change: white like the rest).
- Two `chair`s behind it, facing west: Pruitt's at (89.0, 0, 63.55) with the new `seat: true` (it emits a `sit_chair`
  spot, seat 0.5 m, so a room NPC can sit in it), Kerrigan's empty at (89.05, 0, 64.6). A white mug.
- The sign-in clipboard and the specimen papers on the desk's spine-side edge as `document` props (D4).
- Anchors: `vault_desk` (the objective's target), `kerrigan_post` (86.85, 0, 62.6, facing south: Kerrigan stands at the
  desk's north end on the spine side), `kerrigan_stop` (85.65, 0, 65.0, facing south: where he steps out to),
  `josh_vaults_jump` (86, 0, 71.5, facing north).
- The research-wing change took out a box that stood here (its D3/D9 note); this is the desk it stood in for.

### D2. Two guards in Jay's body; new speakers `crew_kerrigan` and `crew_pruitt`

Room NPCs of `W2`: `{"id": "kerrigan", "look": "jay", "at": "kerrigan_post", "pose": "idle"}` and `{"id": "pruitt",
"look": "jay", "at": [89.0, 0, 63.55], "spot": "sit_chair"}`. Jay's look is the helmeted security uniform (`jay.glb`,
gender `m` in `src/data/cast/jay/body.json`), already resident in `research_wing` (both acts' bodies are pinned), so the
guards cost no extra model. Two helmeted guards in the same uniform read as a post, not as twins.

Speakers follow the `crew_<npcId>` rule (`npcIdForSpeaker`), so no `SPEAKER_NPC` entry is needed: `crew_kerrigan`
("Kerrigan") and `crew_pruitt` ("Pruitt") in `speakers.json`, with synth profiles for the fallback voice.

**Casting** (docs/voice-casting-standard.md: male voices, check the body's gender, one pinned model). Every prebuilt
voice is already used; none of the main cast's (Algenib, Charon, Orus, Rasalgethi, Iapetus, Fenrir, Alnilam, Leda,
Kore, Sulafat) is taken. Kerrigan gets **`Sadaltager`** (Gemini's "knowledgeable": even and settled; used only by
Episode 1's radio-only Launch Hall diver and an overheard Seed Lab tech), Pruitt **`Zubenelgenubi`** ("casual"; used only
by two overheard Episode 1 extras). Both on **`gemini-3.8-flash-tts`**, the model every speaker added since 2026-11-25 is
pinned to, which has no 10-a-day quota. [Proposed]

### D3. The stop (`wing_vaults_stop`), and the state it leaves

`src/data/episodes/ep02/sequences/wing_vaults.json`. A `W2` enter trigger across the whole tunnel just south of the desk
(`wing_vault_desk`, x 82.2-89.8, z 65.8-67.6) emits `wing:vault_desk`. The scene triggers on it, requires
`wing_batch47_done`, unless `wing_vaults_stopped`, so the guards ignore Josh before Batch 47.

1. Movement locks, look free, no interact. Kerrigan steps out to `kerrigan_stop` and looks at Josh; Josh's view turns
   to him.
2. Kerrigan stops him; Josh says where he is going; Kerrigan: nobody north until the Director signs off; Pruitt,
   from his chair: Director's orders; Josh: Voss asked for it; Kerrigan: wait here, I'll call it in.
3. Kerrigan walks back to his post and calls it in on his radio (said in person). Control returns. The objective
   `obj_wing_to_lab_b` completes (its leg, up the spine to the vaults, is done) and `obj_wing_vault_wait` ("Vault Desk:
   wait for the Director's clearance", target `vault_desk`) is set. Flag `wing_vaults_stopped`, checkpoint
   `cp_wing_vaults` ("Research Wing · Vault Desk").
4. Pruitt grumbles about the Director, the case and the observation room; Kerrigan: "Theo."; Pruitt: sitting quietly.
   Josh says nothing. Then the bus event `wing:vaults_waiting`.

The breach change starts from `wing_vaults_stopped` and `wing:vaults_waiting` (or `document:read`, D4) plus a wait. A
save loaded from the title past the stop emits `wing:vaults_waiting` again (`wing_vaults_restore`, on `game:mode`
playing from title, requires `wing_vaults_stopped`, unless `wing_breach`), so that change has the same hook after a
load.

**The way north.** `D_W1_W2` is authored `locked` (`unlockBy: script`) in `doors.json`. Nothing in Josh's act opens it:
the breach puts fire behind the lobby and sends him into freight. Its locked deny is the "wait" made physical, and an
authored state needs no restore after a load. The wing jumps and `jay_r16c` open it as before (`WING_DOORS`); Jay's
pass decides how it opens in his act (Open Questions).

### D4. Readable documents (`readable-documents`)

- **Data.** `src/data/episodes/<episode>/documents.json`: `{ "<id>": { "title": "...", "lines": ["...", ""], "kind"?:
  "form" | "memo" } }`. Episode content stays in the episode's folder (AGENTS.md "Where things live"); a document more
  than one episode uses would move to a shared `src/data/documents.json`, which the loader also reads. Ids are
  lower_snake and unique across files (`mergeDocuments`, as objectives). Validated by `src/data/types/documents.ts`; a
  test checks every `document` prop in every level names one that exists.
- **The prop.** Kit piece `document` (`src/world/kit/documents.ts`): params `doc` (id, required), `look` (`clipboard`,
  `sheet`, `papers`), `prompt` (default "Read"). It builds a small clipboard or a few sheets lying flat, and an `[E]`
  interaction over them that emits `document:open {id}`. The kit does not read the documents (pieces build before data
  is merged; the prompt is the prop's own).
- **Opening.** The session turns `document:open` into `game.openDocument(id)`, which does what `openTerminal` does:
  pause, free the mouse, emit `game:document {id}` (forwarded to the shell, whose menu hides on it). Pausing freezes the
  scene, its dialogue and its sounds while the page is up, so nothing is missed. A missing id warns and does nothing.
- **The overlay.** `DocumentScreen` (`src/ui/documentScreen.ts`, `src/ui/styles/document.css`): a sheet of off-white
  paper in the middle of a dimmed screen, the title on top, the lines below in a typewriter face with spaces kept (so a
  form's columns line up), a hint line "[E] / [Esc] Put it down". `E`, `Esc` or a click closes it (the key is stopped
  there so the game does not also see it and open the page again), plays `uiSelect`, resumes the game, emits
  `document:read {id}`. The session sets the flag `read:<id>` on it.
- **The two documents** (ep02, [Proposed] wording):
  - `wing_vault_signin`, "SPECIMEN VAULTS A/B · SIGN-IN", a clipboard: shift start for both guards (DK, TP), a
    scheduled feed, and "09:12 · HALE, D. · DIRECTOR'S INSPECTION · VAULTS A/B · DK" with no time out; then Kerrigan's
    note that the observation room was cleared at the Director's request.
  - `wing_vault_b_record`, "SPECIMEN RECORD · VAULT B", the papers: *Hadalophagus* sp. nov. "B-47" as its designation
    and nothing about what it is or where it came from (writing rule 5); containment notes in TAG's passive voice
    ("Feeding is to be carried out at 06:00 and 18:00 only.", "Staff are not to approach the glass.").

### D5. Scenery creatures (`scenery-creatures`)

- **Data.** A room may list `pacers`: `{ id, creature: "juggernaut" | "stalker", route: [anchor or point, ...] (at
  least 2), speed? (m/s, default 0.5), pause? ([min, max] s at the end of each lap, default [2, 5]), hiddenWhen? (a
  flag), roar? (D6) }`. Ids are unique per level; route anchors must exist; a test checks every route point lies inside
  its room's cells.
- **Walking.** The creature stands at the first point facing the second, walks the route as one path back to the first
  point (a loop, so it turns through corners rather than spinning on the spot), stands for a random pause, and walks it
  again. Two points make a back-and-forth. The rule (`PacingRoute`, `src/world/pacers.ts`) is pure and tested: given
  whether the body is standing, it says when to start the next lap.
- **Bodies.** `src/render/fx/pacerBodies.ts` adapts the existing creatures: the juggernaut (`Juggernaut`, plus a new
  `stand(at, yaw)` that shows it without the finale's walk; laps on `CreatureGait.walk`) and the stalker (`Stalker`,
  laps on `HybridGait.prowl`). They are loaded during the session's navmesh stage, beside the finale creature, only when
  the level lists a pacer of that kind, so `research_wing` loads one juggernaut and one more stalker (freight keeps its
  own), and no other level loads anything new. Their roots join the shader warm-up as the finale creature's does
  (session-loading, "Models are ready before they can be seen"). A model that fails to load warns and leaves its vault
  empty.
- **No AI, no collision.** The bodies are kinematic gait walkers on authored points inside the room; they add no
  collider and no nav agent, and nothing targets them.
- **Visibility and cost.** A pacer is drawn only while its room is (`level.roomVisible`), and its gait and rig run only
  then, so the vaults cost nothing from the far end of the wing.
- **Show and hide.** `pacer:show {id, show}` hides or shows one (the breach change hides the juggernaut's when its
  vault is found empty); `hiddenWhen` hides it while a flag is set, so a load after that moment keeps it hidden with no
  restore scene. A level reset clears the event's override.
- **The vaults.** `W5b`: the juggernaut on a 4-point loop (x 95.5-100, z 57.2-63.4), 0.45 m/s. `W5a`: the stalker on a
  4-point loop (x 76-80, z 55.8-60.4), 0.55 m/s. Both lights dimmed (`W5a` 3 to 0.9, `W5b` 8 to 2.2, a cold grey) and
  the vault fog thickened, so from the bright spine each creature is a shape moving behind the glass.

### D6. Muffled roars

A pacer's `roar`: `{ sounds: [...], every: [min, max] s, near: m, cutoff: Hz, rate: [min, max], gain }`. While the
pacer is shown and the player is within `near` of it, a clock counts down a random interval; when it runs out, the
roar plays only if no line has been spoken for 3 s (`speech.speaking()` null and the gap since it was last busy), else it
waits for that. The sound plays from the creature's head height at its place, through `audio.play` with the low-pass
`cutoff`, a slower `rate` (deeper), no wall occlusion (the cutoff already is the wall), on the `sfx` bus; and the
creature acts `roar_walk` if its rig has it, so a roar heard while it is in view is also seen. Pure timing in
`RoarClock` (`src/world/pacers.ts`), tested. The juggernaut's: `r16MonsterRoarBlackout` and `r16MonsterRoar`, every
25-45 s within 22 m, cutoff 420 Hz, rate 0.78-0.88. No new sound file: the low-pass and pitch are applied at play time.

### D7. Lines [Proposed]

Speaker; emote; the direction goes in the dialogue file (`src/data/episodes/ep02/dialogue/wing_vaults.json`).
- Kerrigan: "Hold it there, Doctor. Where are you headed?" (`wing_kerrigan_hold`)
- Josh: "Lab B. Dr. Voss is waiting for this." (`wing_josh_lab_b`)
- Kerrigan: "Not past the vaults, you're not. Nobody goes north till the Director signs off." (`wing_kerrigan_orders`)
- Pruitt: "Director's orders. Way above our pay grade, Doc." (`wing_pruitt_orders`)
- Josh: "It's one sample. She asked for it straight away." (`wing_josh_one_sample`)
- Kerrigan: "Then she'll understand. Wait here. I'll call it in." (`wing_kerrigan_wait`)
- Kerrigan (into his radio, in person): "Control, vault desk. I've got a Dr. Burrill for Lab B. Need the Director's
  sign-off." (`wing_kerrigan_radio`)
- Pruitt: "First he comes down with a case and kicks us out of our own observation room. Now this."
  (`wing_pruitt_case`)
- Kerrigan: "Theo." (`wing_kerrigan_theo`)
- Pruitt: "Sitting. Quietly." (`wing_pruitt_quiet`)

Writing rules kept: Josh hears about the case and says nothing (he never learns what was in it); nobody explains the
creatures; the only TAG voice is the specimen record's, in the passive.

### D8. Debug jump

| Jump | Lands | Flags | Also |
| --- | --- | --- | --- |
| `josh_vaults` | the spine 4 m south of the desk facing north (`josh_vaults_jump`) | through `wing_batch47_done` | `station_radio`, `batch47`; `obj_wing_to_lab_b` active; walking north into the desk's trigger starts the stop |

Story jumps also clear `obj_wing_vault_wait` and the `read:` flags of the wing's documents.

## Risks / Trade-offs

- [A paused overlay stops the world] → intended: nothing is missed while reading, as with the terminal. A scene that
  waits for the papers to be read listens for `document:read`, which fires on resume.
- [`Esc` closing the page] → the browser does not count `Esc` as a gesture, so the pointer may not lock again at once;
  the game's "click to continue" covers it, as after the terminal.
- [Juggernaut memory in `research_wing`] → one 7.7 MB model (on disk) more in Episode 2's level, plus a second stalker
  (1.5 MB); measured in the browser check (`?memprobe`) and recorded below. No other level changes.
- [Gait walkers have no collision] → their routes are authored inside the vaults, which nobody can enter while they
  pace (the vault doors are locked, script only).
- [`D_W1_W2` locked in Josh's act] → a wing jump opens it; the lobby is only reached from the north end in Josh's act
  by jumps. Jay's pass will need it opened (Open Questions).
- [Two guards with one face] → helmets; a second guard body or a visor variant is a polish item.

## Open Questions

- Should Pruitt sit and Kerrigan stand (built), or both sit until Josh arrives?
- Should the guards talk to Josh if he walks up before Batch 47 (built: they ignore him)?
- Should reading the papers count toward starting the breach, or only a wait after the stop? (Built: both hooks
  exist: `wing:vaults_waiting` and `document:read`/`read:<id>`.)
- How does `D_W1_W2` open in Jay's act (his pass is change 6)? Today only the jumps open it.
- Voices: Kerrigan `Sadaltager` and Pruitt `Zubenelgenubi` are first picks by description; listen and recast if
  either sounds wrong (a one-line diff in `voCast.ts` and a re-record of their lines).
- A proper vault observation room (where Jay later finds the open case) is not in the level yet.
