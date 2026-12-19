TP.register({
  id: 'darts', name: 'Darts', color: '#2f3a5c', target: 2, realtime: false, pointDelay: 2,
  how: 'Hold to aim, let go to throw. 3 darts a visit, 2 visits each. Highest total wins.',
  icon(c, w, h) {
    TP.drawDartboard(c, w / 2, h / 2, w * 0.38, 5, false);
    TP.drawDart(c, w * 0.56, h * 0.4, 0.6, TP.P1, w * 0.3, 5);
  },
  create(api) {
    const U = TP.util;
    const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    const VISITS = 2;
    let turn, thrown, totals, visits, darts, aim, botT, endT, flash, lastScore, fly = null, shakeB = 0, pops = [], botAim = null, outT = 0;

    const geo = () => { const W = api.W, H = api.H; return { W, H, cx: W / 2, cy: H / 2, R: Math.min(W * 0.44, H * 0.27) }; };

    /** score for a point relative to the board centre (radius R) */
    function scoreAt(dx, dy, R) {
      const r = Math.hypot(dx, dy) / R;
      if (r <= 0.04) return { v: 50, label: 'BULLSEYE!' };
      if (r <= 0.09) return { v: 25, label: 'BULL 25' };
      if (r > 0.8) return { v: 0, label: 'MISS' };
      let a = Math.atan2(dx, -dy) * 180 / Math.PI; if (a < 0) a += 360;
      const n = ORDER[Math.floor(((a + 9) % 360) / 18)];
      if (r >= 0.47 && r <= 0.53) return { v: n * 3, label: `TRIPLE ${n}` };
      if (r >= 0.74) return { v: n * 2, label: `DOUBLE ${n}` };
      return { v: n, label: String(n) };
    }

    function reset() {
      turn = api.round % 2 === 0 ? 1 : 2; thrown = 0; totals = { 1: 0, 2: 0 }; visits = { 1: 0, 2: 0 };
      darts = []; aim = null; botT = 1.0; endT = 0; flash = null; lastScore = { 1: [], 2: [] }; fly = null; pops = []; botAim = null; outT = 0;
      api.setTurn(turn); info();
    }
    function info() { api.setInfo(1, totals[1]); api.setInfo(2, totals[2]); }

    const wobble = (t, k) => ({ x: Math.sin(t * 2.3) * k + Math.sin(t * 5.1) * k * 0.4, y: Math.cos(t * 1.9) * k + Math.sin(t * 4.3) * k * 0.4 });

    // the dart flies from the hand (sx, sy) to the board point (x, y), then lands
    function throwAt(x, y, sx, sy) {
      const g = geo();
      if (sx === undefined) { sx = x + U.rand(-1, 1) * g.R * 0.2; sy = turn === 1 ? api.H * 0.95 : api.H * 0.05; }
      const dir = turn === 1 ? 1 : -1;
      sy = dir > 0 ? Math.max(sy, y + g.R * 0.9) : Math.min(sy, y - g.R * 0.9);
      fly = { sx, sy, tx: x, ty: y, t: 0, p: turn, dur: 0.42 + Math.hypot(x - sx, y - sy) / api.H * 0.2, spin: Math.random() * 6 };
      api.sfx('dash'); api.buzz(6);
    }
    function land(x, y) {
      const g = geo();
      const sc = scoreAt(x - g.cx, y - g.cy, g.R);
      darts.push({ x, y, p: turn, t: 1, vib: 1, ang: (turn === 1 ? 0.32 : Math.PI + 0.32) + U.rand(-0.12, 0.12), out: 0 });
      shakeB = 1; api.ripple(x, y, sc.v ? '#fff' : 'rgba(255,255,255,.5)', g.R * 0.25);
      pops.push({ x, y, v: sc.v, t: 0, p: turn });
      totals[turn] += sc.v; thrown++; lastScore[turn].push(sc.v);
      flash = { label: /^(TRIPLE|DOUBLE)/.test(sc.label) ? `${sc.label} · ${sc.v}` : sc.label, t: 0, p: turn, big: sc.v >= 40 };
      api.sfx(sc.v ? 'place' : 'bad'); api.buzz(sc.v >= 40 ? [20, 40, 20] : 12);
      if (sc.v >= 40) { api.burst(x, y, '#ffd23f', 22, 1.1); api.shake(4); } else if (sc.v) api.burst(x, y, TP.color(turn), 8, 0.6, 0.8);
      info();
      if (thrown >= 3) {
        visits[turn]++; thrown = 0;
        const o = turn === 1 ? 2 : 1;
        if (visits[1] >= VISITS && visits[2] >= VISITS) { endT = 1.6; api.setTurn(0); return; }
        nextT = 1.5; outT = 0; pendingTurn = visits[o] < VISITS ? o : turn; api.setTurn(0);
      }
      botT = U.rand(0.7, 1.0);
    }
    let nextT = 0, pendingTurn = 0;

    function botThrow() {
      const g = geo();
      // pick a target: hard goes for treble 20, others for the 20 or the bull
      let tx = g.cx, ty;
      if (api.diff === 2) ty = g.cy - g.R * 0.5;
      else if (api.diff === 1) ty = g.cy - g.R * (Math.random() < 0.5 ? 0.5 : 0.62);
      else { ty = g.cy - g.R * 0.3; }
      const sd = g.R * [0.2, 0.12, 0.08][api.diff];
      const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
      // the bot's crosshair glides to the target first, then it throws
      botAim = { x: g.cx + U.rand(-1, 1) * g.R * 0.6, y: g.cy - g.R * 1.1, tx: tx + gauss() * sd, ty: ty + gauss() * sd, t: 0 };
    }

    function update(dt) {
      for (const d of darts) d.vib = Math.max(0, d.vib - dt * 2.4);
      shakeB = Math.max(0, shakeB - dt * 5);
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      if (fly) { fly.t += dt / fly.dur; if (fly.t >= 1) { const f = fly; fly = null; land(f.tx, f.ty); } }
      if (botAim) {
        botAim.t += dt; const k = U.ease(Math.min(1, botAim.t / 0.7));
        botAim.cx = U.lerp(botAim.x, botAim.tx, k) + Math.sin(botAim.t * 9) * (1 - k) * 6; botAim.cy = U.lerp(botAim.y, botAim.ty, k);
        if (botAim.t > 0.9) { const b = botAim; botAim = null; throwAt(b.tx, b.ty); }
      }
      if (flash) flash.t += dt;
      if (aim) aim.t += dt;
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const w = totals[1] > totals[2] ? 1 : totals[2] > totals[1] ? 2 : 0; api.point(w, `${totals[1]} : ${totals[2]}`); } return; }
      if (nextT > 0) { nextT -= dt; outT += dt; if (nextT <= 0) { turn = pendingTurn; darts = []; api.setTurn(turn); botT = 0.9; } return; }
      if (fly) return;
      if (api.bot && turn === 2 && !botAim) { botT -= dt; if (botT <= 0) { botT = 99; botThrow(); } }
    }

    const OFF = () => Math.min(api.W, api.H) * 0.16; // crosshair sits above the finger so you can see it
    function aimPoint() {
      const g = geo(), dir = turn === 1 ? -1 : 1;
      const w = wobble(aim.t + aim.seed, g.R * (0.05 + Math.min(aim.t, 3) * 0.012));
      return { x: aim.x + w.x, y: aim.y + dir * OFF() + w.y };
    }
    function onDown(p) {
      if (endT || nextT > 0 || fly || (api.bot && turn === 2)) return;
      if (api.pvp && p.side !== turn) return;
      aim = { id: p.id, x: p.x, y: p.y, t: 0, seed: Math.random() * 10 };
    }
    function onMove(p) { if (aim && aim.id === p.id) { aim.x = p.x; aim.y = p.y; } }
    function onUp(p) {
      if (!aim || aim.id !== p.id) return;
      const a = aimPoint(), hx = aim.x, hy = aim.y; aim = null; throwAt(a.x, a.y, hx, hy);
    }

    function draw(c) {
      const g = geo(), W = g.W, H = g.H, lw = TP.lw;
      // pub wall: dark wood panels and a warm spotlight on the board
      c.fillStyle = '#2a2236'; c.fillRect(0, 0, W, H);
      for (let x = 0, i = 0; x < W; x += W / 6, i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.08)'; c.fillRect(x, 0, W / 6, H); U.line(c, x, 0, x, H, 1.5, 'rgba(0,0,0,.35)', 'butt'); }
      const spot = c.createRadialGradient(g.cx, g.cy, g.R * 0.6, g.cx, g.cy, Math.max(W, H) * 0.7);
      spot.addColorStop(0, 'rgba(255,220,160,.28)'); spot.addColorStop(1, 'rgba(0,0,0,.5)');
      c.fillStyle = spot; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.1);
      const sx0 = Math.sin(performance.now() / 18) * shakeB * 2.5, sy0 = Math.cos(performance.now() / 23) * shakeB * 2;
      c.save(); c.translate(sx0, sy0);
      c.save(); c.globalAlpha = 0.45; U.circle(c, g.cx + lw * 2, g.cy + lw * 5, g.R * 1.08, '#000'); c.restore();
      U.disc(c, g.cx, g.cy, g.R * 1.06, '#5a3a22', lw);
      TP.drawDartboard(c, g.cx, g.cy, g.R, lw, true);
      if (!darts) { c.restore(); return; }
      // darts in the board quiver after landing, and get pulled out at the end of a visit
      for (const d of darts) {
        const k = nextT > 0 ? U.clamp((outT - 0.45) * 2.2, 0, 1) : 0;
        const dir = d.p === 1 ? 1 : -1, tt = performance.now() / 1000;
        const a = d.ang + Math.sin(tt * 55) * d.vib * 0.16;
        c.save(); c.globalAlpha = 1 - k;
        const x = d.x, y = d.y + dir * k * g.R * 0.6;
        c.save(); c.globalAlpha *= 0.3; TP.drawDart(c, x + g.R * 0.04, y + g.R * 0.05, a, '#000', g.R * 0.34 * (1 + k), 0, true); c.restore();
        TP.drawDart(c, x, y, a, TP.color(d.p), g.R * 0.34 * (1 + k), lw * 0.7);
        c.restore();
      }
      c.restore();
      // the dart in flight: big near the thrower, shrinking toward the board, flights spinning
      if (fly) {
        const e = U.clamp(fly.t, 0, 1), dir = fly.p === 1 ? 1 : -1;
        const x = U.lerp(fly.sx, fly.tx, e), arc = Math.sin(Math.PI * e) * g.R * 0.35;
        const y = U.lerp(fly.sy, fly.ty, e) - dir * arc;
        const sc = U.lerp(3.0, 1.05, Math.pow(e, 0.7));
        const shx = U.lerp(fly.sx, fly.tx, e), shy = fly.ty + dir * (1 - e) * g.R * 0.5;
        c.save(); c.globalAlpha = 0.35 * e; c.beginPath(); c.ellipse(shx, shy, g.R * 0.05 * (2 - e), g.R * 0.025, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
        TP.trailOf(fly, 0.1).draw(c, x, y, g.R * 0.05 * sc, TP.color(fly.p), 0.45);
        const a = (fly.p === 1 ? 0 : Math.PI) + U.lerp(0.05, 0.32, e);
        TP.drawDart(c, x, y, a, TP.color(fly.p), g.R * 0.34 * sc, lw * 0.8, false, Math.cos(fly.spin + e * 30));
      }
      // score pops at the hit point
      for (const pp of pops) {
        const k = U.back(Math.min(1, pp.t * 5)), dir = pp.p === 1 ? 1 : -1, flip = pp.p === 2 && api.pvp;
        c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1);
        U.otext(c, pp.v ? '+' + pp.v : '0', pp.x, pp.y + dir * (-g.R * 0.15 - pp.t * g.R * 0.25), g.R * 0.13 * k, pp.v >= 40 ? '#ffd23f' : '#fff', flip);
        c.restore();
      }
      // visit panels: three dart slots per player
      const fs = U.clamp(W * 0.04, 12, 16);
      for (const p of [1, 2]) {
        const flip = p === 2 && api.pvp;
        const y = p === 1 ? H - api.inset.b - fs * 5.6 : api.inset.t + fs * 5.6;
        const cur = turn === p && !endT;
        const k = lastScore[p].length, slots = cur ? lastScore[p].slice(k - thrown) : k ? lastScore[p].slice(-3) : [];
        c.save(); c.translate(W / 2, y); if (flip) c.rotate(Math.PI);
        for (let i = 0; i < 3; i++) {
          const v = slots[i], x = (i - 1) * fs * 3.4;
          U.box(c, x - fs * 1.5, -fs * 1.1, fs * 3, fs * 2.2, fs * 0.7, v !== undefined ? '#fff' : 'rgba(255,255,255,.12)', v !== undefined ? lw * 0.7 : 0);
          if (v !== undefined) U.text(c, String(v), x, 0, fs * 1.05, TP.INK);
          else if (cur) { c.save(); c.globalAlpha = 0.6; TP.drawDart(c, x, 0, 0.6, TP.color(p), fs * 1.6, 2); c.restore(); }
        }
        U.text(c, `VISIT ${cur ? visits[p] + 1 : Math.max(1, visits[p])}/${VISITS}`, 0, fs * 2.1, fs * 0.7, 'rgba(255,255,255,.6)');
        c.restore();
      }
      // crosshair
      if (botAim && botAim.cx !== undefined) {
        const a = { x: botAim.cx, y: botAim.cy }, pulse = 1 + Math.sin(performance.now() / 120) * 0.06;
        U.ring(c, a.x, a.y, g.R * 0.09 * pulse, lw * 0.9, '#fff');
        U.line(c, a.x - g.R * 0.15, a.y, a.x + g.R * 0.15, a.y, lw * 0.6, '#fff');
        U.line(c, a.x, a.y - g.R * 0.15, a.x, a.y + g.R * 0.15, lw * 0.6, '#fff');
        U.circle(c, a.x, a.y, lw * 0.8, TP.P2);
      }
      if (aim) {
        const a = aimPoint(), dir = turn === 1 ? 1 : -1, back = Math.min(aim.t, 0.6) / 0.6;
        // the dart held at the finger, cocked back while you aim
        TP.drawDart(c, aim.x, aim.y + dir * back * g.R * 0.12, (turn === 1 ? 0 : Math.PI) + 0.05, TP.color(turn), g.R * 0.34 * 2.6, lw * 0.9);
        U.ring(c, a.x, a.y, g.R * 0.09, lw * 0.9, '#fff');
        U.line(c, a.x - g.R * 0.15, a.y, a.x + g.R * 0.15, a.y, lw * 0.6, '#fff');
        U.line(c, a.x, a.y - g.R * 0.15, a.x, a.y + g.R * 0.15, lw * 0.6, '#fff');
        U.circle(c, a.x, a.y, lw * 0.8, TP.color(turn));
        U.line(c, aim.x, aim.y, a.x, a.y, 1.5, 'rgba(255,255,255,.25)');
      } else if (!endT && nextT <= 0 && !(api.bot && turn === 2) && api.round === 0 && totals[1] + totals[2] === 0) {
        U.pill(c, 'HOLD TO AIM · RELEASE TO THROW', W / 2, turn === 1 ? g.cy + g.R * 1.25 : g.cy - g.R * 1.25, fs * 0.75, TP.INK, '#fff', turn === 2 && api.pvp);
      }
      if (flash && flash.t < 1.1) {
        const k = U.back(Math.min(1, flash.t * 4)), flip = flash.p === 2 && api.pvp;
        c.save(); c.globalAlpha = U.clamp((1.1 - flash.t) * 4, 0, 1);
        U.otext(c, flash.label, W / 2, flash.p === 1 ? g.cy + g.R * 1.22 : g.cy - g.R * 1.22, (flash.big ? fs * 2 : fs * 1.5) * k, flash.big ? '#ffd23f' : '#fff', flip);
        c.restore();
      }
      if (nextT > 0) {
        const p = pendingTurn, flip = p === 2 && api.pvp;
        U.pill(c, p === 2 && api.bot ? 'BOT THROWS' : 'YOUR THROW', W / 2, p === 1 ? g.cy + g.R * 1.25 : g.cy - g.R * 1.25, fs * 0.8, TP.color(p), '#fff', flip);
      }
    }

    return { reset, update, draw, onDown, onMove, onUp };
  },
});

