# One for the Road · implementation checks

## Automated checks

- `npm run typecheck` passed.
- The scoped test runner requires explicit paths after `ep04`. All 40 tests passed across the trial, darts, Breakwater, stages, Nick, dialogue, route, Upper Deck level, departure, opening and ending.
- All 124 checks passed in the shared run covering save, game, player acts, player body, coordinator, level resolution, credits run, credits scenes, relay continuity, asset attribution and usage, and episode session ownership.
- The cast and route checks also covered the two prepared outfits, first-person arm suppression, mid-conversation loads, a blocked lane, reaching the photograph with Josh already there, boarding and the driver leaving.

## Private browser sessions

Used isolated headless Chromium with native pointer lock disabled, scratch storage and the memory probe. These were targeted passes. Debug positioning, generated controller input, direct interaction calls, saved branches and advancing some dialogue were used. The times below cannot predict a first playthrough.

| Check | Observed |
| --- | --- |
| New Game | The full Anvil call and the hold-to-skip path both entered the study. Slot 2 retained Story difficulty in the skipped pass. All seven requested evening jumps resolved to their own stages in scoped builds. |
| Continue | From `relay_post_flood` in the campaign build, fired the relay completion event. Saw the buoy ascent, skipped the remaining roll and chose Continue on the Episode 3 end save. The study opened on Standard at the trial with Josh’s opening line. |
| Body | Looking down showed the torso and legs at the bench and on foot. The Episode 2 dock retained both arms. Both upper-arm scales remained below 0.001 across 3,958 sampled animation frames in a scoped run covering dinner, the desktop, optional objects, packing, camera, stairs, car, restores and darts. Checked the visible results separately in portraits and steep-pitch views. |
| Interaction audit | Restored a fixture for each of the first 34 interactions at 740×430 and 490×490. Called the interaction directly and exited any panels using a mouse click or simulated B. All 136 checks passed. Reacquired the latch at 490×490 and 880×490, then pressed RB to reach Jay. Neither arm exceeded the threshold in 3,112 frames through the latch check. This does not verify every throw or every reflection visually under both input methods. |
| Home | Trial retries, marked settings, printing and filing reached the doorbell. Blocked Nick in the doorway, then moved aside. The letter stopped in the bathroom and resumed at the next line. Tried meal help, wine, the toast and declining darts. Visited all twelve discovery groups. Played all three messages, replayed a recording and returned to the notes. Checked the stereo and the ambience bus indoors, on the balcony and on the pavement with reduced effects. |
| Breakwater | Keyboard steering driven from the rendered targets scored 18,500 against 18,400. Exiting and restoring the manual save preserved JOS in first place. The run took about 48 simulation seconds. |
| Darts | Simulated Xbox input covered direct throws and the match controls. Restored a 120–120 finish, threw 70 mm from centre with the mouse, blocked the lane and stepped aside. Nick threw 26 mm and won 38–39. A rematch started at zero, was suspended and abandoned. Another restored final turn produced a Josh win at 39–38. Practice left the record alone. |
| Packing and phone | Tried both case orders, checked the seal, highlighted a paper, changed jumper and reloaded with dialogue pending. Pausing left the countdown at 9.5 seconds. A miss left no image. Solo and paired captures succeeded. Inspection after loading matched the saved JPEG exactly. The revised pair captured with reduced flashing used 42,419 characters of the 65,000 limit. |
| Station | Two separate latch tests carried a solo photo and an opened-bottle pair respectively. Jay reached `cp_ud_departure` without apartment story flags. The paired branch retained all 42,419 characters. Katie crossed the platform to the access reader and the door opened. Entering U01 set `cp_ud_start` and showed a single episode title. Reloading a station snapshot without the evening field kept the player there and did not replay the title. |
| After the lift | The full build reached the roll from `ud_lift`, credited Sho 80, showed the default daylight scene and ended at the failed reply. Continue offered the Episode 5 transmission according to its current coming-soon manifest. Separately rendered the daylight module with saved photos, both bottle states, 38–38 and 40–39, and a reconstructed solo portrait. Simulated failed set preparation, observed the complete reduced-motion receipt, then aborted playback and checked the canvas was removed. |

### Final campaign check

After Episode 3 Continue, restored a return fixture in the study and used the latch. With no match flags the apartment correctly recomputed 38–38 even when the injected summary said 41–40. For a custom apartment fixture set `road_josh_wins` and `road_nick_wins` too. At Car B the solo composition remained. Loaded a separate 41–40 station snapshot at Lift 01. Called the lift and played through the exchange, sped up the names and watched the full 30-second scene. The fridge door closed on the sealed bottle, the board showed 41–40 and Nick settled into the chair. The receipt reached 07 / 07. The reconstructed solo photo, warning, new message and UNDELIVERED all appeared. The canvas was removed. Continue opened Episode 5’s Coming Soon transmission screen.

This earlier pass used a checkpoint jump between Car B and Lift 01. The private browser and servers were closed.

### Follow-up interaction review

