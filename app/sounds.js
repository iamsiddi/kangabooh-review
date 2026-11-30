/* Baby Companion · sleep sounds.
   Every sound is generated on the phone: no audio files, no downloads, works offline.
   Noises are made from random numbers and simple filters; lullabies are public-domain
   melodies (all published before 1900) played as a soft music box.
   render(id, seconds) returns a WAV file (Uint8Array) of exactly that length that fades
   out at the end, so playback stops by itself even when the phone is locked. */
(function (root) {
  const SR = 22050; // samples per second: plenty for soft sounds, keeps files small

  const TRACKS = [
    { id: "white", kind: "noise", icon: "🌫️", name: "White noise", blurb: "Steady and even, like a fan" },
    { id: "pink", kind: "noise", icon: "🌸", name: "Soft hush", blurb: "Gentler pink noise" },
    { id: "brown", kind: "noise", icon: "🟤", name: "Deep rumble", blurb: "Low brown noise, like a car ride" },
    { id: "rain", kind: "noise", icon: "🌧️", name: "Rain", blurb: "Light rain on a window" },
    { id: "ocean", kind: "noise", icon: "🌊", name: "Ocean waves", blurb: "Slow waves rolling in" },
    { id: "heartbeat", kind: "noise", icon: "💗", name: "Heartbeat", blurb: "Like being in the womb" },
    { id: "twinkle", kind: "lullaby", icon: "⭐", name: "Twinkle Twinkle", blurb: "Traditional lullaby" },
    { id: "brahms", kind: "lullaby", icon: "🌙", name: "Brahms' Lullaby", blurb: "Johannes Brahms, 1868" },
    { id: "frere", kind: "lullaby", icon: "🔔", name: "Frère Jacques", blurb: "Are you sleeping, brother John?" },
    { id: "silent", kind: "lullaby", icon: "❄️", name: "Silent Night", blurb: "Franz Gruber, 1818" },
  ];

  // Seeded random numbers, so a sound is the same every time it's played.
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296) * 2 - 1; }; }

  const white = (n, seed = 1) => { const r = rng(seed), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = r(); return a; };
  function pink(n, seed = 2) { // Paul Kellet's filter
    const w = white(n, seed), a = new Float32Array(n); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) { const x = w[i];
      b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
      b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
      a[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362; b6 = x * 0.115926; }
    return a;
  }
  function brown(n, seed = 3) { const w = white(n, seed), a = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { y = (y + 0.02 * w[i]) / 1.02; a[i] = y; } return a; }
  function lowpass(a, hz) { const k = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; for (let i = 0; i < a.length; i++) { y += k * (a[i] - y); a[i] = y; } return a; }
  // Same filter for a finished loop: warmed up on the loop's own end, so the join stays smooth.
  function lowpassLoop(a, hz) { const k = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; for (let i = 0; i < a.length; i++) y += k * (a[i] - y); for (let i = 0; i < a.length; i++) { y += k * (a[i] - y); a[i] = y; } return a; }
  function highpass(a, hz) { const k = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; for (let i = 0; i < a.length; i++) { y += k * (a[i] - y); a[i] = a[i] - y; } return a; }
  const rms = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / a.length); };
  function setLevel(a, targetRms, peakMax = 0.95) {
    let g = targetRms / (rms(a) || 1), peak = 0; for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]));
    g = Math.min(g, peakMax / (peak || 1)); for (let i = 0; i < a.length; i++) a[i] *= g; return a;
  }
  // Make the end flow into the start: generate a little extra and cross-fade it over the beginning.
  function seamless(make, n, xf = Math.round(SR * 1.5)) {
    const a = make(n + xf), out = a.slice(0, n);
    for (let i = 0; i < xf; i++) { const t = i / xf; out[i] = a[i] * Math.sqrt(t) + a[n + i] * Math.sqrt(1 - t); }
    return out;
  }

  // ---------- noises (one seamless loop each) ----------
  function noiseLoop(id) {
    const n = SR * 20;
    if (id === "white") return setLevel(seamless(m => lowpass(lowpass(white(m, 11), 2600), 2600), n), 0.12, 0.8);
    if (id === "pink") return setLevel(seamless(m => lowpass(pink(m, 12), 5000), n), 0.13, 0.8);
    if (id === "brown") return setLevel(seamless(m => brown(m, 13), n), 0.15, 0.8);
    if (id === "rain") {
      const base = seamless(m => highpass(lowpass(pink(m, 14), 5000), 300), n);
      setLevel(base, 0.08);
      const r = rng(15), drops = new Float32Array(n);
      for (let k = 0; k < n / SR * 25; k++) { // ~25 soft drops a second
        const at = Math.floor(((r() + 1) / 2) * n), f = 1800 + 2500 * ((r() + 1) / 2), amp = 0.05 + 0.08 * ((r() + 1) / 2), len = Math.floor(SR * 0.03);
        for (let j = 0; j < len; j++) drops[(at + j) % n] += amp * Math.sin(2 * Math.PI * f * j / SR) * Math.exp(-j / (SR * 0.006));
      }
      for (let i = 0; i < n; i++) base[i] += drops[i];
      return setLevel(base, 0.11);
    }
    if (id === "ocean") {
      const L = SR * 40, a = seamless(m => lowpass(brown(m, 16), 900), L), b = seamless(m => highpass(pink(m, 17), 400), L);
      setLevel(a, 0.2); setLevel(b, 0.06);
      for (let i = 0; i < L; i++) { // a wave every 8 s: swell, crash, fade (40 s = 5 whole waves, so it loops cleanly)
        const p = (i / SR % 8) / 8, swell = Math.pow(Math.sin(Math.PI * p), 2), foam = Math.pow(Math.max(0, Math.sin(Math.PI * (p - 0.15) / 0.85)), 6);
        a[i] = a[i] * (0.25 + 0.75 * swell) + b[i] * foam;
      }
      return setLevel(a, 0.13, 0.8);
    }
    if (id === "heartbeat") {
      const beat = 60 / 66, L = Math.round(SR * beat * 22), out = setLevel(seamless(m => lowpass(brown(m, 18), 400), L), 0.09); // 22 beats = 20 s
      for (let k = 0; k < 22; k++) for (const [off, f, amp] of [[0, 55, 0.32], [0.28, 46, 0.2]]) {
        const at = Math.round((k * beat + off) * SR), len = Math.round(SR * 0.18);
        for (let j = 0; j < len; j++) out[(at + j) % L] += amp * Math.sin(2 * Math.PI * f * j / SR) * Math.exp(-j / (SR * 0.06)) * Math.min(1, j / (SR * 0.025));
      }
      return setLevel(lowpassLoop(out, 600), 0.13, 0.8);
    }
    throw new Error("unknown sound " + id);
  }

  // ---------- lullabies ----------
  const NOTE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const hz = name => { const m = name.match(/^([A-G])(b|#)?(\d)$/); return 440 * Math.pow(2, (NOTE[m[1]] + (m[2] === "b" ? -1 : m[2] === "#" ? 1 : 0) + (Number(m[3]) - 4) * 12) / 12); };
  const seq = s => s.trim().split(/\s+/).map(t => { const [n, d] = t.split(":"); return [n, Number(d || 1)]; });
  const SONGS = {
    // [melody, beats per minute]
    twinkle: [seq("C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2 G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2 C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:3"), 76],
    brahms: [seq(`A4:.5 A4:.5 C5:2 A4:.5 A4:.5 C5:2 A4:.5 C5:.5 F5 E5:1.5 D5:.5 D5 C5:2
      G4:.5 A4:.5 Bb4 G4 G4:.5 A4:.5 Bb4:2 G4:.5 Bb4:.5 E5:.5 D5:.5 C5 E5 F5:3
      F4:.5 F4:.5 F5:2 D5:.5 Bb4:.5 C5:2 A4:.5 F4:.5 Bb4 C5 D5 C5:2
      F4:.5 F4:.5 F5:2 D5:.5 Bb4:.5 C5:2 A4:.5 F4:.5 Bb4 A4 G4 F4:3`), 72],
    frere: [seq(`C5 D5 E5 C5 C5 D5 E5 C5 E5 F5 G5:2 E5 F5 G5:2
      G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 C5 G4 C5:2 C5 G4 C5:3`), 80],
    silent: [seq(`G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3
      A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3
      D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5:1.5 G4 E4 G4:1.5 F4:.5 D4 C4:4.5`), 84],
  };
  function lullabyLoop(id) {
    const [notes, bpm] = SONGS[id], beat = 60 / bpm, total = notes.reduce((s, [, d]) => s + d, 0) * beat + 2.5; // a short rest before repeating
    const n = Math.round(total * SR), out = new Float32Array(n);
    let t = 0;
    for (const [name, d] of notes) {
      const f = hz(name), at = Math.round(t * SR), len = Math.round(Math.min(3.2, d * beat + 1.8) * SR);
      for (let j = 0; j < len; j++) { // music-box tone: a bell-like fundamental, a soft octave and a short attack
        const s = j / SR, env = Math.exp(-s * 1.3) * Math.pow(Math.min(1, s / 0.06), 2);
        out[(at + j) % n] += env * (0.6 * Math.sin(2 * Math.PI * f * s) + 0.25 * Math.sin(2 * Math.PI * 2 * f * s) * Math.exp(-s * 3) + 0.08 * Math.sin(2 * Math.PI * 3.01 * f * s) * Math.exp(-s * 6));
      }
      t += d * beat;
    }
    // A little room echo (wraps around, so the loop stays seamless).
    for (const [delay, g] of [[0.113, 0.22], [0.167, 0.16], [0.241, 0.1]]) {
      const dl = Math.round(delay * SR), copy = out.slice();
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) out[i] = copy[i] + g * out[(i - dl + n) % n];
    }
    return setLevel(lowpassLoop(out, 4500), 0.12, 0.8);
  }

  const cache = {};
  function loopFor(id) { return cache[id] || (cache[id] = TRACKS.find(t => t.id === id).kind === "lullaby" ? lullabyLoop(id) : noiseLoop(id)); }

  function wav(samples) {
    const n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
    return new Uint8Array(buf);
  }

  // seconds: length of the file (fades in for 2 s and out over the last 20 s). null = one seamless loop for "keep playing".
  function render(id, seconds) {
    const loop = loopFor(id);
    if (!seconds) return wav(loop);
    const n = Math.round(Math.min(seconds, 600) * SR), out = new Float32Array(n), fadeIn = 2 * SR, fadeOut = Math.min(20 * SR, n / 3);
    for (let i = 0; i < n; i++) {
      let g = 1; if (i < fadeIn) g = i / fadeIn; if (i > n - fadeOut) g = Math.min(g, (n - i) / fadeOut);
      out[i] = loop[i % loop.length] * g * g;
    }
    return wav(out);
  }

  const api = { TRACKS, SR, render, _loopFor: loopFor, _songs: SONGS };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.BCSounds = api;
})(typeof self !== "undefined" ? self : this);
