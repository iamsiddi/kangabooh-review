/* Shared Open Sky helpers: icons, Day Ring, status bar, dock. */
window.I = {
  bottle: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.8h4M9.5 5.5h5l-.6-2.7M9 8.5c-1.3 1-2 2.3-2 4V19a2.5 2.5 0 0 0 2.5 2.5h5A2.5 2.5 0 0 0 17 19v-6.5c0-1.7-.7-3-2-4"/><path d="M9 5.5h6v3H9z"/><path d="M7 13.5h4M7 16.5h3"/></svg>',
  moon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.3 6.3 0 0 0 10.5 10.5Z"/></svg>',
  drop: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2s6 6.4 6 10.8a6 6 0 0 1-12 0c0-4.4 6-10.8 6-10.8Z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.4"/></svg>',
  poop: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 20h13a2.5 2.5 0 0 0 .6-4.9 2.6 2.6 0 0 0-2.1-3.6 3 3 0 0 0-3-3.5h-.5c.6-1.6-.3-3.4-2.2-3.8.3 1.6-.9 2.8-2.3 3a2.9 2.9 0 0 0-1.9 4.3A2.6 2.6 0 0 0 5 15.1 2.5 2.5 0 0 0 5.5 20Z"/></svg>',
  plus: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  today: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="13" r="4"/><path d="M3 20h18M12 3.5v2M5 7l1.4 1.4M19 7l-1.4 1.4"/></svg>',
  rhythm: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" stroke-width="3.2"/></svg>',
  care: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.4-7.5-10a4.3 4.3 0 0 1 7.5-2.9A4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z"/><path d="M12 10v4M10 12h4"/></svg>',
  us: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="8.5" cy="9" r="3"/><circle cx="16" cy="10" r="2.4"/><path d="M3.5 19c.6-3 2.6-4.6 5-4.6s4.4 1.6 5 4.6M14 15.3c2.6-.5 5 1 5.6 3.7"/></svg>',
  bell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/></svg>',
  therm: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0Z"/></svg>',
  syringe: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m18 2 4 4M17 7l3-3M19 9 8.7 19.3a1 1 0 0 1-1.4 0l-3.6-3.6a1 1 0 0 1 0-1.4L14 4M9 11l4 4M5 19l-3 3"/></svg>',
  pill: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="m9.5 9.3 5.2 5.4"/></svg>'
};

/* Day Ring — 24 h dial. Midnight at the bottom, noon at the top: the sun rises on the left and sets on the right. */
function dayRing({ size = 300, sleeps = [], feeds = [], changes = [], unknown = [], now = 19.2, night = false }) {
  const c = size / 2, R = c - 18, ang = h => (h / 24) * 360 + 180;
  const P = (h, r) => { const a = (ang(h) - 90) * Math.PI / 180; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
  const arc = (a, b, r) => { const [x1, y1] = P(a, r), [x2, y2] = P(b, r); const large = ((b - a + 24) % 24) > 12 ? 1 : 0; return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
  const track = night ? "rgba(255,236,210,.10)" : "rgba(30,35,80,.07)";
  const past = night ? "rgba(255,236,210,.22)" : "rgba(30,35,80,.16)";
  const sleepC = night ? "#9EA2F5" : "var(--sleep)", feedC = night ? "#F4B76A" : "var(--feed)", chC = night ? "#8CC9BA" : "var(--diaper)";
  const labels = [[0, "12a"], [6, "6a"], [12, "12p"], [18, "6p"]].map(([h, t]) => { const [x, y] = P(h, R - 30); return `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${night ? "#B9AE9F" : "#8D90B0"}" font-family="Figtree">${t}</text>`; }).join("");
  const ticks = Array.from({ length: 24 }, (_, h) => { const [x1, y1] = P(h, R + 11), [x2, y2] = P(h, R + (h % 6 ? 8 : 6)); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${track}" stroke-width="${h % 6 ? 1.2 : 2}" stroke-linecap="round"/>`; }).join("");
  const [nx, ny] = P(now, R), [sx, sy] = P(now, R - 16);
  return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Today's rhythm. ${sleeps.length} sleeps, ${feeds.length} feeds, ${changes.length} changes. A dashed part means nothing was logged then.">
    <circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="${track}" stroke-width="22"/>
    <path class="ring-past" d="${arc(0.001, now, R)}" fill="none" stroke="${past}" stroke-width="2" stroke-linecap="round"/>
    ${unknown.map(([a, b]) => `<path d="${arc(a, b, R)}" fill="none" stroke="${night ? "rgba(255,236,210,.35)" : "rgba(30,35,80,.28)"}" stroke-width="2" stroke-dasharray="3 5" stroke-linecap="round"/>`).join("")}
    ${sleeps.map(([a, b], i) => `<path class="ring-seg" style="--i:${i}" d="${arc(a, b, R)}" fill="none" stroke="${sleepC}" stroke-width="22" stroke-linecap="round" pathLength="1"/>`).join("")}
    ${feeds.map((h, i) => { const [x, y] = P(h, R); return `<circle class="ring-dot" style="--i:${i}" cx="${x}" cy="${y}" r="6.5" fill="${feedC}" stroke="${night ? "#171B40" : "#fff"}" stroke-width="2.5"/>`; }).join("")}
    ${changes.map((h, i) => { const [x, y] = P(h, R - 20); return `<circle class="ring-dot" style="--i:${i + 6}" cx="${x}" cy="${y}" r="3.6" fill="${chC}"/>`; }).join("")}
    ${ticks}${labels}
    <line x1="${sx}" y1="${sy}" x2="${nx}" y2="${ny}" stroke="${night ? "#F6E7D2" : "var(--ink)"}" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="${nx}" cy="${ny}" r="7" fill="${night ? "#F6E7D2" : "var(--ink)"}"/><circle cx="${nx}" cy="${ny}" r="3" fill="${night ? "#171B40" : "#fff"}"/>
  </svg>`;
}

const status = (t = "7:12") => `<div class="island"></div><div class="status"><span class="num">${t}</span><i><svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg><svg width="26" height="12" viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="16" height="8" rx="2" fill="currentColor"/><rect x="23.5" y="4" width="2" height="4" rx="1" fill="currentColor" opacity=".5"/></svg></i></div>`;
const dock = (on = "today") => `<nav class="dock" aria-label="Main">${[["today", "Today"], ["rhythm", "Rhythm"]].map(([k, l]) => `<button class="${on === k ? "on" : ""}">${I[k]}${l}</button>`).join("")}<button class="plus" aria-label="Log something">${I.plus}</button>${[["care", "Care"], ["us", "Us"]].map(([k, l]) => `<button class="${on === k ? "on" : ""}">${I[k]}${l}</button>`).join("")}</nav><div class="homebar"></div>`;

const ringData = { sleeps: [[0.2, 3.1], [3.6, 6.4], [9.1, 10.4], [12.6, 14.5], [16.2, 17.1]], feeds: [3.3, 6.6, 9.0, 11.9, 15.4, 18.0], changes: [6.8, 11.5, 15.6, 18.1], unknown: [] };

