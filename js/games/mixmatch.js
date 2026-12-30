TP.register({
  isNew: true,
  id: 'mixmatch', name: 'Mix Match', color: '#ffd23f', target: 5, realtime: true, pointDelay: 1.8,
  how: 'Tap the two paints that make the colour in the middle. Be first.',
  icon(c, w, h) {
    const U = TP.util;
    U.disc(c, w * 0.34, h * 0.36, w * 0.2, '#ff4d5e', 6);
    U.disc(c, w * 0.66, h * 0.36, w * 0.2, '#ffd23f', 6);
    U.disc(c, w * 0.5, h * 0.67, w * 0.22, '#ff8a2a', 6);
  },
  create(api) {
    const U = TP.util;
    const PAINTS = ['#e8333f', '#ffd91f', '#2458d3', '#ffffff', '#171717']; // red yellow blue white black
    // [paint, paint, result, name]
    const MIXES = [
      [0, 1, '#f5821f', 'ORANGE'], [1, 2, '#2e9e4f', 'GREEN'], [0, 2, '#7b3fa8', 'PURPLE'],
      [0, 3, '#ff9bb0', 'PINK'], [2, 3, '#86bdf2', 'SKY BLUE'], [1, 3, '#fff0a3', 'CREAM'],
      [0, 4, '#7c1a22', 'MAROON'], [1, 4, '#80751c', 'OLIVE'], [2, 4, '#14275c', 'NAVY'], [3, 4, '#8b8b8b', 'GREY'],
    ];
    let target, sel, lock, done, botT, age, deal, drops, bad, last = -1;

    function reset() {
      // the three classic mixes first, then tints and shades join in
      const pool = api.round < 2 ? 3 : api.round < 4 ? 6 : MIXES.length;
      do target = U.randi(0, pool - 1); while (target === last);
      last = target;
      sel = { 1: -1, 2: -1 }; lock = { 1: 0, 2: 0 }; done = false; age = 0; deal = 0; drops = []; bad = { 1: null, 2: null };
      botT = [4.0, 2.6, 1.6][api.diff] * U.rand(0.75, 1.35);
    }

    const turned = p => p === 2 && api.pvp;
    function pot(p, i) {
      const W = api.W, H = api.H, r = Math.min(W * 0.085, H * 0.05, 44), gap = r * 2.25;
      const k = turned(p) ? 4 - i : i;
      return { x: W / 2 + (k - 2) * gap, y: p === 1 ? H * 0.74 : H * 0.26, r };
    }

    function pick(p, i) {
      if (done || lock[p] > 0) return;
      const o = pot(p, i);
      drops.push({ x: o.x, y: o.y, col: PAINTS[i], t: 0 });
      if (sel[p] < 0) { sel[p] = i; api.sfx('tap'); return; }
      if (sel[p] === i) { sel[p] = -1; return; }
      const m = MIXES[target];
      if ((sel[p] === m[0] && i === m[1]) || (sel[p] === m[1] && i === m[0])) {
        done = true; sel[p] = -1;
        api.burst(api.W / 2, api.H / 2, m[2], 28, 1.3); api.ripple(api.W / 2, api.H / 2, '#fff', api.W * 0.35);
        api.point(p, m[3]);
      } else {
        const made = MIXES.find(x => (x[0] === i && x[1] === sel[p]) || (x[1] === i && x[0] === sel[p]));
        bad[p] = made || null; sel[p] = -1; lock[p] = 1.5; api.sfx('bad'); api.buzz(40); api.shake(4);
      }
    }

    function onDown(p) {
      const s = api.bot ? 1 : p.side;
      for (let i = 0; i < 5; i++) { const o = pot(s, i); if (U.dist(p.x, p.y, o.x, o.y) < o.r * 1.12) return pick(s, i); }
    }

    function update(dt) {
      deal += dt;
      for (const d of drops) d.t += dt * 3.2;
      drops = drops.filter(d => d.t < 1);
      if (done) return;
      age += dt;
      for (const p of [1, 2]) lock[p] = Math.max(0, lock[p] - dt);
      if (api.bot && age > botT && !lock[2]) { sel[2] = MIXES[target][0]; pick(2, MIXES[target][1]); }
    }

    // a wobbly puddle of paint
    function blob(c, x, y, R, col, wob) {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = i / 40 * Math.PI * 2, r = R * (1 + Math.sin(a * 5 + wob) * 0.045 + Math.sin(a * 3 - wob * 1.4) * 0.035);
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      c.closePath(); U.ink(c, col, TP.lw);
      c.beginPath(); c.ellipse(x - R * 0.34, y - R * 0.42, R * 0.3, R * 0.14, -0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill();
    }
    // a jar of paint seen from above
    function jar(c, x, y, r, col, wob) {
      U.circle(c, x, y + r * 0.22, r, 'rgba(0,0,0,.3)');
      const g = c.createLinearGradient(x - r, y, x + r, y); g.addColorStop(0, '#f4f7fb'); g.addColorStop(1, '#a7b0c4');
      U.disc(c, x, y, r, g, TP.lw);
      blob(c, x, y, r * 0.72, col, wob);
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, tt = performance.now() / 1000;
      // wooden work table
      c.fillStyle = '#a8703f'; c.fillRect(0, 0, W, H);
      for (let x = 0, i = 0; x < W; x += W / 6, i++) {
        c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; c.fillRect(x, 0, W / 6, H);
        U.line(c, x, 0, x, H, 2, 'rgba(60,30,10,.35)', 'butt');
      }
      for (const [fx, fy, col, r] of [[0.12, 0.4, '#e8333f', 16], [0.9, 0.58, '#2458d3', 20], [0.84, 0.13, '#ffd91f', 13], [0.17, 0.88, '#2e9e4f', 14]]) {
        c.save(); c.globalAlpha = 0.7; U.circle(c, W * fx, H * fy, r, col);
        for (let i = 0; i < 5; i++) U.circle(c, W * fx + Math.cos(i * 1.3) * r * 1.5, H * fy + Math.sin(i * 1.3) * r * 1.5, r * 0.18, col);
        c.restore();
      }
      if (target === undefined) return;
      // each player's sheet of paper, edged in their colour
      const ph = Math.min(H * 0.22, 170);
      for (const p of [1, 2]) {
        const y = pot(p, 2).y + (p === 1 ? -1 : 1) * ph * 0.14 - ph / 2;
        U.box(c, 10, y + 6, W - 20, ph, 18, 'rgba(0,0,0,.28)', 0);
        U.box(c, 10, y, W - 20, ph, 18, '#fdf8ee', lw);
        U.box(c, 16, y + 6, W - 32, ph - 12, 13, p === 1 ? 'rgba(63,142,252,.16)' : 'rgba(255,93,115,.16)', 0);
      }
      const m = MIXES[target], R = Math.min(W * 0.17, H * 0.09), k = U.back(Math.min(1, deal * 3));
      U.circle(c, W / 2, H / 2 + 8, R * 1.34, 'rgba(0,0,0,.3)');
      U.disc(c, W / 2, H / 2, R * 1.34, '#e9ecf5', lw * 1.2);
      U.disc(c, W / 2, H / 2, R * 1.14, '#c9cfde', lw * 0.7);
      blob(c, W / 2, H / 2, R * k, m[2], tt * 2.4);
      for (const p of [1, 2]) {
        for (let i = 0; i < 5; i++) {
          const o = pot(p, i), on = sel[p] === i, y = o.y - (on ? (turned(p) ? -10 : 10) : 0);
          c.save(); c.globalAlpha = lock[p] > 0 ? 0.35 : 1;
          if (on) U.circle(c, o.x, y, o.r * 1.3, TP.color(p));
          jar(c, o.x, y, o.r, PAINTS[i], tt * 2 + i * 2);
          c.restore();
        }
        const mid = pot(p, 2), dy = mid.r * 2.1 * (turned(p) ? 1 : -1);
        const label = lock[p] > 0 ? (bad[p] ? `THAT MAKES ${bad[p][3]}` : 'WRONG MIX') : sel[p] < 0 ? 'MIX THE MIDDLE COLOUR' : 'ONE MORE';
        if (!(p === 2 && api.bot)) U.pill(c, label, W / 2, mid.y + dy, U.clamp(W * 0.034, 11, 14), TP.color(p), '#fff', turned(p), W * 0.82);
      }
      // drops of paint flying into the bowl
      for (const d of drops) {
        const t = U.ease(d.t), x = U.lerp(d.x, W / 2, t), y = U.lerp(d.y, H / 2, t);
        U.disc(c, x, y, 13 * (1 - t * 0.5) * (1 + Math.sin(d.t * Math.PI)), d.col, lw * 0.8);
      }
    }

    return { reset, update, draw, onDown, get _s() { return { a: MIXES[target][0], b: MIXES[target][1] }; } };
  },
});
