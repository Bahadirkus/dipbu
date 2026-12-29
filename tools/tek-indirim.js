/* Sepet indirimini yalnız bir ürüne yapan mağaza (data/campaigns.js TEK_INDIRIM; uygulamadaki eşi assets/app.js tekIndirim): birlikte alınan böyle ürünlerden
   hangisine düştüğü bilinemez, hepsinde etiket fiyatı sayılır. l: [{ s, f: ödenecek, et: etiket }] · döner: etiketi sayılan ürünler */
const fs = require("fs"), path = require("path"), w = {};
new Function("window", fs.readFileSync(path.join(__dirname, "../data/campaigns.js"), "utf8"))(w);
module.exports = function tekIndirim(l, T = w.TEK_INDIRIM || {}) {
  const m = {};
  l.forEach(e => { const k = e && T[e.s]; if (k && e.f > 0 && e.et > e.f && (k === 1 || Math.abs((1 - e.f / e.et) * 100 - k) < 1)) (m[e.s] = m[e.s] || []).push(e); });
  return new Set(Object.values(m).filter(a => a.length > 1).flat());
};
