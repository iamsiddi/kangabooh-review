# Kangaboo · Consolidated Execution Board (Program V2, revision 3)

29 November 2026 · Responds to the *Founder's Response to Product Blueprint V2*.
Supersedes the open items in `blueprint.md` (which keeps its research and now carries a revision note).
Effort figures are **engineering days** for the work in this repo, plus the **external time** that only people can provide (clinical review, legal review, device testing). They are estimates from the actual code and scope, not commitments.

---

## 0. Standing mandate (29 Nov 2026) and live progress
The owner approved Blueprint V2, this board, and an **autonomous end-to-end execution mandate** across workstreams A–G: clinical safety, family and multi-child, LifeStage, the parent experience, privacy and security, the website, and Boo.

- **Standing approval:** research, implementation, refactoring, tests, synthetic environments, prototypes, performance and accessibility work, local migrations, staging packages, docs and local commits.
- **The owner is involved only for:**
  - significant product or brand decisions (batched, three alternatives with prototypes);
  - clinical or legal review;
  - spending;
  - uploading proprietary art or sensitive data;
  - credentials or registrar actions;
  - production migration, deploy, push or merge;
  - irreversible actions or material privacy/security trade-offs;
  - genuine blockers.
- **Resume file:** `STATE.md` (next to this board).

**Decisions recorded with the mandate:**
- **D-023 A, D-024 A, D-025 B:** approved.
- **D-026:** modified B (30-day deletable AI history with an option to turn history off, subject to privacy review).
- **D-027 B:** per-child authorisation from day one, with simple defaults. The owner chose B over my C, and §4 is updated.
- **D-028:** prototypes, then a joint review.
- **D-029:** A+B+C combined.

| Workstream | Item | State | Evidence |
|---|---|---|---|
| A | Medicine dose safety (P0-1) | **Built and tested; release pending approval** | `hotfix/medicine-dose-safety` d74da31. 36 real-PostgreSQL checks: duplicates and loss 0/15 vs 15/15 on the old path. Rollback rehearsed. |
| A | Vaccine mitigation (P0-2) | **Built and tested; release pending approval** | 325b7a2. Full suite 494/494. |
| A | Port both to the redesign | Done | 2f7f888, ff0c364. Full suite 555/555. |
| G | K-043 Boo eyelids flickered at 30 fps (found independently) | Fixed | ff0c364, with a 30 fps regression check |
| A | Staging evidence | **Blocked:** needs a Supabase staging project from the owner | — |
| B/E | Roles, per-child access, integrity (P0-4, P0-5, P0-7) | **Built and tested** (redesign branch) | c422785: 53 real-Postgres checks. 7795aa5: app UI, 565/565. |
| E | Found independently: any member could remove anyone (including the founder); the family invite code was reusable and gave full parent access | Fixed on the redesign branch. **Production mitigation built** (hotfix c3e3501): single-use code, founder can't be removed. Release pending approval. | 3 database checks; full suite passes |
| D/E | P0-11 unsynced entries at logout | Done | Send-first plus a warning; per-account storage confirmed |
| B | P0-6 multi-child in the app (core) | **Built and tested** | 0402756: switcher, family strip, per-child state, add a child; 584/584 |
| A/E | Production safeguards round 2: AI privacy, earlier vaccine dates silent everywhere, conflicting medicine records marked | **Built and tested** (hotfix plus redesign) | Each check proven to fail without its fix |
| — | Review packages (clinical, staging, devices, owner) | Done | `docs/kangaboo/review-packages/` |

---

## 1. Decisions

### Accepted as proposed
| ID | Decision | Owner's words, recorded |
|---|---|---|
| D-015 | Staged release in 7 steps (safety mitigation → hotfix → privacy and security → internal validation → family beta → staged rollout → GA) | "Approve staged release" |
| D-017 | Free at launch. No price set yet. Never paywall safety, own records, basic export or essential multi-child care. Never monetise child data. | "Approve free access at launch" |
| D-022 | Hybrid navigation (C) | "Yes, keep C" |

