/**
 * Состояние приложения и чистые функции работы с коллекцией.
 * Модуль не знает про DOM: только данные, фильтры и подписчики.
 */

export const CATEGORIES = ['game', 'movie', 'book'];
export const STATUSES = ['planned', 'in-progress', 'done', 'dropped'];

export const DEFAULT_FILTERS = Object.freeze({
  category: 'all',
  status: 'all',
  query: '',
  sort: 'createdAt-desc',
});

export const state = {
  items: [],
  filters: { ...DEFAULT_FILTERS },
  theme: 'light',
};

/* ------------------------------------------------------------------ */
/* Подписки                                                            */
/* ------------------------------------------------------------------ */

const listeners = new Set();

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notify() {
  for (const listener of listeners) listener(state);
}

/* ------------------------------------------------------------------ */
/* Чистые функции                                                      */
/* ------------------------------------------------------------------ */

export function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Больше этого значения Date уже не существует (Invalid Date).
const MAX_TIMESTAMP = 8.64e15;

export function clampRating(value) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return 0;
  return Math.min(5, Math.max(0, number));
}

/** Приводит произвольный объект к валидному элементу бэклога. */
export function createItem(data = {}) {
  // null, строка или число вместо объекта не должны ронять импорт/загрузку.
  const source = data && typeof data === 'object' ? data : {};
  const createdAt = Number(source.createdAt);

  return {
    id: source.id ? String(source.id) : createId(),
    title: String(source.title ?? '').trim(),
    category: CATEGORIES.includes(source.category) ? source.category : 'game',
    status: STATUSES.includes(source.status) ? source.status : 'planned',
    rating: clampRating(source.rating),
    notes: String(source.notes ?? '').trim(),
    createdAt:
      Number.isFinite(createdAt) && createdAt > 0 && createdAt <= MAX_TIMESTAMP
        ? createdAt
        : Date.now(),
  };
}

/** Приводит список к валидным элементам, отбрасывая пустые и дубли id. */
export function normalizeItems(list) {
  const seen = new Set();
  const items = [];

  for (const raw of Array.isArray(list) ? list : []) {
    const item = createItem(raw);
    if (!item.title) continue;
    if (seen.has(item.id)) item.id = createId();
    seen.add(item.id);
    items.push(item);
  }

  return items;
}

export function filterItems(items, filters) {
  const query = String(filters.query ?? '').trim().toLowerCase();

  return items.filter((item) => {
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.status !== 'all' && item.status !== filters.status) return false;
    if (query && !item.title.toLowerCase().includes(query)) return false;
    return true;
  });
}

export function sortItems(items, sort = DEFAULT_FILTERS.sort) {
  const [field, direction = 'desc'] = String(sort).split('-');
  const factor = direction === 'asc' ? 1 : -1;
  const sorted = [...items];

  switch (field) {
    case 'title':
      sorted.sort(
        (a, b) => a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' }) * factor,
      );
      break;
    case 'rating':
      sorted.sort(
        (a, b) => (a.rating - b.rating) * factor || b.createdAt - a.createdAt,
      );
      break;
    default:
      sorted.sort((a, b) => (a.createdAt - b.createdAt) * factor);
  }

  return sorted;
}

export function computeStats(items) {
  let done = 0;
  let inProgress = 0;
  let planned = 0;
  let dropped = 0;

  for (const item of items) {
    if (item.status === 'done') done += 1;
    else if (item.status === 'in-progress') inProgress += 1;
    else if (item.status === 'planned') planned += 1;
    else if (item.status === 'dropped') dropped += 1;
  }

  const total = items.length;

  return {
    total,
    done,
    inProgress,
    planned,
    dropped,
    completion: total ? Math.round((done / total) * 100) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Действия (мутируют state и уведомляют подписчиков)                  */
/* ------------------------------------------------------------------ */

export function setItems(items) {
  state.items = normalizeItems(items);
  notify();
}

export function addItem(data) {
  const item = createItem(data);
  state.items = [item, ...state.items];
  notify();
  return item;
}

export function updateItem(id, patch) {
  let updated = null;

  state.items = state.items.map((item) => {
    if (item.id !== id) return item;
    updated = createItem({ ...item, ...patch, id: item.id, createdAt: item.createdAt });
    return updated;
  });

  notify();
  return updated;
}

export function deleteItem(id) {
  state.items = state.items.filter((item) => item.id !== id);
  notify();
}

export function restoreItem(item) {
  // Защита от двойного клика по «Вернуть»: не создаём дубль с тем же id.
  if (state.items.some((existing) => existing.id === item.id)) return;
  state.items = normalizeItems([...state.items, item]);
  notify();
}

export function setStatus(id, status) {
  if (!STATUSES.includes(status)) return;
  updateItem(id, { status });
}

export function setRating(id, rating) {
  updateItem(id, { rating: clampRating(rating) });
}

export function setFilter(patch) {
  Object.assign(state.filters, patch);
  notify();
}

export function resetFilters() {
  state.filters = { ...DEFAULT_FILTERS };
  notify();
}

export function setTheme(theme) {
  state.theme = theme === 'dark' ? 'dark' : 'light';
  notify();
}
