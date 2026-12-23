/* Pure grouping for the spending breakdown: category → item (note) → amount.
   No DOM / Firebase here, so it's easy to test and change. */

const r2 = (n) => Math.round(n * 100) / 100;
const pct = (part, whole) => (whole > 0 ? (part / whole) * 100 : 0);

/** "  Lunch " and "lunch" count as the same item. */
export const noteKey = (note) => String(note || '').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * @param expenses  [{ amount, categoryId, note }]
 * @param catOf     (categoryId) => { id, name, emoji, color }  (e.g. categoryById)
 * @returns { total, count, cats:[{ cat, total, count, pct, items:[{ label, blank, total, count, pct }] }] }
 */
export function buildBreakdown(expenses, catOf) {
  const cats = new Map();
  let total = 0;
  for (const x of expenses || []) {
    const amt = Number(x.amount) || 0;
    if (amt <= 0) continue;
    const cat = catOf(x.categoryId);
    if (!cats.has(cat.id)) cats.set(cat.id, { cat, total: 0, count: 0, items: new Map() });
    const g = cats.get(cat.id);
    const key = noteKey(x.note);
    if (!g.items.has(key)) g.items.set(key, { label: key ? String(x.note).trim().replace(/\s+/g, ' ') : '(no note)', blank: !key, total: 0, count: 0 });
    const it = g.items.get(key);
    it.total += amt; it.count++;
    g.total += amt; g.count++;
    total += amt;
  }
  const out = [...cats.values()].map((g) => ({
    cat: g.cat,
    total: r2(g.total),
    count: g.count,
    pct: pct(g.total, total),
    items: [...g.items.values()]
      .map((it) => ({ ...it, total: r2(it.total), pct: pct(it.total, g.total) }))
      .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label)),
  })).sort((a, b) => b.total - a.total || a.cat.name.localeCompare(b.cat.name));
  return { total: r2(total), count: out.reduce((t, c) => t + c.count, 0), cats: out };
}

/** Whole-number % for labels; shows "<1%" instead of "0%" for tiny shares. */
export const pctLabel = (p) => (p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`);

/** "2026-12" ± n months → "2027-01" */
export function shiftMonth(mk, n) {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(mk) {
  const [y, m] = mk.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}
