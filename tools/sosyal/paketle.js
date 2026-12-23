/* Üretilen gönderileri paylaşıma hazır paket yapar: DURUM=<durum.json> node tools/sosyal/paketle.js <uret.js çıktısı>
   Paylaşımı bu kod yapmaz: gönderi, Bahadir'in tarayıcısından elle ya da Claude ile paylaşılır. Paket "sosyal" dalında durur, herkese açık adresten iner:
     https://raw.githubusercontent.com/bahadirkus/dipbu/sosyal/paket/paket.json   (gün, saat, tür, açıklama, bağlantı, dosya adresleri)
   Aynı dalda durum.json (hazırlananların kaydı: aynı gün ve tür ikinci kez hazırlanmaz, ürün yinelenmez) ve sayfa/<no>.json (kalıcı sayfa: sayfa.js) durur. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar");
const KOK = "https://raw.githubusercontent.com/bahadirkus/dipbu/sosyal/paket/";
const gunEkle = (g, n) => new Date(Date.parse(g) + n * 864e5).toISOString().slice(0, 10);
const okuJ = (f, y) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : y;

function paketle(klasor, DF) {
  const D = path.dirname(DF), P = path.join(D, "paket"), durum = okuJ(DF, {}), L = okuJ(path.join(P, "paket.json"), []);
  for (const a of ["paket", "urun", "kombin"]) durum[a] = durum[a] || {};
  let yeni = 0;
  for (const G of JSON.parse(fs.readFileSync(path.join(klasor, "gonderiler.json"), "utf8"))) {
    const k = G.gun + "|" + G.yuva; if (durum.paket[k]) continue;
    const no = G.sayfa.no, K = path.join(P, G.gun); fs.mkdirSync(K, { recursive: true });
    const koy = d => { fs.copyFileSync(path.join(klasor, d), path.join(K, d)); return KOK + G.gun + "/" + d; };
    L.push({ gun: G.gun, saat: G.saat, yuva: G.yuva, tur: G.tur, bicim: G.bicim, acilis: G.acilis, moda: G.moda, no, baglanti: "https://" + AYAR.site + "/k/" + no, aciklama: G.yazi, yapayZeka: !!G.yapayZeka, hikayeYapayZeka: false, kapakSn: G.kapakSn, dosyalar: G.dosyalar.map(koy), hikaye: koy(G.hikaye) });
    fs.mkdirSync(path.join(D, "sayfa"), { recursive: true }); fs.writeFileSync(path.join(D, "sayfa", no + ".json"), JSON.stringify(G.sayfa));
    durum.paket[k] = { no, tur: G.tur, acilis: G.acilis }; durum.no = Math.max(durum.no || 0, no);
    (G.urunAdres || []).forEach(u => { durum.urun[u] = G.gun; }); if (G.taki) durum.taki = G.gun; if (G.kombin) durum.kombin[G.kombin] = G.gun;
    yeni++;
  }
  // Dosyalar son günlerle sınırlı kalır (dal büyümesin), kayıt 60 gün tutulur; sayfa kayıtları silinmez
  const son = Object.keys(durum.paket).map(k => k.slice(0, 10)).sort().pop();
  if (son) {
    const dosya = gunEkle(son, -AYAR.paketGun + 1), kayit = gunEkle(son, -60);
    if (fs.existsSync(P)) for (const g of fs.readdirSync(P)) if (/^\d{4}-\d\d-\d\d$/.test(g) && g < dosya) fs.rmSync(path.join(P, g), { recursive: true });
    for (const k of Object.keys(durum.paket)) if (k.slice(0, 10) < kayit) delete durum.paket[k];
    for (const a of ["urun", "kombin"]) for (const u of Object.keys(durum[a])) if (durum[a][u] < kayit) delete durum[a][u];
    fs.mkdirSync(P, { recursive: true });
    fs.writeFileSync(path.join(P, "paket.json"), JSON.stringify(L.filter(x => x.gun >= dosya).sort((a, b) => a.gun + a.saat < b.gun + b.saat ? -1 : 1), null, 1));
    fs.writeFileSync(DF, JSON.stringify(durum, null, 1));
  }
  return yeni;
}
module.exports = { paketle };
if (require.main === module) console.log("hazırlanan yeni gönderi: " + paketle(process.argv[2], process.env.DURUM));
