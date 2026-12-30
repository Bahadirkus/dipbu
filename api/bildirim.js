/* Dipbu bildirimleri: fiyat alarmları (favori ürün, favori kombin, özel alarm), kampanya bildirimleri ve "Bildirimler" listesi.
   Sınırlar ve saatler: api/bildirim-ayar.js (tek yer).

   Nasıl gider (iOS ve Android aynı, Firebase Cloud Messaging):
     - Favori ürün ve özel alarm KONUYA gider (u_<ürün>, a_<mağaza>_<beden>_<k|e>); aboneliği telefon yapar. "Kim hangi ürünü
       favoriledi" kaydı burada tutulmaz.
     - Favori kombin ve kampanya CİHAZA gider: kombinin kayıt anındaki toplamı kişiye özeldir, kampanyada kişi başı sınır vardır.
       Bunun için cihazın bildirim adresi (FCM belirteci) ve iki izin (fiyat, kampanya) tutulur; ikisi de kapanınca silinir.

   Fiyat nereden: ürün yenileme (feed.yml → tools/feed/bildir.js) günde dört kez izlenen ürünlerin son fiyatını buraya bırakır
   (/bildirim/besleme). Bildirim gönderim anında bu son veriden doğrulanır; veride olmayan (stokta yok ya da mağazası okunamamış)
   ya da eskimiş ürünle hiçbir fiyat bildirimi gitmez.

   Güvenlik anahtarı ("hedef" ayarı, yönetim sayfası): "deneme" iken kombin, kampanya ve özet yalnızca test hesabının
   (INCELEME_EPOSTA) cihazlarına gider. Yeni kurulumda deneme'dir; "herkes" yönetim sayfasından açılır. Favori ürün ve özel alarm
   bu anahtardan etkilenmez (zaten yayındaydı).

   Tek Durable Object ("merkez", SQLite) + kendi alarmı: sıradaki işin saatinde uyanır. Worker'ın yarım saatlik zamanlanmış işi yedektir.

   Uç noktalar (JSON):
     PUT  /bildirim/kayit     { token, platform, fiyat, kampanya, onay?, cins?, ilgi?, kombinler? }   cihaz kaydı; iki izin de kapalıysa siler
     POST /bildirim/liste     { konular: [[konu, t], …] }     son 30 günün bildirimleri ve okunma anı (konular saklanmaz)
     POST /bildirim/okundu    { t }
     GET/POST /bildirim/besleme                               ürün yenileme (imzalı; aşağıda beslemeImza)
     GET  /bildirim/gorsel/<kimlik>.jpg                       yönetimde kampanyaya eklenen görsel (telefon indirir)
     /bildirim/yonetim/…                                      yönetim sayfası (x-dipbu-yonetim)

   Görsel: fiyat bildiriminde ürünün (kombinde en çok ucuzlayan parçanın) mağazadaki fotoğrafı, kampanyada yönetimde yüklenen görsel.
   İletide yalnız adresi gider, telefon indirir: Android'de Firebase'in kendisi, iPhone'da uygulamanın eki (mobile/ios/App/Bildirim).
   İnmezse ya da paket eskiyse bildirim yazıyla gelir. */
import { DurableObject } from "cloudflare:workers";
import { sinirda, AYAR, trGun, trHafta, trHaftaGunu, trAn, trSaat, sessizMi, etkinAn } from "./bildirim-ayar.js";
import { kimlikBul } from "./hak.js";
import { yonetimRet } from "./yonetim.js";

const GUN = 864e5, DK = 60e3;
const PARTI = 300;               // bir uyanışta en çok bu kadar gönderim; kalan hemen sonraki uyanışta
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s))));
const kisa = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const tl = v => (Math.round(v * 100) / 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL";
export const saOku = env => { try { const s = JSON.parse(env.FCM_SERVICE_ACCOUNT || ""); return s && s.private_key && s.project_id && s.client_email ? s : null; } catch (e) { return null; } };
export const bildirimNesne = env => env.BILDIRIM ? env.BILDIRIM.get(env.BILDIRIM.idFromName("merkez")) : null;

// Uygulamadaki pidOf ile AYNI (assets/app.js, tools/feed/bildir.js): ürün adresinden kısa kimlik
export function pidOf(u) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < u.length; i++) { const c = u.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/* Kayıtlı kombin → izlenecek hâli { id, t, at, taban, p: [pid…], pf: [fiyat…] }. Bir parçanın bile adresi ya da kayıt anındaki fiyatı yoksa
   toplam bilinmez: o kombin izlenmez (doğrulanamayan bildirim gönderilmez). */
export function kombinOzet(k) {
  if (!k || !k.id || !Array.isArray(k.slotlar) || !k.slotlar.length || k.slotlar.length > 20) return null;
  let taban = 0; const p = [], pf = [];
  for (const s of k.slotlar) { const f = +(s && s.f); if (!s || typeof s.u !== "string" || !/^https:\/\//.test(s.u) || !(f > 0) || f > 1e7) return null; taban += f; p.push(pidOf(s.u)); pf.push(f); }
  return { id: String(k.id).slice(0, 60), t: kisa(k.t, 60) || "Kombinin", at: +k.at || 0, taban: Math.round(taban * 100) / 100, p, pf };
}
/* Mağaza sepet indirimini yalnız bir ürüne yapıyorsa (data/campaigns.js TEK_INDIRIM, veriyi tools/feed/bildir.js yazar) aynı mağazadan böyle iki ürün etiket fiyatıyla
   sayılır: toplama eklenecek fark. Uygulamadaki kural: assets/app.js tekIndirim. Taban kayıttaki fiyatlardır; yalnız bildirim eksik gider, düşük tutar yazılmaz. */
export function tekFark(p, F, TEK) {
  const m = {}; for (const x of new Set(p)) { const t = TEK.get(x); if (t) (m[t[0]] = m[t[0]] || []).push(t[1] - F.get(x)); }
  return Object.values(m).filter(l => l.length > 1).flat().reduce((a, b) => a + b, 0);
}
/* Açılacak sayfa: yalnızca Dipbu'nun kendi sayfaları. "https://dipbu.app/marka/koton" ya da "/marka/koton" → "#/marka/koton" */
export function yolTemiz(v) {
  let s = String(v || "").trim().replace(/^https:\/\/(www\.)?dipbu\.app/i, ""); if (!s) s = "/";
  if (s.startsWith("#")) s = s.slice(1);
  return /^\/(?!\/)[A-Za-z0-9\-_.~%/?=&:+,*'()ğüşıöçĞÜŞİÖÇ]*$/.test(s) && s.length <= 300 ? "#" + s : "";
}

/* ---- FCM (HTTP v1): hizmet hesabıyla kısa ömürlü erişim anahtarı ---- */
let ERISIM = null;
const b64u = v => { const a = typeof v === "string" ? new TextEncoder().encode(v) : new Uint8Array(v); let s = ""; for (const c of a) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
async function erisim(env) {
  const S = saOku(env); if (!S) throw new Error("FCM_SERVICE_ACCOUNT yok");
  if (ERISIM && ERISIM.h === S.client_email && ERISIM.bitis > Date.now()) return ERISIM.t;
  const pem = S.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""), der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const g = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64u(JSON.stringify({ iss: S.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3000 }));
  const jwt = g + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(g)));
  const r = await fetch(env.FCM_OAUTH || "https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwt });
  if (!r.ok) throw new Error("FCM erişim anahtarı: HTTP " + r.status);
  ERISIM = { h: S.client_email, t: (await r.json()).access_token, bitis: Date.now() + 45 * DK };
  return ERISIM.t;
}
// Tek ileti. Döner: "ok" · "gecersiz" (cihaz bildirimi kapatmış ya da uygulamayı silmiş: adres silinir) · "hata"
// yokla: Firebase adresi yalnızca denetler, telefona hiçbir şey gitmez (validate_only)
async function fcm(env, tk, ileti, yokla) {
  try {
    const r = await fetch((env.FCM_BASE || "https://fcm.googleapis.com") + "/v1/projects/" + saOku(env).project_id + "/messages:send", { method: "POST", headers: { authorization: "Bearer " + tk, "content-type": "application/json" }, body: JSON.stringify(yokla ? { validate_only: true, message: ileti } : { message: ileti }) });
    if (r.ok) { await r.text(); return "ok"; }
    const t = await r.text(); if (r.status === 401) ERISIM = null;
    if (yokla) return r.status === 404 && /UNREGISTERED/.test(t) ? "gecersiz" : "hata";   // kuşkuluda kayıt silinmez
    return ileti.token && (r.status === 404 || /UNREGISTERED|registration token/i.test(t)) ? "gecersiz" : "hata";
  } catch (e) { return "hata"; }
}
const metinli = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)]));
/* Bildirimde görünecek fotoğraf adresi. Android 1 MB'tan büyüğünü göstermez, bazı mağazaların asıl fotoğrafı 3 MB: küçük boyu
   verdiği denenmiş adreslerde küçüğü istenir (assets/app.js kucukGorsel ile aynı mağazalar). */
