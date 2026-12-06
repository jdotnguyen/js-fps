# Design

## Context

See proposal.md for why. On 2026-12-05 three read-only audits classified about 2,500 tests in `src/actors`, `src/cinematic`, `src/render`, `src/ui`, `src/audio`, `src/world`, `src/script` and `src/ai` as KEEP, TRIM or CUT against the rule in the `test-suite` delta. Their lists are in D6. Line numbers are from that day's tree and will drift; find each test by its name near that line. The actors list was judged partly from test names (about ±15%), so an implementer reading a test that turns out to guard a rule keeps it.

OpenSpec's built-in `spec-driven` schema tells task writers to name a verification for every task and treats each scenario as a test case; `openspec/config.yaml` has no `rules` yet, which is where a project narrows that.

## Goals / Non-Goals

**Goals:** cut the authored-value tests, stop new ones being written, keep every rule test, make the heavy level tests cheaper, and add one browser check for the sandboxes.

**Non-Goals:** rewriting kept tests, adding coverage, pixel or screenshot baselines, automating playtests, changing game behaviour.

## Decisions

### D1. The rule is "rule or choice", not a list of folders
A test of render or level code can guard a rule (a light-pool budget, a shader anchor that three.js upgrades break, a navmesh path) and a test of game logic can pin a choice (a kill's beat order). Classify each assertion, not each folder. Alternative: skip whole areas (rendering, levels, visuals); rejected because the level tests hold most of the invariants that catch real bugs headlessly across every room.

### D2. Policy lives where task writers read it
- `openspec/config.yaml` `rules.specs`: scenarios about looks, motion, sound, pacing or authored placement are verified by a named browser check; only rule scenarios become unit tests.
- `openspec/config.yaml` `rules.tasks`: a task's verification is a browser check (playtest jump or sandbox) for visual, motion, audio, pacing and authored-content work; a unit test only for what the `test-suite` rule keeps; never a test that restates the JSON the task just wrote.
- `AGENTS.md` Testing Guidelines: the same in two sentences, pointing at the `test-suite` spec.
Alternative: a custom schema; rejected as heavier than two rule lists.

### D3. TRIM keeps the rule and drops the pins in the same test
Where a test mixes both, delete the pinned asserts and, if a value matters as a limit, turn it into a bound (`<= 12 pooled lights`). Don't split it into new tests.

### D4. Shared builds in level tests
`slice01.test.ts` (34 `build()` calls) and `src/world/freightStorage.test.ts` (13) build at module scope once, lazily, and tests that call `setDoor`, `setPower`, `emit` or `update` keep their own build. A mutating test must not use the shared build; when unsure, give it its own.

### D5. Sandbox smoke check
`scripts/sandbox-smoke.mjs`, run by `npm run smoke:sandboxes`:
- Starts `npx vite --mode playtest --port 5210` (AGENTS.md's own-dev-server rule, outside 5173/4300/4180-4183), waits for it, and stops it in a `finally`.
- Loads `playwright-core` the way `scripts/capture-episode-art.mjs` does (`PLAYWRIGHT_CORE` fallback), launches headless Chromium with the pointer-lock stub and a WebSocket stub for vite's HMR protocol in an init script.
- For each of `cast-motion`, `actors`, `poses`, `blade-creature`, `creature-rig`: open `/sandbox/<name>.html`, collect `pageerror`, `console` errors and failed requests, and wait (60 s limit) for the page's ready hook. The hooks already exist and are set at the end of setup: `window.castMotion`, `window.actorsBench`, `window.blade`, `window.bench` (poses), `window.creatureRig`. Check each is assigned after the models load; if one is assigned earlier, wait on its loaded state instead.
- Cast motion: also check every entry in `castMotion.cells` has a loaded body (exact field chosen when implementing, from the cell shape).
- One line per sandbox, a summary, non-zero exit on any failure; browser and server closed in `finally`.
Alternative: a node test that imports the sandbox modules headlessly; rejected because the point is the real browser path (GLB fetch, WebGL, decoding) that the unit tests could not reach. Pixel checks rejected per the spec.

### D6. What to cut, trim and clean (the audit)

**Whole files to delete**
- actors: `heldGrip`, `motionHolds`, `infectedFloor`, `limbContact`, `armPoses`, `topsideBody`, `mocapPosture`, `bramServe`, `hitReaction`, `scriptedKick`, `ruizCheckpoint`, `restingHands`, `idleLife`, `cowerPoses`, `handStyles`, `castLooks`; `blade/` all except `hits`, `poseMap`, `rig` (`body`, `bodyGolden`, `clearance`, `gait`, `layer`, `measure`, `motion`, `motionGolden`, `performance`, `poses`, `pry`, `r08Route`, `shoulders`); `creature/` `attachment`, `face`, `gait`, `roar`, `lookAt`.
- cinematic: `topsideCallBody`, `topsideCallTimeline`; `securityRoomTimeline` (keep test ~193 bar-fit if wanted) and `securityRoomStage` (fold ~145 dispose-frees into `securityRoom.test`) once their uncommitted edits land.
- render: `cookies`, `fx/seabed`, `smokeLayers`, `viewmodel/sights`, `cameraFeedGl` (move ~33 warm-compile elsewhere if wanted; uncommitted edits, wait).
- ui: `coldOpen.test` (keep ~104 caption flag; uncommitted, wait), `splashSequence`, `pauseLook` (keep ~60, ~91 if any).
- script: `medbayAttack`. ai: `killProfile`, `latchContact`; `labBRun` keeps only ~273 (restore).
- Later, with Episode 3's work landed: `mainStairwell*` timeline tests (~31/39/58); keep the validator and the lifecycle/free tests.

**Trims and cuts in kept files** (test ~line: what goes)
- actors/bodyModel: delete ~341 (copy of ~287); fold the nine "rig maps, stands straight" tests (~177-395) into one loop like `crewBodies` ~57; cut ~452, 503, 584, 619, 718, 733, 777, 894, 965, 1059, 1118. Keep ~65, 139, 170, 834, 867 (quantized-mesh regression), 879, 1098.
- actors: hybridGait cut 23 of 27, keep onCue ~186, 401, 727 and limits ~711; stalkerAttacker cut ~107, 147-305, 325, keep loader errors; mocapPhysics cut the ~13 motion-feel tests, keep ~32, 51, 70, 226, 259; handPhysics cut ~72, 151, 262, 272, 294, 353, 406, 428; speechActing cut ~65, 93, 114, 143, 159, 180, 260, 270, 280, 311, 328, 335, 343; motionProfiles cut ~159, 200, 216, 248, 257, 297; motionVariants ~130; animator ~44, 61, 122, 164, 250, 276; bodyGeometry ~103, 112, 122; gore ~19, 38, 54, 66, 176, 215, 250; heldProps ~26, 34, 54, 92, 136; squadPistol ~24, 58; bodyWounds ~150; hitFlinch ~47, 57, 71, 105; humanoidReactions ~50, 71, 93, 133, 151; castMotionCoverage ~141, 156; crewBodies ~93, 101; crewDefaults ~76; creature/rig ~13, 33; player.frame trim degree/time pins; blade/fightBaseline drop ~47.
- cinematic: subDescent cut ~29 authored-shot tests, keep ~104, 506, 824, 1315, 1329, 1336, trim ~1204 to frees/beds/uniforms; securityRoom cut ~578, 670, 703, 772, 793, 803, 818, 847, trim ~380 (uncommitted, wait); securityRoomData cut ~26, 49, 61, 93, 108, 119, 147 (uncommitted, wait); topsideCall cut ~539, 673, trim ~438, 628.
- render: viewmodel cut ~445, 490, 506, 524, 541, 558, 591; fx/juggernaut ~36, 61, 81, 105; hitMarks ~26, 42, 57, 103; tiers ~12; volumetricFog ~95, 106; lights ~73; glbWeapons ~48, 60, 76; shadows ~16; fx/exterior ~29, 48; water/murk ~16; tex/manifest ~15; sparks ~30; trim eyeAdaptation ~29, 40, post ~103, 118, contactShadows ~20, 36, 46. Keep every "three.js shader still has the anchors" test.
- ui: credits cut ~22, 30, 40, 70, 79, 86 (keep ~45, 93: CREDITS.md agreement); menu.dom ~143, 156, 182, 194, 225, 298, 304, 344; visorHud ~131, 165, 214, 233, 242, 252, 264, 344, 360 and duplicates ~289, 337; visorSpring ~35, 44, 53, 67, 76, 85; coldOpen.dom ~117, 132, 152, 171 (uncommitted, wait); episodeScreens.dom ~123, 156, 174, 202; worldMarkerHud ~91, 97; documentScreen.dom ~58; openingCredits ~65; titleWordmark ~15, 46, 59, 67.
- audio: stalkerAudio ~72, 122, 134, 142, 148, 156; ambience ~203, 222, 250, trim ~292; medbayScore ~51, 63, 84, 103, 163, 174; casings ~135, 141, 148; engine ~27, trim ~227; music and sounds loop-seam tests and music ~80; reverb ~36, 43; radio ~34; zombieVoices ~54; pickupSounds ~71; scorePlayer ~241.
- world/slice01: cut ~194, 313, 438, 508, 856, 1053, 1069, 1115, 1325, 1416, 1546, 1572, 1699, 1764; trim ~71, 90, 167, 328, 374 (its anchor scan repeats `action.test` ~60), 657, 874, 1083 (keep only the pooled-light budget), 1147, 1175, 1283, 1349, 1455, 1485, 1641, 1672, 1716.
- world/freightStorage: cut ~250, 305, 453, 477, 510, 665, 740; trim ~64 (its rack_b/north-lane part repeats `setpieces/freight/freightStorage` ~635), 573, 781, 840. setpieces/freight/freightStorage: cut ~619, trim ~209, 1096. freightHunter: cut ~248, trim ~161, 212, 394, 442.
- world wing files: wingJayPass cut ~92, 122, 353, 498, 707, 1014, 1048, trim ~51, 110, 424, 606, 658, 682, 729, 885, 907 (drop every `session.ts` source-text read); wingBreach cut ~554, 568, 583, 666, trim ~44, 87, 385, 435, 648; wingDeath cut ~115, trim ~51, 151, 532; researchWing cut ~60, 92, 110, 168, 178, 185, 222, 268, 343, 356, 394, trim ~64, 372; wingVaults cut ~51, 90, 109, trim ~145, 186; wingOffice cut ~40, 94, 116, 174, 189, 361, trim ~155.
- world/kit/transit (uncommitted, wait): cut ~60, 216, 405, 425, 458, 502, 642, 776, 850; trim ~79, 171, 230, 344, 552, 578, 612, 691, 752, 795, 828. shadowPool trim ~259; level trim ~263.
- script/action: cut ~94, 104, 112, 527, 559, 596, 663, 699, 712, 751, 806, 837, 869, 900, 932, 940, 965, 994, 1030, 1119, 1142, 1181, 1233, 1266, 1274, 1299, 1343, 1403, 1416, 1529, 1540, 1594, 1606, 1634, 1648, 1670, 1804, 1858, 1894, 2004, 2174, 2206, 2233, 2256, 2277; trim ~60 (move its group/doorPry/trigger checks into `quiet` ~64, drop the `length === 20` pin). Keep the restore/no-replay regressions, the ~1517 full-run smoke and ~2127.
- script: briefing cut ~33, 107; gather ~154, 178; intro cut all but ~481, 578 (skip end state); quiet keep ~64, 284, 342, 627, 663, 825 and cut the rest; rideTiming cut ~94, 100, 110, 119; scenePresence cut ~306, 382-512 (per-scene re-runs), trim ~290; script cut ~570.
- ai/npcKills: cut ~132, 206, 240, 289, 337, 360, 369, 455, 464, 483, 515, 547, 553, 570, 599, 906, 936, 997, 1019, 1032, 1188, 1239, 1280, 1290, 1318, 1374, 1403, 1452, 1605, 1622, 1639, 2026, 2132-2476 (the recorded medbay run); trim ~1796 to one cast member. Keep ~215, 219, 223, 435, 493, 508, 617, 1352, 1361.
- ai: killRun cut ~44, 152, 166, 178, 325, 345; labBSealed ~46, 94; hunt ~52, 66, 78, 105, 168, 195, 296, 329, trim ~207; enemySim ~215, 283, 305, 324; squad ~416, 488, 982, 1014, 1047; squadBrain trim ~64; squadHits ~349; enemy ~433, 441; enemyData ~53 and `PINNED`; dockGuardRoutine ~71, 112; cookBrew ~108; ambientPa ~45.

**Dead code after the cuts** (grep again before deleting)
- Delete `src/actors/crowdSkinKit.ts`; `paperWords` in `src/cinematic/subDescentPapers.ts`; the unused parts of `src/ai/labBKillTestKit.ts` (`sinkInto`, `clearance`, `worldCapsules`, `joints`, `cartSolidAt`, `Solid`, `WorldCapsule`; `labBKill` stays); the `boardMode` userData line in `src/world/kit/transit.ts` (~1448).
- Drop `export` only: `phoneAt` (topsideCallTimeline), `lensFov` (cinematic timeline), `headingToward` (securityRoomTimeline), `yawedFootprint`, `HOPPER_BOXES`, `HOPPER_LAMP` (`src/world/kit/freight.ts`).
- Test-local leftovers: `WING`/`FREIGHT` in researchWing.test, npcKills' `LEVEL_ANCHORS`, `R08_MARKS`, `r08Run`/`r08Recorded`, R08 frame helpers, `RUN_SOUNDS`; intro/quiet's `headlessSlice` imports.
- Stay: `bladeTestKit`, `creatureTestKit`, `castModelTestKit`, `mp3TestKit`, `freightTestLevel`, `squadFightKit`, `headlessSlice`.

### D7. Unaudited folders
`src/game`, `src/app`, `src/core`, `src/data`, `src/physics`, `src/dialogue` and `scripts/*.test.ts` get one pass under D1 when implementing; expect mostly KEEP (validators, logic).

## Risks / Trade-offs

- [A cut test was the only guard for a real rule] → each group is read before deleting; a test that turns out to be a rule stays; spec-named failures stay (`test-suite` delta).
- [Motion regressions found later, by eye] → accepted; the smoke check catches load failures, the sandbox shows the rest.
- [Other agents have uncommitted edits in some test files] → leave those files out until their work lands; the shared git index means stage only this change's hunks and commit at once.
- [Shared builds leak state between tests] → only read-only tests share; mutating tests keep their own build.
- [Typecheck breaks from removed exports used elsewhere] → `npm run typecheck` after each group.

## Migration Plan

Land by group (policy, whole files and dead code, trims per folder, shared builds, smoke check), each its own commit, each with typecheck and the touched test files passing. Rollback is reverting a group's commit.
