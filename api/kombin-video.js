/* Yönetim > Kombinler: günün kombin videoları paylaşılmadan önce izlenir, istenirse o günün paylaşımı durdurulur.
   Videoyu sosyal.yml üretir ve "kombin-<gün>-<yuva>" adıyla GitHub'da saklar (14 gün); buradan yalnızca yönetim parolasıyla okunur.
     GET  /hak/yonetim/kombinvideo                → { gun, acik, l: [{ yuva, saat, kalan, video, t, dur, hazir }] }   (hazir: Buffer'da iki hesaba da zamanlandı)
     GET  /hak/yonetim/kombinvideo/<yuva>.mp4     → bugünün en son üretilen videosu
     POST /hak/yonetim/kombinvideo { yuva, dur }  → bugün paylaşma / yine paylaş
     POST /hak/yonetim/kombinvideo { eposta }     → "video hazır" bildirimi bu hesabın telefonuna gider; hemen bir deneme gönderilir, ulaşmazsa kaydedilmez ("sosyalKime"; e-posta saklanmaz)
   Durdurulan yuvalar GET /sosyal.json'dadır; tools/sosyal/uret.js her çalışmada okur, okuyamazsa hiçbir şey zamanlamaz. "sosyalDur" ayarı. */
import { SOSYAL_ACIK, SOSYAL_SAAT, sosyalBaslat, videoBul, videoIndir } from "./guncelleme.js";
const KAYIT = "https://raw.githubusercontent.com/Bahadirkus/dipbu/sosyal/durum.json", trGun = t => new Date(t + 108e5).toISOString().slice(0, 10);
const an = (gun, saat) => Date.parse(gun + "T" + saat + ":00+03:00");
export async function durOku(D, simdi = Date.now()) { let l = []; try { l = JSON.parse(await D.ayarOku("sosyalDur")) || []; } catch (e) {} return l.filter(k => k.slice(0, 10) >= trGun(simdi)); }
async function kimOku(D) { try { const l = JSON.parse(await D.ayarOku("sosyalKime")); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
// Seçilen hesaba gider; seçilmediyse ya da telefonu artık kayıtlı değilse öbür uyarılar gibi test hesabına
export async function videoHaber(env, D, o, B) { const kim = await kimOku(D); if (kim.length) { const r = await B.denemeGonder({ ...o, kim }); if (!r.hata) return r; } return B.denemeGonder(o); }
export async function kombinVideoKime(env, D, eposta, B, cek = fetch) {
  const kim = await D.epostaKim(eposta); if (!kim.length) return { hata: "Bu e-postayla üye yok. Dipbu uygulamasında giriş yaptığın adresi yaz." }; if (!B) return { hata: "Bildirimler şu an kapalı." };
  const r = await B.denemeGonder({ baslik: "Kombin videosu bildirimi açıldı", metin: "Her gün video hazır olunca buradan haber gelecek.", yol: "/", kim }); if (r.hata) return r;
  await D.ayarYaz("sosyalKime", JSON.stringify(kim)); return kombinVideoListe(env, D, Date.now(), cek);
}
export async function kombinVideoListe(env, D, simdi = Date.now(), cek = fetch, acik = SOSYAL_ACIK) {
  const gun = trGun(simdi), dur = await durOku(D, simdi), kayit = acik ? await cek(KAYIT + "?t=" + simdi, { headers: { "user-agent": "dipbu-api" } }).then(r => r.ok ? r.json() : {}).catch(() => ({})) : {};
  return { gun, acik, kime: (await kimOku(D)).length > 0, l: await Promise.all(Object.entries(SOSYAL_SAAT).map(async ([yuva, saat]) => { const v = await videoBul(env, gun, yuva, cek).catch(() => null), k = gun + "|" + yuva, ag = ((kayit.paket || {})[k] || {}).ag || {};
    return { yuva, saat, kalan: Math.round((an(gun, saat) - simdi) / 6e4), video: v ? v.id : 0, t: v ? v.t : 0, dur: dur.includes(k), hazir: Object.keys(ag).length >= 2 }; })) };
}
export async function kombinVideoIzle(env, yuva, simdi = Date.now(), cek = fetch) { const v = SOSYAL_SAAT[yuva] ? await videoBul(env, trGun(simdi), yuva, cek).catch(() => null) : null; return v ? videoIndir(env, v.id, cek).catch(() => null) : null; }
export async function kombinVideoDur(env, D, g, simdi = Date.now(), cek = fetch, acik = SOSYAL_ACIK) {
  const saat = SOSYAL_SAAT[g && g.yuva]; if (!saat) return { hata: "Geçersiz istek." };
  const gun = trGun(simdi), k = gun + "|" + g.yuva, kalan = (an(gun, saat) - simdi) / 6e4, dur = g.dur === true;
  if (kalan <= 0) return { hata: "Bugünün paylaşım saati geçti." }; if (acik && kalan < 7) return { hata: "Paylaşıma birkaç dakika kaldı, artık yetişmez. Gerekirse Instagram ve TikTok'tan silebilirsin." };
  const l = (await durOku(D, simdi)).filter(x => x !== k); if (dur) l.push(k); await D.ayarYaz("sosyalDur", JSON.stringify(l));
  // Video zamanlanmış olabilir: iş hemen başlatılır, durdurulanı Buffer'dan geri çeker, yeniden açılanı zamanlar
  if (acik && kalan <= 100 && !(await sosyalBaslat(env, cek))) return { hata: dur ? "Paylaşım durduruldu ama zamanlanan video geri çekilemedi. Birkaç dakika sonra yeniden dene." : "Paylaşım açıldı ama iş başlatılamadı. Birkaç dakika sonra yeniden dene." };
  return kombinVideoListe(env, D, simdi, cek, acik);
}
