TP.register({
  id: 'stack', name: 'Stack Tower', color: '#5fd0ff', target: 3, realtime: false, pointDelay: 1.6,
  how: 'Take turns building. Tap to drop the block; only the overlap stays. Taller tower wins.',
  icon(c, w, h) {
    const bh = h * 0.09;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fe3ff'); g.addColorStop(1, '#5fd0ff'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const rows = [[0.2, 0.56], [0.23, 0.5], [0.27, 0.44], [0.3, 0.4], [0.33, 0.36]];
    rows.forEach(([x, wd], i) => TP.drawSlab(c, w * x, h * 0.84 - (i + 1) * bh, w * wd, bh, i % 2 ? '#7fb2ff' : TP.P1, 4));
    TP.drawSlab(c, w * 0.5, h * 0.2, w * 0.36, bh, '#ffd23f', 4);
  },
  create(api) {
    const U = TP.util;
    let order, idx, run, best, phase, cardT, endT, cam, rot = 0, rotT = 0, msg;

    const L = () => {
      const W = api.W, H = api.H, bh = Math.min(H * 0.045, 38);
      return { W, H, bh, base: H * 0.8, w0: Math.min(W * 0.58, 320), d: bh * 0.55 };
    };

    function reset() {
      const first = api.round % 2 === 0 ? 1 : 2;
      order = [first, first === 1 ? 2 : 1]; idx = 0; best = { 1: null, 2: null };
      endT = 0; msg = null; startRun();
      rot = rotT;
    }
    const who = () => order[idx];
    function startRun() {
      const l = L();
      run = { p: who(), blocks: [{ x: l.W / 2 - l.w0 / 2, w: l.w0 }], mv: null, falling: [], perfect: 0, dropT: 0, flash: 0, botErr: null };
      cam = 0; phase = 'card'; cardT = 1.4;
      rotT = api.pvp && who() === 2 ? Math.PI : 0;
      api.setTurn(who());
    }
    const height = () => run.blocks.length - 1;
    const target = () => (idx === 1 ? best[order[0]] : null);

    function spawn() {
      const l = L(), top = run.blocks[run.blocks.length - 1], lvl = run.blocks.length, dir = lvl % 2 ? 1 : -1;
      run.mv = { x: dir > 0 ? -top.w : l.W, w: top.w, dir, sp: l.W * (0.5 + Math.min(lvl, 30) * 0.03) };
      run.botErr = null;
    }

    function drop() {
      if (phase !== 'play' || !run.mv) return;
      const l = L(), top = run.blocks[run.blocks.length - 1], m = run.mv, lvl = run.blocks.length;
      run.mv = null; run.dropT = 0.12;
      let x0 = Math.max(m.x, top.x), x1 = Math.min(m.x + m.w, top.x + top.w);
      const [sx, sy] = toScreen(m.x + m.w / 2, l.base - lvl * l.bh);
      if (Math.abs(m.x - top.x) < Math.max(3, l.W * 0.014)) {
        x0 = top.x; x1 = top.x + top.w; run.perfect++;
        api.sfx('score'); api.buzz(18); api.ripple(sx, sy, '#fff', top.w * 0.7);
        if (run.perfect >= 3) { const grow = Math.min(l.w0 - top.w, l.W * 0.04); x0 -= grow / 2; x1 += grow / 2; }
        run.flash = 1; msg = { text: run.perfect > 1 ? `PERFECT ×${run.perfect}` : 'PERFECT!', t: 0 };
      } else run.perfect = 0;
      if (x1 - x0 <= 1) {
        run.falling.push({ x: m.x, w: m.w, y: l.base - lvl * l.bh, vy: 0, vx: m.dir * 60, r: 0 });
        api.sfx('bad'); api.shake(6); api.buzz(60);
        return finishRun();
      }
      if (m.x < x0) run.falling.push({ x: m.x, w: x0 - m.x, y: l.base - lvl * l.bh, vy: 0, vx: -90, r: 0 });
      if (m.x + m.w > x1) run.falling.push({ x: x1, w: m.x + m.w - x1, y: l.base - lvl * l.bh, vy: 0, vx: 90, r: 0 });
      if (!run.perfect) api.sfx('place');
      run.blocks.push({ x: x0, w: x1 - x0, pop: 1 });
      api.burst(sx, sy, blockCol(lvl), 6, 0.5, 0.7);
      // the second builder wins as soon as they pass the first tower
      const t = target();
      if (t !== null && height() > t) { api.sfx('win'); api.burst(sx, sy, '#ffd23f', 24, 1.2); return finishRun(); }
      spawn();
    }
    function finishRun() { best[run.p] = height(); phase = 'after'; endT = 1.4; run.mv = null; api.setTurn(0); }

    function blockCol(i) {
      const p = run ? run.p : 1;
      const a = p === 1 ? [[63, 142, 252], [127, 210, 255]] : [[255, 93, 115], [255, 179, 64]];
      const k = (Math.sin(i * 0.45) + 1) / 2;
      return `rgb(${a[0].map((v, j) => Math.round(v + (a[1][j] - v) * k)).join(',')})`;
    }
    const toScreen = (x, y) => { const sy = y + cam; return rotT === Math.PI ? [api.W - x, api.H - sy] : [x, sy]; };

    function update(dt) {
      const l = L();
      rot = U.lerp(rot, rotT, 1 - Math.exp(-9 * dt));
      if (msg) msg.t += dt;
      run.dropT = Math.max(0, run.dropT - dt); run.flash = Math.max(0, run.flash - dt * 2.5);
      for (const b of run.blocks) if (b.pop) b.pop = Math.max(0, b.pop - dt * 5);
      for (const f of run.falling) { f.vy += l.H * 2.2 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.r += f.vx * 0.036 * dt; }
      run.falling = run.falling.filter(f => f.y + cam < l.H * 1.3);
      const want = Math.max(0, run.blocks.length * l.bh - l.H * 0.45);
      cam = U.lerp(cam, want, 1 - Math.exp(-5 * dt));
      if (phase === 'card') { cardT -= dt; if (cardT <= 0) { phase = 'play'; spawn(); } return; }
      if (phase === 'after') {
        endT -= dt;
        if (endT <= 0) {
          if (idx === 0) { idx = 1; startRun(); return; }
          const a = best[order[0]], b = best[order[1]];
          const w = b > a ? order[1] : a > b ? order[0] : 0;
          endT = 0; phase = 'done';
          api.point(w, `${best[1]} : ${best[2]} blocks`);
        }
        return;
      }
      if (phase === 'play' && run.mv) {
        const m = run.mv;
        m.x += m.dir * m.sp * dt;
        if (m.x > l.W - m.w * 0.15) { m.x = l.W - m.w * 0.15; m.dir = -1; } else if (m.x < -m.w * 0.85) { m.x = -m.w * 0.85; m.dir = 1; }
        if (api.bot && run.p === 2) {
          const top = run.blocks[run.blocks.length - 1];
          if (run.botErr === null) {
            const sd = [0.4, 0.18, 0.07][api.diff] * top.w;
            run.botErr = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283) * sd;
            run.botWait = U.rand(0.2, 0.6);
          }
          run.botWait -= dt;
          if (run.botWait <= 0 && Math.abs(m.x - (top.x + run.botErr)) < m.sp * dt * 1.2) drop();
        }
      }
    }

    function onDown(p) {
      if (phase !== 'play' || (api.bot && run.p === 2)) return;
      if (api.pvp && p.side !== run.p) return;
      drop();
    }
    function onKey(k) { if ((k === ' ' || k === 'Enter') && run.p === 1) drop(); }

    function draw(c) {
      const l = L(), W = l.W, H = l.H, lw = TP.lw;
      c.save();
      c.translate(W / 2, H / 2); c.rotate(rot); c.translate(-W / 2, -H / 2);
      if (!run) { c.fillStyle = '#9fe3ff'; c.fillRect(-W, -H, W * 3, H * 3); c.restore(); return; }
      // the sky drifts from day to dusk to space as the tower grows
      const k = U.clamp(height() / 40, 0, 1), p = run.p;
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `hsl(${(p === 1 ? 205 : 345) + k * 40},${70 - k * 20}%,${78 - k * 55}%)`);
      g.addColorStop(1, `hsl(${(p === 1 ? 200 : 20) + k * 30},80%,${90 - k * 45}%)`);
      c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
      const t = performance.now() / 1000;
      for (let i = 0; i < 26; i++) { const x = (i * 137.1) % W, y = ((i * 97.7 + cam * (0.2 + (i % 3) * 0.1)) % (H * 1.1)) - H * 0.05; U.circle(c, x, y, i % 5 === 0 ? 2 : 1.1, `rgba(255,255,255,${0.15 + k * 0.6})`); }
      for (let i = 0; i < 3; i++) {
        const cx = ((i * 211 + t * (12 + i * 5)) % (W + 160)) - 80, cy = H * (0.15 + i * 0.22) + (cam * 0.4) % (H * 0.7);
        c.fillStyle = `rgba(255,255,255,${0.55 * (1 - k)})`; c.beginPath(); c.ellipse(cx, cy, 40, 13, 0, 0, 7); c.ellipse(cx + 20, cy - 9, 24, 13, 0, 0, 7); c.fill();
      }
      // city skyline in three layers, lagging behind the camera for depth; windows light up at dusk
      for (let layer = 0; layer < 3; layer++) {
        const par = [0.15, 0.3, 0.5][layer], gy = l.base + l.bh + cam * par;
        const col = `hsla(${p === 1 ? 225 : 340},${30 - layer * 5}%,${62 - layer * 14 - k * 30}%,${0.55 + layer * 0.15})`;
        let x = -20 + layer * 13;
        for (let i = 0; x < W + 20; i++) {
          const r = Math.abs(Math.sin(i * 12.9898 + layer * 78.233) * 43758.5453) % 1, bw = 26 + r * 34 + layer * 8, bh = H * (0.12 + r * 0.22) * (1 - layer * 0.18);
          c.fillStyle = col; c.fillRect(x, gy - bh, bw, bh + H);
          if (k > 0.15 && layer > 0) { c.fillStyle = `rgba(255,226,140,${Math.min(0.8, (k - 0.15) * 2) * (layer === 2 ? 1 : 0.6)})`; for (let wy = gy - bh + 8; wy < gy - 6; wy += 12) for (let wx = x + 5; wx < x + bw - 6; wx += 10) if (((wx * 7 + wy * 3) | 0) % 5 === 0) c.fillRect(wx, wy, 4, 5); }
          x += bw + 3;
        }
      }
      c.save(); c.translate(0, cam);
      // ground and a stone podium for the tower
      U.box(c, -lw, l.base + l.bh, W + lw * 2, H, 0, p === 1 ? '#3d4f8f' : '#8f3d55', lw);
      const b0 = run.blocks[0];
      U.box(c, b0.x - l.bh * 0.6, l.base + l.bh * 0.35, b0.w + l.bh * 1.2, l.bh * 0.7, 4, '#6b7395', lw * 0.8);
      U.box(c, b0.x - l.bh * 0.3, l.base, b0.w + l.bh * 0.6, l.bh * 0.45, 3, '#8a92b5', lw * 0.8);
      U.box(c, W / 2 - l.bh * 1.2, l.base + l.bh * 0.45, l.bh * 2.4, l.bh * 0.5, 3, TP.color(p), 0);
      const tg = target();
      if (tg !== null) {
        const y = l.base - tg * l.bh;
        c.setLineDash([10, 8]); U.line(c, 0, y, W, y, 3, '#ffd23f'); c.setLineDash([]);
        U.pill(c, `BEAT ${tg}`, W - 50, y - 16, U.clamp(W * 0.032, 11, 13), '#ffd23f', TP.INK);
      }
      for (let i = 0; i < run.blocks.length; i++) {
        const b = run.blocks[i], y = l.base - i * l.bh + (i === run.blocks.length - 1 ? -run.dropT * l.bh * 1.5 : 0);
        if (y + cam < -l.bh * 2 || y + cam > H + l.bh) continue;
        const pp = b.pop || 0;
        if (i === 0) continue;
        TP.drawFloor(c, b.x - pp * 4, y, b.w + pp * 8, l.bh, blockCol(i), lw * 0.8, l.d, i, k);
      }
      for (const f of run.falling) {
        c.save(); c.translate(f.x + f.w / 2, f.y + l.bh / 2); c.rotate(f.r);
        TP.drawFloor(c, -f.w / 2, -l.bh / 2, f.w, l.bh, blockCol(run.blocks.length), lw * 0.8, l.d, run.blocks.length, k); c.restore();
      }
      if (run.mv) {
        const m = run.mv, y = l.base - run.blocks.length * l.bh, top = run.blocks[run.blocks.length - 1];
        const ox = Math.max(m.x, top.x), ow = Math.min(m.x + m.w, top.x + top.w) - ox;
        if (ow > 0) { c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(ox, y + l.bh, ow, 3); }
        // hanging from a crane cable
        const hx = m.x + m.w / 2, hy = y - l.d * 0.55 - l.bh * 0.15, sway = Math.sin(performance.now() / 260) * 2;
        U.line(c, hx - m.w * 0.3, hy, hx + sway, hy - l.bh * 0.9, 1.8, TP.INK); U.line(c, hx + m.w * 0.3, hy, hx + sway, hy - l.bh * 0.9, 1.8, TP.INK);
        U.line(c, hx + sway, hy - l.bh * 0.9, hx + sway * 3, -cam - 10, 2.5, TP.INK);
        U.disc(c, hx + sway, hy - l.bh * 0.95, l.bh * 0.18, '#ffd23f', lw * 0.6);
        TP.drawFloor(c, m.x, y, m.w, l.bh, '#ffd23f', lw * 0.8, l.d, run.blocks.length, k, true);
      }
      c.restore();
      const fs = U.clamp(W * 0.036, 12, 15);
      U.otext(c, String(height()), W / 2, api.inset.t + fs * 6.2, fs * 3.2, '#fff');
      U.text(c, 'FLOORS', W / 2, api.inset.t + fs * 8.1, fs * 0.8, 'rgba(255,255,255,.8)');
      if (msg && msg.t < 0.9) { c.save(); c.globalAlpha = U.clamp((0.9 - msg.t) * 3, 0, 1); U.pill(c, msg.text, W / 2, api.inset.t + fs * 10, fs * U.back(Math.min(1, msg.t * 5)), TP.INK); c.restore(); }
      if (phase === 'card') {
        const a = U.clamp(Math.min(cardT, 1.4 - cardT) * 5, 0, 1), sc = U.back(Math.min(1, (1.4 - cardT) * 4));
        c.save(); c.globalAlpha = a;
        const name = api.bot && run.p === 2 ? 'BOT BUILDS' : run.p === 1 ? 'BLUE BUILDS' : 'RED BUILDS';
        U.otext(c, name, W / 2, H * 0.42, fs * 2.6 * sc, TP.color(run.p));
        U.pill(c, tg !== null ? `BEAT ${tg} BLOCKS` : 'TAP TO DROP · STACK HIGH', W / 2, H * 0.42 + fs * 3.2, fs, TP.INK);
        c.restore();
      }
      c.restore();
    }

    return { reset, update, draw, onDown, onKey };
  },
});

