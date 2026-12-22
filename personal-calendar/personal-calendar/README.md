# My Planner — Calendar · Diary · Budget · Countdown

A personal planner that runs as a static site on **GitHub Pages**, with data stored in **Firebase** (Auth + Firestore).
It's written in plain HTML, CSS, and JavaScript, so there is no build step.

---

## 1. Firebase setup (one time, in the Firebase console)

| # | Where | What to do |
|---|---|---|
| 1 | Project settings → Your apps | Add a **Web app** (if you haven't yet) and copy its config |
| 2 | `js/config/firebase-config.js` | Paste the config values (this is the only file you must edit) |
| 3 | Authentication → Sign-in method | Enable **Google** and **Email/Password** |
| 4 | Firestore Database | Create the database (production mode is fine) |
| 5 | Firestore → Rules | Paste the contents of `firestore.rules`, then **Publish** |
| 6 | Authentication → Settings → Authorized domains | Add `YOUR-USERNAME.github.io` (`localhost` is already there) |

## 2. Run locally (on your PC)

ES modules don't work from `file://`, so serve the folder:

```bash
# run inside the project folder
python -m http.server 5500
```
Then open http://localhost:5500

## 3. Deploy to GitHub Pages

```bash
# run inside the project folder
git init
git add .
git commit -m "My Planner"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```
On GitHub, go to **Settings → Pages → Source: Deploy from a branch → `main` / root → Save**.
After a minute or two the site will be live at `https://YOUR-USERNAME.github.io/YOUR-REPO/`.
To update the site later, commit and push again.

---

## 4. File map (where to fix what)

```
index.html                     App shell (sidebar, tab bar, panel, dialogs)
firestore.rules                Security rules (only you can read/write your data)
css/theme.css                  ← ALL colors (light + dark). Change the theme here.
css/base.css                   Reset + typography
css/layout.css                 Sidebar, mobile tab bar, day panel / bottom sheet, toast
css/components.css             Buttons, cards, inputs, lists, dialog
js/app.js                      Entry: checks config, then loads main.js
js/main.js                     Wiring: login → setup wizard → app; theme toggle; offline banner
js/config/firebase-config.js   ← Your Firebase keys
js/core/firebase.js            Initializes Firebase + offline cache
js/core/auth.js                Google / email login, reset password, error messages
js/core/db.js                  Generic Firestore read/write helpers (offline-safe)
js/core/router.js              #calendar / #budget / #countdown / #settings
js/core/store.js               Shared state + simple event bus
js/core/theme.js               Light / Dark / System
js/utils/                      date, currency (₱), DOM helpers
js/features/<name>/
   *.service.js  → data only (Firestore)
   *.view.js     → UI only
   *.css         → that feature's styles
```

**Rule of thumb:** if saving or loading breaks, check the `*.service.js` file. If something displays wrong, check the `*.view.js` or `*.css` file.

## 5. Data layout (Firestore)

```
users/{uid}/settings/prefs        displayName, timezone, currency, weekStart, theme,
                                  defaultBudget, categories[{id,name,emoji,color}], onboarded
users/{uid}/budgets/{YYYY-MM}     { month, amount }
users/{uid}/diary/{YYYY-MM-DD}    { date, text }
users/{uid}/goals/{YYYY-MM-DD}    { date, dayGoals[{id,text,done}], hourly{"09":"..."} }
users/{uid}/events/{id}           { date, start, end, title, color, notes }
users/{uid}/expenses/{id}         { date, month, amount, categoryId, note }
users/{uid}/countdowns/{id}       { title, target, pinned }
```

To **re-run the setup wizard**, delete the `settings/prefs` document in the Firestore console and reload the page.

## 6. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "Firebase config missing" | Paste your config into `js/config/firebase-config.js` |
| Blank page, nothing loads | Open the browser console (F12). Often a typo in the config or a wrong file path. |
| Google popup closes / "domain not authorized" | Add your `*.github.io` domain to **Authorized domains** |
| "Sign-in method is not enabled" | Enable Google / Email-Password in Authentication |
| "Missing or insufficient permissions" | Publish `firestore.rules` exactly as provided |
| Setup wizard stuck on "Saving…" | Check your connection and that the Firestore database was created |
| Old version still showing after deploy | Hard refresh (Ctrl+Shift+R) or wait 1–2 minutes for Pages |
| Data not syncing on phone | Check for the offline banner. Changes sync automatically once you're back online. |
