TP.register({
  isNew: true,
  id: 'frogs', name: 'Frog Snap', color: '#34d17a', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Tap where to flick your tongue and catch flies. Gold flies score 3. Tap a lily pad to hop. Avoid the wasps!',
  keys: 'Blue ← → aim, ↑ snap  ·  Red A D aim, W snap',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#2f9fb8'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.ellipse(w * 0.3, h * 0.3, w * 0.25, h * 0.08, 0, 0, 7); c.fill();
    TP.drawPad(c, w * 0.42, h * 0.78, w * 0.3, 0.3, 4);
    TP.drawFrog(c, w * 0.42, h * 0.76, w * 0.2, TP.P1, -Math.PI / 2 + 0.5, 4, 0.6);
    U.line(c, w * 0.48, h * 0.6, w * 0.72, h * 0.28, w * 0.04, '#ff8fa3');
    U.disc(c, w * 0.72, h * 0.28, w * 0.04, '#ff8fa3');
    TP.drawFly(c, w * 0.76, h * 0.24, w * 0.06, 0, 4, false);
  },
  create(api) {
    const U = TP.util, TIME = 35;
    let F, flies, spawnT, timeLeft, endT, pops, ripples, aimK, botS, lilies;

    const L = () => {
      const W = api.W, H = api.H, s = Math.min(W * 0.13, H * 0.07, 58);
      return { W, H, s, y1: H - api.inset.b - H * 0.035 - s * 1.2, y2: api.inset.t + H * 0.035 + s * 1.2, reach: H * 0.52 };
    };
    const padX = i => api.W * [0.2, 0.5, 0.8][i];

    function reset() {
      const l = L();
      F = {};
      for (const p of [1, 2]) F[p] = { p, pad: 1, x: padX(1), y: p === 1 ? l.y1 : l.y2, hop: 0, from: 1, a: p === 1 ? -Math.PI / 2 : Math.PI / 2, aim: 0,
        tongue: null, score: 0, stun: 0, blink: 0, gulp: 0 };
      flies = []; spawnT = 0; timeLeft = TIME; endT = 0; pops = []; ripples = []; aimK = { 1: 0, 2: 0 };
      botS = { t: 0.8 };
      lilies = [];
      for (let i = 0; i < 6; i++) lilies.push({ x: U.rand(0.1, 0.9), y: U.rand(0.3, 0.7), r: U.rand(0.05, 0.09), a: U.rand(0, 6), s: U.rand(-0.1, 0.1) });
      for (let i = 0; i < 4; i++) spawn();
    }

    function spawn() {
      const l = L(), r = Math.random(), type = r < 0.13 ? 'gold' : r < 0.27 ? 'wasp' : 'fly';
      const fromL = Math.random() < 0.5;
      flies.push({ type, x: fromL ? -20 : l.W + 20, y: U.rand(l.H * 0.25, l.H * 0.75), vx: (fromL ? 1 : -1) * U.rand(0.08, 0.18) * l.W * (type === 'gold' ? 1.6 : 1),
        ph: U.rand(0, 6), t: 0, caught: null, wig: U.rand(0.6, 1.4) });
    }

    function flick(p, tx, ty) {
      const f = F[p], l = L();
      if (f.tongue || f.hop > 0 || f.stun > 0 || endT) return;
      const a = Math.atan2(ty - f.y, tx - f.x);
      const len = Math.min(l.reach, Math.hypot(tx - f.x, ty - f.y) + l.s * 0.6);
      f.a = a; f.tongue = { a, len, k: 0, out: true, got: null };
      api.sfx('tap');
    }
    function hop(p, i) {
      const f = F[p];
      if (f.tongue || f.hop > 0 || f.pad === i || f.stun > 0) return;
      f.from = f.pad; f.pad = i; f.hop = 1; api.sfx('dash');
    }

    function onDown(ptr) {
      const l = L(), p = api.bot ? 1 : ptr.side, f = F[p];
      for (let i = 0; i < 3; i++) if (Math.hypot(ptr.x - padX(i), ptr.y - f.y) < l.s * 1.1) { if (i !== f.pad) { hop(p, i); return; } }
      flick(p, ptr.x, ptr.y);
    }
    function onKey(k) {
      const snap = (p) => { const f = F[p]; const a = (p === 1 ? -Math.PI / 2 : Math.PI / 2) + aimK[p]; flick(p, f.x + Math.cos(a) * 1000, f.y + Math.sin(a) * 1000); };
      if (k === 'ArrowUp' || k === ' ') snap(1);
      if (k === 'w' && !api.bot) snap(2);
    }

    function botThink(dt) {
      const f = F[2], l = L(), d = api.diff;
      // aim the tongue toward the hovering marker for keyboard players
      botS.t -= dt;
      if (botS.t > 0 || f.tongue || f.hop > 0 || f.stun > 0) return;
      let best = null;
      for (const fl of flies) {
        if (fl.caught) continue;
        const lead = [0.05, 0.12, 0.17][d];
        const px = fl.x + fl.vx * lead, py = fl.y + Math.sin(fl.t * 3 * fl.wig + fl.ph) * l.H * 0.03;
        const dist = Math.hypot(px - f.x, py - f.y);
        if (dist > l.reach * 0.97) continue;
        if (fl.type === 'wasp') continue;
        const val = (fl.type === 'gold' ? 3 : fl.type === 'wasp' ? -2 : 1) - dist / l.reach * 0.4;
        if (!best || val > best.v) best = { x: px, y: py, v: val };
      }
      if (best && best.v > 0) {
        const e = [0.11, 0.05, 0.02][d] * l.H;
        flick(2, best.x + U.rand(-e, e), best.y + U.rand(-e, e));
        botS.t = U.rand(...[[0.7, 1.4], [0.35, 0.8], [0.15, 0.45]][d]);
      } else {
        // move to the pad closest to most flies
        let bp = f.pad, bs = -1;
        for (let i = 0; i < 3; i++) { let sc = 0; for (const fl of flies) if (fl.type !== 'wasp' && Math.hypot(fl.x - padX(i), fl.y - f.y) < l.reach) sc += fl.type === 'gold' ? 3 : 1; if (sc > bs + (i === f.pad ? 0 : 1)) { bs = sc; bp = i; } }
        if (bp !== f.pad && Math.random() < [0.3, 0.6, 0.9][d]) hop(2, bp);
        botS.t = U.rand(0.3, 0.6);
      }
    }

    function update(dt) {
      const l = L();
      for (const r of ripples) r.t += dt; ripples = ripples.filter(r => r.t < 1.2);
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      for (const li of lilies) li.a += li.s * dt;
      // flies wander across the pond
      for (const fl of flies) {
        fl.t += dt;
        if (!fl.caught) { fl.x += fl.vx * dt; fl.y += Math.cos(fl.t * 3 * fl.wig + fl.ph) * l.H * 0.03 * 3 * fl.wig * dt; }
      }
      flies = flies.filter(fl => fl.caught || (fl.x > -40 && fl.x < l.W + 40) || fl.t < 1);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const a = F[1].score, b = F[2].score; api.point(a > b ? 1 : b > a ? 2 : 0, `${a} : ${b} flies`); } }
      else {
        timeLeft -= dt;
        spawnT -= dt;
        if (spawnT <= 0 && flies.length < 9) { spawn(); spawnT = U.rand(0.4, 0.9); }
        if (timeLeft <= 0) { timeLeft = 0; endT = 1.2; api.sfx('go'); }
      }
      // keyboard aim sway
      const K = api.keys;
      for (const p of [1, 2]) {
        const lft = p === 1 ? K.has('ArrowLeft') : K.has('a'), rgt = p === 1 ? K.has('ArrowRight') : K.has('d');
        if (lft || rgt) aimK[p] = U.clamp(aimK[p] + ((rgt ? 1 : 0) - (lft ? 1 : 0)) * (p === 1 ? 1.8 : -1.8) * dt, -1.3, 1.3);
      }
      if (api.bot && !endT) botThink(dt);
      for (const p of [1, 2]) {
        const f = F[p];
        f.stun = Math.max(0, f.stun - dt); f.gulp = Math.max(0, f.gulp - dt * 3);
        f.blink -= dt; if (f.blink < -3) f.blink = 0.12;
        if (f.hop > 0) {
          f.hop = Math.max(0, f.hop - dt * 3.2);
          f.x = U.lerp(padX(f.from), padX(f.pad), U.ease(1 - f.hop));
          if (f.hop === 0) { ripples.push({ x: f.x, y: f.y, t: 0 }); api.sfx('place'); }
        }
        const tg = f.tongue;
        if (!tg) { f.a = U.lerp(f.a, (p === 1 ? -Math.PI / 2 : Math.PI / 2) + (api.keys.size ? aimK[p] : 0), 1 - Math.exp(-6 * dt)); continue; }
        const sp = 7.5;
        if (tg.out) {
          tg.k += sp * dt;
          // the tip sweeps through flies on the way out
          const tx = f.x + Math.cos(tg.a) * tg.len * Math.min(1, tg.k), ty = f.y + Math.sin(tg.a) * tg.len * Math.min(1, tg.k);
          for (const fl of flies) {
            if (fl.caught || tg.got) continue;
            if (Math.hypot(fl.x - tx, fl.y - ty) < l.s * 0.55) {
              fl.caught = p; tg.got = fl; tg.out = false;
              if (fl.type === 'wasp') { f.stun = 1.6; api.sfx('bad'); api.shake(4); api.buzz(60); pops.push({ x: fl.x, y: fl.y, text: 'OUCH!', t: 0, p }); }
              else { api.sfx(fl.type === 'gold' ? 'score' : 'hit'); api.buzz(15); }
              // the other frog's tongue: snap it back when both reach the same fly
            }
          }
          // tongues hitting each other tangle: both retract
          const o = F[p === 1 ? 2 : 1].tongue;
          if (o && o.out && !tg.got) {
            const of = F[p === 1 ? 2 : 1], ox = of.x + Math.cos(o.a) * o.len * Math.min(1, o.k), oy = of.y + Math.sin(o.a) * o.len * Math.min(1, o.k);
            if (Math.hypot(ox - tx, oy - ty) < l.s * 0.35) { tg.out = false; o.out = false; api.sfx('wall'); api.burst(tx, ty, '#ff8fa3', 8, 0.6); }
          }
          if (tg.k >= 1) tg.out = false;
        } else {
          tg.k -= sp * 0.85 * dt;
          if (tg.got) { tg.got.x = f.x + Math.cos(tg.a) * tg.len * Math.max(0, tg.k); tg.got.y = f.y + Math.sin(tg.a) * tg.len * Math.max(0, tg.k); }
          if (tg.k <= 0) {
            if (tg.got) {
              const fl = tg.got, v = fl.type === 'gold' ? 3 : fl.type === 'wasp' ? 0 : 1;
              flies = flies.filter(q => q !== fl);
              if (v) { f.score += v; f.gulp = 1; pops.push({ x: f.x, y: f.y + (p === 1 ? -l.s : l.s), text: `+${v}`, t: 0, p, gold: v === 3 }); api.burst(f.x, f.y, fl.type === 'gold' ? '#ffd23f' : TP.color(p), 10, 0.7); }
            }
            f.tongue = null;
          }
        }
      }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      // pond: deep water with soft caustics
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#26869e'); g.addColorStop(0.5, '#2fa3b9'); g.addColorStop(1, '#26869e');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (!F) return;
      const l = L();
      c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 2;
      for (let i = 0; i < 9; i++) { const y = (i / 9) * H + Math.sin(t * 0.6 + i) * 8; c.beginPath(); for (let x = 0; x <= W; x += 20) { const yy = y + Math.sin(x * 0.03 + t + i) * 4; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); }
      for (const li of lilies) TP.drawPad(c, li.x * W, li.y * H, li.r * W, li.a, lw * 0.6, true);
      // reeds and banks in team colours along each edge
      for (const p of [1, 2]) {
        const y = p === 1 ? H : 0, dir = p === 1 ? -1 : 1;
        c.fillStyle = p === 1 ? 'rgba(63,142,252,.18)' : 'rgba(255,93,115,.18)'; c.fillRect(0, p === 1 ? l.y1 - l.s * 1.4 : 0, W, p === 1 ? H : l.y2 + l.s * 1.4);
        for (let i = 0; i < 14; i++) { const x = (i + 0.5) / 14 * W + Math.sin(i * 7) * 10, hgt = l.s * (0.5 + (i * 37 % 10) / 20); const sw = Math.sin(t * 1.4 + i) * 4; U.line(c, x, y, x + sw, y + dir * hgt, lw * 0.9, '#3f9c4f'); }
      }
      for (const r of ripples) { c.save(); c.globalAlpha = 1 - r.t / 1.2; U.ring(c, r.x, r.y, l.s * (1 + r.t * 1.5), 2, '#fff'); c.restore(); }
      for (const p of [1, 2]) for (let i = 0; i < 3; i++) TP.drawPad(c, padX(i), p === 1 ? l.y1 : l.y2, l.s * 1.05, i * 1.3 + (p === 1 ? 0.6 : 3.7), lw * 0.8);
      // flies
      for (const fl of flies) {
        if (fl.caught && F[fl.caught].tongue && F[fl.caught].tongue.got === fl && fl.type !== 'wasp' && F[fl.caught].tongue.k <= 0) continue;
        TP.drawFly(c, fl.x, fl.y, l.s * (fl.type === 'gold' ? 0.38 : 0.32), t * 40 + fl.ph, lw * 0.6, fl.type === 'gold', fl.type === 'wasp', !!fl.caught);
      }
      // frogs and tongues
      for (const p of [1, 2]) {
        const f = F[p], hopY = f.hop > 0 ? Math.sin(f.hop * Math.PI) * l.s * 0.6 : 0;
        const fy = f.y + (p === 1 ? -hopY : hopY);
        if (f.tongue) {
          const tg = f.tongue, k = Math.max(0, Math.min(1, tg.k)), ex = f.x + Math.cos(tg.a) * tg.len * k, ey = fy + Math.sin(tg.a) * tg.len * k;
          const mx = f.x + Math.cos(tg.a) * l.s * 0.45, my = fy + Math.sin(tg.a) * l.s * 0.45;
          U.line(c, mx, my, ex, ey, l.s * 0.2 + lw, TP.INK); U.line(c, mx, my, ex, ey, l.s * 0.2, '#ff8fa3');
          U.disc(c, ex, ey, l.s * 0.17, '#ff6f8a', lw * 0.6);
        }
        TP.drawFrog(c, f.x, fy, l.s, TP.color(p), f.a, lw, f.tongue ? 1 : f.gulp * 0.5, f.blink > 0, f.stun > 0, 1 + (f.hop > 0 ? Math.sin(f.hop * Math.PI) * 0.15 : 0));
        if (f.stun > 0) for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; U.circle(c, f.x + Math.cos(a) * l.s * 0.7, fy + Math.sin(a) * l.s * 0.3 - l.s * 0.2, l.s * 0.08, '#ffd23f'); }
        // keyboard aim marker
        if (api.keys.size && !f.tongue && (p === 1 || !api.bot)) { const a = (p === 1 ? -Math.PI / 2 : Math.PI / 2) + aimK[p]; c.save(); c.globalAlpha = 0.4; c.setLineDash([4, 8]); U.line(c, f.x, fy, f.x + Math.cos(a) * l.reach, fy + Math.sin(a) * l.reach, 2, '#fff'); c.restore(); }
      }
      for (const pp of pops) { c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1); U.otext(c, pp.text, pp.x, pp.y + (pp.p === 1 ? -1 : 1) * pp.t * 40, l.s * 0.5 * U.back(Math.min(1, pp.t * 5)), pp.gold ? '#ffd23f' : '#fff', pp.p === 2 && api.pvp); c.restore(); }
      // scores and clock
      const fs = U.clamp(W * 0.036, 11, 15), tl = Math.ceil(timeLeft);
      const y1 = l.y1 - l.s * 1.7;
      // fly counts sit at the middle line, each facing its player
      U.pill(c, `${F[1].score}`, W / 2 - fs * 3.6, H / 2, fs * 1.3, '#fff', TP.P1);
      U.pill(c, `${F[2].score}`, W / 2 + fs * 3.6, H / 2, fs * 1.3, '#fff', TP.P2, api.pvp);
      c.save(); c.globalAlpha = 0.9; U.pill(c, `${tl}s`, W / 2, H / 2, fs, tl <= 5 ? '#ff5d73' : TP.INK, '#fff', false); c.restore();
      if (api.round === 0 && timeLeft > TIME - 3.5) {
        U.pill(c, 'TAP TO FLICK YOUR TONGUE', W / 2, y1, fs, TP.INK, '#fff');
        if (api.pvp) U.pill(c, 'TAP TO FLICK YOUR TONGUE', W / 2, l.y2 + l.s * 1.7, fs, TP.INK, '#fff', true);
      }
    }

    return { reset, update, draw, onDown, onKey, get _s() { return { a: F[1].score, b: F[2].score }; } };
  },
});

