# Episode 02 arrivals

## Integration

The R16a light bindings are fixed. The built dock supplies 19 slots. Its nine ceiling cells and four tunnel ceilings occupy slots 0 to 12. Car B provides cabin A and B at 13 and 14. The train faces 180 degrees, so its north auxiliary is 16 and its south auxiliary is 15. The north and south rotating beacons own 17 and 18. The focused registry test generates every piece in order and checks the owning kit, kind, uniqueness and north/south orientation.

R16a, R16b and R16c use the private arrivals-art campaign kit via the hub's single Episode 02 registration. No sockets changed. D_maint_R16a, the full-width stair, D_R16b_R16c and D_R16c_W0 retain their thresholds. No sequence, audio, character, checkpoint, level manifest or other episode edits.

## Art and staging

The original [triptych](../../../docs/concepts/ep02/arrivals-art/triptych.png) and [prompt](../../../docs/concepts/ep02/arrivals-art/prompt.txt) use built-in imagegen with the sister stations, W12 and Episode 02 decon as references. None of the paintings load at runtime.

- R16a keeps the moving train shell, boarding stair and active railings. Added a teal finish, enamel nameplate, brass and yellow rail work, open cable tray, duct, haunched ribs and overhead luminaires. The north wall takes the main nameplate to keep the live maintenance exit clear.
- R16b keeps the six original pier footprints, luggage and queues. Custom fluted piers face a double-sided suspended timetable. An enamel west facade with portholes, brass and ventilators anchors the sightline. The sealed west leaves are architectural detailing.
- R16c fits the rail desk against the southwest wall, with the map and meters seen from the growl turn and return. Opus 5.5 High authored dispatch.ts. The desk measures 3.24 m wide by 0.823 m deep, below 2.53 m high. No chair projects into the drag trail. The body, badge, vial and forced passage keep their original positions.
- The no-light cue drops emission on all new fittings, including their merged material variants. The first browser pass exposed a restore ordering issue. Both acts receive wing:jay_state. Only Jay's branch restores the track switchboard, so this is the cue that brings back terminal emission. A level reset returns the authored levels.

## Checks

Strict OpenSpec validation and npm run typecheck passed. All 48 tests passed across the local campaign suite, wingDeath and wingJayPass, including the train restore and departure. The three local tests cover blackout/restore emission, real fixture binding and player-radius clearances around the handoff, body search, both train walks and return route.

## Browser evidence

The private scratch build ran with pointer lock stubbed. See previews/ep02-overhaul/arrivals-art/log.json for jump states, camera coordinates and errors. All four jumps completed without page errors or failed requests.

- josh_r16c walked to the door and triggered wing_josh_dead. See door.jpg and turn.jpg for the blackout.
- jay_r16c walked through the forced opening to decon. See dispatch.jpg, console.jpg, body.jpg, return.jpg and decon.jpg.
- jay_r16a walked through the maintenance entrance and triggered wing_jay_heins. See approach.jpg, heins.jpg, track.jpg, platform.jpg, concourse.jpg and boarding.jpg.
- jay_ending resumed the boarding sequence and reached SECURITY ROOM. See cab.jpg and security.jpg.

The last build lowered the platform light below the overhead tray, brightened the existing cabin lights and added warm floor reflections under the pier lights. It passed the Josh door and Jay approach checks again. See finallog.json, finalapproach.jpg, finalboarding.jpg, finalconcourse.jpg and finalturn.jpg. The raw platform and hall views also rendered. The no-post Dispatch shot caught the black transition, so use dispatch.jpg and check-dispatch.jpg for the desk. The private sessions and servers were closed after capture.

The framing shots use the debug camera at standing eye height. Walking, the Josh trigger and the restored ending use live game state. The terminal stays darker than the triptych under reserve power. The existing train door and rail geometry take priority over the painted carriage silhouette. The badge and vial were checked for clearance only. This check covers individual arrivals jumps. Menu progression and a continuous episode playthrough belong to the campaign integration pass.
