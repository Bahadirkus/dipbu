/* Yönetimden mağaza ekleme (yonetim.html "Mağaza ekle"): iş GitHub'da çalışır (.github/workflows/magaza.yml), burası yalnızca başlatır ve sonucu okur.
   Feed adresinin kişiye özel kısmı hiçbir yere yazılmaz ve gönderilmez: yalnızca sonundaki ad alınır; adresin kendisi GitHub'ın gizli değişkenindedir.
     GET  /hak/yonetim/magazalar                       → { denemeler, suren: { ad, t } | null, son: { ad, ok, t } | null }
     POST /hak/yonetim/magaza { is: "dene", adres, ad } · { is: "ekle" | "kapat", slug } */
const DEPO = "https://api.github.com/repos/Bahadirkus/dipbu/actions/workflows/magaza.yml", RAPOR = "https://raw.githubusercontent.com/Bahadirkus/dipbu/magaza-deneme/denemeler.json";
const GUN = 864e5, DK = 6e4, trDk = t => Math.floor((t + 3 * 36e5) % GUN / DK), GUNDE = 6, AYNI = 3;
// Fiyat okuması ve yayını sürerken ana dala dokunulmaz (TR 23.45-01.15, 11.45-13.15)
export const mesgul = t => { const d = trDk(t); return d >= 1425 || d < 75 || (d >= 705 && d < 795); };
export function slugOku(adres) {
  const s = String(adres || "").trim(), m = /^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/([a-z0-9][a-z0-9-]{1,40})\.xml$/i.exec(s) || /^([a-z0-9][a-z0-9-]{1,40})(?:\.xml)?$/i.exec(s);
  return m ? m[1].toLowerCase() : "";
}
const bas = env => ({ accept: "application/vnd.github+json", "user-agent": "dipbu-api", authorization: "Bearer " + String(env.GITHUB_ANAHTAR).trim() });
async function calisan(env, cek) {
  const r = await cek(DEPO + "/runs?per_page=5", { headers: bas(env) }).then(r => r.ok ? r.json() : null).catch(() => null), l = ((r && r.workflow_runs) || []), k = x => ({ ad: String(x.display_title || "").slice(0, 80), t: Date.parse(x.created_at) || 0 });
  const s = l.find(x => x.status !== "completed"), b = l.find(x => x.status === "completed"); return { suren: s ? k(s) : null, son: b ? Object.assign(k(b), { ok: b.conclusion === "success" }) : null };
}
const denemeOku = (cek, simdi) => cek(RAPOR + "?t=" + simdi, { headers: { "user-agent": "dipbu-api" } }).then(r => r.ok ? r.json() : []).then(l => Array.isArray(l) ? l : []).catch(() => []);
export async function magazaListe(env, simdi = Date.now(), cek = fetch) {
  if (!env.GITHUB_ANAHTAR) return { denemeler: [], suren: null, son: null, hata: "Güncelleme anahtarı girilmemiş." };
  const [denemeler, c] = await Promise.all([denemeOku(cek, simdi), calisan(env, cek)]); return Object.assign({ denemeler }, c);
}
export async function magazaIstek(env, D, g, simdi = Date.now(), cek = fetch) {
  const is = g && g.is; if (!/^(dene|ekle|kapat)$/.test(is || "")) return { hata: "Geçersiz istek." };
  if (!env.GITHUB_ANAHTAR) return { hata: "Güncelleme anahtarı girilmemiş." };
  const slug = slugOku(is === "dene" ? g.adres : g.slug), ad = String(g.ad || "").replace(/\s+/g, " ").trim(); if (!slug) return { hata: "Feed adresi https://feed.reklamaction.com/… ile başlayıp .xml ile bitmeli." };
  if (is === "dene" && !/^[\p{L}\p{N}][\p{L}\p{N} &.'’+-]{0,39}$/u.test(ad)) return { hata: "Mağazanın adını yaz (en çok 40 harf)." };
  if (is !== "dene" && mesgul(simdi)) return { hata: "Şu an fiyatlar güncelleniyor. 01.15 ya da 13.15'ten sonra yeniden dene." };
  const c = await calisan(env, cek); if (c.suren) return { hata: "Bir mağaza işi sürüyor; bitince yeniden dene." };
  if (is !== "dene") { const r = (await denemeOku(cek, simdi)).find(x => x.slug === slug); if (!r) return { hata: "Önce mağazayı dene." };
    if (is === "ekle" && !r.uygun) return { hata: "Deneme geçmedi; mağaza eklenemez." };
    if (is === "ekle" && simdi - Date.parse(r.at) > 2 * GUN) return { hata: "Deneme 2 günden eski. Yeniden dene, sonra ekle." }; }
  // Aynı feed'e günde en çok 15 istek sınırı var: deneme günde 6, aynı mağazaya 3
  let S = {}; try { S = JSON.parse(await D.ayarOku("magazaDeneme")) || {}; } catch (e) {}
  const l = (S.l || []).filter(x => simdi - x[1] < GUN); if (is === "dene" && (l.length >= GUNDE || l.filter(x => x[0] === slug).length >= AYNI)) return { hata: "Bugünlük deneme sınırı doldu. Yarın yeniden dene." };
  const r = await cek(DEPO + "/dispatches", { method: "POST", headers: bas(env), body: JSON.stringify({ ref: "main", inputs: { is, slug, ad: is === "dene" ? ad : "" } }) }).catch(() => null);
  if (!r || !r.ok) return { hata: "GitHub işi başlatmadı" + (r ? " (" + r.status + ")" : "") + ". Biraz sonra yeniden dene." };
  if (is === "dene") { l.push([slug, simdi]); await D.ayarYaz("magazaDeneme", JSON.stringify({ l })); }
  return { ok: true };
}
