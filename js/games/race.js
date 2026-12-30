TP.register({
  id: 'race', name: 'Drift Race', color: '#4b5574', target: 2, realtime: true, pointDelay: 1.8, hud: 'field',
  how: 'Hold to steer left · let go to go straight. 3 laps.',
  icon(c, w, h) {
    const U = TP.util;
    c.lineWidth = 46; c.strokeStyle = '#6b7493'; U.rr(c, w * 0.2, h * 0.12, w * 0.6, h * 0.76, w * 0.3); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#fff'; c.setLineDash([10, 10]); U.rr(c, w * 0.2, h * 0.12, w * 0.6, h * 0.76, w * 0.3); c.stroke(); c.setLineDash([]);
    TP.drawCar(c, w * 0.8, h * 0.52, -Math.PI / 2, 1, 20, 5);
    TP.drawCar(c, w * 0.35, h * 0.16, -0.4, 2, 20, 5);
  },
  create(api) {
    const U = TP.util, LAPS = 3;
    let cars, marks, finish, countIn;

    // stadium track: centreline = vertical segment (cx, cy±L) widened by radius Rm
    const T = () => {
      const W = api.W, H = api.H;
      const tw = Math.min(W * 0.2, 92);
      const Rm = Math.min(W * 0.5 - tw * 0.5 - 8, H * 0.24);
      const L = Math.max(0, (H - api.inset.t - api.inset.b) / 2 - Rm - tw * 0.5 - 14);
      return { W, H, cx: W / 2, cy: (api.inset.t + H - api.inset.b) / 2, Rm, L, tw, cr: tw * 0.25 };
    };
    /** nearest point on centreline: returns { d (distance from centreline), s (0..1 progress around), x, y, tx, ty (tangent, counter-clockwise on screen) } */
    function near(t, x, y) {
      const qy = U.clamp(y, t.cy - t.L, t.cy + t.L);
      const dx = x - t.cx, dy = y - qy, dl = Math.hypot(dx, dy) || 1;
      const px = t.cx + dx / dl * t.Rm, py = qy + dy / dl * t.Rm;
      // tangent for counter-clockwise travel on screen (up on the right side)
      const nx = dx / dl, ny = dy / dl, tx = ny, ty = -nx;
      // progress: arc length param
      const P = 2 * Math.PI * t.Rm + 4 * t.L;
      let s;
      if (y >= t.cy - t.L && y <= t.cy + t.L) s = x > t.cx ? (t.cy + t.L - y) : (2 * t.L + Math.PI * t.Rm + (y - (t.cy - t.L)));
      else if (y < t.cy - t.L) { const a = Math.atan2(dy, dx); s = 2 * t.L + U.clamp(-a, 0, Math.PI) * t.Rm; }
      else { const a = Math.atan2(dy, dx); s = 4 * t.L + Math.PI * t.Rm + U.clamp(Math.PI - a, 0, Math.PI) * t.Rm; }
      return { d: Math.abs(dl - t.Rm), x: px, y: py, tx, ty, s: ((s % P) + P) % P / P };
    }

    function reset() {
      const t = T();
      const x0 = t.cx + t.Rm, y0 = t.cy + t.L * 0.55;
      cars = {
        1: { x: x0 + t.tw * 0.22, y: y0, a: -Math.PI / 2, vx: 0, vy: 0, sp: 0, hold: false, prog: 0, lastS: null, lap: 0, done: false },
        2: { x: x0 - t.tw * 0.22, y: y0 + t.tw * 0.15, a: -Math.PI / 2, vx: 0, vy: 0, sp: 0, hold: false, prog: 0, lastS: null, lap: 0, done: false },
      };
      if (api.round % 2) { const a = cars[1]; cars[1] = cars[2]; cars[2] = a; }
      marks = []; finish = 0; countIn = 0;
      for (const p of [1, 2]) { cars[p].lastS = near(t, cars[p].x, cars[p].y).s; }
      info();
    }
    function info() { api.setInfo(1, `${Math.min(LAPS, cars[1].lap + 1)}/${LAPS}`); api.setInfo(2, `${Math.min(LAPS, cars[2].lap + 1)}/${LAPS}`); }

    function botHold(car, t) {
      // look ahead along the centreline and steer toward it
      const n = near(t, car.x, car.y);
      const look = t.tw * [1.1, 1.5, 1.9][api.diff];
      let ax = n.x + n.tx * look, ay = n.y + n.ty * look;
      // aim for the inside on bends a little (racing line)
      const n2 = near(t, ax, ay); const inward = api.diff * 0.12 * t.tw;
      ax = n2.x - (n2.x - t.cx) / t.Rm * inward * (Math.abs(ay - t.cy) > t.L ? 1 : 0); ay = n2.y;
      const want = Math.atan2(ay - car.y, ax - car.x);
      const diff = Math.atan2(Math.sin(want - car.a), Math.cos(want - car.a));
      return diff < -[0.18, 0.1, 0.04][api.diff];
    }

    function update(dt) {
      const t = T();
      for (const p of [1, 2]) {
        const car = cars[p];
        if (p === 2 && api.bot) car.hold = botHold(car, t);
        else {
          let down = false;
          for (const q of api.pointers.values()) if (q.side === p) down = true;
          down = down || (p === 1 ? api.keys.has(' ') || api.keys.has('ArrowLeft') : api.keys.has('a'));
          car.hold = down;
        }
        const n = near(t, car.x, car.y), onTrack = n.d < t.tw / 2;
        const top = Math.min(t.W, t.H) * (api.bot && p === 2 ? [0.78, 0.9, 0.98][api.diff] : 0.95) * (onTrack ? 1 : 0.5);
        car.sp = U.lerp(car.sp, top, 1 - Math.exp(-(onTrack ? 1.6 : 4) * dt));
        if (car.hold) car.a -= 3.1 * dt;
        // drift: velocity follows heading with limited grip
        const hx = Math.cos(car.a) * car.sp, hy = Math.sin(car.a) * car.sp;
        const grip = 1 - Math.exp(-6.5 * dt);
        car.vx = U.lerp(car.vx, hx, grip); car.vy = U.lerp(car.vy, hy, grip);
        car.x += car.vx * dt; car.y += car.vy * dt;
        // keep inside the screen
        car.x = U.clamp(car.x, t.cr, t.W - t.cr); car.y = U.clamp(car.y, api.inset.t + t.cr, t.H - api.inset.b - t.cr);
        // skid marks when sliding
        const vel = Math.hypot(car.vx, car.vy), slip = vel ? Math.abs(Math.sin(Math.atan2(car.vy, car.vx) - car.a)) : 0;
        if (slip > 0.18 && vel > 40) {
          for (const sgn of [-1, 1]) {
            const ox = Math.cos(car.a + Math.PI / 2) * t.cr * 0.6 * sgn - Math.cos(car.a) * t.cr * 0.9, oy = Math.sin(car.a + Math.PI / 2) * t.cr * 0.6 * sgn - Math.sin(car.a) * t.cr * 0.9;
            marks.push({ x: car.x + ox, y: car.y + oy, a: 0.25 * Math.min(1, slip * 2) });
          }
          if (marks.length > 900) marks.splice(0, marks.length - 900);
        }
        if (!onTrack && vel > 60 && Math.random() < 0.3) api.burst(car.x, car.y, '#7cc46a', 1, 0.3, 0.7);
        // progress / laps
        const ds = n.s - car.lastS;
        car.prog += ds > 0.5 ? ds - 1 : ds < -0.5 ? ds + 1 : ds;
        car.lastS = n.s;
        const lap = Math.floor(car.prog);
        if (lap > car.lap) {
          car.lap = lap; info();
          if (lap >= LAPS && !finish) {
            finish = p; api.sfx('win'); api.burst(car.x, car.y, '#ffd23f', 30, 1.3); api.shake(5);
            finishT = 0.5;
          } else if (lap < LAPS) { api.sfx('score'); api.ripple(car.x, car.y, '#fff', t.tw); api.buzz(20); }
        }
      }
      // car contact
      const a = cars[1], b = cars[2], dd = U.dist(a.x, a.y, b.x, b.y), min = t.cr * 2;
      if (dd < min && dd > 0) {
        const ux = (b.x - a.x) / dd, uy = (b.y - a.y) / dd, o = (min - dd) / 2;
        a.x -= ux * o; a.y -= uy * o; b.x += ux * o; b.y += uy * o;
        const rv = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rv < 0) { a.vx += ux * rv * 0.8; a.vy += uy * rv * 0.8; b.vx -= ux * rv * 0.8; b.vy -= uy * rv * 0.8; if (rv < -80) { api.sfx('wall'); api.shake(3); api.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffd23f', 6, 0.6); } }
      }
      if (finish > 0) { finishT -= dt; if (finishT <= 0) { const f = finish; finish = -1; api.point(f, f === 1 ? (api.bot ? 'YOU WIN THE RACE' : 'BLUE WINS THE RACE') : (api.bot ? 'BOT WINS THE RACE' : 'RED WINS THE RACE')); } }
    }
    let finishT = 0;

    function draw(c) {
      const t = T(), lw = TP.lw, W = t.W, H = t.H;
      // grass
      c.fillStyle = '#58a85a'; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (let y = 0; y < H; y += 40) c.fillRect(0, y, W, 20);
      U.halves(c, W, H, 0.08);
      const path = (r) => { c.beginPath(); c.arc(t.cx, t.cy - t.L, r, Math.PI, 0); c.lineTo(t.cx + r, t.cy + t.L); c.arc(t.cx, t.cy + t.L, r, 0, Math.PI); c.closePath(); };
      // kerbs + asphalt
      c.lineJoin = 'round';
      path(t.Rm); c.lineWidth = t.tw + lw * 4; c.strokeStyle = TP.INK; c.stroke();
      c.lineWidth = t.tw + lw * 1.6; c.setLineDash([14, 14]); c.strokeStyle = '#ff5d73'; c.stroke(); c.lineDashOffset = 14; c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
      c.lineWidth = t.tw; c.strokeStyle = '#4b5574'; c.stroke();
      c.lineWidth = 2; c.setLineDash([16, 16]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke(); c.setLineDash([]);
      // infield decoration
      path(t.Rm - t.tw * 0.5 - lw * 2); c.fillStyle = '#6dbb6a'; c.fill();
      U.fieldScore(c, api, t.cx, t.cy - t.L * 0.3, t.cy + t.L * 0.3, Math.min(W * 0.3, 120), 'rgba(27,31,46,.13)');
      // infield: pond, trees, grandstand and tyre stacks
      {
        const iw = t.Rm - t.tw * 0.5 - lw * 2, now = performance.now() / 1000;
        c.save(); path(iw); c.clip();
        for (let y = t.cy - t.L - iw; y < t.cy + t.L + iw; y += 34) { c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(t.cx - iw, y, iw * 2, 17); }
        c.restore();
        if (iw > 40) {
          const py = t.cy + t.L * 0.72;
          c.beginPath(); c.ellipse(t.cx, py, iw * 0.55, iw * 0.3, 0, 0, 7); U.ink(c, '#59c3e8', lw * 0.8);
          for (let i = 0; i < 3; i++) { const x = t.cx - iw * 0.3 + i * iw * 0.28, y = py - iw * 0.08 + (i % 2) * iw * 0.14 + Math.sin(now * 2 + i) * 1.5; U.line(c, x - 7, y, x + 7, y, 2.5, 'rgba(255,255,255,.75)'); }
          for (const [dx, dy, k] of [[-0.5, -0.86, 1], [0.48, -0.7, 0.8], [0.5, 0.34, 0.9], [-0.52, 0.42, 0.75]]) {
            const x = t.cx + dx * iw, y = t.cy + dy * t.L, r = Math.min(iw * 0.2, 17) * k;
            U.circle(c, x + 4, y + 6, r, 'rgba(0,0,0,.2)'); U.disc(c, x, y, r, '#3f9b58', lw * 0.7); U.circle(c, x - r * 0.3, y - r * 0.3, r * 0.4, '#63bd74');
          }
          // fans on the stand, hopping
          const sw = iw * 1.1, sy = t.cy - t.L * 0.62;
          U.box(c, t.cx - sw / 2, sy - 16, sw, 34, 6, '#c9cfde', lw * 0.8);
          for (let i = 0; i < 6; i++) { const x = t.cx - sw / 2 + (i + 0.5) * sw / 6, hop = Math.abs(Math.sin(now * 5 + i * 1.3)) * 4; TP.drawBuddy(c, x, sy - 2 - hop, sw / 15, ['#3f8efc', '#ff5d73', '#ffd23f'][i % 3], { lw: lw * 0.6, ly: -0.5, mood: 'happy' }); }
          U.box(c, t.cx - sw / 2, sy + 8, sw, 10, 3, '#8a91a8', lw * 0.6);
        }
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 0; i < 3; i++) {
          const x = t.cx + sx * (W / 2 - 14 - (i === 2 ? 0 : i * 17)), y = t.cy + sy * (t.L + t.Rm * 0.93 + (i === 2 ? -17 : 0));
          U.disc(c, x, y, 9, '#2b2f45', lw * 0.6); U.circle(c, x, y, 3.5, i % 2 ? '#ff5d73' : '#e8ecf6');
        }
      }
      // start / finish line (right straight)
      const fy = t.cy + t.L * 0.55 - t.tw * 0.45, fx = t.cx + t.Rm - t.tw / 2, sq = t.tw / 8;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? TP.INK : '#fff'; c.fillRect(fx + i * sq, fy - sq + j * sq, sq, sq); }
      // skid marks
      for (const m of marks) U.circle(c, m.x, m.y, t.cr * 0.18, `rgba(20,22,35,${m.a})`);
      if (!cars) return;
      for (const p of [2, 1]) {
        const car = cars[p];
        TP.trailOf(car, 0.2).draw(c, car.x, car.y, t.cr * 0.75, TP.color(p), 0.35);
        TP.drawCar(c, car.x, car.y, car.a, p, t.cr, lw * 0.8);
        if (car.hold) U.ring(c, car.x, car.y, t.cr * 1.8, lw * 0.5, 'rgba(255,255,255,.55)');
      }
      // lap pills
      const fs = U.clamp(W * 0.04, 12, 16);
      U.pill(c, `LAP ${Math.min(LAPS, cars[1].lap + 1)}/${LAPS}`, W * 0.5, H - api.inset.b - fs * 1.4, fs * 0.8, TP.P1);
      U.pill(c, `LAP ${Math.min(LAPS, cars[2].lap + 1)}/${LAPS}`, W * 0.5, api.inset.t + fs * 1.4, fs * 0.8, TP.P2, '#fff', api.pvp);
    }

    return { reset, update, draw, updateAfterPoint(dt) { for (const p of [1, 2]) { const car = cars[p]; car.x += car.vx * dt; car.y += car.vy * dt; car.vx *= Math.exp(-2 * dt); car.vy *= Math.exp(-2 * dt); } } };
  },
});

