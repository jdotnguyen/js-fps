# Proposal

## Why

Episode 2's story (docs/characters.md, amendments of 2026-11-30 to 2026-12-04) has Josh run the TAG bio-synthesizer in
the research wing's synthesis lab and make **Batch 47**, after Neil Ashby shows him the machine. The previous change
(`ep02-josh-arrival`) ends with Voss on the radio asking him to do exactly that and an objective pointing him to the
lab, but the lab is empty of story: a generic `synth_tech` stands at the bench, and the chem puzzle runs only in its
sandbox (`sandbox/chem-puzzle.html`). The in-world `chem_synthesizer` prop is the sandbox's 3D machine with its
callbacks left as no-ops. This change is the second of six that build Episode 2's story (the arrival, **the synthesis
lab**, the vault checkpoint, the breach, Josh's death, Jay's pass).

## What Changes

- **Neil Ashby in the synthesis lab.** `W3`'s generic `synth_tech` becomes Neil: the NPC `freight_sci_a` with his own
  body (`freight_sci_a`, the scientist freight's Cutscene 1 later drags off) and voice (`crew_freight_sci`). His
  subtitle name becomes "Neil" (it is the same man in freight's cutscene, whom Josh has met by then).
- **Neil meets Josh.** When Josh first walks into the lab (after Voss's call has finished), Neil comes over, friendly
  and a little too talkative, walks him to the BS-03, tells him how it works in two lines, and goes back to his bench.
  Six short lines for Neil, two for Josh.
- **The chem puzzle is playable in the level, in 3D.** Using the BS-03 (`E`) glides the camera into a close-up of the
  machine, as the chem-synthesizer spec describes, without a flat overlay and without leaving play: the player aims the
  crosshair at the machine's 3D switches and clicks them (or presses `1`-`4`, `R`), and `E` or the machine's Back switch
  glides back out. The prop gets an id, an `[E]` prompt that shows only while the machine is ready, and the flags that
  say when it is ready and when it is done; its sounds are the registered chem samples, played from the machine.
- **One variant per playthrough.** The machine loads one of the pool's three batches, picked once per playthrough and
  kept in the flags, so a checkpoint reload or a load brings back the same batch.
- **Batch 47.** Solving it plays the synthesis (the drain into the reactor, the chem sounds), then the camera glides
  back, Josh takes Batch 47 (new key item `batch47`), flag `wing_batch47_done`, checkpoint `cp_wing_batch47`. Neil
  reacts, Josh radios Voss, and Voss answers on the radio: bring it straight up to Lab B, the train is north past the
  lobby. A new objective (`obj_wing_to_lab_b`) sends Josh north up the spine to the vault stretch, where the next
  change's guards stop him.
- **Dressing.** A few blockout props finish the lab's clusters (labware and a mug on Neil's bench, a door sign over
  the door to the spine), kept white.
- **Debug jumps** `josh_lab` (in the lab's doorway as Josh walks in, the arrival done) and `josh_batch47` (Batch 47 made
  and carried, by the lab door facing out to the spine). The wing and freight jumps also count the lab meeting as
  played, so Neil stays at his bench and the BS-03 is ready where they land.
- **VO** for every new line with the cast's existing voices (Neil `Fenrir` on 3.8, Josh `Iapetus` on 3.1, Voss `Leda`
  on 3.8). Neil's acting profile is widened from "bled out" (freight) to the man himself, since the profile goes into
  every prompt.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `chem-synthesizer`: the machine is played in the level: in-world close-up, its readiness and completion read from
  flags, one variant per playthrough, its sounds from the machine.
- `research-wing`: Neil in the lab, the lab meeting, Batch 47 and Voss's answer, the objective north, the new jumps.

## Impact

- Code: `src/world/kit/chemSynth.ts` (id, flags, interaction, handle, sounds), a new `src/game/chemStation.ts` (pure
  rules: state from flags, the variant, the keys), a new `src/app/chemOperate.ts` (the close-up: camera, aim, input,
  prompt), `src/app/session.ts` (wiring, body hidden while operating, the jumps), `src/ui/hud/playerHud.ts` (an
  operating prompt).
- Data: `research_wing`'s `rooms/W3.json`, `rooms/W2.json` (anchors, Neil, props), `src/data/items.json` (`batch47`),
  `src/data/episodes/ep02/objectives.json`, `src/data/episodes/ep02/sequences/wing_lab.json`,
  `src/data/episodes/ep02/dialogue/wing_lab.json`, `src/data/episodes/ep02/sequences/wing_arrival.json` (one emit at
  the end of Voss's call), `src/data/dialogue/speakers.json` (Neil's name), new VO clips in `public/assets/vo/`,
  `scripts/lib/voCast.ts` (Neil's profile).
- Docs: `docs/PLAYTEST.md` (the new jumps, the lab), `docs/voice-casting-standard.md` (Neil's row, the new lines).
- Episode 1: untouched. `src/data/episodes/ep02/episode.json` stays `comingSoon`.