Revisited all 35 locations with keyboard and mouse and a simulated Xbox pad. Restored positions at the relevant stages, looked down and then refocused on each target, using E or RB and mouse or pad controls. Used direct interaction calls for setup and repeated the earbud pickup from a reachable position after a fixture landed behind the desk. Checked latch focus in all four passes. The preceding transfer checks cover using the latch. Reviewed images of the panels, glazing, prints, mirror, four digital photographs and live and saved phone images. All four pair captures survived reload. Pausing held the counter at 9.22 seconds. Four complete three-round darts matches used mouse or RT to fire and scripted positioning to yield the lane. Reviewed all 72 impacts including Nick’s throws. No Josh hands appeared. Neither upper arm exceeded 0.001 in 12,225 sampled frames. The live countdown partly obscured the narrow preview, so its caption was moved to the left.

## Timing and memory

On short displays long captions can reach the bottom of a focused panel. Use the panel scroll area to reach low controls. The small aiming target and Nick waiting for a clear throwing lane were the two places to slow down during darts. The timer pauses with the game. The solo option avoids the walk back to the mark.

The short route from the bench through the return objective took about 57 simulation seconds with debug placement, shortened dialogue, meal help, skipped darts and a solo portrait. The simulated pad opened the trial, admitted Nick, joined dinner, declined the toast and started the walk to the car. In the exploratory pass the accelerated route reached the paired photo about 150 simulation seconds after instrumentation started. It included the desktop run and shortened conversations. The automatic timer initially stalled if Josh arrived first. Routing Nick from the table side resolved it. The seated body originally disappeared when the eye lowered. The chair pose fixed that. A panel can scroll on short displays. The developer overlay obscures the top right of the preview in debug mode.

The first flat-to-station observation changed the probe's Three.js geometry count from 336 to 1,705 and audio from 327 to 136 MB. The two station loads reported 664 and 663 WebGL textures. Flat restores stayed at 342 WebGL textures in the later run. After the full-build credits the menu reported 4 WebGL textures and 49 MB of audio. A fresh return to the desk measured 341 WebGL textures. These counters come from separate runs and do not establish a general allocation budget.

## Recording status

All 304 lines have unique, decodable MP3s. Josh has 128 lines, Nick has 172 and the newsreader, documentary narrator, landlord and recruiter have one each. Each line matches its assigned speaker, voice and model in the take history. The final 61 recordings filled the remaining four Josh lines, 53 Nick lines and four supporting parts. File hashes confirmed that the previous 243 recordings were unchanged.

Recovered 12 Josh lines from the long pauses in the fifth recording, including the spoken number 18,500. Tightened the lead-in to the trial hint and the pauses around the Christmas remark and goodbye. Re-cut six Nick lines around the score and rematch. Recorded the missing packing question, reunited the two halves of Nick’s “I don’t know. A fish.” reply and kept one complete read of the repeated bulletin. Listened to the held “Hey” before accepting it and retook the graduation joke for clarity. The cuts are documented in `scripts/vo-recuts.json`.

Listened to all 61 final lines and checked the dinner and packing exchanges in sequence. The decoded peak across all 304 files was −1.18 dBFS. Median per-clip RMS was −18.0 dBFS for Josh and −18.2 dBFS for Nick. The 13 focused episode tests, 26 voice tooling tests and `npm run typecheck` passed. The chapter test now fails on missing audio references as well as missing files.

In a fresh Episode 4 scratch build, Chromium loaded all 304 voice files without request or page errors. Checked Web Audio playback and speaker captions for the first six lines of the letter at `road_dinner` and all five packing lines at `road_pack`. Used direct interaction at dinner and a restored dialogue queue for packing. Closed the browser and stopped the private server.

## Campaign pass after the additional recordings

During a fresh campaign run, the toast, packing, letter and favour exchanges progressed into the timed photograph. On a 410×434 viewport the corrected countdown cleared the preview by 43 pixels. With debug positioning, activating several packing interactions in rapid succession can briefly stack notifications over the captions on short screens.

Started at `road_start` on an unscoped private build with scratch storage. Used the trial’s three dial controls, filed the result, invited Nick in, joined dinner and toasted forty-seven. Packed all six items, wore the badge, took a paired photo and followed the downstairs and car exchange through the latch. Jay received the exact 42,451-character image in Car B. The probe counted 317 WebGL textures at the latch and 640 on station entry.

Used debug positioning, direct interaction calls and simulated combat hits. Saw a single Upper Deck title. Progressed through Muster and Security, looked through the Commons window, retrieved the maintenance key, opened Laundry and recovered from a death at the Laundry checkpoint. Took the access card, isolated steam, aligned the motor, connected reserve and transfer, swiped the card and called the lift. Rail Walkway and Lift 01 checkpoints both retained the original photo. No late-game save or ending jump was substituted in this run. Movement, combat difficulty and first-play timing need separate evaluation.

The end save read “Episode 4 complete · Lift 01 Landing” on Standard. Sped through the names and watched the full after-roll scene. The board read 38–38. All seven packets arrived and the phone displayed the paired photo, warning and UNDELIVERED. Compared the 364×228 region with a scaled decode of the JPEG saved in the flat. The average absolute channel difference was below 0.002 on a 0–255 scale. The title returned with four WebGL textures and 49 MB of audio. Continue opened Episode 5’s Coming Soon screen with Play Transmission available. Closed both private builds and the isolated browser and removed the temporary audit outputs.
