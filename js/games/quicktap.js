TP.register({
  id: 'quicktap', name: 'Quick Tap', color: '#ff8a3d', target: 5, realtime: true, pointDelay: 1.4,
  how: 'Tap your side when the circle turns GREEN',
  keys: 'Blue Space / ↑  ·  Red W',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = TP.P2; c.fillRect(0, 0, w, h / 2); c.fillStyle = TP.P1; c.fillRect(0, h / 2, w, h / 2);
    U.line(c, 0, h / 2, w, h / 2, 5, TP.INK, 'butt');
    U.disc(c, w / 2, h / 2, h * 0.3, '#fff', 7);
    U.disc(c, w / 2, h / 2, h * 0.24, '#34d17a', 6);
    U.otext(c, 'TAP!', w / 2, h / 2, h * 0.13, '#fff');
  },
  create(api) {
    const U = TP.util;
    const DECOYS = [['#ffb340', 'NOPE'], ['#a78bfa', 'NOT YET'], ['#22c3e6', 'WAIT'], ['#ff8a3d', 'HOLD']];
    let seq, idx, t, phase, goTime, botAt, botFalse, pulse = 0, now = 0;

    function reset() {
      seq = [];
      const decoys = U.randi(0, 2);
      seq.push(['wait', U.rand(1.0, 2.2)]);
      for (let i = 0; i < decoys; i++) { seq.push(['decoy', U.rand(0.45, 0.8), U.pick(DECOYS)]); seq.push(['wait', U.rand(0.5, 1.4)]); }
      seq.push(['go', 99]);
      idx = 0; t = seq[0][1]; phase = seq[0]; botAt = null; botFalse = false;
    }

    function enter() {
      phase = seq[idx]; t = phase[1]; pulse = 1;
      if (phase[0] === 'go') {
        goTime = now; api.sfx('go');
        if (api.bot) botAt = now + [0.52, 0.36, 0.25][api.diff] + U.rand(-0.05, 0.08);
      } else if (phase[0] === 'decoy') {
        api.sfx('tick');
        if (api.bot && Math.random() < [0.18, 0.06, 0.01][api.diff]) { botFalse = true; botAt = now + U.rand(0.2, 0.35); }
      }
    }

    function tap(side, x, y) {
      if (x !== undefined) api.ripple(x, y, '#fff', 60);
      if (phase[0] === 'go') {
        api.burst(api.W / 2, api.H / 2, '#34d17a', 24, 1.4, 1.2);
        api.point(side, Math.round((now - goTime) * 1000) + ' ms');
      } else {
        api.point(side === 1 ? 2 : 1, side === 2 && api.bot ? 'Bot tapped too early' : 'Too early!');
      }
    }

    function update(dt) {
      now += dt; pulse = Math.max(0, pulse - dt * 3);
      t -= dt;
      if (t <= 0 && idx < seq.length - 1) { idx++; enter(); }
      if (botAt !== null && now >= botAt) {
        if (phase[0] === 'go' || botFalse) { botAt = null; tap(2); }
      }
    }

    const onDown = p => tap(p.side, p.x, p.y);
    function onKey(k) {
      if (k === ' ' || k === 'ArrowUp' || k === 'Enter') tap(1);
      if (k === 'w') tap(api.bot ? 1 : 2);
    }

    function half(c, y0, h, col, flip, W) {
      const g = c.createLinearGradient(0, y0, 0, y0 + h);
      g.addColorStop(flip ? 1 : 0, col); g.addColorStop(flip ? 0 : 1, TP.INK);
      c.fillStyle = col; c.fillRect(0, y0, W, h);
      c.globalAlpha = 0.35; c.fillStyle = g; c.fillRect(0, y0, W, h); c.globalAlpha = 1;
    }
    function draw(c) {
      const W = api.W, H = api.H, cx = W / 2, cy = H / 2, lw = TP.lw, tt = performance.now() / 1000;
      half(c, 0, H / 2, TP.P2, true, W); half(c, H / 2, H / 2, TP.P1, false, W);
      const go = phase && phase[0] === 'go';
      // light rays turning behind the buzzer
      c.save(); c.translate(cx, cy); c.rotate(tt * (go ? 1.2 : 0.15));
      c.fillStyle = go ? 'rgba(52,209,122,.28)' : 'rgba(255,255,255,.07)';
      for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.max(W, H), -Math.max(W, H) * 0.09); c.lineTo(Math.max(W, H), Math.max(W, H) * 0.09); c.fill(); }
      c.restore();
      U.line(c, 0, H / 2, W, H / 2, lw * 1.2, TP.INK, 'butt');
      const fs = U.clamp(Math.min(W, H) * 0.035, 12, 16);
      U.pill(c, api.bot ? 'TAP ANYWHERE' : 'TAP YOUR SIDE', cx, H - api.inset.b - H * 0.12, fs, 'rgba(27,31,46,.55)', '#fff');
      if (api.pvp) U.pill(c, 'TAP YOUR SIDE', cx, api.inset.t + H * 0.12, fs, 'rgba(27,31,46,.55)', '#fff', true);
      else U.pill(c, 'BOT', cx, api.inset.t + H * 0.12, fs, 'rgba(27,31,46,.55)', '#fff');
      if (!phase) return;
      let col = '#8a93b8', label = 'WAIT';
      if (phase[0] === 'decoy') { col = phase[2][0]; label = phase[2][1]; }
      if (go) { col = '#34d17a'; label = 'TAP!'; }
      const R = Math.min(W * 0.34, H * 0.2) * (1 + pulse * 0.1);
      // metal base plate with marquee bulbs chasing around it
      const plate = R * 1.32;
      U.circle(c, cx, cy + lw * 4, plate, 'rgba(0,0,0,.35)');
      const pg = c.createLinearGradient(cx, cy - plate, cx, cy + plate); pg.addColorStop(0, '#e9ecf5'); pg.addColorStop(1, '#8a93b8');
      U.disc(c, cx, cy, plate, pg, lw * 1.2);
      U.disc(c, cx, cy, plate * 0.9, '#3a4060', lw * 0.8);
      const n = 20, head = Math.floor(tt * 14) % n;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, bx = cx + Math.cos(a) * plate * 0.95, by = cy + Math.sin(a) * plate * 0.95;
        const on = go ? Math.floor(tt * 8) % 2 === i % 2 : (i - head + n) % n < 4 || (i - head + n) % n > n - 2 ? 0 : (i + head) % 5 === 0;
        const lit = go || on || (i - head + n) % n < 3;
        U.disc(c, bx, by, plate * 0.045, lit ? (go ? '#9dffc4' : '#ffe38a') : '#5a5f75', lw * 0.4);
        if (lit) U.circle(c, bx, by, plate * 0.09, go ? 'rgba(52,209,122,.35)' : 'rgba(255,210,63,.3)');
      }
      // the domed buzzer
      const press = pulse * R * 0.05;
      U.disc(c, cx, cy + R * 0.12, R * 0.84, 'rgba(0,0,0,.4)', 0);
      const dg = c.createRadialGradient(cx - R * 0.3, cy - R * 0.35 + press, R * 0.05, cx, cy + press, R * 0.85);
      dg.addColorStop(0, 'rgba(255,255,255,.9)'); dg.addColorStop(0.3, 'rgba(255,255,255,0)'); dg.addColorStop(1, 'rgba(0,0,0,.25)');
      c.save(); c.globalAlpha = 1; U.disc(c, cx, cy + press, R * 0.84, col, lw); U.circle(c, cx, cy + press, R * 0.84, dg); c.restore();
      c.beginPath(); c.ellipse(cx - R * 0.22, cy - R * 0.42 + press, R * 0.32, R * 0.14, -0.4, 0, 7); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
      const ls = R * (label.length > 4 ? 0.26 : 0.34);
      if (api.pvp) { U.otext(c, label, cx, cy + R * 0.25 + press, ls, '#fff'); U.otext(c, label, cx, cy - R * 0.25 + press, ls, '#fff', true); }
      else U.otext(c, label, cx, cy + press, ls * 1.15, '#fff');
    }

    return { reset, update, draw, onDown, onKey };
  },
});
