// Portfolio data: import from projects.js, workspace <-> public data, projects.js writer, publish checks.
// 포트폴리오 데이터: projects.js 가져오기, 작업 데이터와 공개 데이터 변환, projects.js 생성, 발행 검사.
import vm from 'node:vm';
import { createHash, randomBytes } from 'node:crypto';
import MarkdownIt from 'markdown-it';
import { highlight, grammar, mathPlugin, renderMath, renderChart, diagramHtml, warmDiagrams } from './technical.mjs';
import { DEMOS, demoParams, demoHtml } from './demos.mjs';
export { DEMOS };

export const SCHEMA_VERSION = 1;
export const PUBLICATION = ['draft', 'published', 'archived'];
export const BLOCK_TYPES = ['text', 'markdown', 'image', 'video', 'code', 'math', 'diagram', 'chart', 'demo'];
export const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const sha256 = text => createHash('sha256').update(text).digest('hex');
export const newBlockId = () => 'b' + randomBytes(4).toString('hex');

/* ── Reading the public file · 공개 파일 읽기 ─────────────────────────────────────────────────── */
export function readPublic(code) {
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { timeout: 1000 });
  const data = sandbox.window.PORTFOLIO;
  if (!data || !Array.isArray(data.projects)) throw new Error('projects.js does not define window.PORTFOLIO.projects');
  return JSON.parse(JSON.stringify(data));
}

// Public data -> workspace. Studio-only fields: publicationStatus, notes, block ids, and `about`.
// About lists (skills, awards) live in ws.about so draft items are never part of ws.profile:
// an older Studio that copies ws.profile to the public file still cannot publish them.
// About 목록은 ws.about 에 두어 초안 항목이 ws.profile 에 섞이지 않게 한다.
export const ABOUT_LISTS = {
  education: ['text', 'period'],
  skills: ['title', 'items'],
  publications: ['citation', 'url', 'project'],
  awards: ['title', 'event', 'year', 'url', 'project'],
};
// Education was one string before v0.17: it becomes a single item. 예전 문자열 학력은 항목 하나로.
const listOf = v => (typeof v === 'string' ? (v.trim() ? [{ text: v.trim() }] : []) : v || []);
export function aboutFromProfile(profile = {}) {
  const about = { notes: '' };
  for (const k of Object.keys(ABOUT_LISTS)) about[k] = listOf(profile[k]).map(i => ({ ...i, publicationStatus: 'published', notes: '' }));
  return about;
}
const profileWithoutLists = (profile = {}) => {
  const out = { ...profile };
  for (const k of Object.keys(ABOUT_LISTS)) delete out[k];
  return out;
};
// Import: the file's published About items replace the workspace's published ones; drafts and notes stay.
// 가져오기: 공개 항목은 파일 기준, 초안 항목과 메모는 그대로.
export function mergeAbout(current = {}, pubProfile = {}) {
  const fresh = aboutFromProfile(pubProfile);
  const out = { notes: current.notes || '' };
  for (const k of Object.keys(ABOUT_LISTS)) {
    const old = current[k] || [];
    out[k] = [
      ...fresh[k].map(i => ({ ...i, notes: old.find(o => o.publicationStatus === 'published' && o[ABOUT_LISTS[k][0]] === i[ABOUT_LISTS[k][0]])?.notes || '' })),
      ...old.filter(o => o.publicationStatus !== 'published'),
    ];
  }
  return out;
}
export function toWorkspace(pub, publicHash) {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: pub.settings || {},
    profile: profileWithoutLists(pub.profile || {}),
    about: aboutFromProfile(pub.profile || {}),
    rooms: pub.rooms || [],
    projects: pub.projects.map(p => withStudioFields(p, 'published')),
    trash: [],
    meta: { publicHash, importedAt: new Date().toISOString() },
  };
}
export function withStudioFields(p, status) {
  const { content, ...rest } = p;
  const out = { ...rest, publicationStatus: status, notes: '' };
  if (content) out.content = content.map(b => ({ id: newBlockId(), ...b }));
  return out;
}

