TP.register({
  id: 'reversi', name: 'Reversi', color: '#d9c4ff', target: 1, realtime: false, pointDelay: 1.8,
  how: 'Trap the other colour between yours to flip it.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.17, x0 = w / 2 - s * 2, y0 = h / 2 - s * 2;
    U.box(c, x0 - 12, y0 - 12, s * 4 + 24, s * 4 + 24, 22, '#2f9e62');
    for (let i = 1; i < 4; i++) { U.line(c, x0 + i * s, y0, x0 + i * s, y0 + 4 * s, 3, 'rgba(0,0,0,.25)', 'butt'); U.line(c, x0, y0 + i * s, x0 + 4 * s, y0 + i * s, 3, 'rgba(0,0,0,.25)', 'butt'); }
    const pat = ['....', '.12.', '.21.', '..1.'];
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { const v = pat[r][q]; if (v !== '.') U.disc(c, x0 + (q + 0.5) * s, y0 + (r + 0.5) * s, s * 0.38, v === '1' ? TP.P1 : TP.P2, 5); }
  },
  create(api) {
    const U = TP.util;
    const N = 8;
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const WEIGHTS = [
      100, -20, 10, 5, 5, 10, -20, 100,
      -20, -50, -2, -2, -2, -2, -50, -20,
      10, -2, 1, 1, 1, 1, -2, 10,
      5, -2, 1, 0, 0, 1, -2, 5,
      5, -2, 1, 0, 0, 1, -2, 5,
      10, -2, 1, 1, 1, 1, -2, 10,
      -20, -50, -2, -2, -2, -2, -50, -20,
      100, -20, 10, 5, 5, 10, -20, 100,
    ];
    let b, turn, flipT, endT, result, botT, last, passNote, passT;

    const other = p => (p === 1 ? 2 : 1);
    function flipsFor(bd, i, p) {
      if (bd[i]) return [];
      const x = i % N, y = (i / N) | 0, out = [];
      for (const [dx, dy] of DIRS) {
        const line = []; let cx = x + dx, cy = y + dy;
        while (cx >= 0 && cy >= 0 && cx < N && cy < N && bd[cy * N + cx] === other(p)) { line.push(cy * N + cx); cx += dx; cy += dy; }
        if (line.length && cx >= 0 && cy >= 0 && cx < N && cy < N && bd[cy * N + cx] === p) out.push(...line);
      }
      return out;
    }
    function moves(bd, p) { const m = []; for (let i = 0; i < N * N; i++) { if (!bd[i] && flipsFor(bd, i, p).length) m.push(i); } return m; }
    const count = (bd, p) => { let n = 0; for (const v of bd) if (v === p) n++; return n; };

    function evaluate(bd, p) {
      let s = 0;
      for (let i = 0; i < N * N; i++) if (bd[i] === p) s += WEIGHTS[i]; else if (bd[i]) s -= WEIGHTS[i];
      s += (moves(bd, p).length - moves(bd, other(p)).length) * 4;
      return s;
    }
    function search(bd, p, depth, alpha, beta) {
      const ms = moves(bd, p);
      if (depth === 0) return evaluate(bd, p);
      if (!ms.length) {
        if (!moves(bd, other(p)).length) { const d = count(bd, p) - count(bd, other(p)); return d * 1000; }
        return -search(bd, other(p), depth - 1, -beta, -alpha);
      }
      let best = -Infinity;
      for (const m of ms) {
        const nb = bd.slice(); nb[m] = p; for (const f of flipsFor(bd, m, p)) nb[f] = p;
        const v = -search(nb, other(p), depth - 1, -beta, -alpha);
        if (v > best) best = v;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      return best;
    }
    function botMove() {
      const ms = moves(b, 2);
      if (!ms.length) return;
      if (api.diff === 0) {
        // greedy with some randomness
        if (Math.random() < 0.5) return place(U.pick(ms));
        return place(ms.reduce((a, m) => (flipsFor(b, m, 2).length > flipsFor(b, a, 2).length ? m : a)));
      }
      const depth = api.diff === 1 ? 2 : 4;
      let best = -Infinity, pick = [];
      for (const m of ms) {
        const nb = b.slice(); nb[m] = 2; for (const f of flipsFor(b, m, 2)) nb[f] = 2;
        const v = -search(nb, 1, depth - 1, -Infinity, Infinity) + (api.diff === 1 ? U.rand(0, 8) : 0);
        if (v > best) { best = v; pick = [m]; } else if (v === best) pick.push(m);
      }
      place(U.pick(pick));
    }

    function reset() {
      b = new Uint8Array(N * N); flipT = new Float32Array(N * N).fill(1);
      b[27] = 2; b[28] = 1; b[35] = 1; b[36] = 2;
      turn = api.round % 2 === 0 ? 1 : 2; endT = 0; last = -1; passT = 0; botT = 0.7;
      api.setTurn(turn); info();
    }
    function info() { api.setInfo(1, count(b, 1)); api.setInfo(2, count(b, 2)); }

    function place(i) {
      const fl = flipsFor(b, i, turn);
      if (!fl.length || endT) return;
      b[i] = turn; flipT[i] = 1; last = i;
      fl.forEach((f, k) => { b[f] = turn; flipT[f] = -k * 0.06; });
      api.sfx('place'); api.buzz(10);
      const g = geo(); api.ripple(g.x0 + (i % N + 0.5) * g.c, g.y0 + (((i / N) | 0) + 0.5) * g.c, TP.color(turn), g.c * 0.7);
      info();
      next();
    }
    function next() {
      const o = other(turn);
      if (moves(b, o).length) { turn = o; }
      else if (!moves(b, turn).length) {
        const a = count(b, 1), z = count(b, 2);
        result = a > z ? 1 : z > a ? 2 : 0; endT = 1.2; api.setTurn(0); return;
      } else { passNote = o; passT = 1.6; }
      botT = U.rand(0.5, 0.8);
      api.setTurn(turn);
    }

    function update(dt) {
      for (let i = 0; i < N * N; i++) if (flipT[i] < 1) flipT[i] = Math.min(1, flipT[i] + dt * 5);
      passT = Math.max(0, passT - dt);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, `${count(b, 1)} : ${count(b, 2)}`); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; botMove(); } }
    }

    const geo = () => {
      const W = api.W, H = api.H, s = Math.min(W * 0.92, H * 0.62, 560);
      return { s, x0: (W - s) / 2, y0: (H - s) / 2, c: s / N };
    };

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      const g = geo();
      const cx = Math.floor((p.x - g.x0) / g.c), cy = Math.floor((p.y - g.y0) / g.c);
      if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
      place(cy * N + cx);
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      // walnut table under a warm lamp
      c.fillStyle = '#4a2c1a'; c.fillRect(0, 0, W, H);
      for (let y = 0, i = 0; y < H; y += 38, i++) { c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.2; c.beginPath(); for (let x = 0; x <= W; x += 24) c.lineTo(x, y + Math.sin(x * 0.018 + i * 1.7) * 6); c.stroke(); }
      const lamp = c.createRadialGradient(W / 2, H / 2, g.s * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      lamp.addColorStop(0, 'rgba(255,210,140,.22)'); lamp.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = lamp; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.08);
      const pad = g.c * 0.34;
      U.box(c, g.x0 - pad + 3, g.y0 - pad + lw * 3, g.s + pad * 2, g.s + pad * 2, g.c * 0.3, 'rgba(0,0,0,.45)', 0);
      const fr = c.createLinearGradient(0, g.y0 - pad, 0, g.y0 + g.s + pad); fr.addColorStop(0, '#c98a4e'); fr.addColorStop(1, '#8a5a2e');
      U.box(c, g.x0 - pad, g.y0 - pad, g.s + pad * 2, g.s + pad * 2, g.c * 0.3, fr, lw);
      U.box(c, g.x0 - pad + lw, g.y0 - pad + lw, g.s + pad * 2 - lw * 2, lw, lw, 'rgba(255,255,255,.3)', 0);
      const felt = c.createRadialGradient(W / 2, g.y0 + g.s / 2, g.c, W / 2, g.y0 + g.s / 2, g.s * 0.75);
      felt.addColorStop(0, '#2fae6a'); felt.addColorStop(1, '#1d7c48');
      U.box(c, g.x0, g.y0, g.s, g.s, g.c * 0.08, felt, lw * 0.8);
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) if ((r + q) % 2) { c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(g.x0 + q * g.c, g.y0 + r * g.c, g.c, g.c); }
      for (let i = 1; i < N; i++) {
        U.line(c, g.x0 + i * g.c, g.y0, g.x0 + i * g.c, g.y0 + g.s, lw * 0.6, 'rgba(5,40,20,.45)', 'butt');
        U.line(c, g.x0, g.y0 + i * g.c, g.x0 + g.s, g.y0 + i * g.c, lw * 0.6, 'rgba(5,40,20,.45)', 'butt');
      }
      for (const [qx, qy] of [[2, 2], [6, 2], [2, 6], [6, 6]]) U.circle(c, g.x0 + qx * g.c, g.y0 + qy * g.c, lw * 1.3, 'rgba(5,40,20,.6)');
      if (!b) return;
      // move hints for the human whose turn it is
      if (!endT && !(api.bot && turn === 2)) {
        for (const m of moves(b, turn)) U.circle(c, g.x0 + (m % N + 0.5) * g.c, g.y0 + (((m / N) | 0) + 0.5) * g.c, g.c * 0.12, 'rgba(255,255,255,.35)');
      }
      for (let i = 0; i < N * N; i++) {
        if (!b[i]) continue;
        const x = g.x0 + (i % N + 0.5) * g.c, y = g.y0 + (((i / N) | 0) + 0.5) * g.c, r = g.c * 0.4;
        const t = U.clamp(flipT[i], 0, 1);
        const sx = Math.abs(Math.cos(t * Math.PI));
        const shown = t < 0.5 ? other(b[i]) : b[i];
        c.save(); c.translate(x, y); c.scale(Math.max(0.05, flipT[i] <= 0 ? 1 : sx), 1);
        const pc = flipT[i] <= 0 ? other(b[i]) : shown, th = r * 0.16;
        U.circle(c, 0, lw * 1.5 + th, r, 'rgba(0,0,0,.3)');
        U.disc(c, 0, th, r, TP.dark(pc), lw * 0.9);
        const dg = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r);
        dg.addColorStop(0, TP.light(pc)); dg.addColorStop(0.6, TP.color(pc)); dg.addColorStop(1, TP.dark(pc));
        U.disc(c, 0, 0, r, dg, lw * 0.9);
        U.ring(c, 0, 0, r * 0.68, lw * 0.5, 'rgba(255,255,255,.2)');
        c.beginPath(); c.ellipse(-r * 0.25, -r * 0.38, r * 0.3, r * 0.14, -0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
        c.restore();
      }
      if (last >= 0) U.circle(c, g.x0 + (last % N + 0.5) * g.c, g.y0 + (((last / N) | 0) + 0.5) * g.c, g.c * 0.07, '#fff');
      if (passT > 0) {
        const fs = U.clamp(g.c * 0.35, 12, 16);
        const flip = passNote === 2 && api.pvp;
        const y = passNote === 1 ? g.y0 + g.s + pad + (H - g.y0 - g.s) * 0.3 : g.y0 - pad - g.y0 * 0.3;
        U.pill(c, passNote === 2 && api.bot ? 'BOT HAS NO MOVE · PASS' : 'NO MOVE · PASS', W / 2, y, fs, TP.INK, '#fff', flip);
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, Math.min(api.W * 0.92, api.H * 0.62, 560) / 2 + 22); }, onDown };
  },
});
