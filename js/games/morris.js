TP.register({
  id: 'morris', name: "Nine Men's Morris", color: '#d9a066', target: 1, realtime: false, pointDelay: 1.6,
  how: 'Place, then move. Three in a line (a mill) takes an enemy piece. Leave them with two.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.7, x0 = (w - s) / 2, y0 = (h - s) / 2;
    U.box(c, x0 - 14, y0 - 14, s + 28, s + 28, 20, '#f3d7a6', 5);
    for (const k of [0, 1, 2]) { const o = k * s / 6; c.strokeStyle = '#8a5a2b'; c.lineWidth = 5; c.strokeRect(x0 + o, y0 + o, s - 2 * o, s - 2 * o); }
    U.line(c, w / 2, y0, w / 2, y0 + s / 3, 5, '#8a5a2b'); U.line(c, w / 2, y0 + s * 2 / 3, w / 2, y0 + s, 5, '#8a5a2b');
    U.line(c, x0, h / 2, x0 + s / 3, h / 2, 5, '#8a5a2b'); U.line(c, x0 + s * 2 / 3, h / 2, x0 + s, h / 2, 5, '#8a5a2b');
    for (const [x, y, p] of [[0, 0, 1], [3, 0, 1], [6, 0, 1], [1, 1, 2], [5, 5, 2], [6, 3, 2]]) U.disc(c, x0 + x * s / 6, y0 + y * s / 6, s * 0.075, p === 1 ? TP.P1 : TP.P2, 4);
  },
  create(api) {
    const U = TP.util;
    const PT = [[0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4], [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6]];
    const ADJ = [[1, 9], [0, 2, 4], [1, 14], [4, 10], [1, 3, 5, 7], [4, 13], [7, 11], [4, 6, 8], [7, 12], [0, 10, 21], [3, 9, 11, 18], [6, 10, 15], [8, 13, 17], [5, 12, 14, 20], [2, 13, 23], [11, 16], [15, 17, 19], [12, 16], [10, 19], [16, 18, 20, 22], [13, 19], [9, 22], [19, 21, 23], [14, 22]];
    const MILLS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23], [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23]];
    const MILLS_AT = PT.map((_, i) => MILLS.filter(m => m.includes(i)));
    let S, sel, removing, anim, endT, result, botT, flash, plies, lastMill;

    const opp = p => (p === 1 ? 2 : 1);
    const count = (s, p) => s.b.reduce((n, v) => n + (v === p), 0);
    const inMill = (b, i) => MILLS_AT[i].some(m => m.every(j => b[j] === b[i]));
    function removable(s, p) { // pieces of p that may be taken
      const all = []; for (let i = 0; i < 24; i++) if (s.b[i] === p) all.push(i);
      const free = all.filter(i => !inMill(s.b, i));
      return free.length ? free : all;
    }
    function steps(s, p) { // [from, to] pairs; from = -1 for placing
      const out = [];
      if (s.hand[p] > 0) { for (let i = 0; i < 24; i++) if (!s.b[i]) out.push([-1, i]); return out; }
      const fly = count(s, p) === 3;
      for (let i = 0; i < 24; i++) if (s.b[i] === p) {
        if (fly) { for (let j = 0; j < 24; j++) if (!s.b[j]) out.push([i, j]); }
        else for (const j of ADJ[i]) if (!s.b[j]) out.push([i, j]);
      }
      return out;
    }
    function applyStep(s, p, f, t) {
      const b = s.b.slice(), hand = { ...s.hand };
      if (f < 0) hand[p]--; else b[f] = 0;
      b[t] = p;
      return { b, hand };
    }
    const formsMill = (b, t) => MILLS_AT[t].some(m => m.every(j => b[j] === b[t]));
    function fullMoves(s, p) { // includes the removal when a mill is formed
      const out = [];
      for (const [f, t] of steps(s, p)) {
        const n = applyStep(s, p, f, t);
        if (formsMill(n.b, t)) for (const r of removable(n, opp(p))) { const b2 = n.b.slice(); b2[r] = 0; out.push({ f, t, r, s: { b: b2, hand: n.hand } }); }
        else out.push({ f, t, r: -1, s: n });
      }
      return out;
    }
    const lost = (s, p) => (s.hand[p] === 0 && count(s, p) < 3) || (s.hand[p] === 0 && steps(s, p).length === 0);

    function evaluate(s) { // from player 2's view
      let v = 0;
      for (const p of [1, 2]) {
        const sg = p === 2 ? 1 : -1, mat = count(s, p) + s.hand[p];
        v += sg * mat * 12;
        for (const m of MILLS) { let a = 0, e = 0; for (const j of m) { if (s.b[j] === p) a++; else if (!s.b[j]) e++; } if (a === 2 && e === 1) v += sg * 3; if (a === 3) v += sg * 2; }
        if (!s.hand[p] && count(s, p) > 3) v += sg * steps(s, p).length * 0.6;
      }
      return v;
    }
    function search(s, p, depth, a, bta) {
      if (lost(s, 1)) return { v: 1e4 + depth };
      if (lost(s, 2)) return { v: -1e4 - depth };
      if (depth === 0) return { v: evaluate(s) };
      const ms = fullMoves(s, p);
      ms.sort((x, y) => (y.r >= 0) - (x.r >= 0)); // captures first
      let best = { v: p === 2 ? -Infinity : Infinity, m: ms[0] };
      for (const m of ms) {
        const r = search(m.s, opp(p), depth - 1, a, bta);
        if (p === 2 ? r.v > best.v : r.v < best.v) best = { v: r.v, m };
        if (p === 2) a = Math.max(a, r.v); else bta = Math.min(bta, r.v);
        if (bta <= a) break;
      }
      return best;
    }

    function reset() {
      S = { b: Array(24).fill(0), hand: { 1: 9, 2: 9 } };
      sel = -1; removing = false; anim = []; endT = 0; result = 0; flash = 0; plies = 0; lastMill = null;
      turn = api.round % 2 === 0 ? 1 : 2; botT = 0.8; api.setTurn(turn);
    }
    let turn;

    function doStep(f, t) {
      const g = geo(), from = f < 0 ? handPos(turn, S.hand[turn] - 1) : pos(g, f);
      S = applyStep(S, turn, f, t);
      anim.push({ i: t, x: from[0], y: from[1], k: 0 }); sel = -1;
      api.sfx('place'); api.buzz(8);
      plies++;
      if (formsMill(S.b, t)) {
        lastMill = { m: MILLS_AT[t].find(m => m.every(j => S.b[j] === S.b[t])), k: 0, p: turn };
        removing = true; flash = 1; api.sfx('score'); api.buzz([20, 30, 20]);
        const [x, y] = pos(g, t); api.burst(x, y, TP.color(turn), 14, 0.9);
        if (api.bot && turn === 2) botT = 0.7;
        return;
      }
      endTurn();
    }
    function doRemove(r) {
      const g = geo(), [x, y] = pos(g, r);
      S.b[r] = 0; removing = false;
      api.burst(x, y, TP.color(opp(turn)), 18, 1); api.shake(4); api.sfx('bad');
      endTurn();
    }
    function endTurn() {
      const o = opp(turn);
      if (lost(S, o)) { result = turn; endT = 1.4; api.setTurn(0); return; }
      if (plies > 160) { result = 0; endT = 1.2; api.setTurn(0); return; }
      turn = o; api.setTurn(turn); botT = U.rand(0.5, 0.8);
    }

    let botMove = null;
    function botPlay() {
      if (removing) {
        const cand = removable(S, 1);
        // the search already chose which piece to take along with the move
        const r = botMove && botMove.r >= 0 && cand.includes(botMove.r) ? botMove.r : U.pick(cand);
        botMove = null; doRemove(r); return;
      }
      const ms = fullMoves(S, 2);
      let m;
      if (api.diff === 0 && Math.random() < 0.45) m = U.pick(ms);
      else {
        const base = [1, 3, 4][api.diff], d = ms.length > 40 ? Math.min(base, 3) : ms.length < 10 ? base + 1 : base;
        m = search(S, 2, d, -Infinity, Infinity).m;
      }
      botMove = m; doStep(m.f, m.t);
    }

    const geo = () => { const W = api.W, H = api.H, s = Math.min(W * 0.74, H * 0.48, 560); return { W, H, s, x0: (W - s) / 2, y0: (H - s) / 2, u: s / 6, r: s * 0.052 }; };
    const pos = (g, i) => [g.x0 + PT[i][0] * g.u, g.y0 + PT[i][1] * g.u];
    function handPos(p, k) {
      const g = geo(), sp = g.r * 2.3, x = g.W / 2 + (k - 4) * sp;
      return [p === 1 ? x : g.W - x, p === 1 ? g.y0 + g.s + g.r * 4.2 : g.y0 - g.r * 4.2];
    }

    function update(dt) {
      for (const a of anim) a.k = Math.min(1, a.k + dt * 5);
      anim = anim.filter(a => a.k < 1);
      flash = Math.max(0, flash - dt * 2); if (lastMill) lastMill.k += dt;
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, result ? `${count(S, 1)} : ${count(S, 2)} pieces` : 'Draw'); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; botPlay(); } }
    }

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      if (api.pvp && p.side !== turn) return;
      const g = geo();
      let hit = -1, bd = g.u * 0.55;
      for (let i = 0; i < 24; i++) { const [x, y] = pos(g, i), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; hit = i; } }
      if (hit < 0) { sel = -1; return; }
      if (removing) { if (removable(S, opp(turn)).includes(hit)) doRemove(hit); else api.sfx('wall'); return; }
      const legal = steps(S, turn);
      if (S.hand[turn] > 0) { if (!S.b[hit]) doStep(-1, hit); return; }
      if (S.b[hit] === turn) { sel = legal.some(([f]) => f === hit) ? hit : -1; if (sel < 0) api.sfx('wall'); else api.sfx('tick'); return; }
      if (sel >= 0 && legal.some(([f, t]) => f === sel && t === hit)) doStep(sel, hit);
    }

    function draw(c) {
      const g = geo(), W = g.W, H = g.H, lw = TP.lw;
      const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#5b3a22'); bg.addColorStop(1, '#3e2716'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.08);
      const pad = g.u * 0.6;
      U.box(c, g.x0 - pad, g.y0 - pad + lw * 2, g.s + pad * 2, g.s + pad * 2, g.u * 0.4, 'rgba(0,0,0,.35)', 0);
      const wood = c.createLinearGradient(g.x0, g.y0, g.x0 + g.s, g.y0 + g.s); wood.addColorStop(0, '#f6dcaa'); wood.addColorStop(1, '#e8c487');
      U.box(c, g.x0 - pad, g.y0 - pad, g.s + pad * 2, g.s + pad * 2, g.u * 0.4, wood, lw);
      c.strokeStyle = 'rgba(140,90,40,.12)'; c.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = g.y0 - pad + (i + 0.5) * (g.s + pad * 2) / 9; c.beginPath(); c.moveTo(g.x0 - pad + 8, y); c.bezierCurveTo(g.x0 + g.s * 0.3, y + 6, g.x0 + g.s * 0.7, y - 6, g.x0 + g.s + pad - 8, y); c.stroke(); }
      const line = (a, b2) => { const [x1, y1] = pos(g, a), [x2, y2] = pos(g, b2); U.line(c, x1, y1, x2, y2, lw * 1.3, '#8a5a2b'); };
      for (let i = 0; i < 24; i++) for (const j of ADJ[i]) if (j > i) line(i, j);
      if (!S) return;
      if (lastMill && lastMill.k < 1.2) { const [a, , z] = lastMill.m, [x1, y1] = pos(g, a), [x2, y2] = pos(g, z); c.save(); c.globalAlpha = Math.min(1, (1.2 - lastMill.k) * 2); U.line(c, x1, y1, x2, y2, g.r * 1.4, TP.color(lastMill.p) + '88'); c.restore(); }
      const legal = !endT && !(api.bot && turn === 2) ? steps(S, turn) : [];
      const targets = new Set(removing ? [] : S.hand[turn] > 0 ? [] : legal.filter(([f]) => f === sel).map(([, t]) => t));
      for (let i = 0; i < 24; i++) {
        const [x, y] = pos(g, i);
        if (!S.b[i]) { U.circle(c, x, y, g.r * 0.32, '#8a5a2b'); if (targets.has(i)) { U.circle(c, x, y, g.r * 0.6, TP.color(turn) + 'aa'); } else if (S.hand[turn] > 0 && legal.length && !removing) U.ring(c, x, y, g.r * 0.55, 1.5, 'rgba(138,90,43,.35)'); }
      }
      const rem = removing && !(api.bot && turn === 2) ? new Set(removable(S, opp(turn))) : new Set();
      const t = performance.now() / 1000;
      for (let i = 0; i < 24; i++) {
        if (!S.b[i]) continue;
        let [x, y] = pos(g, i);
        const a = anim.find(q => q.i === i); if (a) { const k = U.ease(a.k); x = U.lerp(a.x, x, k); y = U.lerp(a.y, y, k) - Math.sin(k * Math.PI) * g.r * 1.2; }
        const lift = i === sel ? g.r * 0.25 : 0;
        if (i === sel) U.ring(c, x, y, g.r * 1.45, 3, '#fff');
        TP.drawPiece(c, x, y - lift, g.r, TP.color(S.b[i]), lw);
        if (rem.has(i)) { const k = 1 + Math.sin(t * 7) * 0.1; U.ring(c, x, y, g.r * 1.4 * k, 3, '#ff4d5e'); U.text(c, '×', x, y, g.r * 1.2, '#fff'); }
      }
      // pieces in hand
      for (const p of [1, 2]) for (let k = 0; k < S.hand[p]; k++) { const [x, y] = handPos(p, k); TP.drawPiece(c, x, y, g.r * 0.72, TP.color(p), lw * 0.7); }
      if (flash) { c.fillStyle = `rgba(255,255,255,${flash * 0.12})`; c.fillRect(0, 0, W, H); }
      const fs = U.clamp(W * 0.034, 11, 14), fl = api.pvp && turn === 2;
      if (!endT && !(api.bot && turn === 2)) {
        const y = turn === 1 || !api.pvp ? g.y0 + g.s + g.r * 7.2 : g.y0 - g.r * 7.2;
        const txt = removing ? 'MILL! TAP A PIECE TO TAKE' : S.hand[turn] > 0 ? `PLACE A PIECE · ${S.hand[turn]} LEFT` : count(S, turn) === 3 ? 'THREE LEFT: YOU CAN FLY' : sel < 0 ? 'PICK A PIECE TO MOVE' : 'TAP WHERE IT GOES';
        U.pill(c, txt, W / 2, y, fs, removing ? '#ff4d5e' : 'rgba(0,0,0,.5)', '#fff', fl, W * 0.9);
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, geo().s / 2 + 74, { x: 0.14, nomug: true }); }, onDown, get _s() { return { S, turn, removing }; } };
  },
});

TP.drawPiece = function (c, x, y, r, col, lw) {
  const U = TP.util;
  U.circle(c, x, y + lw * 1.4, r, 'rgba(0,0,0,.3)');
  U.disc(c, x, y, r, col, lw);
  U.ring(c, x, y, r * 0.62, Math.max(1.5, r * 0.12), 'rgba(255,255,255,.35)');
  U.circle(c, x - r * 0.32, y - r * 0.36, r * 0.18, 'rgba(255,255,255,.55)');
};
