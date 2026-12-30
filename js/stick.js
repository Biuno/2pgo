/* floating stick under the finger, or keys: shared by the newer games */
TP.stick = function (api, onTap) {
  const U = TP.util;
  let ctrl = {};
  return {
    reset() { ctrl = {}; },
    onDown(p) { const s = api.bot ? 1 : p.side; ctrl[p.id] = { s, bx: p.x, by: p.y, x: p.x, y: p.y, t: performance.now(), moved: 0 }; },
    onMove(p) { const k = ctrl[p.id]; if (k) { k.x = p.x; k.y = p.y; k.moved = Math.max(k.moved, Math.hypot(p.x - k.bx, p.y - k.by)); } },
    onUp(p) { const k = ctrl[p.id]; if (k && onTap && k.moved < 12 && performance.now() - k.t < 250) onTap(k.s); delete ctrl[p.id]; },
    input(s) {
      for (const k of Object.values(ctrl)) if (k.s === s) {
        const dx = k.x - k.bx, dy = k.y - k.by, len = Math.hypot(dx, dy), max = 55;
        if (len > max) { k.bx = k.x - dx / len * max; k.by = k.y - dy / len * max; }
        if (len > 8) return { x: dx / len, y: dy / len, th: U.clamp(len / 40, 0, 1) };
      }
      const K = api.keys, set = s === 1 ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['w', 's', 'a', 'd'];
      const dx = (K.has(set[3]) ? 1 : 0) - (K.has(set[2]) ? 1 : 0), dy = (K.has(set[1]) ? 1 : 0) - (K.has(set[0]) ? 1 : 0), l = Math.hypot(dx, dy);
      return l ? { x: dx / l, y: dy / l, th: 1 } : null;
    },
    draw(c) { for (const k of Object.values(ctrl)) if (k.moved > 8) { c.save(); c.globalAlpha = 0.45; U.ring(c, k.bx, k.by, 55, 3, '#fff'); U.circle(c, k.x, k.y, 20, TP.color(k.s)); c.restore(); } },
  };
};
/* "how to play" pill for both players during the first seconds */
TP.tip = function (c, api, text, y = 0.66) {
  const U = TP.util, W = api.W, H = api.H;
  U.pill(c, text, W / 2, H * y, 12, TP.INK, '#fff', false, W * 0.92);
  if (api.pvp) U.pill(c, text, W / 2, H * (1 - y), 12, TP.INK, '#fff', true, W * 0.92);
};
