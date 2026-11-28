# Brief for the cloud session: finish Phases 2–4

Do Phases 2, 3 and 4 one after another, WITHOUT asking the user anything. The user asked for uninterrupted work, so make sensible choices and record them in `PROJECT.md`.

Read `PROJECT.md` first. Then read `data/gold/mobitz1.json`, `data/gold/q_t3_sgarbossa.json` and the finished entries in `data/conditions/`. Read `extracted/*.md` (lecture notes with page citations; the source of truth) only for the condition or question at hand. A local Phase 2 session was stopped part-way: check `data/conditions/`, `data/src/` and `tools/gen-conditions.js` and continue from there.

User decisions: lecture values win, with the standard value shown as an [external] note; QTc 440 M / 460 F; STE ≥1 mm, ≥2 mm in V2–V3; Cornell >24 M / >20 F; Sgarbossa C ≥25% of S. The exam is within 2 weeks of 2026-11-28.

## Phase 2: full Atlas
- Full entries + presets for ALL 54 conditions in `data/conditions.index.json`, at gold depth.
  - A generator/linter fills the repetitive fields.
  - Every fact gets a BR/TA/AB/HS page source or `"external": true`.
  - Acceptance criteria × 50 seeds in `node --test`.
  - Presets combine (AF+LBBB, inferior+posterior STEMI, RBBB+LAHB+1st-degree AVB).
  - Fix the 2:1 buried-P detection; add a V7–V9 panel; add JT-based QTc for wide QRS.
- P1 leftovers: bilingual search; Hebrew flashcards; pretest-before-category.
- P2:
  - Lead Zoom Inspector.
  - Opposite-Camera Comparator.
  - Lead-by-Lead Diff Table.
  - 2.5 s column highlighter.
  - Interventions: adenosine; exercise/atropine vs vagal; MI evolution; K⁺ slider.
  - Tabs: Look-Alike Traps (+ look-alike morph slider); Decision trees + "Break the Heart" sandbox; Reference + printable cheat sheet.
  - Clickable territory heart.

## Phase 3: Quiz (`#quiz` route, same page)
- `data/questions.json` with ≥45 questions:
  - ≥7 per category, ≥12 per tier, every High-yield condition covered.
  - Depth matches `data/gold/q_t3_sgarbossa.json`.
  - Look-alike distractors; exactly one correct answer (lint script).
  - Lecture vignettes: the runner with Mobitz I; the 78-year-old with CAVB; dialysis + peaked T; V4R; adenosine; atropine in infranodal block; AV-nodal blockers in WPW+AF; the CBL cases in `extracted/heart.md` p.208–212.
- Tier 3 is multi-step and scored per step. Options are shuffled; keys 1–4; ECGs are fresh each attempt.
- Modes: Practice, Exam simulation, Spot-the-Trap Sprint, Write-your-reading (mandatory in Tier 3), Flash.
- Feedback: banner, visual diff, proof with measured values, Do/Never-Do, Atlas link, required confidence tag.
- Tracker: heatmap, hinted vs unaided, calibration, confusion matrix, error-type tags.
- Drill My Weakest with spaced repetition (short intervals, High-yield weighting, exam countdown).
- localStorage in try/catch, plus Export/Import JSON.

## Phase 4: Atlas P3
- Slow heart animation synced to the leads + ladder.
- Vector protractors and a VCG loop.
- AP curve for ischemia/hypoK/hyperK.
- Artifact Lab.
- Draw-it, serial ECGs, teach-back, readiness view, Anki CSV export.
- Cut from this phase first and list exactly what was cut.

## After every phase
- `node --test` all green.
- Rebuild `dist/ecg-study.html` (single file, no CDNs) and check it has no console errors.
- Update `PROJECT.md`.
- Commit and push to `main`.
- If an Artifact tool is available, republish to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr (read it first). Otherwise note that the local session will publish it.
