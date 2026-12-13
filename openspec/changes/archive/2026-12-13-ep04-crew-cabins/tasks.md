# Tasks

## 1. Shared residential details and access

- [x] 1.1 Refine residential cloth, trim and finishes in `upperResidential.ts` and `upperResidentialParts.ts` while retaining the exported fixtures, existing defaults for other rooms and current kit registration. Check U06 and U19 from `ud_quarters` for unintended changes.
- [x] 1.2 Add a focused `src/world/upperCabins.test.ts` check for full-width approach clearance at the cabin and washroom doors using `readLevel` and generated prop bounds. Run `npm test -- ep04 src/world/upperCabins.test.ts` and check the clearance bound without pinning prop placements.

## 2. Four approved views

- [x] 2.1 Dress U07 for D1 with Jay’s softly supported book, photos, slippers, reading lamp, gathered curtains and cool television spill. Compare the entrance and reverse angle from `ud_bunks` and check the lamp, drawer, TV and occupied curtain at `ud_quarters`.
- [x] 2.2 Dress U08 for D2 with a distinct unmade berth, draped bright socks and a continuous diagonal daylight stripe. From `ud_quarters`, compare the lit folds with the lamp off, switch it on and inspect and return the medbay photograph.
- [x] 2.3 Dress U20 for D3 with a neatly tucked single bed opposite the model-making bench, preserving the desk fixtures and inspection surfaces. From `ud_quarters`, compare the court-facing view and try the model, work list, lamp, locker and drawer.
- [x] 2.4 Dress U09 for D4 with wet checks, enamel sinks, misted mirrors, local steam, shower hardware and secured service entrance. From `ud_quarters`, inspect the full aisle and move the curtain, then check the partly opened service door and retreat at `ud_quarters_return`.

## 3. Integration

- [x] 3.1 Run `npm test -- ep04 src/world/upperCabins.test.ts src/world/upperDeck.test.ts src/app/upperDeck.test.ts src/game/upperDeck.test.ts` against the combined changes. Check navigation, fixture discovery, interactions and return state.
- [x] 3.2 Use the centrally coordinated Episode 4 browser review at `ud_bunks`, `ud_quarters` and `ud_quarters_return` to compare D1–D4 at eye height on Low and High, with and without post effects. Verify clear door edges, Katie’s searches, the return reveal and the path past all optional rooms. Resolve discrepancies within the assigned files and report any shared asset differences to integration.

## Review notes

The coordinated 13:27 build supplied one standing view per room. These observations predate the lighting and dressing adjustments below. Interaction, return-state and quality comparisons remain open.

- D1 showed the book and slippers, with glare on the pillow and little separation in the dark blanket. Reduced the reading light hotspot, lightened the fabric and lifted the upper berth. Recheck the photos and the reverse view.
- D2 showed the aisle and far bunks. Priya’s berth was outside the frame. Brightened the indirect view with a separate warm reading lamp and dressed the exposed end panel. For the bedside check, use eye `[34.9, 5.62, -5.1]` looking at `[37.2, 4.9, -4.05]`.
- D3 showed the desk and bed from the court. The bare rear wall now has a lit Halcyon drawing, books, photographs and a plant. Recheck that angle, then face the court from `[48.45, 5.62, 5.12]` looking at `[48.55, 5.02, 3.2]`.
- D4 showed the full clear aisle and closed service entrance. The door was dark, the vanity bloomed and the steam looked too dense. Redirected the amber light, lifted room fill, reduced the strip glare and softened the wisps.
