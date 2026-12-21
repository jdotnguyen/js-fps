# Cast motion sandbox

`/sandbox/cast-motion.html` on the dev server (`npm run dev`) shows every named character's motion side by side (spec `character-motion`, change `per-character-motion`).

- **Grid:** one row per named character (Giles, Okafor, Priya, Voss, Bram, Ruiz, Heins, Hale, Sung, and Topside, the masked man of the post-credits scene, and Josh, Episode 2's lead), plus the masculine and feminine crew defaults. One column per activity or posture: idle, talk, walk, kneel, crouch, aim, drink, work, sit (chair, stool, and `sit_sub`: Josh's front seat in the Sub Descent, `subSitFront`), lean (wall, back with mug, counter). Rows load as the camera reaches them.
- **Data:** a character's body model, own poses, motion profile and motion-capture pack are in `src/data/cast/<name>/`. Shared poses are in `src/data/poses/`, and the crew defaults' profiles in `src/data/motion-crew.json`.
- **Labels:** each cell has a floor label. Red means that cell falls back to the default motion (the character's own profile doesn't cover it yet). Green means the character's own motion.
- **Talk column:** every cell speaks a calm line, so it shows how calm talk gestures (spec `speech-acting`, change `forearm-talk-gesture`). On `neutral`, `question`, `relieved`, `whisper` and `laugh` lines, only the right forearm lifts from the elbow and the wrist bends on the stresses. The upper arm stays within 6° of the idle and the other arm plays its idle. On every line, a character's own talk capture moves only the trunk, at 0.6. With a mug in the right hand, the free left forearm gestures instead (upright-mug-grip D3b). Giles is the exception: his one-handed `giles_talk` capture drives his arms. Heightened lines (`urgent`, `alarmed`, `pained`, `dread`, `scream`) keep their generated whole-arm gestures and aren't shown here. Speech adds no arm motion while a character walks or jogs.
- **Infected rows:** the last two rows are the infected crowd bodies, "Infected (necromorph)" and "Infected (gameChar)" (openspec infected-floor-mocap), as enemies on their own columns: `rise_prone`, `rise_supine` and `rise_side` lie in that corpse pose for 0.8 s, play the captured rise at the body's seeded pace, stand for a moment and lie down again; `crawl_lost_L` crawls back and forth with the left shin shot off (the captured crawl, the stump trailing); `drag` hauls itself with both shins off (the procedural drag). Their labels are always green: the crowd has no motion profile. Watch for a snap at the start of a rise, hands sliding while planted, legs passing through each other, and skin tearing at the crotch and armpits.
- **Controls:** Pause, Step (one 1/30 s frame), Restart, speed (0.25x, 0.5x, 1x), Scrub (while paused: drag right to advance; dragging left restarts), solo a row or a column, and the detail pass switch (fingers, forearm twist, trunk distribution; the same as `?detail=0` in the game).
- **Moving around:** click to look, WASD to fly, Space and C for up and down.

The page is a background-throttled WebGL page: when its tab is hidden, the browser stops its frames, so nothing animates until it is shown again. From the console, `window.castMotion` exposes the cells, the state and the row and column lists.

## Held items

Select **Nick** (jacket) or **Nick (home)** (cardigan) and a column to frame a single action. Check the same face, height and gait with both outfits. Nick’s extra columns show the bag carry, seated dinner, letter, toast, phone, dart aim and release, pocket check and collection. The bags, paper, phone and dart use the same attachments as the visit. Inspect the cuff and shoulder across each throw, especially from the side.

For Episode 4, `scripts/fix-nick-glb.mjs` takes the supplied 103,497,380-byte GLB and original ZIP in that order. The GLB supplies 497,758 triangles and the ZIP supplies the higher-resolution colour and normal maps. The cast shader uses both maps with flipped V. Nick stands 1.82 m tall. Both outfits retain the same 54-bone rig and 34,380 triangles (36,544 with the runtime limb cuts). The jacket uses 38,608 vertices and the cardigan uses 39,115, below the scan packer’s 65,535-vertex limit. The prepared GLBs weigh 1,358,340 and 1,338,884 bytes respectively, within the existing squad directory’s 0.35–10.25 MB range.

What a body holds in the right hand follows its pose (`src/actors/heldProps.ts`, ADR-0029), so the drink, lean-with-mug and aim columns show the grips:

