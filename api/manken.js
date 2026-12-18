/* Dipbu "Mankende gör": kombinin seçili ürünlerini sabit bir yapay zeka mankenine giydirir.

   Kullanıcının fotoğrafı ya da yüzü kullanılmaz. Girdi yalnızca ürünlerin mağaza fotoğraflarıdır (Dipbu katalogundaki
   adresler; başka sunucudan görsel alınmaz). Çıktı temsili bir görseldir; uygulama bunu açıkça yazar.

   Model: Workers AI FLUX.2 [klein] 4B (en çok 4 referans görsel, her biri 512x512'den küçük olmalı).
   Ürün fotoğrafları Images bağlamasıyla 504 piksele (512'nin altı, tek kare) küçültülür. Fiyat (Aralık 2026): girdi kare başına $0.000059,
   çıktı 512x512 kare başına $0.000287 → 768x1024 görsel + 4 ürün ≈ $0.0014 (≈125 neuron).

   Önbellek: aynı cinsiyet + aynı ürün fotoğrafları = aynı anahtar. Görsel o anahtarın Durable Object'inde saklanır,
   ikinci kez üretilmez; kombine kim bakarsa aynı görseli görür. Günlük üretim sınırı MANKEN_GUNLUK (varsayılan 40):
   Workers AI'ın ücretsiz günlük payı (10.000 neuron) fotoğraftan kombin ve asistanla ortaktır.

   Uç noktalar:
     POST /manken { cins: "kadin" | "erkek", urunler: [{ img, ad, k }] }  → { resim: "<adres>", yeni }
     GET  /manken/<anahtar>.jpg                                          → görsel (30 gün önbellek) */
import { DurableObject } from "cloudflare:workers";

const MODEL_MANKEN = "@cf/black-forest-labs/flux-2-klein-4b";
const ISTEM_SURUM = "3";   // istem değişince artırılır: önbellek anahtarı değişir, eski görsel gösterilmez
const EN_COK_URUN = 4, GIRDI_PIKSEL = 504, EN_BUYUK_GIRDI = 6e6, EN_BUYUK_CIKTI = 1.9e6;
// Dipbu katalogundaki ürün fotoğraflarının sunucuları (data/katalog/*.js "ib" alanları)
const GORSEL_SUNUCU = /(^|\.)(mncdn\.com|akinoncloudcdn\.com|cdn\.shopify\.com|images\.puma\.com|hatemoglu\.com|konyalisaat\.com\.tr|saatvesaat\.com\.tr)$/;
const KAT_AD = { mont: "coat", ceket: "jacket", takim: "suit", triko: "knitwear", sweat: "sweatshirt", gomlek: "shirt", tisort: "t-shirt", bluz: "blouse",
  elbise: "dress or skirt", pantolon: "trousers", spor: "sportswear", ayakkabi: "shoes", bot: "boots", canta: "bag", aksesuar: "accessory", taki: "jewelry", corap: "socks" };

export const mankenAnahtar = async (cins, imgs) => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ISTEM_SURUM + "|" + cins + "|" + imgs.slice().sort().join("|")));
  return [...new Uint8Array(b)].slice(0, 16).map(x => x.toString(16).padStart(2, "0")).join("");
};