export function gorselAdres(u) {
  try {
    const a = new URL(String(u || "")); if (a.protocol !== "https:" || a.href.length > 600) return "";
    if (/\.mncdn\.com$/.test(a.host)) return a.origin + "/mnresize/600/780" + a.pathname.replace(/^\/mnresize\/[^/]+\/[^/]+\//, "/") + a.search;
    if (a.host === "cdn.shopify.com") a.searchParams.set("width", "600");
    if (a.host === "images.puma.com") a.pathname = a.pathname.replace(/\/w\/\d+\/h\/\d+\//, "/w/600/h/600/");
    return a.href;
  } catch (e) { return ""; }
}
const GORSEL_YOL = "https://dipbu.app/api/bildirim/gorsel/", GORSEL_EN_COK = 6e5, GORSEL_GUN = 100;   // kampanya en çok 60 gün sonraya kurulur, listede 30 gün durur
// iOS ve Android'e aynı içerik; aynı kümedeki (ds) yeni bildirim telefonda eskisinin yerine geçer. veri.g: görsel adresi (varsa)
const iletiKur = (hedef, b, m, veri, ds) => Object.assign({}, hedef, { notification: { title: b, body: m }, data: metinli(veri),
  android: Object.assign({ collapse_key: ds.slice(0, 60) }, veri.g ? { notification: { image: veri.g } } : {}),
  apns: Object.assign({ headers: { "apns-collapse-id": ds.slice(0, 60) } }, veri.g ? { payload: { aps: { "mutable-content": 1 } } } : {}) });
async function paralel(l, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) await fn(l[i++]); })); }

