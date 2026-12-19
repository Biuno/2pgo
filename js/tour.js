/* 2pGO – tournaments: a best-of-N series over a set of different games. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const U = TP.util;

  let T = null;            // running tournament: { games, results, need, mode }
  const setup = { n: 5, mix: 'all', games: [] };

  const pool = mix => TP.games.filter(g => mix === 'all' || (mix === 'action' ? g.realtime : !g.realtime));

  /** pick n distinct games; "mixed" alternates action and turn-based where possible */
  function draw(n, mix, keep = []) {
    const out = keep.slice();
    if (mix === 'all') {
      const a = U.shuffle(pool('action').filter(g => !out.includes(g))), b = U.shuffle(pool('board').filter(g => !out.includes(g)));
      let flip = Math.random() < 0.5;
      while (out.length < n && (a.length || b.length)) { const src = (flip && a.length) || !b.length ? a : b; out.push(src.pop()); flip = !flip; }
    } else {
      const p = U.shuffle(pool(mix).filter(g => !out.includes(g)));
      while (out.length < n && p.length) out.push(p.pop());
    }
    return out;
  }

  const names = mode => (mode === 'bot' ? ['You', 'Bot'] : ['Blue', 'Red']);

  function chip(g, i, label) {
    const b = document.createElement('button'); b.className = 't-chip'; b.style.animationDelay = `${i * 30}ms`;
    const cv = document.createElement('canvas'); cv.width = cv.height = 120; cv.style.background = g.color;
    TP.core.drawIcon(g, cv);
    b.append(cv); b.insertAdjacentHTML('beforeend', `<span>${g.name}</span>`);
    if (label) b.insertAdjacentHTML('beforeend', `<span class="k">${label}</span>`);
    return b;
  }

  function renderSetup() {
    document.querySelectorAll('#tLen button').forEach(b => b.classList.toggle('on', +b.dataset.n === setup.n));
    document.querySelectorAll('#tMix button').forEach(b => b.classList.toggle('on', b.dataset.m === setup.mix));
    const box = $('#tPick'); box.innerHTML = '';
    setup.games.forEach((g, i) => {
      const c = chip(g, i, `GAME ${i + 1}`);
      c.onclick = () => { // swap for another game of the same kind that isn't in the list yet
        const alt = pool(setup.mix).filter(x => !setup.games.includes(x));
        if (!alt.length) return;
        TP.sfx('tap'); setup.games[i] = U.pick(alt); renderSetup();
      };
      box.append(c);
    });
    const short = setup.games.length < setup.n;
    $('#tPickHint').textContent = short ? `Only ${setup.games.length} games of this kind.` : 'Tap a game to swap it.';
  }
  function reroll() { setup.games = draw(setup.n, setup.mix); renderSetup(); }

  function openSetup() {
    TP.sfx('tap');
    setup.n = TP.core.store.get('tourN', 5); setup.mix = TP.core.store.get('tourMix', 'all');
    reroll();
    $('#tourSheet').classList.remove('hidden');
  }
  const closeSetup = () => $('#tourSheet').classList.add('hidden');

  function start() {
    TP.sfx('go');
    TP.core.store.set('tourN', setup.n); TP.core.store.set('tourMix', setup.mix);
    const games = setup.games.slice();
    T = { games, results: [], need: Math.floor(games.length / 2) + 1, mode: TP.core.mode };
    closeSetup();
    standings();
  }

  const wins = p => T.results.filter(r => r === p).length;
  const champion = () => (wins(1) >= T.need ? 1 : wins(2) >= T.need ? 2 : 0);

  function standings(bump) {
    const [n1, n2] = names(T.mode), champ = champion();
    TP.core.leaveGame();
    TP.core.show('tour');
    $('#tN1').textContent = n1; $('#tN2').textContent = n2;
    $('#tS1').textContent = wins(1); $('#tS2').textContent = wins(2);
    ['#tS1', '#tS2'].forEach((id, i) => { const el = $(id); el.classList.remove('bump'); if (bump === i + 1) { void el.offsetWidth; el.classList.add('bump'); } });
    const idx = T.results.length;
    $('#tTitle').textContent = champ ? `Final score · best of ${T.games.length}` : `Game ${idx + 1} of ${T.games.length} · first to ${T.need} wins`;
    const list = $('#tGames'); list.innerHTML = '';
    T.games.forEach((g, i) => {
      const li = document.createElement('li');
      const cv = document.createElement('canvas'); cv.width = cv.height = 80; cv.style.background = g.color; TP.core.drawIcon(g, cv);
      const r = T.results[i];
      let st = '';
      if (r) { li.className = 'won' + r; st = `${names(T.mode)[r - 1]} won`; }
      else if (!champ && i === idx) { li.className = 'next'; st = 'NEXT'; }
      else if (champ) { li.className = 'skip'; st = 'not needed'; }
      li.append(cv); li.insertAdjacentHTML('beforeend', `<span class="gname">${g.name}</span>${st ? `<span class="st">${st}</span>` : ''}`);
      list.append(li);
    });
    $('#tChamp').classList.toggle('hidden', !champ);
    $('#tPlayTxt').textContent = champ ? 'New tournament' : `Play ${T.games[idx].name}`;
    $('#tQuit').textContent = champ ? 'All games' : 'End tournament';
    if (champ) {
      const who = names(T.mode)[champ - 1];
      $('#tChampTxt').innerHTML = (T.mode === 'bot' ? (champ === 1 ? 'YOU WIN THE CUP!' : 'THE BOT WINS THE CUP') : `${who.toUpperCase()} WINS THE CUP!`);
      $('#tChampTxt').style.color = champ === 1 ? TP.P1 : TP.P2;
      if (T.mode === 'pvp' || champ === 1) confetti();
      TP.sfx('win');
      const st = TP.core.store.get('cups', { b: 0, r: 0, w: 0, l: 0 });
      if (T.mode === 'pvp') st[champ === 1 ? 'b' : 'r']++; else st[champ === 1 ? 'w' : 'l']++;
      TP.core.store.set('cups', st);
    }
  }

  function confetti() {
    const box = $('#tConfetti'); box.innerHTML = '';
    const cols = ['#ffd23f', '#34d17a', '#fff', TP.P1, TP.P2, '#a78bfa'];
    for (let i = 0; i < 70; i++) {
      const el = document.createElement('i');
      el.style.left = U.rand(0, 100) + 'vw'; el.style.background = U.pick(cols);
      el.style.setProperty('--dx', U.rand(-80, 80) + 'px'); el.style.setProperty('--r', U.rand(-720, 720) + 'deg');
      el.style.animationDuration = U.rand(1.8, 3.6) + 's'; el.style.animationDelay = U.rand(0, 0.8) + 's';
      box.append(el);
    }
    setTimeout(() => { box.innerHTML = ''; }, 5000);
  }

  TP.tour = {
    active: () => !!T,
    matchOver(w) { if (T && !champion()) { T.results.push(w); T.lastW = w; } },
    abandon() { T = null; },
    init() {
      $('#tourBtn').onclick = openSetup;
      $('#tourSheet').addEventListener('click', e => { if (e.target.id === 'tourSheet') closeSetup(); });
      document.querySelectorAll('#tLen button').forEach(b => b.onclick = () => {
        TP.sfx('tap'); setup.n = +b.dataset.n;
        setup.games = setup.n > setup.games.length ? draw(setup.n, setup.mix, setup.games) : setup.games.slice(0, setup.n);
        renderSetup();
      });
      document.querySelectorAll('#tMix button').forEach(b => b.onclick = () => { TP.sfx('tap'); setup.mix = b.dataset.m; reroll(); });
      $('#tShuffle').onclick = () => { TP.sfx('tap'); reroll(); };
      $('#tStart').onclick = start;
      $('#tNext').onclick = () => { TP.sfx('tap'); standings(T.lastW); };
      $('#tPlay').onclick = () => {
        if (champion()) { T = null; TP.core.show('home'); openSetup(); return; }
        TP.sfx('tap'); TP.core.startMatch(T.games[T.results.length], T.mode);
      };
      $('#tQuit').onclick = () => { TP.sfx('tap'); T = null; TP.core.show('home'); TP.core.renderCup(); TP.core.renderRecent(); };
    },
  };
})();
