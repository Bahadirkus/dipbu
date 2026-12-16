/* Süzgeç dizini: katalogdaki bütün ürünlerin YALNIZCA süzmeye yarayan alanları, tek dosyada.
   Amaç: "Tüm ürünler"de süzgeç ya da sıralama açılınca 220 katalog dosyasının tamamını indirmek yerine
   bu tek dosyayla kesin sayıyı ve sırayı hemen bulmak; görünen sayfa için yalnızca gereken dosyalar istenir.
   Kullanım: node tools/build-suzgec.js <katalog klasörü> [data/products.js]
   Çıktı: <katalog klasörü>/suzgec.js   (yayın sırasında üretilir, depoya girmez)
   Satır: [fiyat, eski fiyat (0 = indirim yok), cinsiyet, bedenler ("|" ile; bedenlerde virgül olabiliyor: 36,5), marka sırası,
           dip listesindeki sırası (yoksa -1), alt tür sırası (yoksa 0), renk maskesi (tools/renk.js), model (aynı modelin renkleri; varsa)] — sondaki boş alanlar yazılmaz.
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
/* Alt türler: çok büyük kategorilerde (takı & saat 12 bin, ayakkabı 11 bin, pantolon 9 bin ürün) aranan
   şeyi bulmak için ürün adından okunan tür. Kural: yalnızca adında türü AÇIKÇA yazan ürün etiketlenir
   ("Kadın Kol Saati" → Saat); adı belirsiz olan ("Siyah Deri Erkek Ayakkabı") etiketsiz kalır ve yalnızca
   "Hepsi"nde görünür — tahminle tür yazılmaz. Sıra önemlidir: ilk uyan kural geçerlidir
   ("Jean Şort" → Şort, "Kol Saati ve Kolye Seti" → Saat). 50 üründen azı olan tür hiç gösterilmez. */
