/**
 * Звуковые эффекты на Web Audio API.
 * Контекст создаётся лениво — только после действия пользователя,
 * чтобы браузер не блокировал автозапуск звука.
 */
(function (global) {
  'use strict';

  const Advent = (global.Advent = global.Advent || {});

  const MASTER_VOLUME = 0.32;

  let context = null;
  let master = null;
  let muted = false;

  /**
   * Создаёт (при необходимости) аудиоконтекст и возобновляет его.
   * Безопасно вызывать из обработчиков кликов и нажатий клавиш.
   * @returns {AudioContext|null}
   */
  function ensureContext() {
    const AudioCtor = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtor) return null;

    try {
      if (!context) {
        context = new AudioCtor();
        master = context.createGain();
        master.gain.value = muted ? 0 : MASTER_VOLUME;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    } catch {
      return null;
    }
  }

  /**
   * Включает или выключает звук.
   * @param {boolean} value
   */
  function setMuted(value) {
    muted = Boolean(value);
    if (master && context) {
      master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, context.currentTime, 0.02);
    }
  }

  /* --- Внутренние генераторы звука --- */

  function tone(ctx, { freq, type = 'sine', start = 0, duration = 0.6, gain = 0.22, glideTo = null }) {
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + duration);

    envelope.gain.setValueAtTime(0.0001, t0);
    envelope.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(envelope).connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  function noise(ctx, { duration = 0.45, gain = 0.16, freq = 2400, q = 0.9 }) {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;

    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(gain, ctx.currentTime);
    envelope.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    source.connect(filter).connect(envelope).connect(master);
    source.start();
  }

  /* --- Публичные эффекты --- */

  const SFX = {
    /** Мягкий «магический» аккорд при открытии дня. */
    open(ctx) {
      tone(ctx, { freq: 523.25, type: 'sine', duration: 0.5, gain: 0.2 });
      tone(ctx, { freq: 783.99, type: 'sine', start: 0.08, duration: 0.55, gain: 0.18 });
      tone(ctx, { freq: 1046.5, type: 'triangle', start: 0.16, duration: 0.6, gain: 0.1 });
      noise(ctx, { duration: 0.18, gain: 0.05, freq: 5200, q: 0.6 });
    },

    /** Короткий звон колокольчика. */
    bell(ctx) {
      tone(ctx, { freq: 880, type: 'sine', duration: 1.1, gain: 0.22 });
      tone(ctx, { freq: 1320, type: 'sine', duration: 0.9, gain: 0.1 });
      tone(ctx, { freq: 1760, type: 'sine', start: 0.02, duration: 0.6, gain: 0.05 });
    },

    /** Колокольчики-арпеджио. */
    chime(ctx) {
      const notes = [659.25, 783.99, 987.77, 1318.51];
      notes.forEach((freq, index) => {
        tone(ctx, { freq, type: 'triangle', start: index * 0.11, duration: 0.9, gain: 0.16 });
        tone(ctx, { freq: freq * 2, type: 'sine', start: index * 0.11, duration: 0.5, gain: 0.05 });
      });
    },

    /** Хруст снега: отфильтрованный шум и низкий гул. */
    snow(ctx) {
      noise(ctx, { duration: 0.9, gain: 0.14, freq: 2100, q: 1.1 });
      noise(ctx, { duration: 0.5, gain: 0.08, freq: 4200, q: 0.7 });
      tone(ctx, { freq: 196, type: 'sine', duration: 1.2, gain: 0.08, glideTo: 146.83 });
    },
  };

  /**
   * Проигрывает синтезированный эффект по имени.
   * @param {'open'|'bell'|'chime'|'snow'} name
   */
  function playSfx(name = 'open') {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const player = SFX[name] || SFX.chime;
    try {
      player(ctx);
    } catch {
      /* звук — необязательная часть интерфейса */
    }
  }

  /**
   * Проигрывает звук сюрприза: либо синтезированный эффект, либо аудиофайл.
   * Если файл не найден или не может воспроизвестись, звучит синтезированный фоллбек.
   * @param {string} value — имя эффекта ('chime', 'bell', 'snow') или путь к mp3/wav/ogg
   */
  function playSurpriseSound(value) {
    if (muted) return;
    const name = typeof value === 'string' ? value.trim() : '';
    if (!name) {
      playSfx('chime');
      return;
    }

    const isFile = /\.(mp3|wav|ogg|m4a)$/i.test(name);
    if (!isFile) {
      playSfx(name);
      return;
    }

    try {
      const audio = new Audio(name);
      audio.volume = 0.85;
      audio.addEventListener('error', () => playSfx('chime'), { once: true });
      audio.play().catch(() => playSfx('chime'));
    } catch {
      playSfx('chime');
    }
  }

  Advent.audio = Object.freeze({
    ensureContext,
    setMuted,
    playSfx,
    playSurpriseSound,
  });
})(window);
