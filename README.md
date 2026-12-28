# OUT OF SCALE — v0.9 / Please touch

A lightweight portfolio for Sun Cho. The existing Gallery and image-led project stories are preserved. Interactive now uses a real 3D scene with six rooms and procedural props. English is the current UI language; Korean is planned.

## Run
- Open `index.html` in Chrome, Edge or Firefox, or use the single-file `out_of_scale_v08.html` supplied separately.
- For development, from this folder run `python -m http.server 8000` and open `http://localhost:8000`.
- No npm installation or external 3D runtime is required. The existing optional Google Fonts stylesheet needs a network connection; a system font fallback is provided.
- Static hosting (e.g. GitHub Pages) is supported by the hash-based page routes. There is no backend.

## Explore
- Select Interactive (Gallery remains the initial view during development).
- Drag to orbit, wheel/pinch or +/- to zoom. Keyboard arrows and +/- also work when the canvas is focused.
- Select a room label or its floor to focus the camera. Project labels open the project page; clicking a physical prop operates it (see v0.8 / v0.9 below). Overview resets the camera.
- Returning from a project restores the previous room and camera state during the current page session.
- Light/Dark/System changes both UI and scene lighting. All projects and Saved switch back to the relevant gallery filter.
- Rendered / Normals / Unlit switch the actual shading mode.

## Source
- `projects.js`: shared project data and story blocks; `priority` controls gallery order.
- `app.js`: gallery, theme, bookmarks, page navigation and renderer lifecycle.
- `scene.js`: camera math, procedural 3D mesh construction, WebGL shaders, Canvas CPU fallback, picking and projected labels. Room geometry is in `plans`; props are defined by `prop()` with a project ID, or `null` for a standalone prop that only has its own interaction. Room lists use the shared project categories; new projects in existing categories appear in the room list automatically, but new unique 3D props require scene edits.
- `face/`: the Research room bust, Éliane, drawn from her own GLB files: `glb.js` (glTF 2.0 binary reader that keeps vertex order), `assets.js` (lazy loading, caches, GPU upload), `lod.js` (level of detail from on-screen size) and `render.js` (her WebGL program and the face pipeline stages). Loaded before `scene.js`.
- `assets/models/eliane/`: LOD0, LOD1, LOD2 and Papercraft GLB files, the landmark and marker table and `CREDITS.txt`.
- `style.css`: existing gallery style plus full-viewport 3D layer.
- `index.html`: entry point.
- `demos/demos.js`: interactive concept demos (Smoothstep easing, material alpha fade), loaded only by project pages that contain a demo block.
- `lib/katex/`: KaTeX stylesheet and woff2 fonts (MIT), loaded only by project pages that contain math. Copied from Studio's pinned KaTeX by `npm run vendor`.
- `studio/`: Portfolio Studio, the local editor that writes `projects.js` and `assets/` (see `docs/STUDIO.md`). Not deployed: `_config.yml` excludes it from the Pages build.

## Renderers & limitations
WebGL is attempted first. If a WebGL context is unavailable, the same mesh geometry is projected and shaded by a CPU Canvas renderer. Its painter-sort depth ordering and simplified face lighting/texturing may produce artifacts and are less accurate than the GPU path. v0.9 was browser-tested locally on Windows 10 / Chrome 159 with both the WebGL path (Intel UHD Graphics 770 via ANGLE Direct3D 11) and the CPU fallback. Edge, discrete GPUs, mobile devices and the deployed GitHub Pages build have not been tested yet. The scene is a procedural blockout; the props are illustrative rather than actual project assets. There is no skinned hand mesh, full inverse kinematics (IK), collision, shadow mapping or PlayStation-style vertex jitter yet. The only GLB content is the Research room bust (see v0.13). The static room panel is retained as a final fallback if scene initialization fails.

## Next
Replace the refined procedural props with Blender assets, develop retro materials and shadowing, add collisions, optimize and test on real devices. Change `settings.interactiveReady` to `true` only when the interactive experience is ready to be the default entry.

