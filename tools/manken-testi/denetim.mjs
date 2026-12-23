/* Görsel denetiminin ölçümü (api/denetim.js): önceden üretilmiş görseller + ürün fotoğrafları + elle konmuş doğru cevap. Yalnız GitHub'da çalışır
   (manken-olcum.yml, set adı "denetim" ile başlarsa). MODEL: denenecek model · EN_COK: en çok istek. */
import fs from "node:fs"; import path from "node:path"; import * as D from "../../api/denetim.js"; import { metinUsd } from "../../api/maliyet.js"; import { yanit } from "../../api/yapay.js";
const { CF_TOKEN, CF_HESAP } = process.env, B = import.meta.dirname, EN_COK = +(process.env.EN_COK || 30), MODEL = process.env.MODEL || D.MODEL_DENETIM, yalniz = new Set(String(process.env.YALNIZ || "").split(/\s+/).filter(Boolean));
const S = JSON.parse(fs.readFileSync(path.join(B, process.env.SET), "utf8")).filter(x => !yalniz.size || yalniz.has(x.id)); let n = 0, usd = 0;
const is = S.flatMap(x => x.urunler.map((u, i) => [x, u, i])).slice(0, EN_COK);
const biri = async ([x, u, i]) => { try {
  const g = "data:image/jpeg;base64," + fs.readFileSync(path.join(B, "gorsel", x.id + ".jpg")).toString("base64"), r = await fetch(u.img, { headers: { "User-Agent": "Mozilla/5.0" } }); if (!r.ok) throw new Error("foto " + r.status);
  const p = "data:" + (r.headers.get("content-type") || "image/jpeg").split(";")[0] + ";base64," + Buffer.from(await r.arrayBuffer()).toString("base64");
  let o = D.istek(u, g, p); if (/gemma-4/.test(MODEL)) o = { ...o, chat_template_kwargs: { enable_thinking: false } };
  const c = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + MODEL, { method: "POST", headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(o) }), j = await c.json(); n++;
  if (!c.ok) throw new Error(c.status + " " + JSON.stringify(j.errors).slice(0, 200)); usd += metinUsd(MODEL, j.result) || 0;
  console.log("DENET " + JSON.stringify({ id: x.id, i, rol: u.rol, dogru: (x.fark || {})[u.rol] || "", t: j.result.usage && j.result.usage.prompt_tokens, y: String(typeof yanit(j.result) === "string" ? yanit(j.result) : JSON.stringify(yanit(j.result))).replace(/\s+/g, " ") }));
} catch (e) { console.log("HATA " + x.id + " " + i + " " + String(e.message).slice(0, 220)); } };
for (let i = 0; i < is.length; i += 6) await Promise.all(is.slice(i, i + 6).map(biri));
console.log("BITTI " + n + " istek · " + MODEL + " · ≈ $" + usd.toFixed(5));
