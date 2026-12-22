# My Planner — Calendar · Diary · Budget · Countdown · Daily Classic Line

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

Push the files so that `index.html` is in the root of the repo, then go to
**Settings → Pages → Source: Deploy from a branch → `main` / root → Save**.

---

## 4. File map (where to fix what)

```
index.html                     App shell (sidebar, tab bar, panel, dialogs)
firestore.rules                Security rules (only you can read/write your data)
css/theme.css                  ← ALL colors (light + dark) and corner roundness (--radius-*)
css/base.css                   Reset + typography
css/layout.css                 Sidebar, mobile tab bar, day panel / bottom sheet, toast
css/components.css             Buttons, cards, inputs, lists, dialog
js/app.js                      Entry: checks config, then loads main.js
js/main.js                     Wiring: login → setup wizard → app; theme toggle; offline banner
js/config/firebase-config.js   ← Your Firebase keys
js/core/                       firebase init, auth, db helpers, router, store, theme
js/utils/                      date, currency (₱), DOM helpers
js/features/<name>/
   *.service.js  → data only (Firestore / APIs)
   *.view.js     → UI only
   *.css         → that feature's styles
js/features/quotes/classics.js ← built-in quote library (add your own lines here)
```

**Rule of thumb:** if saving or loading breaks, check the `*.service.js` file. If something displays wrong, check the `*.view.js` or `*.css` file.

## 5. Daily Classic Line — how it works

1. Today's quote is saved in Firestore, so it stays the same all day on every device.
2. New quotes come from a **pool cached on your device** (refilled about once a month, 1 API call):
   - **QuoteSlate** (no key) — filtered to classical authors (`CLASSIC_AUTHOR_KEYS` in `quotes.service.js`)
   - **randomapi.dev** (no key, public-domain quotes) — backup if QuoteSlate fails
3. If both APIs fail, it uses `classics.js`, so the card always shows something, even offline.
4. If an API fails, the app waits 6 hours before trying it again.

To force a fresh pool: open DevTools → Application → Local Storage → delete the `quotes.*` keys.

## 6. Data layout (Firestore)

```
users/{uid}/settings/prefs        displayName, timezone, currency, weekStart, theme,
                                  defaultBudget, categories[{id,name,emoji,color}], onboarded
users/{uid}/budgets/{YYYY-MM}     { month, amount }
users/{uid}/diary/{YYYY-MM-DD}    { date, text }
users/{uid}/goals/{YYYY-MM-DD}    { date, dayGoals[{id,text,done}], hourly{"09":"..."} }
users/{uid}/events/{id}           { date, start, end, title, color, notes }
users/{uid}/expenses/{id}         { date, month, amount, categoryId, note }
users/{uid}/countdowns/{id}       { title, target, pinned }
users/{uid}/quoteDaily/{YYYY-MM-DD}  { date, text, author, work, source }
users/{uid}/quoteFavorites/{id}      { text, author, work, savedAt }
```

To **re-run the setup wizard**, delete the `settings/prefs` document in the Firestore console and reload the page.

## 7. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "Firebase config missing" | Paste your config into `js/config/firebase-config.js` |
| Blank page, nothing loads | Open the browser console (F12). Often a typo in the config or a wrong file path. |
| Google popup closes / "domain not authorized" | Add your `*.github.io` domain to **Authorized domains** |
| "Sign-in method is not enabled" | Enable Google / Email-Password in Authentication |
| "Missing or insufficient permissions" | Publish `firestore.rules` exactly as provided |
| Quote always says "from your classics library" | Both APIs failed or are blocked. Check the console for `[quotes]` warnings. The card still works. |
| Old version still showing after deploy | Hard refresh (Ctrl+Shift+R) or wait 1–2 minutes for Pages |
| Data not syncing on phone | Check for the offline banner. Changes sync automatically once you're back online. |
