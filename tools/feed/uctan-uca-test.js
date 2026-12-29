#!/usr/bin/env node
/* Feed hattının uçtan uca testi: gerçek feed okunmaz (gizli adres ve okuma hakkı harcanmaz).
   Deponun geçici bir kopyasında sahte bir feed'le (sahte-feed.js) bütün hat çalıştırılır:
   run.js → build-products.js → build-catalog.js. Hat çökmemeli, katalog satırları beklenen alanları taşımalı. */
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..", ".."), T = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-e2e-"));
for (const d of ["tools", "data", "assets", "api"]) fs.cpSync(path.join(ROOT, d), path.join(T, d), { recursive: true, filter: s => !/[\\/]data[\\/]katalog([\\/]|$)/.test(s) });
fs.mkdirSync(path.join(T, "data", "katalog"), { recursive: true });
/* Eski düzende ikinci renk "<ilk rengin adresi>#renk-<renk>" adıyla tutuluyordu: o adla kayıtlı fiyat geçmişi
   rengin kendi adresine taşınmalı (ölçtüğümüz gün sayısı sıfırlanmasın) */
const GUN = Math.floor((Date.now() + 3 * 3600e3 - Date.UTC(2026, 11, 1)) / 864e5), ESKI_U = "https://www.colins.com/urun-8-siyah#renk-bej", YENI_U = "https://www.colins.com/urun-8-bej";
const ILK_SATIR_U = "https://www.colins.com/product/555/", KALICI_U = "https://www.colins.com/urun-12-gri";
const ONAR_U = "https://www.colins.com/urun-13-bej", ONAR_ADAY = "https://www.colins.com/product/777/";
const GUNCEL_U = "https://www.colins.com/urun-63-bej", GUNCEL_ADAY = "https://www.colins.com/product/6377/", DUS_AN = Math.floor(Date.now() / 6e4) - 4 * 1440;
const TON_U = "https://www.gap.com/urun-ton-acik-mavi-2";   // iki tonun fiyatı karışmış geçmiş; mağazanın ilk ayrımı daha önce yapılmış
const BUGUN_U = "https://www.ms.com/urun-3";   // bugün ilk kez görüldü, aynı gün ucuzladı
const KARISIK_U = "https://www.konyalisaat.com/quantum-pwg1283390-kol-saati";   // karışık grupta kalmış, başka saatin fiyatı
fs.writeFileSync(path.join(T, "h.json"), JSON.stringify({ v: 1, ayr: { gap: GUN - 4 }, seen: { gap: { [TON_U]: GUN - 1 }, ms: { [BUGUN_U]: GUN }, konyalisaat: { [KARISIK_U]: GUN - 1 }, colins: { [ESKI_U]: GUN - 1, [ILK_SATIR_U]: GUN - 1, [ONAR_U]: GUN, [ONAR_ADAY]: GUN, [GUNCEL_U]: GUN - 6, [GUNCEL_ADAY]: GUN - 1 } }, dz: { colins: { [ONAR_U]: DUS_AN + 4 * 1440, [GUNCEL_ADAY]: DUS_AN } },
  p: { gap: { [TON_U]: [[GUN - 10, 1900]] }, ms: { [BUGUN_U]: [[GUN, 1000]] }, konyalisaat: { [KARISIK_U]: [[GUN - 10, 9999]] }, colins: { [ESKI_U]: [[GUN - 10, 2500]], [ILK_SATIR_U]: [[GUN - 20, 1500]], [ONAR_U]: [[GUN - 30, 2000], [GUN, 1200]], [ONAR_ADAY]: [[GUN - 10, 2000], [GUN - 4, 1200]], [GUNCEL_U]: [[GUN - 30, 2000]], [GUNCEL_ADAY]: [[GUN - 10, 2000], [GUN - 4, 1200]] } } }));
let cikti = "";
const calis = ek => execFileSync("node", ["-r", path.join(T, "tools", "feed", "sahte-feed.js"), path.join(T, "tools", "feed", "run.js")], { cwd: T, encoding: "utf8",
  env: Object.assign({}, process.env, { FEED_BASE: "https://feed.reklamaction.com/123/abcdef0123/", KAPALI_DAHIL: "1", HISTORY_FILE: path.join(T, "h.json"), DUSEN_FILE: path.join(T, "d.json"), ZORLA: "1", GITHUB_OUTPUT: "" }, ek) });
