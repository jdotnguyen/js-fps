# Episode 4 · Upper Deck

[Approved views](concepts/ep04/upper-deck/README.md) · [Story and timing](episode-roadmap.md) · [Playtest visits](PLAYTEST.md)

Each cell spans 4 × 4 m. The room list gives floor footprints in cells, excluding additional gallery surfaces. `R15` represents Episode 4’s copy of Departure (`UR15a`). It meets Access on Deck 1. The stair rises to Deck 2 at 4 m, and the Commons landing drops to 2 m. `com` marks the space behind the glass.

```text
 z\x   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17  18  19  20  21
  -7   .   .   .   .   .   .   . U13 U13 U13 U13 U13   .   .   .   .   .   .   .   .
  -6   .   . U12 U12 U12 U12   . U13 U14 U14 U14 U13   .   .   .   .   .   .   .   .
  -5 U12 U12 U12 U12 U12 U12 U13 U13 U14 U14 U14 U13   .   .   .   .   .   .   .   .
  -4 U12 U12 U12 U12 U12 U12   . U13 U14 U14 U14 U13   .   .   .   .   .   .   .   .
  -3   .   .   . U11   .   .   . U13 U13 U13 U13 U13 U15 U16 U16 U16 U16 U16   .   .
  -2   .   .   . U11   .   . U08 U08 U09 U07 U07   .   . U16 U16 U16 U16 U16   .   .
  -1   .   .   . U11   .   . U08 U08 U09 U07 U07   .   . U16 U16 U16 U16 U16   .   .
   0   .   .   . U06 U06 U06 U06 U06 U06 U06 U06 U06 U06 U16 U16 U16 U16 U16   .   .
   1   .   .   .   .   .   . U10 U06 U06 U06 U20   . U04 U16 U16 U16 U16 U16 U17   .
   2   .   .   .   .   .   . U10 U06 U06 U06 U05 U05 U04 U03 U03 U03 U03   . U17   .
   3   .   .   .   . com com com U06 U06 U06   .   . U04 U03 U03 U03 U03   . U17   .
   4   .   . com com com com com U19 U19 U19   .   .   . U03 U03 U03 U03   . U17   .
   5   .   .   . com com com com U19 U19 U19   .   .   . U03 U03 U03 U03   . U17   .
   6   .   .   . com com com com   .   .   .   . U02 U02 U02 U02   .   .   . U17   .
   7   .   .   .   .   .   .   .   .   .   .   . U01   .   .   .   .   .   . U17   .
   8   .   .   .   .   .   .   .   .   . R15 R15 R15   .   .   .   .   .   . U17   .
   9   .   .   .   .   .   .   .   .   . R15 R15 R15   .   .   .   .   .   . U17   .
  10   .   .   .   .   .   .   .   .   . R15 R15 R15   .   .   .   .   .   . U17   .
  11   .   .   .   .   .   .   .   .   . R15 R15 R15   .   .   .   .   .   . U18 U18
  12   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   .   . U18 U18
```

| Room | Name | Cells | Route |
| --- | --- | ---: | --- |
| `UR15a` | Departure Boarding Bay | 12 | Car B docks. Follow Katie down the steps and across the platform to the Level 3 reader. |
| `U01` | Upper Deck Access | 1 | Cross the pressure door. The checkpoint moves inside once Jay is through. |
| `U02` | Access Stair | 4 | Climb to Deck 2 with Katie. |
| `U03` | Muster Hall | 16 | The watch team rises. The way back from Operations opens late in the episode. |
| `U04` | Security Hall | 3 | Approach the office from the hallway on the Episode 2 feed. |
| `U05` | Security Room | 2 | Inspect the empty safe and deal with Novak before visiting the lockers. |
| `U06` | Crew Quarters | 19 | Giles hails the pair. A gallery overlooks the sunken seating and lounge windows. The cabin walk is optional. |
| `U07` | Bunk Room A | 4 | Jay’s paperback and the curtained berths. |
| `U08` | Bunk Room B | 4 | Priya’s berth, close to the stair. |
| `U09` | Washroom | 2 | Priya attacks from this side on the return. |
| `U19` | Recreation Lounge | 6 | A refuge with working lights, a TV and a photograph. |
| `U20` | Katie's Cabin | 1 | Inspect the Halcyon at Katie’s workbench. |
| `U10` | Commons Stair | 2 | Half a flight down to the window. Return to tell Katie what Jay saw. |
| `U10C` | Commons | 16 | The booth beyond the glass is visible only. |
| `U11` | Bulkhead Passage | 3 | Hold the paired release with Katie. The far door separates them. |
| `U12` | Laundry | 16 | Pass the linen store and coveralls. Okafor reaches Jay by intercom after the relay handoff. |
| `U13` | Service Corridors | 17 | Circle the plant under pursuit. Follow the shortcut Priya opened while Mina is on the radio. |
| `U14` | Plant Room | 9 | A fight between the separators. Priya changes and retreats. |
| `U15` | Operations Lock | 1 | The door shuts on the pursuit. The call can finish here. |
| `U16` | Station Operations | 25 | Face Priya, recover the card and restore lift power. Katie returns through Muster. |
| `U17` | Rail Walkway | 10 | Walk toward Arrival. The train line passes behind glass and a mid-walk fade covers the distance. |
| `U18` | Lift 01 Landing | 4 | Call the car. The descent waits for the door contact and both passengers. TAG replies at Deck 2. |

## Connections to the rest of the station

- Episode 1 keeps its side of the Level 3 door shut. Episode 4 uses `D_UR15a_U01` at grid x 13, between z 8 and 7. Katie’s existing clearance gets them inside. The card in the safe would have given them full access.
- The upper window in the north wall of the Commons at `8,3,n` looks toward the same booth as Episode 1. Only Jay sees Priya here.
- The rail walk ends at the lift, short of the Arrival platform. The fade preserves the distance established by the 66-second train ride.
- Lift 01 shares the shaft from Episode 3. The Deck 2 doors face north. Giles and Okafor are at Deck 9 until Jay restores power and the damaged door contact is secured.
