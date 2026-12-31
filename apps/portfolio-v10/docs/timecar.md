# Toy time machine (timecar)

Read this before changing `src/cards/timecar/`, the car's charge and departure effects, its steam bake, or the lamp flare it drives. Moved verbatim from AGENTS.md, regrouped by topic; the notes marked rejected or read-as-cheap record what not to retry. Desktop only.

## Placement and assets

`car-outline.ts` samples the unpadded photo before the bitmap closes. A neighbouring item painted over the car can receive that silhouette; items below it see the car canvas's own shadow only, never a second rounded rectangle.

The bake corrects three source-model materials before rendering: the body's ~0.19-linear grey texture is multiplied by 3 to give stainless steel its reflectance, the leather/plastic interior is non-metallic (rather than the export's ~60% metal), and the windows transmit through a light neutral tint (0.9 linear) with full opacity (rather than black transmission plus alpha blending).

These corrections belong in `render-timecar-scene.js`, not a global exposure or CSS brightness increase: the old photo was already grey outside and black in the cabin before the lamp shaded it. The material pass recognises transmission as glass independently of opacity. Regenerate the photo at both resolutions and its material map together; geometry, normals and Cycles PRT are unchanged.

Day/night car states in `e2e/visual/lamp.spec.ts` cover the lit result; the DOM car is also visible in the whole-desk overview.

Daytime relighting also divides directional PRT by the pixel's sky visibility (floored at 0.12) and does not apply sky AO to the room fill again. The photo already contains cabin occlusion; the old multiplication shadowed it twice. Directional PRT still controls self-shadowing and specular visibility, and neighbouring objects still cast receiver shadows. The Nocturne lighting is unchanged.

By day, steel's lamp diffuse rolls off near 0.4 and its specular gain is reduced before tone mapping. Compressing only the final output left broad panels flat under a close lamp. A shoulder from 0.78 toward 0.90 catches the remaining steel highlights without flattening the whole panel. The near-lamp car visual checks this separately from the resting car.

The Chromium render harness keeps its import map in `tools/render-timecar.html`. `render-timecar-scene.js` builds the model, studio and camera; `render-timecar-browser.js` renders the passes; `render-timecar-images.js` crops and encodes them. `tools/render-timecar.ts` serves all three modules alongside the model.

The toy time machine (`src/cards/timecar/`, kind `timecar`, `timecar-item`) parks below the swag collection, left of the street map, with the desk clear to its left (the Thoughts folder sits high enough for it to pass under), and is the only way into the time machine, on click or Enter (it warms the chunk on hover/focus); the canvas controls no longer carry a clock button. It is desktop only: `createCompactScene` drops it (`DESKTOP_ONLY_ITEMS`), since phones have no time machine.

Its photo (`src/assets/timecar/delorean.webp`, 3x, with a 2x sibling) and the lamp's maps beside it (`delorean-normal.webp`: desk-space normals, x right, y down the screen, z up; `delorean-material.webp`: metalness, roughness, glass) come from `node tools/render-timecar.ts <unzipped model>`, which renders Ddiaz Design's Sketchfab glTF with three.js in Chromium (`tools/render-timecar.html`): by an orthographic camera tilted 26° towards the screen's bottom (`TILT`; the shader's `VIEW` must follow it), with no perspective: a perspective camera's converging edges did not belong on the desk, stretching the frame by 1/cos 45° into the keyboard's exact oblique projection made the car look like a van, and 45°, 38° or 32° showed too much of its side, nose left, in a studio of grey walls, one far softbox and no direct light (a key light blew the roof white), with the body's half-metal paint made steel.

A straight-down shot was too hard to recognise.

Under the lamp `LitCar` (`car-renderer.ts`, `car-shader.wgsl`) relights the photo with Cycles Precomputed Radiance Transfer (PRT) from `delorean-prt.avif` alongside GGX highlights and a brushed-steel sheen from `delorean-normal.webp` and `delorean-material.webp`, and draws its contact and body shadows from its silhouette; `delorean.webp`, `delorean-normal.webp`, and `delorean-material.webp` are padded with transparent texels, because the car fills its photo and wide shadow taps read the clamped edge of coarse mip levels as stepped blocks.

By night the tube lights the side of the car that faces it: `carEdgeLitDistance` measures how far a point lies inside the silhouette towards the tube, in whole steps and then halved down to a fifth of a px (steps alone drew the outline over the hood again and again, like contours), and a soft line marks the silhouette itself. Keep that line dim and about 2px wide: bright and 1px, it was a chalk outline. The light is the mean of five parallel rays (`carEdgeLight`): along a single one, each texel's step in the outline was drawn right across the hood as a stripe. A blurrier outline instead of the rays left slanted ridges.

