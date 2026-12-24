/* Maskesi çıkarılacak ürün fotoğrafları (tools/maske/uret.py çağırır): katalogdaki yetişkin giysi, ayakkabı ve atkıları, satır başına bir JSON:
   { a: sha1(adres) ilk 20 hane (api/maske.js ile aynı), u: adres, k: kategori, n: ürünün adı }.   node tools/maske/liste.js <katalog> */
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const KAT = new Set(["gomlek", "tisort", "bluz", "triko", "sweat", "pantolon", "elbise", "tesettur", "takim", "ceket", "mont", "ayakkabi", "bot"]);
const D = process.argv[2] || "data/katalog", gorulen = new Set(), out = [];
for (const f of fs.readdirSync(D).sort()) {
  const m = f.match(/^([a-z]+)-([a-z]+)(-\d+)?\.js$/); if (!m || (!KAT.has(m[2]) && m[2] !== "aksesuar")) continue;
  const c = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(D, f), "utf8"), c);
  const o = Object.values(c.window.KATALOG || {})[0]; if (!o || !o.r) continue;
  for (const r of o.r) {
    if (!r[4] || r[5] === "c" || (m[2] === "aksesuar" && !/atk[ıi]|\bşal\b/i.test(r[0]))) continue;
    let u; try { u = new URL(/^https?:/.test(r[4]) ? r[4] : o.ib + r[4]).toString(); } catch (e) { continue; }
    if (!/^https:/.test(u) || gorulen.has(u)) continue; gorulen.add(u);
    out.push(JSON.stringify({ a: crypto.createHash("sha1").update(u).digest("hex").slice(0, 20), u, k: m[2], n: r[0] }));
  }
}
process.stdout.write(out.join("\n") + "\n");
