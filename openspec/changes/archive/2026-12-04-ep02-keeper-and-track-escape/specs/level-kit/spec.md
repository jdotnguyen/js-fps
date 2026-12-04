# level-kit Specification Delta

## ADDED Requirements

### Requirement: Wall terminal switchboard mode
`wall_terminal` SHALL accept an optional `switchboardId` parameter. When `switchboardId` is set, its ready screen SHALL prompt `[E] OVERRIDE` instead of `[E] ROUTE CIRCUIT`, using `[E]` SHALL request opening that switchboard rather than a circuit puzzle, and completing or restoring that switchboard SHALL shift the prop's screen and indicator LED to its online state.

#### Scenario: Using a switchboard wall terminal
- **WHEN** a `wall_terminal` with `switchboardId` is in its ready state and the player presses `E` on it
- **THEN** it shows `[E] OVERRIDE` beforehand, requests opening that switchboard on use, and displays its online screen once completed

### Requirement: Tamper seal strip on a hatch or doorframe
A `tamper_seal` prop SHALL render a small red TAG security tape strip across a door or hatch seam, either unbroken (`seal: "intact"`) or severed with its two ends hanging apart (`seal: "cut"`), with no collision box and no interaction prompt.

#### Scenario: Cut security seal beside a forced hatch
- **WHEN** a room places `tamper_seal` with `seal: "cut"` on a keeper's hatch doorframe
- **THEN** the red TAG strip hangs parted in two pieces without blocking player movement

### Requirement: Track grille across a tunnel mouth
A `track_grille` prop SHALL close a track tunnel mouth with full-height vertical steel bars on a frame, open between the bars so the track beyond stays in view, with one collider over its whole span and no interaction prompt.

#### Scenario: Looking through a track grille
- **WHEN** a room places `track_grille` across a tunnel mouth
- **THEN** the player can see the track and train beyond through the bars but cannot walk through it

### Requirement: A jammed door forced open is walked through
A jammed door whose leaves a script has forced at least half open (`doorPry`) SHALL offer no interaction: it is a way
through, and SHALL NOT answer that it will not budge. Forced less than half open, or shut again by a script, it SHALL
offer its check again.

#### Scenario: The keeper's hatch, forced open
- **WHEN** the player walks up to `D_W5b_keeper`, jammed and forced 0.78 open in Jay's act
- **THEN** no `[E]` prompt shows and he walks through into the vault

### Requirement: A pickup shown by a story flag
A level pickup MAY name a `shownWhen` story flag. While that flag is unset the pickup SHALL be neither drawn nor
takeable; once it is set, the pickup SHALL appear and can be taken as any other.

#### Scenario: The track pass in Josh's act
- **WHEN** Josh walks past the dock crew station before `act_jay` is set
- **THEN** no track maintenance pass lies there and nothing can be taken
