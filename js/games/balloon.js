TP.register({
  isNew: true,
  id: 'balloon', name: 'Balloon Battle', color: '#7ad0ff', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Steer your kart and pop your rival\'s balloons with your needle. Tap to dash.',
  keys: 'Blue arrows, Enter dash  ·  Red W A S D, Shift dash',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#7ad0ff'; c.fillRect(0, 0, w, h);
    TP.drawBalloon(c, w * 0.2, h * 0.3, w * 0.13, TP.P1, 5); TP.drawBalloon(c, w * 0.36, h * 0.18, w * 0.13, TP.P1, 5);
    TP.drawBalloon(c, w * 0.78, h * 0.62, w * 0.12, TP.P2, 5);
    TP.drawBumperCar(c, w * 0.4, h * 0.68, w * 0.18, TP.P1, -0.5, 5, {});
    U.line(c, w * 0.55, h * 0.6, w * 0.7, h * 0.53, 7, '#fff');
  },
  create(api) {
    const U = TP.util;
    let P, done, age, botS, clouds;
    const stick = TP.stick(api, p => dash(p));
    const A = () => { const W = api.W, H = api.H; return { x0: 12, x1: W - 12, y0: api.inset.t + H * 0.085, y1: H - api.inset.b - H * 0.085, r: U.clamp(W * 0.062, 17, 32) }; };

    function reset() {
      const a = A();
      P = {};
      for (const p of [1, 2]) {
        const x = api.W / 2, y = p === 1 ? a.y1 - a.r * 4.5 : a.y0 + a.r * 4.5, an = p === 1 ? -Math.PI / 2 : Math.PI / 2;
        P[p] = { x, y, vx: 0, vy: 0, a: an, cool: 0, safe: 0, hurt: 0, dash: 0, balls: [0, 1, 2].map(i => ({ x: x + (i - 1) * a.r, y: y - Math.sin(an) * a.r * 2.2 })) };
      }
      done = false; age = 0; botS = { t: 0, an: 0 }; stick.reset();
      if (!clouds) clouds = Array.from({ length: 7 }, () => ({ x: Math.random(), y: Math.random(), s: U.rand(0.6, 1.2), v: U.rand(0.008, 0.025) }));
    }
    function dash(p) {
      const o = P[p]; if (o.cool > 0 || done) return;
      o.cool = 1.6; o.dash = 0.3; o.vx += Math.cos(o.a) * api.W * 0.7; o.vy += Math.sin(o.a) * api.W * 0.7; api.sfx('dash'); api.buzz(20);
    }
    function onKey(k) { if (k === 'Enter' || k === ' ') dash(1); if (k === 'Shift' && !api.bot) dash(2); }

    function botInput(dt) {
      const me = P[2], foe = P[1], a = A(), d = api.diff;
      botS.t -= dt;
      if (botS.t <= 0) {
        botS.t = [0.35, 0.22, 0.12][d];
        // go for the nearest balloon, but dodge a needle that points at ours
        let best = null; for (const b of foe.balls) { const dd = Math.hypot(b.x - me.x, b.y - me.y); if (!best || dd < best.dd) best = { b, dd }; }
        let tx = best ? best.b.x : foe.x, ty = best ? best.b.y : foe.y;
        const nx = foe.x + Math.cos(foe.a) * a.r * 2, ny = foe.y + Math.sin(foe.a) * a.r * 2;
        if (d > 0 && me.balls.some(b => Math.hypot(b.x - nx, b.y - ny) < a.r * 3) && Math.random() < [0, 0.4, 0.75][d]) { tx = me.x + (me.x - foe.x); ty = me.y + (me.y - foe.y); }
        if (me.x < a.x0 + a.r * 2 || me.x > a.x1 - a.r * 2 || me.y < a.y0 + a.r * 2 || me.y > a.y1 - a.r * 2) { if (Math.random() < 0.5) { tx = api.W / 2; ty = api.H / 2; } }
        botS.an = Math.atan2(ty - me.y, tx - me.x) + U.rand(-1, 1) * [0.6, 0.3, 0.08][d];
        if (best && best.dd < a.r * 5 && Math.abs(Math.atan2(Math.sin(botS.an - me.a), Math.cos(botS.an - me.a))) < 0.3 && Math.random() < [0.15, 0.45, 0.8][d]) dash(2);
      }
      return { x: Math.cos(botS.an), y: Math.sin(botS.an), th: [0.66, 0.82, 0.95][d] };
    }

    function update(dt) {
      const a = A(), W = api.W;
      age += dt;
      for (const p of [1, 2]) {
        const o = P[p], inp = done ? null : p === 2 && api.bot ? botInput(dt) : stick.input(p);
        o.cool = Math.max(0, o.cool - dt); o.safe = Math.max(0, o.safe - dt); o.hurt = Math.max(0, o.hurt - dt); o.dash = Math.max(0, o.dash - dt);
        if (inp) { const an = Math.atan2(inp.y, inp.x), df = Math.atan2(Math.sin(an - o.a), Math.cos(an - o.a)); o.a += U.clamp(df, -6 * dt, 6 * dt); o.vx += Math.cos(o.a) * W * 1.7 * inp.th * dt; o.vy += Math.sin(o.a) * W * 1.7 * inp.th * dt; }
        const f = Math.exp(-3 * dt); o.vx *= f; o.vy *= f; o.x += o.vx * dt; o.y += o.vy * dt;
        if (o.x < a.x0 + a.r) { o.x = a.x0 + a.r; o.vx = Math.abs(o.vx) * 0.6; } if (o.x > a.x1 - a.r) { o.x = a.x1 - a.r; o.vx = -Math.abs(o.vx) * 0.6; }
        if (o.y < a.y0 + a.r) { o.y = a.y0 + a.r; o.vy = Math.abs(o.vy) * 0.6; } if (o.y > a.y1 - a.r) { o.y = a.y1 - a.r; o.vy = -Math.abs(o.vy) * 0.6; }
        // balloons trail behind on their strings
        const back = o.a + Math.PI;
        o.balls.forEach((b, i) => {
          const an = back + (i - (o.balls.length - 1) / 2) * 0.62, tx = o.x + Math.cos(an) * a.r * 2.1, ty = o.y + Math.sin(an) * a.r * 2.1;
          b.x = U.lerp(b.x, tx, 1 - Math.exp(-9 * dt)); b.y = U.lerp(b.y, ty, 1 - Math.exp(-9 * dt));
        });
      }
      const dx = P[2].x - P[1].x, dy = P[2].y - P[1].y, d = Math.hypot(dx, dy);
      if (d < a.r * 2.1 && d > 0) { const nx = dx / d, ny = dy / d, pen = a.r * 2.1 - d; for (const [p, e] of [[1, -1], [2, 1]]) { P[p].x += e * nx * pen / 2; P[p].y += e * ny * pen / 2; P[p].vx += e * nx * W * 0.25; P[p].vy += e * ny * W * 0.25; } api.sfx('wall'); }
      if (done) return;
      const tips = [1, 2].map(p => { const o = P[p]; return { x: o.x + Math.cos(o.a) * a.r * 1.9, y: o.y + Math.sin(o.a) * a.r * 1.9 }; });
      for (const p of [1, 2]) {
        const v = P[p === 1 ? 2 : 1], tip = tips[p - 1];
        if (v.safe) continue;
        const i = v.balls.findIndex(b => Math.hypot(b.x - tip.x, b.y - tip.y) < a.r * 0.85);
        if (i < 0) continue;
        const b = v.balls[i]; v.balls.splice(i, 1); v.safe = 1.3; v.hurt = 0.8;
        api.sfx('hit'); api.buzz(40); api.shake(5); api.burst(b.x, b.y, TP.color(p === 1 ? 2 : 1), 22, 1.1); api.ripple(b.x, b.y, '#fff', a.r * 2);
      }
      const x = P[1].balls.length, y = P[2].balls.length;
      if (!x || !y) { done = true; api.point(x ? 1 : y ? 2 : 0, 'ALL POPPED!'); }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5fc4f5'); g.addColorStop(0.5, '#bfe9ff'); g.addColorStop(1, '#5fc4f5');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (!P) return;
      const a = A();
      for (const k of clouds) { const x = ((k.x + t * k.v) % 1.3 - 0.15) * W, y = k.y * H, s = k.s * W * 0.07; for (const [dx, dy, r] of [[-1, 0.2, 0.8], [0, -0.2, 1.1], [1.1, 0.2, 0.75]]) U.circle(c, x + dx * s, y + dy * s, r * s, 'rgba(255,255,255,.65)'); }
      U.box(c, a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0, 24, 'rgba(255,255,255,.22)', 0);
      c.setLineDash([16, 12]); U.rr(c, a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0, 24); c.lineWidth = lw * 1.8; c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]);
      for (const p of [1, 2]) {
        const o = P[p], col = TP.color(p);
        if (o.safe && Math.floor(t * 12) % 2) c.globalAlpha = 0.55;
        for (const b of o.balls) { U.line(c, o.x, o.y, b.x, b.y, 2, 'rgba(27,31,46,.5)'); }
        if (o.dash) TP.trailOf(o, 0.2).draw(c, o.x, o.y, a.r * 0.7, '#ffffff', 0.8);
        U.line(c, o.x + Math.cos(o.a) * a.r * 0.9, o.y + Math.sin(o.a) * a.r * 0.9, o.x + Math.cos(o.a) * a.r * 1.9, o.y + Math.sin(o.a) * a.r * 1.9, lw * 2.2, TP.INK);
        U.line(c, o.x + Math.cos(o.a) * a.r * 0.9, o.y + Math.sin(o.a) * a.r * 0.9, o.x + Math.cos(o.a) * a.r * 1.9, o.y + Math.sin(o.a) * a.r * 1.9, lw, '#f4f7fb');
        TP.drawBumperCar(c, o.x, o.y, a.r, col, o.a, lw, { dizzy: o.hurt > 0 });
        o.balls.forEach((b, i) => TP.drawBalloon(c, b.x, b.y + Math.sin(t * 3 + i * 2) * 2, a.r * 0.68, col, lw * 0.8));
        c.globalAlpha = 1;
      }
      stick.draw(c);
      if (age < 3.5) TP.tip(c, api, 'DRAG TO DRIVE · TAP TO DASH', 0.6);
    }

    return { reset, update, draw, onDown: stick.onDown, onMove: stick.onMove, onUp: stick.onUp, onKey, get _s() { return { a: P[1].balls.length, b: P[2].balls.length }; } };
  },
});
TP.drawBalloon = function (c, x, y, r, col, lw) {
  const U = TP.util;
  c.beginPath(); c.ellipse(x, y, r * 0.92, r * 1.08, 0, 0, 7); U.ink(c, col, lw);
  c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.4, r * 0.22, r * 0.34, 0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.65)'; c.fill();
  c.beginPath(); c.moveTo(x, y + r * 1.05); c.lineTo(x - r * 0.2, y + r * 1.35); c.lineTo(x + r * 0.2, y + r * 1.35); c.closePath(); U.ink(c, col, lw * 0.6);
};
