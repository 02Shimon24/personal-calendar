/* Expenses: users/{uid}/expenses/{id} = { date, month, amount, categoryId, note, recurringId? } */
import { addItem, updateItem, removeOne, list } from '../../core/db.js';
import { categoryById } from '../settings/settings.service.js';
import { currentMonthKey, todayISO, daysInMonth } from '../../utils/date.js';

export const listExpensesByMonth = (mk) => list('expenses', ['month', '==', mk]);
export const listExpensesByDate = (date) => list('expenses', ['date', '==', date]);
export const listExpensesRange = (start, end) => list('expenses', ['date', '>=', start], ['date', '<=', end]);
export const addExpense = (x) => addItem('expenses', { ...x, month: x.date.slice(0, 7) });
export const updateExpense = (id, x) => updateItem('expenses', id, x.date ? { ...x, month: x.date.slice(0, 7) } : x);
export const removeExpense = (id) => removeOne(`expenses/${id}`);

/** Move expenses from deleted categories to another category (default "others"). */
export async function reassignCategory(fromIds, to = 'others') {
  for (const id of fromIds) {
    const items = await list('expenses', ['categoryId', '==', id]);
    await Promise.all(items.map((x) => updateItem('expenses', x.id, { categoryId: to })));
  }
}

const sum = (arr) => Math.round(arr.reduce((t, x) => t + (Number(x.amount) || 0), 0) * 100) / 100;
const r2 = (n) => Math.round(n * 100) / 100;

/** All budget numbers for a month.
    savedNet = deposits − withdrawals this month (counts against the budget). */
export function computeStats(expenses, budget, mk, savedNet = 0) {
  const spent = sum(expenses);
  const dim = daysInMonth(mk);
  const cur = currentMonthKey();
  const today = todayISO();
  let elapsed, daysLeft;
  if (mk < cur) { elapsed = dim; daysLeft = 0; }
  else if (mk > cur) { elapsed = 0; daysLeft = dim; }
  else { const d = Number(today.slice(8)); elapsed = d; daysLeft = dim - d + 1; }

  const used = r2(spent + savedNet);
  const remaining = r2(budget - used);
  const byCatMap = {};
  for (const x of expenses) {
    const c = categoryById(x.categoryId);
    (byCatMap[c.id] ??= { cat: c, total: 0, count: 0 });
    byCatMap[c.id].total += Number(x.amount) || 0;
    byCatMap[c.id].count++;
  }
  return {
    spent, savedNet: r2(savedNet), used, remaining, budget,
    spentToday: mk === cur ? sum(expenses.filter((x) => x.date === today)) : null,
    dailyAvg: elapsed ? spent / elapsed : 0,
    safePerDay: daysLeft ? Math.max(remaining, 0) / daysLeft : null,
    daysLeft,
    pctRaw: budget ? (used / budget) * 100 : 0,
    pct: budget ? Math.min(Math.max((used / budget) * 100, 0), 100) : 0,
    byCat: Object.values(byCatMap).sort((a, b) => b.total - a.total),
  };
}
