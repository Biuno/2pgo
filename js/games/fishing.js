TP.register({
  isNew: true,
  id: 'fishing', name: 'Fishing Frenzy', color: '#22c3e6', target: 1, realtime: true, pointDelay: 1.8,
  how: 'Hold to drop your hook, slide to steer, let go to reel in. Most points in 40 s wins.',
  keys: 'Blue ← → ↓  ·  Red A D W',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#1e8fc4'; c.fillRect(0, 0, w, h);
    U.line(c, w * 0.3, 0, w * 0.3, h * 0.5, 4, '#fff');
    c.beginPath(); c.arc(w * 0.36, h * 0.5, w * 0.06, 0, Math.PI); c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke();
    TP.drawFish(c, w * 0.6, h * 0.62, w * 0.2, '#ffb400', -1, 0, 5);
    TP.drawFish(c, w * 0.34, h * 0.83, w * 0.11, '#ff5d73', 1, 0, 4);
    TP.drawFish(c, w * 0.68, h * 0.25, w * 0.09, '#7ee08a', 1, 0, 4);
  },
  create(api) {
    const U = TP.util, TIME = 40;
    let P, fish, timeLeft, endT, pops, spawnT, bubbles, botS;
    const KIND = {
      small: { s: 0.045, v: 1, sp: 0.2, col: ['#ff8a3d', '#7ee08a', '#ff5d9e'] },
      mid: { s: 0.068, v: 2, sp: 0.16, col: ['#a66bff', '#ffd23f'] },
      big: { s: 0.105, v: 5, sp: 0.11, col: ['#f26b4e'] },
      boot: { s: 0.055, v: 0, sp: 0.07, col: ['#8a5a36'] },
      jelly: { s: 0.055, v: -2, sp: 0.06, col: ['#ff9be0'] },
    };
    const A = () => { const W = api.W, H = api.H; return { y1: H - api.inset.b - H * 0.12, y2: api.inset.t + H * 0.12, reach: H * 0.56 }; };
    const hookY = p => { const a = A(); return p === 1 ? a.y1 - P[1].len : a.y2 + P[2].len; };

    function spawn(type, x) {
      const W = api.W, H = api.H;
      if (!type) { const r = Math.random(); type = r < 0.45 ? 'small' : r < 0.67 ? 'mid' : r < 0.77 ? 'big' : r < 0.88 ? 'boot' : 'jelly'; }
      const k = KIND[type], dir = Math.random() < 0.5 ? 1 : -1;
      fish.push({ type, dir, x: x !== undefined ? x : dir > 0 ? -W * 0.15 : W * 1.15, y: H * U.rand(0.28, 0.72), s: W * k.s, v: W * k.sp * U.rand(0.75, 1.25), col: U.pick(k.col), ph: U.rand(0, 6), by: null });
    }
    function reset() {
      P = {};
      for (const p of [1, 2]) P[p] = { x: api.W / 2, tx: api.W / 2, len: 10, hold: null, got: null, score: 0, zap: 0 };
      fish = []; pops = []; timeLeft = TIME; endT = 0; spawnT = 0.5; botS = { t: 1, target: null };
      for (let i = 0; i < 8; i++) spawn(['small', 'small', 'small', 'mid', 'mid', 'big', 'boot', 'jelly'][i], api.W * U.rand(0.05, 0.95));
      bubbles = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: U.rand(1.5, 4.5), s: U.rand(0.02, 0.06) }));
    }

    function onDown(p) { const s = api.bot ? 1 : p.side; P[s].hold = p.id; P[s].tx = p.x; }
    function onMove(p) { for (const q of [1, 2]) if (P[q].hold === p.id) P[q].tx = p.x; }
    function onUp(p) { for (const q of [1, 2]) if (P[q].hold === p.id) P[q].hold = null; }

    function botThink(dt) {
      const me = P[2], d = api.diff, a = A();
      botS.t -= dt;
      if (me.got) { me.drop = false; return; }
      if (botS.t <= 0) {
        botS.t = U.rand(0.5, 1) * [2, 1.3, 0.8][d];
        let best = null;
        for (const f of fish) { const v = KIND[f.type].v; if (v <= 0 || f.by || f.x < 0 || f.x > api.W || f.y - a.y2 > a.reach) continue; const sc = v - (f.y - a.y2) / a.reach * 2 + Math.random() * 2; if (!best || sc > best.sc) best = { f, sc }; }
        botS.target = best && best.f;
      }
      const f = botS.target;
      me.drop = false;
      if (!f || f.by || !fish.includes(f)) return;
      const t = (f.y - a.y2 - me.len) / (api.H * 0.55);
      const px = f.x + f.dir * f.v * Math.max(0, t) * [0.3, 0.75, 1][d];
      me.tx = px; me.drop = Math.abs(me.x - px) < f.s * 1.5 && me.len < f.y - a.y2 + f.s;
    }

    function update(dt) {
      const a = A(), W = api.W, H = api.H, K = api.keys;
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      for (const f of fish) if (!f.by) {
        f.x += f.dir * f.v * dt; f.ph += dt * 3;
        f.y += Math.sin(f.ph * (f.type === 'jelly' ? 0.8 : 0.4)) * (f.type === 'jelly' ? 26 : 6) * dt;
      }
      fish = fish.filter(f => f.by || (f.x > -W * 0.25 && f.x < W * 1.25));
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const x = P[1].score, y = P[2].score; api.point(x > y ? 1 : y > x ? 2 : 0, `${x} : ${y} points`); } return; }
      timeLeft -= dt; spawnT -= dt;
      if (spawnT <= 0 && fish.length < 11) { spawn(); spawnT = U.rand(0.35, 0.8); }
      if (timeLeft <= 0) { timeLeft = 0; endT = 1.2; api.sfx('go'); }
      if (api.bot) botThink(dt);
      for (const p of [1, 2]) {
        const me = P[p], bot = api.bot && p === 2;
        me.zap = Math.max(0, me.zap - dt);
        const l = K.has(p === 1 ? 'ArrowLeft' : 'a'), r = K.has(p === 1 ? 'ArrowRight' : 'd'), dn = K.has(p === 1 ? 'ArrowDown' : 'w');
        if (!bot && (l || r)) me.tx = me.x + ((r ? 1 : 0) - (l ? 1 : 0)) * 80;
        me.x += U.clamp(me.tx - me.x, -W * 0.9 * dt, W * 0.9 * dt); me.x = U.clamp(me.x, 24, W - 24);
        const lower = !me.got && !me.zap && (bot ? me.drop : me.hold !== null || dn);
        const weight = me.got ? { small: 1, mid: 0.75, big: 0.42, boot: 0.35, jelly: 1 }[me.got.type] : 1.6;
        me.len = U.clamp(me.len + (lower ? H * 0.55 : -H * 0.6 * weight) * dt, 10, a.reach);
        const hy = hookY(p);
        if (!me.got && !me.zap && me.len > 24) {
          for (const f of fish) {
            if (Math.hypot(f.x - me.x, f.y - hy) > f.s * 0.85 || f.by === p) continue;
            if (f.type === 'jelly') { me.zap = 1.4; me.score = Math.max(0, me.score - 2); api.sfx('bad'); api.shake(5); api.buzz(60); api.burst(f.x, f.y, '#ff9be0', 16); pops.push({ x: f.x, y: f.y, text: 'ZAP! −2', p, t: 0 }); break; }
            if (f.by) { P[f.by].got = null; pops.push({ x: f.x, y: f.y, text: 'STOLEN!', p, t: 0 }); api.shake(4); }
            f.by = p; me.got = f; api.sfx('hit'); api.buzz(20); api.burst(f.x, f.y, '#fff', 10, 0.6); break;
          }
        }
        const f = me.got;
        if (f) {
          f.x = me.x; f.y = hookY(p) + (p === 1 ? f.s * 0.5 : -f.s * 0.5);
          if (me.len <= 11) {
            const v = KIND[f.type].v; me.score += v; me.got = null;
            fish = fish.filter(q => q !== f);
            api.sfx(v ? 'score' : 'bad'); api.burst(me.x, hookY(p), v >= 5 ? '#ffd23f' : TP.color(p), v >= 5 ? 24 : 10, v >= 5 ? 1 : 0.6);
            pops.push({ x: me.x, y: hookY(p), text: v ? `+${v}` : 'OLD BOOT!', p, t: 0, gold: v >= 5 });
          }
        }
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#37b6d8'); g.addColorStop(0.5, '#14668f'); g.addColorStop(1, '#37b6d8');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (!P) return;
      const a = A();
      // light shafts and caustics
      for (let i = 0; i < 5; i++) { const x = (i + 0.5) / 5 * W + Math.sin(t * 0.4 + i) * 20; c.beginPath(); c.moveTo(x - 12, 0); c.lineTo(x + 12, 0); c.lineTo(x + 55, H); c.lineTo(x - 5, H); c.fillStyle = 'rgba(255,255,255,.05)'; c.fill(); }
      for (const e of [0, 1]) for (let i = 0; i < 9; i++) {
        const x = (i + 0.5) / 9 * W, y = e ? H : 0, dir = e ? -1 : 1, len = H * (0.05 + (i * 37 % 7) / 120);
        if (i > 2 && i < 6) continue;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.sin(t + i) * 16, y + dir * len * 0.6, x + Math.sin(t * 1.3 + i) * 10, y + dir * len);
        c.lineWidth = 7; c.lineCap = 'round'; c.strokeStyle = '#2f9e62'; c.stroke();
      }
      for (const b of bubbles) { c.beginPath(); c.arc(b.x * W + Math.sin(t + b.y * 9) * 6, (((b.y - t * b.s) % 1) + 1) % 1 * H, b.r, 0, 7); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.45)'; c.stroke(); }
      for (const f of fish) if (!f.by) drawThing(c, f, t);
      for (const p of [1, 2]) {
        const me = P[p], dir = p === 1 ? -1 : 1, by = p === 1 ? a.y1 : a.y2, hy = hookY(p);
        U.line(c, me.x, by, me.x + (me.zap ? Math.sin(t * 60) * 5 : 0), hy, 2.2, me.zap ? '#ffe680' : '#fff');
        c.save(); c.translate(me.x, hy); if (p === 2) c.scale(1, -1);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -10); c.arc(-8, -10, 8, 0, -Math.PI, true); c.lineWidth = 6.5; c.strokeStyle = TP.INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#f4f7fb'; c.stroke();
        c.restore();
        if (me.got) drawThing(c, me.got, t);
        // boat with its angler
        const bob = Math.sin(t * 2 + p * 2) * 3, bw = W * 0.2, y = by - dir * 16 + bob;
        const r = U.clamp(W * 0.055, 15, 28);
        TP.drawBuddy(c, me.x, y - dir * r * 0.2, r, TP.color(p), { flip: p === 2 && api.pvp, mood: me.zap ? 'dizzy' : me.got ? 'happy' : null, ly: p === 2 && api.pvp ? -1 : dir });
        c.save(); c.translate(me.x, y + (p === 2 && !api.pvp ? 1 : -dir) * r * 0.75); if (p === 2 && api.pvp) c.rotate(Math.PI);
        c.beginPath(); c.moveTo(-bw / 2, -6); c.quadraticCurveTo(0, 2, bw / 2, -6); c.quadraticCurveTo(bw * 0.38, 20, 0, 20); c.quadraticCurveTo(-bw * 0.38, 20, -bw / 2, -6); c.closePath(); U.ink(c, '#b8733f', lw);
        U.line(c, -bw * 0.34, 6, bw * 0.34, 6, 3, TP.color(p)); c.restore();
      }
      for (const pp of pops) { c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1); U.otext(c, pp.text, U.clamp(pp.x, 60, W - 60), pp.y + (pp.p === 1 ? -1 : 1) * pp.t * 40, U.clamp(W * 0.06, 18, 30) * U.back(Math.min(1, pp.t * 5)), pp.gold ? '#ffd23f' : '#fff', pp.p === 2 && api.pvp); c.restore(); }
      const fs = U.clamp(W * 0.036, 11, 15), tl = Math.ceil(timeLeft);
      U.pill(c, `${P[1].score}`, 32, H / 2 + fs * 1.4, fs * 1.2, TP.P1, '#fff');
      U.pill(c, `${P[2].score}`, 32, H / 2 - fs * 1.4, fs * 1.2, TP.P2, '#fff', api.pvp);
      U.pill(c, `${tl}s`, W - 34, H / 2, fs, tl <= 5 ? '#ff5d73' : TP.INK, '#fff');
      if (timeLeft > TIME - 3.5) { U.pill(c, 'HOLD TO DROP YOUR HOOK', W / 2, H * 0.64, fs, TP.INK, '#fff'); if (api.pvp) U.pill(c, 'HOLD TO DROP YOUR HOOK', W / 2, H * 0.36, fs, TP.INK, '#fff', true); }
    }

    function drawThing(c, f, t) {
      const lw = TP.lw, s = f.s;
      if (f.type === 'boot') {
        c.save(); c.translate(f.x, f.y); c.rotate(Math.sin(f.ph) * 0.2);
        c.beginPath(); c.moveTo(-s * 0.5, -s * 0.8); c.lineTo(s * 0.15, -s * 0.8); c.lineTo(s * 0.15, 0); c.quadraticCurveTo(s * 0.9, 0, s * 0.9, s * 0.6); c.lineTo(-s * 0.5, s * 0.6); c.closePath(); U.ink(c, f.col, lw);
        U.box(c, -s * 0.55, s * 0.5, s * 1.5, s * 0.22, s * 0.1, '#4a3020', lw * 0.6);
        c.restore();
      } else if (f.type === 'jelly') {
        c.save(); c.translate(f.x, f.y);
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * s * 0.28, 0); c.quadraticCurveTo(i * s * 0.28 + Math.sin(t * 4 + i) * 8, s * 0.6, i * s * 0.28, s * 1.1); c.lineWidth = 3; c.strokeStyle = f.col; c.stroke(); }
        const sq = 1 + Math.sin(t * 4 + f.ph) * 0.08;
        c.beginPath(); c.ellipse(0, 0, s * 0.85 * sq, s * 0.75 / sq, 0, Math.PI, 0); c.closePath(); U.ink(c, f.col, lw);
        for (const e of [-1, 1]) U.circle(c, e * s * 0.25, -s * 0.22, s * 0.09, TP.INK);
        c.restore();
      } else {
        if (f.type === 'big') { c.save(); c.globalAlpha = 0.25 + Math.sin(t * 5) * 0.1; U.circle(c, f.x, f.y, s * 1.2, '#ffd23f'); c.restore(); }
        TP.drawFish(c, f.x, f.y, s, f.col, f.dir, Math.sin(f.ph * 3), lw);
      }
    }

    return { reset, update, draw, onDown, onMove, onUp, get _s() { return { a: P[1].score, b: P[2].score }; } };
  },
});

