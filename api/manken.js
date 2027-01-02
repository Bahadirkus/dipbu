/* Dipbu "Mankende gör": kombinin seçili ürünlerini Dipbu'nun sabit yapay zeka mankenine giydirir.

   Kullanıcının fotoğrafı ya da yüzü kullanılmaz. Girdi: Dipbu'nun kendi mankeni (yapay zekayla bir kez üretilmiş, gerçek
   bir kişi değil; kadın ve erkek için birer tane) + ürünlerin mağaza fotoğrafları (yalnızca Dipbu katalogundaki sunucular).
   Mankenin kendisi girdi olarak verildiği için model, ürün fotoğrafındaki gerçek mankenin yüzünü ve kadrajını kopyalamaz;
   her kombin aynı mankende, baştan ayağa ve aynı stüdyo zemininde görünür. Çıktı temsilidir; uygulama bunu açıkça yazar.

   Model: Workers AI FLUX.2 [klein] 4B, en çok 4 referans görsel (her biri 512x512'den küçük). Görsel 0 manken, 1-3 ürün
   panoları: bir panoda bir ya da iki ürün yan yana (ceket + gömlek, ayakkabı + çanta), böylece 6 giysi parçasına kadar gösterilir.
   Aksesuar (şapka, atkı, kemer, kolye, küpe, saat) yeni pano açmaz: var olan panolara 2x2 ızgarayla girer (pano başına en çok 4
   ürün); referans görsel sayısı ve boyutu değişmediği için görsel başına maliyet değişmez (fiyat girdi karesi ve çıktı karesi
   başına; istem uzunluğu ve adım sayısı ücretlendirilmez). Hangi türlerin gönderileceği MANKEN_AKSESUAR (wrangler.toml; boşsa
   hiçbiri), en çok kaçı MANKEN_AKS_EN_COK. Ekip test cihazı (deneme: 1) altısını da gönderir: türler görsel testinden sonra açılır.
   Fiyat (Aralık 2026): girdi kare başına $0.000059, çıktı 512x512 kare başına $0.000287 → 768x1024 görsel + 4 girdi
   ≈ $0.0014 (≈125 neuron). Cloudflare'in çıktı filtresi zararsız görseli de ara sıra işaretliyor (3030); o zaman başka bir
   tohumla en çok iki kez daha denenir (yalnızca işaretlenince, ortalama maliyet ~%20 artar).

   Önbellek: aynı cinsiyet + aynı ürün fotoğrafları + aynı istem sürümü = aynı anahtar; görsel o anahtarın Durable
   Object'inde saklanır, bir daha üretilmez. Kişiyi yalnızca kendi hakkı durdurur; MANKEN_GUNLUK
   (varsayılan 5000) kullanıcının görmediği acil durum frenidir: yalnızca ücretsiz üretimi sayar ve durdurur, Plus ve jetona dokunmaz.

   Uç noktalar:
     POST /manken { cins: "kadin" | "erkek", urunler: [{ img, ad, k, rol }], varsa? }  → { resim: "<adres>", yeni, kullanilan }
       (varsa: 1 ise yalnızca önceden üretilmiş görsel döner, yoksa { yok: 1 }; üretim yapılmaz)
     GET  /manken/<anahtar>.jpg                                                → görsel (30 gün önbellek)
     GET  /manken/taban/<cins>/<tohum>.jpg                                     → manken adayları (tohum 1-8; bir kez üretilir) */
import { DurableObject } from "cloudflare:workers";
import { kimlikBul, hakAl, hakTamam, hakGeri, hakOlay, hakTuket, incelemeHesabi, dakikaAnahtari, ucretliHak, frenSiniri } from "./hak.js";
import { mankenUsd, manken9Usd, metinUsd } from "./maliyet.js";
import * as DEN from "./denetim.js"; import { cagir, yanit } from "./yapay.js";
import { kendindeUcu } from "./avatar.js";
import { yuzNakli } from "./yuz-nakil.js";
import { izsiz } from "./avatar-iz.js";
import { galeriYaz } from "./galeri.js";
import { maskeler, yerlestir, ortu } from "./maske.js";
import { acikGiysi } from "./uygunsuz.js"; import { kontrolEt, yer } from "./kontrol.js"; import { renkOlc, kaydi, acikKoyu, ayakKaydi } from "./renk.js"; import { coz, kes, bolge } from "./kes.js";

export const MODEL_MANKEN = "@cf/black-forest-labs/flux-2-klein-4b";
const ISTEM_SURUM = "15";             // istem ya da manken değişince artırılır: önbellek anahtarı değişir, eski görsel gösterilmez (15: önü açık hırka, sweatshirt, gömlek ve kürk yakada maske düzeldi; 14: maskeler tamamlandı, kesilmeden önce üretilenler yenilenir; 13: ürünler fotoğraftan kesilmiş, api/maske.js; 12: çantalı duruş, çantanın adı yazılmaz; 11: ceket altındaki üst kendi panosunda, katman cümlesi; 10: çanta bir elde, öteki el belde; 7: her parça bir kez, tek çanta, saç görsel 0'daki gibi; 8: kimlik satırı, tek üst panosunda baş kırpılır, ürün adı temiz) · 9 (v165): dış giyim türü üründen, boy/kapama ve ürünler arası renk satırları, aksesuarlı panoda ayırıcı boşluk
const TABAN_SURUM = "2";              // mankenin istemi değişince artırılır
const TABAN_TOHUM = { kadin: 3, erkek: 2 };   // seçilen manken adayı (GET /manken/taban/<cins>/1-4 arasından bakılarak seçildi, 18 Aralık 2026)
const PANO = 504, EN_COK_URUN = 6, EN_BUYUK_GIRDI = 8e6, EN_BUYUK_CIKTI = 1.9e6, BAS_KIRP = 0.20, BAS_KIRP_GK = 0.15, BAS_ROL = /^(ust|dis|ceket)$/;
// Dipbu katalogundaki ürün fotoğraflarının sunucuları (data/katalog/*.js ve data/products.js görsel adresleri)
const GORSEL_SUNUCU = /(^|\.)(mncdn\.com|akinoncloudcdn\.com|cdn\.shopify\.com|images\.puma\.com|static\.pullandbear\.net|static\.e-stradivarius\.net|creatives-media\.adsmurai\.com|hatemoglu\.com|slazenger\.com\.tr|konyalisaat\.com\.tr|saatvesaat\.com\.tr|crwizard\.com)$/;
const KAT_AD = { mont: "coat", ceket: "jacket", takim: "suit", triko: "knit sweater", sweat: "sweatshirt", gomlek: "shirt", tisort: "t-shirt", bluz: "blouse",
  elbise: "dress", tesettur: "modest long dress", pantolon: "trousers", spor: "sportswear set", ayakkabi: "shoes", bot: "boots", canta: "bag" };
// Parçanın kombindeki yeri (istemci de gönderir; eski uygulama göndermezse kategoriden çıkarılır)
const KAT_ROL = { gomlek: "ust", tisort: "ust", bluz: "ust", triko: "ust", sweat: "ust", pantolon: "alt", elbise: "tek", tesettur: "tek",
  takim: "takim", spor: "takim", ceket: "ceket", mont: "dis", ayakkabi: "ayak", bot: "ayak", canta: "canta" };
// Aksesuar rolleri (istemci ürünün türünden gönderir) ve modelin anlayacağı ad; öncelik sırası (yer kalmazsa sondakiler düşer)
const AKS_AD = { sapka: "hat", atki: "scarf", kemer: "belt", kolye: "necklace", kupe: "earrings", saat: "watch" };
const AKS_SIRA = ["sapka", "atki", "kemer", "kolye", "kupe", "saat"];
const ROLLER = new Set(["ust", "alt", "tek", "takim", "ceket", "dis", "ayak", "canta"].concat(AKS_SIRA));
const aksMi = rol => !!AKS_AD[rol];
/* Bu istekte mankene girebilecek aksesuar türleri (öncelik sırasıyla): herkes için MANKEN_AKSESUAR; mağaza inceleme hesabı
   (INCELEME_EPOSTA, test@dipbu.app) için MANKEN_AKSESUAR_INCELEME (v163: aksesuar değerlendirmesi). Hesap sunucuda bilinir
   (girişte işaretlenir); istemcinin gönderdiği bir bayrağa bakılmaz. */
const aksListe = v => String(v || "").split(",").map(x => x.trim()).filter(x => AKS_AD[x]);
export const aksIzin = (env, inceleme) => aksListe(inceleme ? env && env.MANKEN_AKSESUAR_INCELEME : env && env.MANKEN_AKSESUAR);
// Pano tabanı: 504x504 beyaz (iki ürün yan yana bunun üstüne çizilir)
const BEYAZ = "iVBORw0KGgoAAAANSUhEUgAAAfgAAAH4CAIAAAApSmgoAAAFdklEQVR42u3UQREAAAjDMMC/5+Fjl0joo5tkAOh1EgAYPQBGD4DRA2D0ABg9AEYPgNEDGD0ARg+A0QNg9AAYPQBGD4DRAxg9AEYPgNEDYPQAGD0ARg+A0QNg9ABGD4DRA2D0ABg9AEYPgNEDYPQARg+A0QNg9AAYPQBGD4DRA2D0AEYPgNEDYPQAGD0ARg+A0QNg9AAYPYDRA2D0ABg9AEYPgNEDYPQAGD2A0QNg9AAYPQBGD4DRA2D0ABg9gNEDYPQAGD0ARg+A0QNg9AAYPQBGD2D0ABg9AEYPgNEDYPQAGD0ARg9g9AAYPQBGD4DRA2D0ABg9AEYPgNEDGD0ARg+A0QNg9AAYPQBGD4DRAxg9AEYPgNEDYPQAGD0ARg+A0QMYPQBGD4DRA2D0ABg9AEYPgNEDYPQARg+A0QNg9AAYPQBGD4DRA2D0AEYPgNEDYPQAGD0ARg+A0QNg9ABGD4DRA2D0ABg9AEYPgNEDYPQAGD2A0QNg9AAYPQBGD4DRA2D0ABg9gNEDYPQAGD0ARg+A0QNg9AAYPQBGD2D0ABg9AEYPgNEDYPQAGD0ARg9g9AAYPQBGD4DRA2D0ABg9AEYPYPQAGD0ARg+A0QNg9AAYPQBGD4DRAxg9AEYPgNEDYPQAGD0ARg+A0QMYPQBGD4DRA2D0ABg9AEYPgNEDGD0ARg+A0QNg9AAYPQBGD4DRA2D0AEYPgNEDYPQAGD0ARg+A0QNg9ABGD4DRA2D0ABg9AEYPgNEDYPQAGD2A0QNg9AAYPQBGD4DRA2D0ABg9gNEDYPQAGD0ARg+A0QNg9AAYPYDRA2D0ABg9AEYPgNEDYPQAGD0ARg9g9AAYPQBGD4DRA2D0ABg9AEYPYPQAGD0ARg+A0QNg9AAYPQBGD2D0ABg9AEYPgNEDYPQAGD0ARg+A0QMYPQBGD4DRA2D0ABg9AEYPgNEDGD0ARg+A0QNg9AAYPQBGD4DRAxi9BABGD4DRA2D0ABg9AEYPgNEDYPQARg+A0QNg9AAYPQBGD4DRA2D0AEYPgNEDYPQAGD0ARg+A0QNg9AAYPYDRA2D0ABg9AEYPgNEDYPQAGD2A0QNg9AAYPQBGD4DRA2D0ABg9gNEDYPQAGD0ARg+A0QNg9AAYPQBGD2D0ABg9AEYPgNEDYPQAGD0ARg9g9AAYPQBGD4DRA2D0ABg9AEYPYPQAGD0ARg+A0QNg9AAYPQBGD4DRAxg9AEYPgNEDYPQAGD0ARg+A0QMYPQBGD4DRA2D0ABg9AEYPgNEDYPQARg+A0QNg9AAYPQBGD4DRA2D0AEYPgNEDYPQAGD0ARg+A0QNg9ABGD4DRA2D0ABg9AEYPgNEDYPQAGD2A0QNg9AAYPQBGD4DRA2D0ABg9gNEDYPQAGD0ARg+A0QNg9AAYPYDRA2D0ABg9AEYPgNEDYPQAGD0ARg9g9AAYPQBGD4DRA2D0ABg9AEYPYPQAGD0ARg+A0QNg9AAYPQBGD4DRAxg9AEYPgNEDYPQAGD0ARg+A0QMYPQBGD4DRA2D0ABg9AEYPgNEDGD0ARg+A0QNg9AAYPQBGD4DRA2D0AEYPgNEDYPQAGD0ARg+A0QNg9ABGD4DRA2D0ABg9AEYPgNEDYPQARg+A0QNg9AAYPQBGD4DRA2D0ABg9gNEDYPQAGD0ARg+A0QNg9AAYPYDRA2D0ABg9AEYPgNEDYPQAGD0ARg9g9AAYPQBGD4DRA2D0ABg9AEYPYPQAGD0ARg+A0QNg9AAYPQBGD2D0ABg9AEYPgNEDYPQAGD0ARg+A0QMYPQBGD4DRA2D0ABg9AEYPgNEDGD0ARg+A0QNg9AAYPQBGD4DRAxg9AEYPgNEDYPQAGD0ARg+A0QNg9ABGD0CDB5jaBu1QT7YyAAAAAElFTkSuQmCC";

