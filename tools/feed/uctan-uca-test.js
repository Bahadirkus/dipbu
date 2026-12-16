#!/usr/bin/env node
/* Feed hattının uçtan uca testi: gerçek feed okunmaz (gizli adres ve okuma hakkı harcanmaz).
   Deponun geçici bir kopyasında sahte bir feed'le (sahte-feed.js) bütün hat çalıştırılır:
   run.js → build-products.js → build-catalog.js. Hat çökmemeli, katalog satırları beklenen alanları taşımalı. */
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..", ".."), T = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-e2e-"));
for (const d of ["tools", "data", "assets"]) fs.cpSync(path.join(ROOT, d), path.join(T, d), { recursive: true, filter: s => !/[\\/]data[\\/]katalog([\\/]|$)/.test(s) });
fs.mkdirSync(path.join(T, "data", "katalog"), { recursive: true });
let cikti = "";
try {
  cikti = execFileSync("node", ["-r", path.join(T, "tools", "feed", "sahte-feed.js"), path.join(T, "tools", "feed", "run.js")], { cwd: T, encoding: "utf8",
    env: Object.assign({}, process.env, { FEED_BASE: "https://feed.reklamaction.com/123/abcdef0123/", HISTORY_FILE: path.join(T, "h.json"), DUSEN_FILE: path.join(T, "d.json"), ZORLA: "1", GITHUB_OUTPUT: "" }) });
} catch (e) { console.log("KALDI: feed hattı çöktü\n" + String(e.stdout || "").slice(-600) + String(e.stderr || "").slice(-600)); process.exit(1); }
const w = {}; fs.readdirSync(path.join(T, "data", "katalog")).filter(f => /^koton-/.test(f)).forEach(f => new Function("window", fs.readFileSync(path.join(T, "data", "katalog", f), "utf8"))(w));
const K = w.KATALOG || {}, satir = k => ((K[k] || {}).r || [])[0] || [];
const pw = {}; new Function("window", fs.readFileSync(path.join(T, "data", "products.js"), "utf8"))(pw);
const dipSatir = ad => (pw.DEALS || []).find(x => x.s === "koton" && x.n === ad) || {};
const w2 = {}; ["colins-sweat.js", "renk-colins-0.js", "index.js"].forEach(f => { try { new Function("window", fs.readFileSync(path.join(T, "data", "katalog", f), "utf8"))(w2); } catch (e) {} });
const sw = ((w2.KATALOG || {})["colins|sweat"] || {}).r || [], rn = (w2.KATRENK || {})["colins|0"] || { m: {} };
const T2 = [
  ["aynı grupta adı farklı satır başka ürün sayılır, renk olarak eklenmez", !Object.values(rn.m).some(l => l.some(a => /Koşu/.test(a[0]))) && !(pw.DEALS || []).some(x => x.s === "colins" && /Koşu/.test(x.n))],
  ["renk birleştirme: iki renk katalogda aynı model kimliğiyle", sw.length === 2 && !!sw[0][10] && sw[0][10] === sw[1][10]],
  ["renk birleştirme: dip listesinde modelin yalnızca bir rengi", (pw.DEALS || []).filter(x => x.s === "colins" && /Sweatshirt/.test(x.n)).length === 1],
  ["renk birleştirme: renk dosyasında iki model, her birinde iki renk", Object.values(rn.m).length === 2 && Object.values(rn.m).every(l => l.length === 2)],
  ["tek gruptaki renkler: her renk ayrı ürün, kendi bedeniyle; ikinci rengin adresi #renk- ile", (() => { const l = Object.values(rn.m).find(l => /Bot/.test(l[0][0])) || []; const k = l.find(a => a[9] === "Kahverengi"), t = l.find(a => a[9] === "Taba");
    return !!k && !!t && JSON.stringify(k[6]) === '["38"]' && JSON.stringify(t[6]) === '["39"]' && /#renk-taba$/.test(t[3]) && !/#/.test(k[3]); })()],
  ["renk birleştirme: dizinde model sayısı 1", ((((w2.KATINDEX || {}).t || {}).colins || {}).sweat) === 1],
  ["renk birleştirme: model kodu tutmayan mağazada (koton) birleşmiyor", (pw.DEALS || []).filter(x => x.s === "koton" && /Sweatshirt/.test(x.n)).length === 2],
  ["dip listesi: tişörtün rengi siyah (maske 1)", dipSatir("Kadın Pamuklu Tişört").rk === 1],
  ["dip listesi: botun rengi kahverengi (maske 64)", dipSatir("Kadın Deri Bot").rk === 64],
  ["dip listesi: rengi bilinmeyen kazakta renk alanı yok", !("rk" in dipSatir("Kadın Yün Kazak")) && !!dipSatir("Kadın Yün Kazak").n],
  ["dip listesi: renk paleti yazılmış (14 renk)", Array.isArray(pw.RENKLER) && pw.RENKLER.length === 14 && pw.RENKLER[0][0] === "siyah"],
  ["hat stores.json'daki her mağazayı işledi", new RegExp(require("./stores.json").length + " mağaza").test(cikti)],
  ["tişört: renk feed'den geliyor", satir("koton|tisort")[9] === "SİYAH"],
  ["tişört: stoktaki iki beden", JSON.stringify(satir("koton|tisort")[6]) === '["S","M"]'],
  ["bot: üç renkli modelde kartta gösterilen seçeneğin rengi yazılıyor (diğer renkler değil)", satir("koton|bot")[9] === "Kahverengi"],
  ["kazak: feed'de renk yoksa alan hiç yazılmıyor", satir("koton|triko").length === 9],
  ["gömlek: indirimsiz ürün katalogda, eski fiyat 0", satir("koton|gomlek")[1] === 900 && satir("koton|gomlek")[2] === 0],
  ["ürün adresi ortaklık bağlantısından çıkarılıyor", /^https:\/\/www\.koton\.com\/urun-1$/.test(((K["koton|tisort"] || {}).ub || "") + satir("koton|tisort")[3])]
];
let kalan = 0; T2.forEach(([ad, ok]) => { if (!ok) kalan++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad); });
if (!process.env.TUT) fs.rmSync(T, { recursive: true, force: true }); else console.log(T);
console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + T2.length + ")");
process.exit(kalan ? 1 : 0);
