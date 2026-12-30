TP.register({
  isNew: true,
  id: 'lumber', name: 'Lumber Race', color: '#8ed16f', target: 3, realtime: true, pointDelay: 1.7,
  how: 'Tap left or right to chop from that side. Never chop into a branch. First to 25 logs.',
  keys: 'Blue ← →  ·  Red A D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#9fe0ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#6cbf4f'; c.fillRect(0, h * 0.8, w, h * 0.2);
    U.box(c, w * 0.4, -10, w * 0.24, h * 0.9, 6, '#a9713f', 6);
    U.box(c, w * 0.62, h * 0.24, w * 0.3, h * 0.1, 8, '#8a5a30', 5);
    U.disc(c, w * 0.9, h * 0.28, w * 0.1, '#4caf50', 5);
    TP.drawBuddy(c, w * 0.23, h * 0.66, w * 0.16, TP.P1, { lw: 5, mood: 'happy', lx: 1 });
    U.line(c, w * 0.27, h * 0.62, w * 0.42, h * 0.44, 8, '#c98a4e'); U.box(c, w * 0.34, h * 0.34, w * 0.14, h * 0.12, 4, '#e9ecf5', 5);
  },
  create(api) {
    const U = TP.util, GOAL = 25;
    let P, seq, done, botS, age;

    // the same tree for both players; side -1 left, 1 right, 0 none
    function reset() {
      seq = [0, 0, 0];
      while (seq.length < GOAL + 8) {
        const last = seq[seq.length - 1];
        const s = Math.random() < 0.24 ? 0 : Math.random() < 0.5 ? -1 : 1;
        // a gap is needed before the branch can switch sides
        seq.push(last && s === -last ? 0 : s);
      }
      P = {};
      for (const p of [1, 2]) P[p] = { n: 0, side: -1, swing: 0, stun: 0, drop: 0, chips: [] };
      done = false; botS = { t: 0.4 }; age = 0;
    }

    function chop(p, side) {
      const f = P[p];
      if (done || f.stun > 0) return;
      f.side = side; f.swing = 1;
      // the branch beside you, or the one about to drop onto you
      if (seq[f.n] === side || seq[f.n + 1] === side) { f.stun = 1.3; api.sfx('bad'); api.buzz(60); api.shake(5); return; }
      f.chips.push({ dir: -side, t: 0 }); f.n++; f.drop = 1; api.sfx('place'); api.buzz(8);
      if (f.n >= GOAL) { done = true; api.sfx('score'); api.point(p, `${GOAL} LOGS · ${age.toFixed(1)} s`); }
    }
    function onDown(ptr) {
      const s = api.bot ? 1 : ptr.side;
      let side = ptr.x < api.W / 2 ? -1 : 1;
      if (s === 2 && api.pvp) side = -side;
      chop(s, side);
    }
    function onKey(k) {
      if (k === 'ArrowLeft') chop(1, -1); if (k === 'ArrowRight') chop(1, 1);
      if (!api.bot && k === 'a') chop(2, -1); if (!api.bot && k === 'd') chop(2, 1);
    }

    function update(dt) {
      age += dt;
      for (const p of [1, 2]) {
        const f = P[p];
        f.swing = Math.max(0, f.swing - dt * 7); f.drop = Math.max(0, f.drop - dt * 11); f.stun = Math.max(0, f.stun - dt);
        for (const k of f.chips) k.t += dt * 2.4; f.chips = f.chips.filter(k => k.t < 1);
      }
      if (api.bot && !done) {
        botS.t -= dt;
        const f = P[2];
        if (botS.t <= 0 && f.stun <= 0) {
          botS.t = [0.36, 0.26, 0.185][api.diff] * U.rand(0.75, 1.35);
          const need = seq[f.n + 1] || seq[f.n];
          let side = need ? -need : f.side;
          if (Math.random() < [0.045, 0.022, 0.008][api.diff] && need) side = need;
          chop(2, side);
        }
      }
    }

    // one player's half, drawn upright in a box W wide and h tall
    function half(c, p, W, h) {
      const lw = TP.lw, f = P[p], t = performance.now() / 1000;
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7ecbf5'); sky.addColorStop(1, '#d9f3ff');
      c.fillStyle = sky; c.fillRect(0, 0, W, h);
      for (let i = 0; i < 9; i++) { const x = (i + 0.3) / 9 * W, s = h * (0.2 + (i * 37 % 10) / 70); c.beginPath(); c.moveTo(x - s * 0.4, h * 0.82); c.lineTo(x, h * 0.82 - s * 1.3); c.lineTo(x + s * 0.4, h * 0.82); c.fillStyle = i % 2 ? '#8fcf9a' : '#7abf8c'; c.fill(); }
      c.fillStyle = '#6cbf4f'; c.fillRect(0, h * 0.8, W, h * 0.2);
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, h * 0.8, W, 5);
      c.fillStyle = p === 1 ? 'rgba(63,142,252,.25)' : 'rgba(255,93,115,.25)'; c.fillRect(0, h * 0.8, W, h * 0.2);
      const tw = Math.min(W * 0.2, 84), sh = h * 0.16, base = h * 0.8, x = W / 2;
      U.box(c, x - tw * 0.72, base - sh * 0.18, tw * 1.44, sh * 0.42, 8, '#8a5a30', lw);
      for (let i = 0; i < 6; i++) {
        const idx = f.n + i; if (idx >= GOAL + 2) break;
        const y = base - (i + 1) * sh - f.drop * sh;
        const s = seq[idx];
        if (s) {
          const bx = s < 0 ? x - tw / 2 - tw * 1.25 : x + tw / 2;
          U.box(c, bx, y + sh * 0.42, tw * 1.25, sh * 0.26, sh * 0.1, '#8a5a30', lw);
          const lx = s < 0 ? bx : bx + tw * 1.25, sway = Math.sin(t * 2 + idx) * 2;
          for (const [dx, dy, r] of [[0, 0, 0.42], [-s * 0.34, -0.14, 0.3], [-s * 0.3, 0.2, 0.26]]) U.disc(c, lx + dx * sh + sway, y + sh * 0.55 + dy * sh, r * sh, '#4caf50', lw);
        }
        U.box(c, x - tw / 2, y, tw, sh, 4, '#b87d47', lw);
        c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x - tw * 0.36, y + 2, tw * 0.14, sh - 4);
        c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + tw * 0.2, y + 2, tw * 0.22, sh - 4);
        U.line(c, x - tw * 0.1, y + sh * 0.25, x - tw * 0.1, y + sh * 0.7, 2.5, 'rgba(60,30,10,.35)');
      }
      // chopped logs flying off
      for (const k of f.chips) {
        c.save(); c.translate(x + k.dir * k.t * W * 0.6, base - sh * 0.6 - Math.sin(k.t * Math.PI) * sh * 1.2 + k.t * sh); c.rotate(k.dir * k.t * 5);
        U.box(c, -tw / 2, -sh / 2, tw, sh, 5, '#b87d47', lw); U.disc(c, -tw / 2, 0, sh * 0.4, '#f1cf96', lw * 0.6); U.ring(c, -tw / 2, 0, sh * 0.22, 1.5, '#b87d47');
        c.restore();
      }
      // the lumberjack and the axe
      const r = Math.min(tw * 0.55, sh * 0.85), jx = x + f.side * (tw / 2 + r * 1.35), jy = base - r * 0.7;
      c.beginPath(); c.ellipse(jx, base + r * 0.2, r * 1.1, r * 0.3, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.2)'; c.fill();
      TP.drawBuddy(c, jx, jy, r, TP.color(p), { lx: -f.side, mood: f.stun ? 'dizzy' : done && f.n >= GOAL ? 'happy' : 'angry', sq: f.swing * 0.1 });
      c.save(); c.translate(jx - f.side * r * 0.75, jy + r * 0.2); c.scale(-f.side, 1); c.rotate(-1.2 + (f.stun ? 0 : U.ease(f.swing)) * 1.7);
      U.line(c, 0, 0, 0, -r * 1.7, lw * 3, TP.INK); U.line(c, 0, 0, 0, -r * 1.7, lw * 1.4, '#c98a4e');
      c.beginPath(); c.moveTo(-r * 0.12, -r * 1.85); c.lineTo(r * 0.7, -r * 2.05); c.quadraticCurveTo(r * 0.95, -r * 1.6, r * 0.7, -r * 1.2); c.lineTo(-r * 0.12, -r * 1.4); c.closePath(); U.ink(c, '#e9ecf5', lw);
      c.restore();
      if (f.stun) { U.otext(c, 'BONK!', jx, jy - r * 1.9, r * 0.8, '#ffd23f'); for (let i = 0; i < 3; i++) U.disc(c, jx + Math.cos(t * 6 + i * 2.1) * r, jy - r * 1.1 + Math.sin(t * 6 + i * 2.1) * r * 0.3, r * 0.13, '#ffd23f', 2); }
      // progress bar with the rival's marker
      const bw = W * 0.5, by = h * 0.89, o = P[p === 1 ? 2 : 1];
      U.box(c, x - bw / 2, by, bw, 14, 7, 'rgba(27,31,46,.5)', 0);
      if (f.n) U.box(c, x - bw / 2, by, bw * f.n / GOAL, 14, 7, TP.color(p), 0);
      U.disc(c, x - bw / 2 + bw * o.n / GOAL, by + 7, 7, TP.color(p === 1 ? 2 : 1), 2);
      U.pill(c, `${f.n} / ${GOAL}`, x, by - 18, 12, TP.INK, '#fff');
      if (age < 3) { U.pill(c, '◀ CHOP', W * 0.17, h * 0.5, 12, TP.color(p), '#fff'); U.pill(c, 'CHOP ▶', W * 0.83, h * 0.5, 12, TP.color(p), '#fff'); }
    }

    function draw(c) {
      const W = api.W, H = api.H, h = H / 2;
      if (!P) return;
      c.save(); c.translate(0, h); c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 1, W, h - api.inset.b * 0.5); c.restore();
      c.save();
      if (api.pvp) { c.translate(W, h); c.rotate(Math.PI); }
      c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 2, W, h - (api.pvp ? api.inset.t * 0.5 : 0)); c.restore();
      U.line(c, 0, h, W, h, TP.lw * 2, TP.INK, 'butt');
    }

    return { reset, update, draw, onDown, onKey, get _s() { const n = P[1].n, need = seq[n + 1] || seq[n]; return { a: n, b: P[2].n, side: need ? -need : -1 }; } };
  },
});
