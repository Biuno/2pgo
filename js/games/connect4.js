TP.register({
  id: 'connect4', name: '4 in a Row', color: '#ffb340', target: 2, realtime: false, pointDelay: 1.4,
  how: 'Drop discs. Connect four in any line.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.13, x0 = w / 2 - s * 3, y0 = h / 2 - s * 2.5;
    const pat = ['......', '......', '..2...', '.21...', '1121..'];
    U.box(c, x0 - 10, y0 - 10, s * 6 + 20, s * 5 + 20, 18, '#3b3350', 0);
    for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) { const v = pat[r][q]; if (v !== '.') U.disc(c, x0 + (q + 0.5) * s, y0 + (r + 0.5) * s, s * 0.4, v === '1' ? TP.P1 : TP.P2, 0); }
    c.beginPath(); U.rr(c, x0 - 10, y0 - 10, s * 6 + 20, s * 5 + 20, 18);
    for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) { const x = x0 + (q + 0.5) * s, y = y0 + (r + 0.5) * s; c.moveTo(x + s * 0.4, y); c.arc(x, y, s * 0.4, 0, 7, true); }
    c.fillStyle = '#ffb340'; c.fill('evenodd'); c.lineWidth = 6; c.strokeStyle = TP.INK; c.stroke();
  },
  create(api) {
    const U = TP.util;
    const C = 7, R = 6;
    let g, turn, drop, winCells, endT, result, botT, last;

    const at = (bd, c, r) => bd[c * R + r];
    function freeRow(bd, c) { for (let r = 0; r < R; r++) if (!bd[c * R + r]) return r; return -1; }
    function winAt(bd, c, r) {
      const p = at(bd, c, r);
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const cells = [[c, r]];
        for (const s of [1, -1]) {
          let cc = c + dc * s, rr = r + dr * s;
          while (cc >= 0 && cc < C && rr >= 0 && rr < R && at(bd, cc, rr) === p) { cells.push([cc, rr]); cc += dc * s; rr += dr * s; }
        }
        if (cells.length >= 4) return cells;
      }
      return null;
    }

    /* ---- bot: negamax with alpha-beta ---- */
    const ORDER = [3, 2, 4, 1, 5, 0, 6];
    function evalWindow(a, b, c2, d, p) {
      const o = p === 1 ? 2 : 1; let mine = 0, theirs = 0, empty = 0;
      for (const v of [a, b, c2, d]) { if (v === p) mine++; else if (v === o) theirs++; else empty++; }
      if (mine === 4) return 1000;
      if (mine === 3 && empty === 1) return 6;
      if (mine === 2 && empty === 2) return 2;
      if (theirs === 3 && empty === 1) return -5;
      return 0;
    }
    function heuristic(bd, p) {
      let s = 0;
      for (let r = 0; r < R; r++) s += (at(bd, 3, r) === p ? 3 : at(bd, 3, r) ? -3 : 0);
      for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) {
        if (c + 3 < C) s += evalWindow(at(bd, c, r), at(bd, c + 1, r), at(bd, c + 2, r), at(bd, c + 3, r), p);
        if (r + 3 < R) s += evalWindow(at(bd, c, r), at(bd, c, r + 1), at(bd, c, r + 2), at(bd, c, r + 3), p);
        if (c + 3 < C && r + 3 < R) s += evalWindow(at(bd, c, r), at(bd, c + 1, r + 1), at(bd, c + 2, r + 2), at(bd, c + 3, r + 3), p);
        if (c + 3 < C && r - 3 >= 0) s += evalWindow(at(bd, c, r), at(bd, c + 1, r - 1), at(bd, c + 2, r - 2), at(bd, c + 3, r - 3), p);
      }
      return s;
    }
    function negamax(bd, depth, alpha, beta, p) {
      let any = false;
      for (const c of ORDER) {
        const r = freeRow(bd, c); if (r < 0) continue; any = true;
        bd[c * R + r] = p; const w = winAt(bd, c, r); bd[c * R + r] = 0;
        if (w) return 100000 + depth;
      }
      if (!any) return 0;
      if (depth === 0) return heuristic(bd, p);
      let best = -Infinity;
      for (const c of ORDER) {
        const r = freeRow(bd, c); if (r < 0) continue;
        bd[c * R + r] = p;
        const v = -negamax(bd, depth - 1, -beta, -alpha, p === 1 ? 2 : 1);
        bd[c * R + r] = 0;
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    function botMove() {
      const legal = ORDER.filter(c => freeRow(g, c) >= 0);
      if (Math.random() < [0.35, 0.08, 0][api.diff]) return play(U.pick(legal));
      const depth = [2, 4, 7][api.diff];
      let best = -Infinity, choice = [];
      const bd = g.slice();
      for (const c of legal) {
        const r = freeRow(bd, c);
        bd[c * R + r] = 2;
        const v = winAt(bd, c, r) ? 1e6 : -negamax(bd, depth - 1, -Infinity, Infinity, 1);
        bd[c * R + r] = 0;
        if (v > best) { best = v; choice = [c]; } else if (v === best) choice.push(c);
      }
      play(U.pick(choice));
    }

    function reset() {
      g = new Uint8Array(C * R); drop = null; winCells = null; endT = 0; last = null;
      turn = api.round % 2 === 0 ? 1 : 2; botT = 0.6;
      api.setTurn(turn);
    }

    function play(c) {
      if (drop || endT) return;
      const r = freeRow(g, c); if (r < 0) return;
      drop = { c, r, p: turn, y: R + 0.5, v: 0 };
      api.setTurn(0);
    }

    function land() {
      const { c, r, p } = drop; drop = null;
      g[c * R + r] = p; last = [c, r]; api.sfx('place'); api.shake(2.5); api.buzz(10);
      const w = winAt(g, c, r);
      if (w) {
        winCells = w; result = p; endT = 1.0;
        const q = geo(); for (const [wc, wr] of w) api.burst(q.x0 + (wc + 0.5) * q.cs, q.y0 + (R - wr - 0.5) * q.cs, '#fff', 8, 0.8);
        return;
      }
      if (g.every(v => v)) { result = 0; endT = 0.8; return; }
      turn = turn === 1 ? 2 : 1; botT = U.rand(0.3, 0.6);
      api.setTurn(turn);
    }

    function update(dt) {
      if (drop) {
        drop.v += dt * 40; drop.y -= drop.v * dt;
        if (drop.y <= drop.r) land();
        return;
      }
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) botMove(); }
    }

    const geo = () => {
      const W = api.W, H = api.H, cs = Math.min((W * 0.9) / C, (H * 0.62) / R, 80);
      const bw = cs * C, bh = cs * R;
      return { cs, x0: (W - bw) / 2, y0: (H - bh) / 2, bw, bh };
    };

    function onDown(p) {
      if (drop || endT || (api.bot && turn === 2)) return;
      const q = geo();
      const c = Math.floor((p.x - q.x0) / q.cs);
      if (c >= 0 && c < C) play(c);
    }

    function piece(c, x, y, r, p) {
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
      g.addColorStop(0, TP.light(p)); g.addColorStop(0.55, TP.color(p)); g.addColorStop(1, TP.dark(p));
      U.disc(c, x, y, r, g);
      U.ring(c, x, y, r * 0.64, TP.lw * 0.9, 'rgba(0,0,0,.18)');
      U.ring(c, x, y, r * 0.58, TP.lw * 0.5, 'rgba(255,255,255,.3)');
      c.beginPath(); c.ellipse(x - r * 0.28, y - r * 0.42, r * 0.3, r * 0.13, -0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
    }

    function draw(c) {
      const W = api.W, H = api.H, q = geo(), lw = TP.lw;
      // playroom: dotted wall and a wooden floor under the board
      const wall = c.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#fff1dc'); wall.addColorStop(1, '#f5d9b8');
      c.fillStyle = wall; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(224,150,42,.18)';
      for (let y = 20, i = 0; y < H; y += 44, i++) for (let x = (i % 2) * 22 + 10; x < W; x += 44) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
      const fy = q.y0 + q.bh + q.cs * 0.22 + q.cs * 0.3;
      U.box(c, -lw, fy, W + lw * 2, H, 0, '#c98a4e', lw);
      for (let x = 0, i = 0; x < W; x += W / 6, i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.06)'; c.fillRect(x, fy + lw / 2, W / 6, H); }
      c.save(); c.globalAlpha = 0.3; c.beginPath(); c.ellipse(W / 2, fy + q.cs * 0.25, q.bw * 0.6, q.cs * 0.25, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
      U.halves(c, W, H, 0.07);
      const cx = col => q.x0 + (col + 0.5) * q.cs, cy = row => q.y0 + (R - row - 0.5) * q.cs;
      const pad = q.cs * 0.22, hr = q.cs * 0.39;
      // back panel (seen through holes)
      U.box(c, q.x0 - pad, q.y0 - pad, q.bw + pad * 2, q.bh + pad * 2, q.cs * 0.35, '#3b3350', 0);
      if (drop) piece(c, cx(drop.c), cy(Math.min(drop.y, R + 0.3)), hr * 0.98, drop.p);
      if (!g) return;
      for (let col = 0; col < C; col++) for (let row = 0; row < R; row++) {
        const v = g[col * R + row]; if (v) piece(c, cx(col), cy(row), hr * 0.98, v);
      }
      // front board with holes
      c.save();
      c.beginPath();
      U.rr(c, q.x0 - pad, q.y0 - pad, q.bw + pad * 2, q.bh + pad * 2, q.cs * 0.35);
      for (let col = 0; col < C; col++) for (let row = 0; row < R; row++) { c.moveTo(cx(col) + hr, cy(row)); c.arc(cx(col), cy(row), hr, 0, Math.PI * 2, true); }
      c.fillStyle = '#ffb340'; c.fill('evenodd');
      c.lineWidth = lw; c.strokeStyle = TP.INK; c.lineJoin = 'round'; c.stroke();
      c.restore();
      // bevel: highlight along the top, inner shadow in each hole
      U.box(c, q.x0 - pad + lw * 1.5, q.y0 - pad + lw * 1.5, q.bw + pad * 2 - lw * 3, pad * 0.35, pad * 0.2, 'rgba(255,255,255,.35)', 0);
      for (let col = 0; col < C; col++) for (let row = 0; row < R; row++) { c.beginPath(); c.arc(cx(col), cy(row), hr, Math.PI * 0.95, Math.PI * 1.95); c.lineWidth = lw * 1.2; c.strokeStyle = 'rgba(120,60,0,.35)'; c.stroke(); c.beginPath(); c.arc(cx(col), cy(row), hr + lw * 0.4, Math.PI * 0.05, Math.PI * 0.95); c.lineWidth = lw * 0.8; c.strokeStyle = 'rgba(255,255,255,.4)'; c.stroke(); }
      // feet
      U.box(c, q.x0 - pad * 0.2, q.y0 + q.bh + pad - lw, pad * 1.6, pad * 1.4, pad * 0.4, '#e0962a');
      U.box(c, q.x0 + q.bw - pad * 1.4, q.y0 + q.bh + pad - lw, pad * 1.6, pad * 1.4, pad * 0.4, '#e0962a');
      if (last && !winCells) U.disc(c, cx(last[0]), cy(last[1]), q.cs * 0.08, '#fff', lw * 0.6);
      if (winCells) {
        const t = 1 + Math.sin((1 - endT) * 14) * 0.08;
        for (const [col, row] of winCells) { U.disc(c, cx(col), cy(row), q.cs * 0.16 * t, '#fff'); }
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, geo().bh / 2 + 40); }, onDown };
  },
});