TP.drawCar = function (c, x, y, a, p, r, lw) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.rotate(a);
  U.box(c, -r * 1.25, -r * 0.8 + lw, r * 2.5, r * 1.6, r * 0.5, 'rgba(0,0,0,.25)', 0);
  for (const sx of [-0.75, 0.75]) for (const sy of [-1, 1]) U.box(c, sx * r - r * 0.32, sy * r * 0.78 - r * 0.2, r * 0.64, r * 0.4, r * 0.12, TP.INK, 0);
  U.box(c, -r * 1.25, -r * 0.72, r * 2.5, r * 1.44, r * 0.55, TP.color(p), lw);
  U.box(c, -r * 0.35, -r * 0.55, r * 0.95, r * 1.1, r * 0.35, TP.light(p), lw * 0.7);
  U.box(c, r * 0.2, -r * 0.48, r * 0.38, r * 0.96, r * 0.15, 'rgba(27,31,46,.65)', 0);
  U.circle(c, r * 1.12, -r * 0.42, r * 0.14, '#fff6b0'); U.circle(c, r * 1.12, r * 0.42, r * 0.14, '#fff6b0');
  // spoiler and a helmeted driver
  U.box(c, -r * 1.42, -r * 0.82, r * 0.3, r * 1.64, r * 0.1, TP.dark(p), lw * 0.8);
  U.disc(c, -r * 0.12, 0, r * 0.52, '#fff', lw * 0.8);
  U.box(c, -r * 0.55, -r * 0.1, r * 0.75, r * 0.2, r * 0.08, TP.color(p), 0);
  U.circle(c, r * 0.17, -r * 0.19, r * 0.13, TP.INK); U.circle(c, r * 0.17, r * 0.19, r * 0.13, TP.INK);
  c.restore();
};
