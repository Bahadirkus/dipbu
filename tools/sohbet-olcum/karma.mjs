/* Karma kombin ölçümü: uygulamanın gönderdiği istekler (karma.json) canlıdaki kodla (api/kur.js) modele sorulur. Yalnızca GitHub'da elle (is=sohbet, dene "karma+model"). */
import fs from "node:fs"; import path from "node:path"; import { kurIstek, kurSor, kurSina } from "../../api/kur.js";
const { CF_TOKEN, CF_HESAP } = process.env, A = "https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/";
const env = { AI: { async run(m, o) { const r = await fetch(A + m, { method: "POST", signal: AbortSignal.timeout(60000), headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(o) }), j = await r.json(); if (!r.ok) throw new Error(r.status + " " + JSON.stringify(j.errors).slice(0, 160)); return j.result; } } };
export async function karma(m) {
  const V = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "karma.json"), "utf8")), sira = Object.keys(V), sn = []; let usd = 0;
  const sinav = await kurSina(env, m).catch(e => String(e.message)); console.log("SINAV " + m + " " + sinav);
  await Promise.all(Array.from({ length: 6 }, async () => { for (let k; (k = sira.shift());) { const t0 = Date.now(), olcu = {}; let u = null, hata = "";
    try { u = await kurSor(env, kurIstek(V[k]), null, olcu, m); } catch (e) { hata = e.message; } const s = (Date.now() - t0) / 1000; sn.push(s); usd += olcu.usd || 0; console.log("KARMA " + JSON.stringify({ m, k, u, s, hata })); } }));
  sn.sort((a, b) => a - b); console.log("OZET karma+" + m + " · " + sn.length + " istek · ortanca " + sn[sn.length >> 1] + " · %90 " + sn[Math.floor(sn.length * .9)] + " sn · " + usd.toFixed(4) + " $");
}
