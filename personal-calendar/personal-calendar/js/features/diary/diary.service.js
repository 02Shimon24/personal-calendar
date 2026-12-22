/* Diary data: users/{uid}/diary/{YYYY-MM-DD} = { date, text } */
import { getOne, setOne, removeOne, list } from '../../core/db.js';

export const getDiary = (date) => getOne(`diary/${date}`);
export const saveDiary = (date, text) => setOne(`diary/${date}`, { date, text });
export const deleteDiary = (date) => removeOne(`diary/${date}`);
export const listDiaryRange = (start, end) => list('diary', ['date', '>=', start], ['date', '<=', end]);