/* ── Workspace -> public data · 작업 데이터에서 공개 데이터로 ─────────────────────────────────────── */
const PROJECT_ORDER = ['id', 'priority', 'projectType', 'individualRole', 'contributions', 'title', 'subtitle', 'category', 'room', 'featured', 'year', 'status', 'teamSize', 'duration', 'tags', 'tech', 'art', 'color', 'image', 'imageAlt', 'summary', 'body', 'links', 'content'];
const PROJECT_OPTIONAL = ['individualRole', 'subtitle', 'year', 'status', 'teamSize', 'duration', 'image', 'imageAlt', 'art', 'color'];
const BLOCK_ORDER = {
  text: ['type', 'heading', 'text'],
  markdown: ['type', 'md', 'html'],
  image: ['type', 'src', 'alt', 'ratio', 'caption'],
  video: ['type', 'src', 'poster', 'caption'],
  code: ['type', 'language', 'filename', 'code', 'html', 'caption'],
  math: ['type', 'tex', 'html', 'caption'],
  diagram: ['type', 'source', 'alt', 'html', 'caption'],
  chart: ['type', 'chart', 'title', 'xLabel', 'yLabel', 'data', 'alt', 'html', 'caption'],
  demo: ['type', 'demo', 'params', 'html', 'caption'],
};
const BLOCK_OPTIONAL = ['heading', 'caption', 'poster', 'filename', 'language', 'ratio', 'title', 'xLabel', 'yLabel'];
const PROFILE_ORDER = ['name', 'headline', 'bio', 'education', 'interests', 'research', 'researchNote', 'learning', 'skills', 'publications', 'awards', 'github', 'linkedin', 'email', 'resume'];
const PROFILE_OPTIONAL = ['interests', 'research', 'researchNote', 'linkedin'];
const PRIVATE_KEYS = ['publicationStatus', 'notes'];

const ordered = (obj, order) => {
  const out = {};
  for (const k of order) if (k in obj) out[k] = obj[k];
  for (const k of Object.keys(obj)) if (!(k in out)) out[k] = obj[k];
  return out;
};
const dropEmpty = (obj, keys) => {
  for (const k of keys) if (obj[k] === '' || obj[k] === undefined || obj[k] === null) delete obj[k];
  return obj;
};

// Fenced code is highlighted like Code blocks; $math$ and $$math$$ go through KaTeX.
// 펜스 코드는 코드 블록과 같이 강조하고, $수식$ 은 KaTeX 로 만든다.
const md = new MarkdownIt({ html: false, linkify: true, typographer: false, highlight: (code, lang) => (grammar(lang) ? highlight(code, lang) : '') });
md.use(mathPlugin);
// The hljs class sets the token colours from style.css. hljs 클래스로 토큰 색을 맞춘다.
const fence = md.renderer.rules.fence;
md.renderer.rules.fence = (tokens, i, opts, env, self) => {
  const lang = grammar(tokens[i].info.trim().split(/\s+/)[0]);
  const html = fence(tokens, i, opts, env, self);
  return lang ? html.replace('<code class="language-', '<code class="hljs language-') : html;
};
// The page title is the only h1: Markdown headings start at h2. 상세 제목만 h1, Markdown 제목은 h2부터.
md.renderer.rules.heading_open = (tokens, i, opts, env, self) => {
  const t = tokens[i];
  t.tag = 'h' + Math.min(6, Number(t.tag.slice(1)) + (t.tag === 'h1' ? 1 : 0));
  return self.renderToken(tokens, i, opts);
};
md.renderer.rules.heading_close = (tokens, i, opts, env, self) => {
  const t = tokens[i];
  if (t.tag === 'h1') t.tag = 'h2';
  return self.renderToken(tokens, i, opts);
};
const linkOpen = md.renderer.rules.link_open || ((tokens, i, opts, env, self) => self.renderToken(tokens, i, opts));
md.renderer.rules.link_open = (tokens, i, opts, env, self) => {
  const href = tokens[i].attrGet('href') || '';
  if (/^https?:\/\//i.test(href)) {
    tokens[i].attrSet('target', '_blank');
    tokens[i].attrSet('rel', 'noopener noreferrer');
  }
  return linkOpen(tokens, i, opts, env, self);
};
export const renderMarkdown = (text, env = {}) => md.render(String(text || ''), env).trim();
export const markdownErrors = text => {
  const env = { errors: [] };
  renderMarkdown(text, env);
  return env.errors;
};
// Diagrams render asynchronously: call this before toPublic so they are cached. 내보내기 전에 호출.
export const prepareTechnical = ws => warmDiagrams([...(ws.projects || []), ...(ws.trash || [])]);

