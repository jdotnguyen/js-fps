# Proposal

## Why

Episode 3 currently stops at a 1-cell stub (`B01_entry`) outside the north exit of The Conservatory while `ep03/episode.json` remains `"comingSoon"`. Completing the final Episode 3 stretch—the Ocean Glass Skybridge, Director Hale's flooding booth climax, the Surface Relay oscilloscope terminal, upgraded pressure-glass crack rendering, and ambient-only credits—delivers a full end-to-end playable Episode 3 scaffolding ready for browser verification and a later holistic Episode 3 polish pass.

## What Changes

- **Glass-crack shader & overlay upgrade:** Upgrade `src/render/glassCrack.ts`, `src/world/kit/glassCracks.ts`, and the `glass_cracks` kit piece so large ocean/observation panes render pane-wide procedural laminated stress fractures with Fresnel internal-reflection edges and progressive damage stages (`intact`, `hairline`, `cracked`, `critical`, `shattered`, `breached`) instead of scattered circular decal stamps—improving both Hale's window breach and Episode 2's `W5b` vault glass while preserving localized `gore.ts` impact cracks.
- **Ocean Glass Skybridge & Relay Dome rooms (`deck: 8, y = 32 m`):** Extend `src/data/episodes/ep03/levels/stairwell/` straight north from `B01_entry` with `B01_skybridge` (24 m ocean-glass tunnel with 270-degree abyssal views, exterior floodlights, fish, and deep-sea pressure groans), `D_B01_H01`, `H01_relay_gallery` (Okafor & Giles side with Signal Lock terminal, CCTV feeds, and readable logs), and `H02_hale_booth` (Director Hale's sealed booth behind observation glass, backed by exterior ocean glazing and a rising `standing-water` `WaterBody`).
- **Fresh Signal Lock terminal & readable documents:** Introduce a new interactive CRT oscilloscope terminal (`src/game/signalLock.ts`, `src/ui/signalTerminal.ts`) for locking onto and severing Tokyo's `1.9 s` carrier hold and flushing the 7 queued distress packets, alongside fresh Episode 3 readable documents (`src/data/episodes/ep03/documents.json`, including a `kind: "map"` skybridge schematic, Hale's override/security logs, and Okafor's `"approved, pending"` records).
- **Hale confrontation & charred Stalker flood climax:** Add `src/world/setpieces/relayClimax.ts` and `src/app/relayClimaxWiring.ts` staging the confrontation with cold/defensive Director Hale (who fractures into panic when Okafor calls out Topside's *Halcyon* abandonment), the charred, wounded Stalker bursting into `H02`, progressively cracking and shattering the exterior ocean window, violently flooding `H02` via `WaterBody.setLevel` + pressurized spray/shards/sparks/sub-bass audio, dropping Hale's local lock on the Relay Console, launching the exterior distress buoy, and stranding Okafor and Giles alive upstairs for Episode 4.
- **Dialogue VO & playable ambient-only credits:** Author `src/data/episodes/ep03/dialogue/skybridge_relay.json` and record VO via `--ids` on each speaker's pinned model (`engineer`/`medic` on `2.5-flash`, `director` on `3.1-flash`); add `src/data/episodes/ep03/credits.json`, a unique ambient-only `CreditsScene` (`relay_buoy` — pure deep-sea/dome ambient carry, zero music, menu theme held silent), playtest jumps, and flip `src/data/episodes/ep03/episode.json` to `"status": "playable"`.

## Capabilities

### New Capabilities
- `skybridge-relay`: Episode 3's Ocean Glass Skybridge (`B01_skybridge`), Relay Gallery (`H01_relay_gallery`), Director Hale's flooding booth (`H02_hale_booth`), charred/wounded Stalker ocean-window breach climax, Episode 3 readable documents, and stranded Relay Dome ending handoff.
- `signal-lock-terminal`: Interactive retro CRT oscilloscope terminal that tunes carrier frequency/phase to drop an administrative hold (`1.9 s` Tokyo uplink) and flush queued distress packets, with keyboard, mouse, and Xbox controller support.

### Modified Capabilities
- `level-kit`: Upgrade `glass_cracks` to pane-wide procedural laminated stress-fracture rendering with Fresnel internal-reflection edges and progressive crack/breach stages while keeping all fracture geometry strictly within the pane bounds.
- `end-credits`: Add Episode 3's ambient-only credits with its own unique `relay_buoy` scene (pure ambient ocean/dome audio carry, no music, menu theme held silent) and exact third-party asset attribution.

## Impact

- **Rendering & kit:** `src/render/glassCrack.ts`, `src/world/kit/glassCracks.ts`, `src/world/kit/slice.ts`, new `src/world/kit/skybridge.ts`, `src/world/registry.ts`.
- **Level data & setpieces:** `src/data/episodes/ep03/levels/stairwell/` (`level.json`, `doors.json`, `B01_entry.json`, new `B01_skybridge.json`, `H01_relay_gallery.json`, `H02_hale_booth.json`), `src/world/setpieces/relayClimax.ts`, `src/world/setpieces/index.ts`, `src/app/relayClimaxWiring.ts`, `src/app/session.ts`.
- **UI & simulation:** `src/game/signalLock.ts`, `src/ui/signalTerminal.ts`, `src/ui/styles/` (oscilloscope CRT styles), `src/data/episodes/ep03/documents.json`.
- **Narrative, VO & credits:** `src/data/episodes/ep03/dialogue/skybridge_relay.json`, `public/assets/vo/*.mp3` (recorded via `--ids`), `scripts/vo-takes.json`, `docs/voice-casting-standard.md`, `src/data/episodes/ep03/episode.json`, `src/data/episodes/ep03/credits.json`, `src/cinematic/relayBuoy*.ts`, `src/app/creditsScenes.ts`, `src/main.ts`, `src/data/creditsUsage.test.ts`.
- **Unrelated edits left untouched:** Any in-flight sibling changes (`add-xbox-controller-support`, `lean-test-suite`, `ep01-playthrough-audit`, etc.).
