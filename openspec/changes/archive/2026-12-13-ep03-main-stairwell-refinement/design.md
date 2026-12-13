# Design

## Context

See [the proposal](proposal.md) for the intended experience. The film currently lasts 55.4 seconds plus a black tail. Its stage owns the approach corridor, feed and charging creature. The playable tower draws an integrity display in their place. Moving a shot later in the timeline would leave the reveal in a paused session and lose it on skip.

The existing `deck1_hold` starts a 12-second countdown and parks Giles. The `T_stair_deck2_reached` volume also breaks the door. Its bottom is 1.4 m and triggers accept the eye or feet, so it can fire before the player climbs. The existing pursuit expects a much shorter lead and can move a distant Stalker to Flight 8A at the top.

## Goals / Non-Goals

- Let a first-time player spend roughly three to five minutes in playable investigation and relief before the pursuit. Use this as a review target. A returning player can act immediately, and a curious player can linger safely.
- Make one continuous route legible from both the seated opening and standing eye height. Give the player enough information to follow the story without looking down or listening to audio alone.
- Keep Meridian, the Episode 2 call, the station-wide controls, the later lift payoff and the Deck 9 connection intact. Exclude adjoining rooms, a rideable lift, a second survivor storyline, a combat tutorial and changes to episode availability.

## Decisions

### D1. Enlarge only the base

Start the blockout with one extra 4 m row south of the existing footprint, producing a 12 x 16 m lobby. Dimensions and furniture can move after a walk-through. The existing west pressure door and north lift keep their relationship to the first flight and the door's trajectory. A wider tower throughout would displace the Deck 9 vestibule, risers and chase paths.

```text
                         NORTH
+---------------------------------------------+
|  Desk  LIFT 01  panel / Giles   gate        |
|                             +------+-------+|
|  R lock                     |      |       ||
|  BULKHEAD    clear crossing  |  1A  |  1B   ||
|  L lock                     |      |       ||
|  seats / bag                +------+-------+|
|            view up the shaft                |
|                                             |
|                 evacuation plan             |
+---------------------------------------------+
```

Open the south wall course and matching collider on Deck 1 only. Cap the extension at the first deck with a soffit and return walls. Keep the upper shaft enclosed. Author the extra cells in `S01.json`, with the tower kit supplying the low ceiling and matching shell where the room's 36 m layout cannot. Keep floor ownership separate in the standalone stage and level to avoid coplanar slabs. Share the hero props, service panel, handles, desk and placement marks between both builds. Leave clear approaches for two people, the desk exit and the flying leaf. Place signs and a few abandoned belongings at the edges. Keep the shaft visible from the waiting area. Use existing wall services and deck markings to distinguish the turns.

### D2. End the film on the task

| Approximate film time | Picture and sound |
| --- | --- |
| 0–9 s | Giles catches the loose service cover. Jay comes through Okafor's handset. Okafor answers from the bottom step. |
| 9–19 s | Heins gives Jay his orders as Giles works. Cut between hands and Okafor listening. Static swallows the tail. Okafor puts the radio away. |
| 19–27 s | Giles confirms the car is between Two and Three. Okafor asks about passengers. A glance up gives the climb scale. |
| 27–35 s | The desk powers up. Giles asks Tomas to check the monitor. Okafor stands and turns. Cut to black and fade into the same orientation. |

Use the original three overlap recordings and filtering. Episode 2 already establishes the destination and failed lift. Drop the repeated six-deck explanation. Keep new lines brief and let the engineer's hands and the doctor's first question do the work. Time the final edit against actual takes. Seekable prop and body states must work when starting from any shot. Remove the old cinematic-only reveal, door cues and assets from the data contract, timeline, stage, audio and sandbox together. The shared opening flow handles skip and failure. Gameplay owns the identical first objective on every entry, so no cinematic callback is required.

### D3. Let player actions advance the encounter

Extend the stairwell set piece with a small lobby state machine. Keep the session responsible for input, camera views, dialogue, squad movement, audio and checkpoint adapters. Keep one owner for Giles and one source of truth for the leaf, lock states and objectives. A timed sequence alone cannot distinguish a player reading the shaft view from one who has confirmed the car.

```text
inspect -> car lit -> car confirmed -> motion alert -> approach
                                                        |
                                                   first blow
                                                        |
secured <- both handles latched <- assist Giles <--------+
   |
   +--> quiet ascent --> Deck 4 failures --> chase --> collapsed
                                               |
                                             caught --> secured
```

