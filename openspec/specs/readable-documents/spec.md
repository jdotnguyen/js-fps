# readable-documents Specification

## Purpose
Papers a player can pick up and read: a `document` prop on a desk or wall opens its page over the paused game, the page text lives as data in the episode that uses it (`src/data/episodes/<episode>/documents.json`), and reading it is remembered as a flag scenes can test. Added by ep02-vault-checkpoint.

## Requirements

### Requirement: Documents are data in the episode that uses them
A readable document SHALL be data: an id, a title and its lines, in `documents.json` in the folder of the episode that
uses it (a shared `src/data/documents.json` for one used by more than one episode). Document ids SHALL be unique across
every file, and every document prop in every level SHALL name a document that exists.

#### Scenario: A document id used twice
- **WHEN** two documents files define the same id
- **THEN** loading them fails with an error naming the id and both files

#### Scenario: A prop names a missing document
- **WHEN** a level places a `document` prop whose `doc` is not defined
- **THEN** the content tests fail naming the prop's room and the id

### Requirement: Reading a document in the world
A `document` prop (a clipboard, a sheet or a spread of papers) SHALL show an `[E]` prompt when aimed at. Using it SHALL
pause the game, free the mouse and open a flat page over the screen with the document's title and its lines, keeping a
form's columns aligned, the way the terminal puzzle opens. `E`, `Esc` or a click SHALL put it down and resume play;
the key that closes it SHALL NOT also act in the game.

#### Scenario: Picking up the sign-in sheet
- **WHEN** the player aims at the clipboard on the vault desk and presses `E`
- **THEN** the game pauses with no pause menu, and the sheet's title and lines fill a page in the middle of the screen

#### Scenario: Putting it down
- **WHEN** the page is open and the player presses `E`
- **THEN** the page closes, play resumes, and the page does not open again from the same key press

### Requirement: Terminal map documents
A readable document's `kind` SHALL accept `'map'` in addition to `'form'` and `'memo'`. Opening a `'map'` document SHALL render its title and preformatted schematic lines in a dark CRT terminal screen style (monospace layout preserved) over the paused game, using the same `[E]`/`[Esc]`/click dismissal and `document:read` event flow as paper documents.

#### Scenario: Opening a terminal map screen
- **WHEN** the player uses a `document` prop whose document has `"kind": "map"`
- **THEN** the game pauses, the screen renders in dark terminal map styling with aligned schematic lines, and pressing `E` or `Esc` closes it, sets `read:<id>`, and emits `document:read`

### Requirement: Reading is remembered and announced
Closing a document SHALL set the flag `read:<id>` and emit `document:read {id}`, so a scene can wait for a document to be
read and a save remembers it.

#### Scenario: A scene waiting for the papers
- **WHEN** a scene waits for `document:read` with the specimen record's id, and the player reads it
- **THEN** the scene goes on once the page is put down, and the flag `read:wing_vault_b_record` is set

### Requirement: Badges, vials and screens are readable too
Besides a clipboard, a sheet and a spread of papers, a `document` prop SHALL be able to look like an ID badge on a loose
lanyard (`badge`) or a small glass vial lying on its side, cracked through (`vial`), or draw nothing at all (`screen`)
so that a page can be read off another prop's screen. Each SHALL show its `[E]` prompt and open its page as any
document does.

#### Scenario: Reading a console's screen
- **WHEN** a `document` with look `screen` stands over a console's screen and the player aims at the screen
- **THEN** its prompt shows, and using it opens the document's page

### Requirement: Archive folders are readable too
A `document` prop SHALL be able to look like an archive folder lying on the floor (`folder`): a buff card dossier with a
red classification band across its cover, lying open or half open, with a few printed sheets slid out beside it. It
SHALL show its `[E]` prompt and open its page as any document does, and several placed together SHALL read as
separate folders.

#### Scenario: Reading a spilled folder
- **WHEN** a `document` with look `folder` lies on the floor and the player aims at it
- **THEN** a buff folder with a red band and sheets slid out of it is seen, its prompt shows, and using it opens the
  document's page
