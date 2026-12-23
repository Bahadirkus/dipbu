/* Teslimat adresindeki e-postayı doğrulama (22 Aralık 2026): POST /eposta/kod { eposta } → 6 haneli kod gider; POST /eposta/dogrula { eposta, kod }.
   Üyelik gerekmez. Adres hiçbir yere yazılmaz: kod süresince ve günlük sınır için yalnızca anahtarlı özeti durur, 1 gün sonra silinir. Kod da özet
   olarak durur. Gönderim: Cloudflare Email Service ([[send_email]] EMAIL). Alan adı orada açılmadıysa, günlük kota dolduysa { kapali: true } döner;
   uygulama o zaman ödemeye geçirmez, yeniden denetir (eski paketler adresi ikinci kez yazdırır). */
import { DurableObject } from "cloudflare:workers";
const DK = 60e3, GUN = 864e5, KOD_SURE = 10 * DK, BEKLE = DK, DENEME = 5;
const SINIR = { e: 5, c: 10, i: 40, t: 1500 };   // günde: aynı adrese, aynı cihazdan, aynı ağdan (mobil hatlar ortak adres kullanır), toplam
const EPOSTA = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const ozetle = async (gizli, s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(gizli + "|" + s))), b => b.toString(16).padStart(2, "0")).join("");
const rastgeleKod = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294000000); return String(a[0] % 1000000).padStart(6, "0"); };

export class Dogrula extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); const q = s => ctx.storage.sql.exec(s);
    q("CREATE TABLE IF NOT EXISTS gizli (k INTEGER PRIMARY KEY, v TEXT NOT NULL)");
    q("CREATE TABLE IF NOT EXISTS kod (e TEXT PRIMARY KEY, h TEXT NOT NULL, t INTEGER NOT NULL, deneme INTEGER NOT NULL DEFAULT 0)");
    q("CREATE TABLE IF NOT EXISTS istek (t INTEGER NOT NULL, k TEXT NOT NULL)");
    q("CREATE INDEX IF NOT EXISTS istek_k ON istek (k, t)");
    ctx.storage.sql.exec("INSERT OR IGNORE INTO gizli (k, v) VALUES (1, ?)", Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join(""));
    this.g = ctx.storage.sql.exec("SELECT v FROM gizli WHERE k = 1").one().v;
  }
  sil() { const s = Date.now() - GUN; this.ctx.storage.sql.exec("DELETE FROM istek WHERE t < ?", s); this.ctx.storage.sql.exec("DELETE FROM kod WHERE t < ?", Date.now() - KOD_SURE); }
  async alarm() { this.sil(); if (this.ctx.storage.sql.exec("SELECT 1 FROM istek LIMIT 1").toArray().length) await this.ctx.storage.setAlarm(Date.now() + 6 * 36e5); }
  // Yeni kod: { kod } ya da { bekle: sn } (kod az önce gitti) ya da { dolu: 1 }
  async iste(eposta, cihaz, ip) {
    const e = await ozetle(this.g, "e:" + eposta), anahtar = { e: "e:" + e, c: cihaz ? "c:" + await ozetle(this.g, cihaz) : "", i: ip ? "i:" + await ozetle(this.g, ip) : "", t: "t" };
    const kod = rastgeleKod(), h = await ozetle(this.g, e + kod);
    if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + 6 * 36e5);
    // Buradan sonra bekleme yok: sayma ve yazma tek adımda olur
    const q = (s, ...a) => this.ctx.storage.sql.exec(s, ...a), simdi = Date.now(); this.sil();
    const son = q("SELECT MAX(t) AS t FROM istek WHERE k = ?", anahtar.e).one().t;
    if (son && simdi - son < BEKLE) return { bekle: Math.ceil((BEKLE - simdi + son) / 1000) };
    for (const a in anahtar) if (anahtar[a] && q("SELECT COUNT(*) AS n FROM istek WHERE k = ?", anahtar[a]).one().n >= SINIR[a]) return { dolu: a };
    for (const a in anahtar) if (anahtar[a]) q("INSERT INTO istek (t, k) VALUES (?, ?)", simdi, anahtar[a]);
    q("INSERT OR REPLACE INTO kod (e, h, t, deneme) VALUES (?, ?, ?, 0)", e, h, simdi);
    return { kod };
  }
  // Gönderilemeyen kod silinir ve bir dakika beklenmez (günlük cihaz, ağ ve toplam sayısı kalır)
  async geri(eposta) { const e = await ozetle(this.g, "e:" + eposta), q = (s, ...a) => this.ctx.storage.sql.exec(s, ...a);
    q("DELETE FROM kod WHERE e = ?", e); q("DELETE FROM istek WHERE k = ? AND t = (SELECT MAX(t) FROM istek WHERE k = ?)", "e:" + e, "e:" + e); }
  async bak(eposta, kod) {
    const e = await ozetle(this.g, "e:" + eposta), h = await ozetle(this.g, e + kod), q = (s, ...a) => this.ctx.storage.sql.exec(s, ...a);
    const r = q("SELECT h, t, deneme FROM kod WHERE e = ?", e).toArray()[0];
    if (!r || Date.now() - r.t > KOD_SURE || r.deneme >= DENEME) return "bitti";
    if (r.h !== h) { q("UPDATE kod SET deneme = deneme + 1 WHERE e = ?", e); return r.deneme + 1 >= DENEME ? "bitti" : "yanlis"; }
    q("DELETE FROM kod WHERE e = ?", e); return "ok";
  }
}

