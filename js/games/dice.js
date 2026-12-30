TP.register({
  id: 'dice', name: 'Dice Duel', color: '#2fb37a', target: 2, realtime: false, pointDelay: 1.6,
  how: 'Roll as often as you dare, then bank. Any 1 wipes your turn. Doubles count double. First to 60.',
  icon(c, w, h) {
    c.fillStyle = '#1f8a5c'; c.fillRect(0, 0, w, h);
    TP.drawDie(c, w * 0.36, h * 0.44, w * 0.28, 5, -0.25, 5);
    TP.drawDie(c, w * 0.64, h * 0.58, w * 0.28, 3, 0.2, 5);
  },
  create(api) {
    const U = TP.util, GOAL = 60;
    let bank, turnTot, turn, dice, rolling, bust, phase, botT, endT, winner, msg, hist;

    function reset() {
      bank = { 1: 0, 2: 0 }; turnTot = 0; endT = 0; winner = 0; msg = null; hist = [];
      turn = api.round % 2 === 0 ? 1 : 2;
      dice = [mk(3), mk(4)]; rolling = 0; phase = 'turn'; botT = 1;
      api.setTurn(turn);
    }
    function mk(v) { return { v, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, show: v }; }

    function roll() {
      if (phase !== 'turn' || rolling) return;
      rolling = 0.75; api.sfx('dash'); api.buzz(10);
      const g = geo();
      for (const d of dice) {
        d.v = U.randi(1, 6);
        d.x = U.rand(-1, 1) * g.s * 0.5; d.y = (turn === 1 ? 1 : -1) * g.s * 1.6;
        d.vx = U.rand(-1, 1) * g.s * 2; d.vy = -(turn === 1 ? 1 : -1) * g.s * U.rand(5, 7); d.va = U.rand(-14, 14);
      }
    }
    function landed() {
      const [a, b] = [dice[0].v, dice[1].v], g = geo();
      if (a === 1 || b === 1) {
        bust = 1; msg = { text: turnTot ? `BUST! −${turnTot}` : 'BUST!', t: 0, col: '#ff4d5e' };
        turnTot = 0; api.sfx('bad'); api.shake(7); api.buzz([40, 30, 40]);
        phase = 'pass'; passT = 1.1;
      } else {
        const add = a === b ? (a + b) * 2 : a + b;
        turnTot += add;
        msg = { text: a === b ? `DOUBLE! +${add}` : `+${add}`, t: 0, col: a === b ? '#ffd23f' : '#fff' };
        api.sfx(a === b ? 'score' : 'place');
        if (a === b) api.burst(g.cx, g.cy, '#ffd23f', 16, 1);
        if (bank[turn] + turnTot >= GOAL) { doBank(); }
      }
    }
    let passT = 0;
    function doBank() {
      if (phase !== 'turn' || rolling || !turnTot) return;
      bank[turn] += turnTot; hist.push({ p: turn, n: turnTot });
      const g = geo();
      api.ripple(g.cx, turn === 1 ? g.H * 0.8 : g.H * 0.2, TP.color(turn), g.s * 2); api.sfx('score'); api.buzz(14);
      msg = { text: `BANKED ${turnTot}`, t: 0, col: TP.color(turn) };
      turnTot = 0;
      if (bank[turn] >= GOAL) { winner = turn; endT = 1.4; phase = 'end'; api.setTurn(0); api.burst(g.cx, g.cy, TP.color(turn), 30, 1.4); return; }
      phase = 'pass'; passT = 0.8;
    }

    function botWants() {
      const me = bank[2], op = bank[1], t = turnTot;
      if (me + t >= GOAL) return false;
      if (api.diff === 0) return t < hold0;
      if (api.diff === 1) return t < 18;
      // hard: race-aware thresholds
      if (op >= GOAL - 12) return true; // they are about to win: keep going
      const behind = op - (me + t);
      const th = behind > 20 ? 26 : behind > 8 ? 21 : (GOAL - me) <= 20 ? Math.min(GOAL - me, 22) : 18;
      return t < th;
    }
    let hold0 = 12;

    const geo = () => { const W = api.W, H = api.H, s = Math.min(W * 0.16, H * 0.08, 72); return { W, H, s, cx: W / 2, cy: H / 2 }; };
    function btns(p) {
      const g = geo(), bw = Math.min(g.W * 0.4, 190), bh = Math.min(g.H * 0.075, 64), y = g.H - api.inset.b - bh * 1.9;
      const roll = { x: g.W / 2 - bw - 6, y, w: bw, h: bh }, bnk = { x: g.W / 2 + 6, y, w: bw, h: bh };
      return { roll, bank: bnk };
    }
    function local(p, x, y) { return p === 2 && api.pvp ? [api.W - x, api.H - y] : [x, y]; }

    function update(dt) {
      if (msg) msg.t += dt;
      bust = Math.max(0, (bust || 0) - dt * 1.5);
      if (rolling) {
        rolling -= dt;
        const g = geo();
        for (const d of dice) {
          d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt;
          const f = Math.exp(-5 * dt); d.vx *= f; d.vy *= f; d.va *= f;
          if (Math.random() < 0.5) d.show = U.randi(1, 6);
        }
        // keep the dice apart
        const [a, b] = dice, dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy);
        if (dd < g.s * 1.25) { const k = (g.s * 1.25 - dd) / 2 / (dd || 1); a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
        if (rolling <= 0) {
          rolling = 0;
          for (const d of dice) { d.show = d.v; d.vx = d.vy = 0; d.va = 0; d.land = 1; }
          const dx2 = dice[1].x - dice[0].x; if (Math.abs(dx2) < g.s * 1.3) { dice[0].x -= g.s * 0.35; dice[1].x += g.s * 0.35; }
          api.sfx('wall'); api.shake(2); landed();
        }
      }
      for (const d of dice) { d.land = Math.max(0, (d.land || 0) - dt * 4); d.x = U.lerp(d.x, U.clamp(d.x, -api.W * 0.3, api.W * 0.3), 0.2); d.y = U.lerp(d.y, U.clamp(d.y, -geo().s * 1.2, geo().s * 1.2), rolling ? 0.05 : 0.15); }
      if (phase === 'pass') { passT -= dt; if (passT <= 0) { turn = turn === 1 ? 2 : 1; phase = 'turn'; api.setTurn(turn); botT = U.rand(0.7, 1.1); hold0 = U.randi(4, 11); } }
      if (phase === 'end') { endT -= dt; if (endT <= 0) { phase = 'over'; api.point(winner, `${bank[1]} : ${bank[2]}`); } return; }
      if (phase === 'turn' && api.bot && turn === 2 && !rolling) {
        botT -= dt;
        if (botT <= 0) { botT = U.rand(0.55, 0.85); if (botWants()) roll(); else doBank(); }
      }
    }

    function onDown(p) {
      if (phase !== 'turn' || rolling || (api.bot && turn === 2)) return;
      if (api.pvp && p.side !== turn) return;
      const [x, y] = local(turn, p.x, p.y), b = btns(turn);
      const inR = r => x >= r.x && x <= r.x + r.w && y >= r.y - 8 && y <= r.y + r.h + 8;
      if (inR(b.roll)) roll(); else if (inR(b.bank)) doBank();
    }
    function onKey(k) { if (api.pvp && turn === 2) return; if (k === ' ' || k === 'r') roll(); if (k === 'Enter' || k === 'b') doBank(); }

    function sideUI(c, p) {
      const g = geo(), W = g.W, H = g.H, lw = TP.lw, fs = U.clamp(W * 0.04, 12, 16);
      const mine = turn === p && phase === 'turn', b = btns(p), canBank = mine && turnTot > 0 && !rolling;
      const show = !(p === 2 && api.bot);
      // progress bar to 60 (the bot's sits at the top edge)
      const by = show ? b.roll.y - fs * 3.4 : api.inset.t + fs * 3.6, bw = W * 0.8, bx = (W - bw) / 2;
      U.box(c, bx, by, bw, fs * 1.4, fs * 0.7, 'rgba(0,0,0,.25)', 0);
      const k1 = Math.min(1, bank[p] / GOAL), k2 = Math.min(1, (bank[p] + (turn === p ? turnTot : 0)) / GOAL);
      if (k2 > k1) U.box(c, bx, by, bw * k2, fs * 1.4, fs * 0.7, TP.color(p) + '66', 0);
      if (k1 > 0) U.box(c, bx, by, Math.max(fs * 1.4, bw * k1), fs * 1.4, fs * 0.7, TP.color(p), lw * 0.6);
      U.text(c, `${bank[p]}${turn === p && turnTot ? ` + ${turnTot}` : ''} / ${GOAL}`, W / 2, by + fs * 0.72, fs * 0.85, '#fff');
      if (!show) { if (turn === p && phase === 'turn') U.text(c, 'BOT IS ROLLING…', W / 2, by + fs * 2.6, fs * 0.9, 'rgba(255,255,255,.7)'); return; }
      const btn = (r, label, col, on) => {
        c.save(); c.globalAlpha = on ? 1 : 0.35;
        U.box(c, r.x, r.y + lw * 1.6, r.w, r.h, r.h * 0.32, 'rgba(0,0,0,.3)', 0);
        U.box(c, r.x, r.y, r.w, r.h, r.h * 0.32, col, lw);
        U.box(c, r.x + r.h * 0.2, r.y + r.h * 0.12, r.w - r.h * 0.4, r.h * 0.18, r.h * 0.09, 'rgba(255,255,255,.35)', 0);
        U.text(c, label, r.x + r.w / 2, r.y + r.h / 2 + 1, Math.min(r.h * 0.38, 22), '#fff');
        c.restore();
      };
      btn(b.roll, 'ROLL', TP.color(p), mine && !rolling);
      btn(b.bank, turnTot && turn === p ? `BANK ${turnTot}` : 'BANK', '#2fb37a', canBank);
    }

    function draw(c) {
      const g = geo(), W = g.W, H = g.H, lw = TP.lw;
      // felt table
      const bg = c.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, H * 0.7); bg.addColorStop(0, '#2fb37a'); bg.addColorStop(1, '#16613f');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      U.halves(c, W, H, 0.08);
      c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 1;
      for (let i = -H; i < W + H; i += 14) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i - H, H); c.stroke(); }
      if (!dice) return;
      // tray
      U.box(c, W * 0.06, g.cy - g.s * 2.2, W * 0.88, g.s * 4.4, g.s * 0.8, 'rgba(0,0,0,.18)', 0);
      c.setLineDash([2, 10]); U.box(c, W * 0.06, g.cy - g.s * 2.2, W * 0.88, g.s * 4.4, g.s * 0.8, 'rgba(0,0,0,0)', 0); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.25)'; c.stroke(); c.setLineDash([]);
      if (bust) { c.fillStyle = `rgba(255,77,94,${bust * 0.25})`; c.fillRect(0, 0, W, H); }
      for (const d of dice) {
        const sc = 1 + (rolling ? 0.15 + Math.sin(rolling * 20) * 0.05 : 0) + (d.land || 0) * 0.12;
        c.save(); c.translate(g.cx + d.x, g.cy + d.y); c.scale(sc, sc);
        TP.drawDie(c, 0, 0, g.s, d.show, d.a, lw, !rolling && (d.v === 1) && phase !== 'turn');
        c.restore();
      }
      sideUI(c, 1);
      c.save(); if (api.pvp) { c.translate(W, H); c.rotate(Math.PI); } sideUI(c, 2); c.restore();
      if (msg && msg.t < 1.3) {
        const k = U.back(Math.min(1, msg.t * 4));
        c.save(); c.globalAlpha = U.clamp((1.3 - msg.t) * 3, 0, 1);
        const fl = api.pvp && turn === 2;
        U.otext(c, msg.text, W / 2, turn === 1 ? g.cy + g.s * 1.75 : g.cy - g.s * 1.75, g.s * 0.55 * k, msg.col, fl);
        c.restore();
      }
      if (api.round === 0 && phase === 'turn' && !hist.length && !turnTot && !(api.bot && turn === 2)) {
        const fl = api.pvp && turn === 2;
        U.pill(c, 'ANY 1 = BUST · DOUBLES ×2', W / 2, fl ? g.cy - g.s * 1.6 : g.cy + g.s * 1.6, U.clamp(W * 0.034, 11, 14), 'rgba(0,0,0,.45)', '#fff', fl);
      }
    }

    return { reset, update, draw(c) { draw(c); TP.seats(c, api, turn, winner || null, geo().s * 2.25, { reserve: api.H * 0.12 + 34, x: 0.17 }); }, onDown, onKey };
  },
});

TP.drawDie = function (c, x, y, s, v, a, lw, red) {
  const U = TP.util;
  c.save(); c.translate(x, y); c.rotate(a);
  U.box(c, -s / 2, -s / 2 + lw * 1.8, s, s, s * 0.22, 'rgba(0,0,0,.3)', 0);
  U.box(c, -s / 2, -s / 2, s, s, s * 0.22, red ? '#ffe0e4' : '#fffdf6', lw);
  U.box(c, -s / 2 + s * 0.08, -s / 2 + s * 0.06, s * 0.84, s * 0.14, s * 0.07, 'rgba(255,255,255,.9)', 0);
  const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  for (const [px, py] of P[v] || []) U.circle(c, px * s * 0.26, py * s * 0.26, s * (v === 1 ? 0.13 : 0.09), v === 1 ? '#ff4d5e' : TP.INK);
  c.restore();
};
