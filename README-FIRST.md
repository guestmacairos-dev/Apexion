# Formula Corsaro v48 (realism, graphics & presentation)

## Updating the website (same as always)
Upload **everything in this folder except `corsaro-dev/`** to the FormulaCorsaro GitHub repo, replacing the old files.
`index.html` is the entry point. It's a full package, so it works even if you skipped v47.
(Uploading `corsaro-dev/` too wouldn't break anything, it's just big and unnecessary.)

## Mac app
Run `corsaro-dev/mac-app/corsaro-app-v48.sh` (same bundle id, so it updates the existing app and keeps your saves).

## Firebase
Nothing to do for v48: the rules you published for v47 stay as they are.

## What's inside `corsaro-dev/`
- `web/`: the game source (its `firebase-config.js` is a template; the real one stays private).
- `test/`: the automated tests. Run them with `cd corsaro-dev/test && npm install && npx playwright install chromium && node run.js`.
- `docs/V48-REPORT.md`: the v48 report (tests, changes, files, performance, known issues).
- `mac/`: build scripts (`mac/release.sh 48` rebuilds everything once `private/firebase-config.js` is in place).
