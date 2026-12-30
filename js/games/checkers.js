TP.register({
  id: 'checkers', name: 'Checkers', color: '#e8b46a', target: 1, realtime: false, pointDelay: 2,
  how: 'Jump to capture. Captures are compulsory. Reach the far side for a king.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.18, x0 = w / 2 - s * 2, y0 = h / 2 - s * 2;
    U.box(c, x0 - 10, y0 - 10, s * 4 + 20, s * 4 + 20, 18, '#f6e2bd');
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) if ((r + q) % 2) { c.fillStyle = '#b27a45'; c.fillRect(x0 + q * s, y0 + r * s, s, s); }
    const pc = (q, r, p, k) => { U.disc(c, x0 + (q + 0.5) * s, y0 + (r + 0.5) * s, s * 0.4, TP.color(p), 5); U.ring(c, x0 + (q + 0.5) * s, y0 + (r + 0.5) * s, s * 0.24, 4, TP.dark(p)); if (k) U.disc(c, x0 + (q + 0.5) * s, y0 + (r + 0.5) * s, s * 0.14, '#ffd23f', 3); };
    pc(1, 0, 2); pc(3, 0, 2); pc(0, 3, 1); pc(2, 1, 1, true); pc(2, 3, 1);
  },
  create(api) {
    const U = TP.util, N = 8;
    let b, turn, sel, partial, anim, endT, result, botT, botQueue, quiet, lastTo;

    const own = v => (v ? ((v - 1) % 2) + 1 : 0);
    const king = v => v > 2;
    const other = p => (p === 1 ? 2 : 1);
    const dark = (x, y) => (x + y) % 2 === 1;

    function dirs(v) {
      const p = own(v), f = p === 1 ? -1 : 1;
      return king(v) ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[-1, f], [1, f]];
    }

    /** all legal moves for p: [{ path:[sq...], caps:[sq...] }]; jumps are compulsory */
    function moves(bd, p) {
      const jumps = [], steps = [];
      for (let i = 0; i < N * N; i++) {
        if (own(bd[i]) !== p) continue;
        const x = i % N, y = (i / N) | 0;
        // jump sequences (DFS)
        const dfs = (bd2, sq, v, path, caps) => {
          const sx = sq % N, sy = (sq / N) | 0;
          let any = false;
          for (const [dx, dy] of dirs(v)) {
            const mx = sx + dx, my = sy + dy, tx = sx + dx * 2, ty = sy + dy * 2;
            if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
            const m = my * N + mx, t = ty * N + tx;
            if (own(bd2[m]) !== other(p) || bd2[t]) continue;
            any = true;
            const nb = bd2.slice(); nb[t] = v; nb[sq] = 0; nb[m] = 0;
            const crowned = !king(v) && (ty === 0 || ty === N - 1);
            if (crowned) jumps.push({ path: [...path, t], caps: [...caps, m] });
            else dfs(nb, t, v, [...path, t], [...caps, m]);
          }
          if (!any && path.length) jumps.push({ path, caps });
        };
        dfs(bd, i, bd[i], [], []);
        jumps.forEach(j => { if (j.from === undefined) j.from = i; });
        if (!jumps.length) {
          for (const [dx, dy] of dirs(bd[i])) {
            const tx = x + dx, ty = y + dy;
            if (tx >= 0 && ty >= 0 && tx < N && ty < N && !bd[ty * N + tx]) steps.push({ from: i, path: [ty * N + tx], caps: [] });
          }
        }
      }
      return jumps.length ? jumps : steps;
    }
    function apply(bd, m) {
      const nb = bd.slice(); let v = nb[m.from]; nb[m.from] = 0;
      for (const c of m.caps) nb[c] = 0;
      const to = m.path[m.path.length - 1], ty = (to / N) | 0;
      if (!king(v) && ((own(v) === 1 && ty === 0) || (own(v) === 2 && ty === N - 1))) v += 2;
      nb[to] = v; return nb;
    }
    function evaluate(bd, p) {
      let s = 0;
      for (let i = 0; i < N * N; i++) {
        const v = bd[i]; if (!v) continue;
        const y = (i / N) | 0, x = i % N;
        let val = king(v) ? 175 : 100 + (own(v) === 1 ? 7 - y : y) * 4;
        if (x === 0 || x === N - 1) val += 4;
        if (!king(v) && ((own(v) === 1 && y === N - 1) || (own(v) === 2 && y === 0))) val += 6; // back row guard
        s += own(v) === p ? val : -val;
      }
      return s;
    }
    function search(bd, p, depth, alpha, beta) {
      const ms = moves(bd, p);
      if (!ms.length) return -10000 - depth;
      if (depth <= 0) return evaluate(bd, p);
      let best = -Infinity;
      for (const m of ms) {
        const v = -search(apply(bd, m), other(p), depth - 1 + (m.caps.length && depth === 1 ? 1 : 0), -beta, -alpha);
        if (v > best) best = v;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      return best;
    }
    function botPlan() {
      const ms = moves(b, 2);
      if (!ms.length) return null;
      if (api.diff === 0 && Math.random() < 0.45) return U.pick(ms);
      const depth = [2, 4, 6][api.diff];
      let best = -Infinity, pick = [];
      for (const m of ms) {
        const v = -search(apply(b, m), 1, depth - 1, -Infinity, Infinity) + U.rand(0, api.diff === 2 ? 1 : 12);
        if (v > best) { best = v; pick = [m]; } else if (Math.abs(v - best) < 0.01) pick.push(m);
      }
      return U.pick(pick);
    }

    function reset() {
      b = new Uint8Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (dark(x, y)) { if (y < 3) b[y * N + x] = 2; else if (y > 4) b[y * N + x] = 1; }
      turn = api.round % 2 === 0 ? 1 : 2; sel = -1; partial = null; anim = []; endT = 0; botT = 0.8; botQueue = null; quiet = 0; lastTo = -1;
      api.setTurn(turn); info();
    }
    const count = p => { let n = 0; for (const v of b) if (own(v) === p) n++; return n; };
    function info() { api.setInfo(1, count(1)); api.setInfo(2, count(2)); }

    const geo = () => { const W = api.W, H = api.H, s = Math.min(W * 0.94, H * 0.62, 560); return { s, x0: (W - s) / 2, y0: (H - s) / 2, c: s / N }; };
    const ctr = (g, i) => [g.x0 + (i % N + 0.5) * g.c, g.y0 + (((i / N) | 0) + 0.5) * g.c];

    /** perform one hop of a move (from -> to, capturing cap if any) */
    function hop(from, to, cap) {
      const g = geo(); let v = b[from]; b[from] = 0;
      if (cap >= 0) {
        const [cx, cy] = ctr(g, cap);
        api.burst(cx, cy, TP.color(own(b[cap])), 14, 0.9); b[cap] = 0; api.shake(3); api.sfx('score'); api.buzz(20);
      } else api.sfx('place');
      const ty = (to / N) | 0;
      let crowned = false;
      if (!king(v) && ((own(v) === 1 && ty === 0) || (own(v) === 2 && ty === N - 1))) { v += 2; crowned = true; }
      b[to] = v; lastTo = to;
      anim.push({ to, from, t: 0 });
      if (crowned) { const [x, y] = ctr(g, to); api.burst(x, y, '#ffd23f', 18, 1); api.ripple(x, y, '#ffd23f', g.c); }
      info();
      return crowned;
    }

    function endTurn(captured) {
      quiet = captured ? 0 : quiet + 1;
      sel = -1; partial = null;
      const o = other(turn);
      if (!moves(b, o).length) { result = turn; endT = 1.2; api.setTurn(0); return; }
      if (quiet >= 60) { result = 0; endT = 1.2; api.setTurn(0); return; }
      turn = o; botT = U.rand(0.5, 0.8); api.setTurn(turn);
    }

    function legalFromSel() {
      // moves that start at the selected piece and match the hops made so far
      const ms = moves(b0(), turn);
      return ms.filter(m => m.from === (partial ? partial.from : sel) && (!partial || partial.path.every((s, k) => m.path[k] === s)));
    }
    // during a multi-jump the board has already changed; keep the board from the start of the move
    function b0() { return partial ? partial.board : b; }

    function tapSquare(i) {
      if (endT) return;
      if (partial) {
        const opts = legalFromSel();
        const k = partial.path.length;
        const m = opts.find(o => o.path[k] === i);
        if (!m) return;
        const from = k ? partial.path[k - 1] : partial.from;
        hop(from, i, m.caps[k]);
        partial.path.push(i);
        const still = opts.filter(o => o.path[k] === i && o.path.length > k + 1);
        if (!still.length) endTurn(m.caps.length > 0);
        return;
      }
      if (own(b[i]) === turn) {
        const ms = moves(b, turn).filter(m => m.from === i);
        if (ms.length) { sel = i; api.sfx('tap'); }
        else if (moves(b, turn).some(m => m.caps.length)) flashMust = 1.2;
        return;
      }
      if (sel >= 0) {
        const ms = moves(b, turn).filter(m => m.from === sel && m.path[0] === i);
        if (!ms.length) return;
        partial = { from: sel, path: [], board: b.slice() };
        tapSquare(i);
      }
    }
    let flashMust = 0;

    function update(dt) {
      for (const a of anim) a.t = Math.min(1, a.t + dt * 6);
      anim = anim.filter(a => a.t < 1);
      flashMust = Math.max(0, flashMust - dt);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, result ? `${count(1)} : ${count(2)} pieces` : 'No captures for 30 moves'); } return; }
      if (api.bot && turn === 2) {
        botT -= dt;
        if (botT > 0) return;
        if (!botQueue) {
          const m = botPlan(); if (!m) return;
          botQueue = { m, k: 0, from: m.from };
        }
        const { m } = botQueue, k = botQueue.k;
        hop(k ? m.path[k - 1] : m.from, m.path[k], m.caps.length ? m.caps[k] : -1);
        botQueue.k++;
        if (botQueue.k >= m.path.length) { botQueue = null; endTurn(m.caps.length > 0); }
        else botT = 0.32;
      }
    }

    function onDown(p) {
      if (api.bot && turn === 2) return;
      const g = geo();
      const cx = Math.floor((p.x - g.x0) / g.c), cy = Math.floor((p.y - g.y0) / g.c);
      if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
      tapSquare(cy * N + cx);
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      c.fillStyle = '#e8b46a'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      const pad = g.c * 0.25;
      U.box(c, g.x0 - pad, g.y0 - pad + lw * 2, g.s + pad * 2, g.s + pad * 2, g.c * 0.4, '#7a4f2a', 0);
      U.box(c, g.x0 - pad, g.y0 - pad, g.s + pad * 2, g.s + pad * 2, g.c * 0.4, '#9a6435');
      c.fillStyle = '#f6e2bd'; c.fillRect(g.x0, g.y0, g.s, g.s);
      c.fillStyle = '#b27a45';
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (dark(x, y)) c.fillRect(g.x0 + x * g.c, g.y0 + y * g.c, g.c, g.c);
      c.lineWidth = lw * 0.8; c.strokeStyle = TP.INK; c.strokeRect(g.x0, g.y0, g.s, g.s);
      if (!b) return;
      const human = !endT && !(api.bot && turn === 2);
      // hints
      if (human) {
        const ms = moves(b0(), turn);
        if (partial || sel >= 0) {
          const opts = legalFromSel(), k = partial ? partial.path.length : 0;
          for (const o of opts) { if (o.path[k] === undefined) continue; const [x, y] = ctr(g, o.path[k]); U.circle(c, x, y, g.c * 0.16, 'rgba(255,255,255,.75)'); U.ring(c, x, y, g.c * 0.16, lw * 0.6, TP.color(turn)); }
          const at = partial ? (partial.path.length ? partial.path[partial.path.length - 1] : partial.from) : sel;
          const [sx, sy] = ctr(g, at); U.ring(c, sx, sy, g.c * 0.47, lw * 1.2, '#fff');
        } else {
          const froms = new Set(ms.map(m => m.from));
          for (const f of froms) { const [x, y] = ctr(g, f); U.ring(c, x, y, g.c * 0.46, lw * 0.8, 'rgba(255,255,255,.7)'); }
        }
      }
      for (let i = 0; i < N * N; i++) {
        const v = b[i]; if (!v) continue;
        let [x, y] = ctr(g, i);
        const a = anim.find(q => q.to === i);
        if (a) { const [fx, fy] = ctr(g, a.from), e = U.ease(a.t); x = U.lerp(fx, x, e); y = U.lerp(fy, y, e) - Math.sin(e * Math.PI) * g.c * 0.25; }
        const p = own(v), r = g.c * 0.4;
        U.circle(c, x, y + lw * 1.4, r, 'rgba(0,0,0,.3)');
        U.disc(c, x, y, r, TP.color(p), lw * 0.9);
        U.ring(c, x, y, r * 0.62, lw * 0.8, TP.dark(p));
        if (king(v)) {
          c.beginPath(); const k = r * 0.45;
          c.moveTo(x - k, y + k * 0.5); c.lineTo(x - k, y - k * 0.4); c.lineTo(x - k * 0.5, y); c.lineTo(x, y - k * 0.7); c.lineTo(x + k * 0.5, y); c.lineTo(x + k, y - k * 0.4); c.lineTo(x + k, y + k * 0.5); c.closePath();
          U.ink(c, '#ffd23f', lw * 0.7);
        } else U.circle(c, x - r * 0.3, y - r * 0.32, r * 0.16, 'rgba(255,255,255,.4)');
      }
      if (lastTo >= 0 && !anim.length) { const [x, y] = ctr(g, lastTo); U.circle(c, x, y + g.c * 0.36, g.c * 0.05, '#fff'); }
      if (flashMust > 0) {
        const flip = turn === 2 && api.pvp;
        const y = turn === 1 ? g.y0 + g.s + pad + (H - g.y0 - g.s) * 0.3 : g.y0 - pad - g.y0 * 0.3;
        U.pill(c, 'YOU MUST CAPTURE', W / 2, y, U.clamp(g.c * 0.32, 12, 16), TP.INK, '#fff', flip);
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, geo().s / 2 + 16); }, onDown };
  },
});
