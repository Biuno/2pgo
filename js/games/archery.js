TP.register({
  id: 'archery', name: 'Archers', color: '#7cc6ff', target: 2, realtime: false, pointDelay: 1.6,
  how: 'Pull back anywhere and let go. Mind the wind. Headshots hurt double.',
  icon(c, w, h) {
    const U = TP.util;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fd3ff'); g.addColorStop(1, '#d8f1ff');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.beginPath(); c.moveTo(0, h * 0.72); c.quadraticCurveTo(w * 0.5, h * 0.5, w, h * 0.66); c.lineTo(w, h); c.lineTo(0, h); c.closePath();
    c.fillStyle = '#5ccf7e'; c.fill(); c.lineWidth = 5; c.strokeStyle = TP.INK; c.stroke();
    c.setLineDash([2, 14]); c.lineCap = 'round';
    c.beginPath(); c.moveTo(w * 0.24, h * 0.56); c.quadraticCurveTo(w * 0.5, h * 0.05, w * 0.78, h * 0.5); c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]);
    TP.drawArcher(c, w * 0.2, h * 0.66, h * 0.11, TP.P1, -0.9, 0.6, 1);
    TP.drawArcher(c, w * 0.82, h * 0.6, h * 0.11, TP.P2, -2.3, 0, -1);
  },
  create(api) {
    const U = TP.util, G = () => api.H * 1.05, WW = () => api.W * 2.1;
    let terr, A, turn, phase, arrow, stuck, wind, rot, rotT, aim, botT, dmgPop, endT, clouds, lastPath = {}, splash = [], deco;
    let camX = 0, zoomK = 0, streaks = [], hold = 0;

    function genTerrain() {
      const W = api.W, H = api.H;
      return {
        l: H * U.rand(0.6, 0.67), r: H * U.rand(0.6, 0.67), valley: H * 0.82,
        px: WW() * U.rand(0.47, 0.53), pw: W * U.rand(0.08, 0.11), ph: H * U.rand(0.44, 0.58), // middle rock pillar top y
      };
    }
    function groundY(x) {
      const W = WW(), t = terr;
      const s = (a, b, k) => a + (b - a) * (k * k * (3 - 2 * k));
      let y;
      if (x < W * 0.3) y = t.l; else if (x < W * 0.37) y = s(t.l, t.valley, (x - W * 0.3) / (W * 0.07));
      else if (x < W * 0.63) y = t.valley; else if (x < W * 0.7) y = s(t.valley, t.r, (x - W * 0.63) / (W * 0.07));
      else y = t.r;
      y += Math.sin(x * 0.03) * api.H * 0.004;
      if (Math.abs(x - t.px) < t.pw) { const k = 1 - Math.pow(Math.abs(x - t.px) / t.pw, 4); y = Math.min(y, U.lerp(t.valley, t.ph, k)); }
      return y;
    }
    const sz = () => Math.min(api.W * 0.1, 40);
    function archerPos(p) { const x = p === 1 ? WW() * 0.1 : WW() * 0.9; return { x, y: groundY(x) }; }
    const camFor = p => (p === 1 ? api.W / 2 : WW() - api.W / 2);

    function reset() {
      terr = genTerrain(); stuck = []; arrow = null; dmgPop = null; endT = 0; lastPath = {}; splash = [];
      deco = Array.from({ length: 26 }, () => ({ x: Math.random(), k: Math.random(), c: U.pick(['#fff', '#ffd23f', '#ff8fb1']) }));
      A = { 1: { hp: 3, ang: -0.7, pull: 0, hit: 0, twang: 0, lost: [] }, 2: { hp: 3, ang: -Math.PI + 0.7, pull: 0, hit: 0, twang: 0, lost: [] } };
      turn = api.round % 2 === 0 ? 1 : 2;
      camX = camFor(turn); zoomK = 0; hold = 0;
      streaks = Array.from({ length: 16 }, () => ({ x: Math.random() * api.W, y: Math.random() * api.H * 0.6, l: U.rand(0.5, 1) }));
      rot = (api.pvp && turn === 2) ? Math.PI : 0; rotT = rot;
      clouds = [0, 1, 2, 3].map(i => ({ x: Math.random() * api.W, y: api.H * U.rand(0.06, 0.3), s: U.rand(0.7, 1.3), v: U.rand(4, 10) }));
      startTurn();
    }
    function startTurn() {
      wind = U.rand(-1, 1) * api.W * 0.35; phase = 'aim'; aim = null; botT = U.rand(0.9, 1.4);
      rotT = api.pvp && turn === 2 ? Math.PI : 0;
      api.setTurn(turn);
    }
    function launch(vx, vy) {
      const a = archerPos(turn), s = sz();
      arrow = { x: a.x, y: a.y - s * 2.1, vx, vy, owner: turn, t: 0, path: [] };
      A[turn].pull = 0; A[turn].twang = 1; phase = 'fly'; api.setTurn(0); api.sfx('dash'); api.buzz(12);
    }
    const maxV = () => Math.sqrt(WW() * 0.8 * G()) * 1.35;

    // body hit test: head circle + torso box
    function hitTest(p, x, y) {
      const a = archerPos(p), s = sz();
      if (Math.hypot(x - a.x, y - (a.y - s * 3.0)) < s * 0.62) return 2;
      if (Math.abs(x - a.x) < s * 0.5 && y > a.y - s * 2.5 && y < a.y) return 1;
      return 0;
    }

    function stepArrow(dt) {
      const ar = arrow; ar.t += dt;
      ar.vx += wind * dt; ar.vy += G() * dt;
      ar.x += ar.vx * dt; ar.y += ar.vy * dt;
      if (!ar.path.length || Math.hypot(ar.x - ar.path[ar.path.length - 1][0], ar.y - ar.path[ar.path.length - 1][1]) > 14) ar.path.push([ar.x, ar.y]);
      const wy = waterY();
      if (ar.y >= wy && groundY(ar.x) > wy + 2) return land(-2);
      const o = ar.owner === 1 ? 2 : 1, h = hitTest(o, ar.x, ar.y);
      if (h) return land(h, o);
      if (ar.y >= groundY(ar.x)) { ar.y = groundY(ar.x); return land(0); }
      if (ar.x < -api.W * 0.6 || ar.x > WW() + api.W * 0.6 || ar.y > api.H * 1.2) return land(-1);
    }
    function land(h, victim) {
      const ar = arrow; arrow = null; phase = 'land'; lastPath[ar.owner] = ar.path;
      const ang = Math.atan2(ar.vy, ar.vx);
      const [sx, sy] = toScreen(ar.x, ar.y);
      if (h > 0) {
        const a = archerPos(victim);
        stuck.push({ x: ar.x - a.x, y: ar.y - a.y, ang, on: victim, owner: ar.owner, vib: 1 });
        const before = A[victim].hp;
        A[victim].hp = Math.max(0, A[victim].hp - h); A[victim].hit = 1;
        for (let i = A[victim].hp; i < before; i++) A[victim].lost.push({ i, t: -(i - A[victim].hp) * 0.12 });
        zoomK = h === 2 ? 0.16 : 0.09; hold = 0.4;
        api.burst(sx, sy, h === 2 ? '#ffd23f' : TP.color(victim), h === 2 ? 26 : 14, 1.1);
        api.shake(h === 2 ? 9 : 5); api.buzz(h === 2 ? [40, 40, 60] : 40); api.sfx(h === 2 ? 'win' : 'score');
        dmgPop = { text: h === 2 ? 'HEADSHOT!' : 'HIT!', x: ar.x, y: ar.y, t: 0, big: h === 2 };
      } else {
        if (h === 0) { stuck.push({ x: ar.x, y: ar.y, ang, on: 0, owner: ar.owner, vib: 1 }); api.burst(sx, sy, '#8a6a3f', 8, 0.6); api.sfx('wall'); }
        else if (h === -2) { splash.push({ x: ar.x, y: waterY(), t: 0 }); api.burst(sx, sy, '#bfe6ff', 12, 0.8); api.sfx('tap'); }
        else api.sfx('wall');
        dmgPop = { text: 'MISS', x: ar.x, y: Math.min(ar.y, api.H * 0.9), t: 0 };
      }
      if (A[1].hp === 0 || A[2].hp === 0) { endT = 1.3; return; }
      hold = Math.max(hold, 0.5);
      setTimeout0(() => { turn = turn === 1 ? 2 : 1; startTurn(); }, 1.5);
    }
    const waterY = () => terr.valley - api.H * 0.055;
    let pend = null;
    function setTimeout0(f, t) { pend = { f, t }; }

    function botShoot() {
      // grid search for a shot that lands on the target, then add error
      const a = archerPos(2), t = archerPos(1), s = sz();
      const tx = t.x, ty = t.y - s * (api.diff === 2 && Math.random() < 0.35 ? 3.0 : 1.6);
      let best = null;
      for (let ang = -Math.PI + 0.25; ang < -Math.PI / 2 - 0.05; ang += 0.03) {
        for (let k = 0.3; k <= 1; k += 0.02) {
          const v = maxV() * k; let x = a.x, y = a.y - s * 2.1, vx = Math.cos(ang) * v, vy = Math.sin(ang) * v, ok = false;
          for (let i = 0; i < 400; i++) {
            const dt = 1 / 120; vx += wind * dt; vy += G() * dt; x += vx * dt; y += vy * dt;
            if (x < tx + s) { const d = Math.abs(y - ty); if (!best || d < best.d) best = { d, ang, v }; ok = true; break; }
            if (y > groundY(x)) break;
          }
          if (ok && best && best.d < s * 0.2) break;
        }
      }
      if (!best) best = { ang: -2.3, v: maxV() * 0.8 };
      const err = [0.17, 0.08, 0.02][api.diff], verr = [0.13, 0.065, 0.016][api.diff];
      const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283);
      const ang = best.ang + g() * err, v = best.v * (1 + g() * verr);
      A[2].ang = ang; botAnim = { t: 0, ang, v };
    }
    let botAnim = null;

    function update(dt) {
      rot = U.lerp(rot, rotT, 1 - Math.exp(-9 * dt));
      // camera: follows the arrow in flight, rests on the landing spot, then swings to the next shooter
      let ct = camX, ck = 4;
      if (phase === 'fly' && arrow) { ct = arrow.x + Math.sign(arrow.vx) * api.W * 0.12; ck = 7; }
      else if (hold > 0) { hold -= dt; ck = 0; }
      else if (endT) ck = 0;
      else if (pend) { ct = camFor(turn === 1 ? 2 : 1); ck = 3.2; }
      else ct = camFor(turn);
      camX = U.clamp(U.lerp(camX, ct, 1 - Math.exp(-ck * dt)), api.W / 2, WW() - api.W / 2);
      zoomK = Math.max(0, zoomK - dt * 0.35);
      for (const sk of streaks) { sk.x += (wind * 0.9 + 20 * Math.sign(wind || 1)) * dt * sk.l; if (sk.x > api.W + 40) sk.x = -40; if (sk.x < -40) sk.x = api.W + 40; }
      for (const p of [1, 2]) { A[p].twang = Math.max(0, A[p].twang - dt * 2.5); for (const l of A[p].lost) l.t += dt; A[p].lost = A[p].lost.filter(l => l.t < 1); }
      for (const st of stuck) st.vib = Math.max(0, (st.vib || 0) - dt * 2.2);
      for (const cl of clouds) { cl.x += (cl.v + wind * 0.05) * dt; if (cl.x > api.W + 80) cl.x = -80; if (cl.x < -80) cl.x = api.W + 80; }
      for (const p of [1, 2]) A[p].hit = Math.max(0, A[p].hit - dt * 2);
      if (dmgPop) dmgPop.t += dt;
      for (const sp of splash) sp.t += dt; splash = splash.filter(sp => sp.t < 1);
      if (endT) { endT -= dt; if (endT <= 0) { endT = 0; api.point(A[2].hp === 0 ? 1 : 2, `${A[1].hp} : ${A[2].hp} hearts`); } return; }
      if (pend) { pend.t -= dt; if (pend.t <= 0) { const f = pend.f; pend = null; f(); } }
      if (phase === 'fly' && arrow) { for (let i = 0; i < 3 && arrow; i++) stepArrow(dt / 3); }
      if (phase === 'aim' && api.bot && turn === 2) {
        if (botAnim) {
          botAnim.t += dt; A[2].pull = Math.min(1, botAnim.t * 1.6) * (botAnim.v / maxV());
          if (botAnim.t > 0.9) { const b = botAnim; botAnim = null; launch(Math.cos(b.ang) * b.v, Math.sin(b.ang) * b.v); }
        } else { botT -= dt; if (botT <= 0) { botT = 99; botShoot(); } }
      }
    }

    const flipped = () => Math.abs(rot - Math.PI) < 0.02;
    const toWorld = (x, y) => (rotT === Math.PI ? [api.W - x, api.H - y] : [x, y]);
    const toScreen = (x, y) => { const sx = x - camX + api.W / 2; return rotT === Math.PI ? [api.W - sx, api.H - y] : [sx, y]; };

    function aimFrom(p) {
      const [x, y] = toWorld(p.x, p.y), dx = aim.x0 - x, dy = aim.y0 - y;
      const len = Math.hypot(dx, dy), k = U.clamp(len / (api.W * 0.42), 0, 1);
      let ang = Math.atan2(dy, dx);
      A[turn].ang = ang; A[turn].pull = k;
    }
    function onDown(p) {
      if (phase !== 'aim' || endT || pend || (api.bot && turn === 2)) return;
      if (api.pvp && p.side !== turn) return;
      if (Math.abs(rot - rotT) > 0.05) return;
      const [x, y] = toWorld(p.x, p.y); aim = { id: p.id, x0: x, y0: y };
    }
    function onMove(p) { if (aim && aim.id === p.id) aimFrom(p); }
    function onUp(p) {
      if (!aim || aim.id !== p.id) return;
      aimFrom(p); aim = null;
      const a = A[turn];
      if (a.pull < 0.12) { a.pull = 0; return; }
      const v = a.pull * maxV(); launch(Math.cos(a.ang) * v, Math.sin(a.ang) * v);
    }

    function hills(c, W, H, base, amp, f1, f2, ph, col, par) {
      const o = camX * (par || 0);
      c.fillStyle = col; c.beginPath(); c.moveTo(-W, H * 2);
      for (let x = -W; x <= W * 2; x += 12) c.lineTo(x, base + Math.sin((x + o) * f1 + ph) * amp + Math.sin((x + o) * f2 + ph * 2) * amp * 0.4);
      c.lineTo(W * 2, H * 2); c.closePath(); c.fill();
    }
    function draw(c) {
      const W = api.W, H = api.H, lw = TP.lw, s = sz(), tt = performance.now() / 1000;
      c.save();
      c.translate(W / 2, H / 2); c.rotate(rot); c.translate(-W / 2, -H / 2);
      // sky
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5fb4ff'); g.addColorStop(0.55, '#bfe4ff'); g.addColorStop(0.75, '#ffe9c9');
      c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
      const sx0 = W * 0.76, sy0 = H * 0.16;
      const sg = c.createRadialGradient(sx0, sy0, 0, sx0, sy0, W * 0.3); sg.addColorStop(0, 'rgba(255,245,200,.8)'); sg.addColorStop(1, 'rgba(255,245,200,0)');
      c.fillStyle = sg; c.fillRect(sx0 - W * 0.3, sy0 - W * 0.3, W * 0.6, W * 0.6);
      U.circle(c, sx0, sy0, W * 0.065, '#fff6c8');
      for (const cl of clouds || []) {
        c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath();
        const r = 14 * cl.s, cx0 = ((cl.x - camX * 0.25) % (W + 160) + W + 160) % (W + 160) - 80;
        c.save(); c.translate(cx0 - cl.x, 0);
        c.ellipse(cl.x, cl.y, r * 2.6, r, 0, 0, 7); c.ellipse(cl.x - r * 0.9, cl.y - r * 0.5, r * 1.1, r * 0.9, 0, 0, 7); c.ellipse(cl.x + r * 0.5, cl.y - r * 0.9, r * 1.3, r * 1.1, 0, 0, 7); c.fill();
        c.restore();
      }
      if (!terr) { c.restore(); return; }
      // layered distance
      const hz = Math.min(terr.l, terr.r);
      hills(c, W, H, hz - H * 0.12, H * 0.05, 0.011, 0.027, 1, '#b7c9ef', 0.2);
      hills(c, W, H, hz - H * 0.05, H * 0.035, 0.016, 0.04, 3, '#9fd3c4', 0.4);
      hills(c, W, H, hz + H * 0.01, H * 0.02, 0.022, 0.05, 5, '#86c9a0', 0.6);
      // wind streaks drift across the sky
      c.lineCap = 'round';
      for (const sk of streaks) { const a = U.clamp(Math.abs(wind) / (api.W * 0.35), 0.1, 1) * 0.5 * sk.l; U.line(c, sk.x, sk.y, sk.x - Math.sign(wind || 1) * 26 * sk.l * (0.4 + Math.abs(wind) / (api.W * 0.35)), sk.y, 2, `rgba(255,255,255,${a})`); }
      // pan (and punch in a little on hits) into the world
      c.save();
      const zk = 1 + zoomK; c.translate(W / 2, H * 0.6); c.scale(zk, zk); c.translate(-camX, -H * 0.6);
      const xs = camX - W / 2 - 30, xe = camX + W / 2 + 30;
      // river in the valley
      const wy = waterY();
      const wg = c.createLinearGradient(0, wy, 0, terr.valley + H * 0.05); wg.addColorStop(0, '#4fb3ff'); wg.addColorStop(1, '#2a7fd4');
      c.fillStyle = wg; c.fillRect(WW() * 0.28, wy, WW() * 0.44, H);
      // terrain: stone body with strata, grass caps
      const ground = () => { c.beginPath(); c.moveTo(xs, H * 2); for (let x = xs; x <= xe; x += 3) c.lineTo(x, groundY(x)); c.lineTo(xe, H * 2); c.closePath(); };
      ground();
      const rg = c.createLinearGradient(0, H * 0.4, 0, H); rg.addColorStop(0, '#b89a7a'); rg.addColorStop(1, '#7d634c');
      c.fillStyle = rg; c.fill();
      c.save(); ground(); c.clip();
      for (let y = H * 0.35; y < H; y += s * 0.6) { c.strokeStyle = 'rgba(80,55,35,.18)'; c.lineWidth = 2; c.beginPath(); for (let x = xs; x <= xe; x += 16) c.lineTo(x, y + Math.sin(x * 0.05 + y) * 3); c.stroke(); }
      for (let i = 0; i < 40; i++) { const x = (i * 97.3) % WW(), y = groundY(x) + ((i * 53) % 9 + 2) * s * 0.35; if (x > xs && x < xe) { c.beginPath(); c.ellipse(x, y, s * 0.3, s * 0.18, 0, 0, 7); c.fillStyle = 'rgba(70,48,30,.18)'; c.fill(); } }
      // light on the pillar's sunny side
      c.fillStyle = 'rgba(255,240,210,.18)'; c.fillRect(terr.px, terr.ph, terr.pw, H);
      c.restore();
      ground(); c.lineWidth = lw; c.strokeStyle = TP.INK; c.lineJoin = 'round'; c.stroke();
      c.save(); c.beginPath(); for (let x = WW() * 0.3; x <= WW() * 0.7; x += 3) { const gy = groundY(x); if (gy > wy) c.rect(x, wy, 3.2, gy - wy); } c.clip();
      c.fillStyle = wg; c.globalAlpha = 0.92; c.fillRect(WW() * 0.28, wy, WW() * 0.44, H); c.globalAlpha = 1;
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2;
      for (let i = 0; i < 14; i++) { const x = WW() * 0.32 + ((i * 41 + tt * 18) % (WW() * 0.36)); c.beginPath(); c.moveTo(x, wy + 5 + (i % 3) * 6); c.lineTo(x + 10, wy + 5 + (i % 3) * 6); c.stroke(); }
      c.restore();
      for (const sp of splash) { const k = sp.t; U.ring(c, sp.x, sp.y, 6 + k * 28, 3 * (1 - k), `rgba(255,255,255,${1 - k})`); for (let j = -1; j <= 1; j++) U.circle(c, sp.x + j * 8 * (1 + k * 2), sp.y - Math.sin(k * Math.PI) * 26 * (1 - Math.abs(j) * 0.4), 3 * (1 - k), '#dff3ff'); }
      // grass caps on both cliffs and the pillar top
      const cap = (x0, x1) => { c.beginPath(); for (let x = x0; x <= x1; x += 3) c.lineTo(x, groundY(x) + 1); c.lineCap = 'round'; c.lineWidth = s * 0.55; c.strokeStyle = TP.INK; c.stroke(); c.lineWidth = s * 0.55 - lw * 2; c.strokeStyle = '#5ccf7e'; c.stroke(); c.lineWidth = s * 0.12; c.strokeStyle = '#8be39f'; c.beginPath(); for (let x = x0; x <= x1; x += 3) c.lineTo(x, groundY(x) - s * 0.08); c.stroke(); };
      cap(Math.max(xs, -10), Math.min(xe, WW() * 0.315)); cap(Math.max(xs, WW() * 0.685), Math.min(xe, WW() + 10)); cap(terr.px - terr.pw * 0.45, terr.px + terr.pw * 0.45);
      for (const d of deco) { const x = d.x < 0.5 ? d.x * 2 * WW() * 0.28 : WW() * (0.72 + (d.x - 0.5) * 2 * 0.28); if (Math.abs(x - WW() * 0.1) < s || Math.abs(x - WW() * 0.9) < s) continue; const y = groundY(x) - s * 0.2; if (d.k < 0.5) U.circle(c, x, y, 2.4, d.c); else U.line(c, x, y + 2, x + (d.k - 0.75) * 6, y - 5, 2, '#3fa35e'); }
      // wind flag on the pillar
      const fx = terr.px, fy = groundY(terr.px), ph = s * 2.6, wf = wind / (api.W * 0.35);
      U.line(c, fx, fy, fx, fy - ph, lw * 1.6, TP.INK); U.line(c, fx, fy, fx, fy - ph, lw * 0.7, '#e8d2a6');
      const flen = Math.abs(wf) < 0.08 ? 0.3 : 0.5 + Math.abs(wf) * 1.2, fd = wf >= 0 ? 1 : -1, wav = Math.sin(tt * (4 + Math.abs(wf) * 8));
      c.beginPath(); c.moveTo(fx, fy - ph);
      c.quadraticCurveTo(fx + fd * s * flen * 0.6, fy - ph + wav * s * 0.15 + (1 - flen) * s * 0.4, fx + fd * s * flen * 1.3, fy - ph + s * 0.35 + (1 - flen) * s * 0.9);
      c.lineTo(fx, fy - ph + s * 0.7); c.closePath(); U.ink(c, '#ffd23f', lw * 0.8);
      // stuck arrows in the ground
      for (const st of stuck) if (!st.on) TP.drawArrow(c, st.x, st.y, st.ang + Math.sin(tt * 60) * st.vib * 0.12, s, st.owner, true);
      // the shooter's previous shot, faint
      if (phase === 'aim' && lastPath[turn] && !(api.bot && turn === 2)) for (let i = 0; i < lastPath[turn].length; i += 2) U.circle(c, lastPath[turn][i][0], lastPath[turn][i][1], 2, TP.color(turn) + '66');
      for (const p of [1, 2]) {
        const a = archerPos(p), ar = A[p], dir = p === 1 ? 1 : -1;
        TP.drawArcher(c, a.x + Math.sin(ar.hit * 30) * ar.hit * 4 - dir * ar.hit * s * 0.25, a.y, s, TP.color(p), ar.ang, ar.pull, dir, ar.hp === 0, ar.hit, ar.twang);
        for (const st of stuck) if (st.on === p) TP.drawArrow(c, a.x + st.x - dir * ar.hit * s * 0.25, a.y + st.y, st.ang + Math.sin(tt * 60) * st.vib * 0.1, s, st.owner, true);
        for (let i = 0; i < 3; i++) {
          const hx = a.x + (i - 1) * s * 0.78, hy = a.y - s * 4.5;
          TP.drawHeart(c, hx, hy, s * 0.3, i < ar.hp ? '#ff4d5e' : 'rgba(255,255,255,.55)');
        }
        for (const l of ar.lost) if (l.t > 0) {
          const hx = a.x + (l.i - 1) * s * 0.78 + l.t * dir * -s * 0.8, hy = a.y - s * 4.5 - Math.sin(l.t * 2.5) * s * 1.2 + l.t * l.t * s * 2;
          c.save(); c.globalAlpha = 1 - l.t; c.translate(hx, hy); c.rotate(l.t * 3 * -dir); c.scale(1 + l.t * 0.6, 1 + l.t * 0.6);
          TP.drawHeart(c, 0, 0, s * 0.3, '#ff4d5e'); c.restore();
        }
        if (turn === p && phase === 'aim') { const k = (tt * 1.5) % 1; c.beginPath(); c.ellipse(a.x, a.y + 2, s * (0.8 + k * 0.5), s * (0.25 + k * 0.15), 0, 0, 7); c.lineWidth = 2.5; c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; c.stroke(); }
      }
      // aim: power ring + dotted arc
      if (phase === 'aim' && A[turn].pull > 0.05 && !(api.bot && turn === 2)) {
        const a = archerPos(turn), pk = A[turn].pull, v = pk * maxV(), cx = a.x, cy = a.y - s * 2.1;
        c.beginPath(); c.arc(cx, cy, s * 2.2, 0, 7); c.lineWidth = s * 0.22; c.strokeStyle = 'rgba(27,31,46,.18)'; c.stroke();
        c.beginPath(); c.arc(cx, cy, s * 2.2, -Math.PI / 2, -Math.PI / 2 + pk * Math.PI * 2); c.strokeStyle = pk > 0.85 ? '#ff5d73' : pk > 0.5 ? '#ffd23f' : '#34d17a'; c.lineCap = 'round'; c.stroke();
        let x = cx, y = cy, vx = Math.cos(A[turn].ang) * v, vy = Math.sin(A[turn].ang) * v;
        for (let i = 0; i < 26; i++) {
          for (let k = 0; k < 4; k++) { const dt = 1 / 120; vy += G() * dt; x += vx * dt; y += vy * dt; } // preview ignores wind
          if (i % 2 === 0) { U.circle(c, x, y, Math.max(2, s * 0.15 * (1 - i / 30)) + 1.2, 'rgba(27,31,46,.35)'); U.circle(c, x, y, Math.max(2, s * 0.15 * (1 - i / 30)), '#fff'); }
        }
      }
      if (arrow) {
        TP.trailOf(arrow, 0.14).draw(c, arrow.x, arrow.y, s * 0.18, TP.color(arrow.owner), 0.5);
        TP.drawArrow(c, arrow.x, arrow.y, Math.atan2(arrow.vy, arrow.vx), s, arrow.owner, false);
      }
      if (dmgPop && dmgPop.t < 1.2) {
        const k = U.back(Math.min(1, dmgPop.t * 4));
        c.save(); c.globalAlpha = U.clamp((1.2 - dmgPop.t) * 3, 0, 1);
        U.otext(c, dmgPop.text, U.clamp(dmgPop.x, camX - W * 0.3, camX + W * 0.3), Math.max(H * 0.12, dmgPop.y - s * 5) - dmgPop.t * 30, s * (dmgPop.big ? 1.2 : 0.85) * k, dmgPop.big ? '#ffd23f' : '#fff');
        c.restore();
      }
      c.restore();
      // markers for things off screen: the opponent while aiming, the arrow when it flies above the top
      if (phase === 'aim' && !endT) {
        const o = turn === 1 ? 2 : 1, a = archerPos(o), sx = a.x - camX + W / 2;
        if (sx > W - 10 || sx < 10) {
          const right = sx > W, mx = right ? W - s * 1.1 : s * 1.1, my = a.y - s * 2.2, bob = Math.sin(tt * 4) * 3;
          U.disc(c, mx + bob * (right ? 1 : -1), my, s * 0.75, TP.color(o), lw * 0.8);
          U.circle(c, mx + bob * (right ? 1 : -1) + (right ? -1 : 1) * s * 0.18, my - s * 0.1, s * 0.12, '#fff');
          c.beginPath(); const tx = mx + (right ? 1 : -1) * s * 1.05 + bob * (right ? 1 : -1); c.moveTo(tx, my); c.lineTo(tx - (right ? 1 : -1) * s * 0.35, my - s * 0.3); c.lineTo(tx - (right ? 1 : -1) * s * 0.35, my + s * 0.3); c.closePath(); U.ink(c, TP.color(o), lw * 0.7);
          for (let i = 0; i < 3; i++) TP.drawHeart(c, mx + (i - 1) * s * 0.42, my + s * 1.05, s * 0.17, i < A[o].hp ? '#ff4d5e' : 'rgba(255,255,255,.6)');
        }
      }
      if (arrow && arrow.y < 0) {
        const sx = U.clamp(arrow.x - camX + W / 2, 20, W - 20);
        c.beginPath(); c.moveTo(sx, 8); c.lineTo(sx - 9, 22); c.lineTo(sx + 9, 22); c.closePath(); U.ink(c, TP.color(arrow.owner), lw * 0.7);
      }
      c.restore();
      // wind pill (always readable by the shooter)
      const fs = U.clamp(W * 0.034, 11, 14), wk = wind / (api.W * 0.35);
      const n = 1 + Math.round(Math.abs(wk) * 2);
      const label = Math.abs(wk) < 0.08 ? 'NO WIND' : wk > 0 ? `WIND ${'›'.repeat(n)}` : `${'‹'.repeat(n)} WIND`;
      const fl = rotT === Math.PI;
      const py0 = fl ? H - api.inset.b - fs * 4.6 : api.inset.t + fs * 4.6;
      U.pill(c, label, W / 2, py0, fs, 'rgba(27,31,46,.75)', '#fff', fl);
      if (phase === 'aim' && api.round === 0 && stuck.length === 0 && !(api.bot && turn === 2) && !A[turn].pull) {
        const py = fl ? api.inset.t + H * 0.3 : H - api.inset.b - H * 0.3;
        U.pill(c, 'PULL BACK · RELEASE', W / 2, py, fs, TP.color(turn), '#fff', fl);
      }
    }

    return { reset, update, draw, onDown, onMove, onUp };
  },
});

