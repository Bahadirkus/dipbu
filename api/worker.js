/* Dipbu API (Cloudflare Worker): fotoğraftan kombin bulma.
   Kullanıcının yüklediği fotoğraf Workers AI'daki bir görme modeline gönderilir; model fotoğraftaki parçaları
   (takım elbise, gömlek, çanta, ayakkabı…), renklerini, desenlerini ve kombinin tarzını yazar. Ürün eşleştirmesi
   uygulamada, Dipbu'nun kendi katalogunda yapılır: buradan ürün dönmez, yalnızca parçaların tarifi döner.
   Fotoğraf saklanmaz ve kaydedilmez (yalnızca bu isteğin süresince bellekte durur).
   Yayın: .github/workflows/api.yml (wrangler). Model, istem ve sınırlar burada. */

const MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
const IZINLI_KOKEN = /^(https:\/\/(www\.)?dipbu\.app|capacitor:\/\/localhost|ionic:\/\/localhost|https?:\/\/localhost(:\d+)?|http:\/\/127\.0\.0\.1(:\d+)?)$/;
const EN_BUYUK = 1600000;   // gövde sınırı (uygulama fotoğrafı 1024 piksele küçültüp ~150 KB gönderir)

// Dipbu kategori anahtarları (data/campaigns.js PRODUCTS) ve renk paleti (tools/renk.js): model yalnızca bunlardan seçer
const KATEGORI = {
  mont: "mont, kaban, parka, trençkot, palto, şişme mont", ceket: "ceket, blazer, deri ceket, yelek", takim: "takım elbise (ceket ve pantolon birlikte)",
  triko: "kazak, hırka, triko", sweat: "sweatshirt, hoodie", gomlek: "gömlek", tisort: "tişört, polo yaka tişört, atlet", bluz: "bluz, crop, body, tunik",
  elbise: "elbise, etek, tulum", pantolon: "pantolon, jean, şort, eşofman altı, tayt", spor: "eşofman takımı, spor giyim", icgiyim: "iç giyim, mayo, bikini",
  pijama: "pijama, gecelik, ev giyimi", corap: "çorap", ayakkabi: "ayakkabı, sneaker, topuklu, loafer, sandalet, terlik, babet", bot: "bot, çizme",
  canta: "çanta, evrak çantası, sırt çantası, valiz", aksesuar: "kemer, şapka, bere, atkı, şal, eşarp, gözlük, kravat, cüzdan, eldiven", taki: "saat, kolye, küpe, yüzük, bileklik"
};
const RENK = ["siyah", "beyaz", "gri", "lacivert", "mavi", "yesil", "kahve", "bej", "kirmizi", "pembe", "mor", "sari", "turuncu", "cok"];
const CINS = ["kadin", "erkek", "cocuk", "belirsiz"];

const ISTEM = "Sen bir moda asistanısın. Fotoğraftaki kişinin üzerindeki ve elindeki giyim, ayakkabı, çanta ve aksesuar parçalarını bul. " +
  "Yalnızca fotoğrafta açıkça görünen parçaları yaz; görünmeyen bir şeyi tahmin etme ya da ekleme. En çok 6 parça. Arka plandaki eşyaları yazma.\n" +
  "Her parça için:\n" +
  "- ad: parçanın kısa Türkçe adı (ör. \"Takım elbise\", \"Gömlek\", \"Evrak çantası\", \"Bağcıklı ayakkabı\")\n" +
  "- kategori: şu anahtarlardan TAM OLARAK biri: " + Object.entries(KATEGORI).map(([k, v]) => k + " (" + v + ")").join("; ") + "\n" +
  "- renk: şu anahtarlardan TAM OLARAK biri: " + RENK.join(", ") + " (birden çok belirgin renk ya da desenliyse cok)\n" +
  "- ton: renk tonu, Türkçe, tek kelime ya da boş (açık, koyu, pastel…)\n" +
  "- desen: Türkçe, kısa ya da boş (düz, ekose, çizgili, puantiyeli, çiçekli, baskılı, kareli…)\n" +
  "- malzeme: görünüyorsa Türkçe kısa (deri, süet, denim, yün, triko, saten…) ya da boş\n" +
  "- arama: bu parçayı bir mağazada aramak için 2-5 kelimelik Türkçe arama (renk + desen/malzeme + parça adı; ör. \"gri ekose takım elbise\")\n" +
  "Ayrıca:\n" +
  "- cinsiyet: kadin, erkek, cocuk ya da belirsiz (kıyafetlerden anlaşılıyorsa)\n" +
  "- ozet: kombinin tarzını anlatan tek Türkçe cümle; önce tarz, sonra uzun tire, sonra parçalar (ör. \"Şık bir iş kombini — açık gri ekose takım elbise, beyaz gömlek, siyah deri evrak çantası ve siyah bağcıklı ayakkabı.\" ya da \"Rahat bir günlük kombin — …\")\n" +
  "Fotoğrafta giyim yoksa parcalar boş liste olsun ve ozet bunu söylesin. Yalnızca JSON döndür.";

