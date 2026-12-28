# Portfolio Studio

Studio is the local editor for the portfolio's projects and About page. Projects, blocks and images are edited in a browser like a blog editor, and Studio writes the public `projects.js` and `assets/` for you. It runs only on your own PC (127.0.0.1). It is not deployed to GitHub Pages, and it never runs Git commands such as push.

## Running it

```powershell
cd C:\Users\Sun\Documents\Projects\out-of-scale\studio
npm install      # first time, and again after the libraries change (markdown-it, highlight.js, KaTeX, Mermaid)
npm start        # http://127.0.0.1:4173/
```

- If Windows PowerShell blocks `npm` because of the script execution policy (`npm.ps1` cannot be loaded), use `npm.cmd install` and `npm.cmd start` instead, or start the server directly with `node server.mjs`.
- If the port is taken: `$env:STUDIO_PORT=4174; npm start`.
- Stop it with Ctrl+C in the terminal.
- On first launch, Studio imports the current `projects.js` into `studio/drafts/portfolio.json`.

## Screen

| Area | Function |
|---|---|
| Top bar | Save status. "Saved to disk at hh:mm:ss" appears only after the file has actually been written. Undo and Redo (Ctrl+Z, Ctrl+Shift+Z), Open preview site, Prepare publish |
| Left: Projects | Search, category and status filters. Drag the handle or use the arrows to set the order (`priority`). Status badges. New project |
| Left: About, Media, Trash | About fields (Email takes several addresses separated by commas, and Prepare publish checks each one), Education (period and school), Skills, Publications and Awards (an award can link to its announcement page) (each item Draft or Published, with a private note), private About notes. List of uploaded files with where each is used, and deletion of unused files. Restore or permanently delete removed projects, and restore automatic backups |
| Middle | Publication status (Draft, Published, Archived), Featured, card fields (title, subtitle, card text, category, type, role, tags, cover), Technologies (languages, engines, libraries and tools, kept apart from tags), details (year, team size, duration, links, fallback text), content blocks, private notes, Advanced (2D room, display status, color, contributions) |
| Right | Preview of the real public page. Switch between Project page and Gallery, Desktop and Mobile (390px), Light and Dark. Reloads automatically after each save, keeping the scroll position |

On narrow screens (1180px or less), the Edit / Preview buttons in the top bar switch between the two panels.

### Content blocks

| Block | Fields | Public page |
|---|---|---|
| Text | Heading, paragraphs separated by a blank line | Same as the existing `.story-text` |
| Markdown | Toolbar (heading, bold, italic, code, link, list, numbered list, quote) and source | Headings, emphasis, lists, quotes, links, images, tables, fenced code. Raw HTML is shown as text |
| Image | Upload, paste, or drag and drop. Alt text, caption, placeholder shape | Existing image block |
| Video | MP4 or WebM, optional poster image, caption | Playback controls, no autoplay |
| Code | Language, file name, code, caption | Syntax highlighting (highlight.js). HLSL uses the C++ grammar. An unknown or empty language stays plain text |
| Math | Formula (LaTeX), caption | A centred equation rendered by KaTeX |
| Diagram | Mermaid source, alt text, caption | Flowcharts, sequence, class, state and other Mermaid diagrams as inline SVG in the theme colours |
| Chart | Type (line, bar, scatter), title, axis labels, data, alt text, caption | SVG chart in the gallery's neutral palette, with a Data table underneath |
| Demo | Template, its parameters, caption | Interactive concept demo with sliders and playback, marked "Concept demo" (v0.15) |

