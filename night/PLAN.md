# Plan: Testing + Anki-style features for the ECG Atlas

## Context
The ECG Atlas + Quiz + Lab is published at https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr and shared with the user's girlfriend. She studies on a laptop, an iPad and a phone, has no Claude account, loves Anki, and her exam is on **13 Dec 2026** (14 days away).

Right now one session ([ecg-fixes], `local_4a4dab1b…`) is working through `FIX_BRIEF.md`: Hebrew UI, home screen, bigger text, phone layout, Tier-1 depth, engine fixes.

This plan adds two things:
- **(1)** a real testing plan, so she never hits a broken page;
- **(2)** Anki elements she already knows (Show answer → Again/Hard/Good/Easy, decks with due counts, stats), plus a way to take the cards into the Anki app itself.

What exists today:
- `src/quizcore.js` has Leitner-box spaced repetition (`srUpdate`, `queue`, `todayQueue`, exam-date cap), confidence tags (`sure/think/guess`) and copy/paste progress (`encodeProgress` / `decodeProgress`).
- `src/ui/lab.js` `ankiCsv()` exports CSV.
- Each condition has ≥5 Hebrew flashcards.

## Overnight execution: done by ~08:00 tomorrow, minimum tokens

**Budget facts (read 17:23):**
- Pro plan. The **5-hour window is 58% used and resets at 21:59**.
- **Weekly 8% used**, resetting 6 Dec 17:00.

**The binding limit is the 5-hour window, shared by every session.** Parallel sessions finish sooner in wall-clock time, but they don't add capacity. So the plan fills each window to ~90%: 17:30–22:00 (the remaining 42%), 22:00–03:00 and 03:00–08:00, about 2.3 windows in total.

**Weekly reserve:** stop the overnight build at **≤45% weekly used**. The rest covers bug fixes until the exam, plus the next week, which starts 6 Dec.

### Token-saving rules
- **Model choice:** Sonnet 5.5 for 3 of 4 lanes (tests, content, quiz/export). Opus only for the one design-heavy lane (scheduler + review UI + story-animation engine).
- **Fresh, narrow sessions:** each lane reads only `PROJECT.md` (its section), its brief and its own files; content lanes read `extracted/*.md` only for the condition at hand. No session reads this 500k-token conversation; I don't orchestrate overnight.
- **Generators over hand-writing** for repetitive content: cards, cloze, explanation scaffolds, the review sheet.
- **Cheap tests during the night:** terse output; each lane runs only its own tests plus a 1-device smoke check. The full 3-engine matrix and the visual-regression baselines run **once**, at final integration. No screenshots.
- **Budget stop per lane:** each lane checks usage with `get_usage` after every commit. At **88% of the 5-hour window** it commits a green state, writes "remaining" into `LANES.md` and ends its turn.

### No-clash setup (prevents a repeat of today's two-writer collision)
**Step 0, scaffold (~10 min, done by the running ecg-fixes session right after group A):**
- `tools/build.js` globs `src/ui/*.js`, `src/ui/css/*.css` and `src/ui/i18n/*.js` in a fixed order.
- `app.js` exposes `ECGUI.registerRoute(name, render)` and `registerHomeCard()`.
- Each lane owns **its own new files only**:

| Lane | Model | Owns (new files) | Content |
|---|---|---|---|
| **L1 Study engine** | Opus (medium) | `src/srs.js`, `src/ui/review.js`, `src/ui/story.js`, `src/ui/i18n/l1.js`, `src/ui/css/l1.css`, `test/l1-*.test.js` | D1–D6 (FSRS, grades, decks, card types, stats, leech, load balancer, cram, swipes) + F1/F4/F7 engine parts |
| **L2 Explanations content** | Sonnet | `data/explain/*.json`, `tools/gen-explain.js`, `test/l2-*.test.js` | F5 three depths, analogies, "common trap", story-frame scripts for 54 conditions, cloze/term card sources; all sourced |
| **L3 Testing** | Sonnet | `test/e*.test.js`, `.github/workflows/ci.yml`, `tools/lint-*.js`, `review/` | E1–E9 infrastructure + `review/high-yield-check.html` + the "Report a problem" button file |
| **L4 Quiz & export** | Sonnet | `src/ui/anki-export.js`, `vendor/sql-wasm.js` (inlined), quiz-bank data files, `test/l4-*.test.js` | remaining group B, D7 .apkg + "Copy as Anki text", mock exam, exam-eve mode |