export class Bildirim extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const q = s => ctx.storage.sql.exec(s);
    q("CREATE TABLE IF NOT EXISTS cihaz (cihaz TEXT PRIMARY KEY, kim TEXT NOT NULL, token TEXT NOT NULL, platform TEXT, fiyat INTEGER NOT NULL DEFAULT 0, kampanya INTEGER NOT NULL DEFAULT 0, t INTEGER)");
    q("CREATE INDEX IF NOT EXISTS cihaz_kim ON cihaz (kim)");
    // kisi: okunma anı, test hesabı mı, fiyat alarmını kapattığı an; cins ve ilgi yalnızca kampanya izni açıkken
    q("CREATE TABLE IF NOT EXISTS kisi (kim TEXT PRIMARY KEY, okundu INTEGER NOT NULL DEFAULT 0, deneme INTEGER NOT NULL DEFAULT 0, fiyat_kapali INTEGER, cins TEXT, ilgi TEXT)");
    q("CREATE TABLE IF NOT EXISTS kombin (kim TEXT NOT NULL, id TEXT NOT NULL, ad TEXT, taban REAL NOT NULL, p TEXT NOT NULL, at INTEGER, son REAL, PRIMARY KEY (kim, id))");
    q("CREATE TABLE IF NOT EXISTS fiyat (pid TEXT PRIMARY KEY, f REAL NOT NULL)");
    // kuyruk: gönderilmeyi bekleyen konu bildirimleri (konu başına bir satır; gidince ya da geçersizleşince silinir)
    q("CREATE TABLE IF NOT EXISTS kuyruk (konu TEXT PRIMARY KEY, tur TEXT NOT NULL, veri TEXT NOT NULL, zaman INTEGER NOT NULL, dene INTEGER NOT NULL DEFAULT 0)");
    // gonderi: gönderilen her bildirim. Konu bildiriminde kim boştur; kişiye gidende konu boştur
    q("CREATE TABLE IF NOT EXISTS gonderi (id INTEGER PRIMARY KEY AUTOINCREMENT, tur TEXT NOT NULL, kim TEXT, konu TEXT, anahtar TEXT, gun TEXT NOT NULL, t INTEGER NOT NULL, baslik TEXT, metin TEXT, veri TEXT)");
    q("CREATE INDEX IF NOT EXISTS gonderi_kim ON gonderi (kim, t)"); q("CREATE INDEX IF NOT EXISTS gonderi_konu ON gonderi (konu, t)"); q("CREATE INDEX IF NOT EXISTS gonderi_t ON gonderi (t)");
    q("CREATE TABLE IF NOT EXISTS kampanya (id INTEGER PRIMARY KEY AUTOINCREMENT, baslik TEXT NOT NULL, metin TEXT NOT NULL, yol TEXT NOT NULL, hedef TEXT NOT NULL, zaman INTEGER NOT NULL, durum TEXT NOT NULL, olusturma INTEGER, bitis INTEGER, imlec TEXT, kisi INTEGER NOT NULL DEFAULT 0, cihaz INTEGER NOT NULL DEFAULT 0, sinir INTEGER NOT NULL DEFAULT 0, hata INTEGER NOT NULL DEFAULT 0, deneme INTEGER NOT NULL DEFAULT 0)");
    // haber: son bildirilen fiyat (konu ve ürün başına, bir gün durur): aynı düşüş ikinci okumada yeniden bildirilmesin
    q("CREATE TABLE IF NOT EXISTS haber (konu TEXT NOT NULL, p TEXT NOT NULL, f REAL NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (konu, p))");
    q("CREATE TABLE IF NOT EXISTS ayar (ad TEXT PRIMARY KEY, deger TEXT)");
    q("CREATE TABLE IF NOT EXISTS gorsel (id TEXT PRIMARY KEY, veri BLOB NOT NULL, t INTEGER NOT NULL)");   // kampanya görselleri
    // Sonradan eklenen sütunlar. fiyat.g: ürün fotoğrafı · kombin.pf: parçaların kayıt anındaki fiyatı (hangisi ucuzladı) · kampanya.g: görsel adresi
    // cihaz.onay: kampanya onayı "an|onay yazısının sürümü"; izin kapanınca boşalır, kayıt silinince gider
    for (const [tb, sutun] of [["fiyat", "g"], ["fiyat", "tek"], ["kombin", "pf"], ["kampanya", "g"], ["cihaz", "onay"]]) if (!q("PRAGMA table_info(" + tb + ")").toArray().some(r => r.name === sutun)) q("ALTER TABLE " + tb + " ADD COLUMN " + sutun + " TEXT");
  }
  _q(s, ...b) { return this.ctx.storage.sql.exec(s, ...b).toArray(); }
  _bir(s, ...b) { return this._q(s, ...b)[0] || null; }
  _ayar(ad) { const r = this._bir("SELECT deger FROM ayar WHERE ad = ?", ad); return r ? r.deger : ""; }
  _ayarYaz(ad, v) { this._q("INSERT OR REPLACE INTO ayar (ad, deger) VALUES (?, ?)", ad, String(v)); }
  _simdi() { return Date.now() + (this._kay || 0); }   // _kay: yalnızca sunucu testi (tools/bildirim-testi.mjs) saati kaydırır
  _herkes() { return this._ayar("hedef") === "herkes"; }
  _taze(t) { return t - (+this._ayar("fiyat_at") || 0) <= AYAR.FIYAT_TAZE_SAAT * 3600e3; }
  _kisi(kim) { this._q("INSERT OR IGNORE INTO kisi (kim) VALUES (?)", kim); }

  // --- Cihaz ve kişi kaydı ---
  async kaydet(o) {
    const t = this._simdi(), eski = this._bir("SELECT kim, kampanya, onay FROM cihaz WHERE cihaz = ?", o.cihaz);
    if (!o.token || (!o.fiyat && !o.kampanya)) this._q("DELETE FROM cihaz WHERE cihaz = ?", o.cihaz);
    else {
      this._q("DELETE FROM cihaz WHERE token = ? AND cihaz <> ?", o.token, o.cihaz);   // aynı telefon yeniden kurulmuş
      this._q("INSERT OR REPLACE INTO cihaz (cihaz, kim, token, platform, fiyat, kampanya, t, onay) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", o.cihaz, o.kim, o.token, o.platform, o.fiyat ? 1 : 0, o.kampanya ? 1 : 0, t,
        o.kampanya ? o.onay || (eski && eski.kim === o.kim && eski.kampanya ? eski.onay : null) : null);
    }
    this._kisi(o.kim);
    // Girişsiz cihaz üye olunca: girişsizken gelen bildirimleri hesabının listesine geçer; girişsiz kaydı kalmaz
    if (o.kim.startsWith("u:")) { this._q("UPDATE gonderi SET kim = ? WHERE kim = ?", o.kim, o.cihaz); this._kisiSil(o.cihaz); }
    if (o.deneme !== undefined) this._q("UPDATE kisi SET deneme = ? WHERE kim = ?", o.deneme ? 1 : 0, o.kim);
    if (Array.isArray(o.kombinler)) this._kombinYaz(o.kim, o.fiyat || o.kim.startsWith("u:") ? o.kombinler : []);
    if (o.kampanya) this._q("UPDATE kisi SET cins = ?, ilgi = ? WHERE kim = ?", o.cins || "", JSON.stringify(o.ilgi || {}), o.kim);
    this._izin(o.kim, t); if (eski && eski.kim !== o.kim) this._izin(eski.kim, t);
    return { fiyat: !!o.fiyat, kampanya: !!o.kampanya };
  }
  // Kişinin izinleri değişince: fiyat alarmı bütün cihazlarında kapalıysa kapandığı an yazılır; kampanya kapalıysa ilgi silinir
  _izin(kim, t) {
    const c = this._bir("SELECT COUNT(*) n, COALESCE(MAX(fiyat), 0) f, COALESCE(MAX(kampanya), 0) k FROM cihaz WHERE kim = ?", kim);
    if (c.f) this._q("UPDATE kisi SET fiyat_kapali = NULL WHERE kim = ?", kim);
    else if (c.n) this._q("UPDATE kisi SET fiyat_kapali = COALESCE(fiyat_kapali, ?) WHERE kim = ?", t, kim);
    if (!c.k) this._q("UPDATE kisi SET cins = NULL, ilgi = NULL WHERE kim = ?", kim);
  }
  // Fiyat alarmını uygulamadan kapatan kişi (cihaz satırı silinse de) kapalı sayılır
  fiyatKapat(kim) { this._kisi(kim); this._izin(kim, this._simdi()); if (!this._bir("SELECT 1 x FROM cihaz WHERE kim = ? AND fiyat = 1", kim)) this._q("UPDATE kisi SET fiyat_kapali = COALESCE(fiyat_kapali, ?) WHERE kim = ?", this._simdi(), kim); }
  _kombinYaz(kim, l) {
    const yeni = new Map(l.map(k => [k.id, k]));
    for (const e of this._q("SELECT id, taban, p, pf, at, ad FROM kombin WHERE kim = ?", kim)) {
      const y = yeni.get(e.id);
      if (!y) { this._q("DELETE FROM kombin WHERE kim = ? AND id = ?", kim, e.id); continue; }
      if (y.taban === e.taban && JSON.stringify(y.p) === e.p) { if (y.t !== e.ad || !e.pf) this._q("UPDATE kombin SET ad = ?, pf = ? WHERE kim = ? AND id = ?", y.t, JSON.stringify(y.pf), kim, e.id); yeni.delete(e.id); }
    }
    // Yeni ya da yeniden kaydedilmiş kombin: taban yeni kayıttaki toplam, bildirilmiş toplam sıfırlanır
    for (const k of yeni.values()) this._q("INSERT OR REPLACE INTO kombin (kim, id, ad, taban, p, pf, at, son) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)", kim, k.id, k.t, k.taban, JSON.stringify(k.p), JSON.stringify(k.pf), k.at);
  }
  // Üyenin eşitlenen kombinleri (uygulama ya da site fark etmez)
  uyeKombin(kim, kombinler, deneme) { this._kisi(kim); this._q("UPDATE kisi SET deneme = ? WHERE kim = ?", deneme ? 1 : 0, kim); this._kombinYaz(kim, kombinler); return true; }
  _kisiSil(kim) { this._q("DELETE FROM kombin WHERE kim = ?", kim); this._q("DELETE FROM kisi WHERE kim = ?", kim); this._q("DELETE FROM gonderi WHERE kim = ?", kim); }
  hesapSil(kim) { this._q("DELETE FROM cihaz WHERE kim = ?", kim); this._kisiSil(kim); return true; }
  cihazSil(cihaz) { this._q("DELETE FROM cihaz WHERE cihaz = ?", cihaz); this._kisiSil(cihaz); return true; }

  // --- Liste ---
  liste(kim, konular) {
    const t = this._simdi(), bas = t - AYAR.LISTE_GUN * GUN, k = this._bir("SELECT okundu, fiyat_kapali FROM kisi WHERE kim = ?", kim) || { okundu: 0, fiyat_kapali: null };
    const an = new Map(konular), out = this._q("SELECT id, tur, t, baslik, metin, veri FROM gonderi WHERE kim = ? AND t > ? ORDER BY t DESC LIMIT ?", kim, bas, AYAR.LISTE_EN_COK);
    if (an.size) for (const r of this._q("SELECT id, tur, konu, t, baslik, metin, veri FROM gonderi WHERE t > ? AND konu IN (SELECT value FROM json_each(?)) ORDER BY t DESC LIMIT 500", bas, JSON.stringify([...an.keys()])))
      if (r.t >= (an.get(r.konu) || 0) && !(k.fiyat_kapali && r.t > k.fiyat_kapali)) out.push(r);   // favoriye eklenmeden önceki düşüş listede yok
    out.sort((a, b) => b.t - a.t || b.id - a.id);
    return { okundu: k.okundu, l: out.slice(0, AYAR.LISTE_EN_COK).map(r => ({ id: r.id, tur: r.tur === "ozet" ? "kampanya" : r.tur, t: r.t, b: r.baslik, m: r.metin, v: JSON.parse(r.veri || "{}") })) };
  }
  okundu(kim, t) { this._kisi(kim); this._q("UPDATE kisi SET okundu = MAX(okundu, ?) WHERE kim = ?", Math.min(+t || 0, this._simdi()), kim); return true; }

  // --- Ürün yenilemeden gelen son veri ---
  izlenen() {
    const s = new Set();
    for (const r of this._q("SELECT p FROM kombin")) JSON.parse(r.p).forEach(p => s.add(p));
    for (const r of this._q("SELECT veri FROM kuyruk")) { const v = JSON.parse(r.veri); if (v.p) s.add(v.p); (v.l || []).forEach(x => s.add(x.p)); }
    return [...s];
  }
  /* o: { at, fiyat: {pid: fiyat}, gorsel: {pid: fotoğraf adresi}, tek: {pid: [mağaza, etiket fiyatı]}, dusen: [{ p, u, s, n, once, simdi }], alarm: [{ konu, s, ad, b, k, l: [{ p, n, once, simdi }], cok }], dip: {...} } */
  async besle(o) {
    const t = this._simdi();
    this.ctx.storage.transactionSync(() => {
      this._q("DELETE FROM fiyat");
      const G = o.gorsel || {}, K = o.tek || {}, l = Object.entries(o.fiyat || {}).map(([p, f]) => [p, f, gorselAdres(G[p]), Array.isArray(K[p]) && +K[p][1] > f ? JSON.stringify([String(K[p][0]), +K[p][1]]) : null]); for (let i = 0; i < l.length; i += 500) this._q("INSERT OR REPLACE INTO fiyat (pid, f, g, tek) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?)", JSON.stringify(l.slice(i, i + 500)));
      this._ayarYaz("fiyat_at", Math.min(+o.at || 0, t)); this._ayarYaz("dip", JSON.stringify(o.dip || {}));
      const ekle = (konu, tur, v) => {
        const e = this._bir("SELECT veri FROM kuyruk WHERE konu = ?", konu);
        // Aynı ürün gönderilmeyi beklerken yeniden düştü: ilk fiyat korunur ("1.000 → 700" yazılır, "800 → 700" değil)
        if (e && tur === "urun") { const x = JSON.parse(e.veri); if (x.once > v.once) v = Object.assign({}, v, { once: x.once }); }
        if (e && tur === "alarm") { const x = JSON.parse(e.veri), var_ = new Set(v.l.map(y => y.p)); v = Object.assign({}, v, { l: v.l.concat(x.l.filter(y => !var_.has(y.p))).slice(0, 300), cok: v.cok || x.cok }); }
        this._q("INSERT OR REPLACE INTO kuyruk (konu, tur, veri, zaman, dene) VALUES (?, ?, ?, ?, 0)", konu, tur, JSON.stringify(v), etkinAn(t));
      };
      for (const x of o.dusen || []) if (x.once > 0 && (1 - x.simdi / x.once) * 100 >= AYAR.URUN_YUZDE) ekle("u_" + x.p, "urun", x);
      for (const x of o.alarm || []) if (x.l && x.l.length) ekle(x.konu, "alarm", x);
      this._ayarYaz("kombin_an", etkinAn(t)); this._ayarYaz("kombin_imlec", ""); this._ayarYaz("kombin_dene", 0);
    });
    await this._kur();
    return { kuyruk: this._bir("SELECT COUNT(*) n FROM kuyruk").n, kombin: this._bir("SELECT COUNT(*) n FROM kombin").n, sessiz: sessizMi(t) };
  }
  _f(pid) { const r = this._bir("SELECT f FROM fiyat WHERE pid = ?", pid); return r ? r.f : 0; }
  _g(pid) { const r = this._bir("SELECT g FROM fiyat WHERE pid = ?", pid); return (r && r.g) || ""; }

  // --- Zamanlama ---
  async alarm() { try { await this.tik(); } catch (e) { console.error(JSON.stringify({ olay: "bildirim", hata: String((e && e.message) || e).slice(0, 200) })); await this._kur(5 * DK); } }
  async _kur(enAz) {
    const t = this._simdi(), l = [trAn(t, 4, trSaat(t) >= 4 ? 1 : 0)];   // eski kayıtların temizliği 04:00
    const is = z => { if (z) l.push(etkinAn(Math.max(z, t + (enAz || 200)))); };   // gönderim işi: sessiz saatte uyanmaz
    is((this._bir("SELECT MIN(zaman) z FROM kuyruk") || {}).z); is(+this._ayar("kombin_an"));
    is((this._bir("SELECT MIN(zaman) z FROM kampanya WHERE durum IN ('bekliyor', 'gidiyor')") || {}).z); is(this._ozetAn(t));
    if (saOku(this.env) && this._ayar("yokla_an")) l.push(t + Math.max(enAz || 0, 500));   // cihaz yoklaması yarım: sessiz saatte de sürer, telefona bir şey gitmez
    const an = Math.min(...l);
    await this.ctx.storage.setAlarm(an - (t - Date.now()));
    return an;
  }
  // Haftalık özetin sıradaki anı
  _ozetAn(t) {
    for (let g = 0; g < 8; g++) { const an = trAn(t, AYAR.VARSAYILAN_SAAT, g), gun = trGun(an);
      if (!AYAR.OZET_GUNLER.includes(trHaftaGunu(an)) || this._ayar("ozet_bitti") === gun) continue;
      if (an > t) return an; if (!sessizMi(t)) return t; }
    return t + 8 * GUN;
  }
  async tik() {
    if (this._calisiyor) return false; this._calisiyor = true;
    let kalan = 0;
    try {
      const t = this._simdi();
      if (this._ayar("temizlik") !== trGun(t)) { this._q("DELETE FROM gonderi WHERE t < ?", t - (AYAR.LISTE_GUN + 1) * GUN); this._q("DELETE FROM cihaz WHERE t < ?", t - 270 * GUN); this._q("DELETE FROM haber WHERE t < ?", t - AYAR.AYNI_SAAT * 3600e3); this._q("DELETE FROM gorsel WHERE t < ?", t - GORSEL_GUN * GUN); this._ayarYaz("temizlik", trGun(t)); this._ayarYaz("yokla_an", t); this._ayarYaz("yokla_imlec", ""); }
      if (!sessizMi(t) && saOku(this.env)) {
        const tk = await erisim(this.env);
        kalan += await this._kuyruk(t, tk); if (!kalan) kalan += await this._kombinler(t, tk);
        if (!kalan) kalan += await this._kampanyalar(t, tk); if (!kalan) kalan += await this._ozetler(t, tk);
      }
      if (!kalan) await this._yokla(t);
    } finally { this._calisiyor = false; }
    // Anahtar yoksa ya da FCM'e ulaşılamıyorsa sıkı döngüye girilmez
    await this._kur(!saOku(this.env) ? 30 * DK : kalan ? 500 : 0);
    return true;
  }
  // Silinen uygulamanın kaydı: günde bir, son 6 saatte açılmamış cihazların adresi Firebase'e sorulur; "artık yok" denen silinir
  async _yokla(t) {
    if (!this._ayar("yokla_an") || !saOku(this.env)) return;
    let tk; try { tk = await erisim(this.env); } catch (e) { this._ayarYaz("yokla_an", ""); return; }   // yarın yeniden
    const l = this._q("SELECT cihaz, kim, token FROM cihaz WHERE cihaz > ? AND t < ? ORDER BY cihaz LIMIT ?", this._ayar("yokla_imlec"), t - 6 * 3600e3, PARTI);
    await paralel(l, 6, async x => { if (await fcm(this.env, tk, { token: x.token }, true) === "gecersiz") { this._q("DELETE FROM cihaz WHERE cihaz = ? AND token = ?", x.cihaz, x.token); this._izin(x.kim, t); } });
    if (l.length < PARTI) this._ayarYaz("yokla_an", ""); else this._ayarYaz("yokla_imlec", l[l.length - 1].cihaz);
  }
  _gonderi(tur, t, o) { return this._bir("INSERT INTO gonderi (tur, kim, konu, anahtar, gun, t, baslik, metin, veri) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id", tur, o.kim || null, o.konu || null, o.anahtar || null, trGun(t), t, o.b, o.m, JSON.stringify(o.v || {})).id; }
  // Kişinin izinli cihazlarına gönder. Önce listeye yazılır (yarıda kesilirse ikinci kez gitmez), hiçbirine ulaşmazsa listeden silinir
  async _kisiye(tk, t, tur, izin, o, listeYeter) {
    const c = this._q("SELECT cihaz, token FROM cihaz WHERE kim = ? AND " + (izin === "fiyat" ? "fiyat" : "kampanya") + " = 1", o.kim);
    if (!c.length && !listeYeter) return { ok: 0, yok: true };
    const id = this._gonderi(tur, t, o); let ok = 0, hata = 0;
    await paralel(c, 6, async x => { const r = await fcm(this.env, tk, iletiKur({ token: x.token }, o.b, o.m, Object.assign({ n: id }, o.v), o.ds)); if (r === "ok") ok++; else if (r === "gecersiz") this._q("DELETE FROM cihaz WHERE cihaz = ? AND token = ?", x.cihaz, x.token); else hata++; });
    if (!ok && !listeYeter) this._q("DELETE FROM gonderi WHERE id = ?", id);
    return { ok, hata, id };
  }

  // --- Favori ürün ve özel alarm (konuya) ---
  async _kuyruk(t, tk) {
    if (!this._taze(t)) { this._q("DELETE FROM kuyruk WHERE zaman <= ?", t); return 0; }   // son veri eski: fiyat doğrulanamıyor
    const l = this._q("SELECT * FROM kuyruk WHERE zaman <= ? ORDER BY zaman LIMIT ?", t, PARTI); if (!l.length) return 0;
    await paralel(l, 12, async r => {
      const o = r.tur === "urun" ? this._urunMetin(JSON.parse(r.veri), r.konu, t) : this._alarmMetin(JSON.parse(r.veri), r.konu, t);
      if (!o) { this._q("DELETE FROM kuyruk WHERE konu = ?", r.konu); return; }   // stoktan çıktı, fiyat geri yükseldi ya da bu düşüş zaten bildirildi
      const id = this._gonderi(r.tur === "urun" ? "urun" : "alarm", t, Object.assign({ konu: r.konu }, o));
      if (await fcm(this.env, tk, iletiKur({ topic: r.konu }, o.b, o.m, Object.assign({ n: id }, o.v), r.konu)) === "ok") {
        for (const [p, f] of o.son) this._q("INSERT OR REPLACE INTO haber (konu, p, f, t) VALUES (?, ?, ?, ?)", r.konu, p, f, t);
        this._q("DELETE FROM kuyruk WHERE konu = ?", r.konu); return; }
      this._q("DELETE FROM gonderi WHERE id = ?", id);
      if (r.dene >= 2) this._q("DELETE FROM kuyruk WHERE konu = ?", r.konu); else this._q("UPDATE kuyruk SET dene = dene + 1, zaman = ? WHERE konu = ?", etkinAn(t + 5 * DK), r.konu);
    });
    return this._bir("SELECT COUNT(*) n FROM kuyruk WHERE zaman <= ?", t).n;
  }
  // Bu konuda bu ürün için son bir günde bildirilen fiyat (yoksa sonsuz)
  _haber(konu, p, t) { const r = this._bir("SELECT f FROM haber WHERE konu = ? AND p = ? AND t > ?", konu, p, t - AYAR.AYNI_SAAT * 3600e3); return r ? r.f : Infinity; }
  _urunMetin(x, konu, t) {
    const f = this._f(x.p), pct = f > 0 ? (1 - f / x.once) * 100 : 0; if (!(pct >= AYAR.URUN_YUZDE) || f > this._haber(konu, x.p, t) * (1 - AYAR.URUN_YUZDE / 100)) return null;
    return { son: [[x.p, f]], b: "Favorindeki ürünün fiyatı düştü", m: (x.n ? x.n + ": " : "") + tl(x.once) + " → " + tl(f) + " (%" + Math.round(pct) + ")", v: { p: x.p, u: x.u, s: x.s, kt: x.kt, f, g: this._g(x.p) } };   // f: bildirimde yazan fiyat; uygulama açıldığında yükselmişse söyler
  }
  _alarmMetin(a, konu, t) {
    const l = a.l.map(x => Object.assign({}, x, { f: this._f(x.p) })).filter(x => x.f > 0 && x.f <= x.simdi && x.f < this._haber(konu, x.p, t)).sort((x, y) => (1 - y.f / y.once) - (1 - x.f / x.once)); if (!l.length) return null;
    const x = l[0], m = l.length === 1 ? (x.n ? x.n + ": " : "") + tl(x.once) + " → " + tl(x.f) + " (en düşük fiyat)" : l.length + (a.cok ? "+" : "") + " ürün en düşük fiyatına indi. En çok düşen: " + (x.n ? x.n + " " : "") + tl(x.f);
    return { son: l.map(y => [y.p, y.f]), b: "Özel alarm: " + a.ad + " " + String(a.b).slice(2) + " beden", m, v: { s: a.s, b: a.b, k: a.k === "e" ? "erkek" : "kadin", g: this._g(x.p) } };
  }

  // --- Favori kombin (cihaza) ---
  async _kombinler(t, tk) {
    const an = +this._ayar("kombin_an"); if (!an || an > t) return 0;
    if (!this._taze(t)) { this._ayarYaz("kombin_an", 0); return 0; }
    const herkes = this._herkes(), F = new Map(this._q("SELECT pid, f FROM fiyat").map(r => [r.pid, r.f])), TEK = new Map(this._q("SELECT pid, tek FROM fiyat WHERE tek IS NOT NULL").map(r => [r.pid, JSON.parse(r.tek)])), [k0, i0] = (this._ayar("kombin_imlec") || "\n").split("\n");
    const l = this._q("SELECT k.*, s.deneme, s.fiyat_kapali FROM kombin k LEFT JOIN kisi s ON s.kim = k.kim WHERE (k.kim, k.id) > (?, ?) ORDER BY k.kim, k.id LIMIT 3000", k0, i0 || "");
    let gonderim = 0, hata = 0, son = null, bitti = l.length < 3000;
    for (const r of l) {
      if (gonderim >= PARTI) { bitti = false; break; }
      son = r; if ((!herkes && !r.deneme) || r.fiyat_kapali) continue;
      let top = 0, tam = true; for (const p of JSON.parse(r.p)) { const f = F.get(p); if (!(f > 0)) { tam = false; break; } top += f; }
      if (tam) top += tekFark(JSON.parse(r.p), F, TEK);
      if (!tam) continue;                                          // bir parça stokta değil ya da fiyatı doğrulanamıyor
      top = Math.round(top * 100) / 100;
      const dustu = (taban, yeni) => taban - yeni >= AYAR.KOMBIN_TL && (taban - yeni) / taban * 100 >= AYAR.KOMBIN_YUZDE;
      if (!dustu(r.taban, top)) { if (r.son != null) this._q("UPDATE kombin SET son = NULL WHERE kim = ? AND id = ?", r.kim, r.id); continue; }   // fiyat geri çıktı: sonraki düşüş yeniden haber
      if (r.son != null && !dustu(r.son, top)) continue;           // bu düşüş zaten bildirildi; ancak yine belirgin düşerse
      if (this._bir("SELECT COUNT(*) n FROM gonderi WHERE kim = ? AND tur = 'kombin' AND anahtar = ? AND gun = ?", r.kim, r.id, trGun(t)).n >= AYAR.KOMBIN_GUN) continue;
      const webUye = r.kim.startsWith("u:") && !this._bir("SELECT 1 x FROM cihaz WHERE kim = ?", r.kim);   // yalnızca siteyi kullanan üye: anlık bildirim yok, listede görür
      const x = await this._kisiye(tk, t, "kombin", "fiyat", { kim: r.kim, anahtar: r.id, b: "Favorindeki kombinin fiyatı düştü", m: r.ad + ": " + tl(r.taban) + " → " + tl(top) + " (%" + Math.round((1 - top / r.taban) * 100) + ")", v: { kb: r.id, g: this._kombinGorsel(r, F) }, ds: "k_" + r.id }, webUye);
      if (x.yok) continue; gonderim++;
      if (x.ok || webUye) this._q("UPDATE kombin SET son = ? WHERE kim = ? AND id = ?", top, r.kim, r.id); else if (x.hata) hata++;
    }
    if (!bitti) { this._ayarYaz("kombin_imlec", son.kim + "\n" + son.id); return 1; }
    const d = +this._ayar("kombin_dene") || 0; this._ayarYaz("kombin_imlec", "");
    if (hata && d < 2) { this._ayarYaz("kombin_dene", d + 1); this._ayarYaz("kombin_an", etkinAn(t + 10 * DK)); } else this._ayarYaz("kombin_an", 0);
    return 0;
  }

  // En çok ucuzlayan parçanın fotoğrafı; parçaların kayıt fiyatı bilinmiyorsa (eski kayıt) ya da fotoğrafı yoksa boş
  _kombinGorsel(r, F) {
    const p = JSON.parse(r.p), pf = JSON.parse(r.pf || "[]"); let en = 0, g = "";
    p.forEach((x, i) => { const d = (pf[i] || 0) - F.get(x); if (d >= 1 && d > en) { en = d; g = this._g(x); } });
    return g;
  }

  // --- Kampanya ---
  // Yönetimde seçilen görsel (tarayıcı küçültüp JPEG yapar). Döner: telefonun indireceği adres
  gorselYaz(veri) { const id = hex(crypto.getRandomValues(new Uint8Array(12))); this._q("INSERT INTO gorsel (id, veri, t) VALUES (?, ?, ?)", id, veri, this._simdi()); return { g: GORSEL_YOL + id + ".jpg" }; }
  gorselOku(id) { const r = this._bir("SELECT veri FROM gorsel WHERE id = ?", id); return r ? r.veri : null; }
  // Kişi başı sınır: o gün ve son 7 günde giden kampanya + özet (test gönderimi sayılmaz)
  _sinirda(kim, t) {
    if (!AYAR.KAMPANYA_GUN && !AYAR.KAMPANYA_HAFTA) return false;
    const r = this._bir("SELECT COALESCE(SUM(gun = ?), 0) g, COUNT(*) h FROM gonderi WHERE kim = ? AND tur IN ('kampanya', 'ozet') AND t > ?", trGun(t), kim, t - 7 * GUN);
    return sinirda(r.g, r.h);
  }
  _hedefSql(h, herkes) {
    let w = "c.kampanya = 1"; const b = [];
    if (!herkes) w += " AND s.deneme = 1";
    if (h.tur === "cins") { w += " AND s.cins = ?"; b.push(h.v); }
    if (h.tur === "magaza") { w += " AND EXISTS (SELECT 1 FROM json_each(s.ilgi, '$.mag') j WHERE j.value = ?)"; b.push(h.v); }
    return { s: "FROM cihaz c JOIN kisi s ON s.kim = c.kim WHERE " + w, b };
  }
  hedefSay(h, zaman) {
    const t = etkinAn(Math.max(zaman || 0, this._simdi())), say = herkes => { const q = this._hedefSql(h, herkes); return this._q("SELECT c.kim, COUNT(*) n " + q.s + " GROUP BY c.kim", ...q.b); };
    const herkes = this._herkes(), l = say(herkes), gider = l.filter(r => !this._sinirda(r.kim, t));
    return { kisi: gider.length, cihaz: gider.reduce((n, r) => n + r.n, 0), sinir: l.length - gider.length, izinli: herkes ? l.length : say(true).length, hedef: herkes ? "herkes" : "deneme", zaman: t };
  }
  async kampanyaEkle(o) {
    const t = this._simdi(), z = etkinAn(Math.max(o.zaman || 0, t));
    // Yanlışlıkla iki kez gönderme: aynı yazı aynı kişilere bir gün içinde ikinci kez, ancak yönetici ayrıca onaylarsa gider
    const e = o.tekrar ? null : this._bir("SELECT zaman, durum FROM kampanya WHERE baslik = ? AND metin = ? AND hedef = ? AND durum IN ('bekliyor', 'gidiyor', 'gitti') AND ABS(zaman - ?) < ? ORDER BY id DESC LIMIT 1", o.baslik, o.metin, JSON.stringify(o.hedef), z, GUN);
    if (e) return { hata: "Aynı bildirim zaten " + (e.durum === "bekliyor" ? "planlı." : "gönderildi."), ayni: e.zaman };
    const r = this._bir("INSERT INTO kampanya (baslik, metin, yol, hedef, zaman, durum, olusturma, deneme, g) VALUES (?, ?, ?, ?, ?, 'bekliyor', ?, ?, ?) RETURNING id", o.baslik, o.metin, o.yol, JSON.stringify(o.hedef), z, t, this._herkes() ? 0 : 1, o.g || "");
    await this._kur(); return { ok: true, id: r.id, zaman: z };
  }
  async kampanyaIptal(id) { const r = this._q("UPDATE kampanya SET durum = 'iptal', bitis = ? WHERE id = ? AND durum IN ('bekliyor', 'gidiyor') RETURNING id", this._simdi(), id); await this._kur(); return r.length ? { ok: true } : { hata: "Bu gönderim artık iptal edilemez." }; }
  async _kampanyalar(t, tk) {
    const k = this._bir("SELECT * FROM kampanya WHERE durum IN ('bekliyor', 'gidiyor') AND zaman <= ? ORDER BY zaman, id LIMIT 1", t); if (!k) return 0;
    if (t - k.zaman > GUN) { this._q("UPDATE kampanya SET durum = 'suresi_gecti', bitis = ? WHERE id = ?", t, k.id); return 1; }   // bir günden eski kampanya sonradan gitmez
    /* Test açıkken hazırlanan gönderim, sonradan "herkes" açılsa da yalnızca test hesabına gider. "Herkes"ken hazırlanan,
       gönderim anında anahtar "deneme"yse yine test hesabıyla sınırlıdır. */
    const q = this._hedefSql(JSON.parse(k.hedef), this._herkes() && !k.deneme);
    const l = this._q("SELECT DISTINCT c.kim " + q.s + " AND c.kim > ? ORDER BY c.kim LIMIT ?", ...q.b, k.imlec || "", PARTI);
    let kisi = 0, cihaz = 0, sinir = 0, hata = 0;
    this._q("UPDATE kampanya SET durum = 'gidiyor' WHERE id = ? AND durum = 'bekliyor'", k.id);
    await paralel(l, 8, async r => {
      if (this._bir("SELECT 1 x FROM gonderi WHERE kim = ? AND tur = 'kampanya' AND anahtar = ?", r.kim, "k" + k.id)) return;   // yarıda kalan partide zaten gitmiş
      if (this._sinirda(r.kim, t)) { sinir++; return; }
      const x = await this._kisiye(tk, t, "kampanya", "kampanya", { kim: r.kim, anahtar: "k" + k.id, b: k.baslik, m: k.metin, v: { yol: k.yol, g: k.g }, ds: "kampanya_" + k.id });
      if (x.ok) { kisi++; cihaz += x.ok; } else hata++;
    });
    this._q("UPDATE kampanya SET kisi = kisi + ?, cihaz = cihaz + ?, sinir = sinir + ?, hata = hata + ?, imlec = ? WHERE id = ?", kisi, cihaz, sinir, hata, l.length ? l[l.length - 1].kim : k.imlec, k.id);
    if (l.length < PARTI) this._q("UPDATE kampanya SET durum = 'gitti', bitis = ? WHERE id = ? AND durum IN ('bekliyor', 'gidiyor')", t, k.id);
    return 1;
  }
  // Yönetim: hazırlanan bildirimi hemen, yalnızca test hesabının (o.kim varsa o hesapların) cihazlarına gönder (sınırlara sayılmaz, sessiz saatte de gider)
  async denemeGonder(o) {
    if (!saOku(this.env)) return { hata: "Sunucuda Firebase anahtarı yok (FCM_SERVICE_ACCOUNT)." };
    const l = Array.isArray(o.kim) ? o.kim.map(kim => ({ kim })) : this._q("SELECT DISTINCT c.kim FROM cihaz c JOIN kisi s ON s.kim = c.kim WHERE s.deneme = 1");
    if (o.kim && !l.some(r => this._bir("SELECT 1 x FROM cihaz WHERE kim = ?", r.kim))) return { hata: "Bu hesabın kayıtlı telefonu yok. Dipbu uygulamasında bu hesapla giriş yapıp bildirim iznini aç." }; if (!l.length) return { hata: "Test hesabının kayıtlı cihazı yok. Uygulamada " + (this.env.INCELEME_EPOSTA || "test hesabı") + " ile giriş yapıp bildirim iznini aç." };
    const tk = await erisim(this.env), t = this._simdi(); let ok = 0, n = 0;
    for (const r of l) for (const c of this._q("SELECT cihaz, token FROM cihaz WHERE kim = ?", r.kim)) {
      n++; const id = this._gonderi("deneme", t, { kim: r.kim, b: o.baslik, m: o.metin, v: { yol: o.yol, g: o.g } });
      if (await fcm(this.env, tk, iletiKur({ token: c.token }, o.baslik, o.metin, { n: id, yol: o.yol, g: o.g }, "deneme_" + id)) === "ok") ok++; else this._q("DELETE FROM gonderi WHERE id = ?", id);
    }
    return ok ? { ok: true, cihaz: ok } : { hata: n + " cihaza gönderilemedi (Firebase kabul etmedi)." };
  }

  // --- Haftalık kişisel özet: izni açık üyeye, favori marka ve kategorilerinde bu hafta dip fiyata inen ürün sayısı ---
  async _ozetler(t, tk) {
    if (this._ozetAn(t) > t) return 0;
    const gun = trGun(t); let d = {}; try { d = JSON.parse(this._ayar("dip") || "{}"); } catch (e) {}
    if (!this._taze(t) || !(d.l || []).length) { this._ayarYaz("ozet_bitti", gun); return 0; }
    const im = (this._ayar("ozet_imlec") || "").split("\n"), imlec = im[0] === gun ? im[1] : "", hafta = trHafta(t);
    const l = this._q("SELECT DISTINCT s.kim, s.cins, s.ilgi FROM cihaz c JOIN kisi s ON s.kim = c.kim WHERE c.kampanya = 1 AND s.kim LIKE 'u:%'" + (this._herkes() ? "" : " AND s.deneme = 1") + " AND s.kim > ? ORDER BY s.kim LIMIT ?", imlec, PARTI);
    for (const r of l) {
      this._ayarYaz("ozet_imlec", gun + "\n" + r.kim);
      if (this._bir("SELECT 1 x FROM gonderi WHERE kim = ? AND tur = 'ozet' AND anahtar = ?", r.kim, hafta) || this._sinirda(r.kim, t)) continue;
      const o = ozetMetin(d, JSON.parse(r.ilgi || "{}"), r.cins); if (!o) continue;
      await this._kisiye(tk, t, "ozet", "kampanya", { kim: r.kim, anahtar: hafta, b: o.b, m: o.m, v: { yol: o.yol }, ds: "ozet" });
    }
    if (l.length < PARTI) { this._ayarYaz("ozet_bitti", gun); return 0; }
    return 1;
  }

  // --- Yönetim ---
  ozet() {
    const t = this._simdi(), n = (s, ...b) => this._bir(s, ...b).n;
    return { at: t, hedef: this._herkes() ? "herkes" : "deneme", anahtar: !!saOku(this.env), ayar: AYAR, fiyatAt: +this._ayar("fiyat_at") || 0,
      cihaz: { ios: n("SELECT COUNT(*) n FROM cihaz WHERE platform = 'ios'"), android: n("SELECT COUNT(*) n FROM cihaz WHERE platform = 'android'"), deneme: n("SELECT COUNT(*) n FROM cihaz c JOIN kisi s ON s.kim = c.kim WHERE s.deneme = 1") },
      izin: { fiyat: n("SELECT COUNT(DISTINCT kim) n FROM cihaz WHERE fiyat = 1"), kampanya: n("SELECT COUNT(DISTINCT kim) n FROM cihaz WHERE kampanya = 1") },
      son7: Object.fromEntries(this._q("SELECT tur, COUNT(*) n FROM gonderi WHERE t > ? GROUP BY tur", t - 7 * GUN).map(r => [r.tur, r.n])),
      kampanyalar: this._q("SELECT id, baslik, metin, yol, g, hedef, zaman, durum, olusturma, bitis, kisi, cihaz, sinir, hata, deneme FROM kampanya ORDER BY id DESC LIMIT 100").map(r => Object.assign(r, { hedef: JSON.parse(r.hedef) })) };
  }
  async hedefYaz(v) { this._ayarYaz("hedef", v === "herkes" ? "herkes" : "deneme"); return { hedef: this._ayar("hedef") }; }
}

