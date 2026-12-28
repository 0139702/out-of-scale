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
    bio: 'I explore the intersection of graphics, character animation, and interactive experiences.\nMy background brings together computer science and service design engineering.',
    education: [
      {
        text: 'Sungshin Women’s University, double major in Service Design Engineering and Computer Science',
        period: '2023.03 - 2027.02',
      },
      {
        text: 'Sungshin Women’s University Graduate School, Master’s program in Computer Science (combined bachelor’s and master’s track)',
        period: '2027.03 -',
      },
    ],
    // About sections. General wording only: no unpublished research titles, data or results.
    interests:
      'Computer Graphics, Character Animation, Facial Retargeting and Human-Computer Interaction (HCI).',
    research: 'Undergraduate research in computer graphics since December 2025.',
    // Shown in Gallery when the Research filter has no published projects yet. Interest areas only.
    // 공개된 연구 프로젝트가 없을 때 Research 필터에 보이는 문구. 관심 분야만 적는다.
    researchNote:
      "I'm interested in Computer Graphics and Deep Learning, especially Facial Retargeting and Speech-driven Animation. I study and research this field through a series of experiments. Research projects and papers will be added here once they are published. Thanks for visiting.",
    skills: [
      { title: 'Graphics', items: 'C++, OpenGL, WebGL, FreeGLUT, Three.js' },
      { title: 'Game engine', items: 'Unity, C#' },
      { title: 'Web', items: 'HTML, CSS, JavaScript, Node.js, Express, SQLite' },
      { title: 'AI APIs', items: 'Gemini API, OpenAI API' },
      {
        title: 'Design and motion',
        items: 'Figma, Photoshop, InDesign, Premiere Pro, After Effects, Lottie',
      },
      { title: 'Mobile', items: 'Flutter, Dart' },
      { title: 'Hardware prototyping', items: 'Arduino' },
      { title: 'Currently learning', items: 'Direct3D 11, HLSL' },
    ],
    publications: [
      {
        citation:
          'Seo, S., Cho, S., & Lee, Y. (2026, November). Social context visualization interface and Japanese business honorifics [Paper presentation]. KSDS International Conference, 558–563.',
        url: 'https://www.dbpia.co.kr/journal/articleDetail?nodeId=NODE13065241',
        project: 'sdr-quatros',
      },
    ],
    awards: [
      {
        title: 'Encouragement Award',
        event: 'KSDS International Conference',
        year: '2026',
        url: 'https://design-science.or.kr/board/notice/article/289315',
        project: 'sdr-quatros',
      },
    ],
    github: 'https://github.com/0139702',
    linkedin: 'https://www.linkedin.com/in/suncho-cg/',
    email: 'hippasussy@gmail.com',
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
      priority: 50,
      projectType: 'Individual',
      contributions: [],
      title: 'Dangun OpenGL Animation',
      category: 'Graphics',
      room: 'workshop',
      featured: true,
      year: '2025',
      status: 'Coursework',
      tags: ['Computer Graphics', 'Character Animation', 'Lighting'],
      tech: ['C++', 'OpenGL', 'FreeGLUT'],
      art: 'graphics',
      color: '#e3c75d',
      summary:
        'An interactive 3D animation for a computer graphics course, built with OpenGL and controlled from the keyboard.',
      body: 'An individual project for a computer graphics course. I built a 3D scene in C++ with the fixed-function OpenGL pipeline and FreeGLUT, with keyboard controls for the camera, lights and materials.',
      links: [{ label: 'GitHub', url: 'https://github.com/0139702/dangun-opengl-animation' }],
      content: [
        {
          type: 'image',
          src: '',
          alt: 'Dangun scene with two characters in front of a landscape painting',
          ratio: 'wide',
        },
        {
          type: 'text',
          heading: 'Overview',
          text: 'An individual project for a computer graphics course. The scene places two characters and the letters of Gojoseon in front of **Inwangjesaekdo**, a landscape painting by Jeong Seon. I wrote it in **C++ with the fixed-function OpenGL pipeline** and FreeGLUT.',
        },
        {
          type: 'text',
          heading: 'Hierarchical Character Modeling',
          text: 'Each character is built from cubes, spheres, cones and tori. **Matrix push and pop** keep every body part in its own local space, so rotating a shoulder also moves the elbow and the hand below it.',
        },
        {
          type: 'text',
          heading: 'Walk Cycle',
          text: '**Sine waves** drive the shoulders, elbows, hips and knees. The left and right sides move in **opposite phase**, which gives a simple walking motion.',
        },
        {
          type: 'code',
          language: 'cpp',
          filename: 'source2.cpp',
          code: 'void walk_cycle() {\n\tshoulderL = 20 * sin(walk_angle); // 0, +20, 0, -20 over one cycle\n\tshoulderR = -20 * sin(walk_angle);\n\telbowL = 10 * sin(walk_angle);\n\telbowR = -10 * sin(walk_angle);\n\n\thipL = -15 * sin(walk_angle);\n\thipR = 15 * sin(walk_angle);\n\tkneeL = -15 * sin(walk_angle);\n\tkneeR = 15 * sin(walk_angle);\n}',
          html: '<span class="hljs-function"><span class="hljs-type">void</span> <span class="hljs-title">walk_cycle</span><span class="hljs-params">()</span> </span>{\n\tshoulderL = <span class="hljs-number">20</span> * <span class="hljs-built_in">sin</span>(walk_angle); <span class="hljs-comment">// 0, +20, 0, -20 over one cycle</span>\n\tshoulderR = <span class="hljs-number">-20</span> * <span class="hljs-built_in">sin</span>(walk_angle);\n\telbowL = <span class="hljs-number">10</span> * <span class="hljs-built_in">sin</span>(walk_angle);\n\telbowR = <span class="hljs-number">-10</span> * <span class="hljs-built_in">sin</span>(walk_angle);\n\n\thipL = <span class="hljs-number">-15</span> * <span class="hljs-built_in">sin</span>(walk_angle);\n\thipR = <span class="hljs-number">15</span> * <span class="hljs-built_in">sin</span>(walk_angle);\n\tkneeL = <span class="hljs-number">-15</span> * <span class="hljs-built_in">sin</span>(walk_angle);\n\tkneeR = <span class="hljs-number">15</span> * <span class="hljs-built_in">sin</span>(walk_angle);\n}',
          caption: 'Joint angles of the walk cycle.',
        },
        {
          type: 'text',
          heading: 'Camera and Projection',
          text: 'Keyboard controls move the eye position, the look-at point and the up vector. One key switches between **perspective and orthographic projection**. A **scripted camera animation** first moves toward the scene and then orbits around it.',
        },
        {
          type: 'text',
          heading: 'Lighting and Materials',
          text: 'The scene switches between **point, directional and spot lights**. The **ambient, diffuse and specular terms** of both the light and the material can be raised or lowered from the keyboard, together with shininess and emission. A light animation moves a spotlight across the characters and then sweeps a directional light over the scene.',
        },
        {
          type: 'text',
          heading: 'Texture',
          text: 'The painting behind the scene is read from a BMP file and mapped onto a quad as an **OpenGL texture**.',
        },
        { type: 'video', src: '', caption: 'Camera, light and material animation' },
      ],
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
      tags: ['Campus Navigation', '3D Map', 'Optimization'],
      tech: ['Flutter', 'Dart', 'Three.js', 'WebGL', 'Fusion 360'],
      art: 'map',
      color: '#b8c8a6',
      image: 'assets/projects/yogijogi/cover.webp',
      imageAlt: 'Yogijogi title slide over an AI-generated campus illustration',
      summary:
        'A campus navigation service with an interactive 3D map and information about temporary obstacles along the route.',
      body: 'A campus guide service made at a hackathon. I led a five-member team and built the 3D campus map for the mobile app.',
      links: [
        { label: 'GitHub', url: 'https://github.com/0139702/yogijogi' },
        { label: 'Video', url: 'https://youtu.be/oVwK5GmJ5JU?si=wO40RN2vVuvFMdHJ' },
        { label: 'Presentation', url: 'https://www.figma.com/deck/pbrujN4VqB34aqU5SnKosJ' },
      ],
      content: [
        {
          type: 'image',
          src: 'assets/projects/yogijogi/title-slide.webp',
          alt: 'Yogijogi title slide',
          ratio: 'wide',
          caption:
            'Title slide of the hackathon presentation. The campus background was generated with AI.',
        },
        {
          type: 'text',
          heading: 'Overview',
          text: 'Yogijogi is a campus guide service made at a hackathon at Sungshin Women’s University. Students search for a destination and compare routes such as **the shortest path, an elevator-first path and a step-free path**. Reports of problems on campus appear on the map with their location. I **led a team of five** and built the **3D campus map** for the mobile app.',
        },
        { type: 'image', src: '', alt: '3D campus map in the app', ratio: 'wide' },
        {
          type: 'text',
          heading: '3D Campus Map',
          text: 'The map is a **Three.js scene running in a WebView** inside the Flutter app. It shows a low-poly campus model and the university mascot through an orthographic camera with orbit controls. Tapping a building **picks it with a raycast**. The camera then flies to it with an eased motion and the app opens the place information.\n\nThe low-poly campus buildings were generated with AI. I **modeled the dragon mascot**, the official character of the university, in Fusion 360.',
        },
        {
          type: 'diagram',
          source:
            'flowchart LR\n  F["Flutter app"] -->|"compressed models in chunks"| W["WebView with the Three.js viewer"]\n  F -->|"route, filter and view"| W\n  W -->|"selected place and timing logs"| F',
          alt: 'The Flutter app sends compressed models and view settings to the Three.js viewer in a WebView, which sends back the selected place and timing logs',
          html: '<svg aria-label="The Flutter app sends compressed models and view settings to the Three.js viewer in a WebView, which sends back the selected place and timing logs" xmlns="http://www.w3.org/2000/svg" id="dg-d944b3ee9eeb38dd-w" class="mermaid mermaid-flowchart" viewBox="0 0 645 172" width="100%" role="img" aria-roledescription="flowchart" data-mermaid-version="13.0.0" style="max-width:645px;--_ff:var(--mermaid-fontFamily,Arimo, Arial, &quot;Liberation Sans&quot;, Helvetica, sans-serif);--_fs:var(--mermaid-fontSize,16px);--_mb:var(--mermaid-mainBkg,#eeeeee);--_nb:var(--mermaid-nodeBorder,#999999);--_nt:var(--mermaid-nodeTextColor,color(from color(from var(--_mb) srgb-linear clamp(0,((0.2126*r + 0.7152*g + 0.0722*b) - 0.175)*1e9,1) 0 0 / 1) srgb calc(1 + -1*r) calc(1 + -1*r) calc(1 + -1*r)));--_sw:var(--mermaid-strokeWidth,1px);--_l:var(--mermaid-lineColor,#666666);--_ah:var(--mermaid-arrowheadColor,var(--_l));--_feb:var(--mermaid-flowchartEdgeLabelBackground,var(--_el));--_el:var(--mermaid-edgeLabelBackground,var(--_bg));--_bg:var(--mermaid-background,#ffffff);--_fel:var(--mermaid-flowchartEdgeLabelColor,color(from color(from var(--_feb) srgb-linear clamp(0,((0.2126*r + 0.7152*g + 0.0722*b) - 0.175)*1e9,1) 0 0 / 1) srgb calc(1 + -1*r) calc(1 + -1*r) calc(1 + -1*r)))" font-family="var(--_ff)" font-size="var(--_fs)"><g class="edgePaths" fill="none" stroke="var(--_l)" stroke-width="var(--_sw)" stroke-linecap="round"><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_F_W_0" data-ast="e:F&gt;W"><path d="M188,73.8L201,73.8A5,5 0 0,0 206,68.8L206,35.4A5,5 0 0,1 211,30.4L433.53,30.4A5,5 0 0,1 438.53,35.4L438.53,65A5,5 0 0,0 443.53,70L449.53,70" fill="none"/><path class="marker" d="M456.53,70L448.53,74L448.53,66Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_F_W_2" data-ast="e:F&gt;W#2"><path d="M188,86L449.53,86" fill="none"/><path class="marker" d="M456.53,86L448.53,90L448.53,82Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_W_F_0" data-ast="e:W&gt;F"><path d="M456.53,102L443.53,102A5,5 0 0,0 438.53,107L438.53,136.6A5,5 0 0,1 433.53,141.6L211,141.6A5,5 0 0,1 206,136.6L206,103.2A5,5 0 0,0 201,98.2L195,98.2" fill="none"/><path class="marker" d="M188,98.2L196,94.2L196,102.2Z" fill="var(--_ah)" stroke="none"/></g></g><g class="edgeLabels"><g class="edgeLabel" data-id="L_F_W_0"><rect x="234.24" y="8" width="176.05" height="44.8" rx="6" fill="var(--_feb)" stroke="var(--_l)" stroke-width="1"/><text fill="var(--_fel)" text-anchor="middle" xml:space="preserve"><tspan x="322.26" y="26.48">compressed models in</tspan><tspan x="322.26" y="44.88">chunks</tspan></text></g><g class="edgeLabel" data-id="L_F_W_2"><rect x="242.68" y="72.8" width="159.17" height="26.4" rx="6" fill="var(--_feb)" stroke="var(--_l)" stroke-width="1"/><text fill="var(--_fel)" x="322.26" y="91.28" text-anchor="middle">route, filter and view</text></g><g class="edgeLabel" data-id="L_W_F_0"><rect x="224" y="119.2" width="196.53" height="44.8" rx="6" fill="var(--_feb)" stroke="var(--_l)" stroke-width="1"/><text fill="var(--_fel)" text-anchor="middle" xml:space="preserve"><tspan x="322.26" y="137.68">selected place and timing</tspan><tspan x="322.26" y="156.08">logs</tspan></text></g></g><g class="nodes" fill="var(--_nt)"><g class="node default" data-id="F" data-ast="n:F" transform="translate(98,86)"><rect x="-90" y="-24.2" width="180" height="48.4" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text x="0" y="5.28" text-anchor="middle">Flutter app</text></g><g class="node default" data-id="W" data-ast="n:W" transform="translate(546.53,86)"><rect x="-90" y="-42.6" width="180" height="85.2" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-13.12">WebView with</tspan><tspan x="0" y="5.28">the Three.js</tspan><tspan x="0" y="23.68">viewer</tspan></text></g></g></svg>',
          caption: 'How the app and the 3D viewer talk to each other.',
        },
        {
          type: 'text',
          heading: 'Indoor Route View',
          text: 'For the Prime building, the map switches to a **simple floor plan**. The route is drawn as segments on the floor and the mascot moves along it one step at a time.',
        },
        {
          type: 'text',
          heading: 'Performance on Mobile',
          text: 'The campus model arrives as many small meshes. I **merged them by material**, so the scene draws one mesh per material instead of one per object. The models are packed as compressed archives and unpacked inside the WebView. The renderer **draws a new frame only when something changes** and stops while the map is hidden. Debug builds report the time to the first frame, the draw call and triangle counts, the picking time and the 95th percentile frame time during gestures.',
        },
        {
          type: 'code',
          language: 'javascript',
          filename: 'scene.js',
          code: "function batchCampus(source) {\n  // This OBJ has no texture maps and stores its faces as non-indexed triangles.\n  const batches = new Map();\n  for (const { geometry, material } of source.children) {\n    const positions = geometry.getAttribute('position').array;\n    const normals = geometry.getAttribute('normal').array;\n    const groups = Array.isArray(material)\n      ? geometry.groups\n      : [{ start: 0, count: positions.length / 3 }];\n    for (const { start, count, materialIndex } of groups) {\n      const surface = Array.isArray(material) ? material[materialIndex] : material;\n      if (!batches.has(surface)) batches.set(surface, { chunks: [], length: 0 });\n      const batch = batches.get(surface);\n      batch.chunks.push({\n        positions: positions.subarray(start * 3, (start + count) * 3),\n        normals: normals.subarray(start * 3, (start + count) * 3),\n      });\n      batch.length += count * 3;\n    }\n  }\n  // ...then one BufferGeometry and one Mesh per material.\n}",
          html: '<span class="hljs-keyword">function</span> <span class="hljs-title function_">batchCampus</span>(<span class="hljs-params">source</span>) {\n  <span class="hljs-comment">// This OBJ has no texture maps and stores its faces as non-indexed triangles.</span>\n  <span class="hljs-keyword">const</span> batches = <span class="hljs-keyword">new</span> <span class="hljs-title class_">Map</span>();\n  <span class="hljs-keyword">for</span> (<span class="hljs-keyword">const</span> { geometry, material } <span class="hljs-keyword">of</span> source.<span class="hljs-property">children</span>) {\n    <span class="hljs-keyword">const</span> positions = geometry.<span class="hljs-title function_">getAttribute</span>(<span class="hljs-string">&#x27;position&#x27;</span>).<span class="hljs-property">array</span>;\n    <span class="hljs-keyword">const</span> normals = geometry.<span class="hljs-title function_">getAttribute</span>(<span class="hljs-string">&#x27;normal&#x27;</span>).<span class="hljs-property">array</span>;\n    <span class="hljs-keyword">const</span> groups = <span class="hljs-title class_">Array</span>.<span class="hljs-title function_">isArray</span>(material)\n      ? geometry.<span class="hljs-property">groups</span>\n      : [{ <span class="hljs-attr">start</span>: <span class="hljs-number">0</span>, <span class="hljs-attr">count</span>: positions.<span class="hljs-property">length</span> / <span class="hljs-number">3</span> }];\n    <span class="hljs-keyword">for</span> (<span class="hljs-keyword">const</span> { start, count, materialIndex } <span class="hljs-keyword">of</span> groups) {\n      <span class="hljs-keyword">const</span> surface = <span class="hljs-title class_">Array</span>.<span class="hljs-title function_">isArray</span>(material) ? material[materialIndex] : material;\n      <span class="hljs-keyword">if</span> (!batches.<span class="hljs-title function_">has</span>(surface)) batches.<span class="hljs-title function_">set</span>(surface, { <span class="hljs-attr">chunks</span>: [], <span class="hljs-attr">length</span>: <span class="hljs-number">0</span> });\n      <span class="hljs-keyword">const</span> batch = batches.<span class="hljs-title function_">get</span>(surface);\n      batch.<span class="hljs-property">chunks</span>.<span class="hljs-title function_">push</span>({\n        <span class="hljs-attr">positions</span>: positions.<span class="hljs-title function_">subarray</span>(start * <span class="hljs-number">3</span>, (start + count) * <span class="hljs-number">3</span>),\n        <span class="hljs-attr">normals</span>: normals.<span class="hljs-title function_">subarray</span>(start * <span class="hljs-number">3</span>, (start + count) * <span class="hljs-number">3</span>),\n      });\n      batch.<span class="hljs-property">length</span> += count * <span class="hljs-number">3</span>;\n    }\n  }\n  <span class="hljs-comment">// ...then one BufferGeometry and one Mesh per material.</span>\n}',
          caption:
            'Grouping the campus triangles by material before building one mesh per material.',
        },
        { type: 'image', src: '', alt: 'Indoor route view of the Prime building', ratio: 'wide' },
      ],
    },
    {
      id: 'speakat',
      priority: 10,
      projectType: 'Team',
      individualRole: 'Unity Client Developer (3D Interaction and Animation)',
      contributions: [],
      title: 'Speakat',
      subtitle: '3D Character Interaction & Animation System',
      category: 'Development',
      room: 'workshop',
      featured: true,
      year: '2026',
      status: 'Capstone design',
      teamSize: 'Team of 4, later 5',
      tags: [
        '3D Interaction',
        'Character Animation',
        'Camera Control',
        'UI Design',
        'API Integration',
      ],
      tech: ['Unity', 'C#'],
      art: 'map',
      color: '#a9c8c7',
      image: 'assets/projects/speakat/cover.webp',
      imageAlt: 'Speakat title slide with app screens',
      summary:
        'A Unity-based AI conversation learning game with interactive 3D scenarios and vocabulary review.',
      body: 'Speakat is a Unity-based language learning game in which users practice conversation in interactive 3D environments.',
      links: [
        { label: 'GitHub', url: 'https://github.com/Speakat' },
        { label: 'Presentation', url: 'https://www.figma.com/deck/VZEhU6bvVNJ6EQQMY1VXLI' },
        { label: 'Video', url: 'https://www.youtube.com/watch?v=Qfgcyt4CbMQ' },
      ],
      content: [
        {
          type: 'image',
          src: 'assets/projects/speakat/title-slide.webp',
          alt: 'Speakat title slide with the vocabulary, profile and stage screens',
          ratio: 'wide',
          caption: 'Final presentation for the capstone design course, spring 2026.',
        },
        {
          type: 'text',
          heading: 'Overview',
          text: 'Speakat is an AI-based language learning game. Users practice conversation with characters in interactive 3D scenes, and the characters react to the **nuance, word choice and contextual fit** of what users say. I worked as a **Unity client developer** on character interaction, camera transitions, animation and the user interface. The team started with four members for the capstone design course and later grew to five.',
        },
        { type: 'image', src: '', alt: 'Café stage gameplay', ratio: 'wide' },
        {
          type: 'text',
          heading: 'Reusable 3D Interaction Architecture',
          text: 'I implemented the **interaction flow** from target selection and player movement to arrival events and camera transitions. I later refactored the café-specific interaction logic into **reusable components** that separate target configuration, interaction control, camera behavior and stage-specific reactions. The refactor was merged together with an **overview document and a setup guide** for new stages.',
        },
        {
          type: 'diagram',
          source:
            'flowchart TD\n  A["Tap an NPC or object"] --> B["`StageInteractionController` finds the `InteractionTarget`<br>with a raycast"]\n  B --> C["On Interaction<br>Started"]\n  C --> D["`PlayerClickMover` walks to the<br>Interaction Point"]\n  D --> E["Camera moves to the Camera Point<br>when one is set"]\n  D --> F["On Player Arrived:<br>player fade,<br>conversation and reactions"]',
          alt: 'Interaction flow from a tap on an NPC to the arrival events',
          html: '<div class="tech-wide"><svg aria-label="Interaction flow from a tap on an NPC to the arrival events" xmlns="http://www.w3.org/2000/svg" id="dg-e8430c4e9f062449-w" class="mermaid mermaid-flowchart" viewBox="0 0 633 550" width="100%" role="img" aria-roledescription="flowchart" data-mermaid-version="13.0.0" style="max-width:633px;--_ff:var(--mermaid-fontFamily,Arimo, Arial, &quot;Liberation Sans&quot;, Helvetica, sans-serif);--_fs:var(--mermaid-fontSize,16px);--_mb:var(--mermaid-mainBkg,#eeeeee);--_nb:var(--mermaid-nodeBorder,#999999);--_nt:var(--mermaid-nodeTextColor,color(from color(from var(--_mb) srgb-linear clamp(0,((0.2126*r + 0.7152*g + 0.0722*b) - 0.175)*1e9,1) 0 0 / 1) srgb calc(1 + -1*r) calc(1 + -1*r) calc(1 + -1*r)));--_sw:var(--mermaid-strokeWidth,1px);--_l:var(--mermaid-lineColor,#666666);--_ah:var(--mermaid-arrowheadColor,var(--_l))" font-family="var(--_ff)" font-size="var(--_fs)"><g class="edgePaths" fill="none" stroke="var(--_l)" stroke-width="var(--_sw)" stroke-linecap="round"><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_A_B_0" data-ast="e:A&gt;B"><path d="M332.2,56.4L332.2,99.4" fill="none"/><path class="marker" d="M332.2,106.4L328.2,98.4L336.2,98.4Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_B_C_0" data-ast="e:B&gt;C"><path d="M332.2,173.2L332.2,216.2" fill="none"/><path class="marker" d="M332.2,223.2L328.2,215.2L336.2,215.2Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_C_D_0" data-ast="e:C&gt;D"><path d="M332.2,290L332.2,333" fill="none"/><path class="marker" d="M332.2,340L328.2,332L336.2,332Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_D_E_0" data-ast="e:D&gt;E"><path d="M242.18,406.8L242.18,426.8A5,5 0 0,1 237.18,431.8L170.6,431.8A5,5 0 0,0 165.6,436.8L165.6,449.8" fill="none"/><path class="marker" d="M165.6,456.8L161.6,448.8L169.6,448.8Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_D_F_0" data-ast="e:D&gt;F"><path d="M422.22,406.8L422.22,426.8A5,5 0 0,0 427.22,431.8L493.8,431.8A5,5 0 0,1 498.8,436.8L498.8,449.8" fill="none"/><path class="marker" d="M498.8,456.8L494.8,448.8L502.8,448.8Z" fill="var(--_ah)" stroke="none"/></g></g><g class="edgeLabels"/><g class="nodes" fill="var(--_nt)"><g class="node default" data-id="A" data-ast="n:A" transform="translate(332.2,32.2)"><rect x="-106.92" y="-24.2" width="213.84" height="48.4" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text x="0" y="5.28" text-anchor="middle">Tap an NPC or object</text></g><g class="node default" data-id="B" data-ast="n:B" transform="translate(332.2,139.8)"><rect x="-228.74" y="-33.4" width="457.49" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92"><tspan class="dg-code">StageInteractionController</tspan> finds the <tspan class="dg-code">InteractionTarget</tspan></tspan><tspan x="0" y="14.48">with a raycast</tspan></text></g><g class="node default" data-id="C" data-ast="n:C" transform="translate(332.2,256.6)"><rect x="-90" y="-33.4" width="180" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">On Interaction</tspan><tspan x="0" y="14.48">Started</tspan></text></g><g class="node default" data-id="D" data-ast="n:D" transform="translate(332.2,373.4)"><rect x="-142.02" y="-33.4" width="284.03" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92"><tspan class="dg-code">PlayerClickMover</tspan> walks to the</tspan><tspan x="0" y="14.48">Interaction Point</tspan></text></g><g class="node default" data-id="E" data-ast="n:E" transform="translate(165.6,490.2)"><rect x="-157.6" y="-33.4" width="315.2" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">Camera moves to the Camera Point</tspan><tspan x="0" y="14.48">when one is set</tspan></text></g><g class="node default" data-id="F" data-ast="n:F" transform="translate(498.8,499.4)"><rect x="-125.6" y="-42.6" width="251.2" height="85.2" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-13.12">On Player Arrived:</tspan><tspan x="0" y="5.28">player fade,</tspan><tspan x="0" y="23.68">conversation and reactions</tspan></text></g></g></svg></div><div class="tech-narrow"><svg aria-label="Interaction flow from a tap on an NPC to the arrival events" xmlns="http://www.w3.org/2000/svg" id="dg-e8430c4e9f062449-n" class="mermaid mermaid-flowchart" viewBox="0 0 401 611" width="100%" role="img" aria-roledescription="flowchart" data-mermaid-version="13.0.0" style="max-width:401px;--_ff:var(--mermaid-fontFamily,Arimo, Arial, &quot;Liberation Sans&quot;, Helvetica, sans-serif);--_fs:var(--mermaid-fontSize,16px);--_mb:var(--mermaid-mainBkg,#eeeeee);--_nb:var(--mermaid-nodeBorder,#999999);--_nt:var(--mermaid-nodeTextColor,color(from color(from var(--_mb) srgb-linear clamp(0,((0.2126*r + 0.7152*g + 0.0722*b) - 0.175)*1e9,1) 0 0 / 1) srgb calc(1 + -1*r) calc(1 + -1*r) calc(1 + -1*r)));--_sw:var(--mermaid-strokeWidth,1px);--_l:var(--mermaid-lineColor,#666666);--_ah:var(--mermaid-arrowheadColor,var(--_l))" font-family="var(--_ff)" font-size="var(--_fs)"><g class="edgePaths" fill="none" stroke="var(--_l)" stroke-width="var(--_sw)" stroke-linecap="round"><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_A_B_0" data-ast="e:A&gt;B"><path d="M200.5,74.8L200.5,105.3" fill="none"/><path class="marker" d="M200.5,112.3L196.5,104.3L204.5,104.3Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_B_C_0" data-ast="e:B&gt;C"><path d="M200.5,215.9L200.5,246.4" fill="none"/><path class="marker" d="M200.5,253.4L196.5,245.4L204.5,245.4Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_C_D_0" data-ast="e:C&gt;D"><path d="M200.5,320.2L200.5,350.7" fill="none"/><path class="marker" d="M200.5,357.7L196.5,349.7L204.5,349.7Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_D_E_0" data-ast="e:D&gt;E"><path d="M154.95,442.9L154.95,456.65A5,5 0 0,1 149.95,461.65L103,461.65A5,5 0 0,0 98,466.65L98,473.4" fill="none"/><path class="marker" d="M98,480.4L94,472.4L102,472.4Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_D_F_0" data-ast="e:D&gt;F"><path d="M246.05,442.9L246.05,456.65A5,5 0 0,0 251.05,461.65L298,461.65A5,5 0 0,1 303,466.65L303,473.4" fill="none"/><path class="marker" d="M303,480.4L299,472.4L307,472.4Z" fill="var(--_ah)" stroke="none"/></g></g><g class="edgeLabels"/><g class="nodes" fill="var(--_nt)"><g class="node default" data-id="A" data-ast="n:A" transform="translate(200.5,41.4)"><rect x="-90" y="-33.4" width="180" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">Tap an NPC or</tspan><tspan x="0" y="14.48">object</tspan></text></g><g class="node default" data-id="B" data-ast="n:B" transform="translate(200.5,164.1)"><rect x="-128.26" y="-51.8" width="256.51" height="103.6" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-22.32"><tspan class="dg-code">StageInteractionController</tspan></tspan><tspan x="0" y="-3.92">finds the</tspan><tspan x="0" y="14.48"><tspan class="dg-code">InteractionTarget</tspan></tspan><tspan x="0" y="32.88">with a raycast</tspan></text></g><g class="node default" data-id="C" data-ast="n:C" transform="translate(200.5,286.8)"><rect x="-90" y="-33.4" width="180" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">On Interaction</tspan><tspan x="0" y="14.48">Started</tspan></text></g><g class="node default" data-id="D" data-ast="n:D" transform="translate(200.5,400.3)"><rect x="-97.55" y="-42.6" width="195.1" height="85.2" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-13.12"><tspan class="dg-code">PlayerClickMover</tspan></tspan><tspan x="0" y="5.28">walks to the</tspan><tspan x="0" y="23.68">Interaction Point</tspan></text></g><g class="node default" data-id="E" data-ast="n:E" transform="translate(98,532.2)"><rect x="-90" y="-51.8" width="180" height="103.6" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-22.32">Camera moves</tspan><tspan x="0" y="-3.92">to the Camera</tspan><tspan x="0" y="14.48">Point</tspan><tspan x="0" y="32.88">when one is set</tspan></text></g><g class="node default" data-id="F" data-ast="n:F" transform="translate(303,541.4)"><rect x="-90" y="-61" width="180" height="122" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-31.52">On Player</tspan><tspan x="0" y="-13.12">Arrived:</tspan><tspan x="0" y="5.28">player fade,</tspan><tspan x="0" y="23.68">conversation</tspan><tspan x="0" y="42.08">and reactions</tspan></text></g></g></svg></div>',
          caption:
            'The camera move and the arrival events start together. Without a Camera Point only the events run.',
        },
        {
          type: 'text',
          heading: 'Character Movement and Camera Transitions',
          text: 'I implemented **target-directed movement** using vector calculations and frame-rate-independent updates. For camera transitions, I interpolated position and rotation separately using linear and spherical linear interpolation, with **Smoothstep easing** to create smoother transitions between exploration and conversation views.',
        },
        {
          type: 'code',
          language: 'csharp',
          filename: 'InteractionCameraController.cs',
          code: 'while (elapsed < transitionDuration)\n{\n    elapsed += Time.deltaTime;\n    float t = Mathf.Clamp01(elapsed / transitionDuration);\n    t = t * t * (3f - 2f * t); // Smoothstep\n\n    transform.position = Vector3.Lerp(startPos, endPos, t);\n    transform.rotation = Quaternion.Slerp(startRot, endRot, t);\n\n    yield return null;\n}',
          html: '<span class="hljs-keyword">while</span> (elapsed &lt; transitionDuration)\n{\n    elapsed += Time.deltaTime;\n    <span class="hljs-built_in">float</span> t = Mathf.Clamp01(elapsed / transitionDuration);\n    t = t * t * (<span class="hljs-number">3f</span> - <span class="hljs-number">2f</span> * t); <span class="hljs-comment">// Smoothstep</span>\n\n    transform.position = Vector3.Lerp(startPos, endPos, t);\n    transform.rotation = Quaternion.Slerp(startRot, endRot, t);\n\n    <span class="hljs-keyword">yield</span> <span class="hljs-keyword">return</span> <span class="hljs-literal">null</span>;\n}',
          caption: 'One eased parameter drives both the position and the rotation.',
        },
        {
          type: 'demo',
          demo: 'smoothstep',
          params: { t: 0, speed: 1 },
          html: '<div class="demo-static"><svg class="chart chart-line" viewBox="0 0 360 300" role="img" aria-label="Linear and Smoothstep interpolation parameter over normalized time"><line class="chart-grid" x1="62" x2="350" y1="248.0" y2="248.0"/><text class="chart-tick" x="54" y="252.0" text-anchor="end">0</text><line class="chart-grid" x1="62" x2="350" y1="196.0" y2="196.0"/><text class="chart-tick" x="54" y="200.0" text-anchor="end">0.25</text><line class="chart-grid" x1="62" x2="350" y1="144.0" y2="144.0"/><text class="chart-tick" x="54" y="148.0" text-anchor="end">0.5</text><line class="chart-grid" x1="62" x2="350" y1="92.0" y2="92.0"/><text class="chart-tick" x="54" y="96.0" text-anchor="end">0.75</text><line class="chart-grid" x1="62" x2="350" y1="40.0" y2="40.0"/><text class="chart-tick" x="54" y="44.0" text-anchor="end">1</text><line class="chart-axis" x1="62" x2="350" y1="248.0" y2="248.0"/><text class="chart-tick" x="62.0" y="266" text-anchor="middle">0</text><text class="chart-tick" x="134.0" y="266" text-anchor="middle">0.25</text><text class="chart-tick" x="206.0" y="266" text-anchor="middle">0.5</text><text class="chart-tick" x="278.0" y="266" text-anchor="middle">0.75</text><text class="chart-tick" x="350.0" y="266" text-anchor="middle">1</text><text class="chart-label" x="206" y="290" text-anchor="middle">Normalized time</text><text class="chart-label" transform="translate(16 144) rotate(-90)" text-anchor="middle">Interpolation parameter</text><path class="chart-line" d="M62.0,248.0L90.8,227.2L119.6,206.4L148.4,185.6L177.2,164.8L206.0,144.0L234.8,123.2L263.6,102.4L292.4,81.6L321.2,60.8L350.0,40.0"/><circle class="chart-mark" cx="62.0" cy="248.0" r="3.6"><title>Linear: 0, 0</title></circle><circle class="chart-mark" cx="90.8" cy="227.2" r="3.6"><title>Linear: 0.1, 0.1</title></circle><circle class="chart-mark" cx="119.6" cy="206.4" r="3.6"><title>Linear: 0.2, 0.2</title></circle><circle class="chart-mark" cx="148.4" cy="185.6" r="3.6"><title>Linear: 0.3, 0.3</title></circle><circle class="chart-mark" cx="177.2" cy="164.8" r="3.6"><title>Linear: 0.4, 0.4</title></circle><circle class="chart-mark" cx="206.0" cy="144.0" r="3.6"><title>Linear: 0.5, 0.5</title></circle><circle class="chart-mark" cx="234.8" cy="123.2" r="3.6"><title>Linear: 0.6, 0.6</title></circle><circle class="chart-mark" cx="263.6" cy="102.4" r="3.6"><title>Linear: 0.7, 0.7</title></circle><circle class="chart-mark" cx="292.4" cy="81.6" r="3.6"><title>Linear: 0.8, 0.8</title></circle><circle class="chart-mark" cx="321.2" cy="60.8" r="3.6"><title>Linear: 0.9, 0.9</title></circle><circle class="chart-mark" cx="350.0" cy="40.0" r="3.6"><title>Linear: 1, 1</title></circle><path class="chart-line" d="M62.0,248.0L90.8,242.2L119.6,226.4L148.4,203.1L177.2,174.8L206.0,144.0L234.8,113.2L263.6,84.9L292.4,61.6L321.2,45.8L350.0,40.0" stroke-dasharray="7 4"/><rect class="chart-mark" x="58.4" y="244.4" width="7.2" height="7.2"><title>Smoothstep: 0, 0</title></rect><rect class="chart-mark" x="87.2" y="238.6" width="7.2" height="7.2"><title>Smoothstep: 0.1, 0.028</title></rect><rect class="chart-mark" x="116.0" y="222.8" width="7.2" height="7.2"><title>Smoothstep: 0.2, 0.104</title></rect><rect class="chart-mark" x="144.8" y="199.5" width="7.2" height="7.2"><title>Smoothstep: 0.3, 0.216</title></rect><rect class="chart-mark" x="173.6" y="171.2" width="7.2" height="7.2"><title>Smoothstep: 0.4, 0.352</title></rect><rect class="chart-mark" x="202.4" y="140.4" width="7.2" height="7.2"><title>Smoothstep: 0.5, 0.5</title></rect><rect class="chart-mark" x="231.2" y="109.6" width="7.2" height="7.2"><title>Smoothstep: 0.6, 0.648</title></rect><rect class="chart-mark" x="260.0" y="81.3" width="7.2" height="7.2"><title>Smoothstep: 0.7, 0.784</title></rect><rect class="chart-mark" x="288.8" y="58.0" width="7.2" height="7.2"><title>Smoothstep: 0.8, 0.896</title></rect><rect class="chart-mark" x="317.6" y="42.2" width="7.2" height="7.2"><title>Smoothstep: 0.9, 0.972</title></rect><rect class="chart-mark" x="346.4" y="36.4" width="7.2" height="7.2"><title>Smoothstep: 1, 1</title></rect><line class="chart-line" x1="62" x2="84" y1="17" y2="17"/><circle class="chart-mark" cx="73.0" cy="17.0" r="3.6"><title>Linear</title></circle><text class="chart-legend" x="90" y="21">Linear</text><line class="chart-line" x1="155.2" x2="177.2" y1="17" y2="17" stroke-dasharray="7 4"/><rect class="chart-mark" x="162.6" y="13.4" width="7.2" height="7.2"><title>Smoothstep</title></rect><text class="chart-legend" x="183.2" y="21">Smoothstep</text></svg></div>',
          caption:
            'Concept demo of the easing used in the camera transitions: Smoothstep reshapes the interpolation parameter before position and rotation are blended.',
        },
        {
          type: 'text',
          heading: 'Character Visibility and Reactions',
          text: 'I implemented **player fade-in and fade-out** by interpolating material alpha and managing renderer and animator states. I also worked on **non-player character (NPC) reactions** using Animator triggers and procedural transform-based rotation, as well as a coffee reward animation for the café scenario.',
        },
        {
          type: 'demo',
          demo: 'material-alpha',
          params: { alpha: 1, duration: 1 },
          html: '<div class="demo-static"><svg class="chart chart-line" viewBox="0 0 360 300" role="img" aria-label="Material alpha falls linearly from 1 to 0 during a fade out and rises from 0 to 1 during a fade in"><line class="chart-grid" x1="62" x2="350" y1="248.0" y2="248.0"/><text class="chart-tick" x="54" y="252.0" text-anchor="end">0</text><line class="chart-grid" x1="62" x2="350" y1="196.0" y2="196.0"/><text class="chart-tick" x="54" y="200.0" text-anchor="end">0.25</text><line class="chart-grid" x1="62" x2="350" y1="144.0" y2="144.0"/><text class="chart-tick" x="54" y="148.0" text-anchor="end">0.5</text><line class="chart-grid" x1="62" x2="350" y1="92.0" y2="92.0"/><text class="chart-tick" x="54" y="96.0" text-anchor="end">0.75</text><line class="chart-grid" x1="62" x2="350" y1="40.0" y2="40.0"/><text class="chart-tick" x="54" y="44.0" text-anchor="end">1</text><line class="chart-axis" x1="62" x2="350" y1="248.0" y2="248.0"/><text class="chart-tick" x="62.0" y="266" text-anchor="middle">0</text><text class="chart-tick" x="134.0" y="266" text-anchor="middle">0.25</text><text class="chart-tick" x="206.0" y="266" text-anchor="middle">0.5</text><text class="chart-tick" x="278.0" y="266" text-anchor="middle">0.75</text><text class="chart-tick" x="350.0" y="266" text-anchor="middle">1</text><text class="chart-label" x="206" y="290" text-anchor="middle">Normalized fade time</text><text class="chart-label" transform="translate(16 144) rotate(-90)" text-anchor="middle">Material alpha</text><path class="chart-line" d="M62.0,40.0L134.0,92.0L206.0,144.0L278.0,196.0L350.0,248.0"/><circle class="chart-mark" cx="62.0" cy="40.0" r="3.6"><title>Fade out: 0, 1</title></circle><circle class="chart-mark" cx="134.0" cy="92.0" r="3.6"><title>Fade out: 0.25, 0.75</title></circle><circle class="chart-mark" cx="206.0" cy="144.0" r="3.6"><title>Fade out: 0.5, 0.5</title></circle><circle class="chart-mark" cx="278.0" cy="196.0" r="3.6"><title>Fade out: 0.75, 0.25</title></circle><circle class="chart-mark" cx="350.0" cy="248.0" r="3.6"><title>Fade out: 1, 0</title></circle><path class="chart-line" d="M62.0,248.0L134.0,196.0L206.0,144.0L278.0,92.0L350.0,40.0" stroke-dasharray="7 4"/><rect class="chart-mark" x="58.4" y="244.4" width="7.2" height="7.2"><title>Fade in: 0, 0</title></rect><rect class="chart-mark" x="130.4" y="192.4" width="7.2" height="7.2"><title>Fade in: 0.25, 0.25</title></rect><rect class="chart-mark" x="202.4" y="140.4" width="7.2" height="7.2"><title>Fade in: 0.5, 0.5</title></rect><rect class="chart-mark" x="274.4" y="88.4" width="7.2" height="7.2"><title>Fade in: 0.75, 0.75</title></rect><rect class="chart-mark" x="346.4" y="36.4" width="7.2" height="7.2"><title>Fade in: 1, 1</title></rect><line class="chart-line" x1="62" x2="84" y1="17" y2="17"/><circle class="chart-mark" cx="73.0" cy="17.0" r="3.6"><title>Fade out</title></circle><text class="chart-legend" x="90" y="21">Fade out</text><line class="chart-line" x1="169.6" x2="191.6" y1="17" y2="17" stroke-dasharray="7 4"/><rect class="chart-mark" x="177.0" y="13.4" width="7.2" height="7.2"><title>Fade in</title></rect><text class="chart-legend" x="197.6" y="21">Fade in</text></svg></div>',
          caption: 'Concept demo of a material alpha fade with simple shapes.',
        },
        {
          type: 'text',
          heading: 'Client Interfaces and Integration',
          text: 'I designed and implemented the **flashcard and user profile interfaces**, integrated their backend application programming interfaces (APIs), and implemented the social sign-in interface. The attendance calendar on the profile page reuses its day cells through **object pooling** when the month changes.',
        },
        { type: 'image', src: '', alt: 'Flashcard and profile screens', ratio: 'wide' },
      ],
    },
    {
      id: 'service-robot',
      priority: 130,
      projectType: 'Team',
      contributions: [],
      title: '손씀',
      subtitle: 'Service Platform Robot',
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
      tags: ['IoT', 'MVP'],
      tech: ['Arduino'],
      art: 'fridge',
      color: '#c9c2e0',
      summary:
        'An Arduino-based smart refrigerator prototype designed for single-person households.',
      body: 'An Internet of Things (IoT) refrigerator for single-person households, built as an Arduino-based minimum viable product (MVP) at a 2024 startup maker camp.',
      links: [],
    },
    {
      id: 'sdr-quatros',
      priority: 30,
      projectType: 'Team',
      individualRole: 'Prototype Developer and Co-author',
      contributions: [],
      title: 'Social Context Visualization Interface and Japanese Business Honorifics',
      subtitle: 'Conference paper and the SDR Quatro-S prototype',
      category: 'Research',
      room: 'workshop',
      featured: true,
      year: '2026',
      status: 'Conference paper',
      tags: [
        'Large Language Model',
        'Keigo',
        'Human-AI Interaction',
        'Context-aware Interaction',
        'Internalization',
        'UX/UI Design',
      ],
      tech: ['JavaScript', 'Netlify Functions', 'OpenAI API', 'Supabase'],
      image: 'assets/projects/sdr-quatros/cover.webp',
      imageAlt: 'Title slide of the conference presentation',
      summary:
        'A research prototype that visualizes social context to support Japanese business honorific learning.',
      body: 'A research prototype for Korean learners of Japanese that visualizes social context to support learning business honorifics.',
      links: [
        {
          label: 'Paper',
          url: 'https://www.dbpia.co.kr/journal/articleDetail?nodeId=NODE13065241',
        },
        { label: 'Presentation', url: 'https://www.figma.com/deck/qJ2DZhegvut0HMhu4GotKb' },
        { label: 'GitHub', url: 'https://github.com/0139702/sdr-quatros-prototype' },
      ],
      content: [
        {
          type: 'image',
          src: 'assets/projects/sdr-quatros/title-slide.webp',
          alt: 'Title slide of the conference presentation',
          ratio: 'wide',
          caption:
            'Presented at the 2026 autumn international conference of the Korean Society of Design Science.',
        },
        {
          type: 'text',
          heading: 'Overview',
          text: 'SDR Quatro-S is a research prototype for Korean university students who learn **Japanese business honorifics (keigo)**. Learners set the social context of a conversation and then talk with an AI business partner in Japanese. The team made it in the Service/UX Design Research course in spring 2026. I **developed the prototype** and **co-authored the paper**.',
        },
        {
          type: 'text',
          heading: 'Problem',
          text: 'Choosing the right Japanese business honorific depends on **the social relationship between speakers** and the context of the conversation.',
        },
        {
          type: 'text',
          heading: 'Visualizing Social Context',
          text: 'Sliders set **the social distance, the power distance and the level of politeness** the situation needs. Learners also place the partner on concentric circles inside or outside their own group, following the Japanese idea of uchi and soto. These settings become the **system prompt** of a large language model (LLM), so the partner speaks within the chosen relationship.',
        },
        {
          type: 'image',
          src: 'assets/projects/sdr-quatros/context-interface.webp',
          alt: 'Three phone screens: choosing a scenario, adjusting the social distance, power distance and politeness sliders, and a preview of the AI persona',
          caption: 'Context visualization interface.',
        },
        {
          type: 'text',
          heading: 'Feedback while Talking',
          text: 'After each turn the partner also leaves a hint in Korean. The hint **does not give the answer**. It points out where the expression does not fit the social context and asks the learner to **revise it**. When the learner answers in Korean, the hint suggests a suitable keigo expression. Kanji in the partner’s replies carry furigana as ruby text.',
        },
        {
          type: 'text',
          heading: 'Study Design',
          text: 'The study compared **two conditions** that used the same generative AI model. In the comparison condition (Group A), the interface that builds the prompt was removed. Participants described the situation and the roles in their own words from a persona sheet, and the partner gave no corrective hints. In the proposed system (Group B), the context settings were written into the system prompt **in real time** and the partner gave hints in Korean.',
        },
        {
          type: 'image',
          src: 'assets/projects/sdr-quatros/group-a.webp',
          alt: 'Group A flow: participant ID, choosing a learning mode and an open conversation screen',
          caption: 'Group A writes the situation by hand.',
        },
        {
          type: 'image',
          src: 'assets/projects/sdr-quatros/group-b-flow.webp',
          alt: 'Group B flow: participant ID, learning mode, scenario tags and partner, then sliders for the social context and the uchi and soto circles',
          caption: 'Group B sets the social context before the conversation.',
        },
        {
          type: 'image',
          src: 'assets/projects/sdr-quatros/group-b-conversation.webp',
          alt: 'Group B flow: the generated persona with its politeness level, then a conversation with keigo choices, an explanation and a corrective hint',
          caption: 'Group B talks with a partner built from the settings.',
        },
        {
          type: 'image',
          src: 'assets/projects/sdr-quatros/system-architecture.webp',
          alt: 'System architecture slide: mobile web prototype, user interface, generative AI processing module and data logging module',
        },
        {
          type: 'diagram',
          source:
            'flowchart LR\n  B["Mobile web prototype"] --> N["Netlify Functions"]\n  N --> C["Conversation: GPT-4.1 mini"]\n  N --> S["Speech to text: Whisper"]\n  N --> P["Partner persona: GPT-4.1 mini"]\n  N --> L[("Session logs: Supabase")]',
          alt: 'The web prototype calls serverless functions for conversation, speech recognition, persona generation and logging',
          html: '<svg aria-label="The web prototype calls serverless functions for conversation, speech recognition, persona generation and logging" xmlns="http://www.w3.org/2000/svg" id="dg-afa9b8e9411c5be0-w" class="mermaid mermaid-flowchart" viewBox="0 0 659 448" width="100%" role="img" aria-roledescription="flowchart" data-mermaid-version="13.0.0" style="max-width:659px;--_ff:var(--mermaid-fontFamily,Arimo, Arial, &quot;Liberation Sans&quot;, Helvetica, sans-serif);--_fs:var(--mermaid-fontSize,16px);--_mb:var(--mermaid-mainBkg,#eeeeee);--_nb:var(--mermaid-nodeBorder,#999999);--_nt:var(--mermaid-nodeTextColor,color(from color(from var(--_mb) srgb-linear clamp(0,((0.2126*r + 0.7152*g + 0.0722*b) - 0.175)*1e9,1) 0 0 / 1) srgb calc(1 + -1*r) calc(1 + -1*r) calc(1 + -1*r)));--_sw:var(--mermaid-strokeWidth,1px);--_l:var(--mermaid-lineColor,#666666);--_ah:var(--mermaid-arrowheadColor,var(--_l))" font-family="var(--_ff)" font-size="var(--_fs)"><g class="edgePaths" fill="none" stroke="var(--_l)" stroke-width="var(--_sw)" stroke-linecap="round"><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_B_N_0" data-ast="e:B&gt;N"><path d="M188,216.6L231,216.6" fill="none"/><path class="marker" d="M238,216.6L230,220.6L230,212.6Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_N_C_0" data-ast="e:N&gt;C"><path d="M418,204.4L431,204.4A5,5 0 0,0 436,199.4L436,46.4A5,5 0 0,1 441,41.4L464,41.4" fill="none"/><path class="marker" d="M471,41.4L463,45.4L463,37.4Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_N_S_0" data-ast="e:N&gt;S"><path d="M418,212.53L441,212.53A5,5 0 0,0 446,207.53L446,163.2A5,5 0 0,1 451,158.2L464,158.2" fill="none"/><path class="marker" d="M471,158.2L463,162.2L463,154.2Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_N_P_0" data-ast="e:N&gt;P"><path d="M418,220.67L441,220.67A5,5 0 0,1 446,225.67L446,270A5,5 0 0,0 451,275L464,275" fill="none"/><path class="marker" d="M471,275L463,279L463,271Z" fill="var(--_ah)" stroke="none"/></g><g class="edge flowchart-link edge-thickness-normal edge-pattern-solid" data-id="L_N_L_0" data-ast="e:N&gt;L"><path d="M418,228.8L431,228.8A5,5 0 0,1 436,233.8L436,393.76A5,5 0 0,0 441,398.76L464,398.76" fill="none"/><path class="marker" d="M471,398.76L463,402.76L463,394.76Z" fill="var(--_ah)" stroke="none"/></g></g><g class="edgeLabels"/><g class="nodes" fill="var(--_nt)"><g class="node default" data-id="B" data-ast="n:B" transform="translate(98,216.6)"><rect x="-90" y="-33.4" width="180" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">Mobile web</tspan><tspan x="0" y="14.48">prototype</tspan></text></g><g class="node default" data-id="N" data-ast="n:N" transform="translate(328,216.6)"><rect x="-90" y="-24.2" width="180" height="48.4" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text x="0" y="5.28" text-anchor="middle">Netlify Functions</text></g><g class="node default" data-id="C" data-ast="n:C" transform="translate(561,41.4)"><rect x="-90" y="-33.4" width="180" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">Conversation:</tspan><tspan x="0" y="14.48">GPT-4.1 mini</tspan></text></g><g class="node default" data-id="S" data-ast="n:S" transform="translate(561,158.2)"><rect x="-90" y="-33.4" width="180" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">Speech to text:</tspan><tspan x="0" y="14.48">Whisper</tspan></text></g><g class="node default" data-id="P" data-ast="n:P" transform="translate(561,275)"><rect x="-90" y="-33.4" width="180" height="66.8" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="-3.92">Partner persona:</tspan><tspan x="0" y="14.48">GPT-4.1 mini</tspan></text></g><g class="node default" data-id="L" data-ast="n:L" transform="translate(538.5,398.76)"><path d="M-67.5,-30.72A67.5,9.64 0 0,1 67.5,-30.72L67.5,30.72A67.5,9.64 0 0,1 -67.5,30.72Z" fill="var(--_mb)" stroke="var(--_nb)" stroke-width="var(--_sw)"/><path d="M-67.5,-30.72A67.5,9.64 0 0,0 67.5,-30.72" stroke="var(--_nb)" stroke-width="var(--_sw)" fill="none"/><text text-anchor="middle" xml:space="preserve"><tspan x="0" y="0.9">Session logs:</tspan><tspan x="0" y="19.3">Supabase</tspan></text></g></g></svg>',
          caption: 'Prototype structure.',
        },
        {
          type: 'text',
          heading: 'Prototype Architecture',
          text: 'The prototype is a **mobile web app with serverless functions** on Netlify, so participants could use it the way they use language learning apps on a phone. The conversation and the partner persona run on OpenAI GPT-4.1 mini, and speech input is transcribed with OpenAI Whisper. For the analysis, each session logs the utterances, the AI responses, the response time, the condition and the context settings to Supabase.',
        },
        {
          type: 'text',
          heading: 'Paper and Award',
          text: 'Seo, S., Cho, S., & Lee, Y. (2026, November). Social context visualization interface and Japanese business honorifics [Paper presentation]. KSDS International Conference, 558–563.\n\nThe paper received an **Encouragement Award** in 2026.',
        },
      ],
    },
    {
      id: 'amoka',
      priority: 40,
      projectType: 'Team',
      individualRole: 'Game UI Designer',
      contributions: [],
      title: 'AMOKA',
      category: 'Design',
      room: 'studio',
      featured: true,
      year: '2024',
      teamSize: 'Team of 10',
      duration: '2024 to summer 2025',
      tags: ['Metroidvania', 'Game UI', 'Visual Design'],
      tech: ['Unity'],
      image: 'assets/projects/amoka/title-screen.webp',
      imageAlt: 'AMOKA title screen with the brush lettering logo over a painted temple scene',
      summary:
        'A Buddhist-themed Metroidvania for PC made in Unity by the S.GAM club, where I designed the game interface and the logo.',
      body: 'A Buddhist-themed Metroidvania for PC made in Unity by a team in the S.GAM club. I designed the game interface and the logo.',
      links: [{ label: 'Figma', url: 'https://www.figma.com/deck/6swhgDoD48B26d3Y0rpzU6' }],
      content: [
        {
          type: 'image',
          src: 'assets/projects/amoka/title-screen.webp',
          alt: 'AMOKA title screen with the logo and the New game, Load and Settings menu over a painted temple scene',
          caption:
            'Title screen. I made the logo by setting the title in an existing typeface and placing a lotus in the O.',
        },
        {
          type: 'text',
          heading: 'Overview',
          text: 'AMOKA is a **Metroidvania for PC**. The genre takes its name from Metroid and Castlevania and describes action games where the player explores a large map full of connected paths. AMOKA has a Buddhist theme and was made in Unity by a team of ten in the S.GAM club: five developers, four artists and one designer. As the designer, I worked on the **game interface and the logo**.',
        },
        {
          type: 'text',
          heading: 'World and Story',
          text: 'The title comes from a Buddhist mantra, where amoka is read as **oneself**. After a nuclear war turns most living things into monsters, the player sets out to rescue a younger sibling taken by a cult, and the story ends in one of three endings.\n\nThe mood board set three keywords, **splendor, fear and the presence of salvation**, and aimed to turn them into horror. It drew on Korean Buddhist paintings and statues and on games such as Ib, Nine Sols and The Rewinder. Two figures from Buddhism anchor the story: Maheshvara, the ruler of the three realms of rebirth, and Avalokiteshvara, the bodhisattva who saves living beings from suffering.',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/title-meaning.webp',
          alt: 'Planning slide on the Buddhist mantra behind the title',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/prologue.webp',
          alt: 'Planning slide with the prologue keywords and story',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/main-story.webp',
          alt: 'Planning slide with the main story next to an engraving of a heart',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/endings.webp',
          alt: 'Planning slide with the bad, happy and normal endings',
          caption: 'Slides I made to introduce the game. I was not the lead on the game design.',
        },
        {
          type: 'text',
          heading: 'Controls',
          text: 'The controls screen maps **every action onto the keyboard**: the arrow keys to move, Space to jump, F to attack, Shift to dash, I for the inventory and F2 to save.',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/controls.webp',
          alt: 'Keyboard controls screen with the used keys highlighted and labelled',
        },
        {
          type: 'text',
          heading: 'HUD',
          text: 'The HUD **keeps to the top corners**. A circular emblem sits next to a health bar and five bead slots, and the coin count is on the right.',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/hud.webp',
          alt: 'HUD with an emblem, a health bar, five bead slots and a coin counter',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/hud-emblems.webp',
          alt: 'Twenty circular emblem variants with traditional motifs, each with a bar and a counter',
          caption: 'Emblem variants for the HUD.',
        },
        {
          type: 'text',
          heading: 'Menus',
          text: 'The game menu has five tabs, Inventory, Map, Rosary, Quests and Skills, and Q and E switch between them. **Each tab keeps the same frame**, so the player only learns one layout.',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/menu-inventory.webp',
          alt: 'Inventory tab with relic and item slots and a detail panel',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/menu-rosary.webp',
          alt: 'Rosary tab with beads placed on a ring and a bead list',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/menu-map.webp',
          alt: 'Map tab with the level outline drawn in red lines',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/menu-quest.webp',
          alt: 'Quest tab with quests in progress and completed',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/menu-skill.webp',
          alt: 'Skill tab with skill icons and a detail panel for the double jump',
        },
        {
          type: 'text',
          heading: 'Shop and Saves',
          text: 'The shop lists items with their prices next to a detail panel, and buying opens a **small confirmation**. The save screen arranges the save slots **on a ring**.',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/shop.webp',
          alt: 'Shop screen with an item list, prices and a detail panel',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/purchase.webp',
          alt: 'Purchase confirmation with the item name, the price and Buy and Close buttons',
        },
        {
          type: 'image',
          src: 'assets/projects/amoka/save.webp',
          alt: 'Save screen with save slots arranged on a ring, each with a place name, play time and date',
          caption: 'Interface mockups. Item names and descriptions are placeholder text.',
        },
      ],
    },
  ],
};

/* ── Detail content · 상세 콘텐츠 ──────────────────────────────────────────────────────────────────
   A project may carry `content`: an ordered sequence of blocks. Without it the detail page falls
   back to the cover image and `body`. Block types:
   { type: 'image', src, alt, ratio, caption }   { type: 'video', src, poster, caption }
   { type: 'text', heading, text }   { type: 'markdown', md, html }   { type: 'code', language, filename, code, html, caption }
   { type: 'math', tex, html, caption }   { type: 'diagram', source, alt, html, caption }
   { type: 'chart', chart, title, xLabel, yLabel, data, alt, html, caption }   { type: 'demo', demo, params, html, caption }
   Portfolio Studio writes every `html` (markdown-it, highlight.js, KaTeX, Mermaid, its own chart SVG),
   so the site needs no parser. Math pages load lib/katex/katex.min.css on demand, demo pages demos/demos.js.
   프로젝트마다 블록 순서를 `content` 로 둘 수 있다. 없으면 커버와 body 를 쓴다. */
