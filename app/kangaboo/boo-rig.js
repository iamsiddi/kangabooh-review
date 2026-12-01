/* boo-rig.js · Living Boo, v3 (v2 behaviour; v3 artwork and compositing)
 *
 * WHY v3: the v2 layers were keyed straight from the render (white edge pixels kept their white, the mask was widened
 * and blurred, layers were stored at 640 px and drawn at 1024) and the rim was an angular polygon that did not match the
 * sheet's lip. v3 layers come from assets/kangaboo/boo-rig/_tools/extract_boo.py: closed-form alpha matting against the
 * white backdrop, edge decontamination, segmentation against the pouch flaps, reconstructed fur behind the paws and
 * under the rim, lossless 1024 px masters, one WebP pass. The rim is ONE smooth curve fitted to the render's real
 * occlusion edge; the head clip, the paw clips, the velvet lip and the host's sheet edge all use it, so Boo sits IN the
 * pouch: paws rest on the real velvet with their real contact shadows, and a ducking paw goes behind the velvet edge.
 *
 * WHY v2 (root causes of v1, found by comparing it with the original render):
 *  - v1 built Boo from three separate renders (pouch 26, head 32, paws 33) whose lighting and scale differ, and slid
 *    the paws up on their own: they read as pasted. v2 takes head, ears and paws from ONE original render (29, the
 *    approved "Boo holding the rim"); the delivered paws image (33) is registered to that frame and gives the exact
 *    paw shape; the contact shading under the fingers is measured from the original, not drawn.
 *  - v1 drew eyelids in CSS. v2 draws no facial overlays: sleep = Boo settles deep in the pouch (eyes hidden).
 *  - v1 reacted to horizontal position only and used loose setTimeouts. v2 hit-tests real anatomical regions in X and
 *    Y, follows the finger while stroking, and runs every scheduled step through one generation token, so a newer
 *    state always cancels older timers.
 *
 * Layers (back to front): [rear pouch wall] · head (ears separate, hinged at the roots) · [front pouch wall] · paws +
 * measured contact shading. Everything below the rim line is clipped, so no part of Boo ever shows under the rim.
 *
 *   const boo = BooRig.mount(host, { kind: "sheet" | "pouch", size: 200, level: "A"|"B"|"C", theme: "day"|"dark"|"night", haptics: false });
 *   boo.enter(); boo.leave(); boo.setBaby("awake"|"sleeping"|"feeding"|"unknown"); boo.setTheme(); boo.setLevel(); boo.quiet(true)
 *   boo.touch(clientX, clientY)   // for hosts that own the pointer (the dock button)
 *
 * Priority: clinical quiet > reduced motion > parent's functional intent > baby asleep > other baby activity >
 * day/dark/night > playful touch > idle. A lower one never overrides a higher one.
 */
