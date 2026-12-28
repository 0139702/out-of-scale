/* ── Interactive demos · 인터랙티브 데모 ──────────────────────────────────────────────────────────
   Loaded by app.js only on project pages that contain a demo block. Each demo replaces the static chart
   Portfolio Studio wrote into the block. Concept demos: they explain a technique with simple shapes and
   are not game footage or measurements. Drawn as SVG at the element's real width, in theme colours.
   데모 블록이 있는 페이지에서만 불러온다. 기법을 설명하는 개념 데모이며 실제 게임 화면이나 측정값이 아니다. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = v => v.toFixed(2);
  let uid = 0;

  // Redraws when the width changes (rotation, window resize). 폭이 바뀌면 다시 그린다.
  function onWidth(el, draw) {
    let w = 0;
    const check = () => {
      const nw = Math.round(el.clientWidth);
      if (nw && nw !== w) {
        w = nw;
        draw(w);
      }
    };
    new ResizeObserver(check).observe(el);
    check();
  }
  // Shared plot frame: grid, ticks at 0, 0.5 and 1 on both axes, axis labels. 공통 그래프 틀.
  function frame(W, H, xLabel, yLabel) {
    const m = { l: 52, r: 14, t: 12, b: 44 };
    const pw = W - m.l - m.r,
      ph = H - m.t - m.b;
    const X = v => m.l + v * pw,
      Y = v => m.t + (1 - v) * ph;
    let s = '';
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      s += `<line class="chart-grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`;
      if (v % 0.5 === 0)
        s += `<text class="chart-tick" x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text><text class="chart-tick" x="${X(v)}" y="${m.t + ph + 18}" text-anchor="middle">${v}</text>`;
    }
    s += `<line class="chart-axis" x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}"/><text class="chart-label" x="${m.l + pw / 2}" y="${H - 8}" text-anchor="middle">${xLabel}</text><text class="chart-label" transform="translate(14 ${m.t + ph / 2}) rotate(-90)" text-anchor="middle">${yLabel}</text>`;
    return { s, X, Y, m, pw, ph };
  }
  const svg = (W, H, body) =>
    `<svg class="chart demo-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">${body}</svg>`;
  const curve = (f, X, Y, n = 64) =>
    Array.from(
      { length: n + 1 },
      (_, i) => `${i ? 'L' : 'M'}${X(i / n).toFixed(1)},${Y(f(i / n)).toFixed(1)}`,
    ).join('');
  const head = (title, label) =>
    `<div class="demo-head"><p class="demo-title">${title}</p><p class="demo-badge">${label}</p></div>`;

  /* ── Smoothstep easing · Smoothstep 보간 ─────────────────────────────────────────────────────────
     The curve reshapes the interpolation parameter. Both cameras blend the same start and end points
     with it: one with t itself, one with smoothstep(t). 같은 시작점과 끝점을 두 매개변수로 보간한다. */
  function smoothstep(root, p) {
    const S = t => t * t * (3 - 2 * t);
    const L = t => t;
    const st = { t: p.t ?? 0, speed: p.speed ?? 1, playing: false };
    let raf = 0,
      last = 0;
    const speeds = [0.5, 1, 2];
    root.innerHTML = `${head('Smoothstep easing', 'Concept demo')}
      <div class="demo-plot" role="img" aria-label="Linear and Smoothstep interpolation parameter over normalized time, with a marker at the current time"></div>
      <div class="demo-track" role="img" aria-label="Two cameras moving from the start point to the end point, one with linear and one with Smoothstep interpolation"></div>
      <div class="demo-controls">
        <button type="button" class="plain-btn" data-play aria-pressed="false">Play</button>
        <button type="button" class="plain-btn" data-reset>Reset</button>
        <label class="demo-field">Speed <select data-speed>${speeds.map(v => `<option value="${v}"${v === st.speed ? ' selected' : ''}>${v}×</option>`).join('')}</select></label>
        <label class="demo-field demo-range"><span>Normalized time</span><input type="range" min="0" max="1" step="0.01" data-t></label>
      </div>
      <dl class="demo-values"><div><dt>t</dt><dd data-v="t"></dd></div><div><dt>Linear</dt><dd data-v="l"></dd></div><div><dt>Smoothstep</dt><dd data-v="s"></dd></div></dl>
      <p class="demo-note">The graph is the interpolation parameter, not position or speed. Smoothstep, 3t² − 2t³, leaves and arrives with zero slope, so a camera eases out of the start and into the end. Dots on the tracks mark equal steps in time: closer dots mean slower movement.</p>`;
    const $ = s => root.querySelector(s);
    const plot = $('.demo-plot'),
      track = $('.demo-track'),
      slider = $('[data-t]'),
      play = $('[data-play]');
    let g = null,
      tr = null;
    onWidth(plot, W => {
      const H = Math.round(Math.min(300, Math.max(220, W * 0.42)));
      const f = frame(W, H, 'Normalized time t', 'Interpolation parameter');
      const lx = f.m.l + 12;
      plot.innerHTML = svg(
        W,
        H,
        `${f.s}<path class="chart-line" d="${curve(L, f.X, f.Y, 1)}" stroke-dasharray="7 4"/><path class="chart-line" d="${curve(S, f.X, f.Y)}"/>
        <line class="demo-cursor" data-c y1="${f.Y(0)}" y2="${f.Y(1)}"/><rect class="chart-mark" data-ml width="7" height="7"/><circle class="chart-mark" data-ms r="4.5"/>
        <line class="chart-line" x1="${lx}" x2="${lx + 22}" y1="${f.m.t + 12}" y2="${f.m.t + 12}"/><text class="chart-legend" x="${lx + 28}" y="${f.m.t + 16}">Smoothstep</text>
        <line class="chart-line" x1="${lx}" x2="${lx + 22}" y1="${f.m.t + 32}" y2="${f.m.t + 32}" stroke-dasharray="7 4"/><text class="chart-legend" x="${lx + 28}" y="${f.m.t + 36}">Linear</text>`,
      );
      g = {
        ...f,
        c: plot.querySelector('[data-c]'),
        ml: plot.querySelector('[data-ml]'),
        ms: plot.querySelector('[data-ms]'),
      };
      const TH = 128,
        x0 = W < 420 ? 96 : 112,
        x1 = W - 26,
        rows = [
          { f: L, y: 48, name: 'Linear' },
          { f: S, y: 100, name: 'Smoothstep' },
        ];
      const X = v => x0 + v * (x1 - x0);
      let body = `<text class="chart-tick" x="${x0}" y="16" text-anchor="middle">Start</text><text class="chart-tick" x="${x1}" y="16" text-anchor="middle">End</text>`;
      for (const r of rows) {
        body += `<text class="chart-legend" x="4" y="${r.y + 4}">${r.name}</text><line class="chart-axis" x1="${x0}" x2="${x1}" y1="${r.y}" y2="${r.y}"/>`;
        for (let k = 0; k <= 10; k++)
          body += `<circle class="demo-step" cx="${X(r.f(k / 10)).toFixed(1)}" cy="${r.y + 14}" r="2.2"/>`;
        // A camera: body, lens and viewfinder, facing the end point. 카메라 모양.
        body += `<g class="demo-camera" data-cam><rect x="-13" y="-8" width="20" height="16" rx="3"/><path d="M7,-4 L15,-8 L15,8 L7,4 Z"/><rect x="-9" y="-12" width="8" height="4" rx="1"/></g>`;
      }
      track.innerHTML = svg(W, TH, body);
      tr = { X, rows, cams: [...track.querySelectorAll('[data-cam]')] };
      update();
    });
    function update() {
      slider.value = st.t;
      slider.setAttribute(
        'aria-valuetext',
        `t ${fmt(st.t)}, linear ${fmt(L(st.t))}, Smoothstep ${fmt(S(st.t))}`,
      );
      $('[data-v=t]').textContent = fmt(st.t);
      $('[data-v=l]').textContent = fmt(L(st.t));
      $('[data-v=s]').textContent = fmt(S(st.t));
      if (g) {
        const x = g.X(st.t);
        g.c.setAttribute('x1', x);
        g.c.setAttribute('x2', x);
        g.ml.setAttribute('x', x - 3.5);
        g.ml.setAttribute('y', g.Y(L(st.t)) - 3.5);
        g.ms.setAttribute('cx', x);
        g.ms.setAttribute('cy', g.Y(S(st.t)));
      }
      if (tr)
        tr.cams.forEach((c, i) =>
          c.setAttribute(
            'transform',
            `translate(${tr.X(tr.rows[i].f(st.t)).toFixed(1)} ${tr.rows[i].y})`,
          ),
        );
    }
    function setPlaying(on) {
      st.playing = on;
      play.textContent = on ? 'Pause' : 'Play';
      play.setAttribute('aria-pressed', on);
      cancelAnimationFrame(raf);
      if (on) {
        if (st.t >= 1) st.t = 0;
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    }
    // One pass of t from 0 to 1 takes 2 s at 1×. 1배속에서 2초.
    function step(now) {
      if (!root.isConnected) return;
      st.t = Math.min(1, st.t + ((now - last) / 1000) * (st.speed / 2));
      last = now;
      update();
      if (st.t >= 1) setPlaying(false);
      else raf = requestAnimationFrame(step);
    }
    play.addEventListener('click', () => setPlaying(!st.playing));
    $('[data-reset]').addEventListener('click', () => {
      setPlaying(false);
      st.t = p.t ?? 0;
      update();
    });
    $('[data-speed]').addEventListener('change', e => (st.speed = Number(e.target.value)));
    slider.addEventListener('input', () => {
      setPlaying(false);
      st.t = Number(slider.value);
      update();
    });
    update();
  }

  /* ── Material alpha fade · 머티리얼 알파 페이드 ───────────────────────────────────────────────────
     Alpha goes linearly from its current value to 0 (fade out) or 1 (fade in) over the fade time. The
     renderer turns off when a fade out ends and on again before a fade in; the animator can pause while
     fading. 알파를 시간에 따라 선형 보간하고, 끝나면 렌더러를 끄고, 페이드 인 전에 다시 켠다. */
  function materialAlpha(root, p) {
    const id = 'demo-' + ++uid;
    const st = {
      alpha: p.alpha ?? 1,
      duration: p.duration ?? 1,
      renderer: true,
      animator: true,
      pauseAnimator: true,
      fade: null,
      from: p.alpha ?? 1,
      to: 0,
      progress: 0,
    };
    const times = [0.5, 1, 2];
    // Declared before the first draw: onWidth() draws, and starts the idle loop, right away.
    let raf = 0,
      last = 0;
    root.innerHTML = `${head('Material alpha fade', 'Concept demo')}
      <div class="demo-stage" role="img" aria-label="A simple character shape on a patterned background, drawn with the current material alpha"></div>
      <div class="demo-plot" role="img" aria-label="Material alpha over the normalized fade time, with a marker at the current point of the fade"></div>
      <div class="demo-controls">
        <button type="button" class="plain-btn" data-out>Fade out</button>
        <button type="button" class="plain-btn" data-in>Fade in</button>
        <button type="button" class="plain-btn" data-reset>Reset</button>
        <label class="demo-field">Fade time <select data-dur>${times.map(v => `<option value="${v}"${v === st.duration ? ' selected' : ''}>${v} s</option>`).join('')}</select></label>
        <label class="demo-field demo-range"><span>Material alpha</span><input type="range" min="0" max="1" step="0.01" data-a></label>
        <label class="demo-field demo-check"><input type="checkbox" data-pause checked> Pause the animator while fading</label>
      </div>
      <dl class="demo-values"><div><dt>Alpha</dt><dd data-v="a"></dd></div><div><dt>Renderer</dt><dd data-v="r"></dd></div><div><dt>Animator</dt><dd data-v="n"></dd></div></dl>
      <p class="demo-note">Alpha is interpolated linearly over the fade time, and the shape is drawn with that alpha over the background. When a fade out ends the renderer is turned off, and it is turned on again before a fade in. Simple shapes, not the game's rendering.</p>`;
    const $ = s => root.querySelector(s);
    const stage = $('.demo-stage'),
      plot = $('.demo-plot'),
      slider = $('[data-a]');
    let fig = null,
      g = null;
    onWidth(stage, W => {
      const H = 210,
        cx = W / 2,
        fy = 182;
      // Background squares make the transparency visible. 배경 무늬로 투명도를 보이게 한다.
      stage.innerHTML = svg(
        W,
        H,
        `<defs><pattern id="${id}-p" width="24" height="24" patternUnits="userSpaceOnUse"><rect class="demo-bg-a" width="24" height="24"/><rect class="demo-bg-b" width="12" height="12"/><rect class="demo-bg-b" x="12" y="12" width="12" height="12"/></pattern></defs>
        <rect width="${W}" height="${H}" fill="url(#${id}-p)" rx="8"/>
        <g data-ghost class="demo-ghost"><rect x="${cx - 30}" y="34" width="60" height="148" rx="30"/><text class="chart-tick" x="${cx}" y="24" text-anchor="middle">Renderer off</text></g>
        <g data-fig transform="translate(${cx} ${fy})"><g data-body class="demo-figure">
          <circle cx="0" cy="-128" r="20"/><rect x="-24" y="-104" width="48" height="66" rx="14"/>
          <rect data-arm x="-36" y="-100" width="12" height="54" rx="6"/><rect data-arm x="24" y="-100" width="12" height="54" rx="6"/>
          <rect x="-20" y="-42" width="16" height="42" rx="6"/><rect x="4" y="-42" width="16" height="42" rx="6"/></g></g>`,
      );
      fig = {
        g: stage.querySelector('[data-fig]'),
        body: stage.querySelector('[data-body]'),
        ghost: stage.querySelector('[data-ghost]'),
        arms: [...stage.querySelectorAll('[data-arm]')],
        cx,
        fy,
      };
      const PH = Math.round(Math.min(240, Math.max(190, W * 0.34)));
      const f = frame(W, PH, 'Normalized fade time', 'Material alpha');
      plot.innerHTML = svg(
        W,
        PH,
        `${f.s}<path class="chart-line" data-line/><circle class="chart-mark" data-m r="4.5"/>`,
      );
      g = { ...f, line: plot.querySelector('[data-line]'), m: plot.querySelector('[data-m]') };
      update();
      loop();
    });
    function update(now = performance.now()) {
      slider.value = st.alpha;
      slider.setAttribute('aria-valuetext', `alpha ${fmt(st.alpha)}`);
      $('[data-v=a]').textContent = fmt(st.alpha);
      $('[data-v=r]').textContent = st.renderer ? 'Enabled' : 'Disabled';
      $('[data-v=n]').textContent = st.animator ? 'Playing' : 'Paused';
      if (fig) {
        fig.body.setAttribute('opacity', st.alpha);
        fig.g.style.display = st.renderer ? '' : 'none';
        fig.ghost.style.display = st.renderer ? 'none' : '';
        // Idle motion stands for the animator: a slight sway and arm swing. 애니메이터 대신 가벼운 흔들림.
        const a = st.animator && !reduced() ? Math.sin(now / 420) : 0;
        fig.g.setAttribute(
          'transform',
          `translate(${fig.cx} ${fig.fy}) rotate(${(a * 2.5).toFixed(2)})`,
        );
        fig.arms.forEach((arm, i) =>
          arm.setAttribute(
            'transform',
            `rotate(${(a * (i ? -9 : 9)).toFixed(2)} ${i ? 30 : -30} -98)`,
          ),
        );
      }
      if (g) {
        g.line.setAttribute('d', `M${g.X(0)},${g.Y(st.from)}L${g.X(1)},${g.Y(st.to)}`);
        g.m.setAttribute('cx', g.X(st.progress));
        g.m.setAttribute('cy', g.Y(st.from + (st.to - st.from) * st.progress));
      }
    }
    function loop() {
      cancelAnimationFrame(raf);
      if (st.fade || (st.animator && !reduced())) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }
    function tick(now) {
      if (!root.isConnected) return;
      if (st.fade) {
        st.progress = Math.min(1, st.progress + (now - last) / 1000 / st.duration);
        st.alpha = st.from + (st.to - st.from) * st.progress; // linear interpolation, like Mathf.Lerp
        if (st.progress >= 1) {
          if (st.fade === 'out') st.renderer = false;
          else st.animator = true;
          st.fade = null;
        }
      }
      last = now;
      update(now);
      if (st.fade || (st.animator && !reduced())) raf = requestAnimationFrame(tick);
    }
    function fade(dir) {
      st.fade = dir;
      st.from = st.alpha;
      st.to = dir === 'out' ? 0 : 1;
      st.progress = 0;
      if (dir === 'in') st.renderer = true;
      if (st.pauseAnimator) st.animator = false;
      update();
      loop();
    }
    $('[data-out]').addEventListener('click', () => fade('out'));
    $('[data-in]').addEventListener('click', () => fade('in'));
    $('[data-reset]').addEventListener('click', () => {
      Object.assign(st, {
        alpha: p.alpha ?? 1,
        renderer: true,
        animator: true,
        fade: null,
        from: p.alpha ?? 1,
        to: 0,
        progress: 0,
      });
      update();
      loop();
    });
    $('[data-dur]').addEventListener('change', e => (st.duration = Number(e.target.value)));
    $('[data-pause]').addEventListener('change', e => {
      st.pauseAnimator = e.target.checked;
      if (!st.pauseAnimator && st.renderer) st.animator = true;
      update();
      loop();
    });
    slider.addEventListener('input', () => {
      st.fade = null;
      st.alpha = Number(slider.value);
      st.from = st.alpha;
      st.progress = 0;
      update();
      loop();
    });
    update();
  }

  const DEMOS = { smoothstep, 'material-alpha': materialAlpha };
  // el: the block's .demo-root; its data-demo and data-params come from projects.js. 블록에서 마운트.
  window.OOSDemos = {
    mount(el) {
      const make = DEMOS[el.dataset.demo];
      if (!make || el.dataset.mounted) return;
      let params = {};
      try {
        params = JSON.parse(el.dataset.params || '{}');
      } catch {}
      el.dataset.mounted = '1';
      el.classList.add('demo');
      make(el, params);
    },
  };
})();
