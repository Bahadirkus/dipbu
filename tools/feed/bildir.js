#!/usr/bin/env node
/* Dipbu fiyat bildirimleri: ürün yenilemeden sonra son fiyatları bildirim sunucusuna (api/bildirim.js) bırakır.
   Gönderen sunucudur: hazır olunca hemen gönderir (gece de), gönderim anında fiyatı bu son
   veriden doğrular, gönderileni uygulamadaki "Bildirimler" listesine yazar.
     1) GET  /bildirim/besleme → izlenen ürünler (favori kombinlerin parçaları ve gönderilmeyi bekleyenler)
     2) POST /bildirim/besleme → onların son fiyatı (yalnızca stokta olan ve mağazası bu okumada okunan), fiyatı düşenler,
        özel alarmlar ve haftalık özet için bu hafta dip fiyata inen ürünler
   Sunucuya ulaşılamazsa eski yoldan (doğrudan FCM) gönderilir. Sessiz saat api/bildirim-ayar.js'te; şu an kapalı.

   Favori ürün bildirimi nasıl çalışır, neyi TUTMAZ:
     - Uygulama, kullanıcının favoriye aldığı her ürün için o ürünün "konu"suna abone olur (konu = u_<ürün kimliği>).
       Abonelik telefonda yapılır; Dipbu'da kullanıcı listesi, e-posta ya da "kim neyi favoriledi" kaydı YOKTUR.
     - Feed işi her okumada fiyatı düşen ürünleri bulur (tools/feed/run.js → DUSEN_FILE) ve bu betik
       her biri için o ürünün konusuna bir bildirim gönderir. Abonesi olmayan konuya giden bildirim boşa gider.
   Gerekli gizli değişken: FCM_SERVICE_ACCOUNT (Firebase hizmet hesabı JSON'u). Yoksa betik hiçbir şey yapmadan çıkar.
       DUSEN_FILE=/tmp/dusenler.json node tools/feed/bildir.js */
"use strict";
const fs = require("fs"), crypto = require("crypto");
const SA = (() => { try { return JSON.parse(process.env.FCM_SERVICE_ACCOUNT || ""); } catch (e) { return null; } })();
const FILE = process.env.DUSEN_FILE || "/tmp/dipbu-dusenler.json";
const FCM = process.env.FCM_BASE || "https://fcm.googleapis.com", OAUTH = process.env.FCM_OAUTH || "https://oauth2.googleapis.com/token";
const API = process.env.BILDIRIM_API || "https://dipbu-api.dipbu-app.workers.dev/bildirim/besleme";
const MIN_PCT = 5, MAX = 4000;   // en az %5 düşüş; bir okumada en çok 4000 bildirim

// Uygulamadaki pidOf ile AYNI olmalı (assets/app.js): ürün adresinden kısa kimlik
function pidOf(u) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < u.length; i++) { const c = u.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const tl = v => (Math.round(v * 100) / 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL";
const b64 = o => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");

async function token() {   // hizmet hesabıyla kısa ömürlü erişim anahtarı (RS256 imzalı JWT)
  const now = Math.floor(Date.now() / 1000);
  const body = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3000 });
  const jwt = body + "." + crypto.createSign("RSA-SHA256").update(body).sign(SA.private_key, "base64url");
  const r = await fetch(OAUTH, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwt });
  if (!r.ok) throw new Error("erişim anahtarı alınamadı: HTTP " + r.status);
  return (await r.json()).access_token;
}

// Kurulum denemesi (bildirim-testi.yml): TEST_TOPIC verilirse yalnızca o konuya tek deneme bildirimi gider.
// TEST_KURU=1 ise Google iletiyi yalnızca doğrular, kimseye göndermez (anahtar ve proje ayarı sınanır).
async function deneme() {
  if (!SA || !SA.private_key || !SA.project_id || !SA.client_email) { console.log("DENEME KALDI: FCM_SERVICE_ACCOUNT okunamadı (boş ya da geçerli JSON değil)"); process.exit(1); }
  console.log("hizmet hesabı okundu, proje: " + SA.project_id);
  const tk = await token(); console.log("erişim anahtarı alındı");
  const kuru = process.env.TEST_KURU === "1", konu = process.env.TEST_TOPIC;
  const msg = { validate_only: kuru, message: { topic: konu, notification: { title: "Dipbu deneme bildirimi", body: "Bildirim kurulumu çalışıyor." }, data: Object.assign({ deneme: "1" }, /^u_/.test(konu) ? { p: konu.slice(2) } : {}) } };   // ürün konusuysa dokununca o ürün açılır (gerçek bildirimdeki gibi)
  const r = await fetch(FCM + "/v1/projects/" + SA.project_id + "/messages:send", { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify(msg) });
  const t = await r.text(); let hata = ""; try { hata = (JSON.parse(t).error || {}).message || ""; } catch (e) {}
  console.log((r.ok ? "DENEME GEÇTİ" : "DENEME KALDI") + ": HTTP " + r.status + (kuru ? " (yalnızca doğrulama, gönderilmedi)" : " (konu " + konu + ")") + (hata ? " · " + hata : ""));
  process.exit(r.ok ? 0 : 1);
}

