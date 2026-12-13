# Surface Relay campaign integration

## Context

The menu reads each manifest, and a save at an episode boundary names the next episode. The stairwell announces live and restored inspection states separately.

## Goals / Non-Goals

Allow both campaign entries and preserve existing saves. Other episodes keep their current release status.

## Decisions

### D1. Start from the manifest

Set the stairwell as the starting level. The menu can then offer Episode 3 on a fresh profile and resolve older Episode 2 end saves. Use the usual campaign stock equipment on New Game and let the level's acts control what Okafor holds. Resolve developer level URLs to the same episode for body, squad voice and ending selection.

### D2. Save on the live investigation

Use a one-shot sequence on the first non-silent inspection event. It saves immediately and shows the title in play time, so the opening cinematic can be skipped independently. A silent checkpoint restore never overwrites the slot. The host's per-slot seen record suppresses repeat cards.

### D3. Use the standard end-of-episode handoff

Prepare the buoy scene during the finale, start the ambient carry, and call the host's instant ending. The host records progress before showing the overlay and releases the session once covered. Disposing the credits picture leaves the scheduled audio fade running until the source ends and disconnects.

## Risks / Trade-offs

The initial save replaces the previous episode's end save. Keeping it instead would let a restart restore Episode 2 state into the stairwell. Verify both a fresh start and a continued slot, including a restart before the door is secured.
