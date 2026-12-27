/* Mesajı anlama ölçümü (api/anla.js): anla.json'daki uydurma sohbet mesajları verilen modele sorulur, ham cevap ve süre log'a yazılır.
   Yalnızca GitHub'da elle (manken-olcum.yml, is=sohbet, dene="anla+model"). anla.json: { model: { no: yazı } } */
import fs from "node:fs"; import path from "node:path"; import { ayarla, yanit } from "../../api/yapay.js"; import { anlaGovde } from "../../api/anla.js";
const { CF_TOKEN, CF_HESAP } = process.env, V = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "anla.json"), "utf8"));
export async function anla(m) {
  const I = V[m] || V.hepsi || {}, sira = Object.keys(I), sn = []; let gir = 0, cik = 0, hatali = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { for (let k; (k = sira.shift());) {
    const t0 = Date.now(), govde = ayarla(m, anlaGovde(I[k])); let j = null, hata = "";
    if (/deepseek|nemotron|inkling|glm-|kimi/.test(m)) Object.assign(govde, { max_tokens: 3000, chat_template_kwargs: { enable_thinking: false, thinking: false } });
    try { const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + m, { method: "POST", signal: AbortSignal.timeout(60000), headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(govde) }); j = await r.json(); if (!r.ok) hata = r.status + " " + JSON.stringify(j.errors).slice(0, 200); } catch (e) { hata = e.message; }
    const s = (Date.now() - t0) / 1000, y = j && j.result ? yanit(j.result) : null, u = (j && j.result && j.result.usage) || {}; sn.push(s); gir += +u.prompt_tokens || 0; cik += +u.completion_tokens || 0; if (hata || !y) hatali++;
    console.log("CEVAP " + JSON.stringify({ d: "anla+" + m, k: "anla|" + k, s: +s.toFixed(2), g: u.prompt_tokens, c: u.completion_tokens, hata, y: typeof y === "string" ? y.slice(0, 3000) : y }));
  } }));
  sn.sort((p, q) => p - q); console.log("OZET anla+" + m + " · " + sn.length + " istek · hata " + hatali + " · ortanca " + sn[sn.length >> 1] + " · %90 " + sn[Math.floor(sn.length * .9)] + " sn · girdi " + gir + " çıktı " + cik);
}