// The generated HTML of a technical block, with an error message when the source is invalid.
// 기술 블록이 만드는 HTML. 원문이 잘못되면 error 를 함께 돌려준다.
export function technicalHtml(b) {
  if (b.type === 'code') return { html: highlight(b.code, b.language) };
  if (b.type === 'math') {
    if (!String(b.tex || '').trim()) return { error: 'Math: the formula is empty.', html: '' };
    const r = renderMath(b.tex, true);
    return r.error ? { ...r, error: 'Math: ' + r.error } : r;
  }
  if (b.type === 'diagram') return diagramHtml(b);
  if (b.type === 'chart') return renderChart(b);
  if (b.type === 'demo') return demoHtml(b);
  return { html: '' };
}

export function publicBlock(b) {
  const { id, ...rest } = b;
  const out = { ...rest };
  if (out.type === 'markdown') out.html = renderMarkdown(out.md);
  if (out.type === 'demo') out.params = demoParams(out.demo, out.params);
  if (['code', 'math', 'diagram', 'chart', 'demo'].includes(out.type)) out.html = technicalHtml(out).html;
  dropEmpty(out, BLOCK_OPTIONAL);
  return ordered(out, BLOCK_ORDER[out.type] || ['type']);
}
export function publicProject(p) {
  const out = { ...p };
  for (const k of PRIVATE_KEYS) delete out[k];
  for (const k of Object.keys(out)) if (k.startsWith('_')) delete out[k];
  dropEmpty(out, PROJECT_OPTIONAL);
  if (Array.isArray(out.tech) && !out.tech.length) delete out.tech;
  if (Array.isArray(out.content)) {
    if (!out.content.length) delete out.content;
    else out.content = out.content.map(publicBlock);
  }
  return ordered(out, PROJECT_ORDER);
}
// includeDrafts: the Studio preview also shows drafts; the public export never does.
export function toPublic(ws, { includeDrafts = false } = {}) {
  const show = p => p.publicationStatus === 'published' || (includeDrafts && p.publicationStatus === 'draft');
  const profile = dropEmpty(profileWithoutLists(ws.profile), PROFILE_OPTIONAL);
  if (Array.isArray(profile.learning) && !profile.learning.length) delete profile.learning;
  // Only shown About items, without their status and private notes. 보이는 항목만, 상태와 메모 없이.
  for (const [k, fields] of Object.entries(ABOUT_LISTS)) {
    // A workspace from before v0.17 keeps education as a string in ws.profile. 예전 작업본 호환.
    const source = ws.about?.[k] ?? (typeof ws.profile?.[k] === 'string' ? aboutFromProfile(ws.profile)[k] : []);
    const items = source
      .filter(show)
      .map(i => {
        const out = {};
        for (const f of fields) if (String(i[f] ?? '').trim()) out[f] = String(i[f]).trim();
        return out;
      })
      .filter(i => i[fields[0]]);
    if (items.length) profile[k] = items;
  }
  return {
    settings: ws.settings,
    profile: ordered(profile, PROFILE_ORDER),
    rooms: ws.rooms,
    projects: ws.projects.filter(show).map(publicProject),
  };
}

/* ── Writing projects.js (Prettier-like layout) · projects.js 쓰기 ──────────────────────────────── */
const WIDTH = 100;
const IDENT = /^[A-Za-z_$][\w$]*$/;
function str(s) {
  const q = s.includes("'") && !s.includes('"') ? '"' : "'";
  return q + s.replace(/\\/g, '\\\\').replace(new RegExp(q, 'g'), '\\' + q).replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') + q;
}
const key = k => (IDENT.test(k) ? k : str(k));
function inline(v) {
  if (v === null || typeof v !== 'object') return typeof v === 'string' ? str(v) : String(v);
  if (Array.isArray(v)) return '[' + v.map(inline).join(', ') + ']';
  const ks = Object.keys(v);
  return ks.length ? '{ ' + ks.map(k => key(k) + ': ' + inline(v[k])).join(', ') + ' }' : '{}';
}
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
// Arrays of several multi-key objects always break, as Prettier does.
const forceBreak = v => Array.isArray(v) && v.length > 1 && v.every(e => (isObj(e) && Object.keys(e).length > 1) || (Array.isArray(e) && e.length > 1));
// value printed after `prefix` at `indent`, followed by `suffix`
function print(v, indent, prefix, suffix, comments) {
  const pad = ' '.repeat(indent);
  const one = inline(v);
  if (typeof v !== 'object' || v === null) {
    const line = pad + prefix + one + suffix;
    // Long strings move to the next line unless the key is shorter than 5 characters (Prettier's short-key rule).
    const k = prefix.replace(/: $/, '');
    if (line.length > WIDTH && typeof v === 'string' && k.length >= 5)
      return pad + prefix.trimEnd() + '\n' + pad + '  ' + one + suffix;
    return line;
  }
  if ((Array.isArray(v) ? !v.length : !Object.keys(v).length) || (!forceBreak(v) && (pad + prefix + one + suffix).length <= WIDTH && !one.includes('\n')))
    return pad + prefix + one + suffix;
  const lines = [pad + prefix + (Array.isArray(v) ? '[' : '{')];
  if (Array.isArray(v)) for (const e of v) lines.push(print(e, indent + 2, '', ',', comments));
  else
    for (const k of Object.keys(v)) {
      const c = comments?.[k];
      if (c) for (const l of c) lines.push(' '.repeat(indent + 2) + l);
      lines.push(print(v[k], indent + 2, key(k) + ': ', ',', null));
    }
  lines.push(pad + (Array.isArray(v) ? ']' : '}') + suffix);
  return lines.join('\n');
}

