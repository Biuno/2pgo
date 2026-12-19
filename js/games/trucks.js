TP.register({
  id: 'trucks', name: 'Monster Smash', color: '#ff7a2f', target: 3, realtime: true, pointDelay: 1.8,
  how: 'Drag on your side to drive. Ram the other truck nose-first. Double-tap for nitro. Red barrels explode.',
  keys: 'Blue arrows, ↓ nitro  ·  Red W A D, S nitro',
  icon(c, w, h) {
    const U = TP.util;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d9a066'); g.addColorStop(1, '#b97d44'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(80,45,15,.25)'; c.lineWidth = 6; c.setLineDash([8, 8]);
    c.beginPath(); c.moveTo(w * 0.1, h); c.quadraticCurveTo(w * 0.2, h * 0.6, w * 0.42, h * 0.56); c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; U.circle(c, w * 0.5 + Math.cos(a) * w * 0.07, h * 0.42 + Math.sin(a) * w * 0.07, w * 0.025, '#ffd23f'); }
    TP.drawTruck(c, w * 0.35, h * 0.6, -0.5, w * 0.42, TP.P1, { tread: 0 });
    TP.drawTruck(c, w * 0.66, h * 0.32, 2.4, w * 0.42, TP.P2, { tread: 0, hp: 30 });
  },
  create(api) {
    const U = TP.util;
    let T, crates, barrels, pops, dust, ctrl, lastTap, endT, marks, mctx, botS, pairCd, shock;

    const L = () => Math.min(api.W * 0.19, api.H * 0.095, 84);
    const arena = () => {
      const W = api.W, H = api.H, tw = L() * 0.3;
      return { x0: tw * 1.6, x1: W - tw * 1.6, y0: api.inset.t + H * 0.06 + tw, y1: H - api.inset.b - H * 0.06 - tw, tw };
    };
    const fwd = t => [Math.cos(t.a), Math.sin(t.a)];
    const circles = t => { const l = L(), [fx, fy] = fwd(t); return [{ x: t.x + fx * l * 0.2, y: t.y + fy * l * 0.2, r: l * 0.3, front: true }, { x: t.x - fx * l * 0.2, y: t.y - fy * l * 0.2, r: l * 0.3, front: false }]; };
    const speed = t => Math.hypot(t.vx, t.vy);
    const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

    function reset() {
      const W = api.W, H = api.H, ar = arena();
      const mk = (p) => ({ p, x: W / 2 + (p === 1 ? -1 : 1) * W * 0.12, y: p === 1 ? ar.y1 - L() * 0.9 : ar.y0 + L() * 0.9, a: p === 1 ? -Math.PI / 2 : Math.PI / 2,
        vx: 0, vy: 0, hp: 100, shown: 100, steer: 0, tread: 0, nitro: 0, nCd: 1.5, bounce: 0, hitT: 0, ta: p === 1 ? -Math.PI / 2 : Math.PI / 2, th: 0, smokeT: 0, dead: false });
      T = { 1: mk(1), 2: mk(2) };
      crates = [{ x: W * 0.24, y: H / 2 }, { x: W * 0.76, y: H / 2 }].map(o => ({ ...o, alive: true, respawn: 0 }));
      barrels = [{ x: W / 2, y: H / 2 }].map(o => ({ ...o, alive: true, respawn: 0 }));
      pops = []; dust = []; ctrl = {}; lastTap = { 1: 0, 2: 0 }; endT = 0; pairCd = 0; shock = [];
      botS = { t: 0, ta: Math.PI / 2, th: 1, stuck: 0, wob: Math.random() * 10 };
      if (typeof document !== 'undefined') {
        marks = document.createElement('canvas'); marks.width = Math.ceil(W); marks.height = Math.ceil(H); mctx = marks.getContext('2d');
      }
    }

    function nitro(p) {
      const t = T[p]; if (t.nCd > 0 || t.dead || endT) return;
      t.nitro = 0.8; t.nCd = 3.5; api.sfx('dash'); api.buzz(15);
    }

    function damage(t, d, x, y, big) {
      if (t.dead || endT) return;
      d = Math.round(d); if (d < 1) return;
      t.hp = Math.max(0, t.hp - d); t.hitT = 1; t.bounce = 1;
      pops.push({ x, y, text: '-' + d, t: 0, p: t.p, big });
      if (t.hp <= 0) {
        t.dead = true; endT = 2;
        boom(t.x, t.y, 1.6);
        api.sfx('win'); api.buzz([60, 40, 80]);
      }
    }
    function boom(x, y, k) {
      api.burst(x, y, '#ffd23f', Math.round(22 * k), 1.3 * k, 1.3);
      api.burst(x, y, '#ff7a2f', Math.round(18 * k), 1.0 * k, 1.5);
      api.burst(x, y, '#3a3a44', Math.round(10 * k), 0.7 * k, 1.8);
      api.shake(10 * k); shock.push({ x, y, t: 0, r: L() * 2.2 * k });
      for (let i = 0; i < 10 * k; i++) dust.push({ x: x + U.rand(-1, 1) * L() * 0.4, y: y + U.rand(-1, 1) * L() * 0.4, vx: U.rand(-1, 1) * 60, vy: U.rand(-1, 1) * 60, r: L() * U.rand(0.2, 0.35), t: 0, life: U.rand(0.8, 1.4), c: '#55505a' });
    }

    /* ---------- controls ---------- */
    function sideOf(p) { return api.bot ? 1 : p.side; }
    function onDown(p) {
      const s = sideOf(p), now = performance.now();
      if (now - lastTap[s] < 280) nitro(s);
      lastTap[s] = now;
      ctrl[p.id] = { s, bx: p.x, by: p.y, x: p.x, y: p.y };
    }
    function onMove(p) { const k = ctrl[p.id]; if (k) { k.x = p.x; k.y = p.y; } }
    function onUp(p) { delete ctrl[p.id]; }
    function onKey(k) { if (k === 'ArrowDown') nitro(1); if (k === 's') nitro(api.bot ? 1 : 2); }

    function input(s) {
      const t = T[s];
      for (const k of Object.values(ctrl)) if (k.s === s) {
        const dx = k.x - k.bx, dy = k.y - k.by, len = Math.hypot(dx, dy);
        if (len < 8) return { ta: t.a, th: 0 };
        // drag far enough and the base follows the finger, like a floating stick
        const max = L() * 0.75; if (len > max) { k.bx = k.x - dx / len * max; k.by = k.y - dy / len * max; }
        return { ta: Math.atan2(dy, dx), th: U.clamp((len - 8) / (L() * 0.55), 0, 1) };
      }
      const K = api.keys;
      const keyset = s === 1 ? ['ArrowUp', 'ArrowLeft', 'ArrowRight'] : ['w', 'a', 'd'];
      let up = K.has(keyset[0]), tl = K.has(keyset[1]), tr = K.has(keyset[2]);
      if (s === 1 && api.bot) { up = up || K.has('w'); tl = tl || K.has('a'); tr = tr || K.has('d'); }
      if (up || tl || tr) return { ta: t.a + ((tr ? 1 : 0) - (tl ? 1 : 0)) * 0.9, th: up ? 1 : 0.55 };
      return { ta: t.a, th: 0 };
    }

    function botInput(dt) {
      const me = T[2], op = T[1], l = L(), d = api.diff;
      botS.t -= dt; botS.back = Math.max(0, (botS.back || 0) - dt);
      if (speed(me) < l * 0.5) botS.stuck += dt; else botS.stuck = Math.max(0, botS.stuck - dt * 2);
      const close = Math.hypot(op.x - me.x, op.y - me.y) < l * 1.5;
      if (close && speed(me) < l * 1.3) botS.pin = (botS.pin || 0) + dt; else botS.pin = 0;
      if (botS.pin > [0.9, 0.5, 0.3][d] || (botS.stuck > 1 && !botS.back)) { botS.back = U.rand(0.6, 0.9); botS.pin = 0; botS.stuck = 0; botS.t = 0; }
      if (botS.back > 0) {
        // reverse away to get a run-up
        const away = Math.atan2(me.y - op.y, me.x - op.x);
        return { ta: close ? away : me.a + Math.PI, th: 1 };
      }
      if (botS.t <= 0) {
        botS.t = [0.45, 0.22, 0.08][d];
        const dist = Math.hypot(op.x - me.x, op.y - me.y);
        const lead = dist / (speed(me) + l * 3) * [0.2, 0.6, 1][d];
        let tx = op.x + op.vx * lead, ty = op.y + op.vy * lead;
        // aim for the side of the other truck, not its nose
        if (d > 0) {
          const [fx, fy] = fwd(op), toMe = [me.x - op.x, me.y - op.y], facing = (fx * toMe[0] + fy * toMe[1]) / (dist || 1);
          if (facing > 0.3) { const side = (-fy * toMe[0] + fx * toMe[1]) > 0 ? 1 : -1; tx += -fy * side * l * 0.9 * (d === 2 ? 1 : 0.6); ty += fx * side * l * 0.9 * (d === 2 ? 1 : 0.6); }
        }
        // steer around a live barrel unless the target is right by it
        for (const b of barrels) if (b.alive && d > 0) {
          const bd = Math.hypot(b.x - me.x, b.y - me.y), od = Math.hypot(b.x - op.x, b.y - op.y);
          if (bd < l * 1.8 && od > l * 1.4) { tx += (me.x - b.x) / bd * l * 1.5; ty += (me.y - b.y) / bd * l * 1.5; }
        }
        let ta = Math.atan2(ty - me.y, tx - me.x) + Math.sin(performance.now() / 600 + botS.wob) * [0.45, 0.2, 0.05][d];
        botS.ta = ta; botS.th = [0.78, 0.92, 1][d];
        if (me.nCd <= 0 && Math.abs(angDiff(ta, me.a)) < 0.3 && dist < l * 5 && dist > l * 1.4 && Math.random() < [0.15, 0.5, 0.9][d]) nitro(2);
      }
      return { ta: botS.ta, th: botS.th };
    }

    /* ---------- physics ---------- */
    function drive(t, inp, dt) {
      const l = L();
      if (t.dead) { t.vx *= Math.exp(-2 * dt); t.vy *= Math.exp(-2 * dt); t.x += t.vx * dt; t.y += t.vy * dt; return; }
      t.ta = inp.ta; t.th = inp.th;
      const sp = speed(t), [f0x, f0y] = fwd(t), vf0 = t.vx * f0x + t.vy * f0y;
      let diff = angDiff(inp.ta, t.a);
      // pull back behind the truck and it reverses, swinging its tail toward the finger
      const rev = inp.th > 0 && Math.abs(diff) > 2.3 && vf0 < l * 1.2 && t.nitro <= 0;
      if (rev) diff = angDiff(inp.ta + Math.PI, t.a);
      t.rev = rev;
      const rate = 3.4 * U.clamp(sp / (l * 1.6), 0.4, 1) * (inp.th > 0 ? 1 : 0.5);
      t.a += U.clamp(diff, -rate * dt, rate * dt);
      t.steer = U.lerp(t.steer, U.clamp(rev ? -diff : diff, -0.55, 0.55), 1 - Math.exp(-10 * dt));
      const [fx, fy] = fwd(t), boost = t.nitro > 0 ? 2.4 : 1;
      const acc = inp.th * l * 8 * boost * (rev ? -0.6 : Math.abs(diff) > 1.6 ? 0.45 : 1);
      t.vx += fx * acc * dt; t.vy += fy * acc * dt;
      // tyres grip sideways, roll forward
      const vf = t.vx * fx + t.vy * fy, vl = -t.vx * fy + t.vy * fx;
      const nf = vf * Math.exp(-(inp.th > 0 ? 0.8 : 1.8) * dt), nl = vl * Math.exp(-5.5 * dt);
      t.vx = fx * nf - fy * nl; t.vy = fy * nf + fx * nl;
      const vmax = l * (t.nitro > 0 ? 8.5 : rev ? 2.5 : 5.2), s2 = speed(t);
      if (s2 > vmax) { t.vx *= vmax / s2; t.vy *= vmax / s2; }
      t.x += t.vx * dt; t.y += t.vy * dt;
      t.tread += nf * dt;
      // skid marks and dust where the tyres slide or spin
      const slide = Math.abs(nl) > l * 0.9 || t.nitro > 0 || (inp.th > 0.6 && sp < l * 1.5);
      if (mctx) {
        const [bx, by] = [t.x - fx * l * 0.3, t.y - fy * l * 0.3], wo = l * 0.36;
        mctx.fillStyle = slide ? 'rgba(60,30,10,.16)' : 'rgba(60,30,10,.035)';
        for (const e of [-1, 1]) { mctx.beginPath(); mctx.arc(bx - fy * wo * e, by + fx * wo * e, l * 0.07, 0, 7); mctx.fill(); }
      }
      if (slide && Math.random() < 0.6 && dust.length < 90) {
        const e = Math.random() < 0.5 ? -1 : 1;
        dust.push({ x: t.x - fx * l * 0.35 - fy * l * 0.36 * e, y: t.y - fy * l * 0.35 + fx * l * 0.36 * e, vx: -fx * 40 + U.rand(-20, 20), vy: -fy * 40 + U.rand(-20, 20), r: l * U.rand(0.1, 0.2), t: 0, life: U.rand(0.5, 0.9), c: '#c99a68' });
      }
    }

    function walls(t) {
      const ar = arena();
      for (const ci of circles(t)) {
        let nx = 0, ny = 0, pen = 0;
        if (ci.x - ci.r < ar.x0) { nx = 1; pen = ar.x0 - (ci.x - ci.r); }
        else if (ci.x + ci.r > ar.x1) { nx = -1; pen = ci.x + ci.r - ar.x1; }
        if (pen > 0) { t.x += nx * pen; const vn = t.vx * nx; if (vn < 0) { t.vx -= nx * vn * 1.45; bumpWall(t, -vn); } }
        pen = 0;
        if (ci.y - ci.r < ar.y0) { ny = 1; pen = ar.y0 - (ci.y - ci.r); }
        else if (ci.y + ci.r > ar.y1) { ny = -1; pen = ci.y + ci.r - ar.y1; }
        if (pen > 0) { t.y += ny * pen; const vn = t.vy * ny; if (vn < 0) { t.vy -= ny * vn * 1.45; bumpWall(t, -vn); } }
      }
    }
    function bumpWall(t, v) { if (v > L() * 1.5) { t.bounce = Math.max(t.bounce, 0.6); api.sfx('wall'); if (v > L() * 4) api.shake(3); } }

    function truckHit() {
      const A = T[1], B = T[2], l = L();
      for (const ca of circles(A)) for (const cb of circles(B)) {
        const dx = cb.x - ca.x, dy = cb.y - ca.y, d = Math.hypot(dx, dy), rr = ca.r + cb.r;
        if (d >= rr || d === 0) continue;
        const nx = dx / d, ny = dy / d, pen = rr - d;
        A.x -= nx * pen / 2; A.y -= ny * pen / 2; B.x += nx * pen / 2; B.y += ny * pen / 2;
        const vn = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
        if (vn <= 0) continue;
        const j = vn * 0.78;
        A.vx -= nx * j; A.vy -= ny * j; B.vx += nx * j; B.vy += ny * j;
        if (vn < l * 1.1 || pairCd > 0) continue;
        pairCd = 0.35;
        const [afx, afy] = fwd(A), [bfx, bfy] = fwd(B);
        const aAtk = ca.front && afx * nx + afy * ny > 0.45, bAtk = cb.front && -(bfx * nx + bfy * ny) > 0.45;
        const dmg = (vn / l - 1.1) * 5.5 * (1 + (A.nitro > 0 || B.nitro > 0 ? 0.25 : 0));
        const mx = (ca.x + cb.x) / 2, my = (ca.y + cb.y) / 2;
        if (aAtk && !bAtk) { damage(B, dmg, mx, my, dmg > 20); damage(A, dmg * 0.12, mx, my); }
        else if (bAtk && !aAtk) { damage(A, dmg, mx, my, dmg > 20); damage(B, dmg * 0.12, mx, my); }
        else if (aAtk && bAtk) { damage(A, dmg * 0.5, mx, my); damage(B, dmg * 0.5, mx, my); }
        else { damage(A, dmg * 0.25, mx, my); damage(B, dmg * 0.25, mx, my); }
        api.burst(mx, my, '#ffd23f', Math.round(U.clamp(dmg, 6, 26)), 1.1, 0.8);
        api.burst(mx, my, '#fff', 6, 0.8, 0.6);
        api.shake(U.clamp(dmg * 0.35, 3, 11)); api.sfx('hit'); api.buzz(dmg > 20 ? [40, 30, 40] : 25);
        return;
      }
    }

    function props(t, dt) {
      const l = L();
      for (const cr of crates) if (cr.alive) for (const ci of circles(t)) {
        const r = l * 0.3, dx = ci.x - cr.x, dy = ci.y - cr.y, d = Math.hypot(dx, dy);
        if (d >= r + ci.r || d === 0) continue;
        if (speed(t) > l * 1.6) {
          cr.alive = false; cr.respawn = 6; t.vx *= 0.82; t.vy *= 0.82; t.bounce = 0.7;
          api.burst(cr.x, cr.y, '#c08040', 16, 0.9, 1.1); api.burst(cr.x, cr.y, '#8a5a2a', 8, 0.7, 1.4); api.sfx('wall'); api.shake(4); api.buzz(15);
          pops.push({ x: cr.x, y: cr.y, text: 'SMASH!', t: 0, p: t.p });
        } else {
          const nx = dx / d, ny = dy / d; t.x += nx * (r + ci.r - d); t.y += ny * (r + ci.r - d);
          const vn = t.vx * nx + t.vy * ny; if (vn < 0) { t.vx -= nx * vn * 1.3; t.vy -= ny * vn * 1.3; }
        }
        break;
      }
      for (const b of barrels) if (b.alive) for (const ci of circles(t)) {
        if (Math.hypot(ci.x - b.x, ci.y - b.y) > l * 0.22 + ci.r) continue;
        b.alive = false; b.respawn = 7;
        boom(b.x, b.y, 1); api.sfx('bad'); api.buzz([50, 30, 50]);
        for (const o of [T[1], T[2]]) {
          const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1, R = l * 1.9;
          if (d > R) continue;
          const k = 1 - d / R; o.vx += dx / d * l * 7 * k; o.vy += dy / d * l * 7 * k; o.a += U.rand(-1, 1) * k * 0.8;
          damage(o, 6 + 22 * k, o.x, o.y - l * 0.3, k > 0.6);
        }
        break;
      }
    }

    function update(dt) {
      const W = api.W, H = api.H;
      for (const pp of pops) pp.t += dt; pops = pops.filter(pp => pp.t < 1.1);
      for (const s of shock) s.t += dt; shock = shock.filter(s => s.t < 0.5);
      for (const d of dust) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 0.94; d.vy *= 0.94; } dust = dust.filter(d => d.t < d.life);
      pairCd = Math.max(0, pairCd - dt);
      for (const o of [...crates, ...barrels]) if (!o.alive) { o.respawn -= dt; if (o.respawn <= 0) { const clear = [T[1], T[2]].every(t => Math.hypot(t.x - o.x, t.y - o.y) > L() * 1.4); if (clear) { o.alive = true; api.ripple(o.x, o.y, '#fff', L() * 0.6); } } }
      for (const p of [1, 2]) {
        const t = T[p];
        t.nitro = Math.max(0, t.nitro - dt); t.nCd = Math.max(0, t.nCd - dt);
        t.bounce = Math.max(0, t.bounce - dt * 3); t.hitT = Math.max(0, t.hitT - dt * 3);
        t.shown = U.lerp(t.shown, t.hp, 1 - Math.exp(-6 * dt));
        // smoke when hurt, more when nearly wrecked
        t.smokeT -= dt;
        if (t.hp < 60 && t.smokeT <= 0 && dust.length < 110) {
          t.smokeT = t.hp < 30 ? 0.05 : 0.14;
          const [fx, fy] = fwd(t);
          dust.push({ x: t.x + fx * L() * 0.3, y: t.y + fy * L() * 0.3, vx: U.rand(-15, 15), vy: U.rand(-30, -10), r: L() * U.rand(0.12, 0.2), t: 0, life: 1, c: t.hp < 30 ? '#3d3a44' : '#8a8790' });
        }
        if (t.nitro > 0 && dust.length < 110) { const [fx, fy] = fwd(t); dust.push({ x: t.x - fx * L() * 0.55, y: t.y - fy * L() * 0.55, vx: -fx * 120, vy: -fy * 120, r: L() * 0.12, t: 0, life: 0.3, c: '#ffb340' }); }
      }
      if (endT) {
        endT -= dt;
        for (const p of [1, 2]) drive(T[p], { ta: T[p].a, th: 0 }, dt);
        if (endT <= 0) { endT = 0; const w = T[1].dead && T[2].dead ? 0 : T[1].dead ? 2 : 1; api.point(w, `${Math.ceil(T[1].hp)} : ${Math.ceil(T[2].hp)} armour`); }
        return;
      }
      drive(T[1], input(1), dt);
      drive(T[2], api.bot ? botInput(dt) : input(2), dt);
      truckHit();
      for (const p of [1, 2]) { props(T[p], dt); walls(T[p]); }
      void W; void H;
    }
    function updateAfterPoint(dt) {
      for (const d of dust) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; } dust = dust.filter(d => d.t < d.life);
      for (const pp of pops) pp.t += dt;
    }

    /* ---------- drawing ---------- */
    function drawArena(c) {
      const W = api.W, H = api.H, ar = arena(), lw = TP.lw, tw = ar.tw;
      c.fillStyle = '#2b2530'; c.fillRect(0, 0, W, H);
      // dirt floor
      const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, '#d8a46c'); g.addColorStop(1, '#b07a45');
      c.fillStyle = g; c.fillRect(ar.x0 - tw, ar.y0 - tw, ar.x1 - ar.x0 + tw * 2, ar.y1 - ar.y0 + tw * 2);
      c.fillStyle = 'rgba(90,50,20,.12)';
      for (let i = 0; i < 70; i++) { const x = ar.x0 + ((i * 137.5) % (ar.x1 - ar.x0)), y = ar.y0 + ((i * 89.3) % (ar.y1 - ar.y0)); c.beginPath(); c.ellipse(x, y, 6 + (i % 4) * 3, 3 + (i % 3) * 2, i, 0, 7); c.fill(); }
      // team zones: blue at the bottom, red at the top
      for (const p of [1, 2]) {
        const y = p === 1 ? ar.y1 : ar.y0, gg = c.createLinearGradient(0, y, 0, y + (p === 1 ? -1 : 1) * H * 0.2);
        gg.addColorStop(0, p === 1 ? 'rgba(63,142,252,.28)' : 'rgba(255,93,115,.28)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gg; c.fillRect(ar.x0, p === 1 ? ar.y1 - H * 0.2 : ar.y0, ar.x1 - ar.x0, H * 0.2);
      }
      c.save(); c.globalAlpha = 0.5; c.setLineDash([10, 12]); U.ring(c, W / 2, H / 2, Math.min(W, H) * 0.2, 4, 'rgba(255,255,255,.6)'); c.restore();
      if (marks) c.drawImage(marks, 0, 0, W, H);
      // tyre walls
      const tyre = (x, y, r) => { U.disc(c, x, y, r, '#26262e', lw * 0.6); U.circle(c, x, y, r * 0.45, '#4a4a55'); U.circle(c, x - r * 0.25, y - r * 0.3, r * 0.18, 'rgba(255,255,255,.15)'); };
      const step = tw * 1.9;
      for (let x = ar.x0 - tw; x <= ar.x1 + tw; x += step) { tyre(x, ar.y0 - tw, tw); tyre(x, ar.y1 + tw, tw); }
      for (let y = ar.y0 + step * 0.5; y <= ar.y1 - step * 0.3; y += step) { tyre(ar.x0 - tw, y, tw); tyre(ar.x1 + tw, y, tw); }
      // stripes painted on the top and bottom tyres
      for (const p of [1, 2]) { const y = p === 1 ? ar.y1 + tw : ar.y0 - tw; U.line(c, ar.x0, y, ar.x1, y, tw * 0.35, TP.color(p) + '99', 'butt'); }
    }

    function drawCrate(c, cr) {
      const r = L() * 0.3, lw = TP.lw;
      c.save(); c.globalAlpha = 0.28; U.box(c, cr.x - r + 4, cr.y - r + 6, r * 2, r * 2, 4, '#000', 0); c.restore();
      U.box(c, cr.x - r, cr.y - r, r * 2, r * 2, 4, '#c98a4b', lw * 0.8);
      U.box(c, cr.x - r * 0.78, cr.y - r * 0.78, r * 1.56, r * 1.56, 2, null, lw * 0.5);
      U.line(c, cr.x - r * 0.75, cr.y - r * 0.75, cr.x + r * 0.75, cr.y + r * 0.75, lw * 0.6, '#8a5a2a');
      U.line(c, cr.x - r * 0.75, cr.y + r * 0.75, cr.x + r * 0.75, cr.y - r * 0.75, lw * 0.6, '#8a5a2a');
    }
    function drawBarrel(c, b) {
      const r = L() * 0.22, lw = TP.lw, pulse = 1 + Math.sin(performance.now() / 180) * 0.04;
      c.save(); c.globalAlpha = 0.28; U.circle(c, b.x + 3, b.y + 6, r, '#000'); c.restore();
      U.disc(c, b.x, b.y, r * pulse, '#e8453c', lw * 0.8);
      U.ring(c, b.x, b.y, r * 0.68, lw * 0.6, '#a82a24');
      U.circle(c, b.x, b.y, r * 0.42, '#ffd23f');
      c.beginPath(); c.moveTo(b.x, b.y - r * 0.3); c.lineTo(b.x - r * 0.26, b.y + r * 0.2); c.lineTo(b.x + r * 0.26, b.y + r * 0.2); c.closePath(); c.fillStyle = TP.INK; c.fill();
      U.circle(c, b.x - r * 0.35, b.y - r * 0.4, r * 0.16, 'rgba(255,255,255,.5)');
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, l = L();
      drawArena(c);
      if (!T) return;
      for (const cr of crates) if (cr.alive) drawCrate(c, cr);
      for (const b of barrels) if (b.alive) drawBarrel(c, b);
      for (const s of shock) { const k = s.t / 0.5; c.save(); c.globalAlpha = 1 - k; U.ring(c, s.x, s.y, s.r * U.ease(k), lw * 2 * (1 - k) + 1, '#fff'); c.restore(); }
      for (const d of dust) if (d.c === '#c99a68') { const k = d.t / d.life; c.save(); c.globalAlpha = (1 - k) * 0.55; U.circle(c, d.x, d.y, d.r * (1 + k * 1.4), d.c); c.restore(); }
      for (const p of [1, 2]) {
        const t = T[p];
        TP.drawTruck(c, t.x, t.y, t.a, l, TP.color(p), { steer: t.steer, tread: t.tread, bounce: t.bounce, hp: t.hp, nitro: t.nitro, dead: t.dead, hit: t.hitT });
      }
      for (const d of dust) if (d.c !== '#c99a68') { const k = d.t / d.life; c.save(); c.globalAlpha = (1 - k) * (d.c === '#ffb340' ? 0.9 : 0.6); U.circle(c, d.x, d.y, d.r * (1 + k * (d.c === '#ffb340' ? -0.6 : 1.5)), d.c); c.restore(); }
      // joysticks under the fingers
      for (const k of Object.values(ctrl)) {
        c.save(); c.globalAlpha = 0.5;
        U.ring(c, k.bx, k.by, l * 0.75, 3, '#fff');
        U.circle(c, k.x, k.y, l * 0.28, TP.color(k.s));
        U.ring(c, k.x, k.y, l * 0.28, 3, '#fff');
        c.restore();
      }
      for (const pp of pops) {
        const k = U.back(Math.min(1, pp.t * 5)), flip = pp.p === 2 && api.pvp;
        c.save(); c.globalAlpha = U.clamp((1.1 - pp.t) * 3, 0, 1);
        U.otext(c, pp.text, pp.x, pp.y - l * 0.5 - pp.t * 40, l * (pp.big ? 0.42 : 0.3) * k, pp.big ? '#ffd23f' : '#fff', flip);
        c.restore();
      }
      // armour bars and nitro gauges at each player's edge
      const fs = U.clamp(W * 0.035, 11, 14);
      for (const p of [1, 2]) {
        const t = T[p], flip = p === 2 && api.pvp;
        c.save();
        if (p === 2) { c.translate(W, H); c.rotate(Math.PI); }
        const y = H - api.inset.b - H * 0.03, bw = W * 0.42, x0 = W / 2 - bw / 2;
        if (!flip && p === 2) { c.restore(); c.save(); }
        const yy = p === 2 && !flip ? api.inset.t + H * 0.03 : y;
        U.box(c, x0, yy - fs * 0.6, bw, fs * 1.2, fs * 0.6, 'rgba(0,0,0,.45)', lw * 0.6);
        const k = U.clamp(t.shown / 100, 0, 1), kk = U.clamp(t.hp / 100, 0, 1);
        if (k > kk) U.box(c, x0 + 3, yy - fs * 0.6 + 3, (bw - 6) * k, fs * 1.2 - 6, fs * 0.45, '#fff', 0);
        if (kk > 0) U.box(c, x0 + 3, yy - fs * 0.6 + 3, Math.max(fs * 0.9, (bw - 6) * kk), fs * 1.2 - 6, fs * 0.45, kk < 0.3 ? '#ff5d73' : TP.color(p), 0);
        U.text(c, 'ARMOUR', W / 2, yy, fs * 0.75, '#fff');
        // nitro dial
        const nx = x0 - fs * 1.8, ready = t.nCd <= 0;
        U.disc(c, nx, yy, fs * 1.1, ready ? '#ffb340' : 'rgba(0,0,0,.45)', lw * 0.6);
        if (!ready) { c.beginPath(); c.moveTo(nx, yy); c.arc(nx, yy, fs * 0.95, -Math.PI / 2, -Math.PI / 2 + (1 - t.nCd / 3.5) * Math.PI * 2); c.closePath(); c.fillStyle = 'rgba(255,179,64,.6)'; c.fill(); }
        U.text(c, 'N2O', nx, yy, fs * 0.6, ready ? TP.INK : '#fff');
        c.restore();
      }
      if (api.round === 0 && !endT && T[1].tread === 0) {
        U.pill(c, 'DRAG TO DRIVE · DOUBLE-TAP NITRO', W / 2, H * 0.66, fs, TP.INK, '#fff');
        if (api.pvp) U.pill(c, 'DRAG TO DRIVE · DOUBLE-TAP NITRO', W / 2, H * 0.34, fs, TP.INK, '#fff', true);
      }
    }

    return { reset, update, updateAfterPoint, draw, onDown, onMove, onUp, onKey, get _s() { return { a: T[1].hp, b: T[2].hp, x: Math.round(T[2].x), y: Math.round(T[2].y), v: Math.round(Math.hypot(T[2].vx, T[2].vy)) }; } };
  },
});

