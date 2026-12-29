/* Büyük reklam fotoğrafları (30 Aralık 2026): Pull&Bear ayakkabılarının fotoğrafı mağazanın reklam sunucusunda (creatives-media.adsmurai.com), 1,1-1,6 MB PNG ve
   küçük boyu yok; dik fotoğraf kareye uzatıldığı için iki yanında çizgi çizgi boşluk var. Ürün güncellemesinde bir kez çekilir, uzatılmış yanları kesilir, küçültülür
   ve "urun-gorsel" dalında saklanır (gorsel-depo.js ile aynı depo ve ad: sha1(adres) ilk 20 hane). Yayında katalog, liste ve ayrıntıdaki adres
   depodakiyle değişir; depoda olmayan fotoğraf mağazadan açılır. Uygulama kodu değişmez. Yeni adresin sonundaki "?k=" özgün fotoğrafı söyler:
   Mankende ve Kendinde gör onu ve onun maskesini kullanır (api/manken.js asilFoto).
     node tools/kucuk-foto.js cek <katalog> <depo>       eksikleri çek, katalogdan çıkanları sil (BUTCE_SN: saniye)
     node tools/kucuk-foto.js yerine <data> <depo>       data/katalog, data/products.js, data/detay (yayın paketinde; depoya yazılmaz) */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto"), { execFileSync } = require("child_process");
