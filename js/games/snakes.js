TP.register({
  id: 'snakes', name: 'Snake Duel', color: '#2a3566', target: 3, realtime: true, hud: 'field', pointDelay: 1.4,
  how: 'Tap left or right side to turn. Don\'t crash!',
  keys: 'Blue arrows  ·  Red W A S D',
  icon(c, w, h) {
    const U = TP.util, s = w / 8;
    U.box(c, w * 0.08, h * 0.08, w * 0.84, h * 0.84, 22, '#323f78');
    const trail = (pts, p) => {
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s));
      c.lineWidth = s * 0.62 + 12; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = s * 0.62; c.strokeStyle = TP.color(p); c.stroke();
      const [hx, hy] = pts[pts.length - 1]; U.disc(c, hx * s, hy * s, s * 0.5, TP.color(p));
    };
    trail([[1.5, 6.5], [4, 6.5], [4, 4.5], [6, 4.5]], 1);
    trail([[6.5, 1.5], [3, 1.5], [3, 3.2]], 2);
  },
  create(api) {
    const U = TP.util;
    let g, grid, cols, rows, cs, ox, oy, sn, acc, crash = [];
    const TICK = 0.085;
    const L = d => [d[1], -d[0]], R = d => [-d[1], d[0]];
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];

    function layout() {
      const W = api.W, H = api.H, t = api.inset.t + 10, b = api.inset.b + 10;
      cs = Math.max(10, Math.floor(Math.min(W, H) / 22));
      cols = Math.floor((W - 20) / cs); rows = Math.floor((H - t - b) / cs);
      ox = Math.floor((W - cols * cs) / 2); oy = Math.floor(t + (H - t - b - rows * cs) / 2);
    }

    function reset() {
      layout();
      grid = new Uint8Array(cols * rows);
      const mx = Math.floor(cols / 2);
      sn = {
        1: { x: mx, y: rows - 3, dir: [0, -1], q: [], dead: false, path: [[mx, rows - 3]] },
        2: { x: cols - 1 - mx, y: 2, dir: [0, 1], q: [], dead: false, path: [[cols - 1 - mx, 2]] },
      };
      grid[sn[1].y * cols + sn[1].x] = 1; grid[sn[2].y * cols + sn[2].x] = 2;
      acc = 0; crash = [];
    }
    function resize() { /* keep the round going; redraw uses stored grid */ }

    const blocked = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows || grid[y * cols + x] !== 0;

    function flood(x, y, extraBlock, limit) {
      if (blocked(x, y)) return 0;
      const seen = new Uint8Array(cols * rows);
      if (extraBlock) for (const [bx, by] of extraBlock) if (bx >= 0 && by >= 0 && bx < cols && by < rows) seen[by * cols + bx] = 1;
      const st = [y * cols + x]; seen[y * cols + x] = 1; let n = 0;
      while (st.length && n < limit) {
        const i = st.pop(); n++;
        const cx = i % cols, cy = (i / cols) | 0;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ax, ny = cy + ay;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const j = ny * cols + nx;
          if (seen[j] || grid[j]) continue;
          seen[j] = 1; st.push(j);
        }
      }
      return n;
    }

    function botChoose() {
      const s = sn[2], o = sn[1];
      const opts = [s.dir, L(s.dir), R(s.dir)];
      const oppNext = [o.dir, L(o.dir), R(o.dir)].map(d => [o.x + d[0], o.y + d[1]]);
      if (api.diff === 0 && Math.random() < 0.8 && !blocked(s.x + s.dir[0], s.y + s.dir[1])) return;
      let best = s.dir, bs = -Infinity;
      for (const d of opts) {
        const nx = s.x + d[0], ny = s.y + d[1];
        if (blocked(nx, ny)) continue;
        let sc = flood(nx, ny, null, 2000);
        if (oppNext.some(p => p[0] === nx && p[1] === ny)) sc -= api.diff === 2 ? 50 : 10;
        if (api.diff === 2) sc -= flood(o.x + o.dir[0], o.y + o.dir[1], [[nx, ny]], 2000) * 0.25;
        if (same(d, s.dir)) sc += 3;
        sc += Math.random() * [40, 10, 1][api.diff];
        if (sc > bs) { bs = sc; best = d; }
      }
      s.q = [best];
    }

    function step() {
      if (api.bot) botChoose();
      const heads = {};
      for (const k of [1, 2]) {
        const s = sn[k];
        while (s.q.length) {
          const d = s.q.shift();
          if (!(d[0] === -s.dir[0] && d[1] === -s.dir[1]) && !same(d, s.dir)) { s.dir = d; break; }
        }
        heads[k] = [s.x + s.dir[0], s.y + s.dir[1]];
      }
      for (const k of [1, 2]) sn[k].dead = blocked(heads[k][0], heads[k][1]);
      if (same(heads[1], heads[2])) sn[1].dead = sn[2].dead = true;
      for (const k of [1, 2]) {
        const s = sn[k];
        if (s.dead) {
          crash.push({ x: heads[k][0], y: heads[k][1], k });
          api.shake(10); api.buzz(40);
          api.burst(ox + heads[k][0] * cs + cs / 2, oy + heads[k][1] * cs + cs / 2, TP.color(k), 20, 1.1);
          continue;
        }
        s.x = heads[k][0]; s.y = heads[k][1]; s.path.push([s.x, s.y]);
        grid[s.y * cols + s.x] = k;
      }
      if (sn[1].dead || sn[2].dead) {
        if (sn[1].dead && sn[2].dead) api.point(0, 'Both crashed');
        else api.point(sn[1].dead ? 2 : 1);
      }
    }

    function update(dt) {
      acc += dt;
      while (acc >= TICK) { acc -= TICK; step(); if (!api.playing) break; }
    }

    function queue(k, d) {
      const s = sn[k]; if (s.q.length >= 3) return;
      s.q.push(d);
    }
    function turn(k, left) {
      const s = sn[k];
      const base = s.q.length ? s.q[s.q.length - 1] : s.dir;
      queue(k, left ? L(base) : R(base));
    }

    function onDown(p) {
      let left = p.x < api.W / 2;
      if (p.side === 2 && api.pvp) left = !left;
      turn(p.side, left);
    }
    function onKey(k) {
      const map1 = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      const map2 = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      if (map1[k]) queue(1, map1[k]);
      if (map2[k]) queue(api.bot ? 1 : 2, map2[k]);
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2a0f3d'); bg.addColorStop(0.5, '#0d1030'); bg.addColorStop(1, '#0a2340');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.07);
      if (!grid) return;
      // arena with a glowing grid
      const aw = cols * cs, ah = rows * cs;
      U.box(c, ox - 5, oy - 5, aw + 10, ah + 10, cs * 0.5, 'rgba(10,12,40,.85)', 0);
      c.save(); c.beginPath(); U.rr(c, ox - 4, oy - 4, aw + 8, ah + 8, cs * 0.5); c.clip();
      c.lineWidth = 1;
      for (let x = 0; x <= cols; x++) { c.strokeStyle = x % 4 === 0 ? 'rgba(120,160,255,.16)' : 'rgba(120,160,255,.06)'; c.beginPath(); c.moveTo(ox + x * cs, oy); c.lineTo(ox + x * cs, oy + ah); c.stroke(); }
      for (let y = 0; y <= rows; y++) { c.strokeStyle = y % 4 === 0 ? 'rgba(120,160,255,.16)' : 'rgba(120,160,255,.06)'; c.beginPath(); c.moveTo(ox, oy + y * cs); c.lineTo(ox + aw, oy + y * cs); c.stroke(); }
      // slow scan line
      const sy = oy + ((t * 60) % (ah + 80)) - 40, sg = c.createLinearGradient(0, sy - 40, 0, sy + 40);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(160,200,255,.06)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sg; c.fillRect(ox, sy - 40, aw, 80);
      c.restore();
      for (const [k, col] of [[0, 'rgba(255,93,115,.55)'], [1, 'rgba(63,142,252,.55)']]) {
        c.save(); c.beginPath(); U.rr(c, ox - 4, oy - 4, aw + 8, ah + 8, cs * 0.5); c.lineWidth = 3; c.strokeStyle = col;
        c.setLineDash([aw + ah + 8, aw + ah + 8]); c.lineDashOffset = k ? 0 : aw + ah + 8; c.stroke(); c.restore();
      }
      U.fieldScore(c, api, ox + aw / 2, oy + ah * 0.25, oy + ah * 0.75, Math.min(W, H) * 0.34, 'rgba(255,255,255,.06)');
      const P = ([x, y]) => [ox + x * cs + cs / 2, oy + y * cs + cs / 2];
      const frac = U.clamp(acc / TICK, 0, 1);
      const tw = cs * 0.5;
      for (const k of [1, 2]) {
        const sk = sn[k], path = sk.path, col = TP.color(k);
        const pts = path.map(P);
        if (!sk.dead) { const [hx, hy] = P([sk.x, sk.y]); pts.push([hx + sk.dir[0] * cs * frac, hy + sk.dir[1] * cs * frac]); }
        const trace = () => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (pts.length === 1) c.lineTo(pts[0][0] + 0.1, pts[0][1]); };
        c.lineCap = 'round'; c.lineJoin = 'round';
        trace(); c.lineWidth = tw * 2.6; c.strokeStyle = col + '22'; c.stroke();
        c.lineWidth = tw * 1.6; c.strokeStyle = col + '44'; c.stroke();
        c.lineWidth = tw; c.strokeStyle = col; c.stroke();
        c.setLineDash([cs * 0.6, cs * 1.4]); c.lineDashOffset = -t * cs * 6; c.lineWidth = tw * 0.3; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(); c.setLineDash([]);
        // head
        const [hx, hy] = pts[pts.length - 1], [dx, dy] = sk.dir;
        U.circle(c, hx, hy, cs * 1.1, col + '33');
        c.save(); c.translate(hx, hy); c.rotate(Math.atan2(dy, dx)); c.scale(1.6, 1.6);
        // a flicking tongue
        if ((t * 2 + k) % 1.4 < 0.35) { U.line(c, cs * 0.55, 0, cs * 0.95, 0, 2, '#ff9ab0'); U.line(c, cs * 0.95, 0, cs * 1.15, -cs * 0.18, 1.6, '#ff9ab0'); U.line(c, cs * 0.95, 0, cs * 1.15, cs * 0.18, 1.6, '#ff9ab0'); }
        c.beginPath(); c.moveTo(cs * 0.62, 0); c.quadraticCurveTo(cs * 0.4, -cs * 0.55, -cs * 0.3, -cs * 0.42); c.lineTo(-cs * 0.3, cs * 0.42); c.quadraticCurveTo(cs * 0.4, cs * 0.55, cs * 0.62, 0); c.closePath();
        U.ink(c, col, lw * 0.7);
        for (const e of [-1, 1]) { U.disc(c, cs * 0.14, e * cs * 0.24, cs * 0.21, '#fff', lw * 0.35); U.circle(c, cs * 0.21, e * cs * 0.24, cs * 0.11, TP.INK); }
        c.restore();
      }
      for (const cr of crash) {
        const [x, y] = P([cr.x, cr.y]), age = (performance.now() - (cr.t0 || (cr.t0 = performance.now()))) / 1000;
        for (let i = 0; i < 3; i++) { const k = age * 2.2 - i * 0.18; if (k > 0 && k < 1) U.ring(c, x, y, cs * (1 + k * 5), 4 * (1 - k), `rgba(255,210,63,${1 - k})`); }
        c.beginPath();
        for (let a = 0; a < 16; a++) { const an = a * Math.PI / 8 + age, rr = a % 2 ? cs * 0.45 : cs * 1.05; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
        c.closePath(); U.ink(c, '#ffd23f');
      }
      if (api.round === 0 && api.pvp && sn[1].path.length < 12) {
        const fs = U.clamp(cs * 0.6, 11, 15);
        U.pill(c, '◀ TAP SIDES TO TURN ▶', W / 2, oy + ah - cs * 2.5, fs, 'rgba(255,255,255,.14)');
        U.pill(c, '◀ TAP SIDES TO TURN ▶', W / 2, oy + cs * 2.5, fs, 'rgba(255,255,255,.14)', '#fff', true);
      } else if (api.round === 0 && api.bot && sn[1].path.length < 12) {
        U.pill(c, '◀ TAP SIDES TO TURN ▶', W / 2, oy + ah - cs * 2.5, U.clamp(cs * 0.6, 11, 15), 'rgba(255,255,255,.14)');
      }
    }

    return { reset, update, draw, onDown, onKey, resize };
  },
});
