/* Settings data: users/{uid}/settings/prefs and users/{uid}/budgets/{YYYY-MM} */
import { getOne, setOne } from '../../core/db.js';
import { state } from '../../core/store.js';

export const DEFAULT_CATEGORIES = [
  { id: 'food', name: 'Food', emoji: '🍜', color: '#D9A066' },
  { id: 'transport', name: 'Transport', emoji: '🚌', color: '#7A9E9F' },
  { id: 'bills', name: 'Bills', emoji: '🧾', color: '#B5838D' },
  { id: 'shopping', name: 'Shopping', emoji: '🛍️', color: '#C9AB80' },
  { id: 'health', name: 'Health', emoji: '💊', color: '#8DAA91' },
  { id: 'leisure', name: 'Leisure', emoji: '🎮', color: '#9A8FBF' },
  { id: 'others', name: 'Others', emoji: '📦', color: '#A8A29A' },
];
const OTHERS = DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1];

export const getPrefs = () => getOne('settings/prefs');
export const savePrefs = (prefs) => setOne('settings/prefs', prefs);

export const getCategories = () => state.prefs?.categories?.length ? state.prefs.categories : DEFAULT_CATEGORIES;
export function categoryById(id) {
  const cats = getCategories();
  return cats.find((c) => c.id === id) || cats.find((c) => c.id === 'others') || OTHERS;
}

/** Budget for a month; falls back to the default budget from setup. */
export async function getMonthBudget(mk) {
  const doc = await getOne(`budgets/${mk}`);
  return doc?.amount ?? state.prefs?.defaultBudget ?? 0;
}
export const setMonthBudget = (mk, amount) => setOne(`budgets/${mk}`, { month: mk, amount });

/* ---------- Category limits (stored as a list so removed limits really disappear) ---------- */
/** → { categoryId: amount } */
export const getLimits = () =>
  Object.fromEntries((state.prefs?.categoryLimits || []).map((l) => [l.categoryId, l.amount]));
/** limits: { categoryId: amount } (missing/0 = no limit) */
export async function saveLimits(limits) {
  const list = Object.entries(limits).filter(([, a]) => a > 0).map(([categoryId, amount]) => ({ categoryId, amount }));
  await savePrefs({ categoryLimits: list });
  state.prefs = { ...state.prefs, categoryLimits: list };
}
