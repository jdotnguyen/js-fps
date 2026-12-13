# Tasks

The five paintings are in the title gallery. The gameplay draft remains set aside. For browser checks use a private `npm run playtest:serve` copy with `?level=slice01&debug&slot=scratch&nosplash`, refreshing the build after edits and stopping it after use. Use the comparison method in design D8 for each location. Record the baseline before rebuilding that location.

## 1. Docking Ring and arrivals first

- [x] 1.1 Capture the original New Game approach, occupied berth, passenger cycles, booth and reverse view. Record camera positions, field of view, quality, resolution, active lights, draw calls and frame times for repeatable comparisons.
- [x] 1.2 Rebuild the R01/R01a shell, pressure-window bays, door surrounds, bulkheads, deck and overhead services. Compare the silhouettes at Jay’s starting position and the view back from the lane in New Game before detailing.
- [x] 1.3 Rebuild the visible Halcyon exterior, berth, connecting collar and ribbed airlock passage as in D1–D3. In New Game check the water, twin beams and hull against First Light and trace the route to Jay in Arrivals. Check alignment with the loaded and fallback models.
- [x] 1.4 Drive the collar from docking state. Add a focused test for clearance during transit and equivalent connected states on arrival, skip and restore. Run it with `src/script/intro.test.ts`.
- [x] 1.5 Rebuild the booth, control wall, rails, arch and foreground desk equipment. Run `src/world/dockCheckpoint.test.ts` and watch both groups in New Game for clear faces, working CCTV, gate and scan feedback.
- [x] 1.6 Finish the terminal materials, depth display, arrivals sign and interior and underwater light. Verify the near-black ocean, readable hull, deck reflections and passenger faces in the uninterrupted opening. Repeat with a mid-approach skip and document both runs in `docs/PLAYTEST.md`.
- [x] 1.7 Present side-by-side comparisons for both dock paintings with original and rebuilt New Game views, motion, close and reverse angles, performance and remaining differences. Resolve review feedback and record the user’s agreement on the visual standard **before starting sections 2–4**.

## 2. Commons

- [x] 2.1 Capture the original New Game kitchen pan and the walk to the window. Rebuild R02’s walls, openings, floor, ceiling, baffles and suspended lights. Verify the scale from both ends of the hall and check signed exits on foot.
- [x] 2.2 Rebuild the working servery, dining groups, planted lounge and upholstered booth around the crew’s marks. Run the seating tests and watch New Game through the coffee hand-off for clear actor routes and believable seating.
- [x] 2.3 Build the morning skyline, slats and directional light across the booth and floor. Run the screen tests and check the simulated daylight from the serving line and window in New Game.
- [x] 2.4 Compare The Window Seat with the rebuilt hall, including the return walk to the gallery. Record remaining differences and add the route and checks to `docs/PLAYTEST.md`.

## 3. Observation Gallery and Lab B

- [x] 3.1 Capture the original New Game briefing and `jump=drop` approach. Rebuild the R03/R04 observation wall, framing and room finishes on both sides. Run the glass acoustic and gallery tests and check the blinds and briefing screen in play.
- [x] 3.2 Build out the full lounge, including the overheads, seating, rug, sideboard, print and shaded lighting. Check the New Game briefing from the entrance, window and reverse view for clear movement and seating.
- [x] 3.3 Rebuild the lab ceiling, workstations, storage, instruments and specimen displays. Use `jump=drop` to verify Voss’s arm, run, blackout and floor sequence remain legible through the finished glass.
- [x] 3.4 Compare The Blinds Are Up at the approach, centre pane and off-axis positions in `jump=drop`. Record differences and document the viewing positions in `docs/PLAYTEST.md`.

## 4. Security and Medical Bay

- [x] 4.1 Capture the original `jump=r07` and `jump=r08_attack` views. Rebuild R07’s control station, communications, wall and ceiling treatment and glazed surround. Inspect it in both directions along the viewing strip at `r07`.
- [x] 4.2 Rebuild R08’s clinical surfaces, ceiling lights, curtain tracks, beds, linens and bedside equipment. Verify the layers of beds, actor clearance and visible surgery route in `r07` and run the wall-clearance checks.
- [x] 4.3 Complete the nurses’ work area, task lights, supply storage, cart, cup and cardigan. Follow `r07` and `r08_attack` through the rescue, backup lighting, damage and blood reveals. Verify Priya and Okafor remain visible.
- [x] 4.4 Compare I’ll Drink It Cold from the Security window and both ends of the viewing strip. Record differences, including the clean clinical finishes, and document the ward checks in `docs/PLAYTEST.md`.

## 5. Integration review

- [x] 5.1 Run typecheck, affected tests and the production build. Check unchanged shared defaults in other rooms, verify the five-image gallery, and confirm any new asset credits match the project records.
- [x] 5.2 Repeat the four location reviews on the final private build. Deliver matched comparisons for all five paintings, movement footage, performance changes and a record of remaining differences against the agreed dock standard.
