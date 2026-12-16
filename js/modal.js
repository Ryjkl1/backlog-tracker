/**
 * Нативное модальное окно <dialog>: заполнение формы и чтение данных.
 */

import { clampRating } from './state.js';

const dialog = document.getElementById('item-modal');
const form = document.getElementById('item-form');
const titleEl = document.getElementById('modal-title');
const submitBtn = document.getElementById('modal-submit');
const ratingGroup = document.getElementById('form-rating');
const ratingField = document.getElementById('field-rating');

const fields = {
  title: document.getElementById('field-title'),
  category: document.getElementById('field-category'),
  status: document.getElementById('field-status'),
  notes: document.getElementById('field-notes'),
};

let editingId = null;
let lastTrigger = null;
let focusHandled = false;

export function getEditingId() {
  return editingId;
}

/** Открывает окно: без аргумента — создание, с элементом — редактирование. */
export function openModal(item = null, trigger = null) {
  // Запоминаем, откуда открыли окно, чтобы вернуть туда фокус.
  // body не считается: focus() на нём ничего не делает.
  const active = document.activeElement;
  lastTrigger =
    trigger instanceof HTMLElement
      ? trigger
      : active instanceof HTMLElement && active !== document.body
        ? active
        : null;
  focusHandled = false;
  editingId = item?.id ?? null;

  form.reset();
  fields.title.value = item?.title ?? '';
  fields.category.value = item?.category ?? 'game';
  fields.status.value = item?.status ?? 'planned';
  fields.notes.value = item?.notes ?? '';
  fields.title.setCustomValidity('');

  setFormRating(item?.rating ?? 0);

  titleEl.textContent = item ? 'Редактировать тайтл' : 'Новый тайтл';
  submitBtn.textContent = item ? 'Сохранить' : 'Добавить';

  if (!dialog.open) dialog.showModal();

  requestAnimationFrame(() => {
    fields.title.focus();
    if (item) fields.title.select();
  });
}

/**
 * Закрывает окно и возвращает фокус на элемент, с которого его открыли.
 * focusTarget — необязательная замена: например, кнопка перерисованной карточки.
 */
export function closeModal(focusTarget = null) {
  if (dialog.open) dialog.close();
  // Не полагаемся только на асинхронное событие `close`: сбрасываем форму сразу.
  resetModal();

  const candidate = focusTarget ?? lastTrigger;
  const usable = candidate?.isConnected && candidate.getClientRects().length > 0;
  const target = usable ? candidate : document.getElementById('add-btn');
  lastTrigger = null;
  focusHandled = true;
  target?.focus();
}

/** Возвращает фокус после закрытия через Esc. */
export function restoreFocus() {
  // Не уводим фокус из уже открытого заново окна.
  if (dialog.open) return;

  // closeModal() уже вернул фокус, а событие `close` может прийти позже.
  if (focusHandled) {
    focusHandled = false;
    return;
  }

  const usable = lastTrigger?.isConnected && lastTrigger.getClientRects().length > 0;
  const target = usable ? lastTrigger : document.getElementById('add-btn');
  lastTrigger = null;
  target?.focus();
}

export function resetModal() {
  editingId = null;
  form.reset();
  setFormRating(0);
  fields.title.setCustomValidity('');
}

export function setFormRating(value) {
  const rating = clampRating(value);

  ratingField.value = String(rating);
  ratingGroup.dataset.value = String(rating);

  for (const star of ratingGroup.querySelectorAll('[data-rating]')) {
    const isOn = Number(star.dataset.rating) <= rating;
    star.classList.toggle('is-on', isOn);
    star.setAttribute('aria-pressed', String(isOn));
  }
}

export function getFormRating() {
  return Number(ratingField.value) || 0;
}

/** Проверяет форму нативными средствами (required + пробелы). */
export function validateForm() {
  const title = fields.title.value.trim();
  fields.title.setCustomValidity(title ? '' : 'Введите название тайтла');
  return form.reportValidity();
}

/** Собирает данные формы в объект элемента бэклога. */
export function readForm() {
  const data = new FormData(form);

  return {
    title: String(data.get('title') ?? '').trim(),
    category: String(data.get('category') ?? 'game'),
    status: String(data.get('status') ?? 'planned'),
    rating: clampRating(data.get('rating')),
    notes: String(data.get('notes') ?? '').trim(),
  };
}
