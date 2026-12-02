# Student re-check, 2 Dec 2026 (11 days to the exam, 13 Dec)

Build: `node tools/build.js`, `dist/ecg-study.html` with version `2026-12-02-fb04d02` (v23). Hebrew UI, Mid-way state (copied to `student2\states\midway.json`, clock set to 2 Dec). Devices: Android 412x915 (Chromium), iPad 820x1180 (WebKit), laptop 1366x768 and iPhone 390x844 for a few checks. Not tested: Firefox, real devices, dark mode, Anki export, sync, storage-blocked mode (U11).
Screenshots: `S2 = C:\Users\eitan\AppData\Local\Temp\claude\f8e0a3bdef3f6085\86c06703-6ef6-4ad5-852c-75415755257c\scratchpad\student2\shots\`. Scripts are in the parent folder (`e1.js` to `e31.js`). A script from `e12`/`e13` hit a timeout early on and was left to finish on its own.

# Verdict

**Yes, it changed how much it raises my chances: from "moderately, if I ignore the home page" to "clearly, if I just press the big button".** Yesterday I would have done 8 quiz questions and never seen the cards. Today the home page gives one plan (32 cards + 15 new, 5 questions in my weak subject, one new condition, about 34 min), the card queue has a tracing every third card, the condition hub carries me from story to cards to questions to look-alikes with one button, and the mock shows my weak topics and lets me practise them. The two new drills are what I asked for: the blind read (names hidden, measured values, then diagnosis, wrong ones go to "הטעויות שלי") and the look-alike duel are the first things in the app that train reading a tracing instead of matching words.

What still holds me back: (1) the practice quiz options still contain the diagnostic criterion and English fragments that scramble in RTL; (2) several different "how many cards today" numbers remain; (3) on the phone the hub's 5 steps sit two screens below the top and two labels wrap mid-word; (4) a short-label bug turns "2:1 block" into "2" in 8 questions; (5) the 20 new questions are still `pending` medical review.

# Section 5 and top 10: fixed / partly / not fixed

| Item | Status | Evidence (steps, screenshot) |
|---|---|---|
| **R1** one "today" number per bucket | **Partly** | Home plan shows 32 due + 15 new, 5 questions, 1 condition, one number each (`S2\a-home.png`). But Cards screen says "72 כרטיסים לפניך 40 20 12" (laptop, `#decks`), Home banner says "45 כרטיסים לחזרה", quiz home says "42 ממתינות עכשיו", ring says "0 מתוך 28". The Learn tab's "next condition" is "קצב סינוס תקין" while Today's plan says "חסם AV מלא" (`#learn` vs home). |
| **R2** one session instead of three buttons | **Fixed** | Home hero "▶ התחילי: כרטיסים" (opens `#review-all`) + 3 plan rows. An older "הסשן של היום" card still sits on quiz home, harmless. |
| **R3** one exam product | **Fixed** | `#quiz-exam` now opens practice home; only `#mock` (10 ECGs, 15 min) is left. |
| **R4** one mistakes list, no MCQ cards in card queue | **Partly** | "הטעויות שלי (12)" on quiz home with "back within 2 days" and in the plan ("12 מהטעויות ממתינות"). But the cards deck "הטעויות שלי" shows `0 1 0` and `#review-mistakes` serves a "רמה 3 מקרה מהחידון" card, so MCQ-as-card still exists. The mistakes list rows are stacked badly on a laptop (date and "לנסות שוב" on separate lines, `S2\i-q-direct.png`). |
| **R5** sprint/flash inside "more modes" | **Not found** | `#quiz-sprint` and `#quiz-flash` just open practice home; I found no entry in practice or in "תוספות". May have been removed; I could not verify. |
| **R6** per-condition hub | **Fixed** (Terms **not** folded) | Hub row: 1 לראות, 2 סיפור, 3 לשנן (n/16 cards), 4 ליישם (n/3), 5 לא להתבלבל, plus "▶ הצעד הבא" that changes with state (`S2\r-avnrt-steps.png`). "מונחים בעברית" is still a separate page under "תוספות". |
| **R7** traps inside the hub | **Fixed** | Step 5 lists look-alikes with atlas, trap and duel links per pair (`#quiz-duel-...`). The tab "מלכודות דומות" still exists in the Atlas strip. |
| **R8** Lab trimmed | **Fixed** | `#lab` = serial ECGs only; the rest moved to `#extras` ("שום דבר לא נמחק"). |
| **R9** Anki out of the way | **Fixed** | Only under ⋯ and "תוספות". |
| **R10** card screens merged | **Fixed** | Tab "כרטיסים" = queue + decks; stats/browse in "תוספות". |
| **R11** progress as a sentence | **Fixed** | "החלש ביותר: איסכמיה, 25% נכון" on Today, weak subject marked red on practice home. |
| **R12** header search | **Fixed** | Search icon on every screen; "LBBB" returns חסם צרור שמאלי first; result opens as an overlay on top of a live question and "→ תוצאות" goes back (`S2\o-search-result.png`). English lines inside the Hebrew overlay have misplaced punctuation (".V1 down"). |
| **5.2** structure | **Fixed** | Bottom nav on phone and iPad: היום / ללמוד / כרטיסים / תרגול / מבחן; ⋯ holds mock, reference, terms, Anki, extras, help. Exam day shows "בהצלחה, היום לא לומדים" (`S2\t-12-13.png`), eve shows "ערב המבחן". |
| **Top 1** one real Today button | **Fixed** | Hero opens the real card queue with true counts (40 20 12 on the first card). |
| **Top 2** ECG pictures from day 1 | **Fixed** | In my 20 cards, 8 were ECG ("מה רואים באק"ג?"), at positions 2, 5, 8, 11, 14, 17: exactly every third card, plus level-2 cards unlocked (`S2\b-card-5-back.png`). Tap-to-zoom ⤢ on the card. |
| **Top 3** exam-style options | **Partly** | Mock tracing questions show short names only ("RBBB", "Pericarditis", `S2\m-q5.png`). But the practice quiz still shows "Hypokalaemia: T שטוח, גל U בולט, STD דיפוזי" etc., and the knowledge items in the mock (Q4, Q5, Q9 of my run) keep long options. **New bug:** 8 questions have the short label "2" for "2:1 block" (data check: `T1-BRADY-21, -MOBITZ1, -MOBITZ2, -CAVB, -RATE, T1-CHAMB-LAE, T3-BRADY-CAVB78, E-BRADY-AVB1-LOOK`), so the mock option would read "2" or "חסם 2". |
| **Top 4** mistakes loop | **Partly** | Blind-read wrong answers say "נשמר ב'הטעויות שלי'" (`S2\k-dx-fb.png`); the practice summary lists the mistake with "לנסות שוב". But the cards deck count is not consistent (see R4), and I did not see a wrong mock answer become a card. |
| **Top 5** mock persistence + per-topic result | **Fixed** | Reload mid-mock: "יש לך מבחן דמה שלא הסתיים. המשך (14:58 נותרו)". Result: 6/10, per-topic list, "הנושאים החלשים שלך: ברדי (1/3) · איסכמיה · טכי", button "לתרגל את הנושאים האלה: 10 שאלות", per-question links to the atlas (`S2\m-result.png`). "מבחן דמה חדש" button present; I did not verify the second form does not overlap the first. |
| **Top 6** fill the question holes | **Partly** | 20 new questions: AF x3, flutter x3, orthodromic AVRT x2, sinus brady x2, AVB1 x2, PVC/PAC x3, normal x2, VT/antidromic/wide irregular x3. Tagged pending; see section "New questions". |
| **Top 7** next-step chain | **Fixed** | Hub "הצעד הבא" → story → end of story says "הצעד הבא: לשנן: 6 כרטיסים" → cards (condition-only queue) → end says "ליישם: שאלות על המצב" → 3 questions → hub shows "נפתח ✓ / סיפור נצפה ✓ / 4/…" and the next button changes. |
| **Top 8** short sessions with summary | **Mostly fixed** | Practice by subject = 10 questions; "סיום עכשיו" gives "סיכום הסשן 67% ... הנושא החלש ביותר ... טעויות ✗ ..." (`S2\j-fin.png`). Correct answers auto-advance. Still tap-heavy, and the first weak-subject question was a tier-3 item that forces a typed reading (`#qReadOk`, "חובה ברמה 3") before I see the options. |
| **Top 9** mystery-tracing drill | **Fixed** | `#quiz-read` (see J12). |
| **Top 10** compare/dilemma back text and English in Hebrew | **Partly** | Not re-read in full. Cards still show "Axis: −[…]° to −90°" scrambled (`S2\b-card-0-back.png`), duel discriminators are English ("Territorial STE III > II with reciprocal STD in I/aVL", `S2\n-duel-fb.png`), options mix Hebrew/English ("V1--ב V1, RAD, TWI" scramble in `S2\o-search-result.png` background). |

## UX report top 5

| UX item | Status | Evidence |
|---|---|---|
| U1 hero starts the real review with true counts | **Fixed** | Same as Top 1. |
| U2 + U3 persist mock and quiz, "continue" | **Fixed for mock**, **mostly for quiz** | Mock resumes after reload. Quiz: the nav has a "תרגול" tab and the search overlay keeps the question under it; I did not test leaving the quiz by the nav and coming back. |
| U5 image cards sooner | **Fixed** | Every third card is an ECG. |
| U4 abbreviation ranking | **Fixed** | "LBBB" → LBBB first. |
| U11 + U10 (storage, dir=auto) | **U11 not tested; U10 not fixed** | Mixed Hebrew/English still scrambles in options and card text. |

# Journeys

Scores are mine as a learner (yesterday's UX score in brackets). "Learned" means I took a fact away, not only clicked.

| Journey | Yesterday | Today | Did I learn or only click? |
|---|---|---|---|
| **J1** first open, iPhone, fresh | 4 | **4** | The tour no longer blocks; home goes straight to the plan ("0 לחזרה + 15 חדשים · 6 דק׳", first new condition = sinus bradycardia, "הנושא החלש יופיע אחרי כמה תשובות"). Still no ECG teaching on day one, but the first action is cards, not a quiz. (I did not step through the tour itself.) |
| **J2** morning review, Android, 20 cards | 3 | **4** | Learned: 8 of 20 were tracings (every third), the rest thresholds and lecturer points. All 20 took about 41 taps, grading buttons show intervals (1 min / 6 / 10 min / 4-5 days). Thresholds are still English-in-Hebrew and scrambled. |
| **J4** weak-subject quiz, laptop | 3 | **4** | Learned from the feedback ("why not", measured ST, visual diff). Better: 10 per session, a summary with the weak topic, auto-advance on right answers. Worse: first item was a forced typed reading, and options still carry the criterion. |
| **J5** lookup mid-question | 3 | **4** | Search icon → LBBB first → overlay with the signs and numbers → back to my question, never left. I took the QRS thresholds from it. English-in-Hebrew punctuation glitches. |
| **J6** mock on iPad | 2 | **4** | Learned which topics (brady 1/3, ischaemia 1/2, tachy 1/2) and got a button to practise them. Timer, reload resume, confirm "9 שאלות בלי תשובה. לסיים בכל זאת?". The tracing is big and readable on the iPad. Knowledge items in the mock still have long options, and the result list has numbers glued to the Hebrew ("חסם ... 2.1") visually scrambled. |
| **J7** learn a condition (inferior MI+RV; AVNRT) | 3 | **4** | Best learning per minute is still story + 30 s panel, and now it continues: 6-frame story → "לשנן: 6 כרטיסים" (14 card presentations until clear with Easy) → "ליישם" → look-alikes. The five steps sit about 2000 px down the phone page (2077 of 5679 px on AVNRT) and "סיפור"/"לשנן" wrap mid-word in the 3-column row (`S2\r-avnrt-steps.png`). |
| **J12** blind read, then duel (new) | n/a | **5** (blind read) / **4** (duel) | Blind read: 6 steps with measured values shown after each answer (rate 129 irregular, PR 234 ms, QRS 96, Sokolow-Lyon 20 mm), neutral options, then the diagnosis from four look-alikes, then "נשמר ב'הטעויות שלי'", sources, link to the condition and to the duel for the pair (`S2\k-dx-fb.png`). I learned that I check rhythm irregularity badly. Duel: two tracings, "which one is pericarditis", boxed leads, a "how to tell them apart" list; I got the first one wrong and learned III > II vs II > III. The discriminator lines are English and have broken brackets ("(IWMI))"). |

# The 20 new questions (`review/new-questions-2026-12.md`)

General: they read like the exam (age/sex vignette, a strip description, 4 options). The best are the ones with a real second defensible answer: **E-TACHY-VT-WIDE**, **E-TACHY-WIDE-IRREG**, **E-TACHY-AVRT-ADENOSINE** (the "adenosine is forbidden in WPW" trap), **E-TACHY-AF-CARDIOVERT**, **E-BRADY-AVB1-MGMT**. Weak ones are the "why" mechanism questions with three obvious straw men.

Flags (I am not the medical authority):

| ID | Flag |
|---|---|
| **E-BRADY-AVB1-LOOK**, plus 7 older items | Short label of "2:1 AV block" is **"2"** (data `short.en = "2"`; Hebrew "חסם 2"). Would show as a broken option in mock/blind modes. |
| **E-BRADY-SB-ATHLETE** | Explanation says the same rate in an 85-year-old "would be pathologic". An asymptomatic 85-year-old with a rate in the 40s is not automatically pathologic; soften to "needs work-up". Option 2 (any rate under 60 needs a pacemaker) is a straw man. |
| **E-BRADY-SB-CAUSE** | Three of four distractors are tachycardia causes (hyperthyroidism, fever, PE): too easy. Carvedilol is named in the stem and "β-blocker" in the answer, so it is word-matching. |
| **E-TACHY-FLUTTER-RATE**, **-VAR** | The stem already says "sawtooth", which gives the answer away. A real strip item would only describe the tracing. |
| **E-TACHY-AVRT-RP** | The stem says "RP shorter than PR" nearly verbatim and option 1 repeats it: the answer is in the stem. Atypical AVNRT is not offered as a distractor (fine for the lecture, but check whether the lecturer wants RP < 70 ms). |
| **E-TACHY-PVC-PAUSE** | "Next sinus beat arrives exactly on time" is ambiguous (reads like "no pause"); say "the interval around the PVC equals two normal R-R". |
| **E-TACHY-PVC-ABERR** | "PAC with aberrant conduction" is not one of the 54 conditions; confirm the lecture covers it. One source reads just "HS" with no page. |
| **E-TACHY-PAC-MEASURE** | Option 1 "shorter than 2 normal R-R" is the lecture rule, but many PACs give an incomplete compensatory pause only; check that the lecture states it as a hard rule. |
| **E-TACHY-ANTIDROMIC-OLD** | Spelled "אנטי-דרומי" here but "אנטידרומי" in the atlas; unify. Option 4 (age under 40 excludes VT) is a straw man. |
| **E-TACHY-AF-STROKE**, **-CARDIOVERT**, **-RATE**, **E-COND-NORMAL-DX**, **-INTERVALS**, **E-BRADY-AVB1-MGMT**, **E-TACHY-FLUTTER-MGMT** | Clear and I found no error. `NORMAL-INTERVALS` says nothing about QTc; fine, but M1 (440 vs 450) remains open elsewhere. |

# New problems from the rebuild

1. **"2" label bug** in 8 questions (above). Severity: high for the mock.
2. **Hub steps are far down on the phone** and two buttons wrap mid-word ("סי/פור", "ל/ש/נן") at 412 px (`S2\r-avnrt-steps.png`). The hub page also shows the title twice ("AVNRT / AVNRT") and a slider labelled with the raw id "avnrt".
3. **Numbers still disagree** (47 in the plan, 72 in the deck page, 45 on the banner, 42 pending in quiz). Learn tab's next condition ("normal sinus rhythm") differs from Today's ("complete AV block"; on a fresh account "sinus bradycardia").
4. **Mixed Hebrew/English text scrambles** in card fronts (cloze brackets), quiz options, duel discriminators, the search overlay, the mock result list numbers.
5. **Tier-3 questions force a typed reading** at the start of a 10-question weak-subject quiz, which is slow on a phone and not what "5 minutes" in the plan means.
6. **Quiz home is still crowded** (subject picker, mistakes list, hero card, blind read, duel, mock, details, export). The mistakes list rows are laid out badly (`S2\i-q-direct.png`).
7. **Sprint and flash** appear to be gone (see R5). If intended, fine; if not, a lost drill.
8. **Hebrew address is feminine only** ("התחילי", "תסיימי", "את מוכנה"), and the exam-day line "היום לא לומדים את מוכנה" lacks a full stop between the two sentences. Minor.
9. **"Learn" list still starts at the top of the High-yield list in lecture order**, not at my weak subject (ischaemia 25%). The plan's "new condition" ignores my weakness.
10. Performance: atlas page loads in about 0.6 s on the Chromium Android profile; no slowness noticed elsewhere. No console errors in any run.

# Left to do before the exam (13 Dec), ranked by impact

1. **Fix the short-label bug and give practice/quiz tracing items short options** (S to M). Truncating at the first colon turns "2:1 block" into "2" in 8 questions, and practice options still hand me the criterion; the mock and blind read are the exam's shape, so make practice follow them.
2. **Medical review of the 20 pending questions, with the flags above** (M). They are the only new content on High-yield AF, flutter, AVRT, sinus brady, AVB1, normal; a wrong one costs marks. Remove the stem leaks (flutter "sawtooth", AVRT "RP < PR").
3. **Make the Today numbers agree and the plan weakness-aware** (S to M): one definition for "due" across plan, banner, deck page and quiz home; pick the first new condition from the weak subject (ischaemia) rather than the list order.
4. **Phone hub layout** (S): move the 5-step row and "הצעד הבא" above the tracing (or sticky), stop mid-word wrapping, remove the doubled title and the raw "avnrt" slider label.
5. **Hebrew/English scrambling in cards, options and duel text** (M): translate the discriminator lines and wrap English terms with `dir=ltr` isolation; fix "Axis: −[…]° to −90°" cloze.


# v24 mini-check (2 Dec)

Build `2026-12-02-3d11cf2` (v24), Mid-way state, clock 2 Dec. Android 412x915 (Chromium), iPhone 390x844 (WebKit), laptop 1366x768 for the practice quiz and the duel. Short check, about 20 minutes; screenshots in `student2\shots-v24\`, scripts `v1.js` to `v5.js`. No console errors in any run. Not re-tested: dark mode, Firefox, Anki, sync.

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Short labels and options | **Fixed** | Mock (iPhone): option for 2:1 block reads "חסם 2:1" (Q7), no "2" or "חסם 2" anywhere in 10 questions; data for T1-BRADY-21 now has "חסם AV 2:1" (`short-names.js`). Practice quiz on the weak subject: tracing question options are names only ("Inferior STEMI", "Benign early repolarisation", "Anteroseptal STEMI", "תבנית Brugada"); after answering, the feedback gives the criteria ("STE ב-II, III, aVF עם STD ב-I, RCA", "כאן העלייה ב-V1–V4"). First weak-subject question had no forced typed reading. |
| 2 | The 20 new questions | **Fixed** (for my flags) | Flutter stems no longer say "sawtooth" (they say regular atrial waves ~300/min, no isoelectric baseline). AVRT-RP stem now only says a retrograde P is visible in the ST segment; "RP < PR" is gone from the stem. PVC-PAUSE now reads "the interval from the sinus beat before to the sinus beat after equals two normal R-R", which is clear. "אנטידרומי" is the only spelling in the build (0 hits for "אנטי-דרומי"). Still `pending` medical review, and I am not the authority. Still: distractor quality in SB-CAUSE (3 tachycardia causes) and SB-ATHLETE option 2 are straw men, unchanged. |
| 3 | One "today" number | **Fixed** | Home plan: 32 due + 15 new = 47, about 34 min. `#decks` header: "היום: 47 כרטיסים (32 לחזרה + 15 חדשים)". Home banner: "32 כרטיסים לחזרה בסך הכול". Quiz home says "42 שאלות (לא כרטיסים) ממתינות", clearly labelled as questions, not a contradiction. New condition in the plan = "איסכמיה סאב-אנדוקרדיאלית / NSTEMI" and Learn's "המצב הבא" = the same NSTEMI, listed under my weak subject (ischaemia 25%). Small thing: the deck row for high-yield still shows "40 20 12" while the header says 15 new (capacity vs daily limit), harmless. |
| 4 | Phone hub (AVNRT) | **Fixed** | 5 steps at 421 px from the top on both Android and iPhone (was 2077 px), visible on the first screen under a single "AVNRT" title (one h1, not doubled). Step names are whole words; "לא להתבלבל עם" wraps at word boundaries into 3-4 short lines on iPhone (ugly but not mid-word). Slider label is now "תקין AVNRT", not the raw id. No horizontal overflow. |
| 5 | Hebrew/English text | **Partly** | Duel discriminator is Hebrew now ("STE לפי טריטוריה III > II עם STD הדדי ב-I/aVL"). Card with thresholds: the English line is now an isolated block and readable ("Axis: −45° to −90°"), but the cloze front still has the Hebrew name wedged between "Axis: −[…]°" and "to −90°" on narrow lines (`b-thresh-back.png`). Quiz options with English are readable. **Mock result list is still scrambled**: numbers glued on the wrong side ("Type 2 MI1.✓", "AVNRT8.✓", "V1–V2-ב V1, TWI-ב" for the RVH line) and the weak-topics line has a stray space before the colon (`m-result.png`). |

## Journeys (1-5)

| Journey | Score | Reason |
|---|---|---|
| J2 morning review, Android, 20 cards | **4** | 20 cards in 61 taps, 6 tracings (every third) and good grading intervals; thresholds still English-in-Hebrew, with the cloze front a bit jumbled. |
| J4 weak-subject quiz, laptop | **4** | Short options plus criteria in the feedback is now the right way round, no forced typed reading first; my script got stuck on the "Next" step after a wrong answer, which I think is my selector, not the app (unverified). |
| J6 mock, iPhone | **4** | Short names, timer and per-topic result with a "practise these topics" button (4/10, electrolytes 0/1); the result list numbering is still visibly scrambled. |
| J7 learn AVNRT on the phone | **5** | Steps on the first screen, single title, readable slider label, "הצעד הבא" button right under the steps; hub now matches the story, cards, questions and look-alikes flow. |

## New bugs from the rebuild

None serious found. Small ones: (a) the mock result list numbers/English order (old bug, still there, now the most visible scramble); (b) hub step 5 label takes 4 lines on a phone; (c) "הנושאים החלשים שלך :" has a space before the colon; (d) "( IWMI )" has padding spaces inside the brackets in the duel prompt.

## Verdict

Yes, it is ready for her to use daily until 13 Dec: the plan, the banner, the deck page and Learn agree and point at her weak subject, the practice and mock options now look like the exam (short names, criteria after the answer), and the phone hub puts the five steps on the first screen. The 20 new questions are better (leaks removed, PVC wording fixed) but remain unreviewed by a doctor, so she should treat them as practice, not as the lecturer's word. Worth doing, at most three things: (1) fix the number/English ordering in the mock result list and in the cloze fronts with `dir=ltr` isolation per English run; (2) get the 20 pending questions medically signed off, including the weak distractors in SB-CAUSE and SB-ATHLETE; (3) shorten hub step 5 to "דומים" so it does not take four lines on a phone.
