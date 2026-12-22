/* Pure recurring-expense logic (no Firebase) — easy to test. */
import { daysInMonth } from '../../utils/date.js';

/** Due date for a template in month mk (day 31 → last day of short months). */
export function dueDate(t, mk) {
  const day = Math.min(Number(t.day) || 1, daysInMonth(mk));
  return `${mk}-${String(day).padStart(2, '0')}`;
}

/** Does the template apply to month mk? */
export const appliesTo = (t, mk) =>
  mk >= t.startMonth && (!t.endMonth || mk <= t.endMonth) && !(t.skipMonths || []).includes(mk);

/** Status of a template in month mk: added | due | skipped | ended | not-started */
export function statusIn(t, mk, addedIds, today) {
  if ((t.skipMonths || []).includes(mk)) return 'skipped';
  if (mk < t.startMonth) return 'not-started';
  if (t.endMonth && mk > t.endMonth) return 'ended';
  if (addedIds.has(t.id)) return 'added';
  return dueDate(t, mk) > today ? 'due' : 'due-now';
}

export const expenseDocId = (templateId, mk) => `rec_${templateId}_${mk}`;
