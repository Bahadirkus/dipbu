/* Fotoğraftan kombin ölçümü: api/worker.js'in kendi istemi ve şemasıyla set.json'daki fotoğraflar her modele sorulur (yalnızca GitHub'da,
   .github/workflows/manken-olcum.yml, is=foto). Canlıya ve kimsenin hakkına dokunmaz. Log'a süre, belirteç, tutar, bulunan parçalar ve
   (KUCUK=1) küçük fotoğraf yazılır: doğru cevap gözle belirlenir. Fotoğraf başına ≈ 0,001 $.
   DENE: "model[+duz]" listesi (boşlukla; +duz: şemasız) · YALNIZ: fotoğraf kimlikleri · AYNI: aynı anda kaç istek (model başına) */
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import sharp from "sharp";
import { metinUsd } from "../../api/maliyet.js"; import { ayarla, yanit } from "../../api/yapay.js";
const { CF_TOKEN, CF_HESAP } = process.env, KOK = path.resolve(import.meta.dirname, "../.."), AYNI = +(process.env.AYNI || 3);
if (!CF_TOKEN || !CF_HESAP) { console.error("CF_TOKEN / CF_HESAP yok"); process.exit(1); }
const w = fs.readFileSync(path.join(KOK, "api/worker.js"), "utf8"), a = w.indexOf("const KATEGORI"), b = w.indexOf("/* ===== /asistan");
const gecici = path.join(fs.mkdtempSync("/tmp/foto-"), "w.mjs"); fs.writeFileSync(gecici, w.slice(a, b).replace(/^async function modelSor[\s\S]*?^}$/m, "") + "\nexport { temizle, jsonBul, fotoIstek };\n");
const W = await import(gecici), DENE = (process.env.DENE || "@cf/meta/llama-4-scout-17b-16e-instruct @cf/google/gemma-4-26b-a4b-it").split(/\s+/).filter(Boolean), yalniz = new Set(String(process.env.YALNIZ || "").split(/\s+/).filter(Boolean));
const S = JSON.parse(fs.readFileSync(path.join(KOK, "tools/foto-testi/set.json"), "utf8")).filter(x => !yalniz.size || yalniz.has(x.id)), F = [];
for (const x of S) try {
  const ham = x.git ? execFileSync("git", ["show", "origin/urun-gorsel:" + x.git], { maxBuffer: 2e7 }) : Buffer.from(await (await fetch(x.img, { headers: { "user-agent": "Mozilla/5.0" } })).arrayBuffer());
  const j = await sharp(ham).rotate().flatten({ background: "#ffffff" }).resize(640, 640, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  F.push({ ...x, resim: "data:image/jpeg;base64," + j.toString("base64") });
  if (process.env.KUCUK === "1") { const t = (await sharp(j).resize(260, 340, { fit: "inside" }).jpeg({ quality: 65 }).toBuffer()).toString("base64"); for (let i = 0; i < t.length; i += 6000) console.log("RESIM " + x.id + " " + t.slice(i, i + 6000)); }
} catch (e) { console.log("UYARI fotoğraf yok " + x.id + " " + e.message); }
await Promise.all(DENE.map(async d => {
  const [m, duz] = d.split("+"), sira = F.slice(), sn = []; let usd = 0;
  await Promise.all(Array.from({ length: AYNI }, async () => { for (let f; (f = sira.shift());) {
    const t0 = Date.now(); let j = null, r = null, hata = "";
    try { r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + m, { method: "POST", signal: AbortSignal.timeout(120000), headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(ayarla(m, W.fotoIstek(f.resim, !duz))) });
      j = await r.json(); if (!r.ok) hata = r.status + " " + JSON.stringify(j.errors).slice(0, 160); } catch (e) { hata = e.message; }
    const s = (Date.now() - t0) / 1000, c = j && j.result && W.jsonBul(yanit(j.result)), u = (j && j.result && metinUsd(m, j.result)) || 0; sn.push(s); usd += u;
    console.log("CEVAP " + JSON.stringify({ d, id: f.id, s: +s.toFixed(1), kul: j && j.result && j.result.usage, usd: u, hata, sonuc: c ? W.temizle(c) : null, ham: c || hata ? undefined : String(j && j.result && yanit(j.result)).slice(0, 200) }));
  } }));
  sn.sort((p, q) => p - q); console.log("OZET " + d + " · " + sn.length + " istek · ortanca " + sn[sn.length >> 1] + " · en uzun " + sn[sn.length - 1] + " sn · " + usd.toFixed(4) + " $");
}));
