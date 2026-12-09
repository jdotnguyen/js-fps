# Design: visceral-gore-overhaul

## Context

`GoreSystem` (`src/actors/gore.ts`) and `BloodDecals` (`src/actors/bloodDecals.ts`, added in `gore-wall-spray`) already render runtime droplets, meat chunks, severed rigid pieces, floor pools, glass marks, and a 48-slot instanced blood decal atlas (`spatter_01`–`05`, `drop_01`–`03`, 1536 x 768). However:

1. `Humanoid.applyHit` (`src/actors/humanoid.ts`) ignores damage and pellet density when emitting blood: every hit calls `gore.burst(..., 38)` and `gore.burst(..., 16)` with identical counts and velocities.
2. `fireShot` (`src/actors/shots.ts`) only checks a single ray directly behind a struck pellet up to 2 m, rejects floors and ceilings (`Math.abs(normal.y) < 0.5`), caps spray at 6 small decals per shot, and never runs on limb severs or head bursts.
3. `Humanoid.sever` detaches `head` as an intact mesh (`debris:head`) at 2.2 m/s over a 5 cm wrist-style `woundCap`, emits zero room splatter decals, and triggers no combat sever audio (`src/audio/sounds/kills.ts` samples are only wired to scripted `npcKills.ts`).
4. `GoreSystem.updateParticles` only clips droplets against `floorY(x, z)` and optional scripted glass `GoreClip` planes, so horizontal arterial jets pass straight through solid walls.
5. `BodyMaterials` (`src/actors/bodyMaterial.ts`), `GradeEffect` (`src/render/post.ts`), and `GlbWeapon` (`src/render/viewmodel/glbWeapons.ts`) already own custom shader pipelines where body drenching, outer-visor blood flecks, and temporary weapon/glove blood spatter can run via uniforms with zero extra draw calls or mid-fight canvas allocations.

See `proposal.md` for motivation and scope, and `specs/` for behavioral contracts.

## Goals / Non-Goals

**Goals:**
- Unify per-shot and per-sever gore intensity (`0..1+`) so droplets, chunks, blood mist, limb launch speed, room splatter reach/size/count, secondary body drenching, and player blowback all respond cohesively to weapon power and proximity.
- Keep steady-state GPU draw-call overhead near zero: 1 instanced draw call for up to 512 blood decals, 1 small instanced draw call for active blood mist clouds, and uniform-only extensions on body, post-grade, and viewmodel shaders.
- Preserve existing safety rules: no floating decals on doors, glass clear-bands, or low hollow railings; no confusion between close-range visor blowback and player-damage feedback; strict red-free reduced gore.

**Non-Goals:**
- Dismembering torso/pelvis halves or adding ragdoll physics to living enemies (existing bone-kick, stagger, blind-flail headless AI, and death poses remain).
- Spraying environment decals from squadmate or enemy gunfire.
- Permanent baked blood textures on first-person weapons (all weapon blood is runtime-only and fades back to clean metal).

## Decisions

### D1. Shot & sever intensity scalar (`GoreIntensity`)
`fireShot` aggregates hits per body before applying gore spray, computing a normalized intensity `intensity` (`0.15` to `1.5`) per struck body from:
- Total effective damage landed across all pellets hitting that body (`totalApplied + totalCore * 0.5`, normalized against ~90 damage for a close shotgun cluster).
- Proximity factor (`1.0` inside 2 m, tapering to `0.35` beyond 10 m).
- Multipliers for weak-spot hits (`+0.25`), lethal torso blows (`+0.3`), limb severs (`>= 0.85`), and head bursts (`>= 1.1`, up to `1.5` on a close shotgun headshot).

`Humanoid.applyHit` receives per-pellet damage as before so gameplay HP/stagger rules in `BodyDamage` never change, while scaling its per-pellet droplet count, droplet speed (`0.85x` to `1.9x`), chunk count, and `woundSpurt` rate/duration by pellet damage, and emitting a blood mist puff once a body's single-shot intensity reaches `>= 0.65` (or on any sever).

