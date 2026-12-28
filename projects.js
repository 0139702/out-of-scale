/* Single source of truth for both the index and the 3D house. Public data only: anything unconfirmed
   or unpublished stays out of this file (not merely hidden). Unknown fields are omitted.
   갤러리와 3D 하우스가 같이 쓰는 단일 공개 데이터. 미확인 또는 미공개 내용은 이 파일에 넣지 않는다. */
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
    education: 'Sungshin Women’s University, Service Design Engineering and Computer Science',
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
      id: 'yogijogi',
      priority: 20,
      projectType: 'Team',
      individualRole: 'Team Leader (3D Map Development and Optimization)',
      contributions: [],
      title: 'Yogijogi',
      category: 'Development',
      room: 'workshop',
      featured: true,
      year: '2026',
      status: 'Hackathon',
      teamSize: 'Team of 5',
      tags: ['Android', '3D Visualization', 'Optimization'],
      art: 'map',
      color: '#b8c8a6',
      summary:
        'A campus navigation service with an interactive 3D map and information about temporary obstacles along the route.',
      body: 'I led a five-member team and worked on implementing and optimizing the 3D campus map for Android. The service helps students navigate campus while staying informed about temporary obstacles.',
      links: [
        { label: 'GitHub', url: 'https://github.com/0139702/yogijogi' },
        { label: 'Video', url: 'https://youtu.be/oVwK5GmJ5JU?si=wO40RN2vVuvFMdHJ' },
      ],
    },
    {
      id: 'service-robot',
      priority: 110,
      projectType: 'Team',
      contributions: [],
      title: 'Service platform robot',
      category: 'Design',
      room: 'studio',
      featured: false,
      status: 'Design project',
      tags: ['Service design', 'Robot'],
      art: 'robot',
      color: '#e49a80',
      summary: 'A service design concept centered on a robot and its user experience.',
      body: 'A service platform design project centered on a robot and its user experience.',
      links: [],
    },
    {
      id: 'smart-fridge',
      priority: 120,
      projectType: 'Team',
      contributions: [],
      title: 'Smart refrigerator',
      category: 'Side projects',
      room: 'utility',
      featured: false,
      year: '2024',
      status: 'Prototype',
      tags: ['IoT', 'Arduino', 'MVP'],
      art: 'fridge',
      color: '#c9c2e0',
      summary: 'An Arduino-based smart refrigerator prototype designed for single-person households.',
      body: 'An Internet of Things (IoT) refrigerator for single-person households, built as an Arduino-based minimum viable product (MVP) at a 2024 startup maker camp.',
      links: [],
    },
  ],
};

/* ── Detail content · 상세 콘텐츠 ──────────────────────────────────────────────────────────────────
   A project may carry `content`: an ordered image / text / video sequence. Without it the detail
   page falls back to the cover image and `body`. Example:
   content: [{ type: 'image', src: 'assets/projects/<id>/cover.webp', alt: '...', ratio: 'wide' },
             { type: 'text', heading: '...', text: '...' }, { type: 'video', src: '...' }]
   프로젝트마다 이미지 · 문단 · 영상 순서를 `content` 로 둘 수 있다. 없으면 커버와 body 를 쓴다. */
