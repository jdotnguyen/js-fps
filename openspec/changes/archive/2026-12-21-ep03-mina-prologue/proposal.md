# Proposal

## Why

In Surface Relay, players meet Mina and Elias as patients and barely have time to know them before Elias dies. Spending the morning as Mina gives the player a friend to lose, a reason to recognise the people in Signals and a firsthand understanding of why she trusted Hale.

## What Changes

- Add **By Lunch**, a playable, unarmed first-person prologue to Episode 3. Target 12–15 minutes at a natural pace. Experience Jay’s visit from behind the reception desk, examine the Halcyon manifest with Elias and take the Director’s diary upstairs.
- Follow the staff route to a working Lift 01. Leave Elias’s bag in the car. Cross the Conservatory to Signals, work the desk phone, register survivors, bring Abara inside and follow Hale across the glass. Cut on the closing door.
- Enter Mina’s morning on New Game after Meridian and on campaign Continue without repeating Meridian. Move the existing Main Stairwell film to the change of viewpoint. Preserve the lift investigation, its single title card, existing saves and the relay ending.
- Share recurring rooms, entrances, props and collision across visits. Give Jay a closed staff entrance in Admin and sign the concourse route Giles and Tomas take. Keep Mina out of R16 on her way up.
- Synchronise the final rounds announcement, Hale’s vault visit, the six sign-ins, seven calls and later live Tokyo conversation. Remove the conflicting hour-long stay from Petrakis’s Episode 2 line. Move the audit’s 09:44 Tokyo completion to a proposed 10:15. Keep the evidence drive and Mina’s private lift ride for Episode 5.
- Include the [playable script](script.md), [timeline and implementation decisions](design.md) and existing [By Lunch storyboard](../../../../public/assets/episodes/ep03/concept-art/mina-morning.png). No new combat, alternate endings or new operations wing.

## Capabilities

### New Capabilities

- `mina-prologue` — Mina’s playable morning, telephone, register, rescue, departure and return visits through Tomas’s eyes.

### Modified Capabilities

- `episode-progression` — Enter the morning from both campaign paths and restore the correct act, equipment and title state.
- `main-stairwell-scene` — Play the existing film at the transition from Mina to Tomas.
- `station-locations` — Share Admin, the staff connection, Upper Deck, lift and Deck 9, with sealed exits where a route is absent.
- `skybridge-relay` — Reconcile the booth audit and seven queued calls with the live conversation.

## Impact

Episode 3 owns the new playable content, objectives, voices, checkpoint state and transition. Episodes 1, 2 and 4 gain shared location references or sealed approaches. Episode 5 retains its reveal. Shared loaders, content checks and save routing must support both Episode 3 acts in scoped and full builds. Existing opening rules still apply to episodes with an immediate opening cinematic. No new runtime dependency or save reset is proposed.