*Alternatives considered:*
- Scaling purely inside `applyHit` per pellet without per-shot aggregation: 8 shotgun pellets would each fire separate uncoordinated room-ray fans and 8 separate mist puffs instead of one cohesive blast cone.

### D2. Expanded 12-cell atlas and 512-slot instanced decal ring
`BloodDecals` expands from a `4 x 2` (`1536 x 768`) atlas to a `4 x 3` (`1536 x 1152`) canvas atlas of 384 px cells:
- Cells `0..4`: `spatter_01`–`05` (radial/directional spatters)
- Cells `5..7`: `drop_01`–`03` (puddles for resting debris)
- Cells `8..10`: `leak_01`–`03` (gravity-aligned downward wall drips/streaks)
- Cell `11`: `smear_01` (elongated floor/wall fan smear)

`MAX_BLOOD_DECALS` increases from `48` to `512` (256 at first; doubled so a few heavy shotgun blasts do not erase older blood). Because `BloodDecals` is a single `InstancedMesh` over unit quads, 512 slots still cost **1 draw call** and ~44 KB of typed arrays; the extra atlas row adds ~3.1 MB GPU VRAM (with mips) loaded once at construction into the post-load baseline.

For `kind: 'drip'` (`leak_*`) on vertical wall faces, `stamp()` aligns the quad's local `-Y` with world `-Y` (with at most `+-0.08 rad` jitter) instead of applying a random `0..2pi` roll, so streaks always run downward with gravity.

### D3. Multi-ray cone & radial room projection onto walls, floors, and ceilings
Replace the single pellet-continuation wall check with a `projectBloodSpray` helper taking `{ origin, dir, intensity, mode: 'shot' | 'limbSever' | 'headBurst', world }`:
- **Reach**: `1.8 m` at low shot intensity up to `4.5 m` at peak shot intensity; `4.0 m` for limb severs; `5.0 m` for head bursts.
- **Ray pattern & caps**:
  - `shot`: primary continuation ray(s) plus a narrow exit fan (`12..32 deg` half-angle, downward-biased secondary rays so close blasts paint a directional floor splatter fan behind the target), capped at `14` decals per shot, rising to `44` for a heavy blast (intensity 1.0 and over: a close shotgun into the chest, 3-5 decals per struck point), so the wall behind a chest hit takes about three times as much blood.
  - `limbSever`: `7..10` rays in a `45 deg` cone biased along `0.65 * shotDir + 0.35 * limbOutDir`, plus 2 downward/sideways rays, capped at `12` decals.
  - `headBurst`: `12..16` rays combining a forward/upward shot cone (reaching corridor ceilings above the head) with a 360-degree horizontal/downward ring, capped at `16` decals.
- **Eligible surfaces (`sprayableSurface`)**:
  - **Vertical faces (`|normal.y| < 0.5`)**: static AABBs at least `WALL_BOX_HEIGHT` (2 m) tall, excluding `door:*` tags and `acoustic` glass partitions (preserving `gore-wall-spray D7` so handrails and counters never catch floating vertical decals). Uses `WALL_DECAL_STANDOFF` (`0.064 m`) and `clampToFace`. When `gap <= 2.2 m` and `intensity >= 0.75`, at least one wall stamp on that face uses `kind: 'drip'` (`leak_*`).
  - **Ceilings (`normal.y < -0.5`)**: static AABBs whose underside sits at least `2.1 m` above the floor (`box.min[1] >= floorY + 2.1`), excluding doors and glass, stood off by `0.008 m` below `box.min[1]` and clamped to the ceiling box face.
  - **Floors (`normal.y > 0.5`)**: either a ray hit on a floor slab AABB or intersection with `floorY(x, z)` along downward rays before any wall block, stood off `0.005 m` above the floor (or spawning a blood cloud when under standing water). Floor stamps stretch slightly (`1.0 x 1.35`) along the projected horizontal ray direction so exit sprays read as directional fans.