`delorean-prt.avif` comes from `blender --background --factory-startup --python tools/render-car-prt.py -- <out dir> --model <scene.gltf> --sheet src/assets/timecar/delorean-prt.avif [--cpu]`, which renders the real model in Cycles (neutral 0.80 matte clay preserving alpha cutouts and translucent glass, smooth geometric normals, over a camera-invisible matte desk bounce plane at `z = 0`) into a grayscale strip (single-channel luma avoids chroma subsampling bleed; encoded with SVT-AV1 CRF 20 for ~35–40% smaller download and equal/faster decode than WebP): six directional sun lights spaced every 60° in desk azimuth at 32° elevation, one zenith light, and one upper-hemisphere ambient sky pass, sqrt-encoded over `MAX_IRRADIANCE = 1.35` with 2 px edge dilation.

`car-renderer.ts` unpacks the tiles into a layered `rgba8unorm` texture array (below); `car-shader.wgsl` linearly interpolates the spherical wedge for the desk lamp and for the car's own glow lights (`glowA`, `glowB`), derives directional self-shadowing visibility to occlude GGX specular/sheen behind solid panels, and rolls off bright highlights above `0.85` to preserve brushed-steel grain.

The strip now has 15 tiles (2026-12): the eight above, then the same six azimuths at a grazing 10° (`low0..5`), then the surface's height above the desk (`height`: a Cycles emission override of world z, linear over 80 local px, not sqrt-encoded; 46.4px is its coverage-weighted mean). `car-renderer-textures.ts` unpacks it into a 4-layer array (ring, ring + zenith + sky, low ring, low ring + height).

`prtAt` interpolates azimuth on both rings, then between the 10° and 32° rings by elevation, then up to zenith: below 32° it used to reuse the 32° ring, which cannot know the shadows a grazing light opens, and Nocturne's horizon strip sits at 10-20° for most of the desk.

The shader reads the height per pixel, scaled so its mean stays `surfaceHeight` (24, which the shadow proxies and the existing tuning assume), for the lamp and glow directions, glow fall-off, receiver shadows, the Nocturne strip taps, the clay pass and the height pass: the roof now sits above the hood and the wheels near the desk instead of one plane.

By day the lamp's diffuse is shaded against what the bare desk gets from the same direction (`deskIrradiance`, `PRT_CLAY_ALBEDO * max(l.z, 0.25)`) and distance only softens it (`mix(0.45, 1, falloff)`): it used raw irradiance times the full falloff, under a room overlay that already dims everything away from the lamp, so with the pointer elsewhere the hood sat near 80/255 (73 once the low ring let grazing light fall further), while the paper surfaces, shaded relative to the desk, stayed bright.

The model's steel texture is mottled (~3% blotches a few texels wide): flat steel panels take the albedo from the 2.8 mip level with a wider bilateral window (0.09-0.2 instead of 0.035-0.10, which kept the brightest blotches as edges), and from the 4.2 level where the two coarse levels agree; the normals keep the old window.

## Hover, charge and click

`FluxCharge` mounts `charge-runtime` in an effect; `charge-lifecycle` quenches obscured effects and cleans up on unmount. `charge-loop` owns the animation RAF, and `charge-frame` coordinates simulation, 2D painting, shader rendering, body transforms and lighting. `charge-assets` loads `TripRenderer` lazily and destroys late arrivals after disposal; the renderer releases its WebGL resources and steam-upload RAF on destruction.

Resting the pointer on it (or focusing it from the keyboard: `:focus-visible`, and not the focus the browser hands back when the tab returns, which charged it wherever the pointer was) charges it up, and a click sends it off, after the film (`FluxCharge` in `flux-charge.tsx`, timing in `src/lib/time-machine/flux-charge.ts`). The effect is its own chunk, loaded on the first hover or focus; a click before it loads waits for it, the car charging as soon as it can (`departure-waits.ts`; opening at once skipped the whole way in). Only with reduced motion, or if it cannot load, does a click open the time machine directly.

Charging follows the film: the energy comes only from the flux hardware, never bare panels.

Over `CHARGE_SECONDS` it lights up as the film's car does: bands of light along the emitter round its nose, down both sides, over the roof and on to the tail.

They are the tubes and cables the photo really has there (`src/lib/time-machine/timecar-tubes.ts`, traced on the photo and raycast onto the mesh for their depth), drawn as light by `charge-emission.ts` (`charge-glow.glsl`) in their own WebGL2 canvas over the car.

`src/lib/time-machine/tube-light.glsl` is what makes them film rather than vector art: each group strikes at its own charge, stuttering like a fluorescent tube (`getStrike`), carries an uneven current with surges running to the nose, burns out to white through a film curve (`burnOut`: blue goes first) inside a wide haze, throws plasma off the nose in boiling tongues and leaps in short bolts.

The steel takes their light through the photo, so the car looks lit, not painted on. Flat strokes along the coil pixels, with glints and micro-arcs, read as a crude 2D animation and are gone. The 3D car wears the very same tubes from the same file and by the same clock ("The car's journey" in `docs/time-machine.md`).

