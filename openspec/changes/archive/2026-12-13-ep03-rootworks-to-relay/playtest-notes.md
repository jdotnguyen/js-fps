# Episode 03 verification

## Before the change

Frozen Episode 03 scratch build, headless Chromium, High, 1280 × 720, 150 animation frames after warm-up per jump. Memory comes from `memprobe` in each tab. Texture and buffer figures are decimal MB from the GL counters. They measure allocations, not physical residency.

| Live view | Median / p95 ms | JS heap MB | Textures / buffers MB | Programs | Audio MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Stairwell top](playtest/before-stairwell_top.jpg) | 16.8 / 66.7 | 374 | 2703 / <1 | 151 | 157 |
| [Conservatory](playtest/before-conservatory.jpg) | 16.7 / 16.8 | 377 | 3326 / 76 | 193 | 346 |
| [Signals](playtest/before-signals.jpg) | 16.7 / 16.8 | 310 | 3308 / 76 | 193 | 304 |
| [Breakers](playtest/before-signals_breakers.jpg) | 16.7 / 33.2 | 318 | 3312 / 76 | 193 | 311 |
| [Relay](playtest/before-relay_climax.jpg) | 16.7 / 16.8 | 333 | 3308 / 75 | 193 | 308 |

The stairwell sample caught streaming still in progress. Compare the two Signals samples with [the previous High measurements](../2026-12-13-ep03-left-outside/playtest-notes.md#memory-and-frame-rate) and the 1 ms allowance over their 16.7 ms medians.

From `conservatory` the player walked straight to the clearing (4, −35) and stopped. The lift started at 75.98 s, the pass at 123.53 s and live stealth at 143.67 s. Minimum horizontal separation sampled from the creature's sound position was 2.61 m during the reveal and 5.32 m in the first eight playable seconds. All timings use simulation seconds from entry.

## Integration checks

A preliminary off-axis run stayed on the entry terrace. The bench fallback began at 30.00 s and the first impact interrupted the last line at 34.78 s. Both shared hails finished (36.18–42.42 s and 44.58–49.50 s), before the doors released at 54.48 s. Control returned at 71.12 s. This build still had the original garden geometry. The bars were small against the foliage, so the final pose brings only the Episode 03 radio nearer the eye.

## December 13 integration, scratch saves

- Direct walk through the rebuilt garden, stopping at (4, −35). Giles reached the bench at 22.02 s. The climb started at 26.20 s and cut his last remark at 26.82 s. The first hail played from 28.22 to 34.45 s, the second began at 36.60 s, and the reveal started at 46.50 s. The radio fell silent at 78.07 s. Live handoff was 79.28 s with 2.98 m minimum separation in the next 4.5 s (1.55 m during the approach). This was 64.39 s earlier than the old handoff. We subsequently sped up the approach and return.
- In the [cast sandbox](playtest/gallery_hush.jpg) the quiet gesture needed a clear index finger. Checked the pointing hand on [both](playtest/gallery_point_L.jpg) [sides](playtest/gallery_point_R.jpg). In the game the [glass insert](playtest/direct-conservatory-quiet.jpg) showed his hand and face. The [full](playtest/direct-conservatory-5.jpg), [one bar](playtest/direct-conservatory-1.jpg) and [blank](playtest/direct-conservatory-0.jpg) shots exposed an animation bug in this build. The shutter had moved out of its frame. Gave the shutter and all sliding gates a parent to preserve local travel after room attachment.
- [Blackout](playtest/art-conservatory_dark.jpg) showed the yellow rail and the return route. The first lower views had dark valves, filters and central roots. Moved the collar light clear of the roots and gave the manifold and mouth a small inspection fill.
- On the [board](playtest/late-board.jpg) played channels 03, 01, 05, 02, 04, 06, 07 using the interactions' events in a separate browser check. The local knock followed 07. The hand was hard to read, so the waiting room now has a strip above the glass. The anchor belongs to the patient side of the partition.
- [At the intercom](playtest/late-plea.jpg) Mina's dressing was visible and the outer glass fractured behind Hale. His plea ended at 48.92 s, her answer played at 49.30–52.80 s, [flooding](playtest/late-water.jpg) started at 52.83 s. The dry-side console became available at 57.07 s. With completion of Signal Lock injected at that point the buoy, notebook, cameras and completion followed at 57.07, 90.47, 101.33 and 111.90 s. The game tore down the debug scene at credits. This check did not exercise the packet controls.

### Automated checks

`npm run typecheck` passed. `npm test -- ep03` with the focused files below passed 417 tests in the final run, including both shared hail references, Episode 02 handset isolation, the new gates, clearances, all hunter routes, two new restores, old objective flags and the one-transfer recovery. The tests print existing Node import-attribute warnings when attempting to load optional motion packs.

```powershell
npm test -- ep03 src/core/input.test.ts src/ai/npcs.test.ts src/actors/handPhysics.test.ts src/actors/bandage.test.ts src/audio/radio.test.ts src/app/audioSamplePlan.test.ts src/render/viewmodel/viewmodel.test.ts src/world/setpieces/conservatory/liftClimb.test.ts src/world/setpieces/conservatoryEncounter.test.ts src/world/setpieces/conservatory/steps.test.ts src/world/setpieces/conservatory/hearing.test.ts src/world/setpieces/conservatory/hunter.test.ts src/world/setpieces/conservatory/domeLights.test.ts src/app/conservatoryWiring.test.ts src/data/creditsAttribution.test.ts src/game/woundStitch.test.ts src/game/signalLock.test.ts src/app/signalsStitching.test.ts src/app/signalsObjectives.test.ts src/app/signalsWayObjective.test.ts src/app/signalsMinaRelay.test.ts src/app/signalsDark.test.ts src/app/relayClimaxWiring.test.ts src/world/kit/signalsWing.test.ts src/world/kit/skybridge.test.ts src/world/setpieces/relayClimax.test.ts src/world/setpieces/signalsWing/steps.test.ts src/world/setpieces/signalsWing/signalsWing.test.ts src/world/setpieces/signalsWing/signalsWingLevel.test.ts src/world/setpieces/signalsWing/darkRisen.test.ts src/world/roomJoin.test.ts src/world/setpieces/conservatory/stalkerPath.test.ts src/world/setpieces/conservatory/stalkerMover.test.ts src/app/stairwellCheckpoints.test.ts src/app/conservatoryObjectives.test.ts src/world/stairwell.test.ts src/world/kit/rootworks.test.ts src/world/kit/conservatory.test.ts src/world/kit/conservatoryDressing.test.ts src/world/kit/foliageScatter.test.ts src/world/conservatoryForest.test.ts src/world/stairwellTower.test.ts src/app/stairwellEncounter.test.ts src/world/setpieces/stairwellChase.test.ts src/world/lightSlots.test.ts src/app/stairwellWiring.test.ts src/app/stairwellDesk.test.ts src/game/game.test.ts
```

`npm test -- src/data/creditsUsage.test.ts src/data/creditsAttribution.test.ts src/data/creditsEpisodes.test.ts` passed 24 of 26 including Episode 03. Two failures outside the scope of the change remain. Episode 02 uses office models 1 and 3 and still lists two removed carts and a cabinet. Episode 04 uses an uncredited electrical box in UR15a. No new third-party asset or voice recording was added.

## Continuous run

Played the frozen Episode 03 build at Medium with a Playwright keyboard and mouse driver, no jumps, warps or gameplay event injection. Times below use the in-game clock, which rolls back on death. The driver read the game state to choose inputs. It skipped stitching and let the bridge and Hale play out.

| Beat | Clock (s) | What happened |
| --- | ---: | --- |
| Tower top → garden | 81.2 → 109.8 | The original route and vista led into the lock. |
| [Shutter](playtest/reveal3.jpg) → [radio](playtest/mediumhand.jpg) → first live choice | 189.7 | 79.9 s from entry. Closest approach about 3 m at release. The player could freeze or cut in behind the pass. |
| Lights → [service deck](playtest/stairs1.jpg) | 204.5 → 224.3 | Crossed to grow control, descended under pursuit and used the pump noise to move. |
| Filters → vessel → clear | 230.6 → 241.9 → 268.4 | Took the standing route around the shelf. A diversion upstairs delayed the charge at the lever by about 13 s. |
| Reunion → Exchange | 274.7 → 275.9 | 85 s alone, 6.3 s from blast checkpoint to airlock. No second cycle. No Giles prompts during the hunt. |
| Board → patient → transfer | 293.9 → 349.0 → 356.4 | Seven channels, 04 refusal and 07 last. Followed the knock, skipped the wound, reached the lit transfer. |
| Dark office → [power](playtest/journey-cp_signals_powered.jpg) | 363.4 → death at 390.3 → 370.1 | Died fighting, restored lit, held the transfer again and ran through without firing. |
| Bridge → [Hale](playtest/journey-cp_relay_gallery.jpg) → dry console | 373.7 → 465.7 → 522.9 | Held at the far door for the welder talk. Confrontation took 57.2 s. |
| Console → episode complete | 574.9 → 619.5 | Tuned with keys to 95%, flushed 7/7, saw the notebook exchange begin and the title reported Episode 3 complete at 10:19. The driver stopped when it saw title mode, before checking the roll. |

The 47 s stationary stretch in the clearing included a 15.7 s speech gap as Giles negotiated the bench. Removed the blocking walk wait. Preserved the hails. The descent was the longest active traversal (19.8 s under threat). The later 5–9 s stationary waits at the board were audible calls. The driver spent 35.3 s idle after the flood awaiting directions and briefly went back toward the disabled private lift by mistake. Its automatic 11.7 s “walk” during the closing dialogue was a held key at the console with no change of position. Neither is a required walk. Kept the pump destination after a diversion, sped up the long approach, let Okafor finish answering across the airlock threshold, removed competing bridge barks and reduced the gaps in the welder conversation.

## Campaign build, December 13

In a second private, unscoped build, loaded all 18 checkpoints from `stairwell_top` through `relay_post_flood` on both High and Low. Called the title-load path with manual snapshots from a different room, obsolete optional control and Exchange breaker flags. Checked positions, active objectives and event traces. Both sets selected the right floor and cleared both old objectives. Only the patient checkpoint offered the pistol alongside a main objective. Each restore used the same tab in its pass. Low also used muted sound, reduced effects and physics off. Objective markers were off for both sets. These are synthetic old saves. No live player saves were used.

### Frame time and memory

Same headless Chromium configuration and sample count as the baseline. These samples share a campaign session, so streaming, retained resources and heap collection differ from per-tab Episode 03 samples.

| High view | Median / p95 ms | JS heap MB | Textures / buffers MB | Programs | Audio MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stairwell top | 16.7 / 16.8 | 379 | 3389 / 70 | 195 | 483 |
| Conservatory | 16.7 / 16.8 | 363 | 3389 / 70 | 195 | 746 |
| Signals | 16.7 / 16.8 | 375 | 3425 / 83 | 195 | 777 |
| Transfer | 16.7 / 16.8 | 370 | 3419 / 83 | 197 | 786 |
| Relay | 16.7 / 16.8 | 365 | 3398 / 79 | 197 | 786 |

The two Signals medians match the earlier 16.7 ms and clear the 17.7 ms limit. At that cap the display cannot show any GPU headroom. The Exchange used about 117 MB more texture allocations and 7 MB more buffers than the scoped baseline. The campaign build warned that its `all` chunk was 1852.5 kB against 1500 kB.

### Plate review

- **00** — The garden and gallery share a wall, the descent doubles back under the beds and the escape comes up beside Signals. Kept the glass [bridge on High](playtest/high-skybridge_entry.jpg) and [Low](playtest/low-skybridge_entry.jpg). The [High](playtest/high-signals_breakers.jpg) and [Low](playtest/low-signals_breakers.jpg) transfer is now on the direct route.
- **03** — [High](playtest/high-descent.jpg) and [Low](playtest/low-descent.jpg) from the stairs back up. The yellow rail reads through the blackout. The top landing has less hanging growth than the painting.
- **04** — [High](playtest/high-rootworks.jpg) and [Low](playtest/low-rootworks.jpg) from the pump start. Roots divide the walking lanes, the left spill is warmer and the trench is shallower than in the art.
- **05** — [High](playtest/high-crouch.jpg) and [Low](playtest/low-crouch.jpg) crouched. The narrow lit slot opens onto the vessel side. The first timed capture missed the investigation.
- **06** — [High](playtest/high-conservatory_tank.jpg) and [Low](playtest/low-conservatory_tank.jpg) from the valve checkpoint. The red practical and green cylinder read at arm’s length. The lever is across the bay.
- **07** — [High](playtest/high-knock.jpg) and [Low](playtest/low-knock.jpg) looking back at the window after 07. The strip picks out Mina's raised arm above the fallen staff. The live board and window take a turn to see together.
- **08** — [High](playtest/high-intercom.jpg) and [Low](playtest/low-intercom.jpg) at the partition. Compared with the [plea](playtest/late-plea.jpg), the blue outer window holds the fracture and the inner glass stays dry. The game keeps free look and a wider view of the figures than the painting.

The stair, knock and intercom comparison views used a debug camera to match the angle. In the detached views a headless white coat is Okafor's first-person body at the checkpoint. The linked comparison angles keep it out of shot.

- **01** — Rechecked the repaired shutter and silent gesture in [High](playtest/fresh-conservatory-quiet.jpg) and [Low](playtest/lglow-conservatory_lift-quiet.jpg). The hand is visible through a wider window than in the portrait plate.
- **02** — High [five bars](playtest/fresh-conservatory-5.jpg), [one](playtest/fresh-conservatory-1.jpg), [off](playtest/fresh-conservatory-0.jpg). Low with reduced motion [five](playtest/lglow-conservatory_lift-5.jpg), [one](playtest/lglow-conservatory_lift-1.jpg), [off](playtest/lglow-conservatory_lift-0.jpg). The view looks toward Giles’s shutter rather than back into the garden.

### Retimed direct walk

Final campaign pass from `conservatory` with a straight walk at High. Replies started 0.53 s after the prior speech finished and the last exchange began at 22.13 s, 0.16 s after Okafor finished. Deck one interrupted at 26.78 s. The hails ran at 28.18–34.42 and 36.58–41.50 s. Reveal at 46.48 s, quiet gesture at 71.15 s, handset at 72.60 s, black display at 74.73 s, lowering at 75.35 s and live play at **75.95 s**. The first decision moved up by 67.72 s from baseline. Closest approach was 1.55 m during the shot and 2.98 m during the first 4.5 s of control. The Low lift jump took 44.22 s from the start of the climb, with a 3.00 m live approach.

### Live encounter checks

- Recorded the scratch game's Web Audio output on High. The pumps give a distinct mechanical rattle for 13 s. The abrupt cutoff exposes heavy footfalls and the growl when the hunter closes in. Standing still at the basin start resulted in a catch 3.25 s after shutdown. After restart, 18 s frozen in the nursery yielded movement and breathing with no companion lines or music.
- On Survival crouched to (10.7, −49.34) in the shelter and sent a loud grate footstep. The lamp swung. The creature took the long way around the housing, stood at (10.6, −51.2) about 13.7 s later and [leaned into the opening](playtest/extra-listener.jpg). The earlier capture at 6.7 s was too early. The reflected light at the top of the slot is strong. The jaw and forelimb are visible. Backed out to −46.95 while it listened. A separate continuous run used the standing bypass.
- Restored the valve checkpoint and used valve and breaker events with real crouched movement to the east. Story, Standard and Survival all reached the blast and clear checkpoint. The lever became live after 20.63, 18.42 and 18.93 s respectively. No checkpoint was written for a partially set trap.
- Replayed the bridge approach holding Space while walking. The skipped crossing released the door at 10.3 s on the checkpoint clock without replaying the talk. The full run reached it early and waited for the release. Tested the private lift feedback with its use event.

### Episode completion

In the unscoped campaign build loaded the dry relay and sent the completed-lock event after the separate keyboard solve. Observed one finish, disposal of the play scene and the [buoy ascent with all seven packets](playtest/extra-roll.jpg) followed by [Episode 03 credits](playtest/extra-credits.jpg). A synthetic save made by changing only the checkpoint ID kept the source save's display label in the menu. The normal playthrough wrote “Episode 3 complete · Surface Relay” with the correct time.

- On Low with physics off and reduced gore, repeated the blast and reached the clear checkpoint. Started on the patient with no pistol, opened the wound, paused, selected Resume and held Space. Reached the friend checkpoint and loaded it separately with Elias active. A first attempt had sent Escape to the hidden menu and stayed paused. Selecting Resume on the visible menu worked.
- The Low traversal through the gap entered at −47 and cleared the far lip at −52.37 without a stop. No scripted investigation was required.
- In the campaign, walking up from the blast before turning into the Exchange played both halves of the reunion, including Okafor’s answer. Paused, quit to title and chose Continue. With the debug jump removed, the autosave returned to (1.1, 32, −72) in Signals. With the original jump in the URL, a second session was also applying the old jump at (4, 27.5, −56.4) over the restore. Disabled application of that jump when loading a stairwell save, including in the entry audio and body streaming plans.

### Follow-up on the valve and restore

Rebuilt and repeated Quit to title → Continue with the original `conservatory_clear` jump **still in the URL**. Returned to the [Exchange](playtest/c4-restored.jpg) at (1.1, 32, −72) with both airlock lines played once.

Traced the 18–21 s valve delay. A player crouching straight across the room intercepted the hunter's path. It doubled back to investigate the player's steps and searched for six seconds before returning. Shortened the search to 2.3 s while the hiss continues. A second trace showed the two passing within 0.3 m without a catch. The set piece was using the standing eye offset even when crouched, so the floor blocked the contact test. Changed the encounter to read the physical player position through the set piece actor interface. Added regression coverage for both problems. The earlier valve timings and continuous run above predate these changes.

In the final build a straight crouched crossing from the valve on Standard was caught at 6.92 s on the checkpoint clock. The same player had passed through the Stalker before the fix. Turning toward the back of the room first and crossing near −54.8 gave the creature room to go by on Story and Standard. On Survival it heard the footsteps, turned and caught the player at 8.03 s. The catch restored the closed valve and no success was registered. These checks used keyboard movement and injected interaction events for the two controls.

On the final repeat took the deeper lane at −56.62, came around the plate and reached the lever at (14.35, −55.24). The Stalker was already striking the vessel. All three runs cleared without a wait at the switch, at 14.53 s on Survival and 14.57 s on Standard and Story, about 12 seconds after opening the valve. The new test suite and typecheck passed. All private scratch browsers and servers were closed. The final checks focused on the changed paths. The full keyboard run was not repeated after those fixes.

### Bench dialogue correction

The earlier direct-walk measurements predate this correction. The first impact used to stop `cons_giles_walk_02` after 4.65 s of a 7.445 s recording. The climb now follows the sequence’s speech completion signal. On a fresh Episode 03 scratch run from `conservatory`, August spoke from 22.13 to 29.67 s, the first impact landed at 30.28 s and both hails finished (31.68–37.92 and 40.08–45.00 s). The reveal began at 49.98 s. Typecheck, strict validation and the 39 encounter, wiring and climb tests passed, including delayed and missing completion checks.
