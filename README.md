# OUT OF SCALE — v0.8 / Please touch

A lightweight portfolio for Sun Cho. The existing Gallery and image-led project stories are preserved. Interactive now uses a real 3D scene with six rooms and procedural props. English is the current UI language; Korean is planned.

## Run
- Open `index.html` in Chrome, Edge or Firefox, or use the single-file `out_of_scale_v08.html` supplied separately.
- For development, from this folder run `python -m http.server 8000` and open `http://localhost:8000`.
- No npm installation or external 3D runtime is required. The existing optional Google Fonts stylesheet needs a network connection; a system font fallback is provided.
- Static hosting (e.g. GitHub Pages) is supported by the hash-based page routes. There is no backend.

## Explore
- Select Interactive (Gallery remains the initial view during development).
- Drag to orbit, wheel/pinch or +/- to zoom. Keyboard arrows and +/- also work when the canvas is focused.
- Select a room label or its floor to focus the camera. Select a prop label or its approximate 3D hit volume to open a project. Overview resets the camera.
- Returning from a project restores the previous room and camera state during the current page session.
- Light/Dark/System changes both UI and scene lighting. All projects and Saved switch back to the relevant gallery filter.
- Rendered / Normals / Unlit switch the actual shading mode.

## Source
- `projects.js`: shared project data and story blocks; `priority` controls gallery order.
- `app.js`: gallery, theme, bookmarks, page navigation and renderer lifecycle.
- `scene.js`: camera math, procedural 3D mesh construction, WebGL shaders, Canvas CPU fallback, picking and projected labels. Room geometry is in `plans`; props are defined by `prop()` with a project ID. Room lists use the shared project categories; new projects in existing categories appear in the room list automatically, but new unique 3D props require scene edits.
- `style.css`: existing gallery style plus full-viewport 3D layer.
- `index.html`: entry point.

## Renderers & limitations
WebGL is attempted first. If a WebGL context is unavailable, the same mesh geometry is projected and shaded by a CPU Canvas renderer. Its painter-sort depth ordering and simplified face lighting/texturing may produce artifacts and are less accurate than the GPU path. The current test environment blocks WebGL context creation, so only the CPU fallback was browser-tested. The test used inline HTML with external font links removed. No hardware GPU, production host or mobile device has been tested. The scene is a procedural blockout; the props are illustrative rather than actual project assets. No physical hand rig, GLB loader, shadow mapping or original PlayStation-style vertex jitter is implemented yet. The static room panel is retained as a final fallback if scene initialization fails.

## Next
Replace the refined procedural props with Blender assets, add the giant hand and object-specific animations, develop retro materials and shadowing, optimize and test on real devices. Change `settings.interactiveReady` to `true` only when the interactive experience is ready to be the default entry.

## v0.7 changes
- Sculpted facial mesh with defined jaw, cheeks, brow, nose and inset eyes; illustrative bust, not actual research data.
- Chairs and couch face their desks / television.
- Distinct props and displays for each room: shader samples, capture cameras, route map, mini campus, posters and electronics.
- Hover and keyboard focus highlight rooms and props. The bust turns slightly, shader sample lifts, refrigerator door opens slightly, and emissive screens brighten.
- Gallery remains default during development.

## v0.8 — Please touch
- Room selection is unchanged. Project labels and room project links open the existing image-led detail page. Clicking a physical prop now operates it instead of automatically navigating away (except the miniature house, which still opens its project).
- Graphics: hover over the computer to type sample shader code onto the actual screen texture; click to toggle the screens. The floor lamp switches room-local lighting; click the material sample to change its appearance.
- Living room: click the television or floor lamp to toggle them. Click the coffee mug to lift it, click again to put it down; drag it to reposition it within the table bounds.
- Design: click a framed poster to lift it off the wall, click again to return it; drag to reposition within the wall bounds. Click the robot to change its eye illumination.
- Side projects: click the refrigerator to open/close its upper door. Research: turn the bust. Development: illuminate the route map.
- A procedural 3D hand made of articulated segments appears when tapping or grabbing props. It is not a skinned mesh or a physics/IK rig yet. Props move on constrained planes (no collisions or free physical placement). Switch and placement state survives room changes during this session; `Tidy up` restores defaults. It is not saved across a reload.
- Drag empty space to orbit. Drag a movable prop to reposition it. The Things to touch controls also support click and keyboard access; opening project labels does not require the hand. Overview resets the camera, not the objects.
- The gallery remains the default until the final 3D assets and performance have been validated. The typing code is an illustrative shader snippet, not an actual compiler or project result.
- The HTML and JavaScript syntax were checked. The software-rendered browser preview confirmed shader typing; full real-device WebGL and drag behavior require further verification. Earlier v0.7 test limitations still apply.
