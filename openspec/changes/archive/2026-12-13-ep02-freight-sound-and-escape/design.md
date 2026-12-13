# Design

## Context

See [the proposal](proposal.md) for scope. The room has already had an art pass. Preserve the warm working warehouse, moving fan shadows, suspended amber load, recognizable stock, booth sightline and cooler exit. The spatial references below use the campaign hall, rotated relative to its original plan.

The recorded keyboard route in `scripts/playtest-ep02.mjs` retraces Lane 2 and sprints from the stairs. In the local campaign trace the open checkpoint and escape were about 11 seconds apart. This is an experienced route, not first-player timing. Two earlier runs in the research-wing overhaul handoff produced different rack hits. The existing contact rule is valuable. The stair script’s immunity and forced second knock make the player’s timing less meaningful.

The current Freight spec describes flashlight navigation and two collapses. This change replaces both requirements. Josh remains unarmed without a flashlight, consistent with Research Wing. The pending `ep02-research-wing-overhaul` delta also mentions a flashlight. Reconcile that language at integration if the older work lands later. Keep the entry checkpoint fix from `ep02-menu-to-credits`. The current Freight purpose summary will need the same corrections when syncing the approved deltas.

## Goals / Non-Goals

- Make the first crossing frightening even though it is safe. The second crossing should reward interpreting sounds and choosing when to move. Aim for roughly four to six minutes on a curious first visit. Measure that with an unfamiliar player where available. Never pad the route, delay controls to hit a target or treat a scripted run as pacing evidence.
- Preserve free exploration, both interaction settings, reduced motion, captions, local sound placement, panel order, the episode handoff and existing save identifiers.
- Keep the changes local to Freight except for an opt-in reverb preset and minimal shared plumbing. Avoid global creature retuning, a noise meter, mandatory lure tutorial, extra enemy, rescue branch or a new puzzle.

## Decisions

### D1. Stage recognition, then let the room tell the rest

Use the existing room entry and grille triggers, encounter director and `freightAnkleDrag` beats. On entry, an isolated object falls deep among the racks. Josh calls “Neil?” quietly. Leave the player free indefinitely. Cancel remaining arrival cues if dispatch is used early. Separate the recognition at the grille from the first call with a different reading, e.g. “Neil!” after a startled intake of breath. Neil looks toward him and manages “Josh… please…” before the gasp.

The denial clip is about 6.6 s. The existing crash at 2.6 s plus Neil’s 0.6 s cue competes with it. Gate the crash on the actual line ending plus a short quiet beat, with a bounded fallback for skipped, missing or interrupted playback. Keep the marker, camera turn from the player’s position and floor shadow. Retain the unseen final drag and existing surface-bound blood. No further visible injury is needed.

Return control at blackout. Sequence relay, transformer, winding-down machinery and fan, then the moving drag, hopper scrape and final chute sound. Give that sound air before the PA chime. Trim overlap between repeated 3.4 s drag samples. Avoid extending blind walking just because the PA moved. Let the existing swinging practical catch the route as soon as the announcement clears, and keep the booth landmark barely visible. Transition to the restore objective with the readable route, including immediate stable dark reloads. Keep radio static sparse, anchored at Neil’s discarded radio in the blood. Use a non-interactive prop outside movement and spill volumes. A single overhead shift and Josh steadying himself carry the crossing. No live monster or false lure responses here.

### D2. Give the glass one shared clock

Start the four-second hold when the shutters are fully up. Keep one face hit, Josh’s reduced-motion-aware startle and stifled “Jesus—”, then his held breath. The existing random-offset eight-second purr is useful for patrol. Fade it down during this authored performance. Use a deterministic, close, original creature take with a resonant throat and audible air. Avoid a wet dripping loop. Synchronize from the reveal clock even when sound is muted or unavailable.

| Approximate hold time | Performance |
| --- | --- |
| 0–0.3 s | Shutter stop, startle settles, no second sting |
| 0.3–1.2 s | Slow nasal intake, chest and shoulders rise |
| 1.2–2.0 s | Low chest and throat vibration underneath the air |
| 2.0–2.7 s | Two short sniffs with nostril motion and head tilt |
| 2.7–3.7 s | Heavy exhale, shoulders sink, faint condensation blooms locally on the pane |
| 3.7–4.0 s | Listening silence |
| After hold | Distant gearbox catches, head snaps toward it, directional roar, vault, concrete landing and short skid |

Use available rig controls and subtle localized deformation where detail is missing. Keep the pane clear of the snout and claws. The breath follows the head, with much less reflected sound than the landing. Suppress random machinery during the hold. Stagger the motor and answering roar, currently triggered together. Preserve look control and return movement as the creature drops away. Allow “…It didn’t see me.” to stand alone with the crouch hint. Retire the second-console VO and its obsolete references.

