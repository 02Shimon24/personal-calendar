/* Budget page (budget, stats, savings, recurring, expenses) + the Expenses section of the Day panel. */
import { $, esc, toast } from '../../utils/dom.js';
import { money } from '../../utils/currency.js';
import { currentMonthKey, addMonthsKey, monthLabel, shortDate, todayISO } from '../../utils/date.js';
import { getMonthBudget, setMonthBudget } from '../settings/settings.service.js';
import { budgetField, readBudget } from '../shared/budgetInput.js';
import {
  listExpensesByMonth, listExpensesByDate, addExpense, updateExpense, computeStats,
} from './budget.service.js';
import { expenseFormHTML, readExpenseForm, fillExpenseForm, expenseRowHTML } from './expenseForm.js';
import { mountSavings } from '../savings/savings.view.js';
import { listTxByMonth, listGoals } from '../savings/savings.service.js';
import { netSaved } from '../savings/savings.math.js';
import { mountRecurring, confirmDeleteExpense } from '../recurring/recurring.view.js';
import { ensureRecurring } from '../recurring/recurring.service.js';

/** Expenses + budget + savings for a month (adds due recurring expenses first).
    Only goals set to "Deduct from budget" count in savedNet. */
async function loadMonth(mk) {
  if (mk <= currentMonthKey()) { try { await ensureRecurring(mk); } catch (e) { console.error(e); } }
  const [expenses, budget, txs, goals] = await Promise.all([
    listExpensesByMonth(mk), getMonthBudget(mk), listTxByMonth(mk), listGoals(),
  ]);
  return { expenses, budget, savedNet: netSaved(txs, goals) };
}

const rowWithIcon = (x) => expenseRowHTML(x).replace('<div class="exp-main"><span>', `<div class="exp-main"><span>${x.recurringId ? '🔁 ' : ''}`);

/* ===================== Budget page ===================== */
export async function renderBudget(container) {
  let mk = currentMonthKey();
  let expenses = [];
  let budget = 0;
  let savedNet = 0;
  let editingId = null;

  container.innerHTML = `
    <div class="page-head">
      <h1>Budget</h1>
      <div class="month-switch">
        <button type="button" class="icon-btn" data-nav="-1" aria-label="Previous month">‹</button>
        <span class="month-label"></span>
        <button type="button" class="icon-btn" data-nav="1" aria-label="Next month">›</button>
      </div>
    </div>
    <section class="card budget-hero"></section>
    <div class="stats-grid"></div>
    <div class="two-col">
      <section class="card"><h3 class="form-title">Add expense</h3>${expenseFormHTML(true)}</section>
      <section class="card"><h3>By category</h3><div class="cat-bars"></div></section>
    </div>
    <section class="card savings-mount"></section>
    <section class="card recurring-mount" style="margin-top:16px"></section>
    <section class="card" style="margin-top:16px"><h3>History</h3><div class="exp-history"></div></section>`;

  const form = $('.exp-form', container);
  const hero = $('.budget-hero', container);

  function defaultDate() { return mk === currentMonthKey() ? todayISO() : `${mk}-01`; }
  function resetForm() {
    editingId = null;
    fillExpenseForm(form, null);
    form.elements.date.value = defaultDate();
    $('.form-title', container).textContent = 'Add expense';
  }

  async function load() {
    $('.month-label', container).textContent = monthLabel(mk);
    try { ({ expenses, budget, savedNet } = await loadMonth(mk)); }
    catch (e) { console.error(e); toast('Could not load budget', 'error'); }
    draw();
  }

  function draw() {
    const s = computeStats(expenses, budget, mk, savedNet);

    hero.innerHTML = `
      <div class="hero-top">
        <div><p class="muted small">Monthly budget</p><div class="hero-amount">${money(budget)}</div></div>
        <button type="button" class="btn ghost small" data-act="edit-budget">Edit</button>
      </div>
      <form class="budget-edit" novalidate hidden>
        ${budgetField('budget', `Budget for ${monthLabel(mk)}`, budget || '')}
        <p class="form-error" aria-live="polite"></p>
        <div class="form-actions">
          <button class="btn primary small">Save</button>
          <button type="button" class="btn ghost small" data-act="cancel-budget">Cancel</button>
        </div>
      </form>
      <div class="progress ${s.remaining < 0 ? 'over' : ''}"><div style="width:${s.pct}%"></div></div>
      <p class="muted small">${money(s.spent)} spent${s.savedNet ? ` · ${money(s.savedNet)} saved` : ''} · ${Math.round(s.pctRaw)}% of budget used</p>`;

    const stat = (label, value, cls = '') => `<div class="stat"><div class="stat-label">${label}</div><div class="stat-value ${cls}">${value}</div></div>`;
    $('.stats-grid', container).innerHTML = [
      stat('Spent this month', money(s.spent)),
      stat('Saved (from budget)', money(s.savedNet), s.savedNet > 0 ? 'pos' : ''),
      stat('Remaining', money(s.remaining), s.remaining < 0 ? 'neg' : 'pos'),
      stat('Spent today', s.spentToday === null ? '—' : money(s.spentToday)),
      stat('Daily average', money(s.dailyAvg)),
      stat(`Safe to spend / day${s.daysLeft ? ` (${s.daysLeft}d left)` : ''}`, s.safePerDay === null ? '—' : money(s.safePerDay)),
    ].join('');

    $('.cat-bars', container).innerHTML = s.byCat.length
      ? s.byCat.map(({ cat, total, count }) => `
        <div class="cat-bar">
          <div class="cat-bar-top"><span>${esc(cat.emoji)} ${esc(cat.name)} <span class="muted small">(${count})</span></span><strong>${money(total)}</strong></div>
          <div class="cat-bar-track"><div class="cat-bar-fill" style="--c:${esc(cat.color)};width:${s.spent ? (total / s.spent) * 100 : 0}%"></div></div>
        </div>`).join('')
      : `<div class="empty">No expenses this month.</div>`;

    const groups = {};
    expenses.forEach((x) => (groups[x.date] ??= []).push(x));
    const dates = Object.keys(groups).sort().reverse();
    $('.exp-history', container).innerHTML = dates.length
      ? dates.map((d) => `
        <div class="hist-group">
          <div class="hist-date"><span>${shortDate(d)}</span><span>${money(groups[d].reduce((t, x) => t + Number(x.amount), 0))}</span></div>
          ${groups[d].map(rowWithIcon).join('')}
        </div>`).join('')
      : `<div class="empty">Nothing logged yet.</div>`;
  }

  // Savings & recurring sections (both refresh the budget numbers when they change)
  mountSavings($('.savings-mount', container), { onChange: load });
  const recurring = mountRecurring($('.recurring-mount', container), { onChange: load });

  // Month switcher
  container.querySelector('.month-switch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-nav]');
    if (!b) return;
    mk = addMonthsKey(mk, Number(b.dataset.nav));
    resetForm(); load();
  });

  // Budget edit (inline)
  hero.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const bf = $('.budget-edit', hero);
    if (act === 'edit-budget') { bf.hidden = false; bf.elements.budget.focus(); }
    if (act === 'cancel-budget') bf.hidden = true;
  });
  hero.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bf = e.target;
    const r = readBudget(bf.elements.budget);
    if (r.error) { $('.form-error', bf).textContent = r.error; return; }
    try { await setMonthBudget(mk, r.value); budget = r.value; draw(); toast('Budget updated ✓'); }
    catch (err) { $('.form-error', bf).textContent = 'Could not save.'; }
  });

  // Add / edit expense
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = readExpenseForm(form);
    if (r.error) { $('.form-error', form).textContent = r.error; return; }
    try {
      if (editingId) { await updateExpense(editingId, r.value); toast('Expense updated ✓'); }
      else { addExpense(r.value); toast('Expense added ✓'); }
      const keepDate = form.elements.date.value;
      resetForm();
      form.elements.date.value = keepDate;
      await load();
    } catch (err) { console.error(err); $('.form-error', form).textContent = 'Could not save expense.'; }
  });
  $('.exp-cancel', form).addEventListener('click', resetForm);

  // Edit / delete from history
  $('.exp-history', container).addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('.exp-row').dataset.id;
    const x = expenses.find((i) => i.id === id);
    if (btn.dataset.act === 'edit') {
      editingId = id;
      fillExpenseForm(form, x);
      $('.form-title', container).textContent = 'Edit expense';
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (btn.dataset.act === 'del') {
      try {
        if (await confirmDeleteExpense(x)) { if (editingId === id) resetForm(); await load(); recurring.reload(); }
      } catch (err) { console.error(err); toast('Delete failed', 'error'); }
    }
  });

  resetForm();
  await load();
}

