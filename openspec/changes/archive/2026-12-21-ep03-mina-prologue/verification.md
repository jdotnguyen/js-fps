# By Lunch · Implementation review

[Tasks](tasks.md) · [Playable script](script.md) · [Scratch routes](../../../../docs/PLAYTEST.md#episode-3-by-lunch)

## What was played

All in-game checks used private playtest builds, an isolated headless browser, a pointer-lock stub and `slot=scratch`. I used debug placement to move between some scenes and restore checkpoints. These runs verify individual interactions and transitions. They cannot establish natural walking time.

- **Admin.** Episode 1's exchange keeps the Crew label. In Episode 3 the phone is in reach from a seated start. The coffee exchange releases the seated view, and walking away also stands Mina up. Checked both mugs, the optional sip and interruption, forms, drawer, photograph, callback list, diary, pass and folder. Verified Jay's visit, the case, both manifest pages, the lunch exchange, the announcement and the staff reader. The optional diary inspection and later collection have separate interaction ids.
- **Continuity.** On Episode 1's scratch build I fired the existing errand completion events in Admin–Hydro–Dive and Dive–Hydro–Admin order. Both showed the Gallery objective, the senior-staff PA and the two places at the window only after the third errand. The sequence test covers all six permutations. The breakfast service, TV and open galley are shared. Upper Deck keeps its closed pass. Mina's lunch settings follow her own announcement.
- **Route.** Mina leaves R14b by the staff stair, then passes U06, Security, Muster, Operations and the rail to U18. R16b is the separate approach to the Deck 1 lobby for Tomas and Giles. Checked Episode 1 reception and terminal, Episode 2's terminal return and Petrakis, and Episode 4's landing, Operations and sealed staff access. The shared stair and working car have motor clearance tests.
- **Lift.** An early floor selection waited for Elias. Checked the clear doorway, carried bag becoming the corner bag, indicator and Deck 9 alarm. Walked down the garden ramp. The door stayed open for Elias, closed behind him and then his bag exchange played. The safe garden led to the local phone. On Tomas's visit CAM 01 showed the bag. Suppressing the feed's first-frame flag in the browser produced CAM 01 FAULT and Giles's alternate confirmation.
- **Signals.** Tested keyboard, pointer and simulated gamepad input, digit correction, hanging up and retrying, both call orders, Director dialling, the optional Medbay attempt and reporting back to Duval. Tested clipboard review, different interview orders, releasing the door too early, retrying, and a manual reload during Abara's rescue. The five earlier entries and Medbay reply survived. The sixth entry completed once. The signed sheet was readable on Tomas's visit. Also checked captions with the game mix muted and the rescue with reduced motion and flashing.
- **Bridge.** Walked with the party and overtook them on another run. The guard, six arrivals and Elias reached the threshold with Mina. The operator remained behind. Hale led the group and waited for acknowledgement. The cut precedes injury and call 07. Compared the standalone Main Stairwell preview and cast motion samples with the in-game poses. Watched the film normally and tested skipping it. Only the live desk showed the episode title.
- **Campaign.** New Game played Meridian and the time card. A second pass used Episode 2's train ending and credits Continue. It started at the telephone. Continued that scratch session using checkpoint restores at the clipboard, bridge, patient, relay door and flooded console. Transmitted seven packets and reached `cp_ud_departure` via Continue. Checked an independent Episode 5 developer start, all four feeds, the evidence exchange and use of the private lift charge. The morning keeps that reveal for Episode 5.

The glass at Admin gives a narrow view past the galley. I checked the table settings up close by placing the debug camera in R02. The door itself stayed locked. Hand and prop movement uses the existing rigs and scene poses. The sandbox shows the base gestures. The actual exchanges, assisted door release and crossing were checked in the level.

## Time and memory

| Scratch observation | JS heap MB | Audio MB | Geometries | Textures |
| --- | ---: | ---: | ---: | ---: |
| Campaign reception | 459 | 653 | 1,542 | 634 |
| Campaign after rescue reload, before crossing | 523 | 761 | 1,898 | 648 |
| Campaign between worlds | 853 | 67 | 0 | 0 |
| Campaign at Tomas's desk | 721 | 661 | 1,184 | 658 |
| Episode 3 only at Tomas's desk | 762 | 729 | 1,184 | 658 |

Both transitions released the old scene before the next became playable. The in-between sample had one GL buffer and zero programs. At the desk both runs had 5,267 buffers and 239 programs. Mina's UI, actor set, dialogue and interaction hooks were gone. The New Game run restored the carried pistol with 12/36. These are point samples from `memprobe`, without forced GC. They do not establish a long-term memory trend.

## Pacing review · task 6.2

**Mina took 8:56 briskly and 11:35 with exploration.** The exploratory pass finished 25 seconds short of the 12–15 minute target. The complete New Game opening reached Tomas’s desk in **10:28** and **12:59** respectively. Keep the current route. The biggest opportunity is helping people find the optional interactions.

Both timed passes used Episode 3 New Game on Standard in a private campaign build, at normal speed with the final recordings. The timer ran from difficulty selection through Meridian, the time card, Mina, the level change and Main Stairwell to the live passenger objective. The playable splits below start when the reception phone becomes usable and end when Mina finishes answering Hale. The earlier assisted 10:33 run is excluded.

| Elapsed from first control | Brisk | Exploratory |
| --- | ---: | ---: |
| Pass taken | 0:31 | 1:16 |
| Pass placed on Hale’s desk | 1:16 | 2:05 |
| Jay’s visit ends | 2:26 | 3:15 |
| Manifest discussion ends | 3:17 | 4:21 |
| Staff stair unlocked | 4:07 | 5:01 |
| Lift called | 4:53 | 6:01 |
| Car reaches Nine | 5:08 | 6:16 |
| Signals Exchange entered | 5:38 | 7:06 |
| Registration begins | 6:32 | 8:10 |
| Fifth interview ends | 7:32 | 9:53 |
| Abara registered | 7:52 | 10:13 |
| Group sets out for the bridge | 8:13 | 10:47 |
| Mina’s final reply ends | **8:56** | **11:35** |

I used a headless Chrome session at 1152×648 with a guarded pointer lock, scripted keyboard and panel input, and camera aiming. Both routes used normal walking, collision and interaction checks. Neither timed run used skips, pauses, reloads, warps or checkpoint starts. Timings include reading, looking around and course corrections. The route was known in advance, so these are two samples, not a first-time player average. A separate exploratory attempt opened Pause on a scripted Escape after the diary. A browser Escape press closed it normally on retest. I discarded that attempt and started over from Meridian using the paper buttons.

The brisk pass used standard effects. The exploratory pass used reduced motion and reduced flashing, checked both manifest versions twice, inspected the photograph, drawer, callback list and diary, squared the forms, tried the coffee, spoke to Elias, looked around Operations and the garden, corrected a dialled digit, reviewed the clipboard twice and rang Medbay for Duval. The six rows and three staff accounted for all nine people. Both runs showed captions for every line encountered (151 and 160 respectively), including the two PAs. The arrival knock and rescue still read clearly with reduced effects. Both runs played the film through and showed the title once over the live desk.

### Where the time went

- **Admin.** The brisk route arrived at Hale’s desk about 29 seconds before the pass could be placed. The variance discussion was still playing, followed by Hale’s call. Stopping near Elias revealed four more lines about management and made better use of that stretch. Consider cueing the player to stay near him. The manifest gives the lunch promise its context. Preserve the moment when only the passenger rows are crossed out.
- **Travel.** The staff reader to the lift took 46 and 59 seconds. The garden gave a quiet 30 and 50 seconds from arrival on Nine to the Exchange. The exploratory route reached registration at 8:10 against the script’s 10:30. Most of the difference is already there before the interviews.
- **Signals.** Duval to Brandt took 10 seconds directly and 42 with the call and return. Making the optional Medbay number easier to notice after Mina promises to ring would give more players that moment. Keep the call optional and let the knocks interrupt the routine after the fifth name.
- **Crossing.** The brisk pass needed steering corrections around reception and the office, then got caught among the last travellers at the Exchange turn. Stepping back let them through. Giving the group a head start avoided the congestion on the exploratory pass. Keep the lunch callback and the immediate cut after “Of course, Director.” No extra room or timed gate is needed to meet the dramatic goal.

### Follow-up after the timed passes

The splits above describe the original pacing review. I retested the affected sections separately in private Episode 3 builds after implementing the three recommendations.

- **Elias.** The optional prompt appears as the variance discussion starts. Staying nearby played all four management lines. Walking straight to Hale skipped those lines and I could still place the card and return to reception.
- **Duval.** Speaking to her fourth showed the Medbay number on the HUD and clipboard. The front office directory highlighted Medbay (1304). I dialled it, returned to Duval and confirmed the reminder cleared. With Duval fifth, the knocks took priority and the reminder appeared after Abara was safe. I could sign without making the call.
- **Exchange.** Hale started leading the group during Mina’s Tokyo question. The Exchange occupants left before the waiting room emptied into the turn. On the immediate walk from the table I entered the bridge 8.7 seconds after the objective changed, without backing up. The lunch conversation played, everyone gathered and Mina acknowledged Hale. The restored bridge route also reached the acknowledgement prompt.

The focused run passed 14 tests, including the callback across rescue and reload, the crossing and wait restores, cast and dialogue references, chronology and physical route clearance. No new dialogue or voice recordings were needed.

### Station clock

Keep **10:15** for the completion of the single live Tokyo call. The timed runs end at Tomas’s desk. I checked the rest of the story against the earlier campaign playthrough, the authored sequences, recorded dialogue and packet tests. The later sections were reviewed for continuity and were not a third uninterrupted speed run.

Hale signs in at Research at 09:12, before the last rounds announcement. The 09:21 and 09:24 packets precede the local call. The six sign-ins run from 09:26 to 09:39. Abara’s entry leaves three story minutes for the headcount and crossing before the 09:42 booth lock. Both runs covered that section in under 90 seconds. Line 07 follows at 09:43 and the relay confirms seven held at 09:47.

The 28 story minutes from confirmation to 10:15 accommodate the radio overlap, lift inspection, climb, garden, patch board, treatment, outage and return across the bridge. As a scale check, 96 recorded clips across the lobby, chase, garden, Signals, gallery approach and call total about 5:29, including 39 seconds for Tokyo. This is an audio inventory, with some overlapping lines, and excludes movement, investigation and player decisions. The original 09:44 completion would predate the seven-packet confirmation. The live exchange reuses Episode 1’s call and the audit stays downstream of it. Nothing should make the player wait for the station clock.

## Recording status

All 160 morning lines now have recorded audio, including the two shared announcements. The final 76 clips add 126.6 seconds of dialogue across 11 speakers. Mina has 52 of those lines. The other 84 recordings are unchanged. The Episode 2 Petrakis replacement is also recorded.

Hale’s “Pending.” needed a shorter performance prompt after empty responses. The line kept its original text, voice and model. The transcript check flagged Abara’s surname and “Halcyon” in `byl_abara_04`. I listened twice and confirmed both names before accepting the take. No morning clips remain on hold.

I checked the new clips against the cast and take records and verified mono 24 kHz MP3s at 64 kbps. The private Episode 3 build loaded all 76 successfully. I checked playback and captions at the Admin desk, Abara’s rescue and the bridge crossing with no browser errors. The final type check and 83 focused tests passed. The browser and server are closed and the private build is gone.

## Automated checks and cleanup

For the pacing review, 107 focused tests passed across morning state, cast, packet chronology, the film, handoff, lobby, Conservatory, Signals, relay and Tokyo call. Neither timed run reported browser errors or failed HTTP responses. I closed the browser, stopped both private servers and checked that each temporary build was removed.

The campaign build and TypeScript checks passed. The expanded focused run had 292 passes, two Episode 6 naming checks skipped, and no failures. After sharing the Commons service, all 54 follow-up checks passed, including the overlapping route and level tests. I closed the browser, stopped the sandbox and scratch servers and verified that both private build folders were absent. The recorded source takes are retained.
