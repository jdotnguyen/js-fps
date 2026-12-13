# Design — The Conservatory to the Relay

## Context

The live level is `stairwell`. The dome floor is a continuous disc at 30.8 m below a 32 m entry ring. Its upper paths, machinery, lighting, character routes and checkpoints currently assume one open room. The seven-call Exchange is a branch off the airlock. See [the proposal](proposal.md) for the player experience.

The current timings explain the risk. The sanctuary sequence waits on about 55 seconds of speech and pauses, the lift timeline takes 47.55 seconds and the walk-past follows. At the current 1.1 m/s patrol speed the authored loops take about 90 and 81 seconds even before detours. These are estimates from the scripts. The December 12 blackout notes record a dangerous first crossing followed by a successful wait-and-crouch run. Measure the replacement from continuous play, including the live handoff.

## Goals / Non-Goals

- Keep the scale overhead while making the next few metres hard to read. Give a quiet player choices that affect the risk of moving. Reward listening without requiring hearing.
- Make isolation last until the reunion. Use the glass at the shutter, waiting room and booth to tell three different stories about access.
- Leave the opening, stairwell, pressure cycle, title gallery, other episodes and ending outcomes alone. No new movement mode, companion campaign, global AI rewrite or second live predator. Keep the existing stitching and Signal Lock interactions.

## Decisions

### D1. Keep the shell and rebuild the playable floor

Keep the entrance vista, bench, jacket, overhead school, lamp gantry and exterior shelf. A smaller dome would lose the reveal and disrupt the approach. Close the free perimeter circuit with built-up planting beds, raised planters and greenhouse partitions. Make two short interlocking nursery approaches with a visible console, a loud shortcut and soil, so a crossed path can become dangerous on the return. Establish the green vessel and its matching control symbol on the grow panel without a tour speech.

Use the existing episode-owned `levels/stairwell/` room layout, spanning doors and level manifest. Keep the original south door. Seal the old direct north shortcut visibly. Cut real openings in the floor, curbs, hull, collision and navigation together. Start the basement study one deck beneath the soil with roughly 2.7–3 m usable headroom. Check the actual prowling and turning envelope of the 2.35 m creature. Separate stacked rooms by height and doorway connections for visibility, audio, lighting, interaction and path queries.

```text
Deck 9    lock -> bench -> shutter -> Giles in service gallery ------------------+
                             |                                                  |
          Okafor -> nursery -> grow control                                     |
                                   |                                            |
Below                           stairs -> basin -> filters -> oxygen -> stairs  |
                                            |         |                    |    |
                                      trench/grate  low gap                v    v
Deck 9                                                              reunion airlock
                                                                               |
          dry relay gallery <- skybridge <- front office <- Exchange / waiting room
                  | sealed glass
             Hale's booth | ocean
```

Register episode pieces in `src/world/episodes/ep03.ts`. Keep `conservatoryEncounter.ts` as the owner from garden entry through the escape. Extract lower traversal, machine and audio state into its existing helper folder. One encounter preserves the hunter, its memory and a single save authority across floors. Move tank, burner, scorch, fall and interaction positions to room anchors. Remove world-coordinate dome pad assumptions. Exclude all new occupied volumes from shelf and boulder geometry.

### D2. Let the radio end the conversation

Aim for 20–30 seconds of relief, about 20 seconds of tightening lift impacts and a short reveal, with a first live decision around one minute from entry on a direct walk. Start Giles moving as he speaks. Start the climb when the last bench line finishes. The first deck impact supplies the short pause before the radio call. Drop the waiting tour and long explanation. Preserve both complete `cons_giles_hail` recordings and their order for Episode 04. Allow the hail to span more decks by revising the old deck 3–5 constraint, keeping the accelerating sequence and ending static clear.

The radio burst draws the creature to Giles. Stage his escape, shutter impacts and the close pass in bright light. Giles signs quiet and indicates the service stairs through the side pane. Frame the gesture briefly even for a player away from the bench. Use a short obscured turn while the creature listens nearby. Raise Okafor’s `station_radio` with the existing held-prop motion, keep its screen toward the eye, bleed five green bars down to one, click to black, then lower. Animate only the isolated display on the viewmodel. The Episode 02 handset and world materials must stay unchanged. No new finger pose or dialogue. Release controls before the creature clears the lane, discard held movement from the shot and allow freezing. Both skip and normal finish settle the same doors, actor, display, objective and checkpoint once.

During the solo state, reserve Giles for the gallery with an explicit placement override. Prevent squad regroup, automatic follow, radio lines, hint queues, combat and generic barks from reintroducing him. Retire `shadow`, hiding, waving and whisper wiring. Stage visible departure and return on navigable ground. A remote latch comes alive on approach to filtration, independently of offscreen path completion. Use the service gallery to explain it. Avoid a second simulation that can strand the player.

