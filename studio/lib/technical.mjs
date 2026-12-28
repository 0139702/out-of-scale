// Technical blocks, rendered by Studio (Node) so the public site loads no parser:
//   syntax highlighting (highlight.js), math (KaTeX), diagrams (Mermaid), charts (own SVG writer).
// 기술 블록: Studio 가 미리 HTML/SVG 로 만든다. 공개 사이트는 CSS 만 쓴다(수식은 KaTeX CSS 지연 로드).
import { createHash } from 'node:crypto';
import hljs from 'highlight.js/lib/core';
import katex from 'katex';

/* ── Syntax highlighting · 문법 강조 ─────────────────────────────────────────────────────────── */
const LANGUAGES = {
  bash: 'bash', c: 'c', cpp: 'cpp', csharp: 'csharp', css: 'css', glsl: 'glsl', java: 'java',
  javascript: 'javascript', json: 'json', kotlin: 'kotlin', markdown: 'markdown',
  powershell: 'powershell', python: 'python', typescript: 'typescript', xml: 'xml', yaml: 'yaml',
};
for (const [name, file] of Object.entries(LANGUAGES))
  hljs.registerLanguage(name, (await import(`highlight.js/lib/languages/${file}`)).default);
// Names people type -> grammar. HLSL has no highlight.js grammar: the C++ one is close enough.
// 입력 이름 -> 문법. HLSL 전용 문법이 없어서 C++ 문법으로 강조한다.
const ALIAS = { 'c++': 'cpp', cs: 'csharp', 'c#': 'csharp', hlsl: 'cpp', shader: 'glsl', js: 'javascript', ts: 'typescript', py: 'python', sh: 'bash', shell: 'bash', ps1: 'powershell', html: 'xml', svg: 'xml', yml: 'yaml', md: 'markdown', kt: 'kotlin' };
export const HIGHLIGHT_LANGUAGES = [...Object.keys(LANGUAGES), ...Object.keys(ALIAS)];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);

export function grammar(lang) {
  const l = String(lang || '').trim().toLowerCase();
  const g = ALIAS[l] || l;
  return hljs.getLanguage(g) ? g : '';
}
// Highlighted inner HTML of <code>. Unknown or empty language: escaped text, no guessing.
export function highlight(code, lang) {
  const g = grammar(lang);
  const text = String(code ?? '');
  return g ? hljs.highlight(text, { language: g, ignoreIllegals: true }).value : esc(text);
}

/* ── Math · 수식 ───────────────────────────────────────────────────────────────────────────── */
// HTML for layout plus MathML for screen readers. No \href, \url or \html commands (trust: false).
const KATEX = { output: 'htmlAndMathml', throwOnError: true, strict: 'ignore', maxSize: 50, maxExpand: 500 };
export function renderMath(tex, display = true) {
  // Commands that need trust (\href, \url, \includegraphics, \htmlClass...) are refused and reported,
  // instead of KaTeX's red placeholder text. 링크, 이미지, HTML 명령은 허용하지 않고 오류로 알린다.
  const refused = [];
  const trust = ctx => (refused.push(ctx.command), false);
  try {
    const html = katex.renderToString(String(tex ?? ''), { ...KATEX, trust, displayMode: display });
    if (refused.length) return { error: `${[...new Set(refused)].join(', ')} is not supported.`, html: `<span class="tech-error">${esc(tex)}</span>` };
    return { html };
  } catch (e) {
    return { error: String(e.message || e).replace(/^KaTeX parse error: /, ''), html: `<span class="tech-error">${esc(tex)}</span>` };
  }
}

