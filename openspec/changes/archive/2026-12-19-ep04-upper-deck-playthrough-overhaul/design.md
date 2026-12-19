# Design

## Context

See [proposal](proposal.md). The three pending Episode 4 changes describe successive versions of the same route. The working game has a key and a silent sighting, a single vulnerable Priya in Laundry, a motor annex, two power galleries and a desk swipe. Preserve that route. The main specs still describe an earlier pursuit and paired release. Apply and sync the predecessors in the order given in the proposal before merging these deltas.

| Evidence from the playthrough investigation | Consequence |
| --- | --- |
| The assembled level's sound plan and the extra Upper Deck preload omit zombie voices, breaker throws and trips, lift impacts, radio blips and Mina's threat sounds. A missing buffer warns once and plays silence. | Verify from a cold start without incidental splash or earlier episode samples. |
| The bulkhead already has a slam, shake and three queued radio lines. Machinery has conditional loops. | Check event order, gating, position and mix before adding sources. The cause of inaudibility here remains unconfirmed. |
| The rail window stops a round and carries a glass acoustic tag, but the impact lookup returns false. The reverse view uses amber planes. | Separate actual hit material from acoustics and replace the fake reverse view. |
| The ending moves the player from z=29 to 9.4 under a fade. Two distance signs imply kilometres. | A single physical path needs new sign distances, companion targets, progress and save handling. |

## Goals / Non-Goals

Keep Jay in control. Let players understand a threat, a failed connection and a power choice by listening and looking, even with objective markers hidden. Preserve free exploration, early shots and the cost of missing. Keep the shared impact and voice rules independent of episode story flags.

Leave the Medbay originals, Episode 2's unanswered calls, Episode 3 Signals and relay, Episode 5's starting party, the standalone arm fight and other enemies' damage profiles intact. No new quest, forced camera turn, second Priya encounter, long train journey or requirement to own a shotgun.

## Decisions

### 1. Prepare cues where play can actually start

Add episode-owned cue declarations for the opening, quarters, Laundry, service, machinery, Operations and railway. Feed them to the gameplay sample planner alongside room spawns, loops and active scenes. Include all variants, scripted enemies, remote cues, interaction results and first-frame restore actions. An eager load of every episode would hide omissions and penalize startup. Promote imminent cues through the existing streamer and keep unrelated banks out. Use an explicit availability check for fallback because the audio engine can return a silent handle without throwing.

Route shared infected voices from actual wake, pursuit and windup transitions. Merge simultaneous alert and wake for the same actor. Stagger groups with bounded scheduling, prioritizing an immediate nearby attack and cancelling stale events on death or disposal. Respect hidden, held and cinematic states, occlusion, pause and bespoke monster voices. Priya’s memory and transformations own her voice during those beats.

Keep episode glue with the current Upper Deck controller or its successor under `src/app/episodes/ep04/` as `episode-session-contract` lands. Use shared interfaces for loading, damage and events. Avoid a competing second episode registration.

### 2. Keep the body under Katie's hand

Correct the shared Departure assembly in `ep01Transit.ts` and the boarding bay location. Centre the sign in the clear span. Form the white diagonal knees and ceiling member with matching profiles and continuous joins. Keep the reader and step clear. In `upperDeparture`, use Katie’s walking gait and cadence on the platform. The current 2.05 m/s sits inside the walk-to-jog blend. Let her explain Danny’s spare, then call up the stairs locally before the bodies are visible.

Use Jay’s security body for the four watch members and Danny, with readable personal equipment, insignia, injuries and distinct silhouettes. Preserve Danny’s missing forearm. Reconcile preload and attribution. In `upperOpening`, align the kneel, gaze and reaching hand to Ellis’s upper body in his actual floor pose. Prefer a single posed actor from rest through awakening. Where a handoff is necessary, sample the live pose, heading, root and planted contacts, blend into the matching captured rise and reconcile the motor on exit. Matching spawn coordinates alone leaves a visible jump.

Stage the breaker slam and dying electrical whine across the room, extinguish embedded fixtures and emissive surfaces with the main lights, then hold near-darkness through the first movement. Retain flashlight use and enough emergency spill for the silhouette. Allow the first convulsion to precede the score. Sync finger contraction to small joint clicks, shoulder displacement to a muffled bell pepper or melon crush, rib expansion to a wet internal shift, spinal arch to a cluster of bone snaps and eye opening to a choked inhalation. Keep the sounds close and heavy, with air between them. Give the other officers varied shorter versions.

At the empty safe, cue Danny’s movement behind Jay with a directional scrape, snarl and short scare accent. Katie raises her weapon, falters and says “Danny… No. No, Danny.” Exclude Danny from every companion fire and assist path. Keep her able to help at Muster. Give her a recovery beat after Jay kills him before directing him to the rifles. Check a low-ammo entry so removing her help cannot strand Jay.

### 3. Let the two sides of a conversation agree

These are performance drafts. Preserve the information, speaker, emotional turn and order when recording. Use natural breaths, local positioning, matching subtitles and the cast references in `docs/voice-casting-standard.md`.

