TP.register({
  isNew: true,
  id: 'bumper', name: 'Bumper Cars', color: '#ff7ac2', target: 3, realtime: true, pointDelay: 1.6,
  how: 'Drag to drive. Tap to boost. Knock them off the floor before it shrinks away.',
  keys: 'Blue arrows, Enter boost  ·  Red W A S D, Shift boost',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#1b1f4a'; c.fillRect(0, 0, w, h);
    U.disc(c, w / 2, h / 2, w * 0.42, '#c9b8ff', 7);
    TP.drawBumperCar(c, w * 0.34, h * 0.64, w * 0.17, TP.P1, -0.7, 5, {});
    TP.drawBumperCar(c, w * 0.68, h * 0.34, w * 0.17, TP.P2, 2.4, 5, { dizzy: true });
    for (let i = 0; i < 8; i++) { const a = i * 0.8; U.line(c, w * 0.52 + Math.cos(a) * 14, h * 0.48 + Math.sin(a) * 14, w * 0.52 + Math.cos(a) * 28, h * 0.48 + Math.sin(a) * 28, 6, '#ffd23f'); }
  },
  create(api) {
    const U = TP.util;
    let P, ctrl, R0, rad, done, age, items, itemT, botS, skids;
    const cx = () => api.W / 2, cy = () => api.H / 2;
    const car = () => U.clamp(api.W * 0.09, 24, 42);

    function reset() {
      const r = car();
      R0 = Math.min(api.W * 0.485, api.H * 0.36); rad = R0;
      P = {};
      for (const p of [1, 2]) P[p] = { x: cx(), y: cy() + (p === 1 ? 1 : -1) * R0 * 0.45, vx: 0, vy: 0, a: p === 1 ? -Math.PI / 2 : Math.PI / 2, r, cool: 0, boost: 0, heavy: 0, fall: 0, hurt: 0 };
      ctrl = {}; done = false; age = 0; items = []; itemT = 4; botS = { t: 0 }; skids = [];
    }

    function boost(p) {
      const o = P[p];
      if (o.cool > 0 || done) return;
      o.cool = 1.8; o.boost = 0.28; o.vx += Math.cos(o.a) * api.W * 0.65; o.vy += Math.sin(o.a) * api.W * 0.65;
      api.sfx('dash'); api.buzz(20); api.burst(o.x - Math.cos(o.a) * o.r, o.y - Math.sin(o.a) * o.r, '#ffd23f', 10, 0.6);
    }
    function onDown(p) { const s = api.bot ? 1 : p.side; ctrl[p.id] = { s, bx: p.x, by: p.y, x: p.x, y: p.y, t: performance.now(), moved: 0 }; }
    function onMove(p) { const k = ctrl[p.id]; if (k) { k.x = p.x; k.y = p.y; k.moved = Math.max(k.moved, Math.hypot(p.x - k.bx, p.y - k.by)); } }
    function onUp(p) { const k = ctrl[p.id]; if (k && k.moved < 12 && performance.now() - k.t < 250) boost(k.s); delete ctrl[p.id]; }
    function onKey(k) { if (k === 'Enter' || k === ' ') boost(1); if (k === 'Shift' && !api.bot) boost(2); }

    function input(s) {
      for (const k of Object.values(ctrl)) if (k.s === s) {
        const dx = k.x - k.bx, dy = k.y - k.by, len = Math.hypot(dx, dy), max = 55;
        if (len > max) { k.bx = k.x - dx / len * max; k.by = k.y - dy / len * max; }
        if (len < 8) continue;
        return { a: Math.atan2(dy, dx), th: U.clamp(len / 40, 0, 1) };
      }
      const K = api.keys, set = s === 1 ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['w', 's', 'a', 'd'];
      const dx = (K.has(set[3]) ? 1 : 0) - (K.has(set[2]) ? 1 : 0), dy = (K.has(set[1]) ? 1 : 0) - (K.has(set[0]) ? 1 : 0);
      return dx || dy ? { a: Math.atan2(dy, dx), th: 1 } : null;
    }

    function botInput(dt) {
      const me = P[2], foe = P[1], d = api.diff;
      const fromC = Math.hypot(me.x - cx(), me.y - cy());
      // too close to the edge: head home first
      if (fromC > rad * [0.82, 0.72, 0.66][d]) return { a: Math.atan2(cy() - me.y, cx() - me.x), th: 1 };
      // aim at the far side of the opponent, pushing them outwards
      const ox = foe.x - cx(), oy = foe.y - cy(), ol = Math.hypot(ox, oy) || 1;
      let tx = foe.x - ox / ol * me.r * 1.2, ty = foe.y - oy / ol * me.r * 1.2;
      for (const it of items) if (Math.hypot(it.x - me.x, it.y - me.y) < R0 * [0.2, 0.45, 0.7][d]) { tx = it.x; ty = it.y; }
      const a = Math.atan2(ty - me.y, tx - me.x) + Math.sin(age * 3) * [0.7, 0.3, 0.08][d];
      botS.t -= dt;
      if (botS.t <= 0 && Math.hypot(foe.x - me.x, foe.y - me.y) < me.r * 5 && ol > rad * 0.3 && Math.abs(Math.atan2(Math.sin(a - me.a), Math.cos(a - me.a))) < 0.35) { boost(2); botS.t = [3.5, 2, 1][d]; }
      return { a, th: [0.68, 0.85, 1][d] };
    }

    function update(dt) {
      age += dt;
      if (!done) rad = Math.max(R0 * 0.34, R0 - Math.max(0, age - 6) * R0 * 0.032);
      for (const s of skids) s.t += dt; skids = skids.filter(s => s.t < 2.5);
      for (const it of items) it.t += dt;
      const W = api.W;
      for (const p of [1, 2]) {
        const o = P[p];
        o.cool = Math.max(0, o.cool - dt); o.boost = Math.max(0, o.boost - dt); o.heavy = Math.max(0, o.heavy - dt); o.hurt = Math.max(0, o.hurt - dt);
        if (o.fall) { o.fall += dt; o.x += o.vx * dt * 0.4; o.y += o.vy * dt * 0.4; continue; }
        const inp = done ? null : p === 2 && api.bot ? botInput(dt) : input(p);
        if (inp) {
          const df = Math.atan2(Math.sin(inp.a - o.a), Math.cos(inp.a - o.a));
          o.a += U.clamp(df, -7 * dt, 7 * dt);
          o.vx += Math.cos(o.a) * W * 1.5 * inp.th * dt; o.vy += Math.sin(o.a) * W * 1.5 * inp.th * dt;
        }
        const drag = Math.exp(-3 * dt); o.vx *= drag; o.vy *= drag;
        o.x += o.vx * dt; o.y += o.vy * dt;
        const sp = Math.hypot(o.vx, o.vy);
        if (sp > W * 0.4 && Math.random() < 0.6) skids.push({ x: o.x - Math.cos(o.a) * o.r * 0.7, y: o.y - Math.sin(o.a) * o.r * 0.7, t: 0 });
      }
      const A = P[1], B = P[2], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), rr = A.r * (A.heavy ? 1.3 : 1) + B.r * (B.heavy ? 1.3 : 1);
      if (d < rr && d > 0 && !A.fall && !B.fall) {
        const nx = dx / d, ny = dy / d, pen = rr - d, ma = A.heavy ? 2.4 : 1, mb = B.heavy ? 2.4 : 1;
        A.x -= nx * pen * mb / (ma + mb); A.y -= ny * pen * mb / (ma + mb); B.x += nx * pen * ma / (ma + mb); B.y += ny * pen * ma / (ma + mb);
        const vn = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
        if (vn > 0) {
          const j = vn * 1.75 / (1 / ma + 1 / mb);
          A.vx -= j / ma * nx; A.vy -= j / ma * ny; B.vx += j / mb * nx; B.vy += j / mb * ny;
          if (vn > W * 0.25) { api.sfx('hit'); api.shake(Math.min(9, vn / W * 8)); api.buzz(30); api.burst((A.x + B.x) / 2, (A.y + B.y) / 2, '#ffd23f', 16, 0.9); A.hurt = B.hurt = 0.35; }
        }
      }
      itemT -= dt;
      if (itemT <= 0 && !items.length && !done) { itemT = U.rand(4, 6); const a = U.rand(0, 7), r = U.rand(0, rad * 0.55); items.push({ x: cx() + Math.cos(a) * r, y: cy() + Math.sin(a) * r, type: Math.random() < 0.6 ? 'heavy' : 'boost', t: 0 }); }
      for (const it of items) for (const p of [1, 2]) if (!it.dead && Math.hypot(P[p].x - it.x, P[p].y - it.y) < P[p].r + 14) {
        it.dead = true; if (it.type === 'heavy') P[p].heavy = 4; else { P[p].cool = 0; boost(p); }
        api.sfx('score'); api.burst(it.x, it.y, '#fff', 14, 0.8);
      }
      items = items.filter(it => !it.dead && Math.hypot(it.x - cx(), it.y - cy()) < rad);
      if (done) return;
      const out = [1, 2].filter(p => Math.hypot(P[p].x - cx(), P[p].y - cy()) > rad);
      if (out.length) {
        done = true; for (const p of out) { P[p].fall = 0.001; api.burst(P[p].x, P[p].y, TP.color(p), 20); }
        api.shake(8); api.sfx('bad');
        api.point(out.length === 2 ? 0 : out[0] === 1 ? 2 : 1, out.length === 2 ? 'BOTH OVERBOARD' : 'OVERBOARD!');
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a1f4d'); g.addColorStop(0.5, '#141737'); g.addColorStop(1, '#1d2f5c');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (!P) return;
      for (let i = 0; i < 50; i++) { c.globalAlpha = 0.3 + Math.sin(t * 2 + i) * 0.3; U.circle(c, (i * 97 % 101) / 101 * W, (i * 53 % 103) / 103 * H, 1.6, '#fff'); }
      c.globalAlpha = 1;
      // the floating ride: skirt, floor, chasing bulbs
      U.circle(c, cx(), cy() + 18, rad, '#0b0d22');
      U.disc(c, cx(), cy() + 10, rad, '#5a3f8a', lw * 1.3);
      U.disc(c, cx(), cy(), rad, '#cbbcf5', lw * 1.3);
      c.save(); c.beginPath(); c.arc(cx(), cy(), rad - 3, 0, 7); c.clip();
      c.translate(cx(), cy()); c.fillStyle = 'rgba(255,255,255,.28)';
      for (let i = 0; i < 12; i += 2) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R0, i * Math.PI / 6 + t * 0.08, (i + 1) * Math.PI / 6 + t * 0.08); c.fill(); }
      for (const s of skids) U.circle(c, s.x - cx(), s.y - cy(), 4, `rgba(60,40,100,${0.3 * (1 - s.t / 2.5)})`);
      c.restore();
      U.ring(c, cx(), cy(), rad * 0.3, lw, 'rgba(90,63,138,.35)');
      U.ring(c, cx(), cy(), rad - lw * 3, lw * 2.6, age > 5 && !done && Math.floor(t * 4) % 2 ? '#ff5d73' : '#7d5fc0');
      const n = 28;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, on = (i + Math.floor(t * 8)) % 4 < 2; U.disc(c, cx() + Math.cos(a) * (rad - lw * 3), cy() + Math.sin(a) * (rad - lw * 3), 3.6, on ? '#ffe38a' : '#4a3a70', 1); }
      for (const it of items) {
        const y = it.y + Math.sin(it.t * 4) * 3, s = U.back(Math.min(1, it.t * 4)) * 15;
        U.disc(c, it.x, y, s, it.type === 'heavy' ? '#34d17a' : '#ffd23f', lw);
        U.text(c, it.type === 'heavy' ? 'KG' : '»', it.x, y, s * 0.9, TP.INK);
      }
      for (const p of [1, 2]) {
        const o = P[p], k = o.fall ? Math.max(0, 1 - o.fall * 1.4) : 1;
        if (k <= 0) continue;
        if (o.boost > 0) TP.trailOf(o, 0.2).draw(c, o.x, o.y, o.r * 0.7, '#ffd23f', 0.8);
        c.save(); c.translate(o.x, o.y); c.scale(k, k); c.translate(-o.x, -o.y);
        TP.drawBumperCar(c, o.x, o.y, o.r * (o.heavy > 0 ? 1.3 : 1), TP.color(p), o.a + (o.fall ? o.fall * 9 : 0), lw, { dizzy: o.hurt > 0 || o.fall > 0 });
        c.restore();
        // boost ring recharges around the car
        if (!o.fall) { c.beginPath(); c.arc(o.x, o.y, o.r * 1.45, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - o.cool / 1.8)); c.lineWidth = 3; c.strokeStyle = o.cool ? 'rgba(255,255,255,.5)' : '#fff'; c.stroke(); }
      }
      for (const k of Object.values(ctrl)) if (k.moved > 8) { c.save(); c.globalAlpha = 0.45; U.ring(c, k.bx, k.by, 55, 3, '#fff'); U.circle(c, k.x, k.y, 20, TP.color(k.s)); c.restore(); }
      if (age < 4) { const fs = U.clamp(W * 0.034, 11, 14); U.pill(c, 'DRAG TO DRIVE · TAP TO BOOST', W / 2, cy() + R0 + 34, fs, TP.INK, '#fff'); if (api.pvp) U.pill(c, 'DRAG TO DRIVE · TAP TO BOOST', W / 2, cy() - R0 - 34, fs, TP.INK, '#fff', true); }
    }

    return { reset, update, draw, onDown, onMove, onUp, onKey, get _s() { return { rad, age, me: P[1], foe: P[2] }; } };
  },
});

TP.drawBumperCar = function (c, x, y, r, col, a, lw, o) {
  const U = TP.util;
  c.save(); c.translate(x, y);
  c.save(); c.globalAlpha = 0.3; U.circle(c, 3, r * 0.35, r * 1.1, '#000'); c.restore();
  c.rotate(a);
  U.disc(c, 0, 0, r * 1.12, '#2b2f45', lw);           // rubber bumper
  U.disc(c, 0, 0, r * 0.9, col, lw * 0.8);
  U.box(c, r * 0.5, -r * 0.45, r * 0.3, r * 0.9, r * 0.12, 'rgba(255,255,255,.35)', 0);
  for (const e of [-1, 1]) U.disc(c, r * 0.82, e * r * 0.42, r * 0.14, '#fff6c2', lw * 0.5);
  c.restore();
  TP.drawBuddy(c, x - Math.cos(a) * r * 0.12, y - Math.sin(a) * r * 0.12, r * 0.55, col, { lw: lw * 0.8, lx: Math.cos(a), ly: Math.sin(a), mood: o.dizzy ? 'dizzy' : 'happy' });
};
