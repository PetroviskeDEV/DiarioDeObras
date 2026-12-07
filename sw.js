// Service worker: deixa o app abrir sem internet depois da primeira visita.
const CACHE = 'diario-obra-v22';
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './config.js', './sync.js', './abertura.js', './graficos.js', './tutorial.js', './marca/maxserv-logo.svg', './marca/maxserv-logo-negativo.svg', './marca/max-fundo.svg',
  './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-192.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro (pega versão nova), cache se estiver offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('/rest/v1/')) return; // dados do servidor nunca vêm do cache
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(r => {
        const copia = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
