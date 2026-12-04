/* Mitti: how each part of the page behaves. Words come from config.js, clay from clay.js. */
(() => {
  "use strict";

  const C = window.MITTI, K = window.Clay, M = G3.M, N = K.N;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (t) => t * t * (3 - 2 * t);
  const step = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const money = (n) => C.currency + Math.round(n).toLocaleString("en-IN");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  const glazeById = {};
  C.glazes.forEach((g) => { g.rgb = K.rgb(g.color); glazeById[g.id] = g; });

  const S = { t: 0, basket: 0, mouse: { x: 0, y: 0 }, potV: 0, intro: null, ready: false };

  // ---------- small helpers ----------
  const get = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), C);
  function fillWords() {
    $$("[data-w]").forEach((n) => { const v = get(n.dataset.w); if (v != null) n.textContent = v; });
    $$("[data-lines]").forEach((n) => (get(n.dataset.lines) || []).forEach((line) => n.append(el("span", "line", line))));
  }
  function onScreen(node, pad) {
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.bottom > -(pad || 40) && r.top < window.innerHeight + (pad || 40);
  }
  let toastT = 0;
  function toast(text) {
    const t = $("#toast");
    t.textContent = text; t.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-on"), 3200);
  }
  // Point the camera so a pot of this size fills the view nicely.
  function frameCam(v, H, rmax, o) {
    o = o || {};
    const fov = o.fov || 26, half = Math.tan(((fov * Math.PI) / 180) / 2), aspect = v.w / v.h;
    const dist = (Math.max(H * 0.5 + (o.padV == null ? 0.35 : o.padV), (rmax + (o.padH == null ? 0.3 : o.padH)) / aspect) / half) * (o.zoom || 1);
    const tilt = o.el == null ? 0.2 : o.el, ty = H * 0.5 + (o.lift || 0), tx = o.x || 0;
    v.camera({ eye: [tx + (o.sway || 0), ty + dist * Math.sin(tilt), dist * Math.cos(tilt)], target: [tx, ty, 0], fov, near: 0.2, far: 120 });
    return dist;
  }
  const spin = (a) => M.trs([0, 0, 0], [0, a, 0], 1);

  // How a pot looks with the chosen glaze. fired: false is the dull powder before the kiln.
  function lookFor(sel, fired) {
    const g = glazeById[sel.glaze] || C.glazes[0], rim = glazeById[sel.rim];
    const chalk = fired ? 0 : 0.32;
    const pale = (c) => c.map((x) => lerp(x, 0.8, chalk));
    return {
      wet: 0, dry: 1, bisque: 1, glaze: 1, hot: 0, ridge: 0.3,
      a: pale(g.rgb), b: pale(rim ? rim.rgb : g.rgb.map((x) => x * 0.42)), rim: rim ? 1 : 0,
      dip: sel.dip, pattern: sel.pattern, gloss: fired ? g.gloss : g.gloss * 0.1 + 0.03, seed: sel.seed || 2.1,
    };
  }
  function mixLook(a, b, k) {
    const o = Object.assign({}, k < 0.5 ? a : b);
    ["wet", "dry", "bisque", "glaze", "hot", "ridge", "gloss", "dip"].forEach((f) => {
      const x = a[f] == null ? (f === "gloss" || f === "dip" ? 1 : 0) : a[f], y = b[f] == null ? (f === "gloss" || f === "dip" ? 1 : 0) : b[f];
      o[f] = lerp(x, y, k);
    });
    if (a.a && b.a) { o.a = a.a.map((x, i) => lerp(x, b.a[i], k)); o.b = (a.b || a.a).map((x, i) => lerp(x, (b.b || b.a)[i], k)); }
    return o;
  }

  // ---------- sound: a low wheel hum, off until switched on ----------
  const Sound = {
    ctx: null, on: false, osc: null, osc2: null, gain: null,
    set(on) {
      this.on = on;
      if (on && !this.ctx) {
        try {
          const A = window.AudioContext || window.webkitAudioContext;
          this.ctx = new A();
          const lp = this.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 240;
          this.gain = this.ctx.createGain(); this.gain.gain.value = 0;
          this.osc = this.ctx.createOscillator(); this.osc.type = "sawtooth"; this.osc.frequency.value = 50;
          this.osc2 = this.ctx.createOscillator(); this.osc2.type = "sine"; this.osc2.frequency.value = 100;
          this.osc.connect(lp); this.osc2.connect(lp); lp.connect(this.gain); this.gain.connect(this.ctx.destination);
          this.osc.start(); this.osc2.start();
        } catch (_) { this.on = false; this.ctx = null; }
      }
      if (this.ctx) { try { if (on) this.ctx.resume(); else this.ctx.suspend(); } catch (_) { /* ignore */ } }
      return this.on;
    },
    hum(level, speed) {
      if (!this.ctx || !this.on) return;
      const t = this.ctx.currentTime;
      this.gain.gain.setTargetAtTime(level * 0.06, t, 0.12);
      this.osc.frequency.setTargetAtTime(34 + speed * 44, t, 0.1);
      this.osc2.frequency.setTargetAtTime(68 + speed * 88, t, 0.1);
    },
  };

  // ---------- header ----------
  let sections = [], navLinks = [];
  function buildChrome() {
    const nav = $("#nav"), foot = $("#footLinks");
    C.nav.forEach(([id, label]) => {
      const a = el("a", "", label); a.href = "#" + id; a.dataset.id = id; nav.append(a); navLinks.push(a);
      const li = el("li"), b = el("a", "", label); b.href = "#" + id; li.append(b); foot.append(li);
    });
    sections = $$("main > section, footer.foot");
    const btn = $("#sound"), label = $("#soundLabel");
    label.textContent = C.soundOff;
    btn.addEventListener("click", () => {
      const on = Sound.set(!Sound.on);
      btn.setAttribute("aria-pressed", String(on)); btn.classList.toggle("is-on", on);
      label.textContent = on ? C.soundOn : C.soundOff;
    });
    window.addEventListener("pointermove", (e) => {
      S.mouse.x = (e.clientX / window.innerWidth) * 2 - 1; S.mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }
  const NAV_FOR = { hero: "", story: "story", wheel: "wheel", glaze: "glaze", kiln: "kiln", shelf: "shelf", classes: "classes", shop: "shop", studio: "shop", more: "visit", visit: "visit" };
  let lastTone = "", lastNav = null;
  function chrome() {
    const top = $("#top"), probe = 44;
    let tone = "light", cur = "hero";
    for (let i = 0; i < sections.length; i++) {
      const r = sections[i].getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { tone = sections[i].dataset.tone || "light"; cur = sections[i].id || "visit"; break; }
    }
    if (tone !== lastTone) { top.dataset.tone = tone; lastTone = tone; }
    const want = NAV_FOR[cur] == null ? "" : NAV_FOR[cur];
    if (want !== lastNav) { navLinks.forEach((a) => a.classList.toggle("is-on", a.dataset.id === want)); lastNav = want; }
    top.classList.toggle("is-scrolled", window.scrollY > 24);
  }
  function bumpBasket(text) {
    S.basket++;
    const b = $("#basketN");
    b.hidden = false; b.textContent = String(S.basket);
    b.classList.remove("is-bump"); void b.offsetWidth; b.classList.add("is-bump");
    toast(text);
  }

  // ---------- opening ----------
  function runIntro() {
    const box = $("#intro");
    const off = () => { box.remove(); document.body.classList.remove("is-intro"); S.ready = true; };
    if (params.has("nointro") || reduced || !G3.ok) { off(); return; }
    const v = G3.view($("#introView")), pm = K.potMesh(64), a = K.form("ball"), b = K.form("puck"), pot = K.form("ball");
    const t0 = performance.now(), DUR = 2700;
    let over = false, ang = 0;
    const finish = () => {
      if (over) return;
      over = true; S.intro = null; S.ready = true;
      box.classList.add("is-out"); document.body.classList.remove("is-intro");
      setTimeout(() => box.remove(), 1000);
    };
    $("#introSkip").addEventListener("click", finish);
    S.intro = (dt) => {
      const p = clamp((performance.now() - t0) / DUR, 0, 1), e = ease(p);
      $("#introCount").textContent = String(Math.round(e * 100));
      K.mix(a, b, e, pot); pm.set(pot);
      ang += dt * (5 + 16 * e);
      if (v.begin()) {
        frameCam(v, 1.5, 1.7, { el: 0.3, lift: -0.2 });
        K.shadow(v, [0, -0.14, 0], 1.8, 0.5);
        K.drawWheel(v, { angle: ang, shadow: pot.r[0] });
        K.drawPot(v, pm, spin(ang), Object.assign({}, K.LOOK.wet, { wob: (1 - e) * 0.2, ridge: 0.3 + 0.5 * e }));
        v.flush();
      }
      if (p >= 1) setTimeout(finish, 260);
    };
  }

  // ---------- hero ----------
  const hero = { v: G3.view($("#heroView")), pm: K.potMesh(72), pot: K.form(C.hero.forms[0]), from: null, to: null, k: 1, cur: 0, ang: 0, timer: 0, auto: true, idle: 0, tabs: [], read: [] };
  function buildHero() {
    const tabs = $("#heroForms");
    C.hero.forms.forEach((key, i) => {
      const b = el("button", "hero-form", C.forms[key]);
      b.type = "button"; b.setAttribute("role", "tab");
      b.addEventListener("click", () => heroPick(i, true));
      tabs.append(b); hero.tabs.push(b);
    });
    const dl = $("#heroRead");
    C.hero.readouts.forEach((label) => {
      const d = el("div"), dd = el("dd", "", "0");
      d.append(el("dt", "", label), dd); dl.append(d); hero.read.push(dd);
    });
    const strip = $("#heroStrip"), run = el("div", "strip-run");
    for (let k = 0; k < 2; k++) C.hero.strip.forEach((w) => run.append(el("span", "", w), el("i", "", "✦")));
    strip.append(run);
    hero.pm.set(hero.pot);
    heroTabs(); heroRead();
  }
  function heroTabs() { hero.tabs.forEach((b, i) => { b.classList.toggle("is-on", i === hero.cur); b.setAttribute("aria-selected", String(i === hero.cur)); }); }
  function heroRead() {
    const s = K.stats(hero.pot);
    hero.read[0].textContent = s.h.toFixed(1) + " cm";
    hero.read[1].textContent = s.w.toFixed(1) + " cm";
    hero.read[2].textContent = s.ml >= 1000 ? (s.ml / 1000).toFixed(1) + " l" : Math.round(s.ml / 10) * 10 + " ml";
  }
  function heroPick(i, byUser) {
    hero.from = K.copy(hero.pot); hero.from.wall = K.wallOf(hero.pot);
    hero.to = K.form(C.hero.forms[i]);
    hero.k = 0; hero.cur = i; hero.timer = 0;
    if (byUser) { hero.auto = false; hero.idle = 0; }
    heroTabs();
  }
  function drawHero(dt) {
    const c = hero.v.el;
    if (!onScreen(c)) return;
    if (hero.k < 1) {
      hero.k = Math.min(1, hero.k + dt / 1.0);
      K.mix(hero.from, hero.to, ease(hero.k), hero.pot); hero.pm.set(hero.pot); heroRead();
    }
    hero.timer += dt;
    if (!hero.auto) { hero.idle += dt; if (hero.idle > 14) hero.auto = true; }
    if (hero.auto && !reduced && hero.timer > 3.8) heroPick((hero.cur + 1) % C.hero.forms.length, false);
    hero.ang += dt * 3.4;
    const v = hero.v;
    if (!v.begin()) return;
    const hs = K.stats(hero.pot), hk = Math.min(1, dt * 2.2);
    hero.camH = lerp(hero.camH || 2.3, Math.max(1.6, hero.pot.H + 0.3), hk);
    hero.camR = lerp(hero.camR || 1.4, Math.max(1.38, hs.rmax + 0.45), hk);
    frameCam(v, hero.camH, hero.camR, { el: 0.21, sway: S.mouse.x * 0.55, lift: -0.2, padV: 0.42 });
    K.shadow(v, [0, -0.16, 0], 1.85, 0.34);
    K.drawWheel(v, { angle: hero.ang, shadow: hero.pot.r[0] });
    K.drawPot(v, hero.pm, spin(hero.ang), { wet: 1, dry: 0, bisque: 0, glaze: 0, hot: 0, ridge: 1, seed: 1.3, wob: hero.k < 1 ? 0.012 : 0 });
    v.flush();
  }

  // ---------- story: from mud to mug ----------
  const WET = K.LOOK.wet;
  const storyGlaze = lookFor({ glaze: "celadon", rim: "tenmoku", dip: 0.9, pattern: "drips", seed: 3.4 }, true);
  const STAGES = [
    { pot: K.form("ball"), look: Object.assign({}, WET, { ridge: 0.15 }), wob: 0.13, scale: 1, spin: 0.35, wheel: 1 },
    { pot: K.form("puck"), look: Object.assign({}, WET, { ridge: 0.6 }), wob: 0, scale: 1, spin: 1.6, wheel: 1 },
    { pot: K.form("opened"), look: Object.assign({}, WET, { ridge: 0.9 }), wob: 0, scale: 1, spin: 1.3, wheel: 1 },
    { pot: K.form("pulled"), look: Object.assign({}, WET, { ridge: 1.1 }), wob: 0, scale: 1, spin: 1.1, wheel: 1 },
    { pot: K.form("mug"), look: Object.assign({}, WET, { ridge: 1 }), wob: 0, scale: 1, spin: 0.7, wheel: 1 },
    { pot: K.form("mugTrim"), look: K.LOOK.leather, wob: 0, scale: 1, spin: 0.5, wheel: 1 },
    { pot: K.form("mugTrim"), look: K.LOOK.bone, wob: 0, scale: 0.95, spin: 0.08, wheel: 0 },
    { pot: K.form("mugTrim"), look: K.LOOK.bisque, wob: 0, scale: 0.88, spin: 0.08, wheel: 0 },
  ];
  const story = { v: G3.view($("#storyView")), pm: K.potMesh(72), pot: K.form("ball"), key: -1, cur: -1, ang: 0, caps: [], rail: [] };
  function buildStory() {
    const caps = $("#storyCaps"), rail = $("#storyRail");
    C.story.stages.forEach((s, i) => {
      const c = el("article", "story-cap");
      c.append(el("p", "story-name", s.name), el("h3", "", s.title), el("p", "story-text", s.text));
      const f = el("p", "story-fact"); f.append(el("span", "", s.fact[0]), el("b", "", s.fact[1])); c.append(f);
      caps.append(c); story.caps.push(c);
      const li = el("li"), b = el("button", "", s.name);
      b.type = "button";
      b.addEventListener("click", () => storyGo(i));
      li.append(b); rail.append(li); story.rail.push(li);
    });
  }
  function storyGo(i) {
    const sec = $("#story"), top = sec.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((sec.offsetHeight - window.innerHeight) * (i + 0.3)) / 8, behavior: reduced ? "auto" : "smooth" });
  }
  function drawStory(dt) {
    const sec = $("#story"), r = sec.getBoundingClientRect();
    if (r.bottom < -40 || r.top > window.innerHeight + 40) return;
    const p = clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
    const f = Math.min(7.9999, p * 8), i = Math.floor(f), u = f - i;
    if (i !== story.cur) {
      story.cur = i;
      story.caps.forEach((c, k) => c.classList.toggle("is-on", k === i));
      story.rail.forEach((c, k) => { c.classList.toggle("is-on", k === i); c.classList.toggle("is-done", k < i); });
      $("#storyNo").textContent = String(i + 1).padStart(2, "0");
    }
    $("#storyRail").style.setProperty("--p", p.toFixed(4));
    const a = STAGES[i], b = STAGES[Math.min(7, i + 1)], k = i < 7 ? step(0.62, 1, u) : 0;
    const key = i + k;
    if (key !== story.key) { K.mix(a.pot, b.pot, k, story.pot); story.pm.set(story.pot); story.key = key; }
    let look = mixLook(a.look, b.look, k);
    if (i === 7) {
      const melt = step(0.3, 0.62, u);
      look = mixLook(K.LOOK.bisque, storyGlaze, melt);
      look.hot = step(0.02, 0.22, u) * (1 - step(0.42, 0.8, u));
    }
    look.wob = lerp(a.wob, b.wob, k);
    const scale = lerp(a.scale, b.scale, k), wheel = lerp(a.wheel, b.wheel, k);
    story.ang += dt * lerp(a.spin, b.spin, k) * 7;
    const v = story.v;
    if (!v.begin()) return;
    const wide = v.w > 900;
    frameCam(v, 1.5, 1.2, { el: 0.2, x: wide ? -1.25 : 0, lift: wide ? -0.05 : -0.75, zoom: wide ? 1.12 : 1.05, sway: S.mouse.x * 0.3, padV: wide ? 0.5 : 1.4 });
    if (wheel > 0.02) {
      K.shadow(v, [0, -0.14, 0], 1.8, 0.5 * wheel);
      K.drawWheel(v, { angle: story.ang, shadow: story.pot.r[0], alpha: wheel, blend: wheel < 0.999 });
    }
    if (wheel < 0.98) {
      // A pale pool of light on the bench, so the pot does not float in the dark.
      const c0 = v.project([0, 0, 0]), c1 = v.project([1.7, 0, 0]), rx = Math.abs(c1.x - c0.x), ctx = v.ctx;
      ctx.save(); ctx.translate(c0.x, c0.y); ctx.scale(1, 0.26);
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      gg.addColorStop(0, `rgba(214,170,128,${0.3 * (1 - wheel)})`); gg.addColorStop(1, "rgba(214,170,128,0)");
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      K.shadow(v, [0, 0, 0], story.pot.r[0] * scale * 1.5, 0.7 * (1 - wheel), 0.24);
    }
    K.drawPot(v, story.pm, M.trs([0, 0, 0], [0, story.ang, 0], scale), look);
    v.flush();
  }

  // ---------- the wheel ----------
  const W = {
    v: G3.view($("#wheelView")), pm: K.potMesh(72), pot: K.form("cylinder"), clay: 700, ang: 0, speed: 0.6, water: 1, tool: "shape",
    drag: null, undo: [], stab: 0, over: 0, fall: null, morph: null, dirty: true, camH: 1.7, ptr: null, statT: 0, msgT: 0, stat: [], risk: 0,
  };
  W.pot.clay = W.clay;
  const SLUMP = K.form("slump");
  function potChanged() { W.dirty = true; S.potV++; }
  function snapshot() { W.undo.push({ r: new Float32Array(W.pot.r), H: W.pot.H }); if (W.undo.length > 40) W.undo.shift(); }
  function setPot(src) { W.pot.r.set(src.r); W.pot.H = src.H; W.pot.clay = W.clay; W.pot.wall = undefined; W.pot.open = 1; potChanged(); }
  function wheelMsg(text, secs) { const m = $("#wheelMsg"); m.textContent = text; m.classList.toggle("is-on", !!text); W.msgT = secs || 0; }
  function wheelDown(x, y) {
    if (W.fall || W.morph) return false;
    const p = W.pot;
    if (y < -0.3 || y > p.H + 0.45) return false;
    if (Math.abs(x) > Math.max(K.rAt(p, clamp(y, 0, p.H)), 0.2) + 0.5) return false;
    snapshot();
    W.drag = { x, y, y0: y, H0: p.H };
    $("#wheelHint").classList.add("is-off");
    return true;
  }
  function wheelMove(x, y) { if (W.drag) { W.drag.x = x; W.drag.y = y; } W.ptr = { x, y }; }
  function wheelUp() { W.drag = null; }
  function relax(idx, amt, span) {
    const r = W.pot.r, a = Math.max(1, Math.round(idx - span)), b = Math.min(N - 2, Math.round(idx + span));
    let prev = r[a - 1];
    for (let i = a; i <= b; i++) {
      const cur = r[i], q = (i - idx) / span;
      r[i] = lerp(cur, (prev + r[i + 1]) / 2, amt * Math.max(0, 1 - q * q));
      prev = cur;
    }
  }
  function limit() {
    const r = W.pot.r, D = 0.1;
    for (let i = 0; i < N; i++) r[i] = clamp(r[i], 0.1, 1.6);
    for (let i = 1; i < N; i++) r[i] = clamp(r[i], r[i - 1] - D, r[i - 1] + D);
    for (let i = N - 2; i >= 0; i--) r[i] = clamp(r[i], r[i + 1] - D, r[i + 1] + D);
  }
  function applyTool(dt) {
    const d = W.drag, p = W.pot;
    if (!d) return;
    const wet = 0.2 + 0.8 * W.water, turn = 0.3 + 0.7 * W.speed;
    const idx = clamp(d.y / p.H, 0, 1) * (N - 1);
    if (W.tool === "shape") {
      const target = clamp(Math.abs(d.x), 0.1, 1.6), rate = dt * 10 * wet * turn;
      for (let i = 0; i < N; i++) {
        const q = (i - idx) / 4.2;
        let f = Math.exp(-q * q * 0.5);
        if (i < 3) f *= 0.3 + 0.2 * i;
        p.r[i] += (target - p.r[i]) * Math.min(1, rate * f);
      }
      relax(idx, 0.12, 5);
    } else if (W.tool === "pull") {
      const want = clamp(d.H0 + (d.y - d.y0), 0.18, 3.0);
      p.H += (want - p.H) * Math.min(1, dt * 8 * wet);
    } else {
      relax(idx, Math.min(0.6, dt * 16 * wet), 8);
    }
    limit();
    W.water = Math.max(0, W.water - dt * 0.06);
    if (W.water < 0.12 && !W.msgT) wheelMsg(C.wheel.dry, 2.5);
    potChanged();
  }
  // How close the pot is to folding: 0 steady, 1 and over folds.
  function stability() {
    const p = W.pot, s = K.stats(p), dy = p.H / (N - 1);
    let minBelow = p.r[0], ovr = 0, flare = 0;
    for (let i = 1; i < N; i++) {
      minBelow = Math.min(minBelow, p.r[i]);
      ovr = Math.max(ovr, p.r[i] - minBelow);
      if (i >= 4) flare = Math.max(flare, (p.r[i] - p.r[i - 4]) / (4 * dy));
    }
    const thin = (3.2 - s.wall) / 1.8, slender = (p.H / (2 * Math.max(0.1, p.r[0])) - 3.4) / 1.6;
    return { risk: Math.max(0, thin, slender, (ovr - 0.95) / 0.35, (flare - 3.6) / 1.6) * (0.7 + 0.5 * W.speed), s };
  }
  function preset(key) {
    if (W.fall) return;
    snapshot();
    const from = K.copy(W.pot); from.wall = K.wallOf(W.pot); from.clay = 0;
    const to = K.form(key); to.clay = W.clay;
    W.morph = { from, to, k: 0 };
    W.stab = 0; W.over = 0;
    $("#wheelHint").classList.add("is-off");
  }
  function wheelUndo() { const s = W.undo.pop(); if (s && !W.fall) { W.morph = null; setPot(s); W.stab = 0; W.over = 0; } }
  function wheelReset() { if (W.fall) return; snapshot(); W.morph = null; setPot(K.form("cylinder")); W.water = 1; W.stab = 0; W.over = 0; }
  function setTool(t) { W.tool = t; $$("#wheelTools [data-tool]").forEach((b) => { const on = b.dataset.tool === t; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); }); }
  function setClay(g) {
    W.clay = g; W.pot.clay = g; potChanged();
    $$("#clayChips button").forEach((b) => b.classList.toggle("is-on", Number(b.dataset.g) === g));
  }
  function buildWheel() {
    const tools = $("#wheelTools");
    C.wheel.tools.forEach(([id, name, tip]) => {
      const b = el("button", "tool"); b.type = "button"; b.dataset.tool = id; b.title = tip;
      b.append(el("b", "", name), el("small", "", tip));
      b.addEventListener("click", () => setTool(id));
      tools.append(b);
    });
    const u = el("button", "tool tool-plain", C.wheel.undo); u.type = "button"; u.id = "undoBtn"; u.addEventListener("click", wheelUndo);
    const n = el("button", "tool tool-plain", C.wheel.reset); n.type = "button"; n.id = "resetBtn"; n.addEventListener("click", wheelReset);
    tools.append(u, n);
    setTool("shape");

    const dl = $("#wheelStats");
    C.wheel.stats.forEach((label) => { const d = el("div"), dd = el("dd", "", "–"); d.append(el("dt", "", label), dd); dl.append(d); W.stat.push(dd); });
    const sp = $("#speed"), so = $("#speedOut");
    const setSpeed = () => { W.speed = Number(sp.value) / 100; so.textContent = Math.round(W.speed * 240) + " rpm"; };
    sp.addEventListener("input", setSpeed); setSpeed();
    $("#waterBtn").addEventListener("click", () => { W.water = 1; wheelMsg("", 0); });
    const cc = $("#clayChips");
    C.wheel.clays.forEach((g) => { const b = el("button", "chip", g >= 1000 ? g / 1000 + " kg" : g + " g"); b.type = "button"; b.dataset.g = g; b.addEventListener("click", () => setClay(g)); cc.append(b); });
    setClay(W.clay);
    const pc = $("#presetChips");
    C.hero.forms.forEach((key) => { const b = el("button", "chip", C.forms[key]); b.type = "button"; b.dataset.form = key; b.addEventListener("click", () => preset(key)); pc.append(b); });

    const cv = W.v.el;
    const world = (e) => {
      const r = cv.getBoundingClientRect(), ray = W.v.ray(e.clientX - r.left, e.clientY - r.top);
      const t = -ray.origin[2] / (ray.dir[2] || -1);
      return [ray.origin[0] + ray.dir[0] * t, ray.origin[1] + ray.dir[1] * t];
    };
    cv.addEventListener("pointerdown", (e) => {
      const w = world(e);
      wheelMove(w[0], w[1]);
      if (wheelDown(w[0], w[1])) { try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } e.preventDefault(); }
    });
    cv.addEventListener("pointermove", (e) => { const w = world(e); wheelMove(w[0], w[1]); });
    const up = () => wheelUp();
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", () => { if (!W.drag) W.ptr = null; });
  }
  function wheelStats(s) {
    W.stat[0].textContent = s.h.toFixed(1) + " cm";
    W.stat[1].textContent = s.w.toFixed(1) + " cm";
    W.stat[2].textContent = s.ml >= 1000 ? (s.ml / 1000).toFixed(2) + " l" : Math.round(s.ml) + " ml";
    W.stat[3].textContent = Math.round(s.g) + " g";
    W.stat[4].textContent = s.wall.toFixed(1) + " mm";
    W.stat[5].textContent = C.forms[K.classify(W.pot)] || "Pot";
    const k = clamp(W.stab, 0, 1);
    $("#stabBar").style.width = (k * 100).toFixed(0) + "%";
    const lab = $("#stabLabel"), box = lab.parentNode;
    lab.textContent = W.stab < 0.3 ? C.wheel.steady : W.stab < 0.8 ? C.wheel.shaky : C.wheel.danger;
    box.dataset.level = W.stab < 0.3 ? "ok" : W.stab < 0.8 ? "warn" : "bad";
    $("#waterBar").style.width = (W.water * 100).toFixed(0) + "%";
    $("#waterBar").parentNode.classList.toggle("is-low", W.water < 0.2);
  }
  function drawWheel(dt) {
    const cv = W.v.el;
    if (!onScreen(cv)) { Sound.hum(0, W.speed); return; }
    Sound.hum(0.5 + (W.drag ? 0.5 : 0), W.speed);
    if (W.msgT > 0) { W.msgT -= dt; if (W.msgT <= 0) { W.msgT = 0; wheelMsg("", 0); } }
    if (W.fall) {
      W.fall.t += dt;
      if (W.fall.t < 0.9) { K.mix(W.fall.from, SLUMP, ease(clamp(W.fall.t / 0.8, 0, 1)), W.pot); potChanged(); }
      if (W.fall.t > 2.2) { W.fall = null; setPot(K.form("cylinder")); W.water = 1; W.stab = 0; W.over = 0; }
    } else if (W.morph) {
      W.morph.k = Math.min(1, W.morph.k + dt / 0.7);
      K.mix(W.morph.from, W.morph.to, ease(W.morph.k), W.pot); potChanged();
      if (W.morph.k >= 1) { W.pot.clay = W.clay; W.pot.wall = undefined; W.morph = null; potChanged(); }
    } else {
      applyTool(dt);
      const st = stability();
      W.risk = st.risk;
      W.stab = lerp(W.stab, st.risk, Math.min(1, dt * 4));
      if (W.stab > 1 && W.speed > 0.02) W.over += dt; else W.over = Math.max(0, W.over - dt * 2);
      if (W.over > 0.7) {
        const from = K.copy(W.pot); from.wall = K.wallOf(W.pot); from.clay = 0;
        W.fall = { from, t: 0 }; W.drag = null;
        wheelMsg(C.wheel.collapsed, 4.5);
      }
    }
    W.statT -= dt;
    if (W.statT <= 0) { W.statT = 0.12; wheelStats(K.stats(W.pot)); }
    if (W.dirty) { W.pm.set(W.pot); W.dirty = false; }
    W.ang += dt * W.speed * 20;
    const v = W.v;
    if (!v.begin()) return;
    const ck = Math.min(1, dt * (W.drag ? 0.8 : 2.2));
    W.camH = lerp(W.camH, Math.max(1.25, W.pot.H + 0.35), ck);
    W.camR = lerp(W.camR || 1.2, Math.max(1.0, K.stats(W.pot).rmax + 0.45), ck);
    frameCam(v, W.camH, W.camR, { el: 0.2, padV: 0.4, lift: -0.2 });
    K.shadow(v, [0, -0.16, 0], 1.85, 0.32);
    K.drawWheel(v, { angle: W.ang, shadow: W.pot.r[0] });
    const wob = W.fall ? 0.1 * (1 - clamp(W.fall.t / 1.2, 0, 1)) + 0.02 : Math.max(0, W.stab - 0.25) * 0.085 * Math.max(0.6, W.pot.H);
    K.drawPot(v, W.pm, spin(W.ang), { wet: 0.3 + 0.7 * W.water, dry: (1 - W.water) * 0.4, bisque: 0, glaze: 0, hot: 0, ridge: 0.3 + 0.9 * W.speed, wob, seed: 1.3 });
    v.flush();
    // Finger marks where the pointer is.
    if (W.ptr && !W.fall && !W.morph) {
      const p = W.pot, y = clamp(W.ptr.y, 0, p.H), ctx = v.ctx;
      if (W.ptr.y > -0.3 && W.ptr.y < p.H + 0.45 && Math.abs(W.ptr.x) < 2.2) {
        const rr = W.tool === "pull" ? K.rAt(p, y) : clamp(Math.abs(W.ptr.x), 0.1, 1.6);
        const a = v.project([-rr, y, 0]), b = v.project([rr, y, 0]);
        ctx.save();
        ctx.strokeStyle = "rgba(31,26,22,0.35)"; ctx.setLineDash([3, 5]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
        [a, b].forEach((q) => {
          ctx.beginPath(); ctx.arc(q.x, q.y, W.drag ? 11 : 8, 0, Math.PI * 2);
          ctx.fillStyle = W.drag ? "rgba(194,95,58,0.85)" : "rgba(255,255,255,0.75)"; ctx.fill();
          ctx.strokeStyle = "rgba(31,26,22,0.55)"; ctx.lineWidth = 1.5; ctx.stroke();
        });
        ctx.font = "500 11px 'DM Mono', monospace"; ctx.fillStyle = "rgba(31,26,22,0.75)"; ctx.textAlign = "left";
        ctx.fillText((y * 10).toFixed(1) + " cm up", b.x + 16, b.y + 4);
        ctx.restore();
      }
    }
  }

  // ---------- glaze room ----------
  const G = { v: G3.view($("#glazeView")), pm: K.potMesh(72), ver: -1, ang: 0.7, vel: 0, drag: null, sel: { glaze: "celadon", rim: "", dip: 0.85, pattern: "plain", seed: 2.1 }, selV: 0 };
  function glazeChanged() {
    G.selV++;
    $$("#glazeSw button").forEach((b) => b.classList.toggle("is-on", b.dataset.id === G.sel.glaze));
    $$("#rimSw button").forEach((b) => b.classList.toggle("is-on", b.dataset.id === G.sel.rim));
    $$("#patternChips button").forEach((b) => b.classList.toggle("is-on", b.dataset.id === G.sel.pattern));
    const g = glazeById[G.sel.glaze];
    $("#glazeNote").textContent = g.name + ". " + g.note;
    $("#dipOut").textContent = Math.round(G.sel.dip * 100) + "%";
  }
  function buildGlaze() {
    const sw = $("#glazeSw"), rs = $("#rimSw"), pc = $("#patternChips");
    const dot = (g, onPick) => {
      const b = el("button", "sw"); b.type = "button"; b.dataset.id = g.id; b.title = g.name; b.setAttribute("aria-label", g.name);
      b.style.setProperty("--c", g.color); b.addEventListener("click", onPick);
      return b;
    };
    C.glazes.forEach((g) => sw.append(dot(g, () => { G.sel.glaze = g.id; glazeChanged(); })));
    const none = el("button", "sw sw-none", ""); none.type = "button"; none.dataset.id = ""; none.title = C.glaze.none; none.setAttribute("aria-label", C.glaze.none);
    none.addEventListener("click", () => { G.sel.rim = ""; glazeChanged(); });
    rs.append(none);
    C.glazes.forEach((g) => rs.append(dot(g, () => { G.sel.rim = g.id; glazeChanged(); })));
    C.glaze.patterns.forEach(([id, name]) => { const b = el("button", "chip", name); b.type = "button"; b.dataset.id = id; b.addEventListener("click", () => { G.sel.pattern = id; glazeChanged(); }); pc.append(b); });
    const dip = $("#dip");
    dip.addEventListener("input", () => { G.sel.dip = Number(dip.value) / 100; glazeChanged(); });
    const cv = G.v.el;
    cv.addEventListener("pointerdown", (e) => { G.drag = { x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } });
    cv.addEventListener("pointermove", (e) => { if (G.drag) { G.vel = (e.clientX - G.drag.x) * 0.012; G.ang += G.vel; G.drag.x = e.clientX; } });
    const up = () => { G.drag = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    glazeChanged();
  }
  // A pot on a small turntable, used by the glaze room and the kiln.
  function drawOnTable(v, pm, pot, ang, look, scale, o) {
    const s = K.stats(pot), sc = scale || 1;
    frameCam(v, Math.max(1.1, pot.H * 1.02), Math.max(0.75, s.rmax), Object.assign({ el: 0.24, padV: 0.5, lift: -0.16 }, o));
    const ts = clamp((Math.max(s.base * 1.5, s.rmax * 0.95) * sc) / 1.5, 0.4, 1.25);
    K.shadow(v, [0, -0.1 * ts, 0], 1.6 * ts, 0.45);
    K.drawWheel(v, { angle: ang, scale: ts, shadow: (s.base * sc) / ts, wet: 0 });
    K.drawPot(v, pm, M.trs([0, 0, 0], [0, ang, 0], sc), look);
  }
  function drawGlaze(dt) {
    const cv = G.v.el;
    if (!onScreen(cv)) return;
    if (G.ver !== S.potV) { G.pm.set(W.pot); G.ver = S.potV; }
    if (!G.drag) { G.ang += dt * 0.4 + G.vel; G.vel *= 0.94; }
    const v = G.v;
    if (!v.begin()) return;
    drawOnTable(v, G.pm, W.pot, G.ang, lookFor(G.sel, false), 1);
    v.flush();
  }

  // ---------- kiln ----------
  const CURVE = [[0, 24], [0.12, 200], [0.34, 620], [0.6, 1100], [0.78, C.kiln.peak], [0.86, C.kiln.peak], [1, 160]];
  function tempAt(p) {
    for (let i = 1; i < CURVE.length; i++) {
      if (p <= CURVE[i][0]) { const a = CURVE[i - 1], b = CURVE[i]; return lerp(a[1], b[1], (p - a[0]) / (b[0] - a[0])); }
    }
    return CURVE[CURVE.length - 1][1];
  }
  const Kn = { v: G3.view($("#kilnView")), pm: K.potMesh(72), ver: -1, selV: -1, state: "idle", t: 0, dur: reduced ? 2.5 : 9, p: 0, ang: 0.4, len: 0, onShelf: false };
  const chartXY = (p) => [34 + p * 350, 188 - (tempAt(p) / 1300) * 168];
  function buildKiln() {
    let d = "";
    for (let i = 0; i <= 100; i++) { const q = chartXY(i / 100); d += (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }
    $("#kilnGhost").setAttribute("d", d);
    const curve = $("#kilnCurve");
    curve.setAttribute("d", d);
    Kn.len = curve.getTotalLength ? curve.getTotalLength() : 600;
    curve.style.strokeDasharray = Kn.len; curve.style.strokeDashoffset = Kn.len;
    const grid = $("#kilnGridLines"), NS = "http://www.w3.org/2000/svg";
    [0, 400, 800, 1200].forEach((T) => {
      const y = 188 - (T / 1300) * 168;
      const l = document.createElementNS(NS, "line"); l.setAttribute("x1", 34); l.setAttribute("x2", 384); l.setAttribute("y1", y); l.setAttribute("y2", y); grid.append(l);
      const t = document.createElementNS(NS, "text"); t.setAttribute("x", 28); t.setAttribute("y", y + 3); t.setAttribute("text-anchor", "end"); t.textContent = T; grid.append(t);
    });
    [[0, "0 h"], [0.29, "3 h"], [0.58, "6 h"], [0.86, "9 h"], [0.985, "cool"]].forEach(([at, label]) => {
      const t = document.createElementNS(NS, "text"); t.setAttribute("x", 34 + at * 350); t.setAttribute("y", 204); t.setAttribute("text-anchor", "middle"); t.textContent = label; grid.append(t);
    });
    $("#fireBtn").addEventListener("click", fire);
    $("#toShelf").addEventListener("click", toShelf);
    kilnIdle();
  }
  function kilnIdle() {
    Kn.state = "idle"; Kn.t = 0; Kn.p = 0; Kn.onShelf = false;
    $("#fireBtn").textContent = C.kiln.fire; $("#fireBtn").disabled = false;
    $("#kilnResult").hidden = true;
    $("#kilnDoor").classList.remove("is-closed");
    $("#kilnBox").classList.remove("is-firing", "is-done");
    $("#kilnPhase").textContent = "";
    $("#kilnTemp").textContent = "24";
    $("#kilnGlow").style.opacity = 0;
    $("#kilnCurve").style.strokeDashoffset = Kn.len;
    const q = chartXY(0); $("#kilnDot").setAttribute("cx", q[0]); $("#kilnDot").setAttribute("cy", q[1]);
    const ts = $("#toShelf"); ts.disabled = false; ts.textContent = C.kiln.shelf;
  }
  function fire() {
    if (Kn.state === "firing") return;
    kilnIdle();
    Kn.state = "firing";
    $("#fireBtn").textContent = C.kiln.firing; $("#fireBtn").disabled = true;
    $("#kilnBox").classList.add("is-firing");
  }
  function kilnDone() {
    Kn.state = "done"; Kn.p = 1;
    $("#fireBtn").textContent = C.kiln.again; $("#fireBtn").disabled = false;
    $("#kilnBox").classList.remove("is-firing"); $("#kilnBox").classList.add("is-done");
    $("#kilnPhase").textContent = C.kiln.done;
    const s = K.stats(W.pot), k = 1 - C.shrink / 100, tb = $("#kilnTable");
    tb.innerHTML = "";
    const row = (a, b, c, head) => { const tr = el("tr"); [a, b, c].forEach((x, i) => tr.append(el(head || i === 0 ? "th" : "td", "", x))); tb.append(tr); };
    row("", C.kiln.before, C.kiln.after, true);
    row(C.wheel.stats[0], s.h.toFixed(1) + " cm", (s.h * k).toFixed(1) + " cm");
    row(C.wheel.stats[1], s.w.toFixed(1) + " cm", (s.w * k).toFixed(1) + " cm");
    row(C.wheel.stats[2], Math.round(s.ml) + " ml", Math.round(s.ml * k * k * k) + " ml");
    $("#kilnResult").hidden = false;
  }
  function drawKiln(dt) {
    const cv = Kn.v.el;
    if (Kn.ver !== S.potV || Kn.selV !== G.selV) {
      if (Kn.ver !== S.potV) { Kn.pm.set(W.pot); Kn.ver = S.potV; }
      if (Kn.state !== "idle" && Kn.selV !== -1) kilnIdle();
      Kn.selV = G.selV;
    }
    if (Kn.state === "firing") {
      Kn.t += dt; Kn.p = clamp(Kn.t / Kn.dur, 0, 1);
      const T = tempAt(Kn.p);
      $("#kilnTemp").textContent = String(Math.round(T));
      let phase = "";
      C.kiln.phases.forEach(([at, name]) => { if (Kn.p >= at) phase = name; });
      $("#kilnPhase").textContent = phase;
      $("#kilnDoor").classList.toggle("is-closed", Kn.p > 0.015 && Kn.p < 0.94);
      $("#kilnGlow").style.opacity = (clamp((T - 350) / 800, 0, 1) * 0.55).toFixed(3);
      $("#kilnCurve").style.strokeDashoffset = (Kn.len * (1 - Kn.p)).toFixed(1);
      const q = chartXY(Kn.p); $("#kilnDot").setAttribute("cx", q[0].toFixed(1)); $("#kilnDot").setAttribute("cy", q[1].toFixed(1));
      if (Kn.p >= 1) kilnDone();
    }
    if (!onScreen(cv)) return;
    Kn.ang += dt * 0.35;
    const v = Kn.v;
    if (!v.begin()) return;
    let look, scale = 1;
    if (Kn.state === "idle") look = lookFor(G.sel, false);
    else {
      const p = Kn.p, T = tempAt(p);
      look = mixLook(lookFor(G.sel, false), lookFor(G.sel, true), step(0.56, 0.72, p));
      look.hot = Kn.state === "done" ? 0 : clamp((T - 430) / 650, 0, 1);
      scale = lerp(1, 1 - C.shrink / 100, step(0.12, 0.78, p));
    }
    drawOnTable(v, Kn.pm, W.pot, Kn.ang, look, scale, { padV: 0.6 });
    v.flush();
  }

  // ---------- your shelf ----------
  const Sh = { cards: [], pool: [], mine: [] };
  const KEY = "mitti-shelf";
  function loadShelf() {
    try {
      const list = JSON.parse(window.localStorage.getItem(KEY) || "[]");
      return Array.isArray(list) ? list.filter((x) => x && Array.isArray(x.r) && x.r.length === N && x.H > 0).slice(0, 24) : [];
    } catch (_) { return []; }
  }
  function saveShelf() { try { window.localStorage.setItem(KEY, JSON.stringify(Sh.mine)); } catch (_) { /* the shelf still works for this visit */ } }
  function toShelf() {
    if (Kn.state !== "done" || Kn.onShelf) return;
    const k = 1 - C.shrink / 100, formName = C.forms[K.classify(W.pot)] || "pot";
    Sh.mine.unshift({
      name: "My " + formName.toLowerCase(), form: formName, r: Array.from(W.pot.r, (x) => Math.round(x * k * 1000) / 1000), H: Math.round(W.pot.H * k * 1000) / 1000,
      wall: Math.round(K.wallOf(W.pot) * k * 1000) / 1000, sel: Object.assign({}, G.sel), at: Date.now(),
    });
    Sh.mine = Sh.mine.slice(0, 24);
    saveShelf(); buildShelf();
    Kn.onShelf = true;
    const b = $("#toShelf"); b.disabled = true; b.textContent = "✓ " + C.shelf.yours;
    toast("“" + Sh.mine[0].name + "” is on your shelf.");
    // In demo mode the visitor does the scrolling, so the page does not jump to the shelf by itself.
    if (!(window.Demo && window.Demo.current)) $("#shelf").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }
  function buildShelf() {
    const grid = $("#shelfGrid");
    grid.innerHTML = "";
    Sh.cards = [];
    const items = Sh.mine.map((m, i) => ({
      mine: true, i, name: m.name, form: m.form, pot: { r: Float32Array.from(m.r), H: m.H, wall: m.wall, open: 1 }, sel: m.sel,
    })).concat(C.shelf.studioPots.map((p, i) => ({
      mine: false, name: p.name, form: C.forms[p.form], pot: K.form(p.form), sel: { glaze: p.glaze, rim: p.rim, dip: p.dip, pattern: p.pattern, seed: 1.1 + i * 0.83 },
    })));
    $("#shelfEmpty").hidden = Sh.mine.length > 0;
    items.forEach((it, n) => {
      const card = el("article", "pot-card" + (it.mine ? " is-mine" : ""));
      const cv = el("canvas"); cv.setAttribute("aria-label", it.name);
      const tag = el("span", "pot-tag", it.mine ? C.shelf.yours : C.shelf.studio);
      const s = K.stats(it.pot), g = glazeById[it.sel.glaze] || C.glazes[0];
      const stand = el("div", "pot-stand"); stand.append(cv);
      card.append(tag, stand);
      let nameNode;
      if (it.mine) {
        nameNode = el("input", "pot-name"); nameNode.type = "text"; nameNode.value = it.name; nameNode.maxLength = 28; nameNode.setAttribute("aria-label", C.shelf.name);
        nameNode.addEventListener("change", () => { Sh.mine[it.i].name = nameNode.value.trim() || "My pot"; it.name = Sh.mine[it.i].name; saveShelf(); });
      } else nameNode = el("p", "pot-name", it.name);
      card.append(nameNode, el("p", "pot-meta", it.form + " · " + s.h.toFixed(1) + " cm · " + g.name));
      const acts = el("div", "pot-acts");
      const save = el("button", "link", C.shelf.save); save.type = "button";
      acts.append(save);
      if (it.mine) {
        const rm = el("button", "link link-quiet", C.shelf.remove); rm.type = "button";
        rm.addEventListener("click", () => { Sh.mine.splice(it.i, 1); saveShelf(); buildShelf(); });
        acts.append(rm);
      }
      card.append(acts);
      grid.append(card);
      if (!Sh.pool[n]) Sh.pool[n] = { pm: K.potMesh(48), v: null };
      const c = { it, cv, v: G3.view(cv, { maxPixels: 5e5 }), pm: Sh.pool[n].pm.set(it.pot), look: lookFor(it.sel, true), ang: n * 0.9, vel: 0, s };
      save.addEventListener("click", () => savePicture(c));
      card.addEventListener("pointermove", (e) => { c.vel += (e.movementX || 0) * 0.0012; });
      Sh.cards.push(c);
    });
  }
  function drawCard(c, dt) {
    if (!onScreen(c.cv, 10)) return;
    c.ang += dt * 0.45 + c.vel; c.vel *= 0.93;
    const v = c.v;
    if (!v.begin()) return;
    frameCam(v, Math.max(c.it.pot.H, 0.9), Math.max(0.7, c.s.rmax), { el: 0.26, padV: 0.28, padH: 0.22, lift: -0.04 });
    K.shadow(v, [0, 0, 0], c.s.base * 1.6, 0.42, 0.3);
    K.drawPot(v, c.pm, spin(c.ang), c.look);
    v.flush();
  }
  // A picture of one pot with its name, as a canvas.
  function makePicture(c) {
    const out = document.createElement("canvas");
    out.width = 1000; out.height = 1200;
    const x = out.getContext("2d");
    x.fillStyle = "#f4ecdf"; x.fillRect(0, 0, 1000, 1200);
    const g = x.createRadialGradient(500, 520, 60, 500, 520, 700);
    g.addColorStop(0, "rgba(255,255,255,0.9)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 1000, 1200);
    const k = Math.min(820 / c.cv.width, 820 / c.cv.height);
    try { x.drawImage(c.cv, 500 - (c.cv.width * k) / 2, 500 - (c.cv.height * k) / 2, c.cv.width * k, c.cv.height * k); } catch (_) { /* nothing to draw */ }
    x.fillStyle = "#1f1a16"; x.textAlign = "center";
    x.font = "400 64px Fraunces, Georgia, serif"; x.fillText(c.it.name, 500, 1010);
    x.font = "500 22px 'DM Mono', monospace"; x.fillStyle = "#8a3d22";
    x.fillText((c.it.form + " · " + c.s.h.toFixed(1) + " cm · thrown at mitti").toUpperCase(), 500, 1062);
    return out;
  }
  function savePicture(c) {
    const out = makePicture(c), a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = (c.it.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mitti-pot") + ".png";
    document.body.append(a); a.click(); a.remove();
  }

  // ---------- classes ----------
  const B = { cls: 0, slot: null, people: 1, days: [] };
  function seatsFor(ci, d, s, date) {
    if (date.getDay() === 1) return -1;                                    // Monday: closed for firing
    if (C.classes.list[ci].id === "date" && date.getDay() !== 5 && date.getDay() !== 6) return -2;
    return ((ci + 2) * 31 + (d + 1) * 17 + (s + 1) * 7 + d * s * 3) % 7;
  }
  function buildClasses() {
    const cards = $("#classCards");
    C.classes.list.forEach((c, i) => {
      const b = el("button", "class-card"); b.type = "button";
      b.append(el("span", "class-tag", c.tag), el("h3", "", c.name), el("p", "class-len", c.length), el("p", "class-text", c.text));
      const pr = el("p", "class-price"); pr.append(el("b", "", money(c.price)), el("span", "", c.unit)); b.append(pr);
      b.addEventListener("click", () => { B.cls = i; B.slot = null; drawBooking(); });
      cards.append(b);
    });
    const today = new Date();
    for (let d = 0; d < 7; d++) { const x = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d + 1); B.days.push(x); }
    $("#lessBtn").addEventListener("click", () => { B.people = Math.max(1, B.people - 1); drawBooking(); });
    $("#moreBtn").addEventListener("click", () => { B.people = Math.min(6, B.people + 1); drawBooking(); });
    $("#bookBtn").addEventListener("click", () => {
      const m = $("#bookMsg");
      m.textContent = B.slot ? C.classes.booked : C.classes.pick;
      m.classList.toggle("is-good", !!B.slot);
    });
    drawBooking();
  }
  function drawBooking() {
    const c = C.classes.list[B.cls], cal = $("#cal");
    $$("#classCards .class-card").forEach((b, i) => { b.classList.toggle("is-on", i === B.cls); b.setAttribute("aria-pressed", String(i === B.cls)); });
    cal.innerHTML = "";
    cal.append(el("span", "cal-corner", ""));
    B.days.forEach((d) => { const h = el("span", "cal-day"); h.append(el("b", "", d.toLocaleDateString("en-GB", { weekday: "short" })), el("small", "", String(d.getDate()))); cal.append(h); });
    C.classes.slots.forEach((time, s) => {
      cal.append(el("span", "cal-time", time));
      B.days.forEach((d, di) => {
        const seats = seatsFor(B.cls, di, s, d), b = el("button", "cal-slot"); b.type = "button";
        if (seats <= 0) { b.disabled = true; b.textContent = seats === -1 ? C.classes.closed : seats === -2 ? "–" : C.classes.full; b.classList.add(seats === 0 ? "is-full" : "is-closed"); }
        else {
          b.append(el("b", "", String(seats)), el("small", "", C.classes.left));
          if (seats < B.people) { b.disabled = true; b.classList.add("is-full"); }
          const on = B.slot && B.slot.d === di && B.slot.s === s;
          b.classList.toggle("is-on", !!on); b.setAttribute("aria-pressed", String(!!on));
          b.addEventListener("click", () => { B.slot = { d: di, s }; drawBooking(); });
        }
        cal.append(b);
      });
    });
    if (B.slot && seatsFor(B.cls, B.slot.d, B.slot.s, B.days[B.slot.d]) < B.people) B.slot = null;
    $("#bookClass").textContent = c.name + " · " + c.length;
    $("#bookSlot").textContent = B.slot ? B.days[B.slot.d].toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + ", " + C.classes.slots[B.slot.s] : C.classes.pick;
    $("#peopleN").textContent = String(B.people) + (c.unit === "per pair" ? (B.people > 1 ? " pairs" : " pair") : "");
    $("#bookTotal").textContent = money(c.price * B.people);
    $("#bookMsg").textContent = ""; $("#bookMsg").classList.remove("is-good");
  }

  // ---------- studio shop ----------
  const Shop = { cards: [] };
  function buildShop() {
    const grid = $("#shopGrid");
    C.shop.items.forEach((it, n) => {
      const card = el("article", "shop-card"), cv = el("canvas");
      cv.setAttribute("aria-label", it.name);
      const pot = K.form(it.form), s = K.stats(pot);
      const c = { it: { pot, name: it.name, form: C.forms[it.form] }, cv, v: G3.view(cv, { maxPixels: 6e5 }), pm: K.potMesh(48).set(pot), look: null, ang: n * 0.7, vel: 0, s, g: 0 };
      const setGlaze = (gi) => {
        c.g = gi;
        c.look = lookFor({ glaze: it.glazes[gi], rim: "", dip: n % 3 === 0 ? 0.82 : 1, pattern: n % 4 === 1 ? "speckle" : "plain", seed: 1.2 + n * 0.61 }, true);
        $$(".sw", card).forEach((b, i) => b.classList.toggle("is-on", i === gi));
        card.style.setProperty("--tint", glazeById[it.glazes[gi]].color);
      };
      const dots = el("div", "swatches small");
      it.glazes.forEach((id, gi) => {
        const g = glazeById[id], b = el("button", "sw"); b.type = "button"; b.title = g.name; b.setAttribute("aria-label", g.name);
        b.style.setProperty("--c", g.color); b.addEventListener("click", () => setGlaze(gi)); dots.append(b);
      });
      const info = el("div", "shop-info");
      info.append(el("h3", "", it.name), el("p", "shop-size", it.size));
      const foot = el("div", "shop-foot"), add = el("button", "btn btn-solid btn-small", C.shop.add);
      add.type = "button";
      add.addEventListener("click", () => bumpBasket(it.name + " " + C.shop.added));
      foot.append(el("b", "shop-price", money(it.price)), add);
      card.append(cv, dots, info, foot);
      card.addEventListener("pointermove", (e) => { c.vel += (e.movementX || 0) * 0.0014; });
      grid.append(card);
      setGlaze(0);
      Shop.cards.push(c);
    });
  }

  // ---------- studio pictures ----------
  const ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 9h18l-1.500 6c4.500 3 6.500 7.500 6.500 12.500C38 35 32 39 24 39s-14-4-14-11.500C10 22.500 12 18 16.500 15z" fill="none" stroke="currentColor" stroke-width="1.600"/><path d="M14 28c6 2.500 14 2.500 20 0" fill="none" stroke="currentColor" stroke-width="1.200"/></svg>';
  function slotNode(id, label, ratio) {
    const f = el("figure", "slot"); f.dataset.id = id; f.style.setProperty("--ratio", ratio);
    const ph = el("div", "slot-ph"); ph.innerHTML = ICON; ph.append(el("span", "", label));
    f.append(ph);
    return f;
  }
  function buildStudio() {
    const mo = $("#mosaic"), te = $("#teachers");
    C.studio.slots.forEach((s) => { const f = slotNode(s.id, s.label, s.ratio); f.append(el("figcaption", "", s.label)); mo.append(f); });
    C.studio.teachers.forEach((t) => {
      const card = el("article", "teacher"), f = slotNode(t.id, t.name, "4 / 5");
      card.append(f, el("h3", "", t.name), el("p", "teacher-role", t.role), el("p", "teacher-note", t.note));
      te.append(card);
    });
    const strip = $("#reviews"), run = el("div", "strip-run");
    for (let k = 0; k < 2; k++) C.studio.reviews.forEach((w) => run.append(el("span", "", w), el("i", "", "✦")));
    strip.append(run);
    fetch("assets/manifest.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((list) => {
      if (!list) return;
      $$(".slot").forEach((f) => {
        const file = list[f.dataset.id];
        if (!file) return;
        const img = new Image();
        img.alt = f.querySelector(".slot-ph span").textContent; img.loading = "lazy";
        img.onload = () => { f.prepend(img); f.classList.add("has-img"); };
        img.src = "assets/" + file;
      });
      if (list.film) {
        const f = $('.slot[data-id="hands"]'), vid = document.createElement("video");
        vid.muted = true; vid.loop = true; vid.playsInline = true; vid.autoplay = !reduced; vid.preload = "metadata";
        vid.addEventListener("loadeddata", () => { f.prepend(vid); f.classList.add("has-img", "has-film"); if (!reduced) vid.play().catch(() => {}); });
        vid.src = "assets/" + list.film;
      }
    }).catch(() => {});
  }

  // ---------- calculator, questions, visit ----------
  function buildMore() {
    const out = $("#calcOut"), cells = [];
    C.calc.out.forEach((label) => { const d = el("div"), dd = el("dd", "", ""); d.append(el("dt", "", label), dd); out.append(d); cells.push(dd); });
    const calc = () => {
      const k = 1 - C.shrink / 100, h = clamp(Number($("#calcH").value) || 0, 0, 80), w = clamp(Number($("#calcW").value) || 0, 0, 80);
      const wh = h / k, ww = w / k;
      cells[0].textContent = wh.toFixed(1) + " cm"; cells[1].textContent = ww.toFixed(1) + " cm";
      cells[2].textContent = (wh - h).toFixed(1) + " cm of height";
      const sc = 160 / Math.max(wh, ww, 1), set = (node, a, b) => { node.setAttribute("x", 100 - (a * sc) / 2); node.setAttribute("y", 186 - b * sc); node.setAttribute("width", a * sc); node.setAttribute("height", b * sc); };
      set($("#calcWet"), ww, wh); set($("#calcFired"), w, h);
    };
    $("#calcH").addEventListener("input", calc); $("#calcW").addEventListener("input", calc); calc();

    const list = $("#faqList");
    C.faq.items.forEach(([q, a], i) => { const d = el("details", "qa"); if (i === 0) d.open = true; d.append(el("summary", "", q), el("p", "", a)); list.append(d); });

    const hours = $("#hours");
    C.visit.hours.forEach(([a, b]) => { const tr = el("tr"); tr.append(el("th", "", a), el("td", "", b)); hours.append(tr); });
    $("#visitForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const ok = $("#vName").value.trim().length > 1 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($("#vEmail").value.trim());
      const m = $("#visitMsg");
      m.textContent = ok ? C.visit.good : C.visit.bad; m.classList.toggle("is-good", ok);
      if (ok) e.target.reset();
    });
  }

  // ---------- every frame ----------
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now; S.t += dt;
    try {
      chrome();
      if (S.intro) S.intro(dt);
      drawHero(dt); drawStory(dt); drawWheel(dt); drawGlaze(dt); drawKiln(dt);
      for (let i = 0; i < Sh.cards.length; i++) drawCard(Sh.cards[i], dt);
      for (let i = 0; i < Shop.cards.length; i++) drawCard(Shop.cards[i], dt);
    } catch (err) {
      if (!S.err && window.console) console.error(err);
      S.err = String(err && err.stack || err);
    }
    window.requestAnimationFrame(frame);
  }

  function boot() {
    fillWords();
    if (!G3.ok) document.documentElement.classList.add("no-3d");
    buildChrome(); buildHero(); buildStory(); buildWheel(); buildGlaze(); buildKiln();
    Sh.mine = loadShelf(); buildShelf();
    buildClasses(); buildShop(); buildStudio(); buildMore();
    runIntro();
    window.requestAnimationFrame(frame);
  }

  window.__mitti = {
    S, K, W, G, Kn, Sh, Shop, B, hero, story, Sound,
    heroPick, storyGo, preset, setTool, setClay, wheelDown, wheelMove, wheelUp, wheelUndo, wheelReset, stability,
    glazeChanged, fire, toShelf, makePicture, drawBooking, tempAt,
  };
  boot();
})();
