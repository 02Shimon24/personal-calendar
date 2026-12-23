/* 🧾 Spending breakdown — read-only page.
   Only reachable from the "Show breakdown" button on the By category card:
   the button stores the month in sessionStorage, this page reads it.
   Opening #breakdown directly (no stored month) sends you back to Budget. */
import { esc } from '../../utils/dom.js';
import { money } from '../../utils/currency.js';
import { categoryById } from '../settings/settings.service.js';
import { listExpensesByMonth } from '../budget/budget.service.js';
import { buildBreakdown, pctLabel, shiftMonth, monthLabel } from './breakdown.math.js';

export const BD_KEY = 'bd-month';

/** Called by the By category card button. */
export function openBreakdown(mk) {
  sessionStorage.setItem(BD_KEY, mk);
  location.hash = '#breakdown';
}

export function renderBreakdown(view) {
  const mkStart = sessionStorage.getItem(BD_KEY);
  if (!/^\d{4}-\d{2}$/.test(mkStart || '')) { location.hash = '#budget'; return; }

  // Fresh inner root each visit → no stacked listeners on #view
  view.innerHTML = '<div class="bd-root"></div>';
  const root = view.querySelector('.bd-root');
  let mk = mkStart;
  let token = 0;

  async function load() {
    const my = ++token;
    root.innerHTML = shell(mk, '<div class="bd-loading"><div class="spinner"></div></div>');
    let data;
    try {
      data = buildBreakdown(await listExpensesByMonth(mk), categoryById);
    } catch (e) {
      console.error('[breakdown]', e);
      if (my === token) root.innerHTML = shell(mk, '<div class="empty">Could not load expenses. Check your connection.</div>');
      return;
    }
    if (my !== token) return; // user switched month while loading
    root.innerHTML = shell(mk, body(data));
  }

  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'prev' || act === 'next') {
      mk = shiftMonth(mk, act === 'prev' ? -1 : 1);
      sessionStorage.setItem(BD_KEY, mk);
      load();
    }
    if (act === 'back') location.hash = '#budget';
  });

  load();
}

/* ---------- templates ---------- */

function shell(mk, inner) {
  return `
    <div class="bd-top">
      <button type="button" class="btn ghost small bd-back" data-act="back">← Budget</button>
      <div class="bd-month" role="group" aria-label="Month">
        <button type="button" class="icon-btn" data-act="prev" aria-label="Previous month">‹</button>
        <span class="bd-month-label">${esc(monthLabel(mk))}</span>
        <button type="button" class="icon-btn" data-act="next" aria-label="Next month">›</button>
      </div>
    </div>
    ${inner}`;
}

function body(d) {
  if (!d.cats.length) return '<div class="bd-card"><div class="empty">No expenses this month.</div></div>';
  const top = d.cats[0];
  return `
    <section class="bd-card bd-hero">
      <p class="bd-eyebrow">Total spent</p>
      <p class="bd-total">${money(d.total)}</p>
      <p class="muted small">${d.count} expense${d.count === 1 ? '' : 's'} · ${d.cats.length} categor${d.cats.length === 1 ? 'y' : 'ies'}
        · Top: ${esc(top.cat.emoji)} ${esc(top.cat.name)} ${pctLabel(top.pct)}</p>
      <div class="bd-stack" aria-hidden="true">
        ${d.cats.map((c) => `<span style="--c:${esc(c.cat.color)};flex-grow:${c.total}" title="${esc(c.cat.name)} ${pctLabel(c.pct)}"></span>`).join('')}
      </div>
      <div class="bd-legend">
        ${d.cats.map((c) => `<span><i style="--c:${esc(c.cat.color)}"></i>${esc(c.cat.name)} ${pctLabel(c.pct)}</span>`).join('')}
      </div>
    </section>
    ${d.cats.map(catCard).join('')}`;
}

function catCard(c) {
  return `
    <section class="bd-card bd-cat" style="--c:${esc(c.cat.color)}">
      <header class="bd-cat-head">
        <span class="bd-ico">${esc(c.cat.emoji)}</span>
        <div class="bd-cat-name">
          <strong>${esc(c.cat.name)}</strong>
          <span class="muted small">${c.count} expense${c.count === 1 ? '' : 's'}</span>
        </div>
        <div class="bd-cat-amt">
          <strong>${money(c.total)}</strong>
          <span class="bd-pill">${pctLabel(c.pct)} of month</span>
        </div>
      </header>
      <ul class="bd-items">
        ${c.items.map((it) => `
          <li class="bd-item${it.blank ? ' blank' : ''}">
            <div class="bd-item-top">
              <span class="bd-item-name">${esc(it.label)}${it.count > 1 ? ` <span class="bd-times">×${it.count}</span>` : ''}</span>
              <span class="bd-item-amt">${money(it.total)} <span class="muted small">${pctLabel(it.pct)}</span></span>
            </div>
            <div class="bd-item-track"><div style="width:${Math.max(it.pct, 1.5)}%"></div></div>
          </li>`).join('')}
      </ul>
    </section>`;
}
