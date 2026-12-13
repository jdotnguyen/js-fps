# Design

## Context

Priya's death is one `kill` step in `sec_glass` (`src/data/episodes/ep01/sequences/action_security.json`) running the
`mauled` style in `src/data/kills.json`, with parallel tracks that wait on `kill:<beat>` events (Okafor's moves and lines,
the exam light `r08_bed_bar` breaking 0.3 s into `carry`, the east bar dying, the aftermath). The runtime is
`src/ai/npcKills.ts`. Its `throw` event is built for glass (crack, splat, smear, the body kept on her side of the pane);
`tip` (Lab B's `labb_cart`) sends a kinematic prop over to its `after` pose on a scripted track, the same with physics on
or off; `route` moves a living victim through marks while a clip plays; `startWhen: inReach` holds a beat until the
attacker has walked into reach. A skipped or restored kill fires only its `layout`, `die`, `light` (and a few other) events
and then places her at the `rest` mark.

R08 constraints that every placement below respects (checked by `src/world/slice01.test.ts`): no prop other than the cart
within 2.5 m of the centre pane (x -2..2, face at z 46.0); the creature's approach lane (`r08_lurk` > `r08_surgery_out` >
`r08_surgery_in` > `r08_back` > `r08_lane2` > `r08_impale`) keeps 0.6 m from every collider; CAM 04 sees `priya_rest`.

## Goals / Non-Goals

**Goals:**
- The beats the user asked for, in data, with as little new runtime as possible.
- Her final pose and spot, the glass marks, the camera feed and the stinger exactly as before.
- One scream from the creature, and an end state that skip, restore and play agree on.

**Non-Goals:**
- New VO, new sound recordings or new mocap. Existing lines, sounds and clips only.
- Changing the approach, the stare, the beg at the west pane, the impale or the exam light.
- Ragdoll physics for her body (the flight and the crawl are scripted).

## Decisions

**D1 Beats.** `plead`, `beg`, `windup` and `impale` are untouched. `carry` keeps the lift and the exam-light hit (the
sequence track at `kill:carry` + 0.3 s still fires) but is cut to about 2 s: the creature hauls her from the west pane
about a metre to `r08_toss_from`, turning to face the cart, instead of walking to the old slam spot. Then `toss`, `crawl`,
`stab`, `roar`, `throw` (unchanged) and `still`. The `slam` beat and its `cartHandL`/`cartHandR`/`cartEdge`/`slamSpot`/
`slamFace`/`cart` marks go.

**D2 A `toss` event, not a second kind of `throw`.** `toss` lets go of her and flies her body along an arc from where it
is to a floor mark over `s` seconds (peak `arc` m), face first the way she flies, then puts her on the floor. Her landing is
a kill impact: her voice is cut, the beat's next `lines` entry plays, and `kill:impact` is emitted, so the view dips
(livelier-cart-slam D8) and the score ducks as it did for a slam. It makes no glass marks and does not set the "landed on
her side of the pane" guard. Alternative: an `onto: "floor"` flag on `throw`; rejected because `throw` is glass through and
through (its normal, contact, crack, rest offset and side guard), and the user wants the window throw left as it is.

**D3 The first cart goes over toward the back of the room.** `r08_cart` keeps its place and its load. In `toss`, as her
body reaches it, a `tip` sends it over its north bottom edge (away from the glass) with a slight slew, to a new `after`
pose lying on its side north of where it stood, so it never lies in the lane along the glass, between Jay and her crawl,
or on the creature's walk back. Its `burst` throws the load the way it falls. The load moves to its own group
`r08_cart_load` (the cart alone stays `r08_cart`), as Lab B splits `labb_cart` and `labb_cart_load`, so that with physics
off the tip lays out the instruments without also popping the cart to its end pose for a frame. The instruments' `after`
poses are re-recorded from a headless run of the tip and its burst (`src/physics/r08.test.ts`, `R08_RECORD=1`). A
`cart_crash` plays from the cart as it lands, and a gore pool goes down under her chest where she lands (`r08_toss_blood`).
Alternative: tipping it east over its short end, the way she flies; rejected as less believable for a 1.0 x 0.55 m cart and
because it would lie across her crawl.

