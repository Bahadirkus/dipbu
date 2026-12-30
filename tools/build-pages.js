#!/usr/bin/env node
/* Dipbu sayfa üretici
   Her sayfanın kendi adresi ve kendi HTML dosyası olsun diye (dipbu.app/kuponlar, dipbu.app/marka/boyner …)
   index.html'i şablon alıp sayfa başlığı, açıklaması, canonical adresi ve JavaScript'siz okunabilen özet içerikle
   ayrı dosyalar yazar; sitemap.xml'i de yeniler. Veri her değiştiğinde çalıştırılır:
       node tools/build-pages.js            (bugünün tarihiyle)
       node tools/build-pages.js 2026-12-20 (belirli bir günle)
   Üretilen dosyalar: *.html (kök), marka/, urun/, kampanya/, taktik/, 404.html, sitemap.xml. Elle düzenlenmez. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const ORIGIN = "https://dipbu.app";
const today = process.argv[2] || new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // İstanbul günü

global.window = {};
require(path.join(ROOT, "data", "campaigns.js"));
require(path.join(ROOT, "data", "products.js"));
const W = global.window;
const BRANDS = W.BRANDS, PRODUCTS = W.PRODUCTS, PGROUPS = W.PRODUCT_GROUPS || [], DEALS = W.DEALS || [], TACTICS = W.TACTICS || [];
const PMAP = Object.fromEntries(PRODUCTS.map(p => [p.k, p]));

const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MONTHS = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const fDay = iso => { const [y, m, d] = iso.split("-").map(Number); return d + " " + MONTHS[m - 1] + " " + y; };
const tl = n => Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL";
function keyOf(c) {   // assets/app.js içindeki keyOf ile aynı olmalı
  let h = 0; const s = c.brand + "|" + c.title;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return c.brand + "-" + (h >>> 0).toString(36);
}
// Kupon kodu paylaşılmaz (19 Aralık 2026): kodlu ve "kupon" türündeki kampanyalar sayfalara girmez
const live = W.CAMPAIGNS.filter(c => BRANDS[c.brand] && !c.code && c.type !== "kupon" && (c.son ? Date.parse(c.son) > Date.now() : !c.end || c.end >= today)).map(c => Object.assign({}, c, { key: keyOf(c), b: BRANDS[c.brand] }));
const started = c => !c.start || c.start <= today;
const when = c => !started(c) ? fDay(c.start) + " tarihinde başlıyor" : c.end ? "son gün " + fDay(c.son ? new Date(Date.parse(c.son) + 3 * 3600e3).toISOString().slice(0, 10) : c.end) : "bitiş tarihi açıklanmamış";
const adetK = n => n ? " (" + n + " kampanya)" : "";   // kampanyası olmayana "0 kampanya" yazılmaz
const byBrand = {}; live.forEach(c => (byBrand[c.brand] = byBrand[c.brand] || []).push(c));
const brandIds = Object.keys(BRANDS).sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
// Mağaza sayısı tek kaynaktan: data/products.js → window.MAGAZALAR (ürünü olan mağazalar; uygulama da aynısını okur)
const nStores = (W.MAGAZALAR || []).filter(k => BRANDS[k]).length || new Set(DEALS.map(x => x.s)).size, nLive = live.length;
const deals = DEALS.filter(x => BRANDS[x.s] && x.old > x.now && x.u).map(x => Object.assign({ pct: Math.round((1 - x.now / x.old) * 100) }, x)).sort((a, b) => b.pct - a.pct);

// Ürün markasının adresteki adı: assets/app.js içindeki bslug ile aynı olmalı
const TRMAP = { "ı":"i","ş":"s","ğ":"g","ü":"u","ö":"o","ç":"c","â":"a","î":"i","û":"u" };
const norm = s => String(s).toLocaleLowerCase("tr-TR").replace(/[ışğüöçâîû]/g, ch => TRMAP[ch]).replace(/['’`]/g, "");
const bslug = s => norm(s).replace(/&/g, " ve ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const GEN = { kadin: "Kadın", erkek: "Erkek", cocuk: "Çocuk" };
const low = s => s.toLocaleLowerCase("tr-TR");
// Ürün markaları: aynı markanın farklı yazımları (PUMA / Puma) tek adda toplanır, en sık yazım gösterilir
const PB = {};
deals.forEach(x => { const k = bslug(x.b); if (!k) return; const e = PB[k] || (PB[k] = { k, names: {}, list: [] }); e.names[x.b] = (e.names[x.b] || 0) + 1; e.list.push(x); });
Object.values(PB).forEach(e => { e.name = Object.keys(e.names).sort((a, b) => e.names[b] - e.names[a] || (a === a.toUpperCase()) - (b === b.toUpperCase()))[0]; });
const pbIds = Object.keys(PB).sort((a, b) => PB[b].list.length - PB[a].list.length || PB[a].name.localeCompare(PB[b].name, "tr"));
// Ürün satırı ve özet: fiyatlar ürün dosyasındaki son okumadan
const dLine = x => '<li><a href="' + esc(x.aff || x.u) + '" rel="sponsored nofollow noopener">' + esc(x.b) + " " + esc(x.n) + "</a>: " + tl(x.now) + " (önceki fiyat " + tl(x.old) + ", %" + x.pct + " indirim, " + esc(BRANDS[x.s].name) + ")</li>";
const storesOf = l => [...new Set(l.map(x => BRANDS[x.s].name))];
const joinTr = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " ve " + a[a.length - 1];
const summ = l => { const mx = Math.max(...l.map(x => x.pct)), mn = Math.min(...l.map(x => x.now)); return { mx, mn, st: storesOf(l) }; };
const itemLd = (name, url, l) => ({ "@context": "https://schema.org", "@type": "ItemList", name, url: ORIGIN + url, numberOfItems: l.length,
  itemListElement: l.slice(0, 30).map((x, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Product", name: x.b + " " + x.n, brand: { "@type": "Brand", name: x.b }, ...(x.img ? { image: x.img } : {}),
    offers: { "@type": "Offer", price: x.now, priceCurrency: "TRY", availability: "https://schema.org/InStock", url: x.u, seller: { "@type": "Organization", name: BRANDS[x.s].name } } } })) });
const updated = fDay((W.PRODUCTS_SEEN_AT || W.PRODUCTS_UPDATED || today).slice(0, 10));

const cLine = c => "<li><a href=\"/marka/" + c.brand + "\">" + esc(c.b.name) + "</a>: " + esc(c.title) + (c.code ? " Kod: <b>" + esc(c.code) + "</b>." : "") + " (" + esc(when(c)) + ")</li>";
const ul = (items, max) => items.length ? "<ul>" + items.slice(0, max || 400).join("") + "</ul>" : "<p>Şu anda listelenecek kayıt yok.</p>";
/* Yasal kimlik (6563 sayılı Kanun m.3, KVKK m.10): SITE.satici doluysa İletişim sayfasına ve gizlilik.html'e yazılır */
const SAT = W.SITE.satici || {}, saticiHtml = [SAT.ad || W.SITE.name, SAT.adres, SAT.tel, SAT.vergi && "Vergi no: " + SAT.vergi, SAT.mersis && "MERSİS: " + SAT.mersis, SAT.kep && "KEP: " + SAT.kep, W.SITE.email].filter(Boolean).map(esc).join("<br>");
{ const f = path.join(ROOT, "gizlilik.html"), g = fs.readFileSync(f, "utf8"), y = g.replace(/<!--satici-->[\s\S]*?<!--\/satici-->/, () => "<!--satici-->" + saticiHtml + "<!--/satici-->"); if (y !== g) fs.writeFileSync(f, y); }
// "3D gör" açıksa (SITE.ucBoyut.acik) gizlilik.html'e paragrafı yazılır, kapanınca kalkar; metin assets/app.js'tekiyle aynı
{ const f = path.join(ROOT, "gizlilik.html"), g = fs.readFileSync(f, "utf8"), m = (W.SITE.ucBoyut || {}).acik ? "<h2>3D görünüm</h2>\n<p>3D modeller Google'ın sunucusundan yüklenir; bu sırada Google IP adresini görür, kimliğin ve tercihlerin gönderilmez.</p>" : "", y = g.replace(/<!--uc-->[\s\S]*?<!--\/uc-->/, () => "<!--uc-->" + m + "<!--/uc-->"); if (y !== g) fs.writeFileSync(f, y); }
const NAV = '<p><a href="/">Ana sayfa</a> · <a href="/kategoriler">Kategoriler</a> · <a href="/markalar">Markalar</a> · <a href="/magazalar">Mağazalar</a> · <a href="/dipbu">Dipbu\'da buldum</a> · <a href="/hakkinda">Hakkımızda</a></p>';
const crumbsLd = list => ({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: list.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x[0], item: ORIGIN + x[1] })) });