/* ===================== Day panel section ===================== */
export async function renderDayExpenses(el, date) {
  const mk = date.slice(0, 7);
  let items = [];
  let editingId = null;

  el.innerHTML = `
    <div class="sec-head"><h3>💸 Expenses</h3><span class="muted small day-total"></span></div>
    <div class="exp-list"></div>
    ${expenseFormHTML(false)}
    <p class="muted small month-left" style="margin-top:10px"></p>`;

  const form = $('.exp-form', el);

  async function load() {
    let month = { expenses: [], budget: 0, savedNet: 0 };
    try {
      month = await loadMonth(mk);
      items = await listExpensesByDate(date);
    } catch (e) { console.error(e); }
    const total = items.reduce((t, x) => t + Number(x.amount), 0);
    $('.day-total', el).textContent = items.length ? `Total ${money(total)}` : '';
    $('.exp-list', el).innerHTML = items.length ? items.map(rowWithIcon).join('') : `<div class="empty">No expenses this day.</div>`;
    const s = computeStats(month.expenses, month.budget, mk, month.savedNet);
    $('.month-left', el).textContent = `${monthLabel(mk)}: ${money(s.remaining)} left of ${money(month.budget)}${s.savedNet ? ` (after ${money(s.savedNet)} saved)` : ''}`;
  }

  function reset() { editingId = null; fillExpenseForm(form, null); }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = readExpenseForm(form);
    if (r.error) { $('.form-error', form).textContent = r.error; return; }
    try {
      if (editingId) await updateExpense(editingId, { ...r.value, date });
      else addExpense({ ...r.value, date });
      reset(); await load();
    } catch (err) { console.error(err); $('.form-error', form).textContent = 'Could not save expense.'; }
  });
  $('.exp-cancel', form).addEventListener('click', reset);

  $('.exp-list', el).addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('.exp-row').dataset.id;
    const x = items.find((i) => i.id === id);
    if (btn.dataset.act === 'edit') { editingId = id; fillExpenseForm(form, x); form.elements.amount.focus(); }
    if (btn.dataset.act === 'del') {
      try { if (await confirmDeleteExpense(x)) { if (editingId === id) reset(); await load(); } }
      catch (err) { console.error(err); toast('Delete failed', 'error'); }
    }
  });

  await load();
}
