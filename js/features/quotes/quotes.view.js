/* Daily Classic Line card (top of the Calendar page). */
import { $, esc, toast } from '../../utils/dom.js';
import { todayISO } from '../../utils/date.js';
import { emit } from '../../core/store.js';
import { getTodayQuote, newQuote, listFavorites, saveFavorite, removeFavorite, quoteId } from './quotes.service.js';
import { getDiary, saveDiary } from '../diary/diary.service.js';

const SOURCE_LABEL = {
  QuoteSlate: 'Quotes powered by the QuoteSlate API',
  'randomapi.dev': 'via randomapi.dev',
  library: 'from your classics library',
  passage: '📚 from your saved passages',
};

export function mountQuoteCard(el) {
  let quote = null;
  let favs = [];
  let alive = true;

  el.innerHTML = `
    <section class="quote-card" aria-live="polite">
      <div class="quote-head">
        <span class="quote-label">📜 Daily line</span>
        <span class="quote-source muted small"></span>
      </div>
      <blockquote class="quote-text loading">Finding today's line…</blockquote>
      <p class="quote-by"></p>
      <div class="quote-actions">
        <button type="button" class="btn ghost small" data-act="shuffle">🔀 Shuffle</button>
        <button type="button" class="btn ghost small" data-act="fav">🤍 Save</button>
        <button type="button" class="btn ghost small" data-act="diary">📝 Add to diary</button>
      </div>
      <details class="quote-favs">
        <summary>❤️ Favorites (<span class="fav-count">0</span>)</summary>
        <ul class="fav-list"></ul>
      </details>
    </section>`;

  const textEl = $('.quote-text', el);
  const byEl = $('.quote-by', el);
  const srcEl = $('.quote-source', el);
  const favBtn = $('[data-act="fav"]', el);
  const buttons = el.querySelectorAll('.quote-actions button');

  const isFav = () => quote && favs.some((f) => f.id === quoteId(quote.text));

  function renderQuote() {
    if (!quote) return;
    textEl.classList.remove('loading');
    textEl.textContent = `“${quote.text}”`;
    byEl.innerHTML = `— <strong>${esc(quote.author)}</strong>${quote.work ? `, <em>${esc(quote.work)}</em>` : ''}`;
    srcEl.textContent = SOURCE_LABEL[quote.source] || '';
    favBtn.textContent = isFav() ? '❤️ Saved' : '🤍 Save';
  }

  function renderFavs() {
    $('.fav-count', el).textContent = favs.length;
    $('.fav-list', el).innerHTML = favs.length
      ? favs.map((f) => `
        <li class="fav-item" data-id="${esc(f.id)}">
          <div><q>${esc(f.text)}</q><small>— ${esc(f.author)}${f.work ? `, ${esc(f.work)}` : ''}</small></div>
          <button type="button" class="icon-btn small" data-act="unfav" aria-label="Remove from favorites">✕</button>
        </li>`).join('')
      : `<li class="empty">No favorites yet.</li>`;
    favBtn.textContent = isFav() ? '❤️ Saved' : '🤍 Save';
  }

  const busy = (on) => buttons.forEach((b) => { b.disabled = on; });

  async function loadFavs() {
    try { favs = await listFavorites(); } catch (e) { console.error(e); favs = []; }
    if (alive) renderFavs();
  }

  el.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;

    if (act === 'shuffle') {
      busy(true);
      try { quote = await newQuote(todayISO(), quote?.text); renderQuote(); }
      catch (err) { console.error(err); toast('Could not get a new quote', 'error'); }
      finally { busy(false); }
    }

    if (act === 'fav' && quote) {
      try {
        if (isFav()) await removeFavorite(quoteId(quote.text));
        else { await saveFavorite(quote); toast('Saved to favorites ❤️'); }
        await loadFavs();
      } catch (err) { console.error(err); toast('Could not update favorites', 'error'); }
    }

    if (act === 'unfav') {
      const id = e.target.closest('.fav-item').dataset.id;
      try { await removeFavorite(id); await loadFavs(); } catch (err) { toast('Could not remove', 'error'); }
    }

    if (act === 'diary' && quote) {
      busy(true);
      try {
        const date = todayISO();
        const existing = (await getDiary(date))?.text || '';
        const line = `“${quote.text}” — ${quote.author}${quote.work ? `, ${quote.work}` : ''}`;
        if (existing.includes(quote.text)) { toast('Already in today\'s diary'); return; }
        await saveDiary(date, existing.trim() ? `${existing.trimEnd()}\n\n${line}` : line);
        toast('Added to today\'s diary 📝');
        emit('data-changed');
      } catch (err) { console.error(err); toast('Could not add to diary', 'error'); }
      finally { busy(false); }
    }
  });

  (async () => {
    busy(true);
    try { quote = await getTodayQuote(); } catch (e) { console.error(e); }
    if (!alive) return;
    if (quote) renderQuote(); else textEl.textContent = 'No quote available right now.';
    busy(false);
    loadFavs();
  })();

  return () => { alive = false; };
}
