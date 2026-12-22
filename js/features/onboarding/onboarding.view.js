/* First-login setup wizard: Profile → Preferences → Budget → Categories → Countdown */
import { $, esc } from '../../utils/dom.js';
import { currentMonthKey, monthLabel } from '../../utils/date.js';
import { applyTheme } from '../../core/theme.js';
import { state } from '../../core/store.js';
import { DEFAULT_CATEGORIES, savePrefs, setMonthBudget } from '../settings/settings.service.js';
import { mountCategoryEditor } from '../shared/categoryEditor.js';
import { budgetField, readBudget } from '../shared/budgetInput.js';
import { addCountdown } from '../countdown/countdown.service.js';

const STEPS = ['Profile', 'Preferences', 'Budget', 'Categories', 'Countdown'];
const TITLES = ['What should we call you?', 'Your preferences', 'Set your monthly budget', 'Expense categories', 'Anything to count down to?'];

export function renderOnboarding(root, user, onDone) {
  const data = {
    displayName: user.displayName || user.email?.split('@')[0] || '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    currency: 'PHP', weekStart: 'Mon', theme: 'system',
    budget: '', categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    cdTitle: '', cdTarget: '',
  };
  let step = 0;
  let catEditor = null;

  root.innerHTML = `
    <div class="onb-wrap"><div class="onb-card card">
      <div class="onb-progress"><div class="onb-bar"></div></div>
      <p class="onb-step muted small"></p>
      <h2 class="onb-title"></h2>
      <form class="onb-form" novalidate>
        <div class="onb-body"></div>
        <p class="form-error" aria-live="polite"></p>
        <div class="onb-actions">
          <button type="button" class="btn ghost onb-back">Back</button>
          <button class="btn primary onb-next">Next</button>
        </div>
      </form>
    </div></div>`;

  const body = $('.onb-body', root);
  const err = $('.form-error', root);
  const form = $('.onb-form', root);
  const backBtn = $('.onb-back', root);
  const nextBtn = $('.onb-next', root);

  function render() {
    err.textContent = '';
    $('.onb-bar', root).style.width = `${((step + 1) / STEPS.length) * 100}%`;
    $('.onb-step', root).textContent = `Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`;
    $('.onb-title', root).textContent = TITLES[step];
    backBtn.style.visibility = step === 0 ? 'hidden' : 'visible';
    nextBtn.textContent = step === STEPS.length - 1 ? 'Finish setup' : 'Next';

    if (step === 0) body.innerHTML = `
      <label class="field"><span>Display name</span><input name="displayName" maxlength="40" value="${esc(data.displayName)}" /></label>
      <p class="muted small">Timezone detected: <strong>${esc(data.timezone)}</strong></p>`;

    if (step === 1) body.innerHTML = `
      <label class="field"><span>Currency</span>
        <select name="currency">${['PHP', 'USD', 'EUR', 'JPY', 'SGD'].map((c) => `<option ${c === data.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="field"><span>Week starts on</span>
        <select name="weekStart"><option value="Mon" ${data.weekStart === 'Mon' ? 'selected' : ''}>Monday</option><option value="Sun" ${data.weekStart === 'Sun' ? 'selected' : ''}>Sunday</option></select></label>
      <label class="field"><span>Theme</span>
        <select name="theme">${['system', 'light', 'dark'].map((t) => `<option value="${t}" ${t === data.theme ? 'selected' : ''}>${t[0].toUpperCase() + t.slice(1)}</option>`).join('')}</select></label>`;

    if (step === 2) {
      state.prefs = { ...(state.prefs || {}), currency: data.currency }; // so the currency symbol matches
      body.innerHTML = `${budgetField('budget', `Budget for ${monthLabel(currentMonthKey())}`, data.budget)}
        <p class="muted small">This also becomes the default for future months. You can change any month later.</p>`;
    }

    if (step === 3) {
      body.innerHTML = `<p class="muted small">Edit names, emojis, and colors. "Others" is kept as a fallback.</p><div class="cat-editor"></div>`;
      catEditor = mountCategoryEditor($('.cat-editor', body), data.categories);
    }

    if (step === 4) body.innerHTML = `
      <p class="muted small">Optional — e.g. "SC-200 exam" or "Payday". Leave empty to skip.</p>
      <label class="field"><span>Title</span><input name="cdTitle" maxlength="60" value="${esc(data.cdTitle)}" placeholder="e.g. SC-200 exam" /></label>
      <label class="field"><span>Date & time</span><input type="datetime-local" name="cdTarget" value="${esc(data.cdTarget)}" /></label>`;

    body.querySelector('input:not([type=color]), select')?.focus();
  }

  // Live theme preview
  body.addEventListener('change', (e) => { if (e.target.name === 'theme') applyTheme(e.target.value); });

  /** Reads the current step into `data`. Returns an error message or ''. */
  function collect() {
    const f = form.elements;
    if (step === 0) {
      data.displayName = f.displayName.value.trim();
      if (!data.displayName) return 'Please enter a name.';
    }
    if (step === 1) {
      data.currency = f.currency.value; data.weekStart = f.weekStart.value; data.theme = f.theme.value;
    }
    if (step === 2) {
      const r = readBudget(f.budget);
      if (r.error) return r.error;
      data.budget = r.value;
    }
    if (step === 3) data.categories = catEditor.get();
    if (step === 4) {
      data.cdTitle = f.cdTitle.value.trim();
      data.cdTarget = f.cdTarget.value;
      if (data.cdTitle && !data.cdTarget) return 'Pick a date & time, or clear the title to skip.';
      if (!data.cdTitle && data.cdTarget) return 'Add a title, or clear the date to skip.';
      if (data.cdTarget && new Date(data.cdTarget) <= new Date()) return 'Pick a date in the future.';
    }
    return '';
  }

  backBtn.addEventListener('click', () => {
    if (step === 3 && catEditor) data.categories = catEditor.get();
    if (step > 0) { step--; render(); }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problem = collect();
    if (problem) { err.textContent = problem; return; }
    if (step < STEPS.length - 1) { step++; render(); return; }

    nextBtn.disabled = true; backBtn.disabled = true; nextBtn.textContent = 'Saving…';
    try {
      await savePrefs({
        displayName: data.displayName, timezone: data.timezone, currency: data.currency,
        weekStart: data.weekStart, theme: data.theme, categories: data.categories,
        defaultBudget: data.budget, onboarded: true,
      });
      await setMonthBudget(currentMonthKey(), data.budget);
      if (data.cdTitle) addCountdown({ title: data.cdTitle, target: data.cdTarget, pinned: true });
      await onDone();
    } catch (e2) {
      console.error(e2);
      err.textContent = 'Could not save. Check your connection and Firestore rules, then try again.';
      nextBtn.disabled = false; backBtn.disabled = false; nextBtn.textContent = 'Finish setup';
    }
  });

  render();
}
