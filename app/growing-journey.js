/* growing-journey.js · Growing Journey V2 engine (window.GJ). One source of truth for how Kangabooh grows with a child.
 *
 * Principles (owner, 30 Nov 2026):
 *   - Age decides when a transition MAY become relevant; the child's journey and the parent's confirmation decide whether
 *     it happens. No deadlines. Missing entries never mean care stopped. Nothing is removed without the parent's word,
 *     and nothing is ever recorded automatically.
 *   - Scheduled medicines, vaccines, doctor visits, health records, growth, memories, family, privacy and export are
 *     ALWAYS available, whatever the chapter.
 *   - Prepare → Introduce → Coexist → Adapt → Retain. A feature that steps back stays one tap away and comes back in one tap.
 *   - Developmental, nutritional and clinical guidance stays HELD (review: true) until a qualified review approves it.
 *     Every age window here is conservative and "pending clinical review": sources and the paediatrician's open questions
 *     (Q1–Q35) are in docs/kangaboo/growing-journey/SOURCE-REGISTER.md; engineering rules in AGE-FEATURE-MATRIX.md:
 *       1. age only ORDERS lanes (brings forward, prepares, steps back); it never hides one (Q34);
 *       2. a lane steps out of daily view only on the parent's confirmation; logging in it again brings it back silently;
 *       3. Bottle and Cup are neutral methods: no timing prompts, no nudges (Q6, Q7; IMS Act); bottle → cup is never advised;
 *       4. potty wording avoids "accident", "regression", "failure"; day and night are separate (Q22);
 *       5. the Growing Journey never creates a reminder by age; 6. corrected age stays off (Q28);
 *       7. drinks are records only, with no drink or water guidance (Q8, Q9).
 *
 * Pure functions (no DOM, no network): tests/growing_journey_test.js runs them in node.
 *
 *   GJ.age(dob, today, {gestWeeks, corrected}) → { days, weeks, months, years, expecting }   (calendar months, local dates)
 *   GJ.chapterAt(age) · GJ.nextChapter(age, dob, today) · GJ.chapterIntro(age, dob, today, seen)
 *   GJ.ctx({ dob, today, hour, profile, usage, running, rules, expecting }) → the context every decision below reads
 *   GJ.birthState(dob, profile, today, {marked, server, created}) → "born" | "expected" | "unknown" (neutral). The
 *     server's babies.birth_status decides; only a parent's confirmed arrival is "born". Nothing switches on the due
 *     date by itself, on any phone (GJ-R06). GJ.expecting(…) → not born yet (chapter 0 rules apply).
 *   GJ.state(feature, ctx) → lifecycle · GJ.prominence(feature, ctx) → primary | secondary | hidden
 *   GJ.layout(ctx) → lanes, sheet order, restorable, Today tiles, Helper tiles, reminders
 *   GJ.suggestions(ctx) → at most one gentle question at a time (cooldowns, "don't suggest again")
 *   GJ.answer(suggestionId, actionId, now, by) → the care-profile changes that answer means
 *   Profile: GJ.pget · GJ.pset · GJ.merge (last writer wins, per key) · GJ.migrate (never resets a parent's decision)
 */
