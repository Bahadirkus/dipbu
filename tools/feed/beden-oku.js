#!/usr/bin/env node
/* Ürün sayfasından beden okuma (GitHub Actions, günde bir kez: .github/workflows/beden.yml).
   Yalnızca feed'inde beden OLMAYAN ürünler okunur; listeyi feed güncellemesi yazar (katalog dalındaki beden-aday.json,
   tools/feed/beden.js uygula). Mağaza başına yöntem tools/feed/stores.json "sayfa" alanında:
     "next"   ürün sayfasının __NEXT_DATA__ verisi (Hotiç, Jeanslab, Columbia; tools/feed/sayfa-beden.js nextOku)
     "akinon" ürün adresinin JSON görünümü (?format=json; tools/feed/sayfa-beden.js akinonOku)
   Kurallar:
     - Dürüst User-Agent: DipbuBot/1.0 (+https://dipbu.app). robots.txt her çalışmada okunur; izin vermeyen adres istenmez.
       robots.txt okunamazsa (ağ hatası, 5xx, 401/403 erişim engeli) o mağazaya hiç istek atılmaz.
     - Mağaza başına istekler arası en az 1 sn (robots.txt Crawl-delay daha uzunsa o). Mağazalar aynı anda okunur.
     - Her ürün günde en çok bir kez: bugün (İstanbul) İSTENMİŞ ürün atlanır (okunamamış olsa da; durum.d[adres] = son
       istek anı). 21 Aralık'ta zamanlanmış çalışma geç başlayıp elle başlatılanın ardından geldi ve ilkinde okunamayan
       377 ürünü aynı gün yeniden istedi; bu kayıt onu önler. Sıra: indirimli ürünler önce, sonra en eski okunan.
       (Favoriler cihazda ve üyenin kendi kaydında durur; sunucuda toplu favori listesi yok, bu yüzden sıraya girmez.
        Bütçe yettiği sürece her ürün her gün okunduğu için sıra yalnızca bütçe biterse önem taşır.)
     - Fiyat: stores.json "sayfaFiyat" mağazasında (Columbia) aynı sayfadan fiyat da alınır, ek istek yoktur; kayda [fiyat, liste fiyatı, stokta mı]
       eklenir. Bu mağazada bedensiz türler (çanta, şapka) de okunur. Kullanımı: tools/feed/run.js, yalnızca feed dosyası eskiyse.
     - Sepet fiyatı: stores.json "sepetSayfa" mağazasında (M&S, Hatemoğlu, Sportive, Saat&Saat, Kütahya) feed yalnız sepette geçerli tutarı ya da yalnız etiketi verir.
       Aday ürünler (tools/feed/sepette.js) okunur: durum.sp[adres] = [okunduğu an, sepet tutarı (0 = sayfada yok), etiket fiyatı, okurken bizdeki
       fiyat, sayfanın gösterdiği beden, stokta mı, (varsa) 1: tutar çoklu alım kampanyasının, tek üründe geçerli olduğu yazmıyor]. Süre SP_MS; Saat&Saat'te önce liste sayfaları toplu okunur (liste-oku.js), kalanı kampanya olasılığı yüksek olandan başlar.
     - Stokta olmayan beden yazılmaz. Sonuç: durum.u[adres] = [okunduğu an (dakika), [stoktaki bedenler], [bütün bedenler]].
       Okunamayan ürünün eski kaydına dokunulmaz (süresi dolunca kendiliğinden geçersiz olur: tools/feed/beden.js SINIR_DK).
     - Yönlendirilen sayfa ancak feed'deki barkod (gtin) sayfadaki bedenlerden birinin barkoduysa kabul edilir
       (başka renge yönlenen adresten beden alınmaz). Mağazanın kendi kategori listesine yönlenen ürün kaldırılmıştır (sayfa-beden.js kategoriSayfasi):
       stoksuz yazılır, başarısız istek sayılmaz (23 Aralık 2026: Columbia'da 50 böyle ürün sıranın başında toplanıp okumayı 209. istekte durdurdu).
       Bir okumada bunlar isteklerin beşte birini geçerse mağaza arızalıdır, hiçbiri yazılmaz. Dün istenip okunamayan ürünler sıranın sonundadır.
     - Devre kesici: art arda 15 başarısız istek ya da 5 kez 429/503 olursa o mağaza o gün bırakılır.
     node tools/feed/beden-oku.js <beden-aday.json> <durum.json> */