TP.drawArcher = function (c, x, y, s, col, ang, pull, dir, dead, hit, twang) {
  const U = TP.util, INK = TP.INK, lw = Math.max(2, s * 0.14), skin = '#ffd9b0', dark = '#3b2f2a';
  c.save(); c.translate(x, y);
  c.save(); c.globalAlpha = 0.25; c.beginPath(); c.ellipse(0, 0, s * 0.9, s * 0.22, 0, 0, 7); c.fillStyle = '#000'; c.fill(); c.restore();
  if (dead) { c.translate(-dir * s * 0.4, 0); c.rotate(-dir * 1.35); }
  // quiver on the back
  c.save(); c.translate(-dir * s * 0.42, -s * 2.0); c.rotate(dir * 0.35);
  for (let i = -1; i <= 1; i++) { U.line(c, i * s * 0.1, -s * 0.7, i * s * 0.12, -s * 1.15, lw * 0.7, INK); c.beginPath(); c.moveTo(i * s * 0.12, -s * 1.15); c.lineTo(i * s * 0.12 - s * 0.1, -s * 1.4); c.lineTo(i * s * 0.12 + s * 0.1, -s * 1.4); c.closePath(); U.ink(c, col, lw * 0.5); }
  U.box(c, -s * 0.22, -s * 0.8, s * 0.44, s * 1.25, s * 0.14, '#9a6a3a', lw * 0.7);
  U.line(c, -s * 0.22, -s * 0.55, s * 0.22, -s * 0.55, lw * 0.5, dark);
  c.restore();
  // legs with boots
  for (const e of [-1, 1]) { U.line(c, e * s * 0.2, -s * 0.15, e * s * 0.14, -s * 1.0, lw * 2.2, INK); U.line(c, e * s * 0.2, -s * 0.15, e * s * 0.14, -s * 1.0, lw * 1.1, '#4a4f6e'); U.box(c, e * s * 0.2 - s * 0.2 + dir * s * 0.06, -s * 0.24, s * 0.4, s * 0.26, s * 0.1, dark, lw * 0.5); }
  // tunic with belt
  U.box(c, -s * 0.5, -s * 2.6, s, s * 1.75, s * 0.42, col, lw * 0.7);
  c.beginPath(); c.moveTo(-s * 0.5, -s * 1.0); c.lineTo(-s * 0.58, -s * 0.78); c.lineTo(s * 0.58, -s * 0.78); c.lineTo(s * 0.5, -s * 1.0); c.closePath(); U.ink(c, col, lw * 0.6);
  U.box(c, -s * 0.36, -s * 2.45, s * 0.22, s * 1.2, s * 0.1, 'rgba(255,255,255,.25)', 0);
  U.box(c, -s * 0.52, -s * 1.35, s * 1.04, s * 0.2, s * 0.06, dark, 0);
  U.box(c, -s * 0.1, -s * 1.38, s * 0.2, s * 0.26, s * 0.04, '#ffd23f', lw * 0.4);
  // head with hood and feather
  const hy = -s * 3.0;
  U.disc(c, 0, hy, s * 0.58, skin, lw * 0.7);
  c.beginPath(); c.arc(0, hy, s * 0.6, Math.PI * 1.02, Math.PI * 1.98); c.lineTo(s * 0.6 * Math.cos(Math.PI * 1.98), hy); c.closePath();
  U.ink(c, col, lw * 0.7);
  c.beginPath(); c.moveTo(-dir * s * 0.5, hy - s * 0.35); c.lineTo(-dir * s * 1.05, hy - s * 0.15); c.lineTo(-dir * s * 0.5, hy - s * 0.05); c.closePath(); U.ink(c, col, lw * 0.6);
  c.beginPath(); c.moveTo(-dir * s * 0.1, hy - s * 0.55); c.quadraticCurveTo(-dir * s * 0.2, hy - s * 1.25, -dir * s * 0.65, hy - s * 1.15); c.quadraticCurveTo(-dir * s * 0.35, hy - s * 0.8, -dir * s * 0.1, hy - s * 0.55); U.ink(c, '#ffd23f', lw * 0.5);
  if (dead) { for (const k of [-1, 1]) U.line(c, dir * s * 0.25 + k * s * 0.08, hy - s * 0.08, dir * s * 0.25 - k * s * 0.08, hy + s * 0.08, lw * 0.6, INK); }
  else { U.circle(c, dir * s * 0.26, hy + s * 0.02, s * 0.085, INK); U.circle(c, dir * s * 0.29, hy - s * 0.01, s * 0.03, '#fff'); }
  U.circle(c, dir * s * 0.12, hy + s * 0.25, s * 0.1, 'rgba(255,120,120,.45)');
  if (hit > 0.3) { c.save(); c.globalAlpha = hit * 0.6; U.circle(c, 0, -s * 2.0, s * 1.4, '#fff'); c.restore(); }
  // bow arm, bow and the drawing hand
  c.translate(0, -s * 2.1); c.rotate(ang);
  const R = s * 1.3, back = pull * s * 0.95, gx = s * 0.95;
  U.line(c, 0, 0, gx, 0, lw * 1.6, INK); U.line(c, 0, 0, gx, 0, lw * 0.85, col);
  U.disc(c, gx, 0, s * 0.15, skin, lw * 0.5);
  const tip = 1.0, ex = gx - s * 0.35 + Math.cos(tip) * R, ey = Math.sin(tip) * R, nx = ex - s * 0.55 - back + (twang ? Math.sin(performance.now() / 9) * twang * s * 0.18 : 0);
  // string first so the bow covers it
  c.beginPath(); c.moveTo(ex, -ey); c.lineTo(nx, 0); c.lineTo(ex, ey); c.lineWidth = 1.6; c.strokeStyle = '#f4f1e6'; c.stroke();
  c.beginPath(); c.moveTo(ex, -ey); c.quadraticCurveTo(gx + s * 0.55, -R * 0.45, gx + s * 0.05, 0); c.quadraticCurveTo(gx + s * 0.55, R * 0.45, ex, ey);
  c.lineCap = 'round'; c.lineWidth = lw * 1.9; c.strokeStyle = INK; c.stroke(); c.lineWidth = lw * 1.0; c.strokeStyle = '#b07a3a'; c.stroke();
  U.line(c, gx - s * 0.05, -s * 0.14, gx - s * 0.05, s * 0.14, lw * 1.2, dark);
  if (pull > 0.02) TP.drawArrow(c, nx + s * 1.9, 0, 0, s, 0, false, col);
  // drawing arm from the shoulder to the nock
  U.line(c, 0, s * 0.05, nx, 0, lw * 1.6, INK); U.line(c, 0, s * 0.05, nx, 0, lw * 0.85, col);
  U.disc(c, nx, 0, s * 0.14, skin, lw * 0.5);
  c.restore();
};
TP.drawArrow = function (c, x, y, ang, s, owner, stuck, colOverride) {
  const L = s * 1.9, col = colOverride || (owner ? TP.color(owner) : '#ccc');
  c.save(); c.translate(x, y); c.rotate(ang);
  c.translate(stuck ? -L * 0.25 : 0, 0);
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(-L, 0); c.lineTo(-s * 0.2, 0); c.lineWidth = Math.max(3.5, s * 0.2); c.strokeStyle = TP.INK; c.stroke();
  c.lineWidth = Math.max(1.8, s * 0.1); c.strokeStyle = '#e8d2a6'; c.stroke();
  c.beginPath(); c.moveTo(s * 0.05, 0); c.lineTo(-s * 0.38, -s * 0.2); c.lineTo(-s * 0.3, 0); c.lineTo(-s * 0.38, s * 0.2); c.closePath(); c.fillStyle = '#dfe5f2'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = TP.INK; c.stroke();
  for (const e of [-1, 1]) { c.beginPath(); c.moveTo(-L + s * 0.38, 0); c.lineTo(-L - s * 0.05, e * s * 0.26); c.lineTo(-L - s * 0.15, e * s * 0.22); c.lineTo(-L + s * 0.05, 0); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 1.4; c.stroke(); }
  c.restore();
};
TP.drawHeart = function (c, x, y, r, col) {
  c.save(); c.translate(x, y); c.beginPath();
  c.moveTo(0, r * 0.9); c.bezierCurveTo(-r * 1.6, -r * 0.2, -r * 0.7, -r * 1.3, 0, -r * 0.45); c.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.6, -r * 0.2, 0, r * 0.9);
  c.fillStyle = col; c.fill(); c.lineWidth = Math.max(1.5, r * 0.28); c.strokeStyle = TP.INK; c.stroke();
  c.beginPath(); c.ellipse(-r * 0.4, -r * 0.35, r * 0.22, r * 0.14, -0.6, 0, 7); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); c.restore();
};
