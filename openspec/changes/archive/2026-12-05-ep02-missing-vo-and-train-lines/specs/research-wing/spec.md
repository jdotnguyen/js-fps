# Spec Delta

## MODIFIED Requirements

### Requirement: The squad's radio call at the train
On the `R16a` platform, Heins SHALL arrive down from `R16b` relieving her fear that Jay was lost in the concourse (`wing_heins_train_01`) and asking after Burrill, whom she sent through decon into Dispatch (`wing_heins_train_02`). Jay SHALL answer that Burrill is in Dispatch and didn't make it (`wing_jay_heins`). Between Jay's answer and Heins's closing order (`wing_heins_train_03`), the radio SHALL squelch back into range for a call with Giles and Okafor: they are climbing the main stairwell past the dead lift to the surface distress relay, Jay says TAG is holding it, and Okafor asks Katie to keep him alive. Heins SHALL close the exchange by answering Okafor, telling Jay they are running Car B back to Departure, and noting they need a full-access card from Security to open the rest of the compound. Giles and Okafor SHALL NOT come to the platform.

#### Scenario: Back in range
- **WHEN** Heins meets Jay on `R16a`, asks about Burrill, and Jay says "He's in Dispatch, Chief. He didn't make it."
- **THEN** a radio squelch sounds, Okafor calls Jay on the radio, and the exchange with Giles, Okafor, Heins and Jay plays before Heins answers Tomas and orders Jay onto Car B back to Departure for a full-access card in Security

#### Scenario: They head up, not to the train
- **WHEN** the call ends
- **THEN** Giles and Okafor have said they are climbing the main stairwell to the surface distress relay, neither appears on the platform, and Jay stays on the platform with Heins alone

#### Scenario: Reloading at the train
- **WHEN** `cp_wing_jay_train` is loaded from the title
- **THEN** the radio call does not play again

## ADDED Requirements

### Requirement: Episode 2 dialogue ships with verified voice recordings
Every story dialogue line in `src/data/episodes/ep02/dialogue/*.json` SHALL reference an existing voice recording in `public/assets/vo/` generated on its speaker's pinned Gemini TTS model (or an intentional shared clip such as Episode 1's `r15a_*.mp3` call clips or credited reaction pools), with no line left at `"audio": null`. Spoken recordings SHALL match their subtitle text without TTS-dropped opening words, including Heins's `wing_heins_split_02` opening with `"You"`.

#### Scenario: No Episode 2 dialogue line is missing audio
- **WHEN** all dialogue files under `src/data/episodes/ep02/dialogue/` are inspected
- **THEN** every line has a non-null `audio` path (or array of paths) pointing to existing `.mp3` files under `public/`

#### Scenario: Heins's decon order speaks "You"
- **WHEN** `wing_heins_split_02` plays in `W7`
- **THEN** the recording begins with `"You"` matching its subtitle (`"You - through decon into Dispatch..."`) rather than dropping the opening word