The reveal frees Josh about 1.1 s after the hoist starts, while the sweep takes 3.8 s. Today the sequence sets `freight_hoist_parked` at freedom. Move flag, objective transition and ready feedback to actual parking. Leave the busy indication and early interlock available during motion. Old saves with the parked flag restore parked. A load during an unfinished sweep must settle coherently without stranding the objective or replaying the scare.

### D3. The open gate is the loudest destination

Keep one Stalker with a real position and a remembered dispatch search destination in `freightHunter.ts`. Use the opening grille as its first target, a physical charge via rack A where reachable, and a search around dispatch even on a miss. Keep the rack on its hinges until contact. Retain the existing spill and push-out with physical interaction, clear routes with either setting and a readable impact from the booth. Leave rack B standing. A later approach to the stairs must not teleport the creature away from a successful lure.

| Situation | Response the player can hear and use |
| --- | --- |
| Patrol | Measured steps, low irregular breathing, shelf vibration close by |
| Suspicion | Steps stop, brief sniff |
| Listening | Nearly silent, head and body remain subtly alive |
| Localization | Sharp intake, shoulders gather, head turns toward the source |
| Charge | Accelerating heavy steps, occasional committed shriek or roar |
| Search | Uneven steps, sniffs and an occasional frustrated movement |
| Withdrawal | Long exhale, receding steps and a return to searching near dispatch |

On first descent, chain tension, snap and lamp crash give an example of the rule. Use a short lunge if reachable, otherwise a genuine approach from the creature’s current position. Leave the fallen lamp glowing. Remove the forced second knock and avoid burying the listening pause under a stinger. Keep “It went for the noise” only after an observed response, clear of the listening beat. A skipped response gets no misleading commentary.

Replace blanket stair immunity with protection limited to the safe upper position and the compulsory part of staging. Release hearing and contact as soon as Josh can enter danger. Respect the rail and existing obstruction checks. If a step or throw occurs during an uninterruptible movement, retain the strongest recent actionable sound and reconsider it on recovery. A thrown object or hopper takes priority over incidental footsteps and the scripted lamp. An existing lure survives the stair trigger. Expire old sounds, deduplicate bounce impacts and clear pending sounds on escape or reset. Keep the hunt independent of audio volume and playback success.

A canister from the mezzanine, a spool, or the rearming reject switch from cover should each produce an audible turn and at least two receding steps before the walk-out opportunity closes. Make the switch and distant hopper identifiable as the same system. Let players witness the warning lamp across the hall and recognize where Neil disappeared. Retain a patient crouched route as the search moves away. Tune pursuit geometry and hearing against the old sprint route. Avoid an invisible barrier, a required distraction flag, random catches or a hunter permanently parked in the opening. Test hurried and delayed descents with the same rules.

Leave a full turn between the cabin jamb and the top rail. Match the collision height to the sloping handrail so a throw that clears the tube can reach the floor. On hearing a sound the hunter turns its head from its usual prowl stance. It ducks just enough for the low deck and approaches short sounds on its feet.

Keep the lamp search brief and send the hunter back toward dispatch at a brisk walk. The gap at the stairs should give Josh a choice of when to move. Two recent running steps can suggest a short intercept along clear floor. A corner breaks that prediction, and going silent leaves the hunter committed to its last estimate. A head-on collision during an active pursuit must register even if the two runners would pass each other in a single stride.

### D4. Give machinery mass and reserve silence for decisions

The room asks for `large_hall`, which resolves to the 1.6 s corridor. Several Episode 03 rooms request that same unknown name. Add `freight_hall` in `src/audio/reverb.ts` and opt only this room in. Start from the existing 3.2 s metal hall, audition a darker decay, spaced early reflections and a low-mid resonance. Keep direct sound precise. Check convolution memory and crossfade cost. Preserve existing fallback and settings.

At the source, the grille raise measured about −22.4 integrated LUFS with very little low end, the idle purr −26.6 and one distraction roar −6.7. These isolated measurements inform auditions only. Machinery also uses a 1.2 m reference distance against the creature’s 4.5 m. Set ranges per event from actual listener positions. Bring out the remote hoist and grille without overwhelming someone standing beside them. Keep the attack, a low body and recognizable midrange on small speakers. Preserve clean steps, existing catch roar, the distinction from the heavier Juggernaut and current step quality bounds.

