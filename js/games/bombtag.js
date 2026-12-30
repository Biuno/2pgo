TP.register({
  isNew: true,
  id: 'bombtag', name: 'Bomb Tag', color: '#ff6b6b', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Holding the bomb? Touch your rival to pass it on before it blows.',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#4b3b74'; c.fillRect(0, 0, w, h);
    TP.drawBuddy(c, w * 0.32, h * 0.66, w * 0.18, TP.P1, { lw: 5, mood: 'happy', lx: 1 });
    TP.drawBuddy(c, w * 0.7, h * 0.56, w * 0.17, TP.P2, { lw: 5, mood: 'dizzy' });
    TP.drawFuseBomb(c, w * 0.7, h * 0.26, w * 0.14, 0.3, 6);
  },
  create(api) {
    const U = TP.util;
    let P, holder, fuse, full, immune, boxes, shoe, shoeT, done, age, botS, puffs;
    const stick = TP.stick(api);
    const A = () => { const W = api.W, H = api.H; return { x0: 10, x1: W - 10, y0: api.inset.t + H * 0.085, y1: H - api.inset.b - H * 0.085, r: U.clamp(W * 0.058, 16, 30) }; };

    function reset() {
      const a = A(), W = api.W, H = api.H, b = a.r * 2;
      P = {};
      for (const p of [1, 2]) P[p] = { x: W / 2, y: p === 1 ? a.y1 - a.r * 3 : a.y0 + a.r * 3, vx: 0, vy: 0, walk: 0, fast: 0 };
      // crates to hide behind, mirrored for both
      boxes = [{ x: W / 2 - b, y: H / 2 - b / 2, w: b * 2, h: b }];
      for (const [fx, fy, w, h] of [[0.2, 0.33, 1, 2], [0.68, 0.3, 2, 1]]) { const x = a.x0 + (a.x1 - a.x0) * fx - b / 2, y = a.y0 + (a.y1 - a.y0) * fy - b / 2; boxes.push({ x, y, w: w * b, h: h * b }, { x: W - x - w * b, y: H - y - h * b, w: w * b, h: h * b }); }
      holder = api.round % 2 === 0 ? 1 : 2; full = fuse = U.rand(8, 13); immune = 1.2; shoe = null; shoeT = 3; done = 0; age = 0; botS = { t: 0, dx: 0, dy: 0 }; puffs = [];
      stick.reset();
    }

    function collide(o, r) {
      const a = A();
      o.x = U.clamp(o.x, a.x0 + r, a.x1 - r); o.y = U.clamp(o.y, a.y0 + r, a.y1 - r);
      for (const b of boxes) {
        const nx = U.clamp(o.x, b.x, b.x + b.w), ny = U.clamp(o.y, b.y, b.y + b.h), dx = o.x - nx, dy = o.y - ny, d = Math.hypot(dx, dy);
        if (d < r && d > 0) { o.x = nx + dx / d * r; o.y = ny + dy / d * r; }
      }
    }
    const blocked = (x, y, r) => { const a = A(); if (x < a.x0 + r || x > a.x1 - r || y < a.y0 + r || y > a.y1 - r) return true; return boxes.some(b => x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r); };

    // bot: score 16 directions by how far they lead from (or to) the rival
    function botInput(dt) {
      const me = P[2], foe = P[1], a = A(), d = api.diff;
      botS.t -= dt;
      if (botS.t <= 0) {
        botS.t = [0.3, 0.18, 0.09][d];
        let best = null;
        for (let i = 0; i < 16; i++) {
          const an = i / 16 * Math.PI * 2, dx = Math.cos(an), dy = Math.sin(an);
          let free = 0; for (let k = 1; k <= 4; k++) { if (blocked(me.x + dx * a.r * k, me.y + dy * a.r * k, a.r * 0.8)) break; free = k; }
          const x = me.x + dx * a.r * free, y = me.y + dy * a.r * free, dist = Math.hypot(x - foe.x, y - foe.y);
          let sc = holder === 2 ? -dist + free * a.r * 0.5 : dist + free * a.r * 1.3 - (Math.abs(x - api.W / 2) + Math.abs(y - api.H / 2)) * 0.25;
          if (shoe) sc -= Math.hypot(x - shoe.x, y - shoe.y) * 0.3;
          sc += Math.random() * a.r * [4, 2, 0.5][d];
          if (!best || sc > best.sc) best = { sc, dx, dy };
        }
        botS.dx = best.dx; botS.dy = best.dy;
      }
      return { x: botS.dx, y: botS.dy, th: [0.78, 0.9, 1][d] };
    }

    function update(dt) {
      const a = A(), W = api.W;
      for (const q of puffs) q.t += dt; puffs = puffs.filter(q => q.t < 0.5);
      if (done) return;
      age += dt; fuse -= dt; immune = Math.max(0, immune - dt);
      for (const p of [1, 2]) {
        const o = P[p], inp = p === 2 && api.bot ? botInput(dt) : stick.input(p);
        o.fast = Math.max(0, o.fast - dt);
        const sp = W * 0.52 * (o.fast > 0 ? 1.4 : 1) * (holder === p ? 1.1 : 1);
        o.vx = U.lerp(o.vx, inp ? inp.x * sp * inp.th : 0, 1 - Math.exp(-12 * dt)); o.vy = U.lerp(o.vy, inp ? inp.y * sp * inp.th : 0, 1 - Math.exp(-12 * dt));
        o.x += o.vx * dt; o.y += o.vy * dt; collide(o, a.r);
        const v = Math.hypot(o.vx, o.vy); o.walk += v * dt * 0.09;
        if (v > W * 0.3 && Math.random() < dt * 12) puffs.push({ x: o.x, y: o.y + a.r * 0.8, t: 0 });
      }
      if (!immune && Math.hypot(P[1].x - P[2].x, P[1].y - P[2].y) < a.r * 2) {
        holder = holder === 1 ? 2 : 1; immune = 1; api.sfx('hit'); api.buzz(40); api.shake(4); api.burst((P[1].x + P[2].x) / 2, (P[1].y + P[2].y) / 2, '#fff', 14, 0.8);
      }
      shoeT -= dt;
      if (!shoe && shoeT <= 0) { for (let i = 0; i < 30; i++) { const x = U.rand(a.x0 + a.r, a.x1 - a.r), y = U.rand(a.y0 + a.r * 2, a.y1 - a.r * 2); if (!blocked(x, y, a.r)) { shoe = { x, y, t: 0 }; break; } } }
      if (shoe) { shoe.t += dt; for (const p of [1, 2]) if (shoe && Math.hypot(P[p].x - shoe.x, P[p].y - shoe.y) < a.r * 1.5) { P[p].fast = 3; shoe = null; shoeT = 5; api.sfx('score'); } }
      if (Math.floor((fuse + dt) * (fuse < 3 ? 6 : 2)) !== Math.floor(fuse * (fuse < 3 ? 6 : 2))) api.sfx('tick');
      if (fuse <= 0) {
        done = holder; const o = P[holder]; api.shake(14); api.buzz(90); api.sfx('bad'); api.burst(o.x, o.y, '#ffd23f', 40, 1.6, 1.6); api.burst(o.x, o.y, '#ff6b4a', 30, 1.1, 1.5); api.ripple(o.x, o.y, '#fff', a.r * 7);
        api.point(holder === 1 ? 2 : 1, 'KABOOM!');
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      c.fillStyle = '#2d2450'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.16);
      if (!P) return;
      const a = A();
      U.box(c, a.x0 - 4, a.y0 - 4, a.x1 - a.x0 + 8, a.y1 - a.y0 + 8, 14, '#6a58a8', lw * 1.3);
      for (let y = a.y0, j = 0; y < a.y1; y += 40, j++) for (let x = a.x0 + (j % 2) * 40; x < a.x1; x += 80) { c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(x, y, Math.min(40, a.x1 - x), Math.min(40, a.y1 - y)); }
      // the whole floor flashes red as the fuse runs short
      if (fuse < 3 && !done) { c.fillStyle = `rgba(255,70,70,${0.12 + 0.12 * Math.sin(t * 18)})`; c.fillRect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0); }
      for (const q of puffs) U.circle(c, q.x, q.y - q.t * 10, 4 + q.t * 12, `rgba(255,255,255,${0.35 * (1 - q.t * 2)})`);
      for (const b of boxes) {
        U.box(c, b.x + 4, b.y + 10, b.w, b.h, 8, 'rgba(0,0,0,.3)', 0);
        U.box(c, b.x, b.y, b.w, b.h, 8, '#d99a52', lw);
        U.box(c, b.x + 6, b.y + 6, b.w - 12, b.h - 12, 5, '#c4843f', lw * 0.6);
        U.line(c, b.x + 8, b.y + 8, b.x + b.w - 8, b.y + b.h - 8, lw * 1.6, '#e8b377'); U.line(c, b.x + b.w - 8, b.y + 8, b.x + 8, b.y + b.h - 8, lw * 1.6, '#e8b377');
      }
      if (shoe) { const s = U.back(Math.min(1, shoe.t * 4)) * a.r * 0.8, y = shoe.y + Math.sin(shoe.t * 5) * 3; U.disc(c, shoe.x, y, s, '#34d17a', lw); U.text(c, '»', shoe.x, y, s * 1.5, '#fff'); }
      for (const p of [1, 2]) {
        const o = P[p], o2 = P[p === 1 ? 2 : 1], flip = p === 2 && api.pvp;
        if (done === p) { c.beginPath(); c.arc(o.x, o.y, a.r * 1.3, 0, 7); c.fillStyle = 'rgba(30,20,30,.5)'; c.fill(); }
        c.beginPath(); c.ellipse(o.x, o.y + a.r * 0.85, a.r, a.r * 0.35, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill();
        TP.drawBuddy(c, o.x, o.y, a.r, TP.color(p), { walk: o.walk, flip, lx: U.clamp((o2.x - o.x) / 60, -1, 1) * (flip ? -1 : 1), ly: U.clamp((o2.y - o.y) / 60, -1, 1) * (flip ? -1 : 1), mood: done === p ? 'dizzy' : holder === p ? (fuse < 3 ? 'dizzy' : 'angry') : 'happy' });
      }
      if (!done) {
        const o = P[holder], beat = 1 + Math.max(0, Math.sin(t * (fuse < 3 ? 22 : 8))) * (fuse < 3 ? 0.22 : 0.08);
        TP.drawFuseBomb(c, o.x, o.y - a.r * 1.7, a.r * 0.8 * beat, fuse / full, lw);
        if (immune > 0 && age > 1) U.ring(c, P[holder === 1 ? 2 : 1].x, P[holder === 1 ? 2 : 1].y, a.r * 1.5, 3, 'rgba(255,255,255,.6)');
      }
      stick.draw(c);
      if (age < 3.5) TP.tip(c, api, 'DRAG TO RUN · TOUCH TO PASS THE BOMB');
    }

    return { reset, update, draw, onDown: stick.onDown, onMove: stick.onMove, onUp: stick.onUp, get _s() { return { holder, fuse }; } };
  },
});
TP.drawFuseBomb = function (c, x, y, r, left, lw) {
  const U = TP.util;
  U.disc(c, x, y, r, '#2b2f45', lw);
  U.circle(c, x - r * 0.35, y - r * 0.35, r * 0.22, 'rgba(255,255,255,.5)');
  U.box(c, x - r * 0.3, y - r * 1.25, r * 0.6, r * 0.35, 3, '#8a91a8', lw * 0.7);
  const ex = x + r * (0.2 + left * 0.9), ey = y - r * (1.25 + left * 0.5);
  c.beginPath(); c.moveTo(x, y - r * 1.2); c.quadraticCurveTo(x + r * 0.1, y - r * 1.9, ex, ey); c.lineWidth = lw * 1.4; c.strokeStyle = '#c98a4b'; c.stroke();
  const s = r * (0.3 + Math.random() * 0.15);
  for (let i = 0; i < 6; i++) { const a = i + performance.now() / 90; U.line(c, ex, ey, ex + Math.cos(a) * s * 1.7, ey + Math.sin(a) * s * 1.7, 2.5, '#ffd23f'); }
  U.circle(c, ex, ey, s * 0.6, '#fff');
};