const MAGAZA = "pullbear", SUNUCU = "creatives-media.adsmurai.com/", KOK = "https://dipbu.app/data/gorsel/" + MAGAZA + "/", YOL = /generated-images-\d+\/[\w-]+\/[\w-]+\.png/g;
const ad = yol => crypto.createHash("sha1").update("https://" + SUNUCU + yol).digest("hex").slice(0, 20) + ".jpg";
const adres = yol => KOK + ad(yol) + "?k=" + yol;
const dosyalar = kat => fs.readdirSync(kat).filter(f => /^(renk-)?pullbear-[a-z0-9-]+\.js$/.test(f)).sort().map(f => path.join(kat, f));
/* Yanları kesme: uzatılmış bölgede her satır tek renktir, yan yana iki sütunun farkı sıfıra yakındır. Kesilen yer hiçbir şey göstermez; en çok özgün dik fotoğrafa (2:3) kadar */
const PY = `import sys
from PIL import Image, ImageChops
i = Image.open(sys.argv[1]).convert("RGB")
w, h = i.size
f = ImageChops.difference(i.crop((0, 0, w - 1, h)), i.crop((1, 0, w, h))).convert("L").resize((w - 1, 1), Image.BOX, reducing_gap=None)
f = [f.getpixel((x, 0)) for x in range(w - 1)]
enc = max(0, (w - round(h * 2 / 3)) // 2)
def bos(l):
    n = 0
    for v in l:
        if v > 0: break
        n += 1
    return min(n, enc)
a, b = bos(f), bos(f[::-1])
if a + b >= w * 0.04: i = i.crop((a, 0, w - b, h))
i.thumbnail((750, 1125), Image.LANCZOS)
i.save(sys.argv[2], "JPEG", quality=84, optimize=True)
print(w, h, a, b, i.size[0], i.size[1])`;
const kucult = (b, hedef) => { const g = hedef + ".ham"; fs.writeFileSync(g, b); try { return execFileSync("python3", ["-c", PY, g, hedef], { encoding: "utf8" }).trim(); } finally { fs.rmSync(g, { force: true }); } };
async function cek(kat, depo) {
  const klasor = path.join(depo, MAGAZA), BITIS = Date.now() + (+process.env.BUTCE_SN || 600) * 1000, ist = new Map(); fs.mkdirSync(klasor, { recursive: true });
  for (const f of dosyalar(kat)) for (const y of fs.readFileSync(f, "utf8").match(YOL) || []) ist.set(ad(y), y);
  let silinen = 0; for (const f of fs.readdirSync(klasor)) if (!ist.has(f)) { fs.rmSync(path.join(klasor, f)); silinen++; }
  const sira = [...ist].filter(([f]) => !fs.existsSync(path.join(klasor, f))), eksik = sira.length; let yeni = 0, hata = 0, red = 0;
  await Promise.all([0, 1, 2].map(async () => { while (sira.length && red < 6 && Date.now() < BITIS) { const [f, y] = sira.shift();
    try { const r = await fetch("https://" + SUNUCU + y, { headers: { "User-Agent": "DipbuBot/1.0 (+https://dipbu.app)", accept: "image/*" }, signal: AbortSignal.timeout(20000) });
      if (!r.ok || !/^image\//.test(r.headers.get("content-type") || "")) { hata++; red++; if (r.body) await r.body.cancel(); continue; }   // art arda ret: mağaza istemiyor, durulur
      const o = kucult(Buffer.from(await r.arrayBuffer()), path.join(klasor, f)); red = 0; yeni++; if (process.env.AYRINTI) console.log(f + " " + o + " " + y); } catch (e) { hata++; fs.rmSync(path.join(klasor, f), { force: true }); } await new Promise(r => setTimeout(r, 200)); } }));
  const l = fs.readdirSync(klasor), bayt = l.reduce((s, f) => s + fs.statSync(path.join(klasor, f)).size, 0);
  console.log(MAGAZA + " büyük fotoğraflar: katalogda " + ist.size + ", depoda " + l.length + " (" + (bayt / 1048576).toFixed(1) + " MB) · eksik " + eksik + ", çekilen " + yeni + ", silinen " + silinen + ", alınamayan " + hata + (red >= 6 ? " · REDDEDİLDİ, duruldu" : ""));
}
function yerine(data, depo) {
  const klasor = path.join(depo, MAGAZA), var_ = new Set(fs.existsSync(klasor) ? fs.readdirSync(klasor) : []); let n = 0; if (!var_.size) return 0;
  const yeni = u => { const y = u.startsWith("https://" + SUNUCU) ? u.slice(8 + SUNUCU.length) : ""; YOL.lastIndex = 0; const m = YOL.exec(y); return m && m[0] === y && var_.has(ad(y)) ? adres(y) : u; };
  // Liste ve ayrıntı: tam adresler
  for (const f of [path.join(data, "products.js"), path.join(data, "detay", MAGAZA + ".js")]) { if (!fs.existsSync(f)) continue; const t = fs.readFileSync(f, "utf8"), s = t.replace(/https:\/\/creatives-media\.adsmurai\.com\/[^"\\?]+/g, u => { const v = yeni(u); if (v !== u) n++; return v; }); if (s !== t) fs.writeFileSync(f, s); }
  // Katalog: fotoğraf adresi dosyanın başındaki ortak adres (ib) + satırdaki parça; ortak adres "https://" olur, parçalar tamamlanır
  for (const f of fs.existsSync(path.join(data, "katalog")) ? dosyalar(path.join(data, "katalog")) : []) {
    const t = fs.readFileSync(f, "utf8"); if (!t.includes("generated-images-")) continue;
    const ib = (t.match(/,ib:"(https:\/\/[^"]*)"/) || [])[1]; if (!ib) continue;
    const c = { window: {} }; vm.runInNewContext(t, c); const o = Object.values(c.window.KATALOG || c.window.KATRENK || {})[0]; if (!o) continue;
    const parca = new Set(); for (const r of o.r || Object.values(o.m || {}).flat()) for (const v of [r[4]].concat(Array.isArray(r[11]) ? r[11] : [])) if (v && !/^https?:/.test(v)) parca.add(v);
    const m = new Map([...parca].map(v => { const u = ib + v, y = yeni(u); if (y !== u) n++; return [JSON.stringify(v), JSON.stringify(y.slice(8))]; }));
    fs.writeFileSync(f, t.replace(',ib:"' + ib + '"', ',ib:"https://"').replace(/"(?:[^"\\]|\\.)*"/g, s => m.get(s) || s));
  }
  return n;
}
module.exports = { ad, adres, kucult, yerine, MAGAZA };
if (require.main === module) { const [mod, a, b] = process.argv.slice(2);
  if (mod === "cek" && b) cek(a, b).catch(e => { console.error(e.message); process.exit(1); });
  else if (mod === "yerine" && b) console.log("küçük fotoğrafla değişen adres: " + yerine(a, b)); else { console.log("kullanım: cek <katalog> <depo> | yerine <data> <depo>"); process.exit(2); } }
