/* Süzgeç dizini: katalogdaki bütün ürünlerin YALNIZCA süzmeye yarayan alanları, tek dosyada.
   Amaç: "Tüm ürünler"de süzgeç ya da sıralama açılınca 220 katalog dosyasının tamamını indirmek yerine
   bu tek dosyayla kesin sayıyı ve sırayı hemen bulmak; görünen sayfa için yalnızca gereken dosyalar istenir.
   Kullanım: node tools/build-suzgec.js <katalog klasörü> [data/products.js]
   Çıktı: <katalog klasörü>/suzgec.js   (yayın sırasında üretilir, depoya girmez)
   Satır: [fiyat, eski fiyat (0 = indirim yok), cinsiyet, bedenler ("|" ile; bedenlerde virgül olabiliyor: 36,5), marka sırası,
           dip listesindeki sırası (yoksa -1), alt tür sırası (KATSUZ.t[kategori] içinde, 1'den; yoksa 0), renk maskesi (tools/renk.js), model (aynı modelin renkleri; varsa), ödenecek tutar (yalnızca fiyat sepette
           geçerliyse; o zaman ilk alan etiket fiyatıdır)] — sondaki boş alanlar yazılmaz.
   İlk alan etiket fiyatıdır, çünkü sürüm 222-225 (telefondaki paketler dahil) yüklenen ürünün etiketiyle karşılaştırır; tutmazsa dizini
   bırakıp süzülmemiş listeyi gösterir. Alanların anlamı bu yüzden değiştirilmez, yeni bilgi sona eklenir.
   Satırların sırası katalog dosyalarındaki sırayla birebir aynıdır: p = [[kategori, parça, adet], ...]. */
const fs = require("fs"), path = require("path"), { renkBul, PALET } = require("./renk.js");
const DIR = process.argv[2] || "data/katalog", PJS = process.argv[3] || "data/products.js";
if (!fs.existsSync(DIR)) { console.log("süzgeç dizini: katalog klasörü yok, atlandı"); process.exit(0); }
const w = {};
const dosyalar = fs.readdirSync(DIR).filter(f => /\.js$/.test(f) && f !== "index.js" && f !== "suzgec.js" && f !== "adlar.js" && !f.startsWith("renk-"));
dosyalar.forEach(f => { new Function("window", fs.readFileSync(path.join(DIR, f), "utf8"))(w); });
const K = w.KATALOG || {};
// Dip listesi: adres → DEALS içindeki sıra (istemci bu sırayla ölçümlü kaydı bulur; imza tutmazsa kullanmaz)
let dipSira = new Map(), dk = "";
if (fs.existsSync(PJS)) {
  const pw = {}; new Function("window", fs.readFileSync(PJS, "utf8"))(pw);
  (pw.DEALS || []).forEach((x, i) => { if (x && x.u) dipSira.set(x.u, i); });
  dk = String(pw.PRODUCTS_SEEN_AT || "") + "|" + (pw.DEALS || []).length;
}
/* Alt türler (tools/alt-tur.js): ürün adında açıkça yazan tür, kelime sınırıyla; kategoride en az 20 ürünü olan tür çip olur,
   kategori başına en çok 8. Liste her yayında bütün katalogdan yeniden seçilir (günlük ürün yenilemesi de yayını tetikler). */
const { ALT, altSec } = require("./alt-tur.js");
/* Arama metni (adlar.js): ürün adı + ürün adresindeki kelimeler (renk çoğu mağazada yalnızca adreste yazar).
   İstemcinin aramasıyla (app.js qText) aynı malzeme; adresteki kelimelerden adda zaten geçenler atılır (yalnız boyut;
   aranan kelime boşluk içermediği için iki kelimenin sınırında eşleşme olmaz, sonuç değişmez). İstemci küçültüp
   Türkçe harfleri sadeleştirir (norm); burada aynı norm ile yalnızca tekrar ayıklanır. */
