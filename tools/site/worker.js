/* dipbu.app: dosya adıyla bulunamayan adresler. Kurallar GitHub Pages'in bugünkü davranışıdır (22 Aralık 2026'da canlıda ölçüldü):
     /            → index.html
     /klasor/     → klasor/index.html
     /ara         → ara.html   (aynı adda klasör de varsa sayfa önce gelir: /indirim/adidas)
     /indir       → 301 /indir/   (yalnızca içinde index.html olan klasör)
     gerisi       → 404.html, 404 koduyla
   Var olan dosyalar buraya hiç gelmez. _headers yalnızca doğrudan sunulan dosyalara uygulandığı için aynı başlıklar burada yazılır. */
const BASLIK = { "access-control-allow-origin": "*" }, SURE = "max-age=600";
export default {
  async fetch(req, env) {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: { ...BASLIK, allow: "GET, HEAD" } });
    const url = new URL(req.url), yol = url.pathname;
    const al = p => env.ASSETS.fetch(new Request(new URL(p, url.origin), { method: req.method, headers: req.headers }));
    const ver = (r, durum) => {
      const h = new Headers(r.headers); for (const k in BASLIK) h.set(k, BASLIK[k]);
      if (durum === 404) { h.delete("cache-control"); h.delete("etag"); } else {
        h.set("cache-control", SURE);
        const e = h.get("etag"); if (e && !e.startsWith("W/")) h.set("etag", "W/" + e);   // güçlü etiket sıkıştırmada düşer; zayıfı kalır, değişmeyen sayfa yeniden inmez
      }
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
    // Koşullu istek 304 dönmesin: 404 sayfası her zaman gövdesiyle gider
    return ver(await env.ASSETS.fetch(new Request(new URL("/404.html", url.origin), { method: req.method })), 404);
  }
};
