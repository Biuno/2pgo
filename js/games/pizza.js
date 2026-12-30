TP.register({
  isNew: true,
  id: 'pizza', name: 'Pizza Rush', color: '#ff9f43', target: 2, realtime: true, pointDelay: 1.8,
  how: 'Add the toppings on the ticket, then tap the oven while the needle is green. First to 4 pizzas.',
  keys: 'Blue 1-5 and Enter  ·  Red Q W E R T and Shift',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#c9483a'; c.fillRect(0, 0, w, h);
    TP.drawPizza(c, w / 2, h / 2, w * 0.38, [0, 1, 2], 0, 6);
  },
  create(api) {
    const U = TP.util, GOAL = 4;
    let P, orders, done, botS, age;
    const NAMES = ['PEPPERONI', 'MUSHROOM', 'OLIVE', 'PEPPER', 'PINEAPPLE'];

    function order(i) {
      while (orders.length <= i) {
        const n = 2 + (orders.length > 1 ? 1 : 0), pool = U.shuffle([0, 1, 2, 3, 4]);
        orders.push(pool.slice(0, n));
      }
      return orders[i];
    }
    function reset() {
      orders = []; done = false; age = 0; botS = { t: 1 };
      P = {};
      for (const p of [1, 2]) P[p] = { served: 0, on: [], state: 'top', t: 0, speed: 1, drop: {}, shake: 0, fly: 0, last: '' };
    }

    function top(p, i) {
      const f = P[p];
      if (done || f.state !== 'top') return;
      if (!order(f.served).includes(i) || f.on.includes(i)) { f.state = 'trash'; f.t = 0.9; f.shake = 1; f.last = 'WRONG TOPPING'; api.sfx('bad'); api.buzz(50); return; }
      f.on.push(i); f.drop[i] = 0; api.sfx('tap'); api.buzz(8);
      if (f.on.length === order(f.served).length) { f.state = 'bake'; f.t = 0; f.speed = U.rand(0.55, 0.75) + f.served * 0.06; }
    }
    // needle runs 0..1: raw, then green between 0.55 and 0.82, then burnt
    function pull(p) {
      const f = P[p];
      if (done || f.state !== 'bake') return;
      if (f.t < 0.55) { api.sfx('tick'); f.shake = 0.5; f.last = 'STILL RAW'; return; }
      f.state = 'serve'; f.t = 0.7; f.served++; f.last = f.speed && 'DELICIOUS!'; api.sfx('score'); api.buzz(20);
      if (f.served >= GOAL) { done = true; api.point(p, `${GOAL} PIZZAS SERVED`); }
    }

    // everything is laid out for the bottom player; the top one is turned round
    function geo() {
      const W = api.W, h = api.H / 2;
      const R = Math.min(W * 0.2, h * 0.2);
      const br = Math.min(W * 0.083, h * 0.1);
      return { W, h, R, br, px: W * 0.4, py: h * 0.43, by: h - br - api.inset.b - Math.max(62, h * 0.16), ox: W * 0.84, oy: h * 0.43 };
    }
    const btnX = (g, i) => g.W / 2 + (i - 2) * g.br * 2.3;
    function toLocal(p, x, y) { return p === 1 ? { x, y: y - api.H / 2 } : api.pvp ? { x: api.W - x, y: api.H / 2 - y } : { x, y }; }
    function onDown(ptr) {
      const s = api.bot ? 1 : ptr.side, g = geo(), q = toLocal(s, ptr.x, ptr.y);
      for (let i = 0; i < 5; i++) if (U.dist(q.x, q.y, btnX(g, i), g.by) < g.br * 1.15) return top(s, i);
      if (U.dist(q.x, q.y, g.ox, g.oy) < g.R * 0.9 || U.dist(q.x, q.y, g.px, g.py) < g.R * 1.1) pull(s);
    }
    function onKey(k) {
      const i1 = ['1', '2', '3', '4', '5'].indexOf(k), i2 = ['q', 'w', 'e', 'r', 't'].indexOf(k);
      if (i1 >= 0) top(1, i1); if (k === 'Enter' || k === ' ') pull(1);
      if (!api.bot) { if (i2 >= 0) top(2, i2); if (k === 'Shift') pull(2); }
    }

    function update(dt) {
      age += dt;
      for (const p of [1, 2]) {
        const f = P[p];
        f.shake = Math.max(0, f.shake - dt * 3);
        for (const k in f.drop) f.drop[k] = Math.min(1, f.drop[k] + dt * 5);
        if (f.state === 'bake') {
          f.t += dt * f.speed;
          if (f.t >= 1) { f.state = 'trash'; f.t = 1; f.last = 'BURNT!'; f.shake = 1; api.sfx('bad'); }
        } else if (f.state === 'trash' || f.state === 'serve') {
          f.t -= dt;
          if (f.t <= 0) { f.state = 'top'; f.on = []; f.drop = {}; f.t = 0; f.last = ''; }
        }
      }
      if (api.bot && !done) {
        const f = P[2], d = api.diff;
        botS.t -= dt;
        if (f.state === 'top' && botS.t <= 0) {
          botS.t = [0.85, 0.6, 0.42][d] * U.rand(0.75, 1.3);
          const need = order(f.served).filter(i => !f.on.includes(i));
          if (need.length) top(2, Math.random() < [0.07, 0.03, 0.01][d] ? U.randi(0, 4) : U.pick(need));
        }
        if (f.state === 'bake') {
          if (botS.pull === undefined) botS.pull = U.rand(0.55, [1.06, 0.9, 0.78][d]);
          if (f.t >= botS.pull && botS.pull < 1) { pull(2); botS.pull = undefined; botS.t = 0.8; }
        } else botS.pull = undefined;
      }
    }

    function half(c, p) {
      const g = geo(), f = P[p], lw = TP.lw, W = g.W, h = g.h, t = performance.now() / 1000;
      // tiled wall and a wooden counter
      c.fillStyle = p === 1 ? '#2f5f9e' : '#a8404f'; c.fillRect(0, 0, W, h);
      c.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0, j = 0; y < h; y += 30, j++) for (let x = (j % 2) * 30; x < W; x += 60) c.fillRect(x + 1, y + 1, 28, 28);
      U.box(c, -4, h * 0.2, W + 8, h, 14, '#d99a5b', lw);
      for (let y = h * 0.3; y < h; y += h * 0.12) U.line(c, 0, y, W, y, 2, 'rgba(120,60,20,.2)', 'butt');
      // order ticket
      const need = order(f.served), tw = g.br * 1.9 * need.length + 24;
      c.save(); c.translate(W * 0.45, h * 0.11); c.rotate(Math.sin(t * 1.6 + p) * 0.02);
      U.box(c, -tw / 2, -g.br * 1.1, tw, g.br * 2.2, 10, '#fffbe9', lw);
      U.disc(c, 0, -g.br * 1.1, 6, '#ff5d73', lw * 0.7);
      need.forEach((i, k) => { const x = (k - (need.length - 1) / 2) * g.br * 1.9; TP.drawTopping(c, x, 2, g.br * 0.72, i, lw * 0.6); if (f.on.includes(i)) { U.disc(c, x + g.br * 0.5, g.br * 0.55, g.br * 0.34, '#34d17a', lw * 0.6); U.line(c, x + g.br * 0.34, g.br * 0.55, x + g.br * 0.47, g.br * 0.68, 2.5, '#fff'); U.line(c, x + g.br * 0.47, g.br * 0.68, x + g.br * 0.68, g.br * 0.4, 2.5, '#fff'); } });
      c.restore();
      // brick oven with flames and a doneness dial
      const or = g.R * 0.78;
      c.beginPath(); c.moveTo(g.ox - or, g.oy + or); c.lineTo(g.ox - or, g.oy); c.arc(g.ox, g.oy, or, Math.PI, 0); c.lineTo(g.ox + or, g.oy + or); c.closePath(); U.ink(c, '#c9624a', lw);
      c.beginPath(); c.moveTo(g.ox - or * 0.62, g.oy + or * 0.7); c.lineTo(g.ox - or * 0.62, g.oy + or * 0.1); c.arc(g.ox, g.oy + or * 0.1, or * 0.62, Math.PI, 0); c.lineTo(g.ox + or * 0.62, g.oy + or * 0.7); c.closePath(); U.ink(c, '#2b1b22', lw);
      for (let i = -2; i <= 2; i++) { const fh = or * (0.28 + Math.sin(t * 9 + i * 2) * 0.09) * (f.state === 'bake' ? 1.5 : 1); c.beginPath(); c.moveTo(g.ox + i * or * 0.22 - or * 0.12, g.oy + or * 0.68); c.quadraticCurveTo(g.ox + i * or * 0.22, g.oy + or * 0.68 - fh * 1.6, g.ox + i * or * 0.22 + or * 0.12, g.oy + or * 0.68); c.fillStyle = i % 2 ? '#ffd23f' : '#ff8a3d'; c.fill(); }
      if (f.state === 'bake') {
        const dy = g.oy - or - 6, a0 = Math.PI, at = x => a0 + x * Math.PI;
        for (const [x0, x1, col] of [[0, 0.55, '#e9ecf5'], [0.55, 0.82, '#34d17a'], [0.82, 1, '#ff5d73']]) { c.beginPath(); c.arc(g.ox, dy, or * 0.62, at(x0), at(x1)); c.lineWidth = 11; c.strokeStyle = col; c.stroke(); }
        U.line(c, g.ox, dy, g.ox + Math.cos(at(f.t)) * or * 0.75, dy + Math.sin(at(f.t)) * or * 0.75, 5, TP.INK); U.disc(c, g.ox, dy, 6, '#fff', 3);
        if (f.t > 0.55 && f.t < 0.82) U.pill(c, 'TAP!', g.ox, g.oy + or * 1.3, 13, '#34d17a', '#fff');
      }
      // the pizza: on the board, sliding into the oven, or off to the customer
      let x = g.px + Math.sin(f.shake * 40) * f.shake * 8, y = g.py, s = 1;
      U.disc(c, g.px, g.py, g.R * 1.12, '#e9c28b', lw);
      if (f.state === 'bake') { const k = U.ease(Math.min(1, f.t * 4)); x = U.lerp(g.px, g.ox, k); y = U.lerp(g.py, g.oy + or * 0.4, k); s = U.lerp(1, 0.42, k); }
      if (f.state === 'serve') { const k = 1 - f.t / 0.7; x = g.px - k * k * W; s = 1 + Math.sin(k * Math.PI) * 0.15; }
      const burnt = f.state === 'trash' && f.last === 'BURNT!';
      TP.drawPizza(c, x, y, g.R * s, f.on, f.state === 'serve' ? 0.6 : burnt ? 1.5 : 0, lw, f.drop);
      if (f.last && f.state !== 'bake') U.otext(c, f.last, g.px, g.py, g.R * 0.3, f.state === 'serve' ? '#ffd23f' : '#fff');
      // toppings tray
      U.box(c, 6, g.by - g.br * 1.35, W - 12, g.br * 2.7, g.br, 'rgba(60,30,10,.35)', 0);
      for (let i = 0; i < 5; i++) {
        const bx = btnX(g, i), used = f.on.includes(i), down = used ? 3 : 0;
        U.circle(c, bx, g.by + 5, g.br, 'rgba(0,0,0,.35)');
        U.disc(c, bx, g.by + down, g.br, used ? '#b9bfd0' : '#e9ecf5', lw);
        TP.drawTopping(c, bx, g.by + down, g.br * 0.7, i, lw * 0.6);
      }
      // pizzas served
      for (let i = 0; i < GOAL; i++) TP.drawPizza(c, 18 + i * 25, h * 0.25, 10, i < f.served ? [0] : null, 0.6, 2);
    }

    function draw(c) {
      const W = api.W, H = api.H, h = H / 2;
      if (!P) return;
      c.save(); c.translate(0, h); c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 1); c.restore();
      c.save(); if (api.pvp) { c.translate(W, h); c.rotate(Math.PI); } c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 2); c.restore();
      U.line(c, 0, h, W, h, TP.lw * 2, TP.INK, 'butt');
    }

    return { reset, update, draw, onDown, onKey, get _s() { const f = P[1]; return { a: f.served, b: P[2].served, state: f.state, t: f.t, need: order(f.served).find(i => !f.on.includes(i)) }; } };
  },
});

