/* Fotoğraf kesim modellerini indirir: node tools/sosyal/kalip/modeller.js <klasör>. Sürümler sabittir ve özetleri denetlenir (modeller.json). Lisanslar: Grounding DINO ve SAM 2.1 Apache-2.0, BiRefNet MIT. */
"use strict";
const fs = require("fs"), path = require("path"), { createHash } = require("crypto"), { Readable } = require("stream"), { pipeline } = require("stream/promises"), D = process.argv[2];
const ozet = async f => { const h = createHash("sha256"); await pipeline(fs.createReadStream(f), h); return h.digest("hex"); };
(async () => {
  if (!D) throw new Error("klasör yazılmadı"); fs.mkdirSync(D, { recursive: true });
  await Promise.all(JSON.parse(fs.readFileSync(path.join(__dirname, "modeller.json"), "utf8")).map(async m => { const f = path.join(D, m.ad); let h;
    if (fs.existsSync(f) && await ozet(f) === m.sha) return;
    for (let i = 0; i < 4; i++) try { const r = await fetch("https://huggingface.co/onnx-community/" + m.u, { signal: AbortSignal.timeout(240e3) }); if (!r.ok) throw new Error("HTTP " + r.status); await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(f)); if (await ozet(f) !== m.sha) throw new Error("özeti tutmuyor"); return; }
      catch (e) { h = e; await new Promise(c => setTimeout(c, 4000 * (i + 1))); } throw new Error(m.ad + ": " + h.message); }));
})().catch(e => { console.error("HATA: model indirilemedi: " + e.message); process.exit(1); });
