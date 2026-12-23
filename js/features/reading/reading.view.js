/* 📚 Reading page: currently reading, log sessions, passages, shelves. */
import { $, esc, toast, confirmDialog } from '../../utils/dom.js';
import { todayISO, shortDate } from '../../utils/date.js';
import {
  listBooks, addBook, updateBook, listSessions, listSessionsByDate, listPassages, addPassage, removePassage, logSession, deleteSession, deleteBook,
} from './reading.service.js';
import { bookProgress } from './reading.math.js';

const STATUS = { reading: 'Reading', want: 'Want to read', finished: 'Finished' };

export async function renderReading(outer) {
  outer.innerHTML = '<div class="rd-root"></div>';
  const container = outer.firstElementChild; // fresh element each visit → no stacked handlers
  let books = [];
  let sessions = [];
  let passages = [];
  let showAdd = false;
  let panel = { bookId: null, mode: null }; // log | passages | edit | history

  container.innerHTML = `
    <div class="page-head"><h1>Reading</h1><button type="button" class="btn primary small" data-act="add">+ Add book</button></div>
    <div class="rd-add"></div>
    <div class="rd-grid rd-current"></div>
    <section class="rd-shelf card"><h3>📚 Want to read</h3><div class="rd-shelf-list rd-want"></div></section>
    <section class="rd-shelf card"><h3>✅ Finished</h3><div class="rd-shelf-list rd-finished"></div></section>`;

  async function load() {
    try { [books, sessions, passages] = await Promise.all([listBooks(), listSessions(), listPassages()]); }
    catch (e) { console.error(e); toast('Could not load reading', 'error'); }
    render();
  }

  function bookFormHTML(b = null) {
    return `
      <form class="rd-form inset" data-book="${esc(b?.id || '')}" novalidate>
        <div class="form-row">
          <label class="field"><span>Title</span><input name="title" maxlength="120" value="${esc(b?.title || '')}" placeholder="The Brothers Karamazov" /></label>
          <label class="field"><span>Author</span><input name="author" maxlength="80" value="${esc(b?.author || '')}" placeholder="Fyodor Dostoevsky" /></label>
        </div>
        <div class="form-row">
          <label class="field"><span>Total pages</span><input name="totalPages" type="number" min="1" max="20000" inputmode="numeric" value="${b?.totalPages ?? ''}" /></label>
          <label class="field"><span>Shelf</span><select name="status">
            ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${(b?.status || 'reading') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        </div>
        <label class="field"><span>Finish by (optional)</span><input type="date" name="targetDate" value="${esc(b?.targetDate || '')}" /></label>
        <p class="form-error" aria-live="polite"></p>
        <div class="form-actions">
          <button class="btn primary small">${b ? 'Save' : 'Add book'}</button>
          <button type="button" class="btn ghost small" data-act="cancel">Cancel</button>
          ${b ? '<button type="button" class="btn ghost small danger" data-act="delete-book">Delete book</button>' : ''}
        </div>
      </form>`;
  }

  function panelHTML(b) {
    if (panel.bookId !== b.id) return '';
    if (panel.mode === 'edit') return bookFormHTML(b);
    if (panel.mode === 'log') return `
      <form class="rd-log inset" novalidate>
        <div class="form-row">
          <label class="field"><span>Read up to page</span><input name="toPage" type="number" min="${(b.currentPage || 0) + 1}" max="${b.totalPages}" inputmode="numeric" placeholder="${Math.min((b.currentPage || 0) + 20, b.totalPages)}" /></label>
          <label class="field"><span>Minutes (optional)</span><input name="minutes" type="number" min="1" max="1440" inputmode="numeric" /></label>
        </div>
        <label class="field"><span>Date</span><input type="date" name="date" value="${todayISO()}" /></label>
        <p class="form-error" aria-live="polite"></p>
        <div class="form-actions"><button class="btn primary small">Log session</button><button type="button" class="btn ghost small" data-act="cancel">Cancel</button></div>
      </form>`;
    if (panel.mode === 'history') {
      const ss = sessions.filter((s) => s.bookId === b.id).sort((x, y) => y.date.localeCompare(x.date) || y.toPage - x.toPage);
      return `<div class="inset">${ss.length ? ss.map((s) => `
        <div class="rd-session" data-session="${esc(s.id)}"><span>${shortDate(s.date)} · p.${s.fromPage}→${s.toPage} <span class="muted">(${s.pages} pages${s.minutes ? `, ${s.minutes} min` : ''})</span></span>
          <button type="button" class="icon-btn small" data-act="del-session" aria-label="Delete session">🗑</button></div>`).join('') : '<div class="empty">No sessions yet.</div>'}</div>`;
    }
    if (panel.mode === 'passages') {
      const ps = passages.filter((p) => p.bookId === b.id).sort((x, y) => (y.createdOrder || 0) - (x.createdOrder || 0));
      return `
        <div class="inset">
          <form class="rd-passage-form" novalidate>
            <label class="field"><span>Save a passage</span><textarea name="text" rows="3" maxlength="600" placeholder="A line you want to remember…"></textarea></label>
            <div class="inline-form" style="margin-top:8px">
              <input name="page" type="number" min="1" max="${b.totalPages}" inputmode="numeric" placeholder="Page" style="max-width:110px" />
              <button class="btn primary small">Save passage</button>
            </div>
            <p class="form-error" aria-live="polite"></p>
          </form>
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px">
            ${ps.map((p) => `<div class="rd-passage rd-passage-row" data-passage="${esc(p.id)}"><div><q>${esc(p.text)}</q>${p.page ? `<span class="muted small"> — p.${p.page}</span>` : ''}</div>
              <button type="button" class="icon-btn small" data-act="del-passage" aria-label="Delete passage">✕</button></div>`).join('')}
          </div>
        </div>`;
    }
    return '';
  }

  function render() {
    $('.rd-add', container).innerHTML = showAdd ? `<section class="card" style="margin-bottom:16px">${bookFormHTML()}</section>` : '';
    const today = todayISO();
    const reading = books.filter((b) => b.status === 'reading');
    $('.rd-current', container).innerHTML = reading.length ? reading.map((b) => {
      const p = bookProgress(b, today);
      const pc = passages.filter((x) => x.bookId === b.id).length;
      return `
        <article class="card rd-book" data-book="${esc(b.id)}">
          <div class="rd-top">
            <div><div class="rd-title">${esc(b.title)}</div><div class="muted small">${esc(b.author || '')}</div></div>
            <button type="button" class="icon-btn small" data-act="edit" aria-label="Edit book">✎</button>
          </div>
          <div class="progress"><div style="width:${p.pct}%"></div></div>
          <div class="rd-meta">
            <span>Page <strong>${b.currentPage || 0}</strong> / ${b.totalPages} (${Math.round(p.pct)}%)</span>
            ${p.perDay ? `<span>📅 Read <strong>${p.perDay} pages/day</strong> to finish by ${shortDate(b.targetDate)}</span>` : ''}
            ${p.overdue ? `<span style="color:var(--danger)">Target date passed · ${p.left} pages left</span>` : ''}
          </div>
          <div class="rd-actions">
            <button type="button" class="btn primary small" data-act="log">+ Log session</button>
            <button type="button" class="btn ghost small" data-act="passages">Passages (${pc})</button>
            <button type="button" class="btn ghost small" data-act="history">History</button>
          </div>
          ${panelHTML(b)}
        </article>`;
    }).join('') : '<div class="card empty">Not reading anything right now. Add a book or move one from "Want to read".</div>';

    const shelf = (status) => {
      const list = books.filter((b) => b.status === status);
      return list.length ? list.map((b) => `
        <div class="rd-shelf-item" data-book="${esc(b.id)}">
          <div class="exp-main"><span>${esc(b.title)}</span><span class="muted small">${esc(b.author || '')}${status === 'finished' && b.finishedDate ? ` · finished ${shortDate(b.finishedDate)}` : ` · ${b.totalPages} pages`}</span></div>
          ${status === 'want' ? '<button type="button" class="btn ghost small" data-act="start">Start reading</button>' : ''}
          <button type="button" class="icon-btn small" data-act="edit" aria-label="Edit book">✎</button>
        </div>
        ${panel.bookId === b.id && panel.mode === 'edit' ? bookFormHTML(b) : ''}`).join('') : '<div class="empty">Empty.</div>';
    };
    $('.rd-want', container).innerHTML = shelf('want');
    $('.rd-finished', container).innerHTML = shelf('finished');
  }

  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const bookId = btn.closest('[data-book]')?.dataset.book;
    const book = books.find((b) => b.id === bookId);

    if (act === 'add') { showAdd = !showAdd; panel = { bookId: null, mode: null }; render(); $('.rd-add input[name=title]', container)?.focus(); return; }
    if (act === 'cancel') { showAdd = false; panel = { bookId: null, mode: null }; render(); return; }
    if (['log', 'passages', 'history', 'edit'].includes(act)) {
      panel = panel.bookId === bookId && panel.mode === act ? { bookId: null, mode: null } : { bookId, mode: act };
      showAdd = false; render();
      $(`[data-book="${CSS.escape(bookId)}"] input[name=toPage]`, container)?.focus();
      return;
    }
    if (act === 'start') {
      try { await updateBook(bookId, { status: 'reading', startDate: todayISO() }); await load(); } catch (err) { toast('Could not update', 'error'); }
      return;
    }
    if (act === 'delete-book') {
      if (!(await confirmDialog(`Delete "${book.title}" with all its sessions and passages?`))) return;
      try { await deleteBook(bookId); panel = { bookId: null, mode: null }; await load(); toast('Book deleted'); } catch (err) { toast('Delete failed', 'error'); }
      return;
    }
    if (act === 'del-session') {
      const s = sessions.find((x) => x.id === btn.closest('[data-session]').dataset.session);
      if (!(await confirmDialog('Delete this session? The current page will be recalculated.'))) return;
      try { await deleteSession(s, book); await load(); } catch (err) { toast('Delete failed', 'error'); }
      return;
    }
    if (act === 'del-passage') {
      try { await removePassage(btn.closest('[data-passage]').dataset.passage); await load(); } catch (err) { toast('Delete failed', 'error'); }
    }
  });

  container.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const f = form.elements;
    const err = $('.form-error', form);
    if (err) err.textContent = '';
    const bookId = form.closest('[data-book]')?.dataset.book || form.dataset.book;
    const book = books.find((b) => b.id === bookId);

    if (form.classList.contains('rd-form')) {
      const title = f.title.value.trim();
      const totalPages = Number(f.totalPages.value);
      if (!title) { err.textContent = 'Add a title.'; return; }
      if (!Number.isInteger(totalPages) || totalPages < 1 || totalPages > 20000) { err.textContent = 'Total pages must be a whole number (1–20000).'; return; }
      if (book && totalPages < (book.currentPage || 0)) { err.textContent = `You're already on page ${book.currentPage}.`; return; }
      const data = { title, author: f.author.value.trim(), totalPages, status: f.status.value, targetDate: f.targetDate.value || null };
      if (data.status === 'reading' && !book?.startDate) data.startDate = todayISO();
      if (data.status === 'finished' && !book?.finishedDate) { data.finishedDate = todayISO(); data.currentPage = totalPages; }
      try {
        if (book) await updateBook(book.id, data); else addBook(data);
        showAdd = false; panel = { bookId: null, mode: null };
        await load(); toast(book ? 'Book updated ✓' : 'Book added ✓');
      } catch (e2) { console.error(e2); err.textContent = 'Could not save.'; }
      return;
    }

    if (form.classList.contains('rd-log')) {
      const toPage = Number(f.toPage.value);
      const minutes = f.minutes.value ? Number(f.minutes.value) : null;
      if (!Number.isInteger(toPage) || toPage <= (book.currentPage || 0) || toPage > book.totalPages) {
        err.textContent = `Enter a page between ${(book.currentPage || 0) + 1} and ${book.totalPages}.`; return;
      }
      if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)) { err.textContent = 'Minutes must be 1–1440.'; return; }
      if (!f.date.value) { err.textContent = 'Pick a date.'; return; }
      try {
        const done = await logSession(book, { date: f.date.value, toPage, minutes });
        panel = { bookId: null, mode: null };
        await load();
        toast(done ? `🎉 Finished "${book.title}"!` : `Logged ${toPage - (book.currentPage || 0)} pages ✓`);
      } catch (e2) { console.error(e2); err.textContent = 'Could not log session.'; }
      return;
    }

    if (form.classList.contains('rd-passage-form')) {
      const text = f.text.value.trim();
      const page = f.page.value ? Number(f.page.value) : null;
      if (!text) { err.textContent = 'Write the passage first.'; return; }
      if (page !== null && (!Number.isInteger(page) || page < 1 || page > book.totalPages)) { err.textContent = 'Invalid page number.'; return; }
      addPassage({ bookId, text, page });
      toast('Passage saved ✓ — it may appear in your Daily line');
      await load();
    }
  });

  await load();
}

