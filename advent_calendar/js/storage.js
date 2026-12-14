/**
 * Работа с localStorage: прогресс открытых дней, настройки и чек-листы заданий.
 * Любое обращение к хранилищу обёрнуто в try/catch: в приватном режиме
 * значения живут только в памяти вкладки, и страница продолжает работать.
 */
(function (global) {
  'use strict';

  const Advent = (global.Advent = global.Advent || {});

  const KEYS = {
    opened: 'advent_jan_2027_opened',
    prefs: 'advent_jan_2027_prefs',
    challenge: (day) => `advent_jan_2027_challenge_${day}`,
  };

  const memory = new Map();

  function read(key) {
    try {
      const value = global.localStorage.getItem(key);
      if (value !== null) return value;
    } catch {
      /* localStorage недоступен — работаем с памятью */
    }
    return memory.has(key) ? memory.get(key) : null;
  }

  function write(key, value) {
    memory.set(key, value);
    try {
      global.localStorage.setItem(key, value);
    } catch {
      /* квота или приватный режим — значение останется в памяти */
    }
  }

  /**
   * Загружает набор открытых дней.
   * @returns {Set<number>}
   */
  function loadOpened() {
    const raw = read(KEYS.opened);
    if (!raw) return new Set();
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set();
      return new Set(
        parsed
          .map(Number)
          .filter((day) => Number.isInteger(day) && day >= 1 && day <= 31),
      );
    } catch {
      return new Set();
    }
  }

  /**
   * Сохраняет набор открытых дней.
   * @param {Set<number>} opened
   */
  function saveOpened(opened) {
    const days = [...opened].filter(Number.isInteger).sort((a, b) => a - b);
    write(KEYS.opened, JSON.stringify(days));
  }

  /**
   * Загружает настройки интерфейса.
   * @returns {{ muted: boolean, demo: boolean }}
   */
  function loadPrefs() {
    const defaults = { muted: false, demo: false };
    const raw = read(KEYS.prefs);
    if (!raw) return defaults;
    try {
      const parsed = JSON.parse(raw);
      return { muted: Boolean(parsed?.muted), demo: Boolean(parsed?.demo) };
    } catch {
      return defaults;
    }
  }

  /**
   * Сохраняет настройки интерфейса.
   * @param {{ muted: boolean, demo: boolean }} prefs
   */
  function savePrefs(prefs) {
    write(KEYS.prefs, JSON.stringify({ muted: Boolean(prefs.muted), demo: Boolean(prefs.demo) }));
  }

  /**
   * Загружает отметки чек-листа дня.
   * @param {number} day
   * @returns {boolean[]}
   */
  function loadChallenge(day) {
    const raw = read(KEYS.challenge(day));
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(Boolean) : [];
    } catch {
      return [];
    }
  }

  /**
   * Сохраняет отметки чек-листа дня.
   * @param {number} day
   * @param {boolean[]} values
   */
  function saveChallenge(day, values) {
    // Array.from убирает «дырки» разреженного массива: [ , true] → [false, true]
    const dense = Array.from({ length: values.length }, (_, index) => Boolean(values[index]));
    write(KEYS.challenge(day), JSON.stringify(dense));
  }

  Advent.storage = Object.freeze({
    loadOpened,
    saveOpened,
    loadPrefs,
    savePrefs,
    loadChallenge,
    saveChallenge,
  });
})(window);