### Accepted with modifications
| ID | Change from my proposal |
|---|---|
| **D-012** | **Corrected:** the domains have been **purchased**. My "not registered (VERIFIED)" overclaimed. Registry lookups (whois for .in, RDAP for .app) said "available" on 29 Nov. That can lag a new purchase, or point to an order that didn't complete. Status is now **"purchased, pending registrar verification and DNS"**. §6 has the DNS plan, with no registrar access needed. |
| **D-013** | Not a list correction: a **versioned vaccination engine** (§3). Immediate mitigation must not rely on a disclaimer while wrong recommendations stay on screen. |
| **D-014** | Hotfix **approved for preparation**, with a different design. My branch fix can lose a record on a network drop. The hotfix becomes **one atomic server-side operation** (§2), built on an isolated branch from `main`. |
| **D-016** | Headline "Every little thing. Together.", supporting line, emotional promise, India-first and globally designed; growing journey visible but nothing unbuilt advertised. |
| **D-018** | High priority, and **before** AI is public. **Retention is not decided:** I'll present three options (§9, P0-9). |
| **D-019** | Four roles approved in principle; a **full permissions matrix** comes before any code (§4). |
| **D-020** | Real review process; a **reviewer onboarding brief** is being prepared (§7). |
| **D-021** | First-party analytics in principle, with a precise North Star (§8). |
| LifeStage | **Not** postponed to 6 months: a versioned architecture, plus three chapter configurations prototyped (birth–1 month, 1–3 months, approaching 6 months). |
| Helper Mode | New priority: three alternatives as working prototypes (§5). |
| Outbox on logout | **Withdrawn.** Clearing it could discard unsynced care. Replaced by account-scoped pending writes with recovery (P0-11). |

