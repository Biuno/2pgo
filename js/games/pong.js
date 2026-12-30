TP.register({
  id: 'pong', name: 'Paddle Ball', color: '#26c2a6', target: 5, realtime: true, hud: 'field',
  how: 'Slide to move your paddle',
  keys: 'Blue ← →  ·  Red A D',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.2, h * 0.1, w * 0.6, h * 0.8, 14, '#1e9f88');
    U.line(c, w * 0.2, h / 2, w * 0.8, h / 2, 6, '#fff', 'butt');
    U.line(c, w / 2, h * 0.1, w / 2, h * 0.9, 3, 'rgba(255,255,255,.5)', 'butt');
    U.box(c, w * 0.22, h * 0.16, w * 0.3, h * 0.065, 12, TP.P2);
    U.box(c, w * 0.46, h * 0.78, w * 0.3, h * 0.065, 12, TP.P1);
    U.disc(c, w * 0.58, h * 0.36, h * 0.055, '#fff');
  },
  create(api) {
    const U = TP.util;
    const pads = { 1: { x: 0, hit: 0 }, 2: { x: 0, hit: 0 } };
    let ball, serveTo = Math.random() < 0.5 ? 1 : 2, botErr = 0, trail = [], rally = 0;

    const dims = () => {
      const W = api.W, H = api.H;
      const tx = W * 0.06, ty0 = api.inset.t + H * 0.035, ty1 = H - api.inset.b - H * 0.035;
      const m = (ty1 - ty0) * 0.075;
      return { W, H, tx, ty0, ty1, pw: U.clamp(W * 0.26, 74, 220), ph: U.clamp(H * 0.022, 13, 20), r: U.clamp(Math.min(W, H) * 0.026, 8, 15), y1: ty1 - m, y2: ty0 + m };
    };

    function reset() {
      const d = dims();
      pads[1].x = pads[2].x = d.W / 2;
      const sp = d.H * 0.55, a = U.rand(-0.45, 0.45), dir = serveTo === 1 ? 1 : -1;
      ball = { x: d.W / 2, y: (d.y1 + d.y2) / 2, vx: Math.sin(a) * sp, vy: Math.cos(a) * sp * dir, sp, squash: 0 };
      trail = []; botErr = 0; rally = 0;
    }

    function predictX(d) {
      const t = (ball.y - d.y2) / -ball.vy;
      const minX = d.tx + d.r, span = d.W - 2 * (d.tx + d.r);
      let u = (ball.x + ball.vx * t - minX) % (2 * span);
      if (u < 0) u += 2 * span;
      if (u > span) u = 2 * span - u;
      return minX + u;
    }

    function hit(s, d) {
      const off = U.clamp((ball.x - pads[s].x) / (d.pw / 2), -1, 1);
      ball.sp = Math.min(ball.sp * 1.06, d.H * 1.8);
      ball.vx = Math.sin(off) * ball.sp;
      ball.vy = Math.cos(off) * ball.sp * (s === 1 ? -1 : 1);
      ball.y = s === 1 ? d.y1 - d.ph / 2 - d.r : d.y2 + d.ph / 2 + d.r;
      pads[s].hit = 1; ball.squash = 1; rally++;
      api.sfx('hit'); api.buzz(8);
      api.burst(ball.x, ball.y + (s === 1 ? d.r : -d.r), '#fff', 7, 0.7, 0.8); api.ripple(ball.x, ball.y, '#fff', d.r * 3);
      if (s === 1) botErr = U.rand(-1, 1) * d.pw * [0.85, 0.5, 0.18][api.diff];
    }

    function update(dt) {
      const d = dims(), k = api.keys;
      for (const s of [1, 2]) {
        const pad = pads[s];
        pad.hit = Math.max(0, pad.hit - dt * 5);
        if (s === 2 && api.bot) {
          const sp = [0.6, 1.0, 1.8][api.diff] * d.W;
          const tx = ball.vy < 0 ? predictX(d) + botErr : d.W / 2;
          pad.x += U.clamp(tx - pad.x, -sp * dt, sp * dt);
        } else {
          let tx = null;
          for (const p of api.pointers.values()) if (p.side === s) tx = p.x;
          const L = s === 1 ? (k.has('ArrowLeft') || (api.bot && k.has('a'))) : k.has('a');
          const R = s === 1 ? (k.has('ArrowRight') || (api.bot && k.has('d'))) : k.has('d');
          if (tx !== null) pad.x = U.lerp(pad.x, tx, Math.min(1, dt * 28));
          else if (L || R) pad.x += ((R ? 1 : 0) - (L ? 1 : 0)) * d.W * 1.3 * dt;
        }
        pad.x = U.clamp(pad.x, d.tx + d.pw / 2 - d.r, d.W - d.tx - d.pw / 2 + d.r);
      }
      ball.squash = Math.max(0, ball.squash - dt * 6);

      const steps = Math.max(1, Math.ceil(ball.sp * dt / (d.r * 0.5)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        ball.x += ball.vx * h; ball.y += ball.vy * h;
        if (ball.x < d.tx + d.r) { ball.x = d.tx + d.r; ball.vx = Math.abs(ball.vx); api.sfx('wall'); }
        if (ball.x > d.W - d.tx - d.r) { ball.x = d.W - d.tx - d.r; ball.vx = -Math.abs(ball.vx); api.sfx('wall'); }
        if (ball.vy > 0 && ball.y + d.r >= d.y1 - d.ph / 2 && ball.y < d.y1 + d.ph && Math.abs(ball.x - pads[1].x) <= d.pw / 2 + d.r) hit(1, d);
        if (ball.vy < 0 && ball.y - d.r <= d.y2 + d.ph / 2 && ball.y > d.y2 - d.ph && Math.abs(ball.x - pads[2].x) <= d.pw / 2 + d.r) hit(2, d);
        if (ball.y > d.H + d.r * 2) { serveTo = 1; api.shake(9); api.burst(ball.x, d.H - 4, TP.P2, 18, 1.2); api.point(2); return; }
        if (ball.y < -d.r * 2) { serveTo = 2; api.shake(9); api.burst(ball.x, 4, TP.P1, 18, 1.2); api.point(1); return; }
      }
      trail.push({ x: ball.x, y: ball.y }); if (trail.length > 8) trail.shift();
    }

    function draw(c) {
      const d = dims(), lw = TP.lw, W = d.W, H = d.H, t = performance.now() / 1000;
      // synthwave court: dark sky, neon grid floor
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#2b0f4a'); bg.addColorStop(0.5, '#0b1238'); bg.addColorStop(1, '#062a3a');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.06);
      const tw = W - d.tx * 2, th = d.ty1 - d.ty0, cy = (d.ty0 + d.ty1) / 2;
      U.box(c, d.tx, d.ty0, tw, th, 18, 'rgba(5,10,30,.7)', 0);
      c.save(); U.rr(c, d.tx, d.ty0, tw, th, 18); c.clip();
      const gs = tw / 8, off = (t * 30) % gs;
      c.lineWidth = 1.2;
      for (let x = d.tx; x <= d.tx + tw + 1; x += gs) { c.strokeStyle = 'rgba(38,194,166,.22)'; c.beginPath(); c.moveTo(x, d.ty0); c.lineTo(x, d.ty1); c.stroke(); }
      for (let y = cy + off; y < d.ty1; y += gs) { c.strokeStyle = 'rgba(63,142,252,.25)'; c.beginPath(); c.moveTo(d.tx, y); c.lineTo(d.tx + tw, y); c.stroke(); }
      for (let y = cy - off; y > d.ty0; y -= gs) { c.strokeStyle = 'rgba(255,93,115,.25)'; c.beginPath(); c.moveTo(d.tx, y); c.lineTo(d.tx + tw, y); c.stroke(); }
      // glowing centre net
      c.setLineDash([12, 10]); c.lineDashOffset = -t * 20;
      U.line(c, d.tx, cy, d.tx + tw, cy, lw * 3, 'rgba(255,255,255,.12)', 'butt');
      U.line(c, d.tx, cy, d.tx + tw, cy, lw * 1.2, '#fff', 'butt'); c.setLineDash([]);
      c.beginPath(); c.arc(W / 2, cy, Math.min(W, H) * 0.07, 0, 7); c.lineWidth = lw; c.strokeStyle = 'rgba(38,194,166,.6)'; c.stroke();
      U.fieldScore(c, api, W / 2, cy - th * 0.22, cy + th * 0.22, Math.min(W, H) * 0.3, 'rgba(255,255,255,.08)');
      c.restore();
      // neon frame
      for (const [y0, y1, col] of [[0, cy, TP.P2], [cy, H, TP.P1]]) {
        c.save(); c.beginPath(); c.rect(0, y0, W, y1 - y0); c.clip();
        c.beginPath(); U.rr(c, d.tx, d.ty0, tw, th, 18); c.lineWidth = lw * 2.6; c.strokeStyle = col + '44'; c.stroke(); c.lineWidth = lw; c.strokeStyle = col; c.stroke();
        c.restore();
      }

      for (const s of [1, 2]) {
        const y = s === 1 ? d.y1 : d.y2, p = pads[s], col = TP.color(s);
        const grow = 1 + p.hit * 0.08;
        const w = d.pw * grow, h = d.ph * (1 + p.hit * 0.3);
        U.box(c, p.x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, h / 2 + 6, col + (p.hit > 0.1 ? '66' : '33'), 0);
        U.box(c, p.x - w / 2, y - h / 2, w, h, h / 2, col, lw * 0.8);
        TP.paddleFace(c, p, y, w, h, s, ball);
      }
      if (rally > 2) { const k = 1 + Math.max(0, ball ? ball.squash : 0) * 0.25, hot = rally > 11 ? '#ff5d73' : rally > 6 ? '#ffd23f' : '#fff'; U.otext(c, `RALLY ${rally}`, W / 2, cy, U.clamp(W * 0.055, 18, 26) * k, hot); }
      if (!ball) return;
      const bc = ball.vy > 0 ? TP.P1 : TP.P2;
      TP.trailOf(ball, 0.18).draw(c, ball.x, ball.y, d.r, bc, 0.7);
      U.circle(c, ball.x, ball.y, d.r * 2.2, 'rgba(255,255,255,.12)');
      const sq = 1 + ball.squash * 0.25;
      c.save(); c.translate(ball.x, ball.y); c.scale(sq, 1 / sq);
      U.disc(c, 0, 0, d.r, '#fff', lw * 0.8);
      c.restore();
    }

    return { reset, update, draw };
  },
});

/* a face on a paddle: eyes follow the ball, squint on a hit */
TP.paddleFace = function (c, p, y, w, h, s, ball) {
  const U = TP.util, up = s === 1 ? -1 : 1, ey = y + up * h * 0.42, er = h * 0.46;
  for (const e of [-1, 1]) {
    const ex = p.x + e * er * 1.25;
    if (p.hit > 0.35) { U.line(c, ex - er * 0.7, ey - er * 0.35 * e, ex + er * 0.7, ey + er * 0.35 * e, 2.6, TP.INK); continue; }
    U.disc(c, ex, ey, er, '#fff', 2.2);
    const dx = ball ? ball.x - ex : 0, dy = ball ? ball.y - ey : up, l = Math.hypot(dx, dy) || 1;
    U.circle(c, ex + dx / l * er * 0.4, ey + dy / l * er * 0.4, er * 0.48, TP.INK);
  }
  for (const e of [-1, 1]) U.circle(c, p.x + e * w * 0.36, y, h * 0.16, 'rgba(255,255,255,.45)');
};