**D4 The second cart, and the creature circling to it.** `r08_cart2` (the same `instrument_cart` kit, kinematic, three
loose items in `r08_cart2_load`: a wrapped pack and a bowl on top, a box on the shelf) stands at about (-2.75, 49.3):
behind the first cart toward the back of the room. That is the nearest floor that keeps all three constraints: more than
2.5 m from the centre pane, more than 0.6 m north of the approach lane's diagonal (`r08_back` to `r08_lane2`/`r08_lane3`),
which crosses the middle of the room's west half, and clear of the beds. Anywhere on the straight line from the creature to
her would break the first or second constraint. So the creature does not walk straight at her: it circles round behind
her through `r08_stalk` (south-east of the second cart), swatting the cart over as it passes (`attackerPose` strike, a
`tip` toward the back of the room with its own burst and crash), and comes down on her from the room side as she crawls
toward the glass. The first cart is never moved by this. Alternatives: moving the approach lane (rejected: it would change
the stare, the beg timing and the tested lane) or keeping the second cart inside the 2.5 m zone (rejected by the user).

**D5 The crawl.** `crawl` is a route beat: from where she lands (`r08_toss_land`) through `r08_crawl_mid` to
`r08_crawl_end`, about 1.2 m toward the centre pane at the take's own speed, playing the shared `infected_crawl` take in
a loop (the beat's fallback pose is `kill_pinned`). The generic `crawl` pose lies forward of the body's origin (the
origin at her feet), while the take is centred on it; so the new prone poses (`kill_tossed` for the flight,
`kill_pinned` for the landing and the stab) shift the body back (`rootPos` z 0.85) to put her hips on the origin, and
the landing, the take and the stab line up without a jump. Her whimpers reuse `sec_priya_17` ("[fast, panicked breathing, a whimper]"); her
scream as she is thrown reuses `sec_priya_21`, cut by the landing, and the scream at the down-stab reuses `sec_priya_22`.
No new VO.

**D6 The down-stab.** Two new blade creature poses, `blade_maul_downstab_windup` (both blades raised, the right one highest, trunk coiled
over her) and `blade_maul_downstab` (trunk bent forward, right blade driven down to her back at floor height), mapped from
the generic names `maul_downstab_windup` and `maul_downstab`, with humanoid fallbacks of the same names in
`src/data/poses/maul.json`. They stay inside the arm envelope (`docs/blade-creature.md`). `stab` starts only once the
creature stands within reach behind her (`startWhen: inReach`, `side: back`), then a `pin` (0.42 m behind her hips, 0.17 m to her left) lines its right blade up over her spine, the
windup holds, and at the strike its blade grips her spine (`grip` with `blade`, a low `lift`) while she arches in a new
`kill_pinned` pose (prone, back arched, arms reaching toward the glass). Blood bursts and pools at her back. The stab sound
is quieter than the backstab, which stays the loudest sound from her body.

**D7 The roar on the blade.** `roar` raises the grip's `lift` to the most the grip allows (1.2 m) and plays the existing
`scream` performance with `creatureScreamFar` (gain 20) and `attackerLook glassLook`: the scream pose raises the blade
arms, and her body, held at the blade, goes up with the right one. She stays in `kill_pinned` until the blade starts up
and then hangs in `kill_carried` (`pose` at 0.45 s), so her hips never drop through the floor while the hold moves from
her back to her chest. The creature keeps its heading (about 55 degrees off the pane's normal) and turns its head to the
glass; a turn on the spot would need a new event. The scream and its sound
are removed from `still`, so the creature screams exactly once in the scene.

**D8 The window throw is unchanged in data.** The `throw` beat keeps its events, `throwAt` and rest, so she strikes the
centre pane at the same point and lies at the same spot (`throwAt` + 0.6 m along the pane's normal; `priya_rest`, where a skip or restore lays her, has always been about 10 cm
east of that and stays so) in `corpseSlumped`. One runtime change: the throw's arc now starts from her height when it begins (she hangs up to
1.2 m off the floor after the roar) instead of from the floor, so she does not drop a metre in the first frame. The
contact point, slide and rest are computed as before.

**D9 The walk back.** `still` keeps its times (the aftermath tracks key off it) but its `walkTo` gains a first waypoint,
`r08_exit_past`, south of the fallen first cart, so the creature does not walk through the cart on its way to the surgery.

**D10 Skip, restore, stinger.** An instant kill fires `layout` for `r08_cart`, `r08_cart_load`, `r08_cart2` and
`r08_cart2_load` (four events at the start of `still`, so a skip at any beat before it lays all four out; in play they do
nothing), then puts her at `rest` as before. `action_restore.json` lays a pool at `r08_toss_blood` (where her chest lands)
and one at `r08_stab_blood` instead of the old slam-spot pool, and keeps every other step. The stinger and CAM 04 use
whatever the level holds, which is the same end state.

**D11 Score and reactions.** The medbay score's `kill:slam` cue becomes `kill:toss` (same layers), and a `kill:stab` cue
brings the brutal layer back for the second stab. The `kill:impact` duck now ducks under the landing. Okafor's, Giles's
and Jay's tracks wait on `carry`, `throw` and `still`, which keep their names, so no track needs a new key.

**D12 Tests.** `r08.test.ts` replaces the slam scatter with the two tips: the loads stay put before, spill on the tips,
stay in the room and off her resting spot, and a played run lands them at the recorded `after` poses; the skip layout
covers all four groups. `slice01.test.ts` exempts only `r08_cart` (by id) from the 2.5 m zone. `npcKills.test.ts` gains a
`toss` case (arc, landing, impact, voice). The beat list in `action.test.ts` and the cue list in `medbayScore.test.ts`
follow the new beats.

**D13 Events in time order.** A beat fires its events in list order as its clock passes each `t`, so an event listed after a
later one waits for it. The rewritten beats list their events in time order (the old `carry` did not, which held its
early gore back to 1.3 s).

**D14 Limp, not flailing (playtest 2026-12-06).** Landing from the toss, she flailed for a second: the toss beat kept a
convulsion, jolted her chest up and switched to `kill_pinned` in 0.2 s, and the crawl then popped onto all fours. Now:
- She lands on a lying frame of `infected_rise_prone` (0.3 s into the take, face down), with no convulsion and no kick,
  and lies still for about 1.4 s.
- She pushes up with the same take from 0.3 s to 1.38 s, where the take reaches the crawl pose (the closest frame to
  `infected_crawl` 0.5 s, measured over the joint rotations). The crawl plays on from 0.5 s to the end of its take, then
  loops from the start with no seam. The crawl beat is 1 s longer, so every event in it and its route moves 1 s later.
- At the end of the route she holds the take's 1.38 s frame (hands and knees), and the stab beat keeps that frame until
  the blade lands, so no pose is taken during the wind-up.
- On the blade she drops to the take's lying frame over 0.2 s, with no convulsion; the roar keeps that frame until it
  lifts her into `kill_carried`. `kill_pinned` is no longer used and is removed.
- Lying is a frame of the take, not the `corpseProne` pose. A pose lies by tipping its root, and blending one into the
  take slid her up to 0.9 m along the floor; under the grip it threw her about by 0.7 m.
- The toss beat has no route, so its clip piece would rebase her origin under her hips. The crawl, which has a route,
  then draws her hips over the origin, which slid her 0.47 m. A new piece option, `inPlace`, plays the toss's lying
  frame in place as a route beat would, so both beats place her the same way.
- No physics ragdoll: the ragdoll is only a prototype and is off by default.

## Risks / Trade-offs

- [The circling walk may read as a detour] -> It is staged as a predator coming round behind her; the user judges it in
  the `r08_attack` playtest. Cart 2's spot is constrained, not free (D4).
- [A cart tipping away from the side she hits it on] -> A slew in the `after` pose and the tip keys sell it; judged in
  playtest.
- [The down-stab poses are new and only measured headless] -> Checked in the blade creature sandbox and the playtest jump;
  the grip draws her to the blade at most a few centimetres a frame, so a small misalignment shows as a slide, not a snap.
- [The crawl take is the infected's] -> If it reads wrong on her, the beat falls back to the generic `crawl` pose without
  code changes.
- [More loose props in R08 (12)] -> Three more items cost about six draw calls, still under Lab B's 16.
