/* Uygulamanın siteden güncellenmesi (mobile/acilis.js) gerçek uygulamada: iPhone simülatörü ve Android emülatörü (.github/workflows/uygulama-guncelle.yml).
   Site yerine bu makinedeki sunucu (8099) kullanılır; uygulama ekranı çizince 8098'e sürümünü ve saklı kayıtlarını yazar. Mağazaya ve dipbu.app'e istek gitmez.
     node tools/uygulama-guncelle-telefon.mjs hazirla <site klasörü> <www>      → www'yi deneme sunucusuna bağlar
     node tools/uygulama-guncelle-telefon.mjs dene ios|android <eski paket> <yeni paket> <görüntü klasörü>
   Canlı deneme (yayından sonra): paket yayındakinden eski numara taşır, kod gerçekten dipbu.app'ten iner. 8099 kullanılmaz.
     node tools/uygulama-guncelle-telefon.mjs hazirla-canli <www> · canli ios|android <paket> <görüntü klasörü> */
import fs from "node:fs"; import path from "node:path"; import http from "node:http"; import crypto from "node:crypto"; import { execFileSync } from "node:child_process"; import { createRequire } from "node:module";
const ROOT = path.join(import.meta.dirname, ".."), { icerik } = createRequire(import.meta.url)("./uygulama-paketi.js"), [is, ...arg] = process.argv.slice(2);
const YEREL = "http://localhost:8099/", bagla = s => s.replaceAll("https://dipbu.app/", YEREL);
const HABER = `<script>(function () { var t = setInterval(function () {
  if (!document.querySelector("#app > :not(.iskelet):not(.seo)")) return; clearInterval(t);
  setTimeout(function () { var P = window.DIPBU_PAKET, s = document.querySelector('[data-tab="sepet"] span'), n = +localStorage.getItem("ir-deneme-n") || 0; localStorage.setItem("ir-deneme-n", n + 1);
    if (!window.DIPBU_KABUK) localStorage.setItem("ir-deneme", "eski paketten");
    fetch("http://localhost:8098/", { method: "POST", body: JSON.stringify({ v: P ? P.v : window.DIPBU_PAKET_V || "eski", sepet: s && s.textContent, kayit: localStorage.getItem("ir-deneme"), n: n, hata: !!document.querySelector(".hata-ekrani,#app-fail"), renk: getComputedStyle(document.getElementById("tabbar")).outlineColor, d: localStorage.getItem("dipbu-uyg") }) }); }, 1500); }, 200); })();</script>`;