/* Özel alarm (Dipbu Plus): kullanıcı marka + beden + kimin için seçer, uygulama "a_<mağaza>_<beden>_<k|e>" konusuna abone olur.
   Bu okumada dip fiyata inen ürünler (tools/feed/run.js: dip, szt, gs) konulara toplanır; konu başına tek bildirim.
   Konu adı uygulamadaki alarmKonu ile AYNI kurulmalı (assets/app.js). */
const alarmKonu = (s, b, k) => "a_" + s + "_" + encodeURIComponent(String(b).replace(":", "-")).replace(/[^A-Za-z0-9\-_.~%]/g, "") + "_" + k;
function alarmGruplari(d) {
  const A = new Map();
  for (const x of d) {
    if (!x.dip || !x.s || !x.u || !Array.isArray(x.szt) || !Array.isArray(x.gs) || !(x.once > x.simdi)) continue;
    for (const b of x.szt) { if (!/^[ga]:/.test(b)) continue; for (const k of x.gs) { if (k !== "k" && k !== "e") continue;
      const t = alarmKonu(x.s, b, k); if (!A.has(t)) A.set(t, { s: x.s, b, k, l: [] }); A.get(t).l.push(x); } }
  }
  return A;
}
async function alarmlar(d, tk, url) {
  const A = alarmGruplari(d); if (!A.size) { console.log("özel alarm: dip fiyata inen bedenli ürün yok"); return; }
  let ad = {}; try { global.window = global.window || {}; require(require("path").join(__dirname, "..", "..", "data", "campaigns.js")); ad = global.window.BRANDS || {}; } catch (e) {}
  const G = [...A.entries()].slice(0, 3000); let ok = 0, hata = 0, i = 0;
  const gonder = async ([konu, a]) => {
    const l = a.l.sort((x, y) => (1 - y.simdi / y.once) - (1 - x.simdi / x.once)), m = (ad[a.s] && ad[a.s].name) || a.s, bd = a.b.slice(2), x = l[0];
    const body = l.length === 1 ? (x.n ? x.n + ": " : "") + tl(x.once) + " → " + tl(x.simdi) + " (en düşük fiyat)" : l.length + " ürün en düşük fiyatına indi. En çok düşen: " + (x.n || "") + " " + tl(x.simdi);
    const msg = { message: { topic: konu, notification: { title: "Özel alarm: " + m + " " + bd + " beden", body: body.trim() },
      data: { s: a.s, b: a.b, k: a.k === "e" ? "erkek" : "kadin" },
      android: { collapse_key: konu }, apns: { headers: { "apns-collapse-id": konu } } } };
    try { const r = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify(msg) }); r.ok ? ok++ : hata++; }
    catch (e) { hata++; }
  };
  await Promise.all(Array.from({ length: 16 }, async () => { while (i < G.length) await gonder(G[i++]); }));
  console.log("özel alarm: " + ok + " gönderildi, " + hata + " hata (" + A.size + " konu)");
}
/* ---- Bildirim sunucusuna aktarma ---- */
const tekUygun = require("../tek-indirim").uygun;
const path = require("path"), ROOT = process.env.DIPBU_KOK || path.join(__dirname, "..", "..");
const TAZE_MS = 14 * 3600e3, an = v => Date.parse(String(v || "") + ":00+03:00") || 0;   // "2026-12-21T10:01" (İstanbul)
const pencere = (dosya, w) => { try { new Function("window", "document", "location", fs.readFileSync(dosya, "utf8"))(w, { querySelectorAll: () => [] }, { origin: "" }); } catch (e) {} return w; };
// İzlenen ürünlerin katalogdaki (stoktaki) son fiyatı. Katalogda olmayan ürün hiç yazılmaz: sunucu onunla bildirim göndermez
function katalogFiyat(izle, dir, kat, gorsel, izinli, tek) {   // tek: sepet indirimini yalnız bir ürüne yapan mağazanın indirimli ürünü [mağaza, etiket fiyatı] (tools/tek-indirim.js)
    // gorsel verilirse fotoğraf adresi de yazılır (yalnız fotoğraf izni olan mağazalar: IMG_OK); kat verilirse ürünün kategorisi de yazılır (bildirime dokununca katalog ürünü açılabilsin)
  const ist = new Set(izle), out = {}; if (!ist.size) return out;
  let l = []; try { l = fs.readdirSync(dir); } catch (e) { return out; }
  for (const f of l) {
    if (!/\.js$/.test(f) || /^(ek|renk)-|^(index|suzgec)/.test(f)) continue;
    const w = pencere(path.join(dir, f), {});   // gizli.js: daha ucuzu başka mağazada olan ürün listelenmez ama favorideyse bildirimi sürer
    for (const [ad, d] of Object.entries(w.KATALOG || w.KATGIZLI || {})) {
      if (!d || !d.r || Date.now() - an(d.at) > TAZE_MS) continue;   // bu okumada okunamamış mağaza: fiyatı doğrulanamaz
      for (const a of d.r) { const p = pidOf(d.ub + a[3]); if (ist.has(p) && a[1] > 0) { out[p] = a[1]; if (tek) { const s = ad.split("|")[0]; if (tekUygun({ s, f: a[1], et: a[12] })) tek[p] = [s, a[12]]; } if (kat) kat[p] = ad.split("|")[1]; if (gorsel && a[4] && (izinli || {})[ad.split("|")[0]]) gorsel[p] = (/^https:/i.test(a[4]) ? "" : d.ib || "") + a[4]; } }
    }
  }
  return out;
}
/* Haftalık özet: son 7 günde düşüp ölçtüğümüz en düşük fiyatta olan ürünler. Bildirim uygulamada "Dipbu onaylı" ve "Bu hafta düşenler" listesini açar
   (en az 14 gündür ölçülen ürün). Satır: [mağaza, marka, kategori, cinsiyet harfleri] (yer numarasıyla). */