const b64 = s => { const t = atob(s); const a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
const akis = u8 => new Blob([u8]).stream();
const bayt = async resp => new Uint8Array(await resp.arrayBuffer());
const tip = b => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : b[0] === 0x52 && b[8] === 0x57 ? "image/webp" : "";
const kayit = o => { try { console.log(JSON.stringify(Object.assign({ olay: "manken" }, o))); } catch (e) {} };   // Workers Logs
const tampon = u8 => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

/* Günün kombini görsellerinin anahtar sürümü: ISTEM_SURUM ile birlikte ARTIRILMAZ. Bu görseller gerçek ürünlerle kıyaslanmış ve sınırlı bütçeyle üretilmiştir;
   artırılırsa hazır günlerin mankeni silinir ve yeniden para harcanır. */
const GK_SURUM = "13";
export const mankenAnahtar = async (cins, imgs, surum) => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((surum || ISTEM_SURUM) + "|" + TABAN_SURUM + "|" + TABAN_TOHUM[cins] + "|" + cins + "|" + imgs.slice().sort().join("|")));
  return [...new Uint8Array(b)].slice(0, 16).map(x => x.toString(16).padStart(2, "0")).join("");
};

/* İsteği denetler: { cins, urunler } ya da hata metni. Fotoğrafı kullanılamayan ürün (katalog dışı sunucu) isteği bozmaz,
   yalnızca o ürün çıkar. Mankende giyim olmalı: üst, alt, tek parça ya da takımdan biri. */
// Aynı fotoğrafın başka boyutu (mncdn mnresize, Shopify width, Puma /w/…/h/…) aynı ürün sayılır: iki kez gönderilse de bir parça
/* Listede depodaki küçük kopyasıyla duran fotoğraf (tools/kucuk-foto.js, Pull&Bear ayakkabıları) → mağazadaki özgün adresi: maske özgün fotoğrafa göredir */
export const asilFoto = url => { const m = /^https:\/\/dipbu\.app\/data\/gorsel\/pullbear\/[0-9a-f]{20}\.jpg\?k=(generated-images-\d+\/[\w-]+\/[\w-]+\.png)$/.exec(String(url || "")); return m ? "https://creatives-media.adsmurai.com/" + m[1] : url; };
const gorselKimlik = a => { const b = new URL(a.toString()); b.pathname = b.pathname.replace(/^\/mnresize\/\d+\/(\d+|-)\//, "/").replace(/\/w\/\d+\/h\/\d+\//, "/"); b.searchParams.delete("width"); b.searchParams.delete("height"); return b.hostname + b.pathname + b.search; };
/* İsteme giden ürün adı (v163): marka ve model kodları çıkar. Rakamlı ("1971", "BP3390C.330"), kısa çizgili büyük harfli
   ("D-SENT") ve tamamı büyük 2–4 harfli ("TH", "STUD") sözcükler; sözlükteki kısa Türkçe sözcükler (MAVİ, DERİ, KISA…) kalır.
   Markanın kendisi (istemci "m" olarak gönderir) de çıkar. "SİYAH KADIN ÇİZME TH STUD" → "SİYAH KADIN ÇİZME". Model içerik
   süzgecinin (3030) ürün adındaki argo/İngilizce kodlara takılmasını azaltır; ürünün kendisi fotoğraftan çizilir. */
const KISA_TR = new Set(("sal bot kol cep cok yun alt ust set mor gri bej ten dar bol kot fit tul ici dis yan arka on mini midi maxi polo jean slim crop deri ince kisa uzun " +
  "yaka etek mavi ekru krem haki nude atki saat sort tayt body bluz mont bere kep acik koyu duz ve ile kiz bebe ic v u mom boy tek kupe tshirt").split(" "));
const trKucuk = w => w.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]/g, "");
export function adTemizle(ad, marka) {
  const m = new Set(String(marka || "").split(/\s+/).map(trKucuk).filter(x => x.length > 1));
  const w = String(ad || "").replace(/[^\p{L}\p{N} .,'&%-]/gu, " ").split(/\s+/).filter(Boolean).filter(x => {
    const k = trKucuk(x), buyuk = x === x.toLocaleUpperCase("tr-TR") && /\p{Lu}/u.test(x);
    if (!k || /\d/.test(x) || m.has(k)) return false;
    if (KISA_TR.has(k)) return true;
    if (/-/.test(x) && buyuk) return false;
    if (buyuk && k.length <= 4 && !KISA_TR.has(k)) return false;
    return true; });
  return w.join(" ").slice(0, 60).trim();
}
export function mankenIstek(g, aks, aksEnCok, enAz = 2) {   // enAz 1: ürün sayfasındaki Kendinde gör (tek ürün)
  if (!g || (g.cins !== "kadin" && g.cins !== "erkek")) return "Mankende gösterim yalnızca kadın ve erkek kombinlerinde var.";
  const izin = new Set(aks || []), aksSinir = Math.max(0, Math.min(4, aksEnCok === undefined ? 2 : +aksEnCok || 0));
  const urunler = [], gorulen = new Set();
  for (const u of (Array.isArray(g.urunler) ? g.urunler.slice(0, 14) : [])) {
    if (/^HTTPS:/.test(String(u && u.img || ""))) continue;   // bu türde giydirme kapalı (tools/giydir-yok.js)
    let a; try { a = new URL(asilFoto(String(u && u.img || ""))); } catch (e) { continue; }
    if (a.protocol !== "https:" || !GORSEL_SUNUCU.test(a.hostname) || gorulen.has(gorselKimlik(a))) continue;
    const k = KAT_AD[u.k] ? u.k : "", rol = ROLLER.has(u.rol) ? u.rol : KAT_ROL[k] || "";
    if (acikGiysi(u.k, u.ad)) continue;   // iç giyim ve mayo kişinin üstünde çizilmez (uygulama zaten göndermez)
    if (!rol || (aksMi(rol) && !izin.has(rol))) continue;   // izinli olmayan aksesuar gönderilmez ("gösterilmeyen" notunda kalır)
    gorulen.add(gorselKimlik(a));
    const tur = rol === "canta" ? cantaTuru(u.ad) : disTuru(k, u.ad);   // dış giyimin (v165) ve çantanın türü ürün adından
    urunler.push(Object.assign({ img: asilFoto(u.img) === u.img ? a.toString() : String(u.img), ad: adTemizle(u.ad, u.m), k, rol }, tur ? { tur } : {}, /^https:\/\/[a-z0-9.-]+$/i.test(u.o || "") ? { o: u.o } : {}));   // o: mağazanın adresi (Referer)
  }
  // Giysi, ayakkabı ve çanta en çok 6; aksesuar ayrıca (tür başına bir, izinli sırayla, en çok aksSinir)
  const giysi = urunler.filter(u => !aksMi(u.rol)).slice(0, EN_COK_URUN);
  const aksL = [...izin].map(r => urunler.find(u => u.rol === r)).filter(Boolean).slice(0, aksSinir);   // izin listesinin sırasıyla (wrangler.toml)
  if (enAz > 1 ? !giysi.some(u => /^(ust|alt|tek|takim)$/.test(u.rol)) || giysi.length < enAz : !giysi.length) return "Mankende göstermek için fotoğraflı en az iki parça (biri giysi) gerekli.";
  return { cins: g.cins, urunler: giysi.concat(aksL) };
}

/* Ürünler panolara dağılır (en çok 3 pano): 1) üst katman: takım + içindeki gömlek / elbise + üstüne giyilen / blazer ya da
   mont + içindeki üst, 2) alt, 3) ayakkabı + çanta. Ceketin (montun) altına üst giyiliyorsa üst tek başına, ceket altın yanında: katman(). Takım ya da elbisede alt pano yoktur. Sığmayan parça mankende gösterilmez
   ve istemciye "kullanilan" listesinde bildirilir. */
export function panolar(urunler, tek_) {
  const ilk = r => urunler.find(u => u.rol === r);
  const ust = ilk("ust"), alt = ilk("alt"), tek = ilk("tek"), takim = ilk("takim"), ceket = ilk("ceket"), mont = ilk("dis"), ayak = ilk("ayak"), canta = ilk("canta");
  const iki = ceket && mont, dis = ceket || mont;   // ceket ve kaban birlikteyse ikisi aynı panoda (kaban üstte)
  const P = [];
  /* tek_ (günün kombini): dış giyim ve üst ayrı ayrı, büyük; alt ve ayakkabı üçüncü panoda. Pano sayısı, dolayısıyla maliyet aynı. Kaban
     pantolonla yarım panoya sığdırılınca yakası, boyu ve düğmesi okunmuyordu (23 Aralık 2026, tools/manken-testi/olcum.mjs) */
  const ayri = tek_ && dis && ust && alt && !iki && !takim && !tek;
  if (ayri) P.push([dis], [ust], [alt, ayak, canta].filter(Boolean));
  else if (takim) { P.push([takim, ust].filter(Boolean)); if (mont) P.push([mont]); }
  else if (tek) { if (iki) P.push([tek], [mont, ceket]); else P.push([tek, dis].filter(Boolean)); }
  else if (iki) { P.push([mont, ceket]); if (ust || alt) P.push([ust, alt].filter(Boolean)); }
  else if (dis && ust) P.push([ust], [dis, alt].filter(Boolean));   // 22 Aralık 2026: içteki üst büyük ve tek başına (katman)
  else { if (dis || ust) P.push([dis || ust]); if (alt) P.push([alt]); }
  if (!ayri && (ayak || canta)) P.push([ayak, canta].filter(Boolean));
  const Q = P.filter(p => p.length).slice(0, 3);
  /* Aksesuar yeni pano açmaz (referans görsel sayısı, dolayısıyla maliyet değişmez): kemer önce alt giyimin panosuna, diğerleri önce
     ayakkabı/çanta panosuna; pano başına en çok 4 ürün (2x2). Yer kalmazsa aksesuar mankende gösterilmez. */
  const yer = r => { const altP = Q.find(p => p.some(u => u.rol === "alt" || u.rol === "tek" || u.rol === "takim")), sonP = Q[Q.length - 1];
    return (r === "kemer" ? [altP, sonP] : [sonP, altP]).concat(Q).filter(p => p && p.length < 4 && !(p.length === 1 && BAS_ROL.test(p[0].rol)))[0]; };   // tek üst/dış panosu (baş kırpılır) aksesuar almaz
  urunler.filter(u => aksMi(u.rol)).forEach(u => { const p = yer(u.rol); if (p) p.push(u); });
  return Q;
}

/* Dış giyimin türü kategoriden değil ürünün kendi adından (v165): "Ronda Erkek Siyah Günlük Stil Mont" kategoride "mont" diye
   "coat" yazılıyordu, model diz üstüne inen düğmeli kaban çiziyordu. Sıra önemli (şişme yelek yelektir, deri kaban kabandır). */
