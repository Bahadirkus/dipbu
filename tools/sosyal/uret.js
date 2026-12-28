/* Günün kombini videolarını üretir: node tools/sosyal/uret.js <çıktı klasörü>
   Veri o an yayındaki siteden okunur; elle bir şey yazılmaz. Çıktı: gonderiler.json + <yuva>.mp4, <yuva>-kapak.jpg (yuva: erkek, kadin). Hiçbir yere göndermez (yayinla.js gönderir).
   SAATLI=1: yalnızca paylaşım saati yaklaşan yuva · YUVA=erkek|kadin: yalnız biri · GUN=YYYY-AA-GG: başka gün (deneme) · DURUM=<durum.json>
   Gerekli: playwright-core, Chrome (KROM), ffmpeg (FFMPEG), python3 ve modeller (kalip/video.js). Site yalnız bugünün kombinini gösterdiği için başka günün videosu üretilemez, kuralları denenir. */
"use strict";
const fs = require("fs"), path = require("path"), S = require("./sec"), K = require("./kalip/video"), AYAR = require("./ayar"), { kayit } = require("./sayfa");
const CIKTI = process.argv[2], SITE = "https://dipbu.app/data/", SUNUCU = "https://dipbu-api.dipbu-app.workers.dev", API = SUNUCU + "/manken", { SAATLI } = process.env;
const al = async (u, o = {}) => { let h; for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { ...o, headers: { "user-agent": "Mozilla/5.0 (compatible; DipbuBot/1.0; +https://dipbu.app)", ...o.headers }, signal: AbortSignal.timeout(45e3) }); if (r.ok) return r; h = new Error(r.status + " " + u.slice(0, 120)); if (r.status < 500 && r.status !== 429) break; } catch (e) { h = e; } await new Promise(c => setTimeout(c, 2000 * (i + 1))); } throw h; };
const oku = async f => { const w = {}; new Function("window", await (await al(SITE + f + "?v=" + Date.now())).text())(w); return w; };
// Ürünün yayındaki katalog kaydı. Bütün parçaları okunup bulunamadıysa null; okunamadıysa hata (satıştan kalktı sanılmaz)
const DOSYA = {};
async function satir(p) {
  const I = DOSYA.i || (DOSYA.i = oku("katalog/index.js").then(w => w.KATINDEX)); if (!(((await I).m[p.s] || {})[p.pc.kategori] > 0)) return null;
  for (let i = 1; i < 30; i++) { const ad = p.s + "-" + p.pc.kategori + (i > 1 ? "-" + i : ""); let w;
    try { w = await (DOSYA[ad] || (DOSYA[ad] = oku("katalog/" + ad + ".js"))); } catch (e) { if (i > 1 && /^404 /.test(e.message)) return null; throw e; }
    const c = Object.values(w.KATALOG)[0], r = c.r.find(r => c.ub + r[3] === p.u); if (r) return { f: r[1], at: c.at }; }
  return null;
}
async function manken(G) {   // yalnızca hazır görsel (varsa: 1): üretim başlatmaz, hak harcamaz
  const j = await (await al(API, { method: "POST", headers: { "content-type": "application/json", origin: "https://dipbu.app" }, body: JSON.stringify({ cins: G.cins, varsa: 1, urunler: G.mnk }) })).json();
  if (!j.resim) throw new Error("manken görseli hazır değil"); G.mankenAdres = j.resim; return Buffer.from(await (await al(j.resim)).arrayBuffer());
}
(async () => {
  if (!CIKTI) throw new Error("Kullanım: node tools/sosyal/uret.js <çıktı klasörü>");
  fs.mkdirSync(CIKTI, { recursive: true });
  const { chromium } = (() => { try { return require("playwright-core"); } catch (e) { return require("playwright"); } })();
  const simdi = Date.now(), gun = process.env.GUN || S.gunTR(simdi), hazir = [], iptal = []; let durum = {}, red = 0;
  if (process.env.DURUM && fs.existsSync(process.env.DURUM)) durum = JSON.parse(fs.readFileSync(process.env.DURUM, "utf8"));
  // Bahadir'in yönetim sayfasından durdurdukları (api/kombin-video.js): üretilmez, zamanlanmışsa geri çekilir. Liste okunamazsa hiçbir şey zamanlanmaz
  const dur = SAATLI ? (await (await al(SUNUCU + "/sosyal.json?v=" + simdi)).json()).dur : []; if (!Array.isArray(dur)) throw new Error("durdurulanlar okunamadı");
  for (const k of dur) { console.log(k + ": yönetimden durduruldu"); if (Object.keys(((durum.paket || {})[k] || {}).ag || {}).length) iptal.push(k); }
  const Y = S.yuvalar(gun, simdi, !SAATLI).filter(y => !process.env.YUVA || y.yuva === process.env.YUVA).filter(y => !dur.includes(gun + "|" + y.yuva));
  if (!Y.length) console.log("şu an hazırlanacak gönderi yok");
  else {
    // Zamanlanmış video paylaşımdan önce bir kez daha bakılır: kombin ya da toplam değiştiyse yenisi üretilir, artık doğrulanamıyorsa zamanlanan geri çekilir (yayinla.js)
    const W = await oku("gunun-kombini.js"), gk = (await (await al(API + "/gk.json?v=" + simdi)).json()).ok || [], tarayici = await chromium.launch(process.env.KROM ? { executablePath: process.env.KROM } : {});
    for (const y of Y) {
      const k = gun + " " + y.yuva, E = SAATLI && (durum.paket || {})[gun + "|" + y.yuva], var_ = E && Object.keys(E.ag || {}).length > 0; try {
        const { gonderi: G, neden } = await S.kombinGonderi(W, gun, y.yuva, durum, satir, gk, simdi); if (!G) { red++; if (var_) iptal.push(gun + "|" + y.yuva); console.log("::error::" + k + " paylaşılmaz: " + neden); continue; }
        const ayni = var_ && E.no === G.no && E.toplam === G.toplam; if (ayni && AYAR.kanallar.every(a => E.ag[a])) { console.log(k + ": zamanlandı, kombin ve fiyatlar aynı"); continue; }
        if (var_ && !ayni) iptal.push(gun + "|" + y.yuva);
        const v = await K.video({ gun, cins: y.yuva, parca: G.parca, manken: await manken(G), al, tarayici, cik: path.join(CIKTI, y.yuva + ".mp4") });
        hazir.push({ yuva: y.yuva, tur: G.tur, gun, saat: y.saat, no: G.no, u: G.u, toplam: G.toplam, yazi: S.yazi(G, K.MUZIK), yapayZeka: true, dosya: y.yuva + ".mp4", kapakSn: v.kapakSn, sayfa: kayit(G, G.no, G.mankenAdres) });
        durum = { ...durum, no: Math.max(durum.no || 0, G.no) };   // ikinci gönderi kendi numarasını alır
        console.log(`hazır: ${k} · ${G.parca.map(p => p.b + " " + K.adi(p) + " " + p.tam).join(", ")} · toplam ${G.toplam} TL · ${v.sure.toFixed(1)} sn`);
      } catch (e) { red++; process.exitCode = 1; console.log("::error::" + k + " üretilemedi: " + e.message); }   // kural değil arıza: iş, denemede de kırmızı biter
    }
    await tarayici.close();
  }
  fs.writeFileSync(path.join(CIKTI, "gonderiler.json"), JSON.stringify(hazir, null, 1)); fs.writeFileSync(path.join(CIKTI, "red.txt"), String(red)); fs.writeFileSync(path.join(CIKTI, "iptal.json"), JSON.stringify(iptal));
  console.log(hazir.length + " gönderi, " + red + " atlanan");
})().catch(e => { console.error("HATA: " + (e && e.stack || e)); process.exit(1); });