TP.drawPad = function (c, x, y, r, a, lw, faint) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, 0.25, Math.PI * 2 - 0.05); c.closePath();
  c.fillStyle = faint ? 'rgba(76,186,96,.75)' : '#4cba60'; c.fill();
  if (!faint) { c.lineWidth = lw; c.strokeStyle = TP.INK; c.stroke(); }
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = Math.max(1, r * 0.05);
  for (let i = 1; i < 6; i++) { const b = 0.25 + i * (Math.PI * 2 - 0.3) / 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * r * 0.85, Math.sin(b) * r * 0.85); c.stroke(); }
  if (!faint) U.circle(c, -r * 0.3, -r * 0.35, r * 0.18, 'rgba(255,255,255,.18)');
  c.restore();
};

TP.drawFly = function (c, x, y, s, flap, lw, gold, wasp, held) {
  const U = TP.util;
  c.save(); c.translate(x, y);
  const wa = held ? 0.2 : Math.sin(flap) * 0.6;
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (const e of [-1, 1]) { c.save(); c.rotate(e * (0.5 + wa)); c.beginPath(); c.ellipse(e * s * 0.15, -s * 0.7, s * 0.35, s * 0.65, 0, 0, 7); c.fill(); c.lineWidth = lw * 0.5; c.strokeStyle = 'rgba(27,31,46,.4)'; c.stroke(); c.restore(); }
  if (wasp) {
    U.disc(c, 0, 0, s * 0.62, '#ffd23f', lw);
    c.save(); c.beginPath(); c.arc(0, 0, s * 0.58, 0, 7); c.clip(); c.fillStyle = TP.INK; c.fillRect(-s * 0.35, -s, s * 0.22, s * 2); c.fillRect(s * 0.1, -s, s * 0.22, s * 2); c.restore();
    U.line(c, s * 0.6, 0, s * 0.95, 0, lw, TP.INK);
  } else {
    U.disc(c, 0, 0, s * 0.55, gold ? '#ffd23f' : '#2b2f45', lw * 0.8);
    if (gold) { c.save(); c.globalAlpha = 0.4 + Math.sin(flap * 0.1) * 0.2; U.ring(c, 0, 0, s * 1.2, 2, '#ffe680'); c.restore(); }
  }
  U.circle(c, -s * 0.38, -s * 0.12, s * 0.18, '#ff5d73');
  U.circle(c, -s * 0.38, s * 0.16, s * 0.18, '#ff5d73');
  c.restore();
};

