#!/usr/bin/env node
/* Dipbu ürün yenileme: ReklamStore ürün feed'leri (GitHub Actions'ta çalışır)
   Ürün, fiyat, stok, görsel ve bağlantı yalnızca mağazanın ReklamStore üzerinden yayıncılara verdiği XML feed'den okunur.
   Mağaza sitesi kazınmaz. Her ürünün bağlantısı Dipbu'nun ortaklık (affiliate) bağlantısıdır.
     FEED_BASE=https://feed.reklamaction.com/<aff_id>/<anahtar>/  node tools/feed/run.js
   FEED_BASE kişiye özeldir: depoya yazılmaz, GitHub'da "FEED_BASE" adlı gizli değişken (secret) olarak durur.
   Kurallar (ReklamStore panelinden): feed'ler günde iki kez (00:00, 12:00) yenilenir; feed başına günde en fazla 15 istek.
   Bu betik her çalışmada her feed'i bir kez ister. Feed'i okunamayan mağazanın eski ürünlerine dokunulmaz. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process"), { modelKur, adKok } = require("./model.js");
const ROOT = path.join(__dirname, "..", "..");
const BASE = String(process.env.FEED_BASE || "").trim().replace(/\/?$/, "/");
const CAP_STORE = +(process.env.CAP_STORE || 900), CAP_CAT = 150, CAP_ONAYLI = require("../sinirlar.js").MAGAZA_URUN_EN_COK;   // CAP_STORE ortamdan yalnızca testte verilir   // CAP_ONAYLI: mağaza başına Dipbu onaylı üst sınırı (büyük indirim günlerinde dosya şişmesin); doğrulayıcıyla aynı sabit (tools/sinirlar.js)
// Katalog: mağazanın stoktaki tüm ürünleri (kategori sayfaları, mağaza sayfası ve sepete ek ürün için)
// Katalogda sınır yok: mağazanın stoktaki bütün ürünleri yazılır. Dosyaları build-catalog.js parçalara böler,
// site de yalnızca gösterdiği parçayı indirir. (0 = sınırsız; sınır koyulursa kaç ürünün elendiği günlüğe yazılır.)
const CAP_KATALOG = +(process.env.CAP_KATALOG || 0), CAP_KATALOG_CAT = +(process.env.CAP_KATALOG_CAT || 0);
global.window = {}; global.document = { querySelectorAll: () => [] }; global.location = { origin: "" };
require(path.join(ROOT, "tools", "collect.js"));
const catOf = global.window.__dipbuCat, haric = global.window.__dipbuHaric, yazim = global.window.__dipbuYazim;
const { evKat, evOlcu, evDisi, olcuyeDikilen } = require("./ev.js");   // Dipbu Home: ev ürünlerinin kategorisi ve ölçüsü
/* Beden kuralı (20 Aralık 2026, tools/feed/beden.js): feed'inde beden olmayan üründe bedenler ürün sayfasından okunur
   (tools/feed/beden-oku.js, "beden-sayfa" dalı, BEDEN_FILE); doğrulanmış gerçek bedeni olmayan ürün bedenli
   kategorilerde gizlenir (tools/feed/beden-ayar.json "gizle"; 22 Aralık'tan beri bütün mağazalarda açık). */
const BEDEN = require("./beden.js"), KISA = require("./kisa-ad.js"), PENCERE = require("./pencere.js");
const DOGRULA = require("./dogrula.js");
const AYNI = require("./ayni.js");   // aynı ürün birden çok mağazadaysa yalnız ucuz olanı listelenir
const AYIR = require("./ayir.js");   // aynı grupta ve renkte duran ayrı modeller; ad ile bağlantı denetimi
const IZLE = require("./izle.js");     // bozulan mağaza ve tanınmayan ürün türü sayımı
const SINIF = require("./sinif.js");   // kategori ve kimin için (kadın / erkek / çocuk) kuralları
let BDURUM = { v: 1, u: {} };
const { adRenkTemiz } = require("../renk.js"), FOTO = require("./foto-oku.js");   // adındaki renk yanlış olan ürün; fotoğrafı açılmayan ürün
let KOTU = new Set();   // açılmadığı iki kez görülen fotoğraf adresleri ("foto-kontrol" dalı, FOTO_FILE)
const DUZ = require("./duz-fiyat.js");
const SEPETTE = require("./sepette.js");
const SUPHELI = require("./supheli.js");
const SAKLI = require("./sakli.js");   // son okunan feed dosyaları: sayfa okumasından sonra yeniden kullanılır, feed'e istek gitmez
const DADAY = {};   // mağaza → düz fiyatı saatlik yoklanacak ürünler (duz-fiyat.js; aynı dosyada "f")
const BADAY = {};   // mağaza → sayfası okunacak ürünler (katalog dalına beden-aday.json olarak yazılır)
const kucukTR = s => String(s || "").toLocaleLowerCase("tr-TR");
/* Marka adı (stores.json): "markaAd" feed'deki yazımı sitedeki yazıma çevirir ("TAÇ" → "Taç", "LumberJack" → "Lumberjack");
   "" verilen değer marka değildir ("LISANSLI", "OUTLET"). Marka boşsa ve "markaOnek" varsa ürün adının başındaki
   bilinen marka alınır ("Taç Lisanslı Disney…" → Taç, "English Home Novella…" → English Home); yoksa boş kalır
   (site mağazanın adını gösterir, marka uydurulmaz). */
function markaCoz(cfg, ham, baslik) {
  let b = String(ham || "").trim();
  const M = cfg.markaAd || {}, k = Object.keys(M).find(x => kucukTR(x) === kucukTR(b));
  if (k !== undefined) b = M[k];
  if (!b && cfg.markaOnek) { const t = kucukTR(baslik); b = cfg.markaOnek.find(o => t.startsWith(kucukTR(o) + " ")) || ""; }
  return b;
}
/* Mağazanın feed'deki beden kodu → mağazanın kendi sitesinde yazan beden adı (stores.json "beden").
   Koton feed'i bedeni kodla veriyor: "910" sitede "9/10 Yaş", "128" "12/18 Ay" (128 cm değil), "3032" bel 30 boy 32.
   Eşlemeler 17 Aralık 2026'da Koton'un ürün sayfalarındaki beden listesiyle tek tek karşılaştırıldı.
   Mağazanın kendi adı kullanılır: kullanıcı sitede aynı yazıyı görür, uygulama içi sepet de bedeni bu adla bulur. */
const bedenAdi = (cfg, v) => {
  v = String(v || "").trim(); const H = cfg.beden; if (!H || !v) return v;
  if (H[v]) return H[v];
  if (cfg.bedenBelBoy && /^(2[3-9]|3\d|4[0-8])(2[6-9]|3[0-6])$/.test(v)) return v.slice(0, 2) + "/" + v.slice(2);   // jean: bel/boy
  if (/^\d{5,}$/.test(v)) return "";   // beden yerine stok kodu yazılmış satır
  return v;
};

/* Ürün adına yazılmış beden (stores.json "adBeden"): bazı feed'lerde her beden satırının adında kendi rengi ve bedeni var
   ("… Sandalet - Lacivert - 19"). Kartta tek ad gösterildiği için ilk satırın bedeni ürünün bedeni sanılırdı: sondaki
   " - renk - beden" çıkarılır, yalnızca satırın kendi renk ve beden alanıyla birebir aynıysa. FLO bedeni adın ortasına
   yazıyor ("… Tişört L Beden Jordan Modeli", "… Bot 42 Numara …", "… Çantası STD …"): o da aynı koşulla çıkarılır.
   "adSon": adın sonundaki kalıp sözcük (FLO "Modeli"). */
function adOku(cfg, b) {
  let n = one(b, "title"); if (!cfg.adBeden) return n;
  for (const v of [one(b, "size"), one(b, "color")]) if (v && kucukTR(n).endsWith(" - " + kucukTR(v))) n = n.slice(0, n.length - v.length - 3).trim();
  const bd = one(b, "size"), kac = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (bd) n = n.replace(new RegExp(" " + kac(bd) + (/^STD$|\d (Yaş|Ay)$/i.test(bd) ? "(?: Beden| Numara)?(?= |$)" : " (?:Beden|Numara)(?= |$)")), "");
  /* FLO bazı adlarda bedeni "Numara" yazmadan, ürün tipinin hemen ardına koyuyor ("Düz Terlik 36 GOLDA", "Ceket S NIKE …"):
     yalnızca tipin son sözcüğünün ardındaysa çıkarılır (model kodundaki "S", "36" kalır). */
  if (cfg.tipOnce && /^(\d{1,2}([.,]5)?|\d?X{0,3}[SL]|M|STD)$/i.test(bd)) {
    const tip = (one(b, "product_type").split(/\s*>\s*/).filter(Boolean).pop() || "").split(" ").pop();
    if (tip) n = n.replace(new RegExp("( " + kac(tip) + ") " + kac(bd) + "(?= |$)"), "$1");
  }
  if (cfg.adSon && n.endsWith(" " + cfg.adSon)) n = n.slice(0, -cfg.adSon.length - 1);
  return n.trim();
}

