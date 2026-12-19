/* 2pGO – a small rigid-body engine for convex polygons (stacking games).
   Separating-axis contacts with clipping, sequential impulses, friction and warm starting. */
(function () {
  const cross = (ax, ay, bx, by) => ax * by - ay * bx;

  function makeShape(verts) {
    // move to centroid, compute area moment, outward normals
    let A = 0, cx = 0, cy = 0;
    for (let i = 0; i < verts.length; i++) {
      const [x1, y1] = verts[i], [x2, y2] = verts[(i + 1) % verts.length], k = cross(x1, y1, x2, y2);
      A += k; cx += (x1 + x2) * k; cy += (y1 + y2) * k;
    }
    A /= 2; cx /= 6 * A; cy /= 6 * A;
    const v = verts.map(([x, y]) => [x - cx, y - cy]);
    let I = 0;
    for (let i = 0; i < v.length; i++) {
      const [x1, y1] = v[i], [x2, y2] = v[(i + 1) % v.length], k = Math.abs(cross(x1, y1, x2, y2));
      I += k * (x1 * x1 + x1 * x2 + x2 * x2 + y1 * y1 + y1 * y2 + y2 * y2);
    }
    I /= 12;
    const n = v.map((p, i) => {
      const q = v[(i + 1) % v.length], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey);
      let nx = ey / l, ny = -ex / l;
      if (nx * (p[0] + q[0]) + ny * (p[1] + q[1]) < 0) { nx = -nx; ny = -ny; }
      return [nx, ny];
    });
    let r = 0; for (const p of v) r = Math.max(r, Math.hypot(p[0], p[1]));
    return { v, n, area: Math.abs(A), I: Math.abs(I), r };
  }

  let nextId = 1;
  class Body {
    constructor(shape, x, y, a, density) {
      this.id = nextId++; this.shape = shape; this.x = x; this.y = y; this.a = a || 0;
      this.vx = 0; this.vy = 0; this.w = 0;
      const m = density ? shape.area * density : 0;
      this.invM = m ? 1 / m : 0; this.invI = m ? 1 / (shape.I * density) : 0;
      this.mu = 0.7; this.wv = []; this.wn = [];
    }
    update() {
      const c = Math.cos(this.a), s = Math.sin(this.a), sh = this.shape;
      this.wv = sh.v.map(([x, y]) => [this.x + x * c - y * s, this.y + x * s + y * c]);
      this.wn = sh.n.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    }
  }

  function maxSep(A, B) {
    let best = -Infinity, idx = 0;
    for (let i = 0; i < A.wv.length; i++) {
      const [nx, ny] = A.wn[i], [px, py] = A.wv[i];
      let m = Infinity;
      for (const [qx, qy] of B.wv) { const d = nx * (qx - px) + ny * (qy - py); if (d < m) m = d; }
      if (m > best) { best = m; idx = i; }
    }
    return [best, idx];
  }

  function collide(A, B, out) {
    if (Math.hypot(A.x - B.x, A.y - B.y) > A.shape.r + B.shape.r) return;
    const [sa, ia] = maxSep(A, B); if (sa > 0) return;
    const [sb, ib] = maxSep(B, A); if (sb > 0) return;
    let ref = A, inc = B, ri = ia, flip = false;
    if (sb > sa * 0.98 + 0.05) { ref = B; inc = A; ri = ib; flip = true; }
    const n = ref.wn[ri], v1 = ref.wv[ri], v2 = ref.wv[(ri + 1) % ref.wv.length];
    let ji = 0, md = Infinity;
    for (let j = 0; j < inc.wn.length; j++) { const d = inc.wn[j][0] * n[0] + inc.wn[j][1] * n[1]; if (d < md) { md = d; ji = j; } }
    let pts = [inc.wv[ji], inc.wv[(ji + 1) % inc.wv.length]];
    const tx = v2[0] - v1[0], ty = v2[1] - v1[1], tl = Math.hypot(tx, ty), ux = tx / tl, uy = ty / tl;
    const clip = (ps, ox, oy, sign, off) => {
      const o = [];
      const d0 = sign * (ux * ps[0][0] + uy * ps[0][1]) - off, d1 = sign * (ux * ps[1][0] + uy * ps[1][1]) - off;
      if (d0 >= 0) o.push(ps[0]); if (d1 >= 0) o.push(ps[1]);
      if (d0 * d1 < 0) { const k = d0 / (d0 - d1); o.push([ps[0][0] + (ps[1][0] - ps[0][0]) * k, ps[0][1] + (ps[1][1] - ps[0][1]) * k]); }
      return o;
    };
    pts = clip(pts, 0, 0, 1, ux * v1[0] + uy * v1[1]); if (pts.length < 2) return;
    pts = clip(pts, 0, 0, -1, -(ux * v2[0] + uy * v2[1])); if (pts.length < 2) return;
    let k = 0;
    for (const p of pts) {
      const sep = n[0] * (p[0] - v1[0]) + n[1] * (p[1] - v1[1]);
      if (sep <= 0.5) {
        const nx = flip ? -n[0] : n[0], ny = flip ? -n[1] : n[1];
        out.push({ A, B, nx, ny, px: p[0], py: p[1], depth: -sep, key: `${A.id}:${B.id}:${flip ? 1 : 0}:${ri}:${ji}:${k++}`, Pn: 0, Pt: 0 });
      }
    }
  }

  class World {
    constructor(g) { this.g = g; this.bodies = []; this.prev = new Map(); this.iters = 12; }
    add(b) { this.bodies.push(b); b.update(); return b; }
    remove(b) { this.bodies = this.bodies.filter(o => o !== b); }
    step(dt, sub = 4) { const h = dt / sub; for (let i = 0; i < sub; i++) this.substep(h); }
    substep(h) {
      const bs = this.bodies;
      for (const b of bs) if (b.invM) { b.vy += this.g * h; b.vx *= 1 / (1 + h * 0.05); b.w *= 1 / (1 + h * 0.4); }
      const cs = [];
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
        if (!bs[i].invM && !bs[j].invM) continue;
        collide(bs[i], bs[j], cs);
      }
      const prev = this.prev, next = new Map();
      for (const c of cs) {
        const A = c.A, B = c.B;
        c.ra = [c.px - A.x, c.py - A.y]; c.rb = [c.px - B.x, c.py - B.y];
        const rna = cross(c.ra[0], c.ra[1], c.nx, c.ny), rnb = cross(c.rb[0], c.rb[1], c.nx, c.ny);
        c.kn = 1 / (A.invM + B.invM + A.invI * rna * rna + B.invI * rnb * rnb);
        const tx = -c.ny, ty = c.nx, rta = cross(c.ra[0], c.ra[1], tx, ty), rtb = cross(c.rb[0], c.rb[1], tx, ty);
        c.kt = 1 / (A.invM + B.invM + A.invI * rta * rta + B.invI * rtb * rtb);
        c.bias = 0.2 / h * Math.max(0, c.depth - 0.4);
        const p = prev.get(c.key);
        if (p) { c.Pn = p[0] * 0.9; c.Pt = p[1] * 0.9; apply(c, c.Pn * c.nx + c.Pt * tx, c.Pn * c.ny + c.Pt * ty); }
      }
      for (let it = 0; it < this.iters; it++) for (const c of cs) {
        const A = c.A, B = c.B;
        const dvx = B.vx - B.w * c.rb[1] - A.vx + A.w * c.ra[1], dvy = B.vy + B.w * c.rb[0] - A.vy - A.w * c.ra[0];
        const vn = dvx * c.nx + dvy * c.ny;
        let l = c.kn * (-vn + c.bias);
        const P0 = c.Pn; c.Pn = Math.max(P0 + l, 0); l = c.Pn - P0;
        apply(c, l * c.nx, l * c.ny);
        const tx = -c.ny, ty = c.nx;
        const dvx2 = B.vx - B.w * c.rb[1] - A.vx + A.w * c.ra[1], dvy2 = B.vy + B.w * c.rb[0] - A.vy - A.w * c.ra[0];
        const vt = dvx2 * tx + dvy2 * ty, mu = Math.sqrt(A.mu * B.mu);
        let lt = c.kt * -vt;
        const T0 = c.Pt; c.Pt = Math.max(-mu * c.Pn, Math.min(mu * c.Pn, T0 + lt)); lt = c.Pt - T0;
        apply(c, lt * tx, lt * ty);
      }
      for (const c of cs) next.set(c.key, [c.Pn, c.Pt]);
      this.prev = next; this.contacts = cs;
      for (const b of bs) if (b.invM) {
        // resting bodies lose their last bit of jitter, so stacks settle instead of creeping
        if (Math.abs(b.vx) + Math.abs(b.vy) < 4 && Math.abs(b.w) < 0.06) { b.vx *= 0.9; b.vy *= 0.9; b.w *= 0.85; }
        b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; b.update();
      }
    }
    clone() {
      const w = new World(this.g); w.iters = this.iters;
      for (const b of this.bodies) { const c = Object.create(Body.prototype); Object.assign(c, b); c.wv = b.wv; c.wn = b.wn; w.bodies.push(c); }
      w.prev = new Map(this.prev);
      return w;
    }
  }
  function apply(c, px, py) {
    const A = c.A, B = c.B;
    A.vx -= px * A.invM; A.vy -= py * A.invM; A.w -= A.invI * cross(c.ra[0], c.ra[1], px, py);
    B.vx += px * B.invM; B.vy += py * B.invM; B.w += B.invI * cross(c.rb[0], c.rb[1], px, py);
  }

  TP.phys = { makeShape, Body, World };
})();
