## MODIFIED Requirements

### Requirement: Briefing remains skippable with identical end state
`briefing_gallery` SHALL remain skippable via the hold-to-skip control. Skipping at any point SHALL leave the same end state as watching to completion: `briefingSeen` set, `obj_briefing` done, all three round objectives active, `D_R02_R03` unlocked (`closed`), Giles and Okafor at their briefing marks inside R03, remaining lines marked played, and `cp_briefing` saved.

#### Scenario: Skipping mid-briefing while the door is locked
- **WHEN** the player skips `briefing_gallery` while Heins is speaking (the door is never locked now, so a skip at any point counts)
- **THEN** `D_R02_R03` is unlocked, `briefingSeen` is true, all three round objectives are active, and `cp_briefing` is saved

## ADDED Requirements

### Requirement: The gallery door stays unlocked during the briefing
`briefing_gallery` SHALL NOT lock `D_R02_R03`, play a lock click, or ask anyone to lock the door. Jay SHALL be able to leave the gallery during the briefing. Heins SHALL give Giles his ring-three pump job in one exchange: her med-checks line ending "Giles...", then his "Let me guess. Ring three pump.", then she goes straight on to Jay's rounds.

#### Scenario: Normal briefing inside R03
- **WHEN** Jay remains in R03 as Giles and Okafor walk in and the briefing plays through
- **THEN** `D_R02_R03` is never locked and no lock-the-door line plays

#### Scenario: The pump job
- **WHEN** Giles has said "Let me guess. Ring three pump."
- **THEN** Heins's next line is Jay's rounds (`brief_heins_05`), with no reply about the pump from either of them

## REMOVED Requirements

### Requirement: Gallery door locks during the briefing with a spoken cue
**Reason**: The user cut Heins's lock-the-door line (`brief_heins_door`), together with the lock and its click (ep01-playthrough-audit). Nothing later depends on the briefing having locked the door (see design D6).
**Migration**: None. The drop still seals `D_R02_R03` itself, once all three are inside (`gallery-drop`, `scene-gathering`).
