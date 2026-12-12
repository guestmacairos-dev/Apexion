# Formula Corsaro v47 (Phase 2 + Phase 3)

## Updating the website (same as always)
Upload **everything in this folder except `corsaro-dev/`** to the FormulaCorsaro GitHub repo, replacing the old files.
`index.html` is the entry point. It's a full package, so it works even if you skipped v46.
(Uploading `corsaro-dev/` too wouldn't break anything, it's just big and unnecessary.)

## Mac app
Run `corsaro-dev/mac-app/corsaro-app-v47.sh` (same bundle id, so it updates the existing app and keeps your saves).

## Before you call it done: Firebase (by hand, about 10 minutes)
Read `corsaro-dev/docs/FIREBASE-MANUAL-STEPS.md`: publish the new Firestore rules (use the copy with your email
filled in, `firestore.rules.REAL`, sent separately), then run the Rules Playground checks.

## What's inside `corsaro-dev/`
- `web/`: the game source (its `firebase-config.js` is a template; the real one stays private).
- `test/`: the automated tests. Run them with `cd corsaro-dev/test && npm install && npx playwright install chromium && node run.js`.
- `docs/PHASE2-3-REPORT.md`: the full report (tests, fixes, features, files, performance, postponed items).
- `mac/`: build scripts (`mac/release.sh 47` rebuilds everything once `private/firebase-config.js` is in place).
