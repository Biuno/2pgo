TP.register({
  isNew: true,
  id: 'gravity', name: 'Gravity Duel', color: '#5b4bd6', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Pull back and let go to fire. Gravity bends your shots. Tap to turn your ship round.',
  keys: 'Blue ← → aim, ↑ fire, ↓ turn  ·  Red A D, W, S',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#171a3d'; c.fillRect(0, 0, w, h);
    TP.drawPlanet(c, w / 2, h / 2, w * 0.2, 0, 6);
    c.setLineDash([10, 12]); c.beginPath(); c.arc(w / 2, h / 2, w * 0.34, 0.3, 2.6); c.lineWidth = 6; c.strokeStyle = '#ffd23f'; c.stroke(); c.setLineDash([]);
    TP.drawShip(c, w * 0.34, h * 0.82, w * 0.13, TP.P1, 0.2, 5, false);
    TP.drawShip(c, w * 0.66, h * 0.18, w * 0.13, TP.P2, 3.3, 5, false);
  },
  create(api) {
    const U = TP.util;
    let P, shots, rocks, done, endT, result, botS, stars, age;
    const C = () => ({ x: api.W / 2, y: api.H / 2 });
    const R = () => ({ planet: api.W * 0.12, rx: api.W * 0.37, ry: Math.min(api.H * 0.33, api.W * 0.72), ship: U.clamp(api.W * 0.06, 16, 30) });
    const GM = () => Math.pow(api.W * 0.5, 2) * api.W * 0.22;

    function place(p) { const s = P[p], c = C(), r = R(); s.x = c.x + Math.cos(s.th) * r.rx; s.y = c.y + Math.sin(s.th) * r.ry; }
    function reset() {
      P = {};
      for (const p of [1, 2]) { P[p] = { th: p === 1 ? Math.PI / 2 : -Math.PI / 2, dir: 1, hp: 3, cool: 0.6, drag: null, hurt: 0, aim: 0 }; place(p); }
      shots = []; done = false; endT = 0; age = 0; botS = { t: 1.2 };
      rocks = [{ th: 0, r: 1.9, s: 0.9 }, { th: Math.PI, r: 1.9, s: 0.9 }];
      if (!stars) stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: U.rand(0.6, 2), p: U.rand(0, 7) }));
    }
    function pull(o, dt) {
      const c = C(), dx = c.x - o.x, dy = c.y - o.y, d = Math.max(R().planet, Math.hypot(dx, dy)), k = GM() / (d * d * d);
      o.vx += dx * k * dt; o.vy += dy * k * dt; o.x += o.vx * dt; o.y += o.vy * dt;
    }
    function launch(p, vx, vy) {
      const s = P[p], sp = Math.hypot(vx, vy) || 1, r = R();
      return { p, x: s.x + vx / sp * r.ship * 1.4, y: s.y + vy / sp * r.ship * 1.4, vx, vy, t: 0 };
    }
    function fire(p, vx, vy) {
      const s = P[p];
      if (s.cool > 0 || done) return;
      s.cool = 0.9; shots.push(launch(p, vx, vy)); api.sfx('dash'); api.buzz(10);
    }
    // a drag becomes a slingshot: pull back, shot flies the other way
    const vel = d => { const dx = d.x0 - d.x, dy = d.y0 - d.y, l = Math.hypot(dx, dy) || 1, sp = api.W * U.clamp(0.35 + l / 110 * 0.7, 0.35, 1.15); return [dx / l * sp, dy / l * sp]; };
    function onDown(p) { const s = api.bot ? 1 : p.side; P[s].drag = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y }; }
    function onMove(p) { for (const q of [1, 2]) { const d = P[q].drag; if (d && d.id === p.id) { d.x = p.x; d.y = p.y; } } }
    function onUp(p) {
      for (const q of [1, 2]) {
        const d = P[q].drag; if (!d || d.id !== p.id) continue;
        P[q].drag = null;
        if (Math.hypot(d.x - d.x0, d.y - d.y0) < 14) { P[q].dir *= -1; api.sfx('tap'); } else fire(q, ...vel(d));
      }
    }
    const keyVel = p => { const s = P[p], a = Math.atan2(C().y - s.y, C().x - s.x) + 1.05 + s.aim; return [Math.cos(a) * api.W * 0.7, Math.sin(a) * api.W * 0.7]; };
    function onKey(k) {
      if (k === 'ArrowUp' || k === ' ') fire(1, ...keyVel(1)); if (k === 'ArrowDown') P[1].dir *= -1;
      if (!api.bot) { if (k === 'w') fire(2, ...keyVel(2)); if (k === 's') P[2].dir *= -1; }
    }

    // follow a test shot and report how close it gets to the rival
    function miss(vx, vy) {
      const s = launch(2, vx, vy), foe = P[1], r = R(), c = C();
      let th = foe.th, best = 1e9;
      for (let t = 0; t < 2.2; t += 1 / 30) {
        pull(s, 1 / 30); th += foe.dir * 0.42 / 30;
        if (Math.hypot(s.x - c.x, s.y - c.y) < r.planet) break;
        best = Math.min(best, Math.hypot(s.x - (c.x + Math.cos(th) * r.rx), s.y - (c.y + Math.sin(th) * r.ry)));
      }
      return best;
    }
    function botThink(dt) {
      botS.t -= dt;
      if (botS.t > 0 || P[2].cool > 0) return;
      botS.t = U.rand(...[[1.6, 2.6], [1.1, 1.9], [0.8, 1.3]][api.diff]);
      let best = null;
      for (let i = 0; i < [14, 30, 70][api.diff]; i++) {
        const a = U.rand(0, Math.PI * 2), sp = api.W * U.rand(0.45, 1.1), vx = Math.cos(a) * sp, vy = Math.sin(a) * sp, m = miss(vx, vy);
        if (!best || m < best.m) best = { m, a, sp };
      }
      const a = best.a + U.rand(-1, 1) * [0.22, 0.11, 0.035][api.diff];
      fire(2, Math.cos(a) * best.sp, Math.sin(a) * best.sp);
      if (Math.random() < 0.3) P[2].dir *= -1;
    }

    function update(dt) {
      age += dt;
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, result ? 'SHIP DOWN!' : 'DOUBLE HIT'); } }
      const c = C(), r = R(), K = api.keys;
      for (const p of [1, 2]) {
        const s = P[p];
        if (s.hp > 0) s.th += s.dir * 0.42 * dt;
        place(p); s.cool = Math.max(0, s.cool - dt); s.hurt = Math.max(0, s.hurt - dt);
        s.aim = U.clamp(s.aim + ((K.has(p === 1 ? 'ArrowRight' : 'd') ? 1 : 0) - (K.has(p === 1 ? 'ArrowLeft' : 'a') ? 1 : 0)) * dt * 1.8, -2, 2);
      }
      for (const m of rocks) { m.th += dt * 0.7; m.x = c.x + Math.cos(m.th) * r.planet * m.r; m.y = c.y + Math.sin(m.th) * r.planet * m.r; }
      if (api.bot && !done) botThink(dt);
      for (const s of shots) {
        s.t += dt;
        for (let i = 0; i < 3; i++) pull(s, dt / 3);
        if (Math.hypot(s.x - c.x, s.y - c.y) < r.planet) { s.dead = true; api.burst(s.x, s.y, '#8fe0c0', 8, 0.5); api.sfx('wall'); }
        for (const m of rocks) if (Math.hypot(s.x - m.x, s.y - m.y) < r.ship * m.s) { s.dead = true; api.burst(s.x, s.y, '#b9bfd0', 10, 0.6); api.sfx('wall'); }
        for (const q of [1, 2]) {
          const sh = P[q];
          if (s.dead || done || (q === s.p && s.t < 0.5) || Math.hypot(s.x - sh.x, s.y - sh.y) > r.ship) continue;
          s.dead = true; sh.hp--; sh.hurt = 0.7; api.shake(7); api.buzz(50); api.sfx('hit'); api.burst(sh.x, sh.y, TP.color(q), 24, 1);
          if (sh.hp <= 0) { done = true; result = q === 1 ? 2 : 1; endT = 0.9; api.burst(sh.x, sh.y, '#ffd23f', 34, 1.4, 1.4); api.ripple(sh.x, sh.y, '#fff', r.ship * 4); }
        }
        if (s.t > 5 || s.x < -80 || s.x > api.W + 80 || s.y < -80 || s.y > api.H + 80) s.dead = true;
      }
      shots = shots.filter(s => !s.dead);
    }

    function draw(ctx) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a1f52'); g.addColorStop(0.5, '#121433'); g.addColorStop(1, '#1b2f63');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (!P) return;
      const c = C(), r = R();
      for (const s of stars) { ctx.globalAlpha = 0.4 + Math.sin(t * 2 + s.p) * 0.35; U.circle(ctx, s.x * W, s.y * H, s.r, '#fff'); }
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, r.rx, r.ry, 0, 0, 7); ctx.setLineDash([3, 10]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.stroke(); ctx.setLineDash([]);
      for (let i = 1; i < 4; i++) U.ring(ctx, c.x, c.y, r.planet * (1 + i * 0.35 + (t * 0.3 % 0.35)), 1.5, `rgba(143,224,192,${0.16 - i * 0.035})`);
      TP.drawPlanet(ctx, c.x, c.y, r.planet, t, lw);
      for (const m of rocks) if (m.x !== undefined) { U.disc(ctx, m.x, m.y, r.ship * m.s * 0.8, '#b9bfd0', lw); U.circle(ctx, m.x - 4, m.y - 3, r.ship * 0.2, '#8a91a8'); U.circle(ctx, m.x + 5, m.y + 5, r.ship * 0.13, '#8a91a8'); }
      for (const p of [1, 2]) {
        const s = P[p];
        if (s.hp <= 0) continue;
        // aim preview: only the first stretch of the path
        if (s.drag && Math.hypot(s.drag.x - s.drag.x0, s.drag.y - s.drag.y0) >= 14) {
          const sim = launch(p, ...vel(s.drag));
          for (let i = 0; i < 18; i++) { for (let k = 0; k < 2; k++) pull(sim, 1 / 60); if (Math.hypot(sim.x - c.x, sim.y - c.y) < r.planet) break; U.circle(ctx, sim.x, sim.y, 3.6 * (1 - i / 24), TP.light(p)); }
          U.line(ctx, s.drag.x0, s.drag.y0, s.drag.x, s.drag.y, 3, 'rgba(255,255,255,.35)'); U.disc(ctx, s.drag.x, s.drag.y, 11, TP.color(p), lw);
        } else if (api.keys.size && !(p === 2 && api.bot)) { const [vx, vy] = keyVel(p); U.line(ctx, s.x, s.y, s.x + vx * 0.2, s.y + vy * 0.2, 3, TP.light(p)); }
        const face = Math.atan2(Math.cos(s.th) * r.ry * s.dir, -Math.sin(s.th) * r.rx * s.dir);
        if (!s.hurt || Math.floor(t * 14) % 2) TP.drawShip(ctx, s.x, s.y, r.ship, TP.color(p), face + Math.PI / 2, lw, s.hurt > 0);
        for (let i = 0; i < 3; i++) U.disc(ctx, s.x + (i - 1) * 12, s.y + (p === 1 ? 1 : -1) * r.ship * 1.55, 4.5, i < s.hp ? '#ff4d6d' : '#3d4266', 2);
      }
      for (const s of shots) { TP.trailOf(s, 0.35).draw(ctx, s.x, s.y, 6, TP.color(s.p), 0.85); U.disc(ctx, s.x, s.y, 6.5, '#fff', 3); }
      if (age < 4) { U.pill(ctx, 'PULL BACK TO FIRE · TAP TO TURN', W / 2, H * 0.93 - api.inset.b, 11, TP.INK, '#fff'); if (api.pvp) U.pill(ctx, 'PULL BACK TO FIRE · TAP TO TURN', W / 2, H * 0.07 + api.inset.t, 11, TP.INK, '#fff', true); }
    }

    return { reset, update, draw, onDown, onMove, onUp, onKey, get _s() { return { a: P[1].hp, b: P[2].hp }; } };
  },
});
TP.drawPlanet = function (c, x, y, r, t, lw) {
  const U = TP.util;
  U.circle(c, x, y, r * 1.18, 'rgba(143,224,192,.18)');
  U.disc(c, x, y, r, '#3fbf9a', lw);
  c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
  for (const [dx, dy, s] of [[0, -0.3, 0.42], [0.9, 0.35, 0.36], [1.7, -0.05, 0.3]]) { const ox = ((dx + t * 0.12) % 2.6 - 1.3) * r; c.beginPath(); c.ellipse(x + ox, y + dy * r, s * r, s * r * 0.62, 0.3, 0, 7); c.fillStyle = '#8ee07a'; c.fill(); }
  c.beginPath(); c.arc(x + r * 0.45, y + r * 0.45, r * 1.05, 0, 7); c.arc(x, y, r * 1.2, 0, 7, true); c.fillStyle = 'rgba(20,30,70,.3)'; c.fill();
  c.restore();
  U.circle(c, x - r * 0.4, y - r * 0.45, r * 0.18, 'rgba(255,255,255,.5)');
};
TP.drawShip = function (c, x, y, r, col, a, lw, hurt) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.rotate(a);
  const fl = r * (0.7 + Math.sin(performance.now() / 40) * 0.18);
  c.beginPath(); c.moveTo(-r * 0.3, r * 0.75); c.quadraticCurveTo(0, r * 0.75 + fl * 1.4, r * 0.3, r * 0.75); c.fillStyle = '#ffd23f'; c.fill();
  for (const e of [-1, 1]) { c.beginPath(); c.moveTo(e * r * 0.5, 0); c.lineTo(e * r * 1.05, r * 0.85); c.lineTo(e * r * 0.3, r * 0.65); c.closePath(); U.ink(c, col, lw * 0.8); }
  c.beginPath(); c.moveTo(0, -r * 1.25); c.quadraticCurveTo(r * 0.85, -r * 0.4, r * 0.5, r * 0.75); c.lineTo(-r * 0.5, r * 0.75); c.quadraticCurveTo(-r * 0.85, -r * 0.4, 0, -r * 1.25); c.closePath(); U.ink(c, '#f4f7fb', lw);
  c.beginPath(); c.moveTo(0, -r * 1.25); c.quadraticCurveTo(r * 0.45, -r * 0.9, r * 0.55, -r * 0.55); c.lineTo(-r * 0.55, -r * 0.55); c.quadraticCurveTo(-r * 0.45, -r * 0.9, 0, -r * 1.25); U.ink(c, col, lw * 0.7);
  U.disc(c, 0, 0, r * 0.45, '#9fd4ff', lw * 0.8);
  TP.drawBuddy(c, 0, r * 0.06, r * 0.3, col, { lw: lw * 0.4, mood: hurt ? 'dizzy' : null });
  c.restore();
};
