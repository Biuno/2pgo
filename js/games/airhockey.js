TP.register({
  id: 'hockey', name: 'Air Hockey', color: '#8c6cf0', target: 5, realtime: true, hud: 'field',
  how: 'Drag your striker into the puck',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    U.box(c, w * 0.18, h * 0.08, w * 0.64, h * 0.84, 26, '#f3f1ff');
    U.line(c, w * 0.2, h / 2, w * 0.8, h / 2, 5, '#d9d2ff', 'butt');
    U.ring(c, w / 2, h / 2, h * 0.11, 5, '#d9d2ff');
    U.box(c, w * 0.36, h * 0.06, w * 0.28, h * 0.04, 6, TP.P2, 4);
    U.box(c, w * 0.36, h * 0.9, w * 0.28, h * 0.04, 6, TP.P1, 4);
    const mallet = (x, y, p) => { U.disc(c, x, y, h * 0.1, TP.color(p)); U.disc(c, x, y, h * 0.05, TP.light(p), 4); };
    mallet(w * 0.4, h * 0.26, 2); mallet(w * 0.6, h * 0.74, 1);
    U.disc(c, w * 0.53, h * 0.56, h * 0.055, '#2a2f45');
  },
  create(api) {
    const U = TP.util;
    const m = { 1: {}, 2: {} };
    let puck, serveTo = 0, botTimer = 0, botTgt = { x: 0, y: 0 }, aimOff = 0, flashGoal = 0;

    const dims = () => {
      const W = api.W, H = api.H;
      const pad = Math.max(8, W * 0.03);
      const rw = Math.min(W - pad * 2, H * 0.72), x0 = (W - rw) / 2, x1 = x0 + rw;
      const y0 = api.inset.t + pad, y1 = H - api.inset.b - pad;
      return { W, H, x0, x1, y0, y1, rw, cx: W / 2, cy: (y0 + y1) / 2, R: rw * 0.088, r: rw * 0.056, gw: rw * 0.42 };
    };

    function reset() {
      const d = dims();
      m[1] = { x: d.cx, y: d.y1 - (d.y1 - d.y0) * 0.14, vx: 0, vy: 0 };
      m[2] = { x: d.cx, y: d.y0 + (d.y1 - d.y0) * 0.14, vx: 0, vy: 0 };
      const off = serveTo === 1 ? 1 : serveTo === 2 ? -1 : 0;
      puck = { x: d.cx, y: d.cy + off * (d.y1 - d.y0) * 0.13, vx: 0, vy: 0 };
      botTgt = { x: m[2].x, y: m[2].y };
    }

    function clampMallet(s, x, y, d) {
      x = U.clamp(x, d.x0 + d.R, d.x1 - d.R);
      y = s === 1 ? U.clamp(y, d.cy + d.R, d.y1 - d.R) : U.clamp(y, d.y0 + d.R, d.cy - d.R);
      return [x, y];
    }

    function stepMallet(s, tx, ty, maxSp, h, d) {
      const mm = m[s];
      [tx, ty] = clampMallet(s, tx, ty, d);
      let dx = tx - mm.x, dy = ty - mm.y;
      const dl = Math.hypot(dx, dy), mx = maxSp * h;
      if (dl > mx) { dx *= mx / dl; dy *= mx / dl; }
      mm.vx = dx / h; mm.vy = dy / h; mm.x += dx; mm.y += dy;
    }

    function collide(mm, d) {
      const dx = puck.x - mm.x, dy = puck.y - mm.y, dl = Math.hypot(dx, dy), min = d.R + d.r;
      if (dl < min && dl > 0.0001) {
        const nx = dx / dl, ny = dy / dl;
        puck.x = mm.x + nx * min; puck.y = mm.y + ny * min;
        const vn = (puck.vx - mm.vx) * nx + (puck.vy - mm.vy) * ny;
        if (vn < 0) {
          puck.vx -= 1.85 * vn * nx; puck.vy -= 1.85 * vn * ny;
          if (-vn > d.H * 0.15) { api.sfx('hit'); api.buzz(8); api.burst(puck.x - nx * d.r, puck.y - ny * d.r, '#fff', 6, 0.6, 0.8); }
          if (-vn > d.H * 1.2) { api.shake(4); api.ripple(puck.x, puck.y, '#fff', d.r * 3); }
        }
      }
    }

    function botTarget(d) {
      const mm = m[2], reach = d.R + d.r;
      const inHalf = puck.y < d.cy + d.r;
      if (inHalf && puck.y > mm.y - d.R * 0.2) {
        const gx = d.cx + aimOff * d.gw * 0.35, gy = d.y1;
        const ax = gx - puck.x, ay = gy - puck.y, al = Math.hypot(ax, ay) || 1;
        let tx = puck.x - (ax / al) * reach * 0.9, ty = puck.y - (ay / al) * reach * 0.9;
        if (U.dist(mm.x, mm.y, tx, ty) < d.R * 0.7) { tx = puck.x + (ax / al) * d.R * 1.5; ty = puck.y + (ay / al) * d.R * 1.5; }
        return { x: tx, y: ty };
      }
      if (inHalf) return { x: puck.x + (puck.x < d.cx ? 1 : -1) * reach * 1.3, y: puck.y - reach * 1.2 };
      const hy = d.y0 + (d.y1 - d.y0) * 0.1;
      return { x: U.lerp(d.cx, puck.x, (0.5 + 0.15 * api.diff) * 0.7), y: hy + (puck.vy < 0 ? 0 : d.R * 0.8) };
    }

    function update(dt) {
      const d = dims(), k = api.keys;
      flashGoal = Math.max(0, flashGoal - dt);
      const targets = {};
      for (const s of [1, 2]) {
        if (s === 2 && api.bot) {
          botTimer -= dt;
          if (botTimer <= 0) { botTgt = botTarget(d); botTimer = [0.22, 0.1, 0.03][api.diff]; if (Math.random() < 0.02) aimOff = U.rand(-1, 1); }
          targets[2] = { ...botTgt, sp: [0.85, 1.5, 2.4][api.diff] * d.H };
          continue;
        }
        let p = null;
        for (const q of api.pointers.values()) if (q.side === s) p = q;
        if (p) { targets[s] = { x: p.x, y: p.y - (s === 1 ? 1 : -1) * Math.min(18, d.R * 0.3), sp: d.H * 4 }; continue; }
        const up = s === 1 ? k.has('ArrowUp') || (api.bot && k.has('w')) : k.has('w');
        const dn = s === 1 ? k.has('ArrowDown') || (api.bot && k.has('s')) : k.has('s');
        const lf = s === 1 ? k.has('ArrowLeft') || (api.bot && k.has('a')) : k.has('a');
        const rt = s === 1 ? k.has('ArrowRight') || (api.bot && k.has('d')) : k.has('d');
        const vx = (rt ? 1 : 0) - (lf ? 1 : 0), vy = (dn ? 1 : 0) - (up ? 1 : 0);
        targets[s] = { x: m[s].x + vx * d.H, y: m[s].y + vy * d.H, sp: (vx || vy) ? d.H * 1.2 : 0 };
      }

      const N = 8, h = dt / N, maxP = d.H * 2.4;
      for (let i = 0; i < N; i++) {
        for (const s of [1, 2]) {
          const t = targets[s];
          if (t.sp > 0) stepMallet(s, t.x, t.y, t.sp, h, d); else { m[s].vx = 0; m[s].vy = 0; }
        }
        puck.x += puck.vx * h; puck.y += puck.vy * h;
        collide(m[1], d); collide(m[2], d);
        const sp = Math.hypot(puck.vx, puck.vy);
        if (sp > maxP) { puck.vx *= maxP / sp; puck.vy *= maxP / sp; }
        const f = Math.exp(-0.45 * h); puck.vx *= f; puck.vy *= f;

        if (puck.x < d.x0 + d.r) { puck.x = d.x0 + d.r; puck.vx = Math.abs(puck.vx) * 0.9; api.sfx('wall'); }
        if (puck.x > d.x1 - d.r) { puck.x = d.x1 - d.r; puck.vx = -Math.abs(puck.vx) * 0.9; api.sfx('wall'); }
        const inGoal = Math.abs(puck.x - d.cx) < d.gw / 2 - d.r * 0.4;
        if (puck.y < d.y0 + d.r && !inGoal) { puck.y = d.y0 + d.r; puck.vy = Math.abs(puck.vy) * 0.9; api.sfx('wall'); }
        if (puck.y > d.y1 - d.r && !inGoal) { puck.y = d.y1 - d.r; puck.vy = -Math.abs(puck.vy) * 0.9; api.sfx('wall'); }
        if (puck.y < d.y0 - d.r) { serveTo = 2; api.shake(10); api.burst(puck.x, d.y0, TP.P1, 22, 1.3); api.point(1); return; }
        if (puck.y > d.y1 + d.r) { serveTo = 1; api.shake(10); api.burst(puck.x, d.y1, TP.P2, 22, 1.3); api.point(2); return; }
      }
    }

    let holes = null;
    function draw(c) {
      const d = dims(), lw = TP.lw, W = d.W, H = d.H, t = performance.now() / 1000;
      // arcade room: dark purple with a soft glow behind the table
      const bg = c.createRadialGradient(d.cx, d.cy, 10, d.cx, d.cy, Math.max(W, H) * 0.7);
      bg.addColorStop(0, '#4b2c9e'); bg.addColorStop(1, '#170d3a');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.08);
      const rh = d.y1 - d.y0, rad = d.rw * 0.12, rim = Math.max(8, d.rw * 0.035);
      // cabinet rim with neon edges
      U.box(c, d.x0 - rim, d.y0 - rim + lw * 3, d.rw + rim * 2, rh + rim * 2, rad + rim, 'rgba(0,0,0,.45)', 0);
      U.box(c, d.x0 - rim, d.y0 - rim, d.rw + rim * 2, rh + rim * 2, rad + rim, '#2a2f45', lw);
      for (const [y0, y1, col] of [[d.y0 - rim, d.cy, TP.P2], [d.cy, d.y1 + rim, TP.P1]]) {
        c.save(); c.beginPath(); c.rect(0, y0, W, y1 - y0); c.clip();
        c.beginPath(); U.rr(c, d.x0 - rim * 0.5, d.y0 - rim * 0.5, d.rw + rim, rh + rim, rad + rim * 0.5);
        c.lineWidth = rim * 0.5; c.strokeStyle = col + '55'; c.stroke(); c.lineWidth = rim * 0.22; c.strokeStyle = col; c.stroke();
        c.restore();
      }
      // playing surface
      const ice = c.createLinearGradient(d.x0, d.y0, d.x1, d.y1);
      ice.addColorStop(0, '#ffffff'); ice.addColorStop(0.5, '#eef0ff'); ice.addColorStop(1, '#ffffff');
      U.box(c, d.x0, d.y0, d.rw, rh, rad, ice, lw * 0.8);
      c.save(); U.rr(c, d.x0, d.y0, d.rw, rh, rad); c.clip();
      // air holes
      const hs = Math.max(14, d.rw / 16);
      c.fillStyle = 'rgba(80,70,160,.13)';
      for (let y = d.y0 + hs / 2; y < d.y1; y += hs) for (let x = d.x0 + hs / 2; x < d.x1; x += hs) { c.beginPath(); c.arc(x, y, 1.3, 0, 7); c.fill(); }
      // sheen
      c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(d.x0, d.y0 + rh * 0.15); c.lineTo(d.x0 + d.rw * 0.35, d.y0); c.lineTo(d.x0 + d.rw * 0.5, d.y0); c.lineTo(d.x0, d.y0 + rh * 0.3); c.fill();
      // markings
      U.line(c, d.x0, d.cy, d.x1, d.cy, lw * 1.6, '#b9a8ff', 'butt');
      U.ring(c, d.cx, d.cy, d.rw * 0.17, lw * 1.4, '#b9a8ff');
      U.circle(c, d.cx, d.cy, lw * 2, '#8c6cf0');
      U.line(c, d.x0, d.y0 + rh * 0.2, d.x1, d.y0 + rh * 0.2, lw * 0.8, TP.P2 + '44', 'butt');
      U.line(c, d.x0, d.y1 - rh * 0.2, d.x1, d.y1 - rh * 0.2, lw * 0.8, TP.P1 + '44', 'butt');
      U.fieldScore(c, api, d.cx, d.cy - rh * 0.25, d.cy + rh * 0.25, d.rw * 0.42, 'rgba(140,108,240,.12)');
      c.beginPath(); c.arc(d.cx, d.y0, d.gw * 0.62, 0, Math.PI); c.fillStyle = TP.P2 + '18'; c.fill(); c.lineWidth = lw * 1.4; c.strokeStyle = TP.P2 + '88'; c.stroke();
      c.beginPath(); c.arc(d.cx, d.y1, d.gw * 0.62, Math.PI, Math.PI * 2); c.fillStyle = TP.P1 + '18'; c.fill(); c.strokeStyle = TP.P1 + '88'; c.stroke();
      c.restore();
      // goal slots glow
      for (const [y, col] of [[d.y0, TP.P2], [d.y1, TP.P1]]) {
        U.box(c, d.cx - d.gw / 2 - 4, y - lw * 2.5, d.gw + 8, lw * 5, lw * 2.5, col + '44', 0);
        U.box(c, d.cx - d.gw / 2, y - lw * 1.5, d.gw, lw * 3, lw * 1.5, '#12142a', lw * 0.8);
        U.line(c, d.cx - d.gw / 2 + lw * 2, y, d.cx + d.gw / 2 - lw * 2, y, lw, col, 'round');
      }

      if (!puck) return;
      const sp = Math.hypot(puck.vx || 0, puck.vy || 0), hot = U.clamp(sp / (d.rw * 3), 0, 1);
      TP.trailOf(puck, 0.16).draw(c, puck.x, puck.y, d.r, hot > 0.5 ? '#ffb340' : '#8c6cf0', 0.55);
      if (hot > 0.3) U.circle(c, puck.x, puck.y, d.r * (1.5 + hot * 0.5), `rgba(255,180,64,${(hot - 0.3) * 0.5})`);
      U.circle(c, puck.x, puck.y + lw * 1.8, d.r, 'rgba(40,20,90,.22)');
      U.disc(c, puck.x, puck.y, d.r, '#2a2f45');
      U.ring(c, puck.x, puck.y, d.r * 0.62, lw * 0.7, hot > 0.4 ? '#ffd23f' : 'rgba(255,255,255,.3)');
      U.circle(c, puck.x - d.r * 0.3, puck.y - d.r * 0.35, d.r * 0.18, 'rgba(255,255,255,.35)');
      for (const s of [1, 2]) {
        const mm = m[s], R = d.R, col = TP.color(s);
        c.save(); c.globalAlpha = 0.25; c.beginPath(); c.ellipse(mm.x + lw, mm.y + lw * 2.5, R * 1.05, R, 0, 0, 7); c.fillStyle = '#1a0d40'; c.fill(); c.restore();
        // base ring, then a raised knob
        U.disc(c, mm.x, mm.y, R, col, lw);
        U.ring(c, mm.x, mm.y, R * 0.82, R * 0.1, 'rgba(255,255,255,.18)');
        U.disc(c, mm.x, mm.y - R * 0.06, R * 0.55, TP.dark(s), lw * 0.8);
        const kg = c.createRadialGradient(mm.x - R * 0.15, mm.y - R * 0.25, R * 0.05, mm.x, mm.y - R * 0.1, R * 0.45);
        kg.addColorStop(0, '#fff'); kg.addColorStop(0.35, TP.light(s)); kg.addColorStop(1, col);
        U.disc(c, mm.x, mm.y - R * 0.14, R * 0.42, kg, lw * 0.7);
      }
    }

    return { reset, update, draw };
  },
});
