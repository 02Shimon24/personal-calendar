/* Savings data:
   users/{uid}/savingsGoals/{id} = { name, emoji, color, target|null, targetDate|null }
   users/{uid}/savingsTx/{id}    = { goalId, type:'deposit'|'withdraw', amount, date, month, note } */
import { addItem, updateItem, removeOne, list } from '../../core/db.js';

export const listGoals = async () =>
  (await list('savingsGoals')).sort((a, b) => (a.createdOrder || 0) - (b.createdOrder || 0) || String(a.name).localeCompare(String(b.name)));
export const addGoal = (g) => addItem('savingsGoals', { ...g, createdOrder: Date.now() });
export const updateGoal = (id, g) => updateItem('savingsGoals', id, g);

export const listTx = () => list('savingsTx');
export const listTxByMonth = (mk) => list('savingsTx', ['month', '==', mk]);
export const addTx = (t) => addItem('savingsTx', { ...t, month: t.date.slice(0, 7) });
export const updateTx = (id, t) => updateItem('savingsTx', id, { ...t, month: t.date.slice(0, 7) });
export const removeTx = (id) => removeOne(`savingsTx/${id}`);

/** Delete a goal AND its history (past months' budgets change accordingly). */
export async function deleteGoalWithHistory(goalId) {
  const txs = await list('savingsTx', ['goalId', '==', goalId]);
  await Promise.all(txs.map((t) => removeOne(`savingsTx/${t.id}`)));
  await removeOne(`savingsGoals/${goalId}`);
}

/** Move a goal's whole history to another goal, then delete it (budgets unchanged). */
export async function moveGoalHistory(fromId, toId) {
  const txs = await list('savingsTx', ['goalId', '==', fromId]);
  await Promise.all(txs.map((t) => updateItem('savingsTx', t.id, { goalId: toId })));
  await removeOne(`savingsGoals/${fromId}`);
}