## v0.7 changes
- Sculpted facial mesh with defined jaw, cheeks, brow, nose and inset eyes; illustrative bust, not actual research data.
- Chairs and couch face their desks / television.
- Distinct props and displays for each room: shader samples, capture cameras, route map, mini campus, posters and electronics.
- Hover and keyboard focus highlight rooms and props. The bust turns slightly, shader sample lifts, refrigerator door opens slightly, and emissive screens brighten.
- Gallery remains default during development.

## v0.8 — Please touch
- Room selection is unchanged. Project labels and room project links open the existing image-led detail page. Clicking a physical prop now operates it instead of automatically navigating away (except the miniature house, which still opens its project).
- Graphics: hover over the computer to type sample shader code onto the actual screen texture; click to toggle the screens. The floor lamp switches room-local lighting; click the material sample to cycle shading models (v0.9.6)s appearance.
- Living room: click the television or floor lamp to toggle them. Click the coffee mug to lift it, click again to put it down; drag it to reposition it within the table bounds.
- Design: click a framed poster to lift it off the wall, click again to return it; drag to reposition within the wall bounds. Click the robot to change its eye illumination.
- Side projects: click the refrigerator to open/close its upper door. Research: turn the bust. Development: illuminate the route map.
- A procedural 3D hand made of articulated segments appears when tapping or grabbing props. It is not a skinned mesh or a physics/IK rig yet. Props move on constrained planes (no collisions or free physical placement). Switch and placement state survives room changes during this session; `Tidy up` restores defaults. It is not saved across a reload.
- Drag empty space to orbit. Drag a movable prop to reposition it. The Things to touch controls also support click and keyboard access; opening project labels does not require the hand. Overview resets the camera, not the objects.
- The gallery remains the default until the final 3D assets and performance have been validated. The typing code is an illustrative shader snippet, not an actual compiler or project result.
- The HTML and JavaScript syntax were checked. The software-rendered browser preview confirmed shader typing; full real-device WebGL and drag behavior require further verification. Earlier v0.7 test limitations still apply.

## v0.8.1 — Stable layout between pages
- Fixed the sideways jump when switching Work / About / Interactive / project pages on Windows. Classic scrollbars (15px) appeared on long pages and disappeared on short or non-scrolling ones, which moved the centered header and content by 7.5px. `html { scrollbar-gutter: stable }` now reserves the gutter on every route; in Interactive the reserved strip is painted with the scene backdrop. Details and measurements: `docs/BUGS.md`.

## v0.9 — Touch feel and the giant hand
- The hand is rebuilt as a right arm reaching in from outside the frame (upper right of the view) with a denim sleeve, palm, and three-segment fingers with nails. Poses: point (press / poke), pinch (lift), hook (pull a handle) and flat (pat), blended every frame.
- The chosen fingertip, pinch midpoint or palm pad is placed exactly on the touched spot (switch, power LED, handle, key, cheek or head). For pinches, the thumb angle is searched so the gap matches the object width (a small analytic IK). The hand approaches, presses, then lifts away, with a soft contact shadow.
- State changes land when the finger arrives (about 190ms after the click). All visible changes are driven by damped springs: mugs and frames lift after the hand arrives, swing like they hang from the fingers while moving, and bounce/wobble when put down; the fridge door overshoots; Tidy up animates everything home.
- Object animations: CRT screens collapse to a line when switched off and open from a line when switched on; lamps fade and flicker on, and wobble; the fridge interior lights up; the robot turns, nods, glows and blinks while awake; the bust turns and "speaks" with a procedural jaw rhythm (illustrative, not research output); the material sample hops, spins and cycles Matte clay / Teal glaze / UV checker / Copper; keyboard keys travel when pressed.
- Optional object sounds synthesized with Web Audio (no audio files). Off by default; toggle with Sound in the scene tool row. Not persisted across reloads.
- Accessibility and input: while a prop is lifted, arrow keys move it and Escape puts it down (canvas and Things to touch buttons). Pointer capture is released on pointer up / cancel. `prefers-reduced-motion` applies state changes immediately without spring motion or flicker.
- On phones up to 440px wide, All projects / Saved and the room panel sit one row higher so they no longer cover the status line (pre-existing overlap).

