# Watchdog (every 30 min, 22:15–07:45): keep the night running, cheaply
ID `WD`. Be brief: aim for under 5k tokens. Don't read source code.

Tasks to watch: `ecg-night-l1` … `ecg-night-l4`, `ecg-night-integrate`, `ecg-night-release`.
Lane state files: `C:\Users\eitan\OneDrive\Desktop\ecg-lN\night\state\LN.md` and `LN.heartbeat.json`.
Log: append ONE line per action to `C:\Users\eitan\OneDrive\Desktop\ecg atlas\night\watchdog.log` (don't commit; integrators do).

**Dry run:** if `night/DRY_RUN_ON` exists:
1. Call `get_usage`, `list_task_runs` on `ecg-night-l1`, and `list_scheduled_tasks`.
2. **Call `mcp__scheduled-tasks__run_scheduled_task` on `ecg-night-l4`** (proves an unattended run can restart a lane; L4 only does its dry run).
3. Write `night/dryrun/WD.ok` with the result of step 2 (`started` or the error text), and exit.

1. Call `mcp__ccd_session_mgmt__get_usage`. If the 5-hour window is ≥92% used, or weekly is ≥45%, log `waiting until <resetsAt>` and exit.
2. If the time is before 22:05, or the integrator/release run is currently running, log and exit (don't fight them).
3. For each lane N = 1..4: run `mcp__scheduled-tasks__list_task_runs` (limit 1) and read its state + heartbeat files.
   - **Checklist complete** (no `- [ ]` left): skip.
   - **No run is "running"**, and items remain → `mcp__scheduled-tasks__run_scheduled_task` `ecg-night-lN`, then log `restart lN (reason)`.
   - **Running, but `last_activity_at` >15 min ago** → `mcp__ccd_session_mgmt__stop_session` on its session_id, then restart, and log `stale lN`. If `list_events` (limit 2) shows a pending permission request, log the tool name.
   - **Running, but heartbeat `done` unchanged for >60 min:** append `- note: stuck on <item>; skip it and continue` to its state file, stop it and restart.
   - Never start a second run of a lane that is still running.
4. If `night/watchdog.log` shows the integrator ran >3 h ago and the time is between 00:00 and 06:00, run `ecg-night-integrate`.
5. Exit.
