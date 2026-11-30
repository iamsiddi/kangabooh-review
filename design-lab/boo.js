/* Boo — Kangaboo's joey. STAND-IN artwork (SVG, clay-style shading) until the master character arrives.
 * The API is the contract the real artwork (Rive file) must fulfil: same poses, moods, ages and part names.
 *
 * boo({ pose, mood, age, night, size, pouch, id })
 *   pose:  "peek"  — head + paws over the pouch rim (Boo's home position, ~80% of appearances)
 *          "ears"  — only ear tips + eyes over an edge (the hint: empty states, pull-to-peek)
 *          "curl"  — asleep, tucked low in the pouch (night)
 *          "full"  — whole body out of the pouch (celebrations, play — rare)
 *   mood:  curious | mischief | sleepy | playful | celebrate | comfort | calm
 *   age:   0 (0–3 m: ears soft and folded) · 1 (3–9 m: ears up) · 2 (9 m+: taller ears, longer feet)
 *          Age follows the baby's age only — never feeds, streaks or milestones achieved.
 *   pouch: draw the mother's pouch rim (default true for peek/ears/curl)
 * Named parts for animation: .boo-head .boo-ear-l .boo-ear-r .boo-eyes .boo-lids .boo-paws .boo-body .boo-tail .boo-pouch
 */
