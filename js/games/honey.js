TP.register({
  isNew: true,
  id: 'honey', name: 'Honey Rush', color: '#ffc83d', target: 2, realtime: true, pointDelay: 1.9,
  how: 'Sip nectar from flowers and fly it home. Bump a loaded rival to spill it.',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#8fd46f'; c.fillRect(0, 0, w, h);
    TP.drawFlower(c, w * 0.7, h * 0.3, w * 0.2, '#ff8fc8', 1, 5);
    TP.drawBee(c, w * 0.4, h * 0.62, w * 0.22, TP.P1, -0.6, 5, 2);
  },
  create(api) {
    const U = TP.util, TIME = 40, MAX = 3;
    let P, flowers, drops, timeLeft, endT, pops, botS;
    const stick = TP.stick(api);
    const A = () => { const W = api.W, H = api.H; return { x0: 10, x1: W - 10, y0: api.inset.t + H * 0.055, y1: H - api.inset.b - H * 0.055, r: U.clamp(W * 0.055, 16, 28), hy: { 1: H - api.inset.b - H * 0.12, 2: api.inset.t + H * 0.12 } }; };
    const COLS = ['#ff8fc8', '#b58cff', '#ff8a3d', '#6ec6ff', '#fff'];

    function reset() {
      const a = A(), W = api.W, H = api.H;
      P = {};
      for (const p of [1, 2]) P[p] = { x: W / 2, y: a.hy[p] + (p === 1 ? -1 : 1) * a.r * 2.5, vx: 0, vy: 0, a: p === 1 ? -Math.PI / 2 : Math.PI / 2, load: 0, sip: 0, score: 0, stun: 0 };
      flowers = [];
      for (const [fx, fy, big] of [[0.5, 0.5, true], [0.18, 0.43], [0.8, 0.36], [0.3, 0.3]]) {
        flowers.push({ x: fx * W, y: fy * H, big: !!big, full: 1, col: big ? '#ffd23f' : U.pick(COLS) });
        if (!big) flowers.push({ x: (1 - fx) * W, y: (1 - fy) * H, full: 1, col: U.pick(COLS) });
      }
      drops = []; pops = []; timeLeft = TIME; endT = 0; botS = { t: 0, f: null }; stick.reset();
    }

    function botInput(dt) {
      const me = P[2], foe = P[1], a = A(), d = api.diff;
      botS.t -= dt;
      if (botS.t <= 0) {
        botS.t = [0.6, 0.35, 0.18][d];
        let goal = null;
        if (me.load >= [2, 2, 3][d] || (me.load > 0 && timeLeft < 5)) goal = { x: api.W / 2, y: a.hy[2] };
        else if (d > 0 && foe.load >= 2 && me.load === 0 && Math.hypot(foe.x - me.x, foe.y - me.y) < api.W * 0.6) goal = foe;
        else {
          let best = null;
          for (const k of drops) { const sc = 3 - Math.hypot(k.x - me.x, k.y - me.y) / api.W * 3; if (!best || sc > best.sc) best = { g: k, sc }; }
          for (const f of flowers) { if (f.full < 1) continue; const sc = (f.big ? 2 : 1) - Math.hypot(f.x - me.x, f.y - me.y) / api.H * 2.5 + Math.random() * 0.3; if (!best || sc > best.sc) best = { g: f, sc }; }
          goal = best && best.g;
        }
        botS.g = goal;
      }
      const g = botS.g; if (!g) return null;
      const dx = g.x - me.x, dy = g.y - me.y, l = Math.hypot(dx, dy);
      return l > 6 ? { x: dx / l, y: dy / l, th: [0.66, 0.82, 0.97][d] } : null;
    }

    function update(dt) {
      const a = A(), W = api.W;
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const x = P[1].score, y = P[2].score; api.point(x > y ? 1 : y > x ? 2 : 0, `${x} : ${y} honey`); } return; }
      timeLeft -= dt;
      if (timeLeft <= 0) { timeLeft = 0; endT = 1.2; api.sfx('go'); }
      for (const f of flowers) f.full = Math.min(1, f.full + dt / (f.big ? 5 : 7));
      for (const k of drops) { k.t += dt; k.x = U.clamp(k.x + k.vx * dt, a.x0 + 8, a.x1 - 8); k.y = U.clamp(k.y + k.vy * dt, a.y0 + 8, a.y1 - 8); k.vx *= Math.exp(-4 * dt); k.vy *= Math.exp(-4 * dt); }
      for (const p of [1, 2]) {
        const o = P[p], inp = p === 2 && api.bot ? botInput(dt) : stick.input(p);
        o.stun = Math.max(0, o.stun - dt);
        const sp = W * 0.64 * (1 - o.load * 0.12) * (o.stun ? 0.3 : 1);
        o.vx = U.lerp(o.vx, inp ? inp.x * sp * inp.th : 0, 1 - Math.exp(-6 * dt)); o.vy = U.lerp(o.vy, inp ? inp.y * sp * inp.th : 0, 1 - Math.exp(-6 * dt));
        o.x = U.clamp(o.x + o.vx * dt, a.x0 + a.r, a.x1 - a.r); o.y = U.clamp(o.y + o.vy * dt, a.y0 + a.r, a.y1 - a.r);
        if (Math.hypot(o.vx, o.vy) > 25) o.a = Math.atan2(o.vy, o.vx);
        // sipping: stay on a full flower for a moment
        const f = flowers.find(f => f.full >= 1 && Math.hypot(f.x - o.x, f.y - o.y) < a.r * (f.big ? 1.7 : 1.2));
        if (f && o.load < MAX && !o.stun) { o.sip += dt; if (o.sip > 0.6) { o.sip = 0; f.full = 0; o.load = Math.min(MAX, o.load + (f.big ? 2 : 1)); api.sfx('place'); api.buzz(10); api.burst(f.x, f.y, f.col, 10, 0.5); } } else o.sip = 0;
        for (const k of drops) if (!k.dead && k.t > 0.4 && o.load < MAX && !o.stun && Math.hypot(k.x - o.x, k.y - o.y) < a.r * 1.1) { k.dead = true; o.load++; api.sfx('tap'); }
        if (o.load && Math.hypot(o.x - W / 2, o.y - a.hy[p]) < a.r * 2) { o.score += o.load; pops.push({ x: W / 2, y: a.hy[p], text: `+${o.load}`, p, t: 0 }); api.burst(W / 2, a.hy[p], '#ffd23f', 8 + o.load * 6, 0.8); api.sfx('score'); o.load = 0; }
      }
      drops = drops.filter(k => !k.dead);
      const A1 = P[1], B = P[2], dx = B.x - A1.x, dy = B.y - A1.y, d = Math.hypot(dx, dy);
      if (d < a.r * 1.8 && d > 0) {
        const nx = dx / d, ny = dy / d;
        for (const [o, e, other] of [[A1, -1, B], [B, 1, A1]]) {
          const spill = o.load > other.load && !o.stun ? o.load : 0;
          if (spill) { for (let i = 0; i < spill; i++) { const an = U.rand(0, 7); drops.push({ x: o.x, y: o.y, vx: Math.cos(an) * W * 0.7, vy: Math.sin(an) * W * 0.7, t: 0 }); } o.load = 0; o.stun = 0.8; api.sfx('hit'); api.shake(5); api.buzz(40); }
          o.vx = e * nx * W * 0.6; o.vy = e * ny * W * 0.6; o.x += e * nx * (a.r * 1.8 - d) / 2; o.y += e * ny * (a.r * 1.8 - d) / 2;
        }
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      c.fillStyle = '#86cd66'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      if (!P) return;
      const a = A();
      for (let i = 0; i < 90; i++) { const x = (i * 97 % 101) / 101 * W, y = (i * 53 % 103) / 103 * H, sw = Math.sin(t * 1.5 + i) * 2; for (let k = -1; k <= 1; k++) U.line(c, x + k * 3, y, x + k * 5 + sw, y - 8, 1.8, '#64ad49'); }
      for (const f of flowers) {
        TP.drawFlower(c, f.x, f.y, a.r * (f.big ? 1.6 : 1.1), f.col, f.full, lw);
        if (f.full < 1) { c.beginPath(); c.arc(f.x, f.y, a.r * 0.45, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f.full); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke(); }
      }
      for (const p of [1, 2]) {
        const y = a.hy[p], R = a.r * 1.55;
        U.circle(c, W / 2, y + 7, R, 'rgba(0,0,0,.22)');
        for (let i = 0; i < 4; i++) { const k = 1 - i * 0.22; c.beginPath(); c.ellipse(W / 2, y, R * k, R * k, 0, 0, 7); U.ink(c, i % 2 ? '#f0ab2b' : '#ffc83d', lw * 0.8); }
        U.circle(c, W / 2, y, R * 0.18, '#5a3410');
        U.ring(c, W / 2, y, a.r * 2, 4, TP.color(p));
        U.pill(c, `${P[p].score}`, W / 2 + R + 34, y, 16, TP.color(p), '#fff', p === 2 && api.pvp);
      }
      for (const k of drops) { U.disc(c, k.x, k.y + Math.sin(t * 6 + k.x) * 2, 7, '#ffd23f', lw * 0.6); U.circle(c, k.x - 2, k.y - 2, 2, '#fff'); }
      for (const p of [1, 2]) {
        const o = P[p];
        c.beginPath(); c.ellipse(o.x, o.y + a.r * 1.3, a.r * 0.8, a.r * 0.3, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.2)'; c.fill();
        const y = o.y + Math.sin(t * 9 + p) * 2;
        TP.drawBee(c, o.x, y, a.r, TP.color(p), o.a, lw, o.load);
        if (o.stun) for (let i = 0; i < 3; i++) U.disc(c, o.x + Math.cos(t * 6 + i * 2.1) * a.r, y - a.r + Math.sin(t * 6 + i * 2.1) * a.r * 0.3, 4, '#ffd23f', 2);
        if (o.sip) { c.beginPath(); c.arc(o.x, y, a.r * 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o.sip / 0.6); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke(); }
      }
      for (const pp of pops) { c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1); U.otext(c, pp.text, pp.x, pp.y + (pp.p === 1 ? -1 : 1) * (30 + pp.t * 40), a.r * 1.2 * U.back(Math.min(1, pp.t * 5)), '#ffd23f', pp.p === 2 && api.pvp); c.restore(); }
      const tl = Math.ceil(timeLeft);
      U.pill(c, `${tl}s`, W - 30, H / 2, 13, tl <= 5 ? '#ff5d73' : TP.INK, '#fff');
      stick.draw(c);
      if (timeLeft > TIME - 3.5) TP.tip(c, api, 'DRAG TO FLY · BRING NECTAR HOME', 0.66);
    }

    return { reset, update, draw, onDown: stick.onDown, onMove: stick.onMove, onUp: stick.onUp, get _s() { return { a: P[1].score, b: P[2].score }; } };
  },
});
TP.drawFlower = function (c, x, y, r, col, full, lw) {
  const U = TP.util, k = 0.7 + full * 0.3;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.62 * k, y + Math.sin(a) * r * 0.62 * k, r * 0.46 * k, r * 0.32 * k, a, 0, 7); U.ink(c, col, lw * 0.8); }
  U.disc(c, x, y, r * 0.42, full >= 1 ? '#ffb400' : '#a8863f', lw * 0.8);
  if (full >= 1) U.circle(c, x - r * 0.12, y - r * 0.14, r * 0.1, '#fff');
};
TP.drawBee = function (c, x, y, r, col, a, lw, load) {
  const U = TP.util, flap = Math.sin(performance.now() / 28) * 0.35;
  c.save(); c.translate(x, y); c.rotate(a);
  for (const e of [-1, 1]) { c.save(); c.rotate(e * (0.25 + flap * 0.4)); c.beginPath(); c.ellipse(-r * 0.15, e * r * 0.85, r * 0.45, r * 0.7, e * 0.4, 0, 7); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = 'rgba(27,31,46,.5)'; c.stroke(); c.restore(); }
  c.beginPath(); c.moveTo(-r, -r * 0.18); c.lineTo(-r * 1.35, 0); c.lineTo(-r, r * 0.18); c.closePath(); c.fillStyle = TP.INK; c.fill();
  c.beginPath(); c.ellipse(-r * 0.15, 0, r * 0.95, r * 0.68, 0, 0, 7); U.ink(c, '#ffd23f', lw);
  c.save(); c.clip(); c.fillStyle = TP.INK; c.fillRect(-r * 0.75, -r, r * 0.22, r * 2); c.fillRect(-r * 0.25, -r, r * 0.22, r * 2); c.restore();
  U.disc(c, r * 0.62, 0, r * 0.52, col, lw);
  for (const e of [-1, 1]) { U.line(c, r * 0.95, e * r * 0.2, r * 1.35, e * r * 0.5, lw * 0.7, TP.INK); U.circle(c, r * 1.35, e * r * 0.5, r * 0.09, TP.INK); U.disc(c, r * 0.76, e * r * 0.2, r * 0.17, '#fff', lw * 0.5); U.circle(c, r * 0.82, e * r * 0.2, r * 0.09, TP.INK); }
  c.restore();
  for (let i = 0; i < load; i++) U.disc(c, x + (i - (load - 1) / 2) * r * 0.55, y - r * 1.45, r * 0.24, '#ffb400', lw * 0.6);
};
