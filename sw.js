/* Offline cache for 2pGO. Bump VERSION whenever files change. */
const VERSION = '2pgo-v31';
const FILES = [
  './', 'index.html', 'impressum.html', 'manifest.webmanifest', 'css/style.css', 'js/app.js',
  'js/games/pingpong.js', 'js/games/airhockey.js', 'js/games/pool.js', 'js/games/minigolf.js', 'js/games/sumo.js', 'js/games/snakes.js', 'js/games/penalty.js', 'js/games/quicktap.js', 'js/games/tug.js', 'js/games/rps.js', 'js/games/tictactoe.js', 'js/games/connect4.js', 'js/games/reversi.js', 'js/games/dots.js', 'js/games/memory.js', 'js/games/pong.js', 'js/games/tanks.js', 'js/games/mathduel.js', 'js/games/checkers.js', 'js/games/mancala.js', 'js/tour.js', 'js/games/hoops.js', 'js/games/race.js', 'js/games/darts.js', 'js/games/gomoku.js', 'js/games/stack.js', 'js/games/bowling.js', 'js/games/colors.js', 'js/games/ultimate.js', 'js/games/archery.js', 'js/games/bricks.js', 'js/games/jumprace.js', 'js/games/curling.js', 'js/games/dice.js', 'js/games/morris.js', 'js/games/wobble.js', 'js/games/slice.js', 'js/games/hex.js', 'js/games/sky.js', 'js/games/flick.js', 'js/games/trucks.js', 'js/games/paint.js', 'js/games/frogs.js', 'js/games/thief.js', 'js/phys.js', 'js/stick.js', 'js/seats.js', 'js/games/bombtag.js', 'js/games/firefight.js', 'js/games/balloon.js', 'js/games/siege.js', 'js/games/honey.js', 'js/games/floes.js', 'js/games/sheep.js', 'js/games/pizza.js', 'js/games/diggers.js', 'js/games/sled.js', 'js/games/gravity.js', 'js/games/drums.js', 'js/buddy.js', 'js/games/volley.js', 'js/games/snow.js', 'js/games/fishing.js', 'js/games/fencing.js', 'js/games/bumper.js', 'js/games/lumber.js', 'js/games/mixmatch.js', 'js/games/oddshade.js', 'js/games/flood.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Network first (so updates show up), cache as offline fallback.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