### Still needs your approval (with my recommendation)
| ID | Decision | Options | Recommend |
|---|---|---|---|
| **D-023** | Immediate vaccine mitigation in production | **A:** stop showing auto-generated due dates; show recorded doses plus "Add your paediatrician's plan" · **B:** keep dates and mark every one "Needs paediatrician confirmation" · **C:** hide the vaccine section | **A.** It removes wrong guidance without hiding records. Past entries are kept unchanged and marked "from the earlier automatic list". |
| **D-024** | Production database migration for the dose hotfix (new function and constraint) | **A:** migration plus client change · **B:** client-only guard (can't be made fully atomic) · **C:** wait for the redesign | **A.** It's the only option meeting "zero lost and zero duplicate" in our tests. |
| **D-025** | App domain move (`baby-companion.pages.dev` → `app.kangaboo.app`) | **A:** move now · **B:** move at the private beta, with an in-app transfer that flushes unsynced records first · **C:** keep pages.dev | **B.** A new origin doesn't inherit unsynced records, local caches or push subscriptions. |
| **D-026** | AI chat retention default | **A:** no history (each question stands alone) · **B:** 30 days, deletable · **C:** keep until the parent deletes, plus "pause history" | **B.** See P0-9; this is a policy hypothesis for legal review. |
| **D-027** | Per-child access at multi-child launch | **A:** family-level roles first; per-child access before twins and blended families · **B:** per-child access from day one · **C:** per-child access only for caregivers and viewers | **C.** Parents see all children; caregivers and viewers are limited per child. Enforced server-side, which covers nannies and separated families at lower complexity. |
| **D-028** | Helper Mode direction (after the prototypes) | three prototypes, §5 | decide after you try them |
| **D-029** | LifeStage chapter configuration (after the prototypes) | three prototypes, §5 | decide after you try them |
| Open | D-006, D-007, D-008, D-011, Boo tilt | Boo track | unchanged |

---

## 2. Immediate production safety (isolated from the redesign)

**Branch:** `hotfix/medicine-dose-safety` from `main`. The redesign is **not** included. **Nothing deploys without your explicit approval.**

### What's wrong today (VERIFIED)
| Path | Production `main` | Branch `kangaboo-redesign` (my first fix) |
|---|---|---|
| Scheduled dose "Given" (`doseTask`) | Record, then complete. Two caregivers → **two records, two next doses**. Drop between steps + retry → **duplicate**. | Complete, then record. Drop between steps → task done, **record lost**. ✗ |
| Unscheduled "Give now / another dose" (`giveNow`) | No client ID: retry after timeout → **duplicate record + two next-dose tasks** | same |
| Offline | Medicine logs go through the outbox, but `doseTask`/`giveNow` are online-only | same |

### Design: one atomic, idempotent server operation
- **New Postgres function `record_medicine_dose`.** It takes: task, medication, status, the client's dose ID, the time and the child.
  - It runs as **one transaction**, with the parent's own access rules applied, after a family/child membership check.
  - **Steps:**
    1. Lock the scheduled task row.
    2. If the task is already done, return the existing dose record (`already`).
    3. Insert the dose using the client's ID. If that ID already exists, return it (`retry`).
    4. Complete the task.
    5. Schedule the next dose in the same transaction.
- **Database constraints:**
  - At most **one "Given" or "Skipped" record per scheduled task** (unique index on the dose's `task_id`).
  - The child must belong to the family. All within the migration.
- **"Give another dose" (legitimate additional doses):**
  - Same function without a task, using its client ID.
  - If a dose was recorded in the last 30 minutes, the app asks "record another dose?" (no silent block).
  - **This copy needs clinical review** (it's a dosing prompt).
- **Offline:** the call is queued in the existing outbox with its client ID and replayed on reconnect. Replays are harmless.
- **We don't claim** software prevents physical double dosing. The wording stays factual: "Already recorded by Rahul at 9:42".

### Test plan (acceptance: 0 duplicate and 0 lost records across all scenarios)
- simultaneous caregivers;
- simultaneous offline caregivers who later reconnect;
- network cut between client and server, and after the server commits but before the reply;
- retry after timeout, and duplicate requests;
- app killed mid-request, then outbox replay;
- correction: delete a wrong dose, then record the right one;
- legitimate extra dose;
- two children with the same medicine;
- recurring course up to its end date;
- skip and undo.

Run in the browser suite against the mock, **and** against a real local Postgres with the actual migration (the database suite in `tests/check.sh detailed`).

### Before release: staging evidence, impact, rollback
- **Evidence:**
  - migration applied to a staging copy (never production data);
  - the scenario report;
  - before/after behaviour on a low-end Android and an iPhone.
- **Impact:** existing records stay unchanged. Past duplicates are **reported to you, not merged** (merging historical medical records needs review).
- **Rollback:** the client falls back to the current path if the function is missing. The migration's down script drops the function and index (no data loss).
- **Effort:** 3–4 engineering days, plus staging time.

### Vaccine mitigation (D-023), shipped with the hotfix
- Stop generating automatic due dates.
- Recorded doses stay as they are; auto-generated "planned" items are labelled "from the earlier automatic list · confirm with your paediatrician".
- Add "Add your paediatrician's plan".
- **No new clinical content is added** (that waits for review).
- **Effort:** 1 day.

---

## 3. Vaccination engine (D-013)

| Element | Design |
|---|---|
| **Sources** | `vaccine_schedules` (NIS, IAP; version, effective date, source URL or document, **reviewer name and date**) and `schedule_doses` (antigen components, dose number, min/recommended/max age in **days**, min interval from previous dose, catch-up rules) |
| **Antigens** | Every product maps to antigens (e.g. a hexavalent = DTaP+IPV+Hib+HepB). Due-ness is judged per **antigen and dose number**, so combination vaccines never double-count or hide a missing antigen. |
| **Dates** | Days and weeks from date of birth, exact (no fractional months). Calendar-month doses use calendar arithmetic. Corrected age is **not** used for vaccines (chronological age per standard practice; confirm in review). |
| **Plans** | Per child: `government`, `IAP`, or **paediatrician's plan** (custom doses override suggestions). The parent picks; nothing switches silently. |
| **Catch-up** | Computes the next eligible dose from actual history and minimum intervals. Shows "talk to your paediatrician" rather than inventing a plan when the rules are ambiguous. |
| **Duplicates** | One open recommendation per antigen and dose; recording a combination closes all its antigens. |
| **History** | Existing records are never rewritten. They're mapped to antigens by a reviewed mapping, and unmapped ones stay "recorded, not matched". |
| **Exceptions** | Contraindication or deferral entries from the paediatrician pause recommendations for that antigen. |
| **Migration for existing children** | Not automatic: each family sees "Your schedule has been updated: review" before new recommendations apply. |
| **Effort** | Engine and data model 6–8 days; review UI and migration 3 days; **external:** clinical authoring and review of both schedules (reviewer time) |

---

## 4. Permissions matrix (D-019, with D-027 B): the specification being implemented
| Capability | Owner | Parent | Caregiver | Viewer |
|---|---|---|---|---|
| Log care for permitted children | ✓ | ✓ | ✓ | – |
| View care records | ✓ all | ✓ all | permitted children | permitted children |
| Medical records (visits, prescriptions, documents) | ✓ | ✓ | view only, if granted per child | – |
| Private maternal / parent notes | own only | own only | – | – |
| Add or edit children | ✓ | ✓ | – | – |
| Invite members | ✓ | ✓ (caregiver/viewer only) | – | – |
| Change roles, per-child access | ✓ | – | – | – |
| Remove a member | ✓ | caregiver/viewer only | – | – |
| Remove the owner | **never** (ownership must be transferred first) | – | – | – |
| Transfer ownership | ✓ (to a parent, confirmed by the recipient) | – | – | – |
| Export | ✓ family | ✓ family | – | – |
| Delete family | ✓ (with confirmation and delay) | – | – | – |
| Leave family | after transfer | ✓ | ✓ | ✓ |

- **Invitations:** expire in 7 days and are single-use; legacy codes expire on migration.
- **Revocation:**
  - access ends immediately at the server, so data isn't readable after revocation;
  - copies already on that phone are cleared at its next sync;
  - **that limit is stated honestly.**
- **Separated families:** the app doesn't infer guardianship.
  - Two owners of different families may each have a child profile.
  - **Shared custody** (one child visible to two separate families) is a **later feature** needing legal input. It's flagged, not designed.
- **Per-child access (D-027 B):**
  - Every member has a child-access list, enforced by the server on every child-linked table.
  - **Default:**
    - Owners and parents get all children, including children added later.
    - Caregivers and viewers get the children chosen at invite time; the invite screen pre-ticks all of them, so an ordinary family taps once.
  - Only the owner can narrow a parent's access.
  - The owner always keeps all children.
- **Effort:**
  - roles + RLS + transfer + invites: 5–6 days;
  - per-child access for all roles: +3–4 days.

---

## 5. Prototypes to build for your decisions (branch only, synthetic data)
| Prototype | Alternatives | Effort |
|---|---|---|
| **Helper Mode (D-028)** | **A · Caregiver lens:** the same app with only assigned activities, larger controls and a "call parent" button. **B · Big-button mode:** 4–6 icon tiles and a one-line status per child, Hindi or English, chosen per person. **C · Shared tablet "family board":** a kitchen display with status and one-tap logging, no navigation. | 4–5 days |
| **LifeStage (D-029)** | Three chapter configurations from one versioned config: **Birth–1 month** (feeds, diapers, sleep prominent; recovery and handover), **1–3 months** (awake windows, tummy time, play ideas introduced), **approaching 6 months** (first-foods preparation, questions for the doctor). For each, three presentations: **A** quiet re-ordering, **B** chapter card with explanation, **C** a "what's changing" preview a week before. | 5–6 days |
| **Today: missing vs missed** | The current card vs factual "Last feed recorded 3h ago" vs a "no recent record" state | 1–2 days |
| **Add/switch child and twins side by side** | Child chips in the header vs a family overview card vs a swipe between children | 3 days |

**My challenge on Helper Mode:**
- It depends on roles (§4) and on translation. The app has **no translation layer**, and about 360+ UI string sites live in a single 4,800-line file.
- Translating the whole app is **8–12 days**, plus a native-speaker review.
- **Recommendation:** translate the **Helper Mode surfaces first** (2–3 days), then the rest.

---

## 6. Domains and deployment: DNS plan (no registrar credentials needed)

**Recommended:** use the **free Cloudflare plan as the DNS host** for both domains. In your registrar's dashboard, change the nameservers to the two Cloudflare provides when you add each zone. Then:

| Name | Type | Target | Purpose |
|---|---|---|---|
| `kangaboo.app` | CNAME (flattened at apex) | `<site-project>.pages.dev` (set when you add the custom domain in Pages) | Public website |
| `www.kangaboo.app` | CNAME | same | redirect to apex (Pages rule) |
| `app.kangaboo.app` | CNAME | `baby-companion.pages.dev` | The app (**after D-025**) |
| `kangaboo.in`, `www.kangaboo.in` | proxied placeholder | Redirect Rule → `https://kangaboo.app/$1` (301) | Redirect |
| `kangaboo.app` | TXT | `v=spf1 -all` until a mail provider is chosen | Blocks spoofing |
| `_dmarc.kangaboo.app` | TXT | `v=DMARC1; p=reject` until mail is set up | Blocks spoofing |

- **If you'd rather keep the registrar's DNS:**
  - use the same CNAMEs (at the apex, an ALIAS/ANAME record if supported);
  - set up the `.in` redirect with the registrar's URL forwarding.
- **`.app` is HTTPS-only by design.** Browsers force HTTPS for every .app domain (HSTS preload), so certificates must exist before the domain is linked. Cloudflare Pages issues them automatically.
- **App indexing:**
  - add `X-Robots-Tag: noindex` plus a disallow-all robots.txt for the app host;
  - private data is protected by **login and database rules**, not by robots.
  - Security headers (CSP, HSTS, frame, permissions) go in `public/_headers`, tested on staging first.

---

## 7. Clinical review requirements (register)
| Item | Today | Needs |
|---|---|---|
| Vaccine schedules (NIS, IAP) | Incomplete hardcoded list | Authored data + review + version |
| Fever bands by age | Implemented; threshold inconsistency (39.0 vs 38.9) | Reviewed bands, method-aware |
| Temperature method (rectal/axillary/tympanic/forehead) | Not captured | Field + method-specific guidance |
| Low temperature | Not handled | Reviewed threshold + escalation copy |
| Corrected age (preterm) | Gestation stored, unused | Where used (growth, milestones), where not (vaccines); until what age |
| Growth references | WHO LMS (correct maths) | Confirm reference choice, units, "unusual change" wording |
| Development, milestones, play | Existing content | Review; no "behind" language |
| Complementary feeding, allergens | First foods exist | Nutrition review; India-specific foods |
| Escalation copy ("call your doctor now") | Exists in fever | Single reviewed source |
| Dosing prompts ("record another dose?") | New (hotfix) | Review wording |

- **Reviewer onboarding brief:** `docs/kangaboo/clinical/reviewer-brief.md` (to write). It covers qualifications, scope, the versioned approval log (who, what, when, version), the 6-monthly review cycle, the correction process, and when a specialist (nutrition, lactation, developmental) is needed.
- **No fictional profiles. No claim of review until a review is logged.**

## 8. Privacy, legal and analytics requirements
- **Legal review (external):**
  - DPDP Act and Rules 2025: verifiable parental consent, children's data, commencement dates (~May 2027 for the children's provisions), health-data handling;
  - processor terms (Supabase, Anthropic: retention, region, training);
  - Privacy Policy and Terms drafts;
  - shared-custody questions.
- **Analytics design:**
  - first-party events only, keyed by a **pseudonymous household ID** (no names, DOB, health data, photos or free text);
  - **event types only, with no values:** `log_saved{kind}`, `timer_started`, `caregiver_joined`, `handover_viewed`, `export_done`, `sync_failed`, `duplicate_prevented`;
  - aggregated daily; raw events kept 30 days.
- **North Star (precise):**
  - **"Weekly assisted families": households where, in a week, at least 2 caregivers acted on shared care information.**
  - Acting means viewing a handover or another person's record, then logging or completing related care.
  - **Or:** a parent used a care summary (doctor summary or handover) without a duplicate or failed record.
  - It rewards coordination and relief, not log volume.
- **Effort:**
  - analytics pipeline 3–4 days;
  - legal drafts 2 days (for counsel to finalise).

---

## 9. P0 implementation tasks (in order; dependencies in brackets)
| # | Task | Effort | Gate |
|---|---|---|---|
| P0-1 | Hotfix branch: atomic dose function + client + tests (§2) | 3–4 d | Your approval to deploy (D-024) |
| P0-2 | Vaccine mitigation (D-023) on hotfix branch | 1 d | D-023 |
| P0-3 | Remove unsupported website claims ("clinically reviewed guidance", "each threshold lists its source"); fill the Trust page placeholders only with confirmed facts | 0.5 d | none (factual) |
| P0-4 | Family/child integrity constraints (migration) | 1 d | staging |
| P0-5 | Roles, owner protection, transfer, invite expiry (after the §4 sign-off) | 5–6 d | matrix approval |
| P0-6 | Per-child correctness: timers, Boo, reminders and push include the child's name, caches keyed by child, export per child, child context locked during a form | 5–7 d | P0-4 |
| P0-7 | Per-child server authorisation (D-027) | 3 d | P0-5 |
| P0-8 | Duplicate-timer guard (DB partial unique index per child and kind) | 1 d | P0-4 |
| P0-9 | AI: server-side consent and authorisation; per-request minimal context; no full profile by default; logs scrubbed; withdrawal; chat deletion; export; retention per D-026 | 4–5 d | D-026 + legal review of processor terms |
| P0-10 | Vaccination engine (§3) | 9–11 d | clinical review |
| P0-11 | Account-scoped pending writes: unsynced records survive logout per account; on next login of the same account they sync; another account never sees them; "you have N unsynced entries" before logout | 2 d | none |
| P0-12 | Clinical rules: fever method, low-temperature handling, corrected age (code ready, copy pending review) | 3–4 d | clinical review |
| P0-13 | Analytics (§8) | 3–4 d | legal review |
| P0-14 | Operations: backup-restore drill, incident runbook, support and escalation path, error monitoring (privacy-safe), push delivery-failure handling, account recovery check, authorisation test suite (cross-family, cross-child, revoked user) | 4–5 d | none |

**Total P0 engineering:** about **45–55 days** (excluding external review time).

**Parallel website track:** architecture, legal drafts, Trust Centre, tools (age and corrected-age calculators), first reviewed pages, Search Console. About **8–10 days**; health pages wait for review.

**Boo:** separate. It never blocks P0.

---

## 10. Release gates
| Gate | Passes when |
|---|---|
| G1 Hotfix | Isolated branch; 0 duplicate and 0 lost in every §2 scenario (mock **and** real Postgres); staging migration applied; device check on low-end Android and iPhone; rollback rehearsed; **your approval** |
| G2 Privacy & security | P0-5/7/9/11/14 done; authorisation tests green; security headers on staging; counsel review recorded |
| G3 Internal validation | 2 weeks of real use by the team on physical devices, including offline and 2 caregivers; 0 data-loss defects; restore drill under 30 minutes |
| G4 Family beta | Feature flags per family; clinical review logged for everything shown; analytics live; 20–30 consenting families; support path staffed |
| G5 Staged rollout | Beta: ≥ 80% of families pass the 9 validation scenarios; duplicate rate < 0.5%; no open high-severity issue |
| G6 GA | Above sustained 4 weeks; Privacy Policy and Terms live; Play listing via TWA |

**Automated checks (browser suite, axe, header grades) are evidence, not proof.** Each gate requires physical-device and human results as listed.

## 11. Where I challenge the response
1. **Child-specific authorisation before multi-child (D-027):** full per-child access for parents adds risk without a clear benefit. Parents of one family normally share all children. Restricting **caregivers and viewers** per child covers the real cases (nannies, separated arrangements) with less complexity.
2. **Hindi support:** a full translation is 8–12 days of work plus native review. Helper Mode surfaces first gets the value sooner.
3. **LifeStage chapters before the vaccine engine?** No. The vaccine engine is safety. Chapters are prototyped in parallel but ship after G2.
4. **App domain move:** moving the live app's origin before the beta risks parents' unsynced records and notifications. Hence D-025 B.
