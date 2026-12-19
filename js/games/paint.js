TP.register({
  isNew: true,
  id: 'paint', name: 'Paint Fight', color: '#a78bfa', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Drag on your side to roll. Cover the floor in your colour. Most paint after 30 s wins.',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#f3eee6'; c.fillRect(0, 0, w, h);
    const blob = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); for (let i = 0; i < 7; i++) { const a = i * 0.9; c.beginPath(); c.arc(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, r * 0.22, 0, 7); c.fill(); } };
    blob(w * 0.3, h * 0.68, w * 0.26, TP.P1); blob(w * 0.72, h * 0.3, w * 0.24, TP.P2);
    c.lineCap = 'round'; c.lineWidth = w * 0.16; c.strokeStyle = TP.P1; c.beginPath(); c.moveTo(w * 0.3, h * 0.68); c.quadraticCurveTo(w * 0.1, h * 0.3, w * 0.42, h * 0.25); c.stroke();
    TP.drawPainter(c, w * 0.42, h * 0.25, w * 0.11, TP.P1, -0.4, 4);
    TP.drawPainter(c, w * 0.72, h * 0.3, w * 0.11, TP.P2, 2.2, 4);
  },
  create(api) {
    const U = TP.util, TIME = 30;
    let P, grid, cols, rows, cs, cnt, timeLeft, endT, ctrl, pcan, pctx, items, itemT, pops, botS, splats;

    const A = () => { const W = api.W, H = api.H; return { x0: 10, x1: W - 10, y0: api.inset.t + H * 0.075, y1: H - api.inset.b - H * 0.075 }; };

    function reset() {
      const W = api.W, H = api.H, a = A();
      cs = Math.max(8, Math.round(W / 24));
      cols = Math.floor((a.x1 - a.x0) / cs); rows = Math.floor((a.y1 - a.y0) / cs);
      grid = new Uint8Array(cols * rows); cnt = { 1: 0, 2: 0 };
      const R = cs * 1.15;
      P = {
        1: { p: 1, x: W / 2, y: a.y1 - R * 3, a: -Math.PI / 2, vx: 0, vy: 0, R, spd: 0, boost: 0, big: 0, wob: 0 },
        2: { p: 2, x: W / 2, y: a.y0 + R * 3, a: Math.PI / 2, vx: 0, vy: 0, R, spd: 0, boost: 0, big: 0, wob: 0 },
      };
      timeLeft = TIME; endT = 0; ctrl = {}; items = []; itemT = 3; pops = []; splats = [];
      botS = { t: 0, tx: W / 2, ty: H / 2 };
      if (typeof document !== 'undefined') {
        pcan = document.createElement('canvas'); pcan.width = Math.ceil(W * 2); pcan.height = Math.ceil(H * 2);
        pctx = pcan.getContext('2d'); pctx.scale(2, 2);
      }
    }

    // paint a disc: colour the cells under it and draw it on the paint layer
    function paint(p, x, y, r, drops) {
      const a = A(), c0 = Math.max(0, Math.floor((x - r - a.x0) / cs)), c1 = Math.min(cols - 1, Math.floor((x + r - a.x0) / cs));
      const r0 = Math.max(0, Math.floor((y - r - a.y0) / cs)), r1 = Math.min(rows - 1, Math.floor((y + r - a.y0) / cs));
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
        const cx = a.x0 + (i + 0.5) * cs, cy = a.y0 + (j + 0.5) * cs;
        if ((cx - x) * (cx - x) + (cy - y) * (cy - y) > r * r) continue;
        const k = j * cols + i, o = grid[k];
        if (o !== p) { if (o) cnt[o]--; grid[k] = p; cnt[p]++; }
      }
      if (pctx) {
        pctx.fillStyle = TP.color(p);
        pctx.beginPath(); pctx.arc(x, y, r, 0, 7); pctx.fill();
        for (let i = 0; i < (drops || 0); i++) {
          const an = Math.random() * 7, d = r * U.rand(1.0, 1.5), rr = r * U.rand(0.1, 0.25);
          pctx.beginPath(); pctx.arc(x + Math.cos(an) * d, y + Math.sin(an) * d, rr, 0, 7); pctx.fill();
        }
      }
    }
    function splat(p, x, y, r) {
      paint(p, x, y, r, 14);
      for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2 + Math.random() * 0.5; paint(p, x + Math.cos(an) * r * 1.1, y + Math.sin(an) * r * 1.1, r * 0.35, 2); }
      splats.push({ x, y, r, t: 0, p });
      api.burst(x, y, TP.color(p), 22, 1.2, 1.2); api.shake(5); api.sfx('hit'); api.buzz(30);
    }

    /* controls: a floating stick under the finger, or keys */
    function onDown(p) { const s = api.bot ? 1 : p.side; ctrl[p.id] = { s, bx: p.x, by: p.y, x: p.x, y: p.y }; }
    function onMove(p) { const k = ctrl[p.id]; if (k) { k.x = p.x; k.y = p.y; } }
    function onUp(p) { delete ctrl[p.id]; }
    function input(s) {
      for (const k of Object.values(ctrl)) if (k.s === s) {
        const dx = k.x - k.bx, dy = k.y - k.by, len = Math.hypot(dx, dy), max = cs * 3;
        if (len > max) { k.bx = k.x - dx / len * max; k.by = k.y - dy / len * max; }
        if (len < 6) return null;
        return { a: Math.atan2(dy, dx), th: U.clamp(len / (cs * 1.6), 0, 1) };
      }
      const K = api.keys, set = s === 1 ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['w', 's', 'a', 'd'];
      let dx = 0, dy = 0;
      if (K.has(set[0])) dy--; if (K.has(set[1])) dy++; if (K.has(set[2])) dx--; if (K.has(set[3])) dx++;
      if (s === 1 && api.bot) { if (K.has('w')) dy--; if (K.has('s')) dy++; if (K.has('a')) dx--; if (K.has('d')) dx++; }
      return dx || dy ? { a: Math.atan2(dy, dx), th: 1 } : null;
    }

    function botInput(dt) {
      const me = P[2], d = api.diff, a = A();
      botS.t -= dt;
      if (botS.t <= 0) {
        botS.t = [0.7, 0.4, 0.22][d];
        let best = null;
        for (const it of items) { const dd = Math.hypot(it.x - me.x, it.y - me.y); if (dd < api.W * [0.25, 0.4, 0.6][d]) { best = { x: it.x, y: it.y, s: 99 }; } }
        if (!best) for (let n = 0; n < 30; n++) {
          const i = U.randi(0, cols - 1), j = U.randi(0, rows - 1), o = grid[j * cols + i];
          const x = a.x0 + (i + 0.5) * cs, y = a.y0 + (j + 0.5) * cs, dd = Math.hypot(x - me.x, y - me.y);
          // count what can be gained around that spot
          let gain = 0; for (let jj = -2; jj <= 2; jj++) for (let ii = -2; ii <= 2; ii++) { const q = grid[U.clamp(j + jj, 0, rows - 1) * cols + U.clamp(i + ii, 0, cols - 1)]; gain += q === 2 ? 0 : q === 1 ? 1.4 : 1; }
          const sc = gain - dd / cs * 0.35 + (o === 2 ? -3 : 0);
          if (!best || sc > best.s) best = { x, y, s: sc };
        }
        botS.tx = best.x; botS.ty = best.y;
      }
      const an = Math.atan2(botS.ty - me.y, botS.tx - me.x) + Math.sin(performance.now() / 500) * [0.5, 0.25, 0.08][d];
      return { a: an, th: [0.82, 0.93, 1][d] };
    }

    function move(o, inp, dt) {
      const W = api.W, a = A(), sp = W * 0.42 * (o.boost > 0 ? 1.55 : 1);
      if (inp) {
        let df = inp.a - o.a; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
        o.a += U.clamp(df, -9 * dt, 9 * dt);
        o.vx = U.lerp(o.vx, Math.cos(o.a) * sp * inp.th, 1 - Math.exp(-7 * dt)); o.vy = U.lerp(o.vy, Math.sin(o.a) * sp * inp.th, 1 - Math.exp(-7 * dt));
      } else { o.vx *= Math.exp(-6 * dt); o.vy *= Math.exp(-6 * dt); }
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.x < a.x0 + o.R) { o.x = a.x0 + o.R; o.vx = Math.abs(o.vx) * 0.5; } if (o.x > a.x1 - o.R) { o.x = a.x1 - o.R; o.vx = -Math.abs(o.vx) * 0.5; }
      if (o.y < a.y0 + o.R) { o.y = a.y0 + o.R; o.vy = Math.abs(o.vy) * 0.5; } if (o.y > a.y1 - o.R) { o.y = a.y1 - o.R; o.vy = -Math.abs(o.vy) * 0.5; }
      o.spd = Math.hypot(o.vx, o.vy);
      o.wob += o.spd * dt * 0.08;
      if (o.spd > 15) paint(o.p, o.x, o.y, cs * (o.big > 0 ? 2.4 : 1.45), Math.random() < 0.25 ? 1 : 0);
    }

    function update(dt) {
      const W = api.W, H = api.H, a = A();
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      for (const s of splats) s.t += dt; splats = splats.filter(s => s.t < 0.5);
      for (const it of items) it.t += dt;
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const w = cnt[1] > cnt[2] ? 1 : cnt[2] > cnt[1] ? 2 : 0; api.point(w, `${pct(1)}% : ${pct(2)}%`); } return; }
      timeLeft -= dt;
      for (const p of [1, 2]) { const o = P[p]; o.boost = Math.max(0, o.boost - dt); o.big = Math.max(0, o.big - dt); }
      move(P[1], input(1), dt);
      move(P[2], api.bot ? botInput(dt) : input(2), dt);
      // bump into each other
      const A1 = P[1], B = P[2], dx = B.x - A1.x, dy = B.y - A1.y, d = Math.hypot(dx, dy), rr = A1.R + B.R;
      if (d < rr && d > 0) {
        const nx = dx / d, ny = dy / d, pen = rr - d;
        A1.x -= nx * pen / 2; A1.y -= ny * pen / 2; B.x += nx * pen / 2; B.y += ny * pen / 2;
        const vn = (A1.vx - B.vx) * nx + (A1.vy - B.vy) * ny;
        if (vn > 0) { A1.vx -= nx * vn * 1.3; A1.vy -= ny * vn * 1.3; B.vx += nx * vn * 1.3; B.vy += ny * vn * 1.3; if (vn > W * 0.2) { api.sfx('wall'); api.burst((A1.x + B.x) / 2, (A1.y + B.y) / 2, '#fff', 6, 0.6); } }
      }
      // power-ups: paint bomb, speed, big roller
      itemT -= dt;
      if (itemT <= 0 && items.length < 2) {
        itemT = U.rand(3.5, 5.5);
        items.push({ type: U.pick(['bomb', 'bomb', 'speed', 'big']), x: U.rand(a.x0 + cs * 3, a.x1 - cs * 3), y: U.rand(a.y0 + (a.y1 - a.y0) * 0.3, a.y0 + (a.y1 - a.y0) * 0.7), t: 0 });
      }
      for (const it of items) for (const p of [1, 2]) {
        const o = P[p]; if (it.dead || Math.hypot(o.x - it.x, o.y - it.y) > o.R + cs) continue;
        it.dead = true;
        if (it.type === 'bomb') splat(p, it.x, it.y, cs * 4.2);
        else { if (it.type === 'speed') o.boost = 3.5; else o.big = 4; api.sfx('score'); api.burst(it.x, it.y, '#ffd23f', 12, 0.8); }
        pops.push({ x: it.x, y: it.y, text: it.type === 'bomb' ? 'SPLAT!' : it.type === 'speed' ? 'SPEED!' : 'BIG ROLLER!', t: 0, p });
      }
      items = items.filter(it => !it.dead);
      if (timeLeft <= 0) { timeLeft = 0; endT = 1.4; api.sfx('go'); }
      void H;
    }
    const pct = p => { const tot = cols * rows; return Math.round(cnt[p] / tot * 100); };

    function drawItem(c, it) {
      const r = cs * 0.95, bob = Math.sin(it.t * 4) * 3, lw = TP.lw, pop = U.back(Math.min(1, it.t * 4));
      c.save(); c.translate(it.x, it.y + bob); c.scale(pop, pop);
      c.save(); c.globalAlpha = 0.2; U.circle(c, 2, r * 0.9 - bob, r * 0.8, '#000'); c.restore();
      if (it.type === 'bomb') {
        U.disc(c, 0, 0, r, '#2b2f45', lw * 0.8);
        for (let i = 0; i < 3; i++) U.circle(c, Math.cos(i * 2.1) * r * 0.45, Math.sin(i * 2.1) * r * 0.45, r * 0.28, ['#ff5d73', '#3f8efc', '#ffd23f'][i]);
        U.line(c, r * 0.5, -r * 0.6, r * 0.85, -r * 1.05, lw * 0.8, '#c98a4b');
        U.circle(c, r * 0.88, -r * 1.1, r * 0.2 * (1 + Math.sin(it.t * 20) * 0.3), '#ffd23f');
      } else if (it.type === 'speed') {
        U.disc(c, 0, 0, r, '#ffd23f', lw * 0.8);
        c.beginPath(); c.moveTo(r * 0.15, -r * 0.65); c.lineTo(-r * 0.35, r * 0.1); c.lineTo(0, r * 0.1); c.lineTo(-r * 0.15, r * 0.65); c.lineTo(r * 0.35, -r * 0.1); c.lineTo(0, -r * 0.1); c.closePath(); U.ink(c, '#fff', lw * 0.6);
      } else {
        U.disc(c, 0, 0, r, '#34d17a', lw * 0.8);
        U.box(c, -r * 0.55, -r * 0.3, r * 1.1, r * 0.5, r * 0.2, '#fff', lw * 0.6); U.line(c, 0, r * 0.2, 0, r * 0.6, lw * 1.2, TP.INK);
      }
      c.restore();
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw;
      c.fillStyle = '#2a2d44'; c.fillRect(0, 0, W, H);
      if (!P) return;
      const a = A();
      // studio floor tiles
      U.box(c, a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0, 10, '#f3eee6', 0);
      c.save(); U.rr(c, a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0, 10); c.clip();
      c.fillStyle = 'rgba(0,0,0,.035)';
      for (let j = 0; j < rows; j += 2) for (let i = (j / 2) % 2 * 2; i < cols; i += 4) c.fillRect(a.x0 + i * cs, a.y0 + j * cs, cs * 2, cs * 2);
      if (pcan) c.drawImage(pcan, 0, 0, W, H);
      // a soft sheen over wet paint
      const g = c.createLinearGradient(0, a.y0, W, a.y1); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.08)');
      c.fillStyle = g; c.fillRect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0);
      c.restore();
      c.beginPath(); U.rr(c, a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0, 10); c.lineWidth = lw * 1.2; c.strokeStyle = TP.INK; c.stroke();
      for (const s of splats) { const k = s.t / 0.5; c.save(); c.globalAlpha = 1 - k; U.ring(c, s.x, s.y, s.r * (0.6 + k), lw * 2 * (1 - k) + 1, TP.color(s.p)); c.restore(); }
      for (const it of items) drawItem(c, it);
      for (const p of [1, 2]) {
        const o = P[p];
        if (o.boost > 0) TP.trailOf(o, 0.15).draw(c, o.x, o.y, o.R * 0.8, '#ffd23f', 0.5);
        TP.drawPainter(c, o.x, o.y, o.R * (o.big > 0 ? 1.25 : 1), TP.color(p), o.a, lw, o.wob, o.spd);
      }
      for (const k of Object.values(ctrl)) { c.save(); c.globalAlpha = 0.45; U.ring(c, k.bx, k.by, cs * 3, 3, '#fff'); U.circle(c, k.x, k.y, cs * 1.1, TP.color(k.s)); c.restore(); }
      for (const pp of pops) { const k = U.back(Math.min(1, pp.t * 5)); c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1); U.otext(c, pp.text, pp.x, pp.y - cs - pp.t * 30, cs * 0.9 * k, '#fff', pp.p === 2 && api.pvp); c.restore(); }
      // coverage bar and clock between the halves' edges
      const fs = U.clamp(W * 0.036, 11, 15);
      for (const p of [1, 2]) {
        c.save(); if (p === 2 && api.pvp) { c.translate(W, H); c.rotate(Math.PI); }
        const top = p === 2 && !api.pvp;
        const y = top ? a.y0 - H * 0.035 : a.y1 + H * 0.035, bw = W * 0.56, x0 = W / 2 - bw / 2, t1 = cnt[1] / (cols * rows), t2 = cnt[2] / (cols * rows);
        if (!(p === 2 && !api.pvp)) {
          U.box(c, x0, y - fs * 0.55, bw, fs * 1.1, fs * 0.55, 'rgba(255,255,255,.15)', 0);
          const mine = p === 1 ? t1 : t2, theirs = p === 1 ? t2 : t1;
          c.save(); c.beginPath(); U.rr(c, x0, y - fs * 0.55, bw, fs * 1.1, fs * 0.55); c.clip();
          c.fillStyle = TP.color(p); c.fillRect(x0, y - fs, bw * mine, fs * 2);
          c.fillStyle = TP.color(p === 1 ? 2 : 1); c.fillRect(x0 + bw - bw * theirs, y - fs, bw * theirs, fs * 2);
          c.restore();
          U.text(c, `${Math.round(mine * 100)}%`, x0 + fs * 1.6, y, fs * 0.8, '#fff');
          U.text(c, `${Math.round(theirs * 100)}%`, x0 + bw - fs * 1.6, y, fs * 0.8, '#fff');
          const tl = Math.ceil(timeLeft);
          U.pill(c, `${tl}s`, x0 - fs * 2.2, y, fs * 0.8, tl <= 5 ? '#ff5d73' : TP.INK, '#fff');
        }
        c.restore();
      }
      if (api.round === 0 && timeLeft > TIME - 3.5) {
        U.pill(c, 'DRAG TO ROLL · PAINT THE FLOOR', W / 2, H * 0.62, fs, TP.INK, '#fff');
        if (api.pvp) U.pill(c, 'DRAG TO ROLL · PAINT THE FLOOR', W / 2, H * 0.38, fs, TP.INK, '#fff', true);
      }
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { a: cnt[1], b: cnt[2] }; } };
  },
});

