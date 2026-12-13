# Episode 02 containment interiors

## Ownership and joins

Room changes stay in `research_wing/rooms/{W5a,W5b,W5c,W10,W11}.json`. The hub registered `src/world/kit/ep02/containment-art/campaign.ts` in the Episode 02 world. No other registration is needed.

| Boundary | Kept in place | Treatment |
| --- | --- | --- |
| W2 → W5a, W5b | (82,56), (90,60) | The A-09 and B-47 chambers use the real lamps, pacers, door events and state flags. Both retain their empty floor and the central spine still owns both screen pairs. |
| W2 → W5c | (90,52) | Both desks flank the original console. The TAG case, directive and two records retain their IDs and positions. |
| W5c ↔ W5b | (92,54), (96,54) | The existing sealed glass kit takes its rounded frame variant. The reverse face carries the B-47 stencil above both panes. Cracks remain event driven. |
| W5c → W10 | (92,50) | The scripted player-only blocker and both guards' crossing remain. |
| W10 → W5b | (100,54) | The hatch number sits above the moving door. The seal remains on its jamb. Jay's three blood layers are unchanged. |
| W10 → W11, W12 | (102,48), (90,48) | Separate preparation and pass-controlled tunnel doors. No access condition or scenery event changed. |

All five references exist in `docs/concepts/ep02/next/`. The vault checkpoint painting in the public gallery supplies the common steel, green enamel and bronze service palette. No painting is used as a room texture. No new asset dependencies, voice, score, checkpoint, shared door or save changes.

## Review method

`previews/ep02-overhaul/containment-art/review.cjs` runs against the private scratch URL printed by `npm.cmd run playtest:serve -- ep02`. It expects PLAYWRIGHT_CORE and PLAYWRIGHT_CHROMIUM when the packages are installed outside the repo. Run under the episode capture lock. The script opens one headless context at a time with the pointer-lock stub. It moves the live player to each inspection position, hides HTML overlays and records the camera, focus target and median of 25 frame samples. These short samples help spot outliers. They do not certify the minimum frame rate.

The pre-transfer hub capture of `jay_vaults` shows the spine side of the jammed door. No comparable interior baseline was available. The five references and the gameplay views are the basis for comparison.

## Integration notes

- The initial full typecheck found three diagnostics in `rail-art`. The rail owner fixed all three and recorded a successful full project check after the last containment edit in [the rail handoff](../ep02-rail-art/handoff.md) and `previews/ep02-overhaul/rail-art/types.log`. I cancelled my duplicate queued check. The first private build warned about R16a light slots 19 and 20. The final build did not.
- The `wallClearance.test.ts` exemptions for W10 and W11 are obsolete. W10's board is clear of its wall and W11's feeding roster is now on the station's own atlas. The shared test stays with the hub.
- `npm.cmd test -- ep02 src/world/wingVaults.test.ts src/world/wingBreach.test.ts src/world/wingJayPass.test.ts src/world/researchWing.test.ts` passed 60 tests. `npm.cmd test -- ep02 src/world/kit/ep02/containment-art/campaign.test.ts` passed 3 additional checks on document supports, door bores and guard clearance.
- Claude Opus 5.5 High authored the W11 station in `coldFeed.ts`. Its generated mesh spans 4.76 m, is 3.15 m high and projects 0.799 m. The visible scale, roster, note and sign use a shared canvas. The two upright freezer audio sources and the low fog volume remain.

## Final capture review

18 views under `previews/ep02-overhaul/containment-art/lit/`, with two contact sheets in the parent directory. The final run used High at 1280 × 720, 80° FOV, the game’s standing eye height of 1.70 m, and tutorials off in the isolated context. The actual standing eye in this build differs from the 1.62 m reference. The first pass caught excess glare, an opaque fog layer and a zero-intensity flashlight while the tutorial held play. After tuning, Jay's light measured 70 and the prompts focused in live play.

| Jump | Evidence | Result |
| --- | --- | --- |
| wing_vaults | W5a-inside, W5c, W5c-desk, W5b-lit | The live stalker crosses the brass lamp's pool. Its closed-door approach stays extremely dark. The Juggernaut's shoulders show above the station. The height of the working screen, the split pane and glass reflections limit the view. |
| wing_vaults | W10, W11, W11-entrance, W11-station | Locker, wet deck, scale, sink, roster, cooler and fog read from the approach. The scale dial catches a bright reflection. |
| jay_vaults | W5b, W5b-hatch, W5c-return | Torch lights the large B-47 stencil above the broken pane. The hatch is forced open. |
| jay_vaults | directive, record, signin | Both actual interaction focus and the ray pick gave wing_hale_directive at 1.57 m, wing_vault_b_record at 0.95 m and wing_vault_signin at 1.05 m. |
| jay_keeper | W10-return, W10-seal | The seal is now attached to a fixed clasp in W10 so the keeper-side lights illuminate it. The locker, cart, blood and open route remain visible. |

The final run had no logged page, network or missing-slot errors. Browsers and servers were closed. The two suites of images show the real room geometry and live campaign states. The harness repositioned the player inside each jump. It did not walk through a full campaign, repeat the shared hub's wall test, certify a frame-rate floor, or capture checker and no-post variants.

The first W5a frame contains very little beyond the floor arc. Use W5a-inside to inspect the moving creature and lamp. The darker recesses in W10 and the vaults still lose surface detail relative to the painted references. The door sequence, cast and player view take priority over reproducing the paintings' exact staging.

Most 25-frame medians were 16.7 ms. The W5c approach measured 33.3 ms and the directive close-up 100.1 ms. The latter submitted 6,267 calls and about 10.35 million triangles across passes, with 1,351 visible room calls. The other two paper views had similar counts but measured 16.7 ms. The room still sees the busy spine, so this merits a longer profile at integration. No change to cross-room visibility was made. The hub shifted the W5c wall plate to X 97.59 for clearance before this last capture.
