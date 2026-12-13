# PS-3 and Upper Deck Security

## Direction

The two Episode 02 interiors SHALL be built as three-dimensional spaces with the industrial detailing of [the diptych](../../../../docs/concepts/ep02/cinematic-art/ps3-security.png). The Security Room SHALL use the overhauled Episode 01 station kit and the lighting and finishes of Episodes 02 and 03. The user deferred Episode 04. The connected footprint and pressure door remain useful for the story, but this scene has no dependency on the later episode's map.

## Set and shots

- **PS-3** retains the previous painted pass. Two flanged arches, stringers, shielded practical, conduits and grilles frame the original bow aperture. Three analogue instruments rise over the phone tray. The paired searchlights use the front power circuit so the docking blackout works. The opening preserves the passengers, case, papers, phone and call.
- **Security** uses the R07 floor runners, walls, ceiling, portal, files and dispatch console directly. The cinematic builds the pieces locally so a scoped build uses its own registry. The six original glass quads on the dispatch bank now show four live views of the corridor and two lost signals. The separate guard station has a deep green CRT hood, worn steel desk, raised keycaps, tuning controls, binder files and brass pulls. The two radios and blood sit on the original work surface. A clock, pinned watch sheets, a junction box, strapped copper services and caged lights carry the visual details through the wider shots.
- **Night watch** leaves the ceiling and wall fixtures off. A brass-jointed desk lamp casts a warm pool across the radio, hand and keyboard. Only the screens and instrument lights spill into the rest of the office. The gap between corridor lights allows the pale skirt to emerge before Priya's face becomes clear. The five-second camera rise SHALL settle on CAM 11 alone and retain the following screen zoom and hold.
- **Continuity** keeps Novak at his radio and the safe closed. CAM 11 watches Priya in the hall. After the door sound, CAM 03 sees her cross the shared slide and turn. The hall feeds keep their empty view through this cut. The sequence keeps the existing timing, subtitles, music, dialogue and skip paths.

## Gallery and checks

| Original gallery row | Campaign frames | What to inspect |
| --- | --- | --- |
| 8 · Sub Descent · `final-sub-descent-9.jpg` | [PS-3](../../../../previews/ep02-rebuild/cinema/ps3-9.jpg) | The same folder holds `ps3-3.5.jpg` for the lamp and intercoms, `ps3-38.jpg` for the call, `ps3-47.jpg` for the dim approach and `ps3-52.jpg` for the docking reveal. |
| 37 · Credits Security Room · `final-security-room-25.jpg` | [Desk lamp](../../../../previews/ep02-director/cinema/night/office-17.25.jpg), [CAM 11 alone](../../../../previews/ep02-director/cinema/night/office-21.jpg), [Zoom](../../../../previews/ep02-director/cinema/night/office-23.25.jpg), [CAM 03](../../../../previews/ep02-director/cinema/night/mid-4.8.jpg) | `mid-1.jpg` catches the first glimpse through the open slide. The office wide is now reserved for CAM 03. |

The private Episode 02 build ran in isolated headless Chrome at 1440 × 810, with the pointer-lock stub and in-memory scratch saves. The opening was reviewed from New Game → Research Wing → Story in the previous pass. The credits review uses `jump=jay_ending`. Timestamps in the filenames are seconds from the visible canvas.

The earlier R07 review used a bright room and panned out to the full bank. The user requested the single desk lamp and a direct rise to CAM 11. The latest run in [cinema/night](../../../../previews/ep02-director/cinema/night) shows the pan from the hand past the channel controls to the one screen. The skirt is faintly visible in the centre of the CRT before the zoom. Her upper body emerges in the near pool of corridor light. CAM 03 shows a much darker office with the pale skirt just visible as she enters and turns. The two screen shots after the pan match the original JSON, including both lens and feed settings. All private browsers and servers closed.

All 21 checks passed after those changes with `npm.cmd test -- ep02 src/cinematic/securityRoomData.test.ts src/cinematic/securityRoomTimeline.test.ts src/cinematic/securityRoom.test.ts`. The tests exercise the kit and photo finish contracts, the physical door on both sides of the cut, feed attachment and actor visibility, timing, skip, asset failure and disposal. The scoped whitespace check passed. The full campaign and typecheck are coordinated separately.
