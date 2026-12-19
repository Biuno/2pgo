TP.register({
  id: 'tanks', name: 'Tank Duel', color: '#6b8f4e', target: 5, realtime: true, pointDelay: 1.3,
  how: 'Hold to drive · let go to fire',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = 'rgba(0,0,0,.12)';
    for (let i = 0; i < 6; i++) c.fillRect(0, i * 40, w, 20);
    U.box(c, w * 0.4, h * 0.44, w * 0.2, h * 0.12, 6, '#c9b48a');
    const tank = (x, y, a, p) => {
      c.save(); c.translate(x, y); c.rotate(a);
      U.box(c, -26, -22, 52, 44, 10, TP.color(p));
      U.box(c, -30, -26, 60, 10, 5, TP.INK, 0); U.box(c, -30, 16, 60, 10, 5, TP.INK, 0);
      U.box(c, 0, -6, 40, 12, 5, TP.dark(p));
      U.disc(c, 0, 0, 14, TP.light(p));
      c.restore();
    };
    tank(w * 0.3, h * 0.75, -1.1, 1); tank(w * 0.7, h * 0.25, 2.0, 2);
    U.disc(c, w * 0.52, h * 0.62, 7, '#fff', 4);
    U.disc(c, w * 0.6, h * 0.34, 7, '#fff', 4);
  },
  create(api) {
    const U = TP.util;
    // point-symmetric arena blocks (normalised to the arena box)
    const MAPS = [
      [[0.42, 0.46, 0.16, 0.08], [0.12, 0.28, 0.22, 0.05], [0.66, 0.67, 0.22, 0.05], [0.72, 0.2, 0.06, 0.14], [0.22, 0.66, 0.06, 0.14]],
      [[0.2, 0.47, 0.22, 0.06], [0.58, 0.47, 0.22, 0.06], [0.47, 0.24, 0.06, 0.12], [0.47, 0.64, 0.06, 0.12]],
      [[0.15, 0.2, 0.06, 0.2], [0.79, 0.6, 0.06, 0.2], [0.4, 0.38, 0.2, 0.06], [0.4, 0.56, 0.2, 0.06]],
    ];
    let tanks, bullets, map, boom, bot;

    const box = () => {
      const pad = 10, t = api.inset.t + 8, b = api.inset.b + 8;
      return { x: pad, y: t, w: api.W - pad * 2, h: api.H - t - b };
    };
    const R = () => Math.min(api.W, api.H) * 0.042;
    const blocks = () => { const a = box(); return map.map(([x, y, w, h]) => ({ x: a.x + x * a.w, y: a.y + y * a.h, w: w * a.w, h: h * a.h })); };

    function reset() {
      const a = box();
      map = MAPS[api.round % MAPS.length];
      tanks = {
        1: { x: a.x + a.w * 0.5, y: a.y + a.h * 0.88, a: -Math.PI / 2, hold: false, cd: 0, alive: true, tread: 0, spin: 1 },
        2: { x: a.x + a.w * 0.5, y: a.y + a.h * 0.12, a: Math.PI / 2, hold: false, cd: 0, alive: true, tread: 0, spin: 1 },
      };
      bullets = []; boom = null; marks = []; lastMark = {};
      bot = { holdT: 0, think: 0 };
    }

    function collideTank(t) {
      const a = box(), r = R();
      t.x = U.clamp(t.x, a.x + r, a.x + a.w - r); t.y = U.clamp(t.y, a.y + r, a.y + a.h - r);
      for (const b of blocks()) {
        const nx = U.clamp(t.x, b.x, b.x + b.w), ny = U.clamp(t.y, b.y, b.y + b.h);
        const dx = t.x - nx, dy = t.y - ny, d = Math.hypot(dx, dy);
        if (d < r) {
          if (d > 0.01) { t.x = nx + dx / d * r; t.y = ny + dy / d * r; }
          else t.y += t.y < b.y + b.h / 2 ? -r : r;
        }
      }
    }

    /** advance a bullet-like object by h; returns true if it should die */
    function moveShot(s, h) {
      const a = box(), br = R() * 0.22;
      const px = s.x, py = s.y;
      s.x += s.vx * h; s.y += s.vy * h;
      let bounced = false;
      if (s.x < a.x + br || s.x > a.x + a.w - br) { s.vx = -s.vx; s.x = U.clamp(s.x, a.x + br, a.x + a.w - br); bounced = true; }
      if (s.y < a.y + br || s.y > a.y + a.h - br) { s.vy = -s.vy; s.y = U.clamp(s.y, a.y + br, a.y + a.h - br); bounced = true; }
      for (const b of blocks()) {
        if (s.x > b.x - br && s.x < b.x + b.w + br && s.y > b.y - br && s.y < b.y + b.h + br) {
          const wasX = px > b.x - br && px < b.x + b.w + br;
          if (wasX) { s.vy = -s.vy; s.y = py; } else { s.vx = -s.vx; s.x = px; }
          bounced = true;
        }
      }
      if (bounced) s.b++;
      return s.b > 2;
    }

    function fire(p) {
      const t = tanks[p];
      if (t.cd > 0 || bullets.filter(b => b.p === p).length >= 3) return;
      const sp = Math.min(api.W, api.H) * 1.05, r = R();
      bullets.push({ p, x: t.x + Math.cos(t.a) * r * 1.3, y: t.y + Math.sin(t.a) * r * 1.3, vx: Math.cos(t.a) * sp, vy: Math.sin(t.a) * sp, b: 0, age: 0 });
      t.cd = 0.4;
      api.sfx('hit'); api.buzz(8);
      api.burst(t.x + Math.cos(t.a) * r * 1.5, t.y + Math.sin(t.a) * r * 1.5, '#ffd23f', 5, 0.5, 0.7);
    }

    /** would a shot fired now from tank p hit `target` (another tank) within its bounces? */
    function aimHits(p, target, ang) {
      const t = tanks[p], r = R(), sp = Math.min(api.W, api.H) * 1.05;
      const s = { x: t.x + Math.cos(ang) * r * 1.3, y: t.y + Math.sin(ang) * r * 1.3, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, b: 0 };
      const h = 1 / 90;
      for (let i = 0; i < 260; i++) {
        if (moveShot(s, h)) return 0;
        const tg = tanks[target];
        if (U.dist(s.x, s.y, tg.x, tg.y) < r * 1.05) return 1;
        if (i > 10 && U.dist(s.x, s.y, t.x, t.y) < r) return -1; // own goal
      }
      return 0;
    }

    function botControl(dt) {
      const t = tanks[2], me = 2, them = 1;
      bot.think -= dt;
      if (bot.holdT > 0) { bot.holdT -= dt; t.hold = bot.holdT > 0; if (!t.hold && aimHits(me, them, t.a) === 1) fire(2); return; }
      if (bot.think > 0) { t.hold = false; return; }
      bot.think = [0.12, 0.06, 0.02][api.diff];
      // danger: an incoming bullet close and heading at us -> drive to dodge
      const r = R();
      for (const b of bullets) {
        const dx = t.x - b.x, dy = t.y - b.y, sp = Math.hypot(b.vx, b.vy), along = (dx * b.vx + dy * b.vy) / sp;
        const perp = Math.abs(dx * b.vy - dy * b.vx) / sp;
        if (along > 0 && along < r * 7 && perp < r * 1.6 && Math.random() < [0.25, 0.6, 0.9][api.diff]) { bot.holdT = U.rand(0.2, 0.45); t.hold = true; return; }
      }
      const hit = aimHits(me, them, t.a);
      if (hit === 1 && t.cd <= 0 && Math.random() < [0.35, 0.7, 1][api.diff]) { fire(2); return; }
      // wander: occasionally drive a bit when facing roughly toward the centre
      const a = box(), cx = a.x + a.w / 2, cy = a.y + a.h / 2;
      const toC = Math.atan2(cy - t.y, cx - t.x), diff = Math.abs(Math.atan2(Math.sin(toC - t.a), Math.cos(toC - t.a)));
      if (diff < 0.4 && Math.random() < 0.08) { bot.holdT = U.rand(0.3, 0.8); t.hold = true; }
    }

    function update(dt) {
      // input
      for (const p of [1, 2]) {
        const t = tanks[p];
        if (p === 2 && api.bot) continue;
        let down = false;
        for (const q of api.pointers.values()) if (q.side === p) down = true;
        const k = p === 1 ? (api.keys.has(' ') || api.keys.has('ArrowUp')) : api.keys.has('w');
        down = down || k;
        if (t.hold && !down) fire(p);
        t.hold = down;
      }
      if (api.bot) botControl(dt);
      const r = R(), sp = Math.min(api.W, api.H) * 0.42;
      for (const p of [1, 2]) {
        const t = tanks[p];
        t.cd -= dt;
        if (t.hold) { t.x += Math.cos(t.a) * sp * dt; t.y += Math.sin(t.a) * sp * dt; t.tread += dt * 12; }
        else t.a += 2.7 * dt * t.spin;
        collideTank(t);
      }
      // tanks bump
      const t1 = tanks[1], t2 = tanks[2], d = U.dist(t1.x, t1.y, t2.x, t2.y);
      if (d < r * 2 && d > 0) { const ux = (t2.x - t1.x) / d, uy = (t2.y - t1.y) / d, o = (r * 2 - d) / 2; t1.x -= ux * o; t1.y -= uy * o; t2.x += ux * o; t2.y += uy * o; }
      // bullets
      for (const b of bullets) {
        b.age += dt;
        const n = 3;
        for (let i = 0; i < n && !b.dead; i++) {
          const before = b.b;
          if (moveShot(b, dt / n)) { b.dead = true; api.burst(b.x, b.y, '#fff', 4, 0.4, 0.6); }
          else if (b.b !== before) api.sfx('wall');
          for (const p of [1, 2]) {
            const t = tanks[p];
            if ((p !== b.p || b.age > 0.15) && U.dist(b.x, b.y, t.x, t.y) < r * 1.05) {
              b.dead = true; t.alive = false;
              boom = { x: t.x, y: t.y, t: 0 };
              api.burst(t.x, t.y, TP.color(p), 26, 1.3, 1.3); api.burst(t.x, t.y, '#ffd23f', 16, 1, 1);
              api.shake(10); api.buzz(60); api.sfx('bad');
              const w = p === 1 ? 2 : 1;
              api.point(w, p === b.p ? 'OWN GOAL!' : undefined);
              return;
            }
          }
        }
      }
      bullets = bullets.filter(b => !b.dead);
    }

    function updateAfterPoint(dt) {
      if (boom) boom.t += dt;
      for (const b of bullets) moveShot(b, dt);
    }

    let marks = [], fx = [], lastMark = {};
    function drawTank(c, p) {
      const t = tanks[p], r = R(), lw = TP.lw, col = TP.color(p);
      if (!t.alive) {
        c.save(); c.translate(t.x, t.y); c.rotate(t.a);
        U.box(c, -r * 1.05, -r * 0.95, r * 2.1, r * 1.9, r * 0.35, '#3b3f4f', lw * 0.8);
        U.disc(c, 0, 0, r * 0.45, '#2b2f3a', lw * 0.6);
        c.restore();
        for (let i = 0; i < 3; i++) { const k = ((performance.now() / 1000 + i * 0.4) % 1.2) / 1.2; U.circle(c, t.x + Math.sin(i * 2 + k * 3) * r * 0.4, t.y - k * r * 2.5, r * (0.3 + k * 0.5), `rgba(60,60,70,${0.5 * (1 - k)})`); }
        return;
      }
      const rc = (t.recoil || 0);
      c.save(); c.translate(t.x, t.y);
      c.save(); c.globalAlpha = 0.25; c.beginPath(); c.ellipse(0, lw * 2.5, r * 1.25, r * 1.1, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
      c.rotate(t.a);
      // treads with moving links
      for (const sd of [-1, 1]) {
        U.box(c, -r * 1.1, sd * r * 0.95 - r * 0.32, r * 2.2, r * 0.64, r * 0.24, '#2b2f3a', lw * 0.7);
        c.save(); c.beginPath(); U.rr(c, -r * 1.1, sd * r * 0.95 - r * 0.32, r * 2.2, r * 0.64, r * 0.24); c.clip();
        c.fillStyle = 'rgba(255,255,255,.22)';
        for (let i = -1; i < 9; i++) { const x = -r * 1.1 + (((i * r * 0.28) + t.tread * r * 0.12) % (r * 2.5)); c.fillRect(x, sd * r * 0.95 - r * 0.3, r * 0.1, r * 0.6); }
        c.restore();
      }
      // hull with panel lines and rivets
      U.box(c, -r * 0.92, -r * 0.72, r * 1.84, r * 1.44, r * 0.3, col, lw * 0.8);
      U.box(c, -r * 0.92 + r * 0.12, -r * 0.6, r * 1.6, r * 0.2, r * 0.1, 'rgba(255,255,255,.25)', 0);
      U.line(c, -r * 0.55, -r * 0.62, -r * 0.55, r * 0.62, 1.5, 'rgba(0,0,0,.2)');
      for (const [x, y] of [[-0.75, -0.55], [-0.75, 0.55], [0.75, -0.55], [0.75, 0.55]]) U.circle(c, x * r, y * r, r * 0.06, 'rgba(0,0,0,.3)');
      // barrel with recoil, turret, hatch
      const bx = -rc * r * 0.35;
      U.box(c, bx, -r * 0.16, r * 1.55, r * 0.32, r * 0.1, TP.dark(p), lw * 0.8);
      U.box(c, bx + r * 1.32, -r * 0.21, r * 0.3, r * 0.42, r * 0.08, TP.dark(p), lw * 0.7);
      U.disc(c, 0, 0, r * 0.55, TP.light(p), lw * 0.8);
      U.disc(c, -r * 0.12, 0, r * 0.2, col, lw * 0.5);
      if (rc > 0.6) {
        c.save(); c.translate(r * 1.75, 0); c.globalAlpha = (rc - 0.6) * 2.5;
        c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = i % 2 ? r * 0.25 : r * 0.6; c.lineTo(Math.cos(a) * rr * 1.3 + r * 0.2, Math.sin(a) * rr); } c.closePath(); c.fillStyle = '#ffd23f'; c.fill();
        c.restore();
      }
      c.restore();
      if (t.hold) { const k = (performance.now() / 600) % 1; U.ring(c, t.x, t.y, r * (1.4 + k * 0.4), lw * 0.6, `rgba(255,255,255,${0.6 * (1 - k)})`); }
    }

    function draw(c) {
      const W = api.W, H = api.H, a = box(), lw = TP.lw, r = R();
      // sandy battlefield
      c.fillStyle = '#7a6a45'; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.12);
      const sand = c.createLinearGradient(0, a.y, 0, a.y + a.h); sand.addColorStop(0, '#e8cf96'); sand.addColorStop(0.5, '#f2dcaa'); sand.addColorStop(1, '#e8cf96');
      U.box(c, a.x, a.y + lw * 2, a.w, a.h, 18, 'rgba(0,0,0,.25)', 0);
      U.box(c, a.x, a.y, a.w, a.h, 18, sand, lw);
      c.save(); U.rr(c, a.x, a.y, a.w, a.h, 18); c.clip();
      // dune ripples
      c.strokeStyle = 'rgba(170,130,70,.18)'; c.lineWidth = 2;
      for (let y = a.y + 20; y < a.y + a.h; y += 26) { c.beginPath(); for (let x = a.x; x <= a.x + a.w; x += 12) c.lineTo(x, y + Math.sin(x * 0.04 + y * 0.1) * 5); c.stroke(); }
      // tread marks
      if (tanks) for (const p of [1, 2]) {
        const t = tanks[p], lm = lastMark[p];
        if (t.alive && (!lm || Math.hypot(t.x - lm.x, t.y - lm.y) > r * 0.35)) { marks.push({ x: t.x, y: t.y, a: t.a }); lastMark[p] = { x: t.x, y: t.y }; if (marks.length > 400) marks.shift(); }
      }
      c.fillStyle = 'rgba(120,85,40,.16)';
      for (const m of marks) { c.save(); c.translate(m.x, m.y); c.rotate(m.a); c.fillRect(-r * 0.2, -r * 1.2, r * 0.4, r * 0.45); c.fillRect(-r * 0.2, r * 0.75, r * 0.4, r * 0.45); c.restore(); }
      U.line(c, a.x, H / 2, a.x + a.w, H / 2, 2, 'rgba(120,85,40,.3)', 'butt');
      c.restore();
      if (!tanks) return;
      U.fieldScore(c, api, W / 2, H * 0.3, H * 0.7, Math.min(W, H) * 0.28, 'rgba(120,85,40,.12)');
      for (const b of blocks()) {
        U.box(c, b.x, b.y + lw * 2, b.w, b.h, 6, 'rgba(0,0,0,.25)', 0);
        U.box(c, b.x, b.y, b.w, b.h, 6, '#b98a52', lw);
        c.save(); U.rr(c, b.x, b.y, b.w, b.h, 6); c.clip();
        c.strokeStyle = 'rgba(90,55,20,.35)'; c.lineWidth = 1.5;
        const horiz = b.w >= b.h, step = Math.max(8, Math.min(b.w, b.h) * 0.33);
        if (horiz) for (let y = b.y + step; y < b.y + b.h; y += step) { c.beginPath(); c.moveTo(b.x, y); c.lineTo(b.x + b.w, y); c.stroke(); }
        else for (let x = b.x + step; x < b.x + b.w; x += step) { c.beginPath(); c.moveTo(x, b.y); c.lineTo(x, b.y + b.h); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(b.x + 3, b.y + 3, b.w - 6, Math.min(4, b.h * 0.2));
        c.restore();
        for (const [x, y] of [[b.x + 5, b.y + 5], [b.x + b.w - 5, b.y + 5], [b.x + 5, b.y + b.h - 5], [b.x + b.w - 5, b.y + b.h - 5]]) U.circle(c, x, y, 1.8, 'rgba(60,40,20,.6)');
      }
      // recoil + muzzle flash for new shots
      for (const b of bullets) if (!b._seen) { b._seen = 1; const t = tanks[b.p]; if (t) t.recoil = 1; }
      for (const p of [1, 2]) if (tanks[p].recoil) tanks[p].recoil = Math.max(0, tanks[p].recoil - 1 / 60 * 4);
      drawTank(c, 1); drawTank(c, 2);
      for (const b of bullets) TP.trailOf(b, 0.12).draw(c, b.x, b.y, r * 0.24, TP.color(b.p), 0.7);
      for (const b of bullets) { U.circle(c, b.x, b.y, r * 0.45, TP.color(b.p) + '44'); U.disc(c, b.x, b.y, r * 0.24, b.p === 1 ? '#dbe9ff' : '#ffe0e5', lw * 0.6); }
      if (boom && boom.t < 0.9) {
        const k = boom.t / 0.9;
        U.circle(c, boom.x, boom.y, r * (1 + k * 4), `rgba(255,140,40,${0.5 * (1 - k)})`);
        U.circle(c, boom.x, boom.y, r * (0.8 + k * 2.2), `rgba(255,220,90,${0.8 * (1 - k)})`);
        for (let i = 0; i < 8; i++) { const an = i * 0.785 + 0.3, d = r * (1 + k * 3.5); U.circle(c, boom.x + Math.cos(an) * d, boom.y + Math.sin(an) * d, r * 0.5 * (1 - k) + 1, `rgba(70,65,70,${0.6 * (1 - k)})`); }
      }
    }

    return { reset, update, updateAfterPoint, draw };
  },
  hud: 'field',
});
