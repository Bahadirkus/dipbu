/* Parola ve kod özetleri: tuzlu ve yavaş, yalnızca Worker'ın gizli değişkenlerinde (depo herkese açık; özet depoya yazılmaz).
     YONETIM_PAROLA_OZETI  yönetim parolası (api/yonetim.js)
     INCELEME_KOD_OZETI    mağaza inceleme kodu, TEST_KOD_OZETI  deneme kodu (api/hak.js /hak/davet)
   PBKDF2-HMAC-SHA256, 600.000 tur. Cloudflare bir çağrıda en çok 100.000 tura izin verdiği için altı kez zincirlenir (her turun
   çıktısı sonrakinin girdisi, tuz aynı). Biçim: pbkdf2-sha256$100000x6$<tuz, 32 hex>$<özet, 64 hex>
   Üretmek için: tools/yonetim-parola.html (tarayıcıda, ağa çıkmaz). Değişken yoksa, boşsa ya da biçimi başkaysa hiçbir değer uymaz. */
const BICIM = /^pbkdf2-sha256\$100000x6\$([0-9a-f]{32})\$([0-9a-f]{64})$/;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const coz = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
const oku = kayit => BICIM.exec(String(kayit || "").trim());
export const ozetVar = kayit => !!oku(kayit);

async function ozetle(deger, tuzHex) {
  let g = new TextEncoder().encode(deger);
  for (let i = 0; i < 6; i++) g = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: coz(tuzHex), iterations: 100000 }, await crypto.subtle.importKey("raw", g, "PBKDF2", false, ["deriveBits"]), 256));
  return hex(g);
}
export async function ozetUyar(kayit, deger) {
  const m = oku(kayit); if (!m || !deger) return false;
  const o = await ozetle(deger, m[1]); let f = 0; for (let i = 0; i < 64; i++) f |= o.charCodeAt(i) ^ m[2].charCodeAt(i);
  return f === 0;
}
// Yavaş denetim sınırsız denenemez: aynı adresten dakikada 8 (bağlama yoksa sınır atlanır). Döner: denenebilir mi
export async function denemeSiniri(req, env, ad) {
  if (!env.RL) return true;
  const { success } = await env.RL.limit({ key: ad + ":" + (req.headers.get("cf-connecting-ip") || "x") }); return success;
}
export const COK_SIK = "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene.";

/* Emülatör denemesinin süreli kodu (GECICI_KOD_OZETI = "<bitiş, ms>|<özet>"): .github/workflows/android-deneme.yml her denemede rastgele
   üretir, hiçbir yere yazmaz, deneme bitince değişkeni siler. Silinmese de süresi dolunca (en çok 3 saat) hiçbir kod uymaz. İnceleme kodu gibi o cihaza
   30 gün Plus açar. */
const gecici = env => { const [b, o] = String(env.GECICI_KOD_OZETI || "").split("|"), k = +b - Date.now(); return k > 0 && k <= 3 * 3600e3 ? o : ""; };

/* Mağaza inceleme kodu ve deneme kodu. İkisi de en az 16 karakterdir: kısa kupon ve hediye kodları bu yavaş denetime hiç girmez.
   Döner: "test" · "inceleme" · "" (bu iki koddan biri değil) · "sinir" (çok sık deneme) */
export async function ozelKod(req, env, kod) {
  if (!/^[A-Z0-9_-]{16,24}$/.test(kod) || !(ozetVar(env.TEST_KOD_OZETI) || ozetVar(env.INCELEME_KOD_OZETI) || ozetVar(gecici(env)))) return "";
  if (!(await denemeSiniri(req, env, "kod"))) return "sinir";
  if (await ozetUyar(env.TEST_KOD_OZETI, kod)) return "test";
  return (await ozetUyar(env.INCELEME_KOD_OZETI, kod)) || (await ozetUyar(gecici(env), kod)) ? "inceleme" : "";
}
