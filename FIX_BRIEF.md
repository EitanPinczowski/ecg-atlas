
Work in the project folder `C:\Users\eitan\OneDrive\Desktop\ecg atlas` (git repo EitanPinczowski/ecg-atlas, branch main). It is an offline ECG Atlas + Quiz + Lab study tool built into one HTML file (`dist/ecg-study.html`, built by `node tools/build.js`). Read `PROJECT.md` first: it has the decisions, the code map and the simplification lists. The lecture facts with page citations are in `extracted/*.md`; never invent facts, and tag anything not in the lectures as external.

Don't ask the user questions; make sensible choices and record them in `PROJECT.md`. The user wants EVERYTHING below done, and the tool as EASY TO USE as possible. The main user is a medical student (Hebrew speaker, no Claude account, exam within ~2 weeks) studying on a laptop and an iPad through a shared link. Work in priority order. Commit and push after each numbered group so progress is never lost. Keep token use low: use edits rather than rewrites, keep test output terse, and avoid screenshots.

Earlier fixing agents stopped (usage limit). `data/src/questions-t1.js` holds a partly rewritten Tier-1 question set that is NOT wired in yet.

**A. Ease of use (do first)**
1. **Full Hebrew interface.** A clear עברית/English switch in the header. Default to Hebrew when the browser language is Hebrew, otherwise English, and remember the choice. Translate every UI label, button, tab, mode name, hint, feedback and tracker text. Keep medical terms like PR, QRS, STEMI and lead names in Latin. Use correct RTL layout, but keep the ECG paper LTR.
2. **"Start here" home screen**, the first thing shown.
   - A big **"Today's session (15 min)"** button that automatically mixes due spaced-repetition reviews, weak topics and 1–2 new High-yield conditions.
   - Then three big cards: Learn (Atlas), Practice (Quiz), Exam simulation.
   - An exam-date picker with a countdown, and a progress ring.
3. **First-run guided tour**: 4–5 short steps (where the tracing is, how to measure, how hints work, how progress is saved). It's skippable and can be replayed from a "?" help button. The help button also opens a one-screen Hebrew cheat sheet of controls.
4. **Simpler defaults.** Hide advanced tools (Lead Zoom, Comparator, Diff, Lab, sandbox) behind an "Advanced tools" toggle. The core flow is: pick condition → look → checklist → reveal. No keyboard is needed for anything.
5. **iPad/touch.**
   - Touch targets ≥44 px; no hover-only features.
   - Pinch-zoom and pan on the ECG paper; calipers work with finger and Apple Pencil.
   - Bottom navigation bar on narrow/touch screens.
   - Layout works at 768–1366 px in both orientations without horizontal page scroll (the ECG paper may scroll inside its own box).
   - Respect safe areas.
6. **Copy/paste progress transfer** (works without file downloads). In the Quiz progress screen and on the home screen:
   - **"Copy progress code"**: copies a compact code (base64 JSON) to the clipboard and also shows it in a selectable textarea.
   - **"Paste progress code"**: a textarea + Merge button, using `QC.validDb` / `QC.merge`.
   - Add a round-trip test.
   - Also show a gentle reminder ("last synced …") on the home screen.
7. **Friendly messages everywhere.** Empty states, errors and the downloads-unavailable alert (`src/ui/savefile.js`) become clear in-page messages (no `alert()`), in the current language, suggesting the copy/paste code when saving files is unavailable.
8. **Accessibility.** Visible focus, ARIA labels, color never alone (icons/labels), readable font sizes (≥15 px body on iPad), and dark mode that follows the system.

**B. Quiz quality**
9. **Tier-1 depth.** Finish `data/src/questions-t1.js` and wire it in, replacing the auto-generated Tier-1 stems.
   - Each question has 4 true look-alike options with a "why" for every option, 3 hints with spotlight leads, a causal chain, Do/Never-Do where relevant, and sources.
   - Thresholds: QTc 440 M / 460 F; STE ≥1 mm, ≥2 mm in V2–V3. Lecture values win (Cornell >24 M / >20 F, Sgarbossa C ≥25% of S), with the standard value shown as an [external] note.
   - Keep the coverage minimums: ≥7 questions per category, ≥12 per tier, every High-yield condition covered.
   - Question stems and explanations in BOTH Hebrew and English, following the UI language.
