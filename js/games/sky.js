TP.register({
  id: 'sky', name: 'Sky Duel', color: '#3aa0d8', target: 3, realtime: true, pointDelay: 1.6,
  how: 'Your plane flies and fires by itself. Hold the left or right of your side to turn. Three hits wins.',
  keys: 'Blue ← →  ·  Red A D',
  icon(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5cc2f2'); g.addColorStop(1, '#2f8fd0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(w * 0.3, h * 0.25, w * 0.22, h * 0.08, 0, 0, 7); c.ellipse(w * 0.75, h * 0.8, w * 0.2, h * 0.07, 0, 0, 7); c.fill();
    c.setLineDash([2, 12]); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.9)';
    c.beginPath(); c.moveTo(w * 0.1, h * 0.95); c.quadraticCurveTo(w * 0.15, h * 0.55, w * 0.34, h * 0.62); c.stroke(); c.setLineDash([]);
    TP.drawPlane(c, w * 0.38, h * 0.6, -0.5, h * 0.14, 1, 4);
    TP.drawPlane(c, w * 0.66, h * 0.36, 2.6, h * 0.14, 2, 4);
  },
  create(api) {
    const U = TP.util;
    let pl, bullets, puffs, clouds, done, islands;
    const R = () => Math.min(api.W, api.H) * 0.055;
    const SPD = () => Math.min(api.W, api.H) * 0.34;
    const TURN = 2.7, FIRE = 0.62;

    function reset() {
      const W = api.W, H = api.H;
      pl = {
        1: { x: W * 0.5, y: H * 0.8, a: -Math.PI / 2, hp: 3, cd: 1.2, steer: 0, hit: 0, roll: 0, ai: { t: 0, err: 0 } },
        2: { x: W * 0.5, y: H * 0.2, a: Math.PI / 2, hp: 3, cd: 1.2, steer: 0, hit: 0, roll: 0, ai: { t: 0, err: 0 } },
      };
      bullets = []; puffs = []; done = false;
      if (!clouds) clouds = Array.from({ length: 6 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: U.rand(0.7, 1.4), v: U.rand(8, 18) }));
      islands = [[0.22, 0.32, 0.11], [0.78, 0.66, 0.13], [0.7, 0.18, 0.06], [0.25, 0.8, 0.07]].map(([x, y, r]) => ({ x: x * W, y: y * H, r: r * Math.min(W, H) * 1.4 }));
    }

    const wrap = o => { const W = api.W, H = api.H, m = R(); if (o.x < -m) o.x += W + m * 2; if (o.x > W + m) o.x -= W + m * 2; if (o.y < -m) o.y += H + m * 2; if (o.y > H + m) o.y -= H + m * 2; };
    // shortest offset on the wrapping field
    const wd = (d, L) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d);

    function steerFromPointers(s) {
      let st = 0;
      for (const p of api.pointers.values()) {
        if (api.pvp && p.side !== s) continue;
        if (!api.pvp && s === 2) continue;
        const lx = s === 2 ? api.W - p.x : p.x;
        st += lx < api.W / 2 ? -1 : 1;
      }
      const k = api.keys;
      if (s === 1) { if (k.has('ArrowLeft')) st -= 1; if (k.has('ArrowRight')) st += 1; }
      if (s === 2 || api.bot) { const sgn = s === 2 ? 1 : 1; if (k.has('a')) st -= sgn; if (k.has('d')) st += sgn; }
      return U.clamp(st, -1, 1);
    }

    function botSteer(dt) {
      const me = pl[2], op = pl[1], ai = me.ai, W = api.W, H = api.H;
      ai.t -= dt;
      if (ai.t <= 0) { ai.t = [0.75, 0.35, 0.15][api.diff]; ai.err = U.rand(-1, 1) * [1.0, 0.4, 0.08][api.diff]; }
      const dx = wd(op.x - me.x, W), dy = wd(op.y - me.y, H), d = Math.hypot(dx, dy);
      const lead = d / (SPD() * 2.4);
      const tx = dx + Math.cos(op.a) * SPD() * lead, ty = dy + Math.sin(op.a) * SPD() * lead;
      let want = Math.atan2(ty, tx) + ai.err;
      // when the enemy is right behind, break away
      const behind = Math.cos(Math.atan2(-dy, -dx) - op.a) > 0.85 && d < Math.min(W, H) * 0.45;
      if (behind && api.diff > 0) want = me.a + (ai.err >= 0 ? 1.4 : -1.4);
      let diff = Math.atan2(Math.sin(want - me.a), Math.cos(want - me.a));
      return Math.abs(diff) < 0.08 ? 0 : Math.sign(diff);
    }

    function update(dt) {
      const W = api.W, H = api.H, r = R();
      for (const cl of clouds) { cl.x += cl.v * dt; if (cl.x > W + 120) { cl.x = -120; cl.y = Math.random() * H; } }
      for (const s of [1, 2]) {
        const p = pl[s];
        p.hit = Math.max(0, p.hit - dt * 2);
        if (p.hp <= 0) continue;
        // steering is from the pilot's own point of view; P2's screen is turned, so its turn direction is the same in world space
        const st = s === 2 && api.bot ? botSteer(dt) : steerFromPointers(s);
        p.steer = st; p.roll = U.lerp(p.roll, st, 1 - Math.exp(-8 * dt));
        p.a += st * TURN * dt;
        p.x += Math.cos(p.a) * SPD() * dt; p.y += Math.sin(p.a) * SPD() * dt; wrap(p);
        p.cd -= dt;
        if (p.cd <= 0 && !done) {
          p.cd = FIRE;
          bullets.push({ x: p.x + Math.cos(p.a) * r * 1.2, y: p.y + Math.sin(p.a) * r * 1.2, vx: Math.cos(p.a) * SPD() * 2.5, vy: Math.sin(p.a) * SPD() * 2.5, owner: s, life: 1.1 });
          api.sfx('tick');
        }
        if (Math.random() < dt * (p.hp < 2 ? 30 : 14)) puffs.push({ x: p.x - Math.cos(p.a) * r * 0.9, y: p.y - Math.sin(p.a) * r * 0.9, t: 0, dark: p.hp < 3, s: U.rand(0.7, 1.2) });
      }
      for (const b of bullets) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; wrap(b);
        const o = pl[3 - b.owner];
        if (o.hp > 0 && b.life > 0 && Math.hypot(wd(b.x - o.x, W), wd(b.y - o.y, H)) < r * 0.85) {
          b.life = 0; o.hp--; o.hit = 1;
          api.burst(b.x, b.y, '#ffd23f', 12, 0.9); api.shake(5); api.sfx('hit'); api.buzz(30);
          if (o.hp <= 0) {
            api.burst(o.x, o.y, '#ff8a3d', 30, 1.4, 1.4); api.burst(o.x, o.y, '#3b3f4f', 16, 0.8, 1.6); api.shake(10); api.sfx('bad');
            for (let i = 0; i < 10; i++) puffs.push({ x: o.x + U.rand(-r, r), y: o.y + U.rand(-r, r), t: 0, dark: true, s: U.rand(1.2, 2) });
          }
        }
      }
      bullets = bullets.filter(b => b.life > 0);
      for (const pf of puffs) pf.t += dt;
      puffs = puffs.filter(pf => pf.t < 1.1);
      if (!done && (pl[1].hp <= 0 || pl[2].hp <= 0)) { done = true; api.point(pl[1].hp <= 0 ? (pl[2].hp <= 0 ? 0 : 2) : 1, `${pl[1].hp} : ${pl[2].hp} hearts`); }
    }
    function updateAfterPoint(dt) {
      for (const pf of puffs) pf.t += dt; puffs = puffs.filter(pf => pf.t < 1.1);
      for (const s of [1, 2]) { const p = pl[s]; if (p.hp > 0) { p.x += Math.cos(p.a) * SPD() * dt; p.y += Math.sin(p.a) * SPD() * dt; wrap(p); } }
    }
    function onKey() {}

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, r = R(), t = performance.now() / 1000;
      // ocean with soft swells
      const sea = c.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#2f8fd0'); sea.addColorStop(0.5, '#3aa0d8'); sea.addColorStop(1, '#2f8fd0');
      c.fillStyle = sea; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.lineCap = 'round';
      for (let i = 0; i < 26; i++) { const x = (i * 97.3 + t * 6) % (W + 40) - 20, y = (i * 61.7) % H; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 4, x + 16, y); c.stroke(); }
      U.halves(c, W, H, 0.07);
      if (!pl) return;
      // islands with sand rings and palms
      for (const is of islands) {
        U.circle(c, is.x, is.y, is.r * 1.25, 'rgba(255,255,255,.18)');
        U.disc(c, is.x, is.y, is.r * 1.08, '#f2d79b', lw * 0.8);
        U.disc(c, is.x - is.r * 0.05, is.y - is.r * 0.05, is.r * 0.82, '#5cc96b', 0);
        U.circle(c, is.x - is.r * 0.3, is.y - is.r * 0.3, is.r * 0.3, '#7fdc8a');
        for (let k = 0; k < 3; k++) { const a = k * 2.1 + is.r, px = is.x + Math.cos(a) * is.r * 0.4, py = is.y + Math.sin(a) * is.r * 0.4; for (let j = 0; j < 5; j++) { const b = j * 1.256; c.beginPath(); c.ellipse(px + Math.cos(b) * r * 0.3, py + Math.sin(b) * r * 0.3, r * 0.32, r * 0.12, b, 0, 7); c.fillStyle = '#2f8a3e'; c.fill(); } }
      }
      U.fieldScore(c, api, W / 2, H * 0.28, H * 0.72, Math.min(W, H) * 0.3, 'rgba(255,255,255,.1)');
      // smoke trails
      for (const pf of puffs) { const k = pf.t / 1.1; U.circle(c, pf.x, pf.y - k * 6, r * 0.22 * pf.s * (1 + k * 1.6), pf.dark ? `rgba(60,60,70,${0.5 * (1 - k)})` : `rgba(255,255,255,${0.7 * (1 - k)})`); }
      // plane shadows on the sea, then the planes
      for (const s of [1, 2]) { const p = pl[s]; if (p.hp > 0) { c.save(); c.globalAlpha = 0.22; TP.drawPlane(c, p.x + r * 0.5, p.y + r * 0.9, p.a, r, s, 0, p.roll, true); c.restore(); } }
      for (const b of bullets) { TP.trailOf(b, 0.08).draw(c, b.x, b.y, r * 0.14, TP.color(b.owner), 0.7); U.disc(c, b.x, b.y, r * 0.15, '#fff6c8', lw * 0.5); }
      for (const s of [1, 2]) {
        const p = pl[s];
        if (p.hp <= 0) continue;
        TP.drawPlane(c, p.x, p.y, p.a, r, s, lw, p.roll);
        if (p.hit) { c.save(); c.globalAlpha = p.hit * 0.6; U.circle(c, p.x, p.y, r * 1.1, '#fff'); c.restore(); }
        // hearts follow the plane
        for (let i = 0; i < 3; i++) TP.drawHeart(c, p.x + (i - 1) * r * 0.62, p.y + (s === 1 ? 1 : -1) * r * 1.45, r * 0.2, i < p.hp ? '#ff4d5e' : 'rgba(255,255,255,.45)');
      }
      // clouds above everything
      for (const cl of clouds) {
        c.fillStyle = 'rgba(255,255,255,.78)'; c.beginPath();
        const q = 22 * cl.s; c.ellipse(cl.x, cl.y, q * 2.4, q, 0, 0, 7); c.ellipse(cl.x - q, cl.y - q * 0.5, q * 1.1, q * 0.9, 0, 0, 7); c.ellipse(cl.x + q * 0.7, cl.y - q * 0.8, q * 1.3, q * 1.05, 0, 0, 7); c.fill();
      }
      if (api.round === 0 && pl[1].cd > 0.4 && bullets.length < 2) {
        const fs = U.clamp(W * 0.034, 11, 14);
        U.pill(c, '◀ HOLD TO TURN ▶', W / 2, H - api.inset.b - H * 0.07, fs, 'rgba(27,31,46,.7)');
        if (api.pvp) U.pill(c, '◀ HOLD TO TURN ▶', W / 2, api.inset.t + H * 0.07, fs, 'rgba(27,31,46,.7)', '#fff', true);
      }
    }

    return { reset, update, updateAfterPoint, draw, onKey, get _s() { return { a: pl[1].hp, b: pl[2].hp }; } };
  },
});

