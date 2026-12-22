/* Tiny shared state + event bus. */
import { todayISO } from '../utils/date.js';

export const state = {
  user: null,            // Firebase user
  prefs: null,           // settings/prefs document
  selectedDate: todayISO(),
  viewMonth: todayISO().slice(0, 7),
  calendarMode: 'month', // month | week | day
};

const listeners = {};
export function on(evt, fn) {
  (listeners[evt] ??= new Set()).add(fn);
  return () => listeners[evt].delete(fn);
}
export function emit(evt, data) {
  listeners[evt]?.forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });
}
