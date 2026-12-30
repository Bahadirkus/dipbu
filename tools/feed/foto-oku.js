/* Ürün fotoğrafı açılıyor mu (30 Aralık 2026: Puma'nın listesinde fotoğrafı mağazada bulunmayan ürünler vardı).
       node tools/feed/foto-oku.js <katalog klasörü> <foto.json>          (.github/workflows/foto.yml, günde bir)
   - Dip listesindeki ürünlere her gün, katalogun kalanına üç günde bir bakılır; daha önce açılmayanlara her seferinde.
   - Yalnız "yok" cevabı (404, 410) sayılır. Engel, zaman aşımı ve sunucu hatası fotoğrafın bozuk olduğunu göstermez.
   - "Yok" denen fotoğrafa çalışmanın sonunda bir kez daha bakılır; ikisinde de yoksa yazılır.
     Ürün güncellemesi onu ancak ertesi günkü bakışta da yoksa dikkate alır: geçici bir aksaklık ürünü listeden düşürmez.
   - Bir mağazada bakılanların %5'inden çoğu "yok" ise sorun fotoğrafta değil bağlantıdadır (Puma, tanımadığı istemciye bütün
     fotoğraflar için "yok" diyor): o mağaza için hiçbir şey yazılmaz.
   run.js bu listedeki fotoğrafı kullanmaz: ürünün sıradaki fotoğrafını alır, başka fotoğrafı yoksa ürünü listeye koymaz. Fotoğraf
   açılmaya başlayınca kayıt silinir, ürün sonraki güncellemede geri gelir.
   Nezaket: dürüst User-Agent, sunucu başına aynı anda en çok 4 istek, yalnız cevap başlığı okunur. */
"use strict";
const fs = require("fs"), path = require("path"), { asilHali } = require("../giydir-yok");
const UA = "DipbuBot/1.0 (+https://dipbu.app)", GUN = 864e5, PAY = 3;
const say = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h; };

// run.js için: en az iki ayrı günde açılmadığı görülen fotoğraf adresleri (Puma'nın sunucusu geçici olarak da "yok" diyebiliyor). Kayıt yoksa, okunamıyorsa ya da 10 günden eskiyse boş (hat eskisi gibi çalışır)
function kotuOku(dosya, simdi = Date.now()) {
  try { const x = JSON.parse(fs.readFileSync(dosya, "utf8")); return x.v === 1 && simdi - x.at < 10 * GUN ? new Set(Object.keys(x.kotu).filter(u => x.at - x.kotu[u] >= 0.8 * GUN)) : new Set(); } catch (e) { return new Set(); }
}
// Katalog dosyalarından mağaza → fotoğraf adresleri
function katalogFoto(dir) {
  const M = {};
  for (const f of fs.readdirSync(dir).filter(f => /^[a-z]+-[a-z]+(-\d+)?\.js$/.test(f) && !/^(ek|renk)-/.test(f))) {
    const w = {}; try { new Function("window", fs.readFileSync(path.join(dir, f), "utf8"))(w); } catch (e) { continue; }
    for (const k in w.KATALOG || {}) { const o = w.KATALOG[k], s = k.split("|")[0]; (o.r || []).forEach(a => { if (a[4]) (M[s] = M[s] || new Set()).add(asilHali(/^https?:/i.test(a[4]) ? a[4] : (o.ib || "") + a[4])); }); }
  }
  return M;
}
const bugunMu = (u, gun) => say(u) % PAY === gun % PAY;
/* iste(u) → durum kodu (0: cevap yok). Dönen: { u: ilk görüldüğü an } */
async function kontrol({ foto, dip, eski, iste, simdi = Date.now(), bekle = () => {}, ayniAnda = 4, sure = Infinity, yaz = () => {} }) {
  const gun = Math.floor(simdi / GUN), t0 = Date.now(), kotu = {};
  await Promise.all(Object.keys(foto).map(async s => {
    const l = [...foto[s]].filter(u => dip.has(u) || eski[u] || bugunMu(u, gun)).sort((a, b) => (eski[b] ? 2 : dip.has(b) ? 1 : 0) - (eski[a] ? 2 : dip.has(a) ? 1 : 0));
    const tur = async liste => { const d = new Map(); let i = 0; await Promise.all([...Array(ayniAnda)].map(async () => { while (i < liste.length && Date.now() - t0 < sure) { const u = liste[i++]; d.set(u, await iste(u)); } })); return d; };
    const d1 = await tur(l), yok = [...d1].filter(([, k]) => k === 404 || k === 410).map(x => x[0]), acilan = [...d1].filter(([, k]) => k === 200).length;
    if (yok.length > Math.max(5, d1.size * 0.05) || yok.length && !acilan) { yaz(s + ": " + yok.length + "/" + d1.size + " fotoğrafa \"yok\" dendi, bağlantı sorunu sayıldı, yazılmadı"); return; }
    if (yok.length) await bekle();
    const d2 = await tur(yok); let n = 0;
    for (const u of yok) if ([404, 410].includes(d2.get(u))) { kotu[u] = eski[u] || simdi; n++; }
    for (const u of l) if (eski[u] && !(u in kotu) && ![200, 404, 410].includes(d1.get(u))) kotu[u] = eski[u];   // bu sefer bakılamadı: önceki bilgi durur
    yaz(s + ": " + d1.size + " fotoğrafa bakıldı, açılmayan " + n + (d1.size - acilan - yok.length ? ", cevap alınamayan " + (d1.size - acilan - yok.length) : ""));
  }));
  return kotu;
}
module.exports = { kotuOku, katalogFoto, kontrol, bugunMu };

if (require.main === module) (async () => {
  const [, , KAT, CIKTI] = process.argv; if (!KAT || !CIKTI) { console.error("Kullanım: node tools/feed/foto-oku.js <katalog klasörü> <foto.json>"); process.exit(1); }
  let eski = {}; try { const x = JSON.parse(fs.readFileSync(CIKTI, "utf8")); if (x.v === 1) eski = x.kotu; } catch (e) {}
  const w = {}; new Function("window", fs.readFileSync(path.join(__dirname, "..", "..", "data", "products.js"), "utf8"))(w);
  const iste = async u => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "image/*" }, signal: AbortSignal.timeout(20000) }); if (r.body) await r.body.cancel(); return r.status; } catch (e) { return 0; } };
  const foto = katalogFoto(KAT);
  const kotu = await kontrol({ foto, dip: new Set((w.DEALS || []).map(x => x.img).filter(Boolean)), eski, iste, bekle: () => new Promise(r => setTimeout(r, 60000)), sure: +(process.env.BUTCE_SN || 2400) * 1000, yaz: console.log });
  fs.writeFileSync(CIKTI, JSON.stringify({ v: 1, at: Date.now(), kotu }, null, 1)); console.log("açılmayan fotoğraf: " + Object.keys(kotu).length + " (önceki " + Object.keys(eski).length + ")"); Object.keys(kotu).slice(0, 50).forEach(u => console.log("  " + u));
})();
