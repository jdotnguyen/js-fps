# R16 station architecture

## Director revision for the Dispatch reveal

The latest direction supersedes the previous dark concourse reveal in the research-wing spec. Keep the approach and Dispatch black for Josh. As D_R16b_R16c opens, the concourse receives steady lighting and the camera dips to the three casualties beneath the south light. Keep the growl, turn, cut, Jay return, searchable evidence and boarding path intact. Jay gets working Dispatch lights and continuous ivory and green courses behind Josh. Katie must read against the hall and platform on the way down to Car B.

The middle panel of docs/concepts/ep02/arrivals-art/triptych.png sets the hall materials. New elliptical ribs, a brass sunburst clock on the south pier and twin pendant lamps draw on the Episode 01 station. Eight crew bodies in the hall and the new pier streak, pool and spray use the existing gore controls. A separate hall finish palette restores the concourse on wing:arrivals_open without bringing up Dispatch. At Jay's return the two office lamps are steady. The office cladding stays within the wall decal standoff. The coach now carries cream and teal paint and brass pinstripes to match the canopy. The original 19 slots and animated door stay on the existing train and room.

Lowering the platform spots below the lintel and tray clears the rays onto Katie. The existing humanoid meshes already cast and receive shadows. Wet steel now gets more of its response from the real lights. No shared renderer or character edits. The switchboard and restored state power the south approach lamp. Evidence in previews/ep02-director/station/ includes tests.log (21 passing), station-tests.log (5 passing on rerun) and check.log (23 rooms validated and 15 clear sample rays through the private station geometry).

### Director review in previews/ep02-director/station/

The scoped scratch run in final-log.json exercised josh_r16c, jay_r16c and jay_r16a. No page, HTTP or console errors. Browser closed and server 4181 stopped.

- R16b Arrivals — final-R16b-door.jpg and final-R16b-reveal.jpg are the live opening, with two complete bodies and a third partly in view. Dispatch has both lamps off. The hall has slot 14 casting shadows and five fills. The death flag fired. See final-R16b-concourse.jpg for the standing-height view down the nave.
- R16c Dispatch — final-R16c-body.jpg and final-R16c-dispatch.jpg show the fitted surfaces. Both lamps cast shadows with Jay. The tutorial flashlight adds a strong highlight to the white shirt. Jay reached decon at x71.43.
- R16a Platform — final-R16a-approach.jpg and final-R16a-trainCheckpoint.jpg are unpinned play views. The checkpoint shot shows Katie crossing into the train under shadow spots 4 and 7. All eleven of her visible meshes cast and receive shadows. The reverse view final-R16a-boarding.jpg catches the transition between rooms when the pool still favoured the hall. Her jacket is dark and her face and back emblem are visible.

After review I lowered the lamp output at the south gate and stair jamb to reduce glare, ranked the stair alongside the centre spot for shadows, and reduced the light on the clock face. These intensity and ranking adjustments postdate the captures. No second browser session. The earlier review below documents the previous art pass.

## Contract

Use the three panels in docs/concepts/ep02/arrivals-art/triptych.png as the production elevation and lighting reference. The player must see a vaulted waiting platform with a cream and petrol coach, a glazed iron train hall with lit ticket windows and a ventilated relay office with a wheel hatch. Give the damp steel floor spatially distinct lamp reflections. Keep wear continuous across panel boundaries and lighting local to the terminal.

Keep the train shell, its door animation, 19-slot light map and the two staged walks. Retain the center of the stair, shared door endpoints, service path, blackout, Josh search and Jay return. The final approach uses the real W13 gate at x84. Test the changed collisions and blackout, inspect in the private campaign, then compare at player height against the original gallery.

## Baseline

The earlier gallery left a dark unpartitioned stair hall behind the train, four unreachable-looking kiosks at the hall edges, a mostly black deck, prominent generic panels and an empty wall at the west end of Dispatch. See previews/ep02-rebuild/station/before.jpg.

