/* Light / Dark / System theme. Also cached in localStorage to avoid a flash on load. */
const mq = window.matchMedia('(prefers-color-scheme: dark)');
let mode = localStorage.getItem('theme') || 'system';

export function applyTheme(m = mode) {
  mode = ['light', 'dark', 'system'].includes(m) ? m : 'system';
  try { localStorage.setItem('theme', mode); } catch {}
  const dark = mode === 'dark' || (mode === 'system' && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1C1A17' : '#FAF8F4');
}
mq.addEventListener('change', () => { if (mode === 'system') applyTheme('system'); });

export const currentTheme = () => mode;
export const nextTheme = (m) => ({ light: 'dark', dark: 'system', system: 'light' })[m] || 'light';
export const themeIcon = (m) => ({ light: '☀️', dark: '🌙', system: '🖥️' })[m] || '🖥️';
export const themeName = (m) => ({ light: 'Light', dark: 'Dark', system: 'System' })[m] || 'System';
