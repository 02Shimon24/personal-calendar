/* =========================================================
   Daily Classic Line — data layer
   Order: ① today's cached quote (Firestore)
          ② sometimes (Settings: ~1 in N days) one of YOUR saved reading passages
          ③ quote pool from APIs (cached on device, refilled ~monthly)
               a. QuoteSlate  — filtered to classical authors
               b. randomapi.dev — public-domain quotes (backup)
          ④ built-in classics.js (always works, even offline)
   Firestore: users/{uid}/quoteDaily/{YYYY-MM-DD}, users/{uid}/quoteFavorites/{id}
   ========================================================= */
import { getOne, setOne, removeOne, list } from '../../core/db.js';
import { state } from '../../core/store.js';
import { todayISO } from '../../utils/date.js';
import CLASSICS from './classics.js';

/* Author keywords considered "classical" (case-insensitive "contains" match). Edit freely. */
export const CLASSIC_AUTHOR_KEYS = [
  'dostoevsk', 'tolstoy', 'marcus aurelius', 'seneca', 'epictetus', 'jane austen', 'dickens',
  'shakespeare', 'thoreau', 'emerson', 'confucius', 'lao tzu', 'laozi', 'sun tzu', 'aristotle',
  'plato', 'socrates', 'victor hugo', 'mark twain', 'oscar wilde', 'cervantes', 'goethe',
  'benjamin franklin', 'brontë', 'bronte', 'mary shelley', 'homer', 'dante', 'voltaire',
  'montaigne', 'tagore', 'rumi', 'chekhov', 'kafka', 'nietzsche', 'cicero', 'ovid', 'virgil',
];

const POOL_KEY = 'quotes.pool.v1';
const AUTHORS_KEY = 'quotes.qsAuthors.v1';
const FAIL_KEY = 'quotes.lastFail.v1';
const POOL_MAX_AGE = 30 * 864e5;   // refill pool at most ~monthly
const RETRY_AFTER = 6 * 36e5;      // after a failed fetch, wait 6h before trying again
const MAX_LEN = 320;

/* ---------- helpers ---------- */
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const isClassic = (author) => CLASSIC_AUTHOR_KEYS.some((k) => String(author || '').toLowerCase().includes(k));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function norm(text, author, work, source) {
  text = String(text || '').trim();
  if (!text || text.length > MAX_LEN) return null;
  return { text, author: String(author || '').trim() || 'Unknown', work: work ? String(work).trim() : '', source };
}

async function fetchJSON(url, ms = 7000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(t); }
}

/* ---------- Source A: QuoteSlate (https://quoteslate.vercel.app) ---------- */
async function quoteSlateClassicAuthors() {
  const cached = read(AUTHORS_KEY);
  if (cached && Date.now() - cached.at < POOL_MAX_AGE) return cached.names;
  const d = await fetchJSON('https://quoteslate.vercel.app/api/authors');
  let names = [];
  if (Array.isArray(d)) names = d.map((x) => (typeof x === 'string' ? x : x?.name || x?.author)).filter(Boolean);
  else if (d && typeof d === 'object') names = Object.keys(d.authors && typeof d.authors === 'object' ? d.authors : d);
  const classic = names.filter(isClassic);
  write(AUTHORS_KEY, { at: Date.now(), names: classic });
  return classic;
}

async function fromQuoteSlate() {
  const authors = await quoteSlateClassicAuthors();
  if (!authors.length) throw new Error('QuoteSlate: no classical authors found');
  const url = `https://quoteslate.vercel.app/api/quotes/random?authors=${encodeURIComponent(authors.join(','))}&count=50`;
  const d = await fetchJSON(url);
  const arr = Array.isArray(d) ? d : [d];
  return arr.map((q) => norm(q?.quote ?? q?.content ?? q?.text, q?.author, null, 'QuoteSlate')).filter(Boolean);
}

