// Depo kökündeki siteyi www/ klasörüne kopyalar (uygulamanın paket içi kopyası).
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(__dirname, "www");
const FILES = ["index.html", "manifest.webmanifest", "gizlilik.html", "destek.html"];
const DIRS = ["assets", "data"];
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
// data/katalog pakete girmez: uygulama katalog parçalarını her zaman dipbu.app'ten, o anki hâliyle indirir
for (const d of DIRS) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true, filter: (src) => !/[\\/]data[\\/]katalog([\\/]|$)/.test(src) });
console.log("www hazır:", fs.readdirSync(OUT).join(", "));
