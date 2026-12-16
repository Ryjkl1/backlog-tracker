/**
 * Точка входа: загрузка данных, подписка на состояние и первый рендер.
 */

import { state, subscribe, filterItems, sortItems, computeStats } from './state.js';
import { loadItems, loadTheme, saveItems, saveTheme } from './storage.js';
import { renderList, renderStats, renderControls, applyTheme, showToast } from './ui.js';
import { initEvents } from './events.js';

let lastSavedItems = null;
let lastSavedTheme = null;
let storageWarned = false;

function render() {
  applyTheme(state.theme);
  renderStats(computeStats(state.items));
  renderList(
    sortItems(filterItems(state.items, state.filters), state.filters.sort),
    state.items.length,
  );
  renderControls(state.filters);
}

function persist() {
  if (state.items !== lastSavedItems) {
    lastSavedItems = state.items;

    if (!saveItems(state.items) && !storageWarned) {
      storageWarned = true;
      showToast('Не удалось сохранить данные: хранилище браузера недоступно', {
        duration: 6000,
      });
    }
  }

  if (state.theme !== lastSavedTheme) {
    lastSavedTheme = state.theme;
    saveTheme(state.theme);
  }
}

function init() {
  state.items = loadItems();
  lastSavedItems = state.items;

  const storedTheme = loadTheme();
  state.theme =
    storedTheme ??
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  lastSavedTheme = storedTheme;

  initEvents();

  subscribe(() => {
    render();
    persist();
  });

  render();
}

init();
