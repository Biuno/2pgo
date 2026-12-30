TP.register({
  isNew: true,
  id: 'firefight', name: 'Fire Brigade', color: '#ff7a3d', target: 2, realtime: true, pointDelay: 1.9,
  how: 'Hold to spray. Push the flames into your rival\'s house and keep yours dry.',
  keys: 'Blue ← → aim, ↑ spray  ·  Red A D aim, W spray',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#6fbf57'; c.fillRect(0, 0, w, h);
    TP.drawFlame(c, w * 0.62, h * 0.4, w * 0.24, 0, 5);
    for (let i = 0; i < 7; i++) U.disc(c, w * (0.3 + i * 0.04), h * (0.64 - i * 0.04), w * 0.045, '#9fe4ff', 4);
    TP.drawBuddy(c, w * 0.25, h * 0.74, w * 0.17, TP.P1, { lw: 5, mood: 'angry', lx: 1, ly: -1 });
  },
  create(api) {
    const U = TP.util, MAXHP = 6;
    let P, flames, drops, done, age, spawnT, steam, botS;
    const A = () => { const W = api.W, H = api.H, hh = H * 0.085; return { hh, y1: H - api.inset.b - H * 0.04 - hh, y2: api.inset.t + H * 0.04 + hh, r: U.clamp(W * 0.055, 16, 28) }; };
    const nozzle = p => { const a = A(); return { x: api.W / 2, y: p === 1 ? a.y1 - a.r * 1.6 : a.y2 + a.r * 1.6 }; };

    function reset() {
      P = {};
      for (const p of [1, 2]) P[p] = { a: p === 1 ? -Math.PI / 2 : Math.PI / 2, on: null, tank: 1, emit: 0, hp: MAXHP, hurt: 0, dry: false };
      flames = []; drops = []; steam = []; done = false; age = 0; spawnT = 0.4; botS = { t: 0 };
    }
    function spawn(dir) {
      const W = api.W, H = api.H;
      // pairs, one drifting each way, so nobody is favoured
      flames.push({ x: U.rand(0.18, 0.82) * W, y: H / 2 + dir * U.rand(0, H * 0.05), vx: U.rand(-0.06, 0.06) * W, vy: dir * H * U.rand(0.035, 0.05), size: 1, ph: U.rand(0, 7), born: 0 });
    }
    function aimAt(p, x, y) { const n = nozzle(p); let a = Math.atan2(y - n.y, x - n.x); const up = p === 1 ? -Math.PI / 2 : Math.PI / 2; const d = U.clamp(Math.atan2(Math.sin(a - up), Math.cos(a - up)), -1.25, 1.25); P[p].a = up + d; }
    function onDown(p) { const s = api.bot ? 1 : p.side; P[s].on = p.id; aimAt(s, p.x, p.y); }
    function onMove(p) { for (const q of [1, 2]) if (P[q].on === p.id) aimAt(q, p.x, p.y); }
    function onUp(p) { for (const q of [1, 2]) if (P[q].on === p.id) P[q].on = null; }

    function botThink(dt) {
      const me = P[2], n = nozzle(2), d = api.diff;
      botS.t -= dt;
      if (botS.t <= 0) {
        botS.t = [0.55, 0.35, 0.2][d];
        let best = null;
        for (const f of flames) { const dist = Math.hypot(f.x - n.x, f.y - n.y); if (dist < api.H * 0.55 && (!best || dist < best.dist)) best = { f, dist }; }
        botS.f = best && best.f;
        botS.err = U.rand(-1, 1) * [0.22, 0.11, 0.03][d];
      }
      if (botS.f && flames.includes(botS.f)) { const up = Math.PI / 2; let a = Math.atan2(botS.f.y - n.y, botS.f.x - n.x) + botS.err; a = up + U.clamp(a - up, -1.25, 1.25); me.a = U.lerp(me.a, a, 1 - Math.exp(-[4, 7, 12][d] * dt)); }
      botS.spray = !!botS.f && me.tank > (me.dry ? 0.5 : 0.05);
    }

    function update(dt) {
      const a = A(), W = api.W, H = api.H, K = api.keys;
      for (const s of steam) s.t += dt; steam = steam.filter(s => s.t < 0.7);
      for (const p of [1, 2]) P[p].hurt = Math.max(0, P[p].hurt - dt);
      if (done) return;
      age += dt; spawnT -= dt;
      if (spawnT <= 0) { spawnT = Math.max(1.6, 3.4 - age * 0.04); spawn(1); spawn(-1); api.sfx('tick'); }
      if (api.bot) botThink(dt);
      for (const p of [1, 2]) {
        const me = P[p], bot = api.bot && p === 2;
        if (!bot) { const turn = (K.has(p === 1 ? 'ArrowRight' : 'd') ? 1 : 0) - (K.has(p === 1 ? 'ArrowLeft' : 'a') ? 1 : 0); me.a += turn * (p === 1 ? 1.8 : -1.8) * dt; }
        const want = bot ? botS.spray : me.on !== null || K.has(p === 1 ? 'ArrowUp' : 'w');
        const can = want && me.tank > 0 && !me.dry;
        if (me.tank <= 0.02) me.dry = true; if (me.tank > 0.3) me.dry = false;
        me.tank = U.clamp(me.tank + (can ? -0.42 : 0.3) * dt, 0, 1); me.spraying = can;
        if (can) { me.emit -= dt; while (me.emit <= 0) { me.emit += 0.028; const n = nozzle(p), an = me.a + U.rand(-0.06, 0.06), sp = H * U.rand(0.78, 0.9); drops.push({ p, x: n.x + Math.cos(me.a) * a.r, y: n.y + Math.sin(me.a) * a.r, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, t: 0 }); } }
      }
      for (const d of drops) {
        d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt;
        for (const f of flames) {
          const R = a.r * (0.55 + f.size * 0.5);
          if (d.dead || Math.hypot(d.x - f.x, d.y - f.y) > R) continue;
          d.dead = true; f.size -= 0.022; f.vx += d.vx * 0.012; f.vy += d.vy * 0.012;
          if (Math.random() < 0.25) steam.push({ x: d.x, y: d.y, t: 0 });
        }
        if (d.t > 0.75 || d.x < 0 || d.x > W) d.dead = true;
      }
      drops = drops.filter(d => !d.dead);
      for (const f of flames) {
        f.born += dt; f.x += f.vx * dt; f.y += f.vy * dt;
        const max = H * 0.16, v = Math.hypot(f.vx, f.vy); if (v > max) { f.vx *= max / v; f.vy *= max / v; }
        // pushed flames slow back down to their own drift
        const want = Math.sign(f.vy || 1) * H * 0.045; f.vy = U.lerp(f.vy, want, 1 - Math.exp(-0.9 * dt)); f.vx *= Math.exp(-0.9 * dt);
        if (f.x < a.r) { f.x = a.r; f.vx = Math.abs(f.vx); } if (f.x > W - a.r) { f.x = W - a.r; f.vx = -Math.abs(f.vx); }
        if (f.size < 0.35) { f.dead = true; api.sfx('wall'); steam.push({ x: f.x, y: f.y, t: 0 }, { x: f.x + 10, y: f.y - 6, t: 0.1 }); continue; }
        const hit = f.y > a.y1 ? 1 : f.y < a.y2 ? 2 : 0;
        if (hit) { f.dead = true; P[hit].hp--; P[hit].hurt = 1; api.shake(7); api.buzz(50); api.sfx('bad'); api.burst(f.x, f.y, '#ff8a3d', 22, 1); }
      }
      flames = flames.filter(f => !f.dead);
      if (P[1].hp <= 0 || P[2].hp <= 0) { done = true; const x = P[1].hp, y = P[2].hp; api.point(x > y ? 1 : y > x ? 2 : 0, 'BURNT DOWN!'); }
    }

    function house(c, p) {
      const a = A(), W = api.W, lw = TP.lw, me = P[p], w = W * 0.56, x = W / 2 - w / 2, y = p === 1 ? a.y1 : a.y2 - a.hh, t = performance.now() / 1000;
      const dx = me.hurt > 0 ? Math.sin(me.hurt * 60) * 4 : 0;
      c.save(); c.translate(dx, 0);
      U.box(c, x + 4, y + 8, w, a.hh, 10, 'rgba(0,0,0,.25)', 0);
      U.box(c, x, y, w, a.hh, 10, TP.color(p), lw);
      for (let i = 1; i < 4; i++) U.line(c, x + 4, y + i * a.hh / 4, x + w - 4, y + i * a.hh / 4, 2, 'rgba(0,0,0,.2)', 'butt');
      for (let i = 0; i < 4; i++) { const wx = x + w * (0.12 + i * 0.22); U.box(c, wx, y + a.hh * 0.26, w * 0.1, a.hh * 0.48, 4, me.hp <= MAXHP - 1 - i ? '#3a2430' : '#fff6c2', lw * 0.7); if (me.hp <= MAXHP - 1 - i) TP.drawFlame(c, wx + w * 0.05, y + a.hh * 0.42, a.hh * 0.22, t * 2 + i, lw * 0.6); }
      for (let i = 0; i < MAXHP; i++) U.disc(c, W / 2 + (i - (MAXHP - 1) / 2) * 13, p === 1 ? y + a.hh + 9 : y - 9, 4.5, i < me.hp ? '#34d17a' : '#3d4266', 2);
      c.restore();
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      c.fillStyle = '#62b04d'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      if (!P) return;
      const a = A();
      for (let i = 0; i < 80; i++) { const x = (i * 97 % 101) / 101 * W, y = (i * 53 % 103) / 103 * H; for (let k = -1; k <= 1; k++) U.line(c, x + k * 3, y, x + k * 5, y - 7, 1.8, '#4b9a3a'); }
      U.box(c, W * 0.05, H / 2 - 4, W * 0.9, 8, 4, 'rgba(120,80,40,.3)', 0);
      house(c, 1); house(c, 2);
      for (const d of drops) { U.circle(c, d.x, d.y, 5.5, '#2f7fd0'); U.circle(c, d.x, d.y, 3.8, '#bfefff'); }
      for (const f of flames) {
        const R = a.r * (0.55 + f.size * 0.5) * U.back(Math.min(1, f.born * 3));
        c.beginPath(); c.ellipse(f.x, f.y + R * 0.7, R * 0.9, R * 0.4, 0, 0, 7); c.fillStyle = 'rgba(60,30,0,.25)'; c.fill();
        TP.drawFlame(c, f.x, f.y, R, t * 3 + f.ph, lw);
      }
      for (const s of steam) U.circle(c, s.x, s.y - s.t * 30, 6 + s.t * 20, `rgba(255,255,255,${0.6 * (1 - s.t / 0.7)})`);
      for (const p of [1, 2]) {
        const me = P[p], n = nozzle(p), flip = p === 2 && api.pvp, dir = p === 1 ? -1 : 1;
        const bx = n.x, by = n.y - dir * a.r * 0.2;
        TP.drawBuddy(c, bx, by, a.r, TP.color(p), { flip, mood: me.hurt ? 'dizzy' : me.spraying ? 'angry' : 'happy', lx: Math.cos(me.a) * (flip ? -1 : 1), ly: -1 });
        // hose nozzle
        c.save(); c.translate(bx, by); c.rotate(me.a); U.box(c, a.r * 0.5, -a.r * 0.22, a.r * 1.1, a.r * 0.44, 4, '#c9cfde', lw); U.box(c, a.r * 1.4, -a.r * 0.3, a.r * 0.35, a.r * 0.6, 3, '#ffd23f', lw); c.restore();
        // water left
        const tw = a.r * 3, tx = n.x + a.r * 1.9 * (flip ? -1 : 1) - (flip ? tw : 0);
        U.box(c, tx, by - 6, tw, 12, 6, 'rgba(27,31,46,.55)', 0); if (me.tank > 0.04) U.box(c, tx, by - 6, tw * me.tank, 12, 6, me.dry ? '#ff5d73' : '#4fd0ff', 0);
      }
      if (age < 3.5) TP.tip(c, api, 'HOLD TO SPRAY · SHOVE FIRE AT YOUR RIVAL', 0.64);
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { a: P[1].hp, b: P[2].hp, flames, n: nozzle(1), tank: P[1].tank }; } };
  },
});
TP.drawFlame = function (c, x, y, r, ph, lw) {
  const U = TP.util;
  const shape = (k, col, line) => {
    c.beginPath(); c.moveTo(x, y - r * 1.35 * k + Math.sin(ph * 2) * r * 0.1);
    c.quadraticCurveTo(x + r * 0.35 * k, y - r * 0.7 * k, x + r * 0.75 * k, y - r * 0.75 * k + Math.sin(ph * 3) * r * 0.12);
    c.bezierCurveTo(x + r * 1.2 * k, y + r * 0.95 * k, x - r * 1.2 * k, y + r * 0.95 * k, x - r * 0.75 * k, y - r * 0.6 * k + Math.cos(ph * 3) * r * 0.12);
    c.quadraticCurveTo(x - r * 0.3 * k, y - r * 0.6 * k, x, y - r * 1.35 * k + Math.sin(ph * 2) * r * 0.1); c.closePath();
    if (line) U.ink(c, col, lw); else { c.fillStyle = col; c.fill(); }
  };
  shape(1, '#ff5a2e', true); shape(0.68, '#ffa02e'); shape(0.4, '#ffe45c');
  for (const e of [-1, 1]) { U.circle(c, x + e * r * 0.22, y, r * 0.12, TP.INK); U.line(c, x + e * r * 0.38, y - r * 0.22, x + e * r * 0.1, y - r * 0.12, lw * 0.6, TP.INK); }
};
