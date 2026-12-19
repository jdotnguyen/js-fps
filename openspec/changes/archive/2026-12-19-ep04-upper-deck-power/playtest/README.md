# Upper Deck power playtests

## Exploratory run on Standard

After the first lighting pass, I started Episode 4 from New Game and followed it through the end of the credits, the Director’s Office playback and the title menu. The completion save read **9:07**. The earlier [6:52 run](../../ep04-laundry-and-crew-quarters/playthrough/README.md) predated both the Plant changes and this change. Differences also include routing and combat.

I used a private campaign build, a scratch slot, headless Chrome, real movement, collision, normal enemy damage and weapon inputs. The driver knew the layout, aimed using coordinates and paused between batches of inputs. There were no teleports, health edits, forced flags or skipped gates on this run. A failed attempt at Muster cost another 42 seconds that the save clock discarded at the restart. These are guided timings. They cannot predict a first visit by someone unfamiliar with the rooms.

| Save clock | Milestone | What happened |
| --- | --- | --- |
| 0:50 | Muster clear | One death before clearing the four watch posts. |
| 1:24 | Crew checkpoint | Picked up the rifle and reached the residential search. |
| 2:33 | Maintenance key | Checked the keepsakes and fought the occupants. The search took 68 seconds. |
| 3:05 → 3:51 | Kitchen to court | Stopped the extractor, cleared the Cold Store and linked the reserve. The workshop exit led straight back to Crew Quarters. |
| 4:36 | Commons window | Visited the lounge before going downstairs. |
| 5:00 → 5:21 | Laundry | Let Priya speak, killed her and took the dropped card. |
| 6:07 | Plant clear | Visited the restricted locker and fought on the live crossing. A grab left Jay at 35 health. |
| 6:16 → 7:13 | Drive Hall to motor | Heard Mina on the way in. At 11 health, drained the floor and rounded the partition for a medkit. Crossed below and fought at the motor. |
| 7:28 → 8:04 | Operations Lock to swipe | Took Cable Return. The workshop feed covered all four units. Left the sump running and the theatre lit. |
| 8:20 → 9:07 | Railway to completion | Rejoined Katie, made the crossing and called Lift 01. The TAG reply played through. |

Card pickup to completion took **3:46**, up from **2:08** on the earlier run. The full route still falls well short of half an hour. No timed holds, repeated waves or forced sightseeing were added to stretch it.

## What changed after this run

- Prevented a stale room on restart from advancing Muster while Jay was back at the start checkpoint.
- Gave the workshop a court-facing inspection window. The infected behind it is the same one that can later join the fight.
- Marked recovery supplies above the partition and bench. Searching the pump side of the wall no longer wakes a bridge guard through it.
- Restored the powered route on later loads, including manual saves made after doubling back from the duty desk.
- Added a live circuit diagram to Cable Return and signal strips under the gallery rails. Moved the south panel to the end overlooking the board.

## Direct comparison and recovery passes

A second Standard route from `ud_start` finished in **5:18.5** before the alignment controls were installed. I took the rifle, went directly to Cole's locker, avoided the other residents, went to the window and shot Priya immediately. I isolated the steam, crossed high, skipped the sump and used both gallery offices. With no deaths, the residential search took 12 seconds. The card was in hand at 2:21, the motor started at 3:17, and the lock to the duty desk took 44 seconds. A guided player can bypass most of the exploration.

Further private builds checked the less forgiving paths.

- Forced the workshop with the key and lights still on. A dry magazine led to a death. On the retry the Cold Store ammunition and pistol got me through. After a checkpoint restart the five defeated enemies stayed down.
- Stopped the extractor before finding the key. Saved and loaded in the dark, linked the workshop, restarted at the bench, returned to the court and restored the lights. Both exits stayed open. The key and window objectives were still live.
- Tried the motor early. Saved at four o’clock and loaded with the needle in the same place. Deliberately went in circles until the guide came on. Followed the pilots and restarted at the motor checkpoint. The pump was still running and the return was open.
- Connected the lift first, then the reserve. Shed the sump, restored it and checked that the lower crossing flooded and opened again. In the opposite order, cut the theatre lights, loaded before the swipe and walked back to Cable Return after it. Reloaded there, walked to the running motor and came back through Operations. On the rail, emergency lights and track markers stayed visible after loading beyond the crossing.
- The Cable Return load replayed Katie’s reunion even though she had finished speaking. Recorded completion separately and tested that loading before the rail keeps the window exchange. Also separated stacked pickup and checkpoint notices from the active objective list.

## Integrated direct run with alignment

Standard, Low quality, 1024 × 576, private `ud_start` build. I walked from the first room to credits without deaths, jumps or edits to game state. This run took **5:18** (317.87 seconds of play). It was faster in combat than the earlier direct run. On the bridge the first shot came 1.23 seconds after Mina finished. The motor took 7 seconds from reaching the console to starting it when I already knew the solution.

| Clock | Milestone |
| --- | --- |
| 0:47 | Cleared Muster. Katie had opened the starting door normally. |
| 1:18 → 1:31 | Crew checkpoint to the key. |
| 1:54 | Unlocked the passage. Jay finished his last reply before the farewell. |
| 2:14 → 2:16 | A rifle headshot during Priya's speech killed her. Collected the card. |
| 2:43 → 3:18 | Climbed onto the bridge, fought, reached the machinery and aligned the shaft. 85 health remaining. |
| 3:32 → 4:15 | Entered the lock, connected reserve and lift, read 3/3 with the sump off and lights on, then swiped. |
| 4:58 → 5:18 | Lift call, descent, TAG and credits. |

