TP.register({
  id: 'jumprace', name: 'Jump Race', color: '#ff9f43', target: 3, realtime: true, pointDelay: 1.6,
  how: 'Tap to jump, hold to jump higher. Stay low under the bars. Last runner standing wins.',
  icon(c, w, h) {
    const U = TP.util;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffd08a'); g.addColorStop(1, '#ff9f43');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(0, h * 0.6); c.lineTo(w * 0.3, h * 0.38); c.lineTo(w * 0.55, h * 0.56); c.lineTo(w * 0.8, h * 0.34); c.lineTo(w, h * 0.5); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    U.box(c, -10, h * 0.72, w + 20, h * 0.4, 0, '#6b4b8a', 5);
    U.box(c, w * 0.62, h * 0.56, w * 0.16, h * 0.16, 6, '#c98a4b', 5);
    c.setLineDash([3, 12]); c.lineCap = 'round'; c.beginPath(); c.moveTo(w * 0.12, h * 0.7); c.quadraticCurveTo(w * 0.3, h * 0.2, w * 0.45, h * 0.38); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]);
    TP.drawRunner(c, w * 0.45, h * 0.44, h * 0.09, TP.P1, 0.3, true);
  },
  create(api) {
    const U = TP.util;
    let course, R, t, speed, endT, loser, dist;

    // half-local layout: origin at the centre line, +y toward the player's edge
    const L = () => {
      const hh = api.H / 2, W = api.W;
      const s = Math.min(W * 0.055, hh * 0.07, 26);
      return { W, hh, s, gy: hh * 0.74, rx: W * 0.24, g: s * 95, J: s * 26 };
    };

    function genCourse() {
      const l = L(), out = []; let d = l.W * 1.2, rnd = mulberry(Math.random() * 1e9 | 0);
      for (let i = 0; i < 400; i++) {
        const k = Math.min(1, i / 40), r = rnd();
        let o;
        if (r < 0.42) o = { type: 'crate', w: l.s * 1.6, h: l.s * 1.6 };
        else if (r < 0.58) o = { type: 'crate', w: l.s * 1.6, h: l.s * 3.0 };
        else if (r < 0.74) o = { type: 'spikes', w: l.s * (2.2 + rnd() * 1.6 * k), h: l.s * 0.9 };
        else if (r < 0.9 && i > 4) o = { type: 'bar', w: l.s * 2.4, h: l.s * 0.7, lift: l.s * 2.45 };
        else o = { type: 'crate', w: l.s * 3.2, h: l.s * 1.6 };
        o.d = d; out.push(o);
        // spacing grows with the speed the runner will have here, so the course stays jumpable
        const tt = (-13 + Math.sqrt(169 + 0.44 * d / l.s)) / 0.22, sp = l.s * (13 + Math.min(tt, 90) * 0.22);
        d += o.w + sp * (0.72 + rnd() * 0.75 - k * 0.12);
      }
      return out;
    }
    function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t2 = Math.imul(a ^ a >>> 15, 1 | a); t2 = t2 + Math.imul(t2 ^ t2 >>> 7, 61 | t2) ^ t2; return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296; }; }

    let first = 0;
    function reset() {
      course = genCourse(); t = 0; dist = 0; endT = 0; loser = 0; first = 0;
      R = { 1: runner(), 2: runner() };
      speed = L().s * 13;
    }
    function runner() { return { y: 0, vy: 0, ground: true, hold: 0, holdT: 0, buf: 0, dead: false, deadT: 0, step: 0, land: 0, botPlan: null, dx: 0, dvx: 0, rot: 0, bounced: 0 }; }

    function jump(p, down) {
      const r = R[p]; if (r.dead) return;
      r.hold = down;
      if (down) r.buf = 0.12;
    }

    function boxes(o, l) {
      // obstacle box in half-local coords; x relative to the runner's x
      const x = o.d - dist + l.rx;
      if (o.type === 'bar') return { x, y: l.gy - o.lift - o.h, w: o.w, h: o.h };
      return { x, y: l.gy - o.h, w: o.w, h: o.h };
    }

    function botThink(p, l) {
      const r = R[p], v = speed;
      const air = 2 * l.J / l.g; // short-hop air time
      const err = [0.32, 0.17, 0.07][api.diff];
      for (let i = first; i < course.length; i++) {
        const o = course[i], bx = o.d - dist;
        if (bx + o.w < -l.s) continue;
        if (bx > l.W) break;
        if (o.type === 'bar') { if (r.ground) r.botPlan = null; break; } // stay low until it has passed
        if (!r.botPlan || r.botPlan.o !== o) {
          const tall = o.h > l.s * 2 || o.w > l.s * 3;
          const ideal = (v * air * (tall ? 1.45 : 1) - o.w) / 2 + l.s * 0.3;
          const g2 = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283);
          const slip = Math.random() < [0.05, 0.022, 0.012][api.diff] * speed / (l.s * 13);
          r.botPlan = { o, at: slip ? ideal * U.rand(-0.2, 0.35) : ideal * (1 + g2 * err * (1 + speed / (l.s * 40))), holdFor: tall ? 0.22 : 0.02 };
        }
        const pl = r.botPlan;
        if (!pl.done && bx <= pl.at && r.ground) { pl.done = true; jump(p, true); pl.rel = pl.holdFor; }
        break;
      }
    }

    function update(dt) {
      const l = L();
      if (endT) {
        endT -= dt;
        for (const p of [1, 2]) { const r = R[p]; if (r.dead) deadStep(r, l, dt); }
        if (endT <= 0) { endT = 0; api.point(loser === 3 ? 0 : loser === 1 ? 2 : 1, `${Math.floor(dist / (l.s * 4))} m`); }
        return;
      }
      t += dt; speed = l.s * (13 + Math.min(t, 90) * 0.22); dist += speed * dt;
      while (first < course.length - 1 && course[first].d + course[first].w - dist + l.rx < -l.s * 3) first++;
      for (const p of [1, 2]) {
        const r = R[p];
        if (r.dead) continue;
        if (p === 2 && api.bot) {
          botThink(p, l);
          if (r.botPlan && r.botPlan.rel !== undefined) { r.botPlan.rel -= dt; if (r.botPlan.rel <= 0) { jump(p, false); r.botPlan.rel = undefined; } }
        } else if (p === 1 || api.pvp) {
          let held = false; for (const q of api.pointers.values()) if (q.side === p) held = true;
          if (p === 1 && (api.keys.has(' ') || api.keys.has('ArrowUp'))) held = true;
          if (p === 2 && api.keys.has('w')) held = true;
          if (held && !r.hold) jump(p, true); else if (!held && r.hold) jump(p, false);
        }
        r.buf = Math.max(0, r.buf - dt); r.land = Math.max(0, r.land - dt * 4);
        if (r.ground && r.buf > 0) { r.ground = false; r.vy = -l.J; r.holdT = 0; r.buf = 0; api.sfx('dash'); }
        if (!r.ground) {
          const lift = r.hold && r.vy < 0 && r.holdT < 0.24;
          if (lift) r.holdT += dt;
          r.vy += l.g * (lift ? 0.38 : 1) * dt; r.y += r.vy * dt;
          if (r.y >= 0) { r.y = 0; r.vy = 0; r.ground = true; r.land = 1; }
        }
        r.step += dt * speed / (l.s * 1.6);
        // collisions (runner box)
        const rb = { x: l.rx - l.s * 0.55, y: l.gy + r.y - l.s * 1.9, w: l.s * 1.1, h: l.s * 1.9 };
        for (let i = first; i < course.length; i++) {
          const o = course[i], b = boxes(o, l);
          if (b.x > l.W) break;
          if (b.x + b.w < rb.x) continue;
          const pad = o.type === 'spikes' ? l.s * 0.25 : l.s * 0.08;
          if (rb.x < b.x + b.w - pad && rb.x + rb.w > b.x + pad && rb.y < b.y + b.h - pad * 0.5 && rb.y + rb.h > b.y + pad) { crash(p); break; }
        }
      }
      for (const p of [1, 2]) if (R[p].dead) deadStep(R[p], l, dt);
      if (R[1].dead || R[2].dead) { loser = R[1].dead && R[2].dead ? 3 : R[1].dead ? 1 : 2; endT = 1.2; }
    }
    // knocked back off the obstacle: a short arc backwards, a tumble onto the back, one small bounce
    function deadStep(r, l, dt) {
      r.deadT += dt;
      r.dx = Math.max(r.dx + r.dvx * dt, -(l.rx - l.s * 1.2)); r.dvx *= Math.exp(-(r.y >= 0 ? 8 : 0.6) * dt);
      r.vy += l.g * 0.8 * dt; r.y += r.vy * dt;
      if (r.y >= 0) { r.y = 0; if (r.bounced < 1 && r.vy > l.J * 0.25) { r.vy = -r.vy * 0.3; r.bounced++; r.land = 1; } else r.vy = 0; }
      r.rot = U.lerp(r.rot, -Math.PI / 2, 1 - Math.exp(-7 * dt));
    }
    function crash(p) {
      const r = R[p]; if (r.dead) return;
      r.dead = true; r.vy = -L().J * 0.55; r.dvx = -L().s * 4; r.ground = false;
      const [x, y] = scr(p, L().rx, L().gy + r.y - L().s);
      api.burst(x, y, TP.color(p), 24, 1.2); api.shake(8); api.buzz(70); api.sfx('bad');
    }
    const scr = (p, x, y) => (p === 1 ? [x, api.H / 2 + y] : api.bot ? [x, y] : [api.W - x, api.H / 2 - y]);

    function onKey() {}
    function drawStar(c, x, y, r) {
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath();
      c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = Math.max(1.2, r * 0.25); c.strokeStyle = TP.INK; c.stroke();
    }

    function drawHalf(c, p) {
      const l = L(), W = l.W, hh = l.hh, r = R[p], lw = TP.lw;
      // sky (centre line = top of this world)
      const g = c.createLinearGradient(0, 0, 0, hh);
      g.addColorStop(0, p === 1 ? '#8ecbff' : '#ffb3c0'); g.addColorStop(1, p === 1 ? '#e2f2ff' : '#ffe9d6');
      c.fillStyle = g; c.fillRect(0, 0, W, hh);
      // sun + parallax ridges
      U.circle(c, W * 0.78, hh * 0.22, l.s * 2, 'rgba(255,255,255,.6)');
      for (const [k, col, amp, base] of [[0.15, 'rgba(255,255,255,.4)', 0.1, 0.52], [0.35, 'rgba(255,255,255,.55)', 0.07, 0.62]]) {
        c.beginPath(); c.moveTo(0, hh);
        for (let x = 0; x <= W + 20; x += 16) { const wx = x + dist * k; c.lineTo(x, hh * base + Math.sin(wx * 0.013) * hh * amp + Math.sin(wx * 0.031) * hh * amp * 0.4); }
        c.lineTo(W, hh); c.closePath(); c.fillStyle = col; c.fill();
      }
      // ground
      U.box(c, -lw, l.gy, W + lw * 2, hh - l.gy + lw, 0, p === 1 ? '#4c5a9e' : '#9e4c6a', lw);
      c.fillStyle = 'rgba(255,255,255,.12)';
      const tile = l.s * 2.4, off = dist % tile;
      for (let x = -off; x < W; x += tile) c.fillRect(x, l.gy + lw, tile * 0.5, l.s * 0.35);
      // obstacles
      for (let i = first; i < course.length; i++) {
        const o = course[i], b = boxes(o, l);
        if (b.x > W + l.s) break;
        if (b.x + b.w < -l.s) continue;
        if (o.type === 'crate') {
          U.box(c, b.x, b.y, b.w, b.h, l.s * 0.2, '#d79a5a', lw * 0.8);
          c.lineWidth = lw * 0.5; c.strokeStyle = 'rgba(80,45,15,.5)';
          for (let y = b.y + l.s * 1.6; y < b.y + b.h - 1; y += l.s * 1.6) { c.beginPath(); c.moveTo(b.x + 2, y); c.lineTo(b.x + b.w - 2, y); c.stroke(); }
          c.beginPath(); c.moveTo(b.x + l.s * 0.3, b.y + l.s * 0.3); c.lineTo(b.x + b.w - l.s * 0.3, b.y + Math.min(b.h, l.s * 1.6) - l.s * 0.3); c.stroke();
        } else if (o.type === 'spikes') {
          const n = Math.max(2, Math.round(b.w / (l.s * 0.75))), sw = b.w / n;
          c.beginPath(); c.moveTo(b.x, l.gy);
          for (let i = 0; i < n; i++) { c.lineTo(b.x + sw * (i + 0.5), b.y); c.lineTo(b.x + sw * (i + 1), l.gy); }
          c.closePath(); c.fillStyle = '#e3e8f2'; c.fill(); c.lineWidth = lw * 0.8; c.strokeStyle = TP.INK; c.lineJoin = 'round'; c.stroke();
        } else {
          U.line(c, b.x + l.s * 0.3, b.y, b.x + l.s * 0.3, l.gy, lw * 0.8, 'rgba(27,31,46,.35)');
          U.line(c, b.x + b.w - l.s * 0.3, b.y, b.x + b.w - l.s * 0.3, l.gy, lw * 0.8, 'rgba(27,31,46,.35)');
          U.box(c, b.x, b.y, b.w, b.h, b.h / 2, '#ff4d5e', lw * 0.8);
          c.save(); c.beginPath(); U.rr(c, b.x, b.y, b.w, b.h, b.h / 2); c.clip();
          c.fillStyle = '#fff'; for (let x = b.x - b.h; x < b.x + b.w; x += b.h * 1.4) { c.beginPath(); c.moveTo(x, b.y + b.h); c.lineTo(x + b.h * 0.7, b.y); c.lineTo(x + b.h * 1.2, b.y); c.lineTo(x + b.h * 0.5, b.y + b.h); c.fill(); }
          c.restore();
        }
      }
      // runner
      const ry = l.gy + r.y;
      if (!r.ground && !r.dead) TP.trailOf(r, 0.14).draw(c, l.rx, ry - l.s, l.s * 0.8, TP.color(p), 0.4);
      if (r.land) { c.save(); c.globalAlpha = r.land * 0.6; U.circle(c, l.rx - l.s * 0.9, l.gy - l.s * 0.2, l.s * 0.4 * (1.5 - r.land), '#fff'); U.circle(c, l.rx + l.s * 0.9, l.gy - l.s * 0.2, l.s * 0.4 * (1.5 - r.land), '#fff'); c.restore(); }
      const rx = l.rx + r.dx;
      c.save(); c.globalAlpha = 0.25; c.beginPath(); c.ellipse(rx, l.gy, l.s * 0.8 * (1 + r.y / (l.s * 12)), l.s * 0.18, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
      c.save(); c.translate(rx, ry);
      if (r.dead) { c.translate(0, -l.s * 0.75); c.rotate(r.rot); c.translate(0, l.s * 0.75); }
      TP.drawRunner(c, 0, 0, l.s, TP.color(p), r.ground ? r.step : 0.25, !r.ground && !r.dead, r.dead);
      c.restore();
      if (r.dead && r.deadT > 0.35) {
        // dizzy stars over the head
        const hx = rx - l.s * 1.3, hy = l.gy - l.s * 0.9, tt = performance.now() / 1000;
        for (let i = 0; i < 3; i++) { const a = tt * 4 + i * 2.1; drawStar(c, hx + Math.cos(a) * l.s * 0.7, hy - l.s * 0.5 + Math.sin(a) * l.s * 0.22, l.s * 0.22); }
      }
      // distance + speed lines
      const fs = U.clamp(W * 0.035, 11, 14);
      U.pill(c, `${Math.floor(dist / (l.s * 4))} m`, fs * 3.4, fs * 2, fs, 'rgba(27,31,46,.55)');
      if (speed > l.s * 20) { c.globalAlpha = Math.min(0.5, (speed - l.s * 20) / (l.s * 20)); for (let i = 0; i < 5; i++) { const y = hh * (0.1 + i * 0.13), x = W - ((dist * 2.2 + i * 97) % (W + 60)); U.line(c, x, y, x + 40, y, 2, '#fff'); } c.globalAlpha = 1; }
      if (api.round === 0 && t < 3 && !(p === 2 && api.bot)) U.pill(c, 'TAP = JUMP · HOLD = HIGHER', W / 2, hh * 0.3, fs, TP.color(p), '#fff', false, W * 0.9);
    }

    function draw(c) {
      const W = api.W, H = api.H;
      if (!R) { c.fillStyle = '#8ecbff'; c.fillRect(0, 0, W, H); return; }
      c.save(); c.translate(0, H / 2); c.beginPath(); c.rect(0, 0, W, H / 2); c.clip(); drawHalf(c, 1); c.restore();
      c.save();
      if (api.bot) { c.beginPath(); c.rect(0, 0, W, H / 2); c.clip(); }
      else { c.translate(W, H / 2); c.rotate(Math.PI); c.beginPath(); c.rect(0, 0, W, H / 2); c.clip(); }
      drawHalf(c, 2); c.restore();
      U.line(c, 0, H / 2, W, H / 2, TP.lw * 1.2, TP.INK, 'butt');
    }

    return { reset, update, draw, onKey, get _s() { return { R, dist }; } };
  },
});

