/**
 * Логика дат адвент-календаря на январь 2027 года.
 * Классический скрипт (без ES-модулей), чтобы страница работала по file://.
 * Модуль не трогает DOM: только чистые функции и константы.
 */
(function (global) {
  'use strict';

  const Advent = (global.Advent = global.Advent || {});

  const JAN_2027 = Object.freeze({ year: 2027, month: 1, days: 31 });
  const MONTH_GENITIVE = 'января';
  const MONTH_SHORT = 'янв';
  const MS_PER_DAY = 86400000;

  /**
   * Возвращает число месяца, если `now` попадает в январь 2027, иначе 0.
   * @param {Date|string|number} [now]
   * @returns {number}
   */
  function todayInJan2027(now = new Date()) {
    const date = now instanceof Date ? now : new Date(now);
    if (Number.isNaN(date.getTime())) return 0;
    if (date.getFullYear() !== JAN_2027.year || date.getMonth() !== JAN_2027.month - 1) return 0;
    return date.getDate();
  }

  /**
   * Доступен ли день для открытия.
   * Демо-режим открывает всё; после окончания января 2027 все дни доступны как архив.
   * @param {number} day
   * @param {{ demo?: boolean, now?: Date }} [options]
   * @returns {boolean}
   */
  function isDayAvailable(day, { demo = false, now = new Date() } = {}) {
    if (demo) return true;
    if (!Number.isInteger(day) || day < 1 || day > JAN_2027.days) return false;

    const today = todayInJan2027(now);
    if (today > 0) return day <= today;

    // Не январь 2027: доступны только дни, если месяц уже полностью прошёл.
    const endOfMonth = new Date(JAN_2027.year, JAN_2027.month - 1, JAN_2027.days, 23, 59, 59, 999);
    return new Date(now).getTime() > endOfMonth.getTime();
  }

  /**
   * Статус карточки дня: 'locked' | 'available' | 'opened'.
   * Будущий день всегда 'locked', даже если был открыт в демо-режиме.
   * @param {number} day
   * @param {{ demo?: boolean, opened?: Set<number>, now?: Date }} [options]
   * @returns {'locked'|'available'|'opened'}
   */
  function getDayStatus(day, { demo = false, opened, now = new Date() } = {}) {
    if (!isDayAvailable(day, { demo, now })) return 'locked';
    if (opened && typeof opened.has === 'function' && opened.has(day)) return 'opened';
    return 'available';
  }

  /**
   * Полная дата дня: «7 января 2027».
   * @param {number} day
   * @returns {string}
   */
  function formatDayDate(day) {
    return `${day} ${MONTH_GENITIVE} ${JAN_2027.year}`;
  }

  /**
   * Короткая дата дня: «7 янв».
   * @param {number} day
   * @returns {string}
   */
  function formatShortDate(day) {
    return `${day} ${MONTH_SHORT}`;
  }

  /**
   * Сколько дней осталось до 1 января 2027 (по локальному календарю).
   * Отрицательное значение — старт уже прошёл.
   * @param {Date} [now]
   * @returns {number}
   */
  function daysUntilStart(now = new Date()) {
    const start = new Date(JAN_2027.year, JAN_2027.month - 1, 1, 0, 0, 0, 0);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((start.getTime() - today.getTime()) / MS_PER_DAY);
  }

  /**
   * Русское склонение числительных: plural(5, ['день', 'дня', 'дней']) → 'дней'.
   * @param {number} n
   * @param {[string, string, string]} forms
   * @returns {string}
   */
  function plural(n, forms) {
    const mod10 = Math.abs(n) % 10;
    const mod100 = Math.abs(n) % 100;
    if (mod10 === 1 && mod100 !== 11) return forms[0];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
    return forms[2];
  }

  Advent.calendar = Object.freeze({
    JAN_2027,
    todayInJan2027,
    isDayAvailable,
    getDayStatus,
    formatDayDate,
    formatShortDate,
    daysUntilStart,
    plural,
  });
})(window);