const trSade = t => String(t || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c");
export function disTuru(k, adi) {
  if (k !== "mont" && k !== "ceket") return "";
  const t = " " + trSade(adi).replace(/[^a-z0-9]+/g, " ") + " ", sisme = /\s(sisme|puffer|kaz tuyu|kus tuyu|dolgulu|down)\s/.test(t);
  if (/\s(yelek|gilet|vest)\s/.test(t)) return sisme ? "puffer vest" : "vest";
  if (/\s(trenckot|trenc|trench)/.test(t)) return "trench coat";
  if (/\sparka\s/.test(t)) return "parka";
  if (/\s(kaban|palto|manto|kase|overcoat|coat)\s/.test(t)) return "coat";
  if (sisme) return "puffer jacket";
  if (/\s(yagmurluk|ruzgarlik|windbreaker)\s/.test(t)) return "rain jacket";
  if (/\ssuet\s/.test(t)) return "suede jacket";
  if (/\s(deri|leather|biker)\s/.test(t)) return "leather jacket";
  if (/\sbomber\s/.test(t)) return "bomber jacket";
  if (/\s(kot|denim|jean)\s/.test(t)) return "denim jacket";
  if (/\s(polar|fleece)\s/.test(t)) return "fleece jacket";
  if (k === "ceket" && /\s(blazer|kruvaze|klasik|mono yaka|takim)\s/.test(t)) return "blazer";
  return "jacket";
}
/* Çantanın yeri (21 Aralık 2026). İstem "bir elde ya da bir omuzda, ikisinde birden değil" diyordu: model boştaki ele de aynı
   çantayı çiziyordu. Aynı 72 kombin ve tohumda çift çanta 7 → 3 (%10 → %4). Ölçülüp bırakılanlar: "tek çanta, öteki el boş, omuzda bir
   şey yok" (%22: olumsuz cümle oranı artırıyor), "çanta sağ elde" tek başına (%34), el belde yalnız duruş cümlesinde (%11).
   İşe yarayan, öteki ele iş vermek: el belde. Sırt ve bel çantası kendi yerinde, diğerleri elde. Araç: tools/manken-testi/.
   22 Aralık 2026 (tools/avatar-olcum tur 12, 14, 15): daha çok kombinle çift çanta yine %13'tü (Kendinde gör 15/116, Mankende gör 8/57). İki neden:
   "görsel 0'daki rahat duruş korunur" cümlesi el belde tarifiyle çelişiyordu; çantanın adındaki "çapraz", "omuz" sözü omza ikinci çanta çizdiriyordu.
   Elde taşınan çantada adı yazılmaz, duruş cümlesinden "relaxed" çıkar, kolların yeni duruşu açıkça yazılır: Kendinde gör 0/58 (uçtan uca denemede 1/10), Mankende gör 1/58. */
export function cantaTuru(adi) {
  const t = " " + trSade(adi).replace(/[^a-z0-9]+/g, " ") + " ";
  return /\s(sirt|backpack|rucksack)\s/.test(t) ? "backpack" : /\s(bel|waist|bum|belt|fanny)\s/.test(t) ? "waist bag" : "";
}
const CANTA_YER = { backpack: "The person wears the backpack on the back. ", "waist bag": "The person wears the waist bag around the waist and rests one hand on the hip. " };
const CANTA_EL = "The arms are not as in image 0: the right hand holds the bag and the left hand rests on the hip with the elbow bent. ";
const eldeMi = u => u.rol === "canta" && !u.tur;
const ad = u => AKS_AD[u.rol] || u.tur || (u.k === "elbise" && u.rol === "alt" ? "skirt" : KAT_AD[u.k] || (u.rol === "ayak" ? "shoes" : u.rol === "canta" ? "bag" : "garment"));
const tarif = u => ad(u) + (u.ad && !eldeMi(u) ? " (" + u.ad + ")" : "");
// Fotoğrafı alınamayan parçanın adı (iyelik): "Gömleğin fotoğrafı mağazadan alınamadı"
const IYELIK = { mont: "Montun", ceket: "Ceketin", takim: "Takımın", triko: "Kazağın", sweat: "Sweatshirtün", gomlek: "Gömleğin", tisort: "Tişörtün", bluz: "Bluzun",
  elbise: "Elbisenin", tesettur: "Elbisenin", pantolon: "Pantolonun", spor: "Eşofmanın", ayakkabi: "Ayakkabının", bot: "Botun", canta: "Çantanın",
  sapka: "Şapkanın", atki: "Atkının", kemer: "Kemerin", kolye: "Kolyenin", kupe: "Küpenin", saat: "Saatin", aksesuar: "Aksesuarın", taki: "Takının" };
const KOSE = ["at the top left", "at the top right", "at the bottom left", "at the bottom right"];
const AKS_GIY = { sapka: "The hat is worn on the head. ", atki: "The scarf is worn around the neck. ", kemer: "The belt is worn at the waist. ", kolye: "The necklace is worn around the neck. ",
  kupe: "The earrings are worn on both ears. ", saat: "The watch is worn on the left wrist. " };
/* Kat kat giyimde içteki parça (22 Aralık 2026). Mağazanın ceket fotoğrafındaki kişi içine başka bir şey giyer; model kombinin gömleği yerine onu
   (düz mavi gömlek yerine kahverengi ekose), mankenin ya da avatarın gri tişörtünü çiziyordu. Tek başına giyilen üstte bu hata yok. Çözüm: içteki üst
   kendi panosunda + bu cümleler. Ölçülüp bırakılan: rengi ve deseni istemde yazmak (mağazanın renk bilgisi fotoğrafla her zaman aynı değil: beyaz desenli
   mont düz beyaz çizildi). */
function katman(P) {
  const bul = r => { for (let i = 0; i < P.length; i++) { const j = P[i].findIndex(u => u.rol === r); if (j >= 0) return { ad: ad(P[i][j]), yer: "image " + (i + 1) + (P[i].length >= 3 ? " " + KOSE[j] : P[i].length === 2 ? (j ? " on the right" : " on the left") : "") }; } };
  const d = bul("ceket") || bul("dis"), u = bul("ust") || bul("tek");
  return "Every product photo is the source of only its own one product: the other clothes worn by the person in that photo are not used. " +
    "Some products are cut out of their photo and placed on white: ragged edges, gaps and missing parts come from the cutting and are not part of the design; draw the product whole and clean. " +
    (d && u ? "The " + d.ad + " is worn open. Under it the person wears the " + u.ad + " from " + u.yer + ", clearly visible, with its own colour and pattern; the clothes that are seen under the " + d.ad + " in " + d.yer + " and the grey top of image 0 are replaced by this " + u.ad + ". " : "");
}
export function istem(cins, P, tarif_) {   // tarif_: ürün fotoğraflarından okunan biçim (api/denetim.js cumle)
  const kim = cins === "kadin" ? "woman" : "man";
  const satir = P.map((p, i) => "image " + (i + 1) + " shows " + (p.length >= 3 ? p.map((u, j) => "the " + tarif(u) + " " + KOSE[j]).join(", ").replace(/, ([^,]*)$/, " and $1")
    : p.length === 2 ? "the " + tarif(p[0]) + " on the left and the " + tarif(p[1]) + " on the right" : "the " + tarif(p[0]))).join("; ");
  const tum = P.flat(), var_ = r => tum.some(u => u.rol === r);
  const yasak = [["sunglasses", ""], ["glasses", ""], ["hat", "sapka"], ["jewellery", "kolye|kupe"], ["necklace", "kolye"], ["earrings", "kupe"], ["watch", "saat"], ["belt", "kemer"], ["scarf", "atki"], ["tie", ""]]
    .filter(([, r]) => !r || !r.split("|").some(var_)).map(([a]) => a).join(", ");
  return "Fashion catalog photo edit. Image 0 shows the " + kim + " who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, " +
    (tum.some(eldeMi) ? "" : "relaxed ") + "standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. " +
    "The hairstyle stays exactly as in image 0, including how the hair is tied or pulled back; the hair is not let down or restyled. " +
    "Only image 0 shows the model: the face, head, hairstyle and hair colour in the result come from image 0 alone; never take a face, head or hair from the product images. " +
    "Remove all of the person's original clothing and dress the person only in these products: " + satir + ". " +
    "Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length, fit and cut. Ignore any person, mannequin or background in the product images. " +
    "If a reference image shows the same product from several angles, it is one single product. " +
    (var_("dis") && (var_("ceket") || var_("takim")) ? "The coat is the outermost layer, worn open over the jacket so both are visible. " : var_("dis") || var_("ceket") ? "The jacket or coat is worn over the top. " : "") +
    (var_("dis") || var_("ceket") ? "The outerwear keeps exactly the length and the closure (zip or buttons) shown in its reference image. " : "") +   // v165
    (P.some(p => p.length >= 2) ? "Each product keeps its own colour and material from its own reference image; colours and materials never pass from one product to another shown in the same image. " : "") +
    katman(P) +
    (tarif_ ? "These details must be drawn exactly: " + tarif_ : "") +
    (var_("takim") ? "The suit is worn as a jacket and matching trousers. " : "") +
    (var_("canta") ? CANTA_YER[(tum.find(u => u.rol === "canta") || {}).tur] || CANTA_EL : "") +
    AKS_SIRA.filter(var_).map(r => AKS_GIY[r]).join("") +
    (var_("ayak") ? "" : "Keep the person's plain white sneakers. ") +
    (var_("alt") || var_("tek") || var_("takim") ? "" : "Keep the person's plain grey trousers. ") +
    "The person is fully and modestly clothed. Do not add any garment or accessory that is not in this list: no " + yasak + ", " +
    (var_("canta") ? "" : "bag, ") + "extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.";
}
/* Tek ürün (ürün sayfasında Kendinde gör, 24 Aralık 2026): kişi görsel 0'daki kıyafetiyle kalır, yalnızca bu ürün değişir. Yerine geçtiği parça
   açıkça yazılır: üst giyilince pantolon, alt giyilince üst mutlaka durur (kişi hiçbir üründe çıplak kalmaz). */
const TEK_AD = { ust: { spor: "sports top" }, alt: { pantolon: "trousers", spor: "track pants" }, takim: { "": "matching two-piece set" } };
export function tekTur(rol, k, adi) {
  const t = " " + trSade(adi).replace(/[^a-z0-9]+/g, " ") + " ";
  if (rol === "alt") return /\s(etek|etegi)\s/.test(t) ? "skirt" : /\s(sort|sortu|bermuda|short|shorts)\s/.test(t) ? "shorts" : /\s(tayt\w*|legging\w*)\s/.test(t) ? (/\s(\d+ (in|inch|inc)|kisa|biker|bisikletci)\s/.test(t) ? "mid-thigh biker shorts" : "leggings") : /\s(jean|kot|denim)\s/.test(t) ? "jeans" : TEK_AD.alt[k] || "trousers";
  if (rol === "ust" && k === "spor") return /\s(forma\w*|jersey)\s/.test(t) ? "sports jersey" : TEK_AD.ust.spor;
  if (rol === "takim" && k !== "takim") return k === "spor" ? "tracksuit" : TEK_AD.takim[""];
  if (rol === "tek" && /\stulum\w*\s/.test(t)) return "jumpsuit";
  return "";
}
const TEK_YER = {
  ust: "It replaces the grey top of image 0. The plain grey trousers and the plain white sneakers of image 0 stay exactly as they are. ",
  alt: "It replaces the grey trousers of image 0, and its hem ends at the same height on the leg as in image 1. The plain grey top and the plain white sneakers of image 0 stay exactly as they are. ",
  tek: "It replaces the grey top and the grey trousers of image 0. The plain white sneakers of image 0 stay exactly as they are. ",
  takim: "Both its upper part and its lower part are worn; they replace the grey top and the grey trousers of image 0. The plain white sneakers of image 0 stay exactly as they are. ",
  dis: "It is worn open over the plain grey top of image 0, which stays visible under it, and it keeps exactly the length and the closure (zip or buttons) shown in image 1. The plain grey trousers and the plain white sneakers of image 0 stay exactly as they are. ",
  ayak: "They are worn on both feet and replace the white sneakers of image 0; both shoes are fully visible. The plain grey top and the plain grey trousers of image 0 stay exactly as they are. ",
  canta: "The plain grey top, the plain grey trousers and the plain white sneakers of image 0 stay exactly as they are. " };
const YAN = { ust: "trousers or skirt and the shoes", alt: "top and the shoes", tek: "shoes", takim: "shirt or top under it and the shoes", dis: "clothes under it, the trousers or skirt and the shoes", ayak: "top and the trousers or skirt" }; YAN.ceket = YAN.dis;
const YAN_YER = { ust: "It replaces the grey top of image 0. ", alt: "It replaces the grey trousers of image 0, and its hem ends at the same height on the leg as in image 1. ", tek: "It replaces the grey top and the grey trousers of image 0. ",
  takim: "Both its upper part and its lower part are worn; they replace the grey top and the grey trousers of image 0. ", dis: "It is worn open, and it keeps exactly the length and the closure (zip or buttons) shown in image 1. ", ayak: "They are worn on both feet and replace the white sneakers of image 0; both shoes are fully visible. " };
export function istemTek(cins, u, yan) {
  const kim = cins === "kadin" ? "woman" : "man", a = ad(u);
  return "Fashion catalog photo edit. Image 0 shows the " + kim + " who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, " + (eldeMi(u) ? "" : "relaxed ") +
    "standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. The hairstyle stays exactly as in image 0. " +
    (yan ? "The clothes change. Most important: the" : "Only one thing changes: the") + " person now wears the " + tarif(u) + " from image 1. " + (yan ? YAN_YER[u.rol] || YAN_YER.dis : TEK_YER[u.rol] || TEK_YER.dis) + (u.rol === "canta" ? CANTA_YER[u.tur] || CANTA_EL : "") +
    "Copy the " + a + " faithfully from image 1: same colour, pattern, print, logo, fabric texture, length, fit and cut. Image 1 is the source of only the " + a + ": any other clothes, shoes, person, mannequin or background seen in image 1 are not used. " +
    (yan ? "The right half of image 2 is the shop photo of the same " + a + " on another person. Copy from it only the rest of the outfit: the " + YAN[u.rol] + " are the same garments as in that photo, with the same colour, type and length. Anything not visible there stays as in image 0. If the person in that photo has a bare chest or belly, or wears only a bra, crop top, underwear or swimwear on top, the grey top of image 0 is kept instead. Bags, jewellery, hats and glasses in that photo are not copied. That photo never changes the person, the face, the hair, the pose or the background, and nothing covers the " + a + ". " : "") +
    "If image 1 shows the same product from several angles, it is one single product. " +
    "If the product in image 1 is cut out and placed on white, ragged edges, gaps and missing parts come from the cutting and are not part of the design; draw the product whole and clean. " +
    "The person is fully and modestly clothed. Do not add any " + (yan ? "" : "other garment or ") + "accessory: no hat, glasses, jewellery, watch, scarf, tie, " + (u.rol === "canta" ? "" : "bag, ") + "extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.";
}
const TABAN_ISTEM = {
  kadin: "Full-body studio photograph of one adult woman in her late twenties, a professional fashion catalog model with fair skin and light honey blonde hair tied back in a low bun, natural light makeup. " +
    "She stands straight and relaxed facing the camera, arms hanging naturally slightly away from the body, feet slightly apart. The whole body is visible from the top of the head to the shoes with a little space above and below. " +
    "She wears a plain fitted heather grey crew-neck long-sleeve top, plain grey straight trousers and plain white low sneakers; no logos, no jewellery, no accessories. " +
    "Plain light grey seamless studio background, soft even lighting, photorealistic, sharp focus.",
  erkek: "Full-body studio photograph of one adult man in his late twenties, a professional fashion catalog model with fair skin, short neat dark blonde hair and a clean-shaven face. " +
    "He stands straight and relaxed facing the camera, arms hanging naturally slightly away from the body, feet slightly apart. The whole body is visible from the top of the head to the shoes with a little space above and below. " +
    "He wears a plain fitted heather grey crew-neck t-shirt, plain grey straight trousers and plain white low sneakers; no logos, no jewellery, no accessories. " +
    "Plain light grey seamless studio background, soft even lighting, photorealistic, sharp focus." };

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
/* Ürün fotoğrafı isteğinin başlıkları (v164): dürüst bir bot kimliği, görsel kabulü ve mağazanın kendi adresi (Referer). Tarayıcı
   taklidi, IP döndürme ya da üçüncü taraf görsel vekili (eskiden wsrv.nl) yok. o: ürün sayfasının kökü (istemci gönderir). */
export const BOT_UA = "DipbuBot/1.0 (+https://dipbu.app)";
export const gorselBaslik = (url, o) => ({ "user-agent": BOT_UA, accept: "image/avif,image/webp,image/*,*/*;q=0.8", "accept-language": "tr-TR,tr;q=0.9,en;q=0.8",
  referer: (/^https:\/\/[a-z0-9.-]+$/i.test(o || "") ? o : new URL(url).origin) + "/" });
/* Mağazadan çeker: büyük sürüm, sonra özgün adres; her deneme 5 sn ile sınırlı, olmazsa 0,4 sn ve 1 sn arayla iki tur daha
   (v163). Model çağrısından önce: maliyet yok. Durum kaydı tur başına ("t": zaman aşımı, "x": bağlantı hatası). Döner { veri, tip }; olmazsa "gorsel <durumlar>" hatası. */
export async function gorselCek(url, o) {
  const H = gorselBaslik(url, o), yollar = [...new Set([buyukKaynak(url), url])], durum = [];
  for (let tur = 0; tur < 3; tur++) {
    if (tur) await new Promise(r => setTimeout(r, tur === 1 ? 400 : 1000));
    for (const y of yollar) {
      const ctrl = new AbortController(), zt = setTimeout(() => ctrl.abort(), 5000);
      try {
        const r = await fetch(y, { signal: ctrl.signal, headers: H, cf: { cacheTtlByStatus: { "200-299": 86400, "400-599": 0 } } });
        const ct = r.headers.get("content-type") || "", boy = +(r.headers.get("content-length") || 0);
        if (r.ok && r.body && /^image\//.test(ct) && !(boy > EN_BUYUK_GIRDI)) { const b = await bayt(r); clearTimeout(zt); return { veri: b, tip: ct, durum }; }
        durum.push(r.status + (/^image\//.test(ct) ? (boy > EN_BUYUK_GIRDI ? ":buyuk" : "") : ":" + ct.slice(0, 20)));
        if (r.body) r.body.cancel();
      } catch (e) { durum.push(e && e.name === "AbortError" ? "t" : "x"); }
      clearTimeout(zt);
    }
  }
  throw new Error("gorsel " + durum.join("/"));
}
/* Alınan fotoğraf adresine göre saklanır (v164): aynı görsel için mağazaya ikinci kez gidilmez. Depo: mevcut Manken nesneleri
   ("g|<adres>"; SQLite depolama, Workers Paid'e dahil kota: 5 GB, ayda 50 milyon satır yazma). 14 gün sonra kendiliğinden silinir;
   1,9 MB'tan büyük fotoğraf saklanmaz. Depo okunamazsa doğrudan mağazadan. */
const GORSEL_SAKLA_GUN = 14, GORSEL_SAKLA_EN_COK = 1.9e6;
/* GitHub'daki ürün fotoğrafı deposu (v165, tools/gorsel-depo.js): Hatemoğlu'nun asıl sunucusu Cloudflare Worker'dan gelen ve
   Hatemoğlu'nun Cloudflare önbelleğinde olmayan görsel isteğini 406 ile reddediyor; GitHub'dan gelen istek kabul ediliyor (20/20).
   Slazenger Worker'dan gelen her isteği reddediyor (0/6), GitHub'dan geleni kabul ediyor (20/20); Bahadır 26 Aralık 2026'da aynı yolu onayladı.
   Görseller ürün güncellemesinde GitHub'da çekilip küçültülür (uzun kenar 640) ve sitede data/gorsel/<mağaza>/ altında yayınlanır.
   Dosya adı: sha1(görsel adresi) ilk 20 hane. Ürün katalogda olduğu sürece durur, katalogdan çıkınca silinir. */
const DEPO_MAGAZA = { "www.hatemoglu.com": "hatemoglu", "hatemoglu.com": "hatemoglu", "www.slazenger.com.tr": "slazenger" }, DEPO_KOK = "https://dipbu.app/data/gorsel/";
export const depoAdi = async url => [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(url)))].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 20) + ".jpg";
export async function depodan(url) {
  let m; try { m = DEPO_MAGAZA[new URL(url).hostname]; } catch (e) { return null; } if (!m) return null;
  const ctrl = new AbortController(), zt = setTimeout(() => ctrl.abort(), 5000);
  try {
    const r = await fetch(DEPO_KOK + m + "/" + (await depoAdi(url)), { signal: ctrl.signal, cf: { cacheTtlByStatus: { "200-299": 86400, "400-599": 0 } } }), ct = r.headers.get("content-type") || "";
    if (r.ok && /^image\//.test(ct)) return { veri: await bayt(r), tip: ct };
    if (r.body) r.body.cancel();
  } catch (e) {} finally { clearTimeout(zt); }
  return null;
}
// Sıra (v165): GitHub deposu (DEPO_MAGAZA) → bu Worker'ın 14 günlük deposu → mağaza (yeniden denemelerle) → "fotoğrafı alınamadı" hatası
async function gorselAl(env, url, o) {
  url = asilFoto(url);
  const d = await depodan(url); if (d) return new Response(d.veri, { headers: { "content-type": d.tip } });
  const nes = env && env.MANKEN ? env.MANKEN.get(env.MANKEN.idFromName("g|" + url)) : null;
  if (nes) try { const c = await nes.gorselOku(); if (c) return new Response(c.veri, { headers: { "content-type": c.tip } }); } catch (e) {}
  const g = await gorselCek(url, o);
  if (nes && g.veri.byteLength <= GORSEL_SAKLA_EN_COK) try { await nes.gorselYaz(g.veri, g.tip); } catch (e) {}
  return new Response(g.veri, { headers: { "content-type": g.tip } });
}
/* Kendinde gör (22 Aralık 2026): avatarın yüzü yakından, var olan panolardan birine eklenir (yeni girdi açılmaz, maliyet aynı). Önce tek
   ürünlü ayakkabı ya da alt giyim panosu; yoksa başı kırpılmayan, en az ürünlü pano. Döner: panonun sırası ve yüzün istemdeki yeri. */
export function yuzYeri(P) {
  const tekil = r => P.findIndex(p => p.length === 1 && r.test(p[0].rol));
  let i = tekil(/^ayak$/); if (i < 0) i = tekil(/^alt$/); if (i < 0) i = tekil(/^(canta|tek|takim)$/);
  if (i < 0) P.forEach((p, j) => { if (p.length < 4 && !(p.length === 1 && BAS_ROL.test(p[0].rol)) && (i < 0 || p.length <= P[i].length)) i = j; });
  return i < 0 ? null : { i, yer: (P[i].length === 1 ? "The right half" : P[i].length === 2 ? "The bottom left" : "The bottom right") + " of image " + (i + 1) };
}
// Avatarın başı: bütün avatarlar aynı kadrajda (baş üstte ortada), sabit bölge yeter. Ölçü okunamazsa null (yüz eklenmez)
const YUZ_BOLGE = { ust: 0.035, boy: 0.18, en: 0.135 };   // hepsi görselin boyuna oranla
async function avatarYuzu(env, veri) {
  try {
    const b = await env.IMAGES.info(akis(veri)), H = b.height, W = b.width, yan = Math.round((W - H * YUZ_BOLGE.en) / 2); if (!(H > 600) || yan < 0) return null;
    return bayt((await env.IMAGES.input(akis(veri)).transform({ trim: { top: Math.round(H * YUZ_BOLGE.ust), bottom: Math.round(H * (1 - YUZ_BOLGE.ust - YUZ_BOLGE.boy)), left: yan, right: yan } }).output({ format: "image/jpeg", quality: 92 })).response());
  } catch (e) { return null; }
}
/* Tek üründe yandaki giysiler (Bahadir, 27 Aralık 2026): pantolona bakan kişi üstünde mağazanın mankenindeki tişörtü görsün, gri tişörtü değil. Fotoğrafta
   ürünü giyen biri varsa (maskesi olan ürün) fotoğrafın başsız hâli yüz panosunun sağ yarısına konur: girdi sayısı, boyutu ve ücret değişmez. Yalnız ürün
   çekilmişse ya da yanında giysi görünmüyorsa null: kişi avatarındaki sade gri giysilerle kalır. */
export function yanKes(rol, m) {   // fotoğrafın üstünden kesilecek oran (baş gitmesin); null: yanda giysi görünmüyor
  if (!m || rol === "canta") return null; const { y0, y1 } = m;
  if (rol === "alt") return y0 < 0.2 ? (y1 < 0.93 ? 0 : null) : Math.max(0.2, y0 * 0.4);   // bel çok yukarıdaysa baş zaten yok; altta ayakkabı görünüyorsa kullanılır
  if (rol === "ayak") return y0 < 0.6 ? null : 0.2;
  return y1 > 0.93 ? null : Math.max(0, y0);   // üst, elbise, dış giyim: yakanın üstü kesilir; altında bir şey görünmüyorsa gerek yok
}
/* Mankenin üstünde yalnız sütyen, büstiyer ya da hiçbir şey yoksa o görünüm kişiye taşınmaz (istemde söylemek yetmedi: 27 Aralık 2026 ölçümünde korse şortun
   yanındaki sütyen çizildi). Altta bel üstünün, ceket ve takımda ürünün açık kalan yerinin ne kadarı ten rengi, panodan sayılır. Ten rengine yakın üst de elenir:
   o zaman kişi sade gri üstüyle kalır. a: çözülmüş pano · h: fotoğrafın panodaki yeri { x, y, w, h } · k: üstten kesilen oran. */
export function tenAcik(a, h, k, rol, m) {
  const alt = rol === "alt", bas = alt || rol === "ayak" ? k : m.y0 + (m.y1 - m.y0) * 0.12, son = rol === "ayak" ? m.y0 : alt ? m.y0 + 0.01 : m.y1, pay = alt ? 0.15 : 0.3; if (!/^(alt|ayak|dis|ceket|takim)$/.test(rol)) return false;
  let n = 0, t = 0, hep = 0;
  for (let y = Math.max(0, Math.floor(h.y + (bas - k) / (1 - k) * h.h)); y < Math.min(a.height, h.y + (son - k) / (1 - k) * h.h); y++) for (let x = Math.max(0, Math.floor(h.x + (m.x0 + (m.x1 - m.x0) * pay) * h.w)); x < Math.min(a.width, h.x + (m.x1 - (m.x1 - m.x0) * pay) * h.w); x++) {
    hep++; if (!alt && rol !== "ayak") { const u = (x - h.x) / h.w, v = k + (y - h.y) / h.h * (1 - k), i = Math.floor((u - m.x0) / (m.x1 - m.x0) * m.gen), j = Math.floor((v - m.y0) / (m.y1 - m.y0) * m.yuk); if (j >= m.yuk * 0.6 || m.g[Math.max(0, j) * m.gen + i]) continue; }   // ürünün kendisi sayılmaz
    const q = (y * a.width + x) * 4, R = a.data[q], G = a.data[q + 1], B = a.data[q + 2], cb = 128 - 0.169 * R - 0.331 * G + 0.5 * B, cr = 128 + 0.5 * R - 0.419 * G - 0.081 * B; n++; if (R > 50 && R > G && G > B - 4 && cb > 85 && cb < 122 && cr > 138 && cr < 172) t++;
  }
  return n > 60 && n > hep * 0.08 && t / n > 0.3;
}
async function yuzPano(env, yuz, u, veri) {   // veri: ürünün fotoğrafı (yoksa alınır)
  try {
    const m = (await maskeler(env, [{ ...u, img: asilFoto(u.img) }]))[0], k = yanKes(u.rol, m); if (k === null) return null;
    const ham = veri || await bayt(await gorselAl(env, u.img, u.o)), b = await env.IMAGES.info(akis(ham)); if (!b || Math.abs(b.width / b.height / m.oran - 1) > 0.02) return null;
    const h = { width: 248, height: 496, fit: "pad", background: "#ffffff" };
    const v = await bayt((await env.IMAGES.input(akis(b64(BEYAZ))).draw(env.IMAGES.input(akis(yuz)).transform(h), { left: 4, top: 4 }).draw(env.IMAGES.input(akis(ham)).transform({ ...h, trim: { top: Math.round(b.height * k) } }), { left: 252, top: 4 }).output({ format: "image/jpeg", quality: 88 })).response());
    const by = b.height - Math.round(b.height * k), o = Math.min(248 / b.width, 496 / by), w = b.width * o, y = by * o;
    if (tenAcik(coz(v), { x: 252 + (248 - w) / 2, y: 4 + (496 - y) / 2, w, h: y }, k, u.rol, m)) return null;
    return v;
  } catch (e) { return null; }
}
// Bir, iki ya da dört ürünü 504x504 panoya yerleştirir: tek ürün tam pano, iki ürün yan yana (248x496), 3-4 ürün 2x2 (248x248)
async function pano(env, l, kirp, butun) {   // butun: kesilmeden, eski yol (flux yedeği)
    // kirp: baş kırpma oranı (günün kombini: BAS_KIRP_GK, yaka kesilmesin)
  const r = await Promise.all(l.map(u => u.veri ? Promise.resolve(new Response(u.veri)) : gorselAl(env, u.img, u.o).catch(e => { e.urun = u; throw e; })));   // hata hangi ürünün (mesaj ve panoda işaret)
  const opt = { format: "image/jpeg", quality: 88 };
  /* Maskeli yol (24 Aralık 2026, api/maske.js): ürünün dışındaki her şey (fotoğraftaki kişi, öteki giysileri) beyaza boyanır ve ürün hücresini doldurur.
     Panoda maskesi olan bir ürün varsa pano elle dizilir; çıktı sayısı ve boyutu aynı: görsel başına maliyet ve küçültme kotası değişmez. */
  const M = butun ? [] : await maskeler(env, l.map(u => ({ ...u, img: asilFoto(u.img) })));
  if (M.some(Boolean)) { const ham = await Promise.all(r.map(bayt)); try {
    const n = r.length, ara = n > 1 ? (l.some(u => aksMi(u.rol)) ? (n === 2 ? 48 : 32) : 24) : 0, w = Math.floor((PANO - 8 - ara) / (n > 1 ? 2 : 1)), h = n > 2 ? w : PANO - 8;
    const H = await Promise.all(r.map(async (_, i) => { const veri = ham[i], hucre = { x: i % 2 ? 4 + w + ara : 4, y: i >= 2 ? 4 + h + ara : 4, w, h };
      return { veri, hucre, yer: M[i] ? yerlestir(M[i], await env.IMAGES.info(akis(veri)), hucre) : null }; }));
    let t = env.IMAGES.input(akis(b64(BEYAZ)));
    for (const { veri, hucre: c, yer: y } of H) t = t.draw(env.IMAGES.input(akis(veri)).transform(y ? { trim: y.trim, width: y.w, height: y.h, fit: "pad", background: "#ffffff" } : { width: c.w, height: c.h, fit: "pad", background: "#ffffff" }), { left: y ? y.x : c.x, top: y ? y.y : c.y });
    // Maskesiz hücrenin üstü tamamen açık
    const ust = await ortu(PANO, H.map(({ hucre: c, yer: y }) => y || { tam: 1, x: c.x, y: c.y, w: c.w, h: c.h }));
    const b = await bayt((await t.draw(env.IMAGES.input(akis(ust)), { left: 0, top: 0 }).output(opt)).response()); b.maskeli = 1; return b;
  } catch (e) { kayit({ maske: String((e && e.message) || e).slice(0, 120) }); ham.forEach((b, i) => { r[i] = new Response(b); }); } }   // olmazsa eskisi gibi
  if (r.length === 1) {
    const ham = await bayt(r[0]), kutu = { width: PANO, height: PANO, fit: "pad", background: "#ffffff" };
    /* Manken kimliği (v163): üst ya da dış giyim panoda tek başınaysa ve fotoğraf dikse (boy ≥ 1,25 × en) üstten %20 kırpılır.
       Mankenli ürün fotoğrafında başın tamamı (saç, gözler) büyük ve öndeyse model sabit mankenin yüzünü ve saçını o
       modelinkiyle değiştiriyordu (#1, #5, Fred Perry gömlek); başı fotoğrafta zaten kesik olan #4'te olmuyordu. Ölçüm (12
       mağaza, 40 üst giyim fotoğrafı): mankenli dik fotoğraflarda baş %0–5'te başlıyor, gözler %10–16'da; düz serilmiş (manken-
       siz) dik fotoğraflarda giysi en erken %21,8'de başlıyor: %20 kırpma gözleri ve saçı alır, giysiye dokunmaz. Kare
       fotoğraflar (Puma, Sporthink: çoğu düz serilmiş, yaka üstte) kırpılmaz. Kırpma aynı dönüşümde (trim boyutlandırmadan
       önce uygulanır): ek dönüşüm, girdi ya da boyut yok; info() ücretsiz. Kırpılamazsa (bilgi okunamadı, hata) eskisi gibi. */
    if (BAS_ROL.test(l[0].rol)) try {
      const b = await env.IMAGES.info(akis(ham));
      if (b && b.width > 0 && b.height >= b.width * 1.25) return bayt((await env.IMAGES.input(akis(ham)).transform(Object.assign({ trim: { top: Math.round(b.height * (kirp || BAS_KIRP)) } }, kutu)).output(opt)).response());
    } catch (e) {}
    return bayt((await env.IMAGES.input(akis(ham)).transform(kutu).output(opt)).response());
  }
  let t = env.IMAGES.input(akis(b64(BEYAZ)));
  /* Aksesuar başka bir ürünle aynı panodaysa (atkı botun yanında) aradaki beyaz boşluk genişler: renk ve malzeme birbirine geçmesin
     (v165: bordo atkının yanındaki gri süet bot kahverengi deri çizildi). Pano sayısı ve boyutu aynı; hücre biraz küçülür. */
  const ayir = l.some(u => aksMi(u.rol)) && l.length >= 2, g = ayir ? (r.length === 2 ? 48 : 32) : 0, w = Math.floor((PANO - 8 - g) / 2);   // aksesuarsız: eskisi gibi 248
  const h = r.length === 2 ? 496 : w;
  r.forEach((x, i) => { t = t.draw(env.IMAGES.input(x.body).transform({ width: w, height: h, fit: "pad", background: "#ffffff" }), { left: i % 2 ? 4 + w + g : 4, top: i >= 2 ? 4 + h + g : 4 }); });
  return bayt((await t.output(opt)).response());
}
// Panoda i. ürünün hücresi (yukarıdaki dizilişle aynı; n: panodaki resim sayısı)
export const hucreYeri = (b, n, i, aks) => { if (n === 1) return { b, x: 0, y: 0, w: PANO, h: PANO }; const g = aks ? (n === 2 ? 48 : 32) : b.maskeli ? 24 : 0, w = Math.floor((PANO - 8 - g) / 2), h = n > 2 ? w : PANO - 8; return { b, x: i % 2 ? 4 + w + g : 4, y: i >= 2 ? 4 + h + g : 4, w, h }; };
/* Çizim sonrası kontrol (api/kontrol.js; Bahadir, 26 Aralık 2026): görsel gösterilmeden ürün fotoğrafıyla karşılaştırılır. Uymuyorsa yeniden çizilir, son
   deneme üst modelle (KONTROL_SON); o da uymazsa görsel gösterilmez, hak geri verilir. Modele yalnız çenenin altı gider, hiçbir şey saklanmaz. */
const UYMADI = tek => (tek ? "Bu ürünü" : "Bu kombini") + " doğru çizemedik. Jetonun düşmedi, başka bir " + (tek ? "ürünle" : "kombinle") + " dene.";
export const MODEL_KONTROL = "@cf/google/gemma-4-26b-a4b-it", MODEL_KONTROL_SON = "@cf/black-forest-labs/flux-2-klein-9b", UYMADI_BEKLE = 12 * 36e5;
const veriAdres = b => { let x = ""; for (let i = 0; i < b.length; i += 8192) x += String.fromCharCode(...b.subarray(i, i + 8192)); return "data:image/jpeg;base64," + btoa(x); };
/* Görme modeli genelde 1-4 saniyede cevap verir, arada bir isteği 30-40 saniye bekletiyor (27 Aralık 2026: 4 parçalı görsel 63 saniye sürdü). Cevap yedekMs
   içinde gelmezse aynı istek bir kez daha gönderilir, ilk gelen kullanılır; sureMs dolunca o parça okunmamış sayılır, görsel bekletilmez. */
export const sureli = (is, yedekMs, sureMs) => new Promise((tamam, olmadi) => {
  let acik = 1, ikinci = 0, bitti = 0; const son = f => { if (bitti) return; bitti = 1; clearTimeout(y); clearTimeout(z); f(); };
  const bir = () => is().then(r => son(() => tamam(r)), e => { acik--; if (!ikinci) iki(); else if (!acik) son(() => olmadi(e)); }), iki = () => { if (ikinci || bitti) return; ikinci = 1; acik++; bir(); };
  const y = setTimeout(iki, yedekMs), z = setTimeout(() => son(() => olmadi(new Error("kontrol gecikti"))), sureMs); bir();
});
// hucre(u): ürünün modele giden panodaki yeri { b: pano, x, y, w, h }. Yeni küçültme yapılmaz (api/kes.js)
async function kontrol(env, l, veri, urunR, sade, hucre) {
  const o = { usd: 0, fark: [], okunmaz: 0, vucutsuz: 1 }, m = env.MODEL_KONTROL || MODEL_KONTROL, acik = new Map(), ac = b => { if (!acik.has(b)) acik.set(b, coz(b)); return acik.get(b); }, sorgu = q => sureli(async () => { const r = await cagir(env, m, q); o.usd += metinUsd(m, r) || 0; return yanit(r); }, +env.KONTROL_YEDEK_MS || 3000, +env.KONTROL_SURE_MS || 7000);
  try {
    const cikti = coz(veri), G = new Map(), gor = u => { if (!G.has(u)) G.set(u, bolge(cikti, yer(u.rol))); return G.get(u); };
    const urun = u => { if (!urunR.has(u)) { const h = hucre(u); urunR.set(u, kes(ac(h.b), h.x, h.y, h.w, h.h)); } return urunR.get(u); };
    const f = await kontrolEt(l, async u => veriAdres(urun(u).jpeg), async u => veriAdres(gor(u).jpeg), sorgu, sade,
      u => l.length > 1 && l.some(y => y.rol === "dis" || y.rol === "ceket") && u.rol === "ust" ? false : kaydi(renkOlc(urun(u).px, gor(u).px, u.rol))); o.fark = f.slice(); o.okunmaz = f.okunmaz; o.vucutsuz = f.vucutsuz;
  } catch (e) { o.hata = String((e && e.message) || e).slice(0, 120); }   // vucutsuz 1 kalır: açıklığına bakılamayan görsel gösterilmez (olustur)
  return o;
}
/* FLUX çağrısı: çıktı işaretlenirse (3030) en çok iki kez daha. Süzgeç büyük marka amblemini (Nike, Puma, adidas) çoğu üründe geçirmiyor: aynı istem
   yeni tohumla da takılıyordu (25 Aralık 2026 ölçümü: 19 markalı üründen 8'i üç denemede de). Sonraki denemelerde ürün amblemsiz
   ve kesilmemiş fotoğrafla istenir: takılan 8 ürünün 8'i ikinci denemede çıktı (kesilmiş fotoğrafla 7'de 5). Günün kombininde (amblem = 1) amblem silinmez: herkese gösterilen görsel ürünle birebir olmalı, takılan kombin elenir. */
const AMBLEMSIZ = "Leave out every brand logo, emblem, trademark symbol and brand lettering: wherever a product shows one, draw plain material in the surrounding colour instead.";
export const amblemsiz = p => p.replace("print, logo, fabric", "print, fabric").replace(/Copy (every product|the [^.:]*?) faithfully/, "Every garment, shoe and bag in the result is an unbranded plain version of the product. " + AMBLEMSIZ + " $&") + " " + AMBLEMSIZ;
/* yedek: üretim güvenlik süzgecine takılırsa sonraki denemeler ürünün kesilmemiş fotoğrafıyla yapılır (24 Aralık 2026: kişiden ayrı kesilen kısa tayt
   8 denemenin 6'sında reddediliyordu, bütün fotoğrafla hiç). Deneme sayısı aynı. */
async function flux(env, prompt, girdiler, tohum, yedek, amblem, model) {
  let son, isaret = 0;   // isaret: çıktısı işaretlenen (ama üretilen) deneme sayısı; maliyet hesabı için
  for (let d = 0; d < 3; d++) {
    const form = new FormData();
    form.append("prompt", prompt);
    girdiler.forEach((b, i) => form.append("input_image_" + i, new Blob([b], { type: "image/jpeg" }), "g" + i + ".jpg"));
    form.append("width", "768"); form.append("height", "1024");
    form.append("seed", String(tohum !== undefined && d === 0 ? tohum : Math.floor(Math.random() * 2147483647)));
    const fr = new Response(form);
    try {
      const cik = await env.AI.run(model || env.MODEL_MANKEN || MODEL_MANKEN, { multipart: { body: fr.body, contentType: fr.headers.get("content-type") } });
      const s = cik && (cik.image || (cik.result && cik.result.image));
      if (!s) throw new Error("bos cikti");
      return { veri: b64(String(s).replace(/^data:[^,]+,/, "")), deneme: d + 1, sade: !amblem && isaret > 0 };   // sade: ürün amblemsiz istendi, baskısının olmaması hata sayılmaz
    } catch (e) {
      son = e; const f = /3030|flagged/i.test(String((e && e.message) || e)); if (f) isaret++;
      try { e.isaret = isaret; } catch (x) {}
      if (f && !amblem && isaret === 1) prompt = amblemsiz(prompt);
      if (f && yedek && isaret === 1 && girdiler.some(b => b.maskeli)) try { girdiler = [girdiler[0], ...await yedek()]; } catch (x) {}
      if (!f && !/bos cikti/.test(String((e && e.message) || e))) throw e;   // boş çıktı: yeniden denenir
    }
  }
  throw son;
}
async function jpegYap(env, veri) {
  if (tip(veri) === "image/jpeg" && veri.length <= EN_BUYUK_CIKTI) return veri;
  return bayt((await env.IMAGES.input(akis(veri)).output({ format: "image/jpeg", quality: 86 })).response());
}

/* Yapay zekâ görselinin makineyle okunan işareti: XMP'de IPTC DigitalSourceType = trainedAlgorithmicMedia (AB Yapay Zekâ Yasası m.50, IPTC).
   Görsel verilirken eklenir: eski görseller de işaretlenir, saklanan dosya ve maliyet değişmez. */
const XMP = new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta>');
export function aiIsaret(v) {
  const b = v instanceof Uint8Array ? v : new Uint8Array(v); if (b[0] !== 0xff || b[1] !== 0xd8) return b;
  const n = XMP.length + 2, i = b[2] === 0xff && b[3] === 0xe0 ? 4 + b[4] * 256 + b[5] : 2, o = new Uint8Array(b.length + n + 2);   // JFIF bölümü başta kalır
  if (i > b.length) return b;
  o.set(b.subarray(0, i)); o.set([0xff, 0xe1, n >> 8, n & 255], i); o.set(XMP, i + 4); o.set(b.subarray(i), i + 4 + XMP.length); return o;
}

export class Manken extends DurableObject {
  // Nesne türleri (adıyla): "k|<anahtar>" bir kombinin görseli · "sayac|<gün>" günlük üretim · "taban|<sürüm>|<cins>|<tohum>" manken
  // Sayaç: n bugünkü yeni görsel (hepsi) · u ücretsiz üretimde modelin çizdiği çıktı (işaretlenip atılanlar dahil: masraf onlarda da var) · d görsel küçültme kotası doldu (9422)
  async kac() { const m = await this.ctx.storage.get(["n", "u", "d"]); return { n: m.get("n") || 0, ucretsiz: m.get("u") || 0, kotaDolu: !!m.get("d") }; }
  async bak(sinir) { return ((await this.ctx.storage.get("n")) || 0) < sinir; }
  async frenBak(sinir) { return ((await this.ctx.storage.get("u")) || 0) < sinir; }
  async say(o) {   // o: { gorsel, ucretsiz, dolu }; boşsa bir görsel
    const { gorsel = 0, ucretsiz = 0, dolu = 0 } = o || { gorsel: 1 }, m = await this.ctx.storage.get(["n", "u"]);
    await this.ctx.storage.put({ n: (m.get("n") || 0) + gorsel, u: (m.get("u") || 0) + ucretsiz, ...(dolu ? { d: 1 } : {}) });
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 3 * 864e5);
    return true;
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
  async sil() { await this.ctx.storage.deleteAll(); return true; }   // Kendinde gör görseli (avatar.js gorselSil)
  // "g|<adres>": mağazadan alınmış ürün fotoğrafı (gorselAl); 14 gün sonra alarm siler
  async gorselOku() { const v = await this.ctx.storage.get("g"); return v && v.veri ? { veri: new Uint8Array(v.veri), tip: v.tip || "image/jpeg" } : null; }
  async gorselYaz(veri, tip) { await this.ctx.storage.put("g", { veri: tampon(veri), tip, at: Date.now() }); await this.ctx.storage.setAlarm(Date.now() + GORSEL_SAKLA_GUN * 864e5); return true; }
  // "dosya" nesnesi: bağlantıyla açılan video (api/dosya.js); alarm kurulmaz
  async dosyaBilgi() { return (await this.ctx.storage.get("dosya")) || null; }
  async dosyaOku(s, i) { return (await this.ctx.storage.get("dp|" + s + "|" + i)) || null; }
  async dosyaYaz(s, i, veri) { await this.ctx.storage.put("dp|" + s + "|" + i, veri); return true; }
  async dosyaBitir(s, boy) { if (boy) await this.ctx.storage.put("dosya", { s, boy, at: Date.now() }); else await this.ctx.storage.delete("dosya");
    for (const k of (await this.ctx.storage.list({ prefix: "dp|" })).keys()) if (!boy || !k.startsWith("dp|" + s + "|")) await this.ctx.storage.delete(k); return true; }
  async oku() { const v = await this.ctx.storage.get("img"); return v ? { tip: (await this.ctx.storage.get("tip")) || "image/jpeg", veri: v } : null; }
  async var_() { return !!(await this.ctx.storage.get("tip")); }
  async denetimli(roller) { const m = await this.ctx.storage.get(["den", "dens"]); return !!m.get("den") && DEN.gecerli(m.get("dens"), roller); }   // günün kombini görseli denetimden geçti mi
  async denetimSil() { await this.ctx.storage.delete("den"); return true; }
  // "gk-denetim": denetim kayıtları (40 gün) ve toplam harcama
  async gkHarca(usd) { const v = ((await this.ctx.storage.get("usd")) || 0) + (usd || 0); if (usd) await this.ctx.storage.put("usd", v); return v; }
  async gkYaz(k) { await this.ctx.storage.put("d|" + k.gun + "|" + k.cins + "|" + k.anahtar, k); const son = "d|" + new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), e = [...(await this.ctx.storage.list({ prefix: "d|", end: son })).keys()]; if (e.length) await this.ctx.storage.delete(e.slice(0, 100)); return true; }
  async gkSon(l) { if (l) await this.ctx.storage.put("son", { at: Date.now(), l }); return (await this.ctx.storage.get("son")) || null; }   // son turun sonucu
  // Cevap alınamayan denemeler: { "<cins>|<anahtar>": { n, ne } }; yalnız o günün kaydı tutulur
  async gkHata(gun, k, ne) { let h = (await this.ctx.storage.get("hata")) || {}; if (h.gun !== gun) h = { gun, l: {} }; if (k) { const e = h.l[k] || { n: 0 }; h.l[k] = { n: e.n + 1, ne: String(ne || "").slice(0, 80) }; await this.ctx.storage.put("hata", h); } return h.l; }
  async gkListe() { return [...(await this.ctx.storage.list({ prefix: "d|" })).values()]; }
  async kullanilan() { return (await this.ctx.storage.get("kul")) || null; }
  // Manken (taban): bir kez üretilir, sonra hep aynı görsel
  async taban(cins, tohum) {
    const v = await this.ctx.storage.get("img"); if (v) return new Uint8Array(v);
    if (this.isliyor) return this.isliyor;
    this.isliyor = (async () => {
      try {
        const f = await flux(this.env, TABAN_ISTEM[cins], [], tohum);
        const veri = await jpegYap(this.env, f.veri);
        await this.ctx.storage.put({ img: tampon(veri), tip: "image/jpeg", at: Date.now() });
        return veri;
      } finally { this.isliyor = null; }
    })();
    return this.isliyor;
  }
  /* Günün kombini görseli (23 Aralık 2026): üret, gerçek ürünlerle kıyasla (api/denetim.js), uymuyorsa yeni tohumla en çok enCok kez. Yalnız uyan görsel
     saklanır. adlar: görsel adresi → ürünün mağazadaki tam adı. Döner: { durum: "ok" | "red" | "hata", deneme, fark, usd (hepsi), ekUsd (ilk görsel hariç) } */
  async gkOlustur(istek, adlar, enCok, butce, renkler) {   // renkler: { fotoğraf: kombinde beklenen renk }
    const o = { durum: "hata", deneme: 0, fark: [], usd: 0, ekUsd: 0 }; if (this.isliyor) return o;
    const say = (usd, ek) => { o.usd += usd; if (ek) o.ekUsd += usd; };
    this.isliyor = (async () => {
      try {
        const env = this.env, P = panolar(istek.urunler, 1), l = P.flat(), T = new Map(), tohum = TABAN_TOHUM[istek.cins];
        const sorgu = async q => { for (let d = 0; d < 2; d++) try { const r = await cagir(env, DEN.MODEL_DENETIM, q); say(metinUsd(DEN.MODEL_DENETIM, r) || 0, 1); return yanit(r); } catch (e) { if (d) throw e; } };
        const adres = (b, t) => { let x = ""; for (let i = 0; i < b.length; i += 8192) x += String.fromCharCode(...b.subarray(i, i + 8192)); return "data:" + t + ";base64," + btoa(x); };
        await Promise.all(l.map(async u => { const r = await gorselAl(env, u.img, u.o).catch(e => { e.urun = u; throw e; }), ham = { ...u, ad: adlar[u.img] || u.ad };
          T.set(u, DEN.adDuzelt(ham, DEN.tarifCoz(u, await sorgu(DEN.tarifIstek(ham, adres(await bayt(r), (r.headers.get("content-type") || "image/jpeg").split(";")[0]), true))))); }));
        const okunmaz = l.filter(u => !T.get(u)); if (okunmaz.length) { o.durum = "red"; o.fark = okunmaz.map(u => ({ rol: u.rol, img: u.img, ne: ["ürün fotoğrafı okunamadı"] })); return o; }
        const ne = u => DEN.cizilmez(T.get(u)) || DEN.koyu(T.get(u), (renkler || {})[u.img]), zor = l.filter(ne); if (zor.length) { o.durum = "red"; o.fark = zor.map(u => ({ rol: u.rol, img: u.img, ne: [ne(u)] })); return o; }   // görsel hiç çizilmez, yedeğe geçilir
        const sakla = async veri => { o.durum = "ok"; await this.ctx.storage.put({ img: tampon(veri), tip: "image/jpeg", at: Date.now(), kul: l.map(u => u.img), den: Date.now(), dens: DEN.SURUM }); };
        const cumle = l.map(u => DEN.cumle(u, T.get(u))).join(""); l.forEach(u => { const t = DEN.turu(u, T.get(u)); if (t) u.tur = t; });
        const [tabanB, ...panoB] = await Promise.all([env.MANKEN.get(env.MANKEN.idFromName("taban|" + TABAN_SURUM + "|" + istek.cins + "|" + tohum)).taban(istek.cins, tohum), ...P.map(p => pano(env, p, BAS_KIRP_GK))]);
        const taban = await bayt((await env.IMAGES.input(akis(tabanB)).transform({ width: 378, height: 504, fit: "cover" }).output({ format: "image/jpeg", quality: 90 })).response()), birim = mankenUsd(1 + panoB.length);
        const urunR = new Map(); while (o.deneme < enCok && (!o.deneme || o.ekUsd + birim < butce)) {
          let f; try { f = await flux(env, istem(istek.cins, P, cumle), [taban, ...panoB], undefined, () => Promise.all(P.map(p => pano(env, p, BAS_KIRP_GK, 1))), 1); } catch (e) { say(birim * ((e && e.isaret) || 0), 1); if (/3030|flagged/i.test(String(e && e.message))) { o.durum = "red"; o.fark = [{ rol: "", ne: ["görsel çıkmadı"] }]; return o; } throw e; }
          say(birim, o.deneme > 0); if (f.deneme > 1) say(birim * (f.deneme - 1), 1); o.deneme++;
          const veri = await jpegYap(env, f.veri), b = await env.IMAGES.info(akis(veri));
          const yakin = async rol => { const [us, al, ya] = DEN.BOLGE[rol], yan = Math.round(b.width * ya);
            return adres(await bayt((await env.IMAGES.input(akis(veri)).transform({ trim: { top: Math.round(b.height * us), bottom: Math.round(b.height * al), left: yan, right: yan }, width: 640 }).output({ format: "image/jpeg", quality: 88 })).response()), "image/jpeg"); };
          // Ürünün modele giden panodaki hücresi ile görseldeki yeri; ölçülemezse karar modelin
          let cz; const renk = u => { try { if (u.rol === "ust" && l.some(y => y.rol === "dis" || y.rol === "ceket")) return false;
            if (!urunR.has(u)) { const p = P.findIndex(x => x.includes(u)), h = hucreYeri(panoB[p], P[p].length, P[p].indexOf(u), P[p].some(y => aksMi(y.rol))); urunR.set(u, kes(coz(h.b), h.x, h.y, h.w, h.h).px); }
            cz = cz || coz(veri); if (u.rol === "ayak") return ayakKaydi(urunR.get(u), cz); const r = renkOlc(urunR.get(u), bolge(cz, yer(u.rol)).px, u.rol); return kaydi(r) || acikKoyu(r); } catch (e) { return false; } };
          const fark = await DEN.denetle(l, T, adres(veri, "image/jpeg"), yakin, sorgu, renk); if (!fark) { o.durum = "hata"; o.ayrinti = "denetim cevap vermedi"; continue; }
          o.fark = fark; if (fark.length) { o.durum = "red"; continue; }
          await sakla(veri); return o;
        }
        return o;
      } catch (e) { o.durum = "hata"; o.ayrinti = String((e && e.message) || e).slice(0, 160); return o; }
      finally { this.isliyor = null; kayit({ gkDenetim: o }); }
    })();
    return this.isliyor;
  }
  // fren: ücretsiz üretimde günlük acil durum sınırı; 0 / boş: ücretli (Plus, jeton) ya da sistem görseli, sayılmaz ve durmaz
  async olustur(istek, fren, gun) {
    if (await this.var_()) return { ok: true, yeni: false, kullanilan: await this.kullanilan() };
    // Üç denemede de ürüne uymayan görsel 12 saat yeniden denenmez: aynı sonuç çıkıyor, masrafı büyük
    if (this.env.KONTROL === "1" && Date.now() - ((await this.ctx.storage.get("uymadi")) || 0) < UYMADI_BEKLE) return { ok: false, durum: 503, usd: 0, uymadi: 1, hata: UYMADI(istek.tek) };
    // Aynı anda gelen aynı kombin bir kez üretilir; süren üretime katılan istek ücretsizdir (yeni: false → hakkı geri verilir)
    if (this.isliyor) return this.isliyor.then(s => Object.assign({}, s, { usd: 0 }, s.ok ? { yeni: false } : {}));   // maliyet yalnızca ilk isteğe yazılır
    this.isliyor = (async () => {
      const t0 = Date.now(); let usd = 0, deneme = 0, birim = 0;   // bir denemenin maliyeti (liste fiyatı)
      const sayac = this.env.MANKEN.get(this.env.MANKEN.idFromName("sayac|" + gun));
      try {
        if (fren && !(await sayac.frenBak(fren))) return { ok: false, hata: (istek.yuzEkle ? "Kendinde gör" : "Mankende gösterim") + " bugünlük doldu. Yarın yeniden dene.", durum: 429 };
        const P = panolar(istek.urunler), tohum = TABAN_TOHUM[istek.cins];
        const tabanNes = this.env.MANKEN.get(this.env.MANKEN.idFromName("taban|" + TABAN_SURUM + "|" + istek.cins + "|" + tohum));
        const yy = !istek.taban || !istek.yuzEkle ? null : istek.tek ? { i: -1, yer: "Image 2" } : yuzYeri(P), yuz = yy ? await avatarYuzu(this.env, istek.taban) : null;   // Kendinde gör: yüz yakından
        // Tek ürün: fotoğraf bir kez alınır, ürün panosu ile yandaki giysiler aynı fotoğraftan
        const u0 = P[0][0], ham = istek.tek && yuz ? gorselAl(this.env, u0.img, u0.o).then(bayt).catch(e => { e.urun = u0; throw e; }) : null, yanS = ham ? ham.then(v => yuzPano(this.env, yuz, u0, v)) : null;
        const panoYap = butun => [...P.map((p, i) => ham ? ham.then(v => pano(this.env, [{ ...u0, veri: v }], 0, butun)) : pano(this.env, yuz && i === yy.i ? p.concat([{ veri: yuz, rol: "yuz" }]) : p, 0, butun)), ...(istek.tek && yuz ? [yanS.then(v => v || pano(this.env, [{ veri: yuz, rol: "yuz" }]))] : [])];
        const [tabanB, ...panoB] = await Promise.all([istek.taban ? istek.taban : tabanNes.taban(istek.cins, tohum), ...panoYap()]);   // tek ürün: yüz ayrı panoda (yine en çok 3 girdi, kombinden ucuz)   // istek.taban: Kendinde gör (api/avatar.js) kişinin avatarı
        // Manken girdisi 378x504 (512'nin altı, tek kare): Cloudflare belgesine göre her girdi 512x512'den küçük olmalı — Kendinde gör'ün
        // avatarı da aynı boyutta gider (v171'deki 768x1024 bu sınırı aşıyordu, 21 Aralık 2026 geri alındı). Kendinde gör'de yalnızca
        // tohum ve ek istem farklı (avatar.js); maliyet Mankende gör'le aynı.
        const yan = !!(yanS && await yanS); if (yan) yy.yer = "The left half of image 2";
        const ek = !istek.ekIstem ? "" : " " + (yuz ? istek.ekIstem.replace("{yer}", yy.yer) : istek.ekIstem.replace(/^\{yer\}[^.]*\. /, ""));
        const taban = await bayt((await this.env.IMAGES.input(akis(tabanB)).transform({ width: 378, height: 504, fit: "cover" }).output({ format: "image/jpeg", quality: 90 })).response());
        birim = mankenUsd(1 + panoB.length);
        const kip = this.env.KONTROL || "", urunR = new Map(), son = this.env.MODEL_KONTROL_SON || MODEL_KONTROL_SON, KN = []; let kSn = 0;
        let f, veri, nk;
        for (let d = 0; d < 3; d++) {
          const ust = d === 2, bu = ust ? manken9Usd(1 + panoB.length) : birim;
          try { f = await flux(this.env, (istek.tek ? istemTek(istek.cins, P[0][0], yan) : istem(istek.cins, P)) + ek, [taban, ...panoB], d && istek.tohum !== undefined ? istek.tohum + 1000 * d : istek.tohum, () => Promise.all(panoYap(1)), 0, ust ? son : undefined); }
          catch (e) { usd += bu * ((e && e.isaret) || 0); throw e; }
          usd += bu * f.deneme; deneme += f.deneme; veri = await jpegYap(this.env, f.veri);
          if (!kip) break;
          const t1 = Date.now(), sor = () => kontrol(this.env, P.flat(), veri, urunR, f.sade, u => { const p = P.findIndex(l => l.includes(u)); return hucreYeri(panoB[p], P[p].length + (yuz && p === yy.i ? 1 : 0), P[p].indexOf(u), P[p].some(y => aksMi(y.rol))); }); let k = await sor(); usd += k.usd;
          if (kip === "1" && k.vucutsuz) { k = await sor(); usd += k.usd; }   // açıklık cevabı gelmedi: aynı görsel bir kez daha sorulur (canlıda 97 görselin 1'i, 25-31 Aralık 2026)
          kSn += (Date.now() - t1) / 1000; KN.push(k.hata || k.fark.map(x => x.rol + ":" + x.ne.join("+")).join(" ") || (k.okunmaz ? "okunamadı " + k.okunmaz : "uygun"));
          if (kip !== "1") break;
          if (!k.fark.length || (ust && k.fark.every(x => x.ne.join() === "renk"))) {
            if (!k.vucutsuz) break;
            kayit({ ok: false, hata: "kontrol cevapsız", kontrol: KN, cins: istek.cins, usd, sn: (Date.now() - t0) / 1000 }); await sayac.say({ ucretsiz: fren ? deneme : 0 });
            return { ok: false, durum: 503, usd, hata: "Görseli şu an kontrol edemedik, bu yüzden göstermiyoruz. Jetonun düşmedi, biraz sonra yeniden dene." }; }   // yalnız tonu kaymış: üst model de düzeltemediyse gösterilir
          if (ust) { await this.ctx.storage.put("uymadi", Date.now()); kayit({ ok: false, uymadi: KN, cins: istek.cins, usd, urunler: istek.urunler.map(u => u.img.slice(0, 90)), sn: (Date.now() - t0) / 1000 });
            await sayac.say({ ucretsiz: fren ? deneme : 0 }); return { ok: false, durum: 503, usd, uymadi: 1, hata: UYMADI(istek.tek) }; }
        }
        if (istek.taban && !P.flat().some(u => u.rol === "sapka")) { const n = yuzNakli(istek.taban, veri); veri = n.veri; nk = n.r.ok ? Math.round(n.r.v * 100) / 100 : n.r.neden; }   // Kendinde gör: yüz avatarın kendisi (yuz-nakil.js)
        else if (istek.taban) veri = izsiz(veri);
        const kul = P.flat().map(u => u.img);
        await this.ctx.storage.put({ img: tampon(veri), tip: "image/jpeg", at: Date.now(), kul });
        await sayac.say({ gorsel: 1, ucretsiz: fren ? deneme : 0 });
        kayit({ ok: true, cins: istek.cins, parca: kul.length, deneme, kontrol: KN.length ? KN : undefined, kontrolSn: KN.length ? Math.round(kSn * 10) / 10 : undefined, nakil: nk, sn: (Date.now() - t0) / 1000 });
        return { ok: true, yeni: true, kullanilan: kul, usd };
      } catch (e) {
        const m = String((e && e.message) || e), bos = fren && birim ? (e && e.isaret) || 0 : 0, dolu = /9422/.test(m) ? 1 : 0;
        if (bos || dolu) try { await sayac.say({ ucretsiz: bos, dolu }); } catch (x) {}   // görsel çıkmasa da masrafı olan deneme frene yazılır
        kayit({ ok: false, cins: istek.cins, hata: m.slice(0, 200), parca: e && e.urun ? e.urun.k + " " + e.urun.img.slice(0, 120) : undefined, urunler: istek.urunler.map(u => u.img.slice(0, 90)), sn: (Date.now() - t0) / 1000 });
        return { ok: false, durum: 503, usd, ayrinti: m.slice(0, 160), img: /^gorsel/.test(m) && e.urun ? e.urun.img : undefined,   // istemci o parçayı panoda işaretler
          hata: /neuron|quota|capacity|3036|4006|9422/i.test(m) ? "Mankende gösterim şu an kullanılamıyor. Biraz sonra yeniden dene."
            : /^gorsel/.test(m) && istek.tek ? "Ürünün fotoğrafı mağazadan alınamadı. Biraz sonra yeniden dene."
            : /^gorsel/.test(m) ? (IYELIK[e.urun && e.urun.k] || "Bir ürünün") + " fotoğrafı mağazadan alınamadı. O parçayı “Değiştir”le başka bir ürünle dene."
            : /3030|flagged/i.test(m) && istek.tek ? "Bu ürün için görsel oluşturulamadı. Başka bir ürünle dene."
            : /3030|flagged/i.test(m) ? "Bu kombin için görsel oluşturulamadı. Bir parçayı değiştirip yeniden dene."
            : "Görsel oluşturulamadı. Biraz sonra yeniden dene." };
      } finally { this.isliyor = null; }
    })();
    return this.isliyor;
  }
}

/* Günün kombini görselleri sistem tarafından üretilir (worker.js scheduled, yarım saatte bir): yayındaki data/gunun-kombini.js okunur; yalnız BUGÜNÜN
   kombininin görseli üretilip gerçek ürünlerle kıyaslanır (gkOlustur). Uymazsa "red" yazılır ve sıradaki yedek (V.yedek) denenir; ilk uyanda durulur. Uyan yedekse ya da
   hepsi uymadıysa "yayin" döner: site yeniden yayınlanır (api/guncelleme.js gkYayinTik), tools/gunun-kombini.js GET /manken/gk.json'dan okuyup uyanı günün kombini yapar ya da
   yenilerini kurar; bir gün için en çok GK_KOMBIN kombin denenir. Onaylanan görsel gün boyu kalır. Kişinin hakkından düşmez. Günde en çok GK_GUNLUK görsel ve butce(). */
const GK_DENEME = 2, GK_KOMBIN = 16, GK_GUNLUK = 20, GK_HATA = 2, gkDen = env => env.MANKEN.get(env.MANKEN.idFromName("gk-denetim"));
// Onaylandıktan sonra göz kontrolünde ürüne benzemediği görülen görseller: bir kez kaldırılır (yönetimdeki "Değiştir" ile aynı yol), o gün yedeğe geçilir
const GK_KALDIR = ["37b5f4e8e946b0164e437250b076fd99", "64e034d485b39d683c7d83abb94bb609"];   // 29 Aralık 2026 kadın: loafer kızıl kahve, kısa paça jean uzun çizildi · 30 Aralık kadın: loaferın zinciri yok, pantolon kısa ve dar çizildi
export async function gkMankenUret(env, kaynak, kaldir = GK_KALDIR) {
  if (!env.MANKEN || !env.IMAGES) return { atlandi: "manken kapalı" };
  const tr = t => new Date(t + 3 * 3600e3).toISOString().slice(0, 10), bugun = tr(Date.now());
  let V; try {
    const r = await fetch((kaynak || "https://dipbu.app/data/gunun-kombini.js") + "?v=" + Date.now(), { cf: { cacheTtl: 0 } });
    const t = await r.text(), i = t.indexOf("{"), j = t.lastIndexOf("}"); V = JSON.parse(t.slice(i, j + 1));
  } catch (e) { return { hata: "günün kombini okunamadı: " + String((e && e.message) || e).slice(0, 120) }; }
  const sayac = env.MANKEN.get(env.MANKEN.idFromName("gk-sistem|" + bugun)), D = gkDen(env), gun = bugun, sonuc = []; let yayin = "";
  for (const k of await D.gkListe()) if (k.gun === gun && k.durum === "ok" && kaldir.includes(k.anahtar)) await gkYonetim(env, k);
  const eski = await D.gkListe();
  // Sabah olduğu hâlde bugünün kombini yayında yoksa site yeniden yayınlanır
  if (new Date(Date.now() + 3 * 3600e3).getUTCHours() >= 6 && ["kadin", "erkek"].some(c => !((V.gunler || {})[gun] || {})[c])) yayin = "kurulmadı";
  for (const cins of ["kadin", "erkek"]) { const ana = ((V.gunler || {})[gun] || {})[cins], ADAY = [ana, ...(((V.yedek || {})[gun] || {})[cins] || [])].filter(k => k && Array.isArray(k.mnk) && k.mnk.length > 1); let red = 0;
   // Onaylı aday varsa o; yoksa GK_HATA kez cevap alınamayan aday sona kalır, sıradaki denenir (29 Aralık 2026: aynı aday her yarım saatte yeniden denenip para harcadı, kadın kombini saatlerce mankensiz kaldı)
   const HT = await D.gkHata(gun), SIRA = []; for (const G of ADAY) { const i = mankenIstek({ cins, urunler: G.mnk }, aksIzin(env, false), env.MANKEN_AKS_EN_COK), a = typeof i === "string" ? "" : await mankenAnahtar(i.cins, panolar(i.urunler).flat().map(u => u.img), GK_SURUM);
    SIRA.push([eski.some(x => x.gun === gun && x.cins === cins && x.anahtar === a && x.durum === "ok" && DEN.gecerli(x.s, i.urunler.map(u => u.rol))) ? -1 : Math.floor(((HT[cins + "|" + a] || {}).n || 0) / GK_HATA), G]); }
   SIRA.sort((a, b) => a[0] - b[0]);
   for (const [, G] of SIRA) {
    const ist = mankenIstek({ cins, urunler: G.mnk }, aksIzin(env, false), env.MANKEN_AKS_EN_COK);
    if (typeof ist === "string") { sonuc.push({ gun, cins, red: ist }); continue; }
    const anahtar = await mankenAnahtar(ist.cins, panolar(ist.urunler).flat().map(u => u.img), GK_SURUM), nes = env.MANKEN.get(env.MANKEN.idFromName("k|" + anahtar));
    const l = eski.filter(x => x.gun === gun && x.cins === cins), v = l.find(x => x.anahtar === anahtar);
    if (v && (v.durum === "red" || DEN.gecerli(v.s, ist.urunler.map(u => u.rol)))) { sonuc.push({ gun, cins, var: v.durum }); if (v.durum === "red") { red++; continue; } if (G !== ana) yayin = "yedek"; break; }
    if (Array.isArray(G.parcalar) && G.parcalar.some(p => p.yok)) { sonuc.push({ gun, cins, sinir: "tükendi" }); continue; }   // ürünü biten kombine görsel üretilmez
    if ((await D.gkListe()).filter(x => x.gun === gun && x.cins === cins && x.durum === "red").length >= GK_KOMBIN) { sonuc.push({ gun, cins, sinir: "kombin" }); break; }
    const kalan = DEN.butce(env, await D.gkHarca(0), bugun, true); if (kalan < 0.003) { sonuc.push({ gun, cins, sinir: "masraf" }); break; }
    if (!(await sayac.bak(GK_GUNLUK))) { sonuc.push({ gun, cins, sinir: "gün" }); break; }
    const adlar = {}; G.mnk.forEach(u => { try { adlar[new URL(u.img).toString()] = u.ad; } catch (e) {} });
    const renkler = {}; (Array.isArray(G.parcalar) ? G.parcalar : []).forEach(p => { try { renkler[new URL(p.img).toString()] = (p.pc || {}).renk || ""; } catch (e) {} });
    // Aynı kombinin yeniden denenen ilk görseli de ek masraftır (o gün için ilk kombin değilse)
    const s = await nes.gkOlustur(ist, adlar, GK_DENEME, kalan, renkler), ek = s.ekUsd + ((l.length || red) && s.deneme ? mankenUsd(4) : 0);
    if (s.deneme) await sayac.say({ gorsel: s.deneme }); await D.gkHarca(ek);
    if (s.usd) await hakTuket(env, "", { tur: "sistem", adet: s.deneme, gorsel: s.deneme, usd: s.usd });
    if (s.durum === "hata") await D.gkHata(gun, cins + "|" + anahtar, s.ayrinti);
    else { const P = Array.isArray(G.parcalar) ? G.parcalar : [], adr = i => (P.find(p => p.img === i) || {}).u;
      await D.gkYaz({ gun, cins, anahtar, s: DEN.SURUM, durum: s.durum, deneme: s.deneme, at: Date.now(), usd: s.usd, ad: G.baslik || "", moda: G.moda || "", cumle: G.modaCumle || "", toplam: P.reduce((t, p) => t + (+p.f || 0), 0),
        parcalar: P.map(p => ({ n: p.n, b: p.b, f: p.f, u: p.u, img: p.img })), fark: s.fark.map(f => ({ rol: f.rol, u: adr(f.img) || "", ne: f.ne })) }); }
    sonuc.push({ gun, cins, durum: s.durum, deneme: s.deneme, hata: s.ayrinti });
    if (s.durum === "red") { red++; continue; } if (s.durum === "ok" && G !== ana) yayin = "yedek"; break;
   }
   // Hepsi uymadı: yeni kombin için hak ve para varsa site yeniden yayınlanır
   if (ADAY.length && red === ADAY.length && (await D.gkListe()).filter(x => x.gun === gun && x.cins === cins && x.durum === "red").length < GK_KOMBIN && DEN.butce(env, await D.gkHarca(0), bugun, true) >= 0.003) yayin = yayin === "yedek" ? yayin : "uymadı";
  }
  kayit({ gk: sonuc }); await D.gkSon(sonuc.map(x => ({ gun: x.gun, cins: x.cins, sonuc: x.sinir || x.durum || x.var || "red", ...(x.hata ? { neden: String(x.hata).slice(0, 80) } : {}) })));
  return { sonuc, yayin };
}

// Yönetim sayfası (api/hak.js): kayıtlar ve masraf; "red": yönetici görseli beğenmedi, gösterilmez ve o gün için başka kombin kurulur
export async function gkYonetim(env, g) {
  if (!env.MANKEN) return { hata: "Mankende gösterim kapalı." }; const D = gkDen(env);
  if (g) { const k = (await D.gkListe()).find(x => x.gun === g.gun && x.cins === g.cins && x.anahtar === g.anahtar); if (!k) return { hata: "Kombin bulunamadı." };
    await env.MANKEN.get(env.MANKEN.idFromName("k|" + k.anahtar)).denetimSil(); for (const x of (await D.gkListe()).filter(x => x.cins === k.cins && x.anahtar === k.anahtar)) await D.gkYaz(Object.assign(x, { durum: "red", elle: 1 })); }
  return { kayit: await D.gkListe(), usd: await D.gkHarca(0), sinir: +(env.GK_DENETIM_USD || 0), bit: env.GK_DENETIM_BIT || "" };
}

// Görseli kombinle uyuşanlar (yalnız ürün adresleri)
const uyanlar = l => l.filter(k => k.durum === "ok" && DEN.gecerli(k.s, /çanta/i.test(k.parcalar.map(p => p.n).join()) ? ["canta"] : [])).map(k => ({ gun: k.gun, cins: k.cins, u: k.parcalar.map(p => p.u) }));
export const gkUyan = async env => uyanlar(await gkDen(env).gkListe());
// Worker'dan çağrılır: GET /manken/gk.json, POST /manken, GET /manken/<anahtar>.jpg, GET /manken/taban/<cins>/<tohum>.jpg
export async function mankenUcu(req, env, url, cevap, izinli, ctx) {
  if (!env.MANKEN || !env.IMAGES) return cevap({ hata: "Mankende gösterim şu an kapalı." }, 503, izinli);
  const resim = (veri, t) => new Response(aiIsaret(veri), { headers: { "content-type": t || "image/jpeg", "cache-control": "public, max-age=2592000, immutable", "access-control-allow-origin": "*" } });
  // Site yayını için: görseli uymayan kombinler (yeniden kurulmaz) ve hazır olanlar (yalnız ürün adresleri), son turun sonucu, kalan pay (%)
  if (url.pathname === "/manken/gk.json" && req.method === "GET") { const D = gkDen(env), l = await D.gkListe(), usd = await D.gkHarca(0), S = +(env.GK_DENETIM_USD || 0);
    return new Response(JSON.stringify({ son: await D.gkSon(), kalan: S ? Math.max(0, Math.round(100 * (1 - usd / S))) : 0, ok: uyanlar(l), red: l.filter(k => k.durum === "red").map(k => ({ gun: k.gun, cins: k.cins, u: k.parcalar.map(p => p.u), kotu: k.fark.map(f => f.u).filter(Boolean), ne: k.fark.map(f => (f.rol || "") + ": " + [].concat(f.ne || []).join(", ")) })) }),
    { headers: { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" } }); }
  const m = url.pathname.match(/^\/manken\/([0-9a-f]{32})\.jpg$/);
  if (m && req.method === "GET") {
    const o = await env.MANKEN.get(env.MANKEN.idFromName("k|" + m[1])).oku();
    return o ? resim(o.veri, o.tip) : new Response("yok", { status: 404 });
  }
  const tb = url.pathname.match(/^\/manken\/taban\/(kadin|erkek)\/([1-8])\.jpg$/);
  if (tb && req.method === "GET") {
    try { return resim(await env.MANKEN.get(env.MANKEN.idFromName("taban|" + TABAN_SURUM + "|" + tb[1] + "|" + tb[2])).taban(tb[1], +tb[2])); }
    catch (e) { return new Response("uretilemedi: " + String((e && e.message) || e).slice(0, 120), { status: 503 }); }
  }
  if (url.pathname !== "/manken" || req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
  if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
  let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
  if (g && g.avatar) return kendindeUcu(req, env, url, cevap, izinli, ctx, g);   // Kendinde gör: sabit manken yerine kişinin avatarı (2 jeton)
  const aksVar = !!(env.MANKEN_AKSESUAR_INCELEME && g && Array.isArray(g.urunler) && g.urunler.some(u => u && AKS_AD[u.rol]));
  const ist = mankenIstek(g, aksIzin(env, aksVar && await incelemeHesabi(req, env, g)), env.MANKEN_AKS_EN_COK);
  if (typeof ist === "string") { kayit({ ok: false, red: ist, n: Array.isArray(g && g.urunler) ? g.urunler.length : 0 }); return cevap({ hata: ist }, 400, izinli); }
  // Günün kombininin denetimden geçmiş görseli varsa herkese o verilir; yoksa kişinin görseli güncel istem sürümüyle aranır
  const imgs = panolar(ist.urunler).flat().map(u => u.img), gkA = await mankenAnahtar(ist.cins, imgs, GK_SURUM);
  const gkVar = await env.MANKEN.get(env.MANKEN.idFromName("k|" + gkA)).denetimli(ist.urunler.map(u => u.rol));
  const anahtar = gkVar ? gkA : await mankenAnahtar(ist.cins, imgs);
  const adres = (url.kok || url.origin) + "/manken/" + anahtar + ".jpg";
  const nes = env.MANKEN.get(env.MANKEN.idFromName("k|" + anahtar));
  const galeri = async () => { if (g && g.gal) await galeriYaz(env, await kimlikBul(req, env, g), anahtar, "manken", g.gal, await nes.kullanilan()); };   // Görsellerim (api/galeri.js)
  // varsa (günün kombini kartı ve sosyal medya): yalnız denetimden geçmiş görsel verilir, üretilmez
  if (g && g.varsa && !gkVar) return cevap({ yok: 1 }, 200, izinli);
  // Daha önce üretilmiş görsel hak harcamaz (kim üretmiş olursa olsun)
  if (await nes.var_()) {
    if (!(g && g.varsa) && ctx && ctx.waitUntil) ctx.waitUntil(hakOlay(req, env, "manken_onbellek", g));
    if (!(g && g.varsa)) await galeri();
    return cevap({ resim: adres, yeni: false, kullanilan: await nes.kullanilan() }, 200, izinli);
  }
  // Önbellekte yoksa yeni üretim: kişi başına dakikalık sınır (RL) ve ücretsiz üretimde acil durum freni
  if (env.RL) { const { success } = await env.RL.limit({ key: await dakikaAnahtari(req, env, g) }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
  const gun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  /* Hak ayırma → üretim → sonuç (kesinleştir ya da geri ver) tek iş. İstemci beklerken sayfayı yenilerse Worker'ın isteği iptal
     edilir; iş ctx.waitUntil'e verildiği için yarıda kalmaz: görsel önbelleğe yazılır ve hak ya kesinleşir ya geri verilir. */
  const is = (async () => {
    // Kişinin hakkı (haftalık / Plus aylık / davet hediyesi / jeton): üretimden önce ayrılır, görsel çıkmazsa geri verilir
    const hak = await hakAl(req, env, "manken", g);
    if (hak && !hak.izin) return { limit: hak.limit };
    const s = await nes.olustur(ist, ucretliHak(hak) ? 0 : frenSiniri(env), gun);   // Plus ve jeton frene takılmaz
    if (!s.ok) { await hakGeri(env, hak); if (s.usd) await hakTuket(env, hak && hak.k, { tur: "mankende", usd: s.usd }); return { s }; }
    let kalan = null; if (s.yeni) kalan = await hakTamam(env, hak, { tur: "mankende", gorsel: 1, usd: s.usd }); else await hakGeri(env, hak);   // aynı anda başkası ürettiyse ücretsiz
    await galeri();
    return { s, kalan };
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(is.catch(() => {}));
  const { limit, s, kalan } = await is;
  if (limit) return cevap(limit, 429, izinli);
  if (!s.ok) return cevap(Object.assign({ hata: s.hata, ayrinti: s.ayrinti }, s.img ? { img: s.img } : {}), s.durum || 503, izinli);
  return cevap(Object.assign({ resim: adres, yeni: !!s.yeni, kullanilan: s.kullanilan || null }, kalan ? { hak: kalan } : {}), 200, izinli);
}
