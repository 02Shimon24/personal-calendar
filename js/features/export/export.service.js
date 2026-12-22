/* 💾 Export: full JSON backup + CSV files (Settings page). */
import { list } from '../../core/db.js';
import { categoryById } from '../settings/settings.service.js';

const COLLECTIONS = [
  'settings', 'budgets', 'expenses', 'recurring', 'savingsGoals', 'savingsTx',
  'diary', 'goals', 'events', 'countdowns', 'quoteDaily', 'quoteFavorites',
];

/** Full backup as pretty JSON (Firestore timestamps → ISO strings). */
export async function buildBackup(email) {
  const out = { app: 'My Planner', version: 1, exportedAt: new Date().toISOString(), account: email || '', data: {} };
  for (const c of COLLECTIONS) {
    try { out.data[c] = await list(c); } catch (e) { out.data[c] = { error: String(e?.message || e) }; }
  }
  return JSON.stringify(out, function (key, value) {
    const raw = this[key];
    return raw && typeof raw.toDate === 'function' ? raw.toDate().toISOString() : value;
  }, 2);
}

/** CSV cell: escapes quotes/commas and blocks spreadsheet formula injection (=, +, -, @). */
export function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCSV = (header, rows) => [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');

export async function expensesCSV() {
  const xs = (await list('expenses')).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return toCSV(['Date', 'Amount', 'Category', 'Note', 'Recurring'],
    xs.map((x) => [x.date, x.amount, categoryById(x.categoryId).name, x.note || '', x.recurringId ? 'yes' : '']));
}

export async function savingsCSV() {
  const [goals, txs] = await Promise.all([list('savingsGoals'), list('savingsTx')]);
  const name = Object.fromEntries(goals.map((g) => [g.id, g.name]));
  return toCSV(['Date', 'Goal', 'Type', 'Amount', 'Note'],
    txs.sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .map((t) => [t.date, name[t.goalId] || '(deleted goal)', t.type, t.amount, t.note || '']));
}

/** Triggers a file download in the browser. */
export function download(filename, text, mime) {
  const bom = mime.startsWith('text/csv') ? '\ufeff' : ''; // BOM so Excel reads ₱ correctly
  const url = URL.createObjectURL(new Blob([bom + text], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
