# Episode 4 playthrough verification

## Automated checks

- TypeScript passed. All 113 scoped Episode 4 checks passed. The suite covers the opening, Priya's forms and injuries, both power routes, room access, checkpoints, the walk to the lift and the credits handoff.
- All 106 Episode 4 dialogue entries resolve to nonempty audio files. Retrying the pinned voice models succeeded. No replacement cast was needed.
- All 325 focused shared checks passed after correcting the model credits. Two additional runs passed 59 checks for water, saves, credits and menus and 27 for levels, exterior rendering, world loading and texture handling.
- The shared checks include projectile damage, glass events, mark cleanup, sample loading and retries, creature voices, music, voice tooling, save storage, progression and credits. The save test checks exact ammunition and weapons across the Episode 4 to 5 transition and preserves the earlier manual slot with Priya's injuries.
- Strict OpenSpec validation passed. The adaptive-music delta needs the baseline from `ep04-the-window-seat`, `ep04-laundry-and-crew-quarters` and `ep04-upper-deck-power` in that order before archive.

## Earlier development checks

These were scripted scratch runs with native pointer lock disabled. The tests used scene positioning, interaction calls and directed shots as well as keyboard movement. Times below are simulation seconds in that run. They are unsuitable for estimating player completion time.

| Route | Observations |
| --- | --- |
| Car B to Muster | Checked the platform sign and Katie's approach, examination, outage and rise on Low and High. Ellis rose at about 32 seconds, Danny at 52. Giles's next call and the failed reply led into the sighting. |
| Quarters to Laundry | Checked both bunks, Washroom and Heins plates at an angle. The split fired around 100 seconds. The Laundry line and Jay's response followed at 109 and 112. The encounter yielded one card. A separate Story shotgun pass registered eight pellet hits on each of three triggers. The first two advanced one form each and the third finished the exposed head. |
| Drive to Operations | Tested early Start, three left jogs and one right, alignment and restart. The sump checkpoint fired at 123 seconds and the motor at 127. Mina's calls continued through the approach. Tried both one-unit cuts and the workshop reserve. Checked the final Cable Return sign and reverse approach after moving the tray. |
| North Line | Checked the window and rail in each direction, including the reverse view from the landing. Sprinting, turning around, an early call and a checkpoint restart exercised the walk. A fast arrival exposed an early door lock and a lost local reply. After the fix, the same fast route played all four local replies and all eight memory lines. The regression test also restores a pending reunion before the memory. |
| Lift and receiver | The full run reached Jay's request at 217 seconds, the refusal at 226, the replies at 232–233 and completion at 237. The post-roll display reached seven packets and Josh's undelivered message without a repeat of the calls. |
| Shared assets | Loaded Episode 1 Departure, Medbay and Episode 3 Signals. Shots from either side of the Medbay pane produced two story events for two shotgun blasts. North Line glass and rail, a wood fitting and a concrete floor produced independent material responses and no Medbay events. |
| Campaign continuation | Started at Operations Lock with a supplied shotgun loadout. Linked the spare reserve, restored the rail checkpoint and reached the end of credits with reduced motion. The game wrote one continuation for `ep05` with pistol 4+9, shotgun 2+7 and rifle 30+8 after a reload. The title reported Episode 4 complete. Episode 5's manifest still specifies `comingSoon`. The transfer into a playable next episode was exercised in the save test. |

At 900×510, many sampled frames reached the 60 fps cap. Some samples after positioning dropped to 26–32 fps and the debug build logged shader compilation during play. This was a functional check, not a benchmark. The missing shared glass sample found during the first pass was rebuilt and the repeated check produced no missing-sample warning.

## Continuous browser playthroughs

These follow-up runs used the full campaign build in private Chromium contexts with scratch saves. A Playwright controller read positions, target bones and objectives, then sent keyboard and mouse input. Movement used the player motor, and shots used the equipped weapon, magazine and normal hit detection. The controller disabled native pointer lock and enabled the input handler for headless play. It did not relocate the player, invoke interactions directly or apply damage. Timing includes time spent checking the route. Automated aim and route knowledge limit conclusions about difficulty and navigation for a new player.

### Stock Story run

Started at Car B with 100 health and a pistol with 12 rounds loaded and 36 in reserve. No checkpoint restarts. The game clock reached 7:45 at completion. The player had 72 health, pistol 6+38 and rifle 16+95.

