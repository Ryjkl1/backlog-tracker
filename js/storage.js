/**
 * Слой хранения: localStorage, демо-данные, экспорт и импорт JSON.
 */

import { createItem, normalizeItems } from './state.js';

const ITEMS_KEY = 'backlog-tracker:items:v1';
const THEME_KEY = 'backlog-tracker:theme';
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/* ------------------------------------------------------------------ */
/* localStorage                                                        */
/* ------------------------------------------------------------------ */

export function loadItems() {
  let raw = null;

  try {
    raw = localStorage.getItem(ITEMS_KEY);
  } catch (error) {
    console.warn('[backlog] localStorage недоступен:', error);
    return buildDemoItems();
  }

  // Ключа ещё нет — первый запуск: показываем демо, чтобы сайт не был пустым.
  if (raw === null) return seedDemoItems();

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeItems(parsed);
  } catch (error) {
    console.warn('[backlog] Не удалось прочитать сохранённые данные:', error);
    return [];
  }
}

export function saveItems(items) {
  try {
    localStorage.setItem(ITEMS_KEY, JSON.stringify(items));
    return true;
  } catch (error) {
    console.warn('[backlog] Не удалось сохранить данные:', error);
    return false;
  }
}

export function loadTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* приватный режим или переполнение — не критично */
  }
}

/* ------------------------------------------------------------------ */
/* Демо-данные                                                         */
/* ------------------------------------------------------------------ */

function daysAgo(days, hour = 12) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.getTime();
}

function buildDemoItems() {
  return [
    {
      title: 'Hollow Knight',
      category: 'game',
      status: 'in-progress',
      rating: 5,
      notes: 'Добить Пантеон Халлоунеста',
      createdAt: daysAgo(2),
    },
    {
      title: 'Проект «Аве Мария»',
      category: 'book',
      status: 'in-progress',
      rating: 4,
      notes: 'Осталось около 100 страниц',
      createdAt: daysAgo(1, 20),
    },
    {
      title: 'Дюна: Часть вторая',
      category: 'movie',
      status: 'done',
      rating: 5,
      notes: 'Пересмотреть на большом экране',
      createdAt: daysAgo(5),
    },
    {
      title: 'Мастер и Маргарита',
      category: 'book',
      status: 'planned',
      rating: 0,
      notes: 'Начать с первой части',
      createdAt: daysAgo(9),
    },
    {
      title: 'Disco Elysium',
      category: 'game',
      status: 'planned',
      rating: 0,
      notes: '',
      createdAt: daysAgo(14),
    },
    {
      title: 'Оппенгеймер',
      category: 'movie',
      status: 'dropped',
      rating: 3,
      notes: 'Не зашло с первого раза',
      createdAt: daysAgo(21),
    },
  ].map(createItem);
}

function seedDemoItems() {
  const demo = buildDemoItems();
  saveItems(demo);
  return demo;
}

/* ------------------------------------------------------------------ */
/* Экспорт / импорт                                                    */
/* ------------------------------------------------------------------ */

export function downloadBackup(items) {
  const payload = {
    app: 'backlog-tracker',
    version: 1,
    exportedAt: new Date().toISOString(),
    items,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = `backlog-${stamp}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Читает файл бэкапа и возвращает массив валидных элементов. */
export function readBackupFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Файл не выбран'));
      return;
    }

    if (file.size > MAX_IMPORT_BYTES) {
      reject(new Error('Файл слишком большой (максимум 5 МБ)'));
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));

    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : parsed?.items;

        if (!Array.isArray(list)) {
          throw new Error('Неверный формат: ожидается массив элементов или поле items');
        }

        const items = normalizeItems(list);
        resolve(items);
      } catch (error) {
        const message =
          error instanceof SyntaxError
            ? 'Файл не похож на JSON-бэкап'
            : error?.message || 'Не удалось разобрать файл';
        reject(new Error(message));
      }
    };

    reader.readAsText(file);
  });
}