/** Day panel section: sessions on that date + quick log. */
export async function renderDayReading(el, date) {
  let books = [];
  let sessions = [];
  async function load() {
    try {
      [books, sessions] = await Promise.all([listBooks(), listSessionsByDate(date)]);
    } catch (e) { console.error(e); }
    const reading = books.filter((b) => b.status === 'reading');
    const name = (id) => books.find((b) => b.id === id)?.title || '(deleted book)';
    const pages = sessions.reduce((s, x) => s + (Number(x.pages) || 0), 0);
    el.innerHTML = `
      <div class="sec-head"><h3>📚 Reading</h3><span class="muted small">${pages ? `${pages} pages` : ''}</span></div>
      ${sessions.map((s) => `<div class="rd-session"><span>${esc(name(s.bookId))} · p.${s.fromPage}→${s.toPage}${s.minutes ? ` · ${s.minutes} min` : ''}</span></div>`).join('')}
      ${reading.length ? `
        <form class="rd-day-row" novalidate style="margin-top:8px">
          <label class="field"><span>Book</span><select name="bookId">${reading.map((b) => `<option value="${esc(b.id)}">${esc(b.title)} (p.${b.currentPage || 0})</option>`).join('')}</select></label>
          <label class="field" style="max-width:120px"><span>Up to page</span><input name="toPage" type="number" inputmode="numeric" min="1" /></label>
          <button class="btn primary small">Log</button>
        </form>
        <p class="form-error" aria-live="polite"></p>`
        : '<p class="muted small">No book in progress. Add one on the Reading tab.</p>'}`;
  }
  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const err = el.querySelector('.form-error');
    const book = books.find((b) => b.id === f.bookId.value);
    const toPage = Number(f.toPage.value);
    if (!book || !Number.isInteger(toPage) || toPage <= (book.currentPage || 0) || toPage > book.totalPages) {
      err.textContent = `Enter a page between ${(book?.currentPage || 0) + 1} and ${book?.totalPages}.`; return;
    }
    try {
      const done = await logSession(book, { date, toPage });
      toast(done ? `🎉 Finished "${book.title}"!` : 'Logged ✓');
      await load();
    } catch (e2) { console.error(e2); err.textContent = 'Could not log.'; }
  });
  await load();
}