Use the existing objective and guidance system. Target the desk for the car check and motion alert, the free handle for assistance and the stairs for the ascent. A visible maintenance gate just above the bottom step and a request from Giles explain an early turn back. Leave room on the lobby side for Okafor to sit, stand and walk to the desk. Giles opens the gate as they leave together. Couple collision to its visible position and restore it open after success. Avoid an invisible wall or a trigger that spends itself on an early visit.

### D4. Give the player the camera switch

Use the session's `CameraFeeds` with one selected view and a physical screen. Use enters the desk, directional controls cycle labelled channels, and Back leaves it. Support controller prompts and normal pause behavior. Keep the room audible. Release desk input on exit, impact, reset or disposal. Keep alert text on the monitor and objective when the player is away.

| Channel | Source | Interaction |
| --- | --- | --- |
| 01 / CAR | Shared stalled car interior | First inspection prompts Okafor to request light. Giles restores it at the panel. A bag settles. Seeing the lit corner confirms it is empty. |
| 02 / APPROACH | Relocated cinematic corridor and charge | Empty until the post-check rumble, Lab B reply and alert. Start the approach on selection or if already watching at alert. |
| 03 / SHAFT | Exterior of the same suspended car | Establish where the car is hung for the Conservatory payoff. |
| 04 / DECK 9 | Existing upper landing | Show the quiet destination without activating its triggers. |

Keep the car lit across view changes. Play the rumble and exchange once even if the player stays at the desk. Hold the approach when unseen before the reveal, resume on return, then commit signal loss and the first impact once the charge reaches the lens. Give the player a beat back at the desk to locate the blow. If a feed fails, use a labelled fault display, an explicit inspection action and Giles's confirmation or warning to preserve progression. Never leave an interaction waiting on a missing frame or VO clip.

Reuse the prewarmed Stalker for the approach and pursuit, with its chase collision and step sounds disabled outside the tower until breach. Keep the corridor and lift views isolated from playable sightlines, physics and navigation. Use the existing visible-feed budget and warm the camera materials before play. Release view resources and listeners on teardown. Retaining the film stage would duplicate most of the tower and break skip parity.

### D5. Let the locks succeed

The first blow knocks out powered retention. Giles takes the left handle as viewed facing the door. On his call, Use on the right starts Okafor's hand and lever movement. The second blow interrupts the effort visually. Latch each side once at contact. A cancelled partial pull can be retried. Hold Giles's completed side, and use the same completion path if his animation fails. Avoid a simultaneous button window or repeated tapping.

After both latches seat, one last blow meets solid resistance. Use two distinct closing sounds, mechanical flags and readable text such as MECHANICAL LOCKS ENGAGED. Let the beacon go dark and the acoustics settle. Giles keeps his hand there a moment before leading off. No ticking, percentage readout or warning score. Recall the same two sounds in reverse order at failure so a player facing up can identify them.

### D6. Earn the chase

Walk Giles close enough for quiet conversation on Decks 2–3. Let his dry humour cover his nerves and leave space for a short response. Stop optional dialogue cleanly if the player sprints ahead. Replace the early volume with a guarded crossing at the north Deck 4 landing using stair progress and feet height. Arm it only after securing the door. Latch it once, let the first crack interrupt Giles, then fail each indicator in turn. The player keeps looking and moving freely. Once started, backing down cannot cancel the breach.

Run the existing door throw, fault chain (1, 3, 5, 7), light loss, voice surges and collapse from that transition. Rebalance distance attenuation so the tear and impact reach Deck 4. Tune the far-gap pace against a continuous sprint and a hesitant climb. A three-deck lead plus four strikes can otherwise leave the creature out of sight until the existing top snap. Close the gap along the actual flights while preserving each strike. Avoid relying on a visible reposition or a long wait at the top. Keep the close-range catch fair, both actors clear before collapse, the spark-lit fall and ringing silence. Remove the blindness spoiler from the death copy. The Conservatory still explains why shouting made things worse.

### D7. Save the earned relief

Add `cp_stairwell_secured` at the foot once both locks hold and the route is open. Replaying a several-minute investigation after every catch would discourage retries. A mid-chase save would need the moving pursuer and every partially broken circuit. The foot keeps the climb continuous and the restore deterministic.

| Entry | Restore |
| --- | --- |
| Fresh, skip, direct level, `cp_stairwell_start`, old `cp_stairwell_climb` | Quiet desk objective, powered panel, no alert, gate closed. Preserve the legacy start mapping. |
| `cp_stairwell_secured` | Both latches seated, gate open, intact risers, climb objective, Giles at the foot and Deck 4 armed. |
| `stairwell_climb` jump | Existing active Deck 4 pursuit with earlier damage applied silently. Restart at secured. |
| `cp_stairwell_top` and later | Existing collapsed state. No lobby UI, pending lines, alarms or active feeds. |