// İsteği denetler: { cins, urunler } ya da hata metni
export function mankenIstek(g) {
  if (!g || (g.cins !== "kadin" && g.cins !== "erkek")) return "Manken yalnızca kadın ve erkek kombininde var.";
  const l = Array.isArray(g.urunler) ? g.urunler.slice(0, EN_COK_URUN) : [];
  const urunler = [];
  for (const u of l) {
    let a; try { a = new URL(String(u && u.img || "")); } catch (e) { return "Ürün fotoğrafı okunamadı."; }
    if (a.protocol !== "https:" || !GORSEL_SUNUCU.test(a.hostname)) return "Bu ürünün fotoğrafı kullanılamıyor.";
    urunler.push({ img: a.toString(), ad: String(u.ad || "").replace(/[^\p{L}\p{N} .,'&-]/gu, " ").slice(0, 60).trim(), k: KAT_AD[u.k] ? u.k : "" });
  }
  if (urunler.length < 2) return "Mankende göstermek için en az iki parça gerekli.";
  return { cins: g.cins, urunler };
}

const istem = (cins, urunler) =>
  "Full-body e-commerce catalog photo of one adult " + (cins === "kadin" ? "female" : "male") + " fashion model standing straight, facing the camera, " +
  "relaxed natural pose, arms by the sides, plain light grey studio background, soft even studio lighting, sharp focus, photorealistic. " +
  "The model wears exactly these products and nothing else visible: " +
  urunler.map((u, i) => "the " + (KAT_AD[u.k] || "item") + " from image " + i + (u.ad ? " (" + u.ad + ")" : "")).join("; ") + ". " +
  "Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length and cut. Do not invent extra garments, logos or text. " +
  "If an item is a bag, the model holds it or carries it on the shoulder. " +
  "Do not add anything that is not in the reference images: no sunglasses, glasses, hat, jewelry, watch, belt, scarf, extra jacket or visible undershirt. " +
  "Neutral calm face, no text, no watermark.";

const tip = b => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : b[0] === 0x52 && b[8] === 0x57 ? "image/webp" : "";
const b64 = s => { const t = atob(s); const a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };

// Mağaza CDN'leri küçük boyut verebilir (ör. mnresize/400/400); modele gitmeden önce 1000 px'lik sürüm istenir. Fiyat değişmez.
function buyukKaynak(u) {
  try {
    const a = new URL(u);
    if (/\.mncdn\.com$/.test(a.hostname)) { a.pathname = a.pathname.replace(/^\/mnresize\/\d+\/(\d+|-)\//, "/mnresize/1000/-/"); return a.toString(); }
    if (a.hostname === "cdn.shopify.com") { a.searchParams.set("width", "1000"); return a.toString(); }
    if (a.hostname === "images.puma.com") return u.replace(/\/w\/\d+\/h\/\d+\//, "/w/1000/h/1000/");
  } catch (e) {}
  return u;
}
async function urunGorseli(env, url) {
  let r = await fetch(buyukKaynak(url), { headers: { accept: "image/jpeg,image/png,image/webp,image/*" }, cf: { cacheTtl: 86400 } });
  if (!r.ok && buyukKaynak(url) !== url) r = await fetch(url, { headers: { accept: "image/jpeg,image/png,image/webp,image/*" }, cf: { cacheTtl: 86400 } });
  if (!r.ok || !r.body) throw new Error("gorsel " + r.status);
  const boy = +(r.headers.get("content-length") || 0); if (boy > EN_BUYUK_GIRDI) throw new Error("gorsel buyuk");
  const out = await env.IMAGES.input(r.body).transform({ width: GIRDI_PIKSEL, height: GIRDI_PIKSEL, fit: "pad", background: "#ffffff" }).output({ format: "image/jpeg", quality: 88 });
  return new Uint8Array(await out.response().arrayBuffer());
}

export class Manken extends DurableObject {
  // Bu nesne tek bir kombinin (anahtarın) görselini tutar; "sayac|YYYY-MM-DD" adlı nesne günlük üretimi sayar.
  // bak: sınır dolmadı mı (saymaz); say: başarılı üretimden sonra bir artırır. Başarısız deneme sınırdan yemez.
  async bak(sinir) { return ((await this.ctx.storage.get("n")) || 0) < sinir; }
  async say() {
    const n = (await this.ctx.storage.get("n")) || 0;
    await this.ctx.storage.put("n", n + 1);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 3 * 864e5);
    return true;
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
  async oku() { const v = await this.ctx.storage.get("img"); return v ? { tip: (await this.ctx.storage.get("tip")) || "image/jpeg", veri: v } : null; }
  async var_() { return !!(await this.ctx.storage.get("tip")); }
  async olustur(istek, sinir, gun) {
    if (await this.var_()) return { ok: true, yeni: false };
    if (this.isliyor) return this.isliyor;   // aynı anda gelen aynı kombin bir kez üretilir
    this.isliyor = (async () => {
      try {
        const sayac = this.env.MANKEN.get(this.env.MANKEN.idFromName("sayac|" + gun));
        if (!(await sayac.bak(sinir))) return { ok: false, hata: "Mankende gösterim bugünlük doldu. Yarın yeniden dene.", durum: 429 };
        const girdi = await Promise.all(istek.urunler.map(u => urunGorseli(this.env, u.img)));
        const form = new FormData();
        form.append("prompt", istem(istek.cins, istek.urunler));
        girdi.forEach((b, i) => form.append("input_image_" + i, new Blob([b], { type: "image/jpeg" }), "urun" + i + ".jpg"));
        form.append("width", "768"); form.append("height", "1024");
        const fr = new Response(form);
        const cik = await this.env.AI.run((this.env.MODEL_MANKEN || MODEL_MANKEN), { multipart: { body: fr.body, contentType: fr.headers.get("content-type") } });
        const s = cik && (cik.image || (cik.result && cik.result.image));
        if (!s) return { ok: false, hata: "Görsel üretilemedi. Biraz sonra yeniden dene.", durum: 502 };
        let veri = b64(String(s).replace(/^data:[^,]+,/, "")), t = tip(veri);
        if (t !== "image/jpeg" || veri.length > EN_BUYUK_CIKTI) {   // PNG ya da büyükse JPEG'e çevrilir (saklama sınırı 2 MB)
          const o = await this.env.IMAGES.input(new Blob([veri]).stream()).output({ format: "image/jpeg", quality: 86 });
          veri = new Uint8Array(await o.response().arrayBuffer()); t = "image/jpeg";
        }
        await this.ctx.storage.put({ img: veri.buffer, tip: t, at: Date.now() });
        await sayac.say();
        return { ok: true, yeni: true };
      } catch (e) {
        const m = String((e && e.message) || e);
        return { ok: false, durum: 503, ayrinti: m.slice(0, 160),
          hata: /neuron|limit|quota|capacity|3036|4006|9422/i.test(m) ? "Mankende gösterim bugünlük doldu. Yarın yeniden dene." : /gorsel/.test(m) ? "Ürün fotoğrafı alınamadı. Başka bir ürünle dene." : "Görsel üretilemedi. Biraz sonra yeniden dene." };
      } finally { this.isliyor = null; }
    })();
    return this.isliyor;
  }
}

// Worker'dan çağrılır: POST /manken ve GET /manken/<anahtar>.jpg
export async function mankenUcu(req, env, url, cevap, izinli) {
  if (!env.MANKEN || !env.IMAGES) return cevap({ hata: "Mankende gösterim şu an kapalı." }, 503, izinli);
  const m = url.pathname.match(/^\/manken\/([0-9a-f]{32})\.jpg$/);
  if (m && req.method === "GET") {
    const o = await env.MANKEN.get(env.MANKEN.idFromName("k|" + m[1])).oku();
    if (!o) return new Response("yok", { status: 404 });
    return new Response(o.veri, { headers: { "content-type": o.tip, "cache-control": "public, max-age=2592000, immutable", "access-control-allow-origin": "*" } });
  }
  if (url.pathname !== "/manken" || req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
  if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
  let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
  const ist = mankenIstek(g);
  if (typeof ist === "string") return cevap({ hata: ist }, 400, izinli);
  const anahtar = await mankenAnahtar(ist.cins, ist.urunler.map(u => u.img));
  const adres = url.origin + "/manken/" + anahtar + ".jpg";
  const nes = env.MANKEN.get(env.MANKEN.idFromName("k|" + anahtar));
  if (await nes.var_()) return cevap({ resim: adres, yeni: false }, 200, izinli);
  // Önbellekte yoksa yeni üretim: adres başına dakikalık sınır (RL) ve günlük toplam sınır
  if (env.RL) { const { success } = await env.RL.limit({ key: "m|" + (req.headers.get("cf-connecting-ip") || "x") }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
  const sinir = Math.max(0, +(env.MANKEN_GUNLUK || 40)), gun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const s = await nes.olustur(ist, sinir, gun);
  if (!s.ok) return cevap({ hata: s.hata, ayrinti: s.ayrinti }, s.durum || 503, izinli);
  return cevap({ resim: adres, yeni: !!s.yeni }, 200, izinli);
}
