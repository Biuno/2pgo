TP.register({
  isNew: true,
  id: 'fencing', name: 'Fencing Duel', color: '#c7a6ff', target: 5, realtime: true, pointDelay: 1.6,
  how: 'Step in, lunge to touch. Parry a lunge to leave them open.',
  keys: 'Blue ↑ ↓ step, Enter lunge, Shift parry  ·  Red W S, D lunge, A parry',
  icon(c, w, h) {
    const U = TP.util;
    c.fillStyle = '#3b2d66'; c.fillRect(0, 0, w, h);
    U.box(c, w * 0.3, -10, w * 0.4, h + 20, 4, '#cfd6ea', 5);
    TP.drawBuddy(c, w * 0.5, h * 0.76, w * 0.16, TP.P1, { lw: 5, mood: 'angry', ly: -1 });
    TP.drawBuddy(c, w * 0.5, h * 0.22, w * 0.16, TP.P2, { lw: 5, flip: true });
    U.line(c, w * 0.62, h * 0.72, w * 0.52, h * 0.36, 7, '#fff');
    U.line(c, w * 0.36, h * 0.3, w * 0.66, h * 0.52, 7, '#fff');
    U.disc(c, w * 0.55, h * 0.45, w * 0.06, '#ffd23f', 4);
  },
  create(api) {
    const U = TP.util;
    const WIND = 0.16, OUT = 0.12, REC = 0.42, PARRY = 0.34;
    let P, done, botS, sparks;
    const A = () => {
      const W = api.W, H = api.H, bh = U.clamp(H * 0.085, 50, 72);
      const y1 = H - api.inset.b - bh - H * 0.13, y2 = api.inset.t + bh + H * 0.13;
      return { bh, y1, y2, r: U.clamp(W * 0.085, 22, 42), len: y1 - y2 };
    };
    // fencers live on a 0..1 piste measured from their own end
    const px = () => api.W / 2;
    const py = p => { const a = A(); return p === 1 ? a.y1 - P[1].pos * a.len : a.y2 + P[2].pos * a.len; };
    const sword = () => A().r * 1.55;

    function reset() {
      P = {};
      for (const p of [1, 2]) P[p] = { pos: 0.2, to: 0.2, act: 'idle', t: 0, walk: 0, press: {} };
      done = false; botS = { t: 0.5, react: null }; sparks = 0;
    }
    const busy = f => f.act !== 'idle';
    function act(p, what) {
      if (done) return;
      const f = P[p];
      f.press[what] = 1;
      if (f.act === 'stun' || busy(f)) return;
      if (what === 'fwd') { f.to = Math.min(0.8, f.to + 0.1); api.sfx('tap'); }
      else if (what === 'back') { f.to -= 0.1; api.sfx('tap'); }
      else if (what === 'lunge') { f.act = 'wind'; f.t = WIND; api.sfx('dash'); }
      else if (what === 'parry') { f.act = 'parry'; f.t = PARRY; api.sfx('tick'); }
    }

    const NAMES = ['back', 'fwd', 'parry', 'lunge'];
    function btn(p, i) {
      const a = A(), W = api.W, H = api.H, gap = 8, w = (W - gap * 5) / 4;
      const k = p === 2 && api.pvp ? 3 - i : i;
      // leave room for the score badge in the corner
      const lift = Math.max(H * 0.062, 58);
      const y = p === 1 ? H - api.inset.b - a.bh - lift : api.inset.t + lift;
      return { x: gap + k * (w + gap), y, w, h: a.bh };
    }
    function onDown(ptr) {
      const s = api.bot ? 1 : ptr.side;
      for (let i = 0; i < 4; i++) { const b = btn(s, i); if (ptr.x >= b.x - 4 && ptr.x <= b.x + b.w + 4 && ptr.y >= b.y - 14 && ptr.y <= b.y + b.h + 14) return act(s, NAMES[i]); }
    }
    function onKey(k) {
      const m1 = { ArrowUp: 'fwd', ArrowDown: 'back', Enter: 'lunge', Shift: 'parry' }, m2 = { w: 'fwd', s: 'back', d: 'lunge', a: 'parry' };
      if (m1[k]) act(1, m1[k]);
      if (m2[k] && !api.bot) act(2, m2[k]);
    }

    const gap = () => Math.abs(py(1) - py(2));
    const reach = () => A().r * 1.1 + sword() + A().len * 0.16;

    function botThink(dt) {
      const me = P[2], foe = P[1], d = api.diff;
      // react to a wind-up
      if (foe.act === 'wind' && botS.react === null) botS.react = { t: [0.19, 0.12, 0.07][d], ok: Math.random() < [0.2, 0.45, 0.7][d] };
      if (foe.act !== 'wind' && foe.act !== 'lunge') botS.react = null;
      if (botS.react && botS.react.ok) { botS.react.t -= dt; if (botS.react.t <= 0 && gap() < reach() * 1.05) { botS.react.ok = false; act(2, 'parry'); } }
      botS.t -= dt;
      if (botS.t > 0 || busy(me)) return;
      botS.t = U.rand(...[[0.45, 0.8], [0.28, 0.55], [0.18, 0.38]][d]);
      const close = gap() < reach() * 0.96;
      if (foe.act === 'stun' && gap() < reach() * 1.02) act(2, 'lunge');
      else if (close) act(2, Math.random() < 0.55 ? 'lunge' : Math.random() < 0.6 ? 'back' : 'parry');
      else act(2, me.to < 0.04 || Math.random() < 0.8 ? 'fwd' : 'back');
    }

    function update(dt) {
      for (const p of [1, 2]) for (const n of NAMES) if (P[p].press[n]) P[p].press[n] = Math.max(0, P[p].press[n] - dt * 5);
      sparks = Math.max(0, sparks - dt * 3);
      if (done) return;
      if (api.bot) botThink(dt);
      const a = A();
      for (const p of [1, 2]) {
        const f = P[p], o = P[p === 1 ? 2 : 1], op = p === 1 ? 2 : 1;
        f.riposte = Math.max(0, (f.riposte || 0) - dt);
        const step = U.clamp(f.to - f.pos, -dt * 0.75, dt * 0.75);
        f.pos += step; f.walk += Math.abs(step) * 90;
        // bodies cannot pass each other
        const min = a.r * 2.3 / a.len;
        if (f.pos + o.pos > 1 - min) { f.pos = 1 - min - o.pos; f.to = f.pos; }
        if (f.pos < -0.01) { done = true; api.shake(6); api.point(op, 'OFF THE PISTE!'); return; }
        if (f.act === 'idle') continue;
        f.t -= dt;
        if (f.act === 'lunge' && gap() < reach()) {
          if (o.act === 'parry') {
            f.act = 'stun'; f.t = 0.85; o.act = 'idle'; o.riposte = 1.2; sparks = 1;
            api.sfx('wall'); api.buzz(40); api.shake(7);
            const y = (py(1) + py(2)) / 2; api.burst(api.W / 2, y, '#ffd23f', 22, 1.1); api.ripple(api.W / 2, y, '#fff', a.r * 2.4);
          } else {
            done = true;
            const y = py(op); api.shake(8); api.buzz(60); api.sfx('hit'); api.burst(api.W / 2, y, TP.color(p), 26, 1.2);
            o.act = 'stun'; o.t = 9;
            api.point(p, f.riposte > 0 ? 'RIPOSTE!' : 'TOUCHÉ!');
            return;
          }
        }
        if (f.t > 0) continue;
        if (f.act === 'wind') { f.act = 'lunge'; f.t = OUT; }
        else if (f.act === 'lunge') { f.act = 'rec'; f.t = REC; }
        else if (f.act === 'parry') { f.act = 'rec'; f.t = 0.24; }
        else f.act = 'idle';
      }
    }

    function fencer(c, p) {
      const a = A(), lw = TP.lw, f = P[p], dir = p === 1 ? -1 : 1, x = px(), flip = p === 2 && api.pvp;
      const ext = f.act === 'wind' ? -0.35 * (1 - f.t / WIND) : f.act === 'lunge' ? 1 - f.t / OUT : f.act === 'rec' && f.t > 0.2 ? (f.t - 0.2) / 0.22 : done && f.act === 'idle' ? 1 : 0;
      const y = py(p) + dir * ext * a.len * 0.11;
      c.beginPath(); c.ellipse(x + 6, py(p) + a.r * 0.5, a.r * 1.05, a.r * 0.8, 0, 0, 7); c.fillStyle = 'rgba(20,10,50,.25)'; c.fill();
      TP.drawBuddy(c, x, y, a.r, TP.color(p), { walk: f.walk, flip, mood: f.act === 'stun' ? 'dizzy' : 'angry', ly: -1, sq: ext * -0.12 });
      // sword arm
      const hx = x + a.r * 0.95 * (dir < 0 ? 1 : -1), hy = y + dir * a.r * 0.2;
      let tx = x + (dir < 0 ? 1 : -1) * a.r * (0.55 - Math.max(0, ext) * 0.5), ty = hy + dir * (sword() + Math.max(0, ext) * a.len * 0.05);
      if (f.act === 'parry') { const s = Math.sin((1 - f.t / PARRY) * Math.PI); tx = hx - (dir < 0 ? 1 : -1) * a.r * (1.4 + s * 0.5); ty = hy + dir * a.r * 1.15; }
      if (f.act === 'stun' && f.t < 5) { tx = hx + (dir < 0 ? 1 : -1) * a.r * 1.4; ty = hy + dir * a.r * 0.2; }
      U.line(c, hx, hy, tx, ty, lw * 2.6, TP.INK); U.line(c, hx, hy, tx, ty, lw * 1.2, '#f4f7fb');
      U.disc(c, hx, hy, a.r * 0.27, '#ffd23f', lw * 0.8);
      U.disc(c, tx, ty, lw * 1.3, '#fff', lw * 0.6);
      if (f.act === 'parry') { c.beginPath(); c.arc(x, y, a.r * 1.55, dir < 0 ? Math.PI * 1.2 : Math.PI * 0.2, dir < 0 ? Math.PI * 1.8 : Math.PI * 0.8); c.lineWidth = lw * 2.4; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(); }
      if (f.act === 'wind') U.otext(c, '!', x - a.r * 1.3, y, a.r * 0.9, '#ffd23f', flip);
      if (f.act === 'stun' && f.t < 5) { const t = performance.now() / 200; for (let i = 0; i < 3; i++) U.disc(c, x + Math.cos(t + i * 2.1) * a.r, y + Math.sin(t + i * 2.1) * a.r * 0.4 - dir * a.r * 0.5, a.r * 0.12, '#ffd23f', 2); }
    }

    function glyph(c, name, x, y, s, dir) {
      const lw = Math.max(3, s * 0.2);
      if (name === 'fwd' || name === 'back') { const d = (name === 'fwd' ? 1 : -1) * dir; U.line(c, x - s * 0.6, y - d * s * 0.25, x, y + d * s * 0.35, lw, '#fff'); U.line(c, x, y + d * s * 0.35, x + s * 0.6, y - d * s * 0.25, lw, '#fff'); }
      else if (name === 'lunge') { U.line(c, x - s * 0.5, y - dir * s * 0.5, x + s * 0.45, y + dir * s * 0.45, lw, '#fff'); U.line(c, x - s * 0.55, y + dir * s * 0.1, x - s * 0.05, y - dir * s * 0.5, lw, '#fff'); }
      else { c.beginPath(); c.moveTo(x - s * 0.55, y - s * 0.5); c.lineTo(x + s * 0.55, y - s * 0.5); c.quadraticCurveTo(x + s * 0.55, y + s * 0.3, x, y + s * 0.65); c.quadraticCurveTo(x - s * 0.55, y + s * 0.3, x - s * 0.55, y - s * 0.5); c.lineWidth = lw * 0.8; c.strokeStyle = '#fff'; c.stroke(); }
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
      // a hall with spotlights and a crowd along the sides
      const g = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.7); g.addColorStop(0, '#5a4596'); g.addColorStop(1, '#251b45');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (!P) return;
      const a = A(), pw = Math.min(W * 0.42, 190), x0 = W / 2 - pw / 2;
      for (const e of [-1, 1]) for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) {
        const x = W / 2 + e * (pw / 2 + 36 + j * 24), y = (i + j * 0.5) / 26 * H + (done ? Math.max(0, Math.sin(t * 12 + i)) * -5 : 0);
        U.circle(c, x, y, 9, ['#7a67b5', '#8d79c9', '#66549e'][(i + j) % 3]);
      }
      U.box(c, x0 - 8, a.y2 - a.r * 1.4 + 10, pw + 16, a.len + a.r * 2.8, 12, 'rgba(0,0,0,.35)', 0);
      U.box(c, x0, a.y2 - a.r * 1.4, pw, a.len + a.r * 2.8, 10, '#d5dcef', lw * 1.3);
      for (let y = a.y2, i = 0; y < a.y1; y += a.len / 12, i++) if (i % 2) { c.fillStyle = 'rgba(80,90,140,.09)'; c.fillRect(x0 + 3, y, pw - 6, a.len / 12); }
      U.line(c, x0, H / 2, x0 + pw, H / 2, lw * 1.2, '#8a93b8', 'butt');
      for (const [y, col] of [[a.y1, TP.P1], [a.y2, TP.P2]]) { U.line(c, x0 + 4, y, x0 + pw - 4, y, lw * 2.4, col, 'butt'); }
      for (const [y, h] of [[a.y1 + 3, a.r * 1.2], [a.y2 - a.r * 1.2 - 3, a.r * 1.2]]) { c.save(); c.beginPath(); c.rect(x0 + 3, y, pw - 6, h); c.clip(); for (let x = x0 - h; x < x0 + pw; x += 18) U.line(c, x, y + h, x + h, y, 6, 'rgba(255,93,115,.35)', 'butt'); c.restore(); }
      fencer(c, 2); fencer(c, 1);
      if (sparks > 0) { c.save(); c.globalAlpha = sparks; U.otext(c, 'CLANG!', W / 2 + pw * 0.5, H / 2, 26, '#ffd23f'); c.restore(); }
      const labels = { back: 'BACK', fwd: 'STEP', parry: 'PARRY', lunge: 'LUNGE' };
      for (const p of [1, 2]) {
        if (p === 2 && api.bot) continue;
        const flip = p === 2 && api.pvp;
        NAMES.forEach((n, i) => {
          const b = btn(p, i), down = (P[p].press[n] || 0) * 5, col = n === 'lunge' ? TP.color(p) : n === 'parry' ? '#8a6fd1' : '#3d4266';
          U.box(c, b.x, b.y + 5, b.w, b.h, 16, 'rgba(0,0,0,.45)', 0);
          U.box(c, b.x, b.y + down, b.w, b.h, 16, col, lw);
          U.box(c, b.x + 8, b.y + 5 + down, b.w - 16, 7, 4, 'rgba(255,255,255,.25)', 0);
          const cx = b.x + b.w / 2, cy = b.y + b.h / 2 + down;
          c.save(); c.translate(cx, cy); if (flip) c.rotate(Math.PI);
          glyph(c, n, 0, -b.h * 0.12, b.h * 0.24, -1);
          U.text(c, labels[n], 0, b.h * 0.28, U.clamp(b.w * 0.15, 10, 14), '#fff');
          c.restore();
        });
      }
    }

    return { reset, update, draw, onDown, onKey, get _s() { return { a: P[1].pos, b: P[2].pos }; } };
  },
});
