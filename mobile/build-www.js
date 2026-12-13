// Depo kökündeki siteyi www/ klasörüne kopyalar (uygulamanın paket içi kopyası).
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(__dirname, "www");
const FILES = ["index.html", "manifest.webmanifest", "gizlilik.html", "destek.html"];
const DIRS = ["assets", "data"];
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
for (const d of DIRS) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });
console.log("www hazır:", fs.readdirSync(OUT).join(", "));
