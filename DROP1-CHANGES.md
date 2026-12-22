# Drop 1 — Savings · Recurring · Rules · Export

## Files
NEW:     js/features/savings/{savings.math.js, savings.service.js, savings.view.js}
NEW:     js/features/recurring/{recurring.math.js, recurring.service.js, recurring.view.js}
NEW:     js/features/export/export.service.js
CHANGED: firestore.rules · js/main.js · js/features/budget/{budget.service.js, budget.view.js, budget.css}
         js/features/settings/settings.view.js

## After uploading: publish the new rules
Firebase console → Firestore → Rules → paste firestore.rules → Publish

## Live test checklist
[ ] Budget page loads; Savings + Recurring sections visible
[ ] Create goal "Abroad" (target 150000, date next year) → shows "Need ₱X/month"
[ ] Deposit 2000 → "Saved this month" = 2000, Remaining drops by 2000
[ ] Withdraw 500 → Remaining goes up by 500; withdrawing more than balance is blocked
[ ] History → edit a deposit, delete a withdrawal
[ ] Delete a goal with history → "Move history" and "Delete goal + history" both work
[ ] Add recurring with day = today or earlier → appears in History with 🔁
[ ] Add recurring with a later day → shows in "Still due", NOT in History
[ ] Delete a 🔁 expense → "Only this month" (stays gone after reload) / "This month on"
[ ] Settings → Export JSON / Expenses CSV / Savings CSV download and open
[ ] Rules: everything above saves without "permission" errors (F12 console)
