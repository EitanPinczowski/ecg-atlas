# ECG Study App

A Hebrew web app that helps medical students understand and learn how ECG works.

## What it does
- **Atlas:** 54 ECG patterns, each with a step-by-step reading checklist, an explanation at three depths and the common trap.
- **Quiz:** multiple-choice questions, a timed mock exam and an exam-eve mode.
- **Review:** spaced-repetition flashcards (Again / Hard / Good / Easy), with export to Anki.
- **Lab:** a calliper, lead and speed changes, and other tools for seeing how a tracing is built.

The app runs in any browser on a computer, tablet or phone, in Hebrew or English. Progress is kept on the device.

## How it was built
I defined the problem, the content rules and the review rounds; the code was written by Claude Code under my direction. The repo has automated tests in CI (GitHub Actions).

## Run it
Open `dist/ecg-study.html` in a browser. To rebuild it, run `node tools/build.js`.
