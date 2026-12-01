# ECG Study Tool — project handoff

## Review-fix round (2026-11-30, ~20:20) — LIVE as version 17 (build 556e20a)
Full code review + 4 lecture-notes checkers → review/findings-2026-11-30.md (C1–C22, B1–B13, T1–T21, I1–I13, G1–G17). All fixed on fix/f1–f4, merged; CI green on Linux (Chromium, WebKit, Firefox, 200-seed presets).
- Code: Safari offline file starts (charset); undo removes only its own entry; two tabs can't overwrite each other; cards come back before the exam (cap on the eve); progress code ECG2 (compressed, ~10× shorter) + Save as file; exam-sim score over all items; XSS in mock history; pericarditis QTc normal (TP baseline; median 518 → 403); bifasc/trifasc axis −77…−54; antlat V2–V6; VF shows —; flutter 4:1 in the link; smoke-live inconclusive on tool failure.
- Content: 7 wrong facts fixed (sinus-brady boxes, TdP 460, WPW pathway, antlat V2–V6, hyperacute T, STD 0.5 mm bubble, LAE > 120), Hebrew 'חוץ-רחמי' → אקטופי, 'גל סינוס' → גל סינוסואידלי, exam tab he = en for all 54, all thresholds in Hebrew (data/src/thresholds-he.js), ~50 citation / [external] tags. Lint now blocks those wordings and ≥ vs > drift.
- Human: medical read of the changed Hebrew lines — see git diff 9e4916c..556e20a -- data/src (and data/src/thresholds-he.js). Follow-up (1 Dec, live v18): QRS onset refined past the P end (LAE worst 29.5 → 15.5 ms), iframe test waits 30 s, Hebrew stray-English scan is a real gate (flashcards translated). CI green on 3 engines.

## Fix round (2026-11-30, ~11:00) — LIVE as version 14 (build 1b9035e)
- Fair answer options: correct = strictly longest in ~20% of steps (was 94%); a lint + test gate keeps it ≤35%. T2-BRADY-21 had two correct options; fixed (HS p.78–80).
- Day counter: calendar days (changes at midnight), one Hebrew wording on every screen (עוד X ימים למבחן / המבחן מחר / המבחן היום), one exam-date source; a hand-set date is never overwritten by an old code.
- Progress code: review cards, logs, notes and flags from both devices are merged (newer review per card wins).
- Atlas: explanation panel (30 sec / exam answer / deep dive + analogy + common trap), text-first page switch, a11y, 44 px touch targets, no sideways scroll at 390 px; flashcards in Hebrew; 83 explanation cloze cards in the decks.
- Tour v2 (9 steps) + a small "what's new" banner for returning users. Hebrew guide updated.
- Engine: 14 preset × seed failures at realism 0 fixed (now real gates). smoke-live exits 2 (inconclusive) on the host bot check; WebKit iPhone passed on the live link.
- Tests: full suite green on Windows (Chromium + WebKit). NOT done: Firefox (install blocked by a Playwright lock), CI on Linux not yet confirmed green, r0.5/r1 noise-level preset gaps still marked known.
- Human: medical glance at T3-ISCH-POSTERIOR step 4 and the new distractors in T1-ISCH-EXTANT, T1-CHAMB-CORNELL, T2-ISCH-WELLENS; plus the earlier tick sheet, Anki import and pilot.

## Morning summary (release run, 2026-11-30 ~07:30)
**The new build is ready and tested, but it is NOT live: the shared link still serves the 29 Nov version.** It was published (version 12), failed the live check, and was rolled back (version 13).
- Live check this time: **WebKit iPhone passed** (the app loaded, a quiz question opened, version tag `2026-11-30-1586550` matched, no page errors). **Desktop Chromium failed** only on the host's "Just a moment..." bot check, so it never reached the app.
- **To release (your call):** in the page's version history restore **version 12** (https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr), then open it on the laptop. Until `tools/smoke-live.js` stops treating the bot check as a failure, every automated release will roll back.

**What the new build adds**
- Spaced-repetition review (Anki-style Again / Hard / Good / Easy), decks, "Today's study", stats and card browser, leech drills.
- "Watch it happen" step-by-step stories, tap a wave to have it explained, and "Why not?" replay after a wrong quiz answer.
- Hebrew for the quiz, a mock exam and exam-eve mode, export to Anki (text, and .apkg from the offline file).
- A report button, a security fix (a crafted progress code could run script), and a Hebrew guide section on Anki.

