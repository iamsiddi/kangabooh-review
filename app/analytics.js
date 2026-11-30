// Kangabooh product analytics (P0-13). Privacy-preserving and SHIPPED OFF, pending legal review.
// See docs/kangaboo/analytics/analytics-design.md.
//
// Does nothing at all unless BOTH:
//   window.ANALYTICS_ENABLED === true                               (build/release switch, default absent = off)
//   session.user.user_metadata.analytics_consent === true           (the person opted in)
// Only allow-listed events with enumerated property values are kept. Anything else is dropped and only counted
// (by reason, never by content) in localStorage. No names, dates of birth, notes, medicine names, free text,
// user ids or family ids are ever queued. The server derives the pseudonymous household itself.
(function () {
  "use strict";
  // Must match public.product_event_spec() in supabase/migrations/20261130180000_product_events.sql
  // (tests/analytics_test.js fails if they drift).
  const ALLOW = {
    app_open: {},
    screen_view: { screen: ["home", "log", "timeline", "health", "growth", "tasks", "family", "settings", "helper", "more", "memories", "sounds", "summary", "notifications", "profile", "guide", "insights"] },
    care_logged: { kind: ["feeding", "diaper", "sleep", "medicine", "bath", "growth", "food", "potty", "pump", "temperature", "note", "health"], via: ["quick", "form", "timer", "voice"], offline: ["yes", "no"] },
    timer_started: { kind: ["feeding", "sleep", "pump"] },
    timer_stopped: { kind: ["feeding", "sleep", "pump"] },
    helper_mode_opened: {},
    handover_written: {},
    handover_viewed: {},
    instruction_written: {},
    invite_created: { role: ["parent", "caregiver", "viewer"] },
    invite_accepted: { role: ["parent", "caregiver", "viewer"] },
    reminder_opened: { kind: ["feeding", "medicine", "task", "vaccine", "appointment"] },
    report_viewed: {},
    export_requested: {},
    language_changed: { lang: ["en", "hi"] },
  };
  const Q_KEY = "kb.analytics.q", R_KEY = "kb.analytics.rejected";
  const MAX_QUEUE = 200, BATCH = 50, FLUSH_AT = 20;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  let client = null, session = null, familyId = null, flushing = false, timer = null;

  const store = () => { try { return window.localStorage || null; } catch (_) { return null; } };
  const read = (k, dflt) => { try { const s = store(); const v = s && s.getItem(k); return v ? JSON.parse(v) : dflt; } catch (_) { return dflt; } };
  const write = (k, v) => { try { const s = store(); if (s) s.setItem(k, JSON.stringify(v)); } catch (_) { /* storage full or blocked: drop */ } };
  const remove = (k) => { try { const s = store(); if (s) s.removeItem(k); } catch (_) { /* ignore */ } };

  function consented() {
    const md = session && session.user && session.user.user_metadata;
    return !!md && md.analytics_consent === true;
  }
  function enabled() { return window.ANALYTICS_ENABLED === true && consented(); }

  // Rejections are counted by reason only. The rejected event name is recorded only if it is itself allow-listed.
  function reject(reason, event) {
    const r = read(R_KEY, { total: 0, reasons: {} });
    r.total = (r.total || 0) + 1;
    const key = reason + (typeof event === "string" && own(ALLOW, event) ? ":" + event : "");
    r.reasons[key] = (r.reasons[key] || 0) + 1;
    write(R_KEY, r);
  }

  // Returns a clean copy of props, or null when anything is not allow-listed.
  function clean(event, props) {
    if (typeof event !== "string" || !own(ALLOW, event)) return { bad: "event" };
    const spec = ALLOW[event], out = {};
    if (props == null) return { props: out };
    if (typeof props !== "object" || Array.isArray(props)) return { bad: "props" };
    for (const k of Object.keys(props)) {
      const v = props[k];
      if (!own(spec, k)) return { bad: "prop_key" };
      if (typeof v !== "string" || spec[k].indexOf(v) < 0) return { bad: "prop_value" };
      out[k] = v;
    }
    return { props: out };
  }

  function localDay(d) {
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function track(event, props) {
    if (!enabled()) return false;                 // OFF: no queue, no counters, no storage writes
    const c = clean(event, props);
    if (c.bad) { reject(c.bad, event); return false; }
    const q = read(Q_KEY, []);
    q.push({ e: event, p: c.props, d: localDay(new Date()) });
    while (q.length > MAX_QUEUE) q.shift();      // oldest first; analytics is never worth unbounded storage
    write(Q_KEY, q);
    if (q.length >= FLUSH_AT) flush(); else schedule();
    return true;
  }

  function schedule() {
    if (!client || timer || typeof setTimeout !== "function") return;
    timer = setTimeout(() => { timer = null; flush(); }, 15000);
    if (timer && typeof timer.unref === "function") timer.unref();   // never keeps a test process alive
  }

  // Sends queued events in batches through the server function. Network trouble: keep and retry later.
  // A validation error (22023, e.g. an old app after the allow-list changed): drop that batch, never loop.
  async function flush() {
    if (!enabled() || !client || flushing) return 0;
    flushing = true; let sent = 0;
    try {
      for (;;) {
        const q = read(Q_KEY, []);
        if (!q.length) break;
        const batch = q.slice(0, BATCH);
        const args = { p_events: batch };
        if (familyId) args.p_family = familyId;
        const { error } = await client.rpc("log_product_events", args);
        if (error && error.code !== "22023") break;
        if (error) reject("server", null); else sent += batch.length;
        write(Q_KEY, read(Q_KEY, []).slice(batch.length));
      }
    } catch (_) { /* offline: try next time */ } finally { flushing = false; }
    return sent;
  }

  // Call after sign-in and whenever the session or the family on screen changes.
  // Without consent, any leftover queue is deleted.
  function init(opts) {
    opts = opts || {};
    if (own(opts, "client")) client = opts.client;
    if (own(opts, "session")) session = opts.session;
    if (own(opts, "familyId")) familyId = opts.familyId || null;
    if (!consented()) clear();
  }
  function clear() { remove(Q_KEY); }
  function stats() { return { enabled: enabled(), queued: read(Q_KEY, []).length, rejected: read(R_KEY, { total: 0, reasons: {} }) }; }

  window.Analytics = { track, flush, init, clear, stats, enabled, ALLOW, _queue: () => read(Q_KEY, []) };
})();
