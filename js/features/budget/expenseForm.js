/* Shared expense form + row (used on the Budget page and in the Day panel). */
import { esc } from '../../utils/dom.js';
import { money, currencySymbol, parseAmount } from '../../utils/currency.js';
import { getCategories, categoryById } from '../settings/settings.service.js';
export function expenseFormHTML(withDate) {
  return `
    <form class="exp-form" novalidate>
      <div class="form-row">
        <label class="field"><span>Amount</span>
          <div class="money-input"><span class="prefix">${currencySymbol()}</span>
            <input name="amount" inputmode="decimal" placeholder="0.00" autocomplete="off" /></div></label>
        <label class="field"><span>Category</span>
          <select name="categoryId">${getCategories().map((c) => `<option value="${esc(c.id)}">${esc(c.emoji)} ${esc(c.name)}</option>`).join('')}</select></label>
      </div>
      ${withDate ? `<label class="field"><span>Date</span><input type="date" name="date" /></label>` : ''}
      <label class="field"><span>What was it for?</span><input name="note" maxlength="120" placeholder="e.g. Lunch, Grab, Load" required /></label>
      <p class="form-error" aria-live="polite"></p>
      <div class="form-actions">
        <button class="btn primary exp-submit">Add expense</button>
        <button type="button" class="btn ghost exp-cancel" hidden>Cancel</button>
      </div>
    </form>`;
}
/** → { value:{amount,categoryId,note,date?} } or { error } */
export function readExpenseForm(form) {
  const f = form.elements;
  const amount = parseAmount(f.amount.value);
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Enter an amount greater than 0.' };
  if (amount > 1e9) return { error: 'That amount looks too large.' };
  const note = f.note.value.trim().replace(/\s+/g, ' ');
  if (!note) { f.note.focus(); return { error: 'Add a short note, e.g. Lunch, Grab, Load.' }; }
  const value = { amount, categoryId: f.categoryId.value, note };
  if (f.date) {
    if (!f.date.value) return { error: 'Pick a date.' };
    value.date = f.date.value;
  }
  return { value };
}
export function fillExpenseForm(form, x) {
  const f = form.elements;
  f.amount.value = x ? x.amount : '';
  f.categoryId.value = x ? categoryById(x.categoryId).id : f.categoryId.options[0]?.value;
  f.note.value = x?.note || '';
  if (f.date && x) f.date.value = x.date;
  form.querySelector('.exp-submit').textContent = x ? 'Save changes' : 'Add expense';
  form.querySelector('.exp-cancel').hidden = !x;
  form.querySelector('.form-error').textContent = '';
}
export function expenseRowHTML(x) {
  const c = categoryById(x.categoryId);
  return `
    <div class="exp-row" data-id="${esc(x.id)}">
      <span class="exp-ico" style="--c:${esc(c.color)}">${esc(c.emoji)}</span>
      <div class="exp-main"><span>${esc(x.note || c.name)}</span><span class="muted small">${esc(c.name)}</span></div>
      <span class="exp-amt">${money(x.amount)}</span>
      <button type="button" class="icon-btn small" data-act="edit" aria-label="Edit expense">✎</button>
      <button type="button" class="icon-btn small" data-act="del" aria-label="Delete expense">🗑</button>
    </div>`;
}