(function () {
  let n = 0;
  const PAL = {
    day:   { f0: "#FFD3A6", f1: "#F3A266", f2: "#D9783F", cream: "#FFF3E3", ear: "#F7B2AE", pouch0: "#FBE3C9", pouch1: "#EFC59E", rim: "#E3AE80", ink: "#3A2630", blush: "#F49C93" },
    night: { f0: "#E8BE95", f1: "#C98E63", f2: "#9F6A48", cream: "#F3E2CC", ear: "#D99C93", pouch0: "#5A4A62", pouch1: "#3F3350", rim: "#6E5C78", ink: "#24182A", blush: "#D9837A" }
  };
  window.boo = function ({ pose = "peek", mood = "curious", age = 1, night = false, size = 160, pouch, id } = {}) {
    const k = id || "boo" + (++n), c = PAL[night ? "night" : "day"];
    if (pouch === undefined) pouch = pose !== "full";
    if (pose === "curl" && mood === "curious") mood = "sleepy";
    const ink = c.ink;

    // ---- ears (signature silhouette) ----
    const earH = [0.74, 1, 1.12][age], earTilt = { sleepy: 14, comfort: 10, mischief: -4, celebrate: -8, playful: -6 }[mood] || 0;
    const fold = age === 0 ? `<path d="M42 34 C 46 24, 54 20, 62 25" stroke="${c.f2}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>` : "";
    const earL = `<g class="boo-ear-l" style="transform-origin:84px 74px;transform-box:view-box;transform:rotate(${-2 - earTilt}deg) scale(1,${earH})">
      <path d="M84 76 C 66 72, 40 54, 38 32 C 36 15, 53 9, 68 21 C 81 32, 91 52, 95 68 Z" fill="url(#${k}-fur)"/>
      <path d="M82 66 C 69 61, 51 47, 49 33 C 48 23, 58 20, 66 27 C 76 36, 84 51, 88 62 Z" fill="${c.ear}" opacity=".9"/>${fold}</g>`;
    const earR = `<g class="boo-ear-r" style="transform-origin:116px 74px;transform-box:view-box;transform:rotate(${2 + earTilt + (mood === "curious" ? 6 : 0)}deg) scale(1,${earH})">
      <path d="M 116 76 C 134 72 160 54 162 32 C 164 15 147 9 132 21 C 119 32 109 52 105 68 Z" fill="url(#${k}-fur)"/>
      <path d="M 118 66 C 131 61 149 47 151 33 C 152 23 142 20 134 27 C 124 36 116 51 112 62 Z" fill="${c.ear}" opacity=".9"/>${age === 0 ? fold.replace("M42 34 C 46 24, 54 20, 62 25", "M158 34 C 154 24, 146 20, 138 25") : ""}</g>`;

    // ---- eyes ----
    const shine = (x, y) => `<circle cx="${x + 3}" cy="${y - 4}" r="3.4" fill="#fff"/><circle cx="${x - 3}" cy="${y + 4}" r="1.5" fill="#fff" opacity=".8"/>`;
    const look = { curious: [3, -3], mischief: [4, 0], playful: [0, -1], calm: [0, 0], comfort: [0, 1] }[mood] || [0, 0];
    const open = (x, y) => `<ellipse cx="${x + look[0]}" cy="${y + look[1]}" rx="9" ry="11" fill="${ink}"/>${shine(x + look[0], y + look[1])}`;
    const arc = (x, y, up) => `<path d="M${x - 9} ${y} q9 ${up ? -9 : 8} 18 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    let eyes;
    if (mood === "sleepy") eyes = arc(76, 103, false) + arc(124, 103, false);
    else if (mood === "celebrate") eyes = arc(76, 103, true) + arc(124, 103, true);
    else if (mood === "comfort") eyes = `${open(76, 104)}${open(124, 104)}<path d="M65 99 q11 -7 22 0 v-12 h-22z" fill="url(#${k}-fur)"/><path d="M113 99 q11 -7 22 0 v-12 h-22z" fill="url(#${k}-fur)"/>`;
    else if (mood === "mischief") eyes = `${open(76, 103)}${open(124, 103)}<path d="M64 97 q12 -2 24 4 v-14 h-24z" fill="url(#${k}-fur)"/><path d="M112 87 q12 -6 24 0" stroke="${c.f2}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    else eyes = open(76, 103) + open(124, 103);

    // ---- mouth ----
    const mouth = {
      celebrate: `<path d="M90 138 q10 16 20 0 z" fill="${ink}"/><path d="M94 144 q6 5 12 0" fill="#F28C8C"/>`,
      playful: `<path d="M91 138 q9 10 18 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M98 142 q3 6 6 0" fill="#F28C8C"/>`,
      mischief: `<path d="M92 140 q8 4 16 -3" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
      sleepy: `<ellipse cx="100" cy="140" rx="3" ry="2.4" fill="${ink}" opacity=".8"/>`,
      comfort: `<path d="M93 139 q7 5 14 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    }[mood] || `<path d="M92 138 q4 5 8 1 q4 4 8 -1" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

    const head = `<g class="boo-head" style="transform-origin:100px 150px;transform-box:view-box;${mood === "curious" ? "transform:rotate(-7deg)" : mood === "comfort" ? "transform:rotate(5deg)" : ""}">
      ${earL}${earR}
      <path d="M100 62 C 138 62, 158 88, 156 118 C 154 146, 130 162, 100 162 C 70 162, 46 146, 44 118 C 42 88, 62 62, 100 62 Z" fill="url(#${k}-fur)"/>
      <path d="M58 140 C 66 156, 84 162, 100 162 C 116 162, 134 156, 142 140 C 128 150, 72 150, 58 140 Z" fill="${c.f2}" opacity=".28"/>
      <ellipse cx="74" cy="80" rx="16" ry="8" fill="#fff" opacity=".35" transform="rotate(-24 74 80)"/>
      <ellipse cx="100" cy="136" rx="32" ry="23" fill="${c.cream}"/><path d="M100 128 v6" stroke="${c.f2}" stroke-width="1.6" opacity=".35" stroke-linecap="round"/>
      <g class="boo-eyes">${eyes}</g>
      <ellipse cx="58" cy="126" rx="10" ry="6" fill="${c.blush}" opacity=".55"/><ellipse cx="142" cy="126" rx="10" ry="6" fill="${c.blush}" opacity=".55"/>
      <path d="M89 122 Q100 113 111 122 Q107 130 100 130 Q93 130 89 122 Z" fill="${ink}"/><ellipse cx="96" cy="119" rx="3" ry="1.5" fill="#fff" opacity=".55"/>
      ${mouth}
    </g>`;

    const paws = `<g class="boo-paws"><ellipse cx="72" cy="${pose === "curl" ? 176 : 166}" rx="12" ry="8.5" fill="url(#${k}-fur)"/><ellipse cx="128" cy="${pose === "curl" ? 176 : 166}" rx="12" ry="8.5" fill="url(#${k}-fur)"/>
      <path d="M66 ${pose === "curl" ? 176 : 166} v4 M72 ${pose === "curl" ? 177 : 167} v4 M78 ${pose === "curl" ? 176 : 166} v4 M122 ${pose === "curl" ? 176 : 166} v4 M128 ${pose === "curl" ? 177 : 167} v4 M134 ${pose === "curl" ? 176 : 166} v4" stroke="${c.f2}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></g>`;

    const pouchSvg = `<g class="boo-pouch"><path d="M22 250 C 8 222, 6 190, 18 174 C 50 152, 150 152, 182 174 C 194 190, 192 222, 178 250 Z" fill="url(#${k}-pouch)"/>
      <path d="M18 174 C 50 152, 150 152, 182 174" stroke="${c.rim}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M30 171 C 60 155, 140 155, 170 171" stroke="#fff" stroke-width="2" fill="none" opacity="${night ? .12 : .55}" stroke-dasharray="1 7" stroke-linecap="round"/>
      <path d="M24 200 C 30 222, 40 238, 52 250 M176 200 C 170 222, 160 238, 148 250" stroke="${c.rim}" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/></g>`;

    const body = `<g class="boo-body"><path class="boo-tail" d="M136 206 C 168 214, 186 232, 192 250" stroke="url(#${k}-fur)" stroke-width="16" fill="none" stroke-linecap="round"/>
      <ellipse cx="100" cy="196" rx="44" ry="42" fill="url(#${k}-fur)"/><ellipse cx="100" cy="204" rx="27" ry="29" fill="${c.cream}"/>
      <ellipse cx="${age === 2 ? 66 : 70}" cy="240" rx="${age === 2 ? 28 : 23}" ry="9" fill="url(#${k}-fur)"/><ellipse cx="${age === 2 ? 134 : 130}" cy="240" rx="${age === 2 ? 28 : 23}" ry="9" fill="url(#${k}-fur)"/>
      ${mood === "comfort" ? `<ellipse cx="96" cy="184" rx="12" ry="9" fill="url(#${k}-fur)"/><path d="M93 179 c-3 -4 -9 -1 -6 3 l6 6 6 -6 c3 -4 -3 -7 -6 -3z" fill="${c.blush}"/>` :
        `<ellipse class="boo-arm-l" cx="${mood === "celebrate" ? 52 : 66}" cy="${mood === "celebrate" ? 160 : 188}" rx="11" ry="9" fill="url(#${k}-fur)"/><ellipse class="boo-arm-r" cx="${mood === "celebrate" ? 148 : 134}" cy="${mood === "celebrate" ? 160 : 188}" rx="11" ry="9" fill="url(#${k}-fur)"/>`}</g>`;

    const defs = `<defs>
      <radialGradient id="${k}-fur" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="${c.f0}"/><stop offset=".55" stop-color="${c.f1}"/><stop offset="1" stop-color="${c.f2}"/></radialGradient>
      <linearGradient id="${k}-pouch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.pouch0}"/><stop offset="1" stop-color="${c.pouch1}"/></linearGradient></defs>`;

    let inner, vb = "0 0 200 230";
    if (pose === "full") { vb = "0 0 200 256"; inner = body + head; }
    else if (pose === "ears") inner = `<g transform="translate(0 52)">${head}</g>${pouch ? pouchSvg : ""}`;
    else if (pose === "curl") inner = `<g transform="translate(0 40)">${head}</g>${paws}${pouchSvg}<text x="150" y="70" font-family="Fraunces, Georgia, serif" font-size="22" font-weight="600" fill="${night ? "#F4B76A" : c.f2}" opacity=".85" class="boo-z">z</text>`;
    else inner = head + (pouch ? pouchSvg + paws : paws);
    const label = { curious: "curious", mischief: "mischievous", sleepy: "sleepy", playful: "playful", celebrate: "celebrating", comfort: "comforting", calm: "calm" }[mood];
    const [, , w, h] = vb.split(" ").map(Number);
    return `<svg class="boo" data-pose="${pose}" data-mood="${mood}" viewBox="${vb}" width="${size}" height="${Math.round(size * h / w)}" role="img" aria-label="Boo, ${label}">${defs}${inner}</svg>`;
  };

  /* Brand marks */
  // The pouch mark: two ears and two eyes peeking over a pouch curve. Works from 16 px to a billboard.
  window.pouchMark = function ({ size = 64, fur = "#E8894A", ink = "#3A2630", pouchC = "#3A2630", eyes = true, stroke = 0 } = {}) {
    return `<svg class="pouch-mark" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <path d="M38 50 C 26 47, 12 35, 12 22 C 12 12, 23 9, 31 17 C 38 24, 43 37, 46 46 Z" fill="${fur}"/>
      <path d="M62 50 C 74 47, 88 35, 88 22 C 88 12, 77 9, 69 17 C 62 24, 57 37, 54 46 Z" fill="${fur}"/>
      <path d="M26 66 C 26 46, 74 46, 74 66 Z" fill="${fur}"/>
      ${eyes ? `<circle cx="41" cy="58" r="4.6" fill="${ink}"/><circle cx="59" cy="58" r="4.6" fill="${ink}"/>` : ""}
      <path d="M12 62 C 12 98, 88 98, 88 62" fill="none" stroke="${pouchC}" stroke-width="${stroke || 9}" stroke-linecap="round"/>
    </svg>`;
  };
  // Wordmark: "kangaboo" where the final "oo" are Boo's eyes peeking over the pouch underline.
  window.wordmark = function ({ size = 48, ink = "#3A2630", fur = "#E8894A", peek = true } = {}) {
    const w = size * 4.9, h = size * 1.5;
    return `<svg class="wordmark" viewBox="0 0 490 150" width="${w}" height="${h}" role="img" aria-label="Kangaboo">
      <text class="wm-text" x="0" y="96" font-family="Fraunces, Georgia, serif" font-size="100" font-weight="640" letter-spacing="-3" fill="${ink}" style="font-variation-settings:'SOFT' 100,'opsz' 96">kangab</text>
      <g class="wm-oo">${peek ? `<g class="wm-ears"><path d="M374 52 C 362 47, 348 32, 349 18 C 350 7, 361 5, 368 13 C 375 21, 380 35, 382 46 Z" fill="${fur}"/><path d="M451 52 C 463 47, 477 32, 476 18 C 475 7, 464 5, 457 13 C 450 21, 445 35, 443 46 Z" fill="${fur}"/></g>` : ""}
      <g class="wm-eyes"><circle cx="385" cy="71" r="27" fill="none" stroke="${ink}" stroke-width="13"/><circle cx="440" cy="71" r="27" fill="none" stroke="${ink}" stroke-width="13"/>
      <circle class="wm-pupil" cx="391" cy="66" r="7" fill="${ink}"/><circle class="wm-pupil" cx="446" cy="66" r="7" fill="${ink}"/></g>
      <path d="M352 112 C 380 138, 446 138, 474 112" fill="none" stroke="${fur}" stroke-width="10" stroke-linecap="round"/></g>
    </svg>`;
  };
  // Snap the "oo" to the real end of "kangab" once fonts are ready (text width depends on the loaded font).
  window.fitWordmarks = function (root = document) {
    root.querySelectorAll("svg.wordmark").forEach(svg => {
      const t = svg.querySelector(".wm-text"), g = svg.querySelector(".wm-oo"); if (!t || !g) return;
      try { const end = t.getComputedTextLength(), dx = Math.round(end + 9 - 358); g.setAttribute("transform", `translate(${dx} 0)`); svg.setAttribute("viewBox", `0 0 ${490 + dx} 150`); svg.setAttribute("width", (+svg.getAttribute("height") / 150) * (490 + dx)); } catch (e) {}
    });
  };
  const fit = () => window.fitWordmarks();
  if (document.fonts) document.fonts.ready.then(fit); addEventListener("load", fit);
})();
