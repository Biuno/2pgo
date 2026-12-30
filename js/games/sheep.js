TP.register({
  isNew: true,
  id: 'sheep', name: 'Sheep Herders', color: '#7fcf6a', target: 2, realtime: true, pointDelay: 1.9,
  how: 'Drag to run your dog, tap to bark. Drive sheep into your pen. Gold sheep count 3.',
  keys: 'Blue arrows, Enter bark  ·  Red W A S D, Shift bark',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#6fbf57'; c.fillRect(0, 0, w, h);
    for (let x = w * 0.2; x <= w * 0.82; x += w * 0.15) U.box(c, x - 6, h * 0.08, 12, h * 0.18, 4, '#c98a4e', 5);
    TP.drawSheep(c, w * 0.4, h * 0.45, w * 0.14, 1.9, 5, false);
    TP.drawSheep(c, w * 0.68, h * 0.55, w * 0.12, 2.6, 5, true);
    TP.drawDog(c, w * 0.42, h * 0.77, w * 0.14, TP.P1, -1.4, 5, 0, false);
  },
  create(api) {
    const U = TP.util, TIME = 40, N = 9;
    let D, sheep, ctrl, score, timeLeft, endT, pops, barks, botS, grass;
    const A = () => { const W = api.W, H = api.H; return { x0: 8, x1: W - 8, y0: api.inset.t + H * 0.06, y1: H - api.inset.b - H * 0.06, r: U.clamp(W * 0.045, 13, 24), pw: W * 0.5, ph: H * 0.09 }; };
    // pen p sits at that player's end
    const pen = p => { const a = A(); return { x0: api.W / 2 - a.pw / 2, x1: api.W / 2 + a.pw / 2, y0: p === 1 ? a.y1 - a.ph : a.y0, y1: p === 1 ? a.y1 : a.y0 + a.ph }; };
    const inPen = (o, p) => { const q = pen(p); return o.x > q.x0 && o.x < q.x1 && o.y > q.y0 && o.y < q.y1; };

    function newSheep(gold) {
      const W = api.W, H = api.H;
      return { x: W * U.rand(0.15, 0.85), y: H * U.rand(0.38, 0.62), vx: 0, vy: 0, a: U.rand(0, 7), gold: gold !== undefined ? gold : Math.random() < 0.12, hop: 0, graze: U.rand(0, 3), born: 0 };
    }
    function reset() {
      const a = A();
      D = {};
      for (const p of [1, 2]) D[p] = { x: api.W / 2, y: p === 1 ? a.y1 - a.ph - a.r * 3 : a.y0 + a.ph + a.r * 3, vx: 0, vy: 0, a: p === 1 ? -Math.PI / 2 : Math.PI / 2, cool: 0, run: 0, bark: 0 };
      sheep = Array.from({ length: N }, (_, i) => newSheep(i === 0));
      score = { 1: 0, 2: 0 }; ctrl = {}; timeLeft = TIME; endT = 0; pops = []; barks = []; botS = { t: 0, x: api.W / 2, y: api.H / 2 };
      if (!grass) grass = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), f: Math.random() < 0.18 }));
    }

    function bark(p) {
      const d = D[p], a = A();
      if (d.cool > 0 || endT) return;
      d.cool = 2.2; d.bark = 1; barks.push({ x: d.x, y: d.y, t: 0, p }); api.sfx('dash'); api.buzz(30);
      for (const s of sheep) {
        const dx = s.x - d.x, dy = s.y - d.y, l = Math.hypot(dx, dy) || 1;
        if (l < a.r * 8) { const k = api.W * 0.85 * (1 - l / (a.r * 9)); s.vx += dx / l * k; s.vy += dy / l * k; s.hop = 1; }
      }
      // a bark at the rival's gate lets one of their sheep out again
      const o = p === 1 ? 2 : 1, q = pen(o), gy = o === 1 ? q.y0 : q.y1;
      if (score[o] > 0 && Math.abs(d.y - gy) < a.r * 4 && d.x > q.x0 - a.r && d.x < q.x1 + a.r) {
        score[o]--; const s = newSheep(false); s.x = d.x; s.y = gy + (o === 1 ? -1 : 1) * a.r * 2.5; s.vy = (o === 1 ? -1 : 1) * api.W * 0.6; sheep.push(s);
        pops.push({ x: d.x, y: gy, text: 'JAILBREAK!', t: 0, p }); api.shake(5);
      }
    }
    function onDown(p) { const s = api.bot ? 1 : p.side; ctrl[p.id] = { s, bx: p.x, by: p.y, x: p.x, y: p.y, t: performance.now(), moved: 0 }; }
    function onMove(p) { const k = ctrl[p.id]; if (k) { k.x = p.x; k.y = p.y; k.moved = Math.max(k.moved, Math.hypot(p.x - k.bx, p.y - k.by)); } }
    function onUp(p) { const k = ctrl[p.id]; if (k && k.moved < 12 && performance.now() - k.t < 250) bark(k.s); delete ctrl[p.id]; }
    function onKey(k) { if (k === 'Enter' || k === ' ') bark(1); if (k === 'Shift' && !api.bot) bark(2); }

    function input(s) {
      for (const k of Object.values(ctrl)) if (k.s === s) {
        const dx = k.x - k.bx, dy = k.y - k.by, len = Math.hypot(dx, dy), max = 55;
        if (len > max) { k.bx = k.x - dx / len * max; k.by = k.y - dy / len * max; }
        if (len > 8) return { x: dx / len, y: dy / len, th: U.clamp(len / 40, 0, 1) };
      }
      const K = api.keys, set = s === 1 ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['w', 's', 'a', 'd'];
      const dx = (K.has(set[3]) ? 1 : 0) - (K.has(set[2]) ? 1 : 0), dy = (K.has(set[1]) ? 1 : 0) - (K.has(set[0]) ? 1 : 0), l = Math.hypot(dx, dy);
      return l ? { x: dx / l, y: dy / l, th: 1 } : null;
    }
    function botInput(dt) {
      const d = D[2], a = A(), q = pen(2), gx = api.W / 2, gy = q.y0 + a.ph * 0.4, df = api.diff;
      botS.t -= dt;
      if (botS.t <= 0 || !sheep.includes(botS.s)) {
        botS.t = [1.6, 1, 0.6][df];
        let best = null;
        for (const s of sheep) { const v = (s.gold ? 2 : 1) * 200 - Math.hypot(s.x - gx, s.y - gy) * 0.6 - Math.hypot(s.x - d.x, s.y - d.y) * 0.4; if (!best || v > best.v) best = { s, v }; }
        botS.s = best && best.s;
      }
      const s = botS.s; if (!s) return null;
      // get behind the sheep, seen from the gate, then push
      const dx = s.x - gx, dy = s.y - gy, l = Math.hypot(dx, dy) || 1;
      let tx = s.x + dx / l * a.r * 2.6, ty = s.y + dy / l * a.r * 2.6;
      const behind = Math.hypot(d.x - tx, d.y - ty);
      if (behind < a.r * 1.6) { tx = s.x; ty = s.y; if (df > 0 && d.cool === 0 && Math.hypot(s.x - d.x, s.y - d.y) < a.r * 4 && Math.random() < 0.02 * df) bark(2); }
      const mx = tx - d.x, my = ty - d.y, ml = Math.hypot(mx, my);
      return ml > 3 ? { x: mx / ml, y: my / ml, th: [0.6, 0.78, 0.95][df] } : null;
    }

    function update(dt) {
      const a = A(), W = api.W;
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      for (const b of barks) b.t += dt; barks = barks.filter(b => b.t < 0.5);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(score[1] > score[2] ? 1 : score[2] > score[1] ? 2 : 0, `${score[1]} : ${score[2]} sheep`); } return; }
      timeLeft -= dt;
      if (timeLeft <= 0) { timeLeft = 0; endT = 1.2; api.sfx('go'); }
      for (const p of [1, 2]) {
        const d = D[p], inp = p === 2 && api.bot ? botInput(dt) : input(p);
        d.cool = Math.max(0, d.cool - dt); d.bark = Math.max(0, d.bark - dt * 3);
        const sp = W * 0.62;
        d.vx = U.lerp(d.vx, inp ? inp.x * sp * inp.th : 0, 1 - Math.exp(-9 * dt)); d.vy = U.lerp(d.vy, inp ? inp.y * sp * inp.th : 0, 1 - Math.exp(-9 * dt));
        d.x = U.clamp(d.x + d.vx * dt, a.x0 + a.r, a.x1 - a.r); d.y = U.clamp(d.y + d.vy * dt, a.y0 + a.r, a.y1 - a.r);
        const v = Math.hypot(d.vx, d.vy); if (v > 15) { d.a = Math.atan2(d.vy, d.vx); d.run += v * dt * 0.09; }
      }
      for (const s of sheep) {
        s.born += dt; s.hop = Math.max(0, s.hop - dt * 2.5);
        let ax = 0, ay = 0, scared = false;
        for (const p of [1, 2]) {
          const d = D[p], dx = s.x - d.x, dy = s.y - d.y, l = Math.hypot(dx, dy) || 1, R = a.r * 4.6;
          if (l < R) { const k = (1 - l / R) * W * 3.4; ax += dx / l * k; ay += dy / l * k; scared = true; }
        }
        for (const o of sheep) {
          if (o === s) continue;
          const dx = o.x - s.x, dy = o.y - s.y, l = Math.hypot(dx, dy) || 1;
          if (l < a.r * 2) { ax -= dx / l * W * 0.9; ay -= dy / l * W * 0.9; }
          else if (l < a.r * 7 && scared) { ax += dx / l * W * 0.08; ay += dy / l * W * 0.08; }
        }
        // the hedges push back so sheep do not stick in corners
        const m = a.r * 3;
        if (s.x < a.x0 + m) ax += W * 0.8; if (s.x > a.x1 - m) ax -= W * 0.8;
        if (!inPen({ x: api.W / 2, y: s.y }, 1) && s.y > a.y1 - m) ay -= W * 0.8; if (!inPen({ x: api.W / 2, y: s.y }, 2) && s.y < a.y0 + m) ay += W * 0.8;
        s.graze -= dt; if (s.graze < 0) { s.graze = U.rand(1, 3); if (!scared) { const an = U.rand(0, 7); s.vx += Math.cos(an) * W * 0.07; s.vy += Math.sin(an) * W * 0.07; } }
        const f = Math.exp(-3.2 * dt); s.vx = (s.vx + ax * dt) * f; s.vy = (s.vy + ay * dt) * f;
        s.x = U.clamp(s.x + s.vx * dt, a.x0 + a.r, a.x1 - a.r); s.y = U.clamp(s.y + s.vy * dt, a.y0 + a.r, a.y1 - a.r);
        if (Math.hypot(s.vx, s.vy) > 12) s.a = Math.atan2(s.vy, s.vx);
        for (const p of [1, 2]) if (!s.done && inPen(s, p)) {
          s.done = true; const v = s.gold ? 3 : 1; score[p] += v;
          api.sfx('score'); api.buzz(20); api.burst(s.x, s.y, s.gold ? '#ffd23f' : TP.color(p), 16, 0.8);
          pops.push({ x: s.x, y: s.y, text: `+${v}`, t: 0, p, gold: s.gold });
        }
      }
      const gone = sheep.filter(s => s.done).length;
      sheep = sheep.filter(s => !s.done);
      for (let i = 0; i < gone; i++) if (sheep.length < N) sheep.push(newSheep());
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      c.fillStyle = '#6fbf57'; c.fillRect(0, 0, W, H);
      for (let y = 0, i = 0; y < H; y += H / 14, i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.03)'; c.fillRect(0, y, W, H / 14); }
      if (!D) return;
      const a = A();
      for (const g of grass) {
        const x = g.x * W, y = g.y * H;
        if (g.f) { for (let i = 0; i < 5; i++) U.circle(c, x + Math.cos(i * 1.26) * 3.5, y + Math.sin(i * 1.26) * 3.5, 2.6, '#fff'); U.circle(c, x, y, 2.4, '#ffd23f'); }
        else for (let i = -1; i <= 1; i++) U.line(c, x + i * 3, y, x + i * 5 + Math.sin(t * 2 + g.x * 20), y - 7, 1.8, '#4f9e3f');
      }
      for (const p of [1, 2]) {
        const q = pen(p), gy = p === 1 ? q.y0 : q.y1;
        U.box(c, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, 8, p === 1 ? '#9cc4ff' : '#ffb0bb', 0);
        for (let i = 0; i < 26; i++) U.line(c, q.x0 + 8 + (i * 67 % 97) / 97 * (q.x1 - q.x0 - 22), q.y0 + 8 + (i * 41 % 53) / 53 * (q.y1 - q.y0 - 16), q.x0 + 15 + (i * 67 % 97) / 97 * (q.x1 - q.x0 - 22), q.y0 + 5 + (i * 41 % 53) / 53 * (q.y1 - q.y0 - 16), 2.5, '#f4d58a');
        const post = (x, y) => { U.box(c, x - 6, y - 11, 12, 18, 4, '#c98a4e', lw * 0.7); U.circle(c, x, y - 8, 3, '#e8b377'); };
        const back = p === 1 ? q.y1 : q.y0;
        for (const x of [q.x0, q.x1]) { U.line(c, x, q.y0, x, q.y1, 6, TP.INK); U.line(c, x, q.y0, x, q.y1, 3, '#e8b377'); for (let y = q.y0; y <= q.y1 + 1; y += (q.y1 - q.y0) / 3) post(x, y); }
        U.line(c, q.x0, back, q.x1, back, 6, TP.INK); U.line(c, q.x0, back, q.x1, back, 3, '#e8b377');
        for (let x = q.x0; x <= q.x1 + 1; x += (q.x1 - q.x0) / 5) post(x, back);
        U.line(c, q.x0 + 8, gy, q.x1 - 8, gy, 3, 'rgba(255,255,255,.7)');
        U.pill(c, `${score[p]}`, W / 2, (q.y0 + q.y1) / 2, 17, TP.color(p), '#fff', p === 2 && api.pvp);
      }
      for (const b of barks) { c.save(); c.globalAlpha = 1 - b.t * 2; for (const k of [1, 0.65]) U.ring(c, b.x, b.y, a.r * 8 * U.ease(b.t * 2) * k, lw * 1.6, '#fff'); c.restore(); }
      for (const s of sheep) TP.drawSheep(c, s.x, s.y - Math.sin(s.hop * Math.PI) * a.r * 0.7, a.r * U.back(Math.min(1, s.born * 3)), s.a, lw * 0.8, s.gold);
      for (const p of [1, 2]) {
        const d = D[p];
        TP.drawDog(c, d.x, d.y, a.r * 1.15, TP.color(p), d.a, lw * 0.9, d.run, d.bark > 0.2);
        c.beginPath(); c.arc(d.x, d.y, a.r * 1.9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - d.cool / 2.2)); c.lineWidth = 3; c.strokeStyle = d.cool ? 'rgba(255,255,255,.4)' : '#fff'; c.stroke();
        if (d.bark > 0) U.otext(c, 'WOOF!', d.x, d.y - a.r * 2.4 * (p === 2 && api.pvp ? -1 : 1), a.r, '#fff', p === 2 && api.pvp);
      }
      for (const k of Object.values(ctrl)) if (k.moved > 8) { c.save(); c.globalAlpha = 0.45; U.ring(c, k.bx, k.by, 55, 3, '#fff'); U.circle(c, k.x, k.y, 20, TP.color(k.s)); c.restore(); }
      for (const pp of pops) { c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1); U.otext(c, pp.text, U.clamp(pp.x, 60, W - 60), pp.y + (pp.p === 1 ? -1 : 1) * (pp.t * 40 + 20), a.r * 1.4 * U.back(Math.min(1, pp.t * 5)), pp.gold ? '#ffd23f' : '#fff', pp.p === 2 && api.pvp); c.restore(); }
      const tl = Math.ceil(timeLeft);
      U.pill(c, `${tl}s`, W - 30, H / 2, 13, tl <= 5 ? '#ff5d73' : TP.INK, '#fff');
      if (timeLeft > TIME - 3.5) { U.pill(c, 'DRAG TO RUN · TAP TO BARK', W / 2, H * 0.66, 12, TP.INK, '#fff'); if (api.pvp) U.pill(c, 'DRAG TO RUN · TAP TO BARK', W / 2, H * 0.34, 12, TP.INK, '#fff', true); }
    }

    return { reset, update, draw, onDown, onMove, onUp, onKey, get _s() { return { a: score[1], b: score[2] }; } };
  },
});

