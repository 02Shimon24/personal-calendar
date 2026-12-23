/* Reading data:
   books/{id}           = { title, author, totalPages, currentPage, status: reading|want|finished, startDate, targetDate|null, finishedDate|null, createdOrder }
   readingSessions/{id} = { bookId, date, month, fromPage, toPage, pages, minutes|null }
   passages/{id}        = { bookId, text, page|null, createdOrder } */
import { addItem, updateItem, removeOne, list } from '../../core/db.js';
import { todayISO } from '../../utils/date.js';
import { pageFromSessions } from './reading.math.js';

export const listBooks = async () => (await list('books')).sort((a, b) => (b.createdOrder || 0) - (a.createdOrder || 0));
export const addBook = (b) => addItem('books', { currentPage: 0, finishedDate: null, createdOrder: Date.now(), ...b });
export const updateBook = (id, b) => updateItem('books', id, b);

export const listSessions = () => list('readingSessions');
export const listSessionsByDate = (date) => list('readingSessions', ['date', '==', date]);
export const listSessionsByMonth = (mk) => list('readingSessions', ['month', '==', mk]);

export const listPassages = () => list('passages');
export const addPassage = (p) => addItem('passages', { createdOrder: Date.now(), ...p });
export const removePassage = (id) => removeOne(`passages/${id}`);

/** Log reading up to `toPage`. Updates the book (and finishes it on the last page). */
export async function logSession(book, { date, toPage, minutes = null }) {
  const fromPage = Number(book.currentPage) || 0;
  addItem('readingSessions', {
    bookId: book.id, date, month: date.slice(0, 7), fromPage, toPage, pages: toPage - fromPage, minutes,
  });
  const done = toPage >= book.totalPages;
  await updateBook(book.id, {
    currentPage: toPage,
    ...(done ? { status: 'finished', finishedDate: date } : book.status === 'want' ? { status: 'reading', startDate: date } : {}),
  });
  return done;
}

/** Delete a session and recalculate the book's current page. */
export async function deleteSession(session, book) {
  await removeOne(`readingSessions/${session.id}`);
  const rest = (await list('readingSessions', ['bookId', '==', session.bookId]));
  const page = pageFromSessions(rest);
  if (book) {
    await updateBook(book.id, {
      currentPage: page,
      ...(book.status === 'finished' && page < book.totalPages ? { status: 'reading', finishedDate: null } : {}),
    });
  }
}

/** Delete a book with all its sessions and passages. */
export async function deleteBook(bookId) {
  const [s, p] = await Promise.all([
    list('readingSessions', ['bookId', '==', bookId]), list('passages', ['bookId', '==', bookId]),
  ]);
  await Promise.all([...s.map((x) => removeOne(`readingSessions/${x.id}`)), ...p.map((x) => removeOne(`passages/${x.id}`))]);
  await removeOne(`books/${bookId}`);
}

export const today = todayISO;