**Test gates (this laptop)**
- Full suite (`FULL=1 MATRIX=1`): 1471 tests, 1080 pass, 0 fail, 103 known gaps (todo), 288 skipped (all Firefox: not installed). Chromium and WebKit both ran.
- Visual baselines: created (75 screens, `test/helpers/baselines/`), and they passed on a second run.
- Coverage: 96.5% overall, core files 100%: pass.
- **GitHub CI is red** (last run on main, 46333999987): the noisy-tracing preset files `e2-presets-r05` and `r1` fail on Linux although they pass here. Not fixed.

**Blocked / cut**
- Explanation text (analogy, 30-second, exam, deep, trap, cloze) is bundled but no screen shows it.
- Touch targets under 44 px, sideways scroll on the phone Lab and on the Atlas at 150% text, Atlas accessibility issues, slow Atlas page switch (~0.6 s at 4× throttle), untranslated flashcard screen, some preset values off on a few seeds.
- **Moving progress between two devices is incomplete:** the progress code carries review cards, but if the receiving device already has its own, it keeps those and drops the incoming ones (`mergeExtra` in `src/ui/home.js` merges one level only). Safe only onto a device with no review history.

**For a human**
- Medical check: `review/high-yield-check.html`, the new explanations, and the Hebrew quiz text.
- Import the .apkg into real Anki (desktop + AnkiMobile) once.
- Pilot with her.

