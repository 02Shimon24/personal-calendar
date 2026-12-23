# Drop 2B — Themes · Diary search · Monthly review · PWA · Reading Log

NEW:     manifest.json · sw.js · icons/ (4) · js/core/pwa.js
         js/features/reading/ (math, service, view, css) · review/ (view, css) · search/ (view, css)
CHANGED: index.html · css/theme.css · css/layout.css · firestore.rules
         js/main.js · js/core/theme.js · js/core/router.js
         js/features/calendar/calendar.view.js · dayPanel/dayPanel.view.js
         js/features/quotes/quotes.service.js · quotes/quotes.view.js · settings/settings.view.js

After upload: Firebase → Firestore → Rules → replace all → Publish.

PWA updates: whenever you change sw.js, bump VERSION at its top ('v1' → 'v2') so the app shows "New version available".
(Other files are always fetched fresh when online, so normal edits don't need a version bump.)

Live checklist
[ ] Settings → Appearance: each color scheme previews instantly; Save keeps it after reload; leaving without saving reverts
[ ] ☀️/🌙 button still toggles light/dark within the chosen scheme
[ ] Calendar: "Search diary…" finds a word and opens that day; "📊 Month review" opens the review
[ ] Review: numbers match the Budget page for that month; ‹ › switch months
[ ] Reading tab: add a book (with "Finish by" date) → shows pages/day; log a session; save a passage; finish a book
[ ] Day panel shows 📚 Reading with quick log
[ ] Phone: browser menu → Add to Home Screen → opens full-screen with the icon
[ ] F12 → Console: no permission-denied errors
