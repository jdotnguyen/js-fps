# Tasks

Use [the design](design.md) for decisions D1–D9. See the [review notes](review.md) for measured timings, verification and the three open visual decisions. **Lobby** means `/?level=stairwell&debug&slot=scratch&nosplash` on a private `npm run playtest:serve` build. **Chase** and **Top** add `&jump=stairwell_climb` and `&jump=stairwell_top`. **Film** means `sandbox/main-stairwell.html` on the isolated sandbox server described in AGENTS.md. Follow the shared-machine browser safeguards. Refresh frozen builds after edits and close each browser and server after review.

## 1. Expanded lobby and shared staging

- [x] 1.1 Block out the single enlarged Deck 1 lobby in `S01.json`, `stairwellTower.ts` and `kit/stairwell.ts` using D1 and the grid and dressing standards. Check Lobby and Film for uninterrupted sightlines up the shaft, matching floor edges and a closed upper wall.
- [x] 1.2 Share placements for the panel, desk, pressure door, two levers, gate and waiting area. Align collision and navigation with the extension. Use `readLevel('stairwell')` and the stairwell tests to verify reachability of both work positions, camera stand, first step and exit, plus headroom and step limits with the route open.
- [x] 1.3 Dress the lobby edges and distinguish landings using station materials, services, evacuation signage and belongings. Check Film, Lobby and Top with a flashlight for legibility, clearance, visible seams and flicker. Record attribution and episode credits for any new third-party assets.

## 2. Film and handoff

- [x] 2.1 Recut the Episode 3 cinematic and dialogue around D2. Preserve the three Episode 2 recordings and use the voice and audio standards for new takes and panel sounds. Check Film for intelligible local and filtered speech, correctly named subtitles, radio dropout and a roughly 30–35 second picture.
- [x] 2.2 Transfer the approach corridor and charge assets to a reusable gameplay builder before retiring the cinematic feed, impact, PA and stinger dependencies. Update the cinematic data validator, stage, schedule, timeline, sample plan and sandbox controls. Run the affected cinematic and audio-plan tests for references, seek/reset and resource release.
- [x] 2.3 Stage the panel work, seated call, radio stow, stand and turn. Review motion in the cast motion sandbox and Film, starting each shot independently. Check hand contact, gaze, focus, reductions, desk orientation and all existing tower previews.
- [x] 2.4 Align the first-person start, Giles's work mark and initial checkpoint. Add a handoff harness covering completion, skip and cinematic load failure. Verify each enters the same interactive lobby once, with no duplicate medic or inherited cinematic controls, and leave the Coming soon manifest unchanged.

## 3. Passenger check and discovery

- [x] 3.1 Replace the timed hold with D3's player-driven states and remove the early breach event, trigger, rearm entry and countdown listeners together. Wire the desk, alert, handle and climb objectives in Episode 3 data and session guidance. Test idempotent transitions, objective restoration and early approaches without starting pursuit.
- [x] 3.2 Build the stalled car and shaft views, connect the relocated approach and Deck 9 views to the session camera system, and add channel selection and exit. Verify in Lobby that mouse and keyboard and controller can visit all four, exit and resume. Test hidden-feed inactivity, teardown and input release.
- [x] 3.2a Rebuild the shared lobby shell detail, utilities, lift surround, floor and safety markings to D8. Preserve headroom, both operator paths and the chase.
- [x] 3.2b Detail the door, work panel, seating and desk for close inspection. Match the operator framing and verify numbered channel feedback and exit.
- [x] 3.2c Balance the practical lights, material response and depth against the wide shot in Film and Lobby. Check Low and High, flashlight, clearance and cost.
### Visual work before discovery

- [x] 1A Recompose the shared lift lobby. Move desk and seating, clear both actors, support the stair, reconcile lights and test navigation, seat, camera, gate and door clearance. Capture the wide shot and both directions in Lobby.
- [ ] 1A-review Compare structure with The Lift Lobby and record the player's composition decision.
- [x] 1B Detail the steel, chipped paint, concrete, pressure mechanisms, seating and belongings. Check close-ups, asset attribution and batching.
- [x] 1C Balance amber work light, overhead glare, damp reflections, contact shadows, shaft depth and both faces in Film and Lobby at High and Low.
- [x] 1D Refine framing, seated weight, radio and panel contact. Review the full timed film, skip and handoff and capture the revised opening.
- [ ] 1D-review Record the player's film and lighting review against The Lift Lobby.
- [x] 2A Show the physical key press with light and sound, keeping hands clear of the feeds per playtest feedback. Check switching, controller, interruption, exit and reduced motion.
- [x] 2B Detail the stalled car, moving luggage, shaft, trolley, wet approach and utility lighting. Check all channels and offscreen cost.

