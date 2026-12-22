/* Toplu fiyat değişimi doğrulamasının testi (dogrula.js); ağa çıkmaz. */
"use strict";
const { degisim, dogrula } = require("./dogrula.js"); let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok ? "" : " " + JSON.stringify(ay))); };
const U = i => "https://www.koton.com/u-" + i, kur = (n, f) => { const PH = {}, SH = {}, P = {}; for (let i = 0; i < n; i++) { PH[U(i)] = [[1, 100]]; SH[U(i)] = 19; const p = f(i); if (p) P[U(i)] = p; } return degisim(PH, SH, P, 20); };
const sayfa = (p, stok = "InStock") => new Response(`<script type="application/ld+json">${JSON.stringify({ "@type": "Product", offers: { price: p, availability: "https://schema.org/" + stok } })}</script>`);
const cek = f => { const l = []; return Object.assign(async u => { l.push(u); return /robots/.test(u) ? new Response("") : f(u, l.length - 2); }, { l }); }, hemen = async () => {};
(async () => {
  bak("az değişim toplu sayılmaz", kur(1000, i => i < 100 ? 90 : 100) === null);
  bak("küçük mağazada 50'den az değişim toplu sayılmaz", kur(100, i => i < 40 ? 90 : 100) === null);
  const d = kur(1000, i => i < 100 ? 90 : i < 300 ? 130 : 100); bak("%30 değişim: artan, düşen ve 8 örnek, yalnız değişenlerden", d && d.art === 200 && d.az === 100 && d.ornek.length === 8 && d.ornek.every(x => x[1] !== 100), d);
  const b = kur(1000, i => i < 500 ? 100 : 0); bak("ürünlerin yarısı birden kaybolduysa toplu", b && b.kayip === 500 && b.ornek.length === 8, b);
  const site = u => d.ornek.find(x => x[0] === u)[1];
  let c = cek(u => sayfa(site(u) + 0.4)), r = await dogrula("koton", d, c, hemen); bak("site aynıysa uyuyor (kuruş farkı önemsiz)", r.sonuc === "uyuyor" && r.tutan === 8 && c.l.length === 9, r);
  r = await dogrula("koton", d, cek((u, i) => sayfa(i < 5 ? 100 : site(u))), hemen); bak("çoğu farklıysa uyuşmuyor", r.sonuc === "uyusmuyor" && r.fark.length === 5, r);
  r = await dogrula("koton", d, cek((u, i) => sayfa(i < 2 ? 100 : site(u))), hemen); bak("birkaç fark mağazayı gizletmez", r.sonuc === "uyuyor", r);
  r = await dogrula("koton", d, cek(u => sayfa(site(u), "OutOfStock")), hemen); bak("hepsi tükenmişse uyuşmuyor", r.sonuc === "uyusmuyor", r);
  c = cek(() => new Response("", { status: 403 })); r = await dogrula("koton", d, c, hemen); bak("engelde durulur, belirsiz", r.sonuc === "belirsiz" && c.l.length === 2, r);
  c = cek(() => sayfa(1)); r = await dogrula("flo", d, c, hemen); bak("okunmasına izin olmayan mağazaya istek gitmez, belirsiz", r.sonuc === "belirsiz" && !c.l.length, r);
  const dm = { ornek: d.ornek.map(([u, q]) => [u.replace("www.koton.com", "www.marksandspencer.com.tr"), q]) }, etiket = ek => cek(u => new Response(`<script type="application/ld+json">${JSON.stringify({ "@type": "Product", offers: { price: 200, availability: "https://schema.org/InStock" } })}</script>` + ek(dm.ornek.find(x => x[0] === u)[1])));
  r = await dogrula("ms", dm, etiket(q => `<b>SEPETTE</b> <i>${q.toFixed(2)}</i> <i>200.00</i> `), hemen); bak("M&S: sepet fiyatı bizdekiyle aynıysa uyuyor", r.sonuc === "uyuyor" && r.tutan === 8, r);
  r = await dogrula("ms", dm, etiket(() => ""), hemen); bak("M&S: sayfada sepet fiyatı yoksa etiket fiyatına bakılır, uyuşmuyor", r.sonuc === "uyusmuyor", r);
  r = await dogrula("koton", d, async () => { throw new Error("ağ"); }, hemen); bak("ağ hatası belirsiz", r.sonuc === "belirsiz", r);
  console.log(kaldi ? kaldi + " test kaldı" : "hepsi geçti"); process.exit(kaldi ? 1 : 0);
})();
