// Portfolio Studio: local-only editor server for OUT OF SCALE. Never deployed, never exposed to the network.
// 포트폴리오 스튜디오: 로컬 전용 편집 서버. 배포하지 않고 127.0.0.1 에만 연다.
//
//   cd studio && npm install && npm start        ->  http://127.0.0.1:4173/
//
// Files: studio/drafts/portfolio.json (workspace, drafts, notes), studio/drafts/backups/, studio/uploads/ (media).
// All three are gitignored. "Write public files" is the only step that touches projects.js and assets/.
import http from 'node:http';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { readPublic, toWorkspace, mergeAbout, toPublic, serialize, sha256, assertWorkspace, checkPublish, mediaRefs, diffPublic, ID_RE, prepareTechnical, technicalHtml, BLOCK_TYPES, DEMOS } from './lib/portfolio.mjs';

const STUDIO = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(STUDIO, '..');
const DRAFTS = join(STUDIO, 'drafts');
const BACKUPS = join(DRAFTS, 'backups');
const UPLOADS = join(STUDIO, 'uploads');
const WS_FILE = join(DRAFTS, 'portfolio.json');
const MANIFEST = join(DRAFTS, 'export-manifest.json');
const PUBLIC_FILE = join(ROOT, 'projects.js');
const PORT = Number(process.env.STUDIO_PORT || 4173);
const HOST = '127.0.0.1';
const TOKEN = randomBytes(24).toString('hex');
const MAX_UPLOAD = 200 * 1024 * 1024;
const MAX_JSON = 20 * 1024 * 1024;
const MEDIA_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.mp4', '.webm', '.pdf'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
// Public site files the preview may serve. 미리보기가 제공할 수 있는 공개 사이트 파일.
const SITE_FILES = ['index.html', 'app.js', 'scene.js', 'style.css', 'projects.js'];
// Public folders the preview also serves: the face renderer modules, KaTeX CSS and fonts, the demo script.
// 미리보기가 함께 제공하는 공개 폴더: 얼굴 렌더러 모듈, KaTeX CSS 와 폰트.
const SITE_DIRS = { 'face/': ['.js'], 'lib/': ['.css', '.woff2', '.txt'], 'demos/': ['.js'] };

for (const d of [DRAFTS, BACKUPS, UPLOADS]) mkdirSync(d, { recursive: true });

/* ── Files · 파일 ──────────────────────────────────────────────────────────────────────────── */
const readText = f => readFileSync(f, 'utf8');
function writeAtomic(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = file + '.' + randomBytes(4).toString('hex') + '.tmp';
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}
// Resolve `rel` inside `base`; null when it escapes or names a dotfile. 경로 탈출 방지.
function inside(base, rel) {
  if (typeof rel !== 'string' || rel.includes('\0')) return null;
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  if (parts.some(p => p === '..' || p.startsWith('.'))) return null;
  const full = resolve(base, ...parts);
  return full === base || full.startsWith(base + sep) ? full : null;
}
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
function backup(kind, text) {
  writeAtomic(join(BACKUPS, `${kind}-${stamp()}-${randomBytes(2).toString('hex')}.${kind === 'projects' ? 'js' : 'json'}`), text);
  const old = readdirSync(BACKUPS).filter(f => f.startsWith(kind + '-')).sort();
  for (const f of old.slice(0, Math.max(0, old.length - 40))) unlinkSync(join(BACKUPS, f));
}

/* ── Workspace · 작업 데이터 ──────────────────────────────────────────────────────────────────── */
let revision = 0;
let lastBackup = 0;
function loadWorkspace() {
  if (!existsSync(WS_FILE)) {
    const code = readText(PUBLIC_FILE);
    const ws = toWorkspace(readPublic(code), sha256(code));
    writeAtomic(WS_FILE, JSON.stringify(ws, null, 2));
    console.log('Imported projects.js into studio/drafts/portfolio.json');
  }
  const ws = assertWorkspace(JSON.parse(readText(WS_FILE)));
  revision = statSync(WS_FILE).mtimeMs;
  return ws;
}
function saveWorkspace(ws) {
  assertWorkspace(ws);
  // A rolling backup at most every five minutes, plus before risky steps. 5분마다 백업.
  if (existsSync(WS_FILE) && Date.now() - lastBackup > 5 * 60 * 1000) {
    backup('portfolio', readText(WS_FILE));
    lastBackup = Date.now();
  }
  writeAtomic(WS_FILE, JSON.stringify(ws, null, 2));
  revision = statSync(WS_FILE).mtimeMs;
}
function publicState(ws) {
  const code = existsSync(PUBLIC_FILE) ? readText(PUBLIC_FILE) : '';
  return { publicChanged: !!ws.meta?.publicHash && sha256(code) !== ws.meta.publicHash };
}

