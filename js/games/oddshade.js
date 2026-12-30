TP.register({
  isNew: true,
  id: 'oddshade', name: 'Odd Shade', color: '#14b8a6', target: 5, realtime: true, pointDelay: 1.6,
  how: 'One tile has a different shade. Find it first. A wrong tap locks you for a moment.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.24;
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) U.box(c, w * 0.14 + q * s, h * 0.14 + r * s, s * 0.88, s * 0.88, 10, r === 1 && q === 2 ? '#c7b9ff' : '#7c5cff', 5);
  },
  create(api) {
    const U = TP.util;
    let n, odd, base, other, lock, miss, done, botT, age, deal;

    function reset() {
      n = Math.min(6, 3 + Math.floor(api.round / 2));
      odd = U.randi(0, n * n - 1);
      const hue = U.randi(0, 359), diff = Math.max(6, 18 - api.round * 1.6);
      const light = U.rand(46, 60), dir = Math.random() < 0.5 ? -1 : 1;
      base = `hsl(${hue} 68% ${light}%)`; other = `hsl(${hue} 68% ${light + dir * diff}%)`;
      lock = { 1: 0, 2: 0 }; miss = { 1: -1, 2: -1 }; done = false; age = 0;
      deal = 0;
      botT = [4.2, 2.8, 1.7][api.diff] * U.rand(0.7, 1.4) * (0.7 + n * 0.1);
    }

    // one grid per player, the top one turned round when two people play
    function geo(p) {
      const W = api.W, H = api.H, s = Math.min(W * 0.76, H * 0.32, 420);
      return { s, c: s / n, x0: (W - s) / 2, y0: (p === 1 ? H * 0.72 : H * 0.28) - s / 2 };
    }
    const turned = p => p === 2 && api.pvp;

    function pick(p, i) {
      if (done || lock[p] > 0) return;
      const g = geo(p), col = turned(p) ? n - 1 - (i % n) : i % n, row = turned(p) ? n - 1 - Math.floor(i / n) : Math.floor(i / n);
      const x = g.x0 + (col + 0.5) * g.c, y = g.y0 + (row + 0.5) * g.c;
      if (i === odd) {
        done = true;
        api.burst(x, y, TP.color(p), 22, 1.1); api.ripple(x, y, '#fff', g.c);
        api.point(p, `${age.toFixed(1)} s`);
      } else {
        lock[p] = 1.2; miss[p] = i; api.sfx('bad'); api.buzz(40);
      }
    }

    function onDown(p) {
      const s = api.bot ? 1 : p.side, g = geo(s);
      let q = Math.floor((p.x - g.x0) / g.c), r = Math.floor((p.y - g.y0) / g.c);
      if (q < 0 || r < 0 || q >= n || r >= n) return;
      if (turned(s)) { q = n - 1 - q; r = n - 1 - r; }
      pick(s, r * n + q);
    }

    function update(dt) {
      deal += dt;
      if (done) return;
      age += dt;
      for (const p of [1, 2]) { lock[p] = Math.max(0, lock[p] - dt); if (!lock[p]) miss[p] = -1; }
      if (api.bot && age > botT) pick(2, odd);
    }

    // same light on every tile, so only the colour itself differs
    function tile(c, x, y, s, col, lift) {
      const r = s * 0.2, d = s * 0.09;
      U.box(c, x, y + d, s, s, r, col, 0);
      U.box(c, x, y + d, s, s, r, 'rgba(0,0,0,.42)', TP.lw * 0.8);
      U.box(c, x, y - lift, s, s, r, col, TP.lw * 0.8);
      U.box(c, x + s * 0.14, y - lift + s * 0.09, s * 0.72, s * 0.16, s * 0.08, 'rgba(255,255,255,.3)', 0);
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, tt = performance.now() / 1000;
      for (const p of [1, 2]) {
        const y0 = p === 1 ? H / 2 : 0;
        c.fillStyle = TP.color(p); c.fillRect(0, y0, W, H / 2);
        const sh = c.createRadialGradient(W / 2, y0 + H / 4, W * 0.2, W / 2, y0 + H / 4, W);
        sh.addColorStop(0, 'rgba(27,31,46,.15)'); sh.addColorStop(1, 'rgba(27,31,46,.7)');
        c.fillStyle = sh; c.fillRect(0, y0, W, H / 2);
      }
      c.save(); c.translate(W / 2, H / 2); c.rotate(tt * 0.12); c.fillStyle = 'rgba(255,255,255,.05)';
      const L = Math.max(W, H);
      for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(L, -L * 0.09); c.lineTo(L, L * 0.09); c.fill(); }
      c.restore();
      U.line(c, 0, H / 2, W, H / 2, lw * 1.2, TP.INK, 'butt');
      U.pill(c, 'FIND THE ODD ONE', W / 2, H / 2, U.clamp(W * 0.034, 11, 14), TP.INK, '#fff');
      if (!base) return;
      for (const p of [1, 2]) {
        const g = geo(p), pad = g.c * 0.2;
        c.save();
        if (turned(p)) { c.translate(W / 2, g.y0 + g.s / 2); c.rotate(Math.PI); c.translate(-W / 2, -(g.y0 + g.s / 2)); }
        if (lock[p] > 0.9) c.translate(Math.sin(lock[p] * 90) * 6, 0);
        U.box(c, g.x0 - pad, g.y0 - pad + lw * 3, g.s + pad * 2, g.s + pad * 2, pad * 2, 'rgba(0,0,0,.35)', 0);
        U.box(c, g.x0 - pad, g.y0 - pad, g.s + pad * 2, g.s + pad * 2, pad * 2, '#f6f1e7', lw * 1.2);
        for (let i = 0; i < n * n; i++) {
          const k = U.back(U.clamp((deal - (i % n + Math.floor(i / n)) * 0.04) * 5, 0, 1));
          if (k <= 0) continue;
          const s = g.c * 0.84, cx = g.x0 + (i % n + 0.5) * g.c, cy = g.y0 + (Math.floor(i / n) + 0.5) * g.c;
          c.save(); c.translate(cx, cy - g.c * 0.03); c.scale(k, k);
          const win = done && i === odd;
          if (win) { c.save(); c.globalAlpha = 0.6 + Math.sin(tt * 12) * 0.3; U.ring(c, 0, 0, s * 0.82, lw * 2.5, '#ffd23f'); c.restore(); }
          tile(c, -s / 2, -s / 2, s, i === odd ? other : base, win ? s * 0.14 : 0);
          if (i === miss[p]) { U.line(c, -s * 0.2, -s * 0.2, s * 0.2, s * 0.2, lw * 2.4, '#fff'); U.line(c, s * 0.2, -s * 0.2, -s * 0.2, s * 0.2, lw * 2.4, '#fff'); }
          c.restore();
        }
        if (lock[p] > 0) U.pill(c, 'WAIT', W / 2, g.y0 + g.s / 2, 16, TP.INK, '#fff');
        c.restore();
      }
    }

    return { reset, update, draw, onDown, get _s() { return { n, odd }; } };
  },
});
