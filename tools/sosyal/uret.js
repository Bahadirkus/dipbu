/* Günün gönderilerini üretir: node tools/sosyal/uret.js <çıktı klasörü>
   Veri yayındaki siteden okunur (VERI=<klasör> verilirse oradan: products.js, campaigns.js, gunun-kombini.js, manken-<cins>.jpg, gorsel/<sha1>.jpg).
   Çıktı: gonderiler.json + <yuva>-1.jpg … ya da <yuva>.mp4 ve <yuva>-hikaye.jpg (yuva: erkek, kadin). Hiçbir yere göndermez (paylaşıma hazırlayan: paketle.js).
   Gerekli: playwright-core (ya da playwright), Chrome, ffmpeg. KROM=<Chrome yolu>, FFMPEG=<ffmpeg yolu>, python3 (onnxruntime, scipy, pillow) ve KES_MODEL=<isnet-general-use.onnx>, GUN=YYYY-AA-GG ile başka gün, TUR=erkek|kadin|onayli (deneme: yalnızca o), DURUM=<durum.json>. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { spawn, spawnSync } = require("child_process"), { once } = require("events");
const S = require("./sec"), T = require("./tasarim"), AYAR = require("./ayar"), ses = require("./ses"), { kayit } = require("./sayfa");
const CIKTI = process.argv[2], VERI = process.env.VERI || "", SITE = "https://dipbu.app/data/", MANKEN = "https://dipbu-api.dipbu-app.workers.dev/manken", FPS = 30;
const UA = { "user-agent": "DipbuBot/1.0 (+https://dipbu.app)" };
const al = async (u, o = {}) => { let h; for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { ...o, headers: { ...UA, ...o.headers }, signal: AbortSignal.timeout(30e3) }); if (r.ok) return r; h = new Error(r.status + " " + u.slice(0, 120)); if (r.status < 500 && r.status !== 429) break; } catch (e) { h = e; } await new Promise(c => setTimeout(c, 2000 * (i + 1))); } throw h; };
const veriAdres = (b, t = "image/jpeg") => `data:${t};base64,${Buffer.from(b).toString("base64")}`;

async function veriOku() {
  const W = {};
  for (const d of ["campaigns.js", "products.js", "gunun-kombini.js"]) new Function("window", VERI ? fs.readFileSync(path.join(VERI, d), "utf8") : await (await al(SITE + d + "?v=" + Date.now())).text())(W);
  return W;
}
// Fiyat geçmişi ("fiyat-gecmisi" dalı, GECMIS=<klasör>): mağaza başına bir dosya; okunamayan mağazanın ürünü paylaşılmaz
const GEC = {};
const gecmis = s => { if (!(s in GEC)) try { GEC[s] = JSON.parse(fs.readFileSync(path.join(process.env.GECMIS || "", "m-" + s + ".json"), "utf8")).p; } catch (e) { GEC[s] = null; } return GEC[s]; };
async function gorsel(u) {   // olmazsa null: o ürün gönderiden çıkar
  try {
    if (VERI) return veriAdres(fs.readFileSync(path.join(VERI, "gorsel", crypto.createHash("sha1").update(u).digest("hex").slice(0, 20) + ".jpg")));
    const r = await al(u), t = (r.headers.get("content-type") || "").split(";")[0]; if (!/^image\//.test(t)) return null;
    return veriAdres(await r.arrayBuffer(), t);
  } catch (e) { console.log("görsel alınamadı: " + e.message); return null; }
}
async function manken(G) {   // yalnızca hazır görsel (varsa: 1): üretim başlatmaz, hak harcamaz
  if (VERI) return fs.readFileSync(path.join(VERI, "manken-" + G.cins + ".jpg"));
  const j = await (await al(MANKEN, { method: "POST", headers: { "content-type": "application/json", origin: "https://dipbu.app" }, body: JSON.stringify({ cins: G.cins, varsa: 1, urunler: G.mnk }) })).json();
  G.mankenAdres = j.resim || "";
  return j.resim ? Buffer.from(await (await al(j.resim)).arrayBuffer()) : null;
}
// Mankeni zemininden ayırır (kes.py). Kesim güvenilir değilse null: o kombin paylaşılmaz
function kes(jpg) {
  const g = path.join(CIKTI, "manken.jpg"), c = path.join(CIKTI, "manken.png"); fs.writeFileSync(g, jpg);
  const r = spawnSync("python3", [path.join(__dirname, "kes.py"), process.env.KES_MODEL || "", g, c], { encoding: "utf8" }); fs.unlinkSync(g); console.log((r.stdout || "").trim());
  if (r.status === 3) return null; if (r.status !== 0) throw new Error("kes.py: " + (r.stderr || r.error || "").toString().slice(-600));
  const v = veriAdres(fs.readFileSync(c), "image/png"); fs.unlinkSync(c); return v;
}
const hazirla = async (sy, html) => { await sy.setContent(html); await sy.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); if (window.yerles) window.yerles(); if (window.sar) window.sar(0); }); };

async function hikaye(tr, G) {
  const sy = await tr.newPage({ viewport: { width: 1080, height: 1920 } }), d = G.yuva + "-hikaye.jpg";
  await hazirla(sy, T.hikaye(G)); await sy.screenshot({ path: path.join(CIKTI, d), type: "jpeg", quality: 93 }); await sy.close(); return d;
}
async function kaydirmali(tr, G) {
  for (const x of G.urunler) x.veri = await gorsel(x.img);
  const kalan = G.urunler.filter(x => x.veri);
  if (kalan.length !== G.urunler.length) return { eksik: new Set(G.urunler.filter(x => !x.veri).map(x => x.u)) };
  const sy = await tr.newPage({ viewport: { width: 1080, height: 1350 } }), dosyalar = [];
  for (const html of [T.kapak(G), ...G.urunler.slice(1).map((_, i) => T.urun(G, i + 1)), T.son(G)]) { const d = `${G.yuva}-${dosyalar.length + 1}.jpg`; await hazirla(sy, html); await sy.screenshot({ path: path.join(CIKTI, d), type: "jpeg", quality: 92 }); dosyalar.push(d); }
  await sy.close(); return { dosyalar };
}
async function video(tr, G) {
  const jpg = await manken(G); if (!jpg) return { neden: "manken görseli henüz üretilmemiş" };
  G.manken = kes(jpg); if (!G.manken) return { neden: "manken zemininden temiz ayrılamadı" };
  for (const p of G.parca) p.veri = await gorsel(p.img);
  const sure = T.sureOf(G), wav = path.join(CIKTI, G.yuva + ".wav"), mp4 = path.join(CIKTI, G.yuva + ".mp4");
  ses(wav, sure, +G.gun.slice(8, 10));
  const sy = await tr.newPage({ viewport: { width: 1080, height: 1920 } }); await hazirla(sy, T.video(G));
  const ff = spawn(process.env.FFMPEG || "ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", FPS, "-c:v", "mjpeg", "-i", "-", "-i", wav, "-vf", "scale=in_color_matrix=bt601:in_range=pc,format=gbrp,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "19", "-g", "60",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart", "-t", String(sure), mp4], { stdio: ["pipe", "inherit", "inherit"] });
  const bitti = once(ff, "close");
  for (let k = 0; k < Math.round(sure * FPS); k++) { await sy.evaluate(t => window.sar(t), k / FPS); if (!ff.stdin.write(await sy.screenshot({ type: "jpeg", quality: 94 }))) await once(ff.stdin, "drain"); }
  ff.stdin.end(); const [kod] = await bitti; if (kod) throw new Error("ffmpeg " + kod);
  await sy.close(); fs.unlinkSync(wav); return { dosyalar: [G.yuva + ".mp4"], sure };
}
(async () => {
  if (!CIKTI) throw new Error("Kullanım: node tools/sosyal/uret.js <çıktı klasörü>");
  fs.mkdirSync(CIKTI, { recursive: true });
  const { chromium } = (() => { try { return require("playwright-core"); } catch (e) { return require("playwright"); } })();
  const gun = process.env.GUN || S.gunTR(), simdi = process.env.SIMDI ? Date.parse(process.env.SIMDI) : Date.now();
  let durum = {}; try { durum = JSON.parse(fs.readFileSync(process.env.DURUM, "utf8")); } catch (e) { /* ilk çalışma */ }
  const W = await veriOku(), tr = await chromium.launch(process.env.KROM ? { executablePath: process.env.KROM } : {}), hazir = [];
  for (const Y of process.env.TUR ? [{ tur: process.env.TUR, saat: AYAR.gunluk[0].saat }] : AYAR.gunluk) {
    const k = gun + "|" + Y.tur; if ((durum.paket || {})[k]) { console.log(k + ": zaten hazır"); continue; }
    const disi = []; let G, s;
    for (let i = 0; i < 5; i++) {
      G = S.gonderi(W, gun, durum, gecmis, simdi, disi, Y.tur); if (!G) break;
      G.yuva = Y.tur; G.tarihYazi = S.tarih(gun); s = G.bicim === "video" ? await video(tr, G) : await kaydirmali(tr, G);
      if (s.dosyalar) break;
      if (s.eksik) W.DEALS = W.DEALS.filter(x => !s.eksik.has(x.u));   // fotoğrafı alınamayan ürün çıkarılıp yeniden seçilir
      else { console.log(k + ": kombin atlandı: " + s.neden); disi.push(G.tur); }
      G = null;
    }
    if (!G) { console.log("::warning::" + k + ": uygun gönderi yok"); continue; }
    hazir.push({ yuva: Y.tur, tur: G.tur, acilis: G.acilis && G.acilis.ad, moda: G.moda || undefined, bicim: G.bicim, gun, saat: Y.saat, baslik: G.baslik, yazi: G.yazi, yapayZeka: G.yapayZeka, dosyalar: s.dosyalar, hikaye: await hikaye(tr, G), urunAdres: G.urunAdres, taki: G.taki, kombin: G.kombin, sayfa: kayit(G, G.no, G.mankenAdres), kapakSn: s.sure ? +(s.sure - 0.8).toFixed(1) : undefined });
    durum = { ...durum, no: G.no, paket: { ...durum.paket, [k]: { no: G.no, tur: G.tur } } };   // ikinci gönderi kendi numarasını alır
    console.log("hazır: " + k + " · " + G.tur + " · " + s.dosyalar.join(", ") + (s.sure ? " · " + s.sure.toFixed(1) + " sn" : ""));
  }
  await tr.close();
  fs.writeFileSync(path.join(CIKTI, "gonderiler.json"), JSON.stringify(hazir, null, 1));
  console.log(hazir.length + " gönderi");
})().catch(e => { console.error("HATA: " + (e && e.stack || e)); process.exit(1); });
