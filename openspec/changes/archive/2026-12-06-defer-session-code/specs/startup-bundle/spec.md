## ADDED Requirements

### Requirement: The startup path stays within its budget
The startup path is the entry JavaScript chunk plus every chunk it imports statically, followed transitively; dynamic imports are not part of it. The production build SHALL report the startup path's chunk count and gzip total, and SHALL fail when that total is over 280 kB gzip.

#### Scenario: Startup path reported
- **WHEN** the production build runs
- **THEN** it reports how many chunks are on the startup path and their gzip total, alongside the entry chunk's own sizes

#### Scenario: Code moved into a static sibling chunk
- **WHEN** a change moves code out of the entry chunk into a chunk the entry still imports statically
- **THEN** the startup path's gzip total still counts that code

#### Scenario: Over budget
- **WHEN** a change makes the startup path's gzip total larger than 280 kB
- **THEN** the build fails and names the total, the budget and the largest chunks on the path

#### Scenario: Lazy code is not counted
- **WHEN** a module is reached from the entry only through a dynamic import
- **THEN** its chunk is not counted in the startup path
