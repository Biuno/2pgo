/* 2pGO – framework: home, match flow, input, HUD, drawing kit, sound, PWA. */
(() => {
  'use strict';

  const P1 = '#3f8efc', P2 = '#ff5d73', INK = '#1b1f2e';
  const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const DIFF = ['Easy', 'Normal', 'Hard'];

  const TP = window.TP = {
    games: [], P1, P2, INK, FONT, lw: 3,
    register(g) { this.games.push(g); },
    color: p => (p === 1 ? P1 : P2),
    // lighter / darker shades for each player
    light: p => (p === 1 ? '#a9cbff' : '#ffb3be'),
    dark: p => (p === 1 ? '#2a6bd1' : '#d93a52'),
  };

  /* ================= drawing kit ================= */
  const U = TP.util = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: a => a[Math.floor(Math.random() * a.length)],
    dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
    ease: t => 1 - Math.pow(1 - U.clamp(t, 0, 1), 3),
    back: t => { t = U.clamp(t, 0, 1); const s = 1.70158; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); },
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    rr(c, x, y, w, h, r) {
      r = Math.max(0, Math.min(r, w / 2, h / 2));
      c.beginPath();
      c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    },
    /** filled shape with ink outline */
    ink(c, fill, lw = TP.lw) {
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
    },
    disc(c, x, y, r, fill, lw = TP.lw) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); U.ink(c, fill, lw); },
    box(c, x, y, w, h, r, fill, lw = TP.lw) { U.rr(c, x, y, w, h, r); U.ink(c, fill, lw); },
    circle(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); c.fillStyle = fill; c.fill(); },
    ring(c, x, y, r, w, stroke) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); c.lineWidth = w; c.strokeStyle = stroke; c.stroke(); },
    line(c, x1, y1, x2, y2, w, col, cap = 'round') { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap; c.stroke(); },
    /** drop shadow under a shape: call before drawing the shape */
    shadow(c, fn, dy = TP.lw * 1.4) { c.save(); c.translate(0, dy); fn(); c.restore(); },
    text(c, str, x, y, size, color, flip = false, weight = 900) {
      c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI);
      c.font = `${weight} ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = color; c.fillText(str, 0, size * 0.04); c.restore();
    },
    /** outlined "sticker" text */
    otext(c, str, x, y, size, color, flip = false, stroke = INK) {
      c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI);
      c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = Math.max(3, size * 0.16); c.strokeStyle = stroke;
      c.strokeText(str, 0, size * 0.04 + size * 0.06);
      c.strokeText(str, 0, size * 0.04); c.fillStyle = color; c.fillText(str, 0, size * 0.04); c.restore();
    },
    /** rounded pill label */
    pill(c, str, x, y, size, bg, fg = '#fff', flip = false, maxW = 0) {
      c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI);
      c.font = `900 ${size}px ${FONT}`;
      if (maxW) { const w0 = c.measureText(str).width + size * 1.6; if (w0 > maxW) { size *= maxW / w0; c.font = `900 ${size}px ${FONT}`; } }
      const w = c.measureText(str).width + size * 1.6, h = size * 2;
      U.box(c, -w / 2, -h / 2, w, h, h / 2, bg, Math.max(2, TP.lw * 0.8));
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg; c.fillText(str, 0, size * 0.05);
      c.restore();
    },
    /** big faint score numbers drawn inside each half of a playing field */
    fieldScore(c, api, x, yTop, yBot, size, col = 'rgba(27,31,46,.1)') {
      U.text(c, String(api.score[1]), x, yBot, size, col);
      U.text(c, String(api.score[2]), x, yTop, size, col, api.pvp);
    },
    /** player-coloured half backgrounds */
    halves(c, W, H, a = 0.1) {
      c.fillStyle = `rgba(255,93,115,${a})`; c.fillRect(0, 0, W, H / 2);
      c.fillStyle = `rgba(63,142,252,${a})`; c.fillRect(0, H / 2, W, H / 2);
    },
  };

  /* ================= motion trails ================= */
  const hexRgb = h => { if (h.startsWith('rgb')) return h.match(/[\d.]+/g).slice(0, 3).join(','); h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); const n = parseInt(h.slice(0, 6), 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; };
  /** a tapered, fading "swoosh" behind anything that moves. Time based, so it looks the same at any frame rate. */
  class Trail {
    constructor(life = 0.13) { this.life = life; this.p = []; }
    reset() { this.p = []; }
    /** record the current position and draw the swoosh. r = radius of the object, col = colour */
    draw(c, x, y, r, col = '#fff', alpha = 0.55) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r)) return;
      const now = performance.now() / 1000, last = this.p[this.p.length - 1];
      if (last && Math.hypot(x - last.x, y - last.y) > r * 14) this.p = []; // teleported (reset/serve): start over
      if (!last || Math.hypot(x - last.x, y - last.y) > 0.6) this.p.push({ x, y, t: now });
      this.p = this.p.filter(q => now - q.t < this.life);
      const pts = this.p.slice(); const tail = pts[pts.length - 1];
      if (!tail || tail.x !== x || tail.y !== y) pts.push({ x, y, t: now });
      if (pts.length < 2) return;
      let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (len < r * 0.9) return;
      const n = pts.length, L = [], R = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let tx = b.x - a.x, ty = b.y - a.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const age = (now - pts[i].t) / this.life, w = r * Math.pow(U.clamp(1 - age, 0, 1), 0.8) * (i === n - 1 ? 1 : 0.95);
        L.push([pts[i].x - ty * w, pts[i].y + tx * w]); R.push([pts[i].x + ty * w, pts[i].y - tx * w]);
      }
      const rgb = hexRgb(col), h = pts[n - 1], t0 = pts[0];
      const g = c.createLinearGradient(t0.x, t0.y, h.x, h.y);
      g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},${alpha})`);
      c.save();
      c.beginPath(); c.moveTo(L[0][0], L[0][1]);
      for (let i = 1; i < n; i++) c.lineTo(L[i][0], L[i][1]);
      c.arc(h.x, h.y, r, Math.atan2(L[n - 1][1] - h.y, L[n - 1][0] - h.x), Math.atan2(R[n - 1][1] - h.y, R[n - 1][0] - h.x), false);
      for (let i = n - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
      c.closePath(); c.fillStyle = g; c.fill();
      // bright thin core
      const g2 = c.createLinearGradient(t0.x, t0.y, h.x, h.y);
      g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, `rgba(255,255,255,${alpha * 0.6})`);
      c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < n; i++) c.lineTo(pts[i].x, pts[i].y);
      c.lineWidth = r * 0.45; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = g2; c.stroke();
      c.restore();
    }
  }
  TP.Trail = Trail;
  const trails = new WeakMap();
  /** trail attached to any object (handy for lists of balls/bullets) */
  TP.trailOf = (o, life) => { let t = trails.get(o); if (!t) { t = new Trail(life); trails.set(o, t); } return t; };

  /* ================= storage ================= */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('duo.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('duo.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const prefs = {
    diff: store.get('diff', 1), sound: store.get('sound', true), fs: store.get('fs', true), mode: store.get('mode', 'pvp'),
  };

  /* ================= sound ================= */
  let actx = null, master = null, noiseBuf = null; const lastSfx = {};
  // soft, short sounds: sine/triangle tones with a gentle attack, a filtered-noise whoosh, small chimes
  function audio() {
    if (!actx) {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
      master = actx.createGain(); master.gain.value = 0.55;
      master.connect(lp).connect(actx.destination);
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.4, actx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(f0, f1, dur, vol, type, delay) {
    const t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.03);
  }
  function whoosh(dur, vol, f0, f1) {
    const t = actx.currentTime, src = actx.createBufferSource(), bp = actx.createBiquadFilter(), g = actx.createGain();
    src.buffer = noiseBuf; bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.02);
  }
  const SFX = {
    tap: () => tone(880, 620, 0.05, 0.05),
    place: () => tone(540, 380, 0.07, 0.06),
    hit: () => { tone(200, 110, 0.1, 0.09); tone(1400, 900, 0.02, 0.015, 'triangle'); },
    wall: () => tone(420, 330, 0.035, 0.035),
    tick: () => tone(1050, 1000, 0.025, 0.03),
    dash: () => whoosh(0.13, 0.05, 700, 1900),
    score: () => { tone(880, 880, 0.12, 0.045); tone(1320, 1320, 0.16, 0.04, 'sine', 0.07); },
    go: () => { tone(660, 660, 0.1, 0.04); tone(990, 990, 0.16, 0.04, 'sine', 0.06); },
    bad: () => tone(330, 210, 0.18, 0.05, 'triangle'),
    win: () => { tone(523, 523, 0.14, 0.05); tone(659, 659, 0.14, 0.05, 'sine', 0.1); tone(784, 784, 0.26, 0.05, 'sine', 0.2); },
  };
  TP.sfx = function (type) {
    if (!prefs.sound) return;
    const now = performance.now();
    if (lastSfx[type] && now - lastSfx[type] < 60) return;
    lastSfx[type] = now;
    try { audio(); (SFX[type] || SFX.tap)(); } catch (e) { /* no audio */ }
  };
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* */ } };

  /* ================= DOM ================= */
  const $ = s => document.querySelector(s);
  const canvas = $('#stage'), ctx = canvas.getContext('2d');
  let cw = 0, ch = 0, dpr = 1;
  const inset = { t: 0, b: 0 };

  /* ================= session ================= */
  const S = {
    parts: [], shake: 0,
    game: null, inst: null, api: null, mode: 'pvp', score: { 1: 0, 2: 0 }, info: { 1: null, 2: null },
    bump: { 1: 9, 2: 9 }, state: 'idle', timer: 0, round: 0, flash: null, last: 0, first: true, prev: null, turn: 0, turnT: 0, confetti: [], overT: 0,
  };
  const pointers = new Map(), keys = new Set();

  function makeApi() {
    return {
      get W() { return cw; }, get H() { return ch; },
      get pvp() { return S.mode === 'pvp'; }, get bot() { return S.mode === 'bot'; },
      get diff() { return prefs.diff; }, get round() { return S.round; },
      get playing() { return S.state === 'play'; },
      get inset() { return inset; },
      get score() { return S.score; },
      pointers, keys, sfx: TP.sfx, buzz,
      point(w, note) { awardPoint(w, note); },
      setTurn(p) { if (p !== S.turn) { S.turn = p; S.turnT = 0; } },
      setInfo(p, v) { S.info[p] = v; },
      /** particle burst: n bits flying out from x,y */
      burst(x, y, color, n = 12, speed = 1, size = 1) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, v = U.rand(80, 320) * speed;
          S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: U.rand(2.5, 6) * size, c: color, t: 0, life: U.rand(0.4, 0.8), spark: Math.random() < 0.22, spin: U.rand(0, 6) });
        }
      },
      /** expanding ring */
      ripple(x, y, color, r = 40) { S.parts.push({ ring: true, x, y, r0: r * 0.3, r1: r, c: color, t: 0, life: 0.38 }); S.parts.push({ ring: true, x, y, r0: r * 0.2, r1: r * 0.7, c: color, t: -0.08, life: 0.38, thin: true }); },
      shake(amount) { S.shake = Math.max(S.shake, amount); },
    };
  }

  const CATS = {
    board: ['ttt', 'connect4', 'reversi', 'checkers', 'mancala', 'dots', 'memory', 'gomoku', 'ultimate', 'morris', 'hex', 'flood'],
    party: ['fishing', 'lumber', 'pizza', 'drums', 'siege', 'quicktap', 'tug', 'rps', 'mathduel', 'pool', 'minigolf', 'darts', 'colors', 'bowling', 'dice', 'curling', 'wobble', 'slice', 'flick', 'frogs', 'oddshade', 'mixmatch'],
  };
  TP.catOf = g => (CATS.board.includes(g.id) ? 'board' : CATS.party.includes(g.id) ? 'party' : 'action');

  function startMatch(game, mode) {
    const rec = store.get('recent', []).filter(id => id !== game.id); rec.unshift(game.id); store.set('recent', rec.slice(0, 8));
    S.game = game; S.mode = mode; S.score = { 1: 0, 2: 0 }; S.round = 0; S.first = true; S.info = { 1: null, 2: null };
    S.turn = 0; S.confetti = []; S.rain = null; S.parts = []; S.shake = 0;
    show('play');
    goFullscreen();
    resize();
    pointers.clear();
    if (S.inst && S.inst.destroy) S.inst.destroy();
    S.api = makeApi();
    S.inst = game.create(S.api);
    $('#over').classList.add('hidden'); $('#pause').classList.add('hidden');
    $('#pauseTitle').textContent = game.name;
    beginRound();
    S.last = performance.now();
    if (!S.raf) S.raf = requestAnimationFrame(loop);
    showHoldTip();
  }

  function beginRound() {
    S.flash = null;
    S.inst.reset();
    if (S.game.realtime) { S.state = 'countdown'; S.timer = S.first ? 2.4 : 0.9; }
    else { S.state = 'play'; S.first = false; }
  }

  function awardPoint(w, note) {
    if (S.state !== 'play') return;
    S.state = 'point';
    if (w) {
      S.score[w]++; S.bump[w] = 0;
      const y = S.mode === 'pvp' ? (w === 1 ? ch * 0.72 : ch * 0.28) : ch / 2;
      for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, v = U.rand(160, 420); S.parts.push({ x: cw / 2, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: U.rand(3, 6), c: i % 3 ? TP.color(w) : '#ffd23f', t: 0, life: U.rand(0.5, 0.9), spark: i % 2 === 0, spin: U.rand(0, 6) }); }
    }
    S.flash = { w, note, t: 0 };
    S.timer = S.game.pointDelay || 1.3;
    const over = w && S.score[w] >= S.game.target;
    TP.sfx(over ? 'win' : w ? 'score' : 'bad');
    buzz(over ? [30, 60, 30] : 25);
  }

  function endMatch() {
    S.state = 'over'; S.overT = 0; S.turn = 0;
    const w = S.score[1] >= S.game.target ? 1 : 2;
    const cup = store.get('cup', { b: 0, r: 0, w: 0, l: 0 });
    if (S.mode === 'pvp') { if (w === 1) cup.b++; else cup.r++; } else if (w === 1) cup.w++; else cup.l++;
    store.set('cup', cup);

    const o = $('#over'), h1 = o.querySelector('.h1 .res'), h2 = o.querySelector('.h2 .res'), half2 = o.querySelector('.h2');
    const tgt = S.game.target > 1;
    if (S.mode === 'pvp') {
      half2.classList.add('flip');
      h1.className = 'res ' + (w === 1 ? 'win' : 'lose');
      h2.className = 'res ' + (w === 2 ? 'win' : 'lose');
      h1.innerHTML = (w === 1 ? 'YOU<br>WIN!' : 'YOU<br>LOSE') + (tgt ? `<small>${S.score[1]} : ${S.score[2]}</small>` : '');
      h2.innerHTML = (w === 2 ? 'YOU<br>WIN!' : 'YOU<br>LOSE') + (tgt ? `<small>${S.score[2]} : ${S.score[1]}</small>` : '');
      o.style.background = w === 1
        ? `linear-gradient(rgba(14,18,34,.82) 50%, ${P1}f0 50%)`
        : `linear-gradient(${P2}f0 50%, rgba(14,18,34,.82) 50%)`;
    } else {
      half2.classList.remove('flip');
      h2.className = 'res'; h2.innerHTML = '';
      h1.className = 'res ' + (w === 1 ? 'win' : 'lose');
      h1.innerHTML = (w === 1 ? 'YOU<br>WIN!' : 'BOT<br>WINS') + (tgt ? `<small>${S.score[1]} : ${S.score[2]}</small>` : '');
      o.style.background = w === 1 ? `${P1}f0` : 'rgba(14,18,34,.85)';
    }
    const inTour = !!(TP.tour && TP.tour.active());
    $('#rematch').classList.toggle('hidden', inTour); $('#toMenu').classList.toggle('hidden', inTour);
    $('#tNext').classList.toggle('hidden', !inTour);
    if (inTour) TP.tour.matchOver(w);
    o.classList.remove('hidden');
    if (w && (S.mode === 'pvp' || w === 1)) spawnConfetti(w);
  }

  // confetti in the winner's colour: a burst from their side, then a short shower over the screen
  function spawnConfetti(w) {
    const cols = [TP.color(w), TP.color(w), TP.light(w), TP.dark(w), '#fff', '#ffd23f'];
    const y0 = S.mode === 'pvp' ? (w === 1 ? ch * 0.75 : ch * 0.25) : ch * 0.45;
    const piece = (x, y, vx, vy) => ({ x, y, vx, vy, r: U.rand(0, 6), vr: U.rand(-9, 9), s: U.rand(6, 11), c: U.pick(cols), t: 0, ph: U.rand(0, 6), round: Math.random() < 0.2 });
    for (let i = 0; i < 110; i++) { const a = U.rand(0, Math.PI * 2), sp = U.rand(160, 560); S.confetti.push(piece(cw / 2, y0, Math.cos(a) * sp, Math.sin(a) * sp - 260)); }
    S.rain = { w, t: 1.8, piece };
  }

  /* ================= loop ================= */
  function loop(now) {
    S.raf = requestAnimationFrame(loop);
    const dt = Math.min(0.033, (now - S.last) / 1000); S.last = now;
    if (!S.inst || !$('#play').classList.contains('on')) return;
    S.turnT += dt; S.bump[1] += dt; S.bump[2] += dt;

    if (S.state === 'countdown') {
      const before = Math.ceil(S.timer / 0.8);
      S.timer -= dt;
      const after = Math.ceil(S.timer / 0.8);
      if (S.first && after !== before && after > 0) TP.sfx('tick');
      if (S.timer <= 0) { S.state = 'play'; S.first = false; TP.sfx('go'); }
    } else if (S.state === 'play') {
      S.inst.update(dt);
    } else if (S.state === 'point') {
      S.flash.t += dt;
      if (S.inst.updateAfterPoint) S.inst.updateAfterPoint(dt);
      S.timer -= dt;
      if (S.timer <= 0) {
        const w = S.flash.w;
        if (w && S.score[w] >= S.game.target) endMatch();
        else { S.round++; beginRound(); }
      }
    } else if (S.state === 'over') {
      S.overT += dt;
    }
    if (S.rain && S.rain.t > 0) { S.rain.t -= dt; for (let i = 0; i < 3; i++) S.confetti.push(S.rain.piece(U.rand(0, cw), -10, U.rand(-30, 30), U.rand(60, 160))); }
    for (const p of S.confetti) { p.t += dt; p.vy = Math.min(p.vy + 900 * dt, 260); p.vx *= 0.985; p.x += (p.vx + Math.sin(p.t * 4 + p.ph) * 40) * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
    S.confetti = S.confetti.filter(p => p.y < ch + 20);
    if (S.state !== 'paused') {
      for (const p of S.parts) { p.t += dt; if (!p.ring) { const f = Math.exp(-4.2 * dt); p.vx *= f; p.vy *= f; p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.spin += dt * 8; } }
      S.parts = S.parts.filter(p => p.t < p.life);
      S.shake = Math.max(0, S.shake - dt * 40);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    if (S.shake > 0.3) { const st = performance.now() / 1000; ctx.translate(Math.sin(st * 61) * S.shake * 0.9, Math.cos(st * 47) * S.shake * 0.9); }
    S.inst.draw(ctx);
    for (const p of S.parts) {
      const k = p.t / p.life;
      if (k < 0) continue;
      if (p.ring) { ctx.globalAlpha = 1 - k; U.ring(ctx, p.x, p.y, U.lerp(p.r0, p.r1, U.ease(k)), TP.lw * (p.thin ? 0.7 : 1.5) * (1.2 - k), p.c); continue; }
      ctx.globalAlpha = 1 - k * k;
      const r = p.r * (1 - k * 0.6);
      if (p.spark) {
        // four-point twinkle
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin);
        ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r * 1.6; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath();
        ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
        U.circle(ctx, p.x, p.y, r * 0.45, p.c);
      } else {
        // stretched along its motion, so fast bits read as streaks
        const sp = Math.hypot(p.vx, p.vy), st = 1 + Math.min(sp / 160, 2.2);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.beginPath(); ctx.ellipse(0, 0, r * st, r, 0, 0, Math.PI * 2); ctx.fillStyle = p.c; ctx.fill(); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    drawHud(ctx);
  }

  /* ================= HUD ================= */
  function drawHud(c) {
    const pvp = S.mode === 'pvp';
    const sz = U.clamp(Math.min(cw, ch) * 0.045, 13, 19);

    // red/blue edges: the top belongs to red, the bottom to blue; the side whose turn it is glows
    if (S.state !== 'over') {
      const tt = performance.now() / 1000;
      for (const p of [1, 2]) {
        const on = S.turn === p, k = on ? 0.75 + Math.sin(tt * 4) * 0.2 : 0.4;
        const h = on ? 9 : 5, y0 = p === 1 ? ch : 0, rgb = p === 1 ? '63,142,252' : '255,93,115';
        const g = c.createLinearGradient(0, y0, 0, p === 1 ? ch - h * 3 : h * 3);
        g.addColorStop(0, `rgba(${rgb},${k})`); g.addColorStop(0.35, `rgba(${rgb},${k * 0.45})`); g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g; c.fillRect(0, p === 1 ? ch - h * 3 : 0, cw, h * 3);
      }
    }
    // score badges in each player's bottom-right corner
    if (S.state !== 'over' && S.game.hud !== 'field') {
      for (const p of [1, 2]) {
        const v = S.info[p] != null ? S.info[p] : S.score[p];
        const r = sz * 1.25;
        const flip = p === 2 && pvp;
        let x = cw - r - 12, y = ch - inset.b - r - 12;
        if (p === 2) { if (pvp) { x = r + 12; y = inset.t + r + 12; } else { x = cw - r - 12; y = inset.t + r + 12; } }
        const bt = S.bump[p], pop = bt < 0.5 ? 1 + Math.sin(bt / 0.5 * Math.PI) * 0.45 : 1;
        c.save(); c.globalAlpha = 0.95;
        c.translate(x, y); c.scale(pop, pop); c.translate(-x, -y);
        if (bt < 0.6) U.ring(c, x, y, r * (1 + bt * 2.2), 3 * (1 - bt / 0.6), TP.color(p));
        U.disc(c, x, y + 3, r, INK, 0);
        U.disc(c, x, y, r, TP.color(p), Math.max(2, TP.lw * 0.8));
        U.text(c, String(v), x, y, r * 1.05, '#fff', flip);
        c.restore();
        // pips under score for multi-point matches
        if (S.game.target > 1 && S.info[p] == null) {
          // nothing else; the number is enough
        }
      }
    }

    // turn indicator for turn-based games
    if (S.turn && S.state === 'play' && !S.game.realtime) {
      const p = S.turn, flip = p === 2 && pvp;
      const isBot = p === 2 && !pvp;
      const a = U.clamp(S.turnT * 4, 0, 1);
      const label = isBot ? 'BOT IS THINKING' + '.'.repeat(1 + Math.floor(S.turnT * 3) % 3) : 'YOUR TURN';
      c.save(); c.globalAlpha = a;
      const y = p === 1 ? ch - inset.b - sz * 1.25 - 12 : inset.t + sz * 1.25 + 12;
      const bob = Math.sin(S.turnT * 5) * 2;
      U.pill(c, label, cw / 2, y + (p === 1 ? bob : -bob), sz * 0.72, TP.color(p), '#fff', flip);
      c.restore();
    }

    if (S.state === 'countdown') {
      c.fillStyle = 'rgba(14,18,34,.35)'; c.fillRect(0, 0, cw, ch);
      const n = S.first ? Math.ceil(S.timer / 0.8) : 0;
      const frac = S.first ? 1 - ((S.timer / 0.8) % 1) : 1 - S.timer / 0.9;
      const scale = U.back(frac * 2.2);
      const label = n > 0 ? String(n) : 'GO!';
      const big = Math.min(cw, ch) * (n > 0 ? 0.24 : 0.17) * scale;
      const hint = S.first && S.game.how;
      const ringR = Math.min(cw, ch) * 0.17, prog = S.first ? (S.timer / 0.8) % 1 : S.timer / 0.9;
      const ring = (yy) => {
        c.save(); c.globalAlpha = 0.9;
        U.ring(c, cw / 2, yy, ringR, 6, 'rgba(255,255,255,.15)');
        c.beginPath(); c.arc(cw / 2, yy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#ffd23f'; c.stroke();
        c.restore();
      };
      if (pvp) {
        if (n > 0) { ring(ch * 0.72); ring(ch * 0.28); }
        U.otext(c, label, cw / 2, ch * 0.72, big, '#fff');
        U.otext(c, label, cw / 2, ch * 0.28, big, '#fff', true);
        if (hint) { U.pill(c, S.game.how, cw / 2, ch * 0.72 + Math.min(cw, ch) * 0.24, sz * 0.8, INK, '#fff', false, cw * 0.94); U.pill(c, S.game.how, cw / 2, ch * 0.28 - Math.min(cw, ch) * 0.24, sz * 0.8, INK, '#fff', true, cw * 0.94); }
      } else {
        if (n > 0) ring(ch / 2);
        U.otext(c, label, cw / 2, ch / 2, big, '#fff');
        if (hint) U.pill(c, S.game.how, cw / 2, ch / 2 + Math.min(cw, ch) * 0.24, sz * 0.8, INK, '#fff', false, cw * 0.94);
      }
    }

    if (S.state === 'point' && S.flash && S.flash.w) {
      const { w, t } = S.flash, a = U.clamp(0.32 * (1 - t * 1.6), 0, 1);
      if (a > 0) {
        const y0 = w === 1 ? ch / 2 : 0;
        const g = c.createLinearGradient(0, w === 1 ? ch : 0, 0, ch / 2);
        g.addColorStop(0, `rgba(${w === 1 ? '63,142,252' : '255,93,115'},${a * 1.6})`); g.addColorStop(1, `rgba(${w === 1 ? '63,142,252' : '255,93,115'},0)`);
        c.fillStyle = g; c.fillRect(0, y0, cw, ch / 2);
      }
    }
    if (S.state === 'point' && S.flash) {
      const { w, note, t } = S.flash;
      const s = U.back(t * 3.2), fade = U.clamp((S.timer) * 4, 0, 1);
      const big = Math.min(cw, ch) * 0.15 * s;
      c.save(); c.globalAlpha = fade;
      const show = (txt, col, x, y, flip) => {
        // soft light rays turning behind the label
        const R = Math.min(cw, ch) * 0.42 * U.ease(t * 3), rc = w ? (w === 1 ? '63,142,252' : '255,93,115') : '255,255,255';
        c.save(); c.translate(x, y); c.rotate(t * 0.8);
        const rg = c.createRadialGradient(0, 0, 0, 0, 0, R); rg.addColorStop(0, `rgba(${rc},.55)`); rg.addColorStop(1, `rgba(${rc},0)`);
        c.fillStyle = rg;
        for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(R, -R * 0.13); c.lineTo(R, R * 0.13); c.closePath(); c.fill(); }
        c.restore();
        c.save(); c.translate(x, y); c.rotate((flip ? Math.PI : 0) + Math.sin(t * 14) * 0.08 * Math.max(0, 1 - t * 2.5)); c.translate(-x, -y);
        U.otext(c, txt, x, y, big, col, false);
        c.restore();
        if (note) U.pill(c, note, x, y + (flip ? -1 : 1) * Math.min(cw, ch) * 0.13, sz * 0.8, INK, '#fff', flip, cw * 0.94);
      };
      if (!w) {
        if (pvp) { show('DRAW', '#fff', cw / 2, ch * 0.72, false); show('DRAW', '#fff', cw / 2, ch * 0.28, true); }
        else show('DRAW', '#fff', cw / 2, ch / 2, false);
      } else if (pvp) {
        if (w === 1) show('+1', '#fff', cw / 2, ch * 0.72, false); else show('+1', '#fff', cw / 2, ch * 0.28, true);
        if (note) { const ly = w === 1 ? ch * 0.28 : ch * 0.72; U.pill(c, note, cw / 2, ly, sz * 0.8, INK, '#fff', w === 1); }
      } else show(w === 1 ? '+1' : 'BOT +1', '#fff', cw / 2, ch / 2, false);
      c.restore();
    }

    drawFx();
  }
  const fxc = $('#fx'), fx = fxc.getContext('2d');
  function drawFx() {
    if (fxc.width !== canvas.width || fxc.height !== canvas.height) { fxc.width = canvas.width; fxc.height = canvas.height; }
    fx.setTransform(dpr, 0, 0, dpr, 0, 0); fx.clearRect(0, 0, cw, ch);
    for (const p of S.confetti) {
      fx.save(); fx.translate(p.x, p.y); fx.rotate(p.r); fx.scale(1, Math.cos(p.t * 9 + p.ph)); fx.fillStyle = p.c;
      if (p.round) { fx.beginPath(); fx.arc(0, 0, p.s * 0.35, 0, 7); fx.fill(); } else fx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      fx.restore();
    }
  }

  /* ================= input ================= */
  function ptr(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    const { x, y } = ptr(e);
    const p = { id: e.pointerId, x, y, sx: x, sy: y, side: S.mode === 'bot' ? 1 : (y >= ch / 2 ? 1 : 2) };
    pointers.set(e.pointerId, p);
    if (S.state === 'play' && S.inst && S.inst.onDown) S.inst.onDown(p);
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId); if (!p) return;
    const q = ptr(e); p.x = q.x; p.y = q.y;
    if (S.state === 'play' && S.inst && S.inst.onMove) S.inst.onMove(p);
  });
  const up = e => {
    const p = pointers.get(e.pointerId); if (!p) return;
    pointers.delete(e.pointerId);
    if (S.state === 'play' && S.inst && S.inst.onUp) S.inst.onUp(p);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    if (!$('#play').classList.contains('on')) { if (e.key === 'Escape') closeSettings(); return; }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'Escape' || k === 'p') { togglePause(); return; }
    // on the result screen, Space or Enter plays again (or moves on in a tournament)
    if (S.state === 'over' && (k === ' ' || k === 'Enter')) {
      e.preventDefault();
      if (S.overT < 0.6 || e.repeat) return;
      const b = !$('#tNext').classList.contains('hidden') ? $('#tNext') : $('#rematch');
      if (!b.classList.contains('hidden')) b.click();
      return;
    }
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    if (!keys.has(k) && S.state === 'play' && S.inst && S.inst.onKey) S.inst.onKey(k);
    keys.add(k);
  });
  window.addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  document.addEventListener('visibilitychange', () => { if (document.hidden && (S.state === 'play' || S.state === 'countdown')) togglePause(true); });
  window.addEventListener('blur', () => keys.clear());

  /* hold-to-open-menu button */
  (() => {
    const btn = $('#hold'); let timer = null;
    const cancel = () => { btn.classList.remove('holding'); clearTimeout(timer); timer = null; };
    btn.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      try { btn.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      btn.classList.add('holding');
      timer = setTimeout(() => { cancel(); buzz(20); TP.sfx('tap'); togglePause(true); }, 600);
    });
    btn.addEventListener('pointerup', () => { if (timer) { cancel(); showHoldTip(true); } });
    btn.addEventListener('pointercancel', cancel);
    btn.addEventListener('pointerleave', () => { if (timer) cancel(); });
  })();
  let tipTimer = null;
  function showHoldTip(force) {
    if (!force && store.get('tipSeen', 0) > 2) return;
    if (!force) store.set('tipSeen', store.get('tipSeen', 0) + 1);
    const tip = $('#holdTip'); tip.classList.add('show');
    clearTimeout(tipTimer); tipTimer = setTimeout(() => tip.classList.remove('show'), 1800);
  }

  /* ================= layout ================= */
  function readInsets() {
    const cs = getComputedStyle($('#safeProbe'));
    inset.t = parseFloat(cs.paddingTop) || 0; inset.b = parseFloat(cs.paddingBottom) || 0;
  }
  function resize() {
    readInsets();
    const r = $('#stageWrap').getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cw = Math.max(1, r.width); ch = Math.max(1, r.height);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    TP.lw = U.clamp(Math.min(cw, ch) * 0.009, 2.5, 5);
    if (S.inst && S.inst.resize) S.inst.resize();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }

  function togglePause(force) {
    const p = $('#pause');
    if (S.state === 'over' || S.state === 'idle') return;
    if (S.state === 'paused' && force !== true) { p.classList.add('hidden'); S.state = S.prev; S.last = performance.now(); }
    else if (S.state !== 'paused') { S.prev = S.state; S.state = 'paused'; p.classList.remove('hidden'); pointers.clear(); }
  }

  function quit() {
    if (TP.tour) TP.tour.abandon();
    leaveGame();
    show('home'); renderCup(); renderRecent();
  }
  function renderRecent() {
    const ids = store.get('recent', []), row = $('#recent');
    const list = ids.map(id => TP.games.find(g => g.id === id)).filter(Boolean).slice(0, 6);
    $('#recentWrap').classList.toggle('hidden', !list.length);
    row.innerHTML = '';
    for (const g of list) {
      const b = document.createElement('button'); b.className = 'r-chip';
      const cv = document.createElement('canvas'); cv.width = cv.height = 80; cv.style.background = g.color; drawIcon(g, cv);
      b.append(cv); b.insertAdjacentHTML('beforeend', `<span>${g.name}<small>${prefs.mode === 'pvp' ? '2 players' : 'vs bot'}</small></span>`);
      b.onclick = () => { TP.sfx('tap'); startMatch(g, prefs.mode); };
      row.append(b);
    }
  }
  function leaveGame() {
    S.state = 'idle';
    if (S.inst && S.inst.destroy) S.inst.destroy();
    S.inst = null;
    $('#pause').classList.add('hidden'); $('#over').classList.add('hidden');
  }

  const standalone = () => window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
  function goFullscreen() {
    if (!prefs.fs || standalone()) return;
    const el = document.documentElement;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (!coarse || document.fullscreenElement) return;
    try { (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el, { navigationUI: 'hide' }); } catch (e) { /* */ }
    try { screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait').catch(() => {}); } catch (e) { /* */ }
  }

  /* ================= home ================= */
  function renderCup() {
    const cup = store.get('cup', { b: 0, r: 0, w: 0, l: 0 });
    $('#cupLine').innerHTML = prefs.mode === 'pvp'
      ? `Head to head &nbsp;<b class="b">Blue ${cup.b}</b> : <b class="r">${cup.r} Red</b>`
      : `Against the bot &nbsp;<b>${cup.w}</b> wins · <b>${cup.l}</b> losses · ${DIFF[prefs.diff]}`;
  }

  function setMode(m) {
    prefs.mode = m; store.set('mode', m);
    $('#modeSeg').dataset.mode = m;
    document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    renderCup(); if (TP.games.length && $('#recent')) renderRecent();
  }

  function openSettings() {
    document.querySelectorAll('#diffSeg button').forEach(b => b.classList.toggle('on', +b.dataset.d === prefs.diff));
    $('#soundSw').classList.toggle('on', prefs.sound);
    $('#fsSw').classList.toggle('on', prefs.fs);
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone();
    $('#iosHint').textContent = ios ? 'To install on iPhone: tap Share, then "Add to Home Screen". It then opens full screen like an app.' : '';
    $('#settings').classList.remove('hidden');
  }
  function closeSettings() { $('#settings').classList.add('hidden'); }

  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installRow').classList.remove('hidden'); });

  TP.core = { startMatch, show, store, prefs, leaveGame, renderCup, renderRecent, get mode() { return prefs.mode; }, drawIcon };
  function drawIcon(g, cv) {
    const c = cv.getContext('2d'); const saved = TP.lw; TP.lw = 6; c.save(); c.scale(cv.width / 240, cv.height / 240); g.icon(c, 240, 240); c.restore(); TP.lw = saved;
  }

  // menu order: the strongest games first, mixing kinds so the list stays varied
  const ORDER = ['bombtag', 'firefight', 'balloon', 'siege', 'honey', 'floes', 'sheep', 'pizza', 'diggers', 'sled', 'gravity', 'drums', 'volley', 'snow', 'fishing', 'fencing', 'bumper', 'lumber', 'mixmatch', 'oddshade', 'flood', 'paint', 'trucks', 'hoops', 'frogs', 'thief', 'archery', 'penalty', 'hockey', 'slice', 'pingpong', 'connect4', 'darts', 'flick', 'sky',
    'stack', 'tanks', 'rps', 'minigolf', 'ttt', 'pool', 'sumo', 'wobble', 'race', 'quicktap', 'checkers', 'snakes', 'tug', 'reversi', 'bowling', 'curling',
    'jumprace', 'memory', 'hex', 'bricks', 'pong', 'mathduel', 'dots', 'colors', 'ultimate', 'dice', 'gomoku', 'mancala', 'morris'];
  TP.init = function () {
    const grid = $('#grid');
    const rank = id => { const i = ORDER.indexOf(id); return i < 0 ? 999 : i; };
    TP.games.sort((a, b) => rank(a.id) - rank(b.id));
    for (const g of TP.games) {
      const b = document.createElement('button');
      b.className = 'tile'; b.style.setProperty('--i', TP.games.indexOf(g)); b.dataset.cat = TP.catOf(g);
      if (g.isNew) b.insertAdjacentHTML('beforeend', '<span class="new">NEW</span>');
      const art = document.createElement('div'); art.className = 'art'; art.style.background = g.color;
      const cv = document.createElement('canvas'); cv.width = 240; cv.height = 240;
      art.appendChild(cv); b.appendChild(art);
      b.insertAdjacentHTML('beforeend', `<span class="nm">${g.name}</span>`);
      b.addEventListener('click', () => { TP.sfx('tap'); startMatch(g, prefs.mode); });
      grid.appendChild(b);
      drawIcon(g, cv);
    }
    setMode(prefs.mode);
    renderRecent();
    const cats = document.querySelectorAll('#cats button');
    cats.forEach(cb => {
      const n = cb.dataset.c === 'all' ? TP.games.length : TP.games.filter(g => TP.catOf(g) === cb.dataset.c).length;
      cb.insertAdjacentHTML('beforeend', `<span class="n">${n}</span>`);
      cb.onclick = () => {
        TP.sfx('tap');
        cats.forEach(x => x.classList.toggle('on', x === cb));
        let j = 0;
        grid.querySelectorAll('.tile').forEach(t => {
          const on = cb.dataset.c === 'all' || t.dataset.cat === cb.dataset.c;
          t.classList.toggle('gone', !on);
          t.classList.remove('show'); t.style.animation = 'none';
          if (on) { void t.offsetWidth; t.style.animation = ''; t.style.setProperty('--j', j++); t.classList.add('show'); }
        });
      };
    });
    document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => { TP.sfx('tap'); setMode(b.dataset.mode); });
    $('#settingsBtn').onclick = openSettings;
    $('#randomBtn').onclick = () => { TP.sfx('tap'); startMatch(U.pick(TP.games), prefs.mode); };
    $('#settingsDone').onclick = closeSettings;
    $('#settings').addEventListener('click', e => { if (e.target.id === 'settings') closeSettings(); });
    document.querySelectorAll('#diffSeg button').forEach(b => b.onclick = () => {
      prefs.diff = +b.dataset.d; store.set('diff', prefs.diff);
      document.querySelectorAll('#diffSeg button').forEach(x => x.classList.toggle('on', x === b)); renderCup();
    });
    $('#soundSw').onclick = () => { prefs.sound = !prefs.sound; store.set('sound', prefs.sound); $('#soundSw').classList.toggle('on', prefs.sound); };
    $('#fsSw').onclick = () => { prefs.fs = !prefs.fs; store.set('fs', prefs.fs); $('#fsSw').classList.toggle('on', prefs.fs); };
    $('#resetCup').onclick = () => { store.set('cup', { b: 0, r: 0, w: 0, l: 0 }); renderCup(); };
    $('#installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#installRow').classList.add('hidden'); };

    $('#resume').onclick = () => togglePause();
    $('#restart').onclick = () => startMatch(S.game, S.mode);
    $('#quit').onclick = quit;
    $('#rematch').onclick = () => startMatch(S.game, S.mode);
    $('#toMenu').onclick = quit;
    renderCup();
    if (TP.tour) TP.tour.init();
    // deep link: ?play=<game id> opens that game straight away (for shared links)
    const wanted = new URLSearchParams(location.search).get('play');
    const linked = wanted && TP.games.find(g => g.id === wanted);
    if (linked) startMatch(linked, prefs.mode);

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  };
})();
