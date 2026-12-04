# Design

## Context

See proposal.md for why. What the engine does today (as of 52601a8):

- `W3` (Synthesis Lab, cells x 23-25, z 19-20: x 90-102, z 74-82) holds the BS-03 (`chem_synthesizer`, at (101.25, 78)
  against the east wall, facing west), a centre bench with Neil's `work_bench` spot (`w3_scientist`, (95.5, 77.8)), and
  clusters on the north and south walls (27 props). Its door `D_W2_W3` is on its west edge at z 74-78, beside the
  glass at z 78-82.
- The `chem_synthesizer` kit piece builds the sandbox's `BioSynthesizer3D` on its own bench, rotated to face -Z like
  every kit prop, ticking its idle animation. `onSound`, `onSolved` and `onExitRequested` are no-ops, it has no id and
  no interaction, and the variant is a fixed param. In Node it builds the bench alone.
- The sandbox's close-up frames the machine from 1.2 m in front of it (fov 56) and drives it by raycast clicks with a
  free cursor and keys `1`-`4`, `R`, `Esc`.
- In the game, losing pointer lock while playing pauses (`Game`), and `Esc` always releases it. The terminal puzzle
  pauses the game and opens a flat screen (`TerminalPuzzleScreen`). The flat chem overlay `ChemPuzzleScreen` exists but
  nothing opens it.
- Freight's cutscene camera (`freightCam`, session.ts) overrides the camera after the player has set it. Player
  control has a `clamped` look mode (`clampLook`, a cone around a point).
- `crew_freight_sci` (subtitled "Scientist") speaks through the NPC `freight_sci_a` (`SPEAKER_NPC`), which freight's
  Cutscene 1 spawns and despawns. A spawn replaces any NPC already holding that id (`NpcDirector.create`).
- Voss's call (`wing_voss_call`) starts as Josh enters the spine and runs about 15 s; the spine walk from the dock
  decontamination door to the lab door is about 12 m.

## Goals / Non-Goals

**Goals:**
- Neil in the lab, meeting Josh, and the chem puzzle playable there the way its spec describes (3D close-up).
- Batch 47 made, carried and saved; Voss's answer; an objective north.
- One variant per playthrough, stable across checkpoint reloads and loads.
- Jumps for the lab beat and for Batch 47 done.

**Non-Goals:**
- The vault desk, the guards, the breach, Neil's radio call to freight, Josh's death, Jay's pass (later changes).
- A model of the Batch 47 vial in Josh's hand (blockout: the item and its toast).
- The flat `ChemPuzzleScreen`: left as it is (unused), since the 3D close-up is built.
- Changing the puzzle's rules or its three batches.

## Decisions

### D1. Neil is the NPC `freight_sci_a`, a room NPC of `W3`

