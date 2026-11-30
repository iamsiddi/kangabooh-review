/* =====================================================================================
   KANGABOOH · public website · site.js (deferred; the site works without it)
   - one app-link constant, CTA instrumentation (window.KB_SITE.events)
   - returning visitors ("Open Kangabooh"), desktop "open on your phone" modal, sticky mobile CTA
   - reveals, header state, mobile menu, hero video (poster first, pause control),
     interactive mini-demo, carousel controls, night Boo, join form
   ===================================================================================== */
(function () {
  "use strict";
  /* ---------- the one place the app link lives ---------- */
  const APP_URL = "../app/index.html?s=signup&fresh=1&from=site";
  const appUrl = (intent = "try", extra = {}) => {
    const u = new URL(APP_URL, location.href);
    u.searchParams.set("intent", intent);
    for (const [k, v] of Object.entries(extra)) if (v) u.searchParams.set(k, v);
    return u.href;
  };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const mq = q => window.matchMedia(q).matches;
  const reduced = () => mq("(prefers-reduced-motion: reduce)");
  const saveData = () => !!(navigator.connection && navigator.connection.saveData);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- analytics shim ---------- */
  const events = [];
  const track = (type, detail) => { const e = { t: Date.now(), type, detail }; events.push(e); return e; };
  window.KB_SITE = { events, appUrl, APP_URL, track };

  /* ---------- CTA wiring ---------- */
  const returning = !!store.get("kb.hasApp");
  $$("[data-cta]").forEach(a => {
    const intent = a.dataset.cta;                 // try | install | join
    if (a.tagName === "A") a.href = appUrl(intent);
    if (returning && (intent === "try") && a.querySelector(".cta-label")) {
      a.querySelector(".cta-label").textContent = "Open Kangabooh";
    }
    a.addEventListener("click", ev => {
      const label = (a.querySelector(".cta-label") || a).textContent.trim();
      track("cta", { id: a.dataset.ctaId || intent, location: a.dataset.ctaLoc || "unknown", label });
      // Desktop: the app lives on the phone, so show the phone address first.
      if (intent === "try" && !a.hasAttribute("data-direct") && isDesktop() && modal) {
        ev.preventDefault(); openModal(a);
        return;
      }
      store.set("kb.hasApp", "1");
    });
  });
  // plain anchors that are tracked but not app links (e.g. "See how it works", "Join your family")
  $$("[data-track]").forEach(a => a.addEventListener("click", () => {
    track("cta", { id: a.dataset.track, location: a.dataset.ctaLoc || "unknown", label: a.textContent.trim() });
  }));

  function isDesktop() { return mq("(min-width: 900px) and (pointer: fine)"); }

  /* ---------- modal: "Kangabooh lives on your phone" ---------- */
  const modal = $("#appModal");
  let opener = null;
  function openModal(from) {
    opener = from;
    if (typeof modal.showModal === "function") modal.showModal(); else { location.href = appUrl("try"); return; }
    track("modal", { id: "phone", location: from.dataset.ctaLoc || "unknown" });
    const go = $("#mContinue"); if (go) go.href = appUrl("try");
    setTimeout(() => $(".m-x", modal).focus(), 30);
  }
  function closeModal() { if (modal.open) modal.close(); }
  if (modal) {
    $(".m-x", modal).addEventListener("click", closeModal);
    modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
    modal.addEventListener("close", () => { if (opener) opener.focus(); });
    // explicit focus trap (dialog already makes the page inert; this keeps Tab cycling inside)
    modal.addEventListener("keydown", e => {
      if (e.key !== "Tab") return;
      const f = $$("a[href], button:not([disabled]), input, [tabindex='0']", modal).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    const cont = $("#mContinue");
    if (cont) cont.addEventListener("click", () => { store.set("kb.hasApp", "1"); track("cta", { id: "continue-desktop", location: "modal", label: cont.textContent.trim() }); });
  }
  // No QR library: the site makes no third-party script requests. The modal and try.html show the short address instead.

  /* ---------- header: stuck state + mobile menu ---------- */
  const head = $(".site-h");
  const onScroll = () => head && head.classList.toggle("is-stuck", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const mb = $(".menu-btn"), mn = $("#mnav");
  if (mb && mn) {
    const set = open => { mb.setAttribute("aria-expanded", open); mn.hidden = !open; if (open) mn.querySelector("a").focus(); };
    mb.addEventListener("click", () => set(mb.getAttribute("aria-expanded") !== "true"));
    mn.addEventListener("click", e => { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !mn.hidden) { set(false); mb.focus(); } });
  }

  /* ---------- reveals ---------- */
  const rev = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !reduced()) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    rev.forEach(el => io.observe(el));
  } else rev.forEach(el => el.classList.add("is-in"));

  /* ---------- hero / film videos: poster first, video after load, pause control ---------- */
  function setupVideo(host) {
    const btn = $(".vid-ctl", host.closest(".stage, .film") || host);
    if (reduced() || saveData()) { if (btn) btn.hidden = true; return null; }
    const name = host.dataset.video, loop = host.hasAttribute("data-loop");
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = loop; v.preload = "none";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
    v.poster = host.querySelector("img").currentSrc || host.querySelector("img").src;
    v.innerHTML = `<source src="${name}.webm" type="video/webm"><source src="${name}.mp4" type="video/mp4">`;
    host.appendChild(v);
    let userPaused = false;
    const ready = () => v.classList.add("is-ready");
    v.addEventListener("playing", ready, { once: true });
    if (btn) {
      btn.hidden = false;
      btn.addEventListener("click", () => {
        if (v.paused) { userPaused = false; v.play().catch(() => {}); btn.setAttribute("aria-pressed", "true"); btn.querySelector(".lbl").textContent = "Pause"; btn.setAttribute("aria-label", "Pause animation"); }
        else { userPaused = true; v.pause(); btn.setAttribute("aria-pressed", "false"); btn.querySelector(".lbl").textContent = "Play"; btn.setAttribute("aria-label", "Play animation"); }
      });
    }
    // play only while visible
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !userPaused) { v.preload = "auto"; v.play().catch(() => {}); }
      else if (!e.isIntersecting) v.pause();
    }), { threshold: .25 });
    io.observe(host);
    if (!loop) v.addEventListener("ended", () => { if (btn) { btn.setAttribute("aria-pressed", "false"); btn.querySelector(".lbl").textContent = "Replay"; btn.setAttribute("aria-label", "Replay animation"); userPaused = true; } v.currentTime = 0; });
    return v;
  }
  const startVideos = () => $$("[data-video]").forEach(setupVideo);
  if (document.readyState === "complete") setTimeout(startVideos, 300);
  else addEventListener("load", () => ("requestIdleCallback" in window ? requestIdleCallback(startVideos, { timeout: 1500 }) : setTimeout(startVideos, 400)));

  /* ---------- sticky mobile CTA ---------- */
  const sticky = $("#sticky");
  if (sticky) {
    document.body.classList.add("has-sticky");
    let pastHero = false, footerIn = false, kb = false;
    const paint = () => sticky.classList.toggle("is-on", pastHero && !footerIn && !kb);
    const heroEl = $("[data-hero]"), fEl = $(".f-cta");
    // rAF-throttled scroll check (IntersectionObserver misses jumps past the footer, e.g. End key)
    let ticking = false;
    const check = () => {
      ticking = false;
      pastHero = heroEl ? heroEl.getBoundingClientRect().bottom < 0 : scrollY > 400;
      footerIn = fEl ? fEl.getBoundingClientRect().top < innerHeight : false;
      paint();
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
    addEventListener("resize", check); check();
    // keyboard open → hide
    const isField = el => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    document.addEventListener("focusin", e => { if (isField(e.target)) { kb = true; paint(); } });
    document.addEventListener("focusout", e => { if (isField(e.target)) { kb = false; paint(); } });
    if (window.visualViewport) visualViewport.addEventListener("resize", () => { kb = visualViewport.height < innerHeight * .72 || isField(document.activeElement); paint(); });
    sticky.setAttribute("aria-hidden", "true");
    const sync = () => { const on = sticky.classList.contains("is-on"); sticky.setAttribute("aria-hidden", String(!on)); sticky.querySelectorAll("a,button").forEach(x => x.tabIndex = on ? 0 : -1); };
    new MutationObserver(sync).observe(sticky, { attributes: true, attributeFilter: ["class"] }); sync();
    paint();
  }

  /* ---------- mini demo ---------- */
  const demo = $("#demoPhone");
  if (demo) {
    const tl = $(".tl", demo), toast = $(".toast", demo), toastTxt = $(".toast .msg", demo), live = $("#demoLive");
    const done = $("#demoDone"), now = $(".mock-now .v", demo), nowS = $(".mock-now .s", demo);
    let last = null, tmr = null, count = 0;
        const KIND = {
      wet: { name: "Diaper · Wet", bead: "diaper", icon: "diaper", say: "Diaper · Wet logged" },
      feed: { name: "Breast · Right", bead: "feed", icon: "feed", say: "Feed · right side started", next: ["Feeding · right side", "Started just now. Left side next time."] },
      sleep: { name: "Woke up", bead: "sleep", icon: "sleep", say: "Wake-up logged · slept 42 min", next: ["Wake-up recorded just now", "Sleep recorded: 42 min."] }
    };
    const prevNow = [now.textContent, nowS.textContent];
    $$(".act", demo).forEach(b => b.addEventListener("click", () => {
      const k = KIND[b.dataset.kind];
      const li = document.createElement("li"); li.className = "is-new";
      li.innerHTML = `<span class="bead bead--${k.bead}"><svg class="i" aria-hidden="true"><use href="#i-${k.icon}"/></svg></span><span>${k.name}<small>by you · saved</small></span><time>just now</time>`;
      tl.prepend(li); while (tl.children.length > 4) tl.lastElementChild.remove();
      last = { li, kind: b.dataset.kind, prev: [now.textContent, nowS.textContent] };
      if (k.next) { now.textContent = k.next[0]; nowS.textContent = k.next[1]; }
      toastTxt.textContent = k.say; toast.classList.add("is-on"); live.textContent = k.say + ". Sample only, nothing is saved.";
      clearTimeout(tmr); tmr = setTimeout(() => toast.classList.remove("is-on"), 5000);
      b.classList.add("is-done");
      count++;
      track("demo", { id: "log", kind: b.dataset.kind, n: count });
      if (done.hidden) { if (matchMedia("(max-width: 899px)").matches) { demo.after(done); done.classList.add("is-below"); } done.hidden = false; done.classList.add("is-new"); }   // on phones the card goes below the demo so it never pushes the phone and its toast out of view
    }));
    void prevNow;
  }

  /* ---------- carousel ---------- */
  $$("[data-car]").forEach(wrap => {
    const car = $(".car", wrap), prev = $(".prev", wrap), next = $(".next", wrap);
    if (!car) return;
    const step = () => (car.querySelector(".slide")?.getBoundingClientRect().width || 280) + 22;
    const upd = () => { if (!prev) return; prev.disabled = car.scrollLeft < 8; next.disabled = car.scrollLeft + car.clientWidth > car.scrollWidth - 8; };
    prev && prev.addEventListener("click", () => car.scrollBy({ left: -step(), behavior: reduced() ? "auto" : "smooth" }));
    next && next.addEventListener("click", () => car.scrollBy({ left: step(), behavior: reduced() ? "auto" : "smooth" }));
    car.addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
    car.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); car.scrollBy({ left: step(), behavior: "smooth" }); }
      if (e.key === "ArrowLeft") { e.preventDefault(); car.scrollBy({ left: -step(), behavior: "smooth" }); }
    });
  });

  /* ---------- night section: sleepy Boo on the real art (boo-live.js), lazily ---------- */
  const nb = $("#nightBoo");
  if (nb && "IntersectionObserver" in window && !saveData()) {
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return; io.disconnect();
      const s = document.createElement("script"); s.src = "kangaboo/boo-live.js?v=k1"; s.async = true;
      s.onload = () => {
        try {
          const h = nb.getBoundingClientRect().height;
          const b = window.BooLive.mount(nb, { art: "front", height: Math.round(h), tilt: false, ear: false, blink: false, night: true, breathe: !reduced(), label: "" });
          b.sleepy(true); b.night(true);
          b.el.setAttribute("aria-hidden", "true"); b.el.removeAttribute("role");
          const still = nb.querySelector(":scope > img"), art = b.el.querySelector("img");
          const swap = () => { if (still) still.style.visibility = "hidden"; };
          if (art.complete) swap(); else art.addEventListener("load", swap, { once: true });
        } catch (e) { /* keep the dimmed still */ }
      };
      document.head.appendChild(s);
    }, { rootMargin: "200px" });
    io.observe(nb);
  }

  /* ---------- join form (try.html#join) ---------- */
  const jf = $("#joinForm");
  if (jf) {
    const inp = $("input", jf), err = $(".err", jf);
    const q = new URLSearchParams(location.search).get("code"); if (q) inp.value = q.toUpperCase();
    jf.addEventListener("submit", e => {
      e.preventDefault();
      const code = inp.value.trim().replace(/\s+/g, "").toUpperCase();
      if (!/^[A-Z0-9]{4,10}$/.test(code)) { err.hidden = false; inp.setAttribute("aria-invalid", "true"); inp.focus(); return; }
      err.hidden = true; inp.removeAttribute("aria-invalid");
      track("cta", { id: "join-submit", location: "try-join", label: "Join your family" });
      store.set("kb.hasApp", "1");
      location.href = appUrl("join", { code });
    });
  }

  /* ---------- year ---------- */
  $$("[data-year]").forEach(e => e.textContent = new Date().getFullYear());
})();