// markdown-it plugin: $inline$ and $$display$$ math. A $ needs a non-space character inside next to it,
// and a closing $ followed by a digit is not math ($5 and $10), so prices stay text. \$ is a dollar sign.
// $인라인$ 과 $$블록$$ 수식. 가격($5) 같은 글자는 수식으로 보지 않는다.
export function mathPlugin(md) {
  md.inline.ruler.after('escape', 'math_inline', (state, silent) => {
    const src = state.src, start = state.pos;
    if (src[start] !== '$' || src[start + 1] === '$') return false;
    if (/\s/.test(src[start + 1] || ' ')) return false;
    let end = start + 1;
    for (;;) {
      end = src.indexOf('$', end);
      if (end < 0) return false;
      if (src[end - 1] === '\\') {
        end++;
        continue;
      }
      if (/\s/.test(src[end - 1]) || /\d/.test(src[end + 1] || '')) return false;
      break;
    }
    if (!silent) {
      const t = state.push('math_inline', 'math', 0);
      t.content = src.slice(start + 1, end);
    }
    state.pos = end + 1;
    return true;
  });
  md.block.ruler.after('blockquote', 'math_block', (state, startLine, endLine, silent) => {
    let pos = state.bMarks[startLine] + state.tShift[startLine];
    let max = state.eMarks[startLine];
    if (state.sCount[startLine] - state.blkIndent >= 4 || state.src.slice(pos, pos + 2) !== '$$') return false;
    let first = state.src.slice(pos + 2, max);
    let content, next = startLine;
    if (first.trim().endsWith('$$')) content = first.trim().slice(0, -2);
    else {
      const lines = [first];
      for (next = startLine + 1; next < endLine; next++) {
        pos = state.bMarks[next] + state.tShift[next];
        max = state.eMarks[next];
        const line = state.src.slice(pos, max);
        if (line.trim().endsWith('$$')) {
          lines.push(line.trim().slice(0, -2));
          break;
        }
        lines.push(line);
      }
      if (next >= endLine) return false;
      content = lines.join('\n');
    }
    if (silent) return true;
    const t = state.push('math_block', 'math', 0);
    t.block = true;
    t.content = content.trim();
    t.map = [startLine, next + 1];
    state.line = next + 1;
    return true;
  }, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });
  const render = display => (tokens, i, opts, env) => {
    const r = renderMath(tokens[i].content, display);
    if (r.error && env?.errors) env.errors.push(`Math: ${r.error}`);
    return display ? `<div class="story-math">${r.html}</div>\n` : r.html;
  };
  md.renderer.rules.math_inline = render(false);
  md.renderer.rules.math_block = render(true);
}

