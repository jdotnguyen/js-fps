# Spec Delta

## ADDED Requirements

### Requirement: Badges, vials and screens are readable too
Besides a clipboard, a sheet and a spread of papers, a `document` prop SHALL be able to look like an ID badge on a loose
lanyard (`badge`) or a small glass vial lying on its side, cracked through (`vial`), or draw nothing at all (`screen`)
so that a page can be read off another prop's screen. Each SHALL show its `[E]` prompt and open its page as any
document does.

#### Scenario: Reading a console's screen
- **WHEN** a `document` with look `screen` stands over a console's screen and the player aims at the screen
- **THEN** its prompt shows, and using it opens the document's page