"use strict";
const fs = require("fs"), path = require("path");
const robots = require("./robots.js"), sayfa = require("./sayfa-beden.js"), liste_ = require("./liste-oku.js"), duz = require("./duz-fiyat.js");
const UA = "DipbuBot/1.0 (+https://dipbu.app)";
const ARA_MS = Math.max(1000, +(process.env.ARA_MS || 1000));
const BUTCE_MS = +(process.env.BUTCE_SN || 5 * 3600) * 1000;
/* "Günde en çok bir kez" İstanbul takvim günüyle sayılır (20 saatlik pencere değil): 21 Aralık'taki ilk okuma geç
   (06:15–08:08) yapıldığı için 20 saatlik pencere ertesi 03:10 çalışmasında 07:10'dan sonra okunanları atlatıp 38 saat
   sınırını aşmalarına yol açacaktı. Aynı gün içindeki ikinci çalışma (geciken zamanlanmış çalışma gibi) hiçbir ürünü istemez. */
/* HIZLI=1: ürün güncellemesinin hemen ardından yalnız "sepetSayfa" mağazaları, yalnız yeni gelen ya da fiyatı değişen ürünler okunur (feed.yml
   başlatır). Kalanı bir sonraki okumada tamamlanır; gecelik okuma bütün adayları yeniler. */
const HIZLI = process.env.HIZLI === "1";
/* TAZELE=1: mağaza gün içinde kampanyayı değiştirebilir (23 Aralık 2026: Hatemoğlu montunun "Sepette %20"si sabah kalktı, 7.984 yerine 9.980).
   "Sepette" fiyatı gösterilen ürünler aynı gün bir daha okunur; kalkmışsa sayfadaki fiyat geçerli olur (sepette.js; feed eski tutarı vermeyi sürdürse de). En eski okunan önce. Hiçbiri değişmediyse yayın yapılmaz. */
/* YOKLA=1: gündüz saatte bir (Worker yoklaTik). Düz fiyatı okunan mağazalara da bakılır (duz-fiyat.js). Mağaza fiyatı iki okuma arasında değiştirirse (24 Aralık 2026: Linens 16.07'den sonra yükseltti, Dipbu geceye kadar
   ucuz gösterecekti) aynı gün düzelsin: önce kullanıcıların açtığı ürünlerden sunucunun okuduğu tutarı kaydımızdan farklı olanlar (CANLI), sonra mağaza başına 40
   rastgele ürün kendi sayfasından okunur. Fark çıkarsa 40 daha; en az 2 ürünün fiyatı değişmişse o mağazanın sepet fiyatları hemen yeniden okunur (TAZELE gibi).
   CANLI yalnız hangi ürüne bakılacağını söyler; yazılan fiyat her zaman buradaki okumadandır. */
const YOKLA = process.env.YOKLA === "1", YOKLA_N = 40, YOKLA_FARK = 2;
const TAZELE = process.env.TAZELE === "1" || YOKLA, TAZE_DK = YOKLA ? 20 : 90;
/* Sepet fiyatı okunan mağazada süre: gece en çok 160 dk (Sportive'in ve Saat&Saat'in 55 dakikaya sığmayan ürünleri günlerce bekliyordu; 24 Aralık 2026),
   gündüz en çok 70 dk (10.07'de başlayan okuma 12.24 güncellemesinden önce yayına girsin). Hızlı okumanın süresini beden.yml verir. */
const SP_MS = Math.min(BUTCE_MS, (HIZLI || YOKLA ? 45 : TAZELE ? 70 : 160) * 60000);
const gunu = dakika => new Date(dakika * 60000 + 3 * 3600e3).toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dk = () => Math.floor(Date.now() / 60000);
const gunAnahtari = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);

