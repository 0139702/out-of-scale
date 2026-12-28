// Portfolio Studio front end. Plain modules, no build step. Talks only to the local Studio server.
// 포트폴리오 스튜디오 화면. 빌드 없이 로컬 스튜디오 서버와만 통신한다.
const TOKEN = document.querySelector('meta[name=studio-token]').content;
const CATEGORIES = ['Graphics', 'Research', 'Development', 'Design', 'Side projects'];
const ROOM_FOR = { Graphics: 'workshop', Research: 'workshop', Development: 'workshop', Design: 'studio', 'Side projects': 'utility' };
const BLOCKS = {
  text: { label: 'Text', hint: 'Heading and plain paragraphs' },
  markdown: { label: 'Markdown', hint: 'Headings, lists, links, quotes, tables, code' },
  image: { label: 'Image', hint: 'Upload, paste or drop an image' },
  video: { label: 'Video', hint: 'MP4 or WebM file' },
  code: { label: 'Code', hint: 'Source code with syntax highlighting' },
  math: { label: 'Math', hint: 'A formula in LaTeX, rendered with KaTeX' },
  diagram: { label: 'Diagram', hint: 'Flowcharts and other diagrams written in Mermaid' },
  chart: { label: 'Chart', hint: 'Line, bar or scatter chart from a table of numbers' },
  demo: { label: 'Demo', hint: 'Interactive concept demo with sliders and playback' },
};
const TECHNICAL = ['math', 'diagram', 'chart', 'demo'];
const LANGS = ['csharp', 'cpp', 'c', 'glsl', 'hlsl', 'javascript', 'typescript', 'python', 'java', 'kotlin', 'json', 'bash', 'powershell', 'html', 'css', 'yaml', 'markdown', 'text'];

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => 'b' + crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
const fmtSize = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const time = d => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/* ── Server · 서버 ─────────────────────────────────────────────────────────────────────────── */
async function api(method, path, body, { raw } = {}) {
  const headers = { 'X-Studio-Token': TOKEN };
  if (body !== undefined && !raw) headers['Content-Type'] = 'application/json';
  if (raw) headers['Content-Type'] = 'application/octet-stream';
  const res = await fetch(path, { method, headers, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { status: res.status });
  return data;
}

/* ── State · 상태 ──────────────────────────────────────────────────────────────────────────── */
const S = {
  ws: null,
  rev: 0,
  publicChanged: false,
  bannerHidden: false,
  tab: 'projects',
  current: null,
  filter: { q: '', cat: '', status: '' },
  collapsed: new Set(),
  insertAt: null,
  previewWidth: 'desktop',
  previewTheme: 'light',
  previewRoute: 'page',
  narrow: 'edit',
  media: null,
  backups: null,
  checks: new Map(), // block id -> { key, error } from /api/technical
  demos: {}, // demo templates from /api/demos
};
const save = { dirty: false, saving: false, again: false, timer: 0, savedAt: null, error: null, changes: 0 };
const history = { undo: [], redo: [], lastTyping: 0 };

const project = () => S.ws.projects.find(p => p.id === S.current);
const ordered = () => S.ws.projects.slice().sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));

// Every edit goes through change(): undo snapshot, dirty flag, autosave. 모든 편집은 change() 로.
function change(fn, { typing = false, render = true } = {}) {
  const now = Date.now();
  if (!typing || now - history.lastTyping > 1200) {
    history.undo.push(JSON.stringify(S.ws));
    if (history.undo.length > 150) history.undo.shift();
    history.redo = [];
  }
  if (typing) history.lastTyping = now;
  else history.lastTyping = 0;
  fn();
  save.dirty = true;
  save.changes++;
  scheduleSave();
  if (render === true) renderAll();
  else renderStatus();
}
function undoRedo(from, to) {
  if (!history[from].length) return;
  history[to].push(JSON.stringify(S.ws));
  S.ws = JSON.parse(history[from].pop());
  history.lastTyping = 0;
  if (S.current && !project()) S.current = null;
  save.dirty = true;
  save.changes++;
  scheduleSave();
  renderAll();
}

/* ── Saving · 저장 ─────────────────────────────────────────────────────────────────────────── */
function scheduleSave() {
  clearTimeout(save.timer);
  save.timer = setTimeout(flush, 700);
  renderStatus();
}
async function flush() {
  if (save.saving) {
    save.again = true;
    return;
  }
  if (!save.dirty) return;
  save.saving = true;
  save.error = null;
  const sent = save.changes;
  renderStatus();
  try {
    const r = await api('PUT', '/api/workspace', { revision: S.rev, workspace: S.ws });
    S.rev = r.revision;
    save.savedAt = r.savedAt;
    if (save.changes === sent) save.dirty = false;
    refreshPreview();
  } catch (e) {
    save.error = e.message;
  }
  save.saving = false;
  renderStatus();
  if (save.again || (save.dirty && !save.error)) {
    save.again = false;
    scheduleSave();
  }
}
function renderStatus() {
  const el = $('#save-status');
  el.className = 'save' + (save.error ? ' is-error' : save.dirty || save.saving ? ' is-pending' : '');
  el.innerHTML = save.error
    ? `Not saved: ${esc(save.error)} <button id="retry">Retry</button>`
    : save.saving
      ? 'Saving to disk'
      : save.dirty
        ? 'Unsaved changes'
        : save.savedAt
          ? `Saved to disk at ${time(save.savedAt)}`
          : 'All changes on disk';
  $('#undo').disabled = !history.undo.length;
  $('#redo').disabled = !history.redo.length;
}
window.addEventListener('beforeunload', e => {
  if (save.dirty || save.saving) e.preventDefault();
});

/* ── Upload · 업로드 ───────────────────────────────────────────────────────────────────────── */
async function upload(file, scope) {
  setNote(`Uploading ${file.name}`);
  try {
    const r = await api('POST', `/api/upload?scope=${encodeURIComponent(scope)}&name=${encodeURIComponent(file.name || 'pasted.png')}`, file, { raw: true });
    setNote(`Uploaded ${r.path}`);
    S.media = null;
    return r.path;
  } catch (e) {
    setNote('Upload failed: ' + e.message, true);
    throw e;
  }
}
function setNote(text, error) {
  let n = $('#note');
  if (!n) {
    n = document.createElement('div');
    n.id = 'note';
    n.setAttribute('role', 'status');
    document.body.append(n);
  }
  n.textContent = text;
  n.className = error ? 'is-error' : '';
  clearTimeout(n._t);
  n._t = setTimeout(() => n.remove(), error ? 7000 : 2500);
}

/* ── Rendering · 화면 ──────────────────────────────────────────────────────────────────────── */
function renderAll() {
  renderTabs();
  renderSide();
  renderMain();
  renderBanner();
  renderStatus();
  renderPreviewBar();
}
function renderTabs() {
  for (const b of $$('[data-tab]')) {
    b.setAttribute('aria-selected', b.dataset.tab === S.tab);
    if (b.dataset.tab === 'trash') b.textContent = `Trash${S.ws.trash.length ? ' (' + S.ws.trash.length + ')' : ''}`;
  }
}
function renderBanner() {
  const b = $('#banner');
  b.hidden = !S.publicChanged || S.bannerHidden;
  b.innerHTML = `<span><strong>projects.js was edited outside Studio.</strong> Import those edits, or keep the Studio version (the next publish replaces the file).</span><button data-act="import-public">Import edits</button><button data-act="dismiss-banner">Keep Studio version</button>`;
}
const statusLabel = s => ({ published: 'Published', draft: 'Draft', archived: 'Archived' })[s];

