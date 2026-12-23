#!/usr/bin/env node
/* Telefondaki eski uygulama paketleri kodu içlerinde taşır ama listeyi siteden canlı alır. Liste biçimi değişince onlar da bozulmamalı:
   yayın testi (tools/yayin-testi.js "eski uygulama") bugünün listesini eski kodla da açar. Sürümler kendiliğinden seçilir: mağazaya çıkan ilk
   paketin kodu (225) ile 30, 90 ve 180 gün önce ana dalda duran kod; elle iş yoktur.
     node tools/eski-surum.js <depo adresi ya da klasörü> <çıktı klasörü> */
const { execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const ILK = "4cc0abba2", [depo, cikti] = process.argv.slice(2);   // sürüm 225: pakette giden ilk kod
const G = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "eski-")), "g"), git = (...a) => execFileSync("git", ["-C", G, ...a], { encoding: "utf8", maxBuffer: 64 << 20 }).trim();
execFileSync("git", ["clone", "-q", "--bare", "--filter=blob:none", "--single-branch", "--branch", "main", depo, G], { stdio: "inherit" });
const ilk = git("rev-parse", ILK + "^{commit}"), t0 = +git("show", "-s", "--format=%ct", ilk);
const L = new Set([ilk]); for (const g of [30, 90, 180]) { const t = Math.floor(Date.now() / 1000) - g * 86400; if (t > t0) { const c = git("rev-list", "-1", "--first-parent", "--before=" + t, "HEAD"); if (c) L.add(c); } }
fs.rmSync(cikti, { recursive: true, force: true }); fs.mkdirSync(cikti, { recursive: true });
for (const c of L) { const js = git("show", c + ":assets/app.js"), v = (/var V = "(\d+)"/.exec(git("show", c + ":index.html")) || [])[1] || c.slice(0, 8); fs.writeFileSync(path.join(cikti, v + ".js"), js); console.log("eski sürüm " + v + " (" + git("show", "-s", "--format=%cs", c) + ")"); }
fs.rmSync(path.dirname(G), { recursive: true, force: true });
