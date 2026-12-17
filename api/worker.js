/* Dipbu API (Cloudflare Worker): fotoğraftan kombin bulma.
   Kullanıcının yüklediği fotoğraf Workers AI'daki bir görme modeline gönderilir; model fotoğraftaki parçaları
   (takım elbise, gömlek, çanta, ayakkabı…), renklerini, desenlerini ve kombinin tarzını yazar. Ürün eşleştirmesi
   uygulamada, Dipbu'nun kendi katalogunda yapılır: buradan ürün dönmez, yalnızca parçaların tarifi döner.
   Fotoğraf saklanmaz ve kaydedilmez (yalnızca bu isteğin süresince bellekte durur).
   Yayın: .github/workflows/api.yml (wrangler). Model, istem ve sınırlar burada. */

const MODEL_VARSAYILAN = "@cf/meta/llama-4-scout-17b-16e-instruct";
const modelAdi = env => (env && env.MODEL) || MODEL_VARSAYILAN;   // yayında değiştirilebilir (wrangler --var MODEL:…)
const IZINLI_KOKEN = /^(https:\/\/(www\.)?dipbu\.app|capacitor:\/\/localhost|ionic:\/\/localhost|https?:\/\/localhost(:\d+)?|http:\/\/127\.0\.0\.1(:\d+)?)$/;
const EN_BUYUK = 1600000;   // gövde sınırı (uygulama fotoğrafı 640 piksele küçültüp ~60 KB gönderir)

// Dipbu kategori anahtarları (data/campaigns.js PRODUCTS) ve renk paleti (tools/renk.js): model yalnızca bunlardan seçer
const KATEGORI = {
  mont: "mont, kaban, parka, trençkot, palto, şişme mont", ceket: "ceket, blazer, deri ceket, yelek", takim: "takım elbise (ceket ve pantolon birlikte)",
  triko: "kazak, hırka, triko", sweat: "sweatshirt, hoodie", gomlek: "gömlek", tisort: "tişört, polo yaka tişört, atlet", bluz: "bluz, crop, body, tunik",
  elbise: "elbise, etek, tulum", pantolon: "pantolon, jean, şort, eşofman altı, tayt", spor: "eşofman takımı, spor giyim", icgiyim: "iç giyim, mayo, bikini",
  pijama: "pijama, gecelik, ev giyimi", corap: "çorap", ayakkabi: "ayakkabı, sneaker, topuklu, loafer, sandalet, terlik, babet", bot: "bot, çizme",
  canta: "çanta, evrak çantası, sırt çantası, valiz", aksesuar: "kemer, şapka, bere, atkı, şal, eşarp, gözlük, kravat, eldiven"
};   // takı (saat, küpe, kolye) bilerek yok: fotoğrafta küçük kalır, model olmayanı "görüyordu"
const RENK = ["siyah", "beyaz", "gri", "lacivert", "mavi", "yesil", "kahve", "bej", "kirmizi", "pembe", "mor", "sari", "turuncu", "cok"];
const CINS = ["kadin", "erkek", "cocuk", "belirsiz"];

/* Model kısa ve sıkı bir JSON yazar (yanıt süresi yazılan kelime sayısıyla uzar): stil cümlesi, cinsiyet ve parçalar
   (k: kategori, r: renk, a: Türkçe tarif). "Gördüğümüz" cümlesi buradan kurulur: stil — parçaların tarifleri. */
const ISTEM = "Sen bir moda asistanısın. Fotoğraftaki kişinin üzerindeki ve elindeki giyim, ayakkabı, çanta ve aksesuar parçalarını bul. " +
  "Yalnızca fotoğrafta açıkça görünen giysi, ayakkabı ve çanta parçalarını yaz; görünmeyen ya da emin olmadığın hiçbir şeyi yazma. " +
  "Şapka, atkı, kemer, gözlük, kravat gibi aksesuarı yalnızca belirgin ve büyükse yaz. Takı, saat, küpe, kolye, yüzük ve saç tokası yazma. Arka plandaki eşyaları yazma. En çok 5 parça.\n" +
  "Rengi gördüğün gibi yaz (krem, haki → bej; taba, camel → kahve); deseni yalnızca açıkça görünüyorsa yaz.\n" +
  "Her parça için önce a, sonra k ve r:\n" +
  "- a: parçanın 2-5 kelimelik Türkçe tarifi, Türkçe harflerle (ş, ğ, ı, ö, ü, ç): ton + renk + desen/malzeme + parça adı (ör. \"açık gri ekose takım elbise\", \"siyah deri evrak çantası\", \"yeşil triko\", \"bej trençkot\")\n" +
  "- k: kategori, şu anahtarlardan TAM OLARAK biri: " + Object.entries(KATEGORI).map(([k, v]) => k + " (" + v + ")").join("; ") + "\n" +
  "- r: renk, şu anahtarlardan TAM OLARAK biri: " + RENK.join(", ") + " (birden çok belirgin renk ya da desenliyse cok)\n" +
  "Ayrıca:\n" +
  "- cinsiyet: kadin, erkek, cocuk ya da belirsiz (kıyafetlerden anlaşılıyorsa)\n" +
  "- stil: kombinin tarzı, en çok 5 kelimelik Türkçe ifade (ör. \"Şık bir iş kombini\", \"Rahat bir günlük kombin\", \"Spor bir kombin\")\n" +
  "Fotoğrafta giyim yoksa parcalar boş liste olsun. Yalnızca JSON döndür.";