The front bumper's level (`getBumperLevel`) lights early in the charge and burns full as it drives; it washes the hood's leading edge in the body light. The whole car shakes as one, by the clock alone (`src/lib/rumble.ts`): a few steady beats that drift in and out of step, moving the body and every canvas over it by the same transform. Random offsets per frame, applied to some layers and not to others, read as parts rattling loose.

What lies in its way is thrown aside as it charges (`desk-parting.ts`, `desk-parting-lane.ts`): across the lane by the shorter way, turning about where it was pushed, and back again at once when the car is let go. On a journey the time machine moves them (`desk-lane.ts`): each goes back as the car's tail passes it, not when the desk is given back.

`desk-pose.ts` is the only writer of their transforms; two of them left the items where they were thrown. They used to wait for the dark to lift and for the whole thaw, seconds in all. The way home is cleared the same way, only behind the car's spot and only while the car goes by. Dragged elsewhere while charged, it clears its way anew from there (`car-place.ts`).

Only once nothing lies on it does the car rise over the dimmed desk; let go, it goes back under at `ROOM_DIM.lowerLevel`, so that its neighbours can slide back onto it. That does not show because the car over the dark is shaded by the same function as the desk under it (`room-dark.glsl`). Raised, it is over every item for the lamp's shadows too (`desk-proxies-order.ts`).

The dimming is one dithered canvas (`charge-shade.ts`): several translucent layers, each rounded to 8 bits, showed as bands on the pale desk.

At the click the time machine holds it as it is and fades it as the road's own dark comes down (`src/lib/desk/desk-stage.ts`), since both at once turned the shadows black for a moment; let go of, the canvas gets its opacity back, or no charge after the first journey dims anything. Home but still thawing (`isCarHome`), the car charges again at the first real move over it.

The haze round the tubes adds light, with next to no alpha. A canvas pixel with colour but an alpha that rounds to 0 loses that colour when the browser converts it for a wide-gamut screen, and the haze ended in a hard outline there, like a bubble round the car; on an sRGB screen there is nothing to see. `charge-glow.glsl` and `journey/tubes.glsl` keep an alpha of at least 1/255 wherever there is light. Check with Chromium's `--force-color-profile=display-p3-d65`.

Focus restored to it on return does not charge it again.

While it charges the camera leans in on it (`src/lib/desk/desk-lean.ts`; "The car's journey" in `docs/time-machine.md`). No light gathers ahead of the parked car: a ball that formed there on hover was gone at the click, when the 3D car took over, and in the film it only comes with speed. The charge stays in the car: conduits, bumper, sparks, and its light on the desk ahead of the nose (`CHARGE_LIGHT`).

### The light ahead of the car

This is the departure on the desk, for when the 3D car cannot run; the journey draws its own (`getPlasma` in `journey/spark.glsl`), which grows from the bumper into the slice.

The light ahead is not a ball (`plasmaFront` in the trip shader): a tall oval, taller than the car once grown (`plasmaGirth` wide, about 2.7 times as tall), high-energy plasma rather than a flame: an overexposed white core with a crisp edge, a body of bright cells boiling fast in every direction, thin filaments writhing round the core (ridged noise in swirled coordinates) and a tight saturated blue halo (a soft violet haze with lobes licking back read as a gas burner), riding `orbLeadPx` ahead of the nose and a little above the car's middle (`ORB_Y`, shared by the shader and `flux-charge.tsx`). As the car speeds up (`carSpeed`, from the streak's reach) it is pressed flat ahead and drawn into a wake that runs onto the bumper, with a soft band of light filling the gap to the nose (`bridge`).

It is fed by faint filaments from the bumper (`SLICE_BOLTS`; cyan at the bumper with a magenta sheath fading in towards the light) and by the conduits' motes (`MOTES`, `MOTE_LOOK`), comets with a white spine in a blue or violet sheath and an elongated white head, which fly a bowed curve round the body's side into it, gathering pace (`getMotePoint`), and keep their light all the way in (motes that faded short of it read as dying on the hood). They start from the conduit px nearest the body's side of a few picked, since most conduit px are in the band across the back and motes from its middle crossed the hood as lines. Each one that lands makes the light swell (`charge-surge.ts`).

Rejected: Gaussian rings round a white dot (a static sticker), a white disc in isotropic noise with forks (a marble in a puffball inside a spider web), metaball lobes with spikes (a starburst), a smooth bow shock (a jellyfish bell), and any gap kept clear before the bumper (a wall between the car and its light), and streamers sweeping back along the car's sides (whiskers). Sparks popping round it (one random point per 5px cell) were cut: they lined up in a grid of dots and read as cheap.

It shows at once and grows with `uOrb`; fading it in with its growth left a faint wisp. The bumper's filaments are three faint ones spread over its height; eight converging on one point read as a cage.

## The 3D car