/* ── Media · 미디어 ────────────────────────────────────────────────────────────────────────── */
// A public path assets/<x> lives in studio/uploads/<x> until it is published to <repo>/assets/<x>.
// 공개 경로 assets/<x> 는 발행 전까지 studio/uploads/<x> 에 있다.
function mediaFile(publicPath) {
  if (typeof publicPath !== 'string' || !publicPath.startsWith('assets/')) return null;
  const rel = publicPath.slice('assets/'.length);
  const up = inside(UPLOADS, rel);
  if (up && existsSync(up) && statSync(up).isFile()) return up;
  const pub = inside(join(ROOT, 'assets'), rel);
  if (pub && existsSync(pub) && statSync(pub).isFile()) return pub;
  return null;
}
function walk(dir, base = dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const f = join(dir, e.name);
    if (e.isDirectory()) walk(f, base, out);
    else out.push({ path: 'assets/' + relative(base, f).split(sep).join('/'), size: statSync(f).size });
  }
  return out;
}
function safeName(name) {
  const ext = extname(name).toLowerCase();
  const stem = name.slice(0, name.length - ext.length).toLowerCase().normalize('NFKD').replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60) || 'file';
  return { stem, ext };
}
function scopeDir(scope) {
  if (scope === 'about') return 'about';
  const m = /^projects\/([a-z0-9-]+)$/.exec(scope || '');
  return m && ID_RE.test(m[1]) ? `projects/${m[1]}` : null;
}

