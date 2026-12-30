TP.register({
  isNew: true,
  id: 'drums', name: 'Drum Battle', color: '#e8559d', target: 2, realtime: true, pointDelay: 1.9,
  how: 'Hit each drum as its note arrives. Never hit a bomb. 8 in a row sends bombs to your rival.',
  keys: 'Blue J K L  ·  Red A S D',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#2b1b4a'; c.fillRect(0, 0, w, h);
    for (const [x, col] of [[0.22, '#ffd23f'], [0.5, '#34d17a'], [0.78, '#22c3e6']]) TP.drawDrum(c, w * x, h * 0.72, w * 0.13, col, 0, 5);
    U.disc(c, w * 0.22, h * 0.26, w * 0.09, '#ffd23f', 5); U.disc(c, w * 0.78, h * 0.42, w * 0.09, '#22c3e6', 5); U.disc(c, w * 0.5, h * 0.14, w * 0.09, '#2b2f45', 5);
  },
  create(api) {
    const U = TP.util, TIME = 36, BEAT = 0.5, FLIGHT = 1.5;
    const COLS = ['#ffd23f', '#34d17a', '#22c3e6'];
    let P, t, beat, endT, done, stars;

    function reset() {
      t = 0; beat = 0; endT = 0; done = false;
      P = {};
      for (const p of [1, 2]) P[p] = { notes: [], score: 0, streak: 0, bombs: 0, flash: [0, 0, 0], word: '', wordT: 1, hurt: 0 };
      if (!stars) stars = Array.from({ length: 30 }, () => ({ x: Math.random(), y: Math.random(), p: U.rand(0, 7) }));
    }
    function judge(f, word) { f.word = word; f.wordT = 0; }

    function hit(p, lane) {
      const f = P[p];
      if (done) return;
      f.flash[lane] = 1;
      let best = null;
      for (const n of f.notes) if (n.lane === lane && !n.done && Math.abs(n.at - t) < 0.22 && (!best || Math.abs(n.at - t) < Math.abs(best.at - t))) best = n;
      api.sfx('tap');
      if (!best) return;
      best.done = true;
      if (best.bomb) { f.score = Math.max(0, f.score - 5); f.streak = 0; f.hurt = 1; judge(f, 'BOOM!'); api.sfx('bad'); api.shake(8); api.buzz(70); return; }
      const d = Math.abs(best.at - t), pts = d < 0.075 ? 3 : d < 0.14 ? 2 : 1;
      f.score += pts; f.streak++; judge(f, pts === 3 ? 'PERFECT' : pts === 2 ? 'GOOD' : 'OK');
      api.sfx(pts === 3 ? 'hit' : 'place'); api.buzz(8);
      const g = geo(), q = screen(p, g.lx(lane), g.hy); api.burst(q.x, q.y, COLS[lane], pts * 4, 0.6); api.ripple(q.x, q.y, '#fff', g.r * 1.8);
      if (f.streak % 8 === 0) { P[p === 1 ? 2 : 1].bombs++; judge(f, 'BOMB SENT!'); api.sfx('score'); }
    }

    // laid out for one half: notes travel from the middle towards the player's drums
    function geo() {
      const W = api.W, h = api.H / 2, r = Math.min(W * 0.12, h * 0.14);
      return { W, h, r, hy: h - r - h * 0.2, lx: i => W / 2 + (i - 1) * r * 2.55 };
    }
    function screen(p, x, y) { return p === 1 ? { x, y: api.H / 2 + y } : api.pvp ? { x: api.W - x, y: api.H / 2 - y } : { x, y }; }
    function local(p, x, y) { return p === 1 ? { x, y: y - api.H / 2 } : api.pvp ? { x: api.W - x, y: api.H / 2 - y } : { x, y }; }
    function onDown(ptr) {
      const s = api.bot ? 1 : ptr.side, g = geo(), q = local(s, ptr.x, ptr.y);
      if (q.y < g.hy - g.r * 2.2) return;
      let lane = 0; for (let i = 1; i < 3; i++) if (Math.abs(q.x - g.lx(i)) < Math.abs(q.x - g.lx(lane))) lane = i;
      hit(s, lane);
    }
    function onKey(k) {
      const a = ['j', 'k', 'l'].indexOf(k), b = ['a', 's', 'd'].indexOf(k);
      if (a >= 0) hit(1, a); if (b >= 0 && !api.bot) hit(2, b);
    }

    function update(dt) {
      t += dt;
      for (const p of [1, 2]) { const f = P[p]; f.wordT += dt; f.hurt = Math.max(0, f.hurt - dt * 2); f.flash = f.flash.map(v => Math.max(0, v - dt * 6)); }
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; const a = P[1].score, b = P[2].score; api.point(a > b ? 1 : b > a ? 2 : 0, `${a} : ${b} points`); } return; }
      // both players get the same chart, getting busier
      while (beat * BEAT < t + FLIGHT && beat * BEAT + FLIGHT < TIME) {
        const at = beat * BEAT + FLIGHT, busy = beat / (TIME / BEAT);
        if (Math.random() < 0.55 + busy * 0.4) {
          const lane = U.randi(0, 2);
          for (const p of [1, 2]) {
            const bomb = P[p].bombs > 0; if (bomb) P[p].bombs--;
            P[p].notes.push({ lane, at, bomb });
            if (bomb) P[p].notes.push({ lane: (lane + U.randi(1, 2)) % 3, at, bomb: false });
          }
          if (Math.random() < busy * 0.35) { const l2 = (lane + 1) % 3; for (const p of [1, 2]) if (!P[p].notes.some(n => n.at === at && n.lane === l2)) P[p].notes.push({ lane: l2, at: at + BEAT / 2, bomb: false }); }
        }
        if (beat % 2 === 0) api.sfx('tick');
        beat++;
      }
      for (const p of [1, 2]) {
        const f = P[p];
        for (const n of f.notes) {
          if (api.bot && p === 2 && !n.done && n.plan === undefined) n.plan = n.bomb ? (Math.random() < [0.2, 0.08, 0.02][api.diff] ? 0 : null) : Math.random() < [0.72, 0.87, 0.96][api.diff] ? U.rand(-1, 1) * [0.17, 0.12, 0.08][api.diff] : null;
          if (api.bot && p === 2 && !n.done && n.plan !== null && t >= n.at + n.plan) hit(2, n.lane);
          if (!n.done && t > n.at + 0.22) { n.done = true; n.missed = true; if (!n.bomb) { f.streak = 0; judge(f, 'MISS'); } }
        }
        f.notes = f.notes.filter(n => t < n.at + 0.5);
      }
      if (t > TIME + 0.5) { done = true; endT = 0.9; api.sfx('go'); }
    }

    function half(c, p) {
      const g = geo(), f = P[p], lw = TP.lw, W = g.W, h = g.h, now = performance.now() / 1000;
      const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1d1236'); bg.addColorStop(1, p === 1 ? '#27488f' : '#8f2a52');
      c.fillStyle = bg; c.fillRect(0, 0, W, h);
      // swinging stage lights
      for (let i = 0; i < 3; i++) { const x = W * (0.15 + i * 0.35), sw = Math.sin(now * 0.9 + i * 2) * W * 0.2; c.beginPath(); c.moveTo(x - 8, 0); c.lineTo(x + 8, 0); c.lineTo(x + sw + 60, h); c.lineTo(x + sw - 60, h); c.fillStyle = 'rgba(255,255,255,.05)'; c.fill(); }
      for (const s of stars) U.circle(c, s.x * W, s.y * h * 0.6, 1.6, `rgba(255,255,255,${0.3 + Math.sin(now * 3 + s.p) * 0.25})`);
      // tracks
      for (let i = 0; i < 3; i++) { const x = g.lx(i); U.box(c, x - g.r * 0.95, -20, g.r * 1.9, g.hy + 20, g.r * 0.5, 'rgba(255,255,255,.07)', 0); U.line(c, x, 0, x, g.hy, 2, 'rgba(255,255,255,.14)'); }
      const pulse = 1 - (t / BEAT % 1);
      // drummer bobbing to the beat
      const br = g.r * 0.6, by = h - br * 1.15 - (p === 1 ? api.inset.b : 0);
      TP.drawBuddy(c, W / 2, by - pulse * br * 0.18, br, TP.color(p), { mood: f.hurt ? 'dizzy' : f.streak >= 5 ? 'happy' : null, ly: -1, sq: pulse * 0.08 });
      for (let i = 0; i < 3; i++) {
        const x = g.lx(i);
        U.ring(c, x, g.hy, g.r * (0.95 + pulse * 0.05), 3, 'rgba(255,255,255,.55)');
        TP.drawDrum(c, x, g.hy, g.r * 0.82, COLS[i], f.flash[i], lw);
      }
      for (const n of f.notes) {
        if (n.done && !n.missed) continue;
        const k = 1 - (n.at - t) / FLIGHT; if (k < 0) continue;
        const x = g.lx(n.lane), y = k * g.hy, r = g.r * 0.58;
        c.save(); if (n.missed) c.globalAlpha = 0.3;
        if (n.bomb) {
          U.disc(c, x, y, r, '#2b2f45', lw); U.line(c, x + r * 0.5, y - r * 0.7, x + r * 0.85, y - r * 1.15, 4, '#c98a4b'); U.circle(c, x + r * 0.9, y - r * 1.2, r * (0.2 + Math.sin(now * 20) * 0.08), '#ffd23f');
          U.line(c, x - r * 0.3, y - r * 0.3, x + r * 0.3, y + r * 0.3, 5, '#ff5d73'); U.line(c, x + r * 0.3, y - r * 0.3, x - r * 0.3, y + r * 0.3, 5, '#ff5d73');
        } else {
          U.disc(c, x, y, r, COLS[n.lane], lw); U.ring(c, x, y, r * 0.55, 4, 'rgba(255,255,255,.75)'); U.circle(c, x - r * 0.35, y - r * 0.4, r * 0.18, 'rgba(255,255,255,.6)');
        }
        c.restore();
      }
      if (f.word && f.wordT < 0.7) { c.save(); c.globalAlpha = U.clamp((0.7 - f.wordT) * 4, 0, 1); U.otext(c, f.word, W / 2, g.hy - g.r * 2, g.r * 0.62 * U.back(Math.min(1, f.wordT * 6)), f.word === 'PERFECT' ? '#ffd23f' : f.word === 'MISS' || f.word === 'BOOM!' ? '#ff5d73' : '#fff'); c.restore(); }
      U.pill(c, `${f.score}`, 30, h * 0.16, 16, TP.color(p), '#fff');
      if (f.streak >= 3) U.pill(c, `x${f.streak}`, 30, h * 0.16 + 36, 12, TP.INK, '#ffd23f');
      if (t < 3) U.pill(c, 'TAP THE DRUM AS THE NOTE LANDS', W / 2, h * 0.36, 11, TP.INK, '#fff', false, W * 0.9);
    }

    function draw(c) {
      const W = api.W, H = api.H, h = H / 2;
      if (!P) return;
      c.save(); c.translate(0, h); c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 1); c.restore();
      c.save(); if (api.pvp) { c.translate(W, h); c.rotate(Math.PI); } c.beginPath(); c.rect(0, 0, W, h); c.clip(); half(c, 2); c.restore();
      U.line(c, 0, h, W, h, TP.lw, 'rgba(255,255,255,.4)', 'butt');
      U.pill(c, `${Math.max(0, Math.ceil(TIME - t))}s`, W - 30, h, 12, TP.INK, '#fff');
    }

    return { reset, update, draw, onDown, onKey, get _s() { return { a: P[1].score, b: P[2].score, t, notes: P[1].notes }; } };
  },
});
TP.drawDrum = function (c, x, y, r, col, flash, lw) {
  const U = TP.util, s = 1 - flash * 0.08;
  c.save(); c.translate(x, y + flash * 4); c.scale(s, s);
  U.circle(c, 0, r * 0.25, r * 1.04, 'rgba(0,0,0,.4)');
  U.disc(c, 0, 0, r, col, lw);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; U.circle(c, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.07, '#f4f7fb'); }
  U.disc(c, 0, 0, r * 0.7, flash > 0.3 ? '#fff' : '#f6eede', lw * 0.8);
  U.ring(c, 0, 0, r * 0.38, 2, 'rgba(120,90,60,.3)');
  c.restore();
};
