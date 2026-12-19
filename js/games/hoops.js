TP.register({
  id: 'hoops', name: 'Hoops', color: '#ff8a3d', target: 2, realtime: true, pointDelay: 1.8,
  how: 'Flick the ball up into the hoop. Most baskets in 25 s wins.',
  icon(c, w, h) {
    const U = TP.util;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c2f4a'); g.addColorStop(0.45, '#3a3d5e'); g.addColorStop(0.46, '#e7a463'); g.addColorStop(1, '#c98446');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(63,142,252,.35)'; c.beginPath(); c.moveTo(w * 0.36, h * 0.46); c.lineTo(w * 0.64, h * 0.46); c.lineTo(w * 0.8, h); c.lineTo(w * 0.2, h); c.fill();
    U.box(c, w * 0.24, h * 0.1, w * 0.52, h * 0.3, 8, 'rgba(255,255,255,.92)', 4);
    U.box(c, w * 0.38, h * 0.19, w * 0.24, h * 0.14, 3, null, 3.5);
    for (let i = 0; i <= 5; i++) { const a = i / 5; U.line(c, w * (0.36 + a * 0.28), h * 0.38, w * (0.41 + a * 0.18), h * 0.55, 2.5, '#fff'); }
    c.beginPath(); c.ellipse(w * 0.5, h * 0.38, w * 0.15, h * 0.035, 0, 0, 7); c.lineWidth = 8; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = 4.5; c.strokeStyle = '#ff5d2a'; c.stroke();
    TP.drawBasketball(c, w * 0.58, h * 0.76, h * 0.13, 0.5, 4.5);
  },
  create(api) {
    const U = TP.util;
    const TIME = 25, K = 0.00068, GRAV = 4;
    const ZR = 1, HR = 0.45, RIM = 0.11, BR = 0.058, ZB = 1.13, BX = 0.29, BH0 = 0.41, BH1 = 0.71, ZW = 1.36;
    const X0 = 0, Z0 = 0.06, H0 = 0.12;
    let made, balls, hoops, timeLeft, drag, botT, endT, streak, pend, pops, trails;

    // a simple camera behind each shooter; everything is in player 1's frame (bottom half), player 2 is turned 180°
    const cam = () => {
      const W = api.W, H = api.H, half = H / 2, y0 = H, yh = half * 1.08;
      return { W, H, half, y0, yh, U: Math.min(W * 1.45, half * 1.35), F: 0.89 };
    };
    const P = (q, z) => 1 / (1 + z * q.F);
    const proj = (q, X, Z, h) => { const p = P(q, Z); return [q.W / 2 + X * p * q.U, q.yh + (q.y0 - q.yh) * p - h * p * q.U, p]; };

    function reset() {
      made = { 1: 0, 2: 0 }; streak = { 1: 0, 2: 0 };
      balls = []; timeLeft = TIME; drag = {}; endT = 0; pend = { 1: 0, 2: 0 }; pops = []; trails = {};
      hoops = { 1: { x: 0, ph: 0, flash: 0, wob: 0, net: 0, board: 0 }, 2: { x: 0, ph: Math.PI, flash: 0, wob: 0, net: 0, board: 0 } };
      for (const p of [1, 2]) spawn(p);
      botT = 1.2; info();
    }
    function info() { api.setInfo(1, made[1]); api.setInfo(2, made[2]); }
    function spawn(p) { balls.push({ p, X: X0, Z: Z0, h: H0, state: 'ready', t: 0, rot: 0 }); }
    const ready = p => balls.find(b => b.p === p && b.state === 'ready');
    const hoopAmp = p => Math.min(made[p] * 0.028, 0.2);
    const toScreen = (p, x, y) => (p === 1 ? [x, y] : [api.W - x, api.H - y]);

    // launch a ball so it comes down through the rim plane at (Xt, Zt)
    function launch(b, Xt, Zt, T) {
      b.sX = b.X; b.sZ = b.Z; b.sh = b.h; b.tX = Xt; b.tZ = Zt; b.T = T; b.t = 0; b.state = 'fly';
      b.vh0 = (HR - b.h + GRAV * T * T / 2) / T;
    }
    function fire(p, Xt, Zt) {
      const b = ready(p); if (!b) return;
      launch(b, Xt, Zt, 0.62 + (Zt - Z0) * 0.22);
      b.spin = -9; api.sfx('dash'); api.buzz(8); pend[p] = 0.3;
    }
    function shoot(p, fx, fy) {
      if (!ready(p) || fy > -80) return;
      const s = Math.hypot(fx, fy); if (s < 250) return;
      const R = U.clamp(s * K, 0.25, 1.7), a = U.clamp(Math.atan2(fx, -fy), -0.8, 0.8);
      fire(p, X0 + Math.tan(a) * R * 0.62, Z0 + R);
    }
    function free(b, vX, vZ, vh) { b.state = 'free'; b.t = 0; b.vX = vX; b.vZ = vZ; b.vh = vh; b.bounces = 0; }

    function scored(b, clean) {
      const p = b.p, q = cam(), hp = hoops[p];
      made[p]++; streak[p]++; info();
      b.state = 'in'; b.t = 0; b.sX = b.X; b.sZ = b.Z;
      hp.flash = 1; hp.net = 1;
      const [lx, ly] = proj(q, hp.x, ZR, HR), [sx, sy] = toScreen(p, lx, ly);
      api.sfx('score'); api.buzz(clean ? [15, 30, 15] : 20);
      const hot = streak[p] >= 3;
      api.burst(sx, sy, hot ? '#ffd23f' : TP.color(p), hot ? 24 : 14, 1);
      api.ripple(sx, sy, '#fff', q.U * 0.25);
      if (hot) api.shake(3);
      pops.push({ p, x: lx, y: ly - q.U * 0.1, t: 0, text: clean ? 'SWISH!' : hot ? `${streak[p]} IN A ROW` : '+1', gold: clean || hot });
    }

    function rimPlane(b) {
      const hp = hoops[b.p], dx = b.X - hp.x, dz = b.Z - ZR, dist = Math.hypot(dx, dz);
      const vX = (b.tX - b.sX) / b.T, vZ = (b.tZ - b.sZ) / b.T, vh = b.vh0 - GRAV * b.T;
      if (dist < RIM - BR * 0.45) return scored(b, !b.bonus && dist < 0.035);
      if (dist < RIM + BR) {
        // off the rim: sometimes it rolls in, sometimes out
        hp.wob = 1; api.sfx('wall'); api.buzz(10);
        const nx = dx / (dist || 1), nz = dz / (dist || 1);
        if (!b.bonus && Math.random() < 0.55 - (dist - RIM) * 4) { b.h = HR + 0.01; launch(b, hp.x + U.rand(-0.02, 0.02), ZR + U.rand(-0.02, 0.02), 0.34); b.bonus = true; return; }
        streak[b.p] = 0;
        return free(b, nx * 0.7 + vX * 0.2, nz * 0.7 + vZ * 0.1, 1.6);
      }
      if (dz > 0 && dz < ZB - ZR + 0.12 && Math.abs(dx) < BX) {
        // off the backboard: a bank shot when it is close to the middle
        hp.board = 1; api.sfx('hit'); api.buzz(10);
        if (!b.bonus && Math.abs(dx) < 0.12 && Math.random() < 0.7) { b.Z = ZB - BR; b.h = HR + 0.14; launch(b, hp.x + dx * 0.2, ZR - 0.01, 0.3); b.bonus = true; return; }
        streak[b.p] = 0;
        b.Z = Math.min(b.Z, ZB - BR);
        return free(b, vX * 0.4, -Math.abs(vZ) * 0.45, vh * 0.2);
      }
      streak[b.p] = 0;
      free(b, vX, vZ, vh);
    }

    function botShoot() {
      const b = ready(2); if (!b) return;
      const hp = hoops[2], T = 0.62 + (ZR - Z0) * 0.22;
      const fx = Math.sin(hp.ph + T * (1.1 + made[2] * 0.06)) * hoopAmp(2);
      const err = [0.12, 0.075, 0.058][api.diff];
      const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
      fire(2, (api.diff ? fx : hp.x) + gauss() * err, ZR + gauss() * err * 0.8);
    }

    function update(dt) {
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1.1);
      for (const p of [1, 2]) if (trails[p]) { for (const t of trails[p]) t.t += dt; trails[p] = trails[p].filter(t => t.t < 0.25); }
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const w = made[1] > made[2] ? 1 : made[2] > made[1] ? 2 : 0; api.point(w, `${made[1]} : ${made[2]} baskets`); } return; }
      timeLeft -= dt;
      for (const p of [1, 2]) {
        const hp = hoops[p];
        hp.ph += dt * (1.1 + made[p] * 0.06);
        hp.x = Math.sin(hp.ph) * hoopAmp(p);
        hp.flash = Math.max(0, hp.flash - dt * 2); hp.wob = Math.max(0, hp.wob - dt * 3); hp.board = Math.max(0, hp.board - dt * 4);
        hp.net = Math.max(0, hp.net - dt * 2.2);
      }
      for (const b of balls) {
        b.t += dt; b.rot += (b.spin || 0) * dt;
        if (b.state === 'fly') {
          const k = Math.min(1, b.t / b.T), t = k * b.T;
          b.X = U.lerp(b.sX, b.tX, k); b.Z = U.lerp(b.sZ, b.tZ, k); b.h = b.sh + b.vh0 * t - GRAV * t * t / 2;
          if (k >= 1) rimPlane(b);
        } else if (b.state === 'in') {
          // drop through the net
          const hp = hoops[b.p], k = Math.min(1, b.t / 0.32);
          b.X = U.lerp(b.sX, hp.x, k); b.Z = U.lerp(b.sZ, ZR, k); b.h = HR - k * 0.2;
          if (k >= 1) free(b, U.rand(-0.1, 0.1), U.rand(-0.15, 0), -1.2);
        } else if (b.state === 'free') {
          b.X += b.vX * dt; b.Z += b.vZ * dt; b.h += b.vh * dt; b.vh -= GRAV * dt;
          if (b.Z > ZW - BR) { b.Z = ZW - BR; b.vZ = -Math.abs(b.vZ) * 0.5; }
          if (b.h < BR) { b.h = BR; if (b.vh < -0.4) { b.vh = -b.vh * 0.55; b.vX *= 0.8; b.vZ *= 0.8; if (b.bounces++ < 2) api.sfx('tap'); } else b.vh = 0; }
          if (b.t > 1.4) b.dead = true;
        }
      }
      balls = balls.filter(b => !b.dead);
      for (const p of [1, 2]) if (pend[p] > 0) { pend[p] -= dt; if (pend[p] <= 0 && !ready(p)) spawn(p); }
      if (api.bot) { botT -= dt; if (botT <= 0) { botShoot(); botT = [1.5, 1.15, 0.9][api.diff] * U.rand(0.8, 1.25); } }
      if (timeLeft <= 0) { timeLeft = 0; endT = 1.1; api.sfx('go'); }
    }

    function local(p) { return p.side === 1 ? [p.x, p.y] : [api.W - p.x, api.H - p.y]; }
    function onDown(p) { const [x, y] = local(p); drag[p.id] = { side: p.side, pts: [{ x, y, t: performance.now() }] }; }
    function onMove(p) {
      const dr = drag[p.id]; if (!dr) return;
      const [x, y] = local(p); dr.pts.push({ x, y, t: performance.now() }); if (dr.pts.length > 6) dr.pts.shift();
      (trails[dr.side] = trails[dr.side] || []).push({ x, y, t: 0 });
    }
    function onUp(p) {
      const dr = drag[p.id]; delete drag[p.id]; if (!dr) return;
      const [x, y] = local(p); dr.pts.push({ x, y, t: performance.now() });
      const a = dr.pts[0], z = dr.pts[dr.pts.length - 1], dt = Math.max(0.016, (z.t - a.t) / 1000);
      shoot(dr.side, (z.x - a.x) / dt, (z.y - a.y) / dt);
    }

    /* ---------- drawing ---------- */
    function floorPoly(c, q, pts) { c.beginPath(); pts.forEach(([X, Z], i) => { const [x, y] = proj(q, X, Z, 0); i ? c.lineTo(x, y) : c.moveTo(x, y); }); }

    function drawArena(c, p) {
      const q = cam(), W = q.W, lw = TP.lw, col = TP.color(p), tt = performance.now() / 1000;
      const [, yWall] = proj(q, 0, ZW, 0);
      // floor: warm hardwood boards running toward the hoop
      const fg = c.createLinearGradient(0, yWall, 0, q.H); fg.addColorStop(0, '#c98446'); fg.addColorStop(1, '#eaa967');
      c.fillStyle = fg; c.fillRect(0, yWall, W, q.H - yWall);
      c.strokeStyle = 'rgba(110,55,15,.16)'; c.lineWidth = 1;
      for (let i = -14; i <= 14; i++) { const X = i * 0.09; const [a, b] = proj(q, X, ZW, 0), [e, f] = proj(q, X, -0.2, 0); c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); }
      for (let z = 0; z < ZW; z += 0.11) { const [, y] = proj(q, 0, z, 0); c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(0, y, W, 2); }
      // painted key in the team colour, free-throw circle and three-point arc
      c.save(); floorPoly(c, q, [[-0.23, 0.5], [0.23, 0.5], [0.23, 1.2], [-0.23, 1.2]]); c.closePath(); c.fillStyle = p === 1 ? 'rgba(63,142,252,.42)' : 'rgba(255,93,115,.42)'; c.fill();
      c.lineWidth = lw * 0.8; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke(); c.restore();
      c.lineWidth = lw * 0.8; c.strokeStyle = 'rgba(255,255,255,.85)';
      c.beginPath(); for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; const [x, y] = proj(q, Math.cos(a) * 0.23, 0.5 - Math.sin(a) * 0.17, 0); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      c.beginPath(); for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40; const [x, y] = proj(q, Math.cos(a) * 0.68, 1.02 - Math.sin(a) * 0.72, 0); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      floorPoly(c, q, [[-2, 1.2], [2, 1.2]]); c.stroke();
      // the wall behind the hoop: crowd and an LED board
      const top = q.half;
      const wg = c.createLinearGradient(0, top, 0, yWall); wg.addColorStop(0, '#1d2036'); wg.addColorStop(1, '#30344f');
      c.fillStyle = wg; c.fillRect(0, top, W, yWall - top);
      const ledH0 = U.clamp((yWall - top) * 0.16, 14, 24), rh = 21, rows = Math.max(2, Math.floor((yWall - top - ledH0 - 6) / rh));
      for (let r = 0; r < rows; r++) {
        c.fillStyle = r % 2 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.12)'; c.fillRect(0, top + rh * r + rh * 0.3, W, rh);
        for (let x = (r % 2) * 9 + 5, i = 0; x < W; x += 18, i++) {
          const bob = Math.max(0, Math.sin(tt * 7 + i * 1.7 + r)) * (hoops[p].flash * 6);
          const y = top + rh * (r + 0.75) - bob;
          U.circle(c, x, y + rh * 0.55, rh * 0.5, ['#3a3f63', '#454a72', '#353a5a'][(i + r) % 3]);
          U.circle(c, x, y, rh * 0.32, (i * 7 + r) % 5 === 0 ? col : '#4f557f');
        }
      }
      const ledH = ledH0, ledY = yWall - ledH;
      c.fillStyle = '#111426'; c.fillRect(0, ledY, W, ledH);
      c.save(); c.beginPath(); c.rect(0, ledY, W, ledH); c.clip();
      const off = (tt * 40) % 120;
      for (let x = -off; x < W + 120; x += 120) U.text(c, '2pGO', x + 60, ledY + ledH / 2, ledH * 0.6, hoops[p].flash > 0 ? '#ffd23f' : col);
      c.restore();
      U.line(c, 0, ledY, W, ledY, 2, col, 'butt');
      // shot clock and basket count on the wall
      const fs = U.clamp(ledH * 0.9, 12, 20), t = Math.ceil(timeLeft);
      const box = (x, txt, tc) => { U.box(c, x - fs * 1.5, top + fs * 0.3, fs * 3, fs * 1.5, fs * 0.3, '#0c0e1c', lw * 0.6); U.text(c, txt, x, top + fs * 1.05, fs * 1.05, tc); };
      box(W * 0.13, String(t), t <= 5 ? '#ff5d73' : '#ffd23f');
      box(W * 0.87, String(made[p]), col);
    }

    function drawGoal(c, p, stage) {
      const q = cam(), lw = TP.lw, hp = hoops[p], col = TP.color(p), now = performance.now();
      const wob = Math.sin(now / 22) * hp.wob * 0.012, bsh = Math.sin(now / 18) * hp.board * 0.01;
      if (stage === 'back') {
        // stanchion: padded base on the floor behind, pole up to the board
        const [sx, sy, sp] = proj(q, hp.x, ZB + 0.12, 0), [ax, ay] = proj(q, hp.x, ZB + 0.12, BH1 + 0.04);
        U.box(c, ax - sp * q.U * 0.03, ay, sp * q.U * 0.06, sy - ay, 3, '#6f7695', lw * 0.6);
        U.box(c, sx - sp * q.U * 0.14, sy - sp * q.U * 0.08, sp * q.U * 0.28, sp * q.U * 0.1, 6, col, lw * 0.7);
        // glass backboard
        const [x0, y0, bp] = proj(q, hp.x - BX + bsh, ZB, BH1), [x1, y1] = proj(q, hp.x + BX + bsh, ZB, BH0);
        c.save(); c.globalAlpha = 0.25; U.box(c, x0 + 4, y0 + 6, x1 - x0, y1 - y0, 6, '#000', 0); c.restore();
        U.box(c, x0, y0, x1 - x0, y1 - y0, 6, 'rgba(235,245,255,.85)', lw);
        c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(x0 + (x1 - x0) * 0.08, y0 + 4); c.lineTo(x0 + (x1 - x0) * 0.3, y0 + 4); c.lineTo(x0 + (x1 - x0) * 0.12, y1 - 4); c.lineTo(x0 + 4, y1 - 4); c.fill();
        const [ix0, iy0] = proj(q, hp.x - 0.1 + bsh, ZB, HR + 0.16), [ix1, iy1] = proj(q, hp.x + 0.1 + bsh, ZB, HR + 0.015);
        c.beginPath(); U.rr(c, ix0, iy0, ix1 - ix0, iy1 - iy0, 2); c.lineWidth = lw * 0.9; c.strokeStyle = hp.flash > 0 ? '#ffd23f' : col; c.stroke();
        if (hp.board > 0) { c.save(); c.globalAlpha = hp.board * 0.6; U.box(c, x0, y0, x1 - x0, y1 - y0, 6, '#fff', 0); c.restore(); }
        const [bx, by] = proj(q, hp.x, ZB, HR + 0.01), [rx, ry] = proj(q, hp.x, ZR + RIM, HR);
        U.line(c, bx, by, rx, ry, Math.max(3, bp * q.U * 0.02), TP.INK);
      }
      const [cx, cy, cp] = proj(q, hp.x, ZR, HR + wob);
      const rx = RIM * cp * q.U, ry = rx * 0.34, rcol = hp.flash > 0 ? '#ffd23f' : '#ff5d2a';
      const rimArc = (a0, a1) => { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, a0, a1); c.lineWidth = lw * 2.4; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = lw * 1.2; c.strokeStyle = rcol; c.stroke(); };
      // net: a diamond mesh from the rim down to a narrower ring, stretched when a ball drops through
      const nl = rx * (1.05 + hp.net * 0.5), sw = Math.sin(now / 70) * hp.net * rx * 0.1, N = 12;
      const ring = (i, k, dy, s) => { const a = i / N * Math.PI * 2; return [cx + Math.cos(a) * rx * k + s, cy + dy + Math.sin(a) * ry * k]; };
      const netPart = front => {
        c.strokeStyle = front ? 'rgba(255,255,255,.95)' : 'rgba(230,235,245,.55)'; c.lineWidth = Math.max(1.2, lw * 0.45);
        for (let i = 0; i < N; i++) {
          if ((Math.sin(i / N * Math.PI * 2) > 0) !== front) continue;
          const [a, b] = ring(i, 1, 0, 0), [m, n] = ring(i + 0.5, 0.78, nl * 0.5, sw), [e, f] = ring(i, 0.58 - hp.net * 0.08, nl, sw * 1.6), [m2, n2] = ring(i - 0.5, 0.78, nl * 0.5, sw);
          c.beginPath(); c.moveTo(a, b); c.lineTo(m, n); c.lineTo(e, f); c.lineTo(m2, n2); c.closePath(); c.stroke();
        }
      };
      if (stage === 'back') { netPart(false); rimArc(Math.PI, Math.PI * 2); }
      else { netPart(true); rimArc(0, Math.PI); }
    }

    function drawShadow(c, b) {
      const q = cam(), [x, y, p] = proj(q, b.X, b.Z, 0), r = BR * p * q.U, k = U.clamp(1 - b.h * 0.9, 0.25, 1);
      c.save(); c.globalAlpha = 0.28 * k * (b.state === 'free' ? U.clamp((1.4 - b.t) * 3, 0, 1) : 1);
      c.beginPath(); c.ellipse(x, y, r * (1.3 - k * 0.3), r * 0.38, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
    }
    function drawBall(c, b) {
      const q = cam(), [x, y, p] = proj(q, b.X, b.Z, b.h), r = BR * p * q.U;
      if (b.state === 'free') c.globalAlpha = U.clamp((1.4 - b.t) * 3, 0, 1);
      if (b.state === 'fly') {
        const hot = streak[b.p] >= 2;
        TP.trailOf(b, hot ? 0.22 : 0.14).draw(c, x, y, r * 0.95, hot ? '#ffb340' : 'rgba(255,255,255,.8)', hot ? 0.7 : 0.35);
        if (hot) for (let i = 0; i < 3; i++) U.circle(c, x + U.rand(-1, 1) * r * 0.6, y + r * U.rand(0.2, 0.9), r * U.rand(0.25, 0.5), U.pick(['#ffd23f', '#ff8a3d', '#ff5d2a']));
      }
      TP.drawBasketball(c, x, y, r, b.rot, Math.max(1.5, TP.lw * p));
      c.globalAlpha = 1;
    }

    function drawSide(c, p) {
      const q = cam(), lw = TP.lw;
      drawArena(c, p);
      const mine = balls.filter(b => b.p === p);
      for (const b of mine) drawShadow(c, b);
      // painter's order: far balls, back of the hoop, balls inside the net, front of the hoop, near balls
      const behind = b => b.state !== 'in' && b.Z > ZR + 0.02 && b.h > HR - 0.3;
      for (const b of mine) if (behind(b)) drawBall(c, b);
      drawGoal(c, p, 'back');
      for (const b of mine) if (b.state === 'in') drawBall(c, b);
      drawGoal(c, p, 'front');
      for (const b of mine) if (!behind(b) && b.state !== 'in') drawBall(c, b);
      const tr = trails[p];
      if (tr && tr.length > 1) for (let i = 1; i < tr.length; i++) { const a = 1 - tr[i].t / 0.25; if (a > 0) U.line(c, tr[i - 1].x, tr[i - 1].y, tr[i].x, tr[i].y, lw * 2.2 * a, `rgba(255,255,255,${a * 0.6})`); }
      for (const pp of pops) if (pp.p === p) {
        const k = U.back(Math.min(1, pp.t * 4)); c.save(); c.globalAlpha = U.clamp((1.1 - pp.t) * 3, 0, 1);
        U.otext(c, pp.text, pp.x, pp.y - pp.t * 30, U.clamp(q.W * 0.07, 18, 30) * k, pp.gold ? '#ffd23f' : '#fff'); c.restore();
      }
      if (api.round === 0 && made[p] === 0 && timeLeft > TIME - 4 && !(p === 2 && api.bot)) {
        const [, by] = proj(q, X0, Z0, H0);
        U.pill(c, 'FLICK UP ↑', q.W / 2, by - q.U * 0.12, U.clamp(q.W * 0.045, 12, 18) * 0.8, TP.INK);
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw;
      if (!balls) { c.fillStyle = '#2c2f4a'; c.fillRect(0, 0, W, H); return; }
      for (const p of [1, 2]) {
        c.save(); if (p === 2) { c.translate(W, H); c.rotate(Math.PI); }
        c.beginPath(); c.rect(0, H / 2, W, H / 2); c.clip();
        drawSide(c, p);
        c.restore();
      }
      U.line(c, 0, H / 2, W, H / 2, lw * 1.4, TP.INK, 'butt');
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { made, balls: balls.length }; } };
  },
});

TP.drawBasketball = function (c, x, y, r, rot, lw) {
  const U = TP.util;
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffb070'); g.addColorStop(0.6, '#f47c2c'); g.addColorStop(1, '#c9561a');
  U.disc(c, x, y, r, g, lw);
  c.save(); c.beginPath(); c.arc(x, y, Math.max(0.5, r - lw * 0.4), 0, 7); c.clip();
  c.translate(x, y); c.rotate(rot);
  c.strokeStyle = TP.INK; c.lineWidth = Math.max(1.2, lw * 0.55);
  c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke();
  c.beginPath(); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
  c.beginPath(); c.arc(-r * 1.25, 0, r * 0.85, -1, 1); c.stroke();
  c.beginPath(); c.arc(r * 1.25, 0, r * 0.85, Math.PI - 1, Math.PI + 1); c.stroke();
  c.restore();
  c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.16, -0.6, 0, 7); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill();
};
