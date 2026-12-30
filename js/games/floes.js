TP.register({
  isNew: true,
  id: 'floes', name: 'Ice Floes', color: '#4fc3e8', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Tap a neighbouring floe to hop. Ice cracks under you, so keep moving. Land on your rival to shove them.',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#1f7fb0'; c.fillRect(0, 0, w, h);
    TP.drawFloe(c, w * 0.28, h * 0.68, w * 0.24, 0, 1, 5); TP.drawFloe(c, w * 0.72, h * 0.32, w * 0.22, 0.6, 2, 5);
    TP.drawPenguin(c, w * 0.28, h * 0.62, w * 0.16, TP.P1, 5, false, false);
    TP.drawPenguin(c, w * 0.72, h * 0.27, w * 0.13, TP.P2, 5, false, false);
  },
  create(api) {
    const U = TP.util, COLS = 5, ROWS = 7;
    let cells, P, fish, done, age, botS, fishT;
    const G = () => { const W = api.W, H = api.H, s = Math.min((W - 12) / COLS, (H - api.inset.t - api.inset.b - H * 0.14) / ROWS); return { s, x0: (W - s * COLS) / 2, y0: (H - s * ROWS) / 2 }; };
    const pos = (x, y) => { const g = G(); return { x: g.x0 + (x + 0.5) * g.s, y: g.y0 + (y + 0.5) * g.s }; };
    const at = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? null : cells[y * COLS + x]);

    function reset() {
      cells = Array.from({ length: COLS * ROWS }, (_, i) => ({ hp: 1, sunk: 0, ph: U.rand(0, 7), a: U.rand(0, 7), x: i % COLS, y: (i / COLS) | 0 }));
      P = {};
      for (const p of [1, 2]) { const y = p === 1 ? ROWS - 2 : 1; P[p] = { x: 2, y, fx: 2, fy: y, k: 1, shield: 0, out: false, fish: 0 }; }
      fish = null; fishT = 2; done = false; age = 0; botS = { t: 1.2 };
    }
    function hop(p, x, y) {
      const o = P[p], c = at(x, y);
      if (done || o.k < 1 || !c || c.sunk > 0 || Math.abs(x - o.x) + Math.abs(y - o.y) !== 1) return;
      o.fx = o.x; o.fy = o.y; o.x = x; o.y = y; o.k = 0; api.sfx('tap'); api.buzz(8);
    }
    function onDown(ptr) {
      const s = api.bot ? 1 : ptr.side, o = P[s], me = pos(o.x, o.y), dx = ptr.x - me.x, dy = ptr.y - me.y;
      if (Math.hypot(dx, dy) < G().s * 0.3) return;
      // hop towards the finger, one floe
      if (Math.abs(dx) > Math.abs(dy)) hop(s, o.x + Math.sign(dx), o.y); else hop(s, o.x, o.y + Math.sign(dy));
    }
    function onKey(k) {
      const map = { ArrowUp: [1, 0, -1], ArrowDown: [1, 0, 1], ArrowLeft: [1, -1, 0], ArrowRight: [1, 1, 0], w: [2, 0, -1], s: [2, 0, 1], a: [2, -1, 0], d: [2, 1, 0] };
      const m = map[k]; if (!m || (m[0] === 2 && api.bot)) return;
      hop(m[0], P[m[0]].x + m[1], P[m[0]].y + m[2]);
    }

    function botThink(dt) {
      const me = P[2], foe = P[1], d = api.diff;
      botS.t -= dt;
      const here = at(me.x, me.y);
      if (me.k < 1 || (botS.t > 0 && here.hp > [0.14, 0.24, 0.34][d])) return;
      botS.t = U.rand(...[[0.55, 1], [0.4, 0.75], [0.28, 0.55]][d]);
      let best = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = me.x + dx, y = me.y + dy, c = at(x, y);
        if (!c || c.sunk > 0) continue;
        let exits = 0; for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at(x + ex, y + ey); if (n && !n.sunk) exits++; }
        let sc = c.hp * [1, 2, 3][d] + exits * [0.1, 0.4, 0.7][d] + Math.random() * [2.5, 1.2, 0.4][d];
        if (fish) sc -= (Math.abs(x - fish.x) + Math.abs(y - fish.y)) * 0.25;
        if (x === foe.x && y === foe.y && d > 0) sc += 1.2;
        if (!best || sc > best.sc) best = { x, y, sc };
      }
      if (best) hop(2, best.x, best.y);
    }

    function drown(p) { const o = P[p], q = pos(o.x, o.y); o.out = true; api.burst(q.x, q.y, '#bfefff', 30, 1.1, 1.2); api.ripple(q.x, q.y, '#fff', G().s); api.sfx('bad'); api.shake(6); api.buzz(60); }

    function update(dt) {
      age += dt;
      for (const c of cells) {
        if (c.sunk > 0) { c.sunk -= dt; if (c.sunk <= 0) { c.sunk = 0; c.hp = 1; } }
      }
      for (const p of [1, 2]) {
        const o = P[p]; o.shield = Math.max(0, o.shield - dt);
        if (o.out) continue;
        if (o.k < 1) {
          o.k = Math.min(1, o.k + dt * 5);
          if (o.k === 1) {
            const c = at(o.x, o.y), q = pos(o.x, o.y), other = P[p === 1 ? 2 : 1];
            // shoved off the edge or into open water
            if (!c || c.sunk > 0 || o.doomed) { drown(p); continue; }
            c.hp -= 0.12; api.sfx('place'); api.burst(q.x, q.y, '#fff', 5, 0.35);
            // shove the other penguin on to a neighbouring floe, or into the water
            if (!other.out && other.x === o.x && other.y === o.y) {
              let dx = o.x - o.fx, dy = o.y - o.fy; const nx = o.x + dx, ny = o.y + dy, n = at(nx, ny);
              other.fx = other.x; other.fy = other.y; other.x = nx; other.y = ny; other.k = 0.3; api.sfx('hit'); api.shake(5);
              if (!n || n.sunk > 0) other.doomed = true;
            }
          }
          if (o.k < 1) continue;
        }
        const c = at(o.x, o.y);
        if (o.doomed || !c || c.sunk > 0) { drown(p); continue; }
        // ice wears away while someone stands on it
        if (age > 1.2) c.hp -= dt * Math.min(0.75, 0.42 + age * 0.006);
        if (c.hp <= 0) { c.hp = 0; c.sunk = 3.2; api.sfx('wall'); const q = pos(o.x, o.y); api.burst(q.x, q.y, '#dff6ff', 14, 0.7); }
        if (fish && fish.x === o.x && fish.y === o.y) { fish = null; fishT = 3; o.fish++; const q = pos(o.x, o.y); api.sfx('score'); api.burst(q.x, q.y, '#ffd23f', 14, 0.7);
          // a fish freezes the ice all around
          for (const n of cells) if (Math.abs(n.x - o.x) <= 1 && Math.abs(n.y - o.y) <= 1) { n.sunk = 0; n.hp = 1; } }
      }
      if (done) return;
      fishT -= dt;
      if (!fish && fishT <= 0) { const free = cells.filter(c => !c.sunk && !(c.x === P[1].x && c.y === P[1].y) && !(c.x === P[2].x && c.y === P[2].y)); if (free.length) { const c = U.pick(free); fish = { x: c.x, y: c.y, t: 0 }; } }
      if (fish) { fish.t += dt; if (at(fish.x, fish.y).sunk > 0) { fish = null; fishT = 1.5; } }
      if (api.bot && !P[2].out) botThink(dt);
      const a = P[1].out, b = P[2].out;
      if (a || b) { done = true; api.point(a && b ? 0 : a ? 2 : 1, 'SPLASH!'); }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b8fc0'); gr.addColorStop(0.5, '#146090'); gr.addColorStop(1, '#2b8fc0');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      if (!cells) return;
      const g = G(), s = g.s;
      for (let i = 0; i < 24; i++) { const x = (i * 97 % 101) / 101 * W, y = (i * 53 % 103) / 103 * H, sw = Math.sin(t * 1.3 + i) * 8; c.beginPath(); c.arc(x + sw, y, 9, 0.2, Math.PI - 0.2); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.22)'; c.stroke(); }
      for (const k of cells) {
        const q = pos(k.x, k.y), bob = Math.sin(t * 2 + k.ph) * 2;
        if (k.sunk > 0) { U.ring(c, q.x, q.y, s * (0.15 + (t * 0.5 + k.ph) % 0.25), 2, 'rgba(255,255,255,.35)'); continue; }
        const shake = k.hp < 0.35 ? Math.sin(t * 40) * 2 : 0;
        TP.drawFloe(c, q.x + shake, q.y + bob, s * 0.47, k.a, k.hp, lw);
      }
      if (fish) { const q = pos(fish.x, fish.y); TP.drawFish(c, q.x, q.y + Math.sin(fish.t * 7) * 3, s * 0.24 * U.back(Math.min(1, fish.t * 4)), '#ff8a3d', 1, Math.sin(fish.t * 10), lw * 0.7); }
      for (const p of [1, 2]) {
        const o = P[p];
        if (o.out) continue;
        const a = pos(o.fx, o.fy), b = pos(o.x, o.y), k = o.k, x = U.lerp(a.x, b.x, k), y = U.lerp(a.y, b.y, k), lift = Math.sin(k * Math.PI) * s * 0.45;
        // both on one floe cannot happen: the newcomer shoves
        c.beginPath(); c.ellipse(x, y + s * 0.22, s * 0.26, s * 0.1, 0, 0, 7); c.fillStyle = 'rgba(20,60,90,.3)'; c.fill();
        TP.drawPenguin(c, x, y - s * 0.08 - lift, s * 0.34, TP.color(p), lw, p === 2 && api.pvp, at(o.x, o.y) && at(o.x, o.y).hp < 0.35);
      }
      if (age < 3.5) TP.tip(c, api, 'TAP BESIDE YOUR PENGUIN TO HOP', 0.5);
    }

    return { reset, update, draw, onDown, onKey, get _s() { const o = P[1]; let best = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at(o.x + dx, o.y + dy); if (n && !n.sunk && (!best || n.hp > best.hp)) best = { hp: n.hp, x: pos(o.x + dx, o.y + dy).x, y: pos(o.x + dx, o.y + dy).y }; } return { best, hp: at(o.x, o.y) && at(o.x, o.y).hp }; } };
  },
});
TP.drawFloe = function (c, x, y, r, a, hp, lw) {
  const U = TP.util;
  const path = dy => { c.beginPath(); for (let i = 0; i < 8; i++) { const an = a + i / 8 * Math.PI * 2, rr = r * (0.9 + ((i * 7) % 3) * 0.07) * (0.82 + hp * 0.18); c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr + dy); } c.closePath(); };
  path(r * 0.2); U.ink(c, '#8fd0ee', lw);
  path(0); U.ink(c, hp < 0.35 ? '#cfeafa' : '#f4fbff', lw);
  c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.35, r * 0.35, r * 0.14, -0.4, 0, 7); c.fillStyle = 'rgba(160,215,245,.45)'; c.fill();
  if (hp < 0.75) { c.lineWidth = 2; c.strokeStyle = '#3f8fbf'; c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.1); c.lineTo(x - r * 0.15, y + r * 0.1); c.lineTo(x + r * 0.05, y - r * 0.15); c.stroke(); }
  if (hp < 0.5) { c.beginPath(); c.moveTo(x + r * 0.05, y - r * 0.15); c.lineTo(x + r * 0.4, y + r * 0.2); c.lineTo(x + r * 0.7, y + r * 0.05); c.moveTo(x - r * 0.15, y + r * 0.1); c.lineTo(x - r * 0.05, y + r * 0.6); c.stroke(); }
};
TP.drawPenguin = function (c, x, y, r, col, lw, flip, scared) {
  const U = TP.util;
  c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI);
  for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * r * 0.4, r * 0.98, r * 0.32, r * 0.17, 0, 0, 7); U.ink(c, '#ff9f2e', lw * 0.6); c.beginPath(); c.ellipse(e * r * 0.85, r * 0.15 - (scared ? r * 0.35 : 0), r * 0.2, r * 0.55, e * (scared ? 1.2 : 0.35), 0, 7); U.ink(c, col, lw * 0.8); }
  c.beginPath(); c.ellipse(0, 0, r * 0.82, r, 0, 0, 7); U.ink(c, col, lw);
  c.beginPath(); c.ellipse(0, r * 0.25, r * 0.55, r * 0.64, 0, 0, 7); c.fillStyle = '#fff'; c.fill();
  for (const e of [-1, 1]) { U.disc(c, e * r * 0.27, -r * 0.34, r * (scared ? 0.26 : 0.22), '#fff', lw * 0.6); U.circle(c, e * r * 0.27, -r * 0.32, r * (scared ? 0.08 : 0.12), TP.INK); }
  c.beginPath(); c.moveTo(-r * 0.18, -r * 0.1); c.lineTo(r * 0.18, -r * 0.1); c.lineTo(0, r * 0.18); c.closePath(); U.ink(c, '#ffb42e', lw * 0.6);
  c.restore();
};
