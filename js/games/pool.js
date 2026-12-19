TP.register({
  id: 'pool', name: 'Pool', color: '#8a5a32', target: 1, realtime: false, pointDelay: 1.8,
  how: 'Pull back and release to shoot. Pot your colour, then the 8.',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.16, h * 0.06, w * 0.68, h * 0.88, 18, '#5e3a1e');
    U.box(c, w * 0.22, h * 0.11, w * 0.56, h * 0.78, 8, '#1f8a5b', 3);
    for (const [x, y] of [[0.22, 0.11], [0.78, 0.11], [0.22, 0.5], [0.78, 0.5], [0.22, 0.89], [0.78, 0.89]]) U.circle(c, w * x, h * y, 10, TP.INK);
    const rack = [[0.5, 0.36, 1], [0.44, 0.27, 2], [0.56, 0.27, 8], [0.38, 0.18, 1], [0.5, 0.18, 2], [0.62, 0.18, 1]];
    for (const [x, y, k] of rack) U.disc(c, w * x, h * y, 13, k === 8 ? '#1b1f2e' : TP.color(k), 4);
    U.disc(c, w * 0.5, h * 0.72, 13, '#fff', 4);
    U.line(c, w * 0.5, h * 0.78, w * 0.56, h * 0.98, 9, '#c98a4b');
  },
  create(api) {
    const U = TP.util;
    let balls, turn, moving, drag, shot, endT, result, botT, msg, msgT, firstShot;

    const geo = () => {
      const W = api.W, H = api.H, avail = H - api.inset.t - api.inset.b - 130;
      const tw = Math.min(W * 0.84, avail / 1.9), th = tw * 1.9;
      const x0 = (W - tw) / 2, y0 = api.inset.t + 65 + (avail - th) / 2;
      const r = tw * 0.036;
      return { tw, th, x0, y0, r, rail: tw * 0.08, pr: r * 1.9,
        pockets: [[x0 - r * 0.3, y0 - r * 0.3], [x0 + tw + r * 0.3, y0 - r * 0.3], [x0 - r * 0.6, y0 + th / 2], [x0 + tw + r * 0.6, y0 + th / 2], [x0 - r * 0.3, y0 + th + r * 0.3], [x0 + tw + r * 0.3, y0 + th + r * 0.3]] };
    };
    const group = id => (id === 0 ? 0 : id === 8 ? 8 : id < 8 ? 1 : 2);

    function rack() {
      const g = geo(), list = [];
      list.push({ id: 0, x: g.x0 + g.tw / 2, y: g.y0 + g.th * 0.76, vx: 0, vy: 0, in: false });
      const ids = U.shuffle([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]);
      // keep corners mixed: back corners one of each colour
      const apex = { x: g.x0 + g.tw / 2, y: g.y0 + g.th * 0.3 }, dy = g.r * 1.75, dx = g.r * 1.02;
      let k = 0;
      for (let row = 0; row < 5; row++) {
        for (let i = 0; i <= row; i++) {
          const x = apex.x + (i * 2 - row) * dx, y = apex.y - row * dy;
          let id;
          if (row === 2 && i === 1) id = 8; else id = ids[k++];
          list.push({ id, x: x + U.rand(-0.3, 0.3), y, vx: 0, vy: 0, in: false });
        }
      }
      // make the back corners one blue and one red
      const back = list.filter(b => Math.abs(b.y - (apex.y - 4 * dy)) < 1);
      const L = back[0], R = back[back.length - 1];
      if (group(L.id) === group(R.id)) {
        const swap = list.find(b => b.id !== 8 && b.id !== 0 && group(b.id) !== group(L.id) && b !== L && b !== R);
        [swap.id, R.id] = [R.id, swap.id];
      }
      return list;
    }

    function reset() {
      balls = rack(); moving = false; drag = null; endT = 0; msg = ''; msgT = 0; firstShot = true;
      turn = api.round % 2 === 0 ? 1 : 2; botT = 1;
      api.setTurn(turn); info();
    }
    const potted = (list, p) => list.filter(b => b.in && group(b.id) === p).length;
    function info() { api.setInfo(1, potted(balls, 1)); api.setInfo(2, potted(balls, 2)); }

    /* physics on any ball list; returns events */
    function physStep(list, g, h, ev) {
      for (const b of list) {
        if (b.in) continue;
        b.x += b.vx * h; b.y += b.vy * h;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp) {
          const dec = (g.tw * 0.55 + sp * 0.35) * h;
          if (sp <= dec) { b.vx = 0; b.vy = 0; } else { b.vx -= b.vx / sp * dec; b.vy -= b.vy / sp * dec; }
        }
        for (const [px, py] of g.pockets) {
          if (U.dist(b.x, b.y, px, py) < g.pr) { b.in = true; b.vx = b.vy = 0; ev.pots.push(b.id); break; }
        }
        if (b.in) continue;
        if (b.x < g.x0 + g.r) { b.x = g.x0 + g.r; b.vx = Math.abs(b.vx) * 0.78; ev.cush++; }
        if (b.x > g.x0 + g.tw - g.r) { b.x = g.x0 + g.tw - g.r; b.vx = -Math.abs(b.vx) * 0.78; ev.cush++; }
        if (b.y < g.y0 + g.r) { b.y = g.y0 + g.r; b.vy = Math.abs(b.vy) * 0.78; ev.cush++; }
        if (b.y > g.y0 + g.th - g.r) { b.y = g.y0 + g.th - g.r; b.vy = -Math.abs(b.vy) * 0.78; ev.cush++; }
      }
      const n = list.length, d2 = (g.r * 2) ** 2;
      for (let i = 0; i < n; i++) {
        const a = list[i]; if (a.in) continue;
        for (let j = i + 1; j < n; j++) {
          const b = list[j]; if (b.in) continue;
          const dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy;
          if (dd < d2 && dd > 0) {
            const dl = Math.sqrt(dd), nx = dx / dl, ny = dy / dl, ov = (g.r * 2 - dl) / 2;
            a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
            const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (vn < 0) {
              const jv = -vn * 0.97;
              a.vx -= jv * nx; a.vy -= jv * ny; b.vx += jv * nx; b.vy += jv * ny;
              if (ev.first === null && (a.id === 0 || b.id === 0)) ev.first = a.id === 0 ? b.id : a.id;
              ev.hits.push(-vn);
            }
          }
        }
      }
    }
    const still = list => list.every(b => b.in || (!b.vx && !b.vy));

    function shoot(vx, vy) {
      const g = geo(), cue = balls[0];
      const sp = Math.hypot(vx, vy), mx = g.tw * 5;
      if (sp > mx) { vx *= mx / sp; vy *= mx / sp; }
      cue.vx = vx; cue.vy = vy; moving = true; drag = null;
      shot = { pots: [], first: null, cush: 0, hits: [] };
      api.sfx('hit'); api.buzz(12); api.setTurn(0);
      api.burst(cue.x, cue.y, '#fff', 6, 0.5, 0.7);
    }

    function cleared(p, list) { return list.filter(b => group(b.id) === p && !b.in).length === 0; }

    function resolve() {
      const g = geo(), me = turn, op = turn === 1 ? 2 : 1;
      const cueIn = shot.pots.includes(0), eightIn = shot.pots.includes(8);
      const mine = shot.pots.filter(id => group(id) === me).length;
      if (eightIn) {
        const ok = cleared(me, balls) && !cueIn;
        result = ok ? me : op; endT = 0.5;
        flash(ok ? 'EIGHT BALL!' : '8 POTTED TOO EARLY');
        return;
      }
      if (cueIn) {
        const cue = balls[0]; cue.in = false; cue.vx = cue.vy = 0; cue.x = g.x0 + g.tw / 2; cue.y = g.y0 + g.th * 0.76;
        while (balls.some(b => b !== cue && !b.in && U.dist(b.x, b.y, cue.x, cue.y) < g.r * 2.1)) cue.x += g.r * 2.2;
        flash('FOUL · CUE BALL'); turn = op;
      } else if (shot.first === null) { flash('NO HIT'); turn = op; }
      else if (mine === 0) turn = op;
      else flash(mine > 1 ? `+${mine} BALLS` : 'NICE POT');
      firstShot = false;
      botT = U.rand(0.8, 1.2);
      api.setTurn(turn); info();
    }
    function flash(t) { msg = t; msgT = 1.6; }

    /* ---------- bot ---------- */
    function evaluate(list, ev, me) {
      const op = me === 1 ? 2 : 1;
      let s = 0;
      if (ev.pots.includes(8)) s += (list.filter(b => group(b.id) === me && !b.in).length === 0 && !ev.pots.includes(0)) ? 500 : -500;
      if (ev.pots.includes(0)) s -= 40;
      if (ev.first === null) s -= 15;
      for (const id of ev.pots) { if (group(id) === me) s += 30; else if (group(id) === op) s -= 12; }
      return s;
    }
    function botShot() {
      const g = geo(), me = 2, cue = balls[0];
      const targets = balls.filter(b => !b.in && (cleared(me, balls) ? b.id === 8 : group(b.id) === me));
      const cands = [];
      for (const t of targets) for (const [px, py] of g.pockets) {
        const ax = px - t.x, ay = py - t.y, al = Math.hypot(ax, ay);
        const gx = t.x - ax / al * g.r * 2, gy = t.y - ay / al * g.r * 2;
        const sx = gx - cue.x, sy = gy - cue.y, sl = Math.hypot(sx, sy);
        const cut = Math.acos(U.clamp((sx * ax + sy * ay) / (sl * al), -1, 1));
        if (cut > 1.3) continue;
        cands.push({ a: Math.atan2(sy, sx), cut, dist: sl + al });
      }
      cands.sort((p, q) => p.cut - q.cut);
      const limit = [5, 10, 18][api.diff];
      const pick = cands.slice(0, limit);
      for (let i = 0; i < 6; i++) pick.push({ a: U.rand(0, Math.PI * 2) });
      let best = null;
      for (const cd of pick) for (const pw of [0.35, 0.6, 0.9]) {
        const list = balls.map(b => ({ ...b }));
        const sp = g.tw * 5 * pw;
        list[0].vx = Math.cos(cd.a) * sp; list[0].vy = Math.sin(cd.a) * sp;
        const ev = { pots: [], first: null, cush: 0, hits: [] };
        for (let k = 0; k < 600 && !still(list); k++) physStep(list, g, 1 / 120, ev);
        const sc = evaluate(list, ev, me) + U.rand(0, 1);
        if (!best || sc > best.sc) best = { sc, a: cd.a, sp };
      }
      const noise = [0.05, 0.02, 0.004][api.diff];
      const a = best.a + U.rand(-noise, noise);
      shoot(Math.cos(a) * best.sp * (1 + U.rand(-noise, noise)), Math.sin(a) * best.sp);
    }

    function update(dt) {
      msgT = Math.max(0, msgT - dt);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, msg); } return; }
      if (moving) {
        const g = geo(), n = 8;
        for (let i = 0; i < n; i++) physStep(balls, g, dt / n, shot);
        if (shot.hits.length) { const m = Math.max(...shot.hits); if (m > g.tw * 0.4) { api.sfx('hit'); if (m > g.tw * 2.5) api.shake(3); } shot.hits = []; }
        for (const id of shot.pots) if (!shot.seen?.includes(id)) {
          shot.seen = (shot.seen || []).concat(id);
          const b = balls.find(x => x.id === id);
          api.sfx(id === 0 ? 'bad' : 'place'); api.buzz(15);
          api.burst(b.x, b.y, id === 0 ? '#fff' : id === 8 ? '#1b1f2e' : TP.color(group(id)), 12, 0.8);
        }
        if (still(balls)) { moving = false; resolve(); }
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
      const g = geo(), dx = drag.x0 - p.x, dy = drag.y0 - p.y, l = Math.hypot(dx, dy);
      drag = null;
      if (l < 14) return;
      const pw = Math.min(1, l / (g.th * 0.3));
      shoot(dx / l * pw * g.tw * 5, dy / l * pw * g.tw * 5);
    }

    function rayHit(g, ux, uy) {
      const cue = balls[0]; let best = null;
      for (const b of balls) {
        if (b.in || b.id === 0) continue;
        const fx = b.x - cue.x, fy = b.y - cue.y, t = fx * ux + fy * uy;
        if (t <= 0) continue;
        const d2 = fx * fx + fy * fy - t * t, rr = (g.r * 2) ** 2;
        if (d2 > rr) continue;
        const tt = t - Math.sqrt(rr - d2);
        if (!best || tt < best.t) best = { t: tt, b };
      }
      return best;
    }

    function drawBall(c, b, g) {
      const lw = TP.lw * 0.75, r = g.r;
      U.circle(c, b.x + 1, b.y + lw * 1.4, r, 'rgba(0,0,0,.28)');
      if (b.id === 0) { U.disc(c, b.x, b.y, r, '#fbfbf5', lw); }
      else if (b.id === 8) { U.disc(c, b.x, b.y, r, '#1b1f2e', lw); U.circle(c, b.x, b.y, r * 0.48, '#fff'); U.text(c, '8', b.x, b.y, r * 0.7, TP.INK); }
      else {
        const p = group(b.id);
        U.disc(c, b.x, b.y, r, TP.color(p), lw);
        U.circle(c, b.x, b.y, r * 0.48, '#fff');
        U.text(c, String(b.id < 8 ? b.id : b.id - 8), b.x, b.y, r * 0.66, TP.INK);
      }
      U.circle(c, b.x - r * 0.35, b.y - r * 0.4, r * 0.2, 'rgba(255,255,255,.55)');
    }

    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      c.fillStyle = '#8a5a32'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      const rl = g.rail;
      U.box(c, g.x0 - rl, g.y0 - rl + lw * 2.5, g.tw + rl * 2, g.th + rl * 2, rl, 'rgba(0,0,0,.3)', 0);
      U.box(c, g.x0 - rl, g.y0 - rl, g.tw + rl * 2, g.th + rl * 2, rl, '#5e3a1e');
      U.box(c, g.x0 - rl * 0.35, g.y0 - rl * 0.35, g.tw + rl * 0.7, g.th + rl * 0.7, rl * 0.4, '#17734b', lw * 0.6);
      U.box(c, g.x0, g.y0, g.tw, g.th, 4, '#1f8a5b', 0);
      for (const [x, y] of [[0.25, 0], [0.75, 0], [0.25, 1], [0.75, 1]]) U.circle(c, g.x0 + g.tw * x, y ? g.y0 + g.th + rl * 0.68 : g.y0 - rl * 0.68, 2.5, '#e8d3a8');
      U.line(c, g.x0, g.y0 + g.th * 0.76, g.x0 + g.tw, g.y0 + g.th * 0.76, 1.5, 'rgba(255,255,255,.25)', 'butt');
      for (const [px, py] of g.pockets) U.disc(c, px, py, g.pr * 0.95, '#101318', lw * 0.6);
      if (!balls) return;
      const cue = balls[0];
      // aiming guide
      const aiming = drag && !moving;
      if (aiming) {
        const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y, l = Math.hypot(dx, dy);
        if (l > 6) {
          const ux = dx / l, uy = dy / l, pw = Math.min(1, l / (g.th * 0.3));
          const hit = rayHit(g, ux, uy);
          const len = hit ? hit.t : g.th;
          c.setLineDash([5, 7]); U.line(c, cue.x, cue.y, cue.x + ux * len, cue.y + uy * len, 2, 'rgba(255,255,255,.75)'); c.setLineDash([]);
          if (hit) {
            const gx = cue.x + ux * hit.t, gy = cue.y + uy * hit.t;
            U.ring(c, gx, gy, g.r, 2, 'rgba(255,255,255,.85)');
            const nx = hit.b.x - gx, ny = hit.b.y - gy, nl = Math.hypot(nx, ny) || 1;
            U.line(c, hit.b.x, hit.b.y, hit.b.x + nx / nl * g.r * 5, hit.b.y + ny / nl * g.r * 5, 2.5, 'rgba(255,255,255,.6)');
          }
          // cue stick
          const back = g.r * 1.6 + pw * g.r * 5, sl = g.th * 0.55;
          const sx = cue.x - ux * back, sy = cue.y - uy * back;
          U.line(c, sx, sy, sx - ux * sl, sy - uy * sl, g.r * 0.7 + lw * 2, TP.INK);
          U.line(c, sx, sy, sx - ux * sl, sy - uy * sl, g.r * 0.7, '#e2b77a');
          U.line(c, sx - ux * sl * 0.6, sy - uy * sl * 0.6, sx - ux * sl, sy - uy * sl, g.r * 0.7, '#5e3a1e', 'butt');
          U.line(c, sx, sy, sx - ux * g.r * 0.5, sy - uy * g.r * 0.5, g.r * 0.7, '#2b6cb0', 'butt');
          // power meter
          const mx = g.x0 + g.tw + g.rail * 0.5, my0 = g.y0 + g.th * 0.58, mh = g.th * 0.34;
          U.box(c, mx - 5, my0, 10, mh, 5, 'rgba(0,0,0,.35)', lw * 0.5);
          U.box(c, mx - 5, my0 + mh * (1 - pw), 10, mh * pw, 5, pw < 0.5 ? '#34d17a' : pw < 0.85 ? '#ffd23f' : '#ff5d73', lw * 0.5);
        }
      }
      for (const b of balls) if (!b.in) TP.trailOf(b, 0.12).draw(c, b.x, b.y, g.r, b.id === 0 ? '#ffffff' : b.id === 8 ? '#1b1f2e' : TP.color(group(b.id)), 0.45);
      for (const b of balls) if (!b.in) drawBall(c, b, g);
      // potted rows
      for (const p of [1, 2]) {
        const ids = balls.filter(b => b.in && group(b.id) === p).map(b => b.id);
        ids.forEach((id, i) => {
          const x = W / 2 + (i - 3) * g.r * 2.3, y = p === 1 ? g.y0 + g.th + g.rail + g.r * 2 : g.y0 - g.rail - g.r * 2;
          drawBall(c, { id, x, y }, g);
        });
      }
      if (!moving && !endT && !aiming && turn && !(api.bot && turn === 2)) {
        U.ring(c, cue.x, cue.y, g.r * (1.7 + Math.sin(performance.now() / 180) * 0.2), 2, TP.color(turn));
        if (firstShot) {
          const fs = U.clamp(g.tw * 0.04, 11, 14);
          U.pill(c, 'DRAG BACK, RELEASE TO SHOOT', W / 2, g.y0 + g.th * 0.88, fs, TP.INK, '#fff', turn === 2 && api.pvp);
        }
      }
      if (msgT > 0) {
        c.save(); c.globalAlpha = Math.min(1, msgT * 3);
        U.pill(c, msg, W / 2, g.y0 + g.th / 2, U.clamp(g.tw * 0.05, 12, 17), TP.INK, '#fff', turn === 2 && api.pvp);
        c.restore();
      }
    }

    return { reset, update, draw, onDown, onMove, onUp, _s: () => ({ balls, turn, moving, shot }) };
  },
});