### D3. Make the hunt readable at close range

Keep one continuous hunter using `conservatory/hunter.ts`, `stalkerPath.ts` and `stalkerMover.ts`. Replace broad fixed circuits with short routes around racks, basin and filter banks. Routes meet at physical junctions. At the blackout the console draws a search short of the player. Thereafter use the pump sequence and valve as audible reasons to move between areas. Rejoin from the nearest connected route after distractions. No invisible player tracking. Keep difficulty scaling, warning grace, learned sounds, bounded pursuit and fresh memory on retry. Prevent a single opening wait from clearing the whole journey without guaranteeing a catch.

Check reachable floor, head clearance and unobstructed contact, including across metal panels. Select the correct elevation in floor probes, noise locations and path completion. The current straight-line hearing radius and flat distance checks alone cannot distinguish the projected rooms. Use connected acoustic openings and local source positions. A footfall through the grate can be audible overhead without supplying a target through solid concrete. The creature takes a separate connected ramp into the bay. Check both fast and cautious arrivals.

Use surface and gait for steps and a debounced contact sound for loose chains or trays. The basin splits into a wet trench and exposed grate. Tie motor masking to the local running state. As the pumps coast down, vibration, pilot lights and subtitles for important sounds support a muted run. Leave room for positional breath, claw taps, splash and silence. Retire continuous dread and chase layers. Keep brief environmental accents. Pause, leave, death and restore stop pending cues and prevent stacked loops.

Aim for roughly four fifths standing travel. Under the filters use existing crouch clearance, two exits and a standing bypass. A swinging work lamp suggests company. When a sound draws the hunter, let it stoop on the reachable side of the gap, touch water and listen. Keep camera and timing in the player’s hands. A silent player can slip by and miss the entire close-up. Use the gap framing of plate 05 from a playable crouch.

### D4. Make the last crossing a choice

Give the red-lit vessel two ways out around protective steel. Place the approach across the exposed line to the breaker. Tune travel and the creature’s turn for a readable head start. Remove the timed immunity, suppression of hearing and pad-only catch. Keep the vessel as the destination after a distraction. Show a physical ready indication only during an attack. Early use resets with local feedback. Latch success once. Keep both physics and fallback falls, fire budget and body persistence. After leaving sight, imply the injured creature’s way into a service duct. The gallery scene alone owns its later burned appearance.

Start with 45–75 seconds around the nursery, 90–150 seconds in the descent and filters, 30–45 seconds at the vessel and a short escape. Aim for three to five wordless minutes on a cautious first run. These are review targets. Never delay a competent player to meet them. Measure time between meaningful sounds, route choices, proximity and consequences, including an uninterrupted crouch attempt and a fast run.

### D5. Put the people on the way forward

Three impacts at the upper door precede Giles’s return. Let recognition and closing the door happen before the short doubt exchange. Save the reunion on the safe side. Route the next objective into Signals. Retire the old side-door detour and its premature `signals:way` activation on blast.

Keep seven channels with 01–06 in any order, Okafor’s refusal on 04, 07 last and the changing operator behind the player. The final recording gives way to the same knock in the room beside the board. Preserve access when the player looks away. Give Mina time to lower her hand and move to the treatment seat. Keep Elias’s refusal, his offscreen turn during treatment, the existing rescue fallback and the unpowered one-seat lift.

Use the hall breaker at the waiting room exit as the single transfer. In `signalsWing/steps.ts` and `signalsWiring.ts` replace the three-switch set with ready, dark crossing and powered states. Preserve the protected flashlight recovery. Arm light, proximity and delay reactions only after control returns. Move later rises to crossing triggers. Reaching the office exit confirms transfer, clears danger, releases Mina and leaves Okafor unarmed. The compact forward crossing keeps the operator payoff without another switch hunt.

Start the skippable welder exchange on the bridge approach while moving. Keep the unseen drag, scorched vent, door fallback and release checkpoint. On skip stop speech and overhead cues, bring Giles and Mina to the far end without visible snaps and show the release. At the relay, keep Hale’s welcome, audit and Halcyon denial. Bring Mina into his eyeline at the dry microphone. Stage the burned creature and exterior fracture behind him, hold the flood for her complete reply, then trip the interlock. Preserve the dry console, launch sightline, surface static, notebook handoff, camera watch and ambient credits.

### Visual targets

Use the supplied paintings below at normal player height and field of view. Capture the same beats during play and compare framing, readable paths, material scale, light and performance. Keep the route drawing schematic. The lit stair painting establishes the architecture and color contrast. After blackout use surviving service lamps and blue survey light. Never relight the garden for the shot.

