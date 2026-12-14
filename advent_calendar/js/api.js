/**
 * Необязательный внешний источник цитат.
 * Если сеть недоступна или ответ не пришёл за 3 секунды, возвращается null —
 * вызывающий код просто остаётся на локальном контенте из data/surprises.js.
 * По file:// запрос может быть заблокирован CORS — тогда срабатывает тот же фоллбек.
 */
(function (global) {
  'use strict';

  const Advent = (global.Advent = global.Advent || {});

  const ENDPOINT = 'https://dummyjson.com/quotes/random';
  const TIMEOUT_MS = 3000;

  /**
   * Загружает случайную цитату из открытого API.
   * @returns {Promise<{ text: string, author: string } | null>}
   */
  async function fetchQuote() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(ENDPOINT, {
        signal: controller.signal,
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();
      const text = typeof data?.quote === 'string' ? data.quote.trim() : '';
      if (!text) throw new Error('Пустой ответ API');

      return {
        text,
        author: typeof data?.author === 'string' ? data.author.trim() : '',
      };
    } catch {
      // Таймаут, офлайн, CORS или некорректный JSON — тихо уходим на фоллбек.
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  Advent.api = Object.freeze({ fetchQuote });
})(window);