*Alternatives considered:*
- Allowing vertical spray on short prop AABBs (`< 2 m`): rejected in `gore-wall-spray D7` because handrail and open-frame cart AABBs do not match their visible geometry and leave floating blood squares in mid-air.

### D4. RE2-style head explosion, ragged neck stump, and physical skull fragments
1. **Dedicated `stump_head` geometry (`src/actors/bodyGeometry.ts`)**:
   Instead of calling wrist-sized `woundCap(0.05)` for `head`, `buildStumpParts` builds a dedicated `headBurstStump(radius, seed)` (`layer: 'wet'`): a wider splayed neck/lower-jaw collar (`~1.35x` neck radius), a jagged ring of 4–5 pale broken jaw/cranial-base bone shards, an exposed central cervical column/trachea stub, and 3–4 hanging dark-red tissue strips. Because it lives on `stump_head` from body construction, revealing it on head sever requires zero runtime geometry allocation or shader recompilation.
2. **Skull rupture in `Humanoid.sever('head', dirWorld, intensity)`**:
   - Full gore mode skips `buildDebris('head', ...)`—the intact head mesh is never spawned. (All head/hair sub-bones scale to `TINY` and `stump_head` turns on as today.)
   - Spawns `2..3` small jagged physical skull-and-flesh `DebrisPiece`s (procedural curved cranial-plate + wet meat clusters built from a tiny cached/merged template geometry, radius `~0.045 m`) via `gore.addDebris` at `3.5..6.2 m/s` outward/upward along the blast cone. They use the real `DebrisBackend`, bounce off walls/ceilings/benches, play `limbThud` via `ImpactAudio`, and stamp photographic landing puddles/wall spatters!
   - Emits `16..24` instanced `gore.chunks` (biased toward bone/meat), a thick `gore.mist` cloud (`radius 0.55..0.85 m`), the `headBurst` room decal spray (D3), and a high-pressure pulsing carotid `gore.spurt` on `stump_head` (`rate: 440`, `speed: 3.6`, `duration: 2.2 s`, followed by a 6 s heavy drip).
   - Because `BodyDamage` rules are untouched, a shambler decapitated by pistol rounds before its shared torso pool empties still enters `blindFlail` locomotion while its ruptured neck geyser sprays nearby walls and floors.
   - In reduced gore mode, `sever('head')` keeps today's non-detaching behavior: head goes limp and dark, no skull fragments or chunk burst, dark fluid only.
3. **Intensity-scaled limb sever velocity**:
   For arms and legs, initial debris velocity scales from `2.4 m/s` (low intensity / door chop) up to `6.5 m/s` (point-blank shotgun sever, capped at `6.5 m/s` so Rapier CCD / step thickness never tunnels through thin walls).

### D5. Wall-colliding airborne droplets + lit blood mist layer
- **Wall-colliding droplets**: `GoreSystem` accepts an optional level segment/collider probe `wallHit(x0, y0, z0, x1, y1, z1) -> { x, y, z, nx, ny, nz } | null` (backed by `CollisionWorld` AABB segment intersection, skipping doors/player-only boxes). In `updateParticles`, before committing a droplet's step `(px, py, pz) -> (x, y, z)`, if the horizontal step length is non-zero and `wallHit` reports a solid wall crossing, the droplet retires on that wall face (`landWallDrop`): 1 in `DROP_MARK_EVERY` stamps an oriented wall drop mark (stood off by `WALL_DECAL_STANDOFF` on >= 2 m boxes) so arterial neck/shoulder fountains visibly pepper adjacent walls instead of flying through them.
- **Lit blood mist (`gore-blood-mist`)**: One small `InstancedMesh` (`MAX_MIST = 16` camera-facing billboards) in `GoreSystem` using the soft lobed `cloudTexture()` alpha and a lit `MeshStandardMaterial` (`roughness: 0.9`, `depthWrite: false`, per-instance colour dark crimson `0x5e0708` or neutral `0x161616` in reduced gore). Each puff starts at `0.18 m`, expands rapidly over `0.25 s` and drifts/settles under slight drag while fading out over `1.1..1.6 s`. Included in `warmSamples()` so the first heavy shot never compiles a shader mid-frame.

