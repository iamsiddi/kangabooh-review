(function () {
  var S = {"signup": {"group": "Getting started", "label": "New account from zero", "try": "Tick the privacy box, type any email and password, then create the family, add the baby and your name.", "opts": {"gender": "boy", "noFamily": true, "noConsent": true, "noMyProfile": true}, "seed": {"signup": true}, "expect": "signup"}, "firstrun": {"group": "Getting started", "label": "Existing account: privacy notice first", "try": "An account made before the privacy notice agrees to it once, then lands on Today.", "opts": {"gender": "boy", "noConsent": true, "ageDays": 47}, "seed": {"family": true}, "expect": "consent"}, "newborn": {"group": "Ages and stages", "label": "Newborn \u00b7 10 days", "try": "Breastfeeds every few hours, short naps, birth weight and the first check-ups.", "opts": {"gender": "boy", "ageDays": 10}, "seed": {"family": true}, "expect": "home"}, "infant": {"group": "Ages and stages", "label": "Infant \u00b7 4 months", "try": "Longer naps, bottles of expressed milk, four months of growth and recorded vaccines.", "opts": {"gender": "girl", "ageDays": 122}, "seed": {"family": true}, "expect": "home"}, "solids": {"group": "Ages and stages", "label": "First foods \u00b7 6 months", "try": "Log a meal: the first tastes so far are remembered (Routine \u203a History \u203a Food).", "opts": {"gender": "boy", "ageDays": 186}, "seed": {"family": true}, "expect": "home"}, "explorer": {"group": "Ages and stages", "label": "Little explorer \u00b7 8 months", "try": "Three meals a day, two naps, crawling and sitting in Memories.", "opts": {"gender": "girl", "ageDays": 248}, "seed": {"family": true}, "expect": "home"}, "toddler": {"group": "Ages and stages", "label": "Toddler \u00b7 18 months", "try": "Meals and snacks, potty tries, one nap, first words and first steps.", "opts": {"gender": "boy", "ageDays": 548}, "seed": {"family": true}, "expect": "home"}, "twins": {"group": "More than one child", "label": "Twins \u00b7 2 months", "try": "Tap a name in the family strip to switch; logs offer 'Also for' the other twin.", "opts": {"gender": "boy", "twins": true, "ageDays": 62}, "seed": {"family": true, "names": ["Aarav", "Anaya"]}, "expect": "twins"}, "siblings": {"group": "More than one child", "label": "Siblings \u00b7 2 years and a newborn", "try": "Aarav is two, Meera is 12 days old: switch between them and see each one's own day.", "opts": {"gender": "boy", "ageDays": 731}, "seed": {"family": true, "names": ["Aarav"], "sibling": {"name": "Meera", "ageDays": 12, "gender": "girl"}}, "expect": "siblings"}, "growth": {"group": "Journeys", "label": "Growth journey", "try": "Weight, length and head over nine months on the chart; tap each card to switch.", "opts": {"gender": "girl", "ageDays": 280}, "seed": {"family": true}, "start": "go('growth')", "expect": "growth"}, "health": {"group": "Journeys", "label": "Health journey", "try": "A medicine plan with today's doses; then Vaccines (given doses) and Visits (appointment, doctor's note).", "opts": {"gender": "boy", "ageDays": 150}, "seed": {"family": true}, "start": "careTab='meds';go('health')", "expect": "health"}, "routines": {"group": "Journeys", "label": "Routines and reminders", "try": "Tasks for today, a repeating one, and one done by Rahul. The bell opens the inbox.", "opts": {"gender": "girl", "ageDays": 95}, "seed": {"family": true}, "start": "go('tasks')", "expect": "tasks"}, "inbox": {"group": "Journeys", "label": "Notification inbox", "try": "A task, a medicine dose, an appointment and the weekly summary, as they arrive on the phone.", "opts": {"gender": "girl", "ageDays": 95}, "seed": {"family": true}, "start": "go('notifications')", "expect": "inbox"}, "memories": {"group": "Journeys", "label": "Memories journey", "try": "Photos and milestones by month; try Firsts (first words, first tastes) and Albums.", "opts": {"gender": "boy", "ageDays": 560}, "seed": {"family": true}, "start": "go('memories')", "expect": "memories"}, "owner": {"group": "People and roles", "label": "Parent (owner)", "try": "Diksha owns the family space: invite people, change roles, everything is open.", "opts": {"gender": "girl", "ageDays": 122}, "seed": {"family": true}, "start": "go('more');setTimeout(function(){var d=document.querySelector('details[data-fold=family]');if(d){d.open=true;d.scrollIntoView({block:'start'})}},450)", "expect": "more"}, "coparent": {"group": "People and roles", "label": "Co-parent", "try": "Rahul owns the space; Diksha is a parent: logs everything, can't remove the owner.", "opts": {"gender": "girl", "ageDays": 122, "myRole": "parent"}, "seed": {"family": true}, "start": "go('more');setTimeout(function(){var d=document.querySelector('details[data-fold=family]');if(d){d.open=true;d.scrollIntoView({block:'start'})}},450)", "expect": "more"}, "helper": {"group": "People and roles", "label": "Helper Mode \u00b7 grandparent", "helper": true, "try": "Nani looks after the twins: big buttons, the parent's note, and a handover at the end.", "opts": {"gender": "girl", "twins": true, "ageDays": 62, "myRole": "caregiver", "myHealth": false, "careNotes": [{"id": "rv-note", "family_id": "fam1", "baby_id": null, "kind": "instruction", "body": "Bottle at 4 pm, then a nap. Call me if the temperature is above normal.", "author": "user-partner", "created_at": "2026-11-29T09:00:00.000Z"}]}, "seed": {"family": true, "names": ["Myra", "Anaya"], "people": {"me": {"display_name": "Kamala (Nani)", "parent_role": "other"}}}, "expect": "helper"}, "caregiver": {"group": "People and roles", "label": "Nanny with medicine access", "try": "Sunita can log care and give the planned medicine doses; family settings stay with the parents.", "opts": {"gender": "boy", "myRole": "caregiver", "myHealth": true, "ageDays": 125}, "seed": {"family": true, "people": {"me": {"display_name": "Sunita (nanny)", "parent_role": "other"}}}, "start": "careTab='meds';go('health')", "expect": "health"}, "viewer": {"group": "People and roles", "label": "Viewer (can see, can't add)", "try": "An uncle who can look: no log buttons, nothing to change.", "opts": {"gender": "boy", "myRole": "viewer", "ageDays": 95}, "seed": {"family": true, "people": {"me": {"display_name": "Vikram (uncle)", "parent_role": "other"}}}, "expect": "home"}, "privacy": {"group": "People and roles", "label": "Privacy and account", "try": "Download my data and Delete my account work here against the fake database only.", "opts": {"gender": "girl", "ageDays": 122}, "seed": {"family": true}, "start": "go('more');setTimeout(openPrivacy,300)", "expect": "privacy"}, "slow": {"group": "Conditions", "label": "Slow connection", "try": "Every request waits 1.5 seconds: see the placeholders and instant saves.", "opts": {"gender": "boy", "ageDays": 70, "latency": 1500}, "seed": {"family": true}, "expect": "home"}, "offline": {"group": "Conditions", "label": "Offline after opening", "try": "The phone drops offline: log a feed or diaper, then tap the yellow pill to reconnect and watch it sync.", "opts": {"gender": "boy", "ageDays": 70}, "seed": {"family": true}, "start": "__reviewOffline(true)", "expect": "offline"}, "nightcare": {"group": "Conditions", "label": "Night Care (11:20 pm)", "night": true, "try": "The night Today: Feed, Diaper, Sleep and Dreamland only; 'Show full Today' brings back the rest.", "opts": {"gender": "girl", "ageDays": 40}, "seed": {"family": true}, "expect": "nightcare"}}, q = new URLSearchParams(location.search), id = q.get('s') || 'newborn', sc = S[id] || S.newborn;
  var mode = q.get('mode'), night = !!sc.night || mode === 'night';
  try {
    if (localStorage.getItem('review.s') !== id || q.get('fresh') === '1') {
      Object.keys(localStorage).filter(function (k) { return /^bc\./.test(k); }).forEach(function (k) { localStorage.removeItem(k); });
      localStorage.setItem('review.s', id);
      try { sessionStorage.removeItem('kb.ncOff'); } catch (e) {}
    }
    if (q.get('lang')) localStorage.setItem('kb.lang', q.get('lang'));
    if (night) localStorage.setItem('bc.mode', 'clock'); else if (mode) localStorage.setItem('bc.mode', mode);
    var edge = q.get('edge'); if (/^(belly|wide)$/.test(edge || '')) localStorage.setItem('kb.embraceEdge', edge); else localStorage.removeItem('kb.embraceEdge');
    if (sc.helper) localStorage.setItem('bc.helper.user-me', '1'); else localStorage.removeItem('bc.helper.user-me');
  } catch (e) {}
  // Night Care follows the phone's clock (9 PM to 6 AM, "Night by the clock"). To review it at any hour, this copy
  // alone moves the clock to 11:20 PM tonight (the app's own rule is unchanged).
  if (night) {
    var Real = Date, d = new Real(), h = d.getHours();
    if (!(h >= 21 || h < 6)) {
      d.setHours(23, 20, 0, 0); var off = d.getTime() - Real.now();
      var Fake = function () { var a = arguments; if (!(this instanceof Fake)) return new Real(Real.now() + off).toString();
        return a.length ? new (Function.prototype.bind.apply(Real, [null].concat([].slice.call(a))))() : new Real(Real.now() + off); };
      Fake.prototype = Real.prototype; Fake.now = function () { return Real.now() + off; }; Fake.parse = Real.parse; Fake.UTC = Real.UTC;
      window.Date = Fake;
    }
  }
  // The new-account scenario arrives as if from the website's "Open the app" button, so the app shows "New account".
  if (sc.seed && sc.seed.signup && !q.has('from')) history.replaceState(null, '', location.pathname + location.search + '&from=site');
  window.__MOCK_OPTS = sc.opts;
  // ?embrace=motion previews the Living Embrace MOTION for the owner's review (the app shows the approved still until
  // the manifest says motion: "approved")
  if (q.get('embrace') === 'motion') window.KB_EMBRACE_MOTION_PREVIEW = true;
  window.__REVIEW = { scenario: id, label: sc.label, seed: sc.seed || null, start: sc.start || null };
})();

