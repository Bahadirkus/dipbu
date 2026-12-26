/* Çeşitlilik ölçümü: aynı istek art arda 5 kez; önceki turlarda gösterilen ürün sonraki turun adaylarından çıkarılır. Yalnızca GitHub'da elle (is=sohbet, dene "cesit+model"). */
import fs from "node:fs"; import path from "node:path"; import { ayarla, yanit } from "../../api/yapay.js";
const { CF_TOKEN, CF_HESAP } = process.env, A = "https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/";
const oku = f => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, f), "utf8"));
export async function cesit(m) {
  const V = oku("istek.json"), C = oku("cesit.json"), son = V.sistem.kur;
  await Promise.all(Object.keys(C).map(async i => { const gor = new Set();
    for (const t of C[i]) { // t: { k, bas, l: [[rol, no, anahtar, satır]] }
      let rol = "", l = []; for (const [r, no, a, s] of t.l) { if (gor.has(a)) continue; if (r !== rol) l.push((rol = r) + ":"); l.push(no + " | " + s); }
      const t0 = Date.now(); let y = null, hata = "";
      const g = Object.assign(ayarla(m, Object.assign({}, V.ayar.kur, { messages: [{ role: "system", content: son }, { role: "user", content: t.bas + "\nÜrünler:\n" + l.join("\n") }] })), { max_tokens: 3000, reasoning_effort: "low" });
      try { const r = await fetch(A + m, { method: "POST", signal: AbortSignal.timeout(90000), headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(g) }), j = await r.json(); if (!r.ok) hata = r.status + " " + JSON.stringify(j.errors).slice(0, 200); y = j.result ? yanit(j.result) : null; } catch (e) { hata = e.message; }
      let u = []; try { u = (typeof y === "string" ? JSON.parse(y.slice(y.indexOf("{"), y.lastIndexOf("}") + 1)) : y).urunler || []; } catch (e) { hata = hata || "cevap okunamadı"; }
      for (const no of u) { const x = t.l.find(q => q[1] === no); if (x) gor.add(x[2]); }
      console.log("CESIT " + JSON.stringify({ k: t.k, u, s: (Date.now() - t0) / 1000, hata }));
    } }));
}