TP.drawFish = function (c, x, y, s, col, dir, wag, lw) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.scale(dir, 1);
  c.beginPath(); c.moveTo(-s * 0.7, 0); c.lineTo(-s * 1.3, -s * 0.5 + wag * s * 0.15); c.quadraticCurveTo(-s * 1.05, 0, -s * 1.3, s * 0.5 + wag * s * 0.15); c.closePath(); U.ink(c, col, lw);
  c.beginPath(); c.moveTo(-s * 0.2, -s * 0.5); c.quadraticCurveTo(s * 0.05, -s * 0.95, s * 0.35, -s * 0.5); U.ink(c, col, lw);
  c.beginPath(); c.ellipse(0, 0, s * 0.85, s * 0.6, 0, 0, 7); U.ink(c, col, lw);
  c.beginPath(); c.ellipse(-s * 0.05, s * 0.22, s * 0.55, s * 0.24, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
  for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(-s * 0.3 + i * s * 0.25, -s * 0.05, s * 0.22, -1, 1); c.lineWidth = Math.max(1, s * 0.05); c.strokeStyle = 'rgba(0,0,0,.2)'; c.stroke(); }
  U.disc(c, s * 0.45, -s * 0.14, s * 0.2, '#fff', lw * 0.6); U.circle(c, s * 0.5, -s * 0.14, s * 0.1, TP.INK);
  U.line(c, s * 0.62, s * 0.2, s * 0.8, s * 0.12, lw * 0.7, TP.INK);
  c.restore();
};