/* Özet metni. d: { s: [mağaza…], ad: {mağaza: ad}, b: [marka…], p: [kategori…], pad: {kategori: ad}, l: [[s, b, p, "ke"]…] } (sayılar dizideki yer);
   ilgi: { mag, mar, kat }. Bir ürün birden çok favoriye uysa da bir kez sayılır.
   Yazı ile açılan liste aynıdır (30 Aralık 2026): yalnız adı geçen mağaza, en çok 3 marka ya da en çok 3 kategori, uygulamadaki "Dipbu onaylı" ve
   "Bu hafta düşenler" süzgeciyle açılır. Sayı yazılmaz: liste gönderimden sonra da yenilenir, renkler tek kartta toplanır, sayı tutmazdı. */
export function ozetMetin(d, ilgi, cins) {
  const M = new Set(ilgi.mag || []), B = new Set(ilgi.mar || []), K = new Set(ilgi.kat || []), c = cins === "kadin" ? "k" : cins === "erkek" ? "e" : "", say = { m: new Map(), b: new Map(), k: new Map(), e: new Map() }; let n = 0;
  for (const [s, b, p, g] of d.l || []) {
    if (c && g && !g.includes(c)) continue;
    const S = d.s[s], X = d.b[b], P = d.p[p], ev = /^ev/.test(P), t = M.has(S) ? "m" : B.has(X) && !ev ? "b" : K.has(P) ? ev ? "e" : "k" : ""; if (!t) continue;   // e: ev ürünleri uygulamada ayrı bölüm (#/ev)
    const v = t === "m" ? S : t === "b" ? X : P; n++; say[t].set(v, (say[t].get(v) || 0) + 1);
  }
  if (n < AYAR.OZET_EN_AZ) return null;
  const top = t => [...say[t].values()].reduce((a, x) => a + x, 0), tur = ["m", "b", "k", "e"].sort((a, b) => top(b) - top(a))[0];
  const l = [...say[tur].entries()].sort((a, b) => b[1] - a[1]).slice(0, tur === "m" ? 1 : 3).map(x => x[0]), ad = l.map(v => tur === "m" ? (d.ad || {})[v] || v : tur === "b" ? v : (d.pad || {})[v] || v);
  const ek = "d=1&z=h" + (c ? "&k=" + cins : ""), cok = encodeURIComponent(l.join("~"));
  const yol = tur === "m" ? "#/marka/" + l[0] + "?" + ek : tur === "b" ? "#/dipbu?" + ek + "&m=" + cok : l.length === 1 ? "#/urun/" + l[0] + "?" + ek : (tur === "e" ? "#/ev?" : "#/dipbu?") + ek + "&u=" + cok;
  return { b: "Favorilerinde bu hafta fiyatı düşenler var", m: ad.join(", ") + ": Dipbu onaylı indirimleri gör.", yol, n };
}

