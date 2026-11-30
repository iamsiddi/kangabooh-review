/* living-pouch.js: a little living moment in the Right Now card. Registered artwork layers, composited on one WebGL
 * canvas, with:
 *   - fur-tip motion: only tips move (fur maps: tip weight + outward direction + fine-fibre detail; roots anchored),
 *     driven by a slow, spatially varying air field so neighbouring regions never move in step and nothing loops;
 *   - maternal breathing: the pouch and belly rise softly about their base (inhale shorter than exhale, period drifts);
 *     Boo rides the rim, so his paws stay in contact, with his own faster, smaller breathing (not synchronised);
 *   - Boo's micro-life (mode C): natural blinks (open → half-closed → closed → half-closed → open), an occasional glance, small ear twitches on a damped spring.
 * Modes: "A" breathing only · "B" + living fur and forehead tuft · "C" + Boo's micro-expressions and breath-lit light.
 * States follow the baby's RECORDED state only: "awake" | "sleeping" (eyes closed, settled deeper, calmer) | "unknown"
 * (neutral: no glances, slow blinks). The breathing is art, not a measurement of anyone's breathing.
 * Cost: one canvas, at most 30 frames a second, paused off-screen and in background tabs; reduced motion = one still frame;
 * no WebGL = still image of the same layers (2D canvas).
 *   const p = LivingPouch.mount(el, { mode: "B", state: "awake", theme: "day", height: 132 }); p.set({ state: "sleeping" }); p.stats(); p.destroy();
 * Artwork sets: { base: "kangaboo/living-embrace/", manifest: "manifest.json" } loads another registered set. Its manifest may
 * name its own draw order and roles (order, boo, eyes, motherEyes, ears, paws), so the approved Living Embrace art
 * (mother's body and pouch as one structure, Boo inside, paws on the rim) needs no engine change.
 * { fit: "width" } sizes the canvas to its container's width (responsive) instead of a fixed height.
 * { meta } hands over an already-parsed manifest (no second download of manifest.json).
 * Still mode loads only what one frame needs: the fur maps and the half-closed eyelids (motion-only) are fetched the
 * first time motion runs (set({ still: false })). Sharpness: up to 3× device pixels (one 136 × 196 panel is ~0.7 MP
 * at 3×: cheap for one draw and for the 30 fps tiers alike).
 */
