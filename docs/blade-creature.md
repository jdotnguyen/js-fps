# The blade creature

The four-armed creature with blade arms: the thing that bursts out of Voss in Lab B, drops into R06, kills Priya in R08, charges the R10 door and fights in R11. Its body is the Necromorph Slasher model (`public/assets/models/infected/necromorph_slasher.glb`, `necromorph` in `src/data/body-models.json`), worn by the `lab_creature` (1.85 m) and `flood_elite` (2.15 m) looks and by the hero tier. What it must do is in `openspec/specs/blade-creature/spec.md` (until archived: `openspec/changes/rig-necromorph/specs/`), and how it is built is in the `rig-necromorph` design.

It is a humanoid body: it keeps the shared 21-joint skeleton, so severing, hit regions, kills, crawling and the enemy AI work on it as on any body.

## Repairing the model

The shipped file is made by `scripts/fix-necromorph-glb.mjs` from the model as committed in `822dddf`. The repair adds one joint, `Jaw_066`, under `Head_013`, and moves the jaw's skin onto it. Nothing else changes. The details are in `scripts/lib/necromorphRepair.mjs`.

```sh
git show 822dddf:public/assets/models/infected/necromorph_slasher.glb > previews/sources/necromorph_slasher_src.glb
node scripts/fix-necromorph-glb.mjs             # writes public/assets/models/infected/necromorph_slasher.glb
node scripts/fix-necromorph-glb.mjs --check     # exit 1 unless the shipped file matches a fresh repair
node scripts/fix-necromorph-glb.mjs --out previews/necromorph_try.glb --skip=jaw   # a variant, or the source re-written
node scripts/fix-necromorph-glb.mjs --fixture   # rewrite scripts/fixtures/necromorph-source.json (the tests' facts about the source)
npm test -- scripts/fixNecromorph.test.ts
```

To test a candidate before it replaces the shipped file, name it with `NECROMORPH_MODEL` (a path from the repository root). The repair tests and the tests under `src/actors/blade/` both read it:

```sh
NECROMORPH_MODEL=previews/necromorph_try.glb npm test -- scripts/fixNecromorph.test.ts src/actors/blade/shoulders.test.ts
```

### Arm envelope

The prepared body hangs its arms, and poses raise them. With the model's weights, an upper arm raised sideways up to about 140 degrees from hanging, or swung forward up to about 100, keeps the skin round the shoulder within 2.5 times its length. Past that, the skin behind the shoulder tears. Keep the creature's poses inside that envelope, and get height from the elbow: with 1.1 m of forearm and blade, a bent elbow puts the blade tips above the head. `src/actors/blade/shoulders.test.ts` checks it; `BLADE_SHOULDER=x,z` probes other angles and `BLADE_EDGES=1` prints the stretched edges.

## The sandbox

