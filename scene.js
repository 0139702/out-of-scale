/* OUT OF SCALE — procedural 3D set. No runtime dependencies.
   OUT OF SCALE — 절차적으로 만든 3D 세트장. 외부 라이브러리 없음.

   One file, read top to bottom · 한 파일, 위에서 아래 순서:
     math helpers → sounds → room plans → shaders → meshes and textures → paper hand
     → mount(): renderer → build helpers → props → rooms → hand → actions
     → world update → draw (WebGL / CPU) → frame loop → input → dispose
   Script order in index.html: projects.js → scene.js → app.js */
(() => {
  'use strict';

  /* ── Math helpers · 수학 도우미 ──────────────────────────────────────────────────────────────────
     Vectors, 4x4 matrices and projections shared by both renderers.
     두 렌더러가 같이 쓰는 벡터 · 행렬 · 투영 */
  const V = {
    add: (a, b) => a.map((x, i) => x + b[i]),
    sub: (a, b) => a.map((x, i) => x - b[i]),
    mul: (a, s) => a.map(x => x * s),
    dot: (a, b) => a.reduce((n, x, i) => n + x * b[i], 0),
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    norm: a => {
      const l = Math.hypot(...a) || 1;
      return a.map(x => x / l);
    },
  };
  const matmul = (a, b) => {
    let r = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 4; k++) r[c * 4 + i] += a[k * 4 + i] * b[c * 4 + k];
    return r;
  };
  const transform = (m, a) =>
    [0, 1, 2, 3].map(
      i => m[i] * a[0] + m[i + 4] * a[1] + m[i + 8] * a[2] + m[i + 12] * (a[3] ?? 1),
    );
  const look = (eye, t) => {
    const z = V.norm(V.sub(eye, t)),
      x = V.norm(V.cross([0, 1, 0], z)),
      y = V.cross(z, x);
    return new Float32Array([
      x[0],
      y[0],
      z[0],
      0,
      x[1],
      y[1],
      z[1],
      0,
      x[2],
      y[2],
      z[2],
      0,
      -V.dot(x, eye),
      -V.dot(y, eye),
      -V.dot(z, eye),
      1,
    ]);
  };
  const perspective = (f, a, n, z) => {
    const s = 1 / Math.tan(f / 2);
    return new Float32Array([
      s / a,
      0,
      0,
      0,
      0,
      s,
      0,
      0,
      0,
      0,
      (z + n) / (n - z),
      -1,
      0,
      0,
      (2 * z * n) / (n - z),
      0,
    ]);
  };
  const ortho = (w, h, n, f) =>
    new Float32Array([
      2 / w,
      0,
      0,
      0,
      0,
      2 / h,
      0,
      0,
      0,
      0,
      -2 / (f - n),
      0,
      0,
      0,
      -(f + n) / (f - n),
      1,
    ]);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (a, l, h) => Math.max(l, Math.min(h, a));
  // Column-major rotation about axis k; RZ lays a y-axis mesh along x, RX stands a z-axis mesh (torus) up
  // along y.
  const axisRot = (k, a) => {
    const [x, y, z] = V.norm(k),
      c = Math.cos(a),
      s = Math.sin(a),
      t = 1 - c;
    return [
      t * x * x + c,
      t * x * y + s * z,
      t * x * z - s * y,
      t * x * y - s * z,
      t * y * y + c,
      t * y * z + s * x,
      t * x * z + s * y,
      t * y * z - s * x,
      t * z * z + c,
    ];
  };
  const RZ = [0, -1, 0, 1, 0, 0, 0, 0, 1],
    RX = [1, 0, 0, 0, 0, -1, 0, 1, 0],
    RX2 = [1, 0, 0, 0, 0, 1, 0, -1, 0];

  /* ── Camera defaults and shared world state · 카메라 기본값과 공유 상태 ────────────────────────────────
     worldState survives remounts, so lights and open doors stay as the visitor left them.
     다시 마운트해도 worldState 가 남아서 켠 조명 · 연 문이 그대로 유지됨 */
  const defaultCam = { yaw: 0.43, pitch: 0.77, distance: 18.5, target: [-1, 0.2, 0] };
  let remembered = null;
  const worldState = { lights: {}, power: {}, offsets: {}, doors: {}, variants: {}, drawers: {} };

  /* ── Sound effects · 효과음 ────────────────────────────────────────────────────────────────────
     Web Audio 로 합성, 오디오 파일 없음 */
  // Optional object sounds, synthesized with Web Audio (no audio files). Off by default; the choice lasts for
  // the page session.
  let soundOn = false,
    audioCtx = null;
  function sfx(name) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    const ac = audioCtx;
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime,
      out = ac.createGain();
    out.gain.value = 0.22;
    out.connect(ac.destination);
    const tone = (f, dur, { type = 'sine', to = null, gain = 0.5, at = 0 } = {}) => {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t + at);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + at + dur);
      g.gain.setValueAtTime(0, t + at);
      g.gain.linearRampToValueAtTime(gain, t + at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + at + dur);
      o.connect(g);
      g.connect(out);
      o.start(t + at);
      o.stop(t + at + dur + 0.02);
    };
    const noise = (dur, { freq = 1800, q = 1, gain = 0.4, at = 0 } = {}) => {
      const len = Math.ceil(ac.sampleRate * dur),
        buf = ac.createBuffer(1, len, ac.sampleRate),
        d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = ac.createBufferSource(),
        fl = ac.createBiquadFilter(),
        g = ac.createGain();
      s.buffer = buf;
      fl.type = 'bandpass';
      fl.frequency.value = freq;
      fl.Q.value = q;
      g.gain.value = gain;
      s.connect(fl);
      fl.connect(g);
      g.connect(out);
      s.start(t + at);
    };
    ({
      click: () => {
        noise(0.03, { freq: 3200, q: 2, gain: 0.7 });
        tone(1800, 0.04, { type: 'square', gain: 0.08 });
      },
      clink: () => {
        tone(2350, 0.35, { gain: 0.25 });
        tone(3510, 0.22, { gain: 0.12 });
        noise(0.02, { freq: 5000, gain: 0.3 });
      },
      thud: () => {
        tone(140, 0.16, { to: 70, gain: 0.6 });
        noise(0.05, { freq: 600, gain: 0.4 });
      },
      pick: () => noise(0.09, { freq: 900, q: 0.7, gain: 0.25 }),
      doorOpen: () => {
        noise(0.06, { freq: 400, gain: 0.5 });
        tone(70, 0.25, { gain: 0.25, type: 'triangle' });
      },
      doorClose: () => {
        tone(110, 0.14, { to: 60, gain: 0.6 });
        noise(0.04, { freq: 700, gain: 0.45 });
      },
      boing: () => tone(320, 0.28, { to: 640, type: 'triangle', gain: 0.3 }),
      beep: () => {
        tone(880, 0.09, { type: 'square', gain: 0.12 });
        tone(1320, 0.12, { type: 'square', gain: 0.12, at: 0.11 });
      },
      down: () => tone(660, 0.3, { to: 180, type: 'square', gain: 0.1 }),
      crtOn: () => {
        tone(15000, 0.5, { gain: 0.04 });
        noise(0.08, { freq: 2500, gain: 0.3 });
      },
      crtOff: () => tone(400, 0.18, { to: 60, type: 'sawtooth', gain: 0.08 }),
      murmur: () => {
        for (let i = 0; i < 7; i++)
          tone(165 + ((i * 37) % 60), 0.12, { type: 'triangle', gain: 0.18, at: i * 0.21 });
      },
      drawerOpen: () => {
        noise(0.2, { freq: 320, q: 0.6, gain: 0.45 });
        tone(95, 0.09, { gain: 0.3, type: 'triangle', at: 0.19 });
      },
      drawerClose: () => {
        noise(0.12, { freq: 380, q: 0.6, gain: 0.4 });
        tone(120, 0.13, { to: 60, gain: 0.55, at: 0.1 });
      },
      scrape: () => noise(0.28, { freq: 240, q: 0.9, gain: 0.45 }),
      page: () => {
        noise(0.14, { freq: 4200, q: 0.5, gain: 0.25 });
        noise(0.08, { freq: 2600, q: 0.7, gain: 0.15, at: 0.1 });
      },
      rustle: () => {
        for (let i = 0; i < 5; i++)
          noise(0.07, { freq: 2800 + i * 450, q: 0.8, gain: 0.2, at: i * 0.05 });
      },
      bop: () => {
        tone(190, 0.12, { to: 110, gain: 0.45 });
        noise(0.03, { freq: 900, gain: 0.2 });
      },
      shutter: () => {
        noise(0.025, { freq: 4200, q: 1.5, gain: 0.8 });
        tone(2100, 0.03, { type: 'square', gain: 0.1 });
        noise(0.05, { freq: 1800, q: 1.2, gain: 0.5, at: 0.07 });
        tone(900, 0.18, { to: 1500, type: 'sawtooth', gain: 0.03, at: 0.12 });
      },
      squeak: () => {
        tone(1300, 0.09, { to: 1900, type: 'square', gain: 0.09 });
        tone(1700, 0.12, { to: 1100, type: 'square', gain: 0.08, at: 0.09 });
      },
      whistle: () => {
        tone(1850, 0.45, { to: 2050, gain: 0.12 });
        noise(0.4, { freq: 3000, q: 4, gain: 0.15 });
      },
      ding: () => {
        tone(1568, 0.6, { gain: 0.22 });
        tone(2349, 0.35, { gain: 0.08 });
      },
      cuckoo: () => {
        tone(784, 0.18, { type: 'triangle', gain: 0.3 });
        tone(659, 0.3, { type: 'triangle', gain: 0.3, at: 0.22 });
      },
      chirp: () => {
        tone(2900, 0.07, { type: 'square', gain: 0.07 });
        tone(2900, 0.07, { type: 'square', gain: 0.07, at: 0.13 });
      },
      chirpOff: () => {
        tone(1900, 0.12, { type: 'square', gain: 0.06 });
      },
      scan: () => {
        noise(0.5, { freq: 1400, q: 0.7, gain: 0.18 });
        tone(300, 0.5, { to: 1200, type: 'sine', gain: 0.05 });
      },
      pop: () => {
        tone(420, 0.12, { to: 900, type: 'triangle', gain: 0.3 });
        noise(0.04, { freq: 2500, gain: 0.2, at: 0.02 });
      },
    })[name]?.();
  }

  /* ── Room plans · 방 배치 데이터 ──────────────────────────────────────────────────────────────────
     Each room: floor rectangle [x0, z0, x1, z1] in metres, colours and a local light.
     방마다 바닥 사각형(미터) · 색 · 방 조명 */
  const plans = [
    {
      id: 'living',
      name: 'Selected works',
      rect: [-5, 0, 2.2, 6.2],
      floor: '#ad8b60',
      wall: '#9d8a63',
      pattern: 2,
      light: '#ffd3a2',
    },
    {
      id: 'graphics',
      name: 'Graphics',
      rect: [-1, -6.2, 5.6, 0],
      floor: '#426e72',
      wall: '#35606b',
      pattern: 1,
      light: '#a5e7ed',
    },
    {
      id: 'research',
      name: 'Research',
      rect: [2.2, 0, 7.5, 5],
      floor: '#898c91',
      wall: '#a7b2b9',
      pattern: 1,
      light: '#bcd8ff',
    },
    {
      id: 'development',
      name: 'Development',
      rect: [-7, -5.5, -1, 0],
      floor: '#827656',
      wall: '#7a4e38',
      pattern: 2,
      light: '#ffcc89',
    },
    {
      id: 'design',
      name: 'Design',
      rect: [-10.7, 0, -5, 4.8],
      floor: '#b6874d',
      wall: '#a43d43',
      pattern: 3,
      light: '#ffb7aa',
    },
    {
      id: 'utility',
      name: 'Side projects',
      rect: [5.6, -4.8, 9, 0],
      floor: '#6e815d',
      wall: '#748955',
      pattern: 1,
      light: '#dbecaa',
    },
  ];

  /* ── Shaders (WebGL) · 셰이더 ──────────────────────────────────────────────────────────────────
     One program draws everything: patterns, room light, spotlights, shading models and the face pipeline.
     프로그램 하나로 전부 그림: 패턴 · 방 조명 · 스포트라이트 · 셰이딩 모델 · 얼굴 파이프라인 */
  const VS = `
    attribute vec3 aP,aN;
    attribute vec2 aUV;
    uniform mat4 uVP;
    uniform vec3 uPos,uScale;
    uniform float uRot;
    uniform mat3 uAxis;
    varying vec3 vW,vN,vL;
    varying vec2 vUV;
    void main() {
      vL=aP;
      float c=cos(uRot),s=sin(uRot);
      vec3 p=uAxis*(aP*uScale);
      vec3 n=uAxis*(aN/uScale);
      vW=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+uPos;
      vN=normalize(vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z));
      vUV=aUV;
      gl_Position=uVP*vec4(vW,1.);
    }
  `;
  const FS = `
    varying vec3 vW,vN,vL;
    varying vec2 vUV;
    uniform float uFaceKind,uFace,uFacePrev,uScan;
    uniform vec2 uGrid;
    uniform vec3 uColor,uLightPos,uLightColor,uSpotPos[4],uSpotDir[4],uSpotColor[4];
    uniform vec4 uSpotRect[4],uSpotOcc[4],uKeyRect;
    uniform float uNight,uPattern,uGlow,uHighlight,uAlpha,uDebug,uShade;
    uniform vec3 uView;
    uniform float uYaw;
    const float EX=.162; // eye centre, head-local x (FACE.eyeX)
    uniform sampler2D uTexture;
    // Hash and soft blob helpers.
    float h1(vec3 p) {
      return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);
    }
    float gs(vec2 d,vec2 s) {
      d/=s;
      return exp(-dot(d,d));
    }
    // Procedural skin for the rendered face, in head-local space (x across, y up, z forward): fair skin,
    // a faint warmth on the cheeks, soft lid shadow, natural lips and straight brows. paint=1 also paints
    // eyes and hair, for the low-poly papercraft head that has no eye or hair pieces of its own.
    vec3 skinTex(vec3 q,float paint) {
      vec3 c=vec3(.93,.79,.69);
      float ax=abs(q.x),fr=smoothstep(-.05,.05,q.z);
      c=mix(c,vec3(.92,.68,.62),.16*gs(vec2(ax-.26,q.y+.12),vec2(.1,.08))*fr);
      c*=1.-.07*gs(vec2(ax-EX,q.y-.035),vec2(.08,.025))*fr;
      c=mix(c,vec3(.80,.53,.50),.75*smoothstep(.25,.6,gs(vec2(q.x,q.y+.297),vec2(.07,.027)))*fr);
      c=mix(c,vec3(.17,.12,.09),smoothstep(.4,.7,gs(vec2(ax-.19,q.y-.088+.025*(ax-.19)),vec2(.085,.015)))*fr);
      if(paint>.5) {
        vec2 e=vec2(ax-EX,q.y);
        float alm=gs(vec2(e.x,e.y-.004),vec2(.072,.03))*fr;
        c=mix(c,vec3(.94,.92,.89),smoothstep(.45,.6,alm));
        c=mix(c,vec3(.36,.46,.56),(1.-smoothstep(.024,.029,length(e-vec2(0.,.004))))*step(.3,alm));
        c=mix(c,vec3(.12,.09,.07),smoothstep(.5,.8,gs(vec2(e.x,e.y-.03),vec2(.078,.006)))*fr);
        float a=atan(q.x,q.z),aa=abs(a);
        float hy=aa<.5?mix(.355,.34,aa/.5):aa<1.1?mix(.34,.14,(aa-.5)/.6):aa<1.26?mix(.14,.03,(aa-1.1)/.16):aa<1.44?.03+.7*max(0.,aa-1.34):aa<1.8?.1:mix(.1,-.26,clamp((aa-1.8)/1.34,0.,1.));
        c=mix(c,vec3(.6,.45,.3),smoothstep(hy-.005,hy+.01,q.y));
      }
      return c;
    }
    // Smooth value noise, for pores, stubble and hair clumps.
    float vn(vec3 p) {
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(mix(h1(i),h1(i+vec3(1.,0.,0.)),f.x),mix(h1(i+vec3(0.,1.,0.)),h1(i+vec3(1.,1.,0.)),f.x),f.y),
        mix(mix(h1(i+vec3(0.,0.,1.)),h1(i+vec3(1.,0.,1.)),f.x),mix(h1(i+vec3(0.,1.,1.)),h1(i+vec3(1.,1.,1.)),f.x),f.y),f.z);
    }
    // Eye opening in head-local space: x = distance from the eye centre across, y up. Returns
    // (upper lid height, lower lid height, half width weight); inside the opening when lo < y < up.
    vec3 lids(vec3 q) {
      float ex=abs(q.x)-EX,w=clamp(1.-pow(ex/.074,2.),0.,1.);
      return vec3(.033*pow(w,.5)-.006*ex/.074,-.022*pow(w,.75),w);
    }
    bool eyeHole(vec3 q) {
      vec3 l=lids(q);
      return q.z>.1&&l.z>0.&&q.y<l.x&&q.y>l.y;
    }
    // Hairline height around the head (0 front, pi back), as in hairY() on the JavaScript side.
    float hairH(vec3 q) {
      float a=atan(q.x,q.z),aa=abs(a);
      float hy=aa<.5?mix(.355,.34,aa/.5):aa<1.1?mix(.34,.14,(aa-.5)/.6):aa<1.26?mix(.14,.03,(aa-1.1)/.16):aa<1.44?.03+.7*max(0.,aa-1.34):aa<1.8?.1:mix(.1,-.26,clamp((aa-1.8)/1.34,0.,1.));
      return hy;
    }
    // Realistic skin albedo for the rendered stage. Also returns cavity occlusion (sockets, nostrils,
    // mouth corners, lash line, hairline) and oiliness (T-zone and lips shine more).
    vec3 skinReal(vec3 q,out float cav,out float oil) {
      float ax=abs(q.x),fr=smoothstep(-.05,.08,q.z);
      float pf=1.-smoothstep(.02,.12,FW(q.x*160.));
      float pore=(vn(q*160.)-.5)*pf,fine=(vn(q*420.)-.5)*(1.-smoothstep(.02,.12,FW(q.x*420.)));
      vec3 c=vec3(.91,.74,.67)*(1.+.03*pore+.02*fine);
      // warmth: cheeks, nose tip, ears side; a cooler, slightly grey beard shadow on the lower face
      c=mix(c,vec3(.9,.56,.54),.3*gs(vec2(ax-.25,q.y+.1),vec2(.1,.08))*fr);
      c=mix(c,vec3(.86,.55,.50),.25*gs(vec2(q.x,q.y+.17),vec2(.05,.04))*fr);
      float beard=fr*max(smoothstep(-.32,-.44,q.y)*smoothstep(.36,.2,ax),.5*gs(vec2(q.x,q.y+.262),vec2(.1,.03)));
      beard=max(beard,fr*smoothstep(-.18,-.34,q.y)*smoothstep(.2,.32,ax)*smoothstep(.43,.36,ax));
      
      // under-eye and lid tint
      c*=1.-.08*gs(vec2(ax-EX,q.y+.035),vec2(.06,.018))*fr;
      c=mix(c,vec3(.72,.52,.46),.25*gs(vec2(ax-EX,q.y-.04),vec2(.07,.016))*fr);
      // lips: only a little redder and darker than skin, with fine vertical lines
      float lip=smoothstep(.38,.58,gs(vec2(q.x,(q.y+.294)*(q.y<-.294?.8:1.05)),vec2(.095,.032)))*fr;
      c=mix(c,vec3(.76,.43,.45)*(.95+.05*sin(q.x*700.)),lip*.85);
      // brows: hair strands rather than a painted bar, thinning toward the tail
      float bm=gs(vec2(ax-.18,q.y-.088+1.1*pow(ax-.2,2.)-.012),vec2(.085,.011))*fr;
      float bs=h1(vec3(floor(q.x*260.),floor(q.y*90.),1.));
      c=mix(c,vec3(.36,.25,.17),smoothstep(.3,.8,bm)*(.5+.4*bs)*smoothstep(.33,.2,ax));
      // lashes along the upper lid, a softer line along the lower lid
      vec3 l=lids(q);
      float up=q.y-l.x,lo=l.y-q.y,w=step(0.,1.-abs(ax-EX)/.075)*fr;
      c=mix(c,vec3(.05,.035,.03),(1.-smoothstep(0.,.014,up))*step(0.,up)*w*pow(l.z+.05,.25));
      c=mix(c,c*.7,(1.-smoothstep(0.,.006,lo))*step(0.,lo)*w*.6);
      // upper lid crease and the shaded hollow between the crease and the brow
      float cr=q.y-(l.x+.018+.012*sqrt(l.z));
      c*=1.-.32*exp(-cr*cr/.00002)*w*sqrt(l.z);
      c*=1.-.14*smoothstep(0.,.02,cr)*(1.-smoothstep(.03,.06,cr))*smoothstep(.09,.0,abs(ax-EX+.01));
      // cavities
      cav=1.;
      cav*=1.-.35*gs(vec2(ax-.115,q.y-.0),vec2(.025,.04))*fr;
      cav*=1.-.45*gs(vec2(ax-.045,q.y+.205),vec2(.02,.012))*fr;
      cav*=1.-.6*gs(vec2(q.x,q.y+.294),vec2(.088,.0035))*fr;
      cav*=1.-.3*gs(vec2(ax-.085,q.y+.295),vec2(.015,.015))*fr;
      cav*=1.-.25*gs(vec2(q.x,q.y+.356),vec2(.06,.012))*fr;
      cav*=1.-.12*(1.-smoothstep(0.,.03,hairH(q)-q.y));
      cav*=1.-.3*smoothstep(-.4,-.5,q.y);
      cav*=mix(1.,.6,(1.-smoothstep(0.,.02,up))*step(0.,up)*w);
      c=mix(c,vec3(.52,.4,.34),smoothstep(-.01,.03,q.y-hairH(q))*.7);
      oil=.45+.55*max(gs(vec2(q.x,q.y+.1),vec2(.05,.12)),gs(vec2(q.x,q.y-.2),vec2(.22,.08)))+.6*lip;
      return c;
    }
    // Shared physically flavoured skin lighting: wrapped, red-shifted diffuse for light scattering under
    // the skin, a two-lobe specular with Fresnel, and a faint rim. amb/key/extra come from the room light.
    vec3 skinLight(vec3 alb,vec3 n,vec3 L,vec3 V,float cav,float oil,vec3 amb,vec3 key,vec3 extra) {
      float nl=dot(n,L);
      vec3 sss=vec3(max((nl+.55)/1.55,0.),max((nl+.3)/1.3,0.),max((nl+.22)/1.22,0.));
      sss=sss*sss*(3.-2.*sss);
      vec3 H=normalize(L+V);
      float nh=max(dot(n,H),0.),F=.028+.972*pow(1.-max(dot(n,V),0.),5.);
      float sp=(pow(nh,60.)*1.4*oil+pow(nh,12.)*.14)*max(nl,0.)*(.25+.75*F*4.);
      vec3 col=alb*(amb*cav*(.8+.2*n.y)+key*sss*mix(1.,cav,.5)+extra*mix(sss,vec3(1.),.4));
      return col+key*sp*cav*.55+amb*F*.12*cav;
    }
    // 68-point facial landmarks (jaw 17, brows 5+5, nose bridge 4, nose base 5, eyes 6+6, lips 12+8),
    // drawn the way a tracker overlays them: points joined by thin contour lines.
    float segD(vec2 p,vec2 a,vec2 b) {
      vec2 pa=p-a,ba=b-a;
      return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));
    }
    vec2 landmarks(vec2 p) {
      float dd=1.,dl=1.;
      vec2 pr=vec2(0.),c;
      for(int i=0;i<17;i++) {
        float th=(float(i)/16.*2.-1.)*1.5;
        c=vec2(.37*sin(th),.02-.45*pow(cos(th),.85));
        dd=min(dd,length(p-c));
        if(i>0)dl=min(dl,segD(p,pr,c));
        pr=c;
      }
      for(int k=0;k<2;k++) {
        float sg=k==0?-1.:1.;
        for(int i=0;i<5;i++) {
          float u=float(i)/4.;
          c=vec2(sg*(.06+.25*u),.07+.035*sin(3.1416*(u*.8+.12)));
          dd=min(dd,length(p-c));
          if(i>0)dl=min(dl,segD(p,pr,c));
          pr=c;
        }
        for(int i=0;i<7;i++) {
          float a=float(i)*1.0472;
          c=vec2(sg*(EX-.06*cos(a)),.02*sin(a)*(sin(a)>0.?1.:.8));
          if(i<6)dd=min(dd,length(p-c));
          if(i>0)dl=min(dl,segD(p,pr,c));
          pr=c;
        }
      }
      for(int i=0;i<4;i++) {
        c=vec2(0.,.04-.06*float(i));
        dd=min(dd,length(p-c));
        if(i>0)dl=min(dl,segD(p,pr,c));
        pr=c;
      }
      for(int i=0;i<5;i++) {
        float x=-.06+.03*float(i);
        c=vec2(x,-.2-.014*(1.-pow(x/.06,2.)));
        dd=min(dd,length(p-c));
        if(i>0)dl=min(dl,segD(p,pr,c));
        pr=c;
      }
      for(int i=0;i<13;i++) {
        float a=float(i)*.5236,sa=sin(a);
        c=vec2(.088*cos(a),-.297+sa*(sa>0.?.03:.042));
        if(i<12)dd=min(dd,length(p-c));
        if(i>0)dl=min(dl,segD(p,pr,c));
        pr=c;
      }
      for(int i=0;i<9;i++) {
        float a=float(i)*.7854;
        c=vec2(.058*cos(a),-.296+.01*sin(a));
        if(i<8)dd=min(dd,length(p-c));
        if(i>0)dl=min(dl,segD(p,pr,c));
        pr=c;
      }
      return vec2(dd,dl);
    }
    void main() {
      vec3 n=normalize(vN),base=uColor;
      // Face pipeline: above the scan line the fragment shows the new stage, below it the old one.
      // Pieces that do not belong to a stage are discarded (smooth vs low-poly head, irises, markers, dust).
      float fm=uFace;
      if(uFaceKind>0.) {
        fm=vW.y>uScan?uFace:uFacePrev;
        bool lo=fm==3.||fm==7.;
        if(uFaceKind==1.&&lo)discard;
        if(uFaceKind==2.&&!lo)discard;
        if((uFaceKind==4.||uFaceKind==10.)&&fm!=6.)discard;
        if(uFaceKind==5.&&fm>1.5)discard;
        if(uFaceKind==6.&&fm!=4.)discard;
        if((uFaceKind==9.||uFaceKind==7.)&&lo)discard;
        if(uFaceKind==7.&&fm==6.)discard;
        if(fm==4.) {
          vec3 cp=vW*55.,ci=floor(cp),jp=ci+.25+.5*vec3(h1(ci),h1(ci+7.1),h1(ci+3.3));
          if(length(cp-jp)>.42)discard;
        }
      }
      // Procedural surface patterns: 1 tiles, 2 planks, 3 checker, 5 wall grain, 4/6/7 textures.
      // Lines are filtered with FW (fwidth) so they fade to their average instead of sparkling.
      float pat=uPattern;
      vec2 p=vW.xz;
      if(pat==1.) {
        vec2 s=p*1.25,w=FW(s),g=abs(fract(s)-.5),e=smoothstep(.475-w,.475+w,g);
        float seam=mix(max(e.x,e.y),.1,smoothstep(.12,.35,max(w.x,w.y)));
        base*=1.-seam*.24;
      } else if(pat==2.) {
        vec2 q=vec2(p.x*2.6,p.y*.55+floor(p.x*2.6)*.37);
        vec2 wq=FW(q);
        float sx=1.-smoothstep(.02-wq.x,.02+wq.x,abs(fract(q.x-.48)-.5)),sy=1.-smoothstep(.0075-wq.y,.0075+wq.y,abs(fract(q.y-.4925)-.5));
        float seam=mix(sx+sy,.055,smoothstep(.1,.3,max(wq.x,wq.y)));
        base*=.94+.09*sin(floor(q.x)*11.3);
        base*=1.-min(seam,1.)*.20;
      } else if(pat==3.) {
        vec2 s=p*1.25,w=max(FW(s),vec2(1e-4)),i=2.*(abs(fract((s-.5*w)*.5)-.5)-abs(fract((s+.5*w)*.5)-.5))/w;
        base*=mix(1.,.63,.5-.5*i.x*i.y);
      } else if(pat==4.) {
        base*=texture2D(uTexture,vUV).rgb;
      } else if(pat==5.) {
        float ph=vW.x*59.+vW.z*83.+vW.y*77.;
        base*=.96+sin(ph)*.035*(1.-smoothstep(.6,1.8,FW(ph)));
      } else if(pat==6.) {
        vec4 t=texture2D(uTexture,vUV);
        if(t.a<.5)discard;
        base=t.rgb;
      } else if(pat==7.) {
        if(texture2D(uTexture,vUV).a<.5)discard;
      }
      // Lighting: key light, the room's local light, then up to four spotlights clipped to their room.
      // The key comes from the left everywhere except inside uKeyRect (the graphics room), where the studio
      // lights stand on the right, so the key is mirrored to come from them.
      float keyIn=smoothstep(-.3,.3,min(min(vW.x-uKeyRect.x,uKeyRect.z-vW.x),min(vW.z-uKeyRect.y,uKeyRect.w-vW.z)));
      vec3 KEY=normalize(vec3(mix(-.55,.62,keyIn),1.,.43));
      float dif=max(0.,dot(n,KEY));
      vec3 ld=uLightPos-vW;
      float dist=length(ld);
      float local=max(.18,dot(n,normalize(ld)))/(1.+dist*dist*.19);
      vec3 light=mix(vec3(.64)+vec3(.52)*dif,vec3(.28,.31,.40)+vec3(.22)*dif,uNight)+uLightColor*local*mix(.18,1.55,uNight);
      vec3 spotL=vec3(0.);
      for(int i=0;i<4;i++) {
        vec3 sd=vW-uSpotPos[i];
        float sl=length(sd);
        vec3 sn=sd/max(sl,1e-4);
        vec4 sr=uSpotRect[i];
        float inRoom=smoothstep(-.02,.12,min(min(vW.x-sr.x,sr.z-vW.x),min(vW.z-sr.y,sr.w-vW.z)));
        // Analytic soft shadow of one sphere (uSpotOcc: centre, radius) between this point and the light:
        // how close the ray to the light passes to the sphere's centre.
        vec4 oc=uSpotOcc[i];
        float tc=clamp(dot(oc.xyz-vW,-sn),0.,sl),dd=length(vW-sn*tc-oc.xyz);
        float occ=oc.w>0.?mix(1.,smoothstep(oc.w*.8,oc.w*1.3,dd),smoothstep(0.,.05,tc)):1.;
        spotL+=uSpotColor[i]*inRoom*occ*smoothstep(.9,.965,dot(sn,uSpotDir[i]))*max(0.,dot(n,-sn))/(1.+sl*sl*.06)*mix(1.5,2.1,uNight);
      }
      light+=spotL;
      // Cheap height-based ambient occlusion, emissive glow, then per-object overrides.
      float ao=mix(.82,1.,clamp(vW.y/.85,0.,1.));
      vec3 outc=base*light*ao+base*uGlow*.9;
      if(pat==6.)outc=base*mix(vec3(1.),light,.3)*(1.-.32*uNight);
      // Shading-model demo on the sculpture: 1 flat, 2 Lambert, 3 Phong, 4 Blinn-Phong, 5 toon.
      if(uShade>0.) {
        vec3 N=n;
        if(uShade<1.5) {
          N=FLATN;
          if(dot(N,uView)<0.)N=-N;
        }
        vec3 L=KEY,H=normalize(L+uView);
        float d=max(dot(N,L),0.),sp=0.;
        if(uShade>2.5&&uShade<3.5)sp=pow(max(dot(reflect(-L,N),uView),0.),24.);
        if(uShade>3.5&&uShade<4.5)sp=pow(max(dot(N,H),0.),90.)*1.15;
        if(uShade>4.5) {
          d=d>.62?1.:d>.22?.58:.22;
          sp=step(.55,pow(max(dot(N,H),0.),60.))*.85;
        }
        outc=base*(vec3(mix(.3,.2,uNight))+d*mix(vec3(.95),vec3(.5,.55,.72),uNight)+spotL)+vec3(sp)*mix(.8,.5,uNight);
        if(uShade>4.5&&dot(N,uView)<.34)outc*=.22;
      }
      // Face pipeline stages: 0-1 clay, 2 wireframe, 3 low poly, 4 point cloud, 5 landmarks, 6 rendered, 7 papercraft.
      if(uFaceKind>0.) {
        vec3 L=KEY,H=normalize(L+uView);
        vec2 gq=vUV*uGrid,gw=max(FW(gq),vec2(1e-4)),ge=abs(fract(gq+.5)-.5)/gw;
        float wire=uGrid.x>0.?1.-clamp(min(ge.x,ge.y),0.,1.):0.,dg=uGrid.x>0.?1.-clamp(abs(fract(gq.x)+fract(gq.y)-1.)/(gw.x+gw.y),0.,1.):0.;
        vec3 fn=FLATN;
        if(dot(fn,uView)<0.)fn=-fn;
        float k=uFaceKind;
        vec3 tex=k==1.||k==2.?skinTex(vL,k==2.?1.:0.):k==7.?vec3(.80,.53,.50):k==8.?vec3(.12,.13,.15):k==9.?vec3(.94,.93,.9):k==4.?uColor:vec3(.93,.79,.69);
        if(fm<1.5)outc+=vec3(.18)*pow(max(dot(n,H),0.),40.)*(1.-.5*uNight);
        else if(fm==2.) {
          outc=vec3(.74)*(.34+.72*max(dot(n,L),0.)+spotL)*(1.-.35*uNight);
          outc=mix(outc,vec3(.1),wire*.8);
        } else if(fm==3.) {
          outc=vec3(.8)*(.16+.95*max(dot(fn,L),0.)+spotL)*(1.-.3*uNight);
          outc=mix(outc,vec3(.06),max(wire,dg)*.85);
        } else if(fm==4.) {
          float hh=h1(floor(vW*55.));
          outc=vec3(.64,.31,.77)*(.5+.65*dif+spotL)*(.75+.5*hh)*(1.-.3*uNight);
          if(hh>.94)outc+=vec3(.35,.25,.4);
        } else if(fm==5.) {
          // tracker overlay on the clay: green points, thin white contours, projected on the face
          if(k==1.&&vL.z>-.05) {
            vec2 lm=landmarks(vL.xy);
            float aw=FW(vL.x)*1.5+1e-4;
            outc=mix(outc,vec3(.92,1.,.95),(1.-smoothstep(.0018,.0018+aw,lm.y))*.75);
            outc=mix(outc,vec3(.05,.12,.06),1.-smoothstep(.0085,.0085+aw,lm.x));
            outc=mix(outc,vec3(.25,1.,.45),1.-smoothstep(.006,.006+aw,lm.x));
          }
        } else if(fm==6.) {
          // Rendered: separate the room light into ambient, key and the rest (local lamp, spotlights)
          vec3 amb=mix(vec3(.62),vec3(.28,.31,.40),uNight),key=mix(vec3(.55),vec3(.22),uNight);
          vec3 extra=max(light-mix(vec3(.64)+vec3(.52)*dif,vec3(.28,.31,.40)+vec3(.22)*dif,uNight),vec3(0.));
          vec3 V=uView;
          if(k==1.) {
            float cav,oil;
            vec3 alb=skinReal(vL,cav,oil);
            outc=skinLight(alb,n,L,V,cav,oil,amb,key,extra);
          }
          if(k==1.&&eyeHole(vL)) {
            // The eye is shaded on the head surface inside the lid opening, with the normal of an eyeball
            // centred behind it, so it stays a solid, glossy eye from every angle instead of a hole.
            float sx=sign(vL.x);
            vec3 ln=normalize(vL-vec3(sx*EX,.004,.24));
            float cy=cos(uYaw),sy=sin(uYaw);
            n=normalize(vec3(cy*ln.x+sy*ln.z,ln.y,-sy*ln.x+cy*ln.z));
            vec3 lq=lids(vL);
            vec2 e=vec2(vL.x-sx*EX,vL.y-.004)/.029*.2; // iris a touch high, its top under the lid
            float r=length(e),ang=atan(e.y,e.x);
            float lidT=smoothstep(lq.x-.014,lq.x,vL.y);
            vec3 sc=vec3(.90,.88,.85)-vec3(0.,.08,.09)*smoothstep(.12,.4,abs(e.x));
            float fib=.75+.5*h1(vec3(floor(ang*40.),0.,2.))*(.6+.4*vn(vec3(ang*12.,r*40.,0.)));
            vec3 ir=mix(vec3(.62,.7,.74),vec3(.3,.4,.5),smoothstep(.06,.19,r))*fib;
            ir=mix(ir,vec3(.6,.55,.4),.3*gs(vec2(r-.09,0.),vec2(.02,1.)));
            vec3 alb=mix(sc,ir,1.-smoothstep(.185,.2,r));
            alb=mix(alb,vec3(.04,.03,.03),smoothstep(.16,.2,r)*(1.-smoothstep(.2,.215,r))*.8);
            alb=mix(alb,vec3(.02),1.-smoothstep(.068,.078,r));
            alb=mix(alb,vec3(.78,.5,.48),.6*smoothstep(.04,.0,abs(vL.x)-EX+.064)*(1.-smoothstep(.12,.25,r)));
            float lidShade=mix(1.,.4,lidT)*mix(1.,.8,smoothstep(lq.y+.006,lq.y,vL.y));
            vec3 H=normalize(L+V);
            float nh=max(dot(n,H),0.);
            outc=alb*(amb*.8+key*max(dot(n,L),0.)*.7+extra*.6)*lidShade;
            outc+=key*(pow(nh,500.)*3.+pow(nh,60.)*.12)*lidShade;
            outc+=vec3(.8)*(1.-smoothstep(.022,.034,length(e-vec2(-.06,.07))))*lidShade;
          }
          if(k==10.) {
            // hair: Kajiya-Kay strands running from the crown, two shifted highlights, clumped strands
            // strands run from the crown whorl down to the hairline, along the mesh's v direction
            vec3 T=normalize(vL-vec3(.06,.62,-.04));
            T=normalize(T-n*dot(n,T));
            float s1=h1(vec3(floor(vUV.x*720.),0.,5.)),cl=vn(vec3(vUV.x*24.,vUV.y*.8,1.));
            vec3 alb=vec3(.56,.43,.29)*(.9+.2*s1)*(.82+.36*cl);
            // short hair: the scalp shows through near the hairline
            alb=mix(vec3(.62,.48,.42),alb,smoothstep(.0,.15,vUV.y)*.3+.7);
            vec3 H=normalize(L+V);
            float th=dot(T,H),th2=dot(normalize(T+n*.25),H);
            float sp1=pow(sqrt(max(0.,1.-th*th)),50.)*.6,sp2=pow(sqrt(max(0.,1.-th2*th2)),16.)*.6;
            float nl=max(dot(n,L),0.);
            outc=alb*(amb*(.55+.45*smoothstep(0.,.3,vUV.y))+key*mix(.3,1.,nl)+extra*.8);
            outc+=key*(sp1*vec3(.6,.56,.5)*.7+sp2*vec3(.5,.35,.2)*.6)*(.45+.55*s1)*smoothstep(-.2,.4,nl);
            if(vUV.y<.05&&h1(vec3(floor(vUV.x*260.),0.,9.))*.05>vUV.y)discard;
          } else if(k==8.) {
            float knit=.9+.1*vn(vec3(vL.xy*180.,0.));
            outc=vec3(.13,.14,.16)*knit*(amb*.9+key*max(dot(n,L),0.)+extra);
          } else if(k!=1.) {
            // neck and ears: the same skin
            vec3 alb=vec3(.91,.74,.67)*(1.+.03*(vn(vL*90.)-.5));
            float cav=mix(.7,1.,smoothstep(.5,.15,vL.y));
            outc=skinLight(alb,n,L,V,cav,.4,amb,key,extra);
          }
          outc*=mix(1.,ao,.6);
        } else if(fm==7.) {
          // papercraft: big flat facets with only faint fold lines, so the painted eyes and mouth read
          outc=tex*(.4+.75*max(dot(fn,L),0.)+spotL)*(1.-.3*uNight);
          outc=mix(outc,vec3(.97,.95,.9),max(wire,dg)*.35);
        }
        outc+=vec3(.35,.95,1.)*(1.-smoothstep(.004,.02,abs(vW.y-uScan)));
      }
      outc=mix(outc,vec3(.95,.86,.53),uHighlight*.32);
      if(uDebug==1.)outc=n*.5+.5;
      if(uDebug==2.)outc=base;
      gl_FragColor=vec4(clamp(outc,0.,1.),uAlpha);
    }
  `;

  /* ── Head mesh · 머리 메시 ──────────────────────────────────────────────────────────────────────
     단면 링 + 가우시안 조각으로 만든 마네킹 머리 */
  // Sculpted head mesh: cross-section rings, integrated brow, nose, cheeks and jaw.
  // Proportions follow the classic ideal: eyes on the vertical middle of the head (y 0), the face split in
  // equal thirds (hairline .3, brow .07, nose base -.21, chin -.5), a narrow jaw and a slim, defined chin.
  // Each ring: [y, half width, front depth, back depth].
  // The skull is long (dolichocephalic) but its back is fullest around ear level and runs on down into
  // the nape, so the head sits on the neck instead of overhanging it like a mushroom cap.
  const headRings = [
    [-0.5, 0.03, 0.08, 0.06],
    [-0.47, 0.11, 0.22, 0.2],
    [-0.42, 0.19, 0.29, 0.28],
    [-0.34, 0.265, 0.335, 0.34],
    [-0.24, 0.315, 0.355, 0.4],
    [-0.13, 0.355, 0.37, 0.46],
    [-0.03, 0.375, 0.37, 0.51],
    [0.07, 0.39, 0.37, 0.54],
    [0.17, 0.395, 0.355, 0.54],
    [0.26, 0.385, 0.33, 0.52],
    [0.34, 0.355, 0.29, 0.47],
    [0.41, 0.295, 0.22, 0.39],
    [0.465, 0.19, 0.13, 0.26],
    [0.5, 0.001, 0.001, 0.001],
  ];
  // Facial landmarks shared by the mesh, the bust pieces and the skin shader.
  const FACE = { eyeX: 0.162, eyeY: 0, browY: 0.085, noseY: -0.17, mouthY: -0.293, lipY: -0.318 };
  function headPoint(y, t) {
    let i = Math.max(0, headRings.findIndex(r => r[0] >= y) - 1);
    if (y >= 0.5) i = headRings.length - 2;
    const a = headRings[i],
      b = headRings[i + 1],
      a0 = headRings[i - 1] || a,
      b1 = headRings[i + 2] || b,
      k = clamp((y - a[0]) / (b[0] - a[0]), 0, 1),
      cr = n =>
        i >= headRings.length - 3
          ? Math.sqrt(Math.max(1e-6, lerp(a[n] * a[n], b[n] * b[n], k)))
          : Math.max(
              0.001,
              0.5 *
                (2 * a[n] +
                  (b[n] - a0[n]) * k +
                  (2 * a0[n] - 5 * a[n] + 4 * b[n] - b1[n]) * k * k +
                  (3 * a[n] - a0[n] - 3 * b[n] + b1[n]) * k * k * k),
            );
    const w = cr(1),
      f = cr(2),
      back = cr(3),
      c = Math.cos(t),
      x = w * Math.sin(t);
    let z = c * (c >= 0 ? f : back);
    if (c > 0) {
      // Gaussian bumps (+) and hollows (-) on the face: g(x, y, width, height).
      const g = (u, v, sx, sy) => Math.exp(-Math.pow((x - u) / sx, 2) - Math.pow((y - v) / sy, 2)),
        g2 = (u, v, sx, sy) => g(u, v, sx, sy) + g(-u, v, sx, sy),
        E = FACE.eyeX;
      // An original, softly feminine face: smooth brow, high cheekbones, slim straight nose with a
      // slightly lifted tip, full lips with a defined cupid's bow, small rounded chin.
      z +=
        (0.008 * g(0, -0.1, 0.22, 0.15) - // mid-face fullness
          0.008 * g(0, 0.035, 0.05, 0.025) + // nasion
          0.055 * g(0, -0.09, 0.03, 0.085) + // slim, straight nose bridge
          0.062 * g(0, -0.168, 0.04, 0.036) + // nose tip, a little lifted
          0.016 * g2(0.052, -0.188, 0.028, 0.024) - // small nostril wings
          0.012 * g(0, -0.208, 0.035, 0.012) - // under the nose
          0.046 * g2(E, 0.0, 0.1, 0.055) + // eye sockets
          0.016 * g2(E, 0.03, 0.075, 0.018) + // upper lids
          0.014 * g2(0.18, 0.085, 0.13, 0.042) + // soft brow
          0.008 * g(0, 0.07, 0.06, 0.05) + // glabella
          0.05 * g2(0.27, -0.06, 0.11, 0.08) - // high cheekbones
          0.02 * g2(0.27, -0.21, 0.1, 0.07) + // hollow under the cheekbone
          0.02 * g(0, -0.268, 0.1, 0.026) + // full upper lip
          0.008 * g2(0.022, -0.282, 0.022, 0.01) - // cupid's bow
          0.014 * g(0, -0.293, 0.1, 0.007) + // mouth line
          0.026 * g(0, -0.315, 0.085, 0.022) - // full lower lip
          0.012 * g(0, -0.355, 0.065, 0.02) + // lip-chin crease
          0.045 * g(0, -0.43, 0.1, 0.05)) * // small rounded chin
        Math.pow(c, 2);
    }
    return [x, y, z];
  }
  // Hairline height by angle around the head (0 front, pi back): forehead, temples, sideburns in front of
  // the ear, up over the ear, down to the nape. A soft fringe dips over the right side of the forehead.
  const hairKeys = [
    [0, 0.355],
    [0.5, 0.34],
    [0.85, 0.28],
    [1.1, 0.14],
    [1.26, 0.03],
    [1.36, 0.06],
    [1.46, 0.12],
    [1.8, 0.11],
    [2.05, -0.06],
    [2.5, -0.2],
    [Math.PI, -0.27],
  ];
  function hairY(t) {
    const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
    let i = 0;
    while (i < hairKeys.length - 2 && hairKeys[i + 1][0] < a) i++;
    const [a0, y0] = hairKeys[i],
      [a1, y1] = hairKeys[i + 1],
      k = clamp((a - a0) / (a1 - a0), 0, 1);
    // a short crew cut: no fringe, only a slightly broken edge
    return lerp(y0, y1, k * k * (3 - 2 * k)) - 0.005 * Math.abs(Math.sin(t * 37));
  }
  // Hair shell: from the hairline up to the crown, pushed out along the scalp normal. Thin at the edge so
  // the hairline sits on the skin, fuller on top.
  function hairPoint(t, v) {
    const y0 = hairY(t),
      y = lerp(y0, 0.5, 1 - Math.pow(1 - v, 1.6)),
      p = headPoint(y, t),
      // swept back: soft volume over the forehead and crown
      k = clamp((v - 0.25) / 0.75, 0, 1),
      top = k * k * (3 - 2 * k),
      d =
        0.004 +
        (0.022 + 0.03 * top + 0.012 * Math.max(0, Math.cos(t))) *
          Math.sin(Math.min(1, v * 2) * Math.PI * 0.5),
      up = V.norm([p[0], (p[1] - 0.05) * 1.3, p[2]]);
    return V.add(p, V.mul(up, d));
  }
  function frontZ(x, y) {
    let lo = -Math.PI / 2,
      hi = Math.PI / 2;
    for (let i = 0; i < 22; i++) {
      const m = (lo + hi) / 2;
      if (headPoint(y, m)[0] < x) lo = m;
      else hi = m;
    }
    return headPoint(y, (lo + hi) / 2)[2];
  }

  /* ── Mesh geometry · 메시 생성 ──────────────────────────────────────────────────────────────────
     Unit meshes per kind; every object scales one of these.
     종류별 단위 메시, 모든 오브젝트는 이걸 늘려서 씀 */
  function geometry(gl, kind) {
    let a = [],
      idx = [];
    const add = (p, n, uv) => a.push(...p, ...n, ...uv);
    if (kind === 'box') {
      const faces = [
        [
          [1, 0, 0],
          [
            [0.5, -0.5, 0.5],
            [0.5, -0.5, -0.5],
            [0.5, 0.5, -0.5],
            [0.5, 0.5, 0.5],
          ],
        ],
        [
          [-1, 0, 0],
          [
            [-0.5, -0.5, -0.5],
            [-0.5, -0.5, 0.5],
            [-0.5, 0.5, 0.5],
            [-0.5, 0.5, -0.5],
          ],
        ],
        [
          [0, 1, 0],
          [
            [-0.5, 0.5, 0.5],
            [0.5, 0.5, 0.5],
            [0.5, 0.5, -0.5],
            [-0.5, 0.5, -0.5],
          ],
        ],
        [
          [0, -1, 0],
          [
            [-0.5, -0.5, -0.5],
            [0.5, -0.5, -0.5],
            [0.5, -0.5, 0.5],
            [-0.5, -0.5, 0.5],
          ],
        ],
        [
          [0, 0, 1],
          [
            [-0.5, -0.5, 0.5],
            [0.5, -0.5, 0.5],
            [0.5, 0.5, 0.5],
            [-0.5, 0.5, 0.5],
          ],
        ],
        [
          [0, 0, -1],
          [
            [0.5, -0.5, -0.5],
            [-0.5, -0.5, -0.5],
            [-0.5, 0.5, -0.5],
            [0.5, 0.5, -0.5],
          ],
        ],
      ];
      faces.forEach(([n, ps], i) => {
        ps.forEach((p, j) =>
          add(
            p,
            n,
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ][j],
          ),
        );
        idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      });
    } else if (kind === 'head' || kind === 'headLow') {
      const low = kind === 'headLow',
        N = low ? 10 : gl ? 96 : 36,
        RN = gl ? 68 : 24,
        ys = low
          ? [-0.5, -0.4, -0.25, -0.1, 0.05, 0.2, 0.35, 0.46, 0.5]
          : Array.from({ length: RN }, (_, j) => 0.5 * Math.sin(Math.PI * (j / (RN - 1) - 0.5)));
      for (let j = 0; j < ys.length; j++)
        for (let i = 0; i <= N; i++) {
          let t = (i * 2 * Math.PI) / N,
            y = ys[j],
            p = headPoint(y, t),
            dy = V.sub(
              headPoint(clamp(y + 0.002, -0.5, 0.5), t),
              headPoint(clamp(y - 0.002, -0.5, 0.5), t),
            ),
            dt = V.sub(headPoint(y, t + 0.005), headPoint(y, t - 0.005)),
            n = V.norm(V.cross(dt, dy));
          add(p, n, [i / N, j / (ys.length - 1)]);
        }
      for (let j = 0; j < ys.length - 1; j++)
        for (let i = 0; i < N; i++) {
          let k = j * (N + 1) + i;
          idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
        }
    } else if (kind === 'hair') {
      const N = gl ? 144 : 28,
        RN = gl ? 14 : 7;
      for (let j = 0; j <= RN; j++)
        for (let i = 0; i <= N; i++) {
          const t = (i * 2 * Math.PI) / N,
            v = j / RN,
            // the CPU renderer sorts whole triangles, so its hair floats a little higher off the scalp
            p0 = hairPoint(t, v),
            p = gl
              ? p0
              : V.add(p0, V.mul(V.norm([p0[0], p0[1] - 0.05, p0[2]]), 0.025 * Math.min(1, v * 4))),
            dv = V.sub(hairPoint(t, Math.min(1, v + 0.01)), hairPoint(t, Math.max(0, v - 0.01))),
            dt = V.sub(hairPoint(t + 0.005, v), hairPoint(t - 0.005, v));
          add(p, V.norm(V.cross(dt, dv)), [i / N, v]);
        }
      for (let j = 0; j < RN; j++)
        for (let i = 0; i < N; i++) {
          const k = j * (N + 1) + i;
          idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
        }
    } else if (kind === 'sphere') {
      const N = 12,
        M = 8;
      for (let j = 0; j <= M; j++) {
        let phi = (Math.PI * j) / M;
        for (let i = 0; i <= N; i++) {
          let th = (i * 2 * Math.PI) / N,
            n = [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
          add(V.mul(n, 0.5), n, [i / N, 1 - j / M]);
        }
      }
      for (let j = 0; j < M; j++)
        for (let i = 0; i < N; i++) {
          let k = j * (N + 1) + i;
          idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
        }
    } else if (kind === 'cylinder') {
      let N = 12;
      for (let i = 0; i < N; i++) {
        let t = (i * 2 * Math.PI) / N,
          u = ((i + 1) * 2 * Math.PI) / N;
        let p = [Math.cos(t), 0, Math.sin(t)],
          q = [Math.cos(u), 0, Math.sin(u)],
          k = a.length / 8;
        [
          [-0.5, p],
          [-0.5, q],
          [0.5, q],
          [0.5, p],
        ].forEach(([y, n], j) =>
          add(
            [n[0] * 0.5, y, n[2] * 0.5],
            n,
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ][j],
          ),
        );
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        for (let y of [-0.5, 0.5]) {
          k = a.length / 8;
          const n = [0, Math.sign(y), 0];
          add([0, y, 0], n, [0.5, 0.5]);
          add([p[0] * 0.5, y, p[2] * 0.5], n, [0, 0]);
          add([q[0] * 0.5, y, q[2] * 0.5], n, [1, 1]);
          idx.push(k, k + 1, k + 2);
        }
      }
    } else if (kind === 'frustum' || kind === 'cup') {
      // lathe profiles: tapered lamp shade, thick-walled cup (mug, pots)
      const N = 18,
        prof =
          kind === 'frustum'
            ? [
                [
                  [0, -0.5],
                  [0.5, -0.5],
                ],
                [
                  [0.5, -0.5],
                  [0.3, 0.5],
                ],
                [
                  [0.3, 0.5],
                  [0, 0.5],
                ],
              ]
            : [
                [
                  [0, -0.5],
                  [0.5, -0.5],
                ],
                [
                  [0.5, -0.5],
                  [0.5, 0.5],
                ],
                [
                  [0.5, 0.5],
                  [0.42, 0.5],
                ],
                [
                  [0.42, 0.5],
                  [0.42, -0.3],
                ],
                [
                  [0.42, -0.3],
                  [0, -0.3],
                ],
              ];
      for (const [[r0, y0], [r1, y1]] of prof) {
        const k = a.length / 8,
          l = Math.hypot(r1 - r0, y1 - y0),
          nr = (y1 - y0) / l,
          ny = -(r1 - r0) / l;
        for (const [r, y] of [
          [r0, y0],
          [r1, y1],
        ])
          for (let i = 0; i <= N; i++) {
            const t = (i * 2 * Math.PI) / N,
              c = Math.cos(t),
              s = Math.sin(t);
            add([r * c, y, r * s], [nr * c, ny, nr * s], [i / N, y + 0.5]);
          }
        for (let i = 0; i < N; i++)
          idx.push(k + i, k + i + 1, k + N + 2 + i, k + i, k + N + 2 + i, k + N + 1 + i);
      }
    } else if (kind === 'torus') {
      const N = 22,
        M = 10,
        R = 0.36,
        r = 0.14;
      for (let i = 0; i <= N; i++) {
        const u = (i * 2 * Math.PI) / N;
        for (let j = 0; j <= M; j++) {
          const v = (j * 2 * Math.PI) / M,
            n = [Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v)];
          add([R * Math.cos(u) + r * n[0], R * Math.sin(u) + r * n[1], r * n[2]], n, [
            i / N,
            j / M,
          ]);
        }
      }
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M; j++) {
          const k = i * (M + 1) + j;
          idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2);
        }
    } else if (kind === 'plane') {
      [
        [-0.5, 0, -0.5],
        [0.5, 0, -0.5],
        [0.5, 0, 0.5],
        [-0.5, 0, 0.5],
      ].forEach((p, i) =>
        add(
          p,
          [0, 1, 0],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ][i],
        ),
      );
      idx = [0, 1, 2, 0, 2, 3];
    }
    if (!gl) return { a, idx };
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, ib, count: idx.length };
  }

  /* ── Canvas textures · 캔버스 텍스처 ──────────────────────────────────────────────────────────────
     Screens, posters and notes drawn on 2D canvases.
     화면 · 포스터 · 메모를 2D 캔버스로 그림 */
  function makeTexture(gl, kind) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 96;
    const x = c.getContext('2d');
    x.fillStyle = kind.startsWith('poster') ? '#e2d5af' : '#102529';
    x.fillRect(0, 0, 128, 96);
    if (kind === 'notes' || kind === 'sketch') {
      // sketchbook pages and the fridge note
      x.fillStyle = '#f1e8d0';
      x.fillRect(0, 0, 128, 96);
      x.strokeStyle = 'rgba(60,70,90,.22)';
      x.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        x.beginPath();
        x.moveTo(6, 14 + i * 10.5);
        x.lineTo(122, 14 + i * 10.5);
        x.stroke();
      }
      x.strokeStyle = '#3d4a63';
      x.lineWidth = 1.4;
      if (kind === 'notes') {
        for (let i = 0; i < 7; i++) {
          x.beginPath();
          let px = 10;
          x.moveTo(px, 12 + i * 10.5);
          while (px < (i % 3 === 2 ? 70 : 112)) {
            px += 4 + ((px * 7 + i * 13) % 5);
            x.lineTo(px, 12 + i * 10.5 - ((px * 3 + i) % 4));
          }
          x.stroke();
        }
        x.fillStyle = '#c4573f';
        x.font = 'bold 9px sans-serif';
        x.fillText('PLEASE TOUCH', 10, 92);
      } else {
        x.beginPath();
        x.moveTo(30, 62);
        x.lineTo(58, 48);
        x.lineTo(90, 60);
        x.lineTo(62, 76);
        x.closePath();
        x.moveTo(30, 62);
        x.lineTo(30, 32);
        x.lineTo(58, 18);
        x.lineTo(90, 30);
        x.lineTo(90, 60);
        x.moveTo(58, 48);
        x.lineTo(58, 18);
        x.stroke();
        x.strokeStyle = '#c4573f';
        x.beginPath();
        x.arc(100, 22, 9, 0, 7);
        x.stroke();
        x.fillStyle = '#3d4a63';
        x.font = '8px sans-serif';
        x.fillText('set / scale 1:12', 8, 90);
      }
    } else if (kind === 'map') {
      x.fillStyle = '#c2cbb3';
      x.fillRect(0, 0, 128, 96);
      x.strokeStyle = '#f2e7c8';
      x.lineWidth = 8;
      for (let i = 0; i < 4; i++) {
        x.beginPath();
        x.moveTo(0, 13 + i * 22);
        x.lineTo(128, 20 + i * 22);
        x.stroke();
      }
      for (let i = 0; i < 4; i++) {
        x.beginPath();
        x.moveTo(16 + i * 31, 0);
        x.lineTo(8 + i * 31, 96);
        x.stroke();
      }
      x.fillStyle = '#748c72';
      for (let i = 0; i < 7; i++) x.fillRect(10 + i * 17, 30 + (i % 3) * 18, 11, 12);
      x.strokeStyle = '#b94340';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(14, 74);
      x.lineTo(42, 74);
      x.lineTo(42, 34);
      x.lineTo(99, 34);
      x.stroke();
      for (let [a, b] of [
        [14, 74],
        [99, 34],
      ]) {
        x.fillStyle = '#b94340';
        x.beginPath();
        x.arc(a, b, 5, 0, 7);
        x.fill();
      }
    } else if (kind === 'shader') {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          let a = 21 + i * 42,
            b = 16 + j * 31;
          let g = x.createRadialGradient(a - 5, b - 5, 1, a, b, 13);
          g.addColorStop(0, ['#f6d4a4', '#b8d8d5', '#d6a6bd'][i]);
          g.addColorStop(1, ['#654833', '#304e66', '#483650'][j]);
          x.fillStyle = g;
          x.beginPath();
          x.arc(a, b, 13, 0, 7);
          x.fill();
        }
    } else if (kind === 'story') {
      x.fillStyle = '#a6c6b8';
      x.fillRect(8, 8, 112, 56);
      x.fillStyle = '#365958';
      x.fillRect(8, 8, 44, 56);
      x.fillStyle = '#e2d7a8';
      x.font = 'bold 11px monospace';
      x.fillText('SELECTED', 55, 30);
      x.fillText('WORKS', 55, 44);
      x.fillStyle = '#d6b46d';
      for (let i = 0; i < 4; i++) x.fillRect(8 + i * 29, 73, 25, 12);
    } else if (kind === 'poster2' || kind === 'poster3') {
      x.fillStyle = kind === 'poster2' ? '#265c68' : '#a33e41';
      x.fillRect(8, 8, 112, 80);
      x.fillStyle = '#eedbc0';
      x.font = 'bold 10px sans-serif';
      x.fillText(kind === 'poster2' ? 'USER JOURNEY' : 'PROTOTYPE', 14, 20);
      for (let i = 0; i < 4; i++) {
        x.strokeStyle = '#edd9a3';
        x.strokeRect(16 + i * 26, 35 + (i % 2) * 9, 17, 23);
        x.beginPath();
        x.moveTo(25 + i * 26, 65);
        x.lineTo(45 + i * 26, 65);
        x.stroke();
      }
    } else if (kind === 'face') {
      x.strokeStyle = '#88bfaa';
      for (let i = 0; i < 6; i++) {
        x.beginPath();
        x.ellipse(64, 45, 12 + i * 5, 32, 0, 0, Math.PI * 2);
        x.stroke();
      }
      for (let i = 0; i < 5; i++) {
        x.beginPath();
        x.ellipse(64, 45, 32, 5 + i * 5, 0, 0, Math.PI * 2);
        x.stroke();
      }
      x.fillStyle = '#d8e5c0';
      x.font = '9px monospace';
      x.fillText('MOTION / 03', 6, 87);
    } else if (kind === 'poster') {
      x.fillStyle = '#b13737';
      x.fillRect(8, 7, 112, 19);
      x.fillStyle = '#1f3c3b';
      x.fillRect(12, 35, 45, 48);
      x.fillStyle = '#daaa46';
      x.beginPath();
      x.arc(87, 59, 24, 0, 7);
      x.fill();
      x.fillStyle = '#f7eed5';
      x.font = 'bold 10px sans-serif';
      x.fillText('DESIGN STUDY', 13, 20);
    } else {
      let col = ['#b7cb91', '#77b1ae', '#d4ad77'];
      for (let i = 0; i < 10; i++) {
        x.fillStyle = col[i % 3];
        x.fillRect(8 + (i % 3) * 7, 9 + i * 6, 25 + ((i * 19) % 65), 2);
      }
      x.strokeStyle = '#5b8c85';
      x.strokeRect(3, 3, 122, 90);
      x.fillStyle = '#e0dcb0';
      x.font = '8px monospace';
      x.fillText('SYSTEM  /  READY', 8, 88);
    }
    if (!gl) return c;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  /* ── Paper hand cards · 종이 손 카드 ─────────────────────────────────────────────────────────────
     자리표시 손 그림, 실제 사진으로 교체 가능 */
  // ---- Paper hand cards. Placeholders are drawn here; real photos replace them through settings.handImages.
  // Image space: the arm enters from the upper right, fingers point down-left, back of a right hand toward
  // the viewer.
  function stickerize(src, r) {
    const S = src.width,
      sil = document.createElement('canvas'),
      out = document.createElement('canvas');
    sil.width = out.width = S;
    sil.height = out.height = S;
    const a = sil.getContext('2d');
    a.drawImage(src, 0, 0);
    a.globalCompositeOperation = 'source-in';
    a.fillStyle = '#fbf8f0';
    a.fillRect(0, 0, S, S);
    const o = out.getContext('2d');
    o.globalAlpha = 0.25;
    o.filter = 'brightness(0)';
    for (let k = 0; k < 16; k++) {
      const t = (k * Math.PI) / 8;
      o.drawImage(sil, Math.cos(t) * (r + 1.5), Math.sin(t) * (r + 1.5));
    }
    o.filter = 'none';
    o.globalAlpha = 1;
    for (let k = 0; k < 16; k++) {
      const t = (k * Math.PI) / 8;
      o.drawImage(sil, Math.cos(t) * r, Math.sin(t) * r);
    }
    o.drawImage(src, 0, 0);
    return out;
  }
  function drawHandCard(pose) {
    const S = 512,
      c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    const d = [-0.66, 0.75],
      s = [0.75, 0.66],
      rot = (v, a) => [
        v[0] * Math.cos(a) + v[1] * Math.sin(a),
        -v[0] * Math.sin(a) + v[1] * Math.cos(a),
      ]; // rot(+) turns toward the thumb side
    const W = [338, 150],
      at = (o, f, t) => [o[0] + d[0] * f + s[0] * t, o[1] + d[1] * f + s[1] * t];
    const P = {
      relax: { c: [0.25, 0.3, 0.35, 0.42], sp: 0.1, th: 'open' },
      point: { c: [0, 0.88, 0.9, 0.92], sp: 0.03, th: 'tuck' },
      pinch: { c: [0.45, 0.8, 0.85, 0.88], sp: 0.05, th: 'pinch' },
      hook: { c: [0.62, 0.62, 0.62, 0.62], sp: 0.02, th: 'tuck' },
      flat: { c: [0, 0, 0.02, 0.05], sp: 0.18, th: 'open' },
    }[pose] || { c: [0.25, 0.3, 0.35, 0.42], sp: 0.1, th: 'open' };
    const L = [132, 146, 136, 106],
      wid = [26, 28, 26, 22],
      off = [44, 15, -15, -43],
      fingers = [];
    for (let i = 0; i < 4; i++) {
      const k = at(W, 112 - Math.abs(i - 1.2) * 7, off[i]);
      let dir = rot(d, (P.sp * off[i]) / 44);
      const cu = P.c[i],
        l1 = L[i] * 0.55 * (1 - 0.35 * cu),
        l2 = L[i] * 0.45 * (1 - 0.75 * cu),
        m = [k[0] + dir[0] * l1, k[1] + dir[1] * l1];
      dir = rot(dir, -cu * 0.45);
      fingers.push({ pts: [k, m, [m[0] + dir[0] * l2, m[1] + dir[1] * l2]], w: wid[i], dir, cu });
    }
    const tb = at(W, 36, 50),
      it = fingers[0].pts[2],
      tt =
        P.th === 'pinch'
          ? [it[0] + s[0] * 9, it[1] + s[1] * 9]
          : P.th === 'tuck'
            ? at(W, 108, 44)
            : at(W, 104, 112),
      tm = [(tb[0] + tt[0]) / 2 + s[0] * 16, (tb[1] + tt[1]) / 2 + s[1] * 16];
    const palm = [at(W, -8, 46), at(W, 108, 58), at(W, 116, 0), at(W, 108, -56), at(W, -8, -44)];
    const path = pts => {
      x.beginPath();
      x.moveTo(...pts[0]);
      for (const q of pts.slice(1)) x.lineTo(...q);
    };
    x.lineCap = x.lineJoin = 'round';
    const limbs = [
      { pts: [at(W, -300, 0), at(W, -4, 0)], w: 96 },
      { pts: [tb, tm, tt], w: 38 },
      ...fingers.map(f => ({ pts: f.pts, w: f.w })),
    ];
    x.strokeStyle = x.fillStyle = '#7a4a37';
    path(palm);
    x.closePath();
    x.lineWidth = 26;
    x.stroke();
    for (const k of limbs) {
      x.lineWidth = k.w + 8;
      path(k.pts);
      x.stroke();
    }
    x.strokeStyle = x.fillStyle = '#dca582';
    path(palm);
    x.closePath();
    x.lineWidth = 18;
    x.stroke();
    x.fill();
    for (const k of limbs) {
      x.lineWidth = k.w;
      path(k.pts);
      x.stroke();
    }
    x.strokeStyle = '#c48a68';
    x.lineWidth = 3;
    for (const f of fingers) {
      for (const m of [f.pts[1], f.pts[0]]) {
        const n = [f.dir[1], -f.dir[0]];
        x.beginPath();
        x.moveTo(m[0] - n[0] * f.w * 0.28, m[1] - n[1] * f.w * 0.28);
        x.lineTo(m[0] + n[0] * f.w * 0.28, m[1] + n[1] * f.w * 0.28);
        x.stroke();
      }
    }
    x.strokeStyle = '#f0c9ad';
    for (const f of fingers)
      if (f.cu < 0.7) {
        const t = f.pts[2];
        x.lineWidth = f.w * 0.5;
        x.beginPath();
        x.moveTo(t[0] - f.dir[0] * 16, t[1] - f.dir[1] * 16);
        x.lineTo(t[0] - f.dir[0] * 6, t[1] - f.dir[1] * 6);
        x.stroke();
      }
    x.lineCap = 'butt';
    const cuffEnd = at(W, -48, 0),
      top = at(W, -420, 0);
    x.strokeStyle = '#33475a';
    x.lineWidth = 132;
    path([top, at(W, -44, 0)]);
    x.stroke();
    x.strokeStyle = '#4f6a82';
    x.lineWidth = 124;
    path([top, cuffEnd]);
    x.stroke();
    x.strokeStyle = '#3f566b';
    x.lineWidth = 126;
    path([at(W, -66, 0), cuffEnd]);
    x.stroke();
    const a =
      pose === 'hook'
        ? fingers[1].pts[2]
        : pose === 'flat'
          ? at(W, 128, 0)
          : pose === 'pinch'
            ? [it[0] - d[0] * 8, it[1] - d[1] * 8]
            : it;
    const sf = at(W, -110, 0);
    return {
      canvas: stickerize(c, 7),
      anchor: [a[0] / S, a[1] / S],
      sleeve: { from: [sf[0] / S, sf[1] / S], dir: [-d[0], -d[1]], width: 160 / S },
    };
  }
  // The sleeve leaves the card through its edge; a long strip with the same width, colour and sticker border
  // continues it off screen, so the arm is never cut.
  // 256 texture px across = 160 card px: shadow line, white sticker border, dark outline, cloth. Uniform
  // along its length, so it can stretch.
  function drawSleeve(cloth = '#4f6a82', edge = '#33475a') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const x = c.getContext('2d'),
      k = 1.6,
      band = (h, col) => {
        x.fillStyle = col;
        x.fillRect(128 - h * k, 0, 2 * h * k, 64);
      };
    band(74.5, 'rgba(0,0,0,.6)');
    band(73, '#fbf8f0');
    band(66, edge);
    band(62, cloth);
    return c;
  }
  // Fit a photo into a square power-of-two canvas (for mipmaps) and remap its anchor.
  function fitCard(img, anchor, sleeve) {
    const S = 1024,
      c = document.createElement('canvas');
    c.width = c.height = S;
    const sc = Math.min(S / img.width, S / img.height) * 0.9,
      ox = (S - img.width * sc) / 2,
      oy = (S - img.height * sc) / 2,
      map = ([u, v]) => [(ox + u * img.width * sc) / S, (oy + v * img.height * sc) / S];
    c.getContext('2d').drawImage(img, ox, oy, img.width * sc, img.height * sc);
    // Optional sleeve for a photo whose arm is cut by the frame: from (u,v) where the strip starts, dir in
    // image pixels, width as a fraction of the image width.
    const sv =
      sleeve?.from && sleeve?.dir
        ? {
            from: map(sleeve.from),
            dir: (l => [sleeve.dir[0] / l, sleeve.dir[1] / l])(Math.hypot(...sleeve.dir) || 1),
            width: ((sleeve.width || 0.25) * img.width * sc) / S,
            color: sleeve.color,
          }
        : null;
    return { canvas: stickerize(c, 12), anchor: map(anchor), sleeve: sv };
  }

  /* ── Scene entry point · 장면 진입점 ─────────────────────────────────────────────────────────────
     app.js calls OOSScene.mount(host, options) and gets back an object with dispose().
     app.js 가 mount() 를 부르고, 돌려받은 dispose() 로 정리 */
  window.OOSScene = {
    mount(
      host,
      { projects, onProject, onGallery, getSaved, handImages = null, handStyle = 'paper' },
    ) {
      /* ── Renderer setup · 렌더러 준비 ────────────────────────────────────────────────────────────
         WebGL when available, otherwise the Canvas 2D painter-sort fallback.
         WebGL 이 되면 WebGL, 아니면 Canvas 2D 대체 렌더러 */
      const canvas = host.querySelector('canvas'),
        labelLayer = host.querySelector('.scene-labels'),
        panel = host.querySelector('.scene-panel'),
        status = host.querySelector('.scene-status');
      // Status line: the object or room name in bold, then a plain sentence. No separator characters.
      // 상태 줄: 이름은 굵게, 설명은 평문. 구분 기호를 쓰지 않는다.
      function say(head, text) {
        if (!head) {
          status.textContent = text;
          return;
        }
        const b = document.createElement('strong');
        b.textContent = head;
        status.replaceChildren(b, ' ' + text);
      }
      const gl = canvas.getContext('webgl', {
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: false,
      });
      const ctx = gl ? null : canvas.getContext('2d');
      if (!gl && !ctx) throw Error('3D rendering unavailable');
      host.dataset.renderer = gl ? 'webgl' : 'software';
      const shader = (kind, s) => {
        const sh = gl.createShader(kind);
        gl.shaderSource(sh, s);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
        return sh;
      };
      let prog, vs, fs, U, A;
      if (gl) {
        prog = gl.createProgram();
        vs = shader(gl.VERTEX_SHADER, VS);
        const deriv = gl.getExtension('OES_standard_derivatives');
        fs = shader(
          gl.FRAGMENT_SHADER,
          (deriv
            ? '#extension GL_OES_standard_derivatives : enable\n#define FW(x) fwidth(x)\n#define FLATN normalize(cross(dFdx(vW),dFdy(vW)))\n'
            : '#define FW(x) (x*0.+.02)\n#define FLATN n\n') +
            '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
            FS,
        );
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        U = Object.fromEntries(
          [
            'VP',
            'Pos',
            'Scale',
            'Rot',
            'Axis',
            'Color',
            'LightPos',
            'LightColor',
            'SpotPos',
            'SpotDir',
            'SpotColor',
            'SpotRect',
            'SpotOcc',
            'KeyRect',
            'Night',
            'Pattern',
            'Glow',
            'Highlight',
            'Alpha',
            'Texture',
            'Debug',
            'Shade',
            'View',
            'FaceKind',
            'Yaw',
            'Grid',
            'Face',
            'FacePrev',
            'Scan',
          ].map(n => [n, gl.getUniformLocation(prog, 'u' + n)]),
        );
        A = ['aP', 'aN', 'aUV'].map(n => gl.getAttribLocation(prog, n));
      }
      const meshes = Object.fromEntries(
        [
          'box',
          'sphere',
          'cylinder',
          'plane',
          'head',
          'headLow',
          'hair',
          'frustum',
          'cup',
          'torus',
        ].map(k => [k, geometry(gl, k)]),
      );
      const textures = Object.fromEntries(
        [
          'code',
          'face',
          'poster',
          'map',
          'shader',
          'story',
          'poster2',
          'poster3',
          'notes',
          'sketch',
        ].map(k => [k, makeTexture(gl, k)]),
      );

      /* ── Éliane bust (face/*.js) · 연구실 흉상 모델 ─────────────────────────────────────────────── */
      // Files load lazily from assets/models/eliane/. If the modules are missing, the program fails to
      // compile or a file fails to load, the procedural mannequin takes her place and nothing else changes.
      const F = window.OOSFace;
      let faceAssets = null,
        faceRenderer = null,
        faceFailed = false;
      if (F?.createAssets)
        try {
          faceAssets = F.createAssets(gl);
          if (gl) faceRenderer = F.createRenderer(gl, faceAssets);
        } catch (e) {
          console.warn('[face] renderer unavailable, using the procedural bust:', e.message || e);
          faceAssets?.dispose();
          faceAssets = faceRenderer = null;
        }
      const faceModel = !!faceAssets,
        faceLod = faceModel ? F.createLOD() : null;
      // Placement: uniform scale (base 0.342 m wide); model y −0.218 m is her base, set on the top disc.
      const ELIANE = {
        scale: 3.12,
        minY: -0.218,
        maxY: 0.1313,
        cz: -0.069,
        plinth: 0.995,
        baseW: 0.342,
      };
      ELIANE.y = ELIANE.plinth - ELIANE.minY * ELIANE.scale;
      ELIANE.top = ELIANE.y + ELIANE.maxY * ELIANE.scale;
      ELIANE.pedestal = (() => {
        if (!faceModel) return { block: [1.38, 1.31], plate: [1.26, 1.19], disc: 1.02, top: 0.83 };
        // the lower disc steps out up to 0.19 (as before) but stays inside the plate; only when that step
        // would drop under 0.08 do the plate and block widen
        const top = Math.max(0.83, ELIANE.baseW * ELIANE.scale + 0.08),
          plate = Math.max(1.26, top + 0.14),
          disc = Math.min(top + 0.19, plate - 0.06),
          block = Math.max(1.38, plate + 0.12);
        return { block: [block, block - 0.07], plate: [plate, plate - 0.07], disc, top };
      })();
      meshes.eliane = { a: new Float32Array(0), idx: [] }; // CPU mesh is swapped in once LOD2 loads
      const faceActive = () => faceModel && !faceFailed;
      if (faceModel) {
        faceAssets.onChange(() => {
          const st = ['LOD2', 'LOD1', 'LOD0'].map(faceAssets.state);
          if (
            !faceFailed &&
            !st.includes('ready') &&
            !st.includes('loading') &&
            st.includes('failed')
          ) {
            // No level of detail could load: bring back the procedural mannequin and its title.
            faceFailed = true;
            const p = props.find(q => q.id === 'research-head');
            if (p) Object.assign(p, { title: 'Face Rendering Demo', height: 2.65 });
            if (selected) setPanel();
          }
          dirty = true;
          wake();
        });
        faceAssets.request(gl && remembered?.selected === 'research' ? 'LOD1' : 'LOD2');
      }

      /* ── Objects and the typing screen · 오브젝트 목록과 코드 타이핑 화면 ───────────────────────────────── */
      let objects = [],
        props = [],
        room = null;
      const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];
      const codeCanvas = makeTexture(null, 'code'),
        codeCtx = codeCanvas.getContext('2d');
      if (!gl) textures.code = codeCanvas;
      const codeLines = [
        '// daily graphics lab',
        'vec3 n = normalize(N);',
        'float d = max(0., dot(n,L));',
        'vec3 c = albedo * d;',
        'color = vec4(c, 1.0);',
        '// compile shader',
        '> build succeeded',
        '> rendering frame...',
      ];
      let codeStarted = 0,
        codeStamp = -1;
      function typeCode(now) {
        const active = hover === 'graphics-crt' && !worldState.power['graphics-crt'];
        if (active && !codeStarted) codeStarted = now;
        if (!active) codeStarted = 0;
        const n = active ? Math.floor((now - codeStarted) / 13) : 0,
          total = codeLines.join('\n').length,
          count = Math.min(n, total),
          stamp = active ? count : -1;
        if (stamp === codeStamp) return active && count < total;
        codeStamp = stamp;
        codeCtx.fillStyle = '#102529';
        codeCtx.fillRect(0, 0, 128, 96);
        codeCtx.fillStyle = '#355652';
        codeCtx.fillRect(0, 0, 128, 11);
        codeCtx.font = '7px monospace';
        codeCtx.fillStyle = '#c3d2a5';
        codeCtx.fillText('render.glsl', 5, 8);
        let visible = active
          ? codeLines.join('\n').slice(0, count).split('\n')
          : ['// daily graphics lab', '> ready', '> hover to compile'];
        codeCtx.font = '6px monospace';
        visible.forEach((line, i) => {
          codeCtx.fillStyle = line.startsWith('//')
            ? '#86a9a2'
            : line.startsWith('>')
              ? '#d7d39a'
              : '#b9e6be';
          codeCtx.fillText(line, 4, 22 + i * 9);
        });
        const last = visible[visible.length - 1];
        codeCtx.fillStyle = '#d1e4a6';
        codeCtx.fillRect(
          Math.min(123, 5 + codeCtx.measureText(last).width),
          15 + (visible.length - 1) * 9,
          3,
          7,
        );
        if (gl) {
          gl.bindTexture(gl.TEXTURE_2D, textures.code);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, codeCanvas);
        }
        return active && count < total;
      }

      /* ── Build helpers · 생성 도우미 ─────────────────────────────────────────────────────────────
         add() makes one object; prop() groups objects into one touchable thing.
         add() 는 오브젝트 하나, prop() 은 만질 수 있는 소품 하나로 묶음 */
      function add(kind, x, y, z, w, h, d, color, opt = {}) {
        objects.push({
          kind,
          pos: [x, y, z],
          scale: [w, h, d],
          color: rgb(color),
          rot: opt.rot || 0,
          pattern: opt.pattern || 0,
          glow: opt.glow || 0,
          alpha: opt.alpha ?? 1,
          tex: opt.tex || 'code',
          room: room?.id,
          prop: opt.prop || null,
          axis: opt.axis,
          part: opt.part,
          zb: opt.zb ?? zbias,
        });
        return objects[objects.length - 1];
      }
      // CPU painter sort only: things resting on a big surface (cup on table, mat on desk) are drawn after
      // that surface. WebGL uses the depth buffer and ignores it.
      let zbias = 0;
      const onTop = (fn, b = -0.015) => {
        const k = zbias;
        zbias = b;
        fn();
        zbias = k;
      };
      const box = (...a) => add('box', ...a),
        sphere = (...a) => add('sphere', ...a),
        cyl = (...a) => add('cylinder', ...a);
      function shade(x, z, w, d) {
        for (let i = 0; i < 3; i++)
          add(
            'plane',
            x,
            0.044 + i * 0.001,
            z,
            w * (1 + i * 0.16),
            1,
            d * (1 + i * 0.16),
            '#171a20',
            { alpha: 0.07 },
          );
      }
      function prop(id, title, x, z, w, d, height, build, project, opt = {}) {
        const p = { id, title, room: room.id, x, z, w, d, height, project, ...opt };
        props.push(p);
        const start = objects.length;
        if (!opt.noShade) shade(x, z, w + 0.12, d + 0.12);
        build(x, z);
        for (let i = start; i < objects.length; i++) objects[i].prop = id;
        return p;
      }

      /* ── Prop builders · 소품 생성 함수 ───────────────────────────────────────────────────────────
         Furniture and props. Local front is +z unless a yaw says otherwise.
         가구와 소품, 따로 돌리지 않으면 앞쪽이 +z */
      function lampProp(
        id,
        x,
        z,
        style = 'floor',
        target,
        title = 'Studio light',
        subject = 'the sculpture',
        occ = null, // [x, y, z, radius] of a sphere that casts this light's shadow
      ) {
        if (style === 'studio') {
          const hd = V.norm(V.sub(target, [x, 1.5, z]));
          return prop(id, title, x, z, 0.8, 0.8, 1.75, () => studioLight(x, z, hd), null, {
            action: 'light',
            subject,
            spot: { pos: [x + hd[0] * 0.3, 1.5 + hd[1] * 0.3, z + hd[2] * 0.3], dir: hd, occ },
            pose: 'point',
            touchAt: [0.055, 1.0, 0.055],
            touchY: 1.5,
          });
        }
        return prop(id, 'Floor lamp', x, z, 0.67, 0.67, 1.45, () => lamp(x, z), null, {
          action: 'light',
          pose: 'pinch',
          touchAt: [0.2, 0.79, 0.18],
          chain: true,
          touchY: 1.25,
        });
      }
      function chairProp(id, x, z, col, yaw = Math.PI, pull = 0.38) {
        return prop(id, 'Desk chair', x, z, 0.66, 0.66, 1.3, () => chair(x, z, col, yaw), null, {
          action: 'chair',
          yaw,
          pull,
          front: [Math.sin(yaw), 0, Math.cos(yaw)],
          touchY: 1.26,
          noShade: true,
        });
      }
      function plantProp(id, x, z, kind = 'leafy') {
        return prop(
          id,
          { leafy: 'Potted plant', cactus: 'Cactus', tree: 'Topiary tree', voxel: 'Voxel bonsai' }[
            kind
          ],
          x,
          z,
          0.62,
          0.62,
          kind === 'tree' ? 1.5 : 1.1,
          () => plant(x, z, kind),
          null,
          { action: 'plant', kind, touchY: kind === 'tree' ? 1.3 : 0.9, noShade: true },
        );
      }
      function desk(x, z, w = 1.9, d = 0.88, col = '#8c6344') {
        box(x, 0.87, z, w, 0.12, d, col);
        for (let i of [-1, 1])
          for (let j of [-1, 1])
            box(x + i * (w / 2 - 0.1), 0.42, z + j * (d / 2 - 0.1), 0.1, 0.84, 0.1, '#4c4540');
      }
      function crt(x, z, y = 0.96, tex = 'code', scale = 1) {
        let s = scale;
        box(x, y + 0.07 * s, z, 0.7 * s, 0.12 * s, 0.52 * s, '#33373b');
        box(x, y + 0.42 * s, z, 0.94 * s, 0.65 * s, 0.76 * s, '#bdb8a5');
        box(x, y + 0.44 * s, z + 0.39 * s, 0.8 * s, 0.52 * s, 0.04 * s, '#303b3c');
        box(x, y + 0.44 * s, z + 0.42 * s, 0.7 * s, 0.43 * s, 0.025 * s, '#a9c9b4', {
          pattern: 4,
          tex,
          glow: 0.52,
        });
        box(x + 0.33 * s, y + 0.17 * s, z + 0.4 * s, 0.06 * s, 0.03 * s, 0.03 * s, '#91c571', {
          glow: 0.6,
        });
      }
      function keyboard(x, z, y = 0.95) {
        box(x, y, z, 0.78, 0.055, 0.28, '#b8b6aa');
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 3; j++)
            box(
              x - 0.33 + i * 0.077,
              y + 0.033,
              z - 0.08 + j * 0.075,
              0.057,
              0.018,
              0.055,
              '#55595b',
            );
      }
      // Chair: wooden frame, upholstered seat and back panel. Local front is +z; yaw turns it (default PI
      // faces -z, toward a desk behind it).
      function chair(x, z, col = '#355d63', yaw = Math.PI) {
        const start = objects.length,
          wood = '#514538';
        box(x, 0.45, z, 0.57, 0.06, 0.54, wood);
        box(x, 0.52, z + 0.01, 0.53, 0.09, 0.5, col);
        box(x, 0.535, z + 0.255, 0.5, 0.06, 0.03, col);
        for (let i of [-1, 1]) {
          box(x + i * 0.255, 0.88, z - 0.245, 0.055, 0.8, 0.055, wood);
          for (let j of [-1, 1]) box(x + i * 0.23, 0.21, z + j * 0.2, 0.06, 0.42, 0.06, wood);
          box(x + i * 0.23, 0.13, z, 0.035, 0.035, 0.38, wood);
        }
        box(x, 1.06, z - 0.245, 0.48, 0.36, 0.07, col);
        box(x, 1.255, z - 0.245, 0.58, 0.05, 0.08, wood);
        for (const o of objects.slice(start)) {
          let dx = o.pos[0] - x,
            dz = o.pos[2] - z;
          o.pos[0] = x + Math.cos(yaw) * dx + Math.sin(yaw) * dz;
          o.pos[2] = z - Math.sin(yaw) * dx + Math.cos(yaw) * dz;
          o.rot += yaw;
        }
      }
      function coffeeTable(x, z) {
        box(x, 0.43, z, 1.65, 0.1, 0.92, '#a16b46');
        box(x, 0.375, z, 1.55, 0.03, 0.82, '#8a5a3b');
        for (let i of [-1, 1])
          for (let j of [-1, 1]) box(x + i * 0.66, 0.2, z + j * 0.34, 0.09, 0.4, 0.09, '#634533');
        box(x, 0.12, z, 1.36, 0.03, 0.72, '#8d5c3c');
        box(x - 0.25, 0.15, z + 0.05, 0.5, 0.03, 0.36, '#c9b48a');
        box(x - 0.22, 0.18, z + 0.02, 0.46, 0.025, 0.33, '#5f7f86');
        box(x + 0.35, 0.16, z - 0.08, 0.3, 0.05, 0.22, '#a84f3f');
      }
      // Capture camera aimed at (tx,tz): click takes a photo (shutter, flash, recoil) and a print pops out of
      // the top and lands on the floor toward you.
      function cameraProp(id, title, x, z, tx, tz) {
        const yaw = Math.atan2(tx - x, tz - z);
        return prop(
          id,
          title,
          x,
          z,
          0.72,
          0.72,
          1.5,
          () => {
            const first = objects.length;
            cyl(x, 0.58, z, 0.1, 1.12, 0.1, '#353c44');
            for (let i = 0; i < 3; i++) {
              let t = (i * 2 * Math.PI) / 3;
              box(
                x + Math.sin(t) * 0.22,
                0.1,
                z + Math.cos(t) * 0.22,
                0.12,
                0.19,
                0.47,
                '#444953',
                { rot: t },
              );
            }
            box(x, 1.23, z, 0.44, 0.3, 0.32, '#343941', { part: 'body' });
            box(x, 1.23, z + 0.2, 0.21, 0.2, 0.12, '#141e25', { part: 'body' });
            box(x, 1.23, z + 0.27, 0.13, 0.13, 0.025, '#6ca1af', { glow: 0.35, part: 'lens' });
            box(x + 0.17, 1.39, z, 0.08, 0.035, 0.06, '#d05242', { glow: 0.5, part: 'tally' });
            box(x - 0.08, 1.43, z + 0.02, 0.16, 0.08, 0.1, '#2a2e33', { part: 'body' });
            box(x - 0.08, 1.43, z + 0.072, 0.13, 0.05, 0.012, '#f4f1e6', {
              glow: 0.2,
              part: 'flash',
            });
            box(x + 0.1, 1.39, z - 0.06, 0.06, 0.03, 0.06, '#9aa0a6', { part: 'body' });
            for (let k = 0; k < 3; k++) {
              const a = box(x, 1.4, z, 0.2, 0.008, 0.24, '#fbfaf4', { part: 'photo' }),
                b = add('plane', x, 1.4, z, 0.17, 1, 0.17, '#ffffff', {
                  pattern: 4,
                  tex: ['face', 'sketch', 'notes'][k],
                  part: 'photo',
                });
              a.k = b.k = k;
              a.dy = 0;
              b.dy = 0.0055;
            }
            for (const o of objects.slice(first)) rotY(o, x, z, yaw);
          },
          null,
          {
            action: 'camera',
            yaw,
            front: [Math.sin(yaw), 0, Math.cos(yaw)],
            btn: [
              x + Math.cos(yaw) * 0.1 - Math.sin(yaw) * 0.06,
              1.41,
              z - Math.sin(yaw) * 0.1 - Math.cos(yaw) * 0.06,
            ],
            aim: [tx, 1.5, tz],
            touchY: 1.42,
            noShade: true,
          },
        );
      }
      // Drawer contents by theme, in the drawer's local frame (front +z). Each tray holds things that belong
      // to its room.
      function drawerFill(theme, i, cx, y, cz, tw, td) {
        const pick = a => a[i % a.length];
        if (theme === 'swatches') {
          if (i % 2 === 0) {
            const pal = ['#c4573f', '#d8a94a', '#6f9a6a', '#3f7a8c', '#59466f', '#e6dccb'];
            pal.forEach((c, k) =>
              box(cx - tw * 0.42 + k * tw * 0.168, y + 0.008, cz, tw * 0.14, 0.016, td * 0.55, c),
            );
          } else {
            cyl(cx - tw * 0.25, y + 0.03, cz, 0.1, 0.06, 0.1, '#9ab6b0');
            cyl(cx, y + 0.03, cz - 0.05, 0.1, 0.06, 0.1, '#d6b35c');
            box(cx + tw * 0.28, y + 0.015, cz + 0.04, tw * 0.3, 0.03, td * 0.5, '#f0ebe0');
          }
          return;
        }
        if (theme === 'markers') {
          if (i === 0) {
            for (let k = 0; k < 8; k++)
              sphere(
                cx - tw * 0.34 + (k % 4) * tw * 0.23,
                y + 0.03,
                cz - 0.07 + (k >> 2) * 0.14,
                0.055,
                0.055,
                0.055,
                '#eef3ee',
                { glow: 0.12 },
              );
          } else {
            add('torus', cx - tw * 0.2, y + 0.02, cz, 0.26, 0.26, 0.3, '#30383d', { axis: RX });
            box(cx + tw * 0.22, y + 0.012, cz, 0.12, 0.024, 0.09, '#2f4d6b');
            box(cx + tw * 0.22, y + 0.03, cz + 0.01, 0.1, 0.012, 0.07, '#d9a441');
          }
          return;
        }
        if (theme === 'tools') {
          if (i === 0) {
            cyl(cx - tw * 0.05, y + 0.03, cz, 0.06, tw * 0.36, 0.06, '#c4573f', { axis: RZ });
            cyl(cx + tw * 0.25, y + 0.02, cz, 0.022, tw * 0.32, 0.022, '#b8bcbc', { axis: RZ });
            for (let k = 0; k < 4; k++)
              cyl(cx - tw * 0.3 + k * 0.07, y + 0.012, cz + 0.12, 0.05, 0.024, 0.05, '#8f9696');
          } else if (i === 1) {
            box(cx - tw * 0.2, y + 0.04, cz, 0.16, 0.08, 0.16, '#e0b83f');
            box(cx + tw * 0.2, y + 0.02, cz + 0.02, tw * 0.32, 0.04, td * 0.4, '#6a6f6c');
          } else {
            add('torus', cx, y + 0.03, cz, 0.24, 0.24, 0.4, '#d8cba8', { axis: RX });
            box(cx + tw * 0.3, y + 0.015, cz - 0.05, 0.12, 0.03, 0.18, '#3e7657');
          }
          return;
        }
        if (i % 3 === 0) {
          box(cx - tw * 0.08, y + 0.02, cz, tw * 0.6, 0.04, td * 0.7, '#ece6d6');
          box(cx + tw * 0.34, y + 0.04, cz - 0.05, 0.1, 0.08, 0.12, '#3e5b6b');
        } else if (i % 3 === 1) {
          ['#d8a94a', '#c4573f', '#3f7a8c', '#5b6b3c'].forEach((c, k) =>
            cyl(cx - tw * 0.05, y + 0.014, cz - 0.09 + k * 0.055, 0.028, tw * 0.62, 0.028, c, {
              axis: RZ,
            }),
          );
          box(cx + tw * 0.36, y + 0.018, cz + 0.08, 0.08, 0.035, 0.05, '#e48c8c');
        } else {
          add('torus', cx - tw * 0.18, y + 0.03, cz, 0.2, 0.2, 0.36, '#d9c48c', { axis: RX });
          box(cx + tw * 0.2, y + 0.02, cz + 0.02, 0.13, 0.04, 0.13, '#efd65a');
        }
      }
      // Cabinet with sliding drawers: a hollow carcass, each drawer a front, pull, tray and contents. yaw
      // turns the front (+z) toward +x at PI/2.
      function cabinetProp(
        id,
        title,
        x,
        z,
        w,
        h,
        yaw = 0,
        n = 3,
        theme = 'office',
        col = '#666a68',
        front = '#a5a79b',
      ) {
        const D = 0.54,
          f = [Math.round(Math.sin(yaw) * 1e6) / 1e6, 0, Math.round(Math.cos(yaw) * 1e6) / 1e6],
          ch = (h - 0.15) / n,
          side = Math.abs(f[0]) > 0.5;
        return prop(
          id,
          title,
          x,
          z,
          side ? D + 0.08 : w + 0.04,
          side ? w + 0.04 : D + 0.08,
          h,
          () => {
            const start = objects.length;
            box(x, 0.03, z - 0.03, w - 0.1, 0.06, D - 0.1, '#3a3d3c');
            for (const i of [-1, 1])
              box(x + i * (w / 2 - 0.02), (h + 0.06) / 2, z, 0.04, h - 0.06, D, col);
            box(x, h - 0.02, z + 0.005, w + 0.02, 0.04, D + 0.02, '#7b7f7b');
            box(x, 0.08, z, w - 0.08, 0.04, D, col);
            box(x, (h + 0.06) / 2, z - D / 2 + 0.02, w - 0.08, h - 0.06, 0.04, col);
            for (let i = 0; i < n; i++) {
              const y0 = 0.1 + i * ch;
              if (i) box(x, y0, z + 0.02, w - 0.08, 0.012, D - 0.06, col);
              const first = objects.length;
              box(x, y0 + ch / 2, z + D / 2 - 0.0175, w - 0.1, ch - 0.03, 0.035, front, {
                part: 'front',
              });
              box(
                x,
                y0 + ch * 0.62,
                z + D / 2 + 0.03,
                Math.min(0.34, w * 0.42),
                0.03,
                0.03,
                '#454e4e',
                { part: 'front' },
              );
              for (const k of [-1, 1])
                box(
                  x + k * Math.min(0.15, w * 0.19),
                  y0 + ch * 0.62,
                  z + D / 2 + 0.01,
                  0.03,
                  0.03,
                  0.03,
                  '#454e4e',
                  { part: 'front' },
                );
              box(x, y0 + 0.025, z - 0.03, w - 0.16, 0.012, D - 0.12, '#cfc6b0');
              for (const k of [-1, 1])
                box(
                  x + k * (w / 2 - 0.085),
                  y0 + ch * 0.28,
                  z - 0.03,
                  0.012,
                  ch * 0.42,
                  D - 0.12,
                  '#b9b09a',
                );
              box(x, y0 + ch * 0.28, z - D / 2 + 0.09, w - 0.16, ch * 0.42, 0.012, '#b9b09a');
              onTop(() => drawerFill(theme, i, x, y0 + 0.031, z - 0.03, w - 0.2, D - 0.16), -0.006);
              for (let k = first; k < objects.length; k++) objects[k].drawer = i;
            }
            if (yaw) for (const o of objects.slice(start)) rotY(o, x, z, yaw);
          },
          null,
          { action: 'drawer', front: f, n, ch, base: 0.1, depth: D, noShade: true },
        );
      }
      function couch(x, z, w = 2.7, col = '#426e65') {
        box(x, 0.32, z, w, 0.44, 0.92, col);
        box(x, 0.83, z - 0.4, w, 0.75, 0.18, col);
        for (let i of [-1, 1]) box(x + i * (w / 2 - 0.1), 0.64, z, 0.2, 0.59, 0.96, col);
        for (let i of [-1, 0, 1]) {
          box(
            x + (i * (w - 0.46)) / 3,
            0.6,
            z + 0.04,
            (w - 0.46) / 3 - 0.025,
            0.16,
            0.68,
            '#6f8975',
          );
          box(
            x + (i * (w - 0.46)) / 3,
            0.91,
            z - 0.28,
            (w - 0.46) / 3 - 0.04,
            0.44,
            0.16,
            '#63816e',
          );
        }
        for (let i of [-1, 1])
          for (let j of [-1, 1])
            box(x + i * (w / 2 - 0.16), 0.1, z + j * 0.32, 0.13, 0.19, 0.13, '#54453a');
      }
      // Floor lamp: weighted base, brass stem, tapered linen shade with a pull chain hanging below its rim.
      function lamp(x, z, y = 0) {
        cyl(x, y + 0.03, z, 0.46, 0.06, 0.46, '#3f382c');
        cyl(x, y + 0.08, z, 0.3, 0.05, 0.3, '#524837');
        cyl(x, y + 0.6, z, 0.05, 1.04, 0.05, '#a08a58');
        sphere(x, y + 0.7, z, 0.08, 0.06, 0.08, '#7d6a44');
        sphere(x, y + 1.08, z, 0.2, 0.14, 0.2, '#fff0c8', { glow: 0.95 });
        add('frustum', x, y + 1.2, z, 0.76, 0.38, 0.76, '#e5cb91', { glow: 0.6 });
        cyl(x, y + 1.395, z, 0.47, 0.012, 0.47, '#c9ad72', { glow: 0.35 });
        sphere(x, y + 1.43, z, 0.07, 0.06, 0.07, '#a08a58');
        cyl(x + 0.2, y + 0.9, z + 0.18, 0.012, 0.2, 0.012, '#8a7a55', { part: 'chain' });
        sphere(x + 0.2, y + 0.79, z + 0.18, 0.05, 0.05, 0.05, '#c4ab70', { part: 'chain' });
      }
      // Studio light: tripod, stem and a spot head aimed at the desk; the switch sits on the stem.
      function studioLight(x, z, hd) {
        for (let i = 0; i < 3; i++) {
          const t = (i * 2 * Math.PI) / 3 + 0.4,
            d = [-Math.cos(t) * 0.32, 0.6, -Math.sin(t) * 0.32],
            l = Math.hypot(...d),
            u = d.map(v => v / l);
          cyl(x + Math.cos(t) * 0.16, 0.3, z + Math.sin(t) * 0.16, 0.035, l, 0.035, '#2f3337', {
            axis: axisRot([u[2], 0, -u[0]], Math.acos(u[1])),
          });
        }
        cyl(x, 1.0, z, 0.045, 0.86, 0.045, '#3b4045');
        box(x + 0.055, 1.0, z + 0.055, 0.06, 0.09, 0.05, '#c4573f');
        const ax = axisRot([hd[2], 0, -hd[0]], Math.acos(hd[1])),
          h = [x + hd[0] * 0.12, 1.5 + hd[1] * 0.12, z + hd[2] * 0.12];
        cyl(h[0], h[1], h[2], 0.3, 0.36, 0.3, '#2b2f33', { axis: ax });
        sphere(x - hd[0] * 0.08, 1.5 - hd[1] * 0.08, z - hd[2] * 0.08, 0.22, 0.22, 0.22, '#2b2f33');
        cyl(
          h[0] + hd[0] * 0.18,
          h[1] + hd[1] * 0.18,
          h[2] + hd[2] * 0.18,
          0.26,
          0.02,
          0.26,
          '#fff3cf',
          { axis: ax, glow: 1.0 },
        );
        for (const s of [-1, 1])
          box(
            h[0] + hd[0] * 0.2 + s * 0.17 * hd[2],
            h[1] + hd[1] * 0.2 + 0.02,
            h[2] + hd[2] * 0.2 - s * 0.17 * hd[0],
            0.03,
            0.26,
            0.18,
            '#22262a',
            { axis: ax },
          );
        cyl(x, 1.43, z, 0.09, 0.06, 0.09, '#3b4045');
      }
      // Small toys that make the rooms feel lived in.
      function duckProp(id, x, z) {
        return prop(
          id,
          'Rubber duck',
          x,
          z,
          0.24,
          0.24,
          1.2,
          () => {
            sphere(x, 1.01, z, 0.2, 0.15, 0.24, '#f2c230');
            sphere(x, 1.13, z + 0.06, 0.13, 0.13, 0.13, '#f2c230');
            box(x, 1.12, z + 0.135, 0.07, 0.025, 0.06, '#e2752c');
            for (const s of [-1, 1])
              sphere(x + s * 0.045, 1.16, z + 0.115, 0.022, 0.022, 0.022, '#1d1f22');
            sphere(x, 1.04, z - 0.12, 0.07, 0.06, 0.06, '#f2c230');
          },
          null,
          { action: 'duck', rest: 0.99, minY: 0.93, touchY: 1.2, noShade: true },
        );
      }
      function teapotProp(id, x, y, z) {
        return prop(
          id,
          'Teapot',
          x,
          z,
          0.5,
          0.32,
          y + 0.42,
          () => {
            sphere(x, y + 0.14, z, 0.3, 0.26, 0.3, '#4f8790');
            cyl(x, y + 0.02, z, 0.18, 0.03, 0.18, '#3e6f77');
            cyl(x, y + 0.27, z, 0.15, 0.03, 0.15, '#5f9aa3', { part: 'lid' });
            sphere(x, y + 0.305, z, 0.05, 0.04, 0.05, '#e8dcc0', { part: 'lid' });
            const sd = V.norm([0.7, 0.7, 0]);
            cyl(x + 0.2, y + 0.2, z, 0.05, 0.2, 0.05, '#4f8790', {
              axis: axisRot([0, 0, 1], -Math.atan2(sd[0], sd[1])),
            });
            add('torus', x - 0.17, y + 0.15, z, 0.2, 0.22, 0.4, '#3e6f77');
            for (let i = 0; i < 3; i++) {
              const o = sphere(x + 0.28, y + 0.32, z, 0.06, 0.06, 0.06, '#f4f1ea', {
                alpha: 0.2,
                part: 'puff',
              });
              o.k = i;
            }
            onTop(() => {
              cyl(x + 0.42, y + 0.008, z + 0.04, 0.2, 0.016, 0.2, '#e9e2d0');
              add('cup', x + 0.42, y + 0.06, z + 0.04, 0.13, 0.1, 0.13, '#e9e2d0');
              cyl(x + 0.42, y + 0.1, z + 0.04, 0.105, 0.006, 0.105, '#9b5a2e');
              add('torus', x + 0.5, y + 0.06, z + 0.04, 0.07, 0.08, 0.2, '#e9e2d0');
            });
          },
          null,
          {
            action: 'teapot',
            minY: y,
            spout: [x + 0.28, y + 0.3, z],
            touchY: y + 0.33,
            noShade: true,
          },
        );
      }
      function clockProp(id, x, y) {
        return prop(
          id,
          'Wall clock',
          x,
          0.23,
          0.66,
          0.18,
          y + 0.4,
          () => {
            cyl(x, y, 0.165, 0.62, 0.05, 0.62, '#3b332c', { axis: RX });
            cyl(x, y, 0.192, 0.54, 0.012, 0.54, '#f1e8d2', { axis: RX });
            onTop(() => {
              for (let i = 0; i < 12; i++) {
                const a = (i * Math.PI) / 6,
                  l = i % 3 ? 0.03 : 0.06;
                box(
                  x + Math.sin(a) * 0.23,
                  y + Math.cos(a) * 0.23,
                  0.2,
                  0.012,
                  l,
                  0.006,
                  '#3b332c',
                  { axis: axisRot([0, 0, 1], -a) },
                );
              }
              for (const [k, l, w, c] of [
                ['h', 0.13, 0.022, '#2b2520'],
                ['m', 0.2, 0.014, '#2b2520'],
                ['s', 0.22, 0.006, '#c4473a'],
              ]) {
                const o = box(
                  x,
                  y + l / 2 - 0.02,
                  k === 's' ? 0.214 : k === 'm' ? 0.21 : 0.206,
                  w,
                  l,
                  0.005,
                  c,
                  { part: 'hand' },
                );
                o.hk = k;
              }
              cyl(x, y, 0.218, 0.04, 0.01, 0.04, '#c4473a', { axis: RX });
            });
            box(x, y - 0.51, 0.17, 0.012, 0.26, 0.01, '#b08a45', { part: 'pend' });
            cyl(x, y - 0.66, 0.175, 0.09, 0.015, 0.09, '#c9a24f', { axis: RX, part: 'pend' });
          },
          null,
          {
            action: 'clock',
            surface: 'wall',
            minY: y - 0.75,
            touchY: y,
            center: [x, y, 0.22],
            noShade: true,
          },
        );
      }
      // Investigation board (reference 03): photos, notes, pins and red string, static decor.
      function evidenceBoard(x, y, k = 1) {
        box(x, y, 0.16, 1.1 * k, 0.76 * k, 0.04, '#7a5a3a');
        box(x, y, 0.185, 1.0 * k, 0.66 * k, 0.012, '#b88d5d', { pattern: 1 });
        const pins = [];
        onTop(() => {
          for (const [dx, dy, w, h, c, t] of [
            [-0.33, 0.17, 0.22, 0.16, '#ffffff', 'face'],
            [0.02, 0.2, 0.18, 0.22, '#f1e7a7'],
            [0.33, 0.14, 0.24, 0.17, '#ffffff', 'face'],
            [-0.25, -0.16, 0.2, 0.16, '#e8eef0'],
            [0.12, -0.13, 0.22, 0.17, '#ffffff', 'notes'],
            [0.38, -0.2, 0.13, 0.13, '#f7c6c0'],
          ]) {
            box(
              x + dx * k,
              y + dy * k,
              0.196,
              w * k,
              h * k,
              0.004,
              c,
              t ? { pattern: 4, tex: t } : {},
            );
            const py = y + (dy + h / 2 - 0.025) * k;
            pins.push([x + dx * k, py]);
            sphere(x + dx * k, py, 0.205, 0.022, 0.022, 0.022, '#c43c33');
          }
          for (const [a, b] of [
            [0, 1],
            [1, 2],
            [0, 3],
            [3, 4],
            [4, 2],
            [4, 5],
          ]) {
            const [ax, ay] = pins[a],
              [bx, by] = pins[b],
              dx = bx - ax,
              dy = by - ay,
              L = Math.hypot(dx, dy);
            box((ax + bx) / 2, (ay + by) / 2, 0.21, 0.006, L, 0.003, '#c3342c', {
              axis: axisRot([0, 0, 1], Math.atan2(-dx, dy)),
            });
          }
        });
      }
      // Microcontroller board wired to a breadboard with an LED that blinks while the room is open.
      function circuitKit(id, x, z) {
        const bx = x + 0.34,
          bz = z - 0.17;
        return prop(
          id,
          'Arduino kit',
          x + 0.15,
          z - 0.08,
          0.72,
          0.42,
          1.02,
          () =>
            onTop(() => {
              box(x, 0.938, z, 0.24, 0.014, 0.17, '#1d7a8c');
              box(x + 0.01, 0.95, z + 0.01, 0.08, 0.012, 0.028, '#202326');
              for (const s of [-1, 1]) box(x, 0.952, z + s * 0.072, 0.19, 0.016, 0.014, '#18191b');
              box(x - 0.13, 0.957, z - 0.035, 0.05, 0.03, 0.042, '#b9bec2');
              box(x - 0.125, 0.955, z + 0.045, 0.04, 0.026, 0.04, '#18191b');
              box(x + 0.06, 0.948, z - 0.035, 0.014, 0.008, 0.012, '#7bd86f', { glow: 0.9 });
              const L = box(x + 0.06, 0.948, z - 0.012, 0.014, 0.008, 0.012, '#ffae3b', {
                glow: 0.2,
                part: 'blink',
              });
              box(bx, 0.94, bz, 0.34, 0.02, 0.2, '#f1efe8');
              for (const s of [-1, 1]) {
                box(bx, 0.951, bz + s * 0.088, 0.32, 0.002, 0.004, '#d44a3c');
                box(bx, 0.951, bz + s * 0.072, 0.32, 0.002, 0.004, '#3e66c4');
              }
              box(bx, 0.951, bz, 0.32, 0.002, 0.012, '#cfccc2');
              [
                ['#ff4a3a', 0],
                ['#ffc23a', 1],
                ['#5fe06a', 2],
              ].forEach(([c, k]) => {
                const o = sphere(bx + 0.03 + k * 0.05, 0.975, bz - 0.03, 0.03, 0.04, 0.03, c, {
                  glow: 0.15,
                  part: 'chase',
                });
                o.k = k;
                box(bx + 0.03 + k * 0.05, 0.953, bz - 0.03, 0.002, 0.012, 0.002, '#c9c9c9');
              });
              cyl(bx - 0.115, 0.968, bz - 0.045, 0.05, 0.03, 0.05, '#1d1e20');
              cyl(bx - 0.115, 0.984, bz - 0.045, 0.012, 0.003, 0.012, '#55585c');
              box(bx - 0.05, 0.955, bz + 0.03, 0.07, 0.012, 0.014, '#d9b27a');
              for (const [c, o] of [
                ['#a33', -0.02],
                ['#333', 0.0],
                ['#d90', 0.02],
              ])
                box(bx - 0.05 + o, 0.955, bz + 0.03, 0.006, 0.014, 0.016, c);
              box(bx + 0.11, 0.958, bz + 0.04, 0.04, 0.018, 0.04, '#2b2d30');
              cyl(bx + 0.11, 0.97, bz + 0.04, 0.022, 0.01, 0.022, '#c4573f', { part: 'btn' });
              for (const [c, ax, az, ex, ez] of [
                ['#d23c32', x + 0.03, z + 0.072, bx - 0.12, bz + 0.088],
                ['#2d2f33', x + 0.06, z + 0.072, bx - 0.12, bz + 0.072],
                ['#f0c23a', x + 0.09, z - 0.072, bx + 0.02, bz - 0.02],
                ['#3e7ad1', x - 0.02, z - 0.072, bx - 0.02, bz + 0.03],
              ]) {
                const dx = ex - ax,
                  dz = ez - az,
                  l = Math.hypot(dx, dz),
                  yaw = Math.atan2(dx, dz);
                for (const [t0, t1, h0, h1] of [
                  [0, 0.5, 0.958, 0.99],
                  [0.5, 1, 0.99, 0.955],
                ]) {
                  const mx = ax + (dx * (t0 + t1)) / 2,
                    mz = az + (dz * (t0 + t1)) / 2,
                    seg = l / 2,
                    dh = h1 - h0,
                    len = Math.hypot(seg, dh);
                  box(mx, (h0 + h1) / 2, mz, 0.008, 0.008, len, c, {
                    rot: yaw,
                    axis: axisRot([1, 0, 0], -Math.atan2(dh, seg)),
                  });
                }
              }
            }),
          null,
          {
            action: 'arduino',
            btn: [bx + 0.11, 0.985, bz + 0.04],
            minY: 0.93,
            touchY: 1.1,
            noShade: true,
          },
        );
      }
      function bookcase(x, z, w = 1.65, h = 2.2) {
        box(x, h / 2, z, w, h, 0.4, '#664738');
        for (let j = 0; j < 4; j++) {
          let y = 0.18 + (j * (h - 0.26)) / 4;
          box(x, y, z + 0.22, w - 0.1, 0.07, 0.38, '#b48a62');
          for (let i = 0; i < 7; i++) {
            let hh = 0.24 + ((i * 7 + j * 3) % 5) * 0.035;
            box(
              x - w / 2 + 0.17 + (i * (w - 0.25)) / 7,
              y + 0.04 + hh / 2,
              z + 0.23,
              0.1,
              hh,
              0.27,
              ['#ae5445', '#d3b679', '#6f8a7d', '#c7c1ac', '#4c6a7b'][i % 5],
            );
          }
        }
      }
      // Potted plants: four kinds, all spin a full turn on click and bloom (parts tagged 'bloom' grow out of
      // their origin o.bo). Deliberately a little absurd.
      function bloomPart(o, origin) {
        o.part = 'bloom';
        o.bo = origin;
        return o;
      }
      function flower(x, y, z, r, petal, center, tilt = 0) {
        const o = [x, y, z];
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          bloomPart(
            sphere(
              x + Math.cos(a) * r * 0.55,
              y,
              z + Math.sin(a) * r * 0.55,
              r * 0.7,
              r * 0.22,
              r * 0.42,
              petal,
              { rot: -a },
            ),
            o,
          );
        }
        bloomPart(sphere(x, y + r * 0.08, z, r * 0.42, r * 0.3, r * 0.42, center), o);
      }
      function plant(x, z, kind = 'leafy') {
        if (kind === 'cactus') {
          box(x, 0.16, z, 0.4, 0.32, 0.4, '#e9e4d8');
          box(x, 0.325, z, 0.44, 0.03, 0.44, '#d8d2c4');
          cyl(x, 0.343, z, 0.34, 0.008, 0.34, '#a98a5e');
          cyl(x, 0.62, z, 0.22, 0.58, 0.22, '#5f9a5a');
          sphere(x, 0.91, z, 0.22, 0.18, 0.22, '#5f9a5a');
          for (const [s, h, l] of [
            [-1, 0.62, 0.16],
            [1, 0.74, 0.13],
          ]) {
            box(x + s * 0.16, h, z, 0.14, 0.09, 0.09, '#5f9a5a');
            cyl(x + s * 0.24, h + l / 2 + 0.02, z, 0.12, l + 0.06, 0.12, '#5f9a5a');
            sphere(x + s * 0.24, h + l + 0.05, z, 0.12, 0.1, 0.12, '#5f9a5a');
          }
          for (let i = 0; i < 14; i++) {
            const a = i * 2.4,
              h = 0.4 + ((i * 0.037) % 0.5);
            sphere(
              x + Math.cos(a) * 0.112,
              h,
              z + Math.sin(a) * 0.112,
              0.018,
              0.018,
              0.018,
              '#e8e3c8',
            );
          }
          flower(x, 1.0, z, 0.13, '#e86a92', '#f3d36b');
          flower(x - 0.24, 0.84, z, 0.08, '#f29bb5', '#f3d36b');
          return;
        }
        if (kind === 'tree') {
          cyl(x, 0.17, z, 0.38, 0.34, 0.38, '#3f6f8c');
          cyl(x, 0.345, z, 0.42, 0.03, 0.42, '#5583a0');
          cyl(x, 0.366, z, 0.3, 0.01, 0.3, '#4b3a2a');
          cyl(x, 0.66, z, 0.06, 0.62, 0.06, '#6b4a33');
          for (const [dx, dy, dz, r] of [
            [0, 1.12, 0, 0.56],
            [-0.17, 0.98, 0.08, 0.36],
            [0.18, 1.0, -0.06, 0.38],
            [0.02, 1.33, 0.02, 0.36],
          ]) {
            const o = sphere(x + dx, dy, z + dz, r, r * 0.92, r, dy > 1.2 ? '#6c9b4f' : '#5a8a43');
            o.part = 'foliage';
            o.sway = 0.6;
          }
          for (const [dx, dy, dz] of [
            [0.2, 1.15, 0.18],
            [-0.22, 1.05, 0.17],
            [0.05, 1.32, 0.22],
            [0.27, 0.95, -0.05],
            [-0.12, 1.25, -0.2],
          ]) {
            bloomPart(sphere(x + dx, dy, z + dz, 0.09, 0.09, 0.09, '#d2453a'), [
              x + dx,
              dy,
              z + dz,
            ]);
            bloomPart(box(x + dx, dy + 0.055, z + dz, 0.012, 0.04, 0.012, '#5b3a24'), [
              x + dx,
              dy,
              z + dz,
            ]);
          }
          return;
        }
        if (kind === 'voxel') {
          box(x, 0.13, z, 0.42, 0.26, 0.42, '#59616b');
          box(x, 0.27, z, 0.46, 0.03, 0.46, '#6d7680');
          box(x, 0.292, z, 0.36, 0.01, 0.36, '#4b3a2a');
          for (const [dx, dy, dz] of [
            [0, 0.36, 0],
            [0.04, 0.44, 0],
            [0.08, 0.52, 0.02],
            [0.06, 0.6, 0.04],
            [0, 0.68, 0.04],
            [-0.06, 0.74, 0.02],
          ])
            box(x + dx, dy, z + dz, 0.08, 0.08, 0.08, '#6b4a33');
          for (const [dx, dy, dz, c] of [
            [-0.14, 0.84, 0, 0],
            [-0.06, 0.86, 0.08, 1],
            [-0.06, 0.9, -0.06, 0],
            [0.02, 0.84, 0.02, 1],
            [-0.2, 0.78, 0.06, 1],
            [0.06, 0.7, 0.14, 0],
            [0.12, 0.66, 0.08, 1],
            [-0.12, 0.94, 0.04, 0],
          ]) {
            const o = box(x + dx, dy, z + dz, 0.1, 0.1, 0.1, c ? '#4fa58f' : '#3f8f7a');
            o.part = 'foliage';
            o.sway = 0.4;
          }
          for (const [dx, dy, dz] of [
            [-0.1, 1.0, 0.06],
            [0.08, 0.78, 0.2],
            [-0.24, 0.86, 0.1],
            [0.16, 0.74, 0.04],
          ])
            bloomPart(box(x + dx, dy, z + dz, 0.07, 0.07, 0.07, '#ff7ab8', { glow: 0.7 }), [
              x + dx,
              dy - 0.04,
              z + dz,
            ]);
          return;
        }
        add('cup', x, 0.2, z, 0.4, 0.4, 0.4, '#a95d43');
        add('torus', x, 0.395, z, 0.46, 0.46, 0.24, '#b8694c', { axis: RX });
        cyl(x, 0.355, z, 0.34, 0.02, 0.34, '#4b3a2a');
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4,
            tilt = 0.25 + (0.5 * ((i * 5) % 4)) / 3,
            len = 0.42 + (0.14 * ((i * 3) % 3)) / 2,
            dir = [Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a)];
          const o = add(
            'sphere',
            x + dir[0] * len * 0.5,
            0.37 + dir[1] * len * 0.5,
            z + dir[2] * len * 0.5,
            0.15,
            len,
            0.05,
            i % 3 ? '#567b49' : '#6c9157',
            { axis: axisRot([dir[2], 0, -dir[0]], tilt), part: 'foliage' },
          );
          o.sway = 0.7 + (0.6 * ((i * 7) % 5)) / 4;
        }
        bloomPart(cyl(x, 0.82, z, 0.025, 0.5, 0.025, '#4f7a3c'), [x, 0.57, z]);
        flower(x, 1.08, z, 0.2, '#f1d04f', '#b8572f');
      }

      /* ── Walls · 벽 ────────────────────────────────────────────────────────────────────────── */
      // The software painter sorts whole faces by their mean depth, so one long wall face would paint over
      // everything standing against it; there the wall is built from ~1 m pieces.
      function wall(x, z, w, d, h, col) {
        const n = gl ? 1 : Math.max(1, Math.round(Math.max(w, d))),
          along = w >= d;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n - 0.5,
            cx = along ? x + t * w : x,
            cz = along ? z : z + t * d,
            sw = along ? w / n : w,
            sd = along ? d : d / n;
          box(cx, h / 2, cz, sw, h, sd, col, { pattern: 5 });
          const ov = n === 1 ? 0.012 : 0;
          box(
            cx,
            h - 0.03,
            cz,
            sw + (along ? ov : 0.018),
            0.055,
            sd + (along ? 0.018 : ov),
            '#d0b89a',
          );
          box(cx, 0.13, cz, sw + (along ? ov : 0.025), 0.18, sd + (along ? 0.025 : ov), '#5b4b42');
        }
        /* trims run a few mm past the wall ends so their end faces never share a plane with the wall's */ if (
          n > 1
        )
          for (const s of [-1, 1]) {
            const ex = along ? x + (s * w) / 2 : x,
              ez = along ? z : z + (s * d) / 2;
            box(
              ex,
              h - 0.03,
              ez,
              along ? 0.018 : w + 0.018,
              0.055,
              along ? d + 0.018 : 0.018,
              '#d0b89a',
            );
            box(
              ex,
              0.13,
              ez,
              along ? 0.025 : w + 0.025,
              0.18,
              along ? d + 0.025 : 0.025,
              '#5b4b42',
            );
          }
      }
      for (const r of plans) {
        room = r;
        const [x0, z0, x1, z1] = r.rect,
          x = (x0 + x1) / 2,
          z = (z0 + z1) / 2,
          w = x1 - x0,
          d = z1 - z0;
        box(x, -0.23, z, w, 0.46, d, '#48464a');
        box(x, 0.012, z, w - 0.035, 0.038, d - 0.035, r.floor, { pattern: r.pattern });
        wall(x, z0 + 0.07, w, 0.14, 1.83, r.wall); // low rear set wall, front open
        if (r.id === 'design' || r.id === 'development' || r.id === 'living')
          wall(x0 + 0.07, z, 0.14, d, 1.83, r.wall);
        // perimeter plinth edge and exposed front edge
        box(x, -0.18, z1 - 0.018, w + 0.012, 0.2, 0.05, '#b3a494');
      }

      /* ── Rooms · 방 구성 ───────────────────────────────────────────────────────────────────────
         Rooms are built in plan order; props are tagged with the current room.
         plans 순서대로 짓고, 소품에는 지금 방이 붙음 */
      room = plans[0];
      // Living room: warm, mid-century exhibition, real project objects.
      box(-1.5, 0.048, 3.3, 4.3, 0.035, 2.8, '#c1a77c', { pattern: 3 });
      prop(
        'living-tv',
        'Television',
        -0.9,
        0.65,
        2.5,
        1.15,
        1.75,
        (x, z) => {
          box(x, 0.35, z, 2.25, 0.65, 0.74, '#6e4b37');
          for (let i of [-1, 1]) box(x + i * 0.9, 0.08, z, 0.1, 0.16, 0.5, '#342d28');
          crt(x - 0.19, z, 0.69, 'story', 1.35);
          box(x + 0.84, 0.94, z, 0.35, 0.48, 0.42, '#403a36');
          for (let j = 0; j < 2; j++) {
            cyl(x + 0.84, 0.85 + j * 0.18, z + 0.215, 0.17, 0.035, 0.17, '#938a6e', { axis: RX });
            box(x + 0.84, 0.85 + j * 0.18, z + 0.235, 0.025, 0.1, 0.012, '#403a36');
          }
          for (let j = 0; j < 3; j++)
            box(x + 0.84, 1.07 + j * 0.035, z + 0.213, 0.26, 0.012, 0.008, '#2c2a28');
          // rabbit-ear antenna on the television
          sphere(x - 0.19, 1.71, z - 0.05, 0.26, 0.1, 0.2, '#3a3634');
          for (const s of [-1, 1]) {
            const a = 0.42 * s;
            cyl(
              x - 0.19 - Math.sin(a) * 0.34,
              1.71 + Math.cos(a) * 0.34,
              z - 0.05,
              0.022,
              0.68,
              0.022,
              '#9a9a92',
              { axis: axisRot([0, 0, 1], a) },
            );
            sphere(
              x - 0.19 - Math.sin(a) * 0.68,
              1.71 + Math.cos(a) * 0.68,
              z - 0.05,
              0.045,
              0.045,
              0.045,
              '#9a9a92',
            );
          }
        },
        'speakat',
      );
      shade(-1.5, 5.1, 3.1, 1.1);
      {
        const j = objects.length;
        couch(-1.5, 5.15, 3.0, '#315d54');
        for (const o of objects.slice(j)) {
          o.pos[0] = -3 - o.pos[0];
          o.pos[2] = 10.3 - o.pos[2];
          o.rot += Math.PI;
        }
      }
      // Coffee table: tapping it makes everything on top hop. The saucer and loose paper belong to the table,
      // the mug and sketchbook are their own props.
      prop(
        'living-table',
        'Coffee table',
        -1.6,
        3.2,
        1.65,
        0.92,
        0.5,
        (x, z) => {
          coffeeTable(x, z);
          onTop(() => {
            box(-1.45, 0.5, 3.18, 0.8, 0.035, 0.42, '#e9ddc4', { part: 'onTable' });
            cyl(-2.16, 0.492, 3.15, 0.44, 0.018, 0.44, '#efe4c4', { part: 'onTable' });
            cyl(-2.16, 0.502, 3.15, 0.27, 0.004, 0.27, '#e2d5b4', { part: 'onTable' });
          });
        },
        null,
        { action: 'table', touchY: 0.49, noShade: true },
      );
      // Sketchbook: the cover and its page block hinge on the spine and open flat onto the paper.
      prop(
        'living-book',
        'Sketchbook',
        -1.27,
        3.22,
        0.42,
        0.28,
        0.6,
        (x, z) =>
          onTop(() => {
            box(x, 0.5205, z, 0.34, 0.006, 0.22, '#9c493d');
            box(x - 0.005, 0.532, z, 0.33, 0.017, 0.21, '#efe6d0');
            add('plane', x + 0.005, 0.5412, z, 0.31, 1, 0.19, '#ffffff', {
              pattern: 4,
              tex: 'notes',
              axis: [-1, 0, 0, 0, 1, 0, 0, 0, -1],
            });
            box(x - 0.17, 0.542, z, 0.014, 0.044, 0.22, '#7e3a30');
            box(x - 0.005, 0.549, z, 0.33, 0.017, 0.21, '#efe6d0', { part: 'leaf' });
            box(x, 0.5605, z, 0.34, 0.006, 0.22, '#9c493d', { part: 'leaf' });
            box(x + 0.06, 0.5645, z, 0.1, 0.002, 0.16, '#d8b25c', { part: 'leaf' });
            add('plane', x + 0.005, 0.5398, z, 0.31, 1, 0.19, '#ffffff', {
              pattern: 4,
              tex: 'sketch',
              axis: [1, 0, 0, 0, -1, 0, 0, 0, -1],
              part: 'leaf',
            });
          }, -0.025),
        null,
        { action: 'book', minY: 0.5, touchY: 0.57, spine: [-1.44, 0.5405, 3.22], noShade: true },
      );
      // Mug: thick-walled cup, coffee with crema, ring handle and a wisp of steam while it rests on the
      // table.
      prop(
        'living-mug',
        'Coffee mug',
        -2.16,
        3.15,
        0.38,
        0.29,
        0.76,
        (x, z) =>
          onTop(() => {
            add('cup', x, 0.62, z, 0.26, 0.23, 0.26, '#e4d5ac');
            cyl(x, 0.7, z, 0.212, 0.012, 0.212, '#4a2c1c');
            cyl(x, 0.707, z, 0.09, 0.004, 0.09, '#b88a5c');
            add('torus', x + 0.15, 0.62, z, 0.17, 0.19, 0.3, '#e4d5ac');
            for (let i = 0; i < 3; i++) {
              const o = add('sphere', x, 0.8, z, 0.07, 0.09, 0.07, '#f4f1ea', {
                alpha: 0.2,
                part: 'steam',
              });
              o.steamPhase = i / 3;
            }
          }, -0.025),
        null,
        {
          action: 'grab',
          surface: 'table',
          minY: 0.49,
          touchY: 0.76,
          shadowY: 0.506,
          noShade: true,
        },
      );
      lampProp('living-lamp', -4.45, 4.75);
      plantProp('living-plant', 1.55, 5.2, 'leafy');
      clockProp('living-clock', -3.4, 1.22);
      prop(
        'living-model',
        'Miniature house model',
        1.27,
        2.0,
        1.1,
        1.1,
        1.25,
        (x, z) => {
          box(x, 0.46, z, 1.05, 0.86, 0.9, '#74513e');
          box(x, 0.94, z, 1.22, 0.13, 1.05, '#c6b79b');
          box(x - 0.25, 1.1, z, 0.45, 0.22, 0.57, '#b84e46', { part: 'mroom' }).k = 0;
          box(x + 0.2, 1.1, z, 0.43, 0.22, 0.57, '#729390', { part: 'mroom' }).k = 1;
          box(x, 1.29, z - 0.26, 0.9, 0.42, 0.07, '#e2cc9f');
        },
        null,
      );

      /* ── Graphics room · 그래픽스 방 ───────────────────────────────────────────────────────────── */
      room = plans[1];
      prop(
        'graphics-crt',
        'Graphics workstation',
        1.3,
        -5.0,
        2.8,
        1.5,
        2.0,
        (x, z) => {
          desk(x, z, 2.5, 1.1, '#666963');
          crt(x - 0.53, z - 0.13, 0.95, 'code', 1.0);
          crt(x + 0.63, z - 0.09, 0.95, 'shader', 0.86);
          keyboard(x - 0.47, z + 0.39);
          box(x + 0.48, 0.96, z + 0.39, 0.38, 0.055, 0.24, '#a6b5ae');
        },
        'dangun',
      );
      chairProp('graphics-chair', 1.3, -3.9, '#304950');
      prop(
        'graphics-sample',
        'Shading sculpture',
        3.0,
        -2.45,
        1.7,
        1.65,
        1.65,
        (x, z) => {
          box(x, 0.38, z, 1.5, 0.72, 1.42, '#45494b');
          cyl(x, 0.81, z, 1.2, 0.14, 1.2, '#a1a9a1');
          sphere(x, 1.36, z, 0.95, 0.95, 0.95, '#b3b9a4', { pattern: 5 });
        },
        null,
      );
      box(3.8, 1.02, -6.04, 2.35, 0.93, 0.06, '#262f37');
      box(3.8, 1.02, -6.0, 2.23, 0.82, 0.03, '#9ec1b4', { pattern: 4, tex: 'shader', glow: 0.25 });
      cabinetProp('graphics-drawers', 'Swatch drawers', -0.5, -5.78, 0.8, 0.92, 0, 2, 'swatches');
      lampProp(
        'graphics-lamp',
        4.75,
        -1.75,
        'studio',
        [3.0, 0.7, -2.45],
        'Studio light (sculpture)',
        'the sculpture',
        [3.0, 1.36, -2.45, 0.475],
      );
      lampProp(
        'graphics-lamp-desk',
        5.2,
        -5.5,
        'studio',
        [1.7, 0.85, -4.85],
        'Studio light (desk)',
        'the workstation',
      );
      plantProp('graphics-tree', -0.42, -3.4, 'tree');
      teapotProp('graphics-teapot', -0.62, 0.92, -5.8);

      /* ── Research room · 연구실 ──────────────────────────────────────────────────────────────── */
      // The bust is Éliane, a character model drawn from its own GLB files (face/*.js). Her stages are
      // graphics visualizations, not research output, and the prop links to no project. The older
      // procedural mannequin below is kept only as the fallback when the model cannot load.
      // Published research projects can later attach to the computer or evidence board here.
      // 흉상은 GLB 모델 Éliane 이며 단계 전환은 시각화 데모다. 절차적 마네킹은 로드 실패 시 대체물로만 남긴다.
      room = plans[2];
      prop(
        'research-head',
        faceModel ? 'Éliane' : 'Face Rendering Demo',
        4.8,
        3.25,
        1.65,
        1.55,
        faceModel ? ELIANE.top + 0.07 : 2.65,
        (x, z) => {
          // The same stepped pedestal (block, plate, two discs, brass plaque). With Éliane the top disc is
          // her base width plus a small margin and the steps below keep their spacing; the block and plate
          // only grow if the discs would outgrow them.
          const P = ELIANE.pedestal;
          box(x, 0.38, z, P.block[0], 0.74, P.block[1], '#444c55');
          box(x, 0.77, z, P.plate[0], 0.07, P.plate[1], '#a8b0b3');
          cyl(x, 0.87, z, P.disc, 0.14, P.disc, '#333c47');
          cyl(x, 0.96, z, P.top, 0.07, P.top, '#788992');
          box(x, 0.5, z + P.block[1] / 2 + 0.005, 0.46, 0.11, 0.015, '#c9a95a');
          box(x, 0.5, z + P.block[1] / 2 + 0.013, 0.36, 0.025, 0.004, '#6d5a2e');
          if (faceModel) {
            // Éliane stands on the top disc (y 0.995). Her base (0.342 × 0.188 m, centred at z −0.069 m in
            // model space) is centred on the disc, so turning her keeps it on the pedestal.
            const k = ELIANE.scale,
              // CPU painter sort: she rests on the disc, so her triangles are drawn after its large cap
              // (zb, as onTop() does for things on a surface; WebGL uses the depth buffer instead)
              o = add('eliane', x, ELIANE.y, z - ELIANE.cz * k, k, k, k, '#d9d5cd', { zb: -0.02 });
            o.eliane = true;
            o.anim = 'head';
          }
          const first = objects.length; // bust group, not a set of intersecting face spheres
          // Mannequin bust. fk tells the shader what each piece is in the face pipeline: 1 smooth head, 2
          // low-poly head, 3 skin, 4 eye detail (rendered stage only), 5 marker, 6 point-cloud dust, 7 lip,
          // 8 shirt, 9 eye white, 10 hair (rendered stage only).
          const M = '#d9d5cd',
            HW = 0.97,
            HY = 2.0,
            HH = 1.22,
            HD = 1.05,
            tag = (o, fk, grid) => {
              o.fk = fk;
              if (grid) o.grid = grid;
              return o;
            },
            at = (ex, ey, dz = 0) => [x + ex * HW, HY + ey * HH, z + frontZ(ex, ey) * HD + dz],
            S3 = [12, 8];
          tag(sphere(x, 1.075, z - 0.1, 0.9, 0.21, 0.58, M), 8, S3);
          // a slender neck leaning forward, from the shoulders up under the back of the skull
          tag(cyl(x, 1.34, z - 0.09, 0.36, 0.62, 0.39, M, { axis: axisRot([1, 0, 0], 0.15) }), 3);
          tag(add('head', x, HY, z, HW, HH, HD, M), 1, [32, 26]);
          tag(add('headLow', x, HY, z, HW, HH, HD, M), 2, [10, 8]);
          tag(add('hair', x, HY, z, HW, HH, HD, '#a07a4e'), 10);
          // hair gathered into a low bun at the nape
          tag(sphere(x, HY - 0.16 * HH, z - 0.56 * HD, 0.36, 0.3, 0.28, '#a07a4e'), 10);
          for (const i of [-1, 1]) {
            const [px, py, pz] = at(i * FACE.eyeX, FACE.eyeY, -0.008);
            // WebGL shades the eye per pixel on the head surface (iris, limbus, pupil, cornea highlights)
            if (!gl) {
              // CPU: an almond eye white with iris, pupil and lash line pieces on top
              tag(sphere(px, py, pz, 0.168, 0.074, 0.07, M), 9, S3);
              tag(sphere(px, py + 0.002, pz + 0.032, 0.064, 0.064, 0.016, '#5d7486'), 4);
              tag(sphere(px, py + 0.002, pz + 0.04, 0.028, 0.028, 0.008, '#0e0a08'), 4);
              tag(sphere(px, py + 0.037, pz + 0.022, 0.172, 0.014, 0.034, '#1e1510'), 4);
            }
            // ear from brow to nose base, close to the skull and tilted back a little
            const ey = HY - 0.07 * HH,
              tilt = axisRot([1, 0, 0], -0.12);
            tag(sphere(x + i * 0.36, ey, z - 0.13, 0.06, 0.24, 0.13, M, { axis: tilt }), 3, S3);
            tag(
              add('torus', x + i * 0.382, ey, z - 0.13, 0.12, 0.24, 0.04, M, {
                axis: axisRot([0, 1, 0], Math.PI / 2),
              }),
              3,
              [11, 5],
            );
            tag(sphere(x + i * 0.372, ey - 0.11, z - 0.11, 0.04, 0.055, 0.045, M), 3, S3);
          }
          const [, my, mz] = at(0, FACE.mouthY),
            [, ly, lz] = at(0, FACE.lipY);
          sphere(x, my, mz + 0.002, 0.13, 0.06, 0.02, '#3b2424', { part: 'mouth' });
          tag(sphere(x, ly, lz - 0.022, 0.12, 0.034, 0.036, M, { part: 'jaw' }), 7, S3);
          // facial motion-capture markers; the chin and lower-lip dots ride on the jaw
          for (const [ex, ey, j] of [
            [-0.22, 0.24],
            [0.22, 0.24],
            [0, 0.31],
            [-0.32, -0.08],
            [0.32, -0.08],
            [-0.15, -0.29],
            [0.15, -0.29],
            [0, -0.12],
            [0, -0.43, 1],
            [-0.19, -0.37, 1],
            [0.19, -0.37, 1],
          ]) {
            const o = sphere(...at(ex, ey, 0.012), 0.04, 0.04, 0.04, '#8ff0d6', { glow: 0.55 });
            o.fk = 5;
            if (j) o.part = 'jaw';
          }
          // point-cloud dust: loose samples drifting off the surface, thicker at the crown and the jaw
          for (let i = 0; i < 90; i++) {
            const r = k => {
                const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
                return v - Math.floor(v);
              },
              y = r(1) < 0.5 ? 0.28 + r(2) * 0.22 : -0.5 + r(2) * 0.25,
              t = (r(3) - 0.5) * Math.PI * 1.3,
              q = headPoint(y, t),
              out = 1 + 0.06 + r(4) * 0.35,
              o = box(
                x + q[0] * HW * out,
                HY + q[1] * HH * (1 + r(5) * 0.25),
                z + q[2] * HD * out,
                0.013,
                0.013,
                0.013,
                '#a552c4',
              );
            o.fk = 6;
            o.di = i;
          }
          for (const o of objects.slice(first)) {
            o.anim = 'head';
            o.legacy = !!faceModel; // hidden unless the model fails to load
          }
        },
        null,
      );
      // Capture equipment rather than a duplicate workstation.
      cameraProp('research-cam-0', 'Capture camera (left)', 3.15, 4.2, 4.8, 3.25);
      cameraProp('research-cam-1', 'Capture camera (right)', 6.7, 3.85, 4.8, 3.25);
      plantProp('research-bonsai', 7.1, 1.1, 'voxel');
      desk(5.6, 0.73, 2.6, 0.83, '#b4b8b7');
      box(5.48, 1.33, 0.73, 1.37, 0.76, 0.1, '#303d48');
      box(5.48, 1.34, 0.8, 1.25, 0.64, 0.03, '#9fbebc', { pattern: 4, tex: 'face', glow: 0.42 });
      keyboard(5.48, 1.13);
      chairProp('research-chair', 5.75, 1.65, '#64777e', Math.PI, 0.3);
      evidenceBoard(3.25, 1.12, 1.32);
      cabinetProp('research-drawers', 'Marker drawers', 3.25, 0.42, 0.95, 0.55, 0, 2, 'markers');

      /* ── Development room · 개발실 ───────────────────────────────────────────────────────────── */
      room = plans[3];
      prop(
        'dev-computer',
        'Route map computer',
        -4.3,
        -4.38,
        2.7,
        1.55,
        1.95,
        (x, z) => {
          desk(x, z, 2.5, 1.1);
          box(x - 0.42, 1.39, z - 0.13, 1.36, 0.85, 0.12, '#343b3e');
          box(x - 0.42, 1.39, z - 0.052, 1.23, 0.72, 0.025, '#c2cbb3', {
            pattern: 4,
            tex: 'map',
            glow: 0.32,
          });
          box(x - 0.42, 0.99, z - 0.13, 0.5, 0.1, 0.36, '#45484a');
          keyboard(x - 0.42, z + 0.41);
          box(x + 0.8, 1.3, z - 0.08, 0.5, 0.75, 0.65, '#4c4b47');
          box(x + 0.8, 1.35, z + 0.26, 0.33, 0.055, 0.04, '#b1b3a6');
          box(x + 0.8, 1.12, z + 0.26, 0.07, 0.07, 0.03, '#82b37d', { glow: 0.5 });
        },
        'yogijogi',
      );
      chairProp('dev-chair', -4.3, -3.05, '#875a43');
      duckProp('dev-duck', -3.2, -3.98);
      box(-2.7, 0.046, -1.3, 2.35, 0.025, 1.65, '#d4c49b', { pattern: 1 });
      desk(-2.65, -1.4, 1.85, 0.96, '#a27d52');
      box(-2.65, 0.96, -1.4, 1.55, 0.05, 0.78, '#b7c7a4', { pattern: 1 });
      for (let i = 0; i < 5; i++) {
        box(
          -3.13 + i * 0.23,
          1.07,
          -1.4 + (i % 2) * 0.14,
          0.17,
          0.19 + (i % 3) * 0.11,
          0.19,
          '#d4c7ad',
        );
        box(
          -3.13 + i * 0.23,
          1.17 + (i % 3) * 0.055,
          -1.4 + (i % 2) * 0.14,
          0.19,
          0.05,
          0.22,
          '#a95343',
        );
      }
      box(-2.65, 1.03, -1.06, 1.2, 0.03, 0.05, '#c75443');
      cabinetProp(
        'dev-drawers',
        'Office drawers',
        -6.58,
        -2.1,
        0.8,
        1.52,
        Math.PI / 2,
        3,
        'office',
      );
      box(-1.65, 1.1, -4.85, 0.65, 2.2, 0.65, '#4c4b47');
      for (let i = 0; i < 5; i++) box(-1.65, 0.4 + i * 0.34, -4.5, 0.53, 0.2, 0.045, '#8d9688');

      /* ── Design room · 디자인실 ───────────────────────────────────────────────────────────────── */
      room = plans[4];
      prop(
        'design-robot',
        'Service platform robot',
        -6.35,
        2.3,
        1.28,
        1.25,
        2.0,
        (x, z) => {
          cyl(x, 0.18, z, 0.9, 0.35, 0.9, '#536169');
          cyl(x, 0.365, z, 0.93, 0.03, 0.93, '#3f4b52');
          for (const i of [-1, 1]) {
            cyl(x + i * 0.46, 0.13, z + 0.06, 0.25, 0.08, 0.25, '#2b3135', { axis: RZ });
            cyl(x + i * 0.505, 0.13, z + 0.06, 0.1, 0.02, 0.1, '#8f9a9e', { axis: RZ });
          }
          cyl(x, 0.79, z, 0.85, 1.0, 0.77, '#e8e3d3');
          box(x, 0.9, z + 0.385, 0.42, 0.28, 0.03, '#34484c');
          for (let k = 0; k < 3; k++)
            box(
              x - 0.12 + k * 0.12,
              0.86 + k * 0.02,
              z + 0.403,
              0.07,
              0.06 + k * 0.04,
              0.012,
              '#92dcd7',
              { glow: 0.55 },
            );
          sphere(x, 1.5, z, 1.0, 0.83, 0.84, '#e7e2d3');
          box(x, 1.52, z + 0.38, 0.69, 0.36, 0.09, '#34484c');
          for (let i of [-1, 1])
            box(x + i * 0.16, 1.55, z + 0.435, 0.09, 0.1, 0.02, '#92dcd7', { glow: 0.9 });
          cyl(x, 1.95, z, 0.09, 0.16, 0.09, '#525a5c');
          sphere(x, 2.07, z, 0.17, 0.17, 0.17, '#d1ab53');
          for (const i of [-1, 1]) {
            const part = i > 0 ? 'armR' : 'armL';
            sphere(x + i * 0.45, 1.12, z, 0.17, 0.17, 0.17, '#c9c4b4', { part });
            sphere(x + i * 0.48, 0.86, z, 0.12, 0.46, 0.12, '#e8e3d3', { part });
            sphere(x + i * 0.49, 0.6, z + 0.02, 0.15, 0.13, 0.15, '#536169', { part });
          }
        },
        'service-robot',
      );
      desk(-8.6, 2.0, 2.2, 1.0, '#e0b679');
      onTop(() => {
        box(-8.75, 0.935, 2.0, 1.22, 0.01, 0.72, '#5f8a72');
        box(-8.75, 0.955, 2.02, 1.0, 0.03, 0.58, '#f1e4c5', { pattern: 4, tex: 'poster' });
        add('cup', -7.82, 1.03, 1.78, 0.17, 0.2, 0.17, '#3f6f7a');
        for (const [dx, dz, a, c] of [
          [-0.02, 0, 0.18, '#d8a94a'],
          [0.03, 0.02, -0.14, '#c4573f'],
          [0, -0.03, 0.06, '#2f3a40'],
        ])
          cyl(-7.82 + dx, 1.15, 1.78 + dz, 0.022, 0.3, 0.022, c, { axis: axisRot([1, 0, 1], a) });
      });
      chairProp('design-chair', -8.45, 3.0, '#2e6971', Math.PI, 0.35);
      for (let i = 0; i < 3; i++) {
        const x = -9.6 + i * 1.43;
        prop(
          'design-frame-' + i,
          ['Design study', 'User journey', 'Prototype poster'][i],
          x,
          0.2,
          1.03,
          0.16,
          1.68,
          () => {
            box(x, 1.11, 0.16, 1.03, 1.13, 0.05, '#e9d2a6');
            box(x, 1.11, 0.2, 0.91, 1.01, 0.025, '#ffffff', {
              pattern: 4,
              tex: ['poster', 'poster2', 'poster3'][i],
            });
          },
          null,
          { action: 'grab', surface: 'wall', minY: 0.54, touchY: 1.65, noShade: true },
        );
      }
      box(-9.65, 0.38, 3.85, 1.7, 0.7, 0.7, '#c99241');
      box(-9.65, 0.735, 3.85, 1.6, 0.01, 0.6, '#d7a454');
      prop(
        'design-ball',
        'Exercise ball',
        -9.65,
        3.85,
        0.66,
        0.66,
        1.36,
        (x, z) => {
          sphere(x, 1.04, z, 0.62, 0.62, 0.62, '#cc6150');
          sphere(x - 0.1, 1.18, z + 0.12, 0.12, 0.08, 0.1, '#e58a78');
        },
        null,
        { action: 'ball', minY: 0.72, touchY: 1.35, noShade: true },
      );
      plantProp('design-plant', -5.5, 0.7, 'cactus');

      /* ── Side projects room · 사이드 프로젝트 방 ──────────────────────────────────────────────────── */
      room = plans[5];
      prop(
        'utility-fridge',
        'Smart refrigerator',
        7.62,
        -3.92,
        1.35,
        1.05,
        2.12,
        (x, z) => {
          // hollow refrigerator case, separate hinged upper door
          box(x, 1.06, z - 0.43, 1.22, 2.12, 0.13, '#bdc7b5');
          for (let i of [-1, 1]) box(x + i * 0.56, 1.06, z, 0.1, 2.12, 0.98, '#bdc7b5');
          for (let y of [0.055, 1.02, 2.065]) box(x, y, z, 1.13, 0.1, 0.98, '#bdc7b5');
          box(x, 1.42, z, 1.03, 0.045, 0.85, '#d2d9ca');
          box(x, 1.76, z, 1.03, 0.045, 0.85, '#d2d9ca');
          for (let i = 0; i < 3; i++) {
            cyl(
              x - 0.32 + i * 0.3,
              1.55,
              z - 0.08,
              0.15,
              0.2,
              0.15,
              ['#a99056', '#b0c184', '#bf7863'][i],
            );
            box(
              x - 0.33 + i * 0.32,
              1.89,
              z - 0.08,
              0.2,
              0.2,
              0.24,
              ['#e2d4ae', '#96af8b', '#ddd4c6'][i],
            );
          }
          box(x, 0.51, z + 0.51, 1.17, 0.91, 0.06, '#d4dfce');
          box(x + 0.43, 0.56, z + 0.58, 0.07, 0.3, 0.08, '#52655b');
          onTop(() => {
            box(x - 0.18, 0.62, z + 0.545, 0.32, 0.26, 0.01, '#ffffff', {
              pattern: 4,
              tex: 'poster3',
            });
            cyl(x - 0.18, 0.74, z + 0.552, 0.06, 0.02, 0.06, '#d8a94a', { axis: RX });
          });
          for (const i of [-1, 1]) box(x + i * 0.5, 0.02, z + 0.38, 0.08, 0.04, 0.08, '#3a3f3a');
          const start = objects.length;
          box(x, 1.55, z + 0.51, 1.17, 1.09, 0.06, '#d4dfce');
          box(x + 0.43, 1.47, z + 0.58, 0.07, 0.43, 0.08, '#52655b');
          box(x - 0.16, 1.66, z + 0.56, 0.32, 0.24, 0.04, '#3d6060');
          box(x - 0.16, 1.66, z + 0.59, 0.26, 0.16, 0.02, '#89b8aa', { glow: 0.48 });
          onTop(() => {
            box(x + 0.13, 1.86, z + 0.545, 0.2, 0.25, 0.01, '#ffffff', {
              pattern: 4,
              tex: 'notes',
            });
            box(x + 0.13, 1.97, z + 0.553, 0.06, 0.04, 0.015, '#c4573f');
            cyl(x - 0.4, 1.95, z + 0.552, 0.07, 0.02, 0.07, '#3f7a8c', { axis: RX });
            cyl(x - 0.3, 1.28, z + 0.552, 0.06, 0.02, 0.06, '#e0b83f', { axis: RX });
          });
          for (const o of objects.slice(start)) o.anim = 'fridge';
        },
        'smart-fridge',
      );
      cabinetProp('utility-drawers', 'Tool drawers', 6.2, -4.38, 0.95, 1.65, 0, 3, 'tools');
      desk(8.05, -1.1, 1.32, 0.76, '#b6a47e');
      circuitKit('utility-arduino', 7.9, -0.98);
      cabinetProp(
        'utility-parts',
        'Parts drawers',
        8.63,
        -4.385,
        0.54,
        1.5,
        0,
        3,
        'tools',
        '#786d55',
        '#b19e76',
      );
      room = null;

      /* ── Action lookup · 동작 매핑 ──────────────────────────────────────────────────────────────
         Props without an explicit action get one here, or open their project.
         action 이 없는 소품은 여기서 정하거나 프로젝트를 엶 */
      const actions = {
        'graphics-crt': 'computer',
        'living-tv': 'screen',
        'utility-fridge': 'door',
        'design-robot': 'robot',
        'research-head': 'face',
        'living-model': 'model',
        'graphics-sample': 'sample',
        'dev-computer': 'map',
      };
      for (const p of props) p.action = p.action || actions[p.id] || 'project';
      let held = null,
        grabDrag = null,
        pulse = null,
        moveSeq = 0;
      const worldOffset = p => worldState.offsets[p.id] || [0, 0, 0];
      const propById = Object.fromEntries(props.map(p => [p.id, p]));

      /* ── Motion helpers · 움직임 도우미 ───────────────────────────────────────────────────────────
         3x3 행렬 · 그룹 회전 · 스프링 */
      // v0.9 motion helpers. Matrices are column-major 3x3, matching uAxis and the CPU basis().
      const m3 = (a, b) => {
        const r = new Array(9);
        for (let c = 0; c < 3; c++)
          for (let i = 0; i < 3; i++)
            r[c * 3 + i] = a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2];
        return r;
      };
      const m3v = (m, v) => [
        m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
        m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
        m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
      ];
      const axisAngle = axisRot;
      const rotV = (v, k, a) => m3v(axisAngle(k, a), v);
      const yawM = a => axisAngle([0, 1, 0], a);
      // Rotate a whole prop group around a world pivot. The shader applies yaw after uAxis, so the world
      // rotation is folded into the axis.
      function applyGroup(o, pivot, R) {
        o.pos = V.add(pivot, m3v(R, V.sub(o.pos, pivot)));
        o.axis = m3(yawM(-o.rot), m3(R, m3(yawM(o.rot), o.axis || identity)));
      }
      function rotY(o, cx, cz, ang) {
        const dx = o.pos[0] - cx,
          dz = o.pos[2] - cz;
        o.pos[0] = cx + Math.cos(ang) * dx + Math.sin(ang) * dz;
        o.pos[2] = cz - Math.sin(ang) * dx + Math.cos(ang) * dz;
        o.rot += ang;
      }
      // Damped springs drive every visible change, so props move like objects rather than toggles.
      const springs = {};
      let animating = false;
      function spring(
        key,
        target,
        dt,
        k = 170,
        z = 0.8,
        floor = null,
        bounce = 0,
        onImpact = null,
      ) {
        let s = springs[key];
        if (!s) s = springs[key] = { x: target, v: 0 };
        if (reduced) {
          s.x = target;
          s.v = 0;
          return target;
        }
        const steps = Math.max(1, Math.ceil(dt * 240)),
          h = dt / steps,
          c = 2 * z * Math.sqrt(k);
        for (let i = 0; i < steps; i++) {
          s.v += (-k * (s.x - target) - c * s.v) * h;
          s.x += s.v * h;
          if (floor != null && s.x < floor) {
            if (onImpact && s.v < -0.8) onImpact(-s.v);
            s.x = floor;
            s.v = -s.v * bounce;
          }
        }
        if (Math.abs(s.x - target) > 0.0015 || Math.abs(s.v) > 0.004) animating = true;
        else {
          s.x = target;
          s.v = 0;
        }
        return s.x;
      }
      const kick = (key, v) => {
        if (reduced) return;
        (springs[key] || (springs[key] = { x: 0, v: 0 })).v += v;
        animating = true;
      };
      const sampleMats = [
        { name: 'Phong: ambient + diffuse + specular, (R·V)^24', shade: 3 },
        { name: 'Blinn-Phong: half vector, tighter highlight, (N·H)^90', shade: 4 },
        { name: 'Toon: banded diffuse, hard highlight, rim outline', shade: 5 },
        { name: 'Flat: one normal per triangle', shade: 1 },
        { name: 'Lambert: smooth diffuse only, N·L', shade: 2 },
      ]; /* the sculpture cycles classic shading models */

      /* ── Lift shadows · 들어 올린 소품 그림자 ──────────────────────────────────────────────────────── */
      // Soft shadows for lifted props: three stacked translucent planes, like shade(), revealed only while
      // the prop is off its surface.
      for (const p of props.filter(p => p.action === 'grab')) {
        const wall = p.surface === 'wall';
        for (let i = 0; i < 3; i++) {
          add(
            'plane',
            p.x,
            wall ? 1.11 : (p.shadowY || 0.487) + i * 0.001,
            wall ? 0.142 + i * 0.001 : p.z,
            (wall ? 1.0 : 0.34) * (1 + i * 0.3),
            1,
            (wall ? 1.1 : 0.3) * (1 + i * 0.3),
            '#171a20',
            { alpha: 0, prop: p.id },
          );
          const o = objects[objects.length - 1];
          o.part = 'shadow';
          o.room = p.room;
          o.shadowAlpha = (wall ? [0.16, 0.09, 0.05] : [0.2, 0.11, 0.06])[i];
          if (wall) o.axis = axisAngle([1, 0, 0], Math.PI / 2);
        }
      }
      for (const o of objects) {
        o.basePos = [...o.pos];
        o.baseRot = o.rot;
        o.baseGlow = o.glow;
        o.baseColor = [...o.color];
        o.basePattern = o.pattern;
        o.baseScale = [...o.scale];
        o.baseAxis = o.axis || identity;
      }

      /* ── Giant hand · 거대한 손 ─────────────────────────────────────────────────────────────────
         종이 카드 손(WebGL)과 절차적 손(CPU) */
      // ---- The giant hand: a world-space articulated procedural model. Poses are blended; contact is solved
      // so a fingertip (or pinch) lands on the prop.
      const hand = [];
      const skin = '#d7a17f',
        tip = '#e2ad8b';
      function handPart(color, kind = 'sphere', alpha = 1) {
        const o = {
          kind,
          pos: [0, 0, 0],
          scale: [1, 1, 1],
          color: rgb(color),
          rot: 0,
          axis: identity,
          pattern: 0,
          glow: 0,
          alpha,
          tex: 'code',
          room: null,
          prop: null,
          hidden: true,
        };
        hand.push(o);
        return o;
      }
      const palm = handPart(skin),
        heel = handPart(skin),
        wrist = handPart(skin),
        forearm = handPart(skin),
        sleeve = handPart('#526d83', 'box'),
        cuff = handPart('#445d75', 'box');
      const digits = Array.from({ length: 5 }, () => [
          handPart(skin),
          handPart(skin),
          handPart(tip),
        ]),
        nails = Array.from({ length: 5 }, () => handPart('#efcdb6'));
      const handShadow = [0, 1, 2].map(() => handPart('#171a20', 'plane', 0));
      const handCard = handPart('#ffffff', 'plane'),
        cardShadow = handPart('#15161a', 'plane', 0.22),
        sleeveStrip = handPart('#ffffff', 'plane'),
        upperStrip = handPart('#ffffff', 'plane');
      handCard.pattern = 6;
      cardShadow.pattern = 7;
      sleeveStrip.pattern = upperStrip.pattern = 6;
      const upperSleeve = handPart('#526d83', 'box'),
        elbowBall = handPart('#526d83');
      // Paper mode needs WebGL (alpha cut-out). The CPU fallback keeps the procedural hand.
      const paperOn = !!gl && handStyle !== '3d',
        handCards = {};
      function cardTexture(c) {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      }
      if (paperOn) textures['hand:sleeve'] = cardTexture(drawSleeve());
      if (paperOn)
        for (const name of ['relax', 'point', 'pinch', 'hook', 'flat']) {
          const ph = drawHandCard(name),
            key = 'hand:' + name;
          textures[key] = cardTexture(ph.canvas);
          handCards[name] = {
            tex: key,
            anchor: ph.anchor,
            size: 2.5,
            sleeve: { ...ph.sleeve, tex: 'hand:sleeve' },
          };
          const src = handImages?.[name];
          if (src?.src) {
            const img = new Image();
            img.onload = () => {
              if (disposed) return;
              const fit = fitCard(img, src.anchor || [0.5, 0.5], src.sleeve);
              gl.deleteTexture(textures[key]);
              textures[key] = cardTexture(fit.canvas);
              let sv = null;
              if (fit.sleeve) {
                sv = { ...fit.sleeve, tex: 'hand:sleeve' };
                if (fit.sleeve.color) {
                  const sk = key + ':sleeve';
                  if (textures[sk]) gl.deleteTexture(textures[sk]);
                  textures[sk] = cardTexture(drawSleeve(fit.sleeve.color, 'rgba(0,0,0,.35)'));
                  sv.tex = sk;
                }
              }
              handCards[name] = { tex: key, anchor: fit.anchor, size: src.size || 2.6, sleeve: sv };
              wake();
            };
            img.onerror = () => console.warn('Hand image not loaded, using placeholder:', src.src);
            img.src = src.src;
          }
        }
      // The card faces the camera; in an orthographic view it can sit closer to the camera without moving on
      // screen, so it is never buried in the prop it touches.
      // Its shadow is the same silhouette projected along the key light onto the surface. While
      // appearing/leaving it moves at 12 frames per second, like stop-motion paper.
      let cardStep = 0,
        cardJit = [0, 0, 0];
      function placeCard(p, q, a, away, dip, now, active) {
        if (!right) return false;
        const holding = !!(grabDrag || held);
        if (!holding && !reduced && now - cardStep < 1000 / 12 && !handCard.hidden) return true;
        if (!holding && !reduced) {
          cardStep = now;
          cardJit = [
            (Math.random() - 0.5) * 0.03,
            (Math.random() - 0.5) * 0.03,
            (Math.random() - 0.5) * 0.04,
          ];
        } else cardJit = [0, 0, 0];
        for (const o of hand) o.hidden = true;
        const card = handCards[active ? handContact : 'relax'] || handCards.relax,
          N = V.mul(viewDir, -1),
          zk = clamp(Math.pow(span / 11, 0.95), 1, 2.6),
          H = card.size * zk,
          ang = 0.2 + 0.35 * away + cardJit[2],
          r2 = rotV(right, N, ang),
          u2 = rotV(up, N, ang);
        const anchorW = V.add(V.add(q, V.mul(a, away * 2.4 * zk)), [
            cardJit[0],
            -0.07 * dip + 0.6 * away * away * zk + cardJit[1],
            0,
          ]),
          cx = (card.anchor[0] - 0.5) * H,
          cz = (0.5 - card.anchor[1]) * H,
          center = V.sub(V.sub(anchorW, V.mul(r2, cx)), V.mul(u2, cz));
        handCard.pos = V.add(center, V.mul(N, 1.4));
        handCard.scale = [H, 1, H];
        handCard.axis = [...r2, ...N, ...u2];
        handCard.tex = card.tex;
        handCard.hidden = false;
        // Arm like a person's: a long forearm (about 1.7 hand lengths from the wrist) then the upper arm,
        // bent about 30-50 degrees and leaving the view.
        // The two sleeve pieces are parallelograms cut along the same mitre line through the elbow, so they
        // meet in one clean angled joint (picture-frame corner)
        // with no overlap; the forearm's other cut is hidden under the card. Axis columns carry the full edge
        // vectors (scale 1), so X can be slanted.
        const sv = card.sleeve;
        if (sv) {
          const dir = V.norm(V.add(V.mul(r2, sv.dir[0]), V.mul(u2, -sv.dir[1]))),
            start = V.add(
              center,
              V.add(V.mul(r2, (sv.from[0] - 0.5) * H), V.mul(u2, (0.5 - sv.from[1]) * H)),
            ),
            w = sv.width * H,
            Lf = (sv.elbow ?? 0.65) * H,
            E = V.add(start, V.mul(dir, Lf)),
            ud = upperDir(E, dir, N);
          const nf = V.cross(N, dir),
            nu = V.cross(N, ud),
            m = V.norm(V.add(nf, nu)),
            side = n => V.mul(m, w / Math.max(0.2, V.dot(m, n)));
          sleeveStrip.pos = V.add(V.mul(V.add(start, E), 0.5), V.mul(N, 1.38));
          sleeveStrip.scale = [1, 1, 1];
          sleeveStrip.axis = [...side(nf), ...N, ...V.mul(dir, Lf)];
          sleeveStrip.tex = sv.tex;
          sleeveStrip.hidden = false;
          upperStrip.pos = V.add(V.add(E, V.mul(ud, 20)), V.mul(N, 1.37));
          upperStrip.scale = [1, 1, 1];
          upperStrip.axis = [...side(nu), ...N, ...V.mul(ud, 40)];
          upperStrip.tex = sv.tex;
          upperStrip.hidden = false;
        }
        if (p.surface !== 'wall') {
          const Lt = V.norm([p.room === 'graphics' ? 0.62 : -0.55, 1, 0.43]), // same key as the shader
            proj = v => [v[0] - (Lt[0] * v[1]) / Lt[1], 0, v[2] - (Lt[2] * v[1]) / Lt[1]],
            sy = p.id === 'living-mug' ? 0.49 : 0.06,
            t = (center[1] - sy) / Lt[1];
          cardShadow.pos = [center[0] - Lt[0] * t, sy + 0.004, center[2] - Lt[2] * t];
          cardShadow.axis = [...proj(r2), 0, 1, 0, ...proj(u2)];
          cardShadow.scale = [H, 1, H];
          cardShadow.tex = card.tex;
          cardShadow.alpha = 0.22 * handPresence;
          cardShadow.hidden = false;
        }
        return true;
      }
      // A stretched sphere (or box) from a to b; d is the thickness along nrm, so fingers stay flattened like
      // real phalanges.
      function seg(o, a, b, w, d, nrm) {
        const dir = V.norm(V.sub(b, a));
        let x = V.cross(dir, nrm);
        if (Math.hypot(...x) < 1e-4) x = V.cross(dir, [0, 0, 1]);
        x = V.norm(x);
        const z = V.cross(x, dir),
          len = Math.hypot(...V.sub(b, a));
        o.pos = V.mul(V.add(a, b), 0.5);
        o.scale = [w, Math.max(0.025, o.kind === 'box' ? len : len + w * 0.45), d];
        o.axis = [...x, ...dir, ...z];
      }

      /* ── Hand poses · 손 자세 ────────────────────────────────────────────────────────────────── */
      // Curl angles per joint (index, middle, ring, little), thumb sweep, finger spread and wrist pitch.
      const POSES = {
        relax: {
          c: [
            [0.3, 0.35, 0.2],
            [0.32, 0.4, 0.24],
            [0.36, 0.44, 0.26],
            [0.42, 0.5, 0.3],
          ],
          th: 0.35,
          sp: 0.1,
          pitch: 0.45,
        },
        point: {
          c: [
            [0.12, 0.16, 0.1],
            [1.2, 1.4, 0.95],
            [1.25, 1.45, 0.95],
            [1.25, 1.45, 0.95],
          ],
          th: 1.0,
          sp: 0.03,
          pitch: 0.95,
        },
        pinch: {
          c: [
            [0.6, 0.55, 0.32],
            [0.85, 0.9, 0.55],
            [1.0, 1.05, 0.6],
            [1.1, 1.1, 0.6],
          ],
          th: 0.6,
          sp: 0.05,
          pitch: 0.7,
        },
        hook: {
          c: [
            [0.95, 1.0, 0.7],
            [0.95, 1.05, 0.75],
            [0.95, 1.05, 0.75],
            [0.95, 1.05, 0.75],
          ],
          th: 0.45,
          sp: 0.02,
          pitch: 0.12,
        },
        flat: {
          c: [
            [0.06, 0.05, 0.03],
            [0.05, 0.04, 0.03],
            [0.07, 0.05, 0.03],
            [0.1, 0.07, 0.04],
          ],
          th: 0.25,
          sp: 0.13,
          pitch: 0.3,
        },
      };
      const poseFor = p =>
        p.pose ||
        {
          grab: 'pinch',
          book: 'pinch',
          light: 'pinch',
          door: 'hook',
          drawer: 'hook',
          chair: 'hook',
          robot: 'flat',
          table: 'flat',
          plant: 'flat',
          ball: 'flat',
          duck: 'flat',
        }[p.action] ||
        'point';

      /* ── Interaction state · 상호작용 상태 ────────────────────────────────────────────────────────
         Timers and per-prop state that are not part of worldState.
         worldState 에 안 들어가는 타이머 · 소품별 상태 */
      let robotWokeAt = -1e9,
        pose = structuredClone(POSES.relax),
        handPresence = 0,
        handProp = null,
        handContact = 'point',
        handDip = 0,
        pending = [],
        talkStart = 0,
        talkUntil = 0;
      const lightSwitchedAt = {};
      let photoAt = {},
        shotAt = {},
        brewAt = {};
      let faceStage = 0,
        facePrev = 0,
        faceScan = -10,
        faceAt = -1e9;
      // Éliane's stages (face/render.js). The model has no rig, so there is no speaking stage; the procedural
      // mannequin keeps its own eight stages and is shown through legacyStage() when the model fails.
      const elianeStages = [
          'Rendered: her own textures and materials',
          'Clay: the same triangles without textures',
          'Wireframe: the actual triangle edges of the mesh',
          'Low poly: the 2,993 triangle level of detail, flat shaded',
          'Point cloud: points sampled across the triangle surfaces',
          'Landmarks: 68 facial feature points on the mesh',
          'Mocap markers: 48 marker positions on the surface',
          'Papercraft: a separate 790 triangle paper model',
        ],
        legacyStage = s => (faceModel ? [6, 0, 2, 3, 4, 5, 1, 7][s] : s),
        faceStages = [
          'Mannequin: a procedurally generated face',
          'Speaking: procedural mouth motion, not research output',
          'Geometry: smooth quad mesh and its wireframe',
          'Low poly: flat shading, few polygons',
          'Point cloud: the surface sampled as points',
          'Landmarks: 68 procedural feature points and contours',
          'Rendered: scattering skin, real eyes and strand-lit hair',
          'Papercraft: the textured face on a low-poly mesh',
        ],
        faceOf = v => (faceModel ? v % 8 : v ? ((v - 1) % 7) + 1 : 0),
        faceLabel = s => (faceActive() ? elianeStages[s] : faceStages[legacyStage(s)]);
      function handRig(f, r, n, ps, th) {
        const out = [],
          lens = [0.5, 0.57, 0.53, 0.43],
          ratio = [0.45, 0.31, 0.24],
          curl = V.mul(r, -1);
        for (let i = 0; i < 4; i++) {
          let pt = V.add(V.mul(f, 0.3), V.add(V.mul(r, (i - 1.5) * 0.19), V.mul(n, 0.02))),
            d = rotV(f, n, ps.sp * (1.5 - i));
          const pts = [pt];
          for (let j = 0; j < 3; j++) {
            d = rotV(d, curl, ps.c[i][j]);
            pt = V.add(pt, V.mul(d, lens[i] * ratio[j]));
            pts.push(pt);
          }
          out.push(pts);
        }
        let pt = V.add(V.mul(r, -0.27), V.add(V.mul(f, -0.1), V.mul(n, -0.06))),
          d = V.norm(V.add(V.mul(f, 0.5), V.add(V.mul(r, -0.62), V.mul(n, -0.35))));
        const tl = [0.25, 0.21, 0.17],
          tp = [pt],
          down = V.mul(n, -1);
        for (let j = 0; j < 3; j++) {
          d = rotV(rotV(d, down, th * [0.45, 0.35, 0.2][j]), curl, 0.12);
          pt = V.add(pt, V.mul(d, tl[j]));
          tp.push(pt);
        }
        out.push(tp);
        return out;
      }
      // Tiny analytic IK: sweep the thumb until the thumb-index gap matches the width being pinched.
      function solveThumb(f, r, n, gap) {
        let lo = -0.3,
          hi = 2.6;
        const err = t => {
          const g = handRig(f, r, n, pose, t);
          return Math.abs(Math.hypot(...V.sub(g[0][3], g[4][3])) - gap);
        };
        for (let i = 0; i < 18; i++) {
          const a = lo + (hi - lo) / 3,
            b = hi - (hi - lo) / 3;
          if (err(a) < err(b)) hi = b;
          else lo = a;
        }
        return (lo + hi) / 2;
      }
      function contactOf(name, g, f, n) {
        if (name === 'pinch') return V.mul(V.add(g[0][3], g[4][3]), 0.5);
        if (name === 'hook') return g[1][2];
        if (name === 'flat') return V.add(V.mul(n, -0.13), V.mul(f, 0.28));
        return g[0][3];
      }
      // Elbow bend, clockwise from the forearm as seen from the camera (the elbow points out, as in the
      // reference). Candidates between about 20 and 52 degrees;
      // the choice prefers about 34 degrees and a short way out of the view, so the upper arm never crosses
      // the whole screen. Eased, so it does not jump while dragging.
      let bendNow = null;
      function upperDir(E, dir, N) {
        if (!right) return dir;
        const C = cam.target,
          hw = (span * aspect) / 2,
          hh = span / 2,
          ex = V.dot(V.sub(E, C), right),
          ey = V.dot(V.sub(E, C), up),
          fa = Math.atan2(V.dot(dir, up), V.dot(dir, right));
        let best = 0.6,
          bc = 1e9;
        for (let b = 0.35; b <= 0.91; b += 0.04) {
          const a = fa - b,
            cx = Math.cos(a),
            cy = Math.sin(a),
            tx = cx > 1e-3 ? (hw - ex) / cx : 1e9,
            ty = cy > 1e-3 ? (hh - ey) / cy : 1e9,
            cost = Math.max(0, Math.min(tx, ty)) + 4 * Math.abs(b - 0.6);
          if (cost < bc) {
            bc = cost;
            best = b;
          }
        }
        bendNow = bendNow == null || reduced ? best : bendNow + (best - bendNow) * 0.3;
        return V.norm(rotV(dir, N, -bendNow));
      }
      const armDir = () =>
        right
          ? V.norm(V.add(V.add(V.mul(right, 0.8), V.mul(up, 0.55)), V.mul(viewDir, -0.3)))
          : V.norm([0.6, 0.7, 0.4]);
      function handFrame(p) {
        let h;
        if (p.action === 'door' || p.surface === 'wall') h = [0, 0, -1];
        else if (p.action === 'drawer') h = V.mul(p.front, -1);
        else {
          const a = armDir();
          h = V.norm([-a[0], 0, -a[2]]);
        }
        const f = V.norm(V.add(V.mul(h, Math.cos(pose.pitch)), [0, -Math.sin(pose.pitch), 0])),
          r = V.norm(V.cross(f, [0, 1, 0]));
        return { f, r, n: V.cross(r, f) };
      }

      /* ── Per-frame shared values · 프레임마다 쓰는 공유 값 ──────────────────────────────────────────── */
      const dispOffset = {},
        liftAmt = {},
        tiltVec = {},
        roomLight = {},
        roomFlash = {},
        S = {},
        movedAt = {},
        spots =
          []; /* up to 4 spotlights a frame, each clipped to its room as if the room had walls */
      const smoothstep = (a, b, x) => {
        const t = clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
      const roomRect = id => (plans.find(r => r.id === id) || { rect: [-99, -99, 99, 99] }).rect;
      function touchVisual(p) {
        const d = dispOffset[p.id] || worldOffset(p),
          L = liftAmt[p.id] ?? 0,
          wall = p.surface === 'wall';
        return [
          p.x + d[0],
          (p.touchY || Math.min(p.height * 0.76, 1.55)) + d[1] + L * (wall ? 0.26 : 0.34),
          p.z + d[2] + (wall ? 0.25 * L : 0),
        ];
      }

      /* ── Touch points · 손이 닿는 위치 ──────────────────────────────────────────────────────────── */
      // Where each prop is actually touched: switch, handle, power button, key or the crown of the head.
      function handTouch(p) {
        if (p.action === 'grab') return touchVisual(p);
        if (p.action === 'light') {
          const t = p.touchAt;
          return [p.x + t[0], t[1] - 0.07 * handDip, p.z + t[2]];
        }
        if (p.action === 'camera') return [p.btn[0], p.btn[1] - 0.012 * handDip, p.btn[2]];
        if (p.action === 'duck') return [p.x, 1.2 + (S[p.id] || 0), p.z];
        if (p.action === 'teapot') return [p.x, p.minY + 0.33 + (S[p.id] || 0), p.z];
        if (p.action === 'arduino') return [p.btn[0], p.btn[1] - 0.012 * handDip, p.btn[2]];
        if (p.action === 'clock') return p.center;
        if (p.action === 'drawer') {
          const i = p._target ?? p.n - 1,
            s = S[p.id + ':' + i] || 0,
            o = p.depth / 2 + 0.05 + s;
          return [p.x + p.front[0] * o, p.base + (i + 0.62) * p.ch, p.z + p.front[2] * o];
        }
        if (p.action === 'chair') {
          const s = (S[p.id] || 0) * p.pull + 0.245;
          return [p.x - p.front[0] * s, 1.27, p.z - p.front[2] * s];
        }
        if (p.action === 'book') {
          const a = Math.PI * (S[p.id] || 0),
            sp = p.spine;
          return [
            sp[0] + 0.33 * Math.cos(a),
            sp[1] + 0.022 + 0.33 * Math.sin(a) + (S['living-table'] || 0),
            sp[2],
          ];
        }
        if (p.action === 'table') return [-1.0, 0.49, 3.42];
        if (p.action === 'plant')
          return p.kind === 'tree' ? [p.x + 0.18, 0.98, p.z + 0.3] : [p.x + 0.08, 0.86, p.z + 0.12];
        if (p.action === 'ball') return [p.x, 1.35 + (S[p.id] || 0), p.z];
        if (p.action === 'door') {
          const ang = -(springs['door:' + p.id]?.x ?? 0),
            hx = p.x - 0.56,
            hz = p.z + 0.51,
            dx = 0.99,
            dz = 0.11;
          return [
            hx + Math.cos(ang) * dx + Math.sin(ang) * dz,
            1.45,
            hz - Math.sin(ang) * dx + Math.cos(ang) * dz,
          ];
        }
        if (p.action === 'face') {
          // a tap on the crown, slightly forward of the top so the fingertip stays in view
          const ang = springs['turn:' + p.id]?.x || 0;
          const top = faceActive() ? ELIANE.top - 0.03 : 2.6;
          return [p.x + Math.sin(ang) * 0.12, top - 0.02 * handDip, p.z + Math.cos(ang) * 0.12];
        }
        if (p.action === 'robot') return [p.x + 0.12, 1.9, p.z + 0.05];
        if (p.id === 'graphics-crt') return [1.1, 1.12, -4.71];
        if (p.id === 'living-tv') return [-0.645, 0.92, 1.21];
        if (p.id === 'dev-computer') return [-4.72, 1.0, -3.97];
        if (p.action === 'sample') return [p.x, 1.835 + (springs['hop:' + p.id]?.x || 0), p.z];
        return [p.x, p.touchY || Math.min(p.height * 0.76, 1.55), p.z];
      }

      /* ── Hand animation · 손 애니메이션 ─────────────────────────────────────────────────────────── */
      function animateHand(now, dt) {
        if (pulse && now - pulse.time > (reduced ? 650 : 560)) pulse = null;
        const active =
          grabDrag?.p || (held ? propById[held] : null) || (pulse ? propById[pulse.id] : null);
        if (active) {
          handProp = active;
          handContact = poseFor(active);
        }
        handPresence = spring('hand', active ? 1 : 0, dt, active ? 230 : 110, active ? 0.92 : 1);
        if (!handProp || (!active && handPresence < 0.01)) {
          for (const o of hand) o.hidden = true;
          handProp = null;
          handDip = 0;
          return false;
        }
        const tp = POSES[active ? handContact : 'relax'],
          kp = reduced ? 1 : 1 - Math.pow(0.8, dt * 60);
        let blending = false;
        const bl = (a, b) => {
          const v = lerp(a, b, kp);
          if (Math.abs(v - b) > 0.002) blending = true;
          return Math.abs(v - b) > 0.002 ? v : b;
        };
        pose.c = pose.c.map((row, i) => row.map((v, j) => bl(v, tp.c[i][j])));
        pose.th = bl(pose.th, tp.th);
        pose.sp = bl(pose.sp, tp.sp);
        pose.pitch = bl(pose.pitch, tp.pitch);
        const p = handProp,
          q = handTouch(p),
          a = armDir(),
          away = 1 - handPresence;
        let dip = 0;
        if (pulse && pulse.id === p.id && !reduced) {
          const t = now - pulse.contact;
          dip = t > -70 && t < 240 ? Math.sin((Math.PI * (t + 70)) / 310) : 0;
        }
        handDip = dip;
        if (paperOn && placeCard(p, q, a, away, dip, now, active)) return true;
        const { f, r, n } = handFrame(p),
          th =
            handContact === 'pinch'
              ? solveThumb(
                  f,
                  r,
                  n,
                  p.id === 'living-mug'
                    ? 0.27
                    : p.surface === 'wall'
                      ? 0.1
                      : p.action === 'book' || p.action === 'light'
                        ? 0.06
                        : 0.2,
                )
              : pose.th;
        const g = handRig(f, r, n, pose, th),
          c0 = contactOf(handContact, g, f, n);
        const O = V.add(
            V.sub(q, c0),
            V.add(V.mul(a, away * 2.2), [
              0,
              (handContact === 'point' ? 0.05 : 0) - 0.07 * dip + 0.9 * away * away + 0.15 * away,
              0,
            ]),
          ),
          P = v => V.add(O, v);
        for (const o of hand) o.hidden = false;
        handCard.hidden = cardShadow.hidden = sleeveStrip.hidden = upperStrip.hidden = true;
        palm.pos = O;
        palm.scale = [0.84, 0.72, 0.34];
        palm.axis = [...r, ...f, ...n];
        heel.pos = P(V.add(V.mul(f, -0.2), V.mul(n, -0.02)));
        heel.scale = [0.76, 0.52, 0.36];
        heel.axis = palm.axis;
        const wr = P(V.mul(f, -0.34)),
          ao = V.norm(V.add(a, V.mul(f, -0.35)));
        seg(wrist, wr, V.add(wr, V.mul(ao, 0.45)), 0.54, 0.42, n);
        seg(forearm, V.add(wr, V.mul(ao, 0.35)), V.add(wr, V.mul(ao, 1.1)), 0.6, 0.5, n);
        seg(cuff, V.add(wr, V.mul(ao, 0.78)), V.add(wr, V.mul(ao, 1.02)), 0.84, 0.76, n);
        const E3 = V.add(wr, V.mul(ao, 1.9)),
          ud3 = upperDir(E3, ao, V.mul(viewDir, -1));
        seg(sleeve, V.add(wr, V.mul(ao, 0.95)), E3, 0.8, 0.72, n);
        elbowBall.pos = E3;
        elbowBall.scale = [0.8, 0.8, 0.72];
        elbowBall.axis = identity;
        seg(upperSleeve, E3, V.add(E3, V.mul(ud3, 14)), 0.84, 0.76, n);
        const widths = [
          [0.2, 0.18, 0.16],
          [0.21, 0.19, 0.17],
          [0.195, 0.175, 0.155],
          [0.175, 0.155, 0.135],
          [0.25, 0.22, 0.19],
        ];
        for (let i = 0; i < 5; i++) {
          const pts = g[i].map(P);
          for (let j = 0; j < 3; j++)
            seg(digits[i][j], pts[j], pts[j + 1], widths[i][j], widths[i][j] * 0.85, n);
          const td = V.norm(V.sub(pts[3], pts[2])),
            dors = V.norm(V.cross(r, td)),
            w = widths[i][2],
            np = V.add(V.add(pts[3], V.mul(td, -0.025)), V.mul(dors, w * 0.36));
          seg(
            nails[i],
            V.add(np, V.mul(td, -0.035)),
            V.add(np, V.mul(td, 0.02)),
            w * 0.7,
            w * 0.22,
            dors,
          );
        }
        // Contact shadow under the palm: darker and tighter as the hand gets closer to the surface.
        const sy = p.id === 'living-mug' ? 0.49 : 0.06,
          hgt = Math.max(0.05, O[1] - sy),
          al = p.surface === 'wall' ? 0 : (0.24 * handPresence) / (1 + hgt * 0.8);
        handShadow.forEach((o, i) => {
          const s = (0.7 + hgt * 0.22) * (1 + i * 0.3);
          o.pos = [O[0] - 0.06, sy + 0.002 + i * 0.001, O[2] + 0.06];
          o.scale = [s, 1, s * 1.15];
          o.axis = identity;
          o.alpha = al * [0.5, 0.3, 0.18][i];
          o.hidden = o.alpha < 0.004;
        });
        return blending || dip > 0 || !!pulse;
      }

      /* ── Labels and hints · 상태 문구와 힌트 ───────────────────────────────────────────────────────
         Text for the status line and the touch buttons.
         상태 줄과 버튼에 보이는 글 */
      function actionHint(p) {
        return {
          light: 'Click to switch light',
          computer: 'Hover to type, click to switch screen',
          screen: 'Click to switch television',
          door: 'Click to open / close',
          grab: 'Click to lift, drag or use arrow keys to move',
          robot: 'Click to wake / rest robot',
          face: 'Click to step through the rendering stages',
          sample: 'Click to cycle shading model',
          model: 'Click to pop the rooms up',
          map: 'Click to illuminate route map',
          drawer: 'Click a drawer to pull it out',
          chair: 'Click to pull out / tuck in',
          book: 'Click to open / close',
          table: 'Click to tap the table',
          plant: 'Click to spin and it blooms',
          ball: 'Click to bounce',
          camera: 'Click to take a photo',
          duck: 'Click to squeak',
          teapot: 'Click to boil',
          arduino: 'Press the button to run the sketch',
          clock: 'Click to spin twelve hours around',
          project: 'Click to view project',
        }[p.action];
      }
      function stateLabel(p) {
        const on = !!worldState.power[p.id];
        return (
          {
            light: p.spot
              ? on
                ? 'Spotlight off'
                : 'Spotlight on, lighting ' + p.subject
              : worldState.lights[p.room]
                ? 'Light off'
                : 'Light on',
            door: worldState.doors[p.id] ? 'Door open' : 'Door closed',
            sample: sampleMats[(worldState.variants[p.id] || 0) % sampleMats.length].name,
            computer: on ? 'Screen off' : 'Screen on',
            screen: on ? 'Television off' : 'Television on',
            robot: on ? 'Awake' : 'Resting',
            face: faceLabel(faceOf(worldState.variants[p.id] || 0)),
            map: on ? 'Route lit' : 'Route dimmed',
            drawer: drawerLabel(p),
            chair: on ? 'Pulled out' : 'Tucked in',
            book: on ? 'Open to sketch notes' : 'Closed',
            table: 'Tapped, things hop',
            plant: on ? 'In bloom' : 'Resting',
            ball: 'Bouncing',
            camera:
              (worldState.variants[p.id] || 0) +
              ' shot' +
              ((worldState.variants[p.id] || 0) === 1 ? '' : 's') +
              ', prints on the floor',
            duck: 'Squeak. Rubber duck debugging: explain the bug out loud',
            teapot: 'Whistling',
            arduino: on ? 'Sketch running, beep beep, LEDs chase' : 'Sketch stopped',
            clock: 'Twelve hours fly by, then back to now',
            model: 'A house inside the house',
          }[p.action] || actionHint(p)
        );
      }
      function drawerLabel(p) {
        const i = worldState.drawers[p.id];
        if (i == null) return 'Drawers closed';
        const names = p.n === 2 ? ['Lower', 'Upper'] : ['Bottom', 'Middle', 'Top'];
        return names[i] + ' drawer open';
      }

      /* ── Actions · 동작 실행 ────────────────────────────────────────────────────────────────────
         act() runs on click; applyAction() runs when the fingertip arrives.
         act() 는 클릭 때, applyAction() 은 손끝이 닿을 때 */
      // State changes land when the fingertip arrives, not at click time.
      // When the view is zoomed far out (or the window is narrow), touching something eases the camera in
      // towards it.
      function focusOn(p) {
        if (focus) return;
        const sp = goal.distance / Math.min(1, aspect / 1.34);
        if (sp <= 12.5) return;
        goal.distance = Math.max(6, (goal.distance * 10) / sp);
        const t = goal.target;
        goal.target = [lerp(t[0], p.x, 0.6), lerp(t[1], 0.5, 0.5), lerp(t[2], p.z, 0.6)];
        wake();
      }
      function act(p, point) {
        if (!p) return;
        if (p.action === 'project') {
          onProject(p.project);
          return;
        }
        focusOn(p);
        // Drawers: a pointer picks the drawer under it; a button or keyboard walks top to bottom, then
        // closes.
        if (p.action === 'drawer') {
          const cur = p._intent !== undefined ? p._intent : (worldState.drawers[p.id] ?? null);
          let next;
          if (point) {
            const i = clamp(Math.floor((point[1] - p.base) / p.ch), 0, p.n - 1);
            next = cur === i ? null : i;
          } else next = cur == null ? p.n - 1 : cur > 0 ? cur - 1 : null;
          p._next = next;
          p._intent = next;
          p._target = next ?? cur;
        }
        if (p.action === 'grab') {
          held = held === p.id ? null : p.id;
          pulse = null;
          if (held) sfx('pick');
          say(
            p.title,
            held ? 'Lifted. Arrow keys move it; click or Escape puts it down.' : 'Put down',
          );
          wake();
          return;
        }
        held = null;
        const now = performance.now();
        pulse = { id: p.id, time: now, contact: now + (reduced ? 0 : 190) };
        pending.push({ at: pulse.contact, fn: () => applyAction(p, performance.now()) });
        say(p.title, actionHint(p));
        wake();
      }
      function putDown() {
        const p = propById[held];
        held = null;
        if (p) say(p.title, 'Put down');
        wake();
      }
      function applyAction(p, now) {
        if (p.action === 'light' && p.spot) {
          worldState.power[p.id] = !worldState.power[p.id];
          lightSwitchedAt[p.id] = now;
          kick('wob:' + p.id, 1.4);
          sfx('click');
        } else if (p.action === 'light') {
          worldState.lights[p.room] = !worldState.lights[p.room];
          lightSwitchedAt[p.room] = now;
          kick('wob:' + p.id, 2.6);
          sfx('click');
        } else if (p.action === 'door') {
          worldState.doors[p.id] = !worldState.doors[p.id];
          if (worldState.doors[p.id]) kick('door:' + p.id, 1.6);
          sfx(worldState.doors[p.id] ? 'doorOpen' : 'doorClose');
        } // the seal pops, then the door swings
        else if (p.action === 'sample') {
          worldState.variants[p.id] = ((worldState.variants[p.id] || 0) + 1) % sampleMats.length;
          kick('hop:' + p.id, 3.2);
          sfx('boing');
        } else if (p.action === 'drawer') {
          const was = worldState.drawers[p.id];
          worldState.drawers[p.id] = p._next;
          sfx(p._next == null ? 'drawerClose' : 'drawerOpen');
          if (was != null && p._next != null) sfx('drawerClose');
        } else if (p.action === 'chair') {
          worldState.power[p.id] = !worldState.power[p.id];
          kick('chairWob:' + p.id, 2.2);
          sfx('scrape');
        } else if (p.action === 'book') {
          worldState.power[p.id] = !worldState.power[p.id];
          sfx('page');
        } else if (p.action === 'table') {
          kick('hop:' + p.id, 1.5);
          sfx('thud');
        } else if (p.action === 'model') {
          kick('hop:' + p.id, 2.4);
          sfx('pop');
        } else if (p.action === 'plant') {
          worldState.power[p.id] = !worldState.power[p.id];
          worldState.variants[p.id] = (worldState.variants[p.id] || 0) + 1;
          kick('rustle:' + p.id, 3.4);
          sfx('rustle');
          if (worldState.power[p.id]) sfx('pop');
        } else if (p.action === 'camera') {
          const n = (worldState.variants[p.id] = (worldState.variants[p.id] || 0) + 1);
          shotAt[p.id] = now;
          photoAt[p.id + ':' + ((n - 1) % 3)] = now;
          kick('rec:' + p.id, -1.1);
          sfx('shutter');
        } else if (p.action === 'duck') {
          worldState.variants[p.id] = (worldState.variants[p.id] || 0) + 1;
          kick('sq:' + p.id, -7);
          kick('hop:' + p.id, 2.4);
          sfx('squeak');
        } else if (p.action === 'teapot') {
          brewAt[p.id] = now;
          sfx('whistle');
        } else if (p.action === 'arduino') {
          const run = (worldState.power[p.id] = !worldState.power[p.id]);
          sfx('click');
          setTimeout(() => {
            if (!disposed) sfx(run ? 'chirp' : 'chirpOff');
          }, 60);
        } else if (p.action === 'clock') {
          worldState.variants[p.id] = (worldState.variants[p.id] || 0) + 1;
          sfx('cuckoo');
        } else if (p.action === 'ball') {
          kick('hop:' + p.id, 5.4);
          sfx('bop');
        } else if (p.action === 'face') {
          facePrev = faceOf(worldState.variants[p.id] || 0);
          worldState.variants[p.id] = (worldState.variants[p.id] || 0) + 1;
          faceStage = faceOf(worldState.variants[p.id]);
          faceAt = now;
          syncStageButtons();
          kick('turn:' + p.id, 1.1);
          if (!faceActive() && legacyStage(faceStage) === 1) {
            talkStart = now;
            talkUntil = now + 2400;
            sfx('murmur');
          } else sfx('scan');
        } else {
          worldState.power[p.id] = !worldState.power[p.id];
          const on = worldState.power[p.id];
          if (p.action === 'robot') {
            kick('nod:' + p.id, on ? 2.8 : -1.6);
            if (on) robotWokeAt = now;
            sfx(on ? 'beep' : 'down');
          } else if (p.action === 'map') sfx('click');
          else sfx(on ? 'crtOff' : 'crtOn');
        }
        say(p.title, stateLabel(p));
        wake();
      }

      /* ── World update · 월드 업데이트 ─────────────────────────────────────────────────────────────
         Every frame: springs, lights, spotlights and each object's pose from its base pose.
         매 프레임 스프링 · 조명 · 스포트라이트, 각 오브젝트를 기본 자세에서 다시 계산 */
      let hoverWeights = {};
      function updateWorld(dt, now) {
        animating = false;
        const k = reduced ? 1 : 1 - Math.pow(1 - 0.38, dt * 60),
          hw = id => hoverWeights[id] || 0;
        for (const p of props) {
          const v = hw(p.id),
            t = hover === p.id ? 1 : 0,
            n = Math.abs(v - t) < 0.015 ? t : lerp(v, t, k);
          hoverWeights[p.id] = n;
          if (n !== t) animating = true;
        }
        spots.length = 0;
        for (const r of plans) {
          roomFlash[r.id] = 0;
          const on = worldState.lights[r.id] ? 0 : 1,
            since = now - (lightSwitchedAt[r.id] ?? -1e9);
          let L = spring('light:' + r.id, on, dt, 220, 1);
          if (on && since < 320 && !reduced) {
            L *= Math.sin(since * 0.085) > -0.25 ? 1 : 0.2;
            animating = true;
          }
          roomLight[r.id] = clamp(L, 0, 1);
        }
        for (const p of props) {
          const id = p.id,
            hov = hw(id);
          if (p.action === 'grab') {
            if (p.surface === 'wall' && held !== id) settleFrame(p);
            const o = worldOffset(p),
              lifted = held === id && (handPresence > 0.75 || reduced);
            liftAmt[id] = spring(
              'lift:' + id,
              lifted ? 1 : 0,
              dt,
              lifted ? 190 : 150,
              lifted ? 0.7 : 0.55,
              0,
              0.3,
              v => {
                sfx(p.surface === 'wall' ? 'thud' : 'clink');
                kick('wob:' + id, Math.min(3, v * 0.25));
              },
            );
            dispOffset[id] = [0, 1, 2].map(i =>
              spring('d' + i + ':' + id, o[i], dt, lifted ? 260 : 120, 0.85),
            );
            const vel = [0, 2].map(i => springs['d' + i + ':' + id].v),
              on = liftAmt[id] > 0.2 ? 1 : 0;
            tiltVec[id] = [
              spring('tx:' + id, clamp(vel[0] * 0.09, -0.45, 0.45) * on, dt, 70, 0.28),
              spring('tz:' + id, clamp(vel[1] * 0.09, -0.45, 0.45) * on, dt, 70, 0.28),
            ];
            spring('wob:' + id, 0, dt, 260, 0.16);
          } else if (p.action === 'door')
            S[id] = -spring('door:' + id, worldState.doors[id] ? 1.35 : 0, dt, 95, 0.42, 0, 0.18); // opening amount; the frame is a floor, so the closing door bumps instead of swinging into the shelves
          else if (p.action === 'drawer') {
            for (let i = 0; i < p.n; i++)
              S[id + ':' + i] = spring(
                'drw:' + id + ':' + i,
                worldState.drawers[id] === i ? 0.34 : 0,
                dt,
                150,
                0.6,
              );
          } else if (p.action === 'chair') {
            S[id] = spring('chair:' + id, worldState.power[id] ? 1 : 0, dt, 110, 0.62);
            spring('chairWob:' + id, 0, dt, 160, 0.22);
          } else if (p.action === 'book')
            S[id] = spring('book:' + id, worldState.power[id] ? 1 : 0, dt, 70, 0.78);
          else if (p.action === 'table')
            S[id] = spring('hop:' + id, 0, dt, 260, 0.25, 0, 0.3, v => sfx('clink'));
          else if (p.action === 'model') S[id] = spring('hop:' + id, 0, dt, 150, 0.3);
          else if (p.action === 'plant') {
            S[id] = spring('rustle:' + id, 0, dt, 90, 0.12);
            S[id + ':spin'] = spring(
              'pspin:' + id,
              (worldState.variants[id] || 0) * 2 * Math.PI,
              dt,
              40,
              0.55,
            );
            S[id + ':bloom'] = spring('bloom:' + id, worldState.power[id] ? 1 : 0, dt, 120, 0.45);
          } else if (p.action === 'camera') {
            S[id] = spring('rec:' + id, 0, dt, 300, 0.32);
            const f = reduced ? 0 : Math.exp(-(now - (shotAt[id] ?? -1e9)) / 110);
            roomFlash[p.room] = Math.max(roomFlash[p.room] || 0, 0.45 * f);
            S[id + ':flash'] = f > 0.01 ? f : 0;
            if (f > 0.02) {
              const fp = [p.x + p.front[0] * 0.12, 1.45, p.z + p.front[2] * 0.12];
              spots.push({
                pos: fp,
                dir: V.norm(V.sub(p.aim, fp)),
                col: [1.8, 1.8, 1.9].map(v => v * f),
                rect: roomRect(p.room),
              });
            }
            // the flash lights what the lens sees, not the whole screen
            if (f > 0.01 || now - (shotAt[id] ?? -1e9) < 900) animating = true;
          } else if (p.action === 'duck') {
            S[id] = spring('hop:' + id, 0, dt, 90, 0.1, 0, 0.45, v => kick('sq:' + id, v * 0.35));
            spring('sq:' + id, 0, dt, 520, 0.32);
            S[id + ':spin'] = spring(
              'dspin:' + id,
              ((worldState.variants[id] || 0) * Math.PI) / 2,
              dt,
              70,
              0.5,
            );
          } else if (p.action === 'teapot') {
            const t = now - (brewAt[id] ?? -1e9);
            S[id + ':brew'] = t < 1800 && !reduced ? t : -1;
            if (S[id + ':brew'] >= 0) animating = true;
          } else if (p.action === 'arduino') {
            if (worldState.power[id] && selected === 'utility' && !reduced) animating = true;
          } // the sketch chases the LEDs while it runs
          else if (p.action === 'clock')
            S[id] = spring(
              'warp:' + id,
              (worldState.variants[id] || 0) * 24 * Math.PI,
              dt,
              18,
              0.85,
            ); // twelve turns of the minute hand = one of the hour hand: back on real time
          else if (p.action === 'ball') {
            S[id] = spring('hop:' + id, 0, dt, 55, 0.02, 0, 0.62, v => {
              kick('sq:' + id, v * 0.35);
              if (v > 1.2) sfx('bop');
            });
            spring('sq:' + id, 0, dt, 520, 0.32);
          } else if (p.action === 'face') {
            S[id] = spring('turn:' + id, -0.22 * hov, dt, 60, 0.5);
            faceStage = faceOf(worldState.variants[id] || 0);
            const ft = (now - faceAt) / 850;
            if (ft < 1 && !reduced) {
              // the scan sweeps from just above the bust to its base (Éliane is shorter than the mannequin)
              faceScan = faceActive()
                ? lerp(ELIANE.top + 0.05, ELIANE.plinth - 0.01, smoothstep(0, 1, ft))
                : lerp(2.8, 0.9, smoothstep(0, 1, ft));
              animating = true;
            } else {
              faceScan = -10;
              facePrev = faceStage;
            }
            if (
              !faceActive() &&
              legacyStage(faceStage) === 4 &&
              selected === 'research' &&
              !reduced
            )
              animating = true; // the mannequin's drifting point dust
            if (faceActive()) {
              // Levels of detail load when the size on screen asks for them (drawFace). The anchor table and
              // the papercraft model are fetched a stage or two before they are shown.
              if (faceStage >= 4) faceAssets.anchors(faceLod.level);
              if (faceStage >= 6) faceAssets.request('Papercraft');
            }
          } // face pipeline: the scan line sweeps the next stage in from the top
          else if (p.action === 'robot') {
            S[id] = spring('turn:' + id, worldState.power[id] ? 0.5 : 0, dt, 70, 0.5);
            spring('nod:' + id, 0, dt, 90, 0.25);
            S[id + ':arm'] = spring('arm:' + id, worldState.power[id] ? 1 : 0, dt, 80, 0.55);
          } else if (p.action === 'computer' || p.action === 'screen')
            S[id] = spring(
              'scr:' + id,
              worldState.power[id] ? 1 : 0,
              dt,
              worldState.power[id] ? 120 : 80,
              1,
            );
          else if (p.action === 'map')
            S[id] = spring('map:' + id, worldState.power[id] ? 1 : 0, dt, 90, 0.9);
          else if (p.action === 'sample') {
            S[id] = spring('hop:' + id, 0.12 * hov, dt, 120, 0.38);
            S[id + ':spin'] = spring(
              'spin:' + id,
              ((worldState.variants[id] || 0) * Math.PI) / 2,
              dt,
              80,
              0.45,
            );
          } else if (p.action === 'light') {
            spring('wob:' + id, 0, dt, 140, 0.14);
            if (p.spot) {
              const on = worldState.power[id] ? 0 : 1,
                since = now - (lightSwitchedAt[id] ?? -1e9);
              let L = spring('spot:' + id, on, dt, 200, 1);
              if (on && since < 300 && !reduced) {
                L *= Math.sin(since * 0.09) > -0.2 ? 1 : 0.25;
                animating = true;
              }
              S[id] = clamp(L, 0, 1);
              if (S[id] > 0.001)
                spots.push({
                  pos: p.spot.pos,
                  dir: p.spot.dir,
                  col: [1.15, 1.0, 0.78].map(v => v * S[id]),
                  rect: roomRect(p.room),
                  occ: p.spot.occ,
                });
            }
          }
        }
        const head = propById['research-head'],
          fridge = propById['utility-fridge'],
          robot = propById['design-robot'];
        const talking = now < talkUntil && !reduced,
          tt = (now - talkStart) / 1000,
          jaw = talking
            ? Math.max(0, Math.sin(tt * 15)) * (0.55 + 0.45 * Math.sin(tt * 3.3 + 1))
            : 0;
        if (talking) animating = true;
        const awakeHere = worldState.power['design-robot'] && selected === 'design' && !reduced,
          blink = awakeHere && now % 3200 < 130;
        if (awakeHere) animating = true;
        const pressing = handDip > 0 && handProp ? handTouch(handProp) : null,
          camRight = right ? V.norm([right[0], 0, right[2]]) : [1, 0, 0];
        const tableHop = S['living-table'] || 0,
          wave =
            now - robotWokeAt < 1900 && !reduced
              ? Math.sin((now - robotWokeAt) * 0.014) * (1 - (now - robotWokeAt) / 1900)
              : 0;
        if (wave) animating = true;
        // Steam only rises from the resting mug, in WebGL, with the living room open.
        const steamOn =
          !!gl && !reduced && selected === 'living' && (liftAmt['living-mug'] ?? 0) < 0.05;
        if (steamOn) animating = true;
        for (const o of objects) {
          const a = hw(o.prop),
            p = propById[o.prop];
          o.pos = [...o.basePos];
          o.rot = o.baseRot;
          o.glow = o.baseGlow;
          o.color = o.baseColor;
          o.pattern = o.basePattern;
          o.scale = [...o.baseScale];
          o.axis = o.baseAxis;
          o.hidden = false;
          if (o.part === 'chase') {
            const run = worldState.power[o.prop],
              here = selected === 'utility' || run,
              on = run
                ? reduced || Math.floor(now / 200) % 3 === o.k
                : o.k === 0 && selected === 'utility' && !reduced && now % 1000 < 500;
            o.glow = on && here ? 1.8 : 0.08;
            if (!(on && here)) o.color = o.baseColor.map(v => v * 0.55);
          }
          if (o.part === 'blink') {
            const on =
              selected === 'utility' &&
              !reduced &&
              now % (worldState.power[o.prop] ? 260 : 1000) <
                (worldState.power[o.prop] ? 130 : 500);
            o.glow = on ? 1.6 : 0.1;
            if (!on) o.color = o.baseColor.map(v => v * 0.6);
          }
          if (!p) continue;
          if (p.action === 'grab') {
            const d = dispOffset[p.id] || [0, 0, 0],
              L = liftAmt[p.id] || 0,
              wall = p.surface === 'wall';
            if (o.part === 'shadow') {
              o.alpha = o.shadowAlpha * clamp(L, 0, 1);
              o.hidden = o.alpha < 0.004;
              o.pos = V.add(o.pos, wall ? [d[0] + 0.05 * L, d[1] - 0.05 * L, 0] : [d[0], 0, d[2]]);
              const s = 1 + L * 0.35;
              o.scale = [o.baseScale[0] * s, 1, o.baseScale[2] * s];
              continue;
            }
            o.pos = V.add(o.pos, d);
            o.pos[1] += L * (wall ? 0.26 : 0.34);
            if (wall) o.pos[2] += 0.25 * L;
            // Hanging from the fingers, the bottom lags behind motion; a drop adds a short wobble.
            const pivot = touchVisual(p),
              t = tiltVec[p.id] || [0, 0],
              w = springs['wob:' + p.id]?.x || 0;
            if (wall) {
              const ang = -t[0] * 1.1 + w * 0.05;
              if (Math.abs(ang) > 1e-4) applyGroup(o, pivot, axisAngle([0, 0, 1], ang));
            } else {
              const m = Math.hypot(t[0], t[1]);
              if (m > 1e-4) applyGroup(o, pivot, axisAngle(V.cross([0, 1, 0], [t[0], 0, t[1]]), m));
              if (Math.abs(w) > 1e-4)
                applyGroup(o, [p.x + d[0], 0.49, p.z + d[2]], axisAngle(camRight, w * 0.05));
            }
          }
          if (o.drawer != null) {
            const s = S[p.id + ':' + o.drawer] || 0;
            if (s < 0.004 && o.part !== 'front') {
              o.hidden = true;
              continue;
            }
            if (s) {
              o.pos[0] += p.front[0] * s;
              o.pos[2] += p.front[2] * s;
            }
          } // a closed drawer shows only its front
          if (p.action === 'chair') {
            const s = (S[p.id] || 0) * p.pull,
              w = springs['chairWob:' + p.id]?.x || 0;
            if (s) {
              o.pos[0] -= p.front[0] * s;
              o.pos[2] -= p.front[2] * s;
            }
            const ang = 0.2 * (S[p.id] || 0) + 0.06 * w;
            if (Math.abs(ang) > 1e-4) rotY(o, p.x - p.front[0] * s, p.z - p.front[2] * s, ang);
          }
          if (o.part === 'leaf') {
            const s = S[p.id] || 0;
            if (s > 1e-4) applyGroup(o, p.spine, axisAngle([0, 0, 1], Math.PI * s));
          }
          if (
            tableHop &&
            (o.part === 'onTable' ||
              p.id === 'living-book' ||
              (p.id === 'living-mug' && o.part !== 'shadow' && (liftAmt['living-mug'] ?? 0) < 0.05))
          )
            o.pos[1] +=
              tableHop * (p.id === 'living-book' ? 1 : p.id === 'living-mug' ? 0.75 : 0.5);
          if (o.part === 'steam') {
            if (!steamOn) {
              o.hidden = true;
              continue;
            }
            const ph = (now / 2600 + o.steamPhase) % 1;
            o.pos[1] += ph * 0.42;
            o.pos[0] += Math.sin(ph * 6.3 + o.steamPhase * 9) * 0.035;
            o.alpha = 0.2 * Math.sin(Math.PI * ph);
            const g = 1 + ph * 1.4;
            o.scale = [o.baseScale[0] * g, o.baseScale[1] * g, o.baseScale[2] * g];
            continue;
          }
          if (o.part === 'foliage') {
            const w = S[p.id] || 0;
            if (Math.abs(w) > 1e-4)
              applyGroup(o, [p.x, 0.37, p.z], axisAngle(camRight, w * 0.11 * o.sway));
          }
          if (o.part === 'bloom') {
            const b = S[p.id + ':bloom'] || 0;
            if (b < 0.02) {
              o.hidden = true;
              continue;
            }
            o.pos = V.add(o.bo, V.mul(V.sub(o.pos, o.bo), b));
            o.scale = o.scale.map(v => v * b);
          }
          if (p.action === 'plant') {
            const a = S[p.id + ':spin'] || 0;
            if (Math.abs(a) > 1e-4) rotY(o, p.x, p.z, a);
          }
          if (p.action === 'duck') {
            const a = S[p.id + ':spin'] || 0;
            if (Math.abs(a) > 1e-4) rotY(o, p.x, p.z, a);
          }
          if (p.action === 'ball' || p.action === 'duck') {
            o.pos[1] += S[p.id] || 0;
            const q = springs['sq:' + p.id]?.x || 0;
            if (Math.abs(q) > 1e-4) {
              const c = [p.x, (p.rest ?? 0.73) + (S[p.id] || 0), p.z],
                k = clamp(q * 0.1, -0.25, 0.25);
              o.pos = V.add(c, [
                (o.pos[0] - c[0]) * (1 + k * 0.5),
                (o.pos[1] - c[1]) * (1 - k),
                (o.pos[2] - c[2]) * (1 + k * 0.5),
              ]);
              o.scale = [
                o.scale[0] * (1 + k * 0.5),
                o.scale[1] * (1 - k),
                o.scale[2] * (1 + k * 0.5),
              ];
            }
          }
          if (p.action === 'camera') {
            if (o.part === 'photo') {
              const n = worldState.variants[p.id] || 0;
              if (n <= o.k) {
                o.hidden = true;
                continue;
              }
              const t = clamp((now - (photoAt[p.id + ':' + o.k] ?? -1e9)) / 850, 0, 1),
                e = 1 - Math.pow(1 - t, 2),
                end = [
                  p.x + (o.k - 1) * 0.27,
                  0.062 + 0.004 * o.k + o.dy,
                  p.z + 0.5 + 0.07 * (o.k % 2),
                ],
                st = [p.x, 1.47 + o.dy, p.z];
              o.pos = [
                lerp(st[0], end[0], e),
                lerp(st[1], end[1], t) + Math.sin(Math.PI * t) * 0.55,
                lerp(st[2], end[2], e),
              ];
              o.rot = o.baseRot + (o.k - 1) * 0.45 + (1 - e) * 5.2;
              continue;
            }
            if (o.basePos[1] > 1.05) {
              const r = S[p.id] || 0;
              o.pos[0] += p.front[0] * r * 0.6;
              o.pos[2] += p.front[2] * r * 0.6;
            }
            const f = S[p.id + ':flash'] || 0;
            if (f) {
              if (o.part === 'flash') {
                o.glow = o.baseGlow + 3.2 * f;
                o.color = o.baseColor.map(v => lerp(v, 1, f));
              } else if (o.part === 'lens') o.glow = o.baseGlow + 1.4 * f;
              else if (o.part === 'tally') o.glow = o.baseGlow + 2 * f;
            }
          }
          if (p.action === 'teapot') {
            const t = S[p.id + ':brew'] ?? -1;
            if (o.part === 'puff') {
              if (t < 0 || !gl) {
                o.hidden = true;
                continue;
              }
              const ph = (t / 700 + o.k / 3) % 1,
                fade = Math.min(1, (1800 - t) / 500);
              o.pos = [
                p.spout[0] + ph * 0.22,
                p.spout[1] + ph * 0.38,
                p.spout[2] + Math.sin(ph * 7 + o.k) * 0.03,
              ];
              o.alpha = 0.32 * Math.sin(Math.PI * ph) * fade;
              const g = 1 + ph * 1.6;
              o.scale = o.baseScale.map(v => v * g);
              continue;
            }
            if (o.part === 'lid' && t >= 0)
              o.pos[1] += Math.abs(Math.sin(t * 0.045)) * 0.035 * (1 - t / 1800);
          }
          if (p.action === 'arduino' && o.part === 'btn' && handProp === p)
            o.pos[1] -= 0.01 * handDip;
          if (p.action === 'clock' && (o.part === 'hand' || o.part === 'pend')) {
            const c = p.center;
            if (o.part === 'pend') {
              const sw = Math.sin(now * 0.0042) * 0.16;
              applyGroup(o, [c[0], c[1] - 0.36, o.pos[2]], axisAngle([0, 0, 1], sw));
            } else {
              const d = new Date(),
                W = S[p.id] || 0,
                sec = d.getSeconds() + d.getMilliseconds() / 1000,
                m = d.getMinutes() + sec / 60,
                h = (d.getHours() % 12) + m / 60,
                a =
                  o.hk === 's'
                    ? (sec / 60) * 2 * Math.PI
                    : o.hk === 'm'
                      ? (m / 60) * 2 * Math.PI + W
                      : (h / 12) * 2 * Math.PI + W / 12;
              applyGroup(o, [c[0], c[1], o.pos[2]], axisAngle([0, 0, 1], -a));
            }
          }
          if (o.part === 'armL' || o.part === 'armR') {
            const side = o.part === 'armR' ? 1 : -1,
              up = S[robot.id + ':arm'] || 0,
              ang = side * (up * (side > 0 ? 1.05 : 0.35) + (side > 0 ? wave * 0.45 : 0));
            if (Math.abs(ang) > 1e-4)
              applyGroup(o, [robot.x + side * 0.45, 1.12, robot.z], axisAngle([0, 0, 1], ang));
          }
          if (o.anim === 'head') {
            if (o.legacy && faceActive()) o.hidden = true;
            if (o.eliane) {
              if (!faceActive()) o.hidden = true;
              else if (!gl) {
                // CPU: LOD2 (or the papercraft) with one colour per triangle in the textured stages
                const paper = faceStage === 7 && faceAssets.ready('Papercraft'),
                  sl = paper || faceAssets.ready('LOD2');
                if (!sl) o.hidden = true;
                else {
                  o.mesh = sl.gpu.mesh;
                  o.triColors = faceStage === 0 || paper ? sl.gpu.colors : null;
                }
              }
            }
            if (o.part === 'jaw') o.pos[1] -= jaw * 0.04;
            if (o.part === 'mouth') {
              o.scale[1] = o.baseScale[1] * Math.max(0.05, jaw);
              o.hidden = jaw < 0.04;
            }
            if (o.fk === 6 && !reduced) {
              o.pos[0] += Math.sin(now * 0.0007 + o.di) * 0.03;
              o.pos[1] += Math.sin(now * 0.0009 + o.di * 1.7) * 0.03;
            }
            if (!gl && o.fk) {
              const s = legacyStage(faceStage),
                lo = s === 3 || s === 7;
              if (
                (o.fk === 1 && lo) ||
                (o.fk === 2 && !lo) ||
                // the low-poly papercraft (7) keeps its eyes, lips and hair; the shader paints them on WebGL
                ((o.fk === 9 || o.fk === 7) && s === 3) ||
                ((o.fk === 4 || o.fk === 10) && s !== 6 && s !== 7) ||
                (o.fk === 5 && !(s <= 1 || s === 5)) ||
                (o.fk === 6 && s !== 4)
              )
                o.hidden = true;
              if (s === 4) o.color = [0.64, 0.31, 0.77];
              else if (s === 6 || s === 7)
                o.color =
                  o.fk === 7
                    ? [0.76, 0.38, 0.42]
                    : o.fk === 8
                      ? [0.12, 0.13, 0.15]
                      : o.fk === 9
                        ? [0.93, 0.92, 0.9]
                        : o.fk === 4
                          ? o.baseColor
                          : o.fk === 10
                            ? o.baseColor
                            : [0.93, 0.78, 0.72];
            }
            // CPU fallback: no per-pixel stages, so the pieces are swapped and recoloured above.
            rotY(o, head.x, head.z, S[head.id] || 0);
            if (jaw) applyGroup(o, [head.x, 1.2, head.z], axisAngle(camRight, jaw * 0.025));
          }
          if (o.anim === 'fridge') rotY(o, fridge.x - 0.56, fridge.z + 0.51, S[fridge.id] || 0);
          else if (p === fridge && o.basePos[1] > 1.38 && o.basePos[1] < 2.0)
            o.glow += 0.32 * clamp(-(S[fridge.id] || 0) / 1.35, 0, 1); // interior light
          if (p === robot) {
            const turn = S[robot.id] || 0,
              on = clamp(turn / 0.5, 0, 1);
            if (o.basePos[1] > 1.2) {
              rotY(o, robot.x, robot.z, turn);
              const nod = springs['nod:' + robot.id]?.x || 0;
              if (Math.abs(nod) > 1e-4)
                applyGroup(
                  o,
                  [robot.x, 1.2, robot.z],
                  axisAngle([Math.cos(turn), 0, -Math.sin(turn)], nod * 0.12),
                );
            }
            if (o.baseGlow > 0) {
              o.glow = lerp(o.baseGlow, 1.8, on);
              o.color = o.baseColor.map((v, i) => lerp(v, [0.7, 0.96, 0.82][i], on));
              if (blink && o.basePos[1] > 1.2)
                o.scale = [o.scale[0], o.scale[1] * 0.15, o.scale[2]];
            }
          }
          if (p.action === 'light') {
            const L = p.spot ? (S[p.id] ?? 1) : (roomLight[p.room] ?? 1),
              w = springs['wob:' + p.id]?.x || 0;
            if (o.part === 'chain' && handProp === p) o.pos[1] -= 0.07 * handDip;
            if (o.baseGlow > 0) {
              o.glow = o.baseGlow * L;
              o.color = o.baseColor.map(v => v * lerp(0.55, 1, L));
            }
            if (Math.abs(w) > 1e-4) applyGroup(o, [p.x, 0, p.z], axisAngle(camRight, w * 0.045));
          }
          if (p.action === 'computer' || p.action === 'screen') {
            const s = S[p.id] || 0;
            if (s > 0) {
              if (o.basePattern === 4) {
                if (s > 0.985) o.hidden = true;
                else {
                  const vy = Math.max(0.02, 1 - s * 1.25),
                    vx = s > 0.75 ? Math.max(0.02, 1 - (s - 0.75) * 4) : 1;
                  o.scale = [o.baseScale[0] * vx, o.baseScale[1] * vy, o.baseScale[2]];
                  o.glow = o.baseGlow + 2.4 * s * (1 - s);
                }
              } else if (o.baseGlow > 0) {
                o.glow = o.baseGlow * (1 - 0.9 * s);
                o.color = o.baseColor.map(v => v * (1 - 0.5 * s));
              }
            }
          }
          if (p.action === 'map' && o.basePattern === 4)
            o.glow = lerp(o.baseGlow, 0.95, S[p.id] || 0);
          // the miniature's two rooms pop up, the second a beat behind
          if (p.action === 'model' && o.part === 'mroom')
            o.pos[1] += Math.max(0, (S[p.id] || 0) * (o.k ? 0.7 : 1));
          if (p.action === 'sample' && o.kind === 'sphere') {
            o.pos[1] += S[p.id] || 0;
            o.rot += S[p.id + ':spin'] || 0;
            const m = sampleMats[(worldState.variants[p.id] || 0) % sampleMats.length];
            o.color = [0.6, 0.7, 0.72];
            o.pattern = 0;
            o.glow = 0;
            o.shade = m.shade;
          }
          if (
            pressing &&
            (p.action === 'computer' || p.action === 'map') &&
            o.kind === 'box' &&
            o.baseScale[1] < 0.02 &&
            Math.hypot(o.basePos[0] - pressing[0], o.basePos[2] - pressing[2]) < 0.1
          )
            o.pos[1] -= 0.012 * handDip; // key travel
          if (o.baseGlow > 0) o.glow += 0.18 * a;
        }
        return animating;
      }

      /* ── Room labels and panel · 방 라벨과 패널 ─────────────────────────────────────────────────── */
      // Base labels are projected DOM buttons, not embedded into the render.
      const roomById = id => plans.find(r => r.id === id);
      function roomProjects(id) {
        return projects
          .filter(p =>
            id === 'living'
              ? p.featured
              : id === 'graphics'
                ? p.category === 'Graphics'
                : id === 'research'
                  ? p.category === 'Research'
                  : id === 'development'
                    ? p.category === 'Development'
                    : id === 'design'
                      ? p.category === 'Design'
                      : id === 'utility'
                        ? p.category === 'Side projects'
                        : true,
          )
          .sort((a, b) => a.priority - b.priority);
      }

      /* ── Camera, theme and selection · 카메라 · 테마 · 방 선택 ────────────────────────────────────── */
      let cam = remembered ? structuredClone(remembered.cam) : structuredClone(defaultCam),
        goal = structuredClone(cam),
        selected = remembered?.selected || null,
        hover = null,
        debug = 0,
        frame = 0,
        disposed = false,
        night = 0,
        nightGoal = 0,
        dirty = true,
        drag = null,
        VP = null,
        eye = null,
        right = null,
        up = null,
        viewDir = null,
        aspect = 1,
        span = 25,
        rect = null,
        focus = null; // Éliane focus view: { saved } holds the camera to return to
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      function updateTheme() {
        nightGoal =
          document.documentElement.dataset.theme === 'dark' ||
          (!document.documentElement.dataset.theme &&
            matchMedia('(prefers-color-scheme: dark)').matches)
            ? 1
            : 0;
        dirty = true;
        wake();
      }
      function setPanel() {
        if (!selected) {
          panel.hidden = true;
          return;
        }
        const r = roomById(selected);
        if (!r) {
          panel.hidden = true;
          return;
        }
        panel.hidden = false;
        panel.replaceChildren();
        if (focus) return focusPanel();
        let top = document.createElement('div');
        top.className = 'scene-panel-top';
        let t = document.createElement('h2');
        t.textContent = r.name;
        let b = document.createElement('button');
        b.className = 'scene-close';
        b.textContent = '×';
        b.setAttribute('aria-label', 'Return to house overview');
        b.onclick = reset;
        top.append(t, b);
        panel.append(top);
        for (const p of roomProjects(selected)) {
          const a = document.createElement('a');
          a.href = '#/project/' + p.id;
          a.textContent = p.title;
          panel.append(a);
        }
        if (!roomProjects(selected).length) {
          let p = document.createElement('p');
          p.textContent = 'No projects yet.';
          panel.append(p);
        }
        const sub = document.createElement('div');
        sub.className = 'touch-heading';
        sub.textContent = 'Things to touch';
        panel.append(sub);
        for (const p of props.filter(p => p.room === selected && p.action !== 'project')) {
          const b = document.createElement('button');
          b.className = 'touch-action';
          b.dataset.touch = p.id;
          b.textContent = p.title;
          b.title = actionHint(p);
          b.onclick = () => act(p);
          b.onkeydown = e => {
            if (held === p.id && nudgeHeld(e.key)) e.preventDefault();
            else if (e.key === 'Escape' && held) {
              e.preventDefault();
              putDown();
            }
          };
          b.onpointerenter = () => setHover(p.id);
          b.onpointerleave = () => setHover(null);
          b.onfocus = () => setHover(p.id);
          b.onblur = () => setHover(null);
          panel.append(b);
          if (p.id === 'research-head' && faceActive()) {
            const f = document.createElement('button');
            f.className = 'touch-focus';
            f.textContent = 'Focus on Éliane';
            f.title = 'A close view of the bust. Escape returns.';
            f.onclick = enterFocus;
            panel.append(f);
          }
        }
      }

      /* ── Éliane focus view · 얼굴 모형 집중 보기 ───────────────────────────────────────────────── */
      // A camera of its own around the bust, with its own zoom and tilt limits, so the house keeps its
      // minimum distance. Touching her still steps the stages; the panel also picks a stage directly
      // (no hand, no turn). Escape, × or Overview leave; the camera eases back to where it was.
      const FOCUS = { span: 1.45, yaw: 0.3, pitch: 0.1, zoom: [0.3, 4], tilt: [-0.05, 0.9] };
      function zoomClamp(d) {
        return focus ? clamp(d, ...FOCUS.zoom) : clamp(d, 6, 38);
      }
      // in focus the camera stays in front of her, so the room's walls never come between
      function yawClamp(v) {
        return focus ? clamp(v, FOCUS.yaw - 1.25, FOCUS.yaw + 1.25) : v;
      }
      function pitchClamp(v) {
        return focus ? clamp(v, ...FOCUS.tilt) : clamp(v, 0.27, 1.35);
      }
      function focusTarget() {
        // model point (0, −0.045, −0.06) m: the middle of the head and shoulders
        const o = objects.find(q => q.eliane),
          k = ELIANE.scale;
        return [o.basePos[0], ELIANE.y - 0.045 * k, o.basePos[2] - 0.06 * k];
      }
      function enterFocus() {
        if (!faceActive() || focus) return;
        if (selected !== 'research') selectRoom('research');
        focus = { saved: structuredClone(goal) };
        held = null;
        // frame the bust by height on wide screens and by width (1.5 units) on portrait phones, where the
        // bust is also lifted above the room panel at the bottom
        const sp = Math.max(FOCUS.span, 1.5 / aspect),
          t = focusTarget();
        if (aspect < 0.8) t[1] -= sp * 0.14;
        goal.target = t;
        goal.distance = zoomClamp(sp * Math.min(1, aspect / 1.34));
        goal.yaw = FOCUS.yaw;
        goal.pitch = FOCUS.pitch;
        setPanel();
        say('Éliane', 'Facial Geometry Study. Touch her for the next view, Escape to return.');
        wake();
      }
      function exitFocus() {
        if (!focus) return;
        goal = focus.saved;
        focus = null;
        setPanel();
        say('Research', 'Touch an object or open a project label.');
        wake();
      }
      function setFaceStage(s) {
        const p = propById['research-head'];
        facePrev = faceStage;
        worldState.variants[p.id] = s;
        faceStage = s;
        faceAt = performance.now();
        sfx('scan');
        say(p.title, faceLabel(s));
        syncStageButtons();
        wake();
      }
      function syncStageButtons() {
        panel
          .querySelectorAll('.stage-action')
          .forEach((b, i) => b.setAttribute('aria-pressed', i === faceStage));
      }
      function focusPanel() {
        const top = document.createElement('div'),
          t = document.createElement('h2'),
          x = document.createElement('button'),
          sub = document.createElement('div'),
          d = document.createElement('p'),
          h = document.createElement('div');
        top.className = 'scene-panel-top';
        t.textContent = 'Éliane';
        x.className = 'scene-close';
        x.textContent = '×';
        x.setAttribute('aria-label', 'Leave the focus view');
        x.onclick = exitFocus;
        top.append(t, x);
        sub.className = 'scene-panel-sub';
        sub.textContent = 'Facial Geometry Study';
        d.textContent =
          'An original character bust on the MakeHuman base mesh, drawn from its own GLB files. ' +
          'Each view shows the same model another way. A visualization demo, not research output.';
        h.className = 'touch-heading';
        h.textContent = 'Views';
        panel.append(top, sub, d, h);
        const cur = faceOf(worldState.variants['research-head'] || 0);
        elianeStages.forEach((label, i) => {
          const b = document.createElement('button');
          b.className = 'stage-action';
          b.textContent = label.split(':')[0];
          b.title = label;
          b.setAttribute('aria-pressed', i === cur);
          b.onclick = () => setFaceStage(i);
          panel.append(b);
        });
      }
      function selectRoom(id) {
        const r = roomById(id);
        if (!r) return;
        focus = null;
        selected = id;
        held = null;
        pulse = null;
        grabDrag = null;
        const [a, b, c, d] = r.rect;
        goal.target = [(a + c) / 2, 0.4, (b + d) / 2];
        goal.distance = Math.max(c - a, d - b) * 1.3 + 1.6;
        goal.pitch = 0.57;
        goal.yaw = 0.35;
        hover = null;
        setPanel();
        makeLabels();
        say(r.name, 'Touch an object or open a project label.');
        wake();
      }
      function reset() {
        focus = null;
        held = null;
        pulse = null;
        grabDrag = null;
        selected = null;
        goal = structuredClone(defaultCam);
        hover = null;
        setPanel();
        makeLabels();
        say(null, 'Drag to orbit. Scroll to zoom.');
        wake();
      }
      function setHover(id) {
        if (hover === id) return;
        hover = id;
        for (const b of labelLayer.children)
          b.classList.toggle('is-hovered', b.dataset.anchor === id);
        const p = props.find(p => p.id === id),
          r = roomById(id);
        if (p) say(p.title, actionHint(p));
        else if (r) say(r.name, 'Click to enter');
        else if (selected) say(roomById(selected).name, 'Select an object');
        else say(null, 'Drag to orbit. Scroll to zoom.');
        wake();
      }
      function makeLabels() {
        labelLayer.replaceChildren();
        const items = selected
          ? props
              .filter(p => p.room === selected && projects.some(q => q.id === p.project))
              .map(p => ({
                id: p.id,
                // the label names the project; the prop keeps its own name in the touch list
                label: projects.find(q => q.id === p.project).title,
                pos: [p.x, p.height + 0.35, p.z],
                action: () => onProject(p.project),
              }))
          : plans.map(r => ({
              id: r.id,
              label: r.name,
              pos: [(r.rect[0] + r.rect[2]) / 2, 2.1, (r.rect[1] + r.rect[3]) / 2],
              action: () => selectRoom(r.id),
            }));
        for (const i of items) {
          const b = document.createElement('button');
          b.className = 'scene-label';
          b.textContent = i.label;
          b.title = i.label;
          b.onclick = i.action;
          b.dataset.anchor = i.id;
          b._pos = i.pos;
          b.onpointerenter = () => setHover(i.id);
          b.onpointerleave = () => setHover(null);
          b.onfocus = () => setHover(i.id);
          b.onblur = () => setHover(null);
          labelLayer.append(b);
        }
      }
      function wake() {
        if (!frame && !disposed) frame = requestAnimationFrame(render);
      }
      function resize() {
        const r = canvas.getBoundingClientRect(),
          ratio = Math.min(devicePixelRatio || 1, 1.5);
        const w = Math.max(1, Math.round(r.width * ratio)),
          h = Math.max(1, Math.round(r.height * ratio));
        if (w !== canvas.width || h !== canvas.height) {
          canvas.width = w;
          canvas.height = h;
          if (gl) gl.viewport(0, 0, w, h);
        }
        rect = r;
        aspect = w / h;
        dirty = true;
        wake();
      }

      /* ── WebGL draw · WebGL 그리기 ───────────────────────────────────────────────────────────── */
      function draw(o) {
        if (o.hidden || o.eliane) return; // Éliane has her own program: drawFace()
        const m = meshes[o.kind];
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        for (let i = 0; i < 3; i++) {
          gl.enableVertexAttribArray(A[i]);
          gl.vertexAttribPointer(A[i], i === 2 ? 2 : 3, gl.FLOAT, false, 32, [0, 12, 24][i]);
        }
        gl.uniform3fv(U.Pos, o.pos);
        gl.uniform3fv(U.Scale, o.scale);
        gl.uniform1f(U.Rot, o.rot);
        gl.uniformMatrix3fv(U.Axis, false, o.axis || identity);
        gl.uniform3fv(U.Color, o.color);
        gl.uniform1f(U.Pattern, o.pattern);
        gl.uniform1f(U.Glow, o.glow);
        gl.uniform1f(U.Alpha, o.alpha);
        gl.uniform1f(U.Shade, o.shade || 0);
        gl.uniform1f(U.FaceKind, o.fk || 0);
        if (o.fk) gl.uniform1f(U.Yaw, o.rot);
        gl.uniform2fv(U.Grid, o.grid || [0, 0]);
        gl.uniform1f(U.Highlight, hover && hover === o.room ? 1 : hoverWeights[o.prop] || 0);
        const r = roomById(o.room);
        if (r) {
          const [a, b, c, d] = r.rect;
          gl.uniform3fv(U.LightPos, [(a + c) / 2, 2.55, b + (d - b) * 0.42]);
          gl.uniform3fv(
            U.LightColor,
            rgb(r.light).map(
              v => v * (lerp(0.04, 1, roomLight[r.id] ?? 1) + (roomFlash[r.id] || 0)),
            ),
          );
        } else {
          gl.uniform3fv(U.LightPos, [0, 5, 0]);
          gl.uniform3fv(U.LightColor, [0.5, 0.5, 0.5]);
        }
        gl.bindTexture(gl.TEXTURE_2D, textures[o.tex]);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      }

      // Éliane: pick the level of detail from her projected height, then draw with face/render.js and hand
      // the context back to the scene program.
      const faceBox = (() => {
        const k = ELIANE.scale,
          out = [];
        for (const x of [-0.172, 0.172])
          for (const y of [ELIANE.minY, ELIANE.maxY])
            for (const z of [-0.198, 0.046]) out.push([x * k, y * k, z * k]);
        return out;
      })();
      function faceScreenHeight(o) {
        const c = Math.cos(o.rot),
          s = Math.sin(o.rot);
        let lo = Infinity,
          hi = -Infinity;
        for (const [x, y, z] of faceBox) {
          const q = transform(VP, [
              c * x + s * z + o.pos[0],
              y + o.pos[1],
              -s * x + c * z + o.pos[2],
            ]),
            ny = q[1] / q[3];
          lo = Math.min(lo, ny);
          hi = Math.max(hi, ny);
        }
        return ((hi - lo) / 2) * canvas.height;
      }
      const faceInfo = { lod: null, model: null, draws: 0, triangles: 0, bustPx: 0 };
      function drawFace(spotU) {
        if (!faceRenderer || !faceActive()) return;
        const o = objects.find(q => q.eliane);
        if (!o || o.hidden) return;
        const bustPx = faceScreenHeight(o),
          lod = faceLod.update(bustPx),
          r = roomById(o.room),
          [a, b, c, d] = r.rect;
        const shown = faceRenderer.draw(
          {
            VP,
            view: V.mul(viewDir, -1),
            night,
            keyRect: roomRect('graphics'),
            lightPos: [(a + c) / 2, 2.55, b + (d - b) * 0.42],
            lightColor: rgb(r.light).map(
              v => v * (lerp(0.04, 1, roomLight[r.id] ?? 1) + (roomFlash[r.id] || 0)),
            ),
            highlight: hover && hover === o.room ? 1 : hoverWeights[o.prop] || 0,
            bustPx,
            pxWorld: span / canvas.height, // world units per canvas pixel (ortho camera)
            debug,
            ...spotU,
          },
          { pos: o.pos, rot: o.rot, axis: o.axis || identity, scale: o.scale[0] },
          { stage: faceStage, prev: facePrev, scan: faceScan, scanning: faceScan > -5, lod },
        );
        Object.assign(faceInfo, faceRenderer.stats, { lod, bustPx: Math.round(bustPx), shown });
        F.live = faceInfo; // read by the browser checks (draw calls, triangles, level of detail)
        gl.useProgram(prog);
      }

      /* ── CPU fallback renderer · CPU 대체 렌더러 ───────────────────────────────────────────────── */
      // Canvas 2D fallback: transform the same 3D mesh geometry on the CPU.
      // This is a painter-sort preview renderer, not a static image or a GPU render.
      function softwareDraw(bg) {
        const W = canvas.width,
          H = canvas.height;
        const css = c => `rgb(${c.map(x => Math.round(clamp(x, 0, 1) * 255)).join(',')})`;
        ctx.fillStyle = css(bg);
        ctx.fillRect(0, 0, W, H);
        const faces = [];
        // Key light direction, mirrored inside the graphics room like the shader's uKeyRect.
        const keyAt = c => {
          const k = roomRect('graphics'),
            t = smoothstep(-0.3, 0.3, Math.min(c[0] - k[0], k[2] - c[0], c[2] - k[1], k[3] - c[2]));
          return V.norm([lerp(-0.55, 0.62, t), 1, 0.43]);
        };
        const project = p => {
          let q = transform(VP, p);
          return [((q[0] / q[3]) * 0.5 + 0.5) * W, (0.5 - (q[1] / q[3]) * 0.5) * H, q[2] / q[3]];
        };
        function addFace(o, verts, n, uv, layer = 0, col = null) {
          const oc = col || o.color; // per-triangle colour (the Éliane model on CPU)
          if (V.dot(n, V.mul(viewDir, -1)) <= 0.015) return;
          let points = verts.map(project);
          if (
            points.every(p => p[0] < 0) ||
            points.every(p => p[0] > W) ||
            points.every(p => p[1] < 0) ||
            points.every(p => p[1] > H)
          )
            return;
          let center = verts[0].map((_, i) => verts.reduce((a, p) => a + p[i], 0) / verts.length),
            r = roomById(o.room),
            lightPos = r
              ? [(r.rect[0] + r.rect[2]) / 2, 2.55, r.rect[1] + (r.rect[3] - r.rect[1]) * 0.42]
              : [0, 5, 0],
            lc = r
              ? rgb(r.light).map(
                  v => v * (lerp(0.04, 1, roomLight[r.id] ?? 1) + (roomFlash[r.id] || 0)),
                )
              : [0.5, 0.5, 0.5],
            ld = V.sub(lightPos, center),
            dist = V.dot(ld, ld),
            local = Math.max(0.18, V.dot(n, V.norm(ld))) / (1 + dist * 0.19),
            dif = Math.max(0, V.dot(n, keyAt(center))),
            ao = lerp(0.82, 1, clamp(center[1] / 0.85, 0, 1));
          const sl3 = [0, 0, 0];
          for (const sp of spots.slice(0, 4)) {
            const sd = V.sub(center, sp.pos),
              sl = Math.max(1e-4, Math.hypot(...sd)),
              sn = V.mul(sd, 1 / sl),
              r = sp.rect,
              inRoom = smoothstep(
                -0.02,
                0.12,
                Math.min(center[0] - r[0], r[2] - center[0], center[2] - r[1], r[3] - center[2]),
              ),
              oc = sp.occ,
              tc = oc ? clamp(-V.dot(V.sub(oc.slice(0, 3), center), sn), 0, sl) : 0,
              occ = oc
                ? lerp(
                    1,
                    smoothstep(
                      oc[3] * 0.8,
                      oc[3] * 1.3,
                      Math.hypot(...V.sub(V.sub(center, V.mul(sn, tc)), oc.slice(0, 3))),
                    ),
                    smoothstep(0, 0.05, tc),
                  )
                : 1,
              sc =
                ((inRoom *
                  occ *
                  smoothstep(0.9, 0.965, V.dot(sn, sp.dir)) *
                  Math.max(0, -V.dot(n, sn))) /
                  (1 + sl * sl * 0.06)) *
                lerp(1.5, 2.1, night);
            for (let i = 0; i < 3; i++) sl3[i] += sp.col[i] * sc;
          }
          let c = oc.map(
            (v, i) =>
              v *
                (lerp(0.64 + 0.52 * dif, [0.28, 0.31, 0.4][i] + 0.22 * dif, night) +
                  lc[i] * local * lerp(0.18, 1.55, night) +
                  sl3[i]) *
                ao +
              v * o.glow * 0.9,
          );
          if (o.shade) {
            const lightDir = keyAt(center),
              Vw = V.mul(viewDir, -1),
              H = V.norm(V.add(lightDir, Vw)),
              nl = V.dot(n, lightDir),
              rf = V.sub(V.mul(n, 2 * nl), lightDir);
            let d = Math.max(0, nl),
              sp = 0;
            if (o.shade === 3) sp = Math.pow(Math.max(0, V.dot(rf, Vw)), 24);
            if (o.shade === 4) sp = Math.pow(Math.max(0, V.dot(n, H)), 90) * 1.15;
            if (o.shade === 5) {
              d = d > 0.62 ? 1 : d > 0.22 ? 0.58 : 0.22;
              sp = Math.pow(Math.max(0, V.dot(n, H)), 60) > 0.55 ? 0.85 : 0;
            }
            c = oc.map(
              (v, i) =>
                v * (lerp(0.3, 0.2, night) + d * lerp(0.95, [0.5, 0.55, 0.72][i], night) + sl3[i]) +
                sp * lerp(0.8, 0.5, night),
            );
            if (o.shade === 5 && V.dot(n, Vw) < 0.34) c = c.map(v => v * 0.22);
          }
          /* CPU faces are flat, so Flat and Lambert look alike here */ const highlight =
            hover && hover === o.room ? 1 : hoverWeights[o.prop] || 0;
          if (highlight) c = c.map((v, i) => lerp(v, [0.95, 0.86, 0.53][i], 0.32 * highlight));
          if (debug === 1) c = n.map(v => v * 0.5 + 0.5);
          if (debug === 2) c = oc;
          faces.push({
            points,
            depth: points.reduce((a, p) => a + p[2], 0) / points.length + (o.zb || 0),
            c,
            alpha: o.alpha,
            tex:
              !debug && o.pattern === 4 && n[2] > 0.9 && verts.length === 4
                ? textures[o.tex]
                : null,
            layer,
          });
        }
        for (const o of [...objects, ...hand]) {
          if (o.hidden) continue;
          const { a, idx } = o.mesh || meshes[o.kind],
            c = Math.cos(o.rot),
            s = Math.sin(o.rot),
            p = o.pos,
            sc = o.scale;
          const basis = (x, y, z) => {
            const m = o.axis || identity;
            return [
              m[0] * x + m[3] * y + m[6] * z,
              m[1] * x + m[4] * y + m[7] * z,
              m[2] * x + m[5] * y + m[8] * z,
            ];
          };
          const vertex = i => {
            let j = i * 8,
              [x, y, z] = basis(a[j] * sc[0], a[j + 1] * sc[1], a[j + 2] * sc[2]);
            return [c * x + s * z + p[0], y + p[1], -s * x + c * z + p[2]];
          };
          const norm = i => {
            let j = i * 8,
              [x, y, z] = basis(a[j + 3] / sc[0], a[j + 4] / sc[1], a[j + 5] / sc[2]);
            return V.norm([c * x + s * z, y, -s * x + c * z]);
          };
          if (o.kind === 'box') {
            for (let i = 0; i < 6; i++) {
              const n = norm(i * 4);
              let verts = [0, 1, 2, 3].map(j => vertex(i * 4 + j));
              let layer = o.pos[1] < 0 ? -2 : o.pos[1] < 0.045 && n[1] > 0.5 ? -1 : 0;
              // Tessellate flat patterned floors, so wood boards and tile seams survive CPU rendering.
              if (layer === -1 && [1, 2, 3].includes(o.pattern)) {
                let x0 = p[0] - sc[0] / 2,
                  z0 = p[2] - sc[2] / 2,
                  stepX = o.pattern === 2 ? 0.38 : 0.8,
                  stepZ = o.pattern === 2 ? 1.8 : 0.8;
                for (let x = x0, i = 0; x < x0 + sc[0] - 0.001; x += stepX, i++)
                  for (let z = z0, j = 0; z < z0 + sc[2] - 0.001; z += stepZ, j++) {
                    let xx = Math.min(x + stepX - 0.014, x0 + sc[0]),
                      zz = Math.min(z + stepZ - 0.014, z0 + sc[2]),
                      y = p[1] + sc[1] / 2;
                    let v =
                      o.pattern === 3
                        ? (i + j) % 2
                          ? 0.65
                          : 1
                        : 0.91 + ((i * 7 + j * 13) % 6) * 0.018;
                    addFace(
                      { ...o, color: o.color.map(t => t * v) },
                      [
                        [x, y, z],
                        [xx, y, z],
                        [xx, y, zz],
                        [x, y, zz],
                      ],
                      n,
                      null,
                      layer,
                    );
                  }
                continue;
              }
              addFace(o, verts, n, null, layer);
            }
          } else if (o.kind === 'plane') {
            addFace(o, [0, 1, 2, 3].map(vertex), [0, 1, 0], null, -0.5);
          } else if (o.kind === 'cylinder') {
            for (let i = 0; i < 12; i++) {
              let k = i * 10;
              let ns = [norm(k), norm(k + 1)];
              addFace(o, [k, k + 1, k + 2, k + 3].map(vertex), V.norm(V.add(ns[0], ns[1])), null);
            }
            for (const [offset, n] of [
              [5, [0, -1, 0]],
              [8, [0, 1, 0]],
            ])
              addFace(
                o,
                Array.from({ length: 12 }, (_, i) => vertex(i * 10 + offset)),
                n,
                null,
              );
          } else {
            for (let i = 0; i < idx.length; i += 3) {
              let ids = idx.slice(i, i + 3),
                vs = ids.map(vertex),
                ns = ids.map(norm),
                n = V.norm(ns[0].map((v, j) => v + ns[1][j] + ns[2][j]));
              addFace(o, vs, n, null, 0, o.triColors ? o.triColors[i / 3] : null);
            }
          }
        }
        faces.sort((a, b) => a.layer - b.layer || b.depth - a.depth);
        for (const f of faces) {
          ctx.globalAlpha = f.alpha;
          ctx.beginPath();
          f.points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
          ctx.closePath();
          ctx.fillStyle = css(f.c);
          ctx.fill();
          if (f.alpha === 1) {
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
          if (f.tex) {
            const [a, b, c, d] = f.points;
            ctx.save();
            ctx.clip();
            ctx.transform(
              (b[0] - a[0]) / f.tex.width,
              (b[1] - a[1]) / f.tex.width,
              (a[0] - d[0]) / f.tex.height,
              (a[1] - d[1]) / f.tex.height,
              d[0],
              d[1],
            );
            ctx.drawImage(f.tex, 0, 0);
            ctx.restore();
          }
        }
        ctx.globalAlpha = 1;
      }

      /* ── Frame loop · 프레임 루프 ────────────────────────────────────────────────────────────────
         Renders only while something moves; otherwise the loop sleeps until wake().
         움직이는 게 있을 때만 그리고, 아니면 wake() 까지 쉼 */
      let lastNow = 0;
      function render(now) {
        frame = 0;
        if (disposed) return;
        const dt = lastNow ? Math.min(0.05, Math.max(0, (now - lastNow) / 1000)) : 1 / 60;
        lastNow = now;
        const due = pending.filter(j => j.at <= now);
        pending = pending.filter(j => j.at > now);
        due.forEach(j => j.fn());
        const k = reduced ? 1 : 1 - Math.pow(1 - 0.18, dt * 60);
        let moving = updateWorld(dt, now);
        moving = typeCode(now) || moving;
        moving = animateHand(now, dt) || moving;
        moving = moving || animating || pending.length > 0;
        for (const n of ['yaw', 'pitch', 'distance']) {
          cam[n] = lerp(cam[n], goal[n], k);
          if (Math.abs(cam[n] - goal[n]) > 0.002) moving = true;
          else cam[n] = goal[n];
        }
        cam.target = cam.target.map((x, i) => {
          const v = lerp(x, goal.target[i], k);
          if (Math.abs(v - goal.target[i]) > 0.002) moving = true;
          return v;
        });
        night = lerp(night, nightGoal, k);
        if (Math.abs(night - nightGoal) > 0.002) moving = true;
        const dir = [
          Math.sin(cam.yaw) * Math.cos(cam.pitch),
          Math.sin(cam.pitch),
          Math.cos(cam.yaw) * Math.cos(cam.pitch),
        ];
        eye = V.add(cam.target, V.mul(dir, 30));
        viewDir = V.mul(dir, -1);
        right = V.norm(V.cross([0, 1, 0], dir));
        up = V.cross(dir, right);
        span = cam.distance / Math.min(1, aspect / 1.34);
        VP = matmul(ortho(span * aspect, span, 0.1, 100), look(eye, cam.target));
        const bg = [lerp(0.86, 0.075, night), lerp(0.85, 0.082, night), lerp(0.82, 0.105, night)];
        if (gl) {
          gl.clearColor(...bg, 1);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.enable(gl.DEPTH_TEST);
          gl.disable(gl.CULL_FACE);
          gl.uniformMatrix4fv(U.VP, false, VP);
          gl.uniform1f(U.Night, night);
          gl.uniform1f(U.Debug, debug);
          gl.uniform3fv(U.View, V.mul(viewDir, -1));
          gl.uniform1f(U.Face, legacyStage(faceStage));
          gl.uniform1f(U.FacePrev, legacyStage(facePrev));
          gl.uniform1f(U.Scan, faceScan);
          gl.uniform4fv(U.KeyRect, roomRect('graphics'));
          gl.uniform1i(U.Texture, 0);
          const sp = [0, 1, 2, 3].map(
              i =>
                spots[i] || {
                  pos: [0, -50, 0],
                  dir: [0, -1, 0],
                  col: [0, 0, 0],
                  rect: [0, 0, 0, 0],
                },
            ),
            spotU = {
              spotOcc: sp.flatMap(s => s.occ || [0, -50, 0, 0]),
              spotPos: sp.flatMap(s => s.pos),
              spotDir: sp.flatMap(s => s.dir),
              spotColor: sp.flatMap(s => s.col),
              spotRect: sp.flatMap(s => s.rect),
            };
          gl.uniform4fv(U.SpotOcc, spotU.spotOcc);
          gl.uniform3fv(U.SpotPos, spotU.spotPos);
          gl.uniform3fv(U.SpotDir, spotU.spotDir);
          gl.uniform3fv(U.SpotColor, spotU.spotColor);
          gl.uniform4fv(U.SpotRect, spotU.spotRect);
          gl.disable(gl.BLEND);
          gl.depthMask(true);
          for (const o of [...objects, ...hand]) if (o.alpha === 1) draw(o);
          drawFace(spotU);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          for (const o of [...objects, ...hand]) if (o.alpha < 1) draw(o);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        } else softwareDraw(bg);
        for (const b of labelLayer.children) {
          const [x, y, z, w] = transform(VP, b._pos);
          const nx = x / w,
            ny = y / w;
          b.style.left = (nx * 0.5 + 0.5) * 100 + '%';
          b.style.top = (0.5 - ny * 0.5) * 100 + '%';
          b.style.visibility = Math.abs(nx) > 1 || Math.abs(ny) > 1 ? 'hidden' : 'visible';
        }
        remembered = { cam: structuredClone(focus ? focus.saved : goal), selected };
        dirty = false;
        if (moving || drag) wake();
        else lastNow = 0;
      }

      /* ── Picking · 클릭 판정 ──────────────────────────────────────────────────────────────────── */
      function ray(e) {
        const r = canvas.getBoundingClientRect(),
          x = ((((e.clientX - r.left) / r.width) * 2 - 1) * span * aspect) / 2,
          y = ((1 - ((e.clientY - r.top) / r.height) * 2) * span) / 2;
        return { o: V.add(eye, V.add(V.mul(right, x), V.mul(up, y))), d: viewDir };
      }
      function hitBox(ray, min, max) {
        let t0 = 0,
          t1 = 1e6;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(ray.d[i]) < 1e-7) {
            if (ray.o[i] < min[i] || ray.o[i] > max[i]) return null;
            continue;
          }
          let a = (min[i] - ray.o[i]) / ray.d[i],
            b = (max[i] - ray.o[i]) / ray.d[i];
          t0 = Math.max(t0, Math.min(a, b));
          t1 = Math.min(t1, Math.max(a, b));
          if (t0 > t1) return null;
        }
        return t0;
      }
      function pick(e) {
        if (!VP) return null;
        const q = ray(e);
        let best = null,
          dist = 1e6;
        const hits = [];
        if (selected)
          for (const p of props.filter(p => p.room === selected)) {
            const d = worldOffset(p),
              lift = held === p.id ? (p.surface === 'wall' ? 0.26 : 0.34) : 0,
              zlift = held === p.id && p.surface === 'wall' ? 0.25 : 0;
            const t = hitBox(
              q,
              [p.x - p.w / 2 + d[0], (p.minY || 0) + d[1] + lift, p.z - p.d / 2 + d[2] + zlift],
              [p.x + p.w / 2 + d[0], p.height + d[1] + lift, p.z + p.d / 2 + d[2] + zlift],
            );
            if (t != null) {
              hits.push({ prop: p, t });
              if (t < dist) {
                dist = t;
                best = { prop: p, point: V.add(q.o, V.mul(q.d, t)) };
              }
            }
          }
        if (best) {
          const b = best.prop,
            inner = hits
              .filter(
                h =>
                  h.prop !== b &&
                  h.prop.w * h.prop.d < b.w * b.d &&
                  Math.abs(h.prop.x - b.x) + h.prop.w / 2 <= b.w / 2 + 0.02 &&
                  Math.abs(h.prop.z - b.z) + h.prop.d / 2 <= b.d / 2 + 0.02,
              )
              .sort((a, c) => a.t - c.t)[0];
          return inner ? { prop: inner.prop, point: V.add(q.o, V.mul(q.d, inner.t)) } : best;
        }
        const t = -q.o[1] / q.d[1],
          p = V.add(q.o, V.mul(q.d, t));
        const r = plans.find(
          r => p[0] >= r.rect[0] && p[0] <= r.rect[2] && p[2] >= r.rect[1] && p[2] <= r.rect[3],
        );
        return r ? { room: r } : null;
      }

      /* ── Pointer, drag and keyboard input · 포인터 · 드래그 · 키보드 입력 ────────────────────────────── */
      const pointers = new Map();
      let pinchDist = 0,
        wasPinch = false;
      function planePoint(e, p) {
        const q = ray(e),
          d = worldOffset(p),
          axis = p.surface === 'wall' ? 2 : 1,
          value = p.surface === 'wall' ? p.z + 0.25 : (p.touchY || 0.76) + 0.34;
        if (Math.abs(q.d[axis]) < 0.0001) return null;
        return V.add(q.o, V.mul(q.d, (value - q.o[axis]) / q.d[axis]));
      }
      // Movable props stay on their surface: the coffee table top or the design-room wall.
      function setOffset(p, o) {
        movedAt[p.id] = ++moveSeq;
        worldState.offsets[p.id] =
          p.surface === 'wall'
            ? [clamp(o[0], -10.1 - p.x, -5.55 - p.x), clamp(o[1], -0.23, 0.15), 0]
            : [clamp(o[0], -2.23 - p.x, -0.96 - p.x), 0, clamp(o[2], 2.86 - p.z, 3.52 - p.z)];
      }
      // Wall frames never rest on top of each other: once a frame is put down over another, the one moved
      // last slides to the nearest free spot on the wall.
      function settleFrame(p) {
        const others = props.filter(
            q =>
              q !== p &&
              q.surface === 'wall' &&
              q.action === 'grab' &&
              q.room === p.room &&
              held !== q.id,
          ),
          o = worldOffset(p),
          x = p.x + o[0],
          gap = 0.04,
          lo = -10.1,
          hi = -5.55,
          cx = q => q.x + worldOffset(q)[0],
          over = c => others.filter(q => Math.abs(c - cx(q)) < (p.w + q.w) / 2 + gap - 1e-4);
        const now = over(x);
        if (!now.length || now.some(q => (movedAt[q.id] || 0) > (movedAt[p.id] || 0))) return false;
        const c = [
          lo,
          hi,
          ...others.flatMap(q => [cx(q) - (p.w + q.w) / 2 - gap, cx(q) + (p.w + q.w) / 2 + gap]),
        ]
          .filter(c => c >= lo - 1e-6 && c <= hi + 1e-6 && !over(c).length)
          .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
        if (c == null) return false;
        worldState.offsets[p.id] = [c - p.x, o[1], 0];
        return true;
      }
      function moveGrab(e) {
        const p = grabDrag.p,
          pt = planePoint(e, p);
        if (!pt || !grabDrag.start) return;
        setOffset(p, V.add(grabDrag.offset, V.sub(pt, grabDrag.start)));
      }
      // Keyboard alternative to dragging a lifted prop.
      function nudgeHeld(key) {
        const p = propById[held];
        if (!p) return false;
        const s = 0.09,
          o = [...worldOffset(p)],
          wall = p.surface === 'wall';
        if (key === 'ArrowLeft') o[0] -= s;
        else if (key === 'ArrowRight') o[0] += s;
        else if (key === 'ArrowUp') {
          if (wall) o[1] += s * 0.6;
          else o[2] -= s;
        } else if (key === 'ArrowDown') {
          if (wall) o[1] -= s * 0.6;
          else o[2] += s;
        } else return false;
        setOffset(p, o);
        wake();
        return true;
      }
      canvas.addEventListener('pointerdown', e => {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        if (pointers.size === 2) {
          const a = [...pointers.values()];
          pinchDist = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
          wasPinch = true;
          drag = null;
          grabDrag = null;
          held = null;
          return;
        }
        const hit = pick(e);
        drag = {
          x: e.clientX,
          y: e.clientY,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
          hit,
        };
        if (hit?.prop?.action === 'grab') {
          const p = hit.prop;
          grabDrag = {
            p,
            start: planePoint(e, p),
            offset: [...worldOffset(p)],
            wasHeld: held === p.id,
          };
          if (held !== p.id) sfx('pick');
          held = p.id;
        } else if (held) {
          held = null;
        }
        canvas.classList.add('dragging');
        wake();
      });
      canvas.addEventListener('pointermove', e => {
        if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
        if (pointers.size === 2) {
          const a = [...pointers.values()],
            d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
          if (pinchDist > 0) goal.distance = zoomClamp((goal.distance * pinchDist) / d);
          pinchDist = d;
          wake();
          return;
        }
        if (drag) {
          let dx = e.clientX - drag.x,
            dy = e.clientY - drag.y;
          if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5) drag.moved = true;
          if (drag.moved) {
            if (grabDrag) moveGrab(e);
            else {
              goal.yaw = yawClamp(goal.yaw - dx * 0.006);
              goal.pitch = pitchClamp(goal.pitch + dy * 0.005);
            }
            drag.x = e.clientX;
            drag.y = e.clientY;
            wake();
          }
          return;
        }
        const p = pick(e);
        setHover(p?.prop?.id || (!selected ? p?.room?.id : null));
        canvas.style.cursor = p?.prop?.action === 'grab' ? 'grab' : hover ? 'pointer' : 'grab';
      });
      const release = e => {
        if (canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      };
      canvas.addEventListener('pointerup', e => {
        release(e);
        pointers.delete(e.pointerId);
        if (grabDrag) {
          if (drag?.moved || grabDrag.wasHeld) held = null;
          grabDrag = null;
        } else if (!wasPinch && drag && !drag.moved) {
          const hit = drag.hit;
          if (hit?.prop) act(hit.prop, hit.point);
          else if (hit?.room && hit.room.id !== selected) selectRoom(hit.room.id);
        }
        drag = null;
        if (!pointers.size) wasPinch = false;
        canvas.classList.remove('dragging');
        wake();
      });
      canvas.addEventListener('pointercancel', e => {
        release(e);
        pointers.delete(e.pointerId);
        drag = null;
        grabDrag = null;
        held = null;
        wasPinch = false;
        canvas.classList.remove('dragging');
        wake();
      });
      canvas.addEventListener('pointerleave', () => {
        if (!drag) setHover(null);
      });
      canvas.addEventListener(
        'wheel',
        e => {
          e.preventDefault();
          goal.distance = zoomClamp(goal.distance * Math.exp(e.deltaY * 0.0012));
          wake();
        },
        { passive: false },
      );
      canvas.addEventListener('keydown', e => {
        if (held && nudgeHeld(e.key)) {
          e.preventDefault();
          return;
        }
        if (e.key === 'Escape' && held) {
          e.preventDefault();
          putDown();
          return;
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', 'Escape'].includes(e.key))
          e.preventDefault();
        switch (e.key) {
          case 'ArrowLeft':
            goal.yaw = yawClamp(goal.yaw + 0.18);
            break;
          case 'ArrowRight':
            goal.yaw = yawClamp(goal.yaw - 0.18);
            break;
          case 'ArrowUp':
            goal.pitch = pitchClamp(goal.pitch + 0.1);
            break;
          case 'ArrowDown':
            goal.pitch = pitchClamp(goal.pitch - 0.1);
            break;
          case '+':
            goal.distance = zoomClamp(goal.distance * 0.86);
            break;
          case '-':
            goal.distance = zoomClamp(goal.distance * 1.16);
            break;
          case 'Escape':
            if (focus) exitFocus();
            else reset();
            break;
          default:
            return;
        }
        wake();
      });

      /* ── Scene buttons · 장면 버튼 ──────────────────────────────────────────────────────────────
         Overview · Tidy up · Sound · 확대/축소 · Debug */
      host.querySelector('[data-scene=reset]').onclick = reset;
      host.querySelector('[data-scene=tidy]').onclick = () => {
        worldState.offsets = {};
        worldState.lights = {};
        worldState.power = {};
        worldState.doors = {};
        worldState.variants = {};
        worldState.drawers = {};
        photoAt = {};
        shotAt = {};
        brewAt = {};
        for (const p of props) p._intent = undefined;
        pending = [];
        held = null;
        pulse = null;
        grabDrag = null;
        say('Tidied up', 'Objects and switches restored');
        wake();
      };
      const snd = host.querySelector('[data-scene=sound]');
      if (snd) {
        const sync = () => {
          snd.setAttribute('aria-pressed', soundOn);
          snd.textContent = soundOn ? 'Sound on' : 'Sound off';
        };
        sync();
        snd.onclick = () => {
          soundOn = !soundOn;
          sync();
          sfx('click');
        };
      }
      host.querySelector('[data-scene=zoom-in]').onclick = () => {
        goal.distance = zoomClamp(goal.distance * 0.84);
        wake();
      };
      host.querySelector('[data-scene=zoom-out]').onclick = () => {
        goal.distance = zoomClamp(goal.distance * 1.19);
        wake();
      };
      host.querySelector('[data-scene=debug]').onchange = e => {
        debug = +e.target.value;
        wake();
      };
      host.querySelector('[data-scene=all]').onclick = () => onGallery('All');
      host.querySelector('[data-scene=saved]').onclick = () => onGallery('Saved');

      /* ── Start-up and dispose · 시작과 정리 ────────────────────────────────────────────────────── */
      const themeObserver = new MutationObserver(updateTheme);
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });
      const mq = matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', updateTheme);
      const ro = new ResizeObserver(resize);
      ro.observe(canvas);
      updateTheme();
      night = nightGoal;
      makeLabels();
      setPanel();
      if (selected) say(roomById(selected).name, 'Select an object');
      resize();
      wake();
      const clockTick = setInterval(() => {
        if ((selected === 'living' || selected === 'utility') && !disposed && !document.hidden)
          wake();
      }, 500); // wall clock seconds, circuit LED blink
      return {
        dispose() {
          disposed = true;
          clearInterval(clockTick);
          cancelAnimationFrame(frame);
          ro.disconnect();
          themeObserver.disconnect();
          mq.removeEventListener('change', updateTheme);
          faceRenderer?.dispose();
          faceAssets?.dispose();
          if (gl) {
            for (const m of Object.values(meshes)) {
              gl.deleteBuffer(m.vb);
              gl.deleteBuffer(m.ib);
            }
            for (const t of Object.values(textures)) gl.deleteTexture(t);
            gl.deleteProgram(prog);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
          }
        },
      };
    },
  };
})();
