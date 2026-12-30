TP.register({
  id: 'rps', name: 'Rock Paper Scissors', color: '#ff5d73', target: 3, realtime: false, pointDelay: 1.4,
  how: 'Pick in secret. Rock beats scissors, scissors beat paper, paper beats rock.',
  icon(c, w, h) {
    c.fillStyle = TP.P2; c.fillRect(0, 0, w, h / 2); c.fillStyle = TP.P1; c.fillRect(0, h / 2, w, h / 2);
    c.fillStyle = 'rgba(255,255,255,.12)';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, w, a, a + Math.PI / 12); c.fill(); }
    const G = TP.rpsGlyph;
    c.save(); c.translate(w * 0.28, h * 0.3); c.rotate(-0.2); G(c, 0, 0, 0, h * 0.15, 4); c.restore();
    c.save(); c.translate(w * 0.72, h * 0.32); c.rotate(0.15); G(c, 1, 0, 0, h * 0.15, 4); c.restore();
    c.save(); c.translate(w * 0.5, h * 0.7); c.rotate(-0.3); G(c, 2, 0, 0, h * 0.17, 4, TP.P1); c.restore();
  },
  create(api) {
    const U = TP.util;
    const NAMES = ['ROCK', 'PAPER', 'SCISSORS'];
    const beats = (a, b) => (a === 0 && b === 2) || (a === 2 && b === 1) || (a === 1 && b === 0);
    let pick, phase, t, history = [], fly, winner, hitDone;

    function reset() { pick = { 1: null, 2: null }; phase = 'pick'; t = 0; fly = { 1: null, 2: null }; winner = 0; hitDone = false; api.setTurn(0); }

    function botPick() {
      if (api.diff === 2 && history.length >= 3 && Math.random() < 0.6) {
        const cnt = [0, 0, 0]; history.slice(-8).forEach(h => cnt[h]++);
        return (cnt.indexOf(Math.max(...cnt)) + 1) % 3; // what beats their favourite
      }
      if (api.diff === 0 && history.length && Math.random() < 0.4) return (history[history.length - 1] + 2) % 3;
      return U.randi(0, 2);
    }

    const tokenY = s => (s === 1 ? api.H * 0.64 : api.H * 0.36);
    const big = () => Math.min(api.W * 0.19, api.H * 0.1);
    function buttons(s) {
      const W = api.W, H = api.H, r = Math.min(W * 0.13, H * 0.075);
      const y = s === 1 ? H - api.inset.b - H * 0.15 : api.inset.t + H * 0.15;
      const xs = [W * 0.2, W * 0.5, W * 0.8];
      // P2 sees the screen upside down: mirror the order so it reads left to right for them
      return [0, 1, 2].map(i => ({ i, x: s === 2 && api.pvp ? xs[2 - i] : xs[i], y, r }));
    }

    function choose(s, i) {
      if (phase !== 'pick' || pick[s] !== null) return;
      pick[s] = i; api.sfx('tap'); api.buzz(10);
      const bt = buttons(s)[i];
      fly[s] = { x: bt.x, y: bt.y, t: 0 };
      if (s === 1 && api.bot) { history.push(i); pick[2] = botPick(); }
      if (pick[1] !== null && pick[2] !== null) { phase = 'lock'; t = 0; }
    }

    function update(dt) {
      t += dt;
      for (const s of [1, 2]) if (fly[s]) fly[s].t += dt;
      if (phase === 'lock' && t > 0.45) { phase = 'shake'; t = 0; }
      else if (phase === 'shake') {
        const beat = Math.floor(t / 0.36);
        if (beat !== Math.floor((t - dt) / 0.36) && beat < 3) { api.sfx('tick'); api.buzz(8); }
        if (t > 1.08) {
          phase = 'reveal'; t = 0; api.sfx('go');
          const a = pick[1], b = pick[2];
          winner = a === b ? 0 : beats(a, b) ? 1 : 2;
        }
      } else if (phase === 'reveal') {
        if (!hitDone && t > 0.62) {
          hitDone = true;
          const y = api.H / 2;
          if (winner) { api.shake(7); api.burst(api.W / 2, y, TP.color(winner), 22, 1.2); api.burst(api.W / 2, y, '#ffd23f', 10, 0.9); api.sfx('hit'); api.buzz(30); }
          else { api.shake(3); api.burst(api.W / 2, y, '#fff', 12, 0.8); api.sfx('wall'); }
        }
        if (t > 1.5) {
          phase = 'done';
          const a = pick[1], b = pick[2];
          api.point(winner, winner ? `${NAMES[winner === 1 ? a : b]} WINS` : `${NAMES[a]} vs ${NAMES[b]}`);
        }
      }
    }

    function onDown(p) {
      if (phase !== 'pick') return;
      const s = api.bot ? 1 : p.side;
      for (const bt of buttons(s)) if (Math.abs(p.x - bt.x) < bt.r * 1.05 && Math.abs(p.y - bt.y) < bt.r * 1.25) choose(s, bt.i);
    }
    function onKey(k) {
      const m1 = { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, '1': 0, '2': 1, '3': 2 }, m2 = { a: 0, s: 1, d: 2 };
      if (k in m1) choose(1, m1[k]);
      if (k in m2) choose(api.bot ? 1 : 2, m2[k]);
    }

    // a round token in the player's colour: face down shows "?", face up shows the pick
    function token(c, s, x, y, R, flipX, faceUp, kind, rot, dim, view) {
      const lw = TP.lw, col = TP.color(s);
      c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(Math.max(0.04, flipX), 1);
      U.circle(c, 0, lw * 3.5, R, 'rgba(0,0,0,.28)');
      U.disc(c, 0, 0, R, col, lw * 1.2);
      U.disc(c, 0, 0, R * 0.84, faceUp ? '#fff' : TP.dark(s), lw * 0.7);
      if (faceUp) {
        const g = c.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R * 0.84); g.addColorStop(0, '#ffffff'); g.addColorStop(1, TP.light(s));
        U.circle(c, 0, 0, R * 0.8, g);
        c.save(); if (view) c.rotate(Math.PI); TP.rpsGlyph(c, kind, 0, 0, R * 0.5, lw * 0.8, col); c.restore();
      } else {
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; U.circle(c, Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, R * 0.05, 'rgba(255,255,255,.35)'); }
        U.otext(c, '?', 0, 0, R * 0.8, '#fff', !!view);
      }
      c.beginPath(); c.ellipse(-R * 0.35, -R * 0.55, R * 0.32, R * 0.12, -0.5, 0, 7); c.fillStyle = 'rgba(255,255,255,.4)'; c.fill();
      if (dim) { c.globalAlpha = dim * 0.55; U.circle(c, 0, 0, R * 1.02, '#1b1f2e'); }
      c.restore();
    }

    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, tt = performance.now() / 1000;
      // red top, blue bottom, with slowly turning rays
      for (const [y0, col] of [[0, TP.P2], [H / 2, TP.P1]]) {
        c.fillStyle = col; c.fillRect(0, y0, W, H / 2);
        const g = c.createLinearGradient(0, y0 === 0 ? 0 : H, 0, H / 2); g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(0, y0, W, H / 2);
      }
      c.save(); c.translate(W / 2, H / 2); c.rotate(tt * 0.05); c.fillStyle = 'rgba(255,255,255,.08)';
      for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, Math.max(W, H), 0, Math.PI / 14); c.fill(); }
      c.restore();
      U.line(c, 0, H / 2, W, H / 2, lw * 1.2, TP.INK, 'butt');
      if (!pick) return;
      const B = big();
      for (const s of [1, 2]) {
        const flip = s === 2 && api.pvp, isBot = s === 2 && api.bot, dir = s === 1 ? 1 : -1;
        const ty = tokenY(s);
        // the contender: big in the middle while choosing, at the side once a card is in play
        {
          const out = phase === 'reveal' || phase === 'done' ? t > 0.62 : false, won = out && winner === s, lost = out && winner && winner !== s;
          const choosing = phase === 'pick' && pick[s] === null && !isBot;
          const br = choosing ? B * 0.72 : B * 0.46, bx = choosing ? W / 2 : W * 0.15, by = choosing ? ty - dir * B * 0.3 : ty + dir * B * 0.75;
          const hop = won ? Math.abs(Math.sin(tt * 9)) * br * 0.45 : phase === 'shake' ? Math.sin((t % 0.36) / 0.36 * Math.PI) * br * 0.25 : 0;
          c.save(); c.translate(bx, by); if (flip) c.rotate(Math.PI);
          c.beginPath(); c.ellipse(0, br * 1.02, br * 0.9, br * 0.24, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill();
          TP.drawBuddy(c, 0, -hop, br, TP.light(s), { mood: lost ? 'dizzy' : won ? 'happy' : phase === 'shake' ? 'angry' : 'happy', lx: choosing ? Math.sin(tt * 1.7 + s) * 0.8 : 0.5, ly: choosing ? 0.7 : -0.3 });
          if (won) TP.drawCrown(c, 0, -br * 1.25 - hop, br * 0.4, lw * 0.8);
          c.restore();
        }
        // the three choices
        if (phase === 'pick' && pick[s] === null && !isBot) {
          buttons(s).forEach((bt, n) => {
            const pop = U.back(U.clamp(t * 4 - n * 0.3, 0, 1)), bob = Math.sin(tt * 3 + n) * 2;
            const bw = bt.r * 1.9, bh = bt.r * 2.25;
            c.save(); c.translate(bt.x, bt.y + bob); c.scale(Math.max(0.01, pop), Math.max(0.01, pop)); if (flip) c.rotate(Math.PI);
            U.box(c, -bw / 2, -bh / 2 + lw * 3, bw, bh, bt.r * 0.4, 'rgba(0,0,0,.28)', 0);
            U.box(c, -bw / 2, -bh / 2, bw, bh, bt.r * 0.4, '#fff', 0);
            c.save(); U.rr(c, -bw / 2, -bh / 2, bw, bh, bt.r * 0.4); c.clip();
            const g = c.createLinearGradient(0, -bh / 2, 0, bh / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, TP.light(s));
            c.fillStyle = g; c.fillRect(-bw / 2, -bh / 2, bw, bh);
            c.fillStyle = TP.color(s); c.fillRect(-bw / 2, bh * 0.24, bw, bh * 0.3);
            c.restore();
            TP.rpsGlyph(c, bt.i, 0, -bh * 0.12, bt.r * 0.55, lw * 0.8, TP.color(s));
            c.beginPath(); U.rr(c, -bw / 2, -bh / 2, bw, bh, bt.r * 0.4); c.lineWidth = lw; c.strokeStyle = TP.INK; c.stroke();
            U.text(c, NAMES[bt.i], 0, bh * 0.37, U.clamp(bt.r * 0.26, 9, 13), '#fff');
            c.restore();
          });
          U.otext(c, 'CHOOSE!', W / 2, ty + dir * B * 0.82, B * 0.4, '#fff', flip);
          continue;
        }
        // token: the chosen card flies into place, then bounces, flips and clashes
        let x = W / 2, y = ty, flipX = 1, faceUp = false, rot = 0, dim = 0, sc = 1;
        const f = fly[s];
        if (f && (phase === 'pick' || phase === 'lock')) {
          const k = U.ease(U.clamp(f.t / 0.32, 0, 1));
          x = U.lerp(f.x, W / 2, k); y = U.lerp(f.y, ty, k); sc = U.lerp(0.55, 1, k); rot = (1 - k) * dir * 0.8;
        } else if (!f && phase !== 'shake' && phase !== 'reveal' && phase !== 'done') {
          // the bot waits with a covered token
          y = ty + Math.sin(tt * 4) * 4;
        }
        if (phase === 'shake') {
          const b = (t % 0.36) / 0.36, hop = Math.sin(b * Math.PI);
          y = ty + dir * hop * B * 0.55;
          const land = b < 0.15 ? 1 - b / 0.15 : 0;
          c.save(); c.translate(x, y); c.scale(1 + land * 0.18, 1 - land * 0.15); c.translate(-x, -y);
          token(c, s, x, y, B, 1, false, 0, 0, 0, flip);
          c.restore();
          continue;
        }
        if (phase === 'reveal' || phase === 'done') {
          const ft = U.clamp(t / 0.3, 0, 1);
          flipX = Math.abs(Math.cos(ft * Math.PI)); faceUp = ft > 0.5;
          const mid = H / 2 + dir * B * 1.02;
          if (t > 0.38) {
            const k = U.clamp((t - 0.38) / 0.24, 0, 1), e = k * k;
            y = U.lerp(ty, mid, e);
            if (t > 0.62) {
              const r = U.clamp((t - 0.62) / 0.5, 0, 1), back = U.ease(r);
              if (winner === s) y = U.lerp(mid, ty - dir * B * 0.1, back);
              else if (winner === 0) y = U.lerp(mid, ty, back);
              else { y = U.lerp(mid, ty + dir * B * 0.6, back); rot = dir * back * 0.6; dim = back; sc = 1 - back * 0.15; }
            }
          }
          if (winner === s && t > 0.62) {
            const pulse = 1 + Math.sin(tt * 10) * 0.04, k = U.back(U.clamp((t - 0.62) * 4, 0, 1));
            U.ring(c, x, y, B * 1.22 * pulse * k, lw * 2.2, '#ffd23f');
          }
        }
        c.save(); c.translate(x, y); c.scale(sc, sc); c.translate(-x, -y);
        token(c, s, x, y, B, flipX, faceUp, pick[s] === null ? 0 : pick[s], rot, dim, flip);
        c.restore();
        if (phase === 'pick' || phase === 'lock') {
          const lab = isBot ? 'BOT IS READY' : 'LOCKED IN';
          U.pill(c, lab, W / 2, ty + (flip ? -1 : 1) * B * 1.45, U.clamp(B * 0.18, 11, 15), TP.INK, '#fff', flip);
        }
        if ((phase === 'reveal' || phase === 'done') && t > 0.3) {
          const k = U.back(U.clamp((t - 0.3) * 4, 0, 1)), fl = flip;
          c.save(); c.globalAlpha = winner && winner !== s ? 0.6 : 1;
          U.pill(c, NAMES[pick[s]], W / 2, ty + (s === 1 ? 1 : -1) * B * 1.5, U.clamp(B * 0.2, 11, 16) * k, TP.INK, '#fff', fl);
          c.restore();
        }
      }
      if (phase === 'shake') {
        const wi = Math.min(2, Math.floor(t / 0.36)), k = U.back(U.clamp((t % 0.36) / 0.12, 0, 1));
        const fs = U.clamp(W * 0.07, 22, 34) * k;
        U.otext(c, NAMES[wi] + '…', W / 2, H / 2, fs, '#fff');
      }
    }

    return { reset, update, draw, onDown, onKey };
  },
});