TP.drawSheep = function (c, x, y, r, a, lw, gold) {
  const U = TP.util, wool = gold ? '#ffd23f' : '#fff';
  c.save(); c.translate(x, y);
  c.save(); c.globalAlpha = 0.22; U.circle(c, r * 0.15, r * 0.4, r, '#000'); c.restore();
  c.rotate(a);
  for (const lx of [-0.5, 0.35]) for (const e of [-1, 1]) U.disc(c, lx * r, e * r * 0.75, r * 0.18, '#3a3146', lw * 0.6);
  const lumps = [];
  for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; lumps.push([Math.cos(an) * r * 0.62, Math.sin(an) * r * 0.55]); }
  for (const [px, py] of lumps) U.disc(c, px, py, r * 0.42, wool, lw * 1.6);
  for (const [px, py] of lumps) U.circle(c, px, py, r * 0.42, wool);
  U.circle(c, 0, 0, r * 0.7, wool);
  U.circle(c, -r * 0.2, -r * 0.2, r * 0.25, gold ? '#ffe680' : '#eef2fb');
  U.disc(c, r * 0.85, 0, r * 0.45, '#4a4058', lw);
  for (const e of [-1, 1]) {
    c.beginPath(); c.ellipse(r * 0.7, e * r * 0.48, r * 0.22, r * 0.12, e * 0.7, 0, 7); U.ink(c, '#4a4058', lw * 0.6);
    U.circle(c, r * 1.02, e * r * 0.17, r * 0.13, '#fff'); U.circle(c, r * 1.06, e * r * 0.17, r * 0.07, TP.INK);
  }
  c.restore();
};
TP.drawDog = function (c, x, y, r, col, a, lw, run, woof) {
  const U = TP.util;
  c.save(); c.translate(x, y);
  c.save(); c.globalAlpha = 0.25; U.circle(c, r * 0.15, r * 0.4, r, '#000'); c.restore();
  c.rotate(a);
  const tail = Math.sin(run * 3 + performance.now() / 120) * 0.6;
  U.line(c, -r * 0.7, 0, -r * 1.35, tail * r * 0.6, r * 0.34 + lw * 2, TP.INK); U.line(c, -r * 0.7, 0, -r * 1.35, tail * r * 0.6, r * 0.34, '#c9833f');
  for (const [lx, ph] of [[-0.45, 0], [0.45, Math.PI]]) for (const e of [-1, 1]) U.disc(c, lx * r + Math.sin(run + ph + (e > 0 ? 1 : 0)) * r * 0.25, e * r * 0.6, r * 0.2, '#fff', lw * 0.6);
  c.beginPath(); c.ellipse(0, 0, r * 0.85, r * 0.62, 0, 0, 7); U.ink(c, '#d9944c', lw);
  c.beginPath(); c.ellipse(r * 0.25, 0, r * 0.2, r * 0.6, 0, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = TP.INK; c.stroke();
  for (const e of [-1, 1]) { c.beginPath(); c.ellipse(r * 0.55, e * r * 0.55, r * 0.34, r * 0.18, e * 0.9, 0, 7); U.ink(c, '#8a5226', lw * 0.8); }
  U.disc(c, r * 0.72, 0, r * 0.52, '#d9944c', lw);
  c.beginPath(); c.ellipse(r * 1.02, 0, r * 0.3, r * 0.25, 0, 0, 7); c.fillStyle = '#fff'; c.fill();
  U.circle(c, r * 1.24, 0, r * 0.12, TP.INK);
  for (const e of [-1, 1]) { U.disc(c, r * 0.78, e * r * 0.22, r * 0.15, '#fff', lw * 0.5); U.circle(c, r * 0.82, e * r * 0.22, r * 0.09, TP.INK); }
  if (woof) U.disc(c, r * 1.35, 0, r * 0.14, '#ff6f8a', lw * 0.5);
  c.restore();
};
