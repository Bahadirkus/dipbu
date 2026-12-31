/* Mankende gör ölçümü: api/manken.js'in kendi istemi ve pano düzeniyle, test setindeki kombinleri üretir (yalnızca GitHub'da,
   .github/workflows/manken-olcum.yml). Kimsenin hakkından düşmez, canlı önbelleğe yazmaz. Görseller log'a küçük JPEG olarak (base64) yazılır:
   indirme alanı bazı ortamlarda kapalı. Maliyet: görsel başına ≈ $0,0014; EN_COK sınırı aşılamaz.
   KURU=<klasör>: model çağrılmaz, yalnız modele gidecek panolar yazılır · MASKESIZ=1: maske kullanılmaz
   SET: tools/manken-testi/ altındaki dosya · YALNIZ: kimlikler (boşlukla; boş = hepsi) · TOHUM_EK: aynı kombin bu farklı tohumlarla
   da (ör. "0 100 200") · KAYNAK: başka bir manken.js (öncesi/sonrası karşılaştırması) · EN_COK: en çok üretim (işaretlenen denemeler dahil) */
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url"; import sharp from "sharp";
import * as UYG from "../../api/uygunsuz.js"; import * as D from "../../api/denetim.js"; import * as MASKE from "../../api/maske.js"; import { metinUsd } from "../../api/maliyet.js"; import { yanit } from "../../api/yapay.js"; import * as K from "../../api/kontrol.js"; import * as KS from "../../api/kes.js"; import * as RN from "../../api/renk.js"; import { decode } from "../../api/jpeg.js";
const { CF_TOKEN, CF_HESAP } = process.env, KOK = path.resolve(import.meta.dirname, "../.."), EN_COK = +(process.env.EN_COK || 30);
if (!CF_TOKEN || !CF_HESAP) { console.error("CF_TOKEN / CF_HESAP yok"); process.exit(1); }
// Worker kodu Node'da: yalnızca Cloudflare'e özgü içe aktarmalar çıkarılır, istem/pano/üretim işlevleri olduğu gibi kullanılır
const kaynak = fs.readFileSync(path.join(KOK, process.env.KAYNAK || "api/manken.js"), "utf8").replace(/^import .*$/gm, "").replace("export class Manken extends DurableObject", "class Manken") + "\nconst { maskeler, yerlestir, ortu } = globalThis.MASKE; const { coz } = globalThis.KS; const { acikGiysi } = globalThis.UYG;\nexport { pano, flux, TABAN_TOHUM, ISTEM_SURUM, BAS_KIRP_GK, avatarYuzu, yuzPano, aksMi };\n";
globalThis.UYG = UYG; globalThis.MASKE = MASKE; globalThis.KS = KS;
const gecici = path.join(fs.mkdtempSync("/tmp/mnk-"), "manken.mjs"); fs.writeFileSync(gecici, kaynak);
const M = await import(pathToFileURL(gecici));
const oku = async s => Buffer.from(await new Response(s).arrayBuffer());
// Cloudflare Images bağlamasının kullanılan kısmı (sharp ile)
const boyutla = async (b, o) => { if (!o) return b; let s = sharp(b).rotate(); const m = await sharp(b).metadata(), k = { top: 0, left: 0, right: 0, bottom: 0, ...o.trim };
  if (o.trim) s = sharp(await s.extract({ left: k.left, top: k.top, width: m.width - k.left - k.right, height: m.height - k.top - k.bottom }).toBuffer());
  return s.flatten({ background: "#ffffff" }).resize(o.width, o.height, { fit: o.fit === "cover" ? "cover" : "contain", background: "#ffffff" }).png().toBuffer(); };
const girdi = akim => { const X = { katman: [], o: null, transform(o) { X.o = o; return X; }, draw(g, yer) { X.katman.push([g, yer]); return X; },
  async ham() { return boyutla(await oku(akim), X.o); },
  async output(f) { let b = await X.ham(); if (X.katman.length) b = await sharp(b).composite(await Promise.all(X.katman.map(async ([g, y]) => ({ input: await g.ham(), left: y.left, top: y.top })))).png().toBuffer();
    const j = await sharp(b).jpeg({ quality: f.quality || 86 }).toBuffer(); return { response: () => new Response(j) }; } }; return X; };
