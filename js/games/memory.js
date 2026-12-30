TP.register({
  id: 'memory', name: 'Memory Match', color: '#34d17a', target: 1, realtime: false, pointDelay: 1.6,
  how: 'Find pairs. A match lets you go again.',
  icon(c, w, h) {
    const U = TP.util, cw = w * 0.26;
    const card = (x, y, k) => {
      if (k) { U.box(c, x, y, cw, cw, 14, '#fff'); if (k === 1) U.disc(c, x + cw / 2, y + cw / 2, cw * 0.24, '#ffb340', 5); else { U.box(c, x + cw * 0.28, y + cw * 0.28, cw * 0.44, cw * 0.44, 6, '#22c3e6', 5); } }
      else { U.box(c, x, y, cw, cw, 14, '#7b61ff'); U.otext(c, '?', x + cw / 2, y + cw / 2, cw * 0.42, '#fff'); }
    };
    card(w * 0.08, h * 0.2, 1); card(w * 0.37, h * 0.2, 0); card(w * 0.66, h * 0.2, 2);
    card(w * 0.08, h * 0.52, 0); card(w * 0.37, h * 0.52, 1); card(w * 0.66, h * 0.52, 0);
  },
  create(api) {
    const U = TP.util;
    const COLS = ['#ffb340', '#34d17a', '#a78bfa', '#22c3e6', '#ff5d73', '#9be34a', '#ff8a3d', '#3f8efc'];
    const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'heart', 'cross', 'ring'];
    let cards, turn, sel, lock, endT, result, botT, known, pairs, firstPick;

    function reset() {
      const ids = U.shuffle([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7]);
      cards = ids.map(id => ({ id, face: false, flip: 0, done: 0 }));
      sel = []; lock = 0; endT = 0; known = new Map(); pairs = { 1: 0, 2: 0 };
      turn = api.round % 2 === 0 ? 1 : 2; botT = 0.8;
      api.setTurn(turn); info();
    }
    function info() { api.setInfo(1, pairs[1]); api.setInfo(2, pairs[2]); }

    function remember(i) { if (Math.random() < [0.35, 0.7, 0.97][api.diff]) known.set(i, cards[i].id); }

    function pick(i) {
      const cd = cards[i];
      if (lock || endT || cd.face || cd.done || sel.length >= 2) return;
      cd.face = true; sel.push(i); api.sfx('tap');
      if (api.bot) remember(i);
      if (sel.length === 2) {
        const [a, b] = sel;
        if (cards[a].id === cards[b].id) {
          lock = 0.55; firstPick = 'match';
        } else { lock = 1.0; firstPick = 'miss'; }
      }
    }

    function resolve() {
      const [a, b] = sel;
      if (firstPick === 'match') {
        cards[a].done = cards[b].done = turn; pairs[turn]++; api.sfx('score'); api.buzz(15);
        { const g = geo(); for (const i of [a, b]) api.burst(g.x0 + (i % 4) * (g.c + g.gap) + g.c / 2, g.y0 + Math.floor(i / 4) * (g.c + g.gap) + g.c / 2, TP.color(turn), 12, 0.9); }
        known.delete(a); known.delete(b);
        info();
        if (cards.every(cd => cd.done)) {
          result = pairs[1] > pairs[2] ? 1 : pairs[2] > pairs[1] ? 2 : 0; endT = 0.6; api.setTurn(0);
        }
      } else {
        cards[a].face = cards[b].face = false;
        turn = turn === 1 ? 2 : 1; api.setTurn(turn);
      }
      sel = []; botT = 0.7;
    }

    function botStep() {
      const open = cards.map((cd, i) => i).filter(i => !cards[i].done && !cards[i].face);
      if (sel.length === 0) {
        // known pair?
        const seen = {};
        for (const [i, id] of known) {
          if (cards[i].done) continue;
          if (seen[id] !== undefined) return pick(seen[id]);
          seen[id] = i;
        }
        const unknown = open.filter(i => !known.has(i));
        return pick(U.pick(unknown.length ? unknown : open));
      }
      const first = sel[0], id = cards[first].id;
      for (const [i, kid] of known) if (i !== first && kid === id && !cards[i].done) return pick(i);
      const unknown = open.filter(i => !known.has(i));
      pick(U.pick(unknown.length ? unknown : open));
    }

    function update(dt) {
      for (const cd of cards) cd.flip = U.clamp(cd.flip + (cd.face || cd.done ? 1 : -1) * dt * 7, 0, 1);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(result, `${pairs[1]} – ${pairs[2]} pairs`); } return; }
      if (lock) { lock -= dt; if (lock <= 0) { lock = 0; resolve(); } return; }
      if (api.bot && turn === 2) { botT -= dt; if (botT <= 0) { botStep(); botT = 0.65; } }
    }

    const geo = () => {
      const W = api.W, H = api.H, s = Math.min(W * 0.88, H * 0.62, 520), gap = s * 0.04, c = (s - gap * 3) / 4;
      return { s, gap, c, x0: (W - s) / 2, y0: (H - s) / 2 };
    };

    function onDown(p) {
      if (api.bot && turn === 2) return;
      const g = geo();
      const cx = Math.floor((p.x - g.x0) / (g.c + g.gap)), cy = Math.floor((p.y - g.y0) / (g.c + g.gap));
      if (cx < 0 || cy < 0 || cx > 3 || cy > 3) return;
      pick(cy * 4 + cx);
    }

    function shape(c, kind, x, y, r, col) {
      c.fillStyle = col; c.strokeStyle = col; c.lineJoin = 'round'; c.beginPath();
      switch (kind) {
        case 'circle': c.arc(x, y, r, 0, 7); TP.util.ink(c, col); break;
        case 'square': TP.util.rr(c, x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7, r * 0.25); TP.util.ink(c, col); break;
        case 'triangle': c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); c.closePath(); TP.util.ink(c, col); break;
        case 'diamond': c.moveTo(x, y - r); c.lineTo(x + r * 0.8, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.8, y); c.closePath(); TP.util.ink(c, col); break;
        case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); TP.util.ink(c, col); break;
        case 'heart': c.moveTo(x, y + r * 0.85); c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.6, y - r * 1.1, x, y - r * 0.4); c.bezierCurveTo(x + r * 0.6, y - r * 1.1, x + r * 1.4, y - r * 0.1, x, y + r * 0.85); TP.util.ink(c, col); break;
        case 'cross': c.lineWidth = r * 0.5; c.lineCap = 'round'; c.moveTo(x - r * 0.7, y - r * 0.7); c.lineTo(x + r * 0.7, y + r * 0.7); c.moveTo(x + r * 0.7, y - r * 0.7); c.lineTo(x - r * 0.7, y + r * 0.7); c.lineWidth = r * 0.5 + TP.lw * 2; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = r * 0.5; c.strokeStyle = col; c.stroke(); break;
        case 'ring': c.arc(x, y, r * 0.75, 0, 7); c.lineWidth = r * 0.38 + TP.lw * 2; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = r * 0.38; c.strokeStyle = col; c.stroke(); break;
      }
    }

    function back(c, w, rad, lw) {
      U.box(c, -w / 2, -w / 2, w, w, rad, '#5b45e0', lw);
      c.save(); U.rr(c, -w / 2 + w * 0.08, -w / 2 + w * 0.08, w * 0.84, w * 0.84, rad * 0.6); c.clip();
      c.fillStyle = '#6f5cff'; c.fillRect(-w / 2, -w / 2, w, w);
      c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = Math.max(1, w * 0.02);
      for (let k = -w; k < w; k += w * 0.16) { c.beginPath(); c.moveTo(k, -w / 2); c.lineTo(k + w, w / 2); c.stroke(); c.beginPath(); c.moveTo(k, w / 2); c.lineTo(k + w, -w / 2); c.stroke(); }
      c.restore();
      c.beginPath(); U.rr(c, -w / 2 + w * 0.08, -w / 2 + w * 0.08, w * 0.84, w * 0.84, rad * 0.6); c.lineWidth = Math.max(1.5, w * 0.025); c.strokeStyle = '#ffd23f'; c.stroke();
      U.disc(c, 0, 0, w * 0.2, '#ffd23f', lw * 0.7);
      U.circle(c, -w * 0.05, 0, w * 0.075, TP.P1); U.circle(c, w * 0.06, 0, w * 0.075, TP.P2);
    }
    function draw(c) {
      const W = api.W, H = api.H, g = geo(), lw = TP.lw;
      // green card table under a lamp
      c.fillStyle = '#1f7a4a'; c.fillRect(0, 0, W, H);
      const lamp = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.7);
      lamp.addColorStop(0, 'rgba(120,255,170,.25)'); lamp.addColorStop(1, 'rgba(0,30,15,.5)');
      c.fillStyle = lamp; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.08);
      if (!cards) return;
      const rad = g.c * 0.16;
      cards.forEach((cd, i) => {
        const x = g.x0 + (i % 4) * (g.c + g.gap), y = g.y0 + Math.floor(i / 4) * (g.c + g.gap);
        const sx = Math.abs(Math.cos(cd.flip * Math.PI)), front = cd.flip > 0.5;
        const lift = (cd.face && !cd.done ? g.c * 0.05 : 0) + Math.sin(cd.flip * Math.PI) * g.c * 0.08;
        U.box(c, x + g.c * (1 - Math.max(0.03, sx)) / 2 + lift * 0.3, y + lw * 2 + lift * 0.6, g.c * Math.max(0.03, sx), g.c, rad, 'rgba(0,30,15,.35)', 0);
        c.save(); c.translate(x + g.c / 2, y + g.c / 2 - lift); c.scale(Math.max(0.03, sx), 1);
        if (front) {
          const ow = cd.done;
          U.box(c, -g.c / 2, -g.c / 2, g.c, g.c, rad, '#fffdf6', lw);
          U.box(c, -g.c / 2 + g.c * 0.07, -g.c / 2 + g.c * 0.07, g.c * 0.86, g.c * 0.86, rad * 0.7, ow ? TP.light(ow) : '#f3efe2', 0);
          U.circle(c, 0, g.c * 0.03, g.c * 0.3, COLS[cd.id] + '22');
          shape(c, SHAPES[cd.id], 0, 0, g.c * 0.26, COLS[cd.id]);
          if (ow) { U.disc(c, g.c * 0.32, -g.c * 0.32, g.c * 0.11, TP.color(ow), lw * 0.6); U.text(c, '✓', g.c * 0.32, -g.c * 0.32, g.c * 0.13, '#fff'); }
        } else back(c, g.c, rad, lw);
        c.restore();
      });
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, endT ? result : null, Math.min(api.W * 0.88, api.H * 0.62, 520) / 2 + 12); }, onDown };
  },
});
