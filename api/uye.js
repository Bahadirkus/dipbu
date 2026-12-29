/* Dipbu üyeliği: Google ya da Apple ile giriş, favori ve kombinlerin cihazlar arasında eşitlenmesi.

   Şifre yok: kimliği Google ya da Apple doğrular. Uygulama ya da site sağlayıcının verdiği kimlik belgesini (ID token)
   buraya gönderir; imza sağlayıcının yayımladığı açık anahtarlarla denetlenir, alıcı (aud) Dipbu'nun istemci kimliği,
   veren (iss) Google ya da Apple, süresi geçmemiş olmalı. Geçerliyse Dipbu kendi oturum anahtarını verir (180 gün).
   Kullandıkça uzar: anahtar 30 günden eskiyse açılıştaki eşitleme (GET /uye/veri) yenisini de döndürür; 180 gün hiç açmayan çıkmış olur.

   Her üyenin verisi kendi Durable Object'inde durur (SQLite): profil (sağlayıcı, e-posta, ad) ve eşitlenen veri
   (favori ürünler, favori mağazalar, kaydedilen kampanyalar, kombinler, beden profilleri, özel alarmlar, sepet, geçmiş siparişler) ve Dipbu AI sohbetleri. Hesap silinince hepsi silinir.

   Uç noktalar (hepsi JSON):
     POST /uye/giris  { saglayici: "google" | "apple", token, ad? }  → { oturum, uye }
     GET  /uye/veri   (Authorization: Bearer <oturum>)            → { veri, surum, uye, oturum? }   (?adres=1: veri.adres de; yalnızca uygulama ister)
     PUT  /uye/veri   { veri, taban }                              → { surum, sepet, siparis, adres }  ya da 409 { veri, surum } (başka cihaz yazmış)
     POST /uye/sohbet { surum, yaz, sil, hepsi }                   → { surum, yaz, sil }  (Dipbu AI sohbetleri; aşağıda Uye.sohbet)
     GET  /uye/galeri, POST /uye/galeri/sil                       → Görsellerim (api/galeri.js)
     POST /uye/sil                                                 → { ok: true, apple? }  (hesap ve bütün veri silinir)

   Apple girişinin iptali (Apple TN3194): girişte Apple'ın verdiği tek kullanımlık kod, yenileme belirtecine çevrilip üyenin kendi nesnesinde
   durur; yalnızca hesap silinirken Apple'a "bu bağlantıyı kaldır" demek için kullanılır. Gizli değişkenler APPLE_GIRIS_KEY (.p8 içeriği) ve
   APPLE_GIRIS_KEY_ID; yoksa giriş ve silme aynen çalışır, silen kişiye bağlantıyı Apple ayarlarından kaldıracağı söylenir (apple: "elle"). */
import { pidOf } from "./bildirim.js";
import { DurableObject } from "cloudflare:workers";
import { ESKI_KOK, YENI_KOK } from "./adres.js";
import { jwtImzala } from "./hak.js";
import { GALERI_EN_COK, galeriNo, galeriGorselSil } from "./galeri.js";

const GUN = 864e5, OTURUM_SURE = 180 * GUN, OTURUM_YENI = 30 * GUN, EN_BUYUK_VERI = 512 * 1024;
const SAGLAYICI = {
  google: { jwks: "https://www.googleapis.com/oauth2/v3/certs", iss: ["accounts.google.com", "https://accounts.google.com"], aud: env => liste(env.GOOGLE_AUD) },
  apple: { jwks: "https://appleid.apple.com/auth/keys", iss: ["https://appleid.apple.com"], aud: env => liste(env.APPLE_AUD) }
};
const liste = v => String(v || "").split(",").map(s => s.trim()).filter(Boolean);
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uCoz = s => { const t = atob(String(s).replace(/-/g, "+").replace(/_/g, "/")); const a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
const metin = a => new TextDecoder().decode(a);

// Sağlayıcının açık anahtarları: isolate içinde önbellekte (Google ve Apple anahtarları günler içinde döner)
const ANAHTARLAR = {};
async function anahtarBul(s, kid) {
  const S = SAGLAYICI[s], o = ANAHTARLAR[s];
  if (!o || Date.now() - o.at > 6 * 3600e3 || !o.keys.some(k => k.kid === kid)) {
    const r = await fetch(S.jwks, { cf: { cacheTtl: 3600 } });
    if (!r.ok) throw new Error("anahtar " + r.status);
    ANAHTARLAR[s] = { at: Date.now(), keys: ((await r.json()).keys || []) };
  }
  return ANAHTARLAR[s].keys.find(k => k.kid === kid) || null;
}
// Kimlik belgesini (JWT, RS256) denetler; geçerliyse içeriğini döndürür
async function belgeDenetle(env, s, token) {
  const S = SAGLAYICI[s]; if (!S) return null;
  const aud = S.aud(env); if (!aud.length) { const e = new Error("yapılandırılmadı"); e.kod = 503; throw e; }
  const p = String(token || "").split("."); if (p.length !== 3) return null;
  let bas, ic; try { bas = JSON.parse(metin(b64uCoz(p[0]))); ic = JSON.parse(metin(b64uCoz(p[1]))); } catch (e) { return null; }
  if (bas.alg !== "RS256" || !bas.kid) return null;
  const jwk = await anahtarBul(s, bas.kid); if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const dogru = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64uCoz(p[2]), new TextEncoder().encode(p[0] + "." + p[1]));
  if (!dogru) return null;
  const simdi = Date.now() / 1000, auds = Array.isArray(ic.aud) ? ic.aud : [ic.aud];
  if (!S.iss.includes(ic.iss) || !auds.some(a => aud.includes(a)) || !(ic.exp > simdi - 60) || (ic.iat && ic.iat > simdi + 300) || !ic.sub) return null;
  return ic;
}

