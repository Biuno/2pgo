TP.register({
  id: 'penalty', name: 'Penalty Kicks', color: '#4cc36a', target: 5, realtime: true, pointDelay: 1.3,
  how: 'Shooter: flick the ball. Keeper: slide to block.',
  keys: 'Shooter Space  ·  Keeper ← → / A D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = 'rgba(255,255,255,.15)'; for (let y = 0; y < h; y += 40) c.fillRect(0, y, w, 20);
    U.box(c, w * 0.18, h * 0.1, w * 0.64, h * 0.16, 8, 'rgba(255,255,255,.35)');
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2;
    for (let x = w * 0.22; x < w * 0.8; x += 14) { c.beginPath(); c.moveTo(x, h * 0.11); c.lineTo(x, h * 0.25); c.stroke(); }
    U.line(c, w * 0.18, h * 0.26, w * 0.82, h * 0.26, 8, '#fff', 'butt');
    U.box(c, w * 0.52, h * 0.23, w * 0.2, h * 0.08, 10, TP.P2);
    U.disc(c, w * 0.4, h * 0.66, h * 0.09, '#fff');
    U.circle(c, w * 0.4, h * 0.66, h * 0.03, TP.INK);
    U.line(c, w * 0.4, h * 0.55, w * 0.33, h * 0.38, 6, 'rgba(255,255,255,.7)');
  },
  create(api) {
    const U = TP.util;
    let shooter, keeper, ball, kx, kTarget, phase, resT, result, drag, botShotT, botKeepT, botKX, aimX, shotClock, kv = 0, kickT = 9, netHit = null, crowdT = 0;

    // frame: shooter always at the bottom, goal at the top. P2 shooting = flipped vertically.
    const F = () => {
      const W = api.W, H = api.H;
      const top = (shooter === 1 ? api.inset.t : api.inset.b) + H * 0.06;
      const gw = Math.min(W * 0.66, 380), gy = top + H * 0.08;
      return { W, H, cx: W / 2, gw, gy, gTop: top, r: U.clamp(Math.min(W, H) * 0.04, 12, 22),
        kw: gw * 0.26, kh: Math.max(16, H * 0.028), ky: gy + Math.max(16, H * 0.028) * 1.1, by: H * 0.74 };
    };
    const fy = y => (shooter === 1 ? y : api.H - y);

    function reset() {
      shooter = api.round % 2 === 0 ? 1 : 2; keeper = shooter === 1 ? 2 : 1;
      const f = F();
      ball = { x: f.cx, y: f.by, vx: 0, vy: 0, spin: 0, rot: 0, z: 0 };
      kx = f.cx; kTarget = f.cx; phase = 'aim'; resT = 0; drag = null; aimX = 0; shotClock = 6;
      botShotT = U.rand(0.9, 1.6); botKeepT = 0; botKX = f.cx; kv = 0; kickT = 9; netHit = null; crowdT = 0;
    }

    const botIs = s => api.bot && s === 2;

    function shoot(vx, vy) {
      const f = F();
      const sp = Math.hypot(vx, vy), mx = f.H * 2.3, mn = f.H * 0.9;
      const k = sp > mx ? mx / sp : sp < mn ? mn / sp : 1;
      ball.vx = vx * k; ball.vy = vy * k; ball.spin = U.clamp(vx / f.W, -3, 3);
      phase = 'flight'; kickT = 0; api.sfx('dash'); api.buzz(12);
      api.burst(ball.x, fy(ball.y + f.r), '#fff', 8, 0.6);
      botKeepT = [0.26, 0.15, 0.07][api.diff];
    }

    function finish(res) {
      if (phase === 'done') return;
      phase = 'done'; result = res; resT = 0.55;
      const f = F();
      if (res === 'goal') { netHit = { x: ball.x, t: 0 }; crowdT = 1.5; api.shake(8); api.burst(ball.x, fy(ball.y), TP.color(shooter), 24, 1.3); }
      else if (res === 'save') { api.shake(5); api.burst(ball.x, fy(ball.y), TP.color(keeper), 14, 1); }
      api.sfx(res === 'goal' ? 'score' : 'hit');
    }

    function update(dt) {
      const f = F(), k = api.keys, kx0 = kx;
      // keeper control
      if (botIs(keeper)) {
        if (phase === 'flight') {
          botKeepT -= dt;
          if (botKeepT <= 0) {
            const t = (ball.y - f.ky) / Math.max(1, -ball.vy);
            botKX = ball.x + ball.vx * t + U.rand(-1, 1) * f.kw * [0.6, 0.3, 0.08][api.diff];
            botKeepT = 0.12;
          }
        } else if (phase === 'aim') botKX = f.cx + Math.sin(performance.now() / 500) * f.gw * 0.12;
        kTarget = botKX;
        kx += U.clamp(kTarget - kx, -[0.7, 1.1, 1.6][api.diff] * f.W * dt, [0.7, 1.1, 1.6][api.diff] * f.W * dt);
      } else {
        let px = null;
        for (const p of api.pointers.values()) if (p.side === keeper || (api.bot && keeper === 1)) px = p.x;
        const lk = keeper === 1 ? (k.has('ArrowLeft') || (api.bot && k.has('a'))) : k.has('a');
        const rk = keeper === 1 ? (k.has('ArrowRight') || (api.bot && k.has('d'))) : k.has('d');
        if (px !== null) kTarget = px; else if (lk || rk) kTarget = kx + ((rk ? 1 : 0) - (lk ? 1 : 0)) * f.W;
        const sp = f.W * 2.2 * dt;
        kx += U.clamp(kTarget - kx, -sp, sp);
      }
      kx = U.clamp(kx, f.cx - f.gw / 2 + f.kw / 2 - f.r, f.cx + f.gw / 2 - f.kw / 2 + f.r);
      kv = U.lerp(kv, (kx - kx0) / Math.max(dt, 1e-3), 1 - Math.exp(-12 * dt));
      kickT += dt; if (netHit) netHit.t += dt; crowdT = Math.max(0, crowdT - dt);

      if (phase === 'aim') {
        shotClock -= dt;
        if (botIs(shooter)) {
          botShotT -= dt;
          if (botShotT <= 0) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const tx = f.cx + side * f.gw * U.rand(0.1, [0.3, 0.38, 0.44][api.diff]);
            const ty = f.gy - f.r;
            const sp = f.H * [1.1, 1.45, 1.85][api.diff];
            const dx = tx - ball.x, dy = ty - ball.y, dl = Math.hypot(dx, dy);
            shoot(dx / dl * sp, dy / dl * sp);
          }
        } else if (shotClock <= 0) {
          shoot(U.rand(-0.15, 0.15) * f.H, -f.H * 0.9);
        }
      } else if (phase === 'flight') {
        const steps = 4, h = dt / steps;
        for (let i = 0; i < steps && phase === 'flight'; i++) {
          ball.vx += ball.spin * f.W * 0.25 * h;
          ball.x += ball.vx * h; ball.y += ball.vy * h; ball.rot += (ball.vx + ball.vy) * h * 0.05;
          ball.z = Math.min(1, (f.by - ball.y) / (f.by - f.gy));
          // keeper
          const kx0 = kx - f.kw / 2, ky0 = f.ky - f.kh / 2;
          const nx = U.clamp(ball.x, kx0, kx0 + f.kw), ny = U.clamp(ball.y, ky0, ky0 + f.kh);
          if (U.dist(ball.x, ball.y, nx, ny) < f.r && ball.vy < 0) {
            ball.vy = Math.abs(ball.vy) * 0.45; ball.vx = (ball.x - kx) * 4;
            finish('save');
            break;
          }
          // posts
          for (const px of [f.cx - f.gw / 2, f.cx + f.gw / 2]) {
            if (U.dist(ball.x, ball.y, px, f.gy) < f.r + 5) { ball.vy = Math.abs(ball.vy) * 0.5; ball.vx = (ball.x - px) * 6; api.shake(4); finish('miss'); }
          }
          if (ball.y < f.gy - f.r * 0.5 && phase === 'flight') finish(Math.abs(ball.x - f.cx) < f.gw / 2 ? 'goal' : 'miss');
          if (ball.x < -f.r || ball.x > f.W + f.r) finish('miss');
        }
      } else if (phase === 'done') {
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (result === 'goal') { ball.vx *= Math.exp(-8 * dt); ball.vy *= Math.exp(-8 * dt); ball.y = Math.max(ball.y, f.gTop + f.r); }
        else { ball.vx *= Math.exp(-2 * dt); ball.vy *= Math.exp(-2 * dt); }
        resT -= dt;
        if (resT <= 0) {
          resT = 99;
          if (result === 'goal') api.point(shooter, 'GOAL!');
          else api.point(keeper, result === 'save' ? 'SAVED!' : 'MISSED!');
        }
      }
    }
    function updateAfterPoint(dt) { ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.vx *= Math.exp(-3 * dt); ball.vy *= Math.exp(-3 * dt); }

    function onDown(p) {
      if (phase !== 'aim') return;
      const isShooter = api.bot ? shooter === 1 : p.side === shooter;
      if (!isShooter) return;
      drag = { id: p.id, x0: p.x, y0: fy(p.y), t0: performance.now(), x: p.x, y: fy(p.y) };
    }
    function onMove(p) { if (drag && p.id === drag.id) { drag.x = p.x; drag.y = fy(p.y); aimX = drag.x - drag.x0; } }
    function onUp(p) {
      if (!drag || p.id !== drag.id || phase !== 'aim') return;
      const dx = p.x - drag.x0, dy = fy(p.y) - drag.y0, dtm = Math.max(0.06, (performance.now() - drag.t0) / 1000);
      drag = null;
      if (dy > -18) return; // must flick towards the goal
      shoot(dx / dtm, dy / dtm);
    }
    function onKey(key) {
      if (phase !== 'aim') return;
      const shooterKey = (shooter === 1 && (key === ' ' || key === 'ArrowUp')) || (shooter === 2 && !api.bot && key === 'w');
      if (shooterKey) { const f = F(); shoot(U.rand(-0.35, 0.35) * f.H, -f.H * 1.5); }
    }

    function drawKeeper(c, f) {
      const lw = TP.lw, col = TP.color(keeper), h = f.kh, lean = U.clamp(kv / (f.W * 2.2), -1, 1);
      const reach = Math.abs(lean) > 0.35 ? 1 + (Math.abs(lean) - 0.35) * 0.35 : 1;
      c.save(); c.translate(kx, f.ky);
      c.save(); c.globalAlpha = 0.22; c.beginPath(); c.ellipse(lw * 2, h * 0.9, f.kw * 0.45, h * 0.35, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
      c.rotate(lean * 0.55);
      // legs
      for (const e of [-1, 1]) { U.line(c, e * h * 0.3, h * 0.2, e * h * (0.45 + Math.abs(lean) * 0.4), h * 1.0, lw * 2.4, TP.INK); U.line(c, e * h * 0.3, h * 0.2, e * h * (0.45 + Math.abs(lean) * 0.4), h * 1.0, lw * 1.2, '#2b2f45'); }
      // arms out to the gloves, stretched further in a dive
      const ax = f.kw / 2 * reach - h * 0.45;
      for (const e of [-1, 1]) {
        const up = (e * lean > 0 ? -0.5 : 0.2) * h;
        U.line(c, 0, -h * 0.15, e * ax, -h * 0.25 + up, lw * 3, TP.INK); U.line(c, 0, -h * 0.15, e * ax, -h * 0.25 + up, lw * 1.7, col);
        U.disc(c, e * ax, -h * 0.25 + up, h * 0.42, '#fff', lw * 0.8); U.circle(c, e * ax, -h * 0.25 + up, h * 0.2, TP.light(keeper));
      }
      // body and head
      U.disc(c, 0, 0, h * 0.72, col, lw * 0.9);
      U.box(c, -h * 0.45, -h * 0.12, h * 0.9, h * 0.16, h * 0.05, 'rgba(255,255,255,.35)', 0);
      U.disc(c, 0, -h * 0.95, h * 0.45, '#f3c9a1', lw * 0.8);
      c.beginPath(); c.arc(0, -h * 1.0, h * 0.45, Math.PI * 1.05, Math.PI * 1.95); c.lineTo(0, -h * 1.1); c.closePath(); c.fillStyle = '#3a2a22'; c.fill();
      c.restore();
    }
    function drawKicker(c, f) {
      const lw = TP.lw, col = TP.color(shooter), s = f.r * 1.25;
      // run-up and kick: the kicker steps toward the ball, swings a leg, follows through
      const k = U.clamp(kickT / 0.35, 0, 1), run = phase === 'aim' ? 0 : U.ease(Math.min(1, kickT / 0.15));
      const x = f.cx - s * 1.1 + run * s * 0.5, y = f.by + s * 2.4 - run * s * 1.0;
      c.save(); c.translate(x, y);
      c.save(); c.globalAlpha = 0.2; c.beginPath(); c.ellipse(0, s * 0.9, s * 0.9, s * 0.3, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
      const swing = phase === 'aim' ? Math.sin(performance.now() / 300) * 0.1 : -1.2 + k * 1.6;
      U.line(c, -s * 0.25, s * 0.2, -s * 0.35, s * 0.95, lw * 2.4, TP.INK); U.line(c, -s * 0.25, s * 0.2, -s * 0.35, s * 0.95, lw * 1.2, '#2b2f45');
      const lx = s * 0.25 + Math.sin(swing) * s * 0.8, ly = s * 0.2 + Math.cos(swing) * s * 0.75;
      U.line(c, s * 0.25, s * 0.2, lx, ly, lw * 2.4, TP.INK); U.line(c, s * 0.25, s * 0.2, lx, ly, lw * 1.2, '#2b2f45');
      U.disc(c, lx, ly, s * 0.16, '#fff', lw * 0.5);
      U.disc(c, 0, 0, s * 0.7, col, lw * 0.9);
      U.box(c, -s * 0.3, -s * 0.35, s * 0.6, s * 0.4, s * 0.1, 'rgba(255,255,255,.35)', 0);
      U.disc(c, 0, -s * 0.72, s * 0.38, '#3a2a22', lw * 0.7);
      c.restore();
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, tt = performance.now() / 1000;
      // mowed pitch
      c.fillStyle = '#3fb35f'; c.fillRect(0, 0, W, H);
      for (let y = 0, i = 0; y < H; y += H / 12, i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.04)'; c.fillRect(0, y, W, H / 12); }
      if (!ball) return;
      const f = F();
      c.save();
      if (shooter === 2) { c.translate(0, H); c.scale(1, -1); }
      // stands behind the goal: crowd and ad boards in the keeper's colour
      const sb = f.gTop - H * 0.012;
      c.fillStyle = '#23263c'; c.fillRect(0, -H, W, sb + H);
      for (let r = 0; r < 4; r++) for (let x = (r % 2) * 7 + 4, i = 0; x < W; x += 14, i++) {
        const y = sb - H * 0.016 - r * 12 - (crowdT > 0 ? Math.max(0, Math.sin(tt * 12 + i)) * 4 * (crowdT / 1.5) : 0);
        if (y < -10) continue;
        U.circle(c, x, y, 4.5, (i * 3 + r) % 4 === 0 ? TP.color(shooter) : (i + r) % 5 === 0 ? TP.color(keeper) : '#3d4266');
      }
      const ab = H * 0.014;
      c.fillStyle = TP.color(keeper); c.fillRect(0, sb, W, ab);
      c.fillStyle = 'rgba(255,255,255,.5)'; for (let x = ((tt * 40) % 60) - 60; x < W; x += 60) c.fillRect(x, sb + ab * 0.35, 30, ab * 0.3);
      // pitch lines
      const lc = 'rgba(255,255,255,.9)';
      c.lineWidth = lw; c.strokeStyle = lc;
      c.strokeRect(f.cx - f.gw * 0.85, f.gy, f.gw * 1.7, H * 0.32);
      c.strokeRect(f.cx - f.gw * 0.62, f.gy, f.gw * 1.24, H * 0.13);
      U.line(c, 0, f.gy, W, f.gy, lw, lc, 'butt');
      U.circle(c, f.cx, f.by, lw * 1.6, lc);
      c.beginPath(); c.arc(f.cx, f.gy + H * 0.32, f.gw * 0.35, 0, Math.PI); c.stroke();
      // goal: net running back to a narrower back bar, bulging where a goal went in
      const back = f.gTop, bw = f.gw * 0.86, bulge = netHit ? Math.sin(Math.min(1, netHit.t * 3) * Math.PI) * (1 - Math.min(1, netHit.t)) * (f.gy - f.gTop) * 0.5 + (netHit.t > 0.33 ? (f.gy - f.gTop) * 0.15 : 0) : 0;
      const nx = x => netHit ? Math.exp(-Math.pow((x - netHit.x) / (f.gw * 0.18), 2)) * bulge : 0;
      c.save(); c.beginPath(); c.moveTo(f.cx - f.gw / 2, f.gy); c.lineTo(f.cx - bw / 2, back); c.lineTo(f.cx + bw / 2, back); c.lineTo(f.cx + f.gw / 2, f.gy); c.closePath();
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(); c.clip();
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.3;
      for (let i = 0; i <= 18; i++) { const k = i / 18, x0 = f.cx - f.gw / 2 + k * f.gw, x1 = f.cx - bw / 2 + k * bw; c.beginPath(); c.moveTo(x0, f.gy); c.lineTo(x1, back - nx(x1)); c.stroke(); }
      for (let j = 0; j <= 5; j++) { const k = j / 5; c.beginPath(); for (let i = 0; i <= 18; i++) { const w2 = U.lerp(f.gw, bw, k), x = f.cx - w2 / 2 + i / 18 * w2; const y = U.lerp(f.gy, back, k) - nx(x) * k; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      c.restore();
      U.line(c, f.cx - bw / 2, back, f.cx + bw / 2, back, lw * 0.9, 'rgba(255,255,255,.8)');
      U.line(c, f.cx - f.gw / 2, f.gy, f.cx - bw / 2, back, lw * 0.9, 'rgba(255,255,255,.8)');
      U.line(c, f.cx + f.gw / 2, f.gy, f.cx + bw / 2, back, lw * 0.9, 'rgba(255,255,255,.8)');
      U.line(c, f.cx - f.gw / 2, f.gy + lw * 1.5, f.cx + f.gw / 2, f.gy + lw * 1.5, lw * 2.2, 'rgba(0,0,0,.18)');
      U.line(c, f.cx - f.gw / 2, f.gy, f.cx + f.gw / 2, f.gy, lw * 2.4 + lw * 2, TP.INK, 'round');
      U.line(c, f.cx - f.gw / 2, f.gy, f.cx + f.gw / 2, f.gy, lw * 2.4, '#fff', 'round');
      for (const e of [-1, 1]) U.disc(c, f.cx + e * f.gw / 2, f.gy, lw * 2.2, '#fff', lw);
      drawKeeper(c, f);
      // aim guide while dragging
      if (drag && phase === 'aim') {
        const dx = drag.x - drag.x0, dy = drag.y - drag.y0;
        if (dy < -10) {
          const l = Math.min(Math.hypot(dx, dy), H * 0.25), a = Math.atan2(dy, dx);
          for (let i = 1; i <= 8; i++) { const k = i / 8; U.circle(c, ball.x + Math.cos(a) * l * k, ball.y + Math.sin(a) * l * k, lw * (1.4 - k * 0.6), `rgba(255,255,255,${0.95 - k * 0.5})`); }
        }
      }
      // ball: lifts off the grass in flight, its shadow stays on the ground
      const br = f.r * (1 - ball.z * 0.28), lift = phase === 'flight' ? Math.sin(ball.z * Math.PI) * f.r * 1.4 : 0;
      c.save(); c.globalAlpha = 0.25; c.beginPath(); c.ellipse(ball.x + lw, ball.y + br * 0.5, br * 0.95, br * 0.45, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
      TP.trailOf(ball, 0.16).draw(c, ball.x, ball.y - lift, br, '#ffffff', 0.5);
      TP.drawSoccerBall(c, ball.x, ball.y - lift, br * (1 + lift / (f.r * 8)), ball.rot, lw * 0.8);
      if (phase !== 'done' || result !== 'goal') drawKicker(c, f);
      c.restore();

      // role labels (drawn upright for each player)
      if (phase === 'aim') {
        const fs = U.clamp(Math.min(W, H) * 0.034, 12, 15);
        const sY = shooter === 1 ? H * 0.9 - api.inset.b : H * 0.1 + api.inset.t;
        const kY = shooter === 1 ? H * 0.38 : H * 0.62;
        const sFlip = shooter === 2 && api.pvp, kFlip = keeper === 2 && api.pvp;
        if (!botIs(shooter)) U.pill(c, 'FLICK THE BALL TO SHOOT', W / 2, sY, fs, TP.color(shooter), '#fff', sFlip);
        if (!botIs(keeper)) U.pill(c, 'SLIDE TO SAVE', W / 2, kY, fs, TP.color(keeper), '#fff', kFlip);
      }
    }

    return { reset, update, updateAfterPoint, draw, onDown, onMove, onUp, onKey };
  },
});
