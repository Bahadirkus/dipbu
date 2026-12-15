/* Süzgeç dizini: katalogdaki bütün ürünlerin YALNIZCA süzmeye yarayan alanları, tek dosyada.
   Amaç: "Tüm ürünler"de süzgeç ya da sıralama açılınca 220 katalog dosyasının tamamını indirmek yerine
   bu tek dosyayla kesin sayıyı ve sırayı hemen bulmak; görünen sayfa için yalnızca gereken dosyalar istenir.
   Kullanım: node tools/build-suzgec.js <katalog klasörü> [data/products.js]
   Çıktı: <katalog klasörü>/suzgec.js   (yayın sırasında üretilir, depoya girmez)
   Satır: [fiyat, eski fiyat (0 = indirim yok), cinsiyet, bedenler ("|" ile; bedenlerde virgül olabiliyor: 36,5), marka sırası, dip listesindeki sırası?]
   Satırların sırası katalog dosyalarındaki sırayla birebir aynıdır: p = [[kategori, parça, adet], ...]. */
const fs = require("fs"), path = require("path");
const DIR = process.argv[2] || "data/katalog", PJS = process.argv[3] || "data/products.js";
if (!fs.existsSync(DIR)) { console.log("süzgeç dizini: katalog klasörü yok, atlandı"); process.exit(0); }
const w = {};
const dosyalar = fs.readdirSync(DIR).filter(f => /\.js$/.test(f) && f !== "index.js" && f !== "suzgec.js");
dosyalar.forEach(f => { new Function("window", fs.readFileSync(path.join(DIR, f), "utf8"))(w); });
const K = w.KATALOG || {};
// Dip listesi: adres → DEALS içindeki sıra (istemci bu sırayla ölçümlü kaydı bulur; imza tutmazsa kullanmaz)
let dipSira = new Map(), dk = "";
if (fs.existsSync(PJS)) {
  const pw = {}; new Function("window", fs.readFileSync(PJS, "utf8"))(pw);
  (pw.DEALS || []).forEach((x, i) => { if (x && x.u) dipSira.set(x.u, i); });
  dk = String(pw.PRODUCTS_SEEN_AT || "") + "|" + (pw.DEALS || []).length;
}
const m = {}; let toplam = 0, dipli = 0;
Object.keys(K).sort().forEach(k => {
  const [s, p, i] = k.split("|"), d = K[k], part = +(i || 1);
  const o = m[s] || (m[s] = { b: [], p: [], r: [], at: String(d.at || "") });
  if (String(d.at || "") > o.at) o.at = String(d.at || "");
  o.p.push([p, part, d.r.length]);
  d.r.forEach(a => {
    const marka = a[7] || "";
    let bi = o.b.indexOf(marka); if (bi < 0) { bi = o.b.length; o.b.push(marka); }
    const row = [a[1], a[2] || 0, a[5] || "", (a[6] || []).join("|"), bi];
    const di = dipSira.get(d.ub + a[3]); if (di != null) { row.push(di); dipli++; }
    o.r.push(row); toplam++;
  });
});
// Parça sırası: kategori adı, sonra parça numarası (anahtar sıralaması "x|y|10" < "x|y|2" yanlışını düzeltir)
Object.values(m).forEach(o => {
  let bas = 0; const dil = o.p.map(e => { const d = { e, r: o.r.slice(bas, bas + e[2]) }; bas += e[2]; return d; });
  dil.sort((a, b) => a.e[0] < b.e[0] ? -1 : a.e[0] > b.e[0] ? 1 : a.e[1] - b.e[1]);
  o.p = dil.map(d => d.e); o.r = [].concat.apply([], dil.map(d => d.r));
});
const js = "/* Dipbu süzgeç dizini · " + toplam + " ürün · tools/build-suzgec.js yazar, elle düzenlenmez. */\nwindow.KATSUZ = " +
  JSON.stringify({ n: toplam, dk, m }) + ";\n";
fs.writeFileSync(path.join(DIR, "suzgec.js"), js);
console.log("süzgeç dizini: " + toplam + " ürün, " + Object.keys(m).length + " mağaza, dip eşleşen " + dipli + ", " + Math.round(js.length / 1024) + " KB (gzip ~" + Math.round(require("zlib").gzipSync(js, { level: 9 }).length / 1024) + " KB)");