// Oturum anahtarı: HMAC-SHA256 ile imzalı { k: üye anahtarı, t: sürüm, e: bitiş }. İmza anahtarı "ayar" nesnesinde bir kez üretilir.
let IMZA = null;
async function imzaAnahtari(env) {
  if (IMZA) return IMZA;
  const ham = await env.UYE.get(env.UYE.idFromName("__ayar__")).anahtar();
  IMZA = await crypto.subtle.importKey("raw", b64uCoz(ham), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return IMZA;
}
async function oturumYaz(env, k, t) {
  const yuk = b64u(new TextEncoder().encode(JSON.stringify({ k, t, e: Date.now() + OTURUM_SURE })));
  return yuk + "." + b64u(await crypto.subtle.sign("HMAC", await imzaAnahtari(env), new TextEncoder().encode(yuk)));
}
export async function oturumOku(env, req) {
  const m = /^Bearer ([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(req.headers.get("authorization") || ""); if (!m) return null;
  let dogru = false; try { dogru = await crypto.subtle.verify("HMAC", await imzaAnahtari(env), b64uCoz(m[2]), new TextEncoder().encode(m[1])); } catch (e) {}
  if (!dogru) return null;
  let o; try { o = JSON.parse(metin(b64uCoz(m[1]))); } catch (e) { return null; }
  return o && o.k && o.e > Date.now() ? o : null;
}

const appleHazir = env => !!(env.APPLE_GIRIS_KEY && env.APPLE_GIRIS_KEY_ID && env.APPLE_TEAM_ID);
async function appleIste(env, yol, istemci, alan) {
  const t = Math.floor(Date.now() / 1000), kid = String(env.APPLE_GIRIS_KEY_ID).trim();
  const sir = await jwtImzala("ES256", env.APPLE_GIRIS_KEY, { alg: "ES256", kid }, { iss: env.APPLE_TEAM_ID, iat: t, exp: t + 300, aud: "https://appleid.apple.com", sub: istemci });
  return fetch("https://appleid.apple.com/auth/" + yol, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(Object.assign({ client_id: istemci, client_secret: sir }, alan)).toString(), signal: AbortSignal.timeout(8000) });
}
// Girişteki kod → yenileme belirteci (kod 5 dakika geçerli, bir kez). Belirteç başka bir Apple kimliğine aitse saklanmaz. Hatası girişi etkilemez
async function appleBagla(env, stub, ic, kod, donus) {
  try {
    const cid = Array.isArray(ic.aud) ? ic.aud[0] : ic.aud, r = await appleIste(env, "token", cid, Object.assign({ grant_type: "authorization_code", code: kod }, cid === (env.APPLE_BUNDLE || "app.dipbu") ? {} : { redirect_uri: donus }));
    const j = await r.json().catch(() => ({})); let kim = ""; try { kim = JSON.parse(metin(b64uCoz(String(j.id_token).split(".")[1]))).sub; } catch (e) {}
    if (!r.ok || !j.refresh_token || kim !== ic.sub) throw new Error("belirteç " + r.status + " " + String(j.error || "").slice(0, 40));
    await stub.appleYaz({ b: j.refresh_token, c: cid });
  } catch (e) { console.log(JSON.stringify({ olay: "apple_bagla", hata: String((e && e.message) || e).slice(0, 120) })); }
}
// Apple, daha önce geçersiz olmuş belirtece de 200 döner
async function appleIptal(env, a) { try { return (await appleIste(env, "revoke", a.c, { token: a.b, token_type_hint: "refresh_token" })).ok; } catch (e) { return false; } }
/* Anahtar gerçekten geçerli mi: Apple'a bilerek geçersiz bir kod gönderilir. Anahtarı tanıyorsa "invalid_grant" (kod yanlış), tanımıyorsa "invalid_client"
   der. Hiçbir hesaba dokunmaz. Geçerliyse haftada bir, değilse her uyanışta yeniden; sonucu /saglik ve yönetim sayfası gösterir, anahtar hiçbir yerde yazmaz. */
export async function appleTik(env, D, t = Date.now()) {
  if (!appleHazir(env)) return null;
  const e = await appleDurum(D); if (e && e.ok && t - e.t < 7 * GUN) return null;
  const s = { t, ok: false, hata: "" };
  try {
    for (const c of ["app.dipbu", "app.dipbu.web"].filter(c => String(env.APPLE_AUD || "").split(",").map(x => x.trim()).includes(c))) {
      let r; try { r = await appleIste(env, "token", c, { grant_type: "authorization_code", code: "dipbu-anahtar-kontrolu" }); } catch (x) { throw new Error(/abort|timeout|network|fetch/i.test(String(x)) ? "ulasilamadi" : "anahtar-okunamadi"); }
      const h = String(((await r.json().catch(() => ({}))) || {}).error || r.status).slice(0, 40); if (h !== "invalid_grant") throw new Error(c + ": " + h);
    }
    s.ok = true;
  } catch (x) { s.hata = x.message; }
  if (!s.ok && s.hata === "ulasilamadi" && e && e.ok) return null;   // bağlantı hatası, geçerli bilinen anahtarı bozuk göstermez
  await D.ayarYaz("appleGiris", JSON.stringify(s)); return s;
}
async function appleDurum(D) { try { return JSON.parse(await D.ayarOku("appleGiris")) || null; } catch (e) { return null; } }
export async function appleOzet(env, D) { const e = appleHazir(env) && D ? await appleDurum(D) : null; return { anahtar: !!env.APPLE_GIRIS_KEY, no: !!env.APPLE_GIRIS_KEY_ID, gecerli: !!(e && e.ok), t: e ? e.t : 0, hata: e ? e.hata : "" }; }
const IPTAL_ARA = [10 * 60e3, 3600e3, 6 * 3600e3, GUN, 2 * GUN];   // iptal olmazsa yeniden deneme araları; sonra belirteç de silinir

/* Eşitlenen veri: yalnızca bilinen alanlar, makul boyutlarda. Sunucu içeriğe bakmaz; yalnızca biçimi ve boyutu denetler. */
const ALAN = { like: 2000, likep: 2000, fav: 300, saved: 1000, kombinler: 60, kisiler: 20, alarm: 30, sepet: 300, siparis: 200, cins: 1, bil: 1 };
function veriTemizle(v) {
  const o = {};
  for (const [k, n] of Object.entries(ALAN)) if (Array.isArray(v && v[k])) o[k] = v[k].slice(0, n);
  return o;
}

/* Teslimat adresleri (29 Aralık 2026): öteki verilerden ayrı bir kayıtta, şifreli durur (AES-GCM; anahtar imza anahtarından türetilir, kayıt hesabın
   kimliğine bağlıdır: başka hesabın kaydına konursa açılmaz). Yönetimde görünmez, günlüğe yazılmaz. Yalnızca aşağıdaki alanlar kabul edilir; T.C. kimlik
   numarası gelse de yazılmaz. Cihaza yalnızca isteyince verilir (uygulama ister, site istemez). "_": varsayılan ve kutu izni, "e:": doğrulanmış e-posta. */
const ADRES_ALAN = { id: 130, ad: 40, soyad: 40, tel: 20, eposta: 120, il: 40, ilce: 60, mahalle: 120, adres: 400, pk: 10, etk: 40, ilk: 10, v: 40, os: 40 }, ADRES_SAYI = ["izin", "onay", "ilk", "on"], ADRES_EN_COK = 60;
function adresTemizle(l) {
  if (!Array.isArray(l)) return null;
  return l.filter(a => a && typeof a === "object" && typeof a.id === "string" && a.id).slice(0, ADRES_EN_COK).map(a => {
    const o = {}; for (const [k, v] of Object.entries(a)) { if (Object.hasOwn(ADRES_ALAN, k) && typeof v === "string") o[k] = v.slice(0, ADRES_ALAN[k]); else if (ADRES_SAYI.includes(k) && (typeof v === "boolean" || Number.isFinite(v))) o[k] = v; }
    return o; });
}
let ADRES_KEY = null;
async function adresAnahtari(env) {
  if (ADRES_KEY) return ADRES_KEY;
  const ham = await crypto.subtle.importKey("raw", b64uCoz(await env.UYE.get(env.UYE.idFromName("__ayar__")).anahtar()), "HKDF", false, ["deriveKey"]);
  return ADRES_KEY = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new TextEncoder().encode("dipbu-adres-1") }, ham, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function adresSifrele(env, k, l) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), te = new TextEncoder();
  return "1." + b64u(iv) + "." + b64u(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(k) }, await adresAnahtari(env), te.encode(JSON.stringify(l))));
}
// Kayıt yoksa ya da açılmıyorsa null: hesapta adres hiç yokmuş gibi davranılır, uygulama kendi kaydını yeniden yazar
async function adresCoz(env, k, s) {
  const p = String(s || "").split("."); if (p.length !== 3 || p[0] !== "1") return null;
  try { return JSON.parse(metin(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64uCoz(p[1]), additionalData: new TextEncoder().encode(k) }, await adresAnahtari(env), b64uCoz(p[2])))); } catch (e) { return null; }
}
async function adresEkle(env, k, veri, s) { const l = await adresCoz(env, k, s); return l ? Object.assign({}, veri, { adres: l }) : veri; }