## Implementation

- R16a has two separate waiting bays with a 3.65 m central opening, curved seats, leather cases, conduit and cage lights. Rib knees now land on the waiting bays and bear a lower crown. A return wall and hazard leaves close the north view. Removed the former crate stacks, locker, room sign, console, generic ribs, pipe runs and freestanding departures sign. The new coach fairing batches ivory window reveals, gold seams, blue-green lower panels, trident badges, seat backs and nine shaded cabin lights on the original train node.
- R16b moves all four ticket windows from the back corners into the clear spans between pier pairs. A bronze and glass front, shaded desk lamps, paper schedules, vaulted capitals, chain-hung split-flap board, porthole leaves and a glazed steel roof replace the old counters and trusses. The original check-in blood marks move with the counters. Queue rails and distant wall seating remain along the outer circulation route.
- R16c fits a sealed relay hatch, compression hardware, chair, gauges, lamps and cable trays to the office. The wheel hatch at the blind end is architectural. The same north and east powered doors remain the only exits. The blood pool, body, papers and vial remain in place.
- The kit uses a local standard material with continuous spatial wear, warm indirect spill and a damp deck whose highlights respond to eye position. The painting never loads in the game. All new material emission obeys the blackout, including the room merge variants. The carriage has a separate supply until Jay switches on W12.
- Shared door endpoints, gate, replay flags, actor tracks, sound and light slots stay fixed. The handrail, seat and bay returns have colliders or sit against the original solids. Four focused tests cover player clearance, fixture indices, state changes, and the moving car attachment and opening.

## Campaign review

All paths below are in previews/ep02-rebuild/station/. Match gallery row R16a The platform to the upper panel, R16b Arrivals to the middle and R16c Dispatch to the bottom.

The first scratch run (first-log.json) passed the live W13 approach into wing_jay_heins and the reverse walk through the forced office door to decon at x71.49. No console or page errors. See first-comparison.jpg. The first pass revealed a dark blanket of overlapping marks that obscured the floor, excess streaking on the ivory finish, and high cabin lamps hidden by the coach roofline. I reduced the footprint and overlap of the old hall stains, kept the five families and the body trail, lowered the individual car lamps, added a more detailed hatch surround and revised the plate seams, brass highlights and local spill.

### Gallery mapping

| Original row in previews/ep02-overhaul/index.html | Previous capture in arrivals-art/ | New capture in previews/ep02-rebuild/station/ |
| --- | --- | --- |
| R16a The platform | platform.jpg | platform.jpg (second-south.jpg), second-approach.jpg from Jay's unpinned viewpoint |
| R16b Arrivals | concourse.jpg | concourse.jpg (second-concourse.jpg), second-hall.jpg |
| R16c Dispatch | dispatch.jpg | dispatch.jpg (second-dispatch.jpg), second-desk.jpg |

Reviewed station-comparison.jpg against the original triptych. The coach is on the left looking south and on the right when approaching from W13. The playable platform is shorter than the painted perspective and ends in a usable gate on the south. The hall is darker than the concept, with the bloodied pillars and reflective deck still visible. The hatch is a sealed fitting. Jay's flashlight can still give a strong highlight on its metal or the chair. The three comparison shots pin the debug camera at standing eye height in the real campaign. Jay's model can appear in the reverse view. The concourse remains locked to the player in the story.

The second scratch session (second-log.json) walked through W13 at x84, triggered wing_jay_heins and cp:cp_wing_jay_train, and reached SECURITY ROOM (second-trainCheckpoint.jpg and second-security.jpg). The jay_r16c return reached decon at x71.43. The josh_r16c approach went dark and fired wing_josh_dead. Inspected the three checker views as well. No console, page or HTTP errors. Both private sessions closed with their servers stopped and station lock released. The focused campaign.test.ts passed 4/4 (tests.log). The hub owns the full menu run, typecheck and central change validation.
