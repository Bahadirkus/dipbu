/* Günün kombini videosu (Reels ve TikTok, 1080×1920, yaklaşık 16 sn). Akış: manken, gün adı ve toplam → parçalar mankenin üstünden yanına süzülür (ad, fiyat, mağaza) → telefondaki Dipbu listesine yerleşir → sepete ekle →
   ödemeye geç → manken telefondaki kendi yerine oturur, "Dipbu'yu indir". Bahadir'in 28 Aralık 2026'da onayladığı tasarım; manken durağandır.
   video({ gun, cins, parca: [{ b, pc, n, p, s, u, img, f, tam }], manken: Buffer, al, tarayici, cik }) → { sure, kapakSn }  (tam: videoda yazan tam lira, f: sitede yazan)
   Adımlar: sec.py (fotoğraf seçimi) → varlik.py (kesim) → ayir.py (mankendeki giysiler) → gecis.py (biçim geçişi) → kurgu.py (konuşma, müzik, zamanlar) + telefon.js (sitenin ekranları) → sahne.html kare kare çizilir.
   Konuşma sabit kayıttır (ses/: yedi gün için açılış, bir kapanış). Müzik: muzik.json. Hareketli manken eklemek için: klasöre hareket.json + hr/ kareleri, kombin.json'a "hareket": 1 (sahne.html hrk).
   Uygun fotoğraf, ekran ya da ödeme sahnesine uygun mağaza bulunamazsa hata verir: o kombin paylaşılmaz.
   Gerekli: python3 + numpy, Pillow, scipy, onnxruntime; modeller (MODEL=<klasör>, modeller.js); ffmpeg (FFMPEG=<yol>). */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { spawn } = require("child_process"), TEL = require("./telefon");
const GUN = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"], SITE = "https://dipbu.app/data/", FPS = 30, MZ = JSON.parse(fs.readFileSync(path.join(__dirname, "muzik.json"), "utf8"));
const ROL = { mont: "dis", ceket: "dis", pantolon: "alt", ayakkabi: "ayak", bot: "ayak", canta: "canta" }, SIRA = ["dis", "ust", "alt", "ayak", "canta"];
const rolu = p => /etek/i.test(p.pc.arama) ? "alt" : ROL[p.p] || "ust", bas = s => s[0].toLocaleUpperCase("tr-TR") + s.slice(1);
const ozet = u => { let h = 0; for (let i = 0; i < u.length; i++) h = (Math.imul(h, 31) + u.charCodeAt(i)) >>> 0; return h; };
// Şeritte yazan ad: aranan parça ("lacivert kazak"); renk yazmıyorsa ürün adındaki desen başa gelir ("Ekose etek")
const adi = p => { const d = /\s/.test(p.pc.arama) ? "" : (p.n.match(/ekose|leopar|çizgili|kareli|pileli/i) || p.n.match(/desenli/i) || [""])[0].toLocaleLowerCase("tr-TR"); return bas((d + " " + p.pc.arama).trim()); };
const MUZIK = { ad: "dimension", ...MZ.dimension };
const kos = (k, a) => new Promise((ok, no) => { const c = spawn(k, a, { cwd: __dirname }); let o = "", e = ""; c.stdout.on("data", d => { o += d; }); c.stderr.on("data", d => { e += d; }); c.on("error", no);
  c.on("close", s => s === 0 ? ok(o) : no(new Error(path.basename(k) + " " + path.basename(String(a[0])) + ": " + (e || o).trim().slice(-400)))); });
