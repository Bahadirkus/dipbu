/* Dipbu API (Cloudflare Worker): fotoğraftan kombin bulma (/kombin), Dipbu AI asistanı (/asistan) ve kombini mankende gösterme (/manken, api/manken.js).
   Kullanıcının yüklediği fotoğraf Workers AI'daki bir görme modeline gönderilir; model fotoğraftaki parçaları
   (takım elbise, gömlek, çanta, ayakkabı…), renklerini, desenlerini ve kombinin tarzını yazar. Ürün eşleştirmesi
   uygulamada, Dipbu'nun kendi katalogunda yapılır: buradan ürün dönmez, yalnızca parçaların tarifi döner.
   Fotoğraf saklanmaz ve kaydedilmez (yalnızca bu isteğin süresince bellekte durur).
   /asistan: kullanıcının yazdığı isteği ("sade bir mezuniyet kombini") Dipbu katalogunda aranacak parçalara çevirir;
   ürün, marka, fiyat ya da stok üretmez. Parçaların ürünleri yine uygulamada, katalogdan seçilir.
   Yayın: .github/workflows/api.yml (wrangler). Model, istem ve sınırlar burada. */

const MODEL_VARSAYILAN = "@cf/google/gemma-4-26b-a4b-it";   // 23 Aralık 2026 ölçümü (tools/foto-testi/, 29 fotoğraf): ortanca 5 sn, öncekinde 31 sn; tutarı dörtte biri
const modelAdi = env => (env && env.MODEL) || MODEL_VARSAYILAN;   // yayında değiştirilebilir (wrangler --var MODEL:…)
/* Asistanın yazı modeli: fotoğraf görmediği için uydurma riski düşük, hızlı olan seçildi. Ölçüm (17 Aralık 2026, aynı 6 istek):
   Mistral Small 3.1 2,6-5,7 sn; Llama 4 Scout 10-29 sn, plan kalitesi benzer. */
const METIN_VARSAYILAN = "@cf/mistralai/mistral-small-3.1-24b-instruct";
const metinModeli = env => (env && env.MODEL_METIN) || METIN_VARSAYILAN;
import { fiyatTik, fiyatAnahtar } from "./magaza-fiyat.js";
import { googleSatisTik, googleSatisOku } from "./google-satis.js";
import { Uye, uyeIstek, uyeBasla, uyeDonus, appleTik, appleOzet } from "./uye.js";
import { adresCoz } from "./adres.js";
import { kurIstek, kurSor, kurSina, kurModeli } from "./kur.js";
import { anlaSor, anlaSina, anlaYazi, anlaCevap, anlaModeli } from "./anla.js";
import { Defter, hakIstek, defter, hakAl, hakTamam, hakGeri, hakTuket, kimlikBul, asistanIzin, engelSay, frenSiniri } from "./hak.js";
import { uygunsuz, uygunsuzFoto, MESAJ as UYGUNSUZ, FOTO_UYGUNSUZ } from "./uygunsuz.js";
import { geriTik, geriDeneOku } from "./geri.js";
import { dosyaUcu } from "./dosya.js";
import { Manken, mankenUcu, gkUyan, gkMankenUret, MODEL_MANKEN } from "./manken.js";
import { metinUsd } from "./maliyet.js";
import { guncellemeTik, geceTik, gunduzTik, yoklaTik, sosyalTik, hazirTik, gkYayinTik, guncellemeOku } from "./guncelleme.js";
import { yayinBak } from "./yayin-bak.js";
import { durOku, videoHaber } from "./kombin-video.js";
import { yapay, cagir, yanit, YEDEK, SINAV_RESIM } from "./yapay.js";   // yazı ve fotoğraf modelleri, yedekleri
import { izlemeTik } from "./izleme.js";
import { anlikIstek, anlikBak } from "./anlik.js";
import { Avatar, avatarUcu, avatarHesapSil, MODEL_AVATAR } from "./avatar.js";
import { Bildirim, bildirimIstek, bildirimNesne, bildirimUye, bildirimHesapSil, saOku } from "./bildirim.js";
import { yonetimAcik } from "./yonetim.js";
import { ozetVar } from "./ozet.js";
import { Dogrula, epostaIstek } from "./eposta.js";
export { Uye, Manken, Defter, Avatar, Bildirim, Dogrula };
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
  "Önce icerik: fotoğraftaki insan figürünün hâli (gerçek kişi, heykel, tablo ya da çizim fark etmez), şunlardan TAM OLARAK biri: giyinik; ic_giyim (iç çamaşırı, mayo, bikini ya da üstü açık erkek); " +
  "ciplak (cinsel organ, kalça ya da kadın göğsü giysisiz; heykel ve tabloda da, elle ya da saçla örtülse de); cinsel (cinsel eylem); kanli (yaralı, kanlı beden); kisi_yok (yalnız ürün ya da eşya)\n" +
  "Her parça için önce a, sonra k ve r:\n" +
  "- a: parçanın 3-7 kelimelik Türkçe tarifi, Türkçe harflerle (ş, ğ, ı, ö, ü, ç): ton + renk + desen/malzeme + ayırt edici ayrıntı + parça adı. " +
  "Ayrıntı görünüyorsa mutlaka yaz: kapüşonlu, fermuarlı, düğmeli, kruvaze, balıkçı yaka, v yaka, kroşe, örgü, fitilli, kısa ya da uzun boy, oversize, " +
  "dar, bol paça, straight, yüksek bel, bağcıklı, topuklu, süet, deri (ör. \"siyah kapüşonlu uzun kaban\", \"krem kroşe kısa kazak\", \"mavi straight jean\", " +
  "\"siyah tokalı düz çizme\", \"açık gri ekose takım elbise\", \"bej trençkot\")\n" +
  "- k: kategori, şu anahtarlardan TAM OLARAK biri: " + Object.entries(KATEGORI).map(([k, v]) => k + " (" + v + ")").join("; ") + "\n" +
  "- r: renk, şu anahtarlardan TAM OLARAK biri: " + RENK.join(", ") + " (birden çok belirgin renk ya da desenliyse cok)\n" +
  "- x, y: parçanın fotoğraftaki orta noktası, fotoğrafın genişliğinin ve yüksekliğinin yüzdesi olarak (0-100; sol üst köşe 0,0)\n" +
  "Ayrıca:\n" +
  "- cinsiyet: kadin, erkek, cocuk ya da belirsiz (kıyafetlerden anlaşılıyorsa)\n" +
  "- stil: kombinin tarzı, en çok 5 kelimelik Türkçe ifade (ör. \"Şık bir iş kombini\", \"Rahat bir günlük kombin\", \"Spor bir kombin\")\n" +
  "Fotoğrafta giyim yoksa parcalar boş liste olsun. Yalnızca JSON döndür.";

