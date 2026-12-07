# end-credits Specification Delta

## ADDED Requirements

### Requirement: Episode 3's credits play over pure ambient noise with its own scene
At the end of Episode 3, no score SHALL carry under the credits and the title menu theme SHALL stay silent until the credits close. Episode 3's `credits.json` SHALL name its own unique `postCredits` scene (`relay_buoy`) registered in the shell, carrying pure deep-sea and Relay Dome ambient audio (no music) under the headline cards, buoy-ascent stillness shot, and roll while crediting exactly the attributed models and animations Episode 3 loads.

#### Scenario: Episode 3 credits satisfy episode uniqueness and asset attribution rules
- **WHEN** `creditsEpisodes.test.ts` and `creditsUsage.test.ts` validate all playable episodes including `ep03`
- **THEN** `ep03` names its own unique `relay_buoy` scene, shares no scene with Episodes 1 or 2, and credits every attributed 3D model and animation dataset it loads with zero missing or unused rows

#### Scenario: Ambient-only audio treatment during Episode 3 credits
- **WHEN** Episode 3 finishes and opens its credits via browser playtest jump `?jump=relay_climax`
- **THEN** deep-sea hull/dome ambience carries seamlessly underneath the headline cards, buoy-ascent scene, and credit roll with zero music and the title menu theme silent until the credits close (at which point ambience fades out and the menu theme returns cleanly)