TP.drawTopping = function (c, x, y, r, i, lw) {
  const U = TP.util;
  c.save(); c.translate(x, y);
  if (i === 0) { U.disc(c, 0, 0, r * 0.9, '#d9372f', lw); for (const [a, b] of [[-0.3, -0.2], [0.35, 0.1], [-0.1, 0.4]]) U.circle(c, a * r, b * r, r * 0.13, '#8f1f1c'); }
  else if (i === 1) { c.beginPath(); c.arc(0, -r * 0.1, r * 0.85, Math.PI, 0); c.closePath(); U.ink(c, '#d8b28a', lw); U.box(c, -r * 0.28, -r * 0.12, r * 0.56, r * 0.8, r * 0.18, '#f6e6cf', lw); }
  else if (i === 2) { U.disc(c, 0, 0, r * 0.75, '#3a3550', lw); U.disc(c, 0, 0, r * 0.28, '#d9a86b', lw * 0.7); U.circle(c, -r * 0.35, -r * 0.35, r * 0.14, 'rgba(255,255,255,.45)'); }
  else if (i === 3) { c.beginPath(); c.arc(0, 0, r * 0.8, 0.2, Math.PI * 1.6); c.lineCap = 'round'; c.lineWidth = r * 0.45 + lw * 1.6; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = r * 0.45; c.strokeStyle = '#3cb05a'; c.stroke(); }
  else { c.beginPath(); c.moveTo(0, -r * 0.85); c.lineTo(r * 0.85, r * 0.6); c.quadraticCurveTo(0, r, -r * 0.85, r * 0.6); c.closePath(); U.ink(c, '#ffd23f', lw); U.line(c, -r * 0.3, r * 0.3, 0, -r * 0.3, 2, '#e0a400'); U.line(c, r * 0.3, r * 0.3, 0, -r * 0.3, 2, '#e0a400'); }
  c.restore();
};
/* tops: topping ids, or null for an empty plate; bake 0 raw, 0.6 golden, 1.5 burnt */
TP.drawPizza = function (c, x, y, R, tops, bake, lw, drop) {
  const U = TP.util;
  if (!tops) { U.ring(c, x, y, R, lw, 'rgba(60,30,10,.35)'); return; }
  U.disc(c, x, y, R, bake > 1 ? '#4a2e22' : bake ? '#d9893a' : '#f2cf8d', lw);
  U.circle(c, x, y, R * 0.84, bake > 1 ? '#3a2018' : '#d8452f');
  U.circle(c, x, y, R * 0.76, bake > 1 ? '#5a4030' : '#ffdc6a');
  for (let i = 0; i < 7; i++) U.circle(c, x + Math.cos(i * 2.4) * R * 0.45, y + Math.sin(i * 2.4) * R * 0.45, R * 0.12, bake > 1 ? '#4a3428' : '#ffe99a');
  tops.forEach(t => {
    const k = drop && drop[t] !== undefined ? drop[t] : 1;
    for (let j = 0; j < 4; j++) { const a = t * 1.26 + j * Math.PI / 2 + 0.3, d = R * (j % 2 ? 0.52 : 0.34); TP.drawTopping(c, x + Math.cos(a) * d, y + Math.sin(a) * d - (1 - k) * R * 0.8, R * 0.16 * (2 - k), t, lw * 0.4); }
  });
};
