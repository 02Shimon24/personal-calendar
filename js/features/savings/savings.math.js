/* Pure savings calculations (no Firebase) — easy to test. */
const r2 = (n) => Math.round(n * 100) / 100;

export const signed = (t) => (t.type === 'withdraw' ? -Number(t.amount || 0) : Number(t.amount || 0));
/** Balance of a list of transactions (deposits − withdrawals). */
export const balanceOf = (txs) => r2(txs.reduce((s, t) => s + signed(t), 0));

/** Does this goal deduct from the monthly budget? (default: yes, for older goals too) */
export const countsInBudget = (goal) => goal?.countsInBudget !== false;

/** Net saved in a month that counts against that month's budget.
    Pass `goals` to skip goals set to "Keep separate". */
export function netSaved(monthTxs, goals = null) {
  if (!goals) return balanceOf(monthTxs);
  const separate = new Set(goals.filter((g) => !countsInBudget(g)).map((g) => g.id));
  return balanceOf(monthTxs.filter((t) => !separate.has(t.goalId)));
}

export function monthsBetween(fromMk, toMk) {
  const [a, b] = fromMk.split('-').map(Number);
  const [c, d] = toMk.split('-').map(Number);
  return (c - a) * 12 + (d - b);
}

/** { pct, need, note, remaining } for a goal card. */
export function goalProgress(goal, balance, todayIso) {
  const target = Number(goal.target) || 0;
  const pct = target ? Math.min((balance / target) * 100, 100) : null;
  let need = null;
  let note = '';
  if (target && balance >= target) note = '🎉 Target reached';
  else if (target && goal.targetDate) {
    if (goal.targetDate < todayIso) note = 'Target date passed';
    else {
      const months = monthsBetween(todayIso.slice(0, 7), goal.targetDate.slice(0, 7)) + 1; // include this month
      need = r2((target - balance) / Math.max(months, 1));
    }
  }
  return { pct, need, note, remaining: target ? r2(Math.max(target - balance, 0)) : null };
}