window.__photoSvg = function (key) {   // the server's sample photo, drawn here (same soft colours, marked 'sample photo')
  var tones = [["#DDF3EC","#A2CEC5"],["#FBE2D2","#E9B596"],["#FBEFC9","#E3C9A0"],["#E6E1F5","#B8ACDF"],["#D5F0EE","#72C4B9"]], h = 0;
  for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  var t = tones[h % tones.length];
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + t[0] + '"/><stop offset="1" stop-color="' + t[1] + '"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><circle cx="300" cy="110" r="46" fill="#fff" opacity=".55"/><path d="M0 330 L120 210 L210 290 L280 230 L400 330 L400 400 L0 400Z" fill="#fff" opacity=".4"/><text x="200" y="372" font-family="system-ui,sans-serif" font-size="20" text-anchor="middle" fill="#0B3536" opacity=".55">sample photo</text></svg>';
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
};
// In-memory stand-in for supabase-js, just enough for Baby Companion's queries.
(function () {
  const ME = "user-me", PARTNER = "user-partner";
  const now = Date.now(), H = 3600000, M = 60000;
  const iso = t => new Date(t).toISOString();
  const opts = window.__MOCK_OPTS || {};
  let idn = 1; const id = () => "id-" + (idn++);
  const db = {
    families: [{ id: "fam1", name: "Our family", invite_code: "A1B2C3D4E5" }],
    family_members: opts.noFamily ? [] : [{ family_id: "fam1", user_id: ME, role: opts.myRole || "owner", all_children: opts.myKids ? false : true, health_access: opts.myHealth ?? true }, { family_id: "fam1", user_id: PARTNER, role: opts.myRole === "owner" || !opts.myRole ? "parent" : "owner", all_children: true, health_access: true }],
    member_child_access: opts.myKids ? opts.myKids.map(b => ({ family_id: "fam1", user_id: ME, baby_id: b })) : [],
    family_invites: [],
    profiles: [...(opts.noMyProfile ? [] : [{ user_id: ME, display_name: "Diksha", parent_role: "mother", last_seen_at: opts.lastSeenHoursAgo ? iso(now - opts.lastSeenHoursAgo * H) : iso(now - 60000) }]), { user_id: PARTNER, display_name: "Rahul", parent_role: "father", last_seen_at: null }],
    reminder_rules: (opts.rules || []).map(r => ({ id: id(), family_id: "fam1", baby_id: "baby1", ...r })),
    notification_prefs: [],
    notifications: (opts.notes || []).map(n => ({ id: id(), user_id: ME, family_id: "fam1", baby_id: "baby1", kind: "feeding", body: "", silent: false, read_at: null, dismissed_at: null, snoozed_until: null, pushed_at: null, created_at: iso(now - (n.minsAgo || 1) * M), ...n })),
    push_subscriptions: [],
    growth_records: [], vaccinations: [], appointments: [], medications: [], medical_profiles: [],
    baby_milestones: [], baby_foods: [], baby_words: [], albums: [], album_items: [], ai_messages: [], care_notes: opts.careNotes || [], care_note_acks: [], dose_record_corrections: [], medicine_duplicates_held: [], activity_duplicates_held: [], feedback: [],
    babies: [{ id: "baby1", family_id: "fam1", name: "Aarav", date_of_birth: new Date(now - (opts.ageDays ?? 47) * 86400000).toISOString().slice(0, 10), gender: opts.gender ?? "boy", photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: opts.autoTasks ?? true, created_at: iso(now - 40 * 86400000) }].concat(opts.twins ? [{ id: "baby2", family_id: "fam1", name: "Anaya", date_of_birth: new Date(now - (opts.ageDays ?? 47) * 86400000).toISOString().slice(0, 10), gender: "girl", photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: opts.autoTasks ?? true, created_at: iso(now - 40 * 86400000 + 1000) }] : []),
    activities: [
      { kind: "feeding", title: "Breastfeeding", details: "Side: Left · Duration: 15 min", occurred_at: iso(now - 2.3 * H), created_by: PARTNER },
      { kind: "diaper", title: "Wet + poop", details: "Diaper colour: Mustard · Consistency: Soft", occurred_at: iso(now - 50 * M), created_by: ME },
      { kind: "sleep", title: "Nap", details: "Duration: 45 min", occurred_at: iso(now - 4 * H), ended_at: iso(now - 3.25 * H), created_by: ME },
      { kind: "bath", title: "Sponge bath", details: "", occurred_at: iso(now - 5 * H), created_by: PARTNER },
      { kind: "note", title: "Milestone", details: "First smile! · Photo: fam1/baby1/timeline-1-smile.jpg", occurred_at: iso(now - 6 * H), created_by: PARTNER },
      { kind: "feeding", title: "Bottle", details: "Amount: 60 ml", occurred_at: iso(now - 26 * H), created_by: ME },
      { kind: "growth", title: "Weight", details: "Measurement: 3.4 kg", occurred_at: iso(now - 30 * 86400000), created_by: ME },
      { kind: "growth", title: "Weight", details: "Measurement: 4.1 kg", occurred_at: iso(now - 10 * 86400000), created_by: ME },
      { kind: "growth", title: "Weight", details: "Measurement: 4.6 kg", occurred_at: iso(now - 1 * 86400000), created_by: ME },
      { kind: "sleep", title: "Night sleep", details: "Duration: 5+ hours", occurred_at: iso(now - 20 * H), created_by: PARTNER },
      { kind: "health", title: "Temperature", details: "Health detail: 37.9°C", occurred_at: iso(now - 30 * H), created_by: ME }
    ].map(a => ({ id: id(), family_id: "fam1", baby_id: "baby1", in_progress: false, ended_at: null, created_at: a.occurred_at, ...a })),
    tasks: [
      { title: "Vitamin D drops", description: "400 IU once daily", due_at: iso(now - 1 * H), completed_at: null },
      { title: "Book 10-week check-up", description: "", due_at: iso(now + 48 * H), completed_at: null },
      { title: "Buy diapers", description: "", due_at: null, completed_at: iso(now - 30 * H) }
    ].map(t => ({ id: id(), family_id: "fam1", baby_id: "baby1", created_by: ME, created_at: iso(now), repeat_hours: null, category: "task", ...t })),
    illnesses: [],
    documents: [{ id: id(), family_id: "fam1", baby_id: "baby1", doctor_name: "Dr. Mehta", visit_date: new Date(now - 5 * 86400000).toISOString().slice(0, 10), notes: "Healthy weight gain. Continue vitamin D.", file_path: "fam1/baby1/rx.pdf", created_at: iso(now) }]
  };
  // Same rules as the database trigger public.sync_growth_record (Phase 3).
  function syncGrowth(a) {
    db.growth_records = db.growth_records.filter(g => g.source_activity_id !== a.id);
    const t = String(a.data?.measure || a.title || "").toLowerCase(), d = String(a.details || "");
    let m, v, u, measure;
    if (a.kind === "growth" && (m = d.match(/Measurement:\s*(\d+(?:\.\d+)?)\s*(kg|g|cm|mm)?/i))) {
      v = Number(m[1]); u = (m[2] || "").toLowerCase();
      if (t.startsWith("weight")) { if (u === "g" || (!u && v > 100)) v /= 1000; measure = "weight"; u = "kg"; }
      else if (/^(length|height|head)/.test(t)) { if (u === "mm") v /= 10; measure = t.startsWith("head") ? "head" : t.startsWith("height") ? "height" : "length"; u = "cm"; }
    } else if (a.kind === "health" && t.startsWith("temperature") && (m = d.match(/(\d+(?:\.\d+)?)\s*°?\s*([CF])?/i))) {
      v = Number(m[1]); if ((m[2] || "").toUpperCase() === "F" || (!m[2] && v > 50)) v = (v - 32) * 5 / 9;
      if (v >= 30 && v <= 45) { measure = "temperature"; u = "c"; v = Math.round(v * 10) / 10; }
    }
    if (measure) db.growth_records.push({ id: id(), family_id: a.family_id, baby_id: a.baby_id, measure, value: v, unit: u, measured_at: a.occurred_at, source_activity_id: a.id });
  }
  window.__syncGrowth = syncGrowth;
  // Same rules as the Phase 4 triggers: food entries → baby_foods, "Milestone" memories → baby_milestones.
  const nk = f => String(f || "").trim().toLowerCase().replace(/\s+/g, " ");
  function refreshFoods(babyId) {
    const agg = {};
    db.activities.filter(a => a.baby_id === babyId && a.kind === "food" && !a.in_progress).sort((a, b) => new Date(a.occurred_at) - new Date(b.occurred_at)).forEach(a => {
      const list = Array.isArray(a.data?.foods) ? a.data.foods : String((a.details || "").match(/Foods:\s*([^·]+)/i)?.[1] || "").split(",");
      const rx = a.data?.reaction || (a.details || "").match(/Reaction:\s*([^·]+?)\s*(?:·|$)/i)?.[1], lk = a.data?.liked || (a.details || "").match(/Liked:\s*([^·]+?)\s*(?:·|$)/i)?.[1];
      [...new Set(list.map(x => x.trim()).filter(Boolean))].forEach(f => { const k = nk(f), g = agg[k] = agg[k] || { food: f, first: a.occurred_at, n: 0 };
        g.last = a.occurred_at; g.n++; if (lk) g.liked = lk; if (rx && rx.toLowerCase() !== "none") { g.reaction = rx; g.reaction_at = a.occurred_at; } });
    });
    Object.entries(agg).forEach(([k, g]) => {
      let row = db.baby_foods.find(f => f.baby_id === babyId && f.food_key === k);
      if (!row) { row = { id: id(), family_id: "fam1", baby_id: babyId, food: g.food, food_key: k, allergy: false, notes: null, created_at: iso(Date.now()) }; db.baby_foods.push(row); }
      Object.assign(row, { first_tried_at: g.first, last_tried_at: g.last, times: g.n, liked: g.liked || null, reaction: g.reaction || null, reaction_at: g.reaction_at || null });
    });
    db.baby_foods.filter(f => f.baby_id === babyId && !agg[f.food_key]).forEach(f => Object.assign(f, { times: 0, first_tried_at: null, last_tried_at: null, liked: null, reaction: null, reaction_at: null }));
    db.baby_foods = db.baby_foods.filter(f => !(f.baby_id === babyId && f.times === 0 && !f.allergy && !f.notes));
  }
  function syncMemoryMilestone(a, deleted) {
    db.baby_milestones = db.baby_milestones.filter(m => !(m.milestone_key === "memory:" + a.id && (deleted || !(a.kind === "note" && a.title === "Milestone"))));
    if (deleted || a.kind !== "note" || a.title !== "Milestone" || a.data?.milestone_key) return;
    const title = String(a.details || "").replace(/\s*·?\s*Photo:\s*\S+/g, "").trim() || "Milestone";
    const ex = db.baby_milestones.find(m => m.milestone_key === "memory:" + a.id), at = new Date(new Date(a.occurred_at).getTime() + 330 * 60000).toISOString().slice(0, 10);
    if (ex) Object.assign(ex, { title, achieved_on: at });
    else db.baby_milestones.push({ id: id(), family_id: a.family_id, baby_id: a.baby_id, milestone_key: "memory:" + a.id, domain: "other", title, achieved_on: at, note: null, photo_path: (a.details || "").match(/Photo:\s*(\S+)/)?.[1] || null, memory_id: a.id, created_at: iso(Date.now()) });
  }
  // Column defaults from the Phase 3 migration.
  const TABLE_DEFAULTS = {
    vaccinations: () => ({ status: "scheduled", given_on: null, place: null, batch_no: null, notes: null, certificate_path: null, source_task_id: null }),
    appointments: () => ({ status: "scheduled", doctor_name: null, place: null, notes: null, document_id: null }),
    medications: () => ({ kind: "medicine", dose: null, repeat_hours: null, start_on: new Date().toISOString().slice(0, 10), end_on: null, active: true, notes: null, illness_id: null }),
    medical_profiles: () => ({ blood_group: null, allergies: [], conditions: [], updated_at: iso(Date.now()) }),
    baby_milestones: () => ({ domain: "other", note: null, photo_path: null, memory_id: null }),
    baby_words: () => ({ first_said_on: new Date().toISOString().slice(0, 10), note: null })
  };
  if (opts.noTimers) db.activities.forEach(a => { delete a.in_progress; delete a.ended_at; });
  db.activities.forEach(a => { syncGrowth(a); syncMemoryMilestone(a); });
  [...new Set(db.activities.filter(a => a.kind === "food").map(a => a.baby_id))].forEach(refreshFoods);
  window.__db = db; window.__log = [];

  function q(table) {
    const f = []; let op = "select", payload = null, ord = null, lim = null, single = false, wantRows = false;
    const b = {
      select() { if (op !== "select") wantRows = true; return b; },
      insert(p) { op = "insert"; payload = Array.isArray(p) ? p : [p]; return b; },
      upsert(p, o = {}) { op = "upsert"; payload = Array.isArray(p) ? p : [p]; b._conflict = (o.onConflict || "user_id").split(","); b._ignore = !!o.ignoreDuplicates; return b; },
      update(p) { op = "update"; payload = p; return b; },
      delete() { op = "delete"; return b; },
      neq(c, v) { f.push(r => r[c] !== v); return b; },
      eq(c, v) { f.push(r => r[c] === v); if (opts.noTimers && c === "in_progress") b._err = { message: "column activities.in_progress does not exist" }; return b; },
      gte(c, v) { f.push(r => r[c] >= v); return b; }, lt(c, v) { f.push(r => r[c] < v); return b; },
      gt(c, v) { f.push(r => r[c] > v); return b; }, lte(c, v) { f.push(r => r[c] <= v); return b; },
      in(c, v) { f.push(r => v.includes(r[c])); return b; }, is(c, v) { f.push(r => (r[c] ?? null) === v); return b; },
      ilike(c, p) { const re = new RegExp("^" + p.replace(/[[\]]/g, "\\$&").replace(/%/g, ".*") + "$", "i"); f.push(r => re.test(r[c] || "")); return b; },
      order(c, o = {}) { ord = [c, o.ascending !== false]; return b; }, limit(n) { lim = n; return b; }, range(a, z) { b._range = [a, z]; return b; },
      single() { single = true; return b; },
      then(res, rej) { const d = opts.latency || 0; window.__q = (window.__q || 0) + 1; return (d ? new Promise(r => setTimeout(r, d)) : Promise.resolve()).then(() => run()).then(res, rej); }
    };
    function run() {
      window.__log.push(op + " " + table);
      // No connection (the browser is offline): every request fails the way a real one does.
      if (navigator.onLine === false) return { data: null, error: { message: "TypeError: Failed to fetch" } };
      if (b._err) return { data: null, error: b._err };
      // Optional server trouble (tests set these): a gateway error page (not the database's JSON), or an expired sign-in.
      if (window.__serverError && op !== "select") return { data: null, error: { message: "<html><body>502 Bad Gateway</body></html>" }, status: window.__serverError };
      if (window.__authExpired && op !== "select") return { data: null, error: { code: "PGRST301", message: "JWT expired" }, status: 401 };
      if ((window.__failTables || []).includes(table)) return { data: null, error: { code: "42501", message: "permission denied for table " + table }, status: 403 };
      if (!db[table]) return { data: null, error: { code: "42P01", message: `relation "public.${table}" does not exist` } };
      const rows = db[table]; let out;
      if (op === "upsert") {
        out = [];
        payload.forEach(p => {
          const ex = rows.find(r => b._conflict.every(c => r[c] === p[c] && p[c] != null));
          if (ex) { if (!b._ignore) { Object.assign(ex, p); out.push(ex); } }
          else { const r = { id: id(), created_at: iso(Date.now()), created_by: ME, ...(table === "tasks" ? { repeat_hours: null, category: "task", completed_at: null, repeat_until: null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null } : {}), ...p }; rows.push(r); out.push(r); }
        });
      } else if (op === "insert") {
        if (payload.some(p => p.id && rows.some(r => r.id === p.id))) return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
        if (opts.offline || window.__offline) return { data: null, error: { message: "TypeError: Failed to fetch" } };
        if (opts.noTimers && payload.some(p => "in_progress" in p)) return { data: null, error: { message: "Could not find the 'in_progress' column of 'activities' in the schema cache" } };
        // Like the trigger guard_one_running_timer (migration 20261130130000): a second running sleep/feeding timer for a
        // child isn't added; it goes to activity_duplicates_held and the insert "succeeds" with no row.
        if (table === "activities" && (opts.timerGuard || window.__timerGuard)) payload = payload.filter(p => {
          const kept = p.in_progress && ["sleep", "feeding"].includes(p.kind) && rows.find(r => r.baby_id === p.baby_id && r.kind === p.kind && r.in_progress && r.id !== p.id);
          if (kept) db.activity_duplicates_held.push({ id: id(), family_id: p.family_id, baby_id: p.baby_id, kept_activity_id: kept.id, row_data: p, reason: "a " + p.kind + " timer was already running for this child", held_by: ME, held_at: iso(Date.now()) });
          return !kept;
        });
        out = payload.map(p => ({ id: id(), created_at: iso(Date.now()), created_by: ME, ...(table === "activities" ? { in_progress: false, ended_at: null, data: {} } : {}), ...(table === "tasks" ? { repeat_hours: null, category: "task", completed_at: null, repeat_until: null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null } : {}), ...(table === "illnesses" ? { was_sick: true, medicines: [], ended_on: null, source: "manual", document_id: null } : {}), ...(table === "documents" ? { doctor_name: null, notes: null } : {}), ...(TABLE_DEFAULTS[table] ? TABLE_DEFAULTS[table]() : {}), ...p })); rows.push(...out);
      } else {
        out = rows.filter(r => f.every(fn => fn(r)));
        if (op === "update") out.forEach(r => { const wasDone = !!r.completed_at; Object.assign(r, payload);
          // like the database trigger: who ticked a task off (cleared when unticked)
          if (table === "tasks" && "completed_at" in payload) r.completed_by = payload.completed_at ? (wasDone ? r.completed_by : ME) : null; });
        if (op === "delete") { if (opts.rlsBlocksDelete && table !== "activities") out = []; out.forEach(r => rows.splice(rows.indexOf(r), 1)); }
        if (op === "select" && table === "family_members") out = out.map(r => ({ ...r, families: db.families.find(x => x.id === r.family_id) }));
        if (ord) out = out.slice().sort((a, c) => { const x = a[ord[0]] ?? "\uffff", y = c[ord[0]] ?? "\uffff"; return (x < y ? -1 : x > y ? 1 : 0) * (ord[1] ? 1 : -1); });
        if (lim) out = out.slice(0, lim);
        if (b._range) out = out.slice(b._range[0], b._range[1] + 1);
      }
      if (table === "activities") {
        if (op === "delete") db.growth_records = db.growth_records.filter(g => !out.some(o => o.id === g.source_activity_id)); else out.forEach(syncGrowth);
        if (op === "delete") db.album_items = db.album_items.filter(i => !out.some(o => o.id === i.activity_id));
        if (op !== "select") { out.forEach(a => syncMemoryMilestone(a, op === "delete")); [...new Set(out.map(a => a.baby_id))].forEach(refreshFoods); }
      }
      if (table === "albums" && op === "delete") db.album_items = db.album_items.filter(i => !out.some(o => o.id === i.album_id));
      if (["baby_words", "baby_milestones"].includes(table) && (op === "insert" || op === "upsert")) {
        const keyOf = r => table === "baby_words" ? nk(r.word) : r.milestone_key;
        const clash = out.find(r => rows.filter(x => x.baby_id === r.baby_id && keyOf(x) === keyOf(r)).length > 1);
        if (clash) { const i = rows.indexOf(clash); rows.splice(i, 1); return { data: null, error: { message: "duplicate key value violates unique constraint" } }; }
      }
      out = JSON.parse(JSON.stringify(out));
      return { data: single ? out[0] ?? null : out, error: null };
    }
    return b;
  }
  // A signed-in parent who already agreed to the current privacy notice and allowed AI features (tests can change it).
  const sess = { user: { id: ME, email: "me@example.com", user_metadata: opts.noConsent ? {} : { privacy_consent_version: opts.consentVersion || "2026-11-30", guardian_confirmed: true, ...(opts.aiConsent === undefined ? { ai_consent: true } : opts.aiConsent === null ? {} : { ai_consent: opts.aiConsent }) } } };
  window.supabase = { __mock: true, createClient: () => ({
    from: q,
    rpc: async (name, args = {}) => {
      window.__log.push("rpc " + name);
      if (navigator.onLine === false) return { data: null, error: { message: "TypeError: Failed to fetch" } };
      if (name === "generate_reminders") {
        if (opts.engineAdds && !window.__engineAdded) { window.__engineAdded = true; db.notifications.push({ id: id(), user_id: ME, family_id: "fam1", baby_id: "baby1", key: "feeding:soon:" + ((db.activities.filter(a => a.kind === "feeding").sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))[0] || {}).id || "x"), kind: "feeding", title: "🍼 Feed due soon", body: "Aarav · due at 3:00 PM", silent: false, read_at: null, dismissed_at: null, snoozed_until: null, pushed_at: null, created_at: iso(Date.now()) }); }
        return { data: 0, error: null };
      }
      if (name === "regenerate_invite_code") { db.families[0].invite_code = "NEWCODE123"; db.families[0].invite_expires_at = iso(Date.now() + 7 * 86400000); return { data: "NEWCODE123", error: null }; }
      if (name === "join_family") {   // invite code (case-insensitive) → this parent joins fam1
        if (String(args.p_invite_code || "").toUpperCase() !== String(db.families[0].invite_code).toUpperCase()) return { data: null, error: { message: "Invalid or expired invite code" } };
        if (!db.family_members.some(m => m.user_id === ME)) db.family_members.push({ family_id: "fam1", user_id: ME, role: "parent" }, ...(db.family_members.some(m => m.user_id === PARTNER) ? [] : [{ family_id: "fam1", user_id: PARTNER, role: "parent" }]));
        return { data: "fam1", error: null };
      }
      // Medicine dose safety: same rules as supabase/migrations/20261129100000_medicine_dose_safety.sql
      // (tests/db/test_medicine_dose.py proves the real SQL; this lets the browser suite drive the app's side).
      if (window.__doseFnMissing && /^record_(medicine|unscheduled)_dose$/.test(name)) return { data: null, error: { code: "PGRST202", message: "Could not find the function public." + name } };
      if (window.__doseError && /^record_(medicine|unscheduled)_dose$/.test(name)) return { data: null, error: window.__doseError };   // tests: any other server answer
      if (name === "record_medicine_dose" || name === "record_unscheduled_dose") {
        window.__doseCalls = (window.__doseCalls || 0) + 1;
        const prior = db.activities.find(a => a.id === args.p_client_id);
        if (prior) return { data: { result: "already_recorded", activity_id: prior.id, recorded_by: prior.created_by, recorded_at: prior.occurred_at }, error: null };
        const at = args.p_occurred_at || iso(Date.now()), base = { created_by: ME, created_at: iso(Date.now()), in_progress: false, ended_at: null };
        if (name === "record_medicine_dose") {
          const t = db.tasks.find(x => x.id === args.p_task_id);
          if (!t) return { data: null, error: { code: "P0002", message: "Dose not found", hint: "kangaboo:dose_missing" } };
          if (t.completed_at) { const a = db.activities.find(x => x.data?.dose_task_id === t.id); return { data: { result: "already_done", status: t.skipped_at ? "Skipped" : "Given", recorded_by: a?.created_by || t.completed_by, recorded_at: a?.occurred_at || t.completed_at }, error: null }; }
          db.activities.push({ ...base, id: args.p_client_id, family_id: t.family_id, baby_id: t.baby_id, kind: "medicine", title: t.title, details: ["Medicine status: " + args.p_status, args.p_note].filter(Boolean).join(" · "), occurred_at: at, data: { status: args.p_status, dose_task_id: t.id, medication_id: t.medication_id } });
          const now = iso(Date.now()); t.completed_at = now; t.completed_by = ME; if (args.p_status === "Skipped") t.skipped_at = now;
          let nextId = null, nextDue = null;
          if (t.repeat_hours) {
            const step = t.repeat_hours * 3600000; let n = new Date(t.due_at || Date.now()).getTime() + step; while (n <= Date.now()) n += step;
            if (!t.repeat_until || n <= new Date(t.repeat_until).getTime()) { nextId = id(); nextDue = iso(n); db.tasks.push({ ...t, id: nextId, due_at: nextDue, completed_at: null, completed_by: null, skipped_at: null, created_at: now }); }
          }
          return { data: { result: "recorded", activity_id: args.p_client_id, status: args.p_status, next_task_id: nextId, next_due_at: nextDue }, error: null };
        }
        const m = db.medications.find(x => x.id === args.p_medication_id);
        if (!m) return { data: null, error: { code: "P0002", message: "Medicine not found", hint: "kangaboo:medicine_missing" } };
        if (!args.p_confirm_extra) {
          const recent = db.activities.filter(a => a.baby_id === m.baby_id && a.kind === "medicine" && a.title.toLowerCase() === m.name.toLowerCase() && /Given/.test(a.details || "") && new Date(at) - new Date(a.occurred_at) < 30 * 60000 && new Date(a.occurred_at) - new Date(at) < 5 * 60000).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))[0];
          if (recent) return { data: { result: "recent", activity_id: recent.id, recorded_by: recent.created_by, recorded_at: recent.occurred_at }, error: null };
        }
        db.activities.push({ ...base, id: args.p_client_id, family_id: m.family_id, baby_id: m.baby_id, kind: "medicine", title: m.name, details: ["Medicine status: Given", m.dose, args.p_confirm_extra ? "Extra dose" : ""].filter(Boolean).join(" · "), occurred_at: at, data: { status: "Given", medication_id: m.id, ...(args.p_confirm_extra ? { extra: true } : {}) } });
        let nextId = null, nextDue = null;
        if (m.repeat_hours && m.active && !db.tasks.some(t => t.medication_id === m.id && !t.completed_at)) {
          const n = new Date(at).getTime() + m.repeat_hours * 3600000, until = args.p_until ? new Date(args.p_until).getTime() : null;
          if (!until || n < until) { nextId = id(); nextDue = iso(n); db.tasks.push({ id: nextId, family_id: m.family_id, baby_id: m.baby_id, title: m.name, description: m.dose || "", due_at: nextDue, repeat_hours: m.repeat_hours, category: "medicine", medication_id: m.id, ...(args.p_until ? { repeat_until: args.p_until } : {}), completed_at: null, created_at: iso(Date.now()), created_by: ME }); }
        }
        return { data: { result: "recorded", activity_id: args.p_client_id, next_task_id: nextId, next_due_at: nextDue }, error: null };
      }
      // Roles (supabase/migrations/20261130100000_roles_and_child_access.sql; tests/db/test_roles_access.py proves the real rules)
      const myRole = () => (db.family_members.find(m => m.user_id === ME) || {}).role;
      if (name === "create_invite") {
        if (!["owner", "parent"].includes(myRole())) return { data: null, error: { message: "Only the owner or a parent can invite" } };
        if (args.p_role === "parent" && myRole() !== "owner") return { data: null, error: { message: "Only the owner can invite another parent" } };
        const code = "INV" + String(db.family_invites.length + 1).padStart(7, "0");
        db.family_invites.push({ code, family_id: args.p_family, role: args.p_role, all_children: !args.p_child_ids, child_ids: args.p_child_ids || [], health_access: args.p_role === "parent" || !!args.p_health, expires_at: iso(Date.now() + 7 * 86400000) });
        return { data: code, error: null };
      }
      if (name === "set_member_access") {
        if (myRole() !== "owner") return { data: null, error: { message: "Only the owner can change roles and access" } };
        const m = db.family_members.find(x => x.user_id === args.p_user); Object.assign(m, { role: args.p_role, all_children: !args.p_child_ids, health_access: args.p_role === "parent" || !!args.p_health });
        db.member_child_access = db.member_child_access.filter(r => r.user_id !== args.p_user).concat((args.p_child_ids || []).map(b => ({ family_id: "fam1", user_id: args.p_user, baby_id: b })));
        return { data: null, error: null };
      }
      if (name === "offer_ownership") { if (myRole() !== "owner") return { data: null, error: { message: "Only the owner can transfer ownership" } }; db.families[0].pending_owner = args.p_to; return { data: null, error: null }; }
      if (name === "accept_ownership") {
        if (db.families[0].pending_owner !== ME) return { data: null, error: { message: "There is no ownership offer for you in this family" } };
        db.family_members.forEach(m => { if (m.role === "owner") m.role = "parent"; if (m.user_id === ME) m.role = "owner"; }); db.families[0].pending_owner = null; return { data: null, error: null };
      }
      if (name === "correct_medicine_dose") {   // same rules as the migration; the real SQL is proven in tests/db/test_medicine_dose.py
        const a = db.activities.find(x => x.id === args.p_activity_id); if (!a) return { data: null, error: { message: "Record not found" } };
        const t = db.tasks.find(x => x.id === a.data?.dose_task_id);
        const nxt = t && db.tasks.find(x => x.id !== t.id && !x.completed_at && x.title === t.title && x.baby_id === a.baby_id && x.created_at >= a.created_at);
        if (nxt) db.tasks.splice(db.tasks.indexOf(nxt), 1);
        if (t) { t.completed_at = null; t.skipped_at = null; }
        db.dose_record_corrections.push({ removed_record: a, dose_task_id: t?.id, reason: args.p_reason ?? null }); db.activities.splice(db.activities.indexOf(a), 1);
        return { data: { result: "corrected" }, error: null };
      }
      if (name === "remove_family_member") { const i = db.family_members.findIndex(m => m.user_id === args.p_user); if (i >= 0) db.family_members.splice(i, 1); return { data: null, error: null }; }
      return { data: "fam1", error: null };
    },
    auth: { getSession: async () => ({ data: { session: sess } }), onAuthStateChange: () => {}, signOut: async () => ({}), signInWithPassword: async () => ({ data: { session: sess } }),
      refreshSession: async () => { window.__refreshes = (window.__refreshes || 0) + 1; if (window.__refreshFails) return { data: { session: null }, error: { message: "Invalid Refresh Token: Refresh Token Not Found" } }; window.__authExpired = false; return { data: { session: sess }, error: null }; },
      signUp: async ({ options } = {}) => { window.__signUpData = options?.data || null; return { data: { session: null, user: { id: "new-user", user_metadata: options?.data || {} } }, error: null }; },
      updateUser: async ({ data } = {}) => { sess.user.user_metadata = { ...(sess.user.user_metadata || {}), ...(data || {}) }; return { data: { user: JSON.parse(JSON.stringify(sess.user)) }, error: null }; } },
    storage: { from: () => ({
      upload: async (p, f) => { window.__uploads = (window.__uploads || []).concat([{ path: p, type: f?.type, size: f?.size }]); return { data: { path: p }, error: null }; },
      remove: async ps => { window.__removed = (window.__removed || []).concat(ps); return { data: [], error: null }; },
      createSignedUrl: async p => ({ data: { signedUrl: window.__photoSvg(p) }, error: null }),
      createSignedUrls: async ps => ({ data: ps.map(p => ({ path: p, signedUrl: window.__photoSvg(p), error: null })), error: null }) }) },
    functions: { invoke: async (name, { body, method } = {}) => {
      if (name === "push" && body?.action === "test") {   // test notification: what Apple answered for each of my phones
        window.__pushTests = (window.__pushTests || 0) + 1;
        const mine = db.push_subscriptions.filter(s => s.user_id === ME), how = window.__pushAnswer || "ok";
        const results = mine.map(s => how === "ok" ? { endpoint: s.endpoint, service: "web.push.apple.com", ok: true, status: 201, reason: "" }
          : how === "expired" ? { endpoint: s.endpoint, service: "web.push.apple.com", ok: false, status: 410, reason: "ExpiredSubscription" }
          : { endpoint: s.endpoint, service: "web.push.apple.com", ok: false, status: 403, reason: "BadJwtToken" });
        if (how === "expired") db.push_subscriptions = db.push_subscriptions.filter(s => s.user_id !== ME);
        return { data: { results }, error: null };
      }
      if (name === "push") return { data: { publicKey: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" }, error: null };
      window.__invoked = (window.__invoked || []).concat([{ name, body }]);
      if (name === "delete-account") {   // like the real function: last parent erases the family, otherwise just leaves
        if (body?.confirm !== "DELETE") return { data: { error: "not_confirmed" }, error: null };
        const others = db.family_members.filter(m => m.user_id !== ME);
        if (!others.length) Object.keys(db).forEach(t => { if (Array.isArray(db[t])) db[t] = db[t].filter(r => r.family_id !== "fam1" && r.id !== "fam1"); });
        else db.family_members = others;
        window.__deleted = true; return { data: { ok: true }, error: null };
      }
      if (opts.ai === "off") return { data: { error: "not_configured" }, error: null };
      if (name === "ai-assistant" && opts.ai === "limit") return { data: { error: "limit", message: "You've reached today's limit of 80 AI requests. It resets over the next 24 hours." }, error: null };
      if (name === "ai-assistant" && opts.ai === "billing") return { data: { error: "billing", message: "The AI account has no credit left. Add credit or billing at console.anthropic.com (Settings, Billing), then try again." }, error: null };
      if (name === "ai-assistant") {
        const save = (kind, role, content) => db.ai_messages.push({ id: id(), user_id: ME, family_id: "fam1", baby_id: body.baby_id, kind, role, content, created_at: iso(Date.now() + db.ai_messages.length) });
        if (body.action === "chat") { save("chat", "user", body.message); const reply = "Here are some ideas about **" + body.message.slice(0, 20) + "**:\n- tip one\n- tip two\nSee your doctor if worried."; save("chat", "assistant", reply); return { data: { reply }, error: null }; }
        if (body.action === "parse_log") {
          save("voice", "user", body.text); const t = body.text.toLowerCase(), entries = [];
          if (t.includes("breast")) entries.push({ kind: "feeding", title: "Breastfeeding", details: "Side: Right · Amount: 20 ml", occurred_local: body.now_local, uncertain: false, flags: [] });
          if (t.includes("wet")) entries.push({ kind: "diaper", title: "Wet", details: "", occurred_local: body.now_local, uncertain: true, flags: ["Check the time"] });
          return { data: { entries, note: entries.length ? "" : "I couldn't find anything to log in that." }, error: null };
        }
      }
      return { data: { draft: { readable: true, was_sick: true, issue: "Cold and cough", symptoms: "runny nose, fever 38.5°C", diagnosis: "Upper respiratory tract infection", doctor_name: "Dr. Rao",
        medicines: [{ name: "Paracetamol drops 100 mg/ml", dose: "0.6 ml", frequency: "TDS", repeat_hours: 8, duration_days: 3, notes: "if fever" }, { name: "Saline nasal drops", dose: "2 drops", frequency: "SOS", repeat_hours: null, uncertain: true }],
        warnings: "Second medicine is hard to read." } }, error: null };
    } },
    channel: () => { const c = { on: () => c, subscribe: () => c }; return c; },
    removeChannel: () => {}
  }) };
})();

