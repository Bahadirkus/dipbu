/* Hizmet soruları (29 Aralık 2026): iade, kargo, sipariş, Plus, jeton, hesap gibi soruların cevabını model yazmaz. Model yalnız konunun etiketini
   verir ("#iade"), cevap buradaki doğrulanmış metindir; kargo tutarı mağazanın sayfasından her gün okunan kayıttan (window.KARGO_OKU), haftalık
   jeton sayısı yönetimdeki ayardan gelir. Konu bilinmiyorsa uydurulmaz, mağazaya ya da destek adresine yönlendirilir. En çok 200 harf.
   Uygulamadaki bir ekranın adı ya da kuralı değişirse buradaki metin de değişir (kaynak: assets/app.js, destek.html, hesap-silme.html, gizlilik.html). */
const KENDINDE_JETON = 2;   // api/avatar.js ile aynı (tools/sohbet-testi.mjs bakar)
const DESTEK = "info@dipbu.app";
export const HIZMET = {
  iade: "İade ve değişimi ürünü satan mağaza yapar, Dipbu'dan iade talebi açılmaz. Mağazanın sitesinden ya da müşteri hizmetlerinden başvurabilirsin.",
  kargo: "Kargo ücretini mağaza belirler. Bildiğimiz tutarlar Sepet'te mağazanın toplamında yazar, kesin tutarı mağazanın ödeme sayfasında görürsün.",
  teslimat: "Siparişi mağaza gönderir, teslimat süresini de mağaza belirler. Süreyi mağazanın sitesinde görebilirsin.",
  siparis: "Siparişin mağazada. Durumu, iptali ya da değişikliği için mağazanın sitesine ya da müşteri hizmetlerine başvur.",
  satinal: "Ürünü sepete ekle, Sepet'ten mağazaya geç. Ödemeyi mağazanın kendi sayfasında sen yaparsın.",
  odeme: "Ödeme mağazanın kendi sayfasında yapılır; kart, taksit ve kapıda ödeme seçeneklerini orada görürsün. Dipbu kart numaranı istemez.",
  plus: "Dipbu Plus'ta her ay 100 jeton, her kişin için avatar, marka ve beden fiyat alarmı var. Güncel fiyatı jeton ekranında yazar.",
  plusiptal: "Dipbu Plus'ı App Store ya da Google Play'in abonelik ayarlarından iptal edersin. Hesabını silmek aboneliği iptal etmez.",
  plusiade: "Plus ve jeton ödemesini App Store ya da Google Play alır, iade için oraya başvur. Takılırsan " + DESTEK + "'e yaz.",
  plusgeri: "Uygulamada Profil'den “Satın alımları geri yükle”ye dokun. Yine görünmezse " + DESTEK + "'e yaz.",
  jeton: "",
  hesap: "Profil'den Google ya da Apple hesabınla giriş yaparsın, ilk girişte üye olursun. Üyelik ücretsiz.",
  hesapsil: "Profil'in altındaki “Hesabımı sil”e dokun. Hesabın hemen silinir. Dipbu Plus aboneliğin varsa App Store ya da Google Play'den ayrıca iptal et.",
  kupon: "Dipbu kuponu jeton ya da Plus kazandırır, mağazada geçmez. Profil'den girersin.",
  adres: "Uygulamada Profil'deki Adreslerim'den ekleyip değiştirirsin. Sitede adresini mağazanın sayfasında girersin.",
  bildirim: "Bildirimleri uygulamada Profil'den açıp kapatırsın. Gelmiyorsa telefonunun Ayarlar > Bildirimler bölümünde Dipbu'ya izin ver.",
  gizlilik: "Avatar fotoğrafların avatarın oluşunca silinir, kart numaranı istemeyiz. Ayrıntısı Gizlilik sayfasında; sorun için " + DESTEK + "'e yaz.",
  dipbu: "Dipbu mağazaların indirimli ürünlerini tek yerde toplar. Ürünü mağaza satar ve gönderir; fiyatta ve stokta son söz mağazanındır.",
  destek: DESTEK + " adresine yazabilirsin, genellikle 2 iş günü içinde yanıtlıyoruz.",
  bilinmeyen: "Bunu bilmiyorum. Ürün ya da siparişle ilgiliyse mağazaya, Dipbu ile ilgiliyse " + DESTEK + "'e sorabilirsin."
};
export const HIZMET_ISTEM = "cevap: is diger değilse boş. is diger ve mesaj alışverişin ya da Dipbu'nun işleyişiyle ilgiliyse cümle yazma, YALNIZ etiketi yaz: " +
  "#iade (iade, değişim) | #kargo (kargo ücreti; mağaza yazdıysa magaza'yı doldur) | #teslimat (ne zaman gelir) | #siparis (siparişim nerede, iptal) | #satinal (nasıl sipariş verilir) | #odeme (kart, taksit, kapıda ödeme) | " +
  "#plus (Dipbu Plus nedir, ne kadar) | #plusiptal | #plusiade (Plus ya da jeton parasının iadesi) | #plusgeri (aldığım Plus ya da jeton görünmüyor) | #jeton | #hesap (üyelik, giriş) | #hesapsil | #kupon | #adres | #bildirim | #gizlilik (fotoğraf, veri, güvenlik) | " +
  "#dipbu (Dipbu nedir, ürünler orijinal mi, fiyatlar doğru mu) | #destek (şikâyet, hata, iletişim) | #bilinmeyen (bunların dışında mağaza ya da uygulama sorusu: garanti, mağaza saati, beden tablosu). " +
  "Selam, teşekkür, sohbet ya da stil sorusuysa bir kısa cümle.";
