/* G3: a small 3D core in plain WebGL. No library.
 *
 * One hidden WebGL canvas does all the 3D drawing. Each part of the page has its own
 * ordinary 2D canvas (a "view"). Every frame a view queues what it wants drawn, G3 draws
 * it in 3D and copies the picture into the view. So the page can also draw flat things
 * (shadows, labels, sparks) behind the 3D (before flush) and in front of it (after flush).
 *
 *   const v = G3.view(canvasElement);
 *   if (v.begin()) {                       // false when the view is hidden
 *     v.camera({ eye: [0, 1, 6], target: [0, 1, 0], fov: 30 });
 *     v.draw(mesh, program, G3.M.trs([0, 0, 0], [0, angle, 0], 1), { uColor: [1, 0.5, 0.2] });
 *     v.flush();
 *   }
 *
 * World: x right, y up, z towards you. Angles in radians. Matrices are 16 numbers, column by column.
 * Every program gets for free: uP (lens), uV (camera), uM (object), uN (normals), uEye, uTime, uRes.
 * Every mesh has the same vertex layout: aPos (3), aNor (3), aUv (2).
 */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const MAX_PIXELS = 2.6e6;

  // ---------- matrices ----------
  const M = {
    ident: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) {
      const o = new Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        }
      }
      return o;
    },
    trans: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    scale: (x, y, z) => [x, 0, 0, 0, 0, y == null ? x : y, 0, 0, 0, 0, z == null ? x : z, 0, 0, 0, 0, 1],
    rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    // Place an object: size it, turn it (z lean, then x tip, then y spin), move it.
    trs(pos, rot, scale) {
      let m = M.trans(pos[0], pos[1], pos[2]);
      if (rot) {
        if (rot[1]) m = M.mul(m, M.rotY(rot[1]));
        if (rot[0]) m = M.mul(m, M.rotX(rot[0]));
        if (rot[2]) m = M.mul(m, M.rotZ(rot[2]));
      }
      if (scale != null && scale !== 1) m = M.mul(m, typeof scale === "number" ? M.scale(scale) : M.scale(scale[0], scale[1], scale[2]));
      return m;
    },
    persp(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2), o = new Array(16).fill(0);
      o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = (2 * far * near) / (near - far);
      return o;
    },
    lookAt(eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * eye[0] + xy * eye[1] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1];
    },
    invert(m) {
      const o = new Array(16);
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return M.ident();
      det = 1 / det;
      o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return o;
    },
    // The 3x3 that turns normals: inverse transpose of the object's matrix.
    normal(m) {
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
      const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
      let det = a * A + b * B + c * C; det = det ? 1 / det : 1;
      return [A * det, B * det, C * det, (c * h - b * i) * det, (a * i - c * g) * det, (b * g - a * h) * det,
        (b * f - c * e) * det, (c * d - a * f) * det, (a * e - b * d) * det];
    },
    point(m, p) {
      const x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
      return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w];
    },
  };

  let gl = null, glCanvas = null, ok = false, aniso = null, current = null;
  const T0 = performance.now();

  function init() {
    try {
      glCanvas = document.createElement("canvas");
      glCanvas.width = glCanvas.height = 16;
      gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!gl) return;
      aniso = gl.getExtension("EXT_texture_filter_anisotropic");
      gl.getExtension("OES_standard_derivatives");
      gl.enable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      glCanvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ok = false; });
      ok = true;
    } catch (err) {
      ok = false;
      if (window.console) console.warn("3D is off:", err && err.message);
    }
  }

  // ---------- programs ----------
  const HEAD = "#extension GL_OES_standard_derivatives : enable\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";

  function program(vs, fs) {
    if (!ok) return { bad: true };
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + "\n" + src.split("\n").map((l, i) => (i + 1) + ": " + l).join("\n"));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, HEAD + fs));
    gl.bindAttribLocation(p, 0, "aPos"); gl.bindAttribLocation(p, 1, "aNor"); gl.bindAttribLocation(p, 2, "aUv");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, locs: {} };
  }

  function setUniform(pr, name, val, unit) {
    let l = pr.locs[name];
    if (l === undefined) l = pr.locs[name] = gl.getUniformLocation(pr.p, name);
    if (!l || val == null) return unit;
    if (typeof val === "number") gl.uniform1f(l, val);
    else if (val.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, val.tex); gl.uniform1i(l, unit); return unit + 1; }
    else if (val.length === 2) gl.uniform2f(l, val[0], val[1]);
    else if (val.length === 3) gl.uniform3f(l, val[0], val[1], val[2]);
    else if (val.length === 4) gl.uniform4f(l, val[0], val[1], val[2], val[3]);
    else if (val.length === 9) gl.uniformMatrix3fv(l, false, val);
    else if (val.length === 16) gl.uniformMatrix4fv(l, false, val);
    return unit;
  }

  // ---------- meshes ----------
  // data: 8 numbers per corner (position, normal, uv). idx: triangles, or nothing for points.
  function mesh(data, idx, opts) {
    opts = opts || {};
    const m = { count: idx ? idx.length : data.length / 8, indexed: !!idx, points: !!opts.points, data, vb: null, ib: null };
    if (!ok) { m.set = () => {}; return m; }
    m.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
    gl.bufferData(gl.ARRAY_BUFFER, data, opts.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    if (idx) {
      m.ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    }
    // Replace the corners of a mesh that changes shape (same number of corners).
    m.set = (d, count) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
      if (count != null && !m.indexed) m.count = count;
    };
    return m;
  }

  // Fill the corner data for a shape turned on a lathe. profile: [[radius, height], ...] bottom to top.
  // Two equal points in a row make a sharp edge. Returns the Float32Array (reuses `out` when given).
  function latheData(profile, seg, out) {
    const P = profile.length, n = P * (seg + 1) * 8;
    const data = out && out.length === n ? out : new Float32Array(n);
    const segN = [];
    let total = 0;
    const lens = [0];
    for (let i = 0; i < P - 1; i++) {
      const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1];
      const l = Math.hypot(dr, dy);
      segN.push(l > 1e-7 ? [dy / l, -dr / l] : null);
      total += l; lens.push(total);
    }
    let o = 0;
    for (let i = 0; i < P; i++) {
      const a = i > 0 ? segN[i - 1] : null, b = i < P - 1 ? segN[i] : null;
      let nr = 0, ny = 1;
      if (a && b) { nr = a[0] + b[0]; ny = a[1] + b[1]; } else if (a) { nr = a[0]; ny = a[1]; } else if (b) { nr = b[0]; ny = b[1]; }
      const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      const r = profile[i][0], y = profile[i][1], t = total ? lens[i] / total : 0;
      for (let j = 0; j <= seg; j++) {
        const ang = (j / seg) * TAU, s = Math.sin(ang), c = Math.cos(ang);
        data[o++] = r * s; data[o++] = y; data[o++] = r * c;
        data[o++] = nr * s; data[o++] = ny; data[o++] = nr * c;
        data[o++] = j / seg; data[o++] = t;
      }
    }
    return data;
  }

  function latheIndex(P, seg) {
    const idx = new Uint16Array((P - 1) * seg * 6);
    let o = 0;
    for (let i = 0; i < P - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1;
        idx[o++] = a; idx[o++] = b; idx[o++] = c; idx[o++] = b; idx[o++] = d; idx[o++] = c;
      }
    }
    return idx;
  }

  function lathe(profile, seg, opts) {
    seg = seg || 64;
    const m = mesh(latheData(profile, seg), latheIndex(profile.length, seg), opts);
    m.seg = seg; m.rings = profile.length;
    return m;
  }

  // A box centred on the origin.
  function box(w, h, d) {
    const x = w / 2, y = h / 2, z = d / 2, data = [], idx = [];
    const face = (n, a, b, c, e) => {
      const base = data.length / 8;
      [a, b, c, e].forEach((p, i) => data.push(p[0], p[1], p[2], n[0], n[1], n[2], i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0));
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    face([0, 0, 1], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]);
    face([0, 0, -1], [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]);
    face([1, 0, 0], [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]);
    face([-1, 0, 0], [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]);
    face([0, 1, 0], [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]);
    face([0, -1, 0], [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
    return mesh(new Float32Array(data), new Uint16Array(idx));
  }

  function sphere(r, segW, segH) {
    segW = segW || 48; segH = segH || 32;
    const prof = [];
    for (let i = 0; i <= segH; i++) { const a = -Math.PI / 2 + (i / segH) * Math.PI; prof.push([Math.max(0, Math.cos(a)) * r, Math.sin(a) * r]); }
    const data = latheData(prof, segW);
    // Exact normals for a ball.
    for (let o = 0; o < data.length; o += 8) { data[o + 3] = data[o] / r; data[o + 4] = data[o + 1] / r; data[o + 5] = data[o + 2] / r; }
    return mesh(data, latheIndex(prof.length, segW));
  }

  // A flat sheet facing +z, from (-w/2, -h/2) to (w/2, h/2). quad(2, 2) covers the whole screen.
  function quad(w, h) {
    const x = (w || 2) / 2, y = (h || 2) / 2;
    return mesh(new Float32Array([-x, -y, 0, 0, 0, 1, 0, 0, x, -y, 0, 0, 0, 1, 1, 0, x, y, 0, 0, 0, 1, 1, 1, -x, y, 0, 0, 0, 1, 0, 1]), new Uint16Array([0, 1, 2, 0, 2, 3]));
  }

  // ---------- textures ----------
  // source: a canvas or image, or { S, data } (square RGBA bytes).
  function texture(source, opts) {
    opts = opts || {};
    if (!ok) return { tex: null };
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, opts.flip === false ? 0 : 1);
    if (source.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, source.S, source.S, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const w = source.S || source.width, h = source.S || source.height;
    const pow2 = (w & (w - 1)) === 0 && (h & (h - 1)) === 0;
    if (pow2) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, pow2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opts.repeat && pow2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, opts.repeat && pow2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (aniso && pow2) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const out = { tex: t };
    out.update = (src) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, opts.flip === false ? 0 : 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      if (pow2) gl.generateMipmap(gl.TEXTURE_2D);
    };
    return out;
  }

  // ---------- views ----------
  function view(el, opts) {
    opts = opts || {};
    const v = { el, ctx: el.getContext("2d"), w: 0, h: 0, dpr: 1, pw: 0, ph: 0, queue: [], P: M.ident(), V: M.ident(), VP: M.ident(), eye: [0, 0, 1], time: 0 };

    // Size the canvas and wipe it. False when the view has no size (hidden).
    v.begin = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return false;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      dpr = Math.max(0.5, Math.min(dpr, Math.sqrt((opts.maxPixels || MAX_PIXELS) / (w * h))));
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
      v.w = w; v.h = h; v.dpr = dpr; v.pw = pw; v.ph = ph;
      v.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      v.ctx.clearRect(0, 0, w, h);
      v.queue.length = 0;
      v.time = (performance.now() - T0) / 1000;
      return true;
    };

    // Where the camera is and what it looks at. fov in degrees (top to bottom).
    v.camera = (c) => {
      v.eye = c.eye;
      v.P = M.persp(((c.fov || 30) * Math.PI) / 180, v.w / v.h, c.near || 0.1, c.far || 200);
      v.V = M.lookAt(c.eye, c.target || [0, 0, 0], c.up || [0, 1, 0]);
      v.VP = M.mul(v.P, v.V);
    };

    // Queue one thing. opts: blend "alpha" | "add", depth false (ignore what is in front), cull "back" | "front".
    v.draw = (m, pr, model, uniforms, o) => { if (m && pr && !pr.bad) v.queue.push({ m, pr, model: model || M.ident(), u: uniforms, o: o || {} }); };

    // Where a point in the world lands in the view, in CSS pixels. behind is true when it is behind the camera.
    v.project = (p) => {
      const m = v.VP, x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      return { x: (nx * 0.5 + 0.5) * v.w, y: (0.5 - ny * 0.5) * v.h, w, behind: w <= 0 };
    };

    // The line from the camera through a spot in the view: { origin, dir }.
    v.ray = (x, y) => {
      const inv = M.invert(v.VP), nx = (x / v.w) * 2 - 1, ny = 1 - (y / v.h) * 2;
      const a = M.point(inv, [nx, ny, -1]), b = M.point(inv, [nx, ny, 1]);
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
      return { origin: a, dir: [d[0] / l, d[1] / l, d[2] / l] };
    };

    // Draw everything queued, in the order it was queued, and copy the picture into the view.
    v.flush = () => {
      if (!ok || !v.queue.length) return;
      if (glCanvas.width < v.pw || glCanvas.height < v.ph) {
        glCanvas.width = Math.max(glCanvas.width, v.pw);
        glCanvas.height = Math.max(glCanvas.height, v.ph);
      }
      gl.viewport(0, 0, v.pw, v.ph);
      gl.scissor(0, 0, v.pw, v.ph);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let lastP = null, lastM = null;
      for (let i = 0; i < v.queue.length; i++) {
        const q = v.queue[i], o = q.o;
        if (q.pr !== lastP) {
          gl.useProgram(q.pr.p); lastP = q.pr;
          setUniform(q.pr, "uP", v.P, 0); setUniform(q.pr, "uV", v.V, 0); setUniform(q.pr, "uEye", v.eye, 0);
          setUniform(q.pr, "uTime", v.time, 0); setUniform(q.pr, "uRes", [v.pw, v.ph], 0);
        }
        if (q.m !== lastM) {
          gl.bindBuffer(gl.ARRAY_BUFFER, q.m.vb);
          gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
          gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
          gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
          if (q.m.indexed) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.m.ib);
          lastM = q.m;
        }
        setUniform(q.pr, "uM", q.model, 0);
        setUniform(q.pr, "uN", M.normal(q.model), 0);
        let unit = 0;
        if (q.u) for (const k in q.u) unit = setUniform(q.pr, k, q.u[k], unit);
        if (o.depth === false) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
        if (o.blend) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, o.blend === "add" ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(!!o.write);
        } else { gl.disable(gl.BLEND); gl.depthMask(o.depth !== false); }
        if (o.cull) { gl.enable(gl.CULL_FACE); gl.cullFace(o.cull === "front" ? gl.FRONT : gl.BACK); } else gl.disable(gl.CULL_FACE);
        if (q.m.points) gl.drawArrays(gl.POINTS, 0, q.m.count);
        else if (q.m.indexed) gl.drawElements(gl.TRIANGLES, q.m.count, gl.UNSIGNED_SHORT, 0);
        else gl.drawArrays(gl.TRIANGLES, 0, q.m.count);
      }
      gl.depthMask(true);
      v.ctx.save();
      v.ctx.setTransform(1, 0, 0, 1, 0, 0);
      v.ctx.drawImage(glCanvas, 0, glCanvas.height - v.ph, v.pw, v.ph, 0, 0, v.pw, v.ph);
      v.ctx.restore();
      current = v;
    };
    return v;
  }

  // Handy shader pieces.
  const NOISE = `
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) {
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
  `;
  // The usual vertex shader: hands the fragment shader the world position, normal and uv.
  const VERT = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;
    uniform mat4 uP; uniform mat4 uV; uniform mat4 uM; uniform mat3 uN;
    varying vec3 vPos; varying vec3 vNor; varying vec2 vUv; varying vec3 vLocal;
    void main() {
      vec4 w = uM * vec4(aPos, 1.0);
      vPos = w.xyz; vNor = uN * aNor; vUv = aUv; vLocal = aPos;
      gl_Position = uP * uV * w;
    }`;
  // For a sheet that covers the whole screen (sky, glow): ignores the camera.
  const VERT_SCREEN = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;
    varying vec2 vUv;
    void main() { vUv = aUv; gl_Position = vec4(aPos.xy, 0.0, 1.0); }`;

  init();
  window.G3 = { M, TAU, program, mesh, lathe, latheData, latheIndex, box, sphere, quad, texture, view, NOISE, VERT, VERT_SCREEN, get ok() { return ok; }, get gl() { return gl; } };
})();
