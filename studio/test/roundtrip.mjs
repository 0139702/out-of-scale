// Round trip: projects.js -> workspace -> public data -> projects.js must keep every field and order.
// 왕복 검사: 필드와 순서가 사라지지 않는지 확인한다.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import { readPublic, toWorkspace, toPublic, serialize, sha256, assertWorkspace, renderMarkdown, publicProject, checkPublish, prepareTechnical, technicalHtml, markdownErrors, mergeAbout } from '../lib/portfolio.mjs';
import { svgProblem, parseChartData, highlight } from '../lib/technical.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const code = readFileSync(join(root, 'projects.js'), 'utf8');
const original = readPublic(code);
const ws = assertWorkspace(toWorkspace(original, sha256(code)));
await prepareTechnical(ws);
const pub = toPublic(ws);
assert.deepEqual(pub, original, 'public data equals the original after a round trip');
const text = serialize(pub);
assert.deepEqual(readPublic(text), original, 'serialized file evaluates to the same data');
assert.equal(serialize(readPublic(text)), text, 'serializer is stable');
// Drafts and private fields never reach the public data.
ws.projects[0].publicationStatus = 'draft';
ws.projects[1].notes = 'private note';
const pub2 = toPublic(ws);
assert.ok(!pub2.projects.some(p => p.id === original.projects[0].id), 'draft excluded');
assert.ok(!JSON.stringify(pub2).includes('private note') && !JSON.stringify(pub2).includes('publicationStatus'), 'private fields stripped');
assert.ok(toPublic(ws, { includeDrafts: true }).projects.some(p => p.id === original.projects[0].id), 'preview includes drafts');
// Markdown: raw HTML is escaped, javascript: links are not linked, h1 becomes h2, external links open in a new tab.
const html = renderMarkdown('# Title\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1)) [y](https://example.com)\n\n```js\nconst a = "<b>";\n```');
assert.ok(html.startsWith('<h2>Title</h2>'), 'h1 -> h2');
assert.ok(!html.includes('<script>') && html.includes('&lt;script&gt;'), 'raw HTML escaped');
assert.ok(!/href="javascript:/i.test(html), 'javascript: link removed');
assert.ok(html.includes('href="https://example.com" target="_blank" rel="noopener noreferrer"'), 'external link');
assert.ok(html.includes('&quot;&lt;b&gt;&quot;'), 'code escaped');
// Empty optional fields are omitted, blocks lose their ids.
const p = publicProject({ id: 'x', title: 'X', year: '', subtitle: '', publicationStatus: 'draft', notes: 'n', content: [{ id: 'b1', type: 'image', src: '', alt: '', caption: '' }] });
assert.deepEqual(p, { id: 'x', title: 'X', content: [{ type: 'image', src: '', alt: '' }] });
// Publish checks.
const w3 = toWorkspace(original, '');
w3.projects[0].links = [{ label: 'Bad', url: 'javascript:alert(1)' }];
w3.projects[1].content = [{ id: 'b', type: 'image', src: 'assets/projects/none.png', alt: '' }];
w3.projects[2].title = 'Speakat — demo';
const r = checkPublish(w3, { mediaExists: () => false, sceneSource: '' });
assert.ok(r.errors.some(e => e.includes('link')) && r.errors.some(e => e.includes('file not found')), 'errors: link and missing file');
assert.ok(r.warnings.some(w => w.includes('separator')) && r.warnings.some(w => w.includes('alt')), 'warnings: separator and alt');
// Technical blocks. 기술 블록.
assert.ok(highlight('float k = 1.0; // c', 'glsl').includes('<span class="hljs-type">float</span>'), 'GLSL highlighted');
assert.ok(highlight('float4 main() : SV_Target { return 1; }', 'hlsl').includes('hljs-'), 'HLSL uses the C++ grammar');
assert.equal(highlight('<b>&', 'unknown-lang'), '&lt;b&gt;&amp;', 'unknown language: escaped text');
assert.ok(!highlight('"<img src=x onerror=1>"', 'javascript').includes('<img'), 'highlighted code is escaped');
const mdMath = renderMarkdown('It costs $5 and $10. Area $\\pi r^2$.\n\n$$\nE = mc^2\n$$');
assert.ok(mdMath.includes('costs $5 and $10.') && (mdMath.match(/class="katex"/g) || []).length === 2 && mdMath.includes('story-math'), 'markdown math, prices stay text');
assert.ok(renderMarkdown('```glsl\nvec3 n;\n```').includes('<code class="hljs language-glsl"><span class="hljs-type">vec3</span>'), 'fenced code highlighted');
assert.equal(markdownErrors('Bad $\\frac{$ math').length, 1, 'markdown math error reported');
const href = technicalHtml({ type: 'math', tex: '\\href{javascript:alert(1)}{x}' });
assert.ok(/\\href is not supported/.test(href.error) && !/href="/.test(href.html), 'KaTeX: \\href refused and reported');
assert.ok(technicalHtml({ type: 'math', tex: '\\frac{1}{' }).error.startsWith('Math:'), 'math error');
assert.equal(svgProblem('<svg><a href="https://x">t</a></svg>'), 'links (click) are not supported in diagrams');
assert.ok(svgProblem('<svg><g onclick="x()"></g></svg>') && svgProblem('<svg><script>1</script></svg>') && svgProblem('<svg><foreignObject/></svg>') && svgProblem('<svg><rect style="fill:url(http://x)"/></svg>'), 'unsafe SVG refused');
assert.equal(svgProblem('<svg><text>&lt;img onerror=1&gt;</text><path marker-end="url(#m)"/></svg>'), '', 'escaped text and local url(#) allowed');
const dg = { type: 'diagram', source: 'flowchart LR\n  A["<img src=x onerror=alert(1)>"] --> B', alt: 'A "quoted" flow' };
await prepareTechnical({ projects: [{ content: [dg] }] });
const dgh = technicalHtml(dg);
assert.ok(!dgh.error && dgh.html.startsWith('<svg aria-label="A &quot;quoted&quot; flow"') && !/<img/i.test(dgh.html), 'diagram rendered, label escaped, alt as aria-label');
await prepareTechnical({ projects: [{ content: [{ type: 'diagram', source: 'flowchart LR\n A -->' }] }] });
assert.ok(/line 2/.test(technicalHtml({ type: 'diagram', source: 'flowchart LR\n A -->' }).error), 'diagram syntax error');
assert.deepEqual(parseChartData('x\ty\n1\t2\n2\t').series[0].values, [2, null], 'tab separated, empty cell is a gap');
assert.ok(parseChartData('x,y\n1,abc').error.includes('not a number'), 'chart number check');
assert.ok(parseChartData('x,a,b,c,d,e\n1,1,1,1,1,1').error.includes('at most 4'), 'chart series limit');
const ch = technicalHtml({ type: 'chart', chart: 'bar', title: '<T>', data: 'level,tri\nLOD0,23000\nLOD2,2993', alt: '' });
assert.ok(ch.html.includes('&lt;T&gt;') && ch.html.includes('tech-wide') && ch.html.includes('tech-narrow') && ch.html.includes('<details class="chart-data">'), 'chart: escaped title, desktop and phone drawings, data table');
const w4 = toWorkspace(original, '');
w4.projects[0].content = [{ id: 'm', type: 'math', tex: '\\frac{' }, { id: 'c', type: 'chart', chart: 'line', data: 'x,y\n1,2', alt: '' }, { id: 'k', type: 'markdown', md: '$\\frac{$ x' }];
const r4 = checkPublish(w4, { mediaExists: () => true });
assert.ok(r4.errors.some(e => e.includes('Math:')) && r4.errors.filter(e => e.includes('Math')).length === 2 && r4.warnings.some(w => w.includes('chart has no alt')), 'publish: math errors block, missing chart alt warns');
// Demo blocks. 데모 블록.
const demo = publicProject({ id: 'd', title: 'D', content: [{ id: 'x', type: 'demo', demo: 'smoothstep', params: { t: 7, speed: 1.6, extra: 1 }, caption: '' }] }).content[0];
assert.deepEqual(Object.keys(demo), ['type', 'demo', 'params', 'html'], 'demo field order, empty caption dropped');
assert.deepEqual(demo.params, { t: 1, speed: 2 }, 'params clamped, snapped to a choice, unknown keys dropped');
assert.ok(demo.html.startsWith('<div class="demo-static"><svg') && !demo.html.includes('<details') && !demo.html.includes('tech-wide'), 'fallback is one compact chart');
assert.deepEqual(publicProject({ id: 'd', title: 'D', content: [{ id: 'x', type: 'demo', demo: 'material-alpha', params: { alpha: '' } }] }).content[0].params, { alpha: 1, duration: 1 }, 'empty param falls back to the default');
const w5 = toWorkspace(original, '');
w5.projects[0].content = [{ id: 'q', type: 'demo', demo: 'nope', params: {} }];
assert.ok(checkPublish(w5, { mediaExists: () => true }).errors.some(e => e.includes('unknown template')), 'unknown demo template blocks publishing');
// About lists: only Published items, without status or notes; drafts stay through an import.
// About 목록: 공개 항목만, 상태와 메모 없이. 가져오기 후에도 초안 유지.
const w6 = toWorkspace(original, '');
w6.about.notes = 'about private';
w6.about.skills = [{ title: 'Graphics', items: 'OpenGL', publicationStatus: 'published', notes: 'n1' }, { title: 'Draft group', items: 'X', publicationStatus: 'draft', notes: '' }];
w6.about.awards = [{ title: 'Prize', event: '', year: '2024', project: 'nope', publicationStatus: 'published', notes: 'n2' }];
const p6 = toPublic(w6);
assert.deepEqual(p6.profile.skills, [{ title: 'Graphics', items: 'OpenGL' }], 'published skill only, private fields stripped');
assert.deepEqual(p6.profile.awards, [{ title: 'Prize', year: '2024', project: 'nope' }], 'empty award fields dropped');
assert.ok(!JSON.stringify(p6).includes('about private') && !JSON.stringify(p6).includes('Draft group'), 'About drafts and notes stay private');
assert.ok(toPublic(w6, { includeDrafts: true }).profile.skills.length === 2, 'preview shows draft About items');
assert.ok(checkPublish(w6, { mediaExists: () => true }).warnings.some(w => w.includes('not published')), 'award link to an unpublished project warns');
const t6 = serialize(p6);
const back6 = toWorkspace(readPublic(t6), '');
assert.equal(serialize(toPublic(back6)), t6, 'About lists round-trip');
assert.ok(!('skills' in back6.profile) && back6.about.skills[0].publicationStatus === 'published', 'imported lists go to ws.about');
const m6 = mergeAbout(w6.about, p6.profile);
assert.ok(m6.notes === 'about private' && m6.skills.length === 2 && m6.skills[0].notes === 'n1', 'import keeps drafts and notes');
const old6 = structuredClone(w6);
delete old6.about;
old6.profile.skills = [{ title: 'S', items: 'x' }];
assert.ok(!toPublic(old6).profile.skills, 'lists only come from ws.about');
const w7 = toWorkspace(original, '');
w7.projects[0].content = [{ id: 'i', type: 'image', src: '', alt: 'a' }, { id: 't', type: 'text', heading: 'H', text: ' ' }];
const r7 = checkPublish(w7, { mediaExists: () => true });
assert.ok(r7.warnings.some(w => w.includes('no file yet')) && r7.warnings.some(w => w.includes('"H" is empty')), 'empty image and text blocks warn');
console.log('roundtrip: ALL PASS');
if (process.argv.includes('--diff')) process.stdout.write(text);