const SETTINGS_COMMENTS = {
  handImages: [
    '// Hand photos per pose. anchor = the touching point in the image (fingertip, pinch point or palm pad), 0–1 from the top-left. size = card height in scene units.',
    "// Missing poses use generated placeholders. Example: point: { src: 'assets/hand/point.webp', anchor: [0.31, 0.74], size: 2.6 }",
  ],
};
const SETTINGS_TRAILING = {
  interactiveReady: ' // Set true when the 3D experience is ready.',
  handStyle: " // 'paper' = flat cut-out photo card of the giant hand (WebGL only); '3d' = procedural hand. The CPU fallback always uses '3d'.",
};
const PROFILE_COMMENTS = {
  interests: ['// About sections. General wording only: no unpublished research titles, data or results.'],
  researchNote: [
    '// Shown in Gallery when the Research filter has no published projects yet. Interest areas only.',
    '// 공개된 연구 프로젝트가 없을 때 Research 필터에 보이는 문구. 관심 분야만 적는다.',
  ],
};

export function serialize(pub) {
  const settingsLines = ['  settings: {'];
  for (const k of Object.keys(pub.settings || {})) {
    for (const l of SETTINGS_COMMENTS[k] || []) settingsLines.push('    ' + l);
    settingsLines.push(print(pub.settings[k], 4, key(k) + ': ', ',', null) + (SETTINGS_TRAILING[k] || ''));
  }
  settingsLines.push('  },');
  return [
    '/* Single source of truth for both the index and the 3D house. Public data only: anything unconfirmed',
    '   or unpublished stays out of this file (not merely hidden). Unknown fields are omitted.',
    '   Written by Portfolio Studio (studio/, local only). Hand edits are detected and can be imported.',
    '   갤러리와 3D 하우스가 같이 쓰는 단일 공개 데이터. 미확인 또는 미공개 내용은 이 파일에 넣지 않는다. */',
    'window.PORTFOLIO = {',
    '  /* ── Settings · 설정 ────────────────────────────────────────────────────────────────────────── */',
    ...settingsLines,
    '',
    '  /* ── Profile · 프로필 ────────────────────────────────────────────────────────────────────────── */',
    print(pub.profile, 2, 'profile: ', ',', PROFILE_COMMENTS),
    '',
    '  /* ── Rooms · 방 ──────────────────────────────────────────────────────────────────────────────',
    '     Category rooms for the Interactive view · 인터랙티브의 카테고리 방 */',
    print(pub.rooms, 2, 'rooms: ', ',', null),
    '',
    '  /* ── Projects · 프로젝트 ────────────────────────────────────────────────────────────────────────',
    '     Keep ids stable: they are the hash routes · id 는 해시 경로라 바꾸지 않음 */',
    print(pub.projects, 2, 'projects: ', ',', null),
    '};',
    '',
    '/* ── Detail content · 상세 콘텐츠 ──────────────────────────────────────────────────────────────────',
    '   A project may carry `content`: an ordered sequence of blocks. Without it the detail page falls',
    '   back to the cover image and `body`. Block types:',
    "   { type: 'image', src, alt, ratio, caption }   { type: 'video', src, poster, caption }",
    "   { type: 'text', heading, text }   { type: 'markdown', md, html }   { type: 'code', language, filename, code, html, caption }",
    "   { type: 'math', tex, html, caption }   { type: 'diagram', source, alt, html, caption }",
    "   { type: 'chart', chart, title, xLabel, yLabel, data, alt, html, caption }   { type: 'demo', demo, params, html, caption }",
    '   Portfolio Studio writes every `html` (markdown-it, highlight.js, KaTeX, Mermaid, its own chart SVG),',
    '   so the site needs no parser. Math pages load lib/katex/katex.min.css on demand, demo pages demos/demos.js.',
    '   프로젝트마다 블록 순서를 `content` 로 둘 수 있다. 없으면 커버와 body 를 쓴다. */',
    '',
  ].join('\n');
}

