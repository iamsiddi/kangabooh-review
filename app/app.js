/* Kangabooh PWA (formerly Baby Companion) */
const CONFIG_KEY = "babycompanion.supabase.config";
/* ---------- Environments: fail-closed ----------
   Production data is reachable ONLY from hosts explicitly listed below. Every other host (branch previews, custom
   preview domains, localhost, unknown domains) can use only a non-production project: the staging project, or a
   developer's own project saved on that device; otherwise the app refuses to start. A configuration that names the
   production project, or carries the production key, is refused anywhere except the listed production hosts.
   The keys here are public browser keys; data access is governed by sign-in and row-level security. */
const PRODUCTION = { ref: "enhmeldzskosmlnkkxqz", url: "https://enhmeldzskosmlnkkxqz.supabase.co", anonKey: "sb_publishable_TYhfqt-4lEL_x02w18jhhQ_JJNvbymS",
  hosts: ["baby-companion.pages.dev"] };   // add a host here only with the owner's production approval (e.g. app.kangabooh.com, D-025)
const STAGING_CONFIG = { url: "https://pgssjhtrztjvjsvniqhh.supabase.co", anonKey: "sb_publishable_mJ83adFIDUB60TATkygx3Q_2xGMwBDb" };   // staging (public values)
const SUPABASE_URL_RE = /^https:\/\/[a-z0-9]{16,40}\.supabase\.co$/;
function resolveEnv(host, saved, isMock) {
  if (isMock) return { env: "test", url: "http://mock.invalid", anonKey: "mock" };   // the browser tests' in-memory database
  const touchesProd = c => !!c && (String(c.url || "").includes(PRODUCTION.ref) || c.anonKey === PRODUCTION.anonKey);
  const valid = c => !!c && SUPABASE_URL_RE.test(String(c.url || "")) && typeof c.anonKey === "string" && c.anonKey.length > 10 && !/service_role|sb_secret_/i.test(c.anonKey);
  if (PRODUCTION.hosts.includes(host)) return { env: "production", url: PRODUCTION.url, anonKey: PRODUCTION.anonKey };   // saved settings ignored here
  if (STAGING_CONFIG.url) {
    if (touchesProd(STAGING_CONFIG) || !valid(STAGING_CONFIG)) return { env: "blocked", reason: "The staging settings are invalid or point at the live project." };
    return { env: "staging", url: STAGING_CONFIG.url, anonKey: STAGING_CONFIG.anonKey };
  }
  if (saved && valid(saved) && !touchesProd(saved)) return { env: "custom", url: saved.url, anonKey: saved.anonKey };
  if (saved && touchesProd(saved)) return { env: "blocked", reason: "This copy can't use the live database." };
  return { env: "blocked", reason: "This copy isn't connected to a test database yet." };
}
const savedConfig = () => { try { return JSON.parse(localStorage.getItem(CONFIG_KEY) || "null"); } catch { return null; } };
const getConfig = () => resolveEnv(location.hostname, savedConfig(), !!(window.supabase && window.supabase.__mock));

let supabaseClient = null, session = null, familyId = null, baby = null, currentTab = "home";
let realtimeChannel = null, reminderTimer = null, reminderListenersAdded = false, tickTimer = null, loadedUserId = null, pendingRefresh = false;
let viewDate = startOfDay(new Date());       // day shown in the Home timeline
let actsById = {};                           // activities currently on screen, for the edit sheet
let timersSupported = true;                  // false until supabase/migrations/20261125000000_timers_and_fixes.sql is applied
const app = document.getElementById("app");

/* ---------- small helpers ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// One date style everywhere ("27 Nov, 11:00 AM"); the browser's own order mixed "Nov 27" with "27 Nov".
// Dates always read day-month ("27 Nov", "Fri 27 Nov"), whatever the phone's language; times keep the phone's 12/24-hour setting.
// Day-month order in both languages; Hindi month and weekday names when Hindi is chosen (Western digits either way).
const DL = () => window.I18N?.lang === "hi" ? "hi-IN" : "en-GB";
const monShort = x => x.toLocaleDateString(DL(), { month: "short" });
const fmtDay = d => { const x = new Date(d); return `${x.getDate()} ${monShort(x)}`; };
const fmt = d => `${fmtDay(d)}, ${fmtTime(d)}`;
// Interim safeguard until qualified review (clinical-review package): health guidance says plainly that it hasn't been
// reviewed by a paediatrician yet, and always gives the safe next step. Never removes a warning; only adds honesty.
const REVIEW_NOTE = "Not yet reviewed by a paediatrician. If you're worried, call your doctor. Emergency: 112 / 108.";
// Hindi times carry a Hindi day period ("दोपहर 1:33", "रात 9:00") instead of am/pm; a phone set to the 24-hour clock gets "13:33".
const PHONE_24H = (() => { try { return /h2[34]/.test(new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions().hourCycle || ""); } catch { return false; } })();
const fmtTime = d => window.I18N?.lang === "hi" ? new Date(d).toLocaleTimeString("hi-IN", { hour: "numeric", minute: "2-digit", ...(PHONE_24H ? { hourCycle: "h23" } : { dayPeriod: "short" }) })
  : new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
// Reminder wording relative to now, always with a day word when it isn't today, so a missed
// 12:30 AM reminder reads "Overdue by 13h 8m · was due 12:30 AM" and never looks upcoming.
const durWords = ms => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 1) return "under a minute"; if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return h < 48 ? (r ? `${h}h ${r}m` : `${h}h`) : `${Math.round(h / 24)} days`; };
function dayWord(at) {
  const d = new Date(at), diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  return diff === 0 ? "" : diff === 1 ? HT("sh_yesterday_lc") : diff === -1 ? HT("sh_tomorrow_lc") : `${d.toLocaleDateString(DL(), { weekday: "short" })} ${fmtDay(d)}, `;
}
const clockAt = at => dayWord(at) + fmtTime(at);
// Never confuse missing records with missed care: hours past a due time almost always means nobody logged, not that the
// baby wasn't fed or changed. Past this gap the app says so neutrally instead of counting up an "overdue" in red.
// About a day with no entry (22 h past a feed/diaper estimate): certainly a logging gap. Shorter gaps keep the real
// "overdue" (a 12-hour gap in a newborn's feeds may be a genuine signal). Where that line sits is clinical-review item F4.
const LOG_GAP = 22 * 3600000;
const isLogGap = (at, now = Date.now()) => now - Number(at) > LOG_GAP;
// gap = true only for feed/diaper estimates (time since the last log + the interval). Scheduled tasks and medicine doses
// keep their real "overdue": a dose not marked is genuinely outstanding.
// Translated wording (L-4): Today, the log forms, sign-in and Dreamland read their words through HT(); English stays
// exactly as it was. Durations and day words follow the language (Hindi uses the oblique "2 घंटे पहले").
const isHi = () => window.I18N?.lang === "hi";
const enT = (k, v) => String(window.I18N?.raw?.en?.[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => (v && v[x] !== undefined ? v[x] : ""));
// A save toast that is quiet in English (QUIET_SAVE) stays quiet in Hindi; everything else shows in the chosen language.
const toastK = (k, v, a) => { if (!a && QUIET_SAVE.test(enT(k, v))) return; toast(HT(k, v), a); };
const durWordsL = ms => { if (!isHi()) return durWords(ms); const m = Math.max(0, Math.round(ms / 60000)); return m < 1 ? HT("home_under_min") : m < 48 * 60 ? I18N.dur(m * 60000) : HT("days_n", { n: Math.round(m / 1440) }); };
const dayWordL = at => { if (!isHi()) return dayWord(at); const d = new Date(at), diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  return diff === 0 ? "" : diff === 1 ? HT("home_yesterday") + " " : diff === -1 ? HT("home_tomorrow") + " " : `${d.toLocaleDateString("hi-IN", { weekday: "short" })} ${d.getDate()} ${d.toLocaleDateString("hi-IN", { month: "short" })}, `; };
const clockAtL = at => dayWordL(at) + fmtTime(at);
const fmtL = d => isHi() ? `${new Date(d).getDate()} ${new Date(d).toLocaleDateString("hi-IN", { month: "short" })}, ${fmtTime(d)}` : fmt(d);
const agoL = t => isHi() ? I18N.ago(Date.now() - new Date(t)) : ago(t);
const hrsL = m => isHi() && m ? `${Math.round(m / 6) / 10} ${HT("h")}` : hrs(m);
const whoL = w => w === "You" ? HT("you_word") : w;   // parentName() says "You" for this phone's parent
function dueText(at, now = Date.now(), gap = false) {
  const t = Number(at), d = t - now;
  if (gap && isLogGap(t, now)) return HT("home_due_gap");
  if (d < -60000) return gap ? HT("home_due_ago", { d: durWordsL(-d), at: clockAtL(t) }) : HT("home_overdue_by", { d: durWordsL(-d), at: clockAtL(t) });   // estimates are calm, never "overdue" (no guilt)
  if (d <= 60000) return HT("home_due_now_at", { at: clockAtL(t) });
  return HT("home_due_in", { d: durWordsL(d), at: clockAtL(t) });
}
const durShort = ms => isHi() ? durWordsL(ms) : durWords(ms).replace(" min", "m").replace("under a minute", "<1m");
const dueShort = (at, now = Date.now(), gap = false) => { const d = Number(at) - now; return gap && isLogGap(at, now) ? HT("home_not_lately") : d < -60000 ? (gap ? HT("home_due_ago_s", { d: durShort(-d) }) : HT("home_overdue_s", { d: durShort(-d) })) : d <= 60000 ? HT("home_due_now") : HT("home_next_at", { at: clockAtL(at) }); };
const dueSpan = (at, short = false, gap = false) => `<span class="${Number(at) < Date.now() - 60000 && !(gap && isLogGap(at)) ? (gap ? (typeof nightCare === "function" && nightCare() ? "" : "due-soft") : "due") : ""}" data-due${short ? "-short" : ""}="${Number(at)}"${gap ? ' data-gap="1"' : ""}>${short ? dueShort(at, Date.now(), gap) : dueText(at, Date.now(), gap)}</span>`;
function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
// Local (not UTC) date strings, so early-morning IST entries get the right day.
const localDateTime = d => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const localDate = d => localDateTime(d).slice(0, 10);
function ago(t) {
  const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return m + "m ago";
  if (m < 1440) return Math.floor(m / 60) + "h " + (m % 60) + "m ago";
  return Math.floor(m / 1440) + "d ago";
}
// Compact form for the Home tiles, e.g. "2h 18m".
function agoShort(t) {
  const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
  if (window.I18N?.lang === "hi") return m < 1 ? I18N.t("just_now") : m < 1440 ? I18N.dur(m * 60000) : I18N.t("days_n", { n: Math.floor(m / 1440) });
  if (m < 1) return "<1m";
  if (m < 60) return m + "m";
  if (m < 1440) return Math.floor(m / 60) + "h " + (m % 60) + "m";
  return Math.floor(m / 1440) + "d";
}
function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
}
const isMine = a => session?.user?.id && a.created_by === session.user.id;
// Parent names come from `profiles` (Phase 1); falls back to "Partner" before a parent sets theirs.
let profiles = {}, members = [], profilesSupported = false, familyKids = [];
// Parents and helpers see the latest notes (with author and time); the owner and parents leave notes for helpers
async function loadCareNotes() {
  const el = document.getElementById("care-notes"); if (!el) return;
  const [{ data, error }, { data: acks }] = await Promise.all([supabaseClient.from("care_notes").select("*").eq("family_id", familyId).order("created_at", { ascending: false }).limit(6),
    supabaseClient.from("care_note_acks").select("note_id,user_id,acked_at").eq("family_id", familyId)]);
  if (error) return;   // a server without the update: nothing to show
  const who = id => id === session.user.id ? HT("more_you_cap") : parentName(id), kidName = id => id ? (familyKids.find(k => k.id === id)?.name || "") : HT("more_notes_everyone");
  el.innerHTML = `<h3 class="notes-h">${HT("more_notes_title")}</h3>
    ${(data || []).map(n => { const gone = n.superseded_at ? HT("more_notes_replaced") : n.expires_at && new Date(n.expires_at) <= new Date() ? HT("more_notes_expired") : n.expires_at ? HT("more_notes_until", { when: fmt(n.expires_at) }) : "";
      const seen = (acks || []).filter(k => k.note_id === n.id).map(k => `${who(k.user_id)} · ${fmtTime(k.acked_at)}`);
      return `<div class="care-note ${n.kind}${n.superseded_at || (n.expires_at && new Date(n.expires_at) <= new Date()) ? " old" : ""}"><p>${n.kind === "handover" ? "🤝 " : "📝 "}${esc(n.body)}</p><small>${esc(who(n.author))} · ${esc(kidName(n.baby_id))} · ${fmt(n.created_at)}${gone ? " · " + esc(gone) : ""}</small>${n.kind === "instruction" ? `<small>${seen.length ? HT("more_notes_seen_by", { list: esc(seen.join(", ")) }) : HT("note_not_seen")}</small>` : ""}</div>`; }).join("") || `<p class="small muted">${HT("more_notes_none")}</p>`}
    ${canManage() ? `<div class="kb-note-compose"><label class="sr-only" for="note-kid">${HT("more_notes_for")}</label><select id="note-kid"><option value="">${HT("more_notes_for_everyone")}</option>${familyKids.map(k => `<option value="${k.id}">${HT("more_notes_for_name", { name: esc(k.name) })}</option>`).join("")}</select>
      <label class="sr-only" for="note-body">${HT("more_notes_label")}</label><textarea id="note-body" rows="2" maxlength="1000" placeholder="${HT("more_notes_ph")}"></textarea>
      <div class="chips note-expiry" role="radiogroup" aria-label="${HT("more_notes_how_long")}"><label class="chip"><input type="radio" name="note-exp" value="today" checked> ${HT("note_today")}</label><label class="chip"><input type="radio" name="note-exp" value="ongoing"> ${HT("note_ongoing")}</label></div>
      <p class="small muted">${HT("more_notes_replaces")}</p>
      <button class="secondary wide" onclick="addCareNote()">${HT("more_notes_leave")}</button></div>` : ""}`;
}
window.addCareNote = async () => {
  const body = document.getElementById("note-body").value.trim(), kid = document.getElementById("note-kid").value || null; if (!body) return;
  const today = document.querySelector('input[name="note-exp"]:checked')?.value !== "ongoing", end = new Date(); end.setHours(23, 59, 59, 0);
  const noteId = newId();   // made here: a resend can't add a second note (audit A-13)
  let { error } = await supabaseClient.from("care_notes").insert({ id: noteId, family_id: familyId, baby_id: kid, kind: "instruction", body, author: session.user.id, ...(today ? { expires_at: end.toISOString() } : {}) });
  if (error && sameIdDuplicate(error, noteId)) error = null;
  if (error) { toast(error.message); return; } toast(HT("more_t_note_saved")); loadCareNotes();
};
// Correcting a dose RECORD (e.g. tapped for the wrong twin): the record goes, the dose is open again; the wording makes
// clear that this changes the record only and does not reverse any medicine already given.
window.correctDoseRecord = async id => {
  if (viewOnly()) return;
  if (!await askConfirm(`${HT("dose_remove_title")}\n\n${HT("dose_remove_body")}`, { ok: HT("dose_remove_ok"), cancel: HT("dose_remove_keep") })) return;
  // Why (journey J-02): kept with the audit copy so a parent can see what happened to the record.
  const reason = await new Promise(res => { window.__doseReason = r => { closeSheet(); res(r); };
    openSheet(`<div class="sheet-head"><h2>${HT("dose_reason_q")}</h2><button class="sheet-close" onclick="__doseReason(null)" aria-label="${HT("health_close")}">×</button></div>
      <div class="dose-reasons">${["mistake", "wrong_child", "wrong_time", "not_given"].map(r => `<button class="secondary wide" onclick="__doseReason('${r}')">${HT("dose_reason_" + r)}</button>`).join("")}</div>`, HT("dose_reason_q")); });
  if (!reason) return;
  const { error } = await supabaseClient.rpc("correct_medicine_dose", { p_activity_id: id, p_reason: reason });
  if (error) { toast(isNetworkError(error) ? NEEDS_NET : error.message, 6000); return; }
  delete actsById[id]; homePatch(id, null); homeCache = null; closeSheet(); toast(HT("dose_removed")); helperData = null; renderApp();
};

/* ---------- Helper Mode (D-028: big buttons + the parents' note) ----------
   A view inside the same app, not a separate one: the same records, outbox (works offline), per-child access, dose
   safety function and children. Anyone can choose it (a preference per person on this phone), whatever their role;
   what they may do is decided by the server. Words come from i18n.js (English / Hindi). */
const HELPER_KEY = () => `bc.helper.${session?.user?.id || "x"}`;
const helperOn = () => { try { return localStorage.getItem(HELPER_KEY()) === "1"; } catch { return false; } };
window.setHelperView = on => { try { localStorage.setItem(HELPER_KEY(), on ? "1" : "0"); } catch { } currentTab = on ? "helper" : "home"; closeSheet(); renderApp(); };
const HT = (k, v) => { const s = window.I18N ? I18N.t(k, v) : k; return v && typeof s === "string" && s.includes("आप ने") ? s.replace(/आप ने/g, "आपने") : s; };
const kidG = b => (b?.gender === "girl" ? "f" : "m");
let helperStep = null, helperData = null;
// Audit v4 CS-07: the last Helper data per child stays on this phone (the parents' note, the acknowledgements, the latest
// records), so offline or after reopening, the helper still sees the instruction and what was last recorded, with the time
// it was loaded. Kept under bc.home.* so logging out removes it with the other phone copies.
const HELPER_COPY_KEY = cid => `bc.home.helper.${session?.user?.id || "x"}.${cid}`;
function saveHelperCopy(cid, d) { try { localStorage.setItem(HELPER_COPY_KEY(cid), JSON.stringify({ at: new Date().toISOString(), acts: d.acts.filter(a => !pendingIds.has(a.id)).slice(0, 40), notes: (d.notes || []).filter(n => !n.baby_id || n.baby_id === cid), acks: d.acks, phones: d.phones })); } catch { } }
function readHelperCopy(cid) { try { return JSON.parse(localStorage.getItem(HELPER_COPY_KEY(cid)) || "null"); } catch { return null; } }
// Audit v4 CS-01: loads for the child it is given and labels the answer with THAT child, never with whoever is on screen
// when the answer arrives.
async function loadHelper(cid = baby.id) {
  const dayStart = startOfDay(new Date()).toISOString(), soon = new Date(Date.now() + 12 * 3600000).toISOString();
  const [acts, notes, doses, profs, acks] = await Promise.all([
    supabaseClient.from("activities").select("*").eq("baby_id", cid).order("occurred_at", { ascending: false }).limit(60),
    supabaseClient.from("care_notes").select("*").eq("family_id", familyId).order("created_at", { ascending: false }).limit(30),
    supabaseClient.from("tasks").select("*").eq("baby_id", cid).eq("category", "medicine").is("completed_at", null).lte("due_at", soon).order("due_at").limit(6),
    supabaseClient.from("profiles").select("user_id,display_name,parent_role,contact_phone"),
    supabaseClient.from("care_note_acks").select("note_id,user_id,acked_at").eq("family_id", familyId)
  ]);
  const down = [acts, notes].some(r => r.error && (isNetworkError(r.error) || isOffline()));
  const copy = down ? readHelperCopy(cid) : null, doseRows = (doses.data || []).filter(t => t.baby_id === cid);
  doseRows.forEach(t => { tasksById[t.id] = t; });
  const rows = mergePending(acts.error ? (copy?.acts || []) : (acts.data || []), a => a.baby_id === cid);
  rows.forEach(a => { actsById[a.id] = a; });
  const d = { babyId: cid, acks: acks?.error ? (copy?.acks || []) : (acks?.data || []), acts: rows, notes: notes.error ? (copy ? copy.notes : null) : (notes.data || []), doses: doseRows,
    phones: profs.error ? (copy?.phones || []) : (profs.data || []).filter(p => p.contact_phone && p.user_id !== session.user.id && members.some(m => m.user_id === p.user_id && ["owner", "parent"].includes(m.role))), dayStart,
    copyAt: down ? copy?.at || null : null, unknown: down && !copy };   // loaded now, from this phone's copy (and when), or not known
  if (!down) saveHelperCopy(cid, d);
  return d;
}
// The child Helper Mode is showing, only when its own data is on screen (actions refuse otherwise, CS-01)
const helperKid = () => helperData && baby && helperData.babyId === baby.id ? baby : null;
async function renderHelper() {
  if (ackQueue().length && !isOffline()) flushAckQueue();   // a "Got it" saved offline goes now
  if (!helperData || helperData.babyId !== baby.id) {
    const vt = viewToken(), cid = baby.id; app.innerHTML = shell(skeleton());
    const d = await loadHelper(cid);
    if (viewStale(vt)) return;   // another child was chosen (or the screen changed) meanwhile: this answer is dropped
    helperData = d;
  }
  const D = helperData, g = kidG(baby), now = Date.now(), lang = window.I18N?.lang || "en";
  const live = D.acts.find(a => a.kind === "sleep" && a.in_progress && !stoppedLocally(a.id));
  const lastOf = k => D.acts.find(a => a.kind === k && !a.in_progress);
  // only what the records show: a running timer, a recorded wake-up in the last 12 hours, or "no recent record"
  const lastSleep = lastOf("sleep"), wokeAt = lastSleep ? new Date(lastSleep.ended_at || sleepEnd(lastSleep)) : null;
  const sleepLine = live ? HT("sleeping_for", { t: I18N.dur(now - new Date(live.occurred_at)), g })
    : wokeAt && now - wokeAt < 12 * 3600000 ? HT("woke_recorded", { t: I18N.ago(now - wokeAt) }) : HT("sleep_unknown");
  const pending = outboxRead().filter(r => r.baby_id === baby.id || (r.op && actsById[r.id]?.baby_id === baby.id)).length;
  const lf = lastOf("feeding"), ld = lastOf("diaper");
  // the current instruction only: not replaced by a newer one, not expired; for this child, else for everyone
  const activeNote = n => n.kind === "instruction" && !n.superseded_at && (!n.expires_at || new Date(n.expires_at) > now);
  const note = (D.notes || []).find(n => activeNote(n) && n.baby_id === baby.id) || (D.notes || []).find(n => activeNote(n) && !n.baby_id);
  const ackPending = !!note && ackWaiting(note.id), acked = note && (ackPending || (D.acks || []).some(k => k.note_id === note.id && k.user_id === session.user.id));
  const can = !isViewer(), exp = expectingKid(baby);   // chapter 0: nothing to log yet (a calm line, no tiles)
  // CS-07: with no connection, what this phone last loaded (and when); with nothing loaded, that it isn't known, never "no feed"
  const status = exp ? [] : D.unknown && !D.acts.length ? [HT("helper_offline_unknown")] : [sleepLine, lf ? HT("last_fed", { t: I18N.ago(now - new Date(lf.occurred_at)) }) : D.unknown ? "" : HT("no_feed_yet"), ld ? HT("last_diaper", { t: I18N.ago(now - new Date(ld.occurred_at)) }) : "",
    D.copyAt ? HT("helper_as_of", { time: fmt(D.copyAt) }) : D.unknown ? HT("helper_offline_unknown") : ""].filter(Boolean);
  const mine = D.acts.filter(a => a.created_by === session.user.id && new Date(a.occurred_at) >= new Date(D.dayStart));
  const tile = (cls, obj, label, on, extra = "", mark = "") => `<button class="hm-tile ${cls}${mark ? " has-mark" : ""}" onclick="${on}">${kbObj(obj, "hm-obj", 64)}${mark ? `<span class="hm-mark" aria-hidden="true">${mark}</span>` : ""}<span>${label}</span>${extra}</button>`;
  const step = helperStep;
  // Only the tiles that fit this child now (Growing Journey): milk methods in use, food, diaper or potty by day and night
  const HL = gjLayout() || { helper: ["feed", "diaper", "sleep", "medicine"], feedChoices: ["bottle", "breast"] };
  const FEED_TILE = { bottle: () => tile("tone-peach", "bottle", HT("bottle"), "helperLog('feeding','Bottle')"), breast: () => tile("tone-pink", "breastfeed", HT("breast"), "helperLog('feeding','Breastfeeding')"), cup: () => tile("tone-peach", "bottle", HT("gj_h_cup"), "helperLog('feeding','Cup')") };
  const HTILE = {
    feed: () => tile("tone-peach", "bottle", HT("feed"), "helperStep='feed';renderHelper()"),
    food: () => tile("tone-butter", "food", HT("gj_h_food"), "helperStep='food';renderHelper()"),
    diaper: () => tile("tone-blue", "diaper", HT("diaper"), "helperStep='diaper';renderHelper()"),
    potty: () => tile("tone-blue", "potty", HT("gj_h_potty"), "helperStep='potty';renderHelper()"),
    sleep: () => tile("tone-lilac", "moon", live ? HT("stop_sleep", { g }) : HT("start_sleep_btn", { g }), live ? `helperWake('${live.id}')` : "helperSleep()", live ? `<small>${HT("sleeping_now", { g })}</small>` : ""),
    medicine: () => tile("tone-mint", "dropper", HT("medicine"), "helperStep='medicine';renderHelper()", D.doses.length ? `<small>${D.doses.length} · ${fmtTime(D.doses[0].due_at)}</small>` : "") };
  const back = `<button class="hm-back" onclick="helperStep=null;renderHelper()">← ${HT("back")}</button>`;
  const body = exp ? `<p class="hm-note hm-expect">${esc(HT("exp_helper", { name: baby.name }))}</p>` : !can ? `<p class="hm-note">${esc(HT("view_only_helper", { name: baby.name, g }))}</p>`
    : step === "feed" ? `<p class="hm-ask">${HT("what_feed")}</p><div class="hm-choices${HL.feedChoices.length === 3 ? " three" : ""}">${HL.feedChoices.map(f => FEED_TILE[f]()).join("")}</div>${back}`
    : step === "food" ? `<p class="hm-ask">${HT("gj_h_what_food")}</p><div class="hm-choices three">${tile("tone-butter", "food", HT("gj_h_meal"), "helperLog('food','Meal')")}${tile("tone-butter", "food", HT("gj_h_snack"), "helperLog('food','Snack')")}${tile("tone-blue", "bottle", HT("gj_h_drink"), "helperLog('food','Water / drink')")}</div>${back}`
    : step === "potty" ? `<p class="hm-ask">${HT("gj_h_what_potty")}</p><div class="hm-choices">${tile("tone-blue", "potty", HT("gj_h_pee"), "helperLog('potty','Pee in potty')")}${tile("tone-blue", "potty", HT("gj_h_poop"), "helperLog('potty','Poop in potty')")}${tile("tone-blue", "potty", HT("gj_h_tried"), "helperLog('potty','Tried, nothing')")}${tile("tone-blue", "potty", HT("gj_h_not_in"), "helperLog('potty','Accident')")}</div>${back}`
    : step === "diaper" ? `<p class="hm-ask">${HT("what_diaper")}</p><div class="hm-choices three">${tile("tone-blue", "diaper", HT("wet"), "helperLog('diaper','Wet')", "", "💧")}${tile("tone-blue", "diaper", HT("poop"), "helperLog('diaper','Poop')", "", "💩")}${tile("tone-blue", "diaper", HT("both"), "helperLog('diaper','Wet + poop')", "", "💧💩")}</div><button class="hm-back" onclick="helperStep=null;renderHelper()">← ${HT("back")}</button>`
    : step === "medicine" ? `<p class="hm-ask">${HT("only_scheduled")}</p>${D.doses.length ? D.doses.map(t => `<div class="hm-dose"><span><strong>${esc(t.title)}</strong>${t.description ? ` · ${esc(t.description)}` : ""}<small>${fmt(t.due_at)}</small>${medSyncNote(doseWaiting(t.id))}</span><button class="primary" onclick="helperDose('${t.id}')">✓ ${HT("given_by_you")}</button></div>`).join("") : `<p class="hm-note">${HT("no_doses")}</p>`}<button class="hm-back" onclick="helperStep=null;renderHelper()">← ${HT("back")}</button>`
    : `<div class="hm-tiles">${HL.helper.map(t => HTILE[t] ? HTILE[t]() : "").join("")}</div>`;
  const author = uid => uid === session.user.id ? HT("you_word") : parentName(uid);
  app.innerHTML = shell(`<header class="hm-head"><div><small>${HT("helper_title")}</small>${familyKids.length > 1 ? "" : `<h1>${esc(baby.name)}</h1>`}</div>
      <button class="hm-lang" onclick="helperLang()" aria-label="${esc(HT("lang_action"))}"><span lang="${lang === "hi" ? "en" : "hi"}">${HT("lang_toggle")}</span></button></header>
    ${familyKids.length > 1 ? `<p class="hm-kids-q" id="hm-kids-q">${HT("choose_child")}</p><div class="hm-kids${familyKids.length > 2 ? " many" : ""}" role="group" aria-labelledby="hm-kids-q">${familyKids.map(k => `<button class="hm-kid" aria-pressed="${k.id === baby.id}" onclick="helperChild('${k.id}')"><span class="hm-kid-name">${k.id === baby.id ? "✓ " : ""}${esc(k.name)}</span><small>${esc(childAge(k))}</small></button>`).join("")}</div>` : ""}
    <section class="hm-status" aria-live="polite">${status.map(x => `<p>${esc(x)}</p>`).join("")}${pending ? `<p class="hm-sync pending">⏳ ${HT("sync_pending")}</p>` : mine.length ? `<p class="hm-sync">✓ ${HT("synced")}</p>` : ""}</section>
    <section class="hm-instr">${D.notes === null ? "" : note ? `<p>📝 ${esc(note.body)}</p><small>${esc(HT("note_from", { name: author(note.author), time: fmt(note.created_at) }))}</small>${acked ? `<small class="hm-acked${ackPending ? " pending" : ""}">✓ ${HT(ackPending ? "ack_queued" : "note_ack")}</small>` : `<button class="hm-ack" onclick="helperAck('${note.id}')">${HT("note_ack")}</button>`}` : `<small>${HT("no_note")}</small>`}</section>
    ${body}
    ${can && !exp && D.notes !== null ? `<details class="hm-handover"><summary>${familyKids.length > 1 ? esc(HT("handover_title_kid", { name: baby.name })) : HT("handover_title")}</summary>
      <p class="small">${esc(mine.length ? HT("today_by_you", { list: [["feeding", "feed"], ["diaper", "diaper"], ["sleep", "sleep"], ["medicine", "medicine"]].map(([k, w]) => { const n = mine.filter(a => a.kind === k).length; return n ? `${n} × ${HT(w)}` : ""; }).filter(Boolean).join(", ") }) : HT("nothing_logged"))}</p>
      <label class="sr-only" for="hm-hand">${HT("handover_title")}</label><textarea id="hm-hand" rows="3" maxlength="1000" placeholder="${esc(HT("handover_place"))}"></textarea>
      <button class="primary wide" onclick="helperHandover()">${HT("send")}</button></details>` : ""}
    <div class="hm-calls">${D.phones.map(p => `<a class="hm-call" href="tel:${esc(p.contact_phone.replace(/[^+0-9]/g, ""))}">📞 ${esc(HT("call_parent", { name: p.display_name || parentName(p.user_id) }))}</a>`).join("")}</div>
    <button class="text-link center hm-exit" onclick="setHelperView(false)">${HT("full_app")}</button>`);
}
// confirmations describe the RECORD (and say when it is only on this phone so far); the button removes the entry only
const helperDone = (what, kid) => { const who = kid.name, msg = HT("logged", { what, who }) + (isOffline() ? " · " + HT("sync_pending") : "");
  toast(msg, { label: HT("undo"), run: async () => { const id = helperLastId; if (id) { await actDeleteFast(id); helperData = null; renderHelper(); toast(HT("undone")); } } }); };
let helperLastId = null;
// Audit v4 CS-01: every Helper action records for the child whose data is on screen (helperKid), never for a child chosen
// after the tiles were painted; with no matching data on screen it repaints instead of recording.
window.helperLog = (kind, title) => {
  if (viewOnly()) return;
  const kid = helperKid(); if (!kid) { renderHelper(); return; }
  const local = actInsertFast({ family_id: familyId, baby_id: kid.id, kind, title, details: "", occurred_at: new Date().toISOString() });
  helperLastId = local.id; homeAddLocal(local); haptic(10); helperStep = null;
  helperData.acts.unshift(local); renderHelper();
  helperDone(kind === "feeding" ? HT(title === "Bottle" ? "bottle" : title === "Cup" ? "gj_h_cup" : "breast") : kind === "food" ? HT(title === "Snack" ? "gj_h_snack" : title === "Meal" ? "gj_h_meal" : "gj_h_drink")
    : kind === "potty" ? HT({ "Pee in potty": "gj_h_pee", "Poop in potty": "gj_h_poop", "Tried, nothing": "gj_h_tried" }[title] || "gj_h_not_in") : HT(title === "Wet" ? "wet" : title === "Poop" ? "poop" : "wet_poop"), kid);
};
window.helperSleep = () => {
  if (viewOnly()) return;
  const kid = helperKid(); if (!kid) { renderHelper(); return; }
  if (runningTimer("sleep") || helperData.acts.some(a => a.kind === "sleep" && a.in_progress && !stoppedLocally(a.id))) { renderHelper(); return; }
  const local = actInsertFast({ family_id: familyId, baby_id: kid.id, kind: "sleep", title: new Date().getHours() >= 19 || new Date().getHours() < 6 ? "Night sleep" : "Nap", details: "", occurred_at: new Date().toISOString(), in_progress: true });
  helperLastId = local.id; homePatch(local.id, local); helperData.acts.unshift(local); haptic(10); renderHelper(); helperDone(HT("start_sleep_btn", { g: kidG(kid) }), kid);
};
window.helperWake = id => {
  if (viewOnly()) return;
  const kid = helperKid(), a = kid && helperData.acts.find(x => x.id === id);
  if (!a || a.baby_id !== kid.id) { renderHelper(); return; }   // only the shown child's own running sleep
  stoppedIds.add(id); const end = new Date(), mins = Math.max(1, Math.round((end - new Date(a.occurred_at)) / 60000));
  const merged = actUpdateFast(id, { in_progress: false, ended_at: end.toISOString(), details: `Duration: ${mins} min` }, a);
  const i = helperData.acts.findIndex(x => x.id === id); if (i >= 0) helperData.acts[i] = merged;
  haptic(10); renderHelper(); toast(HT("logged", { what: HT("stop_sleep", { g: kidG(kid) }), who: kid.name }));
};
// Scheduled doses only, through the same server function as everywhere (one transaction, permission checked there)
window.helperDose = async id => {
  if (viewOnly()) return;
  const kid = helperKid(); if (!kid || !helperData.doses.some(t => t.id === id && t.baby_id === kid.id)) { renderHelper(); return; }   // only a dose shown for this child
  const cid = await window.doseTask(id, "Given"); helperData = null; helperStep = null; await renderHelper();
  // Undo only for the record this tap made (not another carer's earlier record of the same dose)
  const rec = cid && ((helperData?.acts || []).find(a => a.id === cid) || actsById[cid]);
  if (rec) { actsById[rec.id] = rec; toast(HT("given") + " · " + rec.title + (manyKids() ? " · " + kid.name : ""), { label: HT("dose_remove"), run: () => correctDoseRecord(rec.id) }); }
};
/* "Got it" on an instruction: sent at once; with no connection it waits in a small queue on this phone
   (bc.ackq.<user>) and is sent on "online", at start and on the next Helper open, so it is never lost. A duplicate
   (already acknowledged, e.g. from another phone) counts as sent; a refusal drops it and says why. */
const ACKQ_KEY = () => `bc.ackq.${session?.user?.id || "x"}`;
const ackQueue = () => { try { return JSON.parse(localStorage.getItem(ACKQ_KEY()) || "[]"); } catch { return []; } };
const ackQueueWrite = q => { try { if (q.length) localStorage.setItem(ACKQ_KEY(), JSON.stringify(q)); else localStorage.removeItem(ACKQ_KEY()); } catch { } };
const ackWaiting = noteId => ackQueue().some(a => a.note_id === noteId);
let ackBusy = false;
// Audit C-07: only a definite answer takes an acknowledgement off the queue. Temporary trouble (no connection, a server
// hiccup) keeps it; an expired sign-in is refreshed and it is sent again; a duplicate (already acknowledged) counts as
// sent; a refusal (the note is gone or no longer visible) drops it with plain, translated words. It carries the time
// "Got it" was tapped (acked_at; the server keeps it between the note's creation and now).
const ackSend = (a, at) => supabaseClient.from("care_note_acks").insert({ note_id: a.note_id, user_id: session.user.id, family_id: a.family_id, ...(at ? { acked_at: at } : {}) });
async function flushAckQueue() {
  if (ackBusy || !session || !supabaseClient || !ackQueue().length) return 0; ackBusy = true; let sent = 0;
  try {
    for (const a of ackQueue()) {
      let res = await ackSend(a, a.at);
      if (res.error && saveOutcome(res) === "auth" && await refreshAuth() === "ok") res = await ackSend(a, a.at);
      const { error } = res;
      const done = !error || /^23505$/.test(String(error.code || "")) || /duplicate/i.test(error.message || "");
      if (!done && saveOutcome(res) !== "refused") break;                            // temporary: keep it (and the rest) for later
      ackQueueWrite(ackQueue().filter(x => x.note_id !== a.note_id)); sent++;
      if (!done) toast(HT("ack_refused", { error: refusalText(error) }), 7000);
    }
  } finally { ackBusy = false; }
  if (sent && currentTab === "helper" && helperData) { helperData = null; renderHelper(); }
  return sent;
}
window.addEventListener("online", () => flushAckQueue());
setInterval(() => { if (ackQueue().length && !isOffline()) flushAckQueue(); }, 30000);
window.helperAck = async noteId => {
  const at = new Date().toISOString();
  const res = await ackSend({ note_id: noteId, family_id: familyId });
  const { error } = res;
  if (error && !/duplicate/i.test(error.message || "") && String(error.code || "") !== "23505" && saveOutcome(res) !== "refused") {
    // no connection or temporary trouble: kept on this phone with the moment it was tapped, and sent later
    if (!ackWaiting(noteId)) ackQueueWrite([...ackQueue(), { note_id: noteId, family_id: familyId, at }]);
    toast(HT("ack_queued")); renderHelper(); if (saveOutcome(res) === "auth") flushAckQueue(); return;
  }
  if (error && !/duplicate/i.test(error.message || "") && String(error.code || "") !== "23505") { toast(HT("ack_refused", { error: refusalText(error) }), 7000); return; }
  helperData = null; renderHelper();
};
// Everything this phone still holds for the signed-in account that hasn't reached the family's records (audit C-06/C-14):
// entries waiting to send, "Needs attention", care-profile changes and "Got it" acknowledgements. Log out uses it, and
// any "move to the new address" banner or retire step must use exactly this (nothing waiting = total 0).
function localWaiting() {
  const unsent = outboxRead(), attention = attnRead(), care = cpQueue(), acks = ackQueue();
  return { unsent, attention, care, acks, total: unsent.length + attention.length + care.length + acks.length };
}
window.localWaiting = localWaiting;
window.helperChild = id => { helperStep = null; if (id === baby?.id) { renderHelper(); return; } helperData = null; switchChild(id); };
// One place changes the language: the screen, and the person's profile so reminders and pushes come in it too.
window.setAppLang = (l, rerender = true) => {
  if (!window.I18N) return Promise.resolve();
  // the other language's strings load first (one small file, kept for offline use), then the screen switches
  if (window.KB_I18N && !KB_I18N.done[l]) return KB_I18N.load(l).then(() => setAppLang(l, rerender));
  I18N.set(l);
  if (session?.user?.id && supabaseClient) supabaseClient.from("profiles").update({ language: l }).eq("user_id", session.user.id).then(r => { if (r?.error && !/language|column/i.test(r.error.message || "")) console.warn(r.error.message); }, () => { });
  if (rerender) renderApp();
  return Promise.resolve();
};
window.helperLang = () => { if (!window.I18N) return; setAppLang(I18N.lang === "hi" ? "en" : "hi", false).then(() => renderHelper()); };
window.helperHandover = async () => {
  const el = document.getElementById("hm-hand"), body = (el?.value || "").trim(); if (!body) { el?.focus(); return; }
  const { error } = await supabaseClient.from("care_notes").insert({ family_id: familyId, baby_id: kidFor(bindChild()), kind: "handover", body, author: session.user.id });
  // "sent" only once the server has it; offline, the text stays in the box and the helper is told
  if (error) { toast(isNetworkError(error) ? HT("send_offline") : error.message, 6000); return; } toast(HT("handover_sent")); helperData = null; renderHelper();
};

/* ---------- Growing Journey V2 (public/growing-journey.js, window.GJ): the one place the app asks "what fits this child now" ----------
   The engine decides from the child's age, the family's care profile and what has been recorded; screens only ask it.
   Chapter cards explain product features once (held guidance never shows). The care profile is shared per child
   (child_care_profiles, changed through set_care_profile by owners and parents); per-person display choices stay on
   the phone. Changes are applied on this phone at once and sent in the background; offline they wait in a small queue
   (bc.cp.q.<user>) and are sent with their original time, so an older change never overwrites a newer one. */
const LS_KEY = (cid, ch) => `bc.ls.${session?.user?.id || "x"}.${cid}.${ch}`;
const CP_KEY = cid => `bc.cp.${session?.user?.id || "x"}.${cid}`, CPQ_KEY = () => `bc.cp.q.${session?.user?.id || "x"}`;
let careProfiles = {}, careProfileSupported = true;
const gjEver = {};   // per child: methods known to have at least one record (never inferred from a gap)
const cpQueue = () => { try { return JSON.parse(localStorage.getItem(CPQ_KEY()) || "[]"); } catch { return []; } };
const cpQueueWrite = q => { try { localStorage.setItem(CPQ_KEY(), JSON.stringify(q)); } catch { } };
// The child's profile as this phone knows it: the server's copy, plus changes still waiting to be sent
function careProfile(cid = baby?.id) {
  if (!cid) return {};
  if (!careProfiles[cid]) { try { careProfiles[cid] = JSON.parse(localStorage.getItem(CP_KEY(cid)) || "{}") || {}; } catch { careProfiles[cid] = {}; } }
  let p = careProfiles[cid];
  for (const q of cpQueue()) if (q.baby === cid) p = GJ.merge(p, Object.fromEntries(Object.entries(q.changes).map(([k, e]) => [k, { v: e.v, at: e.at, by: session?.user?.id }])), { tie: "b" });
  return GJ.migrate(p);
}
async function loadCareProfile(cid = baby?.id) {
  if (!cid || !window.GJ) return;
  const { data, error } = await supabaseClient.from("child_care_profiles").select("baby_id,prefs,updated_at").eq("baby_id", cid);
  if (error) { careProfileSupported = !/child_care_profiles|does not exist|schema/i.test(error.message || ""); return; }
  careProfileSupported = true;
  // merge, never replace: a change made on this phone and not yet sent stays (the queue is merged on read)
  careProfiles[cid] = GJ.merge(careProfiles[cid] || {}, data?.[0]?.prefs || {}, { tie: "b" });   // the server settled its own ties (GJ-R08)
  gjResendExpected(cid);
  try { localStorage.setItem(CP_KEY(cid), JSON.stringify(careProfiles[cid])); } catch { }
}
let cpBusy = false;
async function flushCareQueue() {
  if (cpBusy || !session || !supabaseClient || !cpQueue().length) return; cpBusy = true;
  try {
    for (const q of cpQueue()) {
      // Audit C-15: a change sent within two minutes of being made goes without its time, so the server's own clock
      // orders it (a phone clock running fast or slow can't win or lose); one that waited offline keeps its moment.
      const fresh = Object.values(q.changes || {}).every(e => Date.now() - Date.parse(e.at || 0) < 120000);
      const changes = fresh ? Object.fromEntries(Object.entries(q.changes).map(([k, e]) => [k, { v: e.v }])) : q.changes;
      const send = () => supabaseClient.rpc("set_care_profile", { p_baby: q.baby, p_changes: changes });
      let res = await send();
      if (res.error && saveOutcome(res) === "auth" && await refreshAuth() === "ok") res = await send();
      const { data, error } = res;
      // Audit C-05: only a definite refusal (not allowed, bad data) takes a change off the queue. No connection, an
      // expired sign-in, server trouble or an older server keep it (and everything after it) for the next try.
      if (error && (saveOutcome(res) !== "refused" || missingFn(error))) break;
      cpQueueWrite(cpQueue().filter(x => x.id !== q.id));
      // the family's copy on this phone stays as it was (never wiped); only this change didn't go through
      if (error) { toast(String(error.code || "") === "42501" ? HT("gj_only_parents") : HT("gj_care_refused", { error: refusalText(error) }), 7000); continue; }
      careProfiles[q.baby] = GJ.merge(careProfiles[q.baby] || {}, data || {}, { tie: "b" });
      try { localStorage.setItem(CP_KEY(q.baby), JSON.stringify(careProfiles[q.baby])); } catch { }
    }
  } finally { cpBusy = false; }
}
window.addEventListener("online", () => flushCareQueue());
setInterval(() => { if (cpQueue().length && !isOffline()) flushCareQueue(); }, 30000);
// A parent's decision about this child: applied here at once, then shared with the family.
window.setCare = (changes, { quiet = false, cid = baby?.id } = {}) => {
  if (!canManage()) { toast(HT("gj_only_parents"), 5000); return false; }
  const at = new Date().toISOString();
  cpQueueWrite([...cpQueue(), { id: "cp" + Date.now() + Math.random().toString(36).slice(2, 6), baby: cid, changes: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, { v, at }])) }]);
  homeCache && (homeCache.sig = ""); pendingRefresh = true;   // A-15: Today follows the change as soon as the sheet closes
  flushCareQueue().then(() => { if (!quiet && currentTab === "home") renderHome(); });
  return true;
};
// The engine's view of this child right now. `acts` defaults to everything this phone holds for the child.
function gjCtx(acts) {
  if (!window.GJ || !baby?.date_of_birth) return null;
  const rows = acts || childActs(), run = rows.find(a => a.kind === "feeding" && a.in_progress && !stoppedLocally(a.id));
  const c = GJ.ctx({ dob: baby.date_of_birth, today: new Date(), hour: new Date().getHours(), profile: careProfile(), usage: gjUsage(baby.id, rows),
    running: { breast: !!(run && /breast/i.test(run.title || "")), bottle: !!(run && !/breast/i.test(run.title || "")) }, rules, gestWeeks: gestOf(baby), corrected: CLINICAL_RULES.corrected_age.on === true, expecting: expectingKid(baby) });
  gjKeepUse(c, baby.id);
  return c;
}
/* GJ-R01 / R03 / R04: what the engine knows about use does not depend on how many records this phone holds.
   gjLast[child] = the newest record of each lane as the server knows it (one small query per lane in loadEver), kept on
   the phone (bc.gjlast.<user>.<child>) so it also holds offline; gjWeeks[child] = whether the family logged anything in
   each of the last three weeks. Today, Helper Mode and the family strip all read the same facts, so they agree. */
const gjLast = {}, gjWeeks = {}, gjUseQueued = new Set();
const GJL_KEY = cid => `bc.gjlast.${session?.user?.id || "x"}.${cid}`;
function gjLastOf(cid) {
  if (!gjLast[cid]) { try { gjLast[cid] = JSON.parse(localStorage.getItem(GJL_KEY(cid)) || "{}") || {}; } catch { gjLast[cid] = {}; } }
  return gjLast[cid];
}
function gjUsage(cid, rows) {
  const w = gjWeeks[cid], weeks = w && Date.now() - w.at < 86400000 ? w.w : null;
  return GJ.usage(rows, Date.now(), gjEver[cid] || [], { last: gjLastOf(cid), weeks });
}
// A lane the family moved out (or answered no / not yet) and then used again: the comeback is kept in the child's shared
// care profile ("use.<feature>" at the time of that record), so it stays back on every phone until a newer explicit
// decision. Written by owners and parents (a caregiver's phone reads the server's newest record instead), sent like
// any care decision (offline queue, last writer wins by time, never later than the server's clock).
function gjKeepUse(c, cid) {
  if (!c || !careProfileSupported || !session || !members.some(m => m.user_id === session.user.id) || !canManage()) return;
  const ch = GJ.useChanges(c), keys = Object.keys(ch).filter(k => !gjUseQueued.has(cid + k + ch[k].at)); if (!keys.length) return;
  keys.forEach(k => gjUseQueued.add(cid + k + ch[k].at));
  cpQueueWrite([...cpQueue(), { id: "cp" + Date.now() + Math.random().toString(36).slice(2, 6), baby: cid, changes: Object.fromEntries(keys.map(k => [k, ch[k]])) }]);
  setTimeout(() => flushCareQueue(), 0);
}
// Quick log cards: those with buttons inside span the row; the others sit in pairs, and one left without a partner
// (e.g. Meal leading a toddler's day before the wide Breast card) spans the row instead of leaving a gap
const gjPairLanes = cards => { let half = -1; const out = [...cards];
  out.forEach((h, i) => { if (h.includes("qa-mini")) { if (half >= 0) out[half] = out[half].replace('class="qa-card ', 'class="qa-card qa-wide '); half = -1; } else half = half >= 0 ? -1 : i; });
  if (half >= 0) out[half] = out[half].replace('class="qa-card ', 'class="qa-card qa-wide '); return out; };
const gjLayout = acts => { const c = gjCtx(acts); return c ? GJ.layout(c) : null; };
const gjMonths = () => window.GJ && baby?.date_of_birth ? GJ.age(baby.date_of_birth, new Date(), { gestWeeks: gestOf(baby), corrected: CLINICAL_RULES.corrected_age.on === true }).months : 0;
/* ---------- Chapter 0 "Waiting for you" (expecting parents; lightweight, not a pregnancy app) ----------
   A child added with "We're expecting" has an expected due date (babies.date_of_birth, a date ahead) and the family's
   word birth.status = "expected" in the shared care profile (no schema change). Before the birth there is nothing to
   log: no Quick log lanes, no + menu kinds, no Helper tiles, no feed or diaper estimates, no daily suggestions
   (ensureAgeTasks makes none) and nothing to remind about (the server's feed and diaper reminders need a care record,
   and there is none). Today shows one calm card: invite the partner, give a caregiver access, a simple hospital-bag
   list (generic, non-clinical items in the care profile: bag.<item> = todo | done | removed, bagname.<item> for the
   family's own), three lines on what comes after the birth, and "Our baby has arrived". Chapter 1 starts only when a
   parent confirms the actual birth date (today or earlier); on or after the due date the card asks gently, and
   nothing switches by itself. Owners and parents change it; caregivers and viewers read.
   Server-authoritative (GJ-R06, migration 20261204300000): the status is the child's own row (babies.birth_status,
   sent in the same insert as the child); only confirm_arrival (a parent, online) makes a child born. A child whose
   status nobody has confirmed and whose date has come is "unknown": the same calm chapter 0 rules, worded neutrally
   ("Waiting for a parent to confirm the arrival"), never newborn care, on every phone. */
const EXPMK_KEY = cid => `bc.expmk.${session?.user?.id || "x"}.${cid}`;
const expMarked = cid => { try { return localStorage.getItem(EXPMK_KEY(cid)) === "1"; } catch { return false; } };
const birthOpts = k => ({ marked: expMarked(k.id), server: k.birth_status, created: k.created_at || null });
const birthOf = k => window.GJ && k?.date_of_birth ? GJ.birthState(k.date_of_birth, careProfile(k.id), new Date(), birthOpts(k)) : "born";
const expectingKid = k => birthOf(k) !== "born";
const arrivalUnsure = k => birthOf(k) === "unknown";
// the header line before the birth: the due date, or the neutral line when nobody has confirmed either way
const expHead = k => arrivalUnsure(k) ? HT("exp_head_unsure") : HT("exp_head_due", { date: dshort(k.date_of_birth + "T12:00:00") });
// "We're expecting" chosen on this phone: kept here until the family's word is in the shared profile (a refused or lost
// send is sent again once per session), so the due date passing never switches the child by itself (GJ-R06)
const expResent = new Set();
function markExpected(cid) { try { localStorage.setItem(EXPMK_KEY(cid), "1"); } catch { } setCare({ "birth.status": "expected" }, { quiet: true, cid }); }
function gjResendExpected(cid) {
  if (!expMarked(cid)) return;
  const st = GJ.pget(careProfiles[cid] || {}, "birth.status");
  if (st) { try { localStorage.removeItem(EXPMK_KEY(cid)); } catch { } return; }
  if (expResent.has(cid) || cpQueue().some(q => q.baby === cid && q.changes["birth.status"]) || !canManage()) return;
  expResent.add(cid); setCare({ "birth.status": "expected" }, { quiet: true, cid });
}
const BAG_ITEMS = ["papers", "phone", "clothes_you", "toiletries", "baby_clothes", "blanket", "diapers", "snacks"];
function bagList(cid = baby?.id) {
  const p = careProfile(cid), v = k => GJ.pget(p, k), out = BAG_ITEMS.map(id => ({ id, name: HT("bag_i_" + id), st: v("bag." + id) || "todo", own: false }));
  Object.keys(p).filter(k => k.startsWith("bagname.") && v(k)).sort((a, b) => String(p[a].at || "").localeCompare(String(p[b].at || "")))
    .forEach(k => { const id = k.slice(8); out.push({ id, name: String(v(k)), st: v("bag." + id) || "todo", own: true }); });
  return out;
}
const waitRepaint = () => { if (currentTab !== "home") return; if (homeCache?.key === homeKey()) paintHome(homeCache); else renderHome(); };
window.bagToggle = id => { const cur = GJ.pget(careProfile(), "bag." + id) || "todo"; if (setCare({ ["bag." + id]: cur === "done" ? "todo" : "done" }, { quiet: true })) { haptic(); waitRepaint(); } };
window.bagRemove = id => { if (setCare({ ["bag." + id]: "removed" }, { quiet: true })) { haptic(); toast(HT("bag_t_removed")); waitRepaint(); } };
window.bagReset = () => { const ch = Object.fromEntries(BAG_ITEMS.filter(id => GJ.pget(careProfile(), "bag." + id) === "removed").map(id => ["bag." + id, "todo"])); if (Object.keys(ch).length && setCare(ch, { quiet: true })) waitRepaint(); };
window.bagAdd = () => {
  const el = document.getElementById("bag-new"), name = (el?.value || "").trim().replace(/\s+/g, " ").slice(0, 60); if (!name) { el?.focus(); return; }
  const id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  if (setCare({ ["bagname." + id]: name, ["bag." + id]: "todo" }, { quiet: true })) { haptic(); waitRepaint(); setTimeout(() => document.getElementById("bag-new")?.focus(), 0); }
};
const EXP_ASK_KEY = cid => `bc.exp.ask.${session?.user?.id || "x"}.${cid}`;
window.expNotYet = () => { try { localStorage.setItem(EXP_ASK_KEY(baby.id), localDate(new Date())); } catch { } waitRepaint(); };
// Today for an expected child: the chapter 0 card (GJ.chapterIntro gives the chapter's name and product line)
function waitingHTML() {
  const lang = isHi() ? "hi" : "en", can = canManage(), today = localDate(new Date()), due = String(baby.date_of_birth).slice(0, 10), dd = dshort(due + "T12:00:00", true);
  const unsure = arrivalUnsure(baby);   // nobody has confirmed either way: neutral, never "expecting" with certainty (GJ-R06)
  const it = unsure ? null : GJ.chapterIntro({ ...GJ.age(due, new Date()), expecting: true }, due, new Date(), () => false);
  const title = unsure ? HT("exp_unsure_title") : it ? (it.name[lang] || it.name.en) : HT("exp_eyebrow", { name: baby.name });
  const dueLine = unsure ? HT("exp_unsure_sub") : due > today ? HT("exp_due_on", { date: dd }) : due === today ? HT("exp_due_today") : HT("exp_due_was", { date: dd });
  let asked = false; try { asked = localStorage.getItem(EXP_ASK_KEY(baby.id)) === today; } catch { }
  const ask = due <= today && can && !asked ? `<section class="exp-ask" aria-labelledby="exp-ask-q"><h3 id="exp-ask-q">${esc(HT("exp_arrived_q", { name: baby.name }))}</h3><p class="small muted">${HT("exp_arrived_sub")}</p>
    <div class="gj-actions"><button class="primary gj-act" onclick="openArrival()">${HT("exp_arrived_yes")}</button><button class="secondary gj-act" onclick="expNotYet()">${HT("exp_not_yet")}</button></div></section>` : "";
  const partner = members.find(m => m.user_id !== session.user.id && ["owner", "parent"].includes(m.role));
  const family = can ? `<section class="exp-sec exp-family"><h3>${HT("exp_sec_family")}</h3><p class="small muted">${HT("exp_invite_help")}</p><div class="exp-invites">
      ${partner ? `<p class="exp-partner">${esc(HT("exp_partner_in", { name: parentName(partner.user_id) }))}</p>` : isOwner() ? `<button class="secondary exp-inv" data-inv="parent" onclick="openInvite('parent')">${kbObj("family", "", 32)}<span>${HT("exp_invite_partner")}</span></button>` : ""}
      <button class="secondary exp-inv" data-inv="caregiver" onclick="openInvite('caregiver')">${kbObj("clipboard", "", 32)}<span>${HT("exp_invite_carer")}</span></button></div></section>` : "";
  const items = bagList(), shown = items.filter(i => i.st !== "removed"), packed = shown.filter(i => i.st === "done").length, dis = can ? "" : " disabled";
  const bag = `<section class="exp-sec exp-bag" aria-labelledby="exp-bag-h"><div class="exp-bag-head"><h3 id="exp-bag-h">${HT("exp_sec_bag")}</h3><small class="muted">${esc(HT("exp_bag_count", { n: packed, total: shown.length }))}</small></div>
    <p class="small muted">${HT(can ? "exp_bag_sub" : "exp_bag_readonly")}</p>
    <ul class="exp-bag-list">${shown.map(i => `<li data-item="${esc(i.id)}"${i.st === "done" ? ' class="done"' : ""}><label class="check-row"><input type="checkbox"${i.st === "done" ? " checked" : ""}${dis} onchange="bagToggle('${esc(i.id)}')"><span>${esc(i.name)}</span></label>${can ? `<button class="exp-bag-x" onclick="bagRemove('${esc(i.id)}')" aria-label="${esc(HT("exp_bag_remove", { item: i.name }))}">×</button>` : ""}</li>`).join("")}</ul>
    ${can ? `<div class="exp-bag-add"><input id="bag-new" maxlength="60" aria-label="${esc(HT("exp_bag_add_ph"))}" placeholder="${esc(HT("exp_bag_add_ph"))}" onkeydown="if(event.key==='Enter'){event.preventDefault();bagAdd()}"><button class="secondary" onclick="bagAdd()">${HT("exp_bag_add")}</button></div>
      ${items.some(i => !i.own && i.st === "removed") ? `<button class="text-link exp-bag-reset" onclick="bagReset()">${HT("exp_bag_reset")}</button>` : ""}` : ""}</section>`;
  const help = `<section class="exp-sec exp-help"><h3>${HT("exp_sec_help")}</h3><ul>${[1, 2, 3].map(n => `<li>${esc(HT("exp_help_" + n))}</li>`).join("")}</ul></section>`;
  return `${ask}<section class="ls-card ls-v2 exp-card${unsure ? " exp-unsure" : ""}" data-chapter="0" aria-label="${esc(title)}">
    <div class="ls-head"><div class="ls-titles"><small class="ls-eyebrow">${esc(unsure ? baby.name : HT("exp_eyebrow", { name: baby.name }))}</small><h3 class="ls-title">${esc(title)}</h3><p class="exp-due">${esc(dueLine)}</p></div>
      <span class="ls-objs" aria-hidden="true">${kbObj("family", "ls-hero-obj", 48)}</span></div>
    ${it ? `<p class="exp-ready">${esc(it.items[0].text[lang] || it.items[0].text.en)}</p>` : ""}</section>
    ${can ? exp0Notice() : ""}${family}${unsure ? "" : bag + help}
    ${can ? `<button class="primary wide exp-arrive" onclick="openArrival()">${HT("exp_arrived_btn")}</button>` : ""}`;
}
/* Records an older app version sent for this child before the arrival was confirmed (the server keeps them, never
   refuses them: COMPATIBILITY.md §3). Today's care stays hidden, but owners and parents see that they exist and can read
   them in a read-only list. Reading them confirms nothing, starts no reminder and shows no newborn lane. */
let exp0Recs = { kid: null, rows: [] };
const exp0Rows = () => exp0Recs.kid === baby?.id && canManage() ? exp0Recs.rows : [];
function exp0Notice() {
  const n = exp0Rows().length; if (!n) return "";
  return `<section class="exp-sec exp-old" role="note"><p>${esc(HT(n === 1 ? "exp_old_one" : "exp_old_many", { n }))}</p>
    <button class="secondary exp-old-open" onclick="openOldRecords()">${HT(n === 1 ? "exp_old_review_one" : "exp_old_review")}</button></section>`;
}
window.openOldRecords = () => {
  const rows = exp0Rows(); if (!rows.length) return;
  const item = a => { const med = a.kind === "medicine", det = stripPhoto(a.details || "");
    return `<li class="attn-item exp-old-item${med ? " is-med" : ""}" data-kind="${esc(a.kind)}"><strong>${esc(med ? HT("exp_old_med") : kindLabel(a.kind))}</strong> <small class="muted">${esc(dshort(a.occurred_at, true))} · ${esc(clockAtL(a.occurred_at))}</small>
      <p class="small">${esc(recTitle(a.title))}${det ? ` · ${esc(det)}` : ""}</p><small class="muted">${esc(HT("exp_old_by", { who: a.created_by ? whoL(parentName(a.created_by)) : "?" }))}</small></li>`; };
  openSheet(`<div class="sheet-head"><div><h2>${HT("exp_old_title")}</h2><p class="sheet-sub">${esc(HT("exp_old_sub", { name: baby.name }))}</p></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <ul class="attn-list exp-old-list">${rows.map(item).join("")}</ul><p class="small muted">${esc(HT("exp_old_foot"))}</p>`, HT("exp_old_title"));
};
function paintWaiting(head, H) {
  const r = H.res?.[7];
  if (r && !r.error && Array.isArray(r.data)) exp0Recs = { kid: baby.id, rows: r.data.filter(a => a.baby_id === baby.id) };
  else if (exp0Recs.kid !== baby.id) exp0Recs = { kid: baby.id, rows: [] };
  app.innerHTML = shell(head + (H.handover || "").split(DG_OPEN).join(" open") + `<div class="kb-expect">${waitingHTML()}</div>`);
  window.I18N?.pageLang?.(true); document.body.classList.remove("night-care");
  if (kbWelcomePending) { kbWelcomePending = false; setTimeout(kbPlayWelcome, 120); }
}
// The + button before the birth: nothing to log, one calm line (and the arrival, for parents)
function openExpectQuick() {
  openSheet(`<div class="sheet-head"><div><h2>${HT("qm_title")}</h2><p class="sheet-sub">${esc(HT("exp_quick_sub"))}</p></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="exp-calm">${kbObj("family", "", 64)}<p>${esc(HT("exp_nothing_to_log", { name: baby.name }))}</p>
    ${canManage() ? `<button class="primary wide" onclick="closeSheet();openArrival()">${HT("exp_arrived_btn")}</button>` : ""}</div>`, HT("qm_title"));
}
// "Our baby has arrived": the actual birth date (today or earlier), name and gender, then an explicit confirmation.
window.openArrival = () => {
  if (!canManage()) { toast(HT("gj_only_parents"), 5000); return; }
  const today = localDate(new Date()), due = String(baby.date_of_birth).slice(0, 10), old = exp0Rows().length;
  openSheet(`<div class="sheet-head"><div><h2>${HT("arr_title")}</h2><p class="sheet-sub">${HT("arr_sub")}</p></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    ${old ? `<p class="small arr-old" role="note">${esc(HT(old === 1 ? "arr_old_one" : "arr_old_many", { n: old, name: baby.name }))}</p>` : ""}
    <div class="field"><label for="arr-dob">${HT("arr_dob")}</label><input id="arr-dob" type="date" max="${today}" value="${due <= today ? due : today}"></div>
    <div class="field"><label for="arr-name">${HT("forms_name")}</label><input id="arr-name" value="${esc(baby.name || "")}"></div>
    ${chips("arr-gender", HT("family_child_is"), [["boy", "💙 " + HT("health_boy")], ["girl", "🩷 " + HT("health_girl")]], { value: baby.gender || "", optional: true })}
    <button class="primary wide" onclick="confirmArrival()">${HT("arr_confirm_btn")}</button>`, HT("arr_title"));
};
window.confirmArrival = async () => {
  if (!canManage()) return;
  const today = localDate(new Date()), dob = document.getElementById("arr-dob")?.value || "", name = (document.getElementById("arr-name")?.value || "").trim() || baby.name, gender = document.getElementById("arr-gender")?.value || null;
  if (!dob || dob > today) { toast(HT("arr_t_date")); return; }
  if (!await askConfirm(HT("arr_q", { name, date: dshort(dob + "T12:00:00", true) }), { ok: HT("arr_q_ok"), cancel: HT("arr_q_cancel"), danger: false })) return;
  // one server function (a parent, online): birth date, name, gender, "born", who and when, in one step. Offline or
  // refused: nothing changes on this phone either (never a local-only arrival; GJ-R06)
  const cid = baby.id, { data, error } = await supabaseClient.rpc("confirm_arrival", { p_baby: cid, p_dob: dob, p_name: name, p_gender: gender });
  if (error || !data || data.birth_status !== "born") { toast(HT(error && isNetworkError(error) ? "arr_t_offline" : "arr_t_not_saved"), 6000); return; }
  if (careProfiles[cid]) careProfiles[cid] = GJ.apply(careProfiles[cid], { "birth.status": "born" }, data.arrival_confirmed_at || undefined, data.arrival_confirmed_by || null);
  try { localStorage.removeItem(EXPMK_KEY(cid)); } catch { }
  familyKids = familyKids.map(k => k.id === cid ? data : k); if (baby?.id === cid) baby = data;
  ensuredFor = ""; homeCache = null; savePhoneCopy(); applyTheme(); closeSheet(); haptic(20);
  toast(HT("arr_t_welcome", { name: data.name || name }), 4000);
  currentTab = "home"; renderApp();
};
// The "We're expecting" choice on the add-a-child forms: a due date ahead is allowed only through it.
const expectChoiceHTML = () => `<div class="field exp-choice"><label id="exp-choice-l">${HT("exp_choice_label")}</label><div class="chips" role="radiogroup" aria-labelledby="exp-choice-l">
  <button type="button" role="radio" class="chip on" aria-checked="true" data-exp="0" onclick="setExpecting(false)">${HT("exp_born")}</button>
  <button type="button" role="radio" class="chip" aria-checked="false" data-exp="1" onclick="setExpecting(true)">${HT("exp_expecting")}</button></div></div>`;
const expectingChosen = () => document.querySelector(".exp-choice .chip[data-exp='1']")?.classList.contains("on") === true;
window.setExpecting = on => {
  document.querySelectorAll(".exp-choice .chip").forEach(c => { const me = (c.dataset.exp === "1") === on; c.classList.toggle("on", me); c.setAttribute("aria-checked", me); });
  const d = document.getElementById("baby-dob"), l = document.querySelector("label[for='baby-dob']"), help = document.querySelector(".exp-help"), today = localDate(new Date());
  if (!d) return;
  if (on) { d.removeAttribute("max"); d.min = today; if (d.value && d.value < today) d.value = ""; } else { d.removeAttribute("min"); d.max = today; if (d.value > today) d.value = ""; }
  if (l) l.textContent = on ? HT("exp_due_label") : l.dataset.born;
  if (help) help.hidden = !on;
};
// A new child with its birth status in the same insert (atomic: every phone that sees the child sees its status;
// GJ-R06). A database without the column yet (before migration 20261204300000) gets the plain insert.
async function insertChild(row, exp) {
  const r = await supabaseClient.from("babies").insert({ ...row, birth_status: exp ? "expected" : "born" }).select().single();
  return r.error && /birth_status/.test(r.error.message || "") ? supabaseClient.from("babies").insert(row).select().single() : r;
}
// A birth date is never ahead; a due date is today or later
function birthDateOk(dob, exp) {
  const today = localDate(new Date());
  if (exp && dob < today) { toast(HT("exp_t_future")); return false; }
  if (!exp && dob > today) { toast(HT("exp_t_born_future"), 6000); return false; }
  return true;
}

// "ever recorded" for each milk method (one small query each, once per child per session): a method used long ago is
// still a method the family uses until they say otherwise
// GJ-R01 / R04: and the newest record of each lane (its time), plus whether anything was logged in each of the last three
// weeks; kept on the phone, so a use that scrolled out of the recent window still counts, offline too
async function loadEver(cid = baby?.id) {
  if (!cid || gjEver[cid]) return;
  const newest = (q, n = 1) => q.order("occurred_at", { ascending: false }).limit(n).then(r => r.error ? null : (r.data || []), () => null);
  const base = () => supabaseClient.from("activities").select("kind,title,occurred_at").eq("baby_id", cid);
  const D = 86400000, now = Date.now(), wk = i => supabaseClient.from("activities").select("id").eq("baby_id", cid).gte("occurred_at", new Date(now - (i + 1) * 7 * D).toISOString()).lt("occurred_at", new Date(i ? now - i * 7 * D : now + D).toISOString()).limit(1).then(r => r.error ? null : (r.data || []).length > 0, () => null);
  const res = await Promise.all([newest(base().eq("kind", "feeding").ilike("title", "%breast%")), newest(base().eq("kind", "feeding").in("title", ["Bottle", "Formula", "Expressed milk"])), newest(base().eq("kind", "feeding").eq("title", "Cup")),
    newest(base().eq("kind", "food"), 20), newest(base().eq("kind", "diaper")), newest(base().eq("kind", "potty")), newest(base().eq("kind", "sleep"), 20), newest(base().eq("kind", "activity")), wk(0), wk(1), wk(2)]);
  const lists = res.slice(0, 8);
  if (lists.some(l => l === null)) return;   // offline: the copy on this phone stands; asked again next time
  const last = {};
  lists.flat().forEach(a => { const f = GJ.featureOf(a); if (f && !last[f]) last[f] = a.occurred_at; });
  gjLast[cid] = last; try { localStorage.setItem(GJL_KEY(cid), JSON.stringify(last)); } catch { }
  if (res.slice(8).every(x => x !== null)) gjWeeks[cid] = { at: now, w: res.slice(8) };
  gjEver[cid] = Object.keys(last).filter(f => ["breast", "bottle", "cup", "potty"].includes(f));   // potty too: a quiet month never moves them out (B-02)
}

// The chapter card: what this stage brings (product copy only), once per person per child
function lifeStageHTML() {
  if (!window.GJ || !baby?.date_of_birth) return "";
  const lang = isHi() ? "hi" : "en", a = GJ.age(baby.date_of_birth, new Date(), { gestWeeks: gestOf(baby), corrected: CLINICAL_RULES.corrected_age.on === true });
  const seen = k => { try { return localStorage.getItem(LS_KEY(baby.id, k)) === "1"; } catch { return false; } };
  const it = GJ.chapterIntro(a, baby.date_of_birth, new Date(), seen); if (!it) return "";
  const all = GJ.chapters.filter(c => c.n > 0 && !c.preview);
  const LS_OBJ = { food: "food", potty: "potty", memories: "camera", milestones: "camera", play_ideas: "rings", words: "mic", doctor_questions: "stethoscope", handover: "clipboard", bedtime: "moon", care_fit: "family" };
  const n = it.chapter.n, objs = [...new Set(it.items.map(i => LS_OBJ[i.feature]).filter(Boolean))];
  const rows = it.items.map(i => `<li class="has-obj">${LS_OBJ[i.feature] ? kbObj(LS_OBJ[i.feature], "ls-obj", 32) : `<span class="ls-obj ls-dot" aria-hidden="true"></span>`}<span>${esc(i.text[lang] || i.text.en)}</span></li>`).join("");
  return `<section class="ls-card ls-v2${it.soon ? " ls-soon" : ""}" aria-label="${esc(it.name[lang] || it.name.en)}">
    <div class="ls-head"><div class="ls-titles"><small class="ls-eyebrow">${it.soon ? esc(HT("coming_up", { name: baby.name })) : `${esc(baby.name)} · ${esc(HT("ls_chapter_n", { n, m: all.length }))}`}</small>
      <h3 class="ls-title">${esc(it.name[lang] || it.name.en)}</h3>
      <span class="ls-path" aria-hidden="true">${all.map(c => `<i class="${c.n < n ? "done" : c.n === n ? "here" : ""}"></i>`).join("")}</span></div>
      ${objs.length ? `<span class="ls-objs" aria-hidden="true">${objs.slice(0, 3).map(o => kbObj(o, "ls-hero-obj", 48)).join("")}</span>` : ""}</div>
    <details class="ls-more"><summary>${esc(HT("ls_whats_new", { n: it.items.length }))}</summary><ul>${rows}</ul></details>
    <div class="ls-actions"><button class="text-link" onclick="lsSeen('${baby.id}','${it.key}')">${HT("note_ack")}</button></div></section>`;
}
window.lsSeen = (cid, ch) => { try { localStorage.setItem(LS_KEY(cid, ch), "1"); } catch { } document.querySelector(".ls-card")?.remove(); };

// One gentle question at a time, only for the people who decide (owners and parents). Never a full-screen interruption.
function gjSuggestHTML(c) {
  if (!c || !canManage() || !careProfileSupported) return "";
  const s = GJ.suggestions(c)[0]; if (!s) return "";
  return gjQuestionHTML(s);
}
// One question card. When the records already suggest the answer (feeding methods), the card confirms it: the guessed
// answer comes first and the question says what the entries show (D-19). Reminder questions name the reminder.
function gjQuestionHTML(s, where = "today") {
  const btn = (a, i) => `<button class="${i === 0 ? "primary" : "secondary"} gj-act" onclick="gjAnswer('${s.id}','${a}','${where}')">${esc(HT(`gj_s_${s.id}_${a}`, { name: baby.name }))}</button>`;
  const never = s.actions.includes("never"), guess = s.guess && s.actions.includes(s.guess) ? s.guess : null;
  const main = s.actions.filter(a => a !== "never").sort((a, b) => (b === guess) - (a === guess));
  const qKey = guess ? `gj_s_${s.id}_q_${guess}` : `gj_s_${s.id}_q`;
  return `<section class="gj-card" data-s="${s.id}"${guess ? ` data-guess="${guess}"` : ""} aria-labelledby="gj-q-${s.id}">
    ${KB_OBJ_OF[({ bottle: "feeding", cup: "feeding" })[s.feature] || s.feature] ? `<span class="gj-obj" aria-hidden="true">${kbObj(KB_OBJ_OF[({ bottle: "feeding", cup: "feeding" })[s.feature] || s.feature], "", 44)}</span>` : ""}
    <div class="gj-body"><h3 id="gj-q-${s.id}">${esc(HT(qKey, { name: baby.name, g: kidG(baby) }))}</h3><p class="small muted">${esc(HT(`gj_s_${s.id}_sub`, { name: baby.name }))}</p>
    <div class="gj-actions">${main.map(btn).join("")}</div>
    ${never ? `<button class="text-link gj-never" onclick="gjAnswer('${s.id}','never','${where}')">${HT("gj_dont_suggest")}</button>` : ""}</div></section>`;
}
window.gjAnswer = (id, action, where = "today") => {
  const ch = GJ.answer(id, action); if (!ch) return;
  const rem = GJ.suggestionsConfig.find(x => x.id === id)?.reminder;
  const msg = rem && action === "off" ? "gj_t_rem_off" : rem && action === "keep" ? "gj_t_rem_kept" : action === "later" ? "gj_t_later" : action === "never" ? "gj_t_never" : "gj_t_saved";
  if (setCare(ch, { quiet: true })) { toast(HT(msg, { name: baby.name, r: rem ? HT("gj_r_" + rem) : "" })); haptic(); if (where === "fit" && document.querySelector("#sheet .gj-fit")) openCareFit(); else if (currentTab === "home") renderHome(); }
};
// After a choice in settings: if it made an optional reminder look unneeded, the reminder question (which names the
// reminder) is shown at the top of the settings sheet. Nothing about reminders changes until it is answered.
const gjReminderAsk = c => c ? GJ.suggestions(c).find(s => s.reminder && s.id !== "feed_estimates") || null : null;

/* "Make Kangabooh work for your family" (per child): what's in Quick log, how the child is fed, diapers and potty by day
   and by night, naps, optional reminders, and what moved out of daily view. Plain words; parents change, others read. */
const GJ_FEAT_OBJ = { breast: "breastfeed", bottle: "bottle", cup: null, food: "food", diaper: "diaper", potty: "potty", sleep: "moon", activity: "rings", medicine: "dropper" };
window.openCareFit = (section = "") => {
  if (!window.GJ || !baby) return;
  if (expectingKid(baby)) { toast(HT("exp_fit_later", { name: baby.name }), 5000); return; }
  const c = gjCtx(), L = GJ.layout(c), p = c.profile, can = canManage() && careProfileSupported, v = k => GJ.pget(p, k), dis = can ? "" : " disabled";
  // A question is a set of radio buttons: tapping the chosen answer again changes nothing (B-11). "Not decided" is its
  // own explicit link, shown only once there is an answer.
  const clear = key => can && v(key) !== null ? `<button type="button" class="text-link gj-clear" onclick="careFitClear('${key}')">${HT("gj_not_decided")}</button>` : "";
  const seg = (key, opts, cur, shown = cur) => `<div class="chips gj-seg" role="radiogroup" aria-label="${esc(HT("gj_k_" + key.replace(".", "_"), { name: baby.name }))}">${opts.map(o => `<button type="button" role="radio" class="chip${shown === o ? " on" : ""}" aria-checked="${shown === o}"${dis} onclick="careFitSet('${key}','${o}')">${esc(HT(`gj_o_${key.replace(".", "_")}_${o}`))}</button>`).join("")}</div>${clear(key)}`;
  const place = f => L.lanes.includes(f) ? "primary" : GJ.prominence(f, c) === "hidden" ? "hidden" : "secondary";
  const lane = f => `<div class="gj-row"><span class="gj-row-name">${GJ_FEAT_OBJ[f] ? kbObj(GJ_FEAT_OBJ[f], "", 32) : `<span class="gj-dot" aria-hidden="true">🥛</span>`}<strong>${esc(HT("gj_f_" + f))}</strong></span>
    <div class="chips gj-seg" role="radiogroup" aria-label="${esc(HT("gj_where_f", { f: HT("gj_f_" + f) }))}">${["primary", "secondary", "hidden"].filter(w => !(f === "medicine" && w === "hidden")).map(w => `<button type="button" role="radio" class="chip${place(f) === w ? " on" : ""}" aria-checked="${place(f) === w}"${dis} onclick="careFitShow('${f}','${w}')">${HT("gj_w_" + w)}</button>`).join("")}</div></div>`;
  const out = L.restorable, ask = can ? gjReminderAsk(c) : null;
  const [day, night] = GJ.diaperUse(v("potty.stage") || "not_started");
  // milk answers: "Not any more" (past) reads as "No" here; moving a lane out of daily view is done in one place only
  // (the "Where each one appears" fold, or "Bring back"), so there is one removal concept (B-12)
  const yn = k => v(k) === "past" ? "no" : v(k);
  openSheet(`<div class="sheet-head"><div><h2>${HT("gj_fit_title")}</h2><p class="sheet-sub">${esc(HT("gj_fit_sub", { name: baby.name }))}</p></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="gj-fit">
    ${can ? "" : `<p class="notice small">${esc(HT(isViewer() ? "gj_fit_viewer" : "gj_fit_caregiver", { name: baby.name }))}</p>`}
    ${ask ? `<div class="gj-fit-ask">${gjQuestionHTML(ask, "fit")}</div>` : ""}
    ${out.length ? `<section class="gj-sec gj-out"><h3>${HT("gj_sec_out")}</h3><p class="small muted">${HT("gj_sec_out_sub")}</p>${out.map(f => `<div class="gj-row"><strong>${esc(HT("gj_f_" + f))}</strong><button class="secondary small-btn"${dis} onclick="careFitShow('${f}','primary')">${HT("gj_bring_back")}</button></div>`).join("")}</section>` : ""}
    <section class="gj-sec" data-sec="feeding"><h3>${esc(HT("gj_sec_feeding", { name: baby.name }))}</h3>
      <p class="gj-q">${HT("gj_k_feeding_breast")}</p>${seg("feeding.breast", ["yes", "no"], v("feeding.breast"), yn("feeding.breast"))}
      ${v("feeding.breast") !== "past" && v("feeding.breast") !== "no" ? `<p class="gj-q">${HT("gj_k_breast_detail")}</p>${seg("breast.detail", ["sides", "simple"], v("breast.detail"), v("breast.detail") || "sides")}` : ""}
      <p class="gj-q">${HT("gj_k_feeding_bottle")}</p>${seg("feeding.bottle", ["yes", "no"], v("feeding.bottle"), yn("feeding.bottle"))}
      <p class="gj-q">${esc(HT("gj_k_feeding_cup", { name: baby.name }))}</p>${seg("feeding.cup", ["bottle", "both", "cup"], v("feeding.cup"))}
      <p class="gj-q">${HT("gj_k_feeding_food")}</p>${seg("feeding.food", ["yes", "no"], v("feeding.food"), yn("feeding.food"))}</section>
    <section class="gj-sec" data-sec="potty"><h3>${HT("gj_sec_potty")}</h3><p class="small muted">${esc(HT("gj_sec_potty_sub"))}</p>
      <div class="chips gj-stages" role="radiogroup" aria-label="${HT("gj_sec_potty")}">${GJ.pottyStages.map(s => `<button type="button" role="radio" class="chip${v("potty.stage") === s ? " on" : ""}" aria-checked="${v("potty.stage") === s}"${dis} onclick="careFitSet('potty.stage','${s}')">${esc(HT("gj_stage_" + s))}</button>`).join("")}</div>${clear("potty.stage")}
      <p class="small gj-daynight">${esc(HT("gj_daynight", { day: HT("gj_use_" + day), night: HT("gj_use_" + night) }))}</p></section>
    <section class="gj-sec" data-sec="sleep"><h3>${HT("gj_sec_sleep")}</h3><p class="gj-q">${esc(HT("gj_k_sleep_naps", { name: baby.name, g: kidG(baby) }))}</p>${seg("sleep.naps", ["yes", "no"], v("sleep.naps"))}</section>
    <section class="gj-sec" data-sec="reminders"><h3>${HT("gj_sec_reminders")}</h3><p class="small muted">${HT("gj_sec_reminders_sub")}</p>
      ${["feed_estimate", "diaper_estimate"].map(r => `<label class="toggle-row"><span><strong>${HT("gj_r_" + r)}</strong><small>${HT(L.reminders[r] ? "gj_r_in_use" : "gj_r_not_in_use")}</small></span><input type="checkbox"${L.reminders[r] ? " checked" : ""}${dis} onchange="careFitSet('reminder.${r}', this.checked ? 'on' : 'off')"></label>`).join("")}</section>
    <details class="gj-sec gj-adv" data-sec="lanes"${section === "lanes" ? " open" : ""}><summary><h3>${HT("gj_sec_lanes")}</h3></summary><p class="small muted">${HT("gj_sec_lanes_sub")}</p>
      ${["breast", "bottle", "cup", "food", "diaper", "potty", "sleep", "activity", "medicine"].map(lane).join("")}
      <p class="small muted">${HT("gj_always_note")}</p></details>
    <button class="secondary wide" onclick="openGrowingUp()">${HT("gj_timeline_open", { name: esc(baby.name) })}</button>
    </div>`, HT("gj_fit_title"));
  if (section) setTimeout(() => document.querySelector(`#sheet .gj-sec[data-sec='${section}']`)?.scrollIntoView({ block: "start" }), 60);
  else if (ask) setTimeout(() => document.querySelector("#sheet .gj-fit-ask")?.scrollIntoView({ block: "nearest" }), 60);
};
// Tapping the answer that is already chosen changes nothing (radio behaviour); "Not decided" clears it explicitly.
window.careFitSet = (key, val) => { const p = careProfile(), cur = GJ.pget(p, key), fs = { "feeding.breast": ["breast"], "feeding.bottle": ["bottle"], "feeding.cup": ["cup"], "feeding.food": ["food"], "potty.stage": ["diaper", "potty"] }[key] || [];
  if (cur === val && !fs.some(f => GJ.pget(p, "show." + f) && Date.parse(p["show." + f].at || 0) > Date.parse(p[key]?.at || 0))) return; if (setCare({ [key]: val }, { quiet: true })) { haptic(); if (key.startsWith("reminder.")) toast(HT(val === "off" ? "gj_t_rem_off" : "gj_t_rem_kept", { r: HT("gj_r_" + key.slice(9)) })); openCareFit(); } };
window.careFitClear = key => { if (GJ.pget(careProfile(), key) === null) return; if (setCare({ [key]: null }, { quiet: true })) { haptic(); openCareFit(); } };
window.careFitShow = (f, where) => { if (setCare(GJ.showChanges(f, where, gjCtx()), { quiet: true })) { haptic(); toast(HT(where === "hidden" ? "gj_t_moved_out" : "gj_t_back", { f: HT("gj_f_" + f) })); if (document.querySelector("#sheet .gj-fit")) openCareFit(document.querySelector("#sheet .gj-adv[open]") ? "lanes" : ""); else if (currentTab === "home") renderHome(); } };

// Growing up: a private timeline for this child from records and the family's own confirmations (never a "last" of anything)
window.openGrowingUp = async () => {
  if (!window.GJ || !baby) return;
  const cid = baby.id, first = (q) => q.order("occurred_at", { ascending: true }).limit(1).then(r => r.data?.[0]?.occurred_at || null, () => null);
  const base = () => supabaseClient.from("activities").select("occurred_at").eq("baby_id", cid).eq("in_progress", false);
  const [feed, food, potty, cup, word] = await Promise.all([first(base().eq("kind", "feeding")), first(base().eq("kind", "food")), first(base().eq("kind", "potty")), first(base().eq("kind", "feeding").eq("title", "Cup")),
    supabaseClient.from("baby_words").select("first_said_on,word").eq("baby_id", cid).order("first_said_on", { ascending: true }).limit(1).then(r => r.data?.[0] || null, () => null)]);
  if (baby?.id !== cid) return;
  const ev = GJ.timeline(baby.date_of_birth, careProfile(), { feed, food, potty, cup, word: word?.first_said_on || null }, new Date(), birthOpts(baby));
  const lang = isHi() ? "hi" : "en";
  const line = e => e.type === "born" ? HT("gj_tl_born", { name: baby.name }) : e.type === "chapter" ? HT("gj_tl_chapter", { n: e.chapter, name: e.name[lang] || e.name.en })
    : e.type === "first" ? HT("gj_tl_first_" + e.what, { word: word?.word || "" }) : HT(`gj_tl_${e.key.replace(".", "_")}_${e.value}`);
  openSheet(`<div class="sheet-head"><div><h2>${esc(HT("gj_tl_title", { name: baby.name }))}</h2><p class="sheet-sub">${HT("gj_tl_sub")}</p></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <ol class="gj-timeline">${ev.map(e => `<li class="gj-tl-${e.type}"><time datetime="${e.at}">${esc(dshort(e.at + "T12:00:00"))}</time><span>${esc(line(e))}</span></li>`).join("")}</ol>
    <p class="small muted">${HT("gj_tl_note")}</p>`, HT("gj_tl_title", { name: baby.name }));
};

/* ---------- Children (P0-6): every child this person may see, one chosen at a time ----------
   The server decides who sees which child; the app remembers the chosen child per account and resets only the
   state that belongs to a child when switching. Forms keep the child they were opened for. */
const CHILD_KEY = () => `bc.child.${session?.user?.id || "x"}`;
function pickChild(kids) { let id = null; try { id = localStorage.getItem(CHILD_KEY()); } catch {} return kids.find(k => k.id === id) || kids[0] || null; }
const manyKids = () => familyKids.length > 1;
// One age-wording rule (B-14) for the header, the family strip and the switcher: "born today", days under 2 weeks,
// weeks until 3 calendar months (the same boundary as chapter 3), months until 2 years, then years.
const ageParts = (dob, at = new Date()) => { const d = Math.floor((startOfDay(at) - new Date(dob + "T00:00:00")) / 86400000); if (d < 0) return ["soon", 0];
  const m = calMonths(dob, at, d); return d === 0 ? ["born", 0] : d < 14 ? [d === 1 ? "day" : "days", d] : m < 3 ? ["weeks", Math.floor(d / 7)] : m < 24 ? ["months", m] : ["years", Math.floor(m / 12)]; };
const childAge = b => { if (expectingKid(b)) return expHead(b); const [u, n] = ageParts(b.date_of_birth); return u === "soon" ? HT("home_age_soon") : HT("home_cs_" + u, { n }); };
const childAgeHi = childAge;
window.switchChild = async id => {
  const next = familyKids.find(k => k.id === id); if (!next) return;
  if (currentTab === "log") { toast(HT("common_finish_entry", { name: baby.name })); return; }
  closeSheet();
  if (next.id === baby?.id) return;
  baby = next; try { localStorage.setItem(CHILD_KEY(), id); } catch {}
  homeCache = readHomeCopy(session.user.id); tasksById = {}; medsById = {}; rules = []; myPrefs = null; ensuredFor = ""; medProfile = null;   // per-child caches
  applyTheme(); savePhoneCopy(); haptic();
  app.innerHTML = shell(skeleton());   // the previous child's screen goes at once: nothing on it can be tapped for the new child (child context contract)
  toast(HT("common_now_showing", { name: baby.name }), 1800);
  renderApp(); Promise.all([loadRules(), loadMyPrefs(), loadCareProfile(), loadEver()]).then(() => { if (currentTab === "home") renderHome(); });
};
/* ---------- Family overview (mandate V3 §5): every child at a glance, from records only ----------
   One compact card per child this person may see (the server decides which): a running timer, the last feed (or the
   last meal when that child's Growing Journey leads with meals), the last diaper or potty (by that child's lane), the
   next scheduled task or dose for THAT child, entries for that child still waiting to sync on this phone, and a quiet
   "needs a look" cue that comes only from recorded or scheduled facts: a scheduled dose whose time has passed with no
   dose record, or a timer running longer than its stale limit. Never from a gap in the records. Every list is per
   child (inside one request, public.family_glance), so a sibling with many entries never crowds another child out.
   Tap a card to switch child. */
let familyGlance = null;
const cpLoadedFor = new Set();   // siblings' care profiles fetched this session (the child on screen loads its own)
const FK_KINDS = ["feeding", "food", "diaper", "potty"];
async function loadFamilyGlance() {
  if (!manyKids()) { familyGlance = null; return; }
  const ids = familyKids.map(k => k.id);
  // One request for every child (public.family_glance, security invoker: RLS decides what this person sees). The old
  // per-child path below stays only for a database that doesn't have the function yet.
  const cps = ids.filter(id => id !== baby?.id && !cpLoadedFor.has(id)).map(id => { cpLoadedFor.add(id); return loadCareProfile(id).catch(() => { }); });
  const one = await supabaseClient.rpc("family_glance", { p_baby_ids: ids }).then(r => r, e => ({ error: e }));
  await Promise.all(cps);
  if (!one.error && one.data) {
    const g = {}; ids.forEach(id => g[id] = { running: [], rows: [], tasks: [], ok: true });
    (one.data.running || []).forEach(a => g[a.baby_id]?.running.push(a));
    (one.data.rows || []).forEach(a => g[a.baby_id]?.rows.push(a));
    (one.data.tasks || []).forEach(t => g[t.baby_id]?.tasks.push(t));
    ids.forEach(id => { g[id].tasks = g[id].tasks.filter(t => t.due_at && !t.completed_at && t.source !== "age_based" && !String(t.description || "").includes("[VACCINE")); });
    familyGlance = g; return;
  }
  const missingFn = one.error && (one.error.code === "PGRST202" || one.error.status === 404 || /could not find the function/i.test(one.error.message || ""));
  if (!missingFn) return;   // offline or another error: keep what was shown
  const per = (id, q) => q.then(r => ({ id, error: r.error, data: r.data || [] }), e => ({ id, error: e, data: [] }));
  const [run, recent, tasks] = await Promise.all([
    supabaseClient.from("activities").select("id,baby_id,kind,title,occurred_at,created_by").in("baby_id", ids).eq("in_progress", true),
    Promise.all(ids.map(id => per(id, supabaseClient.from("activities").select("id,baby_id,kind,title,occurred_at,created_by,in_progress").eq("baby_id", id).in("kind", FK_KINDS).eq("in_progress", false).order("occurred_at", { ascending: false }).limit(60)))),
    Promise.all(ids.map(id => per(id, supabaseClient.from("tasks").select("id,baby_id,title,due_at,category,source,description,completed_at").eq("baby_id", id).is("completed_at", null).order("due_at").limit(8))))
  ]);
  if (run.error && recent.every(r => r.error)) return;   // offline: keep what was shown
  // a kind missing from a child's last 60 entries: one small query for its latest record (still per child)
  const missing = recent.flatMap(r => r.error ? [] : FK_KINDS.filter(k => !r.data.some(a => a.kind === k)).map(k => [r.id, k]));
  const extra = await Promise.all(missing.map(([id, k]) => supabaseClient.from("activities").select("id,baby_id,kind,title,occurred_at,created_by,in_progress").eq("baby_id", id).eq("kind", k).eq("in_progress", false).order("occurred_at", { ascending: false }).limit(1).then(r => r.data || [], () => [])));
  const g = {}; ids.forEach(id => g[id] = { running: [], rows: [], tasks: [], ok: true });
  (run.data || []).forEach(a => g[a.baby_id]?.running.push(a));
  recent.forEach(r => { if (r.error) g[r.id].ok = false; else g[r.id].rows.push(...r.data); });
  extra.flat().forEach(a => g[a.baby_id]?.rows.push(a));
  // scheduled care only: parents' tasks and medicine doses with a time (not the day's suggested activities, not old vaccine tasks)
  tasks.forEach(r => { g[r.id].tasks = r.data.filter(t => t.due_at && !t.completed_at && t.source !== "age_based" && !String(t.description || "").includes("[VACCINE")); });
  familyGlance = g;
}
// What this child's day leads with (Growing Journey, per child): meals or milk first; diaper or potty
function kidLayout(k, rows, running) {
  if (!window.GJ || !k?.date_of_birth) return null;
  try {
    const rf = running.find(a => a.kind === "feeding");
    return GJ.layout(GJ.ctx({ dob: k.date_of_birth, today: new Date(), hour: new Date().getHours(), profile: careProfile(k.id), usage: gjUsage(k.id, rows), expecting: expectingKid(k),
      running: { breast: !!(rf && /breast/i.test(rf.title || "")), bottle: !!(rf && !/breast/i.test(rf.title || "")) }, rules: k.id === baby?.id ? rules : [], gestWeeks: gestOf(k), corrected: CLINICAL_RULES.corrected_age.on === true }));
  } catch { return null; }
}
// Entries for this child saved on this phone and not yet on the server (new entries, timer stops, dose records)
const pendingFor = kid => outboxRead().filter(r => (r.baby_id || actsById[r.id]?.baby_id) === kid).length;
// One child's overview, from records and schedules only. Used by the strip and its tests.
function kidGlance(k) {
  const x = familyGlance?.[k.id] || { running: [], rows: [], tasks: [] }, now = Date.now();
  // this phone's own unsent entries and stops count too (a timer stopped offline is no longer running here)
  const local = outboxRead().filter(r => !r.op && r.baby_id === k.id).map(r => ({ ...r, created_by: session.user.id, in_progress: !!r.in_progress }));
  const running = [...x.running.filter(a => !stoppedLocally(a.id)), ...local.filter(a => a.in_progress && !stoppedLocally(a.id) && !x.running.some(b => b.id === a.id))];
  const rows = [...local.filter(a => !a.in_progress && !x.rows.some(b => b.id === a.id)), ...x.rows].sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at));
  const L = kidLayout(k, rows, running), lead = L?.toddlerDay ? "food" : "feeding", last = kind => rows.find(a => a.kind === kind) || null;
  // the child's toilet lane; with no record there yet, the other one if it has a record (a potty used before diapers stop)
  const toilet0 = L?.toiletTile === "potty" ? "potty" : "diaper", toilet = last(toilet0) || !last(toilet0 === "potty" ? "diaper" : "potty") ? toilet0 : toilet0 === "potty" ? "diaper" : "potty";
  const stale = running.find(a => now - new Date(a.occurred_at) > KB_STATE_RULES.staleTimerH * 3600000) || null;
  // a scheduled dose whose time has passed, with no dose record (one waiting to sync on this phone is not "no record")
  const late = x.tasks.find(t => isMedicine(t) && new Date(t.due_at) < now - 60000 && !doseWaiting(t.id)) || null;
  const next = x.tasks.find(t => new Date(t.due_at) >= now - 60000 && !doseWaiting(t.id)) || null;
  return { running: running[0] || null, lead, toilet, lastLead: last(lead), lastToilet: last(toilet), next, late, stale, pending: pendingFor(k.id), known: x.ok !== false };
}
function familyStripHTML() {
  if (!manyKids() || !familyGlance) return "";
  const ago = t => `<b data-ago-short="${new Date(t).getTime()}">${agoShort(new Date(t).getTime())}</b>`;
  // under a minute: "Diaper · just now" (its own sentence; never "अभी पहले")
  const agoLine = (kind, t) => Date.now() - new Date(t) < 60000 ? HT(`fk_${kind}_now`) : HT(`fk_${kind}_ago`, { t: ago(t) });
  const card = k => {
    // an expected child: the due date only (nothing is logged before the birth)
    if (expectingKid(k)) { const on = k.id === baby.id, line = expHead(k);
      return `<button class="fk-card fk-expected${on ? " on" : ""}" data-kid="${k.id}" onclick="switchChild('${k.id}')" aria-pressed="${on}" aria-label="${esc(HT(on ? "home_fk_on" : "home_fk_switch", { name: k.name }) + ". " + line)}"><span class="fk-top"><strong>${esc(k.name)}</strong>${on ? `<span class="fk-now" aria-hidden="true">${HT("fk_showing")}</span>` : ""}</span><span class="fk-line fk-lead">${esc(line)}</span></button>`; }
    const G = kidGlance(k), on = k.id === baby.id, g = kidG(k), lines = [];
    const leadLine = G.lastLead ? agoLine(G.lead === "food" ? "meal" : "feed", G.lastLead.occurred_at) : HT(G.lead === "food" ? "fk_no_meal" : "no_feed_yet");
    const toiletLine = G.lastToilet ? agoLine(G.toilet, G.lastToilet.occurred_at) : "";
    if (G.running && G.running !== G.stale) lines.push(`<span class="fk-live">${HT(G.running.kind === "sleep" ? "today_sleeping" : "today_feeding", { g })} <b data-since="${new Date(G.running.occurred_at).getTime()}">${clock(Date.now() - new Date(G.running.occurred_at))}</b></span>`);
    lines.push(`<span class="fk-line${G.running ? "" : " fk-lead"}${G.lastLead ? "" : " muted"}">${leadLine}</span>`);
    if (toiletLine) lines.push(`<span class="fk-line">${toiletLine}</span>`);
    // the quiet cue: only from a schedule or a running timer, never from a gap; neutral words ("not recorded yet")
    if (G.late) lines.push(`<span class="fk-line fk-look">${esc(HT("fk_dose_open", { med: G.late.title, time: fmtTime(G.late.due_at) }))}</span>`);
    else if (G.stale) lines.push(`<span class="fk-line fk-look">${HT("fk_timer_long", { t: I18N.dur(Date.now() - new Date(G.stale.occurred_at)) })}</span>`);
    else if (G.next) lines.push(`<span class="fk-line fk-next">${esc(HT("fk_next", { what: G.next.title, time: dueWhen(G.next.due_at) }))}</span>`);
    const look = !!(G.late || G.stale);
    const cues = `${look ? `<span class="fk-cue fk-cue-look">${HT("fk_look")}</span>` : ""}${G.pending ? `<span class="fk-cue fk-cue-sync">⏳ ${HT("fk_sync_n", { n: G.pending })}</span>` : ""}`;
    const spoken = [HT(on ? "home_fk_on" : "home_fk_switch", { name: k.name }), ...lines.map(l => l.replace(/<[^>]+>/g, "")), look ? HT("fk_look") : "", G.pending ? HT("fk_sync_n", { n: G.pending }) : ""].filter(Boolean).join(". ");
    return `<button class="fk-card${on ? " on" : ""}${look ? " look" : ""}" data-kid="${k.id}" onclick="switchChild('${k.id}')" aria-pressed="${on}" aria-label="${esc(spoken)}"><span class="fk-top"><strong>${esc(k.name)}</strong>${on ? `<span class="fk-now" aria-hidden="true">${HT("fk_showing")}</span>` : ""}</span>${lines.join("")}<span class="fk-cues">${cues}</span></button>`; };
  return `<section class="family-strip fk-n${Math.min(familyKids.length, 4)}" aria-label="${HT("home_children")}">${familyKids.map(card).join("")}</section>`;
}
// "3:00 pm" today, "tomorrow 9:00 am", or a short date: when the task is scheduled (never "overdue")
const dueWhen = t => { const d = new Date(t), diff = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
  return diff === 0 ? fmtTime(t) : diff === 1 ? HT("fk_tomorrow_at", { time: fmtTime(t) }) : dshort(t); };
window.openChildSwitcher = () => {
  if (!manyKids()) { go("profile"); return; }
  openSheet(`<div class="sheet-head"><h2>${HT("family_your_children")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="child-list">${familyKids.map(k => `<button class="child-pick${k.id === baby.id ? " on" : ""}" aria-pressed="${k.id === baby.id}" onclick="switchChild('${k.id}')"><span class="cp-ava">${esc((k.name || "?").slice(0, 1).toUpperCase())}</span><span><strong>${esc(k.name)}</strong><small>${esc(childAge(k))}${k.id === baby.id ? " · " + HT("family_showing_now") : ""}</small></span></button>`).join("")}</div>
    <button class="secondary wide" onclick="closeSheet();go('profile')">${HT("family_edit_profile_of", { name: esc(baby.name) })}</button>
    ${canManage() ? `<button class="text-link center" onclick="closeSheet();renderAddChild()">＋ ${HT("family_add_child")}</button>` : ""}`, HT("family_children_label"));
};
// Adding another child keeps the family and everything else; the new child becomes the one shown
function renderAddChild() {
  if (!canManage()) return;
  currentTab = "profile";
  I18N.pageLang?.(true);
  app.innerHTML = shell(`${pageHead(HT("family_add_child"), "", "go('more')")}<div class="card kb-add-child">
    <div class="kb-add-child-hero">${kbObj("family", "kb-hero-obj", 72)}<p class="small muted">${HT("family_add_child_help")}</p></div>
    <div class="field"><label for="babyname">${HT("forms_name")}</label><input id="babyname" placeholder="${HT("family_child_name_ph")}"></div>
    ${expectChoiceHTML()}
    <div class="field"><label for="baby-dob" data-born="${esc(HT("family_dob"))}">${HT("family_dob")}</label><input id="baby-dob" type="date" max="${localDate(new Date())}"><small class="muted exp-help" hidden>${HT("exp_due_help")}</small></div>
    ${chips("baby-gender", HT("family_child_is"), [["boy", "💙 " + HT("health_boy")], ["girl", "🩷 " + HT("health_girl")]])}
    <button class="primary wide" onclick="addChild()">${HT("family_add_child_btn")}</button></div>`);
}
window.renderAddChild = renderAddChild;
window.addChild = async () => {
  const exp = expectingChosen(), name = document.getElementById("babyname").value.trim() || (exp ? HT("exp_default_name") : ""), dob = document.getElementById("baby-dob").value, gender = document.getElementById("baby-gender").value;
  if (!name || !dob || (!gender && !exp)) { toast(HT("family_t_child_fields")); return; }
  if (!birthDateOk(dob, exp)) return;
  if (familyKids.some(k => k.name.trim().toLowerCase() === name.toLowerCase() && k.date_of_birth === dob)) { toast(HT("family_t_child_exists", { name })); return; }
  const { data, error } = await insertChild({ family_id: familyId, name, date_of_birth: dob, gender: gender || null }, exp);
  if (error) { toast(error.message); return; }
  if (exp) markExpected(data.id);   // chapter 0 until a parent confirms the arrival
  // Keep the child on screen in the list too (a safety net if the list was never filled), then add the new one.
  const known = baby && !familyKids.some(k => k.id === baby.id) ? [baby, ...familyKids] : familyKids;
  familyKids = [...known.filter(k => k.id !== data.id), data]; currentTab = "home"; await switchChild(data.id); loadFamilyGlance().then(() => currentTab === "home" && renderHome());
};
/* ---------- Roles (D-019 matrix): owner, parent, caregiver, viewer. The server enforces every rule; the app only
   hides what a person can't do and explains why, so nobody meets a refused save. */
const ROLE_NAME = { owner: "Owner", parent: "Parent", caregiver: "Caregiver", viewer: "Viewer" };
const ROLE_HELP = { parent: "Sees and logs everything, adds children, invites caregivers.", caregiver: "Logs care for the children you choose: feeds, sleep, diapers, medicine doses.", viewer: "Sees the children you choose. Can't add or change anything." };
const myMember = () => members.find(m => m.user_id === session?.user?.id) || { role: "parent", all_children: true, health_access: true };
const myRole = () => myMember().role || "parent";
const isOwner = () => myRole() === "owner", canManage = () => ["owner", "parent"].includes(myRole()), isViewer = () => myRole() === "viewer";
const canSeeHealth = () => canManage() || (myRole() === "caregiver" && myMember().health_access);
function applyRole() { if (document.body) document.body.dataset.role = myRole(); }
// a viewer taps something that would add a record: say so instead of opening a form the server will refuse
function viewOnly() { if (!isViewer()) return false; toast(HT("sh_viewer_toast", { owner: ownerName() }), 6000); return true; }
const ownerName = () => { const o = members.find(m => m.role === "owner"); return o ? parentName(o.user_id) : "the owner"; };
const ROLE_LABEL = { mother: "Mom", father: "Dad", other: "" };
const parentName = uid => {
  if (!uid) return "";
  if (uid === session?.user?.id) return "You";
  const p = profiles[uid];
  return (p && (p.display_name || ROLE_LABEL[p.parent_role])) || "Partner";
};
const byWho = a => parentName(a.created_by);
// "Rahul · Dad" / "You · Mom": who logged a shared entry, with their family role when set.
const whoRole = uid => { if (!uid) return ""; const p = profiles[uid], role = p ? { mother: "Mom", father: "Dad" }[p.parent_role] : ""; const n = parentName(uid); if (!isHi()) return role && n !== role ? `${n} · ${role}` : n; return role && n !== role ? `${whoL(n)} · ${roleWord(role)}` : whoL(roleWord(n)); };
// "Mom" / "Dad" shown in the chosen language (माँ / पापा); a parent's own name stays as written.
const roleWord = w => !isHi() ? w : w === "Mom" ? HT("sh_role_mom") : w === "Dad" ? HT("sh_role_dad") : w === "Partner" ? HT("sh_role_partner") : w;
// Today's Family tile opens More at the Family section (open, scrolled to the top), not the top of More.
window.openFamilySpace = () => { go("more"); setTimeout(() => { const f = document.querySelector(".fold[data-fold='family']"); if (f) { f.open = true; f.scrollIntoView({ block: "start" }); } }, 80); };
// Short tag for tight spaces: the family role (Mom / Dad), else the name.
const whoTag = uid => { const r = ({ mother: "Mom", father: "Dad" })[profiles[uid]?.parent_role]; return r ? roleWord(r) : parentName(uid); };
const roleTone = uid => ({ mother: "pink", father: "blue" })[profiles[uid]?.parent_role] || "mint";
const photoPath = details => (String(details || "").match(/Photo:\s*(\S+)/) || [])[1] || null;
const stripPhoto = details => String(details || "").replace(/\s*·?\s*Photo:\s*\S+/, "").trim();
const isMissingColumn = e => e && /in_progress|ended_at|column/i.test(e.message || "") && /exist|find|schema/i.test(e.message || "");

const KINDS = {
  feeding:  { icon: "🍼", label: "Feeding",  tone: "pink" },
  food:     { icon: "🥣", label: "Food",     tone: "butter" },
  diaper:   { icon: "🧷", label: "Diaper",   tone: "blue" },
  potty:    { icon: "🚽", label: "Potty",    tone: "blue" },
  sleep:    { icon: "🌙", label: "Sleep",    tone: "lilac" },
  bath:     { icon: "🛁", label: "Bath",     tone: "mint" },
  medicine: { icon: "💊", label: "Medicine", tone: "peach" },
  health:   { icon: "🩺", label: "Health",   tone: "blue" },
  growth:   { icon: "📏", label: "Growth",   tone: "butter" },
  vaccine:  { icon: "💉", label: "Vaccine",  tone: "lilac" },
  note:     { icon: "📸", label: "Memory",   tone: "pink" },
  activity: { icon: "🧸", label: "Activity", tone: "mint" }
};
const ACTIVITIES = ["Tummy time", "Massage", "Talking", "Reading", "Music", "Sensory play", "Outdoor", "Play time"];
const ACTIVITY_ICONS = { "Tummy time": "🐢", "Massage": "👐", "Talking": "🗣️", "Reading": "📖", "Music": "🎵", "Sensory play": "🖐️", "Outdoor": "🌳", "Play time": "🧸" };
// No kind is hidden by age: the Growing Journey (GJ.layout) only orders them, and Food comes forward from 6 completed
// months (SOURCE-REGISTER Q1, pending clinical review). Anything is one tap away at any age.
const kindForAge = () => true;
// Gestation at birth comes from this child's medical summary; corrected age is used only when CLINICAL_RULES.corrected_age is on (E1).
const gestOf = b => (typeof medProfile !== "undefined" && medProfile && medProfile.baby_id === b?.id ? medProfile.gestation_weeks : b?.gestation_weeks) || null;
const kindsForChapter = kinds => { const L = gjLayout(); return L ? [...L.sheetMore.filter(k => kinds.includes(k)), ...kinds.filter(k => !L.sheetMore.includes(k))] : kinds; };
const icons = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.icon]));
const kindOf = k => KINDS[k] || { icon: "♡", label: "Entry", tone: "pink" };
// An entry's own icon: breastfeeding shows a breastfeeding icon, not the bottle used for feeds in general.
const kindOfAct = a => a.kind === "feeding" && /breast/i.test(a.title || "") ? { ...kindOf("feeding"), icon: "🤱" } : kindOf(a.kind);

const SVG = {
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/></svg>',
  tasks: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="5"/><path d="m8.5 12.3 2.4 2.4 4.6-4.9"/></svg>',
  care: '<svg viewBox="0 0 24 24"><path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5zM10 20a2 2 0 0 0 4 0"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  routine: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4.5h6M9 10h6M9 14h6M9 18h3"/></svg>',
  growth: '<svg viewBox="0 0 24 24"><path d="M4 19h16M7 16v-4M12 16V8M17 16v-6"/></svg>',
  photo: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17.5 4.5-4.5 3 3 2.5-2.5 4 4"/></svg>',
  music: '<svg viewBox="0 0 24 24"><path d="M9 17.5V6.5l10-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>'
};

/* ---------- Drawn icons instead of emoji ----------
   Emoji look different on every phone and add noise. Every emoji the app (or a saved title) shows is swapped for a
   matching line icon as it appears on screen (iconize, below), so screens and data keep their plain text. Icons
   take the colour of the text around them; inside a coloured tile they use that tile's darker ink. */
const ICO = {
  bottle: '<path d="M9 3h6M10 3v3L8 9v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-3V3"/><path d="M8 12.5h8"/>',
  breast: '<path d="M12 20s-7.5-4.2-7.5-10A4.2 4.2 0 0 1 12 7.5a4.2 4.2 0 0 1 7.5 2.5c0 5.8-7.5 10-7.5 10z"/><path d="M12 13.5s-2.2-1.3-2.2-3a1.1 1.1 0 0 1 2.2-.4 1.1 1.1 0 0 1 2.2.4c0 1.7-2.2 3-2.2 3z"/>',
  glass: '<path d="M7 4h10l-1.3 15.5a1.5 1.5 0 0 1-1.5 1.4H9.8a1.5 1.5 0 0 1-1.5-1.4z"/><path d="M7.6 10h8.8"/>',
  diaper: '<path d="M3 7h18v2.5C21 14.2 17 18 12 18S3 14.2 3 9.5z"/><path d="M8 12.8c1.2.9 2.5 1.4 4 1.4s2.8-.5 4-1.4"/>',
  moon: '<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
  drop: '<path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0c0-4.2 6-10.6 6-10.6z"/>',
  poop: '<path d="M8 10.2c-.4-2.2 1.3-4.3 4-5.7.2 1.5 1.1 2.4 2.4 2.9 1.4.6 1.9 1.7 1.6 2.8 1.9.5 3 2 3 3.7 0 2.3-2.1 4.1-4.8 4.1H8.4C5.4 18 3.8 16.3 3.8 14.1c0-2 1.6-3.6 3.6-3.8z"/>',
  teddy: '<circle cx="6.5" cy="6.5" r="2.3"/><circle cx="17.5" cy="6.5" r="2.3"/><circle cx="12" cy="12.8" r="7"/><path d="M10 11.3h.01M14 11.3h.01M10.5 15.2c.9.7 2.1.7 3 0"/>',
  pill: '<rect x="2.8" y="8.6" width="18.4" height="6.8" rx="3.4" transform="rotate(-40 12 12)"/><path d="m9.4 9.4 5.2 5.2"/>',
  syringe: '<path d="m16.5 3.5 4 4M18.5 5.5 15 9M13.5 6l4.5 4.5M15.5 8.5l-8 8-3-3 8-8M6 15l-2.5 2.5M8.5 11.5 10 13M11 9l1.5 1.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  heart: '<path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  party: '<path d="M4 20 8.5 8.5l7 7z"/><path d="M13 4.5c.6 1.4.4 2.6-.5 3.5M19.5 11c-1.4-.6-2.6-.4-3.5.5M16.5 3.5v1M20.5 7.5h-1M18 6l1.5-1.5"/>',
  steth: '<path d="M6 3.5v5a4 4 0 0 0 8 0v-5"/><path d="M10 12.5v2a4.5 4.5 0 0 0 9 0V12"/><circle cx="19" cy="10" r="2"/>',
  star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6L12 16.6l-5 2.7.9-5.6-4-4 5.6-.8z"/>',
  sparkle: '<path d="M11 3.5c.6 4.2 2.3 6 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.5 5.9-2.3 6.5-6.5z"/><path d="M18.5 15.5c.3 1.7.9 2.3 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.2 2.2-.8 2.5-2.5z"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2h.01"/>',
  thermo: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 9v7.5"/>',
  camera: '<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3v10.5H4z"/><circle cx="12" cy="13.5" r="3.3"/>',
  chat: '<path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-9l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
  ruler: '<rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M7 8v3M11 8v4M15 8v3M18.5 8v2"/>',
  bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4"/>',
  baby: '<circle cx="12" cy="13" r="7.5"/><path d="M12 5.5c0-1.7 1.7-2.6 3.1-1.6M9.6 15.6c1.4 1.1 3.4 1.1 4.8 0M9.4 12.2h.01M14.6 12.2h.01"/>',
  family: '<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M3.5 19c.6-3.5 2.4-5.5 4.5-5.5s3.9 2 4.5 5.5M11.5 19c.6-3.5 2.4-5.5 4.5-5.5s3.9 2 4.5 5.5"/>',
  doc: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 6.5 20V4a.5.5 0 0 1 .5-.5z"/><path d="M14 3.5V8h4M9.5 12h5M9.5 15.5h5"/>',
  book: '<path d="M4 5.5c2.7-1 5.4-1 8 1 2.6-2 5.3-2 8-1v13c-2.7-1-5.4-1-8 1-2.6-2-5.3-2-8-1z"/><path d="M12 6.5v13"/>',
  bath: '<path d="M3.5 12h17v2a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5z"/><path d="M6 12V6a2 2 0 0 1 3.7-1M7 21l1-2M17 21l-1-2"/>',
  sponge: '<rect x="4" y="7" width="16" height="11" rx="3"/><path d="M8 11h.01M12 13h.01M16 11h.01M9 15h.01M15 15h.01"/>',
  bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M8 19.5h8M14 11l4-6.5"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.8 14c1.8 1.8 4.6 1.8 6.4 0M9.3 10h.01M14.7 10h.01"/>',
  flat: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5h7M9.3 10h.01M14.7 10h.01"/>',
  sleepy: '<path d="M4 6h5l-5 6h5M13 11h4l-4 5h4"/>',
  wind: '<path d="M4 9.5h9a2.5 2.5 0 1 0-2.5-2.5M4 13.5h13a2.5 2.5 0 1 1-2.5 2.5M4 17.5h5"/>',
  scale: '<path d="M12 4v16M7.5 20h9M5 7h14M7.5 7l-3 6a3 3 0 0 0 6 0zM16.5 7l-3 6a3 3 0 0 0 6 0z"/>',
  rainbow: '<path d="M3 17a9 9 0 0 1 18 0M6.5 17a5.5 5.5 0 0 1 11 0M10 17a2 2 0 0 1 4 0"/>',
  toilet: '<path d="M7 3.5h5v6H7zM5 9.5h14a7 7 0 0 1-14 0zM9 16l-.5 4.5h7L15 16"/>',
  alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2.5 1.5M4.5 5.5 7 3.5M19.5 5.5 17 3.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  bulb: '<path d="M9 17.5h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2v1h-5v-1c0-.8-.4-1.5-1-2z"/>',
  puzzle: '<path d="M5 9h3.2a2 2 0 1 1 3.6 0H15v3.2a2 2 0 1 1 0 3.6V19H5v-3.2a2 2 0 1 0 0-3.6z"/>',
  no: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  chart: '<path d="M4 19h16M7 16v-4M12 16V8M17 16v-6"/>',
  printer: '<path d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17M7 14h10v6.5H7z"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  cake: '<path d="M4 20.5h16M5 20.5v-7h14v7M5 16.5c1.2 1 2.3 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0M12 13.5v-4M12 6.5c-.8-.8-.8-1.8 0-3 .8 1.2.8 2.2 0 3z"/>',
  pencil: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5zM13.5 7l3 3"/>',
  clip: '<path d="M8.5 12.5 14 7a2.5 2.5 0 0 1 3.5 3.5L10 18a4 4 0 0 1-5.7-5.7L11 5.5"/>',
  apple: '<path d="M12 7.5c-2-1.5-6-1-6 4 0 4 3 8.5 6 7.5 3 1 6-3.5 6-7.5 0-5-4-5.5-6-4z"/><path d="M12 7.5c0-2 1-3.5 3-4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  call: '<path d="M6.5 3.5h3l1.5 4.5-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>',
  hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6.5 6.5 0 0 1-11.6 4L3.5 15a1.5 1.5 0 0 1 2.3-2L8 15"/>',
  turtle: '<path d="M4 15.5c0-4 3.5-7 7.5-7s7.5 3 7.5 7z"/><path d="M19 13.5h1.5a1.5 1.5 0 0 0 0-3H19M6 15.5l-1 2.5M17 15.5l1 2.5M8 11.5l3.5 4 3.5-4"/>',
  music: '<path d="M9 17.5V6.5l10-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  tree: '<path d="M12 21v-5M12 3.5 6.5 10H9l-3.5 5h13L15 10h2.5z"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7"/>',
  run: '<circle cx="14" cy="4.5" r="1.8"/><path d="m7 20 3-5 3 2v4M10 15l1.5-5.5L15 11l3 1M8 10l3.5-.5"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  ambulance: '<path d="M3 16.5V8h10v8.5M13 11h4l3.5 3.5v2H13M10 18.5H7.5M17 18.5h-.5"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/><path d="M8 10.5v3M6.5 12h3"/>',
  offline: '<path d="M5 9a11 11 0 0 1 14 0M8 12.5a6.5 6.5 0 0 1 8 0M12 16.5h.01M4 4l16 16"/>',
  fog: '<path d="M4 9h12M6 13h14M4 17h12"/>',
  plane: '<path d="m3 13 6-1.5L14 4a1.5 1.5 0 0 1 2.5 1.5L13 13l5 4-1.5 1.5-5.5-2.5-4 3H6l1.5-4L3 14z"/>',
  play: '<path class="solid" d="M7.5 5v14l11.5-7z"/>',
  stop: '<rect class="solid" x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  repeat: '<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5"/><path d="M20 3.5v5h-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  flower: '<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5c-1.5-3-1.5-5 0-6.5 1.5 1.5 1.5 3.5 0 6.5zM12 14.5c1.5 3 1.5 5 0 6.5-1.5-1.5-1.5-3.5 0-6.5zM9.5 12c-3 1.5-5 1.5-6.5 0 1.5-1.5 3.5-1.5 6.5 0zM14.5 12c3-1.5 5-1.5 6.5 0-1.5 1.5-3.5 1.5-6.5 0z"/>',
  wave: '<path d="M3 15c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2M3 19c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2M7 11c0-3 2.5-6 6-6 2 0 3 1 3 2"/>',
  rain: '<path d="M7 15a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 7.5a3.5 3.5 0 0 1 0 7.5zM8 18l-1 2M12 18l-1 2M16 18l-1 2"/>',
  buoy: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="m6 6 3.5 3.5M14.5 14.5 18 18M18 6l-3.5 3.5M9.5 14.5 6 18"/>'
};
// Icons drawn with a soft tint inside their outline (closed shapes only).
const ICO_TINT = new Set(["flower", "rain", "circle", "bottle", "glass", "diaper", "moon", "drop", "poop", "teddy", "pill", "heart", "star", "sparkle", "thermo", "camera", "chat", "bell", "bath", "bowl", "cal", "doc", "book", "lock", "apple", "phone", "sponge", "cake", "home", "puzzle", "baby", "breast", "toilet", "turtle", "tree", "leaf", "printer", "mic"]);
const EMO = {
  "🍼": "bottle", "🥛": "glass", "🤱": "breast", "🧷": "diaper", "🌙": "moon", "😴": "sleepy", "☀": "sun", "🌅": "sun", "🌤": "sun", "💧": "drop", "💩": "poop",
  "🧸": "teddy", "💊": "pill", "💉": "syringe", "✓": "check", "✔": "check", "✅": "check", "♡": "heart", "♥": "heart", "❤": "heart", "💛": "heart", "💙": "heart",
  "🩷": "heart", "💗": "heart", "🤗": "heart", "🤝": "heart", "📅": "cal", "🗓": "cal", "🎉": "party", "🩺": "steth", "🌟": "star", "⭐": "star", "✨": "sparkle",
  "⚠": "warn", "🌡": "thermo", "🤒": "thermo", "📸": "camera", "📷": "camera", "🗣": "chat", "💬": "chat", "🤖": "chat", "🎙": "mic", "🎤": "mic", "📏": "ruler",
  "📐": "ruler", "🔔": "bell", "👨": "user", "👩": "user", "🧑": "user", "👤": "user", "👶": "baby", "👨‍👩‍👧": "family", "📄": "doc", "📋": "doc", "📘": "book",
  "📚": "book", "📖": "book", "🛁": "bath", "🧽": "sponge", "🧼": "sponge", "🥣": "bowl", "🥄": "bowl", "🙂": "smile", "😋": "smile", "😊": "smile", "😬": "flat",
  "😮‍💨": "wind", "⚖": "scale", "🌈": "rainbow", "🚽": "toilet", "⏰": "alarm", "⏱": "clock", "💡": "bulb", "🧠": "bulb", "🧩": "puzzle", "🙅": "no", "📊": "chart",
  "🖨": "printer", "🏠": "home", "🎂": "cake", "✎": "pencil", "📝": "pencil", "📎": "clip", "🍎": "apple", "🔒": "lock", "⬇": "download", "📱": "phone", "📞": "call",
  "👋": "hand", "👐": "hand", "🖐": "hand", "🙋": "hand", "🐢": "turtle", "🎵": "music", "🎶": "music", "🌳": "tree", "🌿": "leaf", "🏃": "run", "⭕": "circle",
  "🔁": "repeat", "🔄": "repeat", "🚑": "ambulance", "📴": "offline", "🌫": "fog", "✈": "plane", "🌞": "sun", "🧴": "bottle", "🛟": "buoy", "❄": "snow", "🌸": "flower", "🌊": "wave", "🌧": "rain", "🟤": "circle", "🔗": "link", "▶": "play", "■": "stop", "↻": "repeat", "＋": "plus"
};
const icoSVG = (name, cls = "") => `<svg class="ico i-${name}${ICO_TINT.has(name) ? " tint" : ""}${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICO[name]}</svg>`;
const ICON_RE = /(?:\p{Extended_Pictographic}|[✓＋■↻])(?:️|‍\p{Extended_Pictographic}️?)*/gu;
const ICON_SKIP = "script,style,textarea,option,select,title,svg,[data-raw]";
const iconName = seq => { const k = seq.replace(/️/g, ""); return EMO[k] || EMO[[...k][0]]; };
function iconizeText(node) {
  const s = node.data; if (!s || node.parentElement?.closest(ICON_SKIP)) return;
  ICON_RE.lastIndex = 0; let m, last = 0; const out = [];
  while ((m = ICON_RE.exec(s))) {
    const name = iconName(m[0]); if (!name) continue;
    let a = m.index, b = a + m[0].length, cls = "";
    if (s[b] === " ") { b++; cls = "gap"; } else if (a > 0 && s[a - 1] === " ") { a--; cls = "gap-l"; }   // keeps the space as a margin (flex layouts drop it)
    if (a > last) out.push(s.slice(last, a)); out.push([name, cls]); last = b;
  }
  if (!out.length) return;
  if (last < s.length) out.push(s.slice(last));
  const t = document.createElement("template");
  t.innerHTML = out.map(p => typeof p === "string" ? esc(p) : icoSVG(p[0], p[1])).join("");
  node.replaceWith(t.content);
}
function iconize(root) {
  if (!root) return;
  if (root.nodeType === 3) return iconizeText(root);
  if (root.nodeType !== 1 || root.closest?.(ICON_SKIP)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) { ICON_RE.lastIndex = 0; if (ICON_RE.test(w.currentNode.data)) list.push(w.currentNode); }
  list.forEach(iconizeText);
}
// Charts animate when they scroll into view (they used to finish animating before you reached them).
const chartSeen = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in-view"); chartSeen.unobserve(e.target); } }), { threshold: .25 }) : null;
function watchCharts(n) {
  if (n.nodeType !== 1) return;
  const list = n.matches?.(".chart-card,.chart-block,.act-stats") ? [n] : [...n.querySelectorAll?.(".chart-card,.chart-block,.act-stats") || []];
  list.forEach(el => chartSeen ? chartSeen.observe(el) : el.classList.add("in-view"));
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) { iconize(n); watchCharts(n); } }).observe(document.documentElement, { childList: true, subtree: true });
iconize(document.body);

// Plain "it worked" messages after a save, which no longer pop up.
const QUIET_SAVE = /^(Saved(\.|$| ·| and shared|: changes| for both)|Schedule saved|Entry (updated|deleted)\.|Task (added|deleted|updated)\b|Done( ✓| ·|$)|Deleted\.|Removed\.|.+ marked as given|Vaccine (added|updated|deleted|schedule added)|Suggestion deleted|Medical summary saved|(Doctor )?[Vv]isit (saved|updated|deleted)|Album deleted|Baby profile updated|Photo (updated|removed)|Hi |🗣️ |🧩 .+ – logged|\d+ logs? saved from your voice|Appointment booked|Snoozed (for|until)|Sleep timer started|Feeding timer started|\D.* given · next|\D.* added$|You've joined|Account created|Welcome back|Saved\. These settings|Skipped\.|.+ given 💊|.+ skipped$|.+ stopped\.$|Appointment cancelled|Visit saved|Glad they|Vaccine schedule confirmed|We won't suggest|Medicine added|.+ added 💊|Daily tasks o(n|ff)|Marked as (skipped|not given)|Album updated|AI features (on$|off\. Nothing)|Lock-screen notifications o(n 🔔|ff for)|🌟 |🎉 First taste|\d+ photos? added ✓$)/u;
// toast("Saved") or toast("Saved", { label: "Undo", run: fn }) for an action button.
function toast(msg, action) {
  if (typeof msg === "string" && msg !== NEEDS_NET && /(Failed to fetch|NetworkError when attempting|Load failed|fetch failed|Network request failed)/i.test(msg)) {
    setNetDown(true); msg = NEEDS_NET; action = 6000;
    if (document.querySelector("#app .sk-page") && baby) renderNeedsNet();   // a screen was left loading
  }
  const ms = typeof action === "number" ? action : null; if (ms) action = null;
  // No pop-up after an ordinary save: the screen already shows the change. Errors, warnings, celebrations and
  // pop-ups with a button (like Undo after a one-tap log) still show.
  if (!action && typeof msg === "string" && QUIET_SAVE.test(msg)) return;
  document.querySelectorAll(".toast").forEach(t => t.remove());
  const el = document.createElement("div"); el.className = "toast"; el.append(document.createTextNode(msg));
  el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");   // NCA-05: announced; its buttons stay buttons
  // one action, or several ([Undo, Also for Anaya]); each button runs once and closes the toast
  for (const x of action ? [].concat(action) : []) {
    const b = document.createElement("button"); b.className = "toast-action" + (x.cls ? " " + x.cls : ""); b.textContent = x.label;
    b.onclick = () => { el.remove(); x.run(); }; el.append(b);
  }
  // Undo stays up for 10 s: a parent holding a baby needs time to notice a mistaken tap.
  document.body.append(el); setTimeout(() => el.remove(), ms || (action ? 10000 : 2800));
}

// In-app confirm (replaces the browser's window.confirm pop-up, which looks out of place in an installed app and
// is blocked in some webviews). Resolves true for the main button, false for Cancel / tap outside / Escape.
let kbConfirmBehind = null;   // the layer made inert under the open confirm (A11Y-G)
// alt: an optional third choice (resolves "alt"), e.g. "Save as a separate feed" next to "Stop the timer instead".
// `dismissed`: what tapping outside or Escape answers (default false, the same as Cancel). A question whose Cancel button
// is itself an action (CCA-04: "Remove") passes another value, so closing it is never taken as that action.
function askConfirm(msg, { ok, cancel, danger: dangerOpt, safe = false, alt = "", dismissed = false } = {}) {
  const text = String(msg).replace(/\n\nTap OK[\s\S]*$/, "");
  const [head, ...rest] = text.split("\n\n");
  const saveAnyway = /save (it )?anyway|tap ok to save/i.test(msg);
  const okLabel = ok || HT(saveAnyway ? "common_save_anyway" : /^delete/i.test(head) ? "common_delete" : /^remove/i.test(head) ? "common_remove" : /^leave/i.test(head) ? "common_leave"
    : /^stop/i.test(head) ? "common_stop" : /^cancel this/i.test(head) ? "common_cancel_appt" : /^clear/i.test(head) ? "common_clear" : /^untick/i.test(head) ? "common_untick" : /^make a new/i.test(head) ? "common_new_code" : "common_ok");
  // Destructive look: said explicitly ({ danger: true }), or recognised from the wording in English or Hindi
  const danger = dangerOpt ?? (!saveAnyway && (/^(delete|remove|leave|stop|cancel this|clear)/i.test(head) || /(हटाएँ|हटा दें|मिटाएँ|छोड़ें|रोकें|रद्द करें)\s*\??$/.test(head) || /(हटाएँ|मिटाएँ|छोड़ें|रद्द करें)/.test(ok || "")));
  return new Promise(resolve => {
    document.getElementById("ask-confirm")?.remove();
    // A11Y-G nested layers: what is behind the confirm (an open sheet, or the page) is inert while it is open, and focus
    // returns to the control that asked once it closes (never to <body>).
    const opener = document.activeElement !== document.body ? document.activeElement : null;
    if (!kbConfirmBehind) { const bh = document.getElementById("sheet") || document.getElementById("app"); if (bh && !bh.hasAttribute("inert")) { bh.setAttribute("inert", ""); kbConfirmBehind = bh; } }
    const wrap = document.createElement("div"); wrap.id = "ask-confirm"; wrap.className = "sheet-backdrop confirm-backdrop";
    wrap.innerHTML = `<section class="sheet confirm-sheet" role="alertdialog" aria-modal="true" aria-label="${esc(head)}"><div class="sheet-grabber"></div>
      <h2>${esc(head)}</h2>${rest.map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}
      <div class="confirm-actions${alt ? " has-alt" : ""}"><button type="button" class="secondary" data-a="0">${esc(cancel || HT(saveAnyway ? "common_go_back" : "common_cancel"))}</button>${alt ? `<button type="button" class="secondary" data-a="2">${esc(alt)}</button>` : ""}<button type="button" class="${danger ? "danger-solid" : "primary"}" data-a="1">${esc(okLabel)}</button></div></section>`;
    const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); done(dismissed); } };   // only the top layer closes
    const done = v => { wrap.remove(); document.removeEventListener("keydown", key, true);
      if (kbConfirmBehind && !document.getElementById("ask-confirm")) { kbConfirmBehind.removeAttribute("inert"); kbConfirmBehind = null; }
      kbRestoreFocus(opener); resolve(v); };
    wrap.addEventListener("click", e => { if (e.target === wrap) return done(dismissed); const b = e.target.closest("button[data-a]"); if (b) done(b.dataset.a === "1" ? true : b.dataset.a === "2" ? "alt" : false); });
    document.addEventListener("keydown", key, true);
    document.body.append(wrap); wrap.querySelector(safe ? '[data-a="0"]' : '[data-a="1"]')?.focus();   // safe: Cancel is the default
  });
}
// Temperature typed as "38.2", "38.2 C", "101.5 F" or "101.5°F" → °C (a bare number above 45 is taken as °F).
function tempC(text) {
  const m = String(text || "").replace(",", ".").match(/(\d{2,3}(?:\.\d+)?)\s*°?\s*([cf])?\b/i); if (!m) return null;
  const v = Number(m[1]), f = (m[2] || "").toLowerCase() === "f" || (!m[2] && v > 45);
  const c = f ? (v - 32) * 5 / 9 : v;
  return c > 30 && c < 45 ? Math.round(c * 10) / 10 : null;
}
/* ---------- Clinical rules register (interim, until a paediatrician reviews them) ----------
   Every rule that turns a number into health advice is listed here with its source and review status. A rule
   with no verified source is OFF: the app doesn't act on it. Sourced rules use the source's own severity and say
   where they come from. Review decisions go in program.json (clinical register) and the clinical review package. */
const NICE_TL = "NICE traffic-light table for fever in under-5s (UK)";
const CLINICAL_RULES = {
  fever_under3m_38: { on: true, source: NICE_TL, level: "red", reviewed: false },     // age <3 months, ≥38 °C: red, high risk
  fever_3to6m_39: { on: true, source: NICE_TL, level: "amber", reviewed: false },     // age 3–6 months, ≥39 °C: amber, intermediate risk
  fever_any_39_5: { on: false, source: null, reviewed: false },                       // removed: no verified source
  fever_home_care: { on: false, source: null, reviewed: false },                      // removed: "keep cool, check in an hour" had no source
  low_temp_under_36: { on: false, source: null, reviewed: false },                    // built, OFF: low temperature in young infants (threshold and wording need review B1)
  corrected_age: { on: false, source: null, reviewed: false },                        // built, OFF: corrected age for babies born before 37 weeks (review E1)
};
window.LIFESTAGE_CORRECTED_AGE = CLINICAL_RULES.corrected_age.on === true;
// Temperature advice: only what the source says, at the source's severity. Every reading of 38 °C or more is called
// a fever (the shared definition in the guide and the source table); beyond that, no unsourced number drives advice.
function feverLevel(c, at = new Date()) {
  if (c === null || c === undefined) return null;
  const m = ageMonths(at), who = baby?.name || "your baby", R = CLINICAL_RULES;
  if (R.fever_under3m_38.on && m < 3 && c >= 38) return { urgent: true, rule: "fever_under3m_38", msg: `${c.toFixed(1)} °C in a baby under 3 months is a high-risk sign in ${NICE_TL}. Contact your doctor or go to hospital now, even if ${who} seems well.` };
  if (R.fever_3to6m_39.on && m >= 3 && m < 6 && c >= 39) return { urgent: false, amber: true, rule: "fever_3to6m_39", msg: `${c.toFixed(1)} °C at 3–6 months is an intermediate-risk sign in ${NICE_TL}. Contact your doctor for advice.` };
  if (R.low_temp_under_36.on && c < 36) return { urgent: false, amber: true, rule: "low_temp_under_36", msg: `${c.toFixed(1)} °C is a low temperature. Contact your doctor for advice.` };
  if (c >= 38) return { urgent: false, rule: "fever_definition", msg: `${c.toFixed(1)} °C is a fever. If you're worried about ${who}, contact your doctor.` };
  return null;
}
const isTempEntry = a => a?.kind === "health" && /temperature/i.test(a.title || "");
// One feed amount bigger than this is very unlikely at this age (a typo like 5000 for 50).
const feedLimitMl = () => { const m = ageMonths(new Date()); return m < 1 ? 150 : m < 6 ? 250 : 350; };
async function feedAmountOk(ml) {
  if (!ml) return true;
  if (ml > 1000) { toast(HT("log_ml_impossible", { ml })); return false; }
  if (ml > feedLimitMl()) return askConfirm(`${HT("common_is_right")}\n\n${HT("log_ml_a_lot", { ml })}`, { ok: HT("common_save_anyway"), cancel: HT("log_check_amount"), danger: false });
  return true;
}
// Times in the future can't have happened yet (a slip on the date picker).
const isFuture = time => new Date(time) > new Date(Date.now() + 5 * 60000);
// Audit A-11: nothing can be recorded before the child was born (the calendar already greys those days out).
const beforeBirth = (time, kid = baby) => !!kid?.date_of_birth && new Date(time) < new Date(kid.date_of_birth + "T00:00:00");
// Audit A-08: a typed amount (feed ml, water ml, a measurement) must be a number above 0; an empty box is fine.
const amountBad = v => { const t = String(v ?? "").trim(); if (!t) return false; const n = Number(t.replace(",", ".")); return !isFinite(n) || n <= 0; };

/* ---------- colours: baby accent + light/dark mode ---------- */
const MODE_KEY = "bc.mode"; // "clock" | "auto" | "light" | "dark"
// D-002 (owner-approved, B+C): "Night by the clock" dims the app from 9 PM to 6 AM and follows the phone by day.
// It is the default only on phones where nobody ever picked a mode; a saved choice is always kept.
const getMode = () => { try { return localStorage.getItem(MODE_KEY) || "clock"; } catch { return "clock"; } };
const isNightHour = (d = new Date()) => d.getHours() >= 21 || d.getHours() < 6;
const nightKey = (d = new Date()) => { const x = new Date(d); if (x.getHours() < 6) x.setDate(x.getDate() - 1); return localDate(x); };
const nightByClock = () => getMode() === "clock" && isNightHour();
// Night Care Today: on by the clock at night, until a parent taps "Show full Today" (for the rest of that night).
const nightCare = () => { if (!nightByClock()) return false; try { return sessionStorage.getItem("kb.ncOff") !== nightKey(); } catch { return true; } };
window.showFullToday = () => { try { sessionStorage.setItem("kb.ncOff", nightKey()); } catch { } haptic(5); renderApp(); };
const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function applyTheme() {
  // The baby's colour is remembered on this phone, so the login screen opens in the same colour as the app.
  let theme = baby ? (baby.gender === "boy" ? "boy" : baby.gender === "girl" ? "girl" : "neutral") : null;
  try { if (theme) localStorage.setItem("bc.theme", theme); else theme = localStorage.getItem("bc.theme"); } catch { }
  document.body.dataset.theme = theme || "neutral";
  const mode = getMode(), dark = mode === "dark" || ((mode === "auto" || mode === "clock") && !!darkQuery?.matches) || (mode === "clock" && isNightHour());
  document.body.dataset.mode = dark ? "dark" : "light";
  // Page background behind/below the app must match too (variables live on <body>, not <html>).
  document.documentElement.style.backgroundColor = getComputedStyle(document.body).getPropertyValue("--bg").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#15141b" : "#fdf9f6");
  if (embraceCtl) embraceCtl.update({ theme: embraceTheme() });   // Day, Dark, Night Care follow the app
}
darkQuery?.addEventListener?.("change", applyTheme);
// A tapped lock-screen notification opens that reminder (and its child), not just the list.
let pendingNoteId = null;
// CS-18: a reminder tapped while a log form is open asks first; the form (and what was filled in) stays unless the parent leaves it
window.openNotificationsFromPush = async id => {
  if (!baby) return;
  if (currentTab === "log" && document.getElementById("kind") && !await askConfirm(HT("log_leave_q", { name: baby.name }), { ok: HT("common_leave"), cancel: HT("log_keep_editing"), danger: false })) return;
  pendingNoteId = id || null; go("notifications");
};
navigator.serviceWorker?.addEventListener?.("message", e => { if (e.data?.type === "open-notifications" && baby) openNotificationsFromPush(e.data.id); });
window.setMode = mode => { try { localStorage.setItem(MODE_KEY, mode); } catch {} applyTheme(); renderApp(); };
window.toggleNight = () => window.setMode(document.body.dataset.mode === "dark" ? "light" : "dark");
// At 9 PM and 6 AM an open app changes by itself (only in "Night by the clock"); nothing is saved or logged.
let lastClockLook = null;
setInterval(() => {
  if (getMode() !== "clock" || !session || !baby) return;
  const look = nightCare() + "|" + isNightHour();
  if (lastClockLook !== null && look !== lastClockLook) { applyTheme(); if (currentTab === "home" && !document.getElementById("sheet")) renderApp(); }
  lastClockLook = look;
}, 30000);

/* ---------- bottom sheet (lives outside #app so screen refreshes don't close it) ---------- */
function openSheet(html, label = "Details") {
  closeSheet();
  const wrap = document.createElement("div");
  wrap.id = "sheet"; wrap.className = "sheet-backdrop"; sheetCtx = { childId: baby?.id || null, familyId, name: baby?.name || "" };   // the child this sheet is for (child context contract)
  wrap.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="sheet-grabber"></div>${html}</section>`;
  wrap.addEventListener("click", e => { if (e.target === wrap) closeSheet(); });
  // A dialog takes the focus (WCAG 2.4.3): the page behind is inert, focus moves in, Escape closes, focus returns.
  sheetOpener = sheetOpener || document.activeElement;
  wrap.addEventListener("keydown", e => { if (e.key === "Escape" && !document.getElementById("ask-confirm")) { e.stopPropagation(); closeSheet(); } });
  document.body.append(wrap); armBack();
  document.getElementById("app")?.setAttribute("inert", "");
  requestAnimationFrame(() => { const s = wrap.querySelector(".sheet"); if (!s || s.contains(document.activeElement)) return;
    const f = s.querySelector("[autofocus]") || s.querySelector("h2") || s;   // the heading, not a field: no keyboard pops up on phones
    if (!f.matches("input, textarea, select, button, a[href]")) f.setAttribute("tabindex", "-1");
    try { f.focus({ preventScroll: true }); } catch { } });
}
let sheetOpener = null;
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.getElementById("sheet") && !document.getElementById("ask-confirm") && !e.defaultPrevented) closeSheet(); });
let kbLastClose = 0;   // when a sheet last closed: a screen redraw right after (e.g. Save) must not drop focus to <body>
window.closeSheet = () => {
  const had = document.getElementById("sheet"); if (had) kbLastClose = Date.now(); had?.remove(); document.getElementById("app")?.removeAttribute("inert");
  if (had && sheetOpener && document.contains(sheetOpener)) { try { sheetOpener.focus({ preventScroll: true }); } catch { } }
  sheetOpener = null; kbRestoreFocus(null); if (had) sheetCtx = null;
  if (pendingRefresh) refreshSoon();
};

/* ---------- A11Y-G: global accessibility layer (focus, dock, keyboard). Presentation only; no data is touched. ----------
   Users are tired parents and grandparents, often one-handed: a focused control is never hidden under the dock, the
   sticky Save bar or the on-screen keyboard, and focus never falls to <body> when a sheet or confirm closes. */
// After a layer closes: the given control if it is still there, else the top open layer, else the screen's heading.
function kbRestoreFocus(prefer) {
  const ok = el => el && el.isConnected && el !== document.body && !el.closest("[inert]") && el.getClientRects().length;
  if (ok(prefer)) { try { prefer.focus({ preventScroll: true }); } catch { } if (document.activeElement === prefer) return; }
  const act = document.activeElement;
  if (act && act !== document.body && ok(act)) return;
  const top = document.querySelector("#ask-confirm .sheet") || document.querySelector("#sheet .sheet");
  const target = top ? (top.querySelector("h2") || top) : (document.querySelector("#app h1") || document.getElementById("app"));
  if (!target) return;
  if (!target.matches("input, textarea, select, button, a[href]") && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  try { target.focus({ preventScroll: true }); } catch { }
}
// After Save (a sheet or the log screen) the screen redraws: if that drops focus to <body>, return it to the Add button (where logging starts).
let kbLastFocus = 0, kbKeys = false;   // only for keyboard users: touch users never get a moved focus ring
document.addEventListener("keydown", e => { if (e.key === "Tab" || e.key === "Enter" || e.key === " ") kbKeys = true; }, true);
document.addEventListener("pointerdown", () => { kbKeys = false; }, true);
document.addEventListener("focusin", e => { if (e.target !== document.body) kbLastFocus = Date.now(); kbRemember(e.target); });
// Audit D-10: where a keyboard user was on each screen. A one-tap log or a Save redraws the screen; focus then goes back
// to the same control (the lane button, the tile), else to the toast's Undo, and only as a last resort the Add button.
const KB_FOCUSABLE = "button, a[href], summary, [tabindex]:not([tabindex='-1']), input, select, textarea";
const kbFocusAt = {};
const kbSig = (n, loose) => [n.tagName, n.getAttribute("onclick") || "", n.id || "", n.dataset.go || n.dataset.kid || n.dataset.value || n.dataset.s || "", loose ? "" : n.getAttribute("aria-label") || ""].join("|");
// NU-02: a timer control that turns into another one (Start → Stop, Stop → Start) names its successor (data-kb-next);
// after the redraw focus goes to that control (data-kb), never to an older toast's button.
function kbRemember(t) {
  const app = document.getElementById("app"), n = t && t.closest && t.closest(KB_FOCUSABLE);
  if (!n || !app || !app.contains(n) || typeof currentTab === "undefined") return;
  const loose = n.getAttribute("onclick") || n.id ? kbSig(n, true) : null;
  kbFocusAt[currentTab] = { full: kbSig(n), loose, next: n.dataset.kbNext || null, idx: loose ? [...app.querySelectorAll(KB_FOCUSABLE)].filter(x => kbSig(x, true) === loose).indexOf(n) : 0 };
}
function kbFind() {
  const k = typeof currentTab !== "undefined" && kbFocusAt[currentTab], app = document.getElementById("app"); if (!k || !app) return null;
  const all = [...app.querySelectorAll(KB_FOCUSABLE)].filter(n => !n.closest("[inert]") && n.getClientRects().length);
  if (k.next) { const nx = all.find(n => n.dataset.kb === k.next); if (nx) return nx; }
  return all.find(n => kbSig(n) === k.full) || (k.loose && (all.filter(n => kbSig(n, true) === k.loose)[Math.max(0, k.idx)] || all.find(n => kbSig(n, true) === k.loose))) || null;
}
new MutationObserver(() => { if (!kbKeys || Date.now() - Math.max(kbLastClose, kbLastFocus) > 4000) return;
  setTimeout(() => { if ((!document.activeElement || document.activeElement === document.body) && !document.getElementById("sheet")) kbRestoreFocus(kbFind() || document.querySelector(".tab-pouch")); }, 0);
}).observe(document.getElementById("app") || document.body, { childList: true });
// Any layer leaving the page (also by a screen refresh): if focus fell to <body>, put it somewhere sensible.
new MutationObserver(muts => {
  if (!muts.some(m => [...m.removedNodes].some(n => n.id === "sheet" || n.id === "ask-confirm" || n.classList?.contains("kb-closing")))) return;
  // NCA-06: a question closed from the keyboard (the short-timer "Keep?") while the screen redrew: back to the control the
  // person was on, or the one that replaced it (Stop → Start), not the page title
  setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) kbRestoreFocus(kbKeys && !document.getElementById("sheet") ? kbFind() : null); }, 0);
}).observe(document.body, { childList: true });
const KB_FIELD = "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=color]):not([type=file]), textarea, select, [contenteditable=true]";
// How much of the visible screen is covered for this element: the dock, the sticky Save bar, the chat bar (on the
// page), or a sheet's own sticky footer; the on-screen keyboard is outside the visual viewport.
function kbCover(el) {
  const vv = window.visualViewport, vTop = vv ? vv.offsetTop : 0, vBottom = vv ? vv.offsetTop + vv.height : innerHeight;
  const layer = el.closest("#ask-confirm, #sheet");
  const covers = layer ? [...layer.querySelectorAll(".save-bar, .entry-actions, .sheet-foot")] : [...document.querySelectorAll(".tabbar, .save-bar, .chat-bar, .fab")];
  let bottom = vBottom, top = vTop;
  for (const c of covers) {
    if (c.contains(el) || el.contains(c)) continue;
    const cs = getComputedStyle(c); if (cs.display === "none" || cs.visibility === "hidden" || !/fixed|sticky/.test(cs.position)) continue;
    const r = c.getBoundingClientRect(); if (!r.height || r.top >= vBottom || r.bottom <= vTop) continue;
    if (r.top > (vTop + vBottom) / 2) bottom = Math.min(bottom, r.top); else top = Math.max(top, r.bottom);
  }
  const bar = document.querySelector(".net-bar"); if (!layer && bar && bar.getClientRects().length) top = Math.max(top, bar.getBoundingClientRect().bottom);
  return { top: top + 8, bottom: bottom - 8 };
}
function kbScroller(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY; if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return document.scrollingElement || document.documentElement;
}
const kbStillA11y = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return true; } };
// Scroll a focused control into the part of the screen nothing covers (instant when the phone asks for reduced motion).
function kbEnsureVisible(el) {
  if (!el || el === document.body || !el.isConnected || !el.getClientRects().length) return 0;
  const r = el.getBoundingClientRect(), c = kbCover(el);
  let dy = 0;
  if (r.bottom > c.bottom) dy = Math.min(r.bottom - c.bottom, r.top - c.top);   // tall fields: keep their top in view
  else if (r.top < c.top) dy = r.top - c.top;
  if (c.bottom - c.top < 40 || Math.abs(dy) < 1) return 0;
  kbScroller(el).scrollBy({ top: dy, behavior: kbStillA11y() ? "auto" : "smooth" });
  return dy;
}
window.kbEnsureVisible = kbEnsureVisible;
document.addEventListener("focusin", e => {
  const el = e.target; if (!(el instanceof Element) || el.closest(".tabbar, .save-bar")) return;
  requestAnimationFrame(() => { if (document.activeElement === el) kbEnsureVisible(el); });
});
// The on-screen keyboard: when the visible screen gets much shorter while a text field has focus, the dock hides
// (body.kb-keyboard) and the sticky Save bar sits just above the keyboard; the field is kept in view.
(() => {
  const vv = window.visualViewport; if (!vv) return;
  let full = vv.height, fullW = vv.width, raf = 0;
  const update = () => {
    raf = 0;
    if (Math.abs(vv.width - fullW) > 1) { fullW = vv.width; full = vv.height; }   // turned sideways or resized: new baseline
    const field = document.activeElement?.matches?.(KB_FIELD) ? document.activeElement : null;
    full = Math.max(full, vv.height);
    const open = !!field && vv.height < full - 120;
    document.body.classList.toggle("kb-keyboard", open);
    document.documentElement.style.setProperty("--kb-kbd", (open ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0) + "px");
    if (open) requestAnimationFrame(() => kbEnsureVisible(field));
  };
  const soon = () => { if (!raf) raf = requestAnimationFrame(update); };
  vv.addEventListener("resize", soon); vv.addEventListener("scroll", soon);
  document.addEventListener("focusin", soon); document.addEventListener("focusout", () => setTimeout(soon, 50));
})();

/* ---------- chips: tap-to-pick options instead of dropdowns ---------- */
// A drawn milk-jar icon for "Expressed": the 🫙 emoji is too new for some phones and Windows, which show an empty box.
const SVG_JAR = `<svg class="ti-svg" viewBox="0 0 32 32" aria-hidden="true"><rect x="9" y="4" width="14" height="5" rx="1.5" fill="#f2b8c6"/><path d="M8 11.5Q8 9 10.5 9h11Q24 9 24 11.5V26q0 2.5-2.5 2.5h-11Q8 28.5 8 26z" fill="#eef3fb" stroke="#9fb3d1" stroke-width="1.5"/><path d="M9.5 16h13v10q0 1-1 1h-11q-1 0-1-1z" fill="#fffaf0"/><path d="M12 19.5h4M12 22.5h3" stroke="#c9d3e3" stroke-width="1.3" stroke-linecap="round"/></svg>`;
function chips(id, label, options, { optional = false, value = "", tiles = false } = {}) {
  const tileText = t => { const m = String(t).match(/^((?:\p{Extended_Pictographic}|\u200d|\ufe0f)+|<svg[\s\S]*?<\/svg>)\s+(.+)$/u); return m ? `<span class="ti">${m[1]}</span> <span class="tl">${m[2]}</span>` : `<span class="tl">${t}</span>`; };
  return `<div class="field${tiles ? " tile-field" : ""}"><label>${label}${optional ? ` <em>${HT("optional")}</em>` : ""}</label>
    <div class="chips${tiles ? " tiles" : ""}" data-for="${id}"${tiles ? ` style="--n:${options.length <= 4 ? options.length : options.length <= 6 ? 3 : 4}"` : ""}>${options.map(o => {
      const [v, text] = Array.isArray(o) ? o : [o, o];
      // Tiles get a spoken name (screen readers read only the emoji/icon otherwise) and a pressed state.
      const spoken = String(text).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/(?:\p{Extended_Pictographic}|‍|️)/gu, "").trim() || String(v);
      return `<button type="button" class="chip${v === value ? " on" : ""}" data-value="${esc(v)}" aria-pressed="${v === value}"${tiles ? ` aria-label="${esc(spoken)}"` : ""} onclick="pickChip(this)">${tiles ? tileText(text) : text}</button>`;
    }).join("")}</div><input type="hidden" id="${id}" value="${esc(value)}"></div>`;
}
window.pickChip = btn => {
  const group = btn.parentElement, input = document.getElementById(group.dataset.for);
  const turnOn = !btn.classList.contains("on");
  group.querySelectorAll(".chip").forEach(c => { c.classList.remove("on"); c.setAttribute("aria-pressed", "false"); });
  if (turnOn) { btn.classList.add("on"); btn.setAttribute("aria-pressed", "true"); }
  input.value = turnOn ? btn.dataset.value : "";
  input.dispatchEvent(new Event("change"));
};

/* ---------- start-up & auth ---------- */
function init() {
  applyTheme();
  const cfg = getConfig();
  if (!cfg) { renderSetup(); return; }
  if (cfg.env === "blocked") { app.innerHTML = `<section class="center-screen"><h1>Test copy</h1><p class="sub">${esc(cfg.reason)} It can never reach families' records.</p><button class="text-link" onclick="renderSetup()">Connect a test project</button></section>`; document.body.dataset.env = "blocked"; return; }
  document.body.dataset.env = cfg.env;
  if (/^https:/.test(cfg.url)) { const l = document.createElement("link"); l.rel = "preconnect"; l.href = cfg.url; l.crossOrigin = ""; document.head.append(l); }   // only to the database this copy may use
  if (!window.supabase) { renderSetup("Supabase client library could not load. Check internet and refresh."); return; }
  // Every database request goes through here, so a lost connection is noticed even when the phone still says "online".
  const netFetch = (...args) => fetch(...args).then(r => { setNetDown(false); return r; }, e => { setNetDown(true); throw e; });
  supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey, { global: { fetch: netFetch } });
  let recoveryMode = location.hash.includes("type=recovery");
  // Start-up and auth changes funnel through one place, so the workspace loads once per signed-in user.
  // (Supabase fires INITIAL_SESSION, and SIGNED_IN again when the app regains focus.)
  const handle = s => {
    session = s;
    if (recoveryMode || location.hash.includes("type=recovery")) { recoveryMode = true; renderResetPassword(); return; }
    if (!s) {
      // PSD-10: signed out without Log out on this phone (the session ended elsewhere, or expired for good): this account's
      // copies go too, after saying what was still waiting (and offering a copy)
      const was = loadedUserId; resetWorkspace(); renderAuth();
      if (was && !selfSignOut) forgetAfterSignOut(was, "remote");
      else if (!was && !selfSignOut) { let kept = null; try { kept = localStorage.getItem(KEPT_UNSENT); } catch { } if (kept) forgetAfterSignOut(kept, "remote"); }   // CCA-04: kept last time: asked again
      return;
    }
    try { if (localStorage.getItem(KEPT_UNSENT) === s.user.id) localStorage.removeItem(KEPT_UNSENT); } catch { }   // the same parent is back: their queue sends
    if (loadedUserId === s.user.id) return; // same parent: keep the current screen
    loadedUserId = s.user.id; loadWorkspace();
  };
  supabaseClient.auth.onAuthStateChange((event, s) => {
    if (event === "PASSWORD_RECOVERY") { recoveryMode = true; session = s; renderResetPassword(); return; }
    handle(s);
  });
  supabaseClient.auth.getSession().then(({ data }) => handle(data.session));
}
// Clears everything tied to the signed-in family (used on log out / account switch).
function resetWorkspace() {
  if (realtimeChannel) { supabaseClient.removeChannel(realtimeChannel); realtimeChannel = null; }
  if (reminderTimer) { clearInterval(reminderTimer); reminderTimer = null; }
  if (engineTimer) { clearInterval(engineTimer); engineTimer = null; }
  myNotes = []; rules = []; myPrefs = null; profiles = {}; members = [];
  familyId = null; baby = null; loadedUserId = null; actsById = {}; currentTab = "home"; viewDate = startOfDay(new Date());
  window.familyInvite = ""; closeSheet();
  clearTimeout(homeSaveTimer); homeCache = null; forgetPhoneCopies();
}
// The app's mark: mum (pink) and dad (blue) cradling the baby (lilac). Same drawing as the app icon.
const CRADLE_MARK = '<svg class="cradle-mark" viewBox="0 0 120 120" aria-hidden="true"><circle cx="37" cy="36" r="10" fill="#B14066"/><circle cx="83" cy="36" r="10" fill="#376E9F"/><path d="M31 54c0 23 13 39 29 39" fill="none" stroke="#B14066" stroke-width="10" stroke-linecap="round"/><path d="M89 54c0 23-13 39-29 39" fill="none" stroke="#376E9F" stroke-width="10" stroke-linecap="round"/><circle cx="60" cy="64" r="12" fill="#6F55BA"/></svg>';
// Kangabooh brand moment: Boo peeks from the pouch above the logo on every sign-in and setup screen.
const KB_LOGO = `<img class="kb-logo" src="kangaboo/logo.webp?v=k2" alt="Kangabooh" width="488" height="153">`;
/* ---------- Boo states: the approved mascot layer ----------
   Each state has one purpose. A "moment" is a short, silent peek above the dock after a save: it never blocks a
   tap (pointer-events: none), never waits, never shows beside a fever warning, and stays rare (one at a time).
   milky: feed saved (2.2 s) · fresh: diaper saved (1.2 s) · celebrate: milestone ticked, never routine logs (1.8 s) ·
   handover: invite shared (1.8 s). Sleepy, listening and handover also appear in place (Today hero, tiles, card). */
const KB_STATE = n => `kangaboo/states/boo-${n}.webp?v=k1`;
const KB_MOMENTS = { feeding: ["milky", 2200], diaper: ["fresh", 1200], milestone: ["celebrate", 1800], invite: ["handover", 1800] };
let kbMomentAt = 0;
function booMoment(kind) {
  try {
    const m = KB_MOMENTS[kind]; if (!m) return;
    if (document.querySelector(".alert-fever, .fever-alert") || Date.now() - kbMomentAt < 2500) return;   // no-go: clinical warnings; one at a time
    kbMomentAt = Date.now();
    document.querySelectorAll(".kb-moment").forEach(x => x.remove());
    const el = document.createElement("div"); el.className = `kb-moment kb-moment-${m[0]}`; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<img class="kb-state" src="${KB_STATE(m[0])}" alt="">`;
    document.body.append(el);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, img = el.firstChild;
    if (!still && img.animate) img.animate(m[0] === "celebrate"
      ? [{ transform: "translateY(70%) scale(.9)", opacity: 0 }, { transform: "translateY(-6%) scale(1.04)", opacity: 1, offset: .35 }, { transform: "translateY(0) scale(1)", offset: .55 }, { transform: "translateY(-4%)", offset: .75 }, { transform: "none" }]
      : [{ transform: "translateY(75%)", opacity: 0 }, { transform: "translateY(-3%)", opacity: 1, offset: .6 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "both" });
    setTimeout(() => { const out = still || !img.animate ? null : img.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(80%)", opacity: 0 }], { duration: 320, easing: "ease-in", fill: "forwards" }); (out ? out.finished : Promise.resolve()).then(() => el.remove(), () => el.remove()); }, m[1]);
  } catch { }
}
/* ---------- Boo's Little Things: the 3D object icons (registry: kangaboo/icons/registry.json) ----------
   Used for everyday care entry points and moments only; dense records, charts, settings and clinical warnings keep
   the line icons. Decorative: the visible label carries the meaning, so the image is aria-hidden. */
const KB_OBJ_OF = { feeding: "bottle", breast: "breastfeed", diaper: "diaper", sleep: "moon", activity: "rings", medicine: "dropper", bath: "bath", growth: "tape", health: "stethoscope", vaccine: "syringe", note: "camera", voice: "mic", food: "food", potty: "potty" };
const KB_SET2 = new Set(["dreamland", "family", "today", "routine", "growth", "health", "bell", "profile", "nightcare", "daymode"]);   // set 2: 96/192 only
const KB_SET3 = new Set(["food", "potty"]);   // Collection 03 (approved 30 Nov 2026): 96/192/384, cache key k3
const kbObj = (name, cls = "", px = 96) => !name ? "" : `<img class="kb-obj kb-obj-${name}${cls ? " " + cls : ""}" src="kangaboo/icons/${name}-${px > 96 && !KB_SET2.has(name) ? 384 : px > 32 ? 192 : 96}.webp?v=${KB_SET2.has(name) ? "k2" : KB_SET3.has(name) ? "k3" : "k1"}" width="${px}" height="${px}" alt="" aria-hidden="true" decoding="async" draggable="false">`;
// Navigation icon: the brand 3D object and the functional vector, both present; body[data-nav] decides which shows
// (A "vector", B "3d", C "hybrid": 3D for places, vector for functional controls). The label/aria carries the meaning.
const KB_NAV = (() => { try { return localStorage.getItem("kb.nav") || "hybrid"; } catch { return "hybrid"; } })();
document.body.dataset.nav = KB_NAV;
const navIco = (obj, svg, kind = "place", px = 28) => `<span class="ni ni-${kind}">${kbObj(obj, "ni-3d", px)}<span class="ni-vec">${svg}</span></span>`;
// Boo standing by in an empty list (a calm "nothing yet", never next to warnings).
const KB_BOO_EMPTY = `<img class="empty-boo" src="kangaboo/boo-three-quarter.webp?v=k1" alt="" width="508" height="708" loading="lazy">`;
const authShell = inner => `<div class="auth kb-auth">${KB_LOGO}${inner}</div>`;   // the logo already has Boo peeking over the letters
function renderSetup(error = "") {
  app.innerHTML = authShell(`<h1>Kangabooh</h1><p class="sub">${HT("auth_setup_sub")}</p>${error ? `<div class="notice warn">${esc(error)}</div>` : ""}
  <div class="notice">${HT("auth_setup_notice")}</div>
  <div class="field"><label for="sburl">${HT("auth_setup_url")}</label><input id="sburl" placeholder="https://your-project.supabase.co"></div>
  <div class="field"><label for="sbkey">${HT("auth_setup_key")}</label><input id="sbkey" placeholder="${HT("auth_setup_key_ph")}" autocomplete="off"></div>
  <button class="primary wide" onclick="saveSetup()">${HT("auth_setup_connect")}</button>
  <p class="small muted">${HT("auth_setup_never")}</p>`);
  window.I18N?.pageLang?.(true);
}
window.saveSetup = () => {
  const url = document.getElementById("sburl").value.trim(), anonKey = document.getElementById("sbkey").value.trim();
  if (!SUPABASE_URL_RE.test(url) || anonKey.length < 11) { toast(HT("auth_setup_invalid")); return; }
  if (url.includes(PRODUCTION.ref) || anonKey === PRODUCTION.anonKey) { toast(HT("auth_setup_live")); return; }
  if (/service_role|sb_secret_/i.test(anonKey)) { toast(HT("auth_setup_secret")); return; }
  localStorage.setItem(CONFIG_KEY, JSON.stringify({ url, anonKey })); location.reload();
};
// Invite links: https://…/?join=CODE. The code is kept on this phone until the parent has signed in, then used to
// join the family automatically (no typing). The address bar is cleaned so the code isn't left in the history.
const JOIN_KEY = "bc.join";
const pendingJoin = () => { try { return localStorage.getItem(JOIN_KEY) || ""; } catch { return ""; } };
const clearJoin = () => { try { localStorage.removeItem(JOIN_KEY); } catch { } };
(function readInviteLink() {
  const code = new URLSearchParams(location.search).get("join");
  if (!code) return;
  try { localStorage.setItem(JOIN_KEY, code.trim().slice(0, 40)); } catch { }
  history.replaceState(null, "", location.pathname + location.hash);
})();
// One screen, one button: "Log in" or "New account" (a switch at the top), email, password with a show/hide eye.
let authMode = "in";
function renderAuth() {
  const invited = !!pendingJoin();
  if (invited && authMode === "in" && !renderAuth.seen) authMode = "up";   // someone opening an invite usually needs an account
  if (!renderAuth.seen && /[?&]from=site\b/.test(location.search)) authMode = "up";   // arrived from the Kangabooh website: most are new
  renderAuth.seen = true;
  const up = authMode === "up";
  app.innerHTML = authShell(`<h1>${HT(invited ? "auth_invited" : up ? "auth_create_title" : "auth_welcome_back")}</h1>
  <p class="sub">${HT(invited ? "auth_invited_sub" : "auth_sub")}</p>
  <div class="auth-tabs" role="tablist"><button role="tab" class="${up ? "" : "on"}" aria-selected="${!up}" onclick="setAuthMode('in')">${HT("auth_log_in")}</button><button role="tab" class="${up ? "on" : ""}" aria-selected="${up}" onclick="setAuthMode('up')">${HT("auth_new_account")}</button></div>
  <form class="auth-form" onsubmit="event.preventDefault();authAction(authMode)">
    <div class="field"><label for="email">${HT("auth_email")}</label><input id="email" type="email" placeholder="you@example.com" autocomplete="email" inputmode="email" required></div>
    <div class="field"><label for="password">${HT("auth_password")}</label><div class="pw-wrap"><input id="password" type="password" placeholder="${HT(up ? "auth_pw_new_ph" : "auth_pw_ph")}" autocomplete="${up ? "new-password" : "current-password"}" minlength="8" required><button type="button" class="pw-eye" onclick="togglePw(this)" aria-label="${HT("auth_show_pw")}">${SVG.eye}</button></div></div>
    ${up ? `<label class="consent-row"><input type="checkbox" id="consent-ok"><span>${HT("auth_consent_line", { link: `<button type="button" class="text-link inline-link" onclick="openPrivacyNotice()">${HT("auth_privacy_notice")}</button>` })}</span></label>` : ""}
    <button class="primary wide" type="submit" id="auth-go">${HT(up ? "auth_create_btn" : "auth_log_in")}</button>
  </form>
  ${up ? "" : `<button class="text-link center" onclick="forgotPassword()">${HT("auth_forgot")}</button>`}`);
  window.I18N?.pageLang?.(true);
}
window.setAuthMode = m => { const email = document.getElementById("email")?.value || ""; authMode = m; renderAuth(); document.getElementById("email").value = email; };
window.togglePw = btn => { const i = document.getElementById("password"), show = i.type === "password"; i.type = show ? "text" : "password"; btn.setAttribute("aria-label", HT(show ? "auth_hide_pw" : "auth_show_pw")); btn.classList.toggle("on", show); };
window.renderSetup = renderSetup; window.renderAuth = renderAuth;
window.forgotPassword = async function () {
  const email = document.getElementById("email").value.trim();
  if (!email) { toast(HT("auth_email_first")); return; }
  const result = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/" });
  if (result.error) { toast(result.error.message); return; }
  app.innerHTML = authShell(`<h1>${HT("auth_check_email")}</h1><p class="sub">${HT("auth_reset_sent", { email: esc(email) })}</p><button class="primary wide" onclick="renderAuth()">${HT("auth_back_login")}</button>`);
};
function renderResetPassword() {
  app.innerHTML = authShell(`<h1>${HT("auth_new_pw_title")}</h1><div class="field"><label for="new-password">${HT("auth_new_pw")}</label><input id="new-password" type="password" minlength="8"></div><div class="field"><label for="confirm-password">${HT("auth_confirm_pw")}</label><input id="confirm-password" type="password" minlength="8"></div><button class="primary wide" onclick="saveNewPassword()">${HT("auth_update_pw")}</button>`);
  window.I18N?.pageLang?.(true);
}
window.saveNewPassword = async function () {
  const p = document.getElementById("new-password").value, q = document.getElementById("confirm-password").value;
  if (p.length < 8) { toast(HT("auth_pw_short")); return; }
  if (p !== q) { toast(HT("auth_pw_mismatch")); return; }
  const result = await supabaseClient.auth.updateUser({ password: p });
  if (result.error) { toast(result.error.message); return; }
  const uid = session?.user?.id;
  selfSignOut = true;
  if (uid && !isOffline()) { try { if (outboxRead().length) await flushOutbox(); if (cpQueue().length) await flushCareQueue(); if (ackQueue().length) await flushAckQueue(); } catch { } }
  await forgetAfterSignOut(uid, "reset");
  try { await supabaseClient.auth.signOut(); } catch { }
  resetWorkspace(); session = null; renderAuth(); toast(HT("auth_pw_updated")); selfSignOut = false;
};
window.authAction = async mode => {
  const email = document.getElementById("email").value.trim(), password = document.getElementById("password").value;
  if (!email || password.length < 8) { toast(HT("auth_need_both")); return; }
  if (mode === "up" && !document.getElementById("consent-ok")?.checked) { toast(HT("auth_need_consent")); return; }
  const btn = document.getElementById("auth-go"); if (btn) { btn.disabled = true; btn.textContent = HT(mode === "in" ? "auth_logging_in" : "auth_creating"); }
  const r = mode === "in" ? await supabaseClient.auth.signInWithPassword({ email, password }) : await supabaseClient.auth.signUp({ email, password, options: { data: consentData() } });   // consent recorded with the account
  if (btn) { btn.disabled = false; btn.textContent = HT(mode === "in" ? "auth_log_in" : "auth_create_btn"); }
  if (r.error) {
    // Plain words for the common mix-ups (wrong tab, wrong password).
    const m = r.error.message || "";
    toast(/invalid login/i.test(m) ? HT("auth_wrong_pw") : /already registered|already exists/i.test(m) ? HT("auth_has_account") : m);
    return;
  }
  if (mode === "up" && !r.data.session) toast(HT("auth_confirm_email"));
  else toastK(mode === "in" ? "auth_welcome_toast" : "auth_created_toast");
};
// After signing in with no family yet: an invite link joins automatically; otherwise the create/join screen.
async function joinFromLink() {
  const code = pendingJoin(); if (!code) return false;
  app.innerHTML = `<section class="center-screen kb-launch">${KB_LOGO}<p>${HT("auth_joining")}</p></section>`;
  const { data, error } = await supabaseClient.rpc("join_family", { p_invite_code: code });
  clearJoin();
  if (error) { renderFamilySetup(code); toast(HT("auth_invite_bad")); return true; }
  familyId = data; toastK("auth_joined"); await loadBaby(); return true;
}

/* ---------- family & baby ---------- */
// The app keeps a copy of the family, baby and last Home on this phone, so it opens straight to Home and then
// refreshes in the background. The copy belongs to the signed-in parent and is removed on log out.
const WS_KEY = uid => `bc.ws.${uid}`, HOME_KEY = uid => `bc.home.${uid}`;
function savePhoneCopy() {
  if (!session || !baby) return;
  try { localStorage.setItem(WS_KEY(session.user.id), JSON.stringify({ familyId, baby, members, profiles, profilesSupported, familyKids })); } catch {}
}
function readPhoneCopy(uid) { try { return JSON.parse(localStorage.getItem(WS_KEY(uid)) || "null"); } catch { return null; } }
let homeSaveTimer = null;
function saveHomeCopy() {
  clearTimeout(homeSaveTimer);
  homeSaveTimer = setTimeout(() => { if (session && baby && homeCache) try { localStorage.setItem(HOME_KEY(session.user.id), JSON.stringify(homeCache)); } catch {} }, 300);
}
function readHomeCopy(uid) { try { const h = JSON.parse(localStorage.getItem(HOME_KEY(uid)) || "null"); return h && h.key === homeKey() ? { ...h, sig: "" } : null; } catch { return null; } }
function forgetPhoneCopies() {
  try { Object.keys(localStorage).filter(k => k.startsWith("bc.ws.") || k.startsWith("bc.home.")).forEach(k => localStorage.removeItem(k)); } catch {}
}
// No longer in that family (removed while offline, or left elsewhere): its copies on this phone go at the next check.
function forgetFamilyCopies(uid) {
  forgetPhoneCopies(); helperData = null;
  try { Object.keys(localStorage).filter(k => k === `bc.child.${uid}` || k.startsWith(`bc.ls.${uid}.`) || k.startsWith(`bc.gjlast.${uid}.`) || k.startsWith("bc.reminders.") || k.startsWith("bc.ideaFavs.") || k === "bc.toasted" || k === "bc.tasks.ensured").forEach(k => localStorage.removeItem(k)); } catch {}
}
function forgetChildCopies(uid, cid) {
  try { Object.keys(localStorage).filter(k => k.startsWith(`bc.ls.${uid}.${cid}.`) || k === `bc.gjlast.${uid}.${cid}` || k === `bc.home.helper.${uid}.${cid}` || k === `bc.home.meds.${uid}.${cid}` || k === `bc.ideaFavs.${cid}` || k.endsWith(`.${cid}`) && k.startsWith("bc.reminders.")).forEach(k => localStorage.removeItem(k)); } catch {}
}
// Family, baby, members and profiles in one round of requests sent together (they used to go one after another).
async function fetchWorkspace() {
  const [mem0, bab, prof] = await Promise.all([
    supabaseClient.from("family_members").select("family_id,user_id,role,all_children,health_access"),
    supabaseClient.from("babies").select("*").order("created_at"),
    supabaseClient.from("profiles").select("*")
  ]);
  // a server without the roles update has no access columns: read the basic membership instead
  const mem = mem0.error && /all_children|health_access|column/i.test(mem0.error.message || "") ? await supabaseClient.from("family_members").select("family_id,user_id,role") : mem0;
  if (mem.error) return { error: mem.error };
  const mine = (mem.data || []).find(m => m.user_id === session.user.id) || (mem.data || [])[0];
  if (!mine) return { noFamily: true };
  const fid = mine.family_id, fam = (mem.data || []).filter(m => m.family_id === fid), ids = new Set(fam.map(m => m.user_id));
  return { familyId: fid, members: fam.map(({ user_id, role, all_children, health_access }) => ({ user_id, role, all_children: all_children !== false, health_access: health_access !== false })),
    kids: (bab.data || []).filter(b => b.family_id === fid), baby: pickChild((bab.data || []).filter(b => b.family_id === fid)), babyError: bab.error,
    profilesSupported: !prof.error, profiles: Object.fromEntries((prof.data || []).filter(p => ids.has(p.user_id)).map(p => [p.user_id, p])) };
}
function startWorkspace() { applyTheme(); subscribeRealtime(); startReminderEngine(); startTick(); flushOutbox(); flushAckQueue(); flushCareQueue(); }
async function loadWorkspace() {
  const copy = readPhoneCopy(session.user.id);
  if (copy?.familyId && copy.baby) {
    // Open straight to Home from the phone's copy, then check with the database in the background.
    ({ familyId, baby, members = [], profiles = {}, profilesSupported = false, familyKids = [] } = copy); applyRole();
    homeCache = homeCache || readHomeCopy(session.user.id);
    if (pendingJoin()) { clearJoin(); setTimeout(() => toast(HT("auth_already_family")), 800); }
    startWorkspace(); openFirstScreen();
    refreshWorkspace();
    return;
  }
  app.innerHTML = `<section class="center-screen kb-launch">${KB_LOGO}<p>${HT("auth_opening")}</p></section>`;
  const w = await fetchWorkspace();
  if (w.error && isNetworkError(w.error)) { app.innerHTML = authShell(`<h1>${HT("auth_no_net")}</h1><p class="sub">${HT("auth_no_net_sub")}</p><button class="primary wide" onclick="loadedUserId=null;location.reload()">${HT("common_try_again")}</button>`); return; }
  if (w.error) { renderSetup(HT("auth_tables_missing")); return; }
  if (w.noFamily) { if (!(await joinFromLink())) renderFamilySetup(); return; }
  if (pendingJoin()) { clearJoin(); toast(HT("auth_already_family")); }
  if (w.babyError) { toast(w.babyError.message); return; }
  familyId = w.familyId; members = w.members; familyKids = w.kids || []; profiles = w.profiles; profilesSupported = w.profilesSupported;
  if (!w.baby) { renderBabySetup(); return; }
  baby = w.baby; applyRole(); startWorkspace(); savePhoneCopy();
  if (profilesSupported && !profiles[session.user.id]) { renderParentSetup(); return; }
  openFirstScreen();
}
function openFirstScreen() {
  if (!hasPrivacyConsent()) { renderConsentGate(); return; }   // accounts made before the privacy notice agree to it once
  ensureAgeTasks();
  const nh = /^#notifications(?:\/([\w-]+))?$/.exec(location.hash);
  if (nh) { pendingNoteId = nh[1] || null; history.replaceState(null, "", location.pathname); currentTab = "notifications"; }
  else if (helperOn()) currentTab = "helper";
  renderApp();
}
// Background check after opening from the phone's copy: picks up changes (renamed baby, new partner, left the family).
async function refreshWorkspace() {
  const uid = session?.user.id, w = await fetchWorkspace();
  if (!session || session.user.id !== uid || w.error) return; // offline or signed out meanwhile: keep the copy
  if (w.noFamily || !w.baby || w.familyId !== familyId) { forgetFamilyCopies(uid); resetWorkspaceKeepSession(); loadedUserId = uid; loadWorkspace(); return; }
  // Access narrowed while this phone was offline (a child or medical records taken away): what this phone kept from
  // before goes now, not at the next save (shared-device audit). Unsent entries stay; the server decides on them.
  const was = members.find(m => m.user_id === uid), now = w.members.find(m => m.user_id === uid), gone = familyKids.filter(k => !(w.kids || []).some(x => x.id === k.id));
  if (gone.length || (was && now && ((was.health_access && !now.health_access) || (was.all_children && !now.all_children) || was.role !== now.role))) {
    gone.forEach(k => forgetChildCopies(uid, k.id)); homeCache = null; helperData = null;
    try { localStorage.removeItem(HOME_KEY(uid)); } catch { }
  }
  const changed = JSON.stringify([w.baby, w.members, w.profiles]) !== JSON.stringify([baby, members, profiles]);
  const shownKid = baby;
  familyKids = w.kids || []; baby = familyKids.find(k => k.id === baby?.id) || w.baby; members = w.members; profiles = w.profiles; profilesSupported = w.profilesSupported; savePhoneCopy(); applyRole();
  if (profilesSupported && !profiles[uid]) { renderParentSetup(); return; }
  // Audit v4 CS-06: the child on screen is no longer in this person's care. Before anything else can be tapped: open sheets
  // close, the screen repaints at once for the child now shown, and the parent is told. An open log form stays (its Save
  // is refused with its own message, A-05); nothing is ever saved for the sibling instead.
  if (shownKid && baby?.id !== shownKid.id) {
    homeCache = readHomeCopy(uid); helperData = null; tasksById = {}; medsById = {}; rules = []; myPrefs = null; ensuredFor = ""; medProfile = null; applyTheme();
    if (currentTab !== "log") { closeSheet(); app.innerHTML = shell(skeleton()); pendingRefresh = false; renderApp(); }
    toast(HT("ctx_kid_removed", { name: shownKid.name, other: baby.name }), 7000);
    Promise.all([loadRules(), loadMyPrefs(), loadCareProfile(), loadEver()]).then(() => { if (currentTab === "home") renderHome(); }, () => { });
    return;
  }
  if (changed) { applyTheme(); if (homeCache) homeCache.sig = ""; refreshSoon(); }
}
function resetWorkspaceKeepSession() {
  if (realtimeChannel) { supabaseClient.removeChannel(realtimeChannel); realtimeChannel = null; }
  if (engineTimer) { clearInterval(engineTimer); engineTimer = null; }
  familyId = null; baby = null; members = []; profiles = {}; homeCache = null; actsById = {}; currentTab = "home";
}
function renderFamilySetup(code = "") {
  app.innerHTML = authShell(`<h1>${HT("auth_family_title")}</h1><p class="sub">${HT("auth_family_sub")}</p>
  <div class="field"><label for="familyname">${HT("auth_family_name")}</label><input id="familyname" placeholder="${HT("auth_family_ph")}"></div>
  <button class="primary wide" onclick="createFamily()">${HT("auth_family_create")}</button>
  <div class="divider"></div><p class="small muted">${HT("auth_family_invited")}</p>
  <details class="optional-details join-code"${code ? " open" : ""}><summary>${HT("auth_code_summary")}</summary>
  <div class="field"><label for="invitecode">${HT("auth_code")}</label><input id="invitecode" placeholder="${HT("auth_code_ph")}" value="${esc(code)}"></div>
  <button class="secondary wide" onclick="joinFamily()">${HT("auth_family_join")}</button></details><button class="text-link center muted" onclick="logout()">${HT("auth_log_out")}</button>`);
  window.I18N?.pageLang?.(true);
}
window.createFamily = async () => {
  const name = document.getElementById("familyname").value.trim() || HT("auth_family_default");
  const { data, error } = await supabaseClient.rpc("create_family", { p_name: name });
  if (error) { toast(error.message); return; } familyId = data; await loadBaby();
};
window.joinFamily = async () => {
  const code = document.getElementById("invitecode").value.trim();
  const { data, error } = await supabaseClient.rpc("join_family", { p_invite_code: code });
  if (error) { toast(error.message); return; } familyId = data; await loadBaby();
};
async function loadBaby() {
  const { data, error } = await supabaseClient.from("babies").select("*").eq("family_id", familyId).order("created_at").limit(1);
  if (error) { toast(error.message); return; }
  if (!data.length) { renderBabySetup(); return; }
  baby = data[0]; startWorkspace();
  await loadProfiles(); savePhoneCopy();
  if (profilesSupported && !profiles[session.user.id]) { renderParentSetup(); return; }
  openFirstScreen();
}
async function loadProfiles() {
  const [{ data: mem }, { data, error }] = await Promise.all([
    supabaseClient.from("family_members").select("user_id,role").eq("family_id", familyId),
    supabaseClient.from("profiles").select("*")]);   // row-level security returns only this family's parents
  members = mem || []; const ids = new Set(members.map(m => m.user_id));
  profilesSupported = !error;
  profiles = Object.fromEntries((data || []).filter(p => ids.has(p.user_id)).map(p => [p.user_id, p]));
  savePhoneCopy();
}
function renderParentSetup() {
  app.innerHTML = authShell(`<h1>${HT("auth_parent_title")}</h1><p class="sub">${HT("auth_parent_sub")}</p>
    <div class="field"><label for="me-name">${HT("auth_your_name")}</label><input id="me-name" placeholder="${HT("auth_your_name_ph")}" autocomplete="given-name"></div>
    ${chips("me-role", HT("auth_im_the"), [["mother", "👩 " + HT("auth_mother")], ["father", "👨 " + HT("auth_father")], ["other", "🧑 " + HT("auth_other_carer")]])}
    <button class="primary wide" onclick="saveMyProfile(true)">${HT("common_continue")}</button>`);
  window.I18N?.pageLang?.(true);
}
window.saveMyProfile = async (first = false) => {
  const display_name = document.getElementById("me-name").value.trim(), parent_role = document.getElementById("me-role").value;
  if (!display_name || !parent_role) { toast(HT("family_t_me_fields")); return; }
  const phoneEl = document.getElementById("me-phone"), contact_phone = phoneEl ? (phoneEl.value.trim() || null) : undefined;
  if (contact_phone && !/^\+?[0-9 ()-]{6,20}$/.test(contact_phone)) { toast(HT("family_t_bad_phone")); return; }
  const { error } = await supabaseClient.from("profiles").upsert({ user_id: session.user.id, display_name, parent_role, ...(contact_phone !== undefined ? { contact_phone } : {}), updated_at: new Date().toISOString() });
  if (error) { toast(error.message); return; }
  await loadProfiles(); closeSheet(); hToast("family_t_hi", { name: display_name });
  if (first) { ensureAgeTasks(); currentTab = "home"; if (!hasPrivacyConsent()) { renderConsentGate(); return; } } renderApp();   // a new account still sees the privacy notice first
};
window.openMyProfile = () => {
  const me = profiles[session.user.id] || {};
  openSheet(`<div class="sheet-head"><h2>${HT("family_my_profile")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="field"><label for="me-name">${HT("family_my_name")}</label><input id="me-name" autocomplete="name" value="${esc(me.display_name || "")}"></div>
    ${chips("me-role", HT("family_im_the"), [["mother", "👩 " + HT("family_prole_mother")], ["father", "👨 " + HT("family_prole_father")], ["other", "🧑 " + HT("family_prole_other_carer")]], { value: me.parent_role || "" })}
    <div class="field"><label for="me-phone">${HT("family_phone")} <em>${HT("optional")}</em></label><input id="me-phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(me.contact_phone || "")}" placeholder="+91 …"></div>
    <p class="small muted">${HT("family_phone_help")}</p>
    <button class="primary wide" onclick="saveMyProfile()">${HT("save")}</button>`, HT("family_my_profile"));
};
function renderBabySetup() {
  app.innerHTML = authShell(`<h1>${HT("auth_baby_title")}</h1>
  <div class="field"><label for="babyname">${HT("auth_baby_name")}</label><input id="babyname" placeholder="${HT("auth_baby_name")}"></div>
  ${expectChoiceHTML()}
  <div class="field"><label for="baby-dob" data-born="${esc(HT("auth_dob"))}">${HT("auth_dob")}</label><input id="baby-dob" type="date" max="${localDate(new Date())}"><small class="muted exp-help" hidden>${HT("exp_due_help")}</small></div>
  ${chips("baby-gender", HT("auth_baby_is"), [["boy", "💙 " + HT("auth_boy")], ["girl", "🩷 " + HT("auth_girl")]])}
  <button class="primary wide" onclick="createBaby()">${HT("auth_baby_save")}</button>`);
  window.I18N?.pageLang?.(true);
}
window.createBaby = async () => {
  const exp = expectingChosen(), name = document.getElementById("babyname").value.trim() || (exp ? HT("exp_default_name") : ""), dob = document.getElementById("baby-dob").value, gender = document.getElementById("baby-gender").value;
  if (!name || !dob || (!gender && !exp)) { toast(HT("auth_baby_missing")); return; }
  if (!birthDateOk(dob, exp)) return;
  const { data, error } = await insertChild({ family_id: familyId, name, date_of_birth: dob, gender: gender || null }, exp);
  if (error) { toast(error.message); return; }
  if (exp) markExpected(data.id);   // chapter 0 until a parent confirms the arrival
  // The family's first child is also the start of its children list (adding a second child before a reload used to
  // leave the list with only the new child: no switcher, and the first child unreachable).
  baby = data; familyKids = [data]; applyTheme(); subscribeRealtime(); startReminderEngine(); startTick(); flushOutbox();
  try { if (!localStorage.getItem(kbWelcomeKey())) kbWelcomePending = true; } catch { }   // a new family: the welcome story plays once on the first Today
  await loadProfiles();
  if (profilesSupported && !profiles[session.user.id]) { renderParentSetup(); return; }
  ensureAgeTasks(); currentTab = "home"; if (!hasPrivacyConsent()) { renderConsentGate(); return; } renderApp();
};
// Changes this phone just made are already on screen; their live-sync echo needn't redraw it again.
const recentOwn = new Map();
function ownWrite(id) { if (id) recentOwn.set(id, Date.now()); }
function isOwnEcho(p) {
  const row = p?.new && Object.keys(p.new).length ? p.new : p?.old, t = row && recentOwn.get(row.id);
  if (t && Date.now() - t < 8000) return true;
  return false;
}
function subscribeRealtime() {
  if (realtimeChannel) supabaseClient.removeChannel(realtimeChannel);
  const ch = supabaseClient.channel("family-" + familyId);
  ["activities", "tasks", "documents", "illnesses", "baby_milestones", "baby_foods", "baby_words"].forEach(table =>
    ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `family_id=eq.${familyId}` }, p => { if (!isOwnEcho(p)) refreshSoon(); }));
  ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "babies", filter: `family_id=eq.${familyId}` }, p => {
    if (p.new?.id === baby?.id) { baby = { ...baby, ...p.new }; applyTheme(); refreshSoon(); }
  });
  ch.on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, async () => { await loadProfiles(); refreshSoon(); });
  ch.on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${session.user.id}` }, () => refreshNotifications(false));
  ch.on("postgres_changes", { event: "*", schema: "public", table: "reminder_rules", filter: `family_id=eq.${familyId}` }, async () => { await loadRules(); refreshSoon(); });
  // the family's care choices for a child, changed on another phone
  ch.on("postgres_changes", { event: "*", schema: "public", table: "child_care_profiles", filter: `family_id=eq.${familyId}` }, async p => { const id = p.new?.baby_id || p.old?.baby_id; if (id) { await loadCareProfile(id); if (id === baby?.id) refreshSoon(); } });
  realtimeChannel = ch.subscribe();
}
// Re-draws the current screen after the other parent changes something,
// but never while someone is typing, has a sheet open, or is on a form screen.
let refreshTimer = null;
function refreshSoon() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    const el = document.activeElement, typing = el && /INPUT|TEXTAREA|SELECT/.test(el.tagName);
    // Ask AI is never redrawn by a background refresh: it would reload the chat from the database mid-answer and drop
    // the parent's question (found through an intermittent CI failure)
    if (typing || document.getElementById("sheet") || ["log", "profile", "assistant"].includes(currentTab) || document.querySelector("details[open].add-card")) { pendingRefresh = true; return; }
    pendingRefresh = false; renderApp();
  }, 400);
}
// Updates every live timer / "x min ago" label once a second without re-rendering.
function startTick() {
  if (tickTimer) return;
  tickTimer = setInterval(() => {
    // Only text that really changed is written: rewriting identical text made the phone restyle and re-lay out the whole
    // screen every second (costly on low-end phones; A11Y-G/perf).
    const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    document.querySelectorAll("[data-since]").forEach(el => { put(el, clock(Date.now() - Number(el.dataset.since))); });
    document.querySelectorAll("[data-ago]").forEach(el => { put(el, ago(Number(el.dataset.ago))); });
    document.querySelectorAll("[data-ago-short]").forEach(el => { put(el, agoShort(Number(el.dataset.agoShort))); });
    const now = Date.now();
    document.querySelectorAll("[data-due]").forEach(el => { const t = Number(el.dataset.due); const g = el.dataset.gap === "1"; put(el, dueText(t, now, g)); const over = t < now - 60000 && !(g && isLogGap(t, now)) && !(g && nightCare()); el.classList.toggle(g ? "due-soft" : "due", over); });
    document.querySelectorAll("[data-due-short]").forEach(el => { const t = Number(el.dataset.dueShort); const g = el.dataset.gap === "1"; put(el, dueShort(t, now, g)); const over = t < now - 60000 && !(g && isLogGap(t, now)) && !(g && nightCare()); el.classList.toggle(g ? "due-soft" : "due", over); });
  }, 1000);
}

/* ---------- app frame ---------- */
const TAB_OF = { helper: "home", sounds: "sounds", memories: "memories", home: "home", routine: "routine", log: "routine", growth: "growth", health: "health", more: "more", report: "more", passport: "more", summary: "more", assistant: "home", notifications: "more", profile: "more" };
// Which dock tab lights up (Kangabooh hybrid navigation). Separate from TAB_OF, which also decides where a log returns to.
const NAV_OF = { helper: "home", home: "home", routine: "routine", growth: "growth", health: "health", memories: "home", sounds: "home", more: "home" };
// Screens that show the dock. Focused screens (log forms with their own Save bar, Ask AI with its composer, the
// summary and the printable report) give the whole bottom edge to their own controls instead of a half-empty dock.
const DOCK_ON = ["home", "routine", "growth", "health", "memories", "sounds", "more", "notifications", "profile"];
// Content eases in only when you move to a screen, not on background refreshes.
let animateNext = true;
// A light tap on phones that support it (Android); iPhones ignore it silently.
const haptic = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { } };
// Placeholder shapes while a screen's data loads.
const skeleton = () => `<div class="sk-page" aria-busy="true" aria-label="${HT("sh_loading")}"><div class="skeleton sk-title"></div><div class="skeleton sk-row"></div><div class="sk-grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div><div class="skeleton sk-row tall"></div><div class="skeleton sk-row"></div></div>`;
// Audit v4 CS-02/CS-12: a screen that loads before it paints, paints only for the child and screen it was started for,
// and only if no newer paint has started since (a quick switch between twins never shows one child's records under the
// other, and a late answer never paints over the screen the parent has moved to).
let viewSeq = 0;
const viewToken = () => ({ n: ++viewSeq, cid: baby?.id, tab: currentTab });
const viewStale = t => !baby || baby.id !== t.cid || currentTab !== t.tab || viewSeq !== t.n;
/* ---------- Child context contract (docs/kangaboo/ops/CHILD-CONTEXT.md) ----------
   Anything that will save for a child binds that child when it STARTS (a form, a sheet, a timer tap, a one-tap, a
   Helper tile, a confirmation), and checks the binding again right before every write, after any awaited question or
   request: the child must still be in this family and this person's access (familyKids), and still the child on screen.
   If not, nothing is saved and the parent is told whose entry it was; it is never redirected to the sibling now shown.
   - bindChild(kid): { childId, familyId, name, token } for the child given (default: the child on screen; while a sheet
     is open, the child that sheet was opened for).
   - childStillOk(ctx): the check, with the message; kidFor(ctx): the child's id for a write, or a ChildGone error that
     stops the handler before anything is written (caught below, with the message).
   - viewToken()/viewStale(t): the same idea for screens that load before they paint. */
let ctxSeq = 0, sheetCtx = null, paintedKid = null;
const bindChild = (kid = null) => { const k = kid || (document.getElementById("sheet") && sheetCtx ? familyKids.find(x => x.id === sheetCtx.childId) || { id: sheetCtx.childId, name: sheetCtx.name }
  : paintedKid && paintedKid !== baby?.id ? familyKids.find(x => x.id === paintedKid) || { id: paintedKid, name: "" } : baby);
  return { childId: k?.id || null, familyId, name: k?.name || "", token: ++ctxSeq }; };
// (a family set up in this session may not have its child list loaded yet: then the one child on screen is the list)
const childAccessible = ctx => !!ctx?.childId && ctx.familyId === familyId && (familyKids.length ? familyKids.some(k => k.id === ctx.childId) : baby?.id === ctx.childId);
function childStillOk(ctx, { quiet = false, current = true } = {}) {
  if (childAccessible(ctx) && (!current || baby?.id === ctx.childId)) return true;
  if (!quiet) toast(HT(childAccessible(ctx) ? "ctx_child_changed" : "log_kid_gone", { name: ctx?.name || "" }), 9000);
  return false;
}
class ChildGone extends Error { constructor(ctx) { super("child context changed"); this.ctx = ctx; } }
const kidFor = (ctx, opts) => { if (childStillOk(ctx, { quiet: true, ...opts })) return ctx.childId; throw new ChildGone(ctx); };
window.addEventListener("unhandledrejection", e => { if (e.reason instanceof ChildGone) { e.preventDefault(); childStillOk(e.reason.ctx); } });
// With more than one child, a child-specific screen says whose it is under its title (CS-08)
const kidSub = () => manyKids() && baby ? esc(HT("more_notes_for_name", { name: baby.name })) : "";
// The pouch's plus: raised from the velvet (light catches its top edge, a soft shadow sits under it) in deep teal;
// the pouch's own grain lies over it, so it reads as part of the fabric, not a sticker.
const KB_PLUS = `<svg class="pouch-plus" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><defs><linearGradient id="kbPlusG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pp-s0"/><stop offset=".55" class="pp-s1"/><stop offset="1" class="pp-s2"/></linearGradient></defs><path class="pp-shadow" d="M14 7.5v13M7.5 14h13"/><path class="pp-hi" d="M14 7.5v13M7.5 14h13"/><path class="pp-body" d="M14 7.5v13M7.5 14h13"/></svg>`;
function shell(content) {
  setTimeout(paintPhotos, 0); setTimeout(armBack, 0);
  paintedKid = baby?.id || null;   // the child this screen is painted for (child context contract: bindChild)
  const active = NAV_OF[currentTab === "log" && ["memories", "growth", "health"].includes(logFrom) ? logFrom : TAB_OF[currentTab] || currentTab] || "home";
  // aria-current only on the dock's own pages; Memories, Dreamland, More, Notifications and Profile keep Today lit as
  // their parent but are not "the current page" Today (audit D-11)
  const onTab = ["home", "helper", "routine", "growth", "health"].includes(currentTab);
  const tab = (id, icon, label) => `<button class="${active === id ? "active" : ""}"${active === id && onTab ? ' aria-current="page"' : ""} onclick="go('${id}')" aria-label="${label}">${icon}<small>${label}</small></button>`;
  // The Log pouch opens the Add menu on every screen with a dock. Boo's ear tips peek over it; they hide while a fever
  // warning is on screen (no mascot next to a clinical alert).
  const pouch = `<button class="fab tab-pouch" onclick="openQuickMenu()" aria-label="${HT("home_dock_add")}"><span class="pouch-back" aria-hidden="true"></span><span class="pouch-ears" aria-hidden="true"><img src="kangaboo/dock/dock-boo-288.webp?v=k3" alt="" width="288" height="353"></span><span class="pouch-body" aria-hidden="true">${KB_PLUS}</span></button>`;
  setTimeout(publishBabyState, 0);
  const dock = DOCK_ON.includes(currentTab);
  const anim = animateNext; animateNext = false;
  document.body.classList.toggle("in-sleep-world", currentTab === "sounds");
  document.body.classList.toggle("is-viewer", typeof isViewer === "function" && !!familyId && isViewer());   // viewers: no Add button
  document.body.classList.toggle("has-fab", dock); document.body.classList.toggle("has-save-bar", currentTab === "log"); document.body.classList.toggle("no-dock", !dock);
  // Kangabooh hybrid dock: five positions, Log in the centre. Memories, Dreamland (sleep sounds), Family and settings
  // are one tap away from Today's Spaces row and the "You" button on every main screen.
  return `${dock ? `<a href="#" class="skip-link" onclick="event.preventDefault(); document.querySelector('.tab-pouch')?.focus()">${HT("common_skip_add")}</a>` : ""}<div class="shell${anim ? " anim" : ""}${currentTab === "log" ? " log-shell" : ""}">${content}</div>
  ${dock ? `<nav class="tabbar kb-dock" aria-label="${HT("home_dock_main")}">${tab("home", navIco("today", SVG.home), HT("home_dock_today"))}${tab("routine", navIco("routine", SVG.routine), HT("home_dock_routine"))}${pouch}${tab("growth", navIco("growth", SVG.growth), HT("home_dock_growth"))}${tab("health", navIco("health", SVG.care), HT("home_dock_health"))}</nav>` : ""}`;
}
// `back`: a back arrow before the title (screens reached from a menu or the bell, and More).
// Main screens (no back arrow) get the "You" button top right: profile, family and settings (More) live there now.
const pageHead = (title, sub = "", back = "") => `<header class="page-head${back ? " with-back" : ""}">${back ? `<button class="back-btn" onclick="${back}" aria-label="${HT("back")}">${SVG.left}</button>` : ""}<div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${!back && baby ? `<button class="icon-btn head-you" onclick="go('more')" aria-label="${HT("home_profile_settings")}">${navIco("profile", SVG.user, "control", 26)}</button>` : ""}</header>`;
let prevTab = "home";
window.goBack = () => go(prevTab && prevTab !== currentTab && prevTab !== "log" ? prevTab : "home");
// D-003 (owner-approved, option B): the phone's Back gesture works inside the app. It closes an open sheet first,
// then a log form (back to where it was opened), then returns to the previous screen; on Today it leaves the app.
// One guard entry in the browser history catches Back; screens and data are untouched.
let backStack = [], backListening = false, backNav = false;
// The guard entry exists only while there is something to go back from, so on Today one Back leaves the app.
const needsGuard = () => currentTab !== "home" || !!document.getElementById("sheet");
function armBack() {
  if (!session) return;
  if (!backListening) { backListening = true; addEventListener("popstate", onBack); }
  if (needsGuard() && history.state?.kb !== "app") { try { history.pushState({ kb: "app" }, ""); } catch { } }
}
function onBack() {
  if (!session) return;
  if (document.getElementById("sheet")) closeSheet();
  else if (currentTab === "log") { backNav = true; go(logFrom || "home"); }
  else if (currentTab !== "home") { const to = backStack.pop() || "home"; backNav = true; go(to === currentTab ? "home" : to); }
  else { history.back(); return; }   // Today with nothing open: leave the app
  setTimeout(armBack, 0);
}
// Sections that open and close (More, Notifications, a form's extra fields). Each phone remembers which are open.
const FOLD_KEY = "bc.folds";
const foldState = () => { try { return JSON.parse(localStorage.getItem(FOLD_KEY) || "{}") || {}; } catch { return {}; } };
const foldOpen = id => { const s = foldState(); return !!(s[id] ?? s["*"] ?? false); };
window.rememberFold = (id, open) => { const s = foldState(); if (s[id] === open) return; s[id] = open; try { localStorage.setItem(FOLD_KEY, JSON.stringify(s)); } catch { } };
const fold = (id, title, body, { sub = "", icon = "", tone = "mint", cls = "" } = {}) => `<details class="fold${cls ? " " + cls : ""}" data-fold="${id}"${foldOpen(id) ? " open" : ""} ontoggle="rememberFold('${id}', this.open)">
  <summary>${icon ? `<span class="t-icon tone-${tone}">${icon}</span>` : ""}<span class="fold-title"><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ""}</span><span class="fold-chev" aria-hidden="true">${SVG.right}</span></summary>
  <div class="fold-body">${body}</div></details>`;
// Every new screen, sub-tab or form opens at the top. Smooth scrolling (styles.css) used to turn the jump
// into an animation that a screen swap cut short, leaving the new screen mid-page and looking blank.
const screenKey = () => [currentTab,
  currentTab === "routine" ? routineTab : "", currentTab === "growth" ? growthTab : "",
  currentTab === "health" ? careTab : "", currentTab === "log" ? logFormId : "",
  currentTab === "memories" ? memAlbum ?? "" : ""].join("|");
let lastScreenKey = "";
function toTop() {
  const html = document.documentElement, prev = html.style.scrollBehavior;
  html.style.scrollBehavior = "auto"; window.scrollTo(0, 0); html.scrollTop = 0; document.body.scrollTop = 0;
  html.style.scrollBehavior = prev;
}
// Catches every path that paints a screen (tabs, sub-tabs, forms, saves), not only go().
// Each screen's last painted copy, shown at once when you come back to it while fresh data loads
// (Growth, Health etc. used to show grey placeholders for 3–5 s every time).
const screenCache = new Map();
const cacheKey = () => `${baby?.id}|${screenKey()}`;
new MutationObserver(() => {
  const k = screenKey(); if (k !== lastScreenKey) { lastScreenKey = k; toTop(); }
  if (baby && currentTab !== "log" && !app.querySelector(".sk-page, .needs-net")) {
    screenCache.delete(cacheKey()); screenCache.set(cacheKey(), app.innerHTML);
    if (screenCache.size > 16) screenCache.delete(screenCache.keys().next().value);
  }
}).observe(app, { childList: true });
window.go = (tab, { anim = true } = {}) => {
  swapTap = null;   // NCA-01: a new screen is never "the control that replaced the one just tapped"
  // Older screen names map onto the new tabs.
  if (tab === "tasks") { routineTab = "tasks"; tab = "routine"; }
  if (tab === "stats") { growthTab = "growth"; tab = "growth"; }
  if (tab === "milestones" || tab === "ideas") { growthTab = tab; tab = "growth"; }
  if (tab === "doctor") tab = "health";
  const same = currentTab === tab; if (!same && currentTab !== "log") prevTab = currentTab;
  if (tab === "home") backStack = []; else if (!same && !backNav && currentTab !== "log") { backStack.push(currentTab); backStack = backStack.slice(-20); }
  backNav = false;
  currentTab = tab; closeSheet(); toTop();
  animateNext = !same && anim; haptic(5);
  // The loading placeholder keeps the tab bar (it used to vanish for the 3–5 s a screen took to load).
  if (!same && !(tab === "home" && homeCache?.key === homeKey())) {
    const cached = !isOffline() && screenCache.get(cacheKey());
    if (cached) { app.innerHTML = cached; paintedKid = baby?.id || null; app.querySelector(".shell")?.classList.remove("anim"); animateNext = false; setTimeout(paintPhotos, 0); }
    else { const keep = animateNext; app.innerHTML = shell(skeleton()); animateNext = keep; }
  }
  renderApp();
};
// Labels through the translation layer (English stays the same); kinds use k_<kind>, quick actions qa_* or k_*.
const kindLabel = k => KINDS[k] ? HT("k_" + k) : kindOf(k).label;
const qaLabel = q => ({ Feed: HT("qa_feed"), Activity: HT("qa_activity"), Task: HT("qa_task"), Diaper: HT("k_diaper"), Sleep: HT("k_sleep"), Medicine: HT("k_medicine") })[q.label] || q.label;
const QUICK_ACTIONS = [
  { icon: "🍼", label: "Feed", tone: "pink", run: "quickLog('feeding')" },
  { icon: "🧷", label: "Diaper", tone: "blue", run: "quickLog('diaper')" },
  { icon: "🌙", label: "Sleep", tone: "lilac", run: "quickLog('sleep')" },
  { icon: "🧸", label: "Activity", tone: "mint", run: "quickLog('activity')" },
  { icon: "💊", label: "Medicine", tone: "peach", run: "quickLog('medicine')" },
  { icon: "✓", label: "Task", tone: "butter", run: "closeSheet();openTask()" }
];
// Small icon tiles, four to a row, with a short name under each (phones have no hover, so the name stays visible).
window.openQuickMenu = () => { if (viewOnly()) return; if (expectingKid(baby)) { openExpectQuick(); return; } const QL = gjLayout(); openSheet(`<div class="pouch-rim" aria-hidden="true"><div class="pr-mouth"></div><div class="pr-boo"></div>
    <svg class="pr-lip" viewBox="0 0 220 40" preserveAspectRatio="none"><defs><linearGradient id="kbLip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FDF3E6"/><stop offset="1" stop-color="#F8ECDA"/></linearGradient></defs>
      <path class="lip-fill" d="M0 26 C40 26 62 6 110 6 C158 6 180 26 220 26 Z"/><path class="lip-stitch" d="M46 22 C66 17 80 11 110 11 C140 11 154 17 174 22"/></svg></div>
  <div class="sheet-head"><div><h2>${HT("qm_title")}</h2><p class="sheet-sub">${esc(HT("qm_sub", { name: baby?.name || "baby" }))}</p></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
  <div class="add-grid"><div class="kind-grid">${QUICK_ACTIONS.filter(q => !QL || QL.sheetTop.includes(q.label.toLowerCase())).map(q => { const o = KB_QA_OBJ[q.label]; return `<button class="kind-tile tone-${q.tone}${o ? " has-obj" : ""}" onclick="${q.run}" title="${esc(qaLabel(q))}"><span class="kt-art">${o ? kbObj(o, "", 64) : q.icon}</span><span class="kt-label">${esc(qaLabel(q))}</span></button>`; }).join("")}</div>
  <p class="qm-label">${HT("more_to_log")}</p>
  <div class="kind-grid more-kinds">${(QL ? QL.sheetMore : ["food", "potty", "bath", "growth", "health", "vaccine", "note"]).map(k => `<button class="kind-tile tone-${kindOf(k).tone}${KB_OBJ_OF[k] ? " has-obj" : ""}" onclick="quickLog('${k}')" title="${esc(kindLabel(k))}"><span class="kt-art">${KB_OBJ_OF[k] ? kbObj(KB_OBJ_OF[k], "", 44) : kindOf(k).icon}</span><span class="kt-label">${esc(kindLabel(k))}</span></button>`).join("")}</div>
  ${QL && QL.restorable.length ? `<div class="qm-out"><p class="qm-label">${HT("gj_qm_out")}</p><div class="qm-out-row">${QL.restorable.map(f => `<button class="chip qm-back" onclick="${canManage() ? `closeSheet();careFitShow('${f}','primary')` : `closeSheet();quickLog('${({ breast: "feeding", bottle: "feeding", cup: "feeding" })[f] || f}'${({ breast: ",'Breastfeeding'", bottle: ",'Bottle'", cup: ",'Cup'" })[f] || ""})`}" aria-label="${esc(HT(canManage() ? "gj_bring_back_f" : "gj_log_f", { f: HT("gj_f_" + f) }))}">↺ ${esc(HT("gj_f_" + f))}</button>`).join("")}</div></div>` : ""}</div>
  <button class="voice-entry" onclick="openVoice()">${kbObj("mic", "ve-obj", 40)}<span class="t-body"><strong>${HT("speak_log")}</strong><small>${HT("speak_sub")}</small></span></button>`, "Add"); kbPouchOpened(); };
const KB_LANE_OBJ = { Breast: "breastfeed", Bottle: "bottle", Diaper: "diaper", Sleep: "moon", Activity: "rings", Medicine: "dropper", Food: "food", Potty: "potty" };
const KB_QA_OBJ = { Feed: "bottle", Diaper: "diaper", Sleep: "moon", Activity: "rings", Medicine: "dropper", Task: "clipboard" };
// The tapped object keeps playing as the pouch closes (it "goes into" the form, whose header shows the same object).
document.addEventListener("click", e => { const t = e.target.closest?.("#sheet .kind-tile"); if (t) t.classList.add("picked"); }, true);
/* ---------- Boo's baby-synced state (read-only) ----------
   Derived only from what Kangabooh has RECORDED for the child on screen (owner correction, 30 Nov 2026: a loaded
   screen is not evidence of anything):
     sleeping  a sleep timer running for this child, started in the last 16 h (older = probably forgotten → unknown)
     feeding   a feed timer running for this child, started in the last 16 h
     awake     a wake-up recorded in the last 3 h, or a feed recorded in the last 90 min
     unknown   anything else: no records, stale records, data still loading → neutral, quiet behaviour
   It never creates, changes or ends a record. Published as body[data-baby-state] and a "kb:baby" event. */
const KB_STATE_RULES = { staleTimerH: 16, wakeMin: 180 };   // a recent feed alone never means "awake" (mandate V3 §7.3)
let kbBaby = null;   // the first state, even "unknown", is always published
const childActs = () => { const seen = new Set(), out = [];
  for (const a of [...(homeCache?.res?.[2]?.data || []), ...Object.values(actsById), ...pendingRows()]) if (a && a.baby_id === baby?.id && !seen.has(a.id)) { seen.add(a.id); out.push(actsById[a.id] || a); }
  return out; };
function kbBabyState(at = Date.now()) {
  if (!baby) return "unknown";
  const R = KB_STATE_RULES, age = t => at - new Date(t).getTime(), fresh = a => age(a.occurred_at) < R.staleTimerH * 3600000;
  const s = runningTimer("sleep"); if (s) return fresh(s) ? "sleeping" : "unknown";
  const f = runningTimer("feeding"); if (f) return fresh(f) ? "feeding" : "unknown";
  const acts = childActs().filter(a => !a.in_progress && !stoppedLocally(a.id) || stoppedLocally(a.id));
  const woke = acts.filter(a => a.kind === "sleep" && sleepHasEnd(a)).map(a => sleepEnd(a)).filter(t => age(t) >= -300000 && age(t) < R.wakeMin * 60000);
  // Only a recorded wake-up (the end of a recorded sleep) shows "awake". A recent feed is not proof of wakefulness
  // (babies feed half asleep, dream feeds, a feed logged later): with no running timer and no recent wake-up, neutral.
  return woke.length ? "awake" : "unknown";
}
/* ---------- The Living Embrace in the Right Now card (D-030: C, B fallback, still for reduced motion) ----------
   Shown only when the approved artwork set is present (LivingEmbrace.available): an artwork panel on the card's right,
   the same size as Boo's figure, so the card never grows. One host element is kept across Home redraws and moved into
   each new card, so the canvas never restarts. The artwork shows Boo awake (open eyes): while a sleep is recorded and
   the set has no closed-eye art (embraceSleep false), the card shows Boo's complete sleepy figure instead. */
var embraceOK = false, embraceSleep = false, embraceHost = null, embraceCtl = null;   // var: applyTheme may run before this line
// a running feed is not proof of wakefulness (audit D-07): neutral; only a recorded wake-up is "awake", a running sleep "asleep"
const embraceState = () => ({ sleeping: "sleeping", awake: "awake" })[kbBabyState()] || "unknown";
const embraceTheme = () => document.body.classList.contains("in-sleep-world") || (typeof nightCare === "function" && nightCare()) ? "night" : document.body.dataset.mode === "dark" ? "dark" : "day";
// the embrace may show now: art approved, and the picture can match the record (a running sleep needs closed eyes)
const embraceFits = asleep => embraceOK && (embraceSleep || !(asleep || embraceState() === "sleeping"));
function placeEmbrace() {
  const slot = app.querySelector(".now-embrace"); if (!slot || !embraceOK || !window.LivingEmbrace) return;
  if (!embraceHost) { embraceHost = document.createElement("div"); embraceHost.className = "rn-embrace-host"; embraceCtl = LivingEmbrace.attach(embraceHost, { state: embraceState(), theme: embraceTheme() }); }
  slot.appendChild(embraceHost); embraceCtl?.update({ state: embraceState(), theme: embraceTheme() });
}
// redraw only a Home that is on screen with Boo's figure (never over set-up, consent or profile screens)
window.LivingEmbrace?.available().then(r => { embraceOK = !!r.ok; embraceSleep = !!r.sleep; if (embraceOK && currentTab === "home" && baby && app.querySelector(".now-card .now-figure") && embraceFits(!!runningTimer("sleep"))) renderHome(); });
document.addEventListener("kb:baby", () => {
  embraceCtl?.update({ state: embraceState() });
  // the recorded state changed under a drawn card: swap embrace ↔ sleepy figure so the picture matches the record
  const card = currentTab === "home" && app.querySelector(".now-card:not(.no-boo)");
  if (card && !!card.querySelector(".now-embrace") !== embraceFits(!!runningTimer("sleep"))) renderHome();
});
function publishBabyState() {
  const s = kbBabyState(); if (s === kbBaby) return;
  kbBaby = s; document.body.dataset.babyState = s;
  document.dispatchEvent(new CustomEvent("kb:baby", { detail: { state: s } }));
}
/* ---------- the pouch: a soft object that Boo lives in ----------
   Touch: the pouch squashes and the ears dip. Open: the sheet grows out of the pouch, its top edge is the pouch's
   velvet rim, and Boo rises from behind the rim in stages (ears → eyes → peek → settle). Close: the sheet sinks back
   into the pouch and the ear tips return to the dock. Every action in the sheet works from the first frame. */
const kbStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let kbSheetRig = null;
const kbRigTheme = () => document.body.classList.contains("night-care") ? "night" : document.body.dataset.mode === "dark" ? "dark" : "day";
function kbRigGone() { const r = kbSheetRig; kbSheetRig = null; if (!r) return; try { r.leave(); } catch { } setTimeout(() => r.destroy(), 700); }
document.addEventListener("kb:baby", e => kbSheetRig?.setBaby(e.detail.state));
// The sheet's top edge IS the pouch's rim: between the velvet lip's ends it follows the rig's rim curve (same function
// the rig clips Boo with), so Boo rises out of the pouch's mouth and his paws rest on the real velvet. Pure layout.
function kbShapeSheet(sheet, host, rig) {
  const g = rig.geometry(), [cx0, cy0] = g.crop, k = g.k, w = sheet.offsetWidth, size = rig.el.offsetWidth; if (!w || !size) return;
  const sx = x => (w - size) / 2 + (x - cx0) * k, [xl, xr] = g.lip, yTop = Math.min(g.rimY(xl), g.rimY(xr));
  host.style.top = (-(yTop - cy0) * k).toFixed(2) + "px";
  let a = xl - 40, b = xr + 40; while (a < 512 && g.rimY(a) < yTop) a++; while (b > 512 && g.rimY(b) < yTop) b--;
  let pts = [[28, 0], [sx(a) - 26, 0]]; for (let x = a; x <= b; x += 3) pts.push([sx(x), Math.max(0, (g.rimY(x) - yTop) * k)]); pts.push([sx(b) + 26, 0], [w - 28, 0]);
  for (let n = 0; n < 5; n++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; q.push([x0 * .75 + x1 * .25, y0 * .75 + y1 * .25], [x0 * .25 + x1 * .75, y0 * .25 + y1 * .75]); } q.push(pts[pts.length - 1]); pts = q; }   // Chaikin: soft joins
  let bg = sheet.querySelector(":scope > .kb-sheet-bg");
  if (!bg) { bg = document.createElement("div"); bg.className = "kb-sheet-bg"; bg.setAttribute("aria-hidden", "true"); bg.innerHTML = "<i></i>"; sheet.prepend(bg); }
  sheet.classList.add("has-rig");
  bg.firstChild.style.clipPath = `path("M0 28 Q0 0 28 0 ${pts.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")} Q${w} 0 ${w} 28 L${w} 6000 L0 6000 Z")`;
}
addEventListener("resize", () => { const sh = document.querySelector("#sheet .sheet.has-rig"), host = sh?.querySelector(".pr-boo.is-rig"); if (sh && host && kbSheetRig) kbShapeSheet(sh, host, kbSheetRig); });
/* ---------- Welcome story (once, for a family that just created its baby) ----------
   A 6 s film (Boo's mother changes his diaper, nuzzles him and tucks him into her pouch), then the pouch flies into the
   dock's centre pouch and Today is there. The app is fully loaded behind it; Skip is always there; reduced motion or
   data saving skips it entirely. Shown once per person (localStorage). Nothing is created or changed. */
const kbWelcomeKey = () => "kb.welcome." + (session?.user?.id || "");
let kbWelcomePending = false;
window.kbPlayWelcome = () => {
  if (document.getElementById("kb-welcome")) return;
  try { localStorage.setItem(kbWelcomeKey(), "1"); } catch { }
  if (kbStill() || navigator.connection?.saveData || !document.querySelector(".tab-pouch")) return;
  document.body.classList.add("kb-welcoming");
  const ov = document.createElement("div"); ov.id = "kb-welcome"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", HT("kw_label"));   // the mascot is named Boo wherever copy mentions it (B-33)
  ov.innerHTML = `<div class="kw-stage"><video class="kw-film" muted playsinline preload="auto" poster="kangaboo/welcome/welcome-poster.jpg?v=k1" aria-hidden="true">
      <source src="kangaboo/welcome/welcome-story.mp4?v=k1" type="video/mp4"></video></div>
    <p class="kw-line">${HT("kw_line")}</p>
    <button class="kw-skip" type="button">${HT("kw_skip")}</button>`;
  document.body.append(ov);
  const v = ov.querySelector("video"), skip = ov.querySelector(".kw-skip");
  let done = false;
  const cleanup = () => { ov.remove(); document.body.classList.remove("kb-welcoming"); document.removeEventListener("keydown", onKey); };
  const finish = (fly) => {
    if (done) return; done = true; clearTimeout(guard);
    const target = document.querySelector(".tab-pouch .pouch-back");
    if (!fly || !target || !v.getBoundingClientRect().width) { ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" }).finished.then(cleanup, cleanup); return; }
    // the pouch in the film's last frame: rim centre at (54.3 %, 63.9 %) of the film, pouch 46.3 % of its width
    const r = v.getBoundingClientRect(), W = .463 * r.width, H = W / .8147, rimX = r.left + .543 * r.width, rimY = r.top + .639 * r.height;
    const t = target.getBoundingClientRect();
    const fly1 = document.createElement("div"); fly1.className = "kw-pouch";
    fly1.innerHTML = `<img src="kangaboo/dock/dock-back-288.webp?v=k3" alt=""><span class="kw-boo"><img src="kangaboo/dock/dock-boo-288.webp?v=k3" alt=""></span><img src="kangaboo/dock/dock-front-288.webp?v=k3" alt="">${KB_PLUS}`;
    Object.assign(fly1.style, { left: rimX - W / 2 + "px", top: rimY - .519 * H + "px", width: W + "px", height: H + "px" });
    document.body.append(fly1);
    const dx = t.left - (rimX - W / 2), dy = t.top - (rimY - .519 * H), sc = t.width / W;
    fly1.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1 }], { duration: 900, fill: "forwards" });
    fly1.animate([{ transform: "none" }, { transform: "none", offset: .2 }, { transform: `translate(${dx}px, ${dy}px) scale(${sc})` }], { duration: 900, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "forwards" });
    ov.querySelector(".kw-stage").animate([{ opacity: 1 }, { opacity: 1, offset: .08 }, { opacity: 0, offset: .24 }, { opacity: 0 }], { duration: 900, fill: "forwards" });   // the film hands over quickly: no double pouch
    ov.animate([{ opacity: 1 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 900, easing: "ease-in", fill: "forwards" });
    setTimeout(() => { fly1.remove(); cleanup(); haptic(8); }, 920);
  };
  const onKey = e => { if (e.key === "Escape") finish(false); };
  document.addEventListener("keydown", onKey);
  skip.onclick = () => finish(false);
  v.addEventListener("ended", () => finish(true));
  v.addEventListener("error", () => finish(false), true);
  const guard = setTimeout(() => finish(false), 15000);                     // never stuck, whatever the network does
  v.play().catch(() => finish(false));
  setTimeout(() => skip.focus({ preventScroll: true }), 50);
};
function kbPouchOpened() {
  const wrap = document.getElementById("sheet"), sheet = wrap?.querySelector(".sheet"); if (!sheet) return;
  wrap.classList.add("kb-pouch-sheet");
  const host = sheet.querySelector(".pr-boo");
  // D-001 (owner-approved, B+C): the living Boo rig sits in the pouch's rim, made only from the original render
  // (head, ears and paws as layers). It follows the baby's recorded state and sleeps, unresponsive, while she sleeps.
  // Behaviour level C until D-007 is decided; the Quick Log layout is unchanged until D-006.
  if (host && window.BooRig) {
    kbRigGone();
    let opens = 0; try { opens = Number(localStorage.getItem("kb.pouchOpens") || 0) + 1; localStorage.setItem("kb.pouchOpens", String(opens)); } catch { }
    host.classList.add("is-rig");
    kbSheetRig = BooRig.mount(host, { kind: "sheet", size: innerWidth < 360 ? 132 : 150, level: "C", theme: kbRigTheme(), haptics: true });
    kbSheetRig.setBaby(kbBabyState()); kbSheetRig.setFamiliar(Math.min(1, (opens - 1) / 20)); kbSheetRig.enter();
    kbShapeSheet(sheet, host, kbSheetRig);
  } else if (host && window.BooLive) {
    const st = BooLive.peekStage(host, { art: "front", height: 150, windowHeight: 120, rim: 0, breathe: false, tilt: false, label: "" });
    st.el.setAttribute("aria-hidden", "true"); st.live.el.removeAttribute("role"); st.live.el.removeAttribute("aria-label");
    if (kbStill()) st.jump("full");
    else { st.jump("hidden"); setTimeout(() => st.set("ears", { stiffness: 320, damping: 26 }), 90); setTimeout(() => st.set("eyes", { stiffness: 260, damping: 22 }), 230); setTimeout(() => { st.set("full", { stiffness: 220, damping: 14 }); st.live.blink?.(); }, 380); }
  }
  if (kbStill()) return;
  sheet.style.transformOrigin = "50% 100%";
  sheet.animate([{ transform: "translateY(18px) scale(.34, .2)", borderRadius: "48px 48px 40px 40px", opacity: .6 }, { transform: "none", borderRadius: "30px 30px 0 0", opacity: 1 }], { duration: 520, easing: "linear(0, .02, .08 3%, .45 10%, .82 18%, .98 24%, 1.04 29%, 1.05 34%, 1.02 44%, .995 58%, 1)" });
}
// Closing the pouch: the sheet leaves the page at once (so nothing waits), and a copy of it sinks back into the pouch.
{
  const closeNow = window.closeSheet;
  window.closeSheet = () => {
    if (kbSheetRig && document.getElementById("sheet")) kbRigGone();
    const wrap = document.getElementById("sheet");
    if (!wrap || !wrap.classList.contains("kb-pouch-sheet") || kbStill()) return closeNow();
    wrap.removeAttribute("id"); wrap.setAttribute("inert", ""); wrap.setAttribute("aria-hidden", "true"); wrap.classList.add("kb-closing");
    document.getElementById("app")?.removeAttribute("inert");   // the page is usable again at once
    if (sheetOpener && document.contains(sheetOpener)) { try { sheetOpener.focus({ preventScroll: true }); } catch { } } sheetOpener = null;
    if (pendingRefresh) refreshSoon();
    const sheet = wrap.querySelector(".sheet");
    const done = () => wrap.remove();
    if (!sheet?.animate) return done();
    sheet.style.transformOrigin = "50% 100%";
    wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease-out", fill: "forwards" });
    sheet.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(24px) scale(.3, .16)", opacity: 0 }], { duration: 300, easing: "cubic-bezier(.4, 0, .9, .4)", fill: "forwards" }).finished.then(done, done);
    setTimeout(done, 600);
  };
}
// Touch feedback on the pouch (delegated: the dock is redrawn with every screen).
document.addEventListener("pointerdown", e => { const p = e.target.closest?.(".tab-pouch"); if (p) p.classList.add("is-press"); }, { passive: true });
["pointerup", "pointercancel", "pointerleave"].forEach(t => document.addEventListener(t, () => document.querySelectorAll(".tab-pouch.is-press").forEach(p => p.classList.remove("is-press")), { passive: true }));
window.closeQuickMenu = closeSheet;
async function renderApp() {
  if (!baby) return;
  window.I18N?.pageLang?.(true);   // every screen is translated now; English-only islands carry lang="en"
  savePhoneCopy(); paintNetBar();
  if (isOffline() && !OFFLINE_SCREENS.includes(currentTab) && !(currentTab === "routine" && routineTab === "log")) {
    const names = { routine: "Routine", growth: "Growth", memories: "Memories", health: "Health", notifications: "Notifications", report: "The report", summary: "The summary", assistant: "Ask AI", profile: "Baby profile" };
    return renderNeedsNet(names[currentTab] || "This screen");
  }
  switch (currentTab) {
    case "helper": if (!isOffline()) helperData = null; return renderHelper();   // fresh records when online; offline keeps what's on screen
    case "home": return renderHome();
    case "routine": return renderRoutine();
    case "memories": return renderMemories();
    case "sounds": return renderSounds();
    case "growth": return growthTab === "milestones" ? renderMilestones() : growthTab === "ideas" ? renderIdeas() : renderStats();
    case "health": return renderDoctor();
    case "log": return renderLog();
    case "notifications": return renderNotifications();
    case "report": return renderReport();
    case "passport": return renderPassport();
    case "summary": return renderSummary();
    case "assistant": return renderAssistant();
    case "profile": return renderProfileEdit();
    default: return renderMore();
  }
}
const growthHead = () => pageHead(HT("growth_title"), kidSub()) + segmentsHTML([["growth", "📏 " + HT("growth_seg_growth")], ["milestones", "🌟 " + HT("growth_seg_milestones")], ["ideas", "🧩 " + HT("growth_seg_ideas")]], growthTab, "setGrowthTab");
window.setGrowthTab = t => { growthTab = t; renderApp(); };

/* ---------- Home ---------- */
const expDueText = () => expHead(baby);   // chapter 0: the due date, never "0 days old"
const ageText = () => expectingKid(baby) ? expDueText() : ageAt(new Date());
// Ages in Hindi use the neutral "उम्र: 4 महीने" form (no gender agreement needed); same steps as the English ageAt.
const ageWordsHi = (days, months = Math.floor(days / 30.44)) => days === 0 ? HT("home_age_born") : days < 14 ? HT(days === 1 ? "home_age_day" : "home_age_days", { n: days }) : months < 3 ? HT("home_age_weeks", { n: Math.floor(days / 7) }) : months < 24 ? HT("home_age_months", { n: months }) : HT("home_age_years", { n: Math.floor(months / 12) });
// Months and years by the calendar (GJ.age): a child is 12 months on the first birthday and 2 years on the second (counting
// 30.44-day months used to say "11 months" and "1 years" on those days); `days` is the fallback if the engine is missing.
const calMonths = (dob, at, days) => window.GJ && dob ? GJ.age(dob, at).months : Math.floor(days / 30.44);
const ageTextL = () => expectingKid(baby) ? expDueText() : ageAt(new Date());
function dayLabel(d) {
  const diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  if (diff === 0) return HT("sh_today");
  if (diff === 1) return HT("sh_yesterday");
  return `${d.toLocaleDateString(DL(), { weekday: "short" })} ${fmtDay(d)}`;
}
const isVaccineDraft = t => String(t.description || "").includes("[VACCINE_REVIEW]");

// Home shows instantly from what's already on the phone, then quietly refreshes.
let homeCache = null;
const homeKey = () => `${baby?.id}:${localDate(new Date())}`;
// Entries still waiting in the outbox, shaped like rows from the database.
// A timer still waiting in the outbox stays "running" (it used to be shown as finished, so Home dropped it and the
// Start button came back, letting a second timer start).
const pendingRows = () => outboxRead().filter(r => (!r.op || (r.show && MED_OPS.includes(r.op))) && r.baby_id === baby?.id).map(r => actsById[r.id] || (r.op ? medPendingRow(r) : { ...r, created_by: session.user.id, created_at: r.occurred_at, in_progress: !!r.in_progress, ended_at: r.ended_at || null, data: deriveData(r.kind, r.title, r.details) }));
const medPendingRow = r => { const details = ["Medicine status: " + (r.op === "dose" ? r.status : r.status || "Given"), r.note || ""].filter(Boolean).join(" · ");
  return { id: r.id, family_id: familyId, baby_id: r.baby_id, kind: "medicine", title: r.title, details, occurred_at: r.occurred_at, created_by: session.user.id, created_at: r.occurred_at, in_progress: false, ended_at: null, data: deriveData("medicine", r.title, details) }; };
function mergePending(rows, keep = () => true) {
  const gone = new Set(outboxRead().filter(r => r.op === "delete").map(r => r.id));
  if (gone.size && rows) rows = rows.filter(a => !gone.has(a.id));
  const changes = outboxRead().filter(r => r.op === "update");
  if (changes.length && rows) rows = rows.map(a => changes.filter(c => c.id === a.id).reduce((x, c) => ({ ...x, ...c.patch, data: deriveData(x.kind, c.patch.title ?? x.title, c.patch.details ?? x.details) }), a)).filter(a => keep(a));
  const have = new Set((rows || []).map(a => a.id)), extra = pendingRows().filter(a => !have.has(a.id) && keep(a));
  return extra.length ? [...extra, ...(rows || [])].sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at)) : rows;
}
async function renderHome() {
  if (!baby) return;
  if (homeCache?.key === homeKey()) paintHome(homeCache);
  const [fresh] = await Promise.all([fetchHome(), manyKids() ? loadFamilyGlance() : null]), today0 = startOfDay(new Date());
  if (!baby || !fresh || fresh.key !== homeKey()) return; // logged out or switched while loading
  if (fresh.res.some(r => r?.error && isNetworkError(r.error))) {  // offline: keep showing the phone's copy
    setNetDown(true);
    if (homeCache?.key === homeKey()) { homeCache.res[0].data = mergePending(homeCache.res[0].data, a => new Date(a.occurred_at) >= today0); homeCache.res[1].data = mergePending(homeCache.res[1].data, a => ["feeding", "diaper", "sleep"].includes(a.kind)); if (homeCache.res[2] && !homeCache.res[2].error) homeCache.res[2].data = mergePending(homeCache.res[2].data, a => !!a.in_progress); if (currentTab === "home") paintHome(homeCache); }
    else if (currentTab === "home") renderNeedsNet(HT("home_nn_numbers"));
    return;
  }
  fresh.res[0].data = mergePending(fresh.res[0].data, a => new Date(a.occurred_at) >= today0);
  fresh.res[1].data = mergePending(fresh.res[1].data, a => ["feeding", "diaper", "sleep"].includes(a.kind));
  // Running timers: a just-started timer may not have reached the database yet; a just-stopped one may still say
  // "running" there. The outbox knows both, so the Sleep/Breastfeeding cards never flip back by mistake.
  if (fresh.res[2] && !fresh.res[2].error) fresh.res[2].data = mergePending(fresh.res[2].data, a => !!a.in_progress);
  fresh.res[0].data = keepJustSaved(fresh.res[0].data, a => new Date(a.occurred_at) >= today0);
  fresh.res[1].data = keepJustSaved(fresh.res[1].data, a => ["feeding", "diaper", "sleep"].includes(a.kind));
  if (fresh.res[2] && !fresh.res[2].error) fresh.res[2].data = (keepJustSaved(fresh.res[2].data, a => !!a.in_progress) || []).filter(a => !stoppedLocally(a.id));
  if (!medCopied.has(baby.id)) { medCopied.add(baby.id); medPlansFor(baby.id); }   // MED-03: the course list kept for offline
  const sig = JSON.stringify(fresh.res.map(r => r?.data)) + fresh.handover + JSON.stringify(familyGlance);
  const changed = !homeCache || homeCache.sig !== sig || homeCache.key !== fresh.key;
  homeCache = { ...fresh, sig };
  if (changed) saveHomeCopy();
  if (currentTab === "home" && changed) paintHome(homeCache);
}
// Puts a just-saved entry into Home's data so it shows before the refresh comes back.
function homeAddLocal(row) {
  if (!row || homeCache?.key !== homeKey() || (row.baby_id && row.baby_id !== baby?.id)) return;   // only the child on screen
  const [dayRes, recentRes] = homeCache.res, byTime = (a, b) => new Date(b.occurred_at) - new Date(a.occurred_at);
  if (localDate(new Date(row.occurred_at)) === localDate(new Date())) dayRes.data = [row, ...(dayRes.data || []).filter(a => a.id !== row.id)].sort(byTime);
  if (["feeding", "diaper", "sleep"].includes(row.kind)) recentRes.data = [row, ...(recentRes.data || []).filter(a => a.id !== row.id)].sort(byTime);
  homeCache.sig = "";
}
// Applies an edit (row) or a delete (null) to Home's copy, so Home shows the change at once instead of a
// loading screen; the usual background refresh then confirms it with the database.
function homePatch(id, row) {
  if (!homeCache || homeCache.key !== homeKey()) { homeCache = null; return; }
  if (row && row.baby_id && row.baby_id !== baby?.id) row = null;   // another child's entry: never shown in this child's Today
  const [day, recent, running] = homeCache.res, byTime = (a, b) => new Date(b.occurred_at) - new Date(a.occurred_at);
  const put = (res, keep) => { if (!res) return; res.data = (res.data || []).filter(a => a.id !== id); if (row && keep) res.data = [row, ...res.data].sort(byTime); };
  put(day, row && localDate(new Date(row.occurred_at)) === localDate(new Date()));
  put(recent, row && ["feeding", "diaper", "sleep"].includes(row.kind));
  put(running, row && row.in_progress);
  homeCache.sig = ""; saveHomeCopy();
}
async function fetchHome() {
  if (!baby) return null;
  // Today's suggested tasks are made once a day; Home doesn't wait for it, and refreshes if new ones were added.
  ensureAgeTasks().then(added => { if (added && currentTab === "home") refreshSoon(); });
  const todayStart = startOfDay(new Date()), tomorrow = new Date(todayStart); tomorrow.setDate(tomorrow.getDate() + 1);
  const soon = new Date(todayStart); soon.setDate(soon.getDate() + 30);
  const [handover, ...res] = await Promise.all([handoverHTML(),
    supabaseClient.from("activities").select("*").eq("baby_id", baby.id).gte("occurred_at", todayStart.toISOString()).lt("occurred_at", tomorrow.toISOString()).order("occurred_at", { ascending: false }).limit(300),
    supabaseClient.from("activities").select("*").eq("baby_id", baby.id).in("kind", ["feeding", "diaper", "sleep", "health", "food", "potty"]).order("occurred_at", { ascending: false }).limit(120),
    supabaseClient.from("activities").select("*").eq("baby_id", baby.id).eq("in_progress", true).order("occurred_at", { ascending: false }),
    supabaseClient.from("tasks").select("*").eq("baby_id", baby.id).is("completed_at", null).order("due_at").limit(500),
    supabaseClient.from("tasks").select("id,title,description,completed_at,skipped_at").eq("baby_id", baby.id).gte("completed_at", todayStart.toISOString()),
    // Home's "next up" never shows a date from the earlier automatic list (D-023 A)
    supabaseClient.from("vaccinations").select("*").eq("baby_id", baby.id).eq("status", "scheduled").lte("due_on", localDate(soon)).order("due_on").then(r => r.error ? r : { ...r, data: (r.data || []).filter(v => !isAutoDose(v)) }),
    supabaseClient.from("appointments").select("*").eq("baby_id", baby.id).eq("status", "scheduled").gte("starts_at", new Date(Date.now() - 3600000).toISOString()).order("starts_at").limit(3),
    // Chapter 0: care or medicine records an older app version sent for a child whose arrival isn't confirmed (kept by
    // the server, hidden from Today's care): owners and parents see that they exist and can review them (read-only)
    expectingKid(baby) && canManage() ? supabaseClient.from("activities").select("id,baby_id,kind,title,details,occurred_at,created_by,created_at").eq("baby_id", baby.id).neq("kind", "note").order("occurred_at", { ascending: false }).limit(300) : null
  ]);
  return { key: homeKey(), res, handover };
}
function paintHome(H) {
  const todayStart = startOfDay(new Date()), tomorrow = new Date(todayStart); tomorrow.setDate(tomorrow.getDate() + 1);
  const soon = new Date(todayStart); soon.setDate(soon.getDate() + 30);
  const [dayRes, recentRes, runningRes, taskRes, doneRes, vaxRes, apptRes] = H.res;
  if (dayRes.error) { toast(dayRes.error.message); return; }
  timersSupported = !runningRes.error;
  const byNewest = (a, b) => (new Date(b.occurred_at) - new Date(a.occurred_at)) || (new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const today = (dayRes.data || []).slice().sort(byNewest), recent = (recentRes.data || []).slice().sort(byNewest), running = runningRes.data || [];
  const notVax = t => !String(t.description || "").includes("[VACCINE");
  const isSugg = t => t.source === "age_based";
  // Vaccines now live in `vaccinations`; old vaccine tasks are kept only as history.
  const tasks = (taskRes.data || []).filter(t => !String(t.description || "").includes("[VACCINE") && !(isSugg(t) && t.due_at && new Date(t.due_at) < todayStart));
  actsById = {}; [...today, ...recent, ...running].forEach(a => { actsById[a.id] = a; });

  const done = recent.filter(a => !a.in_progress);
  const last = k => done.find(a => a.kind === k);
  const runSleep = running.find(a => a.kind === "sleep"), runFeed = running.find(a => a.kind === "feeding");
  const todayDone = today.filter(a => !a.in_progress), count = k => k === "feeding" ? feedSessions(todayDone).length : todayDone.filter(a => a.kind === k).length;
  // a "Water / drink" entry is a food-kind record but not a meal: it never counts as a meal or as the last meal
  const isMeal = a => a.kind === "food" && !/water|drink/i.test(a.title || ""), meals = todayDone.filter(isMeal).length;

  const lf = last("feeding"), ld = last("diaper"), lm = done.find(isMeal), lp = last("potty");
  // Growing Journey: lanes, tiles and optional estimates for THIS child come from one place (GJ), from age, the family's
  // care profile and what was recorded. When meals lead (from the first birthday, food in use) Right Now and the first
  // tile follow them, not a feed clock; a running feed timer still shows as it is.
  const GC = gjCtx(), GL = GC ? GJ.layout(GC) : null;
  const toddlerDay = !!(GL && GL.toddlerDay && !runFeed);
  // Optional estimates: feed (the first-birthday rule, or the family's own choice) and diaper (retired only once the
  // family said diapers are night-only or no longer in regular use)
  const feedEstimate = GL ? GL.reminders.feed_estimate : true, diaperEstimate = GL ? GL.reminders.diaper_estimate : true;
  // the estimate counts from the last MILK feed: a cup, a drink or a meal never sets "Feed is due" (B-03; the server agrees)
  const lfMilk = feedSessions(done.filter(a => a.kind === "feeding" && a.title !== "Cup")).pop()?.start;   // NU-07: a side switch is the same feed
  const nextFeed = lfMilk && feedEstimate ? new Date(lfMilk.occurred_at).getTime() + ruleMinutes("feeding", lfMilk.occurred_at) * 60000 : null;
  const nextDiaper = ld && diaperEstimate ? new Date(ld.occurred_at).getTime() + ruleMinutes("diaper", ld.occurred_at) * 60000 : null;
  const lastBreast = done.find(a => a.kind === "feeding" && /breast/i.test(a.title || "")), lastSide = lastSideOf(lastBreast);
  const suggestSide = lastSide === "Left" ? "Right" : lastSide === "Right" ? "Left" : null;
  homeSuggest = { kid: baby.id, side: suggestSide };

  // The feed tile's object matches the record: the breast for a breastfeed, the bottle otherwise (audit D-20)
  const tileObj = (k, src) => k === "feeding" && src && /breast/i.test(src.title || "") ? "breast" : k;
  // Each box answers one question in plain words: when did it last happen, and what's next.
  const sinceTile = (k, a, sub, runningAct) => {
    // Feeds count from when they started (same as the feed reminder); sleep from when baby woke, never in the future.
    const K = kindOf(k), at = a ? (k === "sleep" ? new Date(Math.min(+new Date(sleepEnd(a)), Date.now())) : k === "feeding" ? a.occurred_at : (a.ended_at || a.occurred_at)) : null;
    // sleep: a recorded wake-up older than 12 hours says nothing about now ("no recent sleep record", never "Awake 2d")
    if (k === "sleep" && !runningAct && a && (Date.now() - new Date(at) > 12 * 3600000 || !sleepHasEnd(a))) a = null;
    const label = runningAct ? HT(k === "sleep" ? "today_sleeping" : "today_feeding", { g: kidG(baby) }) : { feeding: HT("today_fed"), diaper: HT("diaper"), sleep: HT("today_woke"), food: HT("today_meal"), potty: HT("gj_tile_potty") }[k];
    const main = runningAct ? `<strong class="live" data-since="${new Date(runningAct.occurred_at).getTime()}">${clock(Date.now() - new Date(runningAct.occurred_at))}</strong>`
      : a ? `<strong><span data-ago-short="${new Date(at).getTime()}">${agoShort(at)}</span> <em>${HT("ago_word")}</em></strong>` : `<strong class="muted">—</strong>`;
    // One number and one line: who/when details live in the log (tap the tile).
    const src = runningAct || a, who = src ? byWho(src) : "";
    const spoken = !(a || runningAct) ? HT("home_tile_none", { label }) : runningAct ? HT(who ? "home_tile_run_by" : "home_tile_run", { label, time: clockAtL(runningAct.occurred_at), who: whoL(who) })
      : HT(who ? "home_tile_at_by" : "home_tile_at", { label, time: clockAtL(at), who: whoL(who) });
    return `<button class="since tone-${K.tone}${runningAct ? " running" : ""}" onclick="${runningAct ? `openEntry('${runningAct.id}')` : `quickLog('${k}')`}" aria-label="${esc(spoken)}">
      <span class="since-top"><span class="since-icon${KB_OBJ_OF[k] ? " has-obj" : ""}">${KB_OBJ_OF[k] ? kbObj(KB_OBJ_OF[tileObj(k, runningAct || a)], "", 28) : K.icon}</span>${label}</span>
      ${main}${a || runningAct ? `<small class="since-next">${sub}</small>` : `<small class="since-when">${k === "sleep" && last("sleep") ? HT("rn_no_sleep") : HT("tap_to_add")}</small>`}</button>`;
  };
  const feedSub = runFeed ? HT("home_feeding_now", { g: kidG(baby) }) : nextFeed ? dueSpan(nextFeed, true, true) : HT("home_feeds_today", { n: count("feeding") });

  const hr = new Date().getHours(), me = parentName(session.user.id);
  const greetK = hr < 5 ? "home_greet_night" : hr < 12 ? "home_greet_morning" : hr < 17 ? "home_greet_afternoon" : "home_greet_evening";   // NCA-09: never "Good morning" before 5 am
  const greet = me && me !== "You" ? HT(greetK + "_name", { name: esc(me) }) : HT(greetK);
  const days = Math.floor((startOfDay(new Date()) - new Date(baby.date_of_birth + "T00:00:00")) / 86400000);
  const ageLine = expectingKid(baby) ? esc(expHead(baby)) : days < 0 ? HT("home_age_soon") : esc(ageTextL());
  let html = `<header class="home-head">
    <button class="baby-id" onclick="${manyKids() ? "openChildSwitcher()" : "go('profile')"}" aria-label="${manyKids() ? esc(HT("home_switch_child", { name: baby.name })) : HT("home_baby_profile")}">${avatarHTML()}
      <div class="id-text"><small class="greet">${greet}</small><span class="name-row"><h1${[...baby.name].length > 13 ? ' class="is-long"' : ""}>${esc(baby.name)}</h1>${manyKids() ? '<span class="switch-chev" aria-hidden="true">⇅</span>' : ""}</span><small class="age-line">${ageLine}</small></div></button>
    <div class="head-actions"><button class="icon-btn" onclick="toggleNight()" aria-label="${HT(document.body.dataset.mode === "dark" ? "home_day_mode" : "home_night_mode")}">${document.body.dataset.mode === "dark" ? navIco("daymode", SVG.sun, "control", 26) : navIco("nightcare", SVG.moon, "control", 26)}</button>
    <button class="icon-btn bell-btn" onclick="go('notifications')" aria-label="${unreadNoticeCount() ? HT("home_notes_unread", { n: unreadNoticeCount() }) : HT("home_notes")}">${navIco("bell", SVG.bell, "control", 26)}<span class="bell-badge-slot">${noticeBadge()}</span></button>
    <button class="icon-btn" onclick="go('more')" aria-label="${HT("home_profile_settings")}">${navIco("profile", SVG.user, "control", 26)}</button></div></header>
    ${familyStripHTML()}
    <nav class="kb-spaces" aria-label="${HT("home_spaces")}">
      <button class="kb-space sp-dream" data-go="sounds" onclick="go('sounds')"><span class="sp-art ni-vec" aria-hidden="true"></span><span class="sp-ico has-obj ni-3d-wrap" aria-hidden="true">${kbObj("dreamland", "", 34)}</span><span><strong>${HT("home_sp_dream")}</strong><small>${HT(gjMonths() >= 12 ? "gj_dream_sub_bedtime" : "home_sp_dream_sub")}</small></span></button>
      <button class="kb-space sp-mem" data-go="memories" onclick="go('memories')"><span class="sp-ico has-obj" aria-hidden="true">${kbObj("camera", "", 34)}</span><span><strong>${HT("home_sp_mem")}</strong><small>${HT("home_sp_mem_sub")}</small></span></button>
      <button class="kb-space sp-fam" data-go="more" onclick="openFamilySpace()"><span class="sp-ico ni-vec" aria-hidden="true">👨‍👩‍👧</span><span class="sp-ico has-obj ni-3d-wrap" aria-hidden="true">${kbObj("family", "", 34)}</span><span><strong>${HT("home_sp_fam")}</strong><small>${HT("home_sp_fam_sub")}</small></span></button>
    </nav>`;
  // Chapter 0: the calm "Waiting for you" card instead of care lanes (no Right now, Quick log, estimates or Next up)
  if (expectingKid(baby)) { paintWaiting(html.replace(/<nav class="kb-spaces"[\s\S]*?<\/nav>/, ""), H); return; }

  // The banner is for what genuinely can't wait: overdue medicine doses. Other overdue tasks stay in "Next up" (no second
  // alarm). Feed and diaper estimates are soft amber by day and plain text in Night Care (calm, never loud or repeated).
  const overdue = tasks.filter(t => !isSugg(t) && t.due_at && new Date(t.due_at) < Date.now() && isMedicine(t));
  // Fever: the latest temperature in the last 24 h, if it's a fever, stays at the top of Home for both parents
  // until a normal reading is logged. Its wording is clinical guidance: it stays in English (marked lang="en") until a
  // qualified review approves a translation (localization standard, rule 5).
  const lastTemp = [...today, ...recent].filter(a => isTempEntry(a) && !a.in_progress && Date.now() - new Date(a.occurred_at) < 86400000 && new Date(a.occurred_at) <= Date.now() + 300000).sort((a, b) => (new Date(b.occurred_at) - new Date(a.occurred_at)) || (new Date(b.created_at || 0) - new Date(a.created_at || 0)))[0];   // same minute: the later save wins
  const lastC = lastTemp ? tempC(lastTemp.details) : null, fev = lastTemp ? feverLevel(lastC, lastTemp.occurred_at) : null;
  if (fev) html += `<button class="alert alert-fever${fev.urgent ? " urgent" : ""}" onclick="careTab='overview';go('health')" role="alert"${isHi() ? ' lang=en' : ""}><span>🌡️</span><div><strong>${fev.urgent ? "Fever · contact your doctor now" : fev.amber ? "Fever · contact your doctor" : "Fever"} · ${lastC.toFixed(1)} °C at ${clockAt(lastTemp.occurred_at)}</strong><small>${esc(fev.msg)}</small><small class="msg-note">${esc(REVIEW_NOTE)}</small></div><em>Health</em></button>`;
  // MED-07: a dose whose time has passed with no record is "not recorded yet" (it may have been given and not recorded, on
  // another phone or offline): neutral, never an alarm, never "overdue"
  if (overdue.length) html += `<button class="alert alert-calm med-not-recorded" onclick="go('tasks')"><span aria-hidden="true">💊</span><div><strong>${HT(overdue.length > 1 ? "home_dose_not_recorded_n" : "home_dose_not_recorded_1", { n: overdue.length })}</strong><small>${esc(overdue[0].title)} · ${HT("home_dose_sched_at", { time: clockAtL(overdue[0].due_at) })}</small></div><em>${HT("home_view")}</em></button>`;

  // the digest is cached as HTML; with 3+ children it opens per child by day and starts folded in Night Care
  html += (H.handover || "").split(DG_OPEN).join(nightCare() && familyKids.length >= 3 ? "" : " open");

  // Right now: one sentence answers "how is the baby right now?", then the three status tiles.
  // Boo sits in the card (dozing while the baby sleeps) but never on the same screen as a fever warning.
  const lsl = last("sleep"), awakeAt0 = lsl && sleepHasEnd(lsl) ? Math.min(+new Date(sleepEnd(lsl)), Date.now()) : null;
  // a recorded wake-up only counts for 12 hours: after that the records don't say whether the baby is awake
  const awakeAt = awakeAt0 && Date.now() - awakeAt0 < 12 * 3600000 ? awakeAt0 : null, gK = kidG(baby);
  const sideOf = a => lastSideOf(a);
  const sideWord = sd => HT(/^r/i.test(sd || "") ? "side_right" : "side_left");
  // A small label says what the record is; the big line is only the number (calm, scannable at 3 AM).
  const agoSpan = t => HT("ago", { t: `<span data-ago-short="${new Date(t).getTime()}">${agoShort(t)}</span>` });
  // Right Now leads with the most recent record: a feed logged after the wake-up becomes the headline.
  const feedNewer = !!(lf && awakeAt && new Date(lf.occurred_at) > new Date(awakeAt));
  // Toddlers: Right Now leads with the newest of wake-up, meal, potty and diaper.
  const tNewest = toddlerDay ? [[awakeAt, "today_lbl_woke"], [lm?.occurred_at, "today_lbl_meal"], [lf?.occurred_at, "today_lbl_fed"], [lp?.occurred_at, "today_lbl_potty"], [ld?.occurred_at, "today_lbl_diaper"]]
    .filter(x => x[0]).sort((a, b) => new Date(b[0]) - new Date(a[0]))[0] : null;
  const [nowLabel, nowMain] = runSleep ? [HT("rn_asleep", { g: gK }) + " · " + HT("today_timer"), `<span class="now-clock" data-since="${new Date(runSleep.occurred_at).getTime()}">${clock(Date.now() - new Date(runSleep.occurred_at))}</span>`]
    : runFeed ? [`${HT("rn_feeding", { g: gK })}${sideOf(runFeed) ? " · " + esc(sideWord(sideOf(runFeed))) : ""}`, `<span class="now-clock" data-since="${new Date(runFeed.occurred_at).getTime()}">${clock(Date.now() - new Date(runFeed.occurred_at))}</span>`]
    : tNewest ? [HT(tNewest[1]), agoSpan(tNewest[0])]
    : awakeAt && !feedNewer ? [HT("today_lbl_woke"), agoSpan(awakeAt)]
    : lf ? [HT("today_lbl_fed"), agoSpan(lf.occurred_at)]
    : ["", HT("rn_hello", { name: esc(baby.name) })];
  const nowSub = tNewest && !runSleep ? (count("sleep") && !(GL && GL.naps === false) ? HT("today_day_line", { meals, sleeps: count("sleep") }) : HT("today_day_line_meals", { meals }))
    : runSleep ? `${HT("rn_since", { time: fmtTime(runSleep.occurred_at) })}${lf ? ` · ${HT("rn_fed_at", { time: fmtTime(lf.occurred_at) })}` : ""}`
    : runFeed ? (byWho(runFeed) ? HT("rn_started_by", { time: fmtTime(runFeed.occurred_at), who: esc(byWho(runFeed) === "You" ? HT("you_word") : byWho(runFeed)) }) : HT("rn_started", { time: fmtTime(runFeed.occurred_at) }))
    : lf && (feedNewer || !awakeAt) ? `${clockAt(lf.occurred_at)}${suggestSide ? ` · ${HT("rn_side_next", { side: sideWord(suggestSide) })}` : ""}`
    : lf ? `${HT("rn_last_feed", { when: clockAt(lf.occurred_at) })}${suggestSide ? ` · ${HT("rn_side_next", { side: sideWord(suggestSide) })}` : ""}`
    : HT("rn_first");
  const booMood = runSleep ? "sleepy" : "awake";
  const justFed = runFeed || (lf && Date.now() - new Date(lf.occurred_at) < 30 * 60000);
  // Boo's complete figure for the RECORDED state (owner: no cropped, faded art): sleepy · milky · fresh · calm (unknown)
  const heroState = runSleep ? "sleepy" : justFed ? "milky" : ({ awake: "fresh" })[kbBabyState()] || "calm";
  const useEmbrace = embraceFits(!!runSleep);   // never an open-eyed Boo beside a recorded sleep
  const NC = nightCare(); if (NC) html += "<!--kb-nc-panel-->";
  html += `<section class="now-card${fev ? " no-boo" : ""}" data-mood="${booMood}" aria-label="${HT("right_now")}">
    <div class="now-text"><p class="now-eyebrow"><span class="now-dot" aria-hidden="true"></span>${HT("right_now")} · ${fmtTime(new Date())}</p>
      ${nowLabel ? `<p class="now-label">${nowLabel}</p>` : ""}<p class="now-main${nowMain.replace(/<[^>]+>/g, "").length > 12 ? " is-long" : ""}">${nowMain}</p><p class="now-sub">${nowSub}</p></div>
    ${fev ? "" : useEmbrace ? `<div class="now-boo now-embrace" aria-hidden="true"></div>` : `<div class="now-boo now-figure is-${heroState}" aria-hidden="true"><img class="kb-state" src="${heroState === "calm" ? "kangaboo/boo-front.webp?v=k1" : KB_STATE(heroState)}" alt="" decoding="async"></div>`}
    <section class="since-grid">
    ${toddlerDay ? sinceTile("food", lm, HT("today_meals_n", { n: meals })) : sinceTile("feeding", lf, feedSub, runFeed)}
    ${GL?.toiletTile === "potty" ? sinceTile("potty", lp, HT("gj_potty_today_n", { n: count("potty") })) : sinceTile("diaper", ld, nextDiaper ? dueSpan(nextDiaper, true, true) : HT(count("diaper") === 1 ? "home_changes_1" : "home_changes_n", { n: count("diaper") }))}
    ${sinceTile("sleep", last("sleep"), GL && GL.naps === false ? HT("gj_sleep_sub_bedtime") : HT(count("sleep") === 1 ? "home_sleeps_1" : "home_sleeps_n", { n: count("sleep") }), runSleep)}
    </section>
  </section>`;
  const lsHTML = lifeStageHTML();   // shown after Quick Log: the day's answer and the main action come first
  if (NC) html += "<!--kb-night-care-->";
  if (!fev && useEmbrace) setTimeout(placeEmbrace, 0);
  else if (false) setTimeout(() => { const host = app.querySelector(".now-boo"); if (host && window.BooLive && !host.firstChild) BooLive.mount(host, { art: "peek", height: innerWidth < 360 ? 98 : 132, tilt: !runSleep, blink: !runSleep, sleepy: !!runSleep, breathe: true, label: "" }); }, 0);
  let timersHTML = "";
  if (!timersSupported) {
    timersHTML = `<div class="notice">${HT("home_timers_missing")}</div>`;
  } else {
    const live = running.map(a => `<div class="timer-live tone-${kindOf(a.kind).tone}">
        <span class="since-icon">${kindOf(a.kind).icon}</span>
        <div><strong>${esc(recTitle(a.title))}${/Side:\s*(\w+)/.test(a.details || "") ? " · " + esc(lv(a.details.match(/Side:\s*(\w+)/)[1])) : ""}</strong><small>${byWho(a) ? HT("rn_started_by", { time: fmtTime(a.occurred_at), who: esc(whoL(byWho(a))) }) : HT("rn_started", { time: fmtTime(a.occurred_at) })}</small></div>
        <b data-since="${new Date(a.occurred_at).getTime()}">${clock(Date.now() - new Date(a.occurred_at))}</b>
        <button class="primary small-btn" onclick="stopTimer('${a.id}')">${HT("home_stop")}</button></div>`).join("");
    const starters = [];
    if (!runSleep) starters.push(`<button class="timer-start tone-lilac" onclick="startTimer('sleep')">🌙 ${HT("home_start_sleep")}</button>`);
    if (!runFeed) ["Left", "Right"].forEach(s => starters.push(`<button class="timer-start tone-pink${suggestSide === s ? " suggest" : ""}" onclick="startTimer('feeding','${s}')">🤱 ${lv(s)}${suggestSide === s ? `<small>${HT("home_next_side")}</small>` : ""}</button>`));
    timersHTML = `<section class="timers">${live}${starters.length ? `<div class="timer-starters">${starters.join("")}</div>` : ""}</section>`;
  }

  // Today in numbers
  const daySum = dailySummaryFor(today), ml = daySum.ml, sleepMin = daySum.sleepMin;
  const doneToday = (doneRes.data || []).filter(notVax).length;
  const dueToday = tasks.filter(t => notVax(t) && t.due_at && new Date(t.due_at) < tomorrow).length;
  const pct = doneToday + dueToday ? Math.round(doneToday / (doneToday + dueToday) * 100) : null;
  const diapers = todayDone.filter(a => a.kind === "diaper");
  const wet = diapers.filter(isWet).length, dirty = diapers.filter(isDirty).length;
  const acts = todayDone.filter(a => a.kind === "activity" || a.kind === "bath").length;
  const cell = (tone, icon, v, label) => `<button class="ov-cell" onclick="go('routine')"><span class="ov-dot tone-${tone}">${icon}</span><strong>${v}</strong><small>${label}</small></button>`;
  const dayMs = 86400000, pos = t => Math.max(0, Math.min(100, (new Date(t) - todayStart) / dayMs * 100));
  const sleeps = today.filter(a => a.kind === "sleep").map(a => { const st = pos(a.occurred_at), en = a.in_progress ? pos(Date.now()) : pos(Math.min(+new Date(sleepEnd(a)), Date.now())); return `<i class="rb-sleep${a.in_progress ? " live" : ""}" style="left:${st.toFixed(2)}%;width:${Math.max(.8, en - st).toFixed(2)}%"></i>`; }).join("");
  // "Today so far" grows with the child (B-07, D-04): the counters and the ribbon follow the same Growing Journey layout
  // as Quick log. A newborn sees feeds, sleep, wet, dirty and activities; a toddler sees meals, potty and sleep, and a
  // counter that isn't part of the child's day (0 feeds, 0 dirty diapers) only shows if something was recorded in it.
  const GLanes = GL ? GL.lanes : ["breast", "bottle", "diaper", "sleep", "activity"], has = f => GLanes.includes(f);
  const milkDay = has("breast") || has("bottle"), cupOnly = !milkDay && has("cup"), feedsN = count("feeding");
  const showFeeds = milkDay || cupOnly || feedsN > 0, showMeals = has("food") || meals > 0, pottyN = count("potty");
  const showDiaper = has("diaper") || diapers.length > 0, showPotty = has("potty") || pottyN > 0;
  const napsOff = GL && GL.naps === false;
  const cells = [
    ...(showMeals && toddlerDay ? [["butter", "🍽️", meals, HT("home_c_meals")]] : []),
    ...(showFeeds ? [["pink", "🍼", feedsN, `${HT(cupOnly ? "home_c_drinks" : "home_c_feeds")}${ml ? `<br>${ml} ml` : ""}`]] : []),
    ...(showMeals && !toddlerDay ? [["butter", "🍽️", meals, HT("home_c_meals")]] : []),
    ["lilac", "🌙", hrsL(sleepMin), HT(napsOff ? "home_c_night" : "home_c_sleep")],
    ...(showDiaper && !showPotty ? [["blue", "💧", wet, HT("home_c_wet")], ["peach", "💩", dirty, HT("home_c_dirty")]] : []),
    ...(showDiaper && showPotty ? [["blue", "🧷", diapers.length, HT("home_c_diapers")]] : []),
    ...(showPotty ? [["blue", "🚽", pottyN, HT("home_c_potty")]] : []),
    ["mint", "🧸", acts, HT("home_c_acts")]];
  // five fit in the row; with more, activities step back (they stay in the log)
  const shownCells = cells.length > 5 ? cells.filter(x => x[3] !== HT("home_c_acts")) : cells;
  const marks = (rows, cls) => rows.map(a => `<i class="${cls}" style="left:${pos(a.occurred_at).toFixed(2)}%"></i>`).join("");
  const feeds = showFeeds ? marks(todayDone.filter(a => a.kind === "feeding"), "rb-feed") : "";
  const mealMarks = showMeals ? marks(todayDone.filter(isMeal), "rb-meal") : "";
  const nappies = showDiaper ? marks(diapers, "rb-diaper") : "";
  const pottyMarks = showPotty ? marks(todayDone.filter(a => a.kind === "potty"), "rb-potty") : "";
  const keys = [["k-sleep", HT("sleep")], ...(showFeeds ? [["k-feed", HT(cupOnly ? "home_k_drink" : "feed")]] : []), ...(showMeals ? [["k-meal", HT("home_k_meal")]] : []),
    ...(showDiaper ? [["k-diaper", HT("diaper")]] : []), ...(showPotty ? [["k-potty", HT("gj_tile_potty")]] : [])];
  const rhythmLabel = [HT("home_rhythm_sleep", { s: hrsL(sleepMin) }), ...(showFeeds ? [HT("home_rhythm_feeds", { n: feedsN })] : []), ...(showMeals ? [HT("home_rhythm_meals", { n: meals })] : []),
    ...(showDiaper ? [HT("home_rhythm_diapers", { n: diapers.length })] : []), ...(showPotty ? [HT("home_rhythm_potty", { n: pottyN })] : [])].join(", ");
  const ribbon = `<div class="rhythm" role="img" aria-label="${esc(HT("home_rhythm_day", { list: rhythmLabel }))}">
      <div class="rb-track">${sleeps}${feeds}${mealMarks}${nappies}${pottyMarks}<i class="rb-now" style="left:${pos(Date.now()).toFixed(2)}%"></i></div>
      <div class="rb-hours" aria-hidden="true">${(isHi() ? ["रात 12", "सुबह 6", "दोपहर 12", "शाम 6", "रात 12"] : ["12a", "6a", "12p", "6p", "12a"]).map(h => `<span>${h}</span>`).join("")}</div>
      <div class="rb-key" aria-hidden="true">${keys.map(([c, l]) => `<span class="${c}">${l}</span>`).join("")}</div></div>`;
  const todayHTML = `<div class="section-head"><h2>${HT("home_today_so_far")}</h2><button class="text-link" onclick="go('routine')">${HT("home_see_log")}</button></div>
    <section class="today-card">${ribbon}
    <section class="today-grid overview" aria-label="${HT("home_overview")}" data-cells="${shownCells.length}">
      ${shownCells.map(x => cell(...x)).join("\n      ")}
    </section></section>`;


  // One-tap logs: saved instantly with the current time, with Undo.
  const lastBottle = done.find(a => a.kind === "feeding" && a.title !== "Breastfeeding" && a.title !== "Cup");   // the Bottle lane repeats a bottle, never a cup
  quickPresets = [
    { kind: "diaper", title: "Wet", details: "", label: "💧 Wet" },
    { kind: "diaper", title: "Poop", details: "", label: "💩 Poop" },
    { kind: "diaper", title: "Wet + poop", details: "", label: "💧💩 Both" }
  ];
  // "Same again" repeats the type and amount only: not the last feed's note, burp or duration.
  if (lastBottle) quickPresets.push({ kind: "feeding", title: lastBottle.title, details: (String(lastBottle.details || "").match(/Amount:\s*\d+(?:\.\d+)?\s*ml/) || [""])[0], label: `🍼 ${esc(lastBottle.title)}${/Amount:\s*(\d+)/.test(lastBottle.details || "") ? " " + lastBottle.details.match(/Amount:\s*(\d+)/)[1] + " ml" : ""} again` });
  // Audit A-19: a meal is one tap again, like a bottle: the last two different meals (meal type + foods only, never the
  // amount, liking or a reaction) saved now with the current time. The full form is still the lane itself.
  const mealSeen = new Set(), mealIdx = [];
  done.filter(a => a.kind === "food" && !/water|drink/i.test(a.title || "") && /Foods:\s*[^·]+/.test(a.details || "")).forEach(a => {
    const foods = a.details.match(/Foods:\s*([^·]+)/)[1].trim(), k = (a.title + "|" + foods).toLowerCase();
    if (mealSeen.has(k) || mealIdx.length >= 2) return; mealSeen.add(k);
    mealIdx.push(quickPresets.length); quickPresets.push({ kind: "food", title: a.title, details: `Foods: ${foods}`, foods, label: `🥣 ${esc(a.title)}` }); });
  const mealMini = mealIdx.length ? `<div class="qa-mini qa-chips meal-again">${mealIdx.map(i => `<button class="quick-chip" onclick="quickSave(${i})" aria-label="${esc(HT("home_meal_again_aria", { title: recTitle(quickPresets[i].title), foods: quickPresets[i].foods }))}"><span>↻ ${esc(recTitle(quickPresets[i].title))}</span><small${isHi() ? ' lang="en"' : ""}>${esc(quickPresets[i].foods)}</small></button>`).join("")}</div>` : "";
  // Quick log: action cards (tap = detailed log; small buttons = timers), live timers, one-tap chips.
  const lastOf = pred => done.find(pred);
  const lb = lastOf(a => a.kind === "feeding" && a.title === "Breastfeeding"), lbo = lastOf(a => a.kind === "feeding" && a.title !== "Breastfeeding");
  const la = lastOf(a => a.kind === "activity" || a.kind === "bath");
  // lane: the English lane name (it picks the 3D object); the label is what the parent reads
  const act = (tone, icon, lane, sub, open, extra = "", on = false) => { const label = HT("home_qa_" + lane.toLowerCase()); return `<div class="qa-card tone-${tone}${on ? " active" : ""}" data-tone="${tone}">
      <button class="qa-main" onclick="${open}" aria-label="${esc(HT("home_qa_log", { label }))}"><span class="qa-icon${KB_LANE_OBJ[lane] ? " has-obj" : ""}">${KB_LANE_OBJ[lane] ? kbObj(KB_LANE_OBJ[lane], "", 44) : icon}</span><span class="qa-text"><strong>${label}</strong>${sub ? `<small>${sub}</small>` : ""}</span><span class="qa-plus" aria-hidden="true">＋</span></button>${extra}</div>`; };
  // NU-12: spoken with the control (aria-describedby): which side is suggested, and, with more than one child, whose it is
  const forKid = "", dKid = manyKids() ? " kb-desc-kid" : "", descKid = manyKids() ? ` aria-describedby="kb-desc-kid"` : "";
  const descSpans = `<span id="kb-desc-sugg" hidden>${HT("home_aria_suggested").replace(/^,\s*/, "")}</span>${manyKids() ? `<span id="kb-desc-kid" hidden>${esc(HT("home_aria_for", { name: baby.name }).trim())}</span>` : ""}`;
  const liveMini = a => `<div class="qa-mini qa-live"><span class="live-dot" aria-hidden="true"></span><b data-since="${new Date(a.occurred_at).getTime()}">${clock(Date.now() - new Date(a.occurred_at))}</b>${a.kind === "feeding" && lastSideOf(a) && lastSideOf(a) !== "Both" ? switchBtn(a) : ""}<button class="timer-stop" data-kb="stop-${a.kind}" data-kb-next="start-${a.kind}" onclick="stopTimer('${a.id}')" aria-label="${HT(a.kind === "sleep" ? "home_stop_sleep_aria" : "home_stop_feed_aria")}${forKid}">■ ${HT("home_stop")}</button></div>`;
  // NU-07: while a breastfeed runs, the other side continues the SAME feed (one tap, no second record)
  const switchBtn = a => { const nx = lastSideOf(a) === "Left" ? "Right" : "Left"; return `<button class="timer-start timer-switch" data-kb="switch-feed" onclick="switchSide('${a.id}')" aria-label="${esc(HT("home_switch_aria", { side: lv(nx) }) + forKid)}"><span>⇄ ${lv(nx)}</span><small>${HT("home_same_feed")}</small></button>`; };
  const suggestKb = suggestSide || "Left";
  const breastTimers = !timersSupported ? "" : runFeed ? liveMini(runFeed) : `<div class="qa-mini">${["Left", "Right"].map(sd => `<button class="timer-start${suggestSide === sd ? " suggest" : ""}"${sd === suggestKb ? ' data-kb="start-feeding"' : ""} data-kb-next="stop-feeding" onclick="startTimer('feeding','${sd}')" aria-label="${esc(HT(sd === "Left" ? "home_start_left_aria" : "home_start_right_aria"))}"${suggestSide === sd || dKid ? ` aria-describedby="${(suggestSide === sd ? "kb-desc-sugg" : "") + dKid}"` : ""}><span>▶ ${lv(sd)}</span>${suggestSide === sd ? `<small>${HT("home_next_short")}</small>` : ""}</button>`).join("")}</div>`;
  const sleepTimer = !timersSupported ? "" : runSleep ? liveMini(runSleep) : `<div class="qa-mini"><button class="timer-start" data-kb="start-sleep" data-kb-next="stop-sleep" onclick="startTimer('sleep')" aria-label="${HT("home_start_sleep_aria")}${forKid}"><span>▶ ${HT("home_start_sleep")}</span></button></div>`;
  const diaperMini = `<div class="qa-mini qa-chips" aria-label="${HT("home_one_tap_diaper")}">${quickPresets.slice(0, 3).map((q, i) => `<button class="quick-chip" onclick="quickSave(${i})" aria-label="${HT(["home_qd_wet_aria", "home_qd_poop_aria", "home_qd_both_aria"][i])}"${descKid}><span>${q.label.split(" ")[0]}</span><small>${HT(["wet", "poop", "both"][i])}</small></button>`).join("")}</div>`;
  const bottleMini = quickPresets[3] ? `<div class="qa-mini qa-chips"><button class="quick-chip" onclick="quickSave(3)" aria-label="${esc(HT("home_same_again_aria", { title: recTitle(quickPresets[3].title) + (/Amount:\s*(\d+)/.test(quickPresets[3].details || "") ? ", " + quickPresets[3].details.match(/Amount:\s*(\d+)/)[1] + " ml" : "") }))}"><span>↻ ${HT("home_same_again")}</span><small>${/Amount:\s*(\d+)/.test(quickPresets[3].details || "") ? quickPresets[3].details.match(/Amount:\s*(\d+)/)[1] + " ml" : esc(recTitle(quickPresets[3].title))}</small></button></div>` : "";
  // Quick log lanes come from the Growing Journey (GJ.layout): age only reorders; a lane leaves only on the family's word.
  const breastSub = runFeed ? (lastSideOf(runFeed) || !isHi() ? HT("home_side_since", { side: esc(lv(lastSideOf(runFeed) || "")), time: fmtTime(runFeed.occurred_at) }) : HT("rn_since", { time: fmtTime(runFeed.occurred_at) })) : "";
  const LANE = {
    food: () => act("peach", "🥣", "Food", "", "quickLog('food')", mealMini),
    breast: () => act("pink", "🤱", "Breast", breastSub, "quickLog('feeding','Breastfeeding')", GL?.breastDetail === "simple" && !runFeed ? "" : breastTimers, !!runFeed),
    bottle: () => act("peach", "🍼", "Bottle", "", "quickLog('feeding','Bottle')", bottleMini),
    cup: () => act("peach", "🥛", "Cup", "", "quickLog('feeding','Cup')"),
    diaper: () => act("blue", "🧷", "Diaper", "", "quickLog('diaper')", diaperMini),
    potty: () => act("blue", "🚽", "Potty", "", "quickLog('potty')"),
    sleep: () => act("lilac", "🌙", "Sleep", runSleep ? HT("rn_since", { time: fmtTime(runSleep.occurred_at) }) : GL && !GL.naps ? HT("gj_sleep_sub_bedtime") : "", "quickLog('sleep')", sleepTimer, !!runSleep),
    activity: () => act("mint", "🧸", "Activity", "", "quickLog('activity')"),
    medicine: () => act("butter", "💊", "Medicine", "", "quickLog('medicine')") };
  const lanes = GL ? GL.lanes : ["breast", "bottle", "diaper", "sleep", "activity", "medicine"];
  if (isViewer()) html += `<p class="view-only-note">${HT("view_only_helper", { name: esc(baby.name) })}</p>`; else
  html += `<div class="qc-head qc-out"><h2>${HT("home_quick_log")}</h2><div class="qc-actions"><button class="quick-speak voice-chip" onclick="openVoice()" aria-label="${HT("speak_log")}">🎙️ ${HT("home_speak")}</button></div></div>
  <section class="quick-card" aria-label="${HT("home_quick_log")}">
    ${!timersSupported ? timersHTML : ""}
    <div class="qa-grid">
      ${gjPairLanes(lanes.map(f => LANE[f] ? LANE[f]() : "").filter(Boolean)).join("")}
    </div>
  </section>`;
  // Growing Journey: after the main action, before the day's summary. At most ONE card at a time (D-19): a question
  // first (parents only, never a full-screen interruption); the chapter card waits until no question is open.
  const gjQ = isViewer() ? "" : gjSuggestHTML(GC);
  html += gjQ || lsHTML;
  const doneTitles = [...today.filter(a => ["activity", "bath"].includes(a.kind) && !a.in_progress).map(a => a.title), ...(doneRes.data || []).filter(t => !t.skipped_at).map(t => t.title || "")];
  const { idea, skipped, allDone } = nextIdea(doneTitles);
  const extrasHTML = `<section class="extras">
    <button class="extra-tile ask-home idea-home" onclick="go('assistant')"><span class="t-icon tone-lilac">💬</span><small>${HT("home_ask_ai")}</small><strong>${esc(HT("home_ask_q", { name: baby.name }))}</strong></button>
    ${idea ? `<button class="extra-tile idea-home" onclick="ideasGroup=null;go('ideas')"><span class="t-icon tone-mint has-obj">${kbObj("rings", "", 40)}</span><small>${skipped ? esc(HT("home_idea_done", { idea: skipped[0] })) : HT("home_idea_today")}</small><strong${isHi() ? ' lang="en"' : ""}>${esc(idea[0])}</strong></button>`
      : allDone ? `<button class="extra-tile idea-home" onclick="ideasGroup=null;go('ideas')"><span class="t-icon tone-mint">🎉</span><small>${HT("home_ideas")}</small><strong>${HT("home_ideas_all")}</strong></button>` : ""}
  </section>`;

  // Next up: reminders + the next tasks, medicines and vaccines
  const nextItems = [];
  const lastNote = (a, w) => { const time = clockAtL(a.ended_at && a.kind !== "feeding" ? a.ended_at : a.occurred_at); return byWho(a) ? HT("home_last_by", { time, who: whoL(byWho(a)) }) : HT("home_last", { time }); };
  const feedAsk = !!(GC && GJ.suggestions(GC).some(x => x.reminder === "feed_estimate"));
  if (nextFeed && !runFeed) nextItems.push({ icon: "🍼", tone: "pink", title: HT("home_next_feed"), feed: true, at: nextFeed, gap: true, note: lastNote(lfMilk, "feed"), go: "quickLog('feeding')",
    plain: feedAsk && nextFeed < Date.now() ? HT("rn_last_feed", { when: clockAt(lfMilk.occurred_at) }) : "" });
  if (nextDiaper) nextItems.push({ icon: "🧷", tone: "blue", title: HT("home_diaper_check"), at: nextDiaper, gap: true, note: lastNote(ld, "diaper"), go: "quickLog('diaper')" });
  tasks.filter(t => t.due_at && !isSugg(t)).slice(0, 4).forEach(t => {
    nextItems.push({ icon: t.category === "medicine" ? "💊" : "✓", tone: t.category === "medicine" ? "peach" : "mint", title: t.title, at: new Date(t.due_at).getTime(), go: "go('tasks')", sync: t.category === "medicine" && doseWaiting(t.id) });
  });
  const suggToday = tasks.filter(t => isSugg(t) && notVax(t) && t.due_at && new Date(t.due_at) < tomorrow);
  if (suggToday.length) nextItems.push({ icon: "🧸", tone: "mint", title: HT(suggToday.length === 1 ? "home_sugg_1" : "home_sugg_n", { n: suggToday.length }), at: Math.max(+todayStart, Math.min(...suggToday.map(t => +new Date(t.due_at)))), go: "go('tasks')", soft: true });
  const vaxByDay = {}; (vaxRes?.data || []).filter(v => looksLikeVaccine(v.name)).forEach(v => { (vaxByDay[v.due_on] = vaxByDay[v.due_on] || []).push(v.name); });
  Object.entries(vaxByDay).slice(0, 2).forEach(([d, names]) => nextItems.push({ icon: "💉", tone: "lilac", title: names.join(", "), at: new Date(d + "T09:00:00").getTime(), go: "careTab='vaccines';go('health')" }));
  (apptRes?.data || []).forEach(a => nextItems.push({ icon: "📅", tone: "blue", title: (a.reason || HT("home_appt")) + (a.doctor_name ? " · " + a.doctor_name : ""), en: !!a.reason && isTypedEn(a.reason), at: new Date(a.starts_at).getTime(), go: "careTab='visits';go('health')" }));
  nextItems.sort((a, b) => a.at - b.at);
  { const seen = new Set(); for (let i = nextItems.length - 1; i >= 0; i--) { const k = nextItems[i].title + "|" + Math.round(nextItems[i].at / 60000); if (seen.has(k)) nextItems.splice(i, 1); else seen.add(k); } }
  html += todayHTML;
  if (nextItems.length) html += `<div class="section-head"><h2>${HT("home_next_up")}</h2></div>
    <section class="list next-list">${nextTop(nextItems).map(n => `<button class="list-row${n.at < Date.now() - 60000 && !n.soft && !n.plain && !(n.gap && isLogGap(n.at)) ? (n.gap ? " due-later" : " overdue") : ""}" onclick="${n.go}"><span class="t-icon tone-${n.tone}">${n.icon}</span><span class="t-body"><strong${n.en && isHi() ? ' lang="en"' : ""}>${esc(n.title)}</strong><small>${n.plain ? esc(n.plain) : n.soft ? HT("home_any_time") : dueSpan(n.at, false, !!n.gap)}</small>${n.note ? `<small class="muted">${esc(n.note)}</small>` : ""}${medSyncNote(n.sync)}</span><span class="chev">${SVG.right}</span></button>`).join("")}</section>`;

  else html += `<div class="section-head"><h2>${HT("home_next_up")}</h2></div><div class="empty small"><span>🌤️</span>${HT("home_nothing_due")}</div>`;
  html += extrasHTML;

  // Night Care (D-002 C): the same Today, with Feed · Diaper · Sleep, the last feed and Dreamland first and the rest
  // folded away until "Show full Today". Alerts (fever, overdue) and the handover stay above it, always visible.
  if (NC) {
    // NU-12: the spoken name keeps the visible sub-line (last time, suggested side) and, with more than one child, the child
    // NCA-09: a sub-line the name already says ("Timer" under "Start sleep timer") is not spoken twice
    const ncSpoken = (name, sub) => { const t = String(sub || "").replace(/<[^>]+>/g, "").trim(); return t && !name.toLowerCase().includes(t.toLowerCase()) ? name + ", " + t : name; };
    const ncBtn = (cls, obj, label, sub, run, aria, kb = "") => `<button class="nc-act ${cls}"${kb} onclick="${run}" aria-label="${esc(ncSpoken(aria || label, sub))}"${descKid}><span class="nc-obj" aria-hidden="true">${kbObj(obj, "", 44)}</span><span><strong>${label}</strong>${sub ? `<small>${sub}</small>` : ""}</span></button>`;
    // NU-13 (D-20): the Feed button's object matches the record (breast for a breastfeed), as on the Right Now tile
    const feedObj = (runFeed || lf) ? (/breast/i.test((runFeed || lf).title || "") ? "breastfeed" : "bottle") : lanes[0] === "breast" ? "breastfeed" : "bottle";
    // NU-05 / NCA-04: "Last" is the latest feed of any kind; when a bottle (or other feed) came after the last breastfeed,
    // the side hint says it is about the breast ("Last 3:00 · right breast next")
    const sideAt = lf || (suggestSide ? lastBreast : null), bfAfter = suggestSide && lastBreast && lf && lf !== lastBreast && !/breast/i.test(lf.title || "");
    const sideWord = suggestSide ? (isHi() ? HT(suggestSide === "Left" ? "side_left" : "side_right") : suggestSide.toLowerCase()) : "";
    const feedBtn = runFeed && timersSupported ? ncBtn("tone-pink on", feedObj, HT("home_nc_stop_feed"), HT("rn_since", { time: fmtTime(runFeed.occurred_at) }), `stopTimer('${runFeed.id}')`, "", ' data-kb="stop-feeding" data-kb-next="start-feeding"')
      : ncBtn("tone-pink", feedObj, HT("feed"), sideAt ? (bfAfter ? HT("home_nc_last_side_bf", { time: clockAtL(sideAt.occurred_at), side: sideWord }) : suggestSide ? HT("home_nc_last_side", { time: clockAtL(sideAt.occurred_at), side: sideWord }) : HT("home_nc_last", { time: clockAtL(sideAt.occurred_at) })) : "", "quickLog('feeding')", HT("log_feeding"));
    const sleepBtn = runSleep && timersSupported ? ncBtn("tone-lilac on", "moon", HT("stop_sleep", { g: kidG(baby) }), HT("home_nc_asleep_since", { time: fmtTime(runSleep.occurred_at), g: kidG(baby) }), `stopTimer('${runSleep.id}')`, "", ' data-kb="stop-sleep" data-kb-next="start-sleep"')
      : timersSupported ? ncBtn("tone-lilac", "moon", HT("home_start_sleep"), HT("home_nc_timer"), "startTimer('sleep')", HT("home_start_sleep_aria"), ' data-kb="start-sleep" data-kb-next="stop-sleep"') : ncBtn("tone-lilac", "moon", HT("sleep"), "", "quickLog('sleep')", HT("home_nc_log_sleep"));
    // Audit A-03: under Feed, the breast sides (the suggested one marked) and the bottle's "Same again"; under Diaper,
    // Wet / Poop / Both. Each is one tap, the same buttons as the day screen; Feed and Diaper still open the full form.
    // NU-08: while a feed runs the side row keeps its place (the running side, and the other side for the same feed), so
    // nothing below moves under the thumb
    const ncRunRow = runFeed && timersSupported && lastSideOf(runFeed) && lastSideOf(runFeed) !== "Both" ? `<div class="qa-mini nc-run-row"><span class="nc-run-side"><span class="live-dot" aria-hidden="true"></span>${esc(lv(lastSideOf(runFeed)))}</span>${switchBtn(runFeed)}</div>` : runFeed && timersSupported ? `<div class="qa-mini nc-run-row" aria-hidden="true"></div>` : "";
    const ncFeedQuick = [lanes.includes("breast") && GL?.breastDetail !== "simple" ? (runFeed ? ncRunRow : breastTimers) : "", lanes.includes("bottle") ? bottleMini : ""].filter(Boolean).join("");
    const ncDiaperQuick = lanes.includes("diaper") ? diaperMini : "";
    const panel = `<section class="nc-panel" data-kid="${baby.id}" aria-label="${esc(manyKids() ? HT("home_nc_for", { name: baby.name }) : HT("home_nc"))}">
      <p class="nc-eyebrow">${HT("home_nc_eyebrow")}</p>
      <div class="nc-acts">${feedBtn}${ncFeedQuick ? `<div class="nc-quick nc-feed-quick">${ncFeedQuick}</div>` : ""}${ncBtn("tone-blue", "diaper", HT("diaper"), ld ? HT("home_nc_last", { time: clockAtL(ld.occurred_at) }) : "", "quickLog('diaper')", HT("home_nc_log_diaper"))}${ncDiaperQuick ? `<div class="nc-quick nc-diaper-quick">${ncDiaperQuick}</div>` : ""}${sleepBtn}</div>
      <button class="nc-dream" onclick="go('sounds')"><span class="sp-art" aria-hidden="true"></span><span><strong>${HT("home_sp_dream")}</strong><small>${HT("home_nc_dream_sub")}</small></span></button>
      </section>`;
    const [top, rest] = html.split("<!--kb-night-care-->"), [head, now] = top.split("<!--kb-nc-panel-->");
    html = head.replace('<nav class="kb-spaces"', '<nav class="kb-spaces nc-hide" hidden') + panel + now + `<button class="nc-full" onclick="showFullToday()">${HT("home_nc_full")}</button><div class="nc-rest" hidden>${rest}</div>`;
  }
  app.innerHTML = shell(html + descSpans + `<span id="home-kid" data-kid="${baby.id}" hidden></span>`);
  window.I18N?.pageLang?.(true);
  document.body.classList.toggle("night-care", NC);
  if (kbWelcomePending) { kbWelcomePending = false; setTimeout(kbPlayWelcome, 120); }
}
// The ＋ button always shows in the same place on every main screen (it used to hide while Home's Quick log card
// was on screen and while scrolling down, which made it come and go). Every page leaves room at the bottom
// (.shell padding) so the last rows can always be scrolled clear of it.
// "Since you last checked": what the other parent logged since this parent last tapped "Got it".
// Next up keeps to 3 rows; a doctor's appointment or vaccine in the next 7 days always gets one of them.
function nextTop(items) {
  const top = items.slice(0, 3), soon = Date.now() + 7 * 86400000;
  const feed = items.find(n => n.feed);
  if (feed && !top.includes(feed)) top[top.length === 3 ? 2 : top.length] = feed;
  const visit = items.find(n => /careTab='(visits|vaccines)'/.test(n.go) && n.at < soon);
  if (visit && !top.includes(visit) && top.length === 3) top[top[2] === feed ? 1 : 2] = visit;
  return top.sort((a, b) => a.at - b.at);
}
/* "Since you last checked" (mandate V3 §6): for the parent coming back, what OTHER people recorded for each child since
   this person last looked (profiles.last_seen_at, or a later "Got it" on this phone), grouped and short:
   "3 feeds (last 2:10 pm by Nani) · 2 diapers · sleep 1h 20m · Vitamin D recorded as given by Rahul".
   Records only: a scheduled dose with no record says "not recorded yet" (never "missed"); entries still on someone
   else's phone can't be known, so the card says it shows what has been recorded so far. Updates the helpers sent
   (handover notes) show with their author and time. "Got it" closes it for this window, on this phone at once and for
   the account when the server has it. Every query is per child. */
const SEEN_KEY = () => `bc.seen.${session?.user?.id || "x"}`;
const DG_CAP = 4;   // chips per child; the rest is "+ n more" (the full list is one tap away in the day log)
const DG_OPEN = "<!--dg-open-->";   // a child's digest line with 3+ children: replaced by " open" by day, removed in Night Care
function seenAt() {
  const me = profiles[session.user.id]; let local = null; try { local = localStorage.getItem(SEEN_KEY()); } catch { }
  const t = [me?.last_seen_at, local].filter(Boolean).sort().pop() || null; return t;
}
async function handoverHTML() {
  if (!profilesSupported || !session || !baby) return "";
  const me = profiles[session.user.id]; if (!me) return "";
  const since = seenAt();
  if (!since) { markSeen(true); return ""; }
  const nowIso = new Date().toISOString(), kids = familyKids.length ? familyKids : [baby];
  const [acts, doses, notes] = await Promise.all([
    Promise.all(kids.map(k => supabaseClient.from("activities").select("*").eq("baby_id", k.id).neq("created_by", session.user.id).gt("created_at", since).order("occurred_at", { ascending: true }).limit(200).then(r => r.data || [], () => []))),
    Promise.all(kids.map(k => supabaseClient.from("tasks").select("id,baby_id,title,due_at,category,completed_at").eq("baby_id", k.id).eq("category", "medicine").is("completed_at", null).gt("due_at", since).lte("due_at", nowIso).order("due_at").limit(6).then(r => r.data || [], () => []))),
    supabaseClient.from("care_notes").select("*").eq("family_id", familyId).eq("kind", "handover").gt("created_at", since).order("created_at", { ascending: false }).limit(10).then(r => r.error ? [] : (r.data || []).filter(n => n.author !== session.user.id), () => [])
  ]);
  const who = uid => parentName(uid);
  const sections = kids.map((k, i) => {
    const all = acts[i].filter(a => a.baby_id === k.id), done = all.filter(a => !a.in_progress), c = kind => done.filter(a => a.kind === kind);
    const items = [], lastOf = xs => xs[xs.length - 1];
    const F = c("feeding"), nF = feedCount(F); if (F.length) { const l = lastOf(F), ml = F.reduce((s, a) => s + mlOf(a), 0);
      items.push(HT(nF > 1 ? "dg_feeds_n" : "dg_feeds_1", { n: nF, time: fmtTime(l.occurred_at), who: who(l.created_by) }) + (ml ? ` · ${ml} ml` : "")); }
    const M = c("food"); if (M.length) items.push(HT(M.length > 1 ? "dg_meals_n" : "dg_meals_1", { n: M.length }));
    const D = c("diaper"); if (D.length) items.push(HT(D.length > 1 ? "home_ho_diapers" : "home_ho_diaper", { n: D.length }));
    const P = c("potty"); if (P.length) items.push(HT("dg_potty_n", { n: P.length }));
    const sl = c("sleep").reduce((s, a) => s + (minOf(a) || 0), 0); if (sl) items.push(HT("home_ho_sleep", { h: hrsL(sl) }));
    const runS = all.find(a => a.kind === "sleep" && a.in_progress && !stoppedLocally(a.id)); if (runS) items.push(HT("dg_asleep", { time: fmtTime(runS.occurred_at), who: who(runS.created_by) }));
    // medicine RECORDS, grouped by medicine and status; "given" describes the record, not the care
    const med = {}; c("medicine").forEach(a => { const st = /Skipped|Not given/i.test(a.details || "") || a.data?.status === "Skipped" ? "skip" : "given", key = a.title + "|" + st;
      (med[key] = med[key] || { title: a.title, st, n: 0, by: new Set() }).n++; med[key].by.add(who(a.created_by)); });
    Object.values(med).forEach(m => items.push(HT(m.st === "skip" ? "dg_med_skip" : m.n > 1 ? "dg_med_n" : "dg_med_1", { med: m.title, n: m.n, who: [...m.by].join(HT("home_ho_and")) })));
    c("health").forEach(a => items.push(`🩺 ${isTempEntry(a) && tempC(a.details) ? `${tempC(a.details).toFixed(1)} °C` : recTitle(a.title)}`));
    const shown = new Set(["feeding", "food", "diaper", "potty", "sleep", "medicine", "health"]), rest = done.filter(a => !shown.has(a.kind)).length;
    const open = doses[i].filter(t => t.baby_id === k.id && !doseWaiting(t.id)).map(t => HT("dg_not_yet", { med: t.title, time: fmtTime(t.due_at) }));
    const kidNotes = notes.filter(n => n.baby_id === k.id || (!n.baby_id && i === 0));
    const capped = items.length > DG_CAP ? [...items.slice(0, DG_CAP - 1), HT("home_ho_more", { n: items.length - DG_CAP + 1 + rest })] : rest ? [...items, HT("home_ho_more", { n: rest })] : items;
    return { k, chips: capped, open, notes: kidNotes, any: items.length || rest || open.length || kidNotes.length, by: [...new Set([...all.map(a => a.created_by), ...kidNotes.map(n => n.author)])] };
  }).filter(x => x.any);
  if (!sections.length) { if (Date.now() - new Date(since) > 60000) markSeen(true); return ""; }
  const by = [...new Set(sections.flatMap(x => x.by))].map(who).join(HT("home_ho_and")), many = kids.length > 1;
  window.__digestNotes = sections.flatMap(x => x.notes.map(n => n.id));
  const inner = x => `${x.chips.length || x.open.length ? `<div class="handover-items">${x.chips.map(p => `<span>${esc(p)}</span>`).join("")}${x.open.map(p => `<span class="dg-open">${esc(p)}</span>`).join("")}</div>` : ""}
      ${x.notes.map(n => `<blockquote class="dg-note"><p>🤝 ${esc(n.body)}</p><small>${esc(HT("dg_note_from", { who: who(n.author), time: fmtTime(n.created_at) }))}</small></blockquote>`).join("")}`;
  // 3 or more children: each child is also a one-line summary that opens on tap. By day every child starts open; in
  // Night Care (paintHome) they start closed, so the Feed · Diaper · Sleep buttons stay near the top.
  const fold = kids.length >= 3;
  const sec = x => fold ? `<details class="dg-kid dg-fold" data-kid="${x.k.id}"${DG_OPEN}><summary class="dg-line"><strong>${esc(x.k.name)}</strong><span class="dg-sum">${esc([...x.open, ...x.chips].slice(0, 2).join(" · ") || (x.notes.length ? "🤝 " + x.notes[0].body : ""))}</span></summary>
      <div class="dg-body">${inner(x)}<button class="text-link dg-see" onclick="seeKidDay('${x.k.id}')">${HT("dg_see_day")}</button></div></details>`
    : `<div class="dg-kid" data-kid="${x.k.id}">${many ? `<div class="dg-kid-head"><strong>${esc(x.k.name)}</strong><button class="text-link dg-see" onclick="seeKidDay('${x.k.id}')">${HT("dg_see_day")}</button></div>` : ""}
      ${inner(x)}</div>`;
  return `<section class="handover${many ? " dg-many" : ""}" aria-label="${esc(HT("home_ho_title"))}"><img class="kb-state handover-boo" src="${KB_STATE("handover")}" alt="" aria-hidden="true"><div class="handover-head"><strong>👋 ${HT("home_ho_title")}</strong><small>${esc(by)} · ${esc(agoL(since))}</small></div>
    ${sections.map(sec).join("")}
    <p class="dg-recorded">${HT("dg_recorded_only")}</p>
    <div class="handover-actions">${many ? "" : `<button class="text-link" onclick="go('routine')">${HT("home_ho_see")}</button>`}<button class="primary small-btn" onclick="markSeen()">${HT("home_ho_got")}</button></div></section>`;
}
window.seeKidDay = async id => { if (id !== baby?.id) { if (currentTab === "log") return; await switchChild(id); } viewDate = startOfDay(new Date()); go("routine"); };
window.markSeen = async (quiet = false) => {
  const at = new Date().toISOString();
  // "Got it" closes the card on this phone at once (even offline), so the same window never comes back here
  if (!quiet) try { localStorage.setItem(SEEN_KEY(), at); } catch { }
  if (profiles[session.user.id]) profiles[session.user.id].last_seen_at = at;
  // "Got it" also tells the helpers their updates were seen
  const ids = quiet ? [] : (window.__digestNotes || []); window.__digestNotes = [];
  if (ids.length) supabaseClient.from("care_note_acks").insert(ids.map(note_id => ({ note_id, user_id: session.user.id, family_id: familyId }))).then(() => { }, () => { });
  if (!quiet) { if (homeCache) { homeCache.handover = ""; homeCache.sig = ""; } renderHome(); }
  await supabaseClient.from("profiles").update({ last_seen_at: at }).eq("user_id", session.user.id).then(() => { }, () => { });
};

// Seven days around the chosen one (Sunday–Saturday); future days can't be picked.
function weekStrip(day) {
  const start = new Date(day); start.setDate(start.getDate() - start.getDay());
  const today = startOfDay(new Date());
  return `<div class="week-strip" role="tablist" aria-label="${HT("sh_choose_day")}">${[0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = new Date(start); d.setDate(d.getDate() + i);
    const sel = +d === +startOfDay(day), fut = d > today, isT = +d === +today;
    return `<button role="tab" class="wk-day${sel ? " on" : ""}${isT ? " today" : ""}" ${fut ? "disabled" : `onclick="pickDay(${+d})"`} aria-label="${d.toLocaleDateString(DL(), { weekday: "long", day: "numeric", month: "long" })}"><small>${d.toLocaleDateString(DL(), { weekday: "narrow" })}</small><b>${d.getDate()}</b></button>`;
  }).join("")}</div>`;
}
function timelineRow(a) {
  const K = kindOfAct(a), det = stripPhoto(a.details);
  return `<button class="t-row" data-tone="${K.tone}" data-kind="${a.kind}" onclick="openEntry('${a.id}')" aria-label="${esc(HT("sh_at", { what: a.title ? recTitle(a.title) : K.label, time: fmtTime(a.occurred_at) }))}${a.created_by ? ", " + esc(HT("sh_logged_by", { who: whoRole(a.created_by) })) : ""}. ${esc(HT("sh_tap_edit"))}"><span class="t-icon tone-${K.tone}">${K.icon}</span>
    <span class="t-body"><strong>${esc(a.title ? recTitle(a.title) : K.label)}${a.in_progress ? ` <i class="live-pill">${HT("sh_live")}</i>` : ""}${photoPath(a.details) ? " 📷" : ""}</strong>${a.data?.possible_repeat ? `<small class="repeat-pill">${HT("sh_repeat")}</small>` : ""}${det ? `<small>${esc(detailsText(det))}</small>` : ""}${medSyncNote(unsyncedMedEntry(a))}</span>
    <span class="t-meta"><time>${fmtTime(a.occurred_at)}</time>${a.created_by ? `<small class="who tone-${roleTone(a.created_by)}" title="${esc(whoRole(a.created_by))}">${esc(whoTag(a.created_by))}</small>` : ""}</span><span class="t-edit" aria-hidden="true">${SVG.right}</span></button>`;
}

/* ---------- Routine: daily log + tasks ---------- */
let routineTab = "log", growthTab = "growth";
const segmentsHTML = (list, active, fn) => {
  const four = list.length >= 4, label = l => { if (!four) return l; const i = l.indexOf(" "); return `<span class="seg-i" aria-hidden="true">${l.slice(0, i)}</span><span>${l.slice(i + 1)}</span>`; };
  return `<div class="segments${four ? " four" : ""}" role="tablist">${list.map(([k, l]) => `<button role="tab" class="${active === k ? "on" : ""}" aria-selected="${active === k}" onclick="${fn}('${k}')">${label(l)}</button>`).join("")}</div>`;
};
const routineHead = () => pageHead(HT("routine_title"), kidSub()) + segmentsHTML([["log", "📋 " + HT("routine_seg_log")], ["tasks", "✓ " + HT("routine_seg_tasks")], ["history", "📊 " + HT("routine_seg_history")]], routineTab, "setRoutineTab")
  .replace('role="tablist"', `role="tablist" aria-label="${esc(HT("routine_segs_label"))}"`).replace(/role="tab" class="(on)?"/g, (m, on) => `${m} aria-selected="${!!on}"`);
// Counted words: n === 1 takes the key's _one form ("1 feed", "2 feeds"). Strings live in i18n/routine.js.
const HTn = (k, n, v = {}) => HT(n === 1 && I18N.raw.en[k + "_one"] ? k + "_one" : k, { n, ...v });
// Routine's three views share one wrapper, so routine.css styles them without touching other screens.
const routineShell = (view, html) => shell(`<div class="kb-routine rt-${view}">${html}</div>`);
window.setRoutineTab = t => { routineTab = t; renderApp(); };
async function renderRoutine() { if (routineTab !== "tasks" && expectingKid(baby)) return renderRoutineExpecting(); return routineTab === "tasks" ? renderTasks() : routineTab === "history" ? renderHistory() : renderDayLog(); }
// Chapter 0 (GJ-R07): before the birth the log and history have nothing to count or invite; tasks stay as they are
function renderRoutineExpecting() {
  app.innerHTML = routineShell("log", routineHead() + `<section class="timeline"><div class="empty small kb-empty kb-exp-routine">${KB_BOO_EMPTY}<strong>${esc(HT("exp_nothing_to_log", { name: baby.name }))}</strong><span>${esc(HT("exp_routine_sub", { name: baby.name }))}</span></div></section>`);
}
/* ---------- Routine › History (Phase 1) ---------- */
let historyKind = "feeding", historyDays = 7, historyWho = "all";
window.setHistory = (k, d, w) => { if (k) historyKind = k; if (d) historyDays = d; if (w) historyWho = w; animateNext = false; renderApp(); };
const isNight = a => (a.data?.sleep_type || (/night/i.test(a.title || "") ? "night" : "nap")) === "night";
async function renderHistory() {
  const vt = viewToken();
  const th = (...k) => k.map(x => `<th scope="col">${HT("routine_th_" + x)}</th>`).join(""), S = k => HT("routine_s_" + k);
  const from = startOfDay(new Date()); from.setDate(from.getDate() - (historyDays - 1));
  const kinds = { feeding: ["feeding"], diaper: ["diaper"], sleep: ["sleep"], activity: ["activity", "bath"], food: ["food"], potty: ["potty"], medicine: ["medicine"] }[historyKind] || ["feeding"];
  const foods = historyKind === "food" ? await loadFoods() : [];
  const { data, error } = await supabaseClient.from("activities").select("*").eq("baby_id", baby.id).in("kind", kinds).gte("occurred_at", from.toISOString()).order("occurred_at", { ascending: true }).limit(5000);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (error) { toast(error.message); return; }
  const allActs = (data || []).filter(a => !a.in_progress), loggers = [...new Set(allActs.map(a => a.created_by).filter(Boolean))];
  if (historyWho !== "all" && !members.some(m => m.user_id === historyWho)) historyWho = "all";
  const acts = historyWho === "all" ? allActs : allActs.filter(a => a.created_by === historyWho);
  const days = [];
  for (let i = historyDays - 1; i >= 0; i--) {
    const d = startOfDay(new Date()); d.setDate(d.getDate() - i); const n = new Date(d); n.setDate(n.getDate() + 1);
    days.push({ date: d, acts: acts.filter(a => new Date(a.occurred_at) >= d && new Date(a.occurred_at) < n) });
  }
  const logged = days.filter(d => d.acts.length), per = (fn) => logged.length ? fn() / logged.length : 0;
  const dl = d => d.toLocaleDateString(DL(), { weekday: "short", day: "numeric", month: "short" });
  let stats = "", head = "", rows = "", extra = "";
  if (historyKind === "feeding") {
    const ml = a => mlOf(a), bm = a => a.title === "Breastfeeding" ? minOf(a) : 0;
    const gaps = []; for (let i = 1; i < acts.length; i++) gaps.push((new Date(acts[i].occurred_at) - new Date(acts[i - 1].occurred_at)) / 3600000);
    const usable = gaps.filter(g => g > 0.25 && g < 12), burpKnown = acts.filter(a => a.data?.burped !== undefined || /Burped:/.test(a.details || "")), burped = burpKnown.filter(a => a.data?.burped ?? /Burped:\s*Yes/i.test(a.details));
    stats = [[avgN(per(() => acts.length)), S("feeds_day")], [Math.round(per(() => acts.reduce((s, a) => s + ml(a), 0))) + "<em>ml</em>", S("bottle_day")],
      [usable.length ? (usable.reduce((s, g) => s + g, 0) / usable.length).toFixed(1) + "h" : "—", S("between")], [burpKnown.length ? Math.round(burped.length / burpKnown.length * 100) + "%" : "—", S("burped")]];
    head = th("day", "feeds", "bottle", "breast", "lr");
    rows = days.slice().reverse().map(d => { const side = s => d.acts.filter(a => (a.data?.side || (a.details || "").match(/Side:\s*(\w+)/)?.[1]) === s).length;
      return `<tr class="${d.acts.length ? "" : "empty-day"}" onclick="pickDay(${+d.date})"><td>${dl(d.date)}</td><td>${d.acts.length || "—"}</td><td>${d.acts.reduce((s, a) => s + ml(a), 0) || "—"}${d.acts.some(ml) ? " ml" : ""}</td><td>${d.acts.reduce((s, a) => s + bm(a), 0) || "—"}${d.acts.some(bm) ? "m" : ""}</td><td>${side("Left") || side("Right") ? side("Left") + " / " + side("Right") : "—"}</td></tr>`; }).join("");
  } else if (historyKind === "diaper") {
    const pee = a => a.data?.pee ?? /wet/i.test(a.title), poop = a => a.data?.poop ?? /poop/i.test(a.title);
    const colour = a => a.data?.colour || (a.details || "").match(/Diaper colour:\s*([^·]+?)\s*(?:·|$)/)?.[1];
    const colours = {}; acts.filter(colour).forEach(a => { colours[colour(a)] = (colours[colour(a)] || 0) + 1; });
    stats = [[avgN(per(() => acts.length)), S("diapers_day")], [avgN(per(() => acts.filter(pee).length)), S("wet_day")], [avgN(per(() => acts.filter(poop).length)), S("poop_day")], [acts.length, S("total")]];
    head = th("day", "total", "wet", "poop", "colours");
    rows = days.slice().reverse().map(d => `<tr class="${d.acts.length ? "" : "empty-day"}" onclick="pickDay(${+d.date})"><td>${dl(d.date)}</td><td>${d.acts.length || "—"}</td><td>${d.acts.filter(pee).length || "—"}</td><td>${d.acts.filter(poop).length || "—"}</td><td>${[...new Set(d.acts.map(colour).filter(Boolean))].join(", ") || "—"}</td></tr>`).join("");
    if (Object.keys(colours).length) extra = `<p class="small rt-note"><b>${HT("routine_h_stool_label")}</b> ${Object.entries(colours).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${esc(c)} (${n})`).join(", ")}. ${HT("routine_h_stool_ask")}</p>`;
  } else if (historyKind === "sleep") {
    const tot = list => list.reduce((s, a) => s + minOf(a), 0);
    stats = [[hrs(per(() => tot(acts))), S("sleep_day")], [hrs(per(() => tot(acts.filter(a => !isNight(a))))), S("naps_day")], [hrs(per(() => tot(acts.filter(isNight)))), S("night_day")], [avgN(per(() => acts.filter(a => !isNight(a)).length)), S("naps_count")]];
    head = th("day", "total", "naps", "night");
    rows = days.slice().reverse().map(d => { const naps = d.acts.filter(a => !isNight(a)); return `<tr class="${d.acts.length ? "" : "empty-day"}" onclick="pickDay(${+d.date})"><td>${dl(d.date)}</td><td>${hrs(tot(d.acts))}</td><td>${naps.length ? `${hrs(tot(naps))} · ${naps.length}×` : "—"}</td><td>${hrs(tot(d.acts.filter(isNight)))}</td></tr>`; }).join("");
    if (historyDays >= 14) { const wk = (a, b) => tot(acts.filter(x => { const t = (Date.now() - new Date(x.occurred_at)) / 86400000; return t >= a && t < b; })) / 7;
      extra = `<p class="small rt-note"><b>${HT("routine_h_week_label")}</b> ${HT("routine_h_week", { a: hrs(wk(0, 7)), b: hrs(wk(7, 14)) })}</p>`; }
  } else if (historyKind === "food") {
    const meals = a => (a.data?.foods || foodsIn((a.details || "").match(/Foods:\s*([^·]+)/)?.[1])), water = a => a.data?.water_ml ?? Number((a.details || "").match(/Water:\s*(\d+)/)?.[1] || 0);
    const rx = a => a.data?.reaction || (a.details || "").match(/Reaction:\s*([^·]+?)\s*(?:·|$)/)?.[1];
    const fresh = foods.filter(f => f.first_tried_at && new Date(f.first_tried_at) >= from);
    stats = [[avgN(per(() => acts.filter(a => meals(a).length).length)), S("meals_day")], [Math.round(per(() => acts.reduce((s2, a) => s2 + water(a), 0))) + "<em>ml</em>", S("water_day")],
      [fresh.length, HT("routine_s_new_foods", { n: historyDays })], [foods.filter(f => f.times > 0).length, S("foods_tried")]];
    head = th("day", "meals", "foods", "water");
    rows = days.slice().reverse().map(d => `<tr class="${d.acts.length ? "" : "empty-day"}" onclick="pickDay(${+d.date})"><td>${dl(d.date)}</td><td>${d.acts.filter(a => meals(a).length).length || "—"}</td><td class="wrap">${esc([...new Set(d.acts.flatMap(meals))].join(", ")) || "—"}${d.acts.some(a => rx(a) && rx(a) !== "None") ? " ⚠️" : ""}</td><td>${d.acts.reduce((s2, a) => s2 + water(a), 0) || "—"}${d.acts.some(water) ? " ml" : ""}</td></tr>`).join("");
    extra = foodListHTML(foods);
  } else if (historyKind === "potty") {
    const ok = a => a.data?.success ?? /in potty/i.test(a.title), acc = a => a.data?.accident ?? /accident/i.test(a.title);
    const tries = acts.length;
    stats = [[avgN(per(() => acts.filter(ok).length)), S("potty_day")], [avgN(per(() => acts.filter(acc).length)), S("accidents_day")], [tries, S("potty_entries")], [acts.filter(a => a.data?.self_initiated).length, S("asked")]];
    head = th("day", "in_potty", "tries", "accidents");
    rows = days.slice().reverse().map(d => `<tr class="${d.acts.length ? "" : "empty-day"}" onclick="pickDay(${+d.date})"><td>${dl(d.date)}</td><td>${d.acts.filter(ok).length || "—"}</td><td>${d.acts.length || "—"}</td><td>${d.acts.filter(acc).length || "—"}</td></tr>`).join("");
  } else if (historyKind === "medicine") {
    const given = a => !/Medicine status:\s*Skipped/i.test(a.details || ""), names = {}; acts.forEach(a => { names[a.title] = (names[a.title] || 0) + (given(a) ? 1 : 0); });
    stats = [[avgN(per(() => acts.filter(given).length)), S("doses_day")], [acts.filter(given).length, S("given")], [acts.filter(a => !given(a)).length, S("skipped")], [Object.keys(names).length, S("medicines")]];
    head = th("day", "doses");
    rows = days.slice().reverse().map(d => `<tr class="${d.acts.length ? "" : "empty-day"}" onclick="pickDay(${+d.date})"><td>${dl(d.date)}</td><td class="wrap">${d.acts.map(a => `${esc(recTitle(a.title))} ${fmtTime(a.occurred_at)}${given(a) ? "" : " " + HT("routine_h_skipped")}`).join(", ") || "—"}</td></tr>`).join("");
    if (Object.keys(names).length) extra = `<p class="small rt-note"><b>${HT("routine_h_over_label", { n: historyDays })}</b> ${Object.entries(names).map(([k, n]) => `${esc(k)} ${n}×`).join(", ")}</p>`;
  } else {
    const byName = {}; acts.forEach(a => { const k = a.kind === "bath" ? HT("routine_h_bath") : (a.data?.activity || a.title); (byName[k] = byName[k] || { n: 0, m: 0 }); byName[k].n++; byName[k].m += minOf(a); });
    stats = [[avgN(per(() => acts.length)), S("acts_day")], [hrs(per(() => acts.reduce((s, a) => s + minOf(a), 0))), S("active_day")], [Object.keys(byName).length, S("kinds")], [acts.length, S("total")]];
    head = th("day", "activities");
    rows = days.slice().reverse().map(d => `<tr class="${d.acts.length ? "" : "empty-day"}" onclick="pickDay(${+d.date})"><td>${dl(d.date)}</td><td class="wrap">${d.acts.map(a => esc(a.kind === "bath" ? HT("routine_h_bath") : recTitle(a.title)) + (minOf(a) ? ` ${minOf(a)}m` : "")).join(", ") || "—"}</td></tr>`).join("");
    if (Object.keys(byName).length) extra = `<p class="small rt-note"><b>${HT("routine_h_over_label", { n: historyDays })}</b> ${Object.entries(byName).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `${esc(recTitle(k))} ${v.n}×${v.m ? ` (${HT("routine_h_min", { n: v.m })})` : ""}`).join(", ")}</p>`;
  }
  const kindChips = [["feeding", "🍼", "feeding"], ["food", "🥣", "food"], ["diaper", "🧷", "diapers"], ["potty", "🚽", "potty"], ["sleep", "🌙", "sleep"], ["medicine", "💊", "medicine"], ["activity", "🧸", "activities"]].filter(([k]) => k === historyKind || k === "medicine" || kindForAge(k));
  const whoChips = members.length > 1 ? `<div class="chips hist-who" role="group" aria-label="${esc(HT("routine_h_logged_by"))}"><span class="small muted">${HT("routine_h_logged_by")}</span>${[["all", HT("routine_h_both")], ...members.map(m => [m.user_id, whoRole(m.user_id)])].map(([k, l]) => `<button class="chip small-chip${historyWho === k ? " on" : ""}" aria-pressed="${historyWho === k}" onclick="setHistory(null, null, '${k}')">${esc(l)}</button>`).join("")}</div>` : "";
  // Icons with a small name in one row (it used to scroll sideways). Filters for a table: line icons, not 3D objects.
  app.innerHTML = routineShell("history", routineHead() + `<div class="hist-kinds icon-filters${kindChips.length > 4 ? " rt-many" : ""}" role="tablist" aria-label="${esc(HT("routine_h_kinds_label"))}" style="--n:${kindChips.length}">${kindChips.map(([k, i, key]) => `<button role="tab" class="ifilter${historyKind === k ? " on" : ""}" aria-selected="${historyKind === k}" onclick="setHistory('${k}')"><span class="mf-i" aria-hidden="true">${i}</span><span>${HT("routine_h_" + key)}</span></button>`).join("")}</div>
    <div class="rt-filters"><div class="chips hist-days" role="group">${[7, 14, 30].map(n => `<button class="chip small-chip${historyDays === n ? " on" : ""}" aria-pressed="${historyDays === n}" onclick="setHistory(null, ${n})">${HT("routine_h_days", { n })}</button>`).join("")}</div>${whoChips}</div>
    <div class="card rt-hist-card"><div class="stat-grid">${stats.map(([v, l]) => `<div><strong>${v}</strong><small>${l}</small></div>`).join("")}</div>
      <p class="small muted">${HTn("routine_h_avg_note", logged.length)}</p>
      <div class="table-wrap"><table class="sum-table hist-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${extra}</div>`);
}

let logFilter = "all";
window.setLogFilter = k => { logFilter = k; animateNext = false; haptic(5); renderDayLog(); };
// Audit A-12: the day log stays readable offline from what this phone already has (the day as last loaded, Today's copy,
// the recent entries Home keeps, and unsent entries), with a line saying it may be incomplete.
const dayLogCopy = {};
function dayLogOffline(from, to) {
  const key = baby.id + "|" + +from, inDay = a => new Date(a.occurred_at) >= from && new Date(a.occurred_at) < to;
  if (dayLogCopy[key]) return dayLogCopy[key];
  const hc = homeCache?.key === homeKey() ? homeCache : null, rows = new Map();
  [...(hc?.res?.[0]?.data || []), ...(hc?.res?.[1]?.data || [])].filter(a => a.baby_id === baby.id && inDay(a)).forEach(a => rows.set(a.id, a));
  return rows.size || pendingRows().some(inDay) ? [...rows.values()].sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at)) : null;
}
async function renderDayLog() {
  const from = startOfDay(viewDate), to = new Date(from); to.setDate(to.getDate() + 1);
  const vt = viewToken(), cid = baby.id;
  let { data, error } = await supabaseClient.from("activities").select("*").eq("baby_id", cid).gte("occurred_at", from.toISOString()).lt("occurred_at", to.toISOString()).order("occurred_at", { ascending: false }).limit(300);
  if (viewStale(vt)) return;   // CS-02: another child (or screen) was chosen while this loaded: never painted, never kept as this child's copy
  data = data && data.filter(a => a.baby_id === cid);
  let offlineCopy = false;
  if (error && (isNetworkError(error) || isOffline())) {
    setNetDown(true); data = dayLogOffline(from, to);
    if (!data) return renderNeedsNet(HT("routine_title"));
    error = null; offlineCopy = true;
  }
  if (error) { toast(error.message); return; }
  if (!offlineCopy) dayLogCopy[cid + "|" + +from] = data || [];
  const dayActs = mergePending(data || [], a => new Date(a.occurred_at) >= from && new Date(a.occurred_at) < to); dayActs.forEach(a => { actsById[a.id] = a; });
  const isToday = +from === +startOfDay(new Date()), sum = dailySummaryFor(dayActs, isToday ? Date.now() : +to);
  const groups = { feeding: ["feeding"], sleep: ["sleep"], diaper: ["diaper"], medicine: ["medicine"] };
  const shown = logFilter === "all" ? dayActs : dayActs.filter(a => (groups[logFilter] || []).includes(a.kind));
  const fchip = (k, tone, label) => `<button class="chip f-${k}${logFilter === k ? " on" : ""}${tone ? " tone-" + tone : ""}" onclick="setLogFilter('${k}')" aria-pressed="${logFilter === k}">${label}</button>`;
  const feeds = sum.ml ? HTn("routine_f_feeds_ml", sum.feeds, { ml: sum.ml }) : HTn("routine_f_feeds", sum.feeds);
  let html = routineHead() + `<div class="day-bar"><div class="section-head tight-top"><button class="day-title" onclick="openCalendar()" aria-label="${esc(HT("routine_pick_date"))}">${dayLabel(from)} <span aria-hidden="true">▾</span></button><div class="day-nav">
      <button class="icon-btn sm" onclick="openCalendar()" aria-label="${esc(HT("routine_calendar"))}">${SVG.cal}</button>
      <button class="icon-btn sm" onclick="shiftDay(-1)" aria-label="${esc(HT("routine_prev_day"))}">${SVG.left}</button>
      <button class="icon-btn sm" onclick="shiftDay(1)" aria-label="${esc(HT("routine_next_day"))}" ${isToday ? "disabled" : ""}>${SVG.right}</button></div></div>
    ${weekStrip(from)}</div>
    <div class="day-sum chips" role="group" aria-label="${esc(HT("routine_totals_label"))}">${fchip("all", "", HT("routine_f_all", { n: dayActs.filter(a => !a.in_progress).length }))}${fchip("feeding", "pink", `🍼 ${feeds}`)}${fchip("sleep", "lilac", `🌙 ${hrs(sum.sleepMin)}`)}${fchip("diaper", "blue", `🧷 ${HT("routine_f_diaper", { wet: sum.wet, poop: sum.poop })}`)}${fchip("medicine", "butter", `💊 ${sum.meds}`)}</div>
    <section class="timeline">`;
  // A day with no entry says only that nothing was logged (records, not care).
  if (offlineCopy) html += `<p class="small muted day-offline">${HT("log_day_offline")}</p>`;
  html += shown.length ? shown.map(timelineRow).join("") : dayActs.length ? `<div class="empty small rt-empty-filter"><span aria-hidden="true">🔎</span><span>${HT("routine_none_" + logFilter)}</span> <button class="text-link" onclick="setLogFilter('all')">${HT("routine_show_all")}</button></div>` : `<div class="empty small kb-empty">${KB_BOO_EMPTY}${isToday ? `<strong>${HT("routine_empty_today")}</strong><span>${HT("routine_empty_today_hint")}</span>` : `<strong>${HT("routine_empty_day")}</strong>`}</div>`;
  app.innerHTML = routineShell("log", html + `</section>`);
}

let quickPresets = [];
let lastQuick = { key: "", at: 0 };
// NU-11 (child context contract): a one-tap or timer tap on Today acts for the child Today was DRAWN for. If the
// workspace moved the screen to another child before it redrew, the tap is refused and the screen repaints (never the twin)
function homeKidMoved() {
  const drawn = currentTab === "home" ? document.getElementById("home-kid")?.dataset.kid : null;
  if (!drawn || drawn === baby?.id) return false;
  toast(HT("ctx_child_changed", { name: familyKids.find(k => k.id === drawn)?.name || "" }), 6000); renderApp(); return true;
}
window.quickSave = async i => {
  if (viewOnly()) return;   // viewers see, never add (journey J-03)
  if (homeKidMoved()) return;
  const q = quickPresets[i]; if (!q) return;
  // A second tap on the same one-tap button within 1.5 s is a double tap, not a second diaper (K-003).
  const key = baby.id + "|" + q.kind + "|" + q.title + "|" + q.details;   // per child: Wet for one twin, then Wet for the other, is two entries
  if (lastQuick.key === key && Date.now() - lastQuick.at < 1500) { haptic(4); return; }
  lastQuick = { key, at: Date.now() };
  const data = actInsertFast({ family_id: familyId, baby_id: kidFor(bindChild()), kind: q.kind, title: q.title, details: q.details, occurred_at: new Date().toISOString() });
  homeAddLocal(data); haptic(10);
  viewDate = startOfDay(new Date()); if (currentTab === "home") { if (homeCache) paintHome(homeCache); else renderHome(); }
  booMoment(q.kind);
  // A mistaken one-handed tap is undone in one tap (10 s), not five: the toast names what was saved and offers Undo.
  const undo = { label: HT("home_undo_stop"), run: async () => {   // NCA-09: "Undo", the same word as after a timer stop
    await actDeleteFast(data.id); if (currentTab === "home") { if (homeCache) paintHome(homeCache); else renderHome(); } toast(HT("undone")); } };
  const also = alsoForAction(data);
  toast(HT("home_saved_title", { title: recTitle(q.title) }) + (manyKids() ? ` · ${familyKids.find(k => k.id === data.baby_id)?.name || ""}` : ""), also ? [undo, also] : undo);
};
/* ---------- calendar day picker ---------- */
let calMonth = null;
window.openCalendar = async (delta = 0) => {
  if (!calMonth || !delta) calMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  if (delta) calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + delta, 1);
  const first = calMonth, next = new Date(first.getFullYear(), first.getMonth() + 1, 1), today = startOfDay(new Date());
  const dob = baby.date_of_birth ? new Date(baby.date_of_birth + "T00:00:00") : null;
  const { data } = await supabaseClient.from("activities").select("kind,occurred_at").eq("baby_id", baby.id).gte("occurred_at", first.toISOString()).lt("occurred_at", next.toISOString()).limit(5000);
  const byDay = {};
  (data || []).forEach(a => { const d = new Date(a.occurred_at).getDate(); (byDay[d] = byDay[d] || new Set()).add(a.kind); });
  const lead = (first.getDay() + 6) % 7, days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<span></span>`);
  for (let d = 1; d <= days; d++) {
    const date = new Date(first.getFullYear(), first.getMonth(), d), kinds = byDay[d];
    const future = date > today, beforeBirth = dob && date < startOfDay(dob);
    const cls = ["cal-day", +date === +today ? "today" : "", +date === +startOfDay(viewDate) ? "sel" : "", kinds ? "has" : ""].join(" ");
    const dots = kinds ? ["feeding", "diaper", "sleep"].filter(k => kinds.has(k)).map(k => `<i class="dot-${KINDS[k].tone}"></i>`).join("") || `<i class="dot-butter"></i>` : "";
    const dname = date.toLocaleDateString(DL(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    cells.push(`<button class="${cls}" ${future || beforeBirth ? "disabled" : ""}${+date === +startOfDay(viewDate) ? ' aria-current="date"' : ""} onclick="pickDay(${+date})" aria-label="${esc(kinds ? HT("routine_cal_day_has", { date: dname }) : dname)}">${d}<span class="cal-dots" aria-hidden="true">${dots}</span></button>`);
  }
  const canNext = next <= today, canPrev = !dob || first > dob;
  openSheet(`<div class="kb-routine rt-cal"><div class="sheet-head"><h2>${first.toLocaleDateString(DL(), { month: "long", year: "numeric" })}</h2><div class="day-nav">
      <button class="icon-btn sm" onclick="openCalendar(-1)" aria-label="${esc(HT("routine_prev_month"))}" ${canPrev ? "" : "disabled"}>${SVG.left}</button>
      <button class="icon-btn sm" onclick="openCalendar(1)" aria-label="${esc(HT("routine_next_month"))}" ${canNext ? "" : "disabled"}>${SVG.right}</button></div></div>
    <div class="cal-grid">${HT("routine_cal_week").split(",").map(d => `<b aria-hidden="true">${d}</b>`).join("")}${cells.join("")}</div>
    <div class="cal-legend"><span><i class="dot-pink"></i>${HT("routine_cal_feed")}</span><span><i class="dot-blue"></i>${HT("routine_cal_diaper")}</span><span><i class="dot-lilac"></i>${HT("routine_cal_sleep")}</span><span><i class="dot-butter"></i>${HT("routine_cal_other")}</span></div>
    <button class="secondary wide" onclick="pickDay(${+today})">${HT("routine_go_today")}</button></div>`, HT("routine_pick_date"));
};
window.pickDay = ms => { viewDate = startOfDay(new Date(ms)); closeSheet(); routineTab = "log"; currentTab = "routine"; renderApp(); };

/* ---------- Memories ---------- */
function ageAt(at) {
  if (!baby.date_of_birth) return "";
  const days = Math.max(0, Math.floor((startOfDay(new Date(at)) - new Date(baby.date_of_birth + "T00:00:00")) / 86400000));
  const months = calMonths(baby.date_of_birth, at instanceof Date ? at : new Date(at), days);
  return ageWordsHi(days, months);   // one rule and one set of strings in both languages (B-14)
}

window.shiftDay = n => {
  const d = new Date(viewDate); d.setDate(d.getDate() + n);
  if (d > new Date()) return;
  viewDate = startOfDay(d); routineTab = "log"; currentTab = "routine"; renderApp();
};

/* ---------- live timers ---------- */
// Only one timer of each kind can run: a second tap (or the other parent) opens the running one instead.
const stoppedIds = new Set();
// the LAST queued change of a timer decides (a stop can be followed by a continued feed or an undo, NU-07 / NU-10)
const stoppedLocally = id => stoppedIds.has(id) || outboxRead().filter(r => r.op === "update" && r.id === id && r.patch && "in_progress" in r.patch).pop()?.patch.in_progress === false;
const runningTimer = kind => [...(homeCache?.res?.[2]?.data || []), ...Object.values(actsById), ...pendingRows()].find(a => a && a.baby_id === baby?.id && a.kind === kind && (actsById[a.id] || a).in_progress && !stoppedLocally(a.id));
let timerStarting = false;
window.startTimer = async (kind, side = "") => {
  if (viewOnly()) return;
  if (homeKidMoved()) return;
  // CS-04 (child context contract): the child and the start time are those of the tap, not of when the server check
  // below answers (a switch to the twin meanwhile never moves the timer to the twin)
  const ctx = bindChild(), now = new Date();
  const already = runningTimer(kind);
  if (already) { toast(HT(kind === "sleep" ? "home_sleep_running" : "home_feed_running")); openEntry(already.id); return; }
  // a double tap guard per child and kind: starting one twin's sleep and then the other's at once is two timers
  const tKey = ctx.childId + "|" + kind; if (timerStarting === tKey) return;
  timerStarting = tKey; setTimeout(() => { if (timerStarting === tKey) timerStarting = false; }, 1500);
  // Check the database too (the other parent may have started one on their phone).
  try { const { data: live } = await supabaseClient.from("activities").select("*").eq("baby_id", ctx.childId).eq("kind", kind).eq("in_progress", true).limit(1); if (live?.[0] && !stoppedLocally(live[0].id)) { actsById[live[0].id] = live[0]; homePatch(live[0].id, live[0]); toast(HT(kind === "sleep" ? "home_sleep_running" : "home_feed_running")); renderApp(); if (baby?.id === ctx.childId) openEntry(live[0].id); return; } } catch { }
  if (!childStillOk(ctx, { current: false })) return;   // no longer in this person's care: nothing started
  timerTapAt = Date.now();
  if (kind === "feeding" && side) {
    const prev = Object.values(actsById).filter(a => a && a.kind === "feeding" && a.baby_id === ctx.childId && /breast/i.test(a.title || "") && !a.in_progress && a.ended_at
      && now - new Date(a.ended_at) >= 0 && now - new Date(a.ended_at) <= 120000 && lastSideOf(a) && lastSideOf(a) !== "Both" && lastSideOf(a) !== side).sort((x, y) => new Date(y.ended_at) - new Date(x.ended_at))[0];
    if (prev) { continueFeed(prev, side); return; }
  }
  const h = now.getHours(), moved = baby?.id !== ctx.childId;
  const title = kind === "sleep" ? (h >= 19 || h < 6 ? "Night sleep" : "Nap") : "Breastfeeding";
  // Through the outbox, like any new entry: it starts at once, with or without internet.
  const local = actInsertFast({ family_id: familyId, baby_id: ctx.childId, kind, title, details: side ? `Side: ${side}` : "", occurred_at: now.toISOString(), in_progress: true });
  homePatch(local.id, local);
  const also = kind === "sleep" && !moved && alsoForAction(local), who = manyKids() ? ` · ${ctx.name}` : "";
  if (also) toast(HT("home_sleep_started") + who, also); else if (who) toast(HT(kind === "sleep" ? "home_sleep_started" : "home_feed_started", { side: lv(side) }) + who);
  else if (kind === "sleep") toastK("home_sleep_started"); else toastK("home_feed_started", { side: lv(side) });
  if (kind === "feeding") scheduleLocalReminders();
  renderApp();
};
let timerTapAt = 0;   // NU-08: a second tap within a moment of starting a timer never switches, stops or opens a form
// NCA-01…03: a double tap on a control that the first tap redraws as another one in the same place (Start sleep ↔ Woke up,
// Stop feed → Feed, a Helper Mode tile → its choices) never reaches the new control. Within 900 ms, a tap on a care
// control that replaced the one just tapped (same spot; from the keyboard, the successor focus moved to) is ignored, so an
// accidental second tap never records, starts or stops care. A tap on another control, or after the moment, works as ever.
// Medicine too (medicine-safety audit follow-up): "Given now" redrawn as "Record another dose", a scheduled "Given" redrawn
// as the next dose's "Given", Helper Mode's "Given by you": an accidental second tap never records a second dose. Only a
// control for the SAME medicine replaces it (another medicine's button that moved into the spot is a deliberate tap).
const SWAP_CARE = /\b(startTimer|stopTimer|quickLog|quickSave|switchSide|helperLog|helperSleep|helperWake|helperStep|doseTask|giveNow|helperDose)\b/;
const swapMedKey = b => { const m = /\b(doseTask|giveNow|helperDose)\('([^']+)'/.exec(b?.getAttribute?.("onclick") || ""); if (!m) return null;
  if (m[1] === "giveNow") return "m:" + m[2];
  const t = tasksById[m[2]] || (typeof helperData !== "undefined" && helperData?.doses || []).find(x => x.id === m[2]);
  return !t ? "t:" + m[2] : t.medication_id ? "m:" + t.medication_id : "n:" + medNormName(t.title); };
let swapTap = null, swapKeyAt = 0;
document.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") swapKeyAt = Date.now(); }, true);
document.addEventListener("click", e => {
  const b = e.target?.closest?.("button"); if (!b) return;
  const now = Date.now(), kbd = e.detail === 0 && now - swapKeyAt < 400, pointer = e.detail > 0, p = swapTap;
  const medKey = swapMedKey(b);
  if (p && now - p.at < 900 && b !== p.el && !p.el.isConnected && SWAP_CARE.test(b.getAttribute("onclick") || "") && (!medKey || medKey === p.medKey)
    && (kbd ? p.kbd && !!p.next && b.dataset.kb === p.next : pointer && p.pointer && Math.abs(e.clientX - p.x) < 32 && Math.abs(e.clientY - p.y) < 32)) {
    e.preventDefault(); e.stopImmediatePropagation(); haptic(4); return;
  }
  swapTap = { at: now, el: b, x: e.clientX, y: e.clientY, kbd, pointer, next: b.dataset.kbNext || null, medKey };
}, true);
const sidesText = (segs, side, min) => [...segs, ...(side ? [{ side, min }] : [])].map(x => `${x.side} ${x.min} min`).join(", ");
// The same feed, the other side: the record keeps its start, the sides used and each side's minutes (NU-07)
function feedSwitchDetails(a, next, closingMin) {
  const sides = sideList(a), cur = sides[sides.length - 1], segs = sideSegs(a);
  const used = segs.reduce((t, x) => t + x.min, 0), seg = Math.max(0, closingMin - used);
  const keep = String(a.details || "").split(/\s*·\s*/).filter(x => x && !/^(Side|Sides|Duration):/.test(x));
  return [`Side: ${[...sides, next].join(" → ")}`, ...keep, `Sides: ${sidesText(segs, cur, seg)}`].join(" · ");
}
// The child an entry belongs to, for the child-context check before a write on that entry (still in this family and access)
const entryKidOk = a => childStillOk({ childId: a.baby_id, familyId, name: (familyKids.find(k => k.id === a.baby_id) || {}).name || "" }, { current: false });
window.switchSide = id => {
  if (viewOnly() || (window.event?.type === "click" && Date.now() - timerTapAt < 900)) return;
  const a = actsById[id]; if (!a || !a.in_progress || a.kind !== "feeding") return;
  if (!childStillOk({ childId: a.baby_id, familyId, name: (familyKids.find(k => k.id === a.baby_id) || {}).name || "" }, { current: false })) return;
  const cur = lastSideOf(a), next = cur === "Left" ? "Right" : "Left", mins = Math.max(0, Math.round((Date.now() - new Date(a.occurred_at)) / 60000));
  timerTapAt = Date.now(); haptic(10);
  actUpdateFast(id, { details: feedSwitchDetails(a, next, mins) }, a);
  toast(HT("home_feed_switched", { side: lv(next) })); renderApp();
};
function continueFeed(prev, side) {
  const mins = minOf(prev) || Math.max(1, Math.round((new Date(prev.ended_at) - new Date(prev.occurred_at)) / 60000));
  stoppedIds.delete(prev.id);
  actUpdateFast(prev.id, { in_progress: true, ended_at: null, details: feedSwitchDetails(prev, side, mins) }, prev);
  toast(HT("home_feed_switched", { side: lv(side) })); renderApp();
}
const stoppingIds = new Set();
window.stopTimer = async id => {
  let a = actsById[id];
  if (!a) { const r = await supabaseClient.from("activities").select("*").eq("id", id).single(); a = r.data; }
  if (!a) { if (isOffline()) toast(NEEDS_NET); return; }
  if (stoppingIds.has(id) || stoppedIds.has(id)) return;
  const end = new Date(), secs = (end - new Date(a.occurred_at)) / 1000;
  // CS-09: stopped on another phone meanwhile: that stop (and its duration) is kept, never replaced by a later one here
  if (!outboxRead().some(r => r.id === id) && !isOffline()) {
    stoppingIds.add(id);
    let cur = null; try { cur = (await supabaseClient.from("activities").select("*").eq("id", id).limit(1)).data?.[0] || null; } catch { } finally { stoppingIds.delete(id); }
    if (cur && cur.in_progress === false) { stoppedIds.add(id); actsById[id] = cur; homePatch(id, cur); closeSheet(); toast(HT("log_timer_already_stopped"), 7000); renderApp(); return; }
  }
  // Audit A-20: started and stopped within 15 seconds is most likely a mistaken tap. Ask, and discard unless kept
  // (closing the question also discards), instead of saving a 1-minute feed or sleep.
  if (secs < 15) {
    stoppingIds.add(id);
    let keep; try { keep = await askConfirm(`${HT("log_timer_short_q")}\n\n${HT(Math.round(secs) === 1 ? "log_timer_short_body_1" : "log_timer_short_body", { s: Math.max(0, Math.round(secs)) })}`, { ok: HT("log_timer_keep"), cancel: HT("log_timer_discard"), safe: true, danger: false }); }
    finally { stoppingIds.delete(id); }
    if (!keep && !entryKidOk(a)) return;
    if (!keep) { stoppedIds.add(id); await actDeleteFast(id); closeSheet(); toast(HT("log_timer_discarded")); scheduleLocalReminders(); renderApp(); return; }
  }
  if (!entryKidOk(a)) return;   // child-context contract: after the awaited check / question, before the write
  stoppedIds.add(id);
  const mins = Math.max(1, Math.round((end - new Date(a.occurred_at)) / 60000));
  const multi = a.kind === "feeding" && sideList(a).length > 1, segs = sideSegs(a);
  const keep = String(a.details || "").split(/\s*·\s*/).filter(x => x && !/^(Duration|Sides):/.test(x));
  const details = [...keep, `Duration: ${mins} min`, ...(multi ? [`Sides: ${sidesText(segs, lastSideOf(a), Math.max(0, mins - segs.reduce((t, x) => t + x.min, 0)))}`] : [])].join(" · ");
  const before = { in_progress: true, ended_at: null, details: a.details || "" };
  const merged = actUpdateFast(id, { in_progress: false, ended_at: end.toISOString(), details }, a);   // saved now, synced when online
  // NU-10: a stray "Stop feed" / "Woke up" can be undone for 10 s (the record runs on from its original start)
  closeSheet(); toast(HT("home_saved_min", { n: mins }), { label: HT("home_undo_stop"), run: () => undoStop(id, before, merged) });
  scheduleLocalReminders(); renderApp();
};

function undoStop(id, before, merged) {
  const a = actsById[id] || merged; if (!a || a.in_progress || !entryKidOk(a)) return;
  stoppedIds.delete(id); actUpdateFast(id, before, a); toast(HT("home_stop_undone")); renderApp();
}
/* ---------- edit / delete an entry ---------- */
let entryOpenedAs = null;   // the entry as this sheet showed it (CS-09: a change made on another phone meanwhile is asked about)
window.openEntry = id => {
  const a = actsById[id]; if (!a) return;
  entryOpenedAs = { id, title: a.title, details: a.details, occurred_at: a.occurred_at };
  const K = kindOfAct(a), photo = photoPath(a.details);
  openSheet(`<div class="sheet-head"><div class="sheet-title"><span class="t-icon tone-${K.tone}">${K.icon}</span><div><h2>${esc(a.title ? recTitle(a.title) : KINDS[a.kind] ? HT("k_" + a.kind) : K.label)}</h2><small>${byWho(a) ? esc(HT("log_e_by", { time: fmtL(a.occurred_at), who: whoL(byWho(a)) })) : fmtL(a.occurred_at)}</small></div></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("common_close")}">×</button></div>
    ${a.in_progress ? `<div class="timer-big"><b data-since="${new Date(a.occurred_at).getTime()}">${clock(Date.now() - new Date(a.occurred_at))}</b><button class="primary wide" onclick="stopTimer('${a.id}')">${HT("log_stop_save")}</button></div>` : ""}
    ${photo ? `<div class="sheet-photo" data-photo="${esc(photo)}"></div>` : ""}
    ${a.kind === "note" ? `<input id="e-title" type="hidden" value="${esc(a.title || "")}">` : a.kind === "medicine" ? `<div class="field"><label for="e-title">${HT("log_e_title")}</label><input id="e-title" value="${esc(a.title || "")}" readonly aria-readonly="true" aria-describedby="e-title-note"><small class="muted" id="e-title-note">${HT("med_e_name_locked")}</small></div>` : `<div class="field"><label for="e-title">${HT("log_e_title")}</label><input id="e-title" value="${esc(a.title || "")}"></div>`}
    ${entryFieldsHTML(stripPhoto(a.details))}
    <div class="field"><label for="e-time">${HT(a.kind === "sleep" ? "log_fell_asleep_at" : ["feeding", "activity"].includes(a.kind) ? "log_started_at" : "when")}</label><input id="e-time" type="datetime-local" value="${localDateTime(a.occurred_at)}">${a.kind === "sleep" && minOf(a) ? `<small class="muted">${HT("log_range", { label: HT("sleep"), start: fmtTime(a.occurred_at), end: fmtTime(sleepEnd(a)) })}</small>` : ""}</div>
    <div class="sheet-actions entry-actions"><button class="danger" onclick="deleteEntry('${a.id}')" aria-label="${HT("log_delete_entry")}">${SVG.trash} ${HT("common_delete")}</button><button class="primary" onclick="saveEntry('${a.id}')" aria-label="${HT("log_save_changes")}">${HT("log_e_save")}</button></div>`, HT("log_edit_entry"));
  if (a.kind === "medicine") medStatusSelect(a);
  if (isViewer()) {   // viewers can look, not change (journey J-04)
    const sh = document.querySelector("#sheet .sheet");
    sh?.querySelectorAll("input, textarea, select").forEach(e => e.disabled = true);
    sh?.querySelectorAll(".entry-actions, .timer-big button").forEach(e => e.remove());
    sh?.insertAdjacentHTML("beforeend", `<p class="small muted">${HT("log_viewer_note")}</p>`);
  }
  paintPhotos();
};
// The edit sheet shows each "Label: value" part of an entry as its own field (Amount, Side, Duration…), instead of
// one raw text box where "Amount: 5000 ml" had to be retyped in exactly that form. Saving joins them back the
// same way, so totals and charts keep reading them.
const ENTRY_UNITS = { Amount: "ml", Water: "ml" };
// The labels inside a saved entry ("Amount: 60 ml") stay English in the record; the edit sheet shows them translated.
const ENTRY_LABELS = Object.fromEntries(["Side", "Amount", "Duration", "Burped", "Diaper colour", "Consistency", "Medicine status", "Dose", "Health detail", "Measurement", "Vaccine status", "Measured", "Foods", "Liked", "Reaction", "Water", "Prompt"]
  .map(k => [k, "log_f_" + k.toLowerCase().replace(/[^a-z]+/g, "_")]));
function entryFieldsHTML(details) {
  const parts = String(details || "").split(/\s*·\s*/).filter(Boolean), pairs = [], free = [];
  parts.forEach(p => { const m = p.match(/^([A-Z][A-Za-z ]{1,24}):\s*(.*)$/); if (m && !pairs.some(x => x[0] === m[1])) pairs.push([m[1], m[2]]); else free.push(p); });
  return `<div class="entry-parts">${pairs.map(([k, v], i) => { const u = ENTRY_UNITS[k], num = u && new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*${u}$`, "i").exec(v);
      return `<div class="field"><label for="ep-${i}">${esc(ENTRY_LABELS[k] ? HT(ENTRY_LABELS[k]) : k)}</label>${num ? `<div class="unit-row"><input id="ep-${i}" class="e-part" data-label="${esc(k)}" data-unit="${u}" type="number" inputmode="decimal" min="0" value="${esc(num[1])}"><span class="unit-tag">${u}</span></div>` : `<input id="ep-${i}" class="e-part" data-label="${esc(k)}" value="${esc(v)}">`}</div>`; }).join("")}
    ${free.length ? "" : `<button type="button" class="text-link add-details" onclick="this.hidden=true;const f=this.nextElementSibling;f.hidden=false;f.querySelector('textarea').focus()">${HT(pairs.length ? "log_add_a_note" : "log_add_details")}</button>`}
    <div class="field"${free.length ? "" : " hidden"}><label for="e-details">${HT(pairs.length ? "log_e_note" : "log_e_details")}</label><textarea id="e-details" rows="2">${esc(free.join(" · "))}</textarea></div></div>`;
}
function entryDetailsFromForm() {
  const parts = [...document.querySelectorAll(".e-part")].map(i => { const v = i.value.trim(); return v ? `${i.dataset.label}: ${v}${i.dataset.unit ? " " + i.dataset.unit : ""}` : ""; }).filter(Boolean);
  const note = document.getElementById("e-details")?.value.trim(); if (note) parts.push(note);
  return parts.join(" · ");
}
window.saveEntry = async id => {
  if (actsById[id]?.kind === "medicine") return saveMedEntry(id);
  const a = actsById[id], title = document.getElementById("e-title").value.trim(), time = document.getElementById("e-time").value;
  if (!title || !time) { toast(HT("log_need_title_time")); return; }
  if (isFuture(time) && !(a?.kind === "vaccine" && !/Vaccine status:\s*Given/i.test(a?.details || ""))) { toast(HT("log_future")); return; }
  // Audit A-23: the same checks as a new entry (date after the birth, amounts above 0, a plausible measurement with a
  // unit that fits it, a readable temperature).
  const kid = familyKids.find(k => k.id === a?.baby_id) || baby;
  if (beforeBirth(time, kid)) { toast(HT("log_before_birth", { name: kid?.name || "" })); return; }
  const photo = photoPath(a?.details);
  const partEl = l => document.querySelector(`.e-part[data-label="${l}"]`);
  for (const l of ["Amount", "Water"]) { const el = partEl(l); if (el && (a?.kind !== "food" || l === "Water" || el.dataset.unit) && (n => isFinite(n) && n <= 0)(parseFloat(el.value.trim().replace(/\s*ml$/i, "").replace(",", ".")))) { toast(HT("log_amount_positive")); el.focus(); return; } }
  if (a?.kind === "growth" && partEl("Measurement")) {
    const el = partEl("Measurement"), raw = el.value.trim().replace(",", "."), m = raw.match(/^(\d+(?:\.\d+)?)\s*(kg|g|cm|mm)?$/i);
    const type = /head/i.test(title) ? "Head circumference" : /height|length/i.test(title) ? "Height" : /weight/i.test(title) ? "Weight" : null;
    if (!m) { toast(HT("log_growth_number")); el.focus(); return; }
    const unit = (m[2] || (type ? growthUnitsFor(type)[0] : "")).toLowerCase(), value = Number(m[1]);
    if (!(value > 0)) { toast(HT("log_growth_positive")); el.focus(); return; }
    if (type && !growthUnitsFor(type).includes(unit) && !(type !== "Weight" && unit === "mm")) { toast(HT("log_growth_unit", { units: growthUnitsFor(type).join(" / ") })); el.focus(); return; }
    if (type) {
      const was = baby; baby = kid || baby;
      let warn = ""; try { warn = await growthLooksWrong(type, value, unit, new Date(time)); } finally { baby = was; }
      if (warn && !await askConfirm(`${HT("common_is_right")}\n\n${warn}`, { ok: HT("common_save_anyway"), cancel: HT("common_go_back"), danger: false })) return;
    }
    el.value = `${value} ${unit}`.trim();
  }
  const durEl = partEl("Duration");
  if (durEl && durEl.value.trim() && !(m => m && Number(m[1]) > 0)(durEl.value.trim().match(/^(\d+(?:\.\d+)?)\+?\s*(min|mins|minutes|hours?|hrs?)$/i))) { toast(HT("log_duration_bad")); durEl.focus(); return; }
  if (isTempEntry({ kind: a?.kind, title }) && partEl("Health detail") && tempC(partEl("Health detail").value) === null) { toast(HT("log_temp_bad_c")); partEl("Health detail").focus(); return; }
  const text = entryDetailsFromForm();
  if (a?.kind === "feeding" && !(await feedAmountOk(mlFrom(text) || 0))) return;
  const details = [text, photo ? `Photo: ${photo}` : ""].filter(Boolean).join(" · ");
  const patch = { title, details, occurred_at: new Date(time).toISOString() };
  // Child context contract: the entry's own child, checked after the questions above, right before the change is sent
  if (!a || !childStillOk({ childId: a.baby_id, familyId, name: kid?.name || "" }, { current: false })) return;
  const done = (queued = false) => { if (["feeding", "diaper"].includes(a.kind)) scheduleLocalReminders(); closeSheet(); toast(HT(queued && isOffline() ? "log_entry_updated_offline" : "log_entry_updated")); renderApp(); };
  // CS-05: the entry hasn't reached the server yet: the change is queued right after it (actUpdateFast waits for the
  // insert), so the resend can never bring back the old values. CS-11: the same when there's no connection.
  if (outboxRead().some(r => !r.op && r.id === id) || (isOffline() && OFFLINE_KINDS.includes(a.kind))) { actUpdateFast(id, patch, a); done(true); return; }
  // CS-09: changed on another phone since this sheet opened: ask before replacing that version
  if (entryOpenedAs?.id === id) {
    const { data: now } = await supabaseClient.from("activities").select("title,details,occurred_at").eq("id", id).limit(1).then(r => r, () => ({}));
    const cur = now?.[0], was = entryOpenedAs;
    if (cur && (cur.title !== was.title || (cur.details || "") !== (was.details || "") || +new Date(cur.occurred_at) !== +new Date(was.occurred_at))
      && !await askConfirm(`${HT("log_edit_conflict_q")}\n\n${HT("log_edit_conflict_body", { title: recTitle(cur.title || "") })}`, { ok: HT("log_edit_conflict_ok"), cancel: HT("common_go_back"), danger: false })) return;
  }
  const { error, missing } = await actUpdate(id, patch, a);
  if (error && (isNetworkError(error) || isOffline()) && OFFLINE_KINDS.includes(a.kind)) { actUpdateFast(id, patch, a); done(true); return; }   // CS-11
  if (error) { toast(isNetworkError(error) ? NEEDS_NET : refusalText(error), 6000); return; }
  // CS-05: no row changed (not on the server, or no longer there): never reported as saved; the change is kept under
  // "Needs attention" through the outbox, where the parent can send it again or discard it.
  if (missing) { actUpdateFast(id, patch, a); closeSheet(); toast(HT("log_entry_not_found"), 9000); renderApp(); return; }
  done();
};
// Medicine records (matrix rows 17–18, MED-05): the medicine's name is read-only (remove the record and record the right
// medicine instead); whether and when it was given changes through amend_medicine_entry, which runs the same check as a
// new dose (one question) and keeps the old version with the server; a note-only change keeps every link of the record.
const medStatusOf = a => String(a?.data?.prn ?? "") === "true" ? "As needed" : (a?.data?.status || (String(a?.details || "").match(/^Medicine status: (Given|Skipped|As needed)/) || [])[1] || "");
function medStatusSelect(a) {
  const el = document.querySelector('#sheet .e-part[data-label="Medicine status"]'), cur = medStatusOf(a); if (!el) return;
  const sel = document.createElement("select"); sel.id = el.id; sel.className = "e-part"; sel.dataset.label = "Medicine status";
  sel.innerHTML = [["Given", "log_dv_given"], ["Skipped", "log_c_skipped"], ["As needed", "log_c_as_needed"]].map(([v, k]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(HT(k))}</option>`).join("");
  el.replaceWith(sel);
}
async function saveMedEntry(id) {
  const a = actsById[id], time = document.getElementById("e-time")?.value; if (!a) return;
  if (!time) { toast(HT("log_need_title_time")); return; }
  if (isFuture(time)) { toast(HT("log_future")); return; }
  const kid = familyKids.find(k => k.id === a.baby_id) || baby;
  if (beforeBirth(time, kid)) { toast(HT("log_before_birth", { name: kid?.name || "" })); return; }
  const was = medStatusOf(a), now = document.querySelector('#sheet .e-part[data-label="Medicine status"]')?.value || was;
  const statusChanged = !!was && now !== was, timeChanged = localDateTime(a.occurred_at) !== time, newAt = new Date(time).toISOString();
  const photo = photoPath(a.details), restOf = d => String(d || "").split(/\s*·\s*/).filter(p => p && !/^Medicine status:/.test(p) && !/^Photo:/.test(p)).join(" · ");
  const rest = restOf(entryDetailsFromForm()), textChanged = rest !== restOf(a.details);
  if (!statusChanged && !timeChanged && !textChanged) { closeSheet(); return; }
  if (!childStillOk({ childId: a.baby_id, familyId, name: kid?.name || "" }, { current: false })) return;
  const word = st => st === "As needed" && !/^Medicine status: As needed/.test(a.details || "") ? "Given" : st;
  const detailsFor = st => ["Medicine status: " + word(st), rest, photo ? `Photo: ${photo}` : ""].filter(Boolean).join(" · ");
  // still only on this phone (never reached the server): the queued attempt itself changes, and is checked when it's sent
  const q = outboxRead().find(r => MED_OPS.includes(r.op) && r.id === id);
  if (q) {
    outboxWrite(outboxRead().map(r => r === q || (r.id === id && r.op === q.op) ? { ...r, ...(r.op !== "dose" || statusChanged ? { status: now } : {}), occurred_at: newAt, note: rest } : r));
    const local = { ...a, occurred_at: newAt, details: detailsFor(now), data: deriveData("medicine", a.title, detailsFor(now)) }; actsById[id] = local; homePatch(id, local);
    closeSheet(); toast(HT("log_entry_updated_offline")); renderApp(); return;
  }
  if (statusChanged || timeChanged) {
    const row = { op: "amend", id, title: a.title, baby_id: a.baby_id, status: now, occurred_at: timeChanged ? newAt : null };
    if (isOffline()) {   // sent when the connection is back; if it needs the person, it waits under "Needs attention"
      outboxWrite([...outboxRead().filter(r => !(r.op === "amend" && r.id === id)), row]);
      if (textChanged) actUpdateFast(id, { details: detailsFor(now) }, a);
      closeSheet(); toast(HT("log_entry_updated_offline")); renderApp(); return;
    }
    const outcome = await queueDose(row);
    if (outcome === "cancelled" || outcome === "refused") return;
    if (outcome === "waiting") { closeSheet(); toast(HT("log_entry_updated_offline")); renderApp(); return; }
  }
  if (textChanged) {
    // the note (and dose text) only; the record's status, time, medicine and links stay as the server has them
    const st = statusChanged ? now : was, upd = { details: [detailsFor(st), statusChanged ? `Changed later (was ${was === "As needed" ? "Given" : was})` : ""].filter(Boolean).join(" · ") };
    const res = await supabaseClient.from("activities").update(upd).eq("id", id).select("id");
    if (res.error && (isNetworkError(res.error) || isOffline())) { actUpdateFast(id, upd, a); closeSheet(); toast(HT("log_entry_updated_offline")); renderApp(); return; }
    if (res.error) { toast(isNetworkError(res.error) ? NEEDS_NET : refusalText(res.error), 6000); return; }
  }
  delete actsById[id]; homeCache = null; closeSheet(); toast(HT("log_entry_updated")); renderApp();
}
window.deleteEntry = async id => {
  const a0 = actsById[id];
  // Every medicine record (scheduled dose, Give now, quick log) is removed through the correction, which says it doesn't
  // undo a dose given, asks why, and keeps an audit copy (audit C-04); a scheduled dose is reopened.
  if (a0?.kind === "medicine" && !unsyncedMedEntry(a0)) return correctDoseRecord(id);
  if (!await askConfirm(HT("log_delete_q"), { ok: HT("common_delete"), danger: true })) return;
  if (a0 && !entryKidOk(a0)) return;   // child-context contract: after the question, before the delete
  // Still only on this phone (or no internet): removed here at once, and the removal syncs later (audit A-12)
  if (outboxRead().some(r => !r.op && r.id === id) || (isOffline() && a0?.kind !== "medicine")) {
    await actDeleteFast(id); scheduleLocalReminders(); closeSheet(); toastK("log_entry_deleted"); renderApp(); return;
  }
  justSaved.delete(id);
  const { error } = await supabaseClient.from("activities").delete().eq("id", id); if (!error) { delete actsById[id]; homePatch(id, null); } else homeCache = null;
  if (error) { toast(error.message); return; }
  scheduleLocalReminders(); closeSheet(); toastK("log_entry_deleted"); renderApp();
};
// Shows a private file using a short-lived signed link (images inline, PDFs as a link).
window.showFile = async (path, boxId) => {
  const box = document.getElementById(boxId);
  const { data, error } = await supabaseClient.storage.from("prescriptions").createSignedUrl(path, 600);
  if (error || !data?.signedUrl) { toast("Could not open file: " + (error?.message || "unknown error")); return; }
  if (!box) return;
  box.innerHTML = /\.pdf$/i.test(path)
    ? `<a class="secondary wide link-btn" href="${esc(data.signedUrl)}" target="_blank" rel="noopener">📄 Open PDF</a>`
    : `<a href="${esc(data.signedUrl)}" target="_blank" rel="noopener"><img src="${esc(data.signedUrl)}" alt="Attached photo"></a>`;
};

/* ---------- private photos ---------- */
// Signed links for private files, cached for ~50 minutes so lists don't re-request them.
const urlCache = {};
async function signedUrls(paths) {
  const need = [...new Set(paths.filter(p => p && !(urlCache[p]?.exp > Date.now())))];
  if (need.length) {
    const { data } = await supabaseClient.storage.from("prescriptions").createSignedUrls(need, 3600);
    (data || []).forEach(d => { if (d?.signedUrl) urlCache[d.path] = { url: d.signedUrl, exp: Date.now() + 3000000 }; });
  }
  return Object.fromEntries(paths.map(p => [p, urlCache[p]?.url]));
}
// Fills every [data-photo="path"] element with its image once the signed link is ready.
async function paintPhotos() {
  const els = [...document.querySelectorAll("[data-photo]")]; if (!els.length) return;
  const urls = await signedUrls(els.map(e => e.dataset.photo));
  els.forEach(e => { const u = urls[e.dataset.photo]; if (u && e.isConnected) { e.style.backgroundImage = `url("${u}")`; e.classList.add("has-photo"); } });
}
// Shrinks large photos before upload (faster on mobile data; keeps prescriptions within the reader's size limit).
async function shrinkImage(file, maxSide = 1800, square = false) {
  if (!file?.type?.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
    if (square) { const m = Math.min(sw, sh); sx = (sw - m) / 2; sy = (sh - m) / 2; sw = sh = m; }
    const k = Math.min(1, maxSide / Math.max(sw, sh)), c = document.createElement("canvas");
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    c.getContext("2d").drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; } // e.g. a format the browser can't decode: upload as-is
}
const avatarHTML = (cls = "baby-avatar") => `<div class="${cls}"${baby?.photo_path ? ` data-photo="${esc(baby.photo_path)}"` : ""}><span>👶</span></div>`;

/* ---------- structured entry data (Phase 1) ----------
   Every entry keeps its readable text in `details` and the same values as numbers/flags in `data`.
   This mirrors the SQL backfill in supabase/migrations/20261125180000_phase1_profiles_structured_tasks.sql. */
function deriveData(kind, title = "", details = "") {
  const d = String(details || ""), m = re => d.match(re), out = {};
  const ml = m(/Amount:\s*(\d+(?:\.\d+)?)\s*ml/i); if (ml) out.ml = Number(ml[1]);
  const side = m(/Side:\s*(Left|Right|Both)/i); if (side) out.side = side[1];
  const sl = sideList({ details: d }); if (sl.length > 1) { out.side = "Both"; out.last_side = sl[sl.length - 1]; } else if (sl.length) out.last_side = sl[0];
  const segs = sideSegs({ details: d }); if (segs.length) out.sides = segs;
  const dur = m(/Duration:\s*(\d+(?:\.\d+)?)\+?\s*(min|hour|hours)/i); if (dur) out.duration_min = Math.round(Number(dur[1]) * (/^hour/i.test(dur[2]) ? 60 : 1));
  if (kind === "feeding") out.feed_type = title;
  const burp = m(/Burped:\s*(Yes|No)/i); if (burp) out.burped = /yes/i.test(burp[1]);
  if (kind === "diaper") { out.pee = /wet/i.test(title); out.poop = /poop/i.test(title); }
  const col = m(/Diaper colour:\s*([^·]+?)\s*(?:·|$)/i); if (col) out.colour = col[1];
  const con = m(/Consistency:\s*([^·]+?)\s*(?:·|$)/i); if (con) out.consistency = con[1];
  if (kind === "sleep") out.sleep_type = /night/i.test(title) ? "night" : "nap";
  if (kind === "growth") out.measure = title;
  const meas = m(/Measurement:\s*(\d+(?:\.\d+)?)\s*(kg|g|cm|mm)?/i); if (meas) { out.value = Number(meas[1]); if (meas[2]) out.unit = meas[2].toLowerCase(); }
  const st = m(/Medicine status:\s*(Given|Skipped|As needed)/i); if (st) out.status = st[1];
  if (kind === "activity") out.activity = title;
  if (kind === "food") {
    out.meal = title; delete out.ml;
    const f = m(/Foods:\s*([^·]+)/i); if (f) out.foods = foodsIn(f[1]);
    const am = m(/Amount:\s*([^·]+?)\s*(?:·|$)/i); if (am) out.amount = am[1];
    const lk = m(/Liked:\s*([^·]+?)\s*(?:·|$)/i); if (lk) out.liked = lk[1];
    const rx = m(/Reaction:\s*([^·]+?)\s*(?:·|$)/i); if (rx) out.reaction = rx[1];
    const wa = m(/Water:\s*(\d+(?:\.\d+)?)\s*ml/i); if (wa) out.water_ml = Number(wa[1]);
  }
  if (kind === "potty") { out.pee = /pee/i.test(title); out.poop = /poop/i.test(title); out.success = /in potty/i.test(title); out.accident = /accident/i.test(title); const pr = m(/Prompt:\s*([^·]+?)\s*(?:·|$)/i); if (pr) out.self_initiated = /themselves/i.test(pr[1]); }
  return out;
}
let dataColumn = true; // false until the Phase 1 migration has run
const noDataColumn = e => e && /\bdata\b/.test(e.message || "") && /column|schema/i.test(e.message || "");
// select: true → the saved row; "rows" → the ids actually added (an empty list means the server added nothing).
async function actInsert(row, select = false) {
  const build = r => { const q = supabaseClient.from("activities").insert(r); return select === "rows" ? q.select("id") : select ? q.select().single() : q; };
  const { data: extra, ...plain } = row; row = plain;
  let res = await build(dataColumn ? { ...row, data: { ...deriveData(row.kind, row.title, row.details), ...(extra || {}) } } : row);
  if (noDataColumn(res.error)) { dataColumn = false; res = await build(row); }
  if (!res.error && row.in_progress && !(select === "rows" && Array.isArray(res.data) && !res.data.length)) { // a timer started: Home shows it straight away
    const r = select === true && res.data ? res.data : { ...row, created_by: session.user.id, created_at: new Date().toISOString(), ended_at: null, data: deriveData(row.kind, row.title, row.details) };
    if (r.id) homePatch(r.id, r); else homeCache = null;
  }
  return res;
}
/* ---------- Offline ----------
   With no internet, feeds, diapers, sleep (timers too) and medicine can still be logged: they wait in the
   outbox below and sync when the connection is back. Everything else says it needs internet. */
const OFFLINE_KINDS = ["feeding", "diaper", "sleep", "medicine", "health"];   // health: a temperature at night with no signal (audit A-12)
const OFFLINE_SCREENS = ["home", "log", "sounds", "more", "helper"];   // the helper view logs offline too
// A message object, so every place that shows it (toasts, status lines) reads it in the language chosen now.
const NEEDS_NET = { toString: () => HT("common_needs_net") };
let netDown = false, hadPending = false, syncedTimer = null;
const isOffline = () => netDown || navigator.onLine === false;
function setNetDown(down) {
  if (netDown === down) return;
  netDown = down; paintNetBar();
  if (!down) setTimeout(() => flushOutbox(), 0);
}
// The bar at the top: "No internet · 2 waiting to sync", then "All synced ✓" once everything has gone.
function paintNetBar() {
  if (!session || !baby) { document.getElementById("net-bar")?.remove(); document.body.classList.remove("net-bar-on"); return; }
  const waiting = outboxRead().length, off = isOffline();
  let text = "", tone = "";
  if (off) { text = waiting ? HT("common_net_off_waiting", { n: waiting }) : HT("common_net_off"); tone = "off"; }
  // Online saves send in the background without a bar; "Syncing" / "All synced" only follow a spell offline.
  else if (waiting && hadPending) { text = HT("common_net_syncing", { n: waiting }); tone = "sync"; }
  else if (hadPending && !waiting) { text = HT("common_net_synced"); tone = "ok"; clearTimeout(syncedTimer); syncedTimer = setTimeout(() => { hadPending = false; paintNetBar(); }, 3000); }
  if (waiting && off) hadPending = true;
  // Entries the server didn't take stay on this phone under "Needs attention" until the parent retries or discards them.
  const attn = attnRead().length;
  let bar = document.getElementById("net-bar");
  if (!text && !attn) { bar?.remove(); document.body.classList.remove("net-bar-on"); return; }
  if (!bar) { bar = document.createElement("div"); bar.id = "net-bar"; bar.setAttribute("role", "status"); bar.setAttribute("aria-live", "polite"); document.body.append(bar); }
  bar.className = "net-bar " + (tone || "warn") + (attn ? " has-attn" : "");
  bar.innerHTML = (text ? `<span>${esc(text)}</span>` : "") + (attn ? `<button type="button" class="net-attn" onclick="openAttention()">${esc(HT(attn === 1 ? "common_attn_bar_1" : "common_attn_bar", { n: attn }))}</button>` : "");
  document.body.classList.add("net-bar-on");
  // the page makes room for the pill's real height (it wraps to 2–3 lines on small phones and in Hindi): never covers content
  netBarRoom();
}
const netBarRoom = () => { const bar = document.getElementById("net-bar"); if (bar) document.body.style.setProperty("--net-bar-h", Math.ceil(bar.getBoundingClientRect().height) + "px"); };
window.addEventListener("resize", () => netBarRoom());
window.addEventListener("offline", () => { paintNetBar(); if (!OFFLINE_SCREENS.includes(currentTab)) renderApp(); });
window.addEventListener("online", () => { netDown = false; paintNetBar(); flushOutbox().then(() => { paintNetBar(); if (baby) refreshSoon(); }); });
// Shown instead of a screen that needs internet.
function renderNeedsNet(what = "This screen") {
  app.innerHTML = shell(`<div class="needs-net"><span class="nn-icon">📴</span><h2>${esc(HT("common_nn_title", { what }))}</h2>
    <p>${HT("common_nn_body")}</p>
    <div class="nn-actions">${OFFLINE_KINDS.map(k => `<button class="chip" onclick="quickLog('${k}')">${kindOf(k).icon} ${HT("k_" + k)}</button>`).join("")}</div>
    <button class="secondary" onclick="go('home')">${HT("common_nn_home")}</button></div>`);
}

/* ---------- Instant saves ----------
   A new entry shows on screen at once and is sent in the background. Until the database confirms it,
   a copy waits in this phone's outbox (localStorage), so closing the app or losing signal never loses it:
   it is sent again on the next open, when the phone is back online, or every 30 s. Each entry carries its
   own id, so a resend can never create a duplicate. */
const OUTBOX_KEY = () => `bc.outbox.${session?.user?.id || "x"}`;
const outboxRead = () => { try { return JSON.parse(localStorage.getItem(OUTBOX_KEY()) || "[]"); } catch { return []; } };
const outboxWrite = list => { try { localStorage.setItem(OUTBOX_KEY(), JSON.stringify(list)); } catch { } paintNetBar(); };
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));
const isNetworkError = e => !e?.code && /fetch|network|load failed|timeout|offline/i.test(e?.message || "");
// What to do with a background save the server didn't take (audit P1-3), decided by the HTTP status when there is one
// (supabase-js puts it on the response: 0 = no connection) and the database's error code:
//   "retry"   keep it waiting: no connection, timeout (408), too many requests (429), server/gateway trouble (5xx, or a
//             body that isn't the database's JSON), and anything not known to be a definite refusal
//   "auth"    the sign-in has expired (401, PGRST3xx): refresh it and send again
// The database's refusal in the parent's language (never a raw English server message): by its code, else as sent.
// CS-14: plain words for an access refusal and for an expired or refused sign-in (never "row-level security…" or "JWT expired")
const refusalText = err => { const c = String(err?.code || ""), st = Number(err?.status || 0); return c === "42501" || /row-level security|permission denied/i.test(err?.message || "") ? HT("common_refused_access") : /^23/.test(c) ? HT("common_refused_conflict") : /^22/.test(c) ? HT("common_refused_data")
  : /^PGRST3/.test(c) || st === 401 || /\bjwt\b|token (is )?expired|session (has )?expired|refresh token/i.test(err?.message || "") ? HT("common_refused_signin") : (err?.message || "?"); };
//   "refused" a definite answer from the database: bad data (22xxx), a broken rule (23xxx), not allowed (42501). These
//             leave the outbox for the "Needs attention" list, where the parent retries or discards them (never deleted silently).
// A "duplicate" answer (23505) means "already saved" only when the clash is on this entry's own id (a resend of the same
// entry); a clash on any other unique rule is a real refusal and goes to "Needs attention" (audit C-16).
const sameIdDuplicate = (e, id) => !!e && (String(e.code || "") === "23505" || /duplicate key/i.test(e.message || ""))
  && (/_pkey"?/.test(e.message || "") || (!!id && String(e.details || "").includes(id)));
function saveOutcome(res) {
  const e = res?.error || {}, code = String(e.code || ""), st = Number(res?.status ?? e.status ?? 0);
  if (/^PGRST3/.test(code) || st === 401) return "auth";
  if (/^(22|23)/.test(code) || code === "42501") return "refused";
  return "retry";
}
// "Needs attention": entries the server refused or didn't add, kept on this phone (per account) with the reason.
const ATTN_KEY = () => `bc.attention.${session?.user?.id || "x"}`;
const attnRead = () => { try { return JSON.parse(localStorage.getItem(ATTN_KEY()) || "[]"); } catch { return []; } };
const attnWrite = list => { try { localStorage.setItem(ATTN_KEY(), JSON.stringify(list)); } catch { } paintNetBar(); };
function holdForAttention(row, why, extra = {}) {
  const list = attnRead().filter(x => !(x.row.id === row.id && (x.row.op || "") === (row.op || "")));
  attnWrite([...list, { row, why, error: extra.error || "", kept: extra.kept || null, ...(extra.check ? { check: extra.check } : {}), at: new Date().toISOString() }]);
}
const attnTitle0 = row => row.title ? recTitle(row.title) : row.base?.title ? recTitle(row.base.title) : HT("common_attn_entry");
// with more than one child, every held or refused entry says whose it was (partial success is never ambiguous)
const kidOfRow = row => familyKids.find(k => k.id === (row.baby_id || actsById[row.id]?.baby_id));
const attnTitle = row => { const k = manyKids() && kidOfRow(row); return k ? HT("common_attn_for_kid", { title: attnTitle0(row), name: k.name }) : attnTitle0(row); };
const heldText = it => HT(it.row.kind === "feeding" ? "common_attn_held_feeding" : "common_attn_held_sleep",
  { time: it.kept?.at ? clockAtL(it.kept.at) : "?", who: !it.kept?.by ? "?" : it.kept.by === session?.user?.id ? HT("you_word") : parentName(it.kept.by) });
window.openAttention = () => {
  const list = attnRead();
  if (!list.length) { closeSheet(); paintNetBar(); return; }
  openSheet(`<div class="sheet-head"><h2>${HT("common_attn_title")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("common_close"))}">×</button></div>
    <p class="small muted">${HT("common_attn_intro")}</p>
    <ul class="attn-list">${list.map((it, i) => `<li class="attn-item" data-i="${i}"><strong>${esc(attnTitle(it.row))}</strong> <small class="muted">${esc(clockAtL(it.row.occurred_at || it.at))}</small>
      <p class="small">${esc(it.why === "held" ? heldText(it) : it.why === "missing" ? HT("common_attn_missing") : it.why === "conflict" ? attnConflictText(it) : attnDoseText(it) || HT("common_attn_refused", { error: it.error || "?" }))}</p>
      <div class="sheet-actions">${it.why === "conflict" ? (it.check?.skipped   // MSA-03: given vs skipped: "wasn't given" removes this report (audited); "was given" keeps both
          ? `<button class="secondary" onclick="resolveConflictAttention(${i},'separate_doses')">${HT("med_conflict_was_given")}</button><button class="secondary" onclick="resolveConflictAttention(${i},'same_dose')">${HT("med_conflict_not_given")}</button></div></li>`
          : `<button class="secondary" onclick="resolveConflictAttention(${i},'same_dose')">${HT("med_conflict_same")}</button><button class="secondary" onclick="resolveConflictAttention(${i},'separate_doses')">${HT("med_conflict_separate")}</button></div></li>`)
        : `${it.why === "held" ? `<button class="primary" onclick="addHeldFinished(${i})">${HT("common_attn_add_finished")}</button>` : it.why === "dose_check" ? `<button class="primary" onclick="recordAnywayAttention(${i})">${HT("med_safety_record_anyway")}</button>` : `<button class="primary" onclick="retryAttention(${i})">${HT("common_attn_retry")}</button>`}
      <button class="secondary" onclick="discardAttention(${i})">${HT("common_attn_discard")}</button></div></li>`}`).join("")}</ul>`, HT("common_attn_title"));
};
// Doses under "Needs attention" (audit C-01/C-03) say plainly that the dose is NOT in the family's records.
function attnDoseText(it) {
  const at = clockAtL(it.row.occurred_at || it.at);
  if (it.why === "dose_refused") return HT("med_attn_refused", { title: it.row.title || "", time: at, error: it.error || "?" });
  if (it.why !== "dose_check") return "";
  const c = it.check || {};
  if (c.server) return HT("med_attn_check_server", { title: it.row.title || "", time: at, n: (c.server.recent || []).length });
  return c.kind === "early" ? HT("med_attn_check_early", { title: it.row.title || "", time: at, due: c.due ? clockAtL(c.due) : "?" })
    : HT("med_attn_check_recent", { title: it.row.title || "", time: at, other: c.at ? clockAtL(c.at) : "?", who: c.by ? doseWho(c.by) : "?" });
}
// "Record anyway" on a dose held back: the same question as at the time, then sent once, marked as confirmed
window.recordAnywayAttention = async i => {
  const it = attnRead()[i]; if (!it || it.why !== "dose_check") return;
  if (!await askConfirm(doseCheckQuestion(it.row, it.check || {}), { ok: HT("med_safety_record_anyway"), cancel: HT("med_safety_keep_one"), safe: true })) return;
  if (!medChildOk(it.row)) return;   // child-context contract: after the question
  attnWrite(attnRead().filter(x => !(x.row.id === it.row.id && x.why === "dose_check")));
  closeSheet(); await queueDose(doseConfirmed(it.row)); if (attnRead().length) openAttention(); renderApp();
};
// An offline report that clashed with another record (conflict_recorded): both are in the family's records. The family
// says which it was: the same dose recorded twice (this report is removed through the audited correction) or two
// separate doses (both kept, marked resolved). Nothing here suggests giving another dose.
function attnConflictText(it) {
  const c = it.check || {}, recent = c.server?.recent || [], ids = c.conflict_with || [];
  if (c.skipped) return HT("med_attn_conflict_skipped", { title: it.row.title || "", skipped: clockAtL(c.skipped.at), given: clockAtL(it.row.occurred_at || it.at) });
  const times = [it.row.occurred_at, ...recent.filter(x => ids.includes(x.activity_id)).map(x => x.at)].filter(Boolean).sort().map(t => clockAtL(t));
  return HT("med_attn_conflict", { title: it.row.title || "", times: [...new Set(times)].join(", ") || "?" });
}
window.resolveConflictAttention = async (i, how) => {
  const it = attnRead()[i]; if (!it || it.why !== "conflict" || viewOnly()) return;
  const { error } = await supabaseClient.rpc("resolve_medicine_conflict", { p_activity_id: it.row.id, p_resolution: how });
  if (error && !/nothing_to_reconcile|record_missing/.test(error.hint || "")) { toast(isNetworkError(error) ? NEEDS_NET : refusalText(error), 7000); return; }
  attnWrite(attnRead().filter(x => !(x.why === "conflict" && x.row.id === it.row.id)));
  if (how === "same_dose") { delete actsById[it.row.id]; homePatch(it.row.id, null); }
  const done = it.check?.skipped ? (how === "same_dose" ? "med_conflict_not_given_done" : "med_conflict_given_done") : how === "same_dose" ? "med_conflict_same_done" : "med_conflict_separate_done";
  homeCache = null; helperData = null; toast(HT(done, { title: it.row.title || "" }), 7000);
  if (attnRead().length) openAttention(); else closeSheet(); renderApp();
};
window.retryAttention = i => {
  const list = attnRead(), it = list[i]; if (!it) return;
  attnWrite(list.filter((_, j) => j !== i));
  outboxWrite([...outboxRead().filter(r => !(r.id === it.row.id && (r.op || "") === (it.row.op || ""))), it.row]);
  if (!it.row.op) pendingIds.add(it.row.id);
  closeSheet(); flushOutbox().then(() => { if (attnRead().length) openAttention(); renderApp(); });
};
window.discardAttention = async i => {
  const it = attnRead()[i]; if (!it) return;
  if (!await askConfirm(HT("common_attn_discard_q", { title: attnTitle(it.row) }), { ok: HT("common_attn_discard"), cancel: HT("common_attn_keep"), danger: true })) return;
  attnWrite(attnRead().filter(x => x !== it && !(x.row.id === it.row.id && x.at === it.at)));
  if (!it.row.op) { homePatch(it.row.id, null); delete actsById[it.row.id]; }
  openAttention(); renderApp();
};
// A timer start the server held because another timer of that kind was already running (guard_one_running_timer):
// added as a finished entry with the same id, so a stop still waiting in the outbox lands on it.
window.addHeldFinished = async i => {
  const list = attnRead(), it = typeof i === "number" ? list[i] : list.find(x => x.why === "held" && x.row.id === i); if (!it) return;
  const stops = outboxRead().filter(r => r.op === "update" && r.id === it.row.id);
  let row = { ...it.row }; stops.forEach(s => Object.assign(row, s.patch));
  if (row.in_progress) {
    const end = new Date(), mins = Math.max(1, Math.round((end - new Date(row.occurred_at)) / 60000));
    row = { ...row, ended_at: end.toISOString(), details: [String(row.details || "").replace(/\s*·?\s*Duration:[^·]*/, "").trim(), `Duration: ${mins} min`].filter(Boolean).join(" · ") };
  }
  row.in_progress = false;
  attnWrite(attnRead().filter(x => !(x.why === "held" && x.row.id === it.row.id)));
  outboxWrite([...outboxRead().filter(r => r.id !== it.row.id), row]); pendingIds.add(row.id);
  const local = { ...row, created_by: session.user.id, created_at: new Date().toISOString(), data: deriveData(row.kind, row.title, row.details) };
  actsById[row.id] = local; homePatch(row.id, local);
  closeSheet(); await flushOutbox(); renderApp();
};
async function offerHeld(id) {
  const it = attnRead().find(x => x.why === "held" && x.row.id === id); if (!it) return;
  if (await askConfirm(`${heldText(it)}\n\n${HT("common_attn_add_finished_q")}`, { ok: HT("common_attn_add_finished"), cancel: HT("common_attn_later") })) await addHeldFinished(id);
  else { paintNetBar(); renderApp(); }
}
const pendingIds = new Set();
const insertsInFlight = new Map();   // entry id → its insert request still unanswered (CCA-01)
// Entries this phone saved in the last 20 s. A Home refresh that started before the save reached the database
// would otherwise repaint without them (a timer started right after another tap vanished until the next refresh).
// Only the child on screen: a timer just started for one twin never shows (or can be stopped) on the other's Today.
const justSaved = new Map();
function keepJustSaved(rows, keep) {
  const now = Date.now(), have = new Set((rows || []).map(a => a.id)), add = [];
  for (const [id, at] of justSaved) { if (now - at > 20000) { justSaved.delete(id); continue; } const a = actsById[id]; if (a && a.baby_id === baby?.id && !have.has(id) && keep(a)) add.push(a); }
  return add.length ? [...add, ...(rows || [])].sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at)) : rows;
}
// Returns the entry straight away (for the screen); the insert runs in the background.
function actInsertFast(row) {
  const id = newId(), full = { ...row, id };
  const local = { ...full, created_by: session.user.id, created_at: new Date().toISOString(), in_progress: !!row.in_progress, ended_at: row.ended_at || null, data: { ...deriveData(row.kind, row.title, row.details), ...(row.data || {}) } };
  outboxWrite([...outboxRead().filter(r => r.id !== id), full]); pendingIds.add(id);
  ownWrite(id); actsById[id] = local;
  sendOne(full);
  return local;
}
// A change to an entry (stopping a timer): shown on screen now, and queued after everything before it, so the
// database always gets "started" before "stopped", even if both were made offline.
function actUpdateFast(id, patch, a) {
  outboxWrite([...outboxRead(), { op: "update", id, patch, base: { kind: a.kind, title: a.title, details: a.details } }]); ownWrite(id);
  const merged = { ...a, ...patch, data: deriveData(a.kind, patch.title ?? a.title, patch.details ?? a.details) };
  actsById[id] = merged; homePatch(id, merged);
  flushOutbox();
  return merged;
}
async function sendOne(row, auth = false) {   // auth: already refreshed the sign-in once for this send
  if (MED_OPS.includes(row.op) || row.op === "amend") return sendDose(row, false);
  if (row.op === "delete") {
    // CCA-01: its entry may still be on its way to the server (sent outside the outbox queue by actInsertFast). The delete
    // waits for that answer, like an update waits for its entry, so a removed entry never lands after its removal.
    while (insertsInFlight.has(row.id)) await insertsInFlight.get(row.id).catch(() => { });
    const res = await supabaseClient.from("activities").delete().eq("id", row.id);
    if (res.error && (isNetworkError(res.error) || saveOutcome(res) !== "refused")) return false;   // offline: sent again later
    outboxWrite(outboxRead().filter(r => !(r.op === "delete" && r.id === row.id)));
    if (res.error) toast(res.error.message, 6000);
    return true;
  }
  if (row.op === "update") {
    if (outboxRead().some(r => !r.op && r.id === row.id)) return false;   // its entry hasn't gone yet: wait for it
    const b = row.base || {}, full = dataColumn ? { ...row.patch, data: deriveData(b.kind, row.patch.title ?? b.title, row.patch.details ?? b.details) } : row.patch;
    const res = await supabaseClient.from("activities").update(full).eq("id", row.id).select("id");
    const sameOp = r => r.op === "update" && r.id === row.id && JSON.stringify(r.patch) === JSON.stringify(row.patch);
    if (!res.error && Array.isArray(res.data) && !res.data.length) {
      // No row changed (audit P1-4): the entry was never added (a held timer) or no longer exists. Never treated as saved.
      const held = attnRead().find(x => x.why === "held" && x.row.id === row.id);
      outboxWrite(outboxRead().filter(r => !sameOp(r)));
      if (held) { held.row = { ...held.row, ...row.patch }; attnWrite(attnRead().map(x => x.why === "held" && x.row.id === row.id ? held : x)); }
      else holdForAttention(row, "missing");
      return true;
    }
    if (!res.error) { outboxWrite(outboxRead().filter(r => !sameOp(r))); return true; }
    let how = saveOutcome(res);
    if (how === "auth") { const a = auth ? "refused" : await refreshAuth(); if (a === "ok") return sendOne(row, true); how = a === "offline" ? "retry" : "refused"; }
    if (how !== "refused") return false;   // kept in the outbox; sent again later
    outboxWrite(outboxRead().filter(r => !sameOp(r)));
    const why = refusalText(res.error);
    holdForAttention(row, "refused", { error: why });
    toast(row.base?.title ? HT("common_change_kept", { title: recTitle(row.base.title), error: why }) : HT("common_change_kept_entry", { error: why }), 9000); renderApp();
    return false;
  }
  const sending = actInsert(row, "rows"); insertsInFlight.set(row.id, sending);
  let res; try { res = await sending; } finally { if (insertsInFlight.get(row.id) === sending) insertsInFlight.delete(row.id); }
  const dup = sameIdDuplicate(res.error, row.id);
  // CCA-01: removed (Undo, a discarded short timer, Delete) while it was on its way: the queued delete removes it; no
  // "held" or "refused" notice is raised for an entry the parent already took back
  if (outboxRead().some(r => r.op === "delete" && r.id === row.id)) { pendingIds.delete(row.id); justSaved.delete(row.id); return true; }
  if (!res.error && Array.isArray(res.data) && !res.data.length) {
    // The server added nothing (audit P1-4): another timer of this kind was already running for this child, so this
    // start was held (activity_duplicates_held). Tell the parent and offer to add it as a finished entry; never lose it.
    outboxWrite(outboxRead().filter(r => r.id !== row.id)); pendingIds.delete(row.id); justSaved.delete(row.id); homePatch(row.id, null); delete actsById[row.id];
    let kept = null;
    if (row.in_progress) { const { data: live } = await supabaseClient.from("activities").select("id,occurred_at,created_by").eq("baby_id", row.baby_id).eq("kind", row.kind).eq("in_progress", true).limit(1);
      if (live?.[0]) kept = { id: live[0].id, at: live[0].occurred_at, by: live[0].created_by }; }
    holdForAttention(row, row.in_progress ? "held" : "missing", { kept });
    if (row.in_progress) setTimeout(() => offerHeld(row.id), 0); else renderApp();
    return true;
  }
  if (!res.error || dup) {
    justSaved.set(row.id, Date.now());   // Home keeps showing it even if a refresh read the database a moment too early
    outboxWrite(outboxRead().filter(r => r.op || r.id !== row.id)); pendingIds.delete(row.id);
    if (["feeding", "diaper"].includes(row.kind)) scheduleLocalReminders();
    return true;
  }
  let how = saveOutcome(res);
  if (how === "auth") { const a = auth ? "refused" : await refreshAuth(); if (a === "ok") return sendOne(row, true); how = a === "offline" ? "retry" : "refused"; }
  if (how !== "refused") return false; // stays in the outbox; sent again later
  // A definite refusal from the database: off the outbox and the screen, onto "Needs attention" (retry or discard).
  outboxWrite(outboxRead().filter(r => r.id !== row.id)); pendingIds.delete(row.id); homePatch(row.id, null);
  // CS-14: plain words (not the server's English text) in "Needs attention" and the message
  holdForAttention(row, "refused", { error: refusalText(res.error) });
  const kidK = manyKids() && kidOfRow(row);
  toast(kidK ? HT("common_save_kept_kid", { title: recTitle(row.title || ""), name: kidK.name, error: refusalText(res.error) }) : row.title ? HT("common_save_kept", { title: recTitle(row.title), error: refusalText(res.error) }) : HT("common_save_kept_entry", { error: refusalText(res.error) }), 9000); renderApp();
  if (String(res.error?.code || "") === "42501") refreshWorkspace();   // access may have changed: the child list is checked again now
  return false;
}
// The sign-in expired (401 / PGRST3xx): refresh it once. "ok" → send again; "offline" → keep waiting; "refused" → the
// session can't be renewed (signed out elsewhere): the entry goes to "Needs attention" (kept for this account).
let authRefreshing = null;
async function refreshAuth() {
  if (!supabaseClient?.auth?.refreshSession) return "offline";
  authRefreshing = authRefreshing || supabaseClient.auth.refreshSession().then(r => r?.error ? (isNetworkError(r.error) || /fetch|network/i.test(r.error.message || "") ? "offline" : "refused") : "ok", () => "offline").finally(() => setTimeout(() => { authRefreshing = null; }, 0));
  return authRefreshing;
}
let outboxBusy = false, outboxAgain = false;
// Sends everything waiting, oldest first. Anything added meanwhile is picked up by another pass.
async function flushOutbox() {
  if (!session || !supabaseClient) return;
  if (outboxBusy) { outboxAgain = true; return; }
  outboxBusy = true;
  try {
    do {
      outboxAgain = false;
      for (const row of outboxRead()) { if (!(await sendOne(row)) && isOffline()) { outboxAgain = false; break; } }
    } while (outboxAgain && !isOffline());
  } finally { outboxBusy = false; paintNetBar(); }
}
// Removes an entry that may still be waiting to send (Undo right after a one-tap save, a discarded short timer, or
// Delete on an entry still on this phone). Audit A-12: the removal itself goes through the outbox (op "delete"), so it
// works offline and is sent after anything queued before it; an entry that never reached the server just deletes nothing.
async function actDeleteFast(id) {
  // Undo of a medicine record that already reached the server: through the correction (audit copy, reason "mistake"),
  // because medicine records aren't deleted directly (audit C-04)
  if (outboxRead().some(r => MED_OPS.includes(r.op) && r.id === id)) { outboxWrite(outboxRead().filter(r => r.id !== id)); pendingIds.delete(id); justSaved.delete(id); delete actsById[id]; homePatch(id, null); return { error: null }; }
  const med = actsById[id]?.kind === "medicine" && !outboxRead().some(r => !r.op && r.id === id);
  if (med) { const res = await supabaseClient.rpc("correct_medicine_dose", { p_activity_id: id, p_reason: "mistake" }); if (!res.error) { pendingIds.delete(id); justSaved.delete(id); delete actsById[id]; homePatch(id, null); } return res; }
  outboxWrite([...outboxRead().filter(r => r.id !== id), { op: "delete", id }]); pendingIds.delete(id); justSaved.delete(id); delete actsById[id]; homePatch(id, null);
  flushOutbox();
  return { error: null };
}
window.addEventListener("online", () => flushOutbox());
setInterval(() => { if (outboxRead().length) flushOutbox(); }, 30000);
async function actUpdate(id, patch, a = {}) {
  const build = r => supabaseClient.from("activities").update(r).eq("id", id).select("id");
  let res = await build(dataColumn ? { ...patch, data: deriveData(a.kind, patch.title ?? a.title, patch.details ?? a.details) } : patch);
  if (noDataColumn(res.error)) { dataColumn = false; res = await build(patch); }
  // CS-05: no row changed is not a save (the entry isn't on the server, or no longer is): the caller keeps the change
  const missing = !res.error && Array.isArray(res.data) && !res.data.length;
  if (!res.error && !missing && a?.occurred_at && a.kind) homePatch(id, { ...a, ...patch, id, data: deriveData(a.kind, patch.title ?? a.title, patch.details ?? a.details) });
  else if (!missing) homeCache = null; // not enough of the entry here to patch Home's copy: Home reloads it
  return { ...res, missing };
}
const mlOf = a => a?.data?.ml ?? mlFrom(a?.details);
// "When" on a log is when it STARTED; a sleep ends at the timer's stop time, or start + duration.
const sleepEnd = a => a.ended_at || new Date(new Date(a.occurred_at).getTime() + (minOf(a) || 0) * 60000).toISOString();
// NU-04: a sleep saved with neither an end nor a duration has no recorded wake-up (never "Wake-up recorded", never awake Boo)
const sleepHasEnd = a => !!a?.ended_at || minOf(a) > 0;
/* NU-07, breastfeeding session integrity: switching sides continues ONE feed. The record keeps the first side's start,
   "Side: Right → Left" and the per-side minutes ("Sides: Right 6 min, Left 4 min"; data.sides, data.last_side), so the
   feed count and the next-feed estimate count sessions, not side segments. Older history (two records: one side stopped,
   the other started within 2 minutes) reads as one session too. */
const sideList = a => ((String(a?.details || "").match(/Side:\s*([^·]+)/) || [])[1] || "").split("→").map(x => x.trim()).filter(x => /^(Left|Right|Both)$/.test(x));
const lastSideOf = a => { const l = sideList(a); return l.length ? l[l.length - 1] : null; };
const sideSegs = a => ((String(a?.details || "").match(/Sides:\s*([^·]+)/) || [])[1] || "").split(",").map(x => x.trim().match(/^(Left|Right)\s+(\d+)\s*min$/)).filter(Boolean).map(m => ({ side: m[1], min: Number(m[2]) }));
const feedEnd = a => a.ended_at ? +new Date(a.ended_at) : +new Date(a.occurred_at) + (minOf(a) || 0) * 60000;
const isSideContinuation = (prev, cur) => !!prev && !!cur && /breast/i.test(prev.title || "") && /breast/i.test(cur.title || "") && prev.baby_id === cur.baby_id && !prev.in_progress
  && lastSideOf(prev) && sideList(cur)[0] && !["Both"].includes(lastSideOf(prev)) && lastSideOf(prev) !== sideList(cur)[0]
  && +new Date(cur.occurred_at) - feedEnd(prev) >= -60000 && +new Date(cur.occurred_at) - feedEnd(prev) <= 120000;
function feedSessions(rows) {
  const out = [];
  for (const a of (rows || []).filter(x => x.kind === "feeding").sort((x, y) => new Date(x.occurred_at) - new Date(y.occurred_at))) {
    const cur = out[out.length - 1];
    if (cur && isSideContinuation(cur.last, a)) { cur.last = a; cur.parts.push(a); } else out.push({ start: a, last: a, parts: [a] });
  }
  return out;
}
const minOf = a => a?.data?.duration_min ?? minutesFrom(a?.details);
// CCA-03: every feed count (Today, Routine, Summary, weekly averages, the day digest, Ask) counts sessions the same way
const feedCount = rows => feedSessions(rows).length;

/* ---------- Log screen ---------- */
const LOG_TITLES = { feeding: "Log a feed", food: "Log a meal", diaper: "Log a diaper change", potty: "Log potty time", sleep: "Log a sleep", bath: "Log a bath", medicine: "Log a medicine", health: "Log a health check", growth: "Log a measurement", vaccine: "Log a vaccine", note: "Save a memory", activity: "Log an activity" };
// Saved values (record titles, chip values, "Side: Left") stay English: totals, charts, reminders and the other parent's
// phone read them. Only what is shown is translated: lv("Wet") reads "गीला" in Hindi. Custom names stay as typed.
const LV_KEYS = Object.fromEntries(["Breastfeeding", "Bottle", "Formula", "Expressed milk", "Left", "Right", "Both", "Yes", "No", "Cup", "Breakfast", "Lunch", "Dinner", "Snack", "Water / drink",
  "A taste", "A few spoons", "Half a bowl", "Full bowl", "Loved it", "Okay", "Refused", "None", "Rash", "Vomiting", "Diarrhoea", "Swelling", "Other",
  "Pee in potty", "Poop in potty", "Pee + poop in potty", "Tried, nothing", "Accident", "Wet", "Poop", "Wet + poop", "Yellow", "Mustard", "Green", "Brown", "Liquid", "Soft", "Formed", "Hard",
  "Nap", "Night sleep", "Full bath", "Sponge bath", "Wipe down", "Temperature", "Doctor check-up", "Symptom", "Weight", "Height", "Head circumference", "Milestone", "Photo memory", "First time",
  "Tummy time", "Massage", "Talking", "Reading", "Music", "Sensory play", "Outdoor", "Play time", "Feed", "Diaper", "Sleep", "Bath", "Medicine", "Health", "Growth", "Vaccination", "Memory", "Activity", "Meal", "Potty"]
  .map(v => [v, "log_val_" + v.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "")]));
const lv = v => LV_KEYS[v] ? HT(LV_KEYS[v]) : v;
const recTitle = t => lv(t || "");
// "5 min", "1 hour", "5+ hours" (saved as written) shown in the chosen language; Hindi counts here are nominative (1 घंटा, 2 घंटे).
const lvDur = v => { if (!isHi()) return v; const m = String(v).match(/^([\d.]+)(\+)?\s*(min|hours?)$/); if (!m) return v;
  return m[3] === "min" ? HT("log_d_min", { n: m[1] }) : m[1] === "1" && !m[2] ? HT("log_d_hour") : HT("log_d_hours", { n: m[1] + (m[2] || "") }); };
// A saved entry's details ("Side: Left · Duration: 10 min") shown in the chosen language. Only DISPLAY changes: the record,
// exports and totals keep the English text. Known "Label: value" pairs are translated; anything else (notes, food names,
// doses, measurements, medicine names) stays exactly as typed.
const DV_KEYS = { "Medicine status": { Given: "log_dv_given", Skipped: "log_c_skipped", "As needed": "log_c_as_needed" }, "Vaccine status": { Given: "log_c_vax_given", Scheduled: "log_c_scheduled", Pending: "log_c_pending" },
  Measured: { Armpit: "log_c_armpit", Ear: "log_c_ear", Forehead: "log_c_forehead", Mouth: "log_c_mouth", Bottom: "log_c_rectal", "Not sure": "log_c_not_sure" }, Prompt: { "Asked by themselves": "log_c_they_asked", "We reminded": "log_c_we_reminded" } };
// A duration of zero or less (a clock that jumped, an old import) says nothing: it is left out of the display (audit D-22)
const badDur = part => { const m = String(part).match(/^Duration:\s*(-?[\d.]+)\s*(min|hours?)?$/); return !!m && !(Number(m[1]) > 0); };
const detailsText = details => { let d = String(details ?? ""); if (/Duration:\s*-?[\d.]/.test(d)) d = d.split(/\s*·\s*/).filter(p => !badDur(p)).join(" · "); if (!isHi() || !d) return d;
  return d.split(/\s*·\s*/).map(part => { const m = part.match(/^([A-Z][A-Za-z ]{1,24}):\s*(.*)$/); if (!m || !ENTRY_LABELS[m[1]]) return part;
    const [, k, v] = m, dv = DV_KEYS[k]?.[v], val = dv ? HT(dv) : k === "Duration" ? lvDur(v) : k === "Foods" ? v : lv(v);
    return `${HT(ENTRY_LABELS[k])}: ${val}`; }).join(" · "); };
const SAVE_WORDS = { feeding: "feed", food: "meal", diaper: "diaper", potty: "potty", sleep: "sleep", bath: "bath", medicine: "medicine", health: "health check", growth: "measurement", vaccine: "vaccine", note: "memory", activity: "activity" };
// Audit A-05: a form remembers the child it was opened for; the save goes to that child or is refused, never to another.
let logKidId = null, logKidName = "";
function renderLog(kind = "feeding") {
  logFormId++; logKidId = baby?.id || null; logKidName = baby?.name || "";
  app.innerHTML = shell(`<header class="log-hero" id="log-hero"></header>
  <div class="kind-strip chips" data-for="kind" hidden>${Object.keys(KINDS).filter(k => k === kind || kindForAge(k)).map(k => `<button type="button" class="chip kind-chip tone-${KINDS[k].tone}${k === kind ? " on" : ""}" data-value="${k}" onclick="pickKind(this)">${KINDS[k].icon} ${HT("k_" + k)}</button>`).join("")}</div>
  <input type="hidden" id="kind" value="${kind}">
  <div class="log-form">
    <div id="log-fields"></div>
    <div class="field" id="photo-memory-field" style="display:none"><label>${HT("log_f_photo")} <em>${HT("optional")}</em></label><label class="file-label" for="activity-photo">📷 ${HT("log_photo_pick")}</label><input id="activity-photo" type="file" accept="image/*" hidden onchange="document.getElementById('activity-photo-name').textContent=this.files[0]?.name||'${HT("log_no_photo")}'"><small class="muted" id="activity-photo-name">${HT("log_no_photo")}</small></div>
    <div class="field when-field"><label id="when-label" for="occurred">${HT("when")}</label>
      <div class="chips when-chips">${[[0, HT("now")], [15, HT("min_ago", { n: 15 })], [30, HT("min_ago", { n: 30 })], [60, HT("hr_ago")]].map(([m, l], i) => `<button type="button" class="chip${i ? "" : " on"}" onclick="setWhenAgo(${m}, this)">${l}</button>`).join("")}</div>
      <input id="occurred" type="datetime-local" value="${localDateTime(new Date())}" oninput="paintWhenRange();document.querySelectorAll('.when-chips .chip').forEach(c=>c.classList.remove('on'))"><small class="muted" id="when-range"></small></div>
    <div id="log-both"></div>
    <details class="optional-details" ontoggle="if(this.open)this.querySelector('textarea,input')?.focus()"><summary>${HT("add_note")}</summary><div class="field"><textarea id="extra-note" placeholder="${HT("note_place")}" rows="2"></textarea></div></details>
  </div>
  <div class="save-bar"><button class="primary wide" id="log-save" onclick="saveActivity()">${HT("save")}</button></div>`);
  renderLogFields();
  window.I18N?.pageLang?.(true);
}
window.setWhenAgo = (mins, btn) => {
  const el = document.getElementById("occurred"); if (!el) return;
  el.value = localDateTime(new Date(Date.now() - mins * 60000));
  document.querySelectorAll(".when-chips .chip").forEach(c => c.classList.toggle("on", c === btn)); paintWhenRange();
};
window.stepMl = d => { const el = document.getElementById("feed-ml"); const v = Math.max(0, Math.min(400, (Number(el.value) || 0) + d)); el.value = v || ""; paintMl(); };
window.setMl = v => { const el = document.getElementById("feed-ml"); el.value = v; paintMl(); };
window.paintMl = () => { const v = Number(document.getElementById("feed-ml")?.value) || 0; document.querySelectorAll(".ml-presets .chip").forEach(c => c.classList.toggle("on", Number(c.dataset.v) === v)); };
window.pickKind = btn => {
  document.querySelectorAll(".kind-strip .chip").forEach(c => c.classList.toggle("on", c === btn));
  document.getElementById("kind").value = btn.dataset.value; renderLogFields();
};
// Audit A-03: the breastfeeding timer starts on the side Today suggests (the other side from the last feed), not always Left.
let homeSuggest = { kid: null, side: null };
const suggestedSide = () => (homeSuggest.kid === baby?.id && homeSuggest.side) || "Left";
const timerHint = (kind, label) => timersSupported ? `<button type="button" class="timer-hint" onclick="go('home');setTimeout(()=>startTimer('${kind}'${kind === "feeding" ? ",suggestedSide()" : ""}),50)">⏱ ${label}</button>` : "";
// Twins (P1-2): "Also for…" copies a ROUTINE entry to the other child(ren) as separate records with their own ids.
// Never for medicine, vaccines, health, growth, feeds (amounts and sides differ) or memories.
const BOTH_KINDS = ["diaper", "sleep", "bath", "activity", "potty"];
/* Shared recording (mandate V3 §5): the same routine entry for brothers and sisters, chosen explicitly each time (none
   by default), from the children this person may log for (the server's list; a caregiver limited to one child sees
   no others). Each child gets a SEPARATE record: its own id, its own sync, corrected or removed on its own. A sleep
   timer is started for a sibling only if none is running for that child. Never medicine, vaccines, health, growth,
   feeds (amounts and sides differ per child), meals or memories. */
const siblingsFor = srcKid => isViewer() ? [] : familyKids.filter(k => k.id !== srcKid && !expectingKid(k));   // never a child not yet born
const kidRunning = (kid, kind) => [...(familyGlance?.[kid]?.running || []), ...outboxRead().filter(r => !r.op && r.baby_id === kid && r.in_progress)]
  .some(a => a.kind === kind && !stoppedLocally(a.id)) || (kid === baby?.id && !!runningTimer(kind));
const kidNames = ks => { const n = ks.map(k => k.name), and = isHi() ? " और " : " and "; return n.length < 3 ? n.join(and) : n.slice(0, -1).join(", ") + and + n[n.length - 1]; };
function saveForSiblings(src, ids) {
  if (!src || !BOTH_KINDS.includes(src.kind) || isViewer()) return { done: [], skipped: [] };
  const kids = [...new Set(ids)].map(id => familyKids.find(k => k.id === id)).filter(k => k && k.id !== src.baby_id && !expectingKid(k));
  const done = [], skipped = [], rows = [];
  for (const k of kids) {
    if (src.in_progress && kidRunning(k.id, src.kind)) { skipped.push(k); continue; }
    const row = actInsertFast({ family_id: familyId, baby_id: k.id, kind: src.kind, title: src.title, details: src.details || "", occurred_at: src.occurred_at, ...(src.in_progress ? { in_progress: true } : {}) });
    if (src.in_progress && familyGlance?.[k.id]) familyGlance[k.id].running.push(row);
    done.push(k); rows.push(row);
  }
  return { done, skipped, rows };
}
// What was saved, for whom, and whether it is on the server yet (offline: on this phone, waiting to sync)
function siblingsSavedText(srcKid, r) {
  const first = familyKids.find(k => k.id === srcKid), all = [first, ...r.done].filter(Boolean);
  const parts = [r.done.length ? HT(isOffline() ? "also_saved_offline" : "saved_for_list", { list: kidNames(all) }) : "",
    r.skipped.length ? HT("also_timer_running", { list: kidNames(r.skipped) }) : ""].filter(Boolean);
  return parts.join(" · ");
}
// After a one-tap save (diaper chip, sleep timer): "Also for Anaya" in the toast; with 3+ children it opens a chooser
function alsoForAction(src) {
  const sibs = siblingsFor(src.baby_id);
  if (!sibs.length || !BOTH_KINDS.includes(src.kind)) return null;
  return { label: sibs.length === 1 ? HT("also_for_name", { name: sibs[0].name }) : HT("also_for_more"), cls: "also-for",
    run: () => sibs.length === 1 ? toastSiblings(src, [sibs[0].id]) : openAlsoFor(src) };
}
function toastSiblings(src, ids) {
  const r = saveForSiblings(src, ids); haptic(10);
  if (currentTab === "home") { if (homeCache) paintHome(homeCache); else renderHome(); }
  // CS-16: the first child's own Undo stays offered next to the copies' Undo ("Undo all" removes every entry this tap made)
  const undoCopies = siblingsUndo(r), first = familyKids.find(k => k.id === src.baby_id);
  const undoAll = undoCopies && src.id && { label: HT("also_undo_all"), cls: "also-undo-all", run: async () => {
    await actDeleteFast(src.id); await undoCopies.run(); toast(HT("also_undone", { list: kidNames([first, ...r.done].filter(Boolean)) })); } };
  toast(siblingsSavedText(src.baby_id, r) || HT("also_none"), undoCopies ? [undoCopies, undoAll].filter(Boolean) : 5000);
}
// Audit A-14: the toast that says "Saved for Aarav and Anaya" offers Undo for the copies it made. Each copy is its own
// record and is removed on its own (through the outbox, so it works offline); the first child's entry stays.
function siblingsUndo(r) {
  if (!r?.rows?.length) return null;
  const kids = r.done.slice();
  return { label: HT("also_undo", { list: kidNames(kids) }), cls: "also-undo", run: async () => {
    for (const row of r.rows) { await actDeleteFast(row.id); const g = familyGlance?.[row.baby_id]; if (g?.running) g.running = g.running.filter(x => x.id !== row.id); }
    if (currentTab === "home") { if (homeCache) paintHome(homeCache); else renderHome(); }
    toast(HT("also_undone", { list: kidNames(kids) })); } };
}
window.openAlsoFor = src => {
  const sibs = siblingsFor(src.baby_id); window.__alsoSrc = src;
  openSheet(`<div class="sheet-head" id="also-sheet"><div><h2>${HT("also_for_q", { what: recTitle(src.title) || HT("k_" + src.kind) })}</h2><p class="sheet-sub">${HT("also_for_help")}</p></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("common_close")}">×</button></div>
    <div class="chips also-kids" role="group" aria-label="${esc(HT("also_for"))}">${sibs.map(k => `<button type="button" class="chip also-kid" data-kid="${k.id}" aria-pressed="false" onclick="alsoToggle(this)">${esc(k.name)}</button>`).join("")}
      ${sibs.length > 1 ? `<button type="button" class="chip also-all" aria-pressed="false" onclick="alsoAll(this)">${HT("also_all_n", { n: sibs.length })}</button>` : ""}</div>
    <button class="primary wide" onclick="alsoSave()">${HT("save")}</button>`, HT("also_for"));
};
window.alsoToggle = b => { b.classList.toggle("on"); b.setAttribute("aria-pressed", b.classList.contains("on")); const all = document.querySelector(".also-all"), kids = [...document.querySelectorAll(".also-kid")];
  if (all) { const on = kids.every(x => x.classList.contains("on")); all.classList.toggle("on", on); all.setAttribute("aria-pressed", on); } };
window.alsoAll = b => { const on = !b.classList.contains("on"); document.querySelectorAll(".also-kid, .also-all").forEach(x => { x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); };
window.alsoSave = () => { const ids = [...document.querySelectorAll(".also-kid.on")].map(b => b.dataset.kid); closeSheet(); if (ids.length && window.__alsoSrc) toastSiblings(window.__alsoSrc, ids); window.__alsoSrc = null; };
function paintLogBoth(kind) {
  const el = document.getElementById("log-both"); if (!el) return;
  const others = familyKids.filter(k => k.id !== baby?.id && !expectingKid(k));
  el.innerHTML = others.length && BOTH_KINDS.includes(kind) && !isViewer() ? `<div class="field log-both"><label>${HT("also_for")} <em>${HT("optional")}</em></label><div class="chips">${others.map(k => `<button type="button" class="chip also-kid" data-kid="${k.id}" aria-pressed="false" onclick="alsoToggle(this)">${esc(k.name)}</button>`).join("")}${others.length > 1 ? `<button type="button" class="chip also-all" aria-pressed="false" onclick="alsoAll(this)">${HT("also_all_n", { n: others.length })}</button>` : ""}</div><small class="muted">${HT("also_for_help")}</small></div>` : "";
}
function renderLogFields() {
  const kind = document.getElementById("kind")?.value || "feeding", box = document.getElementById("log-fields"); if (!box) return;
  paintLogBoth(kind);
  // Chip values stay English (they are what is saved and read back); labels and questions come from i18n/log.js.
  const D = ["5 min", "10 min", "15 min", "20 min", "30 min", "45 min", "60 min"].map(v => [v, lvDur(v)]), L = k => HT("log_" + k);
  const T = {
    feeding: `${chips("feed-type", L("q_feed_type"), [["Breastfeeding", "🤱 " + L("c_breast")], ["Bottle", "🍼 " + lv("Bottle")], ["Formula", "🥛 " + lv("Formula")], ["Expressed milk", `${SVG_JAR} ${L("c_expressed")}`], ...(gjLayout()?.cupChip ? [["Cup", "🥛 " + lv("Cup")]] : [])], { tiles: true })}
      ${chips("feed-side", L("q_side"), ["Left", "Right", "Both"].map(v => [v, lv(v)]), { optional: true })}
      <div class="field inline-field"><label>${L("f_amount")} <em>${HT("optional")}</em></label>
        <div class="stepper"><button type="button" class="step" onclick="stepMl(-10)" aria-label="${L("ml_less")}">−</button><label class="step-val"><input id="feed-ml" type="number" min="0" max="400" inputmode="numeric" placeholder="0" oninput="paintMl()"><span>ml</span></label><button type="button" class="step" onclick="stepMl(10)" aria-label="${L("ml_more")}">＋</button></div>
        <div class="chips ml-presets">${[30, 60, 90, 120, 150].map(v => `<button type="button" class="chip small-chip" data-v="${v}" onclick="setMl(${v})">${v} ml</button>`).join("")}</div></div>
      ${chips("feed-duration", L("q_duration"), D, { optional: true })}
      ${chips("feed-burped", L("q_burped"), [["Yes", "😮‍💨 " + lv("Yes")], ["No", L("c_not_yet")]], { optional: true })}
      ${timerHint("feeding", L("timer_breast"))}`,
    // Clinical / nutrition guidance stays in English until a qualified review approves a translation (standard, rule 5).
    food: `${gjMonths() < 6 ? `<p class="notice small" lang="en">Check with your paediatrician before starting solid food.</p>` : ""}
      ${chips("food-meal", L("q_meal"), [["Breakfast", "🌅 "], ["Lunch", "☀️ "], ["Dinner", "🌙 "], ["Snack", "🍎 "], ["Water / drink", "💧 "]].map(([v, i]) => [v, i + lv(v)]), { tiles: true })}
      <div class="field"><label for="food-items">${L("f_foods")} <em>${L("f_foods_hint")}</em></label><input id="food-items" placeholder="${L("ph_foods")}"><div class="chips food-recent" id="food-recent"></div></div>
      ${chips("food-amount", L("q_how_much"), ["A taste", "A few spoons", "Half a bowl", "Full bowl"].map(v => [v, lv(v)]), { optional: true })}
      ${chips("food-liked", L("q_liked"), [["Loved it", "😋 "], ["Okay", "🙂 "], ["Refused", "🙅 "]].map(([v, i]) => [v, i + lv(v)]), { optional: true })}
      ${chips("food-reaction", L("q_reaction"), ["None", "Rash", "Vomiting", "Diarrhoea", "Swelling", "Other"].map(v => [v, lv(v)]), { optional: true })}
      <p class="small muted" lang="en">${FOOD_REACTION_WARN}</p>
      <div class="field"><label for="food-water">${L("f_water_drunk")} <em>${HT("optional")}</em></label><input id="food-water" type="number" min="0" inputmode="numeric" placeholder="${L("ph_60")}"></div>`,
    potty: `${chips("potty-result", L("q_potty"), [["Pee in potty", "💧 " + L("c_pee")], ["Poop in potty", "💩 " + L("c_poop")], ["Pee + poop in potty", "💧💩 " + L("c_both")], ["Tried, nothing", "🙂 " + L("c_tried")], ["Accident", "😬 " + L("c_accident")]], { tiles: true })}
      ${chips("potty-prompt", L("q_who_asked"), [["Asked by themselves", "🙋 " + L("c_they_asked")], ["We reminded", "⏰ " + L("c_we_reminded")]], { optional: true })}
      `,
    diaper: `${chips("diaper-type", L("q_diaper"), [["Wet", "💧 " + lv("Wet")], ["Poop", "💩 " + lv("Poop")], ["Wet + poop", "💧💩 " + L("c_both")]], { tiles: true })}
      ${chips("diaper-colour", L("q_colour"), ["Yellow", "Mustard", "Green", "Brown", "Other"].map(v => [v, lv(v)]), { optional: true })}
      ${chips("diaper-consistency", L("q_consistency"), ["Liquid", "Soft", "Formed", "Hard"].map(v => [v, lv(v)]), { optional: true })}`,
    sleep: `${chips("sleep-type", L("q_sleep_type"), [["Nap", "☀️ " + lv("Nap")], ["Night sleep", "🌙 " + L("c_night")]], { tiles: true })}
      ${chips("sleep-duration", L("q_duration"), ["15 min", "30 min", "45 min", "1 hour", "1.5 hours", "2 hours", "3 hours", "4 hours", "5+ hours"].map(v => [v, lvDur(v)]), { optional: true })}
      ${timerHint("sleep", L("timer_sleep"))}`,
    bath: chips("bath-type", L("q_bath"), [["Full bath", "🛁 " + lv("Full bath")], ["Sponge bath", "🧽 " + L("c_sponge")], ["Wipe down", "🧼 " + lv("Wipe down")]], { tiles: true }),
    medicine: `<div class="field"><label for="medicine-name">${L("f_med_name")}</label><input id="medicine-name" placeholder="${L("ph_med")}"><div class="chips med-recent" id="med-recent"></div></div>
      <div class="field"><label for="medicine-dose">${L("f_dose")} <em>${HT("optional")}</em></label><input id="medicine-dose" placeholder="${L("ph_dose")}"></div>
      ${chips("medicine-status", L("q_med_status"), [["Given", "✓ " + L("c_med_given")], ["Skipped", L("c_skipped")], ["As needed", L("c_as_needed")]])}`,
    health: `${chips("health-type", L("q_health"), [["Temperature", "🌡️ " + lv("Temperature")], ["Doctor check-up", "🩺 " + L("c_checkup")], ["Symptom", "🤒 " + lv("Symptom")], ["Other", "📝 " + lv("Other")]], { tiles: true })}<div class="field"><label for="health-value">${L("f_value_details")} <em>${HT("optional")}</em></label><input id="health-value" placeholder="${L("ph_temp_c")}"></div>`,
    growth: `${chips("growth-type", L("q_growth"), [["Weight", "⚖️ " + lv("Weight")], ["Height", "📏 " + lv("Height")], ["Head circumference", "⭕ " + L("c_head")]], { tiles: true })}<div class="field inline-field"><label for="growth-value">${L("f_value")}</label><div class="unit-row"><input id="growth-value" inputmode="decimal" autocomplete="off" placeholder="${L("ph_growth")}"><div class="chips unit-chips" id="growth-units"></div></div><input type="hidden" id="growth-unit" value="kg"></div>`,
    vaccine: `<div class="field"><label for="vaccine-name">${L("f_vax_name")}</label><input id="vaccine-name" placeholder="${L("ph_vax")}"></div>${chips("vaccine-status", L("q_status"), [["Given", "✓ " + L("c_vax_given")], ["Scheduled", L("c_scheduled")], ["Pending", L("c_pending")]])}<div class="field"><label for="vaccine-date">${HT("log_vax_sched_date")} <em>${HT("log_vax_sched_date_hint")}</em></label><input id="vaccine-date" type="date"></div>`,
    note: `${chips("note-type", L("q_memory"), [["Milestone", "🌟 " + lv("Milestone")], ["Photo memory", "📸 " + L("c_photo")], ["First time", "🎉 " + lv("First time")], ["Other", "💛 " + lv("Other")]], { tiles: true })}
      <div class="field"><label for="note-what">${L("f_what_happened")} <em>${HT("optional")}</em></label><input id="note-what" placeholder="${L("ph_memory")}"></div>`,
    activity: `${chips("activity-type", L("q_activity"), [...ACTIVITIES, ...(baby.custom_activities || [])].map(a => [a, (ACTIVITY_ICONS[a] || "⭐") + " " + lv(a)]), { tiles: true })}
      <div class="field"><label for="activity-custom">${L("f_new_activity")} <em>${L("f_new_activity_hint")}</em></label><input id="activity-custom" placeholder="${L("ph_activity")}"></div>
      ${chips("activity-duration", L("q_how_long"), D, { optional: true })}`
  };
  box.innerHTML = (kind === "feeding" ? asUsualHTML() : "") + (T[kind] || T.note);
  if (isHi()) box.querySelectorAll("label > em").forEach(e => { if (e.textContent === "optional") e.textContent = HT("optional"); });   // chips() marks optional fields in English
  foldExtraFields(kind, box);
  // "Side" only matters for breastfeeding: it shows once Breast is picked (and is cleared if the type changes).
  if (kind === "feeding") {
    const typeIn = document.getElementById("feed-type"), sideIn = document.getElementById("feed-side"), sideF = sideIn?.closest(".field");
    const cupOnly = ["feed-duration", "feed-burped"].map(id => document.getElementById(id)?.closest(".field")).filter(Boolean), hint = document.querySelector("#log-fields .timer-hint");
    const fold = document.querySelector('#log-fields .more-fields[data-fold="log-feeding"]');
    const syncCup = () => { const cup = typeIn?.value === "Cup"; cupOnly.forEach(f => { f.hidden = cup; }); if (hint) hint.hidden = cup; if (fold) fold.hidden = cup; };
    typeIn?.addEventListener("change", syncCup); syncCup();
    const syncSide = () => { if (!sideF) return; const show = typeIn.value === "Breastfeeding"; sideF.hidden = !show;
      if (!show && sideIn.value) { sideIn.value = ""; sideF.querySelectorAll(".chip").forEach(c => { c.classList.remove("on"); c.setAttribute("aria-pressed", "false"); }); } };
    sideF?.classList.add("inline-field"); typeIn?.addEventListener("change", syncSide); syncSide();
  }
  const K = kindOf(kind), hero = document.getElementById("log-hero");
  document.querySelector(".log-form")?.setAttribute("data-tone", K.tone); document.querySelector(".save-bar")?.setAttribute("data-tone", K.tone);
  // Contextual Boo only for everyday care (feeding, diapers, sleep); clinical forms stay plain.
  const formBoo = { feeding: "milky", diaper: "fresh", sleep: "sleepy" }[kind];
  if (hero) { hero.dataset.tone = K.tone; hero.innerHTML = `<span class="lh-icon${KB_OBJ_OF[kind] ? " has-obj" : ""}">${KB_OBJ_OF[kind] ? kbObj(KB_OBJ_OF[kind], "lh-obj", 48) : K.icon}</span><div><h1>${LOG_TITLES[kind] ? HT("log_" + kind) : "New log"}</h1><p>${esc(HT("for_name", { name: baby.name }))}</p></div>${formBoo ? `<img class="kb-state lh-boo lh-${formBoo}" src="${KB_STATE(formBoo)}" alt="" aria-hidden="true">` : ""}<button type="button" class="lh-close" onclick="go(logFrom || 'home')" aria-label="${HT("close_no_save")}">×</button>`; }
  const sb = document.getElementById("log-save"); if (sb) sb.textContent = window.I18N?.lang === "hi" ? HT("save") : `Save ${SAVE_WORDS[kind] || "entry"}`;
  const wl = document.getElementById("when-label");
  if (wl) wl.textContent = HT(kind === "sleep" ? "log_fell_asleep_at" : ["feeding", "activity"].includes(kind) ? "log_started_at" : "when");
  box.querySelectorAll("input[type=hidden]").forEach(h => h.addEventListener("change", paintWhenRange));
  paintWhenRange();
  if (kind === "food") fillFoodChips();
  if (kind === "medicine") fillMedicineChips();
  if (kind === "growth") { paintGrowthUnits(); document.getElementById("growth-type")?.addEventListener("change", paintGrowthUnits); }
  // Audit A-07: picking Temperature here gives the same reading box as the Health tab's Temperature card (°C / °F, how it
  // was measured, a number keyboard); another choice puts the plain details box back.
  if (kind === "health") { const ht = document.getElementById("health-type"); ht?.addEventListener("change", () => tempFields(ht.value === "Temperature")); }
  const photoField = document.getElementById("photo-memory-field"); if (photoField) photoField.style.display = kind === "note" ? "" : "none";
}
window.renderLogFields = renderLogFields;
// D-004 (owner-approved, option C): the last bottle feed as a one-tap "As usual" card at the top of the feed form.
// Same semantics as Today's "Same again": type + amount only, saved now; the full form stays below.
function asUsualHTML() {
  const i = quickPresets.findIndex(q => q.kind === "feeding"); if (i < 0) return "";
  const q = quickPresets[i], ml = (q.details.match(/Amount:\s*(\d+(?:\.\d+)?)/) || [])[1];
  return `<button type="button" class="as-usual" onclick="saveAsUsual(${i})" aria-label="${esc(HT(ml ? "log_usual_aria_ml" : "log_usual_aria", { title: recTitle(q.title), ml }))}"><span class="au-k">${HT("log_as_usual")}</span><span class="au-v">${esc(recTitle(q.title))}${ml ? ` · <b>${ml} ml</b>` : ""}</span><span class="au-go">${HT("log_save_now")}</span></button>`;
}
window.saveAsUsual = i => { go(logFrom || "home"); quickSave(i); };
// The main choice (and amount/time) stays on the form; extra details fold under "More details". Their values still
// save exactly as before, and each phone remembers if a parent keeps the section open.
const FOLD_FIELDS = { feeding: ["feed-duration", "feed-burped"], diaper: ["diaper-colour", "diaper-consistency"], food: ["food-amount", "food-liked", "food-reaction", "food-water"],
  potty: ["potty-prompt"], activity: ["activity-custom", "activity-duration"] };
function foldExtraFields(kind, box) {
  const fields = (FOLD_FIELDS[kind] || []).map(id => document.getElementById(id)?.closest(".field")).filter(f => f && box.contains(f));
  if (!fields.length) return;
  const tips = [...box.children].filter(el => el.matches("p.small.muted"));   // helper text that belongs with the extra fields
  const names = fields.map(f => (f.querySelector("label")?.firstChild?.textContent || "").replace(/[?]/g, "").trim()).filter(Boolean);
  const id = "log-" + kind, d = document.createElement("details");
  d.className = "more-fields"; d.dataset.fold = id; d.open = foldOpen(id);
  d.addEventListener("toggle", () => rememberFold(id, d.open));
  d.innerHTML = `<summary><span>${HT("log_more_details")}</span><small>${esc(names.join(", "))}</small></summary>`;
  fields[0].before(d); fields.forEach(f => d.append(f)); tips.forEach(p => d.append(p));
}
// Medicines given in the last 60 days as one-tap chips (name + last dose), so a daily vitamin isn't retyped.
async function fillMedicineChips() {
  const box = document.getElementById("med-recent"); if (!box) return;
  const since = new Date(Date.now() - 60 * 86400000).toISOString();
  const { data } = await supabaseClient.from("activities").select("title,details,occurred_at").eq("baby_id", baby.id).eq("kind", "medicine").gte("occurred_at", since).lte("occurred_at", new Date().toISOString()).order("occurred_at", { ascending: false }).limit(200);
  const seen = new Map(); (data || []).forEach(a => { const k = (a.title || "").trim(); if (k && !seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), { name: k, dose: (String(a.details || "").match(/Dose:\s*([^·]+)/)?.[1] || "").trim() }); });
  const list = [...seen.values()].slice(0, 6); if (!document.getElementById("med-recent")) return;
  box.innerHTML = list.map((m, i) => `<button type="button" class="chip small-chip" data-i="${i}">${esc(m.name)}${m.dose ? ` · ${esc(m.dose)}` : ""}</button>`).join("");
  box.querySelectorAll("button").forEach(b => b.onclick = () => { const m = list[+b.dataset.i]; document.getElementById("medicine-name").value = m.name; const d = document.getElementById("medicine-dose"); if (d && m.dose) d.value = m.dose; box.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
}
// Shows the actual time span, e.g. "Sleep: 7:00 PM – 8:00 PM", so the start/end is never ambiguous.
window.paintWhenRange = () => {
  const out = document.getElementById("when-range"); if (!out) return;
  const kind = document.getElementById("kind")?.value, at = document.getElementById("occurred")?.value;
  const dur = document.getElementById({ sleep: "sleep-duration", feeding: "feed-duration", activity: "activity-duration" }[kind] || "")?.value;
  const mins = dur ? minutesFrom("Duration: " + dur) : 0;
  if (!at || !mins) { out.textContent = kind === "sleep" ? HT("log_sleep_when_help") : ""; return; }
  const s = new Date(at), e = new Date(s.getTime() + mins * 60000);
  out.textContent = HT(localDate(e) !== localDate(s) ? "log_range_next" : "log_range", { label: kind === "sleep" ? HT("sleep") : HT("k_" + kind), start: fmtTime(s), end: fmtTime(e) });
};
let logFrom = "home";
// `only`: the form is for that one choice (e.g. the Temperature card's Add) — the other choices are hidden.
window.quickLog = (k, pick, only = false) => {
  if (viewOnly()) return;
  if (expectingKid(baby)) { toast(HT("exp_nothing_to_log", { name: baby.name })); return; }   // chapter 0: nothing to log before the birth
  if (isOffline() && !OFFLINE_KINDS.includes(k)) { toast(NEEDS_NET); return; }
  // Audit A-04: while a breastfeeding timer runs, the Breast lane opens that running feed (as starting a timer does),
  // not a blank form that would add a second feed.
  if (k === "feeding" && pick === "Breastfeeding" && timersSupported) { const run = runningTimer("feeding");
    if (run) { actsById[run.id] = actsById[run.id] || run; toast(HT("home_feed_running")); openEntry(run.id); return; } }
  if (currentTab !== "log") logFrom = TAB_OF[currentTab] || currentTab;
  closeSheet(); animateNext = currentTab !== "log"; currentTab = "log"; toTop(); renderLog(k);
  if (pick) document.querySelector(`#log-fields .chips.tiles .chip[data-value="${pick}"]`)?.click();
  if (pick && only) lockChoice(k, pick);
  if (pick) document.querySelector("#log-fields .as-usual")?.remove();
};
window.pickTempUnit = u => { try { localStorage.setItem("bc.tempUnit", u); } catch {} const v = document.getElementById("health-value"); if (v) v.placeholder = HT(u === "°F" ? "log_ph_temp_f" : "log_ph_temp"); };
// The temperature as saved: a bare number gets the unit picked in the dropdown ("38.2" + °C → "38.2°C").
function healthValueWithUnit() {
  const v = document.getElementById("health-value")?.value?.trim() || "", u = document.getElementById("temp-unit")?.value;
  return u && /^\d{2,3}(?:[.,]\d+)?$/.test(v) ? v.replace(",", ".") + u : v;
}
const row_after = (el, html) => el && el.insertAdjacentHTML("afterend", html);
function lockChoice(kind, pick) {
  const field = document.querySelector("#log-fields .chips.tiles")?.closest(".field");
  if (field) field.style.display = "none";   // the choice is already made; its hidden value still saves
  if (kind === "health" && pick === "Temperature") {
    const h = document.querySelector("#log-hero h1"); if (h) h.textContent = HT("log_temp_title");
    tempFields(true);
  }
}
function tempFields(on) {
  const v = document.getElementById("health-value"), field = v?.closest(".field"), lab = field?.querySelector("label");
  if (!v) return;
  if (!on) {   // back to the plain "Value / details" box
    const box = document.querySelector(".temp-box"); if (box) box.replaceWith(v);
    document.getElementById("temp-method")?.closest(".field")?.remove();
    if (lab && lab.dataset.plain) lab.innerHTML = lab.dataset.plain;
    v.placeholder = HT("log_ph_temp_c"); v.removeAttribute("inputmode");
    const btn = document.getElementById("log-save"); if (btn && btn.dataset.plain) btn.textContent = btn.dataset.plain;
    return;
  }
  {
    if (lab) { if (!lab.dataset.plain) lab.dataset.plain = lab.innerHTML; lab.textContent = HT("log_val_temperature"); }
    if (!document.getElementById("temp-unit")) {
      // A number box with a °C / °F dropdown beside it (the last unit used is remembered on this phone).
      let u = "°C"; try { u = localStorage.getItem("bc.tempUnit") || "°C"; } catch {}
      v.placeholder = HT(u === "°F" ? "log_ph_temp_f" : "log_ph_temp"); v.setAttribute("inputmode", "decimal"); v.autocomplete = "off";
      const row = document.createElement("div"); row.className = "unit-row temp-box"; v.replaceWith(row); row.append(v);
      row.insertAdjacentHTML("beforeend", `<select id="temp-unit" class="unit-select" aria-label="${HT("log_unit")}" onchange="pickTempUnit(this.value)"><option${u === "°C" ? " selected" : ""}>°C</option><option${u === "°F" ? " selected" : ""}>°F</option></select>`);
    }
    // How it was measured (P0-12): kept with the reading so a doctor can interpret it. It doesn't change any advice yet.
    if (!document.getElementById("temp-method")) row_after(document.querySelector(".temp-box")?.closest(".field"), chips("temp-method", HT("log_q_temp_method"), [["Armpit", HT("log_c_armpit")], ["Ear", HT("log_c_ear")], ["Forehead", HT("log_c_forehead")], ["Mouth", HT("log_c_mouth")], ["Bottom", HT("log_c_rectal")], ["Not sure", HT("log_c_not_sure")]], { optional: true }));
    if (isHi()) document.querySelectorAll("#log-fields label > em").forEach(e => { if (e.textContent === "optional") e.textContent = HT("optional"); });
    const btn = document.getElementById("log-save"); if (btn) { if (!btn.dataset.plain) btn.dataset.plain = btn.textContent; btn.textContent = HT("log_save_temp"); }
  }
}
// Growth values always carry a unit: kg or g for weight, cm for lengths (a bare "5" used to save with no unit).
const growthUnitsFor = type => type === "Weight" ? ["kg", "g"] : ["cm"];
window.paintGrowthUnits = () => {
  const box = document.getElementById("growth-units"), hid = document.getElementById("growth-unit"); if (!box || !hid) return;
  const units = growthUnitsFor(document.getElementById("growth-type")?.value || "Weight");
  if (!units.includes(hid.value)) hid.value = units[0];
  box.innerHTML = units.map(u => `<button type="button" class="chip small-chip${u === hid.value ? " on" : ""}" aria-pressed="${u === hid.value}" onclick="pickGrowthUnit('${u}')">${u}</button>`).join("");
};
window.pickGrowthUnit = u => { const hid = document.getElementById("growth-unit"); if (hid) { hid.value = u; paintGrowthUnits(); } };
// Reads the typed value ("5", "5.2 kg", "3400 g", "56cm") and returns { value, unit } in the unit picked, or null.
function readGrowthValue(type) {
  const raw = (document.getElementById("growth-value")?.value || "").trim().replace(",", ".");
  const m = raw.match(/^(\d+(?:\.\d+)?)\s*(kg|g|cm|mm)?$/i); if (!m) return null;
  const typed = (m[2] || "").toLowerCase(), unit = typed || document.getElementById("growth-unit")?.value || growthUnitsFor(type)[0];
  return { value: Number(m[1]), unit };
}
// Before saving, compares a growth value with the last one of the same kind and asks "Is this right?" when
// the change is very unlikely (more than ~60 g a day, or crossing more than 2 percentile lines), or the value
// is far outside what's possible for the baby's age (a typo or unit mix-up).
async function growthLooksWrong(type, value, unit, at) {
  const kind = type === "Height" ? "Length" : type, v = unit === "g" ? value / 1000 : unit === "mm" ? value / 10 : value;
  const months = ageMonths(at), lms = baby.gender && GROWTH[kind] ? lmsAt(GROWTH[kind].key, baby.gender, months) : null;
  const z = lms ? whoZ(v, lms) : null;
  // The wording names only what was typed and what was recorded before; it never states a norm or a usual range.
  if (z !== null && isFinite(z) && Math.abs(z) > 4) return HT("growth_check_typo", { value: `${value} ${unit}` });
  let pts = []; try { pts = await loadGrowthPoints(); } catch {}
  const prev = pts.filter(p => p.type === kind && new Date(p.date) < new Date(at)).pop(); if (!prev) return "";
  const days = Math.max(1, (new Date(at) - new Date(prev.date)) / 86400000);
  if (kind === "Weight" && Math.abs(v - prev.value) * 1000 / days > 60) {
    const g = Math.round((v - prev.value) * 1000), d = Math.round(days);
    return HT(d === 1 ? "growth_check_weight_one" : "growth_check_weight", { g: `${g > 0 ? "+" : ""}${g}`, n: d, prev: `${prev.value} kg`, date: dshort(prev.date) });
  }
  const plms = baby.gender && GROWTH[kind] ? lmsAt(GROWTH[kind].key, baby.gender, prev.months) : null;
  if (lms && plms && Math.abs(whoZ(v, lms) - whoZ(prev.value, plms)) > 1.34)
    return HT("growth_check_change", { prev: `${prev.value} ${GROWTH[kind].unit}`, date: dshort(prev.date) });
  return "";
}
let logFormId = 0, savedFormId = -1;
window.saveActivity = async () => {
  if (!document.getElementById("kind") || savedFormId === logFormId) return; // the form is gone, or this form was already saved (double tap)
  // Audit A-05: the child this form was opened for. Access to that child may have been taken away meanwhile (the
  // workspace refresh then moves the screen to another child): the entry is refused, never saved for someone else.
  const formKid = familyKids.find(k => k.id === logKidId) || (baby?.id === logKidId ? baby : null);
  if (!formKid) { toast(HT("log_kid_gone", { name: logKidName }), 9000); return; }
  // Everything below reads the form's child (formKid), never `baby`: the child on screen is not switched behind the
  // parent's back (no silent `baby = formKid` without the switch's repaint and per-child caches).
  const kind = document.getElementById("kind").value, val = id => document.getElementById(id)?.value?.trim() || "";
  const labels = { feeding: val("feed-type"), diaper: val("diaper-type"), sleep: val("sleep-type"), bath: val("bath-type"), medicine: val("medicine-name"), health: val("health-type"), growth: val("growth-type"), vaccine: val("vaccine-name"), note: val("note-type"), activity: val("activity-custom") || val("activity-type"), food: val("food-meal"), potty: val("potty-result") };
  const title = labels[kind] || { feeding: "Feed", diaper: "Diaper", sleep: "Sleep", bath: "Bath", medicine: "Medicine", health: "Health", growth: "Growth", vaccine: "Vaccination", note: "Memory", activity: "Activity", food: "Meal", potty: "Potty" }[kind];
  const parts = [], add = (label, id, suffix = "") => { const v = val(id); if (v) parts.push(`${label}: ${v}${suffix}`); };
  add("Side", "feed-side"); add("Amount", "feed-ml", " ml"); add("Duration", "feed-duration"); add("Burped", "feed-burped"); add("Duration", "activity-duration"); add("Diaper colour", "diaper-colour"); add("Consistency", "diaper-consistency"); add("Duration", "sleep-duration"); add("Medicine status", "medicine-status"); add("Dose", "medicine-dose"); if (healthValueWithUnit()) parts.push(`Health detail: ${healthValueWithUnit()}`); add("Measurement", "growth-value"); add("Vaccine status", "vaccine-status");
  if (kind === "health") add("Measured", "temp-method");
  add("Foods", "food-items"); add("Amount", "food-amount"); add("Liked", "food-liked"); add("Reaction", "food-reaction"); add("Water", "food-water", " ml"); add("Prompt", "potty-prompt");
  const note = val("extra-note"); if (note) parts.push(note);
  const what = kind === "note" ? val("note-what") : ""; if (what) parts.unshift(what);   // "First smile", shown on the memory card
  let details = parts.join(" · ");
  const time = document.getElementById("occurred").value; if (!time) { toast(HT("log_choose_time")); return; }
  if (["feeding", "diaper", "sleep", "bath", "activity", "food", "potty"].includes(kind) && !labels[kind]) { toast(HT("log_choose_option")); document.querySelector("#log-fields .chips")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
  // Logs are things that already happened (a scheduled vaccine is the one exception).
  if (isFuture(time) && !(kind === "vaccine" && val("vaccine-status") !== "Given")) { toast(HT("log_future")); document.getElementById("occurred")?.focus(); return; }
  if (beforeBirth(time, formKid)) { toast(HT("log_before_birth", { name: formKid.name })); document.getElementById("occurred")?.focus(); return; }
  if ((kind === "feeding" && amountBad(val("feed-ml"))) || (kind === "food" && amountBad(val("food-water")))) { toast(HT("log_amount_positive")); return; }
  if (kind === "feeding" && !(await feedAmountOk(Number(val("feed-ml")) || 0))) return;
  // Audit A-04: a manual breastfeed while a breastfeeding timer runs would record the same feed twice.
  if (kind === "feeding" && labels.feeding === "Breastfeeding" && timersSupported) {
    const run = runningTimer("feeding");
    if (run) {
      const c = await askConfirm(`${HT("log_feed_running_q", { time: fmtTime(run.occurred_at) })}\n\n${HT("log_feed_running_body")}`, { ok: HT("log_stop_timer_instead"), alt: HT("log_save_separate"), cancel: HT("common_go_back"), danger: false });
      if (c === true) { actsById[run.id] = actsById[run.id] || run; savedFormId = logFormId; go(logFrom && logFrom !== "log" ? logFrom : "home", { anim: false }); await stopTimer(run.id); return; }
      if (c !== "alt") return;
    }
  }
  let sleepRunning = false;
  if (kind === "sleep" && !val("sleep-duration")) {
    if (timersSupported && Math.abs(Date.now() - new Date(time).getTime()) <= 15 * 60000 && !runningTimer("sleep")) sleepRunning = true;
    else { toast(HT("log_sleep_need_duration")); document.querySelector("[data-for='sleep-duration']")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
  }
  let fever = null;
  // Audit A-07: a temperature entry needs its reading (an empty one used to save as "Temperature" with nothing in it).
  if (kind === "health" && labels.health === "Temperature" && !val("health-value")) { toast(HT("log_temp_missing")); document.getElementById("health-value")?.focus(); return; }
  if (kind === "health" && labels.health === "Temperature" && val("health-value")) {
    const c = tempC(healthValueWithUnit());
    if (c === null) { toast(HT(document.getElementById("temp-unit")?.value === "°F" ? "log_temp_bad_f" : "log_temp_bad_c")); return; }
    fever = feverLevel(c, new Date(time));
  }
  let newFoods = [], flagged = [];
  if (kind === "food") {
    const foods = foodsIn(val("food-items"));
    if (!foods.length && !val("food-water") && !val("food-meal")) { toast(HT("log_food_missing")); return; }
    await loadFoods(); const known = Object.fromEntries(foodsCache.map(f => [f.food_key || normFood(f.food), f]));
    newFoods = foods.filter(f => !known[normFood(f)] || !known[normFood(f)].times); flagged = foods.filter(f => known[normFood(f)]?.allergy);
    if (flagged.length && !await askConfirm(HT(flagged.length > 1 ? "log_allergy_many" : "log_allergy_one", { list: flagged.join(", ") }), { ok: HT("common_save_anyway"), cancel: HT("common_go_back"), danger: false })) return;
  }
  // A new activity name is remembered for the whole family.
  const customAct = kind === "activity" ? val("activity-custom") : "";
  if (customAct && ![...ACTIVITIES, ...(formKid.custom_activities || [])].some(x => x.toLowerCase() === customAct.toLowerCase())) {
    const { data: b2, error: e2 } = await supabaseClient.from("babies").update({ custom_activities: [...(formKid.custom_activities || []), customAct] }).eq("id", formKid.id).select().single();
    if (!e2 && b2) { formKid.custom_activities = b2.custom_activities; if (baby?.id === b2.id && baby !== formKid) baby.custom_activities = b2.custom_activities; }
  }
  if (["medicine", "vaccine"].includes(kind) && !labels[kind]) { toast(HT("log_need_name")); return; }
  // No pre-selected "Given": a dose record is made only when someone says it was given (content audit F-2).
  if (kind === "medicine" && !val("medicine-status")) { toast(HT("log_med_status_missing")); document.querySelector("[data-for='medicine-status']")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
  // Audit A-01 (P0): a dose given from Quick log / ＋ › Medicine goes through the same guarded path as Health › Give now.
  // A medicine with an active plan for this child: the double-dose check (doseCheck) and the server's dose function
  // (record_unscheduled_dose: linked to the plan, the server's own recent-dose window, covers the scheduled dose it
  // replaces). A free-text medicine with no plan still saves as an entry, after the same check against records of that
  // name within the interval of any plan of that name (at least 30 minutes).
  // Audit A-06: a vaccine from ＋ is written to the vaccination record itself (Vaccines tab, doctor report, passport), not
  // only to the timeline. Status is required. A dose of the same vaccine already recorded asks first. No date is ever
  // suggested: "Given" uses the date entered here, "Scheduled" the date chosen, "Pending" has none.
  let vaxWrite = null;
  if (kind === "vaccine") {
    const st = val("vaccine-status");
    if (!st) { toast(HT("log_vax_status_missing")); document.querySelector("[data-for='vaccine-status']")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    // MED-10: a Scheduled vaccine needs the date the parent chose (never today by default: no date is ever suggested)
    if (st === "Scheduled" && !val("vaccine-date")) { toast(HT("log_vax_need_date")); document.getElementById("vaccine-date")?.focus(); return; }
    const day = localDate(new Date(time)), norm = n => String(n || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    const { data: have, error: vErr } = await supabaseClient.from("vaccinations").select("id,name,status,given_on,due_on").eq("baby_id", formKid.id);
    if (vErr) { toast(isNetworkError(vErr) ? NEEDS_NET : vErr.message); return; }
    const same = (have || []).filter(v => norm(v.name) === norm(labels.vaccine));
    const given = same.find(v => v.status === "given"), planned = same.find(v => v.status === "scheduled" || v.status === "review");
    if (given || (st !== "Given" && planned)) {
      const q = given ? HT("log_vax_dup_given", { name: given.name || labels.vaccine, date: given.given_on ? dshort(given.given_on) : "" }) : HT("log_vax_dup_plan", { name: planned.name || labels.vaccine });
      if (!await askConfirm(`${q}\n\n${HT("log_vax_dup_body")}`, { ok: HT("log_vax_save_again"), cancel: HT("common_go_back"), danger: false })) return;
    }
    vaxWrite = st === "Given" && planned && !given ? { update: planned.id, patch: { status: "given", given_on: day } }
      : { insert: { id: newId(), family_id: familyId, baby_id: formKid.id, name: labels.vaccine, age_label: "Other", ...(st === "Given" ? { status: "given", given_on: day, due_on: day } : { status: "scheduled", due_on: st === "Scheduled" ? val("vaccine-date") : null }) } };
  }
  // Medicine Safety Integrity (matrix rows 1–5): Given, As needed and Skipped all go through record_medicine_entry; a name
  // that matches an active course of this child goes by the course's id, any other name by the name (a Routine-made
  // schedule of that name is the server's plan). The server's check is the only one (no app-only window).
  let medPlan = null;
  if (kind === "medicine") {
    const nm = medNormName(labels.medicine), plans = await medPlansFor(formKid.id);
    medPlan = plans.find(m => m.active !== false && m.baby_id === formKid.id && medNormName(m.name) === nm) || null;
  }
  if (kind === "growth") {
    if (!labels.growth) { toast(HT("log_growth_type_missing")); return; }
    const g = readGrowthValue(labels.growth);
    if (!g) { toast(HT("log_growth_number")); return; }
    if (!(g.value > 0)) { toast(HT("log_growth_positive")); return; }
    const warn = await growthLooksWrong(labels.growth, g.value, g.unit, new Date(time));
    if (warn && !await askConfirm(`${HT("common_is_right")}\n\n${warn}`, { ok: HT("common_save_anyway"), cancel: HT("common_go_back"), danger: false })) return;
    details = details.replace(/Measurement:\s*[^·]*/, `Measurement: ${g.value} ${g.unit}`);
  }
  const photo = document.getElementById("activity-photo")?.files?.[0];
  if (photo && kind === "note") {
    if (!photo.type.startsWith("image/")) { toast(HT("log_need_image")); return; }
    const small = await shrinkImage(photo, 1600);
    if (small.size > 8 * 1024 * 1024) { toast(HT("log_photo_big")); return; }
    const safe = small.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "memory.jpg", path = `${familyId}/${formKid.id}/timeline-${Date.now()}-${safe}`;
    const up = await supabaseClient.storage.from("prescriptions").upload(path, small, { upsert: false });
    if (up.error) { toast(HT("log_photo_failed", { error: up.error.message })); return; }
    details = [details, `Photo: ${path}`].filter(Boolean).join(" · ");
  }
  // CS-03 (child context contract): checked again AFTER every question and request above, right before anything is
  // written. Access to the form's child taken away while a question was open: refused with the form's own message.
  const formCtx = { childId: formKid.id, familyId, name: formKid.name };
  if (!childStillOk(formCtx, { current: false })) return;
  if (vaxWrite?.insert) vaxWrite.insert.baby_id = formKid.id;
  const occurred_at = new Date(time).toISOString();
  const saveBtn = document.getElementById("log-save");
  const saveText = saveBtn?.textContent;
  if (saveBtn) { if (saveBtn.disabled) return; saveBtn.disabled = true; saveBtn.textContent = HT("log_saving"); }
  savedFormId = logFormId;
  if (vaxWrite) {
    const r = vaxWrite.update ? await supabaseClient.from("vaccinations").update(vaxWrite.patch).eq("id", vaxWrite.update)
      : await supabaseClient.from("vaccinations").insert(vaxWrite.insert);
    if (r.error && !(vaxWrite.insert && sameIdDuplicate(r.error, vaxWrite.insert.id))) {
      savedFormId = -1; if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = saveText; }
      toast(isNetworkError(r.error) ? NEEDS_NET : r.error.message); return;
    }
  }
  if (kind === "medicine") {
    const st = val("medicine-status"), note = details.split(/\s*·\s*/).filter(x => !/^Medicine status:/.test(x)).join(" · ");
    const until = medPlan?.end_on ? new Date(new Date(medPlan.end_on + "T00:00:00").getTime() + 86400000).toISOString() : null;
    const row = medPlan ? { op: "give", id: newId(), medication_id: medPlan.id, title: medPlan.name, baby_id: formKid.id, status: st, occurred_at, until, note, show: true }
      : { op: "entry", id: newId(), title, baby_id: formKid.id, status: st, occurred_at, note, show: true };
    const outcome = await queueDose(row);
    // "Don't record" (or the child is no longer this person's to log for): the form stays, nothing was written
    if (outcome === "cancelled") { savedFormId = -1; if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = saveText; } return; }
    viewDate = startOfDay(new Date(occurred_at)); go(logFrom && logFrom !== "log" ? logFrom : "home", { anim: false });
    return;
  }
  const saved = actInsertFast({ family_id: familyId, baby_id: formKid.id, kind, title, details, occurred_at, ...(sleepRunning ? { in_progress: true } : {}) });
  if (sleepRunning) toast(HT("log_sleep_running_now"), 6000);
  homeAddLocal(saved);
  const alsoIds = BOTH_KINDS.includes(kind) ? [...document.querySelectorAll("#log-both .chip.also-kid.on")].map(b => b.dataset.kid) : [];
  const alsoR = saveForSiblings({ baby_id: formKid.id, kind, title, details, occurred_at }, alsoIds), alsoFor = alsoR.done;
  const reaction = kind === "food" && val("food-reaction") && val("food-reaction") !== "None";
  // the reaction warning itself is clinical guidance: it stays in English until reviewed
  if (reaction) toast(HT("log_reaction_noted", { warn: FOOD_REACTION_WARN }), 9000);
  else if (newFoods.length) toastK("log_first_taste", { list: newFoods.join(", ") });
  else if (alsoFor.length) toast(siblingsSavedText(formKid.id, alsoR), siblingsUndo(alsoR) || 4000);
  else if (manyKids()) toast(HT("gj_t_saved", { name: formKid.name }));   // with several children the confirmation names the child
  else toastK("log_saved_shared");
  if (kind === "activity" || kind === "bath") tickMatchingTask(title, formKid.id);
  // Back to the screen the log was started from (it used to jump to Home from Routine, Tasks etc.).
  viewDate = startOfDay(new Date(occurred_at)); go(kind === "note" ? "memories" : logFrom && logFrom !== "log" ? logFrom : "home", { anim: false });
  if (fever) showFeverAlert(fever); else booMoment(kind);
};
// A big, clear alert when a fever is logged: the small grey line under the chart was easy to miss. It opens at
// once (never later, over another sheet); the paediatrician's call button is added when their number loads.
function showFeverAlert(level) {
  // With no number saved yet, offer to add it, so next time the alert can call the doctor in one tap.
  // Clinical warning: vector icons only, never a 3D object or Boo (booMoment refuses while this is on screen).
  const doctorBtn = mp => { const tel = String(mp?.paediatrician_phone || "").replace(/[^\d+]/g, ""); return tel ? `<a class="primary wide" href="tel:${esc(tel)}">📞 ${mp.paediatrician ? HT("health_fa_call_name", { name: esc(mp.paediatrician) }) : HT("health_fa_call_doc")}</a>`
    : `<button class="secondary wide fa-add-doctor" onclick="closeSheet();openMedProfile(true)">📞 ${HT("health_fa_add_number")}</button>`; };
  // The rule's message (NICE NG143) is clinical text: it is shown as written in English until a qualified review approves a translation.
  const hi = window.I18N?.lang === "hi";
  openSheet(`<div class="fever-alert${level.urgent ? " urgent" : ""}${level.amber ? " amber" : ""}" id="fever-alert"><span class="fa-icon">🌡️</span>
    <h2>${level.urgent ? HT("health_fa_urgent") : HT("health_fa_fever")}</h2><p${hi ? ' lang="en"' : ""}>${esc(level.msg)}</p>${hi ? `<p class="small fa-lang">${HT("health_fa_english_note")}</p>` : ""}
    <div id="fa-doctor">${doctorBtn(medProfile)}</div>
    ${level.urgent ? `<a class="secondary wide" href="tel:108">🚑 ${HT("health_fa_108")}</a>` : ""}
    <p class="small muted">${HT("health_fa_both_parents")}</p>
    <button class="text-link wide" onclick="closeSheet()">${HT("health_ok")}</button></div>`, HT("health_fa_label"));
  if (!medProfile) supabaseClient.from("medical_profiles").select("*").eq("baby_id", baby.id).then(({ data }) => {
    const box = document.getElementById("fa-doctor"); if (box && data?.[0]) box.innerHTML = doctorBtn(data[0]);
  }, () => { });
}
// Logging an activity also ticks today's matching suggested task ("Tummy time" → "Tummy time: a few short sessions").
const ACTIVITY_TASK_WORDS = { "tummy time": /tummy/i, "massage": /massage/i, "talking": /talk/i, "reading": /read|book/i, "music": /sing|song|music/i, "outdoor": /outdoor|fresh air|walk/i, "sensory play": /sensory/i, "play time": /\bplay\b/i, "bath": /bath/i, "full bath": /bath/i, "sponge bath": /bath/i };
async function tickMatchingTask(title, kidId = baby?.id) {
  try {
    const re = ACTIVITY_TASK_WORDS[String(title).toLowerCase()] || new RegExp(String(title).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const end = startOfDay(new Date()); end.setDate(end.getDate() + 1);
    const { data } = await supabaseClient.from("tasks").select("*").eq("baby_id", kidId).is("completed_at", null).lt("due_at", end.toISOString()).gte("due_at", startOfDay(new Date()).toISOString()).limit(50);
    const t = (data || []).find(x => re.test(x.title || "") && x.category !== "medicine");
    if (t && await completeRow(t)) { toast(`Saved · “${t.title}” ticked off ✓`); if (currentTab === "home") refreshSoon(); }
  } catch { }
}

/* ---------- Tasks & medicines ---------- */
const REPEATS = [["", "Once"], ["4", "Every 4h"], ["6", "Every 6h"], ["8", "Every 8h"], ["12", "Every 12h"], ["24", "Daily"], ["168", "Weekly"]];
const repeatLabel = h => !h ? "" : h === 24 ? "Daily" : h === 168 ? "Weekly" : h % 24 === 0 ? `Every ${h / 24} days` : `Every ${h}h`;
const isMedicine = t => t.category === "medicine";
let tasksById = {};
async function renderTasks() {
  const vt = viewToken();
  await ensureAgeTasks();
  const { data, error } = await supabaseClient.from("tasks").select("*").eq("baby_id", baby.id).order("due_at", { ascending: true });
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (error) { toast(error.message); return; }
  const todayStart = startOfDay(new Date()), tomorrow = new Date(todayStart); tomorrow.setDate(tomorrow.getDate() + 1);
  // Vaccines live in Health; yesterday's unticked suggestions quietly drop off.
  const all = (data || []).filter(t => !String(t.description || "").includes("[VACCINE") && !(t.source === "age_based" && !t.completed_at && t.due_at && new Date(t.due_at) < todayStart));
  tasksById = Object.fromEntries(all.map(t => [t.id, t]));
  const me = session.user.id, mineOnly = taskFilter === "mine";
  const visible = t => !mineOnly || t.assigned_to === me;   // "Mine" = only what's assigned to you
  // "Done 30 Nov, 9:00 · by Rahul": one sentence per key (done/skipped × with/without who)
  const doneLine = t => { const who = t.completed_by ? (t.completed_by === me ? HT("you_word") : esc(parentName(t.completed_by))) : "";
    return HT(`routine_t_${t.skipped_at ? "skipped" : "done"}_at${who ? "_by" : ""}`, { time: fmt(t.completed_at), who }); };
  const rep = h => !h ? "" : I18N.raw.en["routine_rep_" + h] ? HT("routine_rep_" + h) : h % 24 === 0 ? HT("routine_rep_days", { n: h / 24 }) : HT("routine_rep_hours", { n: h });
  const open = all.filter(t => !t.completed_at && visible(t)), doneList = all.filter(t => t.completed_at && visible(t)).sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at));
  const meds = open.filter(isMedicine), todos = open.filter(t => !isMedicine(t));
  // Today's progress: everything due today (or overdue) plus what was finished today.
  // Play and bonding suggestions for the child's age are ideas, never chores: they don't count towards today's progress
  // and are never shown as late (parenting-psychology review, 30 Nov 2026).
  const counted = t => t.source !== "age_based";
  const doneToday = all.filter(t => counted(t) && t.completed_at && new Date(t.completed_at) >= todayStart).length;
  const dueToday = all.filter(t => counted(t) && !t.completed_at && t.due_at && new Date(t.due_at) < tomorrow).length;
  const pct = doneToday + dueToday ? Math.round(doneToday / (doneToday + dueToday) * 100) : null;
  const who = t => t.assigned_to ? `<span class="who-badge${t.assigned_to === me ? " me" : ""}">${t.assigned_to === me ? "👤 " + HT("routine_t_you") : (profiles[t.assigned_to]?.parent_role === "father" ? "👨 " : profiles[t.assigned_to]?.parent_role === "mother" ? "👩 " : "👤 ") + esc(parentName(t.assigned_to))}</span>` : "";
  // repeat_until is stored as the start of the day after the last dose day (exclusive), so the shown date is one ms earlier
  const when = t => { const late = counted(t) && !t.completed_at && t.due_at && new Date(t.due_at) < Date.now(); const until = t.repeat_until ? " " + HT("routine_t_until", { date: new Date(new Date(t.repeat_until).getTime() - 1).toLocaleDateString(DL(), { day: "numeric", month: "short" }) }) : "";
    // MSA-08: a medicine is never "due": its time is the time planned (neutral, no late styling)
    if (t.category === "medicine" && t.due_at) return `<small>${HT("routine_t_planned", { time: fmt(t.due_at) })}${t.repeat_hours ? ` · 🔁 ${rep(t.repeat_hours)}` : ""}${until}${t.snoozed_until && !t.completed_at ? " · 😴 " + HT("routine_t_snoozed") : ""}</small>`;
    return `<small class="${late ? "due" : ""}">${t.due_at ? (late ? HT("routine_t_due", { time: fmt(t.due_at) }) : fmt(t.due_at)) : HT("routine_t_no_reminder")}${t.repeat_hours ? ` · 🔁 ${rep(t.repeat_hours)}` : ""}${until}${t.snoozed_until && !t.completed_at ? " · 😴 " + HT("routine_t_snoozed") : ""}</small>`; };
  const badge = t => t.source === "age_based" ? `<span class="sugg-badge">✨ ${HT("routine_t_for_age", { age: esc(ageGroup().label) })}</span>` : "";
  const todoRow = t => `<div class="list-row${t.completed_at ? " done" : ""}">
    <button class="check${t.completed_at ? " on" : ""}" onclick="toggleTask('${t.id}',${t.completed_at ? "false" : "true"})" aria-label="${esc(HT(t.completed_at ? "routine_t_mark_not_done" : "routine_t_mark_done"))}: ${esc(t.title)}">✓</button>
    <span class="t-body tap" role="button" tabindex="0" onclick="openTask('${t.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}"><strong${enLang(t)}>${esc(t.title)}</strong>${t.description ? `<small>${esc(t.description)}</small>` : ""}${when(t)}<span class="badges">${badge(t)}${who(t)}</span></span></div>`;
  // Medicine rows: the buttons RECORD a dose (Given / Skip); they never say the medicine was given by the app.
  const medRow = t => `<div class="list-row rt-med"><span class="t-icon tone-peach" aria-hidden="true">💊</span>
    <span class="t-body"><span class="tap" role="button" tabindex="0" onclick="openTask('${t.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}"><strong>${esc(t.title)}</strong>${t.description ? `<small>${esc(t.description)}</small>` : ""}${when(t)}<span class="badges">${who(t)}</span></span>${medSyncNote(doseWaiting(t.id))}
      <span class="row-actions"><button class="primary small-btn" onclick="doseTask('${t.id}','Given')" aria-label="${esc(HT("routine_t_given_aria", { med: t.title }))}">✓ ${HT("routine_t_given")}</button><button class="text-link" onclick="doseTask('${t.id}','Skipped')" aria-label="${esc(HT("routine_t_skip_aria", { med: t.title }))}">${HT("routine_t_skip")}</button></span></span></div>`;
  const doneRow = t => isMedicine(t) ? `<div class="list-row done"><span class="t-icon tone-peach" aria-hidden="true">💊</span><span class="t-body"><strong${enLang(t)}>${esc(t.title)}</strong><small>${doneLine(t)}</small></span></div>`
    : `<div class="list-row done"><button class="check on" onclick="toggleTask('${t.id}',false)" aria-label="${esc(HT("routine_t_mark_not_done"))}: ${esc(t.title)}">✓</button><span class="t-body"><strong>${esc(t.title)}</strong><small class="done-by">${doneLine(t)}</small></span></div>`;
  app.innerHTML = routineShell("tasks", `${routineHead()}
    <div class="card progress-card"><div><strong>${pct === null ? HT("routine_t_nothing_due") : HT("routine_t_counts", { done: doneToday, left: dueToday })}</strong></div>
      <div class="bar-outer" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct ?? 0}" aria-label="${esc(pct === null ? HT("routine_t_nothing_due") : HT("routine_t_pct", { pct }))}"><div class="bar-inner" style="width:${pct ?? 0}%"></div></div></div>
    <div class="task-tools"><div class="chips" role="group" aria-label="${esc(HT("routine_t_filter_label"))}">${[["all", HT("routine_t_everyone")], ["mine", HT("routine_t_mine")]].map(([k, l]) => `<button class="chip small-chip${taskFilter === k ? " on" : ""}" aria-pressed="${taskFilter === k}" onclick="setTaskFilter('${k}')">${l}</button>`).join("")}</div>
      <button class="secondary small-btn rt-add" onclick="taskNewCat=null;openTask()">＋ ${HT("routine_t_add")}</button></div>
    ${meds.length ? `<div class="section-head"><h2>💊 ${HT("routine_t_meds")}</h2></div><section class="list">${meds.map(medRow).join("")}</section>` : ""}
    <div class="section-head"><h2>✓ ${HT("routine_t_todos")}</h2><span class="small muted">${HT("routine_t_todos_hint")}</span></div>
    <section class="list">${todos.length ? todos.map(todoRow).join("") : `<div class="empty kb-obj-empty rt-caught-up">${kbObj("clipboard", "", 72)}<span>${HT("routine_t_caught_up")}</span></div>`}</section>
    <label class="toggle-row card auto-row" for="rt-auto"><span><strong>✨ ${HT("routine_t_auto", { age: esc(ageGroup().label) })}</strong><small>${HT("routine_t_auto_help")}</small></span><input id="rt-auto" type="checkbox" ${baby.auto_daily_tasks === false ? "" : "checked"} onchange="setAutoTasks(this.checked)"></label>
    ${doneList.length ? `<details class="done-list"><summary>${HT("routine_t_completed", { n: doneList.length })}</summary><section class="list">${doneList.slice(0, 30).map(doneRow).join("")}</section></details>` : ""}`);
}
let taskFilter = "all";
window.setTaskFilter = f => { taskFilter = f; renderTasks(); };
window.openTask = id => {
  const t = id ? tasksById[id] : null;
  const repeatVal = t?.repeat_hours ? String(t.repeat_hours) : "";
  // Audit A-24: anyone who can act on this child's tasks can be assigned: owners, parents, and caregivers who look after
  // this child (all children, or this one). A caregiver records doses through the dose functions, so a dose task can be
  // assigned to the nanny. Viewers can't act, so they aren't offered.
  const assignable = m => m.role !== "viewer" && (m.role !== "caregiver" || m.all_children !== false || accessRows.some(r => r.user_id === m.user_id && r.baby_id === baby.id));
  if (!accessLoaded && members.some(m => m.role === "caregiver" && m.all_children === false)) loadAccess().then(() => { accessLoaded = true; });
  const assignOpts = [["", HT("routine_ts_either")], ...members.filter(m => assignable(m) || m.user_id === t?.assigned_to).map(m => [m.user_id, m.user_id === session.user.id ? (whoTag(m.user_id) !== "You" ? HT("routine_ts_me_tag", { tag: whoTag(m.user_id) }) : HT("routine_ts_me")) : whoRole(m.user_id)])];
  const repeats = REPEATS.map(([k]) => [k, HT("routine_rep_" + (k || "once"))]);
  const cat = t?.category || taskNewCat || "task";
  // medicine schedules are changed only by the owner or a parent (migration 20261201110000); a caregiver records doses
  const locked = !!t && isMedicine(t) && !canManage();
  const course = !!t?.medication_id;   // a course's dose: its name, frequency and end change only with the course (MED-06)
  const actions = t && !t.completed_at ? `<div class="sheet-actions">
      <button class="primary" onclick="${isMedicine(t) ? `doseTask('${t.id}','Given')` : `toggleTask('${t.id}',true)`}">✓ ${isMedicine(t) ? HT("routine_t_given") : HT("routine_ts_done")}</button>
      <button class="secondary" onclick="skipTask('${t.id}')">${HT("routine_t_skip")}</button></div>
    ${locked ? `<p class="small muted med-locked">${HT("med_safety_managers_only")}</p>` : `<div class="snooze-row" role="group" aria-label="${esc(HT("routine_ts_snooze"))}"><span class="small muted">${HT("routine_ts_snooze")}</span>${[["1h", 60], ["3h", 180], ["tomorrow", "tomorrow"]].map(([l, v]) => `<button class="chip small-chip" onclick="snoozeTask('${t.id}','${v}')">${HT("routine_ts_" + l)}</button>`).join("")}</div>`}` : locked ? `<p class="small muted med-locked">${HT("med_safety_managers_only")}</p>` : "";
  // Choosing what to add is an everyday entry point: 3D objects (to-do clipboard, medicine dropper); the form below stays plain.
  const opt = HT("routine_ts_optional");
  openSheet(`<div class="kb-routine rt-task-sheet"><div class="sheet-head"><h2${enLang(t)}>${t ? esc(t.title) : HT("routine_ts_title_new")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("routine_ts_close"))}">×</button></div>
    ${actions}
    ${t ? `<input type="hidden" id="task-cat" value="${esc(cat)}">` : `<div class="seg-pick" role="tablist">${[["task", "clipboard", HT("routine_ts_todo"), HT("routine_ts_todo_help")], ["medicine", "dropper", HT("routine_ts_med"), HT("routine_ts_med_help")]].map(([k, o, l, d]) => `<button type="button" role="tab" aria-selected="${cat === k}" class="${cat === k ? "on" : ""}" onclick="setTaskCat('${k}')">${kbObj(o, "rt-pick-obj", 40)}<strong>${l}</strong><small>${d}</small></button>`).join("")}</div><input type="hidden" id="task-cat" value="${esc(cat)}">`}
    ${course ? `<p class="small muted med-course-note">${HT("med_course_dose_note", { name: esc(t.title) })} <button type="button" class="text-link" onclick="openCourseFromTask('${t.id}')">${HT("med_course_dose_link")}</button></p>` : ""}
    <div class="field"><label for="tasktitle">${HT(cat === "medicine" ? "routine_ts_med_name" : "routine_ts_what")}</label><input id="tasktitle" value="${esc(t?.title || "")}" placeholder="${esc(HT(cat === "medicine" ? "routine_ts_med_ph" : "routine_ts_what_ph"))}"${course ? ' readonly aria-readonly="true"' : ""}></div>
    <div class="field"><label for="taskdesc">${HT(cat === "medicine" ? "routine_ts_dose" : "routine_ts_notes")} <em>${opt}</em></label><textarea id="taskdesc" rows="2" placeholder="${esc(HT(cat === "medicine" ? "routine_ts_dose_ph" : "routine_ts_notes_ph"))}">${esc(t?.description || "")}</textarea></div>
    <div class="field"><label for="taskdue">${HT(t ? "routine_ts_due" : "routine_ts_first")} <em>${HT("routine_ts_needed")}</em></label><input id="taskdue" type="datetime-local" value="${t?.due_at ? localDateTime(t.due_at) : ""}"></div>
    ${course ? `<input type="hidden" id="task-repeat" value="${esc(repeatVal)}">` : chips("task-repeat", HT("routine_ts_repeat"), repeats, { value: REPEATS.some(r => r[0] === repeatVal) ? repeatVal : "" })}
    ${chips("task-who", HT("routine_ts_assign"), assignOpts, { value: t?.assigned_to || "" })}
    <p class="small muted assign-note">${HT(members.length > 1 ? "routine_ts_assign_note" : "routine_ts_partner_note")}</p>
    ${locked ? "" : t ? `<div class="sheet-actions entry-actions">${course ? "" : `<button class="danger" onclick="deleteTask('${t.id}')">${SVG.trash} ${HT("routine_ts_delete")}</button>`}<button class="primary" onclick="saveTask('${t.id}')">${HT("routine_ts_save")}</button></div>` : `<button class="primary wide" onclick="saveTask()">${HT("routine_ts_add")}</button>`}
    ${t?.source === "age_based" ? `<button class="secondary wide" onclick="hideSuggestion('${t.id}')">${HT("routine_ts_hide")}</button>` : ""}</div>`, HT(t ? "routine_ts_sheet_edit" : "routine_ts_sheet_add"));
};
let taskNewCat = null;
window.setTaskCat = c => { taskNewCat = c; const keep = { title: document.getElementById("tasktitle")?.value || "", desc: document.getElementById("taskdesc")?.value || "", due: document.getElementById("taskdue")?.value || "" };
  openTask(); document.getElementById("tasktitle").value = keep.title; document.getElementById("taskdesc").value = keep.desc; document.getElementById("taskdue").value = keep.due; };
window.saveTask = async id => {
  const title = document.getElementById("tasktitle").value.trim(); if (!title) { toast(HT("routine_ts_need_name")); return; }
  const due = document.getElementById("taskdue").value, repeat = Number(document.getElementById("task-repeat").value) || null;
  const category = document.getElementById("task-cat").value || "task", whoEl = document.getElementById("task-who");
  if (repeat && !due) { toast(HT("routine_ts_need_first")); return; }
  const row = { title, description: document.getElementById("taskdesc").value.trim(), due_at: due ? new Date(due).toISOString() : null };
  if (repeat || id) row.repeat_hours = repeat;
  if (category !== "task" || id) row.category = category;
  if (id && tasksById[id]?.medication_id) { delete row.title; delete row.repeat_hours; }   // a course's dose: the plan's fields stay the course's
  if (whoEl && (whoEl.value || id)) row.assigned_to = whoEl.value || null;
  const { error } = id ? await supabaseClient.from("tasks").update(row).eq("id", id)
    : await supabaseClient.from("tasks").insert({ ...row, family_id: familyId, baby_id: kidFor(bindChild()) });
  if (error) { toast(/repeat_hours|category|assigned_to/.test(error.message) ? HT("routine_ts_need_db") : error.message); return; }
  taskNewCat = null;
  const forWho = whoEl?.value && whoEl.value !== session.user.id ? parentName(whoEl.value) : "";
  closeSheet(); toast(HT((id ? "routine_ts_saved" : category === "medicine" ? "routine_ts_med_added" : "routine_ts_task_added") + (forWho ? "_for" : ""), { name: forWho }));
  routineTab = "tasks"; currentTab = "routine"; renderApp();
};
window.addTask = () => saveTask();
window.skipTask = async id => {
  const t = tasksById[id]; if (!t) return;
  if (isMedicine(t)) return doseTask(id, "Skipped");
  if (await completeRow(t, true)) { closeSheet(); toast(HT("routine_ts_skipped")); renderTasks(); }
};
window.snoozeTask = async (id, v) => {
  let until;
  if (v === "tomorrow") { until = startOfDay(new Date()); until.setDate(until.getDate() + 1); until.setHours(9); }
  else until = new Date(Date.now() + Number(v) * 60000);
  const { error } = await supabaseClient.from("tasks").update({ due_at: until.toISOString(), snoozed_until: until.toISOString() }).eq("id", id);
  if (error) { toast(/snoozed_until/.test(error.message) ? HT("routine_ts_snooze_db") : error.message); return; }
  closeSheet(); toast(HT("routine_ts_snoozed", { time: fmt(until) })); renderTasks();
};

/* ---------- age-based daily tasks ---------- */
const AGE_GROUPS = [
  { key: "0-3m", max: 3 }, { key: "3-6m", max: 6 }, { key: "6-12m", max: 12 }, { key: "1-2y", max: 24 }, { key: "2-3y", max: 36 }, { key: "3-5y", max: 61 }
].map(g => Object.defineProperty(g, "label", { get: () => HT("sh_age_" + g.key.replace("-", "_")), enumerable: true }));
function ageGroup(at = new Date()) {
  const key = window.GJ && baby?.date_of_birth ? GJ.ageGroupKey(GJ.age(baby.date_of_birth, at).months) : "0-3m";
  return AGE_GROUPS.find(g => g.key === key) || AGE_GROUPS[0];
}
// Gentle, non-medical daily suggestions by age group. [key, title, hour due, groups]
// Shown in English (lang="en" in Hindi) until a qualified review approves translations (B-21, localization rule 5)
const enLang = t => isHi() && t && t.source === "age_based" ? ' lang="en"' : "";
// A-22: text a parent typed (seed data in the review copies) stays exactly as typed; when it is English inside the Hindi
// screen it is marked lang="en" so screen readers read it in English
const isTypedEn = v => /[A-Za-z]/.test(String(v || "")) && !/[\u0900-\u097F]/.test(String(v || ""));
const enTyped = (v, html = esc(v)) => isHi() && isTypedEn(v) ? `<span lang="en">${html}</span>` : html;
const AGE_TASKS = [
  ["tummy_time", "Tummy time: a few short sessions", 11, ["0-3m", "3-6m"]],
  ["talk_sing", "Talk and sing to baby", 17, ["0-3m", "3-6m", "6-12m"]],
  ["skin_to_skin", "Cuddle or skin-to-skin time", 20, ["0-3m"]],
  ["massage", "Gentle baby massage", 19, ["0-3m", "3-6m"]],
  ["floor_play", "Floor play: reach, roll and grab", 11, ["3-6m", "6-12m"]],
  ["read_book", "Read a picture book together", 19, ["3-6m", "6-12m", "1-2y", "2-3y", "3-5y"]],
  ["outdoor", "Time outdoors / fresh air", 16, ["0-3m", "3-6m", "6-12m", "1-2y", "2-3y", "3-5y"]],
  ["gums", "Wipe gums / brush first teeth", 20, ["6-12m"]],
  ["brush_teeth", "Brush teeth (morning and night)", 20, ["1-2y", "2-3y", "3-5y"]],
  ["name_things", "Name things around you while playing", 12, ["6-12m", "1-2y"]],
  ["music_move", "Music and movement", 12, ["6-12m", "1-2y", "2-3y"]],
  ["pretend_play", "Pretend play (cooking, dolls, cars)", 15, ["1-2y", "2-3y"]],
  ["potty", "Potty practice", 10, ["2-3y"]],
  ["self_care", "Let them try a self-care step (washing hands, dressing)", 9, ["2-3y", "3-5y"]],
  ["drawing", "Drawing, colouring or play-dough", 15, ["2-3y", "3-5y"]],
  ["learning_game", "Counting, colours or letters game", 17, ["3-5y"]]
];
let ensuredFor = "";
async function ensureAgeTasks() {
  if (baby && expectingKid(baby)) return false;   // chapter 0: no age-based tasks before the birth
  if (!baby || baby.auto_daily_tasks === false || baby.auto_daily_tasks === undefined) return; // undefined = migration not applied yet
  const day = localDate(new Date()), stamp = `${baby.id}:${day}`;
  if (!ensuredFor) try { ensuredFor = localStorage.getItem("bc.tasks.ensured") || ""; } catch {}
  if (ensuredFor === stamp) return false;
  const g = ageGroup(), hidden = new Set(baby.hidden_suggestions || []);
  const gc = gjCtx([]);
  const rows = AGE_TASKS.filter(([k, , , groups]) => groups.includes(g.key) && !hidden.has(k) && (!gc || GJ.suggestionFits(k, gc))).map(([k, title, hour]) => {
    const due = startOfDay(new Date()); due.setHours(hour);
    return { family_id: familyId, baby_id: baby.id, title, due_at: due.toISOString(), source: "age_based", template_key: `${k}:${day}` };
  });
  if (!rows.length) { ensuredFor = stamp; return false; }
  // Unique (baby, template_key) in the database means both parents' phones can run this safely.
  const { error } = await supabaseClient.from("tasks").upsert(rows, { onConflict: "baby_id,template_key", ignoreDuplicates: true });
  if (!error) { ensuredFor = stamp; try { localStorage.setItem("bc.tasks.ensured", stamp); } catch {} }
  return !error;
}
window.setAutoTasks = async on => {
  const { data, error } = await supabaseClient.from("babies").update({ auto_daily_tasks: on }).eq("id", baby.id).select().single();
  if (error) { toast(error.message); return; }
  baby = data; ensuredFor = ""; try { localStorage.removeItem("bc.tasks.ensured"); } catch {} savePhoneCopy(); toast(on ? "Daily tasks on ✨" : "Daily tasks off."); renderTasks();
};
window.hideSuggestion = async id => {
  const t = tasksById[id], key = String(t?.template_key || "").split(":")[0]; if (!key) return;
  const { data, error } = await supabaseClient.from("babies").update({ hidden_suggestions: [...new Set([...(baby.hidden_suggestions || []), key])] }).eq("id", baby.id).select().single();
  if (error) { toast(error.message); return; }
  baby = data; await supabaseClient.from("tasks").delete().eq("id", id);
  closeSheet(); toast("We won't suggest that again."); renderTasks();
};
// Next due time after `from`, stepping by the repeat interval (skips missed slots).
function nextDue(t) {
  const step = t.repeat_hours * 3600000; let next = new Date(t.due_at || Date.now()).getTime() + step;
  while (next <= Date.now()) next += step;
  return new Date(next).toISOString();
}
async function completeRow(t, skipped = false) {
  const now = new Date().toISOString();
  // Claim the task atomically: only an unfinished task is completed. If another caregiver already ticked it, nothing
  // changes and no second follow-up is scheduled (two parents tapping "Given" must not mean two doses or two next doses).
  const { data: claimed, error } = await supabaseClient.from("tasks").update(skipped ? { completed_at: now, skipped_at: now } : { completed_at: now }).eq("id", t.id).is("completed_at", null).select("id");
  if (error) { toast(error.message); return false; }
  if (Array.isArray(claimed) && claimed.length === 0) return "already";
  if (t.repeat_hours && !(t.repeat_until && new Date(nextDue(t)) > new Date(t.repeat_until))) {
    const { error: e2 } = await supabaseClient.from("tasks").insert({ family_id: familyId, baby_id: t.baby_id || baby.id, title: t.title, description: t.description, due_at: nextDue(t), repeat_hours: t.repeat_hours, category: t.category || "task", ...(t.repeat_until ? { repeat_until: t.repeat_until } : {}), ...(t.medication_id ? { medication_id: t.medication_id } : {}), ...(t.assigned_to ? { assigned_to: t.assigned_to } : {}) });
    if (e2) { toast("Done, but the next one couldn't be scheduled: " + e2.message); return false; }
  }
  return true;
}
window.toggleTask = async (id, done) => {
  if (viewOnly()) return;   // audit A-09: viewers see tasks, never tick or untick them
  const t = tasksById[id] || (await supabaseClient.from("tasks").select("*").eq("id", id).single()).data;
  if (t) tasksById[id] = t;
  if (!t) return;
  if (done && isMedicine(t)) return window.doseTask(id, "Given");
  if (!done && isMedicine(t)) {
    // a dose with a record is reopened only by removing that record (correct_medicine_dose: it asks why, keeps the audit
    // copy, says it doesn't undo a dose given, and removes the follow-up); matrix row 12
    const { data: recs } = await supabaseClient.from("activities").select("id,baby_id,kind,title,details,data,occurred_at,created_by").eq("baby_id", t.baby_id).eq("kind", "medicine").order("occurred_at", { ascending: false }).limit(200);
    const rec = (recs || []).find(a => a.data?.dose_task_id === t.id);
    if (rec) { actsById[rec.id] = actsById[rec.id] || rec; await correctDoseRecord(rec.id); renderTasks(); return; }
    if (medPlanLocked()) return;   // no record (an older app ticked it): only owners and parents reopen it
  }
  if (done) { const c = await completeRow(t); if (c === "already") { toast("Already done ✓"); renderTasks(); return; } if (c) { closeSheet(); toast(t.repeat_hours && !(t.repeat_until && new Date(nextDue(t)) > new Date(t.repeat_until)) ? `Done · next ${fmt(nextDue(t))}` : "Done ✓"); renderTasks(); } return; }
  const { error } = await supabaseClient.from("tasks").update(t.skipped_at ? { completed_at: null, skipped_at: null } : { completed_at: null }).eq("id", id);
  if (error) { toast(error.message); return; }
  if (t.repeat_hours) { // remove the follow-up that completing it created
    const { data: nextRows } = await supabaseClient.from("tasks").select("id,due_at").eq("baby_id", baby.id).eq("title", t.title).is("completed_at", null).gt("due_at", t.due_at || "").order("due_at").limit(1);
    if (nextRows?.[0]) await supabaseClient.from("tasks").delete().eq("id", nextRows[0].id);
  }
  renderTasks();
};
window.completeTask = id => window.toggleTask(id, true);
/* ---------- Medicine doses (safety) ----------
   Medicine Safety Integrity, phase 2 (docs/kangaboo/safety/MEDICINE-SAFETY-CONTRACT.md): EVERY way a medicine is recorded
   (a scheduled dose from Health, Routine or Helper Mode, Give now, SOS, ＋ › Medicine Given / As needed / Skipped, a
   back-dated entry, Speak a log, "Extra dose", Needs attention and the offline queue) is ONE server call,
   record_medicine_entry. The server runs the one check (the 24-hour history of this medicine for this child, the
   parent-set plan, the scheduled time) inside its transaction, under a per-child lock. When it answers needs_confirm,
   nothing was written: the phone asks ONE question (the recent doses with time, who, as needed or plan, and the reason)
   and sends the SAME call again (same client id) with p_confirm. The record, marking the dose done and scheduling the
   next one succeed together or not at all. The request waits in this phone's outbox under an id made here, so a retry
   can never record twice, and a dose given offline is kept until it reaches the server, where it is a factual report:
   if it clashes with another record it is saved and marked for the family to reconcile (conflict_recorded → "Needs
   attention": same dose or two separate doses). Nothing is ever discarded and the app never suggests another dose.
   Outbox rows: { op: "dose" (task_id) | "give" (medication_id) | "entry" (title), id, baby_id, title, status,
   occurred_at, note?, confirm?, extra?, until?, uncertain?, offline? } ("dose" and "give" keep the names that phones
   already have queued). A server without record_medicine_entry (before the migration) gets the older functions, as
   before ("Coordinated release unit" in the contract). */
const medEntryFn = true;   // the one call is tried first on every send; an older server's "function not found" falls back
const doseWaiting = taskId => outboxRead().some(r => r.op === "dose" && r.task_id === taskId);
const giveWaiting = medId => outboxRead().some(r => r.op === "give" && r.medication_id === medId);
// A dose recorded on this phone without a connection is not the family's record yet, and not proof of anything: another
// caregiver may already have recorded this dose. Every place that shows the dose says so until the server has it
// (Today, Routine, Health, Helper, the day's timeline). Wording in i18n/health.js (med_sync_uncertain).
const medSyncNote = waiting => waiting ? `<small class="med-sync" role="note">⏳ ${HT("med_sync_uncertain")}</small>` : "";
const MED_OPS = ["dose", "give", "entry"];
const unsyncedMedEntry = a => a?.kind === "medicine" && outboxRead().some(r => (!r.op || MED_OPS.includes(r.op)) && r.id === a.id);
const whoDid = uid => !uid ? "" : uid === session.user.id ? "you" : parentName(uid);
const missingFn = e => e && (e.code === "PGRST202" || e.code === "42883" || /could not find the function|function .* does not exist/i.test(e.message || ""));
const doseHint = e => (/kangaboo:(dose_too_soon|dose_early)/.exec(e?.hint || "") || [])[1] || "";
const medHint = e => (/kangaboo:([a-z_]+)/.exec(e?.hint || "") || [])[1] || "";
const doseDetail = e => { try { return JSON.parse(e?.details || "{}") || {}; } catch { return {}; } };
const doseWho = uid => uid === session.user.id ? HT("you_word") : parentName(uid);
const medNormName = s => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
// a plain medicine row (no op) queued by an older build carries its status in the text: read it the server's way
// (case/space-insensitive); a row with no recognisable status counts as given (MSA-05/06: never assumed not given)
const medRowStatus = row => row.op === "dose" ? row.status : row.op ? row.status || "Given"
  : ({ skipped: "Skipped", "as needed": "As needed" })[String(row.data?.status || (/^\s*medicine status:\s*(given|skipped|as\s+needed)/i.exec(row.details || "") || [])[1] || "").replace(/\s+/g, " ").trim().toLowerCase()] || "Given";
// a medicine dose still waiting on this phone: the dose calls, and plain medicine rows an older build queued (MSA-05)
const medQueued = r => MED_OPS.includes(r.op) || (!r.op && r.kind === "medicine");
const medKeyOf = r => ({ med: r.medication_id || tasksById[r.task_id]?.medication_id || r.data?.medication_id || null, name: medNormName(r.title) });
const sameMedicine = (a, b) => (!!a.med && a.med === b.med) || (!!a.name && a.name === b.name);
const medKidName = row => (familyKids.find(k => k.id === row.baby_id) || (baby?.id === row.baby_id ? baby : null))?.name || "";
// The English note kept with a scheduled dose's record (all readers see it): never the recorder's language (MED-11)
const fmtEn = d => { const x = new Date(d); return `${x.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][x.getMonth()]}, ${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`; };
// Uncertain sync (owner safeguard on D-035): this phone holds another dose of this medicine that the family's records
// don't have yet (unsent, or under "Needs attention"). The server then asks even when the plan explains the timing.
function medUncertain(row) {
  const k = medKeyOf(row), mine = r => r && r.id !== row.id && r.baby_id === row.baby_id && medRowStatus(r) !== "Skipped" && sameMedicine(medKeyOf(r), k);
  return outboxRead().some(r => medQueued(r) && mine(r))
    || attnRead().some(it => (["dose_check", "dose_refused", "conflict"].includes(it.why) || (it.why === "refused" && !it.row.op && it.row.kind === "medicine")) && mine(it.row));
}
// The arguments of the one call, from a queued row
const medEntryArgs = (row, offline) => ({ p_client_id: row.id, p_baby_id: row.baby_id, p_status: medRowStatus(row), p_occurred_at: row.occurred_at,
  p_medication_id: row.op === "give" ? row.medication_id : null, p_task_id: row.op === "dose" ? row.task_id : null, p_title: row.op === "entry" ? row.title : null,
  p_note: row.note || null, p_confirm: !!row.confirm || (row.op === "give" && !!row.extra), p_offline: !!offline, p_extra: !!row.extra, p_until: row.until || null, p_uncertain: !!row.uncertain });
// One line per record in the 24-hour list: time, who, as needed / scheduled, and whether the plan's time matches
const medHistLine = x => `• ${clockAtL(x.at)} · ${x.by ? (x.unsent ? HT("med_c_this_phone") : doseWho(x.by)) : "?"} · ${HT(x.prn ? "med_c_prn" : x.scheduled ? "med_c_sched" : "med_c_given")}${x.expected_by_plan ? " · " + HT("med_c_matches") : ""}${x.reconcile === "needed" ? " · " + HT("med_c_to_check") : ""}`;
// The ONE question for an attempt the server (or, offline, this phone) can't record without the person: every record
// listed, the plan's reason, and "Record anyway" / "Don't record" (Don't record is the default). Never clinical advice.
function medConfirmText(row, chk, { local = false } = {}) {
  const name = medKidName(row), title = row.title || chk?.medicine?.name || "", rs = chk?.reasons || [], recent = chk?.recent || [];
  const parts = [HT("med_c_head", { title })];
  if (recent.length) parts.push(HT(name && manyKids() ? "med_c_list_kid" : "med_c_list", { title, name }) + "\n" + recent.map(medHistLine).join("\n"));
  const why = [];
  if (rs.includes("before_plan_time") && chk.plan) why.push(HT("med_c_before_plan", { name: name || HT("med_c_this_child"), h: chk.plan.repeat_hours, time: chk.plan.plan_time_at ? clockAtL(chk.plan.plan_time_at) : "?" }));
  if (rs.includes("before_scheduled_time") && chk.scheduled?.due_at) why.push(HT(row.op === "dose" && tasksById[row.task_id]?.medication_id ? "med_safety_q_early_extra" : "med_safety_q_early_slot", { title, time: clockAtL(chk.scheduled.due_at) }));
  if (rs.includes("duplicate_dose")) why.push(HT("med_c_dup"));
  if (rs.includes("unresolved_conflict")) why.push(HT("med_c_conflict"));
  if (rs.includes("uncertain_sync") && !local) why.push(HT("med_c_uncertain"));
  if (local) why.push(HT(isOffline() ? "med_c_offline" : "med_c_older_server"));
  if (why.length) parts.push(why.join("\n"));
  parts.push(HT("med_c_q"));
  return parts.join("\n\n");
}
const medAsk = (row, chk, o) => askConfirm(medConfirmText(row, chk, o), { ok: HT("med_safety_record_anyway"), cancel: HT("med_c_dont"), safe: true, danger: false });
// What this phone itself knows (offline, or an older server): records of this medicine for this child in the 24 hours
// around the time, and doses of it still waiting on this phone. Shown as facts; offline it says plainly that other
// caregivers' latest records can't be checked, and never that a dose missing here means none was given.
async function medLocalHistory(row, fetchOnline = false) {
  const at = new Date(row.occurred_at).getTime(), k = medKeyOf(row), out = new Map();
  const near = a => Math.abs(new Date(a.occurred_at).getTime() - at) < 86400000;
  const admin = a => String(a.data?.prn) === "true" || medRowStatus({ ...a, op: undefined }) !== "Skipped";   // the server's reading (MSA-06)
  let known = [...Object.values(actsById), ...(homeCache?.res?.[0]?.data || []), ...(homeCache?.res?.[1]?.data || []), ...(readMedCopy(row.baby_id)?.recent || [])];
  if (fetchOnline && !isOffline()) try {
    const { data } = await supabaseClient.from("activities").select("id,title,details,data,occurred_at,created_by,baby_id,kind").eq("baby_id", row.baby_id).eq("kind", "medicine").gte("occurred_at", new Date(at - 86400000).toISOString()).order("occurred_at", { ascending: false }).limit(100);
    known = [...known, ...(data || [])];
  } catch { }
  for (const a of known) if (a && a.kind === "medicine" && a.baby_id === row.baby_id && a.id !== row.id && admin(a) && near(a) && sameMedicine(medKeyOf(a), k))
    out.set(a.id, { at: a.occurred_at, by: a.created_by, prn: String(a.data?.prn) === "true" || /As needed/.test(a.details || ""), scheduled: !!a.data?.dose_task_id });
  for (const r of outboxRead()) if (medQueued(r) && r.id !== row.id && r.baby_id === row.baby_id && medRowStatus(r) !== "Skipped" && near(r) && sameMedicine(medKeyOf(r), k))
    out.set(r.id, { at: r.occurred_at, by: session.user.id, unsent: true, prn: medRowStatus(r) === "As needed", scheduled: r.op === "dose" });
  return [...out.values()].sort((x, y) => new Date(y.at) - new Date(x.at));
}
// "Record anyway": the same request (same id: nothing was recorded), marked as confirmed by the person
const doseConfirmed = row => ({ ...row, confirm: true });
// Older server (before the migration): the functions the app used before, so this build works with it too
async function legacyDoseCall(row, interactive) {
  if (row.op === "dose") return supabaseClient.rpc("record_medicine_dose", { p_task_id: row.task_id, p_status: row.status, p_client_id: row.id, p_occurred_at: row.occurred_at, p_note: row.note || "", ...(row.confirm ? { p_confirm: true } : {}) });
  if (row.op === "give") return supabaseClient.rpc("record_unscheduled_dose", { p_medication_id: row.medication_id, p_client_id: row.id, p_occurred_at: row.occurred_at, p_confirm_extra: !!row.extra || !!row.confirm, p_until: row.until || null });
  // a medicine by name: the older server only guards a plain insert, so a person at the screen is shown what this phone
  // knows first (the 24-hour list, no invented interval), once
  if (interactive && !row.confirm && medRowStatus(row) !== "Skipped") {
    const recent = await medLocalHistory(row, true);
    if (recent.length && !await medAsk(row, { recent, reasons: [] }, { local: true })) return { data: { result: "cancelled" }, error: null };
  }
  const res = await actInsert({ id: row.id, family_id: familyId, baby_id: row.baby_id, kind: "medicine", title: row.title,
    details: ["Medicine status: " + medRowStatus(row), row.note || ""].filter(Boolean).join(" · "), occurred_at: row.occurred_at });
  if (res.error) return sameIdDuplicate(res.error, row.id) ? { data: { result: "already_recorded" }, error: null } : res;
  return { data: { result: "recorded", activity_id: row.id, status: medRowStatus(row) }, error: null };
}
// Doses under "Needs attention" (audit C-01/C-03) say plainly that the dose is NOT in the family's records; a dose that
// IS recorded but clashes with another record (an offline report) asks the family which it was (never discarded).
function doseCheckQuestion(row, chk) {
  if (chk.server) return medConfirmText(row, chk.server);
  if (chk.kind === "early") return [HT("med_safety_q_early_slot", { title: row.title, time: clockAtL(chk.due) }), HT("med_safety_q_now")].join("\n\n");
  return [chk.by ? HT("med_safety_q_already_by", { title: row.title, time: clockAtL(chk.at), who: doseWho(chk.by) }) : HT("med_safety_q_already", { title: row.title, time: clockAtL(chk.at) }), HT("med_safety_q_anyway")].join("\n\n");
}
// The person can't be asked any more (the child left this person's care, or the screen moved to another child): nothing is sent
function medChildOk(row) { return childStillOk({ childId: row.baby_id, familyId, name: medKidName(row) }, { current: false }); }
// Returns true when the request has left the outbox (done, already done, answered or held); false to keep it waiting.
// row.__outcome tells the caller what happened: recorded | already | cancelled | conflict | held | refused | waiting.
async function sendDose(row, interactive, authed = false) {
  if (row.op === "amend") return sendAmend(row, interactive, authed);
  const offline = !!row.offline;   // queued without a connection (or the send failed for want of one): an offline report
  let res = null;
  if (medEntryFn) {
    res = await supabaseClient.rpc("record_medicine_entry", medEntryArgs(row, offline));
    if (res.error && missingFn(res.error) && /record_medicine_entry/.test(res.error.message || "record_medicine_entry")) res = null;
  }
  if (!res) res = await legacyDoseCall(row, interactive);
  const drop = () => outboxWrite(outboxRead().filter(r => r.id !== row.id));
  const out = v => { row.__outcome = v; return true; };
  // not recorded yet because of an earlier record or an early time (an older server's answers): asked now, or kept under "Needs attention"
  const held = async chk => {
    drop();
    if (interactive) {
      const msg = chk.kind === "recent" && row.op === "give" ? (chk.by ? HT("med_safety_q_recent_by", { title: row.title, time: fmtTime(chk.at), who: doseWho(chk.by) }) : HT("med_safety_q_recent", { title: row.title, time: fmtTime(chk.at) })) : doseCheckQuestion(row, chk);
      if (await askConfirm(msg, { ok: HT(row.op === "give" ? "med_safety_record_another" : "med_safety_record_anyway"), cancel: HT("med_safety_keep_one"), safe: true })) {
        if (!medChildOk(row)) return out("cancelled");
        await queueDose(doseConfirmed(row)); return out(row.__outcome || "recorded");
      }
      if (currentTab !== "log") renderApp(); return out("cancelled");
    }
    holdForAttention(row, "dose_check", { check: chk });
    toast(HT("med_attn_toast_check", { title: row.title }), 10000); renderApp(); return out("held");
  };
  const refuse = (why, toastText) => { drop(); holdForAttention(row, "dose_refused", { error: why }); toast(toastText || HT("med_attn_toast_refused", { title: row.title, error: why }), 10000); renderApp(); return out("refused"); };
  if (res.error) {
    if (isNetworkError(res.error)) {
      // the person was told it is saved on this phone; from now on it is an offline report (a fact, never dropped)
      outboxWrite(outboxRead().map(r => r.id === row.id ? { ...r, offline: true } : r));
      if (interactive) toast(HT("med_safety_saved_phone", { title: row.title }), 7000);
      row.__outcome = "waiting"; return false;
    }
    // an older server without any dose function: kept waiting, never re-sent unconfirmed
    if (missingFn(res.error)) { if (interactive) toast(HT("med_safety_saved_phone_update", { title: row.title })); row.__outcome = "waiting"; return false; }
    const h = medHint(res.error);
    // only the server's own answer that the dose or course is gone (audit P2: not any message containing "not found")
    if (h === "dose_missing" || h === "medicine_missing") { drop(); toast(HT("med_safety_dose_removed", { title: row.title }), 9000); renderApp(); return out("refused"); }
    const legacy = doseHint(res.error);
    if (legacy) { const d = doseDetail(res.error); return held(legacy === "dose_early" ? { kind: "early", due: d.due_at } : { kind: "recent", at: d.recorded_at, by: d.recorded_by }); }
    // a duplicate of this very request (its own id) means it is already recorded
    if (sameIdDuplicate(res.error, row.id)) { drop(); homeCache = null; renderApp(); return out("already"); }
    // no (more) permission to record for this child, also when it was taken away while waiting: plain words, kept
    if (h === "not_allowed" || String(res.error.code || "") === "42501") { const why = HT("med_attn_no_access", { name: medKidName(row) || HT("med_c_this_child") }); refuse(why); refreshWorkspace(); return true; }
    if (h === "medicine_mismatch") return refuse(HT("med_attn_choose_again"));
    if (h === "child_mismatch") return refuse(HT("med_attn_other_child"));
    if (h === "time_in_future") return refuse(HT("log_future"));
    let how = saveOutcome(res);
    if (how === "auth") { const a = authed ? "refused" : await refreshAuth(); if (a === "ok") return sendDose(row, interactive, true); how = a === "offline" ? "retry" : "refused"; }
    // a definite refusal, or the server's own business rule (P0001): never retried by itself
    if (how === "refused" || String(res.error.code || "") === "P0001") return refuse(refusalText(res.error));
    if (interactive) toast(HT("med_safety_not_yet", { title: row.title, error: HT("common_err_temporary") }));
    row.__outcome = "waiting"; return false;
  }
  const r = res.data || {};
  if (r.result === "cancelled") { drop(); if (currentTab !== "log") renderApp(); return out("cancelled"); }
  if (r.result === "recent") return held({ kind: "recent", at: r.recorded_at, by: r.recorded_by });
  if (r.result === "needs_confirm") {
    drop();
    if (!interactive) { holdForAttention(row, "dose_check", { check: { server: r.check } }); toast(HT("med_attn_toast_check", { title: row.title }), 10000); renderApp(); return out("held"); }
    // ONE question for this attempt; "Record anyway" sends the same id again with p_confirm (the server records it once)
    if (!await medAsk(row, r.check)) { if (currentTab !== "log") renderApp(); return out("cancelled"); }
    if (!medChildOk(row)) return out("cancelled");   // child-context contract: checked again after the question
    // a course dose recorded more than an hour before its time: an extra record, so the
    // scheduled dose stays and the next time keeps following the plan (row 13 of the contract's matrix)
    const t0 = row.op === "dose" && tasksById[row.task_id], rs = r.check?.reasons || [];
    const asExtra = !!t0?.medication_id && rs.includes("before_scheduled_time");
    await queueDose(asExtra ? { op: "give", id: row.id, medication_id: t0.medication_id, title: row.title, baby_id: row.baby_id, status: "Given", occurred_at: row.occurred_at, extra: true, confirm: true, until: t0.repeat_until || null } : doseConfirmed(row));
    return out(row.__outcome || "recorded");
  }
  drop();
  if (r.result === "already_recorded") { homeCache = null; renderApp(); return out("already"); }
  if (r.result === "already_done") {
    const sk = String(r.status || "Given") === "Skipped" ? "skipped" : "given";
    toast(r.recorded_by && r.recorded_at ? HT(`med_safety_already_${sk}_full`, { title: row.title, who: doseWho(r.recorded_by), time: fmtTime(r.recorded_at) }) : HT(`med_safety_already_${sk}`, { title: row.title }), 7000);
    homeCache = null; renderApp(); return out("already");
  }
  if (r.result === "conflict_recorded") {
    // saved as a fact, marked for the family: which was it? (never discarded, never "give another dose")
    // MSA-03: a "Given" on a dose another caregiver marked Skipped is kept too; the family says whether it was given
    const skipped = r.skipped_at ? { by: r.skipped_by || null, at: r.skipped_at } : null;
    holdForAttention({ ...row, id: r.activity_id || row.id }, "conflict", { check: { server: r.check, conflict_with: r.conflict_with || [], ...(skipped ? { skipped } : {}) } });
    toast(skipped ? HT("med_attn_toast_skip_conflict", { title: row.title, who: skipped.by ? doseWho(skipped.by) : "?", time: fmtTime(skipped.at) }) : HT("med_attn_toast_conflict", { title: row.title }), 10000);
    homeCache = null; renderApp(); return out("conflict");
  }
  // recorded: the history the plan explains is shown, without a question (owner rule 1); never "safe" or "due"
  const hist = (r.check?.recent || []).filter(x => x.activity_id !== row.id).slice(0, 2), histText = hist.length && !row.confirm
    ? HT(hist.every(x => x.expected_by_plan) ? "med_hist_matches" : "med_hist_earlier", { list: hist.map(x => `${fmtTime(x.at)}${x.by ? " " + doseWho(x.by) : ""}`).join(", ") }) : "";
  const say = (k, v) => histText ? toast(histText + "\n" + HT(k, v), 7000) : toastK(k, v);   // history first: a plain "given" line alone stays quiet
  const status = medRowStatus(row), extra = row.extra && row.op === "give";
  if (status === "Skipped") say("med_safety_skipped", { title: row.title });
  else if (r.next_due_at) say(extra ? "med_safety_given_extra_next" : "med_safety_given_next", { title: row.title, when: fmtL(r.next_due_at) });
  else if (row.op === "dose" && row.repeat) say("med_safety_given_done", { title: row.title });
  else say(extra ? "med_safety_given_extra" : "med_safety_given", { title: row.title });
  homeCache = null; renderApp();
  return out("recorded");
}
// Puts a dose in the outbox and, with a connection, sends it while the person is still there to answer one question.
// Offline (or an older server, by name): this phone's own facts are shown first, once, and the message says other
// caregivers' latest records can't be checked. Returns row.__outcome.
async function queueDose(row) {
  if (row.op === "amend") { outboxWrite([...outboxRead().filter(r => !(r.op === "amend" && r.id === row.id)), row]); if (!isOffline()) await sendDose(row, true); else row.__outcome = "waiting"; return row.__outcome; }
  if (medRowStatus(row) !== "Skipped" && !row.confirm && !row.uncertain && medUncertain(row)) row.uncertain = true;
  if (isOffline() && !row.confirm && medRowStatus(row) !== "Skipped") {
    const recent = await medLocalHistory(row);
    if (recent.length) {
      if (!await medAsk(row, { recent, reasons: [] }, { local: true })) { row.__outcome = "cancelled"; if (currentTab !== "log") renderApp(); return row.__outcome; }
      if (!medChildOk(row)) { row.__outcome = "cancelled"; return row.__outcome; }
    }
  }
  if (isOffline()) row.offline = true;
  const { __outcome, ...keep } = row;
  outboxWrite([...outboxRead().filter(r => r.id !== row.id), keep]);
  if (isOffline()) {
    toast(HT(medRowStatus(row) === "Skipped" ? "med_safety_saved_phone_skip" : "med_safety_saved_phone", { title: row.title }), 8000);
    row.__outcome = "waiting"; renderApp(); return row.__outcome;
  }
  await sendDose(row, true);
  return row.__outcome;
}
// Changing a record's status or time (Skipped → Given, a corrected time) is an administration: amend_medicine_entry runs
// the same check; one question; the old version is kept by the server with the reason.
async function sendAmend(row, interactive, authed = false) {
  const drop = () => outboxWrite(outboxRead().filter(r => !(r.op === "amend" && r.id === row.id)));
  const res = await supabaseClient.rpc("amend_medicine_entry", { p_activity_id: row.id, p_status: row.status, p_occurred_at: row.occurred_at || null, p_confirm: !!row.confirm, p_reason: row.reason || null });
  if (res.error) {
    if (isNetworkError(res.error)) { row.__outcome = "waiting"; return false; }
    if (missingFn(res.error)) { drop(); toast(HT("med_amend_needs_update"), 9000); row.__outcome = "refused"; return true; }
    let how = saveOutcome(res);
    if (how === "auth") { const a = authed ? "refused" : await refreshAuth(); if (a === "ok") return sendAmend(row, interactive, true); how = a === "offline" ? "retry" : "refused"; }
    if (how !== "refused" && String(res.error.code || "") !== "P0001" && !medHint(res.error)) { row.__outcome = "waiting"; return false; }
    drop(); const why = medHint(res.error) === "not_allowed" || String(res.error.code) === "42501" ? HT("med_attn_no_access", { name: medKidName(row) || HT("med_c_this_child") }) : refusalText(res.error);
    holdForAttention(row, "refused", { error: why }); toast(HT("common_change_kept", { title: recTitle(row.title || ""), error: why }), 9000); renderApp(); row.__outcome = "refused"; return true;
  }
  const r = res.data || {};
  if (r.result === "needs_confirm") {
    drop();
    if (!interactive) { holdForAttention(row, "dose_check", { check: { server: r.check } }); toast(HT("med_attn_toast_check", { title: row.title }), 10000); renderApp(); row.__outcome = "held"; return true; }
    if (!await medAsk(row, r.check) || !medChildOk(row)) { row.__outcome = "cancelled"; return true; }
    return sendAmend({ ...row, confirm: true }, true).then(v => { row.__outcome = "recorded"; return v; });
  }
  drop(); homeCache = null; row.__outcome = "recorded"; return true;
}
// A scheduled dose (Health, Routine row or sheet, Helper Mode, a Routine tick): the same one call. Early or repeated
// doses are the server's question now (no app-only window); "Extra dose" is not a separate path any more.
window.doseTask = async (id, status) => {
  const t = tasksById[id]; if (!t || viewOnly()) return;
  if (doseWaiting(id)) { toast(HT("med_safety_waiting", { title: t.title })); return; }
  const ctx = bindChild(familyKids.find(k => k.id === t.baby_id) || null);   // the dose's own child, never the one on screen
  closeSheet();
  const note = [t.due_at ? `Scheduled: ${fmtEn(t.due_at)}` : "", t.description || ""].filter(Boolean).join(" · ");
  const cid = newId();
  if (!childStillOk({ ...ctx, childId: t.baby_id }, { current: false })) return;
  const outcome = await queueDose({ op: "dose", id: cid, task_id: id, status, title: t.title, baby_id: t.baby_id, note, occurred_at: new Date().toISOString(), repeat: !!t.repeat_hours });
  return outcome === "recorded" ? cid : outcome === "waiting" ? cid : null;   // the record's id (Helper Mode offers Undo only for its own record)
};
// Supabase returns no error when RLS blocks a delete, so check that a row was actually removed.
async function deleteTaskRow(id) {
  const { data, error } = await supabaseClient.from("tasks").delete().eq("id", id).select("id");
  if (error) { toast(/course_task_locked/.test(error.hint || "") ? HT("med_course_dose_locked") : error.message); return false; }
  if (!data?.length) { toast("Couldn't delete yet: the latest database update hasn't been applied."); return false; }
  return true;
}
window.deleteTask = async id => { if (tasksById[id]?.medication_id) { toast(HT("med_course_dose_locked"), 7000); return; } if (!await askConfirm(HT("routine_ts_delete_q"), { ok: HT("routine_ts_delete_ok"), cancel: HT("routine_ts_cancel") })) return; if (await deleteTaskRow(id)) { closeSheet(); toast(HT("routine_ts_deleted")); renderTasks(); } };
// "Change it in Health": a course's doses are part of its plan (MED-06), so the Routine sheet links to Health › Edit
window.openCourseFromTask = id => { const t = tasksById[id]; closeSheet(); careTab = "meds"; go("health"); if (t?.medication_id) setTimeout(() => { if (medsById[t.medication_id] && canManage()) openCourse(t.medication_id); }, 400); };

/* ---------- Care: vaccines, health history, doctor visits ---------- */
let careTab = "health";
window.setCareTab = t => { careTab = t; renderDoctor(); };
const vaccineAge = t => String(t.description || "").replace(/\[VACCINE(_REVIEW)?\]\s*/, "").split(" · ")[0];
// One date style everywhere: "26 Nov", plus the year only when it isn't this year ("3 Dec 2025"). Never "Nov 26, 26".
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dshort = (d, withYear = false) => { const x = new Date(d); return `${x.getDate()} ${isHi() ? monShort(x) : MONTHS[x.getMonth()]}${withYear || x.getFullYear() !== new Date().getFullYear() ? " " + x.getFullYear() : ""}`; };
function daysUntil(d) { return Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000); }
function dueWords(d) {
  const n = daysUntil(d);
  if (n === 0) return "due today"; if (n === 1) return "due tomorrow"; if (n === -1) return "overdue by 1 day";
  if (n < 0) return n > -60 ? `overdue by ${-n} days` : `overdue by ${Math.round(-n / 30)} months`;
  return n < 60 ? `in ${n} days` : n < 730 ? `in ${Math.round(n / 30.4)} months` : `in ${Math.round(n / 365)} years`;
}
let vaxById = {}, visitsById = {}, illById = {};

// Health dates in the reader's language: dueWords/dshort are shared (English); in Hindi the Health screens use these.
const hDue = d => { if (window.I18N?.lang !== "hi") return dueWords(d); const n = daysUntil(d);
  if (n === 0) return HT("health_due_today"); if (n === 1) return HT("health_due_tomorrow"); if (n === -1) return HT("health_overdue_1d");
  if (n < 0) return n > -60 ? HT("health_overdue_days", { n: -n }) : HT("health_overdue_months", { n: Math.round(-n / 30) });
  return n < 60 ? HT("health_in_days", { n }) : n < 730 ? HT("health_in_months", { n: Math.round(n / 30.4) }) : HT("health_in_years", { n: Math.round(n / 365) }); };
// A Boo's Little Things object for an empty state (an entry point, never a clinical warning).
const healthEmpty = (obj, title, body = "", actions = "") => `<div class="kb-hempty">${kbObj(obj, "kb-hempty-obj", 72)}<strong>${title}</strong>${body ? `<p>${body}</p>` : ""}${actions}</div>`;
async function renderDoctor() {
  const head = pageHead(HT("health_title"), kidSub()) + segmentsHTML([["health", "🩺 " + HT("health_tab_overview")], ["vaccines", "💉 " + HT("health_tab_vaccines")], ["meds", "💊 " + HT("health_tab_meds")], ["visits", "📅 " + HT("health_tab_visits")]], careTab, "setCareTab");
  I18N.pageLang?.(true);
  if (careTab === "health") { const vt = viewToken(); const [up, top] = await Promise.all([healthUpcomingHTML(), overviewTopHTML()]); if (viewStale(vt)) return; return renderHealth(head + up + top + `<div class="section-head kb-hsec"><h2>🤒 ${HT("health_illness_history")}</h2></div>`); }
  if (careTab === "meds") return renderMeds(head);
  // medical records follow the member's health access (the server returns nothing otherwise): say why it's empty
  if (!canSeeHealth()) { app.innerHTML = shell(head + `<div class="card notice-card kb-gate"><span class="kb-gate-ico" aria-hidden="true">🔒</span><div><h3>${HT("health_gate_title")}</h3><p class="small muted">${HT(careTab === "visits" ? (myRole() === "caregiver" ? "health_gate_visits_cg" : "health_gate_visits") : (myRole() === "caregiver" ? "health_gate_vax_cg" : "health_gate_vax"), { owner: esc(ownerName()), name: esc(baby.name) })}</p></div></div>`); return; }
  if (careTab === "visits") return renderVisits(head);
  return renderVaccines(head);
}

// Health dashboard: the next vaccine, medicine dose and appointment, each with a status pill. Read-only; uses existing tables.
async function healthUpcomingHTML() {
  const [vx, md, ap, mc] = await Promise.all([
    supabaseClient.from("vaccinations").select("*").eq("baby_id", baby.id).eq("status", "scheduled").order("due_on").limit(40).then(r => r.error ? r : { ...r, data: (r.data || []).filter(v => !isAutoDose(v)).slice(0, 4) }),
    supabaseClient.from("tasks").select("title,due_at").eq("baby_id", baby.id).eq("category", "medicine").is("completed_at", null).order("due_at").limit(1),
    supabaseClient.from("appointments").select("reason,starts_at").eq("baby_id", baby.id).eq("status", "scheduled").gte("starts_at", new Date(Date.now() - 3600000).toISOString()).order("starts_at").limit(1),
    supabaseClient.from("medications").select("name,end_on,repeat_hours").eq("baby_id", baby.id).eq("active", true)
  ]);
  const todayISO = localDate(new Date()), course = (mc.data || []).find(c => !c.end_on || c.end_on >= todayISO);
  if (vx.error && md.error && ap.error) return "";
  const pill = d => { const n = daysUntil(d); return n < 0 ? `<span class="hs-pill bad">${HT("health_pill_overdue")}</span>` : n <= 7 ? `<span class="hs-pill warn">${n === 0 ? HT("health_pill_today") : HT("health_pill_soon")}</span>` : `<span class="hs-pill ok">${HT("health_pill_scheduled")}</span>`; };
  const v = (vx.data || []).filter(x => looksLikeVaccine(x.name)), firstDue = v[0]?.due_on, vNames = v.filter(x => x.due_on === firstDue).map(x => x.name);
  const row = (tone, icon, label, title, when, d, tab) => `<button class="hs-row" onclick="setCareTab('${tab}')"><span class="t-icon tone-${tone}">${icon}</span>
    <span class="hs-body"><small>${label}</small><strong>${title}</strong>${when ? `<em>${when}</em>` : ""}</span>${d ? pill(d) : `<span class="chev" aria-hidden="true">${SVG.right}</span>`}</button>`;
  const vd = firstDue ? new Date(firstDue + "T12:00:00") : null, m = (md.data || [])[0], a = (ap.data || [])[0];
  return `<section class="card hs-card"><div class="section-head tight"><h3>${HT("health_coming_up")}</h3></div>
    ${row("blue", "💉", HT("health_next_vaccine"), firstDue ? esc(vNames.slice(0, 2).join(", ") + (vNames.length > 2 ? ` +${vNames.length - 2}` : "")) : HT("health_nothing_scheduled"), vd ? `${dshort(vd)} · ${esc(hDue(vd))}` : "", vd, "vaccines")}
    ${m ? (m.due_at && new Date(m.due_at) < Date.now()   // MSA-08 (as MED-07 on Home): a medicine is never "overdue": neutral "Not recorded yet"
        ? `<button class="hs-row" onclick="setCareTab('meds')"><span class="t-icon tone-butter">💊</span><span class="hs-body"><small>${HT("health_next_dose")}</small><strong>${esc(m.title)}</strong><em>${HT("routine_t_planned", { time: fmt(m.due_at) })}</em></span><span class="hs-pill none hs-med-not-recorded">${HT("health_pill_not_recorded")}</span></button>`
        : row("butter", "💊", HT("health_next_dose"), esc(m.title), m.due_at ? HT("routine_t_planned", { time: fmt(m.due_at) }) : "", m.due_at ? new Date(m.due_at) : null, "meds"))
      : course ? row("butter", "💊", HT("health_medicine"), esc(course.name), course.repeat_hours ? HT("health_no_next_dose") : HT("health_only_when_needed"), null, "meds") : ""}
    ${row("mint", "📅", HT("health_next_appt"), a ? (a.reason ? enTyped(a.reason) : esc(HT("health_doctor_appt"))) : HT("health_none_booked"), a ? `${fmt(a.starts_at)} · ${esc(hDue(new Date(a.starts_at)))}` : "", a ? new Date(a.starts_at) : null, "visits")}</section>`;
}
/* --- vaccines (Phase 3: one row per dose in `vaccinations`) --- */
let vaxRows = [], vaxGroups = [], vaxView = "timeline", calVaxMonth = null;
window.setVaxView = v => { vaxView = v; renderDoctor(); };
// D-023 A: the app no longer suggests vaccine dates. This is the automatic list earlier versions added; it is kept
// frozen ONLY to recognise rows that came from it, so they can be labelled. Nothing new is ever generated from it.
const EARLIER_AUTO_LIST = [
  [0, "At birth", ["BCG", "OPV 0", "Hepatitis B (HB 1)"]],
  [1.5, "6 weeks", ["IPV 1", "Hepatitis B (HB 2)", "Hib 1", "Rotavirus 1", "PCV 1"]],
  [2.5, "10 weeks", ["Hib 2", "IPV 2", "Hepatitis B (HB 3)", "Rotavirus 2", "PCV 2"]],
  [3.5, "14 weeks", ["Hib 3", "IPV 3", "Hepatitis B (HB 4)", "Rotavirus 3", "PCV 3"]],
  [6, "6 months", ["Influenza", "OPV"]],
  [9, "9–12 months", ["MMR 1", "Typhoid conjugate vaccine"]],
  [12, "12 months", ["Hepatitis A (Hep A1)"]],
  [13, "13–15 months", ["Varicella 1", "PCV booster 1", "MMR 2"]],
  [16, "16–18 months", ["IPV booster 1", "Hepatitis A (Hep A2)", "Hib booster 1"]],
  [48, "4–6 years", ["Varicella booster", "PCV booster"]],
  [108, "9–14 years", ["HPV dose 1 and 2"]],
  [180, "15–18 years", ["HPV dose 1, 2 and 3"]]
];
const AUTO_NAMES = new Set(EARLIER_AUTO_LIST.flatMap(g => g[2])), AUTO_AGES = new Set(EARLIER_AUTO_LIST.map(g => g[1]));
// the server marks rows from the earlier list (vaccinations.from_auto_list); before that update, recognise them by name
const isAutoDose = d => d.from_auto_list === undefined ? AUTO_AGES.has(d.age_label) && AUTO_NAMES.has(d.name) && !["given", "skipped"].includes(d.status) : d.from_auto_list === true;
const fromAutoList = g => g.status !== "given" && g.doses.some(isAutoDose);
// (the earlier-list label is the string health_vax_auto_note in public/i18n/health.js)
function groupVaccines(rows) {
  const map = new Map();
  rows.forEach(v => { const k = `${v.age_label || "Other"}|${v.due_on || ""}|${v.status === "review" ? "r" : "c"}`; if (!map.has(k)) map.set(k, []); map.get(k).push(v); });
  return [...map.values()].map(doses => {
    const live = doses.filter(d => d.status !== "skipped"), given = live.filter(d => d.status === "given");
    const due = doses[0].due_on ? new Date(doses[0].due_on + "T12:00:00") : null;
    const status = live.length && given.length === live.length ? "given" : !due ? "upcoming" : daysUntil(due) < 0 ? "late" : daysUntil(due) <= 14 ? "soon" : "upcoming";
    return { age: doses[0].age_label || "Other", due, review: doses[0].status === "review", doses, given, live, status };
  }).sort((a, b) => (a.due || 0) - (b.due || 0));
}
async function renderVaccines(head) {
  const vt = viewToken();
  const { data, error } = await supabaseClient.from("vaccinations").select("*").eq("baby_id", baby.id).order("due_on").order("name");
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (error) { app.innerHTML = shell(head + `<div class="notice">${HT("health_vax_needs_update")}</div>`); return; }
  vaxRows = data || []; vaxGroups = groupVaccines(vaxRows);
  const drafts = vaxGroups.filter(g => g.review), confirmed = vaxGroups.filter(g => !g.review), name = esc(baby.name);
  let html = head;
  if (!vaxRows.length) {
    // D-023 A: no suggested dates, ever. The parent adds what their paediatrician planned.
    html += `<div class="card vax-empty">${healthEmpty("syringe", HT("health_vax_empty_title", { name }), HT("health_vax_empty_body", { name }),
      `<button class="primary wide" onclick="openAddVaccine()">＋ ${HT("health_vax_add_planned")}</button>
      ${expectingKid(baby) ? "" : `<button class="secondary wide" onclick="openAddVaccine(true)">${HT("health_vax_record_given")}</button>`}`)}</div>`;   // nothing given before the birth (GJ-R07)
  }
  if (drafts.length) {
    html += `<div class="card vax-review"><div class="section-head tight"><h3>${HT("health_vax_review_title")}</h3><span class="pill warm">${HT("health_vax_to_check", { n: drafts.length })}</span></div>
      <p class="small muted">${HT("health_vax_review_body", { name })}</p>
      ${drafts.map(g => { const i = vaxGroups.indexOf(g); return `<div class="review-row"><div class="field"><label for="vax-title-${i}">${esc(g.age)}</label><input id="vax-title-${i}" value="${esc(g.doses.map(d => d.name).join(", "))}"></div>
        <div class="review-actions"><input id="vax-date-${i}" type="date" value="${g.due ? localDate(g.due) : ""}" aria-label="${HT("health_vax_date_from_doc")}">
        <button class="secondary" onclick="saveVaccineDraft(${i})">${HT("health_confirm")}</button>
        <button class="icon-btn sm ghosty" onclick="deleteVaccineDraft(${i})" aria-label="${HT("health_remove")}">${SVG.trash}</button></div></div>`; }).join("")}
      <button class="text-link" onclick="openAddVaccine()">＋ ${HT("health_vax_add_from_plan")}</button></div>`;
  }
  if (confirmed.length) {
    const live = vaxRows.filter(v => v.status !== "review" && v.status !== "skipped"), given = live.filter(v => v.status === "given");
    const pct = live.length ? Math.round(given.length / live.length * 100) : 0, R = 30, C = 2 * Math.PI * R;
    // "Next up" is only ever a date a parent confirmed; earlier automatic dates wait in the list below
    const next = confirmed.find(g => g.status !== "given" && !fromAutoList(g));
    html += `<div class="card vax-hero">
      <svg class="ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${R}" class="ring-bg"/><circle cx="38" cy="38" r="${R}" class="ring-fg" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}"/></svg>
      <div class="ring-label" aria-label="${HT("health_vax_ring_label", { n: given.length, total: live.length })}"><strong>${given.length}<small>/${live.length}</small></strong><span>${HT("health_vax_doses")}</span></div>
      <div class="vax-next">${next ? `<small>${HT("health_vax_next_up", { age: esc(next.age) })}</small><strong>${esc(next.doses.filter(d => d.status === "scheduled").map(d => d.name).join(", "))}</strong>
        <span class="vax-when ${next.status === "late" ? "late" : next.status === "soon" ? "soon" : ""}">${next.due ? `${dshort(next.due)} · ${hDue(next.due)}` : HT("health_date_not_set")}</span>${fromAutoList(next) ? `<small class="vax-auto">${HT("health_vax_auto_note")}</small>` : ""}
        <button class="primary small-btn" onclick="openVaccine(${vaxGroups.indexOf(next)}, true)">${HT("health_vax_mark_given")}</button>` : `${confirmed.some(fromAutoList) ? `<strong>${HT("health_vax_no_confirmed")}</strong><small>${HT("health_vax_no_confirmed_body")}</small>` : `<strong>${HT("health_vax_all_recorded")}</strong><small>${HT("health_vax_all_recorded_body", { name })}</small>`}`}</div></div>
      <div class="vax-tools">${segmentsHTML([["timeline", "📋 " + HT("health_vax_schedule")], ["calendar", "📅 " + HT("health_vax_calendar")]], vaxView, "setVaxView")}<button class="text-link" onclick="openAddVaccine()">＋ ${HT("health_vax_add")}</button></div>`;
    if (vaxView === "calendar") html += await vaxCalendarHTML();
    else {
      const status = g => g.status === "given" ? `✓ ${HT("health_vax_given_on", { date: dshort(g.given[g.given.length - 1].given_on + "T12:00:00") })}` : g.status === "late" ? HT("health_vax_overdue_on", { date: dshort(g.due) }) : g.status === "soon" ? HT("health_vax_due_on", { date: dshort(g.due), when: hDue(g.due) }) : g.due ? dshort(g.due) : HT("health_date_not_set");
      if (confirmed.some(fromAutoList)) html += `<p class="small muted vax-auto-note">${HT("health_vax_auto_explain")}</p>`;
      html += `<section class="vax-timeline">${confirmed.map(g => `<button class="vax-item ${g.status}" onclick="openVaccine(${vaxGroups.indexOf(g)})"><span class="vax-dot">${g.status === "given" ? "✓" : g.status === "late" ? "!" : ""}</span>
        <span class="vax-body"><span class="vax-age">${esc(g.age)}</span><span class="vax-status">${status(g)}${g.given.length && g.status !== "given" ? ` · ${HT("health_vax_n_given", { n: g.given.length, total: g.live.length })}` : ""}</span>${fromAutoList(g) ? `<span class="vax-auto">${HT("health_vax_auto_date")}</span>` : ""}
        <span class="vax-pills">${g.doses.map(d => `<i class="${d.status}">${d.status === "given" ? "✓ " : d.status === "skipped" ? "— " : ""}${esc(d.name)}${d.certificate_path ? " 📎" : ""}${looksLikeVaccine(d.name) ? "" : ` <b class="odd-name" title="${HT("health_vax_odd_title")}">${HT("health_vax_check_name")}</b>`}</i>`).join("")}</span></span></button>`).join("")}</section>`;
    }
  }
  app.innerHTML = shell(html);
}
async function vaxCalendarHTML() {
  if (!calVaxMonth) calVaxMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const first = calVaxMonth, next = new Date(first.getFullYear(), first.getMonth() + 1, 1), today = startOfDay(new Date());
  const { data: appts } = await supabaseClient.from("appointments").select("*").eq("baby_id", baby.id).eq("status", "scheduled").gte("starts_at", first.toISOString()).lt("starts_at", next.toISOString());
  const byDay = {};
  vaxRows.filter(v => v.status !== "review").forEach(v => { const d = new Date(((v.status === "given" ? v.given_on : v.due_on) || "") + "T12:00:00"); if (d >= first && d < next) (byDay[d.getDate()] = byDay[d.getDate()] || []).push({ t: v.status === "given" ? "given" : "due", label: `💉 ${v.status === "given" ? HT("health_cal_given_item", { name: v.name }) : v.name}` }); });
  (appts || []).forEach(a => { const d = new Date(a.starts_at); (byDay[d.getDate()] = byDay[d.getDate()] || []).push({ t: "appt", label: `📅 ${fmtTime(a.starts_at)} ${a.reason || HT("health_appointment")}${a.doctor_name ? " · " + a.doctor_name : ""}` }); });
  window._vaxCal = byDay;
  const lead = (first.getDay() + 6) % 7, days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), cells = [];
  for (let i = 0; i < lead; i++) cells.push("<span></span>");
  for (let d = 1; d <= days; d++) {
    const date = new Date(first.getFullYear(), first.getMonth(), d), items = byDay[d] || [];
    const dots = ["due", "given", "appt"].filter(t => items.some(x => x.t === t)).map(t => `<i class="dot-${t === "due" ? "lilac" : t === "given" ? "mint" : "blue"}"></i>`).join("");
    cells.push(`<button class="cal-day${+date === +today ? " today" : ""}${items.length ? " has" : ""}" onclick="vaxDay(${d})" aria-label="${date.toLocaleDateString(DL(), { weekday: "long", day: "numeric", month: "long" })}${items.length ? ", " + HT("health_cal_n_items", { n: items.length }) : ""}">${d}<span class="cal-dots">${dots}</span></button>`);
  }
  return `<div class="card"><div class="sheet-head"><h3>${first.toLocaleDateString(DL(), { month: "long", year: "numeric" })}</h3><div class="day-nav">
      <button class="icon-btn sm" onclick="vaxMonth(-1)" aria-label="${HT("health_cal_prev")}">${SVG.left}</button><button class="icon-btn sm" onclick="vaxMonth(1)" aria-label="${HT("health_cal_next")}">${SVG.right}</button></div></div>
    <div class="cal-grid">${HT("health_cal_weekdays").split(",").map(d => `<b>${d}</b>`).join("")}${cells.join("")}</div>
    <div class="cal-legend"><span><i class="dot-lilac"></i>${HT("health_cal_due")}</span><span><i class="dot-mint"></i>${HT("health_cal_given")}</span><span><i class="dot-blue"></i>${HT("health_cal_appt")}</span></div>
    <div id="vax-day" class="vax-day">${Object.keys(byDay).length ? HT("health_cal_tap_day") : HT("health_cal_nothing_month")}</div></div>`;
}
window.vaxMonth = n => { calVaxMonth = new Date(calVaxMonth.getFullYear(), calVaxMonth.getMonth() + n, 1); renderDoctor(); };
window.vaxDay = d => { const el = document.getElementById("vax-day"), items = window._vaxCal?.[d] || []; if (el) el.innerHTML = items.length ? items.map(x => `<div>${esc(x.label)}</div>`).join("") : HT("health_cal_nothing_day"); };
// Sheet for one age group: mark doses given (with date, place, batch, certificate photo), skip, edit.
window.openVaccine = (i, quickGive = false) => {
  const g = vaxGroups[i]; if (!g) return;
  const today = localDate(new Date()), lastGiven = g.given[g.given.length - 1], allGiven = g.status === "given";
  openSheet(`<div class="sheet-head"><div class="sheet-title"><span class="t-icon tone-lilac">💉</span><div><h2>${esc(g.age)}</h2><small>${g.due ? HT("health_vax_due_short", { date: dshort(g.due) }) : HT("health_vax_no_due")}</small></div></div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    ${g.status === "given" ? `<div class="notice ok">✓ ${lastGiven?.given_on ? HT("health_vax_all_given_on", { date: dshort(lastGiven.given_on + "T12:00:00") }) : HT("health_vax_all_given")}</div>` : ""}
    <div class="dose-list${allGiven ? " all-given" : ""}">${g.doses.map(d => `<label class="dose ${d.status}">${allGiven ? `<span class="dose-tick" aria-hidden="true">✓</span>` : ""}<input type="checkbox" class="dose-pick" value="${d.id}" ${d.status === "scheduled" || allGiven ? "checked" : ""} ${allGiven ? "hidden" : ""}>
      <span><strong>${esc(d.name)}</strong><small>${d.status === "given" ? [HT("health_vax_given_on", { date: dshort(d.given_on + "T12:00:00") }), d.place ? esc(d.place) : "", d.batch_no ? HT("health_vax_batch", { batch: esc(d.batch_no) }) : ""].filter(Boolean).join(" · ") : d.status === "skipped" ? HT("health_vax_skipped") : HT("health_vax_not_given_yet")}</small></span>
      ${d.certificate_path ? `<button type="button" class="text-link" onclick="event.preventDefault();showFile('${esc(d.certificate_path)}','vax-cert')">📎 ${HT("health_vax_card")}</button>` : ""}</label>`).join("")}</div>
    <div id="vax-cert" class="photo-box"></div>
    ${allGiven ? "" : `<p class="small muted">${HT("health_vax_tick_doses")}</p>`}
    <div class="field"><label for="vx-given">${g.status === "given" ? HT("health_vax_given_on_label") : HT("health_vax_date_given")}</label><input id="vx-given" type="date" max="${today}" value="${lastGiven?.given_on || today}"></div>
    <details class="optional-details" ontoggle="if(this.open)this.querySelector('textarea,input')?.focus()"><summary>＋ ${HT("forms_vax_more")}</summary>
      <div class="field"><label for="vx-place">${HT("forms_clinic")}</label><input id="vx-place" value="${esc(lastGiven?.place || "")}"></div>
      <div class="field"><label for="vx-batch">${HT("forms_batch")}</label><input id="vx-batch" value="${esc(lastGiven?.batch_no || "")}"></div>
      <div class="field"><label for="vx-cert-file">${HT("forms_card_photo")} <em>${HT("optional")}</em></label><input class="file-picker" id="vx-cert-file" type="file" accept="image/*,.pdf"></div></details>
    ${allGiven ? `<button class="secondary wide" onclick="saveVaccineGiven(${i})">${HT("health_vax_save_details")}</button>
    <button class="text-link center" onclick="setDoseStatus(${i},'scheduled')">${HT("health_vax_undo_given")}</button>`
    : `<button class="primary wide" onclick="saveVaccineGiven(${i})">✓ ${HT("health_vax_mark_as_given")}</button>
    <div class="sheet-actions"><button class="secondary" onclick="setDoseStatus(${i},'scheduled')">${HT("health_vax_mark_not_given")}</button><button class="secondary" onclick="setDoseStatus(${i},'skipped')">${HT("health_vax_skip")}</button></div>`}
    ${fromAutoList(g) ? `<div class="notice">${HT("health_vax_auto_sheet")} <button class="primary small-btn" onclick="confirmAutoDate(${i})">${HT("health_vax_confirm_date")}</button></div>` : ""}
    <details class="optional-details" ${quickGive || allGiven ? "" : "open"}><summary>${HT("forms_vax_edit")}</summary>
      <div class="field"><label for="vx-title">${HT("forms_vaccines")} <em>${HT("forms_comma")}</em></label><textarea id="vx-title" rows="2">${esc(g.doses.map(d => d.name).join(", "))}</textarea></div>
      <div class="field"><label for="vx-due">${HT("forms_due_date")}</label><input id="vx-due" type="date" value="${g.due ? localDate(g.due) : ""}"></div>
      <div class="sheet-actions entry-actions"><button class="danger" onclick="deleteVaccineEntry(${i})" aria-label="${HT("health_vax_delete_group")}">${SVG.trash} ${HT("health_delete")}</button><button class="secondary" onclick="saveVaccineEdit(${i})">${HT("health_save_changes")}</button></div></details>`, HT("health_vaccine"));
};
const pickedDoses = () => [...document.querySelectorAll(".dose-pick:checked")].map(x => x.value);
window.saveVaccineGiven = async i => {
  const d = document.getElementById("vx-given").value, ids = pickedDoses();
  if (!d) { toast(HT("health_t_choose_given_date")); return; }
  if (d > localDate(new Date())) { toast(HT("health_t_given_future")); return; }
  if (!ids.length) { toast(HT("health_t_tick_one")); return; }
  const patch = { status: "given", given_on: d, place: document.getElementById("vx-place").value.trim() || null, batch_no: document.getElementById("vx-batch").value.trim() || null };
  const file = document.getElementById("vx-cert-file")?.files?.[0];
  if (file) {
    const small = await shrinkImage(file), path = `${familyId}/${baby.id}/vaccine-card-${Date.now()}-${small.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const up = await supabaseClient.storage.from("prescriptions").upload(path, small, { upsert: false });
    if (up.error) { toast(HT("health_t_photo_failed", { msg: up.error.message })); return; }
    patch.certificate_path = path;
  }
  const { error } = await supabaseClient.from("vaccinations").update(patch).in("id", ids);
  if (error) { toast(error.message); return; }
  closeSheet(); hToast(ids.length > 1 ? "health_t_doses_given" : "health_t_dose_given", { n: ids.length }); renderDoctor();
};
window.markVaccineGiven = i => openVaccine(i, true);
window.setDoseStatus = async (i, status) => {
  const ids = pickedDoses().length ? pickedDoses() : vaxGroups[i].doses.map(d => d.id);
  const { error } = await supabaseClient.from("vaccinations").update({ status, given_on: null }).in("id", ids);
  if (error) { toast(error.message); return; } closeSheet(); hToast(status === "skipped" ? "health_t_marked_skipped" : "health_t_marked_not_given"); renderDoctor();
};
window.unmarkVaccine = i => setDoseStatus(i, "scheduled");
// Names edited as a comma list: keep matching doses, add new ones, remove ones no longer listed.
async function syncGroupNames(g, names, due) {
  const keep = g.doses.filter(d => names.includes(d.name)), drop = g.doses.filter(d => !names.includes(d.name)), add = names.filter(n => !g.doses.some(d => d.name === n));
  if (drop.length) { const r = await supabaseClient.from("vaccinations").delete().in("id", drop.map(d => d.id)); if (r.error) return r.error; }
  if (add.length) { const r = await supabaseClient.from("vaccinations").insert(add.map(name => ({ family_id: familyId, baby_id: kidFor(bindChild()), name, age_label: g.age, due_on: due, status: g.review ? "review" : "scheduled" }))); if (r.error) return r.error; }
  if (keep.length) { const r = await supabaseClient.from("vaccinations").update({ due_on: due }).in("id", keep.map(d => d.id)); if (r.error) return r.error; }
  return null;
}
const splitNames = s => [...new Set(String(s || "").split(/\s*,\s*/).map(x => x.trim()).filter(Boolean))];
// A real vaccine name starts with a letter and isn't a note copied from a chart ("2 and 3 (as shown in chart)").
const looksLikeVaccine = n => { const t = String(n || "").trim();
  return t.length >= 2 && t.length <= 60 && /^\p{L}/u.test(t) && !/\b(as shown|shown in|see (the )?chart|as per|refer|chart|dose[s]? \d+ and \d+)\b/i.test(t); };
// Before saving names typed or read from a chart, asks the parent to confirm anything that doesn't look like a vaccine.
const confirmVaccineNames = async names => { const odd = names.filter(n => !looksLikeVaccine(n));
  return !odd.length || await askConfirm(HT("health_q_odd_names", { list: odd.join("\n") })); };
// a server without the marker column: confirm without it
async function confirmDates(q, fallback) { const r = await q; return r.error && /from_auto_list/.test(r.error.message || "") ? fallback() : r; }
// an earlier-list item the parent checked with their paediatrician: its (possibly corrected) date starts reminding
window.confirmAutoDate = async i => {
  const g = vaxGroups[i], due = document.getElementById("vx-due")?.value || (g.due ? localDate(g.due) : "");
  if (!due) { toast(HT("health_t_add_doc_date")); return; }
  const { error } = await supabaseClient.from("vaccinations").update({ from_auto_list: false, due_on: due }).in("id", g.doses.map(d => d.id));
  if (error) { toast(error.message); return; } closeSheet(); toast(HT("health_t_date_confirmed")); renderDoctor();
};
window.saveVaccineEdit = async i => {
  const names = splitNames(document.getElementById("vx-title").value), due = document.getElementById("vx-due").value || null;
  if (!names.length) { toast(HT("health_t_add_names")); return; }
  if (!(await confirmVaccineNames(names))) return;
  const err = await syncGroupNames(vaxGroups[i], names, due);
  if (err) { toast(err.message); return; } closeSheet(); hToast("health_t_vax_updated"); renderDoctor();
};
window.openAddVaccine = (given = false) => openSheet(`<div class="sheet-head"><h2>${given ? HT("forms_vax_record_title") : HT("forms_vax_plan_title")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
  <p class="small muted">${given ? HT("forms_vax_record_sub") : HT("forms_vax_plan_sub")}</p>
  <div class="field"><label for="nv-name">${HT("forms_vaccine")}</label><input id="nv-name" placeholder="${HT("forms_vaccine_ph")}"></div>
  ${given ? `<div class="field"><label for="nv-given">${HT("health_vax_date_given")}</label><input id="nv-given" type="date" max="${localDate(new Date())}" value="${localDate(new Date())}"></div>
    <div class="field"><label for="nv-place">${HT("forms_clinic")} <em>${HT("optional")}</em></label><input id="nv-place"></div>`
  : `<div class="field"><label for="nv-due">${HT("forms_due_date")} <em>${HT("forms_from_doc")}</em></label><input id="nv-due" type="date"></div>`}
  <div class="field"><label for="nv-age">${HT("forms_label")} <em>${HT("optional")}</em></label><input id="nv-age" placeholder="${HT("forms_label_ph")}"></div>
  <button class="primary wide" onclick="addVaccine()">${given ? HT("save") : HT("forms_add")}</button>`, HT("forms_vax_add_label"));
window.addVaccine = async () => {
  const names = splitNames(document.getElementById("nv-name").value), givenEl = document.getElementById("nv-given");
  const due = document.getElementById("nv-due")?.value || null, givenOn = givenEl?.value || null;
  if (!names.length) { toast(HT("health_t_enter_vax_name")); return; }
  if (givenEl && !givenOn) { toast(HT("health_t_choose_given_date")); return; }
  if (givenOn && givenOn > localDate(new Date())) { toast(HT("health_t_given_future")); return; }
  if (!(await confirmVaccineNames(names))) return;
  const label = document.getElementById("nv-age").value.trim() || "Other";
  const extra = givenOn ? { status: "given", given_on: givenOn, due_on: givenOn, place: document.getElementById("nv-place")?.value.trim() || null } : { due_on: due };
  const { error } = await supabaseClient.from("vaccinations").insert(names.map(name => ({ family_id: familyId, baby_id: kidFor(bindChild()), name, age_label: label, ...extra })));
  if (error) { toast(error.message); return; } closeSheet(); hToast(givenOn ? "health_t_vax_recorded" : "health_t_vax_added"); renderDoctor();
};
window.saveVaccineDraft = async i => {
  const names = splitNames(document.getElementById("vax-title-" + i)?.value), date = document.getElementById("vax-date-" + i)?.value;
  if (!names.length || !date) { toast(HT("health_t_name_and_date")); return; }
  if (!(await confirmVaccineNames(names))) return;
  const err = await syncGroupNames(vaxGroups[i], names, date);
  if (err) { toast(err.message); return; }
  // confirmed by the parent, one group at a time (no "confirm all": each date is checked on its own)
  const { error } = await confirmDates(supabaseClient.from("vaccinations").update({ status: "scheduled", from_auto_list: false }).eq("baby_id", baby.id).eq("status", "review").eq("age_label", vaxGroups[i].age).eq("due_on", date),
    () => supabaseClient.from("vaccinations").update({ status: "scheduled" }).eq("baby_id", baby.id).eq("status", "review").eq("age_label", vaxGroups[i].age).eq("due_on", date));
  if (error) { toast(error.message); return; } toast(HT("health_t_confirmed")); renderDoctor();
};
async function deleteVaxGroup(i) {
  const { data, error } = await supabaseClient.from("vaccinations").delete().in("id", vaxGroups[i].doses.map(d => d.id)).select("id");
  if (error) { toast(error.message); return false; }
  if (!data?.length) { toast(HT("health_t_delete_needs_update")); return false; }
  return true;
}
window.deleteVaccineDraft = async i => { if (!await askConfirm(HT("health_q_remove_auto"))) return; if (await deleteVaxGroup(i)) { hToast("health_t_suggestion_deleted"); renderDoctor(); } };
window.deleteVaccineEntry = async i => { if (!await askConfirm(HT("health_q_delete_vax"))) return; if (await deleteVaxGroup(i)) { closeSheet(); hToast("health_t_vax_deleted"); renderDoctor(); } };
/* --- Overview: medical summary + temperature (Phase 3) --- */
let medProfile = null;
async function overviewTopHTML() {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: mp, error }, { data: temps }] = await Promise.all([
    supabaseClient.from("medical_profiles").select("*").eq("baby_id", baby.id),
    supabaseClient.from("growth_records").select("value,measured_at").eq("baby_id", baby.id).eq("measure", "temperature").gte("measured_at", since).order("measured_at")
  ]);
  if (error) return "";
  medProfile = mp?.[0] || null;
  const m = medProfile || {}, chipsOf = arr => (arr || []).length ? arr.map(x => `<i>${esc(x)}</i>`).join("") : `<span class="muted">${HT("health_none_recorded")}</span>`;
  const born = [m.gestation_weeks ? HT("health_weeks_n", { n: m.gestation_weeks }) : "", m.birth_weight_kg ? m.birth_weight_kg + " kg" : "", m.birth_length_cm ? m.birth_length_cm + " cm" : "", m.delivery ? esc(m.delivery) : ""].filter(Boolean).join(" · ");
  let html = `<button class="card med-card" onclick="openMedProfile()"><div class="section-head tight"><h3>🩺 ${HT("health_med_summary")}</h3><span class="text-link">${HT("health_edit")}</span></div>
    <div class="med-grid"><div><small>${HT("health_blood_group")}</small><strong>${esc(m.blood_group || "—")}</strong></div><div><small>${HT("health_paediatrician")}</small><strong>${esc(m.paediatrician || "—")}</strong>${m.paediatrician_phone ? `<small>${esc(m.paediatrician_phone)}</small>` : ""}</div></div>
    <div class="med-row-chips"><small>${HT("health_allergies")}</small><span class="allergy-chips">${chipsOf(m.allergies)}</span></div>
    <div class="med-row-chips"><small>${HT("health_conditions")}</small><span class="cond-chips">${chipsOf(m.conditions)}</span></div>
    ${m.birth_weight_kg || m.gestation_weeks ? `<small class="muted">${HT("health_born", { what: born })}</small>` : ""}</button>`;
  const t = temps || [];
  html += `<div class="card kb-temp"><div class="section-head tight"><h3>🌡️ ${HT("health_temp_30")}</h3><button class="text-link" onclick="quickLog('health','Temperature',true)" aria-label="${HT("health_temp_add_label")}">＋ ${HT("forms_add")}</button></div>
    ${t.length ? tempChart(t) + `<p class="small muted">${HT("health_temp_latest", { c: Number(t[t.length - 1].value).toFixed(1), when: fmt(t[t.length - 1].measured_at) })}</p>`
      : `<p class="small muted">${HT("health_temp_none")}</p>`}</div>`;
  return html;
}
function tempChart(rows) {
  const W = 320, H = 150, pl = 30, pr = 10, pt = 10, pb = 22, vals = rows.map(r => Number(r.value));
  const y0 = Math.min(35.5, Math.floor(Math.min(...vals))), y1 = Math.max(39.5, Math.ceil(Math.max(...vals)));
  const t0 = new Date(rows[0].measured_at).getTime(), t1 = Math.max(t0 + 3600000, new Date(rows[rows.length - 1].measured_at).getTime());
  const X = t => pl + ((t - t0) / (t1 - t0)) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
  const pts = rows.map(r => [X(new Date(r.measured_at).getTime()), Y(Number(r.value)), Number(r.value)]);
  const ticks = []; for (let v = Math.ceil(y0); v <= y1; v++) ticks.push(v);
  return `<svg class="temp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${HT("health_temp_chart_label")}">
    ${ticks.map(v => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tick" x="${pl - 5}" y="${Y(v) + 3}" text-anchor="end">${v}</text>`).join("")}
    <line class="fever" x1="${pl}" x2="${W - pr}" y1="${Y(38)}" y2="${Y(38)}"/>
    ${pts.length > 1 ? `<polyline class="tline" points="${pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}"/>` : ""}
    ${pts.map(p => `<circle class="${p[2] >= 38 ? "hot" : "ok"}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4"/>`).join("")}
    <text class="tick" x="${pl}" y="${H - 4}">${new Date(t0).toLocaleDateString(DL(), { day: "numeric", month: "short" })}</text><text class="tick" x="${W - pr}" y="${H - 4}" text-anchor="end">${new Date(t1).toLocaleDateString(DL(), { day: "numeric", month: "short" })}</text></svg>`;
}
window.openMedProfile = async (doctorFirst = false) => {
  if (!medProfile) { try { const { data } = await supabaseClient.from("medical_profiles").select("*").eq("baby_id", baby.id); medProfile = data?.[0] || null; } catch { } }
  const m = medProfile || {};
  if (doctorFirst) setTimeout(() => document.getElementById(m.paediatrician ? "mp-phone" : "mp-doc")?.focus(), 250);
  openSheet(`<div class="sheet-head"><h2>${HT("health_med_summary")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    ${chips("mp-blood", HT("health_blood_group"), ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], { optional: true, value: m.blood_group || "" })}
    <div class="field"><label for="mp-allergies">${HT("health_allergies")} <em>${HT("forms_comma")}</em></label><input id="mp-allergies" value="${esc((m.allergies || []).join(", "))}" placeholder="${HT("forms_allergies_ph")}"></div>
    <div class="field"><label for="mp-conditions">${HT("health_conditions")} <em>${HT("forms_comma")}</em></label><input id="mp-conditions" value="${esc((m.conditions || []).join(", "))}" placeholder="${HT("forms_conditions_ph")}"></div>
    <div class="row"><div class="field"><label for="mp-doc">${HT("health_paediatrician")}</label><input id="mp-doc" value="${esc(m.paediatrician || "")}"></div><div class="field"><label for="mp-phone">${HT("forms_phone")}</label><input id="mp-phone" type="tel" value="${esc(m.paediatrician_phone || "")}"></div></div>
    <h3 class="kb-form-sub">${HT("forms_birth_details")} <em>${HT("optional")}</em></h3>
    <div class="row"><div class="field"><label for="mp-weeks">${HT("forms_weeks")}</label><input id="mp-weeks" type="number" min="20" max="45" value="${m.gestation_weeks ?? ""}"></div><div class="field"><label for="mp-bw">${HT("forms_weight_kg")}</label><input id="mp-bw" type="number" step="0.01" value="${m.birth_weight_kg ?? ""}"></div><div class="field"><label for="mp-bl">${HT("forms_length_cm")}</label><input id="mp-bl" type="number" step="0.1" value="${m.birth_length_cm ?? ""}"></div></div>
    ${chips("mp-delivery", HT("forms_delivery"), [["Normal", HT("forms_delivery_normal")], ["C-section", HT("forms_delivery_c")], ["Assisted", HT("forms_delivery_assisted")]], { optional: true, value: m.delivery || "" })}
    <div class="field"><label for="mp-notes">${HT("forms_notes")}</label><textarea id="mp-notes" rows="2">${esc(m.notes || "")}</textarea></div>
    <button class="primary wide" onclick="saveMedProfile()">${HT("save")}</button>`, HT("health_med_summary"));
};
window.saveMedProfile = async () => {
  const v = id => document.getElementById(id).value.trim(), num = id => v(id) === "" ? null : Number(v(id));
  const row = { baby_id: kidFor(bindChild()), family_id: familyId, blood_group: v("mp-blood") || null, allergies: splitNames(v("mp-allergies")), conditions: splitNames(v("mp-conditions")),
    paediatrician: v("mp-doc") || null, paediatrician_phone: v("mp-phone") || null, gestation_weeks: num("mp-weeks"), birth_weight_kg: num("mp-bw"), birth_length_cm: num("mp-bl"),
    delivery: v("mp-delivery") || null, notes: v("mp-notes") || null, updated_at: new Date().toISOString() };
  const { error } = await supabaseClient.from("medical_profiles").upsert(row, { onConflict: "baby_id" });
  if (error) { toast(error.message); return; } medProfile = { ...(medProfile || {}), ...row }; closeSheet(); hToast("health_t_med_saved");
  if (currentTab === "health") renderDoctor();   // opened from the fever alert on another screen: stay there
};
/* --- medicines & vitamins (courses) --- */
let medsById = {};
const MED_KINDS = { medicine: "💊 Medicine", vitamin: "🌞 Vitamin", supplement: "🧴 Supplement" };
const medKind = k => `${(MED_KINDS[k] || MED_KINDS.medicine).split(" ")[0]} ${HT("health_kind_" + (MED_KINDS[k] ? k : "medicine"))}`;
// repeatLabel (shared) is English; the Health screens say it in the reader's language
const hRepeat = h => window.I18N?.lang !== "hi" ? repeatLabel(h) : !h ? "" : h === 24 ? HT("health_rep_daily") : h === 168 ? HT("health_rep_weekly") : h % 24 === 0 ? HT("health_rep_days", { n: h / 24 }) : HT("health_rep_hours", { n: h });
// Toasts: a success line the app keeps quiet in English (QUIET_SAVE) stays quiet in every language.
// Translated toast that stays quiet exactly when the English one would (QUIET_SAVE matches English); shared by all screens.
window.toastKey = (key, v, ms) => hToast(key, v, ms);
const hToast = (key, v, ms) => { const en = String(I18N.raw.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => v?.[k] ?? ""); if (QUIET_SAVE.test(en)) return; toast(HT(key, v), ms); };
// NCA-08: each dose button names its medicine for screen readers ("Given: Calpol"), the visible words first
const medAria = (key, m) => esc(HT("health_med_btn_aria", { action: HT(key), name: m.name }));
async function renderMeds(head) {
  const todayStart = startOfDay(new Date()), vt = viewToken(), cid = baby.id;
  const [{ data: meds, error }, { data: open }, { data: given0 }] = await Promise.all([
    supabaseClient.from("medications").select("*").eq("baby_id", cid).order("created_at", { ascending: false }),
    supabaseClient.from("tasks").select("*").eq("baby_id", cid).eq("category", "medicine").is("completed_at", null).order("due_at"),
    supabaseClient.from("activities").select("id,title,details,data,occurred_at,created_by").eq("baby_id", cid).eq("kind", "medicine").gte("occurred_at", new Date(Math.min(todayStart.getTime(), Date.now() - 86400000)).toISOString())
  ]);
  if (viewStale(vt)) return;   // CS-02: a quick switch between children never paints this child's medicines under the other
  if (error) { app.innerHTML = shell(head + `<div class="notice">${HT("health_meds_needs_update")}</div>`); return; }
  medsById = Object.fromEntries((meds || []).map(m => [m.id, m]));
  saveMedCopy(cid, meds || [], (given0 || []).map(a => ({ ...a, baby_id: cid, kind: "medicine" })));
  const given = (given0 || []).filter(a => new Date(a.occurred_at) >= todayStart);
  (open || []).forEach(t => { tasksById[t.id] = t; });
  const today = localDate(new Date()), isActive = m => m.active && (!m.end_on || m.end_on >= today);
  const active = (meds || []).filter(isActive), past = (meds || []).filter(m => !isActive(m));
  const card = m => {
    const nextDose = (open || []).find(t => t.medication_id === m.id), doses = (given || []).filter(a => a.title === m.name);
    const givenToday = doses.filter(a => /Given/.test(a.details || "")).sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at));
    const g = givenToday.length, sk = doses.filter(a => /Skipped/.test(a.details || "")).length, last = givenToday[0];
    // Given within the current interval (or in the last hour for "as needed"): show it as done, not another big "Give now".
    const recent = last && Date.now() - new Date(last.occurred_at) < (m.repeat_hours || 1) * 3600000;
    return `<div class="med-course"><div class="mc-top"><span class="kind-badge ${m.kind}">${medKind(m.kind)}</span>${canManage() ? `<button class="text-link" onclick="openCourse('${m.id}')">${HT("health_edit")}</button>` : ""}</div>
      <strong>${esc(m.name)}</strong><small>${[m.dose ? enTyped(m.dose) : "", m.repeat_hours ? hRepeat(m.repeat_hours) : HT("health_as_needed"), m.end_on ? HT("health_until", { date: dshort(m.end_on + "T12:00:00") }) : HT("health_ongoing")].filter(Boolean).join(" · ")}</small>
      ${last ? `<small class="mc-given">✓ ${HT(g > 1 ? "health_dose_recorded_at_n" : "health_dose_recorded_at", { time: fmtTime(last.occurred_at), n: g })}</small>` : `<small>${HT("health_no_dose_today")}</small>`}${sk ? `<small>${HT("health_skipped_today", { n: sk })}</small>` : ""}${nextDose ? `<small>${HT("health_next_dose_at", { when: fmt(nextDose.due_at) })}</small>` : ""}${medSyncNote((nextDose && doseWaiting(nextDose.id)) || giveWaiting(m.id))}
      <div class="row-actions">${isViewer() ? "" : nextDose ? `<button class="primary small-btn" onclick="doseTask('${nextDose.id}','Given')" aria-label="${medAria("health_med_given", m)}">✓ ${HT("health_med_given")}</button><button class="text-link" onclick="doseTask('${nextDose.id}','Skipped')" aria-label="${medAria("health_med_skip", m)}">${HT("health_med_skip")}</button>` : recent ? `<button class="text-link" onclick="giveNow('${m.id}')" aria-label="${medAria("health_record_another", m)}">${HT("health_record_another")}</button>` : `<button class="primary small-btn" onclick="giveNow('${m.id}')" aria-label="${medAria("health_given_now", m)}">✓ ${HT("health_given_now")}</button>`}
        ${canManage() ? `<button class="text-link muted" onclick="stopCourse('${m.id}')">${HT("health_stop")}</button>` : ""}</div></div>`;
  };
  app.innerHTML = shell(head + `<div class="task-tools"><p class="small muted">${HT("health_meds_intro")}</p>${canManage() ? `<button class="secondary small-btn" onclick="openCourse()">＋ ${HT("forms_add")}</button>` : ""}</div>
    ${active.length ? `<section class="course-list">${active.map(card).join("")}</section>` : `<div class="empty kb-empty-plain">${healthEmpty("dropper", HT("health_meds_empty"), HT("health_meds_empty_body"))}</div>`}
    ${past.length ? `<details class="done-list"><summary>${HT("health_past_courses", { n: past.length })}</summary><section class="list">${past.map(m => `<div class="list-row done"><span class="t-icon tone-peach">${(MED_KINDS[m.kind] || MED_KINDS.medicine).split(" ")[0]}</span><span class="t-body"><strong>${esc(m.name)}</strong><small>${dshort(m.start_on + "T12:00:00")} – ${m.end_on ? dshort(m.end_on + "T12:00:00") : HT("health_stopped")}</small></span></div>`).join("")}</section></details>` : ""}`);
}
window.openCourse = id => {
  if (medPlanLocked()) return;
  const m = id ? medsById[id] : null, now = new Date(); now.setMinutes(0, 0, 0); now.setHours(now.getHours() + 1);
  openSheet(`<div class="sheet-head"><h2>${m ? HT("health_edit") : HT("forms_course_title")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    ${chips("mc-kind", HT("forms_type"), Object.keys(MED_KINDS).map(k => [k, medKind(k)]), { value: m?.kind || "" })}
    <div class="field"><label for="mc-name">${HT("forms_name")}</label><input id="mc-name" value="${esc(m?.name || "")}" placeholder="${HT("forms_course_name_ph")}"></div>
    <div class="field"><label for="mc-dose">${HT("forms_dose")} <em>${HT("forms_dose_hint")}</em></label><input id="mc-dose" value="${esc(m?.dose || "")}" placeholder="${HT("forms_dose_ph")}"></div>
    ${chips("mc-freq", HT("forms_how_often"), FREQS.map(([h]) => [h, HT("forms_freq_" + h)]), { value: m ? String(m.repeat_hours || 0) : "24" })}
    ${m ? "" : `<div class="field"><label for="mc-first">${HT("forms_first_dose")}</label><input id="mc-first" type="datetime-local" value="${localDateTime(now)}"></div>`}
    <div class="field"><label for="mc-days">${HT("forms_days")} <em>${HT(m ? "forms_days_hint_edit" : "forms_days_hint")}</em></label><input id="mc-days" type="number" min="1" value="${m?.end_on && m.start_on ? Math.max(1, Math.round((new Date(m.end_on + "T12:00:00") - new Date(m.start_on + "T12:00:00")) / 86400000) + 1) : ""}">${m?.start_on ? `<small class="muted">${HT("forms_days_from", { date: dshort(m.start_on + "T12:00:00") })}</small>` : ""}</div>
    <div class="field"><label for="mc-notes">${HT("forms_notes")}</label><input id="mc-notes" value="${esc(m?.notes || "")}"></div>
    <button class="primary wide" onclick="saveCourse(${m ? `'${m.id}'` : ""})">${m ? HT("save") : HT("forms_add")}</button>`, HT("health_medicine"));
};
// Medicine plans are added, changed and stopped only by owners and parents (D-019; RLS on medications and medicine
// tasks); a caregiver records doses. Audit A-09: the handlers say so instead of appearing to succeed.
const medPlanLocked = () => { if (viewOnly()) return true; if (!canManage()) { toast(HT("med_plan_parents_only"), 6000); return true; } return false; };
window.saveCourse = async id => {
  if (medPlanLocked()) return;
  const v = x => document.getElementById(x)?.value.trim() || "", name = v("mc-name"); if (!name) { toast(HT("health_t_enter_name")); return; }
  const rh = Number(v("mc-freq")) || null, days = Number(v("mc-days")) || null, kind = v("mc-kind") || "medicine";
  const row = { kind, name, dose: v("mc-dose") || null, repeat_hours: rh, notes: v("mc-notes") || null };
  // MED-08: "for how many days" counts from the course's first day (a doctor's "7 days" re-entered on day 3 still ends on
  // day 7); on a new course from the first dose's day; empty on an edit means ongoing
  const startDay = id && medsById[id]?.start_on ? new Date(medsById[id].start_on + "T12:00:00") : v("mc-first") ? new Date(v("mc-first")) : new Date();
  if (days) row.end_on = localDate(new Date(startOfDay(startDay).getTime() + (days - 1) * 86400000 + 12 * 3600000));
  if (id) {
    // Audit A-02 (P0): the plan and its open dose follow the edit together, in one server transaction: a longer or
    // shorter course moves the end of the schedule (and adds or removes the next dose), a new frequency moves the next dose.
    const until = row.end_on ? new Date(new Date(row.end_on + "T00:00:00").getTime() + 86400000).toISOString() : null;
    const ongoing = !days && !!medsById[id]?.end_on;
    const res = await supabaseClient.rpc("update_medicine_course", { p_medication_id: id, p_name: name, p_dose: row.dose, p_kind: kind, p_repeat_hours: rh, p_notes: row.notes, p_end_on: row.end_on || null, p_until: until, ...(ongoing ? { p_ongoing: true } : {}) });
    // never a direct two-step update instead (it would change the plan without its doses; the server refuses it, MED-06)
    if (res.error) { toast(isNetworkError(res.error) ? NEEDS_NET : missingFn(res.error) ? HT("health_t_meds_needs_update") : String(res.error.code || "") === "42501" ? HT("med_plan_parents_only") : HT("health_t_course_not_saved", { error: refusalText(res.error) }), 7000); return; }
  } else {
    const first = v("mc-first") ? new Date(v("mc-first")) : new Date();
    const { data: med, error } = await supabaseClient.from("medications").insert({ ...row, family_id: familyId, baby_id: kidFor(bindChild()), start_on: localDate(first) }).select().single();
    if (error) { toast(/medications/.test(error.message) ? HT("health_t_meds_needs_update") : error.message); return; }
    if (rh) {
      const until = days ? new Date(startOfDay(first).getTime() + days * 86400000).toISOString() : null;
      const r = await supabaseClient.from("tasks").insert({ family_id: familyId, baby_id: kidFor(bindChild()), title: name, description: row.dose || "", due_at: first.toISOString(), repeat_hours: rh, category: "medicine", medication_id: med.id, ...(until ? { repeat_until: until } : {}) });
      if (r.error) { toast(HT("health_t_schedule_failed", { msg: r.error.message })); }
    }
  }
  closeSheet(); id ? hToast("health_t_saved") : hToast("health_t_course_added", { name }); careTab = "meds"; renderDoctor();
};
// This child's medicine plans (courses), from the server, or from this phone's copy when offline (audit A-01). MED-03:
// the list (and the last 24 hours of this child's medicine records, when Health loaded them) is kept on this phone per
// child (bc.home.meds.<user>.<child>, removed at log out and when the child's access is removed), so an offline
// ＋ › Medicine still knows the course without opening Health first.
const MED_COPY_KEY = cid => `bc.home.meds.${session?.user?.id || "x"}.${cid}`;
function readMedCopy(cid) { try { return JSON.parse(localStorage.getItem(MED_COPY_KEY(cid)) || "null"); } catch { return null; } }
function saveMedCopy(cid, meds, recent) { try { const was = readMedCopy(cid); localStorage.setItem(MED_COPY_KEY(cid), JSON.stringify({ at: new Date().toISOString(), meds: meds || [], recent: recent || was?.recent || [] })); } catch { } }
const medCopied = new Set();
async function medPlansFor(babyId) {
  const cached = () => { const c = Object.values(medsById).filter(m => m.baby_id === babyId); return c.length ? c : (readMedCopy(babyId)?.meds || []); };
  if (isOffline()) return cached();
  try {
    const { data, error } = await supabaseClient.from("medications").select("id,baby_id,name,dose,repeat_hours,end_on,active").eq("baby_id", babyId);
    if (error) return cached();
    saveMedCopy(babyId, data || []); medCopied.add(babyId); return data || [];
  } catch { return cached(); }
}
window.giveNow = async id => {
  const m = medsById[id]; if (!m || viewOnly()) return;
  if (giveWaiting(id)) { toast(HT("health_t_waiting_sync", { name: m.name })); return; }
  // the course's last day ends at midnight on this phone (same rule as before)
  const until = m.end_on ? new Date(new Date(m.end_on + "T00:00:00").getTime() + 86400000).toISOString() : null;
  // the server's check (24-hour list, the course's plan) asks once when needed; an "Only if needed (SOS)" course has no
  // interval, so its dose is an as-needed dose and any dose of it in the last 24 hours asks (MED-04, no invented interval)
  if (!medChildOk({ baby_id: m.baby_id })) return;
  await queueDose({ op: "give", id: newId(), medication_id: id, title: m.name, baby_id: m.baby_id, status: m.repeat_hours ? "Given" : "As needed", occurred_at: new Date().toISOString(), until });
};
window.stopCourse = async id => {
  const m = medsById[id]; if (!m || medPlanLocked() || !await askConfirm(HT("health_q_stop", { name: m.name }))) return;
  const { data: chg, error } = await supabaseClient.from("medications").update({ active: false, end_on: localDate(new Date()) }).eq("id", id).select("id");
  if (error) { toast(error.message); return; }
  if (Array.isArray(chg) && !chg.length) { toast(HT("med_plan_parents_only"), 6000); return; }   // nothing changed: never say "stopped"
  await supabaseClient.from("tasks").delete().eq("medication_id", id).is("completed_at", null);
  hToast("health_t_stopped", { name: m.name }); renderDoctor();
};
/* --- appointments --- */
let apptsById = {};
async function appointmentsHTML() {
  const { data, error } = await supabaseClient.from("appointments").select("*").eq("baby_id", baby.id).eq("status", "scheduled").order("starts_at");
  if (error) return "";
  apptsById = Object.fromEntries((data || []).map(a => [a.id, a]));
  return `<div class="section-head kb-hsec"><h2>📅 ${HT("health_upcoming_appts")}</h2><button class="text-link" onclick="openAppt()">＋ ${HT("health_book")}</button></div>
    <section class="list">${(data || []).length ? data.map(a => `<button class="list-row" onclick="openAppt('${a.id}')"><span class="t-icon tone-blue">📅</span><span class="t-body"><strong>${a.reason ? enTyped(a.reason) : esc(HT("health_doctor_appt"))}</strong><small class="${new Date(a.starts_at) < new Date() ? "due" : ""}">${fmt(a.starts_at)} · ${esc(hDue(new Date(a.starts_at)))}</small>${a.doctor_name || a.place ? `<small>${esc([a.doctor_name, a.place].filter(Boolean).join(" · "))}</small>` : ""}</span><span class="chev">${SVG.right}</span></button>`).join("") : `<div class="empty small">${HT("health_no_appts")}</div>`}</section>
    <div class="section-head kb-hsec"><h2>🩺 ${HT("health_past_visits")}</h2></div>`;
}
window.openAppt = id => {
  const a = id ? apptsById[id] : null, d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0);
  openSheet(`<div class="sheet-head"><h2>${a ? HT("health_appointment") : HT("forms_appt_book_title")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="field"><label for="ap-at">${HT("when")}</label><input id="ap-at" type="datetime-local" value="${localDateTime(a?.starts_at || d)}"></div>
    <div class="field"><label for="ap-reason">${HT("forms_reason")}</label><input id="ap-reason" value="${esc(a?.reason || "")}" placeholder="${HT("forms_reason_ph")}"></div>
    <div class="row"><div class="field"><label for="ap-doc">${HT("forms_doctor")}</label><input id="ap-doc" value="${esc(a?.doctor_name || medProfile?.paediatrician || "")}"></div><div class="field"><label for="ap-place">${HT("forms_place")}</label><input id="ap-place" value="${esc(a?.place || "")}"></div></div>
    <div class="field"><label for="ap-notes">${HT("forms_appt_notes")}</label><textarea id="ap-notes" rows="2">${esc(a?.notes || "")}</textarea></div>
    ${a ? `<div class="sheet-row"><button class="primary" onclick="saveAppt('${a.id}')">${HT("save")}</button><button class="secondary" onclick="apptDone('${a.id}')">✓ ${HT("forms_appt_done")}</button></div>
      <button class="text-link danger-link center" onclick="apptCancel('${a.id}')">${HT("forms_appt_cancel")}</button>` : `<button class="primary wide" onclick="saveAppt()">${HT("health_book")}</button>`}`, HT("health_appointment"));
};
window.saveAppt = async id => {
  const v = x => document.getElementById(x).value.trim(), at = v("ap-at");
  if (!at) { toast(HT("health_t_choose_datetime")); return; }
  const row = { starts_at: new Date(at).toISOString(), reason: v("ap-reason") || null, doctor_name: v("ap-doc") || null, place: v("ap-place") || null, notes: v("ap-notes") || null };
  const { error } = id ? await supabaseClient.from("appointments").update(row).eq("id", id) : await supabaseClient.from("appointments").insert({ ...row, family_id: familyId, baby_id: kidFor(bindChild()) });
  if (error) { toast(/appointments/.test(error.message) ? HT("health_t_appts_needs_update") : error.message); return; }
  closeSheet(); hToast(id ? "health_t_saved" : "health_t_appt_booked"); careTab = "visits"; renderDoctor();
};
window.apptCancel = async id => {
  if (!await askConfirm(HT("health_q_cancel_appt"))) return;
  const { error } = await supabaseClient.from("appointments").update({ status: "cancelled" }).eq("id", id);
  if (error) { toast(error.message); return; } closeSheet(); hToast("health_t_appt_cancelled"); renderDoctor();
};
// Turns an appointment into a doctor visit record, then opens it to add notes.
window.apptDone = async id => {
  const a = apptsById[id]; if (!a) return;
  const { data: doc, error } = await supabaseClient.from("documents").insert({ family_id: familyId, baby_id: kidFor(bindChild()), doctor_name: a.doctor_name || "", visit_date: localDate(a.starts_at), notes: [a.reason, a.notes].filter(Boolean).join(" · ") }).select().single();
  if (error) { toast(error.message); return; }
  await supabaseClient.from("appointments").update({ status: "done", document_id: doc.id }).eq("id", id);
  closeSheet(); careTab = "visits"; await renderDoctor(); visitsById[doc.id] = doc; openVisit(doc.id); hToast("health_t_visit_saved_notes");
};
/* --- health history (illnesses) --- */
const FREQS = [["24", "Once a day (OD)"], ["12", "Twice a day (BD)"], ["8", "3 times a day (TDS)"], ["6", "4 times a day (QID)"], ["0", "Only if needed (SOS)"]];
const freqLabel = (m) => m.frequency || (FREQS.find(f => Number(f[0]) === Number(m.repeat_hours))?.[1] ?? "");
function sinceDays(dateStr) {
  const n = -daysUntil(new Date(dateStr + "T12:00:00"));
  return n <= 0 ? HT("health_since_today") : n < 60 ? HT(n === 1 ? "health_since_day" : "health_since_days", { n }) : n < 730 ? HT("health_since_mo", { n: Math.round(n / 30.4) }) : HT("health_since_yr", { n: Math.round(n / 365) });
}
const medLine = m => [m.name, m.dose, freqLabel(m), m.duration_days ? `${m.duration_days} days` : ""].filter(Boolean).join(" · ");
async function renderHealth(head) {
  const vt = viewToken();
  const [{ data: ills, error }, { data: docs }] = await Promise.all([
    supabaseClient.from("illnesses").select("*").eq("baby_id", baby.id).order("started_on", { ascending: false }),
    supabaseClient.from("documents").select("id,doctor_name,visit_date,file_path").eq("baby_id", baby.id)
  ]);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (error) { app.innerHTML = shell(head + `<div class="notice">${HT("health_ill_needs_update")}</div>`); return; }
  illById = Object.fromEntries((ills || []).map(i => [i.id, i]));
  const docMap = Object.fromEntries((docs || []).map(d => [d.id, d]));
  const sick = (ills || []).filter(i => i.was_sick), yearAgo = new Date(); yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const lastYear = sick.filter(i => new Date(i.started_on + "T12:00:00") >= yearAgo);
  const counts = {}; sick.forEach(i => { const k = i.title.trim(); counts[k] = (counts[k] || 0) + 1; });
  const common = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const medCounts = {}; sick.forEach(i => (i.medicines || []).forEach(m => { const k = (m.name || "").trim(); if (k) medCounts[k] = (medCounts[k] || 0) + 1; }));
  const meds = Object.entries(medCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const ongoing = sick.filter(i => !i.ended_on);
  // Small buttons first, the numbers on one line (the big boxes and buttons took a whole screen).
  let html = head + `<div class="ill-actions"><button class="secondary small-btn" onclick="startPrescriptionRead()">📄 ${HT("health_read_rx")}</button><button class="secondary small-btn" onclick="openIllness()">＋ ${HT("health_log_illness")}</button></div>
    ${(ills || []).length ? `<div class="card health-sum">
      <div class="ill-stats"><span>${HT("health_stat_unwell", { n: `<b>${lastYear.length}</b>` })}</span><span>${HT("health_stat_since", { t: `<b>${sick[0] ? sinceDays(sick[0].started_on) : "—"}</b>` })}</span><span>${HT("health_stat_ongoing", { n: `<b>${ongoing.length}</b>` })}</span></div>
      ${common.length ? `<p class="small"><b>${HT("health_most_common")}</b> ${common.map(([k, n]) => `${esc(k)} (${n}×)`).join(", ")}</p>` : ""}
      ${meds.length ? `<p class="small"><b>${HT("health_meds_used")}</b> ${meds.map(([k, n]) => `${esc(k)}${n > 1 ? ` (${n}×)` : ""}`).join(", ")}</p>` : ""}
    </div>` : ""}
    <input id="rx-quick" type="file" accept="image/*,.pdf" hidden onchange="uploadAndRead(this.files[0])">`;
  html += (ills || []).length ? `<section class="ill-list">${ills.map(i => {
    const doc = i.document_id ? docMap[i.document_id] : null;
    return `<button class="ill-card ${i.was_sick ? (i.ended_on ? "" : "ongoing") : "well"}" onclick="openIllness('${i.id}')">
      <div class="ill-top"><strong>${i.was_sick ? "🤒" : "✅"} ${esc(i.title)}</strong><span>${i.was_sick ? (i.ended_on ? HT("health_recovered") : HT("health_ongoing_cap")) : HT("health_routine")}</span></div>
      <small>${dshort(i.started_on + "T12:00:00")}${i.ended_on ? " – " + dshort(i.ended_on + "T12:00:00") : ""}${doc?.doctor_name ? " · " + esc(doc.doctor_name) : ""}${i.source === "prescription" ? " · " + HT("health_from_rx") : ""}</small>
      ${i.symptoms || i.diagnosis ? `<p>${esc([i.symptoms, i.diagnosis].filter(Boolean).join(" · "))}</p>` : ""}
      ${(i.medicines || []).length ? `<span class="med-chips">${i.medicines.map(m => `<i>💊 ${esc([m.name, m.dose].filter(Boolean).join(" "))}</i>`).join("")}</span>` : ""}</button>`;
  }).join("")}</section>` : `<div class="empty small kb-empty-plain">${healthEmpty("stethoscope", HT("health_ill_empty"), HT("health_ill_empty_body", { name: esc(baby.name) }))}</div>`;
  app.innerHTML = shell(html);
}

// Editor used for manual entry, editing, and reviewing an AI-read prescription draft.
window.openIllness = (id, draft = null, ctx = {}) => {
  const i = id ? illById[id] : null;
  const v = i || {
    was_sick: draft ? draft.was_sick !== false : true, title: draft?.issue || "", symptoms: draft?.symptoms || "", diagnosis: draft?.diagnosis || "",
    medicines: (draft?.medicines || []).map(m => ({ name: m.name || "", dose: m.dose || "", frequency: m.frequency || "", repeat_hours: m.repeat_hours ?? null, duration_days: m.duration_days ?? null, notes: m.notes || "", uncertain: !!m.uncertain })),
    notes: [draft?.follow_up ? "Follow-up: " + draft.follow_up : ""].filter(Boolean).join(""), started_on: ctx.visitDate || draft?.visit_date || localDate(new Date()), ended_on: null
  };
  window._illCtx = { id: id || null, documentId: i?.document_id ?? ctx.documentId ?? null, source: i?.source || (draft ? "prescription" : "manual") };
  const banner = draft ? `<div class="notice warn kb-clinical">${HT("forms_rx_banner")}${draft.warnings ? "<br>" + esc(draft.warnings) : ""}</div>`
    : ctx.notConfigured ? `<div class="notice">${HT("forms_rx_not_setup")}</div>` : "";
  openSheet(`<div class="sheet-head"><h2>${i ? HT("forms_ill_edit") : draft ? HT("forms_ill_review") : HT("health_log_illness")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    ${banner}
    ${chips("ill-sick", HT("forms_ill_unwell_q"), [["yes", "🤒 " + HT("forms_ill_yes")], ["no", "✅ " + HT("forms_ill_no")]], { value: v.was_sick ? "yes" : "no" })}
    <div class="field"><label for="ill-title">${HT("forms_issue")}</label><input id="ill-title" value="${esc(v.title)}" placeholder="${HT("forms_issue_ph")}"></div>
    <div class="row"><div class="field"><label for="ill-start">${HT("forms_started")}</label><input id="ill-start" type="date" value="${esc(v.started_on)}" max="${localDate(new Date())}"></div>
      <div class="field"><label for="ill-end">${HT("health_recovered")} <em>${HT("optional")}</em></label><input id="ill-end" type="date" value="${esc(v.ended_on || "")}" max="${localDate(new Date())}"></div></div>
    <div class="field"><label for="ill-symptoms">${HT("forms_symptoms")} <em>${HT("optional")}</em></label><input id="ill-symptoms" value="${esc(v.symptoms || "")}" placeholder="${HT("forms_symptoms_ph")}"></div>
    <div class="field"><label for="ill-diagnosis">${HT("forms_diagnosis")} <em>${HT("optional")}</em></label><input id="ill-diagnosis" value="${esc(v.diagnosis || "")}"></div>
    <div class="field"><label>${HT("forms_meds_prescribed")}</label><div id="med-rows">${(v.medicines || []).map(medRowHTML).join("")}</div>
      <button type="button" class="text-link" onclick="addMedRow()">＋ ${HT("forms_add_med")}</button></div>
    <div class="field"><label for="ill-notes">${HT("forms_notes")} <em>${HT("optional")}</em></label><textarea id="ill-notes" rows="2">${esc(v.notes || "")}</textarea></div>
    ${i ? "" : `<label class="toggle-row"><span><strong>${HT("forms_ill_schedule")}</strong><small>${HT("forms_ill_schedule_help")}</small></span><input id="ill-schedule" type="checkbox"></label>`}
    ${i && !i.ended_on && i.was_sick ? `<button class="secondary wide" onclick="markRecovered('${i.id}')">🌈 ${HT("forms_mark_recovered")}</button>` : ""}
    ${i ? `<div class="sheet-actions entry-actions"><button class="danger" onclick="deleteIllness('${i.id}')">${SVG.trash} ${HT("health_delete")}</button><button class="primary" onclick="saveIllness()">${HT("save")}</button></div>` : `<button class="primary wide" onclick="saveIllness()">${HT("save")}</button>`}`, HT("forms_illness"));
};
function medRowHTML(m = {}) {
  return `<div class="med-row${m.uncertain ? " uncertain" : ""}">
    ${m.uncertain ? `<small class="due">${HT("forms_hard_to_read")}</small>` : ""}
    <input data-f="name" placeholder="${HT("forms_med_name_ph")}" aria-label="${HT("forms_med_name_ph")}" value="${esc(m.name || "")}">
    <div class="row"><input data-f="dose" placeholder="${HT("forms_med_dose_ph")}" aria-label="${HT("forms_med_dose_ph")}" value="${esc(m.dose || "")}"><input data-f="duration_days" type="number" min="0" inputmode="numeric" placeholder="${HT("forms_med_days_ph")}" aria-label="${HT("forms_med_days_ph")}" value="${m.duration_days ?? ""}"></div>
    <select data-f="repeat_hours" aria-label="${HT("forms_med_how_often")}"><option value="">${HT("forms_med_how_often")}</option>${FREQS.map(([h]) => `<option value="${h}" ${m.repeat_hours !== null && m.repeat_hours !== undefined && Number(m.repeat_hours) === Number(h) ? "selected" : (!m.repeat_hours && h === "0" && /sos|need/i.test(m.frequency || "")) ? "selected" : ""}>${HT("forms_freq_" + h)}</option>`).join("")}</select>
    <input data-f="frequency" type="hidden" value="${esc(m.frequency || "")}"><input data-f="notes" placeholder="${HT("forms_med_notes_ph")}" aria-label="${HT("forms_med_notes_ph")}" value="${esc(m.notes || "")}">
    <button type="button" class="text-link danger-text" onclick="this.closest('.med-row').remove()">${HT("health_remove")}</button></div>`;
}
window.addMedRow = () => document.getElementById("med-rows").insertAdjacentHTML("beforeend", medRowHTML());
function readMedRows() {
  return [...document.querySelectorAll("#med-rows .med-row")].map(r => {
    const g = f => r.querySelector(`[data-f="${f}"]`)?.value.trim() || "";
    const rh = g("repeat_hours"), freq = g("frequency");
    return { name: g("name"), dose: g("dose"), repeat_hours: rh === "" ? null : Number(rh) || null, frequency: rh !== "" ? (FREQS.find(f => f[0] === rh)?.[1] || freq) : freq, duration_days: g("duration_days") ? Number(g("duration_days")) : null, notes: g("notes") };
  }).filter(m => m.name);
}
window.saveIllness = async () => {
  const ctx = window._illCtx || {}, wasSick = document.getElementById("ill-sick").value !== "no";
  const title = document.getElementById("ill-title").value.trim() || (wasSick ? "" : "Routine check");
  if (!title) { toast(HT("health_t_add_issue")); return; }
  const start = document.getElementById("ill-start").value || localDate(new Date()), end = document.getElementById("ill-end").value || null;
  if (end && end < start) { toast(HT("health_t_recovered_before")); return; }
  const medicines = readMedRows();
  const row = { was_sick: wasSick, title, symptoms: document.getElementById("ill-symptoms").value.trim(), diagnosis: document.getElementById("ill-diagnosis").value.trim(), medicines, notes: document.getElementById("ill-notes").value.trim(), started_on: start, ended_on: end };
  let res;
  if (ctx.id) res = await supabaseClient.from("illnesses").update(row).eq("id", ctx.id).select().single();
  else res = await supabaseClient.from("illnesses").insert({ ...row, family_id: familyId, baby_id: kidFor(bindChild()), document_id: ctx.documentId, source: ctx.source || "manual" }).select().single();
  if (res.error) { toast(/illnesses/.test(res.error.message) ? HT("health_ill_needs_update") : res.error.message); return; }
  if (!ctx.id && wasSick) {
    await actInsert({ family_id: familyId, baby_id: kidFor(bindChild()), kind: "health", title: `Unwell: ${title}`, details: [row.symptoms, row.diagnosis, medicines.length ? "Medicines: " + medicines.map(m => m.name).join(", ") : ""].filter(Boolean).join(" · "), occurred_at: new Date(start + "T" + (start === localDate(new Date()) ? new Date().toTimeString().slice(0, 5) : "12:00")).toISOString() });
    if (document.getElementById("ill-schedule")?.checked) {
      const sched = medicines.filter(m => m.repeat_hours);
      for (const m of sched) {
        const until = m.duration_days ? new Date(new Date(start + "T00:00:00").getTime() + m.duration_days * 86400000).toISOString() : null;
        // A course (linked to this illness) plus its dose schedule.
        const course = await supabaseClient.from("medications").insert({ family_id: familyId, baby_id: kidFor(bindChild()), illness_id: res.data?.id || null, kind: "medicine", name: m.name, dose: m.dose || null, repeat_hours: m.repeat_hours, start_on: start, end_on: until ? localDate(new Date(new Date(until).getTime() - 86400000)) : null, notes: [m.notes, `For: ${title}`].filter(Boolean).join(" · ") }).select().single();
        const r = await supabaseClient.from("tasks").insert({ family_id: familyId, baby_id: kidFor(bindChild()), title: m.name, description: [m.dose, m.notes, `For: ${title}`].filter(Boolean).join(" · "), due_at: new Date().toISOString(), repeat_hours: m.repeat_hours, category: "medicine", ...(until ? { repeat_until: until } : {}), ...(course.data ? { medication_id: course.data.id } : {}) });
        if (r.error) { toast(HT("health_t_med_schedule_failed", { msg: r.error.message })); break; }
      }
      if (sched.length) hToast(sched.length > 1 ? "health_t_schedules_added" : "health_t_schedule_added", { n: sched.length });
    }
  }
  closeSheet(); if (!document.querySelector(".toast")) hToast("health_t_saved"); careTab = "health"; currentTab = "health"; renderDoctor();
};
window.markRecovered = async id => {
  const { error } = await supabaseClient.from("illnesses").update({ ended_on: localDate(new Date()) }).eq("id", id);
  if (error) { toast(error.message); return; } closeSheet(); hToast("health_t_recovered"); renderDoctor();
};
window.deleteIllness = async id => {
  if (!await askConfirm(HT("health_q_delete_illness"))) return;
  const { error } = await supabaseClient.from("illnesses").delete().eq("id", id);
  if (error) { toast(error.message); return; } closeSheet(); hToast("health_t_deleted"); renderDoctor();
};

/* --- prescription reading --- */
window.startPrescriptionRead = () => document.getElementById("rx-quick")?.click();
async function uploadPrescription(file) {
  const small = await shrinkImage(file, 2000);
  if (small.size > 12 * 1024 * 1024) { toast(HT("health_t_file_too_big")); return null; }
  const path = `${familyId}/${baby.id}/${Date.now()}-${small.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const up = await supabaseClient.storage.from("prescriptions").upload(path, small, { upsert: false });
  if (up.error) { toast(HT("health_t_upload_failed", { msg: up.error.message })); return null; }
  return path;
}
// Quick path from the Health tab: upload → create a visit record → read.
window.uploadAndRead = async file => {
  if (!file) return;
  toast(HT("health_t_uploading_rx"));
  const path = await uploadPrescription(file); if (!path) return;
  const { data: doc, error } = await supabaseClient.from("documents").insert({ family_id: familyId, baby_id: kidFor(bindChild()), visit_date: localDate(new Date()), notes: "", file_path: path }).select().single();
  if (error) { toast(error.message); return; }
  readPrescription(doc.id);
};
window.readPrescription = async docId => {
  const doc = visitsById[docId] || (await supabaseClient.from("documents").select("*").eq("id", docId).single()).data;
  if (!doc?.file_path) { toast(HT("health_t_no_rx_file")); return; }
  if (!(await aiAllowed())) { toast(HT("health_t_rx_not_read")); return; }
  document.querySelectorAll(".toast").forEach(t => t.remove());
  openSheet(`<div class="reading"><div class="spinner"></div><h2>${HT("health_reading_rx")}</h2><p class="small muted">${HT("health_reading_wait")}</p></div>`, HT("health_reading_rx"));
  let res;
  try { res = await supabaseClient.functions.invoke("read-prescription", { body: { path: doc.file_path } }); } catch (e) { res = { error: e }; }
  const ctx = { documentId: doc.id, visitDate: doc.visit_date };
  if (!document.querySelector(".reading")) return; // user closed it
  if (res?.data?.draft) {
    if (res.data.draft.readable === false) { toast(HT("health_t_unreadable")); return openIllness(null, null, { ...ctx, notConfigured: false }); }
    if (!doc.doctor_name && res.data.draft.doctor_name) await supabaseClient.from("documents").update({ doctor_name: res.data.draft.doctor_name }).eq("id", doc.id);
    return openIllness(null, res.data.draft, ctx);
  }
  const notConfigured = res?.data?.error === "not_configured" || !res?.data;
  // the server's reason in the parent's language, never the AI service's raw text (audit C-10/C-16)
  if (res?.data?.error && !notConfigured) toast(HT({ limit: "health_t_rx_limit", too_large: "health_t_rx_too_large", no_consent: "health_t_rx_not_read" }[res.data.error] || "health_t_rx_failed"), 7000);
  openIllness(null, null, { ...ctx, notConfigured });
};

/* --- doctor visits --- */
async function renderVisits(head) {
  const vt = viewToken();
  const [{ data: visits, error }, { data: ills }] = await Promise.all([
    supabaseClient.from("documents").select("*").eq("baby_id", baby.id).order("visit_date", { ascending: false }),
    supabaseClient.from("illnesses").select("id,document_id,title,was_sick").eq("baby_id", baby.id)
  ]);
  if (error) { toast(error.message); return; }
  visitsById = Object.fromEntries((visits || []).map(v => [v.id, v]));
  const illByDoc = Object.fromEntries((ills || []).filter(i => i.document_id).map(i => [i.document_id, i]));
  const apptHTML = await appointmentsHTML();
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  app.innerHTML = shell(head + apptHTML + `
    <details class="card add-card"><summary>＋ ${HT("forms_visit_add")}</summary>
      <div class="field"><label for="doctorname">${HT("forms_doctor_clinic")}</label><input id="doctorname" placeholder="${HT("forms_doctor_name_ph")}"></div>
      <div class="field"><label for="visitdate">${HT("forms_visit_date")}</label><input id="visitdate" type="date" value="${localDate(new Date())}" max="${localDate(new Date())}"></div>
      <div class="field"><label for="visitnotes">${HT("forms_notes")}</label><textarea id="visitnotes" rows="3" placeholder="${HT("forms_visit_notes_ph")}"></textarea></div>
      <div class="field"><label for="prescription">${HT("forms_rx")} <em>${HT("forms_rx_hint")}</em></label><input class="file-picker" id="prescription" type="file" accept="image/*,.pdf"></div>
      <label class="toggle-row"><span><strong>${HT("forms_rx_read")}</strong><small>${HT("forms_rx_read_help")}</small></span><input id="visit-read" type="checkbox" checked></label>
      <button class="primary wide" onclick="saveVisit()">${HT("forms_visit_save")}</button></details>
    <section class="list">${(visits || []).length ? visits.map(d => { const ill = illByDoc[d.id]; return `<div class="visit">
      <div class="list-row"><span class="t-icon tone-blue">🩺</span><span class="t-body"><strong>${esc(d.doctor_name || HT("health_doctor_visit"))}</strong><small>${d.visit_date ? dshort(d.visit_date + "T12:00:00") : ""}</small>${d.notes ? `<small class="notes">${esc(d.notes)}</small>` : ""}
        ${ill ? `<small class="ill-link">${ill.was_sick ? "🤒" : "✅"} ${esc(ill.title)}</small>` : ""}
        ${d.file_path ? `<span class="row-actions"><button class="secondary small-btn" onclick="showFile('${esc(d.file_path)}','visit-file-${d.id}')">📄 ${HT("health_view")}</button>${ill ? `<button class="text-link" onclick="setCareTab('health')">${HT("health_see_illness")}</button>` : `<button class="text-link" onclick="readPrescription('${d.id}')">${HT("health_read_log_illness")}</button>`}</span>` : ""}</span>
        <button class="icon-btn sm ghosty" onclick="openVisit('${d.id}')" aria-label="${HT("forms_visit_edit_label")}">✎</button></div>
      <div id="visit-file-${d.id}" class="photo-box"></div></div>`; }).join("") : `<div class="kb-empty-plain">${healthEmpty("clipboard", HT("health_visits_empty"), HT("health_visits_empty_body"))}</div>`}</section>`);
}
window.showPickedFile = (input, targetId) => { const el = document.getElementById(targetId); if (el) el.textContent = input.files?.[0]?.name || HT("health_no_file"); };
window.saveVisit = async () => {
  const file = document.getElementById("prescription").files[0], visitDate = document.getElementById("visitdate").value;
  const wantRead = document.getElementById("visit-read")?.checked !== false;
  if (visitDate && visitDate > localDate(new Date())) { toast(HT("health_t_visit_future")); return; }
  let file_path = null;
  if (file) { file_path = await uploadPrescription(file); if (!file_path) return; }
  const { data: doc, error } = await supabaseClient.from("documents").insert({ id: newId(), family_id: familyId, baby_id: kidFor(bindChild()), doctor_name: document.getElementById("doctorname").value.trim(), visit_date: visitDate || localDate(new Date()), notes: document.getElementById("visitnotes").value.trim(), file_path }).select().single();
  if (error) { toast(error.message); return; }
  hToast("health_t_visit_saved");
  await renderDoctor();
  if (file_path && wantRead && doc) { visitsById[doc.id] = doc; readPrescription(doc.id); }
};
window.openVisit = id => {
  const v = visitsById[id]; if (!v) return;
  openSheet(`<div class="sheet-head"><h2>${HT("forms_visit_edit")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="row"><div class="field"><label for="ev-doctor">${HT("forms_doctor_clinic")}</label><input id="ev-doctor" value="${esc(v.doctor_name || "")}"></div>
    <div class="field"><label for="ev-date">${HT("forms_visit_date")}</label><input id="ev-date" type="date" value="${esc(v.visit_date || "")}" max="${localDate(new Date())}"></div></div>
    <div class="field"><label for="ev-notes">${HT("forms_notes")}</label><textarea id="ev-notes" rows="2">${esc(v.notes || "")}</textarea></div>
    <div class="sheet-actions entry-actions"><button class="danger" onclick="deleteVisit('${id}')" aria-label="${HT("forms_visit_delete_label")}">${SVG.trash} ${HT("health_delete")}</button><button class="primary" onclick="saveVisitEdit('${id}')">${HT("save")}</button></div>`, HT("forms_visit_edit"));
};
window.saveVisitEdit = async id => {
  if ((document.getElementById("ev-date").value || "") > localDate(new Date())) { toast(HT("health_t_visit_future")); return; }
  const { error } = await supabaseClient.from("documents").update({ doctor_name: document.getElementById("ev-doctor").value.trim(), visit_date: document.getElementById("ev-date").value || localDate(new Date()), notes: document.getElementById("ev-notes").value.trim() }).eq("id", id);
  if (error) { toast(/policy|permission/i.test(error.message) ? HT("health_t_visits_needs_update") : error.message); return; }
  closeSheet(); hToast("health_t_visit_updated"); renderDoctor();
};
window.deleteVisit = async id => {
  if (!await askConfirm(HT("health_q_delete_visit"))) return;
  const v = visitsById[id];
  const { data, error } = await supabaseClient.from("documents").delete().eq("id", id).select("id");
  if (error) { toast(error.message); return; }
  if (!data?.length) { toast(HT("health_t_delete_needs_update")); return; }
  if (v?.file_path) await supabaseClient.storage.from("prescriptions").remove([v.file_path]);
  closeSheet(); hToast("health_t_visit_deleted"); renderDoctor();
};
/* ---------- reminders (Phase 2: shared rules, per-parent notifications) ----------
   The database decides what's due (public.generate_reminders, run every minute by the scheduler
   and whenever the app opens). The app shows each parent's notifications and lets them snooze or dismiss. */
let rules = [], rulesSupported = false, myPrefs = null, notifSupported = false, myNotes = [], engineTimer = null;
const RULE_DEFAULT_MIN = 120;
// Interval (minutes) in force at a moment: the latest rule that had started by then.
function ruleMinutes(kind, at) {
  const r = rules.filter(x => x.kind === kind && new Date(x.effective_from) <= new Date(at)).sort((a, b) => new Date(b.effective_from) - new Date(a.effective_from))[0];
  return r ? r.interval_minutes : RULE_DEFAULT_MIN;
}
// CCA-02: the rules and this parent's notification settings are the child's they were asked for. An answer that arrives
// after a switch to the other child (or after a newer request) is dropped, never kept as the child now shown.
let rulesSeq = 0, prefsSeq = 0;
async function loadRules() {
  const kid = baby?.id, n = ++rulesSeq; if (!kid) return;
  const { data, error } = await supabaseClient.from("reminder_rules").select("*").eq("baby_id", kid).order("effective_from");
  if (n !== rulesSeq || baby?.id !== kid) return;
  rulesSupported = !error; rules = data || [];
  if (rulesSupported && !rules.length) await migratePhoneSettings(kid, n);
}
// One-time move of the old per-phone schedule into the shared rules.
async function migratePhoneSettings(kid, n) {
  let old = null; try { old = JSON.parse(localStorage.getItem(`bc.reminders.${familyId}.${kid}`) || "null"); } catch {}
  if (!old) return;
  const base = "2000-01-01T00:00:00Z", rows = [
    { kind: "feeding", interval_minutes: Math.round((old.feedingHours || 2) * 60), effective_from: base },
    { kind: "diaper", interval_minutes: Math.round((old.diaperHours || 2) * 60), effective_from: base }];
  if (old.changeDate && old.feedingNextHours) rows.push({ kind: "feeding", interval_minutes: Math.round(old.feedingNextHours * 60), effective_from: new Date(old.changeDate + "T00:00:00").toISOString() });
  const { error } = await supabaseClient.from("reminder_rules").insert(rows.map(r => ({ ...r, family_id: familyId, baby_id: kid })));
  if (!error) { localStorage.removeItem(`bc.reminders.${familyId}.${kid}`); const r2 = await supabaseClient.from("reminder_rules").select("*").eq("baby_id", kid).order("effective_from"); if (n === rulesSeq && baby?.id === kid) rules = r2.data || []; }
}
// Old and new names of the same zone (phones in India often report "Asia/Calcutta").
const TZ_ALIAS = { "Asia/Calcutta": "Asia/Kolkata", "Asia/Katmandu": "Asia/Kathmandu", "Asia/Saigon": "Asia/Ho_Chi_Minh", "Asia/Rangoon": "Asia/Yangon", "US/Eastern": "America/New_York", "US/Pacific": "America/Los_Angeles" };
const normTz = z => TZ_ALIAS[z] || z;
const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } };
async function loadMyPrefs() {
  const kid = baby?.id, n = ++prefsSeq; if (!kid) return;
  const { data, error } = await supabaseClient.from("notification_prefs").select("*").eq("user_id", session.user.id).eq("baby_id", kid);
  if (n !== prefsSeq || baby?.id !== kid) return;
  myPrefs = error ? null : (data?.[0] || { enabled: true, feeding: true, diaper: true, tasks: true, medicines: true, vaccines: true, advance_minutes: 10, quiet_start: null, quiet_end: null });
  // Each parent's reminders are worded in their own phone's time zone; keep it current without touching other settings.
  // Saved under the current name (Asia/Kolkata, not Asia/Calcutta) so every database recognises it.
  const tz = deviceTz() && normTz(deviceTz());
  if (!error && tz && data?.[0] && data[0].timezone !== tz) {
    const mine = myPrefs, r = await supabaseClient.from("notification_prefs").update({ timezone: tz }).eq("user_id", session.user.id).eq("baby_id", kid);
    if (!r.error && mine) mine.timezone = tz;
  } else if (!error && tz && !data?.[0] && tz !== "Asia/Kolkata") {
    const row = { user_id: session.user.id, baby_id: kid, family_id: familyId, timezone: tz };
    const mine = myPrefs, r = await supabaseClient.from("notification_prefs").upsert(row, { onConflict: "user_id,baby_id" });
    if (!r.error && mine) mine.timezone = tz;
  }
}
const visibleNote = n => !n.dismissed_at && (!n.snoozed_until || new Date(n.snoozed_until) <= new Date());
const unreadNoticeCount = () => myNotes.filter(n => visibleNote(n) && !n.read_at).length;
let lastBadgeCount = 0;
function noticeBadge() { const n = unreadNoticeCount(); return n ? `<span class="badge" aria-hidden="true">${n > 99 ? "99+" : n}</span>` : ""; }
// Updates every bell: count, spoken label, and a small pop when a new reminder arrives.
function paintBadges() {
  const n = unreadNoticeCount();
  document.querySelectorAll(".bell-badge-slot").forEach(el => {
    el.innerHTML = noticeBadge();
    el.closest("button")?.setAttribute("aria-label", n ? HT("home_notes_unread", { n }) : HT("home_notes"));
    if (n > lastBadgeCount) el.querySelector(".badge")?.classList.add("pop");
  });
  lastBadgeCount = n;
}
// A feed/diaper reminder belongs to one "cycle": the entry it was counted from (key feeding:due:<activity id>).
// Once a newer entry of that kind exists, or the task was done, the reminder is resolved: it is dismissed
// (leaves the inbox and the bell) so old "Feed is due" items don't pile up overnight. "Due soon" is folded into "Due" for the same cycle.
let resolvedNotes = new Set();
async function resolveStaleNotes() {
  resolvedNotes = new Set();
  const open = myNotes.filter(n => !n.dismissed_at);
  const fd = open.filter(n => /^(feeding|diaper):(soon|due):/.test(n.key || "")), tk = open.filter(n => /^task:/.test(n.key || ""));
  // Vaccine reminders clear once that dose is given; appointment reminders once the visit is done, cancelled or over an hour past.
  const vx = open.filter(n => /^vaccine:/.test(n.key || "")), ap = open.filter(n => /^appt:/.test(n.key || ""));
  if (!fd.length && !tk.length && !vx.length && !ap.length) return;
  const [acts, tasks, vaxes, appts] = await Promise.all([
    fd.length ? supabaseClient.from("activities").select("id,kind,occurred_at").eq("baby_id", baby.id).in("kind", ["feeding", "diaper"]).lte("occurred_at", new Date().toISOString()).order("occurred_at", { ascending: false }).limit(40) : { data: [] },
    tk.length ? supabaseClient.from("tasks").select("id,completed_at").in("id", [...new Set(tk.map(n => n.key.split(":")[1]))]) : { data: [] },
    vx.length ? supabaseClient.from("vaccinations").select("*").eq("baby_id", baby.id).in("due_on", [...new Set(vx.map(n => n.key.split(":")[2]))]) : { data: [] },
    ap.length ? supabaseClient.from("appointments").select("id,status,starts_at").in("id", [...new Set(ap.map(n => n.key.split(":")[1]))]) : { data: [] }
  ]);
  if (acts.error || tasks.error) return;
  const vState = Object.fromEntries((vaxes.data || []).map(v => [v.id, v])), aState = Object.fromEntries((appts.data || []).map(a => [a.id, a]));
  // a vaccine reminder (key vaccine:<child>:<due day>:<day sent>) clears once nothing confirmed is still due that day
  if (!vaxes.error) vx.forEach(n => { const due = n.key.split(":")[2]; if (!(vaxes.data || []).some(v => v.due_on === due && v.status === "scheduled" && !isAutoDose(v))) resolvedNotes.add(n.id); });
  if (!appts.error) ap.forEach(n => { const a = aState[n.key.split(":")[1]]; if (a && (a.status !== "scheduled" || new Date(a.starts_at) < Date.now() - 3600000)) resolvedNotes.add(n.id); });
  const latest = {}; (acts.data || []).forEach(a => { if (!latest[a.kind]) latest[a.kind] = a.id; });
  const dueCycles = new Set(fd.filter(n => n.key.includes(":due:")).map(n => n.key.replace(":due:", ":")));
  fd.forEach(n => { const [kind, stage, actId] = n.key.split(":");
    if ((latest[kind] && latest[kind] !== actId) || (stage === "soon" && dueCycles.has(kind + ":" + actId))) resolvedNotes.add(n.id); });
  const taskState = Object.fromEntries((tasks.data || []).map(t => [t.id, t]));
  tk.forEach(n => { const t = taskState[n.key.split(":")[1]]; if (t?.completed_at) resolvedNotes.add(n.id); });
  const ids = [...resolvedNotes];
  if (ids.length) {
    const at = new Date().toISOString(), { error } = await supabaseClient.from("notifications").update({ dismissed_at: at }).in("id", ids).eq("user_id", session.user.id);
    if (!error) myNotes.forEach(n => { if (resolvedNotes.has(n.id)) { n.dismissed_at = at; n.read_at = n.read_at || at; } });
  }
}
// Asks the database to create anything now due for me, then loads my notifications and pops up new ones.
async function refreshNotifications(generate = true) {
  if (!baby || !supabaseClient || !session) return;
  if (generate) await supabaseClient.rpc("generate_reminders");
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data, error } = await supabaseClient.from("notifications").select("*").eq("user_id", session.user.id).gte("created_at", since).order("created_at", { ascending: false }).limit(200);
  notifSupported = !error; if (error) return;
  myNotes = data || [];
  await resolveStaleNotes();
  let shown = []; try { shown = JSON.parse(localStorage.getItem("bc.toasted") || "[]"); } catch {}
  const fresh = myNotes.filter(n => visibleNote(n) && !n.read_at && !resolvedNotes.has(n.id) && !shown.includes(n.id) && Date.now() - new Date(n.snoozed_until || n.created_at) < 15 * 60000);
  if (fresh.length) {
    toast(fresh.length === 1 ? `${fresh[0].title} — ${fresh[0].body || ""}` : HT("notif_fresh_n", { n: fresh.length }), { label: HT("home_view"), run: () => go("notifications") });
    localStorage.setItem("bc.toasted", JSON.stringify([...fresh.map(n => n.id), ...shown].slice(0, 300)));
  }
  paintBadges();
  if (currentTab === "notifications" && !document.getElementById("sheet")) renderNotifications(false);
}
function scheduleLocalReminders() { setTimeout(() => refreshNotifications(), 300); }
async function startReminderEngine() {
  await Promise.all([loadRules(), loadMyPrefs()]);
  flushCareQueue().then(() => Promise.all([loadCareProfile(), loadEver()])).then(() => { if (homeCache) homeCache.sig = ""; if (currentTab === "home" && document.querySelector("#app .since-grid, #app .kb-expect")) refreshSoon(); });   // never over a setup or privacy step
  if (engineTimer) clearInterval(engineTimer);
  refreshNotifications(); engineTimer = setInterval(refreshNotifications, 60000);
  setTimeout(() => syncPush(), 2000);   // make sure the server still has this phone for lock-screen reminders
  if (reminderListenersAdded) return; reminderListenersAdded = true;
  document.addEventListener("visibilitychange", () => { if (!document.hidden && baby) { refreshNotifications(); if (currentTab === "home") renderHome(); } });
  window.addEventListener("focus", () => baby && refreshNotifications());
}

/* --- notification inbox + my settings --- */
async function renderNotifications(reload = true) {
  const vt = viewToken();
  if (reload) await refreshNotifications(false);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  const now = new Date(), active = myNotes.filter(visibleNote), snoozed = myNotes.filter(n => !n.dismissed_at && n.snoozed_until && new Date(n.snoozed_until) > now);
  const icon = k => ({ feeding: "🍼", diaper: "🧷", medicine: "💊", task: "✓", vaccine: "💉" })[k] || "🔔";
  // One short line per reminder: the time that matters (check-up time, last feed), then Snooze and Dismiss.
  // The icon on the left already says what it is, so the title's own emoji is dropped.
  const plainTitle = s => String(s || "").replace(/^(?:\p{Extended_Pictographic}|️|‍|\s)+/u, "");
  const detail = n => {
    let b = String(n.body || "").trim();
    // the row already names the child (audit A-17): a body that starts with (or is just) that name doesn't repeat it
    for (const nm of [familyKids.find(k => k.id === n.baby_id)?.name, baby?.name].filter(Boolean)) {
      if (b.toLowerCase() === nm.toLowerCase()) b = "";
      else if (b.toLowerCase().startsWith(nm.toLowerCase() + " · ")) b = b.slice(nm.length + 3);
    }
    if (/^\d{1,2}:\d{2}\s?[AP]M$/i.test(b)) b = HT("notif_at", { time: b });
    b = b.replace(/^last feed at/i, "Last feed");
    return b ? b.charAt(0).toUpperCase() + b.slice(1) : "";
  };
  const row = n => { const snz = n.snoozed_until && new Date(n.snoozed_until) > now, d = detail(n);
    const tl = esc(plainTitle(n.title));
    return `<div class="list-row note${n.read_at ? " done" : ""}${resolvedNotes.has(n.id) ? " resolved" : ""}" data-id="${n.id}"><span class="t-icon tone-${({ feeding: "pink", diaper: "blue", medicine: "peach", vaccine: "lilac" })[n.kind] || "mint"}" aria-hidden="true">${icon(n.kind)}</span>
    <span class="t-body tap" onclick="openNote('${n.id}')"><strong>${tl}</strong><small>${manyKids() && n.baby_id ? `<b class="note-kid">${esc(familyKids.find(k => k.id === n.baby_id)?.name || "")}</b> · ` : ""}${esc(snz ? HT("notif_snoozed_until", { time: fmt(n.snoozed_until) }) : d || fmt(n.created_at))}${n.silent ? " · " + HT("notif_quiet") : ""}</small>
      <span class="row-actions"><button class="text-link" onclick="event.stopPropagation();snoozeChoice(this)" aria-label="${HT("notif_snooze_for", { title: tl })}">${HT("notif_snooze")}</button><span class="snooze-opts" hidden><button class="text-link" onclick="event.stopPropagation();snoozeNote('${n.id}',15)">${HT("notif_15")}</button><button class="text-link" onclick="event.stopPropagation();snoozeNote('${n.id}',60)">${HT("notif_60")}</button></span><button class="text-link muted" onclick="event.stopPropagation();dismissNote('${n.id}')" aria-label="${HT("notif_dismiss_for", { title: tl })}">${HT("notif_dismiss")}</button></span></span>${n.read_at ? "" : `<span class="dot" role="img" aria-label="${esc(HT("notif_unread"))}"></span>`}</div>`; };
  app.innerHTML = shell(`<div class="kb-notif">${pageHead(HT("notif_title"), "", "goBack()")}
    ${!notifSupported ? `<div class="notice">${HT("notif_need_db")}</div>` : ""}
    <div class="section-head"><h2>${HT("notif_inbox")}</h2>${active.some(n => !n.read_at) ? `<button class="text-link" onclick="markNoticesRead()">${HT("notif_mark_read")}</button>` : ""}</div>
    <section class="list">${active.length ? active.map(row).join("") : `<div class="empty small kb-empty"><img class="kb-state empty-boo empty-sleepy" src="${KB_STATE("sleepy")}" alt="" loading="lazy">${HT("notif_empty")}</div>`}</section>
    ${snoozed.length ? fold("snoozed", HT("notif_snoozed_n", { n: snoozed.length }), `<section class="list">${snoozed.map(row).join("")}</section>`, { icon: "😴", tone: "lilac" }) : ""}
    ${notifSettingsHTML()}</div>`);
  paintPushStatus();
  if (pendingNoteId) { const id = pendingNoteId; pendingNoteId = null; if (myNotes.some(n => n.id === id)) openNote(id); }
}
window.openNote = async id => {
  const n = myNotes.find(x => x.id === id); if (!n) return;
  await supabaseClient.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  // CS-13: a reminder for a child no longer in this person's care says so; it never opens a form for the child on screen
  if (n.baby_id && !familyKids.some(k => k.id === n.baby_id)) { toast(HT("notif_kid_gone"), 7000); return; }
  // A reminder about another child opens that child first (twins: never log against the wrong one).
  if (n.baby_id && n.baby_id !== baby?.id && familyKids.some(k => k.id === n.baby_id)) { if (currentTab === "log") return; await switchChild(n.baby_id); }
  if (n.kind === "feeding" || n.kind === "diaper") return quickLog(n.kind);
  if (n.kind === "report") { sumPeriod = "week"; sumOffset = 0; return go("summary"); }
  if (n.kind === "appointment") { careTab = "visits"; return go("health"); }
  if (n.kind === "vaccine") careTab = "vaccines";
  go(n.kind === "vaccine" ? "health" : "tasks");
};
// "Snooze" opens its two choices in place (15 min, 1 hour).
window.snoozeChoice = btn => { const o = btn.nextElementSibling; btn.hidden = true; if (o) o.hidden = false; };
window.snoozeNote = async (id, mins) => {
  const until = new Date(Date.now() + mins * 60000).toISOString();
  const { error } = await supabaseClient.from("notifications").update({ snoozed_until: until, pushed_at: null, read_at: null }).eq("id", id);
  if (error) { toast(error.message); return; } toast(HT(mins >= 60 ? "notif_snoozed_60" : "notif_snoozed_15")); renderNotifications();
};
window.dismissNote = async id => {
  const { error } = await supabaseClient.from("notifications").update({ dismissed_at: new Date().toISOString() }).eq("id", id);
  if (error) { toast(error.message); return; } renderNotifications();
};
window.markNoticesRead = async () => {
  const ids = myNotes.filter(n => visibleNote(n) && !n.read_at).map(n => n.id);
  if (ids.length) await supabaseClient.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
  renderNotifications();
};
function notifSettingsHTML() {
  const p = myPrefs || {}, t = v => v === false ? "" : "checked";
  const on = p.enabled !== false, kinds = [["feeding", "🍼"], ["diaper", "🧷"], ["medicines", "💊"], ["tasks", "✓"], ["vaccines", "💉"], ["appointments", "📅"], ["weekly_report", "📊"]];
  const nOn = kinds.filter(([k]) => p[k] !== false).length;
  // Settings rows keep line icons (hybrid rule: no 3D objects in settings).
  return fold("notif-settings", HT("notif_settings"), `<div class="notif-settings">
    <label class="toggle-row" for="np-enabled"><span><strong>${HT("notif_on")}</strong><small>${HT("notif_on_help")}</small></span><input id="np-enabled" type="checkbox" ${t(p.enabled)}></label>
    <div class="np-kinds" role="group" aria-label="${esc(HT("notif_kinds_label"))}">${kinds.map(([k, i]) => `<label class="np-kind" for="np-${k}"><input id="np-${k}" type="checkbox" ${t(p[k])}> <span aria-hidden="true">${i}</span> <span>${HT("notif_k_" + k)}</span></label>`).join("")}</div>
    ${chips("np-adv", HT("notif_ahead"), [["0", HT("notif_ahead_0")], ...[5, 10, 15, 30].map(n => [String(n), HT("notif_ahead_n", { n })])], { value: String(p.advance_minutes ?? 10) })}
    <div class="row"><div class="field"><label for="np-qs">${HT("notif_quiet_from")} <em>${HT("notif_optional")}</em></label><input id="np-qs" type="time" value="${esc((p.quiet_start || "").slice(0, 5))}"></div><div class="field"><label for="np-qe">${HT("notif_quiet_until")}</label><input id="np-qe" type="time" value="${esc((p.quiet_end || "").slice(0, 5))}"></div></div>
    <p class="small muted">${HT("notif_quiet_help")}</p>
    <button class="primary wide" onclick="saveNotifPrefs()">${HT("notif_save")}</button></div>`, { icon: "🔔", tone: "peach", sub: on ? HT("notif_settings_on", { n: nOn, total: kinds.length }) : HT("notif_settings_off") })
    + fold("push", HT("notif_push"), `<div class="push-box"><small id="push-status" aria-live="polite">${HT("notif_push_checking")}</small><div id="push-actions"></div></div>`, { icon: "📱", tone: "blue", sub: HT("notif_push_sub") });
}
window.saveNotifPrefs = async () => {
  const v = id => document.getElementById(id), row = { user_id: session.user.id, baby_id: kidFor(bindChild()), family_id: familyId, enabled: v("np-enabled").checked,
    feeding: v("np-feeding").checked, diaper: v("np-diaper").checked, medicines: v("np-medicines").checked, tasks: v("np-tasks").checked, vaccines: v("np-vaccines").checked,
    ...(v("np-appointments") ? { appointments: v("np-appointments").checked } : {}), ...(v("np-weekly_report") ? { weekly_report: v("np-weekly_report").checked } : {}),
    advance_minutes: Number(v("np-adv").value || 10), quiet_start: v("np-qs").value || null, quiet_end: v("np-qe").value || null,
    timezone: normTz(deviceTz() || "Asia/Kolkata"), updated_at: new Date().toISOString() };
  if ((row.quiet_start && !row.quiet_end) || (!row.quiet_start && row.quiet_end)) { toast(HT("notif_quiet_both")); return; }
  const { error } = await supabaseClient.from("notification_prefs").upsert(row, { onConflict: "user_id,baby_id" });
  if (error) { toast(error.message); return; } myPrefs = row; toast(HT("notif_saved")); renderNotifications();
};

/* --- lock-screen push --- */
const b64ToBytes = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const pushCapable = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
async function currentSubscription() { try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch { return null; } }
const sameKey = (a, b) => { if (!a || !b) return true; const x = new Uint8Array(a), y = new Uint8Array(b); return x.length === y.length && x.every((v, i) => v === y[i]); };
/* Moving address (docs/kangaboo/ops/DOMAINS-AND-MIGRATION.md §3a): each subscription says which app address made it
   (app_host) and which install (install_id: a random id kept per address on this phone; it identifies nothing and
   can't be read from another address). The move banner opens the new address with #handoff=<old install id>; the
   new address records it as replaces_install, the push function then stops sending to the old one, and the old
   address unsubscribes itself the next time it opens. */
const installId = () => { try { let v = localStorage.getItem("bc.install"); if (!/^[0-9a-f-]{36}$/.test(v || "")) { v = newId(); localStorage.setItem("bc.install", v); } return v; } catch { return null; } };
{ const h = /^#handoff=([0-9a-f-]{36})$/.exec(location.hash); if (h) { try { localStorage.setItem("bc.replaces", h[1]); } catch { } history.replaceState(null, "", location.pathname + location.search); } }
const pushFlag = () => `kb.push.${session?.user?.id || "x"}`;   // this person turned lock-screen reminders on, on this phone
const saveSubscription = async sub => { const j = sub.toJSON();
  const base = { user_id: session.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) };
  let rep = null; try { rep = localStorage.getItem("bc.replaces"); } catch { }
  const res = await supabaseClient.from("push_subscriptions").upsert({ ...base, app_host: location.host || null, install_id: installId(), replaces_install: rep || null, updated_at: new Date().toISOString() }, { onConflict: "endpoint" });
  // a server without the address columns yet: register the basic way
  return res.error && /app_host|install_id|replaces_install|updated_at|column/i.test(res.error.message || "") ? supabaseClient.from("push_subscriptions").upsert(base, { onConflict: "endpoint" }) : res; };
// This phone's registration still belongs to someone else's account (they didn't log out here, e.g. their sign-in
// expired): row-level security refuses to hand it over. A fresh registration gets a new address; the old one is
// refused by Apple/Google at the next send and the server deletes it, so the other account's reminders stop here.
const takenByOther = e => e && (e.code === "42501" || /row-level security|permission denied/i.test(e.message || ""));
async function freshSubscription(sub, key) {
  try { await sub?.unsubscribe(); } catch { }
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}
// The old address, after the same phone confirmed reminders on the new one: stop here so nothing arrives twice.
async function retireIfReplaced(sub) {
  const me = installId(); if (!me || !sub) return false;
  const { data, error } = await supabaseClient.from("push_subscriptions").select("app_host,replaces_install").eq("replaces_install", me);
  const by = !error && (data || []).find(r => r.app_host && r.app_host !== location.host);
  if (!by) return false;
  try { await supabaseClient.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); } catch { }
  try { localStorage.setItem("bc.pushMoved", by.app_host); localStorage.removeItem(pushFlag()); } catch { }
  return true;
}
// Keeps this phone registered with the server. The phone can believe notifications are on while the server has
// dropped it (Apple said the old registration expired) or the server's key changed: then nothing arrives.
// Runs when the app opens and on the Notifications screen; re-registers quietly when needed.
let pushSynced = false;
async function syncPush(force = false) {
  if ((pushSynced && !force) || !pushCapable() || Notification.permission !== "granted" || isOffline()) return null;
  let sub = await currentSubscription(), wasOn = false; try { wasOn = localStorage.getItem(pushFlag()) === "1"; } catch { }
  // Log out stops this person's lock-screen reminders on this phone; when the same person signs in again they come back.
  if (!sub && !wasOn) return null;
  try {
    if (sub && await retireIfReplaced(sub)) return null;
    const { data } = await supabaseClient.functions.invoke("push", { method: "GET" });
    const key = data?.publicKey ? b64ToBytes(data.publicKey) : null;
    if (!sub) { if (!key) return null; sub = await freshSubscription(null, key); }
    else if (key && !sameKey(sub.options?.applicationServerKey, key)) sub = await freshSubscription(sub, key);   // the server's key changed: register again with the new one
    let { error } = await saveSubscription(sub);
    if (takenByOther(error) && key) { sub = await freshSubscription(sub, key); ({ error } = await saveSubscription(sub)); }
    if (!error) { pushSynced = true; try { localStorage.setItem(pushFlag(), "1"); } catch { } }
    return sub;
  } catch { return null; }
}
const pushMovedTo = () => { try { return localStorage.getItem("bc.pushMoved"); } catch { return null; } };
let pushPaint = 0, pushTestHTML = "";   // the last test result survives the panel being redrawn
async function paintPushStatus() {
  const st = document.getElementById("push-status"), act = document.getElementById("push-actions"); if (!st) return;
  const token = ++pushPaint;
  if (!pushCapable() || (isIOS() && !isStandalone())) {
    st.textContent = HT(isIOS() ? "notif_push_ios" : "notif_push_unsupported");
    act.innerHTML = ""; return;
  }
  const sub = Notification.permission === "granted" ? (await syncPush(true)) || await currentSubscription() : await currentSubscription();
  if (token !== pushPaint || !document.getElementById("push-status")) return;   // a newer redraw took over
  if (sub && Notification.permission === "granted") {
    st.textContent = HT("notif_push_on");
    act.innerHTML = `<button class="secondary small-btn" onclick="testPush()">${HT("notif_push_test")}</button><button class="text-link muted" onclick="disablePush()">${HT("notif_push_off_btn")}</button>
      <label class="check-row push-hide"><input type="checkbox" id="push-details"${pushDetailsShown() ? " checked" : ""} onchange="setPushDetails(this.checked)"> <span>${HT("notif_show_details")}<small class="muted">${HT("notif_show_details_help")}</small></span></label>`;
    const q = myPrefs?.quiet_start && myPrefs?.quiet_end ? `<p class="small muted push-note">${HT("notif_push_quiet", { from: esc(myPrefs.quiet_start.slice(0, 5)), to: esc(myPrefs.quiet_end.slice(0, 5)) })}</p>` : "";
    act.insertAdjacentHTML("beforeend", q + `<div id="push-test" class="push-test" aria-live="polite">${pushTestHTML}</div>`);
  }
  else if (Notification.permission === "denied") { st.textContent = HT("notif_push_blocked"); act.innerHTML = ""; }
  else if (pushMovedTo()) { st.textContent = HT("notif_push_moved", { host: pushMovedTo() }); act.innerHTML = `<button class="secondary small-btn" onclick="enablePush()">${HT("notif_push_turn_on")}</button>`; }
  else { st.textContent = HT("notif_push_pitch"); act.innerHTML = `<button class="primary small-btn" onclick="enablePush()">${HT("notif_push_turn_on")}</button>`; }
}
window.enablePush = async () => {
  try {
    const { data } = await supabaseClient.functions.invoke("push", { method: "GET" });
    if (!data?.publicKey) { toast(HT("notif_push_setup")); return; }
    if (await Notification.requestPermission() !== "granted") { toast(HT("notif_push_denied")); paintPushStatus(); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub.options?.applicationServerKey, b64ToBytes(data.publicKey))) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(data.publicKey) });
    let { error } = await saveSubscription(sub);
    if (takenByOther(error)) { sub = await freshSubscription(sub, b64ToBytes(data.publicKey)); ({ error } = await saveSubscription(sub)); }
    if (error) { toast(error.message); return; }
    pushSynced = true; try { localStorage.setItem(pushFlag(), "1"); localStorage.removeItem("bc.pushMoved"); } catch { }
    toast(HT("notif_push_enabled")); paintPushStatus();
  } catch (e) { toast(HT("notif_push_fail", { why: e.message || e })); }
};
// Sends a test notification to this parent's phones now and explains the answer in plain words.
const PUSH_REASON = {
  BadJwtToken: "the server's notification key doesn't match this phone's registration",
  VapidPkHashMismatch: "the server's notification key doesn't match this phone's registration",
  ExpiredSubscription: "this phone's registration has expired", Unregistered: "this phone's registration has expired",
  BadDeviceToken: "this phone's registration isn't valid any more", TooManyRequests: "Apple is busy right now",
  PayloadTooLarge: "the message was too large", BadExpirationDate: "the message settings were refused"
};
window.testPush = async () => {
  const show = html => { pushTestHTML = html; const el = document.getElementById("push-test"); if (el) el.innerHTML = html; };
  const out = { set textContent(t) { show(esc(t)); }, set innerHTML(h) { show(h); } };
  if (!document.getElementById("push-test")) return;
  if (isOffline()) { out.textContent = NEEDS_NET; return; }
  out.textContent = HT("notif_push_sending");
  await syncPush(true);
  const mine = (await currentSubscription())?.endpoint;
  const { data, error } = await supabaseClient.functions.invoke("push", { method: "POST", body: { action: "test" } });
  if (error || data?.error) { out.textContent = data?.error === "not_configured" ? "Lock-screen notifications aren't set up on the server yet." : `Couldn't reach the notification server (${esc(error?.message || data?.error)}). Try again in a minute.`; return; }
  const res = data?.results || [], here = res.find(r => r.endpoint === mine);
  if (!res.length) { out.innerHTML = "The server has no phone registered for you. Tap <b>Turn off on this phone</b>, then <b>Turn on</b> again."; return; }
  if (here?.ok || (!here && res.some(r => r.ok))) {
    out.innerHTML = `Sent ✓ It should appear within a few seconds${document.visibilityState === "visible" ? " (lock the phone or go to the Home Screen to see it)" : ""}.<br><small>Nothing came? On the iPhone: Settings → Notifications → <b>Kangabooh</b> → Allow Notifications and Lock Screen on, and check that Focus / Do Not Disturb is off.</small>`;
    return;
  }
  const r = here || res[0], why = PUSH_REASON[r.reason] || r.reason || `error ${r.status}`;
  out.innerHTML = `${r.service?.includes("apple") ? "Apple" : "The push service"} refused it: ${esc(why)}${r.status ? ` (${r.status})` : ""}.<br><small>${r.status === 404 || r.status === 410 || /registration/.test(why) ? "Tap <b>Turn off on this phone</b>, then <b>Turn on</b> again." : "Please send this message to the developer."}</small>`;
};
window.disablePush = async () => {
  const sub = await currentSubscription();
  if (sub) { await supabaseClient.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); }
  try { localStorage.removeItem(pushFlag()); } catch { }
  toast(HT("notif_push_disabled")); paintPushStatus();
};
// Lock-screen privacy (D-036, per person, saved on the server so it applies to every phone). PRIVATE BY DEFAULT: reminders
// show only "Kangabooh · You have a reminder" on the lock screen, without the child's name, medicine or health detail.
// A person may opt in to details here (profiles.show_push_details = true). The push function shows details only when
// show_push_details is true and the older hide_push_details is not, so this writes both. The in-app list always has details.
const pushDetailsShown = () => { const p = profiles[session?.user?.id]; return p?.show_push_details === true && p?.hide_push_details !== true; };
window.setPushDetails = async on => {
  const change = { show_push_details: !!on, hide_push_details: !on };
  const { error } = await supabaseClient.from("profiles").update(change).eq("user_id", session.user.id);
  if (error) { toast(isNetworkError(error) ? NEEDS_NET : HT("notif_hide_needs_update")); paintPushStatus(); return; }
  if (profiles[session.user.id]) Object.assign(profiles[session.user.id], change); savePhoneCopy();
  toast(HT(on ? "notif_show_on" : "notif_show_off"));
};

/* ---------- numbers from logs ---------- */
function minutesFrom(details) {
  const m = String(details || "").match(/Duration:\s*(\d+(?:\.\d+)?)\+?\s*(min|hour|hours)/i);
  return m ? Number(m[1]) * (m[2].toLowerCase().startsWith("hour") ? 60 : 1) : 0;
}
const mlFrom = d => Number((String(d || "").match(/Amount:\s*(\d+(?:\.\d+)?)\s*ml/i) || [])[1] || 0);
// Per-day totals for `days` days ending today (oldest first).
function dailySummary(acts, days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = startOfDay(new Date()); d.setDate(d.getDate() - i); const next = new Date(d); next.setDate(next.getDate() + 1);
    const day = acts.filter(a => !a.in_progress && new Date(a.occurred_at) >= d && new Date(a.occurred_at) < next);
    const feeds = day.filter(a => a.kind === "feeding"), diapers = day.filter(a => a.kind === "diaper"), sleeps = day.filter(a => a.kind === "sleep");
    out.push({
      date: d, feeds: feedCount(feeds), ml: feeds.reduce((s, a) => s + mlOf(a), 0),
      breastMin: feeds.filter(a => a.title === "Breastfeeding").reduce((s, a) => s + minOf(a), 0),
      sleepMin: sleeps.reduce((s, a) => s + minOf(a), 0), sleeps: sleeps.length,
      wet: diapers.filter(a => /wet/i.test(a.title)).length, poop: diapers.filter(a => /poop/i.test(a.title)).length,
      meds: day.filter(a => a.kind === "medicine" && /Given/.test(a.details || "")).length,
      logged: day.length > 0
    });
  }
  return out;
}
// Shared by Home and Routine so their totals always agree.
const isWet = a => a.data?.pee ?? /wet/i.test(a.title || ""), isDirty = a => a.data?.poop ?? /poop/i.test(a.title || "");
function dailySummaryFor(acts, now = Date.now()) {
  const d = acts.filter(a => !a.in_progress), feeds = d.filter(a => a.kind === "feeding"), di = d.filter(a => a.kind === "diaper");
  const running = acts.filter(a => a.in_progress && a.kind === "sleep").reduce((s, a) => s + Math.max(0, Math.round((now - new Date(a.occurred_at)) / 60000)), 0);
  return { feeds: feedCount(feeds), ml: feeds.reduce((s, a) => s + mlOf(a), 0), sleepMin: d.filter(a => a.kind === "sleep").reduce((s, a) => s + minOf(a), 0) + running,
    wet: di.filter(isWet).length, poop: di.filter(isDirty).length, diapers: di.length, meds: d.filter(a => a.kind === "medicine").length };
}
const hrs = m => m ? (Math.round(m / 6) / 10) + HT("sh_h_unit") : "—";
// Average per day, counting only days with at least one log (so a new app isn't diluted by empty days).
// Averages of things you count (feeds, diapers, doses) are shown as whole numbers; under 1 a day reads "<1".
const avgN = v => v > 0 && v < 1 ? "&lt;1" : String(Math.round(v));
function dayAvg(rows, k) { const d = rows.filter(r => r.logged); return d.length ? d.reduce((s, r) => s + r[k], 0) / d.length : 0; }
function summaryTable(rows) {
  const dl = d => d.toLocaleDateString(DL(), { weekday: "short", day: "numeric" });
  const breast = rows.some(r => r.breastMin);
  return `<div class="table-wrap"><table class="sum-table"><thead><tr><th>${HT("summary_th_day")}</th><th>${HT("summary_th_feeds")}</th><th>${HT("summary_th_bottle")}</th>${breast ? `<th>${HT("summary_th_breast")}</th>` : ""}<th>${HT("summary_th_sleep")}</th><th>${HT("summary_th_wet_poop")}</th></tr></thead><tbody>
    ${rows.slice().reverse().map(r => `<tr class="${r.logged ? "" : "empty-day"}"><td>${dl(r.date)}</td><td>${r.feeds || "—"}</td><td>${r.ml ? r.ml + " ml" : "—"}</td>${breast ? `<td>${r.breastMin ? HT("summary_min_short", { n: r.breastMin }) : "—"}</td>` : ""}<td>${hrs(r.sleepMin)}</td><td>${r.wet || r.poop ? `${r.wet} / ${r.poop}` : "—"}</td></tr>`).join("")}
  </tbody></table></div>`;
}

/* ---------- Phase 4: milestones, first words, play ideas, foods ---------- */
const DOMAINS = { movement: ["🏃", "Movement"], thinking: ["🧠", "Thinking & learning"], talking: ["🗣️", "Talking"], social: ["🤗", "Social & feelings"], other: ["⭐", "Your own"] };
// [age in months most children reach it, domain, key, title] — a gentle guide, not a test.
const MILESTONES = [
  [2, "social", "s2_calms", "Calms down when spoken to or picked up"], [2, "social", "s2_smile", "Smiles when you talk or smile"], [2, "talking", "t2_coo", "Makes sounds other than crying"], [2, "thinking", "c2_watch", "Watches you as you move"], [2, "movement", "m2_head", "Holds head up during tummy time"],
  [4, "social", "s4_smile", "Smiles on their own to get your attention"], [4, "talking", "t4_coo", "Coos back when you talk"], [4, "thinking", "c4_hands", "Looks at their hands with interest"], [4, "movement", "m4_head", "Holds head steady when held"], [4, "movement", "m4_push", "Pushes up onto elbows on tummy"], [4, "movement", "m4_mouth", "Brings hands to mouth"],
  [6, "social", "s6_familiar", "Knows familiar people"], [6, "social", "s6_laugh", "Laughs"], [6, "talking", "t6_squeal", "Squeals and takes turns making sounds"], [6, "thinking", "c6_reach", "Reaches to grab a toy"], [6, "movement", "m6_roll", "Rolls from tummy to back"], [6, "movement", "m6_lean", "Leans on hands when sitting"],
  [9, "social", "s9_shy", "Is shy or clingy with strangers"], [9, "social", "s9_leave", "Reacts when you leave"], [9, "talking", "t9_babble", "Babbles “mamama”, “bababa”"], [9, "thinking", "c9_look", "Looks for a toy that's dropped out of sight"], [9, "thinking", "c9_bang", "Bangs two things together"], [9, "movement", "m9_sit", "Sits without support"], [9, "movement", "m9_getsit", "Gets into sitting by themselves"],
  [12, "social", "s12_games", "Plays games like pat-a-cake"], [12, "talking", "t12_wave", "Waves bye-bye"], [12, "talking", "t12_mama", "Calls a parent “mama”, “dada” or a special name"], [12, "thinking", "c12_container", "Puts things into a container"], [12, "movement", "m12_stand", "Pulls up to stand"], [12, "movement", "m12_cruise", "Walks holding on to furniture"], [12, "movement", "m12_pincer", "Picks up small things with thumb and finger"],
  [15, "social", "s15_show", "Shows you a toy they like"], [15, "talking", "t15_words", "Says one or two words besides mama/dada"], [15, "thinking", "c15_use", "Uses things the right way, like a cup or phone"], [15, "movement", "m15_steps", "Takes a few steps on their own"],
  [18, "social", "s18_explore", "Wanders off but checks you're close"], [18, "talking", "t18_3words", "Says three or more words"], [18, "thinking", "c18_copy", "Copies you doing chores"], [18, "movement", "m18_walk", "Walks without holding on"], [18, "movement", "m18_feed", "Feeds themselves with fingers, drinks from a cup"],
  [24, "social", "s24_notice", "Notices when others are hurt or upset"], [24, "talking", "t24_point", "Points to things in a book when asked"], [24, "talking", "t24_two", "Puts two words together, like “more milk”"], [24, "thinking", "c24_hands", "Holds something in one hand while using the other"], [24, "movement", "m24_kick", "Kicks a ball"], [24, "movement", "m24_run", "Runs"],
  [30, "social", "s30_play", "Plays next to, and sometimes with, other children"], [30, "talking", "t30_50", "Says about 50 words"], [30, "thinking", "c30_pretend", "Pretends, like feeding a doll"], [30, "movement", "m30_jump", "Jumps with both feet"],
  [36, "social", "s36_calm", "Settles within 10 minutes after you leave"], [36, "talking", "t36_convo", "Has a back-and-forth conversation"], [36, "thinking", "c36_circle", "Draws a circle when shown how"], [36, "movement", "m36_fork", "Uses a fork"], [36, "movement", "m36_dress", "Puts on some clothes by themselves"],
  [48, "social", "s48_comfort", "Comforts others who are hurt or sad"], [48, "talking", "t48_sent", "Says sentences of four or more words"], [48, "thinking", "c48_colours", "Names a few colours"], [48, "movement", "m48_catch", "Catches a large ball most of the time"],
  [60, "social", "s60_turns", "Takes turns when playing games"], [60, "talking", "t60_story", "Tells a story with at least two events"], [60, "thinking", "c60_count", "Counts to 10"], [60, "movement", "m60_hop", "Hops on one foot"], [60, "movement", "m60_buttons", "Does up some buttons"]
];
const MS_BY_KEY = Object.fromEntries(MILESTONES.map(([m, d, k, t]) => [k, { months: m, domain: d, key: k, title: t }]));
const MS_AGES = [...new Set(MILESTONES.map(m => m[0]))];
// Simple ways to encourage each area, shown in a milestone's details.
const MS_HELP = { movement: "Give plenty of floor time on a safe, flat surface, and put toys just out of reach so they move to get them.", thinking: "Offer a few safe things to explore, and play hide-and-find games. Let them try before you help.",
  talking: "Talk about what you're doing, name things they look at, and pause so they can answer with sounds or words.", social: "Lots of face-to-face time, copying each other's expressions, and calm, predictable routines.", other: "" };
// HELD (30 Nov 2026): this age-norm copy ("Most children (about 3 in 4) do this by around N months") and the old
// "Around N months" groups have no source, so they are not shown anywhere until a qualified review approves a sourced
// version. The ages in MILESTONES now only order the list and decide how much of it is open at first.
const msWindow = m => { const i = MS_AGES.indexOf(m), prev = i > 0 ? MS_AGES[i - 1] : 0;
  return `Most children (about 3 in 4) do this by around ${msAgeLabel(m)}. Many start between ${!prev ? "birth" : prev < 24 && m < 24 ? String(prev) : msAgeLabel(prev)} and ${msAgeLabel(m)}, and some a little later.`; };
const msAgeLabel = m => m < 24 ? `${m} months` : m % 12 ? `${Math.floor(m / 12)}½ years` : `${m / 12} years`;
let msDomain = "all", msShowLater = false, msRows = {}, wordsById = {};
/* Growth and Memories screens (Kangabooh look). The shell and the sheets carry the language actually shown; content that
   is still English on purpose (developmental and safety copy held for a qualified review, or the family's own words)
   marks itself lang="en". */
const gmMark = cls => { const s = app.querySelector(".shell"); if (s) { s.classList.add(cls); s.lang = window.I18N?.lang || "en"; } };
const gmSheetLang = () => { const s = document.querySelector("#sheet .sheet"); if (s) s.lang = window.I18N?.lang || "en"; };
const MS_AREAS = ["movement", "thinking", "talking", "social"];
const msDomainName = d => HT("growth_dom_" + d);
async function renderMilestones() {
  const vt = viewToken();
  const [{ data, error }, { data: words, error: wErr }] = await Promise.all([
    supabaseClient.from("baby_milestones").select("*").eq("baby_id", baby.id).order("achieved_on", { ascending: false }),
    supabaseClient.from("baby_words").select("*").eq("baby_id", baby.id).order("first_said_on", { ascending: true })
  ]);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (error) { app.innerHTML = shell(growthHead() + `<div class="notice">${HT("growth_ms_needs_update")}</div>`); gmMark("scr-growth"); return; }
  msRows = Object.fromEntries((data || []).map(r => [r.milestone_key, r]));
  wordsById = Object.fromEntries((words || []).map(w => [w.id, w]));
  const age = ageMonths(new Date()), nextAge = MS_AGES.find(m => m > age) || 60, show = d => msDomain === "all" || d === msDomain, open = m => msShowLater || m <= nextAge;
  const reachedOn = r => HT("growth_ms_reached_on", { date: dshort(r.achieved_on + "T12:00:00"), age: esc(ageAt(r.achieved_on + "T12:00:00")) });
  // Built-in titles are developmental copy (English until reviewed); your own milestones are the family's words.
  const row = (key, title, r, held) => `<button class="ms-row${r ? " done" : ""}" onclick="openMilestone('${esc(key)}')"><span class="ms-check" aria-hidden="true">${r ? "✓" : ""}</span><span class="t-body"><strong${held ? ' lang="en"' : ""}>${esc(title)}</strong>${r ? `<small>${reachedOn(r)}</small>` : ""}</span><span class="chev" aria-hidden="true">${SVG.right}</span></button>`;
  // Grouped by area, never by age: no "usual age" is claimed. Each area lists its skills in the order they often come.
  // For older children, much earlier skills that weren't ticked fold away ("Earlier skills"), so a toddler's list never
  // reads as a row of missed baby milestones. Nothing is claimed about ages; the fold opens with one tap.
  const early = x => !msRows[x[2]] && x[0] <= (window.GJ ? GJ.earlierCutoff(age) : age - 6);
  const areas = MS_AREAS.filter(show).map(d => {
    const items = MILESTONES.filter(x => x[1] === d && open(x[0])); if (!items.length) return "";
    const done = items.filter(x => msRows[x[2]]).length;
    return `<section class="ms-group dom-${d}"><h3><span class="ms-area"><span class="ms-dot" aria-hidden="true">${DOMAINS[d][0]}</span>${msDomainName(d)}</span><small>${HT("growth_ms_count", { n: done, total: items.length })}</small></h3><div class="list">${items.filter(x => !early(x)).map(([, , k, t]) => row(k, t, msRows[k], true)).join("")}</div>${items.some(early) ? `<details class="ms-earlier"><summary>${HT("growth_ms_earlier", { n: items.filter(early).length })}</summary><div class="list">${items.filter(early).map(([, , k, t]) => row(k, t, msRows[k], true)).join("")}</div></details>` : ""}</section>`;
  }).join("");
  const own = (data || []).filter(r => !MS_BY_KEY[r.milestone_key] && show(r.domain));
  const ticked = MILESTONES.filter(x => msRows[x[2]]).length, more = !msShowLater && MILESTONES.some(x => x[0] > nextAge && show(x[1]));
  const domainChips = [["all", HT("growth_ms_all")], ...MS_AREAS.map(k => [k, `${DOMAINS[k][0]} ${HT("growth_dom_short_" + k)}`])];
  app.innerHTML = shell(growthHead() + `
    <div class="card ms-intro compact">
      <div class="ms-ring"><b>${ticked}</b><small>${HT("growth_ms_ticked_word")}</small></div>
      <div class="ms-intro-text"><strong>${esc(baby.name)} · ${esc(ageText())}</strong><small>${HT("growth_ms_pace")}</small>
        <details class="ms-about"><summary>${HT("growth_ms_about_title")}</summary><p class="small muted">${HT("growth_ms_about_body", { name: esc(baby.name), g: baby.gender === "girl" ? "f" : "" })}</p></details></div>
      ${kbObj("growth", "ms-obj", 56)}</div>
    ${age >= 6 || (words || []).length ? wordsCardHTML(words || [], wErr) : ""}
    <div class="chips ms-domains" role="group" aria-label="${esc(HT("growth_ms_filter_label"))}">${domainChips.map(([k, l]) => `<button class="chip small-chip${msDomain === k ? " on" : ""}" aria-pressed="${msDomain === k}" onclick="setMsDomain('${k}')">${l}</button>`).join("")}</div>
    ${areas}
    ${more ? `<button class="secondary wide ms-more" onclick="msShowLater=true;renderApp()">${HT("growth_ms_show_all")}</button>` : ""}
    <div class="section-head"><h2>⭐ ${HT("growth_ms_own")}</h2><button class="text-link" onclick="openMilestone()">${HT("growth_add")}</button></div>
    <section class="list ms-own">${own.length ? own.map(r => row(r.milestone_key, r.title, r, false)).join("") : `<div class="empty small">${HT("growth_ms_own_empty")}</div>`}</section>`);
  gmMark("scr-growth");
}
window.setMsDomain = d => { msDomain = d; renderApp(); };
window.openMilestone = key => {
  const r = key ? msRows[key] : null, def = key ? MS_BY_KEY[key] : null, isNew = !r;
  const title = def?.title || r?.title || "", fromMemory = key && key.startsWith("memory:");
  openSheet(`<div class="sheet-head ms-sheet-head">${kbObj("growth", "ms-sheet-obj", 44)}<h2${def ? ' lang="en"' : ""}>${key ? esc(title) : HT("growth_ms_add_title")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("growth_close"))}">×</button></div>
    ${def ? `<div class="ms-detail"><p><span class="kind-badge idea-${def.domain}">${DOMAINS[def.domain][0]} ${msDomainName(def.domain)}</span></p>
      <p class="small ms-pace">${HT("growth_ms_pace_short")}</p>
      ${MS_HELP[def.domain] ? `<p class="small"><b>${HT("growth_ms_ways")}</b> <span lang="en">${esc(MS_HELP[def.domain])}</span></p>` : ""}
      ${r ? `<p class="small">${HT("growth_ms_reached_full", { date: dshort(r.achieved_on + "T12:00:00"), age: esc(ageAt(r.achieved_on + "T12:00:00")) })}</p>` : ""}</div>` : ""}
    ${!def ? `<div class="field"><label for="ms-title">${HT("growth_ms_what")}</label><input id="ms-title" value="${esc(title)}" placeholder="${esc(HT("growth_ms_what_ph"))}"></div>${chips("ms-domain", HT("growth_ms_area"), Object.entries(DOMAINS).map(([k, v]) => [k, v[0] + " " + msDomainName(k)]), { value: r?.domain || "other" })}` : ""}
    <div class="field"><label for="ms-date">${HT(isNew ? "growth_ms_when" : "growth_ms_reached_on_label")}</label><input id="ms-date" type="date" min="${esc(baby.date_of_birth || "")}" max="${localDate(new Date())}" value="${r?.achieved_on || localDate(new Date())}"><small class="muted">${HT("growth_ms_date_help")}</small></div>
    <div class="field"><label for="ms-note">${HT("growth_note")} <em>${HT("growth_optional")}</em></label><input id="ms-note" value="${esc(r?.note || "")}" placeholder="${esc(HT("growth_ms_note_ph"))}"></div>
    ${fromMemory ? `<p class="small muted">${HT("growth_ms_from_memory")}</p>` : `<div class="field"><label for="ms-photo">${HT("growth_photo")} <em>${HT("growth_optional")}</em></label><input id="ms-photo" type="file" accept="image/*"></div>`}
    ${isNew ? `<label class="toggle-row"><span><strong>${HT("growth_ms_also_memory")}</strong><small>${HT("growth_ms_also_memory_help")}</small></span><input id="ms-memory" type="checkbox" checked></label>` : ""}
    ${fromMemory ? "" : `<button class="primary wide" onclick="saveMilestone(${key ? `'${esc(key)}'` : ""})">${isNew ? "✓ " + HT("growth_ms_reached_btn") : HT("growth_save")}</button>`}
    ${r && !fromMemory ? `<button class="text-link muted wide" onclick="untickMilestone('${esc(key)}')">${HT("growth_ms_untick")}</button>` : ""}`, HT("growth_ms_sheet"));
  gmSheetLang();
};
window.saveMilestone = async key => {
  const r = key ? msRows[key] : null, def = key ? MS_BY_KEY[key] : null, v = id => document.getElementById(id)?.value.trim() || "";
  const title = def?.title || v("ms-title") || r?.title; if (!title) { toast(HT("growth_ms_err_title")); return; }
  const day = v("ms-date"); if (!day) { toast(HT("growth_err_date")); return; }
  if (day > localDate(new Date())) { toast(HT("growth_err_future")); return; }
  if (baby.date_of_birth && day < baby.date_of_birth) { toast(HT("growth_err_before_birth")); return; }
  const domain = def?.domain || v("ms-domain") || "other", note = v("ms-note") || null;
  let photo_path = r?.photo_path || null;
  const file = document.getElementById("ms-photo")?.files?.[0];
  if (file) {
    const small = await shrinkImage(file, 1600), path = `${familyId}/${baby.id}/milestone-${Date.now()}-${small.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const up = await supabaseClient.storage.from("prescriptions").upload(path, small, { upsert: false });
    if (up.error) { toast(HT("growth_err_photo", { error: up.error.message })); return; }
    photo_path = path;
  }
  if (r) {
    const { error } = await supabaseClient.from("baby_milestones").update({ title, domain, achieved_on: day, note, photo_path }).eq("id", r.id);
    if (error) { toast(error.message); return; }
    closeSheet(); toast("Saved."); renderApp(); return;
  }
  const msKey = key || `custom:${Date.now().toString(36)}`;
  let memory_id = null;
  if (document.getElementById("ms-memory")?.checked) {
    const at = day === localDate(new Date()) ? new Date() : new Date(day + "T12:00:00");
    const res = await actInsert({ family_id: familyId, baby_id: kidFor(bindChild()), kind: "note", title: "Milestone", details: [title, note, photo_path ? `Photo: ${photo_path}` : ""].filter(Boolean).join(" · "), occurred_at: at.toISOString(), data: { milestone_key: msKey } }, true);
    if (!res.error) memory_id = res.data?.id || null;
  }
  const { error } = await supabaseClient.from("baby_milestones").insert({ family_id: familyId, baby_id: kidFor(bindChild()), milestone_key: msKey, domain, title, achieved_on: day, note, photo_path, memory_id });
  if (error && !/duplicate|unique/i.test(error.message)) { toast(error.message); return; }
  closeSheet(); toast(`🌟 ${title}!`); renderApp(); booMoment("milestone");   // quiet confirmation (QUIET_SAVE); Boo celebrates
};
window.untickMilestone = async key => {
  const r = msRows[key]; if (!r || !await askConfirm(HT("growth_ms_untick_confirm"))) return;
  const { error } = await supabaseClient.from("baby_milestones").delete().eq("id", r.id);
  if (error) { toast(error.message); return; } closeSheet(); renderApp();
};
function wordsCardHTML(words, err) {
  if (err) return "";
  return `<div class="card words-card"><div class="wc-head">${kbObj("mic", "wc-obj", 44)}<div><h3>${HT("growth_words_title")}${words.length ? ` <span class="wc-n">${words.length}</span>` : ""}</h3><small>${HT("growth_words_sub")}</small></div></div>
    ${words.length ? `<div class="word-chips">${words.map(w => `<button class="word-chip" onclick="openWord('${w.id}')"><span lang="und">${esc(w.word)}</span><small>${dshort(w.first_said_on + "T12:00:00")}</small></button>`).join("")}</div>` : ""}
    <div class="word-add"><label class="sr-only" for="word-new">${HT("growth_words_new_label")}</label><input id="word-new" placeholder="${esc(HT("growth_words_ph"))}" onkeydown="if(event.key==='Enter')addWord()"><button class="secondary small-btn" onclick="addWord()">${HT("growth_add")}</button></div></div>`;
}
window.addWord = async () => {
  const input = document.getElementById("word-new"), word = input?.value.trim(); if (!word) { toast(HT("growth_words_err_empty")); return; }
  const { error } = await supabaseClient.from("baby_words").insert({ family_id: familyId, baby_id: kidFor(bindChild()), word, first_said_on: localDate(new Date()) });
  if (error) { toast(/duplicate|unique/i.test(error.message) ? HT("growth_words_dup", { word }) : error.message); return; }
  toast(`🗣️ “${word}” added`); renderApp();   // quiet confirmation (QUIET_SAVE)
};
window.openWord = id => {
  const w = wordsById[id]; if (!w) return;
  openSheet(`<div class="sheet-head"><h2>“${esc(w.word)}”</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("growth_close"))}">×</button></div>
    <div class="field"><label for="wd-date">${HT("growth_words_first_said")}</label><input id="wd-date" type="date" max="${localDate(new Date())}" value="${w.first_said_on}"></div>
    <div class="field"><label for="wd-note">${HT("growth_note")} <em>${HT("growth_optional")}</em></label><input id="wd-note" value="${esc(w.note || "")}" placeholder="${esc(HT("growth_words_note_ph"))}"></div>
    <button class="primary wide" onclick="saveWord('${id}')">${HT("growth_save")}</button><button class="text-link muted wide" onclick="deleteWord('${id}')">${HT("growth_words_delete")}</button>`, HT("growth_words_sheet"));
  gmSheetLang();
};
window.saveWord = async id => {
  const d = document.getElementById("wd-date").value; if (!d) { toast(HT("growth_err_date")); return; }
  const { error } = await supabaseClient.from("baby_words").update({ first_said_on: d, note: document.getElementById("wd-note").value.trim() || null }).eq("id", id);
  if (error) { toast(error.message); return; } closeSheet(); renderApp();
};
window.deleteWord = async id => {
  if (!await askConfirm(HT("growth_words_delete_confirm"))) return;
  const { error } = await supabaseClient.from("baby_words").delete().eq("id", id);
  if (error) { toast(error.message); return; } closeSheet(); renderApp();
};

// Play & learning ideas by age group: [title, domain, minutes, how]
const IDEAS = {
  "0-3m": [["Tummy time on your chest", "movement", 5, "Lie back and let baby lie on your chest, face to face. Talk so they lift their head to look at you."], ["Face-to-face chat", "talking", 5, "Hold baby close to your face, talk slowly and pause so they can “answer” with coos."], ["Black-and-white pictures", "thinking", 5, "Show high-contrast pictures and move them slowly side to side for baby to follow."], ["Gentle massage", "social", 10, "After a bath, use slow, gentle strokes on legs, tummy and arms."], ["Same song at sleep time", "social", 5, "Sing the same lullaby each night. Repetition is comforting."]],
  "3-6m": [["Reach for the rattle", "movement", 10, "Hold a rattle just within reach and let baby stretch and grab it."], ["Mirror play", "social", 5, "Show baby a safe mirror and name what you see: eyes, nose, smile!"], ["Peekaboo", "thinking", 5, "Hide behind your hands or a cloth and pop out. Watch for the laugh."], ["Rolling practice", "movement", 10, "During floor time, put a toy to one side so baby turns and rolls towards it."], ["Copy the sounds", "talking", 5, "When baby babbles, copy the sound back and wait for their turn."]],
  "6-12m": [["Treasure basket", "thinking", 15, "Fill a basket with safe things (wooden spoon, cloth, cup) to explore. Stay close."], ["Stack and knock down", "thinking", 10, "Build a tower of cups or blocks and let baby knock it over."], ["Crawling path", "movement", 10, "Make a path of cushions or a cardboard tunnel to crawl through to reach you."], ["Name and point", "talking", 5, "Point at things – dog, ball, light – and wait for baby to look or point too."], ["Clapping songs", "social", 5, "Clap along to action songs and help baby copy the movements."], ["Pouring in the bath", "movement", 10, "Pour water between cups and let baby splash. Never leave them alone in water."]],
  "1-2y": [["Push-along toys", "movement", 15, "A toy cart or a box to push helps with walking and balance."], ["Read and point", "talking", 10, "Read a picture book and ask “Where's the cat?” Let them point and turn pages."], ["Shape sorter or puzzle", "thinking", 10, "Simple 2–3 piece puzzles or a shape sorter. Help a little, then let them try."], ["Play-dough squish", "thinking", 15, "Squash, roll and poke soft dough together (homemade flour-and-salt dough works)."], ["Ball games", "movement", 10, "Roll, throw and kick a soft ball to each other."], ["Little helper", "social", 10, "Let them help with simple jobs – toys into a box, wiping the table."]],
  "2-3y": [["Pretend kitchen", "social", 15, "Pots, spoons and pretend food – cook and serve each other."], ["Colour hunt", "thinking", 10, "Find three red things around the house, then blue, then yellow."], ["Jump like animals", "movement", 10, "Jump like a frog, hop like a bunny, stomp like an elephant."], ["Draw together", "thinking", 15, "Big paper and chunky crayons. Talk about what they draw."], ["Action songs", "talking", 10, "Songs with actions build words and memory."], ["Potty story time", "social", 5, "Read a short potty book together, then sit on the potty for a few minutes."]],
  "3-5y": [["Counting game", "thinking", 10, "Count stairs, spoons or cars. Then try counting back from 5."], ["Letter of the day", "thinking", 10, "Pick a letter, find things that start with it and practise drawing it."], ["Obstacle course", "movement", 20, "Cushions to climb, a line to balance on, a chair to crawl under."], ["Make up a story", "talking", 10, "Take turns adding a sentence to a made-up story."], ["Board games", "social", 15, "Simple board or card games teach waiting, winning and losing."], ["Little chef", "thinking", 15, "Measure, pour and stir together for a simple snack."]]
};
let ideasGroup = null;
const todaysIdea = () => { const list = IDEAS[ageGroup().key] || []; const day = Math.floor((startOfDay(new Date()) - new Date(new Date().getFullYear(), 0, 1)) / 86400000); return list.length ? list[day % list.length] : null; };
// An idea counts as done today when an activity or a ticked task shares its key word
// ("Gentle massage" ↔ activity "Massage" or task "Gentle baby massage").
const IDEA_SKIP = new Set(["gentle", "same", "time", "your", "with", "ideas", "game", "games", "play", "little", "baby", "together", "simple", "around", "sleep"]);
const ideaWords = t => String(t).toLowerCase().replace(/[^a-z\s-]/g, " ").split(/[\s-]+/).filter(w => w.length >= 4 && !IDEA_SKIP.has(w));
const ideaDone = (idea, titles) => { const ws = ideaWords(idea[0]); return titles.some(t => { const tl = String(t).toLowerCase(); return tl === idea[0].toLowerCase() || ws.some(w => tl.includes(w)); }); };
// Today's pick, moving past ideas already done today. Returns { idea, skipped } or { idea: null, allDone }.
function nextIdea(titles) {
  const list = IDEAS[ageGroup().key] || [], first = todaysIdea(); if (!first) return { idea: null };
  const start = list.indexOf(first);
  for (let i = 0; i < list.length; i++) { const it = list[(start + i) % list.length]; if (!ideaDone(it, titles)) return { idea: it, skipped: i > 0 ? first : null }; }
  return { idea: null, allDone: true };
}
// Safety notes for each idea; the general rule for every idea is "always supervise".
const IDEA_SAFETY = [
  [/tummy time/i, "Only while baby is awake and you're watching. Stop when they get tired or fussy, and never let them sleep on their tummy."],
  [/massage/i, "Use a little plain, unscented oil. Skip it if baby is unwell or has a rash, and keep them warm."],
  [/mirror/i, "Use an unbreakable baby mirror."],
  [/rattle|treasure basket|stack|shape sorter|puzzle/i, "Every item should be too big to fit in the mouth whole (bigger than a toilet-roll tube), with no loose parts, strings or batteries."],
  [/rolling|crawling|push-along|obstacle|jump/i, "Keep to a clear, soft space away from stairs, sharp corners and furniture that could tip."],
  [/bath|pouring/i, "Never leave a child alone in or near water, even for a moment. Check the water is warm, not hot."],
  [/play-dough|draw|colour hunt/i, "Use non-toxic, age-safe materials and watch that nothing goes in the mouth."],
  [/ball/i, "Use a soft ball bigger than their fist."],
  [/chef|kitchen|little helper/i, "Keep hot pans, knives and cleaning products well out of reach."],
  [/board games|counting|letter/i, "Check pieces aren't small enough to swallow if a younger sibling is around."]];
const IDEA_SAFETY_AGE = { "0-3m": "Best when baby is awake and calm. Stop if they look away, yawn or fuss: that means they've had enough.", "3-6m": "Stay within arm's reach, and keep small objects and cords away.",
  "6-12m": "Stay close, and keep anything small enough to choke on out of reach.", "1-2y": "Stay close and keep small objects out of reach.", "2-3y": "Stay nearby and keep small objects away from younger siblings.", "3-5y": "Stay nearby and help when needed." };
const ideaSafety = (t, g) => (IDEA_SAFETY.find(([re]) => re.test(t)) || [null, IDEA_SAFETY_AGE[g] || ""])[1];
const favKey = () => `bc.ideaFavs.${baby?.id}`;
const ideaFavs = () => { try { return new Set(JSON.parse(localStorage.getItem(favKey()) || "[]")); } catch { return new Set(); } };
window.toggleFav = (t) => { const f = ideaFavs(); f.has(t) ? f.delete(t) : f.add(t); try { localStorage.setItem(favKey(), JSON.stringify([...f])); } catch { } haptic(6); animateNext = false; renderApp(); };
let ideasFavOnly = false;
async function renderIdeas() {
  const vt = viewToken();
  const g = ideasGroup || ageGroup().key, list = IDEAS[g] || [], label = AGE_GROUPS.find(x => x.key === g)?.label || "";
  const from = startOfDay(new Date()).toISOString();
  const [{ data }, { data: tdone }] = await Promise.all([
    supabaseClient.from("activities").select("title,in_progress").eq("baby_id", baby.id).in("kind", ["activity", "bath"]).gte("occurred_at", from),
    supabaseClient.from("tasks").select("title,skipped_at").eq("baby_id", baby.id).gte("completed_at", from)]);
  const titles = [...(data || []).filter(a => !a.in_progress).map(a => a.title), ...(tdone || []).filter(t => !t.skipped_at).map(t => t.title || "")];
  const doneToday = { has: t => { const it = list.find(x => x[0] === t); return it ? ideaDone(it, titles) : false; } };
  const pick = g === ageGroup().key ? (nextIdea(titles).idea || todaysIdea()) : null;
  const favs = ideaFavs(), nDone = list.filter(x => doneToday.has(x[0])).length, nFav = list.filter(x => favs.has(x[0])).length;
  // Idea titles, how-to and safety notes are developmental and safety copy: English until a qualified review (lang="en").
  const card = ([t, d, min, how], hero) => `<div class="idea-card dom-${d}${hero ? " hero" : ""}">${hero ? `<small class="idea-tag">💡 ${HT("growth_ideas_pick")}</small>` : ""}
    <div class="mc-top"><span class="kind-badge idea-${d}">${DOMAINS[d][0]} ${msDomainName(d)}</span><span class="idea-meta"><small class="muted">${HT("growth_ideas_min", { n: min })}</small><button class="fav-btn${favs.has(t) ? " on" : ""}" onclick="toggleFav('${esc(t).replace(/'/g, "&#39;")}')" aria-pressed="${favs.has(t)}" aria-label="${esc(HT(favs.has(t) ? "growth_ideas_fav_remove" : "growth_ideas_fav_add"))}">${favs.has(t) ? "♥" : "♡"}</button></span></div>
    <strong lang="en">${esc(t)}</strong><p class="small" lang="en">${esc(how)}</p>${ideaSafety(t, g) ? `<p class="idea-safety"><b>🛟 ${HT("growth_ideas_safety")}</b> <span lang="en">${esc(ideaSafety(t, g))}</span></p>` : ""}
    ${doneToday.has(t) ? `<span class="done-tag">✓ ${HT("growth_ideas_done_today")}</span>` : `<button class="primary small-btn" onclick="doIdea('${esc(g)}',${list.findIndex(x => x[0] === t)})">✓ ${HT("growth_ideas_done_it")}</button>`}</div>`;
  const msg = nDone === list.length ? "growth_ideas_all_done" : nDone ? "growth_ideas_keep_going" : "growth_ideas_try_one";
  app.innerHTML = shell(growthHead() + `<p class="small muted seg-sub ideas-intro">${kbObj("rings", "ideas-obj", 56)}<span>${HT("growth_ideas_intro", { name: esc(baby.name), g: baby.gender === "girl" ? "f" : "" })}</span></p>
    <div class="idea-age-pick"><label for="idea-age">${HT("growth_ideas_age")}</label><select id="idea-age" onchange="ideasGroup=this.value;animateNext=false;renderApp()">${AGE_GROUPS.map(x => `<option value="${x.key}"${x.key === g ? " selected" : ""}>${x.key === ageGroup().key ? esc(HT("growth_ideas_now", { label: x.label })) : x.label}</option>`).join("")}</select></div>
    ${g === ageGroup().key ? `<div class="idea-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${nDone}" aria-label="${esc(HT("growth_ideas_progress_label"))}"><div><strong>${HT("growth_ideas_progress", { n: nDone, total: list.length })}</strong><small>${HT(msg)}</small></div><span class="ip-bar"><i style="width:${list.length ? Math.round(nDone / list.length * 100) : 0}%"></i></span></div>`
      : `<p class="small muted ideas-other">${HT("growth_ideas_for", { label: esc(label) })} <button class="text-link" onclick="ideasGroup=null;renderApp()">${HT("growth_ideas_back", { name: esc(baby.name) })}</button></p>`}
    <div class="chips idea-filter"><button class="chip small-chip${ideasFavOnly ? "" : " on"}" aria-pressed="${!ideasFavOnly}" onclick="ideasFavOnly=false;animateNext=false;renderApp()">${HT("growth_ideas_all")}</button><button class="chip small-chip${ideasFavOnly ? " on" : ""}" aria-pressed="${ideasFavOnly}" onclick="ideasFavOnly=true;animateNext=false;renderApp()">♥ ${HT("growth_ideas_favs", { n: nFav })}</button></div>
    ${ideasFavOnly ? (nFav ? `<section class="idea-list">${list.filter(x => favs.has(x[0])).map(x => card(x)).join("")}</section>` : `<div class="empty small"><span>♡</span>${HT("growth_ideas_favs_empty")}</div>`)
      : `${pick ? card(pick, true) : ""}<section class="idea-list">${list.filter(x => x !== pick).map(x => card(x)).join("")}</section>`}
    <p class="small muted ideas-foot">${HT("growth_ideas_supervise")}</p>`);
  gmMark("scr-growth");
}
window.doIdea = async (g, i) => {
  const it = IDEAS[g]?.[i]; if (!it) return;
  const { error } = await actInsert({ family_id: familyId, baby_id: kidFor(bindChild()), kind: "activity", title: it[0], details: `Duration: ${it[2]} min · Play idea`, occurred_at: new Date().toISOString() });
  if (error) { toast(error.message); return; } toast(`🧩 ${it[0]} – logged`); renderApp();
};

// Foods
const normFood = f => String(f || "").trim().toLowerCase().replace(/\s+/g, " ");
const foodsIn = s => String(s || "").split(",").map(x => x.trim()).filter(Boolean);
let foodsCache = [], foodsById = {};
async function loadFoods() {
  const { data, error } = await supabaseClient.from("baby_foods").select("*").eq("baby_id", baby.id).order("last_tried_at", { ascending: false });
  foodsCache = error ? [] : (data || []); foodsById = Object.fromEntries(foodsCache.map(f => [f.id, f])); return foodsCache;
}
async function fillFoodChips() {
  const box = document.getElementById("food-recent"); if (!box) return;
  const foods = (await loadFoods()).filter(f => f.times > 0).slice(0, 14);
  box.innerHTML = foods.length ? `<small class="muted">Tap to add:</small>${foods.map(f => `<button type="button" class="chip small-chip${f.allergy ? " warn" : ""}" onclick="addFoodName('${esc(f.food).replace(/'/g, "&#39;")}')">${f.allergy ? "⚠️ " : ""}${esc(f.food)}</button>`).join("")}` : "";
}
window.addFoodName = name => {
  const el = document.getElementById("food-items"), list = foodsIn(el.value);
  if (!list.some(x => normFood(x) === normFood(name))) list.push(name);
  el.value = list.join(", ");
};
const FOOD_REACTION_WARN = "If there's swelling of the lips or face, trouble breathing or repeated vomiting, get medical help straight away.";
window.openFood = id => {
  const f = foodsById[id]; if (!f) return;
  // A food flagged "avoid" is clinical information: vector warning icon only, no 3D object in this sheet.
  const tried = f.times ? HT("growth_food_tried", { n: f.times, date: dshort(f.first_tried_at) }) : HT("growth_food_flagged");
  openSheet(`<div class="sheet-head"><h2>${esc(f.food)}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("growth_close"))}">×</button></div>
    <p class="small muted food-facts">${tried}${f.times && f.liked ? ` · <span lang="en">${esc(f.liked)}</span>` : ""}${f.reaction ? `<br>${HT("growth_food_reaction", { what: `<b>${esc(f.reaction)}</b>`, date: dshort(f.reaction_at) })}` : ""}</p>
    <label class="toggle-row"><span><strong>⚠️ ${HT("growth_food_avoid")}</strong><small>${HT("growth_food_avoid_help")}</small></span><input id="fd-allergy" type="checkbox" ${f.allergy ? "checked" : ""}></label>
    <div class="field"><label for="fd-notes">${HT("growth_food_notes")} <em>${HT("growth_optional")}</em></label><input id="fd-notes" value="${esc(f.notes || "")}" placeholder="${esc(HT("growth_food_notes_ph"))}"></div>
    <button class="primary wide" onclick="saveFood('${id}')">${HT("growth_save")}</button>`, HT("growth_food_sheet"));
  gmSheetLang();
};
window.saveFood = async id => {
  const { error } = await supabaseClient.from("baby_foods").update({ allergy: document.getElementById("fd-allergy").checked, notes: document.getElementById("fd-notes").value.trim() || null }).eq("id", id);
  if (error) { toast(error.message); return; } closeSheet(); toast("Saved."); renderApp();
};
function foodListHTML(foods) {
  const tried = foods.filter(f => f.times > 0 || f.allergy);
  if (!tried.length) return "";
  const liked = { "Loved it": "😋", "Okay": "🙂", "Refused": "🙅" };
  return `<div class="section-head"><h2>🥄 Foods tried · ${foods.filter(f => f.times > 0).length}</h2></div>
    <p class="small muted">Try one new food at a time and wait 2–3 days before the next new one, so any reaction is easy to spot.</p>
    <section class="list">${tried.sort((a, b) => (b.allergy - a.allergy) || (!!b.reaction - !!a.reaction) || String(a.food).localeCompare(b.food)).map(f => `<button class="list-row food-row" onclick="openFood('${f.id}')"><span class="t-icon tone-${f.allergy ? "peach" : "butter"}">${f.allergy ? "⚠️" : liked[f.liked] || "🥣"}</span>
      <span class="t-body"><strong>${esc(f.food)}${f.allergy ? ` <span class="sugg-badge warn">avoid</span>` : ""}</strong><small>${f.times ? `${f.times}× · first ${dshort(f.first_tried_at)}` : "flagged"}${f.reaction ? ` · reaction: ${esc(f.reaction)}` : ""}</small></span><span class="chev">${SVG.right}</span></button>`).join("")}</section>`;
}

/* ---------- Phase 5: memories (albums, firsts) ---------- */
let memFilter = "all", memAlbum = null, albumsById = {}, memList = [];
const memEmoji = t => t === "Milestone" ? "🌟" : t === "First time" ? "🎉" : t === "Photo memory" ? "📸" : "💛";
const monthKey = d => new Date(d).toLocaleDateString(DL(), { month: "long", year: "numeric" });
const memN = (key, n) => HT(n === 1 ? key + "_one" : key, { n });   // "1 photo" / "3 photos" (one full phrase per key)
// Grid tiles: just the photo (title, note and date show when it's opened). A memory without a photo shows its icon and a
// few words in the tile, so it isn't a blank square.
const memCard = a => { const ph = photoPath(a.details), text = stripPhoto(a.details); return `<button class="mem-card mem-tile" onclick="openEntry('${a.id}')" aria-label="${esc(recTitle(a.title))}${text ? ": " + esc(text) : ""}, ${esc(dshort(a.occurred_at))}">
  <div class="mem-photo tone-${ph ? "pink" : "butter"}"${ph ? ` data-photo="${esc(ph)}"` : ""}><span>${ph ? "" : memEmoji(a.title)}</span>${!ph && text ? `<small>${esc(text)}</small>` : ""}</div></button>`; };
const byMonth = list => { const groups = []; list.forEach(a => { const k = monthKey(a.occurred_at); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, items: [], at: a.occurred_at }); g.items.push(a); });
  return groups.map(g => `<div class="section-head mem-month"><h2><i class="mm-dot" aria-hidden="true"></i>${esc(g.k)}</h2><span class="mm-age">${esc(ageAt(g.at))} · ${g.items.length}</span></div><section class="mem-grid">${g.items.map(memCard).join("")}</section>`).join(""); };
async function renderMemories() {
  const vt = viewToken();
  const [{ data, error }, albRes] = await Promise.all([
    supabaseClient.from("activities").select("*").eq("baby_id", baby.id).eq("kind", "note").order("occurred_at", { ascending: false }).limit(1000),
    supabaseClient.from("albums").select("*").eq("baby_id", baby.id).order("created_at", { ascending: false })
  ]);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (error) { toast(error.message); return; }
  memList = mergePending(data || [], a => a.kind === "note"); memList.forEach(a => { actsById[a.id] = a; });
  const albums = albRes.error ? null : (albRes.data || []); albumsById = Object.fromEntries((albums || []).map(a => [a.id, a]));
  const withPhotos = memList.filter(a => photoPath(a.details));
  const filters = [["all", "♡", "mem_f_all"], ["photos", "📷", "mem_f_photos"], ["milestones", "🌟", "mem_f_milestones"], ["firsts", "🎉", "mem_f_firsts"], ...(albums ? [["albums", "📚", "mem_f_albums"]] : [])];
  const firstsN = memList.filter(a => a.title === "First time" || a.title === "Milestone").length;
  const nb = (key, n) => HT(n === 1 ? key + "_one" : key, { n: `<b>${n}</b>` });
  const head = `<header class="scrap-hero">${avatarHTML("baby-avatar scrap-avatar")}<div><small>${HT("mem_title")}</small><h1>${HT("mem_story", { name: esc(baby.name) })}</h1>
      <p>${HT("mem_stats", { moments: nb("mem_moments", memList.length), photos: nb("mem_photos", withPhotos.length), firsts: nb("mem_firsts", firstsN) })}</p></div></header>` + `
    <div class="mem-filters" role="tablist" aria-label="${esc(HT("mem_filters_label"))}" style="--n:${filters.length}">${filters.map(([k, i, l]) => `<button role="tab" class="mem-filter${memFilter === k ? " on" : ""}" aria-selected="${memFilter === k}" onclick="setMemFilter('${k}')"><span class="mf-i" aria-hidden="true">${i}</span><span>${HT(l)}</span></button>`).join("")}</div>`;
  if (memFilter === "albums" && albums) return renderAlbums(head, albums);
  if (memFilter === "firsts") return renderFirsts(head);
  const list = memFilter === "photos" ? memList.filter(a => a.title === "Photo memory") : memFilter === "milestones" ? memList.filter(a => a.title === "Milestone") : memList;
  // One clear primary action (add a memory, with the camera object as its entry point); New album is secondary.
  const actions = `<div class="mem-actions"><button class="primary add-mem" onclick="quickLog('note')">${kbObj("camera", "mem-cam", 34)}<span>${HT("mem_add")}</span></button>
      ${albums ? `<button class="secondary" onclick="newAlbum()">📚 ${HT("mem_new_album")}</button>` : ""}</div>
    <input id="mem-files" type="file" accept="image/*" multiple hidden onchange="addAlbumPhotos(null, this.files)">
    <div id="al-progress" class="al-progress" hidden></div>`;
  app.innerHTML = shell(head + `${actions}
    ${list.length ? byMonth(list) : `<div class="empty kb-obj-empty mem-empty">${kbObj("camera", "", 88)}<strong>${HT(memList.length ? "mem_empty_filter" : "mem_empty_title")}</strong>${memList.length ? "" : `<small>${HT("mem_empty_body")}</small>`}</div>`}`);
  gmMark("scr-memories");
}
window.setMemFilter = f => { memFilter = f; memAlbum = null; renderApp(); };
async function renderFirsts(head) {
  const vt = viewToken();
  const [ms, foods, words] = await Promise.all([
    supabaseClient.from("baby_milestones").select("title,achieved_on,memory_id,milestone_key").eq("baby_id", baby.id),
    supabaseClient.from("baby_foods").select("food,first_tried_at,times").eq("baby_id", baby.id),
    supabaseClient.from("baby_words").select("word,first_said_on").eq("baby_id", baby.id)
  ]);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  // Built-in milestone titles stay English until reviewed (lang="en"); the family's own words are kept as written.
  const items = [
    ...memList.filter(a => a.title === "First time").map(a => ({ at: a.occurred_at, icon: "🎉", title: esc(stripPhoto(a.details) || HT("mem_sub_first_time")), sub: HT("mem_sub_first_time"), open: `openEntry('${a.id}')` })),
    ...(ms.data || []).map(m => ({ at: m.achieved_on + "T12:00:00", icon: "🌟", title: MS_BY_KEY[m.milestone_key] ? `<span lang="en">${esc(m.title)}</span>` : esc(m.title), sub: HT("mem_sub_milestone"), open: m.memory_id && actsById[m.memory_id] ? `openEntry('${m.memory_id}')` : "go('milestones')" })),
    ...(foods.data || []).filter(f => f.first_tried_at && f.times > 0).map(f => ({ at: f.first_tried_at, icon: "🥄", title: HT("mem_first_taste", { food: esc(f.food) }), sub: HT("mem_sub_food"), open: "historyKind='food';routineTab='history';go('routine')" })),
    ...(words.data || []).map(w => ({ at: w.first_said_on + "T12:00:00", icon: "🗣️", title: HT("mem_said_word", { word: esc(w.word) }), sub: HT("mem_sub_word"), open: "go('milestones')" })),
    { at: baby.date_of_birth + "T00:00:00", icon: "👶", title: HT("mem_born", { name: esc(baby.name) }), sub: HT("mem_sub_day_one"), born: true, open: "go('profile')" }
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
  app.innerHTML = shell(head + `<p class="small muted mem-intro">${HT("mem_firsts_intro")}</p>
    <section class="firsts">${items.map(i => `<button class="first-row" onclick="${i.open}"><span class="first-dot" aria-hidden="true">${i.icon}</span><span class="t-body"><strong>${i.title}</strong><small>${i.sub} · ${new Date(i.at).toLocaleDateString(DL(), { day: "numeric", month: "short", year: "numeric" })}${i.born ? "" : " · " + esc(ageAt(i.at))}</small></span></button>`).join("")}</section>`);
  gmMark("scr-memories");
}
async function renderAlbums(head, albums) {
  const vt = viewToken();
  if (memAlbum && albumsById[memAlbum]) return renderAlbum(head, albumsById[memAlbum]);
  const { data: items } = await supabaseClient.from("album_items").select("album_id,activity_id").in("album_id", albums.map(a => a.id).concat(["-"]));
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  const of = id => (items || []).filter(i => i.album_id === id).map(i => actsById[i.activity_id]).filter(Boolean);
  const cover = al => { const list = of(al.id), c = actsById[al.cover_activity_id] || list.find(a => photoPath(a.details)); return c && photoPath(c.details) ? photoPath(c.details) : null; };
  app.innerHTML = shell(head + `<button class="primary wide add-mem" onclick="newAlbum()">＋ ${HT("mem_new_album")}</button>
    ${albums.length ? `<section class="album-grid">${albums.map(al => { const ph = cover(al); return `<button class="album-card" onclick="openAlbum('${al.id}')"><div class="album-cover tone-lilac"${ph ? ` data-photo="${esc(ph)}"` : ""}><span>${ph ? "" : albumEmoji(al.name)}</span></div><strong>${esc(al.name)}</strong><small>${memN("mem_album_count", of(al.id).length)}</small></button>`; }).join("")}</section>`
      : `<div class="empty mem-empty"><span>📚</span>${HT("mem_albums_empty")}</div>`}`);
  gmMark("scr-memories");
}
window.openAlbum = id => { memAlbum = id; renderApp(); };
async function renderAlbum(head, al) {
  const vt = viewToken();
  const { data: items } = await supabaseClient.from("album_items").select("activity_id").eq("album_id", al.id);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  const list = (items || []).map(i => actsById[i.activity_id]).filter(Boolean).sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at));
  const nPh = list.filter(a => photoPath(a.details)).length, nNotes = list.length - nPh;
  const tileOf = a => { const ph = photoPath(a.details), text = stripPhoto(a.details);
    return `<button class="mem-card ap-tile" onclick="openEntry('${a.id}')" aria-label="${esc(text || recTitle(a.title))}, ${esc(dshort(a.occurred_at))}"><div class="mem-photo"${ph ? ` data-photo="${esc(ph)}"` : ""}><span>${ph ? "" : memEmoji(a.title)}</span>${!ph && text ? `<small>${esc(text)}</small>` : ""}</div></button>`; };
  app.innerHTML = shell(head + `<div class="album-head"><button class="text-link al-back" onclick="memAlbum=null;renderApp()">${HT("mem_back_albums")}</button><h2>${albumEmoji(al.name)} ${esc(al.name)}</h2>
      <span class="small muted">${nNotes ? HT("mem_album_photos_notes", { photos: memN("mem_photos", nPh), notes: memN("mem_notes", nNotes) }) : memN("mem_photos", nPh)}</span>
      <span class="row-actions"><button class="primary small-btn" onclick="document.getElementById('al-files').click()">📷 ${HT("mem_add_photos")}</button><button class="secondary small-btn" onclick="pickAlbumItems('${al.id}')">＋ ${HT("mem_add_remove")}</button><button class="text-link muted" onclick="albumMenu('${al.id}')">${HT("mem_edit")}</button></span>
      <input id="al-files" type="file" accept="image/*" multiple hidden onchange="addAlbumPhotos('${al.id}', this.files)"></div>
    <div id="al-progress" class="al-progress" hidden></div>
    ${list.length ? `<section class="album-photos">${list.map(tileOf).join("")}</section>` : `<div class="empty mem-empty"><span>${albumEmoji(al.name)}</span>${HT("mem_album_empty")}</div>`}`);
  gmMark("scr-memories");
}
// Album presets just fill in the name; a trip gets a place prompt. Albums stay a plain name in the database.
const ALBUM_PRESETS = [["🎂", "mem_preset_birthday"], ["✈️", "mem_preset_trip"], ["🎉", "mem_preset_festival"], ["👶", "mem_preset_newborn"], ["🏠", "mem_preset_home"], ["🛁", "mem_preset_bath"]];
function albumEmoji(name) {
  const n = String(name || "").toLowerCase();
  return /birthday|bday|जन्मदिन/.test(n) ? "🎂" : /trip|holiday|vacation|travel|beach|ट्रिप|यात्रा|छुट्टी/.test(n) ? "✈️" : /diwali|holi|christmas|eid|festival|rakhi|त्योहार|दिवाली|होली|ईद|राखी/.test(n) ? "🎉" : /newborn|hospital|born|नवजात/.test(n) ? "👶" : /home|घर/.test(n) ? "🏠" : /bath|नहा/.test(n) ? "🛁" : "📚";
}
window.albumPreset = (i) => {
  const name = HT(ALBUM_PRESETS[i][1]), el = document.getElementById("al-name");
  el.value = name; el.focus(); if (name.endsWith(" ")) el.setSelectionRange(name.length, name.length);
  document.querySelectorAll(".al-presets .chip").forEach((c, j) => { c.classList.toggle("on", j === i); c.setAttribute("aria-pressed", j === i); });
};
window.newAlbum = () => { if (viewOnly()) return; openSheet(`<div class="sheet-head"><h2>${HT("mem_new_album")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("mem_close"))}">×</button></div>
  <div class="chips al-presets" role="group" aria-label="${esc(HT("mem_presets_label"))}">${ALBUM_PRESETS.map(([e, k], i) => `<button type="button" class="chip" aria-pressed="false" onclick="albumPreset(${i})">${e} ${esc(HT(k).trim())}</button>`).join("")}</div>
  <div class="field"><label for="al-name">${HT("mem_album_name")}</label><input id="al-name" maxlength="80" placeholder="${esc(HT("mem_album_name_ph"))}"></div>
  <div class="field"><label for="al-new-files">${HT("mem_photos_label")} <em>${HT("mem_photos_label_help")}</em></label><input id="al-new-files" type="file" accept="image/*" multiple></div>
  <button class="primary wide" onclick="createAlbum()">${HT("mem_create")}</button>`, HT("mem_album_sheet")); gmSheetLang(); };
window.createAlbum = async () => {
  const name = document.getElementById("al-name").value.trim(); if (!name) { toast(HT("mem_err_name")); return; }
  const files = [...(document.getElementById("al-new-files")?.files || [])];
  const { data, error } = await supabaseClient.from("albums").insert({ family_id: familyId, baby_id: kidFor(bindChild()), name }).select().single();
  if (error) { toast(error.message); return; }
  closeSheet(); memAlbum = data.id; albumsById[data.id] = data; await renderApp();
  if (files.length) await addAlbumPhotos(data.id, files); else if (memList.length) pickAlbumItems(data.id);
};
// Several photos at once: each becomes a photo memory (same format as one added from the log), then all are put in the album.
const ALBUM_BATCH_MAX = 60;
let albumUploading = false;
window.addAlbumPhotos = async (albumId, fileList) => {
  let files = [...(fileList || [])].filter(f => f.type?.startsWith("image/"));
  if (!files.length) { toast(HT("mem_err_choose_photos")); return; }
  if (albumUploading) return; albumUploading = true;
  if (files.length > ALBUM_BATCH_MAX) { toast(HT("mem_batch_max", { n: ALBUM_BATCH_MAX })); files = files.slice(0, ALBUM_BATCH_MAX); }
  const bar = document.getElementById("al-progress"), show = t => { if (bar) { bar.hidden = false; bar.innerHTML = t; } };
  const dob = new Date(baby.date_of_birth + "T00:00:00").getTime(), now = Date.now(), ids = []; let failed = 0;
  for (let i = 0; i < files.length; i++) {
    show(`<span>${HT("mem_uploading", { i: i + 1, n: files.length })}</span><i style="width:${Math.round(i / files.length * 100)}%"></i>`);
    try {
      const small = await shrinkImage(files[i], 1600);
      if (small.size > 8 * 1024 * 1024) { failed++; continue; }
      const safe = (small.name || "photo.jpg").replace(/[^a-zA-Z0-9._-]/g, "_"), path = `${familyId}/${baby.id}/album-${Date.now()}-${i}-${safe}`;
      const up = await supabaseClient.storage.from("prescriptions").upload(path, small, { upsert: false });
      if (up.error) { failed++; continue; }
      // Date the memory by the photo's own date when the phone provides one; otherwise now.
      const lm = files[i].lastModified, at = lm && lm <= now && lm >= dob ? new Date(lm) : new Date();
      const { data: row, error } = await actInsert({ family_id: familyId, baby_id: kidFor(bindChild()), kind: "note", title: "Photo memory", details: `Photo: ${path}`, occurred_at: at.toISOString() }, true);
      if (error || !row) { await supabaseClient.storage.from("prescriptions").remove([path]); failed++; continue; }
      ids.push(row.id); actsById[row.id] = row;
    } catch { failed++; }
  }
  if (ids.length && albumId) {
    const { error } = await supabaseClient.from("album_items").insert(ids.map(activity_id => ({ album_id: albumId, activity_id, family_id: familyId })));
    if (error) toast(HT("mem_err_album_add", { error: error.message }));
  }
  albumUploading = false; haptic(12);
  // "N photos added ✓" alone is a quiet confirmation (QUIET_SAVE) and stays as it is; anything that went wrong is said.
  toast(!ids.length ? HT("mem_err_upload") : failed ? HT(ids.length === 1 ? "mem_added_some_failed_one" : "mem_added_some_failed", { n: ids.length, failed }) : `${ids.length} photo${ids.length === 1 ? "" : "s"} added ✓`);
  homeCache = null; if (albumId) memAlbum = albumId; if (currentTab === "memories") renderApp();
};
window.pickAlbumItems = async id => {
  const { data: items } = await supabaseClient.from("album_items").select("activity_id").eq("album_id", id);
  const inAlbum = new Set((items || []).map(i => i.activity_id));
  openSheet(`<div class="sheet-head"><h2>${HT("mem_choose")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("mem_close"))}">×</button></div>
    ${memList.length ? `<div class="pick-grid">${memList.map(a => { const ph = photoPath(a.details); return `<label class="pick"><input type="checkbox" class="album-pick" value="${a.id}" ${inAlbum.has(a.id) ? "checked" : ""}>
      <span class="pick-photo tone-${ph ? "pink" : "butter"}"${ph ? ` data-photo="${esc(ph)}"` : ""}><span>${ph ? "" : memEmoji(a.title)}</span></span><small>${esc(stripPhoto(a.details) || a.title)}</small></label>`; }).join("")}</div>
      <button class="primary wide" onclick="saveAlbumItems('${id}')">${HT("mem_save")}</button>` : `<div class="empty">${HT("mem_empty_title")}</div>`}`, HT("mem_album_sheet"));
  gmSheetLang(); paintPhotos();
};
window.saveAlbumItems = async id => {
  const { data: items } = await supabaseClient.from("album_items").select("activity_id").eq("album_id", id);
  const before = new Set((items || []).map(i => i.activity_id)), after = new Set([...document.querySelectorAll(".album-pick:checked")].map(x => x.value));
  const add = [...after].filter(x => !before.has(x)), remove = [...before].filter(x => !after.has(x));
  if (add.length) { const { error } = await supabaseClient.from("album_items").insert(add.map(activity_id => ({ album_id: id, activity_id, family_id: familyId }))); if (error) { toast(error.message); return; } }
  if (remove.length) { const { error } = await supabaseClient.from("album_items").delete().eq("album_id", id).in("activity_id", remove); if (error) { toast(error.message); return; } }
  // "Album updated…" is a quiet confirmation (QUIET_SAVE); "No changes" is said.
  closeSheet(); toast(add.length || remove.length ? `Album updated${add.length ? ` · ${add.length} added` : ""}${remove.length ? ` · ${remove.length} removed` : ""}.` : HT("mem_no_changes")); renderApp();
};
window.albumMenu = id => { const al = albumsById[id]; if (!al) return;
  openSheet(`<div class="sheet-head"><h2>${HT("mem_edit_album")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${esc(HT("mem_close"))}">×</button></div>
    <div class="field"><label for="al-name">${HT("mem_album_name")}</label><input id="al-name" maxlength="80" value="${esc(al.name)}"></div>
    <p class="small muted">${HT("mem_delete_keeps")}</p>
    <div class="sheet-actions entry-actions"><button class="danger" onclick="deleteAlbum('${id}')" aria-label="${esc(HT("mem_delete_album"))}">${SVG.trash} ${HT("mem_delete")}</button><button class="primary" onclick="renameAlbum('${id}')">${HT("mem_save")}</button></div>`, HT("mem_album_sheet"));
  gmSheetLang(); };
window.renameAlbum = async id => {
  const name = document.getElementById("al-name").value.trim(); if (!name) { toast(HT("mem_err_name")); return; }
  const { error } = await supabaseClient.from("albums").update({ name }).eq("id", id); if (error) { toast(error.message); return; } closeSheet(); renderApp();
};
window.deleteAlbum = async id => {
  if (!await askConfirm(HT("mem_delete_confirm"))) return;
  const { error } = await supabaseClient.from("albums").delete().eq("id", id); if (error) { toast(error.message); return; }
  closeSheet(); memAlbum = null; toast("Album deleted."); renderApp();   // quiet confirmation (QUIET_SAVE)
};

/* ---------- Phase 5: day / week / month summaries ---------- */
let sumPeriod = "week", sumOffset = 0;
function sumRange(period, offset) {
  const s = startOfDay(new Date());
  if (period === "week") s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  if (period === "month") s.setDate(1);
  if (period === "day") s.setDate(s.getDate() + offset);
  if (period === "week") s.setDate(s.getDate() + 7 * offset);
  if (period === "month") s.setMonth(s.getMonth() + offset);
  const e = new Date(s); if (period === "day") e.setDate(e.getDate() + 1); else if (period === "week") e.setDate(e.getDate() + 7); else e.setMonth(e.getMonth() + 1);
  return [s, e];
}
const sumLabel = (p, s, e) => { const last = new Date(e - 1), o = { day: "numeric", month: "short" };
  return p === "day" ? s.toLocaleDateString(DL(), { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : p === "week" ? `${s.toLocaleDateString(DL(), o)} – ${last.toLocaleDateString(DL(), { ...o, year: "numeric" })}` : s.toLocaleDateString(DL(), { month: "long", year: "numeric" }); };
function periodDays(s, e) { const out = []; for (let d = new Date(s); d < e && d <= new Date(); d.setDate(d.getDate() + 1)) out.push(new Date(d)); return out; }
function periodMetrics(acts, s, e) {
  const days = periodDays(s, e).map(d => { const n = new Date(d); n.setDate(n.getDate() + 1); return acts.filter(a => !a.in_progress && new Date(a.occurred_at) >= d && new Date(a.occurred_at) < n); });
  const logged = days.filter(d => d.length).length || 1, all = days.flat(), k = kind => all.filter(a => a.kind === kind);
  const sleep = k("sleep"), feeds = k("feeding"), di = k("diaper");
  return { days, logged, n: all.length,
    feeds: feedCount(feeds) / logged, ml: feeds.reduce((t, a) => t + mlOf(a), 0) / logged,
    sleep: sleep.reduce((t, a) => t + minOf(a), 0) / logged, night: sleep.filter(isNight).reduce((t, a) => t + minOf(a), 0) / logged,
    diapers: di.length / logged, wet: di.filter(a => a.data?.pee ?? /wet/i.test(a.title)).length / logged, poop: di.filter(a => a.data?.poop ?? /poop/i.test(a.title)).length / logged,
    meals: k("food").length / logged, play: k("activity").concat(k("bath")).length / logged, playMin: k("activity").reduce((t, a) => t + minOf(a), 0) / logged,
    meds: k("medicine").filter(a => /Given/.test(a.details || "")).length, potty: k("potty").filter(a => a.data?.success ?? /in potty/i.test(a.title)).length,
    byParent: all.reduce((m, a) => { if (a.created_by) m[a.created_by] = (m[a.created_by] || 0) + 1; return m; }, {}) };
}
const deltaHTML = (cur, prev, word, fmtFn = v => avgN(v)) => {   // counts compare as whole numbers ("5", not "5.0")
  if (!prev || !isFinite(prev) || prev === 0 || !cur) return "";
  const pct = Math.round((cur - prev) / prev * 100); if (Math.abs(pct) < 5) return `<em class="delta same">${HT("summary_vs_same", { word })}</em>`;
  return `<em class="delta ${pct > 0 ? "up" : "down"}">${HT("summary_vs", { arrow: pct > 0 ? "▲" : "▼", pct: Math.abs(pct), word, prev: fmtFn(prev) })}</em>`;
};
// Bars per day. series: [{key,label,cls,value(dayActs)}]; stacked when more than one.
function barChart(title, days, s, series, fmtV, unit) {
  const W = 340, H = 120, top = 14, base = H - 18, vals = days.map(d => series.map(se => se.value(d))), tot = vals.map(v => v.reduce((a, b) => a + b, 0));
  const max = Math.max(...tot, 0); if (!max) return "";
  const n = days.length, slot = W / n, bw = Math.max(3, Math.min(26, slot - 4)), y = v => (base - top) * v / max;
  const lbl = i => { const d = new Date(s); d.setDate(d.getDate() + i); return d; };
  const every = n > 14 ? 7 : 1;
  const bars = vals.map((v, i) => { let acc = 0; const x = i * slot + (slot - bw) / 2, d = lbl(i);
    const tip = `${d.toLocaleDateString(DL(), { weekday: "short", day: "numeric", month: "short" })}: ${series.map((se, j) => `${series.length > 1 ? se.label + " " : ""}${fmtV(v[j])}`).join(", ")}`;
    return `<g><title>${esc(tip)}</title><rect class="hit" x="${i * slot}" y="${top}" width="${slot}" height="${base - top}"/>${v.map((val, j) => { if (!val) return ""; const h = Math.max(2, y(val) - (acc ? 2 : 0)), yy = base - y(acc) - y(val); acc += val;
      return `<rect class="${series[j].cls}" x="${x}" y="${yy}" width="${bw}" height="${h}" rx="${j === v.length - 1 || !v.slice(j + 1).some(Boolean) ? 3 : 0}"/>`; }).join("")}</g>`; }).join("");
  const labels = days.map((_, i) => i % every === 0 || n <= 8 ? `<text x="${i * slot + slot / 2}" y="${H - 4}" text-anchor="middle">${n <= 8 ? lbl(i).toLocaleDateString(DL(), { weekday: "narrow" }) : lbl(i).getDate()}</text>` : "").join("");
  const legend = series.length > 1 ? `<div class="chart-legend">${series.map(se => `<span><i class="${se.cls}"></i>${se.label}</span>`).join("")}</div>` : "";
  return `<div class="chart-card"><div class="chart-head"><strong>${title}</strong><small>${HT("summary_c_max", { v: fmtV(max) + (unit ? " " + unit : "") })}</small></div>${legend}
    <svg class="bar-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(HT("summary_c_per_day", { title }))}"><line x1="0" x2="${W}" y1="${base}" y2="${base}"/>${bars}${labels}</svg></div>`;
}
// One day as a 24-hour strip: sleep blocks, feeds, diapers.
function dayStrip(acts, s) {
  const W = 340, x = t => Math.max(0, Math.min(W, (new Date(t) - s) / 86400000 * W));
  const sleeps = acts.filter(a => a.kind === "sleep").map(a => { const st = new Date(a.occurred_at), en = a.ended_at ? new Date(a.ended_at) : new Date(st.getTime() + minOf(a) * 60000);
    return `<rect class="s-sleep" x="${x(st)}" y="8" width="${Math.max(3, x(en) - x(st))}" height="18" rx="3"><title>${esc(recTitle(a.title))} ${fmtTime(st)}${minOf(a) ? " · " + hrs(minOf(a)) : ""}</title></rect>`; }).join("");
  const dots = (kind, cy, cls) => acts.filter(a => a.kind === kind).map(a => `<circle class="${cls}" cx="${x(a.occurred_at)}" cy="${cy}" r="4.5"><title>${esc(recTitle(a.title))} ${fmtTime(a.occurred_at)}</title></circle>`).join("");
  const ticks = [0, 6, 12, 18, 24].map(h => `<text x="${Math.min(W - 8, Math.max(8, W * h / 24))}" y="76" text-anchor="middle">${HT("summary_t_" + h)}</text><line class="tick" x1="${W * h / 24}" x2="${W * h / 24}" y1="4" y2="64"/>`).join("");
  return `<div class="chart-card"><div class="chart-head"><strong>${HT("summary_glance")}</strong></div>
    <div class="chart-legend"><span><i class="s-sleep"></i>${HT("summary_c_sleep")}</span><span><i class="s-feed round"></i>${HT("summary_c_feeds")}</span><span><i class="s-diaper round"></i>${HT("summary_c_diapers")}</span></div>
    <svg class="day-strip" viewBox="0 0 ${W} 80" role="img" aria-label="${esc(HT("summary_glance_aria"))}">${ticks}${sleeps}${dots("feeding", 40, "s-feed")}${dots("food", 40, "s-feed")}${dots("diaper", 56, "s-diaper")}</svg></div>`;
}
async function renderSummary() {
  const vt = viewToken();
  const [s, e] = sumRange(sumPeriod, sumOffset), [ps, pe] = sumRange(sumPeriod, sumOffset - 1);
  // Today is still going: compare it with yesterday up to the same time of day, not with all of yesterday.
  const liveDay = sumPeriod === "day" && sumOffset === 0, cutoff = liveDay ? new Date(ps.getTime() + (Date.now() - s.getTime())) : pe;
  const word = HT(liveDay ? "summary_w_yday_now" : "summary_w_" + sumPeriod);
  const iso = d => d.toISOString(), ld = d => localDate(d);
  const [actRes, msRes, foodRes, wordRes, vaxRes, illRes, docRes, taskRes, growRes] = await Promise.all([
    supabaseClient.from("activities").select("*").eq("baby_id", baby.id).gte("occurred_at", iso(ps)).lt("occurred_at", iso(e)).order("occurred_at", { ascending: true }).limit(10000),
    supabaseClient.from("baby_milestones").select("*").eq("baby_id", baby.id).gte("achieved_on", ld(s)).lt("achieved_on", ld(e)),
    supabaseClient.from("baby_foods").select("food,first_tried_at,reaction,reaction_at").eq("baby_id", baby.id).gte("first_tried_at", iso(s)).lt("first_tried_at", iso(e)),
    supabaseClient.from("baby_words").select("word").eq("baby_id", baby.id).gte("first_said_on", ld(s)).lt("first_said_on", ld(e)),
    supabaseClient.from("vaccinations").select("name,given_on").eq("baby_id", baby.id).eq("status", "given").gte("given_on", ld(s)).lt("given_on", ld(e)),
    supabaseClient.from("illnesses").select("title,started_on").eq("baby_id", baby.id).gte("started_on", ld(s)).lt("started_on", ld(e)),
    supabaseClient.from("documents").select("doctor_name,visit_date").eq("baby_id", baby.id).gte("visit_date", ld(s)).lt("visit_date", ld(e)),
    supabaseClient.from("tasks").select("completed_at,skipped_at").eq("baby_id", baby.id).gte("completed_at", iso(s)).lt("completed_at", iso(e)),
    supabaseClient.from("growth_records").select("measure,value,measured_at").eq("baby_id", baby.id).eq("measure", "weight").lt("measured_at", iso(e)).order("measured_at", { ascending: true })
  ]);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  if (actRes.error) { toast(actRes.error.message); return; }
  // Entries dated in the future (a slip on the date picker) aren't counted as given/done yet.
  const acts = (actRes.data || []).filter(a => new Date(a.occurred_at) <= Date.now() + 300000), cur = acts.filter(a => new Date(a.occurred_at) >= s), prev = acts.filter(a => new Date(a.occurred_at) < s);
  cur.forEach(a => { actsById[a.id] = a; });
  const M = periodMetrics(cur, s, e), P = periodMetrics(prev.filter(a => new Date(a.occurred_at) < cutoff), ps, pe), isDay = sumPeriod === "day", per = k => HT("summary_" + k + (isDay ? "" : "_day")), x = (k, v) => " · " + HT("summary_x_" + k, v);
  const tile = (icon, v, label, d) => `<div class="sum-tile"><span>${icon}</span><strong>${v}</strong><small>${label}</small>${d || ""}</div>`;
  const tiles = [
    tile("🍼", M.feeds ? M.feeds.toFixed(isDay ? 0 : 1) : "—", per("feeds") + (M.ml ? x("ml", { n: Math.round(M.ml) }) : ""), deltaHTML(M.feeds, P.feeds, word)),
    tile("🌙", hrs(M.sleep), per("sleep") + (M.night ? x("night", { h: hrs(M.night) }) : ""), deltaHTML(M.sleep, P.sleep, word, hrs)),
    tile("🧷", M.diapers ? M.diapers.toFixed(isDay ? 0 : 1) : "—", per("diapers") + (M.diapers ? x("wet", { n: M.wet.toFixed(isDay ? 0 : 1) }) : ""), deltaHTML(M.diapers, P.diapers, word)),
    tile("🧸", M.play ? M.play.toFixed(isDay ? 0 : 1) : "—", per("play") + (M.playMin ? x("min", { n: Math.round(M.playMin) }) : ""), deltaHTML(M.play, P.play, word))
  ];
  if (M.meals) tiles.push(tile("🥣", M.meals.toFixed(isDay ? 0 : 1), per("meals"), deltaHTML(M.meals, P.meals, word)));
  if (M.potty) tiles.push(tile("🚽", M.potty, HT("summary_potty"), ""));
  const days = M.days, charts = !M.n ? "" : isDay ? dayStrip(cur, s) : [
    barChart(HT("summary_c_sleep"), days, s, [{ label: HT("summary_c_night"), cls: "s-night", value: d => d.filter(a => a.kind === "sleep" && isNight(a)).reduce((t, a) => t + minOf(a), 0) }, { label: HT("summary_c_naps"), cls: "s-nap", value: d => d.filter(a => a.kind === "sleep" && !isNight(a)).reduce((t, a) => t + minOf(a), 0) }], hrs, ""),
    barChart(HT("summary_c_feeds"), days, s, [{ label: HT("summary_c_feeds"), cls: "s-feedbar", value: d => feedCount(d) }], v => String(v), HT("summary_c_feeds_unit")),
    barChart(HT("summary_c_diapers"), days, s, [{ label: HT("summary_c_diapers"), cls: "s-diaperbar", value: d => d.filter(a => a.kind === "diaper").length }], v => String(v), "")
  ].join("");
  // Highlights
  const H = [];
  // Temperature comes first: a fever is the one thing a parent (or doctor) reading this must not miss.
  const tcs = cur.filter(isTempEntry).map(a => ({ a, c: tempC(a.details) })).filter(x => x.c !== null);
  if (tcs.length) { const hi = tcs.reduce((m, x) => x.c > m.c ? x : m), f = feverLevel(hi.c, hi.a.occurred_at);
    H.push(["🌡️", HT(f ? "summary_h_fever" : "summary_h_temp", { c: hi.c.toFixed(1) }), `${fmt(hi.a.occurred_at)}${f?.urgent ? " · " + HT("summary_h_doctor") : ""} · ${HT(tcs.length > 1 ? "summary_h_readings" : "summary_h_reading_one", { n: tcs.length })}`]); }
  (msRes.data || []).forEach(m => H.push(["🌟", m.title, HT("summary_h_milestone")]));
  (wordRes.data || []).forEach(w => H.push(["🗣️", HT("summary_h_said", { w: w.word, g: kidG(baby) }), HT("summary_h_first_word")]));
  (foodRes.data || []).forEach(f => H.push(["🥄", HT("summary_h_taste", { food: f.food }), f.reaction ? HT("summary_h_reaction", { r: lv(f.reaction) }) : HT("summary_h_new_food")]));
  (vaxRes.data || []).filter(v => looksLikeVaccine(v.name)).forEach(v => H.push(["💉", v.name, HT("summary_h_vax")]));
  (docRes.data || []).forEach(v => H.push(["🩺", v.doctor_name || HT("summary_h_doc_visit"), HT("summary_h_visit")]));
  (illRes.data || []).forEach(i => H.push(["🤒", i.title, HT("summary_h_unwell")]));
  const w = growRes.data || [], wIn = w.filter(r => new Date(r.measured_at) >= s), wBefore = w.filter(r => new Date(r.measured_at) < s).pop();
  if (wIn.length) { const last = wIn[wIn.length - 1], gain = wBefore ? Number(last.value) - Number(wBefore.value) : null; H.push(["⚖️", HT("summary_h_weighed", { kg: Number(last.value).toFixed(2) }), gain !== null ? HT("summary_h_gain", { g: `${gain >= 0 ? "+" : ""}${Math.round(gain * 1000)}`, date: dshort(wBefore.measured_at) }) : HT("summary_h_weight")]); }
  const mems = cur.filter(a => a.kind === "note"), done = (taskRes.data || []).filter(t => !t.skipped_at).length;
  if (done) H.push(["✓", HT(done === 1 ? "summary_h_task_one" : "summary_h_tasks", { n: done }), HT("summary_h_routine")]);
  if (M.meds) H.push(["💊", HT(M.meds === 1 ? "summary_h_dose_one" : "summary_h_doses", { n: M.meds }), HT("summary_h_meds")]);
  // Shared care
  const total = Object.values(M.byParent).reduce((a, b) => a + b, 0), parents = Object.entries(M.byParent).sort((a, b) => b[1] - a[1]);
  const share = total && members.length > 1 ? `<div class="card"><div class="section-head tight"><h3>🤝 ${HT("summary_shared")}</h3><small class="muted">${HT("summary_entries", { n: total })}</small></div>
    ${parents.map(([uid, n]) => `<div class="share-row"><span>${esc((isHi() ? roleWord(whoL(parentName(uid))) : parentName(uid)) || HT("summary_someone"))}</span><b>${HT("summary_entries", { n })}</b></div>`).join("")}</div>` : "";   // who recorded what, as counts: no percentages between parents (no scorekeeping)
  const label = sumLabel(sumPeriod, s, e), isCurrent = sumOffset === 0;
  window._summaryText = [`${baby.name} – ${label}`, (isDay ? "" : HT("summary_s_avg")) + HT("summary_s_line", { feeds: M.feeds.toFixed(1), ml: M.ml ? HT("summary_s_ml", { n: Math.round(M.ml) }) : "", sleep: hrs(M.sleep), diapers: M.diapers.toFixed(1), meals: M.meals ? HT("summary_s_meals", { n: M.meals.toFixed(1) }) : "" }),
    ...H.map(h => `${h[0]} ${h[1]}${h[2] ? " (" + h[2] + ")" : ""}`), mems.length ? HT(mems.length === 1 ? "summary_s_mem_one" : "summary_s_mems", { n: mems.length }) : ""].filter(Boolean).join("\n");
  app.innerHTML = shell(`<div class="no-print">${pageHead(HT("summary_title"), "", "goBack()")}
    <div class="segments sum-periods" role="tablist">${[["day", HT("summary_p_day")], ["week", HT("summary_p_week")], ["month", HT("summary_p_month")]].map(([k, l]) => `<button role="tab" class="${sumPeriod === k ? "on" : ""}" onclick="setSumPeriod('${k}')">${l}</button>`).join("")}</div></div>
    <article class="summary" id="summary">
      <div class="sum-nav"><button class="icon-btn no-print" onclick="shiftSum(-1)" aria-label="${HT("summary_prev")}">‹</button>
        <div><small>${esc(baby.name)} · ${esc(ageAt(isCurrent ? new Date() : new Date(e - 1)))}</small><h2>${esc(label)}</h2>${isCurrent ? `<small class="muted">${HT("summary_so_far")}</small>` : ""}</div>
        <button class="icon-btn no-print" onclick="shiftSum(1)" ${isCurrent ? "disabled" : ""} aria-label="${HT("summary_next")}">›</button></div>
      ${M.n ? `<section class="sum-tiles">${tiles.join("")}</section>
        ${!isDay ? `<p class="small muted">${HT(M.logged === 1 ? "summary_avg_one" : "summary_avg", { n: M.logged })}</p>` : ""}
        ${charts}
        ${H.length ? `<div class="section-head"><h2>✨ ${HT("summary_highlights")}</h2></div><section class="list">${H.map(h => `<div class="list-row"><span class="t-icon tone-butter">${h[0]}</span><span class="t-body"><strong>${esc(h[1])}</strong><small>${esc(h[2])}</small></span></div>`).join("")}</section>` : ""}
        ${mems.length ? `<div class="section-head"><h2>📸 ${HT("summary_memories")}</h2></div><div class="mem-strip">${mems.map(a => { const ph = photoPath(a.details); return `<button class="mem-thumb tone-${ph ? "pink" : "butter"}" onclick="openEntry('${a.id}')"${ph ? ` data-photo="${esc(ph)}"` : ""}><span>${ph ? "" : memEmoji(a.title)}</span><small>${esc(stripPhoto(a.details) || a.title)}</small></button>`; }).join("")}</div>` : ""}
        ${share}`
      : `<div class="empty"><span>🗓️</span>${HT("summary_empty_" + sumPeriod)}</div>`}
      <footer class="r-foot">${HT("summary_foot", { label: esc(label), date: dshort(new Date(), true) })}</footer>
    </article>
    <div class="report-actions no-print"><button class="primary" onclick="window.print()">${HT("summary_pdf")}</button><button class="secondary" onclick="shareSummary()">${HT("summary_share")}</button></div>`);
  window.I18N?.pageLang?.(true);
}
window.setSumPeriod = p => { sumPeriod = p; sumOffset = 0; renderApp(); };
window.shiftSum = n => { sumOffset = Math.min(0, sumOffset + n); renderApp(); };
window.shareSummary = async () => {
  const text = window._summaryText || "";
  try { if (navigator.share) { await navigator.share({ title: HT("summary_s_title", { name: baby.name }), text }); return; } } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); toast(HT("summary_copied")); } catch { toast(HT("summary_no_share")); }
};

/* ---------- AI: Ask AI chat + Speak a log ---------- */
const AI_OFF = "AI features aren't switched on for this app yet.";
const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const getVoiceLang = () => { try { return localStorage.getItem("bc.voiceLang") || "en-IN"; } catch { return "en-IN"; } };
let recognizer = null;
// Speech → text into a textarea/input. Returns false when the browser can't do it.
function startDictation(targetId, btn) {
  if (!SR) return false;
  if (recognizer) { recognizer.stop(); return true; }
  const el = document.getElementById(targetId), base = el.value ? el.value.trim() + " " : "";
  const r = new SR(); recognizer = r; r.lang = getVoiceLang(); r.interimResults = true; r.continuous = true;
  btn?.classList.add("listening");
  r.onresult = ev => { let t = ""; for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; el.value = base + t.trim(); };
  r.onerror = ev => { if (ev.error === "not-allowed") toast(HT("log_v_mic")); };
  r.onend = () => { recognizer = null; btn?.classList.remove("listening"); document.getElementById("voice-go")?.focus(); };
  try { r.start(); } catch { recognizer = null; btn?.classList.remove("listening"); return false; }
  return true;
}
window.toggleDictation = (targetId, btn) => { if (!startDictation(targetId, btn)) toast(HT("log_v_keyboard")); };
async function callAI(body) {
  // Nothing goes to the AI service without the parent's permission (DPDP consent); otherwise the built-in guide answers.
  if (!(await aiAllowed())) return { error: "not_configured", declined: true };
  let res; try { res = await supabaseClient.functions.invoke("ai-assistant", { body: { ...body, baby_id: body.baby_id || baby.id, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata" } }); } catch (e) { res = { error: e }; }
  if (res?.error) return { error: "network", message: "Couldn't reach the assistant. Check your connection and try again." };
  return res.data || { error: "ai_error" };
}

// --- Speak a log ---
let voiceDrafts = [], voiceCtx = null;
window.openVoice = () => {
  if (isOffline()) { toast(NEEDS_NET); return; }
  closeSheet();
  const lang = getVoiceLang();
  // Compact: one line of help, a row with the mic and the language, the text box, and the button.
  openSheet(`<div class="sheet-head"><h2>${HT("speak_log")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("common_close")}">×</button></div>
    <p class="small muted voice-help">${HT("log_v_help")}</p>
    ${SR ? `<div class="voice-row"><button class="mic-big has-obj" id="mic-btn" onclick="toggleDictation('voice-text', this)" aria-label="${HT("log_v_rec")}">${kbObj("mic", "", 56)}<small>${HT("log_v_tap")}</small></button>
      <div class="chips voice-lang">${[["en-IN", "English"], ["hi-IN", "हिंदी"]].map(([v, l]) => `<button class="chip small-chip${lang === v ? " on" : ""}" onclick="setVoiceLang('${v}')">${l}</button>`).join("")}</div></div>` : `<p class="notice small">${HT("log_v_no_sr")}</p>`}
    <div class="field"><label for="voice-text">${HT("log_v_said")} <em>${HT("log_v_said_hint")}</em></label><textarea id="voice-text" rows="2" placeholder="${HT("log_v_ph")}"></textarea></div>
    <button class="primary wide" id="voice-go" onclick="parseVoice()">${HT("log_v_create")}</button>`, HT("log_v_label"));
};
window.setVoiceLang = v => { try { localStorage.setItem("bc.voiceLang", v); } catch { } document.querySelectorAll(".voice-lang .chip").forEach(c => c.classList.toggle("on", c.textContent === (v === "hi-IN" ? "हिंदी" : "English"))); };
window.parseVoice = async () => {
  if (recognizer) recognizer.stop();
  const text = document.getElementById("voice-text").value.trim(); if (!text) { toast(HT("log_v_empty")); return; }
  const ctx = bindChild();   // child context contract: what was said is for the child this sheet was opened for
  const btn = document.getElementById("voice-go"); btn.disabled = true; btn.textContent = HT("log_v_reading");
  const out = await callAI({ action: "parse_log", text, now_local: localDateTime(new Date()) });
  btn.disabled = false; btn.textContent = HT("log_v_create");
  if (!childStillOk(ctx)) { closeSheet(); return; }
  voiceCtx = ctx;
  let entries = out.entries || [], quick = false;
  if (out.error) { entries = localParse(text, new Date()); quick = true;
    // Never show parents a technical/billing message here: say what to try instead.
    if (!entries.length) { toast(HT("log_v_sorry"), 8000); return; } }
  if (!entries.length) { toast(out.note || HT("log_v_nothing"), 6000); return; }
  voiceDrafts = entries; showVoiceDrafts(text, quick ? HT(out.error === "not_configured" ? "log_v_quick_off" : "log_v_quick_down") : "");
};
function showVoiceDrafts(text, note) {
  openSheet(`<div class="sheet-head"><div><h2>${HT("log_v_check")}</h2>${manyKids() && voiceCtx ? `<p class="sheet-sub">${esc(HT("more_notes_for_name", { name: voiceCtx.name }))}</p>` : ""}</div><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("common_close")}">×</button></div>
    <p class="small muted">“${esc(text)}”</p>${note ? `<p class="notice small">${esc(note)}</p>` : ""}
    <section class="voice-drafts">${voiceDrafts.map((e, i) => `<div class="voice-draft${e.uncertain ? " unsure" : ""}" id="vd-${i}">
      <span class="t-icon tone-${kindOf(e.kind).tone}">${kindOf(e.kind).icon}</span>
      <div class="t-body"><strong>${esc(recTitle(e.title))}</strong>${e.details ? `<small>${esc(e.details)}</small>` : ""}${(e.flags || []).map(f => `<small class="due">⚠️ ${esc(f)}</small>`).join("")}
        <input type="datetime-local" id="vd-at-${i}" value="${esc(e.occurred_local)}" max="${localDateTime(new Date())}"></div>
      <button class="sheet-close" onclick="dropDraft(${i})" aria-label="${HT("common_remove")}">×</button></div>`).join("")}</section>
    <button class="primary wide" id="vd-save" onclick="saveVoiceDrafts()">${HT(voiceDrafts.length > 1 ? "log_v_save_n" : "log_v_save_1", { n: voiceDrafts.length })}</button>
    <button class="text-link wide" onclick="openVoice()">${HT("common_try_again")}</button>`, HT("log_v_label"));
}
window.dropDraft = i => { voiceDrafts[i] = null; document.getElementById("vd-" + i)?.remove(); const n = voiceDrafts.filter(Boolean).length; const b = document.getElementById("vd-save"); if (b) { b.textContent = HT(n === 1 ? "log_v_save_1" : "log_v_save_n", { n }); b.disabled = !n; } };
window.saveVoiceDrafts = async () => {
  const rows = voiceDrafts.map((e, i) => e && { e, at: document.getElementById("vd-at-" + i)?.value }).filter(Boolean);
  if (rows.some(r => !r.at)) { toast(HT("log_v_need_time")); return; }
  if (rows.some(r => new Date(r.at) > new Date(Date.now() + 60000))) { toast(HT("log_v_future")); return; }
  const ctx = voiceCtx || bindChild();
  for (const { e } of rows) if (e.kind === "feeding" && !(await feedAmountOk(mlFrom(e.details) || 0))) return;
  let saved = 0;
  for (const { e, at } of rows) {
    // child context contract (CS-06): checked before each write, after the questions above; never the sibling now shown
    if (!childStillOk(ctx)) { if (!saved) closeSheet(); break; }
    if (e.kind === "medicine") {
      // matrix row 29: the same one call as ＋ › Medicine; a draft with no "given / skipped / as needed" is never
      // recorded as given (content audit F-2): it is left for the parent to log from ＋ › Medicine
      const st = (String(e.details || "").match(/Medicine status:\s*(Given|Skipped|As needed)/i) || [])[1];
      if (!st) { toast(HT("log_v_med_status", { title: e.title || "" }), 8000); continue; }
      const outcome = await queueDose({ op: "entry", id: newId(), title: e.title, baby_id: ctx.childId, status: st[0].toUpperCase() + st.slice(1).toLowerCase(), occurred_at: new Date(at).toISOString(), note: String(e.details || "").split(/\s*·\s*/).filter(x => !/^Medicine status:/i.test(x)).join(" · "), show: true });
      if (outcome === "cancelled") continue;
      saved++; continue;
    }
    const { error } = await actInsert({ family_id: familyId, baby_id: ctx.childId, kind: e.kind, title: e.title, details: e.details, occurred_at: new Date(at).toISOString() });
    if (error) { toast(error.message); break; } saved++;
  }
  if (!saved) return;
  const feverDraft = rows.map(({ e, at }) => isTempEntry(e) ? feverLevel(tempC(e.details), new Date(at)) : null).find(Boolean);
  closeSheet(); toast(HT(saved > 1 ? "log_v_saved_n" : "log_v_saved_1", { n: saved }) + (manyKids() ? ` · ${ctx.name}` : "")); scheduleLocalReminders(); homeCache = null; go("home");
  if (feverDraft) showFeverAlert(feverDraft);
};
// A small offline reader for the most common phrases, used when the AI is off or unreachable.
function localParse(text, now) {
  // Split into one phrase per event: "then", ";", full stops, new lines, and "and" when a new action follows it.
  // "…and she burped" belongs to the feed before it, not a new event.
  text = String(text).replace(/,?\s+and\s+(?:she|he|baby)?\s*(didn.?t\s+|did\s+not\s+)?burp(?:ed)?\b/gi, (m, neg) => neg ? " no burp" : " burped");
  // "wet and poop diaper" is one diaper, not two events.
  text = text.replace(/\b(wet|pee)\s+and\s+(poop|poo|dirty|soiled)\b/gi, "$1 + $2").replace(/\b(poop|poo|dirty|soiled)\s+and\s+(wet|pee)\b/gi, "$1 + $2");
  // "and" also starts a new event before a thing that's logged: "bottle 90 ml and a wet diaper", ", a nap from 1 to 2".
  const NEXT = "(?:did|gave|give|changed|change|fed|feed|had|she|he|baby|we|put|went|slept|took|(?:a\\s+|an\\s+|one\\s+)?(?:wet|pee|poop|poo|dirty|soiled|diaper|nappy|nap|sleep|bath|bottle|breast|breastfeed|formula|vitamin|medicine|temperature|temp|fever|tummy|massage))\\b";
  const out = [], segs = String(text).split(new RegExp(`\\s*(?:,?\\s+and then\\s+|,?\\s+then\\s+|;|\\.\\s+|\\n|,?\\s+and\\s+(?=${NEXT})|,\\s+(?=${NEXT}))\\s*`, "i")).filter(Boolean);
  let lastTime = null;
  for (const seg of segs) {
    const s = seg.toLowerCase(); let at = null;
    const ago = s.match(/(\d+)\s*(min|mins|minutes|hour|hours|hr|hrs)\s*(ago|back|pehle)/);
    const clock = s.match(/\b(\d{1,2})(?::|\.)?(\d{2})?\s*(am|pm|a\.m\.|p\.m\.)/);
    // "at 4:30" with no am/pm, or Hindi "4 baje" / "4:30 baje".
    const bare = !clock && (s.match(/\b(?:at|@)\s*(\d{1,2})[:.](\d{2})\b/) || s.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*baje\b/));
    const bareMin = bare ? Number(bare[2] || 0) : 0;
    if (ago) at = new Date(now - Number(ago[1]) * (/^h/.test(ago[2]) ? 60 : 1) * 60000);
    else if (clock) { let h = Number(clock[1]) % 12; if (/^p/.test(clock[3])) h += 12; at = new Date(now); at.setHours(h, Number(clock[2] || 0), 0, 0); if (at > now) at.setDate(at.getDate() - 1); }
    else if (bare && Number(bare[1]) < 24 && bareMin < 60) {
      // No am/pm said: of the possible times (as said, or 12 hours apart), take the latest one that isn't in the future.
      const h = Number(bare[1]), cands = (h >= 13 || h === 0 ? [h] : [h % 12, (h % 12) + 12]).flatMap(hh => [0, -1].map(dd => { const d = new Date(now); d.setDate(d.getDate() + dd); d.setHours(hh, bareMin, 0, 0); return d; }));
      at = cands.filter(d => d <= now).sort((a, b) => b - a)[0];
    }
    // "from 1 pm to 2:30 pm" / "1 se 2:30 baje tak": start time and how long.
    const range = s.match(/(?:from\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:to|till|until|se|-|–)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/);
    let rangeMin = null;
    if (range && (range[3] || range[6] || /sleep|slept|nap|so /.test(s))) {
      const ap2 = range[6] || range[3] || "", ap1 = range[3] || ap2;
      const toH = (h, ap) => { h = Number(h) % 12; return /^p/.test(ap) ? h + 12 : /^a/.test(ap) ? h : h; };
      const st = new Date(now), en = new Date(now);
      st.setHours(toH(range[1], ap1), Number(range[2] || 0), 0, 0); en.setHours(toH(range[4], ap2), Number(range[5] || 0), 0, 0);
      if (!ap1 && !ap2) { while (st > now) st.setHours(st.getHours() - 12); en.setTime(st.getTime() + (((toH(range[4], "") - toH(range[1], "")) * 60 + Number(range[5] || 0) - Number(range[2] || 0) + 720) % 720) * 60000); }
      if (en <= st) en.setDate(en.getDate() + 1);
      if (st > now) { st.setDate(st.getDate() - 1); en.setDate(en.getDate() - 1); }
      rangeMin = Math.round((en - st) / 60000); if (rangeMin > 0 && rangeMin < 16 * 60) at = st; else rangeMin = null;
    }
    at = at || lastTime || new Date(now); lastTime = at;
    const ml = s.match(/(\d+(?:\.\d+)?)\s*(ml|mls|millilit)/), mins = !ago && s.match(/(\d+(?:\.\d+)?)\s*(min|mins|minutes|minute|hour|hours|hr|hrs)\b/);
    const minutes = rangeMin || (mins ? Math.round(Number(mins[1]) * (/^h/.test(mins[2]) ? 60 : 1)) : null), parts = [];
    let kind = null, title = "";
    const medWords = /\b(vitamin|drops?|syrup|paracetamol|calpol|crocin|ibuprofen|medicine|medication|dose|antibiotic|iron|dawa|dawai|tablet)\b/;
    const actMatch = [["Tummy time", /tummy/], ["Massage", /massage|maalish/], ["Reading", /\bread|book|story/], ["Music", /\bsing|sang|song|music|lullaby/], ["Talking", /\btalk|baat/], ["Outdoor", /outdoor|outside|walk|park|fresh air|bahar/], ["Sensory play", /sensory/], ["Play time", /\bplay|played|khel/]].find(([, re]) => re.test(s));
    if (medWords.test(s) && !/\b(fed|breast|bottle|formula|doodh)\b/.test(s)) {
      kind = "medicine";
      const nm = s.match(/(vitamin\s*[a-z0-9]+(?:\s*drops?)?|paracetamol(?:\s*drops?|\s*syrup)?|calpol|crocin(?:\s*drops?)?|ibuprofen|iron\s*drops?|[a-z]+\s+(?:drops?|syrup))/);
      title = nm ? nm[1].replace(/\b\w/g, c => c.toUpperCase()).replace(/\bD3?\b/i, m => m.toUpperCase()) : "Medicine";
      parts.push(`Medicine status: ${/skip|missed|didn.?t give|nahi/.test(s) ? "Skipped" : "Given"}`);
      const dose = s.match(/(\d+(?:\.\d+)?\s*(?:ml|drops?|iu|mg))/); if (dose) parts.push(`Dose: ${dose[1]}`);
    } else if (/\b(temp|temperature|fever|bukhar)\b/.test(s) && s.match(/(\d{2,3}(?:\.\d+)?)/)) {
      kind = "health"; title = "Temperature"; parts.push(`Health detail: ${s.match(/(\d{2,3}(?:\.\d+)?\s*°?\s*[cf]?)\b/)[1].trim().toUpperCase()}`);
    } else if (/breast|feed|fed|bottle|formula|milk|doodh/.test(s)) {
      kind = "feeding"; title = /formula/.test(s) ? "Formula" : /bottle/.test(s) ? "Bottle" : /express|pump/.test(s) ? "Expressed milk" : /breast|side|left|right/.test(s) || !ml ? "Breastfeeding" : "Bottle";
      const side = /both/.test(s) ? "Both" : /right/.test(s) ? "Right" : /left/.test(s) ? "Left" : ""; if (side) { parts.push(`Side: ${side}`); if (title === "Bottle") title = "Breastfeeding"; }
      if (ml) parts.push(`Amount: ${Math.round(Number(ml[1]))} ml`); if (minutes) parts.push(`Duration: ${minutes} min`);
      if (/burp/.test(s)) parts.push(`Burped: ${/no burp|didn.?t burp|not burp/.test(s) ? "No" : "Yes"}`);
    } else if (/diaper|nappy|pee|poop|potty|wet|soiled/.test(s) && !/in (the )?potty/.test(s)) {
      kind = "diaper"; const wet = /wet|pee|urine/.test(s), poo = /poop|poo|potty|stool|soiled|dirty/.test(s); title = wet && poo ? "Wet + poop" : poo ? "Poop" : "Wet";
      const col = s.match(/\b(yellow|mustard|green|brown|black|red|white)\b/); if (col && poo) parts.push(`Diaper colour: ${col[1][0].toUpperCase() + col[1].slice(1)}`);
    } else if (/sleep|slept|nap|so gaya|so gayi/.test(s)) {
      kind = "sleep"; title = /night/.test(s) || (at.getHours() >= 19 || at.getHours() < 6) && !/nap/.test(s) ? "Night sleep" : "Nap"; if (minutes) parts.push(`Duration: ${minutes} min`);
    } else if (/bath|nahla/.test(s)) { kind = "bath"; title = /sponge/.test(s) ? "Sponge bath" : "Full bath"; }
    else if (actMatch) { kind = "activity"; title = actMatch[0]; if (minutes) parts.push(`Duration: ${minutes} min`); }
    if (kind) out.push({ kind, title, details: parts.join(" · "), occurred_local: localDateTime(at), uncertain: true, flags: [] });
  }
  return out.slice(0, 10);
}
window.localParse = localParse;

// --- Ask AI chat ---
let chatMsgs = [], chatBusy = false, chatError = "", chatUrgent = [];
const chatFormat = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<i>$2</i>").split(/\n/).map(l => /^\s*[-•*]\s+/.test(l) ? `<li>${l.replace(/^\s*[-•*]\s+/, "")}</li>` : l ? `<p>${l}</p>` : "").join("").replace(/(<li>.*?<\/li>)+/g, m => `<ul>${m}</ul>`);
// Suggested questions by age: [key, shown label]. The built-in guide matches English words, so a chip always sends the
// English question (I18N.raw.en) even when its label is shown in Hindi.
function chatSuggestions() {
  const m = ageMonths(new Date()), g = m < 4 ? 0 : m < 12 ? 1 : 2;
  return [0, 1, 2, 3].map(i => `assistant_q${g}_${i}`);
}
// Bubbles: the guide's answers carry a quiet "Built-in guide" label; a held answer is marked as waiting for review.
// Urgent lines (⚠️) get the clinical style (never a mascot or 3D object next to them); the family's counts (📊) a calm one.
const CHAT_REVIEWED_RX = /not yet reviewed by a paediatrician|शिशु रोग विशेषज्ञ ने इसकी समीक्षा नहीं/i;
const CHAT_HELD_RX = /waiting for a paediatrician's review|समीक्षा का इंतज़ार/i;
// The built-in guide's urgent lines for a question (guide.js RED_FLAGS, English, Hindi and Hinglish), in the chosen
// language. Deterministic and offline: shown before every answer, AI or guide, and when no answer can be given.
function urgentLines(q) {
  let g = null; try { g = q && window.BCGuide?.answer(q, baby ? ageMonths(new Date()) : null); } catch { return []; }   // never breaks the chat screen
  return (g?.urgentIds || []).map((id, i) => { const k = "assistant_urgent_" + id, t = HT(k); return t === k ? g.urgent[i] : t; });
}
const urgentHtml = list => list.map(u => `<p class="msg-urgent">⚠️ <b>${esc(u)}</b></p>`).join("");
// A guide answer saved before its entry was held (content audit F-2) is held again when shown: the stored text may carry
// numbers that haven't been reviewed. Only the question, the urgent lines, the family's counts and the footer stay.
function reHoldGuide(content) {
  if (!/^📘/.test(content) || CHAT_HELD_RX.test(content) || !window.BCGuide) return content;
  const e = BCGuide.ENTRIES.find(x => GUIDE_HELD.has(x.id) && content.includes(`**${x.q}**`) && content.includes(x.a.split("\n")[0]));
  if (!e) return content;
  const keep = content.split("\n").filter(l => /^(📘|⚠️|📊|_)/.test(l) || l === `**${e.q}**`);
  keep.splice(keep.indexOf(`**${e.q}**`) + 1, 0, baby?.name ? HT("assistant_g_held", { name: baby.name }) : HT("assistant_g_held_nobaby"));
  return keep.join("\n");
}
function chatBubble(m0, i, all) {
  if (m0.role !== "assistant") return `<div class="msg user"><span class="sr-only">${HT("assistant_you")}: </span>${esc(m0.content)}</div>`;
  const m = { ...m0, content: reHoldGuide(String(m0.content || "")) };
  const guide = /^📘/.test(m.content), held = guide && CHAT_HELD_RX.test(m.content);
  // an AI reply always comes after the guide's urgent lines for the question it answers (audit P0-2)
  const prevQ = all && all[i - 1]?.role === "user" ? all[i - 1].content : "";
  const urgent = guide ? "" : urgentHtml(urgentLines(prevQ));
  const body = urgent + chatFormat(m.content).replace(/<p>(⚠️|📊|📘)/g, (x, e) => `<p class="${{ "⚠️": "msg-urgent", "📊": "msg-stat", "📘": "msg-src" }[e]}">${e}`);
  const badge = guide ? `<span class="msg-badge${held ? " held" : ""}">${HT(held ? "assistant_held_badge" : "assistant_guide_badge")}</span>` : "";
  return `<div class="msg assistant${guide ? " guide" : ""}${held ? " held" : ""}"><span class="sr-only">${HT("assistant_answer")}: </span>${badge}${body}${CHAT_REVIEWED_RX.test(m.content) ? "" : `<small class="msg-note">${HT("assistant_ai_note", { note: HT("assistant_review_note") })}</small>`}</div>`;
}
async function renderAssistant() {
  const { data, error } = await supabaseClient.from("ai_messages").select("role,content,created_at").eq("baby_id", baby.id).eq("user_id", session.user.id).eq("kind", "chat").order("created_at", { ascending: true }).limit(100);
  chatMsgs = error ? [] : (data || []);
  paintChat();
}
function paintChat(pending) {
  // The empty state is a calm Boo who is listening; the safety line above it stays plain text (no mascot on it).
  app.innerHTML = shell(`<div class="kb-ask">${pageHead(HT("assistant_title"), esc(HT("assistant_sub", { name: baby.name })), "goBack()")}
    <p class="small muted ai-disclaimer">${HT("assistant_disclaimer")}</p>
    <section class="chat" id="chat" aria-live="polite">${chatMsgs.length ? chatMsgs.map(chatBubble).join("")
      : `<div class="chat-empty"><img class="kb-state ask-boo" src="${KB_STATE("listening")}" alt="" aria-hidden="true" width="120" height="120" loading="lazy"><p>${HT("assistant_empty")}</p><div class="chips" role="group" aria-label="${esc(HT("assistant_try"))}">${chatSuggestions().map(k => `<button class="chip small-chip" data-q="${esc(I18N.raw.en[k] || HT(k))}" onclick="sendChat(this.dataset.q)">${esc(HT(k))}</button>`).join("")}</div></div>`}
      ${pending ? `<div class="msg user">${esc(pending)}</div>${urgentLines(pending).length ? `<div class="msg assistant urgent-first">${urgentHtml(urgentLines(pending))}</div>` : ""}<div class="msg assistant typing" role="status" aria-label="${esc(HT("assistant_typing"))}"><i></i><i></i><i></i></div>` : ""}
      ${chatError && !pending ? `<div class="msg notice-msg" role="alert">${urgentHtml(chatUrgent)}⚠️ ${esc(chatError)}</div>` : ""}</section>
    <div class="chat-bar">${SR ? `<button class="icon-btn mic-small" onclick="toggleDictation('chat-input', this)" aria-label="${esc(HT("assistant_dictate"))}">🎙️</button>` : ""}
      <textarea id="chat-input" rows="1" aria-label="${esc(HT("assistant_input_label"))}" placeholder="${esc(HT("assistant_placeholder"))}" oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,140)+'px'" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendChat()}"></textarea>
      <button class="primary small-btn" onclick="sendChat()" ${chatBusy ? "disabled" : ""}>${HT("assistant_send")}</button></div>
    ${chatMsgs.length ? `<button class="text-link muted wide" onclick="clearChat()">${HT("assistant_clear")}</button>` : ""}</div>`);
  const c = document.getElementById("chat"); c?.lastElementChild?.scrollIntoView({ block: "end" });
}
// Guide answers are HELD unless listed here (content audit F-2): every answer that states a number, an age, a "normal"
// or a "should" waits for a paediatrician's review (clinical register CR-G*). Audit v3 C-13: the five that were shown
// before review (formula amounts, burping, nails, car travel, breastfeeding/latch) also carry care instructions, so they
// are held too until the paediatrician approves them (clinical-review-package.md, G-held list). Nothing is shown unreviewed.
const GUIDE_SHOWN = new Set([]);
const GUIDE_HELD = { has: id => !GUIDE_SHOWN.has(id) };
// Free, offline answers from the built-in guide (guide.js), used whenever the AI can't answer.
async function guideAnswer(msg, reason, k = baby) {   // k: the child the question was asked for (CCA-05)
  const g = window.BCGuide?.answer(msg, k?.date_of_birth ? (Date.now() - new Date(k.date_of_birth + "T00:00:00")) / (86400000 * 30.4375) : ageMonths(new Date()));
  const why = HT("assistant_g_why_" + (["not_configured", "billing", "bad_key", "network"].includes(reason) ? reason : "other"));
  const parts = [`📘 **${HT("assistant_g_source")}** (${why})`];
  const urgent = urgentLines(msg);
  urgent.forEach(u => parts.push(`⚠️ **${u}**`));
  if (g?.entry && GUIDE_HELD.has(g.entry.id)) {
    // interim: detailed advice on medical symptoms waits for a paediatrician's review; only the path to care is shown.
    // Audit C-02: the way to emergency help is always a prominent urgent block on a held answer, never only plain text.
    if (!urgent.length) parts.push(`⚠️ **${HT("assistant_urgent_emergency")}**`);
    parts.push(`**${g.entry.q}**`, k?.name ? HT("assistant_g_held", { name: k.name }) : HT("assistant_g_held_nobaby"));
    if (g.entry.id === "parent-wellbeing") parts.push(HT("assistant_g_wellbeing"));
  } else if (g?.entry) parts.push(`**${g.entry.q}**`, g.entry.a);
  if (g?.entry) {
    // The family's own counts are records, not advice: they show even when the answer itself is held.
    if (g.entry.stat) {
      // Numbers for the days the question asks about ("yesterday", "this week"…), not always today.
      const p = window.BCGuide.periodOf?.(msg, (new Date().getDay() + 6) % 7) || { label: "so far today", from: 0, to: 1 };
      const dayAt = n => { const d = startOfDay(new Date()); d.setDate(d.getDate() + n); return d; };
      const { data } = await supabaseClient.from("activities").select("kind,title,details,data,in_progress,occurred_at,ended_at,baby_id").eq("baby_id", k.id).gte("occurred_at", dayAt(p.from).toISOString()).lt("occurred_at", dayAt(p.to).toISOString());
      const d = (data || []).filter(a => !a.in_progress), days = p.to - p.from;
      const count = g.entry.stat === "diapers" ? d.filter(a => a.kind === "diaper" && (a.data?.pee ?? /wet/i.test(a.title))).length
        : g.entry.stat === "feeds" ? feedCount(d) : d.filter(a => a.kind === "sleep").reduce((t, a) => t + minOf(a), 0);
      const avg = days > 1 && count ? HT("assistant_g_avg", { x: g.entry.stat === "sleep" ? hrs(count / days) : (count / days).toFixed(1) }) : "";
      // the guide names the period in English; each known one has its own key
      const lastN = p.label.match(/^in the last (\d+) full days$/);
      const period = lastN ? HT("assistant_p_lastn", { n: lastN[1] }) : p.label === "so far today" && g.entry.stat === "sleep" ? HT("assistant_p_today_sleep")
        : HT({ "so far today": "assistant_p_today", yesterday: "assistant_p_yesterday", "the day before yesterday": "assistant_p_daybefore", "last week": "assistant_p_lastweek", "this week so far": "assistant_p_thisweek" }[p.label] || "") || p.label;
      const line = g.entry.stat === "sleep" ? HT("assistant_g_sleep", { name: k.name, h: hrs(count), period, avg })
        : HT(`assistant_g_${g.entry.stat === "diapers" ? "diapers" : "feeds"}${count === 1 ? "_one" : ""}`, { name: k.name, n: count, period, avg });
      parts.push(`📊 ${line}`);
    }
    if (g.related.length && !GUIDE_HELD.has(g.entry.id)) parts.push(HT("assistant_g_also", { list: g.related.map(r => r.q).join(" · ") }));
  } else if (!g?.urgent?.length) {
    // nothing matched: the way to emergency help is always there (audit P0-1)
    parts.push(HT("assistant_g_none"), `⚠️ **${HT("assistant_urgent_emergency")}**`, HT("assistant_g_can"));
  }
  parts.push(`_${HT("assistant_g_footer", { note: HT("assistant_review_note") })}_`);
  return parts.join("\n");
}
window.sendChat = async text => {
  if (chatBusy) return;
  const msg = (text ?? document.getElementById("chat-input")?.value ?? "").trim(); if (!msg) return;
  if (recognizer) recognizer.stop();
  // CCA-05: the question and its answer belong to the child it was asked for, even if the parent switches child meanwhile
  const k = baby, fam = familyId, here = () => baby?.id === k?.id;
  chatBusy = true; chatError = ""; chatUrgent = []; paintChat(msg);
  const out = await callAI({ action: "chat", message: msg, baby_id: k.id });
  chatBusy = false;
  if (out.error && out.error !== "limit" && window.BCGuide) {
    // never fail silently: if the built-in answer can't be put together, keep the question and say so
    let reply;
    try { reply = await guideAnswer(msg, out.error, k); }
    catch (e) {
      chatError = HT("assistant_err_show");
      paintChat(); const inp = document.getElementById("chat-input"); if (inp) { inp.value = msg; inp.dispatchEvent(new Event("input")); }
      toast(chatError, 6000); return;
    }
    await supabaseClient.from("ai_messages").insert([{ family_id: fam, baby_id: k.id, kind: "chat", role: "user", content: msg }, { family_id: fam, baby_id: k.id, kind: "chat", role: "assistant", content: reply }]);
    if (!here()) return;   // kept under the child it was asked for; that child's chat shows it when opened
    chatMsgs.push({ role: "user", content: msg }, { role: "assistant", content: reply });
    if (currentTab === "assistant") paintChat(); return;
  }
  if (out.error) {
    chatError = out.error === "not_configured" ? HT("assistant_ai_off") : out.error === "limit" ? HT("assistant_limit_hit") : HT("assistant_err_generic");   // never the AI service's own text (audit C-16)
    chatUrgent = urgentLines(msg);   // the daily limit (or any failure) never hides the urgent line (audit P0-2)
    paintChat(); const inp = document.getElementById("chat-input"); if (inp) { inp.value = msg; inp.dispatchEvent(new Event("input")); }
    toast(chatError, 6000); return;
  }
  if (!here()) return;
  chatMsgs.push({ role: "user", content: msg }, { role: "assistant", content: out.reply });
  if (currentTab === "assistant") paintChat();
};
window.clearChat = async () => {
  if (!await askConfirm(HT("assistant_clear_q"), { ok: HT("assistant_clear_ok"), cancel: HT("assistant_cancel") })) return;
  const { error } = await supabaseClient.from("ai_messages").delete().eq("baby_id", baby.id).eq("user_id", session.user.id).eq("kind", "chat");
  if (error) { toast(error.message); return; } chatMsgs = []; paintChat();
};

/* ---------- Sleep sounds ---------- */
// One <audio> element for the whole app, so sound keeps playing while you use other tabs.
// Each track is a WAV made on the phone (sounds.js) that fades out and ends by itself,
// which also works with the screen locked.
const SOUND_LENGTHS = [["180", "3 min"], ["240", "4 min"], ["600", "10 min"], ["loop", "Keep playing"]];
// Track names and lines come from sounds.js (English); Dreamland shows them through i18n/common.js by track id.
const trackName = t => HT("sounds_n_" + t.id) === "sounds_n_" + t.id ? t.name : HT("sounds_n_" + t.id);
const trackBlurb = t => HT("sounds_b_" + t.id) === "sounds_b_" + t.id ? t.blurb : HT("sounds_b_" + t.id);
const soundLen = () => { try { return localStorage.getItem("bc.soundLen") || "240"; } catch { return "240"; } };
let bcAudio = null, soundNow = null, soundUrl = null, soundTick = null;
function soundAudio() {
  if (bcAudio) return bcAudio;
  bcAudio = new Audio(); bcAudio.id = "bc-audio"; bcAudio.setAttribute("playsinline", ""); bcAudio.preload = "auto";
  try { bcAudio.volume = soundVolume(); } catch { }
  bcAudio.addEventListener("ended", () => { soundNow = null; paintNowPlaying(); });
  bcAudio.addEventListener("pause", () => paintNowPlaying()); bcAudio.addEventListener("play", () => paintNowPlaying());
  bcAudio.addEventListener("durationchange", () => paintNowPlaying());
  document.body.append(bcAudio);
  return bcAudio;
}
const trackOf = id => (window.BCSounds?.TRACKS || []).find(t => t.id === id);
window.playSound = async id => {
  const t = trackOf(id); if (!t) return;
  const a = soundAudio(), len = soundLen();
  if (soundNow === id && a.src && !a.paused) { a.pause(); return; }
  if (soundNow === id && a.src && a.paused && a.currentTime > 0 && !a.ended) { a.play(); return; }
  a.pause(); soundNow = id; try { localStorage.setItem("bc.lastSound", id); } catch { } paintNowPlaying(HT("sounds_preparing"));
  await new Promise(r => setTimeout(r, 30)); // let the screen update before the work
  const file = window.BCSounds.render(id, len === "loop" ? null : Number(len));
  if (soundUrl) URL.revokeObjectURL(soundUrl);
  soundUrl = URL.createObjectURL(new Blob([file], { type: "audio/wav" }));
  a.src = soundUrl; a.loop = len === "loop";
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: trackName(t), artist: HT("sounds_artist", { name: baby?.name || "Kangabooh" }), artwork: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }] });
    navigator.mediaSession.setActionHandler("play", () => a.play());
    navigator.mediaSession.setActionHandler("pause", () => a.pause());
    navigator.mediaSession.setActionHandler("stop", () => stopSound());
  }
  try { await a.play(); } catch { toast(HT("sounds_tap_again")); }
  paintNowPlaying();
};
window.stopSound = () => { if (bcAudio) { bcAudio.pause(); bcAudio.removeAttribute("src"); bcAudio.load(); } soundNow = null; paintNowPlaying(); };
window.setSoundLen = v => {
  try { localStorage.setItem("bc.soundLen", v); } catch { }
  document.querySelectorAll(".sound-lens .chip").forEach(c => c.classList.toggle("on", c.dataset.v === v));
  if (soundNow && bcAudio && !bcAudio.paused) { const id = soundNow; soundNow = null; playSound(id); } // restart with the new length
};
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function paintNowPlaying(status) {
  document.querySelectorAll(".sound-tile").forEach(el => el.classList.toggle("playing", el.dataset.id === soundNow && !!bcAudio && !bcAudio.paused));
  const box = document.getElementById("now-playing"); if (!box) return;
  const t = trackOf(soundNow), a = bcAudio;
  // D-005 (owner-approved, option B): when nothing is playing, the last sound played on this phone is one tap away.
  const last = !t && trackOf((() => { try { return localStorage.getItem("bc.lastSound"); } catch { return null; } })());
  if (!t) { box.innerHTML = last ? `<button class="np-again cat-${soundCat(last)}" onclick="playSound('${last.id}')" aria-label="${esc(HT("sounds_play_again", { name: trackName(last) }))}"><span class="np-icon">${last.icon}</span><span class="t-body"><small class="np-label">${HT("sounds_last")}</small><strong>${esc(HT("sounds_play_again", { name: trackName(last) }))}</strong></span><span class="np-btn" aria-hidden="true">▶</span></button><p class="small muted">${HT("sounds_or_pick")}</p>` : `<p class="small muted">${HT("sounds_tap_one")}</p>`; box.className = last ? "now-playing has-again" : "now-playing"; clearInterval(soundTick); return; }
  const left = a && isFinite(a.duration) && !a.loop ? Math.max(0, a.duration - a.currentTime) : null;
  box.classList.add("on");
  const pct = a && isFinite(a.duration) && a.duration && !a.loop ? (a.currentTime / a.duration) * 100 : 0;
  box.className = `now-playing on cat-${soundCat(t)}`;
  box.innerHTML = `<span class="np-icon">${t.icon}</span><div class="t-body"><small class="np-label">${HT("sounds_now")}</small><strong>${esc(trackName(t))}</strong><small id="np-time">${status || (a?.paused ? HT("sounds_paused") : a?.loop ? HT("sounds_until_stop") : HT("sounds_stops_in", { t: mmss(left ?? Number(soundLen()) ?? 0) }))}</small></div>
    <button class="np-btn" onclick="playSound('${t.id}')" aria-label="${HT(a?.paused ? "sounds_play" : "sounds_pause")}">${a?.paused ? "▶" : "❚❚"}</button><button class="np-btn ghost" onclick="stopSound()" aria-label="${HT("sounds_stop")}">■</button>
    ${a && !a.loop ? `<div class="np-bar" aria-hidden="true"><i id="np-fill" style="width:${pct.toFixed(1)}%"></i></div>` : ""}`;
  clearInterval(soundTick);
  if (a && !a.paused) soundTick = setInterval(() => {
    const el = document.getElementById("np-time"); if (!el || !bcAudio) { clearInterval(soundTick); return; }
    if (isFinite(bcAudio.duration) && !bcAudio.loop) { el.textContent = HT("sounds_stops_in", { t: mmss(Math.max(0, bcAudio.duration - bcAudio.currentTime)) }); const f = document.getElementById("np-fill"); if (f) f.style.width = (bcAudio.currentTime / bcAudio.duration * 100).toFixed(1) + "%"; }
  }, 1000);
}
// Display-only categories for the existing tracks; the sounds themselves are unchanged.
const SOUND_CATS = [["lullaby", "Lullabies", "🌙"], ["noise", "White noise", "🌫️"], ["nature", "Nature", "🌿"], ["womb", "Womb sounds", "💗"]];
const soundCat = t => t.kind === "lullaby" ? "lullaby" : ({ rain: "nature", ocean: "nature", heartbeat: "womb" })[t.id] || "noise";
let soundFilter = "all";
window.setSoundFilter = f => {
  soundFilter = f; haptic(5);
  document.querySelectorAll(".sound-cats .chip").forEach(c => { c.classList.toggle("on", c.dataset.f === f); c.setAttribute("aria-selected", c.dataset.f === f); });
  document.querySelectorAll(".sound-sec").forEach(el => { el.hidden = f !== "all" && el.dataset.cat !== f; });
};
function renderSounds() {
  const tracks = window.BCSounds?.TRACKS || [], len = soundLen();
  const tile = t => `<button class="sound-tile ${t.kind} cat-${soundCat(t)}" data-id="${t.id}" onclick="playSound('${t.id}')" aria-label="${esc(HT("sounds_play_name", { name: trackName(t) }))}"><span class="st-cover"><span class="st-icon">${t.icon}</span><span class="st-play" aria-hidden="true">▶</span></span><span class="st-text"><strong>${esc(trackName(t))}</strong><small>${esc(trackBlurb(t))}</small></span></button>`;
  const cats = SOUND_CATS.filter(([k]) => tracks.some(t => soundCat(t) === k));
  // Kangabooh's little world of dreams: the bedtime film plays once per visit, then the sleeping loop; posters
  // stand in for reduced motion and data saving. Nothing here waits for the film: every control works at once.
  const runSleep = runningTimer("sleep");
  const sleepCard = !timersSupported ? "" : runSleep
    ? `<section class="sw-sleep on" aria-label="${HT("sounds_timer")}"><div><small>${HT("home_nc_asleep_since", { time: fmtTime(runSleep.occurred_at), g: kidG(baby) })}</small><strong data-since="${new Date(runSleep.occurred_at).getTime()}">${clock(Date.now() - new Date(runSleep.occurred_at))}</strong></div><button class="primary sw-wake" onclick="stopTimer('${runSleep.id}')">${HT("stop_sleep", { g: kidG(baby) })}</button></section>`
    : `<section class="sw-sleep" aria-label="${HT("sounds_timer")}"><div><small>${HT("sounds_settling")}</small><strong>${HT("sounds_start_timer")}</strong></div><button class="secondary sw-start" onclick="startTimer('sleep')">${HT("home_start_sleep")}</button></section>`;
  const vol = soundVolume();
  app.innerHTML = shell(`<div class="sw-stage" aria-hidden="true">
      <video class="sw-video sw-loop" muted playsinline loop preload="none" poster="kangaboo/sleep/sleep-loop-poster.webp?v=k1"></video>
      <video class="sw-video sw-intro" muted playsinline preload="none" poster="kangaboo/sleep/bedtime-intro-poster.webp?v=k1"></video>
    </div>
    <header class="page-head sw-head"><div><p class="sw-eyebrow">${HT("sounds_eyebrow")}</p><h1>${HT("sounds_title")}</h1></div><button class="icon-btn head-you" onclick="go('more')" aria-label="${HT("home_profile_settings")}">${navIco("profile", SVG.user, "control", 26)}</button></header>
    <div class="sw-body">
    ${sleepCard}
    <section class="now-playing" id="now-playing" aria-live="polite"></section>
    ${soundVolumeAdjustable() ? `<label class="sw-vol"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/></svg><input type="range" min="0" max="100" value="${Math.round(vol * 100)}" oninput="setSoundVolume(this.value)" aria-label="${HT("sounds_volume")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg></label>` : ""}
    <div class="sound-lens-row"><span class="small muted">${HT("sounds_play_for")}</span><div class="chips sound-lens">${SOUND_LENGTHS.map(([v, l]) => `<button class="chip small-chip${v === len ? " on" : ""}" data-v="${v}" onclick="setSoundLen('${v}')">${v === "loop" ? HT("sounds_keep") : lvDur(l)}</button>`).join("")}</div></div>
    <div class="chips sound-cats" role="tablist" aria-label="${HT("sounds_type")}"><button role="tab" aria-selected="${soundFilter === "all"}" class="chip${soundFilter === "all" ? " on" : ""}" data-f="all" onclick="setSoundFilter('all')">${HT("sounds_all")}</button>${cats.map(([k, l, i]) => `<button role="tab" aria-selected="${soundFilter === k}" class="chip${soundFilter === k ? " on" : ""}" data-f="${k}" onclick="setSoundFilter('${k}')">${i} ${HT("sounds_cat_" + k)}</button>`).join("")}</div>
    ${cats.map(([k, l]) => `<div class="sound-sec" data-cat="${k}"${soundFilter !== "all" && soundFilter !== k ? " hidden" : ""}><div class="section-head"><h2>${HT("sounds_cat_" + k)}</h2></div>
    <section class="sound-grid">${tracks.filter(t => soundCat(t) === k).map(tile).join("")}</section></div>`).join("")}
    <p class="small muted sound-safety" lang="en">Keep the phone at least 2 metres from the cot and the volume low, no louder than a quiet shower. Sound helps settling; it isn't needed all night.</p></div>`);
  paintNowPlaying();
  window.I18N?.pageLang?.(true);
  startSleepFilm();
}
// Volume of the app's own player (iPhones keep volume on the hardware buttons, so the slider is hidden there).
const soundVolume = () => { try { const v = Number(localStorage.getItem("bc.soundVol")); return isFinite(v) && v > 0 ? Math.min(1, v) : 1; } catch { return 1; } };   // full volume unless a parent turned it down
const soundVolumeAdjustable = () => { try { const a = new Audio(); a.volume = 0.5; return a.volume === 0.5 && !/iPad|iPhone|iPod/.test(navigator.userAgent); } catch { return false; } };
window.setSoundVolume = v => { const x = Math.max(0, Math.min(1, Number(v) / 100)); try { localStorage.setItem("bc.soundVol", String(x || 0.01)); } catch { } if (bcAudio) bcAudio.volume = x; };
// The bedtime film (once per visit) hands over to the sleeping loop with a soft cross-fade; posters only when
// motion is reduced or the phone asks to save data. Films pause while the app is hidden; the lullaby keeps playing.
function startSleepFilm() {
  const stage = app.querySelector(".sw-stage"); if (!stage) return;
  const loop = stage.querySelector(".sw-loop"), intro = stage.querySelector(".sw-intro");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
  const src = (v, name) => { v.innerHTML = `<source src="kangaboo/sleep/${name}.webm" type="video/webm"><source src="kangaboo/sleep/${name}.mp4" type="video/mp4">`; v.load(); };   // unversioned on purpose: films stream from the network (Safari won't play range requests from the offline cache); posters cover offline
  if (still) { intro.remove(); stage.classList.add("still"); return; }
  let seen = false; try { seen = sessionStorage.getItem("kb.bedtime") === "1"; sessionStorage.setItem("kb.bedtime", "1"); } catch { }
  src(loop, "sleep-loop");
  if (seen) { intro.remove(); loop.play().catch(() => {}); return; }
  src(intro, "bedtime-intro");
  intro.play().catch(() => { intro.remove(); loop.play().catch(() => {}); });
  let handed = false;
  intro.addEventListener("timeupdate", () => {
    if (handed || !intro.duration || intro.currentTime < intro.duration - 0.9) return;
    handed = true; loop.currentTime = 0; loop.play().catch(() => {});
    intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 850, easing: "ease-in-out", fill: "forwards" }).finished.then(() => intro.remove()).catch(() => {});
  });
  intro.addEventListener("error", () => { intro.remove(); loop.play().catch(() => {}); });
}
document.addEventListener("visibilitychange", () => document.querySelectorAll(".sw-video").forEach(v => {
  if (document.hidden) { v.dataset.wasPlaying = v.paused ? "" : "1"; v.pause(); }
  else if (v.dataset.wasPlaying) v.play().catch(() => {});
}));

/* ---------- WHO growth percentiles ---------- */
const GROWTH = { "Weight": { key: "weight", unit: "kg" }, "Length": { key: "length", unit: "cm" }, "Head circumference": { key: "head", unit: "cm" } };
// Growth points from the growth_records table (Phase 3); falls back to parsing log entries.
const MEASURE_TYPE = { weight: "Weight", length: "Length", height: "Length", head: "Head circumference" };
async function loadGrowthPoints() {
  const { data, error } = await supabaseClient.from("growth_records").select("measure,value,unit,measured_at").eq("baby_id", baby.id).neq("measure", "temperature").order("measured_at", { ascending: true }).limit(1000);
  if (!error) return (data || []).map(r => ({ type: MEASURE_TYPE[r.measure], height: r.measure === "height", value: Math.round(Number(r.value) * 100) / 100, date: r.measured_at, months: ageMonths(r.measured_at) })).filter(p => p.type && p.months >= 0);
  const { data: acts } = await supabaseClient.from("activities").select("kind,title,details,occurred_at").eq("baby_id", baby.id).eq("kind", "growth").order("occurred_at", { ascending: true }).limit(500);
  return growthPoints(acts || []);
}
function growthPoints(acts) {
  return acts.filter(a => a.kind === "growth" && GROWTH[a.title]).map(a => {
    const m = String(a.details || "").match(/Measurement:\s*([0-9]+(?:\.[0-9]+)?)\s*(kg|g|cm|mm)?/i); if (!m) return null;
    let v = Number(m[1]), u = (m[2] || "").toLowerCase();
    if (u === "g" || (GROWTH[a.title].key === "weight" && !u && v > 100)) v = v / 1000;
    if (u === "mm") v = v / 10;
    return { type: a.title, value: Math.round(v * 100) / 100, date: a.occurred_at, months: ageMonths(a.occurred_at) };
  }).filter(p => p && p.months >= 0);
}
function ageMonths(at) { return (new Date(at) - new Date(baby.date_of_birth + "T00:00:00")) / (86400000 * 30.4375); }
function lmsAt(key, sex, months) {
  const t = window.WHO_GROWTH?.[key]?.[sex]; if (!t || months < 0 || months > 60) return null;
  const i = Math.min(59, Math.floor(months)), f = months - i;
  return t[i].map((v, j) => v + (t[i + 1][j] - v) * f);
}
const whoZ = (x, [L, M, S]) => L ? (Math.pow(x / M, L) - 1) / (L * S) : Math.log(x / M) / S;
const whoValue = (z, [L, M, S]) => L ? M * Math.pow(1 + L * S * z, 1 / L) : M * Math.exp(S * z);
function normCdf(z) { // Abramowitz-Stegun approximation
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function percentileText(p) {
  const sex = baby.gender; if (!sex) return "";
  const lms = lmsAt(GROWTH[p.type].key, sex, p.months); if (!lms) return "";
  const z = whoZ(p.value, lms);
  if (!isFinite(z) || Math.abs(z) > 8) return HT("sh_pc_check"); // far beyond even very premature babies: likely a typo or unit mix-up (e.g. 45 for 4.5)
  const pc = normCdf(z) * 100;
  if (pc < 1) return HT("sh_pc_below1");
  if (pc > 99) return HT("sh_pc_above99");
  const n = Math.round(pc), sfx = window.I18N?.lang === "hi" ? "" : n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
  return HT("sh_pc_n", { n: n + sfx });
}
function growthChart(type, pts) {
  const key = GROWTH[type].key, sex = baby.gender, W = 320, H = 200, pl = 34, pr = 12, pt = 14, pb = 34;
  const maxAge = Math.max(ageMonths(new Date()), ...pts.map(p => p.months));
  const x1 = Math.min(60, maxAge < 6 ? 6 : maxAge < 12 ? 12 : maxAge < 24 ? 24 : 60);
  const xs = []; for (let m = 0; m <= x1; m += x1 / 48) xs.push(m);
  const curve = z => xs.map(m => [m, whoValue(z, lmsAt(key, sex, m))]);
  const P = { p3: curve(-1.881), p15: curve(-1.036), p50: curve(0), p85: curve(1.036), p97: curve(1.881) };
  const ys = [...P.p3, ...P.p97].map(c => c[1]).concat(pts.map(p => p.value));
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  const X = m => pl + (m / x1) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0 || 1)) * (H - pt - pb);
  const line = c => c.map(([m, v]) => `${X(m).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  const band = (lo, hi) => `${line(lo)} ${line(hi.slice().reverse())}`;
  const step = x1 <= 6 ? 1 : x1 <= 12 ? 2 : x1 <= 24 ? 3 : 12;
  const ticksX = []; for (let m = 0; m <= x1; m += step) ticksX.push(m);
  const ystep = (y1 - y0) > 20 ? 5 : (y1 - y0) > 8 ? 2 : 1; const ticksY = []; for (let v = y0; v <= y1; v += ystep) ticksY.push(v);
  const own = pts.filter(p => p.months <= x1), lastPt = own[own.length - 1];
  const name = HT(GM_SHORT[type]);
  // Vector only (dense clinical chart); numbers are tabular (CSS) and the scales are the real WHO values.
  return `<svg class="who-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(HT("growth_chart_label", { what: name }))}">
    <text class="tick unit" x="${pl - 5}" y="${pt - 5}" text-anchor="end">${GROWTH[type].unit}</text>
    ${ticksY.map(v => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tick" x="${pl - 5}" y="${Y(v) + 3}" text-anchor="end">${v}</text>`).join("")}
    ${ticksX.map(m => `<text class="tick" x="${X(m)}" y="${H - pb + 13}" text-anchor="middle">${m}</text>`).join("")}
    <text class="tick axis" x="${(pl + W - pr) / 2}" y="${H - 3}" text-anchor="middle">${HT("growth_axis_months")}</text>
    <polygon class="band-outer" points="${band(P.p3, P.p97)}"/><polygon class="band-inner" points="${band(P.p15, P.p85)}"/>
    <polyline class="median" points="${line(P.p50)}"/>
    ${own.length > 1 ? `<polyline class="baby-line" points="${own.map(p => `${X(p.months).toFixed(1)},${Y(p.value).toFixed(1)}`).join(" ")}"/>` : ""}
    ${own.map(p => `<circle class="baby-pt${p === lastPt ? " last" : ""}" cx="${X(p.months).toFixed(1)}" cy="${Y(p.value).toFixed(1)}" r="${p === lastPt ? 5 : 3.5}"/>`).join("")}
  </svg>`;
}

/* ---------- Growth & stats screen ---------- */
let growthChartType = "Weight";
window.setGrowthChart = t => { growthChartType = t; animateNext = false; renderStats(); };
const GM_SHORT = { "Weight": "growth_weight", "Length": "growth_height", "Head circumference": "growth_head" };
const gmDate = d => new Date(d).toLocaleDateString(DL(), { day: "numeric", month: "short" });
const gmChange = (d, unit) => `${d >= 0 ? "+" : "−"}${unit === "kg" ? Math.round(Math.abs(d) * 1000) + " g" : Math.abs(d).toFixed(1) + " cm"}`;
// The percentile as the Growth screen shows it, in the chosen language (percentileText already follows the language, so
// its result is compared with the same keys; comparing with English text gave "पर्सेंटाइल NaN" in Hindi).
function gmPc(p, short) {
  const t = percentileText(p); if (!t) return "";
  if (t === HT("sh_pc_check")) return HT("growth_pc_check");
  if (t === HT("sh_pc_below1")) return HT(short ? "growth_pc_below1_short" : "growth_pc_below1");
  if (t === HT("sh_pc_above99")) return HT(short ? "growth_pc_above99_short" : "growth_pc_above99");
  const ord = t.replace(" percentile", "");
  return HT(short ? "growth_pc_short" : "growth_pc", { ord, n: parseInt(ord, 10) });
}
async function renderStats() {
  const vt = viewToken();
  const pts = await loadGrowthPoints();
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  // --- physical growth: one card per measure (the cards pick the chart), one chart at a time ---
  const icon = { "Weight": "⚖️", "Length": "📏", "Head circumference": "⭕" };
  const types = Object.keys(GROWTH), series = t => pts.filter(p => p.type === t), unitOf = t => GROWTH[t].unit;
  if (!series(growthChartType).length) growthChartType = types.find(t => series(t).length) || "Weight";
  const mCard = t => {
    const own = series(t), last = own[own.length - 1], prev = own[own.length - 2], pc = last ? gmPc(last, true) : "", warn = last && percentileText(last) === "check this value";
    return `<button class="m-card${t === growthChartType ? " on" : ""}" onclick="setGrowthChart('${t}')" aria-pressed="${t === growthChartType}">
      <span class="m-top"><span class="m-icon" aria-hidden="true">${icon[t]}</span>${HT(GM_SHORT[t])}</span>
      ${last ? `<strong>${last.value}<small> ${unitOf(t)}</small></strong><small class="m-date">${gmDate(last.date)}</small>${prev ? `<em class="m-change">${HT("growth_change_since", { change: `<b>${gmChange(last.value - prev.value, unitOf(t))}</b>`, date: gmDate(prev.date) })}</em>` : `<em class="m-change muted">${HT("growth_first_record")}</em>`}${pc ? `<span class="m-pc${warn ? " warn" : ""}">${pc}</span>` : ""}`
        : `<strong class="muted">—</strong><em class="m-change muted">${HT("growth_not_measured")}</em>`}</button>`;
  };
  const own = series(growthChartType), last = own[own.length - 1], u = unitOf(growthChartType), name = HT(GM_SHORT[growthChartType]), rev = own.slice().reverse();
  const pcLast = last ? gmPc(last) : "";
  const chart = own.length ? `<div class="chart-block"><div class="chart-head"><strong>${name}</strong><span><b class="gr-num">${last.value} ${u}</b>${pcLast ? ` · <b>${pcLast}</b>` : ""}</span></div>
      ${baby.gender ? growthChart(growthChartType, own) : ""}<small class="gr-meta">${HT(own.length === 1 ? "growth_last_measured_one" : "growth_last_measured", { date: fmt(last.date), n: own.length })}</small></div>
      <div class="m-history" aria-label="${esc(HT("growth_history_label", { what: name }))}"><h3 class="gr-sub">${HT("growth_history_title")}</h3>${rev.slice(0, 6).map((p, i) => { const prev = rev[i + 1], pc = gmPc(p, true);
        return `<div class="mh-row"><span class="mh-date">${dshort(p.date)}<small>${esc(ageAt(p.date))}</small></span><strong>${p.value} ${u}</strong><span class="mh-change">${prev ? gmChange(p.value - prev.value, u) : HT("growth_first")}</span><span class="mh-pc">${pc}</span></div>`; }).join("")}${own.length > 6 ? `<small class="muted">${HT("growth_showing_latest", { n: own.length })}</small>` : ""}</div>`
    : `<div class="empty small compact"><span>${icon[growthChartType]}</span>${HT("growth_none_of", { what: name })} <button class="text-link" onclick="quickLog('growth')">${HT("growth_add_one")}</button></div>`;
  const legend = baby.gender ? `<div class="gr-key"><span><i class="sw outer" aria-hidden="true"></i>${HT("growth_key_outer")}</span><span><i class="sw inner" aria-hidden="true"></i>${HT("growth_key_inner")}</span><span><i class="sw med" aria-hidden="true"></i>${HT("growth_key_median")}</span><span><i class="sw baby" aria-hidden="true"></i>${esc(baby.name)}</span></div>
      <details class="gr-about"><summary>${HT("growth_about_title")}</summary><p class="small muted">${HT("growth_about_body")}</p></details>`
    : `<p class="small muted">${HT("growth_set_gender", { name: esc(baby.name) })}</p>`;
  app.innerHTML = shell(`${growthHead()}
    <div class="section-head"><h2>${HT("growth_physical")}</h2><button class="text-link" onclick="quickLog('growth')">${HT("growth_add")}</button></div>
    ${pts.length ? `<section class="m-cards">${types.map(mCard).join("")}</section>
      <div class="card growth-card">${chart}${legend}</div>`
      : `<div class="growth-empty"><span class="t-icon tone-mint has-obj">${kbObj("tape", "", 56)}</span><div><strong>${HT("growth_empty_title")}</strong><small>${HT("growth_empty_body")}</small></div><button class="secondary small-btn" onclick="quickLog('growth')">${HT("growth_add")}</button></div>`}
    <button class="list-row week-link" onclick="sumPeriod='week';sumOffset=0;go('summary')"><span class="t-icon tone-lilac" aria-hidden="true">📊</span><span class="t-body"><strong>${HT("growth_week_title")}</strong><small>${HT("growth_week_sub")}</small></span><span class="chev" aria-hidden="true">${SVG.right}</span></button>`);
  gmMark("scr-growth");
}

/* ---------- Health passport (P1-5) ----------
   One printable page per child, built only from records already in the app: no new data, no advice, no inferred
   status. Anything not recorded says "not recorded". Parents, and caregivers with health access, only. */
async function renderPassport() {
  const head = `<div class="no-print">${pageHead(HT("health_pp_title"), HT("health_pp_sub", { name: esc(baby.name) }), "goBack()")}`;
  I18N.pageLang?.(true);
  if (!canSeeHealth()) { app.innerHTML = shell(head + `<div class="card notice-card kb-gate"><span class="kb-gate-ico" aria-hidden="true">🔒</span><p class="small muted">${HT("health_pp_gate")}</p></div></div>`); return; }
  app.innerHTML = shell(head + `</div><div class="sk-page"></div>`);
  const kid = baby, q = t => supabaseClient.from(t).select("*").eq("baby_id", kid.id);
  const [mpR, vaxR, medR, illR, foodR, pts] = await Promise.all([q("medical_profiles"), q("vaccinations").order("due_on"), q("medications").eq("active", true), q("illnesses").order("started_on", { ascending: false }).limit(10), q("baby_foods"), loadGrowthPoints().catch(() => [])]);
  if (baby?.id !== kid.id || currentTab !== "passport") return;   // switched away while loading
  const failed = [["health_pp_part_summary", mpR], ["health_pp_part_vaccines", vaxR], ["health_pp_part_meds", medR], ["health_pp_part_ills", illR], ["health_pp_part_foods", foodR]].filter(([, r]) => r.error).map(([n]) => HT(n));
  const mp = mpR.data?.[0] || {}, NR = `<span class="muted">${HT("health_not_recorded")}</span>`, list = a => (a || []).length ? a.map(esc).join(", ") : NR, d = x => x ? esc(dshort(String(x).length === 10 ? x + "T12:00:00" : x, true)) : "";
  const vax = (vaxR.data || []).filter(v => v.status !== "review" && looksLikeVaccine(v.name)), given = vax.filter(v => v.status === "given");
  const latest = Object.keys(GROWTH).map(t => (pts || []).filter(p => p.type === t).pop()).filter(Boolean);
  const foodWatch = (foodR.data || []).filter(f => f.allergy || f.reaction);
  const row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`, sec = (t, b) => `<section class="r-sec"><h3>${t}</h3>${b}</section>`, none = k => `<p class="small muted">${HT(k)}</p>`;
  const sex = kid.gender === "boy" ? HT("health_boy") : kid.gender === "girl" ? HT("health_girl") : "";
  const measure = t => HT("health_measure_" + (GROWTH[t]?.key === "length" ? "height" : GROWTH[t]?.key || "weight"));
  app.innerHTML = shell(`${head}<div class="report-actions"><button class="primary" onclick="window.print()">🖨 ${HT("health_print")}</button></div></div>
    <article class="report passport" id="passport">
      <header class="r-head"><div><small>${HT("health_pp_brand")}</small><h2>${esc(kid.name)}</h2><p>${[sex, HT("health_born_on", { date: dshort(kid.date_of_birth + "T12:00:00", true) }), ageText()].filter(Boolean).map(esc).join(" · ")}</p></div><p class="r-period"><small>${HT("health_prepared", { date: d(localDate(new Date())) })}</small></p></header>
      ${failed.length ? `<p class="notice small">${HT("health_pp_failed", { list: failed.join(", ") })}</p>` : ""}
      ${sec(HT("health_pp_key_facts"), `<table class="r-table pp-facts">${row(HT("health_blood_group"), mp.blood_group ? esc(mp.blood_group) : NR)}${row(HT("health_allergies"), list(mp.allergies))}${row(HT("health_conditions"), list(mp.conditions))}${row(HT("health_paediatrician"), mp.paediatrician ? esc(mp.paediatrician) + (mp.paediatrician_phone ? " · " + esc(mp.paediatrician_phone) : "") : NR)}</table>`)}
      ${sec(HT("health_pp_birth"), `<table class="r-table">${row(HT("health_pp_born_at"), mp.gestation_weeks ? HT("health_weeks_n", { n: esc(mp.gestation_weeks) }) : NR)}${row(HT("health_pp_birth_weight"), mp.birth_weight_kg ? `${esc(mp.birth_weight_kg)} kg` : NR)}${row(HT("health_pp_birth_length"), mp.birth_length_cm ? `${esc(mp.birth_length_cm)} cm` : NR)}</table>`)}
      ${sec(HT("health_pp_vax_given", { n: given.length }), given.length ? `<table class="r-table"><tr><th>${HT("forms_vaccine")}</th><th>${HT("health_date")}</th></tr>${given.map(v => `<tr><td>${esc(v.name)}</td><td>${d(v.given_on) || NR}</td></tr>`).join("")}</table>` : none("health_pp_no_vax"))}
      ${sec(HT("health_pp_current_meds"), (medR.data || []).length ? `<ul class="r-list">${medR.data.map(m => `<li><b>${esc(m.name)}</b>${m.dose ? " · " + esc(m.dose) : ""}${m.repeat_hours ? " · " + HT("health_every_h", { n: m.repeat_hours }) : ""}${m.end_on ? " · " + HT("health_until", { date: d(m.end_on) }) : ""}</li>`).join("")}</ul>` : none("health_pp_no_meds"))}
      ${sec(HT("health_pp_recent_ills"), (illR.data || []).filter(i => i.was_sick).length ? `<ul class="r-list">${illR.data.filter(i => i.was_sick).map(i => `<li><b>${d(i.started_on)}${i.ended_on ? " – " + d(i.ended_on) : " " + HT("health_ongoing_paren")}</b> ${esc(i.title)}${i.diagnosis ? " – " + esc(i.diagnosis) : ""}</li>`).join("")}</ul>` : none("health_none_recorded_dot"))}
      ${sec(HT("health_pp_latest_growth"), latest.length ? `<table class="r-table"><tr><th>${HT("health_measure")}</th><th>${HT("health_latest")}</th><th>${HT("health_date")}</th></tr>${latest.map(p => `<tr><td>${measure(p.type)}</td><td>${p.value} ${GROWTH[p.type].unit}</td><td>${d(p.date)}</td></tr>`).join("")}</table>` : none("health_pp_no_growth"))}
      ${sec(HT("health_pp_food"), foodWatch.length ? `<ul class="r-list">${foodWatch.map(f => `<li><b>${esc(f.food)}</b>${f.reaction ? ` – ${esc(f.reaction)}` : ""}${f.allergy ? " – " + HT("health_avoiding") : ""}</li>`).join("")}</ul>` : none("health_none_recorded_dot"))}
      <footer class="r-foot">${HT("health_pp_foot")}</footer>
    </article>`);
}
/* ---------- Doctor report ---------- */
let reportDays = 7;
window.setReportDays = n => { reportDays = n; renderReport(); };
async function renderReport() {
  const vt = viewToken();
  const from = startOfDay(new Date()); from.setDate(from.getDate() - (reportDays - 1));
  const [{ data: acts, error }, { data: growthActs }, { data: tasks }, { data: visits }, illRes, vaxRepRes, medRes, tempRes, msRes, foodRes, wordRes, apptRes] = await Promise.all([
    supabaseClient.from("activities").select("*").eq("baby_id", baby.id).gte("occurred_at", from.toISOString()).lte("occurred_at", new Date(Date.now() + 300000).toISOString()).order("occurred_at", { ascending: true }).limit(5000),
    loadGrowthPoints().then(data => ({ data })),
    supabaseClient.from("tasks").select("*").eq("baby_id", baby.id).order("due_at", { ascending: true }),
    supabaseClient.from("documents").select("*").eq("baby_id", baby.id).gte("visit_date", localDate(from)).order("visit_date", { ascending: false }),
    supabaseClient.from("illnesses").select("*").eq("baby_id", baby.id).order("started_on", { ascending: false }),
    supabaseClient.from("vaccinations").select("*").eq("baby_id", baby.id).order("due_on"),
    supabaseClient.from("medical_profiles").select("*").eq("baby_id", baby.id),
    supabaseClient.from("growth_records").select("value,measured_at").eq("baby_id", baby.id).eq("measure", "temperature").gte("measured_at", from.toISOString()).order("measured_at"),
    supabaseClient.from("baby_milestones").select("*").eq("baby_id", baby.id).order("achieved_on", { ascending: true }),
    supabaseClient.from("baby_foods").select("*").eq("baby_id", baby.id),
    supabaseClient.from("baby_words").select("word").eq("baby_id", baby.id),
    supabaseClient.from("appointments").select("starts_at,doctor_name,reason,notes,status").eq("baby_id", baby.id).eq("status", "scheduled").gte("starts_at", new Date(Date.now() - 6 * 3600000).toISOString()).order("starts_at").limit(1)
  ]);
  if (viewStale(vt)) return;   // child context contract: a late answer for another child or screen is dropped
  const nextVisit = apptRes?.data?.[0] || null;
  const msAll = msRes?.data || [], msPeriod = msAll.filter(m => m.achieved_on >= localDate(from)), foodsAll = foodRes?.data || [], wordsN = (wordRes?.data || []).length;
  const foodWatch = foodsAll.filter(f => f.allergy || f.reaction), pottyActs = (acts || []).filter(a => a.kind === "potty");
  const vaxAll = (vaxRepRes?.data || []).filter(v => v.status !== "review"), mp = medRes?.data?.[0] || null, temps = tempRes?.data || [];
  const allIlls = (illRes?.data || []).filter(i => i.was_sick), periodIlls = allIlls.filter(i => (i.ended_on || "9999") >= localDate(from));
  if (error) { toast(error.message); return; }
  const days = dailySummary(acts || [], reportDays), n = reportDays, loggedDays = days.filter(d => d.logged).length;
  const avg = k => dayAvg(days, k);
  const pts = growthActs || [];
  const latest = Object.keys(GROWTH).map(t => pts.filter(p => p.type === t).pop()).filter(Boolean);
  const meds = (acts || []).filter(a => a.kind === "medicine"), medNames = [...new Set(meds.map(a => a.title))];
  const health = (acts || []).filter(a => a.kind === "health" && !/^Unwell:/.test(a.title || ""));
  // Only real vaccine names go in a report for the doctor (older rows read from charts held text like "2 and 3 (as shown in chart)").
  const vax = vaxAll.filter(v => looksLikeVaccine(v.name)), vGiven = vax.filter(v => v.status === "given"), vNext = vax.filter(v => v.status === "scheduled" && !isAutoDose(v)).slice(0, 5);
  const healthLine = a => { const d = stripPhoto(a.details || ""); if (!isTempEntry(a)) return d; const c = tempC(d); return c === null ? d : `${c.toFixed(1)} °C${feverLevel(c, a.occurred_at) ? " " + HT("health_r_fever_paren") : ""}`; };
  const schedules = (tasks || []).filter(t => t.category === "medicine" && !t.completed_at);
  const dstr = d => dshort(d, true);
  const sex = baby.gender === "boy" ? HT("health_boy") : baby.gender === "girl" ? HT("health_girl") : "";
  const sec = (title, body) => body ? `<section class="r-sec"><h3>${title}</h3>${body}</section>` : "";
  const measure = t => HT("health_measure_" + (GROWTH[t]?.key === "length" ? "height" : GROWTH[t]?.key || "weight"));
  const ongoing = " " + HT("health_ongoing_paren"), plural = (n, one, many, v = {}) => HT(n === 1 ? one : many, { n, ...v });
  const report = `<article class="report" id="report">
    <header class="r-head"><div><small>${HT("health_r_brand")}</small><h2>${esc(baby.name)}</h2>
      <p>${[sex, HT("health_born_on", { date: dstr(baby.date_of_birth + "T12:00:00") }), ageText()].filter(Boolean).map(esc).join(" · ")}</p></div>
      <p class="r-period">${dstr(from)} – ${dstr(new Date())}<br><small>${HT("health_r_period", { n, logged: loggedDays, date: dstr(new Date()) })}</small></p></header>
    ${mp && (mp.blood_group || mp.allergies?.length || mp.conditions?.length) ? `<p class="small r-med"><b>${HT("health_blood_group")}:</b> ${esc(mp.blood_group || "—")} · <b>${HT("health_allergies")}:</b> ${esc((mp.allergies || []).join(", ") || HT("health_r_none_known"))} · <b>${HT("health_conditions")}:</b> ${esc((mp.conditions || []).join(", ") || HT("health_r_none"))}</p>` : ""}
    <div class="stat-grid r-stats"><div><strong>${avgN(avg("feeds"))}</strong><small>${HT("health_r_feeds_day")}</small></div><div><strong>${Math.round(avg("ml")) || "—"}${avg("ml") ? " ml" : ""}</strong><small>${HT("health_r_bottle_day")}</small></div><div><strong>${hrs(avg("sleepMin"))}</strong><small>${HT("health_r_sleep_day")}</small></div><div><strong>${avg("wet").toFixed(1)} / ${avg("poop").toFixed(1)}</strong><small>${HT("health_r_wet_poop")}</small></div></div>
    <p class="small muted">${HT("health_r_avg_note")}</p>
    ${sec(HT("health_r_covers"), coverageHTML(acts || [], from, n))}
    ${nextVisit && nextVisit.notes ? sec(nextVisit.starts_at ? HT("health_r_questions_on", { date: esc(dstr(nextVisit.starts_at)) }) : HT("health_r_questions"), `<ul class="r-list r-questions">${nextVisit.notes.split(/\n+|(?<=\?)\s+/).map(q => q.trim()).filter(Boolean).map(q => `<li>${esc(q)}</li>`).join("")}</ul>`) : ""}
    ${sec(HT("health_r_daily_log"), summaryTable(days))}
    ${sec(HT("health_r_growth"), latest.length ? `<table class="r-table"><tr><th>${HT("health_measure")}</th><th>${HT("health_latest")}</th><th>${HT("health_date")}</th><th>WHO</th></tr>${latest.map(p => `<tr><td>${measure(p.type)}</td><td>${p.value} ${GROWTH[p.type].unit}</td><td>${dstr(p.date)}</td><td>${percentileText(p) || "—"}</td></tr>`).join("")}</table>` : "")}
    ${sec(HT("health_tab_meds"), (medNames.length || schedules.length) ? `${medNames.length ? `<table class="r-table"><tr><th>${HT("health_medicine")}</th><th>${HT("health_r_given_col")}</th><th>${HT("health_r_skipped_col")}</th><th>${HT("health_r_last_given")}</th></tr>${medNames.map(m => { const r = meds.filter(a => a.title === m), g = r.filter(a => /Given/.test(a.details || "")), lg = g[g.length - 1]; return `<tr><td>${esc(m)}</td><td>${g.length}</td><td>${r.filter(a => /Skipped/.test(a.details || "")).length}</td><td>${lg ? fmt(lg.occurred_at) : "—"}</td></tr>`; }).join("")}</table>` : ""}${schedules.length ? `<p class="small">${HT("health_r_schedule", { list: schedules.map(t => `${esc(t.title)}${t.repeat_hours ? " (" + hRepeat(t.repeat_hours).toLowerCase() + ")" : ""}${t.description ? " – " + esc(t.description) : ""}`).join("; ") })}</p>` : ""}` : "")}
    ${sec(HT("health_r_illnesses"), periodIlls.length ? `<ul class="r-list">${periodIlls.map(i => `<li><b>${dstr(i.started_on + "T12:00:00")}${i.ended_on ? " – " + dstr(i.ended_on + "T12:00:00") : ongoing}</b> ${esc(i.title)}${i.diagnosis ? " – " + esc(i.diagnosis) : ""}${(i.medicines || []).length ? `<br><small>${HT("health_r_meds_list", { list: i.medicines.map(m => esc(medLine(m))).join("; ") })}</small>` : ""}</li>`).join("")}</ul><p class="small muted">${HT("health_r_unwell_times", { n: allIlls.filter(i => new Date(i.started_on) > new Date(Date.now() - 365 * 86400000)).length })}</p>` : "")}
    ${sec(HT("health_r_health_notes"), health.length ? `<ul class="r-list">${health.map(a => `<li><b>${fmt(a.occurred_at)}</b> ${esc(recTitle(a.title))}${healthLine(a) ? " – " + esc(detailsText(healthLine(a))) : ""}</li>`).join("")}</ul>` : "")}
    ${sec(HT("health_tab_vaccines"), vax.length ? `<p class="small"><b>${HT("health_r_vax_given", { n: vGiven.length })}</b> ${vGiven.length ? vGiven.map(v => `${esc(v.name)} (${dstr(v.given_on + "T12:00:00")})`).join("; ") : HT("health_r_none_recorded_lc")}</p>${vNext.length ? `<p class="small"><b>${HT("health_r_next_due")}</b> ${vNext.map(v => `${esc(v.name)} (${v.due_on ? dstr(v.due_on + "T12:00:00") : HT("health_r_date_not_set_lc")})`).join("; ")}</p>` : ""}` : "")}
    ${sec(HT("health_r_temperature"), temps.length ? `<p class="small">${HT(temps.length > 1 ? "health_r_readings" : "health_r_reading", { n: temps.length, c: Math.max(...temps.map(t => Number(t.value))).toFixed(1) })}${temps.some(t => Number(t.value) >= 38) ? " " + HT("health_r_at_or_above", { n: temps.filter(t => Number(t.value) >= 38).length }) : ""}.</p>` : "")}
    ${sec(HT("health_r_development"), msAll.length || wordsN ? `<p class="small">${plural(msAll.length, "health_r_milestone", "health_r_milestones")}${wordsN ? " · " + plural(wordsN, "health_r_word", "health_r_words") : ""}.</p>${msPeriod.length ? `<ul class="r-list">${msPeriod.map(m => `<li><b>${dstr(m.achieved_on + "T12:00:00")}</b> ${esc(m.title)}</li>`).join("")}</ul>` : ""}` : "")}
    ${sec(HT("health_r_food"), foodsAll.some(f => f.times > 0) ? `<p class="small">${HT("health_r_foods_tried", { n: foodsAll.filter(f => f.times > 0).length })}${foodWatch.length ? ` <b>${HT("health_r_reactions")}</b> ${foodWatch.map(f => `${esc(f.food)}${f.reaction ? ` (${esc(f.reaction)}, ${dstr(f.reaction_at)})` : ""}${f.allergy ? " – " + HT("health_avoiding") : ""}`).join("; ")}` : " " + HT("health_r_no_reactions")}</p>` : "")}
    ${sec(HT("health_r_potty"), pottyActs.length ? `<p class="small">${HT("health_r_potty_line", { ok: pottyActs.filter(a => a.data?.success ?? /in potty/i.test(a.title)).length, acc: pottyActs.filter(a => a.data?.accident ?? /accident/i.test(a.title)).length })}</p>` : "")}
    ${sec(HT("health_r_visits"), (visits || []).length ? `<ul class="r-list">${visits.map(v => `<li><b>${dstr(v.visit_date + "T12:00:00")}</b> ${esc(v.doctor_name || HT("health_r_visit"))}${v.notes ? " – " + esc(v.notes) : ""}</li>`).join("")}</ul>` : "")}
    <footer class="r-foot">${HT("health_r_foot")}</footer>
  </article>`;
  window._reportText = [HT("health_r_share_title", { name: baby.name, from: dstr(from), to: dstr(new Date()) }), [sex, ageText()].filter(Boolean).join(" · "),
    HT(avg("ml") ? "health_r_share_avg_ml" : "health_r_share_avg", { feeds: avg("feeds").toFixed(1), ml: Math.round(avg("ml")), sleep: hrs(avg("sleepMin")), wet: avg("wet").toFixed(1), poop: avg("poop").toFixed(1) }),
    ...latest.map(p => `${measure(p.type)}: ${HT("health_r_share_growth", { v: `${p.value} ${GROWTH[p.type].unit}`, date: dstr(p.date) })}${percentileText(p) ? " (" + percentileText(p) + ")" : ""}`),
    ...medNames.map(m => HT("health_r_share_med", { name: m, n: meds.filter(a => a.title === m && /Given/.test(a.details || "")).length }))].join("\n");
  app.innerHTML = shell(`<div class="no-print">${pageHead(HT("health_r_title"), HT("health_r_sub"), "goBack()")}
    ${chips("report-days", HT("health_r_period_label"), [["7", HT("health_r_7")], ["14", HT("health_r_14")], ["28", HT("health_r_28")]], { value: String(reportDays) })}
    <div class="report-actions"><button class="primary" onclick="window.print()">🖨 ${HT("health_print")}</button><button class="secondary" onclick="shareReport()">${HT("health_r_share")}</button></div></div>
    ${report}`);
  I18N.pageLang?.(true);
  document.getElementById("report-days").addEventListener("change", e => { if (e.target.value) setReportDays(Number(e.target.value)); });
}
// Coverage (P1-4): on how many days each kind of entry was recorded, so a doctor can tell "few entries" from "few events".
function coverageHTML(acts, from, n) {
  const dayOf = a => localDate(new Date(a.occurred_at)), kinds = [["feeding", "health_cov_feeds"], ["diaper", "health_cov_diapers"], ["sleep", "health_cov_sleep"], ["medicine", "health_cov_meds"], ["health", "health_cov_health"]];
  const rows = kinds.map(([k, l]) => [HT(l), new Set(acts.filter(a => a.kind === k).map(dayOf)).size]);
  const people = new Set(acts.map(a => a.created_by).filter(Boolean)).size;
  return `<table class="r-table r-coverage"><tr><th>${HT("health_cov_entries")}</th><th>${HT("health_cov_days")}</th></tr>${rows.map(([l, d]) => `<tr><td>${l}</td><td>${HT("health_cov_of", { d, n })}</td></tr>`).join("")}</table>
    <p class="small muted">${HT(people === 0 ? "health_cov_by_none" : people === 1 ? "health_cov_by_one" : "health_cov_by_many", { n: people })}</p>`;
}
window.shareReport = async () => {
  const text = window._reportText || "";
  try { if (navigator.share) { await navigator.share({ title: HT("health_r_share_name", { name: baby.name }), text }); return; } } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); toast(HT("health_t_summary_copied")); } catch { toast(HT("health_t_cant_share")); }
};
/* ---------- More & profile ---------- */
// Role names and sentences in the reader's language (ROLE_NAME / ROLE_HELP stay the English source of truth).
const roleName = r => HT("family_role_" + (ROLE_NAME[r] ? r : "parent"));
const roleHelp = r => HT("family_role_help_" + r);
const parentRoleName = r => r ? HT("family_prole_" + r) : "";
function renderMore() {
  const hrsOpt = [60, 90, 120, 150, 180, 210, 240];
  const label = m => (m % 60 ? (m / 60).toFixed(1).replace(".0", "") : m / 60) + " " + HT("more_h");
  const feedRules = rules.filter(r => r.kind === "feeding").sort((a, b) => new Date(b.effective_from) - new Date(a.effective_from));
  const now = new Date(), curFeed = ruleMinutes("feeding", now), curDiaper = ruleMinutes("diaper", now);
  const upcoming = feedRules.filter(r => new Date(r.effective_from) > now).sort((a, b) => new Date(a.effective_from) - new Date(b.effective_from));
  const dateLoc = DL();
  const parentRow = m => { const p = profiles[m.user_id], me = m.user_id === session.user.id;
    return `<div class="parent"><span class="t-icon tone-${p?.parent_role === "father" ? "blue" : p?.parent_role === "mother" ? "pink" : "mint"}">${p?.parent_role === "father" ? "👨" : p?.parent_role === "mother" ? "👩" : "🧑"}</span><span class="t-body"><strong>${me ? HT("family_name_you", { name: esc(p?.display_name || HT("family_not_set")) }) : esc(p?.display_name || HT("family_not_set"))}</strong><small>${p ? parentRoleName(p.parent_role) : HT("family_not_opened")}</small></span>
      ${memberActions(m)}</div>`; };
  const mrow = (tone, icon, title, sub, on) => `<button class="list-row" onclick="${on}"><span class="t-icon tone-${tone}">${icon}</span><span class="t-body"><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ""}</span><span class="chev">${SVG.right}</span></button>`;
  const modeName = HT("more_mode_" + ({ clock: "clock", auto: "auto", light: "light", dark: "dark" }[getMode()] || "auto"));
  const unread = unreadNoticeCount(), lang = window.I18N?.lang || "en";
  const meP = profiles[session.user.id];
  I18N.pageLang?.(true);
  // Short rows; the longer sections (family, schedule, appearance) open when tapped, so the page fits on a screen.
  app.innerHTML = shell(`${pageHead(HT("more_title"), "", "go('home')")}
    <h2 class="more-group">${HT("more_g_profile")}</h2>
    <button class="card profile-card" onclick="go('profile')">${avatarHTML()}<div class="t-body"><strong>${esc(baby.name || HT("family_your_baby"))}</strong><small>${baby.gender ? (baby.gender === "boy" ? HT("health_boy") : HT("health_girl")) : HT("family_gender_not_set")} · ${esc(ageText())}</small></div><span class="chev">${SVG.right}</span></button>
    ${fold("family", HT("family_title"), `${profilesSupported ? `<div class="fold-actions"><button class="text-link" onclick="openMyProfile()">${HT("family_edit_my_profile")}</button></div><section class="parents">${members.map(parentRow).join("")}</section>` : ""}
      <div id="owner-offer"></div>
      ${canManage() ? `<p class="small muted">${HT("family_invite_intro")}</p>
      <button class="primary wide share-invite" onclick="openInvite()">🔗 ${HT("family_invite_btn")}</button>` : `<p class="small muted">${HT("family_you_are_role", { role: roleName(myRole()), owner: esc(ownerName()) })}</p>`}`, { icon: kbObj("family", "kb-fold-obj", 40), tone: "pink", cls: "kb-fold-place", sub: `${HT(members.length === 1 ? "family_n_member" : "family_n_members", { n: members.length })}${canManage() ? " · " + HT("family_invite_word") : ""}` })}
    ${canManage() ? `<button class="secondary wide add-child-btn" onclick="renderAddChild()">＋ ${HT("family_add_child")}</button>` : ""}
    <h2 class="more-group">${HT("more_g_prefs")}</h2>
    <div class="kb-pref-card">
      <div class="lang-row"><span><strong>${HT("language")}</strong></span><div class="chips" role="radiogroup" aria-label="${HT("language")}">${[["en", "English"], ["hi", "हिंदी"]].map(([c, l]) => `<button class="chip${lang === c ? " on" : ""}" role="radio" aria-checked="${lang === c}" lang="${c}" onclick="setAppLang('${c}')">${l}</button>`).join("")}</div></div>
      <label class="toggle-row helper-toggle"><span><strong>${HT("helper_view")}</strong><small>${HT("helper_view_help")}</small></span><input type="checkbox" ${helperOn() ? "checked" : ""} onchange="setHelperView(this.checked)"></label>
    </div>
    <section class="list menu">
      ${window.GJ ? mrow("mint", "✨", esc(HT("gj_fit_title")), esc(HT("gj_fit_row_sub", { name: baby.name })), "openCareFit()") : ""}
      ${mrow("peach", "🔔", HT("more_notifications"), unread ? HT("more_unread", { n: unread }) : "", "go('notifications')")}
    </section>
    ${fold("schedule", HT("more_schedule"), `<p class="small muted">${HT(canManage() ? "more_schedule_intro" : "more_schedule_intro_viewer")}</p>
      <div class="field"><label for="rule-feed">${HT("more_feed_every")}</label><select id="rule-feed">${hrsOpt.map(m => `<option value="${m}" ${m === curFeed ? "selected" : ""}>${HT("more_every", { t: label(m) })}</option>`).join("")}</select></div>
      <div class="field"><label for="rule-diaper">${HT("more_diaper_every")}</label><select id="rule-diaper">${hrsOpt.map(m => `<option value="${m}" ${m === curDiaper ? "selected" : ""}>${HT("more_every", { t: label(m) })}</option>`).join("")}</select></div>
      <div class="field"><label for="rule-from">${HT("more_starting")} <em>${HT("more_starting_hint")}</em></label><input id="rule-from" type="date" min="${localDate(now)}" value="${localDate(now)}"></div>
      ${canManage() ? `<button class="primary wide" onclick="saveRules()">${HT("more_save_schedule")}</button>` : ""}
      ${upcoming.length ? `<p class="small"><b>${HT("more_planned")}</b> ${upcoming.map(r => HT("more_planned_item", { t: label(r.interval_minutes), date: new Date(r.effective_from).toLocaleDateString(dateLoc, { day: "numeric", month: "short" }) })).join("; ")}</p>` : ""}
      ${!rulesSupported ? `<div class="notice">${HT("more_schedule_needs_update")}</div>` : ""}`, { icon: "⏰", tone: "butter", sub: HT("more_schedule_sub", { feed: label(curFeed), diaper: label(curDiaper) }) })}
    ${fold("appearance", HT("more_appearance"), `<div class="chips">${[["clock", HT("more_mode_clock")], ["auto", HT("more_mode_auto")], ["light", "☀️ " + HT("more_mode_light")], ["dark", "🌙 " + HT("more_mode_dark")]].map(([v, l]) => `<button class="chip${getMode() === v ? " on" : ""}" aria-pressed="${getMode() === v}" onclick="setMode('${v}')">${l}</button>`).join("")}</div>
      <p class="small muted">${HT("more_appearance_help")}</p>`, { icon: "🌙", tone: "lilac", sub: HT("more_appearance_sub", { mode: modeName }) })}
    <div id="care-notes" class="kb-notes"></div>
    <h2 class="more-group">${HT("more_g_reports")}</h2>
    <section class="list menu">
      ${mrow("mint", "📊", HT("more_summary"), "", "go('summary')")}
      ${mrow("blue", "📄", HT("health_r_title"), "", "go('report')")}
      ${canSeeHealth() ? mrow("lilac", "🩺", HT("health_pp_title"), "", "go('passport')") : ""}
    </section>
    <h2 class="more-group">${HT("more_g_other")}</h2>
    <section class="list menu">
      ${mrow("lilac", "💬", HT("more_ask_ai"), "", "go('assistant')")}
      ${mrow("mint", "🔒", HT("more_privacy"), "", "openPrivacy()")}
      ${mrow("butter", "💡", HT("more_help"), "", "openHelp()")}
    </section>
    ${timersSupported ? "" : `<div class="notice">${HT("more_timers_needs_update")}</div>`}
    <p class="signed-in small muted">${HT(meP?.parent_role ? "more_signed_in_role" : "more_signed_in", { name: `<b>${esc(meP?.display_name || HT("more_you"))}</b>`, role: parentRoleName(meP?.parent_role), email: esc(session.user.email || "") })}</p>
    <button class="text-link center muted kb-logout" onclick="logout()">${HT("more_logout")}</button>`);
  if (!accessLoaded && members.some(m => m.all_children === false)) { accessLoaded = true; loadAccess().then(() => { if (currentTab === "more") renderMore(); }); }
  loadCareNotes();
  supabaseClient.from("families").select("*").eq("id", familyId).single().then(({ data }) => {
    const el = document.getElementById("owner-offer"); if (!el || !data?.pending_owner) return;
    el.innerHTML = data.pending_owner === session.user.id
      ? `<div class="notice ok"><b>${HT("family_offer_to_you", { owner: esc(ownerName()) })}</b> ${HT("family_offer_to_you_body")} <button class="primary small-btn" onclick="acceptOwnership()">${HT("family_accept")}</button></div>`
      : isOwner() ? `<div class="notice">${HT("family_offer_waiting", { name: esc(parentName(data.pending_owner)) })} <button class="text-link" onclick="offerOwnership(null)">${HT("family_cancel_offer")}</button></div>` : "";
  });
}
// Privacy & data: your rights under India's DPDP Act (see, download, correct, delete, withdraw consent, complain).
window.openPrivacy = () => {
  const ai = session?.user?.user_metadata?.ai_consent === true;
  openSheet(`<div class="sheet-head"><h2>${HT("more_privacy")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
  <div class="info-list kb-priv-lead"><p><b>${HT("more_priv_only_family")}</b> ${HT("more_priv_only_family_body")}</p>
  <p><button class="text-link inline-link" onclick="openPrivacyNotice()">${HT("more_priv_read_notice")}</button> · ${HT("more_priv_notice_what")}</p></div>
  <h3 class="priv-h">${HT("more_priv_your_data")}</h3>
  <button class="secondary wide" onclick="exportData()">⬇️ ${HT("more_priv_download")}</button>
  <p class="small muted">${HT("more_priv_correct")}</p>
  <label class="toggle-row"><span><strong>${HT("more_priv_ai")}</strong><small>${HT("more_priv_ai_help")}</small></span><input type="checkbox" id="ai-ok" ${ai ? "checked" : ""} onchange="setAiConsent(this.checked)"></label>
  <h3 class="priv-h">${HT("more_priv_questions")}</h3>
  <p class="small">${privacyContactHTML()}</p>
  <p class="small muted">${HT("more_priv_complain")}</p>
  <div class="kb-danger-zone"><button class="danger wide" onclick="deleteMyAccount()">${SVG.trash} ${HT("more_priv_delete")}</button></div>`, HT("more_privacy"));
};
// The privacy contact required by the DPDP Rules (Rule 9). Fill in before going live.
const PRIVACY = { version: "2026-11-30", contactName: "", contactEmail: "", replyDays: 30 };
// en = true inside the privacy notice, which stays in English until a reviewed Hindi legal text exists
const privacyContactHTML = (en = false) => { const t = (k, v) => en ? String(I18N.raw.en[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? "") : HT(k, v);
  return PRIVACY.contactEmail
  ? t("more_priv_contact", { name: esc(PRIVACY.contactName), email: `<a href="mailto:${esc(PRIVACY.contactEmail)}">${esc(PRIVACY.contactEmail)}</a>`, n: PRIVACY.replyDays })
  : t("more_priv_contact_missing", { placeholder: `<b class="placeholder">${t("more_priv_contact_placeholder")}</b>`, n: PRIVACY.replyDays }); };
// The notice (DPDP Act s.5, Rule 3): plain language, itemised data, purposes, rights, how to withdraw and complain.
// The notice itself is legal text: English only until a reviewed Hindi version exists; Hindi readers are told so.
window.openPrivacyNotice = () => openSheet(`<div class="sheet-head"><h2>${HT("more_notice_title")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
  ${window.I18N?.lang === "hi" ? `<p class="kb-notice-lang">${HT("more_notice_english_only")}</p>` : ""}
  <div class="info-list notice" lang="en">
  <p class="small muted">Version ${PRIVACY.version}. Kangabooh (operated by [legal entity to be added before launch]) is the "data fiduciary" for this app under India's Digital Personal Data Protection Act, 2023.</p>
  <p><b>What we collect</b></p>
  <ul><li>Your account: email address and password (kept securely by our database provider; we can't see your password).</li>
  <li>Your profile: your name and whether you're the mother, father or another carer.</li>
  <li>Your baby: name, date of birth, gender and an optional photo.</li>
  <li>What you log: feeds, diapers, sleep, activities, food, tasks and reminders.</li>
  <li>Health details: temperatures, illnesses, medicines, vaccines, growth, doctor visits and any prescription or document photos you add.</li>
  <li>Memories: photos and notes you save.</li>
  <li>Settings: reminder preferences, your phone's time zone, and a notification registration if you turn on lock-screen alerts.</li></ul>
  <p><b>Why</b></p>
  <ul><li>To run the app for your family: keep your logs, share them with the other parent you invite, send the reminders you choose, and make summaries and the doctor report.</li>
  <li>AI features, only if you allow them: to answer questions, turn spoken words into logs and read prescriptions.</li></ul>
  <p>We don't sell your data, show ads, or track you or your baby for marketing.</p>
  <p><b>Who can see it</b></p>
  <ul><li>Only the people your family invites, and only as their role allows: parents see everything; a caregiver or viewer sees only the children they've been given, and health details only if a parent allows it. Each family's records are kept separate.</li>
  <li>Your own Ask AI chats are visible only to you.</li>
  <li>Service providers that process it for us: Supabase (database and file storage), Cloudflare (app hosting), GitHub (encrypted weekly backups, kept 30 days), and Anthropic (AI features, only when you use them and have allowed them). Their servers may be outside India.</li></ul>
  <p><b>What AI features receive</b>: only what a question needs. Your child's name and date of birth from the profile aren't sent; photos you ask it to read (like a prescription) and anything you type are sent as they are. A chat sends at most your last 6 messages from the past day.</p>
  <p><b>Other services your phone uses</b>: the app's fonts are part of the app (no font service is contacted); lock-screen notifications go through your phone's push service (Apple, Google or Mozilla) if you turn them on; "Speak a log" uses your browser's speech recognition, which may send audio to the browser's provider; sign-in emails are sent by Supabase.</p>
  <p><b>Children's data</b>: your baby's data is added by you, their parent or legal guardian, with your consent.</p>
  <p><b>How long we keep it</b>: until you delete your account. When the last parent in a family deletes their account, the family's records and photos are deleted. Backups are deleted after 30 days. When you remove a medicine dose record, or the app holds back a duplicate entry, a copy is kept with the family's records so parents can see what changed; it is deleted with the family's data. If you leave a family, your chats, notification settings and acknowledgements there are deleted; the care records you added stay with the family.</p>
  <p><b>Your rights</b></p>
  <ul><li>See and download your data: More › Privacy & data.</li><li>Correct it: edit any entry in the app.</li>
  <li>Delete it and withdraw your consent: More › Privacy & data › Delete my account and data. You can also turn off AI features there at any time.</li>
  <li>Nominate someone to act for you if you die or can't act: write to the contact below.</li></ul>
  <p><b>Questions or complaints</b>: ${privacyContactHTML(true)} If you're not satisfied, you can complain to the Data Protection Board of India.</p>
  <p><b>If something goes wrong</b>: if your data is ever exposed, we'll tell you and the Data Protection Board without delay, with what happened and what you can do.</p>
  </div>`, HT("more_notice_title"));
// Consent to the notice: recorded with the account (version and time), asked again when the notice changes.
const hasPrivacyConsent = () => session?.user?.user_metadata?.privacy_consent_version === PRIVACY.version;
const consentData = () => ({ privacy_consent_version: PRIVACY.version, privacy_consent_at: new Date().toISOString(), guardian_confirmed: true });
function renderConsentGate() {
  app.innerHTML = authShell(`<h1>${HT("auth_privacy_title")}</h1><p class="sub">${HT("auth_privacy_sub")}</p>
    <div class="consent-summary"><p>${HT("auth_privacy_summary")}</p>
    <button class="text-link" onclick="openPrivacyNotice()">${HT("auth_privacy_read")}</button></div>
    <label class="consent-row"><input type="checkbox" id="consent-ok"><span>${HT("auth_consent_gate_line")}</span></label>
    <button class="primary wide" id="consent-go" onclick="acceptPrivacy()">${HT("common_continue")}</button>
    <button class="text-link center muted" onclick="logout()">${HT("auth_log_out")}</button>
    <button class="text-link center danger-link" onclick="deleteMyAccount()">${HT("auth_disagree_delete")}</button>`);
  window.I18N?.pageLang?.(true);
}
window.acceptPrivacy = async () => {
  if (!document.getElementById("consent-ok")?.checked) { toast(HT("auth_tick_box")); return; }
  const { data, error } = await supabaseClient.auth.updateUser({ data: consentData() });
  if (error) { toast(error.message); return; }
  if (data?.user) session = { ...session, user: data.user };
  openFirstScreen();
};
// AI features send content to Anthropic: asked once, can be turned off in Privacy & data.
window.setAiConsent = async on => {
  const { data, error } = await supabaseClient.auth.updateUser({ data: { ai_consent: on, ai_consent_at: new Date().toISOString() } });
  if (error) { toast(error.message); return false; }
  if (data?.user) session = { ...session, user: data.user };
  hToast(on ? "more_t_ai_on" : "more_t_ai_off");
  // withdrawing permission: offer to erase what was already kept (the chat history on our side)
  if (!on && await askConfirm(HT("more_q_ai_history"), { ok: HT("more_q_ai_history_ok"), cancel: HT("more_q_ai_history_keep") })) {
    const { error: e2 } = await supabaseClient.from("ai_messages").delete().eq("user_id", session.user.id);
    toast(e2 ? HT("more_t_ai_history_failed", { msg: e2.message }) : HT("more_t_ai_history_deleted"));
  }
  return true;
};
async function aiAllowed() {
  const m = session?.user?.user_metadata || {};
  if (m.ai_consent === true) return true;
  if (m.ai_consent === false) { toast(HT("assistant_consent_off")); return false; }
  // the consent prompt (same meaning in both languages): nothing is sent until the parent taps Allow
  const ok = await askConfirm(HT("assistant_consent"), { ok: HT("assistant_consent_ok"), cancel: HT("assistant_consent_no") });
  return ok ? setAiConsent(true) : false;
}
// Delete my account (DPDP right to erasure). The last parent's deletion erases the whole family's records and photos.
window.deleteMyAccount = async () => {
  const alone = !members || members.length <= 1;
  // The owner of a family with other people hands it on first (the server refuses otherwise: transfer_ownership_first).
  if (!alone && isOwner()) { await askConfirm(HT("more_q_owner_first"), { ok: HT("more_q_owner_first_ok"), cancel: HT("more_not_now") }) && (closeSheet(), go("more")); return; }
  const what = alone ? HT(baby?.name ? "more_del_alone" : "more_del_alone_nobaby", { name: baby?.name || "" }) : HT("more_del_shared");
  if (alone && baby && await askConfirm(HT("more_q_download_first"), { ok: HT("more_q_download_first_ok"), cancel: HT("more_skip") })) await exportData();
  if (!await askConfirm(HT("more_q_delete_account", { what }), { ok: HT("more_q_delete_account_ok") })) return;
  if (!await askConfirm(HT("more_q_sure"), { ok: HT("more_q_sure_ok") })) return;
  toast(HT("more_t_deleting"));
  let res; try { res = await supabaseClient.functions.invoke("delete-account", { body: { confirm: "DELETE" } }); } catch (e) { res = { error: e }; }
  let code = res?.data?.error || null; try { if (!code && res?.error?.context?.json) code = (await res.error.context.json())?.error || null; } catch { }
  if (code === "transfer_ownership_first") { toast(HT("more_t_owner_first"), 8000); return; }
  if (res?.error || !res?.data?.ok) { toast(HT("more_t_delete_failed")); return; }
  clearJoin();
  // Nothing of a deleted account stays on this phone (security audit P3): unsent entries, chosen child, reminders, helper
  // view, lock-screen registration (the server row went with the account).
  const me = session.user.id; selfSignOut = true; setTimeout(() => { selfSignOut = false; }, 3000); await forgetPushOnLogout(); forgetAccountOnPhone(me);
  try { localStorage.removeItem("kb.welcome." + me); localStorage.removeItem("kb.push." + me); } catch { }
  try { await supabaseClient.auth.signOut(); } catch { }
  resetWorkspace(); session = null; renderAuth(); toast(HT("more_t_deleted"));
};
// Read-only export of the family's own records (RLS limits every query to this family).
// Your data, as a file: every child you may see (or one child), the family's notes, and your own records. Paged, no row
// cap; anything that couldn't be read is named in the file and in the message, never silently left out (data inventory).
window.exportData = () => {
  if (familyKids.length < 2) return runExport(null);
  openSheet(`<div class="sheet-head"><h2>${HT("more_export_title")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="child-list"><button class="child-pick" onclick="closeSheet();runExport(null)"><span class="cp-ava">★</span><span><strong>${HT("more_export_everyone")}</strong><small>${HT("more_export_everyone_sub", { n: familyKids.length })}</small></span></button>
    ${familyKids.map(k => `<button class="child-pick" onclick="closeSheet();runExport('${k.id}')"><span class="cp-ava">${esc((k.name || "?").slice(0, 1).toUpperCase())}</span><span><strong>${esc(k.name)}</strong><small>${HT("more_export_one_sub", { name: esc(k.name) })}</small></span></button>`).join("")}</div>`, HT("more_export_title"));
};
async function readAll(table, filter, cols = "*") {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await filter(supabaseClient.from(table).select(cols)).range(from, from + 999);
    if (error) return { error };
    rows.push(...(data || [])); if (!data || data.length < 1000) return { data: rows };
  }
}
// Saves a JSON file to the phone (the export and the log-out copy of unsent entries).
function downloadJSON(obj, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" })), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
window.runExport = async onlyKid => {
  toast(HT("more_t_preparing"));
  const kids = onlyKid ? familyKids.filter(k => k.id === onlyKid) : familyKids, ids = kids.map(k => k.id), me = session.user.id;
  const perChild = ["child_care_profiles", "activities", "growth_records", "tasks", "vaccinations", "medications", "illnesses", "appointments", "medical_profiles", "documents", "baby_milestones", "baby_foods", "baby_words", "albums", "reminder_rules", "care_notes", "dose_record_corrections", "medicine_duplicates_held", "activity_duplicates_held"];
  const out = { exported_at: new Date().toISOString(), scope: onlyKid ? "one child" : "all children you can see", children: kids, family: { id: familyId, members: members.map(m => ({ user_id: m.user_id, role: m.role, name: parentName(m.user_id) })) }, yours: {}, incomplete: [] };
  for (const t of perChild) { const r = await readAll(t, q => q.in("baby_id", ids)); if (r.error) out.incomplete.push({ table: t, reason: r.error.message }); else out[t] = r.data; }
  if (!onlyKid) { const r = await readAll("care_notes", q => q.eq("family_id", familyId).is("baby_id", null)); if (!r.error) out.care_notes = [...(out.care_notes || []), ...r.data]; }
  // which memories are in which album (album_items has no child column: read by the exported albums)
  { const albumIds = (out.albums || []).map(a => a.id);
    const r = albumIds.length ? await readAll("album_items", q => q.in("album_id", albumIds)) : { data: [] };
    if (r.error) out.incomplete.push({ table: "album_items", reason: r.error.message }); else out.album_items = r.data; }
  const own = [["profile", "profiles", q => q.eq("user_id", me)], ["ai_messages", "ai_messages", q => q.eq("user_id", me).in("baby_id", ids)], ["notification_prefs", "notification_prefs", q => q.eq("user_id", me)],
    ["notifications", "notifications", q => onlyKid ? q.eq("user_id", me).in("baby_id", ids) : q.eq("user_id", me)],   // one child: never a sibling's (audit A-16) ["note_acknowledgements", "care_note_acks", q => q.eq("user_id", me)], ["feedback", "feedback", q => q.eq("user_id", me)],
    // audit C-11: also your phones registered for reminders (without the delivery keys), your AI use count, the invites
    // you made (without their codes) and your own per-child access
    ["reminder_devices", "push_subscriptions", q => q.eq("user_id", me), "id,user_agent,app_host,install_id,created_at,updated_at"], ["ai_usage", "ai_usage", q => q.eq("user_id", me)],
    ["invites_created", "family_invites", q => q.eq("created_by", me), "family_id,role,all_children,child_ids,health_access,created_at,expires_at,used_at,revoked_at"],
    ["child_access", "member_child_access", q => q.eq("user_id", me)]];
  for (const [k, t, f, cols] of own) { const r = await readAll(t, f, cols); if (r.error) out.incomplete.push({ table: t, reason: r.error.message }); else out.yours[k] = r.data; }
  out.yours.account = { email: session.user.email, privacy_consent: session.user.user_metadata?.privacy_consent_version || null, ai_consent: session.user.user_metadata?.ai_consent === true };
  out.files_note = "Photos and documents are listed by path in the records; the files themselves aren't inside this file. Open them in the app to save them.";
  downloadJSON(out, `${onlyKid ? (kids[0]?.name || "child").replace(/[^a-z0-9]+/gi, "-").toLowerCase() : "kangaboo-family"}-records-${localDate(new Date())}.json`);
  toast(out.incomplete.length ? HT(out.incomplete.length > 1 ? "more_t_export_parts" : "more_t_export_part", { n: out.incomplete.length, list: out.incomplete.map(x => x.table).join(", ") }) : HT("more_t_downloaded"), out.incomplete.length ? 8000 : undefined);
};
window.openHelp = () => openSheet(`<div class="sheet-head"><h2>${HT("more_help")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
  <div class="info-list kb-help"><p><b>${HT("more_help_log_t")}</b> ${HT("more_help_log")}</p>
  <p><b>${HT("more_help_share_t")}</b> ${HT("more_help_share")}</p>
  <p><b>${HT("more_help_rem_t")}</b> ${HT("more_help_rem")}</p>
  <p><b>${HT("more_help_speak_t")}</b> ${HT("more_help_speak")}</p>
  <p><b>${HT("more_help_data_t")}</b> ${HT("more_help_data")} ${privacyContactHTML()}</p>
  <p class="kb-urgent"><b>${HT("more_help_urgent_t")}</b> ${HT("more_help_urgent")}</p></div>`, HT("more_help"));
// Saves the shared schedule; a future start date keeps today's interval until then.
window.saveRules = async () => {
  const feed = Number(document.getElementById("rule-feed").value), diaper = Number(document.getElementById("rule-diaper").value), from = document.getElementById("rule-from").value;
  const at = !from || from === localDate(new Date()) ? new Date() : new Date(from + "T00:00:00");
  const rows = [];
  if (feed !== ruleMinutes("feeding", at)) rows.push({ kind: "feeding", interval_minutes: feed });
  if (diaper !== ruleMinutes("diaper", at)) rows.push({ kind: "diaper", interval_minutes: diaper });
  if (!rows.length) { toast(HT("more_t_no_changes")); return; }
  const { error } = await supabaseClient.from("reminder_rules").insert(rows.map(r => ({ ...r, family_id: familyId, baby_id: kidFor(bindChild()), effective_from: at.toISOString() })));
  if (error) { toast(/reminder_rules/.test(error.message) ? HT("more_schedule_needs_update") : error.message); return; }
  await loadRules(); refreshNotifications();
  hToast(at > new Date() ? "more_t_saved_from" : "more_t_schedule_saved", { date: at.toLocaleDateString(DL(), { day: "numeric", month: "short" }) }); renderMore();
};
function memberActions(m) {
  const me = m.user_id === session.user.id, role = m.role || "parent", my = myRole();
  const kids = m.all_children === false ? familyKids.filter(k => accessOf(m.user_id).includes(k.id)).map(k => k.name).join(", ") : "";
  const label = `<small class="role-chip role-${role}">${roleName(role)}${kids ? " · " + esc(kids) : ""}</small>`;
  const canRemove = !me && role !== "owner" && (my === "owner" || (my === "parent" && ["caregiver", "viewer"].includes(role)));
  return `${label}<span class="member-actions">${isOwner() && !me && members.length > 1 ? `<button class="text-link" onclick="openMember('${m.user_id}')">${HT("family_manage")}</button>` : ""}
    ${canRemove ? `<button class="text-link muted" onclick="removeMember('${m.user_id}')">${HT("health_remove")}</button>` : ""}
    ${me && role !== "owner" && members.length > 1 ? `<button class="text-link muted" onclick="removeMember('${m.user_id}')">${HT("family_leave")}</button>` : ""}
    ${me && role === "owner" && members.length > 1 ? `<small class="muted owner-leave-hint">${HT("family_owner_leave_hint")}</small>` : ""}</span>`;
}
let accessRows = [], accessLoaded = false;
const accessOf = uid => accessRows.filter(r => r.user_id === uid).map(r => r.baby_id);
async function loadAccess() { const { data } = await supabaseClient.from("member_child_access").select("user_id,baby_id"); accessRows = data || []; }
const kidChecks = (id, picked) => familyKids.length > 1 ? `<fieldset class="field kid-picks" id="${id}"><legend>${HT("family_which_children")}</legend>${familyKids.map(k => `<label class="check-row"><input type="checkbox" value="${k.id}" ${!picked || picked.includes(k.id) ? "checked" : ""}> ${esc(k.name)}</label>`).join("")}</fieldset>` : "";
// "All children" (null) only for someone who sees all of them; a parent limited to some children always names them
// (the server allows only a subset of the inviter's own children). With no picker (one child), that child is named.
const pickedKids = id => { const el = document.getElementById(id), limited = myMember().all_children === false;
  if (!el) return limited ? familyKids.map(k => k.id) : null;
  const all = [...el.querySelectorAll("input")], on = all.filter(x => x.checked).map(x => x.value); return on.length === all.length && !limited ? null : on; };
// Invite: role first (a sentence each), then children and medical records only when they matter
window.openInvite = (role = isOwner() ? "parent" : "caregiver") => {
  if (!canManage()) return;
  const roles = (isOwner() ? ["parent", "caregiver", "viewer"] : ["caregiver", "viewer"]);
  openSheet(`<div class="sheet-head kb-invite-head">${kbObj("family", "kb-sheet-obj", 48)}<h2>${HT("family_invite_btn")}</h2><button class="sheet-close" onclick="closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="role-picks" role="radiogroup" aria-label="${HT("family_what_they_can_do")}">${roles.map(r => `<button type="button" role="radio" aria-checked="${r === role}" class="role-pick${r === role ? " on" : ""}" onclick="openInvite('${r}')"><strong>${roleName(r)}</strong><small>${roleHelp(r)}</small></button>`).join("")}</div>
    ${role !== "parent" ? kidChecks("inv-kids") : ""}
    ${role === "caregiver" ? `<label class="toggle-row"><span><strong>${HT("family_med_records")}</strong><small>${HT("family_med_records_help_invite")}</small></span><input type="checkbox" id="inv-health"></label>` : ""}
    <button class="primary wide" onclick="makeInvite('${role}')">${HT("family_create_link")}</button>
    <p class="small muted center">${HT("family_link_note")}</p>`, HT("family_invite_label"));
};
window.makeInvite = async role => {
  const kids = role === "parent" ? null : pickedKids("inv-kids");
  if (kids && !kids.length) { toast(HT("family_t_choose_child")); return; }
  const { data, error } = await supabaseClient.rpc("create_invite", { p_family: familyId, p_role: role, p_child_ids: kids, p_health: !!document.getElementById("inv-health")?.checked });
  if (error) { toast(/create_invite|function/i.test(error.message) ? HT("family_t_invites_need_update") : error.message); return; }
  closeSheet(); window.familyInvite = data; shareInvite(role);
};
// Owner: change someone's role, children and medical access; offer ownership to a parent
window.openMember = async uid => {
  const m = members.find(x => x.user_id === uid); if (!m || !isOwner()) return;
  await loadAccess();
  const role = window._memberRole || m.role, picked = m.all_children === false ? accessOf(uid) : null;
  openSheet(`<div class="sheet-head"><h2>${esc(parentName(uid))}</h2><button class="sheet-close" onclick="_memberRole=null;closeSheet()" aria-label="${HT("health_close")}">×</button></div>
    <div class="role-picks" role="radiogroup" aria-label="${HT("family_role_label")}">${["parent", "caregiver", "viewer"].map(r => `<button type="button" role="radio" aria-checked="${r === role}" class="role-pick${r === role ? " on" : ""}" onclick="_memberRole='${r}';openMember('${uid}')"><strong>${roleName(r)}</strong><small>${roleHelp(r)}</small></button>`).join("")}</div>
    ${role !== "parent" ? kidChecks("mem-kids", picked) : ""}
    ${role === "caregiver" ? `<label class="toggle-row"><span><strong>${HT("family_med_records")}</strong><small>${HT("family_med_records_help")}</small></span><input type="checkbox" id="mem-health" ${m.health_access && m.role === "caregiver" ? "checked" : ""}></label>` : ""}
    <button class="primary wide" onclick="saveMember('${uid}','${role}')">${HT("save")}</button>
    ${m.role === "parent" ? `<button class="text-link center" onclick="offerOwnership('${uid}')">${HT("family_offer_btn")}</button>` : role === "parent" ? `<p class="small muted center">${HT("family_offer_after_save", { name: esc(parentName(uid)) })}</p>` : ""}`, HT("family_member_label"));
};
window._memberRole = null;
window.saveMember = async (uid, role) => {
  const kids = role === "parent" ? null : pickedKids("mem-kids");
  if (kids && !kids.length) { toast(HT("family_t_choose_child")); return; }
  const { error } = await supabaseClient.rpc("set_member_access", { p_family: familyId, p_user: uid, p_role: role, p_child_ids: kids, p_health: !!document.getElementById("mem-health")?.checked });
  if (error) { toast(error.message); return; }
  window._memberRole = null; closeSheet(); hToast("family_t_access_saved"); await refreshWorkspace(); await loadAccess(); renderMore();
};
window.offerOwnership = async uid => {
  if (uid && !await askConfirm(HT("family_q_offer", { name: parentName(uid) }), { ok: HT("family_q_offer_ok") })) return;
  const { error } = await supabaseClient.rpc("offer_ownership", { p_family: familyId, p_to: uid });
  if (error) { toast(error.message); return; } closeSheet(); toast(uid ? HT("family_t_offer_sent") : HT("family_t_offer_cancelled")); renderMore();
};
window.acceptOwnership = async () => {
  const { error } = await supabaseClient.rpc("accept_ownership", { p_family: familyId });
  if (error) { toast(error.message); return; } toast(HT("family_t_now_owner")); await refreshWorkspace(); renderMore();
};
window.newInviteCode = async () => {
  if (!await askConfirm(HT("family_q_new_link"), { ok: HT("family_q_new_link_ok") })) return;
  const { data, error } = await supabaseClient.rpc("regenerate_invite_code", { p_family: familyId });
  if (error) { toast(error.message); return; } window.familyInvite = data; toast(HT("family_t_new_link")); renderMore();
};
window.removeMember = async uid => {
  const me = uid === session.user.id;
  if (!await askConfirm(me ? HT("family_q_leave") : HT("family_q_remove", { name: parentName(uid) }))) return;
  const { error } = await supabaseClient.rpc("remove_family_member", { p_family: familyId, p_user: uid });
  if (error) { toast(error.message); return; }
  if (me) { resetWorkspace(); loadedUserId = session.user.id; renderFamilySetup(); toast(HT("family_t_left")); return; }
  await loadProfiles(); hToast("family_t_removed"); renderMore();
};
function renderProfileEdit() {
  I18N.pageLang?.(true);
  app.innerHTML = shell(`${pageHead(HT("more_g_profile"), "", "goBack()")}
    <div class="card photo-edit">${avatarHTML("baby-avatar xl")}
      <div><strong>${HT("family_photo")}</strong><small class="muted">${HT("family_photo_help")}</small>
        <div class="row-actions"><label class="secondary small-btn" for="baby-photo">📷 ${baby.photo_path ? HT("family_photo_change") : HT("family_photo_add")}</label>
        ${baby.photo_path ? `<button class="text-link" onclick="removeBabyPhoto()">${HT("health_remove")}</button>` : ""}</div>
        <input id="baby-photo" type="file" accept="image/*" hidden onchange="uploadBabyPhoto(this.files[0])"></div></div>
    <div class="card"><div class="field"><label for="edit-baby-name">${HT("family_baby_name")}</label><input id="edit-baby-name" value="${esc(baby.name || "")}" placeholder="${HT("family_baby_name")}"></div>
    ${expectingKid(baby) ? `<div class="field"><label for="edit-baby-dob">${HT("exp_due_label")}</label><input id="edit-baby-dob" type="date" value="${esc(baby.date_of_birth || "")}" min="${localDate(new Date())}"><small class="muted">${HT("exp_due_help")}</small></div>`
      : `<div class="field"><label for="edit-baby-dob">${HT("family_dob")}</label><input id="edit-baby-dob" type="date" value="${esc(baby.date_of_birth || "")}" max="${localDate(new Date())}"></div>`}
    ${chips("edit-baby-gender", HT("family_baby_is"), [["boy", "💙 " + HT("health_boy")], ["girl", "🩷 " + HT("health_girl")]], { value: baby.gender || "" })}
    <p class="small muted">${HT("family_gender_help")}</p>
    <button class="primary wide" onclick="saveBabyProfile()">${HT("health_save_changes")}</button><button class="text-link center muted" onclick="go('more')">${HT("family_cancel")}</button></div>`);
}
window.saveBabyProfile = async () => {
  const exp = expectingKid(baby), name = document.getElementById("edit-baby-name").value.trim(), dob = document.getElementById("edit-baby-dob").value, gender = document.getElementById("edit-baby-gender").value;
  if (!name || !dob || (!gender && !exp)) { toast(HT("family_t_baby_fields")); return; }
  if (!exp && dob > localDate(new Date())) { toast(HT("exp_t_born_future"), 6000); return; }   // the arrival is confirmed from Today
  const { data, error } = await supabaseClient.from("babies").update({ name, date_of_birth: dob, gender: gender || null }).eq("id", baby.id).select().single();
  if (error) { toast(error.message); return; } baby = data; applyTheme(); hToast("family_t_profile_updated"); go("more");
};
window.uploadBabyPhoto = async file => {
  if (!file) return;
  if (!file.type.startsWith("image/")) { toast(HT("family_t_choose_photo")); return; }
  toast(HT("family_t_uploading_photo"));
  const small = await shrinkImage(file, 640, true), path = `${familyId}/${baby.id}/avatar-${Date.now()}.jpg`, old = baby.photo_path;
  const up = await supabaseClient.storage.from("prescriptions").upload(path, small, { upsert: false, contentType: "image/jpeg" });
  if (up.error) { toast(HT("health_t_photo_failed", { msg: up.error.message })); return; }
  const { data, error } = await supabaseClient.from("babies").update({ photo_path: path }).eq("id", baby.id).select().single();
  if (error) { await supabaseClient.storage.from("prescriptions").remove([path]); toast(/photo_path/.test(error.message) ? HT("family_t_photos_need_update") : error.message); return; }
  baby = data; if (old) supabaseClient.storage.from("prescriptions").remove([old]);
  hToast("family_t_photo_updated"); renderProfileEdit();
};
window.removeBabyPhoto = async () => {
  if (!await askConfirm(HT("family_q_remove_photo"))) return;
  const old = baby.photo_path;
  const { data, error } = await supabaseClient.from("babies").update({ photo_path: null }).eq("id", baby.id).select().single();
  if (error) { toast(error.message); return; }
  baby = data; if (old) supabaseClient.storage.from("prescriptions").remove([old]);
  hToast("family_t_photo_removed"); renderProfileEdit();
};
window.copyInvite = () => { if (window.familyInvite) navigator.clipboard.writeText(window.familyInvite).then(() => toast(HT("family_t_code_copied"))); };
// Opens the phone's share menu (WhatsApp, Messages…) with a link that signs the other parent into this family.
window.shareInvite = async (role = "parent") => {
  const code = window.familyInvite; if (!code) { toast(HT("family_t_create_first")); return; }
  const url = `${location.origin}${location.pathname}?join=${encodeURIComponent(code)}`;
  const me = parentName(session.user.id), who = me && me !== "You" ? me : "", kid = baby?.name || "";
  // one full sentence per case (inviter known or not, see or share, with or without a role), no pieces glued together
  const text = HT(`family_share_${who ? "from" : "anon"}_${role === "viewer" ? "see" : "share"}${role !== "parent" ? "_role" : ""}${kid ? "" : "_nobaby"}`, { who, name: kid, role: roleName(role).toLowerCase() });
  if (navigator.share) { try { await navigator.share({ title: HT("family_share_title"), text, url }); booMoment("invite"); return; } catch (e) { if (e?.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast(HT("family_t_link_copied")); booMoment("invite"); }
  catch { toast(url); }
};
/* ---------- Log out on a shared phone (owner decision 30 Nov 2026, mandate V3 WS4) ----------
   Entries that haven't reached the server belong to this account, and log out must neither leave them readable by the
   next person on this phone nor lose them without saying so. With anything unsent or under "Needs attention", log out
   offers three choices: stay signed in and send them (the default), save a copy as a file and then sign out, or sign
   out and delete them (said to be permanent, asked twice). An encrypted copy kept on the phone was considered and not
   built: after sign-out there is no account secret left on the phone to derive a key from, and a key the phone keeps
   for itself would be usable by the next person on the same phone (docs/kangaboo/security/shared-device.md). */
function askLogoutChoice(n) {
  const head = HT(n === 1 ? "more_lo_head_1" : "more_lo_head", { n });
  return new Promise(resolve => {
    document.getElementById("ask-confirm")?.remove();
    const opener = document.activeElement !== document.body ? document.activeElement : null;
    if (!kbConfirmBehind) { const bh = document.getElementById("sheet") || document.getElementById("app"); if (bh && !bh.hasAttribute("inert")) { bh.setAttribute("inert", ""); kbConfirmBehind = bh; } }
    const wrap = document.createElement("div"); wrap.id = "ask-confirm"; wrap.className = "sheet-backdrop confirm-backdrop logout-choice";
    const opt = (c, cls, t, s) => `<button type="button" class="${cls} lc-opt" data-choice="${c}"><span>${esc(HT(t))}</span><small>${esc(HT(s))}</small></button>`;
    wrap.innerHTML = `<section class="sheet confirm-sheet" role="alertdialog" aria-modal="true" aria-label="${esc(head)}"><div class="sheet-grabber"></div>
      <h2>${esc(head)}</h2><p>${esc(HT(n === 1 ? "more_lo_body_1" : "more_lo_body"))}</p>
      <div class="confirm-actions lc-actions">${opt("stay", "primary", "more_lo_stay", "more_lo_stay_sub")}${opt("save", "secondary", "more_lo_save", "more_lo_save_sub")}${opt("remove", "danger-solid", "more_lo_remove", "more_lo_remove_sub")}</div></section>`;
    const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); done("stay"); } };
    const done = v => { wrap.remove(); document.removeEventListener("keydown", key, true);
      if (kbConfirmBehind && !document.getElementById("ask-confirm")) { kbConfirmBehind.removeAttribute("inert"); kbConfirmBehind = null; }
      kbRestoreFocus(opener); resolve(v); };
    wrap.addEventListener("click", e => { if (e.target === wrap) return done("stay"); const b = e.target.closest("button[data-choice]"); if (b) done(b.dataset.choice); });
    document.addEventListener("keydown", key, true);
    document.body.append(wrap); wrap.querySelector('[data-choice="stay"]')?.focus();   // staying is the default
  });
}
// The copy: exactly the entries that would otherwise be lost (unsent + "Needs attention"), readable and as sent.
function saveUnsentCopy(unsent, attention, care = [], acks = []) {
  const kid = id => familyKids.find(k => k.id === id)?.name || baby?.name || "";
  const line = (r, why) => ({ child: kid(r.baby_id || tasksById[r.task_id]?.baby_id), what: r.title || r.base?.title || r.kind || r.op || "",
    details: r.details || r.note || "", when: r.occurred_at || null, change: r.op || "new entry", why_not_saved: why });
  const out = { file: "Kangabooh entries that did not reach your family's records", exported_at: new Date().toISOString(), account: session?.user?.email || "",
    important: "These entries are NOT in your family's records. To keep them there, add them again in the app. This file holds your child's care details: keep it private and delete it when you no longer need it.",
    entries: [...unsent.map(r => line(r, "waiting to sync")), ...attention.map(it => line(it.row, it.why === "held" ? "held as a duplicate" : it.why === "missing" ? "the entry it changes was not found"
      : it.why === "conflict" ? "recorded; the family still has to say whether it was the same dose as another record or a separate dose"
      : it.why === "dose_check" ? "dose NOT recorded: another dose was already recorded, or it was not due yet" : it.why === "dose_refused" ? "dose NOT recorded, refused by the server: " + (it.error || "") : "refused by the server: " + (it.error || ""))),
      ...care.map(q => ({ child: kid(q.baby), what: "care profile change", details: JSON.stringify(Object.fromEntries(Object.entries(q.changes || {}).map(([k, e]) => [k, e?.v]))), when: Object.values(q.changes || {})[0]?.at || null, change: "care profile", why_not_saved: "waiting to sync" })),
      ...acks.map(a => ({ child: "", what: "\"Got it\" on a parents' note", details: a.note_id, when: a.at || null, change: "acknowledgement", why_not_saved: "waiting to sync" }))],
    raw: { unsent, needs_attention: attention, care_profile_changes: care, acknowledgements: acks } };
  try { downloadJSON(out, `kangabooh-unsent-entries-${localDate(new Date())}.json`); return true; } catch { toast(HT("more_lo_save_failed"), 8000); return false; }
}
// Everything on this phone that belongs to one account or its family. Device settings stay (theme, night mode, language,
// sounds, temperature unit, open sections, navigation, the animation tier, backend config); so do other accounts' unsent
// entries (never deleted for someone who isn't here) and kb.welcome.<id> (only "the welcome was seen").
let selfSignOut = false;   // a sign-out this phone started itself (Log out, Delete account, a password reset)
// PSD-10: what this account still holds on this phone (read by the account's id: the session may already be gone)
function waitingFor(uid) {
  const rd = k => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch { return []; } };
  const unsent = rd(`bc.outbox.${uid}`), attention = rd(`bc.attention.${uid}`), care = rd(`bc.cp.q.${uid}`), acks = rd(`bc.ackq.${uid}`);
  return { unsent, attention, care, acks, total: unsent.length + attention.length + care.length + acks.length };
}
// CCA-04: only an explicit Remove, confirmed a second time (as Log out asks), removes what was still waiting. Closing the
// question (tap outside, Escape) or going back keeps it on this phone; the question comes back the next time the app
// opens signed out, and the same parent signing in again sends it.
const KEPT_UNSENT = "bc.signedOutKept";
async function forgetAfterSignOut(uid, why) {
  if (!uid) return;
  const w = waitingFor(uid);
  if (w.total) {
    const pick = await askConfirm(`${HT(why === "reset" ? "auth_so_reset_head" : "auth_so_remote_head")}\n\n${HT(w.total === 1 ? "auth_so_waiting_1" : "auth_so_waiting", { n: w.total })}`,
      { ok: HT("more_lo_save"), cancel: HT("auth_so_remove"), danger: false, dismissed: null });
    const keep = () => { forgetPhoneCopies(); try { localStorage.setItem(KEPT_UNSENT, uid); } catch { } };
    if (pick === true) { if (!saveUnsentCopy(w.unsent, w.attention, w.care, w.acks)) return keep(); }
    else if (pick !== false || !await askConfirm(HT(w.total === 1 ? "more_lo_sure_1" : "more_lo_sure", { n: w.total }), { ok: HT("common_delete"), cancel: HT("common_go_back"), danger: true, safe: true })) return keep();
  }
  try { if (localStorage.getItem(KEPT_UNSENT) === uid) localStorage.removeItem(KEPT_UNSENT); } catch { }
  forgetAccountOnPhone(uid); pendingIds.clear();
  if (why === "remote" && w.total) toast(HT("auth_so_done"), 7000);
}
function forgetAccountOnPhone(uid) {
  forgetPhoneCopies();
  const family = ["bc.toasted", "bc.tasks.ensured", "bc.join", "bc.install", "bc.replaces", "bc.pushMoved"];
  try { Object.keys(localStorage).forEach(k => {
    if (k.startsWith("kb.welcome.") || k.startsWith("kb.push.")) return;   // "seen the welcome", "had reminders on": no records
    if (family.includes(k) || k.startsWith("bc.reminders.") || k.startsWith("bc.ideaFavs.") || (uid && k.includes(uid))) localStorage.removeItem(k);
  }); } catch { }
  try { sessionStorage.clear(); } catch { }
}
// Lock-screen notifications for this account stop on this phone at log out (the next person must not get them). Online,
// the server's row goes too; offline, the phone's registration is dropped and the server removes its row at the next
// send (410 Gone). Reminders come back by themselves when the same person signs in here again (kb.push.<id>).
async function forgetPushOnLogout() {
  if (!pushCapable() || Notification.permission !== "granted") return;
  const sub = await Promise.race([currentSubscription(), new Promise(r => setTimeout(() => r(null), 1500))]); if (!sub) return;
  if (!isOffline()) try { await supabaseClient.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); } catch { }
  try { await sub.unsubscribe(); } catch { }
  pushSynced = false;
}
window.logout = async () => {
  closeSheet();
  if (!isOffline()) { if (outboxRead().length) await flushOutbox(); if (cpQueue().length) await flushCareQueue(); if (ackQueue().length) await flushAckQueue(); }
  // everything this phone still holds for the account (audit C-06): entries, "Needs attention", care-profile changes, "Got it"s
  const w = localWaiting(), { unsent, attention, care, acks } = w, waiting = w.total;
  if (waiting) {
    const pick = await askLogoutChoice(waiting);
    if (pick === "save") { if (!saveUnsentCopy(unsent, attention, care, acks)) return; }
    else if (pick === "remove") { if (!await askConfirm(HT(waiting === 1 ? "more_lo_sure_1" : "more_lo_sure", { n: waiting }), { ok: HT("more_lo_sure_ok"), cancel: HT("common_go_back"), danger: true, safe: true })) return; }
    else { if (!isOffline()) { flushOutbox(); flushCareQueue(); flushAckQueue(); } if (attention.length) openAttention(); return; }
  }
  const uid = session?.user?.id;
  selfSignOut = true; setTimeout(() => { selfSignOut = false; }, 3000);
  await forgetPushOnLogout();
  // Offline, the server can't be told: the session is still removed from this phone (scope "local").
  try { const r = await supabaseClient.auth.signOut(); if (r?.error) await supabaseClient.auth.signOut({ scope: "local" }); } catch { try { await supabaseClient.auth.signOut({ scope: "local" }); } catch { } }
  forgetAccountOnPhone(uid); pendingIds.clear(); resetWorkspace(); renderAuth();
  if (waiting) toast(HT("more_lo_done"));
};
// Audit A-13: a save tapped twice (a slow network, an impatient second tap) runs once. While a save is on its way, the
// same action ignores further taps and its button shows it is busy; new notes and visits also carry an id made here.
const ONCE_ACTIONS = ["addCareNote", "helperHandover", "addChild", "createFamily", "joinFamily", "createBaby", "saveEntry", "addHeldFinished", "saveTask", "saveVaccineGiven", "saveVaccineEdit", "addVaccine",
  "saveVaccineDraft", "saveMedProfile", "saveCourse", "saveAppt", "saveIllness", "saveVisit", "saveVisitEdit", "uploadAndRead", "saveMilestone", "addWord", "saveWord", "saveFood", "createAlbum", "addAlbumPhotos",
  "saveAlbumItems", "saveVoiceDrafts", "saveRules", "saveMember", "saveBabyProfile", "saveNotifPrefs"];
const onceBusy = new Set();
ONCE_ACTIONS.forEach(name => { const f = window[name]; if (typeof f !== "function") return;
  window[name] = async (...args) => {
    if (onceBusy.has(name)) return;
    onceBusy.add(name);
    const btn = window.event?.target?.closest?.("button"), was = btn?.disabled;
    if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
    try { return await f(...args); }
    finally { onceBusy.delete(name); if (btn) { btn.disabled = !!was; btn.removeAttribute("aria-busy"); } }
  }; });
init();
