/* Adres formunun il / ilçe / mahalle listeleri: data/adres/iller.js ve 01.js … 81.js.
   Kaynak: turkey-neighbourhoods (npm, MIT; PTT listesi). Liste nadiren değişir; yenilemek için:
   npm pack turkey-neighbourhoods && tar xzf turkey-neighbourhoods-*.tgz && node tools/build-adres.js package */
const fs = require("fs"), path = require("path");
const kok = process.argv[2]; if (!kok) { console.error("Kullanım: node tools/build-adres.js <paket klasörü>"); process.exit(2); }
const oku = f => JSON.parse(fs.readFileSync(path.join(kok, "src/data", f + ".json"), "utf8"));
const ad = oku("cityNamesByCode"), mah = oku("neighbourhoodsByDistrictAndCityCode"), OUT = path.join(__dirname, "..", "data", "adres");
const tr = (a, b) => a.localeCompare(b, "tr"), not = "/* tools/build-adres.js yazar, elle düzenlenmez. */\n";
fs.mkdirSync(OUT, { recursive: true });
const iller = Object.keys(ad).sort().map(k => [k, ad[k], Object.keys(mah[k]).sort(tr)]).sort((a, b) => tr(a[1], b[1]));
let n = 0;
for (const [k, , ilce] of iller) {
  const o = {}; ilce.forEach(i => { o[i] = [...new Set(mah[k][i])].sort(tr); n += o[i].length; if (!o[i].length) throw new Error("boş ilçe: " + k + " " + i); });
  fs.writeFileSync(path.join(OUT, k + ".js"), not + "(window.ADRES_MAH = window.ADRES_MAH || {})[" + JSON.stringify(k) + "] = " + JSON.stringify(o) + ";\n");
}
fs.writeFileSync(path.join(OUT, "iller.js"), not + "window.ADRES_IL = " + JSON.stringify(iller) + ";\n");
console.log(iller.length + " il, " + iller.reduce((t, x) => t + x[2].length, 0) + " ilçe, " + n + " mahalle");
