/* Dipbu AI sohbeti ölçümü: istek.json'daki hazır istekler (sistem istemi + deneme mesajı) verilen modellere sorulur; cevap, süre ve belirteç log'a yazılır.
   Yalnızca GitHub'da elle (manken-olcum.yml, is=sohbet). Canlıya ve kimsenin hakkına dokunmaz; mesajlar uydurmadır, gerçek kullanıcı mesajı yoktur.
   DENE: "grup+model" listesi (boşlukla) · FIYAT=1: Cloudflare'in güncel model fiyatları */
import fs from "node:fs"; import path from "node:path"; import { ayarla, yanit } from "../../api/yapay.js";
const { CF_TOKEN, CF_HESAP } = process.env; if (!CF_TOKEN || !CF_HESAP) { console.error("CF_TOKEN / CF_HESAP yok"); process.exit(1); }
const V = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "istek.json"), "utf8")), A = "https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/";
if (process.env.FIYAT === "1") { const t = await (await fetch("https://developers.cloudflare.com/workers-ai/platform/pricing/index.md")).text(); t.split("\n").filter(l => /@cf\/.*(input|M )/i.test(l)).forEach(l => console.log("FIYAT " + l.slice(0, 220))); }
for (const d of (process.env.DENE || "").split(/\s+/).filter(Boolean)) {
  if (d.startsWith("puan+")) { await (await import("./puanla.mjs")).puanla(d.slice(5)); continue; }
  if (d.startsWith("karma+")) { await (await import("./karma.mjs")).karma(d.slice(6)); continue; }
  if (d.startsWith("cesit+")) { await (await import("./cesit.mjs")).cesit(d.slice(6)); continue; }
  if (d.startsWith("anla+")) { await (await import("./anla.mjs")).anla(d.slice(5)); continue; }
  const [g, m] = d.split("+"), sira = Object.keys(V.is).filter(k => k.startsWith(g + "|")), sn = []; let gir = 0, cik = 0, hatali = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { for (let k; (k = sira.shift());) {
    const o = V.is[k], t0 = Date.now(); let j = null, hata = "";
    const govde = ayarla(m, Object.assign({}, V.ayar[g], { messages: [{ role: "system", content: V.sistem[g] }, { role: "user", content: o }] }));
    // Düşünen modeller: düşünme kısa ya da kapalı, cevaba yer kalır
    if (/gpt-oss/.test(m)) Object.assign(govde, { max_tokens: 3000, reasoning_effort: "low" });
    if (/glm-|kimi|qwen3|deepseek-v/.test(m)) Object.assign(govde, { max_tokens: 3000, chat_template_kwargs: { enable_thinking: false, thinking: false } });
    try { const r = await fetch(A + "run/" + m, { method: "POST", signal: AbortSignal.timeout(90000), headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(govde) }); j = await r.json(); if (!r.ok) hata = r.status + " " + JSON.stringify(j.errors).slice(0, 200); } catch (e) { hata = e.message; }
    const s = (Date.now() - t0) / 1000, y = j && j.result ? yanit(j.result) : null, u = (j && j.result && j.result.usage) || {}; sn.push(s); gir += +u.prompt_tokens || 0; cik += +u.completion_tokens || 0; if (hata || !y) hatali++;
    console.log("CEVAP " + JSON.stringify({ d, k, s: +s.toFixed(2), g: u.prompt_tokens, c: u.completion_tokens, hata, y: typeof y === "string" ? y.slice(0, 4000) : y }));
  } }));
  sn.sort((p, q) => p - q); console.log("OZET " + d + " · " + sn.length + " istek · hata " + hatali + " · ortanca " + sn[sn.length >> 1] + " · %90 " + sn[Math.floor(sn.length * .9)] + " sn · girdi " + gir + " çıktı " + cik);
}
