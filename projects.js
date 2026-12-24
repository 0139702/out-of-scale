/* Single source of truth for both the index and the 3D house. Draft content, to be confirmed by Sun.
   갤러리와 3D 하우스가 같이 쓰는 단일 데이터. 초안이며 Sun 확인 필요. */
window.PORTFOLIO = {
  /* ── Settings · 설정 ────────────────────────────────────────────────────────────────────────── */
  settings: {
    interactiveReady: false, // Set true when the 3D experience is ready.
    handStyle: 'paper', // 'paper' = flat cut-out photo card of the giant hand (WebGL only); '3d' = procedural hand. The CPU fallback always uses '3d'.
    // Hand photos per pose. anchor = the touching point in the image (fingertip, pinch point or palm pad), 0–1 from the top-left. size = card height in scene units.
    // Missing poses use generated placeholders. Example: point: { src: 'assets/hand/point.webp', anchor: [0.31, 0.74], size: 2.6 }
    handImages: null,
  },

  /* ── Profile · 프로필 ────────────────────────────────────────────────────────────────────────── */
  // Editable display priority: lower numbers appear first. The initial order is provisional.
  profile: {
    name: 'Sun Cho',
    headline: 'Computer graphics & technical art',
    bio: 'I explore the intersection of graphics, character animation, and interactive experiences. My background brings together computer science and service design engineering.',
    education: 'Sungshin Women’s University · Service Design Engineering / Computer Science',
    github: 'https://github.com/0139702',
    email: '',
    resume: '',
  },

  /* ── Rooms · 방 ──────────────────────────────────────────────────────────────────────────────
     Category rooms for the Interactive view · 인터랙티브의 카테고리 방 */
  rooms: [
    { id: 'living', name: 'Living room', subtitle: 'Selected works', code: '01', color: '#ddd9cb' },
    {
      id: 'workshop',
      name: 'Workshop',
      subtitle: 'Development & experiments',
      code: '02',
      color: '#a9c8c7',
    },
    { id: 'studio', name: 'Studio', subtitle: 'Design & art', code: '03', color: '#df826f' },
    {
      id: 'utility',
      name: 'Utility room',
      subtitle: 'Curiosities & prototypes',
      code: '04',
      color: '#e3c75d',
    },
    { id: 'archive', name: 'Archive', subtitle: 'All projects', code: '05', color: '#b6bf9b' },
  ],

  /* ── Projects · 프로젝트 ────────────────────────────────────────────────────────────────────────
     Keep ids stable: they are the hash routes · id 는 해시 경로라 바꾸지 않음 */
  projects: [
    {
      id: 'facial-animation',
      priority: 10,
      projectType: 'Research',
      individualRole: 'Research / implementation (scope to confirm)',
      contributions: [],
      title: 'Speech-driven facial animation',
      category: 'Research',
      room: 'workshop',
      featured: true,
      year: '2026',
      status: 'Research',
      tags: ['3D animation', 'Deep learning', 'Python'],
      art: 'face',
      color: '#a8c3bd',
      summary: 'Exploring speech-conditioned 3D facial motion and expression.',
      role: 'Research / implementation — scope to confirm',
      body: 'Experiments with speech-driven facial animation and model reproduction. The final research question, results and personal contribution will be documented here after review.',
      links: [],
    },
    {
      id: 'daily-graphics',
      priority: 20,
      projectType: 'Individual',
      individualRole: 'Graphics programming',
      contributions: [],
      title: 'Daily Graphics Lab',
      category: 'Graphics',
      room: 'workshop',
      featured: true,
      year: '2026',
      status: 'Ongoing',
      tags: ['Rendering', 'Graphics', 'C++'],
      art: 'graphics',
      color: '#e3c75d',
      summary: 'A growing collection of hands-on computer graphics experiments.',
      role: 'Personal project',
      body: 'A practice space for graphics programming, rendering experiments and technical notes. Individual experiments will be linked as they are ready.',
      links: [{ label: 'GitHub profile', url: 'https://github.com/0139702' }],
    },
    {
      id: 'yogijogi',
      priority: 40,
      projectType: 'Team',
      individualRole: 'Service planning (scope to confirm)',
      contributions: [],
      title: 'Yogijogi',
      category: 'Development',
      room: 'workshop',
      featured: false,
      year: '2026',
      status: 'Hackathon',
      tags: ['Web', 'Navigation', 'Service design'],
      art: 'map',
      color: '#b8c8a6',
      summary: 'A campus navigation concept that accounts for temporary obstacles along a route.',
      role: 'Team project — contribution to confirm',
      body: 'A campus navigation service developed for a hackathon. The project page will include the problem, prototype, team roles and outcome.',
      links: [],
    },
    {
      id: 'service-robot',
      priority: 50,
      projectType: 'Team',
      individualRole: 'Role to be confirmed',
      contributions: [],
      title: 'Service platform robot',
      category: 'Design',
      room: 'studio',
      featured: false,
      year: '2026',
      status: 'Design project',
      tags: ['Service design', 'Prototyping', 'UX'],
      art: 'robot',
      color: '#e49a80',
      summary: 'A service design concept centered on a robot and its user experience.',
      role: 'Team project — contribution to confirm',
      body: 'A service platform design project. Add the actual robot design, interaction flow, research and individual contribution before publication.',
      links: [],
    },
    {
      id: 'smart-fridge',
      priority: 60,
      projectType: 'Team',
      individualRole: 'Role to be confirmed',
      contributions: [],
      title: 'Smart refrigerator',
      category: 'Side projects',
      room: 'utility',
      featured: false,
      year: '2024',
      status: 'Prototype',
      tags: ['IoT', 'Arduino', 'Prototyping'],
      art: 'fridge',
      color: '#c9c2e0',
      summary: 'An IoT service prototype for single-person households.',
      role: 'Team project — contribution to confirm',
      body: 'A concept and prototype exploring everyday food management for single-person households. Add project images, hardware details and individual contribution.',
      links: [],
    },
    {
      id: 'out-of-scale',
      priority: 30,
      projectType: 'Individual',
      individualRole: 'Web portfolio design & development (in progress)',
      contributions: [],
      title: 'OUT OF SCALE',
      category: 'Graphics',
      room: 'workshop',
      featured: true,
      year: '2026',
      status: 'In development',
      tags: ['Web', 'Interactive design', 'WebGL'],
      art: 'house',
      color: '#e0d9c8',
      summary: 'An evolving portfolio with an interactive miniature house.',
      role: 'Personal project',
      body: 'Phase one builds an accessible project index and shared project data. The first real-time 3D blockout introduces room navigation and clickable props. Later phases will add custom assets, a giant hand, and more graphics demonstrations.',
      links: [],
    },
  ],
};

/* ── Example detail content · 상세 콘텐츠 예시 ─────────────────────────────────────────────────────── */
// Example: each project can have an independent image / text / video sequence.
// Replace empty src with a real project asset. Draft copy is not final.
const example = window.PORTFOLIO.projects.find(p => p.id === 'facial-animation');
example.content = [
  { type: 'image', src: '', alt: 'Project cover', ratio: 'wide' },
  { type: 'text', text: example.body },
  { type: 'image', src: '', alt: 'Project process' },
  {
    type: 'text',
    text: 'Add an optional explanation of the process, individual contribution or technical decisions here.',
  },
  { type: 'image', src: '', alt: 'Project results' },
];