## v0.9.1 — Paper hand
- With WebGL, the giant hand is now a flat paper cut-out card instead of the thin procedural model: white sticker border, a flat shadow projected along the key light, and stop-motion movement (12 frames per second with a slight jitter) while it appears and leaves. It still appears only when you touch something.
- Five poses (relax, point, pinch, hook, flat) swap in as needed; each image's anchor point lands on the touched spot. The current images are generated placeholder illustrations. Real hand photos can be added later through `settings.handImages` in `projects.js` (see `docs/INTERACTIVE.md` for the shooting guide and format).
- The CPU fallback renderer keeps the procedural hand, now about 30% thicker. `settings.handStyle: '3d'` selects it with WebGL too.

## v0.9.2 — More things to touch
- The paper hand's sleeve now continues off screen as a long strip with the same width, colour and sticker border, so the arm never looks cut at the card edge. It bends at an elbow like a person's arm: a long forearm, a clean angled joint, and an upper arm bent about 20–52° that leaves the view by a short way, so it never stretches across the screen. Hand photos can opt in with a `sleeve` entry (see `docs/INTERACTIVE.md`).
- New touchable objects: drawer cabinets in every work room (click a drawer to pull it out; trays hold room-themed contents such as colour swatches, mocap markers or tools), the living-room coffee table (tap it and everything on top hops), a sketchbook that opens flat, desk chairs that pull out and tuck in, potted plants that rustle, and an exercise ball that bounces.
- The fridge door now rests fully closed and swings open from the handle when the hand pulls it. When closing it stops at the frame with a small bump instead of swinging into the shelves. The floor lamps switch with a pull chain.
- Props refined in the same low-poly style: coffee mug with saucer, crema and steam; bust with facial motion-capture markers that follow the jaw and a brass plaque; robot with wheels, chest status lights and arms that rise and wave when it wakes; tapered lamp shades; television rabbit-ear antenna; fridge magnets and notes; upholstered chairs; leafier plants; a lower shelf on the coffee table.
- Layout: the design-room desk moved toward the middle of the room with the chair facing it and the robot moved aside so they never overlap; drawer cabinets now stand against walls (turned 90° against the left wall in Development, against the rear wall elsewhere, a low unit under the Research whiteboard).

## v0.9.7 — Face pipeline
- The research bust is now a proper mannequin head: a denser mesh (72 × 52 on WebGL) with smooth Catmull-Rom curves between the cross-sections, sculpted lips, nose tip and wings, eyelids and chin, slimmer proportions, rimmed ears with lobes and smooth mannequin eyes.
- Clicking the bust steps through a face pipeline, each stage swept in from the top by a glowing scan line: speaking (procedural mumble and jaw) → geometry (smooth surface with its quad wireframe) → low poly (flat-shaded triangles) → point cloud (the surface sampled as purple points, with loose samples drifting off) → landmarks (coloured feature points all over the face) → rendered (procedural skin, blush, lips, brows, hair, irises and a dark shirt) → papercraft (the textured face on the low-poly mesh with light seams) → back to speaking. All stages are drawn per pixel in the WebGL shader; the CPU fallback swaps meshes and colours instead.
- The wall clock always shows the real local time. A click now spins the hands twelve hours around, so they land back on the current time instead of drifting an hour per click.
- Fixed: the Arduino kit's beep sound shared a name with the robot's and replaced it; the kit now has its own chirp.

## v0.9.6 — Shading models, smoother surfaces
- The graphics sculpture is now a shading-model demo. Each click cycles Phong (ambient + diffuse + specular, (R·V)^24) → Blinn-Phong (half vector, tighter highlight) → Toon (banded diffuse, hard highlight, rim outline) → Flat (one normal per triangle, from screen-space derivatives) → Lambert (diffuse only), and the status line names the model. The CPU fallback renderer shades per face, so Flat and Lambert look alike there.
- Graphics layout: the sculpture moved left and its studio light now stands to its right, lighting it from the right. The workstation light stands at the right end of the back wall, right by the side-projects room, and lights the desk from there.
- Zoomed far out (or on a narrow window), touching something eases the camera in towards it, and the paper hand grows with the view (up to about 2.6 times) so the arm no longer reads as a long thin pole.
- Less shimmer while orbiting: the floor tile seams, plank seams, checkerboard and wall grain are now filtered with screen-space derivatives (`OES_standard_derivatives`), so they fade to their average instead of sparkling when small. Wall trims and the front plinth edge run a few millimetres past the surfaces they meet, so no two faces share a plane (no z-fighting at wall ends).

