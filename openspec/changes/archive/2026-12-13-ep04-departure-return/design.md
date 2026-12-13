# Design

## Context

See proposal.md and `upper-deck-departure`. The current `upper_deck` starts in U01 at [52, 0, 29]. Its south wall has a decorative door. The north route leads through U02 to U03. The transit-wing spec reserves the actual R15a door as a dead end in Episode 1. The research-wing reunion establishes the journey back. The pending `upper-deck-opening` capability begins on foot from U01.

## Goals / Non-Goals

**Goals**

Preserve the actual orientation and scale, make R1 and R2 readable from Jay's eyes, and let the player walk continuously into U01 with the same Katie.

**Non-Goals**

No edits to previous episodes, shared transit or registry code, adjacent room files, dialogue, cold open, cast, objectives or later encounters. The opening owner handles integration and the U01 owner clears the south wall.

## Decisions

### D1. Episode-owned bay and real seam

Author `src/data/episodes/ep04/levels/upper_deck/rooms/UR15a.json` with the 12 × 16 m, 5 m-high R15a footprint at x cells 11–13, z cells 8–11. Use transit finishes, a sealed return tunnel to the south and a closed maintenance frontage to the west. Connect only to U01 via `D_UR15a_U01`, a secured `pressure_slide` at [13, 0, 7], rot 180, on the north edge of the bay. The two-room door definition cuts the shell opening. The U01 owner must remove the south `upper_faux_door` and maintain clearance inside the doorway. Sharing the source level would change Episode 1's locked ending.

### D2. Docking and sightlines

Export `UPPER_DEPARTURE_PIECES` from `src/world/kit/upperDeparture.ts` for registration by the Episode 4 integrator. Compose the shared transit shell, rail bed, boarding steps, catwalk and railings with Episode 4 trim. Keep episode-only dependencies out of this kit. Use a stationary 9 × 3 × 2.9 m coach centred at [48, 0, 38], rot 180, right door facing west. Play the stop and door release with the existing train event and practical lighting. Moving the whole car here would require shifting both occupants and the collision surface for a moment at the end of a journey.

- R1, `docs/concepts/ep04/upper-deck/R1.png`. Face west inside the coach. Frame the Platform A sign, ochre stripe, clock and departures board with ivory, brass, pendant light and dark seating. Two 0.24 m risers descend from the raised cabin to the platform. Preserve Katie's actual Heins model and right arm.
- R2, `docs/concepts/ep04/upper-deck/R2.png`. Turn north then east over the grated crossing at z ≈ 31, guarded along its south edge. Frame the ocean windows, teal pressure leaves and ochre arrow beside the Level 3 reader. Keep the coach on the right with a bronze B, cream and teal livery and amber light visible through its side glazing. Keep the real north-facing rear bulkhead and west opening even where the concept suggests a front windshield.

### D3. Integration contract

`src/app/upperDeparture.ts` exports `wireUpperDeparture(o: UpperSession): { update(dt: number): boolean, dispose(): void }`. The opening owner calls it for the regular start in UR15a with `!o.game.flags.ud_departed`. That owner spawns one `heins` at `anchor:ud_departure_katie`, retains lifetime ownership, and withholds stair movement and Muster updates while the controller returns false. The departure controller uses `o.npcs.actor('heins', false)` and tolerates delayed availability. No spawn, despawn or section advance here.

On installation secure the slide and initialise the dedicated `ud_car_b` boarding leaf via `transit:train_door`. Release the leaf automatically, then lead Katie through clear authored marks to the reader, keeping her off the centre line. Wait for actual arrival before authorizing the slide via `level.setDoor`. Hold the path open while Jay explores. Katie can use the reader without granting Jay inventory or affecting the full-access card objective. Keep motion driven by updates, with retries for interrupted movement and no delayed callback able to reopen a door after disposal.

Only when Jay reaches U01, set `f.ud_departed = true` and return true. Subsequent updates remain complete without further action. The opening owner disposes the controller and continues the existing U01 logic with the same actor. Disposal is idempotent and releases transient reader poses and any listeners without closing on the player.

### D4. Starts, saves and jumps

Use `level.json` to add UR15a, move `playerStart` into Car B, and add scripted `cp_ud_departure` there. Keep `cp_ud_start` in U01 for existing saves. The opening integrator issues `cp_ud_departure` on fresh boarding and `cp_ud_start` after crossing, with the new flag already set. A restore of the boarding checkpoint reconstructs the short release and route. Retaining a separate U01 checkpoint avoids moving old saves into the coach.

The integration owner maps regular `ud_start` (including the equivalent debug jump) to the new player start and uses the saved room and flags on restore. All later jumps including `ud_security`, review entries, old saves already beyond UR15a and completed departures bypass the controller. If integration offers a direct U01 jump it uses `cp_ud_start` and bypasses departure. No new jump alias required here.

## Risks / Trade-offs

- A stale U01 prop or a handrail can block the route even with an open door. Verify clearance and nav connectivity on the assembled level, then walk both directions in the private playtest.
- The shell starts open on reset. Initialise the dedicated leaf before the first playable frame, synchronize movement with clear collision and verify restart during docking.
- Props and light slots differ between scoped builds. Use registered shared pieces and local batched trim, check the scoped registry, and review both approved compositions in the coordinated browser pass.
