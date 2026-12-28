/* OUT OF SCALE — minimal glTF 2.0 binary (GLB) reader for the Research room bust.
   Reads one mesh primitive as stored: vertex and index order are kept exactly, never merged or
   reindexed, because the landmark and marker tables address vertices by their original index.
   GLB 리더: 정점 순서를 그대로 유지한다(기준점 표가 원본 인덱스를 참조).
   Script order: face/glb.js → face/assets.js → face/lod.js → face/render.js → scene.js */
(() => {
  'use strict';
  const NS = (window.OOSFace = window.OOSFace || {});

  const COMPONENT = {
    5120: [Int8Array, 1],
    5121: [Uint8Array, 1],
    5122: [Int16Array, 2],
    5123: [Uint16Array, 2],
    5125: [Uint32Array, 4],
    5126: [Float32Array, 4],
  };
  const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  const GETTER = {
    5120: 'getInt8',
    5121: 'getUint8',
    5122: 'getInt16',
    5123: 'getUint16',
    5125: 'getUint32',
    5126: 'getFloat32',
  };
  const isIdentityNode = n =>
    !n ||
    ((!n.matrix || n.matrix.every((v, i) => v === (i % 5 === 0 ? 1 : 0))) &&
      (!n.translation || n.translation.every(v => v === 0)) &&
      (!n.rotation || (n.rotation[3] === 1 && n.rotation.slice(0, 3).every(v => v === 0))) &&
      (!n.scale || n.scale.every(v => v === 1)));

  function parseGLB(buffer) {
    const dv = new DataView(buffer);
    if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) throw Error('Not a GLB file');
    if (dv.getUint32(4, true) !== 2) throw Error('Only glTF 2.0 is supported');
    let json = null,
      bin = null;
    for (let off = 12; off + 8 <= dv.byteLength;) {
      const len = dv.getUint32(off, true),
        type = dv.getUint32(off + 4, true);
      if (type === 0x4e4f534a)
        json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, off + 8, len)));
      else if (type === 0x004e4942 && !bin) bin = new Uint8Array(buffer, off + 8, len);
      off += 8 + len;
    }
    if (!json || !bin) throw Error('GLB without JSON or binary chunk');
    if (json.extensionsRequired?.length)
      throw Error('Unsupported glTF extensions: ' + json.extensionsRequired.join(', '));

    // Copy each accessor into its own tightly packed typed array (handles byteStride and offsets).
    function accessor(i) {
      const a = json.accessors[i],
        [Type, bytes] = COMPONENT[a.componentType],
        width = WIDTH[a.type],
        view = json.bufferViews[a.bufferView],
        start = bin.byteOffset + (view.byteOffset || 0) + (a.byteOffset || 0),
        stride = view.byteStride || width * bytes,
        out = new Type(a.count * width);
      if (a.sparse) throw Error('Sparse accessors are not supported');
      if (stride === width * bytes && start % bytes === 0)
        out.set(new Type(bin.buffer, start, a.count * width));
      else {
        const src = new DataView(bin.buffer, start),
          get = GETTER[a.componentType];
        for (let k = 0; k < a.count; k++)
          for (let c = 0; c < width; c++)
            out[k * width + c] = src[get](k * stride + c * bytes, true);
      }
      return {
        array: out,
        width,
        type: a.componentType,
        normalized: !!a.normalized,
        count: a.count,
      };
    }

    const nodes = (json.nodes || []).filter(n => n.mesh !== undefined);
    if (nodes.length !== 1 || json.meshes.length !== 1 || json.meshes[0].primitives.length !== 1)
      throw Error('Expected one node with one mesh primitive');
    if (!isIdentityNode(nodes[0])) throw Error('Node transforms are not supported for the bust');
    const prim = json.meshes[0].primitives[0];
    if ((prim.mode ?? 4) !== 4) throw Error('Only triangle lists are supported');
    const attributes = {};
    for (const [name, idx] of Object.entries(prim.attributes)) attributes[name] = accessor(idx);
    if (!attributes.POSITION) throw Error('Primitive without POSITION');
    const indices = prim.indices !== undefined ? accessor(prim.indices) : null;

    const images = (json.images || []).map(img => {
      if (img.bufferView === undefined) throw Error('External image URIs are not supported');
      const v = json.bufferViews[img.bufferView];
      return new Blob(
        [new Uint8Array(bin.buffer, bin.byteOffset + (v.byteOffset || 0), v.byteLength)],
        {
          type: img.mimeType || 'image/png',
        },
      );
    });
    const textureRef = info => {
      if (!info) return null;
      if ((info.texCoord || 0) !== 0) throw Error('Only TEXCOORD_0 is supported');
      if (info.extensions?.KHR_texture_transform)
        throw Error('KHR_texture_transform is not supported');
      const t = json.textures[info.index],
        s = t.sampler !== undefined ? json.samplers[t.sampler] : {};
      return {
        image: t.source,
        wrapS: s.wrapS ?? 10497, // glTF default: REPEAT
        wrapT: s.wrapT ?? 10497,
        magFilter: s.magFilter,
        minFilter: s.minFilter,
        scale: info.scale ?? 1,
      };
    };
    const m = prim.material !== undefined ? json.materials[prim.material] : {},
      pbr = m.pbrMetallicRoughness || {};
    const material = {
      name: m.name || '',
      baseColorFactor: pbr.baseColorFactor || [1, 1, 1, 1],
      metallicFactor: pbr.metallicFactor ?? 1,
      roughnessFactor: pbr.roughnessFactor ?? 1,
      baseColorTexture: textureRef(pbr.baseColorTexture), // sRGB
      metallicRoughnessTexture: textureRef(pbr.metallicRoughnessTexture), // linear: G roughness, B metal
      normalTexture: textureRef(m.normalTexture), // linear, tangent space
      emissiveFactor: m.emissiveFactor || [0, 0, 0],
      alphaMode: m.alphaMode || 'OPAQUE',
      doubleSided: !!m.doubleSided,
    };
    if (m.emissiveTexture || m.occlusionTexture)
      console.warn('[face] emissive and occlusion textures are not drawn');

    // Bounds from the positions themselves (accessor min/max are optional in the spec).
    const P = attributes.POSITION.array,
      min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i += 3)
      for (let c = 0; c < 3; c++) {
        if (P[i + c] < min[c]) min[c] = P[i + c];
        if (P[i + c] > max[c]) max[c] = P[i + c];
      }
    return {
      meshName: json.meshes[0].name || '',
      attributes,
      indices,
      material,
      images,
      bounds: { min, max },
      triangles: (indices ? indices.count : attributes.POSITION.count) / 3,
      vertices: attributes.POSITION.count,
    };
  }

  // Read an attribute as floats, decoding normalized integers (for CPU-side work only).
  function floats(attr) {
    if (!attr) return null;
    const a = attr.array;
    if (a instanceof Float32Array) return a;
    const out = new Float32Array(a.length),
      div = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[attr.type] || 1;
    for (let i = 0; i < a.length; i++) out[i] = attr.normalized ? Math.max(a[i] / div, -1) : a[i];
    return out;
  }

  NS.parseGLB = parseGLB;
  NS.floats = floats;
})();
