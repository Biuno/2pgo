TP.register({
  isNew: true,
  id: 'diggers', name: 'Gold Diggers', color: '#c98a4e', target: 2, realtime: true, pointDelay: 1.9,
  how: 'Swipe to dig. Grab gems. Push a boulder to flatten your rival.',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#8a5a36'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#4a2f22'; c.fillRect(0, h * 0.62, w * 0.6, h * 0.24);
    TP.drawGem(c, w * 0.7, h * 0.3, w * 0.16, '#3fe0ff', 5); TP.drawGem(c, w * 0.3, h * 0.28, w * 0.1, '#ff5d9e', 4);
    TP.drawBuddy(c, w * 0.3, h * 0.72, w * 0.17, TP.P1, { lw: 5, mood: 'happy', lx: 1 });
    U.disc(c, w * 0.74, h * 0.72, w * 0.16, '#9aa2b8', 6);
  },
  create(api) {
    const U = TP.util, TIME = 45, COLS = 7, ROWS = 11;
    let grid, P, rocks, ctrl, timeLeft, endT, pops, botS, specks;
    const G = () => { const W = api.W, H = api.H, s = Math.min((W - 16) / COLS, (H - api.inset.t - api.inset.b - H * 0.16) / ROWS); return { s, x0: (W - s * COLS) / 2, y0: (H - s * ROWS) / 2 }; };
    const idx = (x, y) => y * COLS + x;
    const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
    const rockAt = (x, y) => rocks.find(r => r.x === x && r.y === y);
    const playerAt = (x, y) => [1, 2].find(p => P[p].x === x && P[p].y === y);

    function reset() {
      // cells: 0 dirt, 1 tunnel, 2 dirt with a gem, 3 dirt with a big gold nugget
      grid = new Array(COLS * ROWS).fill(0);
      P = {};
      for (const p of [1, 2]) { const x = 3, y = p === 1 ? ROWS - 1 : 0; P[p] = { x, y, fx: x, fy: y, k: 1, face: { x: 0, y: p === 1 ? -1 : 1 }, dir: null, score: 0, stun: 0, safe: 0, dig: 0 }; grid[idx(x, y)] = 1; }
      // the same layout for both, turned half round
      const free = [];
      for (let i = 0; i < Math.floor(COLS * ROWS / 2); i++) { const x = i % COLS, y = (i / COLS) | 0; if (!(y < 2 && Math.abs(x - 3) < 2)) free.push(i); }
      U.shuffle(free);
      const both = (i, f) => { f(i % COLS, (i / COLS) | 0); f(COLS - 1 - i % COLS, ROWS - 1 - ((i / COLS) | 0)); };
      rocks = [];
      free.slice(0, 8).forEach(i => both(i, (x, y) => { grid[idx(x, y)] = 2; }));
      free.slice(8, 12).forEach(i => both(i, (x, y) => rocks.push({ x, y, fx: x, fy: y, k: 1, v: null, owner: 0, spin: 0 })));
      grid[idx(3, (ROWS - 1) / 2)] = 3; grid[idx(1, 5)] = 3; grid[idx(5, 5)] = 3;
      ctrl = {}; timeLeft = TIME; endT = 0; pops = []; botS = { t: 0 };
      if (!specks) specks = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: U.rand(1, 3.5) }));
    }

    function onDown(p) { const s = api.bot ? 1 : p.side; ctrl[p.id] = { s, bx: p.x, by: p.y }; }
    function onMove(p) {
      const k = ctrl[p.id]; if (!k) return;
      const dx = p.x - k.bx, dy = p.y - k.by;
      if (Math.hypot(dx, dy) < 18) return;
      P[k.s].dir = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
      // the anchor trails the finger so a turn needs only a short swipe
      k.bx = p.x - P[k.s].dir.x * 6; k.by = p.y - P[k.s].dir.y * 6;
    }
    function onUp(p) { const k = ctrl[p.id]; if (k) { P[k.s].dir = null; delete ctrl[p.id]; } }

    function keyDir(p) {
      const K = api.keys, set = p === 1 ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['w', 's', 'a', 'd'];
      const v = [[0, -1], [0, 1], [-1, 0], [1, 0]];
      for (let i = 0; i < 4; i++) if (K.has(set[i])) return { x: v[i][0], y: v[i][1] };
      return null;
    }
    // bot: shortest route to the best gem, with tunnels cheaper than dirt
    function botDir() {
      const me = P[2], seen = new Array(COLS * ROWS).fill(false), q = [[me.x, me.y, null, 0]];
      seen[idx(me.x, me.y)] = true;
      let best = null;
      while (q.length) {
        const [x, y, first, d] = q.shift();
        const v = grid[idx(x, y)];
        if (first && v >= 2) { const sc = (v === 3 ? 3 : 1) / (d + 1); if (!best || sc > best.sc) best = { first, sc }; }
        for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (inside(nx, ny) && !seen[idx(nx, ny)] && !rockAt(nx, ny)) { seen[idx(nx, ny)] = true; q.push([nx, ny, first || { x: dx, y: dy }, d + 1]); }
        }
      }
      // shove a boulder if the rival is in its path
      if (api.diff > 0) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (rockAt(me.x + dx, me.y + dy)) {
        for (let k = 2; k < 8; k++) { const x = me.x + dx * k, y = me.y + dy * k; if (!inside(x, y) || rockAt(x, y)) break; if (P[1].x === x && P[1].y === y) return { x: dx, y: dy }; if (grid[idx(x, y)] !== 1) break; }
      }
      return best ? best.first : null;
    }

    function step(p, d) {
      const me = P[p], nx = me.x + d.x, ny = me.y + d.y;
      me.face = d;
      if (!inside(nx, ny) || playerAt(nx, ny)) return;
      const r = rockAt(nx, ny);
      if (r) {
        const bx = nx + d.x, by = ny + d.y;
        if (r.v || !inside(bx, by) || rockAt(bx, by) || grid[idx(bx, by)] >= 2) return;
        r.v = d; r.owner = p; me.fx = me.x; me.fy = me.y; me.k = 1; api.sfx('wall'); api.shake(3); return;
      }
      const v = grid[idx(nx, ny)];
      me.fx = me.x; me.fy = me.y; me.x = nx; me.y = ny; me.k = 0; me.dig = v !== 1 ? 1 : 0;
      grid[idx(nx, ny)] = 1;
      const g = G(), px = g.x0 + (nx + 0.5) * g.s, py = g.y0 + (ny + 0.5) * g.s;
      if (v !== 1) { api.burst(px, py, '#c98a4e', 6, 0.45); api.sfx('place'); }
      if (v >= 2) { const n = v === 3 ? 3 : 1; me.score += n; api.sfx('score'); api.buzz(15); api.burst(px, py, v === 3 ? '#ffd23f' : '#3fe0ff', 14, 0.7); pops.push({ x: px, y: py, text: `+${n}`, p, t: 0, gold: v === 3 }); }
    }

    function update(dt) {
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const a = P[1].score, b = P[2].score; api.point(a > b ? 1 : b > a ? 2 : 0, `${a} : ${b} gems`); } return; }
      timeLeft -= dt;
      const left = grid.some(v => v >= 2);
      if (timeLeft <= 0 || !left) { timeLeft = Math.max(0, timeLeft); endT = 1.2; api.sfx('go'); }
      for (const p of [1, 2]) {
        const me = P[p], bot = api.bot && p === 2;
        me.stun = Math.max(0, me.stun - dt); me.safe = Math.max(0, me.safe - dt);
        const sp = (me.dig ? 4.6 : 7) * (bot ? [0.6, 0.78, 0.95][api.diff] : 1);
        me.k = Math.min(1, me.k + dt * sp);
        if (me.k >= 1 && !me.stun) { const d = bot ? botDir() : me.dir || keyDir(p); if (d) step(p, d); }
      }
      for (const r of rocks) {
        if (!r.v) continue;
        r.spin += dt * 10; r.k = Math.min(1, r.k + dt * 10);
        if (r.k < 1) continue;
        const nx = r.x + r.v.x, ny = r.y + r.v.y;
        if (!inside(nx, ny) || rockAt(nx, ny) || grid[idx(nx, ny)] !== 1) { r.v = null; api.sfx('hit'); api.shake(4); continue; }
        r.fx = r.x; r.fy = r.y; r.x = nx; r.y = ny; r.k = 0;
        const hit = playerAt(nx, ny);
        if (hit && !P[hit].safe) {
          const v = P[hit], lost = Math.min(3, v.score), g = G(), px = g.x0 + (nx + 0.5) * g.s, py = g.y0 + (ny + 0.5) * g.s;
          v.stun = 2; v.safe = 3.5; v.score -= lost; if (hit !== r.owner) P[r.owner].score += lost;
          api.shake(10); api.buzz(70); api.sfx('bad'); api.burst(px, py, '#ffd23f', 24, 1.1);
          pops.push({ x: px, y: py, text: hit === r.owner ? 'OOPS!' : `CRUSHED! +${lost}`, p: r.owner, t: 0 });
        }
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      c.fillStyle = '#3b2a3f'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.2);
      if (!P) return;
      const g = G(), s = g.s;
      U.box(c, g.x0 - 7, g.y0 - 7, s * COLS + 14, s * ROWS + 14, 14, '#5a3a28', lw * 1.4);
      c.save(); c.beginPath(); c.rect(g.x0, g.y0, s * COLS, s * ROWS); c.clip();
      const soil = c.createLinearGradient(0, g.y0, 0, g.y0 + s * ROWS); soil.addColorStop(0, '#b07640'); soil.addColorStop(0.5, '#8f5c34'); soil.addColorStop(1, '#b07640');
      c.fillStyle = soil; c.fillRect(g.x0, g.y0, s * COLS, s * ROWS);
      for (const k of specks) U.circle(c, g.x0 + k.x * s * COLS, g.y0 + k.y * s * ROWS, k.r, 'rgba(60,30,15,.3)');
      // tunnels, joined up into passages
      for (const [grow, col] of [[0.06, '#6b4428'], [0, '#3d281f']]) {
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          if (grid[idx(x, y)] !== 1) continue;
          const cx = g.x0 + x * s, cy = g.y0 + y * s, e = s * grow;
          U.box(c, cx + s * 0.06 - e, cy + s * 0.06 - e, s * 0.88 + e * 2, s * 0.88 + e * 2, s * 0.3, col, 0);
          c.fillStyle = col;
          if (x < COLS - 1 && grid[idx(x + 1, y)] === 1) c.fillRect(cx + s * 0.6, cy + s * 0.06 - e, s * 0.8, s * 0.88 + e * 2);
          if (y < ROWS - 1 && grid[idx(x, y + 1)] === 1) c.fillRect(cx + s * 0.06 - e, cy + s * 0.6, s * 0.88 + e * 2, s * 0.8);
        }
      }
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const v = grid[idx(x, y)]; if (v < 2) continue;
        const cx = g.x0 + (x + 0.5) * s, cy = g.y0 + (y + 0.5) * s, tw = Math.sin(t * 3 + x * 2 + y) * 0.5 + 0.5;
        TP.drawGem(c, cx, cy, s * (v === 3 ? 0.36 : 0.24), v === 3 ? '#ffd23f' : (x + y) % 2 ? '#3fe0ff' : '#ff5d9e', lw * 0.7);
        c.save(); c.globalAlpha = tw; U.line(c, cx + s * 0.2, cy - s * 0.32, cx + s * 0.2, cy - s * 0.18, 2, '#fff'); U.line(c, cx + s * 0.13, cy - s * 0.25, cx + s * 0.27, cy - s * 0.25, 2, '#fff'); c.restore();
      }
      for (const r of rocks) {
        const x = g.x0 + (U.lerp(r.fx, r.x, r.k) + 0.5) * s, y = g.y0 + (U.lerp(r.fy, r.y, r.k) + 0.5) * s, R = s * 0.43;
        U.circle(c, x + 3, y + 5, R, 'rgba(0,0,0,.35)');
        U.disc(c, x, y, R, '#9aa2b8', lw);
        U.circle(c, x - R * 0.3, y - R * 0.35, R * 0.28, '#c3c9da');
        for (let i = 0; i < 3; i++) U.circle(c, x + Math.cos(r.spin + i * 2.3) * R * 0.5, y + Math.sin(r.spin + i * 2.3) * R * 0.5, R * 0.13, '#727a94');
      }
      for (const p of [1, 2]) {
        const me = P[p], k = me.k, x = g.x0 + (U.lerp(me.fx, me.x, k) + 0.5) * s, y = g.y0 + (U.lerp(me.fy, me.y, k) + 0.5) * s, flip = p === 2 && api.pvp;
        if (me.safe && !me.stun && Math.floor(t * 10) % 2) continue;
        TP.drawBuddy(c, x, y, s * 0.38, TP.color(p), { flip, lx: me.face.x * (flip ? -1 : 1), ly: me.face.y * (flip ? -1 : 1), mood: me.stun ? 'dizzy' : me.dig ? 'angry' : null, sq: me.stun ? 0.25 : me.dig && k < 1 ? Math.sin(k * Math.PI) * 0.12 : 0, walk: (me.x + me.y + k) * 3 });
        // miner's helmet
        c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI);
        c.beginPath(); c.arc(0, -s * 0.2, s * 0.27, Math.PI, 0); c.closePath(); U.ink(c, '#ffd23f', lw * 0.8); U.disc(c, 0, -s * 0.34, s * 0.08, '#fff', lw * 0.5);
        c.restore();
      }
      c.restore();
      for (const pp of pops) { c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1); U.otext(c, pp.text, U.clamp(pp.x, 70, W - 70), pp.y + (pp.p === 1 ? -1 : 1) * pp.t * 36, s * 0.45 * U.back(Math.min(1, pp.t * 5)), pp.gold ? '#ffd23f' : '#fff', pp.p === 2 && api.pvp); c.restore(); }
      const tl = Math.ceil(timeLeft), edge = g.y0 + s * ROWS + 26;
      U.pill(c, `${P[1].score} GEMS`, W / 2, edge, 13, TP.P1, '#fff');
      U.pill(c, `${P[2].score} GEMS`, W / 2, H - edge, 13, TP.P2, '#fff', api.pvp);
      U.pill(c, `${tl}s`, W * 0.76, edge, 12, tl <= 5 ? '#ff5d73' : TP.INK, '#fff');
      if (timeLeft > TIME - 3.5) { U.pill(c, 'SWIPE AND HOLD TO DIG', W / 2, H * 0.66, 12, TP.INK, '#fff'); if (api.pvp) U.pill(c, 'SWIPE AND HOLD TO DIG', W / 2, H * 0.34, 12, TP.INK, '#fff', true); }
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { a: P[1].score, b: P[2].score }; } };
  },
});
TP.drawGem = function (c, x, y, r, col, lw) {
  const U = TP.util;
  c.beginPath(); c.moveTo(x, y + r); c.lineTo(x - r, y - r * 0.15); c.lineTo(x - r * 0.55, y - r * 0.75); c.lineTo(x + r * 0.55, y - r * 0.75); c.lineTo(x + r, y - r * 0.15); c.closePath(); U.ink(c, col, lw);
  c.beginPath(); c.moveTo(x, y + r * 0.8); c.lineTo(x - r * 0.45, y - r * 0.15); c.lineTo(x, y - r * 0.7); c.lineTo(x + r * 0.2, y - r * 0.15); c.closePath(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill();
};
