TP.register({
  id: 'tug', name: 'Tug of War', color: '#9be34a', target: 3, realtime: true, pointDelay: 1.5,
  how: 'Tap as fast as you can to pull!',
  keys: 'Blue Space / ↑  ·  Red W',
  icon(c, w, h) {
    const U = TP.util;
    U.line(c, w / 2, h * 0.12, w / 2, h * 0.88, 18, TP.INK); U.line(c, w / 2, h * 0.12, w / 2, h * 0.88, 9, '#e8c48a');
    U.line(c, w * 0.25, h / 2, w * 0.75, h / 2, 5, 'rgba(255,255,255,.7)', 'butt');
    const blob = (y, p, up) => {
      U.disc(c, w / 2, y, h * 0.11, TP.color(p));
      for (const e of [-1, 1]) { U.disc(c, w / 2 + e * h * 0.04, y + (up ? -1 : 1) * h * 0.02, h * 0.025, '#fff', 3); }
    };
    blob(h * 0.2, 2, false); blob(h * 0.82, 1, true);
    U.box(c, w / 2 - 14, h * 0.44, 28, 18, 5, '#ff5d73', 4);
  },
  create(api) {
    const U = TP.util;
    let pos, vel, botNext, pulls, wob, done;
    const STEP = 0.042;

    function reset() { pos = 0; vel = 0; botNext = 0.4; pulls = { 1: 0, 2: 0 }; wob = { 1: 0, 2: 0 }; done = false; }

    function pull(side, x, y) {
      if (done) return;
      vel += (side === 1 ? 1 : -1) * STEP * 6;
      pulls[side]++; wob[side] = 1;
      api.sfx('tap');
      if (x !== undefined) api.ripple(x, y, '#fff', 36);
    }

    function update(dt) {
      if (api.bot) {
        botNext -= dt;
        if (botNext <= 0) {
          pull(2);
          const rate = [5.2, 7.2, 9.4][api.diff] * (1 + 0.12 * Math.sin(performance.now() / 700));
          botNext = 1 / rate * U.rand(0.75, 1.25);
        }
      }
      pos += vel * dt; vel *= Math.exp(-7 * dt);
      for (const s of [1, 2]) wob[s] = Math.max(0, wob[s] - dt * 6);
      if (!done && Math.abs(pos) >= 1) {
        done = true; pos = U.clamp(pos, -1, 1);
        const w = pos > 0 ? 1 : 2;
        api.shake(8); api.burst(api.W / 2, api.H / 2 + pos * L(), TP.color(w), 26, 1.3);
        api.point(w);
      }
    }
    function updateAfterPoint(dt) { pos += vel * dt; vel *= Math.exp(-7 * dt); }

    const L = () => Math.min(api.H * 0.2, api.W * 0.45);

    const onDown = p => pull(p.side, p.x, p.y);
    function onKey(k) {
      if (k === ' ' || k === 'ArrowUp' || k === 'Enter') pull(1);
      if (k === 'w') pull(api.bot ? 1 : 2);
    }

    function guy(c, x, y, s, r, lean) {
      const lw = TP.lw, dir = s === 1 ? 1 : -1;
      c.save(); c.translate(x, y); c.rotate(lean * dir * 0.12);
      // feet
      for (const e of [-1, 1]) U.box(c, e * r * 0.55 - r * 0.25, dir > 0 ? r * 0.75 : -r * 1.1, r * 0.5, r * 0.35, r * 0.15, TP.dark(s), lw * 0.8);
      U.disc(c, 0, 0, r, TP.color(s), lw);
      const sg = c.createRadialGradient(-r * 0.35, -dir * r * 0.35, r * 0.1, 0, 0, r); sg.addColorStop(0, 'rgba(255,255,255,.35)'); sg.addColorStop(1, 'rgba(0,0,0,.12)');
      U.circle(c, 0, 0, r * 0.95, sg);
      c.beginPath(); c.arc(0, 0, r * 0.95, dir > 0 ? Math.PI * 1.15 : Math.PI * 0.15, dir > 0 ? Math.PI * 1.85 : Math.PI * 0.85); c.lineWidth = r * 0.2; c.strokeStyle = '#fff'; c.stroke();
      // hands on rope
      U.disc(c, -r * 0.42, -dir * r * 0.9, r * 0.24, TP.light(s), lw * 0.8);
      U.disc(c, r * 0.42, -dir * r * 0.9, r * 0.24, TP.light(s), lw * 0.8);
      // face looks at the rope
      for (const e of [-1, 1]) {
        U.disc(c, e * r * 0.32, -dir * r * 0.25, r * 0.2, '#fff', lw * 0.6);
        U.circle(c, e * r * 0.32, -dir * r * 0.33, r * 0.09, TP.INK);
      }
      c.beginPath(); c.arc(0, dir * r * 0.2, r * 0.22, 0, Math.PI, dir < 0); c.lineWidth = lw * 0.8; c.strokeStyle = TP.INK; c.stroke();
      c.restore();
    }

    function draw(c) {
      const W = api.W, H = api.H, cx = W / 2, cy = H / 2, lw = TP.lw, l = L();
      // grass field with mowed stripes and a mud pit in the middle
      c.fillStyle = '#7fcf45'; c.fillRect(0, 0, W, H);
      for (let x = 0, i = 0; x < W; x += W / 7, i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(0,60,0,.05)'; c.fillRect(x, 0, W / 7, H); }
      U.halves(c, W, H, 0.08);
      const mw = W * 0.62, mh = l * 0.9;
      c.save(); c.beginPath(); c.ellipse(cx, cy + lw * 2, mw / 2, mh / 2, 0, 0, 7); c.fillStyle = 'rgba(40,25,0,.25)'; c.fill(); c.restore();
      c.beginPath(); c.ellipse(cx, cy, mw / 2, mh / 2, 0, 0, 7);
      const mg = c.createRadialGradient(cx, cy, 5, cx, cy, mw / 2); mg.addColorStop(0, '#6b4424'); mg.addColorStop(1, '#8a5a32');
      c.fillStyle = mg; c.fill(); c.lineWidth = lw; c.strokeStyle = TP.INK; c.stroke();
      for (const [ox, oy, rr] of [[-0.22, -0.1, 0.12], [0.18, 0.12, 0.09], [0.05, -0.2, 0.06]]) { c.beginPath(); c.ellipse(cx + ox * mw, cy + oy * mh * 2, rr * mw, rr * mw * 0.35, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(); }
      // win lines as chalk bands
      for (const [y, p] of [[cy + l, 1], [cy - l, 2]]) {
        U.box(c, cx - W * 0.4, y - lw * 1.5, W * 0.8, lw * 3, lw * 1.5, '#fff', lw * 0.7);
        U.box(c, cx - W * 0.4 + lw, y - lw * 0.6, W * 0.8 - lw * 2, lw * 1.2, lw * 0.6, TP.color(p), 0);
      }
      if (pos === undefined) return;
      const my = cy + pos * l, half = Math.min(H * 0.19, H / 2 - l - Math.min(W, H) * 0.16);
      const y1 = my + half, y2 = my - half, r = Math.min(W, H) * 0.07;
      // rope runs off both screen edges, with a twisted pattern
      U.line(c, cx, -10, cx, H + 10, r * 0.34 + lw * 2, TP.INK, 'butt');
      U.line(c, cx, -10, cx, H + 10, r * 0.34, '#e8c48a', 'butt');
      c.save(); c.beginPath(); c.rect(cx - r * 0.17, 0, r * 0.34, H); c.clip();
      c.strokeStyle = '#c99a55'; c.lineWidth = r * 0.08;
      const ph = (my % (r * 0.4));
      for (let y = -r + ph; y < H + r; y += r * 0.4) { c.beginPath(); c.moveTo(cx - r * 0.2, y); c.lineTo(cx + r * 0.2, y + r * 0.25); c.stroke(); }
      c.restore();
      // centre ribbon
      const flap = Math.sin(performance.now() / 120) * r * 0.15;
      for (const e of [-1, 1]) { c.beginPath(); c.moveTo(cx, my); c.lineTo(cx + e * r * 0.9, my - r * 0.35 + flap * e); c.lineTo(cx + e * r * 0.75, my + flap * e * 0.5); c.lineTo(cx + e * r * 0.9, my + r * 0.35 + flap * e); c.closePath(); U.ink(c, '#ff5d73', lw * 0.8); }
      U.disc(c, cx, my, r * 0.3, '#ffd23f', lw * 0.8);
      // teams of three; the front puller has the face
      for (const [s, yy, d] of [[1, y1, 1], [2, y2, -1]]) {
        for (let k = 2; k >= 0; k--) {
          const gy = yy + d * (r * 0.6 + k * r * 2.2);
          const w = wob[s] * (k === 0 ? 1 : 0.6);
          if (w > 0.4) for (const e of [-1, 1]) U.circle(c, cx + e * r * (0.8 + (1 - w) * 0.8), gy + d * r * 0.9, r * 0.18 * w, 'rgba(120,90,40,.35)');
          guy(c, cx, gy, s, r * (k === 0 ? 1 : 0.92), w);
        }
      }
      if (api.round === 0 && pulls[1] + pulls[2] < 8) {
        const fs = U.clamp(Math.min(W, H) * 0.035, 12, 16);
        U.pill(c, 'TAP TAP TAP!', cx, H - api.inset.b - H * 0.06, fs, TP.INK);
        if (api.pvp) U.pill(c, 'TAP TAP TAP!', cx, api.inset.t + H * 0.06, fs, TP.INK, '#fff', true);
      }
    }

    return { reset, update, updateAfterPoint, draw, onDown, onKey };
  },
});