- **Conservatory.** Keep both Giles takes. Katie keys up. “August? August, we’re here. Do you copy?” Static cuts her off. Jay asks “Anything?” Katie answers locally, “I can hear him. He can’t hear us.” Episode 3 hears only static. The later station intercom and surface relay are distinct connections.
- **Keepsakes.** Deliver “Careful with the mast. That’s the third one” with a smile. Jay asks when she finds time. Her four-in-the-morning answer turns gently toward sleeplessness. Tease him about his hundred-and-twelve-page book at conversational volume. Give the stair instruction plainly and make it accurate whether the key has been found or remains outstanding. Keep the exchanges optional and close. Mount each backlit plate, lamp and frame from one reference, checking Bunk A, Bunk B, Washroom, K. Heins and the high signs from both directions.
- **Return.** Katie sees Jay’s face. “Jay? What’s wrong?” / “I just saw Priya.” / “Where?” / “Commons. She was sitting by the window.” / “Jay… you told me she died.” / “I watched her die, Katie.” / “Are you sure it was her?” / “She was sitting in our seat.” Preserve the silent booth and the changed return corridor. Retire the leftover first-attack requirement from the window-seat change.
- **Separation.** After both bodies clear the frame, interrupt the quiet with a slam, a jolt and pounding. Jay calls “Katie!” She answers through the steel, “I’m here! Stand back.” The mechanism grinds and fails. “It’s buckled. I’m going back through Muster.” / “I’ll meet you in Operations.” / “You’d better.” Place her muffled voice at the closed door even after actor teardown. Carry unfinished speech across controller changes. Start the memory after the exchange when possible. Never make weapons or movement wait for speech.
- **Reunion.** Release the Muster door on a successful swipe. Footsteps precede Katie entering through the doorway. “Jay!” / “Katie.” / “You all right?” / “…No.” Allow a quiet walk together before the first seat line.

### 4. Resolve Priya once per trigger pull

Use one encounter identity and one target in `upperHunt`. Prepare the existing `priya_arm`, `priya_chest` and `priya_head` from the turned cast definitions before the first possible shot. Share the root and damage record across presentations. Blend through visible physical motion, keeping facing, velocity, clothing, injuries and lost limbs. Attach the transformed hit volumes to the visible anatomy. Preserve reduced-gore settings and the readable stage changes.

| Stage | Performance and attack | Progress |
| --- | --- | --- |
| Recognition | One spatial “I made you a coffee. Before.” with a long tiled-room reflection, distorted music, visible human face and left blade. Jay answers “Priya… I’m so sorry.” | Fire immediately or dodge a hesitation lunge. Damage interrupts speech. A strong hit or head destruction starts rupture. |
| Rupture | The torso opens, ribs spread and posture folds with deeper internal pressure and bone sounds. Aggression increases. | A further damaging attack brings out the skull. If the human head went early, keep the neck wounded through this stage. |
| Emergence | The last human eye clouds if still present. The new skull pushes through beneath her hair with a distinct roar. She closes desperately. | A separate shot must destroy the mutated head. End combat, let Okafor respond and place the reachable card once. |

Aggregate pellet impacts under the firing event. Apply damage to the stage present at firing, commit at most one advancement and discard excess across the boundary. A human head hit accelerates progress without bypassing rupture. Never regenerate a severed blade. Cancel its pending strike and switch to a visibly supported close attack with a warning. Other limb losses and torso damage cannot invoke ordinary instant death. Show final head vulnerability through reactions, aim opportunities and feedback on ineffective hits. Keep all three weapons practical, tune with both stock and carried ammunition, and ensure a reachable recovery option for depleted runs. Raising health alone leaves fatal headshots and multi-pellet skips intact.

### 5. Make power choices audible

Drive panel position, instrument, demand display, lights, route state, prompts and audio from the same motor and power results. A new input plays a transient. A restore reconstructs the sustained state quietly. Make the machinery bed audible before activation. Layer switch travel, pump spin-up, vibration, water falling, drain gulp, gate release and sustained load. Give each left-three and right-two jog a matching sequence of detents, a failed start a refusal, alignment a positive clunk and ignition a rising motor settling into a hum. Preserve the guide, high route and safe exit after reflooding. Remove the decorative ribs crossing the Cable Return opening into the lock.

Keep three reserve units, a fourth with the workshop link, two for Lift 01 and one each for lighting and the running sump. On overload preserve reversible selections and trip the output. Explain the actual excess locally, including the option to cut either load. Suggested first reaction when applicable, “Damn it. The pump’s still drawing power. I can cut the lights… or flood the crossing again.” Suppress redundant prompts during Mina’s call. Show restored capacity in both offices and at the desk. Preserve the final card commitment and the route back for the spare.

### 6. Use the surface the bullet struck

