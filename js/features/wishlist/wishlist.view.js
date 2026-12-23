/* 🛒 Wishlist + "Can I afford this?" (always uses the CURRENT month). */
import { $, esc, toast, confirmDialog } from '../../utils/dom.js';
import { money, currencySymbol, parseAmount } from '../../utils/currency.js';
import { todayISO } from '../../utils/date.js';
import { getCategories, categoryById } from '../settings/settings.service.js';
import { addExpense } from '../budget/budget.service.js';
import { listGoals, listTx } from '../savings/savings.service.js';
import { balanceOf } from '../savings/savings.math.js';
import { listWishlist, addWish, updateWish, removeWish } from './wishlist.service.js';
import { budgetVerdict, goalVerdict, monthlyRate, isReady, timeLeft } from './wishlist.math.js';

const ICON = { fine: '✅ Fine', tight: '⚠️ Tight', over: '❌ Over' };
const safeLink = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

/** getContext: async () => ({ remaining, daysLeft }) for the current month. */
export function mountWishlist(el, { getContext, onChange } = {}) {
  let items = [];
  let goals = [];
  let txs = [];
  let ctx = { remaining: 0, daysLeft: 1 };
  let showAdd = false;
  let timer = null;

  el.innerHTML = `
    <div class="sec-head"><h3>🛒 Wishlist</h3><button type="button" class="btn ghost small" data-act="add">+ Add item</button></div>
    <form class="wl-check" novalidate>
      <div class="wl-check-row">
        <div class="money-input"><span class="prefix">${currencySymbol()}</span><input name="price" inputmode="decimal" placeholder="Can I afford… (price)" aria-label="Price to check" /></div>
        <select name="from" aria-label="Pay from"></select>
      </div>
      <div class="wl-verdict" aria-live="polite"></div>
    </form>
    <div class="wl-add"></div>
    <div class="wl-list"></div>
    <p class="muted small wl-saved"></p>`;

  const check = $('.wl-check', el);

  const goalBal = (id) => balanceOf(txs.filter((t) => t.goalId === id));

  function verdictHTML(price, from) {
    if (!from) {
      const v = budgetVerdict(price, ctx.remaining, ctx.daysLeft);
      return `<span class="wl-badge ${v.level}">${ICON[v.level]}</span>
        <span>Remaining ${money(ctx.remaining)} → <strong>${money(v.remainingAfter)}</strong> · Safe/day ${money(v.safeBefore)} → <strong>${money(v.safeAfter)}</strong></span>`;
    }
    const g = goals.find((x) => x.id === from);
    const v = goalVerdict(price, goalBal(from), monthlyRate(txs.filter((t) => t.goalId === from), todayISO()));
    return `<span class="wl-badge ${v.level}">${ICON[v.level]}</span>
      <span>${esc(g?.name || 'Goal')}: ${money(goalBal(from))} → <strong>${money(v.balanceAfter)}</strong>${v.delayWeeks ? ` · pushed back ~${v.delayWeeks} week${v.delayWeeks === 1 ? '' : 's'} at your usual pace` : ''}</span>`;
  }

  function updateCheck() {
    const price = parseAmount(check.elements.price.value);
    $('.wl-verdict', el).innerHTML = Number.isFinite(price) && price > 0
      ? verdictHTML(price, check.elements.from.value)
      : '<span class="muted small">Type a price to see the impact on this month\'s budget or a savings goal.</span>';
  }

  function addFormHTML() {
    return `
      <form class="wl-form inset" novalidate>
        <div class="form-row">
          <label class="field"><span>Item</span><input name="name" maxlength="60" placeholder="e.g. Beginner keyboard" /></label>
          <label class="field"><span>Price</span><div class="money-input"><span class="prefix">${currencySymbol()}</span><input name="price" inputmode="decimal" placeholder="0.00" /></div></label>
        </div>
        <div class="form-row">
          <label class="field"><span>Category</span><select name="categoryId">${getCategories().map((c) => `<option value="${esc(c.id)}" ${c.id === 'shopping' ? 'selected' : ''}>${esc(c.emoji)} ${esc(c.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Cooldown</span><select name="cooldownHours">
            ${[[0, 'None'], [24, '24 hours'], [48, '48 hours'], [72, '3 days'], [168, '1 week']].map(([h, l]) => `<option value="${h}" ${h === 48 ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <label class="field"><span>Link (optional)</span><input name="link" type="url" maxlength="300" placeholder="https://…" /></label>
        <label class="field"><span>Note (optional)</span><input name="note" maxlength="120" /></label>
        <p class="form-error" aria-live="polite"></p>
        <div class="form-actions"><button class="btn primary small">Add to wishlist</button><button type="button" class="btn ghost small" data-act="cancel">Cancel</button></div>
      </form>`;
  }

  function render() {
    $('.wl-check select', el).innerHTML = `<option value="">Pay from: this month's budget</option>` +
      goals.map((g) => `<option value="${esc(g.id)}">Pay from: ${esc(g.emoji || '💰')} ${esc(g.name)}</option>`).join('');
    $('.wl-add', el).innerHTML = showAdd ? addFormHTML() : '';

    const waiting = items.filter((i) => i.status === 'waiting');
    const now = Date.now();
    $('.wl-list', el).innerHTML = waiting.length ? waiting.map((i) => {
      const c = categoryById(i.categoryId);
      const v = budgetVerdict(i.price, ctx.remaining, ctx.daysLeft);
      const ready = isReady(i, now);
      const link = safeLink(i.link);
      return `
        <div class="wl-item" data-id="${esc(i.id)}">
          <span class="exp-ico" style="--c:${esc(c.color)}">${esc(c.emoji)}</span>
          <div class="exp-main">
            <span>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(i.name)} ↗</a>` : esc(i.name)}</span>
            <span class="muted small"><span class="wl-badge ${v.level}">${ICON[v.level]}</span>
              ${ready ? 'Still want it?' : `⏳ Ready in ${timeLeft(i, now)}`}${i.note ? ` · ${esc(i.note)}` : ''}</span>
          </div>
          <span class="exp-amt">${money(i.price)}</span>
          <div class="wl-actions">
            <button type="button" class="btn ${ready ? 'primary' : 'ghost'} small" data-act="buy" ${ready ? '' : 'title="Still cooling down — buy anyway?"'}>Buy</button>
            <button type="button" class="btn ghost small" data-act="drop">Drop</button>
          </div>
        </div>`;
    }).join('') : '<div class="empty">Nothing on your wishlist. Add things here before buying — the cooldown helps beat impulse buys.</div>';

    const dropped = items.filter((i) => i.status === 'dropped');
    const saved = dropped.reduce((s, i) => s + Number(i.price || 0), 0);
    $('.wl-saved', el).innerHTML = dropped.length
      ? `💪 ${money(saved)} not spent from ${dropped.length} dropped item${dropped.length > 1 ? 's' : ''}` : '';
    updateCheck();
  }

  async function load() {
    try {
      [items, goals, txs, ctx] = await Promise.all([listWishlist(), listGoals(), listTx(), getContext ? getContext() : ctx]);
    } catch (e) { console.error(e); }
    const keep = check.elements.from.value;
    render();
    if (keep && goals.some((g) => g.id === keep)) { check.elements.from.value = keep; updateCheck(); }
  }

  check.addEventListener('input', updateCheck);
  check.addEventListener('change', updateCheck);
  check.addEventListener('submit', (e) => e.preventDefault());

  el.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'add') { showAdd = !showAdd; render(); $('.wl-form input[name=name]', el)?.focus(); return; }
    if (act === 'cancel') { showAdd = false; render(); return; }

    const id = btn.closest('.wl-item')?.dataset.id;
    const item = items.find((i) => i.id === id);
    if (!item) return;

    if (act === 'buy') {
      if (!isReady(item) && !(await confirmDialog(`"${item.name}" is still cooling down (${timeLeft(item)} left). Buy anyway?`, 'Buy anyway'))) return;
      try {
        addExpense({ date: todayISO(), amount: item.price, categoryId: categoryById(item.categoryId).id, note: item.name });
        await updateWish(id, { status: 'bought', decidedAt: Date.now() });
        toast('Logged as an expense ✓');
        await load(); onChange?.();
      } catch (err) { console.error(err); toast('Could not log it', 'error'); }
    }
    if (act === 'drop') {
      try { await updateWish(id, { status: 'dropped', decidedAt: Date.now() }); toast(`Dropped — ${money(item.price)} not spent 💪`); await load(); }
      catch (err) { toast('Could not update', 'error'); }
    }
  });

  el.addEventListener('submit', async (e) => {
    if (!e.target.classList.contains('wl-form')) return;
    e.preventDefault();
    const f = e.target.elements;
    const err = $('.form-error', e.target);
    const name = f.name.value.trim();
    const price = parseAmount(f.price.value);
    const link = f.link.value.trim();
    if (!name) { err.textContent = 'Add an item name.'; return; }
    if (!Number.isFinite(price) || price <= 0 || price >= 1e9) { err.textContent = 'Enter a price greater than 0.'; return; }
    if (link && !safeLink(link)) { err.textContent = 'Link must start with http:// or https://'; return; }
    addWish({ name, price, categoryId: f.categoryId.value, cooldownHours: Number(f.cooldownHours.value), link, note: f.note.value.trim() });
    showAdd = false;
    toast('Added to wishlist ✓');
    await load();
  });

  load();
  timer = setInterval(() => { if (document.body.contains(el)) render(); else clearInterval(timer); }, 60_000);
  return { reload: load, stop: () => clearInterval(timer) };
}

/** Remove bought/dropped history older than N days — not used automatically (kept for later). */
export const purgeOld = async (days = 90) => {
  const cutoff = Date.now() - days * 864e5;
  const old = (await listWishlist()).filter((i) => i.status !== 'waiting' && (i.decidedAt || 0) < cutoff);
  await Promise.all(old.map((i) => removeWish(i.id)));
  return old.length;
};