/* top-down plane pointing along angle a; roll squashes the wings when turning */
TP.drawPlane = function (c, x, y, a, r, p, lw, roll, shadow) {
  const U = TP.util, col = shadow ? '#000' : TP.color(p), dk = shadow ? '#000' : TP.dark(p), lt = shadow ? '#000' : TP.light(p);
  c.save(); c.translate(x, y); c.rotate(a);
  const wy = 1 - Math.abs(roll || 0) * 0.25;
  const ink = shadow ? 0 : lw;
  // wings
  c.beginPath(); c.moveTo(r * 0.2, 0); c.lineTo(-r * 0.15, -r * 1.25 * wy); c.lineTo(-r * 0.45, -r * 1.2 * wy); c.lineTo(-r * 0.3, 0); c.lineTo(-r * 0.45, r * 1.2 * wy); c.lineTo(-r * 0.15, r * 1.25 * wy); c.closePath();
  U.ink(c, col, ink);
  if (!shadow) { U.line(c, -r * 0.05, -r * 1.05 * wy, -r * 0.05, r * 1.05 * wy, r * 0.08, 'rgba(255,255,255,.35)'); U.circle(c, -r * 0.25, -r * 0.85 * wy, r * 0.12, '#fff'); U.circle(c, -r * 0.25, r * 0.85 * wy, r * 0.12, '#fff'); U.circle(c, -r * 0.25, -r * 0.85 * wy, r * 0.06, dk); U.circle(c, -r * 0.25, r * 0.85 * wy, r * 0.06, dk); }
  // tail
  c.beginPath(); c.moveTo(-r * 0.75, 0); c.lineTo(-r * 1.0, -r * 0.45); c.lineTo(-r * 1.12, -r * 0.42); c.lineTo(-r * 1.0, 0); c.lineTo(-r * 1.12, r * 0.42); c.lineTo(-r * 1.0, r * 0.45); c.closePath();
  U.ink(c, dk, ink);
  // fuselage
  c.beginPath(); c.ellipse(-r * 0.2, 0, r * 0.95, r * 0.22, 0, 0, 7); U.ink(c, shadow ? '#000' : lt, ink);
  if (!shadow) {
    c.beginPath(); c.ellipse(r * 0.15, 0, r * 0.2, r * 0.12, 0, 0, 7); c.fillStyle = '#9fd8ff'; c.fill(); c.lineWidth = Math.max(1, lw * 0.5); c.strokeStyle = TP.INK; c.stroke();
    // spinning propeller
    const sp = performance.now() / 30;
    U.circle(c, r * 0.78, 0, r * 0.1, TP.INK);
    c.save(); c.translate(r * 0.8, 0); c.scale(0.25, 1); c.rotate(sp); U.circle(c, 0, 0, r * 0.45, 'rgba(255,255,255,.35)'); c.restore();
  }
  c.restore();
};
