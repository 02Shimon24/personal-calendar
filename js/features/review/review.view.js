/* 📊 Monthly review — #review/YYYY-MM */
import { $, esc } from '../../utils/dom.js';
import { money } from '../../utils/currency.js';
import { currentMonthKey, addMonthsKey, monthLabel, daysInMonth } from '../../utils/date.js';
import { list } from '../../core/db.js';
import { listExpensesByMonth, computeStats } from '../budget/budget.service.js';
import { getMonthBudget } from '../settings/settings.service.js';
import { listTxByMonth, listGoals } from '../savings/savings.service.js';
import { netSaved, balanceOf } from '../savings/savings.math.js';
import { listDiaryRange } from '../diary/diary.service.js';
import { listGoalsRange } from '../goals/goals.service.js';
import { listEventsRange } from '../events/events.service.js';

const isMonth = (v) => /^\d{4}-\d{2}$/.test(v || '');

export async function renderReview(container, param) {
  const mk = isMonth(param) ? param : currentMonthKey();
  const prev = addMonthsKey(mk, -1);
  const start = `${mk}-01`;
  const end = `${mk}-${String(daysInMonth(mk)).padStart(2, '0')}`;

  container.innerHTML = `
    <div class="page-head">
      <h1>📊 ${monthLabel(mk)} review</h1>
      <div class="month-switch">
        <a class="icon-btn" href="#review/${prev}" aria-label="Previous month">‹</a>
        <a class="btn ghost small" href="#calendar">Back to calendar</a>
        ${mk < currentMonthKey() ? `<a class="icon-btn" href="#review/${addMonthsKey(mk, 1)}" aria-label="Next month">›</a>` : ''}
      </div>
    </div>
    <div class="rv-grid"><div class="card empty">Loading…</div></div>`;

  const safe = (p, fallback) => p.catch((e) => { console.error(e); return fallback; });
  const [ex, exPrev, budget, tx, goals, diary, dayGoals, events, sessions, books, favs] = await Promise.all([
    safe(listExpensesByMonth(mk), []), safe(listExpensesByMonth(prev), []), safe(getMonthBudget(mk), 0),
    safe(listTxByMonth(mk), []), safe(listGoals(), []), safe(listDiaryRange(start, end), []),
    safe(listGoalsRange(start, end), []), safe(listEventsRange(start, end), []),
    safe(list('readingSessions', ['month', '==', mk]), []), safe(list('books'), []), safe(list('quoteFavorites'), []),
  ]);

  const saved = netSaved(tx, goals);
  const s = computeStats(ex, budget, mk, saved);
  const prevSpent = exPrev.reduce((t, x) => t + Number(x.amount || 0), 0);
  const delta = s.spent - prevSpent;

  const allGoals = dayGoals.flatMap((g) => g.dayGoals || []);
  const doneGoals = allGoals.filter((g) => g.done).length;
  const diaryDays = diary.filter((d) => d.text?.trim()).length;
  const pages = sessions.reduce((t, x) => t + (Number(x.pages) || 0), 0);
  const finished = books.filter((b) => b.finishedDate && b.finishedDate.startsWith(mk));
  const monthStart = new Date(Number(mk.slice(0, 4)), Number(mk.slice(5)) - 1, 1).getTime();
  const monthEnd = new Date(Number(mk.slice(0, 4)), Number(mk.slice(5)), 1).getTime();
  const fav = favs.filter((f) => f.savedAt >= monthStart && f.savedAt < monthEnd).sort((a, b) => b.savedAt - a.savedAt)[0];

  const byGoal = goals.map((g) => ({ g, net: balanceOf(tx.filter((t) => t.goalId === g.id)) })).filter((x) => x.net);

  $('.rv-grid', container).innerHTML = `
    <section class="card">
      <h3>💸 Money</h3>
      <div class="rv-big ${s.remaining < 0 ? 'neg' : ''}">${money(s.remaining)} <span class="muted small">${s.remaining < 0 ? 'over budget' : 'left'}</span></div>
      <div class="rv-list">
        <div><span>Budget</span><span>${money(budget)}</span></div>
        <div><span>Spent</span><span>${money(s.spent)}</span></div>
        <div><span>Saved (from budget)</span><span>${money(saved)}</span></div>
        <div><span>vs ${monthLabel(prev)}</span><span class="rv-delta ${delta > 0 ? 'up' : 'down'}">${prevSpent ? `${delta > 0 ? '▲' : '▼'} ${money(Math.abs(delta))}` : '—'}</span></div>
      </div>
      ${s.byCat.length ? `<p class="muted small" style="margin-top:12px">Top categories</p><div class="rv-list">
        ${s.byCat.slice(0, 3).map((b) => `<div><span>${esc(b.cat.emoji)} ${esc(b.cat.name)}</span><span>${money(b.total)}</span></div>`).join('')}</div>` : ''}
    </section>
    <section class="card">
      <h3>💰 Savings</h3>
      <div class="rv-big">${money(balanceOf(tx))} <span class="muted small">net this month</span></div>
      <div class="rv-list">${byGoal.length ? byGoal.map(({ g, net }) => `<div><span>${esc(g.emoji || '💰')} ${esc(g.name)}</span><span>${money(net)}</span></div>`).join('') : '<div class="muted">No savings activity.</div>'}</div>
    </section>
    <section class="card">
      <h3>🗓️ Habits</h3>
      <div class="rv-list">
        <div><span>📝 Diary days</span><span>${diaryDays} / ${daysInMonth(mk)}</span></div>
        <div><span>🎯 Goals done</span><span>${allGoals.length ? `${doneGoals} / ${allGoals.length} (${Math.round((doneGoals / allGoals.length) * 100)}%)` : '—'}</span></div>
        <div><span>📌 Events</span><span>${events.length}</span></div>
      </div>
    </section>
    <section class="card">
      <h3>📚 Reading</h3>
      <div class="rv-big">${pages} <span class="muted small">pages</span></div>
      <div class="rv-list">${finished.length ? finished.map((b) => `<div><span>✅ ${esc(b.title)}</span><span class="muted">${esc(b.author || '')}</span></div>`).join('') : '<div class="muted">No books finished this month.</div>'}</div>
    </section>
    ${fav ? `<section class="card"><h3>📜 Line of the month</h3><p class="rv-quote">“${esc(fav.text)}”</p><p class="muted small" style="margin-top:6px">— ${esc(fav.author)}${fav.work ? `, ${esc(fav.work)}` : ''}</p></section>` : ''}`;
}
