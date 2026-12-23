/* 🔎 Item picker for "What was it for?".
   Suggests items used before in the selected category (last 6 months),
   lets you type a new one, and snaps near-duplicates to the existing spelling.
   Uses document-level listeners, so every .exp-form (Budget page + Day panel)
   gets it automatically — no wiring needed in those views. */
import { esc } from '../../utils/dom.js';
import { categoryById } from '../settings/settings.service.js';
import { listExpensesRange } from './budget.service.js';
import { noteKey, cleanNote, bestLabel } from '../breakdown/breakdown.math.js';

const MONTHS_BACK = 6;   // how far back to learn items from
const MAX_SHOWN = 8;     // max suggestions in the dropdown

/* catId → Map(key → { spellings: Map(text→count), count }) */
let cache = null;
let loading = null;

function learn(catId, note) {
  const key = noteKey(note);
  if (!key || !cache) return;
  if (!cache.has(catId)) cache.set(catId, new Map());
  const m = cache.get(catId);
  if (!m.has(key)) m.set(key, { spellings: new Map(), count: 0 });
  const it = m.get(key);
  const t = cleanNote(note);
  it.spellings.set(t, (it.spellings.get(t) || 0) + 1);
  it.count++;
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function loadItems() {
  if (cache) return Promise.resolve();
  if (loading) return loading;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - MONTHS_BACK + 1, 1);
  const end = new Date(now.getFullYear() + 1, 11, 31); // include future-dated entries
  loading = listExpensesRange(iso(start), iso(end))
    .then((rows) => { cache = new Map(); for (const x of rows) learn(categoryById(x.categoryId).id, x.note); })
    .catch((e) => console.error('[itemPicker]', e))
    .finally(() => { loading = null; });
  return loading;
}

/** Items for a category, most-used first: [{ key, label, count }] */
export function itemsFor(catId) {
  const m = cache?.get(catId);
  if (!m) return [];
  return [...m.entries()]
    .map(([key, it]) => ({ key, label: bestLabel(it.spellings), count: it.count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Snap a typed note to the existing spelling if it's a near-duplicate. */
export function snapNote(catId, note) {
  const key = noteKey(note);
  const hit = key && itemsFor(catId).find((i) => i.key === key);
  return hit ? hit.label : cleanNote(note);
}

/** Call after save so the next suggestion list includes it. */
export function rememberNote(catId, note) { learn(catId, note); }

/* ---------- UI (delegated) ---------- */

const isNote = (el) => !!el?.matches?.('.exp-form input[name="note"]');
const listOf = (input) => input.closest('.ip-wrap')?.querySelector('.ip-list');

function render(input) {
  const list = listOf(input);
  if (!list) return;
  const catId = input.form.elements.categoryId.value;
  const typed = cleanNote(input.value);
  const tk = noteKey(typed);
  const all = itemsFor(catId);
  const shown = (typed
    ? all.filter((i) => i.label.toLowerCase().includes(typed.toLowerCase()) || (tk && i.key.startsWith(tk)))
    : all).slice(0, MAX_SHOWN);
  const exact = tk && all.some((i) => i.key === tk);
  const opts = shown.map((i) =>
    `<li role="option" class="ip-opt" data-val="${esc(i.label)}"><span>${esc(i.label)}</span><span class="ip-count">×${i.count}</span></li>`);
  if (typed && !exact) opts.push(`<li role="option" class="ip-opt ip-new" data-val="${esc(typed)}"><span>＋ Add “${esc(typed)}”</span></li>`);
  if (!opts.length) {
    if (cache) { close(input); return; }
    list.innerHTML = '<li class="ip-empty">Loading…</li>';
    list.hidden = false;
    return;
  }
  list.innerHTML = opts.join('');
  list.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function close(input) {
  const list = input && listOf(input);
  if (list) { list.hidden = true; list.innerHTML = ''; }
  input?.setAttribute('aria-expanded', 'false');
}

function pick(input, val) {
  input.value = val;
  close(input);
  const err = input.form.querySelector('.form-error');
  if (err) err.textContent = '';
}

function move(input, dir) {
  const list = listOf(input);
  if (!list || list.hidden) { render(input); return; }
  const opts = [...list.querySelectorAll('.ip-opt')];
  if (!opts.length) return;
  let i = opts.findIndex((o) => o.classList.contains('active'));
  opts[i]?.classList.remove('active');
  i = (i + dir + opts.length) % opts.length;
  opts[i].classList.add('active');
  opts[i].scrollIntoView({ block: 'nearest' });
}

function onOption(e) {
  const opt = e.target.closest?.('.ip-opt');
  if (!opt) return;
  e.preventDefault(); // keep focus in the input
  const input = opt.closest('.ip-wrap')?.querySelector('input[name="note"]');
  if (input) pick(input, opt.dataset.val);
}

let wired = false;
export function initItemPicker() {
  if (wired) return; wired = true;
  document.addEventListener('focusin', (e) => {
    if (!isNote(e.target)) return;
    const input = e.target;
    render(input);
    if (!cache) loadItems().then(() => { if (document.activeElement === input) render(input); });
  });
  document.addEventListener('input', (e) => { if (isNote(e.target)) render(e.target); });
  document.addEventListener('change', (e) => {
    if (!e.target.matches?.('.exp-form select[name="categoryId"]')) return;
    const input = e.target.form.elements.note;
    if (document.activeElement === input) render(input);
  });
  document.addEventListener('focusout', (e) => { if (isNote(e.target)) setTimeout(() => close(e.target), 150); });
  document.addEventListener('keydown', (e) => {
    if (!isNote(e.target)) return;
    const input = e.target;
    if (e.key === 'ArrowDown') { e.preventDefault(); move(input, 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(input, -1); }
    else if (e.key === 'Escape') close(input);
    else if (e.key === 'Enter') {
      const active = listOf(input)?.querySelector('.ip-opt.active');
      if (active) { e.preventDefault(); pick(input, active.dataset.val); } else close(input);
    }
  });
  // pointerdown covers mouse + touch and fires before the input loses focus
  document.addEventListener('pointerdown', onOption);
}
