/* API iki adresten çalışır (24 Aralık 2026):
     https://dipbu.app/api/...                      site ve uygulama. Site Worker'ı (tools/site/worker.js) isteği buraya aktarır.
     https://dipbu-api.dipbu-app.workers.dev/...    eski uygulama paketleri, mağaza bildirimleri ve GitHub işleri. Kapatılmaz.
   Neden: Turkcell Güvenli İnternet "Aile Profili" workers.dev adresini engelliyor, dipbu.app açık.
   Üretilen adresler (görsel, giriş dönüşü) isteğin geldiği adresten yazılır (url.kok). */
export const ON = "/api", ESKI_KOK = "https://dipbu-api.dipbu-app.workers.dev", YENI_KOK = "https://dipbu.app/api";
export function adresCoz(req) {
  const url = new URL(req.url); url.kok = url.origin; let koken = req.headers.get("origin") || "";
  if (url.pathname.startsWith(ON + "/")) {
    url.kok += ON; url.pathname = url.pathname.slice(ON.length);
    // Tarayıcı aynı adrese giden GET isteğine Origin yazmaz: sayfanın kendi isteği olduğu buradan anlaşılır
    if (!koken && (req.headers.get("sec-fetch-site") === "same-origin" || (req.headers.get("referer") || "").startsWith(url.origin + "/"))) koken = url.origin;
  }
  return { url, koken };
}
