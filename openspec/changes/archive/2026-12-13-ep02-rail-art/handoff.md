# Episode 02 rail interiors

At 17:51 Toronto time on 12 December 2026, corrected the W12 landing lamp to start at floor Y −0.6 m with a 3.71 m mounting height. Its lens stays at world Y 3.11 m. The previous zero-height origin triggered the sunken-floor placement validator. Fresh builds are needed.

## Campaign

- W7 keeps the north-wall audio anchor, console, CCTV bank and dead R16 station. Its view mirrors the painting to keep Heins on her marks. The brass mimic, handset, timetable, flask and second desk flank the original console. Both named overhead lights still take the scripted backup tint.
- W7a has a sealed inner hatch with a five-spoke wheel, relay box, hotline, pressure lines and two scuffed guide stripes. The [new reference and final prompt](reference.md) are outside runtime assets. D_W7_perim and the original follower safety volume retain ownership of the crossing.
- W12 holds the shared track, pass gate, live switchboard, full-height grille and line of sight into R16a. The terminal projects from a new enclosure. The tunnel jump views shift within the same cell to keep the approach clear. D_keeper_tunnel and D_tunnel_maint remain at deck height.
- W13 fits the service aisle into the southern leg with instrument cabinets west and a wooden repair bench east. The north return has tool drawers and a stool. The original worker group and D_maint_R16a remain in place. The wing_maint inspection jump starts deeper in the bay. The jay_r16a jump is unchanged.

The hub registered the private campaign list once. No edits to other rooms, doors, sequences, shared assets, scripts, checkpoint or menu files. Opus 5.5 High returned part of its proposed workshop file. The bench uses the articulated lamp, spring construction, bench tools and wiring adapted to local geometry. The cabinets and bench structure were built locally.

## Checks

Strict OpenSpec validation passed. The researchWing, wingDeath, wingJayPass and rail-art/clearance suites passed 56 checks. The separate wingW13Chase test passed including every worker's route to W10. The first clearance run found an overlap at w13_worker_gear. Moving the stool cleared it. The project typecheck passed after the three integration fixes. A further clearance run passed after the bench lamp was fitted.

After lowering W12's overhead tubes below the pipe rack and fitting its substation sign between the conduits, the full TypeScript check, clearance test and W13 chase test passed again.

## Private playtest

Local captures and state records are in `previews/ep02-overhaul/rail-art/`. Each jump used a private Episode 02 build with scratch saves, isolated headless Chromium, a pointer lock stub and a 1280 × 720 viewport. The review hides the HUD for stills. The camera position and actual player position are recorded separately in the matching JSON files.

| Jump | What was checked | Capture |
| --- | --- | --- |
| wing_comms, josh_comms | Entry sightline and Heins at the console. For the close-up and lock inspection the camera was placed at eye height and the existing perimeter door was opened through the debug API. | wing_comms.png, josh_comms.png, console.png, W7a.png |
| wing_tunnel | Revised light and sign, stairs, terminal, gate, track and train headlights from the lower approach. | wing_tunnel.png, tunnel-entry.png |
| jay_tunnel | Interacted with the override and used keys 1, 2 and 3. Gameplay resumed with wing_jay_switched, cp:cp_wing_jay_switch and wing_jay_w13_revealed. This pass preceded the final lighting and sign adjustment. | track-return.json |
| wing_maint | Bench, cabinets, door and side return at eye height. | W13.png, west.png |
| jay_r16a | Walked through the open door with forward input to x 84, z 41.265. Car B was visible and wing_jay_heins was set. | jay_r16a.png, platform.png, platform.json |

The first attempts at the terminal and platform timed out on tutorial prompts. Both passed with tutorial handling and no page errors. A subsequent terminal capture also timed out with the switchboard open. The successful key test is recorded separately above.

During the last W12 lighting capture the lock directory was claimed simultaneously with the hub. The hub marker was left intact and the owner notified. All rail-art browser sessions and private servers were closed. A further optional button-click capture did not start while the hub held the lock.

The game retains functional monitor feeds, brighter legible signs and a darker floor than the paintings. The train view follows the actual track alignment. These jumps did not replay the entire call, power change, Heins's exit, worker encounter or menu-to-ending route continuously. The clearance test checks the scripted walk and worker spawns with the generated collision shapes. Full episode integration remains with the hub.
