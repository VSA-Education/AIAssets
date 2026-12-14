/**
 * Проверка data/surprises.js: 31 день, уникальные даты, допустимые типы.
 * Запуск: node tools/validate-data.mjs
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const TYPES = new Set(['prediction', 'media', 'sound', 'link', 'challenge', 'api_quote']);
const DAYS = 31;
const YEAR = 2027;
const MONTH = 1;

const here = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(here, '..', 'data', 'surprises.js');

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function checkText(entry, field) {
  const value = entry[field];
  if (typeof value !== 'string' || value.trim().length === 0) {
    fail(`День ${entry.day}: поле "${field}" должно быть непустой строкой`);
  }
}

const source = await readFile(dataPath, 'utf8');

// data/surprises.js — это присваивание window.ADVENT_SURPRISES = { ... };
const match = source.match(/window\.ADVENT_SURPRISES\s*=\s*([\s\S]*?)\s*;?\s*$/);

if (!match) {
  console.error('✖ Файл должен содержать присваивание window.ADVENT_SURPRISES = { ... };');
  process.exit(1);
}

let data;
try {
  data = JSON.parse(match[1]);
} catch (error) {
  console.error(`✖ Объект внутри data/surprises.js не является валидным JSON: ${error.message}`);
  process.exit(1);
}

const list = Array.isArray(data) ? data : data?.surprises;

if (!Array.isArray(list)) {
  console.error('✖ Ожидался массив сюрпризов в поле "surprises"');
  process.exit(1);
}

if (list.length !== DAYS) {
  fail(`Ожидалось ${DAYS} записей, получено ${list.length}`);
}

const seenDays = new Set();

for (const entry of list) {
  const { day } = entry;

  if (!Number.isInteger(day) || day < 1 || day > DAYS) {
    fail(`Некорректный номер дня: ${day}`);
    continue;
  }

  if (seenDays.has(day)) fail(`День ${day} встречается более одного раза`);
  seenDays.add(day);

  const expectedDate = `${YEAR}-${String(MONTH).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (entry.date !== expectedDate) {
    fail(`День ${day}: дата "${entry.date}" не совпадает с ожидаемой "${expectedDate}"`);
  }

  checkText(entry, 'title');
  checkText(entry, 'description');

  if (!TYPES.has(entry.type)) {
    fail(`День ${day}: неизвестный тип "${entry.type}"`);
  }

  if (typeof entry.isSpecial !== 'boolean') {
    fail(`День ${day}: поле "isSpecial" должно быть boolean`);
  }

  if (entry.type === 'link') {
    const url = entry.link?.url;
    const label = entry.link?.label;
    if (typeof url !== 'string' || !/^https?:\/\//.test(url)) {
      fail(`День ${day}: для типа "link" нужен https-адрес в link.url`);
    }
    if (typeof label !== 'string' || !label.trim()) {
      warnings.push(`День ${day}: у ссылки нет подписи — будет использована стандартная`);
    }
  }

  if (entry.type === 'sound' && typeof entry.audio !== 'string') {
    warnings.push(`День ${day}: тип "sound" без поля "audio" — используем синтез по умолчанию`);
  }

  if (entry.type === 'challenge' && !Array.isArray(entry.items)) {
    warnings.push(`День ${day}: задание без чек-листа "items" — будет показан только текст`);
  }

  if (entry.type === 'api_quote' && typeof entry.description !== 'string') {
    fail(`День ${day}: для "api_quote" нужен локальный фоллбек в description`);
  }
}

for (let day = 1; day <= DAYS; day += 1) {
  if (!seenDays.has(day)) fail(`Отсутствует день ${day}`);
}

if (warnings.length) {
  console.warn('Предупреждения:');
  warnings.forEach((message) => console.warn(`  • ${message}`));
}

if (errors.length) {
  console.error('Найдены ошибки:');
  errors.forEach((message) => console.error(`  • ${message}`));
  process.exit(1);
}

const stats = [...TYPES].map((type) => `${type}: ${list.filter((item) => item.type === type).length}`);
console.log(`✔ data/surprises.js валиден: ${list.length} дней`);
console.log(`  ${stats.join(', ')}`);
