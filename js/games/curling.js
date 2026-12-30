TP.register({
  id: 'curling', name: 'Curling', color: '#bfe6ff', target: 3, realtime: false, pointDelay: 2,
  how: 'Flick your stone toward the rings. Rub fast to sweep it further. Closest stones score.',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#eaf6ff'; c.fillRect(0, 0, w, h);
    TP.drawHouse(c, w / 2, h * 0.42, w * 0.36, 5);
    TP.drawStone(c, w * 0.42, h * 0.4, w * 0.1, TP.P1, 0.3, 5);
    TP.drawStone(c, w * 0.62, h * 0.5, w * 0.1, TP.P2, -0.4, 5);
    TP.drawStone(c, w * 0.5, h * 0.84, w * 0.1, TP.P1, 0, 5);
  },
  create(api) {
    const U = TP.util, N = 4;
    let stones, turn, left, phase, cur, drag, sweep, endT, result, botT, settleT, pop;

    const geo = () => {
      const W = api.W, H = api.H, rs = Math.min(W * 0.05, 24);
      return { W, H, rs, cx: W / 2, cy: H / 2, Rh: Math.min(W * 0.36, H * 0.17), x0: W * 0.08, x1: W * 0.92, start1: H - api.inset.b - rs * 4.2, start2: api.inset.t + rs * 4.2, a: H * 0.2 };
    };

    function reset() {
      stones = []; left = { 1: N, 2: N }; endT = 0; result = null; pop = null;
      turn = api.round % 2 === 0 ? 1 : 2;
      nextStone();
    }
    function nextStone() {
      const g = geo();
      if (!left[1] && !left[2]) return score();
      if (!left[turn]) turn = turn === 1 ? 2 : 1;
      left[turn]--;
      cur = { x: g.cx, y: turn === 1 ? g.start1 : g.start2, vx: 0, vy: 0, p: turn, rot: 0, spin: 0, live: true };
      stones.push(cur); phase = 'aim'; drag = null; sweep = 0;
      botT = U.rand(0.9, 1.4); api.setTurn(turn);
    }
    function throwIt(vx, vy, spin) {
      cur.vx = vx; cur.vy = vy; cur.spin = spin || 0; phase = 'slide'; settleT = 0; api.setTurn(0); api.sfx('dash'); api.buzz(10);
    }
    const toward = p => (p === 1 ? -1 : 1); // direction of travel along y

    function physics(list, dt, a, sweepFor, cb) {
      for (const s of list) {
        if (!s.live) continue;
        const sp = Math.hypot(s.vx, s.vy);
        if (sp > 0) {
          const f = a * (sweepFor && s === sweepFor.s ? 1 - 0.5 * sweepFor.k : 1) * dt;
          const k = Math.max(0, sp - f) / sp; s.vx *= k; s.vy *= k;
          // gentle curl from the spin of the throw
          if (s.spin && sp > 5) { s.vx += s.spin * a * 0.08 * dt * Math.sign(s.vy || 1) * -1; }
          s.x += s.vx * dt; s.y += s.vy * dt; s.rot += sp * dt * 0.01 * (s.spin >= 0 ? 1 : -1);
        }
      }
      const g = geo();
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j]; if (!A.live || !B.live) continue;
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), m = g.rs * 2;
        if (d >= m || d === 0) continue;
        const nx = dx / d, ny = dy / d, o = (m - d) / 2;
        A.x -= nx * o; A.y -= ny * o; B.x += nx * o; B.y += ny * o;
        const rv = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny; if (rv >= 0) continue;
        const j2 = -rv * 0.95; A.vx -= nx * j2; A.vy -= ny * j2; B.vx += nx * j2; B.vy += ny * j2;
        cb && cb(A, B, -rv);
      }
      for (const s of list) {
        if (!s.live) continue;
        if (s.x < g.x0 + g.rs * 0.6 || s.x > g.x1 - g.rs * 0.6 || s.y < g.start2 - g.rs * 2.6 || s.y > g.start1 + g.rs * 2.6) { s.live = false; s.out = 1; }
      }
    }
    const moving = list => list.some(s => s.live && Math.hypot(s.vx, s.vy) > 1);

    function settle() {
      const g = geo();
      // hog rule: a thrown stone has to reach the rings' near edge
      const hog = cur.p === 1 ? cur.y > g.cy + g.Rh * 1.5 : cur.y < g.cy - g.Rh * 1.5;
      if (cur.live && hog) { cur.live = false; cur.out = 1; pop = { text: 'TOO SHORT', t: 0 }; api.sfx('bad'); }
      stones = stones.filter(s => s.live || s.out > 0);
      turn = turn === 1 ? 2 : 1;
      nextStone();
    }
    function ranking(list) {
      const g = geo();
      return list.filter(s => s.live).map(s => ({ s, d: Math.hypot(s.x - g.cx, s.y - g.cy) })).filter(o => o.d < g.Rh + g.rs).sort((a, b) => a.d - b.d);
    }
    function score() {
      const r = ranking(stones);
      if (!r.length) { result = { w: 0, n: 0 }; }
      else { const w = r[0].s.p; let n = 0; for (const o of r) { if (o.s.p !== w) break; n++; } result = { w, n }; r.slice(0, n).forEach(o => (o.s.win = 1)); }
      phase = 'score'; endT = 1.8; api.setTurn(0);
      if (result.w) { const g = geo(); api.burst(g.cx, g.cy, TP.color(result.w), 24, 1.2); api.sfx('win'); }
    }

    // ---- bot: try candidate shots in a quick simulation, pick the best, then add error ----
    function simulate(vx, vy, spin) {
      const g = geo();
      const list = stones.map(s => ({ ...s })), me = list[list.length - 1];
      me.vx = vx; me.vy = vy; me.spin = spin;
      for (let i = 0; i < 60 * 8 && moving(list); i++) physics(list, 1 / 60, g.a, null);
      const hog = me.y < g.cy - g.Rh * 1.5;
      if (hog) me.live = false;
      const r = ranking(list);
      let v = 0;
      if (r.length) { const w = r[0].s.p; let n = 0; for (const o of r) { if (o.s.p !== w) break; n++; } v = (w === 2 ? n : -n) * 10 - (w === 2 ? r[0].d : -r[0].d) / g.Rh; }
      // guards in front of the rings are worth a little
      if (me.live && me.y < g.cy - g.Rh && me.y > g.cy - g.Rh * 1.5 && Math.abs(me.x - g.cx) < g.Rh * 0.5) v += 1.5;
      return v;
    }
    function botShot() {
      const g = geo(), sx = cur.x, sy = cur.y, cands = [];
      const speedFor = (tx, ty, k = 1) => Math.sqrt(2 * g.a * Math.hypot(tx - sx, ty - sy)) * k;
      const aimAt = (tx, ty, k) => { const d = Math.hypot(tx - sx, ty - sy), v = speedFor(tx, ty, k); return [(tx - sx) / d * v, (ty - sy) / d * v]; };
      for (const [ox, oy] of [[0, 0], [-0.35, 0], [0.35, 0], [0, -0.35], [0, 0.3], [0, -1.25]]) cands.push(aimAt(g.cx + ox * g.Rh, g.cy + oy * g.Rh, 1));
      for (const s of stones) if (s.live && s !== cur && s.p === 1) { cands.push(aimAt(s.x, s.y, 1.5)); cands.push(aimAt(s.x, s.y, 1.15)); }
      let best = cands[0], bv = -Infinity;
      if (api.diff === 0) best = cands[0];
      else for (const c2 of cands) { const v = simulate(c2[0], c2[1], 0); if (v > bv) { bv = v; best = c2; } }
      const e = [0.1, 0.05, 0.022][api.diff], ea = [0.06, 0.03, 0.012][api.diff];
      const gs = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283);
      const sp = Math.hypot(best[0], best[1]) * (1 + gs() * e), an = Math.atan2(best[1], best[0]) + gs() * ea;
      throwIt(Math.cos(an) * sp, Math.sin(an) * sp, 0);
    }

    function update(dt) {
      if (pop) pop.t += dt;
      if (phase === 'score') { endT -= dt; if (endT <= 0 && result) { const r = result; result = null; api.point(r.w, r.w ? `${r.n} stone${r.n > 1 ? 's' : ''}` : 'No stones in'); } return; }
      if (phase === 'aim' && api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; botShot(); } }
      if (phase === 'slide') {
        const g = geo();
        sweep = Math.max(0, sweep - dt * 2.5);
        const n = 4;
        for (let i = 0; i < n; i++) physics(stones, dt / n, g.a, cur.live ? { s: cur, k: Math.min(1, sweep) } : null, (A, B, v) => { if (v > 20) { api.sfx('hit'); api.buzz(12); api.shake(Math.min(5, v / 60)); api.burst((A.x + B.x) / 2, (A.y + B.y) / 2, '#fff', 8, 0.6); } });
        for (const s of stones) if (s.out === 1) { s.out = 2; api.burst(s.x, s.y, '#cfe8ff', 10, 0.6); }
        if (!moving(stones)) { settleT += dt; if (settleT > 0.45) { phase = 'wait'; settle(); } }
      }
    }

    // ---- input: in your half, slide sideways to line up, flick toward the rings. Rub to sweep. ----
    function onDown(p) {
      if (phase === 'slide' && cur.p === p.side && !(api.bot && p.side === 2)) { drag = { id: p.id, sweepX: p.x, sweepY: p.y, sweeping: true }; return; }
      if (phase !== 'aim' || (api.bot && turn === 2)) return;
      if (api.pvp && p.side !== turn) return;
      drag = { id: p.id, pts: [{ x: p.x, y: p.y, t: performance.now() }], sx: p.x, cx: cur.x };
    }
    function onMove(p) {
      if (!drag || drag.id !== p.id) return;
      if (drag.sweeping) { const d = Math.hypot(p.x - drag.sweepX, p.y - drag.sweepY); sweep = Math.min(1.4, sweep + d / (api.W * 0.35)); drag.sweepX = p.x; drag.sweepY = p.y; return; }
      const g = geo();
      drag.pts.push({ x: p.x, y: p.y, t: performance.now() }); if (drag.pts.length > 6) drag.pts.shift();
      if (Math.abs(p.y - drag.pts[0].y) < g.rs) cur.x = U.clamp(drag.cx + (p.x - drag.sx), g.x0 + g.rs * 1.5, g.x1 - g.rs * 1.5);
    }
    function onUp(p) {
      if (!drag || drag.id !== p.id) return;
      const dd = drag; drag = null;
      if (dd.sweeping || phase !== 'aim') return;
      const g = geo(), a = dd.pts[0], z = dd.pts[dd.pts.length - 1], dt = Math.max(0.016, (z.t - a.t) / 1000);
      let vx = (z.x - a.x) / dt, vy = (z.y - a.y) / dt;
      if (vy * toward(turn) < 120) return;
      const sp = Math.min(Math.hypot(vx, vy) * 0.24, Math.sqrt(2 * g.a * g.H * 0.85));
      const an = Math.atan2(vy, vx);
      throwIt(Math.cos(an) * sp, Math.sin(an) * sp, 0);
    }

    function draw(c) {
      const g = geo(), W = g.W, H = g.H, lw = TP.lw;
      c.fillStyle = '#1d2240'; c.fillRect(0, 0, W, H);
      // boards along the sheet
      for (const x of [g.x0 - 9, g.x1 + 1]) { U.box(c, x, -lw, 8, H + lw * 2, 0, '#fff', lw * 0.7); for (let y = 0; y < H; y += 60) U.box(c, x + 1, y, 6, 30, 0, Math.floor(y / 60) % 2 ? TP.P1 : TP.P2, 0); }
      // sheet with pebbled ice
      const ice = c.createLinearGradient(0, 0, W, 0); ice.addColorStop(0, '#e4f1fb'); ice.addColorStop(0.5, '#fbfdff'); ice.addColorStop(1, '#e4f1fb');
      U.box(c, g.x0, -lw, g.x1 - g.x0, H + lw * 2, 0, ice, lw);
      if (!pebble) { pebble = []; for (let i = 0; i < 260; i++) pebble.push([Math.random(), Math.random()]); }
      c.fillStyle = 'rgba(140,180,215,.22)';
      for (const [px, py] of pebble) c.fillRect(g.x0 + px * (g.x1 - g.x0), py * H, 1.6, 1.6);
      c.strokeStyle = 'rgba(120,170,210,.13)'; c.lineWidth = 1;
      for (let i = 0; i < 24; i++) { const y = (i * 53.7) % H, x = g.x0 + ((i * 131.3) % (g.x1 - g.x0)); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40, y + 8); c.stroke(); }
      const spot = c.createRadialGradient(g.cx, g.cy, g.Rh * 0.5, g.cx, g.cy, g.Rh * 3); spot.addColorStop(0, 'rgba(255,255,255,.5)'); spot.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = spot; c.fillRect(g.x0, 0, g.x1 - g.x0, H);
      U.line(c, g.cx, 0, g.cx, H, 1.5, 'rgba(120,170,210,.35)');
      for (const y of [g.cy - g.Rh * 1.5, g.cy + g.Rh * 1.5]) U.line(c, g.x0, y, g.x1, y, 3, 'rgba(255,93,115,.35)', 'butt');
      for (const [y, p] of [[g.start1, 1], [g.start2, 2]]) { U.line(c, g.x0, y, g.x1, y, 2, TP.color(p) + '55', 'butt'); }
      TP.drawHouse(c, g.cx, g.cy, g.Rh, lw);
      if (!stones) return;
      // stones
      for (const s of stones) {
        if (s.out === 2 || (!s.live && s.out)) continue;
        const sp = Math.hypot(s.vx, s.vy);
        if (sp > 30) TP.trailOf(s, 0.2).draw(c, s.x, s.y, g.rs * 0.9, '#ffffff', 0.55);
        if (s.win) { const k = 1 + Math.sin(performance.now() / 120) * 0.08; U.ring(c, s.x, s.y, g.rs * 1.45 * k, 4, TP.color(s.p)); }
        TP.drawStone(c, s.x, s.y, g.rs, TP.color(s.p), s.rot, lw);
      }
      // sweeping brooms
      if (phase === 'slide' && cur.live && sweep > 0.05) {
        const d = toward(cur.p);
        c.save(); c.globalAlpha = Math.min(1, sweep);
        for (const k of [-1, 1]) {
          const bx = cur.x + k * g.rs * 0.7 + Math.sin(performance.now() / 40 + k) * g.rs * 0.6, by = cur.y + d * g.rs * 1.9, px = cur.x + k * g.rs * 3, py = by + d * g.rs * 0.4;
          U.line(c, px, py, bx, by, lw * 1.6, TP.INK); U.line(c, px, py, bx, by, lw * 0.7, '#c98a4b');
          U.box(c, bx - g.rs * 0.5, by - g.rs * 0.18, g.rs, g.rs * 0.36, g.rs * 0.15, '#ffd23f', lw * 0.6);
          TP.drawBuddy(c, px, py, g.rs * 0.85, TP.color(cur.p), { mood: 'angry', lx: -k * 0.7, ly: -d * 0.5, walk: performance.now() / 90 + k });
        }
        c.restore();
      }
      // aim line while lining up
      if (phase === 'aim' && !(api.bot && turn === 2)) {
        c.setLineDash([6, 10]); U.line(c, cur.x, cur.y + toward(turn) * g.rs * 1.6, cur.x, g.cy, 2, 'rgba(27,31,46,.18)'); c.setLineDash([]);
      }
      // stones left
      const fs = U.clamp(W * 0.034, 11, 14);
      for (const p of [1, 2]) {
        const y = p === 1 ? H - api.inset.b - fs * 4.6 : api.inset.t + fs * 4.6;
        for (let i = 0; i < N; i++) {
          const x = W / 2 + (i - (N - 1) / 2) * g.rs * 1.2;
          if (i < left[p]) TP.drawStone(c, x, y, g.rs * 0.42, TP.color(p), 0, lw * 0.6); else U.circle(c, x, y, g.rs * 0.2, 'rgba(27,31,46,.15)');
        }
      }
      if (phase === 'aim' && api.round === 0 && stones.length === 1 && !(api.bot && turn === 2)) {
        const fl = api.pvp && turn === 2;
        U.pill(c, 'FLICK TO THROW · RUB TO SWEEP', W / 2, turn === 1 ? g.start1 - g.rs * 3 : g.start2 + g.rs * 3, fs, TP.color(turn), '#fff', fl, W * 0.9);
      }
      if (pop && pop.t < 1.1) { c.save(); c.globalAlpha = U.clamp((1.1 - pop.t) * 3, 0, 1); U.otext(c, pop.text, W / 2, H / 2 - g.Rh * 1.9, fs * 2, '#fff', api.pvp && turn === 1); c.restore(); }
      if (phase === 'score' && result) {
        const k = U.back(Math.min(1, (1.8 - endT) * 3));
        U.otext(c, result.w ? `+${result.n}` : '0', W / 2, g.cy, g.Rh * 0.55 * k, result.w ? TP.color(result.w) : '#fff');
      }
    }

    let crowd = null, pebble = null;
    return { reset, update, draw, onDown, onMove, onUp };
  },
});

