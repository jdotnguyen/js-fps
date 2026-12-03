# Tasks

Suggested model and effort for every phase: Opus, high. The work touches AI, animation and rendering.

Use these skills where they fit:
- `threejs-gameplay-systems` for attack and reaction design (groups 2–5).
- `threejs-aaa-graphics-builder` for the wound shader and blood (groups 3 and 6).
- `threejs-audio-generator` for sound effects only (group 7). Voice lines use Gemini per `docs/voice-casting-standard.md`.

Follow AGENTS.md "Shared Machine": run only the touched test files, use your own `npm run playtest:serve` with `?slot=scratch`, and close every browser when done.

## 1. Baseline and plumbing

- [x] 1.1 Before changing any code, add a squad down-rate simulation to `src/ai/enemySim.test.ts`: the R06 and R11 fights on Standard, the shipped seeds, the current tuning. Record how often each mate goes down. Verify by running it and writing the numbers into design D11.
- [x] 1.2 Pass `(amount, from, kind, side)` from `wireSquadToEnemies` to `squad.damageMate(id, amount, blow)`, and add `'latch'` to `AttackKind` (D1). Verify with a `squadEnemies` unit test that a swipe reaches `SquadMate.hurt` with its kind, origin and side.
- [x] 1.3 Add `squadDamageTaken` to `src/data/types/difficulty.ts` and to all three difficulties in `src/data/difficulty.json` (D11), and apply it in `SquadMate.hurt`. Verify with a test that a 15-damage swipe costs less on Story than on Standard, and more on Survival.

## 2. Hit reaction, voice and sound

- [x] 2.1 Resolve each blow to a `BodyHit` on the mate's body (D2). Verify with unit tests: a swipe from the right lands on the right chest or upper arm, a latch lands on a shin, and a missed ray falls back to the joint surface.
- [x] 2.2 Add `Humanoid.applyBlow`: a smaller blood burst plus `woundSpurt` at the hit, and an `animator.kick` flinch. Add the 0.25–0.35 m step away through the motor, and make `hitT` gate firing for 0.5 s (D3). Verify with tests that the mate moves away from the attacker within 0.3 s and fires no round for 0.5 s after a hit, and that reduced gore halves and darkens the blood. Check it in the cast motion sandbox (`docs/cast-motion-sandbox.md`).
- [x] 2.3 Play `hitClaw` or `hitBite` positionally at the hit point. Verify with an audio wiring test that a squad swipe plays a claw impact at the mate.
- [x] 2.4 Emit `squad:hurt` and add the per-mate hurt path to `BarkSystem`, with its gap, delay and blocking rules (D10). Verify with `barks.test.ts`: a grunt plays after a hit, a lighter second hit within 1 s plays nothing, and nothing plays over a story line or while the mate is scripted.
- [x] 2.5 Write the `mate_hurt`, `mate_grabbed` and `mate_latched` lines in `barks01.json` for both mates. Record them with `scripts/vo-generate.ts --ids … --apply`, then `--accept`, then run `scripts/vo-check.ts`, per `docs/voice-casting-standard.md`. Verify that `vo-check` passes and that the content tests for barks, speakers and `vo-takes` pass.

## 3. Wound slots

- [x] 3.1 Move the hit-marks atlas loader to a cached shared promise used by both `post.ts` and the body materials. Verify that the post grade still draws Jay's claw marks, using the existing hit-marks tests and a browser check.
- [x] 3.2 Add the wound uniforms, `vBodyNormal` and the fragment code to `src/actors/bodyMaterial.ts`, and bump the hook keys (D8). Verify that shaders compile for procedural and imported bodies, with a headless material compile test or a browser check showing no shader errors in the console.
- [x] 3.3 Add `Humanoid.addWound(hit, swingDir, kind)` (bind-pose mapping through `boneInverses`, oldest slot reused) and `clearWounds()`, and advance ages on game time. Verify with unit tests for the bind-pose mapping round trip, the seventh-wound replacement, the 20 s dry and 90 s fade, and that pause holds ages.
- [x] 3.4 Write a wound from each squad blow (D2): swipe and grab give a claw cell along the swing, bite and latch give a bite cell. Use dark scuffs under reduced gore. Verify in the cast motion sandbox on both `mechanic.glb` (Giles) and `doctor.glb` (Okafor) that a mark sits at the struck point, follows walk, kneel, downed and get-up, never shows on the far side, and fades by 90 s. Save screenshots under `previews/shr/`.

## 4. Motion clips and poses

- [x] 4.1 Survey the CMU index for a stomp or front kick, and for a fall-to-knees take, that suit D7 and D9. Record what you find, or that you found none, in `docs/mocap-sources.md`. Verify that the doc table lists the takes chosen or states the hand-authored fallback.
- [x] 4.2 Bake the stumble (`104_13` or `22_12`), the left and right limp (`77_19`–`77_24`), and any stomp or kick take found in 4.1 into the core library through `scripts/mocap.sources.json` and `scripts/bake-mocap.mjs`. Credit them in `CREDITS.md`. Verify that the bake passes its 2 MB core limit, that `mocapPacks.test.ts` passes, and that the clips play in the sandbox.
- [x] 4.3 Author `squad_grapple`, `squad_shove_0/1`, `squad_collapse_0/1`, `squad_guard_L/R` and, if no take was found, `squad_stomp_0/1` in `src/data/poses/squad.json`. Map them in Giles's and Okafor's motion profiles. Verify that `castMotionCoverage.test.ts` covers the new activities and that the sandbox shows each on both mates.

