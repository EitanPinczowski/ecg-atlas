# ECG Study Tool — project handoff

Read this first in every new session. Then read only the files the current phase needs. Never re-open the PDFs: `extracted/` holds everything that was in them.

## Status
- Phase 0 (extraction): DONE 2026-11-28. Conflicts resolved; phase order confirmed.
- Phase 1: DONE 2026-11-28 incl. the fix pass (artifact v2). Artifact: https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr (republish `dist/ecg-study.html` to keep the URL). `node --test test/` → 24/24 pass: 5 presets × 50 seeds, normal (QRS ±10, PR ±10, QTc ±15 ms), LBBB QRS ±10 ms, Sgarbossa variant, STEMI evolution stages, morph-slider rhythm progression, 3D chest leads + flashcards, calibration, calipers.
- Phase 2: DONE 2026-11-29 (cloud session). All 54 conditions at gold depth (`data/src/text-*.js` → `node tools/gen-conditions.js`, lint ok), presets + acceptance × 50 seeds, Atlas P1/P2 features. `node --test` → 92/92.
- Phase 3: NEXT. Phase 4 after it.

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
- QRS detection is anchored on the engine's beat marks (a stand-in for a QRS detector); all fiducials are then found on the signal.
- Buried-P search learns its template from isolated P waves; 2:1 / AV dissociation now use a whole-record scan (fixed in Phase 2).
- LBBB QTc reads long by Bazett; JT/JTc/modified QTc are now shown for wide QRS (Phase 2).
- f waves are 3 summed sinusoids (no spatial wavefront model). Ashman beats use one fixed RBBB-type terminal vector.
- MI evolution is a staged preset (hyperacute/acute/hours/days/weeks), not a continuous time axis; posterior extension is modelled (stemi_post + V7–V9), as discrete stages.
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

## Phase 2 simplifications
- Look-alike morph blends the two signals sample by sample (rhythm differences blend crudely; morphology pairs look right).
- Decision-tree content is hand-written from the lecture algorithms (HS p.84, p.208, BR p.3–5) and kept short.
- Autonomic interventions are rule-based (rate × 1.45 / × 0.75; Wenckebach → 1:1 or 3:2; infra-nodal 2:1 ↔ 1:1), not a physiological AV-node model.
- The artifact URL was not republished from the cloud session (no Artifact tool there): the local session should republish `dist/ecg-study.html` to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr.
