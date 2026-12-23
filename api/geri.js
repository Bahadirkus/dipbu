/* Yönetimden üye kaydını geri yükleme (yonetim.html > Üyeler > üye penceresi). İki ayrı kayıt, iki ayrı yol:
     hak  : jeton ve Plus (api/hak.js Defter). Defter bütün üyeler için tek nesnedir, tamamı geri alınmaz. Her gün değişen üyelerin jeton ve
            Plus hâli "hesap_gun" tablosuna yazılır; yalnızca seçilen üye o güne döner. O günden sonraki satın alma, iade ve kodlar hesaba katılır.
     veri : favoriler, kombinler, kişiler ve AI sohbetleri (api/uye.js Uye). Her üyenin kendi nesnesidir; Cloudflare'in 30 günlük geçmişinden
            (point-in-time recovery) nesnenin tamamı o ana döner. Sürüm numarası ileri alınır ki telefonlar geri gelen hâli eski sanmasın.
   İki adım: POST /hak/yonetim/uyegeri { no, gun, ne } yalnızca ne olacağını gösterir ve 10 dakikalık onay verir; { onay } uygular.
   Uygulanan her geri yükleme 30 gün içinde geri alınabilir: { al: <kayıt no> }.
   geriDene: gerçek üyeye dokunmadan deneme nesnesinde aynı yolu çalıştırır (haftada bir kendiliğinden; sonucu yönetimde görünür). */
const GUN = 864e5, bekle = ms => new Promise(r => setTimeout(r, ms));
export const gunBasi = g => /^\d{4}-\d{2}-\d{2}$/.test(String(g || "")) ? Date.parse(g + "T00:00:00+03:00") || 0 : 0;
export const DENEME = "__geri_deneme__";

async function dayan(is) { let h; for (let i = 0; i < 6; i++) { try { return await is(); } catch (e) { h = e; await bekle(300 * (i + 1)); } } throw h; }   // yeniden başlayan nesne ilk isteği düşürebilir
// Nesneyi "yer"e (zaman ya da yer imi) döndürür; sonuç tutmazsa kendiliğinden eski hâline alır
async function nesneDon(env, ad, yer) {
  const N = () => env.UYE.get(env.UYE.idFromName(ad)), don = async (y, zorla) => { const i = await dayan(() => N().geriHazirla(y, zorla)); if (!i.hata) try { await N().geriBasla(); } catch (e) {} return i; };   // geriBasla nesneyi kapatır: hata beklenen sonuçtur
  const i = await don(yer); if (i.hata) return i;
  const r = await dayan(() => N().geriBitir(i));
  if (!r.hata) return Object.assign(r, { once: i.once });
  await don(i.once, true); await dayan(() => N().profilOku()); return r;
}

export async function geriIstek(env, D, g, kombinKanca) {
  try {
    if (g.al !== undefined) {   // geri yüklemeyi geri al
      const r = await D.geriKayit(g.al); if (r.hata) return r;
      if (r.ne === "hak") return D.geriAlHak(r.id);
      const s = await nesneDon(env, r.kim.slice(2), r.yer); if (s.hata) return s;
      await D.geriBitti(r.id, r.no, "Geri yükleme geri alındı"); await haber(env, r.kim, kombinKanca); return { ok: true, say: s.say };
    }
    if (g.onay) {
      const o = await D.geriOnay(String(g.onay)); if (o.hata || o.ne === "hak") return o;
      const s = await nesneDon(env, o.kim.slice(2), gunBasi(o.gun)); if (s.hata) return s;
      await D.geriYaz(o, s.once); await haber(env, o.kim, kombinKanca); return { ok: true, say: s.say };
    }
    if (g.ne !== "hak" && g.ne !== "veri") return { hata: "Neyin geri yükleneceğini seç." };
    const t = gunBasi(g.gun); if (!t || t > Date.now() || Date.now() - t > 29 * GUN) return { hata: "Son 29 günden bir gün seç." };
    return D.geriBak(g.no, g.gun, g.ne, async kim => env.UYE.get(env.UYE.idFromName(kim.slice(2))).geriSay());
  } catch (e) { return { hata: "Geri yükleme yapılamadı: " + String((e && e.message) || e).slice(0, 120) }; }
}
// Favori kombin fiyat alarmları da dönen hâle göre izlensin; hatası geri yüklemeyi bozmaz
async function haber(env, kim, kanca) { try { if (kanca) await kanca(env, kim.slice(2), await env.UYE.get(env.UYE.idFromName(kim.slice(2))).bildirimVeri()); } catch (e) {} }

export async function geriDene(env, D, ara = 4000) {
  const N = () => env.UYE.get(env.UYE.idFromName(DENEME)), oku = async () => ((await dayan(() => N().bildirimVeri())) || { like: [] }).like.map(x => x[0]).join(), s = { t: Date.now(), ok: false, hata: "" };
  try {
    await N().denemeYaz("ilk"); await bekle(ara); const an = Date.now(); await bekle(ara); await N().denemeYaz("son");
    const r = await nesneDon(env, DENEME, an); if (r.hata) throw new Error(r.hata);
    const a = await oku(); if (a !== "ilk") throw new Error("eski hâl gelmedi (" + a + ")");
    const b = await nesneDon(env, DENEME, r.once); if (b.hata) throw new Error(b.hata);
    const c = await oku(); if (c !== "son") throw new Error("geri alma çalışmadı (" + c + ")");
    s.ok = true;
  } catch (e) { s.hata = String((e && e.message) || e).slice(0, 120); }
  if (D) await D.ayarYaz("geriDene", JSON.stringify(s)); return s;
}
export async function geriDeneOku(D) { try { return JSON.parse(await D.ayarOku("geriDene")) || null; } catch (e) { return null; } }
// Haftada bir; başarısızsa ertesi gün yeniden
export async function geriTik(env, D, t = Date.now()) { const s = await geriDeneOku(D); if (s && t - s.t < (s.ok ? 7 : 1) * GUN) return null; return geriDene(env, D); }
