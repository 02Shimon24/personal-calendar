/* Recurring expenses: users/{uid}/recurring/{id}
   = { name, amount, categoryId, day(1-31), startMonth, endMonth|null, skipMonths[] }
   Generated expenses use the fixed id rec_{templateId}_{YYYY-MM}, so they're never duplicated. */
import { getOne, setOne, addItem, updateItem, removeOne, list } from '../../core/db.js';
import { currentMonthKey, todayISO, addMonthsKey } from '../../utils/date.js';
import { appliesTo, dueDate, expenseDocId } from './recurring.math.js';

export const listTemplates = async () =>
  (await list('recurring')).sort((a, b) => (a.day - b.day) || String(a.name).localeCompare(String(b.name)));
export const getTemplate = (id) => getOne(`recurring/${id}`);
export const addTemplate = (t) => addItem('recurring', { skipMonths: [], endMonth: null, ...t });
export const updateTemplate = (id, t) => updateItem('recurring', id, t);
export const removeTemplate = (id) => removeOne(`recurring/${id}`);

/** Adds due recurring expenses for month mk (only on/after their day, never early). Returns how many were added. */
export async function ensureRecurring(mk = currentMonthKey()) {
  if (mk > currentMonthKey()) return 0;
  const [templates, existing] = await Promise.all([listTemplates(), list('expenses', ['month', '==', mk])]);
  const have = new Set(existing.filter((x) => x.recurringId).map((x) => x.recurringId));
  const today = todayISO();
  let added = 0;
  for (const t of templates) {
    if (!appliesTo(t, mk) || have.has(t.id)) continue;
    const date = dueDate(t, mk);
    if (date > today) continue;
    const docId = expenseDocId(t.id, mk);
    if (await getOne(`expenses/${docId}`)) continue; // exists (e.g. date was edited to another month)
    await setOne(`expenses/${docId}`, {
      date, month: mk, amount: t.amount, categoryId: t.categoryId, note: t.name, recurringId: t.id,
    }, false);
    added++;
  }
  return added;
}

/** "Only this month": skip month mk and remove its expense. */
export async function skipMonth(expense) {
  const t = await getTemplate(expense.recurringId);
  if (t) await updateTemplate(t.id, { skipMonths: [...new Set([...(t.skipMonths || []), expense.month])] });
  await removeOne(`expenses/${expense.id}`);
}

/** "Stop from this month on": end the template before this month and remove this month's expense. */
export async function stopFrom(expense) {
  const t = await getTemplate(expense.recurringId);
  if (t) await updateTemplate(t.id, { endMonth: addMonthsKey(expense.month, -1) });
  await removeOne(`expenses/${expense.id}`);
}
