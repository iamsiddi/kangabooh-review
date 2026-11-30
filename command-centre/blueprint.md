# Kangaboo · Founder's Product Blueprint (Program V2)

29 November 2026 · Prepared in response to the *Co-founder Product & Growth Audit*.
**Evidence:** `research/codebase-discovery.md`, `research/market.md` and `research/website-seo.md` hold every source and `file:line`.
**Single source of truth:** this blueprint is mirrored in the Command Centre, under the **Program V2** tab, from `program.json → v2`.

**Labels used throughout:**
- **VERIFIED:** seen in our code, or on an official page today.
- **INFERRED:** likely, with the reason given.
- **HYPOTHESIS:** a strategic bet still to be tested with parents.

The audit itself states that it did no research or verification. It was also based on a recording of the **live** app, and that app is older than the redesign branch (details below).

> **Revision 2 (29 Nov 2026, after the founder's response).** Corrections and changes are in `execution-board.md`, the live plan:
> - **Domains:** purchased, pending registrar verification and DNS. My "not registered (VERIFIED)" below overclaimed: a registry lookup can lag a purchase.
> - **Dose fix:** the branch dose fix is **not** releasable. It can lose a record if the network drops; it's replaced by one atomic server operation.
> - **Outbox on logout:** "outbox cleared on logout" is withdrawn.
> - **Decisions:** D-012…D-021 are updated, and D-023…D-029 are added.

---

## 0. The five things to know first

1. **~~The brand domains are not registered~~ → purchased per owner; pending registrar verification and DNS (revision 2).**
   - `kangaboo.in`: "available for registration".
   - `kangaboo.app`: registry 404, no nameservers.
   - Every canonical tag, sitemap and structured-data entry we have points at a domain we don't own.
   - **This is the cheapest risk to remove, and only you can do it.**
2. **The vaccine schedule shown as "the standard Indian infant schedule" is clinically incomplete (VERIFIED, `public/app.js:2452`).**
   - **Missing doses:** DTP/DTwP/DTaP at 6, 10 and 14 weeks, its boosters, and Tdap.
   - **Due dates run late:** they're computed in fractional months, so the 6, 10 and 14-week doses land about 3–8 days late (`:2626`).
   - **The live app has this too.** It needs your decision and a clinical reviewer (D-013).
3. **Two caregivers could record the same medicine dose twice (VERIFIED). The first branch fix has a partial-failure risk; replaced by an atomic server operation (revision 2).**
   - The dose is now claimed atomically before it's logged (commit `b0cf4d7`), with a regression test.
   - **The live app still has it.** A hotfix to production needs your approval (D-014).
4. **What parents see is a different build from the one we're improving (VERIFIED).**
   - `baby-companion.pages.dev` serves the old "Baby Companion" build (`main`).
   - Everything since the redesign started is unreleased: 25 commits on `kangaboo-redesign`.
   - Several audit recommendations already exist on the branch (§3).
5. **Multi-child does not need a schema rewrite (VERIFIED).**
   - `babies.family_id` isn't unique, every child-data table carries `baby_id`, and the reminder engine already works per baby.
   - The work is in the app: one global `baby`, timers that don't check which baby, push messages without the baby's name, and per-phone caches.
   - Plus one integrity migration, so a row's baby must belong to its family.

---

## 1. My independent assessment of Kangaboo today

### Strengths (VERIFIED)
- **Unusually broad, working care core:**
  - feeds with last side, diapers, sleep and timers, medicines with courses, vaccines with a review step, illnesses and visits;
  - WHO percentiles, which are implemented correctly;
  - first foods with reactions, words, potty, memories and albums, milestones, play ideas by age;
  - a doctor report, voice logging in en-IN and hi-IN, two-caregiver sync with per-parent notifications, and an export and deletion path.
- **Reliability engineering above typical for an early product:**
  - an offline outbox with client IDs (resends never duplicate);
  - timers that survive restarts;
  - a time-zone-safe reminder engine;
  - 536 automated browser checks, 0 accessibility violations on audited screens, and a motion check for the mascot.
- **A distinctive emotional identity:** Boo, Dreamland and the pouch. None of the Indian competitors I looked at has a comparable craft level.
- **Medical-document safety:** the private storage bucket uses family-folder rules and short-lived signed links, and the prescription reader produces a draft the parent must check before saving.

### Critical gaps (VERIFIED unless marked)
| Area | Gap | Evidence |
|---|---|---|
| Clinical | Vaccine schedule missing DTP family; late week-based doses | `app.js:2452`, `:2626` |
| Clinical | No corrected age (gestation is stored but never used) | `medical_profiles.gestation_weeks` |
| Clinical | Fever ignores how temperature was taken; no low-temperature warning; 3–6 month threshold 39.0 in the app but 38.9 in the guide | `app.js:315`, `guide.js:38` |
| Care honesty | "Overdue" when a feed simply wasn't logged | `app.js:1157` |
| Safety | Double-dose race (fixed on branch, live in production) | `app.js:2387` |
| Multi-child | One global `baby`; no add/switch; timers and Boo not per child; push without the baby's name | discovery §2 |
| Privacy | AI consent checked only in the app, not the server; full medical profile and 3 days of logs sent to AI; AI chats kept indefinitely and not exported | discovery §6 |
| Permissions | No owner role: any member can remove any member; old invite codes never expire | migrations `…200000:221` |
| Concurrency | Two phones can start duplicate timers; caregiver edits are last-write-wins | discovery §3 |
| Measurement | No product analytics: the audit's North Star cannot be measured | no analytics code |
| Access | English-only interface (voice already accepts Hindi) | no translation layer |
| Presence | Domains unregistered; marketing site not deployed; app indexable; no CSP or HSTS; no Privacy Policy or Terms page; empty privacy contact | website audit |

---

## 2. Independent market research: what changes in the audit's picture
(Full matrix: 18 products, all sourced, in `research/market.md`.)

- **Audit claims verified:**
  - Huckleberry: sleep prediction and AI logging (paid); multi-child free.
  - Nara: caregivers, twins, postpartum log.
  - Kinedu: age-based activities.
  - Solid Starts: first foods with a named clinical team.
  - Pathways.org: medical review panel.
  - Baby Connect: family plan up to 5 children, plus web.
- **Corrected:**
  - Nara is **no longer free**: India ₹699–999/month, ₹2,999–9,900 lifetime. It's now owned by an infant-formula company.
  - Nara's "copy an entry to multiple children" could not be verified.
  - BabyChakra appears non-operational.
- **Missing from the audit:**
  - Baby Tracker by Nighp: about 230K ratings, on-device AI.
  - The free **CDC Milestone Tracker** and the government's **U-WIN** immunisation registry.
  - Indian apps that are content, community and commerce businesses (FirstCry, Mylo, Healofy). Mylo and Healofy declare tracking data on their store privacy labels.
- **The uncomfortable fact:**
  - Most of what we'd call differentiators are common: AI and voice logging, two-caregiver sync, WHO percentiles, memories, multiple children, lullabies.
  - Milestone guidance is **free** from CDC and Pathways.
  - **"All-in-one" is not a moat, and neither is "age-adaptive content" by itself.**
- **Regulation (VERIFIED, with dates to confirm with counsel):**
  - **DPDP Rules 2025 make verifiable parental consent mandatory for children's data.**
  - **They also ban tracking, behavioural profiling and targeted ads for children.**
  - **Penalties go up to ₹200 crore. The children's provisions apply from about 13 May 2027.**
  - An earlier date was consulted on but not confirmed.

### Where real white space may exist (HYPOTHESIS, with confidence)
| # | Opportunity | Confidence |
|---|---|---|
| W1 | **India vaccine layer done right:** NIS and IAP schedules side by side, versioned and labelled; government vs private doses; prompts to check U-WIN. No Indian app I found labels its schedule version clearly. | Medium |
| W2 | **Privacy-first, ad-free, no commerce, built for DPDP:** the Indian incumbents are commerce and community funnels. | Medium (regulation), low (willingness to pay) |
| W3 | **Joint-family caregiving:** per-person invites with simple roles for grandparents and nannies, Hindi voice and UI, Android-first and lightweight. | Low–medium |
| W4 | **Your own records connected to stage guidance:** not generic content, but "here is what changes for *your* baby", using the logs already kept. | Low–medium |

---

## 3. Where I agree, and where I disagree, with the audit

### Agree
- **The growing journey should shape the architecture,** not be a feature. *But it should start small (see below).*
- **Multi-child is foundational.** Retrofitting later is costlier. The schema is already ready, which makes now the cheapest time.
- **Tracking must reduce anxiety.**
  - No guilt language: missing a log is not missing care.
  - No completion scores: the task progress ring should be reconsidered.
- **AI is a scoped language layer** over deterministic care data and reviewed rules. It never decides doses, thresholds or diagnoses.
- **Boo is identity, not a launch blocker.** I've kept the mascot as a separate workstream since the D-011 decision.
- **The doctor summary, the Health Passport direction, privacy as trust, real-parent validation and the North Star idea.**

### Disagree or refine
1. **"LifeStage Engine with 9 chapters" is premature as a P2 build.**
   - Most parents arrive at birth. The first real retention test is weeks 6–16, then 6 months.
   - **Proposal:** a small, versioned stage config, generalising today's `kindForAge`, `ageGroup` and play-idea age groups.
   - Then one fully built transition, **"Approaching 6 months → first foods"**, reviewed and measured, before any other chapter.
   - Prenatal and preschool should stay out of scope until newborn retention is proven.
2. **"Twins mode" is not all P0.**
   - **P0 is correctness:** per-child timers, reminders, push wording, Boo state, isolation, add/switch.
   - **P1 is the twins *workflow*:** side-by-side status, "log for both" for routine events only, never for medicine or vaccines.
   - Building the workflow before the correctness would be building on sand.
3. **Positioning:** "age-adaptive parenting companion" alone is crowded (BabyCenter, Kinedu, Pathways and CDC do age content). Three directions are in §5; I recommend a variation of the audit's line.
4. **Monetization:** the ₹199–299/month hypothesis has no willingness-to-pay data, and Indian parents have free content apps.
   - **Recommendation:** no paywall at launch; measure value first.
   - When we do charge, use a **yearly family plan.** The share of buyers who'd pay monthly is likely small (HYPOTHESIS).
   - Never paywall safety, export, or a second child.
5. **Website:** the audit's information architecture is good, but **foundations come before content.**
   - Register the domains, deploy, publish Privacy and Terms, `noindex` the app, add security headers.
   - Remove the claims we can't support today: "Clinically reviewed guidance", and "Each threshold lists its source in the app".
   - Then **~10 pages**, not 30, with a real reviewer named before any health page goes live.
6. **The audit's Today critique is partly done already.** On the branch:
   - "Since you last checked" handover, and one Right-now card with the three readings;
   - Night care from 9 PM to 6 AM, and "As usual" feeds;
   - Boo synced to the baby's sleep.
   - **Still true and still needed:** missing-vs-missed language, card count, and recorded-vs-unknown status.
7. **Native app:** I agree with evaluating it later. India is about 93% Android, where PWA push and install work well.
   - **Cheaper first step:** a TWA wrapper for the Play Store (installability, store presence, ASO) before any native rewrite. iOS widgets and Live Activities follow only if iOS demand is shown.

### What the audit overlooked
- The **clinical defect in the vaccine schedule**, and the **double-dose race**.
- The **release gap:** the redesign isn't live, so parents experience none of it.
- **No owner role**, and **AI data minimisation and retention**.
- **No analytics**, so the North Star can't be measured. A privacy-preserving event layer must come before any growth work.
- **No support or incident process:** who answers a parent at 3 AM when sync fails? There's also no backup-restore drill. Backups exist in CI; restore isn't rehearsed.
- **Low-literacy and low-tech caregivers** (grandparents, nannies): an icon-first "helper mode" with Hindi labels may matter more than any AI feature.

---

## 4. Proposed product architecture

| Layer | What it owns | Status |
|---|---|---|
| **Care Data Engine** | Records, timers, outbox, reminders, calculations (WHO, `ruleMinutes`, summaries) | Exists; needs per-child correctness and integrity constraints |
| **Family & Child layer** | Family → children → caregivers, with roles (owner, parent, caregiver, viewer) and per-child access | Schema partly there (`viewer` role unused); needs an owner role and app support |
| **Clinical Rules (versioned)** | Vaccine schedules (NIS, IAP: version, source, reviewer, date), fever bands by age and method, growth references, corrected age | **New:** rules move out of code into reviewed, versioned data |
| **LifeStage config (versioned)** | Which features are prominent, introduced, optional or de-emphasised by stage; transition cards; "prepare before" items | **New**, small; generalises current age helpers |
| **AI Language Layer** | Explains, summarises and drafts (voice, prescriptions); never decides; parent confirms drafts | Exists; needs server-side consent, minimised payload, retention limit |
| **Experience layer** | Today briefing, Night care, handover, doctor summary, Boo | Exists on branch; release pending |
| **Trust layer** | Consent, export, deletion, audit trail of who changed what, Trust Centre | Partly exists; needs edit history and the public Trust Centre |

**Architectural dependencies:**
- Per-child correctness → twins workflow → family dashboard.
- Clinical Rules → LifeStage transitions, which cite rules and must not duplicate them.
- Analytics → any North Star or monetization decision.
- Domain + legal pages → website, SEO and Play Store listing.
- Clinical reviewer → any health page or chapter content.

---

## 5. Positioning: three directions

| | A · "Growing up, together" (audit) | B · "Every little thing. Together." family-care-first | C · "The calm, private baby app for Indian families" |
|---|---|---|---|
| Promise | Grows with your child | Both parents and grandparents stay in sync, effortlessly | Ad-free, no selling, your family's data stays yours; Hindi and Indian schedules |
| Proof today | Weak (stage features not built) | Strong (handover, per-parent sync, roles coming) | Medium (no ads or commerce today; DPDP work needed) |
| Crowding | High (BabyCenter, Kinedu, CDC) | Medium (Nara, Baby Connect) | Low among Indian apps (they're commerce and content) |

**Recommendation: lead with B, prove with C, grow into A.**
- **Launch line:** "Every little thing. Together." (already the homepage hero).
- **Trust pillar:** privacy-first and India-made.
- **Growing journey:** the story we unlock once the 6-month chapter is real.

---

## 6. Prioritised roadmap

| Priority | Scope | Exit criteria |
|---|---|---|
| **P0 · Safety & foundations** | Vaccine schedule correction and versioned sources (with reviewer); production hotfix for dose race; domain; owner role; family/baby integrity migration; server-side AI consent; AI payload minimisation and retention; per-child correctness (timers, reminders, push wording, Boo, caches); duplicate-timer guard; missing-vs-missed language; low-temperature and measurement-method fever handling; app `noindex` and security headers; Privacy Policy, Terms, privacy contact; privacy-preserving analytics | All green on the launch checklist (§9); clinical sign-off recorded |
| **P1 · Exceptional newborn & family** | Release the redesign (staged); add/switch child; twins side-by-side and "log for both" (routine only); handover v2; Doctor summary v2 (data coverage, questions); Health Passport view (from existing records); helper mode (Hindi labels); Play Store TWA | 20–30 family private beta passes the audit's 9 validation scenarios |
| **P2 · Growing journey (narrow)** | Versioned stage config; corrected age everywhere; one reviewed transition (≈5–6 months → first foods); India vaccine layer (W1) | Measured stage-to-stage retention vs. control |
| **P3 · Website & authority** (in parallel from P0) | Deploy static site; Trust Centre (privacy, security, AI, editorial and medical review); 2 free tools (age and corrected-age calculators); ~10 reviewed pages; Search Console; AI-visibility benchmark | Pages indexed; benchmark baseline recorded |
| **P4 · Expansion** | Ask Boo over records; further chapters; native widgets if iOS demand; Parent Care; premium | Only after P1–P2 retention evidence |

**Boo:** separate track. Remaining open items are D-006, D-007, tilt, and the welcome video ending. These never block P0 or P1.

---

## 7. Clinical and privacy risks (top 10)
| # | Risk | Severity | Mitigation |
|---|---|---|---|
| 1 | Incomplete vaccine schedule shown as standard | **High** | D-013: versioned NIS + IAP sources, reviewer sign-off, hotfix wording now |
| 2 | Double dose between caregivers (production) | **High** | Fixed on branch; D-014 hotfix |
| 3 | Wrong child dosed once multi-child exists (push without the baby's name) | High (future) | Baby name and id in every reminder and push before add-child ships |
| 4 | Fever advice independent of measurement method and corrected age | Medium | Method field, reviewed bands, corrected age |
| 5 | "Overdue" implies missed care | Medium | Missing-vs-missed language (reviewed copy) |
| 6 | AI receives full medical profile; chats kept forever; consent client-only | Medium | Server consent, minimisation, retention window, include in export |
| 7 | No owner role: a member can remove the parent | Medium | Owner role + transfer |
| 8 | DPDP verifiable parental consent for children's data (by ~May 2027) | Medium (dated) | Counsel review; consent and age flow; no ads or profiling, which we already avoid |
| 9 | Unsupportable public claims on the website | Medium | Remove until true |
| 10 | No restore drill, no incident or support path | Medium | Quarterly restore test; support SLA; status page |

---

## 8. Decisions that need you (each with options in the Command Centre)
| ID | Decision | My recommendation |
|---|---|---|
| **D-012** | Register `kangaboo.app` (+ `kangaboo.in`) | **Register both today** (only you can purchase) |
| **D-013** | Vaccine schedule correction: source (NIS / IAP / both, versioned), clinical reviewer, wording in production now | Both schedules, labelled and versioned; reviewer before release; interim "check with your paediatrician" label in production |
| **D-014** | Production hotfixes now (dose race, schedule label) vs wait for the redesign release | **Hotfix now** via the normal release flow |
| **D-015** | Release strategy for the redesign | Staged: P0 fixes → redesign behind a family-level switch → everyone |
| **D-016** | Positioning | B + C, grow into A |
| **D-017** | Monetization at launch | No paywall; yearly family plan later; never paywall safety, export or extra children |
| **D-018** | AI data policy | Minimise payload (age not DOB; allergies only when relevant); 90-day chat retention; include in export |
| **D-019** | Roles and permissions | Owner, Parent, Caregiver, Viewer; per-child access later |
| **D-020** | Clinical and editorial reviewer(s) | Engage one paediatrician (paid, named) before any health content or schedule ships |
| **D-021** | Analytics | Privacy-preserving, first-party, no child identifiers (event counts only) |
| Open | D-006, D-007, D-008, D-011, Boo tilt | Unchanged (Boo track) |

---

## 9. Launch-readiness criteria (measurable)
- **Clinical:**
  - vaccine schedule reviewed and signed (name, date, source version);
  - fever, growth and corrected-age rules covered by tests;
  - 0 open high-severity clinical findings.
- **Reliability:**
  - 0 data-loss defects in a 7-day dogfood with 2 caregivers and offline periods;
  - duplicate-record rate under 0.5% of logs (measured);
  - restore from backup rehearsed in under 30 minutes.
- **Multi-child:**
  - two-child test family: 0 cross-child leaks across timers, reminders, push, export and Boo (automated and manual).
- **Privacy:**
  - Privacy Policy, Terms and a privacy contact published;
  - server-side AI consent; AI retention live;
  - export includes all personal data;
  - counsel review of DPDP obligations recorded.
- **Experience:**
  - 20–30 beta families;
  - the audit's 9 validation scenarios pass for at least 80% of families;
  - median repeat log under 3 seconds;
  - no guilt language in a copy audit.
- **Presence:**
  - domain live, app `noindex`, security headers A-grade, Play Store listing via TWA.
- **Quality:**
  - `tests/check.sh` green, axe 0, motion check green, and a real-device pass on low-end Android and iPhone.

## 10. What I can do independently (low-risk, no decision needed)
- ✅ **Done:** dose race fixed with a test (branch).
- **Next, with tests:**
  - per-child guards (timers, Boo, caches keyed by baby), as no-ops while there's one child;
  - ~~outbox cleared on logout~~ (withdrawn: unsynced care must never be discarded; see execution board P0-11);
  - `noindex` + robots + security headers for the app (`public/_headers`);
  - remove unsupported website claims;
  - refresh stale line references in `feature-inventory.md`;
  - one doc of the single-child register with owners.
- **Prototypes for your decisions:**
  - Today with missing-vs-missed language;
  - add/switch child and twins side by side;
  - the 6-month transition card;
  - all on the branch, synthetic data only.

**Not without you:** clinical content, schema migrations against production, roles and permissions changes, positioning and pricing, anything on `main`.

*Verified findings are labelled; market numbers are from official listings as self-reported by developers; the DPDP dates and health-exemption questions need legal advice; nothing here is user research.*
