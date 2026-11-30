// Vaccination engine (checklist P0-10): pure date logic, no screens, no network.
// DARK ON PURPOSE: this file is NOT loaded by index.html or used by app.js. It stays unwired until a clinically
// reviewed schedule exists in vaccine_schedules with status 'approved' and reviewer fields filled (see canShow).
// The only schedule in the database today is 'TEST-SYNTHETIC' (draft, invented ages, never for families).
// This engine has NOT been clinically validated. See docs/kangaboo/clinical/vaccine-engine.md.
//
// Records, not care: the engine describes what the family has recorded. A dose with no record is "no record"
// (has_record: false), never "missed". Statuses are codes for the UI to translate, not English sentences:
//   recorded     a date is recorded for this dose
//   not_yet      no record, and the recommended date (or the earliest allowed date) hasn't arrived
//   due          no record, inside the usual window
//   catch_up     no record, past the usual window but inside the schedule's catch-up window
//   past_window  no record, past every window the schedule defines
//   needs_review the data doesn't add up (bad date, record earlier than the schedule allows, broken dose link);
//                a person should look, the engine won't guess
(function () {
  "use strict";
  const DAY = 86400000;
  const isInt = v => Number.isInteger(v) && v >= 0;
  const intOrNull = v => v === null || v === undefined ? null : v;

  function parse(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const t = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    return new Date(t).toISOString().slice(0, 10) === iso ? t : null;   // rejects 2026-02-30
  }
  const fmt = t => t === null ? null : new Date(t).toISOString().slice(0, 10);
  const addDays = (t, n) => t + n * DAY;

  // recorded: { dose_key: "YYYY-MM-DD" } or [{ dose_key, given_on }] (also accepts `date`).
  function recordMap(recorded) {
    const m = {};
    if (Array.isArray(recorded)) for (const r of recorded) { if (r && r.dose_key) m[r.dose_key] = r.given_on || r.date || null; }
    else if (recorded && typeof recorded === "object") Object.assign(m, recorded);
    return m;
  }

  function validDose(d) {
    if (!d || typeof d.dose_key !== "string" || !d.dose_key) return false;
    if (!isInt(d.min_age_days) || !isInt(d.recommended_age_days) || d.recommended_age_days < d.min_age_days) return false;
    const max = intOrNull(d.max_age_days), cu = intOrNull(d.catch_up_until_days), iv = intOrNull(d.min_interval_days_from_previous);
    if (max !== null && (!isInt(max) || max < d.recommended_age_days)) return false;
    if (cu !== null && (!isInt(cu) || cu < d.recommended_age_days)) return false;
    if (iv !== null && !isInt(iv)) return false;
    return true;
  }

  function plan(schedule, doses, dobISO, recorded, todayISO) {
    const dob = parse(dobISO), today = parse(todayISO), rec = recordMap(recorded);
    const list = (doses || []).filter(d => !schedule || !schedule.id || !d || !d.schedule_id || d.schedule_id === schedule.id)
      .slice().sort((a, b) => ((a && a.recommended_age_days) || 0) - ((b && b.recommended_age_days) || 0));
    const byKey = {}; for (const d of list) if (d && d.dose_key) byKey[d.dose_key] = d;

    return list.map(d => {
      const out = { dose_key: d && d.dose_key, label: d && d.label, antigen_codes: (d && d.antigen_codes) || [],
        due_on: null, earliest_on: null, latest_on: null, catch_up_until_on: null,
        recorded_on: null, has_record: false, waits_for: null, status: "needs_review", reason: null };
      const review = reason => { out.status = "needs_review"; out.reason = reason; return out; };
      if (dob === null || today === null) return review("bad_date");
      if (!validDose(d)) return review("bad_dose_definition");
      const prevKey = d.previous_dose_key || null;
      if (prevKey && !byKey[prevKey]) return review("unknown_previous_dose");

      const recRaw = rec[d.dose_key];
      const recT = recRaw ? parse(recRaw) : null;
      if (recRaw && recT === null) return review("bad_record_date");

      // Earliest allowed date: minimum age, and the minimum interval from the previous dose's RECORDED date.
      let earliest = addDays(dob, d.min_age_days);
      const iv = intOrNull(d.min_interval_days_from_previous);
      if (prevKey) {
        const pRaw = rec[prevKey], pT = pRaw ? parse(pRaw) : null;
        if (pRaw && pT === null) return review("bad_record_date");
        if (pT !== null) { if (iv !== null) earliest = Math.max(earliest, addDays(pT, iv)); }
        else out.waits_for = prevKey;   // previous dose has no record yet: this one can't be placed
      }
      const due = Math.max(addDays(dob, d.recommended_age_days), earliest);
      const max = intOrNull(d.max_age_days), cu = intOrNull(d.catch_up_until_days);
      const latest = max === null ? null : addDays(dob, max);
      const cuEnd = cu === null ? null : addDays(dob, cu);
      out.earliest_on = fmt(earliest); out.due_on = fmt(due); out.latest_on = fmt(latest); out.catch_up_until_on = fmt(cuEnd);

      if (recT !== null) {
        out.recorded_on = fmt(recT); out.has_record = true;
        if (recT < dob) return review("record_before_birth");
        if (recT > today) return review("record_in_future");
        if (out.waits_for) return review("previous_dose_not_recorded");
        if (recT < earliest) return review("record_before_earliest");
        out.status = "recorded"; return out;
      }

      if (out.waits_for) { out.status = "not_yet"; return out; }   // until the previous dose is recorded
      if (today < due) out.status = "not_yet";
      else if (latest === null || today <= latest) out.status = "due";
      else if (cuEnd !== null && today <= cuEnd) out.status = "catch_up";
      else out.status = "past_window";
      // (if the interval pushes the due date past the usual window, today > latest above makes it catch-up)
      return out;
    });
  }

  const filled = v => typeof v === "string" && v.trim() !== "";
  // Only an approved schedule with a named, credentialed reviewer and review date may ever reach a family.
  function canShow(schedule) {
    return !!schedule && schedule.status === "approved" && filled(schedule.reviewer_name)
      && filled(schedule.reviewer_credentials) && !!schedule.reviewed_on && filled(schedule.source_name) && filled(schedule.version);
  }

  const STATUSES = ["recorded", "not_yet", "due", "catch_up", "past_window", "needs_review"];
  const api = { plan, canShow, STATUSES, version: 1 };
  if (typeof window !== "undefined") window.VaccineEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
