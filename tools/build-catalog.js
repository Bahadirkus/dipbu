#!/usr/bin/env node
/* Dipbu katalog üretici
   Mağazaların stoktaki BÜTÜN ürünlerini (indirimli olsun olmasın) kategori kategori dosyalara yazar:
       node tools/build-catalog.js <ham-klasör>
   Çıktı: data/katalog/<mağaza>-<kategori>.js (+ büyük kategorilerde -2, -3 … parçaları)
          data/katalog/index.js (hangi mağazada hangi kategoride kaç ürün var ve kaç parçaya bölündüğü)
   Parçalar ucuzdan pahalıya sıralıdır: ilk parça o kategorinin en ucuz PARCA ürünüdür. Site "daha fazla göster"
   denince ya da sıralama/süzgeç gerektirince sonraki parçaları yükler; böylece hiçbir ürün listeden düşmez.
   Site bu dosyaları yalnızca gerektiğinde (mağaza sayfası, kategori sayfası, sepete ek ürün) yükler.
   Dipbu sekmesi bu dosyaları kullanmaz: orada yalnızca ölçümle doğrulanmış dip fiyatlar vardır. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), RAW = process.argv[2];
if (!RAW || !fs.existsSync(RAW)) { console.error("Kullanım: node tools/build-catalog.js <ham-klasör>"); process.exit(1); }
global.window = {};
require(path.join(ROOT, "data", "campaigns.js"));
const W = global.window, BRANDS = W.BRANDS, IMG_OK = W.IMG_OK || {};
const DIR = path.join(ROOT, "data", "katalog");
const ist = iso => new Date(new Date(iso).getTime() + 3 * 3600e3).toISOString().slice(0, 16);

const { giydirFoto } = require("./giydir-yok");
const { genderOf } = require("./feed/sinif");   // kimin için: okuma hattıyla aynı kural
const GK = { kadin: "k", erkek: "e", cocuk: "c" };
/* Çocuk ürününde kız (q) ve erkek (r) ayrı harfle yazılır: "cq", "cr", ikisi de "cqr"; yalnız "c" ise bilinmiyor. "k" ve "e" kullanılmaz:
   telefondaki eski paketler onları yetişkin kadın ve erkek okur, tanımadıkları q ve r harfini ise atlar. */
const cocukHarf = (g, kc) => g.includes("cocuk") ? (/k/.test(kc || "") ? "q" : "") + (/e/.test(kc || "") ? "r" : "") : "";
const ortakBas = (list) => { if (list.length < 2) return ""; let b = list[0]; list.forEach(u => { while (b && !u.startsWith(b)) b = b.slice(0, -1); }); return b.slice(0, b.lastIndexOf("/") + 1); };

fs.mkdirSync(DIR, { recursive: true });
const PARCA = +(process.env.KATALOG_PARCA || 1500);   // bir dosyadaki en çok ürün
const index = {}, parca = {}, zaman = {}, tekil = {}, rnSay = {};
// Model kimliği → renk dosyası parçası (assets/app.js renkParca ile AYNI hesap)
const renkParca = (md, N) => { let h = 0; for (let i = 0; i < md.length; i++) h = (Math.imul(h, 31) + md.charCodeAt(i)) >>> 0; return h % N; };   // tekil: renkleri tek sayılınca kaç model (yalnızca farklıysa)
let toplam = 0, dosya = 0, bayt = 0, ekBayt = 0;
const GZ = {}; let gzSay = 0;   // daha ucuzu başka mağazada olan ürünler (gizli.js)
const ekSay = {};   // mağaza → ek dosyası parça sayısı
const { descOf, fabOf, kumasAyikla } = require("./aciklama");
/* Kategori fotoğrafı (ki): kategori kısa yollarında (Dipbu Home, Kategoriler) dip listesinde ürünü olmayan kategoriye de fotoğraf.
   O kategoride en çok fotoğraflı ürünü olan mağazanın, fiyat sırasında %40'taki ürünü (en ucuz uç çoğu zaman aksesuar/yedek parça). */
const kGorsel = {};
// Marka adı tek biçim (tools/marka.js): "PUMA" / "Puma" gibi yazımlar bütün mağazalarda aynı ada çevrilir
const MARKA = require("./marka").markaAdi(require("./marka").hamSayac(RAW), BRANDS).ad;
// Ürün adında Türkçe harf dönüşümünün bozduğu Latin sözcükler ("Nıke Aır" → "Nike Air"; tools/ad.js)
const AD = require("./ad").adDuzeltici(require("./ad").hamAdlar(RAW));