/* top-down monster truck, nose pointing along angle a; L is its length */
TP.drawTruck = function (c, x, y, a, L, col, o) {
  const U = TP.util, INK = TP.INK, lw = Math.max(1.5, L * 0.035);
  o = o || {};
  const hp = o.hp === undefined ? 100 : o.hp, dead = o.dead, bnc = o.bounce || 0, Wd = L * 0.62;
  c.save(); c.translate(x, y); c.rotate(a);
  // shadow
  c.save(); c.globalAlpha = 0.3; U.box(c, -L * 0.5 + L * 0.05, -Wd * 0.62 + L * 0.08, L, Wd * 1.24, L * 0.16, '#000', 0); c.restore();
  // nitro flame out the back
  if (o.nitro > 0 && !dead) {
    const f = L * (0.35 + Math.random() * 0.2);
    for (const e of [-1, 1]) {
      c.beginPath(); c.moveTo(-L * 0.46, e * Wd * 0.2 - L * 0.06); c.lineTo(-L * 0.46 - f, e * Wd * 0.2); c.lineTo(-L * 0.46, e * Wd * 0.2 + L * 0.06); c.closePath(); c.fillStyle = '#ffb340'; c.fill();
      c.beginPath(); c.moveTo(-L * 0.46, e * Wd * 0.2 - L * 0.03); c.lineTo(-L * 0.46 - f * 0.55, e * Wd * 0.2); c.lineTo(-L * 0.46, e * Wd * 0.2 + L * 0.03); c.closePath(); c.fillStyle = '#fff3c0'; c.fill();
    }
  }
  // big tyres with tread that rolls
  const tl = L * 0.32, tw = L * 0.2, tread = o.tread || 0, gap = tl / 5;
  for (const [tx, ty, front] of [[L * 0.3, 1, true], [L * 0.3, -1, true], [-L * 0.3, 1, false], [-L * 0.3, -1, false]]) {
    c.save(); c.translate(tx, ty * (Wd / 2 + tw * 0.1)); if (front) c.rotate(o.steer || 0);
    U.box(c, -tl / 2, -tw / 2, tl, tw, tw * 0.35, '#25252d', lw);
    c.save(); c.beginPath(); U.rr(c, -tl / 2, -tw / 2, tl, tw, tw * 0.35); c.clip();
    c.strokeStyle = '#46464f'; c.lineWidth = Math.max(1.5, gap * 0.4);
    const off = ((-tread % gap) + gap) % gap;
    for (let k = -tl / 2 - gap + off; k < tl / 2 + gap; k += gap) { c.beginPath(); c.moveTo(k, -tw / 2); c.lineTo(k + gap * 0.4, 0); c.lineTo(k, tw / 2); c.stroke(); }
    c.restore();
    U.box(c, -tl * 0.18, -tw * 0.18 * ty - tw * 0.1, tl * 0.36, tw * 0.2, 2, '#9aa0b4', 0);
    c.restore();
  }
  // suspension: the body bobs over the wheels
  const sc = 1 + bnc * 0.07 * Math.sin(performance.now() / 30);
  c.scale(sc, sc);
  const body = dead ? '#4a4650' : col;
  // chassis
  U.box(c, -L * 0.47, -Wd * 0.42, L * 0.94, Wd * 0.84, L * 0.12, body, lw);
  // rear bed with ribs and roll bar
  U.box(c, -L * 0.44, -Wd * 0.34, L * 0.24, Wd * 0.68, L * 0.05, 'rgba(0,0,0,.25)', 0);
  for (let i = 0; i < 3; i++) U.line(c, -L * 0.4 + i * L * 0.07, -Wd * 0.3, -L * 0.4 + i * L * 0.07, Wd * 0.3, Math.max(1, lw * 0.5), 'rgba(0,0,0,.25)');
  // hood with flame decal
  if (!dead) {
    c.beginPath(); c.moveTo(L * 0.42, -Wd * 0.2); c.lineTo(L * 0.2, -Wd * 0.3); c.lineTo(L * 0.26, -Wd * 0.12); c.lineTo(L * 0.1, -Wd * 0.18); c.lineTo(L * 0.18, 0); c.lineTo(L * 0.1, Wd * 0.18); c.lineTo(L * 0.26, Wd * 0.12); c.lineTo(L * 0.2, Wd * 0.3); c.lineTo(L * 0.42, Wd * 0.2); c.closePath();
    c.fillStyle = '#ffd23f'; c.fill();
    c.beginPath(); c.moveTo(L * 0.42, -Wd * 0.1); c.lineTo(L * 0.26, -Wd * 0.14); c.lineTo(L * 0.3, 0); c.lineTo(L * 0.26, Wd * 0.14); c.lineTo(L * 0.42, Wd * 0.1); c.closePath(); c.fillStyle = '#ff7a2f'; c.fill();
  }
  // cab: roof, windscreen, light bar
  U.box(c, -L * 0.2, -Wd * 0.34, L * 0.32, Wd * 0.68, L * 0.08, dead ? '#38343d' : TP.dark(col === TP.P1 ? 1 : 2), lw * 0.8);
  U.box(c, L * 0.05, -Wd * 0.3, L * 0.08, Wd * 0.6, L * 0.03, '#2b3350', 0);
  U.line(c, L * 0.07, -Wd * 0.22, L * 0.11, -Wd * 0.05, Math.max(1, lw * 0.6), 'rgba(255,255,255,.45)');
  for (let i = 0; i < 4; i++) U.circle(c, -L * 0.02, -Wd * 0.21 + i * Wd * 0.14, L * 0.03, dead ? '#555' : '#ffe680');
  // exhaust stacks
  for (const e of [-1, 1]) U.disc(c, -L * 0.24, e * Wd * 0.38, L * 0.045, '#c7ccd8', lw * 0.5);
  // bumper and headlights
  U.box(c, L * 0.43, -Wd * 0.4, L * 0.07, Wd * 0.8, L * 0.03, '#2a2a33', lw * 0.6);
  if (!dead) for (const e of [-1, 1]) U.box(c, L * 0.38, e * Wd * 0.3 - L * 0.03, L * 0.05, L * 0.06, 1, '#fffbe0', 0);
  // gloss
  c.save(); c.globalAlpha = 0.18; U.box(c, -L * 0.42, -Wd * 0.38, L * 0.84, Wd * 0.16, L * 0.06, '#fff', 0); c.restore();
  // damage: dents, cracks, then fire
  if (hp < 75) { c.save(); c.globalAlpha = 0.35; c.beginPath(); c.ellipse(L * 0.25, Wd * 0.22, L * 0.06, L * 0.04, 0.5, 0, 7); c.ellipse(-L * 0.32, -Wd * 0.25, L * 0.05, L * 0.035, -0.3, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore(); }
  if (hp < 45) { c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = Math.max(1, lw * 0.5); c.beginPath(); c.moveTo(L * 0.3, -Wd * 0.3); c.lineTo(L * 0.22, -Wd * 0.18); c.lineTo(L * 0.27, -Wd * 0.08); c.moveTo(-L * 0.1, Wd * 0.38); c.lineTo(-L * 0.15, Wd * 0.25); c.stroke(); }
  if (hp < 25 && !dead) {
    const fl = 1 + Math.sin(performance.now() / 50) * 0.2;
    U.circle(c, L * 0.28, 0, L * 0.11 * fl, 'rgba(255,122,47,.85)'); U.circle(c, L * 0.29, 0, L * 0.06 * fl, '#ffe680');
  }
  if (o.hit > 0.4) { c.save(); c.globalAlpha = (o.hit - 0.4) * 0.9; U.box(c, -L * 0.47, -Wd * 0.42, L * 0.94, Wd * 0.84, L * 0.12, '#fff', 0); c.restore(); }
  c.restore();
};
