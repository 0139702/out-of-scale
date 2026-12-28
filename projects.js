/* Single source of truth for both the index and the 3D house. Public data only: anything unconfirmed
   or unpublished stays out of this file (not merely hidden). Unknown fields are omitted.
   Written by Portfolio Studio (studio/, local only). Hand edits are detected and can be imported.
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
  profile: {
    name: 'Sun Cho',
    headline: 'Computer graphics & technical art',
    bio: 'I explore the intersection of graphics, character animation, and interactive experiences. My background brings together computer science and service design engineering.',
    education:
      'Sungshin Women’s University, double major in Service Design Engineering and Computer Science',
    // About sections. General wording only: no unpublished research titles, data or results.
    interests: 'Computer Graphics, Character Animation and Facial Retargeting.',
    research: 'Undergraduate research in computer graphics since December 2025.',
    // Shown in Gallery when the Research filter has no published projects yet. Interest areas only.
    // 공개된 연구 프로젝트가 없을 때 Research 필터에 보이는 문구. 관심 분야만 적는다.
    researchNote:
      "I'm interested in Computer Graphics and Deep Learning, especially Facial Retargeting and Speech-driven Animation. I study and research this field through a series of experiments. Research projects and papers will be added here once they are published. Thanks for visiting.",
    learning: [
      {
        title: 'Daily Graphics Lab',
        text: 'A growing collection of hands-on computer graphics experiments and technical notes.',
        url: 'https://github.com/0139702/daily-graphics',
      },
    ],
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
      id: 'dangun',
      priority: 10,
      projectType: 'Individual',
      contributions: [],
      title: 'Dangun OpenGL Animation',
      category: 'Graphics',
      room: 'workshop',
      featured: true,
      status: 'Coursework',
      tags: ['OpenGL', 'Animation', 'Computer Graphics'],
      art: 'graphics',
      color: '#e3c75d',
      summary:
        'A computer graphics coursework project featuring 2D and 3D animation implemented with OpenGL.',
      body: 'An individual project for a computer graphics course. I implemented 2D and 3D animation scenes with OpenGL.',
      links: [{ label: 'GitHub', url: 'https://github.com/0139702/dangun-opengl-animation' }],
    },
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
      id: 'speakat',
      priority: 30,
      projectType: 'Team',
      individualRole: 'Unity Client Developer (3D Interaction and Animation)',
      contributions: [],
      title: 'Speakat',
      subtitle: '3D Character Interaction & Animation System',
      category: 'Development',
      room: 'workshop',
      featured: true,
      status: 'Team project',
      teamSize: 'Team of 4, later 5',
      tags: [
        'Unity',
        'C#',
        '3D Interaction',
        'Character Animation',
        'Camera Control',
        'UI Design',
        'API Integration',
      ],
      art: 'map',
      color: '#a9c8c7',
      summary:
        'A Unity-based AI conversation learning game with interactive 3D scenarios and vocabulary review.',
      body: 'Speakat is a Unity-based language learning game in which users practice conversation in interactive 3D environments.',
      links: [{ label: 'GitHub', url: 'https://github.com/Speakat' }],
      content: [
        { type: 'image', src: '', alt: 'Speakat gameplay', ratio: 'wide' },
        {
          type: 'text',
          heading: 'Overview',
          text: 'Speakat is a Unity-based language learning game in which users practice conversation in interactive 3D environments. I worked as a Unity client developer, focusing on character interaction, camera transitions, animation, and user interface implementation in a four-member team that later expanded to five.',
        },
        {
          type: 'text',
          heading: 'Reusable 3D Interaction Architecture',
          text: 'I implemented the interaction flow from target selection and player movement to arrival events and camera transitions. I later refactored the café-specific interaction logic into reusable components, separating target configuration, interaction control, camera behavior, and stage-specific reactions.',
        },
        {
          type: 'text',
          heading: 'Character Movement and Camera Transitions',
          text: 'I implemented target-directed movement using vector calculations and frame-rate-independent updates. For camera transitions, I interpolated position and rotation separately using linear and spherical linear interpolation, with Smoothstep easing to create smoother transitions between exploration and conversation views.',
        },
        {
          type: 'text',
          heading: 'Character Visibility and Reactions',
          text: 'I implemented player fade-in and fade-out by interpolating material alpha and managing renderer and animator states. I also worked on non-player character (NPC) reactions using Animator triggers and procedural transform-based rotation, as well as a coffee reward animation for the café scenario.',
        },
        {
          type: 'text',
          heading: 'Client Interfaces and Integration',
          text: 'I designed and implemented the flashcard and user profile interfaces, integrated their backend application programming interfaces (APIs), and implemented the social sign-in interface.',
        },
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
      summary:
        'An Arduino-based smart refrigerator prototype designed for single-person households.',
      body: 'An Internet of Things (IoT) refrigerator for single-person households, built as an Arduino-based minimum viable product (MVP) at a 2024 startup maker camp.',
      links: [],
    },
  ],
};

/* ── Detail content · 상세 콘텐츠 ──────────────────────────────────────────────────────────────────
   A project may carry `content`: an ordered sequence of blocks. Without it the detail page falls
   back to the cover image and `body`. Block types:
   { type: 'image', src, alt, ratio, caption }   { type: 'video', src, poster, caption }
   { type: 'text', heading, text }   { type: 'markdown', md, html }   { type: 'code', language, filename, code, caption }
   Markdown is rendered to `html` by Portfolio Studio (markdown-it, raw HTML off), so the site needs no parser.
   프로젝트마다 블록 순서를 `content` 로 둘 수 있다. 없으면 커버와 body 를 쓴다. */
