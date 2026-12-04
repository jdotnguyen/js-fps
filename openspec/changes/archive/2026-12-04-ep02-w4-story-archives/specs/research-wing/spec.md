# Spec Delta

## ADDED Requirements

### Requirement: Blood at the offices' door after the breach
Once `wing_office_dead` is set, the offices' door `D_W2_W4` SHALL be spattered with blood on both sides: on its
frame's jambs and the wall beside them, and on the floor at its threshold. Its glass SHALL stay clean, as the offices'
window does, and no blood SHALL lie across the 2 m opening, so nothing hangs in the air when the leaves slide away. It
SHALL be laid down unseen, like the rest of the offices. Before the breach the door SHALL be clean.

#### Scenario: From the spine after the breach
- **WHEN** Josh or Jay walks the spine past the offices after the breach
- **THEN** blood is spattered on the door's frame and the wall beside it and pooled at its threshold, and the glass is
  clean

#### Scenario: Jay opens the door
- **WHEN** Jay walks up to the offices' door in his act and it opens
- **THEN** the frame keeps its spatter, and nothing is left hanging in the doorway

#### Scenario: Before the breach
- **WHEN** Josh walks past the offices before the breach
- **THEN** the door is clean glass

### Requirement: The archive bookshelf falls in the breach
The research offices SHALL have a tall archive bookshelf of files against the south wall, west of the desk pod, standing
in Josh's act before the breach. Once `wing_office_dead` is set it SHALL lie toppled on the floor in its place, laid down
unseen, its files spilled around it. The fallen shelf SHALL block the player only as a low obstacle, never the door or
the way to the desks.

#### Scenario: Josh in the offices before the breach
- **WHEN** Josh steps into the offices while the analysts are at work
- **THEN** the archive bookshelf stands upright against the south wall, full of files

#### Scenario: Jay in the offices
- **WHEN** Jay walks into the offices
- **THEN** the bookshelf lies across the floor with folders and loose papers spilled around it, and he can walk around it
  to the desks and the racks

### Requirement: Three spilled TAG archive files
In Jay's act, three readable TAG folders SHALL lie together on clear floor in front of the fallen bookshelf's
spilled books, absent in Josh's act.
Each SHALL be written in TAG's passive voice and SHALL NOT explain what the bloom is or does. The three SHALL be:
the inter-site specimen custody ledger, the memorandum on the segregation of sample C-04, and the external acquisition
record for Project B-47 (their contents in the scenarios below).

#### Scenario: The custody ledger
- **WHEN** Jay reads the "SPECIMEN CUSTODY · INTER-SITE LEDGER" folder
- **THEN** it lists three earlier TAG sites: Kessler Deep with no live recoveries and a tissue archive retained; Anvil
  with one live blind acoustic specimen transferred to Thalassa Vault A; and Meridian with one live 5.1 m specimen
  designated "B-47" transferred to Thalassa Vault B; and its dates put both transfers before Lab B's culture work

#### Scenario: The C-04 memorandum
- **WHEN** Jay reads the "MEMORANDUM · SAMPLE C-04 SEGREGATION" folder
- **THEN** it says Trench Survey Core C-04 was recovered 14.8 °C above ambient, that the dive team was not recovered,
  that the core was routed to Lab B (Dr. L. Voss) for culture and kept apart from Vaults A and B, and it carries a
  telemetry note signed by O. Petrakis on 10 MAR that both vault specimens stopped feeding and stood pressed to their
  north bulkheads, facing Lab B, the morning Lab B's culture reached the coolant loop

#### Scenario: The B-47 acquisition record
- **WHEN** Jay reads the "EXTERNAL ACQUISITION · PROJECT B-47" folder
- **THEN** it records that Dr. J. Burrill's grant submissions to Halvard and the Northern Research Council were declined
  through affiliated review panels, so that his hydrothermal catalyst work could be acquired as "Batch 47" for the
  thermal stabilization of B-47 and C-04, and it names nothing in Hale's case

#### Scenario: Finding them
- **WHEN** Jay walks into the offices with the archive search active
- **THEN** the three folders lie together just inside the door, glowing in the optional-objective colour, and each stops
  glowing once read

#### Scenario: Josh's act
- **WHEN** Josh walks into the offices before the breach
- **THEN** no folder lies on the floor and no archive prompt exists

### Requirement: The Tokyo uplink on the offices' telemetry console
The offices SHALL have a telemetry console against the south wall in its east bay, clear of the wall's pilasters, under the "VAULT TELEMETRY · CLEARED STAFF ONLY" sign,
whose screen shows a status header. Reading it SHALL open a readable status page showing the surface distress relay as
"ADMINISTRATIVELY HELD" and the telemetry and CCTV uplink to Tokyo as "ACTIVE". It SHALL be readable in both acts.

#### Scenario: Reading the console
- **WHEN** the player aims at the console's screen and reads it
- **THEN** the page shows SURFACE DISTRESS RELAY: ADMINISTRATIVELY HELD and TELEMETRY & CCTV UPLINK (TOKYO): ACTIVE

### Requirement: The optional archive search
In Jay's act, the first time Jay enters the spine, the optional objective `opt_wing_archives`, "Research Offices: search
the spilled archive files", SHALL start, its marker on the three files. It SHALL complete once Jay has read all three archive
folders; Jay SHALL then say one quiet line once (`wing_jay_archives`), and checkpoint `cp_wing_jay_archives` SHALL be
taken. It SHALL never be required, never start in Josh's act, and never hold back the dock objective.

#### Scenario: Into the spine
- **WHEN** Jay walks from the burnt lobby into the spine for the first time
- **THEN** the optional objective to search the archive files appears alongside the dock objective

#### Scenario: Reading the last folder
- **WHEN** Jay puts down the third of the three folders, in any order
- **THEN** the optional objective completes, Jay says his line once, and a checkpoint is taken

#### Scenario: Leaving them
- **WHEN** Jay walks on to the dock without reading the folders
- **THEN** the dock plays as before and the optional objective stays open

### Requirement: The archives survive a load and the jumps
Loading a save in Jay's act SHALL put the offices back as they were: the door's frame and threshold bloodied, the shelf fallen with its files,
the optional objective in the state it was saved in, and Jay's line not replayed. Loading any save in Josh's act before
the breach SHALL show the shelf standing and the door clean. Every story jump SHALL forget the archive folders were read
and clear the objective; `jay_vaults` and `jay_dock` SHALL start it as the spine would have.

#### Scenario: Reloading after the line
- **WHEN** `cp_wing_jay_archives` is loaded from the title
- **THEN** Jay stands in the offices with the folders on the floor, the objective done, and nothing is said

#### Scenario: Jumping past the spine
- **WHEN** the level is opened with `jump=jay_vaults`
- **THEN** the optional archive objective is active and none of the folders is marked as read