| Target | Browser check and deciding detail |
| --- | --- |
| [00 · Section](visuals/00-episode-route.png) | `stairwell_top` through `relay_climax`. Split high and low, meet before Signals, cross once. |
| [01 · Shutter](visuals/01-the-shutter.png) | `conservatory_lift`. Giles readable through wet glass on one side, nursery route on the other. |
| [02 · Radio](visuals/02-radio-silence.png) | `conservatory_lift`. Capture raised, last bar and blank before lowering in the same shot. |
| [03 · Descent](visuals/03-the-descent.png) | `conservatory_dark`. Look back to the bench above a diagonal rail and cold pump doorway. |
| [04 · Basin](visuals/04-the-rootworks.png) | `rootworks`. Backlit fine roots divide two readable routes under low beams. |
| [05 · Filters](visuals/05-when-the-pumps-stop.png) | `rootworks_filter`. A dark machine frames fingertips, ripples and the listening face. |
| [06 · Vessel](visuals/06-the-oxygen-room.png) | `conservatory_tank`. Read lever, side opening, exposed floor and beacon from cover. |
| [07 · Exchange](visuals/07-the-seventh-line.png) | `signals`. Seven amber rings, Mina’s live knock, Elias and the distant bridge in one view. |
| [08 · Intercom](visuals/08-all-clearances-are-paused.png) | `relay_climax`. Mina’s bandage, Hale’s hand, intact partition and fractured ocean pane. |

### D6. Restore a playable moment

Use `stairwellOrder.ts` for ordering and `stairwellCheckpoints.ts` for triggers, labels and restoration. Keep legacy IDs. Manual saves may contain obsolete live coordinates. For remapped beats resolve position and facing at the equivalent authored checkpoint on load, following the secured-stairwell precedent. Preserve slot, difficulty, health, equipment and unrelated flags. Normalize obsolete hints, optional devices, objectives and breaker flags before presenting guidance. Never write a save during restoration.

| Checkpoint or jump | Restored state |
| --- | --- |
| `cp_conservatory_entry`, `conservatory_lift` | Joined and bright. The lift jump alone enters the climb immediately. Retry at entry. |
| `cp_conservatory_stealth`, `cp_conservatory_dark` | Split and silent at nursery or descent. No replay of the handset. |
| New `cp_rootworks`, `cp_rootworks_filter` | Basin with pumps running or filter approach after shutdown. Match jumps without `cp_`. |
| `cp_conservatory_tank`, `cp_conservatory_clear` | Lower valve shut with live hunter, or fallen creature and stairs open before reunion. |
| `cp_skybridge_airlock`, `cp_signals_entry` | Joined at airlock or board. Hunt inert and radio prop cleared. |
| `cp_signals_patient`, `cp_signals_friend` | Ready to stitch or finished with Elias risen. Preserve ammunition and skip results. |
| `cp_signals_breakers`, `cp_signals_powered` | Lit before transfer or safe at office exit. Restore staff, patient, objective and loadout together. |
| `cp_skybridge_entry`, `cp_relay_door`, `cp_relay_gallery`, `cp_relay_post_flood` | Talk available, door released, confrontation active or dry console ready respectively. |

Rearm only future triggers. Cancel old scene callbacks on reset or dispose. Restore from the same state for title load, death and debug starts. Pause resumes the live moment. Use explicit room connections and checkpoints to avoid stepping back into completed scenes.

## Risks / Trade-offs

- **Stacked geometry** → Check holes, shelf intersections, nav links, player and creature clearance, visibility through the grates and light leaking between decks before dressing rooms.
- **Silence feels empty** → Review actual gameplay audio and muted play. Tighten route intersections when players can ignore the hunter. Avoid adding coaching to fill time.
- **A close pass becomes compulsory damage** → Check both exits, slow players and early arrivals on all difficulties. Keep the warning and a silent way through.
- **Both levels remain resident** → Cull by room and sightline, reuse lighting and materials, measure frame times, memory and disposal against the current episode at matching settings.
- **Overlapping changes** → The current specs already include work from `ep03-conservatory-overhaul`, `ep03-conservatory-blackout`, `ep03-left-outside` and `ep03-relay-finale-polish`. This change replaces conflicting encounter, geography and timing rules. Keep their unrelated fixes. Check their sync state before archiving so an older delta cannot reinstate superseded behaviour. Keep `ep03-main-stairwell-refinement` and `ep03-campaign-release` intact.

## Migration Plan

Block out the whole route and prove connectivity before staging the hunt. Integrate scene transitions, saves and objectives with their corresponding map changes. Review each plate, then run the continuous episode. If the new route fails, revert connected room data, encounters, jumps and guidance together. For a build rollback, map new lower checkpoints to the old dark checkpoint before loading older geometry. Retain the source art, original checkpoints and historical changes.
