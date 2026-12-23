/* Pure month-end forecast. */
import { daysInMonth } from '../../utils/date.js';
const r2 = (n) => Math.round(n * 100) / 100;

/** Forecast for the CURRENT month.
    Recurring expenses are excluded from the daily average (they don't repeat daily),
    and recurring still due this month are added explicitly. */
export function forecastMonth({ expenses, budget, savedNet = 0, mk, today, recurringDue = 0 }) {
  const dim = daysInMonth(mk);
  const day = Number(today.slice(8));
  const spent = expenses.reduce((s, x) => s + Number(x.amount || 0), 0);
  const daily = expenses.filter((x) => !x.recurringId).reduce((s, x) => s + Number(x.amount || 0), 0);
  const avg = day ? daily / day : 0;
  const daysLeft = dim - day;
  const projected = r2(spent + avg * daysLeft + recurringDue);
  return { spent: r2(spent), avg: r2(avg), daysLeft, recurringDue: r2(recurringDue), projected, result: r2(budget - projected - savedNet) };
}
