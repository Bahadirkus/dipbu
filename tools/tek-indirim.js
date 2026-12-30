/* Sepet indirimini yalnız bir ürüne yapan mağaza (data/campaigns.js TEK_INDIRIM; uygulamadaki eşi assets/app.js tekIndirim): birlikte alınan böyle ürünlerden
   hangisine düştüğü bilinemez, hepsinde etiket fiyatı sayılır. l: [{ s, f: ödenecek, et: etiket }] · döner: etiketi sayılan ürünler */
const fs = require("fs"), path = require("path"), w = {};
new Function("window", fs.readFileSync(path.join(__dirname, "../data/campaigns.js"), "utf8"))(w);
const T = w.TEK_INDIRIM || {}, uygun = e => { const k = e && T[e.s]; return !!k && e.f > 0 && e.et > e.f && (k === 1 || Math.abs((1 - e.f / e.et) * 100 - k) < 1); };
module.exports = function tekIndirim(l) {
  const m = {};
  l.forEach(e => { if (uygun(e)) (m[e.s] = m[e.s] || []).push(e); });
  return new Set(Object.values(m).filter(a => a.length > 1).flat());
};
module.exports.uygun = uygun;   // tek başına: bu ürünün indirimi böyle mi (tools/feed/bildir.js)
