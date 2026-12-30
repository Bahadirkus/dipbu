/* Maskesi çıkarılacak ürün fotoğrafları (tools/maske/uret.py çağırır): katalogdaki yetişkin giysi, ayakkabı ve atkıları, satır başına bir JSON:
   { a: sha1(adres) ilk 20 hane (api/maske.js ile aynı), u: adres, k: kategori, n: ürünün adı, t: 1 (varsa) önünün açık olup olmadığına da bakılır (stores.json "giydirYok", temiz.py) }.   node tools/maske/liste.js <katalog> */
const { YOK } = require("../giydir-yok");
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const KAT = new Set(["gomlek", "tisort", "bluz", "triko", "sweat", "pantolon", "elbise", "tesettur", "takim", "ceket", "mont", "ayakkabi", "bot", "spor"]);
// Spor kategorisinde ürünün türü adından bulunur (api/giyilir.js ile aynı ayrım); anlaşılmayan listelenmez, fotoğrafı bütün gider
const spor = ad => { const t = " " + ad.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ü/g, "u") + " ";
  return /takimi?\s|iki parca/.test(t) ? "takim" : /\s(forma|formasi|jersey)\s/.test(t) ? "tisort" : /\s(tayt\S*|legging\S*|sort|sortu|alti|jogger|pantolon\S*|pants?|etek|etegi)\s/.test(t) ? "pantolon" : /\s(ustu|ust|tisort\S*|t-shirt|tshirt|sweatshirt\S*|hoodie|ceket\S*|polo)\s/.test(t) ? "sweat" : ""; };
const D = process.argv[2] || "data/katalog", gorulen = new Set(), out = [];
for (const f of fs.readdirSync(D).sort()) {
  const m = f.match(/^([a-z]+)-([a-z]+)(-\d+)?\.js$/); if (!m || (!KAT.has(m[2]) && m[2] !== "aksesuar")) continue;
  const c = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(D, f), "utf8"), c);
  const [an, o] = Object.entries(c.window.KATALOG || {})[0] || []; if (!o || !o.r) continue; const tek = YOK[an.split("|")[0]];
  for (const r of o.r) {
    if (!r[4] || r[5] === "c" || (m[2] === "aksesuar" && !/atk[ıi]|\bşal\b/i.test(r[0]))) continue;
    const k = m[2] === "spor" ? spor(r[0]) : m[2]; if (!k) continue;
    let u; try { u = new URL(/^https?:/.test(r[4]) ? r[4] : o.ib + r[4]).toString(); } catch (e) { continue; }
    if (!/^https:/.test(u) || gorulen.has(u)) continue; gorulen.add(u);
    out.push(JSON.stringify({ a: crypto.createHash("sha1").update(u).digest("hex").slice(0, 20), u, k, n: r[0], t: tek && tek.has(m[2]) ? 1 : undefined }));
  }
}
process.stdout.write(out.join("\n") + "\n");
