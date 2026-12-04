# Design

## Context

See [proposal.md](./proposal.md) for why, and `specs/` for the behaviour. What the code does today, and the limits it sets:

- **`W4` (Research Offices)**, cells `23..25, 17..18` (x 90..102, z 66..74), palette `dock`, 3.6 m high. Steel racks
  line the north wall (x 92.1..101.7) and one stands on the east wall at z 70; the "VAULT TELEMETRY · CLEARED STAFF ONLY"
  notice is on the east wall at z 72.55; a storage shelf sits at (92, 73.4); a desk and chair at (100.3, 73.35); the desk
  pod is at (96.5, 70..70.8). The breach's aftermath (bodies, tipped chairs, about 400 blood marks) is gated props with
  `shownWhen: "wing_office_dead"` and `swapUnseen: true`, so it is laid down while Josh is in the lab.
- **`D_W2_W4`** is a `glass_slide` door at cell `22,0,17`, rot 270. Josh's act keeps it locked after the breach
  (`wing_breach`, `wing_breach_restore`); `wing:jay_state` sets it `closed` (unlocked) for Jay.
- **`glass_blood`** is a static plane shown by the `glass:blood {id, level}` event; `w4_glass` is raised to level 3 by
  the breach and again by `wing_breach_restore`. Its art is `bloodGlassMaterial(seed, level)` in `src/world/kit/slice.ts`.
- **Doors** are built by `buildDoor` (`src/world/kit/doors.ts`); the two glass leaves are separate groups that
  `setOpen` slides into the wall. A door's `params` already carry `porthole`, `window` and `split`.
- **`bookshelf`** (`slice.ts`) builds only upright, with a full-height solid.
- **`document`** (`src/world/kit/documents.ts`) has looks `clipboard`, `sheet`, `papers`, `badge`, `vial`, `screen`.
  The Hale directive is read off a `console_bank`'s screen with a `screen` look over it (`W5c`), the pattern this change
  reuses.
- **Objectives**: `startOn`/`completeOn` match an event's payload but cannot require a flag, and `W4`/`W2` are entered in
  both acts, so the act gate must come from a sequence.
- **Session** (`src/app/session.ts`): `WING_STORY_FLAGS` is the ordered list story jumps clear and `upTo()` sets;
  `WING_OBJECTIVES` and `WING_DOCUMENTS` are cleared by every jump; `STORY_JUMPS` lists each jump's flags and objectives.

## Goals / Non-Goals

**Goals:**
- Every new state in `W4` is a flag-gated prop or door param, so loading a save needs no new restore steps.
- The archive search adds lore without touching the required path or the dock beat.
- TAG's documents stay in passive voice (writing rule 4) and none explains the bloom (writing rule 5).

**Non-Goals:**
- No new debug jump: `jay_vaults` lands in the spine a few metres from the offices.
- No Josh-act change beyond the standing bookshelf and the console.
- No physics on the shelf (it does not fall on screen) and no new sound.
- No change to Episode 1's `slice01`.

## Decisions

### D1. The door's blood rides on its leaves, gated by a flag

