/* lifestage.js: the Growing Journey engine (D-029: prepare before a transition, explain when relevant, then quietly adapt).
 * One versioned configuration of chapters by age. A chapter never removes anything: it only changes what is brought
 * forward, what is introduced (with a plain reason) and what steps back. Ages are guides, never deadlines.
 * Content rules:
 *   - "product" copy explains what a feature does; it can show now.
 *   - "guidance" copy says something developmental, nutritional or clinical about the age; it is HELD (review: true)
 *     until a paediatrician approves it (clinical register CR-L*), and the engine never shows held copy.
 * Age basis: corrected age when gestational age at birth is known (approach pending clinical review E1), else birth date.
 *   LifeStage.chapter(days) · LifeStage.upcoming(days, withinDays) · LifeStage.visible(item) · LifeStage.version
 */
(function () {
  const CONFIG = {
    version: "2026-11-30.1",
    chapters: [
      { id: "newborn", fromDay: 0, toDay: 30, name: { en: "The first weeks", hi: "पहले कुछ हफ़्ते" },
        forward: ["feeding", "diaper", "sleep", "handover"], back: ["food", "potty", "words"],
        introduce: [
          { feature: "handover", kind: "product", text: { en: "Taking turns? 'Since you last checked' shows what the other parent logged while you rested.", hi: "बारी-बारी से देखभाल कर रहे हैं? 'Since you last checked' में दिखता है कि आपके आराम के दौरान दूसरे माता-पिता ने क्या रिकॉर्ड किया।" } },
          { feature: "recovery", kind: "guidance", review: true, text: { en: "(held) Notes on parents' recovery in the first weeks", hi: "(held)" } } ] },
      { id: "early", fromDay: 30, toDay: 90, name: { en: "Settling in", hi: "एक-दूसरे को समझना" },
        forward: ["sleep", "feeding", "play_ideas"], back: ["food", "potty"],
        introduce: [
          { feature: "play_ideas", kind: "product", text: { en: "Play ideas: short activities by age, and 'Done it' keeps a gentle record of what you tried.", hi: "खेल के आइडिया: उम्र के हिसाब से छोटी-छोटी गतिविधियाँ। जो आज़माया, उसे 'Done it' दबाकर रिकॉर्ड करें।" } },
          { feature: "milestones", kind: "product", text: { en: "Milestones: record new moments when they happen. Every child has their own pace, and the app sets no deadline for ticking them.", hi: "बढ़ते बच्चे की छोटी-छोटी उपलब्धियाँ: जब कोई नया पल आए, उसे रिकॉर्ड करें। हर बच्चे की अपनी रफ़्तार होती है। ऐप में इन्हें पूरा करने की कोई समय-सीमा नहीं है।" } },
          { feature: "awake_windows", kind: "guidance", review: true, text: { en: "(held) Typical awake windows at this age", hi: "(held)" } } ] },
      { id: "approaching_solids", fromDay: 150, toDay: 183, name: { en: "Getting ready for first foods", hi: "नए स्वादों की तैयारी" },
        forward: ["feeding", "sleep", "food"], back: [],
        introduce: [
          { feature: "food", kind: "product", text: { en: "The food tracker is ready whenever your paediatrician says it's time: log each new food, how it went and any reaction.", hi: "जब बच्चों के डॉक्टर कहें कि नया खाना शुरू करने का समय है, तब फ़ूड ट्रैकर में हर नया खाना, बच्चे का अनुभव और कोई भी प्रतिक्रिया रिकॉर्ड करें।" } },
          { feature: "doctor_questions", kind: "product", text: { en: "Doctor visit coming up? Add questions in Visits so you don't forget them.", hi: "डॉक्टर के पास जाना है? Visits में अपने सवाल लिख लें, ताकि भूलें नहीं।" } },
          { feature: "first_foods_timing", kind: "guidance", review: true, text: { en: "(held) When and how to start solids", hi: "(held)" } } ] },
      { id: "explorer", fromDay: 183, toDay: 365, name: { en: "Little explorer", hi: "नन्हा खोजी" },
        forward: ["food", "growth", "milestones"], back: ["potty"],
        introduce: [
          { feature: "food", kind: "product", text: { en: "Food log: each new food, how it went and any reaction, so you and your paediatrician can look back together.", hi: "खाने की एंट्री: हर नया खाना, कैसा रहा और कोई प्रतिक्रिया, ताकि आप और डॉक्टर साथ में देख सकें।" } },
          { feature: "memories", kind: "product", text: { en: "Firsts come fast now. Memories keeps a photo and a line for each one.", hi: "अब पहली-पहली बातें जल्दी आती हैं। Memories में हर एक के लिए फ़ोटो और एक लाइन रखें।" } },
          { feature: "mobility_guidance", kind: "guidance", review: true, text: { en: "(held) Crawling, standing and home safety", hi: "(held)" } } ] },
      { id: "toddler", fromDay: 365, toDay: 1096, name: { en: "Toddler days", hi: "नन्हे क़दम" },
        forward: ["food", "words", "potty", "sleep"], back: ["breast"],
        introduce: [
          { feature: "words", kind: "product", text: { en: "Words: note each new word as it comes. It's a lovely record, not a test.", hi: "शब्द: हर नया शब्द लिखते जाइए। यह एक प्यारा रिकॉर्ड है, कोई परीक्षा नहीं।" } },
          { feature: "potty", kind: "product", text: { en: "Potty log is there whenever your family starts; it keeps the count without any pressure.", hi: "जब भी आपका परिवार शुरू करे, पॉटी की एंट्री तैयार है; बिना किसी दबाव के गिनती रखती है।" } },
          { feature: "toilet_readiness", kind: "guidance", review: true, text: { en: "(held) Signs of toilet readiness", hi: "(held)" } },
          { feature: "language_guidance", kind: "guidance", review: true, text: { en: "(held) Language development by age", hi: "(held)" } } ] },
    ],
  };
  const chapter = days => CONFIG.chapters.find(c => days >= c.fromDay && days < c.toDay) || null;
  // the next chapter that starts within `within` days (for the "what's changing" preview, C)
  const upcoming = (days, within = 7) => CONFIG.chapters.find(c => c.fromDay > days && c.fromDay - days <= within) || null;
  const visible = item => !(item && item.review);   // held guidance never shows
  const ageDays = (dob, gestWeeks, at = new Date()) => {
    const d = Math.floor((at - new Date(dob + "T00:00:00")) / 86400000);
    return gestWeeks && gestWeeks < 37 && window.LIFESTAGE_CORRECTED_AGE === true ? d - (40 - gestWeeks) * 7 : d;   // corrected age off until review E1
  };
  // Quiet adaptation (A): order a list of kinds for this age; the chapter's 'forward' first, its 'back' last; nothing removed.
  // Between chapters the most recent chapter applies.
  const current = days => chapter(days) || [...CONFIG.chapters].reverse().find(c => days >= c.fromDay) || CONFIG.chapters[0];
  const order = (kinds, days) => { const c = current(days), f = c.forward || [], bk = c.back || [];
    const rank = k => f.includes(k) ? f.indexOf(k) : bk.includes(k) ? 1000 + bk.indexOf(k) : 100;
    return kinds.map((k, i) => [k, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]); };
  window.LifeStage = { version: CONFIG.version, config: CONFIG, chapter, upcoming, visible, ageDays, current, order,
    heldCount: () => CONFIG.chapters.reduce((n, c) => n + c.introduce.filter(i => i.review).length, 0) };
})();
