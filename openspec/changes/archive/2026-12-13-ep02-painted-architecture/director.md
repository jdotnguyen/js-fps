# Research Wing campaign review

[Campaign gallery](../../../previews/ep02-director/index.html) · [Earlier campaign](../../../previews/ep02-rebuild/index.html)

## What changed in the level

The floor plan now fixes the width. W2 has a 4 m × 36 m through aisle on x88 from z86 to z50 with west turns at z72 and z52. The dock rinse connects x84 on its south side to x88 on its north. W5a reaches across the former second aisle to face W5b. The post positions, guard movement, collapse, routes and playtest follow that grid. See the [threshold](../../../previews/ep02-director/spine2/header.png), [posts](../../../previews/ep02-director/spine2/guards.png) and [alarm](../../../previews/ep02-director/spine2/crash.png).

The entry uses the original study’s lane marking and varied deck wear. No parked vehicles, loose threshold scraps or cart throws remain in the campaign. The technical cart fixture still exercises dynamic motion independently. The lab and archive glazing retains collision and uses a slimmer frame. The occupied office has paired workstations by the glass, with screen fronts turned towards their operators. Both synthesis benches meet their walls. Neil and the south stool stand on the workable side.

Kerrigan takes the call from a free-arm stance. The handset and the local impact use separate sounds. The break at the end of Pruitt’s scream triggers a vault hit, nearby shake, falling fragments and sparks. The office attack carries the Episode 03 stalker shriek through the wall. The later travelling collapse damages the overhead services, with the aftermath restored silently. The maintenance score starts on the door’s first opening movement. A pre-reveal checkpoint stays quiet and a fight in progress resumes without repeating the stab.

The last door opens onto a lit, bloodied concourse. Dispatch carries its green dado and ivory panels through Josh’s corner. The platform prioritises character shadows. Episodes 01 and 02 have independent station maps and story states with corresponding train and station finishes. The ending uses the revised Episode 01 security design and its analogue controls, with Episode 02’s working feeds and blocking. Episode 04 remains separate.

## Visual review

The gallery includes the concept, original walkable studies where available, previous build and real campaign frames. Fixed camera and story jump captures supplement the continuous route. The opening PS-3 image is retained from the earlier campaign review. Episode 01 comparisons are from its own build. The office film uses the newer R07 direction even where the original painting differs.

Review scores reflect my judgement from the images. 3 means the defining shapes and light read clearly, 2 means a visible difference remains, 1 means major features are missing and 0 means unreviewed.

| Area | Score | What to look for |
| --- | --- | --- |
| Berth and rinse | 3 | The gantry frames the ivory PS-3. The two decon doors are offset. |
| Spine and workplaces | 3 | The long ceiling runs and low windows frame staffed rooms. The lab and archive retain access to playable workstations, documents and rear circulation. |
| Containment | 2 | The A-09 stencilling and the juggernaut’s shoulder light are legible in the revised shots. Much of the holding cell remains intentionally in shadow. |
| Freight and service | 2 | The suspended load reads from the aisle. The red sweep picks out the switchgear. The view into Comms is darker than the painting. |
| Rail and arrivals | 2 | The train runs straight with sliding doors. The usable platform is shorter than the painted view. A close flashlight can still blow out the white shirt in Dispatch. |
| Security Room | 3 | The paired live monitors, pressure door, brass runs and roster now share the station finishes. The script retains Novak at the monitor and Priya’s arrival. |

## Hallway performance

Same straight-ahead entrance shot at player height, 80° FOV, High, 1280 × 720 viewport on a Radeon RX 7900 XTX. The centreline moved from x86 to x88. Dynamic resolution remained enabled. The two runs are indicative, with different internal resolutions and potentially different machine load. These are stationary samples. Frame rates during traversal can differ.

| Sample | Draw calls | Triangles | Render size | Mean frame | p95 frame | 1% low |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| [Before](../../../previews/ep02-rebuild/settled/josh_spine.json) | 8,441 | 19,876,437 | 1024 × 576 | 20.15 ms | 33.4 ms | 23.05 fps |
| [Rebuilt](../../../previews/ep02-director/settled/josh_spine.json) | 4,363 | 12,149,698 | 1280 × 720 | 16.67 ms | 16.8 ms | 59.52 fps |

## Verification

- [Full route log](../../../previews/ep02-director/review/walk-full.log) — 916 s, PASS. New Game → Research Wing → Slot 1 → Story in a private full build. The driver used normal movement, triggers, interactions and puzzle controls with programmatic aim. It used the opening skips and fast-forwarded the scrolling credits. There were no story jumps, relocations, deaths or restarts in this run. The station switch, return passage, workers, platform and train all ran. Jay was 0.157 m from the cab mark at door close. Both Security Room segments played. The title autosave and completed episode card were checked on return. Scratch storage kept the player profile untouched.
- [Focused run](../../../previews/ep02-director/review/rooms.log) — 224 tests across the room and sequence work. [Shared checks](../../../previews/ep02-director/review/cross.log) — 72 tests across clearance, visibility, grid, cinematics, card and menu. Episode 01’s [independent review](../../../previews/ep02-director/ep01/review.md) covers its own station, coach and 44 focused tests.
- [Station](../../../previews/ep02-director/station/revised-log.json) — fresh private checks of Josh’s door, Jay in Dispatch and Katie on the platform through the train checkpoint. [Rail review](rooms/rail.md) includes the ambush and stab assertion during the first door movement. That assertion measures event timing. Device latency was outside its scope. Audibility of the impact relative to speech still merits a headphone check.
- The continuous run used the integrated build frozen before later material, lighting, set dressing and two NPC appearance-label corrections. The gallery combines focused reviews from the same work, so small differences between frames and the final sources are possible. The rail pictures precede a glare reduction. The new menu card came from the private Episode 02 build.
- The final W6 trim clearance change was checked geometrically after its pictures. The corrected vault lighting, station, lobby desk and Security Room wide shot were captured again. All 125 image paths in the 59-view gallery decoded successfully. The scene selector and four comparison modes worked at 1366 px and 375 px.
- [Production build](../../../previews/ep02-director/review/build.txt) — TypeScript and Vite passed. The combined world chunk has a 1,610.3 kB budget reading against 1,500 kB. The entry and compressed startup path remain under their limits. No limit was increased.
