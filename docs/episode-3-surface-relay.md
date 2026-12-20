# Episode 3 — Surface Relay

Read this alongside the [episode roadmap](episode-roadmap.md) and [playtest route](PLAYTEST.md#episode-3-conservatory-to-the-relay). The [nine-frame board](../public/assets/episodes/ep03/concept-art/relay-nine-frames.png) shows the proposed direction. The phone now rings at Signals. The alternate Hale playback remains a concept.

## Direction

Keep Episodes 1 and 2 settled. Play as Dr. Tomas Okafor alongside August Giles. Explore a version of Episode 3 where the player keeps control through the major scares. Use the tension of Doom 3’s strongest moments as a pacing reference. Give each stretch a different action and let silence do some of the work. Avoid repeated fights, forced camera moves and long waits for the next cue.

**The Conservatory is a sanctuary.** The north path rises to the airlock. A player who passes the clearing early can leave immediately with Giles.

## Route and playtest priorities

| Beat | Current game | What to check |
| --- | --- | --- |
| 1. Check the lift | Switch between the desk feeds. Giles restores the lights so Tomas can identify the bag. CAM 02 shows the Stalker, then the pressure door takes the hit. Secure the locks together. | Let the player's camera switching, inspection and physical lock work carry the scare. |
| 2. Climb eight decks | Giles sprints ahead. Tomas triggers the pursuit on Deck 4. Giles shoots the charging Stalker from the top. It loses the rail and dies on 4B. | Keep the broken edge open through the fall and on reload. |
| 3. Breathe | Giles takes his bench, makes both calls and replies about Heins. He follows Tomas north. | Let players explore the café and empty shed or continue immediately. |
| 4. Enter Signals | A phone rings ahead. A low swell leads into a scrape travelling along the duct. The grille buckles and the receiver falls silent. | Establish another threat entirely through sound, dust and moving metal. |
| 5. Patch the calls | At Signals, patch 01–06, then 07. Tomas refuses to listen to 04. The final caller is Hale's assistant. Knocking continues in the next room. | Make the connection between recorded sound and the real door something the player discovers. |
| 6. See to her first | Mina Castell is hurt. Elias deteriorates while Tomas treats her. A power transfer opens the way through the front office. | Check treatment and the transition to the pistol. Preserve the human dilemma and the cost of looking away from Elias. Avoid making it another wave of combat. |
| 7. Cross the glass | During the welder story the scrape travels toward Hale. The bent vent flexes. | Keep the damage visible after a skip. |
| 8. Find Hale | An upward light catches the Shepherd’s shadow outside. It strikes the ocean glass. Hale pleads at the dry partition. Mina answers before the window gives way. | Keep the silhouette brief against blue water. Only Hale’s booth floods. The Stalker stays on 4B. |
| 9. Send the distress buoy | Work the signal lock, release the queued packets and launch the orange buoy. The collapsed stairs and flood interlock leave Tomas and Giles stranded upstairs with working cameras and comms. | Watch the buoy rise and listen for surface static. Giles takes the camera watch. Mina opens Okafor’s notebook and writes Elias’s name. Water and a steady ping carry through the credits. On black, the voice from the Meridian call acknowledges all seven packets. |

## Connections to existing dialogue

- **Signals.** The orange telephone sets up the warning in the [second held call](../src/data/episodes/ep03/dialogue/signals_wing.json) (`sig_call_02`). Leave the Hydroponics recording intact.
- **Hale’s call.** At the open door, Tomas hugs the right wall of the gallery and overhears the [Episode 1 Topside call](../src/data/dialogue/topside_call.json). Walking up to the booth starts the confrontation. After the flood, the green switch and the scope operate the same Signal Lock.

## References and restart points

- [Potting shed](../public/assets/episodes/ep03/concept-art/potting-shed.png) · [Café terrace](../public/assets/episodes/ep03/concept-art/cafe-terrace.png) · [Hale playback](../public/assets/episodes/ep03/concept-art/hale-playback.png). All are in the Surface Relay title gallery.
- Keep the Skybridge navy in the darker water above the Conservatory. Let brighter turquoise around the survey lights and warm light on the path distinguish the garden. The supplied stone, planks, watering can and trowel are already integrated.
- [Conservatory daylight](../src/world/kit/conservatoryLight.ts) projects the same broad patches of sunlight onto the trees and the paving. Check from the entrance, the café tables and the potting bench on High and Low. Keep the shade cool enough to separate the golden light from the wet stone. The garden stays lit when the player takes the stairs.
- The [benches](../src/world/kit/conservatoryDressing.ts) follow the edge of the clearing. Local +Z is the seated view across the garden. Put the feet on the paving at 30.812 m and leave room for Giles at the lift approach. Check from each seat and from the path. The slats cast shadows on Medium and High. The contact shade under the seat and feet stays visible on Low.
- Giles walks around the near armrest of the southwest bench and turns at `cons_bench`, 0.84 m in front of its centreline. He [steps back](../src/ai/benchStep.ts) into `sit_giles_brace` and lowers onto the slats. Both [poses](../src/data/cast/giles/poses.json) use the same boot positions. Keep the [contact shadows](../src/world/setpieces/conservatory/bench.ts) aligned with his boots and seat. Check both calls from `cons_bench_player`, then look back from the north path as Giles follows.
- The [stone paths](../src/world/kit/conservatory.ts) share their texture coordinates with the curved garden walk. Check the full width where the diagonal from the lift lobby joins the clearing. Its square end must reach under the circle on both sides. Keep the north ramp flush with the perimeter walk.
- The [sanctuary sequence](../src/data/episodes/ep03/sequences/conservatory_sanctuary.json) cues one [radio draw](../src/ai/benchRadio.ts) for both calls. Giles reaches to his right hip after speaking to Okafor, holds the radio at his mouth through the first static burst and stows it after the second. Leaving for the airlock or restoring a checkpoint clears the gesture.
- In the [café](../src/world/kit/conservatoryCafe.ts), move whole table settings so the chairs, dishes, collision and terrazzo shadows stay together. The reading table has one seat on its local +X side facing the book. Keep the middle of the bar open for orders and check the route around the counter after changing the window seats or stools.
- At the [potting bench](../src/world/kit/conservatoryShed.ts), keep the grips and labels accessible from the garden aisle. The imported can and trowel live in [C01](../src/data/episodes/ep03/levels/stairwell/rooms/C01_conservatory.json). Move their contact shadows in `shedTools` with them. The dressing test checks both transforms and worktop support.
- [The flower beds](../src/world/kit/conservatoryBeds.ts) supply the daylilies, hydrangeas, ferns and low ground cover. [Their textures](../src/world/kit/conservatoryBotany.ts) are drawn when the dome loads. The planting atlas has four tiles for leaves, lily petals, florets and ground cover. Keep each face inside a single tile. Check the sightline to the north ramp when extending a bed.
- Both Island Tree models use the original Poly Haven 2K sources. Keep the trunk allocations in [the import settings](../scripts/props.sources.json) when rebuilding them. [The leaf texture](../src/world/kit/conservatoryLeaves.ts) uses eight blades from the scans. Check the crop coordinates if the source texture changes.
- The three trees marked `spread` in the [Conservatory planting](../src/data/episodes/ep03/levels/stairwell/rooms/C01_conservatory.json) have [wider trunks and extra boughs](../src/world/kit/conservatoryCanopy.ts). [The planting code](../src/world/kit/foliageScatter.ts) applies the corresponding trunk clearance, bark relief and moss. Preserve the arch over the path and the opening above the clearing where the fish cross the survey lights.
- The same trees grow exposed roots. Keep the bench tree centred on `COLLAR` in [the garden layout](../src/world/kit/conservatoryLayout.ts) so its moss bank and overhanging roots meet the steel rim. The upper planter supplies the mulch. After moving a tree or changing a path, run `npm test -- ep03 src/world/kit/foliageScatter.test.ts` to check the root tips and planting budget.
- Run `npm run playtest:serve -- ep03` and use the [playtest route](PLAYTEST.md#episode-3-conservatory-to-the-relay). The bench jump remains `conservatory_lift`. Use `skybridge_airlock` for the intact phone or `signals` for its aftermath.
