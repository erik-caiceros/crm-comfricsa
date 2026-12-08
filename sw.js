/* Service worker: guarda la app en el celular para que abra sin señal. */
const VERSION = 'crm-v2';
const BASE = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const CDN = [
  "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css",
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css",
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js",
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js",
  "https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2.2.0/dist/chartjs-plugin-datalabels.min.js",
  "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js",
  "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js",
  "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css",
  "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js",
  "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js",
  "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/fonts/bootstrap-icons.woff2",
  "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/fonts/bootstrap-icons.woff"
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(BASE);
    // Con CORS (las fuentes de íconos lo necesitan); si no se puede, copia opaca
    await Promise.all(CDN.map(u => fetch(u, { mode: 'cors' }).catch(() => fetch(u, { mode: 'no-cors' })).then(r => c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== 'crm-imagenes') await caches.delete(k);
    await self.clients.claim();
  })());
});

function conLimite(p, ms) { return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('lento')), ms))]); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                        // el servidor (POST) nunca se guarda
  const url = new URL(req.url);
  if (/script\.google|googleusercontent/.test(url.host)) return;
  if (url.origin === location.origin) {
    // La app: primero internet (para recibir actualizaciones); si no hay o tarda, la copia guardada
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      try {
        const r = await conLimite(fetch(req), 4000);
        if (r.ok) c.put(req, r.clone());
        return r;
      } catch (err) {
        return (await c.match(req, { ignoreSearch: true })) || (await c.match('./index.html')) || Response.error();
      }
    })());
    return;
  }
  // Librerías, mapas e imágenes de productos: primero la copia guardada
  const tabla = /cdn\.jsdelivr|unpkg/.test(url.host) ? VERSION : 'crm-imagenes';
  e.respondWith((async () => {
    const c = await caches.open(tabla);
    const guardado = await c.match(req, { ignoreSearch: true });
    if (guardado) return guardado;
    try {
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
      return r;
    } catch (err) { return Response.error(); }
  })());
});
