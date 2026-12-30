TP.register({
  id: 'sumo', name: 'Sumo Push', color: '#ffb340', target: 3, realtime: true, pointDelay: 1.5,
  how: 'You spin. Tap to dash. Push them out!',
  keys: 'Blue Space / ↑  ·  Red W',
  icon(c, w, h) {
    const U = TP.util;
    U.disc(c, w / 2, h / 2, h * 0.43, '#c9853f');
    U.disc(c, w / 2, h / 2, h * 0.36, '#f7e2b8');
    const guy = (x, y, p, a) => {
      U.disc(c, x, y, h * 0.12, TP.color(p));
      for (const e of [-1, 1]) {
        const ex = x + Math.cos(a) * h * 0.05 - Math.sin(a) * e * h * 0.04, ey = y + Math.sin(a) * h * 0.05 + Math.cos(a) * e * h * 0.04;
        U.disc(c, ex, ey, h * 0.03, '#fff', 3); U.circle(c, ex + Math.cos(a) * 3, ey + Math.sin(a) * 3, h * 0.013, TP.INK);
      }
    };
    guy(w * 0.4, h * 0.6, 1, -0.8); guy(w * 0.6, h * 0.4, 2, 2.35);
  },
  create(api) {
    const U = TP.util;
    let pl, botT = 0, hint = true, done = false;
    const W_SPIN = 2.9, FRICTION = 2.1;

    const dims = () => {
      const W = api.W, H = api.H, R = Math.min(W * 0.4, H * 0.36);
      return { W, H, cx: W / 2, cy: H / 2, R, r: R * 0.17 };
    };

    function reset() {
      const d = dims();
      pl = {
        1: { x: d.cx, y: d.cy + d.R * 0.45, vx: 0, vy: 0, a: -Math.PI / 2, cd: 0, out: 0, squash: 0 },
        2: { x: d.cx, y: d.cy - d.R * 0.45, vx: 0, vy: 0, a: Math.PI / 2, cd: 0, out: 0, squash: 0 },
      };
      done = false; botT = 0.6;
      if (api.round > 0) hint = false;
    }

    function dash(s) {
      const p = pl[s], d = dims();
      if (p.cd > 0 || p.out) return;
      p.vx += Math.cos(p.a) * d.R * 1.7; p.vy += Math.sin(p.a) * d.R * 1.7;
      const sp = Math.hypot(p.vx, p.vy), mx = d.R * 2.1; if (sp > mx) { p.vx *= mx / sp; p.vy *= mx / sp; }
      p.cd = 0.42; p.squash = 1;
      api.sfx('dash');
      api.burst(p.x - Math.cos(p.a) * d.r, p.y - Math.sin(p.a) * d.r, '#fff', 6, 0.5, 0.9);
    }

    function botThink(dt, d) {
      botT -= dt; if (botT > 0) return;
      const me = pl[2], op = pl[1];
      const dx = Math.cos(me.a), dy = Math.sin(me.a);
      const ox = op.x + op.vx * 0.12 - me.x, oy = op.y + op.vy * 0.12 - me.y, ol = Math.hypot(ox, oy) || 1;
      const ang = Math.acos(U.clamp((dx * ox + dy * oy) / ol, -1, 1));
      const ex = me.x + dx * d.R * 0.8, ey = me.y + dy * d.R * 0.8;
      const safe = U.dist(ex, ey, d.cx, d.cy) < d.R * 0.92;
      const cxd = d.cx - me.x, cyd = d.cy - me.y, cl = Math.hypot(cxd, cyd) || 1;
      const toCenter = (dx * cxd + dy * cyd) / cl;
      const tol = [0.45, 0.3, 0.28][api.diff];
      let go = false;
      if (ang < tol && (safe || ol < d.r * 4)) go = true;
      else if (cl > d.R * 0.55 && toCenter > 0.9) go = true;
      if (api.diff === 0 && (safe || Math.random() < 0.2) && Math.random() < 0.02) go = true;
      if (go) { dash(2); botT = [0.5, 0.25, 0.25][api.diff] + U.rand(0, 0.15); }
      else botT = 0.016;
    }

    function update(dt) {
      const d = dims();
      if (api.bot) botThink(dt, d);
      for (const s of [1, 2]) {
        const p = pl[s];
        p.a += W_SPIN * dt * (p.cd > 0.25 ? 0.25 : 1);
        p.cd -= dt; p.squash = Math.max(0, p.squash - dt * 4);
        const f = Math.exp(-FRICTION * dt); p.vx *= f; p.vy *= f;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      // collision
      const a = pl[1], b = pl[2];
      if (!a.out && !b.out) {
        const dx = b.x - a.x, dy = b.y - a.y, dl = Math.hypot(dx, dy), min = d.r * 2;
        if (dl < min && dl > 0.001) {
          const nx = dx / dl, ny = dy / dl, ov = (min - dl) / 2;
          a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) {
            const j = -(1 + 0.9) * vn / 2;
            a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
            api.sfx('hit'); api.buzz(15);
            if (j > d.R * 0.6) { api.shake(Math.min(9, j / d.R * 4)); api.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#fff', 10, 0.9); }
          }
        }
      }
      for (const s of [1, 2]) {
        const p = pl[s];
        if (!p.out && U.dist(p.x, p.y, d.cx, d.cy) > d.R) { p.out = 0.0001; api.sfx('bad'); api.ripple(p.x, p.y, TP.color(s), d.r * 3); }
        if (p.out) p.out += dt;
      }
      if (!done && (a.out > 0.55 || b.out > 0.55)) {
        done = true;
        if (a.out && b.out) api.point(0); else api.point(a.out ? 2 : 1);
      }
    }

    function updateAfterPoint(dt) {
      for (const s of [1, 2]) { const p = pl[s]; if (p.out) { p.out += dt; p.x += p.vx * dt; p.y += p.vy * dt; } }
    }

    function onDown(p) { dash(p.side); }
    function onKey(k) {
      if (k === ' ' || k === 'ArrowUp' || k === 'Enter') dash(1);
      if (k === 'w') dash(api.bot ? 1 : 2);
    }

    function drawGuy(c, s, d) {
      const p = pl[s], lw = TP.lw;
      const sc = p.out ? Math.max(0, 1 - p.out * 1.4) : 1;
      if (sc <= 0) return;
      const r = d.r * sc, col = TP.color(s);
      c.save(); c.globalAlpha = Math.min(1, sc * 1.5);
      TP.trailOf(p, 0.16).draw(c, p.x, p.y, r * 0.9, col, 0.45);
      c.save(); c.globalAlpha *= 0.3; c.beginPath(); c.ellipse(p.x, p.y + lw * 2.5, r * 1.15, r * 1.05, 0, 0, 7); c.fillStyle = '#5a2e00'; c.fill(); c.restore();
      // facing arrow (dash ready)
      const ax = Math.cos(p.a), ay = Math.sin(p.a), ready = p.cd <= 0;
      c.beginPath();
      c.moveTo(p.x + ax * r * 2.05, p.y + ay * r * 2.05);
      c.lineTo(p.x + ax * r * 1.55 - ay * r * 0.36, p.y + ay * r * 1.55 + ax * r * 0.36);
      c.lineTo(p.x + ax * r * 1.55 + ay * r * 0.36, p.y + ay * r * 1.55 - ax * r * 0.36);
      c.closePath(); U.ink(c, ready ? '#fff' : 'rgba(255,255,255,.3)', ready ? lw : 0);
      const st = 1 + p.squash * 0.18, push = p.squash;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(st, 1 / st);
      const skin = '#ffcf9e', skinD = '#e8a874';
      // arms and hands reach forward when dashing
      for (const e of [-1, 1]) {
        const hx = r * (0.55 + push * 0.55), hy = e * r * (0.78 - push * 0.2);
        U.line(c, 0, e * r * 0.6, hx, hy, r * 0.42 + lw * 2, TP.INK); U.line(c, 0, e * r * 0.6, hx, hy, r * 0.42, skin);
        U.disc(c, hx, hy, r * 0.27, skin, lw * 0.7);
      }
      // body + belly shading
      U.disc(c, 0, 0, r, skin, lw);
      const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,.08)');
      U.circle(c, 0, 0, r * 0.96, g);
      // mawashi belt in the player colour
      c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); c.lineWidth = r * 0.26; c.strokeStyle = TP.INK; c.stroke();
      c.lineWidth = r * 0.18; c.strokeStyle = col; c.stroke();
      U.box(c, -r * 1.02, -r * 0.16, r * 0.3, r * 0.32, r * 0.08, col, lw * 0.6);
      // head with topknot, facing forward
      U.disc(c, r * 0.34, 0, r * 0.46, skin, lw * 0.8);
      U.disc(c, r * 0.12, 0, r * 0.36, '#1b1f2e', 0);
      c.beginPath(); c.ellipse(r * 0.02, 0, r * 0.2, r * 0.12, 0, 0, 7); c.fillStyle = '#2b2f40'; c.fill();
      U.circle(c, r * 0.6, -r * 0.18, r * 0.07, TP.INK); U.circle(c, r * 0.6, r * 0.18, r * 0.07, TP.INK);
      U.circle(c, r * 0.5, -r * 0.3, r * 0.08, skinD); U.circle(c, r * 0.5, r * 0.3, r * 0.08, skinD);
      c.restore();
      c.restore();
    }

    function draw(c) {
      const d = dims(), lw = TP.lw, W = d.W, H = d.H;
      // wooden hall floor with a spotlight on the ring
      c.fillStyle = '#6b3f1f'; c.fillRect(0, 0, W, H);
      const pw = Math.max(30, W * 0.09);
      for (let x = 0, i = 0; x < W; x += pw, i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.06)'; c.fillRect(x, 0, pw, H); U.line(c, x, 0, x, H, 1.5, 'rgba(0,0,0,.25)', 'butt'); }
      const spot = c.createRadialGradient(d.cx, d.cy, d.R * 0.4, d.cx, d.cy, Math.max(W, H) * 0.75);
      spot.addColorStop(0, 'rgba(255,230,170,.35)'); spot.addColorStop(1, 'rgba(0,0,0,.55)');
      c.fillStyle = spot; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      // raised clay platform (square) under the ring
      const sq = d.R + d.r * 1.6;
      U.box(c, d.cx - sq, d.cy - sq + lw * 3, sq * 2, sq * 2, d.r * 0.6, 'rgba(0,0,0,.35)', 0);
      U.box(c, d.cx - sq, d.cy - sq, sq * 2, sq * 2, d.r * 0.6, '#c98a4e', lw);
      // corner tassels
      const tc = ['#34d17a', '#ff5d73', '#f2f2f2', '#2b2f40'];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], i) => { const x = d.cx + sx * (sq - d.r * 0.5), y = d.cy + sy * (sq - d.r * 0.5); U.disc(c, x, y, d.r * 0.32, tc[i], lw * 0.7); });
      // sand ring
      U.disc(c, d.cx, d.cy, d.R + d.r * 0.5, '#e9cf9c', 0);
      const sand = c.createRadialGradient(d.cx, d.cy, d.R * 0.2, d.cx, d.cy, d.R);
      sand.addColorStop(0, '#fbecc8'); sand.addColorStop(1, '#f0d7a4');
      U.circle(c, d.cx, d.cy, d.R, sand);
      if (!speck) { speck = []; for (let i = 0; i < 90; i++) { const a = Math.random() * 7, rr = Math.sqrt(Math.random()) * 0.97; speck.push([Math.cos(a) * rr, Math.sin(a) * rr, Math.random()]); } }
      for (const [x, y, k] of speck) U.circle(c, d.cx + x * d.R, d.cy + y * d.R, 1 + k, k > 0.5 ? 'rgba(160,110,50,.25)' : 'rgba(255,255,255,.5)');
      // straw bales (tawara) around the edge
      const n = 28;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * Math.PI * 2 + 0.03, a1 = (i + 1) / n * Math.PI * 2 - 0.03;
        c.beginPath(); c.arc(d.cx, d.cy, d.R + d.r * 0.25, a0, a1); c.lineWidth = d.r * 0.42; c.strokeStyle = TP.INK; c.lineCap = 'round'; c.stroke();
        c.lineWidth = d.r * 0.3; c.strokeStyle = i % 7 === 0 ? '#c9a24d' : '#e0c06a'; c.stroke();
      }
      // starting lines
      U.box(c, d.cx - d.R * 0.2, d.cy - d.R * 0.2 - lw, d.R * 0.4, lw * 2, lw, '#fff', lw * 0.5);
      U.box(c, d.cx - d.R * 0.2, d.cy + d.R * 0.2 - lw, d.R * 0.4, lw * 2, lw, '#fff', lw * 0.5);
      if (!pl) return;
      drawGuy(c, 1, d); drawGuy(c, 2, d);
      if (hint) {
        const fs = U.clamp(d.R * 0.075, 12, 16);
        const y1 = Math.min(H - api.inset.b - fs * 4.5, d.cy + sq + (H - d.cy - sq) * 0.4);
        U.pill(c, 'TAP TO DASH', d.cx, y1, fs, TP.INK);
        if (api.pvp) U.pill(c, 'TAP TO DASH', d.cx, H - y1, fs, TP.INK, '#fff', true);
      }
    }
    let speck = null;

    return { reset, update, updateAfterPoint, draw, onDown, onKey };
  },
});
