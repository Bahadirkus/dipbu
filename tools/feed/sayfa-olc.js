#!/usr/bin/env node
/* Ürün sayfası ölçümü (yalnızca elle, tek seferlik): feed'inde beden olmayan mağazalarda, ürün sayfasından beden ve
   stok okunabiliyor mu? Mağaza başına: robots.txt izni, her ürün için durum kodu, JSON-LD / gömülü JSON'da beden ve
   beden başına stok var mı, Akinon'un aynı adresteki JSON görünümü (?format=json) okunuyor mu.
   Dürüst User-Agent; aynı mağazaya istekler arası en az 1,2 sn; mağazalar aynı anda.
     node tools/feed/sayfa-olc.js tools/feed/sayfa-olc-urunler.json */
"use strict";
const fs = require("fs");
const UA = "DipbuBot/1.0 (+https://dipbu.app)", ARA = 1200;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const robots = require("./robots.js");
const sayfa = require("./sayfa-beden.js");

async function getir(u, json) {
  const t0 = Date.now();
  try {
    const r = await fetch(u, { headers: { "User-Agent": UA, "Accept": json ? "application/json" : "text/html,application/xhtml+xml", "Accept-Language": "tr-TR,tr;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(30000) });
    const body = await r.text();
    return { st: r.status, url: r.url, body, ms: Date.now() - t0, ct: r.headers.get("content-type") || "" };
  } catch (e) { return { st: 0, err: String(e.message || e).slice(0, 80), body: "", ms: Date.now() - t0 }; }
}

async function magaza(s, list, out) {
  const host = new URL(list[0].u).origin, log = [];
  const rb = await getir(host + "/robots.txt"); await sleep(ARA);
  const kural = rb.st === 200 ? robots.coz(rb.body) : null;
  log.push("robots.txt: HTTP " + rb.st + (kural ? " · DipbuBot için geçerli grup: " + kural.grupAdi(UA) + " · kural sayısı " + kural.kuralSayisi(UA) : ""));
  if (kural) log.push("robots.txt ilgili satırlar: " + robots.ozet(rb.body).slice(0, 700));
  const satirlar = [];
  let ornekBasildi = 0;
  for (const x of list) {
    const yol = new URL(x.u).pathname, izin = kural ? kural.izin(UA, yol) : rb.st === 404, izinJ = kural ? kural.izin(UA, yol + "?format=json") : rb.st === 404;
    const sat = { s, c: x.c, n: x.n, feed: x.sz, u: x.u, izin, izinJ };
    if (!izin) { sat.atla = "robots"; satirlar.push(sat); continue; }
    const h = await getir(x.u); await sleep(ARA);
    sat.st = h.st; sat.ms = h.ms; sat.yon = h.url && h.url !== x.u ? h.url : ""; sat.kb = Math.round(h.body.length / 1024);
    const a = sayfa.htmlOku(h.body);
    sat.ld = a.ld; sat.gomulu = a.gomulu; sat.html = a.kaynak ? { kaynak: a.kaynak, sz: a.sz, stok: a.stok } : null;
    if (izinJ && !process.env.SADECE_SAYFA) {
      const j = await getir(x.u + (x.u.includes("?") ? "&" : "?") + "format=json", true); await sleep(ARA);
      sat.jst = j.st; sat.jms = j.ms;
      const b = sayfa.akinonOku(j.body);
      sat.json = b ? { sz: b.sz, stok: b.stok, urunStok: b.urunStok } : null;
    }
    satirlar.push(sat);
    if (ornekBasildi < 2 && h.body) { ornekBasildi++; log.push("örnek kesit (" + x.u.replace(host, "") + "): " + sayfa.kesit(h.body).slice(0, 1500)); }
  }
  out[s] = { host, robots: rb.st, satirlar, log };
}

(async () => {
  const L = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), out = {}, t0 = Date.now();
  await Promise.all(Object.entries(L).map(([s, l]) => magaza(s, l, out)));
  const ozet = [];
  for (const s of Object.keys(L)) {
    const o = out[s], R = o.satirlar, n = R.length, ok = R.filter(r => r.st === 200);
    const htmlOk = R.filter(r => r.html && r.html.sz.length), jsonOk = R.filter(r => r.json && r.json.sz.length), ldSz = R.filter(r => r.ld && r.ld.bedenli);
    console.log("\n=== " + s + " (" + o.host + ") ===");
    o.log.forEach(x => console.log(x));
    R.forEach(r => console.log("  " + [r.st || r.atla, (r.ms || 0) + "ms", r.kb + "KB", "robots sayfa " + (r.izin ? "izin" : "YASAK") + " / json " + (r.izinJ ? "izin" : "YASAK"),
      "LD:" + (r.ld ? r.ld.ozet : "-"), "gömülü:" + (r.gomulu || "-"),
      "HTML beden:" + (r.html ? r.html.kaynak + " " + JSON.stringify(r.html.sz) + " stokta " + JSON.stringify(r.html.stok) : "-"),
      "JSON " + (r.jst || "-") + ":" + (r.json ? JSON.stringify(r.json.sz) + " stokta " + JSON.stringify(r.json.stok) + (r.json.urunStok === false ? " (ürün stokta değil)" : "") : "-"),
      "feed " + JSON.stringify(r.feed), r.c, r.n.slice(0, 50), r.yon ? "→ " + r.yon.slice(-60) : ""].join(" | ")));
    const sat = { magaza: s, istek: n, http200: ok.length, robotsSayfa: R.filter(r => r.izin).length, robotsJson: R.filter(r => r.izinJ).length, ldBedenli: ldSz.length, htmlBeden: htmlOk.length, jsonBeden: jsonOk.length,
      ortMs: ok.length ? Math.round(ok.reduce((a, r) => a + r.ms, 0) / ok.length) : 0 };
    ozet.push(sat); console.log("ÖZET " + JSON.stringify(sat));
  }
  fs.writeFileSync("/tmp/sayfa-olc.json", JSON.stringify({ at: new Date().toISOString(), sure: Math.round((Date.now() - t0) / 1000), ozet, out }, null, 1));
  console.log("\nTOPLAM süre " + Math.round((Date.now() - t0) / 1000) + " sn\nTABLO " + JSON.stringify(ozet));
})();