const TUR = { ".html": "text/html", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
// Mağazanın özgün boydaki fotoğrafı (Koton, mnresize kullanan mağazalar) ve görünen adı (data/campaigns.js)
const buyuk = u => u.replace(/^(https:\/\/ktnimg2\.mncdn\.com\/.*)_size\d+x\d+(\.jpg)$/, "$1$2").replace(/\/mnresize\/\d+\/(\d+|-)\//, "/mnresize/1600/-/");
const magaza = (t, s) => (t.match(new RegExp("\\n\\s+['\"]?" + s + "['\"]?:\\s*\\{\\s*name:\\s*\"([^\"]+)\"")) || [])[1] || "";

async function video({ gun, cins, parca, manken, al, tarayici, cik }) {
  const P = parca.map(p => ({ p, rol: rolu(p) })).sort((a, b) => SIRA.indexOf(a.rol) - SIRA.indexOf(b.rol)), n = P.length; if (n < 3 || n > 5) throw new Error("videoda 3-5 parça olur, kombinde " + n);
  const W = fs.mkdtempSync(path.join(os.tmpdir(), "kombin-")), ff = process.env.FFMPEG || "ffmpeg", py = async ad => { const t = Date.now(), o = await kos("python3", [path.join(__dirname, ad + ".py"), W, ...(ad === "kurgu" ? [path.join(__dirname, "ses")] : [])]); console.log(`${ad} (${Math.round((Date.now() - t) / 1e3)} sn)\n` + o.trimEnd()); }; let s = null;
  try {
    fs.writeFileSync(path.join(W, "manken.jpg"), manken);
    // Mağazanın öbür fotoğrafları (katalog/ek-<mağaza>-<k>.js): mankensiz ürün fotoğrafı çoğu zaman ilk sırada değildir
    const oku = async f => { const w = {}; new Function("window", await (await al(SITE + f + "?v=" + Date.now())).text())(w); return w; }, ek = ((await oku("katalog/index.js")).KATINDEX || {}).ek || {}, mag = await (await al(SITE + "campaigns.js")).text();
    await Promise.all(P.map(async ({ p }, i) => {
      let im = [p.img]; const N = ek[p.s];
      if (N) try { const k = ozet(p.u) % N, R = (await oku(`katalog/ek-${p.s}-${k}.js`)).KATEK[p.s + "|" + k], e = R.m[p.u.slice(R.ub.length)]; im = im.concat((e && e[2] || []).map(v => /^https?:/.test(v) ? v : R.ib + v)); } catch (e) { console.log("ek fotoğraf yok: " + p.b + " " + e.message); }
      await Promise.all([...new Set(im)].slice(0, 8).map(async (u, j) => {
        for (const x of new Set([buyuk(u), u])) try { const r = await al(x); if (!/^image\//.test(r.headers.get("content-type") || "")) continue; fs.writeFileSync(path.join(W, `${i}-${j}.jpg`), Buffer.from(await r.arrayBuffer())); return; } catch (e) { /* küçüğü denenir */ }
      })); }));
    const V = { gun, cins, tarih: GUN[new Date(gun + "T12:00:00Z").getUTCDay()].replace(/^./, h => h.toLocaleUpperCase("tr-TR")), urunler: P.map(({ p, rol }) => ({ p: p.p, b: p.b, s: p.s, u: p.u, m: magaza(mag, p.s) || p.b, ad: adi(p).replace(/^./, h => h.toLocaleLowerCase("tr-TR")), rol, f: p.tam, site: p.f })) };
    V.toplam = V.urunler.reduce((t, x) => t + x.f, 0); fs.writeFileSync(path.join(W, "kombin.json"), JSON.stringify(V));
    // Site ekranları önce: kombin sitedekiyle aynı değilse uzun kesim hiç başlamaz
    await TEL.liste(tarayici, cins, W); await TEL.sepet(tarayici, cins, W);
    for (const ad of ["sec", "varlik", "ayir", "gecis", "kurgu"]) await py(ad);
    fs.copyFileSync(path.join(__dirname, "sahne.html"), path.join(W, "index.html"));
    s = http.createServer((q, r) => { const u = path.normalize(q.url.split("?")[0]), f = u.startsWith("/kalip/") ? path.join(__dirname, u.slice(7)) : path.join(W, u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": TUR[path.extname(f)] || "application/octet-stream" }); r.end(d); }); });
    await new Promise(r => s.listen(0, "127.0.0.1", r));
    const { sure } = JSON.parse(fs.readFileSync(path.join(W, "veri.json"), "utf8")), N = Math.round(sure * FPS), kapakSn = .9; let sira = 0;
    await Promise.all(Array.from({ length: 4 }, async (_, k) => { const sy = await tarayici.newPage({ viewport: { width: 1080, height: 1920 } }); sy.setDefaultTimeout(120e3); let h = ""; sy.on("pageerror", e => { h = h || e.message; });
      await sy.goto(`http://127.0.0.1:${s.address().port}/index.html`); await sy.evaluate(() => window.kur());
      if (!k) { await sy.evaluate(t => window.kare(t), kapakSn); await sy.screenshot({ path: cik.replace(/\.mp4$/, "-kapak.jpg"), type: "jpeg", quality: 93 }); }
      for (let i; (i = sira++) < N;) { await sy.evaluate(t => window.kare(t), i / FPS); await sy.screenshot({ path: path.join(W, `k${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 95 }); }
      await sy.close(); if (h) throw new Error("sahne: " + h); }));
    await kos(ff, ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(W, "k%04d.jpg"), "-i", path.join(W, "ses.wav"), "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-vf", "scale=in_range=pc:in_color_matrix=bt601:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=gbrp,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", String(sure), cik]);
    return { sure, kapakSn };
  } finally { if (s) s.close(); if (process.env.SAKLA) console.log("ara dosyalar: " + W); else fs.rmSync(W, { recursive: true, force: true }); }
}
module.exports = { video, MUZIK, adi, magaza };