## Night status (integrator, 2026-11-30 ~03:35)
**main is merged, green and pushed. The live link is still the 29 Nov version:** the new build was published (version 10), then rolled back (version 11) because `node tools/smoke-live.js` failed.
- Why it failed: neither run reached the app. Chromium got the host's "Just a moment..." bot check and WebKit did not start, so the new build was NOT tested live, and nothing shows it is broken. The script cannot pass against this link as written, so every night will roll back until that rule changes.
- To release: publish `dist/ecg-study.html` to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr, open it by hand on the phone and laptop (or restore version 10 in the page's version history).
- **L1 study engine:** done and wired (review, decks, stats, story, tap-to-explain, "Why not?"). Left: progress code / two-device sync was not extended to the new `srs` store (check); story frames show no wave marks (L2 data has none); tried only headless.
- **L2 explanations:** 54/54 files; the story view uses captions and predict. Left: analogy / 30-second / exam / deep / trap / cloze have no screen yet; medical wording not human-reviewed.
- **L3 tests:** merged; XSS fixed, version tag added, the 5 skipped journey tests written. Left: touch targets, phone Lab scroll, atlas a11y, page-switch speed, preset seed failures, flashcard Hebrew, visual baselines, WebKit/Firefox, first CI run.
- **L4 quiz/export:** Hebrew quiz, mock exam, Anki text + .apkg wired. Left: real Anki import check; medical sign-off of the Hebrew.

## State at hand-off (2026-11-29, 19:00)
- FIX_BRIEF groups A, B and C are ALL done, pushed to main, and live at https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr (capability downloads). `node --test test/` is fully green.
- A: Hebrew UI (i18n.js + i18n-he.js), Start-here home + Today's session, tour + help, Advanced toggle, touch/phone layout + bottom nav, Aa text size, copy/paste progress code, in-page notices.
- B: 62 hand-written Tier-1 questions wired in (100 total, lint has no warnings), structured reading scoring, Sprint/Flash confidence, Hebrew causal chain + Do/Never-do in feedback.
- C: parameter morph, AV-node model, continuous MI axis + aneurysm, drifting f waves + graded Ashman, Lab (all reversals/misplacement/speed/gain, Draw-it amplitude + timing, K⁺/ischaemia AP, activation front), readiness = retrievability × accuracy × calibration, real QRS detector.
- Exam date: 13 Dec 2026 (default; old 12 Dec defaults are migrated). SR gives every High-yield item ≥ 3 reviews before it; in the last 2 days Today's session is review only.
- Extension points (Step 0): build.js also loads `src/ui/i18n/*.js`, any other `src/ui/*.js` (sorted) and `src/ui/css/*.css`; `ECGUI.registerRoute(name, render, {label, advanced})`, `ECGUI.registerHomeCard(id, render, order)`, `ECGUI.registerI18n('he', table)`.
- Left: quiz option explanations + hints in Hebrew (~400 strings); Atlas teaching text is English with its Hebrew fields; heart animation lights whole chambers; AP is parametric, not ionic.
- Watch out: Windows python/heredocs mangle `$&` and CRLF; edit with node scripts written via the Write tool.


Read this first in every new session. Then read only the files the current phase needs. Never re-open the PDFs: `extracted/` holds everything that was in them.

## Status
- Phase 0 (extraction): DONE 2026-11-28. Conflicts resolved; phase order confirmed.
- Phase 1: DONE 2026-11-28 incl. the fix pass (artifact v2). Artifact: https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr (republish `dist/ecg-study.html` to keep the URL). `node --test test/` → 24/24 pass: 5 presets × 50 seeds, normal (QRS ±10, PR ±10, QTc ±15 ms), LBBB QRS ±10 ms, Sgarbossa variant, STEMI evolution stages, morph-slider rhythm progression, 3D chest leads + flashcards, calibration, calipers.
- Phase 2: DONE 2026-11-29 (cloud session). All 54 conditions at gold depth (`data/src/text-*.js` → `node tools/gen-conditions.js`, lint ok), presets + acceptance × 50 seeds, Atlas P1/P2 features. `node --test` → 92/92.
- Phase 3: DONE 2026-11-29 (cloud session). Quiz at `#quiz`: 91 questions (38 hand-written incl. all lecture vignettes + 53 auto Tier-1), 5 modes, feedback, tracker, SR drill, export/import. `node --test` → 99/99.
- Phase 4: DONE 2026-11-29 (cloud session). Atlas P3 tools under `#lab-*`; nothing from the P3 list was cut (see "Phase 4 simplifications" for what is simplified). `node --test` → 99/99.

## Phase 1 code map
- `src/engine.js` — dipole projection (x left, y inferior, z anterior; limb leads Einthoven/Goldberger; chest + V4R/V7–V9 in 3D with azimuth + elevation), Gaussian P/QRS(3)/T(asymmetric, width scales with √RR), delta/U/coved, ST offsets (`st` vectors, `limbOnly`, `stLead`, `stDisc` discordant, `convex` tombstone dome), necrosis (`necrosis` {dir,q,rLoss}: pathologic Q + R loss), rhythm scheduler (sinus, wenckebach, mobitz2, dissociation; AF = chaotic atrial impulses into an AV node with concealed conduction, calibrated to the preset rate, Ashman beats) → beats + ladder segs. Rhythm presets progress with the morph slider (Wenckebach from 0.15 with increments × t; AF: P fades, f waves and R–R irregularity grow, AF from 0.3). Presets come from each condition's JSON `preset` (`rhythm`, `morph`, `stages` + `stageOrder`/`stageLabel`/`stageTimes`, `variants`).
- `src/measure.js` — beat marks anchor the window; QRS on/off from 12-lead spatial slope; P waves: (1) isolated P after the previous T, (2) buried P: 12-lead P template + P–P cadence → predicted positions → P-free QRST template subtracted → multi-lead cross-correlation; T end (5% / trough), ST at J+20 ms vs PR-segment baseline, Q depth + duration (QS aware), axis from net area I/aVF, Sokolow (>35), Cornell (>24 M / >20 F), STE contiguity (Cabrera order).
- `src/paper.js` — geometry (25 mm/s, 10 mm/mV), caliper math, layout 3×4 + rhythm + ladder, canvas draw fns (pure, testable with a fake ctx).
- `src/ui/app.js`, `src/ui/views.js`, `src/ui/quiz.js`, `src/ui/lab.js`, `src/ui/style.css`, `tools/template.html` → `node tools/build.js` → `dist/ecg-study.html` (data + questions inlined). Hash routes: `#atlas-<id>[-<stage|variant>]`, `#traps`, `#trees-*`, `#sandbox`, `#ref`, `#terms`, `#quiz…`. Local preview: `node tools/serve.js` (port 8765).
- Each condition JSON adds `risk` {level safe|urgent|lethal} (Safe/Lethal banner) and `flashcards` [{he, en, src}] (Hebrew lecture-term cards in the panel); both also added to the mobitz1 copy. stemi_inf_rv adds `evolutionNote`.

## Phase 2 map (added 2026-11-29)
- Teaching text: `data/src/text-brady.js`, `text-tachy1.js`, `text-tachy2.js`, `text-isch.js` (13 ischaemia/mimic pages), `text-chamb.js` (hypoK + 6 chamber pages). Compact form → `tools/gen-conditions.js` writes `data/conditions/<id>.json` (gold schema) and lints sources (page must exist in `extracted/`), ids, ≥5 Hebrew flashcards. Phase-1 JSONs normalised (category names, alias ids).
- Presets + acceptance text: `data/src/presets.js`; executable criteria: `test/checks.js`; runner: `test/phase2.test.js` (54 conditions present, lint, every criterion × 50 seeds, interventions). `node tools/tune.js <id> --seeds N` for dev.
- Combined presets: `include` at preset/stage/variant level (AF+LBBB/RBBB = `af_bbb`, inferior+posterior = `stemi_post` variant, RBBB+LAHB+1st AVB = `trifasc`, RBBB+LAHB = `bifasc`, LMCA + new RBBB/LAHB variant).
- 2:1 buried-P: whole-record P scan (sub-cadence PP/2, PP/3 template fit) in `measure.js`; V4R/V7–V9 panel (clickable, zoomable); JT / JTc / modified QTc shown for QRS ≥ 120 [external].
- Engine `autonomic: 'exercise'|'atropine'|'vagal'` (AV-node block improves with exercise/atropine, infra-nodal worsens; vagal opposite), `adenosine: [t0,t1]` AV-node block window.
- UI (`src/ui/app.js`): category chips + bilingual search (English/Hebrew/aliases/flashcard terms, niqqud-insensitive), pretest (3 retrieval questions) the first time a category is opened, Lead Zoom Inspector (click any lead; fiducials P/Q/J/J+20/Tend + values vs normal), Opposite-Camera Comparator (flipped opposite lead overlaid), Lead-by-Lead Diff table (vs the same synthetic patient without the pathology), 2.5 s column highlighter, Interventions (exercise / atropine / vagal; adenosine; MI time slider; K⁺ slider 1.5→10 switching hypoK/normal/hyperK stages), clickable territory heart (ischaemia pages + Reference).
- Pages (`src/ui/views.js`, hash routes): `#traps` Look-alike traps (109 pairs from the look-alike links, A/B side by side, look-alike morph slider that blends A→B sample by sample, "Spot the trap" test), `#trees-<brady|narrow|wide|ste|wideqrs|axis>` decision trees (leaves open the Atlas page), `#sandbox` Break the Heart (8 knobs → stacked presets + machine reading), `#ref` Reference + printable cheat sheet (print CSS), `#terms` Hebrew term deck (all ~320 flashcards, Leitner boxes, he→en / en→he).
- `test/dist.test.js`: builds dist, checks it is self-contained, opens every route + every Atlas page in headless Chromium and fails on any console error.

## Phase 1 simplifications that remain
- QRS detection: `M.detectQRS` is a real detector (group C); `measure()` still anchors its fiducial search on the beat marks (the detector agrees within ±20 ms on the tested presets).
- Buried-P search learns its template from isolated P waves; 2:1 / AV dissociation now use a whole-record scan (fixed in Phase 2).
- LBBB QTc reads long by Bazett; JT/JTc/modified QTc are now shown for wide QRS (Phase 2).
- (fixed in group C) f waves = 4 drifting 3-D wavelets with wandering frequency (`E.fWaves`), coarsest in V1, lead-dependent; Ashman beats are graded (incomplete → complete) and mostly RBBB-type, 15% LBBB-type.
- (fixed in group C) MI evolution has a continuous time axis (`E.generateMI`, Atlas slider "Continuous time"), still built from the staged presets.
- Fonts are system stacks (offline).

## File map
- `extracted/brady.md` (BR), `tachy.md` (TA), `abnormal.md` + `abnormal_b.md` (AB), `heart.md` (HS) — lecture notes by PDF page. These are the source of truth.
- `extracted/coverage.md` — condition × PDF/page table, generated by `node tools/coverage.js`.
- `data/conditions.index.json` — 54 conditions: id, names, yield, sources, key thresholds, gaps.
- `data/gold/mobitz1.json` — gold-standard Atlas entry (schema + depth for every condition).
- `data/gold/q_t3_sgarbossa.json` — gold-standard Tier-3 multi-step question (schema + depth for every question).

## Decisions (approved plan)
- One artifact with two modes (Atlas | Quiz) plus a hash router, not two artifacts (artifacts don't share localStorage).
- Engine: per-lead Gaussian beat templates; amplitudes come from projecting a few dipole vectors onto the lead axes, plus per-lead ST/T offsets.
- Build: src/*.js + data/*.json → a Node bundler inlines everything into one HTML file. Tests run with `node --test`.
- The learning improvements (#1–23) are listed in the plan. The ★ items fold into P1/P2.
- Source tags: BR/TA/AB/HS + PDF page index. Anything not in the lectures is tagged [external].

## Lecture conflicts — RESOLVED by the user (2026-11-28)
1. QTc upper limit = **440 ms men / 460 ms women** (HS p.37, p.43, Dr Katz). Explanations mention that BR p.2 and HS p.51 use 450 for men.
2. STE threshold = **≥1 mm at the J point in ≥2 contiguous leads; in V2–V3 ≥2 mm** (AB p.11; matches the 4th Universal Definition of MI). [external] nuance from the 4th UDMI, shown in explanations: V2–V3 ≥2 mm for men ≥40, ≥2.5 mm for men <40, ≥1.5 mm for women. HS p.44 (">2 mm in every chest lead") is shown as the older rule.
3. Where the lecture and the literature differ, **the lecture value is correct** in the quiz, and the standard value is shown as an [external] note. Cornell for men >24 mm (literature >28). Sgarbossa C uses ≥25% of the S depth (original ≥5 mm).
4. **Exam is within 2 weeks** → short SR intervals, a bigger daily queue, High-yield first. The user chose to **keep the original phase order** (1 engine + 5 conditions → 2 Atlas → 3 Quiz → 4 P3).

## Exam intel (HS p.213)
About 30 cardiology questions; about 10 of the questions overall are ECG tracings, some with a vignette and some plain "what's on the ECG?".

## Phase 3 map (added 2026-11-29)
- Questions: `data/src/questions.js` (hand-written, compact: Tier 3 multi-step cases + Tier 2 vignettes) → `node tools/gen-questions.js` → `data/questions.json` (also builds one Tier-1 "what's on this ECG?" item per Atlas condition except normal, distractors = the condition's Atlas look-alikes, "why" = the look-alike tell). Lint: 4 options, exactly one correct per step, sources exist in `extracted/`, ECGs generate, ≥7/category, ≥12/tier, ≥45 total, High-yield coverage, required lecture vignettes. Counts: tiers 53/23/15; brady 12, tachy 25, conduction 12, ischaemia 24, electrolytes 9, chambers 9.
- Lecture vignettes: runner Mobitz I (T2-BRADY-RUNNER), 78-y CAVB (T3-BRADY-CAVB78), dialysis hyperK (T3-LYTES-DIALYSIS), V4R (T3-ISCH-V4R), adenosine (T3-TACHY-ADENOSINE-FLUTTER, T2-TACHY-AVNRT-ADENOSINE), atropine in infra-nodal block (T3-BRADY-ATROPINE-INFRANODAL), AV-nodal blockers in WPW+AF (T3-TACHY-WPW-AF), CBL cases HS p.208–212 (T3-ISCH-CBL1, T3-ISCH-CBL2), gold Sgarbossa (T3-ISCH-007).
- Steps may carry their own ECG (`ecg` per step: adenosine strip, atropine strip, the second CBL-2 ECG). Rhythm-setting condition goes LAST in `ecg.c` (later presets override the rhythm).
- Logic: `src/quizcore.js` (UMD, tested): seeded option shuffle, `{QRS}`/`{ST.V5}`… proof templating from measure.js, per-step scoring, Leitner SR (10 min → 1 h → 6 h → 1 d → 3 d, capped at ⅓ of the days left), weakest-first queue (accuracy × yield weight × overdue), stats (heatmap, hinted vs unaided, calibration, confusion, error tags, step kinds), import merge.
- UI: `src/ui/quiz.js`. Modes: Practice (filters, hints with lead spotlight), Drill my weakest, Exam simulation (12 q: 5 T1 + 4 T2 + 3 T3, 18 min, no hints, feedback at the end), Spot-the-Trap Sprint (60 s, correct vs its look-alike), Flash (4 s then blurred). Write-your-reading mandatory in Tier 3 (optional toggle otherwise) with key-term hit/miss vs the model. Confidence tag required per step (S/T/G). Feedback: banner, step-by-step why for every option with sources, visual diff (your wrong answer's ECG on the same synthetic patient, or a normal ghost + red frames on the answer leads), measured proof, Do/Never-do, Atlas link, error tags. Keys 1–4, S/T/G, Enter, H. Fresh ECG seed every attempt; the ladder diagram is hidden in the quiz (it would give the answer away).
- Storage: `localStorage['ecg.quiz']` inside try/catch (in-memory fallback), Export/Import JSON (merge), exam date setting (default 2026-12-12) drives the header countdown and SR caps.

## Phase 4 map (added 2026-11-29)
- `src/ui/lab.js`, route `#lab-<tool>`: `heart` slow heart animation (SVG conduction system lit by the phase at the cursor, synced to lead II + Lewis ladder, 0.1–1×), `vector` frontal (I × aVF) and horizontal (V6 × −V2) QRS/ST-T loops on lead protractors + measured mean axis arrow, `ap` action-potential curves normal vs ischaemia / hypoK / hyperK with the resulting 12-lead, `artifact` Artifact Lab ("artifact or pathology?": LA/RA reversal, tremor, 50 Hz, baseline wander, none), `draw` Draw-it (draw one lead-II beat, reveal the real one, correlation score), `serial` serial ECGs of the same patient across every staged preset with an automatic "what changed" diff, `teach` teach-back (3 causal-chain boxes, saved, key-term coverage vs the Atlas), `ready` readiness view (High-yield readiness = unaided quiz accuracy + Hebrew terms learned + teach-back; today's 5 weakest), `anki` Anki CSV export (Hebrew-term deck and condition deck).

## Phase 2 simplifications
- (fixed in group C) Look-alike morph interpolates the engine parameters and regenerates (`generate({blend})`).
- Decision-tree content is hand-written from the lecture algorithms (HS p.84, p.208, BR p.3–5) and kept short.
- (fixed in group C) Autonomic interventions use an AV-node recovery-curve + His–Purkinje fatigue model (`E.avModel`); the rule set remains only for rhythms the model does not cover.
- The artifact URL was not republished from the cloud session (no Artifact tool there): the local session should republish `dist/ecg-study.html` to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr.

## Phase 3 simplifications
- (fixed in group B) Tier 1 is hand-written (`data/src/questions-t1.js`, 62 items); auto Tier-1 is only a fallback for conditions no hand-written question covers (currently none).
- (fixed in group B) Sprint/Flash ask Guess / Shaky / Solid after each pick (one tap = next), feeding calibration.
- (fixed in group B) Write-your-reading is scored field by field (`QC.scoreReading`).
- (fixed in group B) Every dx step has an Atlas look-alike distractor; the bank lint has no warnings.

## Phase 4 simplifications (nothing cut)
- (improved in group C) Heart animation adds an activation front that travels SA → atria → AV node → His → bundles → ventricles in time with the beat; the chambers are still lit as whole regions.
- VCG loops are derived from the synthetic leads (I, aVF, V6, V2), so they are as planar as the engine's dipole model.
- (improved in group C) AP is a parametric 5-phase model driven by K⁺ and ischaemia sliders (`ECGLab.apModel`: Nernst RMP shift, Na-availability upstroke, K⁺/IKATP-dependent duration) reproducing the lecture values; still not an ionic (Hodgkin–Huxley) model.
- (fixed in group C) Artifact Lab: all limb-electrode reversals incl. neutral (RL) swaps, V1↔V3 misplacement, 50 mm/s speed, 20 mm/mV gain (calibration pulse drawn to match), tremor, 50 Hz, wander.
- (fixed in group C) Draw-it scores shape + amplitude + timing (`ECGLab.drawScore`).
- (fixed in group C) Readiness = SR retrievability × unaided accuracy × calibration (`QC.readiness`); the 60% ready line is a heuristic.

## Final summary (cloud session, 2026-11-29)
**Built**
- Phase 2: all 54 Atlas conditions at gold depth (19 new teaching pages written this session: ischaemia/mimics, hypoK, chambers; 30 from the stopped local run), sourced to BR/TA/AB/HS pages or flagged external, ≥5 Hebrew flashcards each; presets incl. combinations; acceptance × 50 seeds; engine exercise/atropine/vagal + adenosine; JT/JTc for wide QRS; V4R/V7–V9 panel; bilingual search, category pretests, Hebrew term deck; Lead Zoom Inspector, Opposite-Camera Comparator, Lead-by-Lead Diff, 2.5 s column highlighter, interventions incl. MI time slider and K⁺ slider, clickable territory heart; pages: Look-alike traps (+ morph slider + test), Decision trees (6), Break the Heart sandbox, Reference + printable cheat sheet.
- Phase 3: quiz in the same page (`#quiz`): 91 questions (Tier 1/2/3 = 53/23/15; ≥9 per category), all requested lecture vignettes, Tier 3 multi-step scored per step, shuffled options, keys 1–4, fresh ECG every attempt; Practice, Exam simulation, Spot-the-Trap Sprint, Write-your-reading, Flash, Drill My Weakest; feedback (banner, visual diff, measured proof, Do/Never, Atlas link, required confidence); tracker (heatmap, hinted vs unaided, calibration, confusion matrix, error tags); localStorage in try/catch + Export/Import JSON.
- Phase 4: Lab with slow heart animation, vectors + VCG, AP curves, Artifact Lab, Draw-it, Serial ECGs, Teach-back, Readiness, Anki CSV export.

**Tests** (`node --test`, ~2 min): 99 tests, 99 pass, across test/presets.test.js (Phase-1 presets × 50 seeds), test/paper.test.js, test/phase2.test.js (coverage, source lint, every Phase-2 acceptance check × 50 seeds, interventions), test/quiz.test.js (bank lint/sync, ECG + proof for 5 seeds per question, shuffle, SR, stats) and test/dist.test.js (single-file build; every route, every Lab tool and all 54 Atlas pages load in headless Chromium with zero console errors; Anki CSV shape).

**dist**: `dist/ecg-study.html` ≈ 760 KB, one file, no CDNs, system fonts.

**Simplified / cut**: nothing was cut from the brief's lists; simplifications are listed per phase above. Not done from the cloud: republishing the artifact (no Artifact tool in that session) — the local session should republish `dist/ecg-study.html` to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr after reading it.

## Fix pass, group A: ease of use (2026-11-29)
- Language: `src/ui/i18n.js` (DOM translator: text nodes + title/aria-label/placeholder, numbers matched as `#`, prefix rules) + `src/ui/i18n-he.js` (dictionary). עברית/English switch in the header; default = browser language, remembered in `ecg.lang`. `<html dir=rtl>` in Hebrew; `.paperwrap` stays LTR. New UI text in `home.js` is written in both languages directly. Teaching content (Atlas text, question options) stays English with the existing Hebrew fields; question stems/explanations in Hebrew are group B.
- `src/ui/home.js`: `#home` is the first screen (Today's session = `QC.todayQueue`: due reviews → weakest category → 1–2 new High-yield; Learn / Practice / Exam cards; exam date + countdown; High-yield mastery ring; Aa text size; last-synced reminder; copy/paste progress code). `#help`: cheat sheet + tour replay. First-run 5-step tour (`ecg.tourDone`). In-page notices replace every `alert()`/`confirm()` (`ECGUI.notice/ask`, also used by `savefile.js`, which now points to the progress code).
- Progress code: `QC.encodeProgress/decodeProgress` ("ECG1." + base64 UTF-8 JSON of the quiz db + other `ecg.*` keys); merge = `QC.merge` + local-wins for the rest. Shown on Home and in the Tracker. Test: `test/ease.test.js`.
- Advanced tools toggle (`ecg.adv`, `body.adv`, `.advonly`): Lead Zoom, Comparator, Diff, Lab, sandbox, overlay/lock/ruler/columns/blind/realism. Core bar: New example · Reveal next step · Spotlight · Calipers · zoom.
- Touch/phone: ≥44 px targets, bottom nav (≤900 px or coarse pointer), pinch + ＋/− zoom on the paper, lead-group picker on phones (≤600 px: one column at a time, scrolls inside the paper box), hints/feedback as sticky bottom sheets, safe areas, no horizontal page scroll (browser test at 1024×768, 768×1024, 1366×1024, 390×844, 844×390, both languages, XL text).
- Text size: `--ts` 1 / 1.25 / 1.5 (`ecg.ts`), every CSS font size is `calc(N px * var(--fz))`; canvas lead labels and caliper readouts scale too (grid stays 25 mm/s, 10 mm/mV).
- Dev tool: `node tools/harvest-ui.js` lists English UI strings that have no Hebrew yet. Playwright upgraded to the latest (its Chromium is installed).

### Group A simplifications
- Translation is dictionary-based on rendered text; rare dynamic strings that are not in the dictionary stay English. Atlas teaching text stays English (sourced lecture content); the Hebrew flashcards/names/vignettes are shown as before.
- Pinch zoom redraws the Atlas paper crisply; on the other papers (quiz, pages) pinch scales the canvases inside their box (slightly soft at high zoom); the ＋/− buttons are Atlas-only.
- Bottom sheets are sticky bottom panels, not draggable sheets.

## Fix pass, group B: quiz quality (2026-11-29)
- 100 questions (Tier 1/2/3 = 62/23/15; brady 13, tachy 25, conduction 13, ischaemia 27, electrolytes 11, chambers 11), lint ok, 0 warnings. Tier-1 items: 4 look-alike options with a why for each, 3 hints with spotlight leads, sources; the generator adds the causal chain (en + he) and Do/Never-do (en + he) from the primary condition's Atlas page. Thresholds: QTc 440 M / 460 F, STE ≥ 1 mm (V2–V3 ≥ 2 mm), Cornell > 24 M / > 20 F and Sgarbossa C ≥ 25% of S with the standard values as [external] notes.
- Hebrew in the quiz follows the UI language: stems, step questions, causal chain and Do/Never-do. Full feedback now shows the causal chain.
- `QC.scoreReading(text, truth)`: rate ±10%, rhythm category (`QC.rhythmOf`), axis ±30° (or LAD/RAD/normal words), PR/QRS/QTc ±20 ms or long/short/wide/narrow words, findings = question key terms with Hebrew synonyms, diagnosis = condition names (en/he/aliases). Feedback table ✓/✗/– per field. Tests in `test/ease.test.js`.
- Distractors: T3-ISCH-CBL2 step 1 (LVH strain), step 3 (NSTE-ACS diffuse STD), T2-LYTES-SINE (LBBB).

### Group B simplifications
- Option texts and their "why" explanations and the hints are English only (Hebrew: stem, question, causal chain, Do/Never-do). Translating ~400 explanations is left as future work.
- Reading parser is regex-based: it understands common English/Hebrew phrasings, not free prose; a field that is not written shows "–" and counts as not scored-correct.

## Fix pass, group C: engine & Lab (2026-11-29, done)
- Done with tests (`test/engine-c.test.js`): #13 parameter morph (`generate({conditions:[A], blend:{conditions:[B], f}})`, used by the Look-alike traps slider); #14 AV-node model (`E.avModel`: AV-node recovery curve AH(RP) with vagal/atropine-dependent ERP; His–Purkinje all-or-none with rate-dependent refractoriness and fatigue; avb21 type 2 now has site his-purkinje); adenosine already blocks the AV node transiently (terminates AVNRT/AVRT, unmasks flutter / atrial tachycardia: existing checks); #15 `E.generateMI({id, miTime minutes, aneurysm})` blends the two bracketing stages on a log-time scale (anchors 10 min, 1 h, 6 h, 3 d, 3 wk); aneurysm adds the old_mi aneurysm stage at the late end (anterior pages only in the UI); #18 readiness; #19 `M.detectQRS` (spatial slope → 80 ms integration → adaptive threshold, T-wave rejection, search-back; onset at 28% of the local slope max), within ±20 ms with no extra beats for sinus, noisy sinus/tachy/AF, AF, VT, paced, LBBB, CAVB, hyperK, WPW, STEMI.
- #16 f waves + graded Ashman; #17 Lab (`src/labmath.js`, `test/lab.test.js`): reversals/misplacement/speed/gain, Draw-it amplitude + timing, parametric AP with K⁺ / ischaemia sliders, moving activation front.
- Simplifications: the MI axis and the morph blend whole presets, so intermediate tracings are interpolations, not new physiology; the detector is not used for TdP/VF (polymorphic, tested only to not over-detect VF).

## Final summary (fix pass, 2026-11-29)
- All of FIX_BRIEF.md groups A, B and C is implemented; each group was built, tested, committed, pushed to main and republished to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr (capability downloads kept).
- Tests: `node --test test/` → 114 tests, 114 pass (incl. the headless-Chromium checks: every route, both languages, iPad 1024×768 / 768×1024 / 1366×1024 and phone 390×844 / 844×390, extra-large text, no console errors, no horizontal page scroll).
- Still left (simplifications, see the per-group lists): quiz option explanations and hints are English only; Atlas teaching text stays English with its Hebrew fields; heart animation lights whole chambers; AP is parametric, not ionic; the MI axis and the look-alike morph interpolate between presets.
