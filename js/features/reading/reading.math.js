/* Pure reading calculations. */
const DAY = 864e5;
const toDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

/** Days from today to target, counting today (min 1). Negative → overdue. */
export function daysUntil(targetIso, todayIso) {
  return Math.round((toDate(targetIso) - toDate(todayIso)) / DAY) + 1;
}

/** { pct, left, perDay, overdue } for a book. */
export function bookProgress(book, todayIso) {
  const total = Number(book.totalPages) || 0;
  const cur = Math.min(Number(book.currentPage) || 0, total);
  const pct = total ? (cur / total) * 100 : 0;
  const left = Math.max(total - cur, 0);
  let perDay = null;
  let overdue = false;
  if (book.targetDate && left > 0 && book.status === 'reading') {
    const days = daysUntil(book.targetDate, todayIso);
    if (days < 1) overdue = true;
    else perDay = Math.ceil(left / days);
  }
  return { pct, left, perDay, overdue };
}

/** Current page after sessions change = highest "up to page" logged (0 if none). */
export const pageFromSessions = (sessions) => sessions.reduce((m, s) => Math.max(m, Number(s.toPage) || 0), 0);
