/* Yönetimden değiştirilen yasal metinler: özet üç yerde aynı, değişiklik ekrana yazılır, izin yalnız istenince yeniden sorulur (ağ yok).
     node tools/metin-testi.js */
const fs = require("fs"), path = require("path"), { JSDOM, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, ".."), oku = f => fs.readFileSync(path.join(ROOT, f), "utf8"), bekle = ms => new Promise(r => setTimeout(r, ms));
let kaldi = 0, n = 0; const bak = (ad, ok, ay) => { n++; if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok ? "" : "  (" + JSON.stringify(ay) + ")")); };
async function ac(hash, metin, kayit) {
  const w = new JSDOM(oku("index.html").replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, ""), { url: "https://dipbu.app/" + hash, runScripts: "outside-only", virtualConsole: new VirtualConsole() }).window;
  w.DIPBU_TEST = {}; w.DIPBU_TEST_METIN = 1; w.scrollTo = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
  w.fetch = u => /\/metinler$/.test(u) ? Promise.resolve({ ok: true, json: async () => metin }) : new Promise(() => {});
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { StoreCart: { open: async () => {}, addListener() {} } } };
  for (const [k, v] of Object.entries(Object.assign({ "ir-onb": true }, kayit))) w.localStorage.setItem(k, JSON.stringify(v));
  w.eval(oku("data/campaigns.js")); w.eval(oku("assets/app.js")); await bekle(300); return w;
}
(async () => {
  const { metinNo, metinDenet } = await import("../api/metin.js"), { liste } = require("./metin-listesi.js"), L = await liste(), bul = r => L.find(x => r.test(x.metin));
  bak("liste: izin, gizlilik ve koşul metinleri var; no sunucununkiyle aynı", L.length > 60 && L.every(x => x.no === metinNo(x.metin)) && [/^İzin: mağaza/, /^İzin: fotoğraf/, /^Gizlilik ve çerezler/, /^Gizlilik \(site\)/, /^Kullanım koşulları/].every(r => L.some(x => r.test(x.yer))), L.filter(x => x.no !== metinNo(x.metin)).slice(0, 2));
  const A = bul(/^Cloudflare, Google ve Apple yurt dışında/), K = bul(/^İşaretlediklerimiz/), Y = "Yeni <b>metin</b> & deneme.\nİkinci paragraf.";
  const M = { n: 7, kutu: 0, foto: 0, m: { [A.no]: Y, [K.no]: "Kutunun yeni açıklaması." } };
  let w = await ac("#/gizlilik", M, { "ir-metin": M }), y = w.document.querySelector("#app").textContent;
  bak("uygulama: değişen paragraf yazılır, etiket çalışmaz, satır başı yeni paragraftır", y.includes("Yeni <b>metin</b> & deneme.") && y.includes("İkinci paragraf.") && !y.includes(A.metin) && y.includes("Kutunun yeni açıklaması.") && y.includes("Veri sorumlusu"), y.slice(0, 200)); w.close();
  w = await ac("#/gizlilik", M, {}); const once = w.document.querySelector("#app").textContent.includes("İkinci paragraf."); await bekle(2700);
  bak("uygulama: açılıştan sonra sunucudan alınır, açık sayfa yenilenir, telefonda saklanır", !once && w.document.querySelector("#app").textContent.includes("İkinci paragraf.") && JSON.parse(w.localStorage.getItem("ir-metin")).n === 7); w.close();
  w = await ac("#/gizlilik", M, { "ir-metin": { n: 1, m: { yok: "Eski değişiklik" } } }); bak("kodda değişmiş paragrafın eski değişikliği görünmez", !w.document.querySelector("#app").textContent.includes("Eski değişiklik")); w.close();
  const adr = os => ({ s: 2, on: 1, os, v: "a1", ep: [], l: [] }), kutu = async (os, m) => { const w = await ac("#/izinler", m, { "ir-metin": m, "ir-addr": adr(os), "ir-foto-izin": 1 }); const r = ["kutu", "foto"].map(k => { const b = w.document.querySelector('[data-izin="' + k + '"]'); return b && b.getAttribute("aria-checked"); }).join(), b = w.document.querySelector('[data-izin="kutu"]'); if (r.startsWith("false")) { b.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await bekle(100); } const l = JSON.parse(w.localStorage.getItem("ir-izin") || "[]"); w.close(); return [r, l]; };
  const S = "2026-12-29", s1 = await kutu(S, M), s2 = await kutu(S, Object.assign({}, M, { kutu: 5 })), s3 = await kutu(S + "-5", Object.assign({}, M, { kutu: 5 })), s4 = await kutu(S, Object.assign({}, M, { foto: 6 }));
  bak("izin: yazım düzeltmesi verilmiş izni bozmaz", s1[0] === "true,true", s1);
  bak("izin: anlamı değişince sayılmaz; yeniden verilince metnin numarasıyla kaydedilir", s2[0] === "false,true" && s2[1].length === 1 && s2[1][0].s === S + "-7" && s2[1][0].a === 1, s2);
  bak("izin: değişiklikten sonra verilmiş izin geçerlidir; fotoğraf izni ayrı sayılır", s3[0] === "true,true" && s4[0] === "true,false", [s3, s4]);
  { const h = oku("gizlilik.html"), w = new JSDOM(h.replace(/<script>[\s\S]*<\/script>/, ""), { runScripts: "outside-only" }).window; w.fetch = async () => ({ json: async () => M }); w.eval(/<script>([\s\S]*)<\/script>/.exec(h)[1]); await bekle(50); const y = w.document.body.textContent;
    bak("gizlilik.html: aynı değişiklik sitede de yazılır, etiket çalışmaz", y.includes("Yeni <b>metin</b> & deneme.") && y.includes("Kutunun yeni açıklaması.") && !y.includes(A.metin)); }
  bak("sunucu: boş, uzun ve kısa metin geri çevrilir; ilk metne dönüş boş yazılır; başka bölümde yeniden izin istenmez", metinDenet({}).hata && metinDenet({ yer: "a", eski: "b", yeni: "x".repeat(5001) }).hata && metinDenet({ yer: "a", eski: "b", yeni: "kısa" }).hata && metinDenet({ yer: "a", eski: "b", ilk: true }).yeni === "" && metinDenet({ yer: "a", eski: "b", yeni: "yeterince uzun", yeniden: true }).yeniden === false && metinDenet({ yer: "a", izin: "kutu", eski: "b", yeni: "yeterince uzun", yeniden: true }).yeniden === true);
  console.log(kaldi ? "SONUÇ: " + kaldi + " test kaldı" : "SONUÇ: " + n + " testin hepsi geçti"); process.exit(kaldi ? 1 : 0);
})().catch(e => { console.log("TEST ÇALIŞTIRILAMADI: " + (e && e.stack || e)); process.exit(1); });
