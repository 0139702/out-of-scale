// Interactive demo templates. Studio stores { type: 'demo', demo, params, caption }; the public site runs
// demos/demos.js only on pages that contain a demo. Studio also writes a static chart as `html`, shown
// until the script has loaded (or if it fails).
// 인터랙티브 데모 템플릿. 공개 사이트는 데모가 있는 페이지에서만 demos/demos.js 를 불러온다.
import { renderChart } from './technical.mjs';

const steps = n => Array.from({ length: n + 1 }, (_, i) => i / n);
const r3 = v => Number(v.toFixed(3));

// Each param: { label, kind: 'range' | 'choice', min, max, step, choices, default, hint }.
export const DEMOS = {
  smoothstep: {
    label: 'Smoothstep easing',
    hint: 'Linear and Smoothstep curves of the interpolation parameter, with two cameras moving between the same start and end points.',
    params: {
      t: { label: 'Starting t', kind: 'range', min: 0, max: 1, step: 0.01, default: 0, hint: 'Where the slider starts (0 to 1). The demo starts paused.' },
      speed: { label: 'Default speed', kind: 'choice', choices: [0.5, 1, 2], default: 1, hint: 'Playback speed selected at first. Visitors can change it.' },
    },
    fallback: () =>
      renderChart({
        chart: 'line',
        xLabel: 'Normalized time',
        yLabel: 'Interpolation parameter',
        data: 't,Linear,Smoothstep\n' + steps(10).map(t => `${t},${t},${r3(t * t * (3 - 2 * t))}`).join('\n'),
        alt: 'Linear and Smoothstep interpolation parameter over normalized time',
      }).html,
  },
  'material-alpha': {
    label: 'Material alpha fade',
    hint: 'A character shape fades by interpolating its material alpha. Shows the alpha over the fade and when the renderer and animator are turned off and on.',
    params: {
      alpha: { label: 'Starting alpha', kind: 'range', min: 0, max: 1, step: 0.01, default: 1, hint: 'Alpha of the shape when the page opens.' },
      duration: { label: 'Default fade time (s)', kind: 'choice', choices: [0.5, 1, 2], default: 1, hint: 'Fade time selected at first. Visitors can change it.' },
    },
    fallback: () =>
      renderChart({
        chart: 'line',
        xLabel: 'Normalized fade time',
        yLabel: 'Material alpha',
        data: 'time,Fade out,Fade in\n' + steps(4).map(t => `${t},${r3(1 - t)},${t}`).join('\n'),
        alt: 'Material alpha falls linearly from 1 to 0 during a fade out and rises from 0 to 1 during a fade in',
      }).html,
  },
};

// Known params only, numbers clamped to their range or snapped to a choice. 허용된 값만 남긴다.
export function demoParams(id, params = {}) {
  const def = DEMOS[id];
  if (!def) return {};
  const out = {};
  for (const [k, p] of Object.entries(def.params)) {
    const raw = params?.[k];
    const v = raw === '' || raw == null ? NaN : Number(raw);
    if (!Number.isFinite(v)) out[k] = p.default;
    else if (p.kind === 'choice') out[k] = p.choices.reduce((a, c) => (Math.abs(c - v) < Math.abs(a - v) ? c : a), p.choices[0]);
    else out[k] = Math.min(p.max, Math.max(p.min, v));
  }
  return out;
}
// The fallback keeps only the compact chart drawing (no table): it is replaced as soon as the script runs.
// 대체 화면은 작은 그래프 한 장만 둔다. 스크립트가 실행되면 바로 바뀐다.
export function demoHtml(b) {
  const def = DEMOS[b.demo];
  if (!def) return { error: `Demo: unknown template "${b.demo}".`, html: '' };
  const svg = /<div class="tech-narrow">(<svg[\s\S]*?<\/svg>)<\/div>/.exec(def.fallback())[1];
  return { html: `<div class="demo-static">${svg}</div>` };
}