/* ── Validation · 검사 ─────────────────────────────────────────────────────────────────────── */
// Shape check before a workspace is written to disk. Throws on anything malformed.
export function assertWorkspace(ws) {
  const fail = m => {
    throw new Error('Invalid workspace: ' + m);
  };
  if (!isObj(ws) || ws.schemaVersion !== SCHEMA_VERSION) fail('schemaVersion');
  if (!isObj(ws.profile) || !isObj(ws.settings) || !Array.isArray(ws.rooms)) fail('profile, settings or rooms');
  for (const list of ['projects', 'trash']) {
    if (!Array.isArray(ws[list])) fail(list);
    for (const p of ws[list]) {
      if (!isObj(p) || typeof p.id !== 'string' || !ID_RE.test(p.id)) fail('project id ' + JSON.stringify(p?.id));
      if (!PUBLICATION.includes(p.publicationStatus)) fail('publicationStatus of ' + p.id);
      if (p.content !== undefined) {
        if (!Array.isArray(p.content)) fail('content of ' + p.id);
        for (const b of p.content) if (!isObj(b) || typeof b.id !== 'string' || typeof b.type !== 'string') fail('block in ' + p.id);
      }
    }
  }
  if (ws.about !== undefined) {
    if (!isObj(ws.about)) fail('about');
    for (const k of Object.keys(ABOUT_LISTS)) {
      if (ws.about[k] === undefined) continue;
      if (!Array.isArray(ws.about[k])) fail('about.' + k);
      for (const i of ws.about[k]) if (!isObj(i) || !['draft', 'published'].includes(i.publicationStatus)) fail('an item in about.' + k);
    }
  }
  const ids = ws.projects.map(p => p.id);
  if (new Set(ids).size !== ids.length) fail('duplicate project ids');
  return ws;
}

const SEPARATORS = /[·–—]/;
const PLACEHOLDER = /\b(to confirm|tbd|todo|lorem ipsum)\b/i;
const urlOk = u => /^(https?:\/\/|mailto:)/i.test(u);

