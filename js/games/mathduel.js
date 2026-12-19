TP.register({
  id: 'mathduel', name: 'Math Duel', color: '#7c5cff', target: 7, realtime: true, pointDelay: 1.1,
  how: 'Tap the right answer first. A wrong tap locks you out.',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.14, h * 0.14, w * 0.72, h * 0.3, 18, '#fff');
    U.text(c, '7×8', w / 2, h * 0.29, h * 0.17, TP.INK);
    const opts = [['54', '#fff'], ['56', '#34d17a'], ['48', '#fff'], ['63', '#fff']];
    opts.forEach(([t, col], i) => {
      const x = w * (0.14 + (i % 2) * 0.38), y = h * (0.52 + Math.floor(i / 2) * 0.2);
      U.box(c, x, y, w * 0.34, h * 0.16, 12, col);
      U.text(c, t, x + w * 0.17, y + h * 0.08, h * 0.1, TP.INK);
    });
  },
  create(api) {
    const U = TP.util;
    let q, locked, picked, botT, t, answered;

    function makeQ() {
      const lvl = Math.min(3, Math.floor(api.round / 3));
      const kind = U.pick(lvl === 0 ? ['+', '-'] : lvl === 1 ? ['+', '-', '×'] : ['+', '-', '×', '×', '÷']);
      let a, b, ans;
      const big = [10, 20, 40, 60][lvl];
      if (kind === '+') { a = U.randi(2, big); b = U.randi(2, big); ans = a + b; }
      else if (kind === '-') { a = U.randi(5, big + 10); b = U.randi(1, a - 1); ans = a - b; }
      else if (kind === '×') { a = U.randi(2, lvl > 1 ? 12 : 9); b = U.randi(2, 9); ans = a * b; }
      else { b = U.randi(2, 9); ans = U.randi(2, 10); a = b * ans; }
      const set = new Set([ans]);
      const near = kind === '×' || kind === '÷' ? [b, -b, 1, -1, 10, -10, a, -a] : [1, -1, 2, -2, 10, -10, 3, -3];
      while (set.size < 4) { const v = ans + U.pick(near) * (Math.random() < 0.25 ? 2 : 1); if (v >= 0) set.add(v); }
      const opts = U.shuffle([...set]);
      return { text: `${a} ${kind} ${b}`, ans, opts, kind };
    }

    function reset() {
      q = makeQ(); locked = { 1: false, 2: false }; picked = { 1: -1, 2: -1 }; t = 0; answered = 0;
      // bot: reaction time by level and problem size, sometimes wrong
      const base = [3.4, 2.4, 1.6][api.diff] + (q.kind === '×' || q.kind === '÷' ? 0.6 : 0) + (q.ans > 40 ? 0.5 : 0);
      botT = base * U.rand(0.75, 1.35);
    }

    // layout for the bottom half; player 2 uses the same layout rotated 180°
    function layout() {
      const W = api.W, H = api.H, half = H / 2;
      const bw = Math.min(W * 0.4, 190), bh = Math.min(half * 0.2, 86), gap = Math.min(W * 0.04, 16);
      const top = half + half * 0.42;
      const btns = [0, 1, 2, 3].map(i => ({ i, x: W / 2 + (i % 2 ? gap / 2 : -gap / 2 - bw), y: top + Math.floor(i / 2) * (bh + gap), w: bw, h: bh }));
      return { qy: half + half * 0.2, btns, bw, bh };
    }

    function answer(p, i) {
      if (locked[p] || answered) return;
      picked[p] = i;
      const L = layout(), b = L.btns[i];
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const sx = p === 1 ? cx : api.W - cx, sy = p === 1 ? cy : api.H - cy;
      if (q.opts[i] === q.ans) {
        answered = p;
        api.burst(sx, sy, '#34d17a', 16, 1); api.ripple(sx, sy, '#fff', b.w * 0.6);
        api.point(p, `${q.text} = ${q.ans}`);
      } else {
        locked[p] = true; api.sfx('bad'); api.buzz(40); api.shake(4);
        if (locked[1] && locked[2]) { answered = -1; api.point(0, `${q.text} = ${q.ans}`); }
      }
    }

    function update(dt) {
      t += dt;
      if (api.bot && !locked[2] && !answered) {
        botT -= dt;
        if (botT <= 0) {
          const right = Math.random() < [0.72, 0.85, 0.95][api.diff];
          const idx = right ? q.opts.indexOf(q.ans) : U.pick([0, 1, 2, 3].filter(i => q.opts[i] !== q.ans));
          answer(2, idx);
          botT = 99;
        }
      }
      if (t > 12 && !answered) { answered = -1; api.point(0, `${q.text} = ${q.ans}`); }
    }

    function onDown(p) {
      const side = p.side, L = layout();
      const x = side === 1 ? p.x : api.W - p.x, y = side === 1 ? p.y : api.H - p.y;
      for (const b of L.btns) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) { api.sfx('tap'); answer(side, b.i); }
    }
    function onKey(k) {
      const m1 = { '1': 0, '2': 1, '3': 2, '4': 3 }, m2 = { q: 0, w: 1, a: 2, s: 3 };
      if (k in m1) answer(1, m1[k]);
      if (k in m2 && api.pvp) answer(2, m2[k]);
    }

    function drawHalf(c, p) {
      const L = layout(), W = api.W, H = api.H, lw = TP.lw, isBot = p === 2 && api.bot;
      const qs = Math.min(W * 0.14, H * 0.07);
      // question card
      const cw = Math.min(W * 0.84, 400), chh = qs * 1.9;
      U.box(c, W / 2 - cw / 2, L.qy - chh / 2 + lw * 1.5, cw, chh, chh * 0.3, 'rgba(0,0,0,.25)', 0);
      U.box(c, W / 2 - cw / 2, L.qy - chh / 2, cw, chh, chh * 0.3, '#fff');
      U.text(c, q.text + ' = ?', W / 2, L.qy, qs, TP.INK);
      const bar = U.clamp(1 - t / 12, 0, 1);
      U.box(c, W / 2 - cw / 2 + chh * 0.3, L.qy + chh / 2 - 7, (cw - chh * 0.6) * bar, 5, 3, TP.color(p), 0);
      if (isBot) {
        U.pill(c, locked[2] ? 'BOT GOT IT WRONG' : 'BOT IS CALCULATING' + '.'.repeat(1 + Math.floor(t * 3) % 3), W / 2, L.btns[0].y + L.bh, U.clamp(W * 0.04, 12, 16), TP.INK);
        return;
      }
      for (const b of L.btns) {
        const v = q.opts[b.i];
        let fill = '#fff';
        if (answered && v === q.ans) fill = '#34d17a';
        else if (picked[p] === b.i && v !== q.ans) fill = '#ff9aa8';
        const dim = locked[p] && !(answered && v === q.ans);
        c.save(); if (dim) c.globalAlpha = 0.45;
        U.box(c, b.x, b.y + lw * 1.6, b.w, b.h, b.h * 0.3, TP.INK, 0);
        U.box(c, b.x, b.y, b.w, b.h, b.h * 0.3, fill);
        U.text(c, String(v), b.x + b.w / 2, b.y + b.h / 2, b.h * 0.46, TP.INK);
        c.restore();
      }
      if (locked[p] && !answered) U.pill(c, 'LOCKED · WAIT FOR NEXT', W / 2, L.qy - qs * 1.6, U.clamp(W * 0.035, 11, 14), TP.INK);
    }

    function draw(c) {
      const W = api.W, H = api.H;
      c.fillStyle = TP.P2; c.fillRect(0, 0, W, H / 2);
      c.fillStyle = TP.P1; c.fillRect(0, H / 2, W, H / 2);
      c.fillStyle = 'rgba(255,255,255,.07)';
      c.font = `900 ${Math.min(W, H) * 0.08}px ${TP.FONT}`;
      c.textAlign = 'center';
      const sym = ['+', '−', '×', '÷'];
      for (let i = 0; i < 18; i++) c.fillText(sym[i % 4], ((i * 97) % 100) / 100 * W, ((i * 53) % 100) / 100 * H);
      TP.util.line(c, 0, H / 2, W, H / 2, TP.lw * 1.2, TP.INK, 'butt');
      if (!q) return;
      drawHalf(c, 1);
      c.save(); if (api.bot) c.translate(0, -H / 2); else { c.translate(W, H); c.rotate(Math.PI); } drawHalf(c, 2); c.restore();
    }

    return { reset, update, draw, onDown, onKey };
  },
});