### D6. GPU-only secondary body drenching (`BodyMaterials`)
To splash the victim's own upper torso/limbs and nearby enemies within `2.2 m` without cloning 512x512 canvas textures mid-combat (`stainBody` in `bodyBlood.ts` is load-time only):
- Add 2 lightweight directional drench slots to `BodyUniforms` (`uDrenchDir: Vector4[2]` storing bind-space splash direction/height + strength `w`, and `uDrenchAge: Float32Array(2)`).
- In `FRAG_WOUND` / `FRAG_ROUGH` (`src/actors/bodyMaterial.ts`), each active drench slot evaluates a high-frequency organic spatter breakup (`vBodyPos` multi-octave noise modulated by `dot(vBodyNormal, dir)` and vertical height band, skipping eyes when `uWhiteEyes > 0`), blending wet crimson (`vec3(0.20, 0.008, 0.014)`, or neutral dark grime when `uWoundDark > 0.5`) and pulling `roughnessFactor` down to `0.10` while fresh, drying to `0.55` crust over `25 s` and fading over `75..100 s`.
- When a heavy hit (`intensity >= 0.7`), limb sever, or head burst occurs at `worldPoint`, `EnemyDirector` applies a self-drench to the victim (e.g. downward over neck/shoulders/chest on a head burst) and queries active bodies (enemies and laid corpses) within `2.2 m` whose direction from `worldPoint` lies within the spray cone, applying a facing drench scaled by `(1 - dist / 2.2) * intensity`. Zero textures allocated, zero extra draw calls.

