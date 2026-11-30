/* i18n.js: Kangabooh's translation layer (English, Hindi). Strings live here by key, never in screen code, so a screen
 * moves to the layer one string at a time. Standard: docs/kangaboo/localization-standard.md.
 * Hindi: reviewed by the owner on 29 Nov 2026 (78 strings: 26 accepted, 39 changed, 13 functional questions resolved in
 * code); new keys added after that review are marked "new" and go to the next review sheet.
 *   I18N.t("logged", { what: I18N.t("feed"), who: "Aarav" })   ·   I18N.set("hi")   ·   I18N.lang
 *   I18N.ago(ms) gives "2 h 5 min ago" / "2 घंटे 5 मिनट पहले"
 * Rules baked in: wording describes RECORDS ("entry", "recorded"), never care itself; no state is asserted that the
 * records don't show (unknown is said as unknown); sync is stated as it is (saved on this phone vs synced).
 * Unknown keys fall back to English, then to the key itself, so a missing translation never breaks a screen.
 */
(function () {
  const D = {
    en: {
      helper_title: "Today's care", for_who: "For whom?", feed: "Feed", diaper: "Diaper", sleep: "Sleep", wake: "Woke up", medicine: "Medicine",
      start_sleep: "Fell asleep", stop_sleep: "Woke up", sleeping_for: "Asleep for {t} (timer running)",
      logged: "{what} recorded for {who}", undo: "Remove entry", undone: "Entry removed", last_fed: "Last feed recorded {t}", last_diaper: "Last diaper change recorded {t}", none_yet: "No entries yet today",
      ago: "{t} ago", just_now: "just now", h: "h", min: "min",
      call_parent: "Call {name}", parents_note: "Note from {name}", dose_due: "{med} · scheduled {time}", given: "Dose recorded", not_given: "No dose recorded yet",
      only_scheduled: "Only doses the parents scheduled appear here.", already_given: "Dose recorded by {who} at {time}", next_up: "After this",
      board_title: "Family care", today: "Today", feeds_n: "{n} feeds recorded", diapers_n: "{n} diaper changes recorded", note_for_parents: "Note for parents", send: "Send", note_sent: "Note sent",
      lang: "भाषा: हिंदी", lens_title: "Today's care", only_your: "In your care: {names}", wet: "Wet", dirty: "Poop", both: "Both",
      what_kind: "What kind?", what_feed: "How was the feed given?", what_diaper: "What was in the diaper?", bottle: "Bottle", breast: "Breastfeeding (direct)", ml: "ml", done: "Done", tap_again: "Tap again to confirm",
      helper_view: "Simple care mode", helper_view_help: "Big buttons for feeds, diapers, sleep and scheduled medicine, plus the parents' notes. You can open the full app at any time.",
      full_app: "Open the full app", lang_toggle: "हिंदी", lang_action: "Switch to Hindi", poop: "Poop", wet_poop: "Wet and poop", start_sleep_btn: "Fell asleep", sleeping_now: "Asleep (timer running)",
      no_doses: "No doses are scheduled right now.", note_from: "{name} · {time}", no_note: "No note from the parents right now.",
      handover_title: "Update the parents", handover_place: "How was today? Anything to tell them?", handover_sent: "Sent to the parents",
      today_by_you: "You recorded today: {list}", call: "Call", nothing_logged: "You haven't added any entries today", view_only_helper: "You can see {name}'s care records. Adding entries isn't part of your access.",
      saved_for: "Entry added for {who}", choose_child: "Who are you looking after now?", back: "Back", given_by_you: "Medicine given · record it",
      // new (after the 29 Nov review)
      no_feed_yet: "No feed recorded yet", sync_pending: "Saved on this phone · waiting to sync", synced: "Synced", sync_failed: "Couldn't sync", check_entry: "Check this entry",
      sleep_unknown: "No recent sleep record", woke_recorded: "Wake-up recorded {t}",
      dose_remove: "Remove this dose record", dose_remove_title: "Remove the record of this dose?",
      dose_remove_body: "This removes the record only. It doesn't undo any medicine already given. The dose will show as not recorded again, which does not mean it should be given again. If the medicine was given, keep the record.",
      dose_remove_ok: "Remove record", dose_remove_keep: "Keep record", dose_removed: "Dose record removed. Before giving this medicine, check it wasn't already given.",
      note_today: "For today only", note_ongoing: "Until I change it", note_ack: "Got it", note_seen_by: "Seen by {name} · {time}", note_not_seen: "Not seen yet",
      send_offline: "Not sent: no internet. Your note is still here.", note_replaces: "A new note replaces the earlier one.",
      // Today (round 2, new)
      right_now: "Right now", today_fed: "Last feed", today_woke: "Wake-up", today_sleeping: "Sleeping", today_feeding: "Feeding", ago_word: "ago", tap_to_add: "Tap to add",
      rn_asleep: "Asleep", rn_feeding: "Feeding", rn_awake_for: "Wake-up recorded {t} ago", rn_fed_ago: "Last feed recorded {t} ago", rn_hello: "Hello, {name}", rn_since: "Since {time}", rn_fed_at: "last feed {time}",
      rn_started: "Started {time}", rn_by: "by {who}", rn_last_feed: "Last feed recorded {when}", rn_side_next: "{side} side next", side_left: "left", side_right: "right",
      rn_first: "Tap + below to add your first moment.", rn_no_sleep: "No recent sleep record", coming_up: "Coming up for {name}", language: "Language", rn_started_by: "Started {time} by {who}", dose_reason_q: "Why remove this record?", dose_reason_mistake: "Recorded by mistake", dose_reason_wrong_child: "Recorded for the wrong child", dose_reason_wrong_time: "Wrong time recorded", dose_reason_not_given: "The dose wasn't given", you_word: "you", days_n: "{n} d",
      // Quick Log and the log form shell (L-3, new)
      qm_title: "Tuck it in", qm_sub: "Add to {name}'s day", qa_feed: "Feed", qa_activity: "Activity", qa_task: "Task", more_to_log: "More to log",
      k_food: "Food", k_potty: "Potty", k_bath: "Bath", k_growth: "Growth", k_health: "Health", k_vaccine: "Vaccine", k_note: "Memory", k_activity: "Activity", k_feeding: "Feeding", k_diaper: "Diaper", k_sleep: "Sleep", k_medicine: "Medicine",
      speak_log: "Speak a log", speak_sub: "Say it, check it, save it",
      log_feeding: "Log a feed", log_food: "Log a meal", log_diaper: "Log a diaper change", log_potty: "Log potty time", log_sleep: "Log a sleep", log_bath: "Log a bath", log_medicine: "Log a medicine", log_health: "Log a health check", log_growth: "Log a measurement", log_vaccine: "Log a vaccine", log_note: "Save a memory", log_activity: "Log an activity",
      for_name: "for {name}", save: "Save", when: "When", now: "Now", min_ago: "{n} min ago", hr_ago: "1 hr ago", add_note: "＋ Add a note", note_place: "Anything else to remember…",
      also_for: "Also for", also_for_help: "Saved as a separate entry for each child.", optional: "optional", saved_for_list: "Saved for {list} ♡", close_no_save: "Close without saving",
    },
    hi: {
      helper_title: "आज की देखभाल", for_who: "किसके लिए?", feed: "दूध", diaper: "डायपर", sleep: "नींद", wake: "जाग गया", wake_f: "जाग गई", medicine: "दवा",
      start_sleep: "सो गया", start_sleep_f: "सो गई", stop_sleep: "जाग गया", stop_sleep_f: "जाग गई",
      sleeping_for: "{t} से सो रहा है (टाइमर चल रहा है)", sleeping_for_f: "{t} से सो रही है (टाइमर चल रहा है)",
      logged: "{who} — {what} की एंट्री हो गई", undo: "एंट्री हटाएँ", undone: "एंट्री हटा दी", last_fed: "दूध पिलाने का आख़िरी रिकॉर्ड: {t}", last_diaper: "डायपर बदलने का आख़िरी रिकॉर्ड: {t}", none_yet: "आज अभी तक कोई एंट्री नहीं",
      ago: "{t} पहले", just_now: "अभी", h: "घंटे", min: "मिनट",
      call_parent: "{name} को फ़ोन करें", parents_note: "{name} का संदेश", dose_due: "{med} · तय समय: {time}", given: "दवा देने की एंट्री है", not_given: "दवा देने की एंट्री नहीं है",
      only_scheduled: "यहाँ सिर्फ़ माता-पिता की तय की हुई खुराकें दिखती हैं।", already_given: "{who} ने {time} पर दवा देने की एंट्री की", next_up: "इसके बाद",
      board_title: "परिवार की देखभाल", today: "आज", feeds_n: "दूध की {n} एंट्री", diapers_n: "डायपर बदलने की {n} एंट्री", note_for_parents: "माता-पिता के लिए संदेश", send: "भेजें", note_sent: "संदेश भेज दिया",
      lang: "Language: English", lens_title: "आज की देखभाल", only_your: "आपकी देखभाल में: {names}", wet: "गीला", dirty: "पॉटी", both: "दोनों",
      what_kind: "किस तरह का?", what_feed: "दूध कैसे पिलाया?", what_diaper: "डायपर कैसा था?", bottle: "बोतल", breast: "माँ का दूध (सीधे)", ml: "ml", done: "हो गया", tap_again: "पक्का करने के लिए फिर दबाएँ",
      helper_view: "आसान देखभाल मोड", helper_view_help: "दूध, डायपर, नींद और तय की हुई दवा के लिए बड़े बटन। साथ में माता-पिता के संदेश। चाहें तो कभी भी पूरा ऐप खोल सकते हैं।",
      full_app: "पूरा ऐप खोलें", lang_toggle: "English", lang_action: "अंग्रेज़ी में बदलें", poop: "गंदा", wet_poop: "गीला और गंदा", start_sleep_btn: "सो गया", start_sleep_btn_f: "सो गई",
      sleeping_now: "अभी सो रहा है (टाइमर चल रहा है)", sleeping_now_f: "अभी सो रही है (टाइमर चल रहा है)",
      no_doses: "अभी कोई खुराक शेड्यूल नहीं है।", note_from: "{name} · {time}", no_note: "अभी माता-पिता का कोई संदेश नहीं है।",
      handover_title: "माता-पिता को अपडेट दें", handover_place: "आज का दिन कैसा रहा? कोई बात बतानी है?", handover_sent: "माता-पिता को भेज दिया",
      today_by_you: "आज आपने रिकॉर्ड किया: {list}", call: "फ़ोन करें", nothing_logged: "आज आपने अभी तक कोई एंट्री नहीं की है", view_only_helper: "आप {name} की देखभाल का रिकॉर्ड देख सकते हैं। नई एंट्री जोड़ने की अनुमति नहीं है।",
      saved_for: "{who} के लिए एंट्री हो गई", choose_child: "अभी किसकी देखभाल कर रहे हैं?", back: "वापस", given_by_you: "दवा दे दी — रिकॉर्ड करें",
      // new (after the 29 Nov review): proposed, for the next review sheet
      no_feed_yet: "दूध की अभी कोई एंट्री नहीं", sync_pending: "इस फ़ोन पर सेव है · सिंक बाकी है", synced: "सिंक हो गया", sync_failed: "सिंक नहीं हो पाया", check_entry: "एंट्री की जाँच करें",
      sleep_unknown: "हाल में नींद का कोई रिकॉर्ड नहीं", woke_recorded: "जागने का रिकॉर्ड: {t}",
      dose_remove: "दवा की यह एंट्री हटाएँ", dose_remove_title: "इस खुराक की एंट्री हटाएँ?",
      dose_remove_body: "इससे सिर्फ़ एंट्री हटेगी। जो दवा दी जा चुकी है, वह वापस नहीं होती। यह खुराक फिर से 'एंट्री नहीं है' दिखेगी, पर इसका मतलब यह नहीं कि दवा फिर से देनी है। अगर दवा सच में दी गई थी, तो एंट्री रहने दें।",
      dose_remove_ok: "एंट्री हटाएँ", dose_remove_keep: "एंट्री रहने दें", dose_removed: "दवा की एंट्री हटा दी। यह दवा देने से पहले पक्का करें कि वह पहले ही नहीं दी गई थी।",
      note_today: "सिर्फ़ आज के लिए", note_ongoing: "जब तक मैं न बदलूँ", note_ack: "ठीक है, देख लिया", note_seen_by: "{name} ने देखा · {time}", note_not_seen: "अभी किसी ने नहीं देखा",
      send_offline: "भेजा नहीं जा सका: इंटरनेट नहीं है। आपका संदेश यहीं है।", note_replaces: "नया संदेश पुराने की जगह ले लेगा।",
      // Today (round 2, new)
      right_now: "अभी", today_fed: "आख़िरी दूध", today_woke: "जागना", today_sleeping: "सो रहा है", today_sleeping_f: "सो रही है", today_feeding: "दूध पी रहा है", today_feeding_f: "दूध पी रही है", ago_word: "पहले", tap_to_add: "जोड़ने के लिए दबाएँ",
      rn_asleep: "सो रहा है", rn_asleep_f: "सो रही है", rn_feeding: "दूध पी रहा है", rn_feeding_f: "दूध पी रही है", rn_awake_for: "जागने का रिकॉर्ड: {t} पहले",
      rn_fed_ago: "दूध का आख़िरी रिकॉर्ड: {t} पहले", rn_hello: "नमस्ते, {name}", rn_since: "{time} से", rn_fed_at: "दूध की आख़िरी एंट्री: {time}",
      rn_started: "{time} पर शुरू", rn_by: "{who} ने", rn_last_feed: "दूध का आख़िरी रिकॉर्ड: {when}", rn_side_next: "अगली बार {side} तरफ़ से", side_left: "बाईं", side_right: "दाईं",
      rn_first: "पहली एंट्री जोड़ने के लिए नीचे + दबाएँ।", rn_no_sleep: "हाल में नींद का कोई रिकॉर्ड नहीं", coming_up: "{name} के लिए आगे", language: "भाषा",
      // Quick Log and the log form shell (L-3, new)
      qm_title: "एंट्री जोड़ें", qm_sub: "{name} के दिन में जोड़ें", qa_feed: "दूध", qa_activity: "गतिविधि", qa_task: "काम", more_to_log: "और एंट्री",
      k_food: "खाना", k_potty: "पॉटी", k_bath: "नहाना", k_growth: "लंबाई-वज़न", k_health: "सेहत", k_vaccine: "टीका", k_note: "याद", k_activity: "गतिविधि", k_feeding: "दूध", k_diaper: "डायपर", k_sleep: "नींद", k_medicine: "दवा",
      speak_log: "बोलकर एंट्री करें", speak_sub: "बोलें, जाँचें, सेव करें",
      log_feeding: "दूध की एंट्री", log_food: "खाने की एंट्री", log_diaper: "डायपर बदलने की एंट्री", log_potty: "पॉटी की एंट्री", log_sleep: "नींद की एंट्री", log_bath: "नहाने की एंट्री", log_medicine: "दवा की एंट्री", log_health: "सेहत की एंट्री", log_growth: "लंबाई-वज़न की एंट्री", log_vaccine: "टीके की एंट्री", log_note: "याद सहेजें", log_activity: "गतिविधि की एंट्री",
      for_name: "{name} के लिए", save: "सेव करें", when: "कब", now: "अभी", min_ago: "{n} मिनट पहले", hr_ago: "1 घंटे पहले", add_note: "＋ नोट जोड़ें", note_place: "और कुछ याद रखना हो तो…",
      also_for: "इनके लिए भी", also_for_help: "हर बच्चे की अलग एंट्री सेव होगी।", optional: "ज़रूरी नहीं", saved_for_list: "{list} के लिए सेव हो गया ♡", close_no_save: "बिना सेव किए बंद करें",
      rn_started_by: "{who} ने {time} पर शुरू किया", dose_reason_q: "यह एंट्री क्यों हटा रहे हैं?", dose_reason_mistake: "ग़लती से एंट्री हो गई", dose_reason_wrong_child: "दूसरे बच्चे की एंट्री हो गई", dose_reason_wrong_time: "समय ग़लत दर्ज हुआ", dose_reason_not_given: "दवा दी नहीं गई थी", you_word: "आप", days_n: "{n} दिन",
    },
  };
  let lang = "en";
  try { lang = localStorage.getItem("kb.lang") || (/^hi\b/i.test(navigator.language || "") ? "hi" : "en"); } catch { }
  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => (v && v[k] !== undefined ? v[k] : ""));
  // v.g = "f" picks a feminine form where the language has one (Hindi verbs agree with the child: सो रहा / सो रही).
  // With no gender recorded, the default (masculine-neutral) form is used only where Hindi has no neutral wording.
  const t = (key, v) => { const L = D[lang] || {}, k = v && v.g === "f" && (key + "_f") in L ? key + "_f" : key; return fill(L[k] ?? D.en[key] ?? key, v); };
  // Durations are always used in the oblique case here ("2 घंटे पहले", "1 घंटे से"), where Hindi uses घंटे for 1 and many.
  const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60), r = m % 60;
    return h ? `${h} ${t("h")}${r ? ` ${r} ${t("min")}` : ""}` : `${m} ${t("min")}`; };
  const ago = ms => Math.round(ms / 60000) < 1 ? t("just_now") : t("ago", { t: dur(ms) });
  const missing = l => Object.keys(D.en).filter(k => !(k in D[l]));   // English keys with no translation (feminine variants are extra)
  window.I18N = { get lang() { return lang; }, t, ago, dur, missing, langs: Object.keys(D), keys: () => Object.keys(D.en), raw: D,
    // The page language follows what is actually on screen (WCAG 3.1.1): the app sets <html lang> per screen
    // (pageLang), since most screens are still English while Hindi is chosen. Translated parts carry lang="hi".
    pageLang(mostlyTranslated) { document.documentElement.lang = lang === "hi" && mostlyTranslated ? "hi" : "en"; },
    // The screen strings come per language (tools/bundle.py): a language whose bundle isn't on the page yet is loaded
    // on the spot, so no screen paints keys (setAppLang loads it ahead, without blocking).
    set(l) { if (!D[l]) return; if (window.KB_I18N) KB_I18N.loadNow(l); lang = l; try { localStorage.setItem("kb.lang", l); } catch { } },
    // Screen modules (public/i18n/*.js) add their own keys: I18N.extend({ en: {...}, hi: {...} }). A key defined twice is a bug.
    extend(more) { for (const l of Object.keys(more)) { D[l] = D[l] || {}; for (const [k, v] of Object.entries(more[l])) { if (k in D[l] && D[l][k] !== v) console.warn("i18n: duplicate key " + l + "." + k); D[l][k] = v; } } } };
  document.documentElement.lang = "en";
})();
