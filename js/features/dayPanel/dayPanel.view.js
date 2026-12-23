/* Day panel: side panel (desktop) / bottom sheet (mobile).
   renderDayContent() is also reused by the calendar's Day view. */
import { $ } from '../../utils/dom.js';
import { longDate, todayISO } from '../../utils/date.js';
import { state, emit } from '../../core/store.js';
import { renderDiary } from '../diary/diary.view.js';
import { renderGoals } from '../goals/goals.view.js';
import { renderEvents } from '../events/events.view.js';
import { renderDayExpenses } from '../budget/budget.view.js';
import { renderDayReading } from '../reading/reading.view.js';

let panel = null;
let backdrop = null;
let cleanup = null;

export function initDayPanel() {
  if (panel) return;
  panel = $('#day-panel');
  backdrop = $('#panel-backdrop');
  backdrop.addEventListener('click', () => closeDayPanel());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open') && !document.querySelector('dialog[open]')) closeDayPanel();
  });
}

/** Renders all sections into a container. Returns a cleanup (saves pending edits). */
export async function renderDayContent(container, date) {
  container.innerHTML = `
    <section class="day-sec" data-sec="diary"></section>
    <section class="day-sec" data-sec="goals"></section>
    <section class="day-sec" data-sec="events"></section>
    <section class="day-sec" data-sec="expenses"></section>
    <section class="day-sec" data-sec="reading"></section>`;
  const sec = (n) => container.querySelector(`[data-sec="${n}"]`);
  const results = await Promise.allSettled([
    renderDiary(sec('diary'), date),
    renderGoals(sec('goals'), date),
    renderEvents(sec('events'), date),
    renderDayExpenses(sec('expenses'), date),
    renderDayReading(sec('reading'), date),
  ]);
  results.forEach((r) => r.status === 'rejected' && console.error(r.reason));
  const fns = results.map((r) => r.value).filter((fn) => typeof fn === 'function');
  return () => fns.forEach((fn) => fn());
}

export async function openDayPanel(date) {
  if (!panel) initDayPanel();
  cleanup?.(); cleanup = null;
  state.selectedDate = date;
  panel.innerHTML = `
    <div class="panel-head">
      <div class="grabber"></div>
      <div>
        <p class="muted small">${date === todayISO() ? 'Today' : '&nbsp;'}</p>
        <h2>${longDate(date)}</h2>
      </div>
      <button type="button" class="icon-btn panel-close" aria-label="Close">✕</button>
    </div>
    <div class="panel-body"></div>`;
  $('.panel-close', panel).addEventListener('click', () => closeDayPanel());
  panel.classList.add('open');
  backdrop.classList.add('open');
  document.body.classList.add('no-scroll');
  cleanup = await renderDayContent($('.panel-body', panel), date);
  $('.panel-close', panel)?.focus({ preventScroll: true });
}

export function closeDayPanel(silent = false) {
  if (!panel) return;
  const wasOpen = panel.classList.contains('open');
  cleanup?.(); cleanup = null;
  panel.classList.remove('open');
  backdrop.classList.remove('open');
  document.body.classList.remove('no-scroll');
  if (wasOpen && !silent) emit('data-changed'); // refresh calendar dots
}
