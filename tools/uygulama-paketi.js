/* Uygulamanın siteden güncellenen kodu: app.js, style.css, alt menü ve veri yükleyici tek dosyada (data/uyg/<özet>.json) ve en yenisini
   söyleyen küçük dosya (data/uyg/son.json). Her yayında kendiliğinden üretilir (testler.yml), depoya girmez. Telefonda mobile/acilis.js okur.
   mobile/canli.json  kabuk: telefon paketinin (Swift, Java, eklentiler, acilis.js) sürümü; bunlardan biri değişince artar, yeni paket ister.
                      enAz: sitedeki kodun çalışması için gereken en düşük kabuk. Daha eski paket bu kodu almaz.
                      acik: false ise telefonlara yeni kod gitmez (site etkilenmez).
   KURAL (Apple 2.5.2, sözleşme 3.3.1(B)): hata düzeltmesi, metin, görünüm ve mağazaya geçiş uyarlaması bu yolla gider. YENİ ÖZELLİK gitmez:
   app.js'te KABUK'a bağlanır (NATIVE && KABUK < yeni numara iken gizli), canli.json'da "kabuk" artar ve özellik yeni paketle açılır.
     node tools/uygulama-paketi.js            → data/uyg/ yazar */
const fs = require("fs"), path = require("path"), crypto = require("crypto"), ROOT = path.join(__dirname, "..");
const ara = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error("index.html içinde işaret yok: " + a); return s.slice(i + a.length, j); };
const YUK = '<script id="yukleyici">';
// oku(dosya) → metin; surum-kapisi.js aynı işi eski commit için de yapar
function icerik(oku) {
  const h = oku("index.html"), v = +(/var V = "(\d+)"/.exec(h) || [])[1], c = JSON.parse(oku("mobile/canli.json"));
  if (!v || !(c.kabuk >= c.enAz && c.enAz >= 1)) throw new Error("sürüm ya da mobile/canli.json hatalı");
  const css = oku("assets/style.css").replace(/url\((["']?)(?!data:|https?:|\/|#)/g, "url($1assets/");   // <style> içinde adresler sayfaya göredir
  return { v, enAz: c.enAz, css, govde: ara(h, "<!--govde-->", "<!--/govde-->").trim(), yukleyici: ara(h, YUK, "</script>"), app: oku("assets/app.js") };
}
// Telefon paketinin index.html'i (mobile/build-www.js): veri yükleyici düz metin olur, onu ya da siteden inen yenisini açılış bölümü çalıştırır
function paketSayfasi(oku) {
  const h = oku("index.html"), y = YUK + ara(h, YUK, "</script>") + "</script>", v = +/var V = "(\d+)"/.exec(h)[1], c = JSON.parse(oku("mobile/canli.json"));
  return h.replace(y, () => y.replace("<script ", '<script type="text/plain" ') + "\n  <script>window.DIPBU_KABUK = " + c.kabuk + "; window.DIPBU_PAKET_V = " + v + ";\n" + oku("mobile/acilis.js") + "</script>");
}
module.exports = { icerik, paketSayfasi };
if (require.main === module) {
  const oku = f => fs.readFileSync(path.join(ROOT, f), "utf8"), p = icerik(oku), c = JSON.parse(oku("mobile/canli.json")), D = path.join(ROOT, "data/uyg");
  new Function(p.app); new Function(p.yukleyici);   // yazım hatası olan kod telefona gitmez
  const b = Buffer.from(JSON.stringify(p)), sha = crypto.createHash("sha256").update(b).digest("hex");
  fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  fs.writeFileSync(path.join(D, sha + ".json"), b);
  fs.writeFileSync(path.join(D, "son.json"), JSON.stringify(c.acik === true ? { v: p.v, enAz: p.enAz, sha, boy: b.length } : { v: 0 }));
  console.log("uygulama kodu: sürüm " + p.v + ", en az kabuk " + p.enAz + ", " + b.length + " bayt, " + sha.slice(0, 12) + (c.acik === true ? "" : " (kapalı: telefonlara gitmiyor)"));
}
