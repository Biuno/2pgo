TP.register({
  id: 'ttt', name: 'Tic Tac Toe', color: '#ffd23f', target: 3, realtime: false, pointDelay: 1.2,
  how: 'Get three in a row. First to 3 wins.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.24, x0 = w / 2 - s * 1.5, y0 = h / 2 - s * 1.5;
    U.box(c, x0 - 12, y0 - 12, s * 3 + 24, s * 3 + 24, 26, '#fff');
    for (let i = 1; i < 3; i++) { U.line(c, x0 + i * s, y0 + 6, x0 + i * s, y0 + 3 * s - 6, 6, '#e9e3d0'); U.line(c, x0 + 6, y0 + i * s, x0 + 3 * s - 6, y0 + i * s, 6, '#e9e3d0'); }
    const X = (cx, cy) => { const k = s * 0.26; for (const [lw, col] of [[k * 0.5 + 10, TP.INK], [k * 0.5, TP.P1]]) { c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - k, cy - k); c.lineTo(cx + k, cy + k); c.moveTo(cx + k, cy - k); c.lineTo(cx - k, cy + k); c.stroke(); } };
    const O = (cx, cy) => { const k = s * 0.26; for (const [lw, col] of [[k * 0.5 + 10, TP.INK], [k * 0.5, TP.P2]]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.arc(cx, cy, k, 0, 7); c.stroke(); } };
    X(x0 + s * 0.5, y0 + s * 0.5); O(x0 + s * 1.5, y0 + s * 1.5); X(x0 + s * 2.5, y0 + s * 0.5); O(x0 + s * 0.5, y0 + s * 2.5); X(x0 + s * 2.5, y0 + s * 2.5);
  },
  create(api) {
    const U = TP.util;
    const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    let b, turn, anim, winLine, endT, botT;

    function winner(bd) {
      for (const l of LINES) if (bd[l[0]] && bd[l[0]] === bd[l[1]] && bd[l[1]] === bd[l[2]]) return { p: bd[l[0]], l };
      return bd.every(v => v) ? { p: 0, l: null } : null;
    }

    function minimax(bd, p) {
      const w = winner(bd);
      if (w) return { s: w.p === 2 ? 10 : w.p === 1 ? -10 : 0 };
      let best = { s: p === 2 ? -Infinity : Infinity, m: -1 };
      for (let i = 0; i < 9; i++) if (!bd[i]) {
        bd[i] = p;
        const r = minimax(bd, p === 1 ? 2 : 1); r.s += r.s > 0 ? -0.01 : r.s < 0 ? 0.01 : 0;
        bd[i] = 0;
        if (p === 2 ? r.s > best.s : r.s < best.s) best = { s: r.s, m: i };
      }
      return best;
    }

    function botMove() {
      const free = b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
      const smart = Math.random() < [0.35, 0.75, 1][api.diff];
      place(smart ? minimax(b.slice(), 2).m : U.pick(free));
    }

    function reset() {
      b = Array(9).fill(0); anim = Array(9).fill(0); winLine = null; endT = 0;
      turn = api.round % 2 === 0 ? 1 : 2;
      botT = 0.6;
      api.setTurn(turn);
    }

    function place(i) {
      if (b[i] || endT) return;
      b[i] = turn; anim[i] = 0.001; api.sfx('place'); api.buzz(8);
      { const g = geo(); api.ripple(g.x0 + (i % 3 + 0.5) * g.c, g.y0 + (Math.floor(i / 3) + 0.5) * g.c, TP.color(turn), g.c * 0.5); }
      const w = winner(b);
      if (w) {
        winLine = w.l; endT = 0.9; api.setTurn(0); this_result = w.p;
        if (w.l) { const g = geo(); for (const j of w.l) api.burst(g.x0 + (j % 3 + 0.5) * g.c, g.y0 + (Math.floor(j / 3) + 0.5) * g.c, TP.color(w.p), 10, 0.9); }
        return;
      }
      turn = turn === 1 ? 2 : 1; botT = U.rand(0.35, 0.7);
      api.setTurn(turn);
    }
    let this_result = 0;

    function update(dt) {
      for (let i = 0; i < 9; i++) if (anim[i] && anim[i] < 1) anim[i] = Math.min(1, anim[i] + dt * 5);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(this_result); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) botMove(); }
    }

    const geo = () => { const W = api.W, H = api.H, s = Math.min(W * 0.8, H * 0.6, 520); return { s, x0: (W - s) / 2, y0: (H - s) / 2, c: s / 3 }; };

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      const g = geo();
      const cx = Math.floor((p.x - g.x0) / g.c), cy = Math.floor((p.y - g.y0) / g.c);
      if (cx < 0 || cy < 0 || cx > 2 || cy > 2) return;
      place(cy * 3 + cx);
    }

    function mark(c, p, cx, cy, k, e, lw) {
      c.lineCap = 'round';
      const strokes = (w, col) => {
        c.lineWidth = w; c.strokeStyle = col; c.beginPath();
        if (p === 1) {
          const a = Math.min(1, e * 2), b = U.clamp((e - 0.5) * 2, 0, 1);
          c.moveTo(cx - k, cy - k); c.lineTo(cx - k + 2 * k * a, cy - k + 2 * k * a);
          if (b > 0) { c.moveTo(cx + k, cy - k); c.lineTo(cx + k - 2 * k * b, cy - k + 2 * k * b); }
        } else c.arc(cx, cy, k, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e);
        c.stroke();
      };
      strokes(k * 0.5 + lw * 2, TP.INK); strokes(k * 0.5, TP.color(p));
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      // classroom wall + chalkboard
      c.fillStyle = '#ffd23f'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.07);
      const pad = g.c * 0.3, fx = g.x0 - pad, fy = g.y0 - pad, fw = g.s + pad * 2;
      U.box(c, fx - 10, fy - 10 + lw * 2, fw + 20, fw + 20, 14, 'rgba(0,0,0,.25)', 0);
      U.box(c, fx - 10, fy - 10, fw + 20, fw + 20, 14, '#b07a45', lw);
      const sl = c.createRadialGradient(W / 2, H / 2, g.c * 0.3, W / 2, H / 2, g.s);
      sl.addColorStop(0, '#2f5a48'); sl.addColorStop(1, '#22443a');
      U.box(c, fx, fy, fw, fw, 6, sl, lw * 0.8);
      if (!smudge) { smudge = []; for (let i = 0; i < 14; i++) smudge.push([Math.random(), Math.random(), 0.1 + Math.random() * 0.25, Math.random() * 3]); }
      c.save(); c.beginPath(); c.rect(fx, fy, fw, fw); c.clip();
      for (const [x, y, r, a] of smudge) { c.save(); c.translate(fx + x * fw, fy + y * fw); c.rotate(a); c.beginPath(); c.ellipse(0, 0, r * fw * 0.5, r * fw * 0.12, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.035)'; c.fill(); c.restore(); }
      c.restore();
      U.box(c, fx + fw * 0.6, fy + fw + 2, fw * 0.22, 9, 3, '#f4f1e6', lw * 0.5);
      const chalk = (x1, y1, x2, y2) => {
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x1 + (k - 1) * 1.2, y1 + (k - 1) * 0.8); c.quadraticCurveTo((x1 + x2) / 2 + (k - 1) * 2.5, (y1 + y2) / 2 - (k - 1) * 2, x2 - (k - 1), y2 + (k - 1)); c.lineWidth = lw * (k === 1 ? 1.1 : 0.6); c.strokeStyle = `rgba(240,240,230,${k === 1 ? 0.85 : 0.35})`; c.lineCap = 'round'; c.stroke(); }
      };
      for (let i = 1; i < 3; i++) {
        chalk(g.x0 + i * g.c, g.y0 + g.c * 0.1, g.x0 + i * g.c, g.y0 + g.s - g.c * 0.1);
        chalk(g.x0 + g.c * 0.1, g.y0 + i * g.c, g.x0 + g.s - g.c * 0.1, g.y0 + i * g.c);
      }
      if (!b) return;
      for (let i = 0; i < 9; i++) {
        if (!b[i]) continue;
        const cx = g.x0 + (i % 3 + 0.5) * g.c, cy = g.y0 + (Math.floor(i / 3) + 0.5) * g.c;
        mark(c, b[i], cx, cy, g.c * 0.26, U.ease(anim[i]), lw);
      }
      if (winLine) {
        const pt = i => [g.x0 + (i % 3 + 0.5) * g.c, g.y0 + (Math.floor(i / 3) + 0.5) * g.c];
        const [a, z] = [pt(winLine[0]), pt(winLine[2])];
        const t = U.ease((0.9 - endT) * 3);
        const ex = a[0] + (z[0] - a[0]) * t, ey = a[1] + (z[1] - a[1]) * t;
        U.line(c, a[0], a[1], ex, ey, g.c * 0.12 + lw * 2, TP.INK);
        U.line(c, a[0], a[1], ex, ey, g.c * 0.12, '#fff');
      }
    }

    let smudge = null;
    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? this_result : null, geo().s / 2 + 34); }, onDown };
  },
});
