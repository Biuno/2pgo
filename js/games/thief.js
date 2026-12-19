TP.register({
  isNew: true,
  id: 'thief', name: 'Egg Heist', color: '#ffb340', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Drag to run. Grab eggs and bring them to your nest, even from the other nest! Dash (double-tap) into a carrier to make them drop it.',
  keys: 'Blue arrows, ↓+move to dash  ·  Red W A S D, S to dash',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#8fd16a'; c.fillRect(0, 0, w, h);
    TP.drawNest(c, w * 0.5, h * 0.84, w * 0.26, TP.P1, 3, 4);
    TP.drawNest(c, w * 0.5, h * 0.16, w * 0.26, TP.P2, 2, 4);
    TP.drawThief(c, w * 0.45, h * 0.52, w * 0.13, TP.P1, Math.PI / 2, 4, true, 0);
    TP.drawEgg(c, w * 0.62, h * 0.4, w * 0.06, 4, true);
    U.line(c, w * 0.7, h * 0.3, w * 0.8, h * 0.22, 4, 'rgba(255,255,255,.7)');
  },
  create(api) {
    const U = TP.util, TIME = 40, WIN = 6;
    let P, eggs, nests, ctrl, timeLeft, endT, pops, botS, dust, field;

    const A = () => { const W = api.W, H = api.H; return { x0: 12, x1: W - 12, y0: api.inset.t + H * 0.04, y1: H - api.inset.b - H * 0.04, W, H }; };

    function reset() {
      const a = A(), W = a.W, H = a.H, R = Math.min(W * 0.055, 26);
      nests = { 1: { x: W / 2, y: a.y1 - H * 0.1, r: Math.min(W * 0.18, 90) }, 2: { x: W / 2, y: a.y0 + H * 0.1, r: Math.min(W * 0.18, 90) } };
      P = {};
      for (const p of [1, 2]) P[p] = { p, x: W / 2 + (p === 1 ? -1 : 1) * W * 0.2, y: nests[p].y + (p === 1 ? -1 : 1) * H * 0.12, vx: 0, vy: 0, a: p === 1 ? -Math.PI / 2 : Math.PI / 2,
        R, carry: null, dash: 0, dashCd: 0, stun: 0, step: 0, lastTap: 0 };
      eggs = [];
      // two in each nest, three in the middle field
      for (const p of [1, 2]) for (let i = 0; i < 2; i++) eggs.push(egg(nests[p].x + (i ? 0.22 : -0.28) * nests[p].r, nests[p].y + (i ? 0.1 : -0.08) * nests[p].r, p));
      for (let i = 0; i < 3; i++) eggs.push(egg(W * (0.25 + i * 0.25), H / 2 + (i === 1 ? 0 : (i ? 1 : -1) * H * 0.05), 0));
      ctrl = {}; timeLeft = TIME; endT = 0; pops = []; dust = [];
      botS = { t: 0, tx: W / 2, ty: H / 2, goal: null };
      field = [];
      for (let i = 0; i < 40; i++) field.push({ x: Math.random(), y: Math.random(), s: U.rand(0.6, 1.2), k: U.randi(0, 2) });
    }
    function egg(x, y, inNest) { return { x, y, vx: 0, vy: 0, z: 0, vz: 0, nest: inNest, by: null, wob: U.rand(0, 6), gold: false }; }

    const countIn = p => eggs.filter(e => e.nest === p && !e.by).length;

    /* ---- input: floating stick per player, double tap to dash ---- */
    function onDown(ptr) {
      const s = api.bot ? 1 : ptr.side, now = performance.now(), o = P[s];
      if (now - o.lastTap < 280) tryDash(s);
      o.lastTap = now;
      ctrl[ptr.id] = { s, bx: ptr.x, by: ptr.y, x: ptr.x, y: ptr.y };
    }
    function onMove(ptr) { const k = ctrl[ptr.id]; if (k) { k.x = ptr.x; k.y = ptr.y; } }
    function onUp(ptr) { delete ctrl[ptr.id]; }
    function onKey(k) { if (k === 'ArrowDown' && (api.keys.has('ArrowLeft') || api.keys.has('ArrowRight') || api.keys.has('ArrowUp'))) tryDash(1); if (k === 's' && !api.bot) tryDash(2); }
    function input(s) {
      const R = P[s].R;
      for (const k of Object.values(ctrl)) if (k.s === s) {
        const dx = k.x - k.bx, dy = k.y - k.by, len = Math.hypot(dx, dy), max = R * 2.2;
        if (len > max) { k.bx = k.x - dx / len * max; k.by = k.y - dy / len * max; }
        if (len < 5) return null;
        return { a: Math.atan2(dy, dx), th: U.clamp(len / (R * 1.2), 0, 1) };
      }
      const K = api.keys, set = s === 1 ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['w', 's', 'a', 'd'];
      let dx = 0, dy = 0;
      if (K.has(set[0])) dy--; if (K.has(set[1]) && s === 1) dy++; if (K.has(set[2])) dx--; if (K.has(set[3])) dx++;
      if (s === 2 && K.has('s')) dy++;
      return dx || dy ? { a: Math.atan2(dy, dx), th: 1 } : null;
    }
    function tryDash(s) {
      const o = P[s];
      if (o.dashCd > 0 || o.stun > 0 || o.carry) return;
      o.dash = 0.22; o.dashCd = 1.4; api.sfx('dash');
      const sp = A().W * 1.5; o.vx = Math.cos(o.a) * sp; o.vy = Math.sin(o.a) * sp;
    }

    function botInput(dt) {
      const me = P[2], foe = P[1], d = api.diff, a = A();
      botS.t -= dt;
      if (botS.t <= 0) {
        botS.t = [0.6, 0.35, 0.18][d];
        if (me.carry) botS.goal = { x: nests[2].x, y: nests[2].y };
        else if (foe.carry && Math.hypot(foe.x - me.x, foe.y - me.y) < a.W * [0.3, 0.5, 0.7][d]) botS.goal = { x: foe.x + foe.vx * 0.25, y: foe.y + foe.vy * 0.25, hunt: true };
        else {
          // nearest egg that isn't already ours, preferring loose eggs and the other nest
          let best = null;
          for (const e of eggs) {
            if (e.by || e.nest === 2) continue;
            const dd = Math.hypot(e.x - me.x, e.y - me.y) + (e.nest === 1 ? a.H * [0.5, 0.15, 0][d] : 0);
            if (!best || dd < best.d) best = { x: e.x, y: e.y, d: dd };
          }
          botS.goal = best || { x: nests[2].x, y: nests[2].y + a.H * 0.15 };
        }
      }
      const g = botS.goal;
      const dd = Math.hypot(g.x - me.x, g.y - me.y);
      if (g.hunt && dd < me.R * 4 && Math.random() < [0.01, 0.05, 0.15][d]) tryDash(2);
      return dd < 4 ? null : { a: Math.atan2(g.y - me.y, g.x - me.x) + Math.sin(performance.now() / 400) * [0.35, 0.15, 0.04][d], th: [0.78, 0.9, 1][d] };
    }

    function update(dt) {
      const a = A(), W = a.W;
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1);
      for (const q of dust) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; } dust = dust.filter(q => q.t < 0.5);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const x = countIn(1), y = countIn(2); api.point(x > y ? 1 : y > x ? 2 : 0, `${x} : ${y} eggs`); } return; }
      timeLeft -= dt;
      for (const p of [1, 2]) {
        const o = P[p], inp = o.stun > 0 ? null : p === 2 && api.bot ? botInput(dt) : input(p);
        o.dash = Math.max(0, o.dash - dt); o.dashCd = Math.max(0, o.dashCd - dt); o.stun = Math.max(0, o.stun - dt);
        const sp = W * (o.carry ? 0.34 : 0.45);
        if (o.dash <= 0) {
          if (inp) {
            let df = inp.a - o.a; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; o.a += U.clamp(df, -12 * dt, 12 * dt);
            o.vx = U.lerp(o.vx, Math.cos(inp.a) * sp * inp.th, 1 - Math.exp(-9 * dt)); o.vy = U.lerp(o.vy, Math.sin(inp.a) * sp * inp.th, 1 - Math.exp(-9 * dt));
          } else { o.vx *= Math.exp(-8 * dt); o.vy *= Math.exp(-8 * dt); }
        } else if (Math.random() < 0.6) dust.push({ x: o.x, y: o.y, vx: U.rand(-20, 20), vy: U.rand(-20, 20), t: 0, r: o.R * 0.4 });
        o.x = U.clamp(o.x + o.vx * dt, a.x0 + o.R, a.x1 - o.R); o.y = U.clamp(o.y + o.vy * dt, a.y0 + o.R, a.y1 - o.R);
        const spd = Math.hypot(o.vx, o.vy); o.step += spd * dt * 0.06;
        if (o.carry) { o.carry.x = o.x + Math.cos(o.a) * o.R * 0.2; o.carry.y = o.y + Math.sin(o.a) * o.R * 0.2; }
        // pick up an egg (not from your own nest)
        if (!o.carry && o.stun <= 0) for (const e of eggs) {
          if (e.by || e.nest === p || e.z > 2) continue;
          if (Math.hypot(e.x - o.x, e.y - o.y) < o.R + 8) {
            const from = e.nest; e.by = p; e.nest = 0; o.carry = e; api.sfx('tap');
            if (from) pops.push({ x: e.x, y: e.y, text: 'STOLEN!', t: 0, p });
            break;
          }
        }
        // drop it in your nest
        const n = nests[p];
        if (o.carry && Math.hypot(o.x - n.x, o.y - n.y) < n.r * 0.8) {
          const e = o.carry; o.carry = null; e.by = null; e.nest = p;
          const k = countIn(p) - 1, ang = k * 2.4; e.x = n.x + Math.cos(ang) * n.r * 0.32 * Math.min(1, k * 0.4); e.y = n.y + Math.sin(ang) * n.r * 0.2 * Math.min(1, k * 0.4);
          api.sfx('score'); api.burst(e.x, e.y, TP.color(p), 10, 0.7); api.buzz(15);
          pops.push({ x: n.x, y: n.y + (p === 1 ? -n.r * 0.7 : n.r * 0.7), text: `${countIn(p)}`, t: 0, p });
          if (countIn(p) >= WIN) { endT = 1.2; api.sfx('go'); }
        }
      }
      // collisions: a dash into a carrier knocks the egg loose
      const A1 = P[1], B = P[2], dx = B.x - A1.x, dy = B.y - A1.y, d = Math.hypot(dx, dy), rr = A1.R + B.R;
      if (d < rr && d > 0) {
        const nx = dx / d, ny = dy / d, pen = rr - d;
        A1.x -= nx * pen / 2; A1.y -= ny * pen / 2; B.x += nx * pen / 2; B.y += ny * pen / 2;
        for (const [hit, by, sgn] of [[B, A1, 1], [A1, B, -1]]) {
          if (by.dash > 0 && hit.stun <= 0) {
            hit.stun = 0.7; hit.vx = nx * sgn * W * 0.8; hit.vy = ny * sgn * W * 0.8; by.dash = 0;
            api.shake(5); api.sfx('hit'); api.buzz(35); api.burst((A1.x + B.x) / 2, (A1.y + B.y) / 2, '#fff', 10, 0.8);
            if (hit.carry) {
              const e = hit.carry; hit.carry = null; e.by = null; e.nest = 0;
              e.vx = nx * sgn * W * 0.5 + U.rand(-60, 60); e.vy = ny * sgn * W * 0.5 + U.rand(-60, 60); e.vz = 260; e.z = 1;
              pops.push({ x: e.x, y: e.y, text: 'DROPPED!', t: 0, p: by.p });
            }
          }
        }
      }
      // loose eggs bounce and roll
      for (const e of eggs) {
        if (e.by) continue;
        if (e.z > 0 || e.vz) { e.vz -= 900 * dt; e.z += e.vz * dt; if (e.z <= 0) { e.z = 0; e.vz = Math.abs(e.vz) > 120 ? -e.vz * 0.4 : 0; } }
        e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= Math.exp(-3 * dt); e.vy *= Math.exp(-3 * dt);
        if (e.x < a.x0 + 10 || e.x > a.x1 - 10) { e.vx *= -0.6; e.x = U.clamp(e.x, a.x0 + 10, a.x1 - 10); }
        if (e.y < a.y0 + 10 || e.y > a.y1 - 10) { e.vy *= -0.6; e.y = U.clamp(e.y, a.y0 + 10, a.y1 - 10); }
      }
      if (timeLeft <= 0 && !endT) { timeLeft = 0; endT = 1.2; api.sfx('go'); }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      c.fillStyle = '#8fd16a'; c.fillRect(0, 0, W, H);
      if (!P) return;
      const a = A();
      // meadow: mown stripes, flowers, a path between nests
      for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.03)'; c.fillRect(0, i * H / 10, W, H / 10); }
      c.fillStyle = 'rgba(214,180,120,.35)'; c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.12, H * 0.42, 0, 0, 7); c.fill();
      for (const f of field) {
        const x = f.x * W, y = a.y0 + f.y * (a.y1 - a.y0);
        if (f.k === 0) for (let i = 0; i < 5; i++) U.circle(c, x + Math.cos(i * 1.26) * 3.5 * f.s, y + Math.sin(i * 1.26) * 3.5 * f.s, 2.4 * f.s, '#fff');
        if (f.k === 0) U.circle(c, x, y, 2 * f.s, '#ffd23f');
        if (f.k === 1) { U.line(c, x, y, x - 3, y - 7 * f.s, 1.6, '#5fae4a'); U.line(c, x, y, x + 3, y - 6 * f.s, 1.6, '#5fae4a'); }
      }
      c.beginPath(); U.rr(c, a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0, 14); c.lineWidth = lw * 1.2; c.strokeStyle = 'rgba(27,31,46,.5)'; c.stroke();
      for (const p of [1, 2]) TP.drawNest(c, nests[p].x, nests[p].y, nests[p].r, TP.color(p), 0, lw);
      for (const q of dust) { c.save(); c.globalAlpha = 0.4 * (1 - q.t / 0.5); U.circle(c, q.x, q.y, q.r * (1 + q.t * 2), '#fff'); c.restore(); }
      // eggs (shadow on the ground, egg lifted by its height)
      const sorted = eggs.filter(e => !e.by).sort((p, q) => p.y - q.y);
      for (const e of sorted) {
        const s = P[1].R * 0.42;
        c.save(); c.globalAlpha = 0.22; c.beginPath(); c.ellipse(e.x, e.y + s * 0.8, s * 0.8, s * 0.3, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
        TP.drawEgg(c, e.x, e.y - e.z * 0.2, s, lw * 0.6, true, e.nest ? (e.wob - 3) * 0.15 : Math.sin(t * 3 + e.wob) * 0.08);
      }
      for (const p of [1, 2]) {
        const o = P[p];
        if (o.dash > 0) TP.trailOf(o, 0.18).draw(c, o.x, o.y, o.R * 0.8, TP.light(p), 0.5);
        TP.drawThief(c, o.x, o.y, o.R, TP.color(p), o.a, lw, !!o.carry, o.step, o.stun > 0);
        if (o.carry) TP.drawEgg(c, o.x + Math.cos(o.a) * o.R * 0.85, o.y + Math.sin(o.a) * o.R * 0.85, o.R * 0.42, lw * 0.6, false, 0);
        if (o.stun > 0) for (let i = 0; i < 3; i++) { const an = t * 5 + i * 2.1; U.circle(c, o.x + Math.cos(an) * o.R * 0.9, o.y + Math.sin(an) * o.R * 0.5, o.R * 0.12, '#ffd23f'); }
        if (o.dashCd > 0 && (p === 1 || !api.bot)) { c.save(); c.globalAlpha = 0.6; c.beginPath(); c.arc(o.x, o.y, o.R * 1.3, -Math.PI / 2, -Math.PI / 2 + (1 - o.dashCd / 1.4) * Math.PI * 2); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.restore(); }
      }
      for (const k of Object.values(ctrl)) { c.save(); c.globalAlpha = 0.4; U.ring(c, k.bx, k.by, P[1].R * 2.2, 3, '#fff'); U.circle(c, k.x, k.y, P[1].R * 0.8, TP.color(k.s)); c.restore(); }
      for (const pp of pops) { c.save(); c.globalAlpha = U.clamp((1 - pp.t) * 3, 0, 1); U.otext(c, pp.text, pp.x, pp.y - pp.t * 30 * (pp.p === 2 && api.pvp ? -1 : 1), P[1].R * 0.75 * U.back(Math.min(1, pp.t * 5)), TP.color(pp.p), pp.p === 2 && api.pvp); c.restore(); }
      // scoreboard: eggs in each nest, clock
      const fs = U.clamp(W * 0.036, 11, 15), tl = Math.ceil(timeLeft);
      U.pill(c, `${countIn(1)} / ${WIN}`, W * 0.14, nests[1].y, fs, '#fff', TP.P1);
      U.pill(c, `${countIn(2)} / ${WIN}`, W * 0.86, nests[2].y, fs, '#fff', TP.P2, api.pvp);
      U.pill(c, `${tl}s`, W * 0.88, H / 2, fs * 0.9, tl <= 5 ? '#ff5d73' : TP.INK, '#fff');
      if (api.round === 0 && timeLeft > TIME - 3.5) {
        U.pill(c, 'DRAG TO RUN · DOUBLE-TAP TO DASH', W / 2, H * 0.64, fs, TP.INK, '#fff');
        if (api.pvp) U.pill(c, 'DRAG TO RUN · DOUBLE-TAP TO DASH', W / 2, H * 0.36, fs, TP.INK, '#fff', true);
      }
    }

    return { reset, update, draw, onDown, onMove, onUp, onKey, get _s() { return { a: countIn(1), b: countIn(2) }; } };
  },
});

