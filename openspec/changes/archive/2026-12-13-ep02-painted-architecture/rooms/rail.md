# Rail rooms

## Requirements

The director pass revises the checkpoint case in the research-wing requirement “The Track Maintenance workers are revealed with a hit and give chase”. A switchboard checkpoint before the reveal shall be silent. The first opening motion of D_tunnel_maint on the three botanists shall start the score and the stab during the same event dispatch as the door sound. A saved fight that has already reached the reveal shall resume its music and alert state without a second stab.

Match the foreground, silhouette, depth and light hierarchy of the five corresponding rows in `previews/ep02-overhaul/index.html` from a standing player's eye. Use real fittings, stepped reveals, folded plate and service cavities. Maintain the same shared door planes, vertical track offset and actors' routes.

- W7 shall put the bank of six operating CRTs on the left on entry, with the phone, mimic and operator facing it. Retain the live call target, both red power cues and the exit through the west lock.
- W10 shall lead from the keeper hall past the opened locker and wash cart to the broken seal on B-47. Leave the jammed opening traversable and the guard route free.
- W11 shall become a close working aisle between a wet preparation bench and cold storage, with a drain leading to a real stock bay.
- W12 shall have a full-height blocked track with a visibly fine mesh, raised rail heads, ties, maintenance steps and a recessed, functioning switchboard. Do not move Car B.
- W13 shall have a freestanding bank of mechanical controls, a repair station and a clear return toward the platform. Retain clearance at all three worker starts and along the route to W10.

## Verification

Check the campaign in an isolated Episode 02 scratch build, compare the five views with the gallery, run focused story and clearance tests, and record deviations here.

## Implementation

The five rooms use new stepped pressure linings, resin floors, curved door castings, guarded bulbs, suspended tubes and a continuous primer finish. The worn paint uses one procedural map projected in metres over adjacent surfaces. The existing Episode 02 rail list registers the kit. The shared openings and room cells stay fixed. W1, W2, W6 and R16a occupy the surrounding cells, so changes to width and depth are inside the hull.

| Gallery row and initial campaign file under `previews/ep02-overhaul/` | Rebuilt view under `previews/ep02-rebuild/rail/` | Change from the original composition |
| --- | --- | --- |
| W7 Sector Comms · rail-art/wing_comms.png | W7.png | Reversed both workstations and moved Heins, her eyeline and the audio source to the south. Deep CRT cases and a selector desk flank six live feeds including the two static R16 tiles. |
| W10 Keeper · containment-art/lit/W10.png | W10.png | Changed the inspection jump to the return, facing a thick hinged cover, wheel, split seal and the cart. The cover folds against the east wall in Jay's act. The real gate behind it still pries open. |
| W11 Cold feed · containment-art/lit/W11.png | W11.png | Rotated the sink to the north wall, narrowed the aisle with an insulated return, set the cold cabinets opposite it and cut a rounded opening into a working stock bay. The aisle wraps back around the insulated return. |
| W12 South Track · rail-art/W12.png | W12.png | Replaced the station fence and stock track with a double wire gate, steel collars, sleepers, loose ballast and shaped rail heads. Built an angled override case around the working terminal. |
| W13 Maintenance · rail-art/W13.png | W13.png | Rebuilt the control faces, worktop and return with gauges, tagged selectors, stepped drawers, a cable spool, relay, lamp and papers. Kept the gate, encounter flags and worker starts. |

The first review found a chair clipping Heins's path, a dark sink, glare on the door signs and excess specular reflection on the repair bench. The second pass draws the chair in, changes the steel and enamel, lowers fixture output and puts working hardware on the sliding leaves. The shared pressure doors still split into two halves, the monitors still use the game's camera feeds and Car B is still head-on at its actual station. W10's feed door is around the corner from the hatch. Painting and game perspectives consequently differ.

## Results

All 17 targeted checks passed with `npm.cmd test -- ep02 src/world/kit/ep02/rail-art/clearance.test.ts src/world/wingW13Chase.test.ts src/world/wingLobby.test.ts src/world/kit/ep02/containment-art/campaign.test.ts`. The run includes the scripted Heins walk, three worker starts, clearance through the pantry and jammed gate, full-height grille coverage, restoration and reversal of the facings, the W13 pursuit into W10 and actual player movement from the override to R16a. The early headless failure in a contemporaneous W6 material was gone on rerun. The hub handles the global typecheck, validation of the central spec and the continuous campaign run.

The local review script uses the private Episode 02 server, an isolated scratch context for each jump and a pointer-lock stub. It hides the HUD for inspection and turns the player's view. Files with a descriptive suffix include additional detail views with the camera positioned by the debug API. The companion JSON records both camera and player coordinates.

At 1440 × 810, the second private run rendered all five jumps with no page errors. The revised enamel cleared the repeating rust on the relays, the lamp output stopped clipping the wiring sheet and the sink now shows individual steel surfaces. `jay_tunnel` opened the real terminal and clicked its three override rows, resuming play with `wing_jay_switched` and `cp:cp_wing_jay_switch` in W12-switch.json. `jay_r16a` walked to the train platform with forward input and recorded `wing_jay_heins` in W13-exit.json. These are separate jumps. The combat interval and full call were not manually replayed in this review.

The door reset on this run exposed a parent transform issue. The hardware now rides a root attached to the room and moves in the root's local coordinates. The regression test attaches the hardware to a translated and rotated opening before reset. All 17 checks passed again. The first capture lane was released and the hub assigned the final sessions a secondary slot following an extended queue wait.

