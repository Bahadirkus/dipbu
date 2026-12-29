/* Pull request kapısı: uygulamanın kodu (assets/app.js) ya da görünümü (assets/style.css) değişip sürüm numarası artmadıysa durdurur.
   PR 256'da (29 Aralık 2026) unutuldu: paket eski sürüm koduyla çıktı, sitede de eski dosya önbellekte kalabilirdi.
   node tools/surum-kapisi.js [önceki commit] [yeni commit] */
const { execFileSync } = require("child_process"), [once = "HEAD^1", yeni = "HEAD"] = process.argv.slice(2);
const oku = (c, f) => execFileSync("git", ["show", c + ":" + f], { maxBuffer: 1e9 }).toString();
const surum = c => { const h = oku(c, "index.html"), v = (/var V = "(\d+)"/.exec(h) || [])[1], s = (/assets\/style\.css\?v=(\d+)/.exec(h) || [])[1];
  if (!v || v !== s) { console.log("::error::index.html'de iki sürüm numarası farklı ya da yok (var V: " + v + ", style.css: " + s + "), commit " + c); process.exit(1); } return +v; };
const degisen = ["assets/app.js", "assets/style.css"].filter(f => oku(once, f) !== oku(yeni, f)), a = surum(once), b = surum(yeni);
if (b < a || (degisen.length && b === a)) { console.log("::error::" + (b < a ? "Sürüm numarası geriledi: " + a + " → " + b : degisen.join(" ve ") + " değişti ama sürüm numarası " + a + " kaldı. index.html'de var V ve style.css?v= artırılıp node tools/build-pages.js çalıştırılmalı")); process.exit(1); }
console.log("sürüm: " + a + " → " + b + (degisen.length ? ", değişen: " + degisen.join(", ") : ", uygulama kodu değişmedi"));
