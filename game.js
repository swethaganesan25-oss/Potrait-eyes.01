/**
 * PORTRAIT EYES — Centralized Game State Manager, Environments, & Gameplay Loop
 */
(function (global) {
  'use strict';

  const SAVE_KEY = 'portrait_eyes_save_v1';

  const GAME_STATES = {
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    HOW_TO_PLAY: 'HOW_TO_PLAY',
    OBSERVATION: 'OBSERVATION',
    LOOK_AWAY: 'LOOK_AWAY',
    REOBSERVATION: 'REOBSERVATION',
    RESULTS: 'RESULTS',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    CINEMATIC: 'CINEMATIC',
    FINAL_VICTORY: 'FINAL_VICTORY'
  };

  const VALID_PHASE_TRANSITIONS = {
    OBSERVATION: [GAME_STATES.LOOK_AWAY, GAME_STATES.PAUSED, GAME_STATES.MENU],
    LOOK_AWAY: [GAME_STATES.REOBSERVATION, GAME_STATES.PAUSED, GAME_STATES.MENU],
    REOBSERVATION: [GAME_STATES.RESULTS, GAME_STATES.PAUSED, GAME_STATES.MENU],
    RESULTS: [GAME_STATES.LEVEL_COMPLETE, GAME_STATES.GAME_OVER, GAME_STATES.CINEMATIC, GAME_STATES.PAUSED, GAME_STATES.MENU]
  };

  const LEVEL_CONFIGS = [
    {
      level: 1,
      title: 'The Forgotten Gallery',
      difficulty: 'Easy',
      portraitCount: 6,
      observeDuration: 15,
      lookAwayDuration: 4,
      changeCount: 2,
      identifyDuration: 25,
      gridClass: 'cols-3',
      thumb: 'assets/backgrounds/level1-thumb.svg',
      description: 'An abandoned wing lit by faint moonlight. Observe 6 portraits and spot 2 subtle shifts.',
      pointsPerHit: 150,
      wrongPenalty: 75,
      missPenalty: 50,
      comboBonusStep: 0,
      timeBonusRate: 4,
      compoundChance: 0,
      minHitsToPass: 2,
      minAccuracyToPass: 60
    },
    {
      level: 2,
      title: 'The Whispering Hall',
      difficulty: 'Medium',
      portraitCount: 8,
      observeDuration: 12,
      lookAwayDuration: 5,
      changeCount: 3,
      identifyDuration: 22,
      gridClass: 'cols-4',
      thumb: 'assets/backgrounds/level2-thumb.svg',
      description: 'Flickering lamps and burgundy drapes hide shifting shadows and vanishing details among 8 portraits.',
      pointsPerHit: 200,
      wrongPenalty: 100,
      missPenalty: 65,
      comboBonusStep: 50,
      timeBonusRate: 5,
      compoundChance: 0,
      minHitsToPass: 2,
      minAccuracyToPass: 55
    },
    {
      level: 3,
      title: 'The Last Portrait',
      difficulty: 'Hard',
      portraitCount: 10,
      observeDuration: 10,
      lookAwayDuration: 6,
      changeCount: 4,
      identifyDuration: 20,
      gridClass: 'cols-5',
      thumb: 'assets/backgrounds/level3-thumb.svg',
      description: 'A cracked sanctum bathed in cold moonlight and crimson gloom. Spot 4 changes across 10 portraits.',
      pointsPerHit: 250,
      wrongPenalty: 120,
      missPenalty: 80,
      comboBonusStep: 75,
      timeBonusRate: 6,
      compoundChance: 0.55,
      minHitsToPass: 3,
      minAccuracyToPass: 60
    }
  ];

  // =========================================================================
  // Save Persistence
  // =========================================================================
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function clampInt(val, min, max, fallback = 0) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  }

  function createDefaultSaveData() {
    return {
      unlockedLevel: 1,
      bestScores: { 1: 0, 2: 0, 3: 0 },
      bestStars: { 1: 0, 2: 0, 3: 0 },
      bestAccuracies: { 1: 0, 2: 0, 3: 0 }
    };
  }

  function normalizeLevelMap(source, min, max) {
    const map = {};
    for (const cfg of LEVEL_CONFIGS) {
      const val = source && typeof source === 'object' ? source[cfg.level] : 0;
      map[cfg.level] = clampInt(val, min, max, 0);
    }
    return map;
  }

  function loadSaveData() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            unlockedLevel: clampInt(parsed.unlockedLevel, 1, LEVEL_CONFIGS.length, 1),
            bestScores: normalizeLevelMap(parsed.bestScores, 0, Number.MAX_SAFE_INTEGER),
            bestStars: normalizeLevelMap(parsed.bestStars, 0, 3),
            bestAccuracies: normalizeLevelMap(parsed.bestAccuracies, 0, 100)
          };
        }
      }
    } catch (e) {
      // Fallback if storage unavailable or malformed
    }
    return createDefaultSaveData();
  }

  function persistSaveData(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  // =========================================================================
  // Environment & Particle Canvas Renderers
  // =========================================================================
  class EnvironmentRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dustMotes = [];
      this.fogBanks = [];
      this.silhouettes = [];
      this.particles = [];
      this.lightningTimer = 7.5;
      this.lightningFlash = 0;
      this.backdropCanvas = document.createElement('canvas');
      this.backdropCtx = this.backdropCanvas.getContext('2d');
      this.cachedBackdropKey = '';
      this.initParticles();
      this.resize();
    }

    initParticles() {
      this.dustMotes = [];
      for (let i = 0; i < 48; i++) {
        this.dustMotes.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.8 + Math.random() * 2.1,
          vx: (Math.random() - 0.5) * 0.014,
          vy: -0.005 - Math.random() * 0.012,
          alpha: 0.15 + Math.random() * 0.4,
          phase: Math.random() * Math.PI * 2
        });
      }
      this.fogBanks = [];
      for (let i = 0; i < 6; i++) {
        this.fogBanks.push({
          x: Math.random(),
          y: 0.78 + Math.random() * 0.18,
          rx: 0.22 + Math.random() * 0.18,
          ry: 0.06 + Math.random() * 0.05,
          speed: (0.008 + Math.random() * 0.01) * (i % 2 === 0 ? 1 : -1)
        });
      }
      this.silhouettes = [
        { x: 0.12, dir: 1, speed: 0.012, alpha: 0 },
        { x: 0.85, dir: -1, speed: 0.015, alpha: 0 }
      ];
    }

    resize() {
      if (!this.ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, window.innerWidth || 1);
      const h = Math.max(1, window.innerHeight || 1);
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.cachedBackdropKey = '';
    }

    ensureBackdropCache(envIndex) {
      const key = `${this.w}x${this.h}@${this.dpr}:${envIndex}`;
      if (this.cachedBackdropKey === key) return;
      this.cachedBackdropKey = key;

      const w = this.w;
      const h = this.h;
      const dpr = this.dpr || 1;
      this.backdropCanvas.width = Math.floor(w * dpr);
      this.backdropCanvas.height = Math.floor(h * dpr);
      const bctx = this.backdropCtx;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, w, h);

      // Wall base gradient per environment
      const bg = bctx.createLinearGradient(0, 0, 0, h);
      if (envIndex === 1) {
        bg.addColorStop(0, '#141318');
        bg.addColorStop(0.7, '#1B1819');
        bg.addColorStop(1, '#09090D');
      } else if (envIndex === 2) {
        bg.addColorStop(0, '#291018');
        bg.addColorStop(0.55, '#191216');
        bg.addColorStop(1, '#08070B');
      } else {
        bg.addColorStop(0, '#07070B');
        bg.addColorStop(0.6, '#120F16');
        bg.addColorStop(1, '#050508');
      }
      bctx.fillStyle = bg;
      bctx.fillRect(0, 0, w, h);

      // Subtle vintage wallpaper vertical stripes
      bctx.fillStyle = envIndex === 2 ? 'rgba(72, 29, 41, 0.22)' : 'rgba(178, 138, 80, 0.03)';
      const stripeW = 46;
      for (let x = 0; x < w; x += stripeW * 2) {
        bctx.fillRect(x, 0, stripeW, h * 0.82);
      }

      // Perspective wooden floorboards at bottom
      const floorY = h * 0.82;
      bctx.fillStyle = '#0D0B0D';
      bctx.fillRect(0, floorY, w, h - floorY);
      bctx.strokeStyle = 'rgba(178, 138, 80, 0.11)';
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.moveTo(0, floorY);
      bctx.lineTo(w, floorY);
      for (let i = -6; i <= 6; i++) {
        bctx.moveTo(w * 0.5 + i * (w * 0.08), floorY);
        bctx.lineTo(w * 0.5 + i * (w * 0.22), h);
      }
      bctx.stroke();

      if (envIndex === 1) {
        for (const wx of [w * 0.14, w * 0.86]) {
          const beam = bctx.createLinearGradient(wx, h * 0.08, wx + 40, h * 0.85);
          beam.addColorStop(0, 'rgba(130, 146, 169, 0.12)');
          beam.addColorStop(1, 'rgba(130, 146, 169, 0)');
          bctx.fillStyle = beam;
          bctx.beginPath();
          bctx.moveTo(wx - 36, h * 0.06);
          bctx.lineTo(wx + 36, h * 0.06);
          bctx.lineTo(wx + 95, h * 0.86);
          bctx.lineTo(wx - 95, h * 0.86);
          bctx.closePath();
          bctx.fill();
        }
      } else if (envIndex === 2) {
        bctx.strokeStyle = 'rgba(178, 138, 80, 0.12)';
        bctx.lineWidth = 2;
        bctx.strokeRect(w * 0.05, h * 0.06, w * 0.9, floorY - h * 0.06);
      } else {
        bctx.strokeStyle = 'rgba(130, 146, 169, 0.16)';
        bctx.lineWidth = 1.4;
        const cracks = [
          [[0.08, 0.12], [0.13, 0.28], [0.10, 0.42], [0.16, 0.60]],
          [[0.91, 0.15], [0.85, 0.32], [0.88, 0.48], [0.82, 0.65]],
          [[0.48, 0.02], [0.51, 0.14], [0.47, 0.22]]
        ];
        for (const path of cracks) {
          bctx.beginPath();
          path.forEach(([px, py], i) => {
            if (i === 0) bctx.moveTo(px * w, py * h);
            else bctx.lineTo(px * w, py * h);
          });
          bctx.stroke();
        }

        const moonGlow = bctx.createRadialGradient(w * 0.5, h * 0.18, 20, w * 0.5, h * 0.3, w * 0.45);
        moonGlow.addColorStop(0, 'rgba(130, 146, 169, 0.13)');
        moonGlow.addColorStop(1, 'rgba(9, 9, 13, 0)');
        bctx.fillStyle = moonGlow;
        bctx.fillRect(0, 0, w, h);
      }
    }

    update(dt, envIndex, timeSec) {
      for (const d of this.dustMotes) {
        d.x += (d.vx + Math.sin(timeSec * 0.85 + d.phase) * 0.004) * dt;
        d.y += d.vy * dt;
        if (d.y < -0.02) d.y = 1.02;
        if (d.x < -0.02) d.x = 1.02;
        if (d.x > 1.02) d.x = -0.02;
      }
      for (const f of this.fogBanks) {
        f.x += f.speed * dt;
        if (f.x > 1.25) f.x = -0.25;
        if (f.x < -0.25) f.x = 1.25;
      }
      if (envIndex >= 2) {
        for (const s of this.silhouettes) {
          s.x += s.dir * s.speed * dt;
          if (s.x > 1.15) s.dir = -1;
          if (s.x < -0.15) s.dir = 1;
          s.alpha = 0.22 + Math.sin(timeSec * 0.7 + s.x * 5) * 0.1;
        }
      }
      if (envIndex === 3) {
        if (this.lightningFlash > 0) {
          this.lightningFlash = Math.max(0, this.lightningFlash - dt * 1.9);
        }
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningFlash = 0.26;
          this.lightningTimer = 8.5 + Math.random() * 7.5;
        }
      } else {
        this.lightningFlash = 0;
      }
    }

    render(envIndex, timeSec, lighting) {
      const ctx = this.ctx;
      if (!ctx) return;
      const w = this.w;
      const h = this.h;
      const opts = lighting || {};
      const tension = Math.max(0, Math.min(1, opts.tension || 0));
      const px = typeof opts.pointerX === 'number' ? opts.pointerX : 0.5;
      const py = typeof opts.pointerY === 'number' ? opts.pointerY : 0.5;
      this.ensureBackdropCache(envIndex);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(this.backdropCanvas, 0, 0, w, h);

      const floorY = h * 0.82;

      // Environment-specific dynamic lighting details
      const flickerBoost = 1 + tension * 0.85;
      const flicker1 = 0.78 + Math.sin(timeSec * 6.5 * flickerBoost) * (0.1 + tension * 0.08) + Math.sin(timeSec * 14.3) * 0.07;
      const flicker2 = 0.72 + Math.cos(timeSec * 5.2 * flickerBoost) * (0.14 + tension * 0.08) + Math.sin(timeSec * 19.1) * 0.08;

      if (envIndex === 1) {
        this.drawWallSconce(ctx, w * 0.34, h * 0.17, flicker1, 'rgba(178, 138, 80, 0.22)');
        this.drawWallSconce(ctx, w * 0.66, h * 0.17, flicker2, 'rgba(178, 138, 80, 0.22)');
      } else if (envIndex === 2) {
        this.drawWallSconce(ctx, w * 0.22, h * 0.16, flicker1, 'rgba(196, 128, 72, 0.25)');
        this.drawWallSconce(ctx, w * 0.50, h * 0.13, flicker2, 'rgba(196, 128, 72, 0.20)');
        this.drawWallSconce(ctx, w * 0.78, h * 0.16, flicker1, 'rgba(196, 128, 72, 0.25)');
      } else {
        const redAccent = ctx.createRadialGradient(w * 0.5, h * 0.52, 10, w * 0.5, h * 0.52, w * 0.42);
        redAccent.addColorStop(0, `rgba(139, 32, 43, ${0.14 * flicker1})`);
        redAccent.addColorStop(1, 'rgba(139, 32, 43, 0)');
        ctx.fillStyle = redAccent;
        ctx.fillRect(0, 0, w, h);

        if (this.lightningFlash > 0.005) {
          ctx.fillStyle = `rgba(170, 192, 224, ${(this.lightningFlash * 0.35).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }
      }

      // Moving background silhouettes (Env 2 & 3)
      if (envIndex >= 2) {
        for (const s of this.silhouettes) {
          const sx = s.x * w;
          const sy = floorY;
          ctx.fillStyle = `rgba(4, 4, 7, ${envIndex === 3 ? s.alpha * 1.4 : s.alpha * 0.8})`;
          ctx.beginPath();
          ctx.ellipse(sx, sy - 165, 20, 26, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(sx - 38, sy);
          ctx.quadraticCurveTo(sx - 28, sy - 138, sx, sy - 138);
          ctx.quadraticCurveTo(sx + 28, sy - 138, sx + 38, sy);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Creeping floor fog (Env 2 & 3, subtle in Env 1)
      const fogAlpha = envIndex === 1 ? 0.04 : envIndex === 2 ? 0.11 : 0.14;
      for (const f of this.fogBanks) {
        const fx = f.x * w;
        const fy = f.y * h;
        const rx = f.rx * w;
        const ry = f.ry * h;
        const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, rx);
        fg.addColorStop(0, `rgba(130, 146, 169, ${fogAlpha})`);
        fg.addColorStop(1, 'rgba(130, 146, 169, 0)');
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating dust particles
      for (const d of this.dustMotes) {
        ctx.fillStyle = `rgba(216, 200, 170, ${d.alpha})`;
        ctx.beginPath();
        ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dynamic cursor lantern / moonlight visibility cone
      const lx = px * w;
      const ly = py * h;
      const lanternR = Math.max(220, Math.min(w, h) * 0.38);
      const lanternColor = envIndex === 3
        ? 'rgba(130, 146, 169, 0.085)'
        : envIndex === 2
          ? 'rgba(196, 138, 80, 0.085)'
          : 'rgba(178, 138, 80, 0.075)';
      const lantern = ctx.createRadialGradient(lx, ly, 12, lx, ly, lanternR);
      lantern.addColorStop(0, lanternColor);
      lantern.addColorStop(1, 'rgba(9, 9, 13, 0)');
      ctx.fillStyle = lantern;
      ctx.fillRect(0, 0, w, h);

      // Urgency darkening pulse when timer is critically low
      if (tension > 0) {
        ctx.fillStyle = `rgba(5, 3, 6, ${(tension * 0.24).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    drawWallSconce(ctx, x, y, flicker, color) {
      const r = 135 * flicker;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(9, 9, 13, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#B28A50';
      ctx.fillRect(x - 3, y + 4, 6, 14);
      ctx.fillStyle = 'rgba(244, 210, 138, 0.9)';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 3.2, 6 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  class VictoryParticles {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.active = false;
      this.particles = [];
      this.resize();
    }

    resize() {
      if (!this.ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, window.innerWidth || 1);
      const h = Math.max(1, window.innerHeight || 1);
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.w = w;
      this.h = h;
    }

    burst() {
      this.active = true;
      this.particles = [];
      for (let i = 0; i < 70; i++) {
        this.particles.push({
          x: Math.random() * this.w,
          y: this.h * (0.4 + Math.random() * 0.6),
          vx: (Math.random() - 0.5) * 45,
          vy: -35 - Math.random() * 85,
          r: 1.5 + Math.random() * 2.8,
          alpha: 0.4 + Math.random() * 0.6,
          color: Math.random() > 0.25 ? '#B28A50' : '#D8C8AA'
        });
      }
    }

    stop() {
      this.active = false;
      this.ctx.clearRect(0, 0, this.w, this.h);
    }

    updateAndRender(dt, pointerX, pointerY) {
      if (!this.active) return;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      const px = typeof pointerX === 'number' ? pointerX * this.w : -9999;
      const py = typeof pointerY === 'number' ? pointerY * this.h : -9999;
      const repelRadius = 72;
      const repelRadiusSq = repelRadius * repelRadius;

      for (const p of this.particles) {
        const dx = p.x - px;
        const dy = p.y - py;
        const distSq = dx * dx + dy * dy;
        if (distSq > 1 && distSq < repelRadiusSq) {
          const dist = Math.sqrt(distSq);
          const push = (1 - dist / repelRadius) * 90 * dt;
          p.x += (dx / dist) * push;
          p.y += (dy / dist) * push;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= dt * 0.22;
        if (p.x < -10) p.x = this.w + 10;
        else if (p.x > this.w + 10) p.x = -10;
        if (p.alpha <= 0 || p.y < -10) {
          p.y = this.h + 10;
          p.x = Math.random() * this.w;
          p.alpha = 0.65;
        }
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // =========================================================================
  // Main Game Controller
  // =========================================================================
  class PortraitEyesGame {
    constructor() {
      this.state = GAME_STATES.MENU;
      this.pausedFromState = null;
      this.saveData = loadSaveData();

      this.currentLevelIndex = 0;
      this.roundPortraits = [];
      this.selectedIds = new Set();
      this.roundScore = 0;
      this.campaignScore = 0;
      this.runLevelScores = { 1: 0, 2: 0, 3: 0 };
      this.runLevelAccuracies = { 1: 0, 2: 0, 3: 0 };
      this.comboCount = 0;
      this.lastRoundSummary = null;

      this.phaseTimer = 0;
      this.phaseTotalDuration = 1;
      this.lastWarningSecond = -1;
      this.lastDisplayedTimerSec = -1;
      this.lastDisplayedLookAwaySec = -1;
      this.showingChangedState = false;
      this.tutorialDismissed = false;

      this.gazeNormX = 0;
      this.gazeNormY = 0;
      this.eventListeners = Object.create(null);
      this.targetGazeX = 0;
      this.targetGazeY = 0;
      this.pointerNormX = 0.5;
      this.pointerNormY = 0.5;
      this.inspectedIndex = -1;
      this.menuBlinkCooldown = 4.2;
      this.menuBlinkPhase = -1;
      this.menuBlinkAmount = 0;
      this.timeElapsed = 0;
      this.lastFrameTime = performance.now();
      this.initialized = false;

      this.cacheElements();
    }

    init() {
      if (this.initialized) return;
      if (!this.el.envCanvas || !this.el.fxCanvas || !this.el.portraitGrid) {
        console.error('Portrait Eyes: Missing required DOM canvas or gallery elements.');
        return;
      }
      if (!global.PortraitEngine || !global.SoundEngine) {
        console.error('Portrait Eyes: Core engine modules failed to load.');
        return;
      }

      this.initialized = true;
      this.envRenderer = new EnvironmentRenderer(this.el.envCanvas);
      this.fxRenderer = new VictoryParticles(this.el.fxCanvas);

      this.bindEvents();
      this.syncSoundButtons();
      this.syncContinueButton();
      this.renderCentralMenuPortrait();
      this.showScreen(GAME_STATES.MENU);

      this.lastFrameTime = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    cacheElements() {
      const $ = (id) => document.getElementById(id);
      this.el = {
        root: $('game-root'),
        envCanvas: $('env-canvas'),
        fxCanvas: $('fx-canvas'),
        menuCentralCanvas: $('menu-central-canvas'),
        cinematicCanvas: $('cinematic-portrait-canvas'),
        cinematicCaption: $('cinematic-caption'),
        btnContinue: $('btn-continue'),

        screens: {
          MENU: $('screen-menu'),
          LEVEL_SELECT: $('screen-level-select'),
          HOW_TO_PLAY: $('screen-how-to-play'),
          GAMEPLAY: $('screen-gameplay'),
          LEVEL_COMPLETE: $('screen-victory'),
          GAME_OVER: $('screen-gameover'),
          CINEMATIC: $('screen-cinematic'),
          FINAL_VICTORY: $('screen-final-victory')
        },

        levelCardsGrid: $('level-cards-grid'),
        portraitGrid: $('portrait-grid'),

        hudLevelNum: $('hud-level-num'),
        hudLevelTitle: $('hud-level-title'),
        hudProgressDots: $('hud-progress-dots'),
        hudPhaseLabel: $('hud-phase-label'),
        hudTimerText: $('hud-timer-text'),
        hudTimerBar: $('hud-timer-bar'),
        hudScore: $('hud-score'),
        hudComboWrap: $('hud-combo-wrap'),
        hudCombo: $('hud-combo'),
        hudSelectionCount: $('hud-selection-count'),

        phasePromptText: $('phase-prompt-text'),
        btnSkipObserve: $('btn-skip-observe'),
        tutorialToast: $('tutorial-toast'),
        btnDismissTutorial: $('btn-dismiss-tutorial'),

        reobserveControls: $('reobserve-controls'),
        selectionHelper: $('selection-helper'),
        btnConfirmSelection: $('btn-confirm-selection'),

        resultsControls: $('results-controls'),
        resultsInlineSummary: $('results-inline-summary'),
        btnResultsContinue: $('btn-results-continue'),

        overlayLookAway: $('overlay-look-away'),
        lookAwayTimer: $('look-away-timer'),

        modalInspect: $('modal-inspect'),
        inspectCanvas: $('inspect-canvas'),
        inspectTitle: $('inspect-title'),
        inspectCategory: $('inspect-category'),
        inspectChangeNote: $('inspect-change-note'),
        btnCloseInspect: $('btn-close-inspect'),

        modalPause: $('modal-pause'),

        victoryStars: $('victory-stars'),
        vicScore: $('vic-score'),
        vicCorrect: $('vic-correct'),
        vicMissed: $('vic-missed'),
        vicAccuracy: $('vic-accuracy'),
        btnNextLevel: $('btn-next-level'),

        failScore: $('fail-score'),
        failCorrect: $('fail-correct'),
        failMissed: $('fail-missed'),
        failAccuracy: $('fail-accuracy'),

        finalStars: $('final-stars'),
        finLevelScore: $('fin-level-score'),
        finTotalScore: $('fin-total-score'),
        finAccuracy: $('fin-accuracy'),
        finStarsCount: $('fin-stars-count')
      };
    }

    bindEvents() {
      window.addEventListener('resize', () => {
        this.envRenderer.resize();
        this.fxRenderer.resize();
      });

      window.addEventListener('pointermove', (e) => {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        this.pointerNormX = clamp(e.clientX / w, 0, 1);
        this.pointerNormY = clamp(e.clientY / h, 0, 1);

        if (this.state === GAME_STATES.MENU && this.el.menuCentralCanvas) {
          const rect = this.el.menuCentralCanvas.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const cx = rect.left + rect.width * 0.5;
            const cy = rect.top + rect.height * 0.44;
            this.targetGazeX = clamp((e.clientX - cx) / (w * 0.45), -1, 1);
            this.targetGazeY = clamp((e.clientY - cy) / (h * 0.45), -1, 1);
            return;
          }
        }
        this.targetGazeX = this.pointerNormX * 2 - 1;
        this.targetGazeY = this.pointerNormY * 2 - 1;
      }, { passive: true });

      document.addEventListener('mouseleave', () => {
        this.targetGazeX = 0;
        this.targetGazeY = 0;
        this.pointerNormX = 0.5;
        this.pointerNormY = 0.5;
      });

      // Menu Buttons
      document.getElementById('btn-play').addEventListener('click', () => {
        global.SoundEngine.unlock();
        this.resetCampaignRun();
        this.startLevel(0);
      });
      if (this.el.btnContinue) {
        this.el.btnContinue.addEventListener('click', () => {
          global.SoundEngine.unlock();
          this.resetCampaignRun();
          const targetIdx = clampInt(this.saveData.unlockedLevel - 1, 0, LEVEL_CONFIGS.length - 1, 0);
          this.startLevel(targetIdx);
        });
      }
      document.getElementById('btn-level-select').addEventListener('click', () => {
        global.SoundEngine.unlock();
        this.openLevelSelect();
      });
      document.getElementById('btn-how-to-play').addEventListener('click', () => {
        global.SoundEngine.unlock();
        this.setState(GAME_STATES.HOW_TO_PLAY);
      });

      document.getElementById('btn-levels-back').addEventListener('click', () => this.returnToMenu());
      document.getElementById('btn-how-back').addEventListener('click', () => this.returnToMenu());

      // Sound Toggle Buttons
      document.querySelectorAll('.sound-toggle-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          global.SoundEngine.toggle();
          this.syncSoundButtons();
          if (this.isGameplayActiveState(this.state) && global.SoundEngine.isEnabled()) {
            global.SoundEngine.startAmbience(this.currentLevelIndex + 1);
          }
        });
      });

      // Gameplay Controls
      this.el.btnSkipObserve.addEventListener('click', () => {
        if (this.state === GAME_STATES.OBSERVATION) {
          this.closeInspectModal();
          this.beginLookAwayPhase();
        }
      });
      this.el.btnDismissTutorial.addEventListener('click', () => {
        this.tutorialDismissed = true;
        this.el.tutorialToast.classList.add('hidden');
      });
      this.el.btnConfirmSelection.addEventListener('click', () => {
        if (this.state === GAME_STATES.REOBSERVATION) {
          this.submitSelections();
        }
      });
      this.el.btnResultsContinue.addEventListener('click', () => {
        if (this.state === GAME_STATES.RESULTS) {
          this.advanceAfterResults();
        }
      });

      // Inspection Modal
      this.el.btnCloseInspect.addEventListener('click', () => this.closeInspectModal());
      this.el.modalInspect.addEventListener('click', (e) => {
        if (e.target === this.el.modalInspect) this.closeInspectModal();
      });

      // Pause Menu
      document.getElementById('btn-pause').addEventListener('click', () => this.pauseGame());
      document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        this.el.modalPause.classList.add('hidden');
        this.pausedFromState = null;
        global.SoundEngine.setDucking(false);
        this.startLevel(this.currentLevelIndex);
      });
      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        this.el.modalPause.classList.add('hidden');
        this.returnToMenu();
      });

      // Victory / Game Over / Cinematic / Final Victory
      this.el.btnNextLevel.addEventListener('click', () => {
        const nextIdx = this.currentLevelIndex + 1;
        if (nextIdx < LEVEL_CONFIGS.length) {
          this.startLevel(nextIdx);
        }
      });
      document.getElementById('btn-vic-replay').addEventListener('click', () => this.startLevel(this.currentLevelIndex));
      document.getElementById('btn-vic-menu').addEventListener('click', () => this.returnToMenu());

      document.getElementById('btn-fail-retry').addEventListener('click', () => this.startLevel(this.currentLevelIndex));
      document.getElementById('btn-fail-menu').addEventListener('click', () => this.returnToMenu());

      document.getElementById('btn-cinematic-continue').addEventListener('click', () => this.showFinalVictory());
      document.getElementById('btn-final-replay').addEventListener('click', () => {
        this.resetCampaignRun();
        this.startLevel(0);
      });
      document.getElementById('btn-final-levels').addEventListener('click', () => this.openLevelSelect());
      document.getElementById('btn-final-menu').addEventListener('click', () => this.returnToMenu());

      // Keyboard Support
      window.addEventListener('keydown', (e) => this.handleKeydown(e));

      // Auto-pause on tab hide / window blur during active gameplay
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (this.state === GAME_STATES.OBSERVATION ||
            this.state === GAME_STATES.LOOK_AWAY ||
            this.state === GAME_STATES.REOBSERVATION) {
            this.pauseGame();
          }
        } else {
          this.lastFrameTime = performance.now();
        }
      });

      window.addEventListener('blur', () => {
        if (this.state === GAME_STATES.OBSERVATION ||
          this.state === GAME_STATES.LOOK_AWAY ||
          this.state === GAME_STATES.REOBSERVATION) {
          this.pauseGame();
        }
      });
    }

    on(eventName, handler) {
      if (typeof handler !== 'function') return () => {};
      if (!this.eventListeners[eventName]) {
        this.eventListeners[eventName] = new Set();
      }
      this.eventListeners[eventName].add(handler);
      return () => this.off(eventName, handler);
    }

    off(eventName, handler) {
      const set = this.eventListeners[eventName];
      if (set) set.delete(handler);
    }

    emit(eventName, payload) {
      const set = this.eventListeners[eventName];
      if (!set) return;
      for (const fn of set) {
        try {
          fn(payload);
        } catch (err) {
          console.error(`Portrait Eyes event handler error (${eventName}):`, err);
        }
      }
    }

    handleKeydown(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      const isInspectOpen = !this.el.modalInspect.classList.contains('hidden');
      if (e.key === 'Escape') {
        if (isInspectOpen) {
          this.closeInspectModal();
          return;
        }
        if (this.state === GAME_STATES.PAUSED) {
          this.resumeGame();
          return;
        }
        if (this.state === GAME_STATES.OBSERVATION || this.state === GAME_STATES.REOBSERVATION || this.state === GAME_STATES.RESULTS) {
          this.pauseGame();
          return;
        }
      }

      if (isInspectOpen) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const step = e.key === 'ArrowRight' ? 1 : -1;
          this.stepInspectModal(step);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.closeInspectModal();
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        global.SoundEngine.toggle();
        this.syncSoundButtons();
        if (this.isGameplayActiveState(this.state) && global.SoundEngine.isEnabled()) {
          global.SoundEngine.startAmbience(this.currentLevelIndex + 1);
        }
        return;
      }

      if (this.state === GAME_STATES.OBSERVATION || this.state === GAME_STATES.REOBSERVATION) {
        const num = e.key === '0' ? 10 : (/^[1-9]$/.test(e.key) ? Number(e.key) : -1);
        if (num >= 1 && num <= this.roundPortraits.length) {
          const portrait = this.roundPortraits[num - 1];
          if (this.state === GAME_STATES.OBSERVATION) {
            this.openInspectModal(portrait);
          } else {
            this.togglePortraitSelection(portrait.id);
          }
        } else if (e.key === 'Enter' && (!document.activeElement || document.activeElement.tagName !== 'BUTTON')) {
          if (this.state === GAME_STATES.REOBSERVATION) {
            this.submitSelections();
          } else if (this.state === GAME_STATES.OBSERVATION) {
            this.closeInspectModal();
            this.beginLookAwayPhase();
          }
        }
      } else if (this.state === GAME_STATES.RESULTS && e.key === 'Enter' && (!document.activeElement || document.activeElement.tagName !== 'BUTTON')) {
        this.advanceAfterResults();
      }
    }

    syncSoundButtons() {
      const enabled = global.SoundEngine.isEnabled();
      document.querySelectorAll('.sound-toggle-btn').forEach((btn) => {
        const icon = btn.querySelector('.sound-icon');
        const label = btn.querySelector('.sound-label');
        if (icon) icon.src = enabled ? 'assets/ui/sound-on.svg' : 'assets/ui/sound-off.svg';
        if (label) label.textContent = enabled ? 'SOUND: ON' : 'SOUND: OFF';
      });
    }

    renderCentralMenuPortrait() {
      if (!this.el.menuCentralCanvas) return;
      global.PortraitEngine.renderCentralMenuPortrait(
        this.el.menuCentralCanvas,
        this.gazeNormX,
        this.gazeNormY,
        false,
        { blinkAmount: this.menuBlinkAmount }
      );
    }

    isGameplayActiveState(st) {
      return st === GAME_STATES.OBSERVATION ||
        st === GAME_STATES.LOOK_AWAY ||
        st === GAME_STATES.REOBSERVATION ||
        st === GAME_STATES.RESULTS;
    }

    setState(nextState, force = false) {
      const prevState = this.state;
      const allowed = VALID_PHASE_TRANSITIONS[prevState];
      if (!force && allowed && !allowed.includes(nextState)) {
        console.warn(`Portrait Eyes: Blocked invalid state transition ${prevState} -> ${nextState}`);
        return false;
      }
      this.state = nextState;
      if (nextState !== GAME_STATES.PAUSED) {
        this.showScreen(nextState);
      }
      this.emit('state:change', { from: prevState, to: nextState, level: this.currentLevelIndex + 1 });
      return true;
    }

    showScreen(stateKey) {
      Object.values(this.el.screens).forEach((sec) => {
        if (sec) sec.classList.remove('active');
      });

      if (stateKey === GAME_STATES.OBSERVATION ||
        stateKey === GAME_STATES.LOOK_AWAY ||
        stateKey === GAME_STATES.REOBSERVATION ||
        stateKey === GAME_STATES.RESULTS) {
        this.el.screens.GAMEPLAY.classList.add('active');
      } else if (this.el.screens[stateKey]) {
        this.el.screens[stateKey].classList.add('active');
      }
    }

    syncContinueButton() {
      if (!this.el.btnContinue) return;
      const unlocked = clampInt(this.saveData.unlockedLevel, 1, LEVEL_CONFIGS.length, 1);
      if (unlocked > 1) {
        this.el.btnContinue.textContent = `CONTINUE (LEVEL ${unlocked})`;
        this.el.btnContinue.classList.remove('hidden');
      } else {
        this.el.btnContinue.classList.add('hidden');
      }
    }

    returnToMenu() {
      this.closeInspectModal();
      this.el.overlayLookAway.classList.add('hidden');
      this.el.modalPause.classList.add('hidden');
      if (this.el.root) this.el.root.classList.remove('is-shaking', 'high-tension');
      this.fxRenderer.stop();
      global.SoundEngine.setDucking(false);
      global.SoundEngine.stopAmbience();
      this.pausedFromState = null;
      this.syncContinueButton();
      this.setState(GAME_STATES.MENU, true);
      this.renderCentralMenuPortrait();
    }

    openLevelSelect() {
      this.fxRenderer.stop();
      global.SoundEngine.stopAmbience();
      this.renderLevelSelectCards();
      this.setState(GAME_STATES.LEVEL_SELECT, true);
    }

    renderLevelSelectCards() {
      const grid = this.el.levelCardsGrid;
      grid.innerHTML = '';

      LEVEL_CONFIGS.forEach((cfg, idx) => {
        const unlocked = cfg.level <= this.saveData.unlockedLevel;
        const bestScore = this.saveData.bestScores[cfg.level] || 0;
        const bestStars = this.saveData.bestStars[cfg.level] || 0;
        const bestAcc = this.saveData.bestAccuracies[cfg.level] || 0;

        const card = document.createElement('article');
        card.className = `level-card ${unlocked ? 'unlocked' : 'locked'}`;

        let starsHtml = '';
        for (let s = 1; s <= 3; s++) {
          starsHtml += `<img src="assets/ui/${s <= bestStars ? 'star-filled' : 'star-empty'}.svg" alt="${s <= bestStars ? 'Star' : 'Empty Star'}" />`;
        }

        card.innerHTML = `
          <div class="level-thumb-wrap">
            <img src="${cfg.thumb}" alt="${cfg.title}" />
            ${unlocked ? '' : '<div class="level-lock-badge">LOCKED</div>'}
          </div>
          <div class="level-card-body">
            <div class="level-meta-row">
              <span>LEVEL ${cfg.level}</span>
              <span class="difficulty-pill">${cfg.difficulty}</span>
            </div>
            <h3 class="level-card-title">${cfg.title}</h3>
            <p class="level-card-info">${cfg.description}</p>
            <div class="level-stats-line">
              <span>Best: <strong>${bestScore}</strong>${bestAcc > 0 ? ` (${bestAcc}%)` : ''}</span>
              <span class="mini-stars">${starsHtml}</span>
            </div>
            <button class="btn ${unlocked ? 'btn-primary' : 'btn-secondary'}" type="button" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? 'ENTER GALLERY' : 'LOCKED'}
            </button>
          </div>
        `;

        const btn = card.querySelector('button');
        if (unlocked && btn) {
          btn.addEventListener('click', () => {
            global.SoundEngine.unlock();
            this.startLevel(idx);
          });
        }
        grid.appendChild(card);
      });
    }

    // =========================================================================
    // Level Initialization & Gameplay Phases
    // =========================================================================
    startLevel(levelIdx) {
      const safeIdx = clampInt(levelIdx, 0, LEVEL_CONFIGS.length - 1, 0);
      this.currentLevelIndex = safeIdx;
      const cfg = LEVEL_CONFIGS[safeIdx];

      this.pausedFromState = null;
      global.SoundEngine.setDucking(false);
      this.fxRenderer.stop();
      this.closeInspectModal();
      this.el.overlayLookAway.classList.add('hidden');
      this.el.modalPause.classList.add('hidden');
      if (this.el.root) this.el.root.classList.remove('is-shaking', 'high-tension');
      this.el.hudSelectionCount.classList.remove('combo-accent');
      this.el.selectionHelper.classList.remove('warning');

      this.selectedIds.clear();
      this.roundScore = 0;
      this.comboCount = 0;
      this.lastRoundSummary = null;
      this.showingChangedState = false;
      this.lastWarningSecond = -1;

      // Build randomized fresh portraits for this level
      this.roundPortraits = global.PortraitEngine.createRoundPortraits(cfg);

      this.renderPortraitGrid(cfg);
      this.updateProgressDots(cfg.level);
      this.beginObservationPhase(cfg);

      global.SoundEngine.startAmbience(cfg.level);
    }

    updateProgressDots(currentLevel) {
      this.el.hudProgressDots.innerHTML = '';
      for (let i = 1; i <= 3; i++) {
        const dot = document.createElement('span');
        dot.className = 'progress-dot';
        const clearedBefore = (this.saveData.bestStars[i] || 0) > 0;
        if (i === currentLevel) {
          dot.classList.add('current');
        } else if (i < currentLevel || clearedBefore) {
          dot.classList.add('done');
        }
        dot.title = `Level ${i}`;
        this.el.hudProgressDots.appendChild(dot);
      }
    }

    renderPortraitGrid(cfg) {
      const grid = this.el.portraitGrid;
      grid.className = `portrait-grid ${cfg.gridClass}`;
      grid.innerHTML = '';

      this.roundPortraits.forEach((p, idx) => {
        const card = document.createElement('div');
        card.className = 'portrait-card card-enter';
        card.style.setProperty('--card-index', String(idx));
        card.dataset.portraitId = p.id;
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `${p.title} (${p.category})`);

        const displayCanvas = document.createElement('canvas');
        displayCanvas.width = 320;
        displayCanvas.height = 410;
        displayCanvas.draggable = false;
        displayCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
        this.blitPortraitCanvas(displayCanvas, p.originalCanvas);

        const indexTag = document.createElement('span');
        indexTag.className = 'portrait-index-tag';
        indexTag.textContent = String(idx + 1);

        const inspectBtn = document.createElement('button');
        inspectBtn.type = 'button';
        inspectBtn.className = 'portrait-inspect-btn';
        inspectBtn.title = 'Inspect Portrait Up Close';
        inspectBtn.setAttribute('aria-label', `Inspect ${p.title}`);
        inspectBtn.innerHTML = '<img src="assets/ui/inspect-glass.svg" alt="Inspect" />';

        const nameplate = document.createElement('div');
        nameplate.className = 'portrait-nameplate';
        nameplate.textContent = p.title;

        inspectBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.isInteractionBlocked()) return;
          if (this.state === GAME_STATES.OBSERVATION || this.state === GAME_STATES.REOBSERVATION || this.state === GAME_STATES.RESULTS) {
            this.openInspectModal(p);
          }
        });

        card.addEventListener('click', () => {
          if (this.isInteractionBlocked()) return;
          if (this.state === GAME_STATES.OBSERVATION) {
            this.openInspectModal(p);
          } else if (this.state === GAME_STATES.REOBSERVATION) {
            this.togglePortraitSelection(p.id);
          } else if (this.state === GAME_STATES.RESULTS) {
            this.openInspectModal(p);
          }
        });

        card.addEventListener('keydown', (e) => {
          if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            card.click();
          }
        });

        card.appendChild(displayCanvas);
        card.appendChild(indexTag);
        card.appendChild(inspectBtn);
        card.appendChild(nameplate);

        p.cardEl = card;
        p.displayCanvas = displayCanvas;
        p.inspectedBefore = false;
        p.inspectedAfter = false;
        grid.appendChild(card);
      });
    }

    isInteractionBlocked() {
      return this.state === GAME_STATES.LOOK_AWAY ||
        this.state === GAME_STATES.PAUSED ||
        !this.el.modalInspect.classList.contains('hidden') ||
        !this.el.overlayLookAway.classList.contains('hidden');
    }

    blitPortraitCanvas(targetCanvas, sourceCanvas) {
      if (!targetCanvas || !sourceCanvas) return;
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
    }

    beginObservationPhase(cfg) {
      this.showingChangedState = false;
      this.phaseTotalDuration = cfg.observeDuration;
      this.phaseTimer = cfg.observeDuration;
      this.lastWarningSecond = -1;
      this.lastDisplayedTimerSec = -1;

      this.el.hudLevelNum.textContent = `LEVEL ${cfg.level}`;
      this.el.hudLevelTitle.textContent = cfg.title;
      this.el.hudPhaseLabel.textContent = 'OBSERVATION';
      this.el.hudScore.textContent = String(this.roundScore);
      this.el.hudSelectionCount.textContent = `0 / ${cfg.changeCount}`;
      this.el.hudComboWrap.classList.toggle('hidden', cfg.level < 2);
      this.el.hudCombo.textContent = `x${Math.max(1, this.comboCount)}`;

      this.el.phasePromptText.textContent = 'Remember their faces.';
      this.el.btnSkipObserve.classList.remove('hidden');
      this.el.reobserveControls.classList.add('hidden');
      this.el.resultsControls.classList.add('hidden');

      if (cfg.level === 1 && !this.tutorialDismissed) {
        this.updateLevelOneTutorial('OBSERVATION', cfg);
        this.el.tutorialToast.classList.remove('hidden');
      } else {
        this.el.tutorialToast.classList.add('hidden');
      }

      this.el.btnSkipObserve.disabled = false;
      this.el.btnConfirmSelection.disabled = false;
      this.el.btnResultsContinue.disabled = false;

      this.setState(GAME_STATES.OBSERVATION, true);
      this.updateTimerHUD();
      global.SoundEngine.playObservationStart();
    }

    beginLookAwayPhase() {
      if (this.state !== GAME_STATES.OBSERVATION) return;
      const cfg = LEVEL_CONFIGS[this.currentLevelIndex];
      this.el.btnSkipObserve.disabled = true;
      this.closeInspectModal();
      this.el.btnSkipObserve.classList.add('hidden');
      this.el.tutorialToast.classList.add('hidden');

      this.phaseTotalDuration = cfg.lookAwayDuration;
      this.phaseTimer = cfg.lookAwayDuration;
      this.lastWarningSecond = -1;
      this.lastDisplayedLookAwaySec = Math.max(1, Math.ceil(this.phaseTimer));

      this.el.hudPhaseLabel.textContent = 'LOOK AWAY';
      this.el.overlayLookAway.classList.remove('hidden');
      this.el.lookAwayTimer.textContent = String(this.lastDisplayedLookAwaySec);

      // Apply genuine randomized portrait changes while player looks away
      global.PortraitEngine.applyChanges(this.roundPortraits, cfg);

      this.setState(GAME_STATES.LOOK_AWAY);
      this.triggerScreenShake();
      global.SoundEngine.playLookAwayTransition();
    }

    beginReobservationPhase() {
      if (this.state !== GAME_STATES.LOOK_AWAY) return;
      const cfg = LEVEL_CONFIGS[this.currentLevelIndex];
      this.showingChangedState = true;
      this.el.overlayLookAway.classList.add('hidden');

      // Swap rendered portraits to their post-look-away states (only changed ones actually differ)
      for (const p of this.roundPortraits) {
        if (p.cardEl) {
          p.cardEl.classList.remove('inspected-observe', 'card-enter');
          void p.cardEl.offsetWidth;
          p.cardEl.classList.add('card-reveal');
        }
        this.blitPortraitCanvas(p.displayCanvas, p.changedCanvas);
      }

      this.phaseTotalDuration = cfg.identifyDuration;
      this.phaseTimer = cfg.identifyDuration;
      this.lastWarningSecond = -1;
      this.lastDisplayedTimerSec = -1;

      this.el.hudPhaseLabel.textContent = 'REOBSERVATION';
      this.el.phasePromptText.textContent = cfg.level === 3
        ? 'The sanctum bleeds. Identify all 4 portraits that shifted.'
        : cfg.level === 2
          ? 'The whispers fade—which shadows or details shifted?'
          : 'Which portraits have changed?';
      this.el.reobserveControls.classList.remove('hidden');
      this.el.resultsControls.classList.add('hidden');
      if (cfg.level === 1 && !this.tutorialDismissed) {
        this.updateLevelOneTutorial('REOBSERVATION', cfg);
        this.el.tutorialToast.classList.remove('hidden');
      } else {
        this.el.tutorialToast.classList.add('hidden');
      }
      this.updateSelectionUI();

      this.setState(GAME_STATES.REOBSERVATION);
      this.updateTimerHUD();
      global.SoundEngine.playReobservationStart();
    }

    updateLevelOneTutorial(phase, cfg) {
      if (!this.el.tutorialToast) return;
      const textEl = this.el.tutorialToast.querySelector('span');
      if (!textEl) return;
      if (phase === 'OBSERVATION') {
        textEl.innerHTML = '<strong>Level 1 Guide:</strong> Click any portrait (or press <strong>1–6</strong>) to inspect its face &amp; details up close. Press <strong>READY NOW</strong> once memorized.';
      } else if (phase === 'REOBSERVATION') {
        textEl.innerHTML = `<strong>Level 1 Guide:</strong> Something shifted in the dark. Click the <strong>${cfg.changeCount} portraits</strong> that changed, then press <strong>CONFIRM</strong>.`;
      }
    }

    togglePortraitSelection(portraitId) {
      if (this.state !== GAME_STATES.REOBSERVATION) return;
      const portrait = this.roundPortraits.find((p) => p.id === portraitId);
      if (!portrait) return;

      if (this.selectedIds.has(portraitId)) {
        this.selectedIds.delete(portraitId);
        portrait.cardEl.classList.remove('selected');
        global.SoundEngine.playSelect(false);
      } else {
        this.selectedIds.add(portraitId);
        portrait.cardEl.classList.add('selected');
        global.SoundEngine.playSelect(true);
      }
      this.updateSelectionUI();
      this.emit('portrait:toggle', {
        id: portraitId,
        selected: this.selectedIds.has(portraitId),
        totalSelected: this.selectedIds.size
      });
    }

    updateSelectionUI() {
      const cfg = LEVEL_CONFIGS[this.currentLevelIndex];
      const count = this.selectedIds.size;
      const target = cfg.changeCount;
      this.el.hudSelectionCount.textContent = `${count} / ${target}`;

      let helperText = `Select ${target} portraits that changed.`;
      let isWarning = false;
      if (count > 0 && count < target) {
        helperText = `Selected ${count} of ${target} — choose ${target - count} more.`;
      } else if (count === target) {
        helperText = `All ${target} marked — press CONFIRM when ready.`;
      } else if (count > target) {
        helperText = `${count} marked (${count - target} over limit — false picks lose points).`;
        isWarning = true;
      }

      this.el.selectionHelper.textContent = helperText;
      this.el.selectionHelper.classList.toggle('warning', isWarning);
      this.el.hudSelectionCount.classList.toggle('combo-accent', count === target);
    }

    submitSelections() {
      if (this.state !== GAME_STATES.REOBSERVATION) return;
      this.el.btnConfirmSelection.disabled = true;
      this.closeInspectModal();
      const cfg = LEVEL_CONFIGS[this.currentLevelIndex];

      let hits = 0;
      let missed = 0;
      let wrong = 0;
      let basePoints = 0;
      let comboPoints = 0;
      let penaltyPoints = 0;
      let streak = 0;
      let maxStreak = 0;

      // Evaluate player's selection order so Level 2+ combo streak tracks true pick sequence
      for (const id of this.selectedIds) {
        const p = this.roundPortraits.find((item) => item.id === id);
        if (!p) continue;
        p.cardEl.classList.remove('selected');
        if (p.isChanged) {
          hits++;
          streak++;
          maxStreak = Math.max(maxStreak, streak);
          const comboBonus = cfg.comboBonusStep > 0 ? (streak - 1) * cfg.comboBonusStep : 0;
          basePoints += cfg.pointsPerHit;
          comboPoints += comboBonus;
          p.cardEl.classList.add('res-correct');
          this.attachResultBadge(p.cardEl, 'correct', `CHANGED: ${p.changeType}`);
        } else {
          wrong++;
          streak = 0;
          penaltyPoints += cfg.wrongPenalty;
          p.cardEl.classList.add('res-wrong');
          this.attachResultBadge(p.cardEl, 'wrong', 'UNCHANGED');
        }
      }

      for (const p of this.roundPortraits) {
        if (p.isChanged && !this.selectedIds.has(p.id)) {
          missed++;
          streak = 0;
          penaltyPoints += cfg.missPenalty;
          p.cardEl.classList.add('res-missed');
          this.attachResultBadge(p.cardEl, 'missed', `MISSED: ${p.changeType}`);
        }
      }

      const timeBonus = hits > 0 ? Math.round(Math.max(0, this.phaseTimer) * (cfg.timeBonusRate || 5)) : 0;
      const score = Math.max(0, basePoints + comboPoints + timeBonus - penaltyPoints);
      this.roundScore = score;
      this.comboCount = maxStreak;

      const denominator = cfg.changeCount + wrong;
      const accuracy = denominator > 0 ? Math.round((hits / denominator) * 100) : 0;
      const passed = hits >= cfg.minHitsToPass && accuracy >= cfg.minAccuracyToPass;

      let stars = 0;
      if (passed) {
        if (hits === cfg.changeCount && wrong === 0) stars = 3;
        else if (accuracy >= 75) stars = 2;
        else stars = 1;
      }

      const inspectedCount = this.roundPortraits.filter((p) => p.inspectedBefore).length;

      this.lastRoundSummary = {
        hits,
        missed,
        wrong,
        score,
        basePoints,
        comboPoints,
        timeBonus,
        penaltyPoints,
        accuracy,
        passed,
        stars,
        inspectedCount,
        totalChanged: cfg.changeCount
      };

      // Update HUD & inline results summary
      this.el.hudScore.textContent = String(score);
      this.el.hudCombo.textContent = `x${Math.max(1, maxStreak)}`;
      this.el.hudPhaseLabel.textContent = 'RESULTS';
      this.el.hudTimerText.textContent = '--';
      this.el.hudTimerText.classList.remove('urgent');
      this.el.hudTimerBar.classList.remove('urgent');
      this.el.hudTimerBar.style.width = '100%';
      this.el.phasePromptText.textContent = passed
        ? 'Your eyes saw through the deception.'
        : 'You missed what shifted in the dark.';

      this.el.reobserveControls.classList.add('hidden');
      this.el.tutorialToast.classList.add('hidden');
      this.el.resultsControls.classList.remove('hidden');
      const bonusParts = [];
      if (comboPoints > 0) bonusParts.push(`+${comboPoints} combo`);
      if (timeBonus > 0) bonusParts.push(`+${timeBonus} speed`);
      const bonusSuffix = bonusParts.length > 0 ? ` (${bonusParts.join(', ')})` : '';
      this.el.resultsInlineSummary.innerHTML =
        `<strong>${hits}/${cfg.changeCount}</strong> Found • <strong>${wrong}</strong> False • Accuracy: <strong>${accuracy}%</strong> • Score: <strong>${score}</strong>${bonusSuffix}`;

      this.setState(GAME_STATES.RESULTS);
      this.emit('round:complete', { level: cfg.level, summary: this.lastRoundSummary });

      if (passed) {
        global.SoundEngine.playCorrect();
        this.saveProgress(cfg.level, score, stars, accuracy);
      } else {
        this.triggerScreenShake();
        global.SoundEngine.playIncorrect();
      }
    }

    attachResultBadge(cardEl, variant, text) {
      const badge = document.createElement('div');
      badge.className = `portrait-result-badge ${variant}`;
      badge.textContent = text;
      cardEl.appendChild(badge);
    }

    saveProgress(levelNum, score, stars, accuracy) {
      if (levelNum < 3 && this.saveData.unlockedLevel < levelNum + 1) {
        this.saveData.unlockedLevel = levelNum + 1;
      }
      if (score > (this.saveData.bestScores[levelNum] || 0)) {
        this.saveData.bestScores[levelNum] = score;
      }
      if (stars > (this.saveData.bestStars[levelNum] || 0)) {
        this.saveData.bestStars[levelNum] = stars;
      }
      if (accuracy > (this.saveData.bestAccuracies[levelNum] || 0)) {
        this.saveData.bestAccuracies[levelNum] = accuracy;
      }
      persistSaveData(this.saveData);
    }

    resetCampaignRun() {
      this.campaignScore = 0;
      this.runLevelScores = { 1: 0, 2: 0, 3: 0 };
      this.runLevelAccuracies = { 1: 0, 2: 0, 3: 0 };
    }

    advanceAfterResults() {
      if (this.state !== GAME_STATES.RESULTS) return;
      const summary = this.lastRoundSummary;
      if (!summary) return;
      this.el.btnResultsContinue.disabled = true;

      global.SoundEngine.stopAmbience();

      if (!summary.passed) {
        this.showFailureScreen(summary);
        return;
      }

      const levelNum = LEVEL_CONFIGS[this.currentLevelIndex].level;
      this.runLevelScores[levelNum] = summary.score;
      this.runLevelAccuracies[levelNum] = summary.accuracy;
      this.campaignScore = (this.runLevelScores[1] || 0) + (this.runLevelScores[2] || 0) + (this.runLevelScores[3] || 0);

      if (this.currentLevelIndex === LEVEL_CONFIGS.length - 1) {
        this.showCinematicEnding();
      } else {
        this.showVictoryScreen(summary);
      }
    }

    showVictoryScreen(summary) {
      this.renderStarRow(this.el.victoryStars, summary.stars);
      this.el.vicScore.textContent = String(summary.score);
      this.el.vicCorrect.textContent = `${summary.hits} / ${summary.totalChanged}`;
      this.el.vicMissed.textContent = String(summary.missed);
      this.el.vicAccuracy.textContent = `${summary.accuracy}%`;

      this.el.btnNextLevel.classList.toggle('hidden', this.currentLevelIndex >= LEVEL_CONFIGS.length - 1);
      this.setState(GAME_STATES.LEVEL_COMPLETE);
      this.fxRenderer.burst();
      global.SoundEngine.playVictory(false);
    }

    showFailureScreen(summary) {
      this.el.failScore.textContent = String(summary.score);
      this.el.failCorrect.textContent = `${summary.hits} / ${summary.totalChanged}`;
      this.el.failMissed.textContent = String(summary.missed);
      this.el.failAccuracy.textContent = `${summary.accuracy}%`;

      this.setState(GAME_STATES.GAME_OVER);
      global.SoundEngine.playGameOver();
    }

    showCinematicEnding() {
      const summary = this.lastRoundSummary;
      if (this.el.cinematicCaption && summary) {
        if (summary.stars === 3) {
          this.el.cinematicCaption.textContent = 'Not a single deception escaped your gaze. The final frame shatters, releasing every trapped soul in Blackwood Manor…';
        } else {
          this.el.cinematicCaption.textContent = 'The final frame parts the darkness. Though shadows clung to the sanctum, you survived the gaze of Blackwood Manor…';
        }
      }
      global.PortraitEngine.renderCentralMenuPortrait(this.el.cinematicCanvas, 0, 0, true);
      this.setState(GAME_STATES.CINEMATIC);
      this.triggerScreenShake();
      global.SoundEngine.playVictory(true);
    }

    showFinalVictory() {
      const summary = this.lastRoundSummary || { score: 0, accuracy: 0, stars: 3 };
      const totalBest =
        (this.saveData.bestScores[1] || 0) +
        (this.saveData.bestScores[2] || 0) +
        (this.saveData.bestScores[3] || 0);
      const totalStars =
        (this.saveData.bestStars[1] || 0) +
        (this.saveData.bestStars[2] || 0) +
        (this.saveData.bestStars[3] || 0);

      this.renderStarRow(this.el.finalStars, summary.stars);
      this.el.finLevelScore.textContent = String(summary.score);
      this.el.finTotalScore.textContent = String(Math.max(this.campaignScore, totalBest));
      this.el.finAccuracy.textContent = `${summary.accuracy}%`;
      this.el.finStarsCount.textContent = `${totalStars} / 9`;

      this.setState(GAME_STATES.FINAL_VICTORY);
      this.fxRenderer.burst();
    }

    renderStarRow(container, count) {
      container.innerHTML = '';
      for (let i = 1; i <= 3; i++) {
        const img = document.createElement('img');
        img.src = `assets/ui/${i <= count ? 'star-filled' : 'star-empty'}.svg`;
        img.alt = i <= count ? 'Earned Star' : 'Empty Star';
        container.appendChild(img);
      }
    }

    // =========================================================================
    // Inspection & Pause Controls
    // =========================================================================
    openInspectModal(portrait) {
      this.inspectedIndex = this.roundPortraits.findIndex((p) => p.id === portrait.id);
      if (this.state === GAME_STATES.OBSERVATION) {
        portrait.inspectedBefore = true;
        if (portrait.cardEl) portrait.cardEl.classList.add('inspected-observe');
      } else if (this.state === GAME_STATES.REOBSERVATION) {
        portrait.inspectedAfter = true;
      }
      global.PortraitEngine.renderHighResInspection(
        this.el.inspectCanvas,
        portrait,
        this.showingChangedState
      );
      this.el.inspectTitle.textContent = portrait.title;
      this.el.inspectCategory.textContent = portrait.category;
      if (this.el.inspectChangeNote) {
        if (this.state === GAME_STATES.RESULTS) {
          this.el.inspectChangeNote.textContent = portrait.isChanged
            ? `${portrait.changeType}: ${portrait.changeDescription}`
            : 'Unchanged — this portrait remained still in the dark.';
          this.el.inspectChangeNote.classList.toggle('is-changed', Boolean(portrait.isChanged));
          this.el.inspectChangeNote.classList.remove('hidden');
        } else {
          this.el.inspectChangeNote.textContent = '';
          this.el.inspectChangeNote.classList.add('hidden');
          this.el.inspectChangeNote.classList.remove('is-changed');
        }
      }
      this.el.modalInspect.classList.remove('hidden');
      global.SoundEngine.playSelect(true);
    }

    stepInspectModal(step) {
      if (!this.roundPortraits.length) return;
      const len = this.roundPortraits.length;
      const current = this.inspectedIndex >= 0 ? this.inspectedIndex : 0;
      const nextIdx = (current + step + len) % len;
      this.openInspectModal(this.roundPortraits[nextIdx]);
    }

    closeInspectModal() {
      this.inspectedIndex = -1;
      this.el.modalInspect.classList.add('hidden');
    }

    pauseGame() {
      if (this.state === GAME_STATES.OBSERVATION ||
        this.state === GAME_STATES.LOOK_AWAY ||
        this.state === GAME_STATES.REOBSERVATION ||
        this.state === GAME_STATES.RESULTS) {
        this.closeInspectModal();
        this.pausedFromState = this.state;
        this.state = GAME_STATES.PAUSED;
        this.el.modalPause.classList.remove('hidden');
        global.SoundEngine.setDucking(true);
      }
    }

    resumeGame() {
      if (this.state === GAME_STATES.PAUSED && this.pausedFromState) {
        this.state = this.pausedFromState;
        this.pausedFromState = null;
        this.lastFrameTime = performance.now();
        this.el.modalPause.classList.add('hidden');
        global.SoundEngine.setDucking(false);
      }
    }

    triggerScreenShake() {
      this.el.root.classList.remove('is-shaking');
      void this.el.root.offsetWidth;
      this.el.root.classList.add('is-shaking');
    }

    updateTimerHUD() {
      const secs = Math.max(0, Math.ceil(this.phaseTimer));
      const safeTotal = Math.max(0.001, this.phaseTotalDuration);
      const pct = clamp((this.phaseTimer / safeTotal) * 100, 0, 100);
      this.el.hudTimerBar.style.width = `${pct.toFixed(2)}%`;

      if (secs !== this.lastDisplayedTimerSec) {
        this.lastDisplayedTimerSec = secs;
        this.el.hudTimerText.textContent = `${secs}s`;
        const urgent = secs <= 5 && (this.state === GAME_STATES.OBSERVATION || this.state === GAME_STATES.REOBSERVATION);
        this.el.hudTimerText.classList.toggle('urgent', urgent);
        this.el.hudTimerBar.classList.toggle('urgent', urgent);
      }
    }

    updatePhaseTimer(dt) {
      if (this.state === GAME_STATES.OBSERVATION) {
        this.phaseTimer = Math.max(0, this.phaseTimer - dt);
        this.updateTimerHUD();
        const sec = Math.ceil(this.phaseTimer);
        if (sec <= 5 && sec > 0 && sec !== this.lastWarningSecond) {
          this.lastWarningSecond = sec;
          global.SoundEngine.playTimerWarning();
        }
        if (this.phaseTimer <= 0) {
          this.beginLookAwayPhase();
        }
      } else if (this.state === GAME_STATES.LOOK_AWAY) {
        this.phaseTimer = Math.max(0, this.phaseTimer - dt);
        const sec = Math.max(1, Math.ceil(this.phaseTimer));
        if (sec !== this.lastDisplayedLookAwaySec) {
          this.lastDisplayedLookAwaySec = sec;
          this.el.lookAwayTimer.textContent = String(sec);
        }
        if (this.phaseTimer <= 0) {
          this.beginReobservationPhase();
        }
      } else if (this.state === GAME_STATES.REOBSERVATION) {
        this.phaseTimer = Math.max(0, this.phaseTimer - dt);
        this.updateTimerHUD();
        const sec = Math.ceil(this.phaseTimer);
        if (sec <= 5 && sec > 0 && sec !== this.lastWarningSecond) {
          this.lastWarningSecond = sec;
          global.SoundEngine.playTimerWarning();
        }
        if (this.phaseTimer <= 0) {
          this.submitSelections();
        }
      }
    }

    updateMovement(dt) {
      const ease = 1 - Math.exp(-8.5 * dt);
      const prevX = this.gazeNormX;
      const prevY = this.gazeNormY;
      this.gazeNormX += (this.targetGazeX - this.gazeNormX) * ease;
      this.gazeNormY += (this.targetGazeY - this.gazeNormY) * ease;

      if (this.el.root) {
        this.el.root.style.setProperty('--parallax-x', `${(this.gazeNormX * 6).toFixed(2)}px`);
        this.el.root.style.setProperty('--parallax-y', `${(this.gazeNormY * 4).toFixed(2)}px`);
      }

      const moved = Math.abs(this.gazeNormX - prevX) > 0.001 || Math.abs(this.gazeNormY - prevY) > 0.001;
      let blinkChanged = false;
      if (this.state === GAME_STATES.MENU) {
        if (this.menuBlinkPhase >= 0) {
          this.menuBlinkPhase += dt / 0.22;
          if (this.menuBlinkPhase >= 1) {
            this.menuBlinkPhase = -1;
            this.menuBlinkAmount = 0;
            this.menuBlinkCooldown = 3.8 + Math.random() * 3.6;
          } else {
            this.menuBlinkAmount = Math.sin(this.menuBlinkPhase * Math.PI);
          }
          blinkChanged = true;
        } else {
          this.menuBlinkCooldown -= dt;
          if (this.menuBlinkCooldown <= 0) {
            this.menuBlinkPhase = 0;
          }
        }
      } else if (this.menuBlinkAmount !== 0) {
        this.menuBlinkAmount = 0;
        this.menuBlinkPhase = -1;
      }

      if (this.state === GAME_STATES.MENU && (moved || blinkChanged)) {
        this.renderCentralMenuPortrait();
      } else if (this.state === GAME_STATES.CINEMATIC && moved && this.el.cinematicCanvas) {
        global.PortraitEngine.renderCentralMenuPortrait(
          this.el.cinematicCanvas,
          this.gazeNormX * 0.65,
          this.gazeNormY * 0.65,
          true
        );
      }
    }

    runSelfCheck() {
      const catalogReport = global.PortraitEngine.validateCatalog();
      const levelErrors = [];
      for (const cfg of LEVEL_CONFIGS) {
        if (cfg.portraitCount > global.PortraitEngine.catalog.length) {
          levelErrors.push(`Level ${cfg.level} portraitCount exceeds catalog`);
        }
        if (cfg.changeCount > cfg.portraitCount || cfg.minHitsToPass > cfg.changeCount) {
          levelErrors.push(`Level ${cfg.level} threshold mismatch`);
        }
      }
      return {
        initialized: this.initialized,
        levels: LEVEL_CONFIGS.length,
        catalog: catalogReport,
        levelErrors,
        ok: this.initialized && catalogReport.ok && levelErrors.length === 0
      };
    }

    // =========================================================================
    // Main requestAnimationFrame Loop
    // =========================================================================
    loop(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.timeElapsed += dt;

      this.updateMovement(dt);

      const envIdx = this.isGameplayActiveState(this.state) || this.state === GAME_STATES.PAUSED
        ? (this.currentLevelIndex + 1)
        : (this.state === GAME_STATES.CINEMATIC || this.state === GAME_STATES.FINAL_VICTORY ? 3 : 1);

      const urgentTimer = (this.state === GAME_STATES.OBSERVATION || this.state === GAME_STATES.REOBSERVATION) && this.phaseTimer <= 5
        ? Math.max(0, Math.min(1, (5 - this.phaseTimer) / 5))
        : 0;
      const lighting = {
        pointerX: this.pointerNormX,
        pointerY: this.pointerNormY,
        tension: this.state === GAME_STATES.REOBSERVATION ? Math.max(0.25, urgentTimer) : urgentTimer
      };

      if (this.el.root) {
        this.el.root.classList.toggle('high-tension', urgentTimer > 0.1);
      }

      if (!document.hidden && this.state !== GAME_STATES.PAUSED) {
        this.envRenderer.update(dt, envIdx, this.timeElapsed);
        this.envRenderer.render(envIdx, this.timeElapsed, lighting);
        this.fxRenderer.updateAndRender(dt, this.pointerNormX, this.pointerNormY);
      }

      // Update active phase timers ONLY when not paused
      this.updatePhaseTimer(dt);

      requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  // Initialize game on DOMContentLoaded
  window.addEventListener('DOMContentLoaded', () => {
    if (global.PortraitEyesApp) return;
    const app = new PortraitEyesGame();
    global.PortraitEyesApp = app;
    app.init();
  });
})(window);
