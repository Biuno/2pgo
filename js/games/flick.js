TP.register({
  id: 'flick', name: 'Flick Soccer', color: '#3fae5a', target: 3, realtime: false, pointDelay: 1.8,
  how: 'Take turns: pull back one of your discs and let go to flick it. Knock the ball into the far goal.',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#3fae5a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) if (i % 2) { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, i * h / 6, w, h / 6); }
    U.box(c, w * 0.3, -6, w * 0.4, h * 0.12, 6, 'rgba(255,255,255,.9)', 4);
    U.line(c, 0, h / 2, w, h / 2, 4, 'rgba(255,255,255,.75)', 'butt');
    TP.drawToken(c, w * 0.3, h * 0.72, h * 0.1, 1, 4); TP.drawToken(c, w * 0.66, h * 0.62, h * 0.1, 1, 4);
    TP.drawToken(c, w * 0.6, h * 0.3, h * 0.1, 2, 4);
    TP.drawSoccerBall(c, w * 0.45, h * 0.44, h * 0.065, 0.4, 4);
  },
  create(api) {
    const U = TP.util;
    let bodies, turn, phase, aim, shots, endT, botT, flash, lastShooter, goalBy;

    function geo() {
      const W = api.W, H = api.H, t = api.inset.t + H * 0.085, bt = api.inset.b + H * 0.085;
      const fw = Math.min(W * 0.92, (H - t - bt) * 0.62), fh = H - t - bt;
      const x0 = (W - fw) / 2, y0 = t;
      return { x0, y0, fw, fh, x1: x0 + fw, y1: y0 + fh, gw: fw * 0.36, r: fw * 0.065, br: fw * 0.042 };
    }
    function reset() {
      const g = geo(), cx = g.x0 + g.fw / 2;
      bodies = [];
      const team = (p, sgn) => {
        const by = sgn > 0 ? g.y1 : g.y0;
        for (const [ox, oy] of [[0, 0.12], [-0.26, 0.3], [0.26, 0.3]]) bodies.push({ p, x: cx + ox * g.fw, y: by - sgn * oy * g.fh, vx: 0, vy: 0, r: g.r, m: 1.6, rot: 0 });
      };
      team(1, 1); team(2, -1);
      bodies.push({ ball: true, x: cx, y: g.y0 + g.fh / 2, vx: 0, vy: 0, r: g.br, m: 0.55, rot: 0 });
      shots = 0; endT = 0; aim = null; phase = 'aim'; flash = 0; goalBy = 0;
      turn = api.round % 2 === 0 ? 1 : 2; api.setTurn(turn); botT = U.rand(0.8, 1.2);
    }
    const ball = () => bodies[bodies.length - 1];

    // one physics step; returns 1 or 2 if that player's goal was scored into (scorer = other)
    function step(B, g, dt, sfx) {
      const fr = Math.exp(-1.25 * dt);
      for (const o of B) {
        o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= fr; o.vy *= fr; o.rot += o.vx * dt / o.r;
        const sp = Math.hypot(o.vx, o.vy); if (sp < g.fw * 0.012) { o.vx = 0; o.vy = 0; }
        const gl = g.x0 + (g.fw - g.gw) / 2, gr = gl + g.gw, inMouth = o.x > gl + o.r * 0.3 && o.x < gr - o.r * 0.3;
        if (o.x < g.x0 + o.r) { o.x = g.x0 + o.r; o.vx = Math.abs(o.vx) * 0.8; sfx && sfx('wall', o); }
        if (o.x > g.x1 - o.r) { o.x = g.x1 - o.r; o.vx = -Math.abs(o.vx) * 0.8; sfx && sfx('wall', o); }
        if (o.ball && inMouth) {
          if (o.y < g.y0 - o.r) return 2; // into red's goal at the top: blue scores
          if (o.y > g.y1 + o.r) return 1;
          if (o.y < g.y0 - g.fh * 0.06 + o.r) { o.y = g.y0 - g.fh * 0.06 + o.r; o.vy = Math.abs(o.vy) * 0.3; }
          if (o.y > g.y1 + g.fh * 0.06 - o.r) { o.y = g.y1 + g.fh * 0.06 - o.r; o.vy = -Math.abs(o.vy) * 0.3; }
        } else {
          if (o.y < g.y0 + o.r) { o.y = g.y0 + o.r; o.vy = Math.abs(o.vy) * 0.8; sfx && sfx('wall', o); }
          if (o.y > g.y1 - o.r) { o.y = g.y1 - o.r; o.vy = -Math.abs(o.vy) * 0.8; sfx && sfx('wall', o); }
        }
      }
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), md = a.r + b.r;
        if (d >= md || d < 0.001) continue;
        const nx = dx / d, ny = dy / d, ov = md - d, im = 1 / a.m + 1 / b.m;
        a.x -= nx * ov * (1 / a.m) / im; a.y -= ny * ov * (1 / a.m) / im; b.x += nx * ov * (1 / b.m) / im; b.y += ny * ov * (1 / b.m) / im;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) { const j2 = -(1 + 0.88) * vn / im; a.vx -= j2 * nx / a.m; a.vy -= j2 * ny / a.m; b.vx += j2 * nx / b.m; b.vy += j2 * ny / b.m; sfx && sfx('hit', a, b, -vn); }
      }
      return 0;
    }
    const moving = B => B.some(o => o.vx || o.vy);

    function shoot(i, vx, vy) {
      const o = bodies[i]; o.vx = vx; o.vy = vy; phase = 'roll'; aim = null; shots++; lastShooter = turn; api.setTurn(0);
      api.sfx('dash'); api.buzz(12);
    }
    const maxV = () => geo().fw * 3.2;

    function botPlan() {
      const g = geo(), mine = bodies.map((o, i) => [o, i]).filter(([o]) => o.p === 2), bl = ball();
      const goalX = g.x0 + g.fw / 2, goalY = g.y1 + g.r; // red attacks the bottom goal
      let best = null;
      for (const [o, i] of mine) {
        const tx = goalX - bl.x, ty = goalY - bl.y, tl = Math.hypot(tx, ty) || 1;
        const gx = bl.x - tx / tl * (o.r + bl.r) * 0.95, gy = bl.y - ty / tl * (o.r + bl.r) * 0.95;
        const base = Math.atan2(gy - o.y, gx - o.x);
        for (const da of [0, -0.12, 0.12, -0.3, 0.3, -0.6, 0.6]) for (const k of [0.55, 0.75, 0.95]) {
          const a = base + da, v = maxV() * k;
          const B = bodies.map(b => ({ ...b })); B[i].vx = Math.cos(a) * v; B[i].vy = Math.sin(a) * v;
          let res = 0;
          for (let n = 0; n < 240 && moving(B); n++) { res = step(B, g, 1 / 60); if (res) break; }
          const b2 = B[B.length - 1];
          let sc = res === 1 ? 1000 : res === 2 ? -1000 : (b2.y - bl.y) / g.fh * 100 - Math.abs(b2.x - goalX) / g.fw * 20;
          // keep a defender home
          const home = B.filter(b => b.p === 2).reduce((m, b) => Math.min(m, b.y), 1e9);
          if (home > b2.y) sc -= 15;
          if (!best || sc > best.sc) best = { sc, i, a, v };
        }
      }
      const err = [0.16, 0.07, 0.02][api.diff];
      const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283);
      return { i: best.i, a: best.a + gauss() * err, v: best.v * (1 + gauss() * err * 0.6) };
    }
    let botAnim = null;

    function update(dt) {
      const g = geo();
      flash = Math.max(0, flash - dt);
      if (endT) { endT -= dt; for (let k = 0; k < 2; k++) step(bodies, g, dt / 2); if (endT <= 0) { endT = 0; api.point(goalBy, 'GOAL!'); } return; }
      if (phase === 'roll') {
        let res = 0;
        for (let k = 0; k < 4 && !res; k++) res = step(bodies, g, dt / 4, (kind, a, b, v) => { if (kind === 'hit' && v > g.fw * 0.3) { api.sfx(a.ball || b.ball ? 'hit' : 'wall'); } });
        if (res) {
          goalBy = 3 - res; endT = 1.4; flash = 1; api.sfx('win'); api.shake(8); api.buzz([40, 40, 80]);
          api.burst(g.x0 + g.fw / 2, res === 2 ? g.y0 : g.y1, TP.color(goalBy), 34, 1.4);
          return;
        }
        if (!moving(bodies)) {
          if (shots >= 24) { endT = 0.01; goalBy = 0; return; }
          turn = 3 - lastShooter; phase = 'aim'; api.setTurn(turn); botT = U.rand(0.6, 1.0);
        }
        return;
      }
      if (phase === 'aim' && api.bot && turn === 2) {
        if (botAnim) {
          botAnim.t += dt;
          if (botAnim.t > 0.7) { const b = botAnim; botAnim = null; shoot(b.i, Math.cos(b.a) * b.v, Math.sin(b.a) * b.v); }
        } else { botT -= dt; if (botT <= 0) { botT = 99; botAnim = { ...botPlan(), t: 0 }; } }
      }
    }

    function onDown(p) {
      if (phase !== 'aim' || endT || (api.bot && turn === 2)) return;
      let best = -1, bd = geo().r * 1.8;
      bodies.forEach((o, i) => { if (o.p === turn) { const d = Math.hypot(p.x - o.x, p.y - o.y); if (d < bd) { bd = d; best = i; } } });
      if (best >= 0) aim = { id: p.id, i: best, x: p.x, y: p.y };
    }
    function onMove(p) { if (aim && aim.id === p.id) { aim.x = p.x; aim.y = p.y; } }
    function onUp(p) {
      if (!aim || aim.id !== p.id) return;
      const o = bodies[aim.i], dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy), g = geo();
      const k = U.clamp((d - o.r * 0.6) / (g.fw * 0.42), 0, 1);
      if (k < 0.06) { aim = null; return; }
      shoot(aim.i, dx / d * k * maxV(), dy / d * k * maxV());
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, g = geo();
      c.fillStyle = '#2a7d40'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.08);
      // stadium surround
      U.box(c, g.x0 - g.r * 0.5, g.y0 - g.fh * 0.08, g.fw + g.r, g.fh * 1.16, g.r * 0.6, '#246b37', 0);
      // pitch with mowing stripes
      c.save(); U.rr(c, g.x0, g.y0, g.fw, g.fh, g.r * 0.3); c.clip();
      c.fillStyle = '#3fae5a'; c.fillRect(g.x0, g.y0, g.fw, g.fh);
      for (let i = 0; i < 10; i++) if (i % 2) { c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(g.x0, g.y0 + i * g.fh / 10, g.fw, g.fh / 10); }
      const L = 'rgba(255,255,255,.85)', lw2 = Math.max(2, lw * 0.8);
      U.line(c, g.x0, g.y0 + g.fh / 2, g.x1, g.y0 + g.fh / 2, lw2, L, 'butt');
      U.ring(c, g.x0 + g.fw / 2, g.y0 + g.fh / 2, g.fw * 0.17, lw2, L);
      U.circle(c, g.x0 + g.fw / 2, g.y0 + g.fh / 2, lw2 * 1.4, L);
      for (const [y, d] of [[g.y0, 1], [g.y1, -1]]) {
        c.strokeStyle = L; c.lineWidth = lw2;
        c.strokeRect(g.x0 + g.fw * 0.2, d > 0 ? y : y - g.fh * 0.16, g.fw * 0.6, g.fh * 0.16);
        c.strokeRect(g.x0 + g.fw * 0.34, d > 0 ? y : y - g.fh * 0.06, g.fw * 0.32, g.fh * 0.06);
        c.beginPath(); c.arc(g.x0 + g.fw / 2, y + d * g.fh * 0.16, g.fw * 0.1, d > 0 ? 0 : Math.PI, d > 0 ? Math.PI : Math.PI * 2); c.stroke();
      }
      c.restore();
      c.beginPath(); U.rr(c, g.x0, g.y0, g.fw, g.fh, g.r * 0.3); c.lineWidth = lw; c.strokeStyle = '#fff'; c.stroke();
      // goals with nets
      const gl = g.x0 + (g.fw - g.gw) / 2, gd = g.fh * 0.06;
      for (const [y, p, d] of [[g.y0, 2, -1], [g.y1, 1, 1]]) {
        const top = d < 0 ? y - gd : y;
        c.save(); c.beginPath(); c.rect(gl, top, g.gw, gd); c.clip();
        c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(gl, top, g.gw, gd);
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1;
        for (let x = gl; x < gl + g.gw; x += 6) { c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + gd); c.stroke(); }
        for (let yy = top; yy < top + gd; yy += 6) { c.beginPath(); c.moveTo(gl, yy); c.lineTo(gl + g.gw, yy); c.stroke(); }
        c.restore();
        c.beginPath(); c.moveTo(gl, y); c.lineTo(gl, y + d * gd); c.lineTo(gl + g.gw, y + d * gd); c.lineTo(gl + g.gw, y);
        c.lineWidth = lw * 1.6; c.strokeStyle = TP.INK; c.lineJoin = 'round'; c.stroke(); c.lineWidth = lw * 0.8; c.strokeStyle = TP.color(p); c.stroke();
      }
      if (!bodies) return;
      U.fieldScore(c, api, g.x0 + g.fw / 2, g.y0 + g.fh * 0.25, g.y0 + g.fh * 0.75, g.fw * 0.3, 'rgba(255,255,255,.1)');
      // aim guide
      if (aim) {
        const o = bodies[aim.i], dx = o.x - aim.x, dy = o.y - aim.y, d = Math.hypot(dx, dy) || 1;
        const k = U.clamp((d - o.r * 0.6) / (g.fw * 0.42), 0, 1);
        U.line(c, o.x, o.y, aim.x, aim.y, lw * 0.7, 'rgba(255,255,255,.5)');
        if (k > 0.06) {
          const len = g.r * 1.4 + k * g.fw * 0.35, ux = dx / d, uy = dy / d;
          c.setLineDash([6, 8]); U.line(c, o.x + ux * o.r, o.y + uy * o.r, o.x + ux * len, o.y + uy * len, lw * 1.2, '#fff'); c.setLineDash([]);
          const col = k < 0.5 ? '#34d17a' : k < 0.85 ? '#ffd23f' : '#ff5d73';
          c.beginPath(); c.moveTo(o.x + ux * (len + g.r * 0.5), o.y + uy * (len + g.r * 0.5)); c.lineTo(o.x + ux * len - uy * g.r * 0.3, o.y + uy * len + ux * g.r * 0.3); c.lineTo(o.x + ux * len + uy * g.r * 0.3, o.y + uy * len - ux * g.r * 0.3); c.closePath(); U.ink(c, col, lw * 0.6);
        }
      }
      for (const o of bodies) {
        if (Math.hypot(o.vx, o.vy) > g.fw * 0.4) TP.trailOf(o, 0.12).draw(c, o.x, o.y, o.r * 0.8, o.ball ? '#ffffff' : TP.color(o.p), 0.4);
        U.circle(c, o.x + o.r * 0.12, o.y + o.r * 0.22, o.r, 'rgba(0,0,0,.25)');
        if (o.ball) TP.drawSoccerBall(c, o.x, o.y, o.r, o.rot, lw * 0.7);
        else {
          const sel = phase === 'aim' && o.p === turn && !(api.bot && turn === 2);
          if (sel) { const k = 1 + Math.sin(performance.now() / 200) * 0.06; U.ring(c, o.x, o.y, o.r * 1.3 * k, lw * 0.7, 'rgba(255,255,255,.8)'); }
          TP.drawToken(c, o.x, o.y, o.r, o.p, lw * 0.8);
        }
      }
      if (flash) { c.save(); c.globalAlpha = Math.min(1, flash * 2); U.otext(c, 'GOAL!', W / 2, H / 2, Math.min(W * 0.2, 80) * U.back(Math.min(1, (1 - flash) * 4 + 0.2)), '#ffd23f'); c.restore(); }
      if (api.round === 0 && shots === 0 && !aim && !(api.bot && turn === 2)) {
        const fs = U.clamp(W * 0.034, 11, 14), flip = api.pvp && turn === 2;
        U.pill(c, 'PULL BACK A DISC · RELEASE', W / 2, flip ? g.y0 + g.fh * 0.4 : g.y0 + g.fh * 0.6, fs, TP.color(turn), '#fff', flip);
      }
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { shots, turn, phase }; } };
  },
});

