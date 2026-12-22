/* Events section: list + add/edit/delete form. */
import { $, esc, confirmDialog, toast } from '../../utils/dom.js';
import { formatTime } from '../../utils/date.js';
import { EVENT_COLORS, listEventsByDate, addEvent, updateEvent, removeEvent } from './events.service.js';

export async function renderEvents(el, date) {
  el.innerHTML = `
    <div class="sec-head"><h3>📌 Events</h3><button type="button" class="btn ghost small ev-new">+ New</button></div>
    <div class="plain-list ev-list"></div>
    <form class="ev-form" novalidate hidden>
      <label class="field"><span>Title</span><input name="title" maxlength="80" placeholder="e.g. Study KQL" /></label>
      <div class="form-row">
        <label class="field"><span>Start</span><input type="time" name="start" /></label>
        <label class="field"><span>End</span><input type="time" name="end" /></label>
      </div>
      <div class="field"><span>Color</span><div class="color-pick">
        ${EVENT_COLORS.map((c, i) => `<label><input type="radio" name="color" value="${c}" ${i === 0 ? 'checked' : ''} aria-label="Color ${i + 1}" /><span style="--c:${c}"></span></label>`).join('')}
      </div></div>
      <label class="field"><span>Notes</span><textarea name="notes" rows="2" maxlength="500"></textarea></label>
      <p class="form-error" aria-live="polite"></p>
      <div class="form-actions">
        <button class="btn primary ev-save">Save</button>
        <button type="button" class="btn ghost ev-cancel">Cancel</button>
        <button type="button" class="btn ghost danger ev-del" hidden>Delete</button>
      </div>
    </form>`;

  const listEl = $('.ev-list', el);
  const form = $('.ev-form', el);
  const err = $('.form-error', form);
  let events = [];
  let editingId = null;

  async function load() {
    try { events = await listEventsByDate(date); } catch (e) { console.error(e); events = []; }
    listEl.innerHTML = events.length
      ? events.map((ev) => `
        <button type="button" class="ev-item" data-id="${esc(ev.id)}" style="--c:${esc(ev.color || EVENT_COLORS[0])}">
          <span class="ev-time">${ev.start ? `${formatTime(ev.start)}${ev.end ? ` – ${formatTime(ev.end)}` : ''}` : 'All day'}</span>
          <span><span class="ev-title">${esc(ev.title)}</span>${ev.notes ? `<br><span class="ev-notes">${esc(ev.notes)}</span>` : ''}</span>
        </button>`).join('')
      : `<div class="empty">No events.</div>`;
  }

  function openForm(ev = null) {
    editingId = ev?.id || null;
    form.hidden = false;
    err.textContent = '';
    form.elements.title.value = ev?.title || '';
    form.elements.start.value = ev?.start || '';
    form.elements.end.value = ev?.end || '';
    form.elements.notes.value = ev?.notes || '';
    const color = ev?.color || EVENT_COLORS[0];
    form.querySelectorAll('input[name=color]').forEach((r) => { r.checked = r.value === color; });
    $('.ev-del', form).hidden = !editingId;
    form.elements.title.focus();
  }
  const closeForm = () => { form.hidden = true; editingId = null; };

  $('.ev-new', el).addEventListener('click', () => openForm());
  $('.ev-cancel', el).addEventListener('click', closeForm);
  listEl.addEventListener('click', (e) => {
    const item = e.target.closest('.ev-item');
    if (item) openForm(events.find((x) => x.id === item.dataset.id));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ev = {
      date,
      title: form.elements.title.value.trim(),
      start: form.elements.start.value,
      end: form.elements.end.value,
      color: form.querySelector('input[name=color]:checked')?.value || EVENT_COLORS[0],
      notes: form.elements.notes.value.trim(),
    };
    if (!ev.title) { err.textContent = 'Please add a title.'; return; }
    if (ev.end && !ev.start) { err.textContent = 'Add a start time too.'; return; }
    if (ev.start && ev.end && ev.end < ev.start) { err.textContent = 'End time must be after start time.'; return; }
    try {
      if (editingId) await updateEvent(editingId, ev); else await addEvent(ev);
      closeForm(); await load();
    } catch (e2) { console.error(e2); err.textContent = 'Could not save event.'; }
  });

  $('.ev-del', el).addEventListener('click', async () => {
    if (!editingId || !(await confirmDialog('Delete this event?'))) return;
    try { await removeEvent(editingId); closeForm(); await load(); }
    catch (e) { toast('Delete failed', 'error'); }
  });

  await load();
}
