/* 🔎 Diary search (filters on this device — Firestore has no full-text search). */
import { $, esc, debounce } from '../../utils/dom.js';
import { longDate } from '../../utils/date.js';
import { list } from '../../core/db.js';
import { openDayPanel } from '../dayPanel/dayPanel.view.js';

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function snippet(text, q) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  const start = Math.max(i - 50, 0);
  const end = Math.min(i + q.length + 70, text.length);
  const part = (start ? '…' : '') + text.slice(start, end).replace(/\s+/g, ' ') + (end < text.length ? '…' : '');
  return esc(part).replace(new RegExp(escRe(esc(q)), 'gi'), (m) => `<mark>${m}</mark>`);
}

export function mountDiarySearch(el) {
  let entries = null; // loaded on first search
  el.innerHTML = `
    <div class="ds-wrap">
      <span class="ds-icon" aria-hidden="true">🔎</span>
      <input type="search" placeholder="Search diary…" aria-label="Search diary" autocomplete="off" />
      <div class="ds-results" hidden role="listbox"></div>
    </div>`;
  const input = $('input', el);
  const box = $('.ds-results', el);

  const run = debounce(async () => {
    const q = input.value.trim();
    if (q.length < 2) { box.hidden = true; return; }
    if (!entries) {
      box.hidden = false; box.innerHTML = '<div class="empty">Searching…</div>';
      try { entries = (await list('diary')).filter((d) => d.text?.trim()); } catch (e) { console.error(e); entries = []; }
    }
    const hits = entries.filter((d) => d.text.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
    box.hidden = false;
    box.innerHTML = hits.length
      ? hits.map((d) => `<button type="button" class="ds-item" data-date="${esc(d.date)}"><div class="ds-date">${esc(longDate(d.date))}</div><div class="ds-snip">${snippet(d.text, q)}</div></button>`).join('')
      : `<div class="empty">No entries with "${esc(q)}".</div>`;
  }, 250);

  input.addEventListener('input', run);
  input.addEventListener('focus', () => { entries = null; if (input.value.trim().length >= 2) run(); }); // refresh data on focus
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { box.hidden = true; input.blur(); } });
  box.addEventListener('click', (e) => {
    const item = e.target.closest('[data-date]');
    if (!item) return;
    box.hidden = true;
    openDayPanel(item.dataset.date);
  });
  const outside = (e) => { if (!el.contains(e.target)) box.hidden = true; };
  document.addEventListener('click', outside);
  return () => document.removeEventListener('click', outside);
}
