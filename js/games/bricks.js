TP.register({
  id: 'bricks', name: 'Brick Duel', color: '#3a3f8f', target: 3, realtime: true,
  how: 'Slide your paddle. Smash through the wall and get a ball past them.',
  keys: 'Blue ← →  ·  Red A D',
  icon(c, w, h) {
    const U = TP.util;
    const cols = ['#ffd23f', '#34d17a', '#a66bff', '#ff8a3d'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) if ((r * 4 + i) % 5 !== 2) U.box(c, w * (0.14 + i * 0.185), h * (0.32 + r * 0.09), w * 0.165, h * 0.07, 6, cols[r], 4);
    U.box(c, w * 0.3, h * 0.84, w * 0.36, h * 0.06, 10, TP.P1, 4);
    U.box(c, w * 0.34, h * 0.1, w * 0.36, h * 0.06, 10, TP.P2, 4);
    U.disc(c, w * 0.6, h * 0.72, h * 0.045, '#fff', 4);
    U.disc(c, w * 0.4, h * 0.22, h * 0.045, '#fff', 4);
  },
  create(api) {
    const U = TP.util;
    const COLS = ['#ff8a3d', '#ffd23f', '#34d17a', '#2ec4d6', '#a66bff', '#ff6bb5'];
    const pads = { 1: { x: 0, hit: 0, wide: 0 }, 2: { x: 0, hit: 0, wide: 0 } };
    let balls, bricks, shards, botErr, flash;

    const dims = () => {
      const W = api.W, H = api.H, mx = W * 0.04;
      const ty0 = api.inset.t + H * 0.03, ty1 = H - api.inset.b - H * 0.03, span = ty1 - ty0;
      return { W, H, mx, ty0, ty1, pw: U.clamp(W * 0.24, 70, 200), ph: U.clamp(H * 0.02, 12, 18), r: U.clamp(Math.min(W, H) * 0.022, 7, 13), y1: ty1 - span * 0.06, y2: ty0 + span * 0.06, cols: 8, rows: 6, bh: Math.min(span * 0.034, 26) };
    };
    function buildWall() {
      const d = dims(), out = [], bw = (d.W - d.mx * 2) / d.cols, cy = (d.ty0 + d.ty1) / 2;
      // a symmetric wall with a few gaps, so both sides face the same layout
      const holes = new Set();
      for (let k = 0; k < 3; k++) { const r = U.randi(0, 2), c = U.randi(0, d.cols - 1); holes.add(r + ',' + c); holes.add((d.rows - 1 - r) + ',' + (d.cols - 1 - c)); }
      for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) {
        if (holes.has(r + ',' + c)) continue;
        const y = cy + (r - d.rows / 2) * d.bh;
        const gold = (r === 2 || r === 3) && (c === 1 || c === d.cols - 2) && Math.random() < 0.6;
        out.push({ x: d.mx + c * bw, y, w: bw, h: d.bh, hp: gold ? 2 : 1, gold, col: COLS[r % COLS.length], pop: 0, row: r });
      }
      return out;
    }
    function serve(owner) {
      const d = dims(), sp = d.H * 0.5, a = U.rand(-0.5, 0.5), dir = owner === 1 ? -1 : 1;
      const y = owner === 1 ? d.y1 - d.ph - d.r : d.y2 + d.ph + d.r;
      return { x: pads[owner].x, y, vx: Math.sin(a) * sp, vy: Math.cos(a) * sp * dir, sp, owner, squash: 0, wait: 0.8 };
    }

    function reset() {
      const d = dims();
      pads[1].x = pads[2].x = d.W / 2; pads[1].wide = pads[2].wide = 0;
      bricks = buildWall(); shards = []; flash = 0;
      balls = [serve(1), serve(2)];
      botErr = 0;
    }

    function hitPad(b, s, d) {
      const pw = padW(s, d);
      const off = U.clamp((b.x - pads[s].x) / (pw / 2), -1, 1) * 1.05;
      b.sp = Math.min(b.sp * 1.04, d.H * 1.5);
      b.vx = Math.sin(off) * b.sp; b.vy = Math.cos(off) * b.sp * (s === 1 ? -1 : 1);
      b.y = s === 1 ? d.y1 - d.ph / 2 - d.r : d.y2 + d.ph / 2 + d.r;
      b.owner = s; b.squash = 1; pads[s].hit = 1;
      api.sfx('hit'); api.buzz(8); api.ripple(b.x, b.y, TP.color(s), d.r * 3);
      if (s === 1) botErr = U.rand(-1, 1) * pw * [0.8, 0.45, 0.15][api.diff];
    }
    const padW = (s, d) => d.pw * (pads[s].wide > 0 ? 1.45 : 1);

    function brickHit(b, k, d) {
      // reflect along the axis of least penetration
      const cx = U.clamp(b.x, k.x, k.x + k.w), cy = U.clamp(b.y, k.y, k.y + k.h);
      const dx = b.x - cx, dy = b.y - cy;
      if (Math.abs(dx) > Math.abs(dy)) { b.vx = Math.sign(dx || -b.vx) * Math.abs(b.vx); b.x = cx + Math.sign(dx || 1) * (d.r + 0.5); }
      else { b.vy = Math.sign(dy || -b.vy) * Math.abs(b.vy); b.y = cy + Math.sign(dy || 1) * (d.r + 0.5); }
      k.hp--; k.pop = 1;
      if (k.hp <= 0) {
        k.dead = true; api.sfx('place'); api.buzz(6);
        for (let i = 0; i < 6; i++) shards.push({ x: k.x + Math.random() * k.w, y: k.y + Math.random() * k.h, vx: U.rand(-1, 1) * 160 + b.vx * 0.2, vy: U.rand(-1, 1) * 160 + b.vy * 0.25, r: U.rand(0, 6), s: U.rand(4, 8), col: k.gold ? '#ffd23f' : k.col, t: 0 });
        if (k.gold) { pads[b.owner].wide = 7; api.sfx('score'); api.burst(k.x + k.w / 2, k.y + k.h / 2, '#ffd23f', 14, 0.9); flash = 1; }
        api.shake(1.5);
      } else api.sfx('wall');
    }

    function update(dt) {
      const d = dims(), k = api.keys;
      flash = Math.max(0, flash - dt * 3);
      for (const s of [1, 2]) {
        const pad = pads[s]; pad.hit = Math.max(0, pad.hit - dt * 5); pad.wide = Math.max(0, pad.wide - dt);
        if (s === 2 && api.bot) {
          // chase the ball that will reach the bot's edge first
          let best = null, bt = Infinity;
          for (const b of balls) if (b.vy < 0 && !b.wait) { const t = (b.y - d.y2) / -b.vy; if (t < bt) { bt = t; best = b; } }
          const sp = [0.55, 0.95, 1.6][api.diff] * d.W;
          let tx = d.W / 2;
          if (best) { const span = d.W - 2 * (d.mx + d.r), minX = d.mx + d.r; let u = (best.x + best.vx * bt * (api.diff === 0 ? 0.5 : 1) - minX) % (2 * span); if (u < 0) u += 2 * span; if (u > span) u = 2 * span - u; tx = minX + u + botErr; }
          pad.x += U.clamp(tx - pad.x, -sp * dt, sp * dt);
        } else {
          let tx = null;
          for (const p of api.pointers.values()) if (p.side === s) tx = p.x;
          const L = s === 1 ? (k.has('ArrowLeft') || (api.bot && k.has('a'))) : k.has('a');
          const R = s === 1 ? (k.has('ArrowRight') || (api.bot && k.has('d'))) : k.has('d');
          if (tx !== null) pad.x = U.lerp(pad.x, tx, Math.min(1, dt * 28));
          else if (L || R) pad.x += ((R ? 1 : 0) - (L ? 1 : 0)) * d.W * 1.3 * dt;
        }
        const pw = padW(s, d);
        pad.x = U.clamp(pad.x, d.mx + pw / 2 - d.r, d.W - d.mx - pw / 2 + d.r);
      }
      for (const b of balls) {
        b.squash = Math.max(0, b.squash - dt * 6);
        if (b.wait) { b.wait = Math.max(0, b.wait - dt); b.x = pads[b.owner].x; continue; }
        const steps = Math.max(1, Math.ceil(b.sp * dt / (d.r * 0.5))), h = dt / steps;
        for (let i = 0; i < steps; i++) {
          b.x += b.vx * h; b.y += b.vy * h;
          if (b.x < d.mx + d.r) { b.x = d.mx + d.r; b.vx = Math.abs(b.vx); api.sfx('wall'); }
          if (b.x > d.W - d.mx - d.r) { b.x = d.W - d.mx - d.r; b.vx = -Math.abs(b.vx); api.sfx('wall'); }
          if (b.vy > 0 && b.y + d.r >= d.y1 - d.ph / 2 && b.y < d.y1 + d.ph && Math.abs(b.x - pads[1].x) <= padW(1, d) / 2 + d.r) hitPad(b, 1, d);
          if (b.vy < 0 && b.y - d.r <= d.y2 + d.ph / 2 && b.y > d.y2 - d.ph && Math.abs(b.x - pads[2].x) <= padW(2, d) / 2 + d.r) hitPad(b, 2, d);
          for (const kk of bricks) {
            if (kk.dead) continue;
            if (b.x + d.r > kk.x && b.x - d.r < kk.x + kk.w && b.y + d.r > kk.y && b.y - d.r < kk.y + kk.h) { brickHit(b, kk, d); break; }
          }
          // keep the ball from going too flat
          if (Math.abs(b.vy) < b.sp * 0.3) { b.vy = Math.sign(b.vy || 1) * b.sp * 0.3; b.vx = Math.sign(b.vx) * Math.sqrt(b.sp * b.sp - b.vy * b.vy); }
          if (b.y > d.H + d.r * 2) { api.shake(9); api.burst(b.x, d.H - 4, TP.P2, 20, 1.2); api.point(2, 'Past blue'); return; }
          if (b.y < -d.r * 2) { api.shake(9); api.burst(b.x, 4, TP.P1, 20, 1.2); api.point(1, 'Past red'); return; }
        }
      }
      bricks = bricks.filter(k2 => !k2.dead);
      for (const kk of bricks) kk.pop = Math.max(0, kk.pop - dt * 6);
      for (const s of shards) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.96; s.vy *= 0.96; s.r += dt * 6; }
      shards = shards.filter(s => s.t < 0.6);
    }

    function draw(c) {
      const d = dims(), lw = TP.lw, W = d.W, H = d.H;
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2466'); g.addColorStop(0.5, '#1c1a45'); g.addColorStop(1, '#232a6e');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.08);
      // starfield
      for (let i = 0; i < 40; i++) { const x = (i * 97.3) % W, y = (i * 211.7 + performance.now() * 0.006 * (i % 3 + 1)) % H; U.circle(c, x, y, (i % 3) * 0.5 + 0.6, 'rgba(255,255,255,.35)'); }
      U.box(c, d.mx, d.ty0, W - d.mx * 2, d.ty1 - d.ty0, 16, 'rgba(255,255,255,.04)', lw * 0.6);
      if (!bricks) return;
      if (flash) { c.fillStyle = `rgba(255,210,63,${flash * 0.12})`; c.fillRect(0, 0, W, H); }
      for (const k of bricks) {
        const p = k.pop * 0.12, x = k.x + 2 - k.w * p / 2, y = k.y + 2 - k.h * p / 2, w = k.w * (1 + p) - 4, h = k.h * (1 + p) - 4;
        U.box(c, x, y + 2, w, h, 5, 'rgba(0,0,0,.3)', 0);
        U.box(c, x, y, w, h, 5, k.gold ? (k.hp > 1 ? '#ffd23f' : '#ffe680') : k.col, lw * 0.6);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 4, y + 3, Math.max(0, w - 8), Math.max(1, h * 0.18));
        if (k.gold) U.text(c, '★', x + w / 2, y + h / 2 + 1, h * 0.62, k.hp > 1 ? '#b8860b' : '#d4a017');
      }
      for (const s of shards) { c.save(); c.globalAlpha = 1 - s.t / 0.6; c.translate(s.x, s.y); c.rotate(s.r); c.fillStyle = s.col; c.fillRect(-s.s / 2, -s.s / 2, s.s, s.s); c.restore(); }
      for (const s of [1, 2]) {
        const y = s === 1 ? d.y1 : d.y2, p = pads[s];
        const w = padW(s, d) * (1 + p.hit * 0.06), h = d.ph * (1 + p.hit * 0.3);
        if (p.wide > 0) { c.save(); c.globalAlpha = 0.35 + Math.sin(performance.now() / 90) * 0.15; U.box(c, p.x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, h, '#ffd23f', 0); c.restore(); }
        U.box(c, p.x - w / 2, y - h / 2 + lw * 1.3, w, h, h / 2, 'rgba(0,0,0,.3)', 0);
        U.box(c, p.x - w / 2, y - h / 2, w, h, h / 2, TP.color(s));
        const near = balls.reduce((m, b) => (!m || Math.abs(b.y - y) < Math.abs(m.y - y) ? b : m), null);
        TP.paddleFace(c, p, y, w, h, s, near);
      }
      for (const b of balls) {
        const col = TP.color(b.owner);
        if (!b.wait) TP.trailOf(b, 0.16).draw(c, b.x, b.y, d.r, col, 0.6);
        const sq = 1 + b.squash * 0.25;
        c.save(); c.translate(b.x, b.y); c.scale(sq, 1 / sq);
        U.circle(c, 0, 0, d.r * 1.9, col + '33');
        U.disc(c, 0, 0, d.r, '#fff');
        U.circle(c, 0, 0, d.r * 0.45, col);
        c.restore();
      }
    }

    return { reset, update, draw };
  },
});