let cagri = 0;
/* Set adı "denetim" ile başlarsa günün kombini yolu ölçülür: ürün fotoğrafı tarifi → üretim → görselin tarifi → kıyas (api/denetim.js).
   TOHUM_EK=oku: yalnız ürün fotoğrafının tarifi yazılır, görsel üretilmez.
   DUZ=1 (tohum "var"): görsel üretilmez, gorsel/<id>.jpg denetlenir (elle konmuş "fark" ile kıyaslanır). */
const DEN = /^denetim/.test(process.env.SET || ""), VAR = process.env.TOHUM_EK === "var"; let metin = 0;
const sorgu = async o => { const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + D.MODEL_DENETIM, { method: "POST", headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ ...o, chat_template_kwargs: { enable_thinking: false } }) }), j = await r.json().catch(() => null);
  if (!r.ok || !j) { console.log("UYARI tarif " + r.status); return null; } metin += metinUsd(D.MODEL_DENETIM, j.result) || 0; return yanit(j.result); };
/* KONTROL=1: her görsel, üretildikten sonra iki yolla denetlenir ve cevaplar yazılır (karar burada verilmez; elle bakılanla kıyaslanır):
   A: api/denetim.js tarif + kıyas · B: api/kontrol.js bölge bölge (KONTROL_MODEL: boşlukla modeller). Ürün için set'teki "olcut" maskesi varsa o kullanılır. */
const DONGU = /^set-rastgele/.test(process.env.SET || "");   // canlıdaki gibi: uymayan görsel yeniden çizilir (4B, 4B, 9B)
const KON = !!process.env.KONTROL, KM = String(process.env.KONTROL_MODEL || D.MODEL_DENETIM).trim().split(/\s+/); let kUsd = 0, kSn = [];
const ksor = async (model, o) => { for (let d = 0; d < 3; d++) { const t = Date.now(), r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + model, { method: "POST", headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" }, body: JSON.stringify(/gemma/.test(model) ? { ...o, chat_template_kwargs: { enable_thinking: false } } : o) }), j = await r.json().catch(() => null);
  if (r.ok && j) { const usd = metinUsd(model, j.result) || 0, sn = (Date.now() - t) / 1000; kUsd += usd; kSn.push(sn); return { y: yanit(j.result), usd, sn }; } console.log("UYARI kontrol " + r.status + " " + JSON.stringify(j && j.errors).slice(0, 160)); await new Promise(k => setTimeout(k, 1500 * (d + 1))); } return null; };
async function kontrol(x, P, veri, sade, ek, panolar) { const kotu = [];
  const m = await sharp(veri).metadata(); await Promise.all(P.flat().map(async u => { const h = x.urunler.find(y => y.img === u.img) || {}, url = new URL(u.img).toString(), eski = MSK.get(url);
    if (h.olcut !== undefined) MSK.set(url, h.olcut); const sol = Buffer.from(await M.pano(env, [u], 0, 0)); if (h.olcut !== undefined) MSK.set(url, eski);
    const kes = async ([us, al, ya]) => sharp(veri).extract({ left: Math.round(m.width * ya), top: Math.round(m.height * us), width: Math.round(m.width * (1 - 2 * ya)), height: Math.round(m.height * (1 - us - al)) }).toBuffer();
    const kutu = async b => sharp(b).resize(504, 640, { fit: "contain", background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer(), sag = await kes(K.yer(u.rol));
    const cift = await sharp({ create: { width: 1024, height: 640, channels: 3, background: "#ffffff" } }).composite([{ input: await kutu(await sharp(sol).trim({ threshold: 12 }).toBuffer().catch(() => sol)), left: 0, top: 0 }, { input: await kutu(sag), left: 520, top: 0 }]).jpeg({ quality: 88 }).toBuffer();
    const rl = P.flat().map(y => y.rol), pi = P.findIndex(l => l.includes(u)), hy = M.hucreYeri(panolar[pi], P[pi].length, P[pi].indexOf(u), P[pi].some(y => M.aksMi(y.rol))),
      solR = h.olcut !== undefined ? await kutu(sol) : Buffer.from(KS.kes(KS.coz(hy.b), hy.x, hy.y, hy.w, hy.h).jpeg), sagR = Buffer.from(KS.bolge(KS.coz(veri), K.yer(u.rol)).jpeg),   // canlıdaki kesme (api/kes.js)
      uu = { ...u, ad: h.ad }, tarif = async (r, urun) => { const c = await ksor(D.MODEL_DENETIM, D.tarifIstek(uu, adres(r, "image/jpeg"), urun)); return c && D.tarifCoz(uu, c.y); };
    const [b, a, ...B] = await Promise.all([DONGU ? null : tarif(sol, true), DONGU ? null : tarif(await sharp(sag).resize({ width: 640 }).jpeg({ quality: 88 }).toBuffer(), false), ...KM.flatMap(k => [ksor(k, K.istek(uu, rl, adres(solR, "image/jpeg"), true)), ksor(k, K.istek(uu, rl, adres(sagR, "image/jpeg"), false))])]);
    const renk = RN.renkOlc(decode(solR, { useTArray: true }), decode(sagR, { useTArray: true }), u.rol), kd = RN.kaydi(renk);
    if (kd || (K.fark(uu, rl, B[0] && K.coz(B[0].y), B[1] && K.coz(B[1].y)) || []).some(k => !sade || k !== "graphic")) kotu.push(u.rol);
    console.log("KONTROL " + JSON.stringify({ id: x.id + ek, sade: !!sade, kd, renk, rol: u.rol, k: u.k, A: DONGU ? [] : D.kiyas(uu, a, D.adDuzelt(uu, b), true), a, b, B: KM.map((m, i) => { const [p, q] = [B[2 * i], B[2 * i + 1]], x = p && K.coz(p.y), y = q && K.coz(q.y); return { m: m.split("/").pop(), usd: [p, q].map(c => c && +c.usd.toFixed(6)), sn: [p, q].map(c => c && +c.sn.toFixed(1)), u: x, v: y, fark: K.fark(uu, rl, x, y) }; }) }));
    const t = cift.toString("base64"); for (let i = 0; i < t.length; i += 6000) console.log("CIFT " + x.id + ek + "_" + u.rol + " " + t.slice(i, i + 6000)); })); return kotu; }
const adres = (veri, tip) => "data:" + tip + ";base64," + Buffer.from(veri).toString("base64");
const MSK = new Map();   // set'teki ürünün "maske" alanı (api/maske.js biçimi); MASKESIZ=1: yok sayılır (öncesi)
const env = { MASKE_OKU: async img => process.env.MASKESIZ ? "" : MSK.get(img) || "", IMAGES: { input: girdi, info: async a => sharp(await oku(a)).metadata() }, AI: { async run(model, o) {
  if (cagri >= EN_COK) throw new Error("üretim sınırı (" + EN_COK + ")"); cagri++;
  const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/ai/run/" + model, { method: "POST", headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": o.multipart.contentType }, body: await oku(o.multipart.body) });
  const j = await r.json().catch(() => null); if (!r.ok || !j || !j.result) throw new Error("HTTP " + r.status + " " + JSON.stringify(j && j.errors).slice(0, 200)); return j.result; } } };
