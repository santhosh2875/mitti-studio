/* Mitti: the clay. A pot is a list of 48 widths from bottom to top, plus a height.
 * This file turns that list into a hollow 3D pot, measures it, names it and paints it
 * (wet clay, dry clay, fired clay, glaze, red hot). The 3D drawing itself is done by g3.js.
 *
 * Sizes: 1 unit is 10 cm.
 */
window.Clay = (() => {
  "use strict";

  const N = 48;                    // widths in a pot
  const RINGS = 2 * N + 7;         // rings in the mesh: base, outer wall, rim, inner wall, floor
  const M = G3.M;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // A smooth line through a few points [[how far up 0..1, radius], ...], as N radii.
  function curve(pts) {
    const out = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      let k = 0;
      while (k < pts.length - 2 && t > pts[k + 1][0]) k++;
      const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)];
      const dt = (p2[0] - p1[0]) || 1, u = clamp((t - p1[0]) / dt, 0, 1);
      const m1 = ((p2[1] - p0[1]) / ((p2[0] - p0[0]) || 1)) * dt, m2 = ((p3[1] - p1[1]) / ((p3[0] - p1[0]) || 1)) * dt;
      const u2 = u * u, u3 = u2 * u;
      out[i] = Math.max(0.02, (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2);
    }
    return out;
  }

  // The forms we know by name. H is the height, clay is a sensible weight in grams.
  const SHAPES = {
    cup: { H: 0.95, clay: 380, pts: [[0, 0.33], [0.07, 0.38], [0.5, 0.42], [1, 0.44]] },
    bowl: { H: 0.72, clay: 650, pts: [[0, 0.3], [0.06, 0.42], [0.35, 0.78], [0.7, 0.96], [1, 1.02]] },
    vase: { H: 2.2, clay: 1200, pts: [[0, 0.4], [0.06, 0.48], [0.36, 0.74], [0.62, 0.5], [0.84, 0.26], [0.94, 0.28], [1, 0.38]] },
    matka: { H: 1.45, clay: 1300, pts: [[0, 0.34], [0.08, 0.55], [0.42, 0.95], [0.72, 0.72], [0.88, 0.4], [0.95, 0.42], [1, 0.54]] },
    plate: { H: 0.24, clay: 900, pts: [[0, 0.72], [0.25, 0.84], [0.6, 1.12], [1, 1.36]] },
    kulhad: { H: 0.85, clay: 280, pts: [[0, 0.26], [0.1, 0.3], [0.6, 0.4], [1, 0.46]] },
    tumbler: { H: 1.25, clay: 420, pts: [[0, 0.33], [0.1, 0.36], [1, 0.4]] },
    planter: { H: 1.1, clay: 1100, pts: [[0, 0.5], [0.1, 0.58], [0.8, 0.74], [1, 0.8]] },
    moon: { H: 1.7, clay: 1500, pts: [[0, 0.36], [0.1, 0.6], [0.5, 0.95], [0.86, 0.55], [0.95, 0.42], [1, 0.46]] },
    bud: { H: 1.3, clay: 450, pts: [[0, 0.3], [0.1, 0.42], [0.4, 0.52], [0.7, 0.24], [0.9, 0.16], [1, 0.22]] },
    ramen: { H: 0.85, clay: 750, pts: [[0, 0.32], [0.08, 0.48], [0.45, 0.82], [1, 0.92]] },
    cylinder: { H: 0.62, clay: 700, pts: [[0, 0.55], [0.5, 0.56], [1, 0.55]] },
    // Not pots yet: the shapes clay goes through on the way.
    ball: { H: 0.95, open: 0, wall: 0.05, pts: [[0, 0.3], [0.12, 0.52], [0.45, 0.66], [0.8, 0.52], [0.95, 0.3], [1, 0.12]] },
    puck: { H: 0.58, open: 0, wall: 0.05, pts: [[0, 0.6], [0.4, 0.66], [0.8, 0.6], [0.95, 0.46], [1, 0.3]] },
    opened: { H: 0.56, open: 1, wall: 0.2, pts: [[0, 0.6], [0.4, 0.66], [0.85, 0.64], [1, 0.6]] },
    pulled: { H: 1.3, open: 1, wall: 0.07, pts: [[0, 0.44], [0.1, 0.46], [1, 0.45]] },
    mug: { H: 1.12, open: 1, wall: 0.055, pts: [[0, 0.4], [0.1, 0.47], [0.45, 0.56], [0.85, 0.47], [1, 0.49]] },
    mugTrim: { H: 1.12, open: 1, wall: 0.05, pts: [[0, 0.3], [0.035, 0.31], [0.07, 0.43], [0.45, 0.56], [0.85, 0.47], [1, 0.49]] },
    slump: { H: 0.34, open: 0.5, wall: 0.12, pts: [[0, 0.7], [0.4, 0.82], [0.8, 0.7], [1, 0.52]] },
  };

  // A pot: { r: widths, H: height, wall: thickness (or clay: grams, and the wall follows), open: 1 hollow, 0 solid }.
  function form(key) {
    const s = SHAPES[key] || SHAPES.cup;
    return { r: curve(s.pts), H: s.H, wall: s.wall || 0.055, open: s.open == null ? 1 : s.open, key };
  }
  function copy(p) {
    return { r: new Float32Array(p.r), H: p.H, wall: p.wall, open: p.open == null ? 1 : p.open, clay: p.clay, key: p.key };
  }
  // A pot part of the way from a to b.
  function mix(a, b, k, out) {
    out = out || { r: new Float32Array(N) };
    for (let i = 0; i < N; i++) out.r[i] = lerp(a.r[i], b.r[i], k);
    out.H = lerp(a.H, b.H, k);
    out.wall = lerp(wallOf(a), wallOf(b), k);
    out.open = lerp(a.open == null ? 1 : a.open, b.open == null ? 1 : b.open, k);
    out.clay = 0;
    return out;
  }
  function rAt(p, y) {
    const t = clamp(y / (p.H || 1), 0, 1) * (N - 1), i = Math.min(N - 2, Math.floor(t));
    return lerp(p.r[i], p.r[i + 1], t - i);
  }
  function area(p) {
    let a = Math.PI * p.r[0] * p.r[0] * 1.3;
    const dy = p.H / (N - 1);
    for (let i = 0; i < N - 1; i++) a += Math.PI * (p.r[i] + p.r[i + 1]) * Math.hypot(p.r[i + 1] - p.r[i], dy);
    return a;
  }
  // How thick the wall is. With a fixed weight of clay, a bigger pot has a thinner wall.
  function wallOf(p) {
    if (p.clay) return clamp(p.clay / 1800 / area(p), 0.008, 0.16);
    return p.wall || 0.055;
  }

  // Lay out the outline of the hollow pot, bottom to top and back down the inside.
  function fill(prof, p) {
    const r = p.r, H = p.H, open = p.open == null ? 1 : p.open;
    const w = Math.min(wallOf(p), r[N - 1] * 0.9);
    let k = 0;
    const put = (x, y) => { prof[k][0] = x; prof[k][1] = y; k++; };
    put(0, 0); put(r[0], 0); put(r[0], 0);
    for (let i = 1; i < N; i++) put(r[i], (i / (N - 1)) * H);
    const cx = r[N - 1] - w / 2;
    for (let j = 1; j <= 3; j++) { const a = (j * Math.PI) / 4; put(cx + (w / 2) * Math.cos(a), H + (w / 2) * Math.sin(a) * open); }
    const fy = lerp(H, Math.min(w * 1.3, H * 0.5), open);
    let lr = 0;
    for (let j = 0; j < N; j++) {
      const y = H - (j / (N - 1)) * (H - fy);
      lr = Math.max(0, rAt(p, y) - w) * open;
      put(lr, y);
    }
    put(lr, fy); put(0, fy);
  }

  // The 3D shape of one pot. set(pot) reshapes it.
  function potMesh(seg) {
    seg = seg || 72;
    const prof = [];
    for (let i = 0; i < RINGS; i++) prof.push([0, 0]);
    const data = new Float32Array(RINGS * (seg + 1) * 8);
    const pm = { H: 1, mesh: null };
    fill(prof, form("cylinder"));
    G3.latheData(prof, seg, data);
    pm.mesh = G3.mesh(data, G3.latheIndex(RINGS, seg), { dynamic: true });
    pm.set = (p) => { fill(prof, p); G3.latheData(prof, seg, data); pm.mesh.set(data); pm.H = p.H; return pm; };
    return pm;
  }

  // Measure a pot: height and width in cm, what it holds in ml, clay in grams, wall in mm.
  function stats(p) {
    const w = wallOf(p), H = p.H, dy = H / (N - 1), fy = Math.min(w * 1.3, H * 0.5);
    let rmax = 0, inner = 0, outer = 0;
    for (let i = 0; i < N; i++) {
      const r = p.r[i], y = i * dy, k = i === 0 || i === N - 1 ? 0.5 : 1;
      if (r > rmax) rmax = r;
      outer += Math.PI * r * r * dy * k;
      if (y >= fy) { const ri = Math.max(0, r - w); inner += Math.PI * ri * ri * dy * k; }
    }
    return { h: H * 10, w: rmax * 20, ml: inner * 1000, g: Math.max(0, outer - inner) * 1800, wall: w * 100, rmax, top: p.r[N - 1], base: p.r[0] };
  }

  // Which named form a pot is closest to.
  const NAMED = ["cup", "bowl", "vase", "matka", "plate", "kulhad", "tumbler", "planter", "moon", "bud", "ramen", "cylinder"];
  const named = NAMED.map((key) => {
    const f = form(key);
    let mx = 0;
    for (let i = 0; i < N; i++) mx = Math.max(mx, f.r[i]);
    return { key, r: f.r, mx, aspect: f.H / (2 * mx) };
  });
  function classify(p) {
    let mx = 0;
    for (let i = 0; i < N; i++) mx = Math.max(mx, p.r[i]);
    const aspect = p.H / (2 * mx);
    let best = "cup", bd = 1e9;
    named.forEach((f) => {
      let d = 0;
      for (let i = 0; i < N; i++) { const e = p.r[i] / mx - f.r[i] / f.mx; d += e * e; }
      d = d / N + 0.1 * Math.pow(Math.log(aspect / f.aspect), 2) + 0.03 * Math.pow(Math.log(mx / f.mx), 2);
      if (d < bd) { bd = d; best = f.key; }
    });
    return best;
  }

  // ---------- paint ----------
  const VERT = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;
    uniform mat4 uP; uniform mat4 uV; uniform mat4 uM; uniform mat3 uN; uniform vec3 uWob;
    varying vec3 vPos; varying vec3 vNor; varying vec3 vL; varying vec3 vLN;
    void main() {
      vec3 p = aPos;
      float k = pow(clamp(p.y / max(uWob.z, 0.001), 0.0, 1.0), 1.5) * uWob.x;
      p.x += k * cos(uWob.y); p.z += k * sin(uWob.y);
      vL = aPos; vLN = aNor;
      vec4 w = uM * vec4(p, 1.0);
      vPos = w.xyz; vNor = uN * aNor;
      gl_Position = uP * uV * w;
    }`;

  const FRAG = `
    uniform vec3 uEye;
    uniform float uWet; uniform float uDry; uniform float uBisque; uniform float uGlaze; uniform float uHot;
    uniform float uRidge; uniform float uH; uniform float uDip; uniform float uPattern; uniform float uGloss;
    uniform float uSeed; uniform float uMetal; uniform float uAlpha; uniform float uRimOn;
    uniform vec3 uGlazeA; uniform vec3 uGlazeB; uniform vec3 uClay; uniform vec2 uShadow;
    varying vec3 vPos; varying vec3 vNor; varying vec3 vL; varying vec3 vLN;
    ${G3.NOISE}

    // The studio, made of maths: a tall window on the left, a warm lamp on the right,
    // a pale ceiling and a dark floor.
    vec3 env(vec3 d) {
      float az = atan(d.x, d.z + 0.00001);
      vec3 c = mix(vec3(0.13, 0.1, 0.085), vec3(0.62, 0.59, 0.55), smoothstep(-0.35, 0.85, d.y));
      float win = (1.0 - smoothstep(0.0, 0.55, abs(az + 0.95))) * (1.0 - smoothstep(0.15, 0.8, abs(d.y - 0.3)));
      c += vec3(1.0, 0.96, 0.9) * win * 1.7;
      float lamp = (1.0 - smoothstep(0.0, 0.28, abs(az - 1.45))) * (1.0 - smoothstep(0.0, 0.5, abs(d.y - 0.1)));
      c += vec3(1.0, 0.78, 0.55) * lamp * 0.7;
      return c;
    }

    void main() {
      vec3 n = normalize(vNor);
      vec3 v = normalize(vPos - uEye);
      if (dot(n, v) > 0.0) n = -n;
      vec3 L = normalize(vec3(-0.55, 0.7, 0.45));
      float rad = max(length(vL.xz), 0.0001);
      vec2 d2 = vL.xz / rad;
      vec3 col;

      if (uMetal > 0.5) {
        // The wheel head: spun aluminium with wet slip on it.
        float top = step(0.5, vLN.y);
        vec3 nm = normalize(n + vec3(d2.x, 0.0, d2.y) * sin(rad * 80.0) * 0.07 * top);
        vec3 e = env(reflect(v, nm));
        col = vec3(0.5, 0.51, 0.54) * (e * 0.9 + 0.1);
        float slip = smoothstep(0.4, 0.62, fbm(vec3(vL.x * 2.4, uSeed, vL.z * 2.4))) * (1.0 - smoothstep(0.55, 1.45, rad)) * top;
        vec3 mud = uClay * 0.5 * (0.45 + 0.6 * max(dot(n, L), 0.0)) + e * 0.12;
        col = mix(col, mud, slip * uWet);
        col *= 1.0 - uShadow.y * (1.0 - smoothstep(uShadow.x * 0.85, uShadow.x * 1.7 + 0.05, rad)) * top;
      } else {
        float y = vL.y;
        float t = clamp(y / max(uH, 0.001), 0.0, 1.0);
        float inner = step(0.02, -(vLN.x * d2.x + vLN.z * d2.y));
        // Finger ridges run round the pot.
        float rg = sin(y * 120.0 + noise(vec3(y * 9.0, uSeed, 0.3)) * 5.0);
        n = normalize(n + vec3(0.0, 1.0, 0.0) * rg * 0.17 * uRidge * (1.0 - inner * 0.5));
        float ndl = dot(n, L);
        float wrap = max(ndl * 0.6 + 0.4, 0.0);
        vec3 e = env(reflect(v, n));
        float fres = pow(1.0 - max(dot(n, -v), 0.0), 4.0);
        vec3 h = normalize(L - v);
        float nh = max(dot(n, h), 0.0);

        // Clay: wet and dark, then pale as it dries, then pink-orange once fired.
        float grain = fbm(vec3(d2.x * 3.0, y * 26.0, d2.y * 3.0) + uSeed);
        float fine = noise(vL * 90.0);
        vec3 wetC = uClay * vec3(0.5, 0.46, 0.44);
        vec3 dryC = uClay * 0.9 + 0.05;
        vec3 bisC = uClay * 1.02 + vec3(0.07, 0.06, 0.05);
        vec3 clay = mix(mix(wetC, dryC, uDry), bisC, uBisque);
        clay *= 0.84 + 0.3 * grain * (0.35 + 0.65 * uWet) + (fine - 0.5) * 0.07;
        float shine = uWet * (1.0 - uDry) * (1.0 - uBisque);
        vec3 clayLit = clay * (0.3 + 0.82 * wrap) + e * clay * 0.3 * shine + e * fres * (0.05 + 0.3 * shine) + pow(nh, 50.0) * shine * 0.55;

        // Glaze: dipped from the rim down to a wavy line. The foot stays bare.
        float wave = (fbm(vec3(d2.x * 2.2, uSeed * 3.1, d2.y * 2.2)) - 0.5) * 0.22 * uH;
        float dipY = (1.0 - uDip) * uH;
        float gm = smoothstep(dipY - 0.012, dipY + 0.012, y + wave) * smoothstep(0.012, 0.035, y);
        gm = mix(gm, 1.0, inner);
        float pool = fbm(vL * 3.5 + uSeed);
        vec3 ga = uGlazeA * (0.82 + 0.34 * pool);
        vec3 gb = uGlazeB * (0.82 + 0.34 * pool);
        vec3 g = ga;
        if (uPattern > 0.5 && uPattern < 1.5) {
          float sp = smoothstep(0.7, 0.78, noise(vL * 55.0 + uSeed)) + 0.6 * smoothstep(0.74, 0.8, noise(vL * 130.0));
          g = mix(g, g * 0.3 + vec3(0.1, 0.06, 0.03), clamp(sp, 0.0, 1.0) * 0.85);
        }
        if (uPattern > 1.5 && uPattern < 2.5) {
          float bn = sin(t * 30.0 + (noise(vec3(d2.x * 2.0, uSeed, d2.y * 2.0)) - 0.5) * 2.4);
          g = mix(g, gb, smoothstep(0.3, 0.55, bn) * 0.92 * (1.0 - inner));
        }
        float dl = 0.0;
        if (uPattern > 2.5) {
          float f = noise(vec3(d2.x * 5.0, uSeed * 1.7, d2.y * 5.0));
          dl = (pow(f, 2.2) * 0.9 + 0.08 * noise(vec3(d2.x * 14.0, 1.0, d2.y * 14.0))) * uH * 0.7;
        }
        float rimEdge = uH * 0.9 - dl;
        g = mix(g, gb, smoothstep(rimEdge - 0.012, rimEdge + 0.012, y) * uRimOn);
        g = mix(g, g * 0.55 + clay * 0.3, smoothstep(0.97, 1.0, t) * 0.55);
        g *= 1.0 - 0.1 * rg * uRidge;
        vec3 glazeLit = g * (0.34 + 0.76 * wrap) + e * g * 0.25 * uGloss + e * (0.04 + 0.55 * fres) * uGloss
          + (pow(nh, 70.0) * 0.7 + pow(nh, 400.0) * 1.3) * uGloss;
        col = mix(clayLit, glazeLit, gm * uGlaze);

        col *= mix(1.0, 0.45 + 0.55 * t, inner);
        col *= mix(0.7 + 0.3 * smoothstep(0.0, 0.1, y), 1.0, inner);

        // Red hot in the kiln.
        vec3 hot = mix(vec3(0.8, 0.1, 0.01), vec3(1.0, 0.7, 0.26), clamp(uHot * (0.45 + 0.55 * inner) + (pool - 0.5) * 0.4 + wrap * 0.25 - 0.1, 0.0, 1.0));
        hot *= (0.5 + 0.55 * wrap + 0.35 * inner) * (1.0 - 0.45 * fres) * (0.75 + 0.5 * uHot);
        col = mix(col, col * 0.25 + hot, uHot);
      }
      gl_FragColor = vec4(col, 1.0) * uAlpha;
    }`;

  let prog = null, wheelMesh = null;
  try {
    prog = G3.program(VERT, FRAG);
    wheelMesh = G3.lathe([[0, -0.1], [1.42, -0.1], [1.42, -0.1], [1.5, -0.07], [1.5, -0.015], [1.47, 0], [1.47, 0], [0, 0]], 72);
  } catch (err) {
    prog = { bad: true };
    if (window.console) console.warn("Clay paint failed:", err && err.message);
  }

  const rgb = (hex) => {
    const n = parseInt(hex.replace("#", ""), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  const CLAY = [0.8, 0.5, 0.36];

  // Ready-made looks. Mix your own by passing the same fields to drawPot.
  const LOOK = {
    wet: { wet: 1, dry: 0, bisque: 0, glaze: 0, hot: 0, ridge: 1 },
    leather: { wet: 0.15, dry: 1, bisque: 0, glaze: 0, hot: 0, ridge: 0.35 },
    bone: { wet: 0, dry: 1, bisque: 0.45, glaze: 0, hot: 0, ridge: 0.3 },
    bisque: { wet: 0, dry: 1, bisque: 1, glaze: 0, hot: 0, ridge: 0.3 },
    glazed: { wet: 0, dry: 1, bisque: 1, glaze: 1, hot: 0, ridge: 0.3 },
  };
  const PATTERN = { plain: 0, speckle: 1, bands: 2, drips: 3 };

  // Draw a pot. look: { wet, dry, bisque, glaze, hot, ridge, a, b (colours), rim (0 or 1), dip, pattern, gloss, seed, wob, alpha }.
  function drawPot(v, pm, model, look, opts) {
    const l = look || LOOK.wet;
    v.draw(pm.mesh, prog, model, {
      uWob: [l.wob || 0, l.wobPhase || 0, pm.H],
      uWet: l.wet || 0, uDry: l.dry || 0, uBisque: l.bisque || 0, uGlaze: l.glaze || 0, uHot: l.hot || 0,
      uRidge: l.ridge == null ? 0.3 : l.ridge, uH: pm.H, uDip: l.dip == null ? 1 : l.dip,
      uPattern: typeof l.pattern === "string" ? PATTERN[l.pattern] || 0 : l.pattern || 0,
      uGloss: l.gloss == null ? 1 : l.gloss, uSeed: l.seed || 1.3, uMetal: 0, uAlpha: l.alpha == null ? 1 : l.alpha,
      uRimOn: l.rim ? 1 : 0, uGlazeA: l.a || [0.65, 0.78, 0.68], uGlazeB: l.b || l.a || [0.65, 0.78, 0.68],
      uClay: l.clay || CLAY, uShadow: [0, 0],
    }, opts);
  }

  // Draw the wheel head. o: { angle, pos, scale, shadow (radius of the pot foot), wet }.
  function drawWheel(v, o) {
    o = o || {};
    v.draw(wheelMesh, prog, M.trs(o.pos || [0, 0, 0], [0, o.angle || 0, 0], o.scale || 1), {
      uWob: [0, 0, 1], uWet: o.wet == null ? 1 : o.wet, uDry: 0, uBisque: 0, uGlaze: 0, uHot: 0, uRidge: 0, uH: 1, uDip: 1,
      uPattern: 0, uGloss: 1, uSeed: 2.7, uMetal: 1, uAlpha: o.alpha == null ? 1 : o.alpha, uRimOn: 0,
      uGlazeA: CLAY, uGlazeB: CLAY, uClay: CLAY, uShadow: [o.shadow || 0, o.shadow ? 0.55 : 0],
    }, o.blend ? { blend: "alpha", write: true } : undefined);
  }

  // A soft flat shadow on the ground, drawn in 2D. Call it before flush().
  function shadow(v, at, radius, alpha, squash) {
    const p = v.project(at), q = v.project([at[0] + radius, at[1], at[2]]);
    if (p.behind) return;
    const rx = Math.abs(q.x - p.x) * 1.35, ry = rx * (squash || 0.26), ctx = v.ctx;
    if (rx < 1) return;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    g.addColorStop(0, `rgba(30,18,10,${alpha == null ? 0.38 : alpha})`); g.addColorStop(1, "rgba(30,18,10,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  return { N, SHAPES, LOOK, CLAY, form, copy, mix, rAt, wallOf, stats, classify, potMesh, drawPot, drawWheel, shadow, rgb, curve };
})();