`D_W2_W4` gets `"params": { "blood": "wing_office_dead", "bloodSeed": 11, "swapUnseen": true }`. `buildDoor` takes the
option, adds one blood plane to each glass leaf (just proud of the pane, both faces, `bloodGlassMaterial(seed, 3)` cropped
to the leaf, a different offset per leaf so they do not mirror), hidden at build. `Level.buildDoor` registers the planes
with the same gate as a `shownWhen` prop (`wantShown`, honouring `swapUnseen` against the door's two rooms), so a load
restores it with nothing else to do.

Spatter on the frame and threshold is ordinary `blood_decal` props (a floor patch on each side of the threshold, a wall
patch on each jamb face) with the same `shownWhen` and `swapUnseen`, in `W2.json` (spine side) and `W4.json` (office side).

*Alternatives:* a `glass_blood` prop in the doorway (stays in the air when the door opens); reusing `glass:blood` events
(needs a restore step in two sequences and a door listening to the bus, which doors do not do today).

*Amended 2026-12-04, after playtest:* `D_W2_W4` ships without the `blood` param. Spec research-wing keeps the offices'
window and door glass clean (commit 52f46d0), so the breach's blood at this door is spatter on the jambs and the wall
beside them and pools at the threshold, kept outside the 2 m opening: a wall decal centred on the doorway hung in the air
once the leaves slid away. The leaf blood stays in the kit (level-kit "A glass door can carry blood") for a door that
wants it. The three folders were moved together onto clear floor in front of the spill (the spilled books hid them), the
objective's marker points at them, and they glow orange (hud-wayfinding "Several objects can glow for one objective"); the
uplink console moved east to stand clear of the panel wall's pilaster at x 100.

### D2. One shelf placed twice, standing and fallen

`bookshelf` gains `fallen: true`: the same shelf (same width, height, shelf count and book rng, given by an explicit
`seed` param so both placements match) rotated -90° about its front-bottom edge so it lies on its back reaching out
from the wall, a third of its books left in it, the rest laid flat and askew on the floor within a metre of it. Its
solid is one box the lying footprint and 0.4 m high.

In `W4`: width 1.2, height 2.0, against the south wall at about (94.0, 73.55), rot 0, between the storage shelf (ends
x 92.8) and the pod. Upright: `hiddenWhen: "wing_office_dead"`. Fallen: same spot, `shownWhen: "wing_office_dead"`,
`swapUnseen: true`; lying it reaches about z 71.4, clear of the pod (z 70.8 + chair), Hartley's body (98.6, 72.5) and
the door (x 90, z 67..69). A `papers` spread with no `doc` and a few unreadable `sheet`s widen the spill.

*Alternative:* a separate `bookshelf_fallen` kit. Rejected: two kits drifting apart in look and size.

### D3. The `folder` look

A buff card cover (about 0.24 × 0.31 m) lying open, a red band across the front cover's top third, a white label patch,
and two or three printed A4 sheets fanned out of it using `inkLines`; prompt box like `papers`. It needs no params; the
props' own `rot` varies the three. New materials go in the module's cache like the others.

### D4. The four pages (wording Proposed, for the user to change)

Station years are "YR n", with Thalassa now in its fourth year (Okafor's four years); the current date is 14 MAR (Josh's
badge), so Lab B's culture work began 4 MAR (Day -10) and the coolant breach was 10 MAR (Day -4). The analyst's
initial is **O.** (Dr. Owen Petrakis), not the proposal's "E.".

`wing_vault_transfers`, `kind: form`, "SPECIMEN CUSTODY · INTER-SITE LEDGER":
```
TAG Industries · Office of the Director, Thalassa
Specimen custody between sites. Not for general file.

SITE           · STATUS · RECOVERED        · CUSTODY
KESSLER DEEP   · CLOSED · 0 live           · tissue archive
                                             retained
ANVIL          · CLOSED · 1 live, blind,   · Thalassa
                          acoustic          · Vault A, YR 2
MERIDIAN       · CLOSED · 1 live, 5.1 m,   · Thalassa
                          desig. "B-47"     · Vault B, YR 3

Site closures are not to be discussed with transferred
staff. Feeding schedules are to be kept as received.
```

`wing_core_segregation`, `kind: memo`, "MEMORANDUM · SAMPLE C-04 SEGREGATION":
```
TO:    Lab B · Dr L. Voss; Vault Security
RE:    Trench Survey Core C-04
DATE:  25 FEB

Core C-04 was recovered at 14.8 °C above ambient.
The dive team was not recovered.

C-04 is to be routed to Lab B for culture. It is to be
kept segregated from Vaults A and B at all times.

Telemetry note, 10 MAR · O. PETRAKIS
Both specimens stopped feeding at 05:40. Both were found
standing against the north bulkheads, facing Lab B.
Coolant loop alarm, Lab B service wall, 05:38.
Referred to the Office of the Director.
```

`wing_b47_acquisition`, `kind: memo`, "EXTERNAL ACQUISITION · PROJECT B-47":
```
SUBJECT:   Dr J. Burrill · hydrothermal catalysis
STATUS:    Acquired

Submissions by the subject to the Halvard Foundation and
the Northern Research Council were reviewed by affiliated
panels and declined.

A position at Thalassa was offered on the third refusal
and accepted.

The subject's catalyst is to be prepared on site as
"Batch 47", for thermal stabilization of B-47 and C-04.
The subject is not to be briefed on either.
```

`wing_tokyo_uplink`, `kind: form`, "STATION LINK STATUS":
```
THALASSA DEEP · STATION LINK STATUS          14 MAR

SURFACE DISTRESS RELAY ......... ADMINISTRATIVELY HELD
  held by:  TAG HQ
  queued:   7

TELEMETRY & CCTV UPLINK (TOKYO) ........... ACTIVE
  feeds:    VAULT A · VAULT B · LAB B · CAM 04
  latency:  1.9 s
```

None names what Hale's case held (rule 5); the C-04 memo gives a temperature and a lost team, not what grew.

### D5. The Tokyo console replaces the south-east desk

The desk at (100.3, 73.35) becomes a `console_bank` (width 1.6, `mode: "lab"`, `notice:
"STATION LINK|DISTRESS RELAY · HELD|UPLINK TOKYO · ACTIVE"`), keeping its chair, under the east-wall notice. A `document`
with `look: "screen"`, `doc: "wing_tokyo_uplink"`, prompt "Read the screen", stands over its screen as in `W5c`. It is
not act-gated: Josh may read it before the breach, which only foreshadows.

### D6. The objective is started and finished by sequences

In `sequences/wing_jay_pass.json`:
- `wing_jay_spine`: trigger `room:entered {id: W2}`, requires `act_jay`, unless `wing_jay_spine`; sets the flag and
  `setObjective opt_wing_archives`.
- `wing_jay_archive_<n>` (three): trigger `document:read` for one folder, requires `act_jay`, unless
  `wing_jay_archives`; each then checks the three `read:<id>` flags with nested `if`s, and when all are set:
  `setFlag wing_jay_archives`, `completeObjective opt_wing_archives`, wait 0.6 s, `say wing_jay_archives`, `checkpoint
  cp_wing_jay_archives` "Research Wing · Research Offices".

`objectives.json`: `opt_wing_archives`, `required: false`, `area: "research"`, `target: "room:W4"`, no `startOn`.

*Alternative:* `startOn` on `room:entered`. Rejected: no act gate, and Josh enters `W2` too.

### D7. Session lists

- `WING_STORY_FLAGS`: add `wing_jay_spine` after `wing_jay_badge`, and `wing_jay_archives` at the end (optional, so
  no jump's `upTo` reaches it).
- `jay_vaults`: `upTo('wing_jay_spine')`, objectives `['obj_wing_jay_dock', 'opt_wing_archives']`; `jay_dock` adds
  `opt_wing_archives` as well.
- `WING_OBJECTIVES` gains `opt_wing_archives`; `WING_DOCUMENTS` gains the four new ids.

### D8. Jay's line

`wing_jay_archives`, speaker `player`, emote `dread`, channel `local`, priority `story` (Proposed): "Two stations before
this one. And they just kept going." Direction: quiet, reading, the anger of `wing_jay_hale` but tireder. VO generated
in Jay's voice by `docs/voice-casting-standard.md` and listed in `CREDITS.md` if that standard asks; until it exists the
line plays with `audio: null` and its `minDuration`.

## Risks / Trade-offs

- [The C-04 memo and B-47 record say more than any document so far] → they give facts (a temperature, routing, a
  rejected grant, a schedule), never what the organism is; the user reviews the D4 wording before it ships.
- [The fallen shelf could block the way to the desks or a body] → placement in D2 keeps 1 m clear; checked in the
  browser at `jump=jay_vaults`.
- [Door blood seen appearing through the lab's window] → `swapUnseen` as for the other aftermath props.
- [A folder on the floor is hard to spot] → red band and white sheets against the grey floor; the objective points at
  the room.
- [Petrakis's initial differs from the proposal] → the spec and D4 use "O.", matching the cast.

## Open Questions

- Jay's line wording, and whether its VO is generated now or left silent like `wing_jay_dock`.
- The exact document wording in D4 (all marked Proposed).