TP.drawRunner = function (c, x, y, s, col, step, air, dead) {
  const U = TP.util, INK = TP.INK, lw = Math.max(1.6, s * 0.12), tt = performance.now() / 1000;
  c.save(); c.translate(x, y);
  const ph = step * Math.PI * 2, sw = air ? 0 : Math.sin(ph);
  const bob = air || dead ? 0 : Math.abs(Math.cos(ph)) * s * 0.1;
  // legs with chunky shoes
  const leg = (a, k, back) => {
    const hx = k * s * 0.18, hy = -s * 0.7 - bob;
    const fx = air ? (back ? -s * 0.35 : s * 0.4) : Math.sin(a) * s * 0.55, fy = air ? (back ? -s * 0.15 : -s * 0.35) : -Math.max(0, Math.cos(a)) * s * 0.18;
    U.line(c, hx, hy, fx, fy, lw * 2.1, INK); U.line(c, hx, hy, fx, fy, lw * 1.1, back ? '#2e3350' : '#3b4166');
    U.box(c, fx - s * 0.12, fy - s * 0.14, s * 0.42, s * 0.24, s * 0.1, back ? '#d8dce8' : '#fff', lw * 0.7);
  };
  leg(-sw * 0.9, -1, true);
  // back arm
  const arm = (a, front) => { const ax = -Math.sin(a) * s * 0.45, ay = -s * 1.05 - bob + Math.abs(Math.cos(a)) * s * 0.05 + (air ? -s * 0.35 : 0);
    U.line(c, 0, -s * 1.2 - bob, ax, ay, lw * 1.9, INK); U.line(c, 0, -s * 1.2 - bob, ax, ay, lw * 0.9, col); U.disc(c, ax, ay, s * 0.13, '#ffe0c2', lw * 0.6); };
  if (!dead) arm(-sw * 0.9 + (air ? 2.4 : 0), false);
  // body: a round blob in the team colour
  const by = -s * 1.32 - bob;
  U.disc(c, 0, by, s * 0.7, col, lw);
  c.save(); c.beginPath(); c.arc(0, by, s * 0.7 - lw * 0.5, 0, 7); c.clip();
  c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.arc(s * 0.25, by + s * 0.3, s * 0.7, 0, 7); c.fill();
  c.restore();
  U.circle(c, -s * 0.24, by - s * 0.3, s * 0.15, 'rgba(255,255,255,.45)');
  // headband with two short ribbon tails that flutter
  c.save(); c.beginPath(); c.arc(0, by, s * 0.7 - lw * 0.4, 0, 7); c.clip();
  U.box(c, -s, by - s * 0.42, s * 2, s * 0.2, 0, '#fff', 0);
  c.restore();
  const fl = Math.sin(tt * 18 + step) * s * 0.08;
  for (const k of [0, 1]) {
    c.beginPath(); c.moveTo(-s * 0.62, by - s * 0.34);
    c.quadraticCurveTo(-s * 0.9, by - s * (0.45 + k * 0.15) + fl * (k ? 1 : -1), -s * (1.05 - k * 0.1), by - s * (0.2 + k * 0.28) + fl * (k ? -1 : 1));
    c.lineTo(-s * 0.62, by - s * 0.24); c.closePath(); U.ink(c, '#fff', lw * 0.6);
  }
  // face
  const ex = s * 0.3, ey = by - s * 0.08;
  if (dead) {
    for (const k of [-1, 1]) { U.line(c, ex - s * 0.09, ey - s * 0.09 * k, ex + s * 0.09, ey + s * 0.09 * k, lw * 0.6, INK); }
    U.circle(c, s * 0.42, by + s * 0.28, s * 0.09, INK);
  } else {
    U.disc(c, ex, ey, s * 0.17, '#fff', lw * 0.5); U.circle(c, ex + s * 0.05, ey + (air ? -s * 0.04 : 0), s * 0.08, INK);
    if (air) U.circle(c, s * 0.48, by + s * 0.25, s * 0.07, INK);
    else { c.beginPath(); c.arc(s * 0.42, by + s * 0.2, s * 0.1, 0.2, Math.PI - 0.6); c.lineWidth = lw * 0.5; c.strokeStyle = INK; c.stroke(); }
    U.circle(c, s * 0.12, by + s * 0.15, s * 0.09, 'rgba(255,120,140,.5)');
  }
  leg(sw * 0.9, 1, false);
  if (!dead) arm(sw * 0.9 + (air ? -2.2 : 0), true);
  c.restore();
};
