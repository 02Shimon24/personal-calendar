/* 🔁 Recurring expenses section (Budget page) + the delete prompt for recurring expenses. */
import { $, esc, toast, confirmDialog } from '../../utils/dom.js';
import { money, currencySymbol, parseAmount } from '../../utils/currency.js';
import { currentMonthKey, monthLabel, todayISO, shortDate } from '../../utils/date.js';
import { list, removeOne } from '../../core/db.js';
import { getCategories, categoryById } from '../settings/settings.service.js';
import { listTemplates, addTemplate, updateTemplate, removeTemplate, ensureRecurring, skipMonth, stopFrom } from './recurring.service.js';
import { statusIn, dueDate } from './recurring.math.js';

const isMonth = (v) => /^\d{4}-\d{2}$/.test(v);

/** Small 3-button dialog. Resolves to the chosen value or null. */
function choiceDialog(message, choices) {
  const dlg = document.createElement('dialog');
  dlg.className = 'dialog';
  dlg.innerHTML = `<form method="dialog"><p>${esc(message)}</p><div class="dialog-actions wrap">
    ${choices.map((c) => `<button value="${esc(c.value)}" class="btn ${c.cls || 'ghost'}">${esc(c.label)}</button>`).join('')}
    <button value="" class="btn ghost">Cancel</button></div></form>`;
  document.body.appendChild(dlg);
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => { resolve(dlg.returnValue || null); dlg.remove(); }, { once: true });
    dlg.showModal();
  });
}

/** Use everywhere an expense is deleted. Returns true if something was deleted. */
export async function confirmDeleteExpense(x) {
  if (x.recurringId) {
    const choice = await choiceDialog(`"${x.note || 'This'}" is a recurring expense. Delete it for:`, [
      { value: 'only', label: `Only ${monthLabel(x.month)}` },
      { value: 'stop', label: 'This month on (stop it)', cls: 'danger-solid' },
    ]);
    if (choice === 'only') { await skipMonth(x); return true; }
    if (choice === 'stop') { await stopFrom(x); return true; }
    return false;
  }
  if (!(await confirmDialog('Delete this expense?'))) return false;
  await removeOne(`expenses/${x.id}`);
  return true;
}

