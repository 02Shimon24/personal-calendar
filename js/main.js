/* App wiring: auth → onboarding check → shell + router. */
import { $, toast } from './utils/dom.js';
import { state, emit } from './core/store.js';
import { watchAuth, logout } from './core/auth.js';
import { applyTheme, applyPalette, currentTheme, nextTheme, themeIcon, themeName } from './core/theme.js';
import { registerRoute, startRouter, stopRouter } from './core/router.js';
import { registerPWA } from './core/pwa.js';
import { getPrefs, savePrefs } from './features/settings/settings.service.js';
import { renderAuth } from './features/auth/auth.view.js';
import { renderOnboarding } from './features/onboarding/onboarding.view.js';
import { renderCalendar } from './features/calendar/calendar.view.js';
import { renderBudget } from './features/budget/budget.view.js';
import { renderReading } from './features/reading/reading.view.js';
import { renderReview } from './features/review/review.view.js';
import { renderCountdowns, startPinnedChip } from './features/countdown/countdown.view.js';
import { renderSettings } from './features/settings/settings.view.js';
import { initDayPanel, closeDayPanel } from './features/dayPanel/dayPanel.view.js';
import { ensureRecurring } from './features/recurring/recurring.service.js';
import { longDate, todayISO } from './utils/date.js';
import { renderBreakdown } from './features/breakdown/breakdown.view.js';

registerRoute('breakdown', renderBreakdown);
registerRoute('calendar', renderCalendar);
registerRoute('budget', renderBudget);
registerRoute('reading', renderReading);
registerRoute('review', renderReview);
registerRoute('countdown', renderCountdowns);
registerRoute('settings', renderSettings);

registerPWA();

const loader = $('#loader');
const authRoot = $('#auth-root');
const onbRoot = $('#onboarding-root');
const shell = $('#shell');
let routerStarted = false;
let stopChip = null;

function show(screen) {
  loader.hidden = screen !== 'loading';
  authRoot.hidden = screen !== 'auth';
  onbRoot.hidden = screen !== 'onboarding';
  shell.hidden = screen !== 'shell';
}

watchAuth(async (user) => {
  state.user = user;

  if (!user) {
    closeDayPanel(true);
    stopRouter(); routerStarted = false;
    stopChip?.(); stopChip = null;
    state.prefs = null;
    show('auth');
    renderAuth(authRoot);
    return;
  }

  show('loading');
  try {
    state.prefs = await getPrefs();
  } catch (err) {
    console.error(err);
    toast('Could not load your settings. Check your connection.', 'error');
  }

  if (!state.prefs?.onboarded) {
    show('onboarding');
    renderOnboarding(onbRoot, user, async () => {
      state.prefs = await getPrefs();
      enterApp();
    });
    return;
  }
  enterApp();
});

function enterApp() {
  applyTheme(state.prefs.theme || 'system');
  applyPalette(state.prefs.palette || 'sand');
  updateThemeButton();
  renderHeader();
  show('shell');
  initDayPanel();
  if (!routerStarted) { startRouter($('#view')); routerStarted = true; }
  stopChip?.();
  stopChip = startPinnedChip($('#pinned-chip'));
  // Add this month's due recurring expenses (e.g. commute) in the background
  ensureRecurring().then((n) => { if (n) { emit('data-changed'); toast(`Added ${n} recurring expense${n > 1 ? 's' : ''}`); } })
    .catch((e) => console.error('[recurring]', e));
}

function renderHeader() {
  const name = state.prefs?.displayName || state.user?.displayName || 'there';
  const h = new Date().getHours();
  const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  $('.greeting').textContent = `${hello}, ${name}`;
  $('.today-label').textContent = longDate(todayISO());
  $('.user-name').textContent = name;
  $('.avatar').textContent = name.trim().charAt(0).toUpperCase() || '?';
}

function updateThemeButton() {
  const btn = $('#theme-toggle');
  btn.textContent = themeIcon(currentTheme());
  btn.title = `Mode: ${themeName(currentTheme())} (click to change)`;
}

// Mode toggle: light → dark → system (color scheme is in Settings → Appearance)
$('#theme-toggle').addEventListener('click', async () => {
  const next = nextTheme(currentTheme());
  applyTheme(next);
  updateThemeButton();
  if (state.prefs) state.prefs.theme = next;
  toast(`Mode: ${themeName(next)}`);
  try { await savePrefs({ theme: next }); } catch (e) { console.error(e); }
});

// Sign out (any button with data-action="logout")
document.addEventListener('click', async (e) => {
  if (!e.target.closest('[data-action="logout"]')) return;
  try { await logout(); } catch (err) { toast('Sign out failed', 'error'); }
});

// Online / offline banner
const banner = $('#offline-banner');
const syncBanner = () => { banner.hidden = navigator.onLine; };
window.addEventListener('online', () => { syncBanner(); toast('Back online — syncing'); });
window.addEventListener('offline', syncBanner);
syncBanner();

// Keep greeting fresh if the tab stays open across hours
setInterval(() => { if (!shell.hidden) renderHeader(); }, 60_000);