/* a round paint-blob character pushing a roller, facing angle a */
TP.drawPainter = function (c, x, y, R, col, a, lw, wob, spd) {
  const U = TP.util, INK = TP.INK;
  wob = wob || 0; spd = spd || 0;
  c.save(); c.translate(x, y);
  c.save(); c.globalAlpha = 0.22; U.circle(c, R * 0.15, R * 0.3, R * 1.05, '#000'); c.restore();
  c.rotate(a);
  // roller out front
  const rx = R * 1.15;
  U.line(c, R * 0.4, -R * 0.45, rx, -R * 0.2, lw, INK); U.line(c, R * 0.4, R * 0.45, rx, R * 0.2, lw, INK);
  U.box(c, rx - R * 0.22, -R * 0.95, R * 0.44, R * 1.9, R * 0.2, col, lw * 0.9);
  c.save(); c.beginPath(); U.rr(c, rx - R * 0.22, -R * 0.95, R * 0.44, R * 1.9, R * 0.2); c.clip();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = R * 0.12;
  const off = (wob * R * 2) % (R * 0.5);
  for (let k = -R * 1.2 + off; k < R * 1.2; k += R * 0.5) { c.beginPath(); c.moveTo(rx - R * 0.3, k); c.lineTo(rx + R * 0.3, k + R * 0.15); c.stroke(); }
  c.restore();
  // body: a squishy blob that wobbles as it rolls
  const sq = 1 + Math.sin(wob * 3) * 0.05 * Math.min(1, spd / 80);
  c.save(); c.scale(sq, 2 - sq);
  U.disc(c, 0, 0, R * 0.85, col, lw);
  c.restore();
  U.circle(c, -R * 0.25, -R * 0.35, R * 0.22, 'rgba(255,255,255,.4)');
  // goggles looking forward
  for (const e of [-1, 1]) { U.disc(c, R * 0.32, e * R * 0.3, R * 0.24, '#fff', lw * 0.7); U.circle(c, R * 0.4, e * R * 0.3, R * 0.11, INK); }
  U.line(c, R * 0.32, -R * 0.06, R * 0.32, R * 0.06, lw * 0.7, INK);
  c.restore();
};
