/* Kategori görsellerini Workers AI ile üretir (yalnızca .github/workflows/gorsel.yml çalıştırır).
   İstemler tools/gorsel/kategori-istem.json'da; her biri sabit tohumla (aynı istem → aynı görsel). */
"use strict";
const fs = require("fs"), path = require("path");
const { CF_TOKEN, CF_HESAP } = process.env, MODEL = process.env.MODEL || "@cf/black-forest-labs/flux-1-schnell";
if (!CF_TOKEN || !CF_HESAP) { console.error("CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID yok"); process.exit(1); }
const yalniz = new Set(String(process.env.YALNIZ || "").split(/\s+/).filter(Boolean));
const L = JSON.parse(fs.readFileSync(path.join(__dirname, process.env.ISTEM || "kategori-istem.json"), "utf8")).filter(x => !yalniz.size || yalniz.has(x.k));
const OUT = "/tmp/gorsel"; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  let ok = 0;
  for (const x of L) {
    const t0 = Date.now();
    const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + MODEL, {
      method: "POST", headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" },
      body: JSON.stringify({ prompt: x.prompt, steps: 8 }) });   // flux-1-schnell tohum (seed) almıyor
    const ct = r.headers.get("content-type") || "";
    if (/image\//.test(ct)) { fs.writeFileSync(path.join(OUT, x.k + ".jpg"), Buffer.from(await r.arrayBuffer())); ok++; console.log("OK " + x.k + " " + (Date.now() - t0) + " ms (ikili)"); continue; }
    const j = await r.json().catch(() => null);
    const b64 = j && j.result && (j.result.image || (j.result.images && j.result.images[0]));
    if (r.ok && b64) { fs.writeFileSync(path.join(OUT, x.k + ".jpg"), Buffer.from(b64, "base64")); ok++; console.log("OK " + x.k + " " + (Date.now() - t0) + " ms"); }
    else { console.log("HATA " + x.k + " HTTP " + r.status + " " + JSON.stringify(j && (j.errors || j)).slice(0, 300)); if (r.status === 401 || r.status === 403) break; }
  }
  console.log(ok + "/" + L.length + " görsel");
  if (!ok) process.exit(1);
})();