try {
  fs.writeFileSync(path.join(T, "b.json"), JSON.stringify({ v: 1, u: {}, r: { "https://www.jeanslab.com/mont-p-401": "Gri" }, sp: { "https://www.ms.com/urun-301": [Math.floor(Date.now() / 6e4) - 60, 679.92, 799.9, 679.92, "", 1], "https://www.ms.com/urun-302": [Math.floor(Date.now() / 6e4) - 60, 2499.92, 2999.9, 2499.92, "", 1] } }));
  cikti = calis({ BEDEN_FILE: path.join(T, "b.json") });
} catch (e) { console.log("KALDI: feed hattı çöktü\n" + String(e.stdout || "").slice(-600) + String(e.stderr || "").slice(-600)); process.exit(1); }
const w = {}; fs.readdirSync(path.join(T, "data", "katalog")).filter(f => /^koton-/.test(f)).forEach(f => new Function("window", fs.readFileSync(path.join(T, "data", "katalog", f), "utf8"))(w));
const K = w.KATALOG || {}, satir = k => ((K[k] || {}).r || [])[0] || [];
const pw = {}; new Function("window", fs.readFileSync(path.join(T, "data", "products.js"), "utf8"))(pw);
const dipSatir = ad => (pw.DEALS || []).find(x => x.s === "koton" && x.n === ad) || {};
const w2 = {}; ["colins-sweat.js", "renk-colins-0.js", "index.js"].forEach(f => { try { new Function("window", fs.readFileSync(path.join(T, "data", "katalog", f), "utf8"))(w2); } catch (e) {} });
const sw = ((w2.KATALOG || {})["colins|sweat"] || {}).r || [], rn = (w2.KATRENK || {})["colins|0"] || { m: {} };
const w3 = {}; fs.readdirSync(path.join(T, "data", "katalog")).filter(f => /^colins-/.test(f)).forEach(f => new Function("window", fs.readFileSync(path.join(T, "data", "katalog", f), "utf8"))(w3));
const ck = Object.values(w3.KATALOG || {}).flatMap(o => (o.r || []).map(r => Object.assign({ ub: o.ub }, { r }))), ckAd = re => ck.filter(x => re.test(x.r[0]));
let HJ = {}; try { HJ = JSON.parse(fs.readFileSync(path.join(T, "h.json"), "utf8")); } catch (e) {}
// Dipbu Home ve seçili markalı mağazalar: mağazanın bütün katalog dosyaları (renk dosyaları hariç)
const katOf = s => { const w4 = {}; fs.readdirSync(path.join(T, "data", "katalog")).filter(f => f.startsWith(s + "-")).forEach(f => new Function("window", fs.readFileSync(path.join(T, "data", "katalog", f), "utf8"))(w4)); return w4.KATALOG || {}; };
const KT = katOf("tac"), KM = katOf("madamecoco"), KK = katOf("kutahyaporselen"), KN = katOf("modanisa"), KG = (w => { try { new Function("window", fs.readFileSync(path.join(T, "data", "katalog", "gizli.js"), "utf8"))(w); } catch (e) {} return w.KATGIZLI || {}; })({}), KF = Object.fromEntries(Object.entries(KG).filter(([k]) => k.startsWith("fitmoda|"))),   // Fitmoda feed'de beden vermez: ürünleri gizli.js'te
   KSL = katOf("slazenger"), KFL = katOf("flo");