const yalniz = new Set(String(process.env.YALNIZ || "").split(/\s+/).filter(Boolean));
const S = JSON.parse(fs.readFileSync(path.join(KOK, "tools/manken-testi", process.env.SET || "set-canta.json"), "utf8")).filter(x => !yalniz.size || yalniz.has(x.id))
  .flatMap(x => String(VAR || process.env.TOHUM_EK === "oku" ? "0" : process.env.TOHUM_EK || "0").split(/\s+/).map(e => +e ? Object.assign({}, x, { id: x.id + "+" + e, tohum: x.tohum + +e }) : x))
  // MODELLER: aynı ürün, aynı girdi ve aynı tohum her modelle (ör. "flux-2-klein-4b flux-2-klein-9b"); canlıdaki modeli değiştirmez
  .flatMap(x => (process.env.MODELLER || "").trim() ? process.env.MODELLER.trim().split(/\s+/).map(m => Object.assign({}, x, { id: x.id + "@" + m.replace(/^flux-2-/, ""), model: "@cf/black-forest-labs/" + m })) : [x]);
for (const x of S) for (const u of x.urunler) if (u.maske) MSK.set(new URL(u.img).toString(), u.maske);
const taban = {}, tamTaban = {}, KENDI = !!process.env.KENDINDE;   // KENDINDE=1: Kendinde gör'ün düzeni (yüz panoda, ürün yarım panoda); kişi yerine sabit manken
const EKI = /KENDINDE_EK = "([^"]*)"/.exec(fs.readFileSync(path.join(KOK, "api/avatar.js"), "utf8"))[1]; let usd = 0, ok = 0;
for (const c of ["kadin", "erkek"]) { const r = await fetch("https://dipbu-api.dipbu-app.workers.dev/manken/taban/" + c + "/" + M.TABAN_TOHUM[c] + ".jpg"); if (!r.ok) throw new Error("taban " + r.status);
  tamTaban[c] = new Uint8Array(await r.arrayBuffer()); taban[c] = await sharp(Buffer.from(tamTaban[c])).resize(378, 504, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer(); }
console.log("istem sürümü " + M.ISTEM_SURUM + " · " + S.length + " kombin");
// "ekle": denenen istem cümlesi, "length, fit and cut." sonrasına eklenir (canlıdaki istem değişmez)
const EKLE = (x, s) => x.ekle ? s.replace("length, fit and cut. ", "$&" + x.ekle + " ") : s;
const biri = async x => {
  try {
    const ist = M.mankenIstek({ cins: x.cins, urunler: x.urunler }, ["atki", "kemer"], 2, x.tek ? 1 : 2);   // tek: ürün sayfasındaki Kendinde gör (istemTek), sabit mankende
    if (x.tek && ist.urunler) { const u = ist.urunler[0], t = M.tekTur(u.rol, u.k, x.urunler[0].ad); if (t) u.tur = t; } if (typeof ist === "string") throw new Error(ist);
    const P = M.panolar(ist.urunler, DEN), T = new Map();
    if (DEN) await Promise.all(P.flat().map(async u => { const h = x.urunler.find(y => y.img === u.img), r = await M.gorselCek(u.img, u.o); T.set(u, D.adDuzelt(h, D.tarifCoz(u, await sorgu(D.tarifIstek({ ...u, ad: h.ad }, adres(r.veri, r.tip.split(";")[0]), true))))); const y = D.turu(u, T.get(u)); if (y) u.tur = y; }));
    if (process.env.TOHUM_EK === "oku") { P.flat().forEach(u => console.log("TARIF " + JSON.stringify({ id: x.id, ad: x.urunler.find(y => y.img === u.img).ad, elenir: D.cizilmez(T.get(u)), t: T.get(u) }))); ok++; return; }   // yalnız ürün fotoğrafları okunur, görsel çizilmez
    const yy = !KENDI ? null : x.tek ? { i: -1, yer: "Image 2" } : M.yuzYeri(P), yuz = yy ? await M.avatarYuzu(env, tamTaban[x.cins]) : null, yanP = x.tek && yuz && !x.yansiz ? await M.yuzPano(env, yuz, P[0][0]) : null; if (yanP) yy.yer = "The left half of image 2"; if (KENDI) console.log("YAN " + x.id + " " + P[0][0].rol + " " + (yanP ? 1 : 0));
    const pano = butun => Promise.all(P.map((p, i) => M.pano(env, yuz && i === yy.i ? p.concat([{ veri: yuz, rol: "yuz" }]) : p, DEN ? M.BAS_KIRP_GK : 0, butun)).concat(x.tek && yuz ? [yanP || M.pano(env, [{ veri: yuz, rol: "yuz" }])] : [])), B = VAR ? [] : await pano(); let den = 1;
    if (process.env.KURU) { B.forEach((b, i) => fs.writeFileSync(path.join(process.env.KURU, x.id + "-" + i + ".jpg"), b)); ok++; return; }   // yalnız panolar yazılır, model çağrılmaz
    const t0 = Date.now(), f = VAR ? { veri: fs.readFileSync(path.join(KOK, "tools/manken-testi/gorsel", x.id + ".jpg")), deneme: 0 } : await M.flux(x.model ? { ...env, MODEL_MANKEN: x.model } : env, EKLE(x, x.tek ? M.istemTek(x.cins, P[0][0], !!yanP) : M.istem(x.cins, P, DEN ? P.flat().map(u => D.cumle(u, T.get(u))).join("") : "")) + (yuz ? " " + EKI.replace("{yer}", yy.yer) : ""), [taban[x.cins], ...B], x.tohum, () => pano(1));
    den = f.deneme;
    const tam = adres(f.veri, "image/jpeg"), yakin = async rol => { const m = await sharp(Buffer.from(f.veri)).metadata(), [us, al, ya] = D.BOLGE[rol];
      return adres(await sharp(Buffer.from(f.veri)).extract({ left: Math.round(m.width * ya), top: Math.round(m.height * us), width: Math.round(m.width * (1 - 2 * ya)), height: Math.round(m.height * (1 - us - al)) }).resize({ width: 640 }).jpeg({ quality: 88 }).toBuffer(), "image/jpeg"); };
    if (DEN) console.log("DENET " + JSON.stringify({ id: x.id, rol: "ek", el: (x.fark || {}).ek || "", fark: D.ekCoz(await sorgu(D.tarifIstek({ rol: "ek" }, tam)), P.flat().map(u => u.rol)) || ["okunamadı"] }));
    if (DEN) await Promise.all(P.flat().map(async u => { const a = await D.gorselTarif(u, tam, yakin, sorgu), b = T.get(u); console.log("DENET " + JSON.stringify({ id: x.id, rol: u.rol, el: (x.fark || {})[u.rol] || "", fark: D.kiyas(u, a, b, P.flat().some(y => y.k === "pantolon")), a, b })); }));
    if (VAR) { ok++; return; }
    const tek_ = /9b/.test(x.model || "") ? 0.015 + (1 + B.length) * 504 * 504 / 1048576 * 0.002 : 4 * 0.000287 + (1 + B.length) * 0.000059; usd += den * tek_; ok++;
    console.log("SURE " + x.id + " " + ((Date.now() - t0) / 1000).toFixed(1) + " sn " + (den * tek_).toFixed(5) + " $");
    if (KON) { let kotu = await kontrol(x, P, Buffer.from(f.veri), f.sade, "", B);
      for (let d = 1; DONGU && kotu.length && d < 3; d++) { const t1 = Date.now(), m9 = d === 2, g = await M.flux(env, x.tek ? M.istemTek(x.cins, P[0][0], !!yanP) : M.istem(x.cins, P), [taban[x.cins], ...B], x.tohum + 1000 * d, () => pano(1), 0, m9 ? "@cf/black-forest-labs/flux-2-klein-9b" : undefined);
        const u9 = g.deneme * (m9 ? 0.015 + (1 + B.length) * 504 * 504 / 1048576 * 0.002 : tek_); usd += u9; kotu = await kontrol(x, P, Buffer.from(g.veri), g.sade, "~" + (d + 1), B); console.log("TEKRAR " + x.id + "~" + (d + 1) + " " + (kotu.join() || "uygun") + " " + ((Date.now() - t1) / 1000).toFixed(1) + " sn " + u9.toFixed(5) + " $"); } }
    // Tek satır görsel: solda sonuç, sağda modele giden panolar
    const parca = [{ input: await sharp(Buffer.from(f.veri)).resize(390, 520).toBuffer(), left: 0, top: 0 }];
    for (let i = 0; i < B.length; i++) parca.push({ input: await sharp(Buffer.from(B[i])).resize(256, 256).toBuffer(), left: 394 + (i >> 1) * 260, top: (i % 2) * 260 });
    const j = await sharp({ create: { width: 914, height: 520, channels: 3, background: "#ffffff" } }).composite(parca).jpeg({ quality: 72 }).toBuffer();
    console.log("SONUC " + x.id + " deneme " + f.deneme + (f.sade ? " sade" : ""));
    if (x.tam) { const t = (await sharp(Buffer.from(f.veri)).resize(600, 800).jpeg({ quality: 82 }).toBuffer()).toString("base64"); for (let i = 0; i < t.length; i += 6000) console.log("TAM " + x.id + " " + t.slice(i, i + 6000)); }   // set'te "tam": 1 → büyük görsel de
    const b = j.toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log("IMG " + x.id + " " + b.slice(i, i + 6000));
  } catch (e) { console.log("HATA " + x.id + " " + String((e && e.message) || e).slice(0, 200) + (e && e.urun ? " · " + e.urun.img : "")); }
};
for (let i = 0; i < S.length; i += 8) await Promise.all(S.slice(i, i + 8).map(biri));   // sekizer sekizer
console.log("BITTI " + ok + "/" + S.length + " görsel · " + cagri + " model çağrısı · ≈ $" + usd.toFixed(4) + " · tarif ≈ $" + metin.toFixed(4) + (KON ? " · kontrol ≈ $" + kUsd.toFixed(4) + ", ortanca " + kSn.sort((a, b) => a - b)[kSn.length >> 1] + " sn" : ""));
