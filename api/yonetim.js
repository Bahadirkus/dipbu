/* Yönetim parolası (yonetim.html ve yonetim-bildirim.html): bütün /hak/yonetim/ ve /bildirim/yonetim/ uçlarının tek kapısı.
   Parola hiçbir yerde durmaz; tuzlu ve yavaş özeti yalnızca Worker'ın gizli değişkeninde (YONETIM_PAROLA_OZETI, biçim: api/ozet.js).
   Gizli değişken boşsa ya da biçimi bozuksa kapı KAPALIDIR (403). Eski tek SHA-256 özeti (YONETIM_OZETI) artık hiç okunmaz. */
import { ozetVar, ozetUyar, denemeSiniri, COK_SIK } from "./ozet.js";
export const yonetimAcik = env => ozetVar(env && env.YONETIM_PAROLA_OZETI);
// Doğrulanmış parola bu Worker kopyasının belleğinde özet olarak hatırlanır: sayfanın her isteğinde 600.000 tur dönmesin
let ONAY = "";
/* Döner: "" (izinli) ya da ret nedeni; çağıran 403 verir. Yanlış deneme hem yavaş hem sınırlı: aynı adresten dakikada 8. */
export async function yonetimRet(req, env) {
  const p = req.headers.get("x-dipbu-yonetim") || "";
  if (!yonetimAcik(env)) return "Yönetim kapalı: sunucuda parola tanımlı değil.";
  if (!p || p.length > 200) return "Yönetim parolası yanlış.";
  const iz = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.YONETIM_PAROLA_OZETI + "|" + p)))].join(".");
  if (ONAY && iz === ONAY) return "";
  if (!(await denemeSiniri(req, env, "yonetim"))) return COK_SIK;
  if (!(await ozetUyar(env.YONETIM_PAROLA_OZETI, p))) return "Yönetim parolası yanlış.";
  ONAY = iz; return "";
}
