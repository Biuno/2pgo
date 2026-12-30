TP.register({
  id: 'minigolf', name: 'Mini Golf', color: '#5cc96b', target: 3, realtime: false, pointDelay: 1.6,
  how: 'Drag back from anywhere and let go to putt. Fewest strokes wins the hole.',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.18, h * 0.08, w * 0.64, h * 0.84, 18, '#7ee08a');
    U.box(c, w * 0.18, h * 0.48, w * 0.36, h * 0.07, 4, '#c98a4b', 5);
    U.circle(c, w * 0.62, h * 0.22, h * 0.05, TP.INK);
    U.line(c, w * 0.62, h * 0.22, w * 0.62, h * 0.06, 5, TP.INK);
    c.beginPath(); c.moveTo(w * 0.62, h * 0.06); c.lineTo(w * 0.76, h * 0.1); c.lineTo(w * 0.62, h * 0.14); c.closePath(); U.ink(c, '#ff5d73', 4);
    U.disc(c, w * 0.4, h * 0.78, h * 0.04, TP.P1, 4); U.disc(c, w * 0.56, h * 0.8, h * 0.04, TP.P2, 4);
    c.setLineDash([8, 8]); U.line(c, w * 0.4, h * 0.74, w * 0.52, h * 0.6, 4, '#fff'); c.setLineDash([]);
  },
  create(api) {
    const U = TP.util;
    // course in normalised units: x 0..1 (width), y 0..1 (height). walls: [x,y,w,h]; bumpers: [x,y,r(in width units)]
    const HOLES = [
      { tee: [0.5, 0.86], cup: [0.5, 0.14], walls: [[0.28, 0.47, 0.44, 0.05]], bumps: [] },
      { tee: [0.22, 0.86], cup: [0.22, 0.16], walls: [[0, 0.5, 0.66, 0.05]], bumps: [[0.82, 0.3, 0.07]] },
      { tee: [0.5, 0.88], cup: [0.5, 0.13], walls: [], bumps: [[0.27, 0.42, 0.085], [0.73, 0.42, 0.085], [0.5, 0.58, 0.085], [0.5, 0.28, 0.06]] },
      { tee: [0.8, 0.88], cup: [0.8, 0.12], walls: [[0.34, 0.33, 0.66, 0.05], [0, 0.62, 0.66, 0.05]], bumps: [] },
      { tee: [0.5, 0.88], cup: [0.3, 0.12], walls: [[0, 0.46, 0.4, 0.05], [0.6, 0.46, 0.4, 0.05]], bumps: [[0.5, 0.27, 0.07]] },
      { tee: [0.15, 0.88], cup: [0.85, 0.12], walls: [[0.3, 0.2, 0.05, 0.6], [0.65, 0.2, 0.05, 0.6]], bumps: [[0.5, 0.86, 0.06]] },
    ];
    const MAX = 6;
    let hole, balls, turn, strokes, done, drag, endT, result, botT, moving, sinkAnim;

    const geo = () => {
      const W = api.W, H = api.H, top = api.inset.t + 70, bot = api.inset.b + 70;
      const ch = Math.min(H - top - bot, (W - 24) / 0.62), cw = ch * 0.62;
      return { cw, ch, x0: (W - cw) / 2, y0: top + (H - top - bot - ch) / 2, r: cw * 0.028 };
    };
    const P = (g, x, y) => [g.x0 + x * g.cw, g.y0 + y * g.ch];

    function reset() {
      hole = HOLES[api.round % HOLES.length];
      const g = geo();
      const [tx, ty] = P(g, hole.tee[0], hole.tee[1]);
      balls = {
        1: { x: tx - g.r * 1.6, y: ty, vx: 0, vy: 0, in: false, sink: 0 },
        2: { x: tx + g.r * 1.6, y: ty, vx: 0, vy: 0, in: false, sink: 0 },
      };
      strokes = { 1: 0, 2: 0 }; done = { 1: false, 2: false };
      turn = api.round % 2 === 0 ? 1 : 2; drag = null; endT = 0; botT = 0.9; moving = false;
      api.setTurn(turn); info();
    }
    function info() { api.setInfo(1, strokes[1]); api.setInfo(2, strokes[2]); }

    /* one physics step for a ball; returns true if it dropped in the cup */
    function step(b, g, h) {
      b.x += b.vx * h; b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy);
      const dec = g.ch * 0.42 * h;
      if (sp <= dec) { b.vx = 0; b.vy = 0; } else { b.vx -= b.vx / sp * dec; b.vy -= b.vy / sp * dec; }
      const r = g.r;
      // outer walls
      if (b.x < g.x0 + r) { b.x = g.x0 + r; b.vx = Math.abs(b.vx) * 0.8; }
      if (b.x > g.x0 + g.cw - r) { b.x = g.x0 + g.cw - r; b.vx = -Math.abs(b.vx) * 0.8; }
      if (b.y < g.y0 + r) { b.y = g.y0 + r; b.vy = Math.abs(b.vy) * 0.8; }
      if (b.y > g.y0 + g.ch - r) { b.y = g.y0 + g.ch - r; b.vy = -Math.abs(b.vy) * 0.8; }
      // blocks
      for (const [wx, wy, ww, wh] of hole.walls) {
        const ax = g.x0 + wx * g.cw, ay = g.y0 + wy * g.ch, bw = ww * g.cw, bh = wh * g.ch;
        const nx = U.clamp(b.x, ax, ax + bw), ny = U.clamp(b.y, ay, ay + bh);
        const dx = b.x - nx, dy = b.y - ny, dl = Math.hypot(dx, dy);
        if (dl < r) {
          let ux, uy;
          if (dl > 0.0001) { ux = dx / dl; uy = dy / dl; }
          else { const l = b.x - ax, rr = ax + bw - b.x, t = b.y - ay, bb = ay + bh - b.y, m = Math.min(l, rr, t, bb); ux = m === l ? -1 : m === rr ? 1 : 0; uy = m === t ? -1 : m === bb ? 1 : 0; }
          b.x = nx + ux * r; b.y = ny + uy * r;
          const vn = b.vx * ux + b.vy * uy;
          if (vn < 0) { b.vx -= 1.8 * vn * ux; b.vy -= 1.8 * vn * uy; }
        }
      }
      for (const [bx, by, br] of hole.bumps) {
        const cx = g.x0 + bx * g.cw, cy = g.y0 + by * g.ch, R = br * g.cw;
        const dx = b.x - cx, dy = b.y - cy, dl = Math.hypot(dx, dy);
        if (dl < R + r && dl > 0) {
          const ux = dx / dl, uy = dy / dl; b.x = cx + ux * (R + r); b.y = cy + uy * (R + r);
          const vn = b.vx * ux + b.vy * uy; if (vn < 0) { b.vx -= 2.0 * vn * ux; b.vy -= 2.0 * vn * uy; }
        }
      }
      // cup
      const [hx, hy] = P(g, hole.cup[0], hole.cup[1]);
      const cd = U.dist(b.x, b.y, hx, hy), hr = r * 1.8;
      if (cd < hr) {
        if (Math.hypot(b.vx, b.vy) < g.ch * 0.95) return true;
        // too fast: the cup's edge pulls it a little
        b.vx += (hx - b.x) * 8 * h; b.vy += (hy - b.y) * 8 * h;
      }
      return false;
    }

    function simulate(x, y, vx, vy, g) {
      const b = { x, y, vx, vy };
      for (let i = 0; i < 900; i++) {
        if (step(b, g, 1 / 120)) return { holed: true, x: b.x, y: b.y };
        if (!b.vx && !b.vy) break;
      }
      return { holed: false, x: b.x, y: b.y };
    }

    function shoot(s, vx, vy) {
      const g = geo(), b = balls[s];
      const sp = Math.hypot(vx, vy), mx = g.ch * 1.9;
      if (sp > mx) { vx *= mx / sp; vy *= mx / sp; }
      b.vx = vx; b.vy = vy; strokes[s]++; moving = true; info();
      api.sfx('hit'); api.buzz(10); api.setTurn(0);
    }

    function botShot() {
      const g = geo(), b = balls[2];
      const [hx, hy] = P(g, hole.cup[0], hole.cup[1]);
      let best = null;
      const base = Math.atan2(hy - b.y, hx - b.x);
      const tries = [60, 120, 220][api.diff];
      for (let i = 0; i < tries; i++) {
        const a = i < tries * 0.4 ? base + U.rand(-0.5, 0.5) : U.rand(0, Math.PI * 2);
        const sp = g.ch * U.rand(0.25, 1.9);
        const r = simulate(b.x, b.y, Math.cos(a) * sp, Math.sin(a) * sp, g);
        const score = r.holed ? -1000 + sp * 0.0001 : U.dist(r.x, r.y, hx, hy);
        if (!best || score < best.score) best = { score, a, sp };
      }
      const noise = [0.12, 0.05, 0.015][api.diff];
      const a = best.a + U.rand(-noise, noise), sp = best.sp * (1 + U.rand(-noise, noise));
      shoot(2, Math.cos(a) * sp, Math.sin(a) * sp);
    }

    function nextTurn() {
      for (const s of [1, 2]) if (!done[s] && strokes[s] >= MAX) { done[s] = true; strokes[s] = MAX + 1; info(); }
      if (done[1] && done[2]) {
        result = strokes[1] < strokes[2] ? 1 : strokes[2] < strokes[1] ? 2 : 0;
        endT = 0.6; return;
      }
      const o = turn === 1 ? 2 : 1;
      turn = done[o] ? turn : o;
      if (done[turn]) turn = o;
      botT = U.rand(0.7, 1.1);
      api.setTurn(turn);
    }

    function update(dt) {
      const g = geo();
      for (const s of [1, 2]) if (balls[s].in) balls[s].sink = Math.min(1, balls[s].sink + dt * 4);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, `${strokes[1]} : ${strokes[2]} strokes`); } return; }
      if (moving) {
        const b = balls[turn];
        const n = 4;
        for (let i = 0; i < n; i++) {
          if (step(b, g, dt / n)) {
            b.in = true; b.vx = b.vy = 0; done[turn] = true;
            const [hx, hy] = P(g, hole.cup[0], hole.cup[1]); b.x = hx; b.y = hy;
            api.sfx('score'); api.burst(hx, hy, TP.color(turn), 18, 1); api.buzz(25);
            break;
          }
        }
        if (!b.vx && !b.vy) { moving = false; nextTurn(); }
        return;
      }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botT = 99; botShot(); } }
    }

    function onDown(p) {
      if (moving || endT || (api.bot && turn === 2)) return;
      drag = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y };
    }
    function onMove(p) { if (drag && drag.id === p.id) { drag.x = p.x; drag.y = p.y; } }
    function onUp(p) {
      if (!drag || drag.id !== p.id) return;
      const g = geo(), dx = drag.x0 - p.x, dy = drag.y0 - p.y;
      drag = null;
      if (Math.hypot(dx, dy) < 12) return;
      shoot(turn, dx * 5.2 * (g.ch / 600), dy * 5.2 * (g.ch / 600));
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      // park around the course: grass, trees, flowers
      c.fillStyle = '#3f9e4d'; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (let i = -H; i < W; i += 36) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 18, 0); c.lineTo(i + 18 + H, H); c.lineTo(i + H, H); c.fill(); }
      if (!hole) return;
      if (!deco || deco.W !== W || deco.H !== H) {
        deco = { W, H, items: [] };
        let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 70; i++) {
          const x = rnd() * W, y = rnd() * H;
          if (x > g.x0 - 18 && x < g.x0 + g.cw + 18 && y > g.y0 - 18 && y < g.y0 + g.ch + 18) continue;
          deco.items.push({ x, y, k: rnd() < 0.3 ? 'tree' : 'flower', r: 6 + rnd() * 10, c: ['#ffd23f', '#ff8fb1', '#fff', '#b08cff'][Math.floor(rnd() * 4)] });
        }
      }
      for (const it of deco.items) {
        if (it.k === 'tree') {
          U.circle(c, it.x + 4, it.y + 5, it.r * 1.6, 'rgba(0,0,0,.18)');
          U.disc(c, it.x, it.y, it.r * 1.6, '#2f8a3e', lw * 0.7);
          U.circle(c, it.x - it.r * 0.4, it.y - it.r * 0.5, it.r * 0.8, '#4fb35c');
        } else {
          for (let j = 0; j < 5; j++) U.circle(c, it.x + Math.cos(j * 1.256) * 3.5, it.y + Math.sin(j * 1.256) * 3.5, 2.8, it.c);
          U.circle(c, it.x, it.y, 2.2, '#ffb340');
        }
      }
      // course with a raised wooden rail
      const rr = g.cw * 0.06, rail = lw * 2.6;
      U.box(c, g.x0 - rail, g.y0 - rail + lw * 3, g.cw + rail * 2, g.ch + rail * 2, rr, 'rgba(0,0,0,.3)', 0);
      U.box(c, g.x0 - rail, g.y0 - rail, g.cw + rail * 2, g.ch + rail * 2, rr, '#b8763a', lw);
      U.box(c, g.x0 - rail + lw, g.y0 - rail + lw, g.cw + rail * 2 - lw * 2, lw * 1.2, lw, 'rgba(255,255,255,.3)', 0);
      U.box(c, g.x0, g.y0, g.cw, g.ch, g.cw * 0.05, '#6fd47c', lw * 0.6);
      c.save(); U.rr(c, g.x0, g.y0, g.cw, g.ch, g.cw * 0.05); c.clip();
      const cs = g.cw / 6;
      for (let y = 0; y * cs < g.ch; y++) for (let x = 0; x < 6; x++) if ((x + y) % 2) { c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(g.x0 + x * cs, g.y0 + y * cs, cs, cs); }
      const vg = c.createRadialGradient(g.x0 + g.cw / 2, g.y0 + g.ch / 2, g.cw * 0.2, g.x0 + g.cw / 2, g.y0 + g.ch / 2, g.ch * 0.7);
      vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(0,60,10,.18)'); c.fillStyle = vg; c.fillRect(g.x0, g.y0, g.cw, g.ch);
      // inner shadow under the rail
      c.lineWidth = lw * 2; c.strokeStyle = 'rgba(0,50,10,.25)'; c.beginPath(); U.rr(c, g.x0 + lw, g.y0 + lw, g.cw - lw * 2, g.ch - lw * 2, g.cw * 0.05); c.stroke();
      c.restore();
      for (const [wx, wy, ww, wh] of hole.walls) {
        const [ax, ay] = P(g, wx, wy), bw = ww * g.cw, bh = wh * g.ch;
        U.box(c, ax + 2, ay + lw * 2, bw, bh, 6, 'rgba(0,0,0,.25)', 0);
        U.box(c, ax, ay, bw, bh, 6, '#a8b0c2', lw);
        c.save(); U.rr(c, ax, ay, bw, bh, 6); c.clip();
        c.strokeStyle = 'rgba(60,70,90,.3)'; c.lineWidth = 1.5;
        const st = Math.max(10, Math.min(bw, bh));
        if (bw >= bh) for (let x = ax + st, i = 0; x < ax + bw; x += st, i++) { c.beginPath(); c.moveTo(x, ay); c.lineTo(x, ay + bh); c.stroke(); }
        else for (let y = ay + st; y < ay + bh; y += st) { c.beginPath(); c.moveTo(ax, y); c.lineTo(ax + bw, y); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(ax, ay, bw, Math.min(4, bh * 0.3));
        c.restore();
      }
      for (const [bx, by, br] of hole.bumps) {
        const [cx, cy] = P(g, bx, by), R = br * g.cw;
        U.circle(c, cx + 2, cy + lw * 2, R, 'rgba(0,0,0,.25)');
        U.disc(c, cx, cy, R, '#ff8a3d', lw);
        U.ring(c, cx, cy, R * 0.72, R * 0.14, '#ffd23f');
        U.disc(c, cx, cy, R * 0.38, '#fff6d8', lw * 0.6);
        U.circle(c, cx - R * 0.35, cy - R * 0.4, R * 0.15, 'rgba(255,255,255,.6)');
      }
      // tee + cup
      const [tx, ty] = P(g, hole.tee[0], hole.tee[1]);
      U.box(c, tx - g.r * 3.6, ty - g.r * 1.6, g.r * 7.2, g.r * 3.2, g.r, 'rgba(255,255,255,.25)', 0);
      const [hx, hy] = P(g, hole.cup[0], hole.cup[1]);
      U.disc(c, hx, hy, g.r * 2.4, 'rgba(255,255,255,.35)', 0);
      U.disc(c, hx, hy, g.r * 1.8, '#1b2a1e', lw * 0.8);
      U.circle(c, hx, hy + g.r * 0.4, g.r * 1.35, '#0d1710');
      const fw = Math.sin(performance.now() / 260) * g.r * 0.5;
      U.line(c, hx, hy, hx, hy - g.r * 6.5, lw * 0.9, TP.INK);
      c.beginPath(); c.moveTo(hx, hy - g.r * 6.5); c.quadraticCurveTo(hx + g.r * 1.8, hy - g.r * 6.3 + fw, hx + g.r * 3.4, hy - g.r * 5.6 + fw * 0.6); c.quadraticCurveTo(hx + g.r * 1.6, hy - g.r * 5 - fw * 0.4, hx, hy - g.r * 4.4); c.closePath(); U.ink(c, '#ff5d73', lw * 0.8);
      U.text(c, `HOLE ${api.round % HOLES.length + 1}`, g.x0 + g.cw / 2, g.y0 + g.ch + lw * 2 + 22, 13, 'rgba(255,255,255,.75)');
      // aim
      if (drag && !moving) {
        const b = balls[turn], dx = drag.x0 - drag.x, dy = drag.y0 - drag.y, l = Math.hypot(dx, dy);
        if (l > 8) {
          const pw = Math.min(1, l / (g.ch * 0.33)), ux = dx / l, uy = dy / l, len = g.ch * 0.08 + pw * g.ch * 0.25;
          c.setLineDash([6, 8]); U.line(c, b.x, b.y, b.x + ux * len, b.y + uy * len, lw * 1.3, '#fff'); c.setLineDash([]);
          const col = pw < 0.5 ? '#34d17a' : pw < 0.85 ? '#ffd23f' : '#ff5d73';
          U.disc(c, b.x + ux * len, b.y + uy * len, g.r * 0.8, col, lw * 0.7);
        }
      }
      // balls
      for (const s of [1, 2]) {
        const b = balls[s];
        if (b.in && b.sink >= 1) continue;
        const sc = 1 - b.sink * 0.7;
        TP.trailOf(b, 0.18).draw(c, b.x, b.y, g.r * sc, '#ffffff', 0.5);
        U.circle(c, b.x, b.y + lw, g.r * sc, 'rgba(0,0,0,.2)');
        U.disc(c, b.x, b.y, g.r * sc, '#fff', lw * 0.7);
        U.ring(c, b.x, b.y, g.r * sc * 0.62, g.r * sc * 0.32, TP.color(s));
        U.circle(c, b.x - g.r * sc * 0.35, b.y - g.r * sc * 0.4, g.r * sc * 0.22, 'rgba(255,255,255,.9)');
        { const R = g.r * sc, dx = hx - b.x, dy = hy - b.y, l = Math.hypot(dx, dy) || 1; for (const e of [-1, 1]) { U.disc(c, b.x + e * R * 0.52, b.y - R * 0.25, R * 0.42, '#fff', 1.4); U.circle(c, b.x + e * R * 0.52 + dx / l * R * 0.16, b.y - R * 0.25 + dy / l * R * 0.16, R * 0.2, TP.INK); } }
        if (turn === s && !moving && !endT && !b.in) U.ring(c, b.x, b.y, g.r * (1.8 + Math.sin(performance.now() / 180) * 0.2), lw * 0.7, '#fff');
      }
    }

    let deco = null;
    return { reset, update, draw, onDown, onMove, onUp };
  },
});