Technical blocks (v0.14):
- Markdown blocks also take `$inline$` and `$$display$$` math, and fenced code with a language (```` ```glsl ````) is highlighted. A `$` next to a space or followed by a digit stays a dollar sign ($5), and `\$` is always one.
- Math, Diagram and Chart blocks are checked as you type. An error appears under the field (for example the line and column of a Mermaid syntax error) and blocks Write public files until fixed. The rendered result is in the preview.
- Diagrams: links (`click`) are refused. The colours come from the site theme, so the same diagram works in Light and Dark. A wide diagram gets a second layout for phones; if it would be too small even on desktop, the compact layout is used for both.
- In a diagram label, `Name` shows a code name in a monospace font, and `<br>` breaks the line where you want it. When a diagram uses `<br>`, automatic wrapping is turned off on desktop so the breaks stay as written; the phone layout still wraps long lines.
- In a Text block, `**text**` marks a key phrase in a medium weight (500) and `` `Name` `` marks a code name. Use it for one to three phrases a paragraph.
- Charts: paste a table from a spreadsheet (tab separated) or type comma separated values. First row: column names. First column: x values (numbers, or labels for bars). Up to 4 series, told apart by line pattern, marker shape and fill tone rather than colour. Empty cells are gaps. Each chart has a desktop and a phone drawing.
- KaTeX commands that need trust (`\href`, `\url`, `\includegraphics`, `\html...`) are refused and reported.

Demo templates (v0.15, `lib/demos.mjs` in Studio, `demos/demos.js` on the site):

| Template | Parameters | What visitors do |
|---|---|---|
| Smoothstep easing | Starting t (0 to 1), default speed (0.5×, 1×, 2×) | Move the time slider or press Play: a graph of the linear and Smoothstep interpolation parameter, and two cameras moving between the same start and end points with dots at equal time steps. Starts paused. Reset, speed |
| Material alpha fade | Starting alpha (0 to 1), default fade time (0.5, 1 or 2 s) | Fade out, Fade in, Reset, an alpha slider and a fade time. A simple character shape over a patterned background, the alpha over the fade, and Renderer and Animator states (the renderer turns off when a fade out ends and on before a fade in; the animator can pause while fading) |

- Both are concept demos with simple shapes. They are labelled "Concept demo" and say they are not game footage or rendering. Write in the caption what the demo explains. Keep claims to what the project actually did (see the project notes).
- Parameters out of range are clamped, unknown ones are dropped, an unknown template blocks publishing.
- Studio also writes a small static chart into the block, shown until the script runs, or if it fails to load.
- The page loads `demos/demos.js` (18 KB, 6 KB gzipped) only when it has a demo. Keyboard: the sliders take arrow keys. With reduced motion the shape's idle sway is off; playback runs only when a visitor presses a button.

- Each block has a stable `id`. Up, down, duplicate, delete and collapse are available, and drag reordering uses the handle.
- Pasting an image anywhere in the editor except a text field adds a new image block.

## Where data lives

| Location | Contents | Git / deploy |
|---|---|---|
| `studio/drafts/portfolio.json` | Workspace: all projects (including drafts and archived), private notes, block ids, trash | Excluded (.gitignore) |
| `studio/drafts/backups/` | Up to 40 recent workspace copies (every 5 minutes while saving, and before restore, import and publish), plus copies of the old `projects.js` | Excluded |
| `studio/drafts/export-manifest.json` | List of files Studio has copied into `assets/` (the only files it will delete later) | Excluded |
| `studio/uploads/` | Uploaded originals. A public path `assets/<x>` lives in `studio/uploads/<x>` until it is published | Excluded |
| `projects.js`, `assets/` | Public data and media | Committed and deployed |

The browser's localStorage is not used as a source of truth. Every change is written to disk through the server.

## Publishing

1. **Prepare publish**: runs checks and shows the result. Nothing is written yet.
   - Errors (writing is blocked):
     - missing title, card text or category
     - a link that is not an http(s) or mailto address
     - a missing media file
     - an unsupported block
   - Warnings:
     - missing alt text
     - an image or video block without a file, an empty text block
     - an award linked to a project that is not published
     - placeholder wording such as "to confirm", TBD or TODO
     - `·`, `–` or `—` used as a separator in a title or tag
     - a project whose 3D prop in scene.js would become standalone
     - `projects.js` edited outside Studio
   - Change list:
     - projects added, updated or removed
     - order changes, About changes
     - media to copy or delete
2. **Write public files**:
   - Writes only Published projects to `projects.js`.
   - Copies only the media those projects use from `studio/uploads/` to `assets/`.
   - Deletes only files that Studio itself published and that are no longer used. Files you added to `assets/` yourself are never touched.
   - If `projects.js` changed after Prepare publish, writing is refused (conflict).
3. Review the changes yourself in VS Code Source Control or with `git diff`, then commit and push. Studio does not run Git.

Things that never reach the public data:
- `publicationStatus`, `notes`, block `id`
- Draft and Archived projects, Trash
- Draft Education, Skills, Publications and Awards, the private note of each item, and the About notes (`ws.about`)
- Empty optional fields (subtitle, role, year, and so on)

If `projects.js` is edited by hand, Studio shows a banner. **Import edits** replaces published projects, About, rooms and settings with the file's version. Drafts and notes are kept, including draft Skills, Publications and Awards and the About notes.

Education, Skills, Publications and Awards are kept in the workspace under `about`, not in `profile`. Only items set to Published are written to `profile.education`, `profile.skills`, `profile.publications` and `profile.awards`. An older workspace whose education is a single text is turned into one Education item on load, so a draft item cannot reach `projects.js` even if Studio is not restarted after an update. After updating Studio code, restart it (`npm start`) and reload the page.

## How it fits the public site

- `projects.js` keeps the existing `window.PORTFOLIO` format and Prettier style (print width 100, single quotes). Field order and data are preserved; the round trip is checked by `npm test`.
- Markdown is converted to HTML (`html`) by Studio when it writes. The public site therefore loads no Markdown parser and has no extra runtime cost.
  - markdown-it settings: `html: false`, linkify on.
  - `#` headings are demoted to h2, because the page title is the only h1.
  - External links get `target="_blank" rel="noopener noreferrer"`.
  - `javascript:` links are not created.
- Code, math, diagrams and charts are also converted by Studio when it writes (`html` on the block, see Libraries).
- The preview is the public site itself (`index.html`, `app.js`, `style.css`, `scene.js`, `face/`, `lib/`, `demos/`), served at `/site/`. Only `projects.js` is generated from the workspace with drafts included, and media is served from `studio/uploads/` first.
- 3D prop links to project ids are still set in `scene.js`.

## Security (local server)

- Listens only on `127.0.0.1`. A Host header other than `127.0.0.1:<port>` or `localhost:<port>` is refused (defense against DNS rebinding).
- Every API request needs the per-run random token (`X-Studio-Token`, passed in a meta tag on the Studio page). Write requests also need a matching Origin and `application/json`.
- The Studio page CSP is `default-src 'self'` with no inline scripts and no external origins.
- File paths:
  - Uploads go only to `projects/<id>` or `about`.
  - File names are reduced to lowercase letters, digits, `-`, `_` and `.`.
  - `..`, dotfiles and paths that leave the allowed folder are refused.
  - The preview serves only the 5 public files, `assets/`, `face/*.js`, `demos/*.js` and `lib/` (css, woff2, txt).
- Diagram SVG is checked before it is used: no script, foreignObject, links, images, event attributes or external references.
- Allowed extensions: png, jpg, jpeg, webp, gif, avif, mp4, webm, pdf. svg and html are refused. Maximum 200 MB.
- Writes are atomic (temporary file, then rename). Saving with a stale revision from another window is refused.

## Libraries

All versions are pinned (`npm install` gets exactly these). Every library runs in Studio (Node) at publish time: the public site gets their output as HTML and SVG in `projects.js` and loads no library code.

| Library | Purpose | License | Impact on the public site |
|---|---|---|---|
| markdown-it 15.2.2 and its dependencies: argparse (PSF-2.0), entities (BSD-2-Clause), linkify-it, mdurl, punycode.js, uc.micro (MIT) | Markdown to HTML | MIT | None |
| highlight.js 11.13.0 (core plus 16 grammars) | Syntax highlighting of Code blocks and fenced code | BSD-3-Clause | None. Token colours are in `style.css` (theme tokens only) |
| KaTeX 0.19.4 | Math to HTML and MathML | MIT (fonts included) | `lib/katex/` (CSS 23 KB and 20 woff2 fonts, 296 KB in all) is copied into the site by `npm run vendor`. Only pages with math load the CSS, and the browser fetches only the fonts a formula uses (the demo page: 4 fonts, 51 KB) |
| Mermaid 13.0.0 and its @mermaid-js packages, commander (MIT) | Diagrams to SVG in Node (deterministic text measurement, no browser) | MIT | None. Colours are CSS variables mapped to the theme in `style.css` |

Charts are drawn by Studio's own code (`lib/technical.mjs`), without a chart library: static charts need no runtime, and the interactive demos of the next step will be custom canvas or SVG anyway.

The pre-rendered HTML makes `projects.js` larger: the test page with 9 technical blocks added 48 KB (7.5 KB gzipped, as GitHub Pages serves it). After changing the KaTeX version, run `npm run vendor` so the site's CSS matches the HTML.

## Excluded from deployment

The root `_config.yml` excludes `studio/`, `local/`, `docs/references/`, `docs/previews/` and `node_modules/` from the GitHub Pages (Jekyll) build. The Studio code is kept in Git for backup only. Whether `/out-of-scale/studio/` returns 404 on the deployed site is checked after push.

## Not built yet (later steps)

More demo templates, layout and scoped Custom CSS, image width and alignment, YouTube and embeds, Korean content. None of these appear as working features in the UI.

## Tests

- `npm test`: projects.js round trip (fields and order preserved, stable serializer), draft and private field exclusion, Markdown safety (raw HTML, `javascript:` links, h1 demotion, code escaping), publish checks. v0.14 adds: highlighting (GLSL, HLSL, unknown language, escaping), Markdown math (prices stay text, errors reported), KaTeX trust commands, SVG safety checks, Mermaid labels and alt text escaped, chart parsing (tab and comma, gaps, limits), and the publish errors of technical blocks.
- v0.15 adds demo tests: parameter clamping and defaults, compact fallback, unknown template error. Browser tests (on a copy of the repository): the demo editor (template, parameters, preview update, clamping), and on the public page both demos (slider values, Play, speed, Reset, keyboard, fades and renderer and animator states, reduced motion, return visit, Light, Dark, 390 px, script failure fallback).
- Browser test of the technical blocks (v0.14, a copy of the repository so the real workspace is untouched): editors and inline errors for math, diagram and chart; publish blocked by an error; preview in Light, Dark, desktop and 390 px; the public page loads KaTeX CSS only on a page with math.
- Browser test (Chrome DevTools Protocol, v0.12):
  - create a new project, refuse a duplicate address, add Markdown, Code, Image (upload) and Text blocks, autosave
  - preview the draft in Light, Dark and Mobile
  - move a block and undo, move a project and undo (priority restored), delete a block and undo
  - Prepare publish, Write public files
  - Trash, publish again: `projects.js` byte-identical to before, media and empty folders removed
  - restore, Media tab, About editing and preview, reload persistence
  - detect and import an outside edit of `projects.js`
- Security test (curl):
  - wrong Host, missing token, foreign Origin, text/plain body, stale revision
  - 8 path traversal variants
  - html and svg uploads, upload folder traversal, restore of an outside backup
