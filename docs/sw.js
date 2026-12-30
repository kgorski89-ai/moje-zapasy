// Pozwala otworzyć aplikację bez internetu. Najpierw sieć, potem kopia, więc nowa wersja pojawia się sama.
// Pod tym samym adresem działają też inne aplikacje. Dlatego ruszamy tylko własne pamięci („zakupy-…”),
// a gdy inna aplikacja skasuje naszą, „sprawdz” (wysyłane przy każdym otwarciu) pobiera pliki od nowa.
// Zapasowego czytnika kodów (js/zxing, 1 MB) i listy leków (leki, 4 MB) nie ma na liście: zapamięta się to, czego użyjesz.
const PAMIEC = 'zakupy-0.8';
const PLIKI = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/ikona-192.png',
  ...['prognoza', 'app', 'widoki', 'html', 'dane', 'synchronizacja', 'config', 'skaner', 'bazy', 'zdjecia', 'historia', 'wydatki', 'xlsx', 'kopia'].map(n => `js/${n}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(PAMIEC).then(c => c.addAll(PLIKI)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('zakupy-') && n !== PAMIEC).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('message', e => {
  if (e.data !== 'sprawdz') return;
  e.waitUntil(caches.open(PAMIEC).then(async c => {
    for (const p of PLIKI) if (!await c.match(p)) await c.add(p).catch(() => {});
  }));
});

async function zSieci(req) {
  const c = await caches.open(PAMIEC);
  const zapas = () => c.match(req, { ignoreSearch: true });
  const siec = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  siec.catch(() => {});
  const limit = new Promise(ok => setTimeout(async () => ok(await zapas()), 2500));
  try { return (await Promise.race([siec, limit])) ?? await siec; }
  catch { return (await zapas()) ?? Response.error(); }
}

self.addEventListener('fetch', e => {
  const { request: req } = e, u = new URL(req.url);
  if (req.method === 'GET' && u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith(zSieci(req));
});
