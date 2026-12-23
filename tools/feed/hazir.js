#!/usr/bin/env node
/* Feed'ler okunmaya hazır mı? feed.yml'in ilk işi. Çıktı: oku=1 / oku=0.
     KAYNAK=elle      (elle ya da beden okumasından) her zaman okur
     KAYNAK=sakli     (hızlı sayfa okumasından) son okunan kopya kullanılır, istek sayılmaz
     KAYNAK=schedule  (GitHub zamanlaması, yedek) bu dönem zaten okunduysa feed'e hiç istek atmadan durur
     KAYNAK=sunucu    (Cloudflare Worker, api/guncelleme.js) son sıradaki mağazanın dosyası yenilenene kadar bekler; yenilenmediyse
                      okumaz, Worker birazdan yeniden dener. DENEME=3 son denemedir: eldekini okur
   İSTEK BÜTÇESİ (feed başına günde en çok 15): yoklama yalnızca iki mağazaya gider. Dönem başına en kötü 3+1 yoklama + 1 okuma,
   iki dönem 10, beden okumasından sonraki okuma ile 11. SAYI: son 24 saatteki çalışma sayısı; 9'u geçince yoklanmaz, 14'ü geçince okunmaz. */
"use strict";
const fs = require("fs"), path = require("path"), { donem, taze, nobetciler, SAAT } = require("./pencere.js");
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function karar(o) {   // o: { kaynak, deneme, sayi, son (yenileme.json), simdi(), bekle(ms), yokla(magaza) → Last-Modified ya da "" }
  const d = donem(o.simdi()), bitti = o.son && Date.parse(o.son.donem || "") >= d, G = n => ({ oku: 1, neden: n }), D = n => ({ oku: 0, neden: n });
  if (o.kaynak === "sakli") return G("son okunan kopyadan kurulacak");   // feed'e istek gitmez
  if (o.sayi > 14) return D("günlük istek sınırına yaklaşıldı (" + o.sayi + " çalışma)");
  if (o.kaynak !== "sunucu" && o.kaynak !== "schedule") return G("elle başlatıldı");
  if (bitti) return D("bu dönem zaten okundu");
  if (o.kaynak === "schedule") return o.simdi() - d >= 26 * 60e3 ? G("yedek: bu dönem henüz okunmadı") : D("feed'ler henüz üretiliyor");
  if (o.deneme >= 3) return G("son deneme: eldeki dosyalar okunur");
  const N = nobetciler(o.stores), kez = o.sayi > 9 ? 0 : o.deneme > 1 ? 1 : 3; let cevapsiz = 0;
  for (let i = 0; i < kez; i++) {
    if (i) await o.bekle(150e3);
    const lm = await o.yokla(N[0]); if (taze(lm, d)) return G("feed'ler yenilendi (" + N[0].store + ")"); if (!lm) cevapsiz++;
  }
  if (cevapsiz === kez) { const k = d + 27 * 60e3 - o.simdi(); if (k > 0) await o.bekle(k); return G("yoklama yapılamadı; üretim saati geçti"); }
  if (N[1] && taze(await o.yokla(N[1]), d)) return G("feed'ler yenilendi (" + N[1].store + "; " + N[0].store + " bu dönem üretilmemiş)");
  return D("feed'ler henüz yenilenmedi");
}
module.exports = { karar };
if (require.main === module) (async () => {
  const BASE = process.env.FEED_BASE || ""; let son = null; try { son = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "data", "yenileme.json"), "utf8")); } catch (e) {}
  const yokla = async s => { try {
    const r = await fetch(BASE + s.slug + ".xml", { method: "HEAD", headers: { "User-Agent": "Dipbu feed okuyucu (dipbu.app)" }, signal: AbortSignal.timeout(20000) });
    const lm = r.ok ? r.headers.get("last-modified") || "" : ""; console.log("yoklama " + s.store + ": HTTP " + r.status + " · " + (lm || "tarih yok")); return lm;
  } catch (e) { console.log("yoklama " + s.store + ": ulaşılamadı"); return ""; } };
  const r = await karar({ kaynak: process.env.KAYNAK, deneme: +process.env.DENEME || 1, sayi: +process.env.SAYI || 0, son, simdi: Date.now, bekle, yokla });
  console.log((r.oku ? "OKUNACAK: " : "OKUNMAYACAK: ") + r.neden);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "oku=" + r.oku + "\n");
})();