/* ── HTTP helpers · HTTP 도우미 ───────────────────────────────────────────────────────────────── */
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };
function send(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'Content-Type': type, ...SEC, ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
const fail = (res, status, message) => send(res, status, { error: message });
function readBody(req, limit) {
  return new Promise((ok, no) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > limit) {
        no(Object.assign(new Error('Request too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', no);
  });
}
async function readJson(req) {
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) throw Object.assign(new Error('JSON expected'), { status: 415 });
  try {
    return JSON.parse((await readBody(req, MAX_JSON)).toString('utf8'));
  } catch (e) {
    throw Object.assign(new Error(e.status ? e.message : 'Invalid JSON'), { status: e.status || 400 });
  }
}
function serveFile(res, file, extra = {}) {
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': statSync(file).size, ...SEC, ...extra });
  createReadStream(file).pipe(res);
}
const allowedHosts = [`${HOST}:${PORT}`, `localhost:${PORT}`];
const allowedOrigins = allowedHosts.map(h => 'http://' + h);

/* ── Publish · 발행 ────────────────────────────────────────────────────────────────────────── */
function preparePublish(ws) {
  const pub = toPublic(ws);
  const text = serialize(pub);
  const currentCode = existsSync(PUBLIC_FILE) ? readText(PUBLIC_FILE) : '';
  let current = null;
  try {
    current = readPublic(currentCode);
  } catch {}
  const sceneSource = existsSync(join(ROOT, 'scene.js')) ? readText(join(ROOT, 'scene.js')) : '';
  const { errors, warnings } = checkPublish(ws, { mediaExists: p => !!mediaFile(p), sceneSource });
  if (ws.meta?.publicHash && sha256(currentCode) !== ws.meta.publicHash)
    warnings.unshift('projects.js was changed outside Studio since the last import or export. Writing will replace those changes (a backup is kept in studio/drafts/backups).');
  const refs = mediaRefs(pub);
  const manifest = existsSync(MANIFEST) ? JSON.parse(readText(MANIFEST)) : { files: [] };
  const copies = [], removals = [];
  for (const ref of refs) {
    const src = inside(UPLOADS, ref.slice(7));
    if (!src || !existsSync(src)) continue; // already in assets/ (or missing: reported above)
    const dest = join(ROOT, ...ref.split('/'));
    if (!existsSync(dest) || sha256(readFileSync(dest)) !== sha256(readFileSync(src))) copies.push(ref);
  }
  // Only files Studio itself published are ever removed. 스튜디오가 발행한 파일만 삭제한다.
  for (const f of manifest.files) if (!refs.has(f) && existsSync(join(ROOT, ...f.split('/')))) removals.push(f);
  const changes = diffPublic(current, pub);
  const fileChanged = text !== currentCode;
  if (fileChanged && !changes.length) changes.push('projects.js formatting only');
  return { errors, warnings, changes, copies, removals, fileChanged, text, baseHash: sha256(currentCode), refs: [...refs] };
}
function applyPublish(ws, baseHash) {
  const plan = preparePublish(ws);
  if (plan.baseHash !== baseHash) throw Object.assign(new Error('projects.js changed after Prepare publish. Run Prepare publish again.'), { status: 409 });
  if (plan.errors.length) throw Object.assign(new Error('Fix the errors before writing public files.'), { status: 422 });
  const currentCode = existsSync(PUBLIC_FILE) ? readText(PUBLIC_FILE) : '';
  if (currentCode) backup('projects', currentCode);
  backup('portfolio', JSON.stringify(ws, null, 2));
  for (const ref of plan.copies) {
    const dest = join(ROOT, ...ref.split('/'));
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(inside(UPLOADS, ref.slice(7)), dest);
  }
  for (const ref of plan.removals) {
    const f = join(ROOT, ...ref.split('/'));
    rmSync(f, { force: true });
    // Drop folders left empty under assets/. 비어 있는 assets 하위 폴더 정리.
    for (let d = dirname(f); d.startsWith(join(ROOT, 'assets')) && existsSync(d) && !readdirSync(d).length; d = dirname(d)) rmSync(d, { recursive: true });
  }
  if (plan.fileChanged) writeAtomic(PUBLIC_FILE, plan.text);
  const manifest = existsSync(MANIFEST) ? JSON.parse(readText(MANIFEST)) : { files: [] };
  const studioFiles = new Set(manifest.files.filter(f => !plan.removals.includes(f)));
  for (const ref of plan.refs) if (inside(UPLOADS, ref.slice(7)) && existsSync(inside(UPLOADS, ref.slice(7)))) studioFiles.add(ref);
  writeAtomic(MANIFEST, JSON.stringify({ files: [...studioFiles].sort() }, null, 2));
  ws.meta = { ...ws.meta, publicHash: sha256(plan.fileChanged ? plan.text : currentCode), publishedAt: new Date().toISOString() };
  saveWorkspace(ws);
  return { written: plan.fileChanged ? ['projects.js'] : [], copied: plan.copies, removed: plan.removals, revision };
}

/* ── Routes · 경로 ─────────────────────────────────────────────────────────────────────────── */
async function handle(req, res) {
  // DNS rebinding and cross-site requests: only our own host and origin. 호스트와 출처 검사.
  if (!allowedHosts.includes(req.headers.host)) return fail(res, 421, 'Unknown host');
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = decodeURIComponent(url.pathname);
  const write = req.method !== 'GET' && req.method !== 'HEAD';
  if (path.startsWith('/api/')) {
    const origin = req.headers.origin;
    if (write && (!origin || !allowedOrigins.includes(origin))) return fail(res, 403, 'Bad origin');
    if (req.headers['x-studio-token'] !== TOKEN) return fail(res, 403, 'Missing or expired session token. Reload Studio.');
    return api(req, res, url, path);
  }
  if (write) return fail(res, 405, 'Method not allowed');

  // Studio page and its assets. 스튜디오 화면.
  if (path === '/' || path === '/index.html') {
    const html = readText(join(STUDIO, 'app', 'index.html')).replace('__STUDIO_TOKEN__', TOKEN);
    return send(res, 200, html, TYPES['.html'], {
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    });
  }
  if (path.startsWith('/app/')) {
    const f = inside(join(STUDIO, 'app'), path.slice(5));
    return f && existsSync(f) && statSync(f).isFile() ? serveFile(res, f) : fail(res, 404, 'Not found');
  }

  // Preview: the real public site, with drafts included in projects.js. 미리보기는 실제 공개 사이트.
  if (path === '/site' ) return send(res, 302, '', 'text/plain', { Location: '/site/' });
  if (path.startsWith('/site/')) {
    const rel = path.slice(6) || 'index.html';
    const frame = { 'X-Frame-Options': 'SAMEORIGIN' };
    if (rel === 'projects.js') {
      try {
        const ws = loadWorkspace();
        await prepareTechnical(ws);
        return send(res, 200, serialize(toPublic(ws, { includeDrafts: true })), TYPES['.js'], frame);
      } catch (e) {
        return send(res, 500, `console.error(${JSON.stringify('Studio preview: ' + e.message)})`, TYPES['.js']);
      }
    }
    if (SITE_FILES.includes(rel)) return serveFile(res, join(ROOT, rel), frame);
    const dir = Object.keys(SITE_DIRS).find(d => rel.startsWith(d));
    if (dir) {
      const f = SITE_DIRS[dir].includes(extname(rel).toLowerCase()) ? inside(join(ROOT, dir.slice(0, -1)), rel.slice(dir.length)) : null;
      return f && existsSync(f) && statSync(f).isFile() ? serveFile(res, f, frame) : fail(res, 404, 'Not found');
    }
    if (rel.startsWith('assets/')) {
      const f = mediaFile(rel);
      return f ? serveFile(res, f, frame) : fail(res, 404, 'Not found');
    }
    return fail(res, 404, 'Not found');
  }
  return fail(res, 404, 'Not found');
}

async function api(req, res, url, path) {
  const route = `${req.method} ${path}`;
  if (route === 'GET /api/workspace') {
    const ws = loadWorkspace();
    return send(res, 200, { workspace: ws, revision, ...publicState(ws) });
  }
  if (route === 'PUT /api/workspace') {
    const body = await readJson(req);
    loadWorkspace();
    if (body.revision !== revision) return fail(res, 409, 'The workspace changed in another window. Reload Studio to continue.');
    saveWorkspace(body.workspace);
    return send(res, 200, { revision, savedAt: new Date().toISOString() });
  }
  if (route === 'POST /api/import-public') {
    // Takes hand edits in projects.js into Studio. Drafts and archived projects that are not in the file stay,
    // and so do draft About items and private notes.
    const ws = loadWorkspace();
    backup('portfolio', JSON.stringify(ws, null, 2));
    const code = readText(PUBLIC_FILE);
    const data = readPublic(code);
    const fresh = toWorkspace(data, sha256(code));
    const keep = ws.projects.filter(p => p.publicationStatus !== 'published' && !fresh.projects.some(q => q.id === p.id));
    const merged = { ...ws, settings: fresh.settings, profile: fresh.profile, about: mergeAbout(ws.about, data.profile), rooms: fresh.rooms, projects: [...fresh.projects.map(p => ({ ...p, notes: ws.projects.find(q => q.id === p.id)?.notes || '' })), ...keep], meta: { ...ws.meta, publicHash: fresh.meta.publicHash, importedAt: fresh.meta.importedAt } };
    saveWorkspace(merged);
    return send(res, 200, { workspace: merged, revision, publicChanged: false });
  }
  if (route === 'POST /api/upload') {
    const dir = scopeDir(url.searchParams.get('scope'));
    if (!dir) return fail(res, 400, 'Unknown upload folder');
    const { stem, ext } = safeName(url.searchParams.get('name') || '');
    if (!MEDIA_EXT.includes(ext)) return fail(res, 415, `File type not allowed. Use ${MEDIA_EXT.join(', ')}.`);
    if (Number(req.headers['content-length'] || 0) > MAX_UPLOAD) return fail(res, 413, 'File is larger than 200 MB');
    const folder = join(UPLOADS, ...dir.split('/'));
    mkdirSync(folder, { recursive: true });
    let name = stem + ext;
    for (let i = 2; existsSync(join(folder, name)) || existsSync(join(ROOT, 'assets', ...dir.split('/'), name)); i++) name = `${stem}-${i}${ext}`;
    const tmp = join(folder, '.' + name + '.part');
    let size = 0;
    try {
      await pipeline(
        req,
        async function* (src) {
          for await (const c of src) {
            size += c.length;
            if (size > MAX_UPLOAD) throw Object.assign(new Error('File is larger than 200 MB'), { status: 413 });
            yield c;
          }
        },
        createWriteStream(tmp),
      );
      if (!size) throw Object.assign(new Error('Empty file'), { status: 400 });
      renameSync(tmp, join(folder, name));
    } catch (e) {
      rmSync(tmp, { force: true });
      throw e;
    }
    return send(res, 200, { path: `assets/${dir}/${name}`, size });
  }
  if (route === 'GET /api/media') {
    const published = new Set(existsSync(MANIFEST) ? JSON.parse(readText(MANIFEST)).files : []);
    const uploads = walk(UPLOADS).map(f => ({ ...f, where: 'uploads', published: published.has(f.path) }));
    const assets = walk(join(ROOT, 'assets')).filter(f => !uploads.some(u => u.path === f.path)).map(f => ({ ...f, where: 'assets', published: true }));
    return send(res, 200, { files: [...uploads, ...assets] });
  }
  if (route === 'DELETE /api/media') {
    // Only unpublished uploads can be deleted here; published files go away through Write public files.
    const p = url.searchParams.get('path') || '';
    const f = p.startsWith('assets/') ? inside(UPLOADS, p.slice(7)) : null;
    if (!f || !existsSync(f)) return fail(res, 404, 'Upload not found');
    const ws = loadWorkspace();
    if (JSON.stringify(ws).includes(JSON.stringify(p))) return fail(res, 409, 'This file is still used. Remove it from the project first.');
    unlinkSync(f);
    return send(res, 200, { deleted: p });
  }
  if (route === 'GET /api/backups') {
    const files = readdirSync(BACKUPS).filter(f => f.startsWith('portfolio-')).sort().reverse().map(f => ({ name: f, size: statSync(join(BACKUPS, f)).size }));
    return send(res, 200, { backups: files });
  }
  if (route === 'POST /api/backups/restore') {
    const { name } = await readJson(req);
    const f = /^portfolio-[\w-]+\.json$/.test(name || '') ? inside(BACKUPS, name) : null;
    if (!f || !existsSync(f)) return fail(res, 404, 'Backup not found');
    const restored = assertWorkspace(JSON.parse(readText(f)));
    backup('portfolio', readText(WS_FILE));
    saveWorkspace(restored);
    return send(res, 200, { workspace: restored, revision, ...publicState(restored) });
  }
  if (route === 'GET /api/demos') {
    // Demo templates and their parameters for the editor. 편집기용 데모 템플릿 목록.
    const demos = Object.fromEntries(Object.entries(DEMOS).map(([id, d]) => [id, { label: d.label, hint: d.hint, params: d.params }]));
    return send(res, 200, { demos });
  }
  if (route === 'POST /api/technical') {
    // Checks one technical block for the editor: only the error comes back, the preview shows the result.
    // 편집기용 기술 블록 검사. 오류만 돌려주고 결과는 미리보기에서 본다.
    const { block } = await readJson(req);
    if (!block || !BLOCK_TYPES.includes(block.type)) return fail(res, 400, 'Unknown block');
    if (block.type === 'diagram') await prepareTechnical({ projects: [{ content: [block] }] });
    const r = technicalHtml(block);
    return send(res, 200, { error: r.error || '' });
  }
  if (route === 'POST /api/publish/prepare') {
    const ws = loadWorkspace();
    await prepareTechnical(ws);
    const { text, refs, ...plan } = preparePublish(ws);
    return send(res, 200, plan);
  }
  if (route === 'POST /api/publish/apply') {
    const { baseHash } = await readJson(req);
    const ws = loadWorkspace();
    await prepareTechnical(ws);
    return send(res, 200, applyPublish(ws, baseHash));
  }
  return fail(res, 404, 'Unknown API route');
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(e => {
    if (!e.status) console.error(e);
    if (!res.headersSent) fail(res, e.status || 500, e.message || 'Server error');
    else res.destroy();
  });
});
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Start with STUDIO_PORT=4174 npm start` : e.message);
  process.exit(1);
});
loadWorkspace();
server.listen(PORT, HOST, () => {
  console.log(`Portfolio Studio: http://${HOST}:${PORT}/  (local only, Ctrl+C to stop)`);
});