// Kangabooh review environment: synthetic families for the owner's review. REVIEW ONLY: never shipped with the app.
// Served by tools/review/review_server.py right after tests/mock-supabase.js (the in-memory fake database), before
// app.js loads. It fills window.__db with plausible, obviously invented records for the chosen scenario
// (window.__REVIEW.seed) and, once the app has opened, takes the reviewer to the scenario's first screen
// (window.__REVIEW.start). Nothing here is clinical guidance: medicines, vaccines and visits are records a parent
// typed in, with doses "as prescribed"; the app never suggests vaccine dates and this file only records past doses.
(function () {
  var R = window.__REVIEW || {}, db = window.__db, cfg = R.seed || {};
  if (!db) return;
  var ME = "user-me", PARTNER = "user-partner", MOM = "user-mom";
  var M = 60000, H = 3600000, DAY = 86400000, now = Date.now();
  var n = 1, rid = function (p) { return "rv-" + p + "-" + (n++); };
  var iso = function (t) { return new Date(t).toISOString(); };
  var pad = function (x) { return (x < 10 ? "0" : "") + x; };
  var ld = function (t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  var dobMs = function (b) { return new Date(b.date_of_birth + "T00:00:00").getTime(); };
  var ageDays = function (b) { return Math.floor((now - dobMs(b)) / DAY); };
  // A small repeatable wobble so two children never get identical numbers.
  var seedN = 7; function wob(k) { seedN = (seedN * 9301 + 49297 + k) % 233280; return seedN / 233280; }
  function stage(days) { return days < 42 ? "newborn" : days < 160 ? "infant" : days < 215 ? "solids" : days < 365 ? "explorer" : "toddler"; }

  // ---------- new account from zero: signed out, empty database, create_family adds this person ----------
  if (cfg.signup) {
    ["babies", "activities", "tasks", "documents", "growth_records", "notifications", "reminder_rules", "care_notes"].forEach(function (t) { db[t] = []; });
    db.family_members = []; db.profiles = db.profiles.filter(function (p) { return p.user_id !== ME; });
    var mk = window.supabase.createClient;
    window.supabase.createClient = function () {
      var c = mk.apply(this, arguments), rpc = c.rpc, listeners = [], sess = null;
      c.rpc = function (name, args) {
        if (name === "create_family") {   // like the database function: the creator becomes the owner of a new space
          db.families[0].name = (args && args.p_name) || "Our family";
          if (!db.family_members.some(function (m) { return m.user_id === ME; })) db.family_members.push({ family_id: "fam1", user_id: ME, role: "owner", all_children: true, health_access: true });
          return Promise.resolve({ data: "fam1", error: null });
        }
        return rpc.apply(this, arguments);
      };
      var start = function (data) { sess = { user: { id: ME, email: "new.parent@example.test", user_metadata: data || {} } }; listeners.forEach(function (f) { setTimeout(function () { f("SIGNED_IN", sess); }, 0); }); return sess; };
      c.auth.getSession = function () { return Promise.resolve({ data: { session: sess } }); };
      c.auth.onAuthStateChange = function (f) { listeners.push(f); return { data: { subscription: { unsubscribe: function () {} } } }; };
      c.auth.signUp = function (o) { var s = start(o && o.options && o.options.data); return Promise.resolve({ data: { session: s, user: s.user }, error: null }); };
      c.auth.signInWithPassword = function () { var s = start({ privacy_consent_version: "2026-11-30", guardian_confirmed: true }); return Promise.resolve({ data: { session: s }, error: null }); };
      c.auth.signOut = function () { sess = null; listeners.forEach(function (f) { f("SIGNED_OUT", null); }); return Promise.resolve({}); };
      var upd = c.auth.updateUser;
      c.auth.updateUser = function (o) { if (sess && o && o.data) sess.user.user_metadata = Object.assign({}, sess.user.user_metadata, o.data); return sess ? Promise.resolve({ data: { user: JSON.parse(JSON.stringify(sess.user)) }, error: null }) : upd.apply(this, arguments); };
      return c;
    };
    hooks(); return;
  }
  if (!cfg.family) { hooks(); return; }

  // ---------- the family ----------
  var kids = db.babies;
  kids[0].name = cfg.names ? cfg.names[0] : kids[0].gender === "girl" ? "Myra" : "Aarav";
  if (kids[1] && cfg.names && cfg.names[1]) kids[1].name = cfg.names[1];
  if (cfg.sibling) {   // a second child with its own birthday, gender and records (siblings of different ages)
    kids.push({ id: "baby2", family_id: "fam1", name: cfg.sibling.name, date_of_birth: ld(now - cfg.sibling.ageDays * DAY), gender: cfg.sibling.gender,
      photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: true, created_at: iso(now - cfg.sibling.ageDays * DAY + DAY) });
  }
  // Replace the test suite's generic newborn day with records that fit each child's age.
  db.activities = []; db.growth_records = []; db.tasks = []; db.documents = []; db.notifications = []; db.reminder_rules = [];
  if (cfg.people) {   // e.g. a grandparent or nanny on this phone: rename "me", and mum joins as a parent
    var me = db.profiles.find(function (p) { return p.user_id === ME; });
    if (me) Object.assign(me, cfg.people.me);
    db.family_members.push({ family_id: "fam1", user_id: MOM, role: "parent", all_children: true, health_access: true });
    db.profiles.push({ user_id: MOM, display_name: "Diksha", parent_role: "mother", last_seen_at: iso(now - 35 * M) });
  }
  var mum = cfg.people ? MOM : ME;

  function act(b, kind, title, details, at, extra) {
    var a = Object.assign({ id: rid("a"), family_id: "fam1", baby_id: b.id, kind: kind, title: title, details: details || "", occurred_at: iso(at), created_at: iso(at),
      created_by: wob(1) < 0.55 ? mum : PARTNER, in_progress: false, ended_at: null, data: {} }, extra || {});
    db.activities.push(a);
    if (kind === "growth" && window.__syncGrowth) window.__syncGrowth(a);
    return a;
  }

  // ---------- a believable last day and a half ----------
  var P = {
    newborn:  { feed: 2.7, awake: 1.1, nap: [1.4, 2.1], wake: 3.0, diaper: 2.8, milk: "breast", bed: 20.5, up: 6.5, meals: [] },
    infant:   { feed: 3.2, awake: 1.8, nap: [0.9, 1.6], wake: 4.5, diaper: 3.4, milk: "mixed", bed: 20.5, up: 6.5, meals: [] },
    solids:   { feed: 3.6, awake: 2.3, nap: [0.8, 1.5], wake: 6.0, diaper: 3.8, milk: "bottle", bed: 20.25, up: 6.5, meals: [[12.5, "Lunch"]] },
    explorer: { feed: 4.2, awake: 3.0, nap: [1.0, 1.5], wake: 0, diaper: 4.0, milk: "bottle", bed: 20, up: 6.5, meals: [[8, "Breakfast"], [12.5, "Lunch"], [18.75, "Dinner"]] },
    toddler:  { feed: 0, awake: 5.0, nap: [1.6, 1.8], wake: 0, diaper: 3.4, milk: "cup", bed: 20, up: 6.75, meals: [[8, "Breakfast"], [12.5, "Lunch"], [16, "Snack"], [19, "Dinner"]] }
  };
  var TRIED = ["Ragi porridge", "Banana", "Moong dal khichdi", "Apple puree", "Sweet potato", "Curd", "Idli", "Pear", "Carrot", "Suji upma", "Papaya", "Paneer"];
  function hoursAt(dayStart, h) { return dayStart + h * H; }
  function midnight(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function dayLog(b) {
    var st = stage(ageDays(b)), p = P[st], from = now - 34 * H, until = now - 8 * M, list = [];
    var keep = function (s, e) { return s >= from && s <= until && (!e || e <= now - 3 * M); };
    var sleeps = [], side = 0, fedTimes = [];
    // nights (yesterday's and, after midnight or late evening, tonight's)
    [-2, -1, 0].forEach(function (k) {
      var d0 = midnight(now) + k * DAY, s = hoursAt(d0, p.bed), e = Math.min(hoursAt(d0 + DAY, p.up), until - 20 * M);
      if (e - s < H) return;
      if (p.wake) { var t = s; while (t + p.wake * H < e) { sleeps.push([t, t + p.wake * H, "Night sleep"]); fedTimes.push(t + p.wake * H + 4 * M); t += p.wake * H + 35 * M; } sleeps.push([t, e, "Night sleep"]); }
      else sleeps.push([s, e, "Night sleep"]);
      // days
      var ds = hoursAt(d0 + DAY, p.up), de = hoursAt(d0 + DAY, p.bed), t2 = ds + p.awake * H, i = 0;
      while (t2 + 0.5 * H < de) { var len = (p.nap[0] + (p.nap[1] - p.nap[0]) * wob(i)) * H, ne = Math.min(t2 + len, de - 10 * M); sleeps.push([t2, ne, "Nap"]); t2 = ne + p.awake * H; i++; }
      if (p.feed) for (var f = ds + 10 * M; f < de; f += p.feed * H) fedTimes.push(f);
      else { fedTimes.push(ds + 15 * M); fedTimes.push(de - 30 * M); }
      p.meals.forEach(function (m) { var at = hoursAt(d0 + DAY, m[0]); if (keep(at)) list.push(["meal", at, m[1]]); });
      for (var dd = ds + 5 * M; dd < de; dd += p.diaper * H) list.push(["diaper", dd]);
      if (st === "toddler") { list.push(["potty", ds + 2.2 * H]); list.push(["potty", ds + 7.6 * H]); }
      list.push(["bath", hoursAt(d0 + DAY, st === "newborn" ? 11 : 19.4)]);
    });
    sleeps.forEach(function (s) {
      if (!keep(s[0], s[1])) return;
      var mins = Math.round((s[1] - s[0]) / M);
      act(b, "sleep", s[2], "Duration: " + (mins >= 60 ? (Math.round(mins / 30) / 2) + " hours" : mins + " min"), s[0], { ended_at: iso(s[1]), data: { sleep_type: s[2] === "Nap" ? "nap" : "night" } });
    });
    fedTimes.forEach(function (t, i) {
      // a feed that falls in a nap waits until the nap ends
      sleeps.forEach(function (s) { if (s[2] === "Nap" && t > s[0] && t < s[1]) t = s[1] + 5 * M; });
      if (!keep(t)) return;
      if (p.milk === "breast" || (p.milk === "mixed" && i % 2 === 0)) { side = 1 - side; act(b, "feeding", "Breastfeeding", "Side: " + (side ? "Left" : "Right") + " · Duration: " + [10, 15, 15, 20][i % 4] + " min", t); }
      else if (p.milk === "cup") act(b, "feeding", "Bottle", "Amount: " + [150, 180][i % 2] + " ml", t);
      else act(b, "feeding", st === "infant" ? "Expressed milk" : "Formula", "Amount: " + (st === "infant" ? [120, 130, 140][i % 3] : [150, 170, 180][i % 3]) + " ml", t);
    });
    var tried = foodsFor(b), mi = 0;
    list.forEach(function (x, i) {
      if (!keep(x[1])) return;
      if (x[0] === "diaper") act(b, "diaper", ["Wet", "Wet + poop", "Wet"][i % 3], i % 3 === 1 ? "Diaper colour: " + (st === "newborn" ? "Mustard" : "Brown") + " · Consistency: Soft" : "", x[1]);
      else if (x[0] === "potty") act(b, "potty", i % 2 ? "Pee in potty" : "Tried, nothing", i % 2 ? "Prompt: We reminded" : "", x[1]);
      else if (x[0] === "bath") act(b, "bath", st === "newborn" ? "Sponge bath" : "Full bath", "", x[1]);
      else if (x[0] === "meal" && tried.length) {
        var foods = [tried[mi % tried.length], tried[(mi + 3) % tried.length]].filter(function (f, j, a) { return a.indexOf(f) === j; }); mi++;
        if (st === "solids") foods = foods.slice(0, 1);
        act(b, "food", x[2], "Foods: " + foods.join(", ") + " · Amount: " + (st === "solids" ? "A few spoons" : "Half a bowl") + " · Liked: " + (mi % 3 ? "Loved it" : "Okay"), x[1], { data: { foods: foods, meal: x[2] } });
      }
    });
  }
  // Foods tried since about 6 months: the first taste of each, a few weeks apart, plus the meals above.
  function foodsFor(b) {
    var d = ageDays(b); if (d < 170) return [];
    var start = dobMs(b) + 172 * DAY, span = Math.max(4 * DAY, now - start - DAY), count = Math.min(TRIED.length, 2 + Math.floor((d - 170) / 14));
    return TRIED.slice(0, count).map(function (f, i) { return { f: f, at: start + span * i / count }; }).map(function (x) { return x.f; });
  }
  function firstTastes(b) {
    var d = ageDays(b); if (d < 170) return;
    var start = dobMs(b) + 172 * DAY, list = foodsFor(b), span = Math.max(4 * DAY, now - start - 2 * DAY);
    list.forEach(function (f, i) {
      var at = start + span * i / list.length + 12.5 * H - (start % DAY);
      act(b, "food", "Lunch", "Foods: " + f + " · Amount: A taste · Liked: " + (i % 4 === 3 ? "Okay" : "Loved it") + " · Reaction: None", Math.min(at, now - 2 * DAY), { data: { foods: [f], meal: "Lunch" } });
    });
  }
  // The same rules as the database trigger (and the mock): food entries roll up into baby_foods.
  function rollFoods(b) {
    var agg = {};
    db.activities.filter(function (a) { return a.baby_id === b.id && a.kind === "food"; }).sort(function (x, y) { return x.occurred_at < y.occurred_at ? -1 : 1; }).forEach(function (a) {
      (a.data.foods || []).forEach(function (f) { var k = f.trim().toLowerCase(), g = agg[k] = agg[k] || { food: f, first: a.occurred_at, n: 0 }; g.last = a.occurred_at; g.n++; var lk = (a.details.match(/Liked:\s*([^·]+?)\s*(?:·|$)/) || [])[1]; if (lk) g.liked = lk; });
    });
    Object.keys(agg).forEach(function (k) { var g = agg[k]; db.baby_foods.push({ id: rid("f"), family_id: "fam1", baby_id: b.id, food: g.food, food_key: k, allergy: false, notes: null, created_at: g.first, first_tried_at: g.first, last_tried_at: g.last, times: g.n, liked: g.liked || null, reaction: null, reaction_at: null }); });
  }

  // ---------- growth: measurements typed in at check-ups (typical-looking values, invented) ----------
  var MO = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 15, 18, 21, 24, 30];
  var MED = {
    boy:  { w: [3.3, 4.5, 5.6, 6.4, 7.0, 7.5, 7.9, 8.3, 8.6, 8.9, 9.6, 10.3, 10.9, 11.5, 12.2, 13.3], l: [49.9, 54.7, 58.4, 61.4, 63.9, 65.9, 67.6, 69.2, 70.6, 72.0, 75.7, 79.1, 82.3, 85.1, 87.8, 91.9], h: [34.5, 37.3, 39.1, 40.5, 41.6, 42.6, 43.3, 44.0, 44.5, 45.0, 46.1, 46.8, 47.4, 47.9, 48.3, 48.9] },
    girl: { w: [3.2, 4.2, 5.1, 5.8, 6.4, 6.9, 7.3, 7.6, 7.9, 8.2, 8.9, 9.6, 10.2, 10.9, 11.5, 12.7], l: [49.1, 53.7, 57.1, 59.8, 62.1, 64.0, 65.7, 67.3, 68.7, 70.1, 74.0, 77.5, 80.7, 83.7, 86.4, 90.7], h: [33.9, 36.5, 38.3, 39.5, 40.6, 41.5, 42.2, 42.8, 43.4, 43.8, 44.9, 45.7, 46.2, 46.7, 47.2, 47.9] }
  };
  function med(g, k, months) {
    var t = MED[g === "girl" ? "girl" : "boy"][k];
    for (var i = 1; i < MO.length; i++) if (months <= MO[i]) return t[i - 1] + (t[i] - t[i - 1]) * (months - MO[i - 1]) / (MO[i] - MO[i - 1]);
    return t[t.length - 1];
  }
  function growth(b) {
    var d = ageDays(b), f = 0.97 + wob(3) * 0.06, days = [0];
    if (d < 21) days = [0, 4, Math.max(6, d - 1)];
    else [5, 14, 42, 75, 105, 135, 183, 228, 274, 365, 456, 548, 640, 730].forEach(function (x) { if (x < d - 2) days.push(x); });
    days.forEach(function (x, i) {
      var at = dobMs(b) + x * DAY + 10.5 * H, m = x / 30.44, w = med(b.gender, "w", m) * f;
      if (x > 0 && x < 8) w = med(b.gender, "w", 0) * f * (x < 6 ? 0.94 : 0.98);   // newborns lose a little first
      act(b, "growth", "Weight", "Measurement: " + w.toFixed(2) + " kg", at);
      if (i % 2 === 0 || i === days.length - 1) {
        act(b, "growth", "Height", "Measurement: " + (med(b.gender, "l", m) * (0.99 + wob(5) * 0.02)).toFixed(1) + " cm", at + M);
        act(b, "growth", "Head circumference", "Measurement: " + (med(b.gender, "h", m) * (0.99 + wob(6) * 0.02)).toFixed(1) + " cm", at + 2 * M);
      }
    });
  }

  // ---------- health records ----------
  var VAX = [[1, "At birth", ["BCG", "OPV 0", "Hepatitis B 1"]], [44, "6 weeks", ["Pentavalent 1", "OPV 1", "Rotavirus 1", "fIPV 1", "PCV 1"]],
    [73, "10 weeks", ["Pentavalent 2", "OPV 2", "Rotavirus 2"]], [101, "14 weeks", ["Pentavalent 3", "OPV 3", "Rotavirus 3", "fIPV 2", "PCV 2"]],
    [276, "9 months", ["MR 1", "PCV booster"]], [490, "16 months", ["MR 2", "DPT booster 1", "OPV booster"]]];
  function health(b, i) {
    var d = ageDays(b), dob = dobMs(b), doc = "Dr. Mehta";
    // vaccinations the parent recorded as given (past dates only; Kangabooh never suggests dates)
    VAX.forEach(function (g) { if (g[0] < d - 1) g[2].forEach(function (name) { var on = ld(dob + g[0] * DAY);
      db.vaccinations.push({ id: rid("v"), family_id: "fam1", baby_id: b.id, name: name, age_label: g[1], due_on: on, given_on: on, status: "given", place: "City Children's Clinic", batch_no: null, notes: null, certificate_path: null, source_task_id: null, from_auto_list: false, created_at: iso(dob + g[0] * DAY) }); }); });
    // the last visit, with the doctor's note as a document
    var visit = now - Math.min(Math.max(3, d - 2), 12 + i * 3) * DAY;
    db.documents.push({ id: rid("d"), family_id: "fam1", baby_id: b.id, doctor_name: doc, visit_date: ld(visit), notes: "Routine check-up. Weight and length written in the growth record. (Sample note.)", file_path: "fam1/" + b.id + "/rv-visit.pdf", created_at: iso(visit) });
    // an upcoming appointment
    var appt = midnight(now) + (5 + i) * DAY + 10.5 * H;
    var ap = { id: rid("ap"), family_id: "fam1", baby_id: b.id, reason: d < 30 ? "Weight check" : "Routine check-up", starts_at: iso(appt), doctor_name: doc, place: "City Children's Clinic", notes: "Ask about sleep at night\nBring the vaccination card", status: "scheduled", document_id: null, created_at: iso(now - 2 * DAY) };
    db.appointments.push(ap);
    // a medicine plan with dose records: daily drops as prescribed (ongoing) and, from 3 months, a short course
    var vit = { id: rid("m"), family_id: "fam1", baby_id: b.id, kind: "supplement", name: "Vitamin D drops", dose: "As prescribed", repeat_hours: 24, start_on: ld(dob + 7 * DAY), end_on: null, active: true, notes: "Prescribed by " + doc, illness_id: null, created_at: iso(dob + 7 * DAY) };
    db.medications.push(vit);
    var plans = [vit];
    if (d >= 90) {
      var sal = { id: rid("m"), family_id: "fam1", baby_id: b.id, kind: "medicine", name: "Saline nose drops", dose: "As prescribed", repeat_hours: 8, start_on: ld(now - DAY), end_on: ld(now + 2 * DAY), active: true, notes: "For a blocked nose, from the visit note", illness_id: null, created_at: iso(now - DAY - 2 * H) };
      db.medications.push(sal); plans.push(sal);
    }
    plans.forEach(function (m) {
      var step = m.repeat_hours * H, last = now - (m.repeat_hours === 24 ? 3.5 * H : 2 * H);
      for (var t = last, k = 0; t > now - 2 * DAY && k < 6; t -= step, k++) {
        if (t < new Date(m.start_on + "T00:00:00").getTime()) break;
        act(b, "medicine", m.name, "Medicine status: Given · " + m.dose, t, { data: { status: "Given", medication_id: m.id } });
      }
      db.tasks.push({ id: rid("t"), family_id: "fam1", baby_id: b.id, title: m.name, description: m.dose, due_at: iso(last + step), repeat_hours: m.repeat_hours, category: "medicine", medication_id: m.id,
        completed_at: null, created_at: iso(last), created_by: ME, repeat_until: m.end_on ? m.end_on + "T23:59:00.000Z" : null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null });
    });
    db.medical_profiles.push({ id: rid("mp"), family_id: "fam1", baby_id: b.id, blood_group: i ? "O+" : "B+", allergies: [], conditions: [], updated_at: iso(now - 20 * DAY) });
    return ap;
  }

  // ---------- routines: tasks, reminder rules, inbox ----------
  function routines(b, ap) {
    var st = stage(ageDays(b)), task = function (o) { var t = Object.assign({ id: rid("t"), family_id: "fam1", baby_id: b.id, description: "", repeat_hours: null, category: "task", completed_at: null, created_at: iso(now - DAY), created_by: ME, repeat_until: null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null }, o); db.tasks.push(t); return t; };
    var book = task({ title: "Call the clinic to confirm the check-up", due_at: iso(now + 3 * H), assigned_to: PARTNER });
    task({ title: st === "toddler" ? "Pack the park bag" : "Wash and sterilise bottles", due_at: iso(midnight(now) + 21 * H), repeat_hours: 24 });
    task({ title: st === "newborn" ? "Buy size 1 diapers" : st === "toddler" ? "Buy size 5 diapers" : "Buy size 3 diapers", due_at: null, completed_at: iso(now - 26 * H), completed_by: PARTNER });
    task({ title: "Send photos to Nani", due_at: iso(now - 2 * H), category: "task" });
    var fi = st === "newborn" ? 150 : st === "infant" ? 180 : 240;
    db.reminder_rules.push({ id: rid("r"), family_id: "fam1", baby_id: b.id, kind: "feeding", interval_minutes: fi, effective_from: "2000-01-01T00:00:00Z" }, { id: rid("r"), family_id: "fam1", baby_id: b.id, kind: "diaper", interval_minutes: 180, effective_from: "2000-01-01T00:00:00Z" });
    var note = function (o) { db.notifications.push(Object.assign({ id: rid("n"), user_id: ME, family_id: "fam1", baby_id: b.id, body: "", silent: false, read_at: null, dismissed_at: null, snoozed_until: null, pushed_at: null }, o)); };
    note({ key: "task:" + book.id, kind: "task", title: "✓ Call the clinic to confirm the check-up", body: b.name + " · due today", created_at: iso(now - 25 * M) });
    var dose = db.tasks.find(function (t) { return t.baby_id === b.id && t.category === "medicine"; });
    if (dose) note({ key: "medicine:" + dose.id, kind: "medicine", title: "💊 " + dose.title + " due soon", body: b.name, created_at: iso(now - 70 * M), read_at: iso(now - 60 * M) });
    if (ap) note({ key: "appt:" + ap.id, kind: "appointment", title: "📅 " + ap.reason + " with " + ap.doctor_name, body: b.name + " · " + new Date(ap.starts_at).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }), created_at: iso(now - 3 * H) });
    note({ key: "report:" + ld(now), kind: "report", title: "📊 " + b.name + "'s week is ready", body: "Feeds, sleep and diapers at a glance", created_at: iso(now - 9 * H), read_at: iso(now - 8 * H) });
  }

  // ---------- memories: milestones, firsts, words, foods, an album ----------
  function memories(b) {
    var d = ageDays(b), dob = dobMs(b), photo = function (k) { return " · Photo: fam1/" + b.id + "/rv-" + k + ".jpg"; }, made = [];
    var mem = function (title, text, atDay, ph) {
      if (atDay > d - 0.2) return null;
      var a = act(b, "note", title, text + (ph ? photo(ph) : ""), dob + atDay * DAY + 11 * H);
      if (title === "Milestone") db.baby_milestones.push({ id: rid("ms"), family_id: "fam1", baby_id: b.id, milestone_key: "memory:" + a.id, domain: "other", title: text, achieved_on: ld(a.occurred_at), note: null, photo_path: ph ? "fam1/" + b.id + "/rv-" + ph + ".jpg" : null, memory_id: a.id, created_at: a.occurred_at });
      made.push(a); return a;
    };
    mem("Photo memory", "Home from the hospital", 2, "home");
    mem("First time", "First bath at home", 6, "bath");
    mem("Photo memory", "Nani's first cuddle", Math.min(8, d - 1), "nani");
    mem("Milestone", "First real smile", 38, "smile");
    mem("Milestone", "Rolled over by herself".replace("herself", b.gender === "girl" ? "herself" : "himself"), 128, "roll");
    mem("First time", "First taste of ragi porridge", 173, "ragi");
    mem("Milestone", "Sat up without help", 205, "sit");
    mem("Milestone", "Started crawling", 250, "crawl");
    mem("Photo memory", "Diwali with the cousins", 300, "diwali");
    mem("Milestone", "First steps", 390, "steps");
    mem("Photo memory", "First birthday", 365, "birthday");
    mem("First time", "First haircut", 470, "haircut");
    // built-in milestones the parent ticked, on this child's own dates
    [[40, "s2_smile", "social", "Smiles when you talk or smile"], [50, "t2_coo", "talking", "Makes sounds other than crying"], [60, "m2_head", "movement", "Holds head up during tummy time"],
     [110, "t4_coo", "talking", "Coos back when you talk"], [125, "m4_push", "movement", "Pushes up onto elbows on tummy"], [180, "s6_laugh", "social", "Laughs"], [195, "c6_reach", "thinking", "Reaches to grab a toy"],
     [270, "t9_babble", "talking", "Babbles “mamama”, “bababa”"], [280, "m9_sit", "movement", "Sits without support"], [350, "t12_wave", "talking", "Waves bye-bye"], [380, "m12_stand", "movement", "Pulls up to stand"],
     [430, "m15_steps", "movement", "Takes a few steps on their own"], [470, "t15_words", "talking", "Says one or two words besides mama/dada"], [520, "m18_walk", "movement", "Walks without holding on"]
    ].forEach(function (m) { if (m[0] < d - 1) db.baby_milestones.push({ id: rid("ms"), family_id: "fam1", baby_id: b.id, milestone_key: m[1], domain: m[2], title: m[3], achieved_on: ld(dob + m[0] * DAY), note: null, photo_path: null, memory_id: null, created_at: iso(dob + m[0] * DAY) }); });
    [[300, "Mama"], [330, "Dada"], [400, "Ball"], [440, "Paani"], [480, "Nani"], [515, "Bye-bye"], [600, "Doggy"], [680, "More"]].forEach(function (w) {
      if (w[0] < d - 1) db.baby_words.push({ id: rid("w"), family_id: "fam1", baby_id: b.id, word: w[1], first_said_on: ld(dob + w[0] * DAY), note: null, created_at: iso(dob + w[0] * DAY) });
    });
    var pics = made.filter(function (a) { return /Photo:/.test(a.details); });
    if (pics.length >= 2) {
      var al = { id: rid("al"), family_id: "fam1", baby_id: b.id, name: d < 60 ? "Our first weeks" : "Little moments", cover_activity_id: pics[0].id, created_by: ME, created_at: iso(now - 3 * DAY) };
      db.albums.push(al); pics.slice(0, 6).forEach(function (a) { db.album_items.push({ id: rid("ai"), album_id: al.id, activity_id: a.id, family_id: "fam1", created_at: iso(now - 3 * DAY) }); });
    }
  }

  kids.forEach(function (b, i) {
    seedN = 7 + i * 13;
    growth(b); firstTastes(b); dayLog(b); rollFoods(b);
    var ap = health(b, i); routines(b, ap); memories(b);
  });
  // A health temperature reading only where a scenario asks for one (none by default: no fever alert on Today).
  hooks();

  // ---------- after the app opens: go to the scenario's first screen; offline / review helpers ----------
  function hooks() {
    window.__reviewOffline = function (off) {
      try { Object.defineProperty(navigator, "onLine", { configurable: true, get: function () { return !off; } }); } catch (e) {}
      window.dispatchEvent(new Event(off ? "offline" : "online"));
      var pill = document.getElementById("rv-pill");
      if (!pill) { pill = document.createElement("button"); pill.id = "rv-pill"; pill.type = "button";
        pill.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 112px);z-index:99999;font:600 12px/1 system-ui,sans-serif;padding:7px 12px;border-radius:99px;border:1px solid rgba(0,0,0,.15);background:#FBEFC9;color:#3B2A12;box-shadow:0 2px 8px rgba(0,0,0,.12);cursor:pointer";
        pill.onclick = function () { window.__reviewOffline(navigator.onLine !== false); }; document.body.appendChild(pill); }
      pill.textContent = off ? "Review: phone offline · tap to reconnect" : "Review: online · tap to go offline";
    };
    var start = R.start, tries = 0;
    if (!start) return;
    var t = setInterval(function () {
      tries++;
      var ready = false;
      try { ready = typeof baby !== "undefined" && baby && document.querySelector("#app .shell") && typeof go === "function"; } catch (e) {}   // eslint-disable-line no-undef
      if (ready || tries > 150) {
        clearInterval(t);
        if (ready) setTimeout(function () { try { (new Function(start))(); window.__reviewStarted = true; } catch (e) { console.warn("review start:", e); } }, 350);
      }
    }, 100);
  }
})();
