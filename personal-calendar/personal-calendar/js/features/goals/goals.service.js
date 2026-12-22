/* Goals data: users/{uid}/goals/{YYYY-MM-DD} = { date, dayGoals:[{id,text,done}], hourly:{'09':'...'} } */
import { getOne, setOne, list } from '../../core/db.js';

export async function getGoals(date) {
  const d = await getOne(`goals/${date}`);
  return { dayGoals: d?.dayGoals || [], hourly: d?.hourly || {} };
}
export const saveGoals = (date, { dayGoals, hourly }) => setOne(`goals/${date}`, { date, dayGoals, hourly }, false);
export const listGoalsRange = (start, end) => list('goals', ['date', '>=', start], ['date', '<=', end]);
export const hasGoals = (g) => (g?.dayGoals?.length || 0) > 0 || Object.values(g?.hourly || {}).some((v) => v && v.trim());
