/* Diary section (autosave ~1s after you stop typing). Returns a cleanup that saves pending text. */
import { $, debounce, confirmDialog, toast } from '../../utils/dom.js';
import { getDiary, saveDiary, deleteDiary } from './diary.service.js';

export async function renderDiary(el, date) {
  el.innerHTML = `
    <div class="sec-head"><h3>📝 Diary</h3><span class="save-status muted small" aria-live="polite"></span></div>
    <textarea class="diary-text" rows="8" placeholder="How was your day?" aria-label="Diary entry"></textarea>
    <div class="sec-foot">
      <span class="muted small word-count"></span>
      <button type="button" class="btn ghost small danger diary-del">Delete entry</button>
    </div>`;

  const ta = $('.diary-text', el);
  const status = $('.save-status', el);
  const count = $('.word-count', el);
  const updateCount = () => {
    const words = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
    count.textContent = `${words} word${words === 1 ? '' : 's'}`;
  };

  try {
    const entry = await getDiary(date);
    ta.value = entry?.text || '';
  } catch (e) { console.error(e); status.textContent = 'Could not load'; }
  updateCount();

  const save = debounce(async () => {
    const text = ta.value;
    status.textContent = navigator.onLine ? 'Saving…' : 'Offline — will sync';
    try {
      if (text.trim()) await saveDiary(date, text);
      else await deleteDiary(date);
      status.textContent = navigator.onLine ? 'Saved ✓' : 'Offline — will sync';
    } catch (e) {
      console.error(e);
      status.textContent = 'Save failed';
      toast('Diary save failed', 'error');
    }
  }, 1000);

  ta.addEventListener('input', () => { status.textContent = 'Editing…'; updateCount(); save(); });
  ta.addEventListener('blur', () => save.flush());

  $('.diary-del', el).addEventListener('click', async () => {
    if (!ta.value.trim()) { toast('Nothing to delete'); return; }
    if (!(await confirmDialog('Delete this diary entry?'))) return;
    save.cancel();
    try {
      await deleteDiary(date);
      ta.value = ''; updateCount();
      status.textContent = 'Deleted';
    } catch (e) { toast('Delete failed', 'error'); }
  });

  return () => save.flush();
}