Carry the struck solid’s authored impact material, hit point and face normal through the existing shot result and impact event. Distinguish glass, metal framing, concrete and wood, with safe generic handling elsewhere. Acoustic glass describes sound transmission and can cover a whole wall. A proximity lookup can confuse panes and frames. Split hit regions as needed, keep existing collision and retain the Medbay glass event once. Limit overlapping shotgun effects, recycle marks and release transient audio and particles. Preserve body hits, water responses and existing penetration rules.

### 7. Walk the railway once

Replace the crossing state, fade, teleport and misleading distance plates with a continuous measured route. Size the bays using recorded dialogue and a normal walking pace. Follow and regroup alongside Jay through stops, turns and backtracking. Extend the walkway if needed while preserving the shaft alignment and Episode 5 geography. Use a shared, correctly culled rail view from bridge and landing, with real depth behind the reverse windows. Remove the amber proxy planes and repeated diagonal braces on the opposite platforms. Keep load-bearing vault detail. Seat the blue and yellow floor markings clear of adjacent surfaces and retain emergency readability.

Begin over footsteps alone. Jay says “She saved me a seat.” Katie asks “Priya?” Jay says “I asked her this morning. We were supposed to have lunch.” / “I know.” / “You knew?” / “She made me move.” Let a small laugh catch. “She told me not to be late.” Pause. “I was late.”

Bring in quiet felt piano with pedal noise and low cello at Katie’s recollection. Quote only a few notes of the original theme slowly. Leave out music-box attack, percussion and horror drone. Let an unresolved chord decay into the tunnel, then leave silence before the repair PA. Lowering the old cue alone keeps its bright attack. Keep Laundry’s twisted quotation. A fast player can register the lift call early and move freely while outstanding speech finishes.

### 8. Let everyone hear the answer

Keep the damaged Deck 9 contact, Okafor’s offer to stay and Giles wedging it with the taped multitool. Confirm both are riding on the descent. Use the grille for Giles and Okafor, local voices for Jay and Katie and radio for the actual surface exchange. Hold the doors closed through the ending.

> **Katie** — August? You both in there?  
> **Okafor** — We’re here, Katie. Both of us.  
> **Jay** — Jesus Christ. Good to hear your voice, Doc.  
> **Okafor** — Yours too, Jay.

At Deck 2 a new tone interrupts the relief.

> **Giles** — Hang on. Hang on a second. We’ve got something coming back through the surface relay.  
> **Jay** — Coming back?  
> **Okafor** — The distress calls. We got them out.  
> **Giles** — That’s a vessel identification. TAG Recovery.  
> **Katie** — They’re here?  
> **Giles** — They’re answering us.  
> **Katie** — Jay. You’ve got the channel. Go ahead.  
> **Jay** — TAG Recovery, this is Thalassa Station. We’ve got four survivors down here. We’re requesting immediate evacuation. Do you copy?  
> **Recovery** — Thalassa, this vessel is not fitted for evacuation. Clearance is requested for lower-bay recovery.  
> **Jay** — …What?  
> **Giles** — Lower bay?

Give the refusal space. Fade once after the reactions. Preserve Episode 5’s explanation for later.

Replace the credits interruption with an approximately twenty-second post-roll surface scene. The receiver identifies Thalassa and seven of seven packets. Nick checks his phone, sees the earlier unanswered messages and sends “Josh, I got all seven. I’m sending them to shore.” Hold on **UNDELIVERED**. Cut to black. Use the existing credits scene lifecycle, static and phone sounds. Remove the call playback and its fetches. Six calls reuse Signals audio and Medbay reuses Episode 1. Preserve the original files for their owners.

## Risks / Trade-offs

- A player sprints past an exchange → Carry critical speech across handoffs, track actual completion, shorten incidental chatter and test early calls. Missing audio must have bounded fallback.
- A phase switch briefly exposes a second target or exhausted ammo stalls progress → Commit at shot boundaries, keep one active hurtbox set and test low-resource recovery before locking in balance.
- Lighting or sound hides a critical cue → Check both quality levels, emergency power, reduced effects, subtitles and separate bus settings. Keep readable motion and indicators.
- Extra rigs and longer sightlines cost memory and frame time → Share resources, prepare only reachable encounters, cull by sightline and profile the busiest transitions.

## Migration Plan

Sync the three predecessor changes first. Remove the superseded first-shot and hallway-attack requirements and replace the earlier resolved railway cue. Keep prior change files and history untouched.

Retain existing door, mission, checkpoint and jump IDs. Add compatible state for phase, remaining damage, lost parts and completed exchanges. Restore an in-progress manual save to a stable version of its earned phase. A death restart uses the actual checkpoint. Legacy pre-fight saves begin with recognition. Honour an existing defeat, dropped card, pickup or later section without spawning Priya. Map old rail saves on both sides of the cut to valid positions and one companion. Preserve finished exchanges, the ready landing and power choices. Cancel outstanding handlers on exit.

Ship recordings, manifest updates, scripts and save readers together. For rollback, revert the episode behavior and associated assets together, retain a compatible reader for new progress and map unfinished fights to Laundry entry and unfinished walks to the rail checkpoint. Keep completed objectives, loadout and episode progression intact.
