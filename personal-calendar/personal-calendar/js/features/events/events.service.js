/* Events data: users/{uid}/events/{id} = { date, start, end, title, color, notes } */
import { addItem, updateItem, removeOne, list } from '../../core/db.js';

export const EVENT_COLORS = ['#B8996E', '#7A9E9F', '#B5838D', '#8DAA91', '#9A8FBF', '#D9A066'];

const sortEvents = (arr) => arr.sort((a, b) => (a.start || '99').localeCompare(b.start || '99'));
export const listEventsByDate = async (date) => sortEvents(await list('events', ['date', '==', date]));
export const listEventsRange = async (start, end) => sortEvents(await list('events', ['date', '>=', start], ['date', '<=', end]));
export const addEvent = (ev) => addItem('events', ev);
export const updateEvent = (id, ev) => updateItem('events', id, ev);
export const removeEvent = (id) => removeOne(`events/${id}`);