### Discovery
- [x] 3.3 Stage Giles restoring light, the settling luggage and Okafor confirming an empty car. Test leaving before light returns, checking channels out of order, and re-entry without duplicate lines. Verify the obscured corner becomes readable in Lobby.
- [x] 3.4 Trigger the rumble, Lab B exchange and persistent CAM 02 alert after confirmation. Stage Giles joining Okafor, the charge, signal loss and first blow. In Lobby check watching early, arriving late and looking away. Test one impact per reveal and progression with failed feeds or missing speech.
- [ ] 3.4-review Capture the playable CAM 02 alert and charge beside the second painting. Record remaining differences and the player’s visual approval.
- [x] 3.5 Replace the obsolete opening description in `docs/PLAYTEST.md` with Film and Lobby instructions. Follow both from a fresh session and verify the threat can be discovered without debug events.

## 4. Secure the door and preserve success

- [x] 4.1 Implement separate player and Giles handle interactions and the second impact using D5. Review Lobby and the cast motion sandbox for hand contact and body clearance. Test wrong side, interrupted use, delayed Giles, duplicate input and animation failure so both latches are required and reachable.
- [x] 4.2 Stage the resisted final impact, secure text and flags, quiet room and Giles opening the gate. In Lobby verify both lock sounds are distinctive, the last blow leaves the door firm, the route matches the gate and lingering never starts a timer.
- [x] 4.3 Add `cp_stairwell_secured` to the level, shared story order, labels, jumps and checkpoint wiring. Extend `stairwellCheckpoints.test.ts` for fresh, legacy, secured, active jump and later saves, including title load, death, rearming, silent restore and absence of leaked desk controls or alarms.
- [x] 4.4 Update the checkpoint and jump notes in `docs/PLAYTEST.md`. Verify a Lobby save after success and a Chase death both return to the secured foot while Top and later jumps remain clear of lobby activity.

## 5. Delayed breach and pursuit

- [x] 5.1 Give Giles a walking lead and author brief conversation on Decks 2–3. Check Lobby at walking and sprint speeds for companionship, clean interruption and no premature warning. Follow the voice-casting standard and verify subtitle and clip references.
- [x] 5.1b Dress Decks 2–3 for the quiet climb with restrained signs of evacuation, preserving sightlines, headroom, clearance and the surprise.
- [x] 5.2 Add the guarded Deck 4 crossing and two failures, then run the existing door throw, pursuit, score and first fault. Test waiting, reversing, crossing repeatedly, pausing and restoring. Verify in Lobby that both cracks and the tear carry upstairs while facing away, and that looking down shows the matching failures.
- [x] 5.3 Tune the far-gap pursuit and breaker timing for the new lead. In Lobby and Chase verify a full sprint and a hesitant run on the actual flights, successive darkening, audible steps, reactive surges, no visible jump to the top and no shader compilation warning. Retain tests for ordered faults, catch, reset and collapse guards.
- [x] 5.4 Remove the early blindness disclosure from death text and check chase lines against actual progress. Verify a Chase death gives no hint about blindness, then reach Top and check the framed collapse, ringing silence and released controls from a full climb.
- [x] 5.5 Reconcile the Episode 3 opening beats in `docs/episode-roadmap.md` and the chase instructions in `docs/PLAYTEST.md`. Verify both describe the continuous climb, the delayed breach and the same restart point observed in Lobby.

## 6. Integration review

- [x] 6.0 Independently review the complete route against both paintings, the staging and the planned pacing. Reproduce and fix material issues before final verification.
- [x] 6.1 Review Film through the handoff harness and play Lobby through the vestibule on High and Low, including reduced motion, reduced flashing, subtitles and `&physics=off`. Record elapsed time to breach, where players hesitate, whether the door feels secure and any mismatches between film and play. Compare the three-to-five-minute first visit target with a fast replay.
- [x] 6.2 Repeat a death and title reload, then check Top, `&jump=conservatory_lift` and `&jump=signals` for correct cast, lift continuity and no leftover feeds or cues. Check repeated starts with `&memprobe` for retained camera or stage resources.
- [x] 6.3 Run `npm run typecheck`, the affected files via `npm test -- <files>`, `npm run build` and `openspec validate ep03-main-stairwell-refinement --strict`. Record results and distinguish any unrelated failures from regressions.
