TP.register({
  isNew: true,
  id: 'flood', name: 'Color Flood', color: '#ff8fab', target: 1, realtime: false, pointDelay: 1.8,
  how: 'Pick a colour to grow your area from your corner. Own the most tiles.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.18, cols = ['#ff4d5e', '#ffd23f', '#2ecc71', '#a66bff'];
    const pat = ['2203', '1023', '1130', '1103'];
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) U.box(c, w * 0.14 + q * s, h * 0.14 + r * s, s, s, 4, cols[+pat[r][q]], 4);
  },
  create(api) {
    const U = TP.util;
    const COLS = ['#ff4d5e', '#ffd23f', '#2ecc71', '#22c3e6', '#a66bff', '#ff8a3d'];
    const N = 8, M = 10;
    let cells, own, turn, endT, botT, stall, pop;

    const other = p => 3 - p;
    const start = p => (p === 1 ? (M - 1) * N : N - 1);
    const near = i => {
      const x = i % N, y = Math.floor(i / N), out = [];
      if (x > 0) out.push(i - 1); if (x < N - 1) out.push(i + 1);
      if (y > 0) out.push(i - N); if (y < M - 1) out.push(i + N);
      return out;
    };
    const count = (o, p) => o.reduce((n, v) => n + (v === p ? 1 : 0), 0);
    const colorOf = (cl, p) => cl[start(p)];
    const allowed = (cl, p) => COLS.map((_, k) => k).filter(k => k !== colorOf(cl, p) && k !== colorOf(cl, other(p)));

    // recolour p's area to k and swallow every free neighbour of that colour
    function apply(cl, ow, p, k) {
      const got = [], stack = [];
      for (let i = 0; i < N * M; i++) if (ow[i] === p) { cl[i] = k; stack.push(i); }
      while (stack.length) for (const j of near(stack.pop())) if (!ow[j] && cl[j] === k) { ow[j] = p; got.push(j); stack.push(j); }
      return got;
    }
    function score(cl, ow, p, k, depth) {
      const c2 = cl.slice(), o2 = ow.slice(), got = apply(c2, o2, p, k).length;
      if (!depth) return got;
      return got + 0.6 * Math.max(...allowed(c2, p).map(j => score(c2, o2, p, j, depth - 1)));
    }
    function botMove() {
      const opts = allowed(cells, 2);
      if (api.diff === 0 && Math.random() < 0.6) return play(U.pick(opts));
      const val = k => score(cells, own, 2, k, api.diff === 2 ? 2 : 0) + Math.random() * 0.1;
      const v = opts.map(val);
      play(opts[v.indexOf(Math.max(...v))]);
    }

    function reset() {
      cells = []; own = new Array(N * M).fill(0); pop = new Array(N * M).fill(1);
      // no two neighbours share a colour, so nobody starts with free tiles
      for (let i = 0; i < N * M; i++) {
        let k; do k = U.randi(0, COLS.length - 1); while ((i % N && cells[i - 1] === k) || (i >= N && cells[i - N] === k));
        cells.push(k);
      }
      while (colorOf(cells, 1) === colorOf(cells, 2)) cells[start(1)] = U.randi(0, COLS.length - 1);
      own[start(1)] = 1; own[start(2)] = 2;
      turn = api.round % 2 === 0 ? 1 : 2; endT = 0; stall = 0; botT = 0.8;
      api.setTurn(turn); info();
    }
    function info() { api.setInfo(1, count(own, 1)); api.setInfo(2, count(own, 2)); }

    function play(k) {
      if (endT || !allowed(cells, turn).includes(k)) return;
      const got = apply(cells, own, turn, k);
      got.forEach((i, n) => { pop[i] = -n * 0.08; });
      api.sfx(got.length ? 'place' : 'tap'); api.buzz(10);
      info();
      stall = got.length ? 0 : stall + 1;
      const a = count(own, 1), b = count(own, 2);
      if (a > N * M / 2 || b > N * M / 2 || a + b === N * M || stall >= 8) { endT = 1.2; api.setTurn(0); return; }
      turn = other(turn); botT = U.rand(0.6, 0.9); api.setTurn(turn);
    }

    function update(dt) {
      for (let i = 0; i < N * M; i++) if (pop[i] < 1) pop[i] = Math.min(1, pop[i] + dt * 4);
      if (endT) {
        endT -= dt;
        if (endT <= 0) { endT = 0; const a = count(own, 1), b = count(own, 2); api.point(a > b ? 1 : b > a ? 2 : 0, `${a} : ${b}`); }
        return;
      }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; botMove(); } }
    }

    function geo() {
      const W = api.W, H = api.H, c = Math.min(W * 0.92 / N, H * 0.54 / M, 56);
      return { c, x0: (W - c * N) / 2, y0: (H - c * M) / 2, r: Math.min(W * 0.065, H * 0.036, 30) };
    }
    const turned = p => p === 2 && api.pvp;
    function button(p, k) {
      const g = geo(), j = turned(p) ? COLS.length - 1 - k : k;
      const edge = g.c * M / 2 + g.r + 14;
      return { x: api.W / 2 + (j - 2.5) * g.r * 2.3, y: api.H / 2 + (p === 1 ? edge : -edge), r: g.r };
    }

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      for (let k = 0; k < COLS.length; k++) { const b = button(turn, k); if (U.dist(p.x, p.y, b.x, b.y) < b.r * 1.14) return play(k); }
    }

    function block(c, x, y, s, col, r) {
      U.box(c, x, y, s, s, r, col, 0);
      U.box(c, x + s * 0.12, y + s * 0.1, s * 0.76, s * 0.2, s * 0.1, 'rgba(255,255,255,.3)', 0);
      U.box(c, x + s * 0.08, y + s * 0.8, s * 0.84, s * 0.14, s * 0.06, 'rgba(0,0,0,.2)', 0);
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, tt = performance.now() / 1000;
      for (const p of [1, 2]) {
        const y0 = p === 1 ? H / 2 : 0;
        c.fillStyle = TP.color(p); c.fillRect(0, y0, W, H / 2);
        const sh = c.createLinearGradient(0, y0, 0, y0 + H / 2);
        sh.addColorStop(p === 1 ? 0 : 1, 'rgba(27,31,46,.82)'); sh.addColorStop(p === 1 ? 1 : 0, 'rgba(27,31,46,.45)');
        c.fillStyle = sh; c.fillRect(0, y0, W, H / 2);
      }
      c.fillStyle = 'rgba(255,255,255,.045)';
      for (let y = 14, j = 0; y < H; y += 34, j++) for (let x = (j % 2) * 17 + 8; x < W; x += 34) U.circle(c, x, y, 4, 'rgba(255,255,255,.07)');
      if (!cells) return;
      const g = geo(), pad = 12;
      U.box(c, g.x0 - pad, g.y0 - pad + lw * 3, g.c * N + pad * 2, g.c * M + pad * 2, 18, 'rgba(0,0,0,.4)', 0);
      U.box(c, g.x0 - pad, g.y0 - pad, g.c * N + pad * 2, g.c * M + pad * 2, 18, '#e9ecf5', lw * 1.2);
      U.box(c, g.x0 - 4, g.y0 - 4, g.c * N + 8, g.c * M + 8, 8, '#10131f', 0);
      for (let i = 0; i < N * M; i++) {
        const x = g.x0 + (i % N) * g.c, y = g.y0 + Math.floor(i / N) * g.c;
        const s = own[i] ? g.c + 0.5 : g.c * 0.9, off = own[i] ? 0 : g.c * 0.05;
        const lift = own[i] && pop[i] > 0 && pop[i] < 1 ? Math.sin(pop[i] * Math.PI) * g.c * 0.2 : 0;
        block(c, x + off - lift / 2, y + off - lift / 2, s + lift, COLS[cells[i]], own[i] ? 0 : g.c * 0.18);
      }
      // coloured border round each player's area
      for (let i = 0; i < N * M; i++) {
        const p = own[i]; if (!p) continue;
        const x = i % N, y = Math.floor(i / N), px = g.x0 + x * g.c, py = g.y0 + y * g.c;
        const edge = (j, inside) => !inside || own[j] !== p;
        const sides = [[edge(i - 1, x > 0), px, py, px, py + g.c], [edge(i + 1, x < N - 1), px + g.c, py, px + g.c, py + g.c],
          [edge(i - N, y > 0), px, py, px + g.c, py], [edge(i + N, y < M - 1), px, py + g.c, px + g.c, py + g.c]];
        for (const [on, x1, y1, x2, y2] of sides) if (on) { U.line(c, x1, y1, x2, y2, lw * 2.4, '#fff'); U.line(c, x1, y1, x2, y2, lw * 1.4, TP.color(p)); }
      }
      // a flag on each home corner
      for (const p of [1, 2]) {
        const i = start(p), x = g.x0 + (i % N + 0.5) * g.c, y = g.y0 + (Math.floor(i / N) + 0.5) * g.c;
        U.disc(c, x, y, g.c * 0.26, TP.color(p), lw);
        U.circle(c, x - g.c * 0.08, y - g.c * 0.09, g.c * 0.07, 'rgba(255,255,255,.6)');
      }
      for (const p of [1, 2]) {
        if (p === 2 && api.bot) continue;
        const ok = allowed(cells, p);
        for (let k = 0; k < COLS.length; k++) {
          const b = button(p, k), live = p === turn && !endT && ok.includes(k);
          const r = live ? b.r : b.r * 0.76, y = b.y + (live ? Math.sin(tt * 4 + k * 0.7) * 2 : 0);
          c.save(); c.globalAlpha = live ? 1 : 0.35;
          U.circle(c, b.x, y + r * 0.24, r, 'rgba(0,0,0,.45)');
          U.disc(c, b.x, y, r, COLS[k], lw * 1.1);
          c.beginPath(); c.ellipse(b.x - r * 0.25, y - r * 0.42, r * 0.38, r * 0.18, -0.4, 0, 7); c.fillStyle = 'rgba(255,255,255,.5)'; c.fill();
          c.restore();
        }
      }
    }

    return { reset, update, draw, onDown, get _s() { return { turn, opts: allowed(cells, turn), buttons: COLS.map((_, k) => button(turn, k)) }; } };
  },
});