A click hands the car to the time machine, which drives it through the slice in 3D and brings it back (`use-timecar-trip.ts`; "The car's journey" in `docs/time-machine.md`). It waits up to `LAYER_WAIT_MS` for that, charging meanwhile; the Departure and Arrival below are what plays without it. Driven home, the card starts its arrival at the moment the car has stopped (`arrivedMs`), so only the thaw, the vapour and the steam play on the desk.

`src/assets/timecar/delorean-mesh.bin` (about 960 KB gzipped, fetched with the time machine), `delorean-color.webp` and `delorean-facing.webp` (about 450 and 690 KB) are baked from the same model as the photo: `blender --background --factory-startup --python tools/bake-timecar-mesh.py -- <model>/scene.gltf src/assets/timecar` (`--draft` for a small atlas; two to three minutes in full).

The mesh keeps 64,600 of the 462,000 triangles, all of the tyres' tread and wall (`WHEEL_KEEP`: thinned with the rest, the wheels had corners), the cabin among them and the windows last, since they are drawn after the rest (`glassFrom`), and carries metalness, roughness, wide occlusion and what glows per vertex.

The occlusion is `tools/timecar_shade.py`'s, which the bake calls last. A thinned panel has few vertices, and blending between them smeared the shade under the sills and along the wings, so it splits the sides whose middle the blend gets wrong, the worst first, up to `EXTRA` triangles. On what can be seen of the car (wheels and windows aside) the mean error fell from 0.116 to 0.043 for 24 KB; 14,000 extra triangles instead of 3,000 brought it to 0.033 for 113 KB, and even those were hard to see in the journey. It also runs alone on a mesh fresh from the bake, and leaves the shape and the atlas as they are, so the two sheets need no new bake.

The two sheets are one 2048 px atlas baked part by part from the model before it was thinned: its colour, with the shade in its narrow gaps, and which way it faces in the car's own frame. Colour per vertex smeared the seams, the wires and the reactor. The wheels' faces have their own (`wheel.webp`, from `tools/bake-timecar-wheel.py`). `journey/car-mesh.ts` unpacks the mesh, `journey/car-atlas.ts` loads the atlas.

## Departure