if (is === "hazirla") {
  const [www] = arg, f = path.join(www, "index.html"); fs.writeFileSync(f, bagla(fs.readFileSync(f, "utf8")).replace("</head>", () => HABER + "</head>"));
  for (const a of ["assets/app.js"]) fs.writeFileSync(path.join(www, a), bagla(fs.readFileSync(path.join(www, a), "utf8")));
  console.log("deneme paketi hazır: " + www); process.exit(0);
}
if (is === "hazirla-canli") {
  const f = path.join(arg[0], "index.html"); let s = fs.readFileSync(f, "utf8"); const v = /DIPBU_PAKET_V = (\d+)/.exec(s), son = await (await fetch("https://dipbu.app/data/uyg/son.json?t=" + Date.now())).json(), no = Math.min(+v[1], son.v - 1);   // eski commit'ten derlenen paket kendi numarasını korur
  s = s.replace(v[0], "DIPBU_PAKET_V = " + no).replace("</head>", () => HABER + "</head>"); fs.writeFileSync(f, s); console.log("canlı deneme paketi: " + no + " numaralı, " + arg[0]); process.exit(0);
}
const [cihaz, eski, yeni, resim] = is === "canli" ? [arg[0], "", arg[1], arg[2]] : arg; fs.mkdirSync(resim, { recursive: true });
const bekle = ms => new Promise(r => setTimeout(r, ms)), kos = (p, ...a) => execFileSync(p, a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const C = cihaz === "ios" ? {
  kur: p => kos("xcrun", "simctl", "install", "booted", p), ac: () => kos("xcrun", "simctl", "launch", "booted", "app.dipbu"),
  kapat: () => { try { kos("xcrun", "simctl", "terminate", "booted", "app.dipbu"); } catch (e) {} }, cek: f => kos("xcrun", "simctl", "io", "booted", "screenshot", f)
} : {
  kur: p => { kos("adb", "install", "-r", p); for (const n of [8098, 8099]) kos("adb", "reverse", "tcp:" + n, "tcp:" + n); }, ac: () => kos("adb", "shell", "am", "start", "-W", "-n", "app.dipbu/.MainActivity"),
  kapat: () => kos("adb", "shell", "am", "force-stop", "app.dipbu"), cek: f => fs.writeFileSync(f, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 1 << 26 }))
};
const oku = f => fs.readFileSync(path.join(ROOT, f), "utf8"), T = icerik(oku), V = T.v; T.app = bagla(T.app); T.yukleyici = bagla(T.yukleyici);
const paket = (v, d) => { const b = Buffer.from(JSON.stringify(Object.assign({}, T, { v }, d))); return { b, son: { v, enAz: T.enAz, sha: crypto.createHash("sha256").update(b).digest("hex"), boy: b.length } }; };
const M = { ag: true, kapali: 0, son: { v: 0 }, kod: null, indi: 0 }, haber = [], istek = [], saat = () => new Date().toISOString().slice(11, 19);
http.createServer((q, r) => { let g = ""; q.on("data", x => g += x).on("end", () => { r.setHeader("access-control-allow-origin", "*"); r.end(); if (g) haber.push(JSON.parse(g)); }); }).listen(8098);
http.createServer((q, r) => {
  const y = q.url.split("?")[0]; istek.push(y); if (!M.ag) return q.socket.destroy();
  r.setHeader("access-control-allow-origin", "*"); r.setHeader("access-control-allow-headers", "*"); if (q.method === "OPTIONS") return r.end();
  if (y === "/api/uygulama") return r.end(JSON.stringify({ kapali: M.kapali }));
  if (y === "/data/uyg/son.json") return r.end(JSON.stringify(M.son));
  if (y === "/data/uyg/" + M.son.sha + ".json") {
    if (M.yarim) { r.setHeader("content-length", M.kod.length); r.write(M.kod.subarray(0, 500000)); return setTimeout(() => { M.indi++; q.socket.destroy(); }, 300); }
    return r.end(M.kod, () => { M.indi++; });
  }
  const f = path.join(ROOT, y); if (/^\/data\/[\w.-]+\.js$/.test(y) && fs.existsSync(f)) { r.setHeader("content-type", "text/javascript; charset=utf-8"); return fs.createReadStream(f).pipe(r); }
  r.statusCode = 404; r.end();
}).listen(8099);
let kalan = 0, no = 0; const bak = (ad, ok, ek) => { if (!ok) kalan++; console.log((ok ? "GEÇTİ  " : "KALDI  ") + ad + (ok ? "" : "  → " + JSON.stringify(ek))); };
const koy = x => { M.son = x.son; M.kod = x.b; };
// Uygulamayı kapatıp açar, ekran çizilince gelen haberi döndürür; inis: kodun inmesi (ya da kesilmesi) de beklenir
async function ac(ad, inis) {
  C.kapat(); await bekle(1500); haber.length = 0; M.indi = 0; C.ac();
  for (let i = 0; i < 240 && !haber.length; i++) await bekle(500);
  if (inis) for (let i = 0; i < 80 && !M.indi; i++) await bekle(500);
  await bekle(7000); C.cek(path.join(resim, String(++no).padStart(2, "0") + "-" + ad + ".png")); const h = haber[haber.length - 1]; console.log("       " + saat() + " " + ad + ": " + JSON.stringify(h || istek.slice(-12))); if (h) return h;
  // Uygulama hiç haber vermedi: gerisi anlamsız. Nedeni günlükten okunsun: küçük ekran görüntüsü ve uygulamanın kendi kayıtları
  if (cihaz === "ios") { const f = path.join(resim, "neden.jpg"); try { kos("sips", "-Z", "700", "-s", "format", "jpeg", "-s", "formatOptions", "40", path.join(resim, fs.readdirSync(resim).sort().pop()), "--out", f); console.log("GORUNTU " + fs.readFileSync(f).toString("base64")); } catch (e) { console.log(e.message); }
    try { console.log(execFileSync("xcrun", ["simctl", "spawn", "booted", "log", "show", "--last", "3m", "--style", "compact", "--predicate", 'process == "App" OR process BEGINSWITH "com.apple.WebKit"'], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\n").filter(x => /error|fail|denied|JS|capacitor|localhost|ATS|crash|exception|terminat/i.test(x)).slice(-60).map(x => x.slice(0, 300)).join("\n")); } catch (e) { console.log(e.message); } }
  console.log("KALDI  " + ad + ": uygulama ekranı çizip haber vermedi"); process.exit(1);
}
let h;
if (is === "canli") {
  const j = async y => { const r = await fetch("https://dipbu.app/" + y + "?t=" + Date.now()); if (!r.ok) throw new Error(y + " " + r.status); return r; }, son = await (await j("data/uyg/son.json")).json(), b = Buffer.from(await (await j("data/uyg/" + son.sha + ".json")).arrayBuffer());
  console.log("       yayındaki: " + JSON.stringify(son)); bak("yayındaki kodun boyu ve özeti tutar", b.length === son.boy && crypto.createHash("sha256").update(b).digest("hex") === son.sha, [b.length]); bak("kapatma düğmesi açık konumda", (await (await j("api/uygulama")).json()).kapali === 0);
  C.kur(yeni); h = await ac("canli-ilk"); bak("ilk açılış paketteki kodla", h.v < son.v && !h.hata, h); await bekle(45000);
  h = await ac("canli-ikinci"); bak("kod dipbu.app'ten indi, sonraki açılışta kullanıldı", h.v === son.v && !h.hata, h);
  h = await ac("canli-ucuncu"); bak("sağlam sayıldı", h.v === son.v && JSON.parse(h.d).iyi === son.sha, h);
  C.kapat(); console.log(kalan ? kalan + " deneme kaldı" : "hepsi geçti"); process.exit(kalan ? 1 : 0);
}
console.log(saat() + " kurulum"); C.kur(eski); h = await ac("eski"); bak("eski paket açılır, kayıt yazar", h.v === "eski", h);
M.ag = false; C.kur(yeni); h = await ac("ustune-internetsiz"); bak("üstüne kurulum: internetsiz ilk açılış paketteki kodla, eski kayıtlar yerinde", h.v === V && h.kayit === "eski paketten" && h.n >= 1 && !h.hata, h);
M.ag = true; koy(paket(V + 1, { govde: T.govde.replace("<span>Sepet</span>", "<span>Sepetim</span>"), css: T.css + "\n#tabbar{outline:0 solid rgb(1,2,3)}" })); M.yarim = true;
await ac("yarim-inerken", true); bak("indirme yarıda kesildi", M.indi > 0); h = await ac("yarimdan-sonra"); bak("yarım kalan indirmeden sonra paketteki kodla açılır", h.v === V && !h.hata, h);
M.yarim = false; h = await ac("inerken", true); bak("kod inerken açık ekran değişmez", h.v === V && M.indi === 1, [h, M.indi]);
h = await ac("yeni-kod"); bak("küçük değişiklik paketsiz ulaşır (menü yazısı, görünüm), kayıtlar yerinde", h.v === V + 1 && h.sepet === "Sepetim" && h.renk === "rgb(1, 2, 3)" && h.kayit === "eski paketten" && !h.hata, h);
M.ag = false; h = await ac("yeni-kod-internetsiz"); bak("internetsiz ikinci açılış son kodla", h.v === V + 1 && !h.hata, h); M.ag = true;
koy(paket(V + 2, { app: "throw new Error('bozuk');" })); await ac("bozuk-inerken", true); h = await ac("bozuktan-donus"); bak("açılmayan koddan önceki sağlam koda kendiliğinden döner", h.v === V + 1 && !h.hata && JSON.parse(h.d).kotu.length === 1, h);
h = await ac("bozuk-yeniden"); bak("bozuk kod bir daha inmez", h.v === V + 1 && M.indi === 0, [h, M.indi]);
M.kapali = 1; await ac("kapatilirken"); h = await ac("kapali"); bak("yönetimden kapatınca paketteki koda döner", h.v === V && h.kayit === "eski paketten" && !h.hata, h);
M.kapali = 0; koy(paket(V + 3)); await ac("yeniden-acilirken", true); h = await ac("yeniden-acik"); bak("açılınca yeniden güncellenir", h.v === V + 3 && !h.hata, h);
C.kapat(); console.log(kalan ? kalan + " deneme kaldı" : "hepsi geçti"); process.exit(kalan ? 1 : 0);
