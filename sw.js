// Service worker do Coda: guarda a "casca" do app para abrir rápido e sem internet.
// Rede primeiro (para as atualizações chegarem logo), com o que está guardado como reserva.
// Pedidos para o Plex (outros endereços) passam direto, sem cache aqui.
const VERSAO = 'coda-0.1.0';
const CASCA = [
  './', 'index.html', 'manifest.webmanifest', 'css/coda.css',
  'js/app.js', 'js/marca.js', 'js/cores.js', 'js/store.js', 'js/plex.js', 'js/player.js', 'js/flow.js', 'js/grade.js', 'js/demo.js',
  'fonts/Figtree-Regular.woff2', 'fonts/Figtree-Medium.woff2', 'fonts/Figtree-SemiBold.woff2', 'fonts/Figtree-Bold.woff2', 'fonts/Figtree-Black.woff2',
  'icons/apple-touch-icon.png', 'icons/icone-192.png', 'icons/icone-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(CASCA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function comTempo(p, ms) {
  return new Promise((ok, err) => {
    const t = setTimeout(() => err(new Error('tempo')), ms);
    p.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); err(e); });
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const rede = fetch(req).then(r => {
      if (r && r.ok) cache.put(req, r.clone());
      return r;
    });
    try {
      return await comTempo(rede, 3500);
    } catch {
      const guardado = await cache.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await cache.match('index.html') : null);
      if (guardado) return guardado;
      return rede;
    }
  })());
});