/* a round frog seen from above, facing angle a; mouth opens with `open` */
TP.drawFrog = function (c, x, y, s, col, a, lw, open, blink, dizzy, scale) {
  const U = TP.util, INK = TP.INK;
  c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.scale(scale || 1, scale || 1);
  c.save(); c.globalAlpha = 0.25; U.circle(c, s * 0.1, s * 0.15, s * 0.75, '#000'); c.restore();
  // back legs, front feet
  for (const e of [-1, 1]) {
    c.beginPath(); c.ellipse(e * s * 0.55, s * 0.35, s * 0.32, s * 0.2, e * 0.6, 0, 7); U.ink(c, col, lw * 0.8);
    U.disc(c, e * s * 0.45, -s * 0.35, s * 0.14, col, lw * 0.7);
  }
  c.beginPath(); c.ellipse(0, 0, s * 0.62, s * 0.56, 0, 0, 7); U.ink(c, col, lw);
  c.beginPath(); c.ellipse(0, s * 0.08, s * 0.38, s * 0.3, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
  U.circle(c, -s * 0.12, s * 0.22, s * 0.07, 'rgba(0,0,0,.15)'); U.circle(c, s * 0.18, s * 0.12, s * 0.05, 'rgba(0,0,0,.15)');
  // mouth
  if (open > 0.05) { c.beginPath(); c.ellipse(0, -s * 0.42, s * 0.26, s * 0.1 * open + 1, 0, 0, 7); U.ink(c, '#c2405a', lw * 0.6); }
  else { c.beginPath(); c.arc(0, -s * 0.62, s * 0.3, 0.35 * Math.PI, 0.65 * Math.PI); c.lineWidth = lw * 0.7; c.strokeStyle = INK; c.stroke(); }
  // bulging eyes
  for (const e of [-1, 1]) {
    U.disc(c, e * s * 0.3, -s * 0.38, s * 0.2, '#fff', lw * 0.8);
    if (dizzy) { U.line(c, e * s * 0.3 - s * 0.08, -s * 0.46, e * s * 0.3 + s * 0.08, -s * 0.3, lw * 0.7, INK); U.line(c, e * s * 0.3 + s * 0.08, -s * 0.46, e * s * 0.3 - s * 0.08, -s * 0.3, lw * 0.7, INK); }
    else if (blink) U.line(c, e * s * 0.3 - s * 0.12, -s * 0.38, e * s * 0.3 + s * 0.12, -s * 0.38, lw * 0.8, INK);
    else { U.circle(c, e * s * 0.3, -s * 0.43, s * 0.1, INK); U.circle(c, e * s * 0.3 - s * 0.03, -s * 0.47, s * 0.035, '#fff'); }
  }
  c.restore();
};