async function getir(u, json) {
  const t0 = Date.now();
  try {
    const r = await fetch(u, { headers: { "User-Agent": UA, "Accept": json ? "application/json" : "text/html,application/xhtml+xml", "Accept-Language": "tr-TR,tr;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(30000) });
    return { st: r.status, url: r.url, body: await r.text(), ms: Date.now() - t0 };
  } catch (e) { return { st: 0, err: String((e.cause && e.cause.code) || e.message || e).slice(0, 60), body: "", ms: Date.now() - t0 }; }
}
const govde = u => yolu(u).replace(/(-\d{1,2})$/, "");
// Sportive: yönlenen adresin açtığı beden; sayfa başlığının sonundaki ürün kodu adresteki kodla aynı mı ("... Ayakkabı 1126851-BTCC | Sportive")
const yonBeden = u => { try { const q = new URL(u).searchParams; return q.get("integration_beden") || q.get("filterable_beden") || ""; } catch (e) { return ""; } };
const urunNo = u => /^\/product\/\d+$/.test((() => { try { return new URL(yolu(u), u).pathname; } catch (e) { return ""; } })());   // Sportive'de adresi yalnız ürün numarası olan ürün: mağaza numarayı asıl adresine yollar, kod adreste yazmaz
const baslikKod = h => { const t = ((/<title>([^<|]*)/i.exec(h) || [])[1] || "").trim().replace(/İ/g, "i").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[._/]+/g, "-").split(/\s+/), a = t.pop() || "", b = t.pop() || ""; return a.length >= 6 && /\d/.test(a) ? a : b.length >= 5 && /\d/.test(b) ? b + "-" + a : ""; };
const ayniKod = (h, u) => { const k = baslikKod(h); return !!k && (govde(u).endsWith("-" + k) || yolu(u).endsWith("-" + k)); };
/* Mağaza bizim adresi başka bir ürüne açıyorsa (26 Aralık 2026: Sportive aynı renkten sayılan iki formayı birbirine bağlamış, DR1346-463 adresi DR1346-451'i açıyordu; DR1346-451'in adresi hiç değişmeden DR1346-463'ü gösteriyordu) kullanıcı
   başka ürün görür. Yalnız iki tarafta da kod okunuyorsa ve farklıysa söylenir; kod okunamıyorsa bilinmiyor sayılır. Saat&Saat, Taç, Linens, Hatemoğlu'nda kod adresin sonunda: "-p-swr5677631". */
const pKod = u => (/-p-([a-z0-9-]+?)(?:-p?\d{1,2})?$/.exec(yolu(u).toLowerCase()) || [])[1] || "";
const baskaUrun = (s, h, u, son) => { if (s !== "sportive") { const a = pKod(u), b = pKod(son); return !!a && !!b && a !== b; }
  const k = baslikKod(h); if (!k || urunNo(u) || ayniKod(h, u)) return false; const b = govde(u).toLowerCase().split("-").slice(-k.split("-").length).join("-"); return /\d/.test(b) && Math.abs(b.length - k.length) <= 2; };
const yolu = u => { try { const x = new URL(u); return x.pathname.replace(/\/+$/, ""); } catch (e) { return u; } };

/* Yoklanacak ürünler: farkı görülenler, sonra karışık sırayla iki "Sepette", bir sepette ucuz olmayan ürün. Son 20 dakikada okunan alınmaz. */
function yoklama(liste, U, sim) {
  const C = new Map(); try { for (const [u, t] of JSON.parse(process.env.CANLI || "[]")) if (t >= 0) C.set(u, t); } catch (e) {}
  const L = liste.filter(a => { const e = U[a[0]]; return e ? sim - e[0] >= TAZE_DK && Math.abs(e[3] - a[3]) < 0.01 : C.has(a[0]); }), kar = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const farkli = a => { const t = C.get(a[0]), e = U[a[0]]; return t !== undefined && (!e || (t === 0 ? e[5] !== 0 : Math.abs(t - (e[1] || e[2])) >= 1)); };
  const S = L.filter(farkli).slice(0, 60), K = L.filter(a => !farkli(a)), v = kar(K.filter(a => U[a[0]][1] > 0)), y = kar(K.filter(a => !(U[a[0]][1] > 0))), o = [];
  while (o.length < 2 * YOKLA_N && (v.length || y.length)) o.push(...v.splice(0, 2), ...y.splice(0, 1));
  return { sira: S.concat(o.slice(0, 2 * YOKLA_N)), canli: S.length };
}

/* Yoklamada düz fiyatına bakılan mağaza (stores.json "duzYokla"): tools/feed/duz-fiyat.js */
async function duzYokla(cfg, liste, D, gunluk) {
  const SP = await import(require("url").pathToFileURL(path.join(__dirname, "..", "ortak", "sayfa-oku.mjs")).href), ts = Date.now(), st = { aday: liste.length, istek: 0, okunan: 0, dolu: 0, stokYok: 0, kalkmis: 0, yonlendi: 0, okunamadi: 0, hata: 0, kod: {}, robotsYasak: 0, bugunOkunmus: 0, gecerli: 0, kalan: 0, sure: 0, durdu: "" };
  const rb = await getir(new URL(liste[0][0]).origin + "/robots.txt"); st.istek++;
  if (!(rb.st === 200 || rb.st === 404 || rb.st === 410)) { st.durdu = "robots.txt okunamadı (" + (rb.st || rb.err) + "): hiç istek atılmadı"; return st; }
  const kural = robots.coz(rb.st === 200 ? rb.body : ""), ara = Math.max(ARA_MS, Math.round(kural.gecikme() * 1000)); let canli = new Map(); try { canli = new Map(JSON.parse(process.env.CANLI || "[]")); } catch (e) {}
  await sleep(ara);
  await duz.yokla(liste, D, st, { getir, izin: yol => kural.izin(UA, yol), bekle: () => sleep(ara), oku: h => SP.sayfaOku(h), ayniUrun: (u, son, h) => SP.ayniUrun(cfg.store, u, son, h), dk, canli,
    // Bedeni sayfadan okunan mağazada aynı sayfadan beden de tazelenir (fiyatı da sayfadan gelende değil: o kaydın biçimi ayrı)
    beden: cfg.sayfa === "next" && !cfg.sayfaFiyat ? (u, h) => { const o = sayfa.nextOku(h); if (o && o.sz.length) D.u[u] = [dk(), o.stok, o.sz]; } : null });
  st.sure = Math.round((Date.now() - ts) / 1000); const g = gunluk[cfg.store] = gunluk[cfg.store] || {}; g[gunAnahtari()] = (g[gunAnahtari()] || 0) + st.istek; return st;
}

/* Feed'in fiyatı (duz-fiyat.js): bedeni sayfadan okunan "duzYokla" mağazasında (Hotiç, Jeanslab) gece aynı sayfadan fiyat da yazılır, ek istek yok. Yoksa gün içi indirim 38 saat sonra
   yeniden pahalı görünür, yoklama mağazanın bütün ürünlerini baştan okurdu. */
let FEED_F = {};
async function magaza(cfg, liste, D, t0, gunluk, yok) {
  const s = cfg.store, SP = cfg.sepetSayfa && !cfg.sayfa ? await import(require("url").pathToFileURL(path.join(__dirname, "..", "ortak", "sayfa-oku.mjs")).href) : null, AN = SP || (cfg.duzYokla ? await import(require("url").pathToFileURL(path.join(__dirname, "..", "ortak", "sayfa-oku.mjs")).href) : null), FF = cfg.duzYokla && cfg.sayfa === "next" && !cfg.sayfaFiyat ? new Map(FEED_F[s] || []) : null, GUN = TAZELE && !SP, SIRA = cfg.sepetSayfa === "sira", kategori = [], U = SP ? (D.sp = D.sp || {}) : D.u, Q = D.d = D.d || {}, sim = dk();
  const st = { aday: liste.length, istek: 0, okunan: 0, dolu: 0, stokYok: 0, kalkmis: 0, yonlendi: 0, okunamadi: 0, hata: 0, kod: {}, robotsYasak: 0, bugunOkunmus: 0, gecerli: 0, kalan: 0, sure: 0, durdu: "" };
  const origin = new URL(liste[0][0]).origin;
  // robots.txt: ağ hatası ya da 5xx geçici olabilir (20 Aralık ölçümünde Jeanslab bir kez yanıt vermedi): 3 deneme, 20 sn arayla
  let rb = await getir(origin + "/robots.txt"); st.istek++;
  for (let d = 1; d < 3 && (rb.st === 0 || rb.st >= 500); d++) { await sleep(+(process.env.ROBOT_MS || 20000)); rb = await getir(origin + "/robots.txt"); st.istek++; }
  if (!(rb.st === 200 || rb.st === 404 || rb.st === 410)) { st.durdu = "robots.txt okunamadı (" + (rb.st || rb.err) + "): hiç istek atılmadı"; return st; }
  const kural = rb.st === 200 ? robots.coz(rb.body) : robots.coz("");
  const ara = Math.max(ARA_MS, Math.round(kural.gecikme() * 1000));
  await sleep(ara);
  /* Kampanya toplu başlarsa aynı gün görünsün: önce liste sayfaları (tools/feed/liste-oku.js), kalan ürünler tek tek */
  let kumeler = new Set(), listeden = new Set(), pay = () => 0;
  if (SP && cfg.listeSayfa && !yok) {
    const z = await liste_.listeOku({ cfg, aday: liste, D, getir, izin: yol => kural.izin(UA, yol), bekle: () => sleep(ara), dk, tam: !HIZLI && !TAZELE, dur: () => Date.now() - t0 > SP_MS * 0.6 });
    st.istek += z.istek; st.okunan += z.okunan; st.sepet = z.sepet; if (TAZELE) st.degisen = z.degisen; kumeler = z.kumeler; if (!SIRA) listeden = z.u; st.liste = z.okunan;
    if (z.engel) { st.durdu = "mağaza engelledi (" + z.engel + ")"; st.kalan = liste.length; return st; }
  }
  if (SIRA) pay = liste_.olasilik(U, dk());
  const TUMU = TAZELE && (SIRA || cfg.sepetSayfa === "hepsi");   // gündüz, sepette ucuz görünmeyenler de okunur: yeni başlayan kampanya ertesi geceyi beklemez
  // Bugün okunmuşlar atlanır; indirimli önce, sonra en eski okunan (hiç okunmamış en önde)
  const bugun = gunu(sim);
  const sepetli = a => (U[a[0]] || [])[1] > 0 || SP && yokMu(a) ? 1 : 0, yokMu = a => { const e = U[a[0]]; return !!e && e[2] === 0; }, takilan = a => !SIRA && cfg.sepetSayfa !== "gece" && !U[a[0]] && Q[a[0]] ? 1 : 0, yeni = a => U[a[0]] || Q[a[0]] ? 0 : 1, son = a => (U[a[0]] || [Q[a[0]] || 0])[0], yeniKume = a => kumeler.has(liste_.kume(a[0])) ? 1 : 0;
  /* Okunamayan (takılan) ürün, bir gecede biten mağazada en sona kalır. Bir geceye sığmayanda (SIRA, GECE) sona kalırsa hiç sıra gelmez: denendiği ana göre öbürleriyle sıraya
     girer (26 Aralık 2026: 25 Aralık'ta yönlendirildiği için okunamayan 840 Sportive ürünü ertesi gece hiç denenmedi). */
  /* Bir okumaya sığmayan mağazada (SIRA) hiç okunmamış ürün önce, sonra kampanyası sık görülen kümeler, kalanı en eski okunandan. Yalnız olasılıkla sıralanınca aynı
     884 Saat&Saat ürünü iki gece üst üste sona kaldı (25 Aralık 2026). */
  const kalan = (a, b) => (yeni(b) - yeni(a)) || (yeni(a) ? pay(b[0]) - pay(a[0]) : (pay(b[0]) >= 0.3 ? 1 : 0) - (pay(a[0]) >= 0.3 ? 1 : 0));
  /* "gece" (Sportive, M&S): ürünlerin hepsi bir geceye sığmaz; sepette ucuz olanlar, fiyatı okumadan sonra değişenler ve sayfası bizdekinden pahalı olanlar her gece, kalanı en eski okunandan (Sportive iki, M&S üç gecede bir tur) */
  const GECE = cfg.sepetSayfa === "gece", once = a => { const e = U[a[0]]; return e && (e[1] > 0 || e[2] === 0 || e[2] > e[3] + 1 || Math.abs(e[3] - a[3]) >= 0.01) ? 1 : 0; };
  const yk = yok ? yoklama(liste, U, sim) : null; if (yk) st.canli = yk.canli;
  const sira = yk ? yk.sira : liste.filter(([u, , , bizim]) => { const e = U[u];
    if (GUN) { if (!e || sim - e[0] >= 600) return true; st.gecerli++; return false; }   // "gunduz": günde bir kez daha (17.07), son okuması 10 saatten eskiyse
    if (TAZELE) { if (e && e[1] > 0 && sim - e[0] >= TAZE_DK) return true;
      if (TUMU && !(e && e[1] > 0) && (SIRA ? !e || kumeler.has(liste_.kume(u)) && e[0] < sim || Math.abs(e[3] - bizim) >= 0.01 || sim - e[0] > 20 * 60 : !e || sim - e[0] >= TAZE_DK)) return true;
      st.gecerli++; return false; }
    if (SP && e && e[3] && Math.abs(e[3] - bizim) >= 0.01) return true;   // fiyatı okumadan sonra değişti: eski okuma kullanılamaz, aynı gün bir kez daha okunur
    if ((e && gunu(e[0]) === bugun && !listeden.has(u)) || (Q[u] && gunu(Q[u]) === bugun)) { st.bugunOkunmus++; return false; }
    if (HIZLI && (SIRA && !(e && e[1]) || e && e[3] && sim - e[0] < 38 * 60)) { st.gecerli++; return false; } return true; })   // sırayla okunan mağazada hızlı okuma yalnız sepette ucuz olduğu bilinenlere
    .sort((a, b) => (GUN ? 0 : TAZELE ? (yeniKume(b) - yeniKume(a)) || (sepetli(b) - sepetli(a)) || (SIRA && !sepetli(a) ? kalan(a, b) : 0) : (takilan(a) - takilan(b)) || (SIRA ? (sepetli(b) - sepetli(a)) || kalan(a, b) : GECE ? once(b) - once(a) : b[1] - a[1])) || (son(a) - son(b)));
  let ardisik = 0, yogun = 0; const acilmayan = [];   // adresi bu ürünü açmayanlar: silinmiş, kategoriye ya da başka ürüne yönlenen
  const kalkti = u => { if (TAZELE && !(U[u] && !U[u][2].length)) st.degisen = (st.degisen || 0) + 1; U[u] = [dk(), [], []]; st.kalkmis++; };
  const ts = Date.now();
  for (let i = 0; i < sira.length; i++) {
    const [u, , gt, bizim] = sira[i];
    if (yk && ((st.fark || 0) >= YOKLA_FARK || (i >= yk.canli + YOKLA_N && !st.fark))) break;
    if (Date.now() - t0 > (SP || GUN ? SP_MS : BUTCE_MS)) { st.kalan = sira.length - i; st.durdu = "zaman bütçesi doldu"; break; }
    const yol = new URL(u).pathname + (cfg.sayfa === "akinon" ? "?format=json" : "");
    if (!kural.izin(UA, yol)) { st.robotsYasak++; continue; }
    const istek = cfg.sayfa === "akinon" ? u + (u.includes("?") ? "&" : "?") + "format=json" : u;
    Q[u] = dk();
    const r = await getir(istek, cfg.sayfa === "akinon"); st.istek++;
    let ok = false;
    if (r.st === 404 || r.st === 410) { if (SP) acilmayan.push(u); else kalkti(u); ok = true; }
    else if (r.st === 200 && SP) {
      /* M&S ürünü, adresinde bedeni yazan başka adrese yönlendiriyor (646 okumanın 392'si; ?integration_size=20). Sayfa o bedenin fiyatını ve stoğunu
         gösterir: kayda beden de yazılır. Bedeni yazmayan yönlenme yalnızca sepet tutarı bizdekiyle kuruşuna aynıysa kabul edilir. */
      const v = SP.sayfaOku(r.body), sf = v && SP.sepetFiyati(s, r.body, v.now), cok = !!sf && sf[0] === sf[1], b = sf && !cok ? sf[0] : 0; let bd = ""; try { bd = new URL(r.url || u).searchParams.get("integration_size") || ""; } catch (e) {}
      /* Sportive aynı ürünün başka adresine yönlendiriyor: sonu "-1", "-2" ile biten ya da adı yenilenen, ürün kodu aynı olan adres (25-26 Aralık 2026: 834 ve 68 ürün). Yeni adres hangi
         bedeni açtığını yazar: beden kayda girer, fiyat yalnız o beden için sayılır (sepette.js). Beden yazmıyorsa yalnız fiyatı kuruşuna aynı ve stokta olan sayfa okunmuş sayılır. */
      const gitti = yolu(r.url || istek) !== yolu(istek), baska = v ? (gitti || s === "sportive") && baskaUrun(s, r.body, u, r.url || istek) : gitti && new URL(r.url).origin === origin && sayfa.kategoriSayfasi(r.body);
      const ayniP = gitti && v && !!pKod(u) && pKod(u) === pKod(r.url), yon = s === "sportive" && v && gitti && (govde(r.url) === govde(u) || urunNo(u) || ayniKod(r.body, u)), yb = yon ? yonBeden(r.url) : "";
      if (yb && !(b > 0 && Math.abs(b - bizim) < 0.01)) bd = yb;
      const kardes = yon && (!!yb || b === 0 && v.stok && Math.abs(v.now - bizim) < 0.01);
      if (baska) { acilmayan.push(u); ok = true; } else if (!v) st.okunamadi++; else if (!kardes && !ayniP && gitti && !bd && !(b > 0 && Math.abs(b - bizim) < 0.01)) { st.yonlendi++; ok = true; }
      else { const o = U[u]; if (TAZELE && !o && b) st.degisen = (st.degisen || 0) + 1;
        if (TAZELE && o && (Math.abs(o[1] - b) >= 0.01 || Math.abs(o[2] - (sf ? sf[1] : v.now)) >= 0.01 || o[5] !== (v.stok ? 1 : 0))) { st.degisen = (st.degisen || 0) + 1; if (st.degisen <= 15) console.log("  " + s + " sepet fiyatı değişti: " + o[1] + " → " + (b || "yok, sayfada " + v.now) + " · " + u); }
        if (o && bd === (o[4] || "") && (Math.abs(o[1] - b) >= 0.01 || Math.abs(o[2] - (sf ? sf[1] : v.now)) >= 0.01)) st.fark = (st.fark || 0) + 1;
        U[u] = [dk(), b, sf ? sf[1] : v.now, bizim, bd, v.stok ? 1 : 0]; if (cok) { U[u].push(1); st.cok = (st.cok || 0) + 1; } st.okunan++; ok = true; if (b) st.sepet = (st.sepet || 0) + 1; }
    }
    else if (r.st === 200) {
      const o = cfg.sayfa === "akinon" ? sayfa.akinonOku(r.body) : sayfa.nextOku(r.body);
      const yon = r.url && yolu(r.url) !== yolu(istek);
      if (!o && yon && new URL(r.url).origin === origin && sayfa.kategoriSayfasi(r.body)) { kategori.push(u); ok = true; }
      else if (!o) st.okunamadi++;
      else if (yon && !(gt && (o.barkod || []).includes(gt)) && !(AN && AN.ayniUrun(s, u, r.url, r.body))) st.yonlendi++;
      else {
        const stok = cfg.sayfa === "akinon" && o.urunStok === false ? [] : o.stok;
        const es = U[u]; U[u] = [dk(), stok, o.sz]; st.okunan++;
        if (FF && FF.has(u)) { const v = AN.sayfaOku(r.body); if (v && v.stok && v.now > 0) (D.fp = D.fp || {})[u] = [dk(), v.now, v.old || 0, FF.get(u)]; }
        if (cfg.kisaAd && o.renk) (D.r = D.r || {})[u] = o.renk;   // feed'inde renk olmayan mağaza: aynı sayfadan, ek istek yok; süresi dolmaz (adresin rengi değişmez)
        if (cfg.sayfaFiyat && o.fiyat) { U[u].push(o.fiyat[0], o.fiyat[1], o.varMi ? 1 : 0); st.fiyat = (st.fiyat || 0) + 1; (D.fiyatBas = D.fiyatBas || {})[s] = D.fiyatBas[s] || dk(); } ok = true;
        if (GUN && (!es || es[1].join() !== stok.join() || es[3] !== U[u][3])) st.degisen = (st.degisen || 0) + 1;
        if (stok.length) st.dolu++; else st.stokYok++;
      }
    } else if ((SP || GUN) && [401, 403, 429, 503].includes(r.st)) { st.durdu = "mağaza engelledi (" + r.st + ")"; st.kalan = sira.length - i; break; }
    else { st.hata++; const k = String(r.st || r.err); st.kod[k] = (st.kod[k] || 0) + 1; if (r.st === 429 || r.st === 503) { yogun++; if (yogun >= 5) { st.durdu = "mağaza yoğunluk bildirdi (429/503)"; st.kalan = sira.length - i - 1; break; } await sleep(30000); } }
    ardisik = ok ? 0 : ardisik + 1;
    if (ardisik >= 15) { st.durdu = "art arda 15 başarısız istek (son: " + (r.st || r.err) + ")"; st.kalan = sira.length - i - 1; break; }
    await sleep(ara);
  }
  if (kategori.length <= Math.max(5, st.istek / 5)) { kategori.forEach(kalkti); } else st.yonlendi += kategori.length;
  /* Kayıt [an, 0, 0]: ürün listeden çıkar (sepette.js), her okumada yeniden bakılır, düzelince geri gelir. Mağazanın sitesi bozulup her adresi aynı sayfaya yollarsa ürünler
     topluca gizlenmesin: okunanların beşte birinden çoksa hiçbiri yazılmaz. */
  if (acilmayan.length <= Math.max(5, st.istek / 5)) acilmayan.forEach(u => { if (TAZELE && (U[u] || [])[2] !== 0) st.degisen = (st.degisen || 0) + 1; U[u] = [dk(), 0, 0]; st.kalkmis++; }); else st.yonlendi += acilmayan.length;
  if (acilmayan.length) console.log("  " + s + " adresi ürünü açmıyor: " + acilmayan.length + " · " + acilmayan.slice(0, 10).join(" "));
  st.sure = Math.round((Date.now() - ts) / 1000);
  const g = gunluk[s] = gunluk[s] || {}; g[gunAnahtari()] = (g[gunAnahtari()] || 0) + st.istek;
  return st;
}

(async () => {
  const [adayF, durumF] = process.argv.slice(2);
  const A = JSON.parse(fs.readFileSync(adayF, "utf8"));
  let D = { v: 1, u: {}, son: {}, gunluk: {} }; try { const x = JSON.parse(fs.readFileSync(durumF, "utf8")); if (x && x.v === 1) D = Object.assign(D, x); } catch (e) {}
  const stores = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8"));
  const hedef = stores.filter(c => (HIZLI || TAZELE ? c.sepetSayfa && !c.sayfa || TAZELE && !YOKLA && c.gunduz : c.sayfa || c.sepetSayfa) && (A.s || {})[c.store] && A.s[c.store].length && (!process.env.MAGAZALAR || process.env.MAGAZALAR.split(/\s+/).includes(c.store)));
  const t0 = Date.now(), sonuc = {}; FEED_F = A.f || {};
  const duzler = YOKLA ? stores.filter(c => c.duzYokla && ((A.f || {})[c.store] || []).length && (!process.env.MAGAZALAR || process.env.MAGAZALAR.split(/\s+/).includes(c.store))) : [];
  await Promise.all(duzler.map(async c => { sonuc[c.store] = await duzYokla(c, A.f[c.store], D, D.gunluk); }).concat(hedef.map(async c => { const x = sonuc[c.store] = await magaza(c, A.s[c.store], D, t0, D.gunluk, YOKLA); if (!YOKLA || x.durdu || (x.fark || 0) < YOKLA_FARK) return;
    console.log(c.store + ": " + x.fark + " ürünün fiyatı değişmiş, sepet fiyatları yeniden okunuyor"); await sleep(ARA_MS);
    const y = sonuc[c.store] = await magaza(c, A.s[c.store], D, t0, D.gunluk); y.istek += x.istek; y.okunan += x.okunan; y.degisen = (y.degisen || 0) + (x.degisen || 0); })));
  /* Bağlanılamayan mağaza (22 Aralık'ta Jeanslab'in robots.txt'si zaman aşımına uğradı, 3.344 ürün okunmadı) öbürleri bittikten sonra, en az
     TEKRAR_SN aralıkla iki kez daha denenir. Engel (401/403/429/503) yeniden denenmez. */
  const kopuk = x => /^robots\.txt okunamadı \((?![24]|503)|^art arda 15 başarısız istek \(son: (?![24]|503)/.test(x.durdu), ARA = +(process.env.TEKRAR_SN || 600) * 1000;
  for (let k = 0; k < 2; k++) {
    const L = hedef.filter(c => kopuk(sonuc[c.store])); if (YOKLA || !L.length || Date.now() - t0 + ARA > BUTCE_MS) break;
    await sleep(ARA); console.log("yeniden deneniyor: " + L.map(c => c.store).join(", "));
    await Promise.all(L.map(async c => { sonuc[c.store] = await magaza(c, A.s[c.store], D, t0, D.gunluk); }));
  }
  // Artık aday olmayan ürünlerin 3 günden eski kayıtları silinir (dosya büyümesin)
  const hepsi = new Set([].concat(...Object.values(A.s || {}).map(l => l.map(x => x[0])))), sim = dk();
  for (const u of Object.keys(D.u)) if (!hepsi.has(u) && sim - D.u[u][0] > 3 * 1440) delete D.u[u];
  for (const u of Object.keys(D.sp || {})) if (sim - D.sp[u][0] > 3 * 1440) delete D.sp[u];
  for (const u of Object.keys(D.fp || {})) if (sim - D.fp[u][0] > 3 * 1440) delete D.fp[u];
  for (const u of Object.keys(D.r || {})) if (!hepsi.has(u)) delete D.r[u];
  for (const u of Object.keys(D.d || {})) if (sim - D.d[u] > 2 * 1440) delete D.d[u];
  for (const s of Object.keys(D.gunluk)) for (const g of Object.keys(D.gunluk[s]).sort().slice(0, -14)) delete D.gunluk[s][g];
  D.at = new Date().toISOString(); if (!YOKLA) D.son = Object.assign(D.son || {}, sonuc);
  fs.writeFileSync(durumF, JSON.stringify(D));
  console.log("mağaza | aday | bugün zaten okunmuş | istek | okunan | stokta bedeni olan | stokta bedeni yok | kalkmış (404) | yönlenen (reddedildi) | okunamayan | hata | robots yasak | kalan | süre | not");
  for (const [s, x] of Object.entries(sonuc)) console.log([s, x.aday, x.bugunOkunmus, x.istek, x.okunan, x.dolu, x.stokYok, x.kalkmis, x.yonlendi, x.okunamadi, x.hata, x.robotsYasak, x.kalan, Math.round(x.sure / 60) + " dk", (x.durdu || "tamam") + (Object.keys(x.kod).length ? " · hata kodları " + JSON.stringify(x.kod) : "") + (x.fiyat ? " · fiyatı okunan " + x.fiyat : "") + (x.liste ? " · liste sayfasından " + x.liste : "") + (x.sepet ? " · sepet fiyatı yazan " + x.sepet : "") + (x.cok ? " · çoklu alım, etikete dönen " + x.cok : "") + (x.canli ? " · canlı okumada farkı görülen " + x.canli : "") + (TAZELE ? " · sepet fiyatı değişen " + (x.degisen || 0) : "")].join(" | "));
  console.log("kayıtlı okuma: " + Object.keys(D.u).length + " ürün · toplam süre " + Math.round((Date.now() - t0) / 60000) + " dk");
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "okunan=" + Object.values(sonuc).reduce((n, x) => n + (TAZELE ? x.degisen || 0 : x.okunan + x.kalkmis), 0) + "\n");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, "### Beden okuma\n\n| mağaza | aday | istek | okunan | stokta bedeni olan | kalan | süre | not |\n|---|---|---|---|---|---|---|---|\n" +
    Object.entries(sonuc).map(([s, x]) => "| " + [s, x.aday, x.istek, x.okunan, x.dolu, x.kalan, Math.round(x.sure / 60) + " dk", x.durdu || "tamam"].join(" | ") + " |").join("\n") + "\n");
})();
