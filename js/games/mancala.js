TP.register({
  id: 'mancala', name: 'Mancala', color: '#c8743c', target: 1, realtime: false, pointDelay: 2,
  how: 'Pick a pit to sow its stones. End in your store to go again.',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.08, h * 0.26, w * 0.84, h * 0.48, 40, '#8a4a22');
    U.box(c, w * 0.12, h * 0.31, w * 0.12, h * 0.38, 20, '#5e3016', 4);
    U.box(c, w * 0.76, h * 0.31, w * 0.12, h * 0.38, 20, '#5e3016', 4);
    for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) {
      const x = w * (0.33 + i * 0.115), y = h * (0.4 + r * 0.2);
      U.disc(c, x, y, w * 0.045, '#5e3016', 4);
    }
    const st = [[0.33, 0.4, 1], [0.335, 0.39, 2], [0.56, 0.6, 1], [0.18, 0.45, 2], [0.18, 0.55, 1], [0.82, 0.5, 2], [0.445, 0.6, 2]];
    for (const [x, y, p] of st) U.disc(c, w * x, h * y, w * 0.022, p === 1 ? '#7fd1ff' : '#ffd23f', 2);
  },
  create(api) {
    const U = TP.util;
    // 0..5 blue pits (bottom, left->right), 6 blue store (right), 7..12 red pits (top, right->left), 13 red store (left)
    const STORE = { 1: 6, 2: 13 };
    const pits = p => (p === 1 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);
    let s, turn, sow, endT, result, botT, extraT, capT, stones, msgP = 1;
    const COLS = ['#7fd1ff', '#ffd23f', '#9be34a', '#ff9aa8', '#d9c4ff', '#fff'];

    function play(st, i, p) {
      const a = st.slice(); let n = a[i]; a[i] = 0; let k = i;
      const trail = [];
      while (n > 0) { k = (k + 1) % 14; if (k === STORE[p === 1 ? 2 : 1]) continue; a[k]++; n--; trail.push(k); }
      let extra = k === STORE[p], cap = -1;
      if (!extra && pits(p).includes(k) && a[k] === 1 && a[12 - k] > 0) { cap = 12 - k; a[STORE[p]] += a[cap] + 1; a[cap] = 0; a[k] = 0; }
      const over = pits(1).every(j => !a[j]) || pits(2).every(j => !a[j]);
      if (over) for (const q of [1, 2]) for (const j of pits(q)) { a[STORE[q]] += a[j]; a[j] = 0; }
      return { a, extra: extra && !over, cap, last: k, trail, over };
    }
    const legal = (st, p) => pits(p).filter(j => st[j] > 0);

    function search(st, p, depth, alpha, beta) {
      const ms = legal(st, p);
      if (!ms.length || depth === 0) return st[STORE[p]] - st[STORE[p === 1 ? 2 : 1]];
      let best = -Infinity;
      for (const m of ms) {
        const r = play(st, m, p);
        const v = r.over ? (r.a[STORE[p]] - r.a[STORE[p === 1 ? 2 : 1]]) * 100
          : r.extra ? search(r.a, p, depth - 1, alpha, beta) : -search(r.a, p === 1 ? 2 : 1, depth - 1, -beta, -alpha);
        if (v > best) best = v;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      return best;
    }
    function botPick() {
      const ms = legal(s, 2);
      if (api.diff === 0 && Math.random() < 0.5) return U.pick(ms);
      const depth = [2, 5, 8][api.diff];
      let best = -Infinity, pick = [];
      for (const m of ms) {
        const r = play(s, m, 2);
        const v = (r.over ? (r.a[13] - r.a[6]) * 100 : r.extra ? search(r.a, 2, depth - 1, -Infinity, Infinity) : -search(r.a, 1, depth - 1, -Infinity, Infinity)) + U.rand(0, api.diff === 2 ? 0.1 : 1.5);
        if (v > best) { best = v; pick = [m]; } else if (v === best) pick.push(m);
      }
      return U.pick(pick);
    }

    function reset() {
      s = new Array(14).fill(4); s[6] = 0; s[13] = 0;
      stones = []; // visual stones: per index, a list of {c, dx, dy}
      for (let i = 0; i < 14; i++) stones[i] = [];
      for (let i = 0; i < 14; i++) for (let k = 0; k < s[i]; k++) stones[i].push(newStone());
      turn = api.round % 2 === 0 ? 1 : 2; sow = null; endT = 0; botT = 0.8; extraT = 0; capT = 0;
      api.setTurn(turn); info();
    }
    function newStone() { const a = U.rand(0, Math.PI * 2), r = Math.sqrt(Math.random()); return { c: U.pick(COLS), dx: Math.cos(a) * r, dy: Math.sin(a) * r }; }
    function info() { api.setInfo(1, s[6]); api.setInfo(2, s[13]); }

    function choose(i) {
      if (sow || endT || !legal(s, turn).includes(i)) return;
      const r = play(s, i, turn);
      // animate stone by stone, then commit the result
      const hand = stones[i]; stones[i] = [];
      sow = { r, hand, k: 0, t: 0, from: i, p: turn };
      api.sfx('tap'); api.buzz(8);
    }

    function finishSow() {
      const { r, p } = sow; msgP = p;
      const g = geo();
      if (r.cap >= 0) {
        const moved = stones[r.cap].concat(stones[r.last]); stones[r.cap] = []; stones[r.last] = [];
        stones[STORE[p]].push(...moved.map(st => ({ ...st, ...newStone(), c: st.c })));
        const [x, y] = pos(g, r.cap); api.burst(x, y, TP.color(p), 16, 1); api.shake(4); api.sfx('score'); api.buzz(25); capT = 1.3;
      }
      if (r.over) for (const q of [1, 2]) for (const j of pits(q)) { stones[STORE[q]].push(...stones[j]); stones[j] = []; }
      s = r.a; sow = null; info();
      if (r.over) { result = s[6] > s[13] ? 1 : s[13] > s[6] ? 2 : 0; endT = 1.3; api.setTurn(0); return; }
      if (r.extra) { extraT = 1.3; const [x, y] = pos(g, STORE[p]); api.ripple(x, y, '#fff', g.pw); api.sfx('score'); }
      else turn = turn === 1 ? 2 : 1;
      botT = U.rand(0.55, 0.85); api.setTurn(0); api.setTurn(turn);
    }

    function update(dt) {
      extraT = Math.max(0, extraT - dt); capT = Math.max(0, capT - dt);
      if (sow) {
        sow.t += dt;
        while (sow.t > 0.13 && sow.k < sow.r.trail.length) {
          sow.t -= 0.13;
          const to = sow.r.trail[sow.k++];
          stones[to].push({ ...newStone(), c: sow.hand.length ? sow.hand.pop().c : U.pick(COLS) });
          api.sfx('wall');
        }
        if (sow.k >= sow.r.trail.length && sow.t > 0.25) finishSow();
        return;
      }
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, `${s[6]} : ${s[13]} stones`); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; choose(botPick()); } }
    }

    const geo = () => {
      const W = api.W, H = api.H, bw = Math.min(W * 0.96, 600), pw = bw / 8;
      const ph = Math.min(pw * 2.7, H * 0.21), bh = ph * 2 + pw * 0.5;
      return { W, H, bw, pw, ph, bh, x0: (W - bw) / 2, y0: H / 2 - bh / 2 };
    };
    function pos(g, i) {
      if (i === 6) return [g.x0 + g.bw - g.pw / 2, g.H / 2];
      if (i === 13) return [g.x0 + g.pw / 2, g.H / 2];
      if (i < 6) return [g.x0 + (i + 1.5) * g.pw, g.H / 2 + g.ph / 2 + g.pw * 0.12];
      return [g.x0 + (12 - i + 1.5) * g.pw, g.H / 2 - g.ph / 2 - g.pw * 0.12];
    }

    function onDown(p) {
      if (api.bot && turn === 2) return;
      const g = geo();
      for (const i of pits(turn)) {
        const [x, y] = pos(g, i);
        if (Math.abs(p.x - x) < g.pw / 2 && Math.abs(p.y - y) < g.ph / 2 + 10) choose(i);
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      c.fillStyle = '#c8743c'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.14);
      c.strokeStyle = 'rgba(94,48,22,.18)'; c.lineWidth = 2;
      for (let y = 20; y < H; y += 26) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + 8, W * 0.7, y - 8, W, y + 4); c.stroke(); }
      U.box(c, g.x0, g.y0 + lw * 2.5, g.bw, g.bh, g.pw * 0.6, 'rgba(0,0,0,.25)', 0);
      U.box(c, g.x0, g.y0, g.bw, g.bh, g.pw * 0.6, '#8a4a22');
      if (!s) return;
      const human = !sow && !endT && !(api.bot && turn === 2);
      const live = human ? legal(s, turn) : [];
      for (let i = 0; i < 14; i++) {
        const [x, y] = pos(g, i), store = i === 6 || i === 13;
        const w = g.pw * 0.8, h = store ? g.bh - g.pw * 0.3 : g.ph * 0.86;
        const owner = i <= 6 ? 1 : 2;
        U.box(c, x - w / 2, y - h / 2, w, h, w * 0.45, '#5e3016', lw * 0.8);
        if (store) U.box(c, x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, w * 0.4, owner === 1 ? 'rgba(63,142,252,.25)' : 'rgba(255,93,115,.25)', 0);
        if (live.includes(i)) U.box(c, x - w / 2, y - h / 2, w, h, w * 0.45, null, 0), c.save(), c.lineWidth = lw * 1.1, c.strokeStyle = '#fff', c.globalAlpha = 0.65 + Math.sin(performance.now() / 200) * 0.25, c.stroke(), c.restore();
        // stones
        const sr = g.pw * 0.1;
        for (const st of stones[i]) U.disc(c, x + st.dx * (w / 2 - sr * 1.4), y + st.dy * (h / 2 - sr * 1.4), sr, st.c, lw * 0.45);
        // count label, outside the pit on the owner's side
        const n = stones[i].length;
        const flip = owner === 2 && api.pvp;
        const ly = store ? y + (owner === 1 ? 1 : -1) * (h / 2 + g.pw * 0.32) : y + (owner === 1 ? 1 : -1) * (h / 2 + g.pw * 0.28);
        if (store) U.text(c, String(n), x, ly, g.pw * 0.36, '#fff', flip);
        else U.text(c, String(n), x, ly, g.pw * 0.28, 'rgba(255,255,255,.85)', flip);
      }
      if (sow && sow.hand.length) {
        const nextTo = sow.r.trail[sow.k] ?? sow.r.last;
        const [x, y] = pos(g, nextTo);
        U.disc(c, x, y - g.pw * 0.55, g.pw * 0.22, TP.color(sow.p), lw * 0.7);
        U.text(c, String(sow.hand.length), x, y - g.pw * 0.55, g.pw * 0.22, '#fff');
      }
      const msg = extraT > 0 ? 'GO AGAIN!' : capT > 0 ? 'CAPTURE!' : '';
      if (msg) {
        const p = msgP, flip = p === 2 && api.pvp;
        const y = p === 1 ? g.y0 + g.bh + (H - g.y0 - g.bh) * 0.35 : g.y0 * 0.65;
        U.pill(c, msg, W / 2, y, U.clamp(g.pw * 0.3, 12, 17), TP.INK, '#fff', flip);
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, geo().bh / 2 + 30); }, onDown };
  },
});
