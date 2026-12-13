# Proposal

## Why

The Upper Deck gallery shows four places that Jay cannot yet visit in the game. Walking from a warm bunk room to a window on the deserted Commons should make the sight of Priya in Laundry unsettling even before she moves.

## What Changes

- Build four explorable views in Episode 4’s existing debug level. Let reviewers enter on foot, move off the painted angle and compare a normal gameplay capture with each original.
- Start with [Off Duty](../../../../public/assets/episodes/ep04/concept-art/off-duty.png) and the stair landing in [Don’t Be Late](../../../../public/assets/episodes/ep04/concept-art/window-seat.png). Align the booth with Episode 1’s [The Window Seat](../../../../public/assets/episodes/ep01/concept-art/commons.png). The landing looks through glass into an Episode 4 copy of the Commons.
- Stage [One of Those Isn’t a Uniform](../../../../public/assets/episodes/ep04/concept-art/laundry.png) so Jay’s flashlight can reveal a pair of planted shoes among empty hanging clothes.
- Build [Station Operations](../../../../public/assets/episodes/ep04/concept-art/station-operations.png) around a low command floor and a backlit section of the habitat. Preserve the sightline from the lock and space for the later encounter.
- Keep the existing arm fight available independently. The four views cover environment, lighting and character staging. The full episode route, new dialogue, combat progression and release remain separate work.

## Capabilities

### New Capabilities

- `upper-deck` — Episode 4’s walkable environments, sightlines, staged appearances and independent review starts.

### Modified Capabilities

None. The existing gallery, arm fight, turned character and room visibility contracts still apply.

## Impact

The change extends `src/data/episodes/ep04/levels/upper_deck/`, world kit pieces, scene staging, debug starts and playtest documentation. Coordinate one matching high window in Episode 1’s R02 with `ep01-station-art-overhaul`. Keep level data separate and preserve the Episode 1 breakfast sequence. The four works already appear in Concept Art. New Game, saves and unlocks stay unchanged.
