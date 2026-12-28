/* OUT OF SCALE — Éliane asset manager.
   Two caches: parsed GLB files live for the whole page (switching Gallery ↔ Interactive never fetches a
   file twice); GPU buffers and textures belong to one WebGL context and are freed with it.
   파싱한 GLB 는 페이지 전체에서 한 번만 받고, GPU 자원은 WebGL 컨텍스트마다 만들고 해제한다. */
(() => {
  'use strict';
  const NS = (window.OOSFace = window.OOSFace || {});
  const FILES = {
    LOD0: 'Eliane_LOD0.glb',
    LOD1: 'Eliane_LOD1.glb',
    LOD2: 'Eliane_LOD2.glb',
    Papercraft: 'Eliane_Papercraft.glb',
  };
  NS.FILES = FILES;
  NS.base = 'assets/models/eliane/'; // relative, so it works under /out-of-scale/ on Pages
  NS.stats = { models: {}, fetches: 0 };

  const parsed = new Map();
  function fetchModel(name) {
    if (!parsed.has(name)) {
      const t0 = performance.now();
      NS.stats.fetches++;
      parsed.set(
        name,
        fetch(NS.base + FILES[name])
          .then(r => {
            if (!r.ok) throw Error(`${r.status} ${FILES[name]}`);
            return r.arrayBuffer();
          })
          .then(buf => {
            const m = NS.parseGLB(buf);
            m.name = name;
            m.bytes = buf.byteLength;
            NS.stats.models[name] = {
              bytes: m.bytes,
              triangles: m.triangles,
              vertices: m.vertices,
              fetchParseMs: Math.round(performance.now() - t0),
            };
            return m;
          }),
      );
    }
    return parsed.get(name);
  }
  let anchorFile = null;
  const fetchAnchors = () =>
    (anchorFile ||= fetch(NS.base + 'Eliane_LOD_anchors.json').then(r => {
      if (!r.ok) throw Error(`${r.status} anchors`);
      return r.json();
    }));

  async function decode(blob) {
    if (window.createImageBitmap)
      try {
        return await createImageBitmap(blob, {
          premultiplyAlpha: 'none',
          colorSpaceConversion: 'none',
        });
      } catch {
        /* older engines: fall back to <img> */
      }
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const pot = n => 2 ** Math.ceil(Math.log2(n));
  // WebGL 1 mipmaps need power-of-two sizes. Non-power-of-two maps (1536, 768, 384) are resampled UP to the
  // next power of two, so no texel detail is lost; the image content itself is unchanged.
  function toPOT(img) {
    if (img.width === pot(img.width) && img.height === pot(img.height)) return img;
    const c = document.createElement('canvas');
    c.width = pot(img.width);
    c.height = pot(img.height);
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  // Area-weighted samples on the real triangles (deterministic, so every visit shows the same cloud).
  function samplePoints(model, count) {
    const P = model.attributes.POSITION.array,
      N = NS.floats(model.attributes.NORMAL),
      T = NS.floats(model.attributes.TEXCOORD_0),
      I = model.indices.array,
      tris = I.length / 3,
      cdf = new Float64Array(tris);
    let total = 0;
    for (let t = 0; t < tris; t++) {
      const a = I[t * 3] * 3,
        b = I[t * 3 + 1] * 3,
        c = I[t * 3 + 2] * 3,
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2];
      total += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      cdf[t] = total;
    }
    let seed = 0x9e3779b9;
    const rnd = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    };
    const pos = new Float32Array(count * 3),
      nrm = new Float32Array(count * 3),
      uv = new Float32Array(count * 2);
    for (let k = 0; k < count; k++) {
      const r = rnd() * total;
      let lo = 0,
        hi = tris - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cdf[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      let u = rnd(),
        v = rnd();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const w = [1 - u - v, u, v],
        ids = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]];
      for (let c = 0; c < 3; c++) {
        pos[k * 3 + c] = ids.reduce((s, id, j) => s + P[id * 3 + c] * w[j], 0);
        nrm[k * 3 + c] = N ? ids.reduce((s, id, j) => s + N[id * 3 + c] * w[j], 0) : 0;
      }
      for (let c = 0; c < 2; c++)
        uv[k * 2 + c] = T ? ids.reduce((s, id, j) => s + T[id * 2 + c] * w[j], 0) : 0;
    }
    return { pos, nrm, uv, count };
  }

  // Unique triangle edges as a LINES index list over the original vertex buffer.
  function edgeIndices(model) {
    const I = model.indices.array,
      seen = new Set(),
      out = [],
      n = model.vertices;
    for (let t = 0; t < I.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = I[t + e],
          b = I[t + ((e + 1) % 3)],
          key = a < b ? a * n + b : b * n + a;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(a, b);
        }
      }
    return n < 65536 ? new Uint16Array(out) : new Uint32Array(out);
  }

  // Anchor positions rebuilt from the loaded vertices: vertices[3] × barycentric[3], in GLB index order.
  function buildAnchors(model, table) {
    const entry = table.models?.[model.name];
    if (!entry) return null;
    const P = model.attributes.POSITION.array;
    let maxErr = 0;
    const place = list => {
      const out = new Float32Array(list.length * 3);
      list.forEach((a, k) => {
        for (let c = 0; c < 3; c++)
          out[k * 3 + c] = a.vertices.reduce((s, id, j) => s + P[id * 3 + c] * a.barycentric[j], 0);
        maxErr = Math.max(
          maxErr,
          Math.hypot(out[k * 3] - a.xyz[0], out[k * 3 + 1] - a.xyz[1], out[k * 3 + 2] - a.xyz[2]),
        );
      });
      return out;
    };
    const landmarks = place(entry.landmarks),
      markers = place(entry.markers);
    return {
      landmarks,
      markers,
      landmarkNames: entry.landmarks.map(a => a.name),
      markerNames: entry.markers.map(a => a.name),
      maxErrorMm: maxErr * 1000,
    };
  }

  NS.createAssets = function (gl) {
    const slots = new Map(),
      listeners = new Set();
    let disposed = false;
    const ext = gl
      ? {
          aniso:
            gl.getExtension('EXT_texture_filter_anisotropic') ||
            gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic'),
          uint: gl.getExtension('OES_element_index_uint'),
        }
      : {};
    const notify = () => listeners.forEach(fn => fn());

    function buffer(target, data) {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      return b;
    }
    function texture(img, ref) {
      const src = toPOT(img),
        t = gl.createTexture(),
        keep = [
          [gl.UNPACK_FLIP_Y_WEBGL, gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL)],
          [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL)],
          [
            gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,
            gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL),
          ],
        ];
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      // glTF UV (0,0) is the image's top-left: no flip. Raw texel values: no premultiply or colour conversion.
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      const wrap = w =>
        w === 33071 ? gl.CLAMP_TO_EDGE : w === 33648 ? gl.MIRRORED_REPEAT : gl.REPEAT;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap(ref.wrapS));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap(ref.wrapT));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        ref.minFilter || gl.LINEAR_MIPMAP_LINEAR,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, ref.magFilter || gl.LINEAR);
      if (ext.aniso)
        gl.texParameterf(
          gl.TEXTURE_2D,
          ext.aniso.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(8, gl.getParameter(ext.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
        );
      for (const [k, v] of keep) gl.pixelStorei(k, v);
      return { tex: t, size: [img.width, img.height], uploaded: [src.width, src.height] };
    }

    async function uploadGL(m) {
      const t0 = performance.now(),
        mat = m.material,
        refs = {
          base: mat.baseColorTexture,
          normal: mat.normalTexture,
          mr: mat.metallicRoughnessTexture,
        },
        imgs = {};
      for (const [k, ref] of Object.entries(refs))
        if (ref) imgs[k] = await decode(m.images[ref.image]);
      if (disposed) return null;
      const attribs = {};
      for (const [name, a] of Object.entries(m.attributes))
        attribs[name] = {
          buf: buffer(gl.ARRAY_BUFFER, a.array),
          size: a.width,
          type: a.type,
          normalized: a.normalized,
        };
      let idx = m.indices.array;
      if (idx instanceof Uint32Array && m.vertices < 65536) idx = Uint16Array.from(idx);
      if (idx instanceof Uint32Array && !ext.uint)
        throw Error('32-bit indices need OES_element_index_uint');
      const index = {
        buf: buffer(gl.ELEMENT_ARRAY_BUFFER, idx),
        count: idx.length,
        type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      };
      const tex = {};
      for (const k of Object.keys(imgs)) tex[k] = texture(imgs[k], refs[k]);
      for (const img of Object.values(imgs)) img.close?.();
      NS.stats.models[m.name].uploadMs = Math.round(performance.now() - t0);
      return { attribs, index, tex, extra: {} };
    }

    // CPU fallback: positions, normals and UVs interleaved like scene.js meshes, plus one colour per
    // triangle sampled from the base colour map (sRGB, as the Canvas 2D pipeline expects).
    async function prepareCPU(m) {
      const P = m.attributes.POSITION.array,
        N = NS.floats(m.attributes.NORMAL),
        T = NS.floats(m.attributes.TEXCOORD_0),
        C = NS.floats(m.attributes.COLOR_0),
        I = m.indices.array,
        a = new Float32Array(m.vertices * 8);
      for (let i = 0; i < m.vertices; i++) {
        a.set(P.subarray(i * 3, i * 3 + 3), i * 8);
        if (N) a.set(N.subarray(i * 3, i * 3 + 3), i * 8 + 3);
        if (T) a.set(T.subarray(i * 2, i * 2 + 2), i * 8 + 6);
      }
      let px = null,
        S = 0;
      if (m.material.baseColorTexture) {
        const img = await decode(m.images[m.material.baseColorTexture.image]),
          c = document.createElement('canvas');
        S = c.width = c.height = 256; // a small copy averages texels over each triangle's footprint
        const x = c.getContext('2d', { willReadFrequently: true });
        x.imageSmoothingQuality = 'high';
        x.drawImage(img, 0, 0, S, S);
        px = x.getImageData(0, 0, S, S).data;
        img.close?.();
      }
      const f = m.material.baseColorFactor,
        colors = [];
      for (let t = 0; t < I.length; t += 3) {
        let u = 0,
          v = 0,
          vc = [1, 1, 1];
        for (let j = 0; j < 3; j++) {
          u += a[I[t + j] * 8 + 6] / 3;
          v += a[I[t + j] * 8 + 7] / 3;
        }
        if (C) {
          const w = C.length / m.vertices;
          vc = [0, 1, 2].map(c => [0, 1, 2].reduce((s, j) => s + C[I[t + j] * w + c], 0) / 3);
        }
        let col = [1, 1, 1];
        if (px) {
          const sx = Math.min(S - 1, Math.max(0, Math.floor((u - Math.floor(u)) * S))),
            sy = Math.min(S - 1, Math.max(0, Math.floor((v - Math.floor(v)) * S))),
            o = (sy * S + sx) * 4;
          col = [px[o] / 255, px[o + 1] / 255, px[o + 2] / 255];
        }
        // factors and vertex colours are linear; bring them to sRGB before multiplying the sRGB texel
        colors.push(col.map((c, k) => c * Math.pow(f[k] * vc[k], 1 / 2.2)));
      }
      return { mesh: { a, idx: Array.from(I) }, colors, extra: {} };
    }

    function free(g) {
      if (!g || !gl) return;
      for (const a of Object.values(g.attribs)) gl.deleteBuffer(a.buf);
      gl.deleteBuffer(g.index.buf);
      for (const t of Object.values(g.tex)) gl.deleteTexture(t.tex);
      for (const e of Object.values(g.extra)) for (const b of e?.buffers || []) gl.deleteBuffer(b);
    }

    function request(name) {
      let s = slots.get(name);
      if (s) return s;
      s = { state: 'loading', name };
      slots.set(name, s);
      fetchModel(name)
        .then(async m => {
          const g = gl ? await uploadGL(m) : await prepareCPU(m);
          if (disposed) return free(g);
          Object.assign(s, { state: 'ready', model: m, gpu: g });
          notify();
        })
        .catch(e => {
          s.state = 'failed';
          s.error = e;
          console.warn('[face] could not load ' + name + ':', e.message || e);
          notify();
        });
      return s;
    }
    const ready = name => {
      const s = slots.get(name);
      return s && s.state === 'ready' ? s : null;
    };

    // Derived data cached per model and context (edges, points, anchors).
    function edges(name) {
      const s = ready(name);
      if (!s) return null;
      return (s.gpu.extra.edges ||= (() => {
        const idx = edgeIndices(s.model);
        return {
          buffers: [buffer(gl.ELEMENT_ARRAY_BUFFER, idx)],
          count: idx.length,
          type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
        };
      })());
    }
    function points(name, count) {
      const s = ready(name);
      if (!s) return null;
      return (s.gpu.extra.points ||= (() => {
        const p = samplePoints(s.model, count);
        return {
          buffers: [
            buffer(gl.ARRAY_BUFFER, p.pos),
            buffer(gl.ARRAY_BUFFER, p.nrm),
            buffer(gl.ARRAY_BUFFER, p.uv),
          ],
          count: p.count,
        };
      })());
    }
    let anchorTable = null,
      anchorState = 'idle';
    function anchors(name) {
      const s = ready(name);
      if (!s) return null;
      if (anchorState === 'idle') {
        anchorState = 'loading';
        fetchAnchors()
          .then(t => {
            anchorTable = t;
            anchorState = 'ready';
            notify();
          })
          .catch(e => {
            anchorState = 'failed';
            console.warn('[face] could not load anchors:', e.message || e);
          });
      }
      if (anchorState !== 'ready') return null;
      if (s.gpu.extra.anchors !== undefined) return s.gpu.extra.anchors;
      const a = buildAnchors(s.model, anchorTable);
      if (a && gl)
        a.buffers = [buffer(gl.ARRAY_BUFFER, a.landmarks), buffer(gl.ARRAY_BUFFER, a.markers)];
      s.gpu.extra.anchors = a;
      return a;
    }

    return {
      request,
      ready,
      state: name => slots.get(name)?.state || 'idle',
      edges,
      points,
      anchors,
      onChange(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      dispose() {
        disposed = true;
        listeners.clear();
        for (const s of slots.values()) if (s.state === 'ready') free(s.gpu);
        slots.clear();
      },
    };
  };
})();
