/* Siteyi Cloudflare'e aşamalı yükler. Kullanım: node tools/site/yukle.mjs <paket klasörü> <site adresi>
   Neden aşamalı (22 Aralık 2026 ölçümü): yükleme bitince yeni sürüm bütün isteklere ~60 saniyede ulaşıyor; bu sürede aynı ziyaretçiye bir dosyanın
   yenisi, ötekinin eskisi gidebiliyor. "Yeni veri var" diyen küçük dosya önce ulaşırsa uygulama yeni tarihle ESKİ fiyat dosyasını alıp saklardı.
   Bu yüzden gösterilen dosya her zaman gösterenden önce yayılır:
     1) ürün kataloğu ve ayrıntıları   2) ürün listesi ve uygulama kodu   3) sayfalar, service worker ve "yeni veri var" dosyası
   Değişmeyen aşama atlanır. Sitedeki dosyalar okunamazsa tek seferde yüklenir (fiyat hiç çıkmamaktan iyidir). */
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
const [, , PAKET, SITE] = process.argv, BEKLE = +(process.env.BEKLE || 90) * 1000, uyu = ms => new Promise(r => setTimeout(r, ms));
const asama = y => /^data\/(katalog|detay|gorsel|adres)\//.test(y) ? 1 : /^(assets\/|data\/(products|ilk|gunun-kombini|campaigns)\.js$|data\/k\/)/.test(y) ? 2 : 3;
const liste = []; (function gez(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? gez(p) : liste.push(path.relative(PAKET, p).split(path.sep).join("/")); } })(PAKET);
const sonraki = liste.filter(y => asama(y) > 1 && !path.basename(y).startsWith(".") && y !== "_headers");
const wr = (klasor, ad) => { const t = Date.now(), r = spawnSync("npx", ["--yes", "wrangler@4", "deploy", "-c", "tools/site/wrangler.toml", "--assets", klasor, "--message", ad], { stdio: "inherit" }); if (r.status !== 0) { console.error("Yüklenemedi: " + ad); process.exit(1); } console.log("== " + ad + ": yüklendi (" + Math.round((Date.now() - t) / 1000) + " sn)"); };
// Şu an sitede duran 2. ve 3. aşama dosyaları (yoksa null)
const eski = new Map(); let okunur = true;
const al = async y => { for (let i = 0; i < 4; i++) { try { const r = await fetch(SITE + "/" + y.split("/").map(encodeURIComponent).join("/"), { redirect: "manual" }); if (r.status === 404) return null; if (r.status === 200) return Buffer.from(await r.arrayBuffer()); } catch (e) {} await uyu(1000 * (i + 1)); } throw new Error(y); };
try { const s = [...sonraki]; await Promise.all(Array.from({ length: 24 }, async () => { for (let y; (y = s.pop());) eski.set(y, await al(y)); })); } catch (e) { okunur = false; console.log("::warning::Sitedeki dosya okunamadı (" + e.message + "); tek seferde yükleniyor"); }
const VERI = "data/yenileme.json", farkli = y => { const e = eski.get(y); return !e || !e.equals(fs.readFileSync(path.join(PAKET, y))); };
if (okunur && eski.get(VERI)) {
  const ara = PAKET.replace(/\/+$/, "") + "-ara"; fs.rmSync(ara, { recursive: true, force: true }); fs.cpSync(PAKET, ara, { recursive: true });
  for (const [y, b] of eski) b ? fs.writeFileSync(path.join(ara, y), b) : fs.rmSync(path.join(ara, y));
  // Katalog yalnız ürün yenilemeyle değişir; veri tarihi aynıysa 1. aşama gereksizdir
  if (farkli(VERI)) { wr(ara, "1/3 ürün kataloğu"); await uyu(BEKLE); } else console.log("== 1/3 atlandı: ürün verisi aynı");
  const iki = sonraki.filter(y => asama(y) === 2 && farkli(y));
  /* Uygulama kodu API'yi dipbu.app/api'de aramaya bu yüklemede başlıyorsa: önce o yol çalışır hâle gelir (eski kodla birlikte), sonra kod gider.
     Yol açılmazsa yükleme durur, sitede eski kod kalır. */
  const K = "assets/app.js", yolVar = b => !!b && b.includes("https://dipbu.app/api");
  if (yolVar(fs.readFileSync(path.join(PAKET, K))) && !yolVar(eski.get(K))) {
    wr(ara, "API yolu"); let art = 0;
    for (let i = 0; i < 80 && art < 10; i++) { await uyu(9000); let s = 0; try { s = (await fetch(SITE + "/api/saglik")).status; } catch (e) {} art = s === 200 ? art + 1 : 0; console.log("/api/saglik " + s); }
    if (art < 10) { console.error("dipbu.app/api açılmadı; yeni uygulama kodu yüklenmedi"); process.exit(1); }
  }
  if (iki.length) { for (const y of iki) { fs.mkdirSync(path.dirname(path.join(ara, y)), { recursive: true }); fs.copyFileSync(path.join(PAKET, y), path.join(ara, y)); } wr(ara, "2/3 ürün listesi ve kod"); await uyu(BEKLE); } else console.log("== 2/3 atlandı: değişen dosya yok");
}
wr(PAKET, "3/3 sayfalar ve yeni veri işareti");