- Every lane works on its **own git worktree + branch** (`lane/l1` … `lane/l4`).
- Edits to shared files (`quizcore.js`, `quiz.js`, `home.js`) are **forbidden** to lanes. Any needed hook goes in `LANES.md` as a request, and the integrator applies it.

### Schedule
| Time | What | Who |
|---|---|---|
| now → ~21:30 | ecg-fixes finishes group A (Hebrew UI, home, big text, phone, copy code) + Step 0 scaffold; publishes | running session (Opus) |
| **22:05** | L1–L4 start in parallel (scheduled tasks, one per lane, each in its worktree) | Opus + 3× Sonnet |
| ~02:30 | lanes hit their budget stop → commit green, write "remaining" | lanes |
| **03:05** | **Integrator #1** (scheduled, Sonnet): merges lane branches into `main`, applies `LANES.md` hook requests, full test suite, publishes, then restarts any lane with work left | integrator |
| **06:30** | **Integrator #2 / release** (scheduled, Sonnet): final merge, **full E5 matrix + visual baselines once**, publish to the shared URL, post-publish smoke test on the live link, update the Hebrew guide, morning summary in `PROJECT.md` | integrator |
| 08:00 | You read the summary | — |

### Minimal context (every session stays small)
- **This conversation (~510k tokens) stops orchestrating after setup.** All state lives in files (`LANES.md` checklists, git branches), never in a session's memory.
- **One fresh session per run.** Every lane, integrator and watchdog run starts empty and reads only:
  - its brief (≤1.5k tokens);
  - its `LANES.md` section (a checkbox list of done/next);
  - the files it edits, read with `offset`/`limit` or grep.
- **Never read** `dist/ecg-study.html` (800 KB), whole `data/*.json` files or the full `extracted/` folder; use `node -e` summaries instead.
- **Terse tools:** tests with `--test-reporter=dot` (failures only); build prints one line; no subagents inside lanes (they duplicate context).
- **Context ceiling:** at ~120k context tokens (`get_usage` context check after each commit), a lane commits, ticks its checklist, writes a 5-line "next" note and ends. The next run picks up from the file.

### Auto-recovery at night: restarting sessions that stop
**Ways a run can stop overnight:**
- (a) the 5-hour limit is hit (the API rejects requests);
- (b) a stream stall;
- (c) a permission prompt waits;
- (d) a crash or error ends the turn;
- (e) a run finishes early with work left.

**Prevention:**
- Project allow rules stop (c).
- The budget-stop rule turns (a) into a clean stop with committed, green work.
- Lanes are **idempotent**: they resume from the `LANES.md` checklist plus git, so re-running one is always safe.

**Watchdog** (a recurring scheduled task, every 30 min 22:15–07:45, cron `*/30 22-23,0-7 * * *`, Sonnet, low effort, ~5k tokens per run). Its prompt:
1. Read usage with `get_usage`. If the 5-hour window is ≥92% used, or weekly ≥45%, do nothing and log "waiting until <resetsAt>". A run after the reset continues automatically.
2. For each lane and integrator task, check `list_task_runs`:
   - **failed / stopped / succeeded, but its `LANES.md` checklist still has items** → start a fresh run with `run_scheduled_task(<lane>)`;
   - **running, but no activity for >20 min** (stalled or waiting) → stop it with `stop_session`, then start a fresh run.
   - Never two runs of the same lane at once.
3. Before restarting a lane whose last run left a red build, it adds "fix tests first" to that lane's note.
4. Append one line per action to `watchdog.log` (committed by the integrators).

**Stale-run detection** (the watchdog checks all of these, not just "running"):

| Signal | Rule | Action |
|---|---|---|
| No tool activity | `last_activity_at` >15 min ago while "running" | stop the session, start a fresh run |
| Busy but not progressing | each lane updates `heartbeat/<lane>.json` (time, checklist done-count, last test result) after every step; if done-count is unchanged for 60 min while active | stop, add "stuck on <item>: skip it and continue" to the note, re-run |
| Test loop | the same failing test 3 runs in a row (from the heartbeat) | mark the item "blocked" in `LANES.md`, move to the next item |
| Waiting on a prompt | the transcript ends in a permission request | stop, log the tool name to `watchdog.log` (shown in the morning), re-run with an instruction to avoid that tool |
| Watchdog itself stale | integrators check that `watchdog.log` has a line from the last 45 min | if not, run the watchdog task once |

