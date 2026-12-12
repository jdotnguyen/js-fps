# Spec Delta

## ADDED Requirements

### Requirement: Clue words show in clue yellow
A line's text MAY mark words as a clue by wrapping them in single asterisks. Its subtitle SHALL show those words bold and
in a clue yellow that differs from every speaker's name colour, and SHALL NOT show the asterisks. Text with no marks, or an
unpaired asterisk, SHALL show as written.

#### Scenario: Jay notices the worn cap
- **WHEN** the line `"Thumb's worn the paint off *right there*."` plays with subtitles on
- **THEN** the subtitle reads "Thumb's worn the paint off right there." with "right there" bold and in clue yellow

#### Scenario: Unpaired asterisk
- **WHEN** a line's text is `"Level *3 only"`
- **THEN** the subtitle shows `Level *3 only` unchanged
