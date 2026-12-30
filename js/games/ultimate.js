TP.register({
  id: 'ultimate', name: 'Ultimate TTT', color: '#6c63ff', target: 1, realtime: false, pointDelay: 1.4,
  how: 'Your square sends them to that board. Win 3 boards in a row.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.7, x0 = (w - s) / 2, y0 = (h - s) / 2, b = s / 3;
    U.box(c, x0 - 10, y0 - 10, s + 20, s + 20, 22, '#fff', 5);
    for (let i = 0; i < 9; i++) {
      const bx = x0 + (i % 3) * b, by = y0 + Math.floor(i / 3) * b;
      if (i === 4) U.box(c, bx + 4, by + 4, b - 8, b - 8, 8, '#ffd23f', 0);
      if (i === 0 || i === 8) U.box(c, bx + 4, by + 4, b - 8, b - 8, 8, i === 0 ? 'rgba(63,142,252,.35)' : 'rgba(255,93,115,.35)', 0);
      for (let k = 1; k < 3; k++) { U.line(c, bx + k * b / 3, by + 8, bx + k * b / 3, by + b - 8, 2.5, '#d8d2c0'); U.line(c, bx + 8, by + k * b / 3, bx + b - 8, by + k * b / 3, 2.5, '#d8d2c0'); }
    }
    for (let k = 1; k < 3; k++) { U.line(c, x0 + k * b, y0, x0 + k * b, y0 + s, 6, TP.INK); U.line(c, x0, y0 + k * b, x0 + s, y0 + k * b, 6, TP.INK); }
  },
  create(api) {
    const U = TP.util;
    const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    let cells, big, active, turn, anim, last, endT, botT, result, winLine;

    const lineWin = a => { for (const l of L) if (a[l[0]] > 0 && a[l[0]] < 3 && a[l[0]] === a[l[1]] && a[l[1]] === a[l[2]]) return { p: a[l[0]], l }; return null; };
    // big[i]: 0 open, 1/2 won, 3 drawn
    function boardState(cs, b) {
      const sub = cs.slice(b * 9, b * 9 + 9), w = lineWin(sub);
      return w ? w.p : sub.every(v => v) ? 3 : 0;
    }
    function moves(cs, bg, act) {
      const out = [];
      for (let b = 0; b < 9; b++) {
        if (bg[b] || (act >= 0 && act !== b)) continue;
        for (let k = 0; k < 9; k++) if (!cs[b * 9 + k]) out.push(b * 9 + k);
      }
      return out;
    }
    function apply(s, m, p) {
      const cs = s.cs.slice(), bg = s.bg.slice(); cs[m] = p;
      const b = Math.floor(m / 9); bg[b] = boardState(cs, b);
      const nxt = m % 9;
      return { cs, bg, act: bg[nxt] ? -1 : nxt };
    }
    function overall(bg) { const w = lineWin(bg); if (w) return w.p; return bg.every(v => v) ? 3 : 0; }

    // heuristic from player 2's point of view
    function evalSub(a, me, op) {
      let s = 0;
      for (const l of L) {
        let m = 0, o = 0; for (const i of l) { if (a[i] === me) m++; else if (a[i] === op || a[i] === 3) o++; }
        if (!o) s += m === 2 ? 3 : m === 1 ? 0.5 : 0;
        if (!m) s -= o === 2 ? 3 : o === 1 ? 0.5 : 0;
      }
      return s;
    }
    function evaluate(s) {
      const o = overall(s.bg);
      if (o === 2) return 1e4; if (o === 1) return -1e4; if (o === 3) return 0;
      let v = evalSub(s.bg, 2, 1) * 25;
      for (let b = 0; b < 9; b++) {
        if (s.bg[b] === 2) v += b === 4 ? 14 : 10; else if (s.bg[b] === 1) v -= b === 4 ? 14 : 10;
        else if (!s.bg[b]) v += evalSub(s.cs.slice(b * 9, b * 9 + 9), 2, 1) * (b === 4 ? 1.4 : 1);
      }
      if (s.act < 0) v += 0; // free choice is handled by search
      return v;
    }
    function search(s, depth, a, bta, p) {
      const o = overall(s.bg);
      if (o || depth === 0) return { v: o === 2 ? 1e4 + depth : o === 1 ? -1e4 - depth : evaluate(s) };
      const ms = moves(s.cs, s.bg, s.act);
      if (!ms.length) return { v: 0 };
      let best = { v: p === 2 ? -Infinity : Infinity, m: ms[0] };
      for (const m of ms) {
        const r = search(apply(s, m, p), depth - 1, a, bta, p === 1 ? 2 : 1);
        if (p === 2 ? r.v > best.v : r.v < best.v) best = { v: r.v, m };
        if (p === 2) a = Math.max(a, r.v); else bta = Math.min(bta, r.v);
        if (bta <= a) break;
      }
      return best;
    }

    function reset() {
      cells = Array(81).fill(0); big = Array(9).fill(0); anim = Array(81).fill(0); active = -1;
      turn = api.round % 2 === 0 ? 1 : 2; last = -1; endT = 0; result = 0; winLine = null; botT = 0.7;
      api.setTurn(turn);
    }

    function place(m) {
      if (endT || cells[m]) return;
      const b = Math.floor(m / 9);
      if (big[b] || (active >= 0 && active !== b)) return;
      const s = apply({ cs: cells, bg: big, act: active }, m, turn);
      const was = big[b];
      cells = s.cs; big = s.bg; active = s.act; anim[m] = 0.001; last = m;
      const g = geo(), [x, y] = cellXY(g, m);
      api.sfx('place'); api.buzz(8); api.ripple(x, y, TP.color(turn), g.c * 0.8);
      if (!was && big[b] === turn) {
        const [bx, by] = boardXY(g, b); api.burst(bx, by, TP.color(turn), 18, 1); api.sfx('score'); api.shake(3);
      }
      const o = overall(big);
      if (o) {
        result = o === 3 ? 0 : o; endT = 1.2; api.setTurn(0);
        winLine = o !== 3 ? lineWin(big).l : null;
        return;
      }
      turn = turn === 1 ? 2 : 1; botT = U.rand(0.45, 0.8); api.setTurn(turn);
    }

    function botMove() {
      const ms = moves(cells, big, active);
      if (!ms.length) return;
      const depth = [1, 3, 4][api.diff];
      if (api.diff === 0 && Math.random() < 0.35) return place(U.pick(ms));
      // cap work on free-choice turns
      const d = active < 0 && ms.length > 30 ? Math.min(depth, 3) : depth;
      place(search({ cs: cells, bg: big, act: active }, d, -Infinity, Infinity, 2).m);
    }

    function update(dt) {
      for (let i = 0; i < 81; i++) if (anim[i] && anim[i] < 1) anim[i] = Math.min(1, anim[i] + dt * 5);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; botMove(); } }
    }

    const geo = () => { const W = api.W, H = api.H, s = Math.min(W * 0.84, H * 0.62, 600); return { s, x0: (W - s) / 2, y0: (H - s) / 2, b: s / 3, c: s / 9 }; };
    const boardXY = (g, b) => [g.x0 + (b % 3 + 0.5) * g.b, g.y0 + (Math.floor(b / 3) + 0.5) * g.b];
    const cellXY = (g, m) => {
      const b = Math.floor(m / 9), k = m % 9, pad = g.b * 0.06, cc = (g.b - pad * 2) / 3;
      return [g.x0 + (b % 3) * g.b + pad + (k % 3 + 0.5) * cc, g.y0 + Math.floor(b / 3) * g.b + pad + (Math.floor(k / 3) + 0.5) * cc];
    };

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      if (api.pvp && p.side !== turn) return;
      const g = geo();
      const bx = Math.floor((p.x - g.x0) / g.b), by = Math.floor((p.y - g.y0) / g.b);
      if (bx < 0 || by < 0 || bx > 2 || by > 2) return;
      const b = by * 3 + bx, pad = g.b * 0.06, cc = (g.b - pad * 2) / 3;
      const kx = U.clamp(Math.floor((p.x - g.x0 - bx * g.b - pad) / cc), 0, 2), ky = U.clamp(Math.floor((p.y - g.y0 - by * g.b - pad) / cc), 0, 2);
      place(b * 9 + ky * 3 + kx);
    }

    function mark(c, p, cx, cy, k, e, lw) {
      c.lineCap = 'round';
      const st = (w, col) => {
        c.lineWidth = w; c.strokeStyle = col; c.beginPath();
        if (p === 1) {
          const a = Math.min(1, e * 2), bb = U.clamp((e - 0.5) * 2, 0, 1);
          c.moveTo(cx - k, cy - k); c.lineTo(cx - k + 2 * k * a, cy - k + 2 * k * a);
          if (bb > 0) { c.moveTo(cx + k, cy - k); c.lineTo(cx + k - 2 * k * bb, cy - k + 2 * k * bb); }
        } else c.arc(cx, cy, k, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e);
        c.stroke();
      };
      st(k * 0.5 + lw * 1.6, TP.INK); st(k * 0.5, TP.color(p));
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#3a2f9e'); bg.addColorStop(1, '#6c63ff');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      if (!stars) { stars = []; for (let i = 0; i < 40; i++) stars.push([Math.random(), Math.random(), Math.random()]); }
      for (const [x, y, k] of stars) U.circle(c, x * W, y * H, 0.8 + k * 1.4, `rgba(255,255,255,${0.15 + 0.4 * Math.abs(Math.sin(performance.now() / 900 + k * 9))})`);
      U.halves(c, W, H, 0.08);
      const pad = g.c * 0.4;
      U.box(c, g.x0 - pad, g.y0 - pad + lw * 3, g.s + pad * 2, g.s + pad * 2, g.c, 'rgba(20,10,60,.45)', 0);
      U.box(c, g.x0 - pad, g.y0 - pad, g.s + pad * 2, g.s + pad * 2, g.c, '#2a2f45', lw);
      if (!cells) return;
      const t = performance.now() / 1000;
      for (let b = 0; b < 9; b++) {
        const bx = g.x0 + (b % 3) * g.b, by = g.y0 + Math.floor(b / 3) * g.b, ip = g.b * 0.035;
        const live = !endT && !big[b] && (active < 0 || active === b);
        const tint = big[b] === 1 ? '#dbe9ff' : big[b] === 2 ? '#ffe0e5' : big[b] === 3 ? '#c9cbd6' : '#fff';
        if (live) {
          const a = 0.55 + Math.sin(t * 4) * 0.25, col = TP.color(turn);
          U.box(c, bx + ip - 4, by + ip - 4, g.b - ip * 2 + 8, g.b - ip * 2 + 8, g.c * 0.45, col, 0);
          c.save(); c.globalAlpha = a; U.box(c, bx + ip - 7, by + ip - 7, g.b - ip * 2 + 14, g.b - ip * 2 + 14, g.c * 0.5, col + '55', 0); c.restore();
        }
        U.box(c, bx + ip, by + ip + lw, g.b - ip * 2, g.b - ip * 2, g.c * 0.35, 'rgba(0,0,0,.35)', 0);
        U.box(c, bx + ip, by + ip, g.b - ip * 2, g.b - ip * 2, g.c * 0.35, tint, lw * 0.7);
        // small grid
        const sp = g.b * 0.06, cc = (g.b - sp * 2) / 3;
        for (let k = 1; k < 3; k++) {
          U.line(c, bx + sp + k * cc, by + sp + cc * 0.12, bx + sp + k * cc, by + g.b - sp - cc * 0.12, lw * 0.7, '#d8dcea');
          U.line(c, bx + sp + cc * 0.12, by + sp + k * cc, bx + g.b - sp - cc * 0.12, by + sp + k * cc, lw * 0.7, '#d8dcea');
        }
        for (let k = 0; k < 9; k++) {
          const m = b * 9 + k; if (!cells[m]) continue;
          const [x, y] = cellXY(g, m);
          if (m === last && !endT) U.circle(c, x, y, cc * 0.46, 'rgba(255,210,63,.45)');
          mark(c, cells[m], x, y, cc * 0.24, U.ease(anim[m]), lw * 0.6);
        }
        if (big[b] === 1 || big[b] === 2) {
          c.save(); c.globalAlpha = 0.7; U.box(c, bx + ip, by + ip, g.b - ip * 2, g.b - ip * 2, g.c * 0.35, tint, 0); c.restore();
          mark(c, big[b], bx + g.b / 2, by + g.b / 2, g.b * 0.3, 1, lw);
        }
      }
      if (winLine) {
        const [a, z] = [boardXY(g, winLine[0]), boardXY(g, winLine[2])], e = U.ease((1.2 - endT) * 2.5);
        const ex = a[0] + (z[0] - a[0]) * e, ey = a[1] + (z[1] - a[1]) * e;
        U.line(c, a[0], a[1], ex, ey, g.c * 0.5 + lw * 2, TP.INK); U.line(c, a[0], a[1], ex, ey, g.c * 0.5, '#ffd23f');
      }
      if (api.round === 0 && cells.filter(v => v).length < 3 && !(api.bot && turn === 2)) {
        const fs = U.clamp(W * 0.034, 11, 14), flip = api.pvp && turn === 2;
        const y = flip ? g.y0 - pad - fs * 2 : g.y0 + g.s + pad + fs * 2;
        U.pill(c, active < 0 ? 'PLAY ANYWHERE' : 'PLAY IN THE GLOWING BOARD', W / 2, y, fs, TP.INK, '#fff', flip, W * 0.9);
      }
    }

    let stars = null;
    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, geo().s / 2 + 46); }, onDown };
  },
});
