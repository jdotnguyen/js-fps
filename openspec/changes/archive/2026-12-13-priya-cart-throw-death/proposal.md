# Proposal

## Why

Priya's death in R08 ends with the creature walking her across the medical bay and slamming her head on the instrument
cart three times. The user wants a more violent and more readable ending: she is thrown, crashes the cart over, tries to
crawl away toward the people behind the glass, and is stabbed down and held up for the creature's roar before it throws her
at the window. The opening of the attack (pleading, banging on the west pane, the backstab, the lift and the exam light) and
the place she finally lies stay exactly as they are, so the camera feed and the post-credits stinger keep working.

## What Changes

- The `carry` beat keeps the lift on the blade and her head breaking the exam light, but the walk to the cart is gone: the
  creature turns and takes a step or two toward the cart instead.
- **BREAKING (scene data)**: the `slam` beat (three head slams on the cart, the cart jolts, the instrument bursts) is
  removed, and four beats replace it:
  - `toss`: the creature throws her off its blade into the instrument cart; the cart goes over toward the back of the room,
    its instruments spill, and blood is left where she lands.
  - `crawl`: she crawls toward the centre pane, whimpering, while the creature circles round behind her and knocks a second
    instrument cart over on its way.
  - `stab`: it drives its blade down into her back as she crawls and holds her on it.
  - `roar`: it raises the blade arm with her on it and screams (the existing scream performance and far scream sound).
- The `throw` beat at the window is unchanged; she lands and lies exactly where she does today. The `still` beat no longer
  screams (the roar is in `roar` now) and its walk back passes south of the fallen cart.
- A second instrument cart with a small load of loose instruments stands further back in the medical bay, out of the 2.5 m
  zone in front of the centre pane and clear of the creature's approach lane.
- Skip, checkpoint restore and the stinger path lay out the new end state: both carts on their sides, every instrument at
  its recorded resting pose, blood where she landed by the cart, and Priya at her usual resting spot.
- The medbay score and the scene's beat-keyed reactions follow the renamed beats (the `kill:slam` cue becomes `kill:toss`).
- Kill data gains a `toss` event (a throw onto the floor, not into glass).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `medbay-attack`: the carry no longer walks to the cart; the slams, their sounds, their instrument scatter, the cart's jolt
  and the hands-on-the-cart requirements are replaced by the toss into the cart, the second cart, the crawl, the down-stab
  and the roar on the blade; the scream moves from after the throw to before it; skip and restore lay out both carts.
- `infection-kills`: the R08 beat order, how the attacker holds her, her voice across the beats and the clear view
  requirement are restated for the new beats.

## Impact

- Data: `src/data/kills.json` (`mauled`), `src/data/episodes/ep01/levels/slice01/rooms/R08.json` (second cart and its
  load, tipped `after` poses, new anchors), `src/data/episodes/ep01/sequences/action_security.json` (kill marks),
  `action_restore.json` (end state), `src/data/scores.json` (medbay cues), `src/data/creatures/blade/` (down-stab poses),
  `src/data/poses/` (her pinned pose, humanoid fallbacks).
- Code: `src/ai/npcKills.ts` (the `toss` event; the throw's arc starts from her height), `src/data/types/kills.ts`.
- Tests: `src/physics/r08.test.ts` (tips and recorded layouts), `src/world/slice01.test.ts` (clear zone counts only the
  first cart), `src/audio/medbayScore.test.ts`, `src/script/action.test.ts`, `src/ai/npcKills.test.ts`.
- Unaffected: the CAM 04 feed and `stinger_priya` sequences, Priya's resting spot, the glass marks, the slice-stinger and
  camera-feeds specs.
