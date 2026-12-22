/* 💰 Savings section on the Budget page. */
import { $, esc, toast, confirmDialog } from '../../utils/dom.js';
import { money, currencySymbol, parseAmount } from '../../utils/currency.js';
import { todayISO, shortDate, monthLabel } from '../../utils/date.js';
import {
  listGoals, listTx, addGoal, updateGoal, addTx, updateTx, removeTx, deleteGoalWithHistory, moveGoalHistory,
} from './savings.service.js';
import { balanceOf, goalProgress, countsInBudget } from './savings.math.js';

const COLORS = ['#8DAA91', '#7A9E9F', '#B8996E', '#B5838D', '#9A8FBF', '#D9A066'];

export function mountSavings(el, { onChange } = {}) {
  let goals = [];
  let txs = [];
  let showNew = false;
  let panel = { goalId: null, mode: null, txId: null }; // mode: deposit | withdraw | history | edit | delete | edit-tx

  el.innerHTML = `
    <div class="sec-head"><h3>💰 Savings</h3><button type="button" class="btn ghost small" data-act="new">+ New goal</button></div>
    <div class="sv-summary"></div>
    <div class="sv-new"></div>
    <div class="sv-grid"></div>`;

  const changed = () => { onChange?.(); };
  const txsOf = (goalId) => txs.filter((t) => t.goalId === goalId);
  const balance = (goalId) => balanceOf(txsOf(goalId));

  async function load() {
    try { [goals, txs] = await Promise.all([listGoals(), listTx()]); }
    catch (e) { console.error(e); toast('Could not load savings', 'error'); }
    render();
  }

  /* ---------- templates ---------- */
  function goalFormHTML(g = null) {
    const color = g?.color || COLORS[0];
    const counts = g ? countsInBudget(g) : true;
    return `
      <form class="sv-goal-form inset" data-goal="${esc(g?.id || '')}" novalidate>
        <div class="sv-form-row">
          <label class="field sv-emoji"><span>Emoji</span><input name="emoji" maxlength="4" value="${esc(g?.emoji || '💰')}" /></label>
          <label class="field" style="flex:1"><span>Goal name</span><input name="name" maxlength="40" placeholder="e.g. Abroad fund" value="${esc(g?.name || '')}" /></label>
        </div>
        <div class="form-row">
          <label class="field"><span>Target (optional)</span>
            <div class="money-input"><span class="prefix">${currencySymbol()}</span><input name="target" inputmode="decimal" placeholder="0.00" value="${g?.target ?? ''}" /></div></label>
          <label class="field"><span>Target date (optional)</span><input type="date" name="targetDate" value="${esc(g?.targetDate || '')}" /></label>
        </div>
        <fieldset class="sv-mode">
          <legend>Monthly budget</legend>
          <label><input type="radio" name="budgetMode" value="deduct" ${counts ? 'checked' : ''} />
            <span><strong>Deduct from budget</strong><br><span class="muted small">Deposits lower "Remaining", withdrawals add back.</span></span></label>
          <label><input type="radio" name="budgetMode" value="separate" ${counts ? '' : 'checked'} />
            <span><strong>Keep separate</strong><br><span class="muted small">Tracked here only. Budget isn't affected.</span></span></label>
          ${g ? '<p class="muted small">Changing this also recalculates past months for this goal.</p>' : ''}
        </fieldset>
        <div class="field"><span>Color</span><div class="color-pick">
          ${COLORS.map((c) => `<label><input type="radio" name="color" value="${c}" ${c === color ? 'checked' : ''} aria-label="Color ${c}" /><span style="--c:${c}"></span></label>`).join('')}
        </div></div>
        <p class="form-error" aria-live="polite"></p>
        <div class="form-actions"><button class="btn primary small">${g ? 'Save goal' : 'Create goal'}</button><button type="button" class="btn ghost small" data-act="cancel">Cancel</button></div>
      </form>`;
  }

  function txFormHTML(goal, type, tx = null) {
    const bal = balance(goal.id);
    const counts = countsInBudget(goal);
    const hint = !counts ? 'separate from budget'
      : type === 'deposit' ? 'counts against this month\'s budget' : 'adds back to this month\'s budget';
    const avail = type === 'withdraw' ? ` · available ${money(bal + (tx && tx.type === 'withdraw' ? tx.amount : 0))}` : '';
    return `
      <form class="sv-tx-form inset" data-goal="${esc(goal.id)}" data-type="${type}" data-tx="${esc(tx?.id || '')}" novalidate>
        <p class="small"><strong>${type === 'deposit' ? '+ Deposit' : '− Withdraw'}</strong>
          <span class="muted">· ${hint}${avail}</span></p>
        <div class="form-row">
          <label class="field"><span>Amount</span>
            <div class="money-input"><span class="prefix">${currencySymbol()}</span><input name="amount" inputmode="decimal" placeholder="0.00" value="${tx?.amount ?? ''}" /></div></label>
          <label class="field"><span>Date</span><input type="date" name="date" value="${esc(tx?.date || todayISO())}" /></label>
        </div>
        <label class="field"><span>Note</span><input name="note" maxlength="120" placeholder="optional" value="${esc(tx?.note || '')}" /></label>
        <p class="form-error" aria-live="polite"></p>
        <div class="form-actions"><button class="btn primary small">${tx ? 'Save changes' : 'Save'}</button><button type="button" class="btn ghost small" data-act="cancel">Cancel</button></div>
      </form>`;
  }

  function historyHTML(goalId) {
    const items = txsOf(goalId).sort((a, b) => b.date.localeCompare(a.date));
    if (!items.length) return `<div class="inset empty">No transactions yet.</div>`;
    const groups = {};
    items.forEach((t) => (groups[t.month] ??= []).push(t));
    return `<div class="inset sv-history">${Object.keys(groups).sort().reverse().map((mk) => `
      <div class="hist-date"><span>${monthLabel(mk)}</span><span>${money(balanceOf(groups[mk]))}</span></div>
      ${groups[mk].map((t) => `
        <div class="sv-tx" data-tx="${esc(t.id)}">
          <span class="sv-tx-type ${t.type}">${t.type === 'deposit' ? '+' : '−'}</span>
          <div class="exp-main"><span>${money(t.amount)}</span><span class="muted small">${shortDate(t.date)}${t.note ? ` · ${esc(t.note)}` : ''}</span></div>
          <button type="button" class="icon-btn small" data-act="edit-tx" aria-label="Edit">✎</button>
          <button type="button" class="icon-btn small" data-act="del-tx" aria-label="Delete">🗑</button>
        </div>`).join('')}`).join('')}</div>`;
  }

  function deleteHTML(g) {
    const others = goals.filter((x) => x.id !== g.id);
    return `
      <div class="inset sv-delete">
        <p class="small">This goal has history. What should happen to it?</p>
        ${others.length ? `
          <div class="inline-form">
            <select name="moveTo" aria-label="Move history to">${others.map((o) => `<option value="${esc(o.id)}">${esc(o.emoji || '💰')} ${esc(o.name)}</option>`).join('')}</select>
            <button type="button" class="btn ghost small" data-act="move-history">Move history</button>
          </div>` : ''}
        <div class="form-actions" style="margin-top:8px">
          <button type="button" class="btn danger-solid small" data-act="delete-all">Delete goal + history</button>
          <button type="button" class="btn ghost small" data-act="cancel">Cancel</button>
        </div>
        <p class="muted small">Deleting history also removes those deposits from past months' budgets (if this goal deducts from the budget).</p>
      </div>`;
  }

  function render() {
    const total = balanceOf(txs.filter((t) => goals.some((g) => g.id === t.goalId)));
    $('.sv-summary', el).innerHTML = goals.length
      ? `<p class="muted small">Total saved</p><div class="sv-total">${money(total)}</div>` : '';
    $('.sv-new', el).innerHTML = showNew ? goalFormHTML() : '';

    const today = todayISO();
    $('.sv-grid', el).innerHTML = goals.length ? goals.map((g) => {
      const bal = balance(g.id);
      const p = goalProgress(g, bal, today);
      const open = panel.goalId === g.id ? panel.mode : null;
      let extra = '';
      if (open === 'deposit' || open === 'withdraw') extra = txFormHTML(g, open);
      if (open === 'edit-tx') { const t = txs.find((x) => x.id === panel.txId); if (t) extra = txFormHTML(g, t.type, t); }
      if (open === 'history') extra = historyHTML(g.id);
      if (open === 'edit') extra = goalFormHTML(g);
      if (open === 'delete') extra = deleteHTML(g);
      return `
        <article class="sv-card" data-goal="${esc(g.id)}" style="--c:${esc(g.color || COLORS[0])}">
          <div class="sv-top">
            <span class="sv-ico">${esc(g.emoji || '💰')}</span>
            <div class="exp-main"><span>${esc(g.name)}</span>
              <span class="muted small">${g.target ? `Target ${money(g.target)}${g.targetDate ? ` by ${shortDate(g.targetDate)}` : ''}` : 'No target'}</span></div>
            <strong class="sv-bal">${money(bal)}</strong>
          </div>
          <span class="sv-badge ${countsInBudget(g) ? 'deduct' : 'separate'}">${countsInBudget(g) ? '↓ Deducts from budget' : '⇢ Separate from budget'}</span>
          ${p.pct !== null ? `<div class="progress sv-progress"><div style="width:${p.pct}%"></div></div>
            <p class="muted small">${Math.round(p.pct)}% · ${p.note || (p.need !== null ? `Need ${money(p.need)}/month` : `${money(p.remaining)} to go`)}</p>` : ''}
          <div class="sv-actions">
            <button type="button" class="btn ghost small" data-act="deposit">+ Deposit</button>
            <button type="button" class="btn ghost small" data-act="withdraw" ${bal <= 0 ? 'disabled' : ''}>− Withdraw</button>
            <button type="button" class="btn ghost small" data-act="history">History</button>
            <button type="button" class="icon-btn small" data-act="edit" aria-label="Edit goal">✎</button>
            <button type="button" class="icon-btn small" data-act="delete" aria-label="Delete goal">🗑</button>
          </div>
          ${extra}
        </article>`;
    }).join('') : `<div class="empty">No savings goals yet. Create one, e.g. ✈️ Abroad fund or 🛡️ Emergency.</div>`;
  }

  /* ---------- events ---------- */
  el.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.act;
    const card = btn.closest('.sv-card');
    const goalId = card?.dataset.goal || null;

    if (act === 'new') { showNew = !showNew; panel = { goalId: null, mode: null }; render(); $('.sv-new input[name=name]', el)?.focus(); return; }
    if (act === 'cancel') { showNew = false; panel = { goalId: null, mode: null }; render(); return; }

    if (['deposit', 'withdraw', 'history', 'edit'].includes(act)) {
      panel = panel.goalId === goalId && panel.mode === act ? { goalId: null, mode: null } : { goalId, mode: act };
      showNew = false; render();
      if (card) $(`.sv-card[data-goal="${CSS.escape(goalId)}"] input[name=amount]`, el)?.focus();
      return;
    }

    if (act === 'delete') {
      const g = goals.find((x) => x.id === goalId);
      if (!txsOf(goalId).length) {
        if (await confirmDialog(`Delete "${g.name}"?`)) {
          try { await deleteGoalWithHistory(goalId); await load(); changed(); } catch (err) { toast('Delete failed', 'error'); }
        }
      } else { panel = { goalId, mode: 'delete' }; render(); }
      return;
    }

    if (act === 'move-history') {
      const to = card.querySelector('select[name=moveTo]').value;
      try { await moveGoalHistory(goalId, to); panel = { goalId: null, mode: null }; await load(); changed(); toast('History moved ✓'); }
      catch (err) { console.error(err); toast('Move failed', 'error'); }
      return;
    }
    if (act === 'delete-all') {
      if (!(await confirmDialog('Delete this goal and all its history?'))) return;
      try { await deleteGoalWithHistory(goalId); panel = { goalId: null, mode: null }; await load(); changed(); }
      catch (err) { toast('Delete failed', 'error'); }
      return;
    }

    if (act === 'edit-tx') { panel = { goalId, mode: 'edit-tx', txId: btn.closest('.sv-tx').dataset.tx }; render(); return; }
    if (act === 'del-tx') {
      const txId = btn.closest('.sv-tx').dataset.tx;
      const t = txs.find((x) => x.id === txId);
      if (t.type === 'deposit' && balance(goalId) - t.amount < 0) { toast('Can\'t delete: balance would go below ₱0', 'error'); return; }
      if (!(await confirmDialog('Delete this transaction?'))) return;
      try { await removeTx(txId); await load(); changed(); } catch (err) { toast('Delete failed', 'error'); }
    }
  });

  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const f = form.elements;
    const err = $('.form-error', form);
    err.textContent = '';

    // Goal create / edit
    if (form.classList.contains('sv-goal-form')) {
      const name = f.name.value.trim();
      if (!name) { err.textContent = 'Give the goal a name.'; return; }
      let target = null;
      if (f.target.value.trim()) {
        target = parseAmount(f.target.value);
        if (!Number.isFinite(target) || target <= 0 || target >= 1e9) { err.textContent = 'Target must be a number greater than 0.'; return; }
      }
      const g = {
        name, emoji: f.emoji.value.trim() || '💰',
        color: form.querySelector('input[name=color]:checked')?.value || COLORS[0],
        target, targetDate: f.targetDate.value || null,
        countsInBudget: form.querySelector('input[name=budgetMode]:checked')?.value !== 'separate',
      };
      try {
        if (form.dataset.goal) await updateGoal(form.dataset.goal, g); else addGoal(g);
        showNew = false; panel = { goalId: null, mode: null };
        await load(); changed();
        toast(form.dataset.goal ? 'Goal updated ✓' : 'Goal created ✓');
      } catch (e2) { console.error(e2); err.textContent = 'Could not save goal.'; }
      return;
    }

    // Deposit / withdraw (new or edit)
    if (form.classList.contains('sv-tx-form')) {
      const goalId = form.dataset.goal;
      const type = form.dataset.type;
      const txId = form.dataset.tx;
      const amount = parseAmount(f.amount.value);
      if (!Number.isFinite(amount) || amount <= 0) { err.textContent = 'Enter an amount greater than 0.'; return; }
      if (amount >= 1e9) { err.textContent = 'That amount looks too large.'; return; }
      if (!f.date.value) { err.textContent = 'Pick a date.'; return; }

      // Balance check: result must never go below 0
      const others = txsOf(goalId).filter((t) => t.id !== txId);
      const after = balanceOf([...others, { type, amount }]);
      if (after < 0) { err.textContent = `Not enough saved. Available: ${money(balanceOf(others))}.`; return; }

      const tx = { goalId, type, amount, date: f.date.value, note: f.note.value.trim() };
      try {
        if (txId) await updateTx(txId, tx); else addTx(tx);
        panel = txId ? { goalId, mode: 'history' } : { goalId: null, mode: null };
        await load(); changed();
        toast(type === 'deposit' ? 'Deposit saved ✓' : 'Withdrawal saved ✓');
      } catch (e2) { console.error(e2); err.textContent = 'Could not save.'; }
    }
  });

  load();
  return { reload: load };
}
