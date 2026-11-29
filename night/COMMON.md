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
Use only these tools: Read / Edit / Write / Grep / Glob; Bash with `node`, `npm`, `npx`, `git`, `gh`; and the MCP tools named in your brief. Nothing else; no web, no browser pane, no subagents. If something would need another tool, skip it and note it.

## Usage guard (check with `mcp__ccd_session_mgmt__get_usage` after EVERY commit)
- 5-hour window ≥88% used, or weekly ≥45% → commit a green state, update your state file and END the turn.
- Your own context ≥120k tokens → same: commit, note "next", end. A fresh run continues.

## Minimal context
- Read files with offset/limit or grep.
- Never read `dist/ecg-study.html`, whole `data/*.json` or all of `extracted/`.
- Tests: `node --test --test-reporter=dot <your tests>`; only failures matter.
- `node tools/build.js` prints one line.

## State & heartbeat (makes every run resumable and lets the watchdog see staleness)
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
