/* Generic Firestore helpers. All data lives under users/{uid}/...
   Writes don't block the UI when offline — they're queued and synced later. */
import { db } from './firebase.js';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { state } from './store.js';

const base = () => {
  if (!state.user) throw new Error('Not signed in');
  return `users/${state.user.uid}`;
};
const docRef = (path) => doc(db, `${base()}/${path}`);
const colRef = (name) => collection(db, `${base()}/${name}`);

// Offline: Firestore only resolves writes after the server confirms.
// So when offline we don't wait — the write is queued locally.
function commit(promise) {
  if (!navigator.onLine) { promise.catch((e) => console.error('Queued write failed', e)); return Promise.resolve(); }
  return promise;
}

export async function getOne(path) {
  const snap = await getDoc(docRef(path));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export const setOne = (path, data, merge = true) =>
  commit(setDoc(docRef(path), { ...data, updatedAt: serverTimestamp() }, { merge }));

export const removeOne = (path) => commit(deleteDoc(docRef(path)));

/** Adds a doc with an auto id; returns the id immediately (works offline). */
export function addItem(col, data) {
  const ref = doc(colRef(col));
  commit(setDoc(ref, { ...data, createdAt: serverTimestamp() }));
  return ref.id;
}

export const updateItem = (col, id, data) =>
  commit(updateDoc(docRef(`${col}/${id}`), { ...data, updatedAt: serverTimestamp() }));

/** list('expenses', ['month','==','2026-12'], ...) */
export async function list(col, ...conditions) {
  const ref = colRef(col);
  const q = conditions.length ? query(ref, ...conditions.map(([f, op, v]) => where(f, op, v))) : ref;
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
