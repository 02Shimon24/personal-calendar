/* Wishlist: users/{uid}/wishlist/{id}
   = { name, price, categoryId, link, note, addedAt(ms), cooldownHours, status: waiting|bought|dropped, decidedAt } */
import { addItem, updateItem, removeOne, list } from '../../core/db.js';

export const listWishlist = async () => (await list('wishlist')).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
export const addWish = (w) => addItem('wishlist', { status: 'waiting', addedAt: Date.now(), ...w });
export const updateWish = (id, w) => updateItem('wishlist', id, w);
export const removeWish = (id) => removeOne(`wishlist/${id}`);
