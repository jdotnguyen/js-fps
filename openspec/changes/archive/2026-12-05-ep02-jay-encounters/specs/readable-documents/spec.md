## ADDED Requirements

### Requirement: Terminal map documents
A readable document's `kind` SHALL accept `'map'` in addition to `'form'` and `'memo'`. Opening a `'map'` document SHALL render its title and preformatted schematic lines in a dark CRT terminal screen style (monospace layout preserved) over the paused game, using the same `[E]`/`[Esc]`/click dismissal and `document:read` event flow as paper documents.

#### Scenario: Opening a terminal map screen
- **WHEN** the player uses a `document` prop whose document has `"kind": "map"`
- **THEN** the game pauses, the screen renders in dark terminal map styling with aligned schematic lines, and pressing `E` or `Esc` closes it, sets `read:<id>`, and emits `document:read`
