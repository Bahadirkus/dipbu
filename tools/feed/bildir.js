#!/usr/bin/env node
/* Dipbu favori bildirimi: fiyatı düşen ürün için telefona bildirim (Firebase Cloud Messaging).
   Nasıl çalışır, neyi TUTMAZ:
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
   Konu adı uygulamadaki alarmKonu ile AYNI kurulmalı (assets/app.js). Gece (00-08) bildirimleri sessiz teslim edilir. */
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
  const saat = new Date(Date.now() + 3 * 3600e3).getUTCHours(), sessiz = saat < 8;
  const G = [...A.entries()].slice(0, 3000); let ok = 0, hata = 0, i = 0;
  const gonder = async ([konu, a]) => {
    const l = a.l.sort((x, y) => (1 - y.simdi / y.once) - (1 - x.simdi / x.once)), m = (ad[a.s] && ad[a.s].name) || a.s, bd = a.b.slice(2), x = l[0];
    const body = l.length === 1 ? (x.n ? x.n + ": " : "") + tl(x.once) + " → " + tl(x.simdi) + " (en düşük fiyat)" : l.length + " ürün en düşük fiyatına indi. En çok düşen: " + (x.n || "") + " " + tl(x.simdi);
    const msg = { message: { topic: konu, notification: { title: "Özel alarm: " + m + " " + bd + " beden", body: body.trim() },
      data: { s: a.s, b: a.b, k: a.k === "e" ? "erkek" : "kadin" },
      android: { collapse_key: konu }, apns: Object.assign({ headers: { "apns-collapse-id": konu } }, sessiz ? { payload: { aps: { "interruption-level": "passive" } } } : {}) } };
    try { const r = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify(msg) }); r.ok ? ok++ : hata++; }
    catch (e) { hata++; }
  };
  await Promise.all(Array.from({ length: 16 }, async () => { while (i < G.length) await gonder(G[i++]); }));
  console.log("özel alarm: " + ok + " gönderildi, " + hata + " hata (" + A.size + " konu)");
}
if (process.env.ALARM_DENEME) { module.exports = { alarmKonu, alarmGruplari }; return; }

(async () => {
  if (process.env.TEST_TOPIC) return deneme();
  let d; try { d = JSON.parse(fs.readFileSync(FILE, "utf8")).d || []; } catch (e) { console.log("bildirim: düşen ürün dosyası yok, atlandı"); return; }
  const liste = d.filter(x => x.u && x.once > x.simdi && (1 - x.simdi / x.once) * 100 >= MIN_PCT)
    .sort((a, b) => (1 - b.simdi / b.once) - (1 - a.simdi / a.once)).slice(0, MAX);
  if (!SA || !SA.private_key || !SA.project_id) { console.log("bildirim: FCM_SERVICE_ACCOUNT tanımlı değil; " + liste.length + " düşüş için bildirim gönderilmedi"); return; }
  if (!liste.length && !alarmGruplari(d).size) { console.log("bildirim: gönderilecek düşüş yok"); return; }
  const tk = await token(), url = FCM + "/v1/projects/" + SA.project_id + "/messages:send";
  let ok = 0, hata = 0, i = 0;
  const gonder = async x => {
    const id = pidOf(x.u), pct = Math.round((1 - x.simdi / x.once) * 100);
    const msg = { message: { topic: "u_" + id,
      notification: { title: "Favorindeki ürün ucuzladı", body: (x.n ? x.n + ": " : "") + tl(x.once) + " → " + tl(x.simdi) + " (%" + pct + ")" },
      data: { p: id, u: x.u, s: x.s },
      android: { collapse_key: "u_" + id }, apns: { headers: { "apns-collapse-id": "u_" + id } } } };
    try { const r = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify(msg) }); r.ok ? ok++ : hata++; }
    catch (e) { hata++; }
  };
  await Promise.all(Array.from({ length: 16 }, async () => { while (i < liste.length) await gonder(liste[i++]); }));
  console.log("bildirim: " + ok + " gönderildi, " + hata + " hata (" + liste.length + " düşüş)");
  await alarmlar(d, tk, url).catch(e => console.error("özel alarm hatası:", e.message));
})().catch(e => { console.error("bildirim hatası:", e.message); });   // bildirim hatası ürün yenilemeyi durdurmaz
