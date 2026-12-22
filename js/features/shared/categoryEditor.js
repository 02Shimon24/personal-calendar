/* Reusable category editor (used by the setup wizard and Settings).
   const editor = mountCategoryEditor(el, categories);
   editor.get() → cleaned list, editor.removed() → deleted ids */
import { esc, uid } from '../../utils/dom.js';

export function mountCategoryEditor(el, initial) {
  let cats = initial.map((c) => ({ ...c }));
  const removed = new Set();

  function render() {
    el.innerHTML = `
      <div class="cat-list">
        ${cats.map((c, i) => `
          <div class="cat-row" data-i="${i}">
            <input class="cat-emoji" value="${esc(c.emoji)}" maxlength="4" aria-label="Emoji" />
            <input class="cat-name" value="${esc(c.name)}" maxlength="24" aria-label="Category name" />
            <input type="color" class="cat-color" value="${esc(c.color)}" aria-label="Color" />
            <button type="button" class="icon-btn small cat-del" aria-label="Delete ${esc(c.name)}"
              ${c.id === 'others' ? 'disabled title="Others can\'t be deleted"' : ''}>✕</button>
          </div>`).join('')}
      </div>
      <button type="button" class="btn ghost small cat-add">+ Add category</button>`;
  }

  el.addEventListener('input', (e) => {
    const row = e.target.closest('.cat-row');
    if (!row) return;
    const c = cats[row.dataset.i];
    if (e.target.classList.contains('cat-emoji')) c.emoji = e.target.value;
    if (e.target.classList.contains('cat-name')) c.name = e.target.value;
    if (e.target.classList.contains('cat-color')) c.color = e.target.value;
  });

  el.addEventListener('click', (e) => {
    if (e.target.closest('.cat-add')) {
      if (cats.length >= 20) return;
      cats.push({ id: uid(), name: 'New category', emoji: '🏷️', color: '#B8996E' });
      render();
      const inputs = el.querySelectorAll('.cat-name');
      inputs[inputs.length - 1]?.select();
      return;
    }
    const del = e.target.closest('.cat-del');
    if (del) {
      const i = Number(del.closest('.cat-row').dataset.i);
      if (cats[i].id === 'others') return;
      removed.add(cats[i].id);
      cats.splice(i, 1);
      render();
    }
  });

  render();

  return {
    get: () => {
      const list = cats.map((c) => ({ ...c, name: c.name.trim() || 'Untitled', emoji: c.emoji.trim() || '🏷️' }));
      if (!list.some((c) => c.id === 'others')) list.push({ id: 'others', name: 'Others', emoji: '📦', color: '#A8A29A' });
      return list;
    },
    removed: () => [...removed],
  };
}
