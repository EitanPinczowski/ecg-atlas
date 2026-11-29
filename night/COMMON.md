# Night run: common rules (read first, every run)

Main repo: `C:\Users\eitan\OneDrive\Desktop\ecg atlas` (branch `main`). Lane worktrees: `C:\Users\eitan\OneDrive\Desktop\ecg-l1` … `ecg-l4` (branches `lane/l1` … `lane/l4`).
Product: an offline single-HTML ECG Atlas + Quiz for a medical student; exam **13 Dec 2026**. Shared live link: https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr (only integrators publish).
Full design: the "D/E/F" sections of `night/PLAN.md`. Read only the part named in your brief.

## Dry run
If the file `C:\Users\eitan\OneDrive\Desktop\ecg atlas\night\DRY_RUN_ON` exists:
1. Run only the tool checks listed in your brief.
2. Write `night/dryrun/<your-id>.ok` in the MAIN repo (one line: time + "ok").
3. Exit. No edits, no commits.

## Never wait on a prompt
Use only these tools: Read / Edit / Write / Grep / Glob; Bash with `node`, `npm`, `npx`, `git`, `gh`; and the MCP tools named in your brief. In Bash, the FIRST word must be node, npm, npx, git or gh: no ls, cat, mkdir, rm, cp, sleep, cd chains or pipes into other programs (use `node -e` or the Read/Write/Glob tools instead), because anything else may need an approval that nobody can give at night. Nothing else; no web, no browser pane, no subagents. If something would need another tool, skip it and note it.

## Usage guard (check with `mcp__ccd_session_mgmt__get_usage` after EVERY commit)
- 5-hour window ≥88% used, or weekly ≥45% → commit a green state, update your state file and END the turn.
- Your own context ≥400k tokens (check with get_usage session_id "self"; the base prompt alone is ~60k, so do NOT stop early) → same: commit, note "next", end. A fresh run continues.

## If the Step-0 scaffold is missing on main
If `ECGUI.registerRoute` / `registerHomeCard` / `registerI18n` don't exist in `src/ui/app.js`, build your module so it exposes an `init()` and registers itself if those functions exist. Add a request in your requests file ("wire <module> into the app"); the integrator wires it.

## Minimal context
- Read files with offset/limit or grep.
- Never read `dist/ecg-study.html`, whole `data/*.json` or all of `extracted/`.
- Tests: `node --test --test-reporter=dot <your tests>`; only failures matter.
- `node tools/build.js` prints one line.

## Start-of-run gate (do this FIRST in every lane run; re-fire runs are scheduled at 00:30, 03:30 and 05:15)
1. If your worktree's `night/state/<ID>.md` exists and has no `- [ ]` left → write "done" in the heartbeat and EXIT.
2. If `night/state/<ID>.heartbeat.json` has a `t` less than **20 minutes** old → another run of your lane is still active → EXIT without changes.
   If it's older, the previous run died or stalled: continue from the checklist. If its `item` is the same as in the last heartbeat note, mark that item `[!] blocked: stalled` and move on.
3. If usage is ≥85% of the 5-hour window, or weekly ≥45% → EXIT (a later re-fire continues).
4. Re-fire runs at 03:30 and 05:15 first run `git pull --rebase origin main` (the integrator merged at 03:05).
- **Heartbeat at least every 10 minutes** while you work (not only after items), so rule 2 is reliable.

## State & heartbeat (makes every run resumable and lets re-fire runs detect a dead or stalled run)
- Your checklist is `night/state/<ID>.md` in YOUR worktree: `- [ ]` / `- [x]` / `- [!] blocked: reason`. Create it from your brief on the first run.
- After every finished item, write `night/state/<ID>.heartbeat.json` = `{"t": ISO time, "done": n, "total": m, "lastTest": "pass|fail:<name>", "item": "<current>"}`, then commit.
- The same test failing 3 times → mark the item `[!] blocked` and move on.

## Git
- Commit after every item. Message format: `<ID>: <item>`, ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push your branch.
- Lanes edit ONLY the files their brief owns. Need a hook in a shared file? Append a request to `night/state/<ID>.requests.md` and let the integrator apply it.

## Quality bar
- Every medical fact cites a lecture page (BR/TA/AB/HS + page from `extracted/`) or is marked external.
- Hebrew + English for all user-facing text.
- Touch-friendly; works at 390 px wide.
- Thresholds: QTc 440 M / 460 F; STE ≥1 mm, ≥2 mm in V2–V3. Lecture values win: Cornell >24 M / >20 F; Sgarbossa C ≥25% of S.
