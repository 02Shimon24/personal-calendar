/* Money formatting (default ₱ PHP). */
import { state } from '../core/store.js';

const cur = () => state.prefs?.currency || 'PHP';

export function money(n) {
  try { return new Intl.NumberFormat('en-PH', { style: 'currency', currency: cur() }).format(Number(n) || 0); }
  catch { return `₱${(Number(n) || 0).toFixed(2)}`; }
}
export function currencySymbol() {
  try {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: cur() })
      .formatToParts(0).find((p) => p.type === 'currency')?.value || '₱';
  } catch { return '₱'; }
}
/** '1,250.5' → 1250.5 ; invalid → NaN */
export function parseAmount(v) {
  const s = String(v ?? '').replace(/[^0-9.\-]/g, '');
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