/* ---------- Source B: randomapi.dev (public-domain quotes) ---------- */
async function fromRandomApi() {
  const d = await fetchJSON('https://randomapi.dev/api/quotes?count=100');
  const arr = Array.isArray(d) ? d : (d?.data || []);
  return arr
    .map((q) => norm(q?.text ?? q?.quote ?? q?.content, q?.author, q?.work ?? q?.source ?? q?.book, 'randomapi.dev'))
    .filter(Boolean);
}

const SOURCES = [fromQuoteSlate, fromRandomApi];

/* ---------- Pool (cached on this device) ---------- */
async function getPool() {
  const pool = read(POOL_KEY);
  const fresh = pool && Date.now() - pool.at < POOL_MAX_AGE && pool.quotes?.length >= 3;
  if (fresh) return pool;

  const lastFail = read(FAIL_KEY) || 0;
  if (!navigator.onLine || Date.now() - lastFail < RETRY_AFTER) return pool || { at: 0, quotes: [] };

  for (const source of SOURCES) {
    try {
      const quotes = await source();
      if (quotes.length) {
        const next = { at: Date.now(), quotes: shuffle(quotes) };
        write(POOL_KEY, next);
        return next;
      }
    } catch (e) { console.warn('[quotes]', source.name, 'failed:', e.message); }
  }
  write(FAIL_KEY, Date.now());
  return pool || { at: 0, quotes: [] };
}

function pickLibrary(avoidText, seedDate) {
  const options = CLASSICS.filter((q) => q.text !== avoidText);
  let i;
  if (seedDate) { // same date → same quote
    const n = [...seedDate].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    i = n % options.length;
  } else i = Math.floor(Math.random() * options.length);
  return { ...options[i], source: 'library' };
}

/* ---------- Your saved passages (Reading tab) ---------- */
/** Settings → "Passages in Daily line": 0 = never, otherwise ~1 in N days (default 4). */
const passageEvery = () => {
  const n = state.prefs?.passageEvery;
  return n === 0 ? 0 : (Number(n) || 4);
};

async function pickPassage(avoidText) {
  const every = passageEvery();
  if (!every || Math.random() >= 1 / every) return null;
  try {
    const [passages, books] = await Promise.all([list('passages'), list('books')]);
    const options = passages.filter((p) => p.text && p.text !== avoidText && p.text.length <= 400);
    if (!options.length) return null;
    const p = options[Math.floor(Math.random() * options.length)];
    const b = books.find((x) => x.id === p.bookId);
    return { text: p.text, author: b?.author || 'Unknown', work: b?.title || '', source: 'passage' };
  } catch (e) { console.error(e); return null; }
}

/* ---------- Public API ---------- */
/** A new quote for `date` (avoids repeating `avoidText`). Saves it as that day's quote. */
export async function newQuote(date = todayISO(), avoidText = null) {
  let q = await pickPassage(avoidText);
  if (!q) {
    const pool = await getPool();
    while (pool.quotes.length && !q) {
      const c = pool.quotes.shift();
      if (c.text !== avoidText) q = c;
    }
    if (pool.at) write(POOL_KEY, pool);
  }
  if (!q) q = pickLibrary(avoidText, avoidText ? null : date);
  const rec = { date, text: q.text, author: q.author, work: q.work || '', source: q.source };
  setOne(`quoteDaily/${date}`, rec, false).catch((e) => console.error(e));
  return rec;
}

/** Today's quote (same all day, across devices). */
export async function getTodayQuote() {
  const date = todayISO();
  try {
    const saved = await getOne(`quoteDaily/${date}`);
    if (saved?.text) return saved;
  } catch (e) { console.error(e); }
  return newQuote(date);
}

/* ---------- Favorites ---------- */
export const quoteId = (text) => 'q' + [...text].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381).toString(36);
export const listFavorites = async () => (await list('quoteFavorites')).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
export const saveFavorite = (q) =>
  setOne(`quoteFavorites/${quoteId(q.text)}`, { text: q.text, author: q.author, work: q.work || '', savedAt: Date.now() }, false);
export const removeFavorite = (id) => removeOne(`quoteFavorites/${id}`);
