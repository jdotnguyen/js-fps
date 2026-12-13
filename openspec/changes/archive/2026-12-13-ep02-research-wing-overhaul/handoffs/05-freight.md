# 05 · Freight Storage and connectors

**Campaign transfer · 12 December 2026 · 6.1–6.4.** The hub relayed authorization to complete the campaign pass. Shared js-fps checkout at `0a6aab2` plus working-tree changes including other Episode 02 studies and artwork. The campaign uses the amber container, varied stock, overhead wayfinding and quiet cool return. The original spatial layout protects sightlines and mechanical clearances.

**Registration complete.** The hub imported `pieces` from [campaign.ts](../../../../src/world/kit/ep02/freight/campaign.ts) in ep02.ts, retaining FREIGHT_PROPS and freightStorage. All additions use the ep02_freight_ prefix. No new setpiece or boundary changes. The W6 measurement matches the service handoff. The hub owns tasks.md.

[Compare campaign and study](../../../../previews/ep02-overhaul/05-freight/review.html) · [Approved painting](../../../../public/assets/episodes/ep02/concept-art/freight-storage.png) · [Viewer](../../../../sandbox/ep02-freight.html) at `/sandbox/ep02-freight.html` on a private playtest Vite server.

- Walk with WASD and drag to turn. Use the camera list or 1–9, B for the next state, L for an inspection beam, H to hide controls, the 1 m grid or `?checker` for scale and the slider to compare the painting. The painting stays in the overlay.
- Owned files are the HTML, [viewer](../../../../src/sandbox/ep02/freight/main.ts), [clearance tests](../../../../src/sandbox/ep02/freight/clearance.test.ts), [study kit](../../../../src/world/kit/ep02/freight/study.ts), [rack stock](../../../../src/world/kit/ep02/freight/cargo.ts), local previews and this handoff. Claude Opus 5.5 High supplied the rack stock module under file-scoped permissions. Reviewed it against the actual kit and tested its bounds. No imported assets.
- The private registry wraps the real kit. A clone of the three assembled rooms runs in Level with the player motor, room visibility, doors, stable freight restores and live equipment. W2 and W6 terminate in one-cell landings. No new cast, scene, navigation shortcut or interaction. This viewer omits the campaign director, player inventory, sound mix, saves and rigid-body simulation. It cannot sign off the encounter.
- **Flashlight discrepancy.** The brief and freight delta refer to a beam. The current research-wing spec and Josh’s act disable his flashlight. F stayed off in `freight_dark`. The gallery keeps the captured dark view and separately labels the study inspection light. Preserve Josh’s equipment. Recommend the hub clarify this language when syncing the specs.

## Openings and staging

World metres below. The original hall plan maps to (68 − x, y, 76 − z) with yaw +180°. Loaded room data and viewer are already in station space. Hall X38–70, Z54–78, H7.2. Entry X70–82, Z70–74, H3.4. Exit X70–78, Z62–66, H3.6. All floors Y0.

| Neighbour and ID | Kind and facing from freight | Bottom centre in station data → world | Width × height, m | Frame and collision | Change needed |
| --- | --- | --- | --- | --- | --- |
| 01 W2 · D_W2_freight | Entry hall east to spine west | 82,0,72 → same | 2 × 2.4 | Shared pressure slide | None. Keep W2 approach sign and blackout lock |
| D_freight_entry | Entry hall west to hall east | 70,0,72 → same | 2 × 2.4 | Shared pressure slide | None. Keep jam at 0.8 after denial |
| Hall to vestibule | Reciprocal open edges 17,16 E and 18,16 W | 70,0,64 → same | 4 × 3.6 under step | Shell culling link, no second door | None |
| Dispatch grille | East towards vestibule | 67,0,64 → same | 2.84 × 3.10 jamb gap, 2.76 × 3.05 moving bars | freight_dispatch and freight_grille, glass acoustic blocker | Preserve open sightline and slam |
| 06 W6 · D_W6_freight | Vestibule north to service south | 72,0,62 → same | 2 × 2.4 | Shared pressure slide | Keep one-way lock after wing_service. Confirm with 06 on transfer |

