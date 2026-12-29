/* Yönetimdeki "Metinler" sekmesinin listesi: uygulamadaki ve gizlilik.html'deki yasal metinler, koddan okunur → data/metinler.json.
   Uygulama üç hâliyle açılır (site, iPhone, Android), çünkü bazı paragraflar yalnız birinde yazar. Yayında çalışır (testler.yml); ağ yok.
     node tools/metin-listesi.js */
const fs = require("fs"), path = require("path"), { JSDOM, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, ".."), oku = f => fs.readFileSync(path.join(ROOT, f), "utf8");
async function uygulama(plat) {
  const html = oku("index.html").replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, ""), dom = new JSDOM(html, { url: "https://dipbu.app/", runScripts: "outside-only", virtualConsole: new VirtualConsole() }), w = dom.window;
  w.DIPBU_TEST = {}; w.scrollTo = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} })); w.fetch = () => new Promise(() => {});
  if (plat) w.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, Plugins: { StoreCart: { open: async () => {}, addListener() {} }, FirebaseMessaging: { addListener() {}, checkPermissions: async () => ({ receive: "prompt" }) } } };
  w.eval(oku("data/campaigns.js")); w.eval(oku("assets/app.js"));
  const l = w.DIPBU_TEST.metin(); w.close(); return JSON.parse(JSON.stringify(l));
}
async function liste() {
  const { metinNo } = await import("../api/metin.js"), son = new Map(), ekle = x => { if (x.metin && !son.has(x.no)) son.set(x.no, x); };
  for (const p of ["ios", "android", ""]) (await uygulama(p)).forEach(ekle);
  const d = new JSDOM(oku("gizlilik.html")).window.document; let b = "";
  d.querySelectorAll("main h2, main p, main li").forEach(e => { const t = e.textContent.replace(/\s+/g, " ").trim(); if (e.tagName === "H2") b = t; else if (b && b !== "Veri sorumlusu" && !/@/.test(t)) ekle({ yer: "Gizlilik (site): " + b, izin: "", metin: t, no: metinNo(t) }); });
  return [...son.values()];
}
module.exports = { liste };
if (require.main === module) liste().then(l => { fs.writeFileSync(path.join(ROOT, "data/metinler.json"), JSON.stringify(l)); console.log("yasal metin: " + l.length + " paragraf, " + new Set(l.map(x => x.yer)).size + " bölüm"); process.exit(0); }).catch(e => { console.log("Metin listesi kurulamadı: " + (e && e.stack || e)); process.exit(1); });