10. **Weak distractors.** Give real look-alike distractors to T3-ISCH-CBL2 steps 1/3 and T2-LYTES-SINE; the bank lint shows no warnings.
11. **Structured write-your-reading scoring.**
    - rate within ±10% of the measured value
    - rhythm category
    - axis within ±30°
    - PR/QRS/QTc within ±20 ms or a normal/long/short category
    - findings and diagnosis matched against Hebrew + English synonyms
    - field-by-field ✓/✗ feedback, plus tests.
12. **Sprint/Flash.** Add a one-tap confidence tag (Guess/Shaky/Solid) that feeds calibration.

**C. Engine & Lab** (each item needs tests)
13. Morph between look-alikes by interpolating rhythm + morphology parameters and regenerating.
14. A simple autonomic AV-node model: atropine/exercise improves Mobitz I but worsens infranodal 2:1; vagal does the opposite; adenosine gives a transient AV-node block that terminates AVNRT/AVRT and unmasks flutter/atrial tachycardia.
15. A continuous MI time axis (minutes → weeks) for the inferior, anterior and posterior STEMI presets, plus an aneurysm option.
16. More realistic f waves (several drifting wavefronts, lead-dependent); variable Ashman aberrancy.
17. Lab:
    - heart animation with a propagating activation front
    - all limb-lead reversals + precordial misplacement + wrong speed/gain in the Artifact Lab
    - Draw-it scores amplitude and timing
    - parametric 5-phase AP model driven by K⁺ and ischemia
18. Readiness based on spaced-repetition retrievability × accuracy × calibration.
19. A real QRS detector in `src/measure.js` (derivative + adaptive threshold), within ±20 ms across presets, including AF, VT, paced and noisy examples.

**After each group**
- Run `node tools/build.js` and `node --test test/`. Everything must pass. Playwright is a dev dependency; if its Chromium is missing, run `npx playwright install chromium` once so the browser test runs too.
- Extend the browser test to load the home screen, both languages, and an iPad viewport (1024×768 and 768×1024) with no console errors and no horizontal page scroll.
- Update the simplification lists in `PROJECT.md`.
- Commit with a clear message ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, and push to `main`.
- Republish `dist/ecg-study.html` to the existing shared artifact https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr. Read it first with the Artifact tool (load the artifact-design skill before the first publish), then publish with that url, keeping capabilities `{"downloads": true}`. It is shared by link, so keep the URL.

**Also**
- Update the Hebrew user guide `מדריך-שימוש.md` (natural, simple Hebrew, short) to match the new interface: the Hebrew labels, the home screen, the "Today's session" button and the copy/paste progress code.

If budget runs out, stop at a green, committed, published state and list exactly what's left in `PROJECT.md`. Finish with a short summary: what was done, the test counts, and what is still left.

**A9. Bigger-text mode** (part of group A)
- A clear "Aa" control in the header and on the home screen, with 3 steps: normal / large / extra-large (~100 / 125 / 150%).
- Scale all UI text, buttons, hints, explanations and Hebrew content via a root CSS variable.
- Scale lead labels and caliper readouts too, while the grid itself stays 25 mm/s and 10 mm/mV.
- Remember the choice per device (localStorage in try/catch).
- No overflow or clipping at extra-large; add it to the browser test.

**A10. Phone support** (≈360–430 px wide, portrait and landscape; part of group A)
- Single column and a bottom navigation bar; the home screen and "Today's session" work one-handed.
- The ECG shows one lead group or the rhythm strip at a time, with a lead picker and pinch-zoom/pan inside its own box. The full 12-lead stays reachable by scrolling horizontally inside the paper box only, never the page.
- Quiz options are full-width big buttons; hints and feedback open as bottom sheets.
- Calipers work with a finger; advanced tools stay hidden.
- Browser test at 390×844 and 844×390: no console errors and no horizontal page scroll.
- Add the text-size control and phone use to the Hebrew guide.
