/**
 * Точка входа: состояние, обработка событий, запуск.
 * Данные берутся из window.ADVENT_SURPRISES (data/surprises.js) — без fetch,
 * поэтому страница работает и по file://, и с GitHub Pages.
 */
(function (global) {
  'use strict';

  const Advent = (global.Advent = global.Advent || {});
  const { JAN_2027, daysUntilStart, formatDayDate, getDayStatus, plural, todayInJan2027 } = Advent.calendar;
  const { loadChallenge, loadOpened, loadPrefs, saveChallenge, saveOpened, savePrefs } = Advent.storage;
  const { closeModal, escapeHtml, openModal, renderGrid, updateCardState } = Advent.renderer;
  const { burstConfetti, initSnow, stopAll } = Advent.effects;
  const audio = Advent.audio;
  const { fetchQuote } = Advent.api;
  const { document } = global;

  const TOAST_DURATION = 3200;

  const state = {
    surprises: [],
    opened: loadOpened(),
    prefs: loadPrefs(),
    activeDay: null,
    now: new Date(),
    quoteToken: 0,
  };

  const el = {
    grid: document.getElementById('calendar-grid'),
    dialog: document.getElementById('surprise-modal'),
    toast: document.getElementById('toast'),
    demoInput: document.getElementById('demo-toggle'),
    demoBadge: document.getElementById('demo-badge'),
    muteBtn: document.getElementById('mute-toggle'),
    heroStatus: document.getElementById('hero-status'),
    progressText: document.getElementById('progress-text'),
    progressFill: document.getElementById('progress-fill'),
    progressBar: document.getElementById('progress-bar'),
    bootError: document.getElementById('boot-error'),
  };

  /* --- Загрузка данных --- */

  function loadSurprises() {
    const source = global.ADVENT_SURPRISES;
    const list = Array.isArray(source) ? source : source?.surprises;

    if (!Array.isArray(list) || list.length === 0) {
      console.error('[advent] данные не найдены: проверьте, что подключён data/surprises.js');
      if (el.bootError) el.bootError.hidden = false;
      if (el.grid) {
        el.grid.innerHTML =
          '<p class="grid__empty">Календарь не загрузился: не найден файл data/surprises.js рядом с index.html.</p>';
      }
      return false;
    }

    state.surprises = list.slice().sort((a, b) => a.day - b.day);
    return true;
  }

  /* --- Отрисовка состояния --- */

  function renderAll() {
    state.now = new Date();
    renderGrid(state.surprises, { demo: state.prefs.demo, opened: state.opened, now: state.now });
    updateProgress();
  }

  function updateProgress() {
    const total = JAN_2027.days;
    const openedCount = [...state.opened].filter((day) => day >= 1 && day <= total).length;

    if (el.progressText) el.progressText.textContent = `Открыто ${openedCount} из ${total}`;
    if (el.progressFill) el.progressFill.style.width = `${(openedCount / total) * 100}%`;
    if (el.progressBar) el.progressBar.setAttribute('aria-valuenow', String(openedCount));
  }

  function updateHeroStatus() {
    if (!el.heroStatus) return;

    if (state.prefs.demo) {
      el.heroStatus.textContent = 'Демо-режим включён: можно открыть любой день, даже будущий.';
      return;
    }

    const now = new Date();
    const today = todayInJan2027(now);

    if (today > 0) {
      el.heroStatus.textContent = `Сегодня ${formatDayDate(today)} — доступен день ${today}.`;
      return;
    }

    const left = daysUntilStart(now);
    el.heroStatus.textContent =
      left > 0
        ? `Календарь стартует 1 января 2027 года — осталось ${left} ${plural(left, ['день', 'дня', 'дней'])}.`
        : 'Январь 2027 уже прошёл — все сюрпризы можно открыть как архив.';
  }

  function syncControls() {
    if (el.demoInput) el.demoInput.checked = state.prefs.demo;
    document.body.classList.toggle('is-demo', state.prefs.demo);
    if (el.demoBadge) el.demoBadge.hidden = !state.prefs.demo;

    audio.setMuted(state.prefs.muted);
    if (el.muteBtn) {
      const label = state.prefs.muted ? 'Включить звук' : 'Выключить звук';
      el.muteBtn.classList.toggle('is-muted', state.prefs.muted);
      el.muteBtn.setAttribute('aria-pressed', String(state.prefs.muted));
      el.muteBtn.setAttribute('aria-label', label);
      el.muteBtn.title = label;
    }
  }

  let toastTimer = 0;

  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('is-visible'), TOAST_DURATION);
  }

  /* --- Открытие дня --- */

  function openDay(day) {
    const surprise = state.surprises.find((item) => item.day === day);
    if (!surprise) return;

    state.now = new Date();
    const status = getDayStatus(day, { demo: state.prefs.demo, opened: state.opened, now: state.now });

    if (status === 'locked') {
      showToast(`День ${day} откроется ${formatDayDate(day)}`);
      return;
    }

    state.activeDay = day;
    const isNew = !state.opened.has(day);

    if (isNew) {
      state.opened.add(day);
      saveOpened(state.opened);
    }

    updateCardState(day, 'opened', surprise);
    openModal(surprise, { status: 'opened' });

    if (isNew) {
      audio.playSfx('open');

      const card = el.grid?.querySelector(`.card[data-day="${day}"]`);
      const rect = card?.getBoundingClientRect();
      if (rect) burstConfetti({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

      updateProgress();
    }

    if (surprise.type === 'api_quote') loadQuoteIntoModal(day);
  }

  async function loadQuoteIntoModal(day) {
    const slot = el.dialog?.querySelector('[data-quote-slot]');
    if (!slot) return;

    const token = ++state.quoteToken;
    const quote = await fetchQuote();

    // Пока ждали ответ, пользователь мог закрыть окно или открыть другой день.
    if (token !== state.quoteToken || state.activeDay !== day || !el.dialog?.open || !slot.isConnected) {
      return;
    }

    if (!quote) {
      slot.innerHTML =
        '<p class="quote-slot__note">Открытые источники сегодня молчат — пусть цитата выше и будет подарком дня.</p>';
      return;
    }

    slot.innerHTML = `
      <p class="quote-slot__label">из открытых источников</p>
      <blockquote class="quote-slot__text">${escapeHtml(quote.text)}</blockquote>
      <p class="quote-slot__author">${escapeHtml(quote.author || 'автор неизвестен')}</p>
    `;
  }

  /* --- Обработчики событий --- */

  function bindEvents() {
    // Клик по карточке (делегирование)
    el.grid?.addEventListener('click', (event) => {
      const card = event.target.closest('.card');
      if (!card) return;
      openDay(Number(card.dataset.day));
    });

    // Закрытие модального окна
    el.dialog?.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]') || event.target === el.dialog) {
        closeModal();
      }
    });

    el.dialog?.addEventListener('close', () => {
      // Событие close приходит асинхронно: если окно уже открыли снова, не сбрасываем состояние.
      if (el.dialog.open) return;
      state.activeDay = null;
      state.quoteToken += 1;
    });

    // Кнопка «Послушать» внутри модального окна
    el.dialog?.addEventListener('click', (event) => {
      const playBtn = event.target.closest('[data-play-sound]');
      if (playBtn) {
        audio.ensureContext();
        audio.playSurpriseSound(playBtn.dataset.playSound);
      }
    });

    // Чек-лист задания
    el.dialog?.addEventListener('change', (event) => {
      const checkbox = event.target.closest('[data-challenge-item]');
      const day = state.activeDay;
      if (!checkbox || !day) return;

      const saved = loadChallenge(day);
      saved[Number(checkbox.dataset.challengeItem)] = checkbox.checked;
      saveChallenge(day, saved);
    });

    // Демо-режим
    el.demoInput?.addEventListener('change', () => {
      state.prefs.demo = el.demoInput.checked;
      savePrefs(state.prefs);
      syncControls();
      renderAll();
      updateHeroStatus();
      showToast(
        state.prefs.demo
          ? 'Демо-режим включён — можно открыть любой день'
          : 'Демо-режим выключен — доступны только наступившие дни',
      );
    });

    // Звук
    el.muteBtn?.addEventListener('click', () => {
      state.prefs.muted = !state.prefs.muted;
      savePrefs(state.prefs);
      audio.setMuted(state.prefs.muted);
      syncControls();
      if (!state.prefs.muted) {
        audio.ensureContext();
        audio.playSfx('bell');
      }
    });

    // Разблокировка аудиоконтекста первым жестом пользователя
    document.addEventListener(
      'pointerdown',
      () => {
        audio.ensureContext();
      },
      { once: true },
    );

    // Останавливаем фоновые анимации при уходе со страницы
    global.addEventListener('pagehide', stopAll);
  }

  /* --- Запуск --- */

  function init() {
    if (new URLSearchParams(global.location.search).get('demo') === 'true') {
      state.prefs.demo = true;
    }

    syncControls();
    initSnow(document.getElementById('snow-layer'));
    bindEvents();

    loadSurprises();
    renderAll();
    updateHeroStatus();

    // Раз в минуту сверяем дату: вдруг наступила полночь нового дня
    setInterval(() => {
      if (document.hidden || state.surprises.length === 0) return;
      const before = todayInJan2027(state.now);
      state.now = new Date();
      if (todayInJan2027(state.now) !== before && !state.prefs.demo) {
        renderAll();
        updateHeroStatus();
      }
    }, 60000);
  }

  // Скрипты подключены с defer, поэтому DOM к этому моменту уже разобран.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
