/* Light / Dark / System mode + color palettes. Both cached in localStorage to avoid a flash on load. */
const mq = window.matchMedia('(prefers-color-scheme: dark)');
let mode = localStorage.getItem('theme') || 'system';
let palette = localStorage.getItem('palette') || 'sand';

/** Palettes shown in Settings. `swatch` = [background, accent] for the preview. */
export const PALETTES = [
  { id: 'sand', name: 'Sand', swatch: ['#FAF8F4', '#8C6E47'] },
  { id: 'slate', name: 'Slate', swatch: ['#F6F7F9', '#3F6390'] },
  { id: 'sage', name: 'Sage', swatch: ['#F6F8F5', '#4E7556'] },
  { id: 'ocean', name: 'Ocean', swatch: ['#F4F8FB', '#1F6F99'] },
  { id: 'rose', name: 'Rose', swatch: ['#FBF7F7', '#9A4E61'] },
  { id: 'graphite', name: 'Graphite', swatch: ['#F7F7F7', '#2B2B2B'] },
];

function syncMetaColor() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}

export function applyTheme(m = mode) {
  mode = ['light', 'dark', 'system'].includes(m) ? m : 'system';
  try { localStorage.setItem('theme', mode); } catch {}
  const dark = mode === 'dark' || (mode === 'system' && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  syncMetaColor();
}

export function applyPalette(p = palette) {
  palette = PALETTES.some((x) => x.id === p) ? p : 'sand';
  try { localStorage.setItem('palette', palette); } catch {}
  document.documentElement.dataset.palette = palette;
  syncMetaColor();
}

mq.addEventListener('change', () => { if (mode === 'system') applyTheme('system'); });

export const currentTheme = () => mode;
export const currentPalette = () => palette;
export const nextTheme = (m) => ({ light: 'dark', dark: 'system', system: 'light' })[m] || 'light';
export const themeIcon = (m) => ({ light: '☀️', dark: '🌙', system: '🖥️' })[m] || '🖥️';
export const themeName = (m) => ({ light: 'Light', dark: 'Dark', system: 'System' })[m] || 'System';
