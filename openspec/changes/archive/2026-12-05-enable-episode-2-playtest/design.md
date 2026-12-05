# Design

## Context

The episode list reads its cards from manifests. `episodeState` currently combines the manifest status with `Profile.isUnlocked`. The profile also supplies Completed markers and the title credits list. The session coordinator already supports different entry paths for New Game and Continue. The Episode 2 manifest already identifies its cold open, Sub Descent cinematic, and captured card art.

## Goals / Non-Goals

- Use existing episode, session, and checkpoint mechanisms to reach the authored endpoint.
- Keep save and profile data compatible. The playtest uses the existing train checkpoint and the normal pause-menu exit.

## Decisions

1. **Read menu availability from the manifest.** Reduce the episode list to playable and Coming Soon states. Keep profile completion reads for the badges and title credits list. Leave the legacy profile format readable and keep its existing writes for this pass. This avoids a storage migration and a special access rule for Episode 2.
2. **Use the existing starting level and two player acts.** Set `research_wing` as Episode 2's starting level and use its captured art. Use **Research Wing** as the working episode title and a spoiler-free description based on Josh's arrival. Supply the existing stock pistol loadout with full health and empty key items. Josh's act already holsters the loadout and the cut restores armed play as Jay. The dock script supplies the case and radio.
3. **Place the episode title card in the opening dock sequence.** Add the manifest-driven `episodeCard` cue once, when Josh regains movement after Hale heads into decontamination. This calm beat works for both a fresh start and a carried playthrough. Keep the separate Arrival Dispatch card at the act break.
4. **Use the current session handoffs.** New Game uses the cold open, then Sub Descent, then Josh at the dock. The Episode 1 end save uses the existing next-episode intent to enter at the dock, applying carried weapons, ammo, health, and items while starting with clean story flags. The platform reunion continues to save `cp_wing_jay_train` through the ordinary checkpoint flow.

## Risks / Trade-offs

- **A debug jump may seed flags the normal route never sets.** Verify the full path from New Game in a scratch browser session, using ordinary movement and interactions. Also check that the carried entry reaches the same dock state and that checkpoint reloads restore the correct act.
- **The reunion can reference an optional clue.** During the full run, skip the offices' optional documents and console and check whether Jay's line about TAG holding the relay still makes sense. Record the result for the flow review.

## Migration Plan

Existing profiles and saves are read as before. An Episode 1 end save already pointing to Episode 2 becomes continuable when the manifest becomes playable. Keep the episode and level IDs stable so Episode 2 checkpoints can resume across playtest builds.