The final fresh build showed the moving panels in place on W7, W12 and W13. I checked the retuned inspection light at B-47 and repeated the platform crossing to x 84, z 41.26 with the new door hardware, again setting `wing_jay_heins`. Both private servers and all Chromium contexts were closed. No shared files were staged.

### Visual review

Relative to the original rows, the environment and art direction moved from 1 to 2 on the three-point graphics rubric. The principal change is the silhouette and depth of the rooms, particularly the B-47 return and the cold-store aisle. Materials and practical lighting moved from 1 to 2 with the continuous primer, steel sink and lower-output bench lamp. The switchboard retained working feedback and gained a shaped case. Some lamp highlights still bloom. Character, enemy, HUD and VFX changes are outside this assignment. The renderer recorded 3,051 geometries and 684 textures resident in the W12 switch view across the loaded game. These counts include other rooms and shared assets. I did not isolate a per-room frame cost or certify a performance budget.

## Director pass

Compared the five paintings in `docs/concepts/ep02/next` with the previous live frames under `previews/ep02-rebuild/rail`. The new review script writes to `previews/ep02-director/rail`. Earlier captures describe the previous revision only.

| Painting | Observation in previous capture | Director revision |
| --- | --- | --- |
| w7-comms | Selector rack and bright yellow oilskin dominated both sides of entry. | Cut the rack down to an angled meter sill. Extended the desk, moved the handset, timetable and cord to its lip and framed the CRT cases. Replaced the locker with drawers, a framed sounding chart and binders. Wired the records lamp. Heins and the call anchors stay in place. |
| w10-keeper | A bright tube masked the seal and wheel. The cover looked flush. | Rehung the B-47 cover farther ajar and rebuilt the crossbar as a short locking rod. Added crown pipework, moved the inspection lamp down and pulled the ceiling light away from the seal. The Jay-state open cover is unchanged. |
| w11-cold-feed | The chest looked black, the tap was out of view and the nearest cooler had no visible hardware on the side. | Replaced the chest with a rounded, twin-lid enamel unit, seals, clasps and louvres. Repositioned the worktop, added a towel, brought the existing caged light into the pool and finished the sides of the upright freezer. |
| w12-south-track | The grille vanished against the train. The terminal sat against a flat wall. | Added folded, capped gate posts, lock plates, a maker plate, polished rail shoulders and a concrete terminal recess. Moved the north fixture toward the gate. Kept the working CRT, Car B, full-height grille solid and Jay's override position. |
| w13-maintenance | The near gauge fell outside the frame, the anglepoise was undersized and the rear wall was bare. | Moved the control bank and records bench, fitted a three-conduit breaker case, lengthened the lamp arms, enlarged its brass shade and moved its light with it. Shifted the practicals and softened floor reflections. The three workers and both door planes are unchanged. |

The standard room-inspection jumps move with the revised compositions. The story jumps, Heins walk, platform locks, pickups and switchboard solution stay unchanged. The W10 prep entrance still turns the corner. Car B is on the station track facing Jay, so the rear of the car cannot appear in profile like the painting. The pressure slides retain two opening leaves.

### Botanists

W13's w13_worker_door, w13_worker_gear and w13_worker_bench use botanist1 through botanist3. The trigger in `wing_jay_pass.json` listens for the first opening `door:move` on D_tunnel_maint and sends the ambush and stab to labB before alerting the group. An earlier visit can leave the automatic slide open. During the existing 0.1 s worker setup after the override it returns to its frame, then its sensor takes over again. On approach and on pre-reveal restore, labB's silent load cue zeroes any existing chase layers and keeps the score resident. Plain preload alone would leave Kerrigan's cue playing. Kerrigan can still pursue Jay. Restoring him in the tunnel or defeating him after the switch cannot replace the workers' cue. The revealed flag distinguishes a live fight from a switch checkpoint, including old saves carrying the former cued flag.

The dedicated Episode 02 Jay tests cover the synchronous sound request, wrong door, closing direction, repeat opening, old saves, restart, live restore and Kerrigan overlap. No change to `wing_death.json`, shared door definitions, central episode registry or station geometry.

### Director verification

All 29 tests in `src/world/wingJayPass.test.ts` passed. All 10 tests in `src/world/kit/ep02/rail-art/clearance.test.ts` and `src/world/wingLobby.test.ts` passed, including the new capsule check against the assembled equipment at every rail inspection and story jump. The logs are `score.log` and `checks.log` in `previews/ep02-director/rail`.

The 1440 × 810 private Episode 02 run on port 4180 completed all seven scratch jumps with no browser or assertion errors. I inspected W7.png, W10.png, W11.png, W12.png, W13.png and the detail views there. All are from the standing player's position with the HUD hidden. W11-prep.png has the clearest view of the sink. W12-switch.png follows completion of the three real override rows. Walking toward the workers produced W13-reveal.png with the maintenance door open. The script detected the labB ambush and stab during the opening motion dispatch, before that event returned. This tests the score request rather than speaker latency. The first capture script overwrote its timeline with the similarly named player-state file. The assertion ran successfully and subsequent runs use a separate W13-timing.json.

The jay_r16a jump crossed the platform threshold at x 84, z 41.425 with forward input and set wing_jay_heins in W13-exit.json. This was a separate jump after combat. The browser contexts and server closed at the end of the run. The frames show excess reflection at the W7 CRT, W11 scale and W13 threshold. After inspection I moved and dimmed the W7 and W11 fixtures and raised the transit floor roughness. All 10 geometry and lobby tests passed again. The frames predate those final glare adjustments. No second server was started.
