/* motion-kit.js — a tiny, dependency-free motion toolkit for the Design Lab.
 * - Analytic damped springs (same maths as iOS / Motion / Framer).
 * - spring → CSS linear() easing, so springs run on the compositor via plain CSS transitions.
 * - SpringValue: a live, interruptible spring with velocity hand-off, for drags and gestures.
 * - Global slow-motion and reduced-motion switches, haptic ticks.
 * Size: ~4 KB unminified. Candidate to ship in the real app if the direction is approved.
 */
(function () {
  const MK = { timeScale: 1, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches, haptics: true };

  // Position (0 → 1) of a spring released from 0 with initial velocity v (in "distances per second").
  function springFn({ stiffness = 300, damping = 30, mass = 1, velocity = 0 } = {}) {
    const w0 = Math.sqrt(stiffness / mass), z = damping / (2 * Math.sqrt(stiffness * mass)), v = velocity;
    if (z < 1) {
      const wd = w0 * Math.sqrt(1 - z * z), B = (v - z * w0) / wd;
      return t => 1 + Math.exp(-z * w0 * t) * (-Math.cos(wd * t) + B * Math.sin(wd * t));
    }
    if (z === 1) { const B = v - w0; return t => 1 + (-1 + B * t) * Math.exp(-w0 * t); }
    const s = Math.sqrt(z * z - 1), r1 = -w0 * (z - s), r2 = -w0 * (z + s), C1 = (v + r2) / (r1 - r2), C2 = -1 - C1;
    return t => 1 + C1 * Math.exp(r1 * t) + C2 * Math.exp(r2 * t);
  }

  // How long until the spring is visually at rest.
  function settleTime(f) {
    const dt = 1 / 120; let still = 0, prev = f(0);
    for (let t = dt; t < 5; t += dt) {
      const x = f(t);
      if (Math.abs(x - 1) < 0.0015 && Math.abs(x - prev) < 0.0004) { if (++still > 6) return t; } else still = 0;
      prev = x;
    }
    return 5;
  }

  // CSS: { duration (ms), easing: "linear(...)" }
  const cache = new Map();
  MK.spring = (opts = {}) => {
    const key = JSON.stringify(opts);
    if (!cache.has(key)) {
      const f = springFn(opts), T = settleTime(f), n = Math.min(90, Math.max(24, Math.round(T * 50)));
      const pts = []; for (let i = 0; i <= n; i++) pts.push(+f(T * i / n).toFixed(4));
      pts[n] = 1; cache.set(key, { T, easing: `linear(${pts.join(",")})` });
    }
    const c = cache.get(key);
    const dur = MK.reduced ? 1 : Math.round(c.T * 1000 * (1 / MK.timeScale));
    return { duration: dur, easing: MK.reduced ? "linear" : c.easing };
  };

  // Presets, named by feel (iOS-style "response / bounce" mental model).
  MK.presets = {
    snappy: { stiffness: 520, damping: 42 },    // controls, toggles
    smooth: { stiffness: 300, damping: 34 },    // sheets, screens (no overshoot)
    gentle: { stiffness: 170, damping: 24 },    // content settling
    bouncy: { stiffness: 380, damping: 18 },    // celebrations only
    sleepy: { stiffness: 60, damping: 14 }      // night mode, breathing
  };

  // Animate with Web Animations API using a spring easing. Returns the Animation.
  MK.animate = (el, keyframes, preset = "smooth", extra = {}) => {
    const s = MK.spring(typeof preset === "string" ? MK.presets[preset] : preset);
    const a = el.animate(keyframes, { duration: s.duration, easing: s.easing, fill: "both", ...extra });
    // Hand the end state to the element and release the animation, so finished animations never pile up.
    a.addEventListener("finish", () => { try { if (el.isConnected) a.commitStyles(); a.cancel(); } catch (e) {} });
    return a;
  };
  // Same for a CSS transition string.
  MK.transition = (props, preset = "smooth") => {
    const s = MK.spring(typeof preset === "string" ? MK.presets[preset] : preset);
    return props.split(",").map(p => `${p.trim()} ${s.duration}ms ${s.easing}`).join(",");
  };

  // Live spring for gestures: interruptible, keeps velocity.
  class SpringValue {
    constructor(value, { stiffness = 300, damping = 30, mass = 1, onUpdate, onRest } = {}) {
      Object.assign(this, { value, target: value, velocity: 0, stiffness, damping, mass, onUpdate, onRest, raf: 0 });
    }
    set(v) { cancelAnimationFrame(this.raf); this.raf = 0; this.value = this.target = v; this.velocity = 0; this.onUpdate?.(v); }
    to(target, opts = {}) {
      Object.assign(this, opts); this.target = target;
      if (MK.reduced) return this.set(target), this.onRest?.(target);
      if (this.raf) return;
      let last = performance.now();
      const tick = now => {
        let dt = Math.min(0.064, (now - last) / 1000) * MK.timeScale; last = now;
        const steps = Math.ceil(dt / (1 / 240)), h = dt / steps;     // fixed sub-steps: stable at any frame rate
        for (let i = 0; i < steps; i++) {
          const a = (-this.stiffness * (this.value - this.target) - this.damping * this.velocity) / this.mass;
          this.velocity += a * h; this.value += this.velocity * h;
        }
        this.onUpdate?.(this.value);
        if (Math.abs(this.velocity) < 0.02 && Math.abs(this.value - this.target) < 0.05) {
          this.value = this.target; this.velocity = 0; this.raf = 0; this.onUpdate?.(this.value); this.onRest?.(this.value); return;
        }
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
  }
  MK.SpringValue = SpringValue;

  // Pointer velocity tracker (px/s), last ~80 ms of samples.
  MK.velocity = () => {
    const s = [];
    return {
      push(x, y) { const t = performance.now(); s.push({ x, y, t }); while (s.length > 2 && t - s[0].t > 80) s.shift(); },
      get() { if (s.length < 2) return { x: 0, y: 0 }; const a = s[0], b = s[s.length - 1], dt = (b.t - a.t) / 1000 || 1; return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt }; },
      reset() { s.length = 0; }
    };
  };

  // Rubber-band resistance beyond a limit (iOS formula).
  MK.rubber = (overshoot, dim, c = 0.55) => (overshoot * dim * c) / (dim + c * Math.abs(overshoot));

  // Haptics. Android: Vibration API. iOS 18+ Safari: toggling a native <input switch> gives a system tick.
  let sw;
  MK.haptic = (kind = "light") => {
    if (!MK.haptics) return;
    if (navigator.vibrate) { navigator.vibrate({ light: 8, medium: 14, success: [10, 40, 16], soft: 5 }[kind] || 8); return; }
    try {
      if (!sw) { const l = document.createElement("label"); l.style.cssText = "position:fixed;opacity:0;pointer-events:none;left:-99px"; l.innerHTML = '<input type="checkbox" switch>'; document.body.append(l); sw = l; }
      sw.click();
    } catch (e) {}
  };

  window.MK = MK;
})();
