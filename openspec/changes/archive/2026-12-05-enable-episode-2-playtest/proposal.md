# Proposal

## Why

Episode 2's opening and Research Wing scenes can be reviewed in isolation. Starting from the main menu and playing through the train reunion will make it possible to assess the pacing and handoffs in a single run.

## What Changes

- Make every playable episode selectable from New Game independently of profile completion. Keep the Coming Soon screens and the Completed markers.
- Make Episode 2 playable from its existing cold open and Sub Descent cinematic through Josh's and Jay's acts in the Research Wing. The playtest ends at the existing reunion with Heins at Train Car B.
- Preserve Episode 1's Continue path into Episode 2 and keep completion tracking independent of save slots.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `episode-select` makes manifest status the basis for New Game availability.
- `episode-progression` records completion when credits begin and keeps it independent of episode access.
- `research-wing` defines the menu-to-train route through the authored Episode 2 content.

## Impact

Episode selection, Episode 2's manifest and opening sequence, the progression profile's integration with the menu, and the associated tests and playtest instructions. The existing train checkpoint is the endpoint for this pass. Boarding, departure, and later story beats are outside its scope.
