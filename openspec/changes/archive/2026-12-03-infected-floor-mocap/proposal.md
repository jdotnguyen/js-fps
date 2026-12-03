# Proposal

## Why

In the Episode 1 playtest, the R09 infected crew looked bad getting up and crawling. Walking looked fine. The difference is that walking is baked motion capture (`zombie_walk`), while getting up and crawling are hand-made poses:
- Getting up is three key poses blended over about 2 s.
- Crawling is one pose with a sine layer on top.
- The get-up always starts from a face-down pose (`getUp_0` lies at a root pitch of -90°). So an infected lying on its back or side flips over in 0.35 s before it rises.

Free get-up and crawl takes already sit in the project's motion-capture sources. Only named characters play them today.

## What Changes

- **Get-up.** Infected bodies on the shared humanoid skeleton get up with baked CMU motion capture. The take depends on how the body lies:
  - face down: `77_16`
  - on its back: `140_08`
  - on its side: `77_18`

  The rise is sped up to suit an infected, has twitching on top, and hands off into the zombie walk and idle. It lasts 2.2–3.0 s if that looks realistic on review; if not, it is cut to about 1.1–1.5 s and the body breaks out of the rise into a run with its arms flailing wildly (decided by viewing, design D3). It replaces the three-pose `getUp` sequence for these bodies. Spawns that play dead, emerge from a vent, or drop all use it.
- **Crawl (one leg lost).** The crawl plays a looping baked hands-and-knees take (CMU `133_02`, with `133_01` and `111_03` as alternatives). Its pace follows ground speed. The lost leg trails behind instead of kneeling. The procedural turn-in-place stays on top.
- **Drag (both legs lost).** The drag keeps its procedural arm haul (confirmed by the user). No free source has a belly crawl. Its base pose is repaired against the skin check below rather than replaced by capture.
- **Skin check before the motion work.** A measurement of how the two crowd meshes (`necromorph_crowd.glb`, `gamechar.glb`) deform in floor poses. It tells skin-weight faults apart from motion faults, so the motion change is not blamed for, or expected to fix, a weighting problem.
- **Fallback.** A body without the clips (missing library entry) keeps the authored sequence and logs one warning.
- **Sandbox.** The cast motion sandbox gains infected rows to review these motions on both crowd meshes.
- **No restore50 or SidewalkNZ.** No model or asset from either source is used.
- **Untouched.** The blade creature (its `getUp` maps to `blade_unfold_*`), the squad's own get-up (`squad_getUp_*`), named-cast clips and kill clips.

## Capabilities

### New Capabilities
- `infected-motion`: How infected crew bodies move when they are not walking: rising from the floor according to how they lie, crawling and dragging after losing legs, falling back to authored poses when a clip is missing, and keeping their skin intact in floor poses.

### Modified Capabilities
None. `mocap-library` already allows the CMU source and limits the startup clip data to 2 MB; this change stays inside both. `character-motion`'s "Infected and scripted kills keep their own motion" still holds: infected bodies keep infected motion, now partly captured.

## Impact

- **Bake:**
  - `scripts/mocap.sources.json` gains new clip entries in the core library: three get-ups and one crawl loop.
  - `src/data/mocap-core.json` is rebaked. It is 1047 KB of its 2 MB limit and is expected to grow by about 100–150 KB.
  - `docs/mocap-sources.md`
- **Code:**
  - `src/actors/humanoid.ts`: `getUp`, a new clip-driven rise, and the lost-leg handling.
  - `src/actors/animator.ts`: the motion-capture gate, a crawl mode beside `shamble`, and the trailing-leg layer.
  - `src/ai/enemy.ts`: the corpse pose is passed through to the rise.
- **Data:** `src/data/poses/corpse.json` (`dragging`, and possibly `crawl` as the blend-in pose).
- **Sandbox:** `sandbox/cast-motion.html` and its module (infected rows).
- **Tests:**
  - `src/actors/bodyModel.test.ts` (floor-pose stretch check)
  - `src/ai/enemy.test.ts`
  - `src/actors/bodyGeometry.test.ts` (the `getUp` sequence must stay, because the blade creature and the fallback use it)
- **Credits:** the CMU row in `CREDITS.md` ("Used as" text). The source is already credited in-game.
- **Memory and size:** more data in the core clip library, checked by the bake's size table.
