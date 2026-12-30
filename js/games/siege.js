TP.register({
  isNew: true,
  id: 'siege', name: 'Castle Siege', color: '#9aa8c7', target: 2, realtime: true, pointDelay: 2,
  how: 'Pull back and let go to launch. Break the wall and hit their king.',
  keys: 'Blue ← → aim, ↑ launch  ·  Red A D, W',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#6fbf57'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) TP.drawBlock(c, w * 0.12 + i * w * 0.19, h * 0.34, w * 0.18, h * 0.14, i === 2 ? 1 : 2, 4);
    TP.drawBuddy(c, w * 0.5, h * 0.2, w * 0.12, TP.P2, { lw: 4, mood: 'dizzy' }); TP.drawCrown(c, w * 0.5, h * 0.09, w * 0.09, 4);
    U.disc(c, w * 0.56, h * 0.6, w * 0.12, '#8a91a8', 6);
    for (let i = 1; i < 5; i++) U.circle(c, w * (0.56 - i * 0.07), h * (0.6 + i * 0.075), w * (0.06 - i * 0.01), '#fff');
  },
  create(api) {
    const U = TP.util, N = 6;
    let P, rocks, done, endT, result, botS, age, marks;
    const A = () => { const W = api.W, H = api.H, bw = (W - 40) / N; return { bw, bh: Math.min(bw * 0.55, H * 0.04), king: { 1: H - api.inset.b - H * 0.115, 2: api.inset.t + H * 0.115 }, wall: { 1: H - api.inset.b - H * 0.215, 2: api.inset.t + H * 0.215 }, r: U.clamp(W * 0.055, 16, 28) }; };

    function reset() {
      const a = A();
      P = {};
      for (const p of [1, 2]) {
        const blocks = [];
        // two staggered rows
        for (let row = 0; row < 2; row++) for (let i = 0; i < N - row; i++) blocks.push({ x: 20 + (i + row * 0.5) * a.bw, y: a.wall[p] + (p === 1 ? 1 : -1) * row * (a.bh + 3) - a.bh / 2, hp: 2, shake: 0 });
        P[p] = { blocks, kx: api.W / 2, kv: (p === 1 ? 1 : -1) * api.W * 0.13, cool: 0.8, drag: null, hit: false, aim: 0 };
      }
      rocks = []; marks = []; done = false; endT = 0; age = 0; botS = { t: 1.4 };
    }
    // shots fly from the middle of your own wall
    const origin = p => ({ x: api.W / 2, y: A().wall[p] + (p === 1 ? -1 : 1) * api.H * 0.075 });
    function target(p, d) {
      const o = origin(p), dx = d.x0 - d.x, dy = d.y0 - d.y;
      return { x: U.clamp(o.x + dx * 2.6, 12, api.W - 12), y: U.clamp(o.y + dy * 4.2, 8, api.H - 8) };
    }
    function launch(p, x, y) {
      const s = P[p];
      if (s.cool > 0 || done) return;
      s.cool = 1.5; const o = origin(p); rocks.push({ p, sx: o.x, sy: o.y, tx: x, ty: y, x: o.x, y: o.y, t: 0, T: 0.95, spin: 0 }); api.sfx('dash'); api.buzz(15);
    }
    function onDown(p) { const s = api.bot ? 1 : p.side; P[s].drag = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y }; }
    function onMove(p) { for (const q of [1, 2]) { const d = P[q].drag; if (d && d.id === p.id) { d.x = p.x; d.y = p.y; } } }
    function onUp(p) { for (const q of [1, 2]) { const d = P[q].drag; if (!d || d.id !== p.id) continue; P[q].drag = null; if (Math.hypot(d.x - d.x0, d.y - d.y0) > 16) { const t = target(q, d); launch(q, t.x, t.y); } } }
    function onKey(k) {
      const a = A();
      if (k === 'ArrowUp' || k === ' ') launch(1, api.W / 2 + P[1].aim * api.W * 0.45, a.king[2]);
      if (k === 'w' && !api.bot) launch(2, api.W / 2 + P[2].aim * api.W * 0.45, a.king[1]);
    }

    function botThink(dt) {
      const me = P[2], foe = P[1], a = A(), d = api.diff;
      botS.t -= dt;
      if (botS.t > 0 || me.cool > 0) return;
      botS.t = U.rand(...[[1.3, 2.4], [0.6, 1.4], [0.2, 0.8]][d]);
      // aim at the king if the way is open, else at the wall in front of him
      const lead = foe.kx + foe.kv * 0.95 * [0, 0.6, 1][d];
      const open = foe.blocks.filter(b => b.hp > 0 && Math.abs(b.x + a.bw / 2 - lead) < a.bw * 0.6);
      const goal = open.length && Math.random() < 0.6 ? { x: open[0].x + a.bw / 2, y: open[0].y + a.bh / 2 } : { x: lead, y: a.king[1] };
      launch(2, goal.x + U.rand(-1, 1) * a.bw * [1.4, 0.75, 0.25][d], goal.y + U.rand(-1, 1) * a.bh * [3, 1.6, 0.6][d]);
    }

    function land(s) {
      const a = A(), o = s.p === 1 ? 2 : 1, foe = P[o], R = a.bw * 0.62;
      api.burst(s.tx, s.ty, '#c9b08a', 14, 0.7); api.shake(5); api.sfx('hit');
      marks.push({ x: s.tx, y: s.ty, t: 0 });
      let hitWall = false;
      for (const p of [1, 2]) for (const b of P[p].blocks) {
        if (b.hp <= 0) continue;
        const nx = U.clamp(s.tx, b.x, b.x + a.bw - 4), ny = U.clamp(s.ty, b.y, b.y + a.bh);
        if (Math.hypot(s.tx - nx, s.ty - ny) < R * 0.55) { b.hp--; b.shake = 1; hitWall = true; if (!b.hp) api.burst(b.x + a.bw / 2, b.y + a.bh / 2, '#b9c2da', 16, 1); }
      }
      if (!hitWall && !done && Math.hypot(s.tx - foe.kx, s.ty - a.king[o]) < a.r * 1.7) {
        foe.hit = true; done = true; result = s.p; endT = 1; api.buzz(80); api.shake(12); api.burst(foe.kx, a.king[o], '#ffd23f', 36, 1.4, 1.3);
      }
    }

    function update(dt) {
      const a = A(), K = api.keys;
      age += dt;
      for (const m of marks) m.t += dt; marks = marks.filter(m => m.t < 4);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, 'THE KING IS DOWN!'); } }
      for (const p of [1, 2]) {
        const s = P[p]; s.cool = Math.max(0, s.cool - dt);
        for (const b of s.blocks) b.shake = Math.max(0, b.shake - dt * 3);
        if (!s.hit) { s.kx += s.kv * dt; if (s.kx < api.W * 0.18 || s.kx > api.W * 0.82) { s.kv *= -1; s.kx = U.clamp(s.kx, api.W * 0.18, api.W * 0.82); } }
        s.aim = U.clamp(s.aim + ((K.has(p === 1 ? 'ArrowRight' : 'd') ? 1 : 0) - (K.has(p === 1 ? 'ArrowLeft' : 'a') ? 1 : 0)) * (p === 1 ? 1 : -1) * dt * 1.6, -1, 1);
      }
      if (api.bot && !done) botThink(dt);
      for (const s of rocks) {
        s.t += dt; s.spin += dt * 9;
        const k = Math.min(1, s.t / s.T); s.x = U.lerp(s.sx, s.tx, k); s.y = U.lerp(s.sy, s.ty, k);
        if (k >= 1) { s.dead = true; land(s); }
      }
      rocks = rocks.filter(s => !s.dead);
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      c.fillStyle = '#69b653'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.12);
      if (!P) return;
      const a = A();
      // a river across the middle
      c.beginPath(); for (let x = 0; x <= W; x += 16) c.lineTo(x, H / 2 - 22 + Math.sin(x * 0.03) * 7); for (let x = W; x >= 0; x -= 16) c.lineTo(x, H / 2 + 22 + Math.sin(x * 0.03 + 1) * 7); c.closePath(); U.ink(c, '#48b6e0', lw);
      for (let i = 0; i < 6; i++) { const x = ((i * 0.19 + t * 0.05) % 1) * W; U.line(c, x, H / 2 + (i % 2 ? 6 : -8), x + 22, H / 2 + (i % 2 ? 6 : -8), 3, 'rgba(255,255,255,.6)'); }
      for (const [fx, fy] of [[0.07, 0.34], [0.92, 0.38], [0.08, 0.64], [0.9, 0.67]]) TP.drawPine(c, fx * W, fy * H, a.r * 0.9, lw * 0.8);
      for (const m of marks) { c.beginPath(); c.ellipse(m.x, m.y, 14, 10, 0, 0, 7); c.fillStyle = `rgba(70,45,20,${0.35 * (1 - m.t / 4)})`; c.fill(); }
      for (const p of [1, 2]) {
        const s = P[p], flip = p === 2 && api.pvp, y = a.king[p];
        // courtyard
        U.box(c, 14, Math.min(y - a.r * 1.8, y + a.r * 1.8), W - 28, a.r * 3.6, 12, p === 1 ? 'rgba(63,142,252,.25)' : 'rgba(255,93,115,.25)', 0);
        c.beginPath(); c.ellipse(s.kx, y + a.r * 0.85, a.r, a.r * 0.35, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill();
        TP.drawBuddy(c, s.kx, y, a.r, TP.color(p), { flip, mood: s.hit ? 'dizzy' : rocks.some(r => r.p !== p) ? 'angry' : 'happy', lx: Math.sign(s.kv) * (flip ? -1 : 1), walk: s.kx * 0.1 });
        c.save(); c.translate(s.kx, y); if (flip) c.rotate(Math.PI); TP.drawCrown(c, s.hit ? a.r * 1.4 : 0, s.hit ? 0 : -a.r * 1.05, a.r * 0.6, lw * 0.8); c.restore();
        for (const b of s.blocks) if (b.hp > 0) TP.drawBlock(c, b.x + Math.sin(b.shake * 40) * b.shake * 3, b.y, a.bw - 4, a.bh, b.hp, lw);
        // catapult
        const o = origin(p), back = p === 1 ? 1 : -1;
        U.box(c, o.x - 18, o.y - 8, 36, 16, 4, '#a9713f', lw); for (const e of [-1, 1]) U.disc(c, o.x + e * 18, o.y, 8, '#6b4428', lw * 0.8);
        U.line(c, o.x, o.y, o.x, o.y + back * (s.cool > 0.9 ? -16 : 20), lw * 2.6, TP.INK); U.line(c, o.x, o.y, o.x, o.y + back * (s.cool > 0.9 ? -16 : 20), lw * 1.3, '#c98a4e');
        if (s.cool <= 0.3 && !done) U.disc(c, o.x, o.y + back * 22, 9, '#8a91a8', lw * 0.8);
        if (s.drag && Math.hypot(s.drag.x - s.drag.x0, s.drag.y - s.drag.y0) > 16) {
          const g = target(p, s.drag);
          c.setLineDash([3, 9]); U.line(c, o.x, o.y, g.x, g.y, 3, TP.light(p)); c.setLineDash([]);
          U.ring(c, g.x, g.y, a.bw * 0.4, lw * 1.2, '#fff'); U.circle(c, g.x, g.y, 4, TP.color(p));
          U.line(c, s.drag.x0, s.drag.y0, s.drag.x, s.drag.y, 3, 'rgba(255,255,255,.4)'); U.disc(c, s.drag.x, s.drag.y, 11, TP.color(p), lw);
        }
      }
      for (const s of rocks) {
        const k = s.t / s.T, lift = Math.sin(k * Math.PI) * H * 0.09, sc = 1 + Math.sin(k * Math.PI) * 0.8;
        U.ring(c, s.tx, s.ty, 16 * (2 - k), 2.5, TP.color(s.p));
        c.beginPath(); c.ellipse(s.x, s.y, 10, 7, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill();
        const y = s.y - lift;
        U.disc(c, s.x, y, 10 * sc, '#8a91a8', lw); U.circle(c, s.x + Math.cos(s.spin) * 4 * sc, y + Math.sin(s.spin) * 4 * sc, 2.5 * sc, '#5f667d');
      }
      if (age < 3.5) TP.tip(c, api, 'PULL BACK AND LET GO', 0.6);
    }

    return { reset, update, draw, onDown, onMove, onUp, onKey, get _s() { return { a: P[1].blocks.filter(b => b.hp).length, b: P[2].blocks.filter(b => b.hp).length }; } };
  },
});
TP.drawBlock = function (c, x, y, w, h, hp, lw) {
  const U = TP.util;
  U.box(c, x + 3, y + 7, w, h, 4, 'rgba(0,0,0,.3)', 0);
  U.box(c, x, y, w, h, 4, hp > 1 ? '#c3cbe0' : '#a7b0c9', lw);
  U.box(c, x + 3, y + 3, w - 6, h * 0.22, 2, 'rgba(255,255,255,.55)', 0);
  if (hp === 1) { c.beginPath(); c.moveTo(x + w * 0.45, y); c.lineTo(x + w * 0.55, y + h * 0.4); c.lineTo(x + w * 0.4, y + h * 0.6); c.lineTo(x + w * 0.5, y + h); c.lineWidth = 2; c.strokeStyle = TP.INK; c.stroke(); }
};
TP.drawCrown = function (c, x, y, s, lw) {
  const U = TP.util;
  c.beginPath(); c.moveTo(x - s, y + s * 0.4); c.lineTo(x - s, y - s * 0.6); c.lineTo(x - s * 0.45, y - s * 0.1); c.lineTo(x, y - s * 0.85); c.lineTo(x + s * 0.45, y - s * 0.1); c.lineTo(x + s, y - s * 0.6); c.lineTo(x + s, y + s * 0.4); c.closePath(); U.ink(c, '#ffd23f', lw);
  U.circle(c, x, y + s * 0.05, s * 0.18, '#ff5d73');
};
