/* Sunucu kodunu (api/) siteden ve ürün işlerinden ayırır. Bugünkü depoda hiçbir şeyi değiştirmez, verilen klasöre yazar.
     node tools/ayir/ayir.mjs acik  <hedef>                 herkese açık yeni deponun ilk hâli: gizli.txt dışındaki dosyalar, geçmişsiz tek commit (dipbu-bot)
     node tools/ayir/ayir.mjs gizli <hedef> <hesap/depo>    bugünkü deponun ayrılmadan sonraki hâli: yalnız gizli.txt; işler açık depoyu üstüne ekler
   "acik" kişisel bilgi ya da sunucu koduna bağ bulursa durur. */
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."), [ne, hedef, acik] = process.argv.slice(2), dur = m => { console.error("DURDU: " + m); process.exit(1); };
const git = (k, ...a) => execFileSync("git", ["-C", k, ...a], { encoding: "utf8", maxBuffer: 1 << 28 });
if (!/^(acik|gizli)$/.test(ne) || !hedef || fs.existsSync(hedef)) dur("acik ya da gizli ve var olmayan bir hedef klasör gerekli");
if (ne === "gizli" && !/^[\w.-]+\/[\w.-]+$/.test(acik || "")) dur("açık deponun adı gerekli (hesap/depo)");
const L = fs.readFileSync(path.join(KOK, "tools/ayir/gizli.txt"), "utf8").split("\n").filter(Boolean), gizliMi = f => L.some(g => f === g || f.startsWith(g + "/")), dosya = git(KOK, "ls-files", "-z").split("\0").filter(Boolean);
const yok = L.filter(g => !dosya.some(f => f === g || f.startsWith(g + "/"))); if (yok.length) dur("listede olup depoda olmayan: " + yok.join(", "));
const al = dosya.filter(f => gizliMi(f) === (ne === "gizli"));
for (const f of al) { const h = path.join(hedef, f); fs.mkdirSync(path.dirname(h), { recursive: true }); fs.copyFileSync(path.join(KOK, f), h); fs.chmodSync(h, fs.statSync(path.join(KOK, f)).mode); }
const metin = f => { const b = fs.readFileSync(path.join(hedef, f)); return b.subarray(0, 8000).includes(0) ? "" : b.toString("utf8"); };
if (ne === "acik") {
  // Sitede yasal olarak yayınlanan satıcı bilgisi bu üç dosyada durur (data/campaigns.js SITE.satici); başka yerde kişisel bilgi olmaz
  const w = {}; new Function("window", fs.readFileSync(path.join(KOK, "data/campaigns.js"), "utf8"))(w); const s = w.SITE.satici, SERBEST = ["data/campaigns.js", "gizlilik.html", "iletisim.html"];
  const ad = s.ad.split(" ")[0], tel = s.tel.replace(/\D/g, "").slice(-10), kotu = [];
  for (const f of al) { const t = f.startsWith("node_modules/") ? "" : metin(f); if (!t) continue;
    if (!SERBEST.includes(f) && !/^data\/adres\//.test(f) && (new RegExp(ad.replace(/[ıi]/g, "[ıi]"), "i").test(t) || t.replace(/[ ()-]/g, "").includes(tel) || t.includes(s.adres.slice(0, 40)))) kotu.push(f + ": kişisel bilgi");
    if (/\.(js|mjs)$/.test(f) && /(import\(|from |require\(|new URL\()\s*["'`](\.\.\/)+api\/|["']api["']\s*,/.test(t)) kotu.push(f + ": sunucu koduna bağlı"); }
  if (kotu.length) dur("\n  " + kotu.join("\n  "));
  fs.writeFileSync(path.join(hedef, "README.md"), "# Dipbu\n\nGiyim, ayakkabı ve ev ürünlerindeki indirimleri tek yerde toplayan site ve uygulama: https://dipbu.app\n\nÜrün okuma `tools/feed/`, site `assets/` ve kökteki sayfalar, yayın `.github/workflows/yayin.yml`. Yayından önce bütün testler geçer.\n");
  git(hedef, "init", "-q", "-b", "main"); git(hedef, "add", "-A"); git(hedef, "-c", "user.name=dipbu-bot", "-c", "user.email=dipbu-bot@users.noreply.github.com", "commit", "-qm", "Dipbu sitesi ve ürün işleri");
} else {
  const degis = (f, a, b) => { const h = path.join(hedef, f), t = fs.readFileSync(h, "utf8"); if (!t.includes(a)) dur(f + " beklenen satır yok: " + a); fs.writeFileSync(h, t.replaceAll(a, b)); };
  degis("api/guncelleme.js", 'const SAAT = 3600e3, DEPO = "Bahadirkus/dipbu"', 'const SAAT = 3600e3, DEPO = "' + acik + '"'); degis("api/guncelleme.js", 'const depo = "Bahadirkus/dipbu"', 'const depo = "' + acik + '"');
  degis("api/yayin-bak.js", 'DEPO = "Bahadirkus/dipbu"', 'DEPO = "' + acik + '"'); degis("api/magaza.js", "repos/Bahadirkus/dipbu/", "repos/" + acik + "/");
  // Testler sitenin dosyalarını da okur: açık depo, var olan dosyaların üstüne yazmadan eklenir
  const EK = `      - name: Açık depodaki dosyaları ekle\n        run: git clone -q --depth 1 https://github.com/${acik} "$RUNNER_TEMP/acik" && tar -C "$RUNNER_TEMP/acik" --exclude=./.git -cf - . | tar -xf - --skip-old-files\n`;
  for (const f of al.filter(f => f.startsWith(".github/workflows/"))) { const h = path.join(hedef, f), t = fs.readFileSync(h, "utf8").replace(/( +- uses: actions\/checkout@v4\n(?: {8}with:.*\n(?: {10}.*\n)*)?)/g, "$1" + EK).replace(/fetch -q --depth 1 origin (katalog|urun-gorsel)/g, "fetch -q --depth 1 https://github.com/" + acik + " $1"); if (/checkout@/.test(t) && !t.includes(EK)) dur(f + ": açık depo adımı eklenemedi"); fs.writeFileSync(h, t); }
}
console.log(ne + ": " + al.length + " dosya, " + hedef);
