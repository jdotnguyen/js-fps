# Design

## Context

Only the sandbox calls `buildPlatform` and `buildMess`. The episode places individual props inside a 16 m wide platform room and a mess hall up to 16 m wide. The booth stands away from the wall and the galley has moved to the side. Both changes break the entrance views. The existing radio bake also predates the locked script. See [South Line](../../../docs/ep05-story.md) and the [Kessler visual standard](../../../docs/kessler-visual-standard.md).

## Goals / Non-Goals

Keep one uninterrupted narrative from the medical decision to Tokyo, provide reviewable acts and make the approved clues readable at eye height. The concept gallery and Episode 6 are separate work.

## Decisions

1. Own the level in ep05. Use room files for layout and placement, shared models for repeated fixtures and set pieces for moving events. Keep prior episodes intact.
2. Track progression through ordered actions. Optional conversations and recordings cannot block critical objectives. Keep the five light steps, the animal outcome, the cradle and the berth distinct so restoration cannot skip a decision.
3. Restore the two playable rooms before further story staging. Keep the original sandbox views as the visual baseline. Review in the episode at normal gameplay settings before extending the same standard across Kessler.
4. Use the development route until the cold open, performance, squad motion, save restoration, credits and cold start have been checked together. Maintain the published menu state meanwhile.

## Fitting the studies to the route

Use the existing [platform](../../../src/world/kit/kessler/platform.ts) and [mess hall](../../../src/world/kit/kessler/mess.ts) builders as the source for shared shell details, fixture positions and furniture arrangements. Keep the episode's `layout` and `doors.json` responsible for the 4 m grid, floor, room boundaries and working door sockets. Adapt the builders into kit parts where the level generates a surface or opening. Draw each surface, light housing and door once. Keep any space behind inset walls out of navigation and collision-free walking areas. Use the level's collision and squad navigation in play.

| Room | Study dimensions and sightlines | Playable connection |
| --- | --- | --- |
| K01 | 10 m across including the track, 20 m long. The platform occupies 6 m between the track edge and waiting wall. Keep the curved ribs, service runs, worn yellow edge, bolted plates and portholes. | Align Car B's open doorway with the sign, bench and luggage opposite. Keep the booth against that wall farther down, with the register within reach. Protect the track edge outside the doorway. Preserve the SL07 arrival and working pressure door to K02. |
| K05 | 8 m across and 12 m deep. Frame the cake on the near left and angled TV cart on the right. The banner spans the aisle to the serving hatch. Keep the two-tone walls, tiled floor, portholes and tipped chair. | Enter from K04. The existing central K06 door conflicts with the galley. Prefer a short side passage near the far end to a grid-aligned pressure door. Check the turn with the squad before settling the door position. |

Translate the studies' cool tubes, amber cages, sign light, galley spill and contact shadows into the game's room lighting and batching. Use room visibility to limit active geometry and lights. Preserve the player's field of view, exposure settings and controls. A matching camera angle alone cannot establish walkable scale.

## Browser review

Use the [study views](../../../docs/kessler-visual-standard.md#walk-through-the-two-studies) in `/sandbox/kessler.html` and `/sandbox/kessler.html?mess`. Keep the original local captures `previews/kessler-1.png` and `previews/kessler-mess-1.png` for comparison where available. The [six concept images](../../../docs/ep05-story.md#concept-art) guide materials, light and composition.

On a private playtest build use `/?level=south_line&debug&slot=scratch&nosplash&jump=K01` and change the jump to `K05`. Compare at Jay's 1.62 m eye height, flashlight off, from both directions. Pair each study's entrance and detail views with gameplay captures. Include Car B, the register, cake, cart and galley. Check each door with and without post-processing and walk through from the previous room with the squad. Record any necessary clearance changes and show that the key views survive them.

For each remaining room, review its entrance, return view and main interaction in play. Use the descent, gallery, passage and plant concepts where applicable. In rooms without individual art, carry the construction scale, wear around fittings and light from visible fixtures into the room's own function. Use the crew spaces for human scale and the plant's galleries and booth to show the size of B-47.

## Risks / Trade-offs

A large station can overwhelm the shared test PC. Load and dispose scoped assets, run one private browser at a time and inspect the cost of the dense plant. Test both encounter outcomes. Verify all repeated audio against the approved sources before shipping.
