/* boo-live.js — brings the finalized 3D Boo artwork to life in the browser, without redrawing Boo.
 * Works on the supplied master renders (transparent PNG cutouts). Techniques, all compositor-friendly:
 *   breathe  · a 4.5 s scale cycle anchored at the feet / pouch rim
 *   blink    · fur-coloured lids (sampled from Boo) slide over the painted eyes, ~170 ms, random 2.5–6 s
 *   sleepy   · lids stay closed with a soft lash line (night care)
 *   ear      · the folded left ear is split onto its own layer and flicks around its base
 *   tilt     · curious head/body tilt, optionally towards the pointer
 *   peek     · Boo slides between a "pouch back" and a "pouch rim" layer (hidden → ears → eyes → peek → full)
 * Limits (honest): no new expressions, mouth shapes or real head turns — those need the rigged 3D model or Rive.
 *
 * const b = BooLive.mount(el, { art: "front" | "threequarter" | "peek", height: 320, breathe: true, blink: true, ear: true, tilt: "pointer" | true | false, night: false })
 * b.blink(); b.flick(); b.sleepy(true|false); b.tiltTo(deg); b.destroy();
 * BooLive.peekStage(el, { height, art }) → { set(state), el } with states "hidden" | "ears" | "eyes" | "peek" | "full"
 */
