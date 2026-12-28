/* OUT OF SCALE — Éliane renderer: a second WebGL program next to scene.js's, sharing its context, depth
   buffer, camera and room lights. The model keeps its own glTF materials: sRGB base colour, tangent-space
   normal map and linear metallic/roughness, shaded with GGX in linear space, ACES filmic tone mapping
   (exposure 1.03, as in the pack's review renders) and sRGB output. The old procedural skin shader is
   not used for the model.
   scene.js 와 같은 컨텍스트, 깊이 버퍼, 카메라, 조명을 쓰는 두 번째 프로그램. 모델 고유 재질을 그대로 쓴다.

   Stages (the face pipeline in the Research room):
     0 Rendered     the model's own material and textures
     1 Clay         the same geometry, no textures
     2 Wireframe    the real triangle edges of the drawn level of detail
     3 Low poly     LOD2 (2,993 triangles), flat shaded, independent of the automatic LOD
     4 Point cloud  area-weighted samples on the triangles
     5 Landmarks    68 feature points from the anchor table, with their contours
     6 Mocap markers 48 marker positions on the surface
     7 Papercraft   the separate 790-triangle papercraft model */
(() => {
  'use strict';
  const NS = (window.OOSFace = window.OOSFace || {});
  NS.STAGE = {
    rendered: 0,
    clay: 1,
    wireframe: 2,
    lowPoly: 3,
    points: 4,
    landmarks: 5,
    markers: 6,
    papercraft: 7,
  };
  NS.POINT_SAMPLES = 14000;
  // 68-point contours (jaw, brows, nose bridge, nostrils, eyes, outer and inner lips); closed loops repeat.
  const CONTOURS = [
    [0, 16, false],
    [17, 21, false],
    [22, 26, false],
    [27, 30, false],
    [31, 35, false],
    [36, 41, true],
    [42, 47, true],
    [48, 59, true],
    [60, 67, true],
  ];
  const contourIndex = () => {
    const out = [];
    for (const [a, b, loop] of CONTOURS) {
      for (let i = a; i < b; i++) out.push(i, i + 1);
      if (loop) out.push(b, a);
    }
    return new Uint16Array(out);
  };

  const VS = `
    attribute vec3 aP,aN;
    attribute vec2 aUV;
    attribute vec4 aT,aC;
    uniform mat4 uVP;
    uniform vec3 uPos,uView;
    uniform float uScale,uRot,uLift,uPointSize;
    uniform mat3 uAxis;
    varying vec3 vW,vN;
    varying vec4 vT,vC;
    varying vec2 vUV;
    // Same placement as scene.js: model axis, then yaw about +Y, then position (uniform scale).
    vec3 dir(vec3 d) {
      d=uAxis*d;
      float c=cos(uRot),s=sin(uRot);
      return vec3(c*d.x+s*d.z,d.y,-s*d.x+c*d.z);
    }
    void main() {
      vW=dir(aP*uScale)+uPos;
      vN=dir(aN);
      vT=vec4(dir(aT.xyz),aT.w);
      vUV=aUV;
      vC=aC;
      gl_Position=uVP*vec4(vW+uView*uLift,1.);
      gl_PointSize=uPointSize;
    }
  `;
  const FS = `
    varying vec3 vW,vN;
    varying vec4 vT,vC;
    varying vec2 vUV;
    uniform float uMode,uFlat,uClip,uScan,uNight,uHighlight,uAlpha,uNormalScale,uMetal,uRough;
    uniform float uHasBase,uHasNormal,uHasMR,uHasVC,uExposure,uDebug,uScanW;
    uniform vec4 uBaseFactor,uKeyRect,uSpotRect[4],uSpotOcc[4];
    uniform vec3 uColor,uView,uLightPos,uLightColor,uSpotPos[4],uSpotDir[4],uSpotColor[4];
    uniform sampler2D uBase,uNormalMap,uMR;
    const float PI=3.14159265;
    vec3 toLinear(vec3 c) {
      return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));
    }
    vec3 toSRGB(vec3 c) {
      return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    }
    // ACES filmic (Stephen Hill's fit, as used by common real-time engines), exposure scaled by 1/0.6.
    vec3 aces(vec3 c) {
      c*=uExposure/.6;
      c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;
      c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
      c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;
      return clamp(c,0.,1.);
    }
    float ggx(float nh,float a) {
      float a2=a*a,d=nh*nh*(a2-1.)+1.;
      return a2/(PI*d*d);
    }
    float smith(float nl,float nv,float a) {
      float a2=a*a;
      return .5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-5);
    }
    vec3 lightUp(vec3 n,vec3 v,vec3 l,vec3 rad,vec3 diff,vec3 f0,float a) {
      float nl=dot(n,l);
      if(nl<=0.)return vec3(0.);
      vec3 h=normalize(l+v);
      float nh=max(dot(n,h),0.),nv=max(dot(n,v),1e-4),vh=max(dot(v,h),0.);
      vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
      return (diff*(1.-F)/PI+F*ggx(nh,a)*smith(nl,nv,a))*rad*nl;
    }
    // Split-sum environment term without an environment map (Karis' analytic approximation).
    vec3 envSpec(vec3 f0,float r,float nv) {
      vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
      float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;
      vec2 ab=vec2(-1.04,1.04)*a+q.zw;
      return f0*ab.x+ab.y;
    }
    // The room's lights in linear units: a studio key (mirrored inside uKeyRect like scene.js), fill and
    // rim, a sky/ground hemisphere, the room lamp (lab lights, camera flash) and up to four spotlights.
    vec3 shade(vec3 n,vec3 base,float metal,float rough) {
      vec3 v=uView;
      float nv=max(dot(n,v),1e-4),a=max(rough*rough,.002);
      vec3 diff=base*(1.-metal),f0=mix(vec3(.04),base,metal);
      float keyIn=smoothstep(-.3,.3,min(min(vW.x-uKeyRect.x,uKeyRect.z-vW.x),min(vW.z-uKeyRect.y,uKeyRect.w-vW.z)));
      vec3 K=normalize(vec3(mix(-.55,.62,keyIn),1.,.43));
      vec3 F=normalize(vec3(-K.x*.9,.25,.9)),R=normalize(vec3(K.x*.5,.55,-1.));
      float day=1.-uNight;
      vec3 tint=mix(vec3(1.),vec3(.55,.62,.85),uNight);
      vec3 c=lightUp(n,v,K,vec3(1.,.96,.9)*mix(.9,2.7,day)*tint,diff,f0,a);
      c+=lightUp(n,v,F,vec3(1.,.98,.95)*mix(.2,.4,day)*tint,diff,f0,a);
      c+=lightUp(n,v,R,vec3(1.)*mix(.3,.9,day)*tint,diff,f0,a);
      vec3 hemi=mix(vec3(.12,.11,.10),vec3(.31,.30,.29),.5+.5*n.y)*mix(.6,1.,day)*tint;
      c+=diff*hemi+envSpec(f0,rough,nv)*hemi*.6;
      vec3 ld=uLightPos-vW;
      float dl=length(ld);
      c+=lightUp(n,v,ld/dl,uLightColor*mix(.7,3.,uNight)/(1.+dl*dl*.19),diff,f0,a);
      c+=diff*uLightColor*mix(.05,.25,uNight)/(1.+dl*dl*.19);
      for(int i=0;i<4;i++) {
        vec3 sd=vW-uSpotPos[i];
        float sl=length(sd);
        vec3 sn=sd/max(sl,1e-4);
        vec4 sr=uSpotRect[i],oc=uSpotOcc[i];
        float inRoom=smoothstep(-.02,.12,min(min(vW.x-sr.x,sr.z-vW.x),min(vW.z-sr.y,sr.w-vW.z)));
        float tc=clamp(dot(oc.xyz-vW,-sn),0.,sl),dd=length(vW-sn*tc-oc.xyz);
        float occ=oc.w>0.?mix(1.,smoothstep(oc.w*.8,oc.w*1.3,dd),smoothstep(0.,.05,tc)):1.;
        float cone=smoothstep(.9,.965,dot(sn,uSpotDir[i]));
        c+=lightUp(n,v,-sn,uSpotColor[i]*inRoom*occ*cone/(1.+sl*sl*.06)*mix(2.2,3.,uNight),diff,f0,a);
      }
      return c;
    }
    void main() {
      if(uClip!=0.&&(vW.y-uScan)*uClip<0.)discard;
      vec3 outc;
      float alpha=1.;
      if(uMode<1.5) {
        // 0 textured glTF material, 1 clay (geometry only)
        vec3 n=normalize(vN);
        if(!gl_FrontFacing)n=-n;
        if(uFlat>0.) {
          n=FLATN;
          if(dot(n,uView)<0.)n=-n;
        }
        vec3 base=vec3(.3,.285,.265);
        float metal=0.,rough=.62;
        if(uMode<.5) {
          base=uBaseFactor.rgb;
          if(uHasBase>0.)base*=toLinear(texture2D(uBase,vUV).rgb);
          if(uHasVC>0.)base*=vC.rgb;
          metal=uMetal;
          rough=uRough;
          if(uHasMR>0.) {
            vec4 mr=texture2D(uMR,vUV);
            rough*=mr.g;
            metal*=mr.b;
          }
          if(uHasNormal>0.) {
            vec3 t=vT.xyz-n*dot(n,vT.xyz);
            if(dot(t,t)>1e-8) {
              t=normalize(t);
              vec3 b=cross(n,t)*(vT.w<0.?-1.:1.);
              vec3 tn=texture2D(uNormalMap,vUV).xyz*2.-1.;
              tn.xy*=uNormalScale;
              n=normalize(mat3(t,b,n)*tn);
            }
          }
        }
        outc=toSRGB(aces(shade(n,base,metal,clamp(rough,.04,1.))));
        if(uDebug==1.)outc=n*.5+.5; // the toolbar's Normals view: the normal-mapped normal
        if(uDebug==2.)outc=toSRGB(base); // Unlit: base colour only
        outc+=vec3(.35,.95,1.)*(1.-smoothstep(uScanW,uScanW*4.,abs(vW.y-uScan))); // about 3 px at any zoom
      } else if(uMode<2.5) {
        // 2 lines in a flat colour (wireframe edges, landmark contours)
        outc=uColor;
        alpha=uAlpha;
      } else if(uMode<3.5) {
        // 3 point cloud: round samples in the model's own colour, back-facing samples dropped
        vec2 pc=gl_PointCoord*2.-1.;
        if(dot(pc,pc)>1.)discard;
        vec3 n=normalize(vN);
        if(dot(n,uView)<-.05)discard;
        vec3 base=uHasBase>0.?toLinear(texture2D(uBase,vUV).rgb):vec3(.6);
        outc=toSRGB(aces(base*(.45+.9*max(dot(n,normalize(vec3(-.4,1.,.6))),0.)+.35*max(dot(n,uView),0.))*mix(1.,.55,uNight)));
      } else {
        // 4 marker and landmark dots: a small lit bead with a dark rim
        vec2 pc=gl_PointCoord*2.-1.;
        float r2=dot(pc,pc);
        if(r2>1.)discard;
        float z=sqrt(1.-r2);
        vec3 bn=vec3(pc.x,-pc.y,z);
        outc=uColor*(.45+.6*max(dot(bn,normalize(vec3(-.4,.6,.7))),0.))+vec3(.9)*pow(max(dot(bn,normalize(vec3(-.3,.5,1.))),0.),40.);
        outc=mix(outc,vec3(.04,.08,.07),smoothstep(.62,.9,r2));
      }
      outc=mix(outc,vec3(.95,.86,.53),uHighlight*.32);
      gl_FragColor=vec4(clamp(outc,0.,1.),alpha);
    }
  `;

  NS.createRenderer = function (gl, assets) {
    const deriv = gl.getExtension('OES_standard_derivatives');
    const compile = (kind, src) => {
      const s = gl.createShader(kind);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VS),
      fs = compile(
        gl.FRAGMENT_SHADER,
        (deriv
          ? '#extension GL_OES_standard_derivatives : enable\n#define FLATN normalize(cross(dFdx(vW),dFdy(vW)))\n'
          : '#define FLATN n\n') +
          '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
          FS,
      ),
      prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    ['aP', 'aN', 'aUV', 'aT', 'aC'].forEach((n, i) => gl.bindAttribLocation(prog, i, n));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    const U = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(prog, i).name.replace(/\[0\]$/, '');
      U[name] = gl.getUniformLocation(prog, name);
    }
    const contours = (() => {
      const b = gl.createBuffer(),
        idx = contourIndex();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      return { buf: b, count: idx.length };
    })();
    const set = (name, fn, ...v) =>
      U[name] !== undefined && U[name] !== null && gl[fn](U[name], ...v);
    let stats = { draws: 0, triangles: 0, model: null };

    function bindAttr(loc, a) {
      if (!a) {
        gl.disableVertexAttribArray(loc);
        return;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, a.buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, a.size, a.type, a.normalized, 0, 0);
    }
    const defaults = () => {
      gl.vertexAttrib3f(1, 0, 0, 1);
      gl.vertexAttrib2f(2, 0, 0);
      gl.vertexAttrib4f(3, 1, 0, 0, 1);
      gl.vertexAttrib4f(4, 1, 1, 1, 1);
    };
    function bindMesh(s) {
      const A = s.gpu.attribs;
      bindAttr(0, A.POSITION);
      bindAttr(1, A.NORMAL);
      bindAttr(2, A.TEXCOORD_0);
      bindAttr(3, A.TANGENT);
      bindAttr(4, A.COLOR_0);
    }
    function bindTextures(s) {
      const T = s.gpu.tex,
        m = s.model.material;
      [
        ['base', 'uBase', 0],
        ['normal', 'uNormalMap', 1],
        ['mr', 'uMR', 2],
      ].forEach(([k, name, unit]) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, T[k] ? T[k].tex : null);
        set(name, 'uniform1i', unit);
      });
      set('uHasBase', 'uniform1f', T.base ? 1 : 0);
      set('uHasNormal', 'uniform1f', T.normal ? 1 : 0);
      set('uHasMR', 'uniform1f', T.mr ? 1 : 0);
      set('uHasVC', 'uniform1f', s.gpu.attribs.COLOR_0 ? 1 : 0);
      set('uBaseFactor', 'uniform4fv', m.baseColorFactor);
      set('uMetal', 'uniform1f', m.metallicFactor);
      set('uRough', 'uniform1f', m.roughnessFactor);
      set('uNormalScale', 'uniform1f', m.normalTexture ? m.normalTexture.scale : 1);
    }
    function surface(s, mode, flat) {
      bindMesh(s);
      bindTextures(s);
      set('uMode', 'uniform1f', mode);
      set('uFlat', 'uniform1f', flat ? 1 : 0);
      set('uLift', 'uniform1f', 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.gpu.index.buf);
      gl.drawElements(gl.TRIANGLES, s.gpu.index.count, s.gpu.index.type, 0);
      stats.draws++;
      stats.triangles += s.gpu.index.count / 3;
    }
    function lines(posAttr, index, color, alpha, lift) {
      bindAttr(0, posAttr);
      for (let i = 1; i < 5; i++) gl.disableVertexAttribArray(i);
      defaults();
      set('uMode', 'uniform1f', 2);
      set('uColor', 'uniform3fv', color);
      set('uAlpha', 'uniform1f', alpha);
      set('uLift', 'uniform1f', lift);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index.buf);
      gl.drawElements(gl.LINES, index.count, index.type || gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      stats.draws++;
    }
    function dots(buf, count, color, size, lift) {
      bindAttr(0, { buf, size: 3, type: gl.FLOAT, normalized: false });
      for (let i = 1; i < 5; i++) gl.disableVertexAttribArray(i);
      defaults();
      set('uMode', 'uniform1f', 4);
      set('uColor', 'uniform3fv', color);
      set('uPointSize', 'uniform1f', size);
      set('uLift', 'uniform1f', lift);
      gl.drawArrays(gl.POINTS, 0, count);
      stats.draws++;
    }

    const LODS = ['LOD1', 'LOD2', 'LOD0'];
    // The wanted model if it is loaded; otherwise the nearest loaded level, while the wanted one loads.
    function pick(name) {
      const want = assets.request(name);
      if (want.state === 'ready') return want;
      const order =
        { LOD0: ['LOD1', 'LOD2'], LOD1: ['LOD2', 'LOD0'], LOD2: ['LOD1', 'LOD0'] }[name] || LODS;
      for (const k of order) {
        const s = assets.ready(k);
        if (s) return s;
      }
      return null;
    }
    const modelFor = (stage, lod) =>
      stage === NS.STAGE.lowPoly
        ? pick('LOD2')
        : stage === NS.STAGE.papercraft
          ? assets.request('Papercraft').state === 'ready'
            ? assets.ready('Papercraft')
            : pick(lod)
          : pick(lod);

    // Draw one stage, clipped above (+1) or below (−1) the scan line, or whole (0).
    function drawStage(stage, lod, clip, ctx) {
      const s = modelFor(stage, lod);
      if (!s) return null;
      const S = NS.STAGE,
        size = ctx.bustPx; // bust height in canvas pixels
      set('uClip', 'uniform1f', clip);
      set('uScale', 'uniform1f', ctx.scale);
      if (stage === S.rendered || stage === S.papercraft) surface(s, 0, false);
      else if (stage === S.clay) surface(s, 1, false);
      else if (stage === S.wireframe) {
        surface(s, 1, false);
        const e = assets.edges(s.name);
        // Line opacity follows edge density on screen (edges per pixel of bust), so a fine level of detail
        // reads as shading where its triangles are densest instead of turning solid black.
        if (e)
          lines(
            s.gpu.attribs.POSITION,
            { buf: e.buffers[0], count: e.count, type: e.type },
            [0.07, 0.09, 0.11],
            Math.max(0.1, Math.min(0.5, (0.3 * size * size) / (e.count / 2))),
            0.0008 * ctx.scale,
          );
      } else if (stage === S.lowPoly) {
        surface(s, 1, true);
        const e = assets.edges(s.name);
        if (e)
          lines(
            s.gpu.attribs.POSITION,
            { buf: e.buffers[0], count: e.count, type: e.type },
            [0.1, 0.11, 0.12],
            Math.max(0.15, Math.min(0.55, (0.3 * size * size) / (e.count / 2))),
            0.0008 * ctx.scale,
          );
      } else if (stage === S.points) {
        const p = assets.points(s.name, NS.POINT_SAMPLES);
        if (p) {
          bindAttr(0, { buf: p.buffers[0], size: 3, type: gl.FLOAT, normalized: false });
          bindAttr(1, { buf: p.buffers[1], size: 3, type: gl.FLOAT, normalized: false });
          bindAttr(2, { buf: p.buffers[2], size: 2, type: gl.FLOAT, normalized: false });
          gl.disableVertexAttribArray(3);
          gl.disableVertexAttribArray(4);
          bindTextures(s);
          set('uMode', 'uniform1f', 3);
          set('uLift', 'uniform1f', 0);
          set('uPointSize', 'uniform1f', Math.max(1.5, Math.min(6, size * 0.011)));
          gl.drawArrays(gl.POINTS, 0, p.count);
          stats.draws++;
        }
      } else if (stage === S.landmarks || stage === S.markers) {
        surface(s, 1, false);
        const a = assets.anchors(s.name);
        if (a) {
          if (stage === S.landmarks) {
            lines(
              { buf: a.buffers[0], size: 3, type: gl.FLOAT, normalized: false },
              contours,
              [0.85, 1, 0.9],
              0.8,
              0.004 * ctx.scale,
            );
            dots(
              a.buffers[0],
              a.landmarks.length / 3,
              [0.25, 1, 0.45],
              Math.max(2.5, Math.min(7, size * 0.022)),
              0.004 * ctx.scale,
            );
          } else
            dots(
              a.buffers[1],
              a.markers.length / 3,
              [0.56, 0.94, 0.84],
              Math.max(3, Math.min(8, size * 0.026)),
              0.005 * ctx.scale,
            );
        }
      }
      return s;
    }

    return {
      // frame: camera and room lights; obj: placement (pos, rot, axis, scale); face: stage, prev, scan.
      draw(frame, obj, face) {
        stats = { draws: 0, triangles: 0, model: null };
        gl.useProgram(prog);
        for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
        set('uVP', 'uniformMatrix4fv', false, frame.VP);
        set('uView', 'uniform3fv', frame.view);
        set('uNight', 'uniform1f', frame.night);
        set('uKeyRect', 'uniform4fv', frame.keyRect);
        set('uLightPos', 'uniform3fv', frame.lightPos);
        set('uLightColor', 'uniform3fv', frame.lightColor);
        set('uSpotPos', 'uniform3fv', frame.spotPos);
        set('uSpotDir', 'uniform3fv', frame.spotDir);
        set('uSpotColor', 'uniform3fv', frame.spotColor);
        set('uSpotRect', 'uniform4fv', frame.spotRect);
        set('uSpotOcc', 'uniform4fv', frame.spotOcc);
        set('uHighlight', 'uniform1f', frame.highlight || 0);
        set('uDebug', 'uniform1f', frame.debug || 0);
        set('uScanW', 'uniform1f', Math.max(0.0005, (frame.pxWorld || 0.005) * 0.8));
        set('uExposure', 'uniform1f', 1.03);
        set('uScan', 'uniform1f', face.scan);
        set('uPos', 'uniform3fv', obj.pos);
        set('uRot', 'uniform1f', obj.rot);
        set('uAxis', 'uniformMatrix3fv', false, obj.axis);
        set('uPointSize', 'uniform1f', 1);
        set('uAlpha', 'uniform1f', 1);
        const ctx = { scale: obj.scale, bustPx: frame.bustPx };
        let shown = null;
        if (face.scanning && face.prev !== face.stage) {
          drawStage(face.prev, face.lod, -1, ctx);
          shown = drawStage(face.stage, face.lod, 1, ctx);
        } else shown = drawStage(face.stage, face.lod, 0, ctx);
        stats.model = shown ? shown.name : null;
        // leave the shared state as scene.js expects it: unit 0 active, our attributes off
        for (let i = 0; i < 5; i++) gl.disableVertexAttribArray(i);
        for (let u = 2; u >= 0; u--) {
          gl.activeTexture(gl.TEXTURE0 + u);
          gl.bindTexture(gl.TEXTURE_2D, null);
        }
        return !!shown;
      },
      get stats() {
        return stats;
      },
      dispose() {
        gl.deleteBuffer(contours.buf);
        gl.deleteProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      },
    };
  };
})();
