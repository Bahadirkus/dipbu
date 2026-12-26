/* Kendiliğinden izleme (saatte bir uyanır; hiçbir adımı elle iş istemez):
     1) günlük resmî dolar kuru: TCMB, hafta içi ~15.30'da yayımlar → yönetimdeki kur (elle kur girildiyse dokunmaz)
     2) Cloudflare'in model kapatma duyuruları: kullandığımız bir model listedeyse haber verir (duyurudan kapanmaya ~2 hafta)
     3) yazı ve fotoğraf modellerinin haftalık sınavı (api/yapay.js)
     4) bozulan mağaza (bir kez) ve tanınmayan ürün türleri (haftada bir): tools/feed/izle.js'in saydıkları
   Bildirim test hesabının cihazlarına, yalnızca TR 09-22 arasında gider; aynı olay ikinci kez gitmez. Durum yönetim sayfasında da yazar. */
import { YEDEK, kapandiMi } from "./yapay.js";
const GUN = 864e5, SAAT = 36e5, TR = 3 * SAAT, gunAd = t => new Date(t + TR).toISOString().slice(0, 10), trSaat = t => new Date(t + TR).getUTCHours();
const sayi = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, "."), KUR = "https://www.tcmb.gov.tr/kurlar/today.xml";
const DUYURU = "https://developers.cloudflare.com/changelog/rss/workers-ai.xml", RAPOR = "https://raw.githubusercontent.com/Bahadirkus/dipbu/main/tools/feed/last-run.json";
const oku = async (D, ad) => { try { return JSON.parse(await D.ayarOku(ad)) || {}; } catch (e) { return {}; } };
const kisaAd = m => m.split("/").pop();

// TCMB döviz satış kuru → { kur, tarih "GG.AA.YYYY" }; okunamazsa null
export function kurOku(xml) {
  const t = /<Tarih_Date[^>]*\sTarih="(\d{2}\.\d{2}\.\d{4})"/.exec(xml), b = /<Currency[^>]*\bKod="USD"[^>]*>([\s\S]*?)<\/Currency>/.exec(xml);
  const s = b && /<ForexSelling>([\d.]+)<\/ForexSelling>/.exec(b[1]), u = b && /<Unit>(\d+)<\/Unit>/.exec(b[1]), k = s && +s[1] / (+(u && u[1]) || 1);
  return t && k > 5 && k < 1000 ? { kur: Math.round(k * 1e4) / 1e4, tarih: t[1] } : null;
}
const coz = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
/* Duyurulardan kapanacak modeller. Bir satırda birden çok model varsa ilki kapanan, sonrakiler yerine önerilenlerdir ("eski → yeni").
   → [{ model, tarih: "2026-11-20" | "", bag, yayin }] */
export function duyuruOku(xml, modeller, simdi = Date.now()) {
  const l = [];
  for (const [, b] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const al = e => { const m = new RegExp("<" + e + "[^>]*>([\\s\\S]*?)</" + e + ">").exec(b); return m ? coz(m[1]) : ""; };
    const yayin = Date.parse(al("pubDate")), metin = al("title") + "\n" + (al("content:encoded") || "") + "\n" + al("description"); if (!(simdi - yayin < 150 * GUN)) continue;
    if (!/deprecat|retire|sunset|end[- ]of[- ]life/i.test(metin)) continue;
    const listeli = /<(li|tr)[\s>]/i.test(metin), gun = [...metin.matchAll(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})/g)].map(m => Date.parse(m[0] + " UTC")).filter(t => t > yayin).sort((x, y) => x - y);
    for (const s of metin.split(/<\/(?:li|p|tr|h\d)>|\n/i).flatMap(x => /<(li|t[dr])[\s>]/i.test(x) ? [x] : x.split(/(?<=[.!?:])\s/))) {
      const m = /@(?:cf|hf)\/[a-z0-9._/-]+[a-z0-9]/i.exec(s.replace(/<a [^>]*>/gi, "")); if (!m || !modeller.includes(m[0])) continue;
      // Liste dışındaki cümlede model yalnızca övülüyor ya da yerine öneriliyor olabilir: cümlenin kendisi kapanmadan söz etmeli
      if (!(listeli && /<(li|t[dr])[\s>]/i.test(s)) && !/deprecat|retire|sunset|end[- ]of[- ]life|stop/i.test(s)) continue;
      if (!l.some(x => x.model === m[0])) l.push({ model: m[0], tarih: gun.length ? new Date(gun[0]).toISOString().slice(0, 10) : "", bag: al("link").trim(), yayin });
    }
  }
  return l;
}

