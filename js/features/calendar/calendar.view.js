/* Calendar page: Daily line + search/review + Month / Week / Day views. Clicking a date opens the Day panel. */
import { $, esc, toast } from '../../utils/dom.js';
import { money } from '../../utils/currency.js';
import {
  todayISO, monthGrid, weekDays, weekdayLabels, monthLabel, longDate, addDays, addMonthsKey,
  parseISO, weekdayShort, formatTime,
} from '../../utils/date.js';
import { state, on } from '../../core/store.js';
import { listDiaryRange } from '../diary/diary.service.js';
import { listGoalsRange, hasGoals } from '../goals/goals.service.js';
import { listEventsRange } from '../events/events.service.js';
import { listExpensesRange } from '../budget/budget.service.js';
import { openDayPanel, renderDayContent } from '../dayPanel/dayPanel.view.js';
import { mountQuoteCard } from '../quotes/quotes.view.js';
import { mountDiarySearch } from '../search/search.view.js';

/** Builds { 'YYYY-MM-DD': { diary, goals, events:[], spent } } for a date range. */
async function loadMarkers(start, end) {
  const map = {};
  const get = (d) => (map[d] ??= { diary: false, goals: false, events: [], spent: 0 });
  const [diary, goals, events, expenses] = await Promise.all([
    listDiaryRange(start, end), listGoalsRange(start, end), listEventsRange(start, end), listExpensesRange(start, end),
  ]);
  diary.forEach((d) => { if (d.text?.trim()) get(d.date).diary = true; });
  goals.forEach((g) => { if (hasGoals(g)) get(g.date).goals = true; });
  events.forEach((e) => get(e.date).events.push(e));
  expenses.forEach((x) => { get(x.date).spent += Number(x.amount) || 0; });
  return map;
}
const EMPTY = { diary: false, goals: false, events: [], spent: 0 };

const dotsHTML = (m) =>
  `${m.diary ? '<i class="dot diary"></i>' : ''}${m.goals ? '<i class="dot goals"></i>' : ''}${m.events.length ? '<i class="dot events"></i>' : ''}${m.spent ? '<i class="dot spent"></i>' : ''}`;