TP.drawEgg = function (c, x, y, s, lw, speckled, tilt) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.rotate(tilt || 0);
  c.beginPath(); c.moveTo(0, -s * 1.15); c.bezierCurveTo(s * 0.95, -s * 1.1, s * 0.95, s * 0.85, 0, s * 0.85); c.bezierCurveTo(-s * 0.95, s * 0.85, -s * 0.95, -s * 1.1, 0, -s * 1.15);
  U.ink(c, '#fff6e4', lw);
  if (speckled) { U.circle(c, s * 0.25, -s * 0.2, s * 0.1, '#c9a77c'); U.circle(c, -s * 0.2, s * 0.25, s * 0.08, '#c9a77c'); U.circle(c, s * 0.1, s * 0.45, s * 0.07, '#c9a77c'); }
  U.circle(c, -s * 0.28, -s * 0.45, s * 0.16, 'rgba(255,255,255,.9)');
  c.restore();
};

TP.drawNest = function (c, x, y, r, col, eggsN, lw) {
  const U = TP.util;
  c.save(); c.globalAlpha = 0.25; c.beginPath(); c.ellipse(x, y + r * 0.12, r * 1.05, r * 0.62, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
  c.beginPath(); c.ellipse(x, y, r, r * 0.58, 0, 0, 7); U.ink(c, '#b98a52', lw);
  c.beginPath(); c.ellipse(x, y, r * 0.72, r * 0.38, 0, 0, 7); c.fillStyle = '#7a5530'; c.fill();
  c.strokeStyle = '#d9ab6e'; c.lineWidth = Math.max(1.5, r * 0.035);
  for (let i = 0; i < 22; i++) { const a0 = i * 0.57, a1 = a0 + 0.9; c.beginPath(); c.ellipse(x, y, r * (0.8 + (i % 3) * 0.06), r * (0.47 + (i % 3) * 0.04), 0, a0, a1); c.stroke(); }
  // a ribbon flag in the owner's colour
  U.line(c, x + r * 0.9, y, x + r * 0.9, y - r * 0.7, lw * 0.8, TP.INK);
  c.beginPath(); c.moveTo(x + r * 0.9, y - r * 0.7); c.lineTo(x + r * 1.25, y - r * 0.58); c.lineTo(x + r * 0.9, y - r * 0.46); c.closePath(); U.ink(c, col, lw * 0.6);
  for (let i = 0; i < (eggsN || 0); i++) TP.drawEgg(c, x + (i - (eggsN - 1) / 2) * r * 0.35, y - r * 0.05, r * 0.16, lw * 0.6, false, 0);
};

/* a sneaky raccoon-ish critter from above, wearing a bandit mask in its team colour */
TP.drawThief = function (c, x, y, R, col, a, lw, carrying, step, dizzy) {
  const U = TP.util, INK = TP.INK;
  c.save(); c.translate(x, y);
  c.save(); c.globalAlpha = 0.22; U.circle(c, R * 0.12, R * 0.2, R * 0.95, '#000'); c.restore();
  c.rotate(a + Math.PI / 2);
  const sw = Math.sin(step * 6) * 0.35;
  // striped tail
  c.save(); c.translate(0, R * 0.8); c.rotate(sw * 0.6);
  c.beginPath(); c.ellipse(0, R * 0.45, R * 0.28, R * 0.55, 0, 0, 7); U.ink(c, '#8d92a8', lw * 0.8);
  for (let i = 0; i < 2; i++) { c.beginPath(); c.ellipse(0, R * (0.3 + i * 0.35), R * 0.26, R * 0.07, 0, 0, 7); c.fillStyle = INK; c.fill(); }
  c.restore();
  // feet
  for (const e of [-1, 1]) { U.disc(c, e * R * 0.55, -R * 0.35 + sw * e * R * 0.3, R * 0.17, '#6b7088', lw * 0.6); U.disc(c, e * R * 0.5, R * 0.45 - sw * e * R * 0.3, R * 0.17, '#6b7088', lw * 0.6); }
  // body, head with ears and a coloured bandit mask
  c.beginPath(); c.ellipse(0, R * 0.1, R * 0.62, R * 0.72, 0, 0, 7); U.ink(c, '#a3a8bd', lw);
  for (const e of [-1, 1]) { c.beginPath(); c.moveTo(e * R * 0.2, -R * 0.65); c.lineTo(e * R * 0.48, -R * 0.95); c.lineTo(e * R * 0.52, -R * 0.5); c.closePath(); U.ink(c, '#a3a8bd', lw * 0.7); }
  U.disc(c, 0, -R * 0.45, R * 0.5, '#c3c7d8', lw * 0.8);
  c.beginPath(); U.rr(c, -R * 0.48, -R * 0.62, R * 0.96, R * 0.24, R * 0.12); U.ink(c, col, lw * 0.6);
  for (const e of [-1, 1]) {
    if (dizzy) { U.line(c, e * R * 0.2 - R * 0.07, -R * 0.57, e * R * 0.2 + R * 0.07, -R * 0.43, lw * 0.6, '#fff'); U.line(c, e * R * 0.2 + R * 0.07, -R * 0.57, e * R * 0.2 - R * 0.07, -R * 0.43, lw * 0.6, '#fff'); }
    else { U.circle(c, e * R * 0.2, -R * 0.5, R * 0.08, '#fff'); U.circle(c, e * R * 0.2, -R * 0.52, R * 0.04, INK); }
  }
  U.circle(c, 0, -R * 0.88, R * 0.09, INK);
  // little arms reaching forward when carrying
  if (carrying) for (const e of [-1, 1]) U.disc(c, e * R * 0.3, -R * 0.95, R * 0.13, '#6b7088', lw * 0.5);
  c.restore();
};
