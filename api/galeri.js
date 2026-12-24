/* Dipbu "Görsellerim" (24 Aralık 2026): üyenin Mankende gör ve Kendinde gör görselleri, kendiliğinden kaydolur.

   Görselin kendisi eskiden beri Manken nesnesinde durur ("k|<anahtar>"); burada yalnızca üyenin kendi nesnesinde (Uye, SQLite) satırı tutulur:
   { id: görselin anahtarı, at, tur: "manken" | "kendinde", kisi?, u?: ürün, k?: kombin, kul?: çizilen ürün fotoğrafları }. Yeni görsel üretilmez, ek model masrafı yoktur. Fiyat
   yazılmaz: ürüne gidilince güncel fiyat ve stok görünür.
   Silme: Mankende gör görseli kişisel değildir, herkese ortaktır (yalnız satır silinir). Kendinde gör görselinde kişinin yüzü vardır: satırla
   birlikte görselin kendisi de silinir. Avatar silinince o kişinin görselleri, hesap silinince hepsi silinir (api/avatar.js, Uye.sil).

   Uç noktalar (api/uye.js; Authorization: Bearer <oturum>):
     GET  /uye/galeri                        → { l: [satır] } (yeniden eskiye)
     POST /uye/galeri/sil { idler } | { hepsi: true } → { ok: true } */
export const GALERI_EN_COK = 300;   // dolunca en eskisi düşer (görsel ≈ 0,2 MB: dolu galeri ≈ 60 MB)
export const galeriNo = i => typeof i === "string" && /^[0-9a-f]{32}$/.test(i);
const m = (x, n) => typeof x === "string" ? x.slice(0, n) : "", adr = x => /^https:\/\//.test(x || "") && x.length <= 600 ? x : "";
// İstemcinin gönderdiği tarif: yalnızca bilinen alanlar. Uymayan tarif kaydedilmez (görsel yine üretilir)
export function galeriTarif(g) {
  if (!g || typeof g !== "object") return null; let o = null;
  if (g.u && adr(g.u.u)) o = { u: { id: m(g.u.id, 40), s: m(g.u.s, 40), p: m(g.u.p, 40), u: adr(g.u.u), n: m(g.u.n, 200), b: m(g.u.b, 80), img: adr(g.u.img) } };
  else if (g.k && Array.isArray(g.k.slotlar)) {
    const l = g.k.slotlar.slice(0, 12).filter(s => s && s.pc && typeof s.pc === "object" && adr(s.u)).map(s => ({ pc: s.pc, u: adr(s.u), s: m(s.s, 40), img: adr(s.img), n: m(s.n, 200), b: m(s.b, 80) }));
    if (l.length) o = { k: { t: m(g.k.t, 80), cins: m(g.k.cins, 10), cc: m(g.k.cc, 10), butce: +g.k.butce || 0, ortam: m(g.k.ortam, 20), k: m(g.k.k, 20), slotlar: l } };
  }
  return o && JSON.stringify(o).length <= 16000 ? o : null;
}
const uye = (env, k) => env.UYE.get(env.UYE.idFromName(k));
/* Görsel hazır olunca (manken.js, avatar.js). K: kimlikBul sonucu. Sınırı aşan en eski satırlar düşer; hatası görseli etkilemez. */
export async function galeriYaz(env, K, id, tur, gal, kul, kisi) {
  const t = galeriTarif(gal); if (!t || !K || !K.uye || !env.UYE) return;
  try { const dusen = await uye(env, K.uye).galeriEkle(Object.assign({ id, at: Date.now(), tur }, kisi ? { kisi } : {}, t.k && Array.isArray(kul) ? { kul } : {}, t)); if (dusen && dusen.length) await galeriGorselSil(env, "u:" + K.uye, dusen); }
  catch (e) { console.log(JSON.stringify({ olay: "galeri", hata: String((e && e.message) || e).slice(0, 120) })); }
}
// Yüzü görünen (Kendinde gör) görsellerin kendisi ve avatar dizinindeki kaydı
export async function galeriGorselSil(env, kim, idler) {
  if (!idler.length) return;
  if (env.AVATAR) await env.AVATAR.get(env.AVATAR.idFromName("h|" + kim)).gorselDus(idler);
  if (env.MANKEN) await Promise.all(idler.map(a => env.MANKEN.get(env.MANKEN.idFromName("k|" + a)).sil()));
}
// Avatar silinince: o avatarın görselleri zaten silindi, satırları da
export async function galeriSatirSil(env, kim, idler) { if (idler && idler.length && env.UYE && /^u:/.test(kim)) try { await uye(env, kim.slice(2)).galeriSil(idler); } catch (e) {} }