Departure (`DEPARTURE`): the charge surges, the nose squats as it launches (`getLaunchLift`; pitch is a `skewY` about the car's middle, with a fraction-of-a-px road shake while it moves, since a car that only translated read as a sticker), and it launches hard to the left over a long run-up (`getDriveOffset`, distance as time to `drivePower`; a short lurch had no room for the build-up, and a steeper curve over a longer drive felt held back, then rammed through), its conduits pulsing forward and shedding motes into the ball fastest (`MOTES.drive`). The conduits carry the charge: they add light (`lighter`) in a halo and a wide bloom.

### The slice (the tear)

Energy gathers ahead of it as it goes: a ball of light rides `orbLeadPx` ahead of the nose, growing (`getOrb`), with the bumper's filaments and the motes pouring into it, until it stops where the slice opens (`getSliceTimes`, `opensAt`) and is squeezed into the slice over `SLICE_OPEN_MS` (`uOrb`, `squeeze`, `timeSlice`): the oval narrows and stretches up and down while the tear grows inside it from the oval's own height (a line appearing from nothing read as stuck on), into a tear far taller than the car, a white-hot lens widest across the car with a shivering edge, a cyan sheath and a churning cobalt and violet halo, running on past its ends as fading hairlines, bowed round the car (`tearLine`), with the bolts still feeding it and plasma ribbons whipping back over the body (only over it: ribbons past the car read as loose strings).

The car is consumed by it front to back rather than cut off: the shader cuts it along the same wavering, bowed `tearLine` (`shown()`, `uClip`), stretches its last px into the tear (`tearPull`), burns them white, flushes cyan behind and draws them out in streaks; the 2D canvas fades its bolts into the slice through a gradient `mask-image` (`CUT_FEATHER_PX`). A slit as tall as the car, a straight cut with a glowing ruled edge and a glow ending on a box (an early return, or the canvas edge) read as crude Flash animation, so every glow in `rift()` is faded out by a window well inside the canvas. The DOM body keeps its `clip-path: inset()` only for when the shader is missing; at speed the shader draws the car.

As the tail clears (`goneAt`, `DRIVE_END_MS`, 1160ms) the tear pinches shut from its ends and goes out in one small flash (a big round one read as a lens flare). The time machine pulls back 420ms later (`OPEN_MS`, 1580ms from departure): the flash is clear, the fire is still at full height, and the closest flames start turning cobalt during the zoom.

## Fire trails

The fire erupts at the slice when the rear tyres cross it (`igniteAt`) and races on ahead at `fireSpeed` (`getFirePass`) for as far as the screen's left edge plus `OFFSCREEN_PX` (`measureFireLength`, capped at `MAX_FIRE_PX`), the twin trails the car left in the past; behind the slice there are only short burnout rubber marks and tyre smoke, since long even rubber lines read as rails. The trails throw a faint warm light, smoke, and fade into scorch marks while the time machine opens (visible in the shrinking present window). Each departure's trails keep their own clock (up to `MAX_TRAILS`), so they burn on through the return and the next trip rather than vanishing when the car comes back; the car standing on the desk hides the trails under it.

Trails stay on the desk where they were burnt: each departure anchors them to where the car stood (`measureDeskPoint`, the car's middle against the camera's content element, so panning and zooming do not move it), and when the car is dragged the shader shifts them back (`uTrailShift`) and the canvas grows to cover the car and every set of trails (`getBounds`).

## Arrival

The card tracks the trip (`parked`, `departing`, `away`, `returning`). `timeMachineReturning` starts the return at camera scale 0.68, ahead of landing and independent of the toolbar. Two flashes ignite on the approaching desk (0 and 190ms); the third at 380ms and the car's appearance at 390ms fall around the camera's landing tail.

These are three escalating flashes at the exit plane, `slidePx` to the right of its spot (`flashesMs`, each a white core in a ragged corona with a short soft bloom, gone within a fraction of a second: lingering flashes read as clouds), each throwing radial forks on the 2D canvas that reach past the core (`FLASH_FORKS`: forks inside the white core read as pen lines).

The car bursts out front first, clipped at the exit plane, still heading left at speed with its headlamps and brake lights on (`LAMPS`: each a white-hot filament in blooms with an inverse-square falloff, lighting the steel around it; pools of light on the daylit desk could only tint it and read as flat cut-outs), lit until well after it stops, braking over `slidePx` to a stop on its spot with skid marks from the exit, its nose diving and springing back `reboundPx` (`getArrivalOffset`, `getArrivalLift`), iced over and thawing as cold-soaked metal does in warm humid air (`ice` in the trip shader, `getFrost`, `thawFromMs`, `thawMs`): hoar frost thickest and longest in the middle of the big flat panels, which hold the cold, while thin trim, edges, seams, tyres and the reactor and vents clear first, and glass is frosted all over, thinner.

### Frost and thaw

Each spot goes through the real stages: dry white crystals that blur the car under them and let its grain through, translucent slush (the white goes before the ice does), a water film that darkens the steel coolly, and beads with a faint dark rim that dry off. The melt starts at the warm edges soon after landing and eats steadily inward in wide soft fronts, in blotches 28 px and clusters 6 px across, in the car's own px so it rides with the car as it slides.

Frost that held out longest along the photo's edges left a wireframe of the car once its panels had cleared; edges read from the sharp photo cleared every 1 px seam at once, like a pencil sketch, so busy detail is read from blurred levels; a late start with narrow fronts held the hood frozen, then cleared it within a second; lone white px as beads read as dust and pouring cold vapour off its body while its rear vents blow heavy steam.

## Steam (Blender and Modal)

Both are simulated and rendered in Blender (`tools/render-steam.py`, Mantaflow smoke, Cycles on the GPU), around the real model: the Sketchfab glTF that the photo was rendered from (pass its unzipped `scene.gltf` with `--model`; it is not in the repo), at its real 4.216 m, `PX_PER_M` 57.3 and placed so its projection matches the photo's opaque box to a pixel (check with a flat render from the photo's camera after changing either). The car is a holdout that casts no shadow, so steam behind it is hidden and steam over its edges shows; its voxel remesh is the obstacle and, a skin just outside it, the cold vapour's source; the vents' emitters sit just behind their grilles, since inside the obstacle they emit nothing.

The steam is relightable: each frame is rendered three times, each lit by one sun (`LIGHTS`, azimuths 135°, 255° and 15° anticlockwise from screen right, `LIGHT_ELEVATION` 35°) plus the same soft sky, and the pack stores their luma in R, G and B with coverage in A.

The shader (`steamShares`) weighs the three by where the light comes from, in linear light: under the desk lamp from the lamp's position (`uLamp`, client px turned into the car's px by `measureLamp`, height from `getLampConfig`), so the steam's lit side and shadow follow the pointer; in daylight pass a alone, the designed top-left light.

At night (`uNight`) it comes from the glowing tube at the lower left (`NIGHT_AZIMUTH`), and steam, vapour and ice alike are only as white as the paper there (`NIGHT_WHITE`), their shaded side well under it: lit as by day, they flashed white as the 3D car handed over. The simulated box cut the cloud off in a straight line, so it thins out over the sheet's rim (`STEAM_RIM`).

The desk is not a shadow catcher: the shader casts the steam's shadow itself from its coverage (`steamShadow`), offset away from the light by the steam's lift over the lamp's height and foreshortened by the camera's tilt, softened, kept close (at most 90px off) and faint (13%): a darker shadow thrown 180px away read as a dirty patch of its own.