/* ---- Ürün yenilemenin imzası: iki tarafta da bulunan Firebase anahtarından türetilir; ayrı bir parola gerekmez.
   x-dipbu-besleme: <zaman>.<HMAC-SHA256(zaman + "\n" + yöntem + "\n" + gövde)> · 10 dakikadan eski istek kabul edilmez ---- */
export async function beslemeImza(sa, zaman, yontem, govde) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(await sha256("dipbu-besleme|" + sa.private_key)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(zaman + "\n" + yontem + "\n" + govde)));
}
async function beslemeGecerli(req, env, govde) {
  const S = saOku(env), [z, i] = String(req.headers.get("x-dipbu-besleme") || "").split("."); if (!S || !/^\d{13}$/.test(z || "") || !/^[0-9a-f]{64}$/.test(i || "") || Math.abs(Date.now() - +z) > 10 * DK) return false;
  const b = await beslemeImza(S, z, req.method, govde); let f = 0; for (let j = 0; j < 64; j++) f |= b.charCodeAt(j) ^ i.charCodeAt(j); return f === 0;
}

const testMi = (env, eposta) => { const e = String(env.INCELEME_EPOSTA || "").trim().toLowerCase(); return !!e && String(eposta || "").trim().toLowerCase() === e; };
// Üyenin hesabındaki kombinler değişince (api/uye.js eşitleme): izlenecek hâli yazılır. Hatası eşitlemeyi bozmaz.
export async function bildirimUye(env, k, V) {
  const B = bildirimNesne(env); if (!B || !V) return;
  await B.uyeKombin("u:" + k, (V.kombinler || []).map(kombinOzet).filter(Boolean).slice(0, 60), testMi(env, V.eposta));
}
export async function bildirimHesapSil(env, kim) { const B = bildirimNesne(env); if (B) await B.hesapSil(kim); }

