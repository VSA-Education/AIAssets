/**
 * Отрисовка Bento-сетки и содержимого модального окна.
 * Модуль не хранит состояние приложения: всё приходит аргументами.
 * Зависит от Advent.calendar и Advent.storage (подключаются раньше в index.html).
 */
(function (global) {
  'use strict';

  const Advent = (global.Advent = global.Advent || {});
  const { formatDayDate, formatShortDate, getDayStatus } = Advent.calendar;
  const { loadChallenge } = Advent.storage;
  const { document } = global;

  const TYPE_META = {
    prediction: { label: 'Предсказание', icon: 'sparkle' },
    media: { label: 'Открытка', icon: 'snowflake' },
    sound: { label: 'Звук зимы', icon: 'note' },
    link: { label: 'Ссылка', icon: 'link' },
    challenge: { label: 'Задание дня', icon: 'check' },
    api_quote: { label: 'Цитата дня', icon: 'quote' },
  };

  const ICONS = {
    sparkle:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6 14 9.4l6.8 1.9-6.8 2L12 20l-2-6.7-6.8-2 6.8-1.9z" fill="currentColor"/></svg>',
    snowflake:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M12 6.6 10 4.6M12 6.6l2-2M12 17.4l-2 2M12 17.4l2 2"/></g></svg>',
    note:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17V6.5l9-2V15"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="15.5" cy="15" r="2.5"/></g></svg>',
    link:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-8 8"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></g></svg>',
    check:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.4 2.6 2.6 5-5.4"/></g></svg>',
    quote:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 6.2C6.8 7.8 4.5 10.6 4.5 14.2A4.3 4.3 0 0 0 9 18.5a3.9 3.9 0 0 0 4-3.9 3.4 3.4 0 0 0-3.5-3.4c.3-1.5 1.4-2.6 3-3.4zM20.5 6.2c-3.2 1.6-5.5 4.4-5.5 8a4.3 4.3 0 0 0 4.5 4.3 3.9 3.9 0 0 0 4-3.9 3.4 3.4 0 0 0-3.5-3.4c.3-1.5 1.4-2.6 3-3.4z" fill="currentColor"/></svg>',
    play:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5 19 12 8 18.5z" fill="currentColor"/></svg>',
  };

  /* --- Вспомогательные функции --- */

  /**
   * Экранирует спецсимволы HTML для вставки через innerHTML.
   * @param {unknown} value
   * @returns {string}
   */
  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, (ch) => {
      switch (ch) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        default: return '&#39;';
      }
    });
  }

  function pad2(day) {
    return String(day).padStart(2, '0');
  }

  /**
   * Размер карточки в Bento-сетке: особые даты — крупные, остальные чередуются.
   * @param {{ day: number, isSpecial?: boolean }} surprise
   * @returns {'normal'|'wide'|'tall'|'feature'}
   */
  function getCardSpan(surprise) {
    if (surprise.isSpecial) return 'feature';
    if (surprise.day % 5 === 0) return 'wide';
    if (surprise.day % 7 === 0) return 'tall';
    return 'normal';
  }

  /* --- Сетка --- */

  function applyStatus(card, surprise, status) {
    const meta = TYPE_META[surprise.type] ?? { label: 'Сюрприз', icon: 'sparkle' };

    card.classList.toggle('is-locked', status === 'locked');
    card.classList.toggle('is-available', status === 'available');
    card.classList.toggle('is-opened', status === 'opened');
    card.setAttribute('aria-disabled', status === 'locked' ? 'true' : 'false');

    let titleText;
    let metaText;
    let hintText;

    if (status === 'locked') {
      titleText = 'Сюрприз спрятан';
      metaText = `${meta.label} · ${formatShortDate(surprise.day)}`;
      hintText = `День ${surprise.day}, ${formatDayDate(surprise.day)}. ${meta.label}. День ещё не наступил — сюрприз откроется ${formatShortDate(surprise.day)}.`;
    } else if (status === 'available') {
      titleText = surprise.title;
      metaText = `${meta.label} · открыть`;
      hintText = `День ${surprise.day}, ${formatDayDate(surprise.day)}. ${meta.label}. Нажмите, чтобы открыть сюрприз.`;
    } else {
      titleText = surprise.title;
      metaText = `${meta.label} · открыто`;
      hintText = `День ${surprise.day}, ${formatDayDate(surprise.day)}. ${meta.label}. Уже открыто — нажмите, чтобы посмотреть снова.`;
    }

    // Имя кнопки складывается из видимого текста: это требование WCAG 2.5.3.
    // Номер дня скрыт от скринридера (он декоративный), а подсказка продублирована текстом.
    card.innerHTML = `
      <span class="card__glow" aria-hidden="true"></span>
      <span class="card__top">
        <span class="card__day" aria-hidden="true">${pad2(surprise.day)}</span>
        <span class="card__icon" aria-hidden="true">${ICONS[meta.icon] ?? ICONS.sparkle}</span>
      </span>
      <span class="card__body">
        <span class="card__title">${escapeHtml(titleText)}</span>
        <span class="card__meta">${escapeHtml(metaText)}</span>
      </span>
      <span class="sr-only">${escapeHtml(hintText)}</span>
    `;
  }

  function createCard(surprise, context) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `card card--${surprise.type} card--${getCardSpan(surprise)}`;
    card.dataset.day = String(surprise.day);

    const status = getDayStatus(surprise.day, context);
    applyStatus(card, surprise, status);
    return card;
  }

  /**
   * Полностью перерисовывает сетку календаря.
   * @param {Array<object>} surprises
   * @param {{ demo: boolean, opened: Set<number>, now: Date }} context
   */
  function renderGrid(surprises, context) {
    const grid = document.getElementById('calendar-grid');
    if (!grid) return;

    const fragment = document.createDocumentFragment();
    for (const surprise of surprises) {
      fragment.appendChild(createCard(surprise, context));
    }

    grid.replaceChildren(fragment);
  }

  /**
   * Обновляет состояние одной карточки без перерисовки всей сетки.
   * @param {number} day
   * @param {'locked'|'available'|'opened'} status
   * @param {object} surprise
   */
  function updateCardState(day, status, surprise) {
    const card = document.querySelector(`#calendar-grid .card[data-day="${day}"]`);
    if (!card) return;
    applyStatus(card, surprise, status);
  }

  /* --- Иллюстрация для модального окна --- */

  const MOTIFS = {
    sparkle: `
      <path d="M0-52 13-14 52 0 13 14 0 52-13 14-52 0-13-14z" fill="#F5D061" opacity=".92"/>
      <path d="M34-38 39-25 52-20 39-15 34-2 29-15 16-20 29-25z" fill="#8FE3E0" opacity=".7"/>`,
    snowflake: `
      <g fill="none" stroke="#8FE3E0" stroke-width="2.6" stroke-linecap="round" opacity=".9">
        <path d="M0-50V50M-43-25 43 25M43-25-43 25"/>
        <path d="M0-50-10-40M0-50 10-40M0 50-10 40M0 50 10 40"/>
        <path d="M-43-25-33-19M-43-25-37-37M43 25 33 19M43 25 37 37"/>
        <path d="M43-25 33-19M43-25 37-37M-43 25-33 19M-43 25-37 37"/>
      </g>`,
    note: `
      <g fill="none" stroke="#F5D061" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M-8 26V-18l40-9V18"/>
        <circle cx="-18" cy="26" r="10" fill="#F5D061" stroke="none"/>
        <circle cx="22" cy="18" r="10" fill="#F5D061" stroke="none"/>
      </g>`,
    link: `
      <circle r="44" fill="none" stroke="#8FE3E0" stroke-width="2.4" opacity=".6"/>
      <path d="M-16 16 16-16M-16-16H16V16" fill="none" stroke="#F5D061" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    check: `
      <circle r="44" fill="none" stroke="#8FE3E0" stroke-width="2.4" opacity=".6"/>
      <path d="M-18 2-6 14 20-14" fill="none" stroke="#F5D061" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    quote: `
      <path d="M-34-24h26v26h-16a10 10 0 0 1-10-10z" fill="#F5D061" opacity=".85"/>
      <path d="M8-24h26v26H18a10 10 0 0 1-10-10z" fill="#8FE3E0" opacity=".85"/>`,
  };

  const ART_DOTS = [
    [64, 44, 2.2], [120, 152, 1.6], [402, 52, 2.4], [438, 140, 1.8],
    [330, 30, 1.5], [96, 96, 1.4], [380, 168, 2], [210, 26, 1.6], [30, 128, 1.8],
  ];

  function buildArt(surprise) {
    const meta = TYPE_META[surprise.type] ?? { icon: 'sparkle' };
    const motif = MOTIFS[meta.icon] ?? MOTIFS.sparkle;
    const id = `art-${surprise.day}`;

    const dots = ART_DOTS.map(
      ([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#F7F9FF" opacity=".55"/>`,
    ).join('');

    return `
      <svg viewBox="0 0 480 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#1B2450"/>
            <stop offset="1" stop-color="#0B1026"/>
          </linearGradient>
          <radialGradient id="${id}-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0" stop-color="#8FE3E0" stop-opacity=".5"/>
            <stop offset="1" stop-color="#8FE3E0" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="480" height="200" fill="url(#${id}-bg)"/>
        <ellipse cx="240" cy="100" rx="190" ry="120" fill="url(#${id}-halo)"/>
        ${dots}
        <g transform="translate(240 100)">${motif}</g>
        <text x="452" y="178" text-anchor="end" fill="rgba(245,208,97,.5)" font-family="Nunito, sans-serif" font-size="44" font-weight="800">${pad2(surprise.day)}</text>
      </svg>
    `;
  }

  /**
   * Показывает иллюстрацию дня: картинку из поля `image`, если она есть,
   * иначе — сгенерированный SVG-мотив. Битый файл тоже уводит на SVG.
   */
  function renderArt(surprise, container) {
    const image = typeof surprise.image === 'string' ? surprise.image.trim() : '';

    if (!image) {
      container.innerHTML = buildArt(surprise);
      return;
    }

    container.innerHTML = `<img class="modal__art-image" src="${escapeHtml(image)}" alt="" loading="lazy" decoding="async" />`;
    const img = container.querySelector('img');
    img?.addEventListener('error', () => {
      container.innerHTML = buildArt(surprise);
    }, { once: true });
  }

  /* --- Содержимое модального окна --- */

  function buildExtra(surprise) {
    switch (surprise.type) {
      case 'sound': {
        const bars = '<span></span>'.repeat(14);
        return `
          <div class="sound">
            <button type="button" class="button button--gold" data-play-sound="${escapeHtml(surprise.audio || 'chime')}">
              ${ICONS.play}<span>Послушать</span>
            </button>
            <div class="waveform" aria-hidden="true">${bars}</div>
          </div>`;
      }

      case 'link': {
        const url = surprise.link?.url;
        if (!url) return '';
        const label = surprise.link.label || 'Открыть ссылку';
        return `
          <a class="button button--gold" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">
            ${ICONS.link}<span>${escapeHtml(label)}</span>
          </a>`;
      }

      case 'challenge': {
        const items = Array.isArray(surprise.items) ? surprise.items : [];
        if (!items.length) return '';
        const saved = loadChallenge(surprise.day);
        const rows = items
          .map(
            (item, index) => `
            <li>
              <label class="checklist__label">
                <input class="checklist__input" type="checkbox" data-challenge-item="${index}" ${saved[index] ? 'checked' : ''} />
                <span class="checklist__box" aria-hidden="true"></span>
                <span class="checklist__text">${escapeHtml(item)}</span>
              </label>
            </li>`,
          )
          .join('');
        return `<ul class="checklist">${rows}</ul>`;
      }

      case 'api_quote':
        return `
          <div class="quote-slot" data-quote-slot>
            <p class="quote-slot__note">Ищем цитату в открытых источниках…</p>
          </div>`;

      default:
        return '';
    }
  }

  /**
   * Заполняет модальное окно и открывает его.
   * @param {object} surprise
   * @param {{ status?: 'available'|'opened' }} [options]
   */
  function openModal(surprise, { status = 'opened' } = {}) {
    const dialog = document.getElementById('surprise-modal');
    if (!dialog) return;

    const meta = TYPE_META[surprise.type] ?? { label: 'Сюрприз', icon: 'sparkle' };
    const art = document.getElementById('modal-art');
    const eyebrow = document.getElementById('modal-eyebrow');
    const title = document.getElementById('modal-title');
    const text = document.getElementById('modal-text');
    const extra = document.getElementById('modal-extra');

    if (art) renderArt(surprise, art);
    if (eyebrow) {
      eyebrow.textContent = `День ${surprise.day} · ${formatDayDate(surprise.day)} · ${meta.label}`;
    }
    if (title) title.textContent = surprise.title;
    if (text) text.textContent = surprise.description;
    if (extra) extra.innerHTML = buildExtra(surprise);

    dialog.dataset.status = status;
    if (!dialog.open) dialog.showModal();

    dialog.querySelector('[data-close]')?.focus();
  }

  /**
   * Закрывает модальное окно, если оно открыто.
   */
  function closeModal() {
    const dialog = document.getElementById('surprise-modal');
    if (dialog?.open) dialog.close();
  }

  Advent.renderer = Object.freeze({
    escapeHtml,
    renderGrid,
    updateCardState,
    openModal,
    closeModal,
  });
})(window);
