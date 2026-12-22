/* Aynı grupta ve aynı renkte duran AYRI modeller.
   Feed'deki item_group_id her mağazada "aynı ürün" demek değildir: Konyalı Saat bir gruba 28 ayrı saat, Sportive ve Sporthink
   aynı rengin ayrı kodlarını, Madame Coco aynı takımın tek ve çift kişiliğini koyuyor. 22 Aralık 2026'ya kadar bunlar tek ürün
   sayılıyordu: ad ve fotoğraf ilk satırdan, bağlantı en kısa adresten, fiyat en çok görülenden geliyordu; Konyalı Saat'te 1.180
   ürün başka saatin sayfasına gidiyordu. Kural (bütün mağazalarda aynı):
     - adındaki model kodu farklı satırlar ayrı üründür, kodu aynı olanlar aynı üründür;
     - kod yoksa: aynı sözcükler ya da aynı fotoğraf = aynı ürün ("Freshfeet™" / "Freshfeet:trade_mark:", "Kız Bebek" / "Erkek
       Bebek" aynı ürünün iki yazımıdır); adı da fotoğrafı da farklıysa ayrı üründür (tek kişilik / çift kişilik).
   Son denetim (kodCelisir): adındaki model kodu bağlantısında olmayan ürün listeye alınmaz. */
"use strict";
const sade = s => { try { s = decodeURIComponent(s); } catch (e) {} return String(s || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]/g, ""); };
const OLCU = /^\d+([.,]\d+)?([xX*]\d+([.,]\d+)?)+(cm|mm|ml|lt|gr|m)?$|^\d+(ml|lt|gr|cm|mm|gsm|w|v|mah|atm|yaş|ay|li|lı|lu|lü)$/i;
const BD = /[.\-_\/](\d?X{0,3}[SL]|M|XS|SM|MD|LG|SL|ML|OS|STD)$/i, BDS = /^(X{0,3}[SL]|XS|SM|MD|LG|SL|ML|OS|STD|ML|CM|MM|LT|GR|KG)$/;
/* Addaki model kodu: rakamı olan, harf ya da en az dört rakam taşıyan, en az beş işaretli SON sözcük ("MTP-1374D-7AVDF",
   "415445-101", "SL.09.2597.3.530"). Ölçü (160x250) ve birim (700ml) kod değildir. */
function kod(ad) {
  const l = (String(ad || "").match(/[A-Za-z0-9][A-Za-z0-9.\-_\/]*/g) || []).filter(t => !OLCU.test(t) && t.replace(/[^A-Za-z0-9]/g, "").length >= 5 && (/\d{4}/.test(t) || /[A-Za-z].*\d{3}|\d{3}.*[A-Za-z]/.test(t)));
  if (!l.length) return "";
  // Renk eki ayrı yazılmış kod: "51591 BBK" ile "51591 BKGY" iki ayrı renk
  const son = l[l.length - 1], ek = String(ad).match(/ ([A-Z]{2,5})$/);
  return sade(son.replace(BD, "")) + (ek && !BDS.test(ek[1]) && String(ad).endsWith(son + ek[0]) ? sade(ek[1]) : "");
}
const sozcuk = ad => String(ad || "").toLocaleLowerCase("tr-TR").replace(/:(trade_mark|registered|copyright):|[™®©]|\((tm|r)\)/g, " ").split(/[^a-z0-9çğıöşü%]+/).filter(Boolean).sort().join(" ");

/* l: [{ ad, im }] (aynı grup + aynı renk; im = fotoğraf dosyası). Döner: her satırın küme numarası (0'dan, ilk görülme sırasıyla). */
function kumele(l) {
  if (l.length < 2) return l.map(() => 0);
  const ust = l.map((x, i) => i), bas = i => { while (ust[i] !== i) i = ust[i]; return i; };
  // Kısa kod (ES005) modelin değil serinin adı olabilir: tek başına aynı ürün saymaya yetmez, sözcük ya da fotoğraf da aynı olmalı
  const K = l.map(x => kod(x.ad)), S = l.map(x => sozcuk(x.ad));
  const bagla = (i, j) => { i = bas(i); j = bas(j); if (i !== j) ust[Math.max(i, j)] = Math.min(i, j); };
  const ilk = new Map(), ayni = (k, i) => { if (ilk.has(k)) bagla(ilk.get(k), i); else ilk.set(k, i); };
  l.forEach((x, i) => { if (!K[i]) return; if (K[i].length >= 7) return ayni("k" + K[i], i); ayni("k" + K[i] + "|" + S[i], i); if (x.im) ayni("k" + K[i] + "|" + x.im, i); });
  // Kodsuz satır: sözcükleri ya da fotoğrafı aynı olan satıra katılır (kodları farklı iki satırı birbirine bağlamaz)
  l.forEach((x, i) => { if (K[i]) return; ayni("s" + S[i], i); if (x.im) ayni("f" + x.im, i); });
  l.forEach((x, i) => { if (!K[i] || !x.im) return; const j = ilk.get("f" + x.im); if (j !== undefined && !l.some((y, m) => K[m] && K[m] !== K[i] && bas(m) === bas(j))) bagla(i, j); });
  const no = new Map(); return l.map((x, i) => { const b = bas(i); if (!no.has(b)) no.set(b, no.size); return no.get(b); });
}

/* Ad ile bağlantı: "uyar" (addaki kod adreste var), "celisir" (adreste başka bir kod var), "kodsuz" (okunur adres var ama içinde kod yok),
   "numara" (adres yalnız mağazanın iç numarası, /product/123/: ad ve adres feed'in aynı satırından gelir), "" (adda kod yok). Bazı mağazalar adreste kodun arasına harf koyar ("A2088-0000" → "le-a2088-e-0000"): kodun harfleri adresin
   rakam başlayan son bölümünde aynı sırayla geçiyorsa uyar. */
function adAdres(ad, u) {
  const k = kod(ad); if (!k) return "";
  let y = String(u || "").replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0]; try { y = decodeURIComponent(y); } catch (e) {}
  const h = sade(y); if (h.includes(k)) return "uyar";
  if (/\/product\/\d+\/?$/.test(y)) return "numara";
  let i = 0; const l = y.replace(/\/$/, "").split(/[^A-Za-z0-9]+/), b = l.findIndex(t => /\d/.test(t) && /\d{3}|[A-Za-z]/.test(t));
  if (b >= 0) for (const c of sade(l.slice(b).join(""))) if (c === k[i]) i++;
  if (i === k.length) return "uyar";
  if (l.some(t => /\d{5}/.test(t) && sade(t).length >= 6 && k.startsWith(sade(t)))) return "uyar";   // adreste kodun başı ("105637.SZ5PR" → "105637sz")
  return kod(y.replace(/^.*\/(?=.)/, "").replace(/\/$/, "").replace(/[-_]/g, " ")) || /\d{3}/.test(y) ? "celisir" : "kodsuz";
}
module.exports = { kod, kumele, adAdres, sade };