/* ── Diagrams · 구조도 ─────────────────────────────────────────────────────────────────────────── */
// Mermaid 13 renders in Node with table-based text measurement, so the same source always gives the
// same SVG. Its colours are CSS variables (--mermaid-*), set by style.css for Light and Dark.
// Mermaid 13 은 Node 에서 렌더링하고 결과가 항상 같다. 색은 CSS 변수라 테마를 따른다.
let mermaid = null;
const diagrams = new Map(); // hash(source) -> { svg, narrow? } | { error }
const WIDE = 750, NARROW = 360; // content width of .story-figure on desktop and on a 390 px phone
async function mermaidApi() {
  if (!mermaid) {
    const { createMermaid } = await import('mermaid');
    mermaid = createMermaid();
    mermaid.initialize({ deterministic: true, theme: 'neutral', securityLevel: 'strict' });
  }
  return mermaid;
}
// What the SVG may not contain once it is placed in the page. 페이지에 넣기 전 차단할 요소와 속성.
const BAD_TAGS = /^(script|foreignobject|iframe|object|embed|a|image|use|animate|animatemotion|animatetransform|set|audio|video|canvas|link|meta|base)$/i;
export function svgProblem(svg) {
  if (!/^<svg[\s>]/.test(svg)) return 'output is not an SVG';
  for (const m of svg.matchAll(/<\s*([a-zA-Z][\w:-]*)([^>]*)>/g)) {
    const [, tag, attrs] = m;
    if (BAD_TAGS.test(tag)) return tag.toLowerCase() === 'a' ? 'links (click) are not supported in diagrams' : `<${tag}> is not allowed`;
    for (const a of attrs.matchAll(/([^\s=/]+)\s*=\s*("[^"]*"|'[^']*')/g)) {
      const name = a[1].toLowerCase(), value = a[2].slice(1, -1);
      if (name.startsWith('on')) return `event attribute ${name} is not allowed`;
      if ((name === 'href' || name === 'xlink:href') && !value.startsWith('#')) return 'external references are not allowed';
      if (/javascript:|data:|@import/i.test(value) || /url\(\s*['"]?(?!#)/i.test(value)) return 'external references are not allowed';
    }
  }
  if (/<style[\s>]/i.test(svg) && /@import|url\(\s*['"]?(?!#)/i.test(svg)) return 'external references are not allowed';
  return '';
}
// Authoring helpers for labels. `Name` marks a code name, shown in a monospace font. A label that
// uses <br> keeps the author's line breaks on desktop: automatic wrapping is turned off there. The phone
// layout still wraps long lines so the text stays readable.
// 라벨 안 `이름`은 코드 글꼴로. <br>이 있으면 데스크톱은 쓴 대로 줄을 나누고, 휴대폰은 자동 줄바꿈을 유지한다.
export function prepareDiagramSource(src, { wrap = false } = {}) {
  // Mermaid reads a label that starts with a backtick as a markdown string, so code marks inside
  // quoted labels become the #96; entity. A label that is one markdown string ("`**bold**`") stays.
  let out = src.replace(/"([^"\n]*`[^"\n]*)"/g, (m, t) => (/^`[^`]*`$/.test(t) && !/^`[\w.]+`$/.test(t) ? m : `"${t.replace(/`/g, '#96;')}"`));
  if (!wrap && /<br\s*\/?>/i.test(out) && !/^\s*---/.test(out)) out = `---\nconfig:\n  flowchart:\n    wrappingWidth: 2000\n---\n${out}`;
  return out;
}
// Text between backticks in the SVG becomes a monospace tspan. 코드 이름을 고정폭 글꼴로.
export function markCodeNames(svg) {
  return svg.replace(/>([^<>]*`[^<>`]+`[^<>]*)</g, (m, t) => `>${t.replace(/`([^`<>]+)`/g, '<tspan class="dg-code">$1</tspan>')}<`);
}
export async function renderDiagram(source) {
  const src = String(source ?? '').trim();
  const key = hash(src);
  if (diagrams.has(key)) return diagrams.get(key);
  let out;
  if (!src) out = { error: 'The diagram is empty.' };
  else
    try {
      // Two layouts: one for the 750 px text column, one for phones (graphs may turn LR into TB).
      // Separate ids keep the marker ids of the two copies apart. 데스크톱용과 휴대폰용 배치를 따로 만든다.
      const api = await mermaidApi();
      const wide = await api.render(`dg-${key}-w`, prepareDiagramSource(src), { availableWidth: WIDE });
      const narrow = await api.render(`dg-${key}-n`, prepareDiagramSource(src, { wrap: true }), { availableWidth: NARROW });
      wide.svg = markCodeNames(wide.svg);
      narrow.svg = markCodeNames(narrow.svg);
      const problem = svgProblem(wide.svg) || svgProblem(narrow.svg);
      if (problem) out = { error: `Diagram not used: ${problem}.` };
      else {
        const compact = narrow.width < wide.width * 0.8; // the phone layout really is narrower
        if (wide.width > WIDE * 1.2 && compact) out = { svg: narrow.svg }; // too wide even for desktop: text would drop below 13 px
        else {
          out = { svg: wide.svg };
          if (wide.width > NARROW * 1.25 && compact) out.narrow = narrow.svg;
        }
      }
    } catch (e) {
      out = { error: String(e.message || e) };
    }
  if (diagrams.size > 200) diagrams.clear();
  diagrams.set(key, out);
  return out;
}
// Call before the synchronous export so every diagram is in the cache. 내보내기 전에 미리 렌더링.
export async function warmDiagrams(projects) {
  for (const p of projects || []) for (const b of p.content || []) if (b.type === 'diagram') await renderDiagram(b.source);
}
export function diagramResult(source) {
  return diagrams.get(hash(String(source ?? '').trim())) || { error: 'The diagram has not been rendered yet.' };
}
export function diagramHtml(block) {
  const r = diagramResult(block.source);
  if (r.error) return { error: r.error, html: `<pre class="tech-error">${esc(r.error)}</pre>` };
  // The alt text names the image for screen readers. 대체 텍스트를 접근성 이름으로.
  const label = String(block.alt || '').trim();
  const named = svg => (label ? svg.replace(/^<svg/, `<svg aria-label="${esc(label)}"`) : svg);
  return { html: r.narrow ? `<div class="tech-wide">${named(r.svg)}</div><div class="tech-narrow">${named(r.narrow)}</div>` : named(r.svg) };
}

/* ── Charts · 그래프 ───────────────────────────────────────────────────────────────────────────── */
// Data is CSV or tab separated text: a header row, then one row per x value. Column 1 is x (numbers or
// labels), every other column is a series. Series differ by line pattern and marker shape, not hue,
// so charts stay in the gallery's neutral palette and read in Light, Dark and greyscale print.
// 첫 행은 제목, 첫 열은 x, 나머지 열은 계열. 색 대신 선 모양과 표식으로 구분한다.
export const CHART_KINDS = ['line', 'bar', 'scatter'];
const MAX_SERIES = 4;
export function parseChartData(text) {
  // Lines are not trimmed before splitting, so an empty last cell (a gap) survives. 마지막 빈 칸 유지.
  const rows = String(text ?? '')
    .split(/\r?\n/)
    .filter(l => l.trim() && !l.trim().startsWith('#'));
  if (rows.length < 2) return { error: 'Add a header row and at least one data row.' };
  const sep = rows[0].includes('\t') ? '\t' : ',';
  const cells = rows.map(r => r.split(sep).map(c => c.trim().replace(/^"(.*)"$/, '$1')));
  const head = cells[0];
  if (head.length < 2) return { error: 'Add at least two columns: x and one series.' };
  if (head.length - 1 > MAX_SERIES) return { error: `Use at most ${MAX_SERIES} series.` };
  const body = cells.slice(1);
  for (const [i, r] of body.entries()) {
    if (r.length !== head.length) return { error: `Row ${i + 2} has ${r.length} values, the header has ${head.length}.` };
    for (const [j, c] of r.slice(1).entries()) if (c !== '' && !Number.isFinite(Number(c))) return { error: `Row ${i + 2}, column "${head[j + 1]}": "${c}" is not a number.` };
  }
  const numericX = body.every(r => r[0] !== '' && Number.isFinite(Number(r[0])));
  return {
    x: { name: head[0], values: body.map(r => (numericX ? Number(r[0]) : r[0])), numeric: numericX },
    series: head.slice(1).map((name, j) => ({ name, values: body.map(r => (r[j + 1] === '' ? null : Number(r[j + 1]))) })),
  };
}
// Round tick values over [lo, hi]. 보기 좋은 눈금.
function ticks(lo, hi, count = 5) {
  if (lo === hi) [lo, hi] = lo === 0 ? [0, 1] : [Math.min(0, lo), Math.max(0, hi)];
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  const start = Math.floor(lo / step + 1e-9) * step, end = Math.ceil(hi / step - 1e-9) * step;
  const out = [];
  for (let v = start; v <= end + step * 1e-6; v += step) out.push(Number(v.toPrecision(12)));
  return { values: out, lo: start, hi: end, step };
}
const num = v => (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(1) : String(Number(v.toPrecision(6))));
const DASH = ['', '7 4', '2 4', '10 4 2 4'];
function marker(kind, x, y, cls, title) {
  const t = `<title>${esc(title)}</title>`;
  const r = 3.6;
  if (kind === 0) return `<circle class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}">${t}</circle>`;
  if (kind === 1) return `<rect class="${cls}" x="${(x - r).toFixed(1)}" y="${(y - r).toFixed(1)}" width="${2 * r}" height="${2 * r}">${t}</rect>`;
  const pts = kind === 2 ? [[0, -r * 1.2], [r * 1.1, r * 0.8], [-r * 1.1, r * 0.8]] : [[0, -r * 1.3], [r * 1.1, 0], [0, r * 1.3], [-r * 1.1, 0]];
  return `<polygon class="${cls}" points="${pts.map(([a, b]) => `${(x + a).toFixed(1)},${(y + b).toFixed(1)}`).join(' ')}">${t}</polygon>`;
}
export function renderChart(block) {
  const kind = CHART_KINDS.includes(block.chart) ? block.chart : 'line';
  const d = parseChartData(block.data);
  if (d.error) return { error: `Chart: ${d.error}`, html: `<pre class="tech-error">${esc('Chart: ' + d.error)}</pre>` };
  if (kind === 'scatter' && !d.x.numeric) return { error: 'Chart: a scatter chart needs numbers in the first column.', html: `<pre class="tech-error">Chart: a scatter chart needs numbers in the first column.</pre>` };
  const label = String(block.alt || block.title || '').trim();
  // Desktop and phone drawings, chosen by CSS: text stays about 13 px on both. 데스크톱과 휴대폰용 두 장.
  const wide = drawChart(kind, d, block, label, 640, 340);
  const narrow = drawChart(kind, d, block, label, 360, 300);
  // The numbers as a table, for screen readers and exact values. 정확한 값과 보조 기술용 표.
  const table = `<details class="chart-data"><summary>Data</summary><table><thead><tr><th>${esc(d.x.name)}</th>${d.series.map(s => `<th>${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${d.x.values.map((x, i) => `<tr><td>${esc(x)}</td>${d.series.map(s => `<td>${s.values[i] === null ? '' : esc(s.values[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
  const title = block.title ? `<p class="chart-title">${esc(block.title)}</p>` : '';
  return { html: title + `<div class="tech-wide">${wide}</div><div class="tech-narrow">${narrow}</div>` + table };
}
function drawChart(kind, d, block, label, W, H) {
  const multi = d.series.length > 1;
  const small = W < 500;
  // Legend items wrap onto more rows when the chart is narrow. 범례는 폭이 모자라면 줄을 바꾼다.
  const legend = [];
  const m = { l: (small ? 44 : 58) + (block.yLabel ? 18 : 0), r: small ? 10 : 18, t: 18, b: block.xLabel ? 52 : 34 };
  if (multi) {
    let lx = m.l, ly = 17;
    for (const [j, s] of d.series.entries()) {
      const w = (kind === 'bar' ? 28 : 36) + Math.min(24, s.name.length) * 7.2 + 14;
      if (lx > m.l && lx + w > W - m.r) {
        lx = m.l;
        ly += 20;
      }
      legend.push({ j, s, x: lx, y: ly });
      lx += w;
    }
    m.t = ly + 23;
  }
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const ys = d.series.flatMap(s => s.values).filter(v => v !== null);
  const yt = ticks(kind === 'bar' ? Math.min(0, ...ys) : Math.min(...ys), kind === 'bar' ? Math.max(0, ...ys) : Math.max(...ys), small ? 4 : 5);
  const Y = v => m.t + ph - ((v - yt.lo) / (yt.hi - yt.lo)) * ph;
  const n = d.x.values.length;
  const band = pw / n;
  let X, xt = null;
  if (kind !== 'bar' && d.x.numeric) {
    xt = ticks(Math.min(...d.x.values), Math.max(...d.x.values), small ? 4 : 6);
    X = v => m.l + ((v - xt.lo) / (xt.hi - xt.lo)) * pw;
  } else X = (v, i) => m.l + band * (i + 0.5);
  const out = [`<svg class="chart chart-${kind}" viewBox="0 0 ${W} ${H}" role="img"${label ? ` aria-label="${esc(label)}"` : ''}>`];
  // Grid and axes. 격자와 축.
  for (const v of yt.values) out.push(`<line class="chart-grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="chart-tick" x="${m.l - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(num(v))}</text>`);
  out.push(`<line class="chart-axis" x1="${m.l}" x2="${W - m.r}" y1="${(m.t + ph).toFixed(1)}" y2="${(m.t + ph).toFixed(1)}"/>`);
  if (xt) for (const v of xt.values) out.push(`<text class="chart-tick" x="${X(v).toFixed(1)}" y="${m.t + ph + 18}" text-anchor="middle">${esc(num(v))}</text>`);
  else {
    const every = Math.ceil(n / Math.max(1, Math.floor(pw / (small ? 64 : 56))));
    d.x.values.forEach((v, i) => i % every === 0 && out.push(`<text class="chart-tick" x="${X(v, i).toFixed(1)}" y="${m.t + ph + 18}" text-anchor="middle">${esc(String(v).slice(0, small ? 10 : 14))}</text>`));
  }
  if (block.xLabel) out.push(`<text class="chart-label" x="${m.l + pw / 2}" y="${H - 10}" text-anchor="middle">${esc(block.xLabel)}</text>`);
  if (block.yLabel) out.push(`<text class="chart-label" transform="translate(16 ${m.t + ph / 2}) rotate(-90)" text-anchor="middle">${esc(block.yLabel)}</text>`);
  // Data. 데이터.
  const tip = (s, i) => `${s.name}: ${d.x.values[i]}, ${s.values[i]}`;
  if (kind === 'bar') {
    const gw = band * 0.72, bw = gw / d.series.length, base = Y(Math.max(yt.lo, Math.min(0, yt.hi)));
    d.series.forEach((s, j) =>
      s.values.forEach((v, i) => {
        if (v === null) return;
        const x = m.l + band * i + (band - gw) / 2 + bw * j, y = Math.min(Y(v), base), h = Math.abs(Y(v) - base);
        out.push(`<rect class="chart-bar chart-s${j + 1}" x="${(x + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}"><title>${esc(tip(s, i))}</title></rect>`);
      }),
    );
  } else
    d.series.forEach((s, j) => {
      const pts = s.values.map((v, i) => (v === null ? null : [X(d.x.values[i], i), Y(v), i]));
      if (kind === 'line') {
        // Gaps (empty cells) break the line. 빈 칸은 선을 끊는다.
        const path = pts.map((p, i) => (p ? `${i && pts[i - 1] ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}` : '')).join('');
        out.push(`<path class="chart-line" d="${path}"${DASH[j] ? ` stroke-dasharray="${DASH[j]}"` : ''}/>`);
      }
      if (kind === 'scatter' || n <= (small ? 20 : 40)) for (const p of pts) if (p) out.push(marker(j, p[0], p[1], 'chart-mark', tip(s, p[2])));
    });
  // Legend. 범례.
  for (const { j, s, x, y } of legend) {
    const sw = kind === 'bar' ? `<rect class="chart-bar chart-s${j + 1}" x="${x}" y="${y - 5}" width="14" height="10"/>` : `${kind === 'line' ? `<line class="chart-line" x1="${x}" x2="${x + 22}" y1="${y}" y2="${y}"${DASH[j] ? ` stroke-dasharray="${DASH[j]}"` : ''}/>` : ''}${marker(j, x + 11, y, 'chart-mark', s.name)}`;
    out.push(sw + `<text class="chart-legend" x="${x + (kind === 'bar' ? 20 : 28)}" y="${y + 4}">${esc(s.name)}</text>`);
  }
  out.push('</svg>');
  return out.join('');
}
