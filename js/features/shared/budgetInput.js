/* Reusable money input for budgets. */
import { esc } from '../../utils/dom.js';
import { currencySymbol, parseAmount } from '../../utils/currency.js';

export const budgetField = (name, label, value = '') => `
  <label class="field"><span>${esc(label)}</span>
    <div class="money-input"><span class="prefix">${currencySymbol()}</span>
      <input name="${name}" inputmode="decimal" placeholder="0.00" autocomplete="off" value="${esc(value)}" />
    </div>
  </label>`;

/** → { value } or { error } */
export function readBudget(input, { required = true } = {}) {
  const raw = input.value.trim();
  if (!raw) return required ? { error: 'Please enter a budget.' } : { value: null };
  const v = parseAmount(raw);
  if (!Number.isFinite(v) || v <= 0) return { error: 'Budget must be a number greater than 0.' };
  if (v > 1e9) return { error: 'That budget looks too large.' };
  return { value: v };
}