## v0.9.5 — Walls of light
- Design frames no longer overlap. While held, a frame floats in front of the wall, so it can pass over the others; when it is put down on top of another frame, it slides to the nearest free spot on the wall. You can still reorder the frames this way.
- Each room acts as if it had walls for light: spotlights and the camera flash only light the room they belong to (clipped to the room's floor rectangle in both renderers), so a photo in Research no longer lights the living room next door. There are no extra wall meshes.
- Graphics has two studio spotlights: one moved further into the room and away from the sculpture, and a second one at the far left end next to the computer, lighting the workstation. Up to four spotlights can be lit at once.
- Side projects: the toaster is gone. The Arduino kit on the desk is now touchable: press its button and the sketch runs, with a piezo beep beep, the red/yellow/green LEDs chasing and the onboard LED blinking faster. Press again to stop it (one lower beep).

## v0.9.4 — Click, bloom, whistle
- Research: the bust and both capture cameras moved closer to the viewer. Each camera now takes a photo: the hand presses the shutter button, the shutter clicks, the flash lights up the room and the screen for a moment, the camera body kicks back, and a print flies out and lands on the floor in front of the tripod (up to three per camera, cleared by Tidy up). The flash is a short cone of light from the camera onto the bust (what the lens sees) plus a faint lift of that room only; nothing outside the room and no full-screen white, to stay gentle for light-sensitive visitors. The two cameras are labelled left and right.
- Every plant and lamp is now its own model. Plants: a leafy plant (living room), a cactus (design), a lollipop topiary tree (graphics) and a voxel bonsai (research). Click one and it spins a full turn and blooms: a sunflower, pink cactus flowers, red apples or glowing pink cubes. Click again to close. Lamps: the living room keeps the pull-chain floor lamp; graphics gets a tripod studio spotlight with a switch on the stem. It is a real spotlight: a cone of warm light (WebGL shader and CPU renderer) that lights the sculpture and a pool of floor beside it, switched on its own without darkening the room.
- New small toys: a rubber duck on the development desk, a nod to rubber duck debugging (squeak, squash, hop, quarter turn), a teapot with a teacup on the graphics swatch drawers, which are now a low two-drawer unit so it reads as a tea station (the lid rattles and steam puffs while it whistles) and a wall clock in the living room that shows the real time, swings its pendulum and spins on each click with a cuckoo (twelve hours since v0.9.7, landing back on the real time).
- Decor: a research investigation board with photos, notes, pins and red string, hung where the "Motion 03" frame used to be (above the marker drawers). The side-projects desk's placeholder parts block is now a small microcontroller board wired to a breadboard with a resistor, a button and an LED that blinks while the room is open.
- Fixed: the cactus and bonsai soil flickered because it shared a height with the pot rim (z-fighting with face culling off); the soil now sits just above the rim.
- Pointer picking now prefers a small object sitting inside a larger object's footprint (the duck on the desk, the teapot on the drawers).
- CPU fallback renderer: walls are built from pieces about 1 m long, so the depth sort no longer paints a wall over objects standing against it (the swatch drawers and the research whiteboard used to vanish). WebGL is unchanged.

## v0.10: Public content cleanup
- Public data holds only confirmed, publishable content. The unpublished research card is removed from data, routes, search and 3D links. Daily Graphics Lab and OUT OF SCALE are no longer gallery entries.
- Unknown roles, years and tags are omitted rather than shown as placeholders. Yogijogi now carries its confirmed role, summary and links and is featured.
- Old links to removed projects open a "Project not available" page with a way back; saved bookmarks drop ids that are no longer public.
- Props that pointed at removed projects stay in the house as standalone props: the living-room television, the graphics workstation and shading sculpture keep their interactions, and the miniature house model now pops its rooms up when touched.
- The Research room face is the "Face Rendering Demo", a procedural visualization that links to no project. Its stages, camera, computer and board are unchanged. Published research can attach to this room later.
- Card and detail metadata, the 3D status line, browser titles and stage labels no longer use middle dots or dashes as separators: metadata items are spaced by CSS and the status line sets the object name in bold.
- Local-only material (`local/`, `docs/references/`, `docs/previews/`) is ignored by Git and is never deployed.

## v0.11: Featured projects
- Dangun OpenGL Animation, Yogijogi and Speakat are the featured projects, in that order. SDR Quatro-S follows once its publication details are confirmed.
- Speakat has a subtitle and an image-led story with sections on its interaction architecture, movement and camera transitions, character visibility and reactions, and client interfaces. Unfinished features (sign-in flow, browser build) are not listed.
- Project detail pages show an optional subtitle under the title. Search also matches subtitles.
- About adds Research experience (general wording only) and Currently learning (Daily Graphics Lab, removed in v0.17).
- 3D: the living-room television opens Speakat, the graphics workstation opens Dangun and the route map computer opens Yogijogi. Project labels show the project title while the prop keeps its own name in the touch list.

## v0.11.1: Regression check
- Full check of Gallery, detail, About, themes, keyboard, mobile, layout stability and the 3D house on WebGL and the software renderer after the content changes. Details in `docs/BUGS.md`.
- Clicking the mode button that is already active no longer rebuilds the 3D scene or the gallery.
- The "Image not added" placeholder on cards is hidden from screen readers so card links read as the project title.
- The Research filter shows a short note about research interests (`profile.researchNote`) until published research projects are added.

## v0.12: Portfolio Studio
- `cd studio && npm install && npm start`, then open `http://127.0.0.1:4173/`. Local only; nothing in `studio/` is deployed.
- Create, edit, reorder, archive and trash projects; set featured and category; edit About. Content blocks: text, Markdown, image, video and code, with drag or arrow reordering, duplicate and collapse.
- Uploads, paste and drag and drop for images and video. Files stay in `studio/uploads/` until published.
- Live preview is the real public page with drafts included, in desktop or mobile width and light or dark theme.
- Autosave to `studio/drafts/portfolio.json` with undo and redo and rolling backups. Drafts, notes and backups are gitignored.
- Prepare publish checks content and lists every change; Write public files updates `projects.js` and `assets/`. Committing and pushing stay manual.
- The public site renders the new Markdown and code blocks (Markdown is converted to HTML by Studio, so the site loads no parser) and video posters.

## v0.13: Éliane in the Research room
- The Research room bust is now Éliane, an original character model supplied as GLB files (MakeHuman HM08 base mesh, CC0 1.0; credits in `assets/models/eliane/CREDITS.txt`). Her geometry, materials and textures are used as supplied: nothing is resculpted, decimated or repainted. The prop links to no project.
- Drawn by the site's own WebGL renderer, without third-party libraries: base colour (sRGB), tangent-space normal map and metallic/roughness (linear), GGX shading in linear space, ACES filmic tone mapping (exposure 1.03, as in the pack's review renders), lit by the room's key light, lamp, camera flash and night mode.
- She stands on the same stepped pedestal, its top disc widened to her base. Her name is Éliane, with the subtitle Facial Geometry Study.
- Focus on Éliane (Research room panel): a close camera of its own around the bust (drag to look around within her front half, scroll or pinch to zoom, closest zoom shows LOD0 detail). The panel describes her once and lists the eight views to pick directly; touching her still steps to the next view. Escape, × or Overview leave, and the camera eases back. The house keeps its own minimum zoom.
- Level of detail follows her projected height on screen with a hysteresis band: LOD2 for the whole house, LOD1 in the room, LOD0 in the Focus view and at the closest room zoom on high-density screens. Files load only when needed and are fetched once per visit; only one level is drawn at a time.
- Stages (touch the crown, the scan line sweeps the next one in): Rendered, Clay, Wireframe (the real triangle edges), Low poly (LOD2, flat shaded), Point cloud (area-weighted samples on the triangles), Landmarks (68 points with contours), Mocap markers (48 points), Papercraft (a separate 790-triangle model). The landmarks and markers are rebuilt from the original vertex indices of the drawn model. The speaking stage is gone: the model has no rig.
- CPU fallback: LOD2 and the papercraft with one texture colour per triangle, drawn after the pedestal so the base rim stays on the disc. If the model cannot load, the previous procedural mannequin and its stages return and the rest of the house is unaffected.
- The high-poly source, the ZIP, renders and the offline viewer stay local in `docs/local-assets/` (ignored by Git, excluded from the Pages build).

