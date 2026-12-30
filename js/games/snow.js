TP.register({
  isNew: true,
  id: 'snow', name: 'Snowball Fight', color: '#9fd4ff', target: 3, realtime: true, pointDelay: 1.7,
  how: 'Slide to move, lift your finger to throw. Hold longer for a bigger snowball.',
  keys: 'Blue ← → and ↑  ·  Red A D and W',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#dcefff'; c.fillRect(0, 0, w, h);
    TP.drawBuddy(c, w * 0.34, h * 0.68, w * 0.19, TP.P1, { lw: 5, mood: 'angry', ly: -1 });
    TP.drawBuddy(c, w * 0.72, h * 0.24, w * 0.14, TP.P2, { lw: 5, mood: 'dizzy' });
    U.disc(c, w * 0.62, h * 0.44, w * 0.1, '#fff', 6);
    for (let i = 0; i < 5; i++) U.circle(c, w * (0.52 - i * 0.03), h * (0.52 + i * 0.035), w * (0.04 - i * 0.006), '#fff');
  },
  create(api) {
    const U = TP.util;
    let P, balls, walls, done, endT, result, flakes, prints, botS;
    const A = () => { const W = api.W, H = api.H; return { r: U.clamp(W * 0.075, 18, 36), y1: H - api.inset.b - H * 0.13, y2: api.inset.t + H * 0.13 }; };

    function reset() {
      const a = A(), W = api.W, H = api.H;
      P = {};
      for (const p of [1, 2]) P[p] = { x: W / 2, y: p === 1 ? a.y1 : a.y2, tx: W / 2, hp: 3, cool: 0.4, hold: null, stun: 0, walk: 0, throwT: 0 };
      balls = []; prints = []; done = false; endT = 0; botS = { t: 0.6, aimed: false };
      walls = [];
      const rows = [[0.22, 0.42], [0.78, 0.42], [0.5, 0.5], [0.22, 0.58], [0.78, 0.58]];
      for (const [fx, fy] of rows) walls.push({ x: fx * W, y: fy * H, w: W * 0.17, h: H * 0.03, hp: 3, shake: 0 });
      if (!flakes) flakes = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), r: U.rand(1, 3), s: U.rand(0.02, 0.07) }));
    }

    function throwBall(p, held) {
      const me = P[p], a = A();
      if (me.cool > 0 || me.stun > 0 || done) return;
      const k = U.clamp(held / 1.1, 0, 1), dir = p === 1 ? -1 : 1;
      balls.push({ p, x: me.x, y: me.y + dir * a.r, vx: U.clamp(me.vx * 0.3, -api.W * 0.25, api.W * 0.25), vy: dir * api.H * (0.75 - k * 0.2), r: a.r * (0.36 + k * 0.42), big: k > 0.75, spin: 0 });
      me.cool = 0.32 + k * 0.2; me.throwT = 1; api.sfx('dash'); api.buzz(8);
    }

    function onDown(p) { const s = api.bot ? 1 : p.side; P[s].hold = { id: p.id, t: 0 }; P[s].tx = p.x; }
    function onMove(p) { for (const q of [1, 2]) if (P[q].hold && P[q].hold.id === p.id) P[q].tx = p.x; }
    function onUp(p) { for (const q of [1, 2]) { const me = P[q]; if (me.hold && me.hold.id === p.id) { const t = me.hold.t; me.hold = null; throwBall(q, t); } } }
    function onKey(k) { if (k === 'ArrowUp' || k === ' ') throwBall(1, 0.4); if (k === 'w' && !api.bot) throwBall(2, 0.4); }

    function botThink(dt) {
      const me = P[2], foe = P[1], d = api.diff, a = A();
      botS.t -= dt;
      // dodge an incoming ball, if it spotted that one
      let danger = null;
      for (const b of balls) if (b.p === 1) {
        if (b.seen === undefined) b.seen = Math.random() < [0.25, 0.5, 0.72][d];
        if (b.seen && b.y > me.y && b.y - me.y < api.H * 0.3 && Math.abs(b.x - me.x) < a.r + b.r + 6) danger = b;
      }
      if (danger) { const dir = me.x > danger.x ? 1 : -1; me.tx = me.x + dir * a.r * 2.5; if (me.tx < a.r || me.tx > api.W - a.r) me.tx = me.x - dir * a.r * 4; return; }
      // walk to a firing spot first, then throw from there
      if (botS.t <= 0 && Math.abs(me.x - me.tx) < 8) {
        if (botS.aimed) throwBall(2, U.rand(0, [0.4, 0.8, 1.1][d]));
        me.tx = U.clamp(foe.x + U.rand(-1, 1) * a.r * [3, 1.6, 0.7][d], a.r, api.W - a.r);
        botS.aimed = true; botS.t = U.rand(...[[0.8, 1.4], [0.55, 1], [0.4, 0.75]][d]);
      }
    }

    function hitFx(x, y, big) { api.burst(x, y, '#ffffff', big ? 26 : 12, big ? 1 : 0.7, big ? 1.3 : 1); api.ripple(x, y, '#fff', big ? 70 : 40); }

    function update(dt) {
      const a = A(), W = api.W, H = api.H, K = api.keys;
      for (const w of walls) w.shake = Math.max(0, w.shake - dt * 3);
      for (const f of prints) f.t += dt; prints = prints.filter(f => f.t < 3);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, result ? 'SNOWED UNDER!' : 'BOTH DOWN'); } }
      if (api.bot && !done) botThink(dt);
      for (const p of [1, 2]) {
        const me = P[p], ox = me.x;
        me.cool = Math.max(0, me.cool - dt); me.stun = Math.max(0, me.stun - dt); me.throwT = Math.max(0, me.throwT - dt * 5);
        if (me.hold) me.hold.t += dt;
        const l = K.has(p === 1 ? 'ArrowLeft' : 'a'), r = K.has(p === 1 ? 'ArrowRight' : 'd');
        if ((l || r) && !(api.bot && p === 2)) me.tx = me.x + ((r ? 1 : 0) - (l ? 1 : 0)) * 60;
        const sp = W * (api.bot && p === 2 ? [0.45, 0.65, 0.95][api.diff] : 1.15) * (me.hold ? 1 - Math.min(0.35, me.hold.t * 0.3) : 1);
        if (!me.stun && me.hp > 0) me.x = U.clamp(me.x + U.clamp(me.tx - me.x, -sp * dt, sp * dt), a.r, W - a.r);
        me.vx = (me.x - ox) / Math.max(dt, 1e-3);
        const moved = Math.abs(me.x - ox); me.walk += moved * 0.14;
        if (moved > 0.5 && Math.floor(me.walk / 3) !== me.step) { me.step = Math.floor(me.walk / 3); prints.push({ x: me.x + (me.step % 2 ? 1 : -1) * a.r * 0.4, y: me.y + a.r * 0.9, t: 0 }); }
      }
      for (const b of balls) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.spin += dt * 9;
        for (const w of walls) {
          if (w.hp <= 0 || b.dead) continue;
          if (Math.abs(b.x - w.x) < w.w / 2 + b.r * 0.5 && Math.abs(b.y - w.y) < w.h / 2 + b.r * 0.5) { b.dead = true; w.hp -= b.big ? 2 : 1; w.shake = 1; hitFx(b.x, b.y, b.big); api.sfx('wall'); }
        }
        for (const o of balls) if (o.p !== b.p && !o.dead && !b.dead && Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r) {
          if (b.r <= o.r * 1.3) b.dead = true; if (o.r <= b.r * 1.3) o.dead = true; hitFx((b.x + o.x) / 2, (b.y + o.y) / 2); api.sfx('wall');
        }
        const t = P[b.p === 1 ? 2 : 1];
        if (!b.dead && !done && t.hp > 0 && Math.hypot(b.x - t.x, b.y - t.y) < a.r * 0.9 + b.r) {
          b.dead = true; t.hp -= b.big ? 2 : 1; t.stun = b.big ? 0.8 : 0.35; t.hold = null;
          hitFx(b.x, b.y, true); api.shake(b.big ? 9 : 5); api.sfx('hit'); api.buzz(50);
          if (t.hp <= 0) { done = true; result = b.p; endT = 0.9; hitFx(t.x, t.y, true); }
        }
        if (b.y < -40 || b.y > H + 40) b.dead = true;
      }
      balls = balls.filter(b => !b.dead);
    }

    function tree(c, x, y, s) {
      c.beginPath(); c.ellipse(x + s * 0.2, y + s * 0.6, s * 0.8, s * 0.3, 0, 0, 7); c.fillStyle = 'rgba(60,100,150,.22)'; c.fill();
      for (const [k, col] of [[1, '#2f7d5b'], [0.72, '#38946c'], [0.44, '#43a97c']]) {
        c.beginPath();
        for (let i = 0; i < 16; i++) { const an = i / 16 * Math.PI * 2, rr = s * k * (i % 2 ? 0.7 : 1); c.lineTo(x + Math.cos(an) * rr, y - (1 - k) * s * 0.5 + Math.sin(an) * rr); }
        c.closePath(); U.ink(c, col, TP.lw * 0.7);
      }
      U.circle(c, x, y - s * 0.35, s * 0.18, '#fff');
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, tt = performance.now() / 1000, a = A();
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#cfe4f8'); g.addColorStop(0.5, '#f4faff'); g.addColorStop(1, '#cfe4f8');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (!P) return;
      for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse((i * 137 % 100) / 100 * W, (i * 71 % 100) / 100 * H, W * 0.16, H * 0.018, 0, 0, 7); c.fillStyle = 'rgba(120,170,220,.16)'; c.fill(); }
      for (const p of [1, 2]) { c.fillStyle = p === 1 ? 'rgba(63,142,252,.12)' : 'rgba(255,93,115,.12)'; c.fillRect(0, p === 1 ? H * 0.7 : 0, W, H * 0.3); }
      for (const [x, y, s] of [[0.03, 0.29, 1.1], [0.97, 0.33, 0.8], [0.02, 0.7, 0.8], [0.96, 0.69, 1.15], [0.06, 0.5, 0.65], [0.95, 0.5, 0.7]]) tree(c, x * W, y * H, a.r * s * 1.2);
      for (const f of prints) { c.beginPath(); c.ellipse(f.x, f.y, a.r * 0.2, a.r * 0.13, 0, 0, 7); c.fillStyle = `rgba(100,150,200,${0.3 * (1 - f.t / 3)})`; c.fill(); }
      // snow-brick walls that crumble
      for (const w of walls) {
        if (w.hp <= 0) { for (let i = 0; i < 6; i++) U.circle(c, w.x + (i - 2.5) * w.w * 0.16, w.y + (i % 2) * 5, w.h * 0.22, '#e3f0fc'); continue; }
        // a heap of snow that gets smaller with every hit
        const x = w.x + Math.sin(w.shake * 40) * w.shake * 4, k = 0.55 + w.hp * 0.15, rw = w.w * 0.5 * k, rh = w.h * k;
        const lumps = [[-0.62, 0.15, 0.85], [0.62, 0.15, 0.85], [-0.22, -0.35, 1.15], [0.3, -0.2, 1]];
        c.beginPath(); c.ellipse(x + 3, w.y + rh * 0.8, rw * 1.3, rh * 0.6, 0, 0, 7); c.fillStyle = 'rgba(60,100,150,.28)'; c.fill();
        for (const [dx, dy, r] of lumps) U.disc(c, x + dx * rw, w.y + dy * rh, rh * r, '#fff', lw * 2);
        for (const [dx, dy, r] of lumps) U.circle(c, x + dx * rw, w.y + dy * rh, rh * r, '#fff');
        for (const [dx, dy, r] of lumps) U.circle(c, x + dx * rw + rh * 0.15, w.y + dy * rh + rh * 0.25, rh * r * 0.6, '#dcecfb');
        U.circle(c, x - rw * 0.3, w.y - rh * 0.6, rh * 0.3, '#fff');
      }
      for (const p of [1, 2]) {
        const me = P[p], dir = p === 1 ? -1 : 1, flip = p === 2 && api.pvp, down = me.hp <= 0;
        c.beginPath(); c.ellipse(me.x, me.y + a.r * 0.85, a.r, a.r * 0.35, 0, 0, 7); c.fillStyle = 'rgba(60,100,150,.28)'; c.fill();
        TP.drawBuddy(c, me.x, me.y - dir * me.throwT * a.r * 0.3, a.r, TP.color(p), { walk: me.walk, flip, ly: -1, lx: U.clamp((P[p === 1 ? 2 : 1].x - me.x) / 80, -1, 1) * (flip ? -1 : 1), mood: down || me.stun ? 'dizzy' : 'angry', sq: me.stun * 0.2 });
        if (down) { U.disc(c, me.x, me.y, a.r * 0.7, '#fff', lw); U.disc(c, me.x - a.r * 0.4, me.y + a.r * 0.3, a.r * 0.5, '#fff', lw); U.disc(c, me.x + a.r * 0.45, me.y + a.r * 0.3, a.r * 0.45, '#fff', lw); }
        // the snowball being packed
        if (me.hold && !me.cool) { const k = U.clamp(me.hold.t / 1.1, 0, 1); U.disc(c, me.x + a.r * 0.95, me.y + dir * a.r * 0.4, a.r * (0.36 + k * 0.42), '#fff', lw * 0.8); if (k > 0.75) U.ring(c, me.x + a.r * 0.95, me.y + dir * a.r * 0.4, a.r * (1 + Math.sin(tt * 14) * 0.08), lw, '#ffb400'); }
        // hearts
        const hy = me.y - dir * a.r * 2.1;
        for (let i = 0; i < 3; i++) {
          const x = me.x + (i - 1) * a.r * 0.75, s = a.r * 0.3;
          c.save(); c.translate(x, hy); if (flip) c.rotate(Math.PI);
          c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.6, -s * 0.2, -s * 0.7, -s * 1.3, 0, -s * 0.4); c.bezierCurveTo(s * 0.7, -s * 1.3, s * 1.6, -s * 0.2, 0, s);
          U.ink(c, i < me.hp ? '#ff4d6d' : '#c7d6e6', lw * 0.7); c.restore();
        }
      }
      for (const b of balls) {
        c.beginPath(); c.ellipse(b.x, b.y + a.r * 0.9, b.r * 0.8, b.r * 0.35, 0, 0, 7); c.fillStyle = 'rgba(60,100,150,.25)'; c.fill();
        TP.trailOf(b, 0.12).draw(c, b.x, b.y, b.r, '#ffffff', 0.8);
        U.disc(c, b.x, b.y, b.r, '#fff', lw * 0.9);
        U.circle(c, b.x + Math.cos(b.spin) * b.r * 0.4, b.y + Math.sin(b.spin) * b.r * 0.4, b.r * 0.22, '#cfe4f8');
      }
      for (const f of flakes) U.circle(c, ((f.x + Math.sin(tt * 0.6 + f.y * 9) * 0.03 + 1) % 1) * W, ((f.y + tt * f.s) % 1) * H, f.r, 'rgba(255,255,255,.95)');
    }

    return { reset, update, draw, onDown, onMove, onUp, onKey, get _s() { return { a: P[1].hp, b: P[2].hp }; } };
  },
});