### D7. Combat sever & head-burst audio
Wire combat dismemberment audio in `enemyGame.ts` (listening to `enemy:hit` when `severed !== null`, plus `stompHit` / `npcSever` via a `gore:sever` event or callback so corpse head-stomps sound just as meaty):
- `severed === 'head'`: plays `kill_burst` layered with `kill_crunch` (rotating through its 4 variants so consecutive headshots never repeat the same crunch) at the head's world position (`gain ~0.95`, slight pitch jitter `0.94..1.06`).
- Limb sever (`arm` / `leg`): plays `kill_crunch` + `kill_tear` (falling back to procedural `fleshTear` if samples haven't settled) at the joint's world position (`gain ~0.78`).
- In reduced gore mode, volume ducks by 40% and skips `kill_burst` wet pop, keeping a muted impact thud.

### D8. Close-range visor flecks & temporary viewmodel spatter (`< 2.2 m`)
When a gore event (`intensity >= 0.65` or any sever/head burst) happens within `BLOWBACK_REACH = 2.2 m` of Jay's camera and in front of the view (`dot(viewDir, toEvent) > 0.15`), compute `blowback = clamp((1 - dist / 2.2) * intensity, 0, 1)`:
1. **Visor flecks (`src/render/visorBlood.ts` + `src/render/post.ts`)**:
   - Separate from `HitMarks` (player damage): `VisorBlood` manages up to `4` peripheral spatter clusters in `GradeEffect` (`uVisorBlood` uniforms or an extended peripheral droplet layer sampling a procedural/atlas droplet cluster mask).
   - Placed strictly outside `CLEAR_RADIUS` (`0.22` screen heights around the crosshair), biased toward the screen side/quadrant of the enemy relative to the camera view.
   - Uses `GradeEffect`'s wet UV refraction (`warp`) + glossy dark-red droplet tint (or neutral dark grey in reduced gore), pops in over `0.05 s`, beads/drains slightly downward (`v` drift), and fades out over `3.5..4.5 s` of play time.
   - Emits **no** `uHitFlash`, **no** camera flinch, **no** aim punch, **no** Jay pain VO, and **no** `VisorHud` panel tear. Cleared on `player:died`, `game:restarted`, checkpoint/save load, and title exit.
2. **Weapon & glove spatter (`src/render/viewmodel/glbWeapons.ts` + `viewmodel.ts`)**:
   - Patch `GlbWeapon`'s `MeshStandardMaterial`s via `onBeforeCompile` (`customProgramCacheKey: 'viewmodel-blood-v1'`) with per-weapon uniforms: `uVmBlood` (`0..1` coverage), `uVmWet` (`0..1` wetness), `uVmSeed` (`float` pattern offset), and `uVmDark` (`0 | 1` reduced gore).
   - Evaluates a crisp multi-scale droplet/spatter mask in model-local space (`vVmLocalPos`), weighted toward forward-facing barrel/slide/muzzle and upper glove surfaces. When `uVmBlood === 0` (at rest), the shader branch adds zero tint and zero roughness change—preserving the exact clean 2048 px metal and `weapon-viewmodels` look.
   - Close-range blowback raises `uVmBlood` (up to `1.0`), resets `uVmWet = 1.0`, and shifts `uVmSeed` slightly when starting from clean. While `uVmBlood > 0`, fresh spatter draws glossy crimson (`roughness ~0.12`, neutral dark in reduced gore), dries over `6 s`, and fades completely back to `0` by `12..14 s` of play time (cleared immediately on restart, load, or death).

### D9. One dark crimson blood palette
The first playtest read bright red. Cause: blood colours were authored two ways. Hex values (`THREE.Color`, sRGB, converted to linear) give dark maroon: droplets `#360404..#680908`, pools `#2a0305`, decal photos about `#5a0a0a`. Hand-typed shader `vec3`s are linear, so `vec3(0.24, 0.01, 0.016)` (body wound blood), `vec3(0.34, 0.05, 0.06)` (torn meat) and `vec3(0.22, ...)` (drench) display at about `#86`, `#9e` and `#82`: roughly twice as bright. The water cloud (`#8a0c0a`) is the brightest hex. All are near pure red (G about B about 0), which ACES filmic saturates toward orange.

`src/actors/bloodPalette.ts` owns every runtime blood colour as sRGB hex and exports linear `THREE.Color`s and GLSL `vec3` literals made from them, so no file types a linear blood value by hand:

| Name | sRGB | Use |
| --- | --- | --- |
| `FRESH` | `#4e0814` | wet blood: droplets (bright end), drench, viewmodel coat, visor flecks, fresh decals |
| `DEEP` | `#2e0510` | droplets (dark end), pools, drop marks, chunks |
| `DRIED` | `#240a08` | dried decals and marks, dried drench (browns: blue no longer above green) |
| `MEAT` | `#5a1420` | torn tissue and wound interiors (`bodyMaterial.ts` meat, `bodyGeometry.ts` `FLESH_RAW`/`CUT`) |
| `MIST` | `#3c0610` | blood mist and the underwater blood cloud |

Wet colours keep blue at or above green and at most half of red (crimson, not orange). Bounds, asserted in `bloodPalette.test.ts` as limits, not as the chosen values: every full-gore colour has linear relative luminance between `0.004` and `0.03` (today's wound blood is about `0.059`), red is the largest channel, and no colour is black, so blood under a white light still reads red (`infection-kills` "Blood reads red under the alarm light"). Reduced-gore greys are untouched. The exact hexes are a look choice, tuned in the browser within those bounds.

### D10. Photographic decals take their hue from the palette
The decal photos keep their shape and internal detail, but the colour comes from the palette: the fragment patch takes the texel's red channel divided by `DECAL_INK_REF` (the mean red of the source photos' opaque texels, measured once when implementing and written as a constant) as an ink amount, and draws `ink * mix(FRESH, DRIED, dry)` (D11). Reduced gore keeps its neutral grey. The atlas is not re-baked or re-encoded.

### D11. Blood dries
Runtime decals (`BloodDecals`) and drop marks go from wet to dry on play time. Each instance gets an `aBirth` float (the gore clock when stamped) and the material a `uGoreTime` uniform, so no per-frame attribute upload is needed; `BloodDecals` stops clamping age at the end of the grow-in. `dry = smoothstep(20, 120, uGoreTime - aBirth)` blends colour `FRESH -> DRIED` and roughness `0.16 -> 0.62`, and lowers the sheen of the wet rim (D12). The clock advances only with gore `update(dt)`, so it stops while paused. Decals are cleared on restart and restore as today, so drying state is not saved. Floor pools and authored level blood are unchanged.

### D12. Running drips and a wet rim
- **Drips run.** A `drip` (`leak_*`) decal is revealed top-down instead of growing from its centre: its quad is placed at full size from the first frame and the fragment discards texels below `1 - reveal` of the cell height, with `reveal` rising over a per-instance `1.5..3 s` (eased out, so it slows as it runs). Other kinds keep the radial grow-in.
- **Wet rim.** For `puddle`, `smear` and `drip` cells the fragment samples the atlas alpha at plus and minus one texel in u and v (inside the cell's inset) and bends the normal by that gradient (`normal_fragment_maps` hook), so the edge of the liquid catches room light as a raised meniscus. Spatters stay flat (their drops are too small to read). The rim strength falls with `dry`.

### D13. Head-burst hit-stop
When a player shot bursts the head of a living infected in full gore, `HitStop` (`src/game/hitStop.ts`) sets the game clock scale to `0.06` for `40 ms` of real time, then back to `1`. Rules (unit-tested as a state machine):
- It ticks on real time, so it ends even while the scaled clock is nearly stopped.
- It never starts while the game is paused, in the title, after the player dies, or while a sequence holds its own `timeScale`; and it restores the scale it found, never forcing `1` over a scripted scale.
- At most one per `0.35 s`, so a shotgun blast through two heads stops once.
- Not for corpse head-stomps, squad or enemy shots, or reduced gore.
Audio is not slowed: the head-burst sound plays through it.

## Risks / Trade-offs

- **[Darker blood can vanish in dark rooms]** -> The luminance floor (D9) and the drying target staying above it; checked by screenshot in `r10_ambush` and under the Lab B alarm light.
- **[Hit-stop reads as a frame hitch]** -> 40 ms only, never stacked, never during sequences; dropped from the change if the playtest reads it as a stutter.

- **[256 decals + 12-cell atlas adds ~3.1 MB GPU VRAM]** -> Well within `runtime-memory` post-load baseline limits (~9.4 MB total with mips vs ~6.3 MB before) and still 1 instanced draw call.
- **[Multi-ray decal projection raycasts per shot/sever]** -> At most 14–16 AABB grid raycasts on discrete trigger-pull or sever frames (`CollisionWorld.raycast` is sub-0.05 ms for 16 rays), zero per-frame raycast cost when no shot fires.
- **[Wall-colliding airborne droplets add segment checks during active spurts]** -> Only live moving droplets check `CollisionWorld`, skipped when horizontal displacement in `dt` is negligible, bounded by `MAX_PARTICLES = 1400`.
- **[Visor blowback could be misread as taking damage]** -> Mitigated by keeping the central sight area (`>= 0.22` screen heights) 100% clear, using fine droplet clusters rather than claw rakes, and never triggering edge pain-flash, flinch, pain VO, or HUD panel glitching.
- **[Overlap with unarchived `gore-wall-spray` change]** -> `gore-wall-spray` is 11/11 complete in this repo; sync or archive `gore-wall-spray` before archiving `visceral-gore-overhaul` so `blood-decals` merges cleanly without conflict.
