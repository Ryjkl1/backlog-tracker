/**
 * Отрисовка интерфейса: карточки, статистика, панель фильтров, тема, тосты.
 * Модуль только читает состояние и пишет в DOM — никаких обработчиков.
 */

const CATEGORY_META = {
  game: { label: 'Игра', icon: '🎮' },
  movie: { label: 'Фильм', icon: '🎬' },
  book: { label: 'Книга', icon: '📖' },
};

const listEl = document.getElementById('backlog-list');
const emptyEl = document.getElementById('empty-state');
const emptyTitle = document.getElementById('empty-title');
const emptyText = document.getElementById('empty-text');
const emptyAddBtn = document.getElementById('empty-add-btn');
const emptyResetBtn = document.getElementById('empty-reset-btn');
const listStatus = document.getElementById('list-status');
const cardTemplate = document.getElementById('card-template');

const shortDate = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/* ------------------------------------------------------------------ */
/* Карточки                                                            */
/* ------------------------------------------------------------------ */

function buildCard(item) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  const meta = CATEGORY_META[item.category] ?? CATEGORY_META.game;

  card.dataset.id = item.id;
  card.dataset.status = item.status;

  const badge = card.querySelector('[data-role="category"]');
  badge.textContent = `${meta.icon} ${meta.label}`;
  badge.dataset.category = item.category;

  card.querySelector('[data-role="title"]').textContent = item.title;

  const notes = card.querySelector('[data-role="notes"]');
  if (item.notes) {
    notes.textContent = item.notes;
  } else {
    notes.remove();
  }

  const ratingGroup = card.querySelector('[data-role="rating"]');
  ratingGroup.setAttribute(
    'aria-label',
    item.rating ? `Рейтинг ${item.rating} из 5` : 'Без оценки',
  );

  for (const star of card.querySelectorAll('[data-action="rate"]')) {
    const value = Number(star.dataset.rating);
    const isOn = value <= item.rating;
    star.classList.toggle('is-on', isOn);
    star.setAttribute('aria-pressed', String(value === item.rating));
    star.setAttribute('aria-label', `Оценка ${value} из 5`);
  }

  const select = card.querySelector('[data-action="status"]');
  select.value = item.status;
  select.dataset.status = item.status;
  select.setAttribute('aria-label', `Статус: ${item.title}`);

  const editBtn = card.querySelector('[data-action="edit"]');
  const deleteBtn = card.querySelector('[data-action="delete"]');
  editBtn.setAttribute('aria-label', `Редактировать «${item.title}»`);
  deleteBtn.setAttribute('aria-label', `Удалить «${item.title}»`);

  const date = card.querySelector('[data-role="date"]');
  const dateValue = new Date(item.createdAt);

  if (Number.isNaN(dateValue.getTime())) {
    date.remove();
  } else {
    date.textContent = shortDate.format(dateValue);
    date.dateTime = dateValue.toISOString();
    date.title = `Добавлено ${shortDate.format(dateValue)}`;
  }

  return card;
}

export function renderList(items, total) {
  const fragment = document.createDocumentFragment();
  for (const item of items) fragment.append(buildCard(item));
  listEl.replaceChildren(fragment);

  const isEmpty = items.length === 0;
  listEl.hidden = isEmpty;
  emptyEl.hidden = !isEmpty;

  if (isEmpty) {
    const filtered = total > 0;
    emptyTitle.textContent = filtered ? 'Ничего не найдено' : 'Бэклог пуст';
    emptyText.textContent = filtered
      ? 'Попробуйте изменить фильтры или поисковый запрос.'
      : 'Добавьте первый тайтл — игру, фильм или книгу, которую хочется пройти, посмотреть или прочитать.';
    emptyAddBtn.hidden = filtered;
    emptyResetBtn.hidden = !filtered;
  }

  listStatus.textContent = total === 0
    ? 'Бэклог пуст'
    : `Показано ${items.length} из ${total}`;
}

/* ------------------------------------------------------------------ */
/* Статистика                                                          */
/* ------------------------------------------------------------------ */

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = String(value);
}

export function renderStats(stats) {
  setText('stat-total', stats.total);
  setText('stat-done', stats.done);
  setText('stat-in-progress', stats.inProgress);
  setText('stat-planned', stats.planned);
  setText('stat-completion', `${stats.completion}%`);

  const bar = document.getElementById('completion-bar');
  const track = document.getElementById('completion-track');

  if (bar) bar.style.width = `${stats.completion}%`;

  if (track) {
    track.setAttribute('aria-valuenow', String(stats.completion));
    track.setAttribute('aria-valuetext', `Завершено ${stats.completion}%`);
  }
}

/* ------------------------------------------------------------------ */
/* Панель фильтров                                                     */
/* ------------------------------------------------------------------ */

export function renderControls(filters) {
  for (const chip of document.querySelectorAll('#category-filters [data-category]')) {
    const active = chip.dataset.category === filters.category;
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-pressed', String(active));
  }

  const statusFilter = document.getElementById('status-filter');
  if (statusFilter && statusFilter.value !== filters.status) {
    statusFilter.value = filters.status;
  }

  const sortSelect = document.getElementById('sort-select');
  if (sortSelect && sortSelect.value !== filters.sort) {
    sortSelect.value = filters.sort;
  }

  const searchInput = document.getElementById('search-input');
  if (
    searchInput &&
    searchInput.value !== filters.query &&
    document.activeElement !== searchInput
  ) {
    searchInput.value = filters.query;
  }
}

/* ------------------------------------------------------------------ */
/* Тема                                                                */
/* ------------------------------------------------------------------ */

export function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';

  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(isDark));
    toggle.setAttribute('aria-label', isDark ? 'Включить светлую тему' : 'Включить тёмную тему');
    toggle.title = isDark ? 'Включить светлую тему' : 'Включить тёмную тему';

    const icon = toggle.querySelector('[data-theme-icon]');
    if (icon) icon.textContent = isDark ? '☀️' : '🌙';
  }

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = isDark ? '#0d0f16' : '#f4f5fa';
}

/* ------------------------------------------------------------------ */
/* Тосты                                                               */
/* ------------------------------------------------------------------ */

let hideTimer = null;
let removeTimer = null;

export function showToast(message, { actionLabel, onAction, duration = 4500 } = {}) {
  const toast = document.getElementById('toast');
  const text = document.getElementById('toast-text');
  const action = document.getElementById('toast-action');
  if (!toast || !text || !action) return;

  clearTimeout(hideTimer);
  clearTimeout(removeTimer);

  text.textContent = message;
  action.hidden = !actionLabel;
  action.textContent = actionLabel ?? '';
  action.onclick = () => {
    hideToast();
    if (onAction) onAction();
  };

  toast.hidden = false;
  // Форсируем reflow, чтобы сработал transition появления.
  void toast.offsetWidth;
  toast.classList.add('is-visible');

  hideTimer = setTimeout(hideToast, duration);
}

export function hideToast() {
  const toast = document.getElementById('toast');
  if (!toast) return;

  clearTimeout(hideTimer);
  toast.classList.remove('is-visible');
  removeTimer = setTimeout(() => {
    toast.hidden = true;
  }, 180);
}
