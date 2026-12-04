# Spec Delta

## ADDED Requirements

### Requirement: Archive folders are readable too
A `document` prop SHALL be able to look like an archive folder lying on the floor (`folder`): a buff card dossier with a
red classification band across its cover, lying open or half open, with a few printed sheets slid out beside it. It
SHALL show its `[E]` prompt and open its page as any document does, and several placed together SHALL read as
separate folders.

#### Scenario: Reading a spilled folder
- **WHEN** a `document` with look `folder` lies on the floor and the player aims at it
- **THEN** a buff folder with a red band and sheets slid out of it is seen, its prompt shows, and using it opens the
  document's page
