/* Pure "Can I afford this?" + cooldown logic. */
const r2 = (n) => Math.round(n * 100) / 100;

/** Budget verdict for buying `price` this month. */
export function budgetVerdict(price, remaining, daysLeft) {
  const d = Math.max(daysLeft, 1);
  const safeBefore = Math.max(remaining, 0) / d;
  const after = r2(remaining - price);
  const safeAfter = Math.max(after, 0) / d;
  let level = 'fine';
  if (after < 0) level = 'over';
  else if (safeBefore > 0 && safeAfter < safeBefore * 0.5) level = 'tight';
  return { level, remainingAfter: after, safeBefore: r2(safeBefore), safeAfter: r2(safeAfter) };
}

/** Paying from a savings goal: balance after + delay in weeks at `monthlyRate`. */
export function goalVerdict(price, balance, monthlyRate) {
  const after = r2(balance - price);
  const level = after < 0 ? 'over' : 'fine';
  const delayWeeks = monthlyRate > 0 ? Math.round((price / monthlyRate) * 4.345 * 10) / 10 : null;
  return { level, balanceAfter: after, delayWeeks };
}

/** Average monthly net deposit of a goal (for delay estimates). */
export function monthlyRate(txs, todayIso) {
  if (!txs.length) return 0;
  const first = txs.map((t) => t.date).sort()[0];
  const [y1, m1] = first.split('-').map(Number);
  const [y2, m2] = todayIso.split('-').map(Number);
  const months = Math.max((y2 - y1) * 12 + (m2 - m1) + 1, 1);
  const net = txs.reduce((s, t) => s + (t.type === 'withdraw' ? -t.amount : t.amount), 0);
  return net > 0 ? net / months : 0;
}

export const readyAt = (item) => Number(item.addedAt || 0) + Number(item.cooldownHours || 0) * 3600e3;
export const isReady = (item, now = Date.now()) => now >= readyAt(item);
export function timeLeft(item, now = Date.now()) {
  const ms = Math.max(readyAt(item) - now, 0);
  const h = Math.floor(ms / 3600e3);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : h >= 1 ? `${h}h` : `${Math.ceil(ms / 60e3)}m`;
}
