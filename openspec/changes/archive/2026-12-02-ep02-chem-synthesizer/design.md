# Design

## Context

Episode 2's prologue follows newly hired Lab B scientist Josh Burrill during Port Intake before the station blackout. To establish his scientific craft before any combat, he calibrates Batch 47 of his multi-year hydrothermal vent-enzyme catalyst on a TAG benchtop synthesizer. The puzzle needs mathematically guaranteed readability (5 moves, zero dead ends, 3 distinct silhouettes across playthroughs) and a high-craft 3D presentation that stays grounded in the world rather than obscuring it behind a flat 2D dialog.

## Goals / Non-Goals

- **Goals:** Pure, unit-tested 3-vial state machine with 3 verified 5-move variants; an authored 3D TAG Bio-Synthesizer BS-03 hero prop in a layered Port Intake Bio-Prep 02 lab bay sandbox; smooth `[E]` camera zoom with direct raycast 3D hardware interaction; realistic ElevenLabs studio audio integrated into the repo's sound registry.
- **Non-Goals:** Placing the Port Intake room inside Episode 2's final level graph or scripting Josh's full arrival dialogue (tracked separately).

## Decisions

**1. Adjacent-only water-jug math with zero dead ends.** Under pour-to-limit rules (`min(src, cap[dst] - dst)`), reaching `(G, G, G)` requires the smallest cylinder's capacity to equal `G` (`total / 3`). Exhaustive BFS search selected three distinct silhouettes — ascending (`30/50/80` from `20/10/60`), descending (`90/50/40` from `60/20/40`), and center-bottleneck (`50/30/70` from `10/30/50`) — each with an exact 5-move optimum and 0 dead-end states, enforced by unit tests in `src/game/chemPuzzle.test.ts`.

**2. In-world 3D camera zoom over a 2D modal.** Pressing `[E]` smoothly eases the camera into macro framing of the physical BS-03 console while unlocking the pointer to raycast directly onto 6 spring-animated 3D push-buttons (`POUR →`, `← POUR`, `POUR →`, `← POUR`, `RESET`, `BACK`). A standalone DOM overlay (`src/ui/chemPuzzle.ts`) is retained for fallback/headless UI tests, while the primary interactive experience lives fully in 3D (`src/sandbox/chem/synthesizerModel.ts`).

**3. Shared height scale and 3D laser calibration sightline.** All three borosilicate cylinders rest on one stainless deck with a unified meters-per-mL scale, and a horizontal 3D cyan laser beam mounts at `target * meterPerTick` alongside explicit numeric LCD readouts so players read both the target value and physical alignment at a glance.

**4. Authored PBR kit, custom liquid shaders, and disciplined post-processing.** Separated materials (`materials.ts`), `onBeforeCompile` sloshing liquid and scrolling pipe-flow shaders (`shaders.ts`), hero assembly (`synthesizerModel.ts`), and layered lab room (`labRoom.ts`, reusing Episode 1's `lab_cabinet.glb` and `gas_cylinder.glb`). Lighting uses a single 1024px shadow spot, tuned PMREM (`0.42`), ACES Filmic tone mapping (`0.92` exposure), and threshold-`1.25` `UnrealBloomPass` to keep glass, amber liquid, and LCD text crisp within desktop render budgets (~250 draw calls, ~24.5k tris).

**5. Natural-dynamics ElevenLabs audio via `chemSynth` area.** `scripts/chem-generate.ts` calls ElevenLabs `eleven_text_to_sound_v2` (`mp3_44100_128`) following the `threejs-audio-generator` workflow, preserving natural stereo dynamics and settling tails without destructive brickwall limiting. Assets register in `src/audio/sounds/chemSynth.ts` and play through separate `ui`, `sfx`, and `ambience` Web Audio gain buses.

## Risks / Trade-offs

- **Draw calls before level integration:** The sandbox scene runs ~250 draw calls (within desktop budget). Before placing the lab bay inside a full Episode 2 level, static room tiles and bench trim should merge per-material through `src/world/kit/merge.ts`.
- **Sandbox-only dev route:** Like other sandboxes under `sandbox/*.html`, `/sandbox/chem-puzzle.html` is served by `npm run dev` and excluded from production bundles.
