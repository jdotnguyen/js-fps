# Tasks: Episode 3 Main Stairwell Overhaul

## 1. Anti-Z-Fighting PBR Tower & Cutscene Prop Parity

- [x] 1.1 Update `src/world/stairwellTower.ts` and `src/world/kit/stairwell.ts` to accept Thalassa's `Materials` (`m.grating`, `m.cleanSlate`, `m.boltPanel`, `m.steelBrushed`, `m.steelDark`, `m.concretePainted`, `m.hazardClean`, `#2fd3ff` signage), baffle wall sconces, enforce `>= 4 mm` surface separation across grates/beams/nosings/doorway `D_S01_S02`, and verify in `/?level=stairwell&debug&slot=scratch&nosplash` and `sandbox/main-stairwell.html` with the flashlight sweeping walls and Deck 1 floor with zero z-fighting or flicker
- [x] 1.2 Add Deck 1's Armored Concourse Bulkhead Door, overhead red warning beacon, and CCTV integrity terminal plus 3-zone vertical shaft dressing (`Decks 1–3` sub-hull and hung `LIFT 01` cables, `Decks 4–6` risers, `Decks 7–9` upper-dome feeder pipes and corroded `Flight 8B` gussets) and update `S01.json` (`"hull": false`, no duplicate floor/ceiling, `door_sign` at `D_S01_S02`), verifying visual continuity from `main_stairwell` into `/?level=stairwell&debug&slot=scratch&nosplash`
- [ ] 1.3 Update `src/world/stairwellTower.test.ts` to guard collision step-height (`<= 0.35 m`), headroom (`>= 2.0 m`), non-overlapping Deck 9 doorway clearance, and disposal (`npm test -- src/world/stairwellTower.test.ts`)

## 2. Single-Okafor Cast, Spawn Alignment & Scripted Lead-Runner Giles

- [x] 2.1 Suppress the duplicate `medic` AI squadmate body in `src/app/session.ts` when playing as Okafor (`stairwell`) while preserving scene light count, align Deck 1 `playerStart` yaw and initial HUD objective in `level.json` / `stairwellWiring.ts`, and verify in `/?level=stairwell&debug&slot=scratch&nosplash` that zero AI Okafor clone appears and zero `[shaders]` warnings log
- [x] 2.2 Implement Giles's scripted unlimited-stamina lead climb (`~1–1.5` decks ahead of Okafor with active flashlight sweeping upper grates and holding `D_S01_S02` at Deck 9), verifying in `/?level=stairwell&debug&slot=scratch&nosplash` that Giles stays ahead of Okafor and is never overtaken by the Stalker

## 3. Rapier Inner-Column Risers, Loose Props & Upstream Pitch-Black Blackouts

- [x] 3.1 Relocate separable trunk riser boxes (`D1, D3, D5, D7`) onto the inner shaft column (`x = +1.05`) in `stairwellTower.ts` / `kit/stairwell.ts` with mass-scaled Rapier `LatchedPhysicsHandle.release` impulses (`N·s` into the `7 m x 9 m` shaft, `loose: true`, `sound: "metal"`), tiny non-illuminating red fault LEDs on dead boxes, and deterministic `?physics=off` trajectories, plus loose landing maintenance props in `S01.json`, verifying in `/?level=stairwell&debug&slot=scratch&nosplash` and `/?level=stairwell&debug&slot=scratch&nosplash&physics=off`
- [x] 3.2 Re-tune `S01.json` sconce intensities/falloff and wire upstream circuit knockouts in `src/world/setpieces/stairwellChase.ts` (`D1` breach -> `Decks 1–3` off; `D3` -> `Decks 4–5` off; `D5` -> `Decks 6–7` off; `D7` -> `Deck 8` off; smooth `<= 3 Hz` ramp under `reducedFlashing`), verifying in `/?level=stairwell&debug&slot=scratch&nosplash` that upstream blackouts plunge Okafor's active flights into pure flashlight-only pitch black and unit-testing circuit mapping and `reducedFlashing` rate bounds in `src/world/setpieces/stairwellChase.test.ts`

## 4. Pre-Warmed `HybridGait` Stalker, Voice-Bark Surge & Lethal Catch

- [x] 4.1 Pre-warm `rusher.glb` during level/session loading so breaching logs zero `[shaders] compiled during play` warnings, and drive the Stalker along true stair-slope waypoints (`z = -3.2 <-> +1.6`) via `HybridGait` limb IK and `shoulderCharge`/`flail` strikes at each inner-column riser, verifying motion and zero shader warnings in `/?level=stairwell&debug&slot=scratch&nosplash`
- [x] 4.2 Wire blind-hunter hearing surges (`stalkerAlertShriek` + temporary speed boost on `stairwell:bark`) and a lethal first-person Stalker catch + Episode 3 death/checkpoint-restart screen when Okafor stalls (removing early `Flight 8B` auto-collapse), verifying catch/restart in `/?level=stairwell&debug&slot=scratch&nosplash` and testing no-early-collapse / catch state transitions in `src/world/setpieces/stairwellChase.test.ts`

## 5. Framed 4-Tier Rapier Domino Collapse (`8B -> 7B -> 6B -> 5B`) & Final Verification

- [x] 5.1 Build collapsible Rapier `latchedProp` assemblies and toggleable `SolidRef` colliders for `Flights 8B, 7B, 6B, and 5B` in `stairwellTower.ts` / `kit/stairwell.ts` (`?physics=off` kinematic fallback included), and frame the Deck 9 cascade in `stairwellChase.ts` (`reducedMotion`-safe camera turn, sequential shear spark bursts, pitch-black swallow below `y = 15 m`, Deck 1 boom, `cp_stairwell_top` save/restore), verifying in `/?level=stairwell&debug&slot=scratch&nosplash` and testing collider disable/checkpoint restore parity in `src/world/setpieces/stairwellChase.test.ts`
- [x] 5.2 Run full integration verification (`npm run typecheck`, touched unit tests, High/Medium/Low + `?physics=off` + `reducedFlashing` browser pass in `/?level=stairwell&debug&slot=scratch&nosplash`, update `docs/PLAYTEST.md` stairwell section, and recapture `public/assets/episodes/ep03/card.webp` via `node scripts/capture-episode-art.mjs --only ep03`)