## 5. Grabs, latches and escapes

- [x] 5.1 Change the director to one grabber per target with `director.grabber` kept as the player's, plus the one-squadmate-held rule and `SQUAD_GRAB_SHARE`, excluding `bladeHunter` (D4). Verify with `enemy.test.ts` and `enemyDirector` tests: squad grab rate is under the player rate over seeded runs, a second squad grab becomes a swipe, Jay can be grabbed while a mate is held, and all existing grab tests pass.
- [x] 5.2 Give `squadTarget` `grab`, `isGrabbed`, `releaseGrab` and `latch`. Make `squadEnemySource.grabbing` report the target id, and wire `enemies.shove` (D4). Verify with a `squadEnemies` test that a grab on Okafor is reported for Okafor and that `shove` staggers and releases the grabber.
- [x] 5.3 Make the mate stop, face the grabber, hold `squad_grapple` with a sway, and shove at 1.0 s (±0.2 s), with Giles's point-blank follow-up from his magazine (D5). Verify with squad tests: the shove lands at 0.8–1.2 s, the grab ends as `'escaped'`, Giles's follow-up shots come out of his magazine and become a reload when empty, a revive in progress pauses and resumes with its progress kept, and Jay's shots reaching `GRAB_BREAK_DAMAGE` free the mate. Review in the sandbox that the two bodies don't overlap.
- [x] 5.4 Add the low-reach windup and the `latch` state for crawlers and draggers against latch-capable targets (bite ticks, claw ticks, and `pullDown` at 1.2 s), with an armless crawler biting only (D6). Verify with `enemy.test.ts`: "crawl bites low and close" (`:252`) still passes for Jay, a crawler latches a squad target and bites, a dragger pulls the mate to one knee, and an armless crawler only bites.
- [x] 5.5 Add the mate's stumble, look-down and stomp at 0.8–1.3 s (15 damage, 0.8 s stagger, 0.6 m push), with Giles firing down half the time when loaded (D7). Verify with squad tests that the latch always ends within 1.3 s on a mate who isn't down, and that the stomp's damage and stagger reach the latcher. Review in the sandbox on both mates against the crawl clip and the drag.
- [x] 5.6 Make the latch physical (D13): put every alive target's feet into body separation, stop crawlers and draggers at `CRAWL_STANDOFF` measured from the head end with the root at least `CRAWL_ROOT_MIN` from the target's feet (Jay and any target), IK the grabbing hand to the ankle or shin bone with a contact offset and keep it pinned while latched, clamp head and torso outside the leg capsules, pin and tug the held foot, and play reach, grip, pull-in, bite and a visible release on the stomp. Verify with the 5.7 test.
- [x] 5.7 Add a latch-contact test that samples a latch through every phase and asserts that no crawler joint penetrates the mate's foot, shin or thigh capsules by more than 3 cm, that the crawler root stays at least `CRAWL_ROOT_MIN` from the mate's feet, and that the grabbing hand stays within 8 cm of the ankle or shin while latched. Add the root-distance assertion for a crawler closing on Jay. Verify by running it.
- [x] 5.8 Review the latch in the cast motion sandbox from at least three angles (side, front, top-down) on both mates with a crawler and a dragger, covering reach, grip, pull-in, bite and the stomp release. Save screenshots under `previews/shr/`.

## 6. Wounded carriage and collapse

- [x] 6.1 Add the wounded carriage at half health or less: limp after a leg wound, guard otherwise, skipped on Giles's arm while his story injury weight is above 0. Keep it through a revive, and clear it on restore (D9). Verify with squad tests that the carriage is chosen by the last wound, survives a revive, never applies while `setInjury` weight is above 0, and clears on `requestPlacement`.
- [x] 6.2 Replace the snap to `squad_downed` with the collapse sequence (D9). Verify with a test that a mate at 0 health reaches `squad_downed` after 0.6–1.2 s, and that revive and get-up still work. Check in the sandbox.
- [x] 6.3 Clear wounds, carriage, grapple and latch on `requestPlacement`, and on restart and leaving to the title (D11). Verify with a checkpoint-restore test that both mates show no wound slots and no carriage after a restore.

## 7. Sound effects

- [x] 7.1 Generate the stomp (3), shove (2) and ankle-latch scrabble (2) sounds with ElevenLabs per `docs/audio-assets.md`. Add them in a new `src/audio/sounds/squad.ts` area listed in `index.ts`, and credit them in `CREDITS.md`. Verify that the audio asset tests and `creditsAttribution` pass for the new rows, and listen in the sandbox.

## 8. Tuning and integration

- [x] 8.1 Rerun the 1.1 simulation with the full change and tune `squadDamageTaken`, `SQUAD_GRAB_SHARE` and the latch timings until Standard goes down no more often than the baseline. Verify that the simulation test asserts this and the tuned numbers are written into design D11.
- [ ] 8.2 Run `npm run typecheck` and the touched test files. Then do a browser playtest of R06, R09 (crawlers and draggers on the squad) and R11 on Standard. Check that hits read on both mates (flinch, step, blood, grunt, mark), that a grapple and a latch each end in a shove or stomp, that marks fade, and that a checkpoint restore clears them. Save screenshots under `previews/shr/`, and list anything that wasn't checked.