- The allow rules also cover the watchdog's own tools (`get_usage`, `list_task_runs`, `run_scheduled_task`, `stop_session`), so it never waits on a prompt.
- **Verified before night:** the watchdog runs once at setup as a dry run, proving an unattended run can read usage, list runs and start a task. If the app refuses unattended starts, the fallback is **staggered re-fires**: each lane gets extra one-time runs at 00:30, 03:10 and 05:30, each of which exits immediately when the checklist is done or usage is high.
- **Morning failsafe:** the 06:30 release run publishes whatever is green on `main` even if lanes are unfinished, then lists what's left. You always wake up to a working link.

### Cut order if a window runs short
1. C engine extras.
2. Firefox in the matrix.
3. Visual regression.
4. F2/F3/F6/F8 animations.
5. .apkg images (keep "Copy as Anki text").
6. Weekly summary and timer.

Never cut: the Anki core loop, the copy-code sync, the 3 explanation depths for High-yield conditions, the E1–E4 gates, or the post-publish smoke test.

### Permissions: all asked NOW, so nothing needs approval at night
Scheduled runs can't reach you on the phone, so every permission they need is granted up front, while you're awake, and then **proven** with dry runs.

1. **Project allow-list** (`.claude/settings.json` in the project and copied into each worktree, set via the update-config skill; you approve it once):
   - `Bash(node:*)`, `Bash(npm:*)`, `Bash(npx:*)`, `Bash(git:*)`, `Bash(gh:*)`;
   - Edit/Write/Read inside the project + `../ecg-l1…l4`;
   - `Artifact` (publish to the shared URL only, as the briefs require);
   - `mcp__scheduled-tasks__*`;
   - `mcp__ccd_session_mgmt__get_usage`, `list_events`, `stop_session`, `get_session`;
   - `mcp__ccd_host__request_keep_awake`.
2. **Deny everything else silently:** the briefs forbid other tools. If a run still asks for something, the stale-run detector kills it and logs the tool. Nothing waits until morning.
3. **Keep-awake** approved now, held across the night.
4. **Dry run of every task now** (each ~1–2 min, tiny): L1–L4, both integrators and the watchdog each run once with a "dry run: check tools, then exit" flag. They touch git, node, the usage API, run/stop task, and (release only) publish to the URL with no change. Any approval prompt shows up **now**, you approve it, and the app stores it on the task for the night runs. The setup isn't done until all 7 dry runs pass with zero prompts.
5. **Usage guard:** the weekly ≤45% cap and the 88% window stop are written into every brief, so permissions can't burn your week.