Frames are packed `COLS` by `ROWS` into `src/assets/timecar/steam.webp` and played by the trip shader (`sheetSteam`) at `STEAM_SHEET.fps`, crossfading neighbouring frames, each sampled inside its own cell; `STEAM_SHEET` (frames, fps, grid, `region`) and the shader's `STEAM_FPS` must match the script. The sheet is decoded off the main thread when the car leaves (`createImageBitmap`, one premultiplied bitmap per row of frames) and goes to the GPU a row an animation frame (about 1 ms each; the whole sheet in one `texImage2D` held a frame for 30-70 ms), starting `STEAM_UPLOAD_DELAY_MS` after the car is away, or on return if that comes first.

Bake on Modal, not the laptop (a full bake took about half an hour of all the M3's cores): `modal run tools/modal-steam.py --model <unzipped model dir> [--preview] [--render-only] [--out <dir>]` bakes on 32 CPU cores, renders the passes on L4 GPUs (OptiX) ten frames per container in parallel, packs, and writes `steam.webp` into `src/assets/timecar/` (not for `--preview`), keeping the cache on the `steam` volume.

Mantaflow does not work on the volume's network mount, so each container bakes or renders on its local disk and copies; a domain built afresh, or one whose `cache_directory` is set again, renders an empty cache, so `--render` (`--render-only` on Modal) opens the bake's saved `scene.blend` (its cache path is relative) and resets only the device, quality and light (`light()`: `--sun`, `--sky`, `--exposure`, passed through Modal's `--light`): relighting costs a GPU render, about 20 minutes, while material changes need a new bake.

`--probe "30;--sun 3 --sky 0.55|30;--sun 4 --sky 0.3"` renders single frames of the saved bake under each variant, one container each, to compare before a full render. Keep the sun strong against a dim sky (3 against 0.55): a bright sky lit the cloud from everywhere, and the three passes came out the same flat white, with nothing for the lamp to move. `--pack` only repacks, and the pack feathers the steam out over `FEATHER_PX` at the frame's edges, which the late steam outgrows.

Until it is uploaded, or without it, the shader's procedural steam (`ventSteam`, `vapourSkirt`) stands in: metaball puffs lit from the top left, each thrown its own distance and drifting on, with the noise eating in from the rim (puffs that all stopped at one reach, or noise added past the rim, stood the cloud's edge up as a wall).

## Room dimming and lamp flare

The light ahead and the slice are light, not paint (`glow()` in the trip shader): mostly added to what is under them, which the dark room leaves room for. Painted `over` at their own opacity, their halos tinted the desk a flat blue and the white heart sat on a near-white pool.

`plasmaFront` is an electrical discharge: a small white-hot heart with a roiling edge and a hard cyan rim, light falling off it as an inverse square (a Gaussian body made the earlier one a soft cyan egg, and filaments swirled through fbm read as soap film), and forked lightning (`bolt()`, `strikeLife()`): hairline bolts rooted at the heart that wander more the further they go, each with one shorter fork, striking 9 to 15 times a second on a new path, bright as they strike and gone within a few frames, some strikes missing so it does not tick.

Standing, they reach all round; at speed they sweep back onto the car. `timeSlice` keeps its lens, hairlines and knots, and lights the desk as a line source: deep blue turning violet far out, cyan close in, thin rays that each last a frame or two at their own length (broad even rays read as scan lines ruled across the screen), and bolts jumping off it to either side.

The desk the plasma lights stays well under white (`ROOM_DIM.poolMax` 0.42, and a more saturated, fainter `PLASMA_LIGHT`), so the heart has something to stand out from.

The trails' flames are simulated too (`tools/render-fire.py`, Mantaflow fire, Cycles): a line of burning fuel a tyre's tread wide, seen by the photo's camera, rendered as its heat alone and packed `COLS` by `ROWS` into `src/assets/timecar/fire.webp` (`FIRE_SHEET`, which must match the script; the shader's `FIRE_FPS` too).

It needs no car model and no light, so it bakes on a laptop in a few minutes: `blender --background --factory-startup --python tools/render-fire.py -- <out dir>` (`--preview` for one coarse frame, `--pack --gain <n>` to repack brighter or dimmer).

The sheet loops (its last `BLEND` frames are cross-faded into its first) but does not tile, so the shader (`sheetFire`) lays two copies half a tile apart, each tile at its own point in the loop, and cross-fades them, letting the hotter lead so the blend does not grey the fire.

