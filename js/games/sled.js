TP.register({
  isNew: true,
  id: 'sled', name: 'Sled Race', color: '#6ec6ff', target: 3, realtime: true, pointDelay: 1.7,
  how: 'Hold left or right to steer. Hit ramps for speed. Stars drop a snowman on your rival.',
  keys: 'Blue ← →  ·  Red A D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#e8f5ff'; c.fillRect(0, 0, w, h);
    U.line(c, w * 0.34, 0, w * 0.46, h * 0.6, 7, '#b9d9f5'); U.line(c, w * 0.62, 0, w * 0.68, h * 0.6, 7, '#b9d9f5');
    TP.drawPine(c, w * 0.18, h * 0.34, w * 0.13, 5); TP.drawPine(c, w * 0.84, h * 0.7, w * 0.15, 5);
    U.box(c, w * 0.36, h * 0.68, w * 0.4, h * 0.16, 10, '#c98a4e', 6);
    TP.drawBuddy(c, w * 0.56, h * 0.62, w * 0.17, TP.P1, { lw: 5, mood: 'happy', ly: 1 });
  },
  create(api) {
    const U = TP.util, LEN = 22;
    let P, items, done, botS, age, flakes;

    function reset() {
      // one course for both; x in 0..1, d in screen heights of a half
      items = [];
      for (let d = 1.3; d < LEN; d += U.rand(0.32, 0.55)) {
        const r = Math.random(), type = r < 0.62 ? 'tree' : r < 0.78 ? 'ramp' : r < 0.88 ? 'star' : 'rock';
        const x = U.rand(0.12, 0.88); items.push({ d, x, type });
        if (type === 'tree' && Math.random() < 0.35) items.push({ d: d + 0.04, x: x < 0.5 ? x + 0.4 : x - 0.4, type: 'tree' });
      }
      P = {};
      for (const p of [1, 2]) P[p] = { x: 0.5, vx: 0, d: 0, v: 0.5, steer: 0, air: 0, hit: 0, boost: 0, used: new Set(), extra: [], held: {} };
      done = false; botS = { t: 0, tx: 0.5 }; age = 0;
      if (!flakes) flakes = Array.from({ length: 30 }, () => ({ x: Math.random(), y: Math.random(), r: U.rand(1, 2.6) }));
    }

    function sideOf(s, x) { let side = x < api.W / 2 ? -1 : 1; if (s === 2 && api.pvp) side = -side; return side; }
    function onDown(ptr) { const s = api.bot ? 1 : ptr.side; P[s].held[ptr.id] = sideOf(s, ptr.x); }
    function onMove(ptr) { for (const p of [1, 2]) if (P[p].held[ptr.id] !== undefined) P[p].held[ptr.id] = sideOf(p, ptr.x); }
    function onUp(ptr) { for (const p of [1, 2]) delete P[p].held[ptr.id]; }

    function update(dt) {
      age += dt;
      for (const p of [1, 2]) {
        const f = P[p], o = P[p === 1 ? 2 : 1], bot = api.bot && p === 2, K = api.keys;
        let steer = 0;
        const held = Object.values(f.held);
        if (held.length) steer = held[held.length - 1];
        else steer = (K.has(p === 1 ? 'ArrowRight' : 'd') ? 1 : 0) - (K.has(p === 1 ? 'ArrowLeft' : 'a') ? 1 : 0);
        if (bot) {
          botS.t -= dt;
          if (botS.t <= 0) {
            botS.t = [0.34, 0.2, 0.1][api.diff];
            // try a few lanes and take the clearest
            let best = null;
            for (let x = 0.12; x <= 0.89; x += 0.11) {
              let sc = -Math.abs(x - f.x) * 0.6;
              for (const it of [...items, ...f.extra]) { const ahead = it.d - f.d; if (ahead < 0 || ahead > [0.45, 0.65, 0.9][api.diff] || f.used.has(it)) continue; if (Math.abs(it.x - x) < 0.13) sc += it.type === 'tree' || it.type === 'rock' || it.type === 'man' ? -4 / (0.3 + ahead) : 1.2; }
              if (!best || sc > best.sc) best = { x, sc };
            }
            botS.tx = best.x + U.rand(-1, 1) * [0.09, 0.045, 0.01][api.diff];
          }
          steer = Math.abs(botS.tx - f.x) < 0.025 ? 0 : Math.sign(botS.tx - f.x);
        }
        f.steer = steer;
        f.hit = Math.max(0, f.hit - dt); f.air = Math.max(0, f.air - dt); f.boost = Math.max(0, f.boost - dt);
        f.vx = U.lerp(f.vx, steer * 0.85, 1 - Math.exp(-7 * dt));
        f.x = U.clamp(f.x + f.vx * dt, 0.07, 0.93);
        const top = (f.boost > 0 ? 1.45 : 1.05) * (bot ? [0.9, 0.96, 1][api.diff] : 1);
        f.v = U.lerp(f.v, f.hit > 0.4 ? 0.12 : top, 1 - Math.exp(-(f.hit > 0.4 ? 9 : 1.4) * dt));
        if (!done) f.d += f.v * dt;
        for (const it of [...items, ...f.extra]) {
          if (f.used.has(it) || Math.abs(it.d - f.d) > 0.05 || Math.abs(it.x - f.x) > 0.1 || f.air) continue;
          f.used.add(it);
          if (it.type === 'ramp') { f.air = 0.55; f.boost = 1.5; api.sfx('dash'); api.buzz(20); }
          else if (it.type === 'star') { api.sfx('score'); o.extra.push({ d: o.d + 0.85, x: U.clamp(o.x + o.vx * 0.5, 0.12, 0.88), type: 'man' }); }
          else if (!f.hit) { f.hit = 0.9; f.boost = 0; api.sfx('hit'); api.buzz(50); api.shake(5); }
        }
        if (!done && f.d >= LEN) { done = true; api.sfx('go'); api.point(p, `FINISHED IN ${age.toFixed(1)} s`); }
      }
    }

    function half(c, p, W, h) {
      const f = P[p], lw = TP.lw, t = performance.now() / 1000, px = f.x * W, py = h * 0.3, s = Math.min(W * 0.07, h * 0.09);
      // the hill comes up towards the player, who rides downwards
      const sy = d => py + (d - f.d) * h;
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#cfe6fb'); g.addColorStop(0.45, '#f6fbff'); g.addColorStop(1, '#e3f1fd');
      c.fillStyle = g; c.fillRect(0, 0, W, h);
      for (let i = 0; i < 12; i++) { const y = (((i * 0.37 - f.d) % 1.5) + 1.5) % 1.5 * h; c.beginPath(); c.ellipse((i * 137 % 100) / 100 * W, y, W * 0.12, 7, 0, 0, 7); c.fillStyle = 'rgba(130,180,230,.2)'; c.fill(); }
      // sled tracks
      for (const e of [-1, 1]) U.line(c, px + e * s * 0.55, 0, px + e * s * 0.55, py - s * 0.5, 4, 'rgba(120,170,220,.45)');
      // banks of pines
      for (let i = Math.floor((f.d - 0.5) / 0.22); i < (f.d + 1.1) / 0.22; i++) { const y = sy(i * 0.22); TP.drawPine(c, 6 + (i % 3) * 3, y, s * 0.8, lw * 0.7); TP.drawPine(c, W - 6 - ((i + 1) % 3) * 3, y + h * 0.1, s * 0.8, lw * 0.7); }
      // finish line
      const fy = sy(LEN);
      if (fy < h + 30) { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? TP.INK : '#fff'; c.fillRect(i * W / 16, fy + j * 10, W / 16, 10); } U.pill(c, 'FINISH', W / 2, fy - 16, 13, '#ff5d73', '#fff'); }
      for (const it of [...items, ...f.extra].sort((a, b) => a.d - b.d)) {
        const y = sy(it.d), x = it.x * W; if (y < -60 || y > h + 60) continue;
        if (it.type === 'tree') TP.drawPine(c, x, y, s * 1.15, lw);
        else if (it.type === 'rock') {
          U.circle(c, x + 4, y + 7, s * 0.85, 'rgba(60,100,150,.25)');
          const poly = (pts, col) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(x + a * s, y + b * s) : c.moveTo(x + a * s, y + b * s))); c.closePath(); U.ink(c, col, lw); };
          poly([[-0.95, 0.55], [-0.78, -0.2], [-0.25, -0.75], [0.4, -0.62], [0.95, 0.1], [0.8, 0.6]], '#7d869f');
          poly([[-0.78, -0.2], [-0.25, -0.75], [0.4, -0.62], [0.62, -0.28], [0.25, -0.12], [-0.05, -0.34], [-0.4, -0.08]], '#fff');
          U.line(c, x + s * 0.1, y + s * 0.05, x + s * 0.3, y + s * 0.45, 2, 'rgba(27,31,46,.4)');
        }
        else if (it.type === 'ramp') { c.beginPath(); c.moveTo(x - s * 1.2, y - s * 0.6); c.lineTo(x + s * 1.2, y - s * 0.6); c.lineTo(x + s, y + s * 0.6); c.lineTo(x - s, y + s * 0.6); c.closePath(); U.ink(c, '#ff9f43', lw); for (let i = 0; i < 2; i++) { const oy = y - s * 0.3 + i * s * 0.45; U.line(c, x - s * 0.5, oy - s * 0.1, x, oy + s * 0.2, 4, '#fff'); U.line(c, x, oy + s * 0.2, x + s * 0.5, oy - s * 0.1, 4, '#fff'); } }
        else if (it.type === 'man') { U.circle(c, x + 4, y + s, s * 0.9, 'rgba(60,100,150,.25)'); U.disc(c, x, y + s * 0.3, s * 0.85, '#fff', lw); U.disc(c, x, y - s * 0.7, s * 0.58, '#fff', lw); for (const e of [-1, 1]) U.circle(c, x + e * s * 0.2, y - s * 0.8, s * 0.09, TP.INK); c.beginPath(); c.moveTo(x, y - s * 0.66); c.lineTo(x + s * 0.55, y - s * 0.5); c.lineTo(x, y - s * 0.46); c.fillStyle = '#ff8a3d'; c.fill(); }
        else if (!f.used.has(it)) { const bob = Math.sin(t * 5 + it.d * 9) * 4; c.save(); c.translate(x, y + bob); c.rotate(Math.sin(t * 3 + it.d) * 0.3); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? s * 0.4 : s * 0.85; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); U.ink(c, '#ffd23f', lw); c.restore(); }
      }
      // rider and sled
      const lift = f.air > 0 ? Math.sin(f.air / 0.55 * Math.PI) * s * 1.4 : 0;
      c.beginPath(); c.ellipse(px + lift * 0.3, py + s * 0.6, s * 1.1, s * 0.5, 0, 0, 7); c.fillStyle = 'rgba(60,100,150,.3)'; c.fill();
      c.save(); c.translate(px, py - lift); c.rotate(-f.vx * 0.45 + (f.hit > 0.4 ? (0.9 - f.hit) * 14 : 0)); c.scale(1 + lift / (s * 8), 1 + lift / (s * 8));
      for (const e of [-1, 1]) U.line(c, e * s * 0.6, -s * 0.9, e * s * 0.6, s * 1.05, lw * 2, TP.INK);
      U.box(c, -s * 0.72, -s * 0.65, s * 1.44, s * 1.55, s * 0.4, '#c98a4e', lw);
      TP.drawBuddy(c, 0, -s * 0.1, s * 0.78, TP.color(p), { lx: f.steer, ly: 1, mood: f.hit ? 'dizzy' : f.boost ? 'happy' : null });
      c.restore();
      if (f.boost > 0) for (let i = 0; i < 5; i++) U.line(c, px + (i - 2) * s * 0.5, py - s * 1.6 - (i % 2) * 8, px + (i - 2) * s * 0.5, py - s * 2.8 - (t * 90 + i * 13) % 20, 3, 'rgba(255,255,255,.95)');
      for (const k of flakes) U.circle(c, ((k.x + t * 0.02) % 1) * W, (((k.y - f.d * 1.3) % 1) + 1) % 1 * h, k.r, '#fff');
      // both riders on the course
      const bh = h * 0.5, bx = W - 26, by = h * 0.28;
      U.box(c, bx - 4, by, 8, bh, 4, 'rgba(27,31,46,.35)', 0);
      for (const q of [p === 1 ? 2 : 1, p]) U.disc(c, bx, by + Math.min(1, P[q].d / LEN) * bh, q === p ? 9 : 7, TP.color(q), 2.5);
      if (age < 3) { U.pill(c, '◀ HOLD', W * 0.18, h * 0.62, 12, TP.color(p), '#fff'); U.pill(c, 'HOLD ▶', W * 0.82, h * 0.62, 12, TP.color(p), '#fff'); }
    }

    function draw(c) {
      const W = api.W, H = api.H, h = H / 2;
      if (!P) return;
      c.save(); c.translate(0, h); c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 1, W, h); c.restore();
      c.save(); if (api.pvp) { c.translate(W, h); c.rotate(Math.PI); } c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 2, W, h); c.restore();
      U.line(c, 0, h, W, h, TP.lw * 2, TP.INK, 'butt');
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { a: P[1].d, b: P[2].d, x: P[1].x, items }; } };
  },
});
TP.drawPine = function (c, x, y, s, lw) {
  const U = TP.util;
  c.beginPath(); c.ellipse(x + s * 0.3, y + s * 0.75, s * 0.9, s * 0.35, 0, 0, 7); c.fillStyle = 'rgba(60,100,150,.25)'; c.fill();
  U.box(c, x - s * 0.15, y + s * 0.3, s * 0.3, s * 0.45, 2, '#8a5a30', lw * 0.6);
  for (let i = 0; i < 3; i++) {
    const w = s * (1 - i * 0.22), by = y + s * 0.45 - i * s * 0.48;
    c.beginPath(); c.moveTo(x - w, by); c.lineTo(x, by - s * 0.85); c.lineTo(x + w, by); c.quadraticCurveTo(x, by + s * 0.22, x - w, by); c.closePath(); U.ink(c, ['#2f7d5b', '#38946c', '#43a97c'][i], lw * 0.7);
  }
  c.beginPath(); c.moveTo(x - s * 0.22, y - s * 1.02); c.lineTo(x, y - s * 1.36); c.lineTo(x + s * 0.22, y - s * 1.02); c.closePath(); c.fillStyle = '#fff'; c.fill();
};