TP.drawDartboard = function (c, cx, cy, R, lw, numbers) {
  const U = TP.util, ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  U.disc(c, cx, cy, R, '#1b1f2e', lw);
  const ring = (r0, r1, colA, colB) => {
    for (let i = 0; i < 20; i++) {
      const a0 = (i * 18 - 9 - 90) * Math.PI / 180, a1 = a0 + Math.PI / 10;
      c.beginPath(); c.arc(cx, cy, R * r1, a0, a1); c.arc(cx, cy, R * r0, a1, a0, true); c.closePath();
      c.fillStyle = i % 2 ? colB : colA; c.fill();
    }
  };
  ring(0.09, 0.47, '#1e2235', '#f3e7c9');
  ring(0.47, 0.53, '#ff5d73', '#34d17a');
  ring(0.53, 0.74, '#1e2235', '#f3e7c9');
  ring(0.74, 0.8, '#ff5d73', '#34d17a');
  c.strokeStyle = 'rgba(160,160,170,.7)'; c.lineWidth = 1;
  for (const r of [0.47, 0.53, 0.74, 0.8]) { c.beginPath(); c.arc(cx, cy, R * r, 0, 7); c.stroke(); }
  U.circle(c, cx, cy, R * 0.09, '#34d17a'); U.circle(c, cx, cy, R * 0.04, '#ff5d73');
  c.strokeStyle = 'rgba(200,205,215,.55)'; c.lineWidth = Math.max(1, R * 0.006);
  for (let i = 0; i < 20; i++) { const an = (i * 18 - 9 - 90) * Math.PI / 180; c.beginPath(); c.moveTo(cx + Math.cos(an) * R * 0.09, cy + Math.sin(an) * R * 0.09); c.lineTo(cx + Math.cos(an) * R * 0.8, cy + Math.sin(an) * R * 0.8); c.stroke(); }
  c.beginPath(); c.arc(cx, cy, R * 0.09, 0, 7); c.stroke();
  const gl = c.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
  gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(1, 'rgba(0,0,0,.18)');
  U.circle(c, cx, cy, R * 0.99, gl);
  if (numbers) {
    for (let i = 0; i < 20; i++) {
      const a = (i * 18 - 90) * Math.PI / 180;
      U.text(c, String(ORDER[i]), cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9, R * 0.1, '#fff');
    }
  }
};
TP.drawDart = function (c, x, y, a, col, len, lw, shadow, spin) {
  const U = TP.util, sp = spin === undefined ? 1 : spin;
  c.save(); c.translate(x, y); c.rotate(a);
  if (shadow) {
    c.fillStyle = '#000'; c.fillRect(-len * 0.03, 0, len * 0.06, len * 0.6);
    c.beginPath(); c.moveTo(0, len * 0.6); c.lineTo(-len * 0.16, len); c.lineTo(len * 0.16, len); c.closePath(); c.fill(); c.restore(); return;
  }
  // steel tip, knurled tungsten barrel, shaft, flights
  U.line(c, 0, 0, 0, len * 0.24, Math.max(1.5, len * 0.025), '#dfe6f2');
  U.circle(c, 0, len * 0.02, Math.max(0.8, len * 0.012), '#fff');
  U.box(c, -len * 0.05, len * 0.22, len * 0.1, len * 0.32, len * 0.04, '#8d97ad', lw * 0.6);
  for (let k = 0; k < 4; k++) U.line(c, -len * 0.045, len * (0.27 + k * 0.06), len * 0.045, len * (0.27 + k * 0.06), Math.max(1, len * 0.012), 'rgba(27,31,46,.5)');
  U.line(c, -len * 0.025, len * 0.24, -len * 0.025, len * 0.52, Math.max(1, len * 0.012), 'rgba(255,255,255,.55)');
  U.box(c, -len * 0.025, len * 0.53, len * 0.05, len * 0.18, len * 0.02, '#2a2f45', lw * 0.5);
  const fw = len * 0.17 * sp;
  c.beginPath(); c.moveTo(0, len * 0.62); c.lineTo(-fw, len * 0.9); c.lineTo(-fw * 0.8, len); c.lineTo(0, len * 0.92); c.lineTo(fw * 0.8, len); c.lineTo(fw, len * 0.9); c.closePath(); U.ink(c, col, lw * 0.6);
  c.beginPath(); c.moveTo(0, len * 0.64); c.lineTo(-fw * 0.55, len * 0.86); c.lineTo(0, len * 0.84); c.closePath(); c.fillStyle = 'rgba(255,255,255,.4)'; c.fill();
  U.line(c, 0, len * 0.62, 0, len * 0.96, Math.max(1, len * 0.02), 'rgba(27,31,46,.55)');
  c.restore();
};
