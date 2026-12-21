/* Yönetim parolası (yonetim.html ve yonetim-bildirim.html): bütün /hak/yonetim/ ve /bildirim/yonetim/ uçlarının tek kapısı.

   Parola hiçbir yerde durmaz. Özeti yalnızca Worker'ın gizli değişkeninde (YONETIM_PAROLA_OZETI); depoda, yayın kaydında ve
   wrangler.toml'da yoktur. Özet tuzlu ve yavaştır: PBKDF2-HMAC-SHA256, 600.000 tur. Cloudflare bir çağrıda en çok 100.000 tura izin
   verdiği için altı kez zincirlenir (her turun çıktısı sonrakinin girdisi, tuz aynı).
   Biçim: pbkdf2-sha256$100000x6$<tuz, 32 hex>$<özet, 64 hex> · üretmek için: tools/yonetim-parola.html (tarayıcıda, ağa çıkmaz).

   Gizli değişken boşsa ya da biçimi bozuksa kapı KAPALIDIR (403). Eski tek SHA-256 özeti (YONETIM_OZETI) artık hiç okunmaz. */
const BICIM = /^pbkdf2-sha256\$100000x6\$([0-9a-f]{32})\$([0-9a-f]{64})$/;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const coz = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
export const yonetimAcik = env => BICIM.test(String((env && env.YONETIM_PAROLA_OZETI) || "").trim());

export async function parolaOzeti(parola, tuzHex) {
  let g = new TextEncoder().encode(parola);
  for (let i = 0; i < 6; i++) g = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: coz(tuzHex), iterations: 100000 }, await crypto.subtle.importKey("raw", g, "PBKDF2", false, ["deriveBits"]), 256));
  return hex(g);
}
// Doğrulanmış parola bu Worker kopyasının belleğinde özet olarak hatırlanır: sayfanın her isteğinde 600.000 tur dönmesin
let ONAY = "";
/* Döner: "" (izinli) ya da ret nedeni; çağıran 403 verir. Yanlış deneme hem yavaş hem sınırlı: aynı adresten dakikada 8. */
export async function yonetimRet(req, env) {
  const kayit = String((env && env.YONETIM_PAROLA_OZETI) || "").trim(), m = BICIM.exec(kayit), p = req.headers.get("x-dipbu-yonetim") || "";
  if (!m) return "Yönetim kapalı: sunucuda parola tanımlı değil.";
  if (!p || p.length > 200) return "Yönetim parolası yanlış.";
  const iz = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(kayit + "|" + p)));
  if (ONAY && iz === ONAY) return "";
  if (env.RL) { const { success } = await env.RL.limit({ key: "yonetim:" + (req.headers.get("cf-connecting-ip") || "x") }); if (!success) return "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene."; }
  const o = await parolaOzeti(p, m[1]); let f = 0; for (let i = 0; i < 64; i++) f |= o.charCodeAt(i) ^ m[2].charCodeAt(i);
  if (f) return "Yönetim parolası yanlış.";
  ONAY = iz; return "";
}