TP.drawHouse = function (c, x, y, R, lw) {
  const U = TP.util;
  U.disc(c, x, y, R, '#4fb3e8', lw);
  U.disc(c, x, y, R * 0.68, '#fff', 0);
  U.disc(c, x, y, R * 0.42, '#ffcf5c', 0);
  U.disc(c, x, y, R * 0.16, '#fff', 0);
  U.ring(c, x, y, R * 0.68, 1.5, 'rgba(27,31,46,.2)'); U.ring(c, x, y, R * 0.42, 1.5, 'rgba(27,31,46,.2)');
};
TP.drawStone = function (c, x, y, r, col, rot, lw) {
  const U = TP.util;
  U.circle(c, x, y + lw * 1.2, r, 'rgba(0,0,0,.18)');
  U.disc(c, x, y, r, '#8d93a6', lw);
  U.circle(c, x, y, r * 0.78, '#b4b9c8');
  c.save(); c.translate(x, y); c.rotate(rot);
  U.box(c, -r * 0.55, -r * 0.22, r * 1.1, r * 0.44, r * 0.22, col, Math.max(1.5, lw * 0.6));
  U.circle(c, -r * 0.2, -r * 0.06, r * 0.08, 'rgba(255,255,255,.6)');
  c.restore();
  U.circle(c, x - r * 0.35, y - r * 0.4, r * 0.14, 'rgba(255,255,255,.5)');
};