With your own dev server running (`AGENTS.md`, Shared Machine), open `/sandbox/blade-creature.html` on the URL it prints. Both sizes stand beside a 1.78 m crew figure, with height lines at 1 m, 2 m and 3.2 m (a standard room's ceiling).

- Drag to orbit, wheel to zoom, right-drag to pan. The view buttons jump to set framings.
- Pick a pose from the list (type to filter); `blend` is the blend time in seconds.
- The jaw, belly-flare and belly-clench sliders drive the creature's layer directly.
- Play `scream` (or `scream 5 s`), combat `windup R`, `slash R`, `grab` and `stop`.
- Pause, step a frame, or play at 0.25x, 0.5x or 1x.
- Show the hit shapes or hide the floor grid.
- URL: `?pose=<name>` starts the creatures in a pose, `?hits` shows the hit shapes, `?speed=0.25` slows time.
- The R06 hunter (openspec blade-creature-aggression): `hunting style` toggles the style on both creatures; `burst` runs them at 3.5 to 4.5 m/s for 1.5 s into the hard stop; `freeze` stops hard with the blades raised; `lunge` plays the 0.38 s coil, the 0.42 s, 2.5 m leap and the overhead strike; `hit` gives the hit boost (no damage); `land` drops them from 3.2 m in the tucked fall, onto both knees, up, and into a burst. `?hunt` starts with the style on.
- Console: `window.blade.setPose(name, blend)`, `play(name, hold)`, `stop()`, `jaw(0..1)`, `flare(0..1)`, `clench(0..1)`, `move(v, rate)`, `turn()`, `pause(on)`, `step(frames)`, `speed(x)`, `hits(on)`, `view(name)`, `snap(frames)` and `sheet(opts)` (a follow-camera contact sheet returned as a JPEG data URL), and for the hunter `hunt(on)`, `burst()`, `freeze()`, `lunge()`, `hit()` and `land()`.

Close the tab when you are done; each game tab holds a lot of memory on the shared machine.

## Profile and performance formats

`src/data/creatures/blade/creature.json` (validated by `src/data/types/bladeCreature.ts`) attaches to the `necromorph` entry of `src/data/body-models.json` via `"rig": "blade"`:

- `model`: body-model id (`"necromorph"`).
- `ankleHeight`: ankle height above the sole at the 1.78 m reference height (m), passed to `FootIkSolver`.
- `poundDistance`: standing distance from a glass pane's face when pounding (m, Lab B). It is the `blade_pound_hit` wrists' reach plus a few centimetres, so the wrists meet the pane on each blow; retune it with the poses. The creature appears on this spot at the burst and pounds from it without a step.
- `jaw`: `{ bone, openDeg, rest }` — mandible bone name, full open angle (degrees), and resting hang (0..1).
- `segments`: `[{ joint, bones }]` — extra spine/neck bones that split a game joint's bend equally.
- `limbs`: `[{ name, root }]` — belly-arm root bones preserved as detail chains under the torso.
- `blades`: `{ L: { hand }, R: { hand } }` — hand joints whose blade tips are recorded at preparation.
- `hits`: `{ bladeRadius, maxRadius }` — fitted hit-capsule radii (m, reference height).
- `poseMap`: generic pose name -> `blade_*` pose in `src/data/creatures/blade/poses.json` (fallback: `blade_stance`, logged once).
- `performances`: named multi-phase timelines (e.g. `scream`) played by `Humanoid.playPerformance(name, { hold })`, `npcAnim` or kill `attackerPerf`:
  - Each phase has `{ pose, blend, hold, jaw?, flare?, tremor?, stretch? }`.
  - Setting `stretch: true` on a phase lets a caller pass a custom hold duration (s) while keeping the coil and settle timings intact.
  - `setPose`, moving (`speed > 0.25` / `NpcActor.moveTo`) or skipping (`instant: true` / `stopPerformance`) ends any active performance cleanly and resets jaw, flare and tremor.

## The R06 hunter

Only the `bladeHunter` enemy variant (`src/data/enemies.json`), used only by the R06 vent spawn `r06_duct`, makes the creature hunt (openspec blade-creature-aggression). Every other blade body (the R09/R10 `flood_elite`, the R11 hero, the Lab B and R08 creatures) has no style and moves exactly as before; `src/actors/blade/motionGolden.test.ts` and `bodyGolden.test.ts` pin that.

**Hunting style** (`hunt.style`, `BladeHuntStyle` in `src/actors/blade/motion.ts`, set through `Humanoid.setHuntStyle`). Added joint angles go through an underdamped spring (sub-stepped at 240 Hz), at most 25 degrees a frame:

- `spasmInterval` [min, max] s and `spasmDeg` [min, max]: a shoulder hike, an elbow flex, a chest wrench or a head jerk, held 0.08 to 0.2 s and let go.
- `snapInterval` [min, max] s and `snapScale`: head snaps that keep full strength while it moves.
- `overshoot`: the spring's damping ratio (lower overshoots more).
- `hitBoost` and `hitDecay` s: a hit (`Humanoid.huntFlinch`, called by `applyHit`) makes it twitch faster and harder, fading over `hitDecay`; the belly arms jolt (`BladeLayer.bump`).
- `bladeRaise`: the least attack charge, so the blades stay up while it hunts.
- `settleRate`: the least settle rate after a stop, for a hard stop.
- `hitchJolt` degrees: the trunk's drop on a hitch step (`Humanoid.huntHitch`).

**Vent landing** (`hunt.landing`): the drop falls in `fall` (`blade_drop_fall`, legs drawn up) instead of `corpseProne`, and on landing `Humanoid.getUp(sequence)` plays `sequence` (`blade_vent_land`: `blade_land_knees`, `blade_land_rise`, `blade_stance`, about 0.7 s) instead of the captured rise. It turns toward its target while it falls and kneels, and breaks into a burst at once.

**Body profile** (`body` in the variant row, passed as `HumanoidSpec.damageProfile`): `poise` 10000, so hits never stagger the body by themselves. It keeps the creature's 90 health and the usual per-part shares (20 pistol rounds to the torso; head and limbs come off as on any 90-health body); the user found the 140-health version too tough (playtest 2026-12-03). The hunt AI (`src/ai/hunt.ts`) staggers it instead on a heavy hit, hits adding up to one within 0.4 s, a severed limb or a broken grab, then not again for 2 s.

**Shrieks** (openspec ep01-playthrough-audit): the R06 hunter shrieks `bladeShriekBurst` once, as it rises from its drop into its first burst, never on a later burst or a lunge's coil (`src/ai/huntShrieks.ts`, generated by `scripts/creatures-generate.ts`; a restart lets the next hunter shriek again). Otherwise the creature makes only the sounds its scene scripts, except while the game flag `blade_voice` is true, when every living, shown blade body shrieks `bladeShriekBurst` every 2.6-4.2 s at `BLADE_SHRIEK_GAIN` (4.5) carried at full gain to `BLADE_SHRIEK_CARRY` (6 m) (`src/audio/bladeVoice.ts`, fed `BLADE_BODIES` from `src/actors/humanoid.ts` by `src/ai/enemyGame.ts`). Only Episode 1's `r10_ambush` turns the flag on, and it turns it off again before despawning the elite, which then escapes through the R09 ducts (`r10_vent_escape`, `ventCrawl` and `ductBang`).

## Priya's turned bodies

In Episode 4 the creature grows out of Priya. Her first stage (openspec ep04-priya-blade-arm) is her own body with the creature's left upper arm, forearm and blade. Her second (openspec ep04-priya-torn-chest) has her left chest torn open as well, with the creature's ribs inside. Her third (openspec ep04-priya-head) has its neck, skull and jaw too, under her own hair, and its hump through the back of her shirt. No scene uses any of them yet.

**The first stage** is the model id `priya_arm`, asked for like any other (`{ ...castSpec('priya'), model: 'priya_arm' }`). `src/data/cast/priya/turned.json` says what it is made of:

- `base`, `donor`, `joints`: the two body models, and the joints taken from the donor.
- `sleeve`: the torn line on her sleeve, `line` m below the shoulder joint, straying up to `jag` m either way, the same every time for one `seed`. Under the armpit it stays below the sleeve's own seam.
- `arm`: the pose the arm hangs in and the pose sequence it slashes with, both in `src/data/cast/priya/poses.json`.
- `whiteEye`: the eye turned the clouded white of the infected.
- `fingers`: one hand's fingers, `length` times as long and thinned to `tip` of their width at the ends (`src/actors/longFingers.ts`).
- `wounds`: the two stabs that killed her in Episode 1. Each `stabs` entry is where the blade came out in front (m, at the 1.78 m reference height) and the slit's `tilt` in degrees; the hole in her back is level with it (`src/actors/stabWounds.ts`).

`BodyModelLibrary` joins the two (`src/actors/graftBody.ts`) once both are loaded, and covers the shoulder with the torn cuff, torn flesh and blood (`src/actors/graftSeam.ts`). If the creature's model is missing, it gives her normal body and warns once.

The blood and the holes are painted into copies of the shirt's, skirt's, legs' and shoes' textures, so her normal body stays clean. Joining takes about 0.3 s and the four 1024 px copies about 22 MB; `ensure('priya_arm')` does it with the load, so ask for her before the scene that shows her. `release` frees the copies.

**The second stage** is the model id `priya_chest`. Its entry in `turned.json` names the first as its `base`, so everything the first has is the same object on both, and it adds only:

- `opening`: the tear in her shirt (`src/actors/chestOpening.ts`). `angle` (degrees round from her front toward her left) and `y` place its middle, `wide` and `high` are half its size, `fall` is how far it drops per metre toward her side, `jag` and `seed` shape the ragged edge, and `ribs` is how far the creature's ribs are moved to fit (all in m at the 1.78 m reference height). Cloth, ribs, flesh and blood all follow this one line. Move it with care: `chestOpening.test.ts` holds it off the stab wounds, the collar, the neckline and the armpit seam, where a raised arm would pull it open.
- `arm`: its own stance, `priya_chest_stance`, with the first stage's slash.

It costs about 0.18 s and 11 MB more than the first stage (its own copies of the shirt's and skirt's textures) and 6,900 triangles. A scene that changes her mid-fight must `ensure('priya_chest')` before the fight; that loads both. Releasing the first stage releases the second with it.

**The third stage** is the model id `priya_head`, built on the second in the same way. It adds:

- `joints`: `neck`, `head` and `jaw` from the creature (a body with a `head` block takes exactly these three). None of her face, eyes or teeth is left.
- `head`: `keep` (her own surfaces that stay on the skull, her hair and scalp), `shift` (where the creature's head goes), `hump` (how far over her spine it may reach, and how far it is pressed down), `tear` (the hole in the back of her shirt) and `hair` (its size and place on the skull). `src/actors/headSwap.ts` does the work: flesh grown over the gaps between collar, neck and hump (`surfaceNets.ts`), so nothing shows through at any angle of her head or arm.
- `arm`: its own stance, `priya_head_stance`, the first stage's slash, and `jaw` (how far it hangs, and how far it gapes as the blade falls).
- Hit shapes fitted to what is drawn: skull and neck are her head, the hump is her torso.

It costs about 0.25 s more to join and one more 1024 px texture (the shirt), and has 2,300 fewer triangles than the second. The blood in her hair is in the vertex colours, not in a texture. `ensure('priya_head')` loads all three stages, and releasing an earlier one releases it.

**Her right eye** stays brown on the first two stages. `Humanoid.cloudEye('R', seconds)` turns it white while she is watched, and at once with 0 (a scene skipped or restored). The review page plays it over 1.5 s. A new body has its own eyes again, so call it after a swap, not before.

**Motion**: everything but the arm is Priya's own. `src/actors/blade/armLayer.ts` poses the left arm after the animator and again after the hand solvers, with a lag on turns and steps and a lean under the weight. `Humanoid.strike('L')` plays the slash. The stance pose's `spine`, `chest`, `neck` and `head` angles are that lean, added to her own motion (the second stage's neck lifts her face out of its hunch), and its `upperArm_R` angle holds the long fingers clear of her skirt. Keep every pose inside the arm envelope above.

**Hits**: forearm and blade shots take the arm off at the elbow, upper-arm shots at the shoulder, as on every body.

**Review page**: with your own dev server running, open `/sandbox/priya-turned.html`. She stands between her normal body and the creature. `?stage=chest` shows the second stage and `?stage=head` the third, `?stage=both` the first two side by side and `?stage=all` all three (the default is `arm`); the panel switches between them too. `?light=dim` starts under a dim lamp and the player's flashlight, `?view=shoulder`, `?view=chest` or `?view=head` at a close camera, `?hits` with the hit shapes, `?speed=0.25` in slow motion. The panel walks, turns and slashes her, holds the arm at its limits, clouds her right eye, and shoots off the arm or the head. `window.priyaTurned` has the same controls, `snap(frames)` for a picture and `sheet(opts)` for a contact sheet.

## Tests

- `scripts/fixNecromorph.test.ts`: the repair (the jaw, and nothing else changed).
- `src/actors/blade/measure.test.ts`: the rest ankle height, the jaw's skin, and the feet against the floor.
- `src/actors/blade/shoulders.test.ts`: the arm envelope.
- `src/actors/blade/motionGolden.test.ts`, `bodyGolden.test.ts`: the motion without the style, pinned (`BLADE_GOLDEN=record` rewrites the fixtures; only do so for a deliberate change to every blade body).
- `src/actors/blade/motion.test.ts`: the hunting style and the vent landing.
- `src/ai/hunt.test.ts`: the hunter's approach, lunge, flinch, toughness, landing and shrieks; `src/ai/enemySim.test.ts`: the R06 hunter fight on each difficulty (`HUNTER_FIGHTS=print`).
- `src/actors/graftBody.test.ts`, `src/actors/turnedBodies.test.ts`, `src/actors/longFingers.test.ts`, `src/actors/blade/armLayer.test.ts`: Priya's joined bodies, their data, loading and freeing, her long fingers, and her blade arm (the floor, hits, the slash, losing it).
- `src/actors/headSwap.test.ts`, `src/actors/surfaceNets.test.ts`: the third stage's head, neck and hump (nothing showing through at the limits, hits, the head coming off whole).
- `src/actors/whiteEyes.test.ts`: the white eyes, and one eye clouding over.
- `src/actors/chestOpening.test.ts`: the second stage's opening (what it must stay clear of, nothing showing through it at the arm's limits, no stretched cloth, hits).
- `src/actors/blade/fightBaseline.test.ts`: the R06 and R11 fights simulated at fixed seeds. `fightBaseline.json` holds the figures from before the creature's hit shapes changed; `BLADE_FIGHTS=print` prints the current ones.
