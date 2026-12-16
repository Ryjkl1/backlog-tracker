/**
 * Все обработчики событий: форма, делегирование на карточках, фильтры,
 * тема, экспорт/импорт и горячие клавиши.
 */

import {
  state,
  addItem,
  updateItem,
  deleteItem,
  restoreItem,
  setStatus,
  setRating,
  setFilter,
  resetFilters,
  setItems,
  setTheme,
} from './state.js';
import {
  openModal,
  closeModal,
  resetModal,
  restoreFocus,
  readForm,
  validateForm,
  getEditingId,
  setFormRating,
  getFormRating,
} from './modal.js';
import { showToast } from './ui.js';
import { downloadBackup, readBackupFile } from './storage.js';

const listEl = document.getElementById('backlog-list');
const dialog = document.getElementById('item-modal');
const form = document.getElementById('item-form');
const searchInput = document.getElementById('search-input');
const titleField = document.getElementById('field-title');
const ratingGroup = document.getElementById('form-rating');

/* ------------------------------------------------------------------ */
/* Вспомогательное                                                     */
/* ------------------------------------------------------------------ */

function findItem(id) {
  return state.items.find((item) => item.id === id) ?? null;
}

function cardElement(id) {
  return listEl.querySelector(`[data-id="${CSS.escape(id)}"]`);
}

function removeWithUndo(item) {
  const cards = [...listEl.querySelectorAll('[data-id]')];
  const index = cards.findIndex((card) => card.dataset.id === item.id);

  deleteItem(item.id);

  // Не теряем фокус: переходим на соседнюю карточку, иначе — на кнопку добавления.
  const remaining = listEl.querySelectorAll('[data-id]');
  const neighbour = remaining[Math.min(Math.max(index, 0), remaining.length - 1)];
  const focusTarget =
    neighbour?.querySelector('[data-action="edit"]') ?? document.getElementById('add-btn');
  focusTarget.focus();

  showToast(`«${item.title}» удалён`, {
    actionLabel: 'Вернуть',
    duration: 6000,
    onAction: () => {
      restoreItem(item);
      showToast('Восстановлено', { duration: 1800 });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Инициализация                                                       */
/* ------------------------------------------------------------------ */

export function initEvents() {
  /* ---------- Форма добавления / редактирования ---------- */
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    const data = readForm();
    const editingId = getEditingId();

    if (editingId) {
      const updated = updateItem(editingId, data);
      showToast('Изменения сохранены');
      // Карточку перерисовали, поэтому старое место фокуса уже detached —
      // возвращаемся на кнопку редактирования этой же карточки.
      closeModal(cardElement(updated?.id)?.querySelector('[data-action="edit"]'));
    } else {
      addItem(data);
      showToast(`«${data.title}» добавлен`);
      closeModal();
    }
  });

  titleField.addEventListener('input', () => titleField.setCustomValidity(''));

  document.getElementById('modal-close').addEventListener('click', () => closeModal());
  document.getElementById('modal-cancel').addEventListener('click', () => closeModal());

  // Esc закрывает <dialog> нативно; берём это на себя, чтобы форма сбросилась,
  // а фокус вернулся на место сразу, не дожидаясь события `close`.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeModal();
  });

  // Клик по подложке <dialog> закрывает окно (клики по форме всплывают от других целей).
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeModal();
  });

  // Esc и другие пути закрытия: сбрасываем форму, только если окно действительно закрыто
  // (задержанное событие не должно стереть форму, которую уже открыли заново).
  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      resetModal();
      restoreFocus();
    }
  });

  document.getElementById('form-rating').addEventListener('click', (event) => {
    const star = event.target.closest('[data-rating]');
    if (!star) return;

    const value = Number(star.dataset.rating);
    setFormRating(getFormRating() === value ? 0 : value);
  });

  /* ---------- Открытие окна ---------- */
  document.getElementById('add-btn').addEventListener('click', (event) => {
    openModal(null, event.currentTarget);
  });
  document.getElementById('empty-add-btn').addEventListener('click', (event) => {
    openModal(null, event.currentTarget);
  });
  document.getElementById('empty-reset-btn').addEventListener('click', resetFilters);

  /* ---------- Делегирование кликов по карточкам ---------- */
  listEl.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;

    const id = actionEl.closest('[data-id]')?.dataset.id;
    const item = id ? findItem(id) : null;
    if (!item) return;

    switch (actionEl.dataset.action) {
      case 'edit':
        openModal(item, actionEl);
        break;

      case 'delete':
        removeWithUndo(item);
        break;

      case 'rate': {
        const value = Number(actionEl.dataset.rating);
        const next = item.rating === value ? 0 : value;
        setRating(id, next);

        // После перерисовки возвращаем фокус на ту же звезду.
        cardElement(id)
          ?.querySelector(`[data-action="rate"][data-rating="${value}"]`)
          ?.focus();
        break;
      }
    }
  });

  /* ---------- Делегирование смены статуса ---------- */
  listEl.addEventListener('change', (event) => {
    const select = event.target.closest('select[data-action="status"]');
    if (!select) return;

    const id = select.closest('[data-id]')?.dataset.id;
    if (!id) return;

    setStatus(id, select.value);

    // После перерисовки возвращаем фокус на тот же селект, а если карточка
    // скрылась из-за фильтра — на сам фильтр статуса.
    const nextSelect = cardElement(id)?.querySelector('select[data-action="status"]');
    (nextSelect ?? document.getElementById('status-filter')).focus();
  });

  /* ---------- Фильтры ---------- */
  document.getElementById('category-filters').addEventListener('click', (event) => {
    const chip = event.target.closest('[data-category]');
    if (chip) setFilter({ category: chip.dataset.category });
  });

  document.getElementById('status-filter').addEventListener('change', (event) => {
    setFilter({ status: event.target.value });
  });

  document.getElementById('sort-select').addEventListener('change', (event) => {
    setFilter({ sort: event.target.value });
  });

  searchInput.addEventListener('input', (event) => {
    setFilter({ query: event.target.value });
  });

  /* ---------- Тема ---------- */
  document.getElementById('theme-toggle').addEventListener('click', () => {
    setTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  /* ---------- Экспорт / импорт ---------- */
  const importInput = document.getElementById('import-input');

  document.getElementById('export-btn').addEventListener('click', () => {
    if (!state.items.length) {
      showToast('Бэклог пуст — сохранять нечего');
      return;
    }
    downloadBackup(state.items);
    showToast('Бэкап скачан');
  });

  document.getElementById('import-btn').addEventListener('click', () => importInput.click());

  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    importInput.value = '';
    if (!file) return;

    try {
      const items = await readBackupFile(file);
      if (!items.length) {
        showToast('В файле не нашлось тайтлов');
        return;
      }
      setItems(items);
      showToast(`Импортировано тайтлов: ${items.length}`);
    } catch (error) {
      console.warn('[backlog] Импорт не удался:', error);
      showToast(error?.message || 'Не удалось прочитать файл', { duration: 6000 });
    }
  });

  /* ---------- Горячие клавиши ---------- */
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const isTyping =
      target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable);

    if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === '/') {
      event.preventDefault();
      searchInput.focus();
      return;
    }

    // «n» в русской раскладке — «т».
    if (event.key === 'n' || event.key === 'N' || event.key === 'т' || event.key === 'Т') {
      if (dialog.open) return;
      event.preventDefault();
      openModal();
    }
  });
}
