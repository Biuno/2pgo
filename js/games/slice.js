TP.register({
  id: 'slice', name: 'Slice Duel', color: '#ff9f1c', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Swipe to slice the fruit on your side. Skip the bombs! Most slices in 15 seconds wins.',
  icon(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7a4a2a'); g.addColorStop(1, '#5a341c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3; for (let y = h * 0.25; y < h; y += h * 0.25) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    TP.drawFruit(c, 0, w * 0.34, h * 0.6, h * 0.17, 0.4, 0);
    TP.drawFruit(c, 1, w * 0.68, h * 0.34, h * 0.13, -0.3, 0);
    TP.drawFruit(c, 2, w * 0.7, h * 0.72, h * 0.12, 0.2, 0);
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(w * 0.12, h * 0.86); c.quadraticCurveTo(w * 0.45, h * 0.5, w * 0.9, h * 0.14); c.lineWidth = 16; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke();
  },
  create(api) {
    const U = TP.util, ROUND = 15;
    let side, time, sched, nextSpawn, phase;
    const hh = () => api.H / 2;
    const R = () => Math.min(api.W * 0.075, hh() * 0.1);
    const grav = () => hh() * 1.7;

    function newSide() { return { fruit: [], bits: [], splats: [], trails: new Map(), score: 0, flash: 0, botCd: 0.6, botTrail: null, combo: null }; }
    function reset() {
      side = { 1: newSide(), 2: newSide() }; time = ROUND; phase = 'play'; nextSpawn = 0.4;
    }

    // both halves get the same throws, so it is fair
    function spawn() {
      const n = Math.random() < 0.25 ? 3 : Math.random() < 0.55 ? 2 : 1, W = api.W, h = hh();
      const items = [];
      for (let i = 0; i < n; i++) {
        const bomb = time < ROUND - 2 && Math.random() < 0.13;
        const x = W * U.rand(0.15, 0.85), apex = h * U.rand(0.55, 0.85);
        const vy = -Math.sqrt(2 * grav() * apex), vx = (W / 2 - x) * U.rand(0.2, 0.6);
        items.push({ kind: bomb ? -1 : U.randi(0, 5), x, y: h + R() * 1.5, vx, vy, rot: U.rand(0, 6), vr: U.rand(-3, 3), delay: i * U.rand(0.05, 0.25) });
      }
      for (const s of [1, 2]) for (const it of items) side[s].fruit.push({ ...it, cut: false, id: Math.random() });
      api.sfx('tick');
    }

    // local coordinates inside a player's half: x across, y down from the centre line toward the player
    const toLocal = (s, x, y) => (s === 1 ? [x, y - api.H / 2] : [api.W - x, api.H / 2 - y]);
    const toScreen = (s, x, y) => (s === 1 ? [x, y + api.H / 2] : [api.W - x, api.H / 2 - y]);

    function segHit(ax, ay, bx, by, cx, cy, r) {
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = U.clamp(((cx - ax) * dx + (cy - ay) * dy) / l2, 0, 1);
      return Math.hypot(ax + dx * t - cx, ay + dy * t - cy) < r;
    }
    function cut(s, f, ang) {
      const sd = side[s], r = R() * (f.kind === 0 ? 1.25 : 1);
      f.cut = true;
      const [sx, sy] = toScreen(s, f.x, f.y);
      if (f.kind < 0) {
        sd.score = Math.max(0, sd.score - 3); sd.flash = 1;
        api.sfx('bad'); api.shake(8); api.buzz([60, 40, 60]);
        api.burst(sx, sy, '#3b3f4f', 18, 1.2, 1.4); api.burst(sx, sy, '#ffd23f', 10, 1.4);
        sd.bits.push({ boom: true, x: f.x, y: f.y, t: 0 });
        return;
      }
      sd.score++;
      const n = Math.cos(ang + Math.PI / 2), m = Math.sin(ang + Math.PI / 2), sp = R() * 3;
      for (const e of [-1, 1]) sd.bits.push({ kind: f.kind, x: f.x + n * e * 3, y: f.y + m * e * 3, vx: f.vx * 0.5 + n * e * sp, vy: f.vy * 0.3 + m * e * sp - R() * 2, rot: ang, vr: e * 4, half: e, t: 0, r });
      sd.splats.push({ x: f.x, y: f.y, r: r * U.rand(1.1, 1.6), col: TP.FRUIT[f.kind].flesh, t: 0, seed: Math.random() * 6 });
      api.burst(sx, sy, TP.FRUIT[f.kind].flesh, 8, 0.8, 1);
      api.sfx('hit'); api.buzz(8);
    }
    function swipe(s, ax, ay, bx, by) {
      const sd = side[s]; let n = 0;
      const ang = Math.atan2(by - ay, bx - ax);
      for (const f of sd.fruit) {
        if (f.cut || f.delay > 0) continue;
        const r = R() * (f.kind === 0 ? 1.25 : 1) * 1.1;
        if (segHit(ax, ay, bx, by, f.x, f.y, r)) { cut(s, f, ang); if (f.kind >= 0) n++; }
      }
      return n;
    }

    function onDown(p) {
      if (phase !== 'play') return;
      const s = api.bot ? 1 : p.side, [x, y] = toLocal(s, p.x, p.y);
      side[s].trails.set(p.id, { pts: [[x, y, 0]], hits: 0 });
    }
    function onMove(p) {
      const s = api.bot ? 1 : p.side, tr = side[s] && side[s].trails.get(p.id);
      if (!tr || phase !== 'play') return;
      const [x, y] = toLocal(s, p.x, p.y), last = tr.pts[tr.pts.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) < 3) return;
      tr.hits += swipe(s, last[0], last[1], x, y);
      tr.pts.push([x, y, 0]); if (tr.pts.length > 14) tr.pts.shift();
      if (tr.hits >= 3 && !tr.combo) { tr.combo = true; side[s].score += 1; side[s].combo = { t: 0, x, y, n: tr.hits }; api.sfx('score'); }
    }
    function onUp(p) { for (const s of [1, 2]) side[s] && side[s].trails.delete(p.id); }

    function botThink(dt) {
      const sd = side[2];
      sd.botCd -= dt;
      if (sd.botTrail) {
        const bt = sd.botTrail; bt.t += dt;
        const k = Math.min(1, bt.t / 0.12), x = U.lerp(bt.ax, bt.bx, k), y = U.lerp(bt.ay, bt.by, k);
        const last = bt.pts[bt.pts.length - 1];
        swipe(2, last[0], last[1], x, y); bt.pts.push([x, y, 0]);
        if (bt.t > 0.22) sd.botTrail = null;
        return;
      }
      if (sd.botCd > 0) return;
      const h = hh(), live = sd.fruit.filter(f => !f.cut && f.delay <= 0 && f.kind >= 0 && f.y < h * 0.85);
      if (!live.length) return;
      // swipe the slowest (near apex) fruit; sometimes miss, sometimes blunder into a bomb
      live.sort((a, b) => Math.abs(a.vy) - Math.abs(b.vy));
      const f = live[0], hit = Math.random() < [0.55, 0.76, 0.93][api.diff];
      const ang = U.rand(-0.8, 0.8) + (Math.random() < 0.5 ? 0 : Math.PI), L = R() * 3.2;
      const ox = hit ? 0 : U.rand(1.6, 2.4) * R() * (Math.random() < 0.5 ? -1 : 1);
      const cx = f.x + f.vx * 0.06 + ox, cy = f.y + f.vy * 0.06;
      sd.botTrail = { ax: cx - Math.cos(ang) * L, ay: cy - Math.sin(ang) * L, bx: cx + Math.cos(ang) * L, by: cy + Math.sin(ang) * L, t: 0, pts: [] };
      sd.botTrail.pts.push([sd.botTrail.ax, sd.botTrail.ay, 0]);
      sd.botCd = [0.5, 0.32, 0.18][api.diff] + U.rand(0, 0.2);
    }

    function stepSide(s, dt) {
      const sd = side[s], g = grav(), h = hh();
      for (const f of sd.fruit) {
        if (f.delay > 0) { f.delay -= dt; continue; }
        f.vy += g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
      }
      sd.fruit = sd.fruit.filter(f => !f.cut && f.y < h + R() * 3);
      for (const b of sd.bits) { b.t += dt; if (!b.boom) { b.vy += g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; } }
      sd.bits = sd.bits.filter(b => (b.boom ? b.t < 0.6 : b.y < h + R() * 3));
      for (const sp of sd.splats) sp.t += dt;
      sd.splats = sd.splats.filter(sp => sp.t < 3);
      for (const tr of sd.trails.values()) for (const pt of tr.pts) pt[2] += dt;
      if (sd.botTrail) for (const pt of sd.botTrail.pts) pt[2] += dt;
      sd.flash = Math.max(0, sd.flash - dt * 2.5);
      if (sd.combo) { sd.combo.t += dt; if (sd.combo.t > 1) sd.combo = null; }
    }

    function update(dt) {
      for (const s of [1, 2]) stepSide(s, dt);
      if (phase !== 'play') return;
      time -= dt;
      if (api.bot) botThink(dt);
      nextSpawn -= dt;
      if (nextSpawn <= 0 && time > 1.2) { spawn(); nextSpawn = U.rand(0.75, 1.15) * (time < 5 ? 0.8 : 1); }
      if (time <= 0) {
        time = 0; phase = 'done';
        const a = side[1].score, b = side[2].score;
        api.point(a === b ? 0 : a > b ? 1 : 2, `${a} : ${b} slices`);
      }
    }
    function updateAfterPoint(dt) { for (const s of [1, 2]) stepSide(s, dt); }

    function drawTrail(c, pts, col) {
      const fresh = pts.filter(p => p[2] < 0.16);
      if (fresh.length < 2) return;
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = 1; i < fresh.length; i++) {
        const k = i / fresh.length, [x0, y0] = fresh[i - 1], [x1, y1] = fresh[i];
        U.line(c, x0, y0, x1, y1, 3 + k * 12, col + '55');
        U.line(c, x0, y0, x1, y1, 1.5 + k * 5, '#fff');
      }
    }

    function drawHalf(c, s) {
      const W = api.W, h = hh(), sd = side[s], lw = TP.lw, col = TP.color(s), r = R();
      // dark wooden board
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6e4325'); g.addColorStop(1, '#4e2d17');
      c.fillStyle = g; c.fillRect(0, 0, W, h);
      const pl = h / 4;
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; c.fillRect(0, i * pl, W, pl);
        U.line(c, 0, i * pl, W, i * pl, 2, 'rgba(0,0,0,.35)', 'butt');
        c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1.2; c.beginPath(); for (let x = 0; x <= W; x += 18) c.lineTo(x, i * pl + pl * 0.55 + Math.sin(x * 0.03 + i * 2) * 5); c.stroke();
      }
      const vg = c.createLinearGradient(0, h, 0, h * 0.4); vg.addColorStop(0, col + '40'); vg.addColorStop(1, col + '00');
      c.fillStyle = vg; c.fillRect(0, h * 0.4, W, h * 0.6);
      for (const sp of sd.splats) {
        c.save(); c.globalAlpha = 0.5 * (1 - sp.t / 3); c.fillStyle = sp.col;
        c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = sp.r * (0.7 + 0.3 * Math.sin(sp.seed + i * 2.3)); c.lineTo(sp.x + Math.cos(a) * rr, sp.y + Math.sin(a) * rr * 0.8); } c.fill();
        for (let i = 0; i < 4; i++) { const a = sp.seed + i * 1.7; U.circle(c, sp.x + Math.cos(a) * sp.r * 1.5, sp.y + Math.sin(a) * sp.r * 1.2, sp.r * 0.15, sp.col); }
        c.restore();
      }
      // score in the player's corner of the half
      const fs = U.clamp(W * 0.1, 26, 44);
      U.otext(c, String(sd.score), W / 2, fs * 1.5, fs, '#fff');
      if (sd.combo) { c.save(); c.globalAlpha = U.clamp((1 - sd.combo.t) * 3, 0, 1); U.otext(c, `COMBO +1`, U.clamp(sd.combo.x, W * 0.25, W * 0.75), sd.combo.y - r * 2 - sd.combo.t * 30, r * 0.9, '#ffd23f'); c.restore(); }
      for (const f of sd.fruit) {
        if (f.delay > 0) continue;
        if (f.kind < 0) TP.drawBomb(c, f.x, f.y, r, f.rot, lw);
        else TP.drawFruit(c, f.kind, f.x, f.y, r * (f.kind === 0 ? 1.25 : 1), f.rot, lw);
      }
      for (const b of sd.bits) {
        if (b.boom) { const k = b.t / 0.6; U.circle(c, b.x, b.y, r * (1 + k * 4), `rgba(255,190,60,${0.7 * (1 - k)})`); U.circle(c, b.x, b.y, r * (0.6 + k * 2.5), `rgba(255,255,220,${0.9 * (1 - k)})`); continue; }
        TP.drawFruit(c, b.kind, b.x, b.y, b.r, b.rot, lw, b.half);
      }
      for (const tr of sd.trails.values()) drawTrail(c, tr.pts, col);
      if (sd.botTrail) drawTrail(c, sd.botTrail.pts, col);
      if (sd.flash) { c.fillStyle = `rgba(255,80,80,${sd.flash * 0.35})`; c.fillRect(0, 0, W, h); U.otext(c, '-3', W / 2, h * 0.5, fs * 1.2, '#ff5d73'); }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw;
      if (!side) { c.fillStyle = '#5a341c'; c.fillRect(0, 0, W, H); return; }
      c.save(); c.translate(0, H / 2); drawHalf(c, 1); c.restore();
      c.save(); c.translate(W, H / 2); c.rotate(Math.PI); drawHalf(c, 2); c.restore();
      // centre timer bar
      const bw = W * 0.86, k = U.clamp(time / ROUND, 0, 1), bh = Math.max(10, lw * 3.5);
      U.box(c, W / 2 - bw / 2, H / 2 - bh / 2, bw, bh, bh / 2, '#2a2f45', lw * 0.8);
      U.box(c, W / 2 - bw / 2 + 2, H / 2 - bh / 2 + 2, Math.max(0, (bw - 4) * k), bh - 4, (bh - 4) / 2, time < 4 ? '#ff5d73' : '#ffd23f', 0);
      const ts = U.clamp(W * 0.04, 12, 16);
      U.pill(c, String(Math.ceil(time)), W / 2, H / 2, ts, TP.INK);
      if (api.round === 0 && time > ROUND - 2.5) {
        U.pill(c, 'SWIPE TO SLICE', W / 2, H - api.inset.b - H * 0.08, ts, 'rgba(27,31,46,.75)');
        if (api.pvp) U.pill(c, 'SWIPE TO SLICE', W / 2, api.inset.t + H * 0.08, ts, 'rgba(27,31,46,.75)', '#fff', true);
      }
    }

    return { reset, update, updateAfterPoint, draw, onDown, onMove, onUp, get _s() { return { a: side[1].score, b: side[2].score, time }; } };
  },
});

