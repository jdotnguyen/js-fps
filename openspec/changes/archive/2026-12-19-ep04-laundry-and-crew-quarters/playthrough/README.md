# Episode 04 pacing playthrough

**Standard · 6:52 on the completion save · 10 enemies down · no deaths or checkpoint reloads**

Crew Quarters is where the level gave me the most to decide. The roster told me which room I wanted, the Washroom gave me a second way there, and I had a reason to retrace my steps when I was hurt. After Laundry the radio kept the story moving, but the last two minutes gave me little reason to use the card beyond following the objective.

## Active play clock

| Start | Duration | What happened |
| --- | ---: | --- |
| 0:00 | 1:24 | Car B, Muster, Security, rifles and walk into Crew Quarters |
| 1:24 | 1:23 | Search objective to key pickup, including Katie’s cabin, both bunks and the Washroom |
| 2:47 | 1:25 | Return for ammo, lounge, Commons window and conversation up to unlocking the passage |
| 4:12 | 0:06 | Walk to the door separating Jay and Katie |
| 4:18 | 0:26 | Separation, Priya’s approach, one shot and card pickup |
| 4:44 | 0:26 | Service detour to the restricted locker and back to Plant |
| 5:10 | 0:13 | Steam crossing and Mina’s call up to Operations Lock |
| 5:23 | 0:21 | Operations, ocean view and duty desk |
| 5:44 | 0:48 | Katie returns, railway conversation, distance cut and walk to the call button |
| 6:32 | 0:20 | Lift descent and TAG’s reply to episode completion |

Times use whole seconds from the game clock. [Recorded events](events.csv) give precise times for objectives, checkpoints, dialogue starts, shots and combat. The first few seconds preceded instrumentation. The completion event fired at 412.52 seconds.

## What I would change first

1. **Give the card a consequence in Plant.** At the service junction, Okafor, the marker and the illuminated doorway all pointed straight ahead. I turned off to the Washroom because I knew it was there. That paid 15 rounds, but I already had 23 in the rifle and 83 spare. I reached the lift with 23 and 128. My last shot of the episode was at Priya. Give the player a choice between a short, exposed crossing and a longer route that lets them shut off the steam from safety. Put a small group of regular infected on the exposed route, with a clear sightline from the junction. Keep the aftermath in Laundry, Mina’s last lines and the railway quiet. Let the player see the benefit of the detour before deciding.
2. **Let the player use the clues.** The key marker targets Bunk B from the moment the search starts. Both objective arrows nearly overlapped at Katie’s door. Keep the window marked, give the key objective text alone at first, and reserve directional assistance for a requested hint. Move Katie’s waiting spot away from the maintenance notice in A. She obscured it just as the Washroom pair approached, then I had to sidestep her in the Washroom. The yellow locker itself was easy to identify.
3. **Keep the existing return trip and ending.** I lost 45 health in Bunk A. The lounge drawer brought me from 40 to 80 and the photo gave me a pause after the fight. The last repair line began just before I reached the lift. I could call it immediately. Adding another locked door there would interrupt the conversation.
4. **Delay the Muster objective.** “Survive the attack” appeared at 0:20.65 while Katie checked Ellis. Jay’s warning came at 0:29.98. Move the HUD change to the first movement so the bodies can surprise the player.

## Captures

[Early warning in Muster](watch.jpg) · [Cole on Katie’s roster](roster.jpg) · [Katie covers the notice](clue.jpg) · [Yellow key locker](key.jpg) · [Lounge medical drawer](med.jpg)

![Priya enters the aisle at the end of the coffee exchange](step.jpg)

[Service junction](branch.jpg) · [Ammunition after the detour](west.jpg) · [Operations and the reader marker](ops.jpg) · [Railway](rail.jpg) · [Deck 2 and final ammunition](arrival.jpg)

## Credits and return

The credits took about 1:57 of wall time, including a 1:04 interruption for the [surface packets](packet12.jpg). The scene reached [seven of seven](packet60.jpg), then the roll resumed and returned to the [title with the completion save](menu3.jpg). Continue showed Episode 4 complete. Episode 5 was marked Coming Soon in this build. No page exceptions, browser console errors or HTTP error responses were observed.

## Test conditions

Used the full private build from `npm run playtest:serve`, starting at New Game → Upper Deck → an empty scratch slot → Standard. One session, with no debug jumps, teleports by the tester, loadout overrides or progression edits. The game’s own railway cut ran normally.

Headless Chrome at 1024 × 576, with keyboard movement, interact, reload and mouse fire. Native pointer lock was disabled. The controller used debug state to steer the view, aim and log events, and paused between input batches to inspect captures and adjust the route around obstacles. The clock excludes those pauses, the Anvil opening, loading and credits. Dialogue judgments use subtitles and speech events. This was a guided walk with prior map knowledge, optional stops and assisted aim. It measures what this route contains. A blind player may take longer, and this run gives no evidence for the 30–40 minute design target.