const duz = s2 => String(s2).toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ");
const ALT = {
  taki: [["saat", "Saat", { test: t => /\bkol saati\b/.test(t) || (/\bsaat(i)?\b/.test(t) && !/\b(kordon|kayis)/.test(t)) }], ["kolye", "Kolye", /\bkolye\b/], ["kupe", "Küpe", /\bkupe\b/], ["bileklik", "Bileklik", /\b(bileklik|bilezik)\b/], ["yuzuk", "Yüzük", /\byuzuk\b/]],
  ayakkabi: [["krampon", "Krampon & halı saha", /\b(krampon|hali saha)\b/], ["terlik", "Terlik & sandalet", /\b(terlik|sandalet|parmak arasi)\b/], ["topuklu", "Topuklu", /\b(topuklu|stiletto)\b/],
    ["babet", "Babet", /\bbabet\b/], ["loafer", "Loafer & klasik", /\b(loafer|makosen|oxford|klasik ayakkabi)/], ["outdoor", "Outdoor", /\b(outdoor|trekking)\b/],
    ["sneaker", "Sneaker & spor", /\b(sneaker|spor ayakkabi|kosu ayakkabi|yuruyus ayakkabi|basketbol ayakkabi|tenis ayakkabi)/]],
  pantolon: [["sort", "Şort", /\b(sort|bermuda)\b/], ["jean", "Jean", /\b(jean|kot|denim)\b/], ["esofman", "Eşofman altı", /\besofman\b/], ["tayt", "Tayt", /\btayt\b/], ["kargo", "Kargo", /\bkargo\b/], ["chino", "Chino", /\bchino\b/]]
};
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
const altSay = {};   // kategori → tür sırası → adet
const altBul = (p, ad) => { const k = ALT[p]; if (!k) return 0; const t = duz(ad); for (let i = 0; i < k.length; i++) if (k[i][2].test(t)) return i + 1; return 0; };
const m = {}; let toplam = 0, dipli = 0, renkli = 0;
Object.keys(K).sort().forEach(k => {
  const [s, p, i] = k.split("|"), d = K[k], part = +(i || 1);
  const o = m[s] || (m[s] = { b: [], p: [], r: [], at: String(d.at || "") });
  if (String(d.at || "") > o.at) o.at = String(d.at || "");
  o.p.push([p, part, d.r.length]);
  d.r.forEach(a => {
    const marka = a[7] || "";
    let bi = o.b.indexOf(marka); if (bi < 0) { bi = o.b.length; o.b.push(marka); }
    const row = [a[1], a[2] || 0, a[5] || "", (a[6] || []).join("|"), bi];
    const di = dipSira.get(d.ub + a[3]), at = altBul(p, a[0]);
    if (di != null) dipli++;
    if (at) (altSay[p] = altSay[p] || {})[at] = ((altSay[p] || {})[at] || 0) + 1;
    const rk = renkBul(a[9], a[0]); if (rk) renkli++;
    row._e = { di: di != null ? di : -1, at, rk, md: a[10] || "", p, ad: aramaMetni(a[0], d.ub + a[3]) };           // ek alanlar: alt türler numaralandıktan sonra satıra yazılır
    o.r.push(row); toplam++;
  });
});
// Parça sırası: kategori adı, sonra parça numarası (anahtar sıralaması "x|y|10" < "x|y|2" yanlışını düzeltir)
Object.values(m).forEach(o => {
  let bas = 0; const dil = o.p.map(e => { const d = { e, r: o.r.slice(bas, bas + e[2]) }; bas += e[2]; return d; });
  dil.sort((a, b) => a.e[0] < b.e[0] ? -1 : a.e[0] > b.e[0] ? 1 : a.e[1] - b.e[1]);
  o.p = dil.map(d => d.e); o.r = [].concat.apply([], dil.map(d => d.r));
});
// 50 üründen az türler kaldırılır; kalanlar yeniden numaralanır
const t = {};
Object.keys(ALT).forEach(p => {
  const kalan = ALT[p].map((k, i) => ({ k, eski: i + 1, n: (altSay[p] || {})[i + 1] || 0 })).filter(e => e.n >= 50);
  const yeni = {}; kalan.forEach((e, i) => { yeni[e.eski] = i + 1; });
  if (kalan.length >= 2) t[p] = kalan.map(e => [e.k[0], e.k[1]]);
  Object.values(m).forEach(o => o.r.forEach(r => { if (r._e.p === p && r._e.at) r._e.at = kalan.length >= 2 ? (yeni[r._e.at] || 0) : 0; }));
});
// Ek alanlar satıra yazılır; sondaki boşlar (renk 0, alt tür 0, dip -1) atılır. Arama metinleri ayrı dosyaya, aynı sırayla.
const adlar = {};
Object.keys(m).forEach(s2 => { adlar[s2] = m[s2].r.map(r => r._e.ad); });
Object.values(m).forEach(o => o.r.forEach(r => {
  const e = r._e; delete r._e;
  if (e.md) r.push(e.di, e.at, e.rk || 0, e.md); else if (e.rk) r.push(e.di, e.at, e.rk); else if (e.at) r.push(e.di, e.at); else if (e.di >= 0) r.push(e.di);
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
console.log("alt türler: " + Object.keys(t).map(p => p + " → " + t[p].map((e, i) => e[1] + " " + ((altSay[p] || {})[ALT[p].findIndex(k => k[0] === e[0]) + 1] || 0)).join(", ")).join(" · "));
console.log("renk: " + renkli + " üründe çözüldü (%" + Math.round(renkli / Math.max(1, toplam) * 100) + ")");
console.log("süzgeç dizini: " + toplam + " ürün, " + Object.keys(m).length + " mağaza, dip eşleşen " + dipli + ", " + Math.round(js.length / 1024) + " KB (gzip ~" + Math.round(require("zlib").gzipSync(js, { level: 9 }).length / 1024) + " KB)");