const SEMA = {
  type: "object",
  properties: {
    ozet: { type: "string" },
    cinsiyet: { type: "string", enum: CINS },
    parcalar: { type: "array", maxItems: 6, items: { type: "object", properties: {
      ad: { type: "string" }, kategori: { type: "string", enum: Object.keys(KATEGORI) }, renk: { type: "string", enum: RENK },
      ton: { type: "string" }, desen: { type: "string" }, malzeme: { type: "string" }, arama: { type: "string" } },
      required: ["ad", "kategori", "renk", "arama"] } }
  },
  required: ["ozet", "cinsiyet", "parcalar"]
};

const kisa = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
function temizle(j) {
  const parcalar = (Array.isArray(j && j.parcalar) ? j.parcalar : []).filter(p => p && KATEGORI[p.kategori]).slice(0, 6).map(p => ({
    ad: kisa(p.ad, 40) || kisa(p.kategori, 20), kategori: p.kategori, renk: RENK.includes(p.renk) ? p.renk : "",
    ton: kisa(p.ton, 20), desen: kisa(p.desen, 24), malzeme: kisa(p.malzeme, 24), arama: kisa(p.arama, 60) }));
  const oz = kisa(j && j.ozet, 240).replace(/(\s)kombini(\s*[—–-])/, (m, a, b) => /(iş|spor|ofis|gece|plaj|kış|yaz|düğün|davet)\s+kombini/i.test(kisa(j && j.ozet, 240)) ? m : a + "kombin" + b);   // "günlük bir kombini —" → "kombin"
  return { ozet: oz, cinsiyet: CINS.includes(j && j.cinsiyet) ? j.cinsiyet : "belirsiz", parcalar };
}
function jsonBul(t) {
  if (t && typeof t === "object") return t;
  const s = String(t || ""), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}
async function modelSor(env, resim) {
  const mesaj = [{ role: "system", content: ISTEM }, { role: "user", content: [
    { type: "text", text: "Bu fotoğraftaki kombini çıkar." }, { type: "image_url", image_url: { url: resim } }] }];
  const r = await env.AI.run(MODEL, { messages: mesaj, max_tokens: 480, temperature: 0.1, response_format: { type: "json_schema", json_schema: SEMA } });
  return jsonBul(r && (r.response !== undefined ? r.response : r));
}

const cevap = (govde, durum, koken) => new Response(JSON.stringify(govde), { status: durum || 200, headers: Object.assign({
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, koken ? { "access-control-allow-origin": koken, vary: "Origin" } : {}) });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), koken = req.headers.get("origin") || "", izinli = IZINLI_KOKEN.test(koken) ? koken : "";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: izinli ? {
      "access-control-allow-origin": izinli, "access-control-allow-methods": "POST, GET, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "Origin" } : {} });
    if (url.pathname === "/saglik") return cevap({ ok: true, model: MODEL }, 200, izinli);
    if (url.pathname !== "/kombin" || req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
    if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
    // Kötüye kullanım sınırı: aynı adresten dakikada 8 fotoğraf (bağlama yoksa sınır atlanır)
    if (env.RL) { const { success } = await env.RL.limit({ key: req.headers.get("cf-connecting-ip") || "x" }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
    const boy = +(req.headers.get("content-length") || 0);
    if (boy > EN_BUYUK) return cevap({ hata: "Fotoğraf çok büyük." }, 413, izinli);
    let govde; try { govde = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
    const resim = String((govde && govde.resim) || "");
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(resim) || resim.length > EN_BUYUK) return cevap({ hata: "Fotoğraf okunamadı." }, 400, izinli);
    try {
      const j = await modelSor(env, resim);
      if (!j) return cevap({ hata: "Fotoğraf çözümlenemedi. Başka bir fotoğrafla dene." }, 502, izinli);
      return cevap(temizle(j), 200, izinli);
    } catch (e) {
      const m = String((e && e.message) || e);
      return cevap({ hata: /neuron|limit|quota|capacity|3036|4006/i.test(m) ? "Fotoğraf araması bugünlük doldu. Yarın yeniden dene." : "Fotoğraf çözümlenemedi. Biraz sonra yeniden dene.", ayrinti: m.slice(0, 160) }, 503, izinli);
    }
  }
};