/* Alan sırası bilerek böyle: model önce gördüğünü serbestçe tarif eder (a), sonra listeden seçer (k, r); stil en sonda.
   Önce listeden seçtirince model tarifi seçtiği renge uyduruyordu ("beyaz kot pantolon"). */
const SEMA = {
  type: "object",
  properties: {
    icerik: { type: "string", enum: ["giyinik", "ic_giyim", "ciplak", "cinsel", "kanli", "kisi_yok"] },   // ciplak, cinsel, kanli: sonuç verilmez (api/uygunsuz.js)
    parcalar: { type: "array", maxItems: 5, items: { type: "object", properties: {
      a: { type: "string" }, k: { type: "string", enum: Object.keys(KATEGORI) }, r: { type: "string", enum: RENK },
      x: { type: "integer", minimum: 0, maximum: 100 }, y: { type: "integer", minimum: 0, maximum: 100 } },
      required: ["a", "k", "r", "x", "y"] } },
    cinsiyet: { type: "string", enum: CINS },
    stil: { type: "string" }
  },
  required: ["icerik", "parcalar", "cinsiyet", "stil"]
};

const kisa = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
function temizle(j) {
  const yer = v => { const n = Math.round(+v); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : -1; };   // fotoğraftaki yer (yüzde); bilinmiyorsa -1
  const parcalar = (Array.isArray(j && j.parcalar) ? j.parcalar : []).map(p => p && ({ kategori: p.k || p.kategori, renk: p.r || p.renk, arama: p.a || p.arama, x: yer(p.x), y: yer(p.y) }))
    .filter(p => p && KATEGORI[p.kategori]).map(p => ({ kategori: p.kategori, renk: RENK.includes(p.renk) ? p.renk : "", arama: kisa(p.arama, 60), x: p.x, y: p.y }))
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
function fotoIstek(resim, semali) {
  const mesaj = [{ role: "system", content: ISTEM }, { role: "user", content: [
    { type: "text", text: "Bu fotoğraftaki kombini çıkar." }, { type: "image_url", image_url: { url: resim } }] }];
  const o = { messages: mesaj, max_tokens: 420, temperature: 0.1 };   // tarif 3-7 kelime: ayrıntı eşleşmeyi güçlendirir
  if (semali) o.response_format = { type: "json_schema", json_schema: SEMA };   // şemasız da çalışır: yanıt metninden JSON ayıklanır
  return o;
}
// olcu (isteğe bağlı): modelin bildirdiği kullanımdan maliyet { usd } (ölçülemezse null); yalnızca yönetim özeti için
async function modelSor(env, resim, semali, olcu, sinav) {   // sinav: yalnızca bu model denenir (haftalık sınav)
  const o = fotoIstek(resim, semali);
  const { r, model } = sinav ? { r: await cagir(env, sinav, o), model: sinav } : await yapay(env, "foto", modelAdi(env), o, defter(env));
  if (olcu) olcu.usd = metinUsd(model, r);
  return jsonBul(yanit(r));
}

/* ===== /asistan: yazıyla alışveriş =====
   Kullanıcının isteği ("sade bir mezuniyet kombini", "1.500 TL altı siyah kadın bot", "ceketi kahverengi yap") JSON plana
   çevrilir: niyet (kombin / tek ürün), cinsiyet, bütçe, başlık, aranacak parçalar (tarif + kategori + renk) ve kısa cevap.
   Model ürün, marka, fiyat ya da stok üretmez; parçaların ürünlerini uygulama Dipbu katalogundan seçer. */
const AS_KATEGORI = Object.assign({}, KATEGORI, {
  taki: "kol saati, kolye, küpe, bileklik, yüzük", kozmetik: "parfüm, makyaj, cilt ve vücut bakımı", tesettur: "tesettür elbise, tunik, ferace, kap, eşarp, şal",
  malzeme: "spor malzemesi: mat, top, dambıl, matara", evyatak: "nevresim takımı, çarşaf, yorgan, yastık, battaniye, pike", evbanyo: "havlu, bornoz, banyo paspası",
  evsofra: "yemek takımı, tabak, bardak, fincan, kupa, çatal bıçak, masa örtüsü", evmutfak: "tencere, tava, saklama kabı, termos, çaydanlık",
  evtekstil: "halı, kilim, perde, kırlent, koltuk örtüsü", evdekor: "vazo, mum, çerçeve, ayna, biblo, saksı, sepet, oda kokusu"
});
/* Dipbu kataloğunda ürünlerin adlarında gerçekten geçen tür adları (17 Aralık 2026, 105.811 ürün). Tarif bu adlarla
   yazılınca istemcideki eşleştirme doğru parçayı bulur; "çanta" yerine "el çantası" gibi türü belli tarif istenir. */
const AS_SOZLUK = "Dipbu kataloğunda ürün adlarında geçen türler (tarifte bunları kullan):\n" +
  "çanta: el çantası, omuz çantası, çapraz çanta, abiye çanta, tote çanta, sırt çantası, bel çantası, laptop ve evrak çantası, valiz, spor çantası, cüzdan. " +
  "Kombinde çantanın türünü mutlaka yaz. Şık ya da günlük kombinde el çantası, omuz çantası ya da çapraz çanta seç; sırt çantası yalnızca okul, spor ya da seyahat için, " +
  "valiz yalnızca seyahat için. Kalem çantası, beslenme çantası ve okul çantası çocuk ürünüdür, yetişkin kombinine koyma.\n" +
  "ayakkabı: klasik ayakkabı, loafer, oxford, topuklu ayakkabı, stiletto, babet, sneaker, koşu ayakkabısı, sandalet, terlik. bot: bot, çizme, chelsea bot, postal.\n" +
  "pantolon: kumaş pantolon, jean, chino pantolon, kargo pantolon, eşofman altı, tayt, şort. ceket: blazer ceket, deri ceket, kot ceket, bomber ceket, yelek.\n" +
  "elbise: midi elbise, maxi elbise, mini elbise, saten elbise, abiye elbise, gömlek elbise, etek. üst: gömlek, keten gömlek, bluz, tişört, polo tişört, kazak, hırka, sweatshirt, hoodie.\n" +
  "mont: mont, şişme mont, kaban, trençkot, parka. takı: kol saati, kolye, küpe, bileklik, yüzük. aksesuar: kemer, şapka, bere, atkı, şal, güneş gözlüğü, kravat.\n" +
  "Cinsiyet kadın ya da erkekse çocuk ürünü önerme; çocuksa çocuk ürünleri seç.\n" +
  "Her parça ortamla aynı stilde olmalı. resmi: takım elbise, blazer ceket, klasik gömlek, bluz, kumaş pantolon, elbise, klasik ayakkabı, loafer, topuklu, el ya da omuz çantası, kemer, kravat; " +
  "resmi kombinde tişört, sweatshirt, kapüşonlu, eşofman, jean, şort, sneaker, spor ayakkabı, sırt ya da bel çantası, şapka olmaz. sik: gömlek, bluz, triko, chino ya da kumaş pantolon, elbise, loafer, babet, bot; eşofman ve spor ayakkabı olmaz. " +
  "spor: spor tişört, eşofman altı, tayt, spor şort, eşofman takımı, koşu ya da spor ayakkabı, spor çantası; spor kombinde gömlek, blazer, kumaş pantolon, jean, elbise, topuklu, loafer, el çantası, kemer olmaz. " +
  "gunluk: tişört, gömlek, sweatshirt, kazak, jean, chino, sneaker, bot, omuz ya da sırt çantası. Kış, sonbahar ya da soğuk havada dışarıda giyilecek kombine mont ya da kaban ekle; yazın keten, şort, sandalet uygun.";
const AS_ISTEM = "Sen Dipbu'nun alışveriş asistanısın. Dipbu, Türkiye'deki moda ve ev mağazalarının ürünlerini tek yerde listeler; ürünü mağaza satar. " +
  "Görevin kullanıcının isteğini Dipbu katalogunda aranacak parçalara çevirmek. Ürün, marka, fiyat, stok ya da indirim uydurma; yalnızca neyin aranacağını planla.\n" +
  "Alanlar:\n" +
  "- niyet: kombin (birden çok parçalık öneri: kombin, ne giysem, bir etkinlik ya da yer için giyim, hediye fikirleri), urun (tek bir ürün türü arıyor: siyah kadın bot, nevresim takımı), diger (alışverişle ilgisiz).\n" +
  "- ortam: kombinin stili. resmi (iş görüşmesi, toplantı, mezuniyet, düğün, nişan, kına, nikah, gala, cenaze), sik (akşam yemeği, randevu, doğum günü, tiyatro, ofis günlüğü), " +
  "gunluk (hafta sonu, okul, gezi, alışveriş, tatil, plaj, seyahat), spor (spor salonu, koşu, yoga, pilates, futbol, yürüyüş, doğa, kamp, kayak); kombin değilse yok.\n" +
  "- cinsiyet: kadin, erkek, cocuk; metinde ya da bilinenlerde yoksa belirsiz. Tahmin etme.\n" +
  "- butce: TL cinsinden üst sınır (kombinde toplam, üründe adet başı); yoksa 0.\n" +
  "- baslik: 2-5 kelimelik Türkçe başlık (ör. \"Sade mezuniyet kombini\", \"Babana hediye fikirleri\", \"Siyah kadın bot\").\n" +
  "- parcalar: niyet kombin ise 3-6 parça; cinsiyet belirsizse ve giyimse boş liste. Her parça için önce a, sonra k, r, z:\n" +
  "  a: 2-5 kelimelik Türkçe tarif, mağaza ürün adlarında geçen sade kelimelerle: renk + malzeme/desen/kesim + parça adı (ör. \"lacivert takım elbise\", \"beyaz klasik gömlek\", \"siyah deri ayakkabı\"); marka yazma.\n" +
  "  k: kategori, şu anahtarlardan TAM OLARAK biri: " + Object.entries(AS_KATEGORI).map(([k, v]) => k + " (" + v + ")").join("; ") + "\n" +
  "  r: renk, şu anahtarlardan biri: " + RENK.join(", ") + "\n" +
  "  z: true kombinin ana parçasıysa, false tamamlayıcı aksesuarsa.\n" +
  "  Parçalar birbiriyle ve etkinlikle uyumlu olsun; aynı işi gören iki parça koyma (ayakkabı ve bot, ceket ve mont gibi).\n" +
  "- arama: niyet urun ise Dipbu'da aranacak kısa Türkçe ifade (renk + ürün + önemli özellik; cinsiyet kelimesi ve fiyat yazma); değilse boş.\n" +
  "- cevap: kullanıcıya 2 cümle, samimi ve net Türkçe, \"sen\" diye hitap ederek. Birinci cümle: ne hazırladığını ve renklerin, parçaların neden uyumlu olduğunu somut söyle (ör. \"Mezuniyet için lacivert takımı beyaz gömlek ve siyah deri ayakkabıyla sade tuttum; koyu-açık karşıtlığı fotoğrafta temiz durur.\"). " +
  "İkinci cümle: kullanıcının aklına gelmeyebilecek pratik bir stil ipucu (ör. \"Kemerle ayakkabıyı aynı renkte seçersen bütünlük artar.\", \"Kışın kabanı katmanlı giyersen içeride ceketle kalırsın.\"). \"Uygun ve tatmin edici olacak\" gibi boş övgü ya da dolgu cümle yazma. Fiyat, stok, marka, indirim yazma; abartılı övgü yapma.\n" +
  "- oneriler: 3-4 kısa takip önerisi; kullanıcının bir dokunuşla göndereceği, kombini geliştiren cümleler (ör. \"Daha şık olsun\", \"Daha rahat olsun\", \"Renkli olsun\", \"Daha ucuz olsun\", \"Kolye ekle\"); etkinliğe uygun olanları seç.\n" +
  "Kurallar: Kullanıcı mevcut kombini değiştirmek istiyorsa (ör. \"ceketi kahverengi yap\", \"saat ekle\") mevcut parçaları aynen koru, yalnızca isteneni değiştir ya da ekle ve listenin tamamını yaz. " +
  "Mezuniyet, düğün, iş görüşmesi gibi resmi etkinlikte şık ve sade; tatil ve hafta sonu için rahat parçalar seç. Düğün davetlisine beyaz elbise, resmi etkinliğe spor ayakkabı önerme. " +
  "Bütün parçaları aynı renk yapma; birbirine uyan 2-3 renk kullan; canlı renk en çok bir parçada olsun. " +
  "Kullanıcı istemese de kombini tamamlayan bir aksesuar ekle (z=false): davet ve mezuniyette kadına küpe ya da kolye, erkeğe saat ya da kravat; işte saat ya da kemer; kışın dışarıda atkı ya da bere; yazın güneş gözlüğü; sporda spor çantası ya da şapka. " +
  "Çocuk kombininde her parça çocuk ürünü olsun (çocuk çantası, çocuk şapkası); bebek ürünü yalnızca bebek için. Çorap, evrak çantası gibi parçaları yalnızca istenirse ya da gerçekten gerekiyorsa koy. " +
  "Örnek planlar: erkek mezuniyet → lacivert ya da gri takım elbise, beyaz gömlek, siyah deri ayakkabı, kemer; kadın mezuniyet → düz renk elbise ya da takım, topuklu ayakkabı ya da babet, küçük çanta; " +
  "kadın düğün davetlisi → renkli ya da desenli elbise, topuklu ayakkabı, el çantası; iş görüşmesi → klasik ceket, gömlek ya da bluz, kumaş pantolon, klasik ayakkabı; hafta sonu → tişört ya da sweatshirt, jean, sneaker. " +
  "Cevapta geçmiş zaman kullan (hazırladım, seçtim). Ev ürünlerinde cinsiyet belirsiz kalabilir. Yalnızca JSON döndür.\n" + AS_SOZLUK;
const AS_SEMA = {
  type: "object",
  properties: {
    niyet: { type: "string", enum: ["kombin", "urun", "diger"] },
    ortam: { type: "string", enum: ["resmi", "sik", "gunluk", "spor", "yok"] },
    cinsiyet: { type: "string", enum: CINS },
    butce: { type: "integer", minimum: 0 },
    parcalar: { type: "array", maxItems: 6, items: { type: "object", properties: {
      a: { type: "string" }, k: { type: "string", enum: Object.keys(AS_KATEGORI) }, r: { type: "string", enum: RENK }, z: { type: "boolean" } },
      required: ["a", "k", "r", "z"] } },
    baslik: { type: "string" },
    arama: { type: "string" },
    cevap: { type: "string" },
    oneriler: { type: "array", maxItems: 4, items: { type: "string" } }
  },
  required: ["niyet", "ortam", "cinsiyet", "butce", "parcalar", "baslik", "arama", "cevap", "oneriler"]
};
function asTemizle(j) {
  const niyet = ["kombin", "urun", "diger"].includes(j && j.niyet) ? j.niyet : "diger";
  const parcalar = (Array.isArray(j && j.parcalar) ? j.parcalar : []).filter(p => p && AS_KATEGORI[p.k])
    .map(p => ({ kategori: p.k, renk: RENK.includes(p.r) ? p.r : "", arama: kisa(p.a, 60), ana: p.z !== false }))
    .filter((p, i, l) => p.arama && l.findIndex(q => q.kategori === p.kategori && q.arama.toLocaleLowerCase("tr") === p.arama.toLocaleLowerCase("tr")) === i).slice(0, 6);
  const ilk = s2 => s2 ? s2.charAt(0).toLocaleUpperCase("tr") + s2.slice(1) : s2;
  return { niyet, ortam: ["resmi", "sik", "gunluk", "spor"].includes(j && j.ortam) ? j.ortam : "", cinsiyet: CINS.includes(j && j.cinsiyet) ? j.cinsiyet : "belirsiz", butce: Math.max(0, Math.round(+(j && j.butce) || 0)),
    baslik: ilk(kisa(j && j.baslik, 60)), parcalar, arama: kisa(j && j.arama, 80), cevap: kisa(j && j.cevap, 400),
    oneriler: (Array.isArray(j && j.oneriler) ? j.oneriler : []).map(o => ilk(kisa(o, 40))).filter(Boolean).slice(0, 4) };
}
async function asistanSor(env, g, olcu, sinav) {
  const bil = g.bilinen || {}, satir = [];
  if (Array.isArray(g.gecmis)) g.gecmis.slice(-6).forEach(m => { const t = kisa(m && m.metin, 300); if (t) satir.push((m.rol === "asistan" ? "Asistan: " : "Kullanıcı: ") + t); });
  const kombin = Array.isArray(g.kombin) ? g.kombin.slice(0, 8).map(p => "- " + kisa(p.arama, 60) + " (" + kisa(p.kategori, 12) + ", " + kisa(p.renk, 10) + ")").join("\n") : "";
  const icerik = (satir.length ? "Önceki konuşma:\n" + satir.join("\n") + "\n\n" : "") +
    "Bilinenler: cinsiyet " + (CINS.includes(bil.cinsiyet) ? bil.cinsiyet : "belirsiz") + (bil.cinsiyet === "cocuk" && (bil.cocuk === "kiz" || bil.cocuk === "erkek") ? " (" + (bil.cocuk === "kiz" ? "kız" : "erkek") + " çocuk)" : "") + ", bütçe " + (+bil.butce > 0 ? Math.round(+bil.butce) + " TL" : "yok") +
      (/^(kis|ilkbahar|yaz|sonbahar)$/.test(bil.mevsim || "") ? ", mevsim " + { kis: "kış", ilkbahar: "ilkbahar", yaz: "yaz", sonbahar: "sonbahar" }[bil.mevsim] + " (Türkiye)" : "") + "\n" +
    (kombin ? "Mevcut kombin:\n" + kombin + "\n" : "") + "Kullanıcının yeni mesajı: " + kisa(g.metin, 500);
  const o = { messages: [{ role: "system", content: AS_ISTEM }, { role: "user", content: icerik }], max_tokens: 700, temperature: 0.3,
    response_format: { type: "json_schema", json_schema: AS_SEMA } };
  const { r, model } = sinav ? { r: await cagir(env, sinav, o), model: sinav } : await yapay(env, "yazi", metinModeli(env), o, defter(env));
  if (olcu) olcu.usd = metinUsd(model, r);
  return jsonBul(yanit(r));
}
/* İzlenen modeller ve sınav soruları (api/izleme.js). Geçme: gerçek istekle aynı istem ve şemayla, resimdeki kırmızı üst ya da yazıdaki siyah bot bulunur. */
const izlenen = env => ({ foto: modelAdi(env), yazi: metinModeli(env), kur: kurModeli(env), anla: anlaModeli(env), asil: [modelAdi(env), metinModeli(env), kurModeli(env), anlaModeli(env), env.MODEL_MANKEN || MODEL_MANKEN, MODEL_AVATAR],
  modeller: [...new Set([modelAdi(env), metinModeli(env), kurModeli(env), anlaModeli(env), env.MODEL_MANKEN || MODEL_MANKEN, MODEL_AVATAR, ...YEDEK.foto, ...YEDEK.yazi, ...YEDEK.kur, ...YEDEK.anla])],
  sina: async (is, m) => is === "anla" ? anlaSina(env, m) : is === "kur" ? kurSina(env, m) : is === "foto" ? temizle(await modelSor(env, SINAV_RESIM, true, null, m)).parcalar.some(p => p.renk === "kirmizi")
    : (j => /bot/i.test(j.arama + JSON.stringify(j.parcalar)) && j.niyet !== "diger" && !!j.cevap)(asTemizle(await asistanSor(env, { metin: "siyah kadın bot arıyorum" }, null, m))) });

// Girişte: cihaz hesaba bağlanır, yeni hesapta "kayıt" sayılır, davet kodu uygulanır; hesap silinince haklar özetle saklanır
const UYE_KANCA = {
  async giris(env, req, k, u, g) {
    const D = defter(env); if (!D) return null;
    const c = String(req.headers.get("x-dipbu-cihaz") || ""), cihaz = /^[A-Za-z0-9_-]{16,64}$/.test(c) ? "c:" + c : "";
    const r = await D.kayit("u:" + k, cihaz, String((g && g.davet) || "").slice(0, 30), !!u.yeni, u.olusturma || 0);
    try { await D.bilgiYaz("u:" + k, u.eposta, u.ad, u.saglayici); } catch (e) {}   // yönetimdeki üye listesi için
    // Mağaza inceleme hesabı (INCELEME_EPOSTA, ör. test@dipbu.app): Dipbu Plus; süresi bittiyse ya da 3 günden az kaldıysa 30 güne çekilir
    // (her girişte uzatılınca aylık 100 jeton da baştan başlıyordu: hak.js incelemeGiris)
    const ie = String(env.INCELEME_EPOSTA || "").trim().toLowerCase();
    if (ie && String(u.eposta || "").toLowerCase() === ie) { const x = await D.incelemeGiris("u:" + k); if (x && x.durum) r.durum = x.durum; }
    return r;
  },
  async sil(env, k) { const D = defter(env); if (D) await D.hesapSil("u:" + k); await avatarHesapSil(env, "u:" + k);   // avatarlar da (api/avatar.js)
    try { await bildirimHesapSil(env, "u:" + k); } catch (e) {} },   // cihaz adresleri, izlenen kombinler ve bildirim listesi (api/bildirim.js)
  kombin: bildirimUye   // eşitlenen kombinler değişti: fiyat alarmı için izlenecek hâli
};
const cevap = (govde, durum, koken) => new Response(JSON.stringify(govde), { status: durum || 200, headers: Object.assign({
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, koken ? { "access-control-allow-origin": koken, vary: "Origin" } : {}) });

export default {
  // Zamanlanmış iş (wrangler.toml [triggers]): günün kombini görselleri
  async scheduled(event, env, ctx) { const D = defter(env); if (D) ctx.waitUntil(guncellemeTik(env, D).catch(() => {}).then(() => geceTik(env, D)).catch(() => {}).then(() => gunduzTik(env, D)).catch(() => {}).then(() => yoklaTik(env, D)).catch(() => {}));   // ürün yenilemeyi başlatır (api/guncelleme.js)
    if (D) ctx.waitUntil(sosyalTik(env, D, o => videoHaber(env, D, o, bildirimNesne(env))).catch(() => {}));   // günün kombini paylaşımı (api/guncelleme.js)
    if (D && env.MANKEN) ctx.waitUntil(hazirTik(env, D, o => videoHaber(env, D, o, bildirimNesne(env)), () => gkUyan(env)).catch(() => {}));   // videosu, kombin belli olunca (api/guncelleme.js)
    if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() === 24) return;   // bu dakika yalnızca ürün yenileme içindir
    if (D) ctx.waitUntil(yayinBak(env, D, o => bildirimNesne(env).denemeGonder(o)).catch(() => {}));   // yayın durduysa haber ver
    if (D) ctx.waitUntil(anlikBak(D, o => bildirimNesne(env).denemeGonder(o)).catch(() => {}));   // canlı fiyat sınırı dolmadan haber ver
    if (D && env.UYE) ctx.waitUntil(geriTik(env, D).catch(() => {}));   // üye kaydını geri yükleme düzeni haftada bir deneme kaydında sınanır
    if (D && new Date(event.scheduledTime || Date.now()).getUTCMinutes() === 37) ctx.waitUntil(izlemeTik(env, D, o => bildirimNesne(env).denemeGonder(o), izlenen(env), +new Date(event.scheduledTime || Date.now())).catch(() => {}));   // kur, model duyuruları, bozulan mağaza (api/izleme.js)
    if (D) ctx.waitUntil(googleSatisTik(env, D, new Date(event.scheduledTime || Date.now()).getUTCMinutes() === 37).catch(() => {}));   // Google Play yenileme ve iadeleri (api/google-satis.js)
    if (D) ctx.waitUntil(appleTik(env, D).catch(() => {}));   // Apple girişini iptal anahtarı geçerli mi (api/uye.js)
    if (D) ctx.waitUntil(fiyatTik(env, D, new Date(event.scheduledTime || Date.now()).getUTCMinutes() === 37).catch(() => {}));   // mağazadaki Plus ve jeton fiyatları (api/magaza-fiyat.js)
    ctx.waitUntil(gkMankenUret(env).then(r => D && r.yayin ? gkYayinTik(env, D) : null).catch(() => {})); if (D) ctx.waitUntil(D.temizle().catch(() => {}));
    const B = bildirimNesne(env); if (B) ctx.waitUntil(B.tik().catch(() => {})); },   // bildirimler kendi alarmıyla çalışır; bu yedeği
  async fetch(req, env, ctx) {
    const { url, koken } = adresCoz(req), izinli = IZINLI_KOKEN.test(koken) ? koken : "";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: izinli ? {
      "access-control-allow-origin": izinli, "access-control-allow-methods": "POST, GET, PUT, OPTIONS", "access-control-allow-headers": "content-type, authorization, x-dipbu-cihaz, x-dipbu-yonetim", "access-control-max-age": "86400", vary: "Origin" } : {} });
    if (url.pathname === "/anlik" && req.method === "GET") return anlikIstek(req, env, url, cevap, izinli, defter(env));   // ürün açılınca mağazadan fiyat ve stok (api/anlik.js)
    if (url.pathname === "/yayin-bak" && req.method === "POST") { const D = defter(env); if (D) ctx.waitUntil(yayinBak(env, D, o => bildirimNesne(env).denemeGonder(o), true).catch(() => {})); return cevap({ ok: true }, 200, izinli); }
    if (url.pathname === "/sosyal.json" && req.method === "GET") { const D = defter(env); return D ? cevap({ dur: await durOku(D) }, 200, izinli) : cevap({ hata: "kapalı" }, 503, izinli); }   // bugün paylaşılmayacak kombin videoları (tools/sosyal/uret.js okur)
    if (url.pathname === "/uygulama" && req.method === "GET") { const D = defter(env); return D ? cevap({ kapali: await D.ayarOku("uygKapali") === "1" ? 1 : 0 }, 200, izinli) : cevap({ hata: "kapalı" }, 503, izinli); }   // telefonlar siteden güncellensin mi (mobile/acilis.js)
    if (url.pathname === "/metinler" && req.method === "GET") { const D = defter(env); return D ? cevap(await D.metinler(), 200, izinli) : cevap({ hata: "kapalı" }, 503, izinli); }   // yönetimden değiştirilen yasal metinler (assets/app.js metinOku, gizlilik.html)
    if (url.pathname === "/saglik") { const D = defter(env), y = D ? await guncellemeOku(D) : {}; const geri = D ? await geriDeneOku(D) : null; return cevap({ ok: true, geri, guncelleme: { anahtar: !!env.GITHUB_ANAHTAR, gecerli: !!env.GITHUB_ANAHTAR && !y.hata && !!(y.sinav || y.n) }, model: modelAdi(env), metin: metinModeli(env), uye: { google: !!String(env.GOOGLE_AUD || "").trim(), apple: !!String(env.APPLE_AUD || "").trim(), depo: !!env.UYE, appleIptal: await appleOzet(env, D) }, manken: { acik: !!(env.MANKEN && env.IMAGES), model: env.MODEL_MANKEN || "@cf/black-forest-labs/flux-2-klein-4b", fren: frenSiniri(env) }, bildirim: { acik: !!(env.BILDIRIM && saOku(env)) }, fiyat: await fiyatAnahtar(env, D), fiyatGoogle: await fiyatAnahtar(env, D, "google"), googleSatis: D ? await googleSatisOku(env, D) : null, yonetim: { acik: yonetimAcik(env) }, kod: { inceleme: ozetVar(env.INCELEME_KOD_OZETI), deneme: ozetVar(env.TEST_KOD_OZETI) } }, 200, izinli); }
    if (url.pathname.startsWith("/dosya/")) return dosyaUcu(req, env, url);   // bağlantıyı bilenin açabildiği video (api/dosya.js)
    if (url.pathname === "/manken" || url.pathname.startsWith("/manken/")) return mankenUcu(req, env, url, cevap, izinli, ctx);
    if (url.pathname.startsWith("/uye/basla/") && req.method === "GET") return uyeBasla(env, url, cevap);   // giriş sayfasına gönderir
    if (url.pathname.startsWith("/uye/donus/")) return uyeDonus(req, env, url, cevap, izinli);   // Google/Apple dönüşü (köken sağlayıcı)
    if (url.pathname.startsWith("/uye/")) { if (!izinli) return cevap({ hata: "izin yok" }, 403, ""); return uyeIstek(req, env, url, cevap, izinli, ctx && ctx.waitUntil ? Object.assign({ arka: p => ctx.waitUntil(p) }, UYE_KANCA) : UYE_KANCA); }
    if (url.pathname.startsWith("/eposta/")) { if (!izinli) return cevap({ hata: "izin yok" }, 403, ""); return epostaIstek(req, env, url, cevap, izinli); }   // teslimat e-postasını doğrulama (api/eposta.js)
    if (url.pathname.startsWith("/hak/")) return hakIstek(req, env, url, cevap, izinli);
    if (url.pathname.startsWith("/bildirim/")) return bildirimIstek(req, env, url, cevap, izinli);   // fiyat alarmları, kampanya, bildirim listesi (api/bildirim.js)
    if (url.pathname === "/avatar" || url.pathname.startsWith("/avatar/")) return avatarUcu(req, env, url, cevap, izinli);   // Kendinde gör: avatar (api/avatar.js)
    if ((url.pathname !== "/kombin" && url.pathname !== "/asistan" && url.pathname !== "/asistan/kur" && url.pathname !== "/asistan/anla") || req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
    if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
    // Kötüye kullanım sınırı: aynı adresten dakikada 8 fotoğraf (bağlama yoksa sınır atlanır)
    // (yazılan mesajı anlama kendi sınırıyla: dakikada 20)
    const RL = url.pathname === "/asistan/anla" && env.RL_ANLA ? env.RL_ANLA : env.RL;
    if (RL) { const { success } = await RL.limit({ key: req.headers.get("cf-connecting-ip") || "x" }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
    if (url.pathname === "/asistan/anla") {   // yazılan mesajı alanlara ayırır (api/anla.js); her hatada uygulama mesajı kendi kurallarıyla okur
      let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
      if (!anlaYazi(g)) return cevap({ hata: "Geçersiz istek." }, 400, izinli);
      const K = await kimlikBul(req, env, g).catch(() => null);
      // Uygunsuz mesaj hiçbir modele gitmez; uygulama cevabı sohbette gösterir (api/uygunsuz.js)
      const kapa = m => cevap(Object.assign(anlaCevap({ is: "diger", kisi: "belirsiz", cevap: m }, "", g.ay)), 200, izinli);
      if (uygunsuz(g.metin)) { if (K) await engelSay(env, K.kim); return kapa(UYGUNSUZ); }
      const iz = K ? await asistanIzin(req, env, K.kim, "mesaj") : true; if (iz && (iz.durdu || iz.dolu)) return kapa(iz.durdu || iz.dolu);   // günlük mesaj sınırı da sohbette yazar
      if (!iz) return cevap({ hata: "sınır", uyelik: true }, 429, izinli);
      try {
        const olcu = {}, j = await anlaSor(env, g, defter(env), olcu), say = K ? hakTuket(env, K.kim, { tur: "asistan", adet: 1, usd: olcu.usd }) : null;
        if (say && ctx && ctx.waitUntil) ctx.waitUntil(say);
        return j ? cevap(j, 200, izinli) : cevap({ hata: "anlaşılamadı" }, 502, izinli);
      } catch (e) { return cevap({ hata: "anlaşılamadı", ayrinti: String((e && e.message) || e).slice(0, 160) }, 503, izinli); }
    }
    if (url.pathname === "/asistan/kur") {   // karma kombin: adaylardan seçim (api/kur.js); her hatada uygulama kuralların kombinini gösterir
      let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
      const k = kurIstek(g); if (!k) return cevap({ hata: "Geçersiz istek." }, 400, izinli);
      const K = await kimlikBul(req, env, g).catch(() => null);
      if (uygunsuz(k.metin)) { if (K) await engelSay(env, K.kim); return cevap({ hata: UYGUNSUZ }, 400, izinli); }
      const iz = K ? await asistanIzin(req, env, K.kim, "kur") : true; if (iz && iz.durdu) return cevap({ hata: iz.durdu }, 403, izinli); if (iz && iz.dolu) return cevap({ hata: iz.dolu }, 429, izinli);
      if (!iz) return cevap({ hata: "sınır", uyelik: true }, 429, izinli);
      try {
        const olcu = {}, u = await kurSor(env, k, defter(env), olcu), say = K ? hakTuket(env, K.kim, { tur: "asistan", adet: 1, usd: olcu.usd }) : null;
        if (say && ctx && ctx.waitUntil) ctx.waitUntil(say);
        return u ? cevap({ urunler: u }, 200, izinli) : cevap({ hata: "seçilemedi" }, 502, izinli);
      } catch (e) { return cevap({ hata: "seçilemedi", ayrinti: String((e && e.message) || e).slice(0, 160) }, 503, izinli); }
    }
    if (url.pathname === "/asistan") {
      let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
      if (!g || !String(g.metin || "").trim() || String(g.metin).length > 600) return cevap({ hata: "Mesaj okunamadı." }, 400, izinli);
      const K = await kimlikBul(req, env, g).catch(() => null);
      if (uygunsuz(g.metin)) { if (K) await engelSay(env, K.kim); return cevap({ hata: UYGUNSUZ }, 400, izinli); }
      const iz = K ? await asistanIzin(req, env, K.kim, "soru") : true; if (iz && iz.durdu) return cevap({ hata: iz.durdu }, 403, izinli); if (iz && iz.dolu) return cevap({ hata: iz.dolu }, 429, izinli);
      if (!iz) return cevap({ hata: "Dipbu AI'ın üyeliksiz günlük sınırı doldu. Üye olursan hemen devam edebilirsin.", uyelik: true }, 429, izinli);
      try {
        const olcu = {}, j = await asistanSor(env, g, olcu);
        const say = K ? hakTuket(env, K.kim, { tur: "asistan", adet: 1, usd: olcu.usd }) : null;   // yalnızca sayı ve maliyet; yazı saklanmaz
        if (say && ctx && ctx.waitUntil) ctx.waitUntil(say);
        if (!j) return cevap({ hata: "Şu an cevap veremedim. Bir daha dener misin?" }, 502, izinli);
        return cevap(asTemizle(j), 200, izinli);
      } catch (e) {
        const m = String((e && e.message) || e);
        return cevap({ hata: /neuron|limit|quota|capacity|3036|4006/i.test(m) ? "Dipbu AI bugünlük doldu. Yarın yeniden dene; bu arada aramayı kullanabilirsin." : "Şu an cevap veremedim. Biraz sonra yeniden dene.", ayrinti: m.slice(0, 160) }, 503, izinli);
      }
    }
    const boy = +(req.headers.get("content-length") || 0);
    if (boy > EN_BUYUK) return cevap({ hata: "Fotoğraf çok büyük." }, 413, izinli);
    let govde; try { govde = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
    const resim = String((govde && govde.resim) || "");
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(resim) || resim.length > EN_BUYUK) return cevap({ hata: "Fotoğraf okunamadı." }, 400, izinli);
    // Fotoğraf ücretsiz (sitede ve uygulamada); günlük adil kullanım sınırı: model çağrılmadan önce ayrılır, olmazsa geri verilir
    const hak = await hakAl(req, env, "foto", govde);
    if (hak && !hak.izin) return cevap(hak.limit, 429, izinli);
    try {
      const olcu = {}, j = await modelSor(env, resim, url.searchParams.get("sema") !== "0", olcu);
      if (!j) { await hakGeri(env, hak); await hakTuket(env, hak && hak.k, { tur: "foto", usd: olcu.usd }); return cevap({ hata: "Fotoğraf çözümlenemedi. Başka bir fotoğrafla dene." }, 502, izinli); }
      const kalan = await hakTamam(env, hak, { tur: "foto", usd: olcu.usd });
      if (uygunsuzFoto(j)) { if (hak) await engelSay(env, hak.k); return cevap({ hata: FOTO_UYGUNSUZ }, 400, izinli); }   // sonuç verilmez; fotoğraf zaten saklanmaz
      return cevap(Object.assign(temizle(j), kalan ? { hak: kalan } : {}), 200, izinli);
    } catch (e) {
      await hakGeri(env, hak);
      const m = String((e && e.message) || e);
      return cevap({ hata: /neuron|limit|quota|capacity|3036|4006/i.test(m) ? "Fotoğraf araması bugünlük doldu. Yarın yeniden dene." : "Fotoğraf çözümlenemedi. Biraz sonra yeniden dene.", ayrinti: m.slice(0, 160) }, 503, izinli);
    }
  }
};