The shader still colours it (`fireColor`: the film's white heart, pale gold and cobalt roots, turning blue as it dies), scales it down as it dies and up where it flares, and keeps the blue roots to the fuel line: the sheet's cool fringe is all round each flame. The fbm flames stay as the stand-in until the sheet is on the GPU.

Fuel lying in the solver's outermost cells (its walls) burns nothing: the domain reaches below the desk. A moving cloud texture starves and feeds stretches of the line; with even fuel it stood as a wall.

The departure takes `driveMs` 1000 from `driveFromMs` 160 (`drivePower` 1.7), and the light squeezes into the slice over `SLICE_OPEN_MS` 220: at 560 from 45 the whole departure was over in a blink and the slice stood for about 150ms.

While it charges and leaves, while its flames burn, and through the flashes of its return (`returnMs`), the room goes dark: `ROOM_DIM`, to `outer` (0.9) in a cool night tone, `parked` of that at full charge while the car still stands.

On a white desk nothing outshines the page: with the earlier gentle dim (`outer` 0.3, clear for 240px round the car, eased in over 0.9s, so barely there during the 0.6s drive) the plasma, the slice and the fire were pale tints, and the fire read as crumbs.

One canvas in the desk's own host makes the dark, under the car alone (`charge-shade.ts`, `charge-shade.glsl`): the far room, the pool of clear desk and the charge's light on it are worked out together in floats and dithered once on the way to 8 bits. The pool is as open as the plasma is bright, and `carPool` open for the car standing on the desk.

A pool left open where the car had stood read as a spotlight on bare desk. It covers the view with a little to spare, moves with the desk, holds at most `MAX_PIXELS`, and draws only when something changed. After the return's flashes the light comes back up over `outSeconds` as the steam pours.

The car's button shows no focus ring mid-trip: focus comes back to it as it lands, and the ring boxed it in through the arrival. The flames are taller with the dark (`reach`, `spread` in `trail()`).

The plasma is a brighter lamp, and the room answers its instability: one pulse (`getPulse`: a flicker between 0.88 and 1.12 held 30-100ms, `PLASMA_FLICKER`, swelling a little as motes land) drives the shader's glow (`uImpact.y`; the white heart stays steady), the car's body light, a cyan wash of light on the desk round it (`uGlow` in the shade, placed each frame on the light, the slice or the arrival's flashes) and the dim's clear pool, which follows the plasma and grows and breathes with it .

Under the desk lamp `setLampFlare` (`desk-lamp.ts`) moves the room's light from the lamp onto the plasma by its strength (`weight`, `PLASMA_LAMP`), unsmoothed, so every shadow and lit surface turns away from it, and `getLampIntensity` deepens the DOM casters' shadows with its `brightness` (`FLARE_SHADOW_GAIN`), to a common darkness: `getShadowDepth` takes the larger of a caster's own depth and the intensity rather than their product, since a folder's `LAMP_DEPTH.folder` 1.6 times the full flare's 3 made Thoughts' shadow a near-black slab, which carries the flicker: a light jittering in place counted as a sweeping lamp and sent every lit surface to half resolution and back.

Lit surfaces pace their resolution by the hand's lamp (`getLampPointer`), not the light, and keep full resolution while the lamp glides back after a pause (`isLampCatchingUp`); both had reallocated every canvas on the desk around the trip.

The pointer usually rests on the car, so moving the light alone barely showed; the deeper shadows are what read. `ROOM_DIM` uses `rgb(6, 8, 16)` at up to 0.9 opacity and starts easing out at the pullback (`liftSeconds` 0.3), so the live `Now` window returns to normal light while its fire subsides. The lamp itself stays paused with the canvas scaled: the shade can still follow the car, but does not feed scaled coordinates to `setLampFlare`. Keep the light's effect local or physical: a black veil over the whole page sagging with the lamp's power darkened the plasma too, and pulsing the dim's opacity changed the far room most and the lit desk not at all; both read as a crude global mask.

The car's wrapper rises above the desk with `data-time-travel` (`src/index.css`) while it travels and lands, so the dim and the cards beside it never cut its steam off.

## Body light bake

The light the charge throws on the car's own body is baked from the model, not painted: `tools/render-carlight.py` (run on Modal with `modal run tools/modal-steam.py::carlight`, about a minute of one GPU) renders the model through the photo's camera in a black room, lit by one light at a time, into grey tiles in `src/assets/timecar/car-light.avif` (`CAR_LIGHT`, `CAR_LIGHT_TILES`, SVT-AV1 CRF 20): the ball of light at four distances ahead of the nose (`orbAhead`; slid along the camera's line of sight to above the hood, since level with the bumper it lit only the bumper's edge), the slice and the exit at five cuts each (`sliceAt`, `exitAt`), and bolts round the front or rear half (`rimFront`, `rimRear`). The model's emission is off (the page draws the conduits) and the paint made steel, as in the photo.

For a cut the model's materials turn transparent past it (`add_cut`), so the light standing in the cut lights what is left and shines through what is gone; the page uses only maps whose own cut the screen's clip already hides (`getCutBlend`), since blending maps with different cuts showed their cut edges as steps.

`FluxCharge` splits the tiles a frame at a time into canvases of their tint with the light as alpha (`loadCarLight`) and lays them over the photo in `drawBodyLight`: ball-of-light maps blend by distance (`getLightBlend`), rim maps by the bolts on each half (`RIM_BOLTS`), at `CAR_LIGHT_GAIN` (full strength washed the car out pale), with radial glows standing in until they load. The ball of light and the slice read on the white desk by saturated cobalt and cyan close round their white heart: light cannot outshine a white desk, and the earlier pale halo read as haze.

Under the desk lamp the effect also lights the WebGPU car (`car-glow.ts`, a plain object the card shares with `LitCar` and `FluxCharge`): the bolts' cold light from where they are, the ball of light, the slice and the landing flash, and the warm light of the trail burning just ahead of or behind it, each a small nearby source with the lamp's GGX highlights in `car-shader.wgsl`; `LitCar` reports their values through `step`, so they redraw it as a lamp move does.

While the car moves fast the shader draws it as the shutter would see it (`smearedCar`: its photo averaged over the last `SHUTTER_MS` of travel, from `getVelocity`, with a smeared shadow) and the DOM car fades out between `BLUR_SHARE_PX` streak lengths, so it streaks instead of strobing tens of px a frame.

## Canvases and shaders

### Canvases and frame loop

The trip's WebGL canvas only grows (`reserve` in `trip-renderer.ts`, with headroom) and frames draw into its bottom-left corner. It reserves the return while the car charges (`reserveEarly` in `charge-simulation.ts`, once the renderer is there), and again alongside the departing fire's backing growth in case the visitor closes before the usual reservation while away (with the steam's upload).

Resizing a WebGL canvas waits on the GPU: growing it as the car landed, with the lamp relighting the desk, held the main thread for 70 ms. Its shader compiles with `KHR_parallel_shader_compile`, polled a frame at a time: asking for its status at once blocked the first hover for 30 ms.

A GPU makes a shader ready at its first draw, though, and the first the trip shader is asked for after a journey is the car's landing: on a first visit all of it held that up for 600 ms. So it is built twice, the second time with only what a car on its spot needs (`THAW` in the shader, `isThawing` in `trip-programs.ts`), which takes about 80. Whatever the parked car shows has to be in both (`thawing()`).

Two canvases sit over the car (`MARGIN` 130px around it), with a frame loop only while something moves.

The charge (micro-arcs, the bumper and its filaments, motes, conduits, glints, lamps, the arrival's forks and landing bolts) is 2D and rides along with the car: glows are stacked translucent strokes, because canvas `shadowBlur` on each stroke halved the frame rate at full charge (60 to 30fps in Chrome on an M3 at 2x).

### The trip shader and the flames

The trip is a WebGL2 fragment shader under it, whose canvas covers the car's margin and every set of trails (`getBounds`) (`trip-shader.glsl`, `trip-renderer.ts`, imported once the photo's outline has loaded; without WebGL2 the car still leaves and returns, without fire): flames seen from above: a seething sheet of domain-warped fbm over each track, wider where it burns harder, licking up the screen and curling a few px down it (a straight lower edge read as a strip laid on the desk), inside an envelope (noise past it stood flames up as specks all over the desk).

They are the film's colours, a white heart and pale gold with cobalt roots (generic orange read as a campfire); the roots are light and thin, since a dark cobalt at low alpha read as purple dirt. They flare where they erupt, grow in over a ragged run (a cut start read as a bug), turn blue as they die (`getFlameBlue`) and leave white smoke, lit from under.

The char they leave wanders, swells and blisters inside a soft soot shadow, with smouldering specks, rather than two ruled lines.

Then embers, the arrival's flashes, ice and vapour, at `SHADER_DENSITY` (0.75 canvas px per CSS px). Its photo texture is padded with transparent texels (`TEXTURE_PAD`): coarse mip reads past the car's clamped edge smeared stripes across the canvas. The shader mirrors the drive and burn curves in `src/lib/time-machine/flux-charge.ts` through uniforms. Smoke is a veil while the flames burn (heavier smoke hid the fire and read as soot) and thickens as they die. The tracks are a tyre's tread wide (`TRACK_HALF`).

The launch rubber behind the slice darkens in over a ragged run behind the parked tyre and breaks into tread streaks within a car length: a blunt dark cap read as a cut edge and a long even line as rails. Side-on flames grown from one baseline read as a pasted strip, a thin line as a pen stroke, noise varying fast along the track as a barcode, and noise strands as wool.

`patch` is a reserved word in GLSL ES 3.0, and the renderer swallows compile errors, so a shader that fails shows nothing at all.

## Rejected approaches and notes

There is no glow under the car: a blue halo read as cheap. The trip follows the film's shots rather than inventing its own; Gemini (through the Copilot CLI, `gemini-4-argon` at high effort) reviewed filmed contact sheets against the film, and sparks, shock wave rings, diffraction starbursts, long anamorphic streaks, a whiteout as the car vanished and a car that simply slid off screen were all cut as not in it.

An earlier return that collapsed out of a line of light read as childish.

Hand-drawn 2D flames and a noise dissolve of the photo (which broke into blocks) read as cheap.

## Testing and performance

Playwright screenshots taken right after the click can show stale canvases; film the car with a CDP screencast. Holding 60fps through the drive, the trails and the return in Chrome on an M3 at 2x; opening the time machine costs its own two or three late frames either way.
