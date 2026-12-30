/* the two players sit at the board games: they bounce on their turn, think as a bot, cheer or slump at the end */
TP.seats = function (c, api, turn, result, half, o) {
  const U = TP.util, W = api.W, H = api.H, lw = TP.lw, t = performance.now() / 1000;
  o = o || {};
  const edge = o.reserve || 58;
  for (const p of [1, 2]) {
    const inset = p === 1 ? api.inset.b : api.inset.t, gap = H / 2 - half - edge - inset;
    if (gap < 30 && !o.at) continue;
    // o.at puts them at set spots, for boards that leave room in the corners
    const r = o.at ? U.clamp(W * 0.08, 14, 40) : U.clamp(Math.min(W * 0.085, gap * 0.34), 11, 40), y = o.at ? H * o.at[1] : H / 2 + half + gap * 0.52, x = o.at ? W * (p === 1 ? o.at[0] : 1 - o.at[0]) : o.x ? W * o.x : W / 2;
    const flip = p === 2 && api.pvp, over = result !== null && result !== undefined, won = over && result === p, lost = over && result && result !== p;
    const mine = !over && turn === p, hop = won ? Math.abs(Math.sin(t * 8)) * r * 0.55 : mine ? Math.abs(Math.sin(t * 4)) * r * 0.16 : 0;
    c.save();
    if (p === 2) { c.translate(x, H - y); if (flip) c.rotate(Math.PI); } else c.translate(x, y);
    // red sits above the board facing down; in a one-player game the bot stays upright
    c.beginPath(); c.ellipse(0, r * 1.05, r * 1.15, r * 0.28, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.24)'; c.fill();
    if (mine) U.ring(c, 0, r * 0.1, r * 1.5 + Math.sin(t * 4) * 2, 3, 'rgba(255,255,255,.75)');
    TP.drawBuddy(c, 0, -hop, r, TP.color(p), { mood: lost ? 'dizzy' : 'happy', lx: mine ? Math.sin(t * 1.6) * 0.7 : 0, ly: p === 2 && !flip ? 0.8 : -0.8 });
    if (won) TP.drawCrown(c, 0, -r * 1.2 - hop, r * 0.45, lw * 0.7);
    // a mug of cocoa beside each player
    const mx = r * 2.25, my = r * 0.35, s = r * 0.5;
    if (!o.nomug && W / 2 > mx + s * 2) {
      c.beginPath(); c.ellipse(mx, my + s * 1.1, s * 1.1, s * 0.3, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.22)'; c.fill();
      c.beginPath(); c.arc(mx + s * 0.85, my + s * 0.25, s * 0.42, -1.4, 1.4); c.lineWidth = lw * 1.4; c.strokeStyle = TP.INK; c.stroke();
      U.box(c, mx - s * 0.8, my - s * 0.6, s * 1.6, s * 1.6, s * 0.35, '#f6f1e7', lw * 0.8);
      U.box(c, mx - s * 0.8, my + s * 0.05, s * 1.6, s * 0.4, 0, TP.color(p), 0);
      for (let i = 0; i < 2; i++) { const sx = mx - s * 0.3 + i * s * 0.6, k = (t * 0.6 + i * 0.5) % 1; U.line(c, sx + Math.sin((t + i) * 3) * 2, my - s * (0.9 + k), sx + Math.sin((t + i) * 3 + 1) * 2, my - s * (1.3 + k), 2.2, `rgba(255,255,255,${0.6 * (1 - k)})`); }
    }
    if (mine && api.bot && p === 2) for (let i = 0; i < 3; i++) U.circle(c, -r * 1.9 - i * 9, -r * 0.2, 3 + Math.sin(t * 6 - i) * 1.2, '#fff');
    c.restore();
  }
};
