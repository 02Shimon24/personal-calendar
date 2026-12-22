/* Countdown data: users/{uid}/countdowns/{id} = { title, target:'YYYY-MM-DDTHH:mm', pinned } */
import { addItem, updateItem, removeOne, list } from '../../core/db.js';

export const listCountdowns = async () =>
  (await list('countdowns')).sort((a, b) => new Date(a.target) - new Date(b.target));
export const addCountdown = (cd) => addItem('countdowns', cd);
export const removeCountdown = (id) => removeOne(`countdowns/${id}`);

/** Only one countdown can be pinned at a time. */
export async function setPinned(id, pinned) {
  const all = await listCountdowns();
  await Promise.all(all.map((c) => {
    const want = pinned && c.id === id;
    return c.pinned === want ? null : updateItem('countdowns', c.id, { pinned: want });
  }));
}

export function breakdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
