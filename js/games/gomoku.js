TP.register({
  id: 'gomoku', name: 'Five in a Row', color: '#e2c48f', target: 2, realtime: false, pointDelay: 2,
  how: 'Get five stones in a line: across, down or diagonal.',
  icon(c, w, h) {
    const U = TP.util, n = 6, s = w * 0.13, x0 = w / 2 - s * 2.5, y0 = h / 2 - s * 2.5;
    for (let i = 0; i < n; i++) { U.line(c, x0, y0 + i * s, x0 + 5 * s, y0 + i * s, 3, 'rgba(90,60,20,.6)', 'butt'); U.line(c, x0 + i * s, y0, x0 + i * s, y0 + 5 * s, 3, 'rgba(90,60,20,.6)', 'butt'); }
    for (let i = 0; i < 5; i++) U.disc(c, x0 + i * s, y0 + (4 - i) * s + s * 0.5 - s * 0.5, s * 0.42, TP.P1, 4);
    for (const [q, r] of [[1, 1], [3, 1], [4, 3], [0, 3]]) U.disc(c, x0 + q * s, y0 + r * s, s * 0.42, TP.P2, 4);
  },
  create(api) {
    const U = TP.util, N = 11;
    const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
    let b, turn, endT, result, botT, last, winLine, placeT, moves;

    function reset() {
      b = new Uint8Array(N * N); placeT = new Float32Array(N * N);
      turn = api.round % 2 === 0 ? 1 : 2; endT = 0; botT = 0.7; last = -1; winLine = null; moves = 0;
      api.setTurn(turn);
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : b[y * N + x]);

    function lineFrom(i, p) {
      const x = i % N, y = (i / N) | 0;
      for (const [dx, dy] of DIRS) {
        const cells = [i];
        for (let k = 1; at(x + dx * k, y + dy * k) === p; k++) cells.push((y + dy * k) * N + x + dx * k);
        for (let k = 1; at(x - dx * k, y - dy * k) === p; k++) cells.unshift((y - dy * k) * N + x - dx * k);
        if (cells.length >= 5) return cells;
      }
      return null;
    }

    /** heuristic value of placing p at empty cell (x,y) */
    function cellValue(x, y, p) {
      let total = 0;
      for (const [dx, dy] of DIRS) {
        let cnt = 1, open = 0;
        let k = 1; while (at(x + dx * k, y + dy * k) === p) { cnt++; k++; } if (at(x + dx * k, y + dy * k) === 0) open++;
        k = 1; while (at(x - dx * k, y - dy * k) === p) { cnt++; k++; } if (at(x - dx * k, y - dy * k) === 0) open++;
        if (cnt >= 5) total += 1e6;
        else if (cnt === 4) total += open === 2 ? 1e5 : open ? 1.2e4 : 0;
        else if (cnt === 3) total += open === 2 ? 5e3 : open ? 400 : 0;
        else if (cnt === 2) total += open === 2 ? 200 : open ? 30 : 0;
        else total += open * 4;
      }
      return total;
    }
    function botMove() {
      if (!moves) return place(((N / 2) | 0) * N + ((N / 2) | 0) + U.randi(-1, 1));
      const cand = [];
      const defW = [0.75, 0.95, 1.05][api.diff];
      for (let i = 0; i < N * N; i++) {
        if (b[i]) continue;
        const x = i % N, y = (i / N) | 0;
        let nearby = false;
        for (let dy = -2; dy <= 2 && !nearby; dy++) for (let dx = -2; dx <= 2; dx++) if (at(x + dx, y + dy) > 0) { nearby = true; break; }
        if (!nearby) continue;
        const v = cellValue(x, y, 2) * 1.0 + cellValue(x, y, 1) * defW + (5 - Math.abs(x - N / 2) - Math.abs(y - N / 2)) * 0.5;
        cand.push({ i, v: v * (1 + U.rand(0, [0.9, 0.25, 0.04][api.diff])) });
      }
      cand.sort((a, z) => z.v - a.v);
      // easy bot sometimes misses the best idea
      const pick = api.diff === 0 && Math.random() < 0.35 ? U.pick(cand.slice(0, 4)) : cand[0];
      place(pick.i);
    }

    function place(i) {
      if (b[i] || endT) return;
      b[i] = turn; placeT[i] = 0; last = i; moves++;
      const g = geo(), x = g.x0 + (i % N) * g.c, y = g.y0 + ((i / N) | 0) * g.c;
      api.sfx('place'); api.buzz(10); api.ripple(x, y, TP.color(turn), g.c * 0.8);
      const line = lineFrom(i, turn);
      if (line) {
        winLine = { cells: line, t: 0 }; result = turn; endT = 1.6; api.setTurn(0);
        line.forEach((c, k) => setTimeout(() => api.burst(g.x0 + (c % N) * g.c, g.y0 + ((c / N) | 0) * g.c, TP.color(result), 8, 0.7), k * 60));
        api.shake(4); return;
      }
      if (moves >= N * N) { result = 0; endT = 1.2; api.setTurn(0); return; }
      turn = turn === 1 ? 2 : 1; botT = U.rand(0.45, 0.75); api.setTurn(turn);
    }

    function update(dt) {
      for (let i = 0; i < N * N; i++) if (placeT[i] < 1) placeT[i] = Math.min(1, placeT[i] + dt * 5);
      if (winLine) winLine.t += dt;
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, result ? 'FIVE IN A ROW' : 'BOARD FULL'); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; botMove(); } }
    }

    const geo = () => { const W = api.W, H = api.H, s = Math.min(W * 0.8, H * 0.58, 540); return { s, x0: (W - s) / 2, y0: (H - s) / 2, c: s / (N - 1) }; };

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      const g = geo();
      const x = Math.round((p.x - g.x0) / g.c), y = Math.round((p.y - g.y0) / g.c);
      if (x < 0 || y < 0 || x >= N || y >= N) return;
      place(y * N + x);
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      // tatami mat floor
      c.fillStyle = '#cdbd7a'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 5) { c.fillStyle = (y / 5) % 2 ? 'rgba(120,100,30,.08)' : 'rgba(255,255,255,.05)'; c.fillRect(0, y, W, 2.5); }
      U.halves(c, W, H, 0.1);
      const pad = g.c * 0.8, bx = g.x0 - pad, by = g.y0 - pad, bs = g.s + pad * 2, depth = g.c * 0.55;
      // thick kaya-wood board with visible front edge
      U.box(c, bx + 6, by + depth + 8, bs, bs, g.c * 0.3, 'rgba(0,0,0,.3)', 0);
      U.box(c, bx, by + depth, bs, bs, g.c * 0.3, '#b07a3a', lw);
      const wood = c.createLinearGradient(bx, by, bx + bs, by + bs); wood.addColorStop(0, '#f6dca4'); wood.addColorStop(1, '#e6bf78');
      U.box(c, bx, by, bs, bs, g.c * 0.3, wood, lw);
      c.save(); U.rr(c, bx, by, bs, bs, g.c * 0.3); c.clip();
      c.strokeStyle = 'rgba(160,100,30,.16)'; c.lineWidth = 1.5;
      for (let i = 0; i < 22; i++) { const x0 = bx + i * bs / 20; c.beginPath(); for (let y = by; y <= by + bs; y += 10) c.lineTo(x0 + Math.sin(y * 0.03 + i) * 4 + Math.sin(y * 0.007) * 10, y); c.stroke(); }
      c.restore();
      for (let i = 0; i < N; i++) {
        U.line(c, g.x0, g.y0 + i * g.c, g.x0 + g.s, g.y0 + i * g.c, lw * 0.5, 'rgba(90,60,20,.55)', 'butt');
        U.line(c, g.x0 + i * g.c, g.y0, g.x0 + i * g.c, g.y0 + g.s, lw * 0.5, 'rgba(90,60,20,.55)', 'butt');
      }
      for (const [qx, qy] of [[2, 2], [8, 2], [5, 5], [2, 8], [8, 8]]) U.circle(c, g.x0 + qx * g.c, g.y0 + qy * g.c, lw * 1.1, 'rgba(90,60,20,.7)');
      if (!b) return;
      for (let i = 0; i < N * N; i++) {
        if (!b[i]) continue;
        const x = g.x0 + (i % N) * g.c, y = g.y0 + ((i / N) | 0) * g.c, r = g.c * 0.43 * U.back(placeT[i]);
        U.circle(c, x + r * 0.12, y + lw * 1.5, r, 'rgba(60,30,0,.3)');
        const sg = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
        sg.addColorStop(0, TP.light(b[i])); sg.addColorStop(0.55, TP.color(b[i])); sg.addColorStop(1, TP.dark(b[i]));
        U.disc(c, x, y, r, sg, lw * 0.8);
        c.beginPath(); c.ellipse(x - r * 0.28, y - r * 0.4, r * 0.28, r * 0.13, -0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
      }
      if (last >= 0 && !winLine) U.circle(c, g.x0 + (last % N) * g.c, g.y0 + ((last / N) | 0) * g.c, g.c * 0.1, '#fff');
      if (winLine) {
        const a = winLine.cells[0], z = winLine.cells[winLine.cells.length - 1], k = U.ease(Math.min(1, winLine.t * 3));
        const ax = g.x0 + (a % N) * g.c, ay = g.y0 + ((a / N) | 0) * g.c, zx = g.x0 + (z % N) * g.c, zy = g.y0 + ((z / N) | 0) * g.c;
        U.line(c, ax, ay, U.lerp(ax, zx, k), U.lerp(ay, zy, k), g.c * 0.3, TP.INK);
        U.line(c, ax, ay, U.lerp(ax, zx, k), U.lerp(ay, zy, k), g.c * 0.16, '#fff');
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, geo().s * 0.57); }, onDown };
  },
});