(function () {
  const BASE = (document.currentScript && document.currentScript.src.replace(/boo-rig\.js.*$/, "")) || "kangaboo/";
  const ART = n => (window.BOO_ART && window.BOO_ART[n]) || `${BASE}boo-rig/${n}.webp?v=r9`;
  // the rim: one smooth curve (6th-order fit of the render's occlusion edge, normalised x), world px
  const RIMC = [177.924877, 24.407388, -287.371851, -45.121417, -9.760582, -0.125503, 499.24938], RN = [525, 295];
  const rimY = x => { const t = (Math.max(230, Math.min(820, x)) - RN[0]) / RN[1]; return RIMC.reduce((a, c) => a * t + c, 0); };
  const rimPts = (() => { const p = []; for (let x = 0; x <= 1024; x += 6) p.push([x, rimY(x)]); return p; })();
  const pathCache = new Map();
  const clipRim = dy => { const key = Math.round(dy * 2) / 2; if (pathCache.has(key)) return pathCache.get(key);   // everything above rim + dy
    const d = `path('M0 0 L1024 0 ${rimPts.slice().reverse().map(([x, y]) => `L${x} ${(y + key).toFixed(1)}`).join(" ")} Z')`; pathCache.set(key, d); return d; };   // single quotes: it is used inside a style="" attribute
  // geometry in the original 1024 px frame
  const REG = {
    earL: [[298,150],[408,150],[448,240],[458,318],[432,345],[395,370],[350,366],[300,300]],
    earR: [[566,205],[740,205],[745,300],[700,342],[655,372],[612,364],[584,322]],
    forehead: [[430,250],[600,250],[640,330],[600,395],[430,395],[395,330]],
    eyeL: [[425,395],[480,395],[480,455],[425,455]], eyeR: [[553,400],[608,400],[608,455],[553,455]],
    nose: [[478,458],[548,458],[552,505],[476,505]],
    cheekL: [[360,415],[428,415],[432,470],[360,480]], cheekR: [[600,415],[668,415],[668,480],[600,470]],
    pawL: [[392,462],[466,462],[466,522],[392,522]], pawR: [[548,462],[632,462],[632,522],[548,522]],
  };
  const PIV = { L: [418, 345], R: [622, 350] };
  // Expressions: eye regions from Gemini precision edits of render 29 (R-02 gaze, R-04 half lids, R-01 blink),
  // composited locally (build_expressions.py). Only states whose asset passed the acceptance check are listed.
  // lid: 0 open (render 29 itself) · 1 half · 2 closed. gaze: 0 centre (29) · 1 to the viewer's right (R-02; never mirrored).
  // Eyes are never blended: each frame shows exactly one state (see paint), so there is no ghosting at any moment.
  const EYES = window.BOO_EYES || ["gaze", "half", "closed"];
  const CROP = { sheet: [270, 130, 770, 600], pouch: [190, 140, 834, 870] };
  // head offsets from the original pose (0 = exactly as rendered). Never above 0: there is no art below the rim.
  const POSE = {
    hidden:   { y: 360, x: 0, tilt: 0, earL: 0,  earR: 0,  pawL: 0, pawR: 0 },
    resting:  { y: 232, x: 0, tilt: 0, earL: 2,  earR: -2, pawL: 0, pawR: 0 },   // ear tips only
    secret:   { y: 40,  x: 0, tilt: 0, earL: 0,  earR: 0,  pawL: 0, pawR: 0 },   // ears and eyes; deep enough that the face behind the paws stays under the rim
    curious:  { y: 0,   x: 0, tilt: 0, earL: -2, earR: 2,  pawL: 1, pawR: 1 },   // the original render
    comfy:    { y: 6,   x: 0, tilt: 1, earL: 4,  earR: -4, pawL: 1, pawR: 1 },   // relaxed ears, a little lower
    shy:      { y: 330, x: 0, tilt: 0, earL: 4,  earR: -4, pawL: 0, pawR: 0 },
    sleeping: { y: 244, x: 0, tilt: 1, earL: 5,  earR: -4, pawL: 0, pawR: 0 },   // curled down, only relaxed ear tips
  };
  const FEEL = { lid: [900, 60], gaze: [700, 50], y: [150, 21], x: [120, 17], tilt: [130, 15], earL: [300, 12], earR: [280, 12], pawL: [200, 20], pawR: [190, 19], squash: [420, 18] };
  const SLOW = { lid: [240, 31], gaze: [240, 31], y: [40, 13], earL: [60, 14], earR: [60, 14], pawL: [80, 16], pawR: [80, 16] };   // sleepy / night
  const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  let styled = false;
  // Movement limits, set from measured exposure of reconstructed regions (dynamic regression): beyond these the head
  // would reveal fur that the render never contained. Paws move and tilt WITH the body, so nothing behind them opens.
  // tilt 0: at native resolution any head rotation resamples every pixel (measured: 1.5° halves sharpness up close);
  // Boo leans by sliding (pixel-snapped, lossless) and expresses with his ears instead
  const LIMIT = { tilt: 0, x: 6, ear: 5 };
  const PIVOT_Y = { sheet: 500, pouch: 600 };
  // Head tilt = PRE-RENDERED sets (build_tilt.py: rotated once offline at high quality about the chin, paws included),
  // switched while the eyes are closed during a blink, so neither blur nor a jump is ever seen.
  const TILT = { deg: 3, pivot: [510, 480], suffix: { 1: "-tl", "-1": "-tr" } };             // +1 = toward Boo's left (clockwise on screen)
  const rotPt = ([x, y], d) => { const t = d * TILT.deg * Math.PI / 180, [cx, cy] = TILT.pivot; return [cx + (x - cx) * Math.cos(t) - (y - cy) * Math.sin(t), cy + (x - cx) * Math.sin(t) + (y - cy) * Math.cos(t)]; };                                                 // tilt about the chin on the rim
  const css = `
  .boo2 { position: relative; overflow: hidden; contain: layout paint; -webkit-tap-highlight-color: transparent; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .boo2 canvas { position: absolute; left: 0; top: 0; pointer-events: none; }
  .boo2 .w { position: absolute; left: 0; top: 0; width: 1024px; height: 1024px; transform-origin: 0 0; pointer-events: none; }
  .boo2 .head, .boo2 .paw { position: absolute; inset: 0; }
  .boo2 .hit { position: absolute; inset: 0; pointer-events: auto; cursor: pointer; }
  .boo2.is-sleeping .hit { cursor: default; }
  .boo2.t-dark canvas { filter: brightness(.9) saturate(.92); }
  .boo2.t-night canvas { filter: brightness(.72) saturate(.8) sepia(.08); }
  .boo2.is-quiet { visibility: hidden; }`;
  function mount(host, o = {}) {
    if (!styled) { const s = document.createElement("style"); s.textContent = css; document.head.append(s); styled = true; }
    o = { kind: "sheet", size: 200, level: "C", theme: "day", haptics: false, interactive: true, ...o };
    const [cx0, cy0, cx1, cy1] = CROP[o.kind], cw = cx1 - cx0, chh = cy1 - cy0, k = o.size / cw;
    const el = document.createElement("div"); el.className = "boo2"; el.setAttribute("aria-hidden", "true");
    el.style.width = o.size + "px"; el.style.height = Math.round(chh * k) + "px";
    const pouch = o.kind === "pouch";
    const hitPoly = [...REG.earL.slice(0, 3), [480, 230], [560, 230], ...REG.earR.slice(0, 3), [670, 420], [640, 505], [400, 505], [360, 420]];
    const hit = p => o.interactive && !pouch ? `<div class="hit" style="clip-path: polygon(${p.map(([x, y]) => `${x}px ${y}px`).join(",")})"></div>` : "";
    // RENDERING: one canvas. Every layer is drawn once per frame straight from its 1024 px source with a single
    // combined transform at the device's pixel density (no CSS scale-then-rotate double resampling, so edges stay
    // sharp in motion). Back to front: [rear pouch wall] · head base · eyes · ears (clipped at the rim, or masked by the
    // pouch) · [front wall] or velvet lip · contact shadow · paws (each clipped by the rim edge as it sinks).
    // The DOM below only carries the invisible touch areas, moved with the same transforms.
    const pivY = PIVOT_Y[o.kind];
    el.innerHTML = `<canvas></canvas><div class="w" style="transform: scale(${k}) translate(${-cx0}px, ${-cy0}px)">
      <div class="head" style="transform-origin: 512px ${pivY}px">${hit(hitPoly)}</div>
      <div class="paw pawL" style="transform-origin: 512px ${pivY}px">${hit(REG.pawL)}</div><div class="paw pawR" style="transform-origin: 512px ${pivY}px">${hit(REG.pawR)}</div></div>`;
    host.append(el);
    const cssH = Math.round(chh * k), dpr = Math.min(3, window.devicePixelRatio || 1), S = dpr * k;
    const cv = el.querySelector("canvas"); cv.width = Math.round(o.size * dpr); cv.height = Math.round(cssH * dpr); cv.style.width = o.size + "px"; cv.style.height = cssH + "px";
    const ctx = cv.getContext("2d"), off = pouch ? Object.assign(document.createElement("canvas"), { width: cv.width, height: cv.height }) : null, octx = off && off.getContext("2d");
    [ctx, octx].forEach(c => { if (c) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; } });
    const NAMES = ["b3-head", "b3-ear-l", "b3-ear-r", "b3-paw-shadow", "b3-paw-l", "b3-paw-r", ...EYES.map(e => "b3-eyes-" + e), ...(pouch ? ["b3-pouch-rear", "b3-pouch-front", "b3-head-clip"] : ["b3-lip"]), ...(window.BooRigDebug ? ["b3-head-recon"] : [])];
    const IMG = {}; let loaded = 0;
    // pre-rendered tilt is OFF unless asked for (owner decision pending: it is measurably ~10-25 % softer at the outline)
    const tiltOn = !pouch && (o.tilt ?? !!window.BooRigTilt);
    const TILT_NAMES = !tiltOn ? [] : ["b3-head", "b3-ear-l", "b3-ear-r", "b3-paw-l", "b3-paw-r", "b3-paw-shadow", ...EYES.map(e => "b3-eyes-" + e), ...(window.BooRigDebug ? ["b3-head-recon"] : [])].flatMap(n => [n + "-tl", n + "-tr"]);
    let tiltStarted = false;
    const loadImg = n => { const i = new Image(); i.decoding = "async"; i.onload = () => { loaded++; if (alive) paint(); if (!tiltStarted && loaded >= NAMES.length) { tiltStarted = true; TILT_NAMES.forEach(loadImg); } }; i.src = ART(n); IMG[n] = i; };   // tilt sets load only after Boo is on screen
    NAMES.forEach(loadImg);
    const tiltReady = () => TILT_NAMES.length > 0 && TILT_NAMES.every(n => IMG[n] && IMG[n].complete && IMG[n].naturalWidth);
    let leanSet = 0, pendingLean = null, leanTimer = 0;
    const L = n => leanSet ? n + TILT.suffix[leanSet] : n;
    const paths = new Map();
    const rimPath = dy => { const key = Math.round(dy * 2) / 2; if (!paths.has(key)) paths.set(key, new Path2D(`M0 0 L1024 0 ${rimPts.slice().reverse().map(([x, y]) => `L${x} ${(y + key).toFixed(1)}`).join(" ")} Z`)); return paths.get(key); };
    const draw = (c, n, a = 1) => { const i = IMG[n]; if (!i || !i.complete || !i.naturalWidth) return; c.globalAlpha = a; c.drawImage(i, 0, 0, 1024, 1024); c.globalAlpha = 1; drawn.push(n); };
    let drawn = [];
    const $ = s => el.querySelector(s), headEl = $(".head"), pawLEl = $(".pawL"), pawREl = $(".pawR"), hasClosed = EYES.includes("closed"); let eyeState = "open"; el.dataset.eyes = "open";
    const eyeEl = Object.fromEntries(EYES.map(e => [e, true]));
    const reduced = () => !!window.BooRigReduce || matchMedia("(prefers-reduced-motion: reduce)").matches;
    // ---------- springs (one rAF loop) ----------
    const ch = {}; Object.keys(FEEL).forEach(n => ch[n] = { v: 0, t: 0, vel: 0, k: FEEL[n][0], d: FEEL[n][1] });
    let breath = 0, raf = 0, last = 0, alive = true;
    // a blink in progress: once the lids are shut they stay shut for `hold` seconds of ANIMATION time, then reopen.
    // (A wall-clock timer reopened them after 150 ms whatever had been drawn: below ~20 frames a second, on a slow or busy
    // phone, the lids were sent back up before any frame had shown them closed, so the blink read open > half > open.)
    // A blink always finishes (a new decision does not cancel it); only another eyelid target (to("lid", …)) replaces it.
    let blinkReopen = null;
    // ---------- state ----------
    let state = pouch ? "resting" : "hidden", baby = "unknown", theme = o.theme, level = o.level, quiet = false, open = false, taps = [], down = null, familiar = 0;   // familiar 0…1: Boo adapts to the parent's pace (first use expressive, hundredth use quiet)
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));
    const paint = () => {
      const b = reduced() ? 0 : baby === "sleeping" ? Math.sin(breath) * 2.2 : Math.sin(breath) * .5;
      // translations snap to whole device pixels (no sub-pixel resampling blur while sliding); tiny tilts are no tilt
      const snap = v => Math.round(v * S) / S;
      // the head can never sit higher than the paws allow: with the paws withdrawn it stays 40 px down, so the face that was
      // behind them (which the render never contained) is never bared, whatever behaviour is running
      const pawsUp = Math.max(0, Math.min(1, Math.min(ch.pawL.v, ch.pawR.v)));
      const hx = snap(clamp(ch.x.v, LIMIT.x)), t0 = clamp(ch.tilt.v, LIMIT.tilt), tilt = Math.abs(t0) < .05 ? 0 : t0, hy = snap(Math.max(ch.y.v, 40 * (1 - pawsUp)) + b), rad = tilt * Math.PI / 180;
      const lid = Math.max(0, Math.min(hasClosed ? 2 : 1, ch.lid.v)), g = Math.max(0, Math.min(1, ch.gaze.v));
      // eyes switch, they never dissolve: a glance is a saccade and a blink steps open > half > closed > half > open
      const st = lid >= 1.5 && hasClosed ? "closed" : lid >= .5 ? "half" : g >= .5 && eyeEl.gaze ? "gaze" : "open";
      if (st !== eyeState) { eyeState = st; el.dataset.eyes = st; }
      if (pendingLean !== null && (st === "closed" || !hasClosed)) { leanSet = pendingLean; pendingLean = null; el.dataset.lean = leanSet; }   // swap the head while the eyes are shut
      const s = pouch ? ch.squash.v : 0;
      const world = c => { c.setTransform(S, 0, 0, S, -cx0 * S, -cy0 * S); if (s) { c.translate(512, 860); c.scale(1 + s * .05, 1 - s * .07); c.translate(-512, -860); } };
      const body = (c, dy = 0) => { c.translate(hx, dy); c.translate(512, pivY); c.rotate(rad); c.translate(-512, -pivY); };
      const headGroup = c => {
        c.save(); world(c); if (!pouch) c.clip(rimPath(3)); c.translate(0, hy); body(c);
        draw(c, L("b3-head")); if (window.BooRigDebug) draw(c, L("b3-head-recon"));
        if (st !== "open") draw(c, L("b3-eyes-" + st));
        for (const [n, piv, v] of [[L("b3-ear-l"), rotPt(PIV.L, leanSet), clamp(ch.earL.v, LIMIT.ear)], [L("b3-ear-r"), rotPt(PIV.R, leanSet), clamp(ch.earR.v, LIMIT.ear)]]) { c.save(); c.translate(piv[0], piv[1]); c.rotate(-v * Math.PI / 180); c.translate(-piv[0], -piv[1]); draw(c, n); c.restore(); }
        c.restore();
      };
      drawn = [];
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      if (pouch) {
        ctx.save(); world(ctx); draw(ctx, "b3-pouch-rear"); ctx.restore();
        octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, off.width, off.height); headGroup(octx);
        octx.save(); world(octx); octx.globalCompositeOperation = "destination-in"; draw(octx, "b3-head-clip"); octx.restore(); octx.globalCompositeOperation = "source-over";
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0);
        ctx.save(); world(ctx); draw(ctx, "b3-pouch-front"); ctx.restore();
      } else {
        headGroup(ctx);
        ctx.save(); world(ctx); if (theme !== "day" && "filter" in ctx) ctx.filter = theme === "night" ? "brightness(.7) saturate(.85)" : "brightness(.74) saturate(.9)";   // the rim faces away from the light
        draw(ctx, "b3-lip"); ctx.filter = "none"; ctx.restore();
      }
      const pv = n => Math.max(0, Math.min(1, ch[n].v));
      ctx.save(); world(ctx); body(ctx); draw(ctx, L("b3-paw-shadow"), Math.pow(Math.min(pv("pawL"), pv("pawR")), 4)); ctx.restore();
      // a paw sinks 40 px and the rim edge rises over it (clip 26 px below the rim at rest, 2 px when sunk): it goes behind
      // the velvet, never slides over it. Paws share the body's sway and tilt, so the face behind them is never revealed.
      for (const [n, v, elp] of [[L("b3-paw-l"), ch.pawL.v, pawLEl], [L("b3-paw-r"), ch.pawR.v, pawREl]]) {
        const duck = snap(Math.max((1 - v) * 40, 40 * (1 - pawsUp)));   // a paw never rises above the slower one: the head waits for both
        ctx.save(); world(ctx); ctx.clip(rimPath(3 + 23 * Math.max(0, Math.min(1, v)))); body(ctx, duck); draw(ctx, n); ctx.restore();
        elp.style.transform = `translate(${hx}px, ${duck}px) rotate(${tilt + leanSet * TILT.deg}deg)`;
      }
      headEl.style.transform = `translate(${hx}px, ${hy}px) rotate(${tilt + leanSet * TILT.deg}deg)`;
    };
    const step = now => {
      raf = 0; if (!alive) return;
      const dt = Math.min(.034, (now - (last || now)) / 1000); last = now; let busy = false;
      // springs advance in fixed sub-steps of at most 1/120 s: one 33 ms step (30 fps: iPhone Low Power Mode, slow phones)
      // made the stiff blink spring diverge, so the eyes flickered open/closed with growing amplitude
      const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
      for (const n in ch) { const c = ch[n]; for (let i = 0; i < steps; i++) { const a = -c.k * (c.v - c.t) - c.d * c.vel; c.vel += a * h; c.v += c.vel * h; } if (Math.abs(c.vel) > .01 || Math.abs(c.v - c.t) > .01) busy = true; else { c.v = c.t; c.vel = 0; } }
      if (!reduced() && baby === "sleeping") { breath += dt * .9; busy = true; }
      if (blinkReopen) { busy = true; if (ch.lid.v >= 1.5 && (blinkReopen.hold -= dt) <= 0) { const c = ch.lid; [c.k, c.d] = blinkReopen.feel; c.t = 0; blinkReopen = null; } }   // set here, not via to() (no second rAF); this frame still paints them closed
      paint(); if (busy && !document.hidden) raf = requestAnimationFrame(step); else last = 0;
    };
    const kick = () => { if (!raf && alive && !document.hidden) raf = requestAnimationFrame(step); };
    const to = (n, v, feel) => { if (n === "lid") blinkReopen = null; const c = ch[n], f = feel || ((theme === "night" || baby === "sleeping") && SLOW[n]) || FEEL[n]; c.t = v; c.k = f[0]; c.d = f[1]; if (reduced()) { c.v = v; c.vel = 0; paint(); } else kick(); };
    const nudge = (n, v) => { if (reduced()) return; ch[n].vel += v; kick(); };   // an impulse; the spring brings it back
    // ---------- one scheduler: every new decision invalidates older timers ----------
    let gen = 0; const timers = new Set();
    const later = (ms, fn) => { const g = gen, t = setTimeout(() => { timers.delete(t); if (g === gen && alive) fn(); }, ms); timers.add(t); };
    const fresh = () => { gen++; timers.forEach(clearTimeout); timers.clear(); };
    const R = (a, b) => a + Math.random() * (b - a);
    // in the sheet there is no pouch around him, so asleep he shows a little more: the crown and relaxed ears, eyes hidden
    const poseOf = name => name === "sleeping" && !pouch ? { ...POSE.sleeping, y: 196, earL: 4, earR: -4 } : POSE[name];
    const pose = (name, feel) => { state = name; el.dataset.state = name; const p = poseOf(name); for (const n in p) to(n, p[n], feel && feel[n]); };
    const pawsIn = () => { const first = Math.random() < .7 ? "pawL" : "pawR", second = first === "pawL" ? "pawR" : "pawL"; to(first, 1); later(reduced() ? 0 : R(110, 190), () => to(second, 1)); };
    const pawsOut = () => { to("pawR", 0, [420, 30]); later(reduced() ? 0 : 50, () => to("pawL", 0, [420, 30])); };
    // ---------- expressions (eyes) ----------
    // a blink: lids fall fast, stay closed ~60 ms, reopen a touch slower; at night / while drowsy it is softer and longer
    // lean: ask for a tilted head; it is swapped in at the closed moment of a blink, and returns the same way
    const requestLean = (d, hold = 1600) => {
      clearTimeout(leanTimer);
      if (d !== 0 && (!tiltReady() || baby === "sleeping" || baby === "unknown" || quiet || reduced() || !open)) return;
      if (d !== 0) leanTimer = setTimeout(() => requestLean(0), hold);
      const target = d > 0 ? 1 : d < 0 ? -1 : 0;
      if (target === (pendingLean ?? leanSet)) return;
      pendingLean = target; if (hasClosed) blink(); else paint();
    };
    const blink = (soft = theme === "night") => { if (!hasClosed || reduced()) return; to("lid", 2, soft ? [300, 34] : FEEL.lid); blinkReopen = { hold: soft ? .2 : .06, feel: soft ? [220, 30] : [700, 53] }; };
    const glance = () => { if (!eyeEl.gaze) return; to("gaze", 1); later(R(900, 1600), () => to("gaze", 0)); };
    const content = ms => { if (!eyeEl.half) return; to("lid", 1); if (ms) later(ms, () => to("lid", 0)); };   // petting / comfortable
    const eyesOpen = () => { to("lid", 0); to("gaze", 0); };
    const lively = () => baby !== "sleeping" && baby !== "unknown" && theme !== "night" && !quiet && !reduced();
    // where Boo rests when nobody is touching him; derives everything from the inputs, never from a stale timer
    const settle = () => {
      fresh();
      if (quiet) { clearTimeout(leanTimer); leanSet = 0; pendingLean = null; eyesOpen(); return pose("hidden"); }
      if (baby === "sleeping") { clearTimeout(leanTimer); if (leanSet || pendingLean) pendingLean = 0; state = "sleeping"; el.dataset.state = state; to("gaze", 0, SLOW.gaze); to("lid", hasClosed ? 2 : 1, SLOW.lid); return later(reduced() ? 0 : 650, () => pose("sleeping", SLOW)); }   // eyes grow heavy, then he settles into the pouch
      eyesOpen();
      if (pouch) return pose("resting");
      if (!open) return pose("hidden");
      if (baby === "unknown" || theme === "night" || level === "A" || reduced()) return pose("secret");
      if (baby === "feeding") return pose("comfy");
      pose("secret"); later(R(2000, 3800) * (1 + 2.5 * familiar), () => { pawsIn(); later(reduced() ? 0 : 220, () => { to("y", 0); to("earL", -2); to("earR", 2); state = "curious"; el.dataset.state = state; idle(); }); });   // paws reach the rim first, then he rises: the face behind them is never bare
    };
    const idle = () => {
      if (pouch || !open || quiet || reduced() || baby === "sleeping" || baby === "unknown") return;
      if (theme === "night" || level === "A") return later(R(3500, 7000), () => { if (theme === "night" && Math.random() < .3) content(1600); else blink(theme === "night"); idle(); });   // calm: soft blinks, a drowsy moment at night
      later(R(3000, 7000), () => {
        const r = Math.random();
        if (r < .3 && hasClosed) { blink(); if (Math.random() < .15) later(260, blink); idle(); return; }                  // blinking: the most common sign of life (sometimes a double blink)
        if (r < .45 && eyeEl.gaze) { glance(); idle(); return; }                                                          // a curious glance
        if (r < .5) nudge(Math.random() < .5 ? "earL" : "earR", R(-38, -26));                                           // ear twitch
        else if (r < .65 && level === "C") { const d = Math.random() < .5 ? -1 : 1; to("x", d * R(4, 6), [70, 13]); requestLean(d, R(1600, 2600)); later(R(1100, 1900), () => { to("x", 0, [70, 13]); idle(); }); return; }   // looks around
        else if (r < .8 && level === "C" && state === "curious") { to("y", 40); pawsOut(); later(R(1800, 3200), () => { pawsIn(); later(220, () => { to("y", 0); idle(); }); }); return; }   // settles down a moment (head and paws together)
        idle();
      });
    };
    // ---------- touch: what was touched decides what moves ----------
    const toWorld = (clientX, clientY) => { const r = el.getBoundingClientRect(); return [cx0 + (clientX - r.left) / k, cy0 + (clientY - r.top) / k]; };
    const regionAt = (wx, wy) => {
      if (ch.pawL.v > .6 && inPoly(wx, wy, REG.pawL)) return "pawL";
      if (ch.pawR.v > .6 && inPoly(wx, wy, REG.pawR)) return "pawR";
      const hx = wx - ch.x.v, hy = wy - ch.y.v;
      for (const n of ["earL", "earR", "nose", "eyeL", "eyeR", "cheekL", "cheekR", "forehead"]) if (inPoly(hx, hy, REG[n])) return n;
      return pouch ? "pouch" : "";
    };
    const buzz = () => { if (o.haptics && level !== "A" && theme !== "night" && baby !== "sleeping" && "vibrate" in navigator) { try { navigator.vibrate(7); } catch {} } };
    const react = (region, wx) => {
      if (!region || quiet || baby === "sleeping") return false;          // asleep: no playful response at all
      const amp = theme === "night" ? .5 : 1;
      fresh();
      taps = taps.filter(t => performance.now() - t < 2200); taps.push(performance.now());
      if (level === "C" && taps.length >= 4 && !pouch) {                // playful pokes: shy retreat, then peeks out again
        taps = []; pawsOut(); pose("shy", { y: [520, 30] }); later(R(1100, 1700), () => { pose("secret"); later(R(900, 1500), settle); }); buzz(); return true;
      }
      if (region === "earL" || region === "earR") { nudge(region, -45 * amp); later(70, () => nudge(region === "earL" ? "earR" : "earL", -12 * amp)); requestLean(region === "earL" ? 1 : -1, 1300); }
      else if (region === "nose") { nudge("y", -40 * amp); later(150, () => nudge("y", -30 * amp)); to("earL", -3); to("earR", 3); }
      else if (region === "eyeL" || region === "eyeR") { nudge("y", 30 * amp); if (hasClosed) blink(); else content(260); }
      else if (region === "cheekL" || region === "cheekR") { requestLean(region === "cheekL" ? 1 : -1, 1800); to("y", ch.y.t + 8 * amp); to("earL", 4); to("earR", -4); content(900); }
      else if (region === "forehead") { to("y", ch.y.t + 5 * amp); to("earL", 4); to("earR", -4); content(900); }
      if (eyeEl.gaze && wx > 590 && !region.startsWith("eye")) { to("gaze", 1); later(900, () => to("gaze", 0)); }   // he looks toward a touch on his right (the only gaze that exists)
      else if (region === "pawL" || region === "pawR") { const y0 = ch.y.t; to(region, .85, [500, 30]); to("y", y0 + 8 * amp); later(R(700, 1000), () => { to(region, 1); to("y", y0); }); }   // a small squeeze: paw and head dip together, nothing behind the paw is bared
      else if (region === "pouch") { to("squash", 1, [700, 22]); later(110, () => to("squash", 0, [300, 12])); nudge(wx < 512 ? "earL" : "earR", -34 * amp); }
      buzz(); return true;
    };
    const release = () => { if (baby === "sleeping" || quiet) return; later(R(600, 1000), () => { if (!down) settle(); }); };
    if (o.interactive && !pouch) {
      el.addEventListener("pointerdown", e => {
        const [wx, wy] = toWorld(e.clientX, e.clientY), region = regionAt(wx, wy);
        if (!region) return;                                              // outside Boo: the tap belongs to the page
        e.stopPropagation(); down = { x: e.clientX, y: e.clientY, region, moved: 0, lp: 0 };
        try { el.setPointerCapture(e.pointerId); } catch {}
        if (react(region, wx) && level !== "A") down.lp = setTimeout(() => { if (down && down.moved < 8 && baby !== "sleeping") { fresh(); to("earL", 4); to("earR", -4); to("y", ch.y.t + 6); content(); } }, 650);   // gentle long press
      });
      el.addEventListener("pointermove", e => {
        if (!down || level === "A" || baby === "sleeping" || quiet) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y; down.moved = Math.max(down.moved, Math.hypot(dx, dy));
        if (down.moved > 6) {                                             // stroking: Boo leans into the hand, toward the stroke
          const lean = Math.max(-12, Math.min(12, dx / k * .12));
          to("x", lean, [260, 22]); if (Math.abs(lean) > 6) requestLean(Math.sign(lean), 1500); to("earL", 4, [200, 18]); to("earR", -4, [200, 18]); if (eyeEl.half && ch.lid.t !== 1) to("lid", 1);   // stroking: content half-closed eyes
          if (["forehead", "earL", "earR"].includes(down.region)) to("y", Math.max(0, Math.min(14, dy / k * .05 + 4)), [240, 22]);
        }
      });
      const up = () => { if (!down) return; clearTimeout(down.lp); down = null; release(); };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", up);
      el.addEventListener("click", e => e.stopPropagation());
    }
    const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { last = 0; paint(); kick(); } };
    document.addEventListener("visibilitychange", onVis);
    Object.keys(POSE[state]).forEach(n => { ch[n].v = ch[n].t = POSE[state][n]; }); paint(); el.classList.add("t-" + theme); el.dataset.state = state;
    if (pouch) { const twitch = () => later(R(5000, 11000), () => { if (lively()) nudge(Math.random() < .5 ? "earL" : "earR", -32); twitch(); }); twitch(); }
    return {
      el, get state() { return state; }, get baby() { return baby; },
      enter() { open = true; if (baby === "sleeping" || quiet) return settle(); fresh(); pose("hidden"); if (familiar > .5) return later(reduced() ? 0 : 140, settle); later(reduced() ? 0 : 90, () => { pose("resting", { y: [260, 24] }); later(reduced() ? 0 : 160, settle); }); },
      setFamiliar(f) { familiar = Math.max(0, Math.min(1, f)); },
      leave() { open = false; fresh(); clearTimeout(leanTimer); leanSet = 0; pendingLean = null; pawsOut(); pose(pouch ? "resting" : "hidden", { y: [520, 32] }); },
      touch(clientX, clientY) { const [wx, wy] = toWorld(clientX, clientY); if (react(regionAt(wx, wy) || (pouch ? "pouch" : ""), wx)) release(); },
      setBaby(s) {
        if (s === baby) return; const was = baby; baby = s; el.classList.toggle("is-sleeping", s === "sleeping");
        if (was === "sleeping") { fresh(); to("lid", eyeEl.half ? 1 : 0, SLOW.lid); to("earL", -4, [90, 10]); to("earR", 4, [90, 10]); later(reduced() ? 0 : 500, () => { to("earL", 0); to("earR", 0); pose(pouch ? "resting" : open ? "secret" : "hidden", { y: [70, 15] }); later(reduced() ? 0 : 1200, settle); }); }   // waking: ears stretch, then slowly curious
        else settle();
      },
      setTheme(t) { el.classList.remove("t-" + theme); theme = t; el.classList.add("t-" + t); settle(); },
      setLevel(l) { level = l; settle(); },
      setHaptics(on) { o.haptics = !!on; },
      quiet(q) { quiet = !!q; el.classList.toggle("is-quiet", quiet); settle(); },
      eyes: EYES.slice(),
      frameInfo() { return { drawn: drawn.slice(), eyes: eyeState, lean: leanSet, tiltReady: tiltReady(), loaded, total: NAMES.length, dpr, scale: S, limits: { ...LIMIT } }; },
      lean(d, hold) { requestLean(d, hold); return tiltReady(); },
      repaint() { paint(); },
      debugSet(v) { fresh(); if ("lean" in v) { leanSet = v.lean; pendingLean = null; } for (const n in v) if (ch[n]) { ch[n].v = ch[n].t = v[n]; ch[n].vel = 0; } paint(); },   // QA only: hold an exact pose
      play(name) { if (baby === "sleeping" || quiet) return false; ({ blink: () => blink(), glance, content: () => content(1200), sleepy: () => content(2200) })[name]?.(); return true; },
      geometry() { return { k, crop: [cx0, cy0, cx1, cy1], rimY, lip: [268, 762] }; },
      regionCenter(name) { const p = REG[name], hd = !name.startsWith("paw"); const cx = p.reduce((s, q) => s + q[0], 0) / p.length + (hd ? ch.x.v : 0), cy = p.reduce((s, q) => s + q[1], 0) / p.length + (hd ? ch.y.v : 0); const r = el.getBoundingClientRect(); return [r.left + (cx - cx0) * k, r.top + (cy - cy0) * k]; },
      atRest() { return !blinkReopen && Object.values(ch).every(c => c.v === c.t && c.vel === 0); },   // every movement has finished (breathing aside)
      snapshot() { return Object.fromEntries(Object.entries(ch).map(([n, c]) => [n, Math.round(c.v * 10) / 10])); },
      destroy() { alive = false; fresh(); clearTimeout(leanTimer); cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onVis); el.remove(); },
    };
  }
  window.BooRig = { mount, REG, POSES: Object.keys(POSE) };
})();
