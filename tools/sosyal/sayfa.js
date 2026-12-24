/* Paylaşılan gönderilerin kalıcı sayfaları: node tools/sosyal/sayfa.js <kayıt klasörü>   (her site yayınında, testler.yml)
   Günün kombini sayfası her gün değişir; dipbu.app/k/<no> hep o gönderideki ürünleri gösterir. Kayıtları paketle.js yazar ("sosyal" dalı,
   sayfa/<no>.json), fiyatlarını tools/gunun-kombini.js tazeler. Yazılanlar: data/k/<no>.js, data/k/liste.js (son 60) ve k/<no>.html
   (başlığı ve görseli o gönderinin; içerik uygulamanın kendi ekranı: assets/app.js scrGK, scrK). KOK=<site klasörü> (denemede). */
"use strict";
const fs = require("fs"), path = require("path");
const KOK = process.env.KOK || path.join(__dirname, "../.."), GORSEL = /^https:\/\/dipbu\.app\/api\/manken\/[0-9a-f]{32}\.jpg$/;
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const js = o => JSON.stringify(o).replace(/</g, "\\u003c");
const tl = n => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n) + " TL";

function kayitlar(klasor) {   // bozuk kayıt öbür sayfaları ve yayını durdurmaz
  if (!klasor || !fs.existsSync(klasor)) return [];
  return fs.readdirSync(klasor).filter(f => /^\d{1,6}\.json$/.test(f)).map(f => { try { const G = JSON.parse(fs.readFileSync(path.join(klasor, f), "utf8")); return G.no === parseInt(f) && Array.isArray(G.parcalar) && G.parcalar.length && G.baslik && /^\d{4}-\d\d-\d\d$/.test(G.gun) ? G : null; } catch (e) { return null; } })
    .filter(Boolean).sort((a, b) => b.no - a.no);
}
const toplam = G => G.tur === "kombin" ? G.parcalar.filter(p => !p.yok).reduce((t, p) => t + (+p.f || 0), 0) : 0;
function html(sablon, G) {
  const ad = esc(G.baslik + " · Dipbu"), t = toplam(G), adres = "https://dipbu.app/k/" + G.no, ilk = G.parcalar.map(p => p.b + " " + p.n).slice(0, 3).join(", ");
  const ac = esc((t ? "Toplam " + tl(t) + ". " : "") + ilk + (G.parcalar.length > 3 ? " ve " + (G.parcalar.length - 3) + " parça daha." : ".")), g = GORSEL.test(G.gorsel || "") ? G.gorsel : "";
  let h = sablon; const koy = (re, v) => { if (!re.test(h)) throw new Error("şablonda bulunamadı: " + re); h = h.replace(re, () => v); };
  koy(/<title>[^<]*<\/title>/, `<title>${ad}</title>`); koy(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${ac}">`);
  koy(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${adres}">`); koy(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${adres}">`);
  koy(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${ad}">`); koy(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${ac}">`);
  koy(/<!--seo-->[\s\S]*?<!--\/seo-->/, `<!--seo--><div class="seo"><h1>${esc(G.baslik)}</h1><ul>${G.parcalar.map(p => "<li>" + esc(p.b + " " + p.n) + "</li>").join("")}</ul></div><!--/seo-->`);
  if (g) { koy(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${g}">`); koy(/\s*<meta property="og:image:width" content="[^"]*">/, ""); koy(/\s*<meta property="og:image:height" content="[^"]*">/, ""); koy(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${ad}">`); }
  return h;
}
function yaz(klasor, kok = KOK) {
  const L = kayitlar(klasor), V = path.join(kok, "data/k"), S = path.join(kok, "k");
  for (const d of [V, S]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  const sablon = L.length ? fs.readFileSync(path.join(kok, "gunun-kombini/kadin.html"), "utf8") : "";
  for (const G of L) {
    G.gorsel = String(G.gorsel || "").replace("https://dipbu-api.dipbu-app.workers.dev/", "https://dipbu.app/api/");   // workers.dev bazı hatlarda engelli
    const { taze, ...o } = G; if (!taze) o.eski = 1;   // fiyatı tazelenemeyen sayfa fiyatın tarihini yazar
    fs.writeFileSync(path.join(V, G.no + ".js"), `(window.DIPBU_K = window.DIPBU_K || {})[${G.no}] = ${js(o)};\n`);
    fs.writeFileSync(path.join(S, G.no + ".html"), html(sablon, G));
  }
  fs.writeFileSync(path.join(V, "liste.js"), "window.DIPBU_K_LISTE = " + js(L.slice(0, 60).map(G => ({ no: G.no, gun: G.gun, tur: G.tur, cins: G.cins || "", baslik: G.baslik, top: toplam(G), gorsel: G.gorsel || G.parcalar[0].img || "" }))) + ";\n");
  return L.length;
}
/* Gönderiden sayfa kaydı. Sayfada yalnızca herkese açık ürün bilgisi durur. */
function kayit(G, no, gorsel) {
  const parcalar = G.tur === "kombin" ? G.ham.map(p => ({ pc: p.pc, u: p.u, img: p.img, n: p.n, b: p.b, s: p.s, id: p.id, p: p.p, f: p.f, old: p.old || 0 }))
    : G.ham.map(x => ({ u: x.u, img: x.img, n: x.n, b: x.b, s: x.s, id: x.id, p: x.p, f: Math.round(x.eff), old: x.ref ? Math.round(x.ref) : 0 }));
  return { no, tur: G.tur, gun: G.gun, cins: G.cins || "", baslik: G.baslik, k: G.k || "", ortam: G.ortam || "", stil: G.stil || "", gorsel: gorsel || "", parcalar };
}
module.exports = { yaz, kayit, html, toplam };
if (require.main === module) console.log("paylaşılan gönderi sayfası: " + yaz(process.argv[2]));
