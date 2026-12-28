// Round trip: projects.js -> workspace -> public data -> projects.js must keep every field and order.
// 왕복 검사: 필드와 순서가 사라지지 않는지 확인한다.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import { readPublic, toWorkspace, toPublic, serialize, sha256, assertWorkspace, renderMarkdown, publicProject, checkPublish } from '../lib/portfolio.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const code = readFileSync(join(root, 'projects.js'), 'utf8');
const original = readPublic(code);
const ws = assertWorkspace(toWorkspace(original, sha256(code)));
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
console.log('roundtrip: ALL PASS');
if (process.argv.includes('--diff')) process.stdout.write(text);