TP.FRUIT = [
  { skin: '#2fa84f', dark: '#1d7a37', flesh: '#ff4d6d', rind: '#e6f7c8', seeds: '#2b1d14' }, // melon
  { skin: '#ff9f1c', dark: '#e07a00', flesh: '#ffc163', rind: '#fff1d0' },                    // orange
  { skin: '#ff3b4e', dark: '#c8202f', flesh: '#fff3c4', rind: '#fff9e2', seeds: '#6b3a1a' }, // apple
  { skin: '#ffe14d', dark: '#e5b800', flesh: '#fff59d', rind: '#fffbe0' },                    // lemon
  { skin: '#8a6a3f', dark: '#6b4f2a', flesh: '#7ed957', rind: '#d9f5c0', seeds: '#1b1f2e' }, // kiwi
  { skin: '#8e5bd6', dark: '#6a3cb0', flesh: '#e2c7ff', rind: '#f5ecff' },                    // plum
];
/* whole fruit, or one half (half = -1 / 1) showing the cut face */
TP.drawFruit = function (c, kind, x, y, r, rot, lw, half) {
  const U = TP.util, F = TP.FRUIT[kind], INK = TP.INK;
  lw = lw || Math.max(2, r * 0.12);
  c.save(); c.translate(x, y); c.rotate(rot || 0);
  if (half) {
    c.beginPath(); c.arc(0, 0, r, half > 0 ? 0 : Math.PI, half > 0 ? Math.PI : Math.PI * 2); c.closePath();
    c.fillStyle = F.skin; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.88, half > 0 ? 0 : Math.PI, half > 0 ? Math.PI : Math.PI * 2); c.closePath(); c.fillStyle = F.rind; c.fill();
    c.beginPath(); c.arc(0, 0, r * 0.76, half > 0 ? 0 : Math.PI, half > 0 ? Math.PI : Math.PI * 2); c.closePath(); c.fillStyle = F.flesh; c.fill();
    if (kind === 1 || kind === 3) for (let i = 1; i < 4; i++) { const a = (half > 0 ? 0 : Math.PI) + i * Math.PI / 4; U.line(c, 0, 0, Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 1.5, 'rgba(255,255,255,.7)'); }
    if (F.seeds) for (let i = 0; i < 5; i++) { const a = (half > 0 ? 0.3 : Math.PI + 0.3) + i * 0.6, d = kind === 4 ? r * 0.35 : r * 0.45; c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.9, r * 0.06, r * 0.1, a, 0, 7); c.fillStyle = F.seeds; c.fill(); }
    if (kind === 4) U.circle(c, 0, half * r * 0.04, r * 0.16, '#f4ffe6');
    U.line(c, -r, 0, r, 0, lw, INK);
    c.restore(); return;
  }
  if (kind === 3) { c.beginPath(); c.ellipse(0, 0, r * 1.12, r * 0.86, 0, 0, 7); c.fillStyle = F.skin; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); U.disc(c, r * 1.12, 0, r * 0.16, F.skin, lw * 0.8); }
  else U.disc(c, 0, 0, r, F.skin, lw);
  c.save(); c.beginPath(); if (kind === 3) c.ellipse(0, 0, r * 1.12, r * 0.86, 0, 0, 7); else c.arc(0, 0, r - lw / 2, 0, 7); c.clip();
  if (kind === 0) for (let i = -3; i <= 3; i++) { c.beginPath(); c.ellipse(i * r * 0.32, 0, r * 0.09, r * 1.05, 0, 0, 7); c.fillStyle = F.dark; c.fill(); }
  if (kind === 1) { c.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 18; i++) { const a = i * 2.4, d = r * (0.3 + (i % 3) * 0.2); c.fillRect(Math.cos(a) * d, Math.sin(a) * d, 2, 2); } }
  if (kind === 4) { c.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 14; i++) { const a = i * 2.1, d = r * (0.2 + (i % 4) * 0.2); c.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1.5, 3); } }
  const sh = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1); sh.addColorStop(0, 'rgba(255,255,255,.3)'); sh.addColorStop(1, 'rgba(0,0,0,.18)');
  c.fillStyle = sh; c.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
  c.restore();
  c.beginPath(); c.ellipse(-r * 0.35, -r * 0.45, r * 0.25, r * 0.12, -0.6, 0, 7); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
  if (kind === 2 || kind === 5 || kind === 1) {
    U.line(c, 0, -r * 0.85, r * 0.08, -r * 1.2, lw * 0.9, '#6b3a1a');
    if (kind !== 5) { c.beginPath(); c.ellipse(r * 0.32, -r * 1.05, r * 0.28, r * 0.13, -0.5, 0, 7); U.ink(c, '#4fc264', lw * 0.6); }
  }
  c.restore();
};
TP.drawBomb = function (c, x, y, r, rot, lw) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.rotate(rot * 0.3);
  U.disc(c, 0, 0, r, '#2a2f45', lw);
  U.circle(c, -r * 0.35, -r * 0.35, r * 0.25, 'rgba(255,255,255,.3)');
  U.box(c, -r * 0.28, -r * 1.15, r * 0.56, r * 0.32, r * 0.08, '#4a4f6a', lw * 0.7);
  c.beginPath(); c.moveTo(0, -r * 1.15); c.quadraticCurveTo(r * 0.35, -r * 1.55, r * 0.6, -r * 1.35); c.lineWidth = lw * 0.9; c.strokeStyle = '#c9a26a'; c.stroke();
  const t = performance.now() / 60;
  for (let i = 0; i < 6; i++) { const a = i + t, d = r * (0.15 + (i % 2) * 0.15); U.circle(c, r * 0.6 + Math.cos(a) * d, -r * 1.35 + Math.sin(a) * d, r * 0.1, i % 2 ? '#ffd23f' : '#ff8a3d'); }
  U.otext(c, '!', 0, r * 0.05, r * 0.9, '#ff5d73');
  c.restore();
};