// Ürünü olmayan kategori (Tesettür) listelerde ve site haritasında yer almaz; ürün gelince ilk yenilemede kendiliğinden döner. Adresi açılmaya devam eder.
// Sayım katalog dizininden (indirimi olmayan ürün de sayılır: Banyo); dizin bu bilgisayarda yoksa yayındaki site haritasının kararı korunur.
const KATVAR = (() => { try { const w = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data", "katalog", "index.js"), "utf8"))(w); const m = Object.values(w.KATINDEX.m); return m.length ? k => m.some(o => o[k] > 0) : null; } catch (e) { return null; } })() ||
  (() => { let h = ""; try { h = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8"); } catch (e) {} return k => !h || h.includes("/urun/" + k + "</loc>"); })();
const DOLU = PRODUCTS.filter(p => deals.some(x => x.p === p.k) || KATVAR(p.k));

/* ---------- sayfalar ---------- */
const pages = [];
const add = p => pages.push(p);
const HOME_T = "Giyim, ayakkabı ve takı indirimleri tek yerde";
const HOME_BASLIK = "Dipbu: giyim, ayakkabı ve takı indirimleri tek yerde";   // ana sayfanın <title>'ı: marka adı başta (Google'da "dipbu" araması). index.html ve assets/app.js'te aynı metin
// Google'ın markayı tanıması için: site adı ve Dipbu'nun kendi hesapları (assets/app.js alt bilgisindeki bağlantılarla aynı liste)
const HESAPLAR = ["https://www.instagram.com/dipbu.app/", "https://www.tiktok.com/@dipbu.app", "https://x.com/dipbuapp", "https://www.facebook.com/profile.php?id=61597221013801"];
const HOME_D = deals.length.toLocaleString("tr-TR") + " indirimli ürün, " + nStores + " mağaza: güncel fiyat, stoktaki bedenler ve mağazanın sepet fiyatı. Beğendiğini sepetine ekle, ödemeyi mağazanın kendi sitesinde yap.";

add({ url: "/", file: "index.html", title: HOME_T, desc: HOME_D, index: true, prio: "1.0",
  ld: [{ "@context": "https://schema.org", "@type": "WebSite", name: "Dipbu", alternateName: "dipbu.app", url: ORIGIN + "/", inLanguage: "tr" },
    { "@context": "https://schema.org", "@type": "Organization", name: "Dipbu", url: ORIGIN + "/", logo: ORIGIN + "/assets/icon-512.png", sameAs: HESAPLAR }],
  body: "<h1>" + HOME_BASLIK + "</h1><p>" + esc(HOME_D) + "</p>" + NAV +
    "<h2>Mağazalar</h2>" + ul(brandIds.map(k => '<li><a href="/marka/' + k + '">' + esc(BRANDS[k].name) + " indirimleri</a>" + adetK((byBrand[k] || []).length) + "</li>")) +
    "<h2>Kategoriler</h2>" + ul(DOLU.map(p => '<li><a href="/urun/' + p.k + '">' + esc(p.name) + " indirimleri</a></li>")) +
    "<h2>Markalar</h2>" + ul(pbIds.filter(k => PB[k].list.length >= 3).slice(0, 40).map(k => '<li><a href="/indirim/' + k + '">' + esc(PB[k].name) + " indirimleri</a></li>")) });

add({ url: "/kategoriler", title: "Kategoriler", index: true, prio: "0.8",
  desc: "Mont, bot, triko, takı, parfüm ve diğer " + DOLU.length + " ürün kategorisinde hangi mağazada indirim olduğunu gör.",
  body: "<h1>Kategoriler</h1>" + NAV + PGROUPS.map(g => "<h2>" + esc(g.name) + "</h2>" + ul(DOLU.filter(p => p.g === g.k).map(p =>
    '<li><a href="/urun/' + p.k + '">' + esc(p.name) + " indirimleri</a>" + adetK(live.filter(c => (c.prod || []).includes(p.k)).length) + "</li>"))).join("") });

{ // Dipbu Home: ev ürünleri bölümü
  const evK = PRODUCTS.filter(p => p.g === "ev"), evM = brandIds.filter(k => BRANDS[k].kind === "ev");
  if (evK.length && evM.length) add({ url: "/ev", title: "Dipbu Home: nevresim, havlu, sofra ve dekorasyonda indirimler", index: true, prio: "0.8",
    desc: joinTr(evM.map(k => BRANDS[k].name)) + " ev ürünleri tek listede: nevresim takımı, havlu, yemek takımı, mutfak ve dekorasyon. Güncel fiyat ve stoktaki ölçüler.",
    body: "<h1>Dipbu Home</h1><p>" + esc(joinTr(evM.map(k => BRANDS[k].name))) + " sitelerindeki ev ürünleri tek listede. Fiyat ve stok mağazanın ürün listesinden alınır; ürünü mağaza satar ve gönderir.</p>" + NAV +
      "<h2>Kategoriler</h2>" + ul(evK.map(p => '<li><a href="/urun/' + p.k + '">' + esc(p.name) + " indirimleri</a></li>")) +
      "<h2>Mağazalar</h2>" + ul(evM.map(k => '<li><a href="/marka/' + k + '">' + esc(BRANDS[k].name) + "</a></li>")) });
}
add({ url: "/ai", title: "Dipbu AI: kombin kur, ürün sor", index: true, prio: "0.7",
  desc: "Ne aradığını yaz; Dipbu AI kimin için olduğunu ve bütçeni sorup " + nStores + " mağazanın ürünlerinden kombin kursun. Parçayı değiştir, kilitle, saat ya da çanta ekle. Fotoğraftan kombin de bulur.",
  body: "<h1>Dipbu AI</h1><p>Ne aradığını yaz (ör. sade bir mezuniyet kombini). Gerekirse kimin için olduğunu ve bütçeni sorar, ürünleri Dipbu'daki mağazaların güncel listelerinden seçip kombin kurar. Parçaları tek tek değiştirebilir, kilitleyebilir, saat, şapka ya da çanta ekleyebilirsin. Beğendiğin bir kombinin fotoğrafını yüklersen parçalarını numaralayıp mağazalarımızda arar.</p>" + NAV });
add({ url: "/magazalar", title: "Mağazalar", index: true, prio: "0.8",
  desc: nStores + " mağazanın güncel indirim ve kart kampanyaları. Mağazanı seç, geçerli kampanyaları ve bitiş tarihlerini gör.",
  body: "<h1>Mağazalar</h1>" + NAV + ul(brandIds.map(k => '<li><a href="/marka/' + k + '">' + esc(BRANDS[k].name) + "</a>" + adetK((byBrand[k] || []).length) + "</li>")) });



add({ url: "/dipbu", title: "Dipbu'da buldum: en yüksek indirimli ürünler", index: true, prio: "0.9",
  desc: nStores + " mağazanın indirim sayfalarından seçilmiş " + deals.length + " ürün. En yüksek indirim en üstte; ürün mağazanın kendi sitesinde açılır.",
  body: "<h1>Dipbu'da buldum</h1><p>Mağazaların kendi indirim sayfalarından seçilmiş, en yüksek indirimli ürünler. Fiyatlar " + fDay(W.PRODUCTS_UPDATED || today) + " tarihinde mağaza sitesinde görüldü.</p>" + NAV +
    ul(deals.map(x => '<li><a href="' + esc(x.u) + '" rel="nofollow noopener">' + esc(x.b) + " " + esc(x.n) + "</a>: " + tl(x.now) + " (önceki fiyat " + tl(x.old) + ", %" + x.pct + " indirim)</li>")) });

// "Mağaza kampanyaları ve kuponları" bölümü (/kampanyalar, /takvim) kaldırıldı (19 Aralık 2026); eski adresler uygulamada mağazalara gider

const MIN_BRAND = 3, MIN_SUB = 4;
PRODUCTS.forEach(p => {
  const list = live.filter(c => (c.prod || []).includes(p.k));
  const dl = deals.filter(x => x.p === p.k);
  if (dl.length) {
    const subs = Object.keys(GEN).map(g => [g, dl.filter(x => (x.g || []).includes(g))]).filter(a => a[1].length >= MIN_SUB);
    const brs = pbIds.map(k => [k, dl.filter(x => bslug(x.b) === k)]).filter(a => a[1].length >= MIN_SUB);
    const S = summ(dl);
    add({ url: "/urun/" + p.k, title: p.name + " indirimleri: " + dl.length + " ürün, en fazla %" + S.mx + " indirim", index: true, prio: "0.9",
      desc: joinTr(S.st.slice(0, 4)) + (S.st.length > 4 ? " ve diğer mağazalarda" : "") + " indirimdeki " + dl.length + " " + low(p.name) + " ürünü tek listede. En düşük fiyat " + tl(S.mn) + ", en fazla %" + S.mx + " indirim. " + updated + " güncel fiyatlar.",
      ld: [crumbsLd([["Dipbu", "/"], ["Kategoriler", "/kategoriler"], [p.name, "/urun/" + p.k]]), itemLd(p.name + " indirimleri", "/urun/" + p.k, dl)],
      body: "<h1>" + esc(p.name) + " indirimleri</h1><p>" + esc(joinTr(S.st)) + " sitelerinde en az %30 indirimli " + dl.length + " " + esc(low(p.name)) + " ürünü. Fiyatlar " + updated + " tarihinde mağazaların ürün listelerinden alındı.</p>" + NAV +
        (subs.length ? "<h2>Kime</h2>" + ul(subs.map(([g, l]) => '<li><a href="/urun/' + p.k + "/" + g + '">' + GEN[g] + " " + esc(low(p.name)) + " indirimleri</a> (" + l.length + " ürün)</li>")) : "") +
        (brs.length ? "<h2>Markalar</h2>" + ul(brs.map(([k, l]) => '<li><a href="/indirim/' + k + "/" + p.k + '">' + esc(PB[k].name) + " " + esc(low(p.name)) + "</a> (" + l.length + " ürün)</li>")) : "") +
        "<h2>En yüksek indirimler</h2>" + ul(dl.map(dLine), 60) + (list.length ? "<h2>Kampanyalar</h2>" + ul(list.map(cLine)) : "") });
    subs.forEach(([g, l]) => { const T = GEN[g] + " " + low(p.name), S2 = summ(l);
      add({ url: "/urun/" + p.k + "/" + g, title: T + " indirimleri: " + l.length + " ürün, en fazla %" + S2.mx + " indirim", index: true, prio: "0.8",
        desc: T + " indirimleri: " + joinTr(S2.st.slice(0, 4)) + " sitelerinde " + l.length + " ürün, en düşük fiyat " + tl(S2.mn) + ". " + updated + " güncel fiyatlar.",
        ld: [crumbsLd([["Dipbu", "/"], [p.name, "/urun/" + p.k], [T, "/urun/" + p.k + "/" + g]]), itemLd(T + " indirimleri", "/urun/" + p.k + "/" + g, l)],
        body: "<h1>" + esc(T) + " indirimleri</h1><p>" + esc(joinTr(S2.st)) + " sitelerinde en az %30 indirimli " + l.length + " ürün. Fiyatlar " + updated + " tarihinde alındı.</p>" + NAV +
          '<p><a href="/urun/' + p.k + '">Tüm ' + esc(low(p.name)) + " indirimleri</a></p>" + ul(l.map(dLine), 80) }); });
    return;
  }
  const stores = new Set(list.map(c => c.brand)).size;
  add({ url: "/urun/" + p.k, title: p.name + " indirimleri", index: DOLU.includes(p), prio: "0.8",
    desc: list.length ? p.name + " için bugün " + stores + " mağazada " + list.length + " kampanya var. Bitiş tarihlerini karşılaştır." : p.name + " indirimleri: mağazaların güncel fiyatlarını tek listede karşılaştır.",
    ld: [crumbsLd([["Dipbu", "/"], ["Kategoriler", "/kategoriler"], [p.name, "/urun/" + p.k]])],
    body: "<h1>" + esc(p.name) + " indirimleri</h1>" + NAV + ul(list.map(cLine)) +
      (deals.some(x => x.p === p.k) ? "<h2>Dipbu'da buldum</h2>" + ul(deals.filter(x => x.p === p.k).map(x => '<li><a href="' + esc(x.u) + '" rel="nofollow noopener">' + esc(x.b) + " " + esc(x.n) + "</a>: " + tl(x.now) + " (önceki fiyat " + tl(x.old) + ")</li>")) : "") });
});

brandIds.forEach(k => {
  const b = BRANDS[k], list = (byBrand[k] || []).slice().sort((a, c) => (c.pct || 0) - (a.pct || 0));
  const codes = list.filter(c => c.code).length;
  add({ url: "/marka/" + k, title: b.name + " indirimleri" + (list.length ? " ve kampanyaları" : ""), index: true, prio: "0.8",
    desc: b.name + (list.length ? " için bugün geçerli " + list.length + " kampanya ve bitiş tarihleri. " : " ") + (list.length ? "İndirimli" : "indirimli") + " ürünler, güncel fiyatlar ve stoktaki bedenler.",
    ld: [crumbsLd([["Dipbu", "/"], ["Mağazalar", "/magazalar"], [b.name, "/marka/" + k]])],
    body: "<h1>" + esc(b.name) + " indirimleri" + (list.length ? " ve kampanyaları" : "") + "</h1>" + NAV + (list.length ? ul : () => "")(list.map(c => "<li>" + esc(c.title) + (c.code ? " Kod: <b>" + esc(c.code) + "</b>." : "") + " (" + esc(when(c)) + ")</li>")) +
      '<p>Mağazanın sitesi: <a href="' + esc(b.url) + '" rel="nofollow noopener">' + esc(b.url.replace(/^https?:\/\/(www\.)?/, "")) + "</a></p>" });
});

const pbShown = pbIds.filter(k => PB[k].list.length >= MIN_BRAND);
add({ url: "/markalar", title: "Markalar: indirimdeki ürünler marka marka", index: true, prio: "0.8",
  desc: pbShown.length + " markanın indirimli ürünleri: " + pbShown.slice(0, 8).map(k => PB[k].name).join(", ") + " ve diğerleri. Marka seç, mağazalardaki indirimli ürünleri tek listede gör.",
  body: "<h1>Markalar</h1><p>Mağazalarda indirimde olan ürünlerin markaları. Bir markaya dokun; o markanın farklı mağazalardaki indirimli ürünleri tek listede.</p>" + NAV +
    ul(pbShown.map(k => '<li><a href="/indirim/' + k + '">' + esc(PB[k].name) + " indirimleri</a> (" + PB[k].list.length + " ürün)</li>")) });
pbShown.forEach(k => {
  const e = PB[k], l = e.list, S = summ(l);
  const cats = Object.entries(l.reduce((m, x) => (m[x.p] = (m[x.p] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
  add({ url: "/indirim/" + k, title: e.name + " indirimleri: " + l.length + " ürün, en fazla %" + S.mx + " indirim", index: true, prio: "0.9",
    desc: e.name + " indirimleri tek listede: " + joinTr(S.st.slice(0, 4)) + " sitelerinde " + l.length + " ürün, en düşük fiyat " + tl(S.mn) + ", en fazla %" + S.mx + " indirim. " + updated + " güncel fiyatlar.",
    ld: [crumbsLd([["Dipbu", "/"], ["Markalar", "/markalar"], [e.name, "/indirim/" + k]]), itemLd(e.name + " indirimleri", "/indirim/" + k, l)],
    body: "<h1>" + esc(e.name) + " indirimleri</h1><p>" + esc(joinTr(S.st)) + " sitelerinde en az %30 indirimli " + l.length + " " + esc(e.name) + " ürünü. Fiyatlar " + updated + " tarihinde mağazaların ürün listelerinden alındı.</p>" + NAV +
      "<h2>Kategoriler</h2>" + ul(cats.map(([c, n]) => n >= MIN_SUB ? '<li><a href="/indirim/' + k + "/" + c + '">' + esc(e.name) + " " + esc(low(PMAP[c].name)) + "</a> (" + n + " ürün)</li>" : "<li>" + esc(PMAP[c].name) + " (" + n + " ürün)</li>")) +
      "<h2>En yüksek indirimler</h2>" + ul(l.map(dLine), 80) });
  cats.filter(c => c[1] >= MIN_SUB).forEach(([c]) => { const l2 = l.filter(x => x.p === c), S2 = summ(l2), T = e.name + " " + low(PMAP[c].name);
    add({ url: "/indirim/" + k + "/" + c, title: T + " indirimleri: " + l2.length + " ürün, en fazla %" + S2.mx + " indirim", index: true, prio: "0.8",
      desc: T + " indirimleri: " + joinTr(S2.st.slice(0, 4)) + " sitelerinde " + l2.length + " ürün, en düşük fiyat " + tl(S2.mn) + ". " + updated + " güncel fiyatlar.",
      ld: [crumbsLd([["Dipbu", "/"], [e.name, "/indirim/" + k], [T, "/indirim/" + k + "/" + c]]), itemLd(T + " indirimleri", "/indirim/" + k + "/" + c, l2)],
      body: "<h1>" + esc(T) + " indirimleri</h1><p>" + esc(joinTr(S2.st)) + " sitelerinde en az %30 indirimli " + l2.length + " ürün. Fiyatlar " + updated + " tarihinde alındı.</p>" + NAV +
        '<p><a href="/indirim/' + k + '">Tüm ' + esc(e.name) + ' indirimleri</a> · <a href="/urun/' + c + '">Tüm ' + esc(low(PMAP[c].name)) + " indirimleri</a></p>" + ul(l2.map(dLine), 80) }); });
});

// Tek tek kampanyalar: paylaşılan bağlantılar açılsın diye üretilir; kısa ömürlü oldukları için arama motoruna kapalıdır
live.forEach(c => add({ url: "/kampanya/" + c.key, title: c.b.name + ": " + c.badge, index: false,
  desc: c.b.name + ": " + c.title + " (" + when(c) + ").",
  body: "<h1>" + esc(c.b.name) + ": " + esc(c.title) + "</h1><p>" + esc(when(c)) + (c.code ? ". Kod: <b>" + esc(c.code) + "</b>" : "") + '.</p><p><a href="/marka/' + c.brand + '">' + esc(c.b.name) + " kampanyalarının tümü</a></p>" + NAV }));

TACTICS.forEach(t => add({ url: "/taktik/" + t.id, title: "Akıllı alışveriş", index: false, desc: HOME_D, body: "<h1>" + esc(t.title) + "</h1>" + NAV }));

add({ url: "/hakkinda", title: "Hakkımızda", index: true, prio: "0.3", desc: "Dipbu nedir, veriler nereden gelir, nasıl para kazanır: mağaza kampanyalarını tek yerde toplayan bağımsız rehber.",
  body: "<h1>Hakkımızda</h1><p>Dipbu; giyim, ayakkabı, iç giyim, spor, takı ve kozmetik mağazalarının güncel kampanyalarını tek yerde toplayan bağımsız bir rehberdir. Ürün satmaz; bağlantılar mağazanın kendi sitesine götürür.</p><p>Marka adları ve logoları sahiplerine aittir; Dipbu listelenen markalarla resmi bir bağa sahip değildir. Ürün fotoğrafları yalnızca mağazanın izin verdiği durumlarda gösterilir. Bazı bağlantılar satış ortaklığı bağlantısı olabilir; ödediğin fiyat değişmez.</p>" + NAV });
add({ url: "/iletisim", title: "İletişim", index: true, prio: "0.2", desc: "Dipbu iletişim bilgileri.", body: "<h1>İletişim</h1><p>" + saticiHtml + "</p>" + NAV });
add({ url: "/kosullar", title: "Kullanım koşulları", index: true, prio: "0.2", desc: "Dipbu kullanım koşulları: kampanya bilgileri bilgilendirme amaçlıdır; fiyat, stok ve koşullarda son söz mağazanındır.",
  body: "<h1>Kullanım koşulları</h1><p>Dipbu'daki kampanya bilgileri bilgilendirme amaçlıdır. Kampanyaların süresi, kapsamı, fiyatları ve stokları mağazalar tarafından belirlenir ve değişebilir.</p>" + NAV });
[["/sepet", "Sepetim"], ["/taktikler", "Günün en akıllı alışverişi"], ["/sana-ozel", "Sana özel"], ["/favoriler", "Favoriler"], ["/ara", "Ara"], ["/profil", "Profilim"], ["/gorseller", "Görsellerim"], ["/izinler", "İzinlerim"], ["/bildirimler", "Bildirimler"], ["/kaydir", "Sırayla keşfet"], ["/kombin", "Fotoğraftan kombin"], ["/kisi/yeni", "Beden profili"], ["/hosgeldin", HOME_T], ["/gunun-kombini/kadin", "Günün kombini"], ["/gunun-kombini/erkek", "Günün kombini"], ["/k", "Paylaştıklarımız"]]
  .forEach(([url, title]) => add({ url, title, index: false, desc: HOME_D, body: "<h1>" + esc(title) + "</h1>" + NAV }));

/* ---------- yazım ---------- */
const tplPath = path.join(ROOT, "index.html");
let tpl = fs.readFileSync(tplPath, "utf8");
const between = (s, a, b, v) => { const i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < i) throw new Error("index.html içinde işaret yok: " + a); return s.slice(0, i + a.length) + v + s.slice(j); };
const setTag = (s, re, v) => { if (!re.test(s)) throw new Error("index.html içinde bulunamadı: " + re); return s.replace(re, v); };
const ldTags = p => (p.ld || []).map(x => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, "\\u003c") + "</script>").join("");
const seoBlock = p => '<div class="seo">' + p.body + "</div>";

// 1) Ana sayfa: yalnızca özet içerik, açıklama ve yapısal veri yenilenir (adresler # ile kalır; uygulama paketi de bu dosyayı kullanır)
const home = pages[0];
tpl = between(tpl, "<!--seo-->", "<!--/seo-->", seoBlock(home));
tpl = between(tpl, "<!--ld-->", "<!--/ld-->", ldTags(home));
tpl = setTag(tpl, /<title>[^<]*<\/title>/, "<title>" + esc(HOME_BASLIK) + "</title>");
tpl = setTag(tpl, /<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(home.desc) + '">');
fs.writeFileSync(tplPath, tpl);

// 2) Diğer sayfalar
["marka", "urun", "kampanya", "taktik", "indirim"].forEach(d => fs.rmSync(path.join(ROOT, d), { recursive: true, force: true }));
function pageHtml(p, is404) {
  let h = tpl;
  const full = p.title + " · Dipbu";
  /* Kök sayfada da <base href="/"> var: uygulama içinde /marka/hotic gibi bir adrese geçilince sonradan yüklenen
     dosyalar (katalog parçaları, ürün ayrıntısı) /marka/data/... diye aranıp bulunamıyordu. Alt sayfaya ikinci kez eklenmez. */
  h = h.replace(/\n?\s*<base href="\/">/, "").replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n  <base href="/">' + (p.index ? "" : '\n  <meta name="robots" content="noindex,follow">'));
  h = setTag(h, /<title>[^<]*<\/title>/, "<title>" + esc(full) + "</title>");
  h = setTag(h, /<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(p.desc) + '">');
  h = setTag(h, /\s*<link rel="canonical" href="[^"]*">/, is404 ? "" : '\n  <link rel="canonical" href="' + ORIGIN + p.url + '">');
  h = setTag(h, /<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + ORIGIN + (is404 ? "/" : p.url) + '">');
  h = setTag(h, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(full) + '">');
  h = setTag(h, /<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(p.desc) + '">');
  h = between(h, "<!--seo-->", "<!--/seo-->", seoBlock(p));
  h = between(h, "<!--ld-->", "<!--/ld-->", ldTags(p));
  return h.replace(/href="#\//g, 'href="/');
}
let n = 0;
pages.slice(1).forEach(p => {
  const f = path.join(ROOT, p.url.slice(1) + ".html");
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, pageHtml(p)); n++;
});
fs.writeFileSync(path.join(ROOT, "404.html"), pageHtml({ url: "/", title: "Sayfa bulunamadı", index: false, desc: HOME_D,
  body: "<h1>Sayfa bulunamadı</h1><p>Aradığın sayfa kaldırılmış ya da kampanya bitmiş olabilir.</p>" + NAV }, true));

// 2b) Mağazaya yönlendirme sayfası (dipbu.app/git?u=…): sitedeki mağaza bağlantıları uzun ortaklık bağlantısını göstermez,
// buradan geçer. Yalnızca mağazaların ve ortaklık ağının alan adlarına yönlendirir (assets/app.js içindeki DIS_ALAN ile aynı liste).
const DIS_ALAN = (() => { const a = new Set(["reklm.com", "tradedoubler.com"]); Object.values(BRANDS).forEach(b => [b.url, b.aff, b.sale].forEach(u => { try { if (u) a.add(new URL(u).hostname.replace(/^www\./, "")); } catch (e) {} })); return [...a].sort(); })();
fs.writeFileSync(path.join(ROOT, "git.html"), '<!DOCTYPE html>\n<html lang="tr">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
  '<meta name="robots" content="noindex,nofollow">\n<title>Mağazaya gidiliyor · Dipbu</title>\n<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">\n' +
  '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1d1d1f;background:#fff}p{margin:0;padding:24px;text-align:center}a{color:inherit}</style>\n</head>\n<body>\n' +
  '<p id="m">Mağazaya gidiliyor…</p>\n<noscript><p>Mağazaya gitmek için JavaScript gerekiyor. <a href="/">Dipbu\'ya dön</a></p></noscript>\n<script>\n(function () {\n' +
  "  var A = " + JSON.stringify(DIS_ALAN) + ";\n" +
  '  var q = new URLSearchParams(location.search).get("u") || "", u = "", ok = false;\n' +
  '  try { u = decodeURIComponent(escape(atob(q.replace(/-/g, "+").replace(/_/g, "/")))); } catch (e) {}\n' +
  '  try { var h = new URL(u); ok = h.protocol === "https:" && A.some(function (d) { return h.hostname === d || h.hostname.slice(-d.length - 1) === "." + d; }); } catch (e) {}\n' +
  '  if (ok) location.replace(u);\n' +
  '  else document.getElementById("m").innerHTML = "Bu bağlantı açılamadı. <a href=\\"/\\">Dipbu\'ya dön</a>";\n' +
  "})();\n</script>\n</body>\n</html>\n");

// 3) Site haritası: yalnızca arama motoruna açık sayfalar
const lastmod = W.DATA_UPDATED || today;
const urls = pages.filter(p => p.index).map(p => "  <url><loc>" + ORIGIN + p.url + "</loc><lastmod>" + lastmod + "</lastmod><changefreq>daily</changefreq><priority>" + (p.prio || "0.5") + "</priority></url>");
urls.push("  <url><loc>" + ORIGIN + "/gizlilik.html</loc></url>", "  <url><loc>" + ORIGIN + "/hesap-silme.html</loc></url>", "  <url><loc>" + ORIGIN + "/destek.html</loc></url>");
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join("\n") + "\n</urlset>\n");

console.log(n + " sayfa yazıldı (" + pages.filter(p => p.index).length + " arama motoruna açık), sitemap.xml: " + urls.length + " adres");