const dizi = (v, n, re) => (Array.isArray(v) ? v : []).filter(x => typeof x === "string" && re.test(x)).slice(0, n);
export async function bildirimIstek(req, env, url, cevap, izinli) {
  const B = bildirimNesne(env), yol = url.pathname; if (!B) return cevap({ hata: "Bildirimler şu an kapalı." }, 503, izinli);
  try {
    if (yol === "/bildirim/besleme") {
      const ham = req.method === "POST" ? await req.text() : "";
      if (!(await beslemeGecerli(req, env, ham))) return cevap({ hata: "izin yok" }, 403, "");
      if (req.method === "GET") return cevap({ izlenen: await B.izlenen() }, 200, "");
      if (ham.length > 12e6) return cevap({ hata: "çok büyük" }, 413, "");
      return cevap(await B.besle(JSON.parse(ham)), 200, "");
    }
    const gm = /^\/bildirim\/gorsel\/([0-9a-f]{24})\.jpg$/.exec(yol);
    if (gm && req.method === "GET") {
      const onbellek = globalThis.caches && caches.default, anahtar = GORSEL_YOL + gm[1] + ".jpg", v = onbellek && await onbellek.match(anahtar); if (v) return v;
      const b = await B.gorselOku(gm[1]); if (!b) return new Response("yok", { status: 404 });
      const r = new Response(b, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=2592000, immutable", "x-content-type-options": "nosniff", "access-control-allow-origin": "*" } });
      if (onbellek) await onbellek.put(anahtar, r.clone()); return r;
    }
    if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
    if (yol.startsWith("/bildirim/yonetim/")) {
      const ret = await yonetimRet(req, env); if (ret) return cevap({ hata: ret }, 403, izinli);   // api/yonetim.js
      const is = yol.slice(18);
      if (is === "ozet" && req.method === "GET") return cevap(await B.ozet(), 200, izinli);
      if (req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
      const g = await req.json().catch(() => ({}));
      if (is === "ayar") return cevap(await B.hedefYaz(g.hedef), 200, izinli);
      if (is === "iptal") { const r = await B.kampanyaIptal(+g.id || 0); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (is === "gorsel") {
        let b = null; try { b = Uint8Array.from(atob(String(g.veri || "").slice(0, 1e6)), c => c.charCodeAt(0)); } catch (e) {}
        if (!b || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return cevap({ hata: "Görsel okunamadı. JPG ya da PNG seç." }, 400, izinli);
        if (b.length > GORSEL_EN_COK) return cevap({ hata: "Görsel çok büyük." }, 413, izinli);
        return cevap(await B.gorselYaz(b), 200, izinli);
      }
      const h = g.hedef || {}, hedef = h.tur === "cins" && /^(kadin|erkek)$/.test(h.v) ? { tur: "cins", v: h.v } : h.tur === "magaza" && /^[a-z0-9_-]{1,40}$/i.test(h.v || "") ? { tur: "magaza", v: h.v } : h.tur === "herkes" ? { tur: "herkes" } : null;
      if (is === "say") return hedef ? cevap(await B.hedefSay(hedef, +g.zaman || 0), 200, izinli) : cevap({ hata: "Hedef seç." }, 400, izinli);
      const o = { baslik: kisa(g.baslik, 60), metin: kisa(g.metin, 180), yol: yolTemiz(g.yol), hedef, zaman: +g.zaman || 0, tekrar: g.tekrar === true, g: String(g.g || "") };
      if (o.g && !(o.g.startsWith(GORSEL_YOL) && /^[0-9a-f]{24}\.jpg$/.test(o.g.slice(GORSEL_YOL.length)))) return cevap({ hata: "Görseli yeniden seç." }, 400, izinli);
      if (!o.baslik || !o.metin) return cevap({ hata: "Başlık ve metin gerekli." }, 400, izinli);
      if (!o.yol) return cevap({ hata: "Açılacak sayfa Dipbu'nun bir sayfası olmalı (ör. /marka/koton)." }, 400, izinli);
      if (is === "deneme") { const r = await B.denemeGonder(o); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (is !== "gonder") return cevap({ hata: "yok" }, 404, izinli);
      if (!hedef) return cevap({ hata: "Hedef seç." }, 400, izinli);
      if (o.zaman > Date.now() + 60 * GUN) return cevap({ hata: "Gönderim en çok 60 gün sonrasına kurulabilir." }, 400, izinli);
      { const r = await B.kampanyaEkle(o); return cevap(r, r.hata ? 409 : 200, izinli); }
    }
    const g = await req.json().catch(() => ({})), K = await kimlikBul(req, env, g); if (!K.uye && !K.cihaz) return cevap({ hata: "Cihaz kimliği yok." }, 400, izinli);
    // Üyenin kendi hesabındaki veri (favoriler ve kombinler zaten orada durur; buraya kopyası istenmez)
    const V = K.uye && env.UYE ? await env.UYE.get(env.UYE.idFromName(K.uye)).bildirimVeri() : null; if (K.uye && !V) return cevap({ hata: "Hesap bulunamadı." }, 401, izinli);
    if (yol === "/bildirim/kayit" && req.method === "PUT") {
      if (!K.cihaz) return cevap({ hata: "Cihaz kimliği yok." }, 400, izinli);
      if (g.sil) { await B.cihazSil(K.cihaz); return cevap({ ok: true }, 200, izinli); }
      const token = String(g.token || ""), fiyat = !!g.fiyat, kampanya = !!g.kampanya, i = g.ilgi || {}, on = g.onay || {};
      const onay = kampanya && Number.isInteger(on.t) && on.t > 1.7e12 && on.t < Date.now() + 6e5 && /^[a-z0-9-]{1,40}$/.test(on.m || "") ? on.t + "|" + on.m : null;
      if ((fiyat || kampanya) && !/^[A-Za-z0-9_:\-.]{1,400}$/.test(token)) return cevap({ hata: "Bildirim adresi geçersiz." }, 400, izinli);
      const kombinler = V ? (V.kombinler || []).map(kombinOzet).filter(Boolean) : (Array.isArray(g.kombinler) ? g.kombinler : []).slice(0, 40).map(kombinOzet).filter(Boolean);
      const r = await B.kaydet({ cihaz: K.cihaz, kim: K.kim, token, platform: g.platform === "android" ? "android" : "ios", fiyat, kampanya, onay, deneme: V ? testMi(env, V.eposta) : false, kombinler: kombinler.slice(0, 60),
        cins: kampanya && /^(kadin|erkek)$/.test(g.cins || "") ? g.cins : "", ilgi: kampanya ? { mag: dizi(i.mag, 60, /^[a-z0-9_-]{1,40}$/i), mar: dizi(i.mar, 40, /^.{1,40}$/), kat: dizi(i.kat, 30, /^[a-z]{2,20}$/) } : null });
      if (!fiyat) await B.fiyatKapat(K.kim);
      return cevap(r, 200, izinli);
    }
    if (yol === "/bildirim/liste" && req.method === "POST") {
      const bas = Date.now() - AYAR.LISTE_GUN * GUN, m = new Map();
      (Array.isArray(g.konular) ? g.konular : []).slice(0, 500).forEach(x => { if (Array.isArray(x) && /^[ua]_[A-Za-z0-9\-_.~%]{1,120}$/.test(x[0]) && !(V && x[0][0] === "u")) m.set(x[0], +x[1] || 0); });
      if (V) { (V.like || []).forEach(([u, t]) => m.set("u_" + pidOf(u), t || 0)); await bildirimUye(env, K.uye, V); }
      return cevap(await B.liste(K.kim, [...m].map(([k, t]) => [k, t || bas])), 200, izinli);
    }
    if (yol === "/bildirim/okundu" && req.method === "POST") { await B.okundu(K.kim, +g.t || 0); return cevap({ ok: true }, 200, izinli); }
    return cevap({ hata: "yok" }, 404, izinli);
  } catch (e) {
    console.error(JSON.stringify({ olay: "bildirim", yol, hata: String((e && e.message) || e).slice(0, 200) }));
    return cevap({ hata: "Şu an bağlanılamadı. Biraz sonra yeniden dene." }, 500, izinli);
  }
}