const KAPALI = ["E_SENDER_NOT_VERIFIED", "E_SENDER_DOMAIN_NOT_AVAILABLE", "E_SENDER_DOMAIN_NOT_CONFIGURED", "E_EMAIL_SENDING_NOT_READY", "E_RECIPIENT_NOT_ALLOWED", "E_RECIPIENT_PLAN_RESTRICTED", "E_ACCOUNT_SUSPENDED", "E_DAILY_LIMIT_EXCEEDED"];
export async function epostaIstek(req, env, url, cevap, izinli) {
  const kapali = () => cevap({ kapali: true, hata: "Kod şu an gönderilemiyor." }, 503, izinli);
  if (req.method !== "POST" || (url.pathname !== "/eposta/kod" && url.pathname !== "/eposta/dogrula")) return cevap({ hata: "yok" }, 404, izinli);
  if (!env.DOGRULA || !env.EMAIL) return kapali();
  const ip = req.headers.get("cf-connecting-ip") || "", c = String(req.headers.get("x-dipbu-cihaz") || ""), cihaz = /^[A-Za-z0-9_-]{16,64}$/.test(c) ? c : "";
  let g; try { const ham = await req.text(); if (ham.length > 1000) throw 0; g = JSON.parse(ham); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
  const eposta = String((g && g.eposta) || "").trim().toLowerCase();
  if (eposta.length > 120 || !EPOSTA.test(eposta)) return cevap({ hata: "E-posta adresini kontrol et (ör. ad@ornek.com)." }, 400, izinli);
  if (/@privaterelay\.appleid\.com$/.test(eposta)) return cevap({ hata: "Bu, Apple'ın gizli adresi. Kendi e-postanı yaz." }, 400, izinli);
  const D = env.DOGRULA.get(env.DOGRULA.idFromName("dogrula"));
  try {
    if (url.pathname === "/eposta/dogrula") {
      const kod = String((g && g.kod) || "").replace(/\D/g, ""); if (kod.length !== 6) return cevap({ hata: "Kod 6 rakam olmalı." }, 400, izinli);
      const r = await D.bak(eposta, kod);
      return r === "ok" ? cevap({ ok: true }, 200, izinli) : cevap({ hata: r === "yanlis" ? "Kod yanlış. E-postandaki kodu yeniden yaz." : "Bu kodun süresi doldu. Yeni kod iste." }, 400, izinli);
    }
    const r = await D.iste(eposta, cihaz, ip);
    if (r.bekle) return cevap({ ok: true, bekle: r.bekle, onceki: true }, 200, izinli);   // az önce giden kod hâlâ geçerli
    if (r.dolu === "t") return kapali();
    if (r.dolu) return cevap({ hata: "Bugün çok fazla kod istendi. Yarın yeniden dene." }, 429, izinli);
    try {
      await env.EMAIL.send({ to: eposta, from: { email: env.EPOSTA_GONDEREN || "kod@dipbu.app", name: "Dipbu" }, subject: "Dipbu doğrulama kodun: " + r.kod,
        text: "Dipbu doğrulama kodun: " + r.kod + "\n\nKod 10 dakika geçerli. Teslimat adresine yazdığın e-postanın doğru olduğunu anlamak için gönderdik; siparişlerinin bilgisi bu adrese gelir.\n\nBu kodu sen istemediysen bu iletiyi görmezden gel.",
        html: '<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1d1d1f;max-width:460px"><p>Dipbu doğrulama kodun:</p><p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:12px 0">' + r.kod + "</p><p>Kod 10 dakika geçerli. Teslimat adresine yazdığın e-postanın doğru olduğunu anlamak için gönderdik; siparişlerinin bilgisi bu adrese gelir.</p><p style=\"color:#6e6e73;font-size:14px\">Bu kodu sen istemediysen bu iletiyi görmezden gel.</p></div>" });
    } catch (e) {
      const k = String((e && e.code) || ""); console.log("eposta gönderilemedi", k || String((e && e.name) || "hata"));   // adres yazılmaz
      await D.geri(eposta);
      if (KAPALI.includes(k)) return kapali();
      if (k === "E_RECIPIENT_SUPPRESSED" || k === "E_DELIVERY_FAILED" || k === "E_VALIDATION_ERROR") return cevap({ hata: "Bu adrese e-posta gönderilemedi. Adresi kontrol et." }, 400, izinli);
      return cevap({ hata: "Kod gönderilemedi. Bir dakika sonra yeniden dene." }, 502, izinli);
    }
    return cevap({ ok: true, bekle: BEKLE / 1000 }, 200, izinli);
  } catch (e) { return cevap({ hata: "Şu an bağlanılamadı. Biraz sonra yeniden dene." }, 500, izinli); }
}