No requested frame, sill, pane, light-portal or acoustic changes. Preserve the two ends of the seamless dispatch join as a pair. Check light spill, Stalker visibility and the closing sound across it in the connected level. Keep the vestibule quiet, with lockers and no extra direction arrow.

- The four rack rows at Z73.4, 68.8, 61 and 56.8 each have two 7 × 1.6 × 4.8 m runs centred at X58.2 and 46.8. The five closures in that order from high Z are the box at 55.7/75.98, moving cage at 61.1/71.1, load at 51.4/64.9 and boxes at 54.2/58.9 and 54/55.125. Preserve the cage’s smash towards 63.05/71.65. No loose geometry in the walk lanes.
- Rack A pivots at Z61.8 towards +Z, fallen bounds X54.7–61.7 Z61.55–64.35. Rack B pivots at Z68 towards −Z, fallen bounds X43.3–50.3 Z63.25–68.25. Retain both fall arcs, the 40% collision change over 0.68 s and ten latched loads apiece. Leave the hopper at 52.5/76, chute at 62.8/60.4, throwables, patrol, ambush and camera paths intact.
- The container rises 3.55 m and moves −2.4 m in X over 2.6 s. Its ground blocker clears at 55%. The existing bridge and trolley follow a separate path from 59/70.2 via 48.2/62.6 to 45.4/63.8. Do not snap them to the container. The apron beam at X64 is fixed, clear of the bridge and the rotor centred at 55.8/64.8. The grille rises 2.76 m over 1.65 s and clears at 72%. Leave the exit trigger X68.5–72 Z62.5–65.5 and slam motion free.
- Preserve the single 1.2 m stair at X40.25–41.45 Z68.62–72.02, booth deck Y2.2, park and release controls on either side of Z64.8, plus the shutter reveal. Checkpoint feet for entry, dark and open are 78.5/0/72, 63.8/0/64.6 and 41/2.2/64.8. Keep the different dark jump heading. No save edits.

## Evidence and decisions

[Review gallery](../../../../previews/ep02-overhaul/05-freight/review.html) · [Connector reference](../../../../docs/concepts/ep02/connectors.png) · [Campaign kit](../../../../src/world/kit/ep02/freight/campaign.ts) · [Connector kit](../../../../src/world/kit/ep02/freight/connectors.ts)

The hub registered the seven unique IDs in ep02.ts. The viewer now uses that registration and the [entry](../../../../src/data/episodes/ep02/levels/research_wing/rooms/freight_entry_hall.json), [hall](../../../../src/data/episodes/ep02/levels/research_wing/rooms/freight_hall.json) and [vestibule](../../../../src/data/episodes/ep02/levels/research_wing/rooms/freight_exit_vestibule.json) campaign data. There is no duplicate study registration. The data edits are hand-authored. The freight machinery, scripts, PA, act, checkpoints, interactions and door files remain owned by their existing systems.

The connector painting arrived during transfer. The entry trades sides between the locker bank and pallet to match the view from the spine. The loose stack becomes banded timber cases, with the upper load included in collision. Keep the centre path and Neil’s trail. The vestibule retains the south locker line and end-wall console since the W6 jamb occupies the other wall. Use a smaller intercom beside that jamb. The orange light sits on the gate side and the cool light on the console side. This retains the original one-way story lock. The grille moves and the paint on the floor stays still.

### Capture map

`npm.cmd run playtest:serve -- ep02`, using the printed `?level=research_wing&debug&slot=scratch&nosplash` address, matching jump and `&perf`. Compare `previews/ep02-overhaul/05-freight/{baseline,study,campaign}/<name>.png` and adjacent JSON, with `route/` reserved for playthrough evidence. High quality, 1280 × 720 viewport, 80° vertical, exposure 0.95. The campaign can scale its drawing buffer under load. Some original chase frames dropped to 1024 × 576 through 1184 × 666. See actual `size` next to each image. Do not use those short captures as timing samples.

