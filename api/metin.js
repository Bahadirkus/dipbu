/* Yönetimden değiştirilen yasal metinler (yonetim.html > Metinler).
   Değişiklik bir paragrafın koddaki hâline bağlıdır: no, o paragrafın özetidir (assets/app.js metinNo, gizlilik.html ve buradaki aynı hesap;
   eşitliği tools/metin-testi.js dener). Kodda paragraf değişirse no da değişir, eski değişiklik ekranda kalmaz. */
export const metinNo = x => { let a = 5381, b = 52711; for (const c of String(x).replace(/\s+/g, " ").trim()) { const k = c.codePointAt(0); a = (Math.imul(a, 33) ^ k) >>> 0; b = (Math.imul(b, 31) + k) >>> 0; } return a.toString(36) + b.toString(36); };
export function metinDenet(g) {
  const eski = String(g.eski || "").replace(/\s+/g, " ").trim(), yeni = String(g.yeni || "").replace(/\r/g, "").split("\n").map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n"), yer = String(g.yer || "").trim().slice(0, 100);
  if (!eski || eski.length > 5000 || !yer) return { hata: "Metin bulunamadı. Sayfayı yenile." };
  if (yeni.length > 5000) return { hata: "Metin en çok 5.000 harf olabilir." };
  if (!g.ilk && yeni.length < 10) return { hata: "Metin çok kısa. İlk metne dönmek için “İlk metne dön”e bas." };
  const izin = g.izin === "kutu" || g.izin === "foto" ? g.izin : "";
  return { no: metinNo(eski), yer, izin, eski, yeni: g.ilk || yeni === eski ? "" : yeni, yeniden: !!g.yeniden && !!izin };
}
