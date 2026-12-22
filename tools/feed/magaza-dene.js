#!/usr/bin/env node
/* Yeni mağaza denemesi (magaza.yml): feed BİR kez okunur, deponun geçici kopyasında bütün hat çalıştırılır (ekle → run.js → katalog) ve sonuç
   rapora yazılır. Hiçbir şey yayınlanmaz. Rapor "uygun" değilse mağaza eklenemez. Mağazanın sayfası yalnız robots.txt izin veriyorsa,
   en çok 8 ürün, 1,1 saniyede bir okunur; engel görülünce durulur.
     node tools/feed/magaza-dene.js <slug> "<Mağaza adı>" <rapor.json>     (FEED_BASE; testte DENEME_FEED: dosya, DENEME_SITE: "yok") */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..", ".."), [slug, adHam, cikis] = process.argv.slice(2), SAAT = 36e5;
global.window = {}; global.document = { querySelectorAll: () => [] }; global.location = { origin: "" };
require("../collect.js"); const catOf = window.__dipbuCat, haric = window.__dipbuHaric, SINIF = require("./sinif.js"), { evKat } = require("./ev.js"), EKLE = require("./magaza-ekle.js"), DOGRULA = require("./dogrula.js");
const coz = s => String(s).replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const al = (b, t) => { const m = new RegExp("<(?:g:)?" + t + ">([\\s\\S]*?)</(?:g:)?" + t + ">").exec(b); return m ? coz(m[1]) : ""; }, yuzde = x => Math.round(x * 100), tl = n => n.toLocaleString("tr-TR") + " TL";
const cok = l => { const o = {}; for (const x of l) if (x) o[x] = (o[x] || 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1]); };
const R = { at: new Date().toISOString(), slug, ad: String(adHam || "").trim(), uygun: false, sonuc: [], ornek: [] };
const bak = (ad, durum, metin) => R.sonuc.push([ad, durum, metin]);   // durum: iyi | uyari | sorun
function bitir() {
  R.uygun = !!R.ek && R.sonuc.length > 0 && !R.sonuc.some(x => x[1] === "sorun"); fs.writeFileSync(cikis, JSON.stringify(R, null, 1));
  R.sonuc.forEach(x => console.log({ iyi: "  iyi    ", uyari: "  UYARI  ", sorun: "  SORUN  " }[x[1]] + x[0] + ": " + x[2])); console.log(R.uygun ? "UYGUN" : "UYGUN DEĞİL"); process.exit(0);
}
(async () => {
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug || "") || !cikis) { console.error("kullanım: magaza-dene.js <slug> <ad> <rapor.json>"); process.exit(1); }
  const l = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8")), eskiS = l.find(x => x.slug === slug);
  if (eskiS && !eskiS.kapali) { bak("Mağaza", "sorun", "Bu mağaza zaten listede."); return bitir(); }
  // 1) Dosya: tek istek
  let xml = "", lm = "";
  try {
    if (process.env.DENEME_FEED) { xml = fs.readFileSync(process.env.DENEME_FEED, "utf8"); lm = process.env.DENEME_LM || new Date().toUTCString(); }
    else { const B = String(process.env.FEED_BASE || "").trim().replace(/\/?$/, "/"); if (!/^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/$/.test(B)) throw new Error("feed adresi tanımlı değil");
      const r = await fetch(B + slug + ".xml", { headers: { "User-Agent": "Dipbu feed okuyucu (dipbu.app)" }, signal: AbortSignal.timeout(300000) });
      if (!r.ok) throw new Error(r.status === 404 ? "bu adreste dosya yok" : r.status === 429 ? "istek sınırı doldu, yarın yeniden dene" : "sunucu " + r.status + " döndü"); xml = await r.text(); lm = r.headers.get("last-modified") || ""; }
  } catch (e) { bak("Ürün dosyası", "sorun", "Okunamadı: " + String(e.message).replace(/https?:\/\/\S+/g, "").slice(0, 80)); return bitir(); }
  const I = xml.split("<item>").slice(1).map(x => x.split("</item>")[0]); if (!I.length) { bak("Ürün dosyası", "sorun", "Dosyada ürün yok."); return bitir(); }
  const yas = Date.now() - Date.parse(lm); bak("Ürün dosyası", yas > 36 * SAAT ? "sorun" : "iyi", I.length.toLocaleString("tr-TR") + " satır okundu" + (yas > 36 * SAAT ? "; dosya " + Math.round(yas / 24 / SAAT) + " gündür yenilenmiyor." : "."));
  // 2) Mağazanın adresi ve ortaklık numarası bağlantılardan çıkar
  const link = I.map(b => al(b, "link")), hedef = link.map(u => { const i = u.indexOf("&url="); if (i < 0) return ""; let d = u.slice(i + 5); try { d = decodeURIComponent(d); } catch (e) {} try { return new URL(d.replace(/^http:/, "https:")).hostname; } catch (e) { return ""; } });
  const H = cok(hedef)[0] || ["", 0], O = cok(link.map(u => (/^https:\/\/[^/]*reklm\.com\/aff_c\?(?:.*&)?offer_id=(\d+)/.exec(u) || [])[1]))[0] || ["", 0];
  if (!O[0] || O[1] < I.length * .98) { bak("Ortaklık bağlantısı", "sorun", "Ürünlerin bağlantısında ortaklık numarası yok; satıştan komisyon alınamaz."); return bitir(); }
  if (H[1] < I.length * .95) { bak("Mağaza adresi", "sorun", "Ürünler tek bir mağaza sitesine gitmiyor."); return bitir(); }
  bak("Ortaklık bağlantısı", "iyi", H[0] + ", ortaklık numarası " + O[0] + ".");
  // 3) Tür: ev mağazası mı, ağırlıklı kategori ne
  const grup = new Map(); I.forEach(b => { const k = al(b, "item_group_id") || al(b, "link"); if (!grup.has(k)) grup.set(k, b); }); const G = [...grup.values()].map(b => ({ n: al(b, "title"), pt: al(b, "product_type").split(/\s*>\s*/).filter(Boolean) }));
  const giy = g => haric(g.n) ? null : SINIF.kategori(catOf, {}, g.n, g.pt), evS = G.filter(g => evKat(g.n, g.pt.join(" > "), false)).length, giyS = G.filter(giy).length, ev = evS > giyS, K = cok(G.map(g => ev ? evKat(g.n, g.pt.join(" > "), false) : giy(g))), payi = re => K.filter(x => re.test(x[0])).reduce((a, x) => a + x[1], 0) / (K.reduce((a, x) => a + x[1], 0) || 1);
  const kind = ev ? "ev" : payi(/^(ayakkabi|bot)$/) > .6 ? "ayakkabi" : payi(/^taki$/) > .6 ? "taki" : payi(/^(icgiyim|pijama|corap)$/) > .6 ? "icgiyim" : payi(/^kozmetik$/) > .6 ? "kozmetik" : "giyim";
  // Adına beden yazılmış satırlar (Slazenger, FLO)
  const bd = I.slice(0, 5000).filter(b => { const s = al(b, "size"), n = al(b, "title").toLocaleLowerCase("tr"); return s && (n.endsWith(" - " + s.toLocaleLowerCase("tr")) || n.includes(" " + s.toLocaleLowerCase("tr") + " beden") || n.includes(" " + s.toLocaleLowerCase("tr") + " numara")); }).length;
  const W = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data", "campaigns.js"), "utf8").replace(/window\.HIDDEN_BRANDS =[\s\S]*$/, ""))(W);
  const kok = H[0].replace(/^www\./, ""), ayniB = Object.entries(W.BRANDS).find(([, b]) => { try { return new URL(b.url).hostname.replace(/^www\./, "") === kok; } catch (e) { return false; } });
  let store = eskiS ? eskiS.store : ayniB ? ayniB[0] : slug.replace(/[^a-z0-9]/g, "").replace(/^\d+/, "").slice(0, 25); if (!eskiS && l.some(x => x.store === store)) { bak("Mağaza", "sorun", "Bu mağaza zaten listede" + (ayniB ? " (" + ayniB[1].name + ")" : "") + "."); return bitir(); }
  if (!eskiS && !ayniB && W.BRANDS[store]) store = (store + "magaza").slice(0, 25);
  const cfg = Object.assign({ linkAynen: true }, ev ? { bolum: "ev" } : {}, bd > Math.min(I.length, 5000) * .3 ? { adBeden: true } : {}), gor = cok(I.slice(0, 5000).map(b => { try { return new URL(al(b, "image_link")).hostname; } catch (e) { return ""; } }))[0] || [""];
  const ek = { store, slug, offer: +O[0], ad: (ayniB && ayniB[1].name) || R.ad, url: "https://" + H[0], kind, cfg, gorsel: gor[0] }; try { EKLE.denetle(ek); } catch (e) { bak("Mağaza", "sorun", e.message + "."); return bitir(); }
  R.store = store; R.kapali = !!eskiS;
  // 4) Bütün hat, geçici kopyada ve yalnız bu mağazayla
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-magaza-")), kat = {}; let son = null;
  try {
    for (const d of ["tools", "data", "assets", "api"]) fs.cpSync(path.join(ROOT, d), path.join(T, d), { recursive: true, filter: s => !/[\\/](data[\\/](katalog|detay|gorsel)|manken-testi|avatar-olcum)([\\/]|$)/.test(s) }); fs.copyFileSync(path.join(ROOT, "index.html"), path.join(T, "index.html"));
    fs.mkdirSync(path.join(T, "data", "katalog"), { recursive: true }); EKLE.ekle(T, ek);
    const SF = path.join(T, "tools", "feed", "stores.json"); fs.writeFileSync(SF, JSON.stringify(JSON.parse(fs.readFileSync(SF, "utf8")).filter(x => x.store === store)));
    fs.writeFileSync(path.join(T, "f.xml"), xml); fs.writeFileSync(path.join(T, "o.js"), "global.fetch = async u => /\\.xml$/.test(u) ? new Response(require('fs').readFileSync(" + JSON.stringify(path.join(T, "f.xml")) + "), { status: 200, headers: { 'last-modified': " + JSON.stringify(lm) + " } }) : new Response('', { status: 404 });");
    fs.rmSync(path.join(T, "tools", "feed", "last-run.json"), { force: true });
    // Hiç ürün kalmadıysa hat "okunamadı" deyip durur; rapor yazıldıysa neden aşağıda (beden, tür) görünür
    try { execFileSync("node", ["--max-old-space-size=4096", "-r", path.join(T, "o.js"), path.join(T, "tools", "feed", "run.js")], { cwd: T, encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "pipe"], env: Object.assign({}, process.env, { FEED_BASE: "https://feed.reklamaction.com/1/a/", HISTORY_FILE: path.join(T, "h.json"), DUSEN_FILE: path.join(T, "d.json"), BEDEN_FILE: "", ZORLA: "1", GITHUB_OUTPUT: "" }) }); } catch (e) { if (!fs.existsSync(path.join(T, "tools", "feed", "last-run.json"))) throw e; }
    son = JSON.parse(fs.readFileSync(path.join(T, "tools", "feed", "last-run.json"), "utf8")).stores[0];
    for (const f of fs.readdirSync(path.join(T, "data", "katalog")).filter(f => f.startsWith(store + "-"))) new Function("window", fs.readFileSync(path.join(T, "data", "katalog", f), "utf8"))(kat);
  } catch (e) { console.error(String(e.stderr || e.stack || e).slice(-1500)); bak("Deneme", "sorun", "Ürünler işlenemedi; kod tarafında bakılmalı."); fs.rmSync(T, { recursive: true, force: true }); return bitir(); }
  fs.rmSync(T, { recursive: true, force: true });
  const U = Object.entries(kat.KATALOG || {}).flatMap(([k, o]) => (o.r || []).map(a => ({ k: k.split("|")[1], n: a[0], now: a[1], old: a[2], u: /^https?:/.test(a[3]) ? a[3] : (o.ub || "") + a[3], sz: a[6] })));
  R.urun = U.length; R.kategori = cok(U.map(x => x.k)).slice(0, 12); bak("Ürünler", U.length >= 20 ? "iyi" : "sorun", U.length.toLocaleString("tr-TR") + " ürün listelenebiliyor" + (U.length < 20 ? "; en az 20 olmalı." : "."));
  // 5) Tür, beden, fotoğraf, fiyat
  const tanin = ev ? evS : giyS, aday = ev ? G.length : G.filter(g => !haric(g.n)).length, pay = aday ? 1 - tanin / aday : 1; R.tanimsiz = cok(G.filter(g => ev ? !evKat(g.n, g.pt.join(" > "), false) : !haric(g.n) && !giy(g)).map(g => g.pt.join(" > "))).slice(0, 10);
  bak("Ürün türü", pay > .3 ? "sorun" : pay > .05 ? "uyari" : "iyi", "Türü tanınan ürün: %" + yuzde(1 - pay) + (pay > .05 ? ". Kalanı gösterilmez." : "."));
  const b = son.beden || {}; if (!ev && b.bedenli) { const y = (b.aday || 0) - (b.dolu || 0), o = Math.max(0, y) / b.bedenli; bak("Beden", o > .5 ? "sorun" : o > .05 ? "uyari" : "iyi", o > 0 ? "Bedeni olmayan ürün: %" + Math.max(1, yuzde(o)) + ". Bunlar gösterilmez." : "Bedenli ürünlerin hepsinde beden var."); }
  bak("Fotoğraf", gor[0] ? "iyi" : "sorun", gor[0] ? "Sunucu: " + gor[0] + "." : "Ürün fotoğrafı yok.");
  if (U.length) {
    const s = U.filter(x => !x.u.includes("#")).sort((a, c) => a.u < c.u ? -1 : 1), ad = Math.max(1, s.length / 8), or = Array.from({ length: Math.min(8, s.length) }, (_, i) => s[Math.floor(i * ad)]);
    R.ornek = or.slice(0, 3).map(x => [x.n, x.now, x.u]);
    const d = process.env.DENEME_SITE === "yok" ? { sonuc: "belirsiz", neden: "sayfası okunmuyor", okunan: 0, tutan: 0, fark: [] } : await DOGRULA.dogrula(store, { ornek: or.map(x => [x.u, x.now]) }, undefined, undefined, H[0]);
    d.fark.forEach(x => console.log("     " + x)); R.fark = d.fark.slice(0, 5);
    if (d.sonuc === "uyuyor") bak("Fiyat", d.fark.length ? "uyari" : "iyi", "Mağazanın sitesinden okunan " + d.okunan + " üründen " + d.tutan + " tanesinin fiyatı aynı.");
    else if (d.sonuc === "uyusmuyor") bak("Fiyat", "sorun", "Mağazanın sitesinden okunan " + d.okunan + " üründen yalnız " + d.tutan + " tanesinin fiyatı aynı."); else bak("Fiyat", "uyari", "Mağazanın sitesi okunamadı (" + (d.neden || "az ürün okundu") + "). Eklemeden önce aşağıdaki 3 ürünü elle karşılaştır.");
    const ind = U.filter(x => x.old > x.now).length; bak("İndirim", "iyi", ind ? "İndirimli ürün: %" + yuzde(ind / U.length) + "." : "Şu an indirimli ürün yok; ürünler yine listelenir.");
  }
  R.ek = ek; bitir();
})();