(function () {
  const BASE = ((document.currentScript && document.currentScript.src) || "").replace(/living-pouch\.js.*$/, "") + "living-pouch/";
  const metaP = {};
  const loadMeta = (base, file, given) => metaP[base + file] || (metaP[base + file] = given ? Promise.resolve(given) : fetch(base + file).then(r => { if (!r.ok) throw new Error("manifest " + r.status); return r.json(); }));
  const img = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // draw order: inside of the pouch, Boo, the pouch's front wall and lip, then the paws resting on the rim
  const ORDER = ["b3-pouch-rear", "b3-head", "b3-ear-l", "b3-ear-r", "EYES", "b3-pouch-front", "b3-lip", "b3-paw-shadow", "b3-paw-l", "b3-paw-r"];
  const BOO = new Set(["b3-head", "b3-ear-l", "b3-ear-r", "EYES", "b3-paw-shadow", "b3-paw-l", "b3-paw-r"]);
  const VS = `attribute vec2 p; uniform vec2 uSize; uniform vec2 uOff; uniform vec2 uScale; uniform vec2 uAnchor; uniform float uRot; uniform vec2 uPivot; uniform vec4 uRect; varying vec2 v;
    void main(){ v = p; vec2 q = uRect.xy + p * uRect.zw; q = (q - uPivot); q = vec2(q.x*cos(uRot) - q.y*sin(uRot), q.x*sin(uRot) + q.y*cos(uRot)) + uPivot;
      q = (q - uAnchor) * uScale + uAnchor + uOff; vec2 c = q / uSize * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); }`;
  const FS = `precision mediump float; varying vec2 v; uniform sampler2D uTex; uniform sampler2D uFur; uniform float uHasFur; uniform float uFurAmp; uniform float uFibAmp;
    uniform float uT; uniform vec2 uTexel; uniform vec2 uLayerTexel; uniform vec4 uRectF; uniform vec3 uTint; uniform float uLight; uniform float uAlpha; uniform float uDebug;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h(i), h(i+vec2(1.,0.)), f.x), mix(h(i+vec2(0.,1.)), h(i+vec2(1.,1.)), f.x), f.y); }
    void main(){
      vec2 uv = v;
      if (uHasFur > 0.5) {
        vec4 f = texture2D(uFur, v);
        float w = f.r; w = w*w*(3.0-2.0*w);
        vec2 nrm = f.gb*2.0-1.0; vec2 tg = vec2(-nrm.y, nrm.x);
        // two drifting air fields at different scales and speeds: neighbouring tufts differ, nothing repeats
        vec2 cv = (uRectF.xy + v * uRectF.zw) * uTexel;   // canvas position: the air field is continuous across layers
        float g1 = n2(cv*vec2(6.0,4.5) + vec2(uT*0.21, uT*0.09)) - 0.5;
        float g2 = n2(cv*vec2(19.0,15.0) - vec2(uT*0.37, -uT*0.06)) - 0.5;
        float gust = 0.55 + 0.45*n2(vec2(uT*0.05, 3.7));
        vec2 d = (tg*(g1*1.2 + g2*0.7) + nrm*g2*0.45) * w * uFurAmp * gust;
        float hf = n2(cv*vec2(70.0,64.0) + vec2(uT*0.8, uT*0.45)) - 0.5;
        d += tg*hf*f.a*uFibAmp;
        uv = v - d*uLayerTexel;
        if (uDebug > 0.5) { vec4 c0 = texture2D(uTex, v); gl_FragColor = vec4(mix(c0.rgb, vec3(1.0,0.2,0.4), w*0.9) * c0.a, c0.a); return; }
      }
      vec4 c = texture2D(uTex, uv);
      c.rgb *= uTint * (1.0 + uLight);
      gl_FragColor = c * uAlpha;
    }`;

  // a natural blink, b seconds after it starts: open → half-closed → closed → half-closed → open (0.22 s, opening slower).
  // Each phase lasts longer than one frame at 30 fps, so no step is skipped.
  const blinkPhase = b => b < 0 || b >= .22 ? "open" : b < .05 ? "half" : b < .14 ? "closed" : "half";
  function mount(el, opts = {}) {
    const o = Object.assign({ mode: "B", state: "awake", theme: "day", height: 132, fps: 30, speed: 1, furAmp: 1, debug: false, still: false, breathe: true, base: BASE, manifest: "layers.json", query: "", fit: "height" }, opts);
    // roles: the default b3 set, or what the artwork's manifest names
    let ORD = ORDER, BOOS = BOO, EYE = { closed: "b3-eyes-closed", half: "b3-eyes-half", gaze: "b3-eyes-gaze" }, MEYE = null, EARL = "b3-ear-l", EARR = "b3-ear-r", PAW = "b3-paw", HEAD = "b3-head", PSH = "b3-paw-shadow";
    const cv = document.createElement("canvas"); cv.className = "living-pouch"; cv.setAttribute("aria-hidden", "true");
    el.appendChild(cv);
    let gl = null, prog = null, tex = {}, fur = {}, meta = null, raf = 0, alive = true, visible = true, last = 0, t = 0, frames = [], drawMs = [], count = 0;
    const S = { breath: 0, bPhase: Math.random(), kPhase: Math.random(), blinkAt: 2 + Math.random() * 3, blinkStart: -9, settleAt: -9, glanceUntil: 0, glanceAt: 6 + Math.random() * 6,
      earL: { a: 0, v: 0 }, earR: { a: 0, v: 0 }, twitchAt: 4 + Math.random() * 5, sink: 0, mBlinkAt: 7 + Math.random() * 6, mBlinkUntil: 0 };
    const sizeCanvas = () => { if (!meta) return; const [W, H] = meta.size, dpr = Math.min(3, devicePixelRatio || 1);
      let cssW, cssH; if (o.fit === "width") { cssW = Math.max(1, Math.round(el.clientWidth || W)); cssH = Math.round(cssW * H / W); } else { cssH = o.height; cssW = Math.round(cssH * W / H); }
      cv.style.width = cssW + "px"; cv.style.height = cssH + "px"; cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr); };
    let names = [], motionAssets = null;   // motion-only textures (fur maps, half-closed eyes) load on first motion
    const ready = loadMeta(o.base, o.manifest, o.meta).then(async m => {
      meta = m; const BASEI = o.base, [W, H] = m.size;
      if (m.order) ORD = m.order; if (m.boo) BOOS = new Set(m.boo); if (m.eyes) EYE = { closed: m.eyes.closed || null, half: m.eyes.half || null, gaze: m.eyes.gaze || null }; if (m.motherEyes) MEYE = m.motherEyes;
      if (m.ears) { EARL = m.ears.left || EARL; EARR = m.ears.right || EARR; } if (m.paws) { PAW = m.paws.prefix || PAW; PSH = m.paws.shadow || PSH; } if (m.head) HEAD = m.head;
      const still0 = o.still || reduced();
      names = Object.keys(m.layers).filter(n => !(still0 && n === EYE.half));
      const ims = await Promise.all(names.map(n => img(BASEI + n + ".webp" + o.query)));
      const furs = still0 ? names.map(() => null) : await Promise.all(names.map(n => m.layers[n].fur ? img(BASEI + n + ".fur.webp" + o.query) : null));
      if (!still0) motionAssets = Promise.resolve();
      if (!alive) return;
      sizeCanvas();
      gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: "low-power" });
      if (!gl) { still2D(names, ims); return; }
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      const mk = im => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return tx; };
      names.forEach((n, i) => { tex[n] = mk(ims[i]); });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);   // fur maps are data, never premultiplied
      names.forEach((n, i) => { if (furs[i]) fur[n] = mk(furs[i]); });
      mkTex = mk;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      U = Object.fromEntries(["uSize", "uOff", "uScale", "uAnchor", "uRot", "uPivot", "uTex", "uFur", "uHasFur", "uFurAmp", "uFibAmp", "uT", "uTexel", "uTint", "uLight", "uAlpha", "uDebug", "uRect", "uLayerTexel", "uRectF"].map(k => [k, gl.getUniformLocation(prog, k)]));
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uFur, 1); gl.uniform2f(U.uSize, W, H); gl.uniform2f(U.uTexel, 1 / W, 1 / H);
      draw(); if (!o.still && !reduced()) loop();
    }).catch(e => { el.dataset.lpError = String(e && e.message || e); });
    let U = null, mkTex = null;
    // the first time motion runs: the half-closed eyelids and every fur map, then the loop continues with them
    function loadMotion() {
      if (motionAssets || !meta || !gl || !mkTex) return motionAssets;
      const BASEI = o.base, all = Object.keys(meta.layers), extra = all.filter(n => !tex[n]);
      motionAssets = Promise.all([Promise.all(extra.map(n => img(BASEI + n + ".webp" + o.query))), Promise.all(all.map(n => meta.layers[n].fur ? img(BASEI + n + ".fur.webp" + o.query) : null))])
        .then(([ex, fs]) => { if (!alive || !gl) return;
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); extra.forEach((n, i) => { tex[n] = mkTex(ex[i]); });
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); all.forEach((n, i) => { if (fs[i]) fur[n] = mkTex(fs[i]); });
          names = all; draw(); })
        .catch(() => { motionAssets = null; });
      return motionAssets;
    }
    function still2D(names, ims) {   // no WebGL: the same layers, composited once
      const c = cv.getContext("2d"), [W, H] = meta.size; c.scale(cv.width / W, cv.height / H);
      ORD.forEach(n => { const k = n === "EYES" ? (o.state === "sleeping" ? EYE.closed : null) : n === "MOTHER_EYES" ? null : n; const i = names.indexOf(k); if (i >= 0) { const R = meta.layers[k].rect; c.drawImage(ims[i], R[0], R[1]); } });
      el.dataset.lpMode = "still-2d";
    }
    // Night Care: the art sits near the card's night palette (about 40 % darker than by day, warm, no blue);
    // this is the only dimming (no CSS filter on top of it)
    const TINT = { day: [1, 1, 1], dark: [.84, .82, .8], night: [.5, .45, .42] };
    function step(dt) {
      const sleeping = o.state === "sleeping", unknown = o.state === "unknown", C = o.mode === "C";
      // maternal breathing: inhale shorter than exhale, period drifting gently (4.4–5.4 s), calmer when the baby sleeps
      const per = (sleeping ? 5.4 : 4.8) * (1 + .08 * Math.sin(t * .13));
      S.bPhase = (S.bPhase + dt / per) % 1; const ph = S.bPhase;
      S.breath = ph < .42 ? .5 - .5 * Math.cos(Math.PI * ph / .42) : .5 + .5 * Math.cos(Math.PI * (ph - .42) / .58);
      // Boo's own breathing: faster and smaller, never locked to the mother's
      S.kPhase = (S.kPhase + dt / (sleeping ? 3.4 : 2.7)) % 1;
      S.sink += ((sleeping ? 7 : 0) - S.sink) * Math.min(1, dt * 1.5);
      if (C && !sleeping) {
        if (t > S.blinkAt) { S.blinkStart = t; S.blinkAt = t + (unknown ? 5 : 2.6) + Math.random() * (unknown ? 6 : 4.5); }
        if (!unknown && t > S.glanceAt) { S.glanceUntil = t + 1.2 + Math.random(); S.glanceAt = t + 9 + Math.random() * 10; }
        if (t > S.twitchAt) { (Math.random() < .5 ? S.earL : S.earR).v += (Math.random() < .5 ? -1 : 1) * (unknown ? .25 : .5); S.twitchAt = t + 5 + Math.random() * 8; }
      }
      // the mother's own slow, unhurried blink (only when the artwork provides her eyes), never in step with Boo
      if (C && MEYE && t > S.mBlinkAt) { S.mBlinkUntil = t + .28; S.mBlinkAt = t + 8 + Math.random() * 9; }
      for (const e of [S.earL, S.earR]) { e.v += (-60 * e.a - 7 * e.v) * dt; e.a += e.v * dt; }   // damped spring, degrees
    }
    function eyes() {
      const settling = !o.still && !reduced() && EYE.half && tex[EYE.half] && t - S.settleAt < .35;   // falling asleep / waking passes through half-closed
      if (o.state === "sleeping") return settling ? EYE.half : EYE.closed;
      if (settling) return EYE.half;
      if (o.mode !== "C") return null;
      // a natural blink: open → half-closed → closed → half-closed → open (about 0.22 s; opening a little slower)
      const k = blinkPhase(t - S.blinkStart);
      if (k === "closed") return EYE.closed;
      if (k === "half") return EYE.half && tex[EYE.half] ? EYE.half : EYE.closed;
      if (t < S.glanceUntil) return EYE.gaze;
      return null;
    }
    const motherEyes = () => MEYE && o.mode === "C" && t < S.mBlinkUntil ? MEYE.closed : null;
    function draw() {
      if (!gl || !U) return;
      const t0 = performance.now(), [W, H] = meta.size, P = meta.pivots, sleeping = o.state === "sleeping";
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const live = !o.still && !reduced(), b = live && o.breathe ? S.breath : 0, kb = live && o.breathe ? .5 - .5 * Math.cos(2 * Math.PI * S.kPhase) : 0;
      const furAmp = live && o.mode !== "A" ? (sleeping ? 2.4 : 3.6) * o.furAmp : 0, fibAmp = live && o.mode !== "A" ? .35 * o.furAmp : 0;
      // the pouch (mother's body) rises about its base; the rim's rise carries Boo, so paws stay in contact
      const sy = 1 + .007 * b, sx = 1 + .0035 * b, rimLift = (P.rim[1] - P.pouchBase[1]) * (sy - 1);
      gl.uniform1f(U.uT, t * o.speed); gl.uniform3fv(U.uTint, TINT[o.theme] || TINT.day); gl.uniform1f(U.uDebug, o.debug ? 1 : 0);
      gl.uniform1f(U.uLight, o.mode === "C" && live ? .012 * (b - .5) : 0);
      const e = eyes(), me = motherEyes();
      for (const n0 of ORD) {
        const n = n0 === "EYES" ? e : n0 === "MOTHER_EYES" ? me : n0; if (!n || !tex[n]) continue;
        const boo = BOOS.has(n0) || n0 === "EYES";
        let off = [0, 0], scale = [1, 1], anchor = P.pouchBase, rot = 0, pivot = [0, 0];
        if (!boo) { scale = [sx, sy]; }
        else {
          const paw = n0.startsWith(PAW);
          off = [0, rimLift + (paw ? 0 : S.sink - 1.1 * kb * (o.mode === "A" ? 0 : 1))];
          if (n0 === EARL) { rot = S.earL.a * Math.PI / 180; pivot = P.earL; }
          if (n0 === EARR) { rot = S.earR.a * Math.PI / 180; pivot = P.earR; }
        }
        gl.uniform2f(U.uOff, off[0], off[1]); gl.uniform2f(U.uScale, scale[0], scale[1]); gl.uniform2f(U.uAnchor, anchor[0], anchor[1]);
        gl.uniform1f(U.uRot, rot); gl.uniform2f(U.uPivot, pivot[0], pivot[1]);
        const hasFur = !!fur[n] && furAmp > 0 && !(n0 === HEAD && o.mode === "A");
        gl.uniform1f(U.uHasFur, hasFur || (o.debug && !!fur[n]) ? 1 : 0); gl.uniform1f(U.uFurAmp, n0 === HEAD ? furAmp * .7 : furAmp); gl.uniform1f(U.uFibAmp, fibAmp);
        gl.uniform1f(U.uAlpha, n0 === PSH ? .85 + .15 * b : 1);
        const R = meta.layers[n].rect; gl.uniform4f(U.uRect, R[0], R[1], R[2], R[3]); gl.uniform4f(U.uRectF, R[0], R[1], R[2], R[3]); gl.uniform2f(U.uLayerTexel, 1 / R[2], 1 / R[3]);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[n]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fur[n] || tex[n]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      drawMs.push(performance.now() - t0); if (drawMs.length > 240) drawMs.shift();
    }
    function loop() {
      cancelAnimationFrame(raf);
      const tick = now => {
        if (!alive) return;
        raf = requestAnimationFrame(tick);
        if (!visible || document.hidden) { last = 0; return; }
        if (last && now - last < 1000 / o.fps - 2) return;      // at most o.fps frames a second
        const dt = last ? Math.min(.1, (now - last) / 1000) : 1 / o.fps; last = now; t += dt * o.speed;
        frames.push(now); if (frames.length > 120) frames.shift(); count++;
        step(dt * o.speed); draw();
      };
      raf = requestAnimationFrame(tick);
    }
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => { visible = es.some(x => x.isIntersecting); }) : null;
    io && io.observe(cv);
    // responsive: a width-fitted canvas follows its container (rotation, split screen, larger text)
    const ro = o.fit === "width" && "ResizeObserver" in window ? new ResizeObserver(() => { if (!meta) return; const before = cv.width; sizeCanvas(); if (cv.width !== before) draw(); }) : null;
    ro && ro.observe(el);
    const onVis = () => { if (document.hidden) last = 0; };
    document.addEventListener("visibilitychange", onVis);
    return {
      ready, el: cv,
      set(p) { if (p.state && p.state !== o.state && (p.state === "sleeping" || o.state === "sleeping")) S.settleAt = t; Object.assign(o, p); if (gl) { if (!o.still && !reduced()) loadMotion(); draw(); if (!o.still && !reduced()) loop(); else cancelAnimationFrame(raf); } },
      stats() { const n = frames.length, fps = n > 1 ? (n - 1) / ((frames[n - 1] - frames[0]) / 1000) : 0, avg = drawMs.length ? drawMs.reduce((a, b) => a + b, 0) / drawMs.length : 0;
        const px = meta ? Object.entries(meta.layers).reduce((a, [n, L]) => a + L.rect[2] * L.rect[3] * (tex[n] ? 1 : 0) * (fur[n] ? 1.25 : 1), 0) : 0;
        return { frames: count, fps: +fps.toFixed(1), drawMs: +avg.toFixed(3), canvas: [cv.width, cv.height], textureMB: +(px * 4 / 1048576).toFixed(2), eyes: eyes() || "open", furMaps: Object.keys(fur).length }; },
      destroy() { alive = false; cancelAnimationFrame(raf); io && io.disconnect(); ro && ro.disconnect(); document.removeEventListener("visibilitychange", onVis); cv.remove(); }
    };
  }
  window.LivingPouch = { mount, blinkPhase };
})();