export function mountRecurring(el, { onChange } = {}) {
  let templates = [];
  let added = new Set();
  let editing = null; // template id, 'new', or null
  const mk = currentMonthKey();

  el.innerHTML = `
    <div class="sec-head"><h3>🔁 Recurring</h3><button type="button" class="btn ghost small" data-act="new">+ Add</button></div>
    <div class="rc-form"></div>
    <div class="rc-due"></div>
    <div class="rc-list"></div>`;

  async function load() {
    try {
      const [t, monthItems] = await Promise.all([listTemplates(), list('expenses', ['month', '==', mk])]);
      templates = t;
      added = new Set(monthItems.filter((x) => x.recurringId).map((x) => x.recurringId));
    } catch (e) { console.error(e); }
    render();
  }

  function formHTML(t = null) {
    const cats = getCategories();
    return `
      <form class="rc-edit inset" novalidate>
        <div class="form-row">
          <label class="field"><span>Name</span><input name="name" maxlength="40" placeholder="e.g. Commute" value="${esc(t?.name || '')}" /></label>
          <label class="field"><span>Amount</span><div class="money-input"><span class="prefix">${currencySymbol()}</span>
            <input name="amount" inputmode="decimal" placeholder="0.00" value="${t?.amount ?? ''}" /></div></label>
        </div>
        <div class="form-row">
          <label class="field"><span>Category</span><select name="categoryId">
            ${cats.map((c) => `<option value="${esc(c.id)}" ${t && categoryById(t.categoryId).id === c.id ? 'selected' : ''}>${esc(c.emoji)} ${esc(c.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Day of month</span><input type="number" name="day" min="1" max="31" inputmode="numeric" value="${t?.day ?? 1}" /></label>
        </div>
        <div class="form-row">
          <label class="field"><span>Start month</span><input type="month" name="startMonth" placeholder="YYYY-MM" value="${esc(t?.startMonth || mk)}" /></label>
          <label class="field"><span>End month (optional)</span><input type="month" name="endMonth" placeholder="YYYY-MM" value="${esc(t?.endMonth || '')}" /></label>
        </div>
        <p class="muted small">Added automatically on/after its day each month. ${t ? 'Changes apply to months not yet added.' : ''}</p>
        <p class="form-error" aria-live="polite"></p>
        <div class="form-actions">
          <button class="btn primary small">${t ? 'Save' : 'Add recurring'}</button>
          <button type="button" class="btn ghost small" data-act="cancel">Cancel</button>
          ${t ? `<button type="button" class="btn ghost small danger" data-act="del-template" data-id="${esc(t.id)}">Delete</button>` : ''}
        </div>
      </form>`;
  }

  const LABEL = { added: '✓ Added', due: 'Due', 'due-now': 'Due', skipped: 'Skipped', ended: 'Ended', 'not-started': 'Starts later' };

  function render() {
    const editT = editing && editing !== 'new' ? templates.find((t) => t.id === editing) : null;
    $('.rc-form', el).innerHTML = editing ? formHTML(editT) : '';

    const today = todayISO();
    const due = templates.filter((t) => ['due', 'due-now'].includes(statusIn(t, mk, added, today)));
    $('.rc-due', el).innerHTML = due.length
      ? `<p class="small rc-due-line">Still due in ${monthLabel(mk)}: <strong>${money(due.reduce((s, t) => s + Number(t.amount), 0))}</strong>
         <span class="muted">(${due.map((t) => `${esc(t.name)} · ${shortDate(dueDate(t, mk))}`).join(', ')})</span></p>` : '';

    $('.rc-list', el).innerHTML = templates.length ? templates.map((t) => {
      const c = categoryById(t.categoryId);
      const st = statusIn(t, mk, added, today);
      return `
        <div class="exp-row" data-id="${esc(t.id)}">
          <span class="exp-ico" style="--c:${esc(c.color)}">${esc(c.emoji)}</span>
          <div class="exp-main"><span>${esc(t.name)}</span>
            <span class="muted small">Day ${t.day} · from ${monthLabel(t.startMonth)}${t.endMonth ? ` to ${monthLabel(t.endMonth)}` : ''}</span></div>
          <span class="rc-badge ${st}">${LABEL[st]}</span>
          <span class="exp-amt">${money(t.amount)}</span>
          <button type="button" class="icon-btn small" data-act="edit" aria-label="Edit recurring">✎</button>
        </div>`;
    }).join('') : `<div class="empty">No recurring expenses yet (e.g. commute, rent, subscriptions).</div>`;
  }

  el.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'new') { editing = editing === 'new' ? null : 'new'; render(); return; }
    if (act === 'cancel') { editing = null; render(); return; }
    if (act === 'edit') { editing = btn.closest('.exp-row').dataset.id; render(); return; }
    if (act === 'del-template') {
      if (!(await confirmDialog('Delete this recurring template? Expenses already added stay in your history.'))) return;
      try { await removeTemplate(btn.dataset.id); editing = null; await load(); toast('Recurring deleted'); }
      catch (err) { toast('Delete failed', 'error'); }
    }
  });

  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const err = $('.form-error', e.target);
    const name = f.name.value.trim();
    const amount = parseAmount(f.amount.value);
    const day = Number(f.day.value);
    const startMonth = f.startMonth.value.trim();
    const endMonth = f.endMonth.value.trim() || null;
    if (!name) { err.textContent = 'Add a name.'; return; }
    if (!Number.isFinite(amount) || amount <= 0 || amount >= 1e9) { err.textContent = 'Enter an amount greater than 0.'; return; }
    if (!Number.isInteger(day) || day < 1 || day > 31) { err.textContent = 'Day must be 1–31.'; return; }
    if (!isMonth(startMonth)) { err.textContent = 'Start month must look like 2026-12.'; return; }
    if (endMonth && (!isMonth(endMonth) || endMonth < startMonth)) { err.textContent = 'End month must be on/after the start month.'; return; }
    const t = { name, amount, categoryId: f.categoryId.value, day, startMonth, endMonth };
    try {
      if (editing && editing !== 'new') await updateTemplate(editing, t); else addTemplate(t);
      editing = null;
      const n = await ensureRecurring(mk);
      await load();
      if (n) { toast(`Added ${n} recurring expense${n > 1 ? 's' : ''} for this month`); onChange?.(); }
      else toast('Recurring saved ✓');
    } catch (e2) { console.error(e2); err.textContent = 'Could not save.'; }
  });

  load();
  return { reload: load };
}
