/* =====================================================================================
   KANGABOOH · free tools (baby age, corrected age) · runs entirely in the browser, no network.
   Pure date arithmetic on calendar dates (UTC midnight), so time zones and daylight saving
   never shift a result. window.KBTools exposes the pure functions for tests.
   ===================================================================================== */
(function () {
  "use strict";
  const DAY = 86400000;

  /* "YYYY-MM-DD" -> UTC ms at midnight, or null */
  function parseDate(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || "").trim());
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const t = Date.UTC(y, mo - 1, d);
    const back = new Date(t);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
    return t;
  }
  function fmtISO(t) { return new Date(t).toISOString().slice(0, 10); }
  function todayISO() {
    const n = new Date();   // the viewer's local calendar date
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  }
  const daysInMonth = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  /* add whole calendar months; day clamps to the month's end (31 Jan + 1 month = 28/29 Feb) */
  function addMonths(t, n) {
    const d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
    const ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12;
    return Date.UTC(ty, tm, Math.min(d.getUTCDate(), daysInMonth(ty, tm)));
  }
  /* calendar difference from a to b (a <= b): whole months, then remaining days */
  function monthsDays(a, b) {
    const da = new Date(a), db = new Date(b);
    let months = (db.getUTCFullYear() - da.getUTCFullYear()) * 12 + (db.getUTCMonth() - da.getUTCMonth());
    if (addMonths(a, months) > b) months--;
    const days = Math.round((b - addMonths(a, months)) / DAY);
    return { months, days };
  }

  /* Baby age on a given date. Returns { error } or the parts. */
  function babyAge(birthISO, onISO) {
    const b = parseDate(birthISO), o = parseDate(onISO);
    if (b === null) return { error: "birth" };
    if (o === null) return { error: "on" };
    if (o < b) return { error: "order" };
    const totalDays = Math.round((o - b) / DAY);
    const md = monthsDays(b, o);
    return { totalDays, weeks: Math.floor(totalDays / 7), weekDays: totalDays % 7, months: md.months, monthDays: md.days, years: Math.floor(md.months / 12), yearMonths: md.months % 12 };
  }

  /* Corrected age = chronological age − (40 weeks − gestational age at birth). */
  function correctedAge(birthISO, gaWeeks, gaDays, onISO) {
    const age = babyAge(birthISO, onISO);
    if (age.error) return age;
    const w = Number(gaWeeks), d = Number(gaDays || 0);
    if (!Number.isInteger(w) || w < 22 || w > 42) return { error: "gaWeeks" };
    if (!Number.isInteger(d) || d < 0 || d > 6) return { error: "gaDays" };
    const gaTotal = w * 7 + d;
    const earlyDays = 280 - gaTotal;                       // negative when born after 40 weeks
    const correctedDays = age.totalDays - earlyDays;
    const b = parseDate(birthISO), o = parseDate(onISO);
    const due = b + earlyDays * DAY;
    const out = { chronological: age, gaTotal, earlyDays, correctedDays, dueISO: fmtISO(due), preterm: gaTotal < 37 * 7, beforeDue: correctedDays < 0 };
    if (correctedDays >= 0) {
      const md = monthsDays(due, o);
      Object.assign(out, { cWeeks: Math.floor(correctedDays / 7), cWeekDays: correctedDays % 7, cMonths: md.months, cMonthDays: md.days });
    }
    return out;
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + "s")}`;
  const wd = (w, d) => d ? `${plural(w, "week")} ${plural(d, "day")}` : plural(w, "week");
  const md = (m, d) => d ? `${plural(m, "month")} ${plural(d, "day")}` : plural(m, "month");
  const niceDate = iso => { const t = parseDate(iso); return t === null ? iso : new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); };

  window.KBTools = { parseDate, addMonths, monthsDays, babyAge, correctedAge, wd, md, plural };

  /* ---------------- UI wiring ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const MSG = {
    birth: "Enter your baby's date of birth.",
    on: "Enter the date to calculate on.",
    order: "The date of birth must be on or before the date you're calculating for.",
    gaWeeks: "Enter the weeks of pregnancy at birth, between 22 and 42.",
    gaDays: "Extra days must be between 0 and 6."
  };
  const FIELD = { birth: "birth", on: "on", order: "birth", gaWeeks: "gaw", gaDays: "gad" };

  function setup(form, compute, render) {
    if (!form) return;
    const out = $("#result"), err = $(".tool-err", form);
    const on = $("#on", form); if (on && !on.value) on.value = todayISO();
    const clear = () => { form.querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid")); err.textContent = ""; };
    form.addEventListener("submit", e => {
      e.preventDefault(); clear();
      const r = compute(form);
      if (r.error) {
        err.textContent = MSG[r.error];
        const f = $("#" + FIELD[r.error], form);
        if (f) { f.setAttribute("aria-invalid", "true"); f.focus(); }
        return;
      }
      out.innerHTML = render(r);
      out.hidden = false;
    });
  }

  setup($("#ageForm"), f => babyAge($("#birth", f).value, $("#on", f).value), r => `
    <h2>Result</h2>
    <p class="big">${plural(r.totalDays, "day")} old</p>
    <ul>
      <li><strong>${wd(r.weeks, r.weekDays)}</strong></li>
      <li><strong>${md(r.months, r.monthDays)}</strong>${r.years ? ` (${plural(r.years, "year")}${r.yearMonths ? " " + plural(r.yearMonths, "month") : ""})` : ""}</li>
    </ul>
    <p>Months are calendar months counted from the birth date.</p>`);

  setup($("#cForm"), f => correctedAge($("#birth", f).value, $("#gaw", f).value === "" ? NaN : $("#gaw", f).value, $("#gad", f).value || 0, $("#on", f).value), r => {
    const a = r.chronological;
    const ga = wd(Math.floor(r.gaTotal / 7), r.gaTotal % 7);
    let head, early;
    if (r.earlyDays > 0) early = `40 weeks − ${ga} = <strong>${wd(Math.floor(r.earlyDays / 7), r.earlyDays % 7)}</strong> (${plural(r.earlyDays, "day")}) early`;
    else if (r.earlyDays === 0) early = `Born at exactly 40 weeks: 0 days early`;
    else early = `Born ${plural(-r.earlyDays, "day")} after 40 weeks, so there is nothing to correct`;
    if (r.beforeDue) head = `<p class="big">Not yet at due date</p><p>Your baby is ${plural(a.totalDays, "day")} old and their due date is ${niceDate(r.dueISO)}, ${plural(-r.correctedDays, "day")} from the date you chose. Corrected age starts counting from the due date.</p>`;
    else if (r.earlyDays <= 0) head = `<p class="big">${plural(a.totalDays, "day")} old</p><p>For a baby born at 40 weeks or later, corrected age is the same as actual age.</p>`;
    else head = `<p class="big">Corrected age: ${wd(r.cWeeks, r.cWeekDays)}</p><p>That is ${plural(r.correctedDays, "day")}, or ${md(r.cMonths, r.cMonthDays)} counted from the due date (${niceDate(r.dueISO)}).</p>`;
    const note = r.preterm ? "" : `<p>Corrected age is usually talked about for babies born before 37 weeks. Your paediatrician can tell you whether it applies to your baby.</p>`;
    return `<h2>Result</h2>${head}
      <div class="work">
        <p><strong>The arithmetic</strong></p>
        <p>1. Actual age: ${plural(a.totalDays, "day")} (${wd(a.weeks, a.weekDays)})</p>
        <p>2. ${early}</p>
        <p>3. Corrected age = ${a.totalDays} − ${Math.max(r.earlyDays, 0)} = <strong>${r.earlyDays > 0 ? r.correctedDays : a.totalDays} days</strong></p>
      </div>${note}`;
  });
})();