const duzRow = K => Object.values(K).flatMap(o => o.r.map(a => ({ n: a[0], now: a[1], u: o.ub + a[3], im: JSON.stringify(a), sz: a[6] }))), SA = duzRow(katOf("konyalisaat")).filter(x => /PWG/.test(x.n)), SP = duzRow(katOf("sportive")).filter(x => /Monarch/.test(x.n));
const bul = (K, k, re) => (((K[k] || {}).r) || []).find(a => re.test(a[0])) || null;
const JL = duzRow(katOf("jeanslab")), KD = (() => { try { return JSON.parse(fs.readFileSync(path.join(T, "data", "katalog", "denetim-kategori.json"), "utf8")); } catch (e) { return { s: {} }; } })();
const T2 = [
  ["okuma denetimi (izle) last-run.json'a yazılır: her mağaza var, sağlam mağazada sorun yok", (() => { const z = JSON.parse(fs.readFileSync(path.join(T, "tools", "feed", "last-run.json"), "utf8")).izle || { m: {} }; return require("./stores.json").every(c => z.m[c.store]) && !z.m.koton.d && z.m.koton.s.slice(-1)[0] > 0 && Array.isArray(z.t.l); })()],
  ["Jeanslab: adı yalnız MONT olan ürün renk (sayfadan) ve kimin için olduğuyla yazılır; rengi okunmamış olanda renk uydurulmaz, ikisi tek model sayılmaz", JL.some(x => x.n === "GRİ ERKEK MONT" && /p-401$/.test(x.u) && /"Gri"/.test(x.im)) && JL.some(x => x.n === "ERKEK MONT" && /p-402$/.test(x.u))],
  ...(() => { const g = duzRow(katOf("gap")).filter(x => /Ağır Gramajlı/.test(x.n)), t = k => g.filter(x => x.im.includes('"' + k)), b = x => x.sz.slice().sort().join(); return [
    ["GAP: aynı renk adlı iki ton ayrı ürün; bağlantı, fotoğraf, fiyat ve beden aynı tondan (715775 Açık Mavi)", t("ton020").length === 1 && t("ton020")[0].now === 1100 && b(t("ton020")[0]) === "XS" && /acik-mavi-2$/.test(t("ton020")[0].u) && t("ton035").length === 1 && t("ton035")[0].now === 1300 && b(t("ton035")[0]) === "L,M,S,XS" && /acik-mavi-3/.test(t("ton035")[0].u), JSON.stringify(g)],
    ["GAP: siyah yazılmış gri beden siyah üründe görünmez, griye eklenir", t("ton001").length === 1 && b(t("ton001")[0]) === "S" && t("ton003").length === 1 && b(t("ton003")[0]) === "L,M,S" && /ton-gri/.test(t("ton003")[0].u), JSON.stringify(g)]]; })(),
  ...(() => { const g = duzRow(katOf("ms")).filter(x => /Tonlu Gömlek/.test(x.n)).map(x => [x.im.match(/"(\w+)\.jpg"/)[1], x.now, x.sz.slice().sort().join(), x.u.replace(/^.*tonlu-/, "").replace(/-\d+$/, "")].join(" ")).sort(); return [
    ["M&S: aynı bedeni ya da fiyatı ayrı iki fotoğraf iki ton, ayrı ürün; çakışmayan ikinci fotoğraf aynı üründür", JSON.stringify(g) === JSON.stringify(["ayri1 900 8 ayri1", "ayri2 2800 10 ayri2", "gul 1200 22,24 gul", "opal 1300 18,22 opal", "tek1 1400 10,8 tek1"]), JSON.stringify(g)]]; })(),
  ["aynı adlı tonlar ayrılınca karışık fiyat geçmişi bir kez silinir (tonun eski fiyatından sahte düşüş doğmaz)", HJ.ayr && HJ.ayr["gap#ton"] > 0 && HJ.ayr["ms#ton"] > 0 && !((HJ.p.gap || {})[TON_U] || []).some(x => x[1] === 1900), JSON.stringify([HJ.ayr, (HJ.p.gap || {})[TON_U]])],
  ["30 bedenli ürünün bütün bedenleri katalogda", duzRow(katOf("gap")).some(x => /Yüksek Bel Jean/.test(x.n) && x.sz.length === 30)],
  ["kategori denetimi: mağaza başına ürün, yol çelişkisi ve tanınmayan tür sayısı yazılıyor", KD.s.jeanslab && KD.s.jeanslab.n > 1 && KD.s.jeanslab.yok["YENİ BÖLÜM"] === 1 && !KD.s.tac],
  ["aynı grupta adı farklı satır başka ürün sayılır, renk olarak eklenmez", !Object.values(rn.m).some(l => l.some(a => /Koşu/.test(a[0]))) && !(pw.DEALS || []).some(x => x.s === "colins" && /Koşu/.test(x.n))],
  ["renk birleştirme: iki renk katalogda aynı model kimliğiyle", sw.length === 2 && !!sw[0][10] && sw[0][10] === sw[1][10]],
  ["renk birleştirme: dip listesinde modelin yalnızca bir rengi", (pw.DEALS || []).filter(x => x.s === "colins" && /Sweatshirt/.test(x.n)).length === 1],
  ["renk birleştirme: renk dosyasında üç model (sweatshirt, bot, mont), her birinde iki renk", Object.values(rn.m).length === 3 && Object.values(rn.m).every(l => l.length === 2)],
  ["her renk kendi sayfasına gider: montun iki rengi kendi adresinde, # yok, aynı model", (() => { const m = ckAd(/Kapitone Mont/); const s2 = m.find(x => /Siyah$/.test(x.r[0])), b = m.find(x => /Bej$/.test(x.r[0]));
    return m.length === 2 && !!s2 && !!b && s2.ub + s2.r[3] === "https://www.colins.com/urun-8-siyah" && b.ub + b.r[3] === YENI_U && !!s2.r[10] && s2.r[10] === b.r[10] && /urun-8-bej/.test(decodeURIComponent(b.r[8] || "")); })()],
  ["her renk kendi bedeniyle: siyah M+L (iki satır, iki adres), bej S", (() => { const m = ckAd(/Kapitone Mont/); const s2 = m.find(x => /Siyah$/.test(x.r[0])) || { r: [] }, b = m.find(x => /Bej$/.test(x.r[0])) || { r: [] };
    return JSON.stringify(s2.r[6]) === '["M","L"]' && JSON.stringify(b.r[6]) === '["S"]'; })()],
  ["fiyat geçmişi eski #renk- adından rengin kendi adresine taşındı", JSON.stringify(((HJ.p || {}).colins || {})[YENI_U] || []).startsWith(JSON.stringify([[GUN - 10, 2500]]).slice(0, -1))],
  ["adı farklı renk kendi sayfasıyla ayrı ürün olarak alınıyor (renk bağı yok)", (() => { const p = ckAd(/Rüzgarlık Parka/)[0], y = ckAd(/Yağmurluk/)[0]; return !!p && !!y && /urun-9-mavi$/.test(p.r[3]) && !p.r[10] && !y.r[10]; })()],
  ["beden: liste fiyatı farklı beden de stokta yazılıyor (S, M, L), eski fiyat en çok görülen", (() => { const p = ckAd(/Kumaş Pantolon/)[0] || { r: [] }; return JSON.stringify((p.r[6] || []).slice().sort()) === '["L","M","S"]' && p.r[2] === 1000 && p.r[1] === 500; })()],
  ["sahte düşüş onarıldı: kalıcı adresin geçmişi aynı rengin kesintisiz geçmişiyle değişti (düşüş 4 gün önce, bugün değil)", JSON.stringify(((HJ.p || {}).colins || {})[ONAR_U] || []) === JSON.stringify([[GUN - 10, 2000], [GUN - 4, 1200]]) &&
    ((pw.DEALS || []).find(x => x.u === ONAR_U) || {}).dd === 4 && !((pw.DEALS || []).find(x => x.u === ONAR_U) || {}).dz],
  ["seçilen adres eskiyse geçmiş aynı rengin son görülen adresinden: 4 günlük düşüş 'bugün' sayılmaz, saati de taşınır", (() => { const x = (pw.DEALS || []).find(y => y.u === GUNCEL_U) || {}; return x.dd === 4 && x.dz === DUS_AN; })()],
  ["bugün ilk kez görülen ürünün aynı günkü düşüşüne onay verilmez, ürün mağazanın indirimiyle kalır", (() => { const x = (pw.DEALS || []).find(y => y.u === BUGUN_U); return !!x && x.now === 600 && !x.onc && !(x.dd >= 0) && !x.dz; })()],
  ["gerçek düşüş: düşüşün görüldüğü an (dz) yazılıyor", (() => { const x = (pw.DEALS || []).find(y => y.s === "colins" && /Kargo Pantolon/.test(y.n)) || {}; return x.dd === 0 && x.dz > 0 && Math.abs(Date.now() / 60000 - x.dz) < 60; })()],
  ["giyim olmayan ürün (çarşaf) alınmıyor", !ck.some(x => /Çarşaf/.test(x.r[0])) && ck.length > 0],
  ["bedenleri ayrı adreslerde olan renk: kalıcı adres (en kısa, /product/ değil), bütün bedenler", (() => { const p = ckAd(/Kargo Pantolon/)[0] || { r: [] }; return p.ub + p.r[3] === KALICI_U && JSON.stringify((p.r[6] || []).slice().sort()) === '["L","M","S"]' && /urun-12-gri$/.test(decodeURIComponent(p.r[8] || "")); })()],
  ["adres değişince fiyat geçmişi feed'in ilk satırının adresinden taşındı", JSON.stringify(((HJ.p || {}).colins || {})[KALICI_U] || []).startsWith(JSON.stringify([[GUN - 20, 1500]]).slice(0, -1))],
  ["tek gruptaki renkler: her renk ayrı ürün, kendi bedeniyle; ikinci rengin adresi #renk- ile", (() => { const l = Object.values(rn.m).find(l => /Bot/.test(l[0][0])) || []; const k = l.find(a => a[9] === "Kahverengi"), t = l.find(a => a[9] === "Taba");
    return !!k && !!t && JSON.stringify(k[6]) === '["38"]' && JSON.stringify(t[6]) === '["39"]' && /#renk-taba$/.test(t[3]) && !/#/.test(k[3]); })()],
  ["renk birleştirme: dizinde model sayısı 1", ((((w2.KATINDEX || {}).t || {}).colins || {}).sweat) === 1],
  ["renk birleştirme: model kodu tutmayan mağazada (koton) birleşmiyor", (pw.DEALS || []).filter(x => x.s === "koton" && /Sweatshirt/.test(x.n)).length === 2],
  ["dip listesi: tişörtün rengi siyah (maske 1)", dipSatir("Kadın Pamuklu Tişört").rk === 1],
  ["dip listesi: botun rengi kahverengi (maske 64)", dipSatir("Kadın Deri Bot").rk === 64],
  ["dip listesi: rengi bilinmeyen kazakta renk alanı yok", !("rk" in dipSatir("Kadın Yün Kazak")) && !!dipSatir("Kadın Yün Kazak").n],
  ["dip listesi: renk paleti yazılmış (14 renk)", Array.isArray(pw.RENKLER) && pw.RENKLER.length === 14 && pw.RENKLER[0][0] === "siyah"],
  /* Her mağaza katalogda (indirimi olmayan mağaza da: Taç, Linens, Modanisa feed'inde indirimli fiyat yok; dip listesine
     yalnızca ölçülen düşüş ya da mağazanın %30+ indirimi girer) */
  ["hat stores.json'daki her mağazayı işledi (her mağaza katalog dizininde ya da gizli.js'te)", require("./stores.json").every(c => ((w2.KATINDEX || {}).m || {})[c.store] || Object.keys(KG).some(k => k.startsWith(c.store + "|")))],
  ["bedeni bildirilmeyen ürün (Fitmoda) hiçbir listede ve sayımda yok, kaydı gizli.js'te", !Object.keys(katOf("fitmoda")).length && !((w2.KATINDEX || {}).m || {}).fitmoda && Object.keys(KF).length > 1 && !fs.readFileSync(path.join(T, "data", "products.js"), "utf8").includes("fitmoda.com")],
  ["tişört: renk feed'den geliyor", satir("koton|tisort")[9] === "SİYAH"],
  ["tişört: stoktaki iki beden", JSON.stringify(satir("koton|tisort")[6]) === '["S","M"]'],
  ["bot: üç renkli modelde kartta gösterilen seçeneğin rengi yazılıyor (diğer renkler değil)", satir("koton|bot")[9] === "Kahverengi"],
  ["kazak: feed'de renk yoksa alan hiç yazılmıyor", satir("koton|triko").length === 9],
  ["gömlek: indirimsiz ürün katalogda, eski fiyat 0", satir("koton|gomlek")[1] === 900 && satir("koton|gomlek")[2] === 0],
  ["Dipbu Home: nevresim yatak kategorisinde, marka Taç, ad markasız, ölçü 'Tek kişilik'", (() => { const a = bul(KT, "tac|evyatak", /^Alvy Ranforce Tek Kişilik Nevresim Takımı Gri$/); return !!a && a[7] === "Taç" && JSON.stringify(a[6]) === '["Tek kişilik"]'; })()],
  ["Dipbu Home: 'LISANSLI' marka sayılmaz, adın başındaki Taç alınır", (() => { const a = bul(KT, "tac|evyatak", /Pike Takımı/); return !!a && a[7] === "Taç" && /^Lisanslı Disney/.test(a[0]); })()],
  ["Dipbu Home: markası anlaşılmayan kırlent markasız (site mağaza adını gösterir), ölçü 45x45 cm", (() => { const a = bul(KT, "tac|evtekstil", /Kırlent/); return !!a && a[7] === "" && JSON.stringify(a[6]) === '["45x45 cm"]'; })()],
  ["Dipbu Home: havlu banyo kategorisinde, indirimi yazılıyor, ölçü 50x90 cm", (() => { const a = bul(KT, "tac|evbanyo", /Havlu/); return !!a && a[1] === 400 && a[2] === 655 && JSON.stringify(a[6]) === '["50x90 cm"]'; })()],
  ["Dipbu Home: ölçüye dikilen, ölçüsü yazmayan perde ve güneşlik hiçbir listeye girmez; ölçüsü yazan perde kalır, ölçü gelince ürün döner", !/Akaj|Saten Güneşlik/.test(JSON.stringify(KT) + JSON.stringify(pw.DEALS || []) + JSON.stringify(KG)) && !!bul(KT, "tac|evtekstil", /^Aldrin Hazır Tül Perde Ekru/) && !!bul(KT, "tac|evtekstil", /^Farman Fon Perde Mint/)],
  ["ölçüye dikilen perde kuralı: hazır perde, perde askısı, duş perdesi ve kırlent dışarıda", (() => { const o = require("./ev.js").olcuyeDikilen, k = (n, sz, p) => o({ n, sz: sz || [], p: p || "evtekstil" }); return k("Ludi Tül Perde Yeşil ( Max Yükseklik : 260 cm )") && k("GÜNEŞLİK KARARTMA KREM") && !k("Ludi Tül Perde", ["200x260 cm"]) && !k("Aldrin Hazır Tül Perde Ekru") && !k("Ahşap Perde Askısı") && !k("Hot Wheels Fast Kırlent") && !k("Duş Perdesi", [], "evbanyo"); })()],
  ["Dipbu Home: ev mağazasındaki giyim ürünü alınmıyor", !Object.keys(KT).some(k => !/^tac\|ev/.test(k)) && Object.keys(KT).length >= 3],
  ["kozmetik giyim mağazasında da kozmetik: \"48 Saat Etkili Deodorant\" takı, \"Body Lotion\" bluz değil", !!bul(KN, "modanisa|kozmetik", /Deodorant/) && !!bul(KN, "modanisa|kozmetik", /Body Lotion/) && !bul(KN, "modanisa|taki", /Deodorant/) && !bul(KN, "modanisa|bluz", /Lotion/)],
  ["sepette geçerli fiyat: sayfada görülen tutar aynıysa etiket fiyatı listeye ve kataloğa yazılır, fiyat değişmez", (() => { const d = (pw.DEALS || []).find(x => x.u === "https://www.ms.com/urun-301") || {}, k = Object.values(katOf("ms")).flatMap(o => o.r).find(r => /Asimetrik/.test(r[0])) || []; return d.now === 679.92 && d.et === 799.9 && k[1] === 679.92 && k[12] === 799.9; })()],
  ["sepette geçerli fiyat: tutar sonradan değiştiyse yazılmaz, M&S'in bütün ürünleri gecelik okumaya aday olur", (() => { const k = Object.values(katOf("ms")).flatMap(o => o.r).find(r => /Çizgili/.test(r[0])) || [], a = JSON.parse(fs.readFileSync(path.join(T, "data", "katalog", "beden-aday.json"), "utf8")).s.ms || []; return k[1] === 2549.92 && !k[12] && a.length >= 2 && a.some(x => x[3] === 2549.92) && Object.values(katOf("ms")).flatMap(o => o.r).every(r => a.some(x => x[3] === r[1])); })()],
  ["Dipbu Home: indirimli ev ürünü cinsiyetsiz de dip listesine girer (Taç havlu, g boş)", (pw.DEALS || []).some(x => x.s === "tac" && x.p === "evbanyo" && Array.isArray(x.g) && !x.g.length)],
  ["yeni türler: Hatemoğlu oda kokusu Dekorasyon'da (beden yazmaz), Madame Coco valizi Çanta'da, M&S alt üst takımı bedeniyle, kayışın adında ne olduğu yazar, çakmak yok", (() => {
    const o = bul(katOf("hatemoglu"), "hatemoglu|evdekor", /Oda Kokusu/), v = bul(KM, "madamecoco|canta", /Valiz/), t = bul(katOf("ms"), "ms|altust", /Çocuk Takım/), k = katOf("konyalisaat");
    return !!o && !(o[6] || []).length && !o[5] && !!v && !!t && /5-6/.test(JSON.stringify(t[6])) && !!bul(k, "konyalisaat|taki", /^Classic Oxford Silver Saat Kayışı$/) && !Object.values(k).some(x => x.r.some(a => /Çakmak/.test(a[0]))); })()],
  ["çocuk ürününde kız / erkek: katalogda ayrı harf (cq, cr), dip listesinde cc; yetişkinde yok", (() => {
    const kiz = bul(katOf("ms"), "ms|altust", /Çocuk Takım/), erk = bul(KSL, "slazenger|ayakkabi", /^UNNI Erkek Çocuk/), dip = (pw.DEALS || []).find(x => x.s === "slazenger" && /UNNI/.test(x.n)) || {};
    return !!kiz && kiz[5] === "cq" && !!erk && erk[5] === "cr" && dip.cc === "e" && !(pw.DEALS || []).some(x => x.cc && !x.g.includes("cocuk")); })()],
  ["ürün adında \":trade_mark:\" gibi işaret ve görünmez boşluk kalmaz (M&S)", !!bul(katOf("ms"), "ms|altust", /^Nakışlı Disney Çocuk Takım$/)],
  ["adına Mont yazılmış kaleci eldiveni: Spor malzemesi'nde, adı düzelmiş, Mont & kaban'da yok", (() => { const k = katOf("ms");
    return !!bul(k, "ms|malzeme", /^Copa Gl Club .*Kaleci Eldiveni/) && !Object.values(k).some(o => o.r.some(a => /Copa.*Mont/.test(a[0]))); })()],
  ["Dipbu Home: mağazanın kategori yolu okunuyor (Madame Coco çay tabağı → sofra), terlik alınmıyor", !!bul(KM, "madamecoco|evsofra", /Çay Tabağı/) && !Object.values(KM).some(o => o.r.some(a => /Terlik/.test(a[0])))],
  ["Dipbu Home: markası boş feed'de marka adın başından (Kütahya Porselen), ad markasız", (() => { const a = bul(KK, "kutahyaporselen|evsofra", /Yemek Takımı/); return !!a && a[7] === "Kütahya Porselen" && /^Moderna/.test(a[0]); })()],
  ["seçili markalar: Mizalle tesettür kategorisinde (Mizalle yazımıyla), Lumberjack ayakkabıda, butik marka alınmıyor", (() => { const m = bul(KN, "modanisa|tesettur", /Tesettür Elbise/), l = bul(KN, "modanisa|ayakkabi", /Ayakkabı/);
    return !!m && m[7] === "Mizalle" && !!l && l[7] === "Lumberjack" && !Object.values(KN).some(o => o.r.some(a => /Butik/.test(a[0]))); })()],
  ["ortaklık bağlantısı feed'deki hâliyle (Slazenger, linkAynen): adresin sorgusu silinmez", (() => { const x = (pw.DEALS || []).find(y => y.s === "slazenger") || {}; return /^https:\/\/ad\.reklm\.com\/aff_c\?offer_id=1&aff_id=2&url=/.test(x.aff || "") && /urun-151\?size=19$/.test(decodeURIComponent(x.aff)) && /urun-151$/.test(x.u); })()],
  ["ada yazılmış renk ve beden çıkarılıyor (Slazenger), yalnız stoktaki bedenler", (() => { const a = bul(KSL, "slazenger|ayakkabi", /^UNNI Erkek Çocuk Cırtlı Lacivert Sandalet$/); return !!a && JSON.stringify(a[6]) === '["19","20"]'; })()],
  ["FLO: sayfası okunamadığı için olağandan derin indirim listeye, kataloga girmez", !JSON.stringify(KFL).includes("RESPONSE")],
  ["FLO: addaki beden ve 'Modeli' çıkarılıyor, bedenler tam; kategori ürün tipinden (PANT pantolon değil)", (() => { const e = bul(KFL, "flo|spor", /^Erkek Mavi Eşofman Altı INZARO PANT$/), s2 = bul(KFL, "flo|ayakkabi", /^Kadın Beyaz Klasik Sneaker COURT MID 2$/), c = bul(KFL, "flo|canta", /^Unisex Pembe Sırt Çantası PUMA PHASE II$/);
    if (!bul(KFL, "flo|aksesuar", /^Unisex Bej Şapka ABBEY HAT$/) || !bul(KFL, "flo|ceket", /^Erkek Çocuk Bej Ceket JJESOHO JACKET$/)) return false;   // "STD Beden" bütünüyle, "12 Yaş" tek başına
    if (!bul(KFL, "flo|ayakkabi", /^Kadın Siyah Düz Terlik GOLDA S 6PR$/)) return false;   // "Numara" yazmayan beden, tipin ardında
    return !!e && !!s2 && !!c && JSON.stringify(e[6].slice().sort()) === '["M","S"]' && /38[.,]5/.test(s2[6][0]); })()],
  ["seçili markalar ve ürün tipi: Fitmoda'da Puma tişört var, matara (tip dışı) ve MuscleCloth (marka dışı) yok", !!bul(KF, "fitmoda|tisort", /Puma|Essentials/) && !Object.values(KF).some(o => o.r.some(a => /Matara|MuscleCloth|Tech Kısa/.test(a[0] + " " + a[7])))],
  ["aynı gruptaki ayrı saatler ayrı ürün: ad, fotoğraf, bağlantı ve fiyat aynı saatin; tükenen saat yok", (() => { const a = SA.find(x => /1283\.650/.test(x.n)), b = SA.find(x => /1283\.390/.test(x.n));
    return !!a && !!b && /pwg1283650-/.test(a.u) && a.now === 9999 && /PWG1283\.650\.jpg/.test(a.im) && /pwg1283390-/.test(b.u) && b.now === 7999 && /PWG1283\.390\.jpg/.test(b.im) && !SA.some(x => /1283\.350|pwg1283350/.test(x.n + x.u)); })()],
  ["adı bağlantısıyla çelişen ve adresinde kod olmayan saat listeye alınmıyor", SA.length === 27 && !SA.some(x => /1290|1291/.test(x.n + x.u))],
  ["karışık grubun eski fiyat geçmişi silindi (başka saatin fiyatından sahte düşüş doğmaz)", JSON.stringify(((HJ.p || {}).konyalisaat || {})[KARISIK_U] || []) === JSON.stringify([[GUN, 7999]])],
  ["aynı renkte iki model kodu iki ürün, bedenler karışmıyor; kodu aynı satırlar tek ürün", SP.length === 2 && SP.some(x => /-101\/?$/.test(x.u) && x.now === 3000 && x.sz.join() === "40,41") && SP.some(x => /-102\/?$/.test(x.u) && x.now === 4000 && x.sz.join() === "44")],
  ["ürün adresi ortaklık bağlantısından çıkarılıyor", /^https:\/\/www\.koton\.com\/urun-1$/.test(((K["koton|tisort"] || {}).ub || "") + satir("koton|tisort")[3])],
  ["ad: Türkçe harf dönüşümünün bozduğu Latin sözcük düzelir (W Nıke Swoosh Wınd → W Nike Swoosh Wind), Türkçe sözcük ve ek (Kadın, 6-Lı) değişmez",
    !!bul(KF, "fitmoda|sweat", /^W Nike Swoosh Wind Kadın Sweatshirt Siyah$/) && !!bul(KM, "madamecoco|evsofra", /^Travis 6-Lı Çay Tabağı$/)]
];
// Doğru yazımında ı olan Türkçe sözcük, ASCII biçimi feed'de daha sık geçse de değişmez (tools/ad.js KORU)
{ const AD = require(path.join(ROOT, "tools", "ad.js")).adDuzeltici(["Kirmizi Elbise", "Kirmizi Etek", "Kirmizi Bot", "Diş Giyim", "Diş Giyim", "Nike Air", "Nike Air", "Altitude", "Altitude"].concat(["Kırmızı Elbise", "Dış Giyim Mont", "Altıtude Mont"]));
  T2.push(["ad: Türkçe sözcük (Kırmızı, Dış) ASCII biçimi daha sık geçse de değişmez; Latin sözcük (Nıke Aır) düzelir",
    AD("Kırmızı Elbise") === "Kırmızı Elbise" && AD("Dış Giyim Mont") === "Dış Giyim Mont" && AD("Nıke Aır Max") === "Nike Air Max" && AD("Altıtude Mont") === "Altitude Mont"]);
  // v163: kelime ortasında kalan büyük İ ve ayrık nokta (i + U+0307) düzelir; tamamı büyük ad ve İ ile başlayan sözcük değişmez
  T2.push(["ad: kelime ortasındaki büyük İ (Sİyah, Derİ, Şİşme) ve i̇ düzelir; SİYAH, İstanbul değişmez",
    AD("Kadın Rugan Deri Sİyah Mary Jane") === "Kadın Rugan Deri Siyah Mary Jane" && AD("Provoq 330 Flt Derİ") === "Provoq 330 Flt Deri" && AD("Kapşonlu Şİşme Mont") === "Kapşonlu Şişme Mont" &&
    AD("Beverly Hi\u0307lls Polo Club") === "Beverly Hills Polo Club" && AD("SİYAH KADIN ÇİZME") === "SİYAH KADIN ÇİZME" && AD("İstanbul Şal") === "İstanbul Şal"]); }
/* Mağazalar listesindeki gerçek indirimli sayısı: üst sınır listeyi kesince (burada CAP_STORE=1) liste kısalır,
   window.INDIRIMLI sınırsız çalışmadaki sayıyı verir; kesilmeyen mağaza INDIRIMLI'de yer almaz */
{
  const say = o => (o.DEALS || []).reduce((a, x) => (a[x.s] = (a[x.s] || 0) + 1, a), {}), s1 = say(pw), pw2 = {};
  try { calis({ CAP_STORE: "1" }); new Function("window", fs.readFileSync(path.join(T, "data", "products.js"), "utf8"))(pw2); } catch (e) {}
  const s2 = say(pw2), I = pw2.INDIRIMLI || {};
  T2.push(["gerçek indirimli sayısı: liste üst sınırla kesilince mağazanın sayısı INDIRIMLI'de ve sınırsız çalışmadakiyle aynı (" + JSON.stringify(I) + ")",
    Object.keys(I).length > 0 && Object.keys(s1).every(k => (I[k] || s2[k]) === s1[k]) && Object.keys(I).every(k => s2[k] < I[k])]);
}
/* Dosyası 36 saatten eski mağaza (bayat.js): koton'un bütün ürünleri çıkar, öbürleri kalır; hepsi eskiyse site boşaltılmaz */
{
  const kos = ek => { fs.rmSync(path.join(T, "data", "katalog"), { recursive: true, force: true }); fs.mkdirSync(path.join(T, "data", "katalog"), { recursive: true }); calis(ek);
    const o = {}; ["products.js", "katalog/index.js", "katalog/gizli.js"].forEach(f => new Function("window", fs.readFileSync(path.join(T, "data", f), "utf8"))(o));
    return { deal: s => (o.DEALS || []).filter(x => x.s === s).length, kat: s => Object.keys((o.KATINDEX.m || {})[s] || {}).length, gz: Object.keys(o.KATGIZLI || {}), y: JSON.parse(fs.readFileSync(path.join(T, "data", "yenileme.json"), "utf8")) }; };
  let a, b, c; try { a = kos({}); b = kos({ ESKI_FEED: "koton" }); c = kos({ ESKI_FEED: "*" }); } catch (e) { console.log(String(e.stdout || e).slice(-500) + String(e.stderr || "").slice(-500)); }
  T2.push(["feed dosyası eski mağaza: ürünleri listeden ve katalogdan çıkar, öbür mağazalar kalır", !!b && a.deal("koton") > 0 && a.kat("koton") > 0 && b.deal("koton") === 0 && b.kat("koton") === 0 && !b.gz.some(k => k.startsWith("koton|")) && b.deal("colins") === a.deal("colins") && b.y.gizli.join() === "koton" && !!b.y.eski.koton && !a.y.gizli.length]);
  T2.push(["feed dosyalarının hepsi eskiyse site boşaltılmaz, dönem tamamlanmış sayılmaz", !!c && c.deal("koton") === a.deal("koton") && !c.y.gizli.length && Object.keys(c.y.eski).length > 10]);
}
/* Toplu fiyat değişimi (dogrula.js): koton'un bütün fiyatları önceki ölçümün yarısına indi. Sitesinde de öyle değilse mağaza gizlenir, geçmiş ve alarm yazılmaz */
{
  const H0 = JSON.parse(fs.readFileSync(path.join(T, "h.json"), "utf8")); Object.keys(H0.p.koton).forEach(u => { const a = H0.p.koton[u]; H0.p.koton[u] = [[GUN - 5, a[a.length - 1][1] * 2]]; H0.seen.koton[u] = GUN - 1; });
  const kos = ek => { fs.writeFileSync(path.join(T, "h.json"), JSON.stringify(H0)); fs.rmSync(path.join(T, "data", "katalog"), { recursive: true, force: true }); fs.mkdirSync(path.join(T, "data", "katalog"), { recursive: true }); const log = calis(Object.assign({ TOPLU_EN_AZ: "3" }, ek)), o = {};
    ["products.js", "katalog/index.js"].forEach(f => new Function("window", fs.readFileSync(path.join(T, "data", f), "utf8"))(o)); const h = JSON.parse(fs.readFileSync(path.join(T, "h.json"), "utf8"));
    return { log, n: Object.keys((o.KATINDEX.m || {}).koton || {}).length, h: JSON.stringify(h.p.koton) === JSON.stringify(H0.p.koton), alarm: JSON.parse(fs.readFileSync(path.join(T, "d.json"), "utf8")).d.filter(x => x.s === "koton").length, y: JSON.parse(fs.readFileSync(path.join(T, "data", "yenileme.json"), "utf8")) }; };
  let a; try { a = kos({ SITE_FIYAT: "99999" }); } catch (e) { console.log(String(e.stdout || e).slice(-500) + String(e.stderr || "").slice(-900)); }
  T2.push(["toplu değişim mağazanın sitesiyle uyuşmuyorsa mağaza gizlenir; geçmiş ve fiyat alarmı yazılmaz", !!a && a.y.toplu.koton && a.y.toplu.koton.sonuc === "uyusmuyor" && a.n === 0 && a.h && !a.alarm]);
  if (process.env.AYRINTI && a) console.log(a.log.split("\n").filter(x => /TOPLU|GİZLİ/.test(x)).join("\n"), a.y, a.n, a.h, a.alarm);
}
/* Feed kopyası (sakli.js): sayfa okumasından sonraki kurulum feed'e hiç istek atmadan aynı listeyi verir, yeni okunan sepet fiyatını ekler */
{
  const D = path.join(T, "kopya"), kos = ek => { fs.rmSync(path.join(T, "data", "katalog"), { recursive: true, force: true }); fs.mkdirSync(path.join(T, "data", "katalog"), { recursive: true }); calis(ek);
    return fs.readFileSync(path.join(T, "data", "products.js"), "utf8") + fs.readdirSync(path.join(T, "data", "katalog")).sort().filter(f => /^ms-/.test(f) || /^koton-/.test(f)).map(f => fs.readFileSync(path.join(T, "data", "katalog", f), "utf8")).join(""); };
  const sade = s => s.replace(/\d{4}-\d\d-\d\d[T ][\d:.]+Z?/g, "").replace(/\d{4}-\d\d-\d\d/g, ""), uy = d => { try { execFileSync("node", [path.join(T, "tools", "feed", "sakli.js"), d], { stdio: "ignore" }); return true; } catch (e) { return false; } };
  let a = "", b = "x", c = "", u = [], hata = ""; try { a = kos({ FEED_YAZ: D }); u.push(uy(D)); b = kos({ FEED_OKU: D, FEED_KAPALI: "1" }); c = kos({ FEED_OKU: D, FEED_KAPALI: "1", BEDEN_FILE: path.join(T, "b.json") });
    const f = path.join(D, "koton.json"); fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace("deneme", "baska")); u.push(uy(D)); u.push(uy(path.join(T, "yok"))); } catch (e) { hata = String(e.stdout || e).slice(-500) + String(e.stderr || "").slice(-500); }
  if (hata) console.log(hata);
  T2.push(["feed kopyasından kurulan liste feed'den kurulanla aynı, feed'e istek yok", a.length > 1000 && sade(a) === sade(b)]);
  T2.push(["feed kopyasından kurulumda yeni okunan sepet fiyatı eklenir", c.includes("799.9") && !b.includes("799.9")]);
  T2.push(["feed kopyası son okumanın değilse ya da yoksa kullanılmaz", u.join() === "true,false,false"]);
}
/* Dosyası o an okunamayan mağaza: yeniden denenir, olmazsa son kopyası kullanılır (okuma saati kopyanınki), 36 saatten sonra gizlenir */
{
  const D = path.join(T, "kopya2"), oku = () => { const o = {}; ["products.js", "katalog/index.js"].forEach(f => new Function("window", fs.readFileSync(path.join(T, "data", f), "utf8"))(o)); return { n: Object.values((o.KATINDEX.m || {}).koton || {}).reduce((a, b) => a + b, 0), at: (o.KATINDEX.at || {}).koton, col: (o.KATINDEX.at || {}).colins }; };
  const kos = ek => { fs.rmSync(path.join(T, "data", "katalog"), { recursive: true, force: true }); fs.mkdirSync(path.join(T, "data", "katalog"), { recursive: true }); const log = calis(Object.assign({ FEED_BEKLE: "1", FEED_YAZ: D, SAYI: "3" }, ek)); return Object.assign(oku(), { log, istek: (log.match(/^İSTEK koton$/mg) || []).length }); };
  const yaz = (saat, lm) => { const f = path.join(D, "koton.json"), j = JSON.parse(fs.readFileSync(f, "utf8")); j.okundu = new Date(Date.now() - saat * 3600e3).toISOString(); j.lm = new Date(Date.now() - lm * 3600e3).toUTCString(); fs.writeFileSync(f, JSON.stringify(j)); return new Date(Date.now() + (3 - saat) * 3600e3).toISOString().slice(0, 15); };
  let a = {}, b = {}, c = {}, d = {}, e = {}, f = {}, sa = ""; try { a = kos({}); b = kos({ FEED_BOZUK: "koton:1" }); sa = yaz(12, 12); c = kos({ FEED_BOZUK: "koton:9" }); e = kos({ FEED_BOZUK: "koton:9:404" }); f = kos({ FEED_BOZUK: "koton:9", SAYI: "12" }); yaz(37, 37); d = kos({ FEED_BOZUK: "koton:9" }); } catch (x) { console.log(String(x.stdout || x).slice(-800) + String(x.stderr || "").slice(-800)); }
  T2.push(["okunamayan feed yeniden denenir: ikinci istekte okunur, ürünleri yerinde", a.n > 0 && b.n === a.n && b.istek === 2 && !/KOPYA/.test(b.log)]);
  T2.push(["üç istekte de okunamayan mağaza son kopyasından gösterilir; okuma saati kopyanınki, öbür mağazanınki şimdi", c.n === a.n && c.istek === 3 && /KOPYA koton/.test(c.log) && String(c.at).startsWith(sa.slice(0, 15)) && c.col > c.at]);
  T2.push(["HTTP 404'te ve günlük istek sınırına yakınken yeniden denenmez, kopya kullanılır", e.istek === 1 && e.n === a.n && f.istek === 1 && f.n === a.n]);
  T2.push(["36 saatten eski kopya gösterilmez: mağaza gizlenir", d.n === 0 && /GİZLİ koton/.test(d.log || "")]);
  if (process.env.AYRINTI) console.log(a.n, b.n, b.istek, c.n, c.istek, c.at, sa, d.n, e.istek, f.istek);
}
let kalan = 0; T2.forEach(([ad, ok, ek]) => { if (!ok) { kalan++; if (ek) console.log("    " + ek); } console.log((ok ? "  geçti  " : "  KALDI  ") + ad); });
if (!process.env.TUT) fs.rmSync(T, { recursive: true, force: true }); else console.log(T);
console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + T2.length + ")");
process.exit(kalan ? 1 : 0);
