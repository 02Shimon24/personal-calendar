/* Pure category-limit logic. */
import { todayISO, daysInMonth } from '../../utils/date.js';

/** Share of month passed (0–1): past months 1, future 0, current = day/days. */
export function monthProgress(mk, today = todayISO()) {
  const cur = today.slice(0, 7);
  if (mk < cur) return 1;
  if (mk > cur) return 0;
  return Number(today.slice(8)) / daysInMonth(mk);
}

/** { pct, level: ok|warn|over|none, ahead } */
export function limitStatus(spent, limit, monthPct) {
  if (!limit) return { pct: null, level: 'none', ahead: false };
  const pct = (spent / limit) * 100;
  const level = pct > 100 ? 'over' : pct >= 80 ? 'warn' : 'ok';
  // "ahead of pace": used share of limit is >10 points ahead of share of month passed
  const ahead = level !== 'over' && monthPct < 1 && pct / 100 > monthPct + 0.1;
  return { pct, level, ahead };
}
