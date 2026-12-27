// Depo kökündeki siteyi www/ klasörüne kopyalar (uygulamanın paket içi kopyası).
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(__dirname, "www");
const FILES = ["index.html", "manifest.webmanifest", "gizlilik.html", "destek.html"];
const DIRS = ["assets", "data"];
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
// data/gorsel ve data/maske yalnız sunucu içindir, pakete girmez. data/katalog da girmez: uygulama katalog parçalarını her zaman dipbu.app'ten, o anki hâliyle indirir
for (const d of DIRS) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true, filter: (src) => !/[\\/]data[\\/](katalog|gorsel|maske)([\\/]|$)/.test(src) });
// Yüz tarama dosyaları pakete girer (22 Aralık 2026): açılışta internetten ~6,6 MB inmesin. MediaPipe npm paketinden,
// model mobile/mp/'den (Google'ın face_landmarker.task dosyası, float16/1; SHA-256 64184e229b263107…bc9ff, 3.758.596 bayt).
const MP = path.join(__dirname, "node_modules", "@mediapipe", "tasks-vision"), MPOUT = path.join(OUT, "assets", "mp");
fs.mkdirSync(path.join(MPOUT, "wasm"), { recursive: true });
for (const f of ["vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm"]) fs.copyFileSync(path.join(MP, f), path.join(MPOUT, f));
fs.copyFileSync(path.join(__dirname, "mp", "face_landmarker.task"), path.join(MPOUT, "face_landmarker.task"));
// Mağaza oyunu (mobile/OYUN.md): mobile/oyun/ varsa pakete girer ve uygulamada düğmesi görünür; yoksa ikisi de yok
const OY = path.join(__dirname, "oyun");
if (fs.existsSync(path.join(OY, "index.html"))) {
  fs.cpSync(OY, path.join(OUT, "assets", "oyun"), { recursive: true, filter: (src) => !/(^|[\\/])\.[^\\/]+$/.test(path.relative(OY, src)) });
  const ix = path.join(OUT, "index.html"), eski = fs.readFileSync(ix, "utf8"), yeni = eski.replace("<head>", "<head>\n  <script>window.DIPBU_OYUN = 1;</script>");
  if (yeni === eski) throw new Error("index.html'de <head> bulunamadı: oyun düğmesi çıkmazdı");
  fs.writeFileSync(ix, yeni);
  let bayt = 0; for (const d of fs.readdirSync(path.join(OUT, "assets", "oyun"), { recursive: true, withFileTypes: true })) if (d.isFile()) bayt += fs.statSync(path.join(d.parentPath || d.path, d.name)).size;
  console.log("oyun pakete girdi:", (bayt / 1048576).toFixed(1), "MB");
} else console.log("oyun yok: mobile/oyun/index.html bulunamadı, düğmesi de görünmez");
console.log("www hazır:", fs.readdirSync(OUT).join(", "));