- **Mug** (`*_mug`, `drink` poses): sits against each rig's own knuckle row, fingers wrapped by the solve in `heldGrip.ts`, kept upright or tipped to the mouth (upright-mug-grip).
- **Scanning wand** (`*_wand` poses): a radius wrap round its handle.
- **Pistol** (Giles, squad-sidearms). The same prop stays on his right hand through lowered carry, aim and reload. It appears or disappears halfway through a blend to or from empty hands. Its model is `public/assets/models/weapons/squad_pistol.glb`, prepared by `scripts/import-squad-pistol.mjs`. The `grip` marker anchors both hands. The `muzzle` and `ejectPort` markers locate the shot effects and brass. The `slide` animates independently.

### Reviewing seated crew and meals

Use the sandbox to inspect the arm and hand from both sides at quarter speed. Check table contact and the timing of ambient gestures in [the Commons](PLAYTEST.md#commons-breakfast), where the seat, furniture colliders and conversation are present.

| Seat | Hold pose | Gesture | Commons actors |
| --- | --- | --- | --- |
| Dining chair | `sit_chair_toast` | `sit_chair_toast_bite` | `diner_6` and `diner_7` |
| Dining chair | `sit_chair_mug` | `sit_chair_mug_drink` | `diner_3` and `tea_1` |
| Sofa | `sit_sofa_mug` | `sit_sofa_mug_drink` | `crew_3` |

Keep the seat's `spot` and assign the hold as the actor's `pose`. The ambient gesture chooses the raised variant. Ordinary chair, stool and sofa poses leave both hands available. [seatedHands.ts](../src/actors/seatedHands.ts) fits each palm to the visible mesh, finds a reachable tabletop or counter, and falls back to the moving thigh. Check the skin at the heel of the palm and the fingertips. Wrist position alone can hide a gap.

For toast, compare the wrist with the forearm throughout the lift. The elbow should carry the hand up while the diner dips their head. The thumb and index finger should pinch the lower part of the slice. The `npc02` and `office1` scans lack separate finger joints. [heldProps.ts](../src/actors/heldProps.ts) fits the slice to each hand and [toastGrip.ts](../src/actors/toastGrip.ts) curls the fingers on that instance until release. Check both fits again if the models change. For coffee, follow the near rim to the lower lip and check that the cup returns upright.

### Reviewing Giles's hands

1. For the lowered pose, use an Episode 1 scratch playtest with `&jump=r06` or `&jump=r06_entry` for more approach time. Dismiss any tutorial cards as they appear. If the jump leaves the squad behind, face the far door and run `__scene.squad().regroup()` in the debug console. Before approaching the panel, inspect Giles from above and either side. His right index should follow the visible contour and his left hand should stay against the right through breathing, steps and turns. Okafor stays unarmed in game.
2. Approach the panel to start the bypass. Check that Giles frees both hands for the panel, then brings them together again as he returns to carry.
3. For the raised pose, watch Giles in the aim column of `/sandbox/cast-motion.html` with hand detail enabled. Pause and step through the loop. Look for a gap beside the index or fingers showing through the mesh.
4. In `/sandbox/squad-sidearms.html`, select Giles, move the target sideways and vertically, then press R to reload. The left hand should follow without lag, separate for the reload and settle back on return. This sandbox also shows Okafor in a comparison pose. Its readout shows aim correction, flash lighting and where the last casing landed.
5. In `/sandbox/squad-hits.html`, choose **Grab Giles**. Check that the grapple and shove take control of both arms and that the left hand returns smoothly afterward.

## Squad hits

To see the squad take hits, use `/sandbox/squad-hits.html` (squad-hit-reactions): the real Squad and enemy director in a lit room. Buttons stage a crawler or dragger latching Okafor's or Giles's leg, or a standing infected grabbing one of them. Fixed cameras (side, front, back, top-down) follow the pair, with pause, step and slow motion. Watch for the hand leaving the ankle or shin, any part of the latcher sinking into his legs, his held foot sliding, and the stomp release. `window.squadHits` drives it from a script: `stage('medic', 'crawl')`, `view('side')`, `pause(true)`, `step(n)`, `state()`.

## Smoke check

`npm run smoke:sandboxes` opens the cast motion, actors, poses, blade creature, creature rig and examine objects sandboxes one after another in a headless browser (its own Vite server on port 5210, stopped afterwards) and fails, naming the sandbox, on a page error, a console error, a failed fetch, a body model that did not load, a sandbox that never reports ready within 60 s, or a cast motion row with no body. `-- --only poses` checks one. It needs `playwright-core` (not a project dependency: set `PLAYWRIGHT_CORE` to its folder, and `PLAYWRIGHT_CHROMIUM` to a Chromium, as for `scripts/capture-episode-art.mjs`). Run it after motion, pose, rig or model changes. It judges loading only; how motion looks is still judged by eye here.