### What I do right after approval (≈15 min, this session, then I stop)
1. Message ecg-fixes: append Step 0 to `FIX_BRIEF.md`, and keep its usage to ≤90% of the current window.
2. Write `LANES.md` (the 4 lane briefs + file ownership + budget-stop rule) and the 2 integrator briefs; commit.
3. Create the worktrees `../ecg-l1` … `../ecg-l4` from `main` after Step 0 lands (the 22:05 tasks create them if absent).
4. **Pre-approve permissions** so the overnight runs never stall like today: add allow rules to the project's `.claude/settings.json` for `Bash(node:*)`, `Bash(npx:*)`, `Bash(npm:*)`, `Bash(git:*)`, Edit/Write inside the project and worktrees, and the Artifact publish tool. *This changes project permission settings, and your approval of this plan covers it.*
5. Create 6 one-time scheduled tasks (L1–L4 at 22:05, integrator #1 at 03:05, release at 06:30) and the **watchdog** (every 30 min 22:15–07:45). Then run the watchdog once now as a dry run.
6. Keep the laptop awake overnight (`request_keep_awake`).

**What you need to do:** leave the laptop **plugged in, lid open and the Claude app open** overnight. Scheduled runs and the publish step happen on the laptop.

### Content priority inside the lanes (unchanged from above)
D1–D3 → F1/F4/F5/F7 → E1–E4 → B → D4–D7 → F2/F3/F6/F8 → C.

## D. Anki-style study inside the tool
1. **Review screen (the Anki loop).**
   - Card front → **Show answer** (Space or tap) → back → 4 buttons **Again / Hard / Good / Easy**, each showing its next interval ("<1m", "10m", "1d", "4d"). Keys 1–4.
   - Undo the last answer (Z or button).
   - Big touch targets; works on the phone one-handed.
2. **Scheduler.** Replace the Leitner boxes in `quizcore.js` with a compact SM-2 scheduler (Anki's classic algorithm).
   - Learning steps 1m and 10m; relearning on Again; ease 2.5 adjusted by grade.
   - Every interval is **capped by the exam date** (keep the existing `dLeft` cap). The last 2 days are review only.
   - Daily limits: new 20, reviews 200; both editable.
   - Migrate existing `db.sr` records, and keep `merge` / `encodeProgress` working.
3. **One unified grade.** After a quiz question, the confidence tag becomes the Anki grade:
   - a wrong answer is automatically **Again**;
   - a right answer asks Hard / Good / Easy (Hard = "think", Easy = "sure"; a lucky guess = Hard).
   - Calibration stats keep working from that mapping, so there's one habit everywhere, not two systems.
4. **Decks with Anki colors.** A deck list per category plus filtered decks: **High-yield**, **My mistakes**, **Due before exam**.
   - Each deck shows New (blue) / Learning (red) / Due (green) counts.
   - "Today's session" = the default deck study.
5. **Card types**, all generated from the existing data:
   - (a) term cards Hebrew → English and English → Hebrew (existing `flashcards`);
   - (b) **cloze** threshold cards ("PR > {{200}} ms", "Sokolow: S V1 + R V5/V6 > {{35}} mm");
   - (c) **ECG cards**: the front is a *freshly generated* tracing of the condition, so she never memorizes one picture; the back is the diagnosis + annotated diff;
   - (d) **occlusion cards**: hide one lead group or feature on the tracing and ask what is there (Anki's image-occlusion idea);
   - (e) reverse cards: territory → leads → artery.

   Quiz questions stay as their own card type.
6. **Anki stats.**
   - A calendar heatmap of reviews, the streak, true retention %, and a **forecast of due cards until 13 Dec**.
   - Card browser with search (Hebrew + English), flag ⚑, suspend, and "add my own card" (a simple front/back note stored in her progress).

## D7. Export to the real Anki app
- **.apkg export** (one deck per category) with rendered ECG images (PNG from the canvas), Hebrew/English fields, cloze notes and tags. It is built in the browser with sql.js + a zip writer, inlined and lazy-loaded so the page stays offline (~1.5 MB added, under the 16 MB limit).
- **Constraint:** the shared link can't save files for viewers without a Claude account. So .apkg export is offered in the **offline HTML file** (laptop: open `ecg-study.html`, export, import into Anki desktop, AnkiWeb syncs to AnkiMobile). The app explains this when it's unavailable.
- **Fallback that works everywhere:** "Copy as Anki text", a tab-separated text with cloze syntax. She pastes it into a .txt and imports it, or pastes it into Anki's Add screen. Images are not included in this route.
- The Hebrew guide gets a 5-line "Take the cards into Anki" section.

## E. Testing plan (rigorous)
**Principle:** nothing reaches her link unless every automated gate is green. Medical content gets a human sign-off. Each layer has a pass criterion, and a failing test blocks the publish.

**E1. Unit & property tests** (`node --test`, no new runtime deps)
- **Scheduler (FSRS/SM-2):** a table test per grade and state (new / learning / review / relearning), plus property tests on 10,000 random histories using a seeded generator. Invariants:
  - the interval is monotonic in grade (Again < Hard < Good < Easy);
  - no due date after 13 Dec 08:00;
  - nothing new in the last 2 days;
  - deterministic for a given seed;
  - Undo restores the exact prior state.
- **Migration & sync:** Leitner → new scheduler migration is lossless (counts and last-seen kept). `encodeProgress` / `decodeProgress` / `merge` must be idempotent, commutative across 2 devices and never lose an attempt.
- **Coverage:** `node --test --experimental-test-coverage`, ≥90% lines on `quizcore.js`, `measure.js` and the scheduler, ≥80% overall. Coverage below that fails the run.

**E2. Engine & measurement accuracy**
- Every one of the 54 presets × **200 seeds** × realism 0 / 0.5 / 1 passes its acceptance criteria; this replaces the 50-seed check.
- Ground-truth cross-check: measured PR/QRS/QT/axis vs the engine's internal values, with tolerance ≤10 ms / ≤10°, and the failure rate reported.
- Calibration: 1 mV = 10 mm and 1 s = 25 mm at devicePixelRatio 1, 2 and 3. The calipers agree with `measure.js` within one small box.
- The QRS detector reaches sensitivity ≥99% and PPV ≥99% on a 2,000-beat synthetic set (AF, VT, paced, noisy).

**E3. Content & data integrity** (automated lint, fails the build)
- A JSON-schema check of every condition and question file.
- Every `src` points to a page that exists in `extracted/*.md`, and every threshold quoted in a card or question string-matches the condition's `thresholds`, so a cloze can't drift.
- Question bank:
  - exactly one correct answer per step and every option explained;
  - every distractor is a look-alike;
  - no duplicate stems;
  - for numeric questions, the answer key is recomputed from the generated tracing for 20 seeds;
  - the option shuffle passes a χ² uniformity test.
- i18n: every UI key exists in Hebrew. In Hebrew mode, a DOM scan finds no stray English outside an allowlist of medical terms. Bidi/RTL is checked on the mixed Hebrew + numbers strings.

**E4. End-to-end user journeys** (Playwright, real built file, fake clock `page.clock`)
- **First visit:** tour → Today's session → 10 cards (Show answer → 1–4) → reload → state persists.
- **Two-device sync:** device A studies → Copy code → device B (fresh context) pastes → both show identical due counts.
- **14-day simulation:** advance the clock day by day to 13 Dec, studying a scripted mix each day. Assert:
  - daily due counts stay under the load-balancer cap;
  - every High-yield item gets ≥3 reviews;
  - the last 2 days introduce nothing new;
  - the forecast matches reality;
  - leeches trigger the contrast drill.
- **Exam simulation:** the timer under the fake clock, scored only at the end; the mock exam has the ~10-item ECG format.
- **Anki:** export → re-open the `.apkg` with sql.js → the notes/cards/media counts, Hebrew UTF-8 text, every referenced image present, and the Anki collection schema version all match.

**E5. Cross-browser / device matrix** (runs nightly via CI and before each publish)
- **Engines:** Chromium, **WebKit** (Safari on iPad/iPhone) and Firefox.
- **Devices:** iPhone SE / 14 / 15 Pro Max, iPad mini / 10th gen / Pro 12.9 (both orientations), Pixel 7, laptop 1366×768 and 1920×1080.
- **Settings:** Hebrew / English × text 100 / 125 / 150% × light / dark × reduced motion on/off.
- **Pass criteria:**
  - no console errors;
  - no horizontal page scroll;
  - no clipped text (element scrollWidth ≤ clientWidth);
  - every touch target ≥44×44 px (measured);
  - calipers driven by `page.touchscreen`;
  - pinch-zoom works.
- **Visual regression:** baseline screenshots of ~25 key screens per device class, with a diff threshold of 0.2%. Changes need a deliberate baseline update.

**E6. Accessibility**
- axe-core (dev dependency) on every route: zero serious or critical violations.
- A keyboard-only run of the full journey.
- Contrast ≥4.5:1, checked for semantic colors in both themes.
- Screen-reader labels on all icon buttons; color never the only cue (automated check that each highlight has an icon or label).

**E7. Performance** (with CPU throttled 4× to simulate a phone)
- First render under 2.5 s, and an Atlas page switch under 200 ms.
- Animations hold ≥50 fps, measured by a `requestAnimationFrame` frame-time probe.
- Memory: visit all 54 pages plus 50 quiz items; heap growth under 30 MB (no leaks).
- Bundle-size budget: ≤4 MB without the lazy Anki export, under 16 MB with it.

**E8. Robustness & security**
- **Hostile environments:**
  - localStorage throws or is full;
  - private mode;
  - a sandboxed iframe with an artifact-like CSP;
  - `file://`;
  - downloads capability missing.

  Each must show a friendly message and never crash.
- **Corrupted input:** a malformed or old-version progress code, or a truncated paste, gives a clear error and leaves the data untouched.
- **Zero network requests:** a Playwright route asserts no external requests at all.
- **XSS:** a pasted progress code or a personal note containing `<img onerror>` renders as text (no `innerHTML` with user data).

**E9. CI & release gate**
- A GitHub Actions workflow on every push to the private repo runs E1–E8, with the matrix nightly.
- **Release gate:** green CI → build → size check → publish to the same URL → a **post-publish smoke test** opens the live shared link in WebKit iPhone and Chromium desktop, checks the home screen and one quiz item, and confirms the version tag.
- **Rollback:** artifact versions are kept; if the smoke test fails, republish the previous `dist` from git.

**E10. Human verification (cannot be automated)**
- **Content-accuracy sign-off:** `review/high-yield-check.html`, one row per High-yield condition with its claims, thresholds and source page.
  - The user ticks ✓ / ✗ (~30 min), and every ✗ becomes a fix plus a regression test.
  - Low/Med-yield rows are sampled at 20%.
- **Pilot with her** (20 min on her own iPad and phone): 8 Hebrew tasks with success criteria and timing, e.g. "measure the PR in under 60 s", "move progress from the iPad to the phone in under 2 min". Then a 5-question ease rating; any task under 80% success becomes a fix.
- **Real Anki check:** import the `.apkg` into Anki desktop + AnkiMobile once; cards, images, Hebrew and cloze must all render.
- **Bug loop until the exam:** the "Report a problem" button copies a text with screen, ids, device, language and app version. Severity 1 (wrong medical content, or data loss) is fixed the same day; severity 2 within 48 h. A content freeze on 11 Dec: after that, only severity-1 fixes.

## Other small features worth adding
- **Mock exam modelled on the real one** (HS p.213: ~10 ECG items, some with a vignette and some plain "what's on the ECG?").
- **Exam-eve mode** (12 Dec): one-page high-yield sheet + only "Again"-history cards.
- A daily study-reminder `.ics` (offline file) / copyable calendar text.

## F. Study experience: animations & explanations
Goal: every condition can be *understood* in about 60 seconds, not just memorised, with the same three-step logic everywhere: **cause → vector → paper**.

1. **"Watch it happen" story mode per condition** (the centrepiece).
   - 5–7 short frames you tap or swipe through.
   - Each frame animates one idea and has a 1–2 line Hebrew/English caption. Example for Mobitz I: AV-node "fatigue" bar fills → PR stretches → P blocked (red bar) → node rests → short PR.
   - Built from the engine's beat schedule, so it always matches the tracing beside it.
   - Ends with a "predict the next frame" question (retrieval, not passive watching).
2. **Synchronized triple view** (upgrade of the Lab animation, moved into each Atlas page):
   - a heart cutaway with the activation wave spreading;
   - the **vector arrow** on the hexaxial and chest wheels;
   - the **ECG pen drawing in real time** as the wave moves, with the green ghost of Normal behind it.

   A "camera" icon on a chosen lead shows *why* it goes up or down: the vector moving toward or away from that electrode. Controls: speed 0.25–1×, step by wave (P / QRS / ST / T), scrubber.
3. **Mechanism micro-animations** (one per family, reused across conditions):
   - AV-node fatigue (Wenckebach) vs sudden infra-His drop (Mobitz II);
   - a re-entry loop circling the slow/fast pathways (AVNRT) and through the accessory pathway (AVRT, orthodromic vs antidromic);
   - an impulse sneaking through the Kent bundle early → delta wave (WPW);
   - a macro loop around the tricuspid at 300 with 2:1 gating (flutter) vs chaotic wavelets (AF);
   - one ventricle activating late (BBB);
   - the injury current dropping the TP baseline so the ST looks raised (STEMI) vs subendocardial;
   - concordance arrows (Sgarbossa);
   - the AP curve morphing with K⁺ while the T/P/QRS change in sync (hypo/hyperK).
4. **Tap-to-explain on the tracing.** Tap any wave or segment to get a bubble with its name, its measured value from *this* tracing, normal vs abnormal, and one-line meaning (e.g. "delta wave: early activation via accessory pathway, TA p.7").
5. **Three explanation depths** on every page, with progressive disclosure:
   - **30-second** (analogy + 3 bullets);
   - **Exam answer** (the lecturer's exact words + thresholds);
   - **Deep dive** (cellular mechanism).

   Plus a **"Common trap"** card per condition, and one **analogy** per condition (e.g. Mobitz I = a tired gatekeeper; Mobitz II = a broken bridge with no warning).
6. **Animated worked example of the 6-step reading** on a fresh random ECG. Each step highlights its leads, shows the measurement being taken by the calipers, and narrates the conclusion in text. It is offered before her first Tier-3 question and as a "show me how" button in the quiz.
7. **Wrong-answer replay.** After a wrong quiz answer, morph from *her* choice to the correct condition on the same tracing, so she sees exactly which feature differs.
8. **Animated ladder diagram** under every rhythm strip, building beat by beat: blocked impulses as red bars, re-entry in amber.
9. **Quality rules:**
   - captions are always on screen;
   - "reduce motion" is respected (static frames instead);
   - animations pause when the tab is hidden;
   - 60 fps on her iPad/phone, measured by a Playwright performance check;
   - every animation states its source page or [external].

Slots into the order after D1–D3: **F1, F4, F5 and F7 first** (biggest learning value per hour), then F2, F3, F6 and F8.

## More improvement suggestions (ranked by value for a 14-day run-up)
1. **Use FSRS instead of SM-2** (modern Anki's default scheduler). It has a "desired retention" slider (default 90%), uses fewer reviews for the same memory, and she may already recognise it from Anki. It's ~80 lines with Anki's default weights. SM-2 stays as a fallback setting. *(This replaces D2's SM-2 if approved.)*
2. **Leech handling (from Anki).** A card failed 6× is tagged "leech". Instead of just suspending it, the app opens its Atlas page and builds a 4-item contrast drill against the condition she keeps confusing it with (from the confusion matrix).
3. **Load balancer + easy days (from Anki).** Spread due cards evenly up to 13 Dec so no day explodes, and let her mark light days (e.g. Shabbat) with fewer reviews.
4. **"Cram" / review-ahead (Anki custom study)** for the last 3 days: High-yield only, ignore intervals, missed cards first.
5. **Swipe gestures on the phone/iPad review screen:** left = Again, right = Good, up = Easy, tap = show answer. Optional haptic tap on Android.
6. **Daily goal + streak**, with one "streak freeze" per week, and a gentle progress ring toward "all High-yield cards mature before the exam".
7. **Personal notes and mnemonics on any card/condition**, shown on the back of the card next time, and included in the Anki export.
8. **Comparison cards:** two fresh tracings side by side ("which one is Mobitz II?"), drawn from the look-alike pairs. These are the highest-yield cards for ECG reading.
9. **Session timer with breaks** (25/5) and a "you've done today's work" end screen, to prevent overlong sessions before the exam.
10. **Weekly summary on the home screen:** cards learned, retention, weakest 3 topics, and the forecast to the exam.

Not possible for her (no Claude account on the shared link): AI explanations ("ask Claude"), read-aloud, dictation, and cloud sync of progress. The copy/paste progress code stays the sync method.

## Critical files
- `src/quizcore.js` (scheduler, grade mapping, deck counts)
- new `src/ui/review.js` (review screen, decks, browser, stats)
- `src/ui/quiz.js` (grade buttons replace confidence)
- `src/ui/lab.js` (`ankiCsv` → move export into a new `src/ui/anki-export.js`)
- `src/ui/home.js` (decks / forecast)
- `src/ui/i18n-he.js` (Hebrew labels)
- `tools/build.js` (inline sql.js + zip)
- `test/*.test.js` (new `scheduler`, `cards`, `apkg` and `devices` tests)
- `מדריך-שימוש.md`

## Verification
- CI green on E1–E9 (unit/property, 200-seed engine, content lint, journeys incl. the 14-day clock simulation, the 3-engine device matrix + visual regression, axe, performance budgets, hostile/security), plus the post-publish smoke test on the live link.
- Import the exported .apkg into Anki desktop (user, once) and check that cards, images and Hebrew render.
- Open the shared link on a real iPhone/iPad: the review loop, Show answer, 1–4 buttons and deck counts update.
- The tick sheet is completed and the ✗ items are fixed.
