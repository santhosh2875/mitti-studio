/* Mitti: what demo mode shows in each part of the page. The engine is demo.js.
 *
 * Every script uses the real buttons, sliders and canvases, the way a visitor would.
 * Each one can be stopped at any moment and started again from the top without leaving a mess.
 */
(() => {
  "use strict";
  if (!window.Demo || !window.__mitti) return;
  const Z = window.__mitti;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  // Is this thing on screen, roughly in the middle part of the window?
  const seen = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > innerHeight * 0.12 && r.top < innerHeight * 0.88; };
  const turns = {};
  const next = (key, n) => (turns[key] = ((turns[key] == null ? -1 : turns[key]) + 1) % n);

  // ---------- hero ----------
  Demo.add("hero", "Hero: tap a form name and the pot on the wheel changes shape", async (d) => {
    while (!Z.S.ready) await d.wait(200);
    for (const b of $$("#heroForms button")) {
      await d.click(b, 200);
      d.say("Hero: " + b.textContent + ". Its height, width and volume update live");
      await d.wait(1700);
    }
  });

  // ---------- from mud to mug ----------
  Demo.add("story", "From mud to mug: keep scrolling. The same clay goes through eight stages, from wet lump to fired mug");

  // ---------- the wheel ----------
  // Where a point on the clay (in pot units: 1 = 10 cm) is on the canvas, as a share of its width and height.
  const onClay = (x, y) => { const v = Z.W.v, p = v.project([x, y, 0]); return [p.x / (v.w || 1), p.y / (v.h || 1)]; };
  const wallAt = (y) => Z.K.rAt(Z.W.pot, y);
  async function clayDrag(d, a, b, ms) { if (Z.W.v.w) await d.drag($("#wheelView"), onClay(a[0], a[1]), onClay(b[0], b[1]), ms); }
  Demo.add("wheel", "The wheel: drag on the clay to shape it. Pull raises the wall, Smooth evens it out", async (d) => {
    const W = Z.W, tool = (id) => $(`#wheelTools [data-tool="${id}"]`);
    // If a move leaves the pot close to folding, take it back, the way a potter would.
    const check = async () => {
      await d.wait(380);
      if (W.risk > 0.6 || W.stab > 0.6) { d.say("The wheel: too thin or too wide makes it wobble. Undo takes the last move back"); await d.click($("#undoBtn"), 600); }
    };
    while (W.fall) await d.wait(300);
    d.say("The wheel: New lump starts again with fresh, wet clay");
    await d.click($("#resetBtn"), 500);
    d.say("The wheel: start from a ready shape, here a cup");
    await d.click($('#presetChips [data-form="cup"]'), 400);
    while (W.morph) await d.wait(100);
    await d.wait(500);

    d.say("The wheel: Pull. Drag upwards and the wall rises");
    await d.click(tool("pull"), 250);
    await clayDrag(d, [0.3, 0.5], [0.3, 0.95], 1500);
    await check();

    d.say("The wheel: Shape. Drag outwards and the belly swells");
    await d.click(tool("shape"), 250);
    let H = W.pot.H, r = wallAt(H * 0.36);
    await clayDrag(d, [r + 0.04, H * 0.36], [Math.min(0.78, r + 0.26), H * 0.36], 1400);
    await check();

    d.say("The wheel: drag inwards to pinch in a neck");
    H = W.pot.H; r = wallAt(H * 0.8);
    await clayDrag(d, [r + 0.04, H * 0.8], [Math.max(0.26, r - 0.15), H * 0.8], 1400);
    await check();

    d.say("The wheel: Smooth rubs out the bumps");
    await d.click(tool("smooth"), 250);
    H = W.pot.H;
    await clayDrag(d, [wallAt(H * 0.2) + 0.08, H * 0.2], [wallAt(H * 0.92) + 0.08, H * 0.92], 1500);
    await d.click(tool("shape"), 250);

    d.say("The wheel: the clay dries as you work. Add water keeps it soft");
    await d.click($("#waterBtn"), 600);
    d.say("The wheel: a faster wheel shapes quicker but forgives less");
    await d.slide($("#speed"), 80, 900);
    await d.wait(500);
    await d.slide($("#speed"), 60, 900);
    d.say("The wheel: height, width, volume and clay weight are worked out live");
    await d.move($("#wheelStats"));
    await d.wait(1800);
  }, { stop: () => { Z.wheelUp(); Z.W.ptr = null; }, pause: 2600 });

  // ---------- glaze room ----------
  const LOOKS = [
    { glaze: "cobalt", rim: "shino", dip: 72, pattern: "drips" },
    { glaze: "celadon", rim: "tenmoku", dip: 90, pattern: "drips" },
    { glaze: "turmeric", rim: "tenmoku", dip: 64, pattern: "bands" },
    { glaze: "oxblood", rim: "", dip: 100, pattern: "speckle" },
  ];
  Demo.add("glaze", "Glaze room: pick a glaze, a rim colour, how deep to dip and a pattern. Drag to turn the pot", async (d) => {
    // Nobody glazes the untouched starting lump: give the demo a proper pot to work on.
    if (Z.K.classify(Z.W.pot) === "cylinder" && Z.W.pot.H < 0.7 && !Z.W.fall && !Z.W.morph) { Z.preset("vase"); await d.wait(1000); }
    const look = LOOKS[next("glaze", LOOKS.length)], sw = (box, id) => $(`${box} button[data-id="${id}"]`);
    d.say("Glaze room: every dot is a glaze. The pot changes as you tap");
    for (const id of ["honey", "seafoam", look.glaze]) await d.click(sw("#glazeSw", id), 650);
    d.say("Glaze room: a second colour for the rim");
    if (look.rim) await d.click(sw("#rimSw", look.rim === "shino" ? "tenmoku" : "shino"), 600);
    await d.click(sw("#rimSw", look.rim), 600);
    d.say("Glaze room: how deep to dip it. Bare clay shows below the line");
    await d.slide($("#dip"), 38, 1000);
    await d.wait(350);
    await d.slide($("#dip"), look.dip, 1000);
    d.say("Glaze room: four finishes: plain, speckle, bands, drips");
    const order = ["plain", "speckle", "bands", "drips"].filter((p) => p !== look.pattern).concat(look.pattern);
    for (const p of order) await d.click(sw("#patternChips", p), 750);
    d.say("Glaze room: drag the pot to turn it");
    await d.drag($("#glazeView"), [0.3, 0.5], [0.72, 0.5], 1100);
    await d.wait(900);
  }, { stop: () => { Z.G.drag = null; }, pause: 2200 });

  // ---------- kiln ----------
  // The demo keeps at most one pot of its own on the shelf: the old one is taken off before a new one goes on.
  const MINE = "mitti-demo-pots";
  let minePots = [];
  try { const v = JSON.parse(localStorage.getItem(MINE) || "[]"); if (Array.isArray(v)) minePots = v; } catch (_) { /* no storage */ }
  const remember = (list) => { minePots = list; try { localStorage.setItem(MINE, JSON.stringify(list)); } catch (_) { /* no storage */ } };
  function takeOldPotsOff() {
    minePots.forEach((at) => {
      const i = Z.Sh.mine.findIndex((m) => m.at === at), card = i < 0 ? null : $$("#shelfGrid .pot-card.is-mine")[i];
      const rm = card && $(".link-quiet", card);
      if (rm) rm.click();
    });
    remember([]);
  }
  Demo.add("kiln", "Kiln: press Fire. It climbs to 1240 °C, the pot glows, and it comes out 12% smaller", async (d) => {
    const Kn = Z.Kn;
    if (Kn.state !== "firing") { d.say("Kiln: press Fire"); await d.click($("#fireBtn"), 300); d.hide(); }
    while (Kn.state === "firing") {
      d.say("Kiln: " + $("#kilnTemp").textContent + " °C · " + ($("#kilnPhase").textContent || "Door closing"));
      await d.wait(250);
    }
    if (Kn.state !== "done") return;
    d.say("Kiln: done. The table shows the wet size beside the fired size");
    await d.move($("#kilnTable"));
    await d.wait(2400);
    if (!Kn.onShelf) {
      takeOldPotsOff();
      d.say("Kiln: Put it on the shelf keeps the pot in this browser");
      await d.click($("#toShelf"), 200);
      if (Z.Sh.mine[0]) remember([Z.Sh.mine[0].at]);
    }
    await d.wait(4200);
  }, { pause: 2500 });

  // ---------- your shelf ----------
  const NAMES = ["Tuesday pot", "First try", "For Amma", "Chai o'clock"];
  let naming = null;
  Demo.add("shelf", "Your shelf: every pot you fire is kept here. Name it, save a picture of it, or remove it", async (d) => {
    const input = $("#shelfGrid .pot-card.is-mine .pot-name");
    if (input && seen(input)) {
      d.say("Your shelf: tap the name and type your own");
      naming = { input, text: NAMES[next("name", NAMES.length)] };
      await d.type(input, naming.text, 75);
      naming = null;
      await d.wait(900);
    }
    d.say("Your shelf: move over a pot and it turns");
    for (const card of $$("#shelfGrid .pot-card").filter(seen).slice(0, 4)) await d.hover(card, [0.15, 0.4], [0.85, 0.4], 750);
    const save = $$("#shelfGrid .pot-acts .link").find(seen);
    if (save) { d.say("Your shelf: Save picture gives you a picture of the pot with its name"); await d.move(save); await d.wait(1600); }
  }, {
    // Stopped half way through a name: finish it, so no half-typed name is left behind.
    stop: () => { if (naming) { naming.input.value = naming.text; naming.input.dispatchEvent(new Event("change", { bubbles: true })); naming = null; } },
  });

  // ---------- classes ----------
  const CLASS_ORDER = [1, 0, 2, 3];
  Demo.add("classes", "Classes: pick a class, a slot with seats left and how many people. The total adds up", async (d) => {
    while (Z.B.people > 1) $("#lessBtn").click();
    const cards = $$("#classCards .class-card"), ci = CLASS_ORDER[next("class", CLASS_ORDER.length)];
    d.say("Classes: pick a class. The calendar shows its free slots");
    await d.click(cards[ci], 700);
    const roomy = () => $$("#cal .cal-slot:not(:disabled)").filter((b) => Number(($("b", b) || {}).textContent) >= 2);
    let free = roomy();
    if (!free.length) return;
    d.say("Classes: pick a slot. The number is how many seats are left");
    await d.click(free[Math.min(free.length - 1, 1 + ci)], 700);
    d.say("Classes: how many are coming? The total updates");
    await d.click($("#moreBtn"), 800);
    if (!Z.B.slot) { free = roomy(); if (free.length) await d.click(free[0], 600); }
    d.say("Classes: Book. This is a demo, so nothing is booked or charged");
    await d.click($("#bookBtn"), 2400);
  }, { pause: 1500 });

  // ---------- shop ----------
  Demo.add("shop", "Shop: move over a pot to spin it, tap a dot to change its glaze, add it to the basket", async (d) => {
    const all = $$("#shopGrid .shop-card"), inView = all.filter(seen), cards = (inView.length ? inView : all).slice(0, 3);
    for (let k = 0; k < cards.length; k++) {
      const card = cards[k];
      d.say("Shop: move over a pot and it spins");
      await d.hover(card, [0.2, 0.3], [0.8, 0.3], 800);
      const dots = $$(".sw", card);
      if (dots.length > 1) {
        d.say("Shop: tap a dot to see it in another glaze");
        await d.click(dots[(dots.findIndex((b) => b.classList.contains("is-on")) + 1) % dots.length], 800);
      }
      // The demo never puts more than two things in the basket, however long it runs.
      if (k < 2 && Z.S.basket < 2) { d.say("Shop: Add puts it in the basket. The count is at the top"); await d.click($(".shop-foot .btn", card), 1000); }
    }
  });

  // ---------- studio ----------
  Demo.add("studio", "The studio: pictures of the room, the kiln and the teachers, and a moving strip of reviews");

  // ---------- calculator and questions ----------
  const SIZES = [["20", "12"], ["9", "8"], ["30", "18"]];
  Demo.add("more", "Clay calculator and questions: type the fired size you want and get the wet size to throw", async (d) => {
    let did = false;
    if (seen($("#calcH"))) {
      did = true;
      const size = SIZES[next("calc", SIZES.length)];
      d.say("Calculator: type the height you want after firing");
      await d.type($("#calcH"), size[0], 170);
      await d.wait(500);
      d.say("Calculator: and the width. It gives the bigger, wet size to throw");
      await d.type($("#calcW"), size[1], 170);
      await d.move($("#calcOut"));
      await d.wait(1900);
    }
    if (seen($("#faqList"))) {
      did = true;
      d.say("Questions: tap one to open its answer");
      const qs = $$("#faqList details");
      for (const q of qs) {
        if (!seen(q)) continue;
        qs.forEach((o) => { if (o !== q && o.open) $("summary", o).click(); });
        if (q.open) await d.move($("summary", q)); else await d.click($("summary", q), 0);
        await d.wait(1500);
      }
      qs.forEach((o, i) => { if (o.open !== (i === 0)) $("summary", o).click(); });
    }
    if (!did) await d.wait(600);
  }, { pause: 1200 });

  // ---------- visit ----------
  let writing = false;
  Demo.add("visit", "Visit: opening hours, and a form to send the studio a note", async (d) => {
    writing = true;
    d.say("Visit: type your name, your email and a note");
    await d.type($("#vName"), "Asha Mehra", 65);
    await d.type($("#vEmail"), "asha@example.com", 45);
    await d.type($("#vNote"), "Two of us on Saturday morning. First time on a wheel.", 28);
    d.say("Visit: Send. This is a demo, so nothing is sent anywhere");
    await d.click($('#visitForm button[type="submit"]'), 0);
    writing = false;
    await d.wait(2800);
  }, { stop: () => { if (writing) { $("#visitForm").reset(); writing = false; } }, pause: 1500 });
})();