| Shot suffix and jump | Station eye XYZ | Yaw, pitch ° | State |
| --- | --- | --- | --- |
| corridor · freight_entry | 78.5,1.70,72 | 90,0 | Normal |
| doors | 70.42,1.70,71.91 | 78,2 | Normal, blackout, essential |
| apron · freight_entry | 67.9,1.70,70.1 | 66,3 | Normal |
| turn · freight_entry | 66.7,1.70,68.6 | 70,5 | Normal |
| load | 63.85,1.70,66.7 | 82,3 | Normal, blackout, essential |
| side · freight_entry | 57.35,1.70,63.1 | 113,3 | Normal |
| gate · freight_entry | 63.85,1.70,68.3 | −36,2 | Normal |
| dispatch | 63.8,1.70,64.6 | −85,6 | Normal, blackout, essential |
| booth | 40.92,3.90,64.8 | −90,−7 | Normal, blackout, essential |
| console · freight_entry | 39.56,3.89,65.29 | −83,−21 | Normal |
| aisle · freight_entry | 53,1.70,71.1 | −91,5 | Normal |
| dark · freight_dark | 63.8,1.70,64.6 | 106,0 | Blackout, separate inspection.png only in viewer |
| open · freight_open | 40.89,3.89,68.20 | −118,−18 | Essential, stair landing |
| cover · freight_cover | 62.8,1.70,61.8 | 0,0 | Essential, reject chute |
| return and closed | 72.7,1.70,64 | 90,2 | Essential, open then closed |
| vestibule | 71.2,1.70,64 | −90,0 | Essential |

Names use normal- for freight_entry, blackout- for freight_dark or freight_booth and essential- for freight_open, with the plain names corridor, dark, cover and closed. The entry threshold is sampled with the leaves already open. Booth and stair positions can settle a few centimetres against the floor and rail. Matched framing uses debug placement and the real eyes. A state jump can put the camera ahead of the actor. Use the walking evidence for continuity.

### Checks

- `npm.cmd test -- ep02 src/world/freightStorage.test.ts src/world/freightVestibule.test.ts src/world/kit/freightRack.test.ts src/world/setpieces/freight/freightStorage.test.ts src/sandbox/ep02/freight/clearance.test.ts` passed 30/30 on transfer. An earlier baseline run failed the rack B physics assertion “a swing throws what it meets” before room edits. It passed on the transferred data without any change to the shared physics, racks or test. No cause established.
- After adding a third clearance test, `npm.cmd test -- ep02 src/sandbox/ep02/freight/clearance.test.ts` passed 3/3. The cases exercise a standing capsule through each connector, load fit between uprights and reserved slats, and moving blockers sampled at 60 Hz during a three-second sweep.

### Study observations

The [checker](../../../../previews/ep02-overhaul/05-freight/study/checker.png) and [walk log](../../../../previews/ep02-overhaul/05-freight/study/walk.json) cover the angled approach and return. Starting at X78.5, the motor reached X66.43 through the opened threshold, reversed to X78.27, then crossed obliquely to X64.71 Z70.70. The roof fan turned on mains. At dispatch the gate moved from Y2.76 to Y0.68 by X72.34 and settled shut on the return view. The state advanced from grille_open to escaped.

The double doors now frame the row IDs and TAG beam. The load comes fully into view after turning, since the real cage, B1 and the camera path occupy the opening. The original booth shutters remain down through the blackout. Essential power puts the parked load high in the cabin view with a sightline below it to the green gate. The cargo stays within the original collision envelope, so the tilt is subtler than the painting. The right-hand falling rack retains its physics loads. Beyond the repeating structural grid the fixed bays mix bare shelves, cable reels, case stacks, timber, drums and shaped tarps. Only the cage gets the curved caster tracks. The 1 m grid showed even scale across the apron.

The first study captures predate the final sign and rail tuning. The [original aisle](../../../../previews/ep02-overhaul/05-freight/baseline/normal-aisle.png) already showed the glare from the rack lamp. The study retained a washed-out yellow strip. In the campaign candidate the lamp drops from 360 to 128 and the facing rails use darker ochre. The two beam lamps now flank the lettering, the sign clears the doorframe and the individual locker tags replace the shared stencils. The dark route still relies on the swinging backup lamps. No effect or story light has been added to that path.

