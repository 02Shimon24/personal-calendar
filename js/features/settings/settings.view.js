/* Settings page — profile, appearance (mode + color scheme), budget, categories, reading, export. */
import { $, esc, toast } from '../../utils/dom.js';
import { currentMonthKey, monthLabel, todayISO } from '../../utils/date.js';
import { state, emit } from '../../core/store.js';
import { applyTheme, applyPalette, PALETTES, currentPalette } from '../../core/theme.js';
import { savePrefs, getMonthBudget, setMonthBudget, getCategories } from './settings.service.js';
import { reassignCategory } from '../budget/budget.service.js';
import { mountCategoryEditor } from '../shared/categoryEditor.js';
import { budgetField, readBudget } from '../shared/budgetInput.js';
import { buildBackup, expensesCSV, savingsCSV, download } from '../export/export.service.js';

export async function renderSettings(container) {
  const p = state.prefs || {};
  const mk = currentMonthKey();
  const monthBudget = await getMonthBudget(mk);
  const palette = p.palette || currentPalette();
  const passageEvery = p.passageEvery === 0 ? 0 : (p.passageEvery || 4);

  container.innerHTML = `
    <div class="page-head"><h1>Settings</h1></div>
    <form class="settings-form" novalidate>
      <section class="card">
        <h3>Profile</h3>
        <label class="field"><span>Display name</span><input name="displayName" maxlength="40" value="${esc(p.displayName || '')}" /></label>
        <p class="muted small">Signed in as ${esc(state.user?.email || '')} · Timezone: ${esc(p.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone)}</p>
      </section>
      <section class="card">
        <h3>🎨 Appearance</h3>
        <div class="field"><span>Color scheme</span>
          <div class="palette-pick" role="radiogroup" aria-label="Color scheme">
            ${PALETTES.map((x) => `
              <label class="palette-opt">
                <input type="radio" name="palette" value="${x.id}" ${x.id === palette ? 'checked' : ''} />
                <span class="palette-card"><span class="palette-sw" style="--a:${x.swatch[0]};--b:${x.swatch[1]}"></span>${x.name}</span>
              </label>`).join('')}
          </div>
        </div>
        <label class="field"><span>Mode</span>
          <select name="theme">${['system', 'light', 'dark'].map((t) => `<option value="${t}" ${t === (p.theme || 'system') ? 'selected' : ''}>${t[0].toUpperCase() + t.slice(1)}</option>`).join('')}</select></label>
        <p class="muted small">Changes preview instantly — press Save to keep them.</p>
      </section>
      <section class="card">
        <h3>Preferences</h3>
        <div class="form-row">
          <label class="field"><span>Currency</span>
            <select name="currency">${['PHP', 'USD', 'EUR', 'JPY', 'SGD'].map((c) => `<option ${c === (p.currency || 'PHP') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
          <label class="field"><span>Week starts on</span>
            <select name="weekStart"><option value="Mon" ${p.weekStart !== 'Sun' ? 'selected' : ''}>Monday</option><option value="Sun" ${p.weekStart === 'Sun' ? 'selected' : ''}>Sunday</option></select></label>
        </div>
        <label class="field"><span>📚 Your saved passages in the Daily line</span>
          <select name="passageEvery">
            ${[[0, 'Never'], [7, 'About 1 in 7 days'], [4, 'About 1 in 4 days'], [2, 'About every other day']].map(([v, l]) => `<option value="${v}" ${v === passageEvery ? 'selected' : ''}>${l}</option>`).join('')}
          </select></label>
      </section>
      <section class="card">
        <h3>Budget</h3>
        <div class="form-row">
          ${budgetField('monthBudget', `This month (${monthLabel(mk)})`, monthBudget || '')}
          ${budgetField('defaultBudget', 'Default for new months', p.defaultBudget || '')}
        </div>
      </section>
      <section class="card">
        <h3>Categories</h3>
        <div class="cat-editor"></div>
        <p class="muted small">Deleting a category moves its expenses to "Others".</p>
      </section>
      <section class="card">
        <h3>💾 Export</h3>
        <p class="muted small">Download a copy of your data. Keep the JSON backup somewhere safe — it contains your diary.</p>
        <div class="export-actions" style="margin-top:12px">
          <button type="button" class="btn ghost small" data-export="json">Full backup (JSON)</button>
          <button type="button" class="btn ghost small" data-export="expenses">Expenses (CSV)</button>
          <button type="button" class="btn ghost small" data-export="savings">Savings (CSV)</button>
        </div>
      </section>
      <p class="form-error" aria-live="polite"></p>
      <div class="settings-actions">
        <button class="btn primary save-btn">Save changes</button>
        <button type="button" class="btn ghost danger" data-action="logout">Sign out</button>
      </div>
    </form>`;

  const form = $('.settings-form', container);
  const err = $('.form-error', container);
  const editor = mountCategoryEditor($('.cat-editor', container), getCategories());
  const saved = { theme: p.theme || 'system', palette };

  // Live preview
  form.addEventListener('change', (e) => {
    if (e.target.name === 'theme') applyTheme(e.target.value);
    if (e.target.name === 'palette') applyPalette(e.target.value);
  });

  // Export buttons
  form.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-export]');
    if (!btn) return;
    const kind = btn.dataset.export;
    const stamp = todayISO();
    btn.disabled = true;
    try {
      if (kind === 'json') download(`my-planner-backup-${stamp}.json`, await buildBackup(state.user?.email), 'application/json');
      if (kind === 'expenses') download(`expenses-${stamp}.csv`, await expensesCSV(), 'text/csv;charset=utf-8');
      if (kind === 'savings') download(`savings-${stamp}.csv`, await savingsCSV(), 'text/csv;charset=utf-8');
      toast('Download started ✓');
    } catch (e2) { console.error(e2); toast('Export failed', 'error'); }
    finally { btn.disabled = false; }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const f = form.elements;
    const displayName = f.displayName.value.trim();
    if (!displayName) { err.textContent = 'Display name cannot be empty.'; return; }
    const mb = readBudget(f.monthBudget);
    if (mb.error) { err.textContent = `This month: ${mb.error}`; return; }
    const dbud = readBudget(f.defaultBudget);
    if (dbud.error) { err.textContent = `Default: ${dbud.error}`; return; }

    const btn = $('.save-btn', container);
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const next = {
        displayName, currency: f.currency.value, weekStart: f.weekStart.value,
        theme: f.theme.value, palette: form.querySelector('input[name=palette]:checked')?.value || 'sand',
        passageEvery: Number(f.passageEvery.value),
        defaultBudget: dbud.value, categories: editor.get(),
      };
      await savePrefs(next);
      await setMonthBudget(mk, mb.value);
      const removed = editor.removed();
      if (removed.length) await reassignCategory(removed, 'others');
      state.prefs = { ...state.prefs, ...next };
      applyTheme(next.theme); applyPalette(next.palette);
      saved.theme = next.theme; saved.palette = next.palette;
      const nameEl = document.querySelector('.user-name');
      if (nameEl) nameEl.textContent = displayName;
      emit('data-changed');
      toast('Settings saved ✓');
    } catch (e2) {
      console.error(e2);
      err.textContent = 'Could not save settings. Try again.';
    } finally {
      btn.disabled = false; btn.textContent = 'Save changes';
    }
  });

  // Leaving without saving → revert the preview
  return () => { applyTheme(state.prefs?.theme || saved.theme); applyPalette(state.prefs?.palette || saved.palette); };
}
