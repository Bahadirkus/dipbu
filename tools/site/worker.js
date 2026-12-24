/* dipbu.app: dosya adıyla bulunamayan adresler. Kurallar GitHub Pages'in bugünkü davranışıdır (22 Aralık 2026'da canlıda ölçüldü):
     /            → index.html
     /klasor/     → klasor/index.html
     /ara         → ara.html   (aynı adda klasör de varsa sayfa önce gelir: /indirim/adidas)
     /indir       → 301 /indir/   (yalnızca içinde index.html olan klasör)
     /k/KOD       → index.html, 200 (davet bağlantısı; GitHub Pages'te 404.html idi)
     /api/...     → dipbu-api Worker'ı (dosyadan önce gelir)
     gerisi       → 404.html, 404 koduyla
   Var olan dosyalar buraya hiç gelmez. _headers yalnızca doğrudan sunulan dosyalara uygulandığı için aynı başlıklar burada yazılır. */
const BASLIK = { "access-control-allow-origin": "*" }, SURE = "max-age=600";
export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname.startsWith("/api/")) return env.API.fetch(req);   // API (api/adres.js); Turkcell Aile Profili workers.dev'i engelliyor
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: { ...BASLIK, allow: "GET, HEAD" } });
    const url = new URL(req.url), yol = url.pathname;
    const al = p => env.ASSETS.fetch(new Request(new URL(p, url.origin), { method: req.method, headers: req.headers }));
    const ver = (r, durum) => {
      const h = new Headers(r.headers); for (const k in BASLIK) h.set(k, BASLIK[k]);
      if (durum === 404) { h.delete("cache-control"); h.delete("etag"); } else h.set("cache-control", SURE);
      if (url.hostname.endsWith(".workers.dev")) h.set("x-robots-tag", "noindex");
      return new Response(r.body, { status: durum || r.status, headers: h });
    };
    const var_ = r => r.status === 200 || r.status === 304;
    if (!yol.startsWith("//")) {
      let r = await al(yol.endsWith("/") ? yol + "index.html" : yol + ".html"); if (var_(r)) return ver(r);
      if (!yol.endsWith("/")) {
        r = await al(yol + "/index.html");
        if (var_(r)) return new Response(null, { status: 301, headers: { ...BASLIK, location: url.origin + yol + "/" + url.search, "cache-control": SURE } });
      }
    }
    /* Davet bağlantısı (dipbu.app/k/KOD): sayfa dosyası yoktur, kodu app.js okur. Ana sayfa 200 ile gider ki paylaşılınca önizleme çıksın.
       Yalnız rakam olan /k/12 paylaşılan gönderidir (tools/sosyal/sayfa.js dosyasını yazar); dosyası yoksa 404 kalır. */
    const davet = /^\/k\/(?!\d+$)[A-Za-z0-9_-]{2,24}$/.test(yol) && await env.ASSETS.fetch(new Request(new URL("/index.html", url.origin)));
    if (davet && davet.status === 200) {
      const h = new Headers({ ...BASLIK, "content-type": davet.headers.get("content-type") || "text/html; charset=utf-8", "cache-control": SURE, "x-robots-tag": "noindex" });
      const g = (await davet.text()).replace("<head>", '<head>\n  <base href="/">').replace(/(<meta property="og:url" content=")[^"]*/, "$1" + url.origin + yol);
      return new Response(req.method === "HEAD" ? null : g, { status: 200, headers: h });
    }
    // Koşullu istek 304 dönmesin: 404 sayfası her zaman gövdesiyle gider
    return ver(await env.ASSETS.fetch(new Request(new URL("/404.html", url.origin), { method: req.method })), 404);
  }
};
