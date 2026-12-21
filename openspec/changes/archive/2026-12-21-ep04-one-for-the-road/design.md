# Design

## Context

[One for the Road](script.md) uses Episode 3’s two-visit pattern. The current [Episode 4 manifest](../../../src/data/episodes/ep04/episode.json) starts `upper_deck`. [Session destination](../../../src/app/sessionDestination.ts) distinguishes fresh starts, saves and transitions. The coordinator accepts declared additional levels with an optional film. On transition, session creation restores the loadout but starts with empty story flags. Today [surfacePackets.ts](../../../src/cinematic/surfacePackets.ts) draws a receiver and phone on a canvas with no state from the flat.

The campaign, continuity and departure specs each put the episode opening at Car B. Three first-person body requirements also assume visible arms when unarmed. The deltas preserve those behaviours for Jay’s route and ordinary unarmed play while making the evening possible.

## Goals / Non-Goals

**Goals.** The player directs the pace. Short and exploratory routes both explain Nick’s investigation. A save belongs to one evening, including manual branches. Keep only one full playable world resident at a time. Keep Nick’s performance readable at conversational distance.

**Non-goals.** No alternate outbreak, chemistry recipe, open city, police investigation gameplay, new combat or progression rewards. No edits to the Episode 2 warning or Episode 5 badge. No new carryover into Episode 5. All optional activities in the script are implementation scope.

## Decisions

### D1 · Two visits, one episode

Set `josh_evening` as the manifest level with `upper_deck` in additionalLevels and no film between them. Retain the art shot explicitly on the station. Suggested description: “Josh spends his last evening ashore with Nick. On Thalassa, Jay and Katie search the crew deck for a way back to Arrival.” Use Episode 4’s own level folder, session module under `src/app/episodes/ep04/` and world registration in `src/world/episodes/ep04.ts`. Keep apartment code out of shared session wiring. A second location inside the station level would load a city and its cast during combat.

| Entry | Destination |
| --- | --- |
| New Game, Anvil played or skipped | Josh’s trial after the normal opening flow |
| Episode 3 roll Continue or its end save | Josh’s trial directly, same slot, difficulty and inherited loadout |
| Manual load or restart | Saved level and stage, including old station saves |
| Existing station jump or explicit station level | Existing station destination with no prologue |
| Latch after goodbye | Same-episode transition to Car B, then the existing title in Muster |

Resolve existing station-only jumps before choosing a scoped default level. Preserve explicit level selection. Check the evening checkpoint before dispatching the transition, ignore repeated uses, release held input and retain recovery until the station checkpoint commits. Use the existing completion event at Lift 01. The Episode 3 transition supplies the generic infrastructure, so verify the combined working tree before applying.

### D2 · A small place with independent routines

Build the whole evening route as one connected level, with visibility bounded by room doors, stair turns and street frontage. Use shared definitions for the kitchen, study and living room seen again in daylight. Keep day lighting, receiver and actor bindings specific to the credits. The post-roll camera needs only these sightlines. Follow the modular grid, surface dressing and physics guides for the walkable route. Distant traffic, waves, boats and pedestrians have bounded paths. Keep the telescope targets in those sightlines. Make rain, glass, lighting, television and monitor updates respect quality settings and distance.

Drive the evening with durable stages (trial, visitor, dinner, packing, photograph, departure, street, return), independent ticks and one-shot exchanges. Darts and discoveries can temporarily own input. Resume the underlying objective afterwards. Nick has authored destinations, paths and activity priorities. Required speech can resume at the next unheard line. Optional remarks expire when their subject has gone. Reserve the doorway and throwing lane before Nick commits. If blocked he waits or yields. Move dinner props only once, regardless of who did the job. Keep his coat consistent when removing it and dressing to leave.

Use focused controls with current bindings, audible and visible feedback, captions, reduced motion and reduced flashing. Cancel always releases the activity cleanly. Re-entry recovers committed state. Bind the timer, minigames and dialogue to paused game time. The trial is a three-parameter trace display with notes and an assisted solution. Breakwater is a small local desktop game with cave scrolling, discrete run state and a saved leaderboard. No external app or nested browser. Use existing speech and sound ownership for dialogue, stereo, answering machine, TV and score. Duck incidental audio for conversation. Give the clock room to breathe without artificial waits.

### D3 · One act hides Josh’s arms

The current body path passes viewmodel armsShown into armsHidden in [playerBody.ts](../../../src/actors/playerBody.ts) via the session. Introduce an optional, validated first-person arm visibility override on the evening act only. Resolve it together with ordinary viewmodel suppression before the first draw, including restore, focus changes and resume. Use the existing Josh rig, first-person head suppression, eye nod, interaction ray, torso, legs and feet. Check the mesh at steep pitch for skinning remnants. Never attach additional arms, animate Josh reaching or toggle hand visibility on individual prompts. A per-interaction toggle risks a flash between prompts. Retain ordinary debug body comparison outside player presentation.

Drive feedback from the target. A switch depresses, the bag gains a folded item, the case rotates in inspect view, a dart appears only in flight. Exclude the first-person mesh from reflection and capture passes. For the mirror and phone render Josh from the same cast asset with his head and a safe chest-up crop. Keep arms and hands excluded even at unexpected positions, on missed attempts and in reused photographs. Nick’s own arms animate normally. Test extreme aspect ratios and the first and last frame of every mode.

