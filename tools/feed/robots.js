/* robots.txt okuyucu (RFC 9309): bir adresin belirli bir User-Agent için taranmasına izin var mı?
   - Gruplar: art arda gelen "User-agent" satırları bir grup başlatır, ardından gelen Allow/Disallow o gruba aittir.
   - Grup seçimi: ürün adımızı ("dipbubot") içeren en uzun User-agent değeri; yoksa "*"; o da yoksa her şey serbest.
     Aynı adla birden çok grup varsa kuralları birleştirilir.
   - Kural eşleşmesi: yol + sorgu üzerinde, "*" her şeyi, sondaki "$" adresin sonunu tutar. En uzun eşleşen kural kazanır,
     eşitlikte Allow. Boş "Disallow:" kural sayılmaz.
   Ağ isteği yapmaz; metni çağıran getirir. */
"use strict";
function coz(metin) {
  const gruplar = []; let cur = null, sonUA = false;
  for (let line of String(metin || "").split(/\r?\n/)) {
    line = line.replace(/#.*$/, "").trim(); if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!sonUA || !cur) gruplar.push(cur = { ua: [], kural: [] }); cur.ua.push(v.toLowerCase()); sonUA = true; continue; }
    sonUA = false; if (!cur) continue;
    if ((k === "allow" || k === "disallow") && v) cur.kural.push({ izin: k === "allow", desen: v, re: desenRe(v), uz: v.replace(/\*/g, "").length });
  }
  const urun = ua => String(ua).toLowerCase().split(/[\/\s]/)[0];
  function secim(ua) {
    const ad = urun(ua); let en = -1, sec = [];
    for (const g of gruplar) for (const u of g.ua) {
      const l = u === "*" ? 0 : ad.includes(u) ? u.length : -1;
      if (l > en) { en = l; sec = [g]; } else if (l === en && l >= 0 && !sec.includes(g)) sec.push(g);
    }
    return { ad: en < 0 ? "(yok: her şey serbest)" : en === 0 ? "*" : sec[0].ua.find(u => ad.includes(u)), kural: [].concat(...sec.map(g => g.kural)) };
  }
  return {
    izin(ua, yol) {
      const k = secim(ua).kural; let en = null;
      for (const r of k) if (r.re.test(yol) && (!en || r.uz > en.uz || (r.uz === en.uz && r.izin && !en.izin))) en = r;
      return en ? en.izin : true;
    },
    grupAdi: ua => secim(ua).ad,
    kuralSayisi: ua => secim(ua).kural.length,
    gecikme: () => { const m = String(metin || "").match(/^\s*crawl-delay\s*:\s*([\d.]+)/im); return m ? +m[1] : 0; }
  };
}
function desenRe(d) {
  const son = d.endsWith("$"); if (son) d = d.slice(0, -1);
  return new RegExp("^" + d.split("*").map(x => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (son ? "$" : ""));
}
// Rapor için: robots.txt'nin "*" ve bize özel grupları, tek satırda
function ozet(metin) {
  const out = []; let al = false, sonUA = false;
  for (let line of String(metin || "").split(/\r?\n/)) {
    line = line.replace(/#.*$/, "").trim(); if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === "user-agent") { const u = m[2].trim().toLowerCase(); if (!sonUA) al = false; if (u === "*" || "dipbubot".includes(u)) al = true; sonUA = true; if (al) out.push("UA:" + u); continue; }
    sonUA = false; if (al && /^(allow|disallow|crawl-delay)$/.test(k)) out.push((k === "allow" ? "+" : k === "disallow" ? "-" : "cd:") + m[2].trim());
  }
  return out.join(" ");
}
module.exports = { coz, ozet };