### Hub coordination

The freight study on 5200 completed and stopped. On 12 December, three PowerShell workers appear to have received successful directory creation at 18:26:43 local time. The typecheck passed, released its own lock and a new owner appeared at 18:26:56. Retired the superseded freight capture wrapper to protect that newer lock. The replacement checks the directory creation time before starting and again before release. For future waves consider one coordinator or an exclusive file handle alongside the existing directory operation. No shared coordination files edited.

After the signal and glare refinements the five-file suite passed 31/31 including the added connector case and both rack swings. Full `npm.cmd run typecheck` passed. The first live entry confirmed five collision hits at Z75.6, 71.1, 64.9, 58.9 and 55.0. A live dark restart restored cp_freight_dark.

### Live route · 6.3 and 6.4

[Event trace](../../../../previews/ep02-overhaul/05-freight/route/route.json) · [Hopper](../../../../previews/ep02-overhaul/05-freight/route/hopper.png) · [Booth](../../../../previews/ep02-overhaul/05-freight/route/booth-live.png) · [Gate crossing](../../../../previews/ep02-overhaul/05-freight/route/crossed.png) · [Slam](../../../../previews/ep02-overhaul/05-freight/route/slam.png)

- The live `freight_entry` run used the normal movement motor, W, sprint and E with scripted camera direction. No position or interaction overrides after the jump. It includes a deliberate restart at the dark checkpoint. W2, entry and W6 are the three door openness values in the trace.
- At X64.53 Z63.95, E gave the denial. The cage smashed, the lights cut, the PA finished its power-down line and the entrance jammed at 0.8. F remained off. After reload Josh walked the cage gap via X63 Z69.9 and X60.6 Z71.15, reached the hopper at X52.51 Z73.90, doubled back to the aisle, then climbed via X40.85 Z72.70 to the controls at eye Y3.88. The blackout is very dark at dispatch. The overhead control sign and swinging amber pools are the principal guides.
- Both consoles focused and accepted E. The shutter reveal, hoist sweep and park completed. The grille lifted to Y2.76 and saved cp_freight_open. The first release did not produce a rack A impact within 12.5 seconds. The stair trigger and rack B impact both fired, followed by the lunge completion and Josh’s line. The player ran through the north lane at Z71.15, past X61.55 Z70.25, across dispatch and through the threshold. At X72.36 in the vestibule the gate was already down to Y1.11. It closed fully and the slam event fired. Josh walked into W6 to X72 Z52. Reload restored the booth with a parked hoist, both racks upright and the grille raised.
- The isolated freight jump omits wing_fire, which gates the service checkpoint in wing_death. The W6 entry event fired there. Independently, `josh_trails` triggered the fire, PA and Josh’s line. The player returned via X86 Z71.9 through W2 to the [freight entry save](../../../../previews/ep02-overhaul/05-freight/route/from-fire.png). Starting at `josh_service`, walking north saved cp_wing_service and shut the one-way door. Turning around and walking back [stopped at Z61.51](../../../../previews/ep02-overhaul/05-freight/route/service-lock.png). No adjustment needed on either side.
- The live route records speech completion, PA and slam events. It does not judge the headphone mix. The two rack tests include physical props, shoves and fallback. The sprint did not need a throw or chute distraction.

### Final campaign comparison

The [campaign aisle](../../../../previews/ep02-overhaul/05-freight/campaign/normal-aisle.png) resolves the [study’s blown-out rails](../../../../previews/ep02-overhaul/05-freight/study/normal-aisle.png). The left three horizontal rails now read ochre with distinct edges, and the white case handles are legible. The near post still catches a narrow gold highlight. The right-hand work lamp remains bright, casting through the open bay. [The double doors](../../../../previews/ep02-overhaul/05-freight/campaign/normal-doors.png) show both rack IDs and the overhead sign between its lamps.

### Frame samples