`W3`'s `synth_tech` becomes `{"id": "freight_sci_a", "look": "freight_sci_a", "at": "w3_scientist", "spot":
"work_bench"}`. Using freight's id, not a new `neil`, keeps one speaker → one NPC (`SPEAKER_NPC` is unchanged), so his
lines come from his body in the lab and from his body in freight; and since a spawn replaces an NPC with the same id,
freight's Cutscene 1 takes him out of the lab as it spawns him in freight, which is the story (he goes to hide there).
A second id (`neil`) with a nearest-of pool was considered: the voice director remembers the pooled choice
(`pooledVoice`), so Neil's freight lines would keep coming from the lab body.

`speakers.json`: `crew_freight_sci`'s name becomes "Neil". Freight's two lines then read "Neil: Please... help...
me..." — right, since Josh met him an hour before. [Proposed]

### D2. The BS-03 in the level: a handle, flags and an interaction (kit piece)

New params on `chem_synthesizer`: `id` (default `bs03`), `pool` (default `ep02_josh_synth`), `readyFlag` and
`doneFlag` (story flags; none = never ready), and the existing `variant` (what it shows before a variant is chosen).
W3's machine: `{"id": "bs03", "readyFlag": "wing_lab_met", "doneFlag": "wing_batch47_done"}`.

The piece keeps a small handle on the machine's root (`userData.chemSynth`): its id, pool, flags, its state (`idle`,
`ready`, `solved`), its variant, `set(state, variant)` (loads the batch, solved or not) and hooks the session fills in
for `solved` and `exit`. It registers an `[E]` interaction on its bench, "Operate the bio-synthesizer", enabled only
while the handle is `ready` and not being operated, which emits `chem:operate {id}`. The machine's sound cues play
from the machine as `world:sfx` (`pb.soundAt`) with the chem samples (`chemHover`, `chemPour`, `chemReset`,
`chemEqualized`, `chemSynthesize`, `chemComplete`). `level:reset` puts it back to `idle` on its param variant. In
Node (no canvas) there is no machine, so no handle and no interaction, as today.

### D3. The state follows the flags (`src/game/chemStation.ts`)

The pure rules, unit-tested:
- `chemStateFor(flags, readyFlag, doneFlag)`: `solved` if the done flag is set, else `ready` if the ready flag is set,
  else `idle`.
- `chemVariant(flags, id, random)`: the variant in flag `chem_variant_<id>`; if it is missing, one is picked (0-2) and
  stored there.
- `chemKeyAction(code)`: `Digit1`-`Digit4` and the numpad → the four pours (as the sandbox: 1 = 1→2, 2 = 2→1,
  3 = 2→3, 4 = 3→2), `KeyR` → reset, `KeyE` → back.

Each frame the session syncs every handle to its state and variant (a few flag reads), except while it is being
operated. So a checkpoint reload, a load, a jump, or the lab scene setting `wing_lab_met` all bring the machine to the
right state with no restore sequence. When the puzzle is solved, the session sets the done flag itself and then emits
`chem:solved {id, variant, moves}`, so the machine never drops back to `ready` while the scene that follows runs, and
the scene triggers on the event.

**The variant** is picked the first time a level with a machine is played (the first frame the flags lack it) and is
kept in the flags, so it is saved with every checkpoint after that, including `cp_wing_spine`, and a New Game picks
again. Debug jumps leave it alone. ("Seeded" in the brief: it is random once and then fixed, which is what the
chem-synthesizer spec's "randomly from the pool" and "per playthrough" ask.)

### D4. The close-up stays in play (`src/app/chemOperate.ts`)

The spec asks for the camera to glide into the 3D machine without a flat modal. In the game the mouse cannot be freed
without pausing (`Esc` and any pointer-lock loss pause), so the close-up keeps pointer lock and aims with the
crosshair instead of a cursor:

- **Open** (`chem:operate`): push control `{move: locked, look: clamped, weapons: false, interact: false, flashlight:
  free}`; turn the player's view onto the machine's face (`lookAt`, 0.4 s) and clamp it to a 60° cone around it; hide
  the player's body.
- **Camera.** After the player and freight's camera have set it, the camera eases (rate 6.5/s, smoothstep, as the
  sandbox) from the eye to the close-up: 1.2 m in front of the machine's face at its gantry height, scaled by the
  player's fov so the machine fills the view as in the sandbox at 56°. The player's yaw and pitch offsets from the
  machine's centre turn the close-up camera by the same angles, so the crosshair sweeps the control deck.
- **Aim.** A ray from the camera through the screen centre picks the machine's hit meshes (`setHoveredMesh`); the
  hovered switch lights and ticks as in the sandbox. The prompt line reads `[Click] <switch>` or `[1-4] pour · [R] reset ·
  [E] step back`.
- **Input.** The fire button clicks the hovered switch; `1`-`4`, `R` and `E` work as D3 (window key listeners while
  operating and playing). `Esc` pauses as everywhere in the game, and the close-up is still there on resume (a
  difference from the sandbox, where `Esc` steps back). `E` or the Back switch glides out, unless liquid is moving.
- **Solved.** The machine drains into the reactor and turns cyan (the sandbox's synthesis), then after 1.65 s the
  camera glides back. The done flag is set and `chem:solved` emitted at the moment it completes (D3).
- **Close** at once on death, a restart or load, quitting, or a level reset.

Nothing of the sandbox page is imported but the machine itself, which the kit already builds.

### D5. The lab meeting (`wing_lab_meet`)

`src/data/episodes/ep02/sequences/wing_lab.json`. Trigger `room:entered` `W3`, requires `wing_decon_done`, unless
`wing_lab_met`.
- The synthesis-lab objective completes. Neil looks up at Josh.
- If Voss's call is still running, the scene waits for its end (`wing_voss_call` now emits `wing:voss_call_done` as its
  last step), so the two never talk over each other.
- Movement locks, look free. Neil walks over to meet Josh by the door (`neil_greet`), greets him, Josh answers, Neil
  introduces himself; then Neil walks to the BS-03 (`neil_synth`, beside it) while Josh walks to its front
  (`josh_synth`, 1.1 m from it, `playerWalkTo` with a timeout), and his view turns onto the machine.
- Neil explains it in two lines; Josh answers; Neil says he'll be at his bench and walks back to it
  (`w3_scientist`, settling into `typing`). Control returns, flag `wing_lab_met` (the machine becomes ready, D3), and
  the objective "run Batch 47" points at the machine (`bs03_target`).

### D6. Batch 47 (`wing_batch47`)

Trigger `chem:solved` with `id: bs03`. Completes the objective; waits while the camera glides back; gives `batch47`;
checkpoint `cp_wing_batch47` ("Research Wing · Synthesis Lab"); Neil turns to Josh and reacts; Josh calls Voss on the
radio; Voss answers on the radio; objective `obj_wing_to_lab_b` ("Research Spine: take Batch 47 north to Lab B") with
its target the spine between the two vault doors (`wing_vault_spine`, (86, 0, 58)).

Flags added to the shared vocabulary: `chem_variant_bs03` (the batch), and the planned `wing_lab_met` and
`wing_batch47_done`.

### D7. Lines [Proposed]

Speaker; emote; the direction goes in the dialogue file.
- Neil: "Oh! Hi. You must be Dr. Burrill." (`wing_neil_hello`)
- Josh: "Josh. Dr. Voss said you'd show me the synthesizer." (`wing_josh_neil_hello`)
- Neil: "Neil. Neil Ashby. Sorry, you're the first new face down here in weeks. It's this way." (`wing_neil_name`)
- Neil: "So, the BS-03. Three chambers. Get them all level with the line and it synthesizes." (`wing_neil_machine`)
- Neil: "It only pours into the next chamber over. Five moves if you're clever. I usually take nine." (`wing_neil_valves`)
- Josh: "Three years on this catalyst. I think I can manage." (`wing_josh_batch`)
- Neil: "I'll be at my bench. Shout if it bites." (`wing_neil_bench`)
- Neil: "Look at that colour. Batch 47. Congratulations, Doctor." (`wing_neil_done`)
- Josh (into the radio, so local): "Dr. Voss? It's Josh. Batch 47's done." (`wing_josh_radio_done`)
- Voss [radio]: "Already? Oh, that's wonderful. Bring it straight up to Lab B. The train's north, past the lobby."
  (`wing_voss_lab_b`)

Writing rules kept: nobody says what the catalyst is for or what Lab B studies; Josh is eager and grateful; Neil is
friendly and talks a little too much.

### D8. Debug jumps

| Jump | Lands | Flags | Also |
| --- | --- | --- | --- |
| `josh_lab` | `W3` just inside its door, facing into the lab (`josh_lab_jump`) | through `wing_voss_called` | `station_radio`; `obj_wing_synth_lab` active; the lab meeting starts as he lands |
| `josh_batch47` | `W3` by its door, facing out to the spine (`josh_batch47_jump`) | through `wing_batch47_done` | `station_radio`, `batch47`; `obj_wing_to_lab_b` active; the BS-03 shows its finished batch |

Every story jump now also clears `batch47` and the three wing objectives' flags. The wing and freight jumps add
`wing_lab_met` to the arrival's flags they set, so the lab meeting does not play where they land, Neil stays at his
bench and the BS-03 is ready.

### D9. Dressing

`W3`'s clusters stay as they are; additions on Neil's bench (a tray, an amber vial, his white mug) and a `door_sign`
(light style) over the door to the spine. Blockout quality.

## Risks / Trade-offs

- [Aiming with the crosshair is not the sandbox's free cursor] → the cone is wide enough for the whole control deck and
  the hovered switch lights; keys `1`-`4`/`R` work without aiming. A free-cursor mode would need the game not to pause on
  pointer-lock loss (Open Questions).
- [The camera leaves the player's eye] → the body is hidden and movement locked while operating; the player stays
  where they pressed `E`, so a save made then puts them there.
- [Room NPC id shared with freight's spawn] → intended (D1); a freight jump replaces him as before.
- [Voss's call and Neil's greeting] → the meeting waits for the call's end (D5).
- [Gemini quota on Josh's model, 3.1: 10 requests a day] → his three lines are one request; if it fails, `audio: null`
  and listed open.

## Open Questions

- Should the close-up free the mouse (a true cursor, as in the sandbox)? It needs a "cursor" play state that does not
  pause on pointer-lock loss.
- Should `Esc` step back out of the close-up rather than pause?
- A Batch 47 vial model in the reactor to take, and in Josh's hand?
- Does Neil stay at his bench until the breach (built), or go to the offices?
- Neil's name on the freight subtitles: "Neil" (built) or keep "Scientist" there?
