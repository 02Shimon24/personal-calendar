/* Goals section: day checklist + hourly planner (06:00–23:00). */
import { $, esc, debounce, uid, toast } from '../../utils/dom.js';
import { todayISO, formatTime } from '../../utils/date.js';
import { getGoals, saveGoals } from './goals.service.js';

const HOURS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0')); // 06..23

export async function renderGoals(el, date) {
  el.innerHTML = `
    <div class="sec-head"><h3>🎯 Goals</h3><span class="muted small goal-progress"></span></div>
    <ul class="plain-list goal-list"></ul>
    <form class="inline-form goal-form" novalidate>
      <input name="text" maxlength="200" placeholder="Add a goal for this day" aria-label="New goal" />
      <button class="btn primary">Add</button>
    </form>
    <details class="hourly">
      <summary>🕘 Hourly planner</summary>
      <div class="hour-grid"></div>
    </details>`;

  let data = { dayGoals: [], hourly: {} };
  try { data = await getGoals(date); } catch (e) { console.error(e); }

  const persist = () => saveGoals(date, data).catch((e) => { console.error(e); toast('Could not save goals', 'error'); });
  const persistHourly = debounce(persist, 800);

  const listEl = $('.goal-list', el);
  function renderList() {
    const done = data.dayGoals.filter((g) => g.done).length;
    $('.goal-progress', el).textContent = data.dayGoals.length ? `${done}/${data.dayGoals.length} done` : '';
    listEl.innerHTML = data.dayGoals.length
      ? data.dayGoals.map((g) => `
        <li class="goal-item ${g.done ? 'done' : ''}" data-id="${esc(g.id)}">
          <input type="checkbox" ${g.done ? 'checked' : ''} aria-label="Mark done" />
          <span class="goal-text">${esc(g.text)}</span>
          <button type="button" class="icon-btn small goal-del" aria-label="Delete goal">✕</button>
        </li>`).join('')
      : `<li class="empty">No goals yet.</li>`;
  }

  const isToday = date === todayISO();
  const nowHour = String(new Date().getHours()).padStart(2, '0');
  $('.hour-grid', el).innerHTML = HOURS.map((h) => `
    <div class="hour-row ${isToday && h === nowHour ? 'now' : ''}">
      <label for="h-${date}-${h}">${formatTime(`${h}:00`)}</label>
      <input id="h-${date}-${h}" data-hour="${h}" maxlength="120" value="${esc(data.hourly[h] || '')}" placeholder="—" />
    </div>`).join('');
  $('.hourly', el).open = Object.keys(data.hourly).length > 0;

  $('.goal-form', el).addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.elements.text;
    const text = input.value.trim();
    if (!text) return;
    data.dayGoals.push({ id: uid(), text, done: false });
    input.value = '';
    renderList(); persist();
  });

  listEl.addEventListener('change', (e) => {
    const li = e.target.closest('.goal-item');
    if (!li) return;
    const g = data.dayGoals.find((x) => x.id === li.dataset.id);
    if (g) { g.done = e.target.checked; renderList(); persist(); }
  });
  listEl.addEventListener('click', (e) => {
    if (!e.target.closest('.goal-del')) return;
    const id = e.target.closest('.goal-item').dataset.id;
    data.dayGoals = data.dayGoals.filter((x) => x.id !== id);
    renderList(); persist();
  });

  $('.hour-grid', el).addEventListener('input', (e) => {
    const h = e.target.dataset.hour;
    if (!h) return;
    const v = e.target.value;
    if (v.trim()) data.hourly[h] = v; else delete data.hourly[h];
    persistHourly();
  });

  renderList();
  return () => persistHourly.flush();
}
