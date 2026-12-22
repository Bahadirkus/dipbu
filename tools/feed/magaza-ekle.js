/* Mağazayı listeye ekler ya da kapatır (magaza.yml; yönetim sayfasındaki "Mağaza ekle"). Dosyalara elle eklemenin aynısı:
     stores.json (feed'i okunan mağazalar), campaigns.js (mağaza adı, adresi, ortaklık numarası), beden-ayar.json (bedeni doğrulanmayan ürünü
     gösterilmez), manken.js (fotoğraf mağazanın kendi alanındaysa), index.html (sürüm no).
   Yeni mağazada "yeni: true": uygulama sepeti otomatik doldurmaz, ürünü mağazada açar; sepet denenince kaldırılır (app.js AUTO).
   r: { store, slug, offer, ad, url, kind, cfg: {…}, gorsel } · Kullanım: node tools/feed/magaza-ekle.js ekle|kapat <rapor.json> [neden] */
"use strict";
const fs = require("fs"), path = require("path"), ANAHTAR = /^[a-z][a-z0-9]{1,24}$/, SLUG = /^[a-z0-9][a-z0-9-]{1,40}$/;
const oku = (K, f) => fs.readFileSync(path.join(K, f), "utf8"), yaz = (K, f, s) => fs.writeFileSync(path.join(K, f), s), J = JSON.stringify;
const kac = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), KIND = /^(giyim|ayakkabi|spor|taki|ev|icgiyim|kozmetik|coklu|tesettur)$/;
function denetle(r) {
  if (!ANAHTAR.test(r.store || "") || !SLUG.test(r.slug || "")) throw new Error("mağaza anahtarı geçersiz");
  if (!(Number.isInteger(r.offer) && r.offer > 0)) throw new Error("ortaklık numarası geçersiz");
  if (!/^[\p{L}\p{N}][\p{L}\p{N} &.'’+-]{0,39}$/u.test(r.ad || "")) throw new Error("mağaza adı geçersiz");
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(r.url || "") || !KIND.test(r.kind || "")) throw new Error("mağaza adresi ya da türü geçersiz");
}
const tekDegis = (s, a, b, ne) => { if (!a.test(s)) throw new Error(ne + " bulunamadı"); return s.replace(a, typeof b === "function" ? b : () => b); };
const satirRe = s => new RegExp('\\{\\s*"store":\\s*"' + s + '",');
function surum(K) { let v = 0; yaz(K, "index.html", tekDegis(tekDegis(oku(K, "index.html"), /var V = "(\d+)"/, (m, n) => { v = +n + 1; return 'var V = "' + v + '"'; }, "sürüm no"), /(assets\/style\.css\?v=)\d+/, (m, a) => a + v, "stil sürümü")); return v; }
function ekle(K, r) {
  denetle(r); const F = "tools/feed/stores.json", s = oku(K, F), l = JSON.parse(s), var_ = l.find(x => x.store === r.store), C = "data/campaigns.js";
  if (var_ && !var_.kapali) throw new Error("bu mağaza zaten listede"); if (l.some(x => x.slug === r.slug && x.store !== r.store)) throw new Error("bu feed başka adla listede");
  if (var_) return ac(K, r.store);
  yaz(K, F, s.replace(/\n\]\s*$/, () => ",\n  " + J(Object.assign({ store: r.store, slug: r.slug, offer: r.offer }, r.cfg)).replace(/^\{/, "{ ").replace(/\}$/, " }").replace(/":/g, '": ').replace(/,"/g, ', "') + "\n]\n")); JSON.parse(oku(K, F));
  let c = oku(K, C); const B = c.indexOf("window.BRANDS = {"), son = c.indexOf("\n};", B), varB = new RegExp("\\n\\s+" + r.store + ":\\s*\\{ name:").test(c.slice(B, son)); if (B < 0 || son < 0) throw new Error("mağaza listesi bulunamadı");
  if (varB) c = tekDegis(c, new RegExp("(\\n\\s+" + r.store + ":\\s*\\{ name:)"), (m, a) => a.replace("name:", "yeni:true, name:"), "mağaza");
  else c = c.slice(0, son).replace(/([^,\s])(\s*)$/, "$1,$2") + "\n  " + r.store + ": { yeni:true, name:" + J(r.ad) + ", kind:" + J(r.kind) + ", url:" + J(r.url) + ', color:"#111827", checked:' + J(new Date(Date.now() + 108e5).toISOString().slice(0, 10)) + " }," + c.slice(son);
  yaz(K, C, tekDegis(c, /(window\.AFF_OFFERS = \{[^}]*?)\s*\};/, (m, a) => a + ", " + r.store + ": " + r.offer + " };", "ortaklık listesi"));
  const BA = "tools/feed/beden-ayar.json", a = JSON.parse(oku(K, BA)); if (Array.isArray(a.gizle) && !a.gizle.includes(r.store) && r.kind !== "ev") { a.gizle.push(r.store); yaz(K, BA, '{ "gizle": ' + J(a.gizle).replace(/,/g, ", ") + " }\n"); }
  // Mankende gör yalnız tanınan fotoğraf sunucularından resim alır: mağazanın kendi alanındaki sunucu eklenir, başkası eklenmez
  const kok = new URL(r.url).hostname.replace(/^www\./, ""), M = "api/manken.js", m = oku(K, M); let api = false;
  if (r.gorsel && (r.gorsel === kok || r.gorsel.endsWith("." + kok)) && !m.includes(kac(kok) + "|") && !m.includes(kac(kok) + ")$/")) { yaz(K, M, tekDegis(m, /(const GORSEL_SUNUCU = \/\(\^\|\\\.\)\()/, (x, y) => y + kac(kok) + "|", "fotoğraf sunucuları")); api = true; }
  return { surum: surum(K), api };
}
function ac(K, store) { const F = "tools/feed/stores.json"; yaz(K, F, tekDegis(oku(K, F), new RegExp('(\\{\\s*"store":\\s*"' + store + '",[\\s]*)"kapali":\\s*"(?:[^"\\\\]|\\\\.)*",\\s*'), (m, a) => a, "kapalı mağaza")); JSON.parse(oku(K, F)); return { surum: surum(K), api: false }; }
/* Kapatma: ürünleri bir sonraki okumada listeden çıkar (Modanisa'daki gibi); fiyat geçmişi ve ayarlar kalır, sonra yeniden açılabilir */
function kapat(K, store, neden) {
  const F = "tools/feed/stores.json", s = oku(K, F), x = JSON.parse(s).find(e => e.store === store); if (!ANAHTAR.test(store) || !x) throw new Error("mağaza listede yok"); if (x.kapali) throw new Error("mağaza zaten kapalı");
  yaz(K, F, tekDegis(s, satirRe(store), m => m + ' "kapali": ' + J(String(neden || "yönetimden kapatıldı").replace(/[\u0000-\u001f<>]/g, " ").slice(0, 120)) + ",", "mağaza")); JSON.parse(oku(K, F)); return { surum: surum(K), api: false };
}
module.exports = { ekle, kapat, denetle };
if (require.main === module) {
  const [is, dosya, neden] = process.argv.slice(2), K = path.join(__dirname, "..", ".."); let r;
  try { const o = JSON.parse(fs.readFileSync(dosya, "utf8")); if (is === "ekle" && !o.uygun) throw new Error("deneme geçmedi, eklenmez"); r = is === "ekle" ? ekle(K, o.ek) : is === "kapat" ? kapat(K, o.store || (o.ek || {}).store, neden) : null; if (!r) throw new Error("ekle ya da kapat"); } catch (e) { console.error("OLMADI: " + e.message); process.exit(1); }
  console.log(is + ": sürüm " + r.surum + (r.api ? ", API de değişti" : "")); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "surum=" + r.surum + "\napi=" + (r.api ? 1 : 0) + "\n");
}