/* Alan sırası bilerek böyle: model önce gördüğünü serbestçe tarif eder (a), sonra listeden seçer (k, r); stil en sonda.
   Önce listeden seçtirince model tarifi seçtiği renge uyduruyordu ("beyaz kot pantolon"). */
const SEMA = {
  type: "object",
  properties: {
    parcalar: { type: "array", maxItems: 5, items: { type: "object", properties: {
      a: { type: "string" }, k: { type: "string", enum: Object.keys(KATEGORI) }, r: { type: "string", enum: RENK } },
      required: ["a", "k", "r"] } },
    cinsiyet: { type: "string", enum: CINS },
    stil: { type: "string" }
  },
  required: ["parcalar", "cinsiyet", "stil"]
};

const kisa = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
function temizle(j) {
  const parcalar = (Array.isArray(j && j.parcalar) ? j.parcalar : []).map(p => p && ({ kategori: p.k || p.kategori, renk: p.r || p.renk, arama: p.a || p.arama }))
    .filter(p => p && KATEGORI[p.kategori]).map(p => ({ kategori: p.kategori, renk: RENK.includes(p.renk) ? p.renk : "", arama: kisa(p.arama, 60) }))
    .filter((p, i, l) => l.findIndex(q => q.kategori === p.kategori && ((q.renk === p.renk && p.kategori !== "aksesuar") || q.arama.toLocaleLowerCase("tr") === p.arama.toLocaleLowerCase("tr"))) === i).slice(0, 5);   // aynı parça iki kez yazılmışsa bir kez
  let stil = kisa(j && (j.stil || j.ozet), 60).replace(/[.\s—–-]+$/, "");
  // "günlük bir kombini" yanlış, "iş kombini" doğru: önündeki kelime ad değilse "kombin"
  stil = stil.replace(/(\S+)\s+kombini$/i, (m, on) => /^(iş|ofis|gece|plaj|düğün|davet|spor|kış|yaz|okul|tatil|sonu|parti|yürüyüş|seyahat)$/i.test(on) ? m : on + " kombin");
  if (stil) stil = stil.charAt(0).toLocaleUpperCase("tr") + stil.slice(1);   // "basit günlük kombin" → "Basit günlük kombin"
  const adlar = parcalar.map(p => p.arama).filter(Boolean), liste = adlar.length > 1 ? adlar.slice(0, -1).join(", ") + " ve " + adlar[adlar.length - 1] : adlar.join("");
  const ozet = parcalar.length ? (stil ? stil + " — " : "") + liste + "." : "Fotoğrafta aranabilecek bir giyim parçası görmedik.";
  return { ozet, cinsiyet: CINS.includes(j && j.cinsiyet) ? j.cinsiyet : "belirsiz", parcalar };
}
function jsonBul(t) {
  if (t && typeof t === "object") return t;
  const s = String(t || ""), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}
async function modelSor(env, resim, semali) {
  const mesaj = [{ role: "system", content: ISTEM }, { role: "user", content: [
    { type: "text", text: "Bu fotoğraftaki kombini çıkar." }, { type: "image_url", image_url: { url: resim } }] }];
  const o = { messages: mesaj, max_tokens: 300, temperature: 0.1 };
  if (semali) o.response_format = { type: "json_schema", json_schema: SEMA };   // şemasız da çalışır: yanıt metninden JSON ayıklanır
  const r = await env.AI.run(modelAdi(env), o);
  return jsonBul(r && (r.response !== undefined ? r.response : r));
}

const cevap = (govde, durum, koken) => new Response(JSON.stringify(govde), { status: durum || 200, headers: Object.assign({
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, koken ? { "access-control-allow-origin": koken, vary: "Origin" } : {}) });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), koken = req.headers.get("origin") || "", izinli = IZINLI_KOKEN.test(koken) ? koken : "";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: izinli ? {
      "access-control-allow-origin": izinli, "access-control-allow-methods": "POST, GET, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "Origin" } : {} });
    if (url.pathname === "/saglik") return cevap({ ok: true, model: modelAdi(env) }, 200, izinli);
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
      const j = await modelSor(env, resim, url.searchParams.get("sema") !== "0");
      if (!j) return cevap({ hata: "Fotoğraf çözümlenemedi. Başka bir fotoğrafla dene." }, 502, izinli);
      return cevap(temizle(j), 200, izinli);
    } catch (e) {
      const m = String((e && e.message) || e);
      return cevap({ hata: /neuron|limit|quota|capacity|3036|4006/i.test(m) ? "Fotoğraf araması bugünlük doldu. Yarın yeniden dene." : "Fotoğraf çözümlenemedi. Biraz sonra yeniden dene.", ayrinti: m.slice(0, 160) }, 503, izinli);
    }
  }
};
