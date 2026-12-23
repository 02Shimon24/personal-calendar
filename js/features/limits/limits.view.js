/* 🎯 "By category" card with optional limits + pace. */
import { $, esc, toast } from '../../utils/dom.js';
import { money, currencySymbol, parseAmount } from '../../utils/currency.js';
import { getCategories, getLimits, saveLimits } from '../settings/settings.service.js';
import { limitStatus, monthProgress } from './limits.math.js';
import { openBreakdown } from '../breakdown/breakdown.view.js';
/** Renders into `el`. stats = computeStats(...) result, mk = viewed month. */
export function renderLimitsCard(el, stats, mk, { onSaved } = {}) {
  const limits = getLimits();
  const monthPct = monthProgress(mk);
  const spentBy = Object.fromEntries(stats.byCat.map((b) => [b.cat.id, b]));
    const cats = getCategories()
    .filter((c) => spentBy[c.id] || limits[c.id])
    .sort((a, b) => (spentBy[b.id]?.total || 0) - (spentBy[a.id]?.total || 0));
  const rows = cats.map((c) => {
    const spent = spentBy[c.id]?.total || 0;
    const count = spentBy[c.id]?.count || 0;
    const lim = limits[c.id] || 0;
    const st = limitStatus(spent, lim, monthPct);
    const width = lim ? Math.min(st.pct, 100) : (stats.spent ? (spent / stats.spent) * 100 : 0);
    return `
      <div class="cat-bar">
        <div class="cat-bar-top">
          <span>${esc(c.emoji)} ${esc(c.name)} <span class="muted small">(${count})</span></span>
          <strong>${money(spent)}${lim ? `<span class="muted small"> / ${money(lim)}</span>` : ''}</strong>
        </div>
        <div class="cat-bar-track"><div class="cat-bar-fill lim-${st.level}" style="--c:${esc(c.color)};width:${width}%"></div></div>
        ${lim ? `<p class="lim-note ${st.level}">${st.level === 'over' ? `🔴 Over by ${money(spent - lim)}`
          : st.ahead ? `⚠️ ${Math.round(st.pct)}% used · ${Math.round(monthPct * 100)}% of month — slow down`
          : st.level === 'warn' ? `🟡 ${Math.round(st.pct)}% used` : `🟢 ${Math.round(st.pct)}% used · ${money(lim - spent)} left`}</p>` : ''}
      </div>`;
  }).join('');
  el.innerHTML = `
    <div class="sec-head"><h3>🎯 By category</h3>
      <div class="lim-actions">
        ${stats.byCat.length ? '<button type="button" class="btn ghost small" data-act="breakdown">Show breakdown</button>' : ''}
        <button type="button" class="btn ghost small" data-act="edit-limits">Edit limits</button>
      </div></div>
    <div class="lim-bars">${rows || '<div class="empty">No expenses this month.</div>'}</div>
    <form class="lim-form inset" novalidate hidden>
      <p class="muted small">Monthly limit per category. Leave empty for no limit. Applies to every month.</p>
      ${getCategories().map((c) => `
        <label class="lim-row"><span>${esc(c.emoji)} ${esc(c.name)}</span>
          <div class="money-input"><span class="prefix">${currencySymbol()}</span>
            <input name="lim-${esc(c.id)}" data-cat="${esc(c.id)}" inputmode="decimal" placeholder="No limit" value="${limits[c.id] ?? ''}" /></div></label>`).join('')}
      <p class="form-error" aria-live="polite"></p>
      <div class="form-actions"><button class="btn primary small">Save limits</button><button type="button" class="btn ghost small" data-act="cancel-limits">Cancel</button></div>
    </form>`;
  const form = $('.lim-form', el);
  el.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'edit-limits') { form.hidden = !form.hidden; }
    if (act === 'cancel-limits') form.hidden = true;
    if (act === 'breakdown') openBreakdown(mk);
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const err = $('.form-error', form);
    const next = {};
    for (const input of form.querySelectorAll('input[data-cat]')) {
      const raw = input.value.trim();
      if (!raw) continue;
      const v = parseAmount(raw);
      if (!Number.isFinite(v) || v <= 0 || v >= 1e9) { err.textContent = 'Limits must be numbers greater than 0.'; input.focus(); return; }
      next[input.dataset.cat] = v;
    }
    try { await saveLimits(next); toast('Limits saved ✓'); onSaved?.(); }
    catch (e2) { console.error(e2); err.textContent = 'Could not save limits.'; }
  };
}