## v0.14: Technical blocks
- Studio has three new blocks: Math (LaTeX), Diagram (Mermaid) and Chart (line, bar, scatter from pasted table data). Code blocks and fenced code in Markdown are syntax highlighted, and Markdown takes `$inline$` and `$$display$$` math.
- Studio converts everything when it writes `projects.js` (highlight.js, KaTeX, Mermaid 13 in Node, and its own chart SVG), so the public site loads no parser or chart library. Pages with math load the KaTeX stylesheet from `lib/katex/`; other pages load nothing new.
- Code tokens, diagrams and charts use only the site's theme colours, so they follow Light, Dark and System. Chart series differ by line pattern, marker and fill tone, and each chart has a data table. Wide diagrams and all charts have a separate phone layout.
- Errors (a broken formula, a Mermaid syntax error, a non-number in chart data) show under the field while typing and block publishing. Diagram links and KaTeX commands that need trust are refused.
- The Studio preview now also serves `face/` and `lib/`, so the Research room bust and math render in the preview.

## v0.15: Interactive demos
- A Demo block in Studio with two templates. Smoothstep easing: the linear and Smoothstep interpolation parameter over normalized time, with a time slider, Play and Pause, Reset and speed, and two cameras moving between the same start and end points. Material alpha fade: a simple character shape fades by its material alpha, with Fade out, Fade in, Reset, an alpha slider and fade time, the alpha over the fade, and the renderer and animator states.
- Both are labelled Concept demo: simple shapes that explain the technique, not game footage, rendering or measurements.
- `demos/demos.js` loads only on pages with a demo (6 KB gzipped). Until it runs, or if it fails, the block shows a static chart written by Studio. Theme colours only, keyboard sliders, no idle motion with reduced motion, separate layout widths on phones.
- The demos are not placed on any project yet: add them to Speakat in Studio when ready.