function haftaDip() {
  const w = {}; pencere(path.join(ROOT, "data", "campaigns.js"), w); pencere(path.join(ROOT, "data", "products.js"), w);
  const B = w.BRANDS || {}, S = w.PRODUCT_SEEN || {}, yer = () => { const m = new Map(); return { l: m, no: v => { if (!m.has(v)) m.set(v, m.size); return m.get(v); } }; }, s = yer(), b = yer(), p = yer(), l = [];
  for (const x of w.DEALS || []) {
    if (!B[x.s] || !(x.dip > 0) || !(x.tk >= 14) || !(x.now <= x.dip) || !(x.dd >= 0 && x.dd <= 7) || Date.now() - an(S[x.s]) > TAZE_MS) continue;
    l.push([s.no(x.s), b.no(x.b), p.no(x.p), (x.g || []).map(g => ({ kadin: "k", erkek: "e", cocuk: "c" })[g] || "").join("")]);
  }
  const ad = {}, pad = {}; for (const k of s.l.keys()) ad[k] = B[k].name; for (const x of w.PRODUCTS || []) if (p.l.has(x.k)) pad[x.k] = x.name;
  return { s: [...s.l.keys()], b: [...b.l.keys()], p: [...p.l.keys()], ad, pad, l };
}
// İstek imzası: iki tarafta da olan Firebase anahtarından türetilir (api/bildirim.js beslemeImza ile AYNI)
function imza(yontem, govde) {
  const z = String(Date.now()), k = crypto.createHash("sha256").update("dipbu-besleme|" + SA.private_key).digest("hex");
  return z + "." + crypto.createHmac("sha256", k).update(z + "\n" + yontem + "\n" + govde).digest("hex");
}
async function sunucu(yontem, govde) {
  let son;
  for (let d = 0; d < 3; d++) {
    if (d) await new Promise(r => setTimeout(r, +(process.env.BILDIRIM_BEKLE || 4000) * d));
    try {
      const r = await fetch(API, { method: yontem, headers: { "Content-Type": "application/json", "x-dipbu-besleme": imza(yontem, govde || "") }, body: govde, signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r.json();
      son = new Error("HTTP " + r.status); if (r.status < 500 && r.status !== 429) break;
    } catch (e) { son = e; }
  }
  throw son;
}
async function aktar(o, liste) {
  const { izlenen } = await sunucu("GET");
  const alarm = [...alarmGruplari(o.d || []).entries()].slice(0, 3000).map(([konu, a]) => { const l = a.l.slice().sort((x, y) => (1 - y.simdi / y.once) - (1 - x.simdi / x.once));
    return { konu, s: a.s, b: a.b, k: a.k, cok: l.length > 300, l: l.slice(0, 300).map(x => ({ p: pidOf(x.u), n: x.n, once: x.once, simdi: x.simdi })) }; });
  const dusen = liste.map(x => ({ p: pidOf(x.u), u: x.u, s: x.s, n: x.n, once: x.once, simdi: x.simdi })), dip = haftaDip();
  const C = pencere(path.join(ROOT, "data", "campaigns.js"), {}), B = C.BRANDS || {}; alarm.forEach(a => { a.ad = (B[a.s] && B[a.s].name) || a.s; });
  const kat = {}, gorsel = {}, tek = {}, fiyat = katalogFiyat([].concat(izlenen || [], dusen.map(x => x.p), ...alarm.map(a => a.l.map(x => x.p))), path.join(ROOT, "data", "katalog"), kat, gorsel, C.IMG_OK, tek);
  dusen.forEach(x => { if (kat[x.p]) x.kt = kat[x.p]; });
  const r = await sunucu("POST", JSON.stringify({ at: Date.parse(o.at) || Date.now(), fiyat, gorsel, tek, dusen, alarm, dip }));
  console.log("bildirim sunucusu: " + dusen.length + " düşüş, " + alarm.length + " özel alarm konusu, izlenen " + (izlenen || []).length + " ürün (" + Object.keys(fiyat).length + " fiyat doğrulandı), bu hafta dip " + dip.l.length + " → kuyrukta " + r.kuyruk + ", izlenen kombin " + r.kombin + (r.sessiz ? " (sessiz saat: bitince gönderilecek)" : ""));
}
async function sessizSaat() {
  try { return (await import("../../api/bildirim-ayar.js")).sessizMi(Date.now()); } catch (e) { return false; }
}
if (process.env.ALARM_DENEME) { module.exports = { alarmKonu, alarmGruplari, pidOf, katalogFiyat, haftaDip, imza, aktar }; return; }

(async () => {
  if (process.env.TEST_TOPIC) return deneme();
  let o, d; try { o = JSON.parse(fs.readFileSync(FILE, "utf8")); d = o.d || []; } catch (e) { console.log("bildirim: düşen ürün dosyası yok, atlandı"); return; }
  const liste = d.filter(x => x.u && x.once > x.simdi && (1 - x.simdi / x.once) * 100 >= MIN_PCT)
    .sort((a, b) => (1 - b.simdi / b.once) - (1 - a.simdi / a.once)).slice(0, MAX);
  if (!SA || !SA.private_key || !SA.project_id) { console.log("bildirim: FCM_SERVICE_ACCOUNT tanımlı değil; " + liste.length + " düşüş için bildirim gönderilmedi"); return; }
  try { await aktar(o, liste); return; } catch (e) { console.log("bildirim sunucusuna aktarılamadı (" + ((e && e.message) || e) + ")"); }
  if (await sessizSaat()) { console.log("bildirim: sessiz saat, eski yoldan gönderilmedi"); return; }
  if (!liste.length && !alarmGruplari(d).size) { console.log("bildirim: gönderilecek düşüş yok"); return; }
  const tk = await token(), url = FCM + "/v1/projects/" + SA.project_id + "/messages:send";
  let ok = 0, hata = 0, i = 0;
  const gonder = async x => {
    const id = pidOf(x.u), pct = Math.round((1 - x.simdi / x.once) * 100);
    const msg = { message: { topic: "u_" + id,
      notification: { title: "Favorindeki ürünün fiyatı düştü", body: (x.n ? x.n + ": " : "") + tl(x.once) + " → " + tl(x.simdi) + " (%" + pct + ")" },
      data: { p: id, u: x.u, s: x.s },
      android: { collapse_key: "u_" + id }, apns: { headers: { "apns-collapse-id": "u_" + id } } } };
    try { const r = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify(msg) }); r.ok ? ok++ : hata++; }
    catch (e) { hata++; }
  };
  await Promise.all(Array.from({ length: 16 }, async () => { while (i < liste.length) await gonder(liste[i++]); }));
  console.log("bildirim: " + ok + " gönderildi, " + hata + " hata (" + liste.length + " düşüş)");
  await alarmlar(d, tk, url).catch(e => console.error("özel alarm hatası:", e.message));
})().catch(e => { console.error("bildirim hatası:", e.message); });   // bildirim hatası ürün yenilemeyi durdurmaz