### D4 · Nick’s supplied model

Use both originals read-only from the user’s Downloads folder. Do not ship source archives.

| Input | Observed contents and intended use |
| --- | --- |
| `C:/Users/justi/Downloads/secret_agent_male_character__high_poly_version.glb` | 103,497,380 bytes. Appearance and geometry reference, 23 meshes, 497,758 triangles, one material, three images, no glTF skins or animations. |
| `C:/Users/justi/Downloads/secret-agent-male-character-high-poly-version.zip` | 103,323,733 bytes. Source archive `source/20261217200619_03de42a4.zip` contains a GLB, FBX and another archive. Separate JPEG colour, normal, roughness, metallic and ground AO maps. Use the editable source and matching surface maps, excluding the ground from the character. |

Compare mesh scale, UVs, normals and material response against the supplied GLB. Check source rig suitability, retopologise or reduce with emphasis on face and joints, fit the shared named-character skeleton, weight and validate deformation. Preserve his likeness. Retain one prepared runtime body across the evening and the daylight scene. Avoid loading the high-poly export at runtime. Review walk, turn, sit, throw, bag carry, phone and jacket poses in the cast motion sandbox and in the flat. Register Nick’s look, body, poses and motion under the project’s cast conventions. Follow the motion, voice and audio source guides. Keep Josh’s existing voice and model.

GLB metadata credits [Secret Agent Male Character | High Poly Version](https://sketchfab.com/3d-models/secret-agent-male-character-high-poly-version-cef933b56ef04021bbd323327f121887) by [Sho 80](https://sketchfab.com/sho80), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Record source, artist, licence and actual modifications in body metadata, CREDITS.md and Episode 4 credits. Retain original inputs outside distributable assets.

### D5 · Darts share one board

Calculate scoring from the actual contact in board coordinates. Share ring boundaries and sector orientation between the visible board, trajectory and adjudication. A bounce-out consumes a throw once. Apply timing error only to the normal mode. Direct throw uses the chosen aim point. Nick picks a target with bounded variation before throwing. No adjustment after seeing the outcome. Use a short ballistic path and Nick’s release cue, with the actor lane checked before either side throws. Persist turn, landed positions, totals, tie distances, match phase and record at committed boundaries. Reset an uncommitted flight on restore. Practice has separate state. Mark a win and advance the record atomically before offering rematch.

### D6 · A photograph and a saved evening

The player never supplies a real camera image. Render a limited resolution in-game phone preview only while needed, and take one bounded still on a valid shutter. Preserve the composition including solo versus pair, positions and visible scene choices. Store a compact, validated composition description alongside the still so the same frame can be restaged if encoding or save size limits prevent storing pixels. Check the save budget with all slots populated. Never let a picture prevent an autosave. Reject invalid or oversized data before decoding. Release render targets and object URLs on exit. A curated hands-free portrait covers legacy data.

Use ordinary save flags for visit-local progress and a small optional versioned episode results record for the two house totals, bottle state and photograph. Carry that record explicitly on the same-episode transition and subsequent snapshots. Copy an immutable value to the credits scene maker before gameplay disposal. Never consult a global latest slot. Keep manual and automatic branches independent. A global gallery would mix runs. Isolate malformed optional fields and give missing ones untouched defaults. Clear the record on fresh play and cross-episode continuation. Scratch remains in memory.

### D7 · A second look in daylight

Keep the existing `surface_packets` ID, lazy after-roll staging and completion order. Wait for session disposal before loading a reduced daylight set. Reuse the receipt data and text from [Episode 4](../../../src/data/episodes/ep04/cinematic/surface_packets.json) and match [Josh’s personal phone](../../../src/data/episodes/ep02/cinematic/sub_descent.json). Keep episode-scoped builds independent by checking agreement in data tests. Nick leaves before his 21:48 message. The warning arrives at 06:12 during descent. A blank badge and a personal snapshot can coexist. The sealed case stays unexplained.

Use the [four shots](script.md#undelivered), readable phone framing and feeder cue. If the set cannot load, fall back to the receiver and phone treatment with the same text. Never fetch the seven recordings. Support early skip, failure, cancellation during preparation, normal end and disposal without losing the next-episode choice.

## Risks / Trade-offs

- Repeating a long prologue in consecutive episodes → time a brisk route and a full evening. Let the player leave optional games at will.
- Hands leaking through secondary views → test silhouettes in the mirror, phone and final frame as well as ordinary play.
- Heavy character and apartment resources → prepare one optimised cast asset, cull unused rooms, dispose the evening before Jay and measure repeated transitions.
- Nick can get stuck waiting for a player → use alternate waiting positions, resumable cues and a clear exit path, with no critical dependence on throwing or exploring.
- Source files are local to this machine → during implementation preserve the originals and record the prepared derivative and provenance so runtime use has no Downloads dependency.

## Migration Plan

Add backward-compatible optional fields and visit routing before changing the manifest default. Keep existing level, checkpoint, scene, jump and title IDs. Exercise older saves and both entry paths before enabling the new opening. For rollback restore the station default and prior receiver while keeping the evening loader for saves already written until they can reach Car B. Do not overwrite saves, reset profiles or require a new campaign.