function renderSide() {
  const side = $('#side');
  if (S.tab !== 'projects') {
    side.innerHTML = `<p class="muted pad">${S.tab === 'about' ? 'About page fields. The public page keeps its layout and order.' : S.tab === 'media' ? 'Files uploaded in Studio stay in studio/uploads until you write public files.' : 'Deleted projects and automatic backups.'}</p>`;
    return;
  }
  const f = S.filter;
  const filtering = f.q || f.cat || f.status;
  const items = ordered().filter(p => (!f.cat || p.category === f.cat) && (!f.status || p.publicationStatus === f.status) && (!f.q || [p.title, p.subtitle, p.id, ...(p.tags || []), ...(p.tech || [])].join(' ').toLowerCase().includes(f.q.toLowerCase())));
  side.innerHTML = `
    <div class="side-tools">
      <button class="primary wide" data-act="new-project">New project</button>
      <input type="search" data-filter="q" placeholder="Search projects" aria-label="Search projects" value="${esc(f.q)}">
      <div class="row">
        <select data-filter="cat" aria-label="Category"><option value="">Category</option>${CATEGORIES.map(c => `<option ${c === f.cat ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <select data-filter="status" aria-label="Status"><option value="">Status</option>${['published', 'draft', 'archived'].map(s => `<option value="${s}" ${s === f.status ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}</select>
      </div>
      <p class="muted small">${filtering ? 'Clear the filters to change the order.' : 'Drag or use the arrows to set the gallery order.'}</p>
    </div>
    <ol class="plist" data-sortable="projects">${items
      .map(
        p => `<li data-id="${esc(p.id)}" class="${p.id === S.current ? 'is-current' : ''}">
        ${filtering ? '' : '<span class="handle" draggable="true" title="Drag to reorder" aria-hidden="true">⋮⋮</span>'}
        <button class="pick" data-act="open" data-id="${esc(p.id)}"><span class="ptitle">${esc(p.title || 'Untitled')}</span><small>${esc(p.category || 'No category')}${p.featured ? ' <span class="star" title="Featured">Featured</span>' : ''}</small></button>
        <span class="badge ${p.publicationStatus}">${statusLabel(p.publicationStatus)}</span>
        ${filtering ? '' : `<span class="move"><button data-act="pmove" data-id="${esc(p.id)}" data-dir="-1" aria-label="Move ${esc(p.title)} up">↑</button><button data-act="pmove" data-id="${esc(p.id)}" data-dir="1" aria-label="Move ${esc(p.title)} down">↓</button></span>`}
      </li>`,
      )
      .join('')}</ol>
    ${items.length ? '' : '<p class="muted pad">No projects match.</p>'}`;
}

function renderMain() {
  const m = $('#main');
  if (S.tab === 'about') m.innerHTML = aboutForm();
  else if (S.tab === 'media') m.innerHTML = mediaView();
  else if (S.tab === 'trash') m.innerHTML = trashView();
  else m.innerHTML = project() ? projectForm(project()) : `<div class="empty"><h2>Select a project</h2><p>Choose a project on the left or create a new one. Changes save to your disk automatically and appear in the preview.</p></div>`;
  for (const t of $$('textarea', m)) autosize(t);
}

const field = (label, input, hint = '') => `<label class="field"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ''}</label>`;
const text = (f, v, attrs = '') => `<input type="text" data-f="${f}" value="${esc(v)}" ${attrs}>`;
const area = (f, v, attrs = '') => `<textarea data-f="${f}" rows="3" ${attrs}>${esc(v)}</textarea>`;
const need = v => (String(v || '').trim() ? '' : '<em class="req">Required to publish</em>');

function projectForm(p) {
  return `
  <div class="form-head">
    <div><h1>${esc(p.title || 'Untitled')}</h1><p class="muted">Address <code>#/project/${esc(p.id)}</code>. The address is fixed so existing links keep working.</p></div>
    <div class="row"><button data-act="duplicate">Duplicate</button><button class="danger" data-act="trash">Move to trash</button></div>
  </div>

  <section class="card">
    <h2>Publishing</h2>
    <div class="grid2">
      ${field('Status', `<select data-f="publicationStatus">${['draft', 'published', 'archived'].map(s => `<option value="${s}" ${s === p.publicationStatus ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}</select>`, 'Only Published projects are written to the public site.')}
      <label class="check"><input type="checkbox" data-f="featured" ${p.featured ? 'checked' : ''}> Featured <small>Shown in the living room of the Interactive view</small></label>
    </div>
  </section>

  <section class="card">
    <h2>Card</h2>
    ${field('Title ' + need(p.title), text('title', p.title))}
    ${field('Subtitle', text('subtitle', p.subtitle), 'Optional. Shown under the title on the project page.')}
    ${field('Card text ' + need(p.summary), area('summary', p.summary), 'One or two sentences on the gallery card and under the title.')}
    <div class="grid2">
      ${field('Category ' + need(p.category), `<select data-f="category"><option value="">Choose</option>${CATEGORIES.concat(p.category && !CATEGORIES.includes(p.category) ? [p.category] : []).map(c => `<option ${c === p.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`)}
      ${field('Project type', `<select data-f="projectType"><option value="">Not shown</option>${['Individual', 'Team'].map(t => `<option ${t === p.projectType ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    </div>
    ${field('Your role', text('individualRole', p.individualRole), 'Leave empty if not confirmed. Example: Unity Client Developer (3D Interaction and Animation)')}
    ${field('Tags', text('tags', (p.tags || []).join(', ')), 'What the project is about. Separate with commas.')}
    ${field('Technologies', text('tech', (p.tech || []).join(', ')), 'Languages, engines, libraries and tools you used. Separate with commas.')}
    <div class="cover">
      <span class="label">Cover image</span>
      ${mediaSlot('cover', p.image, 'image/*')}
      ${p.image ? field('Cover alt text', text('imageAlt', p.imageAlt)) : ''}
    </div>
  </section>

  <section class="card">
    <h2>Details</h2>
    <div class="grid3">
      ${field('Year', text('year', p.year), 'Optional')}
      ${field('Team size', text('teamSize', p.teamSize), 'Example: Team of 4')}
      ${field('Duration', text('duration', p.duration), 'Optional')}
    </div>
    ${field('Links', linksEditor(p.links || []))}
    ${field('Fallback text', area('body', p.body), 'Shown only when the project has no content blocks.')}
  </section>

  <section class="card">
    <div class="card-head"><h2>Content</h2><p class="muted small">Blocks appear on the project page in this order.</p></div>
    <div class="blocks" data-sortable="blocks">
      ${insertPoint(0)}
      ${(p.content || []).map((b, i) => blockEditor(b, i) + insertPoint(i + 1)).join('')}
    </div>
    ${(p.content || []).length ? '' : '<p class="muted">No blocks yet. The page shows the cover and fallback text.</p>'}
  </section>

  <section class="card">
    <h2>Private notes</h2>
    ${field('Notes', area('notes', p.notes), 'Stays in Studio. Never written to the public site.')}
  </section>

  <details class="card">
    <summary><h2>Advanced</h2></summary>
    <div class="grid3">
      ${field('Room (2D fallback)', `<select data-f="room">${S.ws.rooms.map(r => `<option value="${esc(r.id)}" ${r.id === p.room ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>`, 'Used when 3D is unavailable.')}
      ${field('Display status', text('status', p.status), 'Internal label, for example Hackathon.')}
      ${field('Color', text('color', p.color), 'Card accent for future use.')}
    </div>
    ${field('Contributions', `<textarea data-f="contributions" rows="3">${esc((p.contributions || []).join('\n'))}</textarea>`, 'One per line. Not shown on the page yet.')}
    <p class="muted small">3D objects that open this project are set in scene.js.</p>
  </details>`;
}

function linksEditor(links) {
  return `<div class="links">${links
    .map(
      (l, i) => `<div class="row link-row">
      <input type="text" data-link="${i}" data-k="label" value="${esc(l.label)}" placeholder="Label" aria-label="Link label">
      <input type="url" data-link="${i}" data-k="url" value="${esc(l.url)}" placeholder="https://" aria-label="Link address">
      <button data-act="link-del" data-i="${i}" aria-label="Remove link ${esc(l.label)}">Remove</button></div>`,
    )
    .join('')}<button data-act="link-add">Add link</button></div>`;
}

function insertPoint(i) {
  if (S.insertAt === i)
    return `<div class="insert is-open" role="group" aria-label="Add block">${Object.entries(BLOCKS)
      .map(([t, d]) => `<button data-act="add-block" data-type="${t}" data-at="${i}" title="${d.hint}">${d.label}</button>`)
      .join('')}<button data-act="insert-close">Cancel</button></div>`;
  return `<div class="insert"><button data-act="insert-open" data-at="${i}" aria-label="Add block here">+ Add block</button></div>`;
}

function blockSummary(b) {
  if (b.type === 'demo') return S.demos[b.demo]?.label || b.demo || '';
  const t = b.heading || b.text || b.md || b.title || b.alt || b.caption || b.filename || b.code || b.tex || b.source || b.data || b.src || '';
  return String(t).replace(/\s+/g, ' ').slice(0, 70);
}
function blockEditor(b, i) {
  const open = !S.collapsed.has(b.id);
  const k = `data-block="${b.id}"`;
  const inp = (key, v, attrs = '') => `<input type="text" ${k} data-k="${key}" value="${esc(v)}" ${attrs}>`;
  let body = '';
  if (b.type === 'text') body = field('Heading', inp('heading', b.heading)) + field('Text', `<textarea ${k} data-k="text" rows="4">${esc(b.text)}</textarea>`, 'Leave an empty line between paragraphs. **text** marks a key phrase (medium weight) and `Name` marks a code name.');
  else if (b.type === 'markdown')
    body = `<div class="mdbar" role="toolbar" aria-label="Markdown formatting">${[
      ['h2', 'Heading'],
      ['b', 'Bold'],
      ['i', 'Italic'],
      ['code', 'Code'],
      ['link', 'Link'],
      ['ul', 'List'],
      ['ol', 'Numbered'],
      ['quote', 'Quote'],
    ]
      .map(([c, l]) => `<button data-md="${c}" data-for="${b.id}">${l}</button>`)
      .join('')}</div><textarea class="mono" ${k} data-k="md" rows="6" aria-label="Markdown">${esc(b.md)}</textarea><small class="muted">Markdown: headings, emphasis, lists, quotes, links, images, tables and fenced code. Raw HTML is shown as text.</small>`;
  else if (b.type === 'image')
    body = mediaSlot('block:' + b.id, b.src, 'image/*') + field('Alt text', inp('alt', b.alt), 'Describe the image for screen readers.') + field('Caption', inp('caption', b.caption)) + (b.src ? '' : field('Placeholder shape', `<select ${k} data-k="ratio"><option value="wide" ${b.ratio === 'wide' ? 'selected' : ''}>Wide</option><option value="" ${b.ratio !== 'wide' ? 'selected' : ''}>Standard</option></select>`, 'Used until an image is added.'));
  else if (b.type === 'video') body = mediaSlot('block:' + b.id, b.src, 'video/mp4,video/webm') + `<div class="poster"><span class="label">Poster image (optional)</span>${mediaSlot('poster:' + b.id, b.poster, 'image/*')}</div>` + field('Caption', inp('caption', b.caption));
  else if (b.type === 'code')
    body = `<div class="grid2">${field('Language', inp('language', b.language, 'list="langs"'))}${field('File name', inp('filename', b.filename))}</div>${field('Code', `<textarea class="mono" ${k} data-k="code" rows="6" spellcheck="false">${esc(b.code)}</textarea>`, 'Shown as text with syntax highlighting. HLSL uses the C++ highlighter. Unknown languages stay plain.')}${field('Caption', inp('caption', b.caption))}<datalist id="langs">${LANGS.map(l => `<option value="${l}">`).join('')}</datalist>`;
  else if (b.type === 'math')
    body = field('Formula (LaTeX)', `<textarea class="mono" ${k} data-k="tex" rows="3" spellcheck="false" placeholder="S(t) = 3t^2 - 2t^3">${esc(b.tex)}</textarea>`, 'Displayed as a centred equation. For math inside a sentence, use $...$ in a Markdown block.') + checkLine(b) + field('Caption', inp('caption', b.caption));
  else if (b.type === 'diagram')
    body = field('Mermaid source', `<textarea class="mono" ${k} data-k="source" rows="6" spellcheck="false" placeholder="flowchart LR&#10;  A[Mesh] --> B[Shading]">${esc(b.source)}</textarea>`, 'Flowchart, sequence, class, state and other Mermaid diagrams. Colours follow the site theme. Links (click) are not supported. In a label, `Name` marks a code name and <br> breaks the line where you want it.') + checkLine(b) + field('Alt text', inp('alt', b.alt), 'What the diagram shows, for screen readers.') + field('Caption', inp('caption', b.caption));
  else if (b.type === 'chart')
    body = `<div class="grid2">${field('Chart type', `<select ${k} data-k="chart">${['line', 'bar', 'scatter'].map(c => `<option value="${c}" ${b.chart === c ? 'selected' : ''}>${c[0].toUpperCase() + c.slice(1)}</option>`).join('')}</select>`)}${field('Title', inp('title', b.title))}</div><div class="grid2">${field('X axis label', inp('xLabel', b.xLabel))}${field('Y axis label', inp('yLabel', b.yLabel))}</div>${field('Data', `<textarea class="mono" ${k} data-k="data" rows="6" spellcheck="false" placeholder="frame,LOD0,LOD2&#10;1,4.1,1.2&#10;2,4.3,1.1">${esc(b.data)}</textarea>`, 'First row: column names. First column: x values (numbers or labels). Up to 4 more columns, one per series. Comma or tab separated, so you can paste from a spreadsheet. Leave a cell empty for a gap.')}${checkLine(b)}${field('Alt text', inp('alt', b.alt), 'The main point of the chart, for screen readers. The numbers are also listed under the chart.')}${field('Caption', inp('caption', b.caption))}`;
  else if (b.type === 'demo') {
    const def = S.demos[b.demo];
    const params = Object.entries(def?.params || {})
      .map(([key, p]) => {
        const v = b.params?.[key] ?? p.default;
        const input =
          p.kind === 'choice'
            ? `<select ${k} data-param="${key}">${p.choices.map(c => `<option value="${c}" ${Number(v) === c ? 'selected' : ''}>${c}</option>`).join('')}</select>`
            : `<input type="number" ${k} data-param="${key}" value="${esc(v)}" min="${p.min}" max="${p.max}" step="${p.step}">`;
        return field(esc(p.label), input, esc(p.hint || ''));
      })
      .join('');
    body = `${field('Template', `<select ${k} data-k="demo">${Object.entries(S.demos).map(([id, d]) => `<option value="${id}" ${b.demo === id ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select>`, esc(def?.hint || ''))}<div class="grid2">${params}</div>${checkLine(b)}${field('Caption', inp('caption', b.caption), 'Say what the demo explains. It is a concept demo with simple shapes, not game footage or a measurement; the demo itself shows a Concept demo label.')}`;
  } else body = `<p class="req">Unsupported block type "${esc(b.type)}". It is kept as is.</p>`;
  return `<div class="block" data-id="${b.id}">
    <div class="block-head">
      <span class="handle" draggable="true" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
      <button class="block-toggle" data-act="toggle" data-id="${b.id}" aria-expanded="${open}"><strong>${esc(BLOCKS[b.type]?.label || b.type)}</strong><span class="muted">${esc(blockSummary(b))}</span></button>
      <span class="block-actions">
        <button data-act="bmove" data-id="${b.id}" data-dir="-1" aria-label="Move block up" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button data-act="bmove" data-id="${b.id}" data-dir="1" aria-label="Move block down" ${i === project().content.length - 1 ? 'disabled' : ''}>↓</button>
        <button data-act="bdup" data-id="${b.id}">Duplicate</button>
        <button class="danger" data-act="bdel" data-id="${b.id}">Delete</button>
      </span>
    </div>
    <div class="block-body" ${open ? '' : 'hidden'}>${body}</div>
  </div>`;
}

// One media slot: a preview of the current file, or a drop zone. slot = cover | block:<id> | poster:<id> | resume
function mediaSlot(slot, src, accept) {
  const isVideo = /\.(mp4|webm)$/i.test(src || '');
  const isPdf = /\.pdf$/i.test(src || '');
  if (src)
    return `<div class="slot has-file" data-slot="${slot}">
      ${isVideo ? `<video src="/site/${esc(src)}" controls preload="metadata"></video>` : isPdf ? `<span class="file">PDF</span>` : `<img src="/site/${esc(src)}" alt="">`}
      <div><code>${esc(src)}</code><div class="row"><label class="btn">Replace<input type="file" hidden accept="${accept}" data-upload="${slot}"></label><button data-act="slot-clear" data-slot="${slot}">Remove</button></div></div>
    </div>`;
  return `<div class="slot" data-slot="${slot}" tabindex="0" aria-label="Drop a file, paste, or choose a file">
    <span>Drop a file here or paste</span><label class="btn">Choose file<input type="file" hidden accept="${accept}" data-upload="${slot}"></label>
  </div>`;
}

// About lists and private notes live in ws.about. Each item is Draft or Published on its own.
// About 목록과 메모는 ws.about 에 있다. 항목마다 초안 또는 공개.
const about = () => (S.ws.about ||= { notes: '', education: [], skills: [], publications: [], awards: [] });
const ABOUT_ITEM = { education: { text: '', period: '' }, skills: { title: '', items: '' }, publications: { citation: '', url: '', project: '' }, awards: { title: '', event: '', year: '', url: '', project: '' } };
function aboutItems(list) {
  const items = (about()[list] ||= []);
  const inp = (i, k, v, type = 'text') => `<input type="${type}" data-alist="${list}" data-i="${i}" data-k="${k}" value="${esc(v || '')}">`;
  const status = (i, v) => `<select data-alist="${list}" data-i="${i}" data-k="publicationStatus">${['draft', 'published'].map(s => `<option value="${s}" ${s === v ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}</select>`;
  const projectSelect = (i, v) => `<select data-alist="${list}" data-i="${i}" data-k="project"><option value="">None</option>${S.ws.projects.map(p => `<option value="${esc(p.id)}" ${p.id === v ? 'selected' : ''}>${esc(p.title || p.id)} (${statusLabel(p.publicationStatus)})</option>`).join('')}</select>`;
  return (
    items
      .map((it, i) => {
        const fields =
          list === 'publications'
            ? `${field('Citation', `<textarea data-alist="${list}" data-i="${i}" data-k="citation" rows="3">${esc(it.citation || '')}</textarea>`)}<div class="grid2">${field('Link', inp(i, 'url', it.url, 'url'), 'Paper page, for example DBpia.')}${field('Project', projectSelect(i, it.project), 'Linked only while the project is published.')}</div>`
            : list === 'education'
            ? `<div class="grid2">${field('Period', inp(i, 'period', it.period), 'Example: 2023.03 - 2027.02')}${field('School and program', inp(i, 'text', it.text))}</div>`
            : list === 'skills'
            ? `<div class="grid2">${field('Group', inp(i, 'title', it.title), 'Example: Graphics')}${field('Skills', inp(i, 'items', it.items), 'Separate with commas.')}</div>`
            : `${field('Award', inp(i, 'title', it.title))}<div class="grid3">${field('Event', inp(i, 'event', it.event))}${field('Year', inp(i, 'year', it.year))}${field('Project', projectSelect(i, it.project), 'Linked only while the project is published.')}</div>${field('Link', inp(i, 'url', it.url, 'url'), 'Announcement or certificate page.')}`;
        return `<div class="learn">${field('Status', status(i, it.publicationStatus), 'Draft items show only in the Studio preview.')}${fields}${field('Private note', `<textarea data-alist="${list}" data-i="${i}" data-k="notes" rows="2">${esc(it.notes || '')}</textarea>`, 'Stays in Studio.')}<button data-act="about-del" data-list="${list}" data-i="${i}">Remove</button></div>`;
      })
      .join('') + `<button data-act="about-add" data-list="${list}">Add item</button>`
  );
}
function aboutForm() {
  const a = S.ws.profile;
  const t = (k, v) => `<input type="text" data-a="${k}" value="${esc(v)}">`;
  const ta = (k, v) => `<textarea data-a="${k}" rows="3">${esc(v)}</textarea>`;
  return `<div class="form-head"><div><h1>About</h1><p class="muted">One page: greeting, introduction, interests and contact links, then education, research experience, skills, publications, awards and CV.</p></div></div>
  <section class="card"><h2>Introduction</h2>
    ${field('Name', t('name', a.name))}
    ${field('Headline', t('headline', a.headline))}
    ${field('Introduction', ta('bio', a.bio))}
    ${field('Interests', ta('interests', a.interests), 'Optional. One line under the introduction. Interest areas only.')}
    ${field('Research experience', ta('research', a.research), 'General wording. No unpublished titles, methods, data or results.')}
    ${field('Research filter note', ta('researchNote', a.researchNote), 'Shown in Gallery when the Research category has no published projects.')}
  </section>
  <section class="card"><h2>Education</h2><p class="muted small">Only Published entries appear on the About page, in this order.</p>
    ${aboutItems('education')}
  </section>
  <section class="card"><h2>Currently learning</h2>
    ${(a.learning || [])
      .map(
        (l, i) => `<div class="learn"><div class="grid2">${field('Title', `<input type="text" data-learn="${i}" data-k="title" value="${esc(l.title)}">`)}${field('Link', `<input type="url" data-learn="${i}" data-k="url" value="${esc(l.url)}">`)}</div>${field('Description', `<textarea data-learn="${i}" data-k="text" rows="2">${esc(l.text)}</textarea>`)}<button data-act="learn-del" data-i="${i}">Remove</button></div>`,
      )
      .join('')}
    <button data-act="learn-add">Add item</button>
  </section>
  <section class="card"><h2>Skills</h2><p class="muted small">Only Published groups appear on the About page.</p>
    ${aboutItems('skills')}
  </section>
  <section class="card"><h2>Publications</h2><p class="muted small">Only Published entries appear on the About page.</p>
    ${aboutItems('publications')}
  </section>
  <section class="card"><h2>Awards</h2><p class="muted small">Only Published awards appear on the About page.</p>
    ${aboutItems('awards')}
  </section>
  <section class="card"><h2>CV and contact</h2>
    <span class="label">CV (PDF)</span>${mediaSlot('resume', a.resume, 'application/pdf')}
    ${field('GitHub', t('github', a.github))}
    ${field('LinkedIn', t('linkedin', a.linkedin), 'Optional')}
    ${field('Email', t('email', a.email), 'Optional. Shown publicly when filled. Separate several addresses with a comma.')}
  </section>
  <section class="card"><h2>Private notes</h2>
    ${field('Notes', `<textarea data-about-notes rows="8">${esc(about().notes || '')}</textarea>`, 'Stays in Studio. Never written to the public site.')}
  </section>`;
}

function usage() {
  const map = new Map();
  const add = (path, where) => path && map.set(path, [...(map.get(path) || []), where]);
  add(S.ws.profile.resume, 'About CV');
  for (const p of S.ws.projects) {
    add(p.image, `${p.title} cover`);
    for (const b of p.content || []) {
      add(b.src, p.title);
      add(b.poster, `${p.title} poster`);
    }
  }
  return map;
}
function mediaView() {
  if (!S.media) {
    api('GET', '/api/media').then(r => {
      S.media = r.files;
      if (S.tab === 'media') renderMain();
    });
    return '<p class="muted">Loading files</p>';
  }
  const used = usage();
  const rows = S.media
    .map(f => {
      const u = used.get(f.path) || [];
      const thumb = /\.(png|jpe?g|webp|gif|avif)$/i.test(f.path) ? `<img src="/site/${esc(f.path)}" alt="" loading="lazy">` : `<span class="file">${esc(f.path.split('.').pop().toUpperCase())}</span>`;
      return `<tr><td>${thumb}</td><td><code>${esc(f.path)}</code><br><small class="muted">${fmtSize(f.size)}</small></td>
        <td>${u.length ? esc([...new Set(u)].join(', ')) : '<span class="muted">Not used</span>'}</td>
        <td>${f.where === 'uploads' ? (f.published ? 'Published' : 'In Studio only') : 'In the site (added outside Studio)'}</td>
        <td>${f.where === 'uploads' && !u.length ? `<button class="danger" data-act="media-del" data-path="${esc(f.path)}">Delete</button>` : ''}</td></tr>`;
    })
    .join('');
  return `<div class="form-head"><div><h1>Media</h1><p class="muted">Upload files inside a project or About. Unused Studio uploads can be deleted here.</p></div><button data-act="media-reload">Refresh</button></div>
    <table class="media"><thead><tr><th></th><th>File</th><th>Used in</th><th>Location</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="muted">No files yet.</td></tr>'}</tbody></table>`;
}
function trashView() {
  if (!S.backups)
    api('GET', '/api/backups').then(r => {
      S.backups = r.backups;
      if (S.tab === 'trash') renderMain();
    });
  return `<div class="form-head"><div><h1>Trash</h1><p class="muted">Deleted projects can be restored as drafts.</p></div></div>
  <section class="card">${
    S.ws.trash.length
      ? `<ul class="trash">${S.ws.trash.map(p => `<li><span><strong>${esc(p.title)}</strong> <small class="muted">${esc(p.id)}</small></span><span class="row"><button data-act="restore" data-id="${esc(p.id)}">Restore</button><button class="danger" data-act="purge" data-id="${esc(p.id)}">Delete forever</button></span></li>`).join('')}</ul>`
      : '<p class="muted">Trash is empty.</p>'
  }</section>
  <section class="card"><h2>Backups</h2><p class="muted small">Studio keeps the 40 most recent copies of the workspace in studio/drafts/backups.</p>
  ${S.backups ? (S.backups.length ? `<ul class="trash">${S.backups.map(b => `<li><span>${esc(b.name.replace(/^portfolio-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d).*$/, '$1-$2-$3 $4:$5:$6 UTC'))} <small class="muted">${fmtSize(b.size)}</small></span><button data-act="backup-restore" data-name="${esc(b.name)}">Restore</button></li>`).join('')}</ul>` : '<p class="muted">No backups yet.</p>') : '<p class="muted">Loading</p>'}
  </section>`;
}

function autosize(t) {
  t.style.height = 'auto';
  t.style.height = Math.min(640, t.scrollHeight + 2) + 'px';
}

/* ── Preview · 미리보기 ─────────────────────────────────────────────────────────────────────── */
function previewHash() {
  if (S.tab === 'about') return '#/about';
  if (S.tab === 'projects' && project() && S.previewRoute === 'page') return '#/project/' + project().id;
  return '#/';
}
function renderPreviewBar() {
  const r = $('#preview-route');
  r.innerHTML = S.tab === 'projects' && project() ? `<button data-pr="page" aria-pressed="${S.previewRoute === 'page'}">Project page</button><button data-pr="gallery" aria-pressed="${S.previewRoute === 'gallery'}">Gallery</button>` : `<span class="muted small">${S.tab === 'about' ? 'About page' : 'Gallery'}</span>`;
  for (const b of $$('[data-pw]')) b.setAttribute('aria-pressed', b.dataset.pw === S.previewWidth);
  for (const b of $$('[data-pt]')) b.setAttribute('aria-pressed', b.dataset.pt === S.previewTheme);
  $('.preview-frame').classList.toggle('is-mobile', S.previewWidth === 'mobile');
  const frame = $('#frame');
  const want = '/site/' + previewHash();
  if (frame.dataset.want !== want) {
    frame.dataset.want = want;
    localStorage.setItem('oos-theme', S.previewTheme);
    frame.src = want;
  }
}
// Reload the real page after a save, keeping the scroll position. 저장 후 실제 페이지를 다시 읽는다.
function refreshPreview() {
  const frame = $('#frame');
  let y = 0;
  try {
    y = frame.contentWindow.scrollY;
  } catch {}
  localStorage.setItem('oos-theme', S.previewTheme);
  frame.onload = () => {
    frame.onload = null;
    try {
      frame.contentWindow.scrollTo(0, y);
    } catch {}
  };
  try {
    frame.contentWindow.location.reload();
  } catch {
    frame.src = frame.dataset.want;
  }
}

/* ── Edits · 편집 ──────────────────────────────────────────────────────────────────────────── */
function setField(p, f, el) {
  if (f === 'featured') p.featured = el.checked;
  else if (f === 'tags' || f === 'tech') p[f] = el.value.split(',').map(s => s.trim()).filter(Boolean);
  else if (f === 'contributions') p.contributions = el.value.split('\n').map(s => s.trim()).filter(Boolean);
  else p[f] = el.value;
  if (f === 'category' && ROOM_FOR[el.value] && p.publicationStatus === 'draft') p.room = ROOM_FOR[el.value];
}
function onInput(e) {
  const el = e.target;
  if (el.matches('textarea')) autosize(el);
  if (el.dataset.filter) {
    S.filter[el.dataset.filter] = el.value;
    renderSide();
    const again = $(`[data-filter="${el.dataset.filter}"]`);
    if (again && el.type === 'search') {
      again.focus();
      again.setSelectionRange(el.value.length, el.value.length);
    }
    return;
  }
  const p = project();
  const structural = el.matches('select, [type=checkbox]');
  if (el.dataset.f && p)
    change(() => setField(p, el.dataset.f, el), { typing: !structural, render: false });
  else if (el.dataset.block && p) {
    const b = p.content.find(x => x.id === el.dataset.block);
    if (el.dataset.param) change(() => (b.params = { ...b.params, [el.dataset.param]: el.value === '' ? '' : Number(el.value) }), { typing: !structural, render: false });
    // A new template starts from its own defaults. 템플릿을 바꾸면 기본값부터.
    else if (el.dataset.k === 'demo') change(() => ((b.demo = el.value), (b.params = {})), { render: true });
    else change(() => (b[el.dataset.k] = el.value), { typing: !structural, render: structural });
    if (TECHNICAL.includes(b.type)) queueCheck(b, 450);
  } else if (el.dataset.link && p) change(() => (p.links[+el.dataset.link][el.dataset.k] = el.value), { typing: true, render: false });
  else if (el.dataset.a) change(() => (S.ws.profile[el.dataset.a] = el.value), { typing: true, render: false });
  else if (el.dataset.alist)
    change(() => (about()[el.dataset.alist][+el.dataset.i][el.dataset.k] = el.value), { typing: !structural, render: false });
  else if ('aboutNotes' in el.dataset) change(() => (about().notes = el.value), { typing: true, render: false });
  else if (el.dataset.learn) change(() => (S.ws.profile.learning[+el.dataset.learn][el.dataset.k] = el.value), { typing: true, render: false });
  if (el.dataset.f === 'title' || el.dataset.f === 'publicationStatus' || el.dataset.f === 'featured' || el.dataset.f === 'category') {
    renderSide();
    if (el.dataset.f === 'title') $('.form-head h1').textContent = el.value || 'Untitled';
    if (el.dataset.f === 'category' && $('[data-f=room]')) $('[data-f=room]').value = p.room;
  }
}

function moveProject(id, dir) {
  const list = ordered();
  const i = list.findIndex(p => p.id === id), j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  change(() => list.forEach((p, k) => (p.priority = (k + 1) * 10)));
}
function reorderProjects(id, toIndex) {
  const list = ordered();
  const from = list.findIndex(p => p.id === id);
  const [p] = list.splice(from, 1);
  list.splice(toIndex > from ? toIndex - 1 : toIndex, 0, p);
  change(() => list.forEach((q, k) => (q.priority = (k + 1) * 10)));
}
function moveBlock(id, toIndex) {
  const c = project().content;
  const from = c.findIndex(b => b.id === id);
  if (from < 0 || toIndex === from || toIndex === from + 1) return;
  change(() => {
    const [b] = c.splice(from, 1);
    c.splice(toIndex > from ? toIndex - 1 : toIndex, 0, b);
  });
}
function newBlock(type) {
  const base = { id: uid(), type };
  return { ...base, ...{ text: { heading: '', text: '' }, markdown: { md: '' }, image: { src: '', alt: '', caption: '' }, video: { src: '', poster: '', caption: '' }, code: { language: '', filename: '', code: '', caption: '' }, math: { tex: '', caption: '' }, diagram: { source: '', alt: '', caption: '' }, chart: { chart: 'line', title: '', xLabel: '', yLabel: '', data: '', alt: '', caption: '' }, demo: { demo: 'smoothstep', params: {}, caption: '' } }[type] };
}

/* ── Technical block checks · 기술 블록 검사 ──────────────────────────────────────────────────────
   The server renders the block the way the export will and reports only the error. The result itself
   is seen in the preview (the real public page). 서버가 내보내기와 같은 방식으로 검사하고 오류만 알려 준다. */
const checkKey = b => JSON.stringify([b.type, b.tex, b.source, b.chart, b.data, b.xLabel, b.yLabel, b.demo]);
function checkLine(b) {
  const c = S.checks.get(b.id);
  if (!c || c.key !== checkKey(b)) queueCheck(b);
  const error = c && c.key === checkKey(b) ? c.error : '';
  return `<p class="tech-check${error ? ' is-error' : ''}" data-check="${b.id}" role="status">${esc(error)}</p>`;
}
const checkTimers = new Map();
function queueCheck(b, delay = 0) {
  clearTimeout(checkTimers.get(b.id));
  checkTimers.set(
    b.id,
    setTimeout(async () => {
      const key = checkKey(b);
      let error = '';
      try {
        error = (await api('POST', '/api/technical', { block: b })).error;
      } catch (e) {
        error = 'Could not check this block: ' + e.message;
      }
      if (key !== checkKey(b)) return; // edited again meanwhile
      S.checks.set(b.id, { key, error });
      const el = $(`[data-check="${b.id}"]`);
      if (el) {
        el.textContent = error;
        el.classList.toggle('is-error', !!error);
      }
    }, delay),
  );
}
async function setSlot(slot, file) {
  const p = project();
  const scope = slot === 'resume' ? 'about' : 'projects/' + p.id;
  const path = await upload(file, scope);
  change(() => {
    if (slot === 'resume') S.ws.profile.resume = path;
    else if (slot === 'cover') {
      p.image = path;
      if (!p.imageAlt) p.imageAlt = p.title;
    } else {
      const [kind, id] = slot.split(':');
      const b = p.content.find(x => x.id === id);
      if (kind === 'poster') b.poster = path;
      else {
        b.src = path;
        if (b.type === 'image' && !b.alt) b.alt = '';
      }
    }
  }, { render: true });
}
function clearSlot(slot) {
  const p = project();
  change(() => {
    if (slot === 'resume') S.ws.profile.resume = '';
    else if (slot === 'cover') {
      delete p.image;
      delete p.imageAlt;
    } else {
      const [kind, id] = slot.split(':');
      const b = p.content.find(x => x.id === id);
      if (kind === 'poster') b.poster = '';
      else b.src = '';
    }
  }, { render: true });
}
function mdFormat(id, kind) {
  const t = $(`textarea[data-block="${id}"][data-k="md"]`);
  const [a, z] = [t.selectionStart, t.selectionEnd];
  const sel = t.value.slice(a, z);
  const wrap = { b: ['**', '**', 'bold'], i: ['_', '_', 'italic'], code: ['`', '`', 'code'], link: ['[', '](https://)', 'link text'] }[kind];
  let out, ca, cz;
  if (wrap) {
    const inner = sel || wrap[2];
    out = wrap[0] + inner + wrap[1];
    ca = a + wrap[0].length;
    cz = ca + inner.length;
  } else {
    const prefix = { h2: '## ', ul: '- ', ol: '1. ', quote: '> ' }[kind];
    const ls = t.value.lastIndexOf('\n', a - 1) + 1;
    const block = t.value.slice(ls, z) || '';
    out = block.split('\n').map((l, k) => (kind === 'ol' ? `${k + 1}. ` : prefix) + l).join('\n');
    t.setSelectionRange(ls, z);
    ca = ls;
    cz = ls + out.length;
  }
  t.focus();
  t.setRangeText(out, t.selectionStart, t.selectionEnd, 'select');
  t.setSelectionRange(ca, cz);
  t.dispatchEvent(new Event('input', { bubbles: true }));
}

/* ── Dialogs · 대화상자 ─────────────────────────────────────────────────────────────────────── */
function dialog(html, onSubmit) {
  const d = $('#dialog');
  d.innerHTML = `<form method="dialog">${html}</form>`;
  const form = $('form', d);
  form.onsubmit = async e => {
    const action = e.submitter?.value;
    if (action === 'cancel' || !onSubmit) return;
    e.preventDefault();
    try {
      if ((await onSubmit(action, form)) !== false) d.close();
    } catch (err) {
      const msg = $('.dialog-error', d) || form.appendChild(Object.assign(document.createElement('p'), { className: 'dialog-error req' }));
      msg.textContent = err.message;
    }
  };
  if (!d.open) d.showModal();
  $('input, button.primary', d)?.focus();
}
const confirmBox = (title, body, label = 'Confirm', danger = true) =>
  new Promise(ok => {
    dialog(`<h2>${esc(title)}</h2><p>${body}</p><div class="dialog-actions"><button value="cancel">Cancel</button><button value="ok" class="${danger ? 'danger' : 'primary'}">${esc(label)}</button></div>`, () => ok(true));
    $('#dialog').addEventListener('close', () => ok(false), { once: true });
  });

function newProjectDialog(copyFrom) {
  const taken = id => S.ws.projects.some(p => p.id === id) || S.ws.trash.some(p => p.id === id);
  dialog(
    `<h2>${copyFrom ? 'Duplicate project' : 'New project'}</h2>
    ${field('Title', `<input name="title" required value="${esc(copyFrom ? copyFrom.title + ' copy' : '')}">`)}
    ${field('Address', `<input name="id" required pattern="[a-z0-9][a-z0-9-]{0,63}" value="${esc(copyFrom ? copyFrom.id + '-copy' : '')}">`, 'Lowercase letters, numbers and hyphens. Becomes #/project/<address> and cannot change later.')}
    ${copyFrom ? '' : field('Category', `<select name="category">${CATEGORIES.map(c => `<option>${c}</option>`).join('')}</select>`)}
    <div class="dialog-actions"><button value="cancel" formnovalidate>Cancel</button><button value="ok" class="primary">${copyFrom ? 'Duplicate' : 'Create draft'}</button></div>`,
    (action, form) => {
      const v = n => form.elements.namedItem(n).value.trim();
      const id = v('id');
      if (taken(id)) throw new Error('That address is already used by another project.');
      const max = Math.max(0, ...S.ws.projects.map(p => p.priority || 0));
      const p = copyFrom
        ? { ...structuredClone(copyFrom), id, title: v('title'), priority: max + 10, publicationStatus: 'draft', featured: false }
        : { id, priority: max + 10, projectType: '', contributions: [], title: v('title'), category: v('category'), room: ROOM_FOR[v('category')] || 'archive', featured: false, tags: [], summary: '', body: '', links: [], content: [], publicationStatus: 'draft', notes: '' };
      if (p.content) p.content = p.content.map(b => ({ ...b, id: uid() }));
      change(() => S.ws.projects.push(p));
      S.current = id;
      S.tab = 'projects';
      renderAll();
    },
  );
  const t = $('#dialog [name=title]'), i = $('#dialog [name=id]');
  let touched = false;
  i.addEventListener('input', () => (touched = true));
  t.addEventListener('input', () => {
    if (!touched) i.value = slug(t.value);
  });
}

async function preparePublish() {
  await flush();
  if (save.dirty) await new Promise(r => setTimeout(r, 800));
  let plan;
  try {
    plan = await api('POST', '/api/publish/prepare', {});
  } catch (e) {
    return setNote('Prepare publish failed: ' + e.message, true);
  }
  const list = (items, cls) => (items.length ? `<ul class="${cls}">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '');
  const nothing = !plan.fileChanged && !plan.copies.length && !plan.removals.length;
  dialog(
    `<h2>Prepare publish</h2>
    <p class="muted">Checks the published projects and shows what would change in the public files. Nothing is written until you confirm, and nothing is pushed.</p>
    ${plan.errors.length ? `<h3>Fix before publishing</h3>${list(plan.errors, 'errors')}` : ''}
    ${plan.warnings.length ? `<h3>Check</h3>${list(plan.warnings, 'warnings')}` : ''}
    <h3>Changes</h3>${nothing ? '<p>The public files already match Studio.</p>' : list(plan.changes, 'changes')}
    ${plan.copies.length ? `<h3>Media to copy into assets/</h3>${list(plan.copies, 'files')}` : ''}
    ${plan.removals.length ? `<h3>Media to remove from assets/</h3>${list(plan.removals, 'files')}` : ''}
    <div class="dialog-actions"><button value="cancel">Close</button>${nothing ? '' : `<button value="ok" class="primary" ${plan.errors.length ? 'disabled' : ''}>Write public files</button>`}</div>`,
    async () => {
      const r = await api('POST', '/api/publish/apply', { baseHash: plan.baseHash });
      S.rev = r.revision;
      S.publicChanged = false;
      S.media = null;
      const reload = await api('GET', '/api/workspace');
      S.ws = reload.workspace;
      S.rev = reload.revision;
      renderAll();
      dialog(`<h2>Public files written</h2>${list([...r.written, ...r.copied.map(f => 'Copied ' + f), ...r.removed.map(f => 'Removed ' + f)], 'files') || '<p>No file changes.</p>'}<p>Review the changes in Source Control or with <code>git diff</code>, then commit and push yourself. Studio never pushes.</p><div class="dialog-actions"><button value="cancel" class="primary">Done</button></div>`);
      return false;
    },
  );
}

/* ── Events · 이벤트 ───────────────────────────────────────────────────────────────────────── */
document.addEventListener('input', e => {
  if (e.target.closest('#dialog')) return;
  onInput(e);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.upload && el.files[0]) setSlot(el.dataset.upload, el.files[0]).catch(() => {});
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button, [data-tab]');
  if (!b || b.closest('#dialog')) return;
  const act = b.dataset.act;
  const p = project();
  if (b.dataset.tab) {
    S.tab = b.dataset.tab;
    S.insertAt = null;
    if (S.tab === 'media') S.media = null;
    if (S.tab === 'trash') S.backups = null;
    renderAll();
  } else if (b.dataset.narrow) {
    S.narrow = b.dataset.narrow;
    document.body.dataset.narrow = S.narrow;
    for (const x of $$('[data-narrow]')) x.setAttribute('aria-pressed', x.dataset.narrow === S.narrow);
  } else if (b.dataset.pw) {
    S.previewWidth = b.dataset.pw;
    renderPreviewBar();
  } else if (b.dataset.pt) {
    S.previewTheme = b.dataset.pt;
    renderPreviewBar();
    refreshPreview();
  } else if (b.dataset.pr) {
    S.previewRoute = b.dataset.pr;
    renderPreviewBar();
  } else if (b.dataset.md) mdFormat(b.dataset.for, b.dataset.md);
  else if (b.id === 'undo') undoRedo('undo', 'redo');
  else if (b.id === 'redo') undoRedo('redo', 'undo');
  else if (b.id === 'retry') flush();
  else if (b.id === 'reload') refreshPreview();
  else if (b.id === 'prepare') preparePublish();
  else if (act === 'new-project') newProjectDialog();
  else if (act === 'open') {
    S.current = b.dataset.id;
    S.insertAt = null;
    S.previewRoute = 'page';
    renderAll();
    $('#main').scrollTo(0, 0);
  } else if (act === 'pmove') moveProject(b.dataset.id, +b.dataset.dir);
  else if (act === 'duplicate') newProjectDialog(p);
  else if (act === 'trash') {
    if (await confirmBox('Move to trash?', `“${esc(p.title)}” leaves the gallery the next time you write public files. You can restore it from Trash.`, 'Move to trash'))
      change(() => {
        S.ws.projects = S.ws.projects.filter(x => x !== p);
        S.ws.trash.push({ ...p, deletedAt: new Date().toISOString() });
        S.current = null;
      }, { render: true });
  } else if (act === 'restore') {
    const t = S.ws.trash.find(x => x.id === b.dataset.id);
    if (S.ws.projects.some(x => x.id === t.id)) return setNote('A project with this address already exists.', true);
    change(() => {
      S.ws.trash = S.ws.trash.filter(x => x !== t);
      const { deletedAt, ...rest } = t;
      S.ws.projects.push({ ...rest, publicationStatus: 'draft' });
    }, { render: true });
  } else if (act === 'purge') {
    const t = S.ws.trash.find(x => x.id === b.dataset.id);
    if (await confirmBox('Delete forever?', `“${esc(t.title)}” is removed from Studio. Older backups still contain it.`, 'Delete forever')) change(() => (S.ws.trash = S.ws.trash.filter(x => x !== t)), { render: true });
  } else if (act === 'backup-restore') {
    if (!(await confirmBox('Restore this backup?', 'The current workspace is backed up first, then replaced. Undo history is cleared.', 'Restore', false))) return;
    await flush();
    const r = await api('POST', '/api/backups/restore', { name: b.dataset.name });
    Object.assign(S, { ws: r.workspace, rev: r.revision, publicChanged: r.publicChanged, backups: null });
    history.undo = [];
    history.redo = [];
    if (S.current && !project()) S.current = null;
    renderAll();
    setNote('Backup restored');
  } else if (act === 'import-public') {
    if (!(await confirmBox('Import edits from projects.js?', 'Published projects, About, rooms and settings are replaced with the file’s version. Drafts, archived projects and private notes stay. A backup is made first.', 'Import', false))) return;
    await flush();
    const r = await api('POST', '/api/import-public', {});
    Object.assign(S, { ws: r.workspace, rev: r.revision, publicChanged: false });
    history.undo = [];
    history.redo = [];
    if (S.current && !project()) S.current = null;
    renderAll();
  } else if (act === 'dismiss-banner') {
    S.bannerHidden = true;
    renderBanner();
  } else if (act === 'link-add') change(() => (p.links = [...(p.links || []), { label: '', url: '' }]), { render: true });
  else if (act === 'link-del') change(() => p.links.splice(+b.dataset.i, 1), { render: true });
  else if (act === 'about-add') change(() => about()[b.dataset.list].push({ ...ABOUT_ITEM[b.dataset.list], publicationStatus: 'draft', notes: '' }), { render: true });
  else if (act === 'about-del') change(() => about()[b.dataset.list].splice(+b.dataset.i, 1), { render: true });
  else if (act === 'learn-add') change(() => (S.ws.profile.learning = [...(S.ws.profile.learning || []), { title: '', text: '', url: '' }]), { render: true });
  else if (act === 'learn-del') change(() => S.ws.profile.learning.splice(+b.dataset.i, 1), { render: true });
  else if (act === 'insert-open') {
    S.insertAt = +b.dataset.at;
    renderMain();
    $('.insert.is-open button')?.focus();
  } else if (act === 'insert-close') {
    S.insertAt = null;
    renderMain();
  } else if (act === 'add-block') {
    const blk = newBlock(b.dataset.type);
    S.insertAt = null;
    change(() => (p.content = p.content || []).splice(+b.dataset.at, 0, blk), { render: true });
    $(`.block[data-id="${blk.id}"] input, .block[data-id="${blk.id}"] textarea, .block[data-id="${blk.id}"] .slot`)?.focus();
  } else if (act === 'toggle') {
    S.collapsed.has(b.dataset.id) ? S.collapsed.delete(b.dataset.id) : S.collapsed.add(b.dataset.id);
    renderMain();
  } else if (act === 'bmove') {
    const i = p.content.findIndex(x => x.id === b.dataset.id);
    moveBlock(b.dataset.id, +b.dataset.dir < 0 ? i - 1 : i + 2);
    $(`.block[data-id="${b.dataset.id}"] [data-act=bmove][data-dir="${b.dataset.dir}"]`)?.focus();
  } else if (act === 'bdup') {
    const i = p.content.findIndex(x => x.id === b.dataset.id);
    change(() => p.content.splice(i + 1, 0, { ...structuredClone(p.content[i]), id: uid() }), { render: true });
  } else if (act === 'bdel') {
    const blk = p.content.find(x => x.id === b.dataset.id);
    if (await confirmBox('Delete this block?', `${esc(BLOCKS[blk.type]?.label || blk.type)} block. You can undo this.`, 'Delete')) change(() => (p.content = p.content.filter(x => x !== blk)), { render: true });
  } else if (act === 'slot-clear') clearSlot(b.dataset.slot);
  else if (act === 'media-reload') {
    S.media = null;
    renderMain();
  } else if (act === 'media-del') {
    if (!(await confirmBox('Delete this file?', `<code>${esc(b.dataset.path)}</code> is removed from studio/uploads.`, 'Delete'))) return;
    try {
      await api('DELETE', '/api/media?path=' + encodeURIComponent(b.dataset.path));
      S.media = null;
      renderMain();
    } catch (err) {
      setNote(err.message, true);
    }
  }
});
document.addEventListener('keydown', e => {
  const typing = e.target.closest('input, textarea, select, [contenteditable]');
  if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undoRedo(e.shiftKey ? 'redo' : 'undo', e.shiftKey ? 'undo' : 'redo');
  } else if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    undoRedo('redo', 'undo');
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    flush();
  } else if (e.key === 'Tab' && e.target.matches('textarea.mono') && !e.shiftKey) {
    e.preventDefault();
    e.target.setRangeText('  ', e.target.selectionStart, e.target.selectionEnd, 'end');
    e.target.dispatchEvent(new Event('input', { bubbles: true }));
  } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.slot:not(.has-file)')) {
    e.preventDefault();
    $('input[type=file]', e.target).click();
  }
});
// Paste an image: into the focused image slot, or as a new image block. 이미지 붙여넣기.
document.addEventListener('paste', e => {
  const file = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/'));
  if (!file || S.tab !== 'projects' || !project()) return;
  const slot = e.target.closest?.('[data-slot]');
  if (slot) {
    e.preventDefault();
    return setSlot(slot.dataset.slot, file).catch(() => {});
  }
  if (e.target.closest('input, textarea')) return;
  e.preventDefault();
  const blk = newBlock('image');
  change(() => (project().content = project().content || []).push(blk), { render: true });
  setSlot('block:' + blk.id, file).catch(() => {});
});

// Drag and drop: files onto slots, blocks and projects to reorder. 끌어서 놓기.
let drag = null;
document.addEventListener('dragstart', e => {
  const item = e.target.closest?.('.handle')?.closest('[data-sortable] > [data-id]');
  if (!item) return;
  drag = { id: item.dataset.id, list: item.parentElement.dataset.sortable };
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', drag.id);
  e.dataTransfer.setDragImage(item, 16, 16);
  item.classList.add('is-dragging');
});
document.addEventListener('dragend', () => {
  drag = null;
  $$('.is-dragging, .drop-before, .drop-after, .drop-file').forEach(x => x.classList.remove('is-dragging', 'drop-before', 'drop-after', 'drop-file'));
});
function dropTarget(e) {
  const item = e.target.closest?.('[data-sortable] > [data-id]');
  if (!item || !drag || item.parentElement.dataset.sortable !== drag.list) return null;
  const r = item.getBoundingClientRect();
  return { item, after: e.clientY > r.top + r.height / 2 };
}
document.addEventListener('dragover', e => {
  const slot = e.target.closest?.('[data-slot]');
  if (slot && e.dataTransfer.types.includes('Files')) {
    e.preventDefault();
    slot.classList.add('drop-file');
    return;
  }
  const t = dropTarget(e);
  if (!t) return;
  e.preventDefault();
  $$('.drop-before, .drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
  t.item.classList.add(t.after ? 'drop-after' : 'drop-before');
});
document.addEventListener('dragleave', e => e.target.closest?.('[data-slot]')?.classList.remove('drop-file'));
document.addEventListener('drop', e => {
  const slot = e.target.closest?.('[data-slot]');
  if (slot && e.dataTransfer.files.length) {
    e.preventDefault();
    slot.classList.remove('drop-file');
    return setSlot(slot.dataset.slot, e.dataTransfer.files[0]).catch(() => {});
  }
  const t = dropTarget(e);
  if (!t) return;
  e.preventDefault();
  const siblings = [...t.item.parentElement.children].filter(x => x.dataset.id);
  const to = siblings.indexOf(t.item) + (t.after ? 1 : 0);
  if (drag.list === 'projects') reorderProjects(drag.id, to);
  else moveBlock(drag.id, to);
});
// Stop the browser from opening files dropped outside a slot. 영역 밖에 놓은 파일은 열지 않음.
window.addEventListener('dragover', e => e.dataTransfer.types.includes('Files') && !e.target.closest?.('[data-slot]') && e.preventDefault());
window.addEventListener('drop', e => e.dataTransfer.files.length && !e.target.closest?.('[data-slot]') && e.preventDefault());

/* ── Start · 시작 ──────────────────────────────────────────────────────────────────────────── */
(async () => {
  try {
    const [r, d] = await Promise.all([api('GET', '/api/workspace'), api('GET', '/api/demos')]);
    Object.assign(S, { ws: r.workspace, rev: r.revision, publicChanged: r.publicChanged, demos: d.demos });
    S.current = ordered()[0]?.id || null;
    document.body.dataset.narrow = S.narrow;
    renderAll();
  } catch (e) {
    $('#main').innerHTML = `<div class="empty"><h2>Studio could not load</h2><p>${esc(e.message)}</p></div>`;
  }
})();
