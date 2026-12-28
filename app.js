/* OUT OF SCALE — page shell: header, Gallery / Interactive work views, project detail, About.
   OUT OF SCALE — 페이지 뼈대: 헤더, Work(갤러리 · 인터랙티브), 프로젝트 상세, About.
   Data comes from projects.js (window.PORTFOLIO); the 3D scene from scene.js (window.OOSScene). */
(() => {
  'use strict';
  const { profile, rooms, projects, settings = {} } = window.PORTFOLIO;
  const main = document.querySelector('#main');

  /* ── Small helpers · 작은 도우미 ─────────────────────────────────────────────────────────────────
     HTML escaping, icons and saved-project storage · HTML 이스케이프 · 아이콘 · 저장 목록 */
  const esc = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const icon = name =>
    `<svg viewBox="0 0 24 24" aria-hidden="true">${{ grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>', house: '<path d="M3 10l9-7 9 7v11H3zM9 21v-7h6v7"/>', image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/>', search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>', bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>' }[name]}</svg>`;
  const storage = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch {}
    },
    remove(k) {
      try {
        localStorage.removeItem(k);
      } catch {}
    },
  };
  let saved = new Set();
  try {
    saved = new Set(JSON.parse(storage.get('oos-saved') || '[]'));
  } catch {}
  // Drop saved ids whose project is no longer public, so counts and the Saved filter stay true.
  // 공개 데이터에서 빠진 프로젝트 id 는 저장 목록에서 제거.
  for (const id of saved) if (!projects.some(p => p.id === id)) saved.delete(id);
  storage.set('oos-saved', JSON.stringify([...saved]));

  /* ── View state and gallery list · 화면 상태와 갤러리 목록 ────────────────────────────────────────────
     Default order is the user's priority, never chronological · 기본 정렬은 priority 오름차순 */
  const state = {
    mode: settings.interactiveReady ? 'house' : 'gallery',
    category: 'All',
    query: '',
    sort: 'priority',
    room: 'living',
  };
  const priorityOrder = (a, b) =>
    (a.priority ?? Infinity) - (b.priority ?? Infinity) ||
    projects.indexOf(a) - projects.indexOf(b);
  const modeButton = m =>
    `<button data-mode="${m}" aria-pressed="${state.mode === m}">${icon(m === 'house' ? 'house' : 'grid')} ${m === 'house' ? 'Interactive' : 'Gallery'}</button>`;
  const categories = [
    'All',
    'Graphics',
    'Research',
    'Development',
    'Design',
    'Side projects',
    'Saved',
  ];
  // Metadata as separate items; spacing comes from CSS, not separator characters.
  // 메타데이터는 개별 항목으로, 구분 기호 대신 CSS 간격으로 나눈다.
  const metaItems = (...v) =>
    v
      .filter(Boolean)
      .map(x => `<span>${esc(x)}</span>`)
      .join('');
  const tags = p =>
    `<div class="tags">${p.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>`;
  // Technologies used, kept apart from the project tags. 사용 기술은 프로젝트 태그와 따로.
  const techList = p =>
    p.tech?.length
      ? `<div class="tags tech-list"><span class="tech-label">Built with</span>${p.tech.map(t => `<span class="tag is-tech">${esc(t)}</span>`).join('')}</div>`
      : '';
  function thumb(p) {
    return p.image
      ? `<img class="thumb" src="${esc(p.image)}" alt="${esc(p.imageAlt || p.title)}" loading="lazy">`
      : `<div class="thumb noimg" aria-hidden="true">${icon('image')}<span>Image not added</span></div>`;
  }
  function card(p) {
    return `<article class="project-card"><a class="project-link" href="#/project/${p.id}">${thumb(p)}<div class="card-body"><h2 class="card-title">${esc(p.title)}</h2><div class="meta">${metaItems(p.category, p.projectType, p.year)}</div>${p.individualRole || p.role ? `<p class="card-role">${esc(p.individualRole || p.role)}</p>` : ''}${tags(p)}</div></a><button class="save" data-save="${p.id}" aria-label="${saved.has(p.id) ? 'Remove saved project' : 'Save project'}: ${esc(p.title)}" aria-pressed="${saved.has(p.id)}">${icon('bookmark')}</button></article>`;
  }
  function list() {
    const q = state.query.trim().toLowerCase();
    let items = projects.filter(
      p =>
        (state.category === 'All' ||
          (state.category === 'Saved' ? saved.has(p.id) : p.category === state.category)) &&
        [
          p.title,
          p.subtitle,
          p.summary,
          p.category,
          p.individualRole,
          p.projectType,
          ...p.tags,
          ...(p.tech || []),
          ...(p.contributions || []),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
    );
    if (state.sort === 'newest')
      items.sort((a, b) => (b.year || '').localeCompare(a.year || '') || priorityOrder(a, b));
    else if (state.sort === 'az') items.sort((a, b) => a.title.localeCompare(b.title));
    else items.sort(priorityOrder);
    // Research has no published projects yet: show the interest note instead of "No projects found".
    // 공개된 연구 프로젝트가 없으면 Research 필터에서 관심 분야 안내 문구를 보여 줌.
    const researchNote =
      state.category === 'Research' &&
      profile.researchNote &&
      !projects.some(p => p.category === 'Research');
    document.querySelector('#results').innerHTML = items.length
      ? items.map(card).join('')
      : `<p class="empty">${researchNote ? esc(profile.researchNote) : 'No projects found.'}</p>`;
    document.querySelector('#count').textContent =
      `${items.length} ${items.length === 1 ? 'project' : 'projects'}`;
    document.querySelectorAll('[data-category]').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.category === state.category);
      if (b.dataset.category === 'Saved')
        b.textContent = `Saved${saved.size ? ' (' + saved.size + ')' : ''}`;
    });
  }

  /* ── Work view: Gallery or Interactive · Work 화면: 갤러리 · 인터랙티브 ───────────────────────────────
     The 3D scene is mounted only in Interactive and disposed on leave · 3D 장면은 인터랙티브에서만 마운트 */
  let activeScene = null;
  function closeScene() {
    activeScene?.dispose();
    activeScene = null;
  }
  function home() {
    main.innerHTML = `<div class="modes floating-modes" role="group" aria-label="View mode">${(settings.interactiveReady ? ['house', 'gallery'] : ['gallery', 'house']).map(modeButton).join('')}</div><div id="view"></div>`;
    view();
  }
  function view() {
    closeScene();
    document.body.dataset.view = state.mode;
    let el = document.querySelector('#view');
    if (state.mode === 'gallery') {
      el.innerHTML = `<div class="toolbar"><div class="filters" aria-label="Project categories">${categories.map(c => `<button class="filter" data-category="${c}">${c}</button>`).join('')}</div><div class="search-tools"><label class="search">${icon('search')}<input type="search" id="search" aria-label="Search projects" placeholder="Search projects" value="${esc(state.query)}"></label><select id="sort" aria-label="Sort projects"><option value="priority">Selected order</option><option value="newest">Newest first</option><option value="az">Alphabetical</option></select></div></div><p id="count" class="count" aria-live="polite"></p><div class="gallery" id="results"></div>`;
      document.querySelector('#sort').value = state.sort;
      list();
    } else {
      el.innerHTML = `<div class="scene-shell"><canvas tabindex="0" aria-label="Interactive 3D house. Drag to rotate, scroll or press plus and minus to zoom. Use room buttons to select a room."></canvas><div class="scene-labels"></div><div class="scene-heading"><strong>OUT OF SCALE.</strong><span>Please touch.</span></div><aside class="scene-panel" hidden></aside><div class="scene-tools"><div class="scene-status">Drag empty space to orbit. Touch objects.</div><div class="scene-toolrow"><button data-scene="reset" title="House overview">Overview</button><button data-scene="tidy" title="Restore objects and switches">Tidy up</button><button data-scene="sound" aria-pressed="false" title="Object sounds (off by default)">Sound off</button><button data-scene="zoom-out" aria-label="Zoom out">−</button><button data-scene="zoom-in" aria-label="Zoom in">+</button><select data-scene="debug" aria-label="Rendering mode"><option value="0">Rendered</option><option value="1">Normals</option><option value="2">Unlit</option></select></div></div><div class="scene-links"><button data-scene="all">All projects</button><button data-scene="saved">Saved</button></div></div>`;
      try {
        activeScene = window.OOSScene.mount(el.querySelector('.scene-shell'), {
          projects,
          handImages: settings.handImages,
          handStyle: settings.handStyle,
          onProject: id => {
            if (projects.some(p => p.id === id)) location.hash = '#/project/' + id;
          },
          onGallery: cat => {
            state.mode = 'gallery';
            state.category = cat;
            state.query = '';
            document
              .querySelectorAll('[data-mode]')
              .forEach(x => x.setAttribute('aria-pressed', x.dataset.mode === state.mode));
            view();
          },
          getSaved: () => saved,
        });
      } catch (err) {
        console.warn('3D unavailable', err);
        el.innerHTML = `<div class="house-layout"><section class="house-box"><h2>Out of Scale</h2><p>WebGL is unavailable on this device. Browse projects by room instead.</p><div class="floor" aria-label="Choose a room">${rooms.map(r => `<button class="room ${r.id}" data-room="${r.id}"><strong>${esc(r.name)}</strong><small>${esc(r.subtitle)}</small></button>`).join('')}</div></section><section class="room-panel" id="room-panel"></section></div>`;
        roomPanel();
      }
    }
  }

  function roomPanel() {
    const r = rooms.find(x => x.id === state.room);
    const items = projects
      .filter(p => r.id === 'archive' || (r.id === 'living' ? p.featured : p.room === r.id))
      .sort(priorityOrder);
    document
      .querySelectorAll('[data-room]')
      .forEach(b => b.setAttribute('aria-pressed', b.dataset.room === r.id));
    document.querySelector('#room-panel').innerHTML =
      `<h2>${esc(r.name)}</h2><p>${items.length} projects</p>${items.map(p => `<a class="room-item" href="#/project/${p.id}">${esc(p.title)}<small>${metaItems(p.category, p.year)}</small></a>`).join('') || '<p>No projects yet.</p>'}`;
  }

  /* ── Project detail · 프로젝트 상세 ───────────────────────────────────────────────────────────────
     Free sequence of image / video / text blocks · 이미지 · 영상 · 문단 자유 배치 */
  // Project stories are ordered blocks, shared by gallery and interactive mode.
  // Inline marks in text blocks: **medium emphasis** and `code`. 문단 안의 강조(중간 굵기)와 코드 표기.
  const inlineMarks = t =>
    esc(t)
      .split(/(`[^`\n]+`)/)
      .map((s, i) =>
        i % 2
          ? `<code>${s.slice(1, -1)}</code>`
          : s.replace(/\*\*(?=\S)([^*]+?)\*\*/g, '<strong>$1</strong>'),
      )
      .join('');
  function storyBlock(b) {
    if (b.type === 'image')
      return `<figure class="story-image">${b.src ? `<img src="${esc(b.src)}" alt="${esc(b.alt || '')}" loading="lazy">` : `<div class="story-placeholder" style="aspect-ratio:${b.ratio === 'wide' ? '16/7' : '16/9'}">${icon('image')}<span>Project image not added</span></div>`}${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`;
    if (b.type === 'text')
      return `<section class="story-text">${b.heading ? `<h2>${esc(b.heading)}</h2>` : ''}${String(
        b.text || '',
      )
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map(t => `<p>${inlineMarks(t)}</p>`)
        .join('')}</section>`;
    if (b.type === 'video' && b.src)
      return `<figure class="story-image"><video controls playsinline preload="metadata" src="${esc(b.src)}"${b.poster ? ` poster="${esc(b.poster)}"` : ''}></video>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`;
    // Markdown arrives as HTML rendered by Portfolio Studio (markdown-it with raw HTML off).
    // Without it the source is shown as plain paragraphs. Studio 가 렌더링한 HTML, 없으면 원문을 문단으로.
    if (b.type === 'markdown')
      return `<section class="story-text story-md">${
        b.html ||
        String(b.md || '')
          .split(/\n\s*\n/)
          .filter(Boolean)
          .map(t => `<p>${esc(t)}</p>`)
          .join('')
      }</section>`;
    // Code is shown as text, never run. Portfolio Studio adds highlight spans as `html` (highlight.js).
    // 코드는 글자 그대로 보여 주고 실행하지 않는다. 문법 강조 HTML 은 Studio 가 미리 만든다.
    if (b.type === 'code' && b.code)
      return `<figure class="story-code">${b.filename || b.language ? `<div class="story-code-head">${b.filename ? `<span>${esc(b.filename)}</span>` : ''}${b.language ? `<span>${esc(b.language)}</span>` : ''}</div>` : ''}<pre><code class="hljs">${b.html || esc(b.code)}</code></pre>${caption(b)}</figure>`;
    // Math (KaTeX), diagrams (Mermaid SVG) and charts (SVG) also arrive as HTML written by Studio.
    // 수식, 구조도, 그래프도 Studio 가 만든 HTML 로 온다.
    if (b.type === 'math' && b.html)
      return `<figure class="story-figure story-math">${b.html}${caption(b)}</figure>`;
    if (b.type === 'diagram' && b.html)
      return `<figure class="story-figure story-diagram">${b.html}${caption(b)}</figure>`;
    if (b.type === 'chart' && b.html)
      return `<figure class="story-figure story-chart">${b.html}${caption(b)}</figure>`;
    // Interactive demo: Studio's static chart until demos/demos.js replaces it. 데모: 스크립트가 바꿀 때까지 정적 그래프.
    if (b.type === 'demo' && b.demo)
      return `<figure class="story-figure story-demo"><div class="demo-root" data-demo="${esc(b.demo)}" data-params="${esc(JSON.stringify(b.params || {}))}">${b.html || ''}</div>${caption(b)}</figure>`;
    return '';
  }
  // demos/demos.js loads once, and only on a page with a demo. 데모가 있는 페이지에서만 한 번 불러온다.
  let demoScript = null;
  function loadDemos() {
    const roots = main.querySelectorAll('.demo-root');
    if (!roots.length) return;
    demoScript ||= new Promise((ok, no) =>
      document.head.append(
        Object.assign(document.createElement('script'), {
          src: 'demos/demos.js',
          onload: ok,
          onerror: no,
        }),
      ),
    );
    demoScript.then(
      () => roots.forEach(el => el.isConnected && window.OOSDemos?.mount(el)),
      () => (demoScript = null), // keep the static charts, try again on the next page
    );
  }
  const caption = b => (b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : '');
  // KaTeX's stylesheet and fonts load only on pages that contain math. Until it arrives the formulas
  // stay hidden; if it fails, the MathML copy is shown instead. 수식이 있는 페이지에서만 KaTeX CSS 로드.
  function loadMathStyles() {
    if (!main.querySelector('.katex') || document.querySelector('link[data-katex]')) return;
    const root = document.documentElement;
    root.dataset.katex = 'loading';
    const link = Object.assign(document.createElement('link'), {
      rel: 'stylesheet',
      href: 'lib/katex/katex.min.css',
    });
    link.dataset.katex = '';
    link.onload = () => (root.dataset.katex = 'ready');
    link.onerror = () => (root.dataset.katex = 'failed');
    document.head.append(link);
  }
  function detail(p) {
    const blocks = p.content || [
      { type: 'image', src: p.image || '', alt: p.imageAlt || p.title, ratio: 'wide' },
      { type: 'text', text: p.body },
      { type: 'image', src: '', alt: '', ratio: 'wide' },
    ];
    main.innerHTML = `<article class="story"><a class="back" href="#/">← Back to ${state.mode === 'gallery' ? 'gallery' : 'interactive view'}</a><header class="story-header"><div><h1>${esc(p.title)}</h1>${p.subtitle ? `<p class="story-subtitle">${esc(p.subtitle)}</p>` : ''}<p class="story-summary">${esc(p.summary)}</p><p class="story-meta">${metaItems(p.category, p.projectType, p.year, p.teamSize, p.duration)}</p>${tags(p)}${techList(p)}</div><button class="plain-btn" data-save="${p.id}" aria-pressed="${saved.has(p.id)}">${icon('bookmark')} Save project</button></header><div class="story-content">${blocks.map(storyBlock).join('')}</div>${p.links.length ? `<div class="story-links">${p.links.map(l => `<a class="plain-btn" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)} ↗</a>`).join(' ')}</div>` : ''}<a class="back story-end" href="#/">← Back to projects</a></article>`;
    loadMathStyles();
    loadDemos();
  }

  /* ── Routing · 라우팅 ──────────────────────────────────────────────────────────────────────────
     Hash routes: #/, #/about, #/project/<id> · 해시 경로는 바꾸지 않음 */
  // An About award: name, then event and year as separate items, and its project when published.
  // 수상: 이름, 행사와 연도(개별 항목), 공개된 프로젝트면 링크.
  function awardItem(a) {
    const project = projects.find(p => p.id === a.project);
    const meta =
      a.event || a.year ? `<span class="meta about-meta">${metaItems(a.event, a.year)}</span>` : '';
    const links = [
      a.url
        ? `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Announcement ↗</a>`
        : '',
      project ? `<a href="#/project/${project.id}">${esc(project.title)}</a>` : '',
    ].filter(Boolean);
    return `<p><strong>${esc(a.title)}</strong>${meta}${links.length ? `<span class="meta about-meta">${links.map(l => `<span>${l}</span>`).join('')}</span>` : ''}</p>`;
  }
  function publicationItem(c) {
    const project = projects.find(p => p.id === c.project);
    const links = [
      c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Paper ↗</a>` : '',
      project ? `<a href="#/project/${project.id}">${esc(project.title)}</a>` : '',
    ].filter(Boolean);
    return `<p>${esc(c.citation)}${links.length ? `<span class="meta about-meta">${links.map(l => `<span>${l}</span>`).join('')}</span>` : ''}</p>`;
  }
  function page(which) {
    // Greeting, introduction, interests and contact links first, then the lists. Dividers set off
    // Skills, Publications and Awards. 인사, 소개, 관심 분야, 연락처 다음에 목록. 구분선으로 묶음을 나눈다.
    const ext = (url, label) =>
      `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
    // Several addresses may be separated by commas; then each address is its own link.
    // 주소가 여러 개면 쉼표로 구분하고 각각 링크로 보여 준다.
    const emails = String(profile.email || '')
      .split(/[\s,;]+/)
      .filter(Boolean);
    const contact = [
      ...emails.map(m => `<a href="mailto:${esc(m)}">${emails.length > 1 ? esc(m) : 'Email'}</a>`),
      profile.github && ext(profile.github, 'GitHub'),
      profile.linkedin && ext(profile.linkedin, 'LinkedIn'),
    ].filter(Boolean);
    // Each interest stays on one line; a closing note in parentheses goes on its own lighter line.
    // 관심 분야는 항목 단위로 줄바꿈, 끝의 괄호 설명은 다음 줄에 흐리게.
    const interests = t =>
      t
        .split(/(, | and )/)
        .map((s, i) => (i % 2 ? esc(s) : `<span class="about-nowrap">${esc(s)}</span>`))
        .join('');
    const withNote = t => {
      const m = /^(.*\S)\s*(\([^()]*\))$/.exec(t);
      return m ? `${esc(m[1])}<span class="about-note">${esc(m[2])}</span>` : esc(t);
    };
    const education = Array.isArray(profile.education)
      ? profile.education
      : profile.education
        ? [{ text: profile.education }]
        : [];
    const list = (title, items, item) =>
      items?.length
        ? `<hr class="about-divider"><section class="about-list"><h2>${title}</h2>${items.map(item).join('')}</section>`
        : '';
    main.innerHTML = `<article class="page about"><a class="back" href="#/">← Back to projects</a><h1>Hello, I'm ${esc(profile.name)}.</h1><p class="about-bio">${esc(profile.bio)}</p>${profile.interests ? `<p class="about-interests"><span class="about-label">Interests</span>${interests(profile.interests)}</p>` : ''}${contact.length ? `<p class="about-contact" id="contact-section">${contact.join('')}</p>` : ''}${education.length ? `<section class="about-list"><h2>Education</h2>${education.map(e => `<p class="about-dated">${e.period ? `<span class="about-period">${esc(e.period)}</span>` : ''}<span>${withNote(e.text)}</span></p>`).join('')}</section>` : ''}${profile.research ? `<section><h2>Research experience</h2><p>${esc(profile.research)}</p></section>` : ''}${profile.learning?.length ? `<section><h2>Currently learning</h2>${profile.learning.map(l => `<p>${ext(l.url, esc(l.title))}<br>${esc(l.text)}</p>`).join('')}</section>` : ''}${list('Skills', profile.skills, s => `<p><strong>${esc(s.title)}</strong><br>${esc(s.items)}</p>`)}${list('Publications', profile.publications, publicationItem)}${list('Awards', profile.awards, awardItem)}<section id="cv-section"><h2>CV</h2>${profile.resume ? `<a class="plain-btn" href="${esc(profile.resume)}" download>Download CV (PDF) ↓</a>` : '<p>CV PDF has not been added yet.</p>'}</section></article>`;
  }
  function route() {
    closeScene();
    delete document.body.dataset.view;
    const [path, id] = location.hash.replace(/^#\/?/, '').split('/');
    document.querySelectorAll('nav a').forEach(a => {
      let active =
        a.hash === '#/' + path ||
        (a.hash === '#/' && path === 'project') ||
        (a.hash === '#/about' && ['cv', 'contact'].includes(path));
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (path === 'project') {
      const p = projects.find(x => x.id === id);
      if (p) detail(p);
      // Removed or unknown ids (old links, saved bookmarks) get a calm page back to the work list.
      // 삭제되었거나 없는 id(예전 링크 등)는 목록으로 돌아가는 안내 페이지.
      else
        main.innerHTML =
          '<article class="page"><a class="back" href="#/">← Back to projects</a><h1>Project not available</h1><p>This project is not part of the portfolio right now.</p></article>';
    } else if (['about', 'cv', 'contact'].includes(path)) page(path);
    else home();
    document.title =
      (path === 'project'
        ? projects.find(p => p.id === id)?.title || 'Project not available'
        : path
          ? path[0].toUpperCase() + path.slice(1)
          : 'Portfolio') + ' | Sun Cho';
    window.scrollTo(0, 0);
    if (['cv', 'contact'].includes(path))
      document.getElementById(path + '-section')?.scrollIntoView();
  }

  /* ── Theme and events · 테마와 이벤트 ───────────────────────────────────────────────────────────── */
  function theme(t) {
    if (t === 'system') {
      delete document.documentElement.dataset.theme;
      storage.remove('oos-theme');
    } else {
      document.documentElement.dataset.theme = t;
      storage.set('oos-theme', t);
    }
    document
      .querySelectorAll('[data-theme-choice]')
      .forEach(b => b.setAttribute('aria-pressed', b.dataset.themeChoice === t));
  }
  document.querySelector('.theme').addEventListener('click', e => {
    const b = e.target.closest('[data-theme-choice]');
    if (b) theme(b.dataset.themeChoice);
  });
  main.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mode) {
      // The active mode is already on screen: keep the scene and gallery state as they are.
      // 이미 보고 있는 모드를 다시 누르면 장면을 다시 만들지 않음.
      if (b.dataset.mode === state.mode && document.body.dataset.view === state.mode) return;
      state.mode = b.dataset.mode;
      document
        .querySelectorAll('[data-mode]')
        .forEach(x => x.setAttribute('aria-pressed', x.dataset.mode === state.mode));
      window.scrollTo(0, 0);
      view();
    } else if (b.dataset.category) {
      state.category = b.dataset.category;
      list();
    } else if (b.dataset.room) {
      state.room = b.dataset.room;
      roomPanel();
    } else if (b.dataset.save) {
      const id = b.dataset.save;
      saved.has(id) ? saved.delete(id) : saved.add(id);
      storage.set('oos-saved', JSON.stringify([...saved]));
      if (document.querySelector('#results')) {
        list();
        (
          document.querySelector(`[data-save="${id}"]`) ||
          document.querySelector('[data-category="Saved"]')
        )?.focus();
      } else {
        // The label stays; the filled bookmark shows the saved state. 문구는 그대로, 채운 북마크로 저장 상태 표시.
        b.setAttribute('aria-pressed', saved.has(id));
      }
    }
  });
  main.addEventListener('input', e => {
    if (e.target.id === 'search') {
      state.query = e.target.value;
      list();
    }
  });
  main.addEventListener('change', e => {
    if (e.target.id === 'sort') {
      state.sort = e.target.value;
      list();
    }
  });
  window.addEventListener('hashchange', route);
  theme(document.documentElement.dataset.theme || 'system');

  /* ── Header height sync · 헤더 높이 동기화 ─────────────────────────────────────────────────────────
     Keeps the mode buttons under the sticky header · 모드 버튼을 고정 헤더 아래에 둠 */
  const siteHeader = document.querySelector('body > header');
  const syncHeader = () =>
    document.documentElement.style.setProperty(
      '--header-height',
      `${siteHeader.getBoundingClientRect().height}px`,
    );
  syncHeader();
  if ('ResizeObserver' in window) new ResizeObserver(syncHeader).observe(siteHeader);
  else window.addEventListener('resize', syncHeader);
  route();
})();