const DUSENLER = [];   // bu okumada fiyatı düşen ürünler (tools/feed/bildir.js okur)
let H = { v: 1, seen: {}, p: {} };   // fiyat geçmişi (hYukle ile doldurulur)
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const unEnt = t => { for (let i = 0; i < 3 && /&[#a-z0-9]+;/i.test(t); i++) t = t.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] !== undefined ? ENT[n.toLowerCase()] : m); return t; };
const val = v => unEnt(String(v).replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")).replace(/:(?:registered|trade_mark|copyright):|[\u200b\ufeff]/g, "").replace(/\s+/g, " ").trim();   // M&S adlarına ®/™ yerine ":trade_mark:" ve görünmez boşluk yazıyor
const all = (b, t) => { const re = new RegExp("<(?:g:)?" + t + ">([\\s\\S]*?)</(?:g:)?" + t + ">", "g"), out = []; let m; while ((m = re.exec(b))) out.push(val(m[1])); return out; };
const one = (b, t) => all(b, t)[0] || "";
const price = v => { const m = String(v).replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)/); return m ? Math.round(parseFloat(m[1].replace(",", ".")) * 100) / 100 : 0; };
const https = u => /^https:\/\/[^\s<>"]+$/.test(u) ? u : "";

// Feed'deki bağlantı: https://ad.reklm.com/aff_c?offer_id=..&aff_id=..&url=<ürün adresi>. Ürün adresi url parametresinden çıkarılır.
// Bazı feed'lerde url parametresi sonda kesik ("transaction_id=%7Btransaction_i"): dönüşümün sayılması için düzeltilir.
function links(link, adres) {
  if (adres) return { u: https(adres), aff: https(link) };   // Tradedoubler: ürün adresi ayrı alanda, ortaklık bağlantısı olduğu gibi (tradedoubler.js)
  const i = link.indexOf("&url=");
  if (!/^https:\/\/[^/]*reklm\.com\/aff_c\?/.test(link) || i < 0) return { u: https(link.split(/[?#]/)[0]), aff: "" };
  let dest = link.slice(i + 5); try { dest = decodeURIComponent(dest); } catch (e) { dest = dest.replace(/%7B/gi, "{").replace(/%7D/gi, "}"); }
  dest = dest.replace(/^http:\/\//, "https://");
  dest = dest.replace(/([?&])size=[^&]*&?/, "$1").replace(/[?&]$/, "");   // bedene özel bağlantı değil, ürün sayfası
  if (/[?&]transaction_id=/.test(dest) && !/[?&]transaction_id=\{transaction_id\}(&|$)/.test(dest)) dest = dest.replace(/([?&]transaction_id=)[^&]*$/, "$1{transaction_id}");
  const u = https(dest.split(/[?#]/)[0]);
  return { u, aff: u ? https(link.slice(0, i) + "&url=" + encodeURIComponent(dest).replace(/%7B/g, "{").replace(/%7D/g, "}")) : "" };
}
const G = { female: "kadın", male: "erkek", unisex: "unisex", kadin: "kadın", erkek: "erkek" };

// Bir feed'i parça parça okur (Koton gibi büyük feed'ler belleğe tek seferde alınmaz); her <item> için fn çağrılır
async function eachItem(url, fn, kopyadan, cfg) {
  const bilgi = {}, td = cfg.ag === "td" ? await SAKLI.getirTd(cfg, url, kopyadan, bilgi) : null, r = td ? td.r : await SAKLI.getir(url, () => fetch(url, { headers: { "User-Agent": "Dipbu feed okuyucu (dipbu.app)" }, signal: AbortSignal.timeout(300000) }), kopyadan, bilgi);
  if (!r.ok) throw new Error("HTTP " + r.status);
  /* Feed dosyasının sunucudaki üretim zamanı: okuma sıklığını belirlemek için kayda geçer (ek istek maliyeti yok) */
  global.__feedTazelik = { lm: r.headers.get("last-modified") || "", etag: (r.headers.get("etag") || "").slice(0, 24), age: r.headers.get("age") || "" };
  const okundu = bilgi.okundu || "";
  const dec = new TextDecoder(); let buf = "", n = 0;
  const rd = r.body.getReader(), kopya = SAKLI.yazar(url, global.__feedTazelik, kopyadan || (td && !td.yeni), td && td.yeni);
  for (;;) {
    const { value, done } = await rd.read(); if (done) { if (!n) throw new Error("boş dosya"); await kopya.bitir(); break; }
    await kopya.ekle(value);
    buf += dec.decode(value, { stream: true });
    let e; while ((e = buf.indexOf("</item>")) >= 0) { const s = buf.lastIndexOf("<item>", e); if (s >= 0) { fn(buf.slice(s + 6, e)); n++; } buf = buf.slice(e + 7); }
  }
  if (okundu) global.__feedTazelik.okundu = okundu;
  return n;
}

const kisa = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const renkSlug = c => String(c).toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "x";
async function readStore(cfg, kopyadan) {
  const groups = new Map(); IZLE.basla(cfg.store);
  let alanlar = "";   // feed'in ilk satırındaki alan adları: stok adedi gibi kullanmadığımız bir alan var mı, logdan görülür
  /* Yalnızca seçili markalar (stores.json "markalar"): çok markalı mağazada (Modanisa, Fitmoda) tanınan markaların
     ürünleri alınır, butik ve mağazanın kendi markası alınmaz. "tipIzin": mağazanın ürün tipi yolu bu kalıba uymalı
     (Fitmoda: yalnızca spor giyim ve aksesuar; matara, ağırlık kemeri, takviye alınmaz). */
  const MK = cfg.markalar ? new Set(cfg.markalar.map(kucukTR)) : null, TI = cfg.tipIzin ? new RegExp(cfg.tipIzin) : null;
  let elenen = 0;
  const items = await eachItem(BASE + cfg.slug + ".xml", b => {
    if (!alanlar) alanlar = [...new Set([...b.matchAll(/<(?:g:)?([a-z_0-9]+)>/g)].map(m => m[1]))].join(" ");
    if ((MK && !MK.has(kucukTR(one(b, "brand")))) || (TI && !TI.test(one(b, "product_type")))) { elenen++; return; }
    const ham = one(b, "link"), { u, aff: duz } = links(ham, one(b, "urun_adresi")); if (!u) return;
    const aff = duz && cfg.linkAynen ? https(ham) : duz;   // "linkAynen": ortaklık bağlantısı feed'deki hâliyle, hiç değiştirilmeden (ReklamAction kuralı)
    const key = one(b, "item_group_id") || u;
    let g = groups.get(key); if (!g) groups.set(key, g = { u, aff, v: [], b, cs: new Map() });
    /* Her rengin ilk satırı: o rengin adı, fotoğrafları ve KENDİ bağlantısı. Ölçüm (17 Aralık 2026, feed tanı):
       birden çok renkli 6.900+ grubun hepsinde her rengin mağazada ayrı sayfası var (Sportive, Sporthink, GAP,
       M&S, Ayakkabı Dünyası, Konyalı Saat). Eskiden bütün renkler ilk rengin sayfasına gidiyordu. */
    /* Çeşit (cs): grubun ad + fotoğraf + renk bakımından ayrı satırlarının ilki. Ad, fotoğraf ve bağlantı hep aynı çeşitten
       yazılır; aynı renkte duran ayrı modeller tools/feed/ayir.js ile ayrılır. */
    const renk = one(b, "color"), ad = adOku(cfg, b), im = one(b, "image_link").split(/[?#]/)[0].replace(/^.*\//, ""), kk = cfg.renkKodu ? one(b, cfg.renkKodu) : "", ck = renk + "|" + ad + "|" + im + "|" + kk;
    let cs = g.cs.get(ck); if (!cs) g.cs.set(ck, cs = { b, renk, ad, im, kk });
    g.v.push({ u, aff, cs, old: price(one(b, "price")), now: price(one(b, "sale_price")) || price(one(b, "price")), size: one(b, "size"), color: renk, stock: /^in[ _]stock$/i.test(one(b, "availability")), gt: AYNI.barkod(one(b, "gtin")) });
  }, kopyadan, cfg);
  const rows = [], prices = {}, KD = { n: 0, celiski: 0, ornek: [], yok: {} };   // KD: kategori denetimi (haftalık: tools/denetim.js --hafta)
  /* Bir grupta birden çok renk olabilir (Sportive, Sporthink, Ayakkabı Dünyası, GAP, M&S, Konyalı Saat): her renk
     AYRI ürün olur — kendi adı, fotoğrafları, bedenleri, stoğu ve fiyatıyla — ve aynı model kimliğini (md) taşır;
     listede tek kart, renk ürün sayfasında seçilir. İlk rengin adresi grubun adresidir (eski kayıtlar, favoriler,
     fiyat geçmişi bozulmasın); diğer renklerin adresine "#renk-<renk>" eklenir. Mağaza tek bağlantı verdiği için
     o bağlantı mağazanın varsayılan renginde açılır (ürün sayfasında yazılır). */
  /* Bir rengin satırları çoğu mağazada beden başına ayrı adres taşır (GAP "...-805024-gri/", "-gri-2/", "/product/333869/";
     hepsi aynı ürün sayfasına çıkar, 17 Aralık 2026'da Sportive/GAP/Koton/M&S sayfalarında denendi). Eskiden feed'deki
     İLK satırın adresi alınıyordu: feed'in sırası değişince ürünün adresi, onunla fiyat geçmişi ve favorisi kopuyordu.
     Artık kalıcı seçim: mağazanın okunur adresi (/product/123/ değil), en kısası, eşitse alfabede önce gelen. */
  const kanonik = l => l.slice().sort((a, z) => (/\/product\/\d+\/?$/.test(a.u) - /\/product\/\d+\/?$/.test(z.u)) || (a.u.length - z.u.length) || (a.u < z.u ? -1 : a.u > z.u ? 1 : 0))[0];
  /* Satırlar → tek ürün: bağlantı bu satırlardan seçilir, ad ve fotoğraf bağlantısı seçilen satırınkidir. Böylece kartta
     yazan ürün ile açılan sayfa her zaman feed'in aynı satırıdır. */
  const birim = (g, vs) => { const dogru = vs.filter(x => x.cs.renk === x.color), k = kanonik(dogru.length ? dogru : vs) || g; return { g, b: k.cs ? k.cs.b : g.b, u: k.u, aff: k.aff, adaylar: [...new Set(vs.map(x => x.u))], vs }; };
  /* "renkKodu" (GAP: mpn = model + renk numarası, 715775020 ile 715775035): mağaza aynı renk adıyla birden çok ton satıyor. İkisi de "Açık Mavi" yazan iki ton tek ürün
     olunca bir tonun fotoğrafı öbürünün fiyatı ve bedenleriyle göründü, tükenmiş beden var sayıldı (26 Aralık 2026). Kod varsa ton kodla ayrılır; fotoğraf ayırmaz (aynı tonun
     bedenleri farklı fotoğraf taşıyor). Rengi yanlış yazılmış satır (gri kodlu "Siyah" M beden) kodunun rengine geçer. */
  if (cfg.renkKodu) for (const g of groups.values()) { const K = new Map(); g.v.forEach(x => { if (x.cs.kk && x.color) { const m = K.get(x.cs.kk) || K.set(x.cs.kk, new Map()).get(x.cs.kk); m.set(x.color, (m.get(x.color) || 0) + 1); } });
    g.v.forEach(x => { const m = K.get(x.cs.kk); if (m && m.size > 1) x.color = [...m].sort((a, z) => z[1] - a[1])[0][0]; }); }
  const kodla = c => { const N = new Map(); return c.map(x => N.has(x.kk) ? N.get(x.kk) : (N.set(x.kk, N.size), N.size - 1)); };
  /* "tonFoto" (M&S): ton numarası feed'de yok. Aynı beden iki fotoğrafta da varsa ya da fotoğrafların fiyatı ayrıysa bunlar ayrı tondur (sayfalardan doğrulandı: OPALINE 1.299,90 /
     ROSE QUARTZ 1.199,99, ikisi de "Bej"); her fotoğraf kendi bedenleri ve fiyatıyla ayrı ürün olur. Beden ve fiyat çakışmıyorsa aynı tonun ikinci fotoğrafıdır, bölünmez. */
  const fotoyla = l => { const F = new Map(); l.forEach(x => (F.get(x.cs.im) || F.set(x.cs.im, []).get(x.cs.im)).push(x)); if (F.size < 2) return [l];
    const p = [...F.values()], b = p.flatMap(q => [...new Set(q.map(x => x.size))]), f = q => [...new Set(q.map(x => x.now))].sort().join();
    return new Set(b).size < b.length || p.some(q => f(q) !== f(p[0])) ? p : [l]; };
  const ayir = vs => { const c = [...new Set(vs.map(x => x.cs))], m = new Map(), kume = AYIR.kumele(c), no = cfg.renkKodu && c.every(x => x.kk) ? kodla(c) : kume; c.forEach((x, i) => { x.no = no[i]; });
    vs.forEach(x => (m.get(x.cs.no) || m.set(x.cs.no, []).get(x.cs.no)).push(x)); let l = [...m.values()]; if (cfg.tonFoto) l = l.flatMap(fotoyla);
    l.ton = l.length > new Set(kume).size; return l; };
  const birimler = [], KARISIK = new Set(), AY = { grup: 0, urun: 0, link: 0, fiyat: 0, stok: 0, beden: 0 };
  /* Eski kuralla (bütün grup tek ürün) ne olurdu: günlükte sayı olarak durur, kural bozulursa buradan görülür */
  const olc = (vs, parca) => { AY.grup++; AY.urun += parca.length; const k = kanonik(vs), st = vs.filter(x => x.stock && x.old > 0); if (!st.length) return;
    if (!parca[0].includes(k)) AY.link++;
    const f = l => { const c = {}; l.forEach(x => { c[x.now] = (c[x.now] || 0) + 1; }); return +Object.entries(c).sort((a, z) => z[1] - a[1])[0][0]; };
    const now = f(st), o = parca.find(p => p.includes(k)).filter(x => x.stock && x.old > 0), bd = new Set(o.map(x => x.size));
    if (!o.length) AY.stok++; else { if (!o.some(x => x.now === now)) AY.fiyat++; if (st.some(x => x.now === now && !bd.has(x.size))) AY.beden++; } };
  for (const g of groups.values()) {
    const renkler = [...new Set(g.v.map(x => x.color))];
    if (renkler.length < 2 || renkler.some(c => !c)) {
      // Rengi yazılmamış satır varsa renge göre bölünmez: her model için ilk satırının rengi alınır
      const parca = ayir(g.v); if (parca.length > 1) { KARISIK.add(parca.ton ? { u: g.u, v: g.v, ton: true } : g); olc(g.v, parca); }
      for (const l of parca) { const rk0 = l[0].color; birimler.push(birim(g, rk0 ? l.filter(x => x.color === rk0) : l)); } continue;
    }
    /* Grup aynı model olmayabilir: Sportive'in bir grubunda "Copa Club" (siyah) ile "Copa Pro" (beyaz) birlikte.
       Yalnızca adı (renk sözcükleri çıkarılınca) ilk renginkiyle AYNI olan renkler bu modelin rengidir (tek kart,
       renk ürün sayfasında seçilir); adı farklı olan renk kendi sayfasıyla ayrı ürün olarak listeye girer.
       Aynı renkte birden çok model varsa modelin rengi, adı ilkiyle aynı olandır; öbürleri ayrı ürün olur. */
    const kok = adKok(one(g.b, "title"), one(g.b, "color")), kokU = (e, c) => adKok(one(e.b, "title"), c), fazla = [];
    const kan = new Map(renkler.map(c => { const vs = g.v.filter(x => x.color === c), parca = ayir(vs); if (parca.length > 1) { KARISIK.add(parca.ton ? { u: g.u, v: vs, ton: true } : g); olc(vs, parca); }
      const l = parca.map(p => birim(g, p)), i = Math.max(0, l.findIndex(e => kokU(e, c) === kok)), ana = l.splice(i, 1)[0]; fazla.push(...l); return [c, ana]; }));
    const ayni = renkler.filter(c => kokU(kan.get(c), c) === kok);
    const mdG = ayni.length >= 2 ? "g" + kisa(ayni.map(c => kan.get(c).u).sort()[0]) : undefined;
    const ilk = kan.get(renkler[0]), kullanilan = new Set();
    renkler.forEach((c, i) => {
      /* Her renk kendi sayfasına gider. Mağaza iki renge aynı sayfayı veriyorsa ikincisi "<sayfa>#renk-<renk>" adıyla
         ayrılır (adı farklıysa hiç alınmaz: bağlantısı başka ürüne gider). Eski düzende ikinci renk
         "<grubun ilk satırının adresi>#renk-<renk>" adıyla tutuluyordu; fiyat geçmişi oradan taşınır. */
      const e = kan.get(c), kendi = !kullanilan.has(e.u);
      if (!kendi && !ayni.includes(c)) return;
      const u = kendi ? e.u : ilk.u + "#renk-" + renkSlug(c);
      kullanilan.add(u);
      birimler.push(Object.assign(e, { u, aff: kendi ? e.aff : ilk.aff, adaylar: e.adaylar.concat(i ? [g.u + "#renk-" + renkSlug(c)] : []), mdG: ayni.includes(c) ? mdG : undefined }));
    });
    for (const e of fazla) if (!kullanilan.has(e.u)) { kullanilan.add(e.u); birimler.push(e); }
  }
  if (AY.grup) console.log("     aynı grupta ayrı modeller: " + AY.grup + " grup -> " + AY.urun + " ürün (tek ürün sayılsaydı: başka modelin sayfası " + AY.link + ", başka modelin fiyatı " + AY.fiyat + ", tükenmiş modelin sayfası " + AY.stok + ", başka modelin bedeni " + AY.beden + ")");
  /* Ad ile bağlantı denetimi (tools/feed/ayir.js): adındaki model kodu bağlantıdaki kodla çelişen ya da okunur adresinde hiç kod
     olmayan ürün doğrulanamaz, listeye alınmaz (feed'in kendi hatası da olabilir). Adreste kod yazmayan mağazada (addaki kodların
     çoğu adreste yoksa) "kod yok" ölçüsü uygulanmaz. */
  { const s = { uyar: 0, celisir: 0, kodsuz: 0, numara: 0 }; birimler.forEach(e => { e.kd = AYIR.adAdres(adOku(cfg, e.b), e.u); if (e.kd) s[e.kd]++; });
    const yazar = s.uyar >= 20 && s.uyar > 4 * (s.celisir + s.kodsuz), at = e => yazar && (e.kd === "celisir" || e.kd === "kodsuz");
    if (yazar) console.log("     ad-bağlantı denetimi: uyan " + s.uyar + ", çelişen " + s.celisir + ", adresinde kod olmayan " + s.kodsuz + " (ikisi de listeye alınmaz), numaralı adres " + s.numara);
    for (let i = birimler.length - 1; i >= 0; i--) if (at(birimler[i])) birimler.splice(i, 1); }
  /* Karışık grupların eski fiyat geçmişi güvenilmez: aynı adrese başka modelin fiyatı da yazılmış olabilir, sahte düşüş doğurur.
     Bu kuralla ilk okumada bir kez silinir, ölçüm bugünden başlar. */
  { H.ayr = H.ayr || {}; const ton = cfg.renkKodu || cfg.tonFoto, ilkKez = !H.ayr[cfg.store]; if (ilkKez || (ton && !H.ayr[cfg.store + "#ton"])) { let n = 0; const P = H.p[cfg.store] || {}, S = H.seen[cfg.store] || {}, Z = (H.dz || {})[cfg.store] || {};
      const sil = new Set(); for (const g of KARISIK) if (ilkKez || g.ton) for (const x of g.v) { sil.add(x.u); if (x.color) sil.add(g.u + "#renk-" + renkSlug(x.color)); }
      for (const u of sil) { if (P[u]) n++; delete P[u]; delete S[u]; delete Z[u]; }
      H.ayr[cfg.store] = H.ayr[cfg.store] || gun; if (ton) H.ayr[cfg.store + "#ton"] = gun; if (n) console.log("     karışık grupların fiyat geçmişi sıfırlandı: " + n + " ürün"); } }
  /* Fiyat geçmişi adres değişince kopmasın: ürünün seçilen adresinde geçmiş yoksa, aynı rengin eski adreslerinden
     (feed'in ilk satırı, eski "#renk-" adı) en son görüleni (eşitse en uzun geçmişi olanı) taşınır.
     Sahte düşüş onarımı: 17 Aralık 2026'da adres seçimi değişince bazı ürünlerin yeni adresinde haftalar önceki bir
     kayıt duruyordu; bugünkü fiyat onun yanına yazılınca "bugün düştü" görünüyordu (Sportive'de 54 ürün). Son iki
     günde görülen bir düşüşten önce aynı rengin başka bir adresi zaten bu fiyattaysa düşüş sahtedir: o adresin kesintisiz
     geçmişi alınır. Böylece ne "Dipbu onaylı" ne "Son 24 saat" ölçmediğimiz bir düşüşü gösterir. */
  { const P = H.p[cfg.store] = H.p[cfg.store] || {}, S = H.seen[cfg.store] = H.seen[cfg.store] || {};
    const Z = (H.dz = H.dz || {})[cfg.store] = H.dz[cfg.store] || {}, tasi = (u, c) => { P[u] = P[c].slice(); if (Z[c]) Z[u] = Z[c]; else delete Z[u]; };   // düşüşün saati de geçmişle birlikte taşınır
    let tasinan = 0, onarilan = 0, guncel = 0;
    for (const e of birimler) {
      const aday = (e.adaylar || []).filter(a => a !== e.u && P[a] && P[a].length);
      if (!P[e.u]) {
        let en = "";
        for (const a of aday) if (!en || (S[a] || 0) > (S[en] || 0) || ((S[a] || 0) === (S[en] || 0) && P[a][0][0] < P[en][0][0])) en = a;
        if (en) { tasi(e.u, en); if (S[en] != null) S[e.u] = S[en]; tasinan++; }
        continue;
      }
      /* Seçilen adres bir süredir görülmemiş, aynı rengin başka adresi ondan sonra görülmüşse güncel geçmiş ötekindedir. Eskisine bugünkü
         fiyat yazılınca günler önceki düşüş "bugün düştü" görünüyordu (23 Aralık 2026, Sportive'de 2 ürün, bir okuma boyunca). */
      { let en = ""; for (const a of aday) if ((S[a] || 0) > (S[e.u] || 0) && (!en || S[a] > S[en])) en = a;
        if (en) { tasi(e.u, en); S[e.u] = S[en]; guncel++; continue; } }
      const a = P[e.u], son = a[a.length - 1];
      if (a.length >= 2 && son[0] >= gun - 2 && a[a.length - 2][1] > son[1]) {
        const onceki = h => { let p = 0; for (const x of h) { if (x[0] < son[0]) p = x[1]; else break; } return p; };
        const c = aday.find(x => (S[x] || 0) >= son[0] - 1 && Math.abs(onceki(P[x]) - son[1]) < 0.005);
        if (c) { tasi(e.u, c); S[e.u] = Math.max(S[e.u] || 0, S[c] || 0); onarilan++; }
      }
    }
    if (tasinan) console.log("     adresi değişen ürünlerin fiyat geçmişi taşındı: " + tasinan);
    if (guncel) console.log("     aynı rengin daha yeni görülen adresinden alınan fiyat geçmişi: " + guncel);
    if (onarilan) console.log("     adres değişiminden doğan sahte düşüş onarıldı: " + onarilan); }
  for (const { g, b, u: bu, aff: baff, vs, mdG } of birimler) {
    let inS = vs.filter(x => x.stock && x.old > 0); if (!inS.length) continue;
    /* Ev ürününde her ölçünün kendi sayfası ve kendi fiyatı var (Madame Coco Iane halı: 80x300 ile 130x190). Fiyatlar farklıysa
       yalnızca bağlantısı verilen ölçünün fiyatı ve ölçüsü yazılır; en çok görülen fiyat başka ölçününki olabiliyordu. */
    if (cfg.bolum === "ev" && new Set(inS.map(x => x.now)).size > 1) { inS = inS.filter(x => x.u === bu); if (!inS.length) continue; }
    /* Bedenlerin satış fiyatı farklıysa en çok görülen satış fiyatı alınır ve o fiyattaki stoktaki bütün bedenler
       yazılır. Eskiden "satış fiyatı + liste fiyatı" çifti birlikte aranıyordu: yalnızca liste fiyatı farklı olan
       beden atılıyordu (17 Aralık 2026 ölçümü: Sportive 846, M&S 257, Sporthink 320, GAP 41 beden). */
    const cnt = {}; inS.forEach(x => { cnt[x.now] = (cnt[x.now] || 0) + 1; });
    const now = +Object.entries(cnt).sort((a, z) => z[1] - a[1])[0][0];
    const cntO = {}; inS.filter(x => x.now === now).forEach(x => { cntO[x.old] = (cntO[x.old] || 0) + 1; });
    const old = +Object.entries(cntO).sort((a, z) => z[1] - a[1])[0][0];
    prices[bu] = now;   // fiyat geçmişi: indirimli olsun olmasın stoktaki her ürünün bugünkü fiyatı
    const ptHam = one(b, "product_type"), brand = markaCoz(cfg, one(b, "brand"), one(b, "title")), pt = ptHam.split(/\s*>\s*/).filter(Boolean);
    let n = adOku(cfg, b); if (brand && n.toLocaleLowerCase("tr").startsWith(brand.toLocaleLowerCase("tr") + " ")) n = n.slice(brand.length + 1);
    n = n.replace(/\s+[A-Z0-9-]*\d[A-Z0-9-]{5,}$/, "");   // sondaki stok kodu ("... Şort 010908900")
    /* Kategori ÖNCE ürünün kendi adından çıkar; ad hiçbir şey söylemiyorsa mağazanın kendi kategori yoluna bakılır.
       (Önce yola bakılırsa mağazanın geniş kovaları adı eziyordu: M&S'in "Cars Pamuklu Şapka"sı mağazada
        ayakkabı yolunda durduğu için Dipbu'da ayakkabı kategorisine düşüyordu.) */
    /* Giyim olmayan ürün (ev tekstili, yılbaşı süsü, evcil hayvan kıyafeti) adından elenir; mağazanın kendi
       "ev" bölümü (stores.json "haricAdres", ör. M&S'in /ev-... sayfaları) adresinden elenir. */
    if (cfg.haricAdres && new RegExp(cfg.haricAdres).test(bu.replace(/^https?:\/\/[^/]+/, ""))) continue;
    /* Dipbu Home mağazası (stores.json "bolum": "ev"): kategori ev kategorilerinden biridir (tools/feed/ev.js);
       giyim kuralları uygulanmaz. Moda mağazasında ev ürünü yine elenir (haric). */
    let p, disi = null;   // disi: ev mağazasının ev ürünü olmayan ürünü (valiz, kolonya): [kategori, kimin için]
    if (cfg.bolum === "ev") { p = evKat(n, ptHam, cfg.tipKategori); if (!p && (disi = evDisi(n))) p = disi[0]; if (!p && n) IZLE.atlandi(cfg.store, pt, n); if (!p || !n) continue; }
    else {
      if (haric(n)) continue;
      /* "tipOnce" (FLO): mağazanın ürün tipi yolunun son adımı kesin ("Kısa Kollu Tişört", "Eşofman Altı"), addaki model
         kodu ise yanıltıyor ("… M SERENO PT", "… CROPPED BOMBER"): önce o adıma bakılır. Bütün kural: tools/feed/sinif.js */
      const bd = inS.map(x => bedenAdi(cfg, x.size)).filter(Boolean); p = SINIF.kategori(catOf, cfg, n, pt, bd); n = yazim(SINIF.adDuzelt(catOf, n, pt, p, bd)); const son = pt[pt.length - 1] || "";
      const disarida = !p && SINIF.disarida(n, pt);   // bilerek alınmayan (çakmak, kalem, tasma): sayılmaz, bildirilmez
      if (!p && n && !disarida) KD.yok[son] = (KD.yok[son] || 0) + 1;   // türü tanınmayan ürün listeye girmez, sayılır
      if (!p && n && !disarida && !(cfg.turler && (catOf(n) || catOf(pt.join(" "))))) IZLE.atlandi(cfg.store, pt, n);   // "turler" dışındaki ürün bilerek alınmaz, sayılmaz
      if (!p || !n) continue;
      IZLE.tanindi(cfg.store, pt, p);
      KD.n++; if (SINIF.celiski(catOf, p, pt)) { KD.celiski++; if (KD.ornek.length < 40) KD.ornek.push([p, son, n.slice(0, 80), bu]); }
      /* Tesettür (stores.json "tesettur": true, Modanisa): mağaza ürünü "Tesettür Giyim" yolunda tutuyorsa ve ürün bir
         giyim parçasıysa Tesettür kategorisine girer. Şal, eşarp, ayakkabı ve çanta kendi kategorisinde kalır. */
      if (cfg.tesettur && /^tesettür giyim/.test(kucukTR(pt[0])) && /^(elbise|bluz|mont|ceket|triko|pantolon|tisort|gomlek|sweat|takim|spor)$/.test(p)) p = "tesettur";
    }
    // Saat kayışı: mağaza adına yalnız modeli yazıyor ("Classic Oxford Silver"); saat sanılmasın diye ne olduğu eklenir
    if (p === "taki" && /^(saat )?(kayışlar|kordonlar)$/.test(SINIF.kucuk(pt[pt.length - 1]).trim()) && !/(kayış|kordon)/.test(SINIF.kucuk(n))) n += " Saat Kayışı";
    const EV = /^ev/.test(p);   // moda mağazasının oda kokusu ve havlusu da ev ürünüdür (Dipbu Home)
    /* Kimin için: ürünün adı, mağazanın adresi, kategori yolu, feed'in cinsiyet alanı (bu sırayla); bütün bedenleri yaş ya da
       ay olan ürün çocuktur (tools/feed/sinif.js). */
    let gr = SINIF.cinsiyetYaz({ n, pt, gen: one(b, "gender"), age: one(b, "age_group"), sz: inS.map(x => x.size), u: bu });
    if (EV) gr = /(çocuk|bebek)/.test(SINIF.kucuk(n)) ? "çocuk" : "";   // ev ürününde kadın/erkek ayrımı yok
    if (disi) gr = disi[1];
    const kc = EV || disi ? "" : SINIF.cocukCins({ n, pt, gen: one(b, "gender"), u: bu });   // çocuk ürününde kız / erkek
    // Ev ürününde beden yerine ölçü: kişilik ya da en × boy; anlaşılmazsa yazılmaz (giyimdeki "STD" yer tutucusu yok)
    const sizeOf = EV ? x => evOlcu(x.size, one(b, "title"), p) : x => bedenAdi(cfg, x.size) || "STD";
    let ds = one(b, "description"); if (/^.{0,120}Ürünü\s+\S+\.com['’]da\.?$/i.test(ds)) ds = "";
    // Bazı feed'ler açıklamanın başına kendi başlığını koyuyor; sayfada "Ürün açıklaması" başlığı zaten var
    // (büyük harfte I → i olduğu için ı ve i birlikte aranır)
    ds = ds.replace(/^\s*([üu]r[üu]n\s*)?a[çc][ıi]klamas[ıi](?![a-zçğıöşü])\s*[:•\-–]?\s*|^\s*product\s*description\s*[:•\-–]?\s*/i, "");
    const ana = https(one(b, "image_link")); if (!ana) continue;   // fotoğrafı olmayan ürün listeye alınmaz (Konyalı Saat'in birkaç Oris saati)
    const foto = [ana].concat(all(b, "additional_image_link").map(https)).filter(x => x && !KOTU.has(x)), img = foto[0]; if (!img) continue;   // açılmayan fotoğraf yerine ürünün sıradaki fotoğrafı (foto-oku.js)
    rows.push({ d: true, kid: one(b, "id"), gt: one(b, "gtin"), mdG, n, now, old, p, gr, kc, u: bu, aff: baff || g.aff, br: brand, ds, img, ims: foto,
      sza: [...new Set(vs.map(sizeOf))].filter(Boolean), sz: [...new Set(inS.filter(x => x.now === now).map(sizeOf))].filter(Boolean),
      // Aynı ürün eşleşmesi (tools/feed/ayni.js): bütün barkodlar, stoktaki bedenlerin barkodları, üreticinin model kodu
      bk: [...new Set(vs.map(x => x.gt).filter(Boolean))], bs: inS.filter(x => x.now === now && x.gt).map(x => [sizeOf(x), x.gt]), kd: AYNI.modelKodu(cfg, brand, t => one(b, t)),
      /* Renk: feed'in kendi "color" alanı (ham hâliyle; yorumlamayı tools/renk.js yapar). Kartta adı, fotoğrafı ve
         bağlantısı gösterilen seçeneğin (grubun ilk satırı) rengi yazılır — modelin diğer renkleri değil.
         Birçok mağazanın ürün adında renk yazmıyor (Koton, M&S, Columbia, Puma: %0–1), renk süzgeci bu alana dayanır. */
      rk: (one(b, "color") || (inS.find(x => x.color) || {}).color || "").slice(0, 60), son: cfg.kisaAd ? pt[pt.length - 1] || "" : undefined });
  }
  // Aynı modelin renkleri (tools/feed/model.js): listede tek kart, renk ürün sayfasında seçilir
  const MD = modelKur(rows, cfg.kod ? new RegExp(cfg.kod) : null);
  rows.forEach(r => { delete r.kid; if (r.mdG) r.md = r.mdG; delete r.mdG; });
  if (MD.model) console.log("     renk birleştirme: " + MD.satir + " ürün -> " + MD.model + " model");
  /* Aynı ürün iki kez: bazı mağazalar aynı ürünü iki ayrı satırda, iki ayrı adresle veriyor (GAP'te "/product/373364/"
     ile "first-favorites-tinyrib-henley-bodysuit-913778-mavi/"; aynı ürünün beden adresleri "-pembe-2", "-pembe-3").
     Adı, rengi, fiyatı VE fotoğraf dosyası birebir aynı olan satırlar tek ürün sayılır. Yalnızca ad + fiyat yetmez:
     adı aynı ama ürün kodu ve fotoğrafı farklı satırlar ayrı ürünlerdir (GAP 737055 ve 740649 "Beyaz Beyzbol Şapkası").
     Kalan satır: renk grubu büyük olan, sonra mağazanın okunur adresi olan (/product/123/ değil), sonra kısa adres. */
  { const boy = {}, say = () => { for (const k in boy) delete boy[k]; rows.forEach(r => { if (r.md) boy[r.md] = (boy[r.md] || 0) + 1; }); }; say();
    const dosya = u => { const b = String(u).split(/[?#]/)[0].replace(/^.*\//, ""); return b.length >= 12 ? b : u; };   // aynı fotoğraf farklı klasörden de gelebilir
    const anahtar = r => [r.n.toLocaleLowerCase("tr").replace(/\s+/g, " "), String(r.rk || "").toLocaleLowerCase("tr"), r.now, r.old, r.p, dosya(r.img)].join("|");
    const sayisal = u => /\/product\/\d+\/?$/.test(u) ? 1 : 0;
    const iyi = (a, b) => ((boy[a.md] || 0) - (boy[b.md] || 0)) || (sayisal(b.u) - sayisal(a.u)) || (b.u.length - a.u.length);
    const ilk = new Map(), at = new Set();
    for (const r of rows) {
      if (!r.img) continue;
      const k = anahtar(r), o = ilk.get(k);
      if (!o) { ilk.set(k, r); continue; }
      if (iyi(r, o) > 0) { at.add(o); ilk.set(k, r); } else at.add(r);
    }
    if (at.size) {
      for (let i = rows.length - 1; i >= 0; i--) if (at.has(rows[i])) rows.splice(i, 1);
      say(); rows.forEach(r => { if (r.md && boy[r.md] < 2) delete r.md; });
      console.log("     aynı ürünün ikinci satırı (ad, renk, fiyat, fotoğraf aynı): " + at.size + " kopya çıkarıldı");
    } }
  /* Beden kuralı: feed'de gerçek bedeni olmayan ürünün bedenleri sayfa okumasından (38 saatten yeniyse) doldurulur;
     yine bedeni olmayan ürün "gizli" işaretlenir. Fiyat geçmişi her ürün için eskisi gibi tutulur (gizlenen de ölçülür). */
  const BZ = cfg.bolum === "ev" ? null : BEDEN.uygula(cfg, rows, BDURUM, Math.floor(Date.now() / 60000));
  if (cfg.sepetSayfa) { const z = SEPETTE.uygula(cfg.sepetSayfa, rows, prices, BDURUM, Math.floor(Date.now() / 60000)); if (z.aday.length) BADAY[cfg.store] = z.aday; console.log("     yalnız sepette geçerli fiyat: aday " + z.aday.length + ", sayfada görülen " + z.gorulen + ", feed etiketi vermiş, sepette daha ucuz " + z.sepetUcuz + ", feed ucuz kalmış, fiyatı sayfadan alınan " + z.duzelen + ", tükenen bedeni düşen " + z.tukenen + ", mağazadaki adresi ürünü açmayan " + z.acilmayan); }
  { let n = 0; rows.forEach(r => { const a = adRenkTemiz(r.n, r.rk, r.u); if (a !== r.n) { r.n = a; n++; } }); if (n) console.log("     adındaki renk mağazanın renk alanı ve adresiyle çelişen: " + n + " üründe renk addan çıkarıldı"); }
  rows.forEach(r => { delete r.gt; });
  /* Adı "MONT" gibi yalnız tür olan ürün (stores.json "kisaAd": Jeanslab): feed'de renk yok, renk her gece okunan ürün sayfasından gelir
     (beden-oku.js, durum.r); ad renk ve kimin için olduğuyla tamamlanır (kisa-ad.js). Renk birleştirmeden (modelKur) SONRA yazılır:
     ayrı ürünler adları ve fiyatları benziyor diye tek model sayılmasın. */
  if (cfg.kisaAd) { const RK = BDURUM.r || {}; let renk = 0, ad = 0;
    rows.forEach(r => { if (!r.rk && RK[r.u]) { r.rk = RK[r.u].slice(0, 60); renk++; } const n = KISA.tamAd(r.n, { renk: r.rk, gr: r.gr, son: r.son }, catOf); if (n !== r.n) { r.n = n; ad++; } delete r.son; });
    console.log("     sayfadan rengi gelen " + renk + ", kısa adı tamamlanan " + ad); }
  let sayfaFiyat = 0;
  { const f = BEDEN.sayfaFiyat(cfg, rows, prices, BDURUM, (global.__feedTazelik || {}).lm, Math.floor(Date.now() / 60000));
    if (f) sayfaFiyat = 1;
    if (f) console.log("     feed dosyası eski: fiyat ürün sayfasından, okunan " + f.okunan + ", okunamadığı için çıkarılan " + f.cikan); }
  if (cfg.duzYokla) { const z = DUZ.uygula(rows, prices, BDURUM, (global.__feedTazelik || {}).lm, Math.floor(Date.now() / 60000), sayfaFiyat); if (z.aday.length) DADAY[cfg.store] = z.aday;
    if (z.ucuz || z.pahali) console.log("     mağaza fiyatı feed'den sonra değiştirmiş, sayfadaki yazılan: ucuzlayan " + z.ucuz + ", pahalanan " + z.pahali); }
  if (BZ) { if (BZ.aday.length) BADAY[cfg.store] = BZ.aday;
    const z = BZ.sayac; if (z.aday) console.log("     beden: bedenli " + z.bedenli + ", feed'de beden " + z.feedBeden + ", feed'de tek beden " + z.tekBeden + ", bedensiz tür " + z.bedensizTur + ", bedeni olmayan " + z.aday + " → sayfadan doldurulan " + z.dolu + " (+ sayfada tek beden " + z.sayfaTek + "), " + (BEDEN.gizle(cfg.store) ? "gizlenen " : "gizlenecek (bu mağazada anahtar kapalı) ") + z.gizli + " " + JSON.stringify(z.neden)); }
  { const z = SUPHELI.uygula(cfg, rows); if (z) console.log("     sayfası okunamıyor, olağandan derin indirim (%" + z.sinir + " üstü) gösterilmeyen: " + z.n); }
  { let n = 0; for (const r of rows) if (!r.gizli && olcuyeDikilen(r)) { r.gizli = "olcuye-dikilen"; n++; } if (n) console.log("     ölçüye dikilen, ölçüsü yazmayan perde, gösterilmeyen: " + n); }
  const GIZLE = BEDEN.gizle(cfg.store), saklanir = r => r.gizli && (GIZLE || r.gizli === "olcuye-dikilen"), gizliU = new Set(rows.filter(saklanir).map(r => r.u));   // beden anahtarı kapansa da ölçüye dikilen perde gizli kalır
  /* ---- Gerçek indirim ölçümü
     Mağazanın yazdığı "eski fiyat" şişirilmiş olabilir. Ölçüt, Fiyat Etiketi Yönetmeliği'nin 1 Mart 2022'den
     beri uyguladığı kuraldır: indirimden önceki fiyat = indirim başlamadan önceki 30 gün içinde uygulanan EN DÜŞÜK fiyat.
     Bu yüzden önce bugünün fiyatları geçmişe yazılır, sonra her ürün kendi geçmişine göre ölçülür. */
  /* Fiyatı düşenler (favori bildirimi için): bir önceki ölçüme göre en az %3 ucuzlayan ürünler.
     Geçmişe yazılmadan önce karşılaştırılır; aynı düşüş bir kez yakalanır (sonraki okumada fiyat artık aynıdır). */
  const adlar = new Map(); for (const e of birimler) adlar.set(e.u, ((one(e.b, "brand") + " ") + adOku(cfg, e.b)).replace(/\s+/g, " ").trim().slice(0, 90));
  const PH = H.p[cfg.store] || {}, dusenAday = [];
  for (const [u, price] of Object.entries(prices)) {
    const a = PH[u], son = a && a[a.length - 1];
    if (son && price > 0 && price <= son[1] * 0.97) dusenAday.push({ s: cfg.store, u, n: adlar.get(u) || "", once: son[1], simdi: price });
  }
  const degisti = DOGRULA.degisim(PH, H.seen[cfg.store] || {}, prices, gun);   // toplu değişim: aşağıda mağazanın sitesiyle karşılaştırılır
  /* Düşüşün saati ("Son 24 saat" süzgeci): fiyat geçmişi gün gün tutulur, saat tutmaz. Bu okumada fiyat bir önceki
     kayda göre düştüyse düşüşün görüldüğü an (dakika) yazılır; fiyat yükselirse silinir; 35 günden eskisi atılır. */
  { const ZS = (H.dz = H.dz || {})[cfg.store] = H.dz[cfg.store] || {}, simdi = Math.floor(Date.now() / 60000);
    for (const [u, price] of Object.entries(prices)) {
      const a = PH[u], son = a && a[a.length - 1]; if (!son || !(price > 0)) continue;
      if (price < son[1]) ZS[u] = simdi; else if (price > son[1]) delete ZS[u];
    }
    for (const u of Object.keys(ZS)) if (simdi - ZS[u] > 35 * 1440 || !prices[u]) delete ZS[u]; }
  hEkle(H, cfg.store, prices, gun);
  const sayac = { gercek: 0, sahte: 0, yeni: 0, toplu: 0 };
  const TG = topluGunler(H.p[cfg.store], H.seen[cfg.store]);
  if (Object.keys(TG).length) console.log("     toplu yeniden fiyatlama (gün|oran): " + Object.keys(TG).join(", ") + " — bu düşüşlere onay verilmez");
  /* Favori bildirimi de aynı kurala uyar: toplu yeniden fiyatlamada "fiyatı düştü" bildirimi gönderilmez
     (16 Aralık'ta Hotiç'in 2.352 ürünü için gidecekti). */
  dusenAday.forEach(d => { if (!gizliU.has(d.u) && !topluMu(TG, gun, Math.round((1 - d.simdi / d.once) * 100))) DUSENLER.push(d); });
  for (const r of rows) {
    const o = hOlcu(H, cfg.store, r.u, gun, r.now); if (!o) continue;
    r.tk = o.takip; r.dip = o.dip; r.sbt = o.sabit; if (o.zam30) r.zam = 1;
    if (o.ref30 > 0) r.r30 = o.ref30;
    if (o.dusGun >= 0 && o.onceki > 0) {
      if (topluMu(TG, gun - o.dusGun, Math.round((1 - r.now / o.onceki) * 100))) { r.toplu = 1; delete r.r30; sayac.toplu++; }   // toplu yeniden fiyatlama: ölçülmüş düşüş sayılmaz
      else if (o.takip >= 1) { r.dd = o.dusGun; r.onc = o.onceki; const dz = ((H.dz || {})[cfg.store] || {})[r.u]; if (dz && Math.abs(Math.floor((dz * 6e4 + 3 * 3600e3 - D0) / 864e5) - (gun - o.dusGun)) <= 1) r.dz = dz; }   // saat, geçmişteki düşüş günüyle tutmuyorsa yazılmaz · bugün ilk kez görülen ürünün aynı günkü düşüşü onay almaz: en az bir gün izlenmiş olmalı (24 Aralık 2026, Madame Coco 16 ürün)
    }
  }
  /* Özel alarm (Dipbu Plus; gönderen tools/feed/bildir.js): fiyatı bu okumada düşen ürün gördüğümüz en düşük fiyattaysa
     (dip) stoktaki bedenleri uygulamanın süzgeç belirteciyle (g:M, a:42) ve kimin için olduğu (k, e) yazılır.
     Çocuk ve ev ürünü alarm dışıdır. Belirteç assets/app.js szTok ile aynı kurulmalı. */
  { const R = new Map(rows.map(r => [r.u, r])), YT = /^(STD|STND|ST|STANDART|STANDARD|TEK ?EBAT|TEK ?BEDEN|OSFA|OSFM|OSFW|ONE ?SIZE|1 ?SIZE|U|NS)$/i;
    dusenAday.forEach(d => {
      const r = R.get(d.u); if (!r || !(r.dip > 0) || r.now > r.dip || cfg.bolum === "ev" || /^ev/.test(r.p || "")) return;
      const g = SINIF.genderOf(r.gr, r.n, cfg.store) || [], kad = g.includes("kadin"), erk = g.includes("erkek");
      if (g.includes("cocuk")) return;
      const grup = r.p === "ayakkabi" || r.p === "bot" ? "a" : "g";
      const szt = [...new Set((r.sz || []).filter(v => v && !YT.test(String(v).trim())).map(v => grup + ":" + SINIF.bedenYaz(v, grup)))];
      if (!szt.length) return;
      d.dip = 1; d.szt = szt; d.gs = kad || erk ? [].concat(kad ? ["k"] : [], erk ? ["e"] : []) : ["k", "e"];
    }); }
  const magPct = r => r.old > r.now ? 1 - r.now / r.old : 0;
  /* Dipbu onayı: fiyatın düştüğünü KENDİ ölçümümüzde gördük. Miktarı önemli değil — 1 TL de olsa gerçek düşüştür
     ve listeye girer; büyüklüğü puanlamaya (sıralamaya) bırakılır. Ölçümümüz yoksa mağazanın kendi indirimi
     aday olarak alınır, ama o ürün "Dipbu onaylı" sayılmaz. */
  /* Ölçülmüş düşüş: ya fiyat bizim ölçtüğümüz son 30 günün en düşüğünün altında, ya da düşüşü son 30 gün içinde
     kendi kaydımızda gördük ve fiyat o günden beri yükselmedi (3 gün önce düşüp sabit duran ürün de indirimlidir). */
  /* Dipbu onayı için düşüş eşiği: hem en az 5 TL hem en az %1. Altındaki oynamalar mağazanın fiyat
     sisteminden gelen kuruş gürültüsüdür; kartta "%0" yazan ürüne onay vermek rozeti değersizleştirir. */
  const yeterli = (ref, now) => ref > now && ref - now >= 5 && (ref - now) / ref >= 0.01;
  const olculen = r => !r.toplu && ((r.r30 > r.now && r.tk >= 1 && yeterli(r.r30, r.now)) || (r.dd >= 0 && r.dd <= 30 && yeterli(r.onc, r.now)));
  /* Onaysız ürün: düşüşünü ölçemediğimiz ama mağazanın %30+ indirim yazdığı ürün, ne kadar süredir izlersek izleyelim listede kalır;
     uygulama onu mağazanın yüzdesiyle, onay işareti olmadan gösterir. Eskiden 30 gün izlenip düşüşü görülmeyen ürün atılıyordu:
     indirimi biz ölçmeye başlamadan önce başlayan mağazalar 30. günde boşalacaktı (22 Aralık 2026, Bahadır'ın kararı). */
  const secilir = r => olculen(r) || magPct(r) >= 0.3;
  // Yalnızca okuma özeti için: 30 gün izlendiği ya da eski bir düşüşü görüldüğü hâlde son 30 günde ölçülmüş düşüşü olmayan ürün
  const dususYok = r => (r.r30 > 0 && r.tk >= 30) || r.onc > 0;
  const puan = r => {
    /* Kıyas fiyatı = savunabildiğimiz en yüksek referans: önce düşüşten önceki kendi ölçümümüz (onc),
       sonra son 30 günün en düşüğü (r30), en son mağazanın yazdığı eski fiyat. */
    const ref = r.onc > r.now ? r.onc : r.r30 > r.now ? r.r30 : r.old;
    const p = ref > r.now ? 1 - r.now / ref : 0;
    let s = 50 * Math.min(p, 0.7) / 0.7;                             // gerçek düşüşün derinliği
    if (r.dip >= r.now) s += 12; else if (r.dip > 0 && r.now <= r.dip * 1.02) s += 6;   // gördüğümüz en düşük fiyat
    if (r.sbt >= 0 && r.sbt <= 3 && r.tk >= 3) s += 12;              // fiyat yeni düştü
    s += 10 * Math.min(1, Math.log10(1 + Math.max(0, (ref < Infinity ? ref : r.old) - r.now)) / Math.log10(5001));   // TL olarak tasarruf
    s += 6 * Math.min(1, (r.sz || []).length / 5);                   // stokta beden çeşidi
    s += r.tk >= 30 ? 10 : r.tk >= 14 ? 6 : r.tk >= 7 ? 3 : 0;       // ölçüm ne kadar uzunsa o kadar güvenilir
    if (olculen(r)) s += 20;                                         // düşüşü kendi ölçümümüzde gördük: Dipbu onaylı listenin önünde
    if (r.zam) s -= 15;                                              // son 30 günde zam gördük
    if (r.sbt >= 45) s -= 8;                                         // aylardır aynı fiyat: indirim değil
    return Math.max(0, Math.round(s));
  };
  const gor = rows.filter(r => !saklanir(r));   // gizlenen ürün listeye, kataloga ve aramaya girmez
  // Mağazanın beden bildirmediği ürün (BILDIRMEZ): hiçbir listeye ve "aynı ürün" karşılaştırmasına girmez; favori ve sepet için gizli.js'e (x.yd) yazılır
  const bedensiz = GIZLE ? rows.filter(r => BEDEN.BILDIRMEZ.has(r.gizli)) : []; bedensiz.forEach(r => { r.yd = 1; delete r.md; });
  rows.forEach(r => { delete r.gizli; });
  SEPETTE.bitir(rows, olculen);
  rows.forEach(r => { r.pz = puan(r); r.ol = olculen(r) ? 1 : 0; r.se = secilir(r) ? 1 : 0; if (olculen(r)) sayac.gercek++; else if (dususYok(r)) sayac.sahte++; else sayac.yeni++; });
  if (elenen) console.log("     seçili marka / ürün tipi dışında kalan satır: " + elenen);
  return { items, groups: groups.size, bedensiz: JSON.parse(JSON.stringify(bedensiz)), gor: JSON.parse(JSON.stringify(gor)),   // kopya: satırlar feed metnini bellekte tutmasın (bütün mağazalar birlikte bekler)
    prices, sayac, alanlar, KD: cfg.bolum === "ev" ? null : KD, sayfaFiyat, ilkOkuma: !!cfg.sayfaFiyat && !(BDURUM.fiyatBas || {})[cfg.store], degisti, beden: BZ ? BZ.sayac : undefined };
}

/* Mağazanın listeleri: dip listesi (rows), sınırsız sayım (aday) ve katalog. Bütün mağazalar okunup daha ucuzu başka mağazada
   olan ürünler (x.yd, tools/feed/ayni.js) ayrıldıktan SONRA çalışır: gizlenen ürünün yerine sıradaki girer. */
function secim(hepsi) {
  const gor = hepsi.filter(r => !r.yd), out = [], perCat = {}, OL = r => !!r.ol, SE = r => !!r.se, magPct = r => r.old > r.now ? 1 - r.now / r.old : 0;
  /* Dipbu onaylı ürünler (düşüşü kendi ölçümümüzde gördüklerimiz) kategori kotasına takılmadan listeye girer: işimizin aslı budur
     (yalnızca mağaza başına CAP_ONAYLI üst sınırı var; puanı yüksek olan önce).
     Mağazanın kendi indirim iddiasıyla gelen adaylar kalan kontenjanı doldurur (mağaza başına CAP_STORE, kategori başına CAP_CAT). */
  const sirala = (a, z) => z.pz - a.pz;
  // Aynı modelin yalnızca bir rengi listeye girer (puanı en yüksek olan); diğer renkleri ürün sayfasında seçilir
  const mdVar = new Set(), ilkRenk = r => !r.md || !mdVar.has(r.md);
  gor.filter(r => SE(r) && OL(r)).sort(sirala).forEach(r => { if (!ilkRenk(r) || out.length >= CAP_ONAYLI) return; if (r.md) mdVar.add(r.md); perCat[r.p] = (perCat[r.p] || 0) + 1; out.push(r); });
  gor.filter(r => SE(r) && !OL(r)).sort(sirala).forEach(r => { if (!ilkRenk(r)) return; if (out.length < CAP_STORE && (perCat[r.p] = (perCat[r.p] || 0) + 1) <= CAP_CAT) { if (r.md) mdVar.add(r.md); out.push(r); } });
  /* Üst sınırlar listeyi kestiyse liste uzunluğu mağazanın gerçek indirimli ürün sayısı değildir (mağazalar listesinde
     "900 indirimli" görünüyordu). Sınır olmasaydı seçilecek ürünler (aynı sıra, aynı renk kuralı) ayrıca verilir;
     build-products onları listeyle aynı elemeden geçirip yalnızca sayısını yazar (window.INDIRIMLI). */
  const tumMd = new Set(), tum = [];
  gor.filter(SE).sort((a, z) => (OL(z) - OL(a)) || sirala(a, z)).forEach(r => { if (r.md) { if (tumMd.has(r.md)) return; tumMd.add(r.md); } tum.push(r); });
  /* Katalog: mağazanın stoktaki bütün ürünleri. Dipbu listesi yalnızca dip fiyatları gösterir;
     kategori ve mağaza sayfalarında kullanıcı mağazanın tüm ürünlerini görebilsin, sepette eşiğe ulaşmak için
     oradan ürün ekleyebilsin diye ayrı dosyalara yazılır. Sıra: indirim oranı yüksek olan ve ucuz olan önce. */
  const kPer = {}, kat = [], kKesik = {};
  gor.slice().sort((a, z) => (magPct(z) - magPct(a)) || a.now - z.now)
    .forEach(r => {
      if ((!CAP_KATALOG || kat.length < CAP_KATALOG) && (!CAP_KATALOG_CAT || (kPer[r.p] = (kPer[r.p] || 0) + 1) <= CAP_KATALOG_CAT)) kat.push(r);
      else kKesik[r.p] = (kKesik[r.p] || 0) + 1;   // sınıra takılıp listeye girmeyen ürünler (kaç tane olduğunu bilelim diye)
    });
  return { rows: out, tum: tum.length > out.length ? tum : null, katalog: kat.concat(hepsi.filter(r => r.yd)), kesik: kKesik };
}

/* Fiyat geçmişi (HISTORY_FILE): mağaza → ürün adresi → [[gün, fiyat], ...]; gün = 2026-12-01'den beri geçen gün.
   Yalnızca fiyat değişince yeni kayıt eklenir; iki kayıt arasında fiyat sabit kabul edilir (basamak eğrisi).
   180 günden eski kayıtlar silinir (en son kayıt kalır); 60 gündür görülmeyen ürün çıkarılır.
   Dosya depoda değil, "fiyat-gecmisi" dalında mağaza başına bölünmüş durur (gecmis-bol.js; tek commit, workflow her seferinde üzerine yazar). */
const D0 = Date.UTC(2026, 11, 1);
const gun = Math.floor((Date.now() + 3 * 3600e3 - D0) / 864e5);
function hYukle(file) {
  let H = {}; try { H = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) {}
  return H && H.v === 1 ? H : { v: 1, seen: {}, p: {} };
}
function hEkle(H, store, prices, day) {
  const P = H.p[store] = H.p[store] || {}, S = H.seen[store] = H.seen[store] || {};
  let yeni = 0;
  for (const [u, price] of Object.entries(prices)) {
    if (!(price > 0)) continue;
    const a = P[u] = P[u] || [];
    // Fiyat her değiştiğinde yeni kayıt eklenir — aynı gün içinde bile. (Önceden aynı günün kaydı silinip üzerine
    // yazılıyordu; günde dört kez okuduğumuz için gün içinde düşen fiyatın ÖNCEKİ değeri kayboluyordu.)
    if (!a.length || a[a.length - 1][1] !== price) { a.push([day, price]); yeni++; }
    S[u] = day;
  }
  return yeni;
}
/* Ürünün kendi geçmişinden çıkan ölçüler (bugünün ölçümü hariç tutulur):
     takip kaç gündür ölçüyoruz · ref30 son 30 günde uygulanan en düşük fiyat · dip gördüğümüz en düşük
     sabit bugünkü fiyat kaç gündür değişmedi · zam30 son 30 günde fiyat yükseldi mi */
function hOlcu(H, store, u, day, simdi) {
  const a = (H.p[store] || {})[u]; if (!a || !a.length) return null;
  const son = Math.min(day, ((H.seen[store] || {})[u]) || day);
  const seg = [];
  for (let i = 0; i < a.length; i++) {
    const bas = a[i][0], bit = i + 1 < a.length ? a[i + 1][0] : son + 1;
    if (bas < day) seg.push([bas, Math.min(bit, day), a[i][1]]);
  }
  const o = { takip: day - a[0][0], n: a.length, dip: Math.min(simdi, ...a.map(x => x[1])) };
  if (seg.length) {
    const p30 = seg.filter(x => x[1] > day - 30);
    if (p30.length) {
      o.ref30 = Math.min(...p30.map(x => x[2]));
      let enDusuk = Infinity; for (const x of p30) { if (x[2] > enDusuk) o.zam30 = true; enDusuk = Math.min(enDusuk, x[2]); }
    }
  }
  const sonK = a[a.length - 1];
  o.sabit = sonK[1] === simdi ? day - sonK[0] : 0;
  // Son fiyat değişimi bir düşüşse: kaç gün önce düştü ve düşmeden önce kaçtı (kendi kaydımızdan)
  if (a.length >= 2 && sonK[1] === simdi && a[a.length - 2][1] > sonK[1]) { o.dusGun = day - sonK[0]; o.onceki = a[a.length - 2][1]; }
  return o;
}
/* Toplu yeniden fiyatlama: mağaza aynı gün, o gün takipte olan ürünlerinin en az yarısında (ve en az 50 üründe)
   fiyatı AYNI oranda indirdiyse bu, ürün ürün ölçülmüş bir düşüş sayılmaz ve o ürünlere "Dipbu onayı" verilmez.
   Örnek (16 Aralık 2026): Hotiç'te 2.466 ürünün hepsi aynı anda tam %40 ucuzladı — bir gün öncesine kadar
   aynı oranda "sepette %40" kampanyası vardı; yani etiket değişti, müşterinin ödediği tutar değişmedi.
   Biz sepet indirimini ölçmüyoruz; ölçemediğimiz şeye "fiyatı düştü" diyemeyiz. Bu ürünler mağazanın kendi
   indirimiyle (onaysız) listede kalır. Ürünün fiyatı sonradan tek başına düşerse o düşüş normal ölçülür.
   Döner: { "gün|oran": 1 } — son fiyat değişimi o gün ve o oranda (±1 puan) olan ürünler toplu sayılır. */
function topluGunler(P, S) {
  const say = {}, gorulen = [];
  for (const u of Object.keys(P || {})) {
    const a = P[u]; if (!a || !a.length) continue;
    gorulen.push([a[0][0], (S || {})[u] || a[a.length - 1][0]]);          // [ilk görüldüğü gün, son görüldüğü gün]
    if (a.length >= 2) { const s2 = a[a.length - 1], o = a[a.length - 2]; if (o[1] > s2[1]) { const k = s2[0] + "|" + Math.round((1 - s2[1] / o[1]) * 100); say[k] = (say[k] || 0) + 1; } }
  }
  const out = {};
  for (const k of Object.keys(say)) {
    const [d, o] = k.split("|").map(Number), n = say[k] + (say[d + "|" + (o + 1)] || 0) + (say[d + "|" + (o - 1)] || 0);
    const takipte = gorulen.filter(g => g[0] < d && g[1] >= d).length;    // o gün hem geçmişi olan hem hâlâ görülen ürünler
    if (n >= 50 && n >= takipte * 0.5) out[k] = 1;
  }
  return out;
}
const topluMu = (TG, gun2, oran) => !!(TG[gun2 + "|" + oran] || TG[gun2 + "|" + (oran + 1)] || TG[gun2 + "|" + (oran - 1)]);
function hYaz(file, H, day) {
  for (const s of Object.keys(H.p)) for (const u of Object.keys(H.p[s])) {
    if (day - ((H.seen[s] || {})[u] || 0) > 60) { delete H.p[s][u]; if (H.seen[s]) delete H.seen[s][u]; continue; }
    const a = H.p[s][u]; while (a.length > 1 && a[1][0] <= day - 180) a.shift();
  }
  H.at = new Date().toISOString();
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(H));
  console.log("fiyat geçmişi: " + Object.values(H.p).reduce((n, P) => n + Object.keys(P).length, 0) + " ürün, " + gun + ". gün");
}

/* Aynı ürün birden çok mağazada: pahalı olana x.yd yazılır (listelere girmez, gizli.js'e girer). Fiyat geçmişi ve favori
   bildirimi sürer; özel alarma (yeni fırsat bildirimi) girmez. */
function ayniAyikla(okunan, stores, report) {
  const hepsi = []; okunan.forEach(({ cfg, r }) => (r.gor || []).forEach(x => { x.s = cfg.store; hepsi.push(x); }));
  const sonuc = AYNI.pahaliBul(hepsi, stores.map(c => c.store)), gz = [...sonuc], say = {}, U = new Set();
  gz.forEach(([x, o]) => { x.yd = 1; U.add(x.s + "|" + x.u); const k = x.s + " > " + o.s; say[k] = (say[k] || 0) + 1; });
  const yaz = x => x.s + " " + x.now + " TL · " + x.br + " " + x.n.slice(0, 50) + " [" + (x.sz || []).join(" ") + "]", adim = Math.max(1, Math.ceil(gz.length / 24));
  const ornek = gz.filter((e, i) => i % adim === 0).map(([x, o]) => "  " + yaz(x) + "  →  " + yaz(o));   // günlükte göz denetimi için
  hepsi.forEach(x => { delete x.s; delete x.bk; delete x.bs; delete x.kd; });
  DUSENLER.forEach(d => { if (U.has(d.s + "|" + d.u)) { delete d.dip; delete d.szt; delete d.gs; } });
  report.ayni = { gizlenen: gz.length, bedenIcinKalan: sonuc.kalan, yon: say };
  console.log("aynı ürün: daha ucuzu başka mağazada olduğu için listelerden çıkan " + gz.length + " ürün, bedeni ucuzda olmadığı için kalan " + sonuc.kalan + " " + JSON.stringify(say) + (ornek.length ? "\n" + ornek.join("\n") : ""));
}

(async () => {
  if (!/^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/$/.test(BASE)) { console.error("FEED_BASE tanımlı değil ya da biçimi yanlış (GitHub → Settings → Secrets → FEED_BASE)."); process.exit(1); }
  const stores = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8"));
  const raw = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-feed-")), report = { at: new Date().toISOString(), stores: [] };
  let ONCEKI = {};
  try { ONCEKI = JSON.parse(fs.readFileSync(path.join(__dirname, "last-run.json"), "utf8")); } catch (e) {}
  const HF = process.env.HISTORY_FILE || path.join(os.tmpdir(), "dipbu-history.json");
  H = hYukle(HF);
  if (process.env.BEDEN_FILE) { try { const x = JSON.parse(fs.readFileSync(process.env.BEDEN_FILE, "utf8")); if (x && x.v === 1 && x.u) BDURUM = x; } catch (e) { console.log("beden okuma kaydı yok: sayfa bedeni kullanılmayacak"); } }
  KOTU = FOTO.kotuOku(process.env.FOTO_FILE); if (KOTU.size) console.log("açılmayan fotoğraf: " + KOTU.size);
  console.log("beden okuma kaydı: " + Object.keys(BDURUM.u || {}).length + " ürün" + (BDURUM.at ? " (" + BDURUM.at + ")" : "") + " · gizleme: " + BEDEN.gizleAyar());
  const OKUNAN = [];   // önce bütün mağazalar okunur: aynı ürün mağazalar arasında karşılaştırılır
  for (const cfg of stores) {
    /* "kapali": feed'i güvenilmez mağaza (ör. fiyatı sitedekinden farklı): ürünleri hiç alınmaz, gerekçesi log'a yazılır.
       Uçtan uca test kapalı mağazanın kurallarını da dener (KAPALI_DAHIL=1). */
    if (cfg.kapali && !process.env.KAPALI_DAHIL) { console.log("KAPALI " + cfg.store + ": " + cfg.kapali); continue; }
    const t0 = Date.now(); let r;
    global.__feedTazelik = null;                               // bir önceki mağazanın bilgisi buraya sızmasın
    try { r = await readStore(cfg); } catch (e) { r = { error: String(e.message || e) }; }
    OKUNAN.push({ cfg, r, tz: global.__feedTazelik || {}, secs: Math.round((Date.now() - t0) / 1000) });
  }
  /* Okunamayan mağaza (ağ hatası, HTTP 5xx) bütün mağazalardan sonra yeniden denenir: 30 ve 90 sn arayla en çok 2 kez. Feed başına günde 15 istek
     sınırı: yoklanan iki mağazada 1 kez, son 24 saatte 9'dan çok çalışma varsa hiç. Yine okunamazsa son kopyası kullanılır (sakli.js); böylece
     ürünleri bir aksaklıkta kaybolmaz. Kopyanın üretim saati de aynen geçerlidir: 36 saati aşınca bayat.js mağazayı gizler. */
  if (OKUNAN.some(o => !o.r.error)) {
    const gecici = e => !/^HTTP 4|kopyası yok/.test(e), NB = new Set(PENCERE.nobetciler(stores).map(s => s.store)), hak = +(process.env.SAYI || 0) > 9 || process.env.FEED_OKU ? 0 : 2;
    const oku = async (o, kopyadan) => { global.__feedTazelik = null; try { const r = await readStore(o.cfg, kopyadan); o.r = r; o.tz = global.__feedTazelik || {}; return true; } catch (e) { if (!kopyadan) o.r = { error: String(e.message || e) }; return false; } };
    for (let k = 0; k < hak; k++) {
      const L = OKUNAN.filter(o => o.r.error && gecici(o.r.error) && !(k && NB.has(o.cfg.store))); if (!L.length) break;
      await new Promise(r => setTimeout(r, process.env.FEED_BEKLE ? +process.env.FEED_BEKLE : k ? 90e3 : 30e3));
      for (const o of L) console.log("YENİDEN " + o.cfg.store + " (" + o.r.error + "): " + (await oku(o) ? "okundu" : "yine okunamadı"));
    }
    for (const o of OKUNAN.filter(x => x.r.error)) { const neden = o.r.error; if (await oku(o, true)) { o.kopya = neden; console.log("KOPYA " + o.cfg.store + ": feed okunamadı (" + neden + "), " + (o.tz.okundu || "?") + " okuması kullanılıyor"); } }
  }
  const BY = require("./bayat.js").bayatlar(OKUNAN, Date.now());   // dosyası 36 saatten eski mağaza: ürünleri çıkar (karşılaştırmadan önce)
  if (BY.toplu) console.log("UYARI feed dosyalarının yarısından fazlası eski (" + BY.toplu.join(", ") + "): feed sunucusu durmuş olabilir, hiçbir mağaza gizlenmedi");
  OKUNAN.forEach(({ cfg, r, tz }) => { if (BY.gizle.includes(cfg.store)) { console.log("GİZLİ " + cfg.store + ": feed dosyası " + tz.lm + " tarihli, eski fiyat gösterilmez (" + (r.gor || []).length + " ürün)"); r.gor = []; r.bayat = 1; } });
  // Toplu değişimler mağazanın sitesinden örnekle doğrulanır (mağazalar aynı anda, her mağazaya 1,1 sn'de bir istek)
  await Promise.all(OKUNAN.filter(o => o.r.degisti && !o.r.bayat && !o.r.sayfaFiyat).map(async ({ cfg, r }) => {
    const d = r.degisti, s = r.dogrulama = Object.assign(process.env.DOGRULAMA_YOK ? { sonuc: "belirsiz", fark: [] } : await DOGRULA.dogrula(cfg.store, d).catch(e => ({ sonuc: "belirsiz", neden: String(e.message).slice(0, 80), okunan: 0, fark: [] })), { art: d.art, az: d.az, ort: d.ort, kayip: d.kayip });
    console.log("TOPLU " + cfg.store + ": " + d.ort + " üründen artan " + d.art + ", düşen " + d.az + ", kaybolan " + d.kayip + "/" + d.onceki + " → " + s.sonuc + (s.neden ? " (" + s.neden + ")" : "") + (s.okunan ? ", sayfada tutan " + s.tutan + "/" + s.okunan : "") + s.fark.map(x => "\n     " + x).join(""));
    if (s.sonuc === "uyusmuyor") { console.log("GİZLİ " + cfg.store + ": feed fiyatları mağazanın sitesiyle uyuşmuyor"); r.gor = []; r.bayat = 1; }
  }));
  /* Gizlenen mağazanın doğrulanmamış fiyatı geçmişe ve fiyat alarmlarına da yazılmaz */
  { const giz = new Set(OKUNAN.filter(o => o.r.bayat).map(o => o.cfg.store)); if (giz.size) { const H0 = hYukle(HF); for (const s of giz) for (const a of ["p", "seen", "dz"]) if (H[a]) { if ((H0[a] || {})[s]) H[a][s] = H0[a][s]; else delete H[a][s]; }
    DUSENLER.splice(0, DUSENLER.length, ...DUSENLER.filter(d => !giz.has(d.s))); } }
  ayniAyikla(OKUNAN, stores, report);
  // kat (toplu düşüş uyarısı, pencere.js): beden vermeyi bırakan mağazanın gizlenen ürünleri sayılmaz ki haber gelsin; bedeni baştan vermediği bilinen mağaza (sayfaYok) uyarı üretmez
  for (const { cfg, r, tz, secs, kopya } of OKUNAN) {
    if (r.gor) { const bz = r.gor.length || !r.bayat ? r.bedensiz || [] : []; Object.assign(r, secim(r.gor)); r.katalog = r.katalog.concat(bz); r.gor = r.bedensiz = null; }
    const ok = !r.error && (r.katalog.length > 0 || !!r.bayat);   // okunan mağazada indirimli ürün kalmadıysa (ya da mağaza gizlendiyse) eski listesi eski fiyatlarla yerinde kalmaz
    if (tz.lm || tz.etag) console.log("     feed üretim: " + (tz.lm || "-") + (tz.etag ? " · etag " + tz.etag : ""));
    if (r.alanlar) console.log("     feed alanları: " + r.alanlar);
    report.stores.push({ store: cfg.store, ok, etag: tz.etag || "", lm: tz.lm || "", items: r.items || 0, products: r.groups || 0, rows: (r.rows || []).length, kat: r.katalog && !r.error ? r.katalog.length - (((r.beden || {}).neden || {})["feed-yer-tutucu"] || 0) : undefined, sayac: r.sayac, kesik: r.kesik, secs, error: r.error, kopya, beden: r.beden, gizli: r.bayat, dogrulama: r.dogrulama && { sonuc: r.dogrulama.sonuc, art: r.dogrulama.art, az: r.dogrulama.az, ort: r.dogrulama.ort, kayip: r.dogrulama.kayip }, sayfaFiyat: r.sayfaFiyat || undefined });
    console.log((ok ? "OK   " : "ATLA ") + cfg.store + ": " + (r.error || (r.items + " satır, " + r.groups + " ürün, seçilen " + r.rows.length + (r.sayac ? " (ölçümle doğrulanan " + r.sayac.gercek + ", düşüşü ölçülmeyen " + r.sayac.sahte + ", geçmişi yok " + r.sayac.yeni + ")" : "") +
      (r.kesik && Object.keys(r.kesik).length ? ", katalog sınırına takılan: " + Object.entries(r.kesik).sort((x, y) => y[1] - x[1]).map(x => x[0] + " " + x[1]).join(", ") : ""))));
    if (ok) {
      fs.writeFileSync(path.join(raw, cfg.store + ".json"), JSON.stringify({ store: cfg.store, type: "feed", origin: r.katalog[0] ? new URL(r.katalog[0].u).origin : "", at: tz.okundu || report.at, lists: [cfg.slug], thumb: "", n: r.rows.length, rows: r.rows, aday: r.tum || undefined }));
      fs.writeFileSync(path.join(raw, cfg.store + ".katalog.json"), JSON.stringify({ store: cfg.store, at: tz.okundu || report.at, rows: r.katalog }));
    } else if (r.katalog && r.katalog.length) {
      fs.writeFileSync(path.join(raw, cfg.store + ".katalog.json"), JSON.stringify({ store: cfg.store, at: tz.okundu || report.at, rows: r.katalog }));
    }
  }
  { const bz = report.stores.filter(s => s.beden && s.beden.gizli && BEDEN.gizle(s.store)).map(s => s.store + " " + s.beden.gizli); console.log("bedeni bilinmediği için gizlenen: " + (bz.join(", ") || "yok")); }
  report.okStores = report.stores.filter(s => s.ok).length;
  report.izle = IZLE.guncelle(OKUNAN.map(o => ({ store: o.cfg.store, n: (o.r.katalog || []).length, hata: o.r.error || o.kopya, gizli: o.r.bayat })), ONCEKI.izle, report.at);
  for (const [s, x] of Object.entries(report.izle.m)) if (x.d) console.log("BOZUK " + s + ": " + x.d.ne + ", " + x.d.n + " ürün (olağan " + x.d.once + ")");
  console.log("türü tanınmayan ürün: " + report.izle.t.n + report.izle.t.l.slice(0, 15).map(x => "\n     " + x[0] + " · " + x[1] + ": " + x[2] + " (" + x[3] + ")" + (x[4] ? " → " + x[4] : "")).join(""));
  report.bedenAt = BDURUM.at || ""; report.bedenGizle = BEDEN.gizleAyar();
  /* Sayfası okunacak ürünler: katalog dalına yazılır (beden-oku.js oradan okur). Feed'i bu sefer okunamayan mağazanın
     önceki listesi korunur (o gün de okunabilsin diye). */
  { const KD = path.join(ROOT, "data", "katalog"), f = path.join(KD, "beden-aday.json"); let eski = {}, eskiF = {};
    try { const x = JSON.parse(fs.readFileSync(f, "utf8")); eski = x.s || {}; eskiF = x.f || {}; } catch (e) {}
    const okunan = new Set(report.stores.filter(x => !x.error && x.items > 0).map(x => x.store)), s2 = {}, f2 = {};
    for (const k of Object.keys(eskiF)) if (!okunan.has(k)) f2[k] = eskiF[k];
    for (const k of Object.keys(eski)) if (!okunan.has(k)) s2[k] = eski[k];
    Object.assign(s2, BADAY);
    fs.mkdirSync(KD, { recursive: true }); fs.writeFileSync(f, JSON.stringify({ at: report.at, s: s2, f: Object.assign(f2, DADAY) })); }
  { const s = {}; for (const { cfg, r } of OKUNAN) if (r.KD && r.KD.n) s[cfg.store] = Object.assign(r.KD, { yok: Object.fromEntries(Object.entries(r.KD.yok).sort((a, z) => z[1] - a[1]).slice(0, 15)) });
    fs.writeFileSync(path.join(ROOT, "data", "katalog", "denetim-kategori.json"), JSON.stringify({ at: report.at, s })); }
  hYaz(HF, H, gun);
  fs.writeFileSync(process.env.DUSEN_FILE || path.join(os.tmpdir(), "dipbu-dusenler.json"), JSON.stringify({ at: report.at, d: DUSENLER }));
  console.log("fiyatı düşen: " + DUSENLER.length + " ürün" +
    (DUSENLER.length ? "\n" + DUSENLER.slice().sort((x, y) => (y.once - y.simdi) / y.once - (x.once - x.simdi) / x.once).slice(0, 25)
      .map(d => "  " + d.s + " · " + d.n.slice(0, 48) + ": " + d.once + " → " + d.simdi + " TL (%" + Math.round((1 - d.simdi / d.once) * 100) + ")").join("\n") : ""));
  report.dusen = DUSENLER.length;
  report.dusenler = DUSENLER.slice().sort((x, y) => (y.once - y.simdi) / y.once - (x.once - x.simdi) / x.once).slice(0, 50)
    .map(d => ({ s: d.s, n: d.n.slice(0, 60), u: d.u, once: d.once, simdi: d.simdi }));
  /* Feed dosyaları ReklamStore'da günde ~2 kez üretiliyor. Hiçbir feed'in ETag'i değişmediyse elimizdeki veri
     bir öncekiyle birebir aynıdır: ağır adımlar (geçmiş ve katalog dalına zorla gönderim) boşuna çalışmasın diye
     işaret dosyası bırakılır. ZORLA=1 ile (elle tetiklenen çalışmalarda) bu kontrol atlanır. */
  const imza = x => x.etag || x.lm || "";
  /* Listeye ürün vermeyen mağaza da (koton, saatsaat gibi) katalogda duruyor: feed'i okunabilen HER mağaza sayılır,
     yoksa yalnızca onun feed'i yenilendiğinde yayın yanlışlıkla atlanırdı. */
  const okunan = report.stores.filter(x => !x.error && x.items > 0);
  const yeniEtag = okunan.map(x => x.store + "=" + imza(x)).join(" ");
  const eskiEtag = (ONCEKI.stores || []).filter(x => !x.error && x.items > 0).map(x => x.store + "=" + imza(x)).join(" ");
  const kimlikTam = okunan.length > 0 && okunan.every(x => imza(x));   // tek bir feed bile kimliksizse karşılaştırma yapılmaz
  /* Sayfadan okunan bedenler değiştiyse (yeni beden okuması) feed aynı olsa da yayın yapılır */
  const ayni = !process.env.ZORLA && kimlikTam && yeniEtag === eskiEtag && (report.bedenAt || "") === (ONCEKI.bedenAt || "") && report.bedenGizle === (ONCEKI.bedenGizle === undefined || ONCEKI.bedenGizle === false ? "false" : String(ONCEKI.bedenGizle)) &&
    ["gizli", "sayfaFiyat"].every(a => [report, ONCEKI].map(o => (o.stores || []).filter(x => x[a]).map(x => x.store).join()).every((v, i, l) => v === l[0]));   // zamanla eskiyip gizlenen mağaza da yayınlanır
  report.feedDegisti = !ayni;
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "degisti=" + (ayni ? "0" : "1") + "\n");
  if (ayni) console.log("Feed dosyalarının hiçbiri yenilenmemiş (ETag'ler bir öncekiyle aynı) — ağır yayın adımları atlanacak.");
  fs.writeFileSync(path.join(__dirname, "last-run.json"), JSON.stringify(report, null, 1));
  /* Yönetim sayfası ve Worker için özet: hangi dönem tamamlandı, hangi mağazanın dosyası günlerdir üretilmiyor */
  { const f = path.join(ROOT, "data", "yenileme.json"); let o = null; try { o = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
    fs.writeFileSync(f, JSON.stringify(PENCERE.ozet(report, o)) + "\n"); }
  if (!report.okStores) { console.error("Hiçbir feed okunamadı; dosyalar değiştirilmedi."); process.exit(1); }
  console.log(execFileSync("node", [path.join(ROOT, "tools", "build-products.js"), raw], { encoding: "utf8" }));
  console.log(execFileSync("node", [path.join(ROOT, "tools", "build-catalog.js"), raw], { encoding: "utf8" }));
})();
