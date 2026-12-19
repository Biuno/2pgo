TP.register({
  id: 'colors', name: 'Color Clash', color: '#1b1f2e', target: 5, realtime: true, pointDelay: 1.2,
  how: 'Tap only when the word matches its colour. Wrong tap = point for them.',
  icon(c, w, h) {
    const U = TP.util;
    U.otext(c, 'RED', w / 2, h * 0.34, h * 0.2, '#3f8efc');
    U.otext(c, 'BLUE', w / 2, h * 0.66, h * 0.2, '#3f8efc');
    U.disc(c, w * 0.82, h * 0.66, h * 0.06, '#34d17a', 4);
  },
  create(api) {
    const U = TP.util;
    const COLS = [
      { n: 'RED', c: '#ff4d5e' }, { n: 'BLUE', c: '#3f8efc' }, { n: 'GREEN', c: '#2ecc71' },
      { n: 'YELLOW', c: '#ffd23f' }, { n: 'PURPLE', c: '#a66bff' }, { n: 'ORANGE', c: '#ff8a3d' },
    ];
    let word, ink, match, t, hold, shown, botT, lock, history, pulse, wrongP;

    function next() {
      // about 1 in 3 is a match; never the same pair twice in a row
      const m = Math.random() < (shown > 2 ? 0.36 : 0.15);
      let w, k;
      do { w = U.randi(0, COLS.length - 1); k = m ? w : U.randi(0, COLS.length - 1); } while ((!m && k === w) || (history && history[0] === w && history[1] === k));
      history = [w, k]; word = w; ink = k; match = w === k; t = 0;
      hold = Math.max(0.75, 1.35 - api.round * 0.06) * U.rand(0.9, 1.15);
      shown++; pulse = 1;
      botT = null;
    }
    function reset() { shown = 0; lock = false; wrongP = 0; next(); }

    function tap(p) {
      if (lock) return;
      lock = true;
      const [x, y] = [api.W / 2, p === 1 ? api.H * 0.72 : api.H * 0.28];
      if (match) {
        api.burst(x, y, '#34d17a', 20, 1.1); api.ripple(x, y, '#fff', api.W * 0.3);
        api.point(p, `${COLS[word].n} = ${COLS[ink].n}`);
      } else {
        wrongP = p; api.shake(6); api.buzz(60); api.sfx('bad');
        api.point(p === 1 ? 2 : 1, `${COLS[word].n} WAS ${COLS[ink].n}`);
      }
    }

    function update(dt) {
      t += dt; pulse = Math.max(0, pulse - dt * 4);
      if (api.bot) {
        if (botT === null) {
          const react = [0.75, 0.55, 0.4][api.diff] * U.rand(0.85, 1.25);
          if (match) botT = Math.random() < [0.8, 0.9, 0.97][api.diff] ? react : 99;
          else botT = Math.random() < [0.07, 0.03, 0.005][api.diff] ? react * 0.8 : 99;
        }
        if (t > botT) { botT = 99; tap(2); return; }
      }
      if (t > hold) next();
    }

    function onDown(p) { tap(p.side); }
    function onKey(k) { if (k === ' ' || k === 'Enter') tap(1); if (k === 'w' && api.pvp) tap(2); }

    function half(c, p) {
      const W = api.W, H = api.H, y = H * 0.72;
      const s = Math.min(W * 0.2, H * 0.1) * (1 + pulse * 0.12);
      U.otext(c, COLS[word].n, W / 2, y, s * (COLS[word].n.length > 5 ? 0.85 : 1), COLS[ink].c, false, '#fff');
      // timer bar
      const k = U.clamp(1 - t / hold, 0, 1), bw = W * 0.5;
      U.box(c, W / 2 - bw / 2, y + s * 0.95, bw, 6, 3, 'rgba(255,255,255,.14)', 0);
      U.box(c, W / 2 - bw / 2, y + s * 0.95, bw * k, 6, 3, 'rgba(255,255,255,.7)', 0);
      if (!(p === 2 && api.bot) && api.round === 0 && shown < 4) U.pill(c, 'TAP WHEN WORD = COLOUR', W / 2, y - s * 1.2, U.clamp(W * 0.035, 11, 14), TP.color(p));
    }

    function draw(c) {
      const W = api.W, H = api.H;
      c.fillStyle = '#1b1f2e'; c.fillRect(0, 0, W, H);
      // tinted halves with a slow shimmer
      const tt = performance.now() / 1000;
      for (const p of [1, 2]) {
        const g = c.createRadialGradient(W / 2, p === 1 ? H * 0.72 : H * 0.28, 10, W / 2, p === 1 ? H * 0.72 : H * 0.28, H * 0.5);
        g.addColorStop(0, p === 1 ? 'rgba(63,142,252,.35)' : 'rgba(255,93,115,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(0, p === 1 ? H / 2 : 0, W, H / 2);
      }
      for (let i = 0; i < 6; i++) { const a = tt * 0.3 + i; U.circle(c, W / 2 + Math.cos(a) * W * 0.42, H / 2 + Math.sin(a * 1.3) * H * 0.42, 6, COLS[i].c + '55'); }
      U.line(c, 0, H / 2, W, H / 2, TP.lw, 'rgba(255,255,255,.25)', 'butt');
      if (word === undefined) return;
      half(c, 1);
      c.save(); if (api.bot) c.translate(0, -H * 0.44); else { c.translate(W, H); c.rotate(Math.PI); } half(c, 2); c.restore();
    }

    return { reset, update, draw, onDown, onKey };
  },
});
