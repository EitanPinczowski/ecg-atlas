# Release (06:30): the morning failsafe
ID `REL`. MAIN repo. Read `night/COMMON.md` first.

1. Do everything in `night/INTEGRATE.md` steps 1–5 (final merge of whatever the lanes have).
2. Run the **full** gates once:
   - `FULL=1 MATRIX=1 node --test --test-reporter=dot test/`;
   - then create the visual baselines with `UPDATE_BASELINES=1` (first time only);
   - then the coverage gate.

   If time or usage is short: run Chromium + WebKit only, and note what was skipped.
3. Apply the pending Hebrew-guide requests to `מדריך-שימוש.md` (natural, short Hebrew; match the real button labels in `src/ui/i18n*`).
4. Publish to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr (read first; capabilities `{"downloads": true}`). **Publish the latest GREEN `main` even if some lanes are unfinished.** Run `node tools/smoke-live.js`; exit 0 = ok, **1 = real app failure (page error, app missing, wrong version tag, quiz not opening): roll back**, **2 = inconclusive (host bot check "Just a moment..."): do NOT roll back; report "inconclusive (host check)" and verify by hand**. WebKit iPhone must pass (exit 0 or 2 only if the host check blocked it too).
5. (The watchdog is already disabled.)
6. Write the **morning summary** at the top of `PROJECT.md`:
   - what shipped (by feature, in plain words);
   - test counts per gate;
   - blocked/cut items;
   - anything a human must do (the content tick-sheet `review/high-yield-check.html`, a real .apkg import into Anki, the pilot with her).

**Dry-run checks:** the same as the integrator.
