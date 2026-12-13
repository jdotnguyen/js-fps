# Proposal

## Why

Research Wing already supports direct selection. Room changes can still break the route between individual scene checks. Verify that a new player can reach the end from the title on one scratch profile.

## What Changes

- Add a repeatable single-browser playtest for Episode 02 and record the inputs and any assistance it uses.
- Report the last observed step on failure and check completion on return.
- Take the freight entry checkpoint reliably when the camera enters before the player's feet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

The `freight-storage` entry requirement covers one-shot initialization at the threshold. Existing episode-select, research-wing and episode-progression requirements remain unchanged.

## Impact

One QA script runs against the full private build. Change the Episode 02 freight entry sequence and add a regression test. Keep the manifest, save format and unlock rules intact.
