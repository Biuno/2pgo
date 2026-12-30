TP.register({
  id: 'dots', name: 'Dots & Boxes', color: '#fff1d0', target: 1, realtime: false, pointDelay: 1.6,
  how: 'Draw lines. Close a box to claim it and go again.',
  icon(c, w, h) {
    const U = TP.util, s = w * 0.24, x0 = w / 2 - s * 1.5, y0 = h / 2 - s * 1.5;
    U.box(c, x0 - 22, y0 - 22, s * 3 + 44, s * 3 + 44, 30, '#fff');
    U.box(c, x0 + 6, y0 + s + 6, s - 12, s - 12, 10, TP.light(1), 0);
    U.box(c, x0 + s + 6, y0 + 6, s - 12, s - 12, 10, TP.light(2), 0);
    const L = (a, b, d, e, p) => { U.line(c, x0 + a * s, y0 + b * s, x0 + d * s, y0 + e * s, 20, TP.INK); U.line(c, x0 + a * s, y0 + b * s, x0 + d * s, y0 + e * s, 11, TP.color(p)); };
    L(0, 1, 1, 1, 1); L(0, 2, 1, 2, 1); L(0, 1, 0, 2, 1); L(1, 1, 1, 2, 2);
    L(1, 0, 2, 0, 2); L(2, 0, 2, 1, 2); L(1, 0, 1, 1, 1); L(2, 2, 3, 2, 2); L(3, 1, 3, 2, 1);
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) U.circle(c, x0 + i * s, y0 + j * s, 8, TP.INK);
  },
  create(api) {
    const U = TP.util;
    const N = 5; // boxes per side
    // edges: horizontal h[r][c] r:0..N c:0..N-1 ; vertical v[r][c] r:0..N-1 c:0..N
    let st, turn, endT, result, botT, last, anim;

    const newState = () => ({ h: new Uint8Array((N + 1) * N), v: new Uint8Array(N * (N + 1)), box: new Uint8Array(N * N) });
    const clone = s => ({ h: s.h.slice(), v: s.v.slice(), box: s.box.slice() });
    const hi = (r, c) => r * N + c, vi = (r, c) => r * (N + 1) + c;
    const sides = (s, r, c) => (s.h[hi(r, c)] ? 1 : 0) + (s.h[hi(r + 1, c)] ? 1 : 0) + (s.v[vi(r, c)] ? 1 : 0) + (s.v[vi(r, c + 1)] ? 1 : 0);
    function boxesOf(e) {
      const out = [];
      if (e.t === 'h') { if (e.r > 0) out.push([e.r - 1, e.c]); if (e.r < N) out.push([e.r, e.c]); }
      else { if (e.c > 0) out.push([e.r, e.c - 1]); if (e.c < N) out.push([e.r, e.c]); }
      return out;
    }
    function freeEdges(s) {
      const out = [];
      for (let r = 0; r <= N; r++) for (let c = 0; c < N; c++) if (!s.h[hi(r, c)]) out.push({ t: 'h', r, c });
      for (let r = 0; r < N; r++) for (let c = 0; c <= N; c++) if (!s.v[vi(r, c)]) out.push({ t: 'v', r, c });
      return out;
    }
    function apply(s, e, p) {
      if (e.t === 'h') s.h[hi(e.r, e.c)] = p; else s.v[vi(e.r, e.c)] = p;
      let got = 0;
      for (const [r, c] of boxesOf(e)) if (!s.box[r * N + c] && sides(s, r, c) === 4) { s.box[r * N + c] = p; got++; }
      return got;
    }
    const completes = (s, e) => boxesOf(e).filter(([r, c]) => sides(s, r, c) === 3).length;
    const givesThird = (s, e) => boxesOf(e).some(([r, c]) => sides(s, r, c) === 2);

    function giveaway(s, e) {
      const t = clone(s); apply(t, e, 2); let n = 0;
      for (;;) {
        const take = freeEdges(t).find(x => completes(t, x) > 0);
        if (!take) break;
        n += apply(t, take, 1);
      }
      return n;
    }

    function botMove() {
      const free = freeEdges(st);
      const grab = free.filter(e => completes(st, e) > 0);
      if (grab.length && Math.random() < [0.6, 0.97, 1][api.diff]) return play(U.pick(grab));
      const safe = free.filter(e => !givesThird(st, e) && completes(st, e) === 0);
      if (api.diff > 0 && safe.length) return play(U.pick(safe));
      if (api.diff === 2) {
        let best = Infinity, ch = [];
        for (const e of free) { const g = giveaway(st, e); if (g < best) { best = g; ch = [e]; } else if (g === best) ch.push(e); }
        return play(U.pick(ch));
      }
      play(U.pick(free));
    }

    function reset() {
      st = newState(); endT = 0; last = null; anim = [];
      turn = api.round % 2 === 0 ? 1 : 2; botT = 0.6;
      api.setTurn(turn); info();
    }

    function count(p) { let n = 0; for (const b of st.box) if (b === p) n++; return n; }
    function info() { api.setInfo(1, count(1)); api.setInfo(2, count(2)); }

    function play(e) {
      if (endT) return;
      const got = apply(st, e, turn); last = e; api.sfx(got ? 'score' : 'place');
      if (got) {
        anim.push({ t: 0 }); api.buzz(15);
        const g = geo();
        for (const [r, c2] of boxesOf(e)) if (st.box[r * N + c2] === turn && sides(st, r, c2) === 4) api.burst(g.x0 + (c2 + 0.5) * g.c, g.y0 + (r + 0.5) * g.c, TP.color(turn), 12, 0.9);
      }
      info();
      if (!freeEdges(st).length) {
        const a = count(1), b = count(2);
        result = a > b ? 1 : b > a ? 2 : 0; endT = 0.8; api.setTurn(0); return;
      }
      if (!got) turn = turn === 1 ? 2 : 1;
      botT = U.rand(0.35, 0.6);
      api.setTurn(turn);
    }

    function update(dt) {
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, `${count(1)} – ${count(2)}`); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) botMove(); }
    }

    const geo = () => {
      const W = api.W, H = api.H, s = Math.min(W * 0.78, H * 0.58, 520);
      return { s, x0: (W - s) / 2, y0: (H - s) / 2, c: s / N };
    };

    function onDown(p) {
      if (endT || (api.bot && turn === 2)) return;
      const g = geo();
      let best = null, bd = g.c * 0.42;
      for (const e of freeEdges(st)) {
        const mx = g.x0 + (e.t === 'h' ? (e.c + 0.5) : e.c) * g.c;
        const my = g.y0 + (e.t === 'h' ? e.r : (e.r + 0.5)) * g.c;
        const d = U.dist(p.x, p.y, mx, my);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) play(best);
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      // wooden desk
      c.fillStyle = '#a8713f'; c.fillRect(0, 0, W, H);
      for (let y = 0, i = 0; y < H; y += 46, i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; c.fillRect(0, y, W, 46); c.strokeStyle = 'rgba(80,40,10,.18)'; c.lineWidth = 1.2; c.beginPath(); for (let x = 0; x <= W; x += 20) c.lineTo(x, y + 30 + Math.sin(x * 0.02 + i) * 5); c.stroke(); }
      U.halves(c, W, H, 0.07);
      if (!st) return;
      // notebook page with ruled lines, margin and spiral
      const pad = g.c * 0.55, px = g.x0 - pad, py = g.y0 - pad * 1.3, pw = g.s + pad * 2, ph = g.s + pad * 2.3;
      c.save(); c.translate(W / 2, H / 2); c.rotate(-0.015); c.translate(-W / 2, -H / 2);
      U.box(c, px + 4, py + 6, pw, ph, 10, 'rgba(0,0,0,.25)', 0);
      U.box(c, px, py, pw, ph, 10, '#fffdf4', lw);
      c.save(); U.rr(c, px, py, pw, ph, 10); c.clip();
      for (let y = py + g.c * 0.5; y < py + ph; y += g.c * 0.5) U.line(c, px, y, px + pw, y, 1, 'rgba(70,130,220,.18)', 'butt');
      U.line(c, px + pad * 0.45, py, px + pad * 0.45, py + ph, 1.5, 'rgba(255,93,115,.45)', 'butt');
      c.restore();
      for (let x = px + pw * 0.08; x < px + pw * 0.95; x += pw / 12) { U.circle(c, x, py + pad * 0.32, pad * 0.09, '#a8713f'); c.beginPath(); c.ellipse(x, py + pad * 0.1, pad * 0.07, pad * 0.25, 0, 0, 7); c.lineWidth = 2.5; c.strokeStyle = '#8a8f9e'; c.stroke(); }
      c.restore();
      const inset = g.c * 0.1;
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
        const o = st.box[r * N + q]; if (!o) continue;
        const bx = g.x0 + q * g.c + inset, by = g.y0 + r * g.c + inset, bw = g.c - inset * 2;
        U.box(c, bx, by, bw, bw, g.c * 0.08, TP.light(o), 0);
        c.save(); c.beginPath(); c.rect(bx, by, bw, bw); c.clip();
        c.strokeStyle = TP.color(o) + '66'; c.lineWidth = 2;
        for (let k = -bw; k < bw; k += 6) { c.beginPath(); c.moveTo(bx + k, by + bw); c.lineTo(bx + k + bw, by); c.stroke(); }
        c.restore();
        drawFace(c, g.x0 + (q + 0.5) * g.c, g.y0 + (r + 0.5) * g.c, g.c * 0.2, o);
      }
      const ew = Math.max(5, g.c * 0.12);
      const edge = (x1, y1, x2, y2, v, isLast) => {
        if (!v) { c.setLineDash([2, g.c * 0.12]); U.line(c, x1, y1, x2, y2, lw * 0.9, 'rgba(27,31,46,.18)'); c.setLineDash([]); return; }
        U.line(c, x1, y1, x2, y2, ew + lw * 1.6, TP.INK);
        U.line(c, x1, y1, x2, y2, ew, TP.color(v));
        if (isLast) U.line(c, x1, y1, x2, y2, ew * 0.3, 'rgba(255,255,255,.8)');
      };
      for (let r = 0; r <= N; r++) for (let q = 0; q < N; q++)
        edge(g.x0 + q * g.c, g.y0 + r * g.c, g.x0 + (q + 1) * g.c, g.y0 + r * g.c, st.h[hi(r, q)], last && last.t === 'h' && last.r === r && last.c === q);
      for (let r = 0; r < N; r++) for (let q = 0; q <= N; q++)
        edge(g.x0 + q * g.c, g.y0 + r * g.c, g.x0 + q * g.c, g.y0 + (r + 1) * g.c, st.v[vi(r, q)], last && last.t === 'v' && last.r === r && last.c === q);
      for (let r = 0; r <= N; r++) for (let q = 0; q <= N; q++) U.disc(c, g.x0 + q * g.c, g.y0 + r * g.c, Math.max(4, g.c * 0.085), TP.INK, 0);
    }

    function drawFace(c, x, y, r, p) {
      U.disc(c, x, y, r, TP.color(p), TP.lw * 0.7);
      for (const e of [-1, 1]) U.circle(c, x + e * r * 0.35, y - r * 0.1, r * 0.14, TP.INK);
      c.beginPath(); c.arc(x, y + r * 0.1, r * 0.4, 0.2 * Math.PI, 0.8 * Math.PI); c.lineWidth = r * 0.14; c.strokeStyle = TP.INK; c.lineCap = 'round'; c.stroke();
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, geo().s / 2 + 34); }, onDown };
  },
});