/* one storey of the tower: a slab with a row of windows; some lit once it gets dark */
TP.drawFloor = function (c, x, y, w, h, col, lw, d, seed, night, glow) {
  const U = TP.util;
  TP.drawSlab(c, x, y, w, h, col, lw, d);
  const ww = h * 0.38, wh = h * 0.46, gap = h * 0.36, n = Math.floor((w - gap) / (ww + gap));
  if (n < 1) return;
  const x0 = x + (w - (n * ww + (n - 1) * gap)) / 2;
  for (let i = 0; i < n; i++) {
    const r = Math.abs(Math.sin((seed * 31 + i) * 12.9898) * 43758.5453) % 1;
    const lit = glow || r < 0.25 + (night || 0) * 0.5;
    U.box(c, x0 + i * (ww + gap), y + h * 0.3, ww, wh, 2, lit ? '#fff1b8' : 'rgba(30,38,70,.55)', 0);
    if (!lit) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x0 + i * (ww + gap) + 1.5, y + h * 0.33, ww * 0.3, wh * 0.4); }
  }
};
TP.drawSlab = function (c, x, y, w, h, col, lw, d) {
  const U = TP.util;
  d = d === undefined ? h * 0.5 : d;
  // top face (a slanted strip), then the side, then the front face
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * 0.6, y - d * 0.55); c.lineTo(x + w + d * 0.6, y - d * 0.55); c.lineTo(x + w, y); c.closePath();
  c.fillStyle = col; c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = TP.INK; c.stroke();
  c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + d * 0.6, y - d * 0.55); c.lineTo(x + w + d * 0.6, y + h - d * 0.55); c.lineTo(x + w, y + h); c.closePath();
  c.fillStyle = col; c.fill(); c.fillStyle = 'rgba(0,0,0,.22)'; c.fill(); c.stroke();
  U.box(c, x, y, w, h, Math.min(4, h * 0.2), col, lw);
  c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + 3, y + 3, Math.max(0, w - 6), Math.max(1, h * 0.16));
};
