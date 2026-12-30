TP.register({
  id: 'wobble', name: 'Wobble Tower', color: '#8e7cff', target: 3, realtime: false, pointDelay: 1.8,
  how: 'Take turns stacking odd shapes. Slide, rotate, let go. Whoever topples the tower loses.',
  icon(c, w, h) {
    const U = TP.util, INK = TP.INK;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b9a8ff'); g.addColorStop(1, '#8e7cff');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    U.box(c, w * 0.2, h * 0.82, w * 0.6, h * 0.1, 8, '#4a4370', 5);
    const poly = (pts, col) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h))); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); };
    poly([[0.28, 0.82], [0.72, 0.82], [0.72, 0.7], [0.28, 0.7]], TP.P1);
    poly([[0.36, 0.7], [0.6, 0.7], [0.66, 0.56], [0.3, 0.56]], TP.P2);
    poly([[0.42, 0.56], [0.58, 0.56], [0.58, 0.36], [0.42, 0.36]], TP.P1);
    c.save(); c.translate(w * 0.56, h * 0.25); c.rotate(0.35);
    poly([[-0.1, 0.06], [0.1, 0.06], [0, -0.1]].map(([x, y]) => [x + 0, y]).map(([x, y]) => [x, y]), TP.P2); c.restore();
  },
  create(api) {
    const U = TP.util, P = TP.phys;
    let world, base, pieces, turn, phase, hang, drag, settleT, endT, loser, cam, rot, rotT, botT, bot, placed, lastTop, wob, queue, shake;

    const S = () => Math.min(api.W * 0.085, 40);
    const SHAPES = [
      { k: 'plank', f: s => [[-2.4, -0.5], [2.4, -0.5], [2.4, 0.5], [-2.4, 0.5]].map(p => p.map(v => v * s)) },
      { k: 'square', f: s => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(p => p.map(v => v * s)) },
      { k: 'tall', f: s => [[-0.6, -1.6], [0.6, -1.6], [0.6, 1.6], [-0.6, 1.6]].map(p => p.map(v => v * s)) },
      { k: 'tri', f: s => [[0, -1.2], [1.3, 1], [-1.3, 1]].map(p => p.map(v => v * s)) },
      { k: 'trap', f: s => [[-0.9, -0.7], [0.9, -0.7], [1.6, 0.7], [-1.6, 0.7]].map(p => p.map(v => v * s)) },
      { k: 'hex', f: s => Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * s * 1.15, Math.sin(i * Math.PI / 3) * s * 1.15]) },
      { k: 'wedge', f: s => [[-1.4, 0.7], [1.4, 0.7], [1.4, -0.7]].map(p => p.map(v => v * s)) },
      { k: 'gem', f: s => [[-1, -0.4], [-0.5, -1], [0.5, -1], [1, -0.4], [0.7, 1], [-0.7, 1]].map(p => p.map(v => v * s)) },
    ];
    function nextShape() {
      if (!queue.length) { const bag = [0, 0, 0, 1, 1, 1, 2, 4, 4, 5, 7, 3, 6]; queue = U.shuffle(bag.slice()); }
      return SHAPES[queue.pop()];
    }

    function reset() {
      world = new P.World(api.H * 1.2);
      const bw = Math.min(api.W * 0.5, 260);
      base = world.add(new P.Body(P.makeShape([[-bw / 2, 0], [bw / 2, 0], [bw / 2, S() * 1.6], [-bw / 2, S() * 1.6]]), api.W / 2, S() * 0.8, 0, 0));
      base.mu = 0.9; base.bw = bw;
      pieces = []; placed = 0; endT = 0; loser = 0; cam = 0; queue = []; wob = 0; shake = 0;
      turn = api.round % 2 === 0 ? 1 : 2;
      rot = rotT = api.pvp && turn === 2 ? Math.PI : 0;
      newHang();
    }
    function topY() { let t = 0; for (const b of pieces) if (!b.gone) for (const v of b.wv) t = Math.min(t, v[1]); return t; }
    function newHang() {
      const sh = nextShape(), s = S();
      hang = { sh, verts: sh.f(s), x: api.W / 2, a: 0, aT: 0, sway: 0 };
      phase = 'aim'; drag = null; botT = U.rand(0.6, 1); bot = null;
      rotT = api.pvp && turn === 2 ? Math.PI : 0;
      api.setTurn(turn);
    }
    // hold the piece just above the tower so drops land softly
    function hangY(a) {
      if (!hang) return topY() - S() * 3;
      const ang = a === undefined ? hang.a : a, ca = Math.cos(ang), sa = Math.sin(ang);
      let low = 0; for (const [x, y] of hang.verts) low = Math.max(low, x * sa + y * ca);
      return topY() - low - S() * 0.45;
    }

    function drop() {
      if (phase !== 'aim') return;
      const b = world.add(new P.Body(P.makeShape(hang.verts), hang.x, hangY(hang.a), hang.a, 1));
      b.mu = 1; b.owner = turn; b.kind = hang.sh.k; b.pop = 1;
      pieces.push(b); placed++;
      lastTop = topY();
      phase = 'settle'; settleT = 0; api.setTurn(0); api.sfx('dash'); api.buzz(8);
    }

    // ---- bot: evaluate candidate drops in cloned worlds, a few per frame ----
    function botPlan() {
      const s = S(), cands = [], half = base.bw / 2;
      const tops = pieces.filter(b => !b.gone);
      let lo = api.W / 2 - half * 0.8, hi = api.W / 2 + half * 0.8;
      if (tops.length) { const t = topY(), near = tops.filter(b => b.wv.some(v => v[1] < t + s * 1.5)); const xs = near.flatMap(b => b.wv.map(v => v[0])); lo = Math.min(...xs); hi = Math.max(...xs); }
      const angs = api.diff === 0 ? [0, Math.PI / 2] : [0, Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4, Math.PI, -Math.PI / 4, -Math.PI / 2];
      for (let i = 0; i <= 6; i++) for (const a of angs) cands.push({ x: U.lerp(lo, hi, i / 6), a });
      return { cands: U.shuffle(cands), i: 0, best: null };
    }
    function botEval(c) {
      const w = world.clone(); w.iters = 6;
      const b = w.add(new P.Body(P.makeShape(hang.verts), c.x, hangY(c.a), c.a, 1)); b.mu = 1;
      let move = 0;
      const before = w.bodies.filter(o => o.invM && o !== b).map(o => [o, o.x, o.y]);
      for (let f = 0; f < 110; f++) w.step(1 / 60, 2);
      if (b.y > S() || before.some(([o]) => o.y > S())) return -1e9;
      for (const [o, x, y] of before) move += Math.hypot(o.x - x, o.y - y);
      const sp = w.bodies.reduce((m, o) => Math.max(m, Math.hypot(o.vx, o.vy)), 0);
      // reward a flat top edge to build on next
      let flat = 0; for (const n of b.wn) flat = Math.max(flat, -n[1]);
      const ok = flat > 0.985 ? 1 : 0;
      return -move * 2 - sp * 0.8 + b.y * 0.1 - Math.abs(b.x - api.W / 2) * 0.08 + ok * 25 + flat * 10;
    }

    function update(dt) {
      rot = U.lerp(rot, rotT, 1 - Math.exp(-9 * dt));
      shake = Math.max(0, shake - dt * 3);
      if (hang) { hang.a = U.lerp(hang.a, hang.aT, 1 - Math.exp(-16 * dt)); hang.sway += dt; }
      for (const b of pieces) b.pop = Math.max(0, (b.pop || 0) - dt * 3);
      world.step(Math.min(dt, 1 / 30), 4);
      // pieces that fall below the platform are out
      let fell = false;
      for (const b of pieces) if (!b.gone && b.y > S() * 2.5) { b.gone = true; fell = true; }
      for (const b of pieces) if (b.gone && b.y > api.H * 1.5) world.remove(b);
      const want = Math.min(0, hangY() + api.H * 0.5);
      cam = U.lerp(cam, want, 1 - Math.exp(-3 * dt));
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(loser === 1 ? 2 : 1, `Tower of ${placed - 1}`); } return; }
      if (fell && phase !== 'done') {
        loser = phase === 'settle' ? turn : turn === 1 ? 2 : 1;
        phase = 'done'; endT = 1.8; api.setTurn(0); api.sfx('bad'); api.shake(10); api.buzz([60, 40, 80]);
        for (const b of pieces) if (!b.gone) { b.vx += U.rand(-30, 30); }
        return;
      }
      if (phase === 'settle') {
        settleT += dt;
        const sp = pieces.reduce((m, b) => (b.gone ? m : Math.max(m, Math.hypot(b.vx, b.vy) + Math.abs(b.w) * S())), 0);
        wob = U.lerp(wob, Math.min(1, sp / 60), 0.2);
        if ((settleT > 0.7 && sp < 6) || settleT > 3.5) {
          const [sx, sy] = toScreen(pieces[pieces.length - 1].x, pieces[pieces.length - 1].y);
          api.burst(sx, sy, TP.color(turn), 8, 0.6); api.sfx('place');
          turn = turn === 1 ? 2 : 1; newHang();
        }
      }
      if (phase === 'aim' && api.bot && turn === 2) {
        botT -= dt;
        if (botT <= 0) {
          if (!bot) bot = botPlan();
          for (let k = 0; k < 3 && bot.i < bot.cands.length; k++) { const c = bot.cands[bot.i++]; c.v = botEval(c); if (!bot.best || c.v > bot.best.v) bot.best = c; }
          const tgt = bot.best || { x: api.W / 2, a: 0 };
          hang.x = U.lerp(hang.x, tgt.x, 1 - Math.exp(-5 * dt)); hang.aT = tgt.a;
          if (bot.i >= bot.cands.length && Math.abs(hang.x - tgt.x) < 2) {
            const err = [0.35, 0.16, 0.05][api.diff] * S();
            hang.x = tgt.x + U.rand(-1, 1) * err; hang.a = hang.aT = tgt.a + U.rand(-1, 1) * [0.15, 0.06, 0.01][api.diff];
            drop();
          }
        }
      }
    }

    const camY = () => api.H * 0.78 - cam;
    function toScreen(x, y) { const sy = y + camY(); return rotT === Math.PI ? [api.W - x, api.H - sy] : [x, sy]; }
    function toLocal(px, py) { return rotT === Math.PI ? [api.W - px, api.H - py] : [px, py]; }
    const rotBtn = () => ({ x: api.W - S() * 1.6, y: api.H - api.inset.b - S() * 4.2, r: S() * 1.05 });

    function onDown(p) {
      if (phase !== 'aim' || (api.bot && turn === 2)) return;
      if (api.pvp && p.side !== turn) return;
      if (Math.abs(rot - rotT) > 0.05) return;
      const [x, y] = toLocal(p.x, p.y), rb = rotBtn();
      if (Math.hypot(x - rb.x, y - rb.y) < rb.r * 1.3) { hang.aT += Math.PI / 4; api.sfx('tick'); api.buzz(6); return; }
      drag = { id: p.id, sx: x, hx: hang.x };
    }
    function onMove(p) {
      if (!drag || drag.id !== p.id) return;
      const [x] = toLocal(p.x, p.y);
      hang.x = U.clamp(drag.hx + (x - drag.sx), S() * 1.5, api.W - S() * 1.5);
    }
    function onUp(p) { if (!drag || drag.id !== p.id) return; drag = null; drop(); }

    function drawPoly(c, verts, col, lw, ghost) {
      c.beginPath(); verts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
      if (ghost) { c.setLineDash([6, 6]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); c.setLineDash([]); return; }
      c.fillStyle = col; c.fill(); c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = TP.INK; c.stroke();
    }
    // toy blocks: a pattern per shape, a bevel, and a face that reacts to the wobble
    function drawBody(c, verts, owner, lw, cx, cy, a, kind, look, mood, id) {
      const S0 = S(), base = owner === 1 ? { plank: '#3f8efc', square: '#4fc3f7', tall: '#5c6cf0', tri: '#2fb8d6', trap: '#3f8efc', hex: '#6a8dff', wedge: '#37a6e8', gem: '#4fc3f7' } : { plank: '#ff5d73', square: '#ff8a5c', tall: '#f0508f', tri: '#ff7043', trap: '#ff5d73', hex: '#ff7eb0', wedge: '#f5604d', gem: '#ff8a5c' };
      const path = () => { c.beginPath(); verts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
      path(); c.fillStyle = base[kind]; c.fill();
      c.save(); path(); c.clip();
      c.translate(cx, cy); c.rotate(a);
      c.fillStyle = 'rgba(255,255,255,.17)'; c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = S0 * 0.16; c.lineCap = 'round';
      if (kind === 'plank' || kind === 'tall') { const along = kind === 'plank'; for (let i = -2; i <= 2; i++) { c.beginPath(); const o = i * S0 * 0.9; if (along) { c.moveTo(o - S0 * 0.3, -S0); c.lineTo(o + S0 * 0.3, S0); } else { c.moveTo(-S0, o - S0 * 0.3); c.lineTo(S0, o + S0 * 0.3); } c.stroke(); } }
      else if (kind === 'square' || kind === 'hex') { for (const [x, y] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) { c.beginPath(); c.arc(x * S0, y * S0, S0 * 0.17, 0, 7); c.fill(); } }
      else { for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-S0 * 2, i * S0 * 0.55 + S0 * 0.2); c.lineTo(S0 * 2, i * S0 * 0.55 + S0 * 0.2); c.stroke(); } }
      c.restore();
      // bevel: light from above, shade underneath
      c.save(); path(); c.clip(); c.lineJoin = 'round';
      path(); c.save(); c.translate(0, S0 * 0.2); c.lineWidth = S0 * 0.22; c.strokeStyle = 'rgba(255,255,255,.45)'; c.stroke(); c.restore();
      path(); c.save(); c.translate(0, -S0 * 0.2); c.lineWidth = S0 * 0.22; c.strokeStyle = 'rgba(27,31,46,.22)'; c.stroke(); c.restore();
      c.restore();
      path(); c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = TP.INK; c.stroke();
      // the face stays upright so it reads at any angle
      const t = performance.now() / 1000, blink = (t + id * 1.7) % 3.6 < 0.12, fy = kind === 'tri' ? cy + S0 * 0.1 : cy;
      for (const e of [-1, 1]) {
        const ex = cx + e * S0 * 0.27, ey = fy - S0 * 0.1;
        if (blink) { U.line(c, ex - S0 * 0.14, ey, ex + S0 * 0.14, ey, 2.2, TP.INK); continue; }
        U.disc(c, ex, ey, S0 * (mood === 'scared' ? 0.23 : 0.19), '#fff', 1.6);
        U.circle(c, ex + look[0] * S0 * 0.07, ey + look[1] * S0 * 0.07, S0 * (mood === 'scared' ? 0.06 : 0.1), TP.INK);
      }
      if (mood === 'scared') U.disc(c, cx, fy + S0 * 0.28, S0 * 0.13, '#3a1f2b', 1.6);
      else { c.beginPath(); c.arc(cx, fy + S0 * 0.13, S0 * 0.18, 0.25, Math.PI - 0.25); c.lineWidth = 2.4; c.strokeStyle = TP.INK; c.stroke(); }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, s = S();
      c.save();
      c.translate(W / 2, H / 2); c.rotate(rot); c.translate(-W / 2, -H / 2);
      if (shake || wob) c.translate(Math.sin(performance.now() / 30) * wob * 1.5, 0);
      // sky gets darker as the tower climbs
      const hgt = U.clamp(-cam / (H * 3), 0, 1);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `hsl(${255 - hgt * 30},${60 + hgt * 10}%,${82 - hgt * 50}%)`); g.addColorStop(1, `hsl(${265 - hgt * 20},70%,${92 - hgt * 40}%)`);
      c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
      { const sx = W * 0.19, sy = H * 0.2 + cam * 0.05; U.circle(c, sx, sy, W * 0.12, `rgba(255,236,170,${0.4 - hgt * 0.2})`); U.circle(c, sx, sy, W * 0.07, hgt < 0.4 ? '#ffe27a' : '#f3f0ff'); }
      for (let i = 0; i < 4; i++) { const t0 = performance.now() / 1000, x = ((i * 173 + t0 * (7 + i * 3)) % (W + 160)) - 80, y = H * (0.12 + i * 0.17) - cam * 0.25; c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x, y, 34, 12, 0, 0, 7); c.ellipse(x + 18, y - 8, 22, 13, 0, 0, 7); c.ellipse(x - 17, y - 3, 18, 10, 0, 0, 7); c.fill(); }
      for (let i = 0; i < 30; i++) { const x = (i * 131.7) % W, y = ((i * 89.3 + cam * 0.3) % (H * 1.2) + H * 1.2) % (H * 1.2) - H * 0.1; U.circle(c, x, y, i % 4 === 0 ? 2.2 : 1.2, `rgba(255,255,255,${0.25 + hgt * 0.5})`); }
      if (!world) { c.restore(); return; }
      const cy = camY();
      // two ranges of hills behind the table
      for (let layer = 0; layer < 2; layer++) {
        const gy = H * (0.82 + layer * 0.07) - cam * (0.25 + layer * 0.2);
        c.beginPath(); c.moveTo(-10, H * 2); for (let x = -10; x <= W + 20; x += 20) c.lineTo(x, gy + Math.sin(x * 0.017 + layer * 2.4) * 34 + Math.sin(x * 0.041 + layer) * 12); c.lineTo(W + 20, H * 2); c.closePath();
        U.ink(c, layer ? '#6fbf73' : '#9bd6a0', lw * 0.8);
      }
      c.save(); c.translate(0, cy);
      // ground far below + platform pillar
      U.box(c, base.x - base.bw * 0.32, s * 1.4, base.bw * 0.64, H * 2, 0, '#5b5288', lw);
      for (let y = s * 3; y < H * 1.5; y += s * 1.4) U.line(c, base.x - base.bw * 0.32, y, base.x + base.bw * 0.32, y, 2, 'rgba(0,0,0,.15)', 'butt');
      drawPoly(c, base.wv, '#4a4370', lw);
      U.box(c, base.x - base.bw / 2 + 6, 5, base.bw - 12, s * 0.3, 4, 'rgba(255,255,255,.18)', 0);
      // height guide
      const t = topY();
      if (pieces.length) {
        c.setLineDash([4, 8]); U.line(c, 0, t, W, t, 1.5, 'rgba(255,255,255,.4)'); c.setLineDash([]);
      }
      for (const b of pieces) {
        const scared = !b.gone && (Math.hypot(b.vx, b.vy) > 14 || Math.abs(b.w) > 0.25 || phase === 'done');
        const lx = phase === 'aim' && hang ? U.clamp((hang.x - b.x) / 60, -1, 1) : 0;
        c.save();
        if (b.pop) { c.translate(b.x, b.y); c.scale(1 + b.pop * 0.08, 1 - b.pop * 0.06); c.translate(-b.x, -b.y); }
        drawBody(c, b.wv, b.owner, lw * 0.9, b.x, b.y, b.a, b.kind, [lx, phase === 'aim' ? -0.8 : 0.2], scared ? 'scared' : 'happy', b.id);
        c.restore();
      }
      // hanging piece + drop guide
      if (phase === 'aim' && hang) {
        const y = hangY(), ca = Math.cos(hang.a), sa = Math.sin(hang.a);
        const vv = hang.verts.map(([x, yy]) => [hang.x + x * ca - yy * sa, y + x * sa + yy * ca]);
        U.line(c, hang.x, y - s * 2.6, hang.x, y, 2, 'rgba(255,255,255,.6)');
        U.line(c, hang.x, y - s * 9, hang.x, y - s * 2.6, 2, 'rgba(255,255,255,.6)');
        U.disc(c, hang.x, y - s * 2.6, s * 0.24, '#ffd23f', lw * 0.7);
        c.setLineDash([3, 9]); U.line(c, hang.x, y + s * 1.2, hang.x, t, 2, 'rgba(255,255,255,.45)'); c.setLineDash([]);
        drawBody(c, vv, turn, lw * 0.9, hang.x, y, hang.a, hang.sh.k, [0, 1], 'happy', 0);
      }
      c.restore();
      // count
      const fs = U.clamp(W * 0.035, 12, 15);
      U.otext(c, String(placed), W / 2, api.inset.t + fs * 3.4, fs * 2.4, '#fff');
      if (phase === 'aim' && !(api.bot && turn === 2)) {
        const rb = rotBtn();
        U.disc(c, rb.x, rb.y + lw, rb.r, 'rgba(0,0,0,.25)', 0);
        U.disc(c, rb.x, rb.y, rb.r, '#fff', lw);
        c.beginPath(); c.arc(rb.x, rb.y, rb.r * 0.48, -0.3, Math.PI * 1.35); c.lineWidth = rb.r * 0.16; c.strokeStyle = TP.INK; c.lineCap = 'round'; c.stroke();
        const ax = rb.x + Math.cos(-0.3) * rb.r * 0.48, ay = rb.y + Math.sin(-0.3) * rb.r * 0.48;
        c.beginPath(); c.moveTo(ax - rb.r * 0.2, ay - rb.r * 0.12); c.lineTo(ax + rb.r * 0.12, ay + rb.r * 0.05); c.lineTo(ax + rb.r * 0.12, ay - rb.r * 0.32); c.closePath(); c.fillStyle = TP.INK; c.fill();
        if (api.round === 0 && placed < 2) U.pill(c, 'SLIDE · LET GO TO DROP', W / 2, H - api.inset.b - fs * 4.6, fs, 'rgba(27,31,46,.6)', '#fff', false, W * 0.7);
      }
      if (phase === 'done') U.otext(c, 'TIMBER!', W / 2, H * 0.4, fs * 3, '#ffd23f');
      c.restore();
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { pieces, phase, turn, hang }; } };
  },
});
