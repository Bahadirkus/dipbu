/* Ürün açılınca fiyat ve stok mağazanın kendi sayfasından okunur (GET /anlik?m=<mağaza>&u=<ürün adresi>).
   Kurallar: yalnızca robots.txt'si izin veren ve sayfası engelsiz açılan mağazalar (MAGAZA); kendimizi açıkça tanıtırız; bot koruması ya da
   doğrulama görülürse (401/403/429/503) o mağazaya 24 saat hiç istek gitmez, aşmaya çalışılmaz. Aynı ürün 20 dakikada en çok bir kez, bir
   mağaza saniyede en çok bir ve günde en çok yönetim sayfasındaki sınır (GUNLUK) kadar okunur. Yapay zekâ kullanılmaz. Sayfa açıkça söylemiyorsa sonuç boştur, tahmin yok.
   Cevap: { t, now, old, stok, sz, bp? (yalnız sepette geçerli tutar) } · { yok: 1 } ürün mağazada kalkmış · { bos: neden, kod? } okunamadı (uygulama eldekini saatiyle gösterir).
   GET /anlik?tuk=1: son bir günde mağazasında tükendiği ya da kalktığı görülen ürünler { l: [[adres, an], ...] }; uygulama bunları herkese göstermez. */
const UA = "DipbuBot/1.0 (+https://dipbu.app)", DK = 60e3, TAZE = 20 * DK, GUNLUK = 3000;   // GUNLUK: ayar okunamazsa; asıl değer yönetim sayfasındaki "anlik" ayarı (api/hak.js GENEL_AYAR)
import { MAGAZA, robotIzin, sayfaOku, sepetFiyati, kategoriSayfasi, ayniUrun } from "./sayfa-oku.js"; export * from "./sayfa-oku.js";
const ENGEL = s => s === 401 || s === 403 || s === 406 || s === 429 || s === 503;   // 406: Hatemoğlu ve Kütahya sunucumuza böyle yanıt verdi (23 Aralık 2026); ret sayılır, 24 saat istenmez
const cek0 = (cek, u) => cek(u, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml", "accept-language": "tr-TR,tr;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(8000) });
const yolu = u => { const x = new URL(u); return x.pathname + x.search; };
export async function anlikOku(D, m, adres, simdi = Date.now(), cek = fetch) {
  let x; try { x = new URL(adres); } catch (e) { return { bos: "adres" }; }
  if (!MAGAZA[m] || x.protocol !== "https:" || x.hostname !== MAGAZA[m] || x.port || x.username || adres.length > 600) return { bos: "adres" };
  x.hash = ""; const u = x.href, k = await D.anlikAl(u, m, simdi, TAZE, GUNLUK); if (k.veri) return k.veri; if (k.bos) return { bos: k.bos };
  const bitir = (v, ek) => D.anlikYaz(u, m, simdi, v, ek).then(() => v);
  try {
    let rb = k.robots;
    if (rb == null) { const r = await cek0(cek, x.origin + "/robots.txt"); if (r.status !== 200 && r.status !== 404) return bitir({ bos: "izin" }, { dur: 1 }); rb = r.status === 200 ? (await r.text()).slice(0, 60000) : ""; if (/<html/i.test(rb)) return bitir({ bos: "izin" }, { dur: 1 }); await D.anlikRobots(m, rb, simdi); }
    if (!robotIzin(rb, yolu(u))) return bitir({ bos: "izin" });
    const r = await cek0(cek, u); if (ENGEL(r.status)) return bitir({ bos: "engel" }, { dur: 1 });
    if (r.status === 404 || r.status === 410) return bitir({ t: simdi, yok: 1 });
    if (r.status !== 200) return bitir({ bos: "hata", kod: r.status });
    const h = await r.text(); if (/cf-challenge|Just a moment|captcha-delivery/i.test(h.slice(0, 5000))) return bitir({ bos: "engel" }, { dur: 1 });
    if (r.url && new URL(r.url).pathname !== x.pathname && !ayniUrun(m, u, r.url, h)) return bitir(kategoriSayfasi(h) ? { t: simdi, yok: 1 } : { bos: "başka sayfa" });   // başka ürüne ya da ana sayfaya yönlendi: o fiyat bu ürünün değil
    const v = sayfaOku(h, simdi); if (v && !v.stok && /[?&]integration_size(?:_id)?=/.test(r.url || "")) return bitir({ bos: "beden" });   // M&S ve Koton yalnız bir bedeni gösterdi: ürün tükenmiş sayılmaz
    const b = v && sepetFiyati(m, h, v.now); if (b) { if (b[0] < b[1]) v.bp = b[0]; v.now = b[1]; } return bitir(v ? Object.assign({ t: simdi }, v) : { bos: "veri" });
  } catch (e) { return bitir({ bos: "hata", kod: String((e && (e.name + " " + e.message)) || e).slice(0, 80) }); }
}
/* Günlük sınırın %80'ine gelen mağaza için yöneticiye günde bir bildirim (saatlik işten); sınır dolunca o mağazada yalnız gün sonuna kadar okuma durur. */
export async function anlikBak(D, gonder, simdi = Date.now()) {
  const l = await D.anlikSinir(simdi); if (!l.length) return null;
  return gonder({ baslik: "Canlı fiyat sınırına yaklaşıldı", metin: l.map(x => x.m + " " + x.n + "/" + x.sinir).join(", ") + ". Yönetim sayfasında Ayarlar'dan yükseltebilirsin.", yol: "/" });
}
let TUK = null;   // tükenenler listesi 3 dakika bellekte tutulur
export async function anlikIstek(req, env, url, cevap, izinli, D) {
  if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
  if (!D) return cevap({ bos: "kapalı" }, 200, izinli);
  if (url.searchParams.get("tuk")) { const t = Date.now(); if (!TUK || t - TUK.t > 3 * DK) TUK = { t, l: await D.anlikTuk(t - 864e5) }; return cevap({ l: TUK.l }, 200, izinli); }
  return cevap(await anlikOku(D, url.searchParams.get("m") || "", url.searchParams.get("u") || ""), 200, izinli);
}