TP.drawToken = function (c, x, y, r, p, lw) {
  const U = TP.util;
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
  g.addColorStop(0, TP.light(p)); g.addColorStop(0.6, TP.color(p)); g.addColorStop(1, TP.dark(p));
  U.disc(c, x, y, r, g, lw);
  U.ring(c, x, y, r * 0.66, Math.max(2, r * 0.14), '#fff');
  U.disc(c, x, y, r * 0.42, TP.color(p), 0);
  U.circle(c, x - r * 0.12, y - r * 0.05, r * 0.08, '#fff'); U.circle(c, x + r * 0.12, y - r * 0.05, r * 0.08, '#fff');
  U.circle(c, x - r * 0.12, y - r * 0.05, r * 0.04, TP.INK); U.circle(c, x + r * 0.12, y - r * 0.05, r * 0.04, TP.INK);
  c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.45, r * 0.25, r * 0.1, -0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.5)'; c.fill();
};
TP.drawSoccerBall = TP.drawSoccerBall || function (c, x, y, r, rot, lw) {
  const U = TP.util;
  U.disc(c, x, y, r, '#fff', lw);
  c.save(); c.beginPath(); c.arc(x, y, r - lw * 0.4, 0, 7); c.clip(); c.translate(x, y); c.rotate(rot || 0);
  const pent = (px, py, s) => { c.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; c.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s); } c.closePath(); c.fillStyle = TP.INK; c.fill(); };
  pent(0, 0, r * 0.36);
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; pent(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.3); U.line(c, Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7, Math.max(1, lw * 0.5), TP.INK); }
  c.restore();
  U.circle(c, x - r * 0.35, y - r * 0.4, r * 0.18, 'rgba(255,255,255,.7)');
};
