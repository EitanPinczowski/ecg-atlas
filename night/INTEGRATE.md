# Integrator (03:05)
ID `INT`. Works in the MAIN repo `C:\Users\eitan\OneDrive\Desktop\ecg atlas` on `main`. Read `night/COMMON.md` first.

1. (No watchdog: lane re-fire runs at 00:30, 03:30 and 05:15 handle recovery.) Log each lane heartbeat age to `night/watchdog.log`.
2. For each lane L1→L4 (in that order): `git fetch`, then `git merge --no-ff origin/lane/lN`.
   - Resolve conflicts by keeping both sides' intent. Lanes own disjoint files, so conflicts should be rare.
3. Apply every request in each lane's `night/state/LN.requests.md` to the shared files; check each off with `[x] applied <commit>`.
4. Un-skip E4 tests whose features are now merged. Run `node tools/build.js` and the full default test suite.
   - If something is red, fix it or revert the offending merge (`git revert -m 1`), and note it in that lane's requests file as "rejected: reason".
5. Commit and push `main`. Then in each lane worktree run `git pull --rebase origin main`, so the lanes continue on top.
6. **Publish (only if all is green):**
   - read the artifact (`Artifact` action `read`, url below);
   - publish `dist/ecg-study.html` to https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr, keeping capabilities `{"downloads": true}`;
   - run `node tools/smoke-live.js` if it exists. Exit 1 = real app failure: republish the previous `dist` from git. Exit 2 = inconclusive (host bot check): keep it, report it.
7. Append a one-line summary to `night/watchdog.log` and update the "Night status" block at the top of `PROJECT.md` (done / blocked / left per lane).
8. Respect the usage guard. Never start a lane yourself; scheduled re-fire runs restart lanes.

**Dry-run checks:** `git status`, `node -v`, `mcp__ccd_session_mgmt__get_usage`, an `Artifact` `read` of the URL (no publish).