Card to completion took **3:01**. At the separation, two stacked notices ended 11 pixels above the active objectives. The driver found no overlapping toast/goal frames, HTTP errors or page errors.

## Exploratory campaign run with alignment

New Game → Episode 04 → Standard on High at 1280 × 720. The play clock reached **9:26** (566.22 seconds) at completion without a death or restart. I used the same keyboard and weapon driver with no game-state changes. One straight-line move clipped the corner of a dryer. A sidestep cleared it. Different routes and fights rule out attributing the timing difference to graphics quality.

| Clock | Choice and result |
| --- | --- |
| 0:51 → 1:22 | Cleared Muster, checked Security and collected rifles. |
| 1:22 → 2:31 | Checked Katie's cabin, searched Bunk A, tried the occupied curtain and the restricted locker, fought in the Washroom, inspected the photograph, took the key. |
| 2:44 → 3:04 | Collected ammunition on the return through Bunk A and checked the workshop through the inspection window. |
| 3:04 → 3:58 | Cut the extractor, took the Cold Store route, cleared the bench and used its supplies at 62 health. Linked the reserve at 3:51 and returned through the new exit. |
| 4:06 → 4:57 | Visited the lounge, checked the window and unlocked the passage. |
| 5:03 → 5:29 | Heard Priya's approach lines. A headshot as she came forward dropped the card within reach. |
| 5:45 → 6:13 | Returned through the Washroom shortcut for the restricted supplies. Reached Drive Hall at 85 health after the live Plant crossing. |
| 6:29 → 7:22 | Drained the lower route, rounded the glass for first aid, crossed and followed the guide lamps. The initial right turn and three left turns seated the pointer. Started the motor with 12 rounds in the rifle and none in reserve. |
| 7:41 → 8:24 | Entered the lock via Cable Return. Connected reserve and lift. The workshop covered 4/4 without shedding lights or sump. Swiped at the desk. |
| 8:39 → 9:26 | Rejoined the railway, called Lift 01 at 9:06 and finished TAG. |

The key took **1:09**, the crew loop **0:54** and card to completion **3:58**. The post-card stretch gained 1:50 over the earlier 6:52 route. The [first exploratory save](first-time.jpg) was 9:07 before the motor revision. Differences include fights, navigation and time at controls. A blind player with a controller or mouse may spend longer aiming, deciding and searching. A 30-minute first visit remains unverified.

## Visual checks

| Area | Captures |
| --- | --- |
| Crew services | [Inspection window](inspection-window.jpg) · [Kitchen](kitchen.jpg) · [Extractor](extractor.jpg) · [Cold Store](cold-store.jpg) |
| Drive Hall | [Bridge on Low](bridge-low.jpg) · [Lower route](lower.jpg) · [Recovery pilot](guide.jpg) · [Aligned on Low](alignment-low.jpg) · [Cable Return](return.jpg) |
| Station Operations | [Overload](overload.jpg) · [Workshop linked](all-loads.jpg) · [All lights](theatre.jpg) · [Emergency lighting](emergency.jpg) · [Rail after reload](rail.jpg) |

The fan was hard to distinguish from the room bed. Raised its local gain and rechecked it in Chrome with a Web Audio analyser. The isolated feed measured roughly 5 dB higher by the lever, tapered toward the kitchen door and went silent when switched off. The sump and motor both produced live positional audio after activation. These checks cover routing, level and state changes. They do not establish the listening experience on physical speakers or headphones.

## Final return and checkpoint pass

The campaign run continued through credits and the distress calls to the [title menu with the 9:26 completion save](completion.jpg). After that run I added travel to the handles, softened the metal highlights, labelled the rail feed, and added a workshop hint during overload. I also checked a third way to clear 4/3.

Starting from `ud_lock`, I left the lift connected, checked the offline duty desk and walked west from the lock through the service ring. The access card opened the Washroom shortcut. I went alone to the kitchen, cut the extractor, reached the bench and [linked the spare](workshop.jpg). The board changed to 4/4 immediately. Back at the theatre, Okafor called once. This took 127 seconds from the overload display to the return checkpoint, including the stop at the desk and the workshop fights.

The first restart exposed a collision issue. The checkpoint sat on the structural deck under a 54 cm terrace, so the player slid against the opposite wall on load. I moved it to the walking surface, added a clearance check for all the Operations checkpoints and replayed the whole detour. The [new restart](late-restart.jpg) preserved the solved transfer, faced into the room and allowed the final swipe. No extra trip is required to clear an overload. Either local switch works immediately.

## Navigation on both crossings

With the lower floor flooded, the objective trail originally disappeared into the first few steps. The pathfinder returned a straight segment across both flights and the flat trail cut through them. The trail now samples walking height out to its visible limit. I followed the [bridge guidance](stairs.jpg) to the stairs, doubled back to the pump, fought through the gallery and switched on the sump. The next pulse took the [open lower floor](floor.jpg) to the motor. The high crossing remained available. A regression test also checks that a deck overhead cannot pull a lower trail off the ground.

From `ud_lock` I followed the trail to the [north gallery](north-route.jpg). Once the reserve was live, the trail led back down and up the [south stairs](south-route.jpg) to Lift 01. With the sump still running, the panel showed 4/3 and the [local switch prompt](relief.jpg) explained that cutting theatre and rail lighting would clear it.

## Verification

All 187 focused tests passed, including the shared content index, both crossings, motor guidance, switch combinations, recovery and the ending. TypeScript and strict OpenSpec validation passed. A separate campaign check of navigation nodes and place names passed 16 tests. The remaining failure concerns the spelling of Waiting Room in Episode 03's `obj_sig_breaker_hall`. All Episode 04 place names passed.
