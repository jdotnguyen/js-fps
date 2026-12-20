# Tasks

## 1. Staging

- [x] 1.1 Dress the approaches and schematic station. Align the use target and check the walking lane and screen hit with focused tests. Document the views at `skybridge` and `relay_door`.

## 2. Scripting

- [x] 2.1 Localize pressure effects, separate dialogue from the overhead passage and bound the whole release. Test the deadline, skips, backtracking and restore.

## 3. Integrated crossing

- [x] 3.1 Play the private Episode 3 build through the door checkpoint. Verify the map, crew positions, skip, release and restore. Record results, run typecheck and validate OpenSpec.

## Verification

- Walked and repositioned the player in private Episode 3 scratch builds at `skybridge` and `relay_door` with Low graphics. Inspected the entrance, both directions at the rail, the map face, the crew and the release. The first capture hid the document overlay and prevented focus. Repeating with the overlay visible confirmed that E opened the schematic, Escape closed it and play resumed.
- Followed an unskipped conversation through the overhead passage, the release line and one door checkpoint. The restored doorway was clear, with both companions present and no repeated conversation.
- The initial crossing exposed square dust and a hull shake during the scrape. After adjusting both, started the overhead effect early through the debug event and held Space. The scrape stopped, the lock sequence played and the door checkpoint fired once.
- Checked the built level with stalled sequences. The release arrived at 150 seconds and a late completion produced no second checkpoint. No bridge shake occurred in the office or at the switchboard, including after backtracking.
- 103 focused tests, TypeScript and strict OpenSpec validation passed. The browser ran below real time with software rendering. High graphics and normal-speed audio balance are unverified.
