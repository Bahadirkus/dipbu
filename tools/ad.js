/* Ürün adında Türkçe harf dönüşümünün bozduğu Latin sözcükler.
   Bazı mağazaların feed'indeki ad, tamamı büyük harfle yazılmış adın Türkçe kuralla küçültülüp baş harfleri büyütülmüş
   hâli: İngilizce "I" Türkçede "ı" olduğu için "W NIKE AIR MAX NUAXIS" → "W Nıke Aır Max Nuaxıs", "CITIZEN" → "Cıtızen".
   Düzeltme bütün feed'lerin ad ve marka sözlüğüne bakar (feed verisi üretilirken: build-catalog ve build-products):
   - ı'lı sözcüğün ı'sız biçimi (Nike, Air, Revolution) sözlükte en az 2 kez ve ı'lı biçiminden sık geçiyorsa o biçim;
   - Türkçede olmayan harf (q, w, x) taşıyan, içinde büyük harf ve Türkçe harf (ç ğ ö ş ü) olmayan sözcük (Nuaxıs, Swımsuit);
   - Roma rakamı: "Iıı" → "III".
   - Sözcük ortasında kalan büyük İ (v163): küçük harfli sözcükte ilk harften sonra gelen "İ" küçülür ("Sİyah" → "Siyah",
     "Derİ" → "Deri", "Dİk" → "Dik", "2İn1" → "2in1"); tamamı büyük sözcük ("SİYAH") değişmez. "İ"nin Türkçe olmayan
     küçültmesinden kalan birleşik nokta ("Hi̇lls": i + U+0307) silinir.
   Kesme işaretinden sonraki ya da ayrı yazılmış ek ("6'lı", "6-Lı", "6lı"), iki harfli ve rakamla başlayan sözcük ve
   bitişik yazılmış sözcük ("LuxeKadın") değişmez. Türkçe sözcükler (Kadın, Koşu,
   Ayakkabısı, Kırmızı) ı'lı biçimleri çok daha sık geçtiği için değişmez. */
"use strict";
const fs = require("fs"), path = require("path");
const SOZ = /[\p{L}\p{N}]+/gu;
/* Doğru yazımında ı olan Türkçe sözcükler hiç değişmez (yalnız kendisi ya da Türkçe ekli hâli: Kırmızısı, Kızlar, Kışlık;
   "Altıtude" gibi kökle başlayan Latin sözcük korunmaz).
   Bugünkü veride hiçbiri değişmiyor (hunspell tr sözlüğüyle denetlendi); ama ASCII yazan bir feed büyürse ı'sız biçim
   çoğalabilir: Dış 13 / Diş 10, Kırmızı 1.223 / Kirmizi 83, Sarı 621 / Sari 50 (19 Aralık katalogu). */
const KORU = ["kırmızı", "sarı", "altın", "altı", "kız", "ışık", "kısa", "sırt", "yazlık", "kış", "dış", "açık", "kadın", "sabahlık", "yıldız", "ılık", "sıcak"];
const EK = /^(lar|ler|ları|leri|ı|i|u|ü|sı|si|su|sü|lı|li|lu|lü|lık|lik|luk|lük|ın|in|un|ün|nın|nin|ya|ye|yı|yi|da|de|ta|te|dan|den|tan|ten)?$/;
const korunur = w => { const k = w.toLocaleLowerCase("tr-TR"); return KORU.some(x => k.startsWith(x) && EK.test(k.slice(x.length))); };
// Ham klasördeki bütün ürün adları ve markalar (mağazanın katalog dosyası varsa o, yoksa liste dosyası; marka.js ile aynı)
function hamAdlar(RAW) {
  const l = [], dosyalar = fs.readdirSync(RAW).filter(f => f.endsWith(".json"));
  const katalogVar = new Set(dosyalar.filter(f => f.endsWith(".katalog.json")).map(f => f.slice(0, -13)));
  for (const f of dosyalar) {
    if (!f.endsWith(".katalog.json") && katalogVar.has(f.slice(0, -5))) continue;
    let o; try { o = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")); } catch (e) { continue; }
    for (const r of (o && o.rows) || []) { if (r && r.n) l.push(r.n); if (r && r.br) l.push(r.br); }
  }
  return l;
}
// adlar: sözlük (bütün adlar ve markalar). Döner: ad → düzeltilmiş ad
function adDuzeltici(adlar) {
  const say = new Map(); for (const n of adlar) for (const w of String(n).match(SOZ) || []) say.set(w, (say.get(w) || 0) + 1);
  const n_ = w => say.get(w) || 0, sik = (a, b) => n_(a) >= 2 && n_(a) > n_(b), bak = new Map();
  const sozcuk = w => {
    if (bak.has(w)) return bak.get(w);
    let r = w;
    if (/\p{Ll}/u.test(w) && /.İ/u.test(w)) { r = w.charAt(0) + w.slice(1).replace(/İ/g, "i"); bak.set(w, r); return r; }   // "Sİyah" → "Siyah"
    if (/^Iı+$/.test(w)) r = "I".repeat(w.length);
    else if (w.length <= 2 || /^\d/.test(w)) r = w;   // ek ("6-Lı", "6' lı", "6lı") ve kısa sözcük değişmez
    else if (w.includes("ı") && !korunur(w)) { const a = w.replace(/ı/g, "i"); if (sik(a, w) || (/[qwx]/i.test(w) && !/[çğöşüÇĞÖŞÜ]/.test(w) && !/.\p{Lu}/u.test(w))) r = a; }
    bak.set(w, r); return r;
  };
  return n => String(n).replace(/i\u0307/g, "i").replace(SOZ, (w, i, s) => /['’]/.test(s.charAt(i - 1)) ? w : sozcuk(w));
}
module.exports = { hamAdlar, adDuzeltici };