/* Dipbu AI sohbetleri: favorilerden ayrı tutulur (her sohbet kendi satırında), sohbetin büyümesi favori eşitlemesini bozmaz.
   Yapay zekâya gitmez. Sunucu içeriğe bakmaz; biçim ve boyut denetlenir. */
const SOHBET_EN_COK = 30, SOHBET_BOYUT = 60000, SOHBET_SILINEN = 200, SOHBET_ISTEK = 2.5e6;
const sohbetNo = i => typeof i === "string" && /^[A-Za-z0-9-]{6,40}$/.test(i);
function sohbetTemizle(s) {
  if (!s || !sohbetNo(s.id) || !Array.isArray(s.m) || !s.m.length || !Number.isFinite(s.g) || !Number.isFinite(s.at)) return null;
  const o = { id: s.id, t: String(s.t || "").slice(0, 80), at: Math.floor(s.at), g: Math.floor(s.g), m: s.m.slice(-30), bil: s.bil || {}, kb: s.kb || null, ist: String(s.ist || "").slice(0, 500), stil: s.stil };
  const d = JSON.stringify(o);
  return d.length > SOHBET_BOYUT ? null : { id: o.id, at: o.at, g: o.g, d };
}

export class Uye extends DurableObject {
  // "__ayar__" nesnesi: oturum imza anahtarı (bir kez üretilir, sonra hep aynı)
  async anahtar() {
    let a = await this.ctx.storage.get("imza");
    if (!a) { a = b64u(crypto.getRandomValues(new Uint8Array(32))); await this.ctx.storage.put("imza", a); }
    return a;
  }
  async kayit(p) {
    const eski = (await this.ctx.storage.get("profil")) || null, simdi = Date.now();
    const profil = { saglayici: p.saglayici, eposta: p.eposta || (eski && eski.eposta) || "", ad: p.ad || (eski && eski.ad) || "", olusturma: eski ? eski.olusturma : simdi, son: simdi, t: eski ? eski.t || 1 : 1 };
    await this.ctx.storage.put("profil", profil); await this.ctx.storage.delete("iptal");   // silip yeniden gelen: eski iptal yeni girişi düşürmesin
    return { ad: profil.ad, eposta: profil.eposta, saglayici: profil.saglayici, t: profil.t, yeni: !eski, olusturma: profil.olusturma };
  }
  // Yönetim (üye listesi): yalnızca profil bilgisi; eşitlenen veri verilmez
  async profilOku() { const p = await this.ctx.storage.get("profil"); return p ? { eposta: p.eposta || "", ad: p.ad || "", saglayici: p.saglayici || "" } : null; }
  async oku(t) {
    const profil = await this.ctx.storage.get("profil"); if (!profil || (profil.t || 1) !== t) return null;
    return { veri: (await this.ctx.storage.get("veri")) || {}, adres: (await this.ctx.storage.get("adres")) || "", surum: (await this.ctx.storage.get("surum")) || 0, uye: { ad: profil.ad, eposta: profil.eposta, saglayici: profil.saglayici } };
  }
  // adres: şifreli adres kaydı; undefined: gönderen adresi bilmiyor (site, 290 ve öncesi), hesaptaki durur
  async yaz(t, veri, taban, adres) {
    const profil = await this.ctx.storage.get("profil"); if (!profil || (profil.t || 1) !== t) return { yok: true };
    const surum = (await this.ctx.storage.get("surum")) || 0;
    if (taban !== surum) return { cakisma: true, veri: (await this.ctx.storage.get("veri")) || {}, adres: (await this.ctx.storage.get("adres")) || "", surum };
    const eski = (await this.ctx.storage.get("veri")) || {};
    if (!veri.alarm && eski.alarm) veri.alarm = eski.alarm;   // özel alarmı bilmeyen eski uygulama sürümü yazınca öteki cihazın alarmları silinmesin
    if (!veri.sepet && eski.sepet) veri.sepet = eski.sepet;   // sepeti bilmeyen eski sürüm (289 ve öncesi) için aynısı
    if (!veri.siparis && eski.siparis) veri.siparis = eski.siparis;
    if (!veri.cins && eski.cins) veri.cins = eski.cins;
    if (!veri.bil && eski.bil) veri.bil = eski.bil;   // bildirim tercihi: site ve eski sürüm göndermez
    // Favoriye eklendiği andaki fiyat ({ id: ürünün kısa kimliği, p }): bilmeyen sürüm (290 ve öncesi) yazınca durur; favoriden çıkanınki gider, yeniden eklenirse eski fiyatla karşılaştırılmasın
    if (!veri.likep && eski.likep) { const l = new Set((veri.like || []).map(u => pidOf(String(u)))); veri.likep = eski.likep.filter(x => x && l.has(x.id)); }
    /* Bildirimler listesi (api/bildirim.js): ürünün favoriye ne zaman girdiği. Yalnızca yeni eklenenin zamanı yazılır; bu kayıttan
       önceki favorilerde zaman yoktur (hepsi eskidir). Eşitlenen verinin kendisi değişmez. */
    const once = new Set(eski.like || []), an = (await this.ctx.storage.get("likeAn")) || {}, yeniAn = {};
    for (const u of veri.like || []) { if (!once.has(u)) yeniAn[u] = Date.now(); else if (an[u]) yeniAn[u] = an[u]; }
    await this.ctx.storage.put(Object.assign({ veri, surum: surum + 1, likeAn: yeniAn }, adres === undefined ? {} : { adres }));
    return { surum: surum + 1, sepet: veri.sepet ? 1 : 0, siparis: veri.siparis ? 1 : 0, kombin: JSON.stringify(eski.kombinler || []) !== JSON.stringify(veri.kombinler || []) };
  }
  /* Sohbet eşitleme, tek istekte iki yön: cihazın değişiklikleri yazılır, cihazın gördüğü son sürümden (surum) sonrakiler döner.
     Aynı sohbette değişiklik anı (g) yeni olan geçerli; silinen sohbet iz bırakır (d boş) ve geri yazılmaz. hepsi: "Tümünü temizle"
     anı; o ana kadarki bütün sohbetler silinir (bu cihazın henüz görmedikleri de). */
  async sohbet(t, surum, yaz, sil, hepsi) {
    const profil = await this.ctx.storage.get("profil"); if (!profil || (profil.t || 1) !== t) return null;
    const q = (s, ...b) => this.ctx.storage.sql.exec(s, ...b).toArray();
    q("CREATE TABLE IF NOT EXISTS sohbet (id TEXT PRIMARY KEY, v INTEGER, g INTEGER, at INTEGER, d TEXT)");
    const ilk = (await this.ctx.storage.get("sohbetV")) || 0; let v = ilk;
    if (surum > v) surum = 0;   // hesap silinip yeniden açılmış
    const kayit = new Map(q("SELECT id, g, at, d IS NULL AS yok FROM sohbet").map(r => [r.id, r])), yazilan = new Set();
    const sil_ = new Set(sil); if (hepsi) for (const r of kayit.values()) if (r.at <= hepsi) sil_.add(r.id);
    for (const id of sil_) { const r = kayit.get(id); if (r && r.yok) continue;
      q("INSERT OR REPLACE INTO sohbet (id, v, g, at, d) VALUES (?, ?, 0, 0, NULL)", id, ++v); kayit.set(id, { id, yok: 1 }); }
    for (const s of yaz) { const r = kayit.get(s.id); if (r && (r.yok || r.g >= s.g)) continue;
      q("INSERT OR REPLACE INTO sohbet (id, v, g, at, d) VALUES (?, ?, ?, ?, ?)", s.id, ++v, s.g, s.at, s.d); yazilan.add(s.id); }
    if (v !== ilk) {
      q("DELETE FROM sohbet WHERE d IS NOT NULL AND id NOT IN (SELECT id FROM sohbet WHERE d IS NOT NULL ORDER BY at DESC LIMIT ?)", SOHBET_EN_COK);
      q("DELETE FROM sohbet WHERE d IS NULL AND id NOT IN (SELECT id FROM sohbet WHERE d IS NULL ORDER BY v DESC LIMIT ?)", SOHBET_SILINEN);
      await this.ctx.storage.put("sohbetV", v);
    }
    const yeni = q("SELECT id, d FROM sohbet WHERE v > ?", surum);
    return { surum: v, yaz: yeni.filter(r => r.d && !yazilan.has(r.id)).map(r => JSON.parse(r.d)), sil: yeni.filter(r => !r.d).map(r => r.id) };
  }
  /* Görsellerim (api/galeri.js). Aynı görsel yeniden istenirse satırı öne gelir. Dönen: sınır yüzünden düşen, kişinin yüzü görünen ve kayıtlı
     bir kombinin kapağı olmayan görseller (kendileri de silinir). Hesap yoksa (silinmiş) null. */
  _gal(s, ...b) { this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS galeri (id TEXT PRIMARY KEY, at INTEGER, kendi INTEGER, d TEXT)"); return this.ctx.storage.sql.exec(s, ...b).toArray(); }
  async galeriEkle(x) {
    if (!(await this.ctx.storage.get("profil"))) return x.tur === "kendinde" ? [x.id] : null;
    this._gal("INSERT OR REPLACE INTO galeri (id, at, kendi, d) VALUES (?, ?, ?, ?)", x.id, x.at, x.tur === "kendinde" ? 1 : 0, JSON.stringify(x));
    const l = this._gal("SELECT id, kendi FROM galeri ORDER BY at DESC LIMIT 100 OFFSET ?", GALERI_EN_COK); if (!l.length) return [];
    l.forEach(r => this._gal("DELETE FROM galeri WHERE id = ?", r.id));
    const kapak = JSON.stringify(((await this.ctx.storage.get("veri")) || {}).kombinler || []);
    return l.filter(r => r.kendi && !kapak.includes(r.id)).map(r => r.id);
  }
  async galeriOku(t) { const p = await this.ctx.storage.get("profil"); return !p || (p.t || 1) !== t ? null : this._gal("SELECT d FROM galeri ORDER BY at DESC").map(r => JSON.parse(r.d)); }
  // idler boşsa (null) hepsi. Dönen: silinen satırlardan kişinin yüzü görünenler. t verilirse oturum denetlenir
  async galeriSil(idler, t) {
    const p = await this.ctx.storage.get("profil"); if (!p || (t !== undefined && (p.t || 1) !== t)) return null;
    const S = idler && new Set(idler), l = this._gal("SELECT id, kendi FROM galeri").filter(r => !S || S.has(r.id)); l.forEach(r => this._gal("DELETE FROM galeri WHERE id = ?", r.id));
    return l.filter(r => r.kendi).map(r => r.id);
  }
  // Bildirimler (api/bildirim.js): favori ürünler [adres, favoriye giriş anı (bilinmiyorsa 0)], kombinler ve test hesabını tanımak için e-posta
  async bildirimVeri() {
    const p = await this.ctx.storage.get("profil"); if (!p) return null;
    const v = (await this.ctx.storage.get("veri")) || {}, an = (await this.ctx.storage.get("likeAn")) || {};
    return { eposta: p.eposta || "", like: (v.like || []).filter(u => typeof u === "string").map(u => [u, an[u] || 0]), kombinler: v.kombinler || [] };
  }
  // Web/Android girişi: sağlayıcının dönüşünde doğrulanmış kimlik belgesi kısa süre burada bekler (her giriş denemesi ayrı nesne)
  async donusYaz(v) { await this.ctx.storage.put("donus", Object.assign({ at: Date.now() }, v)); await this.ctx.storage.setAlarm(Date.now() + 15 * 60e3); return true; }
  async donusAl() {
    const v = await this.ctx.storage.get("donus"); if (!v) return null;
    await this.ctx.storage.deleteAll();
    return Date.now() - v.at > 10 * 60e3 ? null : { saglayici: v.saglayici, token: v.token, ad: v.ad || "", kod: v.kod || "" };
  }
  async appleYaz(a) { if (await this.ctx.storage.get("profil")) await this.ctx.storage.put("apple", a); }
  // Silinen hesaptan yalnızca Apple'ın kabul etmediği iptal kalır; IPTAL_ARA aralıklarıyla yeniden denenir, sonra o da silinir
  async iptalBekle(a) { if (await this.ctx.storage.get("profil")) return; await this.ctx.storage.put("iptal", { a, n: 0 }); await this.ctx.storage.setAlarm(Date.now() + IPTAL_ARA[0]); }
  async alarm() {
    if (await this.ctx.storage.get("donus")) return this.ctx.storage.deleteAll();   // alınmamış giriş kaydı
    const i = await this.ctx.storage.get("iptal"); if (!i) return;
    const ok = await appleIptal(this.env, i.a);
    if (!(await this.ctx.storage.get("iptal"))) return;   // bu sırada yeniden üye oldu
    if (ok || i.n + 1 >= IPTAL_ARA.length) return this.ctx.storage.delete("iptal");
    await this.ctx.storage.put("iptal", { a: i.a, n: i.n + 1 }); await this.ctx.storage.setAlarm(Date.now() + IPTAL_ARA[i.n + 1]);
  }
  /* Geri yükleme (api/geri.js). 1) geriHazirla: dönülecek yer ayarlanır, şimdiki hâlin yer imi döner; 2) geriBasla: nesne kapanır, açılırken
     eski hâl gelir; 3) geriBitir: gelen hâl aynı üyenin mi bakılır, sürümler ileri alınır. Profil ve Apple bağlantısı bugünkü hâliyle kalır. */
  _yer(t) { return this.ctx.storage.getBookmarkForTime(t); }
  _don(yer) { return this.ctx.storage.onNextSessionRestoreBookmark(yer); }
  async geriSay() {
    if (!(await this.ctx.storage.get("profil"))) return null; const v = (await this.ctx.storage.get("veri")) || {}, n = k => (v[k] || []).length;
    let sohbet = 0; try { sohbet = this.ctx.storage.sql.exec("SELECT COUNT(*) n FROM sohbet WHERE d IS NOT NULL").one().n; } catch (e) {}
    return { urun: n("like"), magaza: n("fav"), kombin: n("kombinler"), kisi: n("kisiler"), sohbet };
  }
  async geriHazirla(yer, zorla) {   // zorla: yanlış hâle dönüldüyse (profil yok) eskisine dönüş
    const st = this.ctx.storage, profil = await st.get("profil"); if (!profil && !zorla) return { hata: "Üyenin kaydı yok." };
    const i = { profil, apple: (await st.get("apple")) || null, surum: (await st.get("surum")) || 0, sohbetV: (await st.get("sohbetV")) || 0 };
    i.once = await this._don(typeof yer === "number" ? await this._yer(yer) : yer); return i;
  }
  async geriBasla() { await this.ctx.storage.sync(); this.ctx.abort("geri yükleme"); }
  async geriBitir(i) {
    const st = this.ctx.storage, p = await st.get("profil"); if (!p || p.olusturma !== i.profil.olusturma) return { hata: "O tarihte bu üyenin kaydı yok; hiçbir şey değişmedi." };
    await st.put({ profil: i.profil, surum: Math.max(i.surum, (await st.get("surum")) || 0) + 1 }); if (i.apple) await st.put("apple", i.apple);
    const v = Math.max(i.sohbetV, (await st.get("sohbetV")) || 0) + 1; try { st.sql.exec("UPDATE sohbet SET v = ?", v); } catch (e) {} await st.put("sohbetV", v);   // telefonlar sohbetleri yeniden alır
    return { say: await this.geriSay() };
  }
  async denemeYaz(v) { if (!(await this.ctx.storage.get("profil"))) await this.kayit({ saglayici: "deneme" }); await this.ctx.storage.put("veri", { like: [v] }); }   // yalnızca geri.js DENEME nesnesi
  async sil(t) {
    const profil = await this.ctx.storage.get("profil"); if (!profil || (profil.t || 1) !== t) return false;
    const apple = profil.saglayici === "apple" ? (await this.ctx.storage.get("apple")) || {} : null;
    await this.ctx.storage.deleteAll();
    return { apple };
  }
}

const anahtarOf = (s, sub) => s + ":" + sub;
/* kanca (worker.js): giriş ve hesap silinince Dipbu haklarına (api/hak.js) haber verir; onun hatası girişi bozmaz */
export async function uyeIstek(req, env, url, cevap, izinli, kanca) {
  if (!env.UYE) return cevap({ hata: "Üyelik şu an kapalı." }, 503, izinli);
  const yol = url.pathname;
  try {
    if (yol === "/uye/giris" && req.method === "POST") {
      let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
      const s = g && g.saglayici; if (!SAGLAYICI[s] || !g.token || String(g.token).length > 8000) return cevap({ hata: "Geçersiz istek." }, 400, izinli);
      let ic; try { ic = await belgeDenetle(env, s, g.token); } catch (e) { return cevap({ hata: e.kod === 503 ? "Bu giriş yolu henüz açık değil." : "Giriş doğrulanamadı. Biraz sonra yeniden dene." }, e.kod || 502, izinli); }
      if (!ic) return cevap({ hata: "Giriş doğrulanamadı. Yeniden dene." }, 401, izinli);
      // Ad: Google belgesinde yazar; Apple adı yalnızca ilk girişte uygulamaya verir, uygulama onu da gönderir
      const ad = String(ic.name || [ic.given_name, ic.family_name].filter(Boolean).join(" ") || g.ad || "").trim().slice(0, 60);
      const eposta = ic.email && (ic.email_verified === undefined || ic.email_verified === true || ic.email_verified === "true") ? String(ic.email).slice(0, 120) : "";
      const k = anahtarOf(s, ic.sub), nesne = env.UYE.get(env.UYE.idFromName(k)), u = await nesne.kayit({ saglayici: s, eposta, ad });
      if (s === "apple" && typeof g.kod === "string" && g.kod && g.kod.length < 2200 && appleHazir(env)) { const b = g.kod.indexOf("|"), is = appleBagla(env, nesne, ic, g.kod.slice(b + 1), b > 0 ? g.kod.slice(0, b) : (url.kok || url.origin) + "/uye/donus/apple"); if (kanca && kanca.arka) kanca.arka(is); else await is; }
      let hak = null; if (kanca && kanca.giris) try { hak = await kanca.giris(env, req, k, u, g); } catch (e) { hak = null; }
      return cevap(Object.assign({ oturum: await oturumYaz(env, k, u.t), uye: { ad: u.ad, eposta: u.eposta, saglayici: u.saglayici }, yeni: u.yeni }, hak ? { hak } : {}), 200, izinli);
    }
    const o = await oturumOku(env, req);
    if (!o) return cevap({ hata: "Oturum geçersiz. Yeniden giriş yap.", oturum: false }, 401, izinli);
    const stub = env.UYE.get(env.UYE.idFromName(o.k));
    if (yol === "/uye/veri" && req.method === "GET") {
      const r = await stub.oku(o.t); if (!r) return cevap({ hata: "Hesap bulunamadı.", oturum: false }, 401, izinli);
      if (o.e - Date.now() < OTURUM_SURE - OTURUM_YENI) r.oturum = await oturumYaz(env, o.k, o.t);   // kullandıkça uzar
      const adres = r.adres; delete r.adres; if (url.searchParams.get("adres") === "1") r.veri = await adresEkle(env, o.k, r.veri, adres);
      return cevap(r, 200, izinli);
    }
    if (yol === "/uye/veri" && req.method === "PUT") {
      if (+(req.headers.get("content-length") || 0) > EN_BUYUK_VERI) return cevap({ hata: "Veri çok büyük." }, 413, izinli);
      const ham = await req.text(); if (ham.length > EN_BUYUK_VERI) return cevap({ hata: "Veri çok büyük." }, 413, izinli);
      let g; try { g = JSON.parse(ham); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
      const adres = adresTemizle(g && g.veri && g.veri.adres);
      const r = await stub.yaz(o.t, veriTemizle(g && g.veri), +(g && g.taban) || 0, adres ? await adresSifrele(env, o.k, adres) : undefined);
      if (r.yok) return cevap({ hata: "Hesap bulunamadı.", oturum: false }, 401, izinli);
      if (r.cakisma) return cevap({ cakisma: true, veri: adres ? await adresEkle(env, o.k, r.veri, r.adres) : r.veri, surum: r.surum }, 409, izinli);
      if (r.kombin && kanca && kanca.kombin) try { await kanca.kombin(env, o.k, await stub.bildirimVeri()); } catch (e) {}   // favori kombin fiyat alarmı; hatası eşitlemeyi bozmaz
      return cevap({ surum: r.surum, sepet: r.sepet, siparis: r.siparis, adres: adres ? 1 : 0 }, 200, izinli);   // sepet, siparis, adres: hesaba yazıldı (uygulama çıkışta buna bakar)
    }
    if (yol === "/uye/sohbet" && req.method === "POST") {
      const ham = await req.text(); if (ham.length > SOHBET_ISTEK) return cevap({ hata: "Veri çok büyük." }, 413, izinli);
      let g; try { g = JSON.parse(ham); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
      const d = a => Array.isArray(a) ? a : [];
      const r = await stub.sohbet(o.t, Math.max(0, +(g && g.surum) || 0), d(g && g.yaz).slice(0, SOHBET_EN_COK).map(sohbetTemizle).filter(Boolean), d(g && g.sil).slice(0, SOHBET_SILINEN).filter(sohbetNo), Math.max(0, +(g && g.hepsi) || 0));
      if (!r) return cevap({ hata: "Hesap bulunamadı.", oturum: false }, 401, izinli);
      return cevap(r, 200, izinli);
    }
    if (yol === "/uye/galeri" && req.method === "GET") { const l = await stub.galeriOku(o.t); return l ? cevap({ l }, 200, izinli) : cevap({ hata: "Hesap bulunamadı.", oturum: false }, 401, izinli); }
    if (yol === "/uye/galeri/sil" && req.method === "POST") {
      let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
      const l = g && g.hepsi === true ? null : (Array.isArray(g && g.idler) ? g.idler : []).filter(galeriNo).slice(0, GALERI_EN_COK);
      if (l && !l.length) return cevap({ hata: "Geçersiz istek." }, 400, izinli);
      const kendi = await stub.galeriSil(l, o.t); if (!kendi) return cevap({ hata: "Hesap bulunamadı.", oturum: false }, 401, izinli);
      await galeriGorselSil(env, "u:" + o.k, kendi); return cevap({ ok: true }, 200, izinli);
    }
    if (yol === "/uye/sil" && req.method === "POST") {
      const ok = await stub.sil(o.t); if (!ok) return cevap({ hata: "Hesap bulunamadı.", oturum: false }, 401, izinli);
      if (kanca && kanca.sil) try { await kanca.sil(env, o.k); } catch (e) {}
      let apple; if (ok.apple) {
        apple = "elle"; if (ok.apple.b && appleHazir(env)) { apple = "iptal"; if (!(await appleIptal(env, ok.apple))) try { await stub.iptalBekle(ok.apple); } catch (e) { apple = "elle"; } }
      }
      return cevap({ ok: true, apple }, 200, izinli);
    }
    return cevap({ hata: "yok" }, 404, izinli);
  } catch (e) {
    return cevap({ hata: "Şu an bağlanılamadı. Biraz sonra yeniden dene.", ayrinti: String((e && e.message) || e).slice(0, 160) }, 500, izinli);
  }
}

/* Web sitesinde ve Android'de giriş (iPhone'da Apple girişi uygulamanın kendisinde):
   uygulama rastgele bir "istek" üretir, Google/Apple'ın giriş sayfasını açar (state = istek.kaynak). Sağlayıcı kimlik
   belgesini buraya gönderir (form_post); belge doğrulanıp 10 dakikalığına saklanır. Uygulama GET /uye/donus/sonuc?istek=
   ile belgeyi bir kez alır ve her zamanki POST /uye/giris ile girer. Belge yalnızca istek'i bilen tarafa verilir.
   kaynak: i = iPhone uygulaması (sistemin giriş penceresi: app.dipbu://giris adresini görünce kendisi kapanır),
   a = uygulama (Android tarayıcı penceresi; 282 ve öncesi iPhone paketleri), w = sitede açılan pencere, y = sitede aynı sekme */
/* Giriş sayfasını sunucu açar (GET /uye/basla/google?istek=...&k=i|a|w|y): dönüş adresi pakete gömülmez, buradan değişir. Yeni dönüş adresi
   (https://dipbu.app/api/uye/donus/...) sağlayıcının panelinde kayıtlı değilse giriş durur; kaydedilen sağlayıcı GIRIS_DONUS'a yazılır
   (wrangler.toml), ötekiler eski adresten döner. */
export function uyeBasla(env, url, cevap) {
  const s = url.pathname.slice("/uye/basla/".length), istek = url.searchParams.get("istek") || "", k = url.searchParams.get("k") || "";
  const ids = v => String(v || "").split(",").map(x => x.trim()).filter(Boolean), cid = s === "google" ? ids(env.GOOGLE_AUD)[0] : s === "apple" ? ids(env.APPLE_AUD).find(x => x.endsWith(".web")) : "";
  if (!cid || !istekGecerli(istek) || !/^[iawy]$/.test(k)) return cevap({ hata: "Geçersiz istek." }, 400, "");
  const ortak = { client_id: cid, redirect_uri: (ids(env.GIRIS_DONUS).includes(s) ? YENI_KOK : ESKI_KOK) + "/uye/donus/" + s, response_mode: "form_post", state: istek + "." + k, nonce: istek };
  const git = s === "google" ? "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ ...ortak, response_type: "id_token", scope: "openid email profile", prompt: "select_account" })
    : "https://appleid.apple.com/auth/authorize?" + new URLSearchParams({ ...ortak, response_type: "code id_token", scope: "name email" });
  return new Response(null, { status: 302, headers: { location: git, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}
const istekGecerli = s => /^[A-Za-z0-9_-]{24,64}$/.test(s);
function donusSayfasi(ok, kaynak, istek) {
  if (kaynak === "i" || (ok && kaynak === "a")) return uygDonus(ok, kaynak);
  const baslik = ok ? "Giriş tamam" : "Giriş tamamlanamadı";
  const metin = ok ? "Bu pencereyi kapatabilirsin." : "Pencereyi kapatıp yeniden dene.";
  const js = !ok ? "" : kaynak === "y" ? 'location.replace("https://dipbu.app/profil?giris=' + istek + '");'
    : 'try{window.opener&&window.opener.postMessage("dipbu-giris","https://dipbu.app")}catch(e){}setTimeout(function(){window.close()},300);';
  return donusHtml(ok, baslik, '<p>' + metin + '</p>', js);
}
/* Uygulama hemen öne gelir, pencere kapanır; sayfa boş durur. Telefon dokunuşsuz geçişe izin vermezse 1,2 sn sonra düğme çıkar
   (sunucu yönlendirmesi, 303, bu durumda kişiyi sağlayıcının sayfasında bırakırdı). 282 ve öncesi iPhone paketinin penceresini bu adres
   kapatamaz: orada ne yapılacağı yazar. */
function uygDonus(ok, kaynak) {
  const git = "app.dipbu://giris" + (ok ? "" : "?hata=1");
  return donusHtml(ok, ok ? "Giriş tamam" : "Giriş tamamlanamadı", '<a href="' + git + '">Dipbu\'ya dön</a><p>Bu pencereyi kapat.</p>',
    'var h=document.documentElement,a=' + (kaynak === "i" ? "true" : "/Android/i.test(navigator.userAgent)") + ';h.className=a?"a bos":"i";if(a){location.href="' + git + '";setTimeout(function(){h.className="a"},1200)}');
}
function donusHtml(ok, baslik, ic, js) {
  const html = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + baslik + ' · Dipbu</title>' +
    '<style>body{margin:0;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;display:grid;place-items:center;min-height:100vh;color:#000;background:#fff}main{padding:24px;text-align:center}h1{font-size:22px;margin:0 0 6px}p{margin:0;color:#6b6b73}a{display:inline-block;margin-top:14px;padding:12px 24px;border-radius:999px;background:#000;color:#fff;text-decoration:none;font-weight:600}.bos main{visibility:hidden}.a p,.i a{display:none}</style></head>' +
    '<body><main><h1>' + baslik + '</h1>' + ic + '</main><script>' + js + '</script></body></html>';
  return new Response(html, { status: ok ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
export async function uyeDonus(req, env, url, cevap, izinli) {
  if (!env.UYE) return cevap({ hata: "Üyelik şu an kapalı." }, 503, izinli);
  const p = url.pathname;
  if (p === "/uye/donus/sonuc" && req.method === "GET") {
    if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
    const istek = url.searchParams.get("istek") || ""; if (!istekGecerli(istek)) return cevap({ hata: "Geçersiz istek." }, 400, izinli);
    const v = await env.UYE.get(env.UYE.idFromName("donus:" + istek)).donusAl();
    return cevap(v || { bekliyor: true }, 200, izinli);
  }
  const s = p === "/uye/donus/google" ? "google" : p === "/uye/donus/apple" ? "apple" : "";
  if (!s || req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
  let f = null; try { f = await req.formData(); } catch (e) {}
  const [istek, kaynak] = String((f && f.get("state")) || "").split("."), token = String((f && f.get("id_token")) || "");
  if (!istekGecerli(istek || "") || !token || token.length > 8000) return donusSayfasi(false, kaynak);
  let ic = null; try { ic = await belgeDenetle(env, s, token); } catch (e) {}
  if (!ic || (ic.nonce && ic.nonce !== istek)) return donusSayfasi(false, kaynak);
  let ad = ""; if (s === "apple") try { const u = JSON.parse(String(f.get("user") || "{}")); ad = [u.name && u.name.firstName, u.name && u.name.lastName].filter(Boolean).join(" ").slice(0, 60); } catch (e) {}
  await env.UYE.get(env.UYE.idFromName("donus:" + istek)).donusYaz({ saglayici: s, token, ad, kod: s === "apple" && f.get("code") ? (url.kok || url.origin) + "/uye/donus/apple|" + String(f.get("code")).slice(0, 2000) : "" });
  return donusSayfasi(true, kaynak, istek);
}
