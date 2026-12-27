/* Google Play yenileme, iptal ve iadeleri (27 Aralık 2026). Play Console'da gerçek zamanlı bildirim kapalı olduğundan sunucu kendisi okur:
     yenileme: bitişi gelen abonelik Google'a sorulur (saatte iki kez; Plus'ı biten üye uygulamayı açınca hemen). Yenilendiyse yeni ödeme ve
               yeni bitiş yazılır; yenilenmediyse Plus zaten bitişinde kapanır.
     iade:     Voided Purchases listesi (son 30 gün) saatte bir baştan sona okunur; aynı iade ikinci kez işlenmez (satinUygula).
   Listede yalnız hakkı da geri alınan iadeler vardır; Play Console'dan "hakkı bırakarak" yapılan iade Google tarafından bildirilmez.
   https://developers.google.com/android-publisher/voided-purchases */
import { googleErisim, googleIslem } from "./hak.js";
const DK = 60e3, SAAT = 3600e3, GUN = 864e5;

// Sıradaki soru: süre dolunca, sonra seyrekleşerek (askıdaki ödeme günler sonra tamamlanabilir). Belirteç bitişten 60 gün sonra geçersizdir
export const sonrakiSoru = (t, bitis) => bitis > t ? bitis + DK : t - bitis < 2 * SAAT ? t + 10 * DK : t - bitis < 3 * GUN ? t + 3 * SAAT : t + GUN;

async function yenile(env, D, liste, t) {
  let hata = "";
  for (const a of liste) {
    try {
      const s = await googleIslem(env, a.urun, a.asil);
      if (s) { const kim = await D.satinHesabi(s.asil); if (kim) await D.satinUygula(kim, s, { yol: "bildirim" }); }
      await D.googleSoruldu(a.asil, s ? sonrakiSoru(t, Math.max(a.bitis, s.bitis || 0)) : t + 400 * GUN);   // null: Google bu aboneliği artık tanımıyor
    } catch (e) { hata = String((e && e.message) || e).slice(0, 120); await D.googleSoruldu(a.asil, t + SAAT); }
  }
  return hata;
}
export async function googleIade(env, D) {
  const tok = await googleErisim(env), kok = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" + encodeURIComponent(env.GOOGLE_PLAY_PAKET || "app.dipbu") + "/purchases/voidedpurchases?type=1";
  const no = []; let sayfa = "";
  for (let i = 0; i < 20; i++) {
    const r = await fetch(kok + (sayfa ? "&token=" + encodeURIComponent(sayfa) : ""), { headers: { authorization: "Bearer " + tok } }), j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error("Google iade listesi " + r.status); e.kod = 502; throw e; }
    for (const v of j.voidedPurchases || []) if (v.orderId) no.push(String(v.orderId));
    sayfa = (j.tokenPagination || {}).nextPageToken || ""; if (!sayfa) break;
  }
  let n = 0; for (let i = 0; i < no.length; i += 500) n += await D.googleIadeYaz(no.slice(i, i + 500)); return n;
}
export async function googleSatisTik(env, D, saatlik, t = Date.now()) {
  if (!env.GOOGLE_PLAY_SA) return;
  const hata = await yenile(env, D, await D.googleSorulacak(t), t); let iade = "";
  if (saatlik) { try { await googleIade(env, D); } catch (e) { iade = String((e && e.message) || e).slice(0, 120); } }
  if (saatlik || hata) await D.ayarYaz("google_satis", JSON.stringify({ t, hata: iade || hata }));
}
// Uygulama açılınca Plus'ı yeni bitmiş üye: sıradaki tur beklenmez
export async function googleUye(env, D, kim) {
  if (!env.GOOGLE_PLAY_SA) return false; const t = Date.now(), l = await D.googleSorulacak(t, kim); if (!l.length) return false; await yenile(env, D, l, t); return true;
}
export async function googleSatisOku(env, D) { let o = {}; try { o = JSON.parse(await D.ayarOku("google_satis") || "{}"); } catch (e) {} return { gecerli: !!(o.t && !o.hata), t: o.t || 0, hata: o.hata || "" }; }
