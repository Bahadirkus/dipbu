/* Dipbu service worker
   Kural: önce ağ (her zaman en güncel veri); ağ yoksa ya da sunucu o an hata verirse (yayın sürerken eksik dosya, 404/5xx)
   son kaydedilen geçerli kopya. Böylece veri yenilenirken ekran boş kalmaz; eski veri yalnızca yenisi alınamazken görünür. */
const CACHE = "dipbu-v122";
const SHELL = ["./", "index.html", "404.html", "manifest.webmanifest", "assets/style.css", "assets/app.js", "data/campaigns.js", "data/products.js",
  "assets/logo.svg", "assets/favicon.svg", "assets/icon-192.png", "assets/fonts/outfit-latin.woff2", "assets/fonts/outfit-latin-ext.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Aynı dosyanın yalnızca son kopyası durur. Ürün listesi her yenilemede başka ?v= ile iner; eskiler silinmeyince hem birikiyor hem de
   bağlantı kopunca (ignoreSearch) ilk kaydedilen, yani en eski fiyat listesi geliyordu. Önce yenisi yazılır, sonra eskiler silinir. */
async function sakla(req, res) {
  const c = await caches.open(CACHE); await c.put(req, res);
  for (const k of await c.keys(req, { ignoreSearch: true })) if (k.url !== req.url) await c.delete(k);
}
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;   // mağaza logoları ve dış bağlantılar tarayıcıya bırakılır
  if (url.pathname.startsWith("/api/")) return;   // hesap, jeton ve giriş cevapları saklanmaz
  if (url.pathname === "/git" || url.pathname === "/git.html") return;   // mağazaya yönlendirme sayfası önbelleğe alınmaz
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); e.waitUntil(sakla(req, copy).catch(() => {})); return res; }
      if (req.mode === "navigate" && res && res.status === 404) return res;   // gerçekten olmayan sayfa
      return caches.match(req, { ignoreSearch: true }).then(hit => hit || res);   // geçici hata: son geçerli kopya
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === "navigate" ? caches.match(url.pathname === "/" ? "index.html" : "404.html") : Response.error())))
  );
});
