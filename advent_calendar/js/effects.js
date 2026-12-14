/**
 * Canvas-эффекты: падающий снег и конфетти при открытии карточки.
 * Анимации уважают prefers-reduced-motion, ограничивают DPR и
 * останавливаются, когда вкладка скрыта.
 */
(function (global) {
  'use strict';

  const Advent = (global.Advent = global.Advent || {});

  const DPR_CAP = 2;
  const COLORS = ['#F5D061', '#8FE3E0', '#F7F9FF', '#D9AE3C', '#CFF3F2'];

  const snow = {
    canvas: null,
    ctx: null,
    particles: [],
    frame: 0,
    running: false,
    w: 0, // ширина в CSS-пикселях
    h: 0, // высота в CSS-пикселях
    lastTime: 0,
  };

  const confetti = {
    canvas: null,
    ctx: null,
    particles: [],
    frame: 0,
    w: 0,
    h: 0,
    lastTime: 0,
  };

  function reduceMotion() {
    return global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Подгоняет размер буфера canvas под CSS-размеры с учётом DPR.
   * Возвращает контекст с уже применённым масштабом.
   */
  function fitCanvas(canvas, w, h) {
    const dpr = Math.min(global.devicePixelRatio || 1, DPR_CAP);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* --- Снег --- */

  function buildSnowflakes() {
    const count = Math.min(Math.max(Math.round(snow.w / 12), 40), 140);
    snow.particles = Array.from({ length: count }, () => ({
      x: Math.random() * snow.w,
      y: Math.random() * snow.h,
      radius: 0.9 + Math.random() * 2.4,
      speed: 12 + Math.random() * 34,
      drift: -10 + Math.random() * 20,
      alpha: 0.18 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function drawSnow(delta) {
    const ctx = snow.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, snow.w, snow.h);

    for (const flake of snow.particles) {
      flake.y += (flake.speed * delta) / 1000;
      flake.phase += delta / 1400;
      flake.x += (Math.sin(flake.phase) * 8 + flake.drift) * (delta / 1000);

      if (flake.y - flake.radius > snow.h) {
        flake.y = -flake.radius;
        flake.x = Math.random() * snow.w;
      }
      if (flake.x < -20) flake.x = snow.w + 20;
      if (flake.x > snow.w + 20) flake.x = -20;

      ctx.beginPath();
      ctx.fillStyle = `rgba(247, 249, 255, ${flake.alpha})`;
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let snowFrame = 0;
  let lastDrawTime = 0;

  function snowLoop(time) {
    if (!snow.running) return;
    const delta = lastDrawTime ? Math.min(time - lastDrawTime, 48) : 16;
    lastDrawTime = time;
    drawSnow(delta);
    snowFrame = global.requestAnimationFrame(snowLoop);
  }

  function startSnow() {
    if (snow.running || reduceMotion() || !snow.ctx) return;
    snow.running = true;
    lastDrawTime = 0;
    snowFrame = global.requestAnimationFrame(snowLoop);
  }

  function stopSnow() {
    snow.running = false;
    global.cancelAnimationFrame(snowFrame);
  }

  function resizeSnow() {
    if (!snow.canvas) return;
    snow.w = global.innerWidth;
    snow.h = global.innerHeight;
    snow.ctx = fitCanvas(snow.canvas, snow.w, snow.h);
    buildSnowflakes();
    if (!snow.running) drawSnow(16); // статичный кадр для reduced-motion
  }

  /**
   * Инициализирует фоновый снег на переданном canvas.
   * @param {HTMLCanvasElement} canvas
   */
  function initSnow(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') return;

    snow.canvas = canvas;
    resizeSnow();

    let resizeTimer = 0;
    global.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resizeSnow, 150);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopSnow();
      else startSnow();
    });

    startSnow();
  }

  /* --- Конфетти --- */

  function drawConfetti(delta) {
    const ctx = confetti.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, confetti.w, confetti.h);

    const alive = [];

    for (const piece of confetti.particles) {
      piece.life -= delta;
      if (piece.life <= 0) continue;

      piece.vy += 0.0009 * delta;
      piece.x += (piece.vx * delta) / 1000;
      piece.y += (piece.vy * delta) / 1000;
      piece.rotation += piece.spin * (delta / 1000);

      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rotation);
      ctx.globalAlpha = Math.max(0, Math.min(1, piece.life / 700));
      ctx.fillStyle = piece.color;

      if (piece.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, piece.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      }

      ctx.restore();
      alive.push(piece);
    }

    confetti.particles = alive;
  }

  function confettiLoop(time) {
    const delta = lastDrawTime ? Math.min(time - lastDrawTime, 48) : 16;
    lastDrawTime = time;
    drawConfetti(delta);

    if (confetti.particles.length > 0) {
      confetti.frame = global.requestAnimationFrame(confettiLoop);
    } else if (confetti.ctx) {
      confetti.ctx.clearRect(0, 0, confetti.w, confetti.h);
    }
  }

  /**
   * Запускает вспышку конфетти в точке экрана.
   * @param {{ x: number, y: number }} origin
   */
  function burstConfetti({ x, y }) {
    if (reduceMotion()) return;

    if (!confetti.canvas) {
      confetti.canvas = document.getElementById('confetti-layer');
      if (!confetti.canvas) return;
    }

    confetti.w = global.innerWidth;
    confetti.h = global.innerHeight;
    confetti.ctx = fitCanvas(confetti.canvas, confetti.w, confetti.h);
    if (!confetti.ctx) return;

    const count = 54;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 120 + Math.random() * 260;
      confetti.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        size: 4 + Math.random() * 7,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * Math.PI,
        spin: -6 + Math.random() * 12,
        shape: Math.random() > 0.45 ? 'rect' : 'circle',
        life: 900 + Math.random() * 700 + 100,
      });
    }

    lastDrawTime = 0;
    global.cancelAnimationFrame(confetti.frame);
    confetti.frame = global.requestAnimationFrame(confettiLoop);
  }

  /**
   * Полностью останавливает фоновые анимации (например, при уходе со страницы).
   */
  function stopAll() {
    stopSnow();
    global.cancelAnimationFrame(confetti.frame);
    confetti.particles = [];
    snow.ctx?.clearRect(0, 0, snow.w, snow.h);
    confetti.ctx?.clearRect(0, 0, confetti.w, confetti.h);
  }

  Advent.effects = Object.freeze({ initSnow, burstConfetti, stopAll });
})(window);
