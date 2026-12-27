/* Sosyal medya sıkı denetiminin ölçümü (api/denetim.js katmanIstek): canlıdaki hazır manken görsellerinde üst parçanın altında fazladan yaka var mı.
   Yalnızca GitHub'da (manken-olcum.yml is=katman). Set: set-katman.json, "yaka" gözle bakılan doğru cevap. Her görsel 3 kez sorulur (≈ $0,0001). Görsel üretilmez. */
import fs from "node:fs"; import sharp from "sharp"; import * as D from "../../api/denetim.js"; import { yanit } from "../../api/yapay.js";
const { CF_TOKEN, CF_HESAP } = process.env, S = JSON.parse(fs.readFileSync(new URL("./set-katman.json", import.meta.url), "utf8")); let yanlis = 0;
await Promise.all(S.map(async x => {
  const veri = Buffer.from(await (await fetch(x.resim)).arrayBuffer()), m = await sharp(veri).metadata(), [us, al, ya] = D.BOLGE.ust, yan = Math.round(m.width * ya), ust = Math.round(m.height * us);
  const r = await sharp(veri).extract({ left: yan, top: ust, width: m.width - 2 * yan, height: m.height - ust - Math.round(m.height * al) }).resize({ width: 640 }).jpeg({ quality: 88 }).toBuffer();
  const o = D.katmanIstek({ rol: "ust", k: x.k }, "data:image/jpeg;base64," + r.toString("base64")); if (!o) return console.log(x.id + ": sorulmaz (" + x.k + ")");
  const c = await Promise.all([0, 1, 2].map(async () => { const q = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + D.MODEL_DENETIM, { method: "POST", headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ ...o, chat_template_kwargs: { enable_thinking: false } }) }), j = await q.json().catch(() => null); return q.ok && j ? D.katmanCoz(yanit(j.result)) : "HTTP " + q.status; }));
  const iyi = c.every(v => v === x.yaka); if (!iyi) yanlis++; console.log((iyi ? "doğru  " : "YANLIŞ ") + x.id + " beklenen " + x.yaka + " · " + c.join(" "));
}));
console.log(yanlis + " yanlış / " + S.length);
