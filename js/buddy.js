/* the round 2pGO buddy, shared by the newer games */
TP.drawBuddy = function (c, x, y, r, col, o = {}) {
  const U = TP.util, INK = TP.INK, lw = o.lw || TP.lw;
  const lx = o.lx || 0, ly = o.ly || 0, sq = o.sq || 0;
  c.save(); c.translate(x, y);
  if (o.flip) c.rotate(Math.PI);
  if (o.rot) c.rotate(o.rot);
  c.scale(1 + sq, 1 - sq);
  // feet
  for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * r * 0.45, r * 0.82 + Math.sin((o.walk || 0) + (e > 0 ? Math.PI : 0)) * r * 0.1, r * 0.3, r * 0.2, 0, 0, 7); U.ink(c, '#2b2f45', lw * 0.6); }
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, '#fff'); g.addColorStop(0.22, col); g.addColorStop(1, col);
  U.disc(c, 0, 0, r, g, lw);
  c.beginPath(); c.ellipse(0, r * 0.45, r * 0.55, r * 0.35, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
  for (const e of [-1, 1]) {
    const ex = e * r * 0.34, ey = -r * 0.14;
    if (o.mood === 'dizzy') {
      U.disc(c, ex, ey, r * 0.24, '#fff', lw * 0.6);
      U.line(c, ex - r * 0.1, ey - r * 0.1, ex + r * 0.1, ey + r * 0.1, lw * 0.7, INK); U.line(c, ex + r * 0.1, ey - r * 0.1, ex - r * 0.1, ey + r * 0.1, lw * 0.7, INK);
    } else {
      U.disc(c, ex, ey, r * 0.25, '#fff', lw * 0.6);
      U.circle(c, ex + lx * r * 0.09, ey + ly * r * 0.09, r * 0.13, INK);
      U.circle(c, ex + lx * r * 0.09 - r * 0.04, ey + ly * r * 0.09 - r * 0.05, r * 0.045, '#fff');
      if (o.mood === 'angry') U.line(c, ex - e * r * 0.22, ey - r * 0.22, ex + e * r * 0.2, ey - r * 0.38, lw, INK);
    }
  }
  if (o.mood === 'happy') { c.beginPath(); c.arc(0, r * 0.2, r * 0.26, 0, Math.PI); c.closePath(); U.ink(c, '#7a2638', lw * 0.6); }
  else if (o.mood === 'dizzy') U.disc(c, 0, r * 0.34, r * 0.13, '#7a2638', lw * 0.6);
  else { c.beginPath(); c.arc(0, r * 0.18, r * 0.2, 0.2 * Math.PI, 0.8 * Math.PI); c.lineWidth = lw * 0.8; c.lineCap = 'round'; c.strokeStyle = INK; c.stroke(); }
  c.restore();
};