Use the shared checkpoint order and rearm only future triggers. Restore by state without replaying one-shot cues. Pause freezes local progress. Reset cancels outstanding callbacks, handles and movement locks before rebuilding. Keep current later checkpoint names, order and semantics.

### D8. Match the two gallery paintings in the playable space

Use public/assets/episodes/ep03/concept-art/deck-1-lobby.png for the wide shot. Frame the warm open service panel against cool steel, the large weathered 01 and teal band, flanged pipes, conduits and grated structure. Carry yellow safety paint along the flights and across the damp floor beside drainage. Give the pressure leaf a pale reinforced skin, two yellow mechanical controls and a readable perimeter seal. Keep seating and personal effects clear of both operators and the falling leaf.

Use cam-02.png in the same folder for the operator view. Bring the hooded green instrument, lit glass, numbered selectors and adjacent door into the frame. Retain the existing four live feeds, legible input prompts and accessible exit. Reserve motion and alarm cues for discovery. Match the actual route and cast marks where painted perspective compresses distances. Preserve the shared lighting budget, batch static detail and keep moving parts separate.

### D9. Review composition, finishes and interaction separately

Compose the low wide shot with both people visible at working scale. Put the desk in the northwest corner against the lift wall and the waiting seats on the approach side of the door. This keeps the operator clear of the right wheel and lets the low shot see the screen. The pressure door is behind the operator during inspection and comes back into view at the first blow. Support the open edge of the stair without hiding Okafor behind the riser. Keep the handoff, colliders, navigation, chase strike, powered fixtures and cinematic marks tied to the revised placements. Preserve the timed overlap, clear stair route and upper landing connection.

First compare the wide shot and both walking directions to The Lift Lobby. Then refine the steel, paint loss, industrial fixtures, abandoned belongings and damp concrete where light and use would leave evidence. Keep the amber service task and cold overhead pools distinct even on Low. Check cast lighting, hands, seated weight, focus and cuts at playback speed. Record mismatches and retain approval as a separate decision when working unattended.

For the second painting, leave the desk clear of hands. Each selection drives the physical key, lamp, sound and view together. Preserve rapid switching, controller parity, reduced motion and immediate exit. Give the lift, shaft and corridor a common industrial finish. Compare Motion on Camera 02 only once the alerted feed and charge work in play. Keep the two lock wheels. Use the existing player arm at the right crank when available. Let falling fragments carry the impact with only a short camera nudge. Reduce pursuit speed by 15% across the gap bands while preserving the charge on camera.

## Risks / Trade-offs

- **Players rush through the calm.** Review a first visit, an immediate sprint and a long pause at the desk. Shorten or interrupt dialogue before considering forced waits.
- **Giles blocks a handle or misses his mark.** Give him a separate route, a reserved work position and a recoverable interaction when the player stands there first.
- **Low settings hide a critical cue.** Pair spatial sound and lights with text, captions and mechanical position. Check both reduction settings and controller input.
- **The episode is still marked Coming soon.** Review the film in its sandbox and play via the private direct level. Check full handoff using a test harness with the release manifest unchanged.

## Migration Plan

Land the shared lobby and film changes with the playable encounter, objectives and checkpoint wiring as one coordinated release. Keep old saves pointed at their existing start or later state. Verify the two local deltas against any concurrent stairwell edits before archiving. A rollback restores the prior film, tower, cues and state handling together and maps the new secured checkpoint back to the old start for affected saves.


## Migration notes

The current specification already omits these retired requirements.

### Giles leads the climb and they misread the rumble

**Reason** The radio already establishes the route. The six-deck description conflicts with the eight-deck ascent.
**Migration** Give the film the passenger question and move the rumble and Lab B exchange into the playable investigation in `stairwell-chase`.

### Motion-alert chirp and live Stalker CCTV reveal

**Reason** The player now discovers the approaching Stalker.
**Migration** Review the alert and approach at the playable surveillance desk in `stairwell-chase`.

### Pressure-door slam, PA integrity warning, and launch into play

**Reason** Announcing imminent failure during the film would preempt the rescue check and undermine the locks.
**Migration** Start play at the desk objective. Use the first playable impact to call the player to the door and replace percentage announcements with mechanical feedback.


## Migration notes

The current specification already omits these retired requirements.

### The bulkhead countdown and the sound of the climb

**Reason** A timed countdown or a breach on Deck 2 defeats the successful lock and the quiet ascent.
**Migration** Use the two-person lock and Deck 4 failures above. Retain footsteps, impact feedback, accessibility and the Stalker's dim light under the new sound and light requirement.
