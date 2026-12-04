# Proposal

## Why

In `research_wing`, the Stalker slaughters the two telemetry analysts (`petrakis` and `hartley`) inside `W4` Research Offices while `D_W2_W4` stays locked in Josh's act, and in Jay's act `D_W2_W4` unlocks—making Jay the only one who can actually step inside. Right now, however, `D_W2_W4` itself is clean next to the bloodied window, and `W4` holds nothing for Jay to find inside. Covering `D_W2_W4` in blood to draw Jay in and knocking over an archive bookshelf inside `W4` lets optional spilled TAG files uncover the deeper story spine: that the Stalker and Juggernaut came from TAG's earlier dead stations (`Anvil`, `Meridian`, after `Kessler Deep`), that the Day -17 Warm Core (`C-04`) is what caused Lab B's outbreak (and made both vault creatures react across the station), that TAG rigged Josh's grant rejections around `B-47`, and that station telemetry is streaming live to Tokyo HQ while distress relays are held.

## What Changes

- **Blood-drenched `D_W2_W4` doorway.** Once `wing_office_dead` is set, smear and spatter heavy blood across `D_W2_W4`'s sliding glass leaves, frame, and threshold (matching `w4_glass` beside it, as if an analyst threw themselves at the locked glass door during the Stalker's attack), turning `D_W2_W4` into a clear visual draw from the Spine.
- **Fallen archive bookshelf in `W4`.** Add a `fallen` (toppled) variant to `bookshelf` (`src/world/kit/slice.ts`) and a `folder` look to `document` (`src/world/kit/documents.ts`). In `W4`, an upright archive `bookshelf` stands intact before the breach (`hiddenWhen: "wing_office_dead"`) and lies crashed onto the floor afterwards (`shownWhen: "wing_office_dead"`), spilling restricted TAG folders and papers across the floor around it (`shownWhen: "act_jay"`).
- **Optional archive objective (`opt_wing_archives`).** Add a non-required objective in Jay's act (`"Research Offices: search the spilled archive files"`, `required: false`) that activates when Jay approaches `W4` / enters the Spine (or opens `D_W2_W4`) and completes once he reads the spilled archive files, playing one quiet reaction line from Jay (`wing_jay_archives`) and saving `cp_wing_jay_archives`.
- **Three spilled TAG lore documents (passive voice, Writing Rules 4 & 5 intact):**
  1. **`wing_vault_transfers` (`SPECIMEN CUSTODY · INTER-SITE LEDGER`):** Tracks TAG's three prior stations—`Kessler Deep` (`0 live recoveries · tissue archive retained`), `Anvil` (`1 live blind acoustic specimen -> transferred to Thalassa Vault A`), and `Meridian` (`1 live 5.1 m specimen designated "B-47" -> transferred to Thalassa Vault B`)—explaining why Thalassa's two-deck vaults and `06:00` feedings predate Voss's lab work.
  2. **`wing_core_segregation` (`MEMORANDUM · SAMPLE C-04 SEGREGATION`):** Confirms Trench Survey Core `C-04` (*"14.8 °C above ambient on recovery; dive team not recovered"*) was routed to **Lab B (`Dr. L. Voss`)** for culture and kept strictly segregated from Vaults A & B, with a logged telemetry note (`10 MAR · O. PETRAKIS`) that both vault specimens stopped feeding and stood pressed against their north bulkheads facing Lab B the morning Lab B's culture entered the coolant loop.
  3. **`wing_b47_acquisition` (`EXTERNAL ACQUISITION · PROJECT B-47`):** Records that `Dr. J. Burrill`'s external grant submissions (*Halvard*, *Northern Research Council*) were declined through affiliated review panels so his hydrothermal catalyst work could be acquired under `"Batch 47"` for `B-47` / `C-04` thermal stabilization.
- **Live Tokyo HQ telemetry screen on `W4`'s racks.** Add a readable `screen` document (`wing_tokyo_uplink`) on `W4`'s `hardware_rack` / telemetry console under the existing `VAULT TELEMETRY · CLEARED STAFF ONLY` sign showing `SURFACE DISTRESS RELAY: ADMINISTRATIVELY HELD` alongside `TELEMETRY & CCTV UPLINK (TOKYO): ACTIVE`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `research-wing`: Adds blood across `D_W2_W4` after the `W4` breach, places the upright-then-fallen archive `bookshelf` in `W4`, adds the optional `opt_wing_archives` objective, the three spilled TAG archive documents (`Kessler Deep`/`Anvil`/`Meridian` custody, `C-04` Warm Core segregation & vault resonance, `Project B-47` grant routing), the live Tokyo uplink rack readout, Jay's reaction line, and load/jump support.
- `level-kit`: Adds `fallen: true` support on `bookshelf` (toppled onto the floor with scattered volumes and a low collider) and glass-door blood overlay placement for `D_W2_W4`.
- `readable-documents`: Adds the `folder` look (a buff TAG archive dossier with a red classification band and spilled sheets) for floor-scattered archive files.

## Impact

- **Kit & props:** `src/world/kit/slice.ts` (`bookshelf` `fallen` param; `glass_blood` sizing/placement at `D_W2_W4`), `src/world/kit/documents.ts` (`look: "folder"`).
- **Episode 2 data (`src/data/episodes/ep02/`):** `levels/research_wing/rooms/W4.json` and `W2.json` (door blood, upright/fallen `bookshelf`, spilled `document` props, telemetry rack `screen`), `documents.json` (`wing_vault_transfers`, `wing_core_segregation`, `wing_b47_acquisition`, `wing_tokyo_uplink`), `objectives.json` (`opt_wing_archives`), `sequences/wing_jay_pass.json` and `dialogue/wing_jay_pass.json` (`wing_jay_archives`), VO in `public/assets/vo/`.
- **Session & tests:** `src/app/session.ts` (`WING_DOCUMENTS`, `WING_OBJECTIVES`, `WING_STORY_FLAGS`), unit tests in `src/world/kit/documents.test.ts`, `src/world/wingJayPass.test.ts`, and `src/world/researchWing.test.ts`. Episode 1 (`slice01`) is untouched.
