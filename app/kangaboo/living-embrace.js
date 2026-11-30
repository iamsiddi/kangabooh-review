/* living-embrace.js: puts The Living Embrace (Mother & Boo) into Today's Right Now card. Decision D-030 (owner list C6):
 * mode C, the Living Maternal Environment; B as the automatic performance fallback; a still composition for reduced
 * motion or devices without WebGL.
 *
 * Artwork gate. The experience mounts ONLY from an approved artwork set: kangaboo/living-embrace/manifest.json with
 *   approved: true, direction: "living-embrace", and every layer the manifest names present and registered.
 * The set is cut from the owner-approved master (30 Nov 2026, tools/embrace/extract_layers.py). The old standalone pouch
 * artwork (kangaboo/living-pouch/) is never used by the app.
 *
 * Two approvals:
 *   approved: true      the owner approved the artwork as the STATIC picture: the app shows the still composition.
 *   motion: "approved"  the owner approved the motion too: C / B tiers run. Anything else ("review") keeps the app still;
 *                       the review environment can preview the motion with window.KB_EMBRACE_MOTION_PREVIEW (?embrace=motion).
 * Recorded sleep needs Boo's closed eyes (manifest eyes.closed, a registered layer). The approved set has them (eye-only
 * patches over the master, tools/embrace/extract_eyes.py), so a recorded sleep shows the embrace with Boo's eyes closed.
 * A set without them (canSleep false) makes the app show Boo's complete sleepy figure instead, so the picture never
 * contradicts the record.
 *
 * State and theme follow the app:
 *   - baby state = the RECORDED state (sleeping | awake | unknown, from kbBabyState());
 *   - theme = day | dark | night (Night Care / Dreamland).
 * The breathing is art, not a measurement of anyone.
 *
 * Performance tiers (remembered per phone, re-tested after an app update):
 *   C → B when the frame rate drops below 24 fps or a frame takes over 9 ms to draw, measured over the first 4 s;
 *   B → still if it stays slow.
 *
 *   LivingEmbrace.available()          → Promise<{ ok, set, manifest, motion, sleep, reason }>
 *   LivingEmbrace.attach(el, { state, theme }) → controller { update({ state, theme }), tier(), detach() } | null
 */
(function () {
  const ROOT = ((document.currentScript && document.currentScript.src) || "").replace(/living-embrace\.js.*$/, "");
  // One version for the whole artwork set: the manifest and every layer are requested with it, so the offline helper
  // (which keeps ?v= files) serves them without a connection. Change it whenever the art set changes.
  const ART_VER = "le-a2";
  const APPROVED = { base: ROOT + "living-embrace/", manifest: "manifest.json?v=" + ART_VER, query: "?v=" + ART_VER };
  const TIER_KEY = "bc.embrace.tier", VER = "1";
  let availP = null;

  const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
  const webgl = () => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl") || c.getContext("experimental-webgl")); } catch { return false; } };
  const saveData = () => !!(navigator.connection && navigator.connection.saveData);
  const getTier = () => { try { const v = JSON.parse(localStorage.getItem(TIER_KEY) || "null"); return v && v.ver === VER ? v.tier : null; } catch { return null; } };
  const setTier = t => { try { localStorage.setItem(TIER_KEY, JSON.stringify({ tier: t, ver: VER })); } catch { } };

  // What makes a set acceptable for the app (validated before anything is shown).
  function validate(m) {
    if (!m || m.approved !== true) return "not approved";
    if (m.direction !== "living-embrace") return "not the Living Embrace direction";
    if (!Array.isArray(m.size) || m.size.length !== 2 || !m.layers || !m.pivots) return "manifest incomplete";
    const order = m.order || [];
    const need = ["MOTHER_BODY", "BOO_HEAD", "POUCH_FRONT"].filter(role => !(m.roles && m.roles[role] && m.layers[m.roles[role]]));
    if (need.length) return "missing roles: " + need.join(", ");
    for (const n of order) if (n !== "EYES" && n !== "MOTHER_EYES" && !m.layers[n]) return "order names a missing layer: " + n;
    for (const [n, L] of Object.entries(m.layers)) {
      const r = L.rect; if (!Array.isArray(r) || r.length !== 4) return "layer without a rectangle: " + n;
      if (r[0] < 0 || r[1] < 0 || r[0] + r[2] > m.size[0] + 1 || r[1] + r[3] > m.size[1] + 1) return "layer outside the canvas: " + n;
    }
    if (!m.pivots.pouchBase || !m.pivots.rim) return "pivots missing (pouchBase, rim)";
    return null;
  }

  // motion runs only when the owner approved it (or a reviewer previews it in the review environment)
  const motionAllowed = m => !!m && (m.motion === "approved" || window.KB_EMBRACE_MOTION_PREVIEW === true);
  // recorded sleep needs Boo's closed eyes, registered in this set
  const canSleep = m => !!(m && m.eyes && m.eyes.closed && m.layers && m.layers[m.eyes.closed]);

  function available() {
    if (availP) return availP;
    availP = fetch(APPROVED.base + APPROVED.manifest)
      .then(r => r.ok ? r.json() : Promise.reject(new Error("no approved artwork yet")))
      .then(m => { const why = validate(m); return why ? { ok: false, reason: why } : { ok: true, set: APPROVED, manifest: m, motion: motionAllowed(m), sleep: canSleep(m) }; })
      .catch(e => ({ ok: false, reason: e.message }));
    return availP;
  }

  function attach(el, { state = "unknown", theme = "day" } = {}) {
    if (!el || !window.LivingPouch) return null;
    let tier = reduced() || !webgl() ? "still" : (getTier() || (saveData() ? "B" : "C"));
    let pouch = null, alive = true, cur = { state, theme }, probe = 0;
    el.dataset.embrace = "loading";
    const start = av => {
      if (!alive || !av.ok) { el.dataset.embrace = "off"; return; }
      if (!av.motion) { tier = "still"; el.dataset.motion = "review"; }   // static picture approved; motion awaits the owner
      el.dataset.embrace = "on"; el.dataset.tier = tier;
      pouch = window.LivingPouch.mount(el, { base: av.set.base, manifest: av.set.manifest, query: av.set.query || "", meta: av.manifest, fit: "width", mode: tier === "still" ? "B" : tier, still: tier === "still", state: cur.state, theme: cur.theme });
      pouch.ready.then(() => { if (!alive) return; if (el.dataset.lpError) { el.dataset.embrace = "off"; return; } if (tier !== "still") watch(); });
    };
    // measure for 4 s after the art is drawn; step down a tier if this phone can't keep it smooth
    const watch = () => { clearTimeout(probe); probe = setTimeout(() => {
      if (!alive || !pouch || document.hidden) return;
      const st = pouch.stats(), slow = st.frames > 20 && (st.fps < 24 || st.drawMs > 9);
      if (!slow) { setTier(tier); return; }
      tier = tier === "C" ? "B" : "still"; setTier(tier); el.dataset.tier = tier;
      pouch.set(tier === "still" ? { still: true } : { mode: "B" }); if (tier !== "still") watch();
    }, 4000); };
    available().then(start);
    return {
      update(p) { cur = Object.assign(cur, p); if (pouch) pouch.set({ state: cur.state, theme: cur.theme }); },
      tier: () => tier,
      current: () => Object.assign({}, cur),
      stats: () => pouch ? pouch.stats() : null,
      detach() { alive = false; clearTimeout(probe); if (pouch) pouch.destroy(); pouch = null; delete el.dataset.embrace; }
    };
  }

  window.LivingEmbrace = { available, attach, validate, motionAllowed, canSleep, _reset() { availP = null; } };
})();
