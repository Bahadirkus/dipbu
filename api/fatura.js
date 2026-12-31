/* Cloudflare faturası (yonetim.html > Gelir). Ön ödemeli bakiye yoktur: kullanım dönem bitince faturalanır, sabit plan ücreti gelecek dönem için
   peşin alınır (developers.cloudflare.com/billing/understand/usage-based-billing).
     Anahtar varsa: Cloudflare'in kendi kaydı (GET /accounts/{hesap}/billable-usage, günde bir güncellenir; ücretsiz haklar düşülmüştür).
     Anahtar yoksa: kendi sayacımızdan TAHMİN (api/maliyet.js liste fiyatı, günlük ücretsiz nöron düşülür), takvim ayı için.
   Gizli değişken CF_FATURA_ANAHTAR: yalnız "Account > Billing > Read" yetkili anahtar. CF_HESAP: hesap numarası, api.yml yayında verir.
   Okunamayan sayı sıfır ya da tahmin diye gösterilmez; son okunan değer kendi tarihiyle kalır. */
const TR = 3 * 36e5, SAAT = 36e5, UCRETSIZ_USD = 0.11;   // günde 10.000 nöron x 0,011 $ / 1.000
export const SABIT_USD = 5;   // Workers Paid, ayda
const kurus = x => Math.round(x * 1e4) / 1e4;

// Aynı günün bir sonraki ayı; o ayda gün yoksa ayın son günü
export function birAySonra(t) {
  const d = new Date(t), g = d.getUTCDate(), s = new Date(t); s.setUTCDate(1); s.setUTCMonth(d.getUTCMonth() + 1);
  s.setUTCDate(Math.min(g, new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 0)).getUTCDate())); return +s;
}
const tur = r => { const a = (r.ServiceFamilyName || "") + " " + (r.ServiceName || ""); return /workers ai|neuron/i.test(a) ? "ai" : /image/i.test(a) ? "gorsel" : "diger"; };
// Cloudflare kaydı → { bas, kesim, son, ai, gorsel, diger, toplam } (dolar); biçimi beklenen gibi değilse null
export function faturaCoz(j) {
  const l = j && j.success === true && Array.isArray(j.result) ? j.result : null; if (!l || !l.length) return null;
  const o = { ai: 0, gorsel: 0, diger: 0 }; let bas = 0, son = 0;
  for (const r of l) {
    const b = Date.parse(r.BillingPeriodStart), s = Date.parse(r.ChargePeriodEnd), c = r.ContractedCost;
    if (!(b > 0) || !(s > 0) || typeof c !== "number" || !(c >= 0) || r.BillingCurrency !== "USD") return null;
    if (bas && b !== bas) return null;   // iki ayrı dönem toplanmaz
    bas = b; son = Math.max(son, s); o[tur(r)] += c;
  }
  const toplam = o.ai + o.gorsel + o.diger; for (const k in o) o[k] = kurus(o[k]);
  return Object.assign(o, { bas, kesim: birAySonra(bas), son, toplam: kurus(toplam) });
}
// gunler: [{ gun, usd }] → günlük ücretsiz hak düşülmüş tahmin
export const tahminUsd = gunler => kurus(gunler.reduce((t, g) => t + Math.max(0, g.usd - UCRETSIZ_USD), 0));

export async function faturaOku(env, D, simdi = Date.now(), cek = fetch) {
  if (!env.CF_FATURA_ANAHTAR || !env.CF_HESAP) {
    const ay = new Date(simdi + TR).toISOString().slice(0, 8) + "01", x = await D.aiGunler(ay);
    return { tahmini: true, sabit: SABIT_USD, bas: Math.max(Date.parse(ay + "T00:00:00+03:00"), x.bas), ai: tahminUsd(x.l) };
  }
  let E = {}; try { E = JSON.parse(await D.ayarOku("fatura")) || {}; } catch (e) {}
  if (simdi - (E.den || 0) >= (E.hata ? 6e4 : SAAT)) {
    E.den = simdi; E.hata = "";
    try {
      const r = await cek("https://api.cloudflare.com/client/v4/accounts/" + env.CF_HESAP + "/billable-usage", { headers: { authorization: "Bearer " + String(env.CF_FATURA_ANAHTAR).trim() }, signal: AbortSignal.timeout(8e3) });
      if (r.status === 401 || r.status === 403) E.hata = "anahtar geçersiz ya da yetkisi eksik";
      else { const f = r.ok ? faturaCoz(await r.json()) : null; if (f) { E.f = f; E.at = simdi; } else E.hata = r.ok ? "beklenen kayıt gelmedi" : "HTTP " + r.status; }
    } catch (e) { E.hata = "bağlantı kurulamadı"; }
    await D.ayarYaz("fatura", JSON.stringify(E));
  }
  // Dönemi bitmiş eski kayıt yeni dönemin borcu gibi gösterilmez
  return Object.assign({ tahmini: false, sabit: SABIT_USD, hata: E.hata || "" }, E.f && E.f.kesim > simdi ? Object.assign({ at: E.at }, E.f) : {});
}