/* shared icons: 0 rock, 1 paper, 2 scissors, centred at x,y, size s; accent colours the scissor handles */
TP.rpsGlyph = function (c, kind, x, y, s, lw, accent) {
  const U = TP.util, INK = TP.INK;
  lw = lw || Math.max(2, s * 0.1); accent = accent || TP.P2;
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineCap = 'round';
  if (kind === 0) {
    // faceted grey rock
    const P = [[-0.95, 0.35], [-0.78, -0.3], [-0.35, -0.72], [0.2, -0.82], [0.7, -0.52], [0.98, 0.02], [0.82, 0.55], [0.25, 0.82], [-0.5, 0.78]];
    const path = () => { c.beginPath(); P.forEach(([px, py], i) => (i ? c.lineTo(px * s, py * s) : c.moveTo(px * s, py * s))); c.closePath(); };
    path(); const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, '#d3d8e4'); g.addColorStop(1, '#7a8299'); c.fillStyle = g; c.fill();
    c.save(); path(); c.clip();
    c.beginPath(); c.moveTo(-0.78 * s, -0.3 * s); c.lineTo(-0.35 * s, -0.72 * s); c.lineTo(0.2 * s, -0.82 * s); c.lineTo(0.05 * s, -0.2 * s); c.lineTo(-0.45 * s, 0); c.closePath(); c.fillStyle = 'rgba(255,255,255,.38)'; c.fill();
    c.beginPath(); c.moveTo(0.05 * s, -0.2 * s); c.lineTo(0.7 * s, -0.52 * s); c.lineTo(0.98 * s, 0.02); c.lineTo(0.4 * s, 0.25 * s); c.closePath(); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill();
    c.beginPath(); c.moveTo(-0.45 * s, 0); c.lineTo(0.4 * s, 0.25 * s); c.lineTo(0.82 * s, 0.55 * s); c.lineTo(0.25 * s, 0.82 * s); c.lineTo(-0.5 * s, 0.78 * s); c.lineTo(-0.95 * s, 0.35 * s); c.closePath(); c.fillStyle = 'rgba(30,35,55,.22)'; c.fill();
    c.restore();
    path(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
    c.lineWidth = lw * 0.5; c.strokeStyle = 'rgba(27,31,46,.45)';
    c.beginPath(); c.moveTo(-0.45 * s, 0); c.lineTo(0.05 * s, -0.2 * s); c.lineTo(0.4 * s, 0.25 * s); c.stroke();
    c.beginPath(); c.moveTo(0.3 * s, 0.45 * s); c.lineTo(0.45 * s, 0.62 * s); c.stroke();
    U.circle(c, -0.42 * s, -0.42 * s, s * 0.08, 'rgba(255,255,255,.75)');
  } else if (kind === 1) {
    // sheet of ruled paper with a folded corner
    c.rotate(-0.12);
    const w = s * 1.36, h = s * 1.72, x0 = -w / 2, y0 = -h / 2, fold = s * 0.4;
    const path = () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + w - fold, y0); c.lineTo(x0 + w, y0 + fold); c.lineTo(x0 + w, y0 + h); c.lineTo(x0, y0 + h); c.closePath(); };
    path(); c.fillStyle = '#fff'; c.fill();
    c.save(); path(); c.clip();
    for (let i = 0; i < 5; i++) U.line(c, x0, y0 + h * (0.28 + i * 0.15), x0 + w, y0 + h * (0.28 + i * 0.15), Math.max(1, lw * 0.45), '#9ec5ff', 'butt');
    U.line(c, x0 + w * 0.2, y0, x0 + w * 0.2, y0 + h, Math.max(1, lw * 0.45), '#ff9aa8', 'butt');
    const sh = c.createLinearGradient(0, y0 + h * 0.6, 0, y0 + h); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(60,70,110,.14)'); c.fillStyle = sh; c.fillRect(x0, y0, w, h);
    c.restore();
    path(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.moveTo(x0 + w - fold, y0); c.lineTo(x0 + w - fold, y0 + fold); c.lineTo(x0 + w, y0 + fold); c.closePath(); U.ink(c, '#dfe6f2', lw * 0.8);
  } else {
    // open steel scissors with coloured handles
    for (const e of [-1, 1]) {
      c.save(); c.rotate(e * 0.32);
      c.beginPath(); c.moveTo(-s * 0.1, s * 0.05); c.quadraticCurveTo(-s * 0.14, -s * 0.6, 0, -s * 1.02); c.quadraticCurveTo(s * 0.12, -s * 0.55, s * 0.1, s * 0.05); c.closePath();
      const g = c.createLinearGradient(-s * 0.1, 0, s * 0.1, 0); g.addColorStop(0, '#f4f7fc'); g.addColorStop(1, '#a9b3c7');
      U.ink(c, g, lw * 0.85);
      U.line(c, -s * 0.025, -s * 0.15, -s * 0.03, -s * 0.8, Math.max(1, lw * 0.35), 'rgba(255,255,255,.95)');
      c.restore();
    }
    for (const e of [-1, 1]) {
      c.save(); c.rotate(e * 0.32);
      const hx = -e * s * 0.05, hy = s * 0.6;
      U.line(c, 0, s * 0.05, hx, hy - s * 0.3, s * 0.13 + lw * 1.4, INK);
      U.line(c, 0, s * 0.05, hx, hy - s * 0.3, s * 0.13, accent);
      c.beginPath(); c.ellipse(hx, hy, s * 0.25, s * 0.32, -e * 0.2, 0, 7);
      c.lineWidth = s * 0.17 + lw * 1.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = s * 0.17; c.strokeStyle = accent; c.stroke();
      c.beginPath(); c.ellipse(hx, hy, s * 0.25, s * 0.32, -e * 0.2, Math.PI * 1.05, Math.PI * 1.45); c.lineWidth = s * 0.05; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
      c.restore();
    }
    U.disc(c, 0, 0, s * 0.11, '#dfe6f2', lw * 0.7);
    U.circle(c, 0, 0, s * 0.04, INK);
  }
  c.restore();
};