const sade = s => " " + String(s || "").toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" })[c]).replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ") + " ";
// Model etiket yerine cümle yazarsa konu mesajın kendisinden bulunur (sıra önemli: "plus iadesi" mağaza iadesi değildir)
const SOZ = [["plusiade", /\s(plus\w*|jeton\w*|abonelik\w*)\s(.*\s)?(iade\w*|para\w* geri)/], ["plusiptal", /\s(plus\w*|abonelik\w*|aboneli\w*)\s(.*\s)?iptal/], ["hesapsil", /\s(hesab\w*|hesap|uyeli\w*)\s(.*\s)?(sil\w*|kapat\w*)/], ["iade", /\s(iade\w*|degisim|geri gonder\w*)\s/],
  ["kargo", /\skargo\w* (\w+ )?(ucret\w*|para\w*|bedava|ne kadar|kac|tutar\w*)/], ["siparis", /\ssiparis\w* (\w+ )?(nerede|iptal|takip|durum\w*|gelmedi)/], ["teslimat", /\s(teslim\w*|kargo\w*|ne zaman gelir|kac gunde)\s/], ["odeme", /\s(taksit\w*|kapida odeme|odeme\w*|kredi kart\w*)\s/],
  ["jeton", /\sjeton\w*\s/], ["plus", /\splus\w*\s/], ["kupon", /\skupon\w*\s/], ["bildirim", /\sbildirim\w*\s/], ["hesap", /\s(uye ol\w*|uyelik\w*|giris yap\w*)\s/], ["satinal", /\s(siparis ver\w*|satin al\w*)\s/], ["destek", /\s(sikayet\w*|iletisim\w*|musteri hizmet\w*|canli destek)\s/]];