// Content checks for Prepare publish. errors block the export, warnings do not.
export function checkPublish(ws, { mediaExists, sceneSource = '' }) {
  const errors = [], warnings = [];
  const pub = ws.projects.filter(p => p.publicationStatus === 'published');
  const where = p => `${p.title || p.id}`;
  for (const p of pub) {
    for (const f of ['title', 'category', 'summary']) if (!String(p[f] || '').trim()) errors.push(`${where(p)}: ${f} is empty.`);
    for (const l of p.links || []) {
      if (!String(l.label || '').trim() || !urlOk(String(l.url || ''))) errors.push(`${where(p)}: link "${l.label || ''}" needs a label and an http(s) or mailto address.`);
    }
    const texts = [p.title, p.subtitle, p.summary, p.individualRole, p.body, ...(p.tags || []), ...(p.tech || [])];
    for (const b of p.content || []) {
      if (!BLOCK_TYPES.includes(b.type)) errors.push(`${where(p)}: unsupported block type "${b.type}".`);
      if (b.type === 'image' && b.src && !String(b.alt || '').trim()) warnings.push(`${where(p)}: an image has no alt text.`);
      if (b.type === 'image' && !b.src) warnings.push(`${where(p)}: an image block has no file yet, so the page shows an empty image frame.`);
      if (b.type === 'video' && !b.src) warnings.push(`${where(p)}: a video block has no file yet, so it is not shown.`);
      if (b.type === 'text' && !String(b.text || '').trim()) warnings.push(`${where(p)}: the text block "${b.heading || 'Untitled'}" is empty.`);
      for (const s of [b.src, b.poster]) if (s && !mediaExists(s)) errors.push(`${where(p)}: file not found: ${s}`);
      if (b.type === 'markdown') for (const e of markdownErrors(b.md)) errors.push(`${where(p)}: ${e}`);
      if (['math', 'diagram', 'chart', 'demo'].includes(b.type)) {
        const r = technicalHtml(b);
        if (r.error) errors.push(`${where(p)}: ${r.error.split('\n')[0]}`);
        if (b.type === 'diagram' || b.type === 'chart') if (!String(b.alt || '').trim()) warnings.push(`${where(p)}: a ${b.type} has no alt text.`);
      }
      texts.push(b.heading, b.text, b.md, b.caption, b.title);
    }
    if (p.image && !mediaExists(p.image)) errors.push(`${where(p)}: cover file not found: ${p.image}`);
    if (p.image && !String(p.imageAlt || '').trim()) warnings.push(`${where(p)}: the cover image has no alt text.`);
    if (texts.some(t => t && PLACEHOLDER.test(t))) warnings.push(`${where(p)}: contains placeholder wording (to confirm, TBD, TODO).`);
    if ([p.title, p.subtitle, p.individualRole, ...(p.tags || []), ...(p.tech || [])].some(t => t && SEPARATORS.test(t)))
      warnings.push(`${where(p)}: title, subtitle, role or tags use ·, – or — as a separator.`);
  }
  for (const p of ws.projects.filter(p => p.publicationStatus !== 'published').concat(ws.trash))
    if (sceneSource.includes(`'${p.id}'`)) warnings.push(`${where(p)}: not published, so its 3D object in scene.js stays as a standalone object without a project label.`);
  const prof = ws.profile || {};
  for (const m of String(prof.email || '').split(/[\s,;]+/).filter(Boolean))
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) errors.push(`About: "${m}" is not an email address.`);
  if (prof.resume && !mediaExists(prof.resume)) errors.push(`About: CV file not found: ${prof.resume}`);
  for (const l of prof.learning || []) if (!urlOk(String(l.url || ''))) errors.push(`About: link "${l.title || ''}" needs an http(s) address.`);
  const shown = new Set(pub.map(p => p.id));
  for (const s of (ws.about?.skills || []).filter(i => i.publicationStatus === 'published'))
    if (!String(s.title || '').trim() || !String(s.items || '').trim()) errors.push('About: a published skill group needs a title and items.');
  for (const c of (ws.about?.publications || []).filter(i => i.publicationStatus === 'published')) {
    if (!String(c.citation || '').trim()) errors.push('About: a published publication needs its citation.');
    if (c.url && !urlOk(c.url)) errors.push('About: a publication link must be an http(s) address.');
    if (c.project && !shown.has(c.project)) warnings.push(`About: a publication links to "${c.project}", which is not published, so the link is not shown.`);
  }
  for (const a of (ws.about?.awards || []).filter(i => i.publicationStatus === 'published')) {
    if (!String(a.title || '').trim()) errors.push('About: a published award needs a title.');
    if (a.url && !urlOk(a.url)) errors.push(`About: the award "${a.title}" link must be an http(s) address.`);
    if (a.project && !shown.has(a.project)) warnings.push(`About: the award "${a.title}" links to "${a.project}", which is not published, so the link is not shown.`);
  }
  if (prof.github && !urlOk(prof.github)) errors.push('About: GitHub must be an http(s) address.');
  if (prof.linkedin && !urlOk(prof.linkedin)) errors.push('About: LinkedIn must be an http(s) address.');
  return { errors, warnings };
}

// Every media path a public data set refers to.
export function mediaRefs(pub) {
  const refs = new Set();
  const add = s => typeof s === 'string' && s.startsWith('assets/') && refs.add(s);
  add(pub.profile?.resume);
  for (const p of pub.projects) {
    add(p.image);
    for (const b of p.content || []) [b.src, b.poster].forEach(add);
  }
  return refs;
}

// Human summary of what changes in the public data.
export function diffPublic(before, after) {
  const out = [];
  const byId = list => new Map((list || []).map(p => [p.id, p]));
  const a = byId(before?.projects), b = byId(after.projects);
  for (const [id, p] of b) {
    if (!a.has(id)) out.push(`Added: ${p.title} (${id})`);
    else if (JSON.stringify(a.get(id)) !== JSON.stringify(p)) out.push(`Updated: ${p.title}`);
  }
  for (const [id, p] of a) if (!b.has(id)) out.push(`Removed from the public site: ${p.title} (${id})`);
  const order = list => (list || []).slice().sort((x, y) => x.priority - y.priority).map(p => p.id).join(',');
  if (before && order(before.projects) !== order(after.projects) && out.every(l => !l.startsWith('Added') && !l.startsWith('Removed'))) out.push('Order changed');
  if (JSON.stringify(before?.profile) !== JSON.stringify(after.profile)) out.push('About updated');
  return out;
}
