/* Countdown page + the pinned chip in the top bar. */
import { $, esc, confirmDialog, toast } from '../../utils/dom.js';
import { on, emit } from '../../core/store.js';
import { listCountdowns, addCountdown, removeCountdown, setPinned, breakdown } from './countdown.service.js';

const fmtTarget = (t) => new Date(t).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export async function renderCountdowns(container) {
  container.innerHTML = `
    <div class="page-head"><h1>Countdowns</h1></div>
    <section class="card">
      <h3>New countdown</h3>
      <form class="cd-form" novalidate>
        <div class="form-row">
          <label class="field"><span>Title</span><input name="title" maxlength="60" placeholder="e.g. SC-200 exam" /></label>
          <label class="field"><span>Date & time</span><input type="datetime-local" name="target" /></label>
        </div>
        <p class="form-error" aria-live="polite"></p>
        <button class="btn primary">Add countdown</button>
      </form>
    </section>
    <div class="cd-grid"></div>`;

  const grid = $('.cd-grid', container);
  const form = $('.cd-form', container);
  const f = form.elements;
  const err = $('.form-error', form);
  let items = [];

  async function load() {
    try { items = await listCountdowns(); } catch (e) { console.error(e); items = []; }
    grid.innerHTML = items.length ? items.map((c) => `
      <article class="card cd-card ${c.pinned ? 'pinned' : ''}" data-id="${esc(c.id)}">
        <div class="cd-top">
          <div><div class="cd-title">${esc(c.title)}</div><div class="muted small">${esc(fmtTarget(c.target))}</div></div>
          <div class="cd-actions">
            <button type="button" class="icon-btn small" data-act="pin" aria-label="${c.pinned ? 'Unpin' : 'Pin to header'}" title="${c.pinned ? 'Unpin' : 'Pin to header'}">${c.pinned ? '📌' : '📍'}</button>
            <button type="button" class="icon-btn small" data-act="del" aria-label="Delete">🗑</button>
          </div>
        </div>
        <div class="cd-live" data-target="${esc(c.target)}"></div>
      </article>`).join('')
      : `<div class="card empty">No countdowns yet. Add one above ✨</div>`;
    tick();
  }

  function tick() {
    grid.querySelectorAll('.cd-live').forEach((el) => {
      const ms = new Date(el.dataset.target) - Date.now();
      if (ms <= 0) {
        const days = breakdown(-ms).d;
        el.innerHTML = `<div class="cd-done">🎉 Reached${days ? ` · ${days} day${days === 1 ? '' : 's'} ago` : ''}</div>`;
        return;
      }
      const b = breakdown(ms);
      el.innerHTML = `<div class="cd-boxes">${[['d', 'days'], ['h', 'hrs'], ['m', 'min'], ['s', 'sec']]
        .map(([k, u]) => `<div class="cd-box"><div class="cd-num">${String(b[k]).padStart(2, '0')}</div><div class="cd-unit">${u}</div></div>`).join('')}</div>`;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const title = f.title.value.trim();
    const target = f.target.value;
    if (!title) { err.textContent = 'Please add a title.'; return; }
    if (!target) { err.textContent = 'Pick a date & time.'; return; }
    if (new Date(target) <= new Date()) { err.textContent = 'Pick a date in the future.'; return; }
    addCountdown({ title, target, pinned: items.length === 0 });
    form.reset();
    toast('Countdown added');
    await load(); emit('data-changed');
  });

  grid.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('.cd-card').dataset.id;
    const c = items.find((x) => x.id === id);
    try {
      if (btn.dataset.act === 'pin') await setPinned(id, !c.pinned);
      if (btn.dataset.act === 'del') {
        if (!(await confirmDialog(`Delete "${c.title}"?`))) return;
        await removeCountdown(id);
      }
      await load(); emit('data-changed');
    } catch (e2) { console.error(e2); toast('Action failed', 'error'); }
  });

  await load();
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}

/** Pinned countdown chip in the header. Returns a stop function. */
export function startPinnedChip(chip) {
  let pinned = null;
  async function load() {
    try { pinned = (await listCountdowns()).find((c) => c.pinned) || null; } catch { pinned = null; }
    tick();
  }
  function tick() {
    if (!pinned) { chip.hidden = true; return; }
    chip.hidden = false;
    const ms = new Date(pinned.target) - Date.now();
    const b = breakdown(ms);
    chip.textContent = ms > 0 ? `⏳ ${pinned.title} · ${b.d}d ${b.h}h ${b.m}m` : `🎉 ${pinned.title}`;
  }
  load();
  const timer = setInterval(tick, 30_000);
  const off = on('data-changed', load);
  return () => { clearInterval(timer); off(); chip.hidden = true; };
}