High on the shared PC, Radeon RX 7900 XTX via ANGLE D3D11, 1280 × 720 drawing buffer for all nine long samples. Warm each position for at least 5.6 s then collect at least 10.5 s of animation frames. Values below are mean frame interval in ms, 1% low fps (1000 divided by mean duration of the slowest 1%, rounded up to whole frames) and median renderer calls across passes. See the adjacent JSON for triangles, actual buffer, pose and sample count.

| View | Original | Study | Campaign |
| --- | --- | --- | --- |
| corridor | 16.67 / 59.52 / 123 | 16.67 / 59.52 / 69 | 16.67 / 59.52 / 81 |
| normal-load | 16.67 / 59.52 / 1095 | 17.18 / 29.94 / 1047 | 16.67 / 59.52 / 1068 |
| dark | 16.67 / 59.52 / 686 | 20.07 / 7.20 / 662 | 16.67 / 59.52 / 678 |

All six campaign samples reached 631 intervals at the 60 fps cap. This does not measure remaining GPU headroom. The isolated study had 631, 612 and 524 intervals respectively. Its smaller scene and uneven frame pacing under concurrent work limit comparisons. No sustained frame-time regression appeared in the matched campaign views. Other rooms also changed between builds, so differences in renderer calls include the surrounding wing.

### Review files

[Entry](../../../../previews/ep02-overhaul/05-freight/pair-entry.png) · [Apron](../../../../previews/ep02-overhaul/05-freight/pair-apron.png) · [Turn](../../../../previews/ep02-overhaul/05-freight/pair-turn.png) · [Suspended load](../../../../previews/ep02-overhaul/05-freight/pair-load.png) · [Return](../../../../previews/ep02-overhaul/05-freight/pair-return.png)

Checked all 26 rows in both modes of the local review page, with zero image decode failures. Arrow navigation and wipe mode worked. The gallery and PNGs live in the ignored previews directory. The [essential booth view](../../../../previews/ep02-overhaul/05-freight/campaign/essential-booth.png) shows the grille signals under the container. [Looking back](../../../../previews/ep02-overhaul/05-freight/campaign/essential-return.png), the Stalker crosses the lit opening. [After the slam](../../../../previews/ep02-overhaul/05-freight/campaign/closed.png), the work lights break into bars and the W6 panel goes green. The reverse [console view](../../../../previews/ep02-overhaul/05-freight/campaign/essential-vestibule.png) is much cooler. The amber chevrons mark the hall end of the short passage.

### Connected confirmation and disposition

**6.1–6.4 complete for freight.** [Continuous run from josh_trails](../../../../previews/ep02-overhaul/05-freight/connected/route.json) · [Rack A](../../../../previews/ep02-overhaul/05-freight/connected/rack-a.png) · [Rack B on the first run](../../../../previews/ep02-overhaul/05-freight/route/rack-b.png) · [W6 checkpoint](../../../../previews/ep02-overhaul/05-freight/connected/service.png) · [Reload](../../../../previews/ep02-overhaul/05-freight/connected/reload.png)

On the fresh build, Josh walked from the W2 fire through both thresholds, the blackout, hopper, stair and booth. This run used debug steering with normal locomotion and E, with no checkpoint reset, relocation, forced trigger, door command or flag edit between the fire and W6. All five blockers again registered. With a 6.4 s pause after the park signal and Josh’s release line, the first rack fell and cp_freight_open saved. The stair lunge and voice cue completed without a second impact. On the earlier run the quicker release had given the opposite outcome. Both impacts are therefore confirmed across two runs. The [impact rule](../../../specs/freight-storage/spec.md) keeps a missed rack upright and its route open. No timing override added. The separate image-capture probe at the midpoint between the booth controls timed out without a park event. Both playthroughs succeeded at the individual panel positions.

The sprint reached the vestibule, the grille slammed and Josh entered W6. Both freight_escaped and wing_service were true at X72 Z51.96. Reload returned to X72.01 Z59.58 at cp_wing_service with the return door shut. This confirms the fire-dependent handoff. No requested cross-room edits, new shared kit APIs, audio or story changes. Leave the master checklist to the hub. Private browsers and servers closed. The capture lock was released between the matched shots and the continuous run, and again at completion.