fs.readdirSync(RAW).filter(f => f.endsWith(".katalog.json")).forEach(f => {
  const d = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")), s = d.store;
  if (!BRANDS[s]) { console.error("Bilinmeyen mağaza: " + s); return; }
  const kat = {};
  d.rows.forEach(r => {
    if (!(r.now > 0) || !r.u || !r.n || !r.p) return;
    // Katalogda cinsiyeti anlaşılmayan ürün de kalır (ör. saat): hiçbir şey uydurulmaz, cinsiyet alanı boş geçilir
    const g = genderOf((r.gr || "") + " " + (r.seg || ""), r.n, /^ev/.test(r.p) ? "" : s) || [];
    (kat[r.p] = kat[r.p] || []).push({
      n: AD(String(r.n).replace(/\s+/g, " ").trim()), now: r.now, old: r.old > r.now ? r.old : 0,
      u: r.u, img: IMG_OK[s] && r.img ? giydirFoto(s, r.p, r.img) : "", g: g.map(x => GK[x]).join("") + cocukHarf(g, r.kc),
      sz: r.sz || [], aff: r.aff || "", br: r.br && r.br.length < 30 ? MARKA(r.br) : "", rk: r.rk || "", md: r.md || "", et: r.et > r.now ? r.et : 0,
      ims: r.md && IMG_OK[s] ? (r.ims || []).filter(v => v && v !== r.img).slice(0, 7) : [],   // renk dosyası için: o rengin diğer fotoğrafları
      yd: r.yd ? 1 : 0, ds: r.ds || "", fb: r.fb || "", ek: IMG_OK[s] ? (r.ims || []).filter(v => v && v !== r.img).slice(0, 6) : []   // ek dosyası: açıklama, kumaş, fotoğraflar
    });
  });
  zaman[s] = ist(d.at);
  // Karttaki renk sayısı: başka mağazada ucuzu olduğu için listelenmeyen renk (yd) sayılmaz
  const mdSay = {}; Object.values(kat).forEach(l => l.forEach(x => { if (x.md && !x.yd) mdSay[x.md] = (mdSay[x.md] || 0) + 1; }));
  /* Renk dosyaları: aynı modelin bütün renkleri (ürün sayfasındaki renk seçimi için), yalnızca ürün sayfası
     açılınca iner. Büyük mağazada tek dosya 4-5 MB tutuyordu: modeller ~300 satırlık parçalara bölünür,
     parça = model kimliğinin özeti mod parça sayısı (istemci aynı hesabı yapar; parça sayısı dizinde: rn).
     Satır biçimi katalog satırıyla aynı, sonuna kategori ve o rengin diğer fotoğrafları eklenir. */
  /* Ek dosyaları: her ürünün mağaza açıklamasından alıntı, kumaş bileşimi ve diğer fotoğrafları (ürün sayfasında ve
     kombin kartında). Yalnızca ürün açılınca, ürünün adresinin özetine göre tek parça iner (~300 ürün). Satır:
     adres sonu → [açıklama, kumaş, [diğer fotoğraflar]]. İstemci parçayı aynı hesapla bulur (dizinde: ek). */
  fs.readdirSync(DIR).filter(f => f.startsWith("ek-" + s + "-")).forEach(f => fs.unlinkSync(path.join(DIR, f)));
  { const hep = [].concat(...Object.values(kat)).map(x => [x, descOf(x.ds, x.n, 700), kumasAyikla(x.ds) || (x.fb ? fabOf(x.fb) : "")]).filter(([x, d, f]) => d || f || x.ek.length);
    if (hep.length) {
      const N = Math.max(1, Math.ceil(hep.length / 300)); ekSay[s] = N;
      const ub = ortakBas(hep.map(([x]) => x.u)), ib = ortakBas([].concat(...hep.map(([x]) => x.ek)).filter(Boolean));
      const o = []; for (let i = 0; i < N; i++) o.push({});
      hep.sort((a, b) => a[0].u < b[0].u ? -1 : 1).forEach(([x, d, f]) => { o[renkParca(x.u, N)][x.u.slice(ub.length)] = [d, f, x.ek.map(v => v.startsWith(ib) ? v.slice(ib.length) : v)]; });
      o.forEach((om, i) => { const out = "/* Dipbu ek dosyası: " + s + " · parça " + (i + 1) + "/" + N + " · " + Object.keys(om).length + " ürün · tools/build-catalog.js yazar. Satır: adres sonu → [mağaza açıklamasından alıntı, kumaş, diğer fotoğraflar] */\n" +
        "(window.KATEK = window.KATEK || {})[" + JSON.stringify(s + "|" + i) + "] = {ub:" + JSON.stringify(ub) + ",ib:" + JSON.stringify(ib) + ",m:" + JSON.stringify(om) + "};\n";
        fs.writeFileSync(path.join(DIR, "ek-" + s + "-" + i + ".js"), out); ekBayt += out.length; });
    }
  }
  fs.readdirSync(DIR).filter(f => f.startsWith("renk-" + s + "-") || f === "renk-" + s + ".js").forEach(f => fs.unlinkSync(path.join(DIR, f)));
  { const m = {}, hep = [];
    Object.entries(kat).forEach(([p, l]) => l.forEach(x => { if (x.md) { (m[x.md] = m[x.md] || []).push([x, p]); hep.push(x); } }));
    if (hep.length) {
      const N = Math.max(1, Math.ceil(hep.length / 300)); rnSay[s] = N;
      const ub = ortakBas(hep.map(x => x.u)), ib = ortakBas([].concat(...hep.map(x => [x.img].concat(x.ims))).filter(Boolean)), ab = ortakBas(hep.filter(x => x.aff).map(x => x.aff));
      Object.values(m).forEach(l => l.sort((a, b) => a[0].u < b[0].u ? -1 : 1));
      const o = []; for (let i = 0; i < N; i++) o.push({});
      Object.keys(m).sort().forEach(k => { o[renkParca(k, N)][k] = m[k].map(([x, p]) => [x.n, x.now, x.old || 0, x.u.slice(ub.length), x.img ? x.img.slice(ib.length) : "", x.g, x.sz, x.br, x.aff ? x.aff.slice(ab.length) : "", x.rk, p, x.ims.map(v => v.startsWith(ib) ? v.slice(ib.length) : v)]); });
      o.forEach((om, i) => fs.writeFileSync(path.join(DIR, "renk-" + s + "-" + i + ".js"), "/* Dipbu renk dosyası: " + s + " · parça " + (i + 1) + "/" + N + " · " + Object.keys(om).length + " model · tools/build-catalog.js yazar. Satır: katalog satırı + kategori + diğer fotoğraflar */\n" +
        "(window.KATRENK = window.KATRENK || {})[" + JSON.stringify(s + "|" + i) + "] = {ub:" + JSON.stringify(ub) + ",ib:" + JSON.stringify(ib) + ",ab:" + JSON.stringify(ab) + ",m:" + JSON.stringify(om) + "};\n"));
    }
  }
  const satirYaz = (ub, ib, ab) => x => { const a = [x.n, x.now, x.old || 0, x.u.slice(ub.length), x.img ? x.img.slice(ib.length) : "", x.g, x.sz, x.br, x.aff ? x.aff.slice(ab.length) : ""]; if (x.rk || x.md) a.push(x.rk || ""); if (x.md) a.push(x.md, mdSay[x.md] || 1); if (x.et) { while (a.length < 12) a.push(a.length === 11 ? 0 : ""); a.push(x.et); } return a; };
  const baslar = l => [ortakBas(l.map(x => x.u)), ortakBas(l.filter(x => x.img).map(x => x.img)), ortakBas(l.filter(x => x.aff).map(x => x.aff))];
  Object.entries(kat).forEach(([p, tumu]) => {
    /* Aynı ürünün daha ucuzu başka mağazadaysa (r.yd, tools/feed/ayni.js) ürün hiçbir listeye, sayıma ve aramaya girmez; ama
       favoride, sepette, kayıtlı kombinde ya da paylaşılan bağlantıda duruyorsa çalışsın diye gizli.js'e yazılır. */
    const gizli = tumu.filter(x => x.yd).sort((a, b) => a.u < b.u ? -1 : 1), rows = tumu.filter(x => !x.yd);
    if (gizli.length) { const [ub, ib, ab] = baslar(gizli); GZ[s + "|" + p] = { ub, ib, ab, at: zaman[s], r: gizli.map(satirYaz(ub, ib, ab)) }; gzSay += gizli.length; }
    if (!rows.length) return;
    // Önce ucuzdan pahalıya: parçalara bölününce ilk parça o kategorinin en ucuz ürünleri olur.
    // Aynı fiyattakiler adrese göre sıralanır; böylece fiyatlar değişmediği sürece dosya aynı kalır (depo şişmesin).
    rows.sort((a, b) => a.now - b.now || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0));
    { const im = rows.filter(x => x.img); if (im.length && (!kGorsel[p] || im.length > kGorsel[p][0])) kGorsel[p] = [im.length, im[Math.floor(im.length * 0.4)].img]; }
    const n = Math.max(1, Math.ceil(rows.length / PARCA));
    for (let i = 1; i <= n; i++) {
      const bolum = rows.slice((i - 1) * PARCA, i * PARCA);
      // Yer kazanmak için ortak adres başları bir kez yazılır
      const [ub, ib, ab] = baslar(bolum), dizi = bolum.map(satirYaz(ub, ib, ab));
      const out = "/* Dipbu katalog: " + s + " · " + p + " · " + i + ". parça (" + n + " parçanın) · " + bolum.length + " ürün · tools/build-catalog.js yazar, elle düzenlenmez.\n" +
        "   Satır: [ad, fiyat, eski fiyat (0 = indirim yok), ürün adresi, görsel, cinsiyet (k/e/c), bedenler, marka, ortaklık bağlantısı, renk (feed'deki ham değer; varsa), model (aynı modelin renkleri; varsa), modelin renk sayısı, etiket fiyatı (yalnızca fiyat sepette geçerliyse)] */\n" +
        "(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(s + "|" + p + (i > 1 ? "|" + i : "")) + "] = {" +
        "ub:" + JSON.stringify(ub) + ",ib:" + JSON.stringify(ib) + ",ab:" + JSON.stringify(ab) + ",at:" + JSON.stringify(zaman[s]) + ",r:[\n" +
        dizi.map(x => JSON.stringify(x)).join(",\n") + "\n]};\n";   // satır başına bir ürün: fiyat değişince dosyanın yalnızca o satırı değişir
      fs.writeFileSync(path.join(DIR, s + "-" + p + (i > 1 ? "-" + i : "") + ".js"), out);
      dosya++; bayt += out.length;
    }
    (index[s] = index[s] || {})[p] = rows.length;
    { const md = new Set(); let tek = 0; rows.forEach(x => { if (!x.md) tek++; else if (!md.has(x.md)) { md.add(x.md); tek++; } }); if (tek !== rows.length) (tekil[s] = tekil[s] || {})[p] = tek; }
    if (n > 1) (parca[s] = parca[s] || {})[p] = n;
    toplam += rows.length;
  });
});