(function () {
  const BASE = (document.currentScript && document.currentScript.src.replace(/boo-live\.js.*$/, "")) || "";
  const ART = {
    front: { src: "boo-front.webp", w: 479, h: 735,
      eyes: [{ x: 37.3, y: 38.5, w: 11.6, h: 7.6 }, { x: 60.4, y: 38.3, w: 11.2, h: 7.4 }],
      ear: { clip: "polygon(60% 0, 100% 0, 100% 22%, 60% 22%)", pivot: "73.5% 22%" },
      lid: ["#E2BE8F", "#D2AC7C"], anchor: "50% 100%" },
    threequarter: { src: "boo-three-quarter.webp", w: 508, h: 708,
      eyes: [{ x: 32.1, y: 35.0, w: 6.2, h: 7.4 }, { x: 49.3, y: 34.9, w: 11.2, h: 8.0 }],
      ear: { clip: "polygon(62.4% 0, 100% 0, 100% 16.7%, 62.4% 16.7%)", pivot: "71.3% 16.7%" },
      lid: ["#E2BE8F", "#D2AC7C"], anchor: "45% 100%" },
    peek: { src: "boo-peek.webp", w: 1599, h: 1503,
      eyes: [{ x: 39.7, y: 43.3, w: 7.6, h: 8.6 }, { x: 59.6, y: 43.4, w: 7.6, h: 8.4 }],
      ear: { clip: "polygon(60% 0, 100% 0, 100% 23.4%, 60% 23.4%)", pivot: "66.5% 23.4%" },
      lid: ["#E4C193", "#D4B080"], anchor: "50% 62%" }
  };
  const css = `
  .boo-live { position: relative; display: inline-block; line-height: 0; transform-origin: var(--anchor); }
  .boo-live img { display: block; width: 100%; height: auto; user-select: none; -webkit-user-drag: none; pointer-events: none; }
  .boo-live .bl-body { position: relative; transform-origin: var(--anchor); }
  .boo-live .bl-base.has-ear { clip-path: polygon(0 0, var(--ex) 0, var(--ex) var(--ey), 100% var(--ey), 100% 100%, 0 100%); }
  .boo-live .bl-ear { position: absolute; inset: 0; transform-origin: var(--pivot); }
  .boo-live .bl-lid { position: absolute; border-radius: 50%; transform: scaleY(0); transform-origin: 50% 0; pointer-events: none;
    background: radial-gradient(ellipse at 50% 30%, var(--lid0), var(--lid1)); box-shadow: inset 0 -2px 0 rgba(70,45,30,.0); }
  .boo-live .bl-lid::after { content: ""; position: absolute; left: 8%; right: 8%; bottom: 10%; height: 18%; border-bottom: 2px solid rgba(70,45,30,.0); border-radius: 0 0 50% 50%; transition: border-color .2s; }
  .boo-live.is-sleepy .bl-lid::after { border-color: rgba(70,45,30,.55); }
  .boo-live.is-night img { filter: brightness(.78) saturate(.85) sepia(.12); }
  .boo-live.is-night .bl-lid { filter: brightness(.78) saturate(.85) sepia(.12); }
  .boo-peek { position: relative; overflow: hidden; }
  .boo-peek .bp-boo { position: absolute; left: 50%; bottom: 0; transform: translateX(-50%); }
  @media (prefers-reduced-motion: reduce) { .boo-live * { transition: none !important; } }`;
  const st = document.createElement("style"); st.textContent = css; document.head.append(st);
  const reduced = () => (window.MK ? MK.reduced : matchMedia("(prefers-reduced-motion: reduce)").matches);
  const ts = () => (window.MK ? MK.timeScale : 1);

  function mount(host, opts = {}) {
    const o = { art: "front", height: 320, breathe: true, blink: true, ear: true, tilt: false, night: false, ...opts };
    const a = ART[o.art];
    const box = document.createElement("div"); box.className = "boo-live"; box.setAttribute("role", "img"); box.setAttribute("aria-label", o.label || "Boo");
    const width = o.width || Math.round(o.height * a.w / a.h);
    box.style.width = width + "px";
    for (const [k, v] of Object.entries({ "--anchor": a.anchor, "--pivot": a.ear.pivot, "--lid0": a.lid[0], "--lid1": a.lid[1] })) box.style.setProperty(k, v);
    const m = a.ear.clip.match(/polygon\(([\d.]+)% 0, [\d.]+% 0, [\d.]+% ([\d.]+)%/);
    const earClip = `polygon(${m[1]}% 0, 100% 0, 100% ${+m[2] + 3}%, ${m[1]}% ${+m[2] + 3}%)`;  // overlaps the cut by 3% so no seam opens when the ear moves
    box.style.setProperty("--ex", m[1] + "%"); box.style.setProperty("--ey", m[2] + "%");
    const src = BASE + a.src + "?v=k1";   // versioned so the offline helper keeps Boo on the phone
    box.innerHTML = `<div class="bl-body"><img class="bl-base${o.ear ? " has-ear" : ""}" src="${src}" alt="">${o.ear ? `<img class="bl-ear" src="${src}" alt="" style="clip-path:${earClip}">` : ""}${a.eyes.map(e => `<span class="bl-lid" style="left:${e.x - e.w * .6}%;top:${e.y - e.h * .72}%;width:${e.w * 1.2}%;height:${e.h * 1.32}%"></span>`).join("")}</div>`;
    host.append(box);
    const body = box.querySelector(".bl-body"), ear = box.querySelector(".bl-ear"), lids = [...box.querySelectorAll(".bl-lid")];
    let alive = true, sleepy = false, timers = [];
    const later = (fn, ms) => { const t = setTimeout(fn, ms / ts()); timers.push(t); return t; };
    const visible = () => box.isConnected && document.visibilityState === "visible";
    // breathe
    let breath;
    const startBreath = () => { if (!o.breathe || reduced()) return; breath = body.animate([{ transform: "scale(1,1)" }, { transform: "scale(1.012,1.022)" }, { transform: "scale(1,1)" }], { duration: (sleepy ? 6200 : 4500) / ts(), iterations: Infinity, easing: "ease-in-out" }); };
    startBreath();
    // blink
    const blink = () => { if (sleepy || reduced()) return; lids.forEach(l => l.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)", offset: .45 }, { transform: "scaleY(1)", offset: .55 }, { transform: "scaleY(0)" }], { duration: 170 / ts(), easing: "ease-in-out" })); };
    const blinkLoop = () => { if (!alive) return; if (visible()) { blink(); if (Math.random() < .18) later(blink, 240); } later(blinkLoop, 2500 + Math.random() * 3500); };
    if (o.blink) later(blinkLoop, 900 + Math.random() * 1200);
    // ear flick (the folded left ear)
    const flick = (deg = 6) => { if (!ear || reduced()) return; ear.animate([{ transform: "rotate(0)" }, { transform: `rotate(${deg}deg)` }, { transform: `rotate(${-deg * .35}deg)` }, { transform: "rotate(0)" }], { duration: 520 / ts(), easing: "cubic-bezier(.3,.7,.4,1)" }); };
    const earLoop = () => { if (!alive) return; if (visible() && !sleepy) flick(4 + Math.random() * 3); later(earLoop, 7000 + Math.random() * 9000); };
    if (o.ear && o.idleEar !== false) later(earLoop, 3000 + Math.random() * 4000);
    // tilt
    let tiltSpring = window.MK ? new MK.SpringValue(0, { stiffness: 120, damping: 14, onUpdate: v => box.style.rotate = v + "deg" }) : null;
    const tiltTo = d => tiltSpring ? tiltSpring.to(reduced() ? 0 : d) : (box.style.rotate = d + "deg");
    let onMove;
    if (o.tilt === "pointer") {
      onMove = e => { const r = box.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2); tiltTo(Math.max(-6, Math.min(6, dx / 60))); };
      addEventListener("pointermove", onMove, { passive: true });
    } else if (o.tilt) { const loop = () => { if (!alive) return; if (visible()) { tiltTo(Math.random() < .5 ? -5 : 5); later(() => tiltTo(0), 1400); } later(loop, 9000 + Math.random() * 6000); }; later(loop, 5000); }
    const setSleepy = on => { sleepy = on; box.classList.toggle("is-sleepy", on); lids.forEach(l => { l.getAnimations().forEach(x => x.cancel()); l.style.transition = reduced() ? "none" : `transform ${700 / ts()}ms ease-in-out`; l.style.transform = on ? "scaleY(1)" : "scaleY(0)"; }); if (breath) { breath.cancel(); startBreath(); } };
    if (o.sleepy) setSleepy(true);
    if (o.night) box.classList.add("is-night");
    return { el: box, blink, flick, tiltTo, sleepy: setSleepy, night: on => box.classList.toggle("is-night", on),
      destroy() { alive = false; timers.forEach(clearTimeout); if (onMove) removeEventListener("pointermove", onMove); box.remove(); } };
  }

  // A pouch window: Boo lives between the window's back and a rim element you style yourself (put it after this el, or use .rim inside).
  // Offsets are fractions of Boo's rendered height, measured on the front master.
  const PEEK = { hidden: 1.0, ears: .80, eyes: .62, peek: .50, full: .30 };
  function peekStage(host, opts = {}) {
    const o = { art: "front", height: 260, ...opts };
    const stage = document.createElement("div"); stage.className = "boo-peek"; stage.style.height = (opts.windowHeight || o.height * .78) + "px";
    const holder = document.createElement("div"); holder.className = "bp-boo"; stage.append(holder); host.append(stage);
    const live = mount(holder, { ...o, tilt: o.tilt || false });
    const H = o.height, R = o.rim || 0;   // R: height of the rim that covers Boo's lower part
    let y = window.MK ? new MK.SpringValue(H * PEEK.hidden, { stiffness: 260, damping: 24, onUpdate: v => holder.style.transform = `translate(-50%, ${v}px)` }) : null;
    if (y) y.set(H * PEEK.hidden); else holder.style.transform = `translate(-50%, ${H}px)`;
    return {
      el: stage, live,
      set(state, preset) { const v = H * (PEEK[state] ?? 1) - (state === "hidden" ? 0 : R); if (y) { if (preset) Object.assign(y, preset); y.to(v); } else holder.style.transform = `translate(-50%, ${v}px)`; },
      jump(state) { const v = H * (PEEK[state] ?? 1) - (state === "hidden" ? 0 : R); if (y) y.set(v); else holder.style.transform = `translate(-50%, ${v}px)`; }
    };
  }
  window.BooLive = { mount, peekStage, ART };
})();