export async function renderCalendar(container) {
  const weekStart = state.prefs?.weekStart || 'Mon';
  let token = 0;
  let dayCleanup = null;

  container.innerHTML = `
    <div class="quote-mount"></div>
    <div class="cal-tools">
      <div class="search-mount" style="flex:1;min-width:200px;max-width:420px"></div>
      <a class="btn ghost small review-link" href="#review">📊 Month review</a>
    </div>
    <div class="page-head cal-head">
      <div><h1 class="cal-title"></h1></div>
      <div class="cal-controls">
        <div class="seg" role="group" aria-label="Calendar view">
          ${['month', 'week', 'day'].map((m) => `<button type="button" data-mode="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}
        </div>
        <div class="nav-btns">
          <button type="button" class="icon-btn" data-nav="-1" aria-label="Previous">‹</button>
          <button type="button" class="btn ghost small" data-nav="0">Today</button>
          <button type="button" class="icon-btn" data-nav="1" aria-label="Next">›</button>
        </div>
      </div>
    </div>
    <div class="cal-body"></div>`;

  const stopQuote = mountQuoteCard($('.quote-mount', container)); // Daily Classic Line
  const stopSearch = mountDiarySearch($('.search-mount', container));
  const body = $('.cal-body', container);
  const title = $('.cal-title', container);
  const reviewLink = $('.review-link', container);

  async function draw() {
    const my = ++token;
    dayCleanup?.(); dayCleanup = null;
    reviewLink.href = `#review/${state.calendarMode === 'month' ? state.viewMonth : state.selectedDate.slice(0, 7)}`;
    container.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.calendarMode));
    try {
      if (state.calendarMode === 'month') await drawMonth(my);
      else if (state.calendarMode === 'week') await drawWeek(my);
      else await drawDay(my);
    } catch (e) {
      console.error(e);
      if (my === token) toast('Could not load calendar data', 'error');
    }
  }

  async function drawMonth(my) {
    const mk = state.viewMonth;
    title.textContent = monthLabel(mk);
    const days = monthGrid(mk, weekStart);
    const render = (markers) => {
      const today = todayISO();
      body.innerHTML = `
        <div class="cal-grid">
          ${weekdayLabels(weekStart).map((w) => `<div class="cal-weekday">${w}</div>`).join('')}
          ${days.map((d) => {
            const m = markers[d] || EMPTY;
            const cls = [d.slice(0, 7) !== mk && 'out', d === today && 'today', d === state.selectedDate && 'selected'].filter(Boolean).join(' ');
            return `
              <button type="button" class="cal-cell ${cls}" data-date="${d}" aria-label="${esc(longDate(d))}">
                <span class="cal-num">${Number(d.slice(8))}</span>
                <span class="cal-chips">
                  ${m.events.slice(0, 2).map((e) => `<span class="cal-chip" style="--c:${esc(e.color)}">${esc(e.title)}</span>`).join('')}
                  ${m.events.length > 2 ? `<span class="cal-more">+${m.events.length - 2} more</span>` : ''}
                </span>
                <span class="cal-foot"><span class="cal-dots">${dotsHTML(m)}</span>${m.spent ? `<span class="cal-spent">${money(m.spent)}</span>` : ''}</span>
              </button>`;
          }).join('')}
        </div>
        <div class="cal-legend">
          <span><i class="dot diary"></i>Diary</span><span><i class="dot goals"></i>Goals</span>
          <span><i class="dot events"></i>Events</span><span><i class="dot spent"></i>Expenses</span>
        </div>`;
    };
    render({}); // draw grid instantly, then add markers
    const markers = await loadMarkers(days[0], days[41]);
    if (my === token) render(markers);
  }

  async function drawWeek(my) {
    const days = weekDays(state.selectedDate, weekStart);
    const a = parseISO(days[0]), b = parseISO(days[6]);
    title.textContent = `${a.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${b.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    const render = (markers) => {
      const today = todayISO();
      body.innerHTML = `<div class="week-grid">${days.map((d) => {
        const m = markers[d] || EMPTY;
        return `
          <button type="button" class="week-col ${d === today ? 'today' : ''}" data-date="${d}" aria-label="${esc(longDate(d))}">
            <div class="week-head"><div class="week-day">${weekdayShort(d)}</div><div class="week-num">${Number(d.slice(8))}</div></div>
            <div class="week-body">
              ${m.events.map((e) => `<div class="week-ev" style="--c:${esc(e.color)}">${esc(e.title)}${e.start ? `<small>${formatTime(e.start)}</small>` : ''}</div>`).join('')}
            </div>
            <div class="week-meta">
              ${m.diary ? '<span>📝 Diary</span>' : ''}${m.goals ? '<span>🎯 Goals</span>' : ''}${m.spent ? `<span>💸 ${money(m.spent)}</span>` : ''}
            </div>
          </button>`;
      }).join('')}</div>`;
    };
    render({});
    const markers = await loadMarkers(days[0], days[6]);
    if (my === token) render(markers);
  }

  async function drawDay(my) {
    const d = state.selectedDate;
    title.textContent = longDate(d);
    body.innerHTML = `<div class="day-view"></div>`;
    const c = await renderDayContent($('.day-view', body), d);
    if (my === token) dayCleanup = c; else c?.();
  }

  container.querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b || b.dataset.mode === state.calendarMode) return;
    state.calendarMode = b.dataset.mode;
    if (state.calendarMode === 'month') state.viewMonth = state.selectedDate.slice(0, 7);
    draw();
  });

  container.querySelector('.nav-btns').addEventListener('click', (e) => {
    const b = e.target.closest('[data-nav]');
    if (!b) return;
    const n = Number(b.dataset.nav);
    const mode = state.calendarMode;
    if (n === 0) { state.selectedDate = todayISO(); state.viewMonth = state.selectedDate.slice(0, 7); }
    else if (mode === 'month') state.viewMonth = addMonthsKey(state.viewMonth, n);
    else { state.selectedDate = addDays(state.selectedDate, mode === 'week' ? 7 * n : n); state.viewMonth = state.selectedDate.slice(0, 7); }
    draw();
  });

  body.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-date]');
    if (!cell) return;
    state.selectedDate = cell.dataset.date;
    container.querySelectorAll('.cal-cell.selected').forEach((c) => c.classList.remove('selected'));
    cell.classList.add('selected');
    openDayPanel(cell.dataset.date);
  });

  const off = on('data-changed', () => { if (state.calendarMode !== 'day') draw(); });

  await draw();
  return () => { off(); stopQuote?.(); stopSearch?.(); dayCleanup?.(); token++; };
}
