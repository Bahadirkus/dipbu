#!/usr/bin/env node
/* Aynı ürün kuralı (tools/feed/ayni.js): yalnız kesin eşleşme, beden kaybolmaz, ucuz tükenince pahalı geri gelir.
   İkinci bölüm bütün hattı iki mağazalı sahte feed'le dener: katalog, dip listesi, gizli.js, özel alarm. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const { barkod, modelKodu, pahaliBul } = require("./ayni.js");
const T = []; const t = (ad, ok, ek) => T.push([ad, !!ok, ek]);
const S = ["sportive", "puma", "sporthink", "ayakkabidunyasi", "fitmoda", "flo", "columbia"];
// bs: {beden: barkod}; b: ek (tükenen) barkodlar
const u = (s, now, bs, ek) => Object.assign({ s, u: s + "/" + now + JSON.stringify(bs), now, br: "Puma", sz: Object.keys(bs), bs: Object.entries(bs).filter(e => e[1]), bk: Object.values(bs).filter(Boolean), kd: "" }, ek);
const giz = l => [...pahaliBul(l, S).keys()].map(x => x.s).sort().join(",");

t("barkod: sağlama hanesi tutan alınır, UPC ile EAN aynı sayılır", barkod("4062451654016") === "04062451654016" && barkod("883834519135") === barkod("0883834519135") && barkod("883834519135") !== "");
t("barkod: bozuk, kısa, sıfır ve boş değer alınmaz", !barkod("4062451654017") && !barkod("12345") && !barkod("0000000000000") && !barkod(""));
t("pahalı olan gizlenir, ucuz kalır", giz([u("sportive", 100, { S: "a", M: "b" }), u("puma", 200, { S: "a", M: "b" })]) === "puma");
t("sıra sonucu değiştirmez", giz([u("puma", 200, { S: "a", M: "b" }), u("sportive", 100, { S: "a", M: "b" })]) === "puma");
t("ucuzda olmayan beden pahalıda varsa pahalı da kalır", giz([u("sportive", 100, { S: "a" }), u("puma", 200, { S: "a", M: "b" })]) === "");
t("bedenleri iki ucuz mağaza birlikte karşılıyorsa gizlenir", giz([u("sportive", 100, { S: "a" }), u("sporthink", 150, { M: "b", S: "a" }), u("puma", 200, { S: "a", M: "b" })]) === "puma");
t("ucuzda beden tükenince (yalnız barkodu kalınca) pahalı geri gelir", giz([u("sportive", 100, { S: "a" }, { bk: ["a", "b"] }), u("puma", 200, { M: "b" })]) === "");
t("ucuz ürün tamamen tükenince (feed'de yok) pahalı geri gelir", giz([u("puma", 200, { S: "a", M: "b" })]) === "");
t("ucuz olan pahalanınca yer değişir", giz([u("sportive", 300, { S: "a" }), u("puma", 200, { S: "a" })]) === "sportive");
t("barkodu farklı ürün (başka renk) adı aynı olsa da eşleşmez", giz([u("sportive", 100, { S: "a" }, { n: "Suede" }), u("puma", 200, { S: "c" }, { n: "Suede" })]) === "");
t("aynı mağazanın iki ürünü birbirini gizlemez", giz([u("puma", 100, { S: "a" }), u("puma", 200, { S: "a" })]) === "");
t("fiyat eşitse biri kalır: bedeni çok olan", giz([u("sportive", 100, { S: "a" }), u("sporthink", 100, { S: "a", M: "b" })]) === "sportive");
t("fiyat ve beden eşitse markanın kendi mağazası kalır", giz([u("sportive", 100, { S: "a" }), u("puma", 100, { S: "a" })]) === "sportive");
t("bedeni bilinmeyen ucuz ürün, bedeni bilinen ürünü gizlemez", giz([u("fitmoda", 50, { STD: "a" }), u("puma", 200, { S: "a" })]) === "");
t("bedensiz ürün (çanta): STD ile OSFA aynı sayılır, pahalı gizlenir", giz([u("fitmoda", 50, { STD: "a" }), u("puma", 200, { OSFA: "a" })]) === "puma");
t("bedeni sayfadan okunan mağaza (tek barkod): bedenler adıyla karşılaştırılır, 37,5 = 37.5", giz([u("columbia", 100, {}, { sz: ["37", "37,5"], bk: ["a"], bs: [["STD", "a"]] }), u("sportive", 200, { 37: "a", "37.5": "b" })]) === "sportive" &&
  giz([u("columbia", 100, {}, { sz: ["37"], bk: ["a"], bs: [["STD", "a"]] }), u("sportive", 200, { 37: "a", 38: "b" })]) === "");
t("bedeni bilinmeyen pahalı ayakkabı: ucuzda 3 beden varsa gizlenir, 1-2 beden kaldıysa kalır", giz([u("sporthink", 100, { 40: "a", 41: "b", 42: "c" }, { p: "ayakkabi" }), u("fitmoda", 200, { STD: "a" }, { p: "ayakkabi", n: "Sneaker" })]) === "fitmoda" &&
  giz([u("sporthink", 100, { 40: "a", 41: "b" }, { p: "ayakkabi" }), u("fitmoda", 200, { STD: "a" }, { p: "ayakkabi", n: "Sneaker" })]) === "");
const ad = (now, kd, ek) => u("ayakkabidunyasi", now, {}, Object.assign({ sz: ["STD"], bk: [], bs: [], kd }, ek));
t("model kodu: barkodsuz mağazanın pahalı ürünü gizlenir, ucuzu bedenli ürünü gizlemez", giz([u("sporthink", 100, { 40: "a" }, { kd: "puma:39745801" }), ad(200, "puma:39745801")]) === "ayakkabidunyasi" &&
  giz([u("sporthink", 100, { 40: "a" }, { kd: "puma:39745801" }), ad(50, "puma:39745801")]) === "");
t("model kodu: aynı mağazada iki ürünü gösteren kod kullanılmaz", giz([u("sporthink", 100, { 40: "a" }, { kd: "puma:X12345" }), ad(200, "puma:X12345"), ad(210, "puma:X12345")]) === "");
t("model kodu: kodu olmayan mağaza kodu barkod eşinden alır", giz([u("flo", 90, { 40: "a" }), u("sporthink", 300, { 40: "a", 41: "b" }, { kd: "puma:39745801" }), ad(200, "puma:39745801")]) === "ayakkabidunyasi");
{ const ST = require("./stores.json"), c = s => ST.find(x => x.store === s), k = (s, m, v) => modelKodu(c(s), m, () => v);
  t("model kodu: mağazaların yazımları aynı koda çıkar", k("ayakkabidunyasi", "adidas", "2008f35539") === "adidas:F35539" && k("sporthink", "adidas", "F35539") === "adidas:F35539" && k("sportive", "adidas", "adidas Adilette Erkek Beyaz Terlik F35539") === "adidas:F35539" &&
    k("puma", "PUMA", "405802_01") === "puma:40580201" && k("ayakkabidunyasi", "Puma", "220240580201") === "puma:40580201" && k("sportive", "Skechers", "Skechers Retro Çocuk Sneaker 403857L WNVY") === "skechers:403857LWNVY" && k("ayakkabidunyasi", "Skechers", "2080403857lwnvy") === "skechers:403857LWNVY");
  t("model kodu: Taç ve Linens ortak stok kodu", k("tac", "Taç", "1000013325") === k("linens", "", "1000013325") && k("tac", "Taç", "1000013325")); }

// ---- Bütün hat: Sportive (ucuz) ve Puma (pahalı) aynı barkodlarla
const ROOT = path.join(__dirname, "..", ".."), D = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-ayni-"));
try {
  for (const d of ["tools", "data", "assets"]) fs.cpSync(path.join(ROOT, d), path.join(D, d), { recursive: true, filter: s => !/[\\/]data[\\/]katalog([\\/]|$)/.test(s) });
  fs.writeFileSync(path.join(D, "tools/feed/stores.json"), JSON.stringify(require("./stores.json").filter(c => /^(sportive|puma)$/.test(c.store))));
  const ean = n => { const g = "86900000" + String(n).padStart(4, "0"); for (let i = 0; i < 10; i++) if (barkod(g + i)) return g + i; };
  fs.writeFileSync(path.join(D, "sahte.js"), `const L = ${JSON.stringify([
    // [mağaza, ürün, ad, beden, barkod, eski, şimdi]
    ["sportive", 1, "Suede Erkek Siyah Sneaker", "41", ean(1), 4000, 2000], ["sportive", 1, "Suede Erkek Siyah Sneaker", "42", ean(2), 4000, 2000],
    ["puma", 1, "Suede Erkek Siyah Sneaker", "41", ean(1), 5000, 2500], ["puma", 1, "Suede Erkek Siyah Sneaker", "42", ean(2), 5000, 2500],
    ["sportive", 2, "Runner Erkek Koşu Ayakkabısı", "41", ean(3), 3000, 1500], ["puma", 2, "Runner Erkek Koşu Ayakkabısı", "41", ean(3), 3400, 1700], ["puma", 2, "Runner Erkek Koşu Ayakkabısı", "44", ean(4), 3400, 1700],
    ["puma", 3, "Palermo Erkek Sneaker", "41", ean(5), 3400, 1700]])};
    global.fetch = async url => { const m = url.match(/\\/([a-z]+)\\.xml$/)[1], yok = process.env.TUKENDI === "1"; return new Response("<rss>" + L.filter(x => x[0] === m && !(yok && m === "sportive" && x[1] === 1)).map(([s, i, ad, b, g, e, n]) =>
      "<item><g:id>" + s + i + b + "</g:id><title>" + ad + "</title><description>d</description><link>https://ad.reklm.com/aff_c?offer_id=1&amp;aff_id=2&amp;url=" + encodeURIComponent("https://www." + s + ".com/urun-" + i) + "</link><g:image_link>https://cdn." + s + ".com/" + i + ".jpg</g:image_link><g:price>" + e + " TRY</g:price><g:sale_price>" + n + " TRY</g:sale_price><g:availability>in stock</g:availability><g:brand>Puma</g:brand><g:item_group_id>g" + i + "</g:item_group_id><g:product_type>Erkek &gt; Ayakkabı</g:product_type><g:color>Siyah</g:color><g:size>" + b + "</g:size><g:gtin>" + g + "</g:gtin><g:gender>male</g:gender></item>").join("") + "</rss>", { status: 200 }); };`);
  // Puma'nın 1. ürünü bu okumada düştü: bedenleriyle özel alarma girerdi
  const hist = () => fs.writeFileSync(path.join(D, "h.json"), JSON.stringify({ v: 1, seen: {}, p: { puma: { "https://www.puma.com/urun-1": [[1, 3000]], "https://www.puma.com/urun-3": [[1, 2000]] } } }));
  const calis = ek => { hist(); fs.rmSync(path.join(D, "data/katalog"), { recursive: true, force: true }); fs.mkdirSync(path.join(D, "data/katalog"), { recursive: true });
    const log = execFileSync("node", ["-r", path.join(D, "sahte.js"), path.join(D, "tools/feed/run.js")], { cwd: D, encoding: "utf8", env: Object.assign({}, process.env, { FEED_BASE: "https://feed.reklamaction.com/123/abcdef0123/", HISTORY_FILE: path.join(D, "h.json"), DUSEN_FILE: path.join(D, "d.json"), ZORLA: "1", GITHUB_OUTPUT: "" }, ek) });
    const w = {}; for (const f of fs.readdirSync(path.join(D, "data/katalog")).filter(f => /\.js$/.test(f))) new Function("window", fs.readFileSync(path.join(D, "data/katalog", f), "utf8"))(w);
    new Function("window", fs.readFileSync(path.join(D, "data/products.js"), "utf8"))(w);
    const ac = K => Object.entries(K || {}).flatMap(([k, o]) => o.r.map(a => k.split("|")[0] + (o.ub + a[3]).match(/urun-(\d)/)[1])).sort().join(" ");
    return { log, kat: ac(w.KATALOG), giz: ac(w.KATGIZLI), I: w.KATINDEX, dip: (w.DEALS || []).filter(x => /^(puma|sportive)$/.test(x.s)).map(x => x.s + x.u.match(/urun-(\d)/)[1]).sort().join(" "), dus: JSON.parse(fs.readFileSync(path.join(D, "d.json"), "utf8")).d }; };
  const a = calis({}), b = calis({ TUKENDI: "1" });
  t("hat: pahalı Puma 1 katalogda yok; 44 bedeni yalnız onda olan Puma 2 duruyor", a.kat === "puma2 puma3 sportive1 sportive2", a.kat);
  t("hat: dip listesinde de yok", a.dip === "puma2 puma3 sportive1 sportive2", a.dip);
  t("hat: gizlenen ürün gizli.js'te, dizinde sayısı var, mağaza sayımına girmiyor", a.giz === "puma1" && a.I.gz === 1 && a.I.m.puma.ayakkabi === 2, a.giz + " " + JSON.stringify(a.I.m));
  { const p1 = a.dus.find(x => x.u.endsWith("urun-1")), p3 = a.dus.find(x => x.u.endsWith("urun-3"));
    t("hat: gizlenenin favori düşüş bildirimi sürer, özel alarma girmez", p1 && !p1.szt && p3 && p3.szt, JSON.stringify(a.dus)); }
  t("hat: ucuz tükenince pahalı bir sonraki güncellemede kendiliğinden geri gelir", b.kat === "puma1 puma2 puma3 sportive2" && b.dip === b.kat && b.giz === "" && !b.I.gz, b.kat + " | " + b.dip + " | " + b.giz);
  { process.env.ALARM_DENEME = "1"; calis({}); const B = require("./bildir.js"), p = B.pidOf("https://www.puma.com/urun-1");
    t("bildirim: gizlenen ürünün son fiyatı bildirim sunucusuna gider", B.katalogFiyat([p], path.join(D, "data/katalog"))[p] === 2500); }
} catch (e) { t("hat çalıştı", false, String(e.stderr || e.stack || e).slice(-900)); }
fs.rmSync(D, { recursive: true, force: true });
let k = 0; T.forEach(([ad, ok, ek]) => { if (!ok) k++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || !ek ? "" : " · " + ek)); });
console.log(k ? k + " test kaldı" : "hepsi geçti (" + T.length + ")"); process.exit(k ? 1 : 0);
