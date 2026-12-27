/* Günün kombini videosu (Reels ve TikTok, 1080×1920): manken ve toplam → parçalar müziğin vuruşunda açılır → "Dipbu'yu indir".
   Görünüş sahne.html'dedir, fotoğraf seçimi ve kesimi kirp.py'dedir, müzik muzik.json'dadır (muzik/ altında yalnız kullanılan bölüm durur: başı "bas" saniyesidir). Marka sesi (marka-sesi.wav) son karede bir kez duyulur, müzik o anda kısılır.
   video({ parca: [{ b, pc, n, p, s, u, img, tam }], manken: Buffer, al, tarayici, cik }) → { sure, kapakSn }  (tam: videoda yazan tam lira)
   Uygun fotoğraf bulunamazsa hata verir: o kombin paylaşılmaz. Gerekli: python3 + numpy + Pillow, ffmpeg (FFMPEG=<yol>). */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { spawnSync } = require("child_process");
const SITE = "https://dipbu.app/data/katalog/", FPS = 30, MZ = JSON.parse(fs.readFileSync(path.join(__dirname, "muzik.json"), "utf8"));
const ROL = { mont: "dis", ceket: "dis", pantolon: "alt", ayakkabi: "ayak", bot: "ayak", canta: "canta" }, SIRA = ["dis", "ust", "alt", "ayak", "canta"];
const rolu = p => /etek/i.test(p.pc.arama) ? "alt" : ROL[p.p] || "ust", bas = s => s[0].toLocaleUpperCase("tr-TR") + s.slice(1);
const ozet = u => { let h = 0; for (let i = 0; i < u.length; i++) h = (Math.imul(h, 31) + u.charCodeAt(i)) >>> 0; return h; };
// Şeritte yazan ad: aranan parça ("lacivert kazak"); renk yazmıyorsa ürün adındaki desen başa gelir ("Ekose etek")
const adi = p => { const d = /\s/.test(p.pc.arama) ? "" : (p.n.match(/ekose|leopar|çizgili|kareli|pileli/i) || p.n.match(/desenli/i) || [""])[0].toLocaleLowerCase("tr-TR"); return bas((d + " " + p.pc.arama).trim()); };
const MUZIK = { ad: "funkula", ...MZ.funkula };
const kos = (k, a) => { const r = spawnSync(k, a, { encoding: "utf8", maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(path.basename(k) + ": " + String(r.stderr || r.error || "").trim().slice(-400)); return r.stdout; };
const TUR = { ".html": "text/html", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };

async function video({ parca, manken, al, tarayici, cik }) {
  const P = parca.map(p => ({ p, rol: rolu(p) })).sort((a, b) => SIRA.indexOf(a.rol) - SIRA.indexOf(b.rol)), n = P.length; if (n < 3 || n > 5) throw new Error("videoda 3-5 parça olur, kombinde " + n);
  const W = fs.mkdtempSync(path.join(os.tmpdir(), "kombin-")), ff = process.env.FFMPEG || "ffmpeg"; let s = null;
  try {
    fs.writeFileSync(path.join(W, "manken.jpg"), manken);
    // Mağazanın öbür fotoğrafları (katalog/ek-<mağaza>-<k>.js): mankensiz ürün fotoğrafı çoğu zaman ilk sırada değildir
    const oku = async f => { const w = {}; new Function("window", await (await al(SITE + f + "?v=" + Date.now())).text())(w); return w; }, ek = ((await oku("index.js")).KATINDEX || {}).ek || {};
    await Promise.all(P.map(async ({ p }, i) => {
      let im = [p.img]; const N = ek[p.s];
      if (N) try { const k = ozet(p.u) % N, R = (await oku(`ek-${p.s}-${k}.js`)).KATEK[p.s + "|" + k], e = R.m[p.u.slice(R.ub.length)]; im = im.concat((e && e[2] || []).map(v => /^https?:/.test(v) ? v : R.ib + v)); } catch (e) { console.log("ek fotoğraf yok: " + p.b + " " + e.message); }
      await Promise.all(im.slice(0, 8).map(async (u, j) => {
        for (const x of new Set([u.replace(/^(https:\/\/ktnimg2\.mncdn\.com\/.*)_size\d+x\d+(\.jpg)$/, "$1$2"), u])) try { const r = await al(x); if (!/^image\//.test(r.headers.get("content-type") || "")) continue; fs.writeFileSync(path.join(W, `${i}-${j}.jpg`), Buffer.from(await r.arrayBuffer())); return; } catch (e) { /* küçüğü denenir */ }
      })); }));
    const UST = 512, h = Math.floor((1680 - UST) / n), Z = MUZIK, vr = 60 / Z.bpm;
    const V = { urunler: P.map(({ p, rol }, i) => ({ b: p.b, ad: adi(p), rol, f: p.tam, y: UST + i * h, h, ek: i === n - 1 ? 1920 - UST - n * h : 0 })) };
    V.toplam = V.urunler.reduce((t, x) => t + x.f, 0); V.an = V.urunler.map((_, i) => (4 + 2 * i) * vr); V.kapan = (6 + 2 * n) * vr; V.sure = Math.floor((12 + 2 * n) * vr * FPS) / FPS;
    fs.writeFileSync(path.join(W, "veri.json"), JSON.stringify(V)); console.log(kos("python3", [path.join(__dirname, "kirp.py"), W]).trimEnd());
    fs.copyFileSync(path.join(__dirname, "sahne.html"), path.join(W, "index.html"));
    s = http.createServer((q, r) => { const u = path.normalize(q.url.split("?")[0]), f = u.startsWith("/kalip/") ? path.join(__dirname, u.slice(7)) : path.join(W, u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": TUR[path.extname(f)] || "application/octet-stream" }); r.end(d); }); });
    await new Promise(r => s.listen(0, "127.0.0.1", r));
    const N = Math.round(V.sure * FPS), kapakSn = 1.4, IS = 4;
    await Promise.all(Array.from({ length: IS }, async (_, k) => { const sy = await tarayici.newPage({ viewport: { width: 1080, height: 1920 } });
      await sy.goto(`http://127.0.0.1:${s.address().port}/index.html`); await sy.evaluate(() => window.kur());
      if (!k) { await sy.evaluate(t => window.sar(t), kapakSn); await sy.screenshot({ path: cik.replace(/\.mp4$/, "-kapak.jpg"), type: "jpeg", quality: 93 }); }
      for (let i = k; i < N; i += IS) { await sy.evaluate(t => window.sar(t), i / FPS + 1e-4); await sy.screenshot({ path: path.join(W, `k${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 95 }); }
      await sy.close(); }));
    const sb = V.kapan + vr; // marka sesi kapanıştan bir vuruş sonra girer
    kos(ff, ["-v", "error", "-t", String(V.sure), "-i", path.join(__dirname, "muzik", Z.ad + ".mp3"), "-i", path.join(__dirname, "marka-sesi.wav"), "-filter_complex",
      `[0:a]loudnorm=I=-14:TP=-1.5,aresample=48000,aformat=channel_layouts=stereo,volume='1-0.62*min(clip((t-${sb - .2})/0.18,0,1),clip((${sb + 1.15}-t)/0.4,0,1))':eval=frame,afade=t=in:d=0.02,afade=t=out:st=${(V.sure - .35).toFixed(3)}:d=0.35[m];`
      + `[1:a]volume=1.5dB,aresample=48000,pan=stereo|c0=c0|c1=c0,adelay=${Math.round(sb * 1000)}|${Math.round(sb * 1000)},apad[v];[m][v]amerge=inputs=2,pan=stereo|c0=c0+c2|c1=c1+c3,alimiter=limit=0.84:level=0`, "-t", String(V.sure), "-ar", "48000", path.join(W, "ses.wav")]);
    kos(ff, ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(W, "k%04d.jpg"), "-i", path.join(W, "ses.wav"), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", String(V.sure), cik]);
    return { sure: V.sure, kapakSn };
  } finally { if (s) s.close(); fs.rmSync(W, { recursive: true, force: true }); }
}
module.exports = { video, MUZIK, adi };
