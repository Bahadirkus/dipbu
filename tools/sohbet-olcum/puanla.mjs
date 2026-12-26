/* Bağımsız puanlama: aynı istek için üç kombin (A, B, C; hangisinin hangi yoldan geldiği yazmaz, sırası karışıktır) ürün fotoğraflarıyla tek resimde
   dizilir ve bir görme modeline puanlatılır. Yalnızca GitHub'da elle (manken-olcum.yml, is=sohbet, dene "puan+model"). */
import fs from "node:fs"; import path from "node:path"; import sharp from "sharp"; import { yanit } from "../../api/yapay.js";
const { CF_TOKEN, CF_HESAP } = process.env, A = "https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/";
const V = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "puan.json"), "utf8")), W = 200, H = 260;
const foto = new Map(), al = u => { if (!foto.has(u)) foto.set(u, (async () => { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); return r.ok ? await sharp(Buffer.from(await r.arrayBuffer())).resize(W - 8, H - 8, { fit: "contain", background: "#fff" }).flatten({ background: "#fff" }).toBuffer() : null; } catch (e) { return null; } })()); return foto.get(u); };
const yazi = (t, w, h) => Buffer.from('<svg width="' + w + '" height="' + h + '"><text x="10" y="' + (h / 2 + 14) + '" font-size="42" font-family="sans-serif">' + t + "</text></svg>");
async function resim(l) { const c = []; for (let j = 0; j < l.length; j++) { c.push({ input: yazi("ABC"[j], 60, H), left: 0, top: j * H }); for (let i = 0; i < l[j].length; i++) { const f = l[j][i][0] && await al(l[j][i][0]); if (f) c.push({ input: f, left: 60 + i * W, top: j * H + 4 }); } }
  return "data:image/jpeg;base64," + (await sharp({ create: { width: 60 + 7 * W, height: 3 * H, channels: 3, background: "#fff" } }).composite(c).jpeg({ quality: 80 }).toBuffer()).toString("base64"); }
const ISTEM = "Sen deneyimli ve titiz bir moda editörüsün. Aynı müşteri isteği için hazırlanmış üç kombin (A, B, C satırları) ürün fotoğraflarıyla gösteriliyor; ürün adları ve fiyatları da yazılı. " +
  "Her kombine 1-10 arası puan ver. Ölç: istenen yer ve duruma uyum, mevsime uyum (aksi yazmıyorsa bugün 26 Aralık, İstanbul), kişinin yazdığı yaş, beden, tarz, bütçe ve istemediklerine uyum, renk ve parçaların birbirine yakışması, eksik ya da gereksiz parça. " +
  "Fotoğrafı görünmeyen ürünü adından değerlendir. Farklı olanlara farklı puan ver. Yalnızca JSON döndür: {\"A\": puan, \"B\": puan, \"C\": puan, \"neden\": \"en çok 25 kelime\"}";
export async function puanla(m) {
  const sira = Object.keys(V), sn = []; let gir = 0, cik = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { for (let k; (k = sira.shift());) {
    const v = V[k], t0 = Date.now(); let j = null, hata = "";
    const metin = "Müşteri (" + v.kim[0] + "): " + v.t + "\n" + v.l.map((l, i) => "ABC"[i] + ": " + (l.map(x => x[1] + " (" + x[2] + " TL)").join("; ") || "kombin kurulamadı")).join("\n");
    const g = { messages: [{ role: "system", content: ISTEM }, { role: "user", content: [{ type: "text", text: metin }, { type: "image_url", image_url: { url: await resim(v.l) } }] }], max_tokens: 1500, temperature: 0, chat_template_kwargs: { enable_thinking: false, thinking: false } };
    try { const r = await fetch(A + m, { method: "POST", signal: AbortSignal.timeout(90000), headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(g) }); j = await r.json(); if (!r.ok) hata = r.status + " " + JSON.stringify(j.errors).slice(0, 200); } catch (e) { hata = e.message; }
    const u = (j && j.result && j.result.usage) || {}, s = (Date.now() - t0) / 1000; gir += +u.prompt_tokens || 0; cik += +u.completion_tokens || 0; sn.push(s);
    console.log("CEVAP " + JSON.stringify({ d: "puan+" + m, k: "puan|" + k, s, g: u.prompt_tokens, c: u.completion_tokens, hata, y: j && j.result ? yanit(j.result) : null }));
  } }));
  console.log("OZET puan+" + m + " · " + sn.length + " istek · fotoğraf yok " + (await Promise.all(foto.values())).filter(x => !x).length + "/" + foto.size + " · girdi " + gir + " çıktı " + cik);
}
