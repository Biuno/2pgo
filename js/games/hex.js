TP.register({
  id: 'hex', name: 'Hex', color: '#2c3354', target: 2, realtime: false, pointDelay: 2,
  how: 'Blue joins top and bottom, Red joins left and right. Every game has a winner.',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#2c3354'; c.fillRect(0, 0, w, h);
    const s = w * 0.09, N = 4;
    const P = (q, r) => [w * 0.5 + 1.5 * s * (q - (N - 1) / 2), h * 0.5 + Math.sqrt(3) * s * (r + q / 2 - (N - 1) * 0.75)];
    const own = { '0,1': 1, '1,1': 1, '1,2': 1, '2,2': 1, '2,0': 2, '3,0': 2, '0,3': 2 };
    for (let q = 0; q < N; q++) for (let r = 0; r < N; r++) {
      const [x, y] = P(q, r); TP.hexTile(c, x, y, s * 0.94, '#f4ecd8', 4);
      const o = own[q + ',' + r]; if (o) TP.hexStone(c, x, y, s * 0.62, o, 3);
    }
  },
  create(api) {
    const U = TP.util, N = 9, S3 = Math.sqrt(3);
    let b, turn, last, endT, winPath, anim, moves;
    const idx = (q, r) => q * N + r;
    const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
    function nbrs(i) { const q = (i / N) | 0, r = i % N, out = []; for (const [dq, dr] of NB) { const a = q + dq, z = r + dr; if (a >= 0 && a < N && z >= 0 && z < N) out.push(idx(a, z)); } return out; }
    const NBR = Array.from({ length: N * N }, (_, i) => nbrs(i));
    // player 1 (blue) joins r = 0 to r = N-1 (top-bottom); player 2 (red) joins q = 0 to q = N-1 (left-right)
    const startCells = p => { const out = []; for (let k = 0; k < N; k++) out.push(p === 1 ? idx(k, 0) : idx(0, k)); return out; };
    const isEnd = (p, i) => (p === 1 ? i % N === N - 1 : ((i / N) | 0) === N - 1);

    function geo() {
      const W = api.W, H = api.H;
      const s = Math.min(W * 0.9 / (1.5 * (N - 1) + 2), H * 0.72 / (S3 * 1.5 * (N - 1) + S3));
      return { s, cx: W / 2, cy: H / 2 };
    }
    function pos(g, i) {
      const q = (i / N) | 0, r = i % N;
      return [g.cx + 1.5 * g.s * (q - (N - 1) / 2), g.cy + S3 * g.s * (r + q / 2 - (N - 1) * 0.75)];
    }

    function reset() {
      b = new Uint8Array(N * N); anim = new Float32Array(N * N); last = -1; endT = 0; winPath = null; moves = 0;
      turn = api.round % 2 === 0 ? 1 : 2; api.setTurn(turn); botT = 0.7;
    }

    // 0-1 BFS: how many more stones does p need to connect? (own stones are free, opponent stones block)
    function dist(B, p) {
      const D = new Int16Array(N * N).fill(999), dq = [];
      for (const i of startCells(p)) { if (B[i] === 3 - p) continue; const c0 = B[i] === p ? 0 : 1; if (c0 < D[i]) { D[i] = c0; c0 ? dq.push(i) : dq.unshift(i); } }
      while (dq.length) {
        const i = dq.shift();
        if (isEnd(p, i)) return D[i];
        for (const j of NBR[i]) {
          if (B[j] === 3 - p) continue;
          const w = B[j] === p ? 0 : 1, nd = D[i] + w;
          if (nd < D[j]) { D[j] = nd; w ? dq.push(j) : dq.unshift(j); }
        }
      }
      return 999;
    }
    function connected(B, p) {
      const seen = new Int16Array(N * N).fill(-2), q = [];
      for (const i of startCells(p)) if (B[i] === p) { seen[i] = -1; q.push(i); }
      while (q.length) {
        const i = q.shift();
        if (isEnd(p, i)) { const path = []; let k = i; while (k >= 0) { path.push(k); k = seen[k]; } return path; }
        for (const j of NBR[i]) if (B[j] === p && seen[j] === -2) { seen[j] = i; q.push(j); }
      }
      return null;
    }

    function place(i, p) {
      if (b[i] || endT) return;
      b[i] = p; anim[i] = 0; last = i; moves++;
      api.sfx('place'); api.buzz(10);
      const path = connected(b, p);
      if (path) {
        winPath = { cells: path.reverse(), t: 0, p }; endT = 1.6; api.setTurn(0); api.sfx('win');
        const g = geo(), [x, y] = pos(g, i); api.burst(x, y, TP.color(p), 24, 1.2);
        return;
      }
      turn = 3 - p; api.setTurn(turn); botT = U.rand(0.5, 0.9);
    }

    let botT = 0;
    function botMove() {
      const me = 2, op = 1, empties = [];
      for (let i = 0; i < N * N; i++) if (!b[i]) empties.push(i);
      if (moves === 0) return idx(4, 4);
      const score = B => (dist(B, op) - dist(B, me)) * 10;
      const center = i => { const q = (i / N) | 0, r = i % N; return -Math.hypot(q - 4, r - 4 + (q - 4) / 2) * 0.3; };
      const scored = empties.map(i => { b[i] = me; const sc = score(b) + center(i); b[i] = 0; return { i, sc }; });
      const noise = [6, 2.5, 0.3][api.diff];
      for (const m of scored) m.sc += U.rand(-noise, noise);
      scored.sort((a, z) => z.sc - a.sc);
      if (api.diff === 2) {
        // two-ply on the best candidates: assume the opponent answers with their best reply
        let best = scored[0], bestV = -1e9;
        for (const m of scored.slice(0, 10)) {
          b[m.i] = me;
          if (connected(b, me)) { b[m.i] = 0; return m.i; }
          let worst = 1e9;
          const reps = empties.filter(j => j !== m.i).map(j => { b[j] = op; const v = score(b); b[j] = 0; return { j, v }; }).sort((a, z) => a.v - z.v).slice(0, 6);
          for (const r of reps) worst = Math.min(worst, r.v);
          b[m.i] = 0;
          if (worst + center(m.i) > bestV) { bestV = worst + center(m.i); best = m; }
        }
        return best.i;
      }
      return scored[api.diff === 0 ? U.randi(0, Math.min(3, scored.length - 1)) : 0].i;
    }

    function update(dt) {
      for (let i = 0; i < N * N; i++) if (b[i] && anim[i] < 1) anim[i] = Math.min(1, anim[i] + dt * 5);
      if (winPath) winPath.t += dt;
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(winPath.p, `${winPath.cells.length}-stone chain`); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; place(botMove(), 2); } }
    }

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      const g = geo();
      let best = -1, bd = g.s * 0.95;
      for (let i = 0; i < N * N; i++) { const [x, y] = pos(g, i), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } }
      if (best >= 0 && !b[best]) place(best, turn);
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, g = geo(), s = g.s;
      const bg = c.createRadialGradient(W / 2, H / 2, s, W / 2, H / 2, Math.max(W, H) * 0.7);
      bg.addColorStop(0, '#3a4470'); bg.addColorStop(1, '#1d2240');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.06);
      if (!b) return;
      // goal edges: blue along top and bottom rows, red along left and right columns
      const edge = (cells, col, out) => {
        c.beginPath();
        cells.forEach((i, k) => { const [x, y] = pos(g, i); const ox = out[0] * s * 1.05, oy = out[1] * s * 1.05; k ? c.lineTo(x + ox, y + oy) : c.moveTo(x + ox, y + oy); });
        c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = s * 0.55 + lw * 2; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = s * 0.55; c.strokeStyle = col; c.stroke();
      };
      const row = r => Array.from({ length: N }, (_, q) => idx(q, r)), colm = q => Array.from({ length: N }, (_, r) => idx(q, r));
      edge(row(0), TP.P1, [0, -1]); edge(row(N - 1), TP.P1, [0, 1]);
      edge(colm(0), TP.P2, [-0.9, 0.2]); edge(colm(N - 1), TP.P2, [0.9, -0.2]);
      // tiles
      for (let i = 0; i < N * N; i++) { const [x, y] = pos(g, i); TP.hexTile(c, x, y, s * 0.97, (((i / N) | 0) + i % N) % 2 ? '#f4ecd8' : '#ece2c9', lw * 0.7); }
      // hover hint for whose turn it is
      if (!endT && turn && !(api.bot && turn === 2)) {
        const a = 0.5 + Math.sin(performance.now() / 300) * 0.2;
        for (const p of api.pointers.values()) {
          let best = -1, bd = s * 0.95;
          for (let i = 0; i < N * N; i++) { const [x, y] = pos(g, i), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } }
          if (best >= 0 && !b[best]) { const [x, y] = pos(g, best); c.globalAlpha = a; TP.hexStone(c, x, y, s * 0.62, turn, lw * 0.6); c.globalAlpha = 1; }
        }
      }
      for (let i = 0; i < N * N; i++) {
        if (!b[i]) continue;
        const [x, y] = pos(g, i);
        TP.hexStone(c, x, y, s * 0.64 * U.back(anim[i]), b[i], lw * 0.7);
      }
      if (last >= 0 && !winPath) { const [x, y] = pos(g, last); U.circle(c, x, y, s * 0.14, '#fff'); }
      if (winPath) {
        const n = winPath.cells.length, k = Math.min(n, Math.floor(winPath.t * 18) + 1);
        c.beginPath(); for (let j = 0; j < k; j++) { const [x, y] = pos(g, winPath.cells[j]); j ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = s * 0.42; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = s * 0.26; c.strokeStyle = '#ffd23f'; c.stroke();
      }
      if (api.round === 0 && moves < 2 && !(api.bot && turn === 2)) {
        const fs = U.clamp(W * 0.034, 11, 14), flip = api.pvp && turn === 2;
        const y = flip ? H * 0.1 + api.inset.t : H * 0.9 - api.inset.b;
        U.pill(c, turn === 1 ? 'JOIN TOP AND BOTTOM' : 'JOIN LEFT AND RIGHT', W / 2, y, fs, TP.color(turn), '#fff', flip);
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, winPath ? winPath.p : null, geo().s * (Math.sqrt(3) * 0.75 * (N - 1) + 1.4), { at: [0.22, 0.8] }); }, onDown, get _s() { return { moves, turn, endT, b }; }, _play(i) { if (turn === 1 && !endT) place(i, 1); } };
  },
});

TP.hexTile = function (c, x, y, s, fill, lw) {
  c.beginPath();
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
  c.closePath(); TP.util.ink(c, fill, lw);
  c.beginPath(); for (let k = 3; k <= 5; k++) { const a = k * Math.PI / 3; c.lineTo(x + Math.cos(a) * s * 0.8, y + Math.sin(a) * s * 0.8); }
  c.lineWidth = Math.max(1, s * 0.06); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineCap = 'round'; c.stroke();
};
TP.hexStone = function (c, x, y, r, p, lw) {
  const U = TP.util;
  U.circle(c, x + r * 0.08, y + r * 0.16, r, 'rgba(0,0,0,.25)');
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
  g.addColorStop(0, TP.light(p)); g.addColorStop(0.55, TP.color(p)); g.addColorStop(1, TP.dark(p));
  U.disc(c, x, y, r, g, lw);
  c.beginPath(); c.ellipse(x - r * 0.28, y - r * 0.4, r * 0.3, r * 0.13, -0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
};
