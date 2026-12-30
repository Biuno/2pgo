TP.register({
  id: 'pingpong', name: 'Ping Pong', color: '#3d405b', target: 7, realtime: true, pointDelay: 1.2,
  how: 'Move your bat into the ball after it bounces',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.22, h * 0.1, w * 0.56, h * 0.8, 10, '#2a9d8f');
    U.line(c, w / 2, h * 0.12, w / 2, h * 0.88, 3, 'rgba(255,255,255,.7)', 'butt');
    U.box(c, w * 0.16, h * 0.48, w * 0.68, h * 0.04, 4, '#fff', 4);
    const bat = (x, y, p, up) => {
      U.box(c, x - 7, up ? y : y - h * 0.16, 14, h * 0.16, 5, '#c98a4b', 4);
      U.disc(c, x, y, h * 0.1, TP.color(p), 5);
    };
    bat(w * 0.36, h * 0.24, 2, false); bat(w * 0.62, h * 0.76, 1, true);
    U.circle(c, w * 0.55, h * 0.36, h * 0.03, 'rgba(0,0,0,.3)');
    U.disc(c, w * 0.53, h * 0.32, h * 0.035, '#fff', 4);
  },
  create(api) {
    const U = TP.util;
    let ball, bats, server, serveT, lastHit, bounced, pending, botPlan, trail, netFlash;

    const dims = () => {
      const W = api.W, H = api.H;
      const tw = Math.min(W * 0.74, H * 0.42), th = Math.min(H * 0.62, tw * 1.75);
      return { W, H, tw, th, x0: (W - tw) / 2, y0: (H - th) / 2, net: H / 2, R: tw * 0.12, r: Math.max(6, tw * 0.032), g: H * 2.4, netH: tw * 0.05 };
    };
    const onTable = (d, x, y) => x >= d.x0 && x <= d.x0 + d.tw && y >= d.y0 && y <= d.y0 + d.th;
    const sideOf = (d, y) => (y > d.net ? 1 : 2);

    function reset() {
      const d = dims();
      server = api.round % 2 === 0 ? 1 : 2;
      bats = {
        1: { x: d.W / 2, y: d.y0 + d.th + d.R * 0.6, vx: 0, vy: 0, px: d.W / 2, py: 0 },
        2: { x: d.W / 2, y: d.y0 - d.R * 0.6, vx: 0, vy: 0, px: d.W / 2, py: 0 },
      };
      const sy = server === 1 ? d.net + d.th * 0.36 : d.net - d.th * 0.36;
      ball = { x: d.W / 2 + U.rand(-0.15, 0.15) * d.tw, y: sy, z: d.R, vx: 0, vy: 0, vz: 0, serve: true };
      serveT = 0; lastHit = 0; bounced = false; pending = null; botPlan = null; trail = []; netFlash = 0;
    }

    function hit(s, d) {
      const b = bats[s], dir = s === 1 ? -1 : 1;
      const swing = U.clamp((dir * b.vy) / d.H, 0, 1.5);
      const power = U.clamp(swing / 1.2, 0, 1);
      const vy = d.H * (0.6 + 0.55 * power);
      const yLand = d.net + dir * d.th * (0.14 + 0.3 * power + U.rand(0, 0.06));
      const T = Math.abs(yLand - ball.y) / vy;
      const z0 = Math.max(ball.z, d.r);
      ball.z = z0;
      ball.vy = dir * vy;
      const off = U.clamp((ball.x - b.x) / (d.R + d.r), -1, 1);
      const xLand = d.W / 2 + off * d.tw * 0.47 + U.clamp(b.vx * 0.04, -d.tw * 0.1, d.tw * 0.1);
      ball.vx = (xLand - ball.x) / T;
      ball.vz = (d.g * T * T / 2 - z0) / T;
      ball.serve = false; lastHit = s; bounced = false;
      api.sfx('hit'); api.buzz(10);
      api.burst(ball.x, ball.y - ball.z * 0.8, '#fff', 8, 0.6, 0.8);
      if (power > 0.75) api.shake(3);
      botPlan = null;
    }

    function fault(winner, note) { if (!pending) pending = { w: winner, t: 0.45, note }; }

    // predict where the ball can be hit by the bot after it bounces on the bot's side
    function predict(d) {
      const b = { ...ball }; let bouncedAt = -1;
      for (let t = 0; t < 2.5; t += 1 / 120) {
        b.vz -= d.g / 120; b.x += b.vx / 120; b.y += b.vy / 120; b.z += b.vz / 120;
        if (b.z <= 0) {
          if (!onTable(d, b.x, b.y)) return null;
          b.z = 0; b.vz = -b.vz * 0.82;
          if (bouncedAt < 0) bouncedAt = t; else return null;
        }
        if (bouncedAt >= 0 && (t - bouncedAt > 0.16 || b.y < d.y0 + d.th * 0.06)) return { x: b.x, y: b.y, t };
      }
      return null;
    }

    function moveBat(s, tx, ty, maxSp, dt, d) {
      const b = bats[s];
      tx = U.clamp(tx, d.R * 0.6, d.W - d.R * 0.6);
      ty = s === 1 ? U.clamp(ty, d.net + d.R * 0.5, d.H - api.inset.b - d.R * 0.6) : U.clamp(ty, api.inset.t + d.R * 0.6, d.net - d.R * 0.5);
      let dx = tx - b.x, dy = ty - b.y; const l = Math.hypot(dx, dy), m = maxSp * dt;
      if (l > m) { dx *= m / l; dy *= m / l; }
      b.x += dx; b.y += dy;
    }

    function update(dt) {
      const d = dims(), k = api.keys;
      netFlash = Math.max(0, netFlash - dt);
      for (const s of [1, 2]) { bats[s].px = bats[s].x; bats[s].py = bats[s].y; }

      for (const s of [1, 2]) {
        if (s === 2 && api.bot) {
          const sp = [1.5, 2.3, 3.4][api.diff] * d.W, err = [0.9, 0.5, 0.15][api.diff] * d.R;
          let tx = d.W / 2, ty = d.y0 - d.R * 0.4;
          if (ball.serve && server === 2) {
            const ready = serveT > 0.7;
            tx = ball.x; ty = ready ? ball.y + d.R : ball.y - d.R * 1.6;
          } else if (!pending && lastHit === 1) {
            if (!botPlan) { const p = predict(d); const miss = Math.random() < [0.2, 0.1, 0.04][api.diff];
              botPlan = !p ? { miss: true } : { ...p, miss: false, ex: miss ? U.pick([-1, 1]) * d.R * 2.4 : U.rand(-1, 1) * err + (api.diff ? U.pick([-1, 1]) * U.rand(0.15, 0.25 + 0.25 * api.diff) * d.R : 0) }; }
            if (!botPlan.miss) {
              tx = (bounced && Math.abs(botPlan.ex) < d.R ? ball.x : botPlan.x) + botPlan.ex;
              ty = bounced ? ball.y + d.R * 0.9 : botPlan.y - d.R * 0.9;
            }
          }
          moveBat(2, tx, ty, sp, dt, d);
          continue;
        }
        let p = null;
        for (const q of api.pointers.values()) if (q.side === s) p = q;
        if (p) moveBat(s, p.x, p.y - (s === 1 ? 1 : -1) * d.R * 0.4, d.H * 5, dt, d);
        else {
          const up = s === 1 ? k.has('ArrowUp') || (api.bot && k.has('w')) : k.has('w');
          const dn = s === 1 ? k.has('ArrowDown') || (api.bot && k.has('s')) : k.has('s');
          const lf = s === 1 ? k.has('ArrowLeft') || (api.bot && k.has('a')) : k.has('a');
          const rt = s === 1 ? k.has('ArrowRight') || (api.bot && k.has('d')) : k.has('d');
          const vx = (rt ? 1 : 0) - (lf ? 1 : 0), vy = (dn ? 1 : 0) - (up ? 1 : 0);
          if (vx || vy) moveBat(s, bats[s].x + vx * d.H, bats[s].y + vy * d.H, d.H * 1.3, dt, d);
        }
      }
      for (const s of [1, 2]) {
        const b = bats[s];
        b.vx = U.lerp(b.vx, (b.x - b.px) / dt, 0.5); b.vy = U.lerp(b.vy, (b.y - b.py) / dt, 0.5);
      }

      if (pending) {
        pending.t -= dt;
        ball.vz -= d.g * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z = Math.max(0, ball.z + ball.vz * dt);
        if (ball.z === 0) { ball.vz = Math.abs(ball.vz) * 0.4; ball.vx *= 0.8; ball.vy *= 0.8; }
        if (pending.t <= 0) { const w = pending.w; pending = null; api.point(w, w ? undefined : undefined); }
        return;
      }

      if (ball.serve) {
        serveT += dt;
        ball.z = d.R * 0.9 + Math.abs(Math.sin(serveT * 4)) * d.R * 0.6;
        const b = bats[server];
        if (U.dist(b.x, b.y, ball.x, ball.y) < d.R + d.r) hit(server, d);
        else if (serveT > 6) { b.vy = (server === 1 ? -1 : 1) * d.H * 0.5; hit(server, d); }
        return;
      }

      const steps = 3, h = dt / steps;
      for (let i = 0; i < steps && !pending; i++) {
        const prevY = ball.y;
        ball.vz -= d.g * h; ball.x += ball.vx * h; ball.y += ball.vy * h; ball.z += ball.vz * h;
        // net
        if ((prevY - d.net) * (ball.y - d.net) <= 0 && ball.z < d.netH && onTable(d, ball.x, d.net)) {
          ball.vy *= -0.15; ball.vx *= 0.3; netFlash = 0.4; api.sfx('wall');
          fault(lastHit === 1 ? 2 : 1); break;
        }
        // table / floor
        if (ball.z <= 0 && ball.vz < 0) {
          if (onTable(d, ball.x, ball.y)) {
            ball.z = 0; ball.vz = -ball.vz * 0.82; api.sfx('wall');
            api.ripple(ball.x, ball.y, 'rgba(255,255,255,.7)', d.r * 2.5);
            const side = sideOf(d, ball.y);
            if (side === lastHit) fault(lastHit === 1 ? 2 : 1);
            else if (bounced) fault(lastHit);
            else bounced = true;
          } else {
            ball.z = 0; ball.vz = Math.abs(ball.vz) * 0.35;
            fault(bounced ? lastHit : (lastHit === 1 ? 2 : 1));
          }
        }
        // bats
        for (const s of [1, 2]) {
          if (s === lastHit || !bounced) continue;
          const b = bats[s];
          if (U.dist(b.x, b.y, ball.x, ball.y) < d.R + d.r && ball.z < d.R * 2.2) { hit(s, d); break; }
        }
      }
      trail.push({ x: ball.x, y: ball.y - ball.z * 0.8 }); if (trail.length > 7) trail.shift();
    }

    function updateAfterPoint() { /* keep frozen */ }

    function drawBat(c, s, d) {
      const b = bats[s], lw = TP.lw, dir = s === 1 ? 1 : -1;
      const tilt = U.clamp(b.vx / d.W, -0.6, 0.6) * 0.5;
      c.save(); c.translate(b.x, b.y); c.rotate(tilt * dir);
      U.circle(c, 0, lw * 2.5, d.R, 'rgba(0,0,0,.22)');
      U.box(c, -d.R * 0.17, dir * d.R * 0.75, d.R * 0.34, dir * d.R * 0.9, d.R * 0.12, '#c98a4b');
      if (dir < 0) U.box(c, -d.R * 0.17, -d.R * 1.65, d.R * 0.34, d.R * 0.9, d.R * 0.12, '#c98a4b');
      U.disc(c, 0, 0, d.R, TP.color(s));
      U.ring(c, 0, 0, d.R * 0.72, lw * 0.8, TP.dark(s));
      U.circle(c, -d.R * 0.32, -d.R * 0.35, d.R * 0.18, 'rgba(255,255,255,.3)');
      c.restore();
    }

    function draw(c) {
      const d = dims(), lw = TP.lw;
      c.fillStyle = '#3d405b'; c.fillRect(0, 0, d.W, d.H);
      U.halves(c, d.W, d.H, 0.1);
      c.fillStyle = 'rgba(255,255,255,.04)';
      for (let y = 0; y < d.H; y += 40) c.fillRect(0, y, d.W, 20);
      // table
      U.box(c, d.x0, d.y0 + lw * 4, d.tw, d.th, 10, '#1d2235', 0);
      U.box(c, d.x0, d.y0, d.tw, d.th, 10, '#2a9d8f');
      c.strokeStyle = '#fff'; c.lineWidth = lw * 1.1;
      c.strokeRect(d.x0 + lw * 2, d.y0 + lw * 2, d.tw - lw * 4, d.th - lw * 4);
      U.line(c, d.W / 2, d.y0 + lw * 2, d.W / 2, d.y0 + d.th - lw * 2, lw * 0.8, 'rgba(255,255,255,.8)', 'butt');
      if (!ball) return;
      // ball shadow
      const sh = 1 - Math.min(0.5, ball.z / (d.H * 0.4));
      c.save(); c.globalAlpha = 0.35 * sh; c.beginPath(); c.ellipse(ball.x, ball.y, d.r * sh, d.r * 0.7 * sh, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
      // net (drawn before far bat for depth)
      const nY = d.net;
      U.box(c, d.x0 - d.tw * 0.06, nY - d.netH * 0.5, d.tw * 1.12, d.netH, d.netH * 0.3, netFlash > 0 ? '#ffd23f' : '#f1f1f1');
      c.strokeStyle = 'rgba(27,31,46,.25)'; c.lineWidth = 1;
      for (let x = d.x0; x < d.x0 + d.tw; x += 6) { c.beginPath(); c.moveTo(x, nY - d.netH * 0.4); c.lineTo(x, nY + d.netH * 0.4); c.stroke(); }
      for (const s of [2, 1]) {
        const b = bats[s], dir = s === 1 ? 1 : -1, r = d.R * 0.85, won = ball.serve && server !== s;
        const y = U.clamp(b.y + dir * d.R * 1.25, api.inset.t + r * 1.3, d.H - api.inset.b - r * 1.3);
        TP.drawBuddy(c, U.clamp(b.x - d.R * 1.75, r, d.W - r), y, r, TP.color(s), { mood: 'happy', flip: s === 2 && api.pvp, lx: U.clamp((ball.x - b.x) / 120, -1, 1) * (s === 2 && api.pvp ? -1 : 1), ly: -0.6 });
      }
      drawBat(c, 2, d); drawBat(c, 1, d);
      const scale = 1 + ball.z / (d.H * 0.8);
      if (!ball.serve) TP.trailOf(ball, 0.14).draw(c, ball.x, ball.y - ball.z * 0.8, d.r * scale, '#ffffff', 0.6);
      U.disc(c, ball.x, ball.y - ball.z * 0.8, d.r * scale, '#fff', lw * 0.8);
      if (ball.serve) {
        const fs = U.clamp(d.tw * 0.05, 11, 15);
        const isBot = api.bot && server === 2;
        if (!isBot) {
          const y = server === 1 ? d.y0 + d.th + (d.H - d.y0 - d.th) * 0.55 : d.y0 * 0.45;
          U.pill(c, 'HIT THE BALL TO SERVE', d.W / 2, y, fs, TP.color(server), '#fff', server === 2 && api.pvp);
        }
      }
    }

    return { reset, update, updateAfterPoint, draw, _s: () => ({ ball, bats, lastHit, bounced, pending, server }) };
  },
});