Keep one chosen take for a direct hit and its wall reflections. Today separate play calls can select different variants. Preserve the nearest real wall positions. Use reflections selectively for large impacts and calls. Keep steps and intimate breathing free of slapback. Avoid simultaneous bass stingers, duplicate physics contacts or limiter pumping. Choose the authored impact as the main sound and let secondary cargo settle around it. Use a quiet essential-power ambience after the reveal so full plant activity cannot restart at the lever. Keep existing bus controls, spatialization, story ducking and station-wide shutdown routing.

#### Production shortlist

Plan roughly 20–25 new effects including variants, guided by listening. These are audition priorities, never a quota. Commission original dry ElevenLabs SFX through the repository creature and ambience manifests for the gaps. Use the established cast workflow for human voices. Keep generation records, selected takes, cleanup and attributions traceable.

| Family | Takes to audition and what must read |
| --- | --- |
| Stalker | Glass performance, investigative sniffs, restrained listening breaths, pre-charge intake, retreat exhale, body landing and short skid. Audition the existing sniff first |
| Dispatch | Geared lift and chain, separate descending steel, locking bolts, dedicated reinforced-bar impact with flex and ringing. Replace the slowed raising sound and reused cage/rack collision |
| Hoist and load | Motor torque and gearbox, cable strain, container resonance and terminal clamp. Preserve the existing lurch if it works in the new mix |
| Racks and building | Steel buckling, weight landing, loose cargo settling, pressure groans, shelf vibration and distant single drop |
| Stair and chute | Chain strain and break, heavy housing impact, pneumatic release and hollow steel bin slam. Retain useful bright detail from current takes |
| Josh and Neil | Locked Gemini actors for calls, plea, panic, restrained breath and recovery. Match existing lines and subtitles. Keep the surviving Batch 47 reading |

Use the existing audio sample plan and episode-scoped loading. Avoid paying to regenerate functioning shared effects. Keep any new Freight-specific variation out of other appearances of the Stalker.

### D5. End on a physical consequence

The closing motor, bolts and the creature’s body hitting the closed gate are separate beats. Use the actual gate travel and contact, keeping the existing unseen approach safeguards and retreat. Move nearby light fittings and loose stock, let dust fall and carry a small vibration to the vestibule. Keep camera response restrained and honor reduced motion. Retire the clearance toast. Keep the camera free so looking back remains a reward.

Let Josh exhale with a slight tremor before checking Batch 47. Use his breathing and existing voiced concern without adding an inventory action. On a fast crossing keep the Service lock, checkpoint and objective immediate. Let the alarm rise around the end of recovery and keep speech clear of Heins. Bound any delay and cancel pending Freight cues on load or departure. Preserve isolated jumps, connected story flags and Jay’s return lock.

### D6. Verify the sound at the listener

Browser checks use `freight_entry` through blackout, `freight_dark` for navigation, `freight_booth` through release, `freight_open` for pursuit, `freight_cover` for the chute and gate, and `josh_trails` for the connected route.

Capture matched before/after game output at default sliders with no normalization, recording build, route, listener position and time. Compare the glass, gate from the booth and close up, hoist, lamp, behind-rack steps, lure from cover and final slam. Record isolated source duration, loudness, true peak and low-band energy for suspect cues. Inspect short-window levels, spectrum, timing against visible contact, masking, flat peaks and recovery in the game mix. Treat short transients separately from integrated loudness. Keep the same capture settings and listen on headphones and small speakers or a bandwidth-limited preview. Report any listening conditions not actually checked.

For each beat record what the listener identified, direction, clarity of the following quieter cue and changes made after listening. Play the hunt audio without video to check whether a listener can tell approach, stopping, investigation and retreat apart. Confirm in play that the signs and motion still communicate those actions with sound muted. Keep evidence and a short comparison log with the playtest results. File measurements alone cannot sign off the mix.

## Risks / Trade-offs

- Longer scenes can slow repeat runs. Keep checkpoint boundaries, skip expired reactions, and avoid locking movement for dialogue.
- Quiet stalking can feel arbitrary. Maintain sightlines, physical cover, clear audible reactions and a recoverable repeat lure. Keep near-miss feedback distinct from a catch.
- A new reverb or stacked bass can hide direction. Compare dry and wet signal with the same listener path and reduce competing layers before raising gain.
- Desynchronization across pauses or loads can repeat cues. Own timers, handles, temporary effects and pending stimuli per encounter. Stop them on reset and disposal. Protect unchanged episodes with focused checks.

## Migration Plan

Land the room preset and registered assets alongside their consumers, then the two crossings, hunt, handoff and revised driver. Preserve checkpoint IDs, normalize existing saved states on load and never require profile migration. Rebuild the private copy after each pass. For rollback restore the previous encounter data, presentation, assets and route together, keeping existing saves readable. Keep main specs and other pending changes untouched until normal sync.