(function (root) {
  const VERSION = "gj-2026-12-04.2";       // engine configuration (chapters, windows, rules)
  const PROFILE_VERSION = 1;               // shape of the care profile

  /* ---------------- calendar age (pure, by local calendar date: time zones and DST never move a boundary) ---------------- */
  const pad = n => String(n).padStart(2, "0");
  const ymd = s => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? [+m[1], +m[2], +m[3]] : null; };
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();           // m is 1-12
  const dayNum = ([y, m, d]) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  // the local calendar date of a moment (the phone's own day, as a parent reads it)
  const localDate = (at = new Date()) => { const d = at instanceof Date ? at : new Date(at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const toDay = t => typeof t === "string" ? t.slice(0, 10) : localDate(t || new Date());
  // the m-th monthly anniversary of a date: born on the 31st, the "month" lands on the last day of shorter months;
  // born on 29 February, the birthday in other years is 28 February
  function addMonths(dob, m) {
    const p = ymd(dob); if (!p) return null;
    const t = p[1] - 1 + m, y = p[0] + Math.floor(t / 12), mo = ((t % 12) + 12) % 12 + 1;
    return `${y}-${pad(mo)}-${pad(Math.min(p[2], daysIn(y, mo)))}`;
  }
  const addDays = (day, n) => { const d = new Date((dayNum(ymd(day)) + n) * 86400000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
  function monthsBetween(dob, today) {
    const a = ymd(dob), b = ymd(today); if (!a || !b) return 0;
    let m = (b[0] - a[0]) * 12 + (b[1] - a[1]);
    if (m > 0 && addMonths(dob, m) > today) m--;          // ISO strings compare as dates
    if (m < 0 && addMonths(dob, m) > today) m--;
    return m;
  }
  // Age for adaptation. Corrected age (born before 37 weeks) is supported per context but OFF until clinical review E1
  // (CLINICAL_RULES.corrected_age); with it off, age is always from the birth date.
  function age(dob, today, { gestWeeks = null, corrected = false } = {}) {
    const t = toDay(today); if (!ymd(dob)) return { days: 0, weeks: 0, months: 0, years: 0, expecting: false, known: false, corrected: false };
    let from = dob, useCorr = !!(corrected && gestWeeks && gestWeeks < 37);
    if (useCorr) from = addDays(dob, Math.round((40 - gestWeeks) * 7));
    const days = dayNum(ymd(t)) - dayNum(ymd(from)), months = days < 0 ? 0 : monthsBetween(from, t);
    return { days, weeks: Math.floor(Math.max(0, days) / 7), months, years: Math.floor(months / 12), expecting: days < 0, known: true, corrected: useCorr };
  }

  /* ---------------- chapters: continuous, no gaps or overlaps (months by calendar) ---------------- */
  // introduce: what a feature does (kind "product", shows) or held guidance (kind "guidance", review: true, never shows).
  // forward/back: the order of the + menu (nothing is ever removed by a chapter). prepare: shown before the chapter starts.
  const T = (en, hi) => ({ en, hi });
  const CHAPTERS = [
    { n: 0, id: "c0_expecting", fromM: null, toM: 0, light: true, name: T("Waiting for you", "आपका इंतज़ार है"),
      forward: [], back: [], introduce: [
        { feature: "ready", kind: "product", text: T("Kangabooh is ready for the day your baby arrives. Until then there is nothing to log.", "जिस दिन आपका बच्चा आएगा, Kangabooh तैयार है। तब तक कुछ भी रिकॉर्ड करने की ज़रूरत नहीं।") } ] },
    { n: 1, id: "c1_hello", fromM: 0, toM: 1, name: T("Hello, little one", "नमस्ते, नन्ही जान"), legacy: "newborn",
      forward: ["feeding", "diaper", "sleep", "handover"], back: ["food", "potty", "words"], introduce: [
        { feature: "handover", kind: "product", text: T("Taking turns? 'Since you last checked' shows what the other parent logged while you rested.", "बारी-बारी से देखभाल कर रहे हैं? 'आपके पिछली बार देखने के बाद' में दिखता है कि आपके आराम के दौरान दूसरे माता-पिता ने क्या रिकॉर्ड किया।") },
        { feature: "recovery", kind: "guidance", review: true, text: T("(held) Notes on parents' recovery in the first weeks", "(held)") } ] },
    { n: 2, id: "c2_rhythm", fromM: 1, toM: 3, name: T("Finding our rhythm", "अपनी लय ढूँढते हुए"), legacy: "early",
      forward: ["sleep", "feeding", "play_ideas"], back: ["food", "potty"], introduce: [
        { feature: "play_ideas", kind: "product", text: T("Play ideas: short activities by age, and 'Done it' keeps a gentle record of what you tried.", "खेल के आइडिया: उम्र के हिसाब से छोटी-छोटी गतिविधियाँ। जो आज़माया, उसे 'हो गया' दबाकर रिकॉर्ड करें।") },
        { feature: "milestones", kind: "product", text: T("Milestones: record new moments when they happen. Every child has their own pace, and the app sets no deadline for ticking them.", "बढ़ते बच्चे की छोटी-छोटी उपलब्धियाँ: जब कोई नया पल आए, उसे रिकॉर्ड करें। हर बच्चे की अपनी रफ़्तार होती है। ऐप में इन्हें पूरा करने की कोई समय-सीमा नहीं है।") },
        { feature: "awake_windows", kind: "guidance", review: true, text: T("(held) Typical awake windows at this age", "(held)") } ] },
    { n: 3, id: "c3_curious", fromM: 3, toM: 6, name: T("A curious little world", "जिज्ञासा भरी नन्ही दुनिया"),
      forward: ["growth", "memories"], back: ["food", "potty"], introduce: [
        { feature: "growth", kind: "product", text: T("Growth: add weight and height whenever they're measured, and see them together over time.", "ग्रोथ: जब भी वज़न और लंबाई नापी जाए, लिख लें और समय के साथ एक जगह देखें।") },
        { feature: "rolling_guidance", kind: "guidance", review: true, text: T("(held) Rolling, reaching and play at this age", "(held)") } ] },
    { n: 4, id: "c4_tastes", fromM: 6, toM: 9, name: T("Little tastes, big discoveries", "नए स्वाद, बड़ी खोजें"), legacy: "explorer",
      forward: ["food", "growth", "milestones"], back: ["potty"],
      // "around 6 months" (pending clinical review): the food log is prepared a month ahead, never pushed
      prepare: { leadDays: 30, id: "c4_prepare", legacy: "approaching_solids", name: T("Getting ready for first foods", "नए स्वादों की तैयारी"), forward: ["food"], introduce: [
        { feature: "food", kind: "product", text: T("The food tracker is ready whenever your paediatrician says it's time: log each new food, how it went and any reaction.", "जब बच्चों के डॉक्टर कहें कि नया खाना शुरू करने का समय है, तब फ़ूड ट्रैकर में हर नया खाना, बच्चे का अनुभव और कोई भी प्रतिक्रिया रिकॉर्ड करें।") },
        { feature: "doctor_questions", kind: "product", text: T("Doctor visit coming up? Add questions in Visits so you don't forget them.", "डॉक्टर के पास जाना है? 'डॉक्टर विज़िट' में अपने सवाल लिख लें, ताकि भूलें नहीं।") },
        { feature: "first_foods_timing", kind: "guidance", review: true, text: T("(held) When and how to start solids", "(held)") } ] },
      introduce: [
        { feature: "food", kind: "product", text: T("Food log: each new food, how it went and any reaction, so you and your paediatrician can look back together. Milk feeds stay right where they are.", "खाने की एंट्री: हर नया खाना, कैसा रहा और कोई प्रतिक्रिया, ताकि आप और डॉक्टर साथ में देख सकें। दूध की एंट्री वहीं रहती है जहाँ थी।") },
        { feature: "memories", kind: "product", text: T("Firsts come fast now. Memories keeps a photo and a line for each one.", "अब पहली-पहली बातें जल्दी आती हैं। 'यादें' में हर एक के लिए फ़ोटो और एक लाइन रखें।") },
        { feature: "allergen_guidance", kind: "guidance", review: true, text: T("(held) Introducing common allergens", "(held)") } ] },
    { n: 5, id: "c5_move", fromM: 9, toM: 12, name: T("On the move", "अब हलचल शुरू"),
      forward: ["food", "memories", "milestones"], back: [], introduce: [
        { feature: "helper", kind: "product", text: T("More hands helping? 'Simple care mode' (More › Preferences) gives a grandparent or nanny big buttons for just what they log.", "मदद के लिए और लोग हैं? 'आसान देखभाल मोड' ('और' › पसंद) दादा-दादी या दीदी को बड़े बटन देता है, सिर्फ़ उन्हीं चीज़ों के लिए जो वे रिकॉर्ड करते हैं।") },
        { feature: "mobility_guidance", kind: "guidance", review: true, text: T("(held) Crawling, standing and home safety", "(held)") } ] },
    { n: 6, id: "c6_steps", fromM: 12, toM: 18, name: T("Little steps", "नन्हे क़दम"), legacy: "toddler",
      forward: ["food", "words", "potty", "sleep"], back: [], introduce: [
        { feature: "words", kind: "product", text: T("Words: note each new word as it comes. It's a lovely record, not a test.", "शब्द: हर नया शब्द लिखते जाइए। यह एक प्यारा रिकॉर्ड है, कोई परीक्षा नहीं।") },
        { feature: "potty", kind: "product", text: T("Potty log is there whenever your family starts; it keeps the count without any pressure.", "जब भी आपका परिवार शुरू करे, पॉटी की एंट्री तैयार है; बिना किसी दबाव के गिनती रखती है।") },
        { feature: "language_guidance", kind: "guidance", review: true, text: T("(held) Language development by age", "(held)") } ] },
    { n: 7, id: "c7_try", fromM: 18, toM: 24, name: T("I can try", "मुझे भी करने दो"),
      forward: ["food", "potty", "words"], back: [], introduce: [
        { feature: "care_fit", kind: "product", text: T("You decide what stays in Quick log. 'Make Kangabooh work for your family' (in More) keeps it to what you use today.", "झटपट एंट्री में क्या रहे, यह आप तय करते हैं। 'और' में 'Kangabooh को अपने परिवार के हिसाब से बनाएँ' से इसे वैसा रखें जैसा आप आज इस्तेमाल करते हैं।") },
        { feature: "toilet_readiness", kind: "guidance", review: true, text: T("(held) Signs of toilet readiness", "(held)") } ] },
    { n: 8, id: "c8_look", fromM: 24, toM: 36, name: T("Look what I can do", "देखो, मुझे क्या-क्या आता है"),
      forward: ["potty", "food", "words"], back: [], introduce: [
        { feature: "bedtime", kind: "product", text: T("Bedtime: Dreamland's sounds and a simple bedtime and wake-up record are there whenever you want them.", "सोने का समय: ड्रीमलैंड की आवाज़ें और सोने-जागने की आसान एंट्री, जब चाहें तब।") },
        { feature: "sleep_guidance", kind: "guidance", review: true, text: T("(held) Sleep needs of toddlers", "(held)") } ] },
    // Architecture and preview only (no adaptation beyond chapter 8 is switched on yet). It has no card on purpose: its
    // only line would be held guidance, and a preview chapter never shows a card (chapterIntro skips it).
    { n: 9, id: "c9_bigger", fromM: 36, toM: Infinity, preview: true, name: T("Hello, bigger world", "नमस्ते, बड़ी दुनिया"),
      forward: ["potty", "food", "words"], back: [], introduce: [
        { feature: "preschool_guidance", kind: "guidance", review: true, text: T("(held) Preschool years", "(held)") } ] },
  ];
  const chapterAt = a => !a || !a.known ? CHAPTERS[1] : a.expecting ? CHAPTERS[0] : CHAPTERS.find(c => c.fromM !== null && a.months >= c.fromM && a.months < c.toM) || CHAPTERS[CHAPTERS.length - 1];
  const chapterStart = (c, dob) => c.fromM === null ? null : addMonths(dob, c.fromM);
  // the next chapter and the day it starts (its own prepare window, else a week ahead)
  function nextChapter(a, dob, today) {
    const cur = chapterAt(a), nxt = CHAPTERS[cur.n + 1]; if (!nxt || !ymd(dob) || cur.n === 0) return null;   // chapter 1 starts on the family's word, not on the due date
    const starts = chapterStart(nxt, dob), inDays = dayNum(ymd(starts)) - dayNum(ymd(toDay(today)));
    return { chapter: nxt, starts, inDays, lead: nxt.prepare ? nxt.prepare.leadDays : 7 };
  }
  const visible = item => !(item && item.review);       // held guidance never shows
  // The chapter card to show now (current chapter first, then the preview of the next), unless seen. `seen(id)` is a
  // per-person flag (display preference); legacy LifeStage ids count as seen, so an upgrade never re-shows a card.
  function chapterIntro(a, dob, today, seen = () => false) {
    const was = id => seen(id) || (LEGACY_SEEN[id] || []).some(seen);
    const cur = chapterAt(a);
    if (!cur.preview && !was(cur.id) && cur.introduce.some(visible)) return { chapter: cur, soon: false, key: cur.id, items: cur.introduce.filter(visible), name: cur.name };
    const nx = nextChapter(a, dob, today);
    if (nx && !nx.chapter.preview && nx.inDays > 0 && nx.inDays <= nx.lead) {
      const p = nx.chapter.prepare, key = p ? p.id : "pre-" + nx.chapter.id, items = (p ? p.introduce : nx.chapter.introduce).filter(visible);
      if (items.length && !was(key)) return { chapter: nx.chapter, soon: true, key, items, name: p ? p.name : nx.chapter.name };
    }
    return null;
  }
  // Old LifeStage card ids (bc.ls.*) map to the new ones: a card a parent already closed stays closed after the upgrade.
  const LEGACY_SEEN = { c1_hello: ["newborn"], c2_rhythm: ["early"], "pre-c2_rhythm": ["pre-early"], c4_prepare: ["approaching_solids", "pre-approaching_solids"], c4_tastes: ["explorer"], c6_steps: ["toddler"], "pre-c6_steps": ["pre-toddler"] };

  /* ---------------- features: every care feature, its window and how it lives alongside others ---------------- */
  // windows are in months and conservative; every one is "pending clinical review" (SOURCE-REGISTER.md)
  const F = (o) => ({ review: "pending clinical review", reminders: [], related: [], ...o });
  const FEATURES = {
    breast:    F({ group: "feeding", lane: "Breast", kind: "feeding", title: "Breastfeeding", earliest: 0, window: [0, null], questions: ["Q5"], note: "may continue to 2 years and beyond; never ended by the app", confirm: true, reminders: ["feed_estimate"], related: ["bottle", "cup", "food"] }),
    bottle:    F({ group: "feeding", lane: "Bottle", kind: "feeding", title: "Bottle", earliest: 0, window: [0, null], questions: ["Q6", "Q13"], note: "a neutral method (expressed milk or formula); no bottle-to-cup timing, no nudges", confirm: true, reminders: ["feed_estimate"], related: ["cup"] }),
    cup:       F({ group: "feeding", lane: "Cup", kind: "feeding", title: "Cup", earliest: 6, window: [6, null], questions: ["Q7", "Q8", "Q9"], note: "a method label in the feed form from 6 months; a lane only when the family chooses it", confirm: true, related: ["bottle"] }),
    food:      F({ group: "feeding", lane: "Food", kind: "food", earliest: 0, window: [6, null], prepareM: 5, questions: ["Q1", "Q2", "Q3", "Q11", "Q12"], note: "brought forward from 6 completed months (or the first food logged) as an addition; milk lanes keep their place", confirm: true, related: ["breast", "bottle"] }),
    diaper:    F({ group: "toilet", lane: "Diaper", kind: "diaper", earliest: 0, window: [0, null], questions: ["Q22", "Q23"], confirm: true, reminders: ["diaper_estimate"], related: ["potty"], note: "stool and urine observations stay recordable at every stage" }),
    potty:     F({ group: "toilet", lane: "Potty", kind: "potty", earliest: 0, window: [18, null], prepareM: 18, questions: ["Q20", "Q21", "Q22"], note: "readiness is individual; prepared quietly in the + menu from 18 months; a lane once the family starts or logs a potty use", confirm: true, related: ["diaper"] }),
    sleep:     F({ group: "sleep", lane: "Sleep", kind: "sleep", earliest: 0, window: [0, null], questions: ["Q14", "Q17", "Q18"], confirm: true, note: "naps step back only when the family says so; no schedules or wake windows" }),
    activity:  F({ group: "play", lane: "Activity", kind: "activity", earliest: 0, window: [0, null] }),
    medicine:  F({ group: "health", lane: "Medicine", kind: "medicine", always: true }),
    bath:      F({ group: "care", kind: "bath", earliest: 0, window: [0, null] }),
    growth:    F({ group: "health", kind: "growth", always: true }),
    health:    F({ group: "health", kind: "health", always: true }),
    vaccine:   F({ group: "health", kind: "vaccine", always: true }),
    memories:  F({ group: "memories", kind: "note", always: true }),
    milestones:F({ group: "memories", always: true, questions: ["Q24", "Q25", "Q26"], note: "a record, never a test; not diagnostic" }),
    words:     F({ group: "memories", earliest: 0, window: [9, null] }),
    tasks:     F({ group: "family", always: true }),
    handover:  F({ group: "family", always: true }),
    voice:     F({ group: "logging", always: true }),
    dreamland: F({ group: "sleep", always: true }),
    summary:   F({ group: "family", always: true }),
    ask_ai:    F({ group: "help", always: true, questions: ["Q35"], note: "built-in guide while held content waits for review" }),
  };
  // which optional reminders depend on which feature. Medicines, vaccines and appointments are NEVER optional here.
  const REMINDERS = {
    feed_estimate:   { features: ["breast", "bottle"], kind: "feeding", optional: true },
    diaper_estimate: { features: ["diaper"], kind: "diaper", optional: true },
    nap_estimate:    { features: ["sleep"], kind: "sleep", optional: true, built: false },
  };
  const NEVER_OPTIONAL = ["medicine", "vaccine", "appointment"];
  const KIND_FEATURE = { food: "food", potty: "potty", bath: "bath", growth: "growth", health: "health", vaccine: "vaccine", note: "memories" };

  /* ---------------- the care profile: parent-confirmed, shared, per child ----------------
     { "<key>": { v: value, at: ISO time of the decision, by: user id } }. Keys:
       feeding.breast | feeding.bottle | feeding.food   "yes" | "no" | "past"     (past = moved out of daily view by the family)
       feeding.cup        "bottle" | "both" | "cup"                                 (how the child drinks: the bottle/cup answer)
       breast.detail      "sides" | "simple"                                        (breastfeeding tracking preference)
       potty.stage        not_started | exploring | both | mostly_potty_day | night_only | no_diapers | diaper_back
       sleep.naps         "yes" | "no"
       show.<feature>     "primary" | "secondary" | "hidden"                       (the family's own choice wins over everything)
       reminder.<id>      "on" | "off"
       suggest.<id>       "deferred" | "dismissed" | "done"                        (at = when)
       birth.status       "expected" | "born"                                       (chapter 0 ends only on the family's word)
       bag.<item>         "todo" | "done" | "removed"   bagname.<item>  the family's own item name (hospital-bag list, chapter 0)
       _v                 profile shape version */
  const KEY_RE = /^[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$/;
  const pget = (p, k) => { const e = p && p[k]; return e && typeof e === "object" ? (e.v ?? null) : null; };
  const pat = (p, k) => { const e = p && p[k]; return e && e.at ? Date.parse(e.at) || 0 : 0; };
  // last writer wins per key, by the time of the decision (two caregivers changing different keys never collide)
  function pset(p, k, v, at = new Date().toISOString(), by = null) {
    if (!KEY_RE.test(k)) throw new Error("bad care-profile key " + k);
    const out = { ...(p || {}) }, cur = out[k];
    if (cur && cur.at && Date.parse(cur.at) > Date.parse(at)) return out;      // a newer decision is already there
    out[k] = { v, at, ...(by ? { by } : {}) }; return out;
  }
  // Equal decision times (GJ-R08) are settled the same way whatever the order: by author, then by value, so
  // merge(a, b) equals merge(b, a). `{ tie: "b" }` instead lets b win a tie: the app uses it for the server's copy,
  // which already settled its own ties (set_care_profile: the later arrival wins), so phone and server agree.
  const tieKey = e => String(e.by ?? "") + "\u0000" + JSON.stringify(e.v ?? null);
  function merge(a, b, { tie = null } = {}) {
    const out = { ...(a || {}) };
    for (const [k, e] of Object.entries(b || {})) {
      if (!e || typeof e !== "object") continue; const cur = out[k];
      if (!cur || typeof cur !== "object") { out[k] = e; continue; }
      const tb = Date.parse(e.at) || 0, ta = Date.parse(cur.at) || 0;
      if (tb > ta || (tb === ta && (tie === "b" || tieKey(e) > tieKey(cur)))) out[k] = e;
    }
    return out;
  }
  // Upgrades never reset a parent's decision: each step only adds or renames, and keeps the time and author.
  const MIGRATIONS = [
    // v0 → v1: early test builds kept "potty.state" and "diaper.retired"; carry them across under today's names
    p => { const o = { ...p };
      if (o["potty.state"] && !o["potty.stage"]) o["potty.stage"] = o["potty.state"]; delete o["potty.state"];
      if (o["diaper.retired"] && !o["show.diaper"]) o["show.diaper"] = { ...o["diaper.retired"], v: o["diaper.retired"].v ? "hidden" : "primary" }; delete o["diaper.retired"];
      return o; },
  ];
  function migrate(p) {
    let o = { ...(p || {}) }, v = pget(o, "_v") || 0;
    while (v < PROFILE_VERSION) { o = MIGRATIONS[v](o); v++; }
    if ((pget(o, "_v") || 0) !== PROFILE_VERSION) o._v = { v: PROFILE_VERSION, at: (o._v && o._v.at) || "1970-01-01T00:00:00.000Z" };
    return o;
  }

  /* ---------------- usage from records (counts only: no conclusion is ever drawn from a missing entry) ---------------- */
  const FEATURE_OF = a => {
    if (!a) return null; const t = String(a.title || "");
    if (a.kind === "feeding") return /breast/i.test(t) ? "breast" : /^cup$/i.test(t) ? "cup" : "bottle";
    if (a.kind === "food") return /water|drink/i.test(t) ? "cup_drink" : "food";
    if (a.kind === "sleep") return /nap/i.test(t) ? "nap" : "night";
    return KIND_FEATURE[a.kind] || a.kind;
  };
  // acts: recent activity rows (the phone's window); ever: features known to have at least one record (a separate small
  // query). `last` ({ feature: ISO time }) is the newest record of each feature as the server knows it (GJ-R01): a use
  // that scrolled out of the phone's window still counts, so a lane brought back by use stays back. `weeks`
  // ([this week, the week before, the one before that]) says whether the family logged anything in each of the last
  // three weeks (GJ-R04): a quiet gap is only read as a pattern while the family kept logging through it.
  function usage(acts, now = Date.now(), ever = [], { last = null, weeks = null } = {}) {
    const u = {}, D = 86400000, get = f => (u[f] = u[f] || { n14: 0, n30: 0, lastDays: null, lastAt: null, ever: false });
    const wk = [false, false, false];
    for (const a of acts || []) {
      const t = Date.parse(a.occurred_at), age = (now - t) / D;
      if (age >= -1 && age < 21) wk[Math.max(0, Math.floor(age / 7))] = true;
      if (a.in_progress) continue; const f = FEATURE_OF(a); if (!f) continue; const x = get(f);
      if (!(age >= -1)) continue;
      x.ever = true; if (age <= 14) x.n14++; if (age <= 30) x.n30++; if (x.lastDays === null || age < x.lastDays) { x.lastDays = Math.max(0, age); x.lastAt = t; }
    }
    for (const f of ever || []) get(f).ever = true;
    for (const [f, at] of Object.entries(last || {})) {
      const t = Date.parse(at); if (!t || (now - t) / D < -1) continue; const x = get(f); x.ever = true;
      if (x.lastAt === null || t > x.lastAt) { x.lastAt = t; x.lastDays = Math.max(0, (now - t) / D); }
    }
    (weeks || []).forEach((w, i) => { if (w && i < 3) wk[i] = true; });
    Object.defineProperty(u, "weeks", { value: wk, enumerable: false });   // not a feature: never counted as one
    return u;
  }

  /* ---------------- context and lifecycle ---------------- */
  const POTTY_STAGES = ["not_started", "exploring", "both", "mostly_potty_day", "night_only", "no_diapers", "diaper_back"];
  // what each potty stage means for diapers by day and by night (shown in plain words; never "failure" or "regression")
  const DIAPER_USE = { not_started: ["yes", "yes"], exploring: ["yes", "yes"], both: ["yes", "yes"], mostly_potty_day: ["sometimes", "yes"], night_only: ["no", "yes"], no_diapers: ["no", "no"], diaper_back: ["yes", "yes"] };
  const isNight = h => h >= 19 || h < 7;
  // Chapter 0 ("Waiting for you"): a child is expected until a parent confirms the arrival. The due date passing never
  // switches anything, on any phone (GJ-R06). birthState says which of three states a child is in:
  //   "born"      a parent confirmed the arrival (the server's babies.birth_status), or a child added after its birth
  //   "expected"  added with "We're expecting" (the server's status, the family's word, or this phone's mark), or a date
  //               ahead with no word (a date ahead can only be a due date)
  //   "unknown"   neutral: the date has come and no parent has confirmed either way. Treated like chapter 0 (no newborn
  //               lanes, estimates, reminders, age or logging), but never shown as expecting with certainty.
  // `server`: babies.birth_status as the server sent it: "born" | "expected" | null (no parent's word yet). It decides.
  //   undefined: this copy of the row predates the column (an old phone copy). Then the family's word in the care profile
  //   ("birth.status"), this phone's mark and `created` (when the child was added) are used: a child added before its
  //   date was added as expected, so once that date has come with no word it is unknown, never born.
  // `marked`: this phone added the child with "We're expecting" and the word may not have reached the server yet.
  function birthState(dob, profile, today, { marked = false, server, created = null } = {}) {
    if (server === "born") return "born";
    if (server === "expected") return "expected";
    const s = pget(profile, "birth.status"), d = ymd(dob) ? String(dob).slice(0, 10) : null;
    if (server === undefined && s === "born") return "born";
    if (s === "expected" || marked) return "expected";
    if (!d) return server === null ? "unknown" : "born";
    if (d > toDay(today)) return "expected";
    if (server === null) return "unknown";
    const c = created && ymd(created) ? (/T/.test(String(created)) ? localDate(new Date(created)) : toDay(created)) : null;
    return c && c < d ? "unknown" : "born";   // no column on this copy: added before its date and no word → unknown
  }
  function expecting(dob, profile, today, opts = {}) { return birthState(dob, profile, today, opts) !== "born"; }
  function ctx({ dob, today, hour = 12, profile = {}, usage: us = {}, running = null, rules = [], gestWeeks = null, corrected = false, now = Date.now(), expecting: exp = null } = {}) {
    const p = migrate(profile), a0 = age(dob, today, { gestWeeks, corrected });
    const a = (exp === null ? expecting(dob, p, today) : !!exp) ? { ...a0, days: Math.min(a0.days, 0), weeks: 0, months: 0, years: 0, expecting: true } : { ...a0, expecting: false };
    return { dob, today: toDay(today), hour, now, age: a, months: a.months, chapter: chapterAt(a), profile: p, usage: us || {}, running: running || {}, rules: rules || [], night: isNight(hour) };
  }
  // a record in this feature after the family's decision (silent reactivation). It counts from the records this phone
  // holds, from the server's newest record of the feature (usage `last`), and from the reactivation kept in the shared
  // profile ("use.<feature>", the time of that record): a lane brought back by use never leaves again just because the
  // record aged out of a recent-record window (GJ-R01); only a newer explicit decision moves it out again.
  const usedSince = (c, f, key) => { const x = c.usage[f], t = pat(c.profile, key);
    return (!!x && x.lastAt !== null && x.lastAt > t) || (!!pget(c.profile, "use." + f) && pat(c.profile, "use." + f) > t); };
  const used = (c, f, days = 30) => { const x = c.usage[f]; return !!x && (days === Infinity ? x.ever : x.lastDays !== null && x.lastDays <= days); };
  const stage = c => { const s = pget(c.profile, "potty.stage"); return POTTY_STAGES.includes(s) ? s : null; };
  // the family's answer that decides each lane (besides "show.<feature>")
  const ANSWER_KEY = { breast: "feeding.breast", bottle: "feeding.bottle", cup: "feeding.cup", food: "feeding.food", diaper: "potty.stage", potty: "potty.stage" };
  // The family's own "show.<feature>" choice, while it is their newest word about that lane (GJ-R02): a later answer
  // ("No", "Not any more", "Usually no diapers", "Move out", or "Yes" after a move out) decides instead, so the newest
  // explicit decision always wins. A choice and an answer made together (Bring back) agree, and the choice counts.
  const overrideOf = (c, f) => { const v = pget(c.profile, "show." + f); if (!["primary", "secondary", "hidden"].includes(v)) return null;
    const ak = ANSWER_KEY[f]; return ak && pget(c.profile, ak) !== null && pat(c.profile, ak) > pat(c.profile, "show." + f) ? null : v; };

  // the usage keys that count as "logged in this lane" (sleep records are naps or night sleep)
  const USAGE_OF = { sleep: ["nap", "night"] };
  const usedLaneSince = (c, f, key) => (USAGE_OF[f] || [f]).some(u => usedSince(c, u, key)) || (!!pget(c.profile, "use." + f) && pat(c.profile, "use." + f) > pat(c.profile, key));
  // The decision that moved a lane out of daily view (or kept it in the + menu), if any: [key, time]
  function outDecision(f, c) {
    const o = overrideOf(c, f), v = pget(c.profile, ANSWER_KEY[f] || "-");
    if (o === "hidden") return "show." + f;
    if (o) return null;
    if (["breast", "bottle", "food"].includes(f) && ["past", "no"].includes(v)) return "feeding." + f;
    if (f === "cup" && v === "past") return "feeding.cup";
    if (f === "diaper" && v === "no_diapers") return "potty.stage";
    if (f === "potty" && v === "not_started") return "potty.stage";
    return null;
  }
  // The reactivations to keep in the shared profile (GJ-R01): for each lane the family moved out (or answered no / not
  // yet / not any more), a record after that decision is kept as "use.<feature>" with the time of the record. Nothing
  // else is written: it is the family's own use, newer than the older decision; a later explicit decision wins again.
  function useChanges(c) {
    if (c.age.expecting) return {};
    const out = {};
    for (const f of ["breast", "bottle", "cup", "food", "diaper", "potty", "sleep", "activity"]) {
      const key = outDecision(f, c); if (!key) continue; const t = pat(c.profile, key);
      const at = Math.max(...(USAGE_OF[f] || [f]).map(u => c.usage[u]?.lastAt || 0));
      if (at > t && !(pget(c.profile, "use." + f) && pat(c.profile, "use." + f) > t) && at <= c.now + 300000) out["use." + f] = { v: "yes", at: new Date(at).toISOString() };
    }
    return out;
  }
  // Where a feature sits for this child now. The family's own choice ("show.*") wins, with one exception: a lane the
  // family moved out comes back silently once they log in it again (or start its timer) after that decision.
  function prominence(f, c) {
    const o = overrideOf(c, f);
    if (o && !(o === "hidden" && (usedLaneSince(c, f, "show." + f) || (c.running || {})[f]))) return o;
    const def = FEATURES[f]; if (!def) return "secondary";
    if (def.always) return f === "medicine" ? "primary" : "secondary";
    const m = c.months, st = stage(c), run = c.running || {};
    switch (f) {
      // Milk methods never step back by age (Q5, Q6): only the family's "no" / "past" moves them, and logging again
      // brings them back silently.
      case "breast": case "bottle": { const v = pget(c.profile, "feeding." + f);
        if (run[f]) return "primary";
        if (v === "past") return usedSince(c, f, "feeding." + f) ? "primary" : "hidden";
        if (v === "no") return usedSince(c, f, "feeding." + f) ? "primary" : "secondary";
        return "primary"; }
      // Cup is a method (a chip in the feed form from 6 months); it becomes a lane only when the family chooses it (Q7)
      case "cup": { const v = pget(c.profile, "feeding.cup");
        if (v === "both" || v === "cup") return "primary";
        if (v === "past") return usedSince(c, "cup", "feeding.cup") ? "primary" : "hidden";
        return "secondary"; }
      // Food: brought forward from 6 completed months, or as soon as a food is logged (Q1); an addition to milk
      case "food": { const v = pget(c.profile, "feeding.food");
        if (v === "yes") return "primary";
        if (v === "no") return usedSince(c, "food", "feeding.food") ? "primary" : "secondary";
        if (v === "past") return usedSince(c, "food", "feeding.food") ? "primary" : "hidden";
        return m >= 6 || used(c, "food", Infinity) ? "primary" : "secondary"; }
      // Diaper: day and night separately; out of daily view only on the family's word; a diaper logged after that
      // decision brings it back
      case "diaper":
        if (st === "no_diapers") return usedSince(c, "diaper", "potty.stage") ? "primary" : "hidden";
        if (st === "night_only") return c.night ? "primary" : "secondary";   // a night diaper is expected use, not a change of mind
        return "primary";
      // Potty: prepared quietly in the + menu from 18 months (Q20); a lane once the family starts or logs a potty use
      // Quiet weeks never move it back out: only the family's word does (inactivity is never read as cessation).
      case "potty":
        if (st && st !== "not_started") return "primary";
        if (st === "not_started") return usedSince(c, "potty", "potty.stage") ? "primary" : "secondary";
        return used(c, "potty", Infinity) ? "primary" : "secondary";
      case "sleep": case "activity": return "primary";
      default: return "secondary";
    }
  }
  // Lifecycle (one word per feature for this child), used by the settings page, the timeline and the docs.
  function state(f, c) {
    const def = FEATURES[f]; if (!def) return "available"; if (def.always) return "always";
    const pr = prominence(f, c), o = overrideOf(c, f), restored = (o === "primary" && c.profile["show." + f] && hadHidden(c, f)) || (o === "hidden" && pr !== "hidden");
    if (restored || (!o && pr === "primary" && backByUse(f, c))) return "reactivated";
    if (pr === "hidden") return "historical";
    const st = stage(c);
    if ((f === "diaper" || f === "potty") && ["exploring", "both", "mostly_potty_day"].includes(st)) return "transitioning";
    if (f === "diaper" && st === "night_only") return "occasional";
    if (f === "diaper" && st === "diaper_back") return "reactivated";
    if ((f === "bottle" || f === "cup") && pget(c.profile, "feeding.cup") === "both") return "transitioning";
    if (f === "bottle" && pget(c.profile, "feeding.cup") === "cup") return "occasional";
    if (pr === "primary") return used(c, f === "sleep" ? "night" : f, 30) || pget(c.profile, "feeding." + f) === "yes" ? "active" : "introduced";
    // prepared ahead of its window, or (Potty) prepared quietly in the + menu from its month on, while the family
    // hasn't answered about it (GJ-R05: "upcoming" is reachable for every feature with a prepare month)
    const ak = ANSWER_KEY[f], undecided = !ak || pget(c.profile, ak) === null;
    if (def.prepareM !== undefined && c.months >= def.prepareM && undecided && (c.months < (def.window?.[0] ?? 0) || f === "potty")) return "upcoming";
    return "available";
  }
  // a lane the family's answer had moved out (or kept in the + menu) and a record after that answer brought back
  function backByUse(f, c) {
    const v = pget(c.profile, ANSWER_KEY[f] || "-");
    if (["breast", "bottle", "food"].includes(f)) return ["past", "no"].includes(v) && usedSince(c, f, "feeding." + f);
    if (f === "cup") return v === "past" && usedSince(c, "cup", "feeding.cup");
    if (f === "diaper") return v === "no_diapers" && usedSince(c, "diaper", "potty.stage");
    if (f === "potty") return v === "not_started" && usedSince(c, "potty", "potty.stage");
    return false;
  }
  // a feature the family moved out and later brought back (the profile keeps a "was hidden" marker with its time)
  const hadHidden = (c, f) => !!pget(c.profile, "was_hidden." + f);

  /* ---------------- the layout of the real screens ---------------- */
  // Chapter 0: nothing to log before the birth. No lanes, no + menu kinds, no Helper tiles, no optional estimates.
  const EXPECTING_LAYOUT = () => ({ expecting: true, lanes: [], sheetTop: [], sheetMore: [], restorable: [], toddlerDay: false, foodLeads: false, toiletTile: "diaper", helper: [], feedChoices: [],
    reminders: { feed_estimate: false, diaper_estimate: false }, naps: true, breastDetail: "sides", cupChip: false, foodNotice: false });
  function layout(c) {
    if (c.age.expecting) return EXPECTING_LAYOUT();
    const pr = f => prominence(f, c), st = stage(c);
    const foodLeads = pr("food") === "primary" && c.months >= 12;                  // meals forward later, never instead of milk
    const pottyFirst = ["mostly_potty_day", "night_only", "no_diapers"].includes(st);
    const toilet = pottyFirst ? ["potty", "diaper"] : ["diaper", "potty"];
    const milk = pget(c.profile, "feeding.cup") === "cup" ? ["breast", "cup", "bottle"] : ["breast", "bottle", "cup"];
    const order = foodLeads ? ["food", ...milk, ...toilet, "sleep", "activity", "medicine"] : [...milk, "food", ...toilet, "sleep", "activity", "medicine"];
    const lanes = order.filter(f => pr(f) === "primary");
    // the + menu: the stable top row stays (Feed, Diaper, Sleep, Activity, Medicine, Task); a feature the family moved
    // out of daily view goes to "brought back any time"; the other kinds are ordered by what this chapter brings forward
    const kinds = ["food", "potty", "bath", "growth", "health", "vaccine", "note"];
    const fOf = k => KIND_FEATURE[k] || k, ch = c.chapter, nx = nextChapter(c.age, c.dob, c.today);
    const prep = nx && nx.chapter.prepare && nx.inDays > 0 && nx.inDays <= nx.chapter.prepare.leadDays ? [...nx.chapter.prepare.forward] : [];
    // Potty's quiet preparation (no message): from 18 months, while Potty is not a lane, it leads the + menu kinds that
    // are not Quick log lanes (so it comes before Food whenever Food is not a lane). A kind that is already a lane (Food
    // from 6 months or once logged) keeps its place ahead of it, in lane order, so the menu matches Today.
    if (c.months >= FEATURES.potty.prepareM && pr("potty") !== "primary") prep.unshift("potty");
    const fw = [...prep, ...(ch.forward || [])], bk = ch.back || [];
    const rank = k => { const f = fOf(k); if (pr(f) === "primary" && (f === "food" || f === "potty")) return lanes.indexOf(f);
      const x = fw.includes(k) ? fw.indexOf(k) : fw.includes(f) ? fw.indexOf(f) : -1; if (x >= 0) return 100 + x;
      const y = bk.includes(k) ? bk.indexOf(k) : bk.includes(f) ? bk.indexOf(f) : -1; return y >= 0 ? 300 + y : 200; };
    const sheetMore = kinds.map((k, i) => [k, i]).filter(([k]) => pr(fOf(k)) !== "hidden").sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
    // a child who drinks from a cup keeps a Feed / drink entry even when Breast and Bottle are moved out (B-16)
    const cupInUse = pr("cup") === "primary" || (pr("cup") !== "hidden" && used(c, "cup", Infinity));
    const sheetTop = ["feed", "diaper", "sleep", "activity", "medicine", "task"].filter(t => t === "feed" ? !(pr("breast") === "hidden" && pr("bottle") === "hidden" && !cupInUse) : t === "diaper" ? pr("diaper") !== "hidden" : true);
    const restorable = Object.keys(FEATURES).filter(f => !FEATURES[f].always && pr(f) === "hidden");
    // Today: the first tile follows the day's main record; the toilet tile follows the family's diaper use by day/night
    const toddlerDay = foodLeads && !c.running.breast && !c.running.bottle;
    const toiletTile = pr("diaper") === "primary" ? "diaper" : "potty";
    // Helper Mode: only what is relevant for this child (and the person's role is checked by the app and the server)
    const feedChoices = ["bottle", "breast", "cup"].filter(f => pr(f) === "primary" || (f === "cup" && cupInUse));
    const helper = [
      ...(feedChoices.length ? ["feed"] : []),
      ...(pr("food") === "primary" ? ["food"] : []),
      ...(pottyFirst ? ["potty", "diaper"] : ["diaper", "potty"]).filter(f => pr(f) === "primary"),
      "sleep", "medicine"];
    return { lanes, sheetTop, sheetMore, restorable, toddlerDay, foodLeads, toiletTile, helper, feedChoices: feedChoices.length ? feedChoices : ["bottle"],   // Helper order as before: Bottle, then Breastfeeding
      reminders: { feed_estimate: reminderOn("feed_estimate", c), diaper_estimate: reminderOn("diaper_estimate", c) },
      naps: pget(c.profile, "sleep.naps") !== "no", breastDetail: pget(c.profile, "breast.detail") || "sides",
      cupChip: c.months >= 6 || used(c, "cup", Infinity) || pr("cup") === "primary",
      foodNotice: c.months < 6 };   // the food form's existing "check with your paediatrician" line (English until reviewed)
  }
  // Optional estimate reminders change ONLY on the family's explicit reminder answer ("reminder.<id>" on / off), from a
  // question or the setting that says it changes reminders. Nothing else switches them: not age, not a quiet gap, not a
  // feeding or potty answer, not moving a lane out. The server (public.care_reminder_state) follows the same rule, so
  // the phone and the notifications always agree.
  function reminderOn(id, c) {
    if (c.age.expecting) return false;   // nothing is estimated before the birth
    const v = pget(c.profile, "reminder." + id); if (v === "on") return true; if (v === "off") return false;
    return id === "feed_estimate" || id === "diaper_estimate";
  }
  // Is the estimate still useful by the family's own choices? When it no longer looks useful (no milk lane in daily
  // view; diapers night-only, no longer used, or moved out) and the family has not decided, the app ASKS about the
  // reminder (questions `feed_reminders` / `diaper_reminders`); it never turns it off by itself.
  function reminderUseful(id, c) {
    if (id === "feed_estimate") return ["breast", "bottle"].some(f => prominence(f, c) === "primary");
    if (id === "diaper_estimate") return prominence("diaper", c) !== "hidden" && !["night_only", "no_diapers"].includes(stage(c));
    return false;
  }
  const reminderUndecided = (id, c) => !["on", "off"].includes(pget(c.profile, "reminder." + id));
  // milk feeds recorded lately (breast or bottle; a cup or a drink is not a feed for the estimate)
  const milkLogged = c => ((c.usage.breast?.n14 || 0) + (c.usage.bottle?.n14 || 0)) >= 3;

  /* ---------------- transitions: gentle questions, one at a time, never repeated against the family's wish ---------------- */
  // cooldown: after "Not now" the question rests this many days. "Don't suggest this again" ends it for this child.
  const SUGGESTIONS = [
    // A family choice made an optional estimate look unneeded: ask about the REMINDER itself, by name. Until they answer,
    // the reminder stays exactly as it was (on the phone and on the server).
    { id: "diaper_reminders", feature: "diaper", cooldown: 30, reminder: "diaper_estimate",
      when: c => reminderUndecided("diaper_estimate", c) && !reminderUseful("diaper_estimate", c),
      actions: [["keep", { "reminder.diaper_estimate": "on" }], ["off", { "reminder.diaper_estimate": "off" }], ["later", null]] },
    { id: "feed_reminders", feature: "bottle", cooldown: 30, reminder: "feed_estimate",
      when: c => reminderUndecided("feed_estimate", c) && !reminderUseful("feed_estimate", c),
      actions: [["keep", { "reminder.feed_estimate": "on" }], ["off", { "reminder.feed_estimate": "off" }], ["later", null]] },
    { id: "feeding_methods", feature: "breast", cooldown: 21,
      when: c => c.months < 3 && !pget(c.profile, "feeding.breast") && !pget(c.profile, "feeding.bottle") && ((c.usage.breast?.n14 || 0) + (c.usage.bottle?.n14 || 0)) >= 3,
      // "Breastfeeding" (at the breast) never removes Bottle: expressed milk is often given by bottle (B-26)
      actions: [["breast", { "feeding.breast": "yes" }], ["bottle", { "feeding.breast": "no", "feeding.bottle": "yes" }], ["both", { "feeding.breast": "yes", "feeding.bottle": "yes" }], ["later", null]],
      // what the records already suggest: the card confirms it instead of asking from scratch (D-19)
      guess: c => { const b = c.usage.breast?.n14 || 0, o = c.usage.bottle?.n14 || 0; return b && o ? "both" : b ? "breast" : o ? "bottle" : null; } },
    // usage signal only (the family records cup drinks alongside bottles); never asked by age, never advice (Q6, Q7)
    { id: "cup_check", feature: "cup", cooldown: 30,
      when: c => !pget(c.profile, "feeding.cup") && used(c, "cup", 14) && used(c, "bottle", 14),
      actions: [["both", { "feeding.cup": "both" }], ["cup", { "feeding.cup": "cup" }], ["bottle", { "feeding.cup": "bottle" }], ["later", null]] },
    // the family logged a potty use: Potty is in Quick log beside Diaper; one question about it, never advice
    { id: "potty_start", feature: "potty", cooldown: 30,
      when: c => !stage(c) && used(c, "potty", 14) && (c.usage.potty?.n14 || 0) < 10,
      actions: [["both", { "potty.stage": "both" }], ["exploring", { "potty.stage": "exploring" }], ["later", null], ["never", "dismiss"]] },
    // many potty entries and few diaper entries: ask (never conclude)
    { id: "potty_progress", feature: "potty", cooldown: 21,
      when: c => { const p = c.usage.potty?.n14 || 0, d = c.usage.diaper?.n14 || 0, st = stage(c);
        return (!st || ["exploring", "both", "not_started"].includes(st)) && p >= 10 && d * 3 <= p; },
      actions: [["night_only", { "potty.stage": "night_only" }], ["mostly_day", { "potty.stage": "mostly_potty_day" }], ["both", { "potty.stage": "both" }], ["never", "dismiss"]] },
    // a feature the family used to record, quiet for a while, while they keep logging other things: ask whether it
    // should stay in Quick log (the answer "keep" is as welcome as "move")
    { id: "breast_quiet", feature: "breast", cooldown: 45,
      when: c => c.months >= 6 && !pget(c.profile, "feeding.breast") && prominence("breast", c) === "primary" && !c.running.breast && used(c, "breast", Infinity) && !used(c, "breast", 21) && activeLogger(c) && steadyLogger(c),
      actions: [["keep", { "feeding.breast": "yes" }], ["move", { "feeding.breast": "past" }], ["never", "dismiss"]] },
    { id: "naps_check", feature: "sleep", cooldown: 30,
      when: c => c.months >= 24 && !pget(c.profile, "sleep.naps") && (c.usage.night?.n14 || 0) >= 7 && !used(c, "nap", 14) && used(c, "nap", Infinity),
      actions: [["still", { "sleep.naps": "yes" }], ["no_naps", { "sleep.naps": "no" }], ["later", null]] },
    // last in line (a care question from the family's own records comes first). From 12 completed months: keep feed
    // time estimates? Asked only while the estimates are in use and the family actively logs milk feeds (never of a
    // rarely-logging family); never decided by age; nothing changes until answered
    { id: "feed_estimates", feature: "bottle", cooldown: 30, reminder: "feed_estimate",
      when: c => c.months >= 12 && reminderUndecided("feed_estimate", c) && reminderOn("feed_estimate", c) && reminderUseful("feed_estimate", c) && milkLogged(c) && activeLogger(c),
      actions: [["keep", { "reminder.feed_estimate": "on" }], ["off", { "reminder.feed_estimate": "off" }], ["later", null], ["never", "dismiss"]] },
  ];
  const activeLogger = c => Object.entries(c.usage).filter(([f]) => f !== "breast").reduce((n, [, x]) => n + (x.n14 || 0), 0) >= 20;
  // the family logged in each of the last three weeks: a quiet lane is then a pattern, not the family's own absence
  // (never asked on the first days back after a long silence; GJ-R04)
  const steadyLogger = c => Array.isArray(c.usage.weeks) && c.usage.weeks.length === 3 && c.usage.weeks.every(Boolean);
  function suggestState(c, id, cooldown) {
    const v = pget(c.profile, "suggest." + id), at = pat(c.profile, "suggest." + id);
    if (v === "dismissed" || v === "done") return "closed";
    if (v === "deferred" && c.now - at < cooldown * 86400000) return "resting";
    return "open";
  }
  // The questions to offer now, most relevant first (the app shows only the first; "no repeated asks").
  const suggestions = c => c.age.expecting ? [] : SUGGESTIONS.filter(s => suggestState(c, s.id, s.cooldown) === "open" && s.when(c)).map(s => ({ id: s.id, feature: s.feature, reminder: s.reminder || null, guess: s.guess ? s.guess(c) : null, actions: s.actions.map(a => a[0]) }));
  // The care-profile changes an answer means (always including the answer itself, so it is never asked again too soon)
  function answer(id, action, now = new Date().toISOString()) {
    const s = SUGGESTIONS.find(x => x.id === id); if (!s) return null;
    const a = s.actions.find(x => x[0] === action); if (!a) return null;
    const ch = { ["suggest." + id]: a[1] === "dismiss" ? "dismissed" : a[1] === null ? "deferred" : "done" };
    if (a[1] && typeof a[1] === "object") Object.assign(ch, a[1]);
    return ch;
  }
  // Changes that move a feature in or out of daily view (keeps a marker so "reactivated" can be told apart)
  function showChanges(f, where, c) {
    const ch = { ["show." + f]: where };
    if (where === "hidden") ch["was_hidden." + f] = "yes";
    // bringing back a feature that a feeding or potty answer had moved out also lifts that answer
    if (where === "primary" && ["breast", "bottle", "food"].includes(f) && pget(c.profile, "feeding." + f) === "past") ch["feeding." + f] = "yes";
    if (where === "primary" && f === "diaper" && ["no_diapers", "night_only"].includes(stage(c))) { ch["potty.stage"] = "diaper_back"; ch["was_hidden.diaper"] = "yes"; }
    return ch;
  }
  // Apply a set of changes to a profile locally (the same rule as the server's set_care_profile)
  const apply = (p, changes, at = new Date().toISOString(), by = null) => Object.entries(changes || {}).reduce((o, [k, v]) => pset(o, k, v, at, by), p || {});

  /* ---------------- growing-up timeline: firsts from records, and only family-confirmed transitions ---------------- */
  // firsts: { feed, food, word, potty, cup } ISO times of the first records; never the "last" of anything.
  function timeline(dob, profile, firsts = {}, today, birth = {}) {
    const ev = [], p = profile || {};
    if (expecting(dob, p, today, birth)) return ev;   // before the family confirms the arrival there is no timeline yet
    if (ymd(dob)) ev.push({ at: dob, type: "born" });
    for (const c of CHAPTERS) { if (c.fromM === null || c.preview) continue; const s = chapterStart(c, dob); if (s && s <= toDay(today)) ev.push({ at: s, type: "chapter", chapter: c.n, name: c.name }); }
    for (const [k, at] of Object.entries(firsts)) if (at) ev.push({ at: toDay(at), type: "first", what: k });
    const confirmed = { "feeding.food": ["yes"], "feeding.cup": ["both", "cup"], "potty.stage": ["exploring", "both", "mostly_potty_day", "night_only", "no_diapers"], "sleep.naps": ["no"] };
    for (const [k, vals] of Object.entries(confirmed)) { const v = pget(p, k); if (vals.includes(v) && p[k].at) ev.push({ at: toDay(p[k].at), type: "confirmed", key: k, value: v }); }
    return ev.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  }

  // Milestones: much earlier unticked skills fold into "Earlier skills" for older children (never listed as missed)
  const earlierCutoff = months => months - 6;
  // Routine's daily suggestions by age group (pure): which groups apply to this child now
  const AGE_GROUPS = [["0-3m", 3], ["3-6m", 6], ["6-12m", 12], ["1-2y", 24], ["2-3y", 36], ["3-5y", 61]];
  const ageGroupKey = months => (AGE_GROUPS.find(g => months < g[1]) || AGE_GROUPS[AGE_GROUPS.length - 1])[0];
  // a daily suggestion that belongs to a feature the family moved out (e.g. potty practice when potty is hidden) is skipped
  // Potty practice is never suggested by age alone: only once the family itself said the potty is in use (B-05).
  const suggestionFits = (key, c) => key !== "potty" || (prominence("potty", c) !== "hidden" && ["exploring", "both", "mostly_potty_day"].includes(stage(c)));
  const heldCount = () => CHAPTERS.reduce((n, c) => n + c.introduce.filter(i => i.review).length + (c.prepare ? c.prepare.introduce.filter(i => i.review).length : 0), 0);

  root.GJ = { version: VERSION, profileVersion: PROFILE_VERSION, chapters: CHAPTERS, features: FEATURES, reminders: REMINDERS, neverOptional: NEVER_OPTIONAL,
    suggestionsConfig: SUGGESTIONS, pottyStages: POTTY_STAGES, diaperUse: s => DIAPER_USE[s] || DIAPER_USE.not_started,
    localDate, addMonths, addDays, monthsBetween, age, expecting, birthState, chapterAt, chapterStart, nextChapter, chapterIntro, visible, legacySeen: LEGACY_SEEN,
    pget, pset, merge, migrate, apply, keyOk: k => KEY_RE.test(k), featureOf: FEATURE_OF, usage, ctx, prominence, state, layout, reminderOn, reminderUseful,
    suggestions, answer, showChanges, useChanges, timeline, earlierCutoff, ageGroupKey, suggestionFits, heldCount, isNight };
})(typeof window !== "undefined" ? window : globalThis);