## v0.16: About skills and awards
- The About page shows Skills and Awards when the data has them. An award can link to its project while that project is published.
- In Studio, each skill group and award is Draft or Published on its own and has a private note. Drafts and notes are never written to `projects.js`.
- Prepare publish also warns about empty text blocks and image or video blocks without a file.

## v0.17: Technologies and publications
- Projects have a Technologies field next to Tags. Tags describe the work, Technologies list the languages, engines, libraries and tools. The detail page shows them in a "Built with" row, cards show tags only, and search covers both.
- The About page shows Publications (citation, paper link, project link) when the data has them. In Studio each publication is Draft or Published with a private note, like Skills and Awards.
- Prepare publish checks that a published publication has a citation and an http(s) link.
- Text, code and figure blocks on the detail page now use the same width as the images.
- The room panel in Interactive stops above the All projects and Saved buttons when its list is long.
- Text blocks support **key phrases** in a medium weight and `code names`. Diagram labels support `code names` and line breaks with <br>.
- On the detail page the back link stays under the header while scrolling, and Save project keeps its label: a saved project shows a filled bookmark.
- About is reordered: greeting, introduction, an Interests line, contact links (Email, GitHub, LinkedIn), Education with periods, Research experience, then Skills, Publications and Awards, each after a divider, and the CV. Education is a list of Draft or Published items in Studio. Currently learning is no longer shown. Email may list several addresses separated by commas; each becomes its own link. An award can carry an announcement link.
- An image block without a file is no longer drawn as a placeholder frame on the site; it stays in Studio until an image is added. AMOKA is published.
