TP.register({
  id: 'bowling', name: 'Bowling', color: '#c98a4b', target: 1, realtime: false, pointDelay: 2,
  how: 'Slide to line up, flick up to bowl. 4 frames each.',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.28, -10, w * 0.44, h + 20, 0, '#f2cf96', 5);
    const pins = [[0.5, 0.42], [0.44, 0.33], [0.56, 0.33], [0.38, 0.24], [0.5, 0.24], [0.62, 0.24]];
    for (const [x, y] of pins) TP.drawPin(c, w * x, h * y, w * 0.045, 4, 0);
    U.disc(c, w * 0.52, h * 0.78, w * 0.1, TP.P1, 5);
    U.circle(c, w * 0.5, h * 0.75, w * 0.015, TP.INK); U.circle(c, w * 0.55, h * 0.75, w * 0.015, TP.INK); U.circle(c, w * 0.525, h * 0.8, w * 0.015, TP.INK);
  },
  create(api) {
    const U = TP.util, FRAMES = 4;
    let shooter, frame, roll, pins, ball, phase, settleT, scores, frameKnock, botT, msg, drag, endT;

    const geo = () => {
      const W = api.W, H = api.H;
      const lane = Math.min(W * 0.56, 250), pr = lane * 0.052;
      return { W, H, lane, x0: (W - lane) / 2, gut: lane * 0.13, pr, br: pr * 1.5, foul: H * 0.8, head: H * 0.3, top: H * 0.08 };
    };
    // the view is turned around when player 2 bowls in a 2-player game, so each player bowls "up"
    const flipped = () => shooter === 2 && api.pvp;
    const view = (x, y) => (flipped() ? [api.W - x, api.H - y] : [x, y]);

    function rack() {
      const g = geo(), out = [], cx = g.W / 2, dy = g.pr * 3.3, dx = g.pr * 2.0;
      for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) {
        const x = cx + (i * 2 - r) * dx, y = g.head - r * dy;
        out.push({ x, y, x0: x, y0: y, vx: 0, vy: 0, down: false, gone: false, rot: 0 });
      }
      return out;
    }

    function reset() {
      shooter = api.round % 2 === 0 ? 1 : 2; frame = { 1: 0, 2: 0 }; roll = 0;
      scores = { 1: [], 2: [] }; msg = null; endT = 0; drag = null;
      newFrame();
    }
    function newFrame() { pins = rack(); roll = 0; frameKnock = 0; newBall(); api.setTurn(shooter); botT = U.rand(0.9, 1.3); }
    function newBall() { const g = geo(); ball = { x: g.W / 2, y: g.foul, vx: 0, vy: 0, rot: 0, gutter: false }; phase = 'aim'; settleT = 0; }
    const total = p => scores[p].reduce((a, b) => a + b, 0);
    function info() { api.setInfo(1, total(1)); api.setInfo(2, total(2)); }

    function release(vx, vy) {
      const g = geo();
      if (vy > -180) return false;
      const sp = U.clamp(-vy, g.H * 0.7, g.H * 1.7);
      ball.vy = -sp; ball.vx = U.clamp(vx * 0.22, -g.lane * 0.7, g.lane * 0.7);
      phase = 'roll'; api.setTurn(0); api.sfx('dash'); api.buzz(10);
      return true;
    }

    function step(dt) {
      const g = geo(), L = g.x0, R = g.x0 + g.lane;
      // ball
      ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.rot += ball.vy * dt / g.br;
      if (!ball.gutter && (ball.x < L + g.gut * 0.2 || ball.x > R - g.gut * 0.2)) {
        ball.gutter = true; ball.vx = 0; ball.x = ball.x < g.W / 2 ? L - g.gut * 0.45 : R + g.gut * 0.45; api.sfx('bad');
        msg = { text: 'GUTTER', t: 0 };
      }
      const all = pins.filter(p => !p.gone);
      if (!ball.gutter) for (const p of all) collide(ball, p, g.br, g.pr, 0.25, true);
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) collide(all[i], all[j], g.pr, g.pr, 1, false);
      for (const p of all) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += Math.hypot(p.vx, p.vy) * dt * 0.05;
        const f = Math.exp(-2.6 * dt); p.vx *= f; p.vy *= f;
        if (!p.down && Math.hypot(p.x - p.x0, p.y - p.y0) > g.pr * 0.45) { p.down = true; api.sfx('wall'); }
        if (p.x < L - g.gut || p.x > R + g.gut || p.y < g.top - g.pr * 2) p.gone = true;
      }
    }
    function collide(a, b, ra, rb, massRatio, isBall) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = ra + rb;
      if (d >= min || d === 0) return;
      const nx = dx / d, ny = dy / d, o = min - d;
      if (isBall) { b.x += nx * o; b.y += ny * o; } else { a.x -= nx * o / 2; a.y -= ny * o / 2; b.x += nx * o / 2; b.y += ny * o / 2; }
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv >= 0) return;
      if (isBall) {
        // heavy ball: pins fly off, ball barely slows and deflects a little
        const j = -rv * 1.7;
        b.vx += nx * j; b.vy += ny * j; a.vx -= nx * j * 0.08; a.vy -= ny * j * 0.08;
        b.vx += U.rand(-1, 1) * 30;
        api.shake(2);
      } else {
        const j = -rv * 0.95; a.vx -= nx * j / 2; a.vy -= ny * j / 2; b.vx += nx * j / 2; b.vy += ny * j / 2;
      }
    }

    function endRoll() {
      const g = geo();
      const knocked = pins.filter(p => p.down || p.gone).length - frameKnock;
      frameKnock += knocked;
      const [sx, sy] = view(g.W / 2, g.head - g.pr * 4);
      if (roll === 0 && frameKnock === 10) {
        scores[shooter].push(20); msg = { text: 'STRIKE!', t: 0, big: true }; api.burst(sx, sy, '#ffd23f', 30, 1.3); api.shake(6); api.sfx('win'); api.buzz([30, 50, 30]);
        return nextShooter();
      }
      if (roll === 1) {
        const spare = frameKnock === 10;
        scores[shooter].push(spare ? 15 : frameKnock);
        msg = { text: spare ? 'SPARE!' : `${frameKnock} PINS`, t: 0, big: spare };
        if (spare) { api.burst(sx, sy, '#34d17a', 20, 1); api.sfx('score'); }
        return nextShooter();
      }
      msg = { text: knocked ? `${knocked} DOWN` : (ball.gutter ? 'GUTTER' : 'MISS'), t: 0 };
      // second ball: clear the fallen pins
      roll = 1;
      later = () => { pins = pins.filter(p => !p.down && !p.gone); pins.forEach(p => { p.vx = p.vy = 0; }); newBall(); api.setTurn(shooter); botT = U.rand(0.8, 1.2); };
      laterT = 0.9;
    }
    let later = null, laterT = 0;
    function nextShooter() {
      frame[shooter]++; info();
      const o = shooter === 1 ? 2 : 1;
      if (frame[1] >= FRAMES && frame[2] >= FRAMES) { endT = 1.8; return; }
      later = () => { shooter = frame[o] < FRAMES ? o : shooter; newFrame(); };
      laterT = 1.3;
    }

    function botBowl() {
      const g = geo(), sd = [0.32, 0.17, 0.08][api.diff] * g.lane * 0.3;
      const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283);
      let target = g.W / 2 + g.pr * 0.9;
      if (roll === 1) { const st = pins.filter(p => !p.down && !p.gone); if (st.length) target = st.reduce((a, p) => a + p.x, 0) / st.length; }
      ball.x = U.clamp(target + gauss() * sd, g.x0 + g.gut, g.x0 + g.lane - g.gut);
      release(gauss() * 40, -g.H * U.rand(1.1, 1.5));
    }

    function update(dt) {
      if (msg) msg.t += dt;
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const a = total(1), b = total(2); api.point(a > b ? 1 : b > a ? 2 : 0, `${a} : ${b}`); } return; }
      if (later) { laterT -= dt; if (laterT <= 0) { const f = later; later = null; f(); } }
      if (phase === 'roll') {
        const n = 4; for (let i = 0; i < n; i++) step(dt / n);
        const g = geo();
        if (ball.y < g.top - g.br * 2) {
          ball.vy = 0; ball.vx = 0;
          settleT += dt;
          const moving = pins.some(p => !p.gone && Math.hypot(p.vx, p.vy) > 8);
          if ((!moving && settleT > 0.5) || settleT > 2.5) { phase = 'done'; endRoll(); }
        }
      } else if (phase === 'aim' && !later && api.bot && shooter === 2) {
        botT -= dt; if (botT <= 0) { botT = 99; botBowl(); }
      }
    }

    function local(p) { return view(p.x, p.y); }
    function onDown(p) {
      if (phase !== 'aim' || later || endT || (api.bot && shooter === 2)) return;
      if (api.pvp && p.side !== shooter) return;
      const [x, y] = local(p);
      drag = { id: p.id, pts: [{ x, y, t: performance.now() }], bx: ball.x, sx: x };
    }
    function onMove(p) {
      if (!drag || drag.id !== p.id) return;
      const [x, y] = local(p), g = geo();
      drag.pts.push({ x, y, t: performance.now() }); if (drag.pts.length > 6) drag.pts.shift();
      // before flicking, sliding sideways lines the ball up
      ball.x = U.clamp(drag.bx + (x - drag.sx), g.x0 + g.gut * 0.6, g.x0 + g.lane - g.gut * 0.6);
    }
    function onUp(p) {
      if (!drag || drag.id !== p.id) return;
      const [x, y] = local(p); drag.pts.push({ x, y, t: performance.now() });
      const a = drag.pts[0], z = drag.pts[drag.pts.length - 1], dt = Math.max(0.016, (z.t - a.t) / 1000);
      drag = null;
      release((z.x - a.x) / dt, (z.y - a.y) / dt);
    }

    function draw(c) {
      const g = geo(), W = g.W, H = g.H, lw = TP.lw;
      c.fillStyle = '#3b2c4f'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      c.save();
      if (flipped()) { c.translate(W, H); c.rotate(Math.PI); }
      // lane + gutters
      U.box(c, g.x0 - g.gut, -lw * 2, g.lane + g.gut * 2, H + lw * 4, 0, '#5a5f78', lw);
      U.box(c, g.x0, -lw * 2, g.lane, H + lw * 4, 0, '#f2cf96', lw);
      c.fillStyle = 'rgba(150,90,30,.12)';
      for (let i = 1; i < 10; i++) c.fillRect(g.x0 + i * g.lane / 10, 0, 1.5, H);
      // arrows + dots
      for (let i = 0; i < 5; i++) {
        const x = g.x0 + g.lane * (0.2 + i * 0.15), y = g.H * 0.6 - Math.abs(i - 2) * g.pr * 2.2;
        c.beginPath(); c.moveTo(x, y - g.pr); c.lineTo(x - g.pr * 0.6, y + g.pr * 0.5); c.lineTo(x + g.pr * 0.6, y + g.pr * 0.5); c.closePath(); c.fillStyle = 'rgba(120,70,20,.4)'; c.fill();
      }
      U.line(c, g.x0, g.foul + g.br * 1.6, g.x0 + g.lane, g.foul + g.br * 1.6, lw * 0.8, '#d9534f', 'butt');
      if (!pins) { c.restore(); return; }
      // pin deck
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(g.x0, g.top - g.pr * 2, g.lane, g.head - g.top + g.pr * 4);
      for (const p of pins) if (!p.gone && p.down) TP.drawPin(c, p.x, p.y, g.pr, lw * 0.7, p.rot + 1.2);
      // aim guide
      if (phase === 'aim' && !later && !(api.bot && shooter === 2)) {
        c.setLineDash([6, 10]); U.line(c, ball.x, ball.y - g.br * 1.5, ball.x, g.head + g.pr * 2, 2, 'rgba(0,0,0,.18)'); c.setLineDash([]);
      }
      if (phase !== 'done' || later) {
        if (phase === 'roll') TP.trailOf(ball, 0.14).draw(c, ball.x, ball.y, g.br, TP.color(shooter), 0.45);
        U.circle(c, ball.x, ball.y + lw * 1.5, g.br, 'rgba(0,0,0,.25)');
        U.disc(c, ball.x, ball.y, g.br, TP.color(shooter), lw);
        c.save(); c.translate(ball.x, ball.y); c.rotate(ball.rot);
        for (const [hx, hy] of [[-0.25, -0.3], [0.2, -0.3], [0, 0.15]]) U.circle(c, hx * g.br, hy * g.br, g.br * 0.13, TP.INK);
        c.restore();
        U.circle(c, ball.x - g.br * 0.4, ball.y - g.br * 0.45, g.br * 0.18, 'rgba(255,255,255,.4)');
      }
      for (const p of pins) if (!p.gone && !p.down) TP.drawPin(c, p.x, p.y, g.pr, lw * 0.7, 0);
      if (phase === 'aim' && !later && !(api.bot && shooter === 2) && api.round === 0 && frame[1] + frame[2] === 0 && roll === 0) {
        U.pill(c, 'SLIDE · FLICK UP ↑', W / 2, g.foul - g.br * 3.2, U.clamp(W * 0.035, 12, 15), TP.INK);
      }
      c.restore();
      {
        const r = Math.min(24, (g.x0 - g.gut) * 0.42);
        if (r > 10) for (const p of [1, 2]) {
          const mine = shooter === p, strike = msg && msg.big && msg.t < 1.3 && mine, fl = p === 2 && api.pvp;
          const hop = strike ? Math.abs(Math.sin(performance.now() / 110)) * r * 0.7 : mine ? Math.abs(Math.sin(performance.now() / 300)) * r * 0.15 : 0;
          c.save(); c.translate((g.x0 - g.gut) / 2 + (p === 2 ? W - g.x0 + g.gut : 0), p === 1 ? H * 0.74 : H * 0.26); if (fl) c.rotate(Math.PI);
          c.beginPath(); c.ellipse(0, r * 1.05, r, r * 0.26, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill();
          TP.drawBuddy(c, 0, -hop, r, TP.color(p), { mood: 'happy', lx: p === 1 ? 0.7 : fl ? 0.7 : -0.7, ly: -0.6 });
          c.restore();
        }
      }
      // scorecards: frames per player at their edge
      const fs = U.clamp(W * 0.033, 11, 14);
      for (const p of [1, 2]) {
        const flip = p === 2 && api.pvp;
        c.save(); c.translate(W / 2, p === 1 ? H - api.inset.b - fs * 4.6 : api.inset.t + fs * 4.6); if (flip) c.rotate(Math.PI);
        for (let i = 0; i < FRAMES; i++) {
          const v = scores[p][i], x = (i - (FRAMES - 1) / 2) * fs * 3.2;
          const cur = shooter === p && i === frame[p] && !endT;
          U.box(c, x - fs * 1.4, -fs * 1.05, fs * 2.8, fs * 2.1, fs * 0.5, v !== undefined ? '#fff' : cur ? TP.color(p) : 'rgba(255,255,255,.14)', v !== undefined || cur ? lw * 0.6 : 0);
          U.text(c, v === 20 ? 'X' : v === 15 ? '/' : v !== undefined ? String(v) : String(i + 1), x, 0, fs * (v !== undefined ? 1.05 : 0.8), v !== undefined ? TP.INK : 'rgba(255,255,255,.7)');
        }
        c.restore();
      }
      if (msg && msg.t < 1.3) {
        const k = U.back(Math.min(1, msg.t * 4)), a = U.clamp((1.3 - msg.t) * 4, 0, 1);
        c.save(); c.globalAlpha = a;
        U.otext(c, msg.text, W / 2, H / 2, (msg.big ? fs * 3.4 : fs * 2.4) * k, msg.big ? '#ffd23f' : '#fff', flipped());
        c.restore();
      }
    }

    return { reset, update, draw, onDown, onMove, onUp };
  },
});

TP.drawPin = function (c, x, y, r, lw, rot) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.rotate(rot);
  if (rot) c.scale(1, 1.7);
  U.circle(c, 0, lw, r, 'rgba(0,0,0,.2)');
  U.disc(c, 0, 0, r, '#fff', lw);
  U.ring(c, 0, 0, r * 0.62, Math.max(1.5, r * 0.22), '#ff5d73');
  for (const e of [-1, 1]) { U.circle(c, e * r * 0.3, r * 0.08, r * 0.19, TP.INK); U.circle(c, e * r * 0.3 + r * 0.05, r * 0.03, r * 0.06, '#fff'); }
  c.restore();
};