const TRMAP = { "ı": "i", "ş": "s", "ğ": "g", "ü": "u", "ö": "o", "ç": "c", "â": "a", "î": "i", "û": "u" };
const normA = x => String(x).toLocaleLowerCase("tr-TR").replace(/[ışğüöçâîû]/g, ch => TRMAP[ch]).replace(/['’`]/g, "");
const aramaMetni = (ad, u) => {
  const yol = String(u).replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/[^A-Za-z0-9ığüşöçİĞÜŞÖÇ]+/g, " ").trim();
  // 5+ haneli salt sayılar (adresteki stok ve ürün numaraları) alınmaz: dosyanın yarısını tutuyordu, kimse onlarla aramıyor
  const adK = new Set(normA(ad).split(/\s+/)), ek = yol.split(/\s+/).filter(w => w && !/^\d{5,}$/.test(w) && !adK.has(normA(w)));
  return String(ad) + (ek.length ? "\u0001" + ek.join(" ") : "");
};
// Önce her kategorinin bütün ürün adları: tür listesi kategorinin tamamına göre seçilir (en az 20, en çok 8)
const katAdlar = {};
// Aynı modelin renkleri (a[10]) listede tek kart: tür sayımında da bir kez sayılır (app.js cntM ile aynı anahtar)
Object.keys(K).forEach(k => { const [s, p] = k.split("|"); if (ALT[p]) (katAdlar[p] = katAdlar[p] || []).push(...K[k].r.map(a => [a[0], a[10] ? s + "|" + a[10] : ""])); });
const SEC = {}, t = {};
Object.keys(katAdlar).forEach(p => { SEC[p] = altSec(p, katAdlar[p]); if (SEC[p].liste.length) t[p] = SEC[p].liste.map(e => [e[0], e[1]]); });
const altBul = (p, ad) => { const S = SEC[p]; if (!S || !S.liste.length) return 0; const c = S.kodu(ad); return c ? S.liste.findIndex(e => e[0] === c) + 1 : 0; };
const m = {}; let toplam = 0, dipli = 0, renkli = 0;
Object.keys(K).sort().forEach(k => {
  const [s, p, i] = k.split("|"), d = K[k], part = +(i || 1);
  const o = m[s] || (m[s] = { b: [], p: [], r: [], at: String(d.at || "") });
  if (String(d.at || "") > o.at) o.at = String(d.at || "");
  o.p.push([p, part, d.r.length]);
  d.r.forEach(a => {
    const marka = a[7] || "";
    let bi = o.b.indexOf(marka); if (bi < 0) { bi = o.b.length; o.b.push(marka); }
    const et = a[12] > a[1] ? a[12] : 0, row = [et || a[1], a[2] || 0, a[5] || "", (a[6] || []).join("|"), bi];
    const di = dipSira.get(d.ub + a[3]), at = altBul(p, a[0]);
    if (di != null) dipli++;
    const rk = renkBul(a[9], a[0]); if (rk) renkli++;
    row._e = { di: di != null ? di : -1, at, rk, md: a[10] || "", bp: et ? a[1] : 0, p, ad: aramaMetni(a[0], d.ub + a[3]) };           // ek alanlar: alt türler numaralandıktan sonra satıra yazılır
    o.r.push(row); toplam++;
  });
});
// Parça sırası: kategori adı, sonra parça numarası (anahtar sıralaması "x|y|10" < "x|y|2" yanlışını düzeltir)
Object.values(m).forEach(o => {
  let bas = 0; const dil = o.p.map(e => { const d = { e, r: o.r.slice(bas, bas + e[2]) }; bas += e[2]; return d; });
  dil.sort((a, b) => a.e[0] < b.e[0] ? -1 : a.e[0] > b.e[0] ? 1 : a.e[1] - b.e[1]);
  o.p = dil.map(d => d.e); o.r = [].concat.apply([], dil.map(d => d.r));
});
// Ek alanlar satıra yazılır; sondaki boşlar (renk 0, alt tür 0, dip -1) atılır. Arama metinleri ayrı dosyaya, aynı sırayla.
const adlar = {};
Object.keys(m).forEach(s2 => { adlar[s2] = m[s2].r.map(r => r._e.ad); });
Object.values(m).forEach(o => o.r.forEach(r => {
  const e = r._e; delete r._e;
  if (e.bp) r.push(e.di, e.at, e.rk || 0, e.md, e.bp); else if (e.md) r.push(e.di, e.at, e.rk || 0, e.md); else if (e.rk) r.push(e.di, e.at, e.rk); else if (e.at) r.push(e.di, e.at); else if (e.di >= 0) r.push(e.di);
}));
const js = "/* Dipbu süzgeç dizini · " + toplam + " ürün · tools/build-suzgec.js yazar, elle düzenlenmez. */\nwindow.KATSUZ = " +
  JSON.stringify({ n: toplam, dk, t, rk: PALET, m }) + ";\n";
fs.writeFileSync(path.join(DIR, "suzgec.js"), js);
/* adlar.js: yalnızca yazıyla aramada iner (süzgeç ve kategori ekranları ödemez). imza: süzgeç dizinine ait olduğunu
   doğrular (satır sayıları birebir aynı olmalı); tutmazsa istemci eski yola döner. */
const imza = Object.keys(m).sort().map(s2 => s2 + ":" + m[s2].r.length).join(",");
const jsAd = "/* Dipbu arama metinleri · " + toplam + " ürün · tools/build-suzgec.js yazar, elle düzenlenmez. Sıra suzgec.js ile aynı. */\nwindow.KATAD = " +
  JSON.stringify({ imza, m: adlar }) + ";\n";
fs.writeFileSync(path.join(DIR, "adlar.js"), jsAd);
console.log("arama metinleri: " + Math.round(jsAd.length / 1024) + " KB (gzip ~" + Math.round(require("zlib").gzipSync(jsAd, { level: 9 }).length / 1024) + " KB)");
console.log("alt türler: " + Object.keys(t).map(p => p + " → " + SEC[p].liste.map(e => e[1] + " " + e[2]).join(", ")).join(" · "));
console.log("alt türsüz kategori: " + Object.keys(ALT).filter(p => !t[p]).map(p => p + " (" + (katAdlar[p] || []).length + " ürün)").join(", "));
console.log("renk: " + renkli + " üründe çözüldü (%" + Math.round(renkli / Math.max(1, toplam) * 100) + ")");
console.log("süzgeç dizini: " + toplam + " ürün, " + Object.keys(m).length + " mağaza, dip eşleşen " + dipli + ", " + Math.round(js.length / 1024) + " KB (gzip ~" + Math.round(require("zlib").gzipSync(js, { level: 9 }).length / 1024) + " KB)");