/* K: { modeller: hepsi, foto: asıl, yazi: asıl, sina(is, model) → true/false (hata atabilir) } */
export async function izlemeTik(env, D, gonder, K, simdi = Date.now(), cek = fetch) {
  if (!D) return null;
  const E = await oku(D, "izleme"), bugun = gunAd(simdi), al = u => cek(u, { headers: { "user-agent": "dipbu-api" }, signal: AbortSignal.timeout(20e3) }).then(r => r.ok ? r.text() : "").catch(() => "");
  const yaz = () => D.ayarYaz("izleme", JSON.stringify(E));
  // 1) kur: 16.00'dan sonra günde bir; alınamazsa sonraki uyanışlarda, günde en çok 6 deneme
  if (E.kurGun !== bugun && trSaat(simdi) >= 16 && (E.kurDen || {})[bugun] !== 6) {
    E.kurDen = { [bugun]: ((E.kurDen || {})[bugun] || 0) + 1 };
    const k = kurOku(await al(KUR));
    if (k) { const eski = E.kur;
      // Bir günde %20'den çok oynayan kur yanlış okunmuş olabilir: ertesi gün de aynı düzeydeyse kabul edilir
      if (!eski || Math.abs(k.kur / eski - 1) <= .2 || (E.kurAday && Math.abs(k.kur / E.kurAday - 1) <= .05)) { E.kur = k.kur; E.kurTarih = k.tarih; E.kurAt = simdi; delete E.kurAday; await D.kurResmi(k.kur, k.tarih); } else E.kurAday = k.kur;
      E.kurGun = bugun; }
  }
  // 2) kapanma duyuruları: günde bir; okunamazsa sonraki uyanışta, günde en çok 6 deneme
  if (E.duyuruGun !== bugun && (E.duyuruDen || {})[bugun] !== 6) {
    E.duyuruDen = { [bugun]: ((E.duyuruDen || {})[bugun] || 0) + 1 };
    const x = await al(DUYURU); if (/<rss[\s>]/.test(x) && /<item>/.test(x)) { E.duyuru = duyuruOku(x, K.modeller, simdi); E.duyuruGun = bugun; E.duyuruAt = simdi; }
  }
  // 3) sınav: geçen model haftada bir, geçemeyen ya da yeni model günde bir; uyanış başına en çok 2 model
  { const S = await oku(D, "yz_sinav"), sira = []; let n = 0;
    for (const is of ["foto", "yazi", "kur"].filter(i => K[i])) for (const m of [...new Set([K[is], ...YEDEK[is]])]) sira.push([is, m]);
    for (const [is, m] of sira) {
      const a = is + "|" + m, e = S[a] || {}; if (n >= 2 || simdi - (e.t || 0) < (e.ok ? 7 : 1) * GUN - SAAT / 2) continue; n++;
      let ok = false, neden = ""; try { ok = await K.sina(is, m); if (!ok) neden = "beklenen cevabı vermedi"; } catch (x) { neden = String((x && x.message) || x).slice(0, 120);
        if (kapandiMi(x) && m === K[is]) { const k = await oku(D, "yz_kapali"); if (!k[m]) { k[m] = simdi; await D.ayarYaz("yz_kapali", JSON.stringify(k)); } } }
      S[a] = { ok, t: simdi, neden, n: ok ? 0 : (e.n || 0) + 1 };
    }
    for (const a in S) if (!sira.some(([i, m]) => i + "|" + m === a)) delete S[a];
    if (n) await D.ayarYaz("yz_sinav", JSON.stringify(S));
    // Yeniden açılan (sınavını geçen) ya da artık kullanılmayan model "kapandı" listesinden çıkar
    const Y = await oku(D, "yz_kapali"), cik = Object.keys(Y).filter(m => !K.modeller.includes(m) || Object.entries(S).some(([a, e]) => a.endsWith("|" + m) && e.ok && e.t > Y[m]));
    if (cik.length) { for (const m of cik) delete Y[m]; await D.ayarYaz("yz_kapali", JSON.stringify(Y)); }
  }
  // 4) mağazalar ve türler: son okumanın kaydından
  { const x = await al(RAPOR + "?t=" + simdi); let j = null; try { j = JSON.parse(x); } catch (e) {}
    if (j && j.izle) { E.bozuk = Object.entries(j.izle.m || {}).filter(e => e[1].d).map(([s, e]) => Object.assign({ s }, e.d)); E.tur = j.izle.t || { n: 0, l: [] }; E.raporAt = j.at; } }
  // Haberler
  if (trSaat(simdi) >= 9 && trSaat(simdi) < 22) {
    const git = E.gitti = E.gitti || [], L = [], Y = await oku(D, "yz_kapali"), S = await oku(D, "yz_sinav"), H = [], yedekli = m => ["foto", "yazi", "kur"].filter(i => K[i] === m).every(i => YEDEK[i].some(y => y !== m && (S[i + "|" + y] || {}).ok)) && (K.foto === m || K.yazi === m || K.kur === m);
    const yeniB = (E.bozuk || []).filter(b => !git.includes("m:" + b.s + b.ne + b.t));
    if (yeniB.length) H.push([yeniB.map(b => "m:" + b.s + b.ne + b.t), yeniB.length > 1 ? yeniB.length + " mağazada sorun var" : "Bir mağazada sorun var",
      yeniB.slice(0, 4).map(b => b.s + ": " + ({ okunamadi: "ürün dosyası okunamıyor", gizli: "fiyatları eski, ürünleri gizlendi", azaldi: "ürün sayısı " + sayi(b.once) + " yerine " + sayi(b.n) }[b.ne] || b.ne)).join(", ") + ". Ayrıntı yönetim sayfasında."]);
    for (const m of Object.keys(Y)) if (!git.includes("k:" + m + Y[m])) H.push([["k:" + m + Y[m]], "Bir yapay zekâ modeli kapandı", kisaAd(m) + (yedekli(m) ? ": yedek model devrede, bir şey yapman gerekmez." : ": yedeği hazır değil, düzeltilmeli.")]);
    for (const d of E.duyuru || []) if (!git.includes("d:" + d.model + d.bag) && !yedekli(d.model) && K.asil.includes(d.model)) H.push([["d:" + d.model + d.bag], "Bir yapay zekâ modeli kapanacak", kisaAd(d.model) + (d.tarih ? ", " + d.tarih.split("-").reverse().join(".") + " tarihinde" : "") + ". Yerine yenisi seçilmeli."]);
    // Türler: pazartesi, yalnızca listede yeni bir tür varsa
    if (new Date(simdi + TR).getUTCDay() === 1 && E.turGun !== bugun && E.tur) { const yeniT = E.tur.l.filter(x => !(E.turler || []).includes(x[0] + "|" + x[1])); E.turGun = bugun;
      if (yeniT.length) { H.push([[], "Tanınmayan ürün türleri", sayi(yeniT.reduce((a, x) => a + x[2], 0)) + " ürün, türü tanınmadığı için listede yok. Liste yönetim sayfasında."]); E.turler = E.tur.l.map(x => x[0] + "|" + x[1]); } }
    if (H.length) { git.push(...H.flatMap(h => h[0])); E.gitti = git.slice(-120); await yaz();   // önce yazılır: gönderim yarıda kalsa da aynı haber yinelenmez
      for (const [, baslik, metin] of H) { L.push(baslik); await Promise.resolve(gonder({ baslik, metin, yol: "/" })).catch(() => {}); } return Object.assign(E, { haber: L }); }
  }
  await yaz(); return E;
}
// Yönetim sayfasına: yalnızca gösterilecekler
export async function izlemeOzet(D) {
  const E = await oku(D, "izleme"), S = await oku(D, "yz_sinav"), Y = await oku(D, "yz_kapali");
  return { bozuk: E.bozuk || [], tur: E.tur || { n: 0, l: [] }, duyuru: E.duyuru || [], duyuruAt: E.duyuruAt || 0, kurAt: E.kurAt || 0, kurTarih: E.kurTarih || "", kapali: Object.keys(Y), sinav: Object.entries(S).map(([a, x]) => { const [is, m] = a.split("|"); return { is, model: m, ok: x.ok, t: x.t, neden: x.neden || "", n: x.n || 0, yedek: YEDEK[is] ? YEDEK[is].includes(m) : false }; }) };
}
