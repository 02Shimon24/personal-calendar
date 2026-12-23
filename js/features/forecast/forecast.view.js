/* 📈 Month-end forecast + last 3 months. */
import { esc } from '../../utils/dom.js';
import { money } from '../../utils/currency.js';
import { currentMonthKey, addMonthsKey, monthLabel, todayISO } from '../../utils/date.js';
import { listExpensesByMonth, computeStats } from '../budget/budget.service.js';
import { getMonthBudget, categoryById } from '../settings/settings.service.js';
import { listTxByMonth } from '../savings/savings.service.js';
import { netSaved } from '../savings/savings.math.js';
import { listTemplates } from '../recurring/recurring.service.js';
import { statusIn } from '../recurring/recurring.math.js';
import { forecastMonth } from './forecast.math.js';

/** month = { expenses, budget, savedNet } for the current month; goals = savings goals. */
export async function renderForecast(el, month, goals) {
  const mk = currentMonthKey();
  const today = todayISO();
  let recurringDue = 0;
  try {
    const added = new Set(month.expenses.filter((x) => x.recurringId).map((x) => x.recurringId));
    recurringDue = (await listTemplates())
      .filter((t) => ['due', 'due-now'].includes(statusIn(t, mk, added, today)))
      .reduce((s, t) => s + Number(t.amount), 0);
  } catch (e) { console.error(e); }

  const f = forecastMonth({ ...month, mk, today, recurringDue });
  const good = f.result >= 0;

  // Last 3 months
  const past = [];
  for (let i = 1; i <= 3; i++) {
    const m = addMonthsKey(mk, -i);
    try {
      const [ex, b, tx] = await Promise.all([listExpensesByMonth(m), getMonthBudget(m), listTxByMonth(m)]);
      const saved = netSaved(tx, goals);
      const s = computeStats(ex, b, m, saved);
      past.push({ m, spent: s.spent, saved, top: s.byCat[0]?.cat || null, left: s.remaining, has: ex.length || tx.length });
    } catch (e) { console.error(e); }
  }

  el.innerHTML = `
    <div class="sec-head"><h3>📈 Month-end forecast</h3><span class="muted small">${f.daysLeft} day${f.daysLeft === 1 ? '' : 's'} left</span></div>
    <div class="fc-result ${good ? 'pos' : 'neg'}">${good ? 'On pace to end with' : 'On pace to go over by'} <strong>${money(Math.abs(f.result))}</strong></div>
    <p class="muted small">Projected spending ${money(f.projected)} = spent ${money(f.spent)} + ${money(f.avg)}/day × ${f.daysLeft}d${f.recurringDue ? ` + ${money(f.recurringDue)} recurring due` : ''}${month.savedNet ? ` · plus ${money(month.savedNet)} saved from budget` : ''}</p>
    ${past.some((p) => p.has) ? `
      <div class="fc-table" role="table">
        <div class="fc-row fc-h" role="row"><span>Month</span><span>Spent</span><span>Saved</span><span>Top category</span></div>
        ${past.map((p) => `
          <div class="fc-row" role="row"><span>${monthLabel(p.m)}</span><span>${money(p.spent)}</span><span>${money(p.saved)}</span>
            <span>${p.top ? `${esc(p.top.emoji)} ${esc(p.top.name)}` : '—'}</span></div>`).join('')}
      </div>` : '<p class="muted small" style="margin-top:8px">Past-month comparison appears once you have older data.</p>'}`;
}
