/* Date helpers. Dates are stored as 'YYYY-MM-DD' strings in LOCAL time. */
const pad = (n) => String(n).padStart(2, '0');

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayISO = () => toISO(new Date());
export const currentMonthKey = () => todayISO().slice(0, 7);

export function addDays(iso, n) { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
export function addMonthsKey(mk, n) {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export const daysInMonth = (mk) => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };

export const monthLabel = (mk) => { const [y, m] = mk.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
export const longDate = (iso) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const shortDate = (iso) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
export const weekdayShort = (iso) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'short' });

export function weekStartOf(iso, weekStart = 'Mon') {
  const d = parseISO(iso);
  const offset = weekStart === 'Mon' ? (d.getDay() + 6) % 7 : d.getDay();
  d.setDate(d.getDate() - offset);
  return toISO(d);
}
/** 42 dates (6 weeks) covering the month grid. */
export const monthGrid = (mk, weekStart) => {
  const start = weekStartOf(`${mk}-01`, weekStart);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};
export const weekDays = (iso, weekStart) => {
  const start = weekStartOf(iso, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};
export function weekdayLabels(weekStart = 'Mon') {
  const base = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return weekStart === 'Mon' ? [...base.slice(1), base[0]] : base;
}
export function formatTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