// Eski mağaza/kategori dosyaları (artık feed'de yoksa) index'te kalmasın
const mevcut = {};
try { global.window.KATINDEX = undefined; require(path.join(DIR, "index.js")); mevcut.eski = global.window.KATINDEX; } catch (e) {}
const eski = (mevcut.eski || {}).m || {};
Object.keys(eski).forEach(s => { if (!index[s] && !zaman[s] && fs.existsSync(path.join(DIR, s + "-" + Object.keys(eski[s])[0] + ".js"))) { index[s] = eski[s]; parca[s] = (mevcut.eski.k || {})[s]; if (!parca[s]) delete parca[s]; zaman[s] = (mevcut.eski.at || {})[s] || ""; } });

fs.writeFileSync(path.join(DIR, "gizli.js"), "/* Dipbu: aynı ürünün daha ucuzu başka mağazada olduğu için listelenmeyen " + gzSay + " ürün · tools/build-catalog.js yazar. Yalnızca favori, sepet,\n" +
  "   kayıtlı kombin ya da bağlantıdaki ürün listelerde bulunamayınca iner. Biçim katalog dosyalarıyla aynı. */\nwindow.KATGIZLI = " + JSON.stringify(GZ) + ";\n");
fs.writeFileSync(path.join(DIR, "index.js"),
  "/* Dipbu katalog dizini: hangi mağazada hangi kategoride kaç ürün var (dosyalar istendiğinde yüklenir) */\n" +
  "window.KATINDEX = " + JSON.stringify({ m: index, k: parca, at: zaman, t: tekil, rn: rnSay, ek: ekSay, gz: gzSay || undefined,
    ki: Object.assign({}, (mevcut.eski || {}).ki || {}, Object.fromEntries(Object.entries(kGorsel).map(([p, v]) => [p, v[1]]))) }) + ";\n");
console.log("katalog: " + dosya + " dosya, " + toplam.toLocaleString("tr-TR") + " ürün, " + Math.round(bayt / 1024) + " KB; ek dosyaları " + Object.values(ekSay).reduce((a, b) => a + b, 0) + " parça, " + Math.round(ekBayt / 1024) + " KB");