// Modelin kendi cümlesi işleyiş anlatıyorsa gösterilmez
const ISLEYIS = /\s(iade|kargo|teslim|siparis|sepet|odeme|odeye|jeton|abone|uyeli|hesab|profil|ayarlar|menu|bolum|sayfasin|talep|garanti|kupon|kampanya|musteri hizmet|stok|tl |lira|ucretsiz|magaza|destek)/;
export function konuBul(cevap, metin) {
  const m = /^\W*#\s*([a-zçğıöşü]+)/i.exec(String(cevap || "")), e = m ? sade(m[1]).trim() : ""; if (e) return Object.hasOwn(HIZMET, e) ? e : "bilinmeyen";
  const q = sade(metin), x = SOZ.find(k => k[1].test(q)); return x ? x[0] : ISLEYIS.test(sade(cevap)) ? "bilinmeyen" : "";
}
/* Mağazanın kargo kuralı: günlük güncellemede mağazanın kendi sayfasından okunur (tools/feed/kargo.js, data/products.js'in son satırı). Uygulamadaki
   sepetle aynı kural: cümlesi okunamayan ya da 14 günden eski kayıt kesin yazılmaz. Dosyanın yalnız sonu tutulur, bir saat bellekte kalır. */
const KARGO_AD = { gap: ["GAP", "gap"], columbia: ["Columbia", "columbia"], puma: ["Puma", "puma"], hotic: ["Hotiç", "hotic"], koton: ["Koton", "koton"], dagi: ["Dagi", "dagi"], ms: ["Marks & Spencer", "marks|m s"], hatemoglu: ["Hatemoğlu", "hatemoglu"], saatsaat: ["Saat&Saat", "saat (?:ve )?saat"] };
const UZERI = new Set(["ms", "saatsaat"]);   // mağaza "üzeri" diyor: tutarın kendisi yetmez
const magazaBul = s => { const q = sade(s); return Object.keys(KARGO_AD).find(k => new RegExp("\\s(" + KARGO_AD[k][1] + ")").test(q)) || ""; };
const tl = n => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",")).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " TL";
export function kargoYaz(s, k, simdi) {
  if (!k || k.yok || !(simdi - Date.parse(k.at) < 15 * 864e5)) return KARGO_AD[s][0] + " kargosunun ücretini kesin bilmiyorum, mağazanın ödeme sayfasında görürsün.";
  const sinir = k.free ? tl(k.free) + (UZERI.has(s) ? " üzeri" : " ve üzeri") + " siparişte ücretsiz" : "";
  const n = k.all ? "her siparişte ücretsiz" : [k.fee ? tl(k.fee) : "", sinir].filter(Boolean).join(", ");
  return n ? KARGO_AD[s][0] + " kargosu " + n + ". Kesin tutarı mağaza ödeme sayfasında gösterir." : HIZMET.kargo;
}
let KARGO = null;
export async function kargoOku(cek, simdi) {
  if (KARGO && simdi - KARGO.t < 36e5) return KARGO.l;
  try { const r = await cek("https://dipbu.app/data/products.js", { signal: AbortSignal.timeout(2500) }); if (!r.ok) return {};
    const d = new TextDecoder(), o = r.body.getReader(); let son = ""; for (;;) { const { done, value } = await o.read(); if (done) break; son = (son + d.decode(value.length > 8192 ? value.subarray(-8192) : value)).slice(-8192); }
    const m = /window\.KARGO_OKU = (\{[^\n]*\});/.exec(son); if (!m) return {}; KARGO = { t: simdi, l: JSON.parse(m[1]) }; return KARGO.l; } catch (e) { return {}; }
}
// Dipbu Defteri D (haftalık jeton için), j: anlaCevap'ın sonucu → gösterilecek cevap
export async function hizmetCevap(D, j, metin, simdi = Date.now(), cek = fetch) {
  const k = konuBul(j.cevap, metin); if (!k) return j.cevap;
  if (k === "kargo") { const s = magazaBul(metin) || magazaBul(j.magaza); return s ? kargoYaz(s, (await kargoOku(cek, simdi))[s], simdi) : HIZMET.kargo; }
  if (k === "jeton") { let h = 0; try { h = (await D.hafta()).simdi; } catch (e) {}
    return "Mankende gör 1, Kendinde gör " + KENDINDE_JETON + " jeton. " + (h > 0 ? "Üyelere haftada " + h + " jeton gelir, Pazartesi yenilenir. " : "") + "Ek jetonu uygulamada jeton ekranından alırsın."; }
  return HIZMET[k];
}
