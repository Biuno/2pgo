TP.register({
  isNew: true,
  id: 'volley', name: 'Beach Volley', color: '#ffcf6b', target: 5, realtime: true, pointDelay: 1.6,
  how: 'Drag to get under the ball. Stand still early for a power spike.',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#ffd98a'; c.fillRect(0, 0, w, h);
    U.line(c, 0, h / 2, w, h / 2, 10, '#fff', 'butt');
    TP.drawBuddy(c, w * 0.32, h * 0.74, w * 0.15, TP.P1, { lw: 5, mood: 'happy' });
    TP.drawBuddy(c, w * 0.7, h * 0.26, w * 0.15, TP.P2, { lw: 5 });
    U.disc(c, w * 0.62, h * 0.55, w * 0.14, '#fff', 6);
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w * 0.62, h * 0.55, w * 0.14, i * 2.1, i * 2.1 + 0.9); c.lineTo(w * 0.62, h * 0.55); c.fillStyle = ['#ffb400', '#3f8efc', '#ff5d73'][i]; c.fill(); }
    U.ring(c, w * 0.62, h * 0.55, w * 0.14, 6, TP.INK);
  },
  create(api) {
    const U = TP.util;
    let P, B, rally, done, serveT, marks, shells;
    const A = () => { const W = api.W, H = api.H; return { x0: W * 0.07, x1: W * 0.93, y0: api.inset.t + H * 0.09, y1: H - api.inset.b - H * 0.09, mid: H / 2, r: U.clamp(W * 0.078, 18, 40), br: U.clamp(W * 0.055, 14, 28) }; };

    // send the ball along an arc from where it is to (tx,ty) in T seconds
    function launch(tx, ty, T, peak, power) {
      B.sx = B.x; B.sy = B.y; B.sz = B.z; B.tx = tx; B.ty = ty; B.T = T; B.t = 0; B.peak = peak; B.power = power; B.live = true;
    }
    function reset() {
      const a = A();
      P = {};
      for (const p of [1, 2]) P[p] = { x: api.W / 2, y: p === 1 ? a.y1 - a.r * 2 : a.y0 + a.r * 2, tx: null, ty: null, still: 0, walk: 0, hit: 0, cool: 0, mood: null };
      const server = api.round % 2 === 0 ? 1 : 2;
      B = { x: P[server].x, y: P[server].y, z: 1.1, live: false, rot: 0, last: server };
      rally = 0; done = false; serveT = 0.7; marks = [];
      if (!shells) shells = Array.from({ length: 14 }, () => ({ x: Math.random(), y: Math.random(), r: U.rand(2, 5), a: U.rand(0, 7) }));
    }

    function strike(p) {
      const a = A(), me = P[p], o = p === 1 ? 2 : 1;
      const power = me.still > 0.35 && rally > 0;
      // the side of the buddy that meets the ball steers it
      const off = U.clamp((B.x - me.x) / (a.r + a.br), -1, 1);
      const tx = U.clamp(api.W / 2 + off * api.W * 0.55 + U.rand(-0.14, 0.14) * api.W, a.x0 + a.br, a.x1 - a.br);
      const depth = U.rand(0.15, 0.85);
      const ty = o === 1 ? U.lerp(a.mid + a.r, a.y1 - a.br, depth) : U.lerp(a.mid - a.r, a.y0 + a.br, depth);
      rally++; B.last = p; me.hit = 1; me.cool = 0.4;
      const T = Math.max(0.55, 1.45 - rally * 0.05) * (power ? 0.68 : 1);
      launch(tx, ty, T, power ? 0.9 : 1.7, power);
      api.sfx(power ? 'dash' : 'hit'); api.buzz(power ? 30 : 10);
      api.burst(B.x, B.y, power ? '#ffd23f' : '#fff', power ? 16 : 7, power ? 1 : 0.6);
      if (power) { api.shake(5); api.ripple(B.x, B.y, '#ffd23f', a.r * 2.5); }
    }

    function onDown(p) { const s = api.bot ? 1 : p.side; P[s].drag = { id: p.id, dx: P[s].x - p.x, dy: P[s].y - p.y }; }
    function onMove(p) { for (const q of [1, 2]) { const d = P[q].drag; if (d && d.id === p.id) { P[q].tx = p.x + d.dx * 0.4; P[q].ty = p.y + d.dy * 0.4; } } }
    function onUp(p) { for (const q of [1, 2]) if (P[q].drag && P[q].drag.id === p.id) { P[q].drag = null; P[q].tx = null; } }

    function update(dt) {
      const a = A(), K = api.keys;
      for (const m of marks) m.t += dt;
      for (const p of [1, 2]) {
        const me = P[p], ox = me.x, oy = me.y;
        me.hit = Math.max(0, me.hit - dt * 4); me.cool = Math.max(0, me.cool - dt);
        let sp = api.W * 1.5;
        if (api.bot && p === 2) {
          sp = api.W * [0.42, 0.62, 0.95][api.diff];
          const coming = B.live && B.ty < a.mid && B.t > [0.42, 0.25, 0.1][api.diff] * B.T;
          if (coming && B.wob === undefined) B.wob = U.rand(-1, 1) * a.r * [1.9, 1.1, 0.75][api.diff] * (1 + rally * 0.07);
          me.tx = coming ? B.tx + (B.wob || 0) : api.W / 2; me.ty = coming ? B.ty : a.y0 + (a.mid - a.y0) * 0.45;
        } else if (!me.drag) {
          const set = p === 1 ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] : ['a', 'd', 'w', 's'];
          const dx = (K.has(set[1]) ? 1 : 0) - (K.has(set[0]) ? 1 : 0), dy = (K.has(set[3]) ? 1 : 0) - (K.has(set[2]) ? 1 : 0);
          me.tx = dx || dy ? me.x + dx * 99 : null; me.ty = me.y + dy * 99; sp = api.W * 0.95;
        }
        if (me.tx !== null && !done) {
          const dx = me.tx - me.x, dy = me.ty - me.y, d = Math.hypot(dx, dy), step = Math.min(d, sp * dt);
          if (d > 0.5) { me.x += dx / d * step; me.y += dy / d * step; }
        }
        me.x = U.clamp(me.x, a.x0 + a.r * 0.6, a.x1 - a.r * 0.6);
        me.y = p === 1 ? U.clamp(me.y, a.mid + a.r, a.y1) : U.clamp(me.y, a.y0, a.mid - a.r);
        const moved = Math.hypot(me.x - ox, me.y - oy);
        me.walk += moved * 0.12; me.still = moved < api.W * 0.12 * dt ? me.still + dt : 0;
      }
      if (done) return;
      if (!B.live) {
        serveT -= dt;
        if (serveT <= 0) {
          const s = B.last, ty = s === 1 ? a.y0 + (a.mid - a.y0) * 0.5 : a.mid + (a.y1 - a.mid) * 0.5;
          launch(api.W * U.rand(0.25, 0.75), ty, 1.6, 1.8, false); api.sfx('dash'); P[s].hit = 1;
        }
        return;
      }
      B.t += dt; B.rot += dt * (B.power ? 14 : 5);
      const k = Math.min(1, B.t / B.T);
      B.x = U.lerp(B.sx, B.tx, k); B.y = U.lerp(B.sy, B.ty, k);
      B.z = B.sz * (1 - k) + 4 * B.peak * k * (1 - k);
      const rec = B.ty > a.mid ? 1 : 2, me = P[rec];
      const onSide = rec === 1 ? B.y > a.mid : B.y < a.mid;
      if (onSide && k > 0.55 && B.z < 0.55 && me.cool === 0 && Math.hypot(B.x - me.x, B.y - me.y) < a.r + a.br * 1.15) { B.wob = undefined; strike(rec); return; }
      if (k >= 1) {
        done = true; B.live = false; B.wob = undefined;
        const w = rec === 1 ? 2 : 1;
        marks.push({ x: B.x, y: B.y, t: 0 }); api.burst(B.x, B.y, '#e7b65c', 22, 0.8); api.shake(6); api.sfx('place');
        P[w].mood = 'happy'; P[rec].mood = 'dizzy';
        api.point(w, rally > 5 ? `${rally} HIT RALLY!` : B.power ? 'SPIKED!' : 'IN THE SAND!');
      }
    }

    function drawBall(c, x, y, r, rot) {
      c.save(); c.translate(x, y); c.rotate(rot);
      U.circle(c, 0, 0, r, '#fff');
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * 2.094, i * 2.094 + 1.05); c.closePath(); c.fillStyle = ['#ffb400', '#3f8efc', '#ff5d73'][i]; c.fill(); }
      U.ring(c, 0, 0, r, TP.lw, TP.INK); U.circle(c, 0, 0, r * 0.18, '#fff');
      c.restore();
      U.circle(c, x - r * 0.35, y - r * 0.4, r * 0.18, 'rgba(255,255,255,.8)');
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, tt = performance.now() / 1000, a = A();
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f2c46d'); g.addColorStop(0.5, '#ffdf9a'); g.addColorStop(1, '#f2c46d');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      // sea along both ends, with rolling foam
      for (const p of [1, 2]) {
        c.save(); if (p === 2) { c.translate(W, H); c.rotate(Math.PI); }
        const base = H - H * 0.045;
        for (const [off, col] of [[-10, 'rgba(255,255,255,.8)'], [-3, '#57c7d4'], [12, '#2aa6c0']]) {
          c.beginPath(); c.moveTo(0, H);
          for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, base + off + Math.sin(x * 0.035 + tt * 1.6) * 5 + Math.sin(tt * 0.9) * 4);
          c.lineTo(W, H); c.fillStyle = col; c.fill();
        }
        c.restore();
      }
      if (!P) return;
      for (const s of shells) { c.save(); c.translate(s.x * W, s.y * H); c.rotate(s.a); c.beginPath(); c.arc(0, 0, s.r, Math.PI, 0); c.closePath(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); c.restore(); }
      // court ropes
      c.lineWidth = lw * 2.2; c.strokeStyle = 'rgba(150,90,30,.25)'; c.strokeRect(a.x0, a.y0 + 3, a.x1 - a.x0, a.y1 - a.y0);
      c.lineWidth = lw * 1.4; c.strokeStyle = '#fff'; c.strokeRect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0);
      for (const m of marks) { U.ring(c, m.x, m.y, a.br * (1 + m.t), 3, 'rgba(150,90,30,.5)'); c.beginPath(); c.ellipse(m.x, m.y, a.br, a.br * 0.7, 0, 0, 7); c.fillStyle = 'rgba(150,90,30,.3)'; c.fill(); }
      // where the ball will land
      if (B.live) {
        const k = B.t / B.T, col = TP.color(B.ty > a.mid ? 1 : 2);
        U.ring(c, B.tx, B.ty, a.br * (2.4 - 1.4 * k), lw * 1.3, col);
        U.circle(c, B.tx, B.ty, a.br * 0.2, col);
      }
      for (const p of [1, 2]) {
        const me = P[p];
        c.beginPath(); c.ellipse(me.x, me.y + a.r * 0.8, a.r, a.r * 0.4, 0, 0, 7); c.fillStyle = 'rgba(120,70,20,.25)'; c.fill();
        if (me.still > 0.35 && rally > 0 && !done) { c.save(); c.globalAlpha = 0.6 + Math.sin(tt * 10) * 0.3; U.ring(c, me.x, me.y, a.r * 1.3, lw * 1.2, '#fff'); c.restore(); }
        TP.drawBuddy(c, me.x, me.y - me.hit * a.r * 0.6, a.r, TP.color(p), { walk: me.walk, sq: me.hit * 0.18, lx: U.clamp((B.x - me.x) / 60, -1, 1), ly: U.clamp((B.y - me.y) / 60, -1, 1), mood: me.mood || (me.hit > 0 ? 'happy' : null), flip: p === 2 && api.pvp });
      }
      // the net, with its shadow on the sand
      U.line(c, a.x0 - 8, a.mid + 16, a.x1 + 8, a.mid + 16, 10, 'rgba(120,70,20,.22)', 'butt');
      const nh = 22;
      c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(a.x0 - 8, a.mid - nh / 2, a.x1 - a.x0 + 16, nh);
      for (let x = a.x0 - 8; x <= a.x1 + 8; x += 11) U.line(c, x, a.mid - nh / 2, x, a.mid + nh / 2, 1.3, 'rgba(27,31,46,.45)', 'butt');
      U.line(c, a.x0 - 8, a.mid, a.x1 + 8, a.mid, 1.3, 'rgba(27,31,46,.45)', 'butt');
      for (const e of [-1, 1]) U.line(c, a.x0 - 8, a.mid + e * nh / 2, a.x1 + 8, a.mid + e * nh / 2, lw * 1.5, '#fff');
      for (const x of [a.x0 - 8, a.x1 + 8]) U.disc(c, x, a.mid, lw * 3, '#ff8a3d', lw);
      // ball: grows and lifts with height
      const lift = B.z * H * 0.035, sc = 1 + B.z * 0.45;
      c.beginPath(); c.ellipse(B.x, B.y + a.br * 0.5, a.br * (1.1 - B.z * 0.25), a.br * 0.5 * (1.1 - B.z * 0.25), 0, 0, 7); c.fillStyle = 'rgba(120,70,20,.35)'; c.fill();
      if (B.live && B.power) TP.trailOf(B, 0.18).draw(c, B.x, B.y - lift, a.br * sc, '#ffd23f', 0.8);
      drawBall(c, B.x, B.y - lift, a.br * sc, B.rot);
      if (rally > 2 && !done) U.pill(c, `${rally}`, a.x1 - 16, a.mid - 30, 13, TP.INK, '#fff');
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { rally, tx: B.tx, ty: B.ty, live: B.live, x: P[1].x, y: P[1].y }; } };
  },
});