| Game clock | Result |
| --- | --- |
| 0:18–1:17 | Katie opened Access. The watch rose, the Security checkpoint fired, Danny rose after the empty safe and Jay took the locker rifles. |
| 1:24–2:34 | Heard the failed reply, took Cole's key, went down the open side of the stair, watched Priya disappear and heard all eight sighting lines. |
| 2:39–3:18 | The door shut after Jay cleared it. Five separation lines, one coffee memory and Jay's apology played. Rifle hits advanced both changes. The final headshot left one reachable card. |
| 3:28–4:55 | Isolated steam, heard Mina's sequence, drained the crossing and tried an early motor start. Three left jogs and one right aligned the motor. |
| 5:24–6:06 | Arrived via Cable Return, connected the south transfer and north reserve, heard the overload warning, cut the sump and used the reader. |
| 6:08–7:45 | All four reunion and eight memory lines played. Calling early retained the request through the PA repair. Descent started after clearance. Jay requested evacuation after the briefing. TAG answered and both reactions finished before the fade. |

Logged 77 dialogue starts, no dropped lines, no missing audio warnings and one Episode 5 end save. Used the roll's fast-forward control. Saw the seven-packet receipt, the undelivered message and the completed slot on the title screen. No unintended cuts or softlocks. The controller had to steer around the stair divider, hanging clothes, pump partition and lower crossing rail.

At 800×450 on Low with an AMD Radeon RX 7900 XTX, the browser recorded 27,146 gameplay frame intervals under two seconds. Median and 95th percentile both rounded to 17 ms. There were 98 intervals over 100 ms, including stalls around Security and the crew hall. The debug log included shader compilation. These samples describe the test session only.

### Carried shotgun and checkpoint restores

In the full campaign, the Signals scratch session wrote an Episode 3 end save with a supplied pistol (12+36) and shotgun (6+18). Selecting Continue started Episode 4 in Car B with those exact counts. The prior episode's ending was seeded for this test. The entire Upper Deck route used movement, use and weapon inputs as above.

The shotgun took five shells in Laundry. Katie's last line through the door finished at 141.03 seconds and Priya's single memory began at 141.05. Jay's apology finished before the first shot. The final skull came off at 151.68. The card could be picked up where it fell.

| Restart | Verified result |
| --- | --- |
| Service corridors | The card remained collected, Priya stayed dead, the rifle and shotgun retained their ammunition and the steam reader worked. Story recovery restored health. |
| Lift motor | The shaft remained aligned, the lower route was drained and Cable Return remained open. Mina's call did not replay. |
| South gallery | This time the north reserve came first. After the overload, Jay cut the lights and kept the pump. Restarting during Okafor's desk hint stopped the hint. The board stayed ready, the swipe worked and Katie returned once. |

Both runs logged the same 77 dialogue starts in order. No dropped speech or missing audio warnings were logged. The deliberate south gallery restart was the sole interrupted line in the carried run. North Line remained playable under emergency lighting, including an early call to the lift. The game wrote a single Episode 5 continuation at 6:23 with 100 health, pistol 7+22, shotgun 1+18 and rifle 26+76. The same frame sampler recorded 24,191 intervals, median and 95th percentile 17 ms and no intervals over 100 ms. The game clock rolls back when restoring a checkpoint.

### Cross-episode checks and follow-up fixes

- Boarded at Episode 1 Departure and checked the shared Platform A sign from Car B in Episode 4. The pole clears the sign. After the final rebuild one shot into the Episode 1 Medbay pane produced one glass story event and a glass impact. Updated the water debris material to use the current iridescence thickness properties.
- Patched all seven lines at the Episode 3 Signals board. Line 04 played Okafor's Medbay response and line 07 included Elias. All seven completed. Episode 4 shows their delivery receipt and Josh's undelivered message without replaying the conversations.
- The Signals debug jump had also started Episode 1's Medbay restore, which tried to move a missing Priya. Restricted the scene and its preloaded audio to the Episode 1 level. Rebuilt the campaign and reached the Signals board without that warning.
- Selecting Continue after the Episode 3 end save could discard a prepared title world and close four shared seabed bitmaps. The cache now owns their release. A regression test disposes two levels and checks that all four survive until cache teardown. Repeating Continue in Chromium showed two 1024×1024 maps and two 512×512 maps, no detached images and no WebGL upload errors.
- Updated the Episode 2, 3 and 5 credit rolls to match the loaded models. The unused cart and bench assets retain their attribution in CREDITS.md and the imported prop registry. Both the attribution and usage tests pass.
- Closed the scratch browser contexts and stopped the private servers. These runs used automated input and event logs. They do not assess the emotional effect of the performances or mix.
